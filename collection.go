package main

// Local Java artwork. An input ZIP/JAR is never run or unpacked by filename.
// Only validated images, selected translations and cuboids enter the local library.
import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"image/png"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
)

type sheet struct {
	Path   string  `json:"path"`
	File   string  `json:"file"`
	Period float64 `json:"period,omitempty"`
}
type cubeDef struct {
	Parent   string            `json:"parent,omitempty"`
	Textures map[string]string `json:"textures,omitempty"`
	Elements json.RawMessage   `json:"elements,omitempty"`
}
type artPack struct {
	ID     string             `json:"id"`
	Name   string             `json:"name"`
	Sheets []sheet            `json:"sheets"`
	Models map[string]cubeDef `json:"models"`
	Lang   map[string]string  `json:"lang"`
}

var artDirName = regexp.MustCompile("^[0-9a-f]{24}$")
var artPart = regexp.MustCompile("^([0-9a-f]{16}[.]png|index[.]json)$")
var artEntry = regexp.MustCompile("^(?:.*/)?assets/([a-z0-9_.-]+)/(textures|models|lang)/([a-z0-9_./-]{1,220})$")
var artGate sync.Mutex

func collectionFolders() []string {
	files, _ := os.ReadDir(filepath.Join(root, "collections"))
	var ids []string
	for _, f := range files {
		if f.IsDir() && artDirName.MatchString(f.Name()) {
			ids = append(ids, f.Name())
		}
	}
	return ids
}
func artGet(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path == "/collection" {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(collectionFolders())
		return
	}
	parts := strings.Split(strings.TrimPrefix(r.URL.Path, "/collection/"), "/")
	if len(parts) != 2 || !artDirName.MatchString(parts[0]) || !artPart.MatchString(parts[1]) {
		http.NotFound(w, r)
		return
	}
	http.ServeFile(w, r, filepath.Join(root, "collections", parts[0], parts[1]))
}
func artPost(w http.ResponseWriter, r *http.Request) {
	artGate.Lock()
	defer artGate.Unlock()
	name := filepath.Base(r.URL.Query().Get("name"))
	if len(name) > 240 || name == "." {
		name = "Java"
	}
	base := filepath.Join(root, "collections")
	if os.MkdirAll(base, 0700) != nil {
		http.Error(w, "Нет доступа к папке с моделями", 500)
		return
	}
	tmp, e := os.MkdirTemp(base, "stage-")
	if e != nil {
		http.Error(w, "Не удалось создать временную папку", 500)
		return
	}
	defer os.RemoveAll(tmp)
	fn := filepath.Join(tmp, "source")
	f, e := os.OpenFile(fn, os.O_CREATE|os.O_EXCL|os.O_RDWR, 0600)
	if e != nil {
		http.Error(w, "Нет доступа к диску", 500)
		return
	}
	hash := sha256.New()
	size, e := io.Copy(io.MultiWriter(f, hash), http.MaxBytesReader(w, r.Body, 384<<20))
	if e != nil {
		f.Close()
		http.Error(w, "Архив не прочитан. Лимит 384 МБ", 413)
		return
	}
	id := fmt.Sprintf("%x", hash.Sum(nil)[:12])
	dst := filepath.Join(base, id)
	if _, e = os.Stat(filepath.Join(dst, "index.json")); e == nil {
		f.Close()
		fmt.Fprint(w, id)
		return
	}
	e = readArtwork(f, size, id, name, tmp)
	f.Close()
	if e != nil {
		http.Error(w, e.Error(), 400)
		return
	}
	if os.Remove(fn) != nil || os.Rename(tmp, dst) != nil {
		http.Error(w, "Не удалось сохранить коллекцию", 500)
		return
	}
	fmt.Fprint(w, id)
}
func readArtwork(r io.ReaderAt, n int64, id, name, dir string) error {
	z, e := zip.NewReader(r, n)
	if e != nil || len(z.File) > 120000 {
		return fmt.Errorf("Выбери исправный клиентский JAR или ZIP ресурс-пака")
	}
	p := artPack{id, name, nil, map[string]cubeDef{}, map[string]string{}}
	budget := int64(192 << 20)
	read := func(f *zip.File, limit int64) []byte {
		if f == nil || f.UncompressedSize64 > uint64(limit) || int64(f.UncompressedSize64) > budget {
			return nil
		}
		budget -= int64(f.UncompressedSize64)
		stream, e := f.Open()
		if e != nil {
			return nil
		}
		defer stream.Close()
		buf, e := io.ReadAll(io.LimitReader(stream, int64(f.UncompressedSize64)+1))
		if e != nil || len(buf) != int(f.UncompressedSize64) {
			return nil
		}
		return buf
	}
	variants := map[string]*zip.File{}
	paths := []string{}
	for _, f := range z.File {
		m := artEntry.FindStringSubmatch(strings.ToLower(f.Name))
		if m == nil || strings.Contains(m[3], "..") {
			continue
		}
		key := m[2] + "/" + m[1] + ":" + m[3]
		if variants[key] == nil {
			paths = append(paths, key)
		}
		variants[key] = f
	}
	sort.Strings(paths)
	for _, key := range paths {
		if !strings.HasPrefix(key, "lang/") || (!strings.HasSuffix(key, ":en_us.json") && !strings.HasSuffix(key, ":ru_ru.json")) {
			continue
		}
		var lang map[string]string
		if json.Unmarshal(read(variants[key], 3<<20), &lang) == nil {
			for k, v := range lang {
				if (strings.HasPrefix(k, "block.") || strings.HasPrefix(k, "item.")) && len(k) < 180 && len(v) < 220 && len(p.Lang) < 16000 {
					p.Lang[k] = v
				}
			}
		}
	}
	var modelBudget int64 = 10 << 20
	var pixels int64
	for _, key := range paths {
		f := variants[key]
		kind, path, _ := strings.Cut(key, "/")
		_, asset, _ := strings.Cut(path, ":")
		if kind == "models" && strings.HasSuffix(asset, ".json") && modelBudget > 0 {
			var d cubeDef
			data := read(f, 640<<10)
			if len(data) == 0 || int64(len(data)) > modelBudget || json.Unmarshal(data, &d) != nil || len(d.Textures) > 128 {
				continue
			}
			modelBudget -= int64(len(data))
			p.Models[strings.TrimSuffix(path, ".json")] = d
			continue
		}
		if kind != "textures" || !strings.HasSuffix(asset, ".png") || !(strings.HasPrefix(asset, "item/") || strings.HasPrefix(asset, "block/") || strings.HasPrefix(asset, "items/") || strings.HasPrefix(asset, "blocks/") || strings.HasPrefix(asset, "custom/") || strings.HasPrefix(asset, "entity/")) {
			continue
		}
		if len(p.Sheets) >= 8192 {
			break
		}
		data := read(f, 4<<20)
		cfg, e := png.DecodeConfig(bytes.NewReader(data))
		if e != nil || cfg.Width > 2048 || cfg.Height > 16384 || int64(cfg.Width)*int64(cfg.Height) > 4194304 {
			continue
		}
		pixels += int64(cfg.Width) * int64(cfg.Height)
		if pixels > 160000000 {
			return fmt.Errorf("Слишком много крупных текстур. Выбери пак меньшего разрешения")
		}
		if _, e = png.Decode(bytes.NewReader(data)); e != nil {
			continue
		}
		digest := sha256.Sum256(data)
		file := fmt.Sprintf("%x.png", digest[:8])
		if e = os.WriteFile(filepath.Join(dir, file), data, 0600); e != nil {
			return fmt.Errorf("Не удалось записать текстуру")
		}
		s := sheet{Path: strings.TrimSuffix(path, ".png"), File: file}
		var meta struct{ Animation *struct{ Frametime int } }
		if cfg.Height > cfg.Width && cfg.Height%cfg.Width == 0 && json.Unmarshal(read(variants[key+".mcmeta"], 1<<16), &meta) == nil && meta.Animation != nil {
			s.Period = float64(max(1, min(3600, meta.Animation.Frametime))) / 20
		}
		p.Sheets = append(p.Sheets, s)
	}
	if len(p.Sheets) == 0 {
		return fmt.Errorf("В архиве нет подходящих PNG в assets/<имя>/textures/item или block")
	}
	b, e := json.Marshal(p)
	if e != nil || os.WriteFile(filepath.Join(dir, "index.json"), b, 0600) != nil {
		return fmt.Errorf("Ошибка при создании каталога")
	}
	return nil
}
func archiveArtwork(z *zip.Writer) error {
	for _, id := range collectionFolders() {
		dir := filepath.Join(root, "collections", id)
		files, e := os.ReadDir(dir)
		if e != nil {
			return e
		}
		for _, info := range files {
			if !info.Type().IsRegular() || !artPart.MatchString(info.Name()) {
				continue
			}
			f, e := os.Open(filepath.Join(dir, info.Name()))
			if e != nil {
				return e
			}
			dst, e := z.Create("collections/" + id + "/" + info.Name())
			if e == nil {
				_, e = io.Copy(dst, f)
			}
			f.Close()
			if e != nil {
				return e
			}
		}
	}
	return nil
}

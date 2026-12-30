package main

// Index the installed client as data only. No extraction, code loading or network access.
import (
	"archive/zip"
	"bytes"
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

type gameIndex struct {
	Version  string
	Models   map[string]cubeDef
	Items    map[string]json.RawMessage
	Blocks   map[string]json.RawMessage
	Textures map[string]float64
	En, Ru   map[string]string
	pngs     map[string][]byte
}

var stableGame = regexp.MustCompile(`^[0-9]+\.[0-9]+(\.[0-9]+)?$`)

func localGame(dir string) *gameIndex {
	entries, _ := os.ReadDir(filepath.Join(dir, "versions"))
	rank := func(s string) int { var a, b, c int; fmt.Sscanf(s, "%d.%d.%d", &a, &b, &c); return (a*1000+b)*1000 + c }
	sort.Slice(entries, func(i, j int) bool { return rank(entries[i].Name()) > rank(entries[j].Name()) })
	for _, d := range entries {
		if !stableGame.MatchString(d.Name()) {
			continue
		}
		path := filepath.Join(dir, "versions", d.Name(), d.Name())
		z, e := zip.OpenReader(path + ".jar")
		if e != nil {
			continue
		}
		p := indexGame(z.File)
		z.Close()
		if len(p.Textures) == 0 {
			continue
		}
		p.Version = d.Name()
		var manifest struct{ AssetIndex struct{ ID string } }
		read := func(path string, dest any) {
			f, e := os.Open(path)
			if e == nil {
				defer f.Close()
				json.NewDecoder(io.LimitReader(f, 16<<20)).Decode(dest)
			}
		}
		read(path+".json", &manifest)
		if id := manifest.AssetIndex.ID; regexp.MustCompile(`^[0-9a-z_.-]+$`).MatchString(id) {
			var index struct {
				Objects map[string]struct{ Hash string }
			}
			read(filepath.Join(dir, "assets", "indexes", id+".json"), &index)
			if h := index.Objects["minecraft/lang/ru_ru.json"].Hash; regexp.MustCompile(`^[0-9a-f]{40}$`).MatchString(h) {
				read(filepath.Join(dir, "assets", "objects", h[:2], h), &p.Ru)
			}
		}
		return p
	}
	return nil
}
func indexGame(files []*zip.File) *gameIndex {
	p := &gameIndex{Models: map[string]cubeDef{}, Items: map[string]json.RawMessage{}, Blocks: map[string]json.RawMessage{}, Textures: map[string]float64{}, pngs: map[string][]byte{}}
	budget := int64(96 << 20)
	for _, f := range files {
		path, ok := strings.CutPrefix(f.Name, "assets/minecraft/")
		if !ok || f.UncompressedSize64 > 3<<20 || int64(f.UncompressedSize64) > budget {
			continue
		}
		kind, key, _ := strings.Cut(path, "/")
		switch kind {
		case "textures":
			if !strings.HasPrefix(key, "item/") && !strings.HasPrefix(key, "block/") && !strings.HasPrefix(key, "entity/") && !strings.HasPrefix(key, "gui/sprites/hud/hotbar") {
				continue
			}
		case "items", "models", "blockstates":
		case "lang":
			if key != "en_us.json" {
				continue
			}
		default:
			continue
		}
		r, e := f.Open()
		if e != nil {
			continue
		}
		b, e := io.ReadAll(io.LimitReader(r, int64(f.UncompressedSize64)+1))
		r.Close()
		budget -= int64(len(b))
		if e != nil {
			continue
		}
		if kind == "textures" {
			if strings.HasSuffix(key, ".png.mcmeta") {
				var m struct{ Animation *struct{ Frametime int } }
				if json.Unmarshal(b, &m) == nil && m.Animation != nil {
					p.Textures[strings.TrimSuffix(key, ".png.mcmeta")] = float64(max(1, m.Animation.Frametime)) / 20
				}
			} else if strings.HasSuffix(key, ".png") {
				cfg, e := png.DecodeConfig(bytes.NewReader(b))
				if e != nil || cfg.Width > 2048 || cfg.Height > 16384 || int64(cfg.Width)*int64(cfg.Height) > 4194304 {
					continue
				}
				id := strings.TrimSuffix(key, ".png")
				p.pngs[id] = b
				if _, ok := p.Textures[id]; !ok {
					p.Textures[id] = 0
				}
			}
			continue
		}
		if !strings.HasSuffix(key, ".json") || !json.Valid(b) {
			continue
		}
		id := strings.TrimSuffix(key, ".json")
		switch kind {
		case "lang":
			json.Unmarshal(b, &p.En)
		case "models":
			var raw struct {
				Parent   string                     `json:"parent"`
				Textures map[string]json.RawMessage `json:"textures"`
				Elements json.RawMessage            `json:"elements"`
			}
			if json.Unmarshal(b, &raw) == nil {
				m := cubeDef{Parent: raw.Parent, Elements: raw.Elements, Textures: map[string]string{}}
				for k, part := range raw.Textures {
					var text string
					if json.Unmarshal(part, &text) != nil {
						var atlas struct{ Sprite string }
						json.Unmarshal(part, &atlas)
						text = atlas.Sprite
					}
					if text != "" {
						m.Textures[k] = text
					}
				}
				p.Models[id] = m
			}
		case "blockstates":
			p.Blocks[id] = b
		case "items":
			p.Items[id] = b
		}
	}
	return p
}
func vanillaRoutes(mux *http.ServeMux, dir string) {
	load := sync.OnceValue(func() *gameIndex { return localGame(dir) })
	mux.HandleFunc("GET /vanilla", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(load())
	})
	mux.HandleFunc("GET /vanilla/", func(w http.ResponseWriter, r *http.Request) {
		if p := load(); p != nil {
			if b := p.pngs[strings.TrimPrefix(r.URL.Path, "/vanilla/")]; len(b) > 0 {
				w.Header().Set("Content-Type", "image/png")
				w.Write(b)
				return
			}
		}
		http.NotFound(w, r)
	})
}

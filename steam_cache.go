package main

import (
	"bytes"
	"encoding/binary"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync/atomic"
	"time"
)

// Read only local, unencrypted Steam achievement cache files for ActiveUser.
// Binary KeyValues is not an official API; reject unsupported or partial files.
type kvData struct {
	fields map[string]kvData
	text   string
	number uint32
}
type kvReader struct {
	b     []byte
	count int
}

func (r *kvReader) string0() (string, bool) {
	n := bytes.IndexByte(r.b, 0)
	if n < 0 || n > 65535 {
		return "", false
	}
	s := string(r.b[:n])
	r.b = r.b[n+1:]
	return s, true
}
func (r *kvReader) read(depth int) (kvData, bool) {
	var v kvData
	if depth > 20 {
		return v, false
	}
	v.fields = make(map[string]kvData)
	for len(r.b) > 0 {
		tag := r.b[0]
		r.b = r.b[1:]
		if tag == 8 || tag == 11 {
			return v, true
		}
		r.count++
		if r.count > 160000 {
			return v, false
		}
		k, ok := r.string0()
		if !ok {
			return v, false
		}
		var item kvData
		switch tag {
		case 0:
			item, ok = r.read(depth + 1)
		case 1:
			item.text, ok = r.string0()
		case 2, 3, 4, 6:
			if len(r.b) < 4 {
				return v, false
			}
			item.number = binary.LittleEndian.Uint32(r.b[:4])
			r.b = r.b[4:]
		case 7, 10:
			if len(r.b) < 8 {
				return v, false
			}
			r.b = r.b[8:]
		default:
			return v, false
		}
		if !ok {
			return v, false
		}
		v.fields[strings.ToLower(k)] = item
	}
	return v, depth == 0
}
func (k kvData) child(path ...string) kvData {
	for _, p := range path {
		k = k.fields[p]
	}
	return k
}
func (k kvData) value() uint32 {
	if k.text != "" {
		n, _ := strconv.ParseInt(k.text, 10, 64)
		return uint32(n)
	}
	return k.number
}
func loadKV(name string, limit int64) (kvData, bool) {
	f, e := os.Open(name)
	if e != nil {
		return kvData{}, false
	}
	defer f.Close()
	b, e := io.ReadAll(io.LimitReader(f, limit+1))
	if e != nil || len(b) == 0 || int64(len(b)) > limit {
		return kvData{}, false
	}
	return (&kvReader{b: b}).read(0)
}
func readLocalBadges(data, schema kvData, app string) ([]badge, bool) {
	cache := data.child("cache")
	stats := schema.child(app, "stats")
	if cache.fields == nil || stats.fields == nil {
		return nil, false
	}
	var out []badge
	for id, group := range stats.fields {
		mask := cache.child(id, "data").value()
		if mask == 0 {
			continue
		}
		for bit, definition := range group.child("bits").fields {
			n, err := strconv.Atoi(bit)
			code := definition.child("name").text
			if err != nil || n < 0 || n > 31 || mask&(uint32(1)<<n) == 0 || code == "" {
				continue
			}
			name := definition.child("display", "name")
			title := name.child("russian").text
			if title == "" {
				title = name.child("english").text
			}
			if title == "" {
				title = name.text
			}
			if title == "" || strings.HasPrefix(title, "#") {
				title = code
			}
			at := int64(cache.child(id, "achievementtimes", bit).value())
			d := ""
			if at > 0 && at <= time.Now().Unix()+86400 {
				d = time.Unix(at, 0).Local().Format(time.DateOnly)
			} else {
				at = 0
			}
			display := definition.child("display")
			desc := display.child("desc")
			text := desc.child("russian").text
			if text == "" {
				text = desc.child("english").text
			}
			if text == "" {
				text = desc.text
			}
			if strings.HasPrefix(text, "#") {
				text = ""
			}
			out = append(out, badge{Game: "steam:" + app, Code: code, Name: title, Day: d, At: at, Description: text, Icon: iconName(display.child("icon").text)})
		}
	}
	return out, true
}

type cacheWatcher struct {
	busy    atomic.Bool
	seen    map[string][4]int64
	message string
}

func (a *activityLog) cacheMessage(msg string) {
	a.Lock()
	defer a.Unlock()
	a.cache.message = msg
}
func (a *activityLog) readSteamCache() {
	if !a.cache.busy.CompareAndSwap(false, true) {
		return
	}
	defer a.cache.busy.Store(false)
	a.Lock()
	ok := a.prefs.SteamCache && a.enabled && !a.paused && !a.blocked
	a.Unlock()
	if !ok {
		return
	}
	root, id := steamHome()
	a.scanStats(root, id)
}
func (a *activityLog) scanStats(root, id string) {
	value, e := strconv.ParseUint(id, 10, 64)
	if e != nil || value <= 76561197960265728 || root == "" {
		a.cacheMessage("Ожидаю вход в Steam")
		return
	}
	folder := filepath.Join(root, "appcache", "stats")
	prefix := fmt.Sprintf("UserGameStats_%d_", value-76561197960265728)
	entries, e := os.ReadDir(folder)
	if e != nil {
		a.cacheMessage("Локальная статистика Steam пока недоступна")
		return
	}
	a.Lock()
	a.localID = id
	if a.Account != "" && id != a.Account && (len(a.Badges) > 0 || a.apiKey != "") {
		a.Unlock()
		a.cacheMessage("В Steam другой профиль. Импорт наград приостановлен.")
		return
	}
	names := map[string]string{}
	for _, g := range a.libraries {
		names[g.ID] = g.Name
	}
	a.Unlock()
	if a.cache.seen == nil {
		a.cache.seen = map[string][4]int64{}
	}
	found, parsed := 0, 0
	for _, f := range entries {
		select {
		case <-a.stop:
			return
		default:
		}
		if !strings.HasPrefix(f.Name(), prefix) || !strings.HasSuffix(f.Name(), ".bin") || !f.Type().IsRegular() {
			continue
		}
		app := strings.TrimSuffix(strings.TrimPrefix(f.Name(), prefix), ".bin")
		if !appNumber.MatchString(app) {
			continue
		}
		found++
		schema := filepath.Join(folder, "UserGameStatsSchema_"+app+".bin")
		st, e := os.Stat(schema)
		if e != nil || !st.Mode().IsRegular() {
			continue
		}
		meta, e := f.Info()
		if e != nil {
			continue
		}
		sig := [4]int64{meta.Size(), meta.ModTime().UnixNano(), st.Size(), st.ModTime().UnixNano()}
		if a.cache.seen[f.Name()] == sig {
			parsed++
			continue
		}
		a.Lock()
		running := a.enabled && !a.paused && a.prefs.SteamCache
		a.Unlock()
		if !running {
			return
		}
		user, ok := loadKV(filepath.Join(folder, f.Name()), 1024*1024)
		if !ok {
			continue
		}
		layout, ok := loadKV(schema, 8*1024*1024)
		if !ok {
			continue
		}
		wins, ok := readLocalBadges(user, layout, app)
		if !ok {
			continue
		}
		parsed++
		a.Lock()
		if !a.enabled || a.paused || !a.prefs.SteamCache || a.blocked || (a.Account != "" && a.Account != id && (a.apiKey != "" || len(a.Badges) > 0)) {
			a.Unlock()
			return
		}
		if len(wins) > 0 {
			a.Account = id
			aid := "steam:" + app
			info := a.Apps[aid]
			info.Steam = app
			if names[app] != "" {
				info.Name = names[app]
			} else if info.Name == "" {
				info.Name = "Steam · " + app
			}
			if a.Apps[aid] != info {
				a.Apps[aid] = info
				a.dirty = true
			}
			for _, b := range wins {
				a.mergeBadge(b)
			}
		}
		a.Unlock()
		a.cache.seen[f.Name()] = sig
	}
	if found == 0 {
		a.cacheMessage("Открой игру с достижениями для создания кэша Steam")
		return
	}
	a.cacheMessage(fmt.Sprintf("Локальный Steam · прочитано игр %d из %d", parsed, found))
}

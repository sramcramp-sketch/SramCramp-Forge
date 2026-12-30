package main

import (
	"crypto/rand"
	"embed"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

//go:embed ui/*
var content embed.FS
var personalSkin string
var personalArt string
var root string
var recent atomic.Int64
var track atomic.Int64
var gate sync.Mutex
var newest int64
var keyMask atomic.Uint32
var sessionEnd atomic.Int64
var contextIDs atomic.Value

func keyStatus() (out [4]bool) {
	mask := keyMask.Load()
	for i := range out {
		out[i] = mask&(1<<i) != 0
	}
	return
}

type link struct{ Session, Project string }

type Event struct {
	Type string
	Time int64
	Name string
	Size int64
	Link link
}

var events = make(chan Event, 512)

func emit(t, n string, b int64) {
	select {
	case events <- Event{t, time.Now().UnixMilli(), n, b, contextIDs.Load().(link)}:
	default:
	}
}
func main() {
	if err := run(); err != nil {
		showError(err.Error())
	}
}
func run() error {
	contextIDs.Store(link{})
	home, e := os.UserConfigDir()
	if e != nil {
		return e
	}
	root = filepath.Join(home, "SramCramp", "Forge")
	if e = os.MkdirAll(filepath.Join(root, "voice"), 0700); e != nil {
		return e
	}
	if !single() {
		return fmt.Errorf("Студия уже открыта. Проверьте панель задач или повторите через несколько секунд.")
	}
	if err := upgradeSnapshot(root); err != nil {
		return fmt.Errorf("Не удалось создать копию перед обновлением. Данные не изменены. %w", err)
	}
	ln, e := net.Listen("tcp4", "127.0.0.1:0")
	if e != nil {
		return e
	}
	host := ln.Addr().String()
	path := "/" + rand.Text() + "/"
	url := "http://" + host + path
	mux := http.NewServeMux()
	studioRoutes(mux)
	mux.HandleFunc("/director17", directorRoute)
	jobs := new(shortJob)
	mux.HandleFunc("/video21", jobs.serve)
	defer jobs.close()
	vanillaRoutes(mux, filepath.Join(home, ".minecraft"))
	assets, _ := fs.Sub(content, "ui")
	mux.Handle("/", http.FileServer(http.FS(assets)))
	mux.HandleFunc("GET /personal", func(w http.ResponseWriter, r *http.Request) { w.Write([]byte(personalArt)) })
	mux.HandleFunc("GET /skin", func(w http.ResponseWriter, r *http.Request) { w.Write([]byte(personalSkin)) })
	mux.HandleFunc("/state", state)
	movie := &movieWriter{dir: filepath.Join(root, "Exports")}
	mux.HandleFunc("POST /movie", movie.handle)
	defer movie.clean()
	activity := openActivity(root)
	activity.routes(mux)
	defer activity.close()
	mux.HandleFunc("GET /archive", archive)
	mux.HandleFunc("GET /restore", func(w http.ResponseWriter, r *http.Request) {
		http.ServeFile(w, r, filepath.Join(root, "studio.json.bak"))
	})
	mux.HandleFunc("POST /session", func(w http.ResponseWriter, r *http.Request) {
		ts, _ := strconv.ParseInt(r.URL.Query().Get("end"), 10, 64)
		if ts <= time.Now().Add(6*time.Hour).UnixMilli() {
			contextIDs.Store(link{r.URL.Query().Get("s"), r.URL.Query().Get("p")})
			sessionEnd.Store(ts)
			if r.URL.Query().Get("track") == "1" {
				track.Store(ts)
			} else {
				track.Store(0)
			}
			if ts == 0 {
				watchID.Add(1)
			}
		}
	})
	go func() {
		for range time.Tick(time.Second) {
			if time.Now().UnixMilli() < track.Load() {
				emit("focus", focus(), 0)
			}
		}
	}()

	mux.HandleFunc("/voice/", voice)
	mux.HandleFunc("/imports/", importedMedia)
	mux.HandleFunc("GET /collection", artGet)
	mux.HandleFunc("GET /collection/", artGet)
	mux.HandleFunc("POST /collection", artPost)
	mux.HandleFunc("/events", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		f := w.(http.Flusher)
		send := func(v any) bool {
			d, _ := json.Marshal(v)
			_, e := fmt.Fprintf(w, "data: %s\n\n", d)
			f.Flush()
			recent.Store(time.Now().Unix())
			return e == nil
		}
		if !send(keyStatus()) {
			return
		}
		ticker := time.NewTicker(4 * time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-r.Context().Done():
				return
			case ev := <-events:
				if ev.Type == "bindings" {
					if !send(keyStatus()) {
						return
					}
					continue
				}
				if !send(ev) {
					return
				}
			case <-ticker.C:
				if !send(nil) {
					return
				}
			}
		}
	})
	mux.HandleFunc("POST /watch", watch)
	mux.HandleFunc("POST /folder", func(w http.ResponseWriter, r *http.Request) { openFolder(root) })
	mux.HandleFunc("POST /bye", func(w http.ResponseWriter, r *http.Request) {
		sessionEnd.Store(0)
		track.Store(0)
		watchID.Add(1)
		recent.Store(time.Now().Unix() - 12)
	})
	route := http.StripPrefix(strings.TrimSuffix(path, "/"), mux)
	server := http.Server{ReadHeaderTimeout: 4 * time.Second, Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != host || !strings.HasPrefix(r.URL.Path, path) || (r.Header.Get("Origin") != "" && r.Header.Get("Origin") != "http://"+host) {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' ws://127.0.0.1:4455 https://www.googleapis.com; img-src 'self' data: blob:; media-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
		recent.Store(time.Now().Unix())
		route.ServeHTTP(w, r)
	})}
	initKeys()
	if desktop {
		go server.Serve(ln)
		err := launch(url)
		server.Close()
		return err
	}
	recent.Store(time.Now().Unix() + 75)
	go func() {
		for range time.Tick(time.Second) {
			if time.Now().Unix()-recent.Load() > 16 {
				server.Close()
				return
			}
		}
	}()
	if err := launch(url); err != nil {
		return err
	}
	return func() error {
		e := server.Serve(ln)
		if e == http.ErrServerClosed {
			return nil
		}
		return e
	}()
}
func atomicSave(path string, b []byte) error {
	if err := os.WriteFile(path+".tmp", b, 0600); err != nil {
		return err
	}
	return os.Rename(path+".tmp", path)
}
func state(w http.ResponseWriter, r *http.Request) {
	gate.Lock()
	defer gate.Unlock()
	f := filepath.Join(root, "studio.json")
	w.Header().Set("Content-Type", "application/json")
	if r.Method == "GET" {
		b, e := os.ReadFile(f)
		if e != nil || !json.Valid(b) {
			old, er := os.ReadFile(f + ".bak")
			if os.IsNotExist(e) && os.IsNotExist(er) {
				w.Write([]byte("null"))
				return
			}
			if er != nil || !json.Valid(old) {
				http.Error(w, "read", 500)
				return
			}
			w.Header().Set("X-Forge-Recovered", "yes")
			b = old
		}
		w.Header().Set("X-Forge-Revision", strconv.FormatInt(newest, 10))
		w.Write(b)
		return
	}
	if r.Method != "POST" {
		http.Error(w, "method", 405)
		return
	}
	b, e := io.ReadAll(http.MaxBytesReader(w, r.Body, 32<<20))
	rev, _ := strconv.ParseInt(r.URL.Query().Get("rev"), 10, 64)
	if rev > 0 && rev < newest {
		http.Error(w, "out of date", 409)
		return
	}
	var sample struct{ Projects []json.RawMessage }
	if e != nil || json.Unmarshal(b, &sample) != nil || len(sample.Projects) == 0 {
		http.Error(w, "state", 400)
		return
	}
	if e = os.WriteFile(f+".tmp", b, 0600); e == nil {
		if old, err := os.ReadFile(f); err == nil && json.Valid(old) {
			if err = atomicSave(f+".bak", old); err != nil {
				http.Error(w, "backup", 500)
				return
			}
		}
		e = os.Rename(f+".tmp", f)
	}
	if e != nil {
		http.Error(w, "disk", 500)
		return
	}
	newest = rev
	w.Write([]byte("true"))
}

var valid = regexp.MustCompile("^[a-f0-9-]{36}[.]webm$")

func voice(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimPrefix(r.URL.Path, "/voice/")
	if !valid.MatchString(id) {
		http.NotFound(w, r)
		return
	}
	file := filepath.Join(root, "voice", id)
	if r.Method == "GET" {
		w.Header().Set("Content-Type", "audio/webm")
		http.ServeFile(w, r, file)
		return
	}
	if r.Method != "POST" {
		http.Error(w, "method", 405)
		return
	}
	f, err := os.OpenFile(file, os.O_CREATE|os.O_WRONLY|os.O_EXCL, 0600)
	if err != nil {
		http.Error(w, "file", 500)
		return
	}
	_, err = io.Copy(f, http.MaxBytesReader(w, r.Body, 100<<20))
	ce := f.Close()
	if err != nil || ce != nil {
		os.Remove(file)
		http.Error(w, "write", 500)
	}
}

var watchID atomic.Int64

func scan(folder string) (map[string]int64, error) {
	files, err := os.ReadDir(folder)
	if err != nil {
		return nil, err
	}
	sizes := map[string]int64{}
	for _, f := range files {
		if f.IsDir() || f.Type()&os.ModeSymlink != 0 {
			continue
		}
		switch strings.ToLower(filepath.Ext(f.Name())) {
		case ".mp4", ".mkv", ".mov", ".webm", ".flv", ".m4v":
			if a, e := f.Info(); e == nil && a.Mode().IsRegular() {
				sizes[f.Name()] = a.Size()
			}
		}
	}
	return sizes, nil
}
func watch(w http.ResponseWriter, r *http.Request) {
	b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 2048))
	folder := strings.TrimSpace(string(b))
	if err != nil {
		http.Error(w, "path", 400)
		return
	}
	if folder == "" {
		watchID.Add(1)
		return
	}
	if !filepath.IsAbs(folder) || strings.HasPrefix(folder, "\\") {
		http.Error(w, "local", 400)
		return
	}
	last, e := scan(folder)
	if e != nil {
		http.Error(w, "folder", 400)
		return
	}
	id := watchID.Add(1)
	go func() {
		active := map[string]time.Time{}
		for {
			time.Sleep(2 * time.Second)
			if id != watchID.Load() || time.Now().UnixMilli() >= track.Load() {
				return
			}
			cur, e := scan(folder)
			if e != nil {
				emit("lost", folder, 0)
				return
			}
			for n, size := range cur {
				if size > last[n] {
					if _, ok := active[n]; !ok {
						emit("start", n, size)
					}
					active[n] = time.Now()
				}
			}
			for n, t := range active {
				if time.Since(t) > 9*time.Second {
					emit("end", n, cur[n])
					delete(active, n)
				}
			}
			last = cur
		}
	}()
}

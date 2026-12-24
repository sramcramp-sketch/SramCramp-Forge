package main

import (
	"crypto/rand"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"sync"
	"time"
)

// One bounded, ordered stream per application. No caller-supplied paths.
type movieWriter struct {
	sync.Mutex
	dir, token, format string
	next               int
	file               *os.File
}

func (m *movieWriter) clean() {
	if m.file != nil {
		name := m.file.Name()
		m.file.Close()
		os.Remove(name)
		m.file = nil
	}
	m.token = ""
}
func (m *movieWriter) handle(w http.ResponseWriter, r *http.Request) {
	m.Lock()
	defer m.Unlock()
	q := r.URL.Query()
	op := q.Get("op")
	if op == "folder" {
		if os.MkdirAll(m.dir, 0700) == nil {
			openFolder(m.dir)
		}
		return
	}
	if op == "begin" {
		ext := q.Get("format")
		if ext != "webm" && ext != "mp4" {
			http.Error(w, "format", 400)
			return
		}
		if m.file != nil {
			http.Error(w, "busy", 409)
			return
		}
		if os.MkdirAll(m.dir, 0700) != nil {
			http.Error(w, "folder", 500)
			return
		}
		f, err := os.CreateTemp(m.dir, ".forge-*.part")
		if err != nil {
			http.Error(w, "write", 500)
			return
		}
		m.file = f
		m.token = rand.Text()
		m.next = 0
		m.format = ext
		fmt.Fprint(w, m.token)
		return
	}
	if m.file == nil || m.token != q.Get("id") {
		http.Error(w, "unknown", 404)
		return
	}
	if op == "cancel" {
		m.clean()
		return
	}
	if q.Get("n") != fmt.Sprint(m.next) {
		http.Error(w, "order", 409)
		return
	}
	if op == "part" {
		n, e := io.Copy(m.file, http.MaxBytesReader(w, r.Body, 32<<20))
		if e != nil || n == 0 {
			m.clean()
			http.Error(w, "write", 500)
			return
		}
		m.next++
		return
	}
	if op != "finish" || m.next == 0 {
		http.Error(w, "empty", 400)
		return
	}
	filename := "Forge-" + time.Now().Format("20060102-150405") + "-" + m.token[:6] + "." + m.format
	tmp := m.file.Name()
	if m.file.Sync() != nil || m.file.Close() != nil || os.Rename(tmp, filepath.Join(m.dir, filename)) != nil {
		m.clean()
		http.Error(w, "finalize", 500)
		return
	}
	m.file = nil
	m.token = ""
	fmt.Fprint(w, filename)
}

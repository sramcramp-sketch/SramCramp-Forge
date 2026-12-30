package main

import (
	"bufio"
	"bytes"
	"crypto/rand"
	_ "embed"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
)

//go:embed tools/highlights.py
var shortWorker string

// Only media explicitly opened in the editor is streamed to this job.
// No file names, executable paths, or shell expressions come from requests.
type shortJob struct {
	sync.Mutex
	dir, token string
}

func (s *shortJob) clear() {
	if s.dir != "" {
		os.RemoveAll(s.dir)
	}
	s.dir = ""
	s.token = ""
}
func (s *shortJob) close() { s.Lock(); defer s.Unlock(); s.clear() }
func (s *shortJob) serve(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" || r.Header.Get("X-Forge-Video") != "local" {
		http.Error(w, "local", 403)
		return
	}
	if !s.TryLock() {
		http.Error(w, "Дождись завершения текущего задания", 409)
		return
	}
	defer s.Unlock()
	q := r.URL.Query()
	op := q.Get("op")
	if op == "load" {
		s.clear()
		dir, e := os.MkdirTemp("", "forge-highlights-*")
		if e != nil {
			http.Error(w, "Не удалось создать временную папку", 500)
			return
		}
		s.dir = dir
		f, e := os.Create(filepath.Join(dir, "source.bin"))
		if e != nil {
			s.clear()
			http.Error(w, "Ошибка временной папки", 500)
			return
		}
		n, e := io.Copy(f, http.MaxBytesReader(w, r.Body, 32<<30))
		closeErr := f.Close()
		if e != nil || n == 0 || closeErr != nil {
			s.clear()
			http.Error(w, "Не хватает места или видео больше 32 ГБ", 400)
			return
		}
		s.token = rand.Text()
		fmt.Fprint(w, s.token)
		return
	}
	if s.token == "" || q.Get("id") != s.token {
		http.Error(w, "Заново открой видео", 404)
		return
	}
	if op == "clear" {
		s.clear()
		return
	}
	if op == "file" {
		w.Header().Set("Content-Type", "video/mp4")
		http.ServeFile(w, r, filepath.Join(s.dir, "result.mp4"))
		return
	}
	if op != "scan" && op != "export" {
		http.Error(w, "operation", 400)
		return
	}
	data, e := io.ReadAll(http.MaxBytesReader(w, r.Body, 4<<20))
	if e != nil || !json.Valid(data) || os.WriteFile(filepath.Join(s.dir, "settings.json"), data, 0600) != nil {
		http.Error(w, "Не удалось прочитать параметры", 400)
		return
	}
	if op == "export" {
		os.Remove(filepath.Join(s.dir, "result.mp4"))
	}
	py, e := exec.LookPath("python")
	if e != nil || !filepath.IsAbs(py) {
		http.Error(w, "Установи Python и зависимости из README", 503)
		return
	}
	cmd := exec.CommandContext(r.Context(), py, "-I", "-X", "utf8", "-u", "-", op)
	hideDirector(cmd)
	cmd.Dir = s.dir
	cmd.Stdin = strings.NewReader(strings.TrimPrefix(shortWorker, "\uFEFF"))
	var stderr bytes.Buffer
	cmd.Stderr = &stderr
	out, e := cmd.StdoutPipe()
	if e != nil || cmd.Start() != nil {
		http.Error(w, "Не удалось запустить локальный Python", 500)
		return
	}
	w.Header().Set("Content-Type", "application/x-ndjson; charset=utf-8")
	lines := bufio.NewScanner(out)
	lines.Buffer(make([]byte, 8192), 8<<20)
	done := false
	for lines.Scan() {
		x := lines.Bytes()
		if !json.Valid(x) {
			continue
		}
		done = bytes.Contains(x, []byte(`"result":`)) || bytes.Contains(x, []byte(`"error":`))
		if _, e := fmt.Fprintln(w, string(x)); e != nil {
			cmd.Process.Kill()
			break
		}
		if fl, ok := w.(http.Flusher); ok {
			fl.Flush()
		}
	}
	if lines.Err() != nil {
		cmd.Process.Kill()
	}
	err := cmd.Wait()
	if !done {
		fmt.Fprintln(w, `{"error":"Модуль обработки остановился. Проверь установку Python, свободное место и доступность видео."}`)
	}
	if err != nil && op == "export" {
		os.Remove(filepath.Join(s.dir, "result.mp4"))
	}
}

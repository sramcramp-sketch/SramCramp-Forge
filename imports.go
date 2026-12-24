package main

import (
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

var mediaID = regexp.MustCompile("^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}[.](gif|sound|glb|picture)$")

func importedMedia(w http.ResponseWriter, r *http.Request) {
	name := strings.TrimPrefix(r.URL.Path, "/imports/")
	if !mediaID.MatchString(name) {
		http.NotFound(w, r)
		return
	}
	dir := filepath.Join(root, "imports")
	path := filepath.Join(dir, name)
	if r.Method == "GET" {
		if strings.HasSuffix(name, ".gif") {
			w.Header().Set("Content-Type", "image/gif")
		} else {
			w.Header().Set("Content-Type", "application/octet-stream")
		}
		w.Header().Set("Content-Disposition", "attachment")
		http.ServeFile(w, r, path)
		return
	}
	if r.Method != "POST" {
		http.Error(w, "method", 405)
		return
	}
	if os.MkdirAll(dir, 0700) != nil {
		http.Error(w, "folder", 500)
		return
	}
	f, err := os.OpenFile(path, os.O_CREATE|os.O_WRONLY|os.O_EXCL, 0600)
	if err != nil {
		http.Error(w, "create", 409)
		return
	}
	n, err := io.Copy(f, http.MaxBytesReader(w, r.Body, 15<<20))
	if f.Close() != nil || err != nil || n == 0 {
		os.Remove(path)
		http.Error(w, "write", 500)
	}
}

package main

import (
	"archive/zip"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"time"
)

func archive(w http.ResponseWriter, r *http.Request) {
	gate.Lock()
	data, e := os.ReadFile(filepath.Join(root, "studio.json"))
	gate.Unlock()
	if e != nil {
		http.Error(w, "database", 404)
		return
	}
	folder := filepath.Join(root, "voice")
	names, e := os.ReadDir(folder)
	if e != nil {
		http.Error(w, "audio", 500)
		return
	}
	w.Header().Set("Content-Type", "application/zip")
	w.Header().Set("Content-Disposition", fmt.Sprintf("attachment; filename=Forge-%s.zip", time.Now().Format("2006-01-02")))
	z := zip.NewWriter(w)
	head, err := z.Create("studio.json")
	if err != nil {
		return
	}
	if _, err = head.Write(data); err != nil {
		return
	}
	for _, item := range names {
		if !item.Type().IsRegular() || !valid.MatchString(item.Name()) {
			continue
		}
		f, err := os.Open(filepath.Join(folder, item.Name()))
		if err != nil {
			return
		}
		dst, err := z.CreateHeader(&zip.FileHeader{Name: "voice/" + item.Name(), Method: zip.Store})
		if err == nil {
			_, err = io.Copy(dst, f)
		}
		f.Close()
		if err != nil {
			return
		}
	}
	media := filepath.Join(root, "imports")
	items, err := os.ReadDir(media)
	if err != nil && !os.IsNotExist(err) {
		return
	}
	for _, item := range items {
		if !item.Type().IsRegular() || !mediaID.MatchString(item.Name()) {
			continue
		}
		f, err := os.Open(filepath.Join(media, item.Name()))
		if err != nil {
			return
		}
		dst, err := z.CreateHeader(&zip.FileHeader{Name: "imports/" + item.Name(), Method: zip.Store})
		if err == nil {
			_, err = io.Copy(dst, f)
		}
		f.Close()
		if err != nil {
			return
		}
	}
	if archiveArtwork(z) != nil {
		return
	}
	z.Close()
}

package main

import (
	"archive/zip"
	"bytes"
	"image"
	"image/png"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestLocalGameAssets(t *testing.T) {
	root := t.TempDir()
	if localGame(root) != nil {
		t.Fatal("expected an empty installation")
	}
	var img bytes.Buffer
	if err := png.Encode(&img, image.NewNRGBA(image.Rect(0, 0, 2, 2))); err != nil {
		t.Fatal(err)
	}
	for _, v := range []string{"1.9", "1.10.1", "99.1-pre"} {
		dir := filepath.Join(root, "versions", v)
		if err := os.MkdirAll(dir, 0700); err != nil {
			t.Fatal(err)
		}
		var jar bytes.Buffer
		z := zip.NewWriter(&jar)
		for k, data := range map[string]string{
			"textures/block/test.png.mcmeta": `{"animation":{"frametime":4}}`,
			"textures/block/test.png":        img.String(),
			"textures/block/bad.png":         "bad",
			"textures/unrelated/test.png":    img.String(),
			"items/foo.json":                 "{}",
			"items/bad.json":                 "{",
			"models/block/test.json":         `{"textures":{"a":{"sprite":"block/test"},"b":"#a"}}`,
			"lang/en_us.json":                `{"block.minecraft.test":"Test"}`,
		} {
			w, e := z.Create("assets/minecraft/" + k)
			if e != nil {
				t.Fatal(e)
			}
			if _, e = w.Write([]byte(data)); e != nil {
				t.Fatal(e)
			}
		}
		if e := z.Close(); e != nil {
			t.Fatal(e)
		}
		if e := os.WriteFile(filepath.Join(dir, v+".jar"), jar.Bytes(), 0600); e != nil {
			t.Fatal(e)
		}
	}
	p := localGame(root)
	if p == nil || p.Version != "1.10.1" || p.Textures["block/test"] != 0.2 || len(p.Textures) != 1 || len(p.Items) != 1 || p.Models["block/test"].Textures["a"] != "block/test" {
		t.Fatal("unexpected local index")
	}
	mux := http.NewServeMux()
	vanillaRoutes(mux, root)
	for path, status := range map[string]int{"/vanilla": 200, "/vanilla/block/test": 200, "/vanilla/block/bad": 404, "/vanilla/unrelated/test": 404, "/vanilla/unknown": 404} {
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
		if w.Code != status {
			t.Errorf("%s returned %d", path, w.Code)
		}
		if path == "/vanilla/block/test" && !bytes.Equal(w.Body.Bytes(), img.Bytes()) {
			t.Fatal("PNG changed")
		}
	}
}

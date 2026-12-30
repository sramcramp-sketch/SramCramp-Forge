package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestShortJobMediaScope(t *testing.T) {
	j := new(shortJob)
	defer j.close()
	send := func(op, id string, header bool) *httptest.ResponseRecorder {
		r := httptest.NewRequest(http.MethodPost, "/video21?op="+op+"&id="+id, strings.NewReader("local sample"))
		if header {
			r.Header.Set("X-Forge-Video", "local")
		}
		w := httptest.NewRecorder()
		j.serve(w, r)
		return w
	}
	if send("load", "", false).Code != 403 {
		t.Fatal("missing job header")
	}
	id := send("load", "", true).Body.String()
	dir := j.dir
	if id == "" || id != j.token {
		t.Fatal("no session")
	}
	data, err := os.ReadFile(filepath.Join(dir, "source.bin"))
	if err != nil || string(data) != "local sample" {
		t.Fatal("incomplete source")
	}
	if send("clear", "invalid", true).Code != 404 || j.dir != dir {
		t.Fatal("incorrect token accepted")
	}
	if send("file", "invalid", true).Code != 404 {
		t.Fatal("missing file scope")
	}
	if send("clear", id, true).Code != 200 {
		t.Fatal("clear")
	}
	if _, err := os.Stat(dir); !os.IsNotExist(err) {
		t.Fatal("temporary folder remains")
	}
}

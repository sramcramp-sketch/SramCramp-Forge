package main

import (
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestMovieSequence(t *testing.T) {
	m := &movieWriter{dir: t.TempDir()}
	defer m.clean()
	request := func(op, body string, want int) string {
		rec := httptest.NewRecorder()
		m.handle(rec, httptest.NewRequest("POST", "/movie?op="+op, strings.NewReader(body)))
		if rec.Code != want {
			t.Fatalf("%v got %v", op, rec.Code)
		}
		return rec.Body.String()
	}
	request("begin&format=exe", "", 400)
	id := request("begin&format=webm", "", 200)
	request("part&n=0&id=wrong", "a", 404)
	request("part&n=1&id="+id, "b", 409)
	request("part&n=0&id="+id, "a", 200)
	request("part&n=1&id="+id, "b", 200)
	name := request("finish&n=2&id="+id, "", 200)
	b, err := os.ReadFile(filepath.Join(m.dir, name))
	if err != nil || string(b) != "ab" || !strings.HasSuffix(name, ".webm") {
		t.Fatal("not finalized")
	}
	id = request("begin&format=mp4", "", 200)
	request("part&n=0&id="+id, "partial", 200)
	request("cancel&id="+id, "", 200)
	entries, err := os.ReadDir(m.dir)
	if err != nil || len(entries) != 1 {
		t.Fatal("left over temp file")
	}
}

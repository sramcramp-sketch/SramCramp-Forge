package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestDirector2Schema(t *testing.T) {
	var schema struct {
		Properties map[string]json.RawMessage
		Required   []string
	}
	if err := json.Unmarshal([]byte(editSchema), &schema); err != nil {
		t.Fatal(err)
	}
	if len(schema.Required) != 9 {
		t.Fatal("missing tools")
	}
	for _, key := range schema.Required {
		if _, ok := schema.Properties[key]; !ok {
			t.Fatal(key)
		}
	}
}
func TestMedia2(t *testing.T) {
	old := root
	defer func() { root = old }()
	root = t.TempDir()
	mux := http.NewServeMux()
	studioRoutes(mux)
	query := func(method, url, body string, local bool) *httptest.ResponseRecorder {
		r := httptest.NewRequest(method, url, strings.NewReader(body))
		if local {
			r.Header.Set("X-Forge-2", "studio")
		}
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, r)
		return w
	}
	url := "/forge2/import?ext=mp4"
	if query("POST", url, "data", false).Code != 403 || query("POST", url+"/invalid", "data", true).Code != 400 {
		t.Fatal("scope")
	}
	for i := 0; i < 2; i++ {
		w := query("POST", url, "sample", true)
		var info struct {
			ID    string
			Bytes int
		}
		if json.Unmarshal(w.Body.Bytes(), &info) != nil || info.Bytes != 6 || !sequenceMediaID.MatchString(info.ID) {
			t.Fatal(w.Body.String())
		}
		if query("GET", "/media2/"+info.ID, "", false).Body.String() != "sample" {
			t.Fatal("cannot read back")
		}
	}
	files, _ := os.ReadDir(filepath.Join(root, "Media2"))
	if len(files) != 1 {
		t.Fatal("deduplication failed")
	}
	if query("GET", "/media2/other.mp4", "", false).Code != 404 {
		t.Fatal("invalid id")
	}
	if query("POST", "/forge2/director", `{"text":""}`, true).Code != 400 {
		t.Fatal("empty chat")
	}
}

package main

import (
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestSitePrivacyAndTotals(t *testing.T) {
	for title, want := range map[string]string{
		"Любой текст - YouTube — Mozilla Firefox":           "YouTube",
		"Видео - Творческая студия YouTube - Google Chrome": "YouTube Studio",
		"Чужой документ о YouTube - Firefox":                "",
		"Тема - Twitch — Приватное окно":                    "",
		"Repo · GitHub — Mozilla Firefox":                   "GitHub",
	} {
		if got := recognizedService(title); got != want {
			t.Errorf("%s != %s", got, want)
		}
	}
	a := openActivity(t.TempDir())
	defer a.close()
	a.Lock()
	defer a.Unlock()
	before := time.Date(2026, 1, 1, 23, 59, 59, 500000000, time.Local)
	a.last = before
	a.sampleWindow(before.Add(time.Second), "firefox.exe", 0, "YouTube")
	a.prefs.Sites = true
	a.sampleWindow(before.Add(1500*time.Millisecond), "firefox.exe", 0, "YouTube")
	d := a.Days["2026-01-02"]
	if d["app:firefox.exe"] != 500 || d["site:YouTube"] != 500 || a.Hours["2026-01-02"][0] != 1000 {
		t.Fatal(d)
	}
}
func TestSteamMetadata(t *testing.T) {
	hash := strings.Repeat("a", 40) + ".jpg"
	client := &http.Client{Transport: stub(func(r *http.Request) (*http.Response, error) {
		data := ""
		if strings.Contains(r.URL.Path, "GetGlobalAchievement") {
			if r.URL.Query().Get("gameid") != "42" || r.URL.Query().Has("key") {
				t.Fatal("public request")
			}
			data = `{"achievementpercentages":{"achievements":[{"name":"ONE","percent":"1.75"},{"name":"NOT_REAL","percent":102},{"name":"ZERO","percent":0}]}}`
		} else {
			if r.URL.Query().Get("l") != "russian" || r.URL.Query().Get("appid") != "42" {
				t.Fatal("schema request")
			}
			data = `{"game":{"availableGameStats":{"achievements":[{"name":"ONE","displayName":"Награда","description":"Описание","icon":"https://steam.invalid/apps/42/` + hash + `"}]}}}`
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(data))}, nil
	})}
	rows, ok := achievementDetails(client, "42", "test")
	b := rows["ONE"]
	if !ok || b.Icon != hash || b.Description != "Описание" || b.Percent == nil || *b.Percent != 1.75 || rows["ZERO"].Percent == nil || rows["NOT_REAL"].Percent != nil {
		t.Fatal(rows)
	}
	dir := t.TempDir()
	a := openActivity(dir)
	defer a.close()
	a.Lock()
	b.Game, b.Code = "steam:42", "ONE"
	a.mergeBadge(b)
	a.mergeBadge(badge{Game: b.Game, Code: b.Code, Day: "2026-02-01", At: 123})
	merged := a.Badges["steam:42:ONE"]
	a.Unlock()
	if merged.Percent == nil || merged.Icon != hash || merged.Name != b.Name || merged.At != 123 {
		t.Fatal(merged)
	}
	m := http.NewServeMux()
	a.routes(m)
	if err := os.MkdirAll(filepath.Join(dir, "steam-icons"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "steam-icons", "42-"+hash), []byte{255, 216, 255, 1}, 0600); err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{"42", "43"} {
		w := httptest.NewRecorder()
		m.ServeHTTP(w, httptest.NewRequest("GET", "/badge-icon/"+id+"/"+hash, nil))
		if (w.Code == 200) != (id == "42") {
			t.Fatal(w.Code)
		}
	}
}

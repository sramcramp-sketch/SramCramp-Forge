package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestIdleCutoff(t *testing.T) {
	for _, c := range []struct {
		prev, age int
		dt, want  int64
	}{
		{9500, 10000, 500, 500}, {9800, 10300, 500, 200}, {10000, 10500, 500, 0}, {50000, 150, 500, 150}, {9900, 220, 500, 320}, {0, 0, 500, 500}, {0, 50, 60000, 0}, {-1, 2, 500, 0},
	} {
		if n := activeMillis(c.dt, c.prev, c.age); n != c.want {
			t.Errorf("%+v => %d", c, n)
		}
	}
}
func TestMidnightAndResume(t *testing.T) {
	folder := t.TempDir()
	a := openActivity(folder)
	path := filepath.Join(folder, "app", "demo.exe")
	at := time.Date(2026, 12, 23, 23, 59, 59, 750000000, time.Local)
	a.Lock()
	a.sample(at, path, 0)
	a.sample(at.Add(500*time.Millisecond), path, 500)
	a.sample(at.Add(time.Hour), path, 0)
	a.apiKey = "private-test-value"
	a.Unlock()
	a.close()
	b, e := os.ReadFile(filepath.Join(folder, "activity.json"))
	if e != nil || strings.Contains(string(b), "private-test-value") || strings.Contains(string(b), folder) {
		t.Fatal("persistence or privacy failure")
	}
	a = openActivity(folder)
	defer a.close()
	if a.Days["2026-12-23"]["app:demo.exe"] != 250 || a.Days["2026-12-24"]["app:demo.exe"] != 250 || a.enabled {
		t.Fatal(a.history)
	}
}
func TestLibraries(t *testing.T) {
	root, other := t.TempDir(), t.TempDir()
	for _, d := range []string{root, other} {
		os.MkdirAll(filepath.Join(d, "steamapps"), 0700)
	}
	os.WriteFile(filepath.Join(root, "steamapps", "libraryfolders.vdf"), []byte("\"path\"  \""+strings.ReplaceAll(other, "\\", "\\\\")+"\""), 0600)
	os.WriteFile(filepath.Join(other, "steamapps", "appmanifest_42.acf"), []byte("\"appid\" \"42\"\n\"name\" \"Игра тест\"\n\"installdir\" \"Space World\""), 0600)
	libs := scanSteam(root)
	prefix := filepath.Join(other, "steamapps", "common")
	game, ok := identify(libs, filepath.Join(prefix, "space world", "bin", "game.exe"))
	if !ok || game.ID != "42" || game.Name != "Игра тест" {
		t.Fatal(libs)
	}
	if _, ok = identify(libs, filepath.Join(prefix, "Space World 2", "game.exe")); ok {
		t.Fatal("matched sibling")
	}
}

type stub func(*http.Request) (*http.Response, error)

func (s stub) RoundTrip(r *http.Request) (*http.Response, error) { return s(r) }
func TestAchievements(t *testing.T) {
	client := &http.Client{Transport: stub(func(r *http.Request) (*http.Response, error) {
		if r.URL.Host != "api.steampowered.com" || r.URL.Query().Get("appid") != "42" || r.URL.Query().Get("l") != "russian" {
			t.Fatal("query")
		}
		b := "{\"playerstats\":{\"success\":true,\"achievements\":[{\"apiname\":\"win\",\"name\":\"Победа\",\"achieved\":1,\"unlocktime\":1700000000},{\"apiname\":\"locked\",\"achieved\":0},{\"apiname\":\"old\",\"achieved\":1}]}}"
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(b))}, nil
	})}
	list, e := achievements(client, "100", "test", "42")
	if e != nil || len(list) != 2 || list[0].Name != "Победа" || list[0].Day != time.Unix(1700000000, 0).Local().Format(time.DateOnly) || list[1].Day != "" {
		t.Fatal(list, e)
	}
}
func TestModesAndCorruptHistory(t *testing.T) {
	dir := t.TempDir()
	a := openActivity(dir)
	mux := http.NewServeMux()
	a.routes(mux)
	for _, m := range []string{"on", "pause", "off"} {
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, httptest.NewRequest("POST", "/activity?mode="+m, nil))
		if w.Code != 200 || a.enabled != (m != "off") || a.paused != (m == "pause") {
			t.Fatal(m)
		}
	}
	a.close()
	os.WriteFile(a.datafile, []byte("broken"), 0600)
	a = openActivity(dir)
	defer a.close()
	if !a.blocked {
		t.Fatal("would overwrite")
	}
}
func TestEmptyAPI(t *testing.T) {
	a := openActivity(t.TempDir())
	defer a.close()
	m := http.NewServeMux()
	a.routes(m)
	w := httptest.NewRecorder()
	m.ServeHTTP(w, httptest.NewRequest("GET", "/activity", nil))
	if !json.Valid(w.Body.Bytes()) || strings.Contains(w.Body.String(), "apiKey") {
		t.Fatal("API")
	}
}
func TestSnapshotAcrossUpgrade(t *testing.T) {
	dir := t.TempDir()
	f := filepath.Join(dir, "studio.json")
	os.WriteFile(f, []byte("before"), 0600)
	for i := 0; i < 2; i++ {
		if e := upgradeSnapshot(dir); e != nil {
			t.Fatal(e)
		}
		os.WriteFile(f, []byte("after"), 0600)
	}
	b, e := os.ReadFile(filepath.Join(dir, "backups", "before-"+releaseVersion, "studio.json"))
	if e != nil || string(b) != "before" {
		t.Fatal(e, string(b))
	}
}
func TestLocalSteam(t *testing.T) {
	section := func(k, s string) string { return "\x00" + k + "\x00" + s + "\x08" }
	txt := func(k, s string) string { return "\x01" + k + "\x00" + s + "\x00" }
	integer := func(k string, n uint32) string {
		return "\x02" + k + "\x00" + string([]byte{byte(n), byte(n >> 8), byte(n >> 16), byte(n >> 24)})
	}
	user := section("cache", section("2", integer("data", 1<<31)+section("AchievementTimes", integer("31", 1700000000))))
	bit := txt("name", "win") + section("display", section("name", txt("russian", "Без потерь")))
	schema := section("42", section("stats", section("2", section("bits", section("31", bit)+section("0", txt("name", "not_yet"))))))
	dir := t.TempDir()
	cache := filepath.Join(dir, "appcache", "stats")
	os.MkdirAll(cache, 0700)
	os.WriteFile(filepath.Join(cache, "UserGameStats_123_42.bin"), []byte(user), 0600)
	os.WriteFile(filepath.Join(cache, "UserGameStatsSchema_42.bin"), []byte(schema), 0600)
	a := openActivity(dir)
	defer a.close()
	a.Lock()
	a.enabled = true
	a.prefs.SteamCache = true
	a.libraries = map[string]game{"demo": {"42", "Мой мир"}}
	a.Unlock()
	for n := 0; n < 2; n++ {
		a.scanStats(dir, "76561197960265851")
	}
	a.Lock()
	defer a.Unlock()
	if len(a.Badges) != 1 || a.Badges["steam:42:win"].Name != "Без потерь" || a.Badges["steam:42:win"].At != 1700000000 || a.Apps["steam:42"].Name != "Мой мир" {
		t.Fatal(a.Badges)
	}
	if _, ok := (&kvReader{b: []byte(user[:len(user)-1])}).read(0); ok {
		t.Fatal("truncated cache")
	}
}

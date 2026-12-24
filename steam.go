package main

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"time"
)

type game struct{ ID, Name string }

var pair = regexp.MustCompile("(?m)\"([a-zA-Z0-9_]+)\"[ \\t]+\"((?:\\\\.|[^\"\\\\])*)\"")
var appNumber = regexp.MustCompile("^[1-9][0-9]{0,9}$")

func readPairs(path string, fn func(string, string)) {
	f, e := os.Open(path)
	if e != nil {
		return
	}
	defer f.Close()
	b, e := io.ReadAll(io.LimitReader(f, 2<<20))
	if e != nil {
		return
	}
	for _, p := range pair.FindAllStringSubmatch(string(b), -1) {
		fn(strings.ToLower(p[1]), strings.ReplaceAll(p[2], "\\\\", "\\"))
	}
}
func scanSteam(folder string) map[string]game {
	games := map[string]game{}
	if folder == "" {
		return games
	}
	dirs := map[string]bool{filepath.Clean(folder): true}
	readPairs(filepath.Join(folder, "steamapps", "libraryfolders.vdf"), func(k, v string) {
		if (k == "path" || appNumber.MatchString(k)) && filepath.IsAbs(v) && !strings.HasPrefix(v, "\\") {
			dirs[filepath.Clean(v)] = true
		}
	})
	for dir := range dirs {
		base := filepath.Join(dir, "steamapps")
		entries, _ := os.ReadDir(base)
		for _, f := range entries {
			if !strings.HasPrefix(f.Name(), "appmanifest_") || filepath.Ext(f.Name()) != ".acf" {
				continue
			}
			fields := map[string]string{}
			readPairs(filepath.Join(base, f.Name()), func(k, v string) {
				if fields[k] == "" {
					fields[k] = v
				}
			})
			id, name, sub := fields["appid"], fields["name"], fields["installdir"]
			if !appNumber.MatchString(id) || name == "" || sub == "" || filepath.Base(sub) != sub || sub == "." || sub == ".." {
				continue
			}
			games[strings.ToLower(filepath.Join(base, "common", sub))] = game{id, name}
		}
	}
	return games
}
func identify(games map[string]game, path string) (game, bool) {
	for p := strings.ToLower(filepath.Dir(path)); ; p = filepath.Dir(p) {
		if g, ok := games[p]; ok {
			return g, true
		}
		if p == filepath.Dir(p) {
			break
		}
	}
	return game{}, false
}
func (a *activityLog) steamRequest(w http.ResponseWriter, r *http.Request) {
	var input struct {
		ID, Key    string
		Disconnect bool
	}
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024)).Decode(&input) != nil {
		http.Error(w, "data", 400)
		return
	}
	a.Lock()
	if input.Disconnect {
		a.apiKey = ""
		a.status = "Синхронизация отключена"
		a.Unlock()
		return
	}
	if a.blocked || a.syncing {
		a.Unlock()
		http.Error(w, "busy", 409)
		return
	}
	if input.Key != "" {
		if !regexp.MustCompile("^[0-9]{17}$").MatchString(input.ID) || !regexp.MustCompile("^[A-Fa-f0-9]{32}$").MatchString(input.Key) {
			a.Unlock()
			http.Error(w, "format", 400)
			return
		}
		if a.Account != "" && a.Account != input.ID && len(a.Badges) > 0 {
			a.Unlock()
			http.Error(w, "account", 422)
			return
		}
		a.lastDetails = nil
		a.apiKey = input.Key
		a.Account = input.ID
	}
	connected := a.apiKey != ""
	a.Unlock()
	if !connected {
		http.Error(w, "key", 400)
		return
	}
	go a.syncSteam()
}

var steamHTTP = &http.Client{Timeout: 12 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}

func achievements(client *http.Client, account, key, id string) ([]badge, error) {
	q := url.Values{"key": {key}, "steamid": {account}, "appid": {id}, "l": {"russian"}}
	res, e := client.Get("https://api.steampowered.com/ISteamUserStats/GetPlayerAchievements/v1/?" + q.Encode())
	if e != nil {
		return nil, fmt.Errorf("сеть недоступна")
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return nil, fmt.Errorf("Steam HTTP %d", res.StatusCode)
	}
	var raw struct {
		PlayerStats struct {
			Success      bool
			SteamID      string
			Achievements []struct {
				APIName, Name, Description string
				Achieved                   int
				UnlockTime                 int64
			}
		}
	}
	if json.NewDecoder(io.LimitReader(res.Body, 4<<20)).Decode(&raw) != nil || !raw.PlayerStats.Success || raw.PlayerStats.SteamID != "" && raw.PlayerStats.SteamID != account {
		return nil, fmt.Errorf("нет доступа к достижениям")
	}
	var out []badge
	for _, b := range raw.PlayerStats.Achievements {
		if b.Achieved != 1 || b.APIName == "" {
			continue
		}
		if b.Name == "" {
			b.Name = b.APIName
		}
		day := ""
		if b.UnlockTime > 0 {
			day = time.Unix(b.UnlockTime, 0).Local().Format(time.DateOnly)
		}
		out = append(out, badge{Game: "steam:" + id, Code: b.APIName, Name: b.Name, Day: day, At: b.UnlockTime, Description: b.Description})
	}
	return out, nil
}
func (a *activityLog) syncSteam() {
	a.Lock()
	if a.syncing || a.apiKey == "" || a.blocked {
		a.Unlock()
		return
	}
	a.syncing = true
	id, key := a.Account, a.apiKey
	var games []string
	for _, app := range a.Apps {
		if appNumber.MatchString(app.Steam) {
			games = append(games, app.Steam)
		}
	}
	a.Unlock()
	sort.Strings(games)
	ok := 0
	last := ""
	for _, g := range games {
		select {
		case <-a.stop:
			return
		case <-time.After(300 * time.Millisecond):
		}
		list, e := achievements(steamHTTP, id, key, g)
		a.Lock()
		if a.apiKey != key {
			a.syncing = false
			a.Unlock()
			return
		}
		if e == nil {
			for _, b := range list {
				a.mergeBadge(b)
			}
			ok++
			a.dirty = true
		} else {
			last = e.Error()
		}
		a.Unlock()
		if last == "Steam HTTP 403" || last == "Steam HTTP 429" || last == "сеть недоступна" {
			break
		}
	}
	a.Lock()
	defer a.Unlock()
	a.syncing = false
	if a.prefs.SteamDetails {
		go a.refreshDetails(false)
	}
	if a.apiKey != key {
		return
	}
	a.status = fmt.Sprintf("Обновлено в %s · игр %d из %d", time.Now().Format("15:04"), ok, len(games))
	if len(games) == 0 {
		a.status = "Открой игру Steam с включённым учётом. Ключ пока не проверен."
	}
	if last != "" {
		a.status += " · " + last + ". Проверь ключ, профиль и поддержку достижений."
	}
	a.save()
}

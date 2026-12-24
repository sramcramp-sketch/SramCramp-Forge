package main

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// Local and Web API updates can arrive in either order. Missing fields are not
// evidence of an unlock being revoked, or of a global percentage of zero.
func (a *activityLog) mergeBadge(b badge) {
	k := b.Game + ":" + b.Code
	prev, exists := a.Badges[k]
	if b.At == 0 {
		b.At, b.Day = prev.At, prev.Day
	}
	if prev.Name != "" && (b.Name == "" || b.Name == b.Code) {
		b.Name = prev.Name
	}
	if b.Description == "" {
		b.Description = prev.Description
	}
	if b.Icon == "" {
		b.Icon = prev.Icon
	}
	if b.Percent == nil || prev.Percent != nil && *prev.Percent == *b.Percent {
		b.Percent = prev.Percent
	}
	if !exists || prev != b {
		a.Badges[k] = b
		a.dirty = true
	}
}

var steamFile = regexp.MustCompile("^[a-f0-9]{40}[.](jpg|png)$")

func iconName(raw string) string {
	name := strings.ToLower(path.Base(raw))
	if len(name) == 40 {
		name += ".jpg"
	}
	if steamFile.MatchString(name) {
		return name
	}
	return ""
}

func readStats(client *http.Client, method string, q url.Values, dst any) bool {
	res, e := client.Get("https://api.steampowered.com/ISteamUserStats/" + method + "/v2/?" + q.Encode())
	if e != nil {
		return false
	}
	defer res.Body.Close()
	return res.StatusCode == 200 && json.NewDecoder(io.LimitReader(res.Body, 4<<20)).Decode(dst) == nil
}
func achievementDetails(client *http.Client, id, key string) (map[string]badge, bool) {
	out := map[string]badge{}
	var pop struct {
		AchievementPercentages struct {
			Achievements []struct {
				Name    string
				Percent json.RawMessage
			}
		}
	}
	ok := readStats(client, "GetGlobalAchievementPercentagesForApp", url.Values{"gameid": {id}}, &pop) && len(pop.AchievementPercentages.Achievements) > 0
	if ok {
		for _, row := range pop.AchievementPercentages.Achievements {
			p, e := strconv.ParseFloat(strings.Trim(string(row.Percent), "\""), 64)
			if e == nil && p >= 0 && p <= 100 && row.Name != "" {
				out[row.Name] = badge{Percent: &p}
			}
		}
	}
	if key != "" {
		var schema struct {
			Game struct {
				AvailableGameStats struct {
					Achievements []struct{ Name, DisplayName, Description, Icon string }
				}
			}
		}
		if readStats(client, "GetSchemaForGame", url.Values{"appid": {id}, "key": {key}, "l": {"russian"}}, &schema) {
			for _, row := range schema.Game.AvailableGameStats.Achievements {
				b := out[row.Name]
				b.Name, b.Description, b.Icon = row.DisplayName, row.Description, iconName(row.Icon)
				out[row.Name] = b
			}
		}
	}
	return out, ok
}
func (a *activityLog) refreshDetails(force bool) {
	a.Lock()
	if a.loadingDetails || !a.prefs.SteamDetails || a.blocked {
		a.Unlock()
		return
	}
	if a.lastDetails == nil {
		a.lastDetails = map[string]time.Time{}
	}
	apps := map[string]bool{}
	for _, b := range a.Badges {
		id := strings.TrimPrefix(b.Game, "steam:")
		if appNumber.MatchString(id) && (force || time.Since(a.lastDetails[id]) > 24*time.Hour) {
			apps[id] = true
		}
	}
	if len(apps) == 0 {
		if force {
			a.detailsStatus = "Сначала импортируй достижения"
		}
		a.Unlock()
		return
	}
	a.loadingDetails = true
	key := a.apiKey
	a.Unlock()
	n := 0
	defer func() {
		a.Lock()
		defer a.Unlock()
		a.loadingDetails = false
		a.detailsStatus = fmt.Sprintf("Редкость обновлена · игр %d из %d", n, len(apps))
		if n < len(apps) {
			a.detailsStatus += " · часть данных недоступна"
		}
		a.save()
	}()
	for id := range apps {
		select {
		case <-a.stop:
			return
		case <-time.After(400 * time.Millisecond):
		}
		a.Lock()
		stop := !a.prefs.SteamDetails || a.apiKey != key || (!force && (!a.enabled || a.paused))
		a.Unlock()
		if stop {
			return
		}
		rows, ok := achievementDetails(steamHTTP, id, key)
		a.Lock()
		if !a.prefs.SteamDetails || a.apiKey != key {
			a.Unlock()
			return
		}
		if ok {
			n++
		}
		a.lastDetails[id] = time.Now()
		for code, meta := range rows {
			b, exists := a.Badges["steam:"+id+":"+code]
			if !exists {
				continue
			}
			if meta.Name != "" {
				b.Name = meta.Name
			}
			meta.Game, meta.Code, meta.Name = b.Game, b.Code, b.Name
			a.mergeBadge(meta)
		}
		a.Unlock()
	}
}

// Cache only images of known achievements. Never follow URLs supplied by a game.
func (a *activityLog) badgeIcon(w http.ResponseWriter, r *http.Request) {
	id, file := r.PathValue("app"), r.PathValue("file")
	if !appNumber.MatchString(id) || !steamFile.MatchString(file) {
		http.NotFound(w, r)
		return
	}
	a.Lock()
	online, known := a.prefs.SteamDetails, false
	for _, b := range a.Badges {
		if b.Game == "steam:"+id && b.Icon == file {
			known = true
			break
		}
	}
	a.Unlock()
	if !known {
		http.NotFound(w, r)
		return
	}
	dir := filepath.Join(filepath.Dir(a.datafile), "steam-icons")
	name := filepath.Join(dir, id+"-"+file)
	data, _ := os.ReadFile(name)
	valid := func(b []byte) bool {
		ct := http.DetectContentType(b)
		return ct == "image/jpeg" || ct == "image/png"
	}
	if !valid(data) && online {
		for _, prefix := range []string{"https://shared.fastly.steamstatic.com/community_assets/images/apps/", "https://cdn.cloudflare.steamstatic.com/steamcommunity/public/images/apps/"} {
			req, _ := http.NewRequestWithContext(r.Context(), "GET", prefix+id+"/"+file, nil)
			res, e := steamHTTP.Do(req)
			if e != nil {
				continue
			}
			body, e := io.ReadAll(io.LimitReader(res.Body, 512*1024+1))
			res.Body.Close()
			if res.StatusCode != 200 || e != nil || len(body) > 512*1024 || !valid(body) {
				continue
			}
			data = body
			if os.MkdirAll(dir, 0700) == nil {
				_ = atomicSave(name, data)
			}
			break
		}
	}
	if !valid(data) {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", http.DetectContentType(data))
	w.Header().Set("Cache-Control", "private, max-age=86400")
	w.Write(data)
}

package main

import (
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

type appInfo struct{ Name, Icon, Steam string }
type badge struct {
	Game, Code, Name, Day string
	Description, Icon     string
	Percent               *float64
	At                    int64
}
type activeWindow struct{ First, Last int64 }
type history struct {
	Windows map[string]map[string]activeWindow
	Apps    map[string]appInfo
	Days    map[string]map[string]int64
	Badges  map[string]badge
	Account string
	Hours   map[string][24]int64
}
type activityLog struct {
	sync.Mutex
	prefs               preferences
	prefPath, prefError string
	cache               cacheWatcher
	triedIcons          map[string]bool
	history
	datafile                                    string
	enabled, paused, dirty, blocked, writeError bool
	last                                        time.Time
	prevAge                                     int
	current                                     string
	libraries                                   map[string]game
	localID, apiKey, status                     string
	syncing, loadingDetails                     bool
	detailsStatus                               string
	lastDetails                                 map[string]time.Time
	stop, done                                  chan struct{}
}

func openActivity(folder string) *activityLog {
	a := &activityLog{datafile: filepath.Join(folder, "activity.json"), stop: make(chan struct{}), done: make(chan struct{})}
	a.history = history{Apps: map[string]appInfo{}, Days: map[string]map[string]int64{}, Badges: map[string]badge{}}
	b, e := os.ReadFile(a.datafile)
	if !os.IsNotExist(e) {
		var data history
		if e != nil || json.Unmarshal(b, &data) != nil || data.Apps == nil || data.Days == nil || data.Badges == nil {
			a.blocked = true
		} else {
			a.history = data
		}
	}
	if a.Hours == nil {
		a.Hours = make(map[string][24]int64)
	}
	a.triedIcons = map[string]bool{}
	a.prefPath = filepath.Join(folder, "preferences.json")
	a.readPrefs()
	if root == folder {
		go func() { a.refresh(); a.readSteamCache() }()
	}
	go a.loop()
	return a
}
func (a *activityLog) refresh() {
	folder, id := steamHome()
	games := scanSteam(folder)
	a.Lock()
	defer a.Unlock()
	a.libraries = games
	a.localID = id
}
func (a *activityLog) save() {
	if a.blocked || !a.dirty {
		return
	}
	b, e := json.Marshal(a.history)
	if e == nil {
		e = atomicSave(a.datafile, b)
	}
	a.writeError = e != nil
	a.dirty = e != nil
}
func (a *activityLog) close() { close(a.stop); <-a.done }
func (a *activityLog) loop() {
	defer close(a.done)
	tick := time.NewTicker(500 * time.Millisecond)
	defer tick.Stop()
	for i := 0; ; i++ {
		select {
		case <-a.stop:
			a.Lock()
			a.save()
			a.Unlock()
			return
		case <-tick.C:
			a.Lock()
			running := a.enabled && !a.paused
			if running {
				path, age, service := foreground(a.prefs.Sites)
				a.sampleWindow(time.Now(), path, age, service)
			}
			if i%10 == 0 {
				a.save()
			}
			checkLocal := running && a.prefs.SteamCache && i%40 == 39
			syncNow := running && a.apiKey != "" && i%600 == 599
			details := running && a.prefs.SteamDetails && i%120 == 10
			a.Unlock()
			if details {
				go a.refreshDetails(false)
			}
			if running && i%240 == 239 {
				go a.refresh()
			}
			if checkLocal {
				go a.readSteamCache()
			}
			if syncNow {
				go a.syncSteam()
			}
		}
	}
}

// Clip each sample at last input + 10s. Drop sleeps and uncertain gaps.
func activeMillis(delta int64, previous, age int) int64 {
	if delta <= 0 || delta > 2000 || age < 0 || previous < 0 {
		return 0
	}
	end := min(delta, max(int64(0), 10000-int64(previous)))
	if int64(age) < delta {
		end = min(delta, end+min(delta-end, int64(age)))
	}
	return end
}
func (a *activityLog) sample(now time.Time, path string, age int) {
	a.sampleWindow(now, path, age, "")
}
func (a *activityLog) sampleWindow(now time.Time, path string, age int, service string) {
	before := a.last
	previous := a.prevAge
	a.last = now
	a.prevAge = age
	a.current = ""
	if path == "" || age < 0 || before.IsZero() {
		return
	}
	ms := activeMillis(now.Sub(before).Milliseconds(), previous, age)
	if ms == 0 {
		return
	}
	name := filepath.Base(path)
	if strings.EqualFold(name, "LockApp.exe") || strings.EqualFold(name, "LogonUI.exe") {
		return
	}
	id := "app:" + strings.ToLower(name)
	info := appInfo{Name: strings.TrimSuffix(name, filepath.Ext(name))}
	if game, ok := identify(a.libraries, path); ok {
		id = "steam:" + game.ID
		info.Name = game.Name
		info.Steam = game.ID
	} else if service == "Minecraft" {
		id = "app:minecraft-java"
		info.Name = "Minecraft Java"
	} else if a.prefs.Sites && service != "" && browserProcess(name) {
		id = "site:" + service
		info.Name = service
	} else if strings.EqualFold(path, os.Args[0]) {
		info.Name = "SramCramp Forge"
		id = "app:forge"
	}
	if old, seen := a.Apps[id]; !seen || old.Icon == "" && !a.triedIcons[id] {
		a.triedIcons[id] = true
		if !strings.HasPrefix(id, "site:") {
			info.Icon = appIcon(path)
		}
		a.Apps[id] = info
	}
	a.current = id
	from := before
	if previous >= 10000 {
		from = now.Add(-time.Duration(ms) * time.Millisecond)
	}
	for ms > 0 {
		d := from.Format(time.DateOnly)
		next := from.Add(time.Hour - time.Duration(from.Minute())*time.Minute - time.Duration(from.Second())*time.Second - time.Duration(from.Nanosecond()))
		part := min(ms, max(int64(1), next.UnixMilli()-from.UnixMilli()))
		if a.Days[d] == nil {
			a.Days[d] = map[string]int64{}
		}
		a.Days[d][id] += part
		if a.Windows == nil {
			a.Windows = map[string]map[string]activeWindow{}
		}
		if a.Windows[d] == nil {
			a.Windows[d] = map[string]activeWindow{}
		}
		span := a.Windows[d][id]
		if span.First == 0 || span.First > from.UnixMilli() {
			span.First = from.UnixMilli()
		}
		span.Last = max(span.Last, from.UnixMilli()+part-1)
		a.Windows[d][id] = span
		hours := a.Hours[d]
		hours[from.Hour()] += part
		a.Hours[d] = hours
		from = next
		ms -= part
	}
	a.dirty = true
}
func (a *activityLog) routes(mux *http.ServeMux) {
	mux.HandleFunc("GET /badge-icon/{app}/{file}", a.badgeIcon)
	mux.HandleFunc("POST /steam-details", func(w http.ResponseWriter, r *http.Request) { go a.refreshDetails(true) })
	mux.HandleFunc("POST /preferences", a.preferencesRoute)
	mux.HandleFunc("POST /steam-cache", func(w http.ResponseWriter, r *http.Request) { a.refresh(); a.readSteamCache() })
	mux.HandleFunc("GET /activity", func(w http.ResponseWriter, r *http.Request) {
		a.Lock()
		defer a.Unlock()
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]any{"desktop": desktop, "prefs": a.prefs, "prefError": a.prefError, "cache": a.cache.message, "scanning": a.cache.busy.Load(), "history": a.history, "enabled": a.enabled, "paused": a.paused, "current": a.current, "blocked": a.blocked, "error": a.writeError, "games": len(a.libraries), "localID": a.localID, "connected": a.apiKey != "", "status": a.status, "syncing": a.syncing, "loadingDetails": a.loadingDetails, "detailsStatus": a.detailsStatus})
	})
	mux.HandleFunc("POST /activity", func(w http.ResponseWriter, r *http.Request) {
		a.Lock()
		defer a.Unlock()
		if a.blocked {
			http.Error(w, "unreadable", 409)
			return
		}
		switch r.URL.Query().Get("mode") {
		case "on":
			a.enabled = true
			a.paused = false
		case "pause":
			a.paused = true
		case "off":
			a.enabled = false
			a.paused = false
		default:
			http.Error(w, "mode", 400)
			return
		}
		a.current = ""
		a.last = time.Time{}
		if a.prefs.Tracking != a.enabled {
			a.prefs.Tracking = a.enabled
			if !a.savePrefs() {
				http.Error(w, "settings", 500)
				return
			}
		}
		if a.enabled && !a.paused && root != "" {
			go a.readSteamCache()
		}
		a.save()
	})
	mux.HandleFunc("POST /steam", a.steamRequest)
}

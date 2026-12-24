package main

import (
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"time"
)

const releaseVersion = "1.4.0"

// The upgrade snapshot is immutable. A project and its imported files keep their locations.
func upgradeSnapshot(dir string) error {
	dst := filepath.Join(dir, "backups", "before-"+releaseVersion)
	if fi, e := os.Stat(dst); e == nil && fi.IsDir() {
		return nil
	}
	if e := os.MkdirAll(filepath.Dir(dst), 0700); e != nil {
		return e
	}
	tmp, e := os.MkdirTemp(filepath.Dir(dst), ".upgrade-")
	if e != nil {
		return e
	}
	defer os.RemoveAll(tmp)
	for _, f := range []string{"studio.json", "studio.json.bak", "activity.json", "preferences.json"} {
		b, e := os.ReadFile(filepath.Join(dir, f))
		if os.IsNotExist(e) {
			continue
		}
		if e != nil {
			return e
		}
		if e = os.WriteFile(filepath.Join(tmp, f), b, 0600); e != nil {
			return e
		}
	}
	return os.Rename(tmp, dst)
}

type preferences struct {
	Startup      bool
	Tracking     bool
	SteamCache   bool
	Sites        bool
	SteamDetails bool
}

func (a *activityLog) readPrefs() {
	real := desktop && root != "" && filepath.Dir(a.prefPath) == root
	a.prefs = preferences{Startup: real, Tracking: real, SteamCache: true}
	data, e := os.ReadFile(a.prefPath)
	first := os.IsNotExist(e)
	if !first && (e != nil || json.Unmarshal(data, &a.prefs) != nil) {
		a.prefError = "Не удалось открыть preferences.json. Автоматический учёт остановлен."
		a.prefs = preferences{}
		return
	}
	a.enabled = a.prefs.Tracking && !a.blocked
	if !real {
		return
	}
	if e = configureStartup(a.prefs.Startup, first); e != nil {
		a.prefs.Startup = false
		a.prefError = e.Error()
	}
	a.savePrefs()
}
func (a *activityLog) savePrefs() bool {
	b, err := json.Marshal(a.prefs)
	if err == nil {
		err = atomicSave(a.prefPath, b)
	}
	if err != nil {
		a.prefError = "Не удалось сохранить настройки запуска."
		return false
	}
	return true
}
func (a *activityLog) preferencesRoute(w http.ResponseWriter, r *http.Request) {
	a.Lock()
	defer a.Unlock()
	enabled := r.URL.Query().Get("enabled") == "1"
	a.prefError = ""
	switch r.URL.Query().Get("option") {
	case "startup":
		if !desktop {
			http.Error(w, "Только в приложении Windows", 400)
			return
		}
		if e := configureStartup(enabled, true); e != nil {
			a.prefError = e.Error()
			http.Error(w, a.prefError, 409)
			return
		}
		a.prefs.Startup = enabled
	case "sites":
		a.prefs.Sites = enabled
		a.last = time.Time{}
		a.current = ""
	case "details":
		a.prefs.SteamDetails = enabled
		if enabled {
			go a.refreshDetails(true)
		}
	case "steam":
		a.prefs.SteamCache = enabled
		if enabled {
			go a.readSteamCache()
		}
	default:
		http.Error(w, "Неизвестный параметр", 400)
		return
	}
	if !a.savePrefs() {
		http.Error(w, a.prefError, 500)
	}
}

package main

import "strings"

// The only allowed outputs are fixed service names. Never persist free-form titles,
// URL paths, search terms or excerpts from browser windows.
func browserProcess(name string) bool {
	switch strings.ToLower(name) {
	case "firefox.exe", "chrome.exe", "msedge.exe", "brave.exe", "opera.exe", "vivaldi.exe", "browser.exe", "waterfox.exe", "zen.exe":
		return true
	}
	return false
}

var knownServices = []struct{ title, service string }{
	{"youtube studio", "YouTube Studio"}, {"творческая студия youtube", "YouTube Studio"},
	{"youtube music", "YouTube Music"}, {"youtube", "YouTube"}, {"ютуб", "YouTube"},
	{"twitch", "Twitch"}, {"netflix", "Netflix"}, {"tiktok", "TikTok"}, {"reddit", "Reddit"},
	{"вконтакте", "ВКонтакте"}, {"vk видео", "VK Видео"}, {"rutube", "RuTube"},
	{"кинопоиск", "Кинопоиск"}, {"яндекс музыка", "Яндекс Музыка"}, {"spotify", "Spotify"},
	{"instagram", "Instagram"}, {"pinterest", "Pinterest"}, {"x.com", "X"},
	{"chatgpt", "ChatGPT"}, {"claude", "Claude"}, {"github", "GitHub"}, {"gitlab", "GitLab"},
	{"figma", "Figma"}, {"notion", "Notion"}, {"trello", "Trello"}, {"canva", "Canva"},
	{"google docs", "Google Docs"}, {"google документы", "Google Docs"}, {"google drive", "Google Drive"},
	{"google sheets", "Google Sheets"}, {"google таблицы", "Google Sheets"}, {"stack overflow", "Stack Overflow"},
	{"docs.google.com", "Google Docs"}, {"studio.youtube.com", "YouTube Studio"}, {"youtube.com", "YouTube"},
}

func recognizedService(title string) string {
	text := strings.ToLower(title)
	for _, s := range []string{"private browsing", "inprivate", "incognito", "приватн", "инкогнито"} {
		if strings.Contains(text, s) {
			return ""
		}
	}
	parts := strings.Split(strings.NewReplacer(" — ", " | ", " – ", " | ", " - ", " | ", " · ", " | ", " • ", " | ").Replace(text), " | ")
	// Only match a service label, never a keyword somewhere in a document.
	for _, rule := range knownServices {
		for _, p := range parts {
			if strings.TrimSpace(p) == rule.title {
				return rule.service
			}
		}
	}
	return ""
}

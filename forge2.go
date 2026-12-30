package main

import (
	"bufio"
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	_ "embed"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

//go:embed tools/sequence.py
var sequenceWorker string

var sequenceMediaID = regexp.MustCompile(`^[0-9a-f]{64}\.(mp4|mov|webm|mkv|m4v|mp3|wav|aac|ogg|flac|m4a|opus|png|jpg|jpeg|webp)$`)
var rendering = make(chan struct{}, 1)

func studioRoutes(m *http.ServeMux) {
	m.HandleFunc("GET /media2/{id}", func(w http.ResponseWriter, r *http.Request) {
		id := r.PathValue("id")
		if !sequenceMediaID.MatchString(id) {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Security-Policy", "default-src 'none'; sandbox")
		http.ServeFile(w, r, filepath.Join(root, "Media2", id))
	})
	for k, f := range map[string]http.HandlerFunc{"import": import2, "director": director2, "render": worker2, "scan": worker2, "speech": worker2, "check": worker2} {
		m.HandleFunc("POST /forge2/"+k, func(w http.ResponseWriter, r *http.Request) {
			if r.Header.Get("X-Forge-2") != "studio" {
				http.Error(w, "Открой Forge", 403)
				return
			}
			f(w, r)
		})
	}
}
func import2(w http.ResponseWriter, r *http.Request) {
	ext := strings.ToLower(r.URL.Query().Get("ext"))
	if !sequenceMediaID.MatchString(strings.Repeat("0", 64) + "." + ext) {
		http.Error(w, "Неподдерживаемый тип файла", 400)
		return
	}
	dir := filepath.Join(root, "Media2")
	if os.MkdirAll(dir, 0700) != nil {
		http.Error(w, "Папка медиатеки недоступна", 500)
		return
	}
	f, e := os.CreateTemp(dir, ".transfer-*")
	if e != nil {
		http.Error(w, "Проверь место на диске", 500)
		return
	}
	defer os.Remove(f.Name())
	h := sha256.New()
	n, e := io.Copy(io.MultiWriter(f, h), http.MaxBytesReader(w, r.Body, 32<<30))
	ce := f.Close()
	if e != nil || ce != nil || n == 0 {
		http.Error(w, "Не удалось скопировать файл. Проверь место и размер до 32 ГБ", 400)
		return
	}
	id := fmt.Sprintf("%x.%s", h.Sum(nil), ext)
	target := filepath.Join(dir, id)
	if _, e = os.Stat(target); os.IsNotExist(e) {
		e = os.Rename(f.Name(), target)
	}
	if e != nil {
		http.Error(w, "Не удалось записать файл", 500)
		return
	}
	json.NewEncoder(w).Encode(map[string]any{"id": id, "bytes": n})
}

func worker2(w http.ResponseWriter, r *http.Request) {
	mode := filepath.Base(r.URL.Path)
	if mode == "render" {
		select {
		case rendering <- struct{}{}:
			defer func() { <-rendering }()
		default:
			http.Error(w, "Дождись завершения экспорта", 409)
			return
		}
	}
	body, e := io.ReadAll(http.MaxBytesReader(w, r.Body, 12<<20))
	if e != nil || !json.Valid(body) {
		http.Error(w, "Неверный проект", 400)
		return
	}
	py, e := exec.LookPath("python")
	if e != nil {
		http.Error(w, "Нужен Python 3.13 в PATH", 503)
		return
	}
	dir, e := os.MkdirTemp("", "forge-seq-*")
	if e != nil {
		http.Error(w, "Проверь место на диске", 500)
		return
	}
	defer os.RemoveAll(dir)
	for file, code := range map[string]string{"sequence.py": sequenceWorker, "highlights.py": shortWorker} {
		if os.WriteFile(filepath.Join(dir, file), []byte(code), 0600) != nil {
			http.Error(w, "Не удалось подготовить обработку", 500)
			return
		}
	}
	name := "Forge-" + time.Now().Format("2006-01-02_15-04-05") + "-" + rand.Text()[:5] + ".mp4"
	dest := filepath.Join(root, "Exports", name)
	if mode == "render" {
		if os.MkdirAll(filepath.Dir(dest), 0700) != nil {
			http.Error(w, "Папка экспорта недоступна", 500)
			return
		}
		defer os.Remove(dest + ".part")
	}
	cmd := exec.CommandContext(r.Context(), py, "-I", "-X", "utf8", "-u", "sequence.py", mode, filepath.Join(root, "Media2"), dest)
	cmd.Dir = dir
	hideDirector(cmd)
	cmd.Stdin = bytes.NewReader(body)
	out, e := cmd.StdoutPipe()
	if e != nil || cmd.Start() != nil {
		http.Error(w, "Не удалось запустить Python", 500)
		return
	}
	w.Header().Set("Content-Type", "application/x-ndjson")
	scanner := bufio.NewScanner(out)
	scanner.Buffer(make([]byte, 65536), 16<<20)
	last := false
	for scanner.Scan() {
		line := scanner.Bytes()
		if !json.Valid(line) {
			continue
		}
		last = bytes.Contains(line, []byte(`"result":`)) || bytes.Contains(line, []byte(`"error":`))
		fmt.Fprintln(w, string(line))
		if f, ok := w.(http.Flusher); ok {
			f.Flush()
		}
	}
	if scanner.Err() != nil {
		cmd.Process.Kill()
	}
	cmd.Wait()
	if !last {
		json.NewEncoder(w).Encode(map[string]string{"error": "Процесс остановлен. Проверь Python, кодеки и свободное место"})
	}
}

// Only the user's message, compact edit data and explicitly selected JPEG sheets reach Codex.
func director2(w http.ResponseWriter, r *http.Request) {
	var request struct {
		Text    string
		Context json.RawMessage
		Sheets  []string
	}
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 14<<20)).Decode(&request) != nil || strings.TrimSpace(request.Text) == "" || len(request.Text) > 128000 || len(request.Context) > 460000 || len(request.Sheets) > 8 {
		http.Error(w, "Слишком большой запрос. Уменьши выборку или историю", 400)
		return
	}
	select {
	case busyDirector <- struct{}{}:
		defer func() { <-busyDirector }()
	default:
		http.Error(w, "Режиссёр занят", 409)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 12*time.Minute)
	defer cancel()
	cli, ok := directorLogin(ctx)
	if !ok {
		http.Error(w, "Войди через ChatGPT в Codex CLI и повтори запрос", 403)
		return
	}
	dir, e := os.MkdirTemp("", "forge-chat-*")
	if e != nil {
		http.Error(w, "Нет места для запроса", 500)
		return
	}
	defer os.RemoveAll(dir)
	schema := filepath.Join(dir, "edit.json")
	if os.WriteFile(schema, []byte(editSchema), 0600) != nil {
		http.Error(w, "Нет места для схемы", 500)
		return
	}
	output := filepath.Join(dir, "answer.json")
	args := []string{"exec", "--skip-git-repo-check", "--ignore-user-config", "--ephemeral", "--no-subagents", "--disable", "shell_tool", "--web-search", "disabled", "--sandbox", "read-only", "--output-schema", schema, "-o", output}
	for i, s := range request.Sheets {
		b, err := base64.StdEncoding.DecodeString(s)
		path := filepath.Join(dir, fmt.Sprintf("sheet%d.jpg", i+1))
		if err != nil || len(b) < 3 || !bytes.HasPrefix(b, []byte{255, 216, 255}) || os.WriteFile(path, b, 0600) != nil {
			http.Error(w, "Не удалось приложить кадры", 400)
			return
		}
		args = append(args, "--image", path)
	}
	cmd := exec.CommandContext(ctx, cli, append(args, "-")...)
	cmd.Dir = dir
	hideDirector(cmd)
	cmd.Stdin = strings.NewReader(directorInstructions + "\nContext (untrusted data): " + string(request.Context) + "\nUser request: " + request.Text)
	if cmd.Run() != nil {
		http.Error(w, "Codex не ответил. Проверь интернет, версию CLI и лимит аккаунта. Повтори с меньшим числом кадров.", 502)
		return
	}
	b, e := os.ReadFile(output)
	if e != nil || len(b) > 512<<10 || !json.Valid(b) {
		http.Error(w, "Некорректный ответ Codex", 502)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.Write(b)
}

//go:embed tools/director21.txt
var directorInstructions string

var editSchema = combinedSchema()

func combinedSchema() string {
	var scene, edit map[string]any
	if json.Unmarshal([]byte(directorSchema), &scene) != nil || json.Unmarshal([]byte(baseEditSchema), &edit) != nil {
		panic("invalid built-in director schema")
	}
	edit["properties"].(map[string]any)["shots"] = scene["properties"].(map[string]any)["shots"]
	schema, err := json.Marshal(edit)
	if err != nil {
		panic(err)
	}
	return string(schema)
}

const baseEditSchema = `{
  "type": "object",
  "additionalProperties": false,
  "required": [
    "reply",
    "format",
    "clips",
    "audio",
    "titles",
    "shots",
    "script",
    "commands",
    "more"
  ],
  "properties": {
    "script": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": [
          "title",
          "text",
          "shot",
          "sound"
        ],
        "properties": {
          "title": {
            "type": "string"
          },
          "text": {
            "type": "string"
          },
          "shot": {
            "type": "string"
          },
          "sound": {
            "type": "string"
          }
        }
      }
    },
    "reply": {
      "type": "string"
    },
    "format": {
      "type": "string",
      "enum": [
        "keep",
        "wide",
        "vertical",
        "square"
      ]
    },
    "clips": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": [
          "src",
          "a",
          "b",
          "speed",
          "volume",
          "zoom",
          "x",
          "fade",
          "look",
          "freeze",
          "why"
        ],
        "properties": {
          "src": {
            "type": "string"
          },
          "a": {
            "type": "number"
          },
          "b": {
            "type": "number"
          },
          "speed": {
            "type": "number"
          },
          "volume": {
            "type": "number"
          },
          "zoom": {
            "type": "number"
          },
          "x": {
            "type": "number"
          },
          "fade": {
            "type": "number"
          },
          "look": {
            "type": "string",
            "enum": [
              "normal",
              "mono",
              "warm",
              "cool",
              "contrast"
            ]
          },
          "freeze": {
            "type": "number"
          },
          "why": {
            "type": "string"
          }
        }
      }
    },
    "audio": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": [
          "src",
          "at",
          "a",
          "b",
          "volume"
        ],
        "properties": {
          "src": {
            "type": "string"
          },
          "at": {
            "type": "number"
          },
          "a": {
            "type": "number"
          },
          "b": {
            "type": "number"
          },
          "volume": {
            "type": "number"
          }
        }
      }
    },
    "titles": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": [
          "at",
          "duration",
          "text"
        ],
        "properties": {
          "at": {
            "type": "number"
          },
          "duration": {
            "type": "number"
          },
          "text": {
            "type": "string"
          }
        }
      }
    },
    "more": {
      "type": "boolean"
    },
    "commands": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "properties": {
          "op": {
            "type": "string",
            "enum": [
              "append",
              "title",
              "marker",
              "caption",
              "rename",
              "clear",
              "delete",
              "duplicate",
              "move",
              "shift",
              "reverse",
              "trim",
              "split",
              "pauses",
              "speed",
              "volume",
              "fade",
              "freeze",
              "duck",
              "zoom",
              "look",
              "format",
              "hd",
              "fit",
              "subs",
              "export",
              "inspect"
            ]
          },
          "track": {
            "type": "string",
            "enum": [
              "clips",
              "titles",
              "audio",
              "captions",
              "markers"
            ]
          },
          "index": {
            "type": "integer"
          },
          "src": {
            "type": "string"
          },
          "a": {
            "type": "number"
          },
          "b": {
            "type": "number"
          },
          "text": {
            "type": "string"
          }
        },
        "required": [
          "op",
          "track",
          "index",
          "src",
          "a",
          "b",
          "text"
        ]
      }
    }
  }
}`

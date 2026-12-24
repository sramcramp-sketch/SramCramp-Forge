package main

import (
	"fmt"
	webview "github.com/jchv/go-webview2"
	"github.com/jchv/go-webview2/webviewloader"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

var user = syscall.NewLazyDLL("user32.dll")

func str(s string) *uint16 { p, _ := syscall.UTF16PtrFromString(s); return p }
func showError(s string) {
	user.NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(str(s))), uintptr(unsafe.Pointer(str("SramCramp • Forge"))), 16)
}
func single() bool {
	h, _, e := syscall.NewLazyDLL("kernel32.dll").NewProc("CreateMutexW").Call(0, 0, uintptr(unsafe.Pointer(str("Local\\SramCrampForgeStudio_1"))))
	return h != 0 && e != syscall.Errno(183)
}
func openFolder(path string) {
	exec.Command(filepath.Join(os.Getenv("SystemRoot"), "explorer.exe"), path).Start()
}

const desktop = true

func launch(url string) error {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	missing := fmt.Errorf("Для окна Forge нужен Microsoft Edge WebView2 Runtime (Evergreen x64). Установите его с developer.microsoft.com/microsoft-edge/webview2 и откройте Forge снова.")
	if v, e := webviewloader.GetInstalledVersion(); e != nil || v == "" {
		return missing
	}
	user.NewProc("SetProcessDPIAware").Call()
	screen := user.NewProc("GetSystemMetrics")
	width, _, _ := screen.Call(0)
	height, _, _ := screen.Call(1)
	view := webview.NewWithOptions(webview.WebViewOptions{
		DataPath:      filepath.Join(os.Getenv("LOCALAPPDATA"), "SramCramp", "ForgeView"),
		AutoFocus:     true,
		WindowOptions: webview.WindowOptions{Title: "SramCramp Forge", Width: min(1550, uint(width)*94/100), Height: min(1000, uint(height)*88/100), Center: true, IconId: 1},
	})
	if view == nil {
		return missing
	}
	hw := uintptr(view.Window())
	bindFullScreen(view, hw)
	var dark uint32 = 1
	syscall.NewLazyDLL("dwmapi.dll").NewProc("DwmSetWindowAttribute").Call(hw, 20, uintptr(unsafe.Pointer(&dark)), 4)
	// Keep the native window alive until pending edits have reached disk.
	var old uintptr
	var closing time.Time
	allowed := false
	view.Bind("forgeWindowClose", func() { view.Dispatch(func() { allowed = true; view.Destroy() }) })
	proc := syscall.NewCallback(func(h, m, w, l uintptr) uintptr {
		if m == 0x10 && !allowed {
			if !closing.IsZero() && time.Since(closing) > 4*time.Second {
				v, _, _ := user.NewProc("MessageBoxW").Call(h, uintptr(unsafe.Pointer(str("Закрыть без ожидания? Несохранённые правки могут потеряться."))), uintptr(unsafe.Pointer(str("Forge"))), 0x134)
				if v != 6 {
					closing = time.Time{}
					return 0
				}
			} else {
				if closing.IsZero() {
					closing = time.Now()
				}
				view.Dispatch(func() { view.Eval("window.finishForge ? window.finishForge() : window.forgeWindowClose()") })
				return 0
			}
		}
		return callOld(old, h, m, w, l)
	})
	old, _, _ = user.NewProc("SetWindowLongPtrW").Call(hw, ^uintptr(3), proc)
	view.Navigate(url)
	view.Run()
	return nil
}
func callOld(old, h, m, w, l uintptr) uintptr {
	r, _, _ := user.NewProc("CallWindowProcW").Call(old, h, m, w, l)
	return r
}
func initKeys() {
	go func() {
		runtime.LockOSThread()
		defer runtime.UnlockOSThread()
		register := user.NewProc("RegisterHotKey")
		unregister := user.NewProc("UnregisterHotKey")
		peek := user.NewProc("PeekMessageW")
		var m struct {
			Window         uintptr
			Message        uint32
			WParam, LParam uintptr
			Time           uint32
			X, Y           int32
			Spare          uint32
		}
		active := false
		for {
			need := sessionEnd.Load() > time.Now().UnixMilli()
			if active != need {
				active = need
				mask := uint32(0)
				for i := 0; i < 4; i++ {
					if active {
						v, _, _ := register.Call(0, uintptr(i+1), 0x4003, uintptr(0x75+i))
						if v != 0 {
							mask |= 1 << i
						}
					} else {
						unregister.Call(0, uintptr(i+1))
					}
				}
				keyMask.Store(mask)
				emit("bindings", "", 0)
			}
			if !active {
				time.Sleep(180 * time.Millisecond)
				continue
			}
			for {
				v, _, _ := peek.Call(uintptr(unsafe.Pointer(&m)), 0, 0x312, 0x312, 1)
				if v == 0 {
					break
				}
				if m.Message == 0x312 && m.WParam >= 1 && m.WParam <= 4 {
					emit("key", "", int64(m.WParam))
				}
			}
			time.Sleep(35 * time.Millisecond)
		}
	}()
}

var fore = user.NewProc("GetForegroundWindow")
var pidOf = user.NewProc("GetWindowThreadProcessId")
var caption = user.NewProc("GetWindowTextW")
var idle = user.NewProc("GetLastInputInfo")
var kernel = syscall.NewLazyDLL("kernel32.dll")
var ticks = kernel.NewProc("GetTickCount")
var queryPath = kernel.NewProc("QueryFullProcessImageNameW")

func focus() string {
	li := [2]uint32{8, 0}
	now, _, _ := ticks.Call()
	ok, _, _ := idle.Call(uintptr(unsafe.Pointer(&li)))
	if ok != 0 && uint32(now)-li[1] >= 10000 {
		return "idle"
	}
	h, _, _ := fore.Call()
	var pid uint32
	pidOf.Call(h, uintptr(unsafe.Pointer(&pid)))
	proc, err := syscall.OpenProcess(0x1000, false, pid)
	if err != nil {
		return "other"
	}
	defer syscall.CloseHandle(proc)
	var file [1024]uint16
	size := uint32(len(file))
	queryPath.Call(uintptr(proc), 0, uintptr(unsafe.Pointer(&file[0])), uintptr(unsafe.Pointer(&size)))
	name := strings.ToLower(filepath.Base(syscall.UTF16ToString(file[:])))
	switch name {
	case strings.ToLower(filepath.Base(os.Args[0])):
		return "studio"
	case "resolve.exe":
		return "edit"
	case "obs64.exe", "obs32.exe":
		return "obs"
	case "chatgpt.exe":
		return "ai"
	case "minecraft.windows.exe", "minecraft.exe":
		return "game"
	case "javaw.exe", "java.exe", "chrome.exe", "firefox.exe", "msedge.exe", "brave.exe", "opera.exe", "browser.exe", "vivaldi.exe", "zen.exe":
		var title [512]uint16
		caption.Call(h, uintptr(unsafe.Pointer(&title[0])), 512)
		s := strings.ToLower(syscall.UTF16ToString(title[:]))
		if strings.HasPrefix(name, "java") {
			if strings.Contains(s, "minecraft") {
				return "game"
			}
			return "other"
		}
		if strings.Contains(s, "sramcramp · forge") {
			return "studio"
		}
		if strings.Contains(s, "chatgpt") {
			return "ai"
		}
	}
	return "other"
}

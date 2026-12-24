package main

import (
	"fmt"
	webview "github.com/jchv/go-webview2"
	"golang.org/x/sys/windows/registry"
	"os"
	"strings"
	"unsafe"
)

// Only the current user's visible Startup Apps entry. Honor a manual removal.
func configureStartup(want, explicit bool) error {
	path, err := os.Executable()
	if err != nil {
		return err
	}
	k, err := registry.OpenKey(registry.CURRENT_USER, `Software\Microsoft\Windows\CurrentVersion\Run`, registry.QUERY_VALUE|registry.SET_VALUE)
	if err != nil {
		return fmt.Errorf("Windows не разрешила изменить автозагрузку.")
	}
	defer k.Close()
	const title = "SramCramp Forge"
	old, _, e := k.GetStringValue(title)
	if e != nil && e != registry.ErrNotExist {
		return e
	}
	if old != "" && !strings.HasSuffix(old, `" --startup`) {
		return fmt.Errorf("В автозагрузке уже есть другая запись Forge.")
	}
	if !want {
		if old != "" {
			return k.DeleteValue(title)
		}
		return nil
	}
	if !explicit && old == "" {
		return fmt.Errorf("Запись удалена из автозагрузки Windows. Включи её в настройках при необходимости.")
	}
	cmd := `"` + path + `" --startup`
	if len([]rune(cmd)) > 258 {
		return fmt.Errorf("Для автозапуска перенеси EXE в папку с более коротким путём.")
	}
	if old == cmd {
		return nil
	}
	return k.SetStringValue(title, cmd)
}

type rectangle struct{ Left, Top, Right, Bottom int32 }

func bindFullScreen(view webview.WebView, h uintptr) {
	var before rectangle
	var style uintptr
	var zoomed, active bool
	show := user.NewProc("ShowWindow")
	setStyle := user.NewProc("SetWindowLongPtrW")
	position := user.NewProc("SetWindowPos")
	const index = ^uintptr(15)
	view.Bind("forgeExpand", func(want bool) {
		view.Dispatch(func() {
			if active == want {
				return
			}
			var target rectangle
			if want {
				monitor, _, _ := user.NewProc("MonitorFromWindow").Call(h, 2)
				info := struct {
					Size         uint32
					Bounds, Work rectangle
					Flags        uint32
				}{}
				info.Size = uint32(unsafe.Sizeof(info))
				if ok, _, _ := user.NewProc("GetMonitorInfoW").Call(monitor, uintptr(unsafe.Pointer(&info))); ok == 0 {
					return
				}
				z, _, _ := user.NewProc("IsZoomed").Call(h)
				zoomed = z != 0
				if zoomed {
					show.Call(h, 9)
				}
				style, _, _ = user.NewProc("GetWindowLongPtrW").Call(h, index)
				user.NewProc("GetWindowRect").Call(h, uintptr(unsafe.Pointer(&before)))
				setStyle.Call(h, index, style&^0x00cf0000)
				target = info.Bounds
			} else {
				setStyle.Call(h, index, style)
				target = before
			}
			position.Call(h, 0, uintptr(target.Left), uintptr(target.Top), uintptr(target.Right-target.Left), uintptr(target.Bottom-target.Top), 0x24)
			if !want && zoomed {
				show.Call(h, 3)
			}
			active = want
		})
	})
	if len(os.Args) > 1 && os.Args[1] == "--startup" {
		show.Call(h, 7)
	}
}

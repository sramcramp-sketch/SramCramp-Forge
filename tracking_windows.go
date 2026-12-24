package main

import (
	"bytes"
	"encoding/base64"
	"golang.org/x/sys/windows/registry"
	"image"
	"image/png"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"unsafe"
)

func steamHome() (string, string) {
	var dir, id string
	if k, e := registry.OpenKey(registry.CURRENT_USER, "Software\\Valve\\Steam", registry.QUERY_VALUE); e == nil {
		defer k.Close()
		dir, _, _ = k.GetStringValue("SteamPath")
	}
	if dir == "" {
		dir = filepath.Join(os.Getenv("ProgramFiles(x86)"), "Steam")
	}
	if k, e := registry.OpenKey(registry.CURRENT_USER, "Software\\Valve\\Steam\\ActiveProcess", registry.QUERY_VALUE); e == nil {
		defer k.Close()
		if n, _, e := k.GetIntegerValue("ActiveUser"); e == nil && n > 0 {
			id = strconv.FormatUint(n+76561197960265728, 10)
		}
	}
	return dir, id
}

// Only return a fixed label for recognized services or Minecraft Java.
func foreground(sites bool) (string, int, string) {
	li := [2]uint32{8, 0}
	ok, _, _ := idle.Call(uintptr(unsafe.Pointer(&li)))
	if ok == 0 {
		return "", -1, ""
	}
	n, _, _ := ticks.Call()
	age := int(uint32(n) - li[1])
	h, _, _ := fore.Call()
	if h == 0 {
		return "", age, ""
	}
	var pid uint32
	pidOf.Call(h, uintptr(unsafe.Pointer(&pid)))
	proc, err := syscall.OpenProcess(0x1000, false, pid)
	if err != nil {
		return "", age, ""
	}
	defer syscall.CloseHandle(proc)
	var file [32768]uint16
	size := uint32(len(file))
	ok, _, _ = queryPath.Call(uintptr(proc), 0, uintptr(unsafe.Pointer(&file[0])), uintptr(unsafe.Pointer(&size)))
	if ok == 0 {
		return "", age, ""
	}
	path := syscall.UTF16ToString(file[:size])
	name := strings.ToLower(filepath.Base(path))
	service := ""
	if (sites && browserProcess(name)) || name == "javaw.exe" || name == "java.exe" {
		var title [1024]uint16
		caption.Call(h, uintptr(unsafe.Pointer(&title[0])), 1024)
		text := syscall.UTF16ToString(title[:])
		if browserProcess(name) {
			service = recognizedService(text)
		} else if strings.HasPrefix(strings.ToLower(text), "minecraft ") {
			service = "Minecraft"
		}
	}
	return path, age, service
}

var gdi = syscall.NewLazyDLL("gdi32.dll")
var shell = syscall.NewLazyDLL("shell32.dll")

func appIcon(path string) string {
	var icon uintptr
	if n, _, _ := shell.NewProc("ExtractIconExW").Call(uintptr(unsafe.Pointer(str(path))), 0, uintptr(unsafe.Pointer(&icon)), 0, 1); n != 1 || icon == 0 {
		return ""
	}
	defer user.NewProc("DestroyIcon").Call(icon)
	dc, _, _ := gdi.NewProc("CreateCompatibleDC").Call(0)
	if dc == 0 {
		return ""
	}
	defer gdi.NewProc("DeleteDC").Call(dc)
	// Top-down 32-bit DIB in premultiplied BGRA.
	header := [11]uint32{40, 32, ^uint32(31), 32<<16 | 1}
	var ptr *byte
	bm, _, _ := gdi.NewProc("CreateDIBSection").Call(dc, uintptr(unsafe.Pointer(&header)), 0, uintptr(unsafe.Pointer(&ptr)), 0, 0)
	if bm == 0 || ptr == nil {
		return ""
	}
	defer gdi.NewProc("DeleteObject").Call(bm)
	previous, _, _ := gdi.NewProc("SelectObject").Call(dc, bm)
	defer gdi.NewProc("SelectObject").Call(dc, previous)
	pixels := unsafe.Slice(ptr, 4096)
	clear(pixels)
	if n, _, _ := user.NewProc("DrawIconEx").Call(dc, 0, 0, icon, 32, 32, 0, 0, 3); n == 0 {
		return ""
	}
	gdi.NewProc("GdiFlush").Call()
	im := image.NewRGBA(image.Rect(0, 0, 32, 32))
	visible := false
	for i := 0; i < len(pixels); i += 4 {
		im.Pix[i], im.Pix[i+1], im.Pix[i+2], im.Pix[i+3] = pixels[i+2], pixels[i+1], pixels[i], pixels[i+3]
		visible = visible || pixels[i+3] > 0
	}
	if !visible {
		return ""
	}
	var b bytes.Buffer
	if png.Encode(&b, im) != nil {
		return ""
	}
	return "data:image/png;base64," + base64.StdEncoding.EncodeToString(b.Bytes())
}

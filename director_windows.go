package main

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
)

func hideDirector(c *exec.Cmd) { c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true} }

func desktopCodex(ctx context.Context) string {
	ps := filepath.Join(os.Getenv("SystemRoot"), "System32", "WindowsPowerShell", "v1.0", "powershell.exe")
	cmd := exec.CommandContext(ctx, ps, "-NoProfile", "-NonInteractive", "-Command", "(Get-AppxPackage -Name OpenAI.Codex | Select-Object -First 1).InstallLocation")
	hideDirector(cmd)
	b, e := cmd.Output()
	dir := strings.TrimSpace(string(b))
	if e != nil || !filepath.IsAbs(dir) {
		return ""
	}
	return filepath.Join(dir, "app", "resources", "codex.exe")
}

//go:build !windows

package main

import (
	"context"
	"os/exec"
)

func desktopCodex(context.Context) string { return "" }

func hideDirector(c *exec.Cmd) {}

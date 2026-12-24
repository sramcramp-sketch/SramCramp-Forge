package main

import "fmt"

func initKeys()               {}
func showError(s string)      { panic(s) }
func single() bool            { return true }
func openFolder(string)       {}
func launch(url string) error { fmt.Println(url); return nil }
func focus() string           { return "studio" }

const desktop = false

func foreground(bool) (string, int, string) { return "", -1, "" }
func appIcon(string) string                 { return "" }
func steamHome() (string, string)           { return "", "" }
func configureStartup(bool, bool) error     { return nil }

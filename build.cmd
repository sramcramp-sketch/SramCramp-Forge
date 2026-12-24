@echo off
setlocal
cd /d "%~dp0"
set GOOS=windows
set GOARCH=amd64
set CGO_ENABLED=0
go test ./... || exit /b 1
go build -buildvcs=false -trimpath -ldflags="-s -w -H windowsgui" -o SramCramp-Forge-1.2.0-x64.exe . || exit /b 1
echo Built SramCramp-Forge-1.2.0-x64.exe

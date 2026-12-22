//go:build windows && amd64

package main

import (
	"bytes"
	"context"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"syscall"
	"testing"
	"time"
	"unsafe"
)

// CI only. Never target an existing browser profile or a different process.
// Call the shipped selection helper against a synthetic selection only.
func TestProbe(t *testing.T) {
	exe := os.Getenv("WF_TEST_EXE")
	if exe == "" || os.Getenv("GITHUB_ACTIONS") != "true" {
		t.Skip("disposable Windows runner only")
	}
	owner := func() uint32 {
		var pid uint32
		ui("GetWindowThreadProcessId", ui("GetForegroundWindow"), uintptr(unsafe.Pointer(&pid)))
		return pid
	}
	probe := func(t *testing.T, pid int) {
		if owner() != uint32(pid) {
			t.Log("PROBE", t.Name(), "foreground not owned by fixture")
			return
		}
		start := time.Now()
		ctx, cancel := context.WithTimeout(context.Background(), 900*time.Millisecond)
		defer cancel()
		cmd := exec.CommandContext(ctx, exe, "--selection")
		cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
		var stage bytes.Buffer
		cmd.Stderr = &stage
		cmd.Env = append(os.Environ(), "WF_TEST_PROBE=1")
		data, err := cmd.Output()
		if owner() != uint32(pid) {
			t.Log("PROBE", t.Name(), "fixture lost focus")
			return
		}
		if err != nil || string(data) != "deposits" {
			t.Log("PROBE", t.Name(), "manual input required", time.Since(start), err, stage.String())
			return
		}
		t.Log("PROBE", t.Name(), "selection matched", time.Since(start))
	}
	t.Run("Edit", func(t *testing.T) {
		runtime.LockOSThread()
		defer runtime.UnlockOSThread()
		shelf = Shelf{Key: "D", Books: []Book{{Name: "demo"}}}
		if err := createWindow(false); err != nil {
			t.Fatal(err)
		}
		defer ui("DestroyWindow", window)
		ui("ShowWindow", window, 5)
		ui("SetForegroundWindow", window)
		set(raw, "deposits")
		ui("SetFocus", controls[raw])
		send(raw, 0xb1, 0, 8)
		done := make(chan struct{})
		go func() { defer close(done); probe(t, os.Getpid()) }()
		var m msg
		for {
			select {
			case <-done:
				return
			default:
			}
			for ui("PeekMessageW", uintptr(unsafe.Pointer(&m)), 0, 0, 0, 1) != 0 {
				ui("TranslateMessage", uintptr(unsafe.Pointer(&m)))
				ui("DispatchMessageW", uintptr(unsafe.Pointer(&m)))
			}
			time.Sleep(time.Millisecond)
		}
	})
	for _, a := range []struct{ label, rel string }{{"Chrome", "Google/Chrome/Application/chrome.exe"}, {"Edge", "Microsoft/Edge/Application/msedge.exe"}} {
		t.Run(a.label, func(t *testing.T) {
			var bin string
			for _, root := range []string{"ProgramFiles", "ProgramFiles(x86)"} {
				path := filepath.Join(os.Getenv(root), a.rel)
				if _, e := os.Stat(path); e == nil {
					bin = path
					break
				}
			}
			if bin == "" {
				t.Skip("not installed")
			}
			version, e := exec.Command("powershell.exe", "-NoProfile", "-Command", "(Get-Item -LiteralPath '"+bin+"').VersionInfo.ProductVersion").Output()
			if e == nil {
				t.Log(a.label, string(version))
			}
			root, err := os.MkdirTemp("", "wf-browser-fixture-")
			if err != nil {
				t.Fatal(err)
			}
			defer os.RemoveAll(root)
			page := filepath.Join(root, "fixture.html")
			err = os.WriteFile(page, []byte(`<html lang=en><title>Fixture</title><body><textarea autofocus>deposits</textarea><p id="article" tabindex="0">deposits help a business.</p><script>const el=document.querySelector("textarea");function ready(){el.focus();el.select()}onfocus=ready;setTimeout(ready,500);
 setTimeout(()=>{onfocus=null;const p=document.getElementById("article");p.focus();let r=document.createRange();r.setStart(p.firstChild,0);r.setEnd(p.firstChild,8);getSelection().removeAllRanges();getSelection().addRange(r)},8500)</script>`), 0600)
			if err != nil {
				t.Fatal(err)
			}
			u := url.URL{Scheme: "file", Path: "/" + filepath.ToSlash(page)}
			ctx, cancel := context.WithTimeout(context.Background(), 25*time.Second)
			defer cancel()
			cmd := exec.CommandContext(ctx, bin, "--user-data-dir="+filepath.Join(root, "fixture"), "--no-first-run", "--no-default-browser-check", "--disable-background-networking", "--disable-sync", "--app="+u.String())
			if err := cmd.Start(); err != nil {
				t.Skip("could not launch fixture")
			}
			defer func() {
				if owner() == uint32(cmd.Process.Pid) {
					ui("PostMessageW", ui("GetForegroundWindow"), wmClose, 0, 0)
				}
				time.Sleep(time.Second)
				cancel()
				cmd.Wait()
				time.Sleep(time.Second)
			}()
			time.Sleep(6 * time.Second)
			t.Run("field", func(t *testing.T) { probe(t, cmd.Process.Pid) })
			time.Sleep(7 * time.Second)
			t.Run("article", func(t *testing.T) { probe(t, cmd.Process.Pid) })
		})
	}
}

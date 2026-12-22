//go:build windows && amd64

package main

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"syscall"
	"testing"
	"time"
	"unsafe"
)

// Same Win32 controls and dictionary as the assistant. No keyboard registration,
// no foreground access and no clipboard. Numbers cover the test process only.
func TestNativeCard(t *testing.T) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	path = filepath.Join(t.TempDir(), "local.json")
	shelf, _ = load(path)
	dictionary.Dir = "../reader/dict"
	if e := createWindow(false); e != nil {
		t.Fatal(e)
	}
	defer ui("DestroyWindow", window)
	proc, _, _ := kernel.NewProc("GetCurrentProcess").Call()
	info := syscall.NewLazyDLL("psapi.dll").NewProc("GetProcessMemoryInfo")
	var peak uint64
	sample := func(label string) {
		// PROCESS_MEMORY_COUNTERS_EX2 on x64. Older Windows may only provide EX.
		var c [12]uint64
		ok, _, _ := info.Call(proc, uintptr(unsafe.Pointer(&c)), 96)
		if ok == 0 {
			ok, _, _ = info.Call(proc, uintptr(unsafe.Pointer(&c)), 80)
		}
		if ok == 0 {
			t.Fatal("GetProcessMemoryInfo")
		}
		peak = max(peak, c[10])
		if label != "" {
			t.Logf("%s: WS %.2f MiB, private commit %.2f MiB, private WS %.2f MiB (0 = unavailable)", label, float64(c[2])/1048576, float64(c[9])/1048576, float64(c[10])/1048576)
		}
	}
	sample("start")
	start := time.Now()
	for i := 0; i < 100; i++ {
		word := []string{"deposits", "running", "studies", "went", "two-phase", "don't", "measure", "apple", "fox", "scale"}[i%10]
		set(raw, word)
		command(search, 0)
		if !han.MatchString(get(meaning)) {
			t.Fatal("no meaning", i)
		}
		if i == 0 {
			sample("first")
			command(save, 0)
			command(save, 0)
			if len(shelf.Books[0].Entries) != 1 {
				t.Fatal("dedup")
			}
		}
		sample("")
	}
	t.Logf("100 queries in %s, sampled private WS high %.2f MiB", time.Since(start), float64(peak)/1048576)
	sample("100")
	hide()
	sample("hidden")
}

// Start only the test copy and send synthetic queries to its own controls.
// Check ownership before touching a window. Never read the foreground selection.
func TestPortable(t *testing.T) {
	exe := os.Getenv("WF_TEST_EXE")
	if exe == "" {
		t.Skip("set WF_TEST_EXE to test the built executable")
	}
	for n := 1; n <= 3; n++ {
		t.Run(string(rune('0'+n)), func(t *testing.T) {
			ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
			defer cancel()
			cmd := exec.CommandContext(ctx, exe)
			cmd.Env = append(os.Environ(), "APPDATA="+t.TempDir())
			if err := cmd.Start(); err != nil {
				t.Fatal(err)
			}
			process, _, _ := kernel.NewProc("OpenProcess").Call(0x0410, 0, uintptr(cmd.Process.Pid))
			if process == 0 {
				t.Fatal("cannot sample test process")
			}
			defer syscall.CloseHandle(syscall.Handle(process))
			var h uintptr
			for i := 0; i < 100; i++ {
				time.Sleep(50 * time.Millisecond)
				h = ui("FindWindowW", uintptr(unsafe.Pointer(wide("WordFarmLookupLocal"))), 0)
				var pid uint32
				ui("GetWindowThreadProcessId", h, uintptr(unsafe.Pointer(&pid)))
				if h != 0 && pid != uint32(cmd.Process.Pid) {
					t.Fatal("another instance is running")
				}
				if h != 0 && ui("IsWindowVisible", h) != 0 {
					break
				}
			}
			if h == 0 || ui("IsWindowVisible", h) == 0 {
				t.Fatal("no visible assistant")
			}
			time.Sleep(time.Second)
			var high uint64
			info := syscall.NewLazyDLL("psapi.dll").NewProc("GetProcessMemoryInfo")
			sample := func(tag string) {
				var c [12]uint64
				ok, _, _ := info.Call(process, uintptr(unsafe.Pointer(&c)), 96)
				if ok == 0 {
					ok, _, _ = info.Call(process, uintptr(unsafe.Pointer(&c)), 80)
				}
				if ok == 0 {
					t.Fatal("no memory counters")
				}
				high = max(high, c[10])
				if tag != "" {
					t.Logf("EXE %s WS %.2f MiB commit %.2f MiB private WS %.2f MiB (zero unavailable)", tag, float64(c[2])/1048576, float64(c[9])/1048576, float64(c[10])/1048576)
				}
			}
			child := func(id int) uintptr { return ui("GetDlgItem", h, uintptr(id)) }
			sample("start")
			start := time.Now()
			for i := 0; i < 100; i++ {
				w := []string{"deposits", "running", "studies", "went", "two-phase", "don't", "measure", "apple", "fox", "scale"}[i%10]
				ui("SendMessageW", child(raw), 12, 0, uintptr(unsafe.Pointer(wide(w))))
				ui("SendMessageW", h, wmCommand, search, child(search))
				var buf [512]uint16
				ui("SendMessageW", child(meaning), 13, 512, uintptr(unsafe.Pointer(&buf[0])))
				if !han.MatchString(syscall.UTF16ToString(buf[:])) {
					t.Fatal("empty result", i)
				}
				if i == 0 {
					sample("first")
				} else {
					sample("")
				}
			}
			sample("100")
			t.Logf("EXE 100 queries in %s sampled private WS high %.2f MiB", time.Since(start), float64(high)/1048576)
			ui("SendMessageW", h, wmClose, 0, 0)
			time.Sleep(time.Second)
			sample("hidden")
			ui("SendMessageW", h, wmCommand, quit, child(quit))
			if err := cmd.Wait(); err != nil {
				t.Fatal(err)
			}
			if ui("IsWindow", h) != 0 {
				t.Fatal("window not released")
			}
			t.Log("EXE exited normally, window released")
		})
	}
}

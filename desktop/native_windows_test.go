//go:build windows && amd64

package main

import (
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

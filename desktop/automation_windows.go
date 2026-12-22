//go:build windows && amd64

package main

import (
	"context"
	"os"
	"os/exec"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

var ole = syscall.NewLazyDLL("ole32.dll")
var automation = syscall.NewLazyDLL("oleaut32.dll")

type object struct{ table *[32]uintptr }
type guid struct {
	A    uint32
	B, C uint16
	D    [8]byte
}

var uiaClass = guid{0xff48dba4, 0x60ef, 0x4201, [8]byte{0xaa, 0x87, 0x54, 0x10, 0x3e, 0xef, 0x59, 0x4e}}
var uiaID = guid{0x30cbe57d, 0xd9d0, 0x452a, [8]byte{0xab, 0x13, 0x7a, 0xc5, 0xac, 0x48, 0x25, 0xee}}
var textID = guid{0x32eba289, 0x3583, 0x42c9, [8]byte{0x9c, 0x59, 0x3b, 0x6d, 0x9a, 0x1e, 0x9b, 0x6a}}
var voiceClass = guid{0x96749377, 0x3391, 0x11d2, [8]byte{0x9e, 0xe3, 0x00, 0xc0, 0x4f, 0x79, 0x73, 0x96}}
var voiceID = guid{0x6c44df74, 0x72b9, 0x4992, [8]byte{0xa1, 0xec, 0xef, 0x99, 0x6e, 0x04, 0x22, 0xd4}}

// Use the SDK interface layouts in UIAutomationClient.h and sapi.h.
func createCOM(class, iid *guid) *object {
	var v *object
	hr, _, _ := ole.NewProc("CoCreateInstance").Call(uintptr(unsafe.Pointer(class)), 0, 1, uintptr(unsafe.Pointer(iid)), uintptr(unsafe.Pointer(&v)))
	if int32(hr) < 0 {
		return nil
	}
	return v
}

//go:uintptrescapes
func (o *object) call(slot int, args ...uintptr) bool {
	if o == nil {
		return false
	}
	hr, _, _ := syscall.SyscallN(o.table[slot], append([]uintptr{uintptr(unsafe.Pointer(o))}, args...)...)
	return int32(hr) >= 0
}
func (o *object) release() { o.call(2) }
func selection() (string, string) {
	foreground := ui("GetForegroundWindow")
	if foreground == 0 {
		return "", "focus"
	}
	u := createCOM(&uiaClass, &uiaID)
	if u == nil {
		return "", "UIA"
	}
	defer u.release()
	// Chromium may populate the accessibility tree only after the first UIA
	// request. Retry only an unavailable pattern, within the original deadline.
	for _, delay := range []time.Duration{0, 100, 180, 250} {
		time.Sleep(delay * time.Millisecond)
		if ui("GetForegroundWindow") != foreground {
			return "", "focus changed"
		}
		word, stage := focusedSelection(u)
		if stage != "text pattern" {
			if ui("GetForegroundWindow") != foreground {
				return "", "focus changed"
			}
			return word, stage
		}
	}
	return "", "text pattern"
}
func focusedSelection(u *object) (string, string) {
	var el, pattern, ranges, r *object
	if !u.call(8, uintptr(unsafe.Pointer(&el))) || el == nil {
		return "", "focus"
	}
	defer el.release()
	// Only a confirmed non-password field is eligible. Unknown property types fail closed.
	var value [3]uint64
	if !el.call(10, 30019, uintptr(unsafe.Pointer(&value))) {
		return "", "password property"
	}
	defer automation.NewProc("VariantClear").Call(uintptr(unsafe.Pointer(&value)))
	if uint16(value[0]) != 11 || uint16(value[1]) != 0 {
		return "", "private control"
	}
	if !el.call(14, 10014, uintptr(unsafe.Pointer(&textID)), uintptr(unsafe.Pointer(&pattern))) || pattern == nil {
		return "", "text pattern"
	}
	defer pattern.release()
	if !pattern.call(5, uintptr(unsafe.Pointer(&ranges))) || ranges == nil {
		return "", "selection ranges"
	}
	defer ranges.release()
	var count int32
	if !ranges.call(3, uintptr(unsafe.Pointer(&count))) || count != 1 {
		return "", "not single range"
	}
	if !ranges.call(4, 0, uintptr(unsafe.Pointer(&r))) || r == nil {
		return "", "selected range"
	}
	defer r.release()
	var str *uint16
	if !r.call(12, 121, uintptr(unsafe.Pointer(&str))) || str == nil {
		return "", "text"
	}
	defer automation.NewProc("SysFreeString").Call(uintptr(unsafe.Pointer(str)))
	n, _, _ := automation.NewProc("SysStringLen").Call(uintptr(unsafe.Pointer(str)))
	if n == 0 || n > 120 {
		return "", "length"
	}
	raw := strings.TrimSpace(syscall.UTF16ToString(unsafe.Slice(str, n)))
	if !token.MatchString(spelling(raw)) {
		return "", "not single word"
	}
	return raw, "matched"
}

// A provider can hang indefinitely. Isolate each explicit request, with no
// document or query in the command line and a bounded wait for the child.
func capture() string {
	ctx, cancel := context.WithTimeout(context.Background(), 900*time.Millisecond)
	defer cancel()
	exe, e := os.Executable()
	if e != nil {
		return ""
	}
	cmd := exec.CommandContext(ctx, exe, "--selection")
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	data, err := cmd.Output()
	if err != nil || !token.MatchString(spelling(string(data))) {
		return ""
	}
	return string(data)
}

var voice *object

func pronounce(s string) bool {
	if !token.MatchString(spelling(s)) {
		return false
	}
	if voice == nil {
		voice = createCOM(&voiceClass, &voiceID)
	}
	return voice.call(20, uintptr(unsafe.Pointer(syscall.StringToUTF16Ptr(s))), 1|2|16, 0)
}

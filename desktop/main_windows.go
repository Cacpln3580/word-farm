//go:build windows && amd64

package main

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

var user = syscall.NewLazyDLL("user32.dll")
var kernel = syscall.NewLazyDLL("kernel32.dll")
var shell = syscall.NewLazyDLL("shell32.dll")
var gdi = syscall.NewLazyDLL("gdi32.dll")
var window, instance, font, previous uintptr
var paused, registered bool
var path string
var shelf Shelf
var dictionary Dictionary
var options []Definition
var controls = map[int]uintptr{}
var scale = 96

type point struct{ X, Y int32 }
type rect struct{ L, T, R, B int32 }
type monitor struct {
	Size         uint32
	Bounds, Work rect
	Flags        uint32
}
type msg struct {
	Wnd     uintptr
	ID      uint32
	W, L    uintptr
	Time    uint32
	Pt      point
	Private uint32
}
type class struct {
	Style                              uint32
	Proc                               uintptr
	Extra, WndExtra                    int32
	Instance, Icon, Cursor, Background uintptr
	Menu, Name                         *uint16
}
type notify struct {
	Size               uint32
	Wnd                uintptr
	ID, Flags, Message uint32
	Icon               uintptr
	Tip                [128]uint16
	State, Mask        uint32
	Info               [256]uint16
	Version            uint32
	Title              [64]uint16
	InfoFlags          uint32
	Guid               guid
	Balloon            uintptr
}

var icon notify

const (
	raw = 101 + iota
	search
	form
	speak
	sense
	meaning
	target
	choose
	save
	export
	letter
	change
	status
	original
	quit
)
const (
	wmCommand = 0x111
	wmHotkey  = 0x312
	wmTray    = 0x8001
	wmClose   = 0x10
	wmDestroy = 2
	cbSelect  = 0x14e
	cbGet     = 0x147
	cbReset   = 0x14b
	cbAdd     = 0x143
)

//go:uintptrescapes
func ui(proc string, a ...uintptr) uintptr { v, _, _ := user.NewProc(proc).Call(a...); return v }
func wide(s string) *uint16                { return syscall.StringToUTF16Ptr(s) }
func px(n int) uintptr                     { return uintptr(n * scale / 96) }
func alert(s string) {
	ui("MessageBoxW", window, uintptr(unsafe.Pointer(wide(s))), uintptr(unsafe.Pointer(wide("词野 · 本机版"))), 0x40)
}
func set(id int, s string) { ui("SetWindowTextW", controls[id], uintptr(unsafe.Pointer(wide(s)))) }
func get(id int) string {
	var b [1024]uint16
	ui("GetWindowTextW", controls[id], uintptr(unsafe.Pointer(&b[0])), 1024)
	return syscall.UTF16ToString(b[:])
}

//go:uintptrescapes
func send(id int, code, w, l uintptr) uintptr { return ui("SendMessageW", controls[id], code, w, l) }
func addChoice(id int, s string)              { send(id, cbAdd, 0, uintptr(unsafe.Pointer(wide(s)))) }
func control(id int, kind, title string, x, y, w, h int, style uintptr) {
	v := ui("CreateWindowExW", 0, uintptr(unsafe.Pointer(wide(kind))), uintptr(unsafe.Pointer(wide(title))), 0x50010000|style, px(x), px(y), px(w), px(h), window, uintptr(id), instance, 0)
	if v == 0 {
		panic("control unavailable")
	}
	controls[id] = v
	send(id, 0x30, font, 1)
}
func layout() {
	control(original, "STATIC", "", 15, 12, 380, 23, 0)
	control(raw, "EDIT", "", 14, 38, 290, 27, 0x800080)
	control(search, "BUTTON", "查词", 310, 36, 78, 30, 0)
	control(form, "COMBOBOX", "", 14, 76, 290, 180, 0x200002)
	control(speak, "BUTTON", "发音", 310, 74, 78, 30, 0)
	control(sense, "COMBOBOX", "", 14, 111, 374, 190, 0x200003)
	control(meaning, "EDIT", "", 14, 147, 374, 60, 0x802044)
	control(target, "COMBOBOX", "", 14, 217, 240, 200, 0x200002)
	control(choose, "BUTTON", "选用 / 新建词本", 260, 215, 128, 30, 0)
	control(save, "BUTTON", "收进词本", 14, 254, 240, 34, 1)
	control(export, "BUTTON", "导出本书 TXT", 260, 254, 128, 34, 0)
	control(status, "STATIC", "仅本机 · 在阅读软件选词后按热键", 14, 300, 375, 46, 0)
	control(201, "STATIC", "快捷键   Ctrl + Alt +", 14, 358, 154, 24, 0)
	control(letter, "EDIT", "", 170, 355, 44, 25, 0x800088)
	control(change, "BUTTON", "应用", 226, 353, 70, 30, 0)
	control(quit, "BUTTON", "退出程序", 300, 353, 88, 30, 0)
	send(raw, 0xc5, 120, 0)
	send(meaning, 0xc5, 300, 0)
	send(letter, 0xc5, 1, 0)
	send(target, 0x141, 40, 0)
	send(form, 0x141, 120, 0)
	set(letter, shelf.Key)
	books()
}
func books() {
	send(target, cbReset, 0, 0)
	for _, b := range shelf.Books {
		addChoice(target, b.Name)
	}
	send(target, cbSelect, uintptr(shelf.Target), 0)
	set(save, "收进"+shelf.Books[shelf.Target].Name)
}
func display(i int) {
	if i < 0 || i >= len(options) {
		return
	}
	d := options[i]
	send(sense, cbReset, 0, 0)
	set(original, "原词 "+get(raw)+"    "+d.IPA)
	for _, v := range d.Meanings {
		addChoice(sense, v)
	}
	if len(d.Meanings) > 0 {
		send(sense, cbSelect, 0, 0)
		set(meaning, d.Meanings[0])
		set(status, "仅本机 · 本机词本 / ECDICT / 词野补充，可编辑后收藏")
	} else {
		set(meaning, "")
		set(status, "没有对应释义，可选择其他词形或手填中文")
	}
}
func clear() {
	options = nil
	send(form, cbReset, 0, 0)
	send(sense, cbReset, 0, 0)
	set(form, "")
	set(meaning, "")
	set(original, "输入英文后查词 · Esc 收起")
}
func lookup() {
	clear()
	v, err := dictionary.lookup(get(raw))
	if err != nil {
		set(status, err.Error())
		set(form, get(raw))
		return
	}
	options = v
	for i, item := range options {
		for _, e := range shelf.Books[shelf.Target].Entries {
			if key(e.En) == item.Word {
				options[i].Meanings = append([]string{e.Zh}, item.Meanings...)
				break
			}
		}
		addChoice(form, item.Word)
	}
	send(form, cbSelect, 0, 0)
	display(0)
	ui("SetFocus", controls[save])
}
func commit(fn func(*Shelf) error, ok string) bool {
	if err := shelf.commit(path, fn); err != nil {
		set(status, err.Error())
		return false
	}
	set(status, ok)
	return true
}
func selected() bool {
	if key(get(target)) != key(shelf.Books[shelf.Target].Name) {
		set(status, "请先按「选用 / 新建词本」确认目标")
		return false
	}
	return true
}
func doExport() {
	if !selected() {
		return
	}
	b := shelf.Books[shelf.Target]
	if len(b.Entries) == 0 {
		set(status, "当前词本为空")
		return
	}
	dir := filepath.Join(filepath.Dir(path), "Exports")
	if os.MkdirAll(dir, 0700) != nil {
		set(status, "不能创建导出目录")
		return
	}
	name := fmt.Sprintf("book-%02d-%s.txt", shelf.Target+1, time.Now().Format("20060102-150405"))
	f, e := os.OpenFile(filepath.Join(dir, name), os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if e != nil {
		set(status, "无法创建新文件，请稍后重试")
		return
	}
	_, e = f.Write(b.export())
	end := f.Close()
	if e != nil || end != nil {
		set(status, "导出失败，请检查磁盘")
		return
	}
	set(status, b.Name+" 已导出为 "+name)
	shell.NewProc("ShellExecuteW").Call(window, 0, uintptr(unsafe.Pointer(wide(dir))), 0, 0, 1)
}
func hotkey(k string) bool {
	if registered {
		ui("UnregisterHotKey", window, 1)
		registered = false
	}
	if !paused {
		registered = ui("RegisterHotKey", window, 1, 0x4003, uintptr(k[0])) != 0
	}
	return registered
}
func command(id, code int) {
	if id == raw && code == 0x300 { // Editing the query invalidates previous results.
		clear()
		set(status, "请按查词 · 仅本机")
		return
	}
	if code == 1 {
		switch id {
		case form:
			display(int(int32(send(form, cbGet, 0, 0))))
		case sense:
			i := int(int32(send(form, cbGet, 0, 0)))
			j := int(int32(send(sense, cbGet, 0, 0)))
			if i >= 0 && i < len(options) && j >= 0 && j < len(options[i].Meanings) {
				set(meaning, options[i].Meanings[j])
			}
		case target:
			i := int(int32(send(target, cbGet, 0, 0)))
			if i >= 0 && i < len(shelf.Books) {
				commit(func(n *Shelf) error { n.Target = i; return nil }, "仅本机 · 已选词本")
				books()
			}
		}
		return
	}
	if code != 0 {
		return
	}
	switch id {
	case quit:
		ui("DestroyWindow", window)
	case search:
		lookup()
	case speak:
		if !pronounce(get(form)) {
			set(status, "没有可用的系统发音，请检查 Windows 语音设置")
		}
	case choose:
		name := get(target)
		if commit(func(n *Shelf) error { return n.target(name) }, "目标已保存 · 仅本机") {
			books()
		}
	case save:
		if !selected() {
			return
		}
		en, zh := get(form), get(meaning)
		commit(func(n *Shelf) error { return n.add(en, zh) }, "已收进 "+shelf.Books[shelf.Target].Name+" · 仅本机")
	case export:
		doExport()
	case change:
		k := strings.ToUpper(get(letter))
		if len(k) != 1 || !latin.MatchString(k) {
			set(status, "请选择一个英文字母")
			return
		}
		paused = false
		if !hotkey(k) {
			hotkey(shelf.Key)
			set(status, "快捷键已占用，请换一个字母")
			return
		}
		if !commit(func(n *Shelf) error { n.Key = k; return nil }, "已启用 Ctrl + Alt + "+k) {
			hotkey(shelf.Key)
		}
	}
}
func show(word string) {
	clear()
	set(raw, word)
	set(status, "未取得单词。请手动输入或主动粘贴。")
	var pt point
	ui("GetCursorPos", uintptr(unsafe.Pointer(&pt)))
	handle := ui("MonitorFromPoint", uintptr(*(*uint64)(unsafe.Pointer(&pt))), 2)
	var m monitor
	m.Size = uint32(unsafe.Sizeof(m))
	ui("GetMonitorInfoW", handle, uintptr(unsafe.Pointer(&m)))
	var box rect
	ui("GetWindowRect", window, uintptr(unsafe.Pointer(&box)))
	w, h := box.R-box.L, box.B-box.T
	x, y := pt.X+16, pt.Y+24
	if y+h > m.Work.B {
		y = pt.Y - h - 18
	}
	x = max(m.Work.L, min(x, m.Work.R-w))
	y = max(m.Work.T, min(y, m.Work.B-h))
	ui("SetWindowPos", window, 0, uintptr(x), uintptr(y), 0, 0, 0x41)
	ui("SetForegroundWindow", window)
	if word != "" {
		lookup()
	} else {
		ui("SetFocus", controls[raw])
	}
}
func hide() {
	if voice != nil {
		voice.release()
		voice = nil
	}
	ui("ShowWindow", window, 0)
	set(raw, "")
	clear()
	set(status, "仅本机")
	if previous != 0 && previous != window {
		ui("SetForegroundWindow", previous)
	}
	previous = 0
}
func tray() {
	menu := ui("CreatePopupMenu")
	defer ui("DestroyMenu", menu)
	label := "暂停热键"
	if paused {
		label = "恢复热键"
	}
	for i, s := range []string{"手动查词 / 设置", label, "退出词野助手"} {
		ui("AppendMenuW", menu, 0, uintptr(i+1), uintptr(unsafe.Pointer(wide(s))))
	}
	var p point
	ui("GetCursorPos", uintptr(unsafe.Pointer(&p)))
	ui("SetForegroundWindow", window)
	switch ui("TrackPopupMenu", menu, 0x102, uintptr(p.X), uintptr(p.Y), 0, window, 0) {
	case 1:
		show("")
	case 2:
		paused = !paused
		if !hotkey(shelf.Key) && !paused {
			show("")
			set(status, "热键冲突，请改键")
		}
	case 3:
		ui("DestroyWindow", window)
	}
}
func proc(hwnd uintptr, id uint32, w, l uintptr) uintptr {
	switch id {
	case wmCommand:
		command(int(w&65535), int((w>>16)&65535))
	case wmTray:
		if l == 0x205 {
			tray()
		} else if l == 0x203 {
			show("")
		}
	case wmHotkey:
		if paused {
			return 0
		}
		previous = ui("GetForegroundWindow")
		if previous == window {
			return 0
		}
		word := capture()
		if ui("GetForegroundWindow") == previous {
			show(word)
		}
	case wmClose:
		hide()
	case wmDestroy:
		ui("UnregisterHotKey", hwnd, 1)
		shell.NewProc("Shell_NotifyIconW").Call(2, uintptr(unsafe.Pointer(&icon)))
		ui("PostQuitMessage", 0)
	default:
		return ui("DefWindowProcW", hwnd, uintptr(id), w, l)
	}
	return 0
}
func initApp() error {
	dir, err := os.UserConfigDir()
	if err != nil {
		return err
	}
	path = filepath.Join(dir, "WordFarmLookup", "local.json")
	shelf, err = load(path)
	if err != nil {
		return err
	}
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	dictionary.Dir = filepath.Join(filepath.Dir(exe), "dict")
	return createWindow(true)
}
func createWindow(trayEnabled bool) error {
	instance, _, _ = kernel.NewProc("GetModuleHandleW").Call(0)
	ui("SetProcessDPIAware")
	scale = int(ui("GetDpiForSystem"))
	name := wide("WordFarmLookupLocal")
	cl := class{Proc: syscall.NewCallback(proc), Instance: instance, Cursor: ui("LoadCursorW", 0, 32512), Background: 16, Name: name}
	if ui("RegisterClassW", uintptr(unsafe.Pointer(&cl))) == 0 {
		return errors.New("无法注册词卡")
	}
	window = ui("CreateWindowExW", 0x80, uintptr(unsafe.Pointer(name)), uintptr(unsafe.Pointer(wide("词野 · 本机划词 0.1"))), 0xc80000, 0, 0, px(422), px(442), 0, 0, instance, 0)
	if window == 0 {
		return errors.New("无法打开词卡")
	}
	font, _, _ = gdi.NewProc("CreateFontW").Call(px(-16), 0, 0, 0, 400, 0, 0, 0, 1, 0, 0, 5, 0, uintptr(unsafe.Pointer(wide("Microsoft YaHei UI"))))
	layout()
	if !trayEnabled {
		return nil
	}
	icon = notify{Wnd: window, ID: 1, Flags: 7, Message: wmTray, Icon: ui("LoadIconW", 0, 32512)}
	icon.Size = uint32(unsafe.Sizeof(icon))
	copy(icon.Tip[:], syscall.StringToUTF16("词野 · 双击查词，右键退出"))
	ok, _, _ := shell.NewProc("Shell_NotifyIconW").Call(0, uintptr(unsafe.Pointer(&icon)))
	if ok == 0 {
		return errors.New("无法创建托盘图标，助手已退出")
	}
	show("")
	if !hotkey(shelf.Key) {
		set(status, "快捷键被占用，请在下方改键")
	} else {
		set(status, "仅本机 · 选词后按 Ctrl + Alt + "+shelf.Key+"，关闭窗口留在托盘")
	}
	return nil
}
func main() {
	runtime.LockOSThread()
	helper := len(os.Args) == 2 && os.Args[1] == "--selection"
	model := uintptr(2)
	if helper {
		model = 0
	}
	hr, _, _ := ole.NewProc("CoInitializeEx").Call(0, model)
	if int32(hr) < 0 {
		return
	}
	defer ole.NewProc("CoUninitialize").Call()
	if helper {
		word, stage := selection()
		if os.Getenv("WF_TEST_PROBE") == "1" {
			fmt.Fprint(os.Stderr, stage)
		}
		fmt.Fprint(os.Stdout, word)
		return
	}
	mutex, _, err := kernel.NewProc("CreateMutexW").Call(0, 0, uintptr(unsafe.Pointer(wide("Local\\WordFarmLookupLocal"))))
	if mutex == 0 || err == syscall.ERROR_ALREADY_EXISTS {
		alert("助手已在运行或无法启动，请检查托盘。")
		return
	}
	defer syscall.CloseHandle(syscall.Handle(mutex))
	if err := initApp(); err != nil {
		alert(err.Error())
		return
	}
	var m msg
	for int32(ui("GetMessageW", uintptr(unsafe.Pointer(&m)), 0, 0, 0)) > 0 {
		if m.ID == 0x100 {
			if m.W == 27 {
				hide()
				continue
			}
			if m.W == 13 {
				if m.L&(1<<30) == 0 {
					switch m.Wnd {
					case controls[raw], controls[search]:
						lookup()
					case controls[letter], controls[change]:
						command(change, 0)
					case controls[target], controls[choose]:
						command(choose, 0)
					case controls[quit]:
						command(quit, 0)
					case controls[export]:
						doExport()
					case controls[speak]:
						command(speak, 0)
					default:
						command(save, 0)
					}
				}
				continue
			}
		}
		if ui("IsDialogMessageW", window, uintptr(unsafe.Pointer(&m))) != 0 {
			continue
		}
		ui("TranslateMessage", uintptr(unsafe.Pointer(&m)))
		ui("DispatchMessageW", uintptr(unsafe.Pointer(&m)))
	}
	if voice != nil {
		voice.release()
	}
	gdi.NewProc("DeleteObject").Call(font)
}

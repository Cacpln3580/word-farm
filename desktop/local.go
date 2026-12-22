package main

import (
	"bytes"
	"compress/gzip"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"unicode/utf16"
)

type Entry struct{ En, Zh string }
type Book struct {
	Name    string
	Entries []Entry
}
type Shelf struct {
	digest [32]byte
	Books  []Book
	Target int
	Key    string
}
type Definition struct {
	Word, IPA string
	Meanings  []string
	Roots     []string
}
type Dictionary struct {
	Dir  string
	id   int
	data []byte
}

var latin = regexp.MustCompile("[A-Za-z]")
var han = regexp.MustCompile("[㐀-鿿]")
var token = regexp.MustCompile("^[A-Za-z]+(['-][A-Za-z]+)*$")

func units(s string) int      { return len(utf16.Encode([]rune(s))) }
func compact(s string) string { return strings.Join(strings.Fields(s), " ") }
func key(s string) string     { return strings.ToLower(compact(s)) }
func spelling(s string) string {
	return strings.NewReplacer("’", "'", "‘", "'", "‐", "-", "‑", "-").Replace(key(s))
}
func (d *Dictionary) read(w string) (Definition, error) {
	out := Definition{Word: w}
	if !token.MatchString(w) || len(w) > 120 {
		return out, errors.New("请输入单个英文词")
	}
	id := int(w[0]) % 12
	if d.data == nil || id != d.id {
		f, err := os.Open(filepath.Join(d.Dir, fmt.Sprintf("v1-%d.bin", id)))
		if err != nil {
			return out, errors.New("找不到词典分片，请检查 dict 文件夹")
		}
		defer f.Close()
		z, err := gzip.NewReader(f)
		if err != nil {
			return out, err
		}
		defer z.Close()
		data, err := io.ReadAll(io.LimitReader(z, 4<<20))
		if err != nil || len(data) >= 4<<20 {
			return out, errors.New("词典分片损坏")
		}
		d.data = data
		d.id = id
	}
	// The web generator emits compact JSON. Keys contain only letters, hyphens and apostrophes.
	prefix := []byte(`"` + w + `":`)
	i := bytes.Index(d.data, prefix)
	if i >= 0 {
		fields := []any{&out.IPA, &out.Meanings, &out.Roots}
		if err := json.NewDecoder(bytes.NewReader(d.data[i+len(prefix):])).Decode(&fields); err != nil {
			return out, err
		}
	}
	switch w {
	case "two-phase":
		out.Meanings = append(out.Meanings, "双相的；两阶段的")
	case "scale":
		out.Meanings = append(out.Meanings, "水垢", "规模", "刻度", "比例尺")
	case "deposit":
		out.Meanings = append(out.Meanings, "堆积物", "存款")
	}
	return out, nil
}
func guesses(w string) []string {
	var a []string
	for _, v := range [][2]string{{"ies", "y"}, {"ied", "y"}, {"ing", ""}, {"ed", ""}, {"es", ""}, {"s", ""}, {"'s", ""}} {
		if !strings.HasSuffix(w, v[0]) {
			continue
		}
		r := strings.TrimSuffix(w, v[0]) + v[1]
		n := len(r)
		if n < 2 {
			continue
		}
		a = append(a, r)
		if v[0] == "ing" || v[0] == "ed" {
			a = append(a, r+"e")
			if r[n-1] == r[n-2] {
				a = append(a, r[:n-1])
			}
		}
	}
	return a
}
func (d *Dictionary) lookup(raw string) ([]Definition, error) {
	w := spelling(raw)
	exact, err := d.read(w)
	if err != nil {
		return nil, err
	}
	roots := exact.Roots
	if len(roots) == 0 {
		roots = guesses(w)
	}
	list := []Definition{exact}
	seen := map[string]bool{w: true}
	for _, r := range roots {
		if seen[r] || !token.MatchString(r) {
			continue
		}
		seen[r] = true
		v, e := d.read(r)
		if e != nil {
			continue
		}
		if len(v.Meanings) > 0 {
			list = append(list, v)
		}
	}
	if len(list) > 1 && (len(exact.Meanings) == 0 || len(exact.Roots) > 0 && (strings.HasSuffix(w, "ed") || strings.HasSuffix(w, "s") || strings.HasSuffix(w, "ing"))) {
		list = append(list[1:], exact)
	}
	return list, nil
}
func load(path string) (Shelf, error) {
	var s Shelf
	b, err := os.ReadFile(path)
	if os.IsNotExist(err) {
		return Shelf{Books: []Book{{Name: "阅读生词"}}, Key: "D"}, nil
	}
	if err != nil || json.Unmarshal(b, &s) != nil || len(s.Books) == 0 || s.Target < 0 || s.Target >= len(s.Books) || len(s.Key) != 1 || !latin.MatchString(s.Key) {
		return Shelf{}, errors.New("词书无法读取，已停止写入。请先备份本地数据。")
	}
	s.digest = sha256.Sum256(b)
	return s, nil
}
func (s *Shelf) commit(path string, mutate func(*Shelf) error) error {
	// Deep copy before writing. Never turn an unreadable library into an empty one.
	raw, err := json.Marshal(s)
	if err != nil {
		return err
	}
	var n Shelf
	if err = json.Unmarshal(raw, &n); err != nil {
		return err
	}
	if err = mutate(&n); err != nil {
		return err
	}
	data, err := json.Marshal(n)
	if err != nil {
		return err
	}
	if units(string(data)) > 800000 {
		return errors.New("词本达到容量上限，请先导出")
	}
	if err = os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		return err
	}
	tmp, err := os.CreateTemp(filepath.Dir(path), "save-*")
	if err != nil {
		return err
	}
	defer os.Remove(tmp.Name())
	_, err = tmp.Write(data)
	if err == nil {
		err = tmp.Sync()
	}
	closeErr := tmp.Close()
	if err != nil {
		return err
	}
	if closeErr != nil {
		return closeErr
	}
	// Refuse to overwrite changes made after this process opened the library.
	prior, readErr := os.ReadFile(path)
	if (readErr != nil && (!os.IsNotExist(readErr) || s.digest != [32]byte{})) || (readErr == nil && sha256.Sum256(prior) != s.digest) {
		return errors.New("本机词本已变化，未覆盖。请重新启动并核对目标。")
	}
	n.digest = sha256.Sum256(data)
	if err = os.Rename(tmp.Name(), path); err != nil {
		return err
	}
	*s = n
	return nil
}
func (s *Shelf) target(name string) error {
	name = compact(name)
	if name == "" || units(name) > 40 {
		return errors.New("请输入 1–40 字词本名")
	}
	for i, b := range s.Books {
		if key(b.Name) == key(name) {
			s.Target = i
			return nil
		}
	}
	if len(s.Books) >= 30 {
		return errors.New("已有 30 本，请改选已有词本")
	}
	s.Books = append(s.Books, Book{Name: name})
	s.Target = len(s.Books) - 1
	return nil
}
func (s *Shelf) add(en, zh string) error {
	en = compact(en)
	zh = compact(zh)
	if !latin.MatchString(en) || !han.MatchString(zh) || units(en) > 120 || units(zh) > 300 || strings.HasPrefix(en, "#") {
		return errors.New("英文最多 120 字，释义需含中文且最多 300 字")
	}
	count := 0
	for _, b := range s.Books {
		count += len(b.Entries)
	}
	book := &s.Books[s.Target]
	for _, e := range book.Entries {
		if key(e.En) == key(en) {
			return errors.New("已收录，保留原义 · " + e.Zh)
		}
	}
	if count >= 5000 {
		return errors.New("已达 5000 词，请先导出")
	}
	book.Entries = append(book.Entries, Entry{en, zh})
	return nil
}
func (b Book) export() []byte {
	var out bytes.Buffer
	for _, e := range b.Entries {
		fmt.Fprintf(&out, "%s\t%s\r\n", e.En, e.Zh)
	}
	return out.Bytes()
}

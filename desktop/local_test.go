package main

import (
	"fmt"
	"os"
	"path/filepath"
	"testing"
)

func TestWords(t *testing.T) {
	d := Dictionary{Dir: "../reader/dict"}
	for i := 0; i < 10; i++ {
		for _, pair := range [][2]string{{"deposits", "deposit"}, {"running", "run"}, {"studies", "study"}, {"went", "go"}, {"two-phase", "two-phase"}, {"don't", "don't"}, {"measure", "measure"}, {"apple", "apple"}, {"fox", "fox"}, {"scale", "scale"}} {
			vals, e := d.lookup(pair[0])
			if e != nil || vals[0].Word != pair[1] || len(vals[0].Meanings) == 0 {
				t.Fatal(pair, vals, e)
			}
		}
	}
}
func TestShelf(t *testing.T) {
	path := filepath.Join(t.TempDir(), "words.json")
	s, _ := load(path)
	if s.commit(path, func(v *Shelf) error { return v.add(" deposit ", "存款") }) != nil {
		t.Fatal()
	}
	if s.add("DEPOSIT", "沉积物") == nil {
		t.Fatal()
	}
	if s.commit(path, func(v *Shelf) error {
		if err := v.target("论文"); err != nil {
			return err
		}
		return v.add("deposit", "沉积物")
	}) != nil {
		t.Fatal()
	}
	n, err := load(path)
	if err != nil || n.Target != 1 || string(n.Books[0].export()) != "deposit\t存款\r\n" || string(n.Books[1].export()) != "deposit\t沉积物\r\n" {
		t.Fatal(n, err)
	}
	for i := 0; i < 28; i++ {
		if n.target(fmt.Sprint(i)) != nil {
			t.Fatal()
		}
	}
	if n.target("overflow") == nil {
		t.Fatal()
	}
	n.Books[0].Entries = make([]Entry, 5000)
	if n.add("word", "单词") == nil {
		t.Fatal()
	}
	os.WriteFile(path, []byte("{"), 0600)
	if _, err = load(path); err == nil {
		t.Fatal()
	}
}
func TestExportWeb(t *testing.T) {
	book := Book{Name: "论文", Entries: []Entry{{"deposit", "沉积物"}, {"two-phase", "双相的"}, {"don't", "不要"}}}
	if path := os.Getenv("WF_EXPORT_FIXTURE"); path != "" {
		if err := os.WriteFile(path, book.export(), 0600); err != nil {
			t.Fatal(err)
		}
	}
}
func TestExternalChange(t *testing.T) {
	path := filepath.Join(t.TempDir(), "shelf.json")
	s, _ := load(path)
	if err := s.commit(path, func(n *Shelf) error { return n.add("word", "词") }); err != nil {
		t.Fatal(err)
	}
	os.WriteFile(path, []byte("changed"), 0600)
	if s.commit(path, func(n *Shelf) error { return n.add("book", "书") }) == nil {
		t.Fatal("stale update")
	}
	b, _ := os.ReadFile(path)
	if string(b) != "changed" || len(s.Books[0].Entries) != 1 {
		t.Fatal()
	}
}

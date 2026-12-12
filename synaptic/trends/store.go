package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sync"
	"time"
)

// Creator is one member of a country's panel, or an account we checked and left out.
type Creator struct {
	Handle    string    `json:"handle"`
	Country   string    `json:"country"`
	Followers int64     `json:"followers"`
	From      time.Time `json:"from"`           // we have every post since this moment...
	Until     time.Time `json:"until"`          // ...up to this one
	Latest    time.Time `json:"latest"`         // newest post
	Gone      bool      `json:"gone,omitempty"` // deleted or private
}

// Post holds what does not change. Its numbers are in Reading.
type Post struct {
	ID      string `json:"id"`
	Author  string `json:"author"`
	Text    string `json:"text"`
	Read    bool   `json:"read,omitempty"` // its page was read, so the fields below are known
	Gone    bool   `json:"gone,omitempty"`
	Country string `json:"country,omitempty"`

	Language  string `json:"language,omitempty"`
	Topic     string `json:"topic,omitempty"`
	Category  string `json:"category,omitempty"`
	Ad        bool   `json:"ad,omitempty"` // a declared paid post
	Sound     string `json:"sound,omitempty"`
	SoundName string `json:"sound_name,omitempty"`
	SoundBy   string `json:"sound_by,omitempty"`
	Original  bool   `json:"original,omitempty"`
}

// Reading is a post's numbers at one moment. Views come with every visit to the creator,
// the rest only when the post's page was opened.
type Reading struct {
	Post string    `json:"post"`
	At   time.Time `json:"at"`
	Full bool      `json:"full,omitempty"`
	Counts
}

// Total is the worldwide size of a hashtag or sound at one moment. Sounds have no views, and
// posts are 0 when TikTok gives no total.
type Total struct {
	Signal string    `json:"signal"`
	At     time.Time `json:"at"`
	Views  int64     `json:"views,omitempty"`
	Posts  int64     `json:"posts"`
}

// Mood counts how the comments on a post read. The comments themselves are not kept.
type Mood struct {
	Post     string    `json:"post"`
	At       time.Time `json:"at"`
	Positive int       `json:"positive"`
	Neutral  int       `json:"neutral"`
	Negative int       `json:"negative"`
}

// Run records one collection, so gaps stay visible.
type Run struct {
	Country  string    `json:"country"`
	At       time.Time `json:"at"`
	Creators int       `json:"creators"`
	Posts    int       `json:"posts"`
	Signals  int       `json:"signals"`
	Requests int       `json:"requests"`
	Failed   int       `json:"failed"`
	Error    string    `json:"error,omitempty"`
}

// DB keeps everything in memory and on disk as one append-only JSON Lines file per type.
// For creators and posts the last line wins. The rest are time series.
type DB struct {
	mu  sync.RWMutex
	dir string

	creators map[string]Creator
	posts    map[string]Post
	readings map[string][]Reading
	totals   map[string][]Total
	moods    map[string][]Mood
	runs     []Run
	files    map[string]*os.File
}

func Open(dir string) (*DB, error) {
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return nil, err
	}
	db := &DB{dir: dir, creators: map[string]Creator{}, posts: map[string]Post{}, readings: map[string][]Reading{},
		totals: map[string][]Total{}, moods: map[string][]Mood{}, files: map[string]*os.File{}}
	err := load(db, "creators", func(c Creator) { db.creators[c.Handle] = c })
	if err == nil {
		err = load(db, "posts", func(p Post) { db.posts[p.ID] = p })
	}
	if err == nil {
		err = load(db, "readings", func(r Reading) { db.readings[r.Post] = append(db.readings[r.Post], r) })
	}
	if err == nil {
		err = load(db, "totals", func(t Total) { db.totals[t.Signal] = append(db.totals[t.Signal], t) })
	}
	if err == nil {
		err = load(db, "moods", func(m Mood) { db.moods[m.Post] = append(db.moods[m.Post], m) })
	}
	if err == nil {
		err = load(db, "runs", func(r Run) { db.runs = append(db.runs, r) })
	}
	return db, err
}

func load[T any](db *DB, name string, add func(T)) error {
	path := filepath.Join(db.dir, name+".jsonl")
	f, err := os.OpenFile(path, os.O_CREATE|os.O_RDWR|os.O_APPEND, 0o644)
	if err != nil {
		return err
	}
	db.files[name] = f
	data, err := io.ReadAll(f)
	if err != nil {
		return err
	}
	// A crash can cut the last line short. Drop it, or the next write would be glued to it.
	end := bytes.LastIndexByte(data, '\n') + 1
	if end < len(data) {
		if err := f.Truncate(int64(end)); err != nil {
			return err
		}
	}
	n := 0
	for line := range bytes.Lines(data[:end]) {
		n++
		var v T
		if err := json.Unmarshal(line, &v); err != nil {
			return fmt.Errorf("%s line %d: %w", path, n, err)
		}
		add(v)
	}
	return nil
}

func (db *DB) write(name string, v any) error {
	line, err := json.Marshal(v)
	if err == nil {
		_, err = db.files[name].Write(append(line, '\n'))
	}
	return err
}

func (db *DB) PutCreator(c Creator) error {
	db.mu.Lock()
	defer db.mu.Unlock()
	db.creators[c.Handle] = c
	return db.write("creators", c)
}

func (db *DB) PutPost(p Post) error {
	db.mu.Lock()
	defer db.mu.Unlock()
	db.posts[p.ID] = p
	return db.write("posts", p)
}

func (db *DB) AddReading(r Reading) error {
	db.mu.Lock()
	defer db.mu.Unlock()
	db.readings[r.Post] = append(db.readings[r.Post], r)
	return db.write("readings", r)
}

func (db *DB) AddTotal(t Total) error {
	db.mu.Lock()
	defer db.mu.Unlock()
	db.totals[t.Signal] = append(db.totals[t.Signal], t)
	return db.write("totals", t)
}

func (db *DB) AddMood(m Mood) error {
	db.mu.Lock()
	defer db.mu.Unlock()
	db.moods[m.Post] = append(db.moods[m.Post], m)
	return db.write("moods", m)
}

func (db *DB) AddRun(r Run) error {
	db.mu.Lock()
	defer db.mu.Unlock()
	db.runs = append(db.runs, r)
	return db.write("runs", r)
}

func (db *DB) Creator(handle string) (Creator, bool) {
	db.mu.RLock()
	defer db.mu.RUnlock()
	c, ok := db.creators[handle]
	return c, ok
}

func (db *DB) Post(id string) (Post, bool) {
	db.mu.RLock()
	defer db.mu.RUnlock()
	p, ok := db.posts[id]
	return p, ok
}

func (db *DB) Close() {
	for _, f := range db.files {
		f.Close()
	}
}

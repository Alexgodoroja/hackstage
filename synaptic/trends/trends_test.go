package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"
)

// id makes a post ID that carries its publishing time, as TikTok does.
func id(at time.Time, n int) string { return fmt.Sprint(uint64(at.Unix())<<32 | uint64(n)) }

func TestStatus(t *testing.T) {
	even := func(n int) []float64 { return slices.Repeat([]float64{0.5}, n) }
	busy := func(n int) []float64 { return slices.Repeat([]float64{0.8}, n) }
	for _, c := range []struct {
		name string
		use  use
		want Status
		sure bool
	}{
		{"three times the creators", use{kept: 8, joined: 22, left: 2, odds: even(24), thisWeek: 30, best: 10}, Hyped, true},
		{"new, few creators", use{joined: 3, odds: even(3), thisWeek: 3}, Hyped, false},
		{"as new, but we barely saw last week", use{joined: 6, odds: busy(6), thisWeek: 6}, Flat, false},
		{"steady", use{kept: 15, joined: 5, left: 4, odds: even(9), thisWeek: 20, best: 21}, Flat, true},
		{"up, but nearly as many left as joined", use{kept: 3, joined: 10, left: 7, odds: even(17), thisWeek: 13, best: 10}, Flat, true},
		{"too few to tell", use{kept: 1, joined: 2, left: 1, odds: even(3), thisWeek: 3, best: 2}, Flat, false},
		{"more than halved", use{kept: 8, joined: 2, left: 17, odds: even(19), thisWeek: 10, best: 25}, Declining, true},
		{"gone", use{left: 4, odds: even(4), best: 15}, Stale, true},
		{"nobody this week", use{left: 2, odds: even(2), best: 2}, Stale, false},
		{"one straggler", use{joined: 1, left: 3, odds: even(4), thisWeek: 1, best: 4}, Stale, false},
		{"only creators we cannot compare", use{thisWeek: 5}, Flat, false},
	} {
		if got, sure, why := c.use.status(); got != c.want || sure != c.sure {
			t.Errorf("%s: got %s (sure %v), want %s (sure %v): %s", c.name, got, sure, c.want, c.sure, why)
		}
	}
	if got := atLeast(3, even(4)); got != 5.0/16 {
		t.Errorf("3 or more heads in 4 tosses: got %v, want 5/16", got)
	}
}

func TestGrowthBetweenCollections(t *testing.T) {
	at := time.Date(2026, 12, 12, 0, 0, 0, 0, time.UTC)
	got := worldwide([]Total{
		{Signal: "tag:x", At: at, Posts: 100, Views: 5000},
		{Signal: "tag:x", At: at.Add(6 * time.Hour)}, // TikTok gave no total
		{Signal: "tag:x", At: at.Add(12 * time.Hour), Posts: 150, Views: 9000},
	})
	if len(got) != 2 || got[0].PostsPerDay != nil || *got[1].PostsPerDay != 100 || *got[1].ViewsPerDay != 8000 {
		t.Errorf("worldwide: got %+v", got)
	}

	db := &DB{readings: map[string][]Reading{
		"a": {
			{At: at, Full: true, Counts: Counts{Views: 100, Likes: 10}},
			{At: at.Add(time.Hour), Counts: Counts{Views: 999}}, // views only, not a full reading
			{At: at.Add(4 * time.Hour), Full: true, Counts: Counts{Views: 500, Likes: 18}},
		},
		"b": {{At: at, Full: true, Counts: Counts{Views: 100}}}, // read once
	}}
	p := db.pace([]Post{{ID: "a"}, {ID: "b"}})
	if p == nil || p.Posts != 1 || p.Hours != 4 || p.Views != 100 || p.Likes != 2 {
		t.Errorf("pace: got %+v", p)
	}
}

func TestGroups(t *testing.T) {
	uses := map[string][]Post{}
	add := func(n int, author string, signals ...string) {
		for _, s := range signals {
			uses[s] = append(uses[s], Post{ID: fmt.Sprint(n), Author: author})
		}
	}
	for i := range 12 {
		add(i, fmt.Sprint("fan", i), "tag:football")
	}
	for i := 12; i < 16; i++ {
		add(i, fmt.Sprint("fan", i), "tag:football", "tag:arsenal")
	}
	for i := 20; i < 25; i++ {
		add(i, fmt.Sprint("dancer", i), "tag:newdance", "sound:77")
	}
	add(25, "dancer25", "sound:77")
	var got []string
	for _, g := range groups(uses) {
		got = append(got, strings.Join(g.members, "+"))
	}
	if want := []string{"tag:football", "sound:77+tag:newdance", "tag:arsenal"}; !slices.Equal(got, want) {
		t.Errorf("got %q, want %q", got, want)
	}
}

// A busy creator's last week is hidden from us. That must not look like growth.
func TestBusyCreatorsDoNotLookLikeGrowth(t *testing.T) {
	db, err := Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	now := time.Now().UTC()
	n := 0
	post := func(author string, days int) {
		n++
		db.PutPost(Post{ID: id(now.Add(-time.Duration(days)*day-time.Hour), n), Author: author, Text: "#song", Read: true, Country: "UK"})
	}
	for i := range 20 {
		c := Creator{Handle: fmt.Sprint("c", i), Country: "UK", Followers: 5000, Until: now, Latest: now, From: now.Add(-60 * day)}
		if i >= 10 {
			c.From = now.Add(-6 * day) // busy
		}
		db.PutCreator(c)
		post(c.Handle, 2)
		if i < 10 {
			post(c.Handle, 9)
		} else {
			post(c.Handle, 4)
		}
	}
	trends, _ := db.Trends("UK", nil)
	if len(trends) != 1 || trends[0].Status != Flat || trends[0].ThisWeek.Creators != 20 || *trends[0].Change.Creators != 1 {
		t.Errorf("want one flat trend with 20 creators and no change, got %+v", trends)
	}
}

func TestFeeling(t *testing.T) {
	for text, want := range map[string]int{
		"This is AMAZING 😍😍":           1,
		"not good at all":              -1,
		"worst thing I've ever seen":   -1,
		"what time does it start?":     0,
		"love the song, hate the film": 0,
		"loooove it":                   1,
		"Страхотно!":                   1,
		"много хубаво ❤️":              1,
		"това е ужас":                  -1,
		"не е смешно":                  -1,
		"mnogo qko bravo":              1,
		"просто си слагаш ръката":      0, // "simply", not "vulgar"
		"моето гадже":                  0, // "boyfriend", not "nasty"
		"how does the glass not smash": 0,
		"[Red heart][Red heart]":       1,
		"[Червено сърце]":              1,
		"💀💀":                           0,
		"":                             0,
	} {
		if got := feeling(text); got != want {
			t.Errorf("feeling(%q) = %d, want %d", text, got, want)
		}
	}
}

func TestSeeds(t *testing.T) {
	byCountry, ignore := seeds()
	if len(byCountry) != 2 || !slices.Contains(byCountry["BG"], "левски") || ignore["левски"] || !ignore["софия"] || !ignore["fyp"] {
		t.Errorf("got countries %d, левски ignored %v, софия ignored %v", len(byCountry), ignore["левски"], ignore["софия"])
	}
}

func TestHashtags(t *testing.T) {
	got := hashtags("Здравей #Коледа2026 #xmas#xmas #a_b! # nothing")
	if want := []string{"коледа2026", "xmas", "a_b"}; !slices.Equal(got, want) {
		t.Errorf("got %q, want %q", got, want)
	}
}

func TestSinceIgnoresPinnedPosts(t *testing.T) {
	now := time.Date(2026, 12, 12, 0, 0, 0, 0, time.UTC)
	ago := func(days int) Listed { return Listed{ID: id(now.AddDate(0, 0, -days), 0)} }
	if got := since([]Listed{ago(400), ago(90), ago(1), ago(2), ago(9), ago(5)}); !got.Equal(now.AddDate(0, 0, -9)) {
		t.Errorf("got %v, want nine days ago", got)
	}
	if got := since([]Listed{ago(400), ago(3)}); !got.Equal(now.AddDate(0, 0, -3)) {
		t.Errorf("short list: got %v, want three days ago", got)
	}
}

func TestDatabaseSurvivesACrash(t *testing.T) {
	dir := t.TempDir()
	db, err := Open(dir)
	if err != nil {
		t.Fatal(err)
	}
	db.PutCreator(Creator{Handle: "a", Country: "UK"})
	db.PutCreator(Creator{Handle: "a", Country: "BG"})
	db.AddTotal(Total{Signal: "tag:x", Posts: 1})
	db.Close()
	f, _ := os.OpenFile(filepath.Join(dir, "totals.jsonl"), os.O_APPEND|os.O_WRONLY, 0)
	f.WriteString(`{"signal":"tag:x","po`) // cut short
	f.Close()

	if db, err = Open(dir); err != nil {
		t.Fatal(err)
	}
	db.AddTotal(Total{Signal: "tag:x", Posts: 2})
	db.Close()
	if db, err = Open(dir); err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	if c, _ := db.Creator("a"); c.Country != "BG" {
		t.Errorf("the last creator line should win, got %q", c.Country)
	}
	if got := db.totals["tag:x"]; len(got) != 2 || got[1].Posts != 2 {
		t.Errorf("got totals %v, want 1 then 2 posts", got)
	}
}

// fakeTikTok serves one country: ten creators who share a dance (a hashtag and a sound),
// one busy account that repeats its own hashtag, and one post filmed abroad.
func fakeTikTok(t *testing.T, now time.Time) *TikTok {
	type post struct{ id, author, text, country, sound string }
	posts := map[string]post{}
	byAuthor := map[string][]string{}
	add := func(hoursAgo int, author, text, where, sound string) {
		p := post{id(now.Add(-time.Duration(hoursAgo)*time.Hour), len(posts)), author, text, where, sound}
		posts[p.id] = p
		byAuthor[author] = append(byAuthor[author], p.id)
	}
	for i := range 10 {
		a := fmt.Sprintf("creator%d", i)
		add(20+i, a, "#newdance #fyp", "BG", "77")
		add(24*9+i, a, "just my day #българия", "BG", "1")
		add(24*27, a, "old one", "BG", "2")
		add(24*28, a, "older one", "BG", "3")
	}
	add(30, "creator0", "holiday #abroad", "GR", "4")
	for i := range 4 { // met through one post from Bulgaria, lives in Greece
		add(40+i, "visitor", "#newdance", []string{"BG", "GR", "GR", "GR"}[i], "77")
	}
	for i := range 8 {
		add(24+i, "busy", "#buymycourse", "BG", "5")
	}
	page := func(w http.ResponseWriter, id string, v any) {
		data, _ := json.Marshal(v)
		fmt.Fprintf(w, `<html><script id="%s" type="application/json">%s</script></html>`, id, data)
	}
	type m = map[string]any
	listed := func(ids []string) []m {
		list := []m{}
		for _, i := range slices.Backward(slices.Sorted(slices.Values(ids))) {
			list = append(list, m{"id": i, "authorUniqueId": posts[i].author, "desc": posts[i].text, "playCount": 1000})
		}
		return list
	}
	embeds := func(w http.ResponseWriter, rest string) {
		data := m{}
		if handle, ok := strings.CutPrefix(rest, "@"); ok {
			data = m{"videoList": listed(byAuthor[handle]), "userInfo": m{"uniqueId": handle, "followerCount": 50000}}
		} else {
			var ids []string
			if rest == "tag/българия" {
				for a := range byAuthor {
					ids = append(ids, byAuthor[a][0])
				}
			}
			data = m{"videoList": listed(ids), "embedInfo": m{"viewCount": "9000", "videoCount": 300}}
		}
		page(w, "__FRONTITY_CONNECT_STATE__", m{"source": m{"data": m{"/embed/" + rest: data}}})
	}
	video := func(w http.ResponseWriter, id string) {
		p := posts[id]
		page(w, "__UNIVERSAL_DATA_FOR_REHYDRATION__", m{"__DEFAULT_SCOPE__": m{"webapp.video-detail": m{"statusCode": 0, "itemInfo": m{"itemStruct": m{
			"id": p.id, "desc": p.text, "locationCreated": p.country, "diversificationLabels": []string{"Finger Dance", "Dance", "Talents"},
			"author": m{"uniqueId": p.author}, "authorStats": m{"followerCount": 50000}, "music": m{"id": p.sound, "title": "Song " + p.sound, "authorName": "Band"},
			"stats": m{"playCount": 1000, "diggCount": 100, "commentCount": 10, "shareCount": 5, "collectCount": "7"},
		}}}}})
	}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if rest, ok := strings.CutPrefix(r.URL.Path, "/embed/"); ok {
			embeds(w, rest)
			return
		}
		if _, id, ok := strings.Cut(r.URL.Path, "/video/"); ok {
			video(w, id)
			return
		}
		fmt.Fprint(w, `{"comments":[{"text":"love it","user":{"nickname":"SECRET"}},{"text":"ужас"},{"text":"браво"},{"text":"where is this"}]}`)
	}))
	t.Cleanup(srv.Close)
	tt := NewTikTok(time.Microsecond)
	tt.base, tt.retry = srv.URL, time.Millisecond
	return tt
}

func TestFromHashtagToAPI(t *testing.T) {
	dir := t.TempDir()
	db, err := Open(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	ignore := map[string]bool{"fyp": true, "българия": true}
	c := &Collector{tt: fakeTikTok(t, time.Now()), db: db, seeds: map[string][]string{"BG": {"българия"}}, ignore: ignore}
	if err := c.Discover(t.Context(), "BG", 11); err != nil {
		t.Fatal(err)
	}
	if err := c.Collect(t.Context(), "BG", 100); err != nil {
		t.Fatal(err)
	}

	h := api(db, ignore, []string{"BG"})
	get := func(path string, status int, into any) {
		t.Helper()
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
		if w.Code != status {
			t.Fatalf("%s: status %d, want %d: %s", path, w.Code, status, w.Body)
		}
		if err := json.Unmarshal(w.Body.Bytes(), into); err != nil {
			t.Fatal(err)
		}
	}
	var l List
	get("/trends?country=bg&status=hyped", 200, &l)
	if len(l.Trends) != 1 || l.Creators != 11 {
		t.Fatalf("got %d hyped trends from %d creators, want 1 from 11: %+v", len(l.Trends), l.Creators, l.Trends)
	}
	d := l.Trends[0]
	if d.Name != "#newdance" || len(d.Sounds) != 1 || d.Sounds[0].Name != "Song 77" {
		t.Errorf("the hashtag and its sound should be one trend, got %s with sounds %v", d.Name, d.Sounds)
	}
	if d.ThisWeek.Creators != 10 || d.ThisWeek.Likes != 1000 || d.LastWeek.Posts != 0 || d.Category != "Talents" {
		t.Errorf("wrong counts: %+v", d)
	}
	if m := d.ThisWeek.Mood; m == nil || m.Positive != .5 || m.Negative != .25 {
		t.Errorf("got mood %+v, want half positive and a quarter negative", m)
	}
	if len(d.Worldwide) != 1 || d.Worldwide[0].Views != 9000 || d.Worldwide[0].Posts != 300 {
		t.Errorf("got worldwide %+v", d.Worldwide)
	}
	get("/trends/sound:77?country=BG", 200, &d)
	var e map[string]string
	get("/trends/tag:buymycourse?country=BG", 404, &e) // one account, however busy
	get("/trends/tag:abroad?country=BG", 404, &e)      // not made in Bulgaria
	get("/trends?country=FR", 400, &e)

	if v, _ := db.Creator("visitor"); v.Country != "GR" {
		t.Errorf("the visitor should leave the panel, got %q", v.Country)
	}

	files, _ := filepath.Glob(filepath.Join(dir, "*.jsonl"))
	for _, f := range files {
		if data, _ := os.ReadFile(f); strings.Contains(string(data), "SECRET") || strings.Contains(string(data), "where is this") {
			t.Errorf("%s keeps a comment or who wrote it", f)
		}
	}
}

func TestRestsWhenRefused(t *testing.T) {
	asked, refuse := 0, 3
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if asked++; asked <= refuse {
			w.WriteHeader(403)
			return
		}
		fmt.Fprint(w, `{"comments":[{"text":"hi"}]}`)
	}))
	defer srv.Close()
	tt := NewTikTok(time.Microsecond)
	tt.base, tt.rest = srv.URL, 10*time.Millisecond
	start := time.Now()
	if got, err := tt.Comments(t.Context(), "1"); err != nil || len(got) != 1 {
		t.Errorf("should carry on after resting, got %v, %v", got, err)
	}
	if waited := time.Since(start); waited < 60*time.Millisecond { // 10 + 20 + 30
		t.Errorf("rested only %v", waited)
	}

	asked, refuse = 0, 1000
	tt.fresh()
	for range 3 {
		if _, err := tt.Comments(t.Context(), "1"); err != errBlocked {
			t.Errorf("got %v, want errBlocked", err)
		}
	}
	if asked != maxRests+1 {
		t.Errorf("sent %d requests while refused, want %d", asked, maxRests+1)
	}
}

func TestSharedCopyHasNoNamesAndTheSameTrends(t *testing.T) {
	now := time.Now().Truncate(time.Second)
	db, err := Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	for i, name := range []string{"ann", "bob", "cat"} {
		p := Post{ID: id(now.Add(-time.Duration(i+1)*day), i), Author: name, Read: true, Country: "UK",
			Text: "call " + name + " on 07700 900123 #carp #" + name, Sound: fmt.Sprint(i + 1), SoundName: "original sound - " + name, SoundBy: name}
		db.PutCreator(Creator{Handle: name, Country: "UK", Followers: 12345, From: now.Add(-20 * day), Until: now, Latest: now})
		db.PutPost(p)
		db.AddReading(Reading{Post: p.ID, At: now, Full: true, Counts: Counts{Views: 100}})
		db.AddTotal(Total{Signal: "tag:" + name, At: now, Posts: 1})
	}
	dir := t.TempDir()
	to, err := Open(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer to.Close()
	if err := db.Share(to, []string{"UK"}); err != nil {
		t.Fatal(err)
	}
	for _, file := range []string{"creators", "posts", "totals"} {
		data, _ := os.ReadFile(filepath.Join(dir, file+".jsonl"))
		for _, secret := range []string{"ann", "bob", "cat\"", "07700", "call", "12345"} {
			if strings.Contains(string(data), secret) {
				t.Errorf("%s still has %q: %s", file, secret, data)
			}
		}
	}
	want, _ := json.Marshal(list(db, nil, "UK", nil))
	got, _ := json.Marshal(list(to, nil, "UK", nil))
	if string(got) != string(want) || !strings.Contains(string(got), "#carp") {
		t.Errorf("got %s\nwant %s", got, want)
	}
	if !to.shared() || db.shared() {
		t.Error("only the copy should count as shared")
	}
}

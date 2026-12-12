package main

import (
	"cmp"
	"context"
	"errors"
	"log"
	"maps"
	"regexp"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

const (
	minFollowers = 2000 // public creators only, never private individuals
	minCreators  = 3    // fewer than this is a person's habit, not a trend
	active       = 14 * day
	window       = 28 * day
	day          = 24 * time.Hour
	workers      = 6
)

// Collector fills the database. It works from a panel: public creators we know post from
// the country. Counting how many of them pick something up is the only open way to see a
// trend in one country, because TikTok's public totals are worldwide.
type Collector struct {
	tt     *TikTok
	db     *DB
	seeds  map[string][]string // hashtags by country
	ignore map[string]bool
	failed int
	mu     sync.Mutex
}

// each runs f for every item and stops early only if TikTok blocks us or we are told to stop.
func each[T any](ctx context.Context, c *Collector, items []T, f func(T) error) error {
	ctx, stop := context.WithCancelCause(ctx)
	defer stop(nil)
	queue := make(chan T)
	var wg sync.WaitGroup
	for range workers {
		wg.Go(func() {
			for item := range queue {
				err := f(item)
				switch {
				case err == nil || errors.Is(err, errGone) || ctx.Err() != nil:
				case errors.Is(err, errBlocked):
					stop(err)
				default:
					c.mu.Lock()
					c.failed++
					c.mu.Unlock()
					log.Print(err)
				}
			}
		})
	}
send:
	for _, item := range items {
		select {
		case queue <- item:
		case <-ctx.Done():
			break send
		}
	}
	close(queue)
	wg.Wait()
	return context.Cause(ctx)
}

// panel lists the creators we follow in a country.
func (db *DB) panel(country string) []Creator {
	db.mu.RLock()
	defer db.mu.RUnlock()
	var list []Creator
	for _, c := range db.creators {
		if c.Country == country && c.Followers >= minFollowers && !c.Gone {
			list = append(list, c)
		}
	}
	slices.SortFunc(list, func(a, b Creator) int { return cmp.Compare(a.Handle, b.Handle) })
	return list
}

func countActive(panel []Creator, now time.Time) (n int) {
	for _, c := range panel {
		if now.Sub(c.Latest) < active {
			n++
		}
	}
	return n
}

// Discover grows a country's panel to size active creators. It starts from local hashtags,
// then follows who local creators mention and which hashtags they share.
func (c *Collector) Discover(ctx context.Context, country string, size int) error {
	c.tt.fresh()
	asked := map[string]bool{}
	tags := c.seeds[country]
	for round := 0; round < 12; round++ {
		n := countActive(c.db.panel(country), time.Now())
		log.Printf("%s round %d: %d active creators", country, round, n)
		if n >= size {
			return nil
		}
		if round > 0 {
			var people []string
			people, tags = c.leads(country, asked)
			if len(people)+len(tags) == 0 {
				log.Printf("%s: nothing left to follow", country)
				return nil
			}
			if err := each(ctx, c, people, func(handle string) error { return c.check(ctx, handle, "") }); err != nil {
				return err
			}
		}
		err := each(ctx, c, tags, func(tag string) error {
			c.mu.Lock()
			asked[tag] = true
			c.mu.Unlock()
			e, err := c.tt.Tag(ctx, tag)
			if err != nil {
				return err
			}
			for i, p := range e.Posts {
				if i == 3 && round > 0 && !slices.ContainsFunc(e.Posts[:3], func(p Listed) bool {
					a, _ := c.db.Creator(p.Author)
					return a.Country == country
				}) {
					break // a worldwide hashtag, not a local one
				}
				if err := c.check(ctx, p.Author, p.ID); err != nil && !errors.Is(err, errGone) {
					return err
				}
			}
			return nil
		})
		if err != nil {
			return err
		}
	}
	return nil
}

var mention = regexp.MustCompile(`@([A-Za-z0-9_][A-Za-z0-9_.]{1,23})`)

// leads returns accounts mentioned by the panel that we have not checked, then hashtags
// shared by at least two of its creators that we have not asked about.
func (c *Collector) leads(country string, asked map[string]bool) (people, tags []string) {
	c.db.mu.RLock()
	defer c.db.mu.RUnlock()
	mentions, uses := map[string]map[string]bool{}, map[string]map[string]bool{}
	add := func(m map[string]map[string]bool, key, author string) {
		if m[key] == nil {
			m[key] = map[string]bool{}
		}
		m[key][author] = true
	}
	for _, p := range c.db.posts {
		if c.db.creators[p.Author].Country != country {
			continue
		}
		for _, m := range mention.FindAllStringSubmatch(p.Text, -1) {
			handle := strings.ToLower(strings.TrimRight(m[1], "."))
			if _, known := c.db.creators[handle]; !known {
				add(mentions, handle, p.Author)
			}
		}
		for _, tag := range hashtags(p.Text) {
			if !asked[tag] && !c.ignore[tag] {
				add(uses, tag, p.Author)
			}
		}
	}
	top := func(m map[string]map[string]bool, least, n int) []string {
		keys := slices.SortedFunc(maps.Keys(m), func(a, b string) int {
			return cmp.Or(cmp.Compare(len(m[b]), len(m[a])), cmp.Compare(a, b))
		})
		keys = slices.DeleteFunc(keys, func(k string) bool { return len(m[k]) < least })
		return keys[:min(n, len(keys))]
	}
	return top(mentions, 1, 60), top(uses, 2, 60)
}

// check looks up where an account posts from and, if it is a creator in a country we
// cover, starts following it.
func (c *Collector) check(ctx context.Context, handle, post string) error {
	if _, known := c.db.Creator(handle); known {
		return nil
	}
	if post == "" {
		e, err := c.tt.Creator(ctx, handle)
		if errors.Is(err, errGone) || err == nil && (len(e.Posts) == 0 || int64(e.User.Followers) < minFollowers) {
			return c.db.PutCreator(Creator{Handle: handle, Gone: err != nil, Followers: int64(e.User.Followers)})
		}
		if err != nil {
			return err
		}
		post = e.Posts[len(e.Posts)-1].ID // the first ones may be pinned and old
	}
	p, err := c.tt.Page(ctx, handle, post)
	if err != nil {
		return err
	}
	creator := Creator{Handle: handle, Country: p.Country, Followers: p.Followers}
	if c.seeds[p.Country] == nil || p.Followers < minFollowers {
		return c.db.PutCreator(creator)
	}
	return c.poll(ctx, creator)
}

// poll saves a creator's latest posts with their views.
func (c *Collector) poll(ctx context.Context, creator Creator) error {
	e, err := c.tt.Creator(ctx, creator.Handle)
	if errors.Is(err, errGone) {
		creator.Gone = true
		return c.db.PutCreator(creator)
	}
	if err != nil {
		return err
	}
	now := time.Now().UTC()
	for _, l := range e.Posts {
		at := posted(l.ID)
		if at.After(creator.Latest) {
			creator.Latest = at
		}
		if _, known := c.db.Post(l.ID); !known {
			if err := c.db.PutPost(Post{ID: l.ID, Author: creator.Handle, Text: l.Text}); err != nil {
				return err
			}
		}
		if now.Sub(at) < window {
			if err := c.db.AddReading(Reading{Post: l.ID, At: now, Counts: Counts{Views: int64(l.Views)}}); err != nil {
				return err
			}
		}
	}
	if from := since(e.Posts); creator.From.IsZero() || from.After(creator.Until) || from.Before(creator.From) {
		creator.From = from // first visit, a gap since the last one, or a longer look back
	}
	creator.Until, creator.Followers = now, int64(e.User.Followers)
	return c.db.PutCreator(creator)
}

// since tells how far back a list of latest posts is complete. The first three can be
// pinned and much older, so they say nothing.
func since(posts []Listed) time.Time {
	var from time.Time
	for i, p := range posts {
		at := posted(p.ID)
		switch {
		case i < 3:
			if at.After(from) {
				from = at
			}
		case i == 3 || at.Before(from):
			from = at
		}
	}
	return from
}

// Collect takes one full set of readings for a country.
func (c *Collector) Collect(ctx context.Context, country string, pages int) error {
	c.tt.fresh()
	run := Run{Country: country}
	start := c.tt.Requests()
	c.failed = 0
	err := c.collect(ctx, country, pages, &run)
	run.At, run.Requests, run.Failed = time.Now().UTC(), c.tt.Requests()-start, c.failed
	if err != nil {
		run.Error = err.Error()
	}
	log.Printf("%s: %d creators, %d posts read, %d signals, %d requests, %d failed", country, run.Creators, run.Posts, run.Signals, run.Requests, run.Failed)
	return errors.Join(err, c.db.AddRun(run))
}

func (c *Collector) collect(ctx context.Context, country string, pages int, run *Run) error {
	// 1. What did our creators post?
	now := time.Now()
	due := slices.DeleteFunc(c.db.panel(country), func(m Creator) bool {
		return now.Sub(m.Until) < time.Hour || now.Sub(m.Latest) > active && now.Sub(m.Until) < 7*day
	})
	if err := each(ctx, c, due, func(m Creator) error { return c.poll(ctx, m) }); err != nil {
		return err
	}
	run.Creators = countActive(c.db.panel(country), now)

	// 2. Where was each post made, with which sound, and how is it doing?
	fresh := c.db.recent(country, now, func(p Post) bool { return !p.Read })
	shared := c.db.uses(country, now, c.ignore)
	slices.SortStableFunc(fresh, func(a, b Post) int { // posts already in a trend first
		in := func(p Post) int {
			if slices.ContainsFunc(signals(p, c.ignore), func(s string) bool { return shared[s] != nil }) {
				return 0
			}
			return 1
		}
		return in(a) - in(b)
	})
	fresh = fresh[:min(pages, len(fresh))]
	log.Printf("%s: reading %d new posts", country, len(fresh))
	var read atomic.Int64
	err := each(ctx, c, fresh, func(p Post) error {
		err := c.read(ctx, p)
		if err == nil {
			read.Add(1)
		}
		return err
	})
	run.Posts = int(read.Load())
	if err != nil {
		return err
	}

	if err := c.db.relocate(country, now); err != nil {
		return err
	}

	// 3. What do several of them have in common, and how big is it worldwide?
	uses := c.db.uses(country, now, c.ignore)
	signals := slices.Sorted(maps.Keys(uses))
	run.Signals = len(signals)
	log.Printf("%s: measuring %d signals", country, len(signals))
	if err := each(ctx, c, signals, func(s string) error { return c.measure(ctx, s) }); err != nil {
		return err
	}

	// 4. How are those posts growing, and what do people say under them?
	inTrend := map[string]bool{}
	for _, posts := range uses {
		for _, p := range posts {
			inTrend[p.ID] = true
		}
	}
	old := c.db.recent(country, now, func(p Post) bool {
		r, ok := c.db.full(p.ID)
		return inTrend[p.ID] && p.Read && now.Sub(posted(p.ID)) < active && (!ok || now.Sub(r.At) > 3*time.Hour)
	})
	log.Printf("%s: rereading %d posts", country, len(old))
	if err := each(ctx, c, old, func(p Post) error { return c.read(ctx, p) }); err != nil {
		return err
	}
	talked := c.db.mostDiscussed(uses, now)
	log.Printf("%s: reading the comments on %d posts", country, len(talked))
	return each(ctx, c, talked, func(p Post) error {
		texts, err := c.tt.Comments(ctx, p.ID)
		if err != nil {
			return err
		}
		m := Mood{Post: p.ID, At: time.Now().UTC()}
		for _, text := range texts {
			switch feeling(text) {
			case 1:
				m.Positive++
			case -1:
				m.Negative++
			default:
				m.Neutral++
			}
		}
		return c.db.AddMood(m)
	})
}

func (c *Collector) read(ctx context.Context, p Post) error {
	page, err := c.tt.Page(ctx, p.Author, p.ID)
	if errors.Is(err, errGone) {
		p.Gone = true
		return c.db.PutPost(p)
	}
	if err != nil {
		return err
	}
	if !p.Read {
		page.Author = p.Author
		if err := c.db.PutPost(page.Post); err != nil {
			return err
		}
	}
	return c.db.AddReading(Reading{Post: p.ID, At: time.Now().UTC(), Full: true, Counts: page.Counts})
}

func (c *Collector) measure(ctx context.Context, signal string) error {
	kind, id, _ := strings.Cut(signal, ":")
	find := c.tt.Tag
	if kind == "sound" {
		find = c.tt.Sound
	}
	e, err := find(ctx, id)
	if err != nil && !errors.Is(err, errGone) {
		return err
	}
	return c.db.AddTotal(Total{Signal: signal, At: time.Now().UTC(), Views: int64(e.Info.Views), Posts: int64(e.Info.Posts)})
}

// relocate moves creators out of a panel when most of their recent posts were made in
// another country. We met them through a single post, which may have been from a trip.
func (db *DB) relocate(country string, now time.Time) error {
	places := map[string][]string{}
	for _, p := range db.recent(country, now, func(p Post) bool { return p.Country != "" }) {
		places[p.Author] = append(places[p.Author], p.Country)
	}
	for handle, list := range places {
		if usual := most(list); len(list) >= 3 && usual != country {
			creator, _ := db.Creator(handle)
			creator.Country = usual
			if err := db.PutCreator(creator); err != nil {
				return err
			}
		}
	}
	return nil
}

// recent lists the panel's posts from the window that pass keep, newest first.
func (db *DB) recent(country string, now time.Time, keep func(Post) bool) []Post {
	db.mu.RLock()
	defer db.mu.RUnlock()
	var list []Post
	for _, p := range db.posts {
		if c := db.creators[p.Author]; c.Country == country && c.Followers >= minFollowers && !c.Gone && !p.Gone && now.Sub(posted(p.ID)) < window && keep(p) {
			list = append(list, p)
		}
	}
	slices.SortFunc(list, func(a, b Post) int { return posted(b.ID).Compare(posted(a.ID)) })
	return list
}

// full returns the latest complete reading of a post. The caller holds the lock.
func (db *DB) full(post string) (Reading, bool) {
	for _, r := range slices.Backward(db.readings[post]) {
		if r.Full {
			return r, true
		}
	}
	return Reading{}, false
}

// mostDiscussed picks, for every signal, the posts with the most comments this week and
// last week, so the mood of both weeks can be compared.
func (db *DB) mostDiscussed(uses map[string][]Post, now time.Time) []Post {
	db.mu.RLock()
	defer db.mu.RUnlock()
	chosen := map[string]Post{}
	for _, posts := range uses {
		var weeks [2][]Post
		for _, p := range posts {
			r, _ := db.full(p.ID)
			if w := int(now.Sub(posted(p.ID)) / (7 * day)); w < 2 && r.Comments >= 5 {
				weeks[w] = append(weeks[w], p)
			}
		}
		for _, list := range weeks {
			slices.SortFunc(list, func(a, b Post) int {
				x, _ := db.full(a.ID)
				y, _ := db.full(b.ID)
				return cmp.Or(cmp.Compare(y.Comments, x.Comments), cmp.Compare(a.ID, b.ID))
			})
			for _, p := range list[:min(4, len(list))] {
				if m := db.moods[p.ID]; len(m) == 0 || now.Sub(m[len(m)-1].At) > 12*time.Hour {
					chosen[p.ID] = p
				}
			}
		}
	}
	return slices.Collect(maps.Values(chosen))
}

// Requests counts every request made so far.
func (t *TikTok) Requests() int {
	t.mu.Lock()
	defer t.mu.Unlock()
	return t.requests
}

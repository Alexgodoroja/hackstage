package main

import (
	"cmp"
	"fmt"
	"maps"
	"math"
	"regexp"
	"slices"
	"strings"
	"time"
)

// Status says where a trend is in its life.
type Status string

const (
	Hyped     Status = "hyped"     // clearly more creators pick it up than a week ago
	Flat      Status = "flat"      // used, with no clear change
	Declining Status = "declining" // clearly fewer creators pick it up
	Stale     Status = "stale"     // it had its moment, and almost nobody posts it now
)

// Trend is a hashtag or sound that several independent creators in a country picked up,
// together with the hashtags and sounds that travel with it.
type Trend struct {
	ID       string   `json:"id"`
	Country  string   `json:"country"`
	Name     string   `json:"name"`
	Tags     []string `json:"tags"`
	Sounds   []Sound  `json:"sounds"`
	Category string   `json:"category,omitempty"`
	Topic    string   `json:"topic,omitempty"`

	Status Status `json:"status"`
	Sure   bool   `json:"sure"`  // false: too few creators to rule out chance
	Broad  bool   `json:"broad"` // a standing topic such as #funny, too big worldwide to be a trend by itself
	Why    string `json:"why"`

	ThisWeek Week   `json:"this_week"`
	LastWeek Week   `json:"last_week"`
	Change   Change `json:"change"`
	Lift     *Ratio `json:"lift"`  // views next to what the same creators usually get
	Daily    []Day  `json:"daily"` // oldest first

	Worldwide []World  `json:"worldwide"` // one point per collection, oldest first
	Pace      *Pace    `json:"pace"`      // how fast its posts gained, between the last two collections
	Paid      float64  `json:"paid"`      // share of posts declared as ads
	Examples  []string `json:"examples"`  // most viewed posts

	score float64
}

// broadPosts is the worldwide size from which a hashtag is a topic people always post about.
const broadPosts = 10_000_000

type Sound struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	By   string `json:"by"`
}

// Week counts one rolling week of posts by the creators we follow. Numbers are as last seen.
type Week struct {
	Posts    int `json:"posts"`
	Creators int `json:"creators"`
	Counts
	Share float64     `json:"share"` // of the creators we watched, how many percent posted it
	Mood  *MoodShares `json:"mood"`
}

// MoodShares describes the comments under a trend's most discussed posts.
type MoodShares struct {
	Positive float64 `json:"positive"`
	Neutral  float64 `json:"neutral"`
	Negative float64 `json:"negative"`
	Comments int     `json:"comments"`
}

// Ratio is a multiple, 1 meaning no difference.
type Ratio = float64

// Change compares this week with last week, as a multiple. Null when last week had nothing.
//
// TikTok lists only a creator's latest posts, so for a busy one we may see this week and not
// the last. Comparing plain weekly totals would then make every trend look like it is
// growing: by about a third, when we measured it. So this counts only steady creators, the
// ones we saw in full for both weeks.
type Change struct {
	Creators *Ratio `json:"creators"`
	Views    *Ratio `json:"views"`
	Likes    *Ratio `json:"likes"`
	Comments *Ratio `json:"comments"`
	Shares   *Ratio `json:"shares"`
}

// Day counts only steady creators too, so the line has no false slope.
type Day struct {
	Date     string  `json:"date"`
	Posts    int     `json:"posts"`
	Creators int     `json:"creators"`
	Views    int64   `json:"views"`
	Share    float64 `json:"share"`
}

// World is the trend's size on all of TikTok. The speeds are measured since the point before.
type World struct {
	At          time.Time `json:"at"`
	Posts       int64     `json:"posts"`
	Views       int64     `json:"views,omitempty"`
	PostsPerDay *float64  `json:"posts_per_day,omitempty"`
	ViewsPerDay *float64  `json:"views_per_day,omitempty"`
}

type Pace struct {
	Posts    int     `json:"posts"` // how many posts were read twice
	Hours    float64 `json:"hours"` // average time between the two readings
	Views    float64 `json:"views_per_hour"`
	Likes    float64 `json:"likes_per_hour"`
	Comments float64 `json:"comments_per_hour"`
	Shares   float64 `json:"shares_per_hour"`
}

var hashtag = regexp.MustCompile(`#([\p{L}\p{M}\p{N}_]+)`)

func hashtags(text string) []string {
	var tags []string
	for _, m := range hashtag.FindAllStringSubmatch(strings.ToLower(text), -1) {
		if !slices.Contains(tags, m[1]) {
			tags = append(tags, m[1])
		}
	}
	return tags
}

func signals(p Post, ignore map[string]bool) []string {
	var list []string
	for _, tag := range hashtags(p.Text) {
		if !ignore[tag] && strings.IndexFunc(tag, func(r rune) bool { return r < '0' || r > '9' }) >= 0 {
			list = append(list, "tag:"+tag)
		}
	}
	if p.Sound != "" {
		list = append(list, "sound:"+p.Sound)
	}
	return list
}

// uses maps every signal picked up by enough of a country's creators to their posts in the
// window. Posts made in another country, and posts older than our complete view of a
// creator, are left out.
func (db *DB) uses(country string, now time.Time, ignore map[string]bool) map[string][]Post {
	posts := db.recent(country, now, func(p Post) bool {
		return (p.Country == country || !p.Read) && !posted(p.ID).Before(db.creators[p.Author].From)
	})
	uses := map[string][]Post{}
	for _, p := range posts {
		for _, s := range signals(p, ignore) {
			uses[s] = append(uses[s], p)
		}
	}
	maps.DeleteFunc(uses, func(_ string, posts []Post) bool { return len(authors(posts)) < minCreators })
	return uses
}

func authors(posts []Post) map[string]bool {
	set := map[string]bool{}
	for _, p := range posts {
		set[p.Author] = true
	}
	return set
}

type group struct {
	lead    string
	members []string
	posts   map[string]Post
}

// groups joins signals that travel together, such as a dance's hashtag and its sound: at
// least half of the posts with either one have both. A small trend inside a big topic, such
// as #arsenal in #football, stays separate.
func groups(uses map[string][]Post) []*group {
	order := slices.SortedFunc(maps.Keys(uses), func(a, b string) int {
		return cmp.Or(cmp.Compare(len(authors(uses[b])), len(authors(uses[a]))), cmp.Compare(len(uses[b]), len(uses[a])), cmp.Compare(b, a))
	})
	var list []*group
next:
	for _, s := range order {
		for _, g := range list {
			lead := map[string]bool{}
			for _, p := range uses[g.lead] {
				lead[p.ID] = true
			}
			var shared []Post
			for _, p := range uses[s] {
				if lead[p.ID] {
					shared = append(shared, p)
				}
			}
			if either := len(uses[s]) + len(lead) - len(shared); 2*len(shared) >= either && len(authors(shared)) >= minCreators {
				g.members = append(g.members, s)
				for _, p := range uses[s] {
					g.posts[p.ID] = p
				}
				continue next
			}
		}
		g := &group{lead: s, members: []string{s}, posts: map[string]Post{}}
		for _, p := range uses[s] {
			g.posts[p.ID] = p
		}
		list = append(list, g)
	}
	return list
}

// watched adds up how long we could see each creator between two moments, in days.
func watched(panel []Creator, from, to time.Time) (days float64) {
	for _, c := range panel {
		a, b := c.From, c.Until
		if a.Before(from) {
			a = from
		}
		if b.After(to) {
			b = to
		}
		if b.After(a) {
			days += b.Sub(a).Hours() / 24
		}
	}
	return days
}

// Trends works out every trend in a country as of its last collection.
func (db *DB) Trends(country string, ignore map[string]bool) ([]Trend, time.Time) {
	var now time.Time
	panel := db.panel(country)
	for _, c := range panel {
		if c.Until.After(now) {
			now = c.Until
		}
	}
	if now.IsZero() {
		return nil, now
	}
	uses := db.uses(country, now, ignore)
	db.mu.RLock()
	defer db.mu.RUnlock()
	s := scene{country: country, now: now, usual: db.usualViews(now), odds: map[string]float64{}, steady: map[string]bool{}}
	var posting, steady []Creator
	for _, c := range panel {
		if now.Sub(c.Until) > day {
			continue
		}
		if now.Sub(c.Latest) < active {
			posting = append(posting, c)
		}
		if before := min(c.Until.Sub(c.From)-7*day, 7*day); before >= day {
			s.odds[c.Handle] = float64(7*day) / float64(7*day+before)
		}
		if c.Until.Sub(c.From) >= 2*7*day {
			steady = append(steady, c)
			s.steady[c.Handle] = true
		}
	}
	for w := range s.watched {
		s.watched[w] = watched(posting, now.Add(-time.Duration(w+1)*7*day), now.Add(-time.Duration(w)*7*day)) / 7
	}
	for i := range s.daily {
		end := now.Add(-time.Duration(len(s.daily)-1-i) * day)
		s.daily[i] = watched(steady, end.Add(-day), end)
	}
	var list []Trend
	for _, g := range groups(uses) {
		list = append(list, db.trend(s, g))
	}
	slices.SortFunc(list, func(a, b Trend) int {
		return cmp.Or(cmp.Compare(b.score, a.score), cmp.Compare(a.ID, b.ID))
	})
	return list, now
}

// scene is what every trend in a country is measured against.
type scene struct {
	country string
	now     time.Time
	usual   map[string]float64 // each creator's usual views
	odds    map[string]float64 // see use.odds, for every creator we can compare
	watched [2]float64         // creators watched on an average day, this week and last week
	steady  map[string]bool    // creators seen in full for two weeks
	daily   [28]float64        // steady creators watched by day, oldest first
}

func (db *DB) trend(s scene, g *group) Trend {
	now := s.now
	posts := slices.SortedFunc(maps.Values(g.posts), func(a, b Post) int { return cmp.Compare(a.ID, b.ID) })
	t := Trend{ID: g.lead, Country: s.country, Tags: []string{}, Sounds: []Sound{}, Examples: []string{}}
	for _, m := range g.members {
		kind, id, _ := strings.Cut(m, ":")
		if kind == "tag" {
			t.Tags = append(t.Tags, id)
			continue
		}
		for _, p := range posts {
			if p.Sound == id {
				t.Sounds = append(t.Sounds, Sound{id, p.SoundName, p.SoundBy})
				break
			}
		}
	}
	if len(t.Tags) > 0 {
		t.Name = "#" + t.Tags[0]
	} else if len(t.Sounds) > 0 {
		t.Name = strings.TrimSuffix(t.Sounds[0].Name+", "+t.Sounds[0].By, ", ")
	}

	// Occurrence: how many different creators per week, so one busy account cannot fake a trend.
	var by [4]map[string]bool // creators by week, newest first
	for w := range by {
		by[w] = map[string]bool{}
	}
	steady := [2]map[string]bool{{}, {}}
	var same [2]Counts
	weeks := [2]*Week{&t.ThisWeek, &t.LastWeek}
	var moods [2]MoodShares
	var lifts []float64
	var categories, topics []string
	paid := 0
	for _, p := range posts {
		at := posted(p.ID)
		d := int(now.Sub(at) / day)
		if now.Before(at) {
			d = 0
		}
		w := d / 7
		by[w][p.Author] = true
		r, _ := db.full(p.ID)
		if w < 2 {
			weeks[w].Posts++
			weeks[w].Counts = weeks[w].plus(r.Counts)
			if s.steady[p.Author] {
				same[w] = same[w].plus(r.Counts)
				steady[w][p.Author] = true
			}
			if m := db.moods[p.ID]; len(m) > 0 {
				last := m[len(m)-1]
				moods[w].Positive += float64(last.Positive)
				moods[w].Neutral += float64(last.Neutral)
				moods[w].Negative += float64(last.Negative)
			}
		}
		if u := s.usual[p.Author]; u > 0 && d >= 1 && r.Views > 0 {
			lifts = append(lifts, float64(r.Views)/u)
		}
		if p.Category != "" {
			categories, topics = append(categories, p.Category), append(topics, p.Topic)
		}
		if p.Ad {
			paid++
		}
	}
	for w, week := range weeks {
		week.Creators = len(by[w])
		if s.watched[w] > 0 {
			week.Share = round(100 * float64(week.Creators) / s.watched[w])
		}
		if n := moods[w].Positive + moods[w].Neutral + moods[w].Negative; n > 0 {
			week.Mood = &MoodShares{round(moods[w].Positive / n), round(moods[w].Neutral / n), round(moods[w].Negative / n), int(n)}
		}
	}
	t.Category, t.Topic = most(categories), most(topics)
	t.Paid = round(float64(paid) / float64(len(posts)))
	if len(lifts) >= 3 {
		m := round(median(lifts))
		t.Lift = &m
	}
	ratio := func(a, b int64) *Ratio {
		if b == 0 {
			return nil
		}
		r := round(float64(a) / float64(b))
		return &r
	}
	a, b := same[0], same[1]
	t.Change = Change{
		Creators: ratio(int64(len(steady[0])), int64(len(steady[1]))),
		Views:    ratio(a.Views, b.Views),
		Likes:    ratio(a.Likes, b.Likes),
		Comments: ratio(a.Comments, b.Comments),
		Shares:   ratio(a.Shares, b.Shares),
	}
	u := use{thisWeek: len(by[0]), best: max(len(by[1]), len(by[2]), len(by[3]))}
	for _, c := range slices.Sorted(maps.Keys(s.odds)) {
		switch now, before := by[0][c], by[1][c]; {
		case now && before:
			u.kept++
		case now:
			u.joined++
			u.odds = append(u.odds, s.odds[c])
		case before:
			u.left++
			u.odds = append(u.odds, s.odds[c])
		}
	}
	t.Status, t.Sure, t.Why = u.status()
	t.Daily = db.daily(posts, s)
	t.Worldwide = worldwide(db.totals[g.lead])
	if n := len(t.Worldwide); n > 0 {
		t.Broad = t.Worldwide[n-1].Posts >= broadPosts
	} else if strings.HasPrefix(g.lead, "tag:") && len(db.totals[g.lead]) > 0 {
		t.Broad = true // TikTok gives no total for everyday words such as #christmas or #football
	}
	t.Pace = db.pace(posts)

	top := slices.SortedFunc(slices.Values(posts), func(a, b Post) int {
		x, _ := db.full(a.ID)
		y, _ := db.full(b.ID)
		return cmp.Or(cmp.Compare(y.Views, x.Views), cmp.Compare(a.ID, b.ID))
	})
	for _, p := range top[:min(5, len(top))] {
		t.Examples = append(t.Examples, "https://www.tiktok.com/@_/video/"+p.ID)
	}

	rank := map[Status]float64{Hyped: 3, Flat: 2, Declining: 1, Stale: 0}[t.Status]
	t.score = 1e6*rank + 1e3*float64(t.ThisWeek.Creators) + float64(t.ThisWeek.Posts)
	if !t.Sure {
		t.score -= 2e5
	}
	if t.Broad {
		t.score -= 5e5
	}
	return t
}

// use is how creators took up a trend.
type use struct {
	kept, joined, left int // creators who posted it in both weeks, only this week, only last week

	// odds holds, for each creator who joined or left, the chance that a post at a random
	// moment falls in this week. It is a half when we saw both weeks in full, and more for a
	// busy creator whose last week we saw only in part.
	odds []float64

	thisWeek int // every creator who posted it this week, comparable or not
	best     int // the most creators in any of the three weeks before
}

// status names the stage a trend is in, and whether there is enough to be sure.
//
// Hyped and declining need a clear change, and one that posts falling at random moments
// would produce less than 15% of the time. Counts here are small, and without that check
// the label would mostly follow noise.
func (u use) status() (Status, bool, string) {
	if u.thisWeek == 0 || u.thisWeek == 1 && u.best >= minCreators {
		return Stale, u.best >= 5, fmt.Sprintf("creators this week: %d, in its best recent week: %d", u.thisWeek, u.best)
	}
	why := fmt.Sprintf("creators who took it up since last week: %d, who dropped it: %d, who kept it: %d", u.joined, u.left, u.kept)
	expected, against := 0.0, make([]float64, len(u.odds))
	for i, p := range u.odds {
		expected += p
		against[i] = 1 - p
	}
	share := func(n int, expected float64) float64 {
		return (float64(u.kept+n) + 0.5) / (float64(u.kept) + expected + 0.5)
	}
	growth := share(u.joined, expected) / share(u.left, float64(len(u.odds))-expected)
	up, down := atLeast(u.joined, u.odds), atLeast(u.left, against)
	switch {
	case growth >= 1.25 && up < 0.15:
		return Hyped, up < 0.05, why
	case growth <= 0.8 && down < 0.15:
		return Declining, down < 0.05, why
	}
	return Flat, 2*u.kept+u.joined+u.left >= 10, why
}

// atLeast is the chance that k or more of several independent events happen.
func atLeast(k int, chances []float64) (sum float64) {
	exactly := make([]float64, len(chances)+1) // the chance of exactly i events so far
	exactly[0] = 1
	for n, p := range chances {
		for i := n + 1; i >= 0; i-- {
			exactly[i] *= 1 - p
			if i > 0 {
				exactly[i] += exactly[i-1] * p
			}
		}
	}
	for _, p := range exactly[k:] {
		sum += p
	}
	return sum
}

func (db *DB) daily(posts []Post, s scene) []Day {
	n := len(s.daily)
	days := make([]Day, n)
	by := make([]map[string]bool, n)
	for i := range days {
		days[i].Date = s.now.Add(-time.Duration(n-1-i) * day).Format(time.DateOnly)
		by[i] = map[string]bool{}
	}
	for _, p := range posts {
		if !s.steady[p.Author] {
			continue
		}
		i := n - 1 - max(0, int(s.now.Sub(posted(p.ID))/day))
		r, _ := db.full(p.ID)
		days[i].Posts++
		days[i].Views += r.Views
		by[i][p.Author] = true
	}
	for i := range days {
		days[i].Creators = len(by[i])
		if s.daily[i] > 0 {
			days[i].Share = round(100 * float64(len(by[i])) / s.daily[i])
		}
	}
	return days
}

func worldwide(totals []Total) []World {
	list := []World{}
	for _, t := range totals {
		if t.Posts == 0 {
			continue
		}
		w := World{At: t.At, Posts: t.Posts, Views: t.Views}
		if n := len(list); n > 0 {
			before := list[n-1]
			if days := t.At.Sub(before.At).Hours() / 24; days > 0 {
				p := round(float64(t.Posts-before.Posts) / days)
				w.PostsPerDay = &p
				if t.Views > 0 {
					v := round(float64(t.Views-before.Views) / days)
					w.ViewsPerDay = &v
				}
			}
		}
		list = append(list, w)
	}
	return list
}

// pace compares the last two complete readings of each post.
func (db *DB) pace(posts []Post) *Pace {
	var p Pace
	var hours float64
	for _, post := range posts {
		var last []Reading
		for _, r := range slices.Backward(db.readings[post.ID]) {
			if r.Full {
				if last = append(last, r); len(last) == 2 {
					break
				}
			}
		}
		if len(last) < 2 {
			continue
		}
		h := last[0].At.Sub(last[1].At).Hours()
		if h <= 0 {
			continue
		}
		p.Posts++
		hours += h
		p.Views += float64(last[0].Views-last[1].Views) / h
		p.Likes += float64(last[0].Likes-last[1].Likes) / h
		p.Comments += float64(last[0].Comments-last[1].Comments) / h
		p.Shares += float64(last[0].Shares-last[1].Shares) / h
	}
	if p.Posts == 0 {
		return nil
	}
	p.Hours = round(hours / float64(p.Posts))
	p.Views, p.Likes, p.Comments, p.Shares = round(p.Views), round(p.Likes), round(p.Comments), round(p.Shares)
	return &p
}

// usualViews is each creator's median views on posts at least a day old.
func (db *DB) usualViews(now time.Time) map[string]float64 {
	views := map[string][]float64{}
	for id, rs := range db.readings {
		if now.Sub(posted(id)) >= day {
			a := db.posts[id].Author
			views[a] = append(views[a], float64(rs[len(rs)-1].Views))
		}
	}
	usual := map[string]float64{}
	for a, v := range views {
		if len(v) >= 5 {
			usual[a] = median(v)
		}
	}
	return usual
}

func (c Counts) plus(o Counts) Counts {
	return Counts{c.Views + o.Views, c.Likes + o.Likes, c.Comments + o.Comments, c.Shares + o.Shares, c.Saves + o.Saves}
}

func median(v []float64) float64 {
	s := slices.Sorted(slices.Values(v))
	if n := len(s); n%2 == 0 {
		return (s[n/2-1] + s[n/2]) / 2
	}
	return s[len(s)/2]
}

func most(words []string) string {
	n := map[string]int{}
	for _, w := range words {
		n[w]++
	}
	best := ""
	for _, w := range slices.Sorted(maps.Keys(n)) {
		if n[w] > n[best] {
			best = w
		}
	}
	return best
}

func round(f float64) float64 { return math.Round(f*100) / 100 }

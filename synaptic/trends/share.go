package main

import (
	"fmt"
	"math"
	"math/rand/v2"
	"strings"
)

// numbered is how a shared copy names its creators. TikTok handles have no hyphens, so it can
// never be a real one.
const numbered = "creator-%d"

func (db *DB) shared() bool {
	_, ok := db.Creator(fmt.Sprintf(numbered, 1))
	return ok
}

// Share copies what the trends are worked out from, without anyone's name or words: creators
// become numbers, and a caption keeps only the hashtags that enough creators use. Both
// databases give the same trends.
func (db *DB) Share(to *DB, countries []string) error {
	var panel []Creator
	for _, code := range countries {
		panel = append(panel, db.panel(code)...)
	}
	rand.Shuffle(len(panel), func(i, j int) { panel[i], panel[j] = panel[j], panel[i] })
	names := map[string]string{}
	for i, c := range panel {
		names[c.Handle] = fmt.Sprintf(numbered, i+1)
		c.Handle = names[c.Handle]
		// An exact number of followers would point to one person.
		unit := math.Pow(10, math.Floor(math.Log10(float64(c.Followers)))-1)
		c.Followers = int64(math.Round(float64(c.Followers)/unit) * unit)
		if err := to.PutCreator(c); err != nil {
			return err
		}
	}

	db.mu.RLock()
	defer db.mu.RUnlock()
	users := map[string]map[string]bool{} // creators by hashtag
	for _, p := range db.posts {
		if names[p.Author] == "" {
			continue
		}
		for _, tag := range hashtags(p.Text) {
			if users[tag] == nil {
				users[tag] = map[string]bool{}
			}
			users[tag][p.Author] = true
		}
	}
	for id, p := range db.posts {
		if names[p.Author] == "" || p.Gone {
			continue
		}
		var tags []string
		for _, tag := range hashtags(p.Text) {
			if len(users[tag]) >= minCreators {
				tags = append(tags, "#"+tag)
			}
		}
		p.Author, p.Text = names[p.Author], strings.Join(tags, " ")
		// A creator's own sound carries their name, as in "original sound - ann". Released
		// music keeps its artist.
		if p.Original || p.Sound == "0" || strings.HasSuffix(p.SoundName, " - "+p.SoundBy) {
			p.SoundName, _, _ = strings.Cut(p.SoundName, " - ")
			p.SoundBy = ""
		}
		if err := to.PutPost(p); err != nil {
			return err
		}
		for _, r := range db.readings[id] {
			if err := to.AddReading(r); err != nil {
				return err
			}
		}
		for _, m := range db.moods[id] {
			if err := to.AddMood(m); err != nil {
				return err
			}
		}
	}
	for signal, totals := range db.totals {
		if tag, ok := strings.CutPrefix(signal, "tag:"); ok && len(users[tag]) < minCreators {
			continue
		}
		for _, t := range totals {
			if err := to.AddTotal(t); err != nil {
				return err
			}
		}
	}
	for _, r := range db.runs {
		if err := to.AddRun(r); err != nil {
			return err
		}
	}
	return nil
}

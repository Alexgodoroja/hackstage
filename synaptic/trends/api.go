package main

import (
	"encoding/json"
	"net/http"
	"net/url"
	"slices"
	"strconv"
	"strings"
	"time"
)

// List is a country's trends, strongest first.
type List struct {
	Country  string    `json:"country"`
	AsOf     time.Time `json:"as_of"`
	Creators int       `json:"creators"` // active creators the counts are based on
	Trends   []Trend   `json:"trends"`
}

// list filters by status, category, broad (true or false), q (part of a hashtag or sound
// name), min_creators and limit. Nil means everything.
func list(db *DB, ignore map[string]bool, country string, q url.Values) List {
	trends, now := db.Trends(country, ignore)
	least, _ := strconv.Atoi(q.Get("min_creators"))
	find := strings.ToLower(strings.TrimPrefix(q.Get("q"), "#"))
	trends = slices.DeleteFunc(trends, func(t Trend) bool {
		return q.Has("status") && !slices.Contains(strings.Split(q.Get("status"), ","), string(t.Status)) ||
			q.Has("category") && !strings.EqualFold(q.Get("category"), t.Category) ||
			q.Has("broad") && q.Get("broad") != strconv.FormatBool(t.Broad) ||
			t.ThisWeek.Creators < least ||
			find != "" && !strings.Contains(strings.ToLower(t.Name+" "+strings.Join(t.Tags, " ")), find)
	})
	if n, err := strconv.Atoi(q.Get("limit")); err == nil && n >= 0 && n < len(trends) {
		trends = trends[:n]
	}
	if trends == nil {
		trends = []Trend{}
	}
	return List{Country: country, AsOf: now, Creators: countActive(db.panel(country), now), Trends: trends}
}

// api answers:
//
//	GET /trends?country=BG&status=hyped,flat&category=&broad=false&q=&min_creators=&limit=
//	GET /trends/{id}?country=BG   id is any hashtag or sound in the trend, such as tag:strictly
//	GET /runs                     every collection so far
func api(db *DB, ignore map[string]bool, countries []string) http.Handler {
	mux := http.NewServeMux()
	reply := func(w http.ResponseWriter, status int, v any) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.WriteHeader(status)
		out := json.NewEncoder(w)
		out.SetEscapeHTML(false)
		out.Encode(v)
	}
	pick := func(w http.ResponseWriter, r *http.Request) (string, bool) {
		code := country(r.FormValue("country"))
		if !slices.Contains(countries, code) {
			reply(w, http.StatusBadRequest, map[string]string{"error": "country must be one of " + strings.Join(countries, ", ")})
			return "", false
		}
		return code, true
	}
	mux.HandleFunc("GET /trends", func(w http.ResponseWriter, r *http.Request) {
		if code, ok := pick(w, r); ok {
			reply(w, http.StatusOK, list(db, ignore, code, r.URL.Query()))
		}
	})
	mux.HandleFunc("GET /trends/{id}", func(w http.ResponseWriter, r *http.Request) {
		code, ok := pick(w, r)
		if !ok {
			return
		}
		kind, id, _ := strings.Cut(strings.ToLower(r.PathValue("id")), ":")
		trends, _ := db.Trends(code, ignore)
		for _, t := range trends {
			if kind == "tag" && slices.Contains(t.Tags, id) || kind == "sound" && slices.ContainsFunc(t.Sounds, func(s Sound) bool { return s.ID == id }) {
				reply(w, http.StatusOK, t)
				return
			}
		}
		reply(w, http.StatusNotFound, map[string]string{"error": "no such trend in " + code})
	})
	mux.HandleFunc("GET /runs", func(w http.ResponseWriter, r *http.Request) {
		db.mu.RLock()
		defer db.mu.RUnlock()
		reply(w, http.StatusOK, db.runs)
	})
	return mux
}

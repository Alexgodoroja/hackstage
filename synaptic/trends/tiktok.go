package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
)

// TikTok reads pages that TikTok serves to anyone, without an account:
//
//	/embed/tag/{tag}        worldwide views and posts for a hashtag, and its top posts
//	/embed/music/{id}       worldwide posts for a sound
//	/embed/@{handle}        a creator's latest posts
//	/@{handle}/video/{id}   one post: counts, sound, category and the country it was made in
//	/api/comment/list/      comments on a post
//
// It identifies itself and keeps to a fixed pace. When TikTok refuses, everything rests for
// some minutes, and after a few rests it stops.
type TikTok struct {
	base  string
	http  *http.Client
	pace  <-chan time.Time
	retry time.Duration // wait after a failure, longer each time
	rest  time.Duration // wait after a refusal, longer each time

	mu       sync.Mutex
	requests int
	rests    int
	until    time.Time // resting until then
}

var (
	errGone    = errors.New("not available")
	errBlocked = errors.New("TikTok is refusing requests, try again later")
)

const maxRests = 4

func NewTikTok(every time.Duration) *TikTok {
	return &TikTok{base: "https://www.tiktok.com", http: &http.Client{Timeout: 30 * time.Second}, pace: time.Tick(every), retry: 3 * time.Second, rest: 3 * time.Minute}
}

// Counts are a post's public numbers at one moment.
type Counts struct {
	Views    int64 `json:"views"`
	Likes    int64 `json:"likes"`
	Comments int64 `json:"comments"`
	Shares   int64 `json:"shares"`
	Saves    int64 `json:"saves"`
}

// count accepts both 12 and "12". TikTok uses both, sometimes in the same object.
type count int64

func (c *count) UnmarshalJSON(b []byte) error {
	s := strings.Trim(string(b), `"`)
	if s == "" || s == "null" {
		return nil
	}
	f, err := strconv.ParseFloat(s, 64)
	*c = count(f)
	return err
}

func (t *TikTok) get(ctx context.Context, path string) ([]byte, error) {
	for try := 0; ; {
		if err := t.turn(ctx); err != nil {
			return nil, err
		}
		started := time.Now()
		body, status, err := t.once(ctx, path)
		switch {
		case err == nil && status == http.StatusOK && len(body) > 0:
			return body, nil
		case status == http.StatusNotFound || status == http.StatusBadRequest:
			return nil, errGone
		case status == http.StatusForbidden || status == http.StatusTooManyRequests:
			t.refused(started)
			continue
		case try == 2 && err != nil:
			return nil, err
		case try == 2:
			return nil, fmt.Errorf("%s: status %d, %d bytes", path, status, len(body))
		}
		if err := sleep(ctx, t.retry<<(2*try)); err != nil {
			return nil, err
		}
		try++
	}
}

// turn waits for any rest to end and for the next request slot.
func (t *TikTok) turn(ctx context.Context) error {
	for {
		t.mu.Lock()
		wait, over := time.Until(t.until), t.rests > maxRests
		t.mu.Unlock()
		if over {
			return errBlocked
		}
		if wait <= 0 {
			break
		}
		if err := sleep(ctx, wait); err != nil {
			return err
		}
	}
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-t.pace:
	}
	t.mu.Lock()
	t.requests++
	t.mu.Unlock()
	return nil
}

// refused starts a rest, unless one began after this request was sent.
func (t *TikTok) refused(sent time.Time) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if sent.Before(t.until) {
		return
	}
	t.rests++
	wait := t.rest * time.Duration(t.rests)
	t.until = time.Now().Add(wait)
	log.Printf("TikTok is refusing requests, resting for %s", wait)
}

// fresh forgets earlier rests, for a new run.
func (t *TikTok) fresh() {
	t.mu.Lock()
	defer t.mu.Unlock()
	t.rests = 0
}

func sleep(ctx context.Context, d time.Duration) error {
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-time.After(d):
		return nil
	}
}

func (t *TikTok) once(ctx context.Context, path string) ([]byte, int, error) {
	req, err := http.NewRequestWithContext(ctx, "GET", t.base+path, nil)
	if err != nil {
		return nil, 0, err
	}
	req.Header.Set("User-Agent", "SynapticTrends/1.0 (hackathon research)")
	res, err := t.http.Do(req)
	if err != nil {
		return nil, 0, err
	}
	defer res.Body.Close()
	body, err := io.ReadAll(io.LimitReader(res.Body, 8<<20))
	return body, res.StatusCode, err
}

var (
	embedState = regexp.MustCompile(`(?s)<script[^>]*id="__FRONTITY_CONNECT_STATE__"[^>]*>(.*?)</script>`)
	pageState  = regexp.MustCompile(`(?s)<script[^>]*id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>(.*?)</script>`)
)

func state(re *regexp.Regexp, body []byte, into any) error {
	m := re.FindSubmatch(body)
	if m == nil {
		return errors.New("page has no data, its format may have changed")
	}
	return json.Unmarshal(m[1], into)
}

// Listed is a post as it appears in a listing: no likes, sound or country yet.
type Listed struct {
	ID     string `json:"id"`
	Author string `json:"authorUniqueId"`
	Text   string `json:"desc"`
	Views  count  `json:"playCount"`
}

type Listing struct {
	Posts []Listed `json:"videoList"`
	Info  struct {
		Views count `json:"viewCount"`
		Posts count `json:"videoCount"`
	} `json:"embedInfo"`
	User struct {
		Handle    string `json:"uniqueId"`
		Followers count  `json:"followerCount"`
		Private   bool   `json:"privateAccount"`
	} `json:"userInfo"`
}

func (t *TikTok) embed(ctx context.Context, path string) (Listing, error) {
	body, err := t.get(ctx, "/embed/"+path)
	if err != nil {
		return Listing{}, err
	}
	var s struct {
		Source struct {
			Data map[string]json.RawMessage `json:"data"`
		} `json:"source"`
	}
	if err := state(embedState, body, &s); err != nil {
		return Listing{}, fmt.Errorf("embed %s: %w", path, err)
	}
	for link, raw := range s.Source.Data {
		if strings.HasPrefix(link, "/embed/") {
			var e Listing
			return e, json.Unmarshal(raw, &e)
		}
	}
	return Listing{}, errGone
}

func (t *TikTok) Tag(ctx context.Context, tag string) (Listing, error) {
	return t.embed(ctx, "tag/"+url.PathEscape(tag))
}

func (t *TikTok) Sound(ctx context.Context, id string) (Listing, error) {
	return t.embed(ctx, "music/sound-"+url.PathEscape(id))
}

func (t *TikTok) Creator(ctx context.Context, handle string) (Listing, error) {
	e, err := t.embed(ctx, "@"+url.PathEscape(handle))
	if err == nil && (e.User.Handle == "" || e.User.Private) {
		err = errGone
	}
	return e, err
}

// Page is everything the post's own page adds.
type Page struct {
	Post
	Counts    Counts
	Followers int64
}

func (t *TikTok) Page(ctx context.Context, handle, id string) (Page, error) {
	body, err := t.get(ctx, "/@"+url.PathEscape(handle)+"/video/"+url.PathEscape(id))
	if err != nil {
		return Page{}, err
	}
	var s struct {
		Scope struct {
			Detail struct {
				Status int `json:"statusCode"`
				Info   struct {
					Item struct {
						ID       string   `json:"id"`
						Text     string   `json:"desc"`
						Country  string   `json:"locationCreated"`
						Language string   `json:"textLanguage"`
						Labels   []string `json:"diversificationLabels"`
						Ad       bool     `json:"isAd"`
						Author   struct {
							Handle string `json:"uniqueId"`
						} `json:"author"`
						AuthorStats struct {
							Followers count `json:"followerCount"`
						} `json:"authorStats"`
						Music struct {
							ID       string `json:"id"`
							Title    string `json:"title"`
							By       string `json:"authorName"`
							Original bool   `json:"original"`
						} `json:"music"`
						Stats struct {
							Views    count `json:"playCount"`
							Likes    count `json:"diggCount"`
							Comments count `json:"commentCount"`
							Shares   count `json:"shareCount"`
							Saves    count `json:"collectCount"`
						} `json:"stats"`
					} `json:"itemStruct"`
				} `json:"itemInfo"`
			} `json:"webapp.video-detail"`
		} `json:"__DEFAULT_SCOPE__"`
	}
	if err := state(pageState, body, &s); err != nil {
		return Page{}, fmt.Errorf("post %s: %w", id, err)
	}
	v := s.Scope.Detail.Info.Item
	if s.Scope.Detail.Status != 0 || v.ID == "" {
		return Page{}, errGone
	}
	p := Page{
		Post: Post{
			ID: v.ID, Author: v.Author.Handle, Text: v.Text, Read: true,
			Country: country(v.Country), Language: v.Language, Ad: v.Ad,
			Sound: v.Music.ID, SoundName: v.Music.Title, SoundBy: v.Music.By, Original: v.Music.Original,
		},
		Counts:    Counts{int64(v.Stats.Views), int64(v.Stats.Likes), int64(v.Stats.Comments), int64(v.Stats.Shares), int64(v.Stats.Saves)},
		Followers: int64(v.AuthorStats.Followers),
	}
	if n := len(v.Labels); n > 0 { // most specific first
		p.Topic, p.Category = v.Labels[0], v.Labels[n-1]
	}
	return p, nil
}

// Comments returns the text of up to 50 comments, in TikTok's own order. Who wrote them
// is dropped here and never reaches the database.
func (t *TikTok) Comments(ctx context.Context, post string) ([]string, error) {
	body, err := t.get(ctx, "/api/comment/list/?aid=1988&count=50&cursor=0&aweme_id="+url.QueryEscape(post))
	if err != nil {
		return nil, err
	}
	var s struct {
		Comments []struct {
			Text string `json:"text"`
		} `json:"comments"`
	}
	if err := json.Unmarshal(body, &s); err != nil {
		return nil, fmt.Errorf("comments on %s: %w", post, err)
	}
	var texts []string
	for _, c := range s.Comments {
		if c.Text != "" {
			texts = append(texts, c.Text)
		}
	}
	return texts, nil
}

// country turns TikTok's code into ours. They differ only for the UK.
func country(code string) string {
	if code = strings.ToUpper(strings.TrimSpace(code)); code == "GB" {
		return "UK"
	}
	return code
}

// posted reads the publishing time, which TikTok keeps in the top half of the ID.
func posted(id string) time.Time {
	n, _ := strconv.ParseUint(id, 10, 64)
	return time.Unix(int64(n>>32), 0).UTC()
}

// Command trends finds what is going viral on TikTok in the UK and Bulgaria and how each
// trend is evolving. See ../README.md.
package main

import (
	"context"
	"embed"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"path"
	"strings"
	"sync"
	"time"
)

//go:embed seeds
var seedFiles embed.FS

// seeds reads the starting hashtags by country, and every hashtag that is not a trend.
func seeds() (map[string][]string, map[string]bool) {
	byCountry, ignore := map[string][]string{}, map[string]bool{}
	files, _ := seedFiles.ReadDir("seeds")
	for _, f := range files {
		data, _ := seedFiles.ReadFile("seeds/" + f.Name())
		var tags []string
		for line := range strings.Lines(string(data)) {
			if strings.HasPrefix(line, "#") {
				continue
			}
			for word := range strings.FieldsSeq(strings.ToLower(line)) {
				tag, counts := strings.CutPrefix(word, "+")
				tags = append(tags, tag)
				if !counts {
					ignore[tag] = true
				}
			}
		}
		if name := strings.TrimSuffix(f.Name(), path.Ext(f.Name())); name != "ignore" {
			byCountry[name] = tags
		}
	}
	return byCountry, ignore
}

const usage = `trends <command> [flags]

  discover  find creators to follow in each country
  collect   take one set of readings
  serve     answer on HTTP, and collect on a schedule with -every
  export    print every trend as JSON
  share     copy the database to -to, without names or captions
`

func main() {
	log.SetFlags(log.Ltime)
	if err := run(os.Args[1:]); err != nil && !errors.Is(err, context.Canceled) {
		log.Fatal(err)
	}
}

func run(args []string) error {
	if len(args) == 0 {
		fmt.Fprint(os.Stderr, usage)
		return flag.ErrHelp
	}
	flags := flag.NewFlagSet(args[0], flag.ExitOnError)
	dir := flags.String("db", "db", "database folder")
	in := flags.String("country", "UK,BG", "countries, separated by commas")
	pace := flags.Duration("pace", 500*time.Millisecond, "time between requests to TikTok")
	size := flags.Int("creators", 500, "discover: active creators to find per country")
	pages := flags.Int("pages", 1500, "collect: new posts to read per country, those in a trend first")
	addr := flags.String("addr", "localhost:8090", "serve: address")
	every := flags.Duration("every", 0, "serve: time between collections, 0 for none")
	to := flags.String("to", "data", "share: new folder for the copy")
	flags.Parse(args[1:])

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	db, err := Open(*dir)
	if err != nil {
		return err
	}
	defer db.Close()
	if db.shared() && (args[0] == "discover" || args[0] == "collect" || *every > 0) {
		return fmt.Errorf("%s is a shared copy without handles, so it can't collect. Start your own with discover", *dir)
	}
	byCountry, ignore := seeds()
	var countries []string
	for code := range strings.SplitSeq(*in, ",") {
		if code = country(code); byCountry[code] == nil {
			return fmt.Errorf("no seeds for %q, add seeds/%s.txt", code, code)
		}
		countries = append(countries, code)
	}
	c := &Collector{tt: NewTikTok(*pace), db: db, seeds: byCountry, ignore: ignore}
	collect := func() error {
		for _, code := range countries {
			if err := c.Collect(ctx, code, *pages); err != nil {
				return err
			}
		}
		return nil
	}

	switch args[0] {
	case "discover":
		for _, code := range countries {
			if err := c.Discover(ctx, code, *size); err != nil {
				return err
			}
		}
		return nil
	case "collect":
		return collect()
	case "export":
		all := map[string]List{}
		for _, code := range countries {
			all[code] = list(db, ignore, code, nil)
		}
		out := json.NewEncoder(os.Stdout)
		out.SetEscapeHTML(false)
		return out.Encode(all)
	case "share":
		if _, err := os.Stat(*to); err == nil {
			return fmt.Errorf("%s already exists", *to)
		}
		copied, err := Open(*to)
		if err != nil {
			return err
		}
		defer copied.Close()
		return db.Share(copied, countries)
	case "serve":
		var collecting sync.WaitGroup
		defer collecting.Wait() // before the database closes
		if *every > 0 {
			collecting.Go(func() {
				for ctx.Err() == nil {
					if err := collect(); err != nil && ctx.Err() == nil {
						log.Print(err)
					}
					sleep(ctx, *every)
				}
			})
		}
		srv := &http.Server{Addr: *addr, Handler: api(db, ignore, countries), ReadHeaderTimeout: 5 * time.Second}
		go func() { <-ctx.Done(); srv.Close() }()
		log.Printf("listening on http://%s", *addr)
		if err := srv.ListenAndServe(); err != http.ErrServerClosed {
			stop()
			return err
		}
		return nil
	}
	fmt.Fprint(os.Stderr, usage)
	return fmt.Errorf("unknown command %q", args[0])
}

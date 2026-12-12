# Getting fan conversations

Start with posts where people make plans. In this pilot a [travel vlog](https://www.youtube.com/watch?v=dz_Ov83CA54) yielded three planning threads from six top-level comments. The [aftermovie](https://www.youtube.com/watch?v=ggvnEXTUdt0) yielded zero keyword matches from 92. Read a sample of misses before drawing conclusions.

## Run locally

From this directory use Python 3.10+ and [yt-dlp](https://github.com/yt-dlp/yt-dlp) on PATH (tested with 2026.10.26). No account, API key, browser cookies or media downloads. Use only sources you have permission to process.

```sh
python3 -m unittest -q
run="$(mktemp -d)/pilot"
python3 collect.py "$run" --limit 200
cat "$run/coverage.jsonl"
python3 review.py "$run/messages.jsonl" > "$run/review.jsonl"
echo "$run"
```

The collector finishes the batch and exits 1 if any video fails or returns no text. Keep successful rows. Each run needs a fresh directory. Pass `--sources shortlist.csv` to retry selected rows or test new posts using the [seed format](sources.csv). To find candidates, run:

```sh
yt-dlp --ignore-config --flat-playlist --print '%(id)s | %(title)s' 'ytsearch10:Beach Please Romania festival travel guide'
```

Verify the channel, edition and topic before adding IDs. Find UK and Spain leads through public travel guides, festival recaps and artist mentions. Add specific posts from Trend Manager when available.

## Pilot on 12 December 2026

| YouTube sample | Videos with text | Top-level comments | Replies | Threads flagged |
| --- | ---: | ---: | ---: | ---: |
| Beach, Please! | 8/9 | 160 | 58 | 5 |
| INNA and Global Records | 5/5 | 620 | 22 | 11 |

All 80 replies had a parent in the sample. Three music videos reached the 200-message cap. The camping clip returned no text. Two separate Beach, Please! TikTok probes showed 19 and 279 comments in metadata but returned zero messages with this extractor. Instagram remains untested. Keep these gaps visible.

- **Festival.** The [official guide](https://www.youtube.com/watch?v=sXGO0WY0dSU) raised day-pass and camping questions. The travel vlog mixed prospective 2027 visitors asking about transport with existing buyers asking about visibility. Test a transport booking timeline and ticket-tier comparison. Check for explicit purchase conditions before estimating lost sales.
- **Label.** A [Que Dolor](https://www.youtube.com/watch?v=kr3-TDopljs) listener wanted a Spanish-language album. Other album mentions were praise. Look for independent requests on other releases before commissioning a test. Keep compilations separate from song reactions.

## Hand-off

1. **Coverage.** Read the metadata total separately because comment extraction can overwrite it. Newest-first samples can be incomplete even when totals match. Check `at_limit`, `gap`, `missing_parents`, `no_text` and `error` before comparing sources.
2. **Messages.** Deduplicate across runs on platform, video ID and comment ID. Join replies by parent ID. Treat timestamps as approximate. The seed describes the video, so resolve the target edition again from the conversation. Leave market unknown unless there is independent evidence.
3. **Review.** The keyword filter returns entire matching threads. It excludes known uploader messages from triggering a match. Reviewers should label intent, condition, evidence and whether the question was answered. Check unmatched threads in each language for missed themes. These counts measure retrieval, not sentiment or demand.
4. **Scale.** Prioritize sources by reviewed useful threads per 100 roots. Compare equivalent windows and source types. Before recurring collection, confirm permitted access, retention and deletion handling for each platform. Keep text and IDs private. Basic redaction can miss personal details. Delete local samples after review and keep only aggregates in Git.

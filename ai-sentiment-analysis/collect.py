"""Small public YouTube sample for private thread review."""
import argparse
import csv
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import subprocess
import sys


def fetch(video, limit):
    cmd = [
        "yt-dlp", "--ignore-config", "--no-plugin-dirs", "--skip-download",
        "--no-playlist", "--write-comments", "--dump-single-json",
        "--retries", "1", "--extractor-retries", "1", "--socket-timeout", "10",
        "--extractor-args", f"youtube:comment_sort=new;max_comments={limit}",
        f"https://www.youtube.com/watch?v={video}",
    ]
    # --write-comments replaces comment_count with the extracted batch size.
    meta_cmd = [arg for arg in cmd if arg != "--write-comments"]
    try:
        meta = subprocess.run(meta_cmd, capture_output=True, check=True, timeout=45)
        reported = json.loads(meta.stdout).get("comment_count")
    except (subprocess.SubprocessError, ValueError):
        reported = None
    result = subprocess.run(cmd, capture_output=True, check=True, timeout=120)
    data = json.loads(result.stdout)
    if data.get("id") != video:
        raise ValueError("Unexpected video")
    data["reported"] = reported
    return data


def normalize(data, limit):
    rows = {}
    for item in data.get("comments") or []:
        text = (item.get("text") or "").strip()
        key = item.get("id")
        if not text or not key or key in rows:
            continue
        parent = item.get("parent")
        rows[key] = dict(
            id=key, parent_id=None if parent == "root" else parent,
            role="root" if parent == "root" else "reply" if parent else "unknown",
            text=re.sub(r"\u200b*@\S+|\S+@\S+\.\S+|https?://\S+", "[removed]", text),
            approx_timestamp=item.get("timestamp"), uploader=item.get("author_is_uploader"), market=None,
        )
        if len(rows) == limit:
            break
    reported = data.get("reported")
    status = "sample"
    if not rows:
        status = "no_text"
    elif len(rows) >= limit:
        status = "at_limit"
    elif reported is not None and len(rows) < reported:
        status = "gap"
    counts = dict(reported=reported, collected=len(rows), status=status,
                  roots=sum(r["role"] == "root" for r in rows.values()),
                  replies=sum(r["role"] == "reply" for r in rows.values()),
                  missing_parents=sum(r["role"] == "reply" and r["parent_id"] not in rows
                                      for r in rows.values()))
    return counts, list(rows.values())


def collect(seeds, out, limit):
    videos = [s["video_id"] for s in seeds]
    if not videos or len(set(videos)) != len(videos) or any(
            not re.fullmatch(r"[a-zA-Z0-9_-]{11}", v) for v in videos):
        raise ValueError("Expected unique YouTube video IDs")
    out.mkdir(mode=0o700, parents=True, exist_ok=False)
    failed = False
    with (out / "coverage.jsonl").open("x") as log, (out / "messages.jsonl").open("x") as messages:
        for seed in seeds:
            video = seed["video_id"]
            source = dict(platform="youtube", video_id=video, subject=seed["subject"],
                          kind=seed["kind"], observed_at=datetime.now(timezone.utc).isoformat())
            try:
                data = fetch(video, limit)
                counts, rows = normalize(data, limit)
                for row in rows:
                    messages.write(json.dumps(source | row, ensure_ascii=False) + "\n")
                messages.flush()
            except (subprocess.SubprocessError, FileNotFoundError, ValueError) as error:
                counts = dict(status="error", error=type(error).__name__, collected=0)
            failed |= counts["collected"] == 0
            line = json.dumps(source | counts | {"limit": limit})
            print(line, file=log, flush=True)
            print(line, flush=True)
    return int(failed)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path, help="New private directory outside the repository")
    parser.add_argument("--sources", type=Path, default=Path(__file__).with_name("sources.csv"))
    parser.add_argument("--limit", type=int, default=100)
    args = parser.parse_args()
    if not 1 <= args.limit <= 500:
        parser.error("Choose 1 to 500 comments per video")
    with args.sources.open(encoding="utf-8-sig", newline="") as stream:
        sys.exit(collect(list(csv.DictReader(stream)), args.out, args.limit))

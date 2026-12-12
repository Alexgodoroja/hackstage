"""Find candidate conversations, preserving context for manual review."""
import json
from pathlib import Path
import re
import sys

PATTERNS = {
    "planning": r"ticket|bilet|entrada|transport|shuttle|airport|aeroport|flight|zbor|train|\btren|\bbus\b|cazare|hotel|camping|accommodation|alojamiento|\bcort\b|\bprice|pre[țt]|precio",
    "music": r"remix|version|versión|versiune|acoustic|ac[uú]stic|collab|colabor|concert|concierto|\btour\b|álbum|album|gira\b|please sing|please come",
}


def candidates(messages):
    threads = {}
    for row in messages:
        if row["role"] == "unknown":
            continue
        key = (row["video_id"], row["parent_id"] or row["id"])
        threads.setdefault(key, []).append(row)
    for (video, root), rows in threads.items():
        if not any(r["role"] == "root" for r in rows):
            continue
        topic = "planning" if rows[0]["subject"].startswith("Beach Please") else "music"
        hits = [r["id"] for r in rows if not r["uploader"]
                and re.search(PATTERNS[topic], r["text"], re.I)]
        if hits:
            yield dict(video_id=video, root=root, topic=topic, matches=hits, messages=rows)


if __name__ == "__main__":
    with Path(sys.argv[1]).open(encoding="utf-8") as stream:
        for thread in candidates(map(json.loads, stream)):
            print(json.dumps(thread, ensure_ascii=False))

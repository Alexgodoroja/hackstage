import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

from collect import collect, fetch, normalize
from review import candidates


class CollectionTests(unittest.TestCase):
    @patch("collect.subprocess.run")
    def test_batch_size_is_not_platform_total(self, run):
        run.side_effect = [
            subprocess.CompletedProcess([], 0, b'{"comment_count":99}'),
            subprocess.CompletedProcess([], 0, b'{"id":"abc","comment_count":2}'),
        ]
        self.assertEqual(fetch("abc", 2)["reported"], 99)
        self.assertNotIn("--write-comments", run.call_args_list[0].args[0])
        self.assertIn("--write-comments", run.call_args_list[1].args[0])

    def test_missing_and_duplicate_rows(self):
        item = dict(id="1", parent="root", text="@name a@b.com hi", author="private")
        counts, rows = normalize(dict(reported=10, comments=[
            item, item, dict(id="2", text=" "), dict(id="3", parent="x", text="yes")
        ]), 10)
        self.assertEqual((counts["status"], counts["roots"], counts["replies"],
                          counts["missing_parents"]), ("gap", 1, 1, 1))
        self.assertNotIn("author", rows[0])
        self.assertEqual(rows[0]["text"], "[removed] [removed] hi")
        self.assertIsNone(rows[0]["market"])

    def test_empty_and_capped(self):
        self.assertEqual(normalize(dict(reported=99), 5)[0]["status"], "no_text")
        data = dict(comments=[dict(id=str(i), text="yes") for i in range(3)])
        counts, rows = normalize(data, 2)
        self.assertEqual((counts["status"], len(rows)), ("at_limit", 2))

    @patch("collect.fetch")
    def test_recover_after_failure(self, get):
        get.side_effect = [subprocess.TimeoutExpired("test", 1),
                           dict(comments=[dict(id="1", parent="root", text="ok")])]
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "run"
            seeds = [dict(video_id=c * 11, subject="test", kind="guide") for c in "ab"]
            self.assertEqual(collect(seeds, out, 10), 1)
            self.assertEqual(json.loads((out / "messages.jsonl").read_text())["video_id"], "b"*11)
            with self.assertRaises(FileExistsError):
                collect(seeds, out, 10)
            with self.assertRaises(ValueError):
                collect([dict(video_id="https://invalid")], out, 10)

    def test_thread_context(self):
        _, rows = normalize(dict(comments=[
            dict(id="1", parent="root", text="Hello"),
            dict(id="2", parent="1", text="Airport shuttle?"),
            dict(id="3", parent="1", text="Tickets", author_is_uploader=True),
            dict(id="4", parent="x", text="hotel"),
        ]), 10)
        threads = list(candidates(dict(r, video_id="v", subject="Beach Please") for r in rows))
        self.assertEqual(len(threads), 1)
        self.assertEqual(threads[0]["matches"], ["2"])
        self.assertEqual(len(threads[0]["messages"]), 3)

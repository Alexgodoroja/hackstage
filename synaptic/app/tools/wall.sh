#!/bin/sh
# Copies the clips for the creator search from the mockup, and joins the three that play into one film.
# One film because browsers slow the whole page down when three videos are on screen.
cd "$(dirname "$0")/.." || exit 1
mkdir -p media/wall; cp -n ../../mockup/media/* media/wall/ 2>/dev/null
# In the order of the cards. Each is 106 x 165 on screen with 18 between them, at three times the size.
set -- nibiru_7713662843790298390 beachplease_7717333716225346838 nibiru_7717735631408925974
for f; do [ -f "media/wall/$f.mp4" ] || { echo "media/wall/$f.mp4 is missing"; exit 1; }; done
fit='scale=318:496:force_original_aspect_ratio=increase,crop=318:496,setsar=1,fps=24'
ffmpeg -v error -y -stream_loop -1 -i "media/wall/$1.mp4" -stream_loop -1 -i "media/wall/$2.mp4" -stream_loop -1 -i "media/wall/$3.mp4" \
  -filter_complex "[0]$fit,pad=372:496[a];[1]$fit,pad=372:496[b];[2]$fit[c];[a][b][c]hstack=inputs=3" \
  -t 10 -an -c:v libx264 -preset slow -crf 27 -pix_fmt yuv420p -movflags +faststart media/wall/kept.mp4

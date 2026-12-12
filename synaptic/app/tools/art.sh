#!/bin/sh
# Fetches the official pictures of the example campaigns into media/art, as a square and, where there is one, a wide crop.
# They belong to the festival, the resort, the label and the film company, so they stay out of the repo.
cd "$(dirname "$0")/.." || exit 1
mkdir -p media/art; tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
get() { curl -sSfL -o "$tmp/$1" "$2" || { echo "Could not fetch $2"; exit 1; }; }
# crop <file> <name> <width:height:x:y> <size>
crop() { ffmpeg -v error -y -i "$tmp/$1" -vf "crop=$3,scale=$4:flags=lanczos" -frames:v 1 -update 1 -q:v 3 "media/art/$2.jpg" || exit 1; }
get beach https://beachpleaseapp.b-cdn.net/news/314e0cf3-f89c-40c6-b77b-4518f595e34f.jpg # beach-please.ro, the main stage
crop beach beach-please 745:745:540:322 1000:1000; crop beach beach-please-wide 1600:1067:0:0 1400:-2
get nibiru https://nibiru.net/images/og-share-2026.jpg # nibiru.net, the entrance
crop nibiru nibiru 628:628:172:0 900:900; crop nibiru nibiru-wide 1000:628:0:0 1200:-2
get inna "$(curl -sSf 'https://itunes.apple.com/lookup?id=6773384345' | grep -o 'https://[^"]*100x100bb.jpg' | sed 's/100x100bb/1200x1200bb/')" # the cover of the single
crop inna morenito iw:ih:0:0 1000:1000
get film https://zilesinopti.ro/wp-content/uploads/2026/09/TB2-poster-1080x1440-copy.webp # the film's poster
crop film teambuilding-2 1600:1600:0:60 1000:1000; crop film teambuilding-2-wide 1600:1060:0:60 1400:-2
ls -l media/art

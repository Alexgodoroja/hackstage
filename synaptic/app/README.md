# Synaptic mock

A phone app for reviewing the design of the whole product, installable as a progressive web app. [DESIGN.md](../DESIGN.md) lists what is real and what is invented.

## Run it

Needs Node 22 and ffmpeg.

    npm install
    npm start          # http://localhost:4400
    npm test

The app runs after a clone. The mock library creates a backing track locally. Official pictures and the optional social media bundle are not in Git.

Get the pictures. They come from the official sites of Beach, Please! and NIBIRU, Apple Music and, for the film's poster, a news site. The covers for the song search come from Apple Music too, about 30 MB in all:

    sh tools/art.sh

The mock library generates an original instrumental loop when `media/track.m4a` is missing. To use your own music, put a track you own at `media/source.mp3`, then prepare it:

    pip install numpy pillow
    python tools/make_media.py audio

The good parts of that track are listed under `moments` in `mock/track.json`. Change them when you use another track.

The clips in the creator search are in `mockup/media` at the top of the repo. This copies them and joins the three that play into one film:

    sh tools/wall.sh

## On a phone

On a computer the app shows inside a phone with the screen of an iPhone, 393 x 852. On a phone it fills the screen.

`npm run link` puts the app on a public link. It needs `brew install cloudflared`, and works while the script runs and the computer is awake. Anyone with the address can open the app and add files, up to 2 GB in total. The address changes each time.

Run `HOST=0.0.0.0 npm start`, then open your computer's address on port 4400 from the same Wi-Fi. There is no login, so only do this on a network you trust. On iPhone, use Share, then Add to Home Screen. Installing on Android and opening offline need an HTTPS address.

## Where data lives

Campaigns and decisions stay in the browser. Songs and pictures you add go to `.data/`, and finished videos to `.clips/`. Both stay on this computer. Deleting a campaign deletes its files.

## Code

[ARCHITECTURE.md](../ARCHITECTURE.md) explains the layers, the locked folders and how to connect a real service.

| Folder | What is in it |
| --- | --- |
| `mock/` | All mock data, as JSON. Restart after changing it |
| `schema/` | The shape of the data: services, pages, and what the phone keeps |
| `server/` | `index.js` takes uploads and answers the app. `adapters/` has one file for each service |
| `shared/` | The rules. `campaign.js` knows which step a campaign is on, `trends.js` which trends fit, `reactions.js` when a video worked, `creators.js` who gets picked. `pages.js` puts together the data of each page |
| `src/` | The app (React). `New`, `Trends`, `Videos`, `Results` and `Creators` are the steps. `Home` is Today and the campaign page. `search.js` is the creator search animation, ported from `mockup/campaign.html` |
| `test/` | `npm test` checks the rules, the services, the data of every page and the folder structure. It doesn't open the screens in a browser |
| `tools/` | `art.sh` gets the pictures, `make_media.py` draws the scenes and icons, `make_map.js` makes `shared/map.json` from Natural Earth. To add a country, add it there, in `shared/labels.js` and in `schema/types.json` |

The comments and the results are put together from fixed lists, so the same campaign always gives the same result.

## Built with

React, Vite, d3-geo, Ajv, `@napi-rs/canvas`, Phosphor icons, the Schibsted Grotesk typeface, Natural Earth map shapes and ffmpeg. The code, the drawn scenes and the mock data were made with the help of AI.

## Optional social previews

Trends and Creators can show a small local collection of public posts. From
`synaptic/app`, unpack the private preview bundle with `unzip synaptic-social-reviewed.zip`.
It places `profiles.json`, `social.json`, thumbnails, avatars and short videos in `media/wall/`.
Refresh the page to load it. Keep the bundle outside Git. Only use it on a
trusted network since the app serves files under `media/` without a login.

With no collection, measured trends, example profiles and the original
creator search remain available. In Trends, the posts follow the measured
trends in the same list. Shuffle or “Show other posts” picks a new
sample within the selected market. Formats are editorial groups. With the reviewed bundle,
`shared/curation.js` ties each candidate to one source post, content market
and eligible formats. A campaign needs a matching theme and a winning format.
Only the background directory is shuffled. The animation keeps the first
three matches at most. A content market does not establish audience location.
The demo simulates outreach and replies. Optional post fields `featured` and `idea` mark reviewed
examples and explain the edit to try. The Videos page keeps source posts
separate from simulated campaign videos and their results.

Breakout posts use snapshot thresholds for the demo. TikTok requires at
least 500,000 views and 50,000 likes. Reels require 200,000 likes because
the collection has no Reel view counts. The post list prioritizes these examples.
A single popular post does not establish a growing trend.

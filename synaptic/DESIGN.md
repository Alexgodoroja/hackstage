# Synaptic: design

A phone app, installed to the home screen as a progressive web app. [SPEC.md](SPEC.md) says what the product does. This page says how it should look and behave.

## One campaign, six steps

Opening a campaign shows all six steps as one list. Finished steps show their answer and can be opened again. A round arrow at the end of a step means it opens. The current one has an orange ring and the main button. Later ones show only their question. Each step leads straight to the next, with its number at the top.

| Step | Question on screen | The one decision |
| --- | --- | --- |
| Intake | What are we promoting? | A song, an event, a product or another brand, and where |
| Test | Which trends should we test? | Up to four trends |
| Evaluation | What did people think? | None, unless nothing worked: then other trends |
| Ready | What did we learn? | Go on to creators |
| Proposals | Who should post it? | Who to ask |
| Campaign | How did the campaign do? | Still open, and the screen says so |

## Where things are

| Place | What it holds |
| --- | --- |
| **Today** | The active brands: campaigns that need a decision, with the next step written on each. The app always opens here, the first time with the examples |
| **Trends** | The trends we measured on TikTok, and posts from the private bundle, in one list |
| **Create**, in the middle | A new campaign |
| **Fans** | Every comment on every test, by campaign, country and feeling |
| **Creators** | Who you asked, and the creator database |
| **Logo, top right** | Account, countries, connections, notifications, how it works, about this demo, dark mode |

The tabs follow the order of the flow. Back always goes one level up, to the campaign and then to Today.

## Colour

From the Synaptic colour system, December 2026. Every colour has one job.

| Name | Value | Job |
| --- | --- | --- |
| Warm Bone | `#F5F3EE` | The page. Text in dark mode |
| Pure White | `#FFFFFF` | Cards |
| Soft Border | `#DDDCD5` | Borders, dividers, "neutral" |
| Deep Ink | `#142522` | Text, the main button, the logo. The page in dark mode |
| Petrol | `#233832` | Secondary text. Cards in dark mode. "Happy" and "done" |
| Muted Sage | `#A0B1A9` | Maps, charts and small details. Secondary text in dark mode |
| Signal Orange | `#F26841` | A spark, and nothing more |

- Orange marks the arrow on the next step, the plus, the logo, the current step, something that failed, and the one result that stands out. It never fills a button. The guide allows up to 4% of a screen, and we stay well under that.
- On a light page, orange and sage are never used for text.
- Any other shade is one of the seven made see-through.
- Light is the default. Dark mode is a switch in the menu, for focused analysis.
- Feelings differ in shape too: filled faces for happy and mixed, outlines for the rest, and a striped bar for unhappy.

## Glass

The fields, buttons, tab bar, menu and sheets follow SwiftUI's Liquid Glass. Apple's own version only runs in native apps, so this one is drawn with CSS.

- One recipe for all of it: see-through fill, light along the edge, soft shadow. Anything that floats also blurs what is behind it.
- Buttons and chips are capsules. The main button is ink glass, the others are clear.
- A form is one group with a row for each field: a small label, then the value. Countries open in a sheet with ticks.
- The page behind it is one plain colour, with no gradients.
- The tab bar floats. The selected tab has a bubble that slides to the next one.
- People who ask their phone for less transparency get solid surfaces.

## Creator search

It plays between Ready and Proposals, and comes from `mockup/campaign.html` with the same steps.

1. The list flicks past and stops twice. Four creators are picked each time and drop into the dock.
2. Twelve clips fill a wall. Each is read in turn, with one line saying why it is kept or skipped.
3. The three best play, with their numbers, and fold into the clip to make.

The eight creators are the real picks for that campaign, and the same eight are on the next screen. It plays once. The arrows at the top right jump to the end, and "Watch the search again" brings it back. With reduced motion, it opens on the finished picture.

Creators look the same everywhere: a round picture, the account name, what they do and where, and their followers.

## Trends and videos

- The Trends tab shows real trends only. The invented ones show up when a campaign in another country chooses what to test.
- Trends are posters, two in a row. Each shows its name, how many people like it, and one status: good match, growing, at the top or fading.
- Tapping a poster chooses it. The small "i" opens the details.
- "Choose 3 for me" is there for anyone who doesn't want to pick.
- Making a video shows real progress, one at a time. If it fails, the screen says why and offers to try again.

## Adding a song

- One screen for both ways in. The search is at the top, because most songs are already out. "Upload an unreleased song" stays at the bottom, also while searching.
- Before anyone types, the list shows the newest song of each artist.
- Results come while typing, best match first. Accents don't matter: "strazi" finds "străzi".
- A chosen song brings its own name, artist and cover, so only the countries are left to check.
- The Spotify mark is the only thing in another brand's colour.

## Campaign badges

Each type of campaign has one badge: an icon, the word, and its own fill.

- On Today it sits at the top right of the card, in line with the name, so it never makes the card taller.
- When creating a campaign, the four types are tiles, two by two. Each tile is its badge made large.
- After choosing, the badge stays above the title.

| Type | Icon | Fill |
| --- | --- | --- |
| Song | Notes | Deep Ink |
| Event | Confetti | Muted Sage |
| Product | Box | Soft Border |
| Brand, for anything else | Star | None, only an outline |

In dark mode Song turns to Warm Bone, so it stays the strongest of the four.

## Map

- It draws only the countries in use, and zooms until they fill the space. One country means one shape. Europe only.
- Tapping a country, its label or its button filters everything below it. Tapping again shows all.

## Comments

- Each one shows who said it: a coloured initial, the name, the platform and the country.
- One of four mood icons, always with its word: happy, mixed, neutral, unhappy. Tapping a mood shows only those comments.
- A comment in another language has its English translation under it.
- Tapping a comment shows how we read it, with "This was read wrong" to correct it.

## Rules

- One decision per screen, and one main button.
- Plain words. No scores, points, streaks or rankings.
- Results say "It worked" or "It didn't work", with the three checks behind it.
- Numbers on one screen always add up.
- Pictures bring the colour. The rest stays dark and quiet.
- Colour never carries meaning alone. Every state has a word next to it.
- Anything that would take days in real life has a button to skip ahead, labelled as part of the demo.

## The logo

An orange wave through three dots, inside a ring that is open at both sides: a signal passing from one cell to the next. It turns into a cross when the menu is open.

## What is real in the mock

| Real, checked 12 December 2026 | Works, but simply | Invented |
| --- | --- | --- |
| The four example campaigns: "Beach, Please!", NIBIRU, "Morenito" by INNA and "Teambuilding 2", with their dates and pictures | Finding the strongest part of a song: loudness only | Every comment, result and creator, and the trends outside the UK and Bulgaria |
| The three clips the creator search keeps, and their TikTok numbers | Making videos: drawn scenes, cut with ffmpeg | The other nine clips' numbers, and every reason |
| The trends in the UK and Bulgaria: what people film, how it is doing, and how people feel about it. Days left, how well it fits a brand and the words are our judgement | Picking creators: simple rules | |

Nobody behind the examples took part. The clips in the creator search are public TikToks that show real people. We haven't asked for permission to use those clips or the campaign pictures yet. The Romanian, Spanish and Italian comments need a native speaker's check.

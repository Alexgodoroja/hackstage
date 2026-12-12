# Synaptic: architecture

How the app is put together, and how to connect a real service. [SPEC.md](SPEC.md) says what it does, and [DESIGN.md](DESIGN.md) how it looks.

## Five layers

```mermaid
flowchart LR
    M[(mock/*.json)] --> A
    R[(real service)] -.-> A
    A[Adapters] -->|checked against schema/services.json| C[Catalog]
    C --> P[Pages]
    P -->|shape in schema/pages.json| S[Screens]
```

| Layer | Folder | Job |
| --- | --- | --- |
| **Mock data** | `mock/` | Every invented number, name and comment, as JSON. Trends with `measured` are real: it says when, where and how many posts we counted |
| **Adapters** | `server/adapters/` | Ask one service each, a mock or a real one |
| **Catalog** | `shared/catalog.js` | Keeps what the services sent, for the rules to use |
| **Pages** | `shared/pages.js` | One function for each page. It returns plain data, ready to show |
| **Screens** | `src/` | Show that data. They don't know where it comes from |

A screen never reads mock data and never calls a service. It asks `shared/pages.js` for its page, and calls `src/actions.js` when someone presses a button.

## Connect a real service

| Service | What it does | Mock file |
| --- | --- | --- |
| `songs` | The Spotify search | `songs.mock.js` |
| `trends` | The trend database | `trends.mock.js` |
| `creators` | The creator database, sending proposals, reading answers | `creators.mock.js` |
| `tests` | Posts videos on test accounts, returns the comments | `tests.mock.js` |
| `clips` | Reads the creators' clips and says what to make | `clips.mock.js` |
| `campaigns` | The example campaigns | `campaigns.mock.js` |
| `armatune` | Songs, pictures and finished videos | `armatune.mock.js` |

To replace the trend mock:

1. Write `server/adapters/trends.live.js`. It exports one function that returns an object with `list()`, like `trends.mock.js`.
2. Return what `schema/services.json` describes under `trends.list`. If the service uses other names, translate them in this file.
3. Start with `TRENDS=live npm start`.

Each service switches on its own, so one can be real while the others are mocks. No screen changes. The "invented data" notes disappear by themselves, and the buttons that skip ahead become "Check for results" and "Check for answers".

The server checks every answer. If a field is missing or has an unexpected value, the log names it, for example `trends.list.0.state must be equal to one of the allowed values`, and the person sees a message with "Try again".

Keys for real services belong in environment variables on the server. Nothing in `src/` or `shared/` is secret, because the browser downloads it.

## Schemas

They are JSON Schema, draft 2020-12, in `schema/`.

| File | Describes |
| --- | --- |
| `types.json` | The shared words: country, brand, mood, comment, campaign, round and so on |
| `services.json` | For each service: what goes in and what has to come out |
| `pages.json` | For each page: its address, what can be chosen on it, and the data it shows |
| `device.json` | What is kept on the phone |

The tests run every page for campaigns in every state, and fail when a page returns a field that isn't in the schema or leaves one out.

## Folders

This structure is locked. `npm test` fails when a file is somewhere else, or when a layer uses one it shouldn't. To change it on purpose, change `test/unit/structure.test.js` and this table together.

| Folder | Only holds | May use |
| --- | --- | --- |
| `mock/` | JSON | Nothing |
| `schema/` | The four schemas | Nothing |
| `server/index.js` | Uploads, files and the questions the app can ask | The adapters |
| `server/adapters/` | `<service>.mock.js` and `<service>.live.js`, and the code that connects them | Mocks: `mock/` and `shared/`. Real ones: `shared/` |
| `shared/` | The rules and the pages, without screens | `shared/` |
| `src/` | Screens (`Name.jsx`), and `data`, `actions`, `state` and `search` | Screens: `pages`, `words`, `labels` and the map from `shared/` |
| `public/` | Icons, the manifest and the service worker | |
| `media/footage/` | The drawn scenes | |
| `test/unit/` | Tests | Everything |
| `tools/` | Scripts that prepare pictures, sound and the map | |

## Spotify

A real search needs one file, `songs.live.js`, that calls Spotify's search and returns `songs.search` from `schema/services.json`. The app's key stays on the server.

Spotify gives names, artists, covers and dates, not the sound. Making videos from a released song needs its file from somewhere else. Until then these songs play the stand-in track.

## ArmaTune

ArmaTune will make and publish the videos. We use it only as a service, through its API. These capabilities come from its public site, checked on 12 December 2026:

| Synaptic needs | ArmaTune service | Notes |
| --- | --- | --- |
| The strongest part of a song | Audio analysis, chorus detection in Bulk Clipping | We can choose a different part |
| Videos from footage | Bulk Clipping, Video Repurposing | Clip range, framing and audio can be set |
| Words on the video | Lyric Videos | 9:16 and 16:9. Lyrics need a review first |
| Videos from a picture | Image Repurposing | Resizes artwork for each platform |
| Titles and captions | Metadata and Captions | |
| Posting on time | Social Scheduling, Auto-Publishing | YouTube, TikTok, Instagram and Facebook Pages |

It doesn't generate AI music videos, so making new scenes for a trend needs another service.

No public API documentation was found. Confirm these first:

1. How do we sign in, and what are the rate and credit limits?
2. Can the API set the clip range and the part of the song?
3. Does it tell us when a job is finished, or do we ask?
4. Can TikTok's consent step be completed outside its dashboard?
5. Does it return results such as views and comments?

**For the hackathon:** get the organisers' written approval to use ArmaTune, and list it with the other AI tools and libraries.

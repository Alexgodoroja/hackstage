# Ideas

## AI Trend Manager

An app that reads what is going viral right now and uses it in two different ways, depending on who is asking.

| | Social content creators | Artists |
| --- | --- | --- |
| **Goal** | Join a trend | Start a trend |
| **Question** | "What should I post today?" | "What can this song start?" |
| **Role of current trends** | The target to match | A map of what is taken, what is fading and what is missing |
| **Output** | Content that fits a live trend | A new, repeatable format built around the song, with a launch plan |
| **Success** | Views while the trend is alive | Other people copying the format with the artist's song |

### 1. Creators: match existing trends

The creator adds their niche, style and, if they have one, a song or clip. The app finds the live trends that fit best and generates draft content for them.

- An 80s-vibe song is matched with GTA 6 content: a neon night drive in an open-world game look.
- A goofy song is matched with a viral funny meme, remade with the song's funniest line as the punchline.

### 2. Artists: pioneer new trends

A song that joins someone else's trend is meaningless for the artist: the trend gets the attention, not the song. The app never tells an artist to join a trend. It helps them create one that only makes sense with their song.

The artist adds a new release or a song from their catalog. The app finds the moment in the song people could act on, looks for a gap in what is trending, and designs a format others can copy.

- An 80s-vibe song does not become another GTA 6 clip. It starts its own format: on the drop, an ordinary moment in your day cuts to its 1980s movie version.
- A goofy song does not borrow a meme. Its funniest line becomes the meme: a setup anyone can film, with the lyric as the punchline.

Architecture: [ai-trend-manager/ARCHITECTURE.md](ai-trend-manager/ARCHITECTURE.md)

## AI Sentiment Analysis

What do fans want to do next, and what gets in their way? The app reads conversations around a festival or a release and shows the team which requests and obstacles keep coming up in each market.

| | Beach, Please! | Global Records |
| --- | --- | --- |
| **Goal** | Understand why interested fans hesitate to book | Decide what to test after a release |
| **Question** | "What's holding people back?" | "What are listeners asking for?" |
| **Signal** | A fan names a condition for buying | Fans independently ask for the same version or collaboration |
| **Output** | A barrier, the conversations behind it and a next step for the team | A request, the markets it comes from and a small test for the artist |
| **Success** | Fewer unresolved questions after the team acts | Fans take part in the test and return to the song |

### 1. Beach, Please!: find the barrier

The team picks an announcement and compares markets. Two fans ask about the same shuttle, but only one says it affects their purchase.

- "We won't book until we know how to get back after the last set." Operations checks late transport and marketing updates the travel guide.
- "We have our passes. Is the shuttle included?" Fan support answers a ticket holder.

### 2. Global Records: find the next move

The team picks a song and sees what listeners want to hear next.

- "Love this chorus" tells the artist what worked. "Can we get the chorus in Spanish?" suggests something to try.
- If the request keeps coming up across independent threads, the artist can test a short Spanish performance before recording a full version.

Architecture: [ai-sentiment-analysis/ARCHITECTURE.md](ai-sentiment-analysis/ARCHITECTURE.md)

## AI Creator Campaigns

A brand picks a campaign and its target countries. The app checks how people respond to local creators and drafts a post for each selected partner.

| | Creator selection | Content production |
| --- | --- | --- |
| **Question** | Who fits this campaign in this country today? | What should that creator post? |
| **Output** | A shortlist with evidence, conflicts and gaps | A local mockup, script, caption and link |
| **Success** | A reviewer can explain the choice | The creator can film the idea and the brand can measure the response |

An artist's explicit clip might suit a late-night festival. An all-ages sponsor could ask for a different cut. Keep the decision tied to the brief and date.

For Beach, Please!, try a road-trip playlist in Bulgaria, a beat challenge in Hungary and a street quiz in the UK.

[Architecture](ai-creator-campaigns/ARCHITECTURE.md) · [Beach, Please! creator drafts](ai-creator-campaigns/BEACH-PLEASE.md)

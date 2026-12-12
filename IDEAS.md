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

An app that reads what international fans say about a festival and helps the team decide what to do next. Beach, Please! is the first use case.

| | Marketing and artist teams | Ticketing and fan support |
| --- | --- | --- |
| **Goal** | Understand the reaction to an announcement | Find what stops interested fans from buying |
| **Question** | "What changed in each market, and why?" | "What do fans need to know before they book?" |
| **Signal** | A change in how people talk about the lineup, price or experience | A recurring question or an explicit reason for waiting |
| **Output** | A market brief with examples and a suggested response | A prioritized issue with evidence, an owner and a next step |
| **Success** | The team can explain a change and check the original conversations | Fewer fans raise the same unresolved issue after the team acts |

### 1. Marketing: understand the reaction

The team picks an artist announcement and compares the conversation before and after it in two markets. The app shows what fans are reacting to and where the evidence is thin.

- Fans in Spain praise the new artist but complain about a clash with another set. The team checks the timetable before deciding how to respond.
- A viral joke about the ticket price gets reposted hundreds of times. The team sees how far it spread and how many independent conversations raised the same concern.

### 2. Ticketing: find the barrier

A fan can love the lineup and still hesitate to buy. The app keeps those signals separate.

- "I'd fly from Manchester for this lineup, but how do I get to the festival if I land at midnight?" The fan likes the lineup. The transfer is an open question. The team checks late arrivals and updates the travel guide.
- "We already have passes. Is the shuttle included?" Same topic, different job. This goes to fan support rather than the list of reasons people might delay buying.

These are illustrative examples. The first comparison is the UK and Spain.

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

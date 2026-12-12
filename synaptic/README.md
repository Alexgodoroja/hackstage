# Synaptic

Synaptic tests a campaign with AI-made videos before a real creator is asked to post. You bring a song or a brand. It finds which current trends suit it, checks how people react, and proposes the winners to creators who fit.

| Step | What happens |
| --- | --- |
| **1. Intake** | Tap **+** and create a campaign for a song or a brand: a festival, a product, anything you want to promote. |
| **2. Test** | Filter current trends by country and pick a few. AI makes a video for each one through the Day4 platform. |
| **3. Evaluation** | The videos go out in bulk on test accounts we provide, and sentiment analysis reads the response. Good results move on. Weak ones go back to step 2 with other trends. |
| **4. Ready** | The brand analysis is complete and the content is ready for the campaign. |
| **5. Proposals** | For each winning video, find creators who fit and send them the proposal. |
| **6. Campaign evaluation** | To be defined. |

It relies on two databases: current trends with their sentiment, built here in [`trends/`](trends), and creators, which already exists.

## Trends

A trend is a hashtag or sound on TikTok that at least three independent creators in a country picked up in the last four weeks. Hashtags and sounds that travel together count as one trend. The service covers the UK and Bulgaria, and is plain Go with no dependencies.

```sh
cd trends
go run . serve -db data      # answer on localhost:8090 from the database in this repo
curl 'localhost:8090/trends?country=BG&status=hyped'
```

[`trends/data/`](trends/data) is our database as of 12 December 2026, and it gives the same trends as the original. It has no handles or captions: creators are numbers, and captions keep only the hashtags that at least three creators use. Post IDs stay, so the example links still open on TikTok. That copy can't collect. To follow trends from today on, build your own:

```sh
go run . discover            # find creators to follow, once (about an hour)
go run . collect             # take one set of readings (about 20 minutes per country)
go run . serve -every 6h     # answer, and keep collecting
go run . share -to copy      # write a copy without names
```

The app doesn't read this service yet. Its trends come from [`app/mock/trends.json`](app/mock/trends.json), where we grouped hashtags into things people film. Those with `measured` were counted in this database.

TikTok's public totals are worldwide, so they can't show what is hot in Bulgaria. Instead we follow a panel of public creators, each placed by the country TikTok records on their posts, and count what they pick up. Each trend carries its daily use, views, likes, comments and shares this week and last week, comment mood, worldwide size, and one label:

| Label | Meaning |
| --- | --- |
| **Hyped** | At least a quarter more creators post it than last week |
| **Flat** | Used, with no clear change |
| **Declining** | At least a fifth fewer creators post it than last week |
| **Stale** | It had its moment, and one creator at most posted it this week |

Growth compares the same creators in both weeks, and a busy account counts once, so neither can fake it. `sure: false` means too few creators posted it to rule out luck, so treat the label as a hint. `broad: true` marks standing topics such as #funny, so you can leave them out.

**Know the limits.** The panel is a sample of about 500 to 600 active creators per country, so small trends can be missed and most labels start out unsure. They firm up as collections add up. This week's posts have had less time to gather views than last week's. Mood comes from a word and emoji list in English and Bulgarian, and misses sarcasm and many complaints. Comments are scored and thrown away, never stored. The pages are public, but TikTok's terms restrict automated collection: get permission or a licensed source before using this commercially.

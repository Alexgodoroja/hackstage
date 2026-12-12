# AI Trend Manager: basic architecture

One trend engine feeds two separate products. **Match** helps creators join existing trends. **Pioneer** helps artists start new ones.

```mermaid
flowchart TD
    S[Trend sources] --> C[Trend collector]
    C --> P[Trend profiler]
    P --> DB[(Trend database)]

    DB --> M1
    DB --> P2

    subgraph Match[Match: for creators]
        M0[Creator profile, optional song or clip] --> M1[Trend matcher]
        M1 --> M2[Content ideas]
    end

    subgraph Pioneer[Pioneer: for artists]
        P0[Song] --> P1[Song profiler: ownable moments]
        P1 --> P2[Gap finder]
        P2 --> P3[Format designer]
        P3 --> P4[Originality check]
        P4 -->|too close to a live trend| P3
        P4 -->|original| P5[Launch plan]
    end

    M2 --> G[Content generator]
    P5 --> G
    G --> O[Draft clips + captions]
    P5 --> T[Adoption tracker]
```

## Scope

| | Match (creators) | Pioneer (artists) |
| --- | --- | --- |
| **In scope** | Ranking live trends, content ideas, draft clips | New format concepts, originality check, example clips, launch plan, adoption tracking |
| **Out of scope** | Inventing new trends | Recommending that an artist join an existing trend |

Out of scope for both, for now: auto-posting, paid promotion and music distribution.

## Shared trend engine

| Component | What it does |
| --- | --- |
| **Trend collector** | Pulls posts, hashtags and formats with view counts over time from TikTok, YouTube, Instagram, Reddit, X and Google Trends. Runs every few hours. Each source has its own adapter, so it can be replaced alone. |
| **Trend profiler** | Groups near-duplicates into one trend, then records its profile, momentum and status: emerging, rising, peaking or fading. |
| **Content generator** | Turns a chosen idea into vertical video or images, synced to the audio. |

Trends, songs and creators share one set of profile fields, so they can be compared:

```json
{
  "mood": ["nostalgic", "confident"],
  "era": "1980s",
  "energy": 0.7,
  "humor": 0.1,
  "themes": ["night drive", "city", "escape"],
  "visual_style": ["neon", "synthwave"]
}
```

Each trend also records its **mechanic**: what people actually do in it, such as a transformation on the drop, a lip-sync or a challenge. Pioneer depends on this field, because a new trend needs a mechanic that is not already in use.

## Match: for creators

1. **Shortlist:** use embedding similarity to find about 20 live trends near the creator's profile and any song or clip they added.
2. **Score:** `score = fit × momentum × time left`
   - **Fit:** an LLM compares the profiles and explains its rating.
   - **Momentum:** how fast the trend is growing, not how big it is.
   - **Time left:** whether the trend will probably still be alive when the content is posted.
3. **Filter:** drop trends that are unsafe for the creator or carry a high rights risk.
4. **Generate:** offer 3 to 5 ideas, then draft the one the creator picks.

## Pioneer: for artists

1. **Find the ownable moments:** pick out the parts of the song people could act on, such as a drop, a pause, a quotable line or a key change.
2. **Find the gap:** compare the song with the trend database. Look for moods and mechanics that are missing, and for fading trends that leave an audience behind.
3. **Design the format:** propose 3 to 5 new formats. Each has a name, a one-line rule, the song moment that triggers it, and an example clip.
4. **Check originality:** compare each format with live trends. If it is too close to one, send it back for redesign.
5. **Score:** `score = originality × ease of copying × need for the song`
   - **Originality:** how far it is from every live trend.
   - **Ease of copying:** whether someone can film it with a phone in a few minutes.
   - **Need for the song:** whether the format stops working with different audio. If it still works, the trend will not help the artist.
6. **Plan the launch:** the artist's first posts, what kinds of creators to seed it with, and the order and timing.
7. **Track adoption:** count posts by other people that use the format and the song. Recommend whether to push, adjust or drop it.

## Data model

| Table | Holds |
| --- | --- |
| `users` | Type (creator or artist), name, topics to avoid |
| `creator_profiles` | Niche, style, profile, embedding |
| `songs` | Owner, audio location, release date, profile, ownable moments, embedding |
| `trends` | Name, mechanic, profile, embedding, momentum, status |
| `trend_snapshots` | Trend, time, views, post count |
| `matches` | Creator, optional song, trend, score, reason |
| `formats` | Song, rule, trigger moment, originality score, status |
| `launches` | Format, plan, start date |
| `adoption_snapshots` | Launch, time, posts by others, views |
| `contents` | Match or format, file location, status |

## Suggested stack

| Part | Choice |
| --- | --- |
| Web app | Next.js |
| Workers | Python, for trend collection and audio analysis |
| Database | Postgres with pgvector |
| Job queue | Redis |
| File storage | S3-compatible bucket |
| Audio analysis | librosa or Essentia, plus Whisper for lyrics |
| Profiling, scoring and ideas | Multimodal LLM |
| Video and images | Hosted generation API behind an adapter, so models can be swapped |

## First version

1. **Trend engine:** collect from two sources and profile the trends, including their mechanics.
2. **Match:** enter a creator profile, see the top five live trends with reasons, and generate one draft clip.
3. **Pioneer:** upload a song, see three original formats with their scores, and generate one example clip.

Launch plans and adoption tracking come next.

## Risks

- **Starting a trend is never guaranteed:** Pioneer should offer several cheap formats to test, and not promise virality.
- **Originality is only as good as coverage:** a format can look new because the collector missed it. Show the closest existing trends so the artist can judge.
- **Platform access:** some platforms restrict scraping in their terms. Prefer official APIs or licensed data providers where they exist.
- **Copyright and likeness:** use a trend's style and format, not its footage, logos, characters or real people's faces. For GTA 6, that means an original neon open-world look, not Rockstar's assets.
- **Speed:** trends can fade in days, so Match should go from request to draft in minutes.
- **AI labels:** platforms may require AI-generated content to be disclosed, so exports should carry that label.

## Open questions

- Which two trend sources come first?
- Should creators on Match be offered new artist formats early? That would give Pioneer a way to seed trends, but any paid placement would need to be disclosed.
- Does the app deliver finished clips, or drafts for an editor to finish?

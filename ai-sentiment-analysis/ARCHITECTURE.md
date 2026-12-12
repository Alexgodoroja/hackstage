# AI Sentiment Analysis: basic architecture

One conversation engine serves two teams. **Beach, Please!** looks for barriers to attending. **Global Records** looks for requests worth testing after a release.

```mermaid
flowchart TD
    A[Festival or release, markets and dates] --> B[Select relevant sources]
    B --> C[Collect new posts and replies]
    C --> D[Resolve the subject and group copies]
    D --> E[Read each message in context]
    E --> F[(Topics, intent and evidence)]
    F --> G[Group recurring and emerging themes]
    G --> H[Beach, Please! purchase barriers]
    G --> I[Global Records listener requests]
    H --> J[Review examples and assign an action]
    I --> J
    J --> K[Check what changed]
```

## Scope

| | Beach, Please! | Global Records |
| --- | --- | --- |
| **Start with** | A festival edition and a ticket or lineup announcement | An artist, a song and its release date |
| **Look for** | Planning, conditions for buying, reasons for dropping out | Requests for versions, collaborations and live shows |
| **Keep separate** | Questions from existing ticket holders | Praise, jokes and reposts of the same request |

Both teams see aggregate patterns and the original evidence. Individual fan profiles, automated replies and sales predictions are out of scope.

## Shared conversation engine

| Component | What it does |
| --- | --- |
| **Source selection** | Start with official accounts and approved exports. Add independent reviews, fan discussions and comparisons with alternatives. Find publishers through public posts and festival coverage. Record explicit travel origins separately from language. |
| **Collection** | Reuse [AI Trend Manager](../ai-trend-manager/ARCHITECTURE.md) post IDs and links. Fetch permitted replies with their parent messages. Record collection gaps, source permissions and retention limits. |
| **Analysis** | Match the right edition or song. For each topic, extract sentiment, stated intent, any condition and the phrase that supports it. Keep ambiguous readings open for review. |
| **Discovery** | Track known topics and cluster uncategorized messages by meaning across languages. Show examples and counterexamples before a reviewer names a new theme. |

A fan can like the lineup and still delay buying. One illustrative message produces two observations:

```json
{
  "text": "Love the lineup. We're flying from Manchester but won't book until we know how to get back after the last set.",
  "market": "UK",
  "market_basis": "travel origin: Manchester",
  "observations": [
    {"topic": "lineup", "sentiment": "positive", "evidence": "Love the lineup"},
    {"topic": "return transport", "intent": "conditional purchase", "evidence": "won't book until we know how to get back after the last set"}
  ]
}
```

## At scale

1. **Collect incrementally.** Queue jobs by source, event and time window. Save a cursor per job. Retry within source limits and upsert by source and item ID so retries cannot inflate counts.
2. **Limit expensive analysis.** Filter unrelated material first. Group exact copies, keep replies that add an opinion and batch new or changed messages for multilingual analysis. Revisit active threads more often and sample quieter ones for missed topics.
3. **Compare fairly.** Count each thread once per theme. Show matching threads out of all relevant threads, split by source, market and day. Track repost volume separately. Compare equal windows with the same sources and flag missing feeds.
4. **Surface a decision.** Show what changed, supporting and conflicting examples, an owner and a suggested test. A reviewer can send a confirmed opportunity to [AI Creator Campaigns](../ai-creator-campaigns/ARCHITECTURE.md) as a local brief.

## Beach, Please!: from interest to attendance

1. Compare the 24 hours before and after an announcement. Open a market and inspect the most frequent reasons people give for waiting.
2. Check whether fans explicitly tie transport to buying. Route general questions to support and unresolved travel conditions to operations.
3. After the guide changes, check whether the same issue recurs in a comparable window. Track daily ticket totals separately if available.

## Global Records: from requests to a release test

1. Open a song and compare what fans request across official videos and independent posts.
2. Inspect the original replies. A Spanish lyric request can come from any country. Leave the market unknown without separate evidence.
3. Test a short performance. Review new requests and, if available, saves and repeat listening against a comparable release window.

## Data model

| Table | Holds |
| --- | --- |
| `events` | Festival edition or song, aliases, announcement and date |
| `collection_runs` | Source, window, cursor, permissions, coverage and status |
| `messages` | Source ID, thread, parent, time, permitted excerpt, link and duplicate group |
| `observations` | Message, event, language, market and basis, topic, sentiment, intent, condition, evidence and review status |
| `actions` | Theme, linked observations, owner, decision and follow-up window |

## Suggested stack

| Part | Choice |
| --- | --- |
| Web app | Next.js for market comparison and thread review |
| Collection and analysis | Python workers with Redis queues |
| Database | Postgres with pgvector for grouping related requests |
| Language analysis | Multilingual LLM with structured output and supporting excerpts |

## First version

See the [collection pilot](COLLECTION.md) for a runnable YouTube sample, live coverage and thread review.

1. Import two permitted sources for one Beach, Please! announcement and one Global Records release. Start with the UK and Spain where market evidence exists.
2. Show one barrier and one listener request, each traceable to independent threads. If evidence is thin, show the gap.
3. Have bilingual reviewers check unseen examples. Measure missed barriers, false alarms and time to a supported decision against manual review.

## Risks

- **Sampling bias:** report shares of observed threads. Silent fans and ticket buyers may have different views.
- **Language and context:** keep the original wording, parent message and translation together. Flag sarcasm and uncertain attribution.
- **Access:** minimize retained text, hide identifiers and remove deleted material from derived results.

## Open questions

- Which two sources can both teams use, and what coverage do they have in each market?
- How does the festival define international sales and the reported 60% share?
- Which ticketing and listening metrics can the teams share by market and day?

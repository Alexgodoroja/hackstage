# AI Sentiment Analysis: basic architecture

One set of festival conversations supports two decisions. **Reaction** shows how fans respond to an announcement. **Barriers** shows which questions or concerns stand between interest and a purchase.

```mermaid
flowchart TD
    S[Public posts and replies, approved exports] --> C[Conversation collector]
    E[Festival calendar and announcements] --> C
    C --> F[Festival and edition filter]
    F --> D[Group duplicates and keep the original threads]
    D --> P[Profile each opinion or question]
    P --> DB[(Conversation database)]
    DB --> R[Reaction by market and topic]
    DB --> B[Questions and purchase barriers]
    R --> V[Review evidence and coverage]
    B --> V
    V --> A[Assign an action to the team]
    A --> T[Check the next comparable period]
```

## Scope

| | Reaction (marketing) | Barriers (ticketing and support) |
| --- | --- | --- |
| **In scope** | Compare topics, sentiment and audience reactions around an event | Separate buying concerns, practical questions and issues after purchase |
| **Out of scope** | Predicting ticket sales or booking artists from comment volume | Predicting who will buy, contacting individual fans or issuing refunds |

Out of scope for both, for now: automatic replies, private messages, a live feed from every social network and sales attribution.

## Shared conversation analysis

| Component | What it does |
| --- | --- |
| **Conversation collector** | Imports permitted posts and replies with their dates, source links and parent messages. Records the collection window and any gaps. |
| **Festival and edition filter** | Uses the event name, aliases, artists, dates and thread context to separate Beach, Please! from unrelated mentions and earlier editions. |
| **Duplicate grouping** | Groups copies of the same post. Keeps new replies and quotes that add an opinion. Tracks amplification separately. |
| **Market assignment** | Records the market the fan is talking about and the evidence for it. A departure city can identify a travel market. Language alone cannot establish residence. Ambiguous cases stay unknown. |
| **Conversation profiler** | Reads the original language and parent message. Splits a comment into topics, identifies the attitude toward each one and records any explicit buying intent or obstacle. Flags uncertain readings for review. |

The [AI Trend Manager](../ai-trend-manager/ARCHITECTURE.md) collector can supply post IDs, timestamps and source links where available. This app also needs the actual text and reply context. A view count or search spike alone carries no sentiment.

The UK and Spain HypeAuditor Discovery exports can help find relevant creators. They contain account-level information. We still need recent festival conversations. A creator's market does not determine the market of every reply.

One illustrative comment can produce several observations:

```json
{
  "text": "Love the lineup. We're flying from Manchester, but we won't buy until we know there's a way back after the last set.",
  "language": "en",
  "market": "UK",
  "market_basis": "travel origin: Manchester",
  "purchase_stage": "considering",
  "observations": [
    {
      "topic": "lineup",
      "sentiment": "positive",
      "evidence": "Love the lineup"
    },
    {
      "topic": "return transport",
      "sentiment": "unclear",
      "purchase_barrier": true,
      "evidence": "we won't buy until we know there's a way back after the last set"
    }
  ]
}
```

## Reaction: for marketing

1. **Pick the event:** choose a festival edition and a dated announcement. Start with the 24 hours before and after it.
2. **Compare like with like:** use the same sources and market rules in both windows. Show missing coverage and unknown markets separately.
3. **Measure each topic:** count each distinct message once per topic. Show positive, negative, mixed, neutral and unclear counts. A message can discuss several topics.
4. **Explain the change:** show the counts behind each share, the source mix and examples that support or challenge the reading. With too little evidence, show the examples and skip the ranking.
5. **Decide:** open the original threads and choose whether to respond, investigate or wait. A change after an announcement does not prove the announcement caused it.

## Barriers: for ticketing and support

1. **Separate the stages:** distinguish considering, already bought, decided against buying and unknown. Keep a practical question separate from an explicit reason for delaying a purchase.
2. **Group the issues:** for example, last-mile transport, accommodation, total trip cost, payment or ticket availability. Keep praise for the artist separate from frustration with the trip.
3. **Prioritize:** show how many independent threads mention each barrier, how many explicitly link it to buying and whether a deadline is approaching. One large thread should be visible as one thread.
4. **Assign:** give the team the original evidence, a suggested owner and one action. For a late shuttle, operations confirms the schedule before marketing publishes a guide.
5. **Check again:** compare threads raising the same issue against all relevant threads in a similar window. Report both counts. If conversation volume collapses, the issue may still be unresolved.

## Data model

| Table | Holds |
| --- | --- |
| `festival_events` | Festival, edition, announcement, time and official link |
| `collection_runs` | Source, query, window, coverage and import status |
| `messages` | Source ID, thread, parent, timestamp, permitted excerpt, link and duplicate group |
| `observations` | Message, event, language, market, market evidence, topic, sentiment, purchase stage, barrier, supporting phrase, review status |
| `actions` | Issue, linked observations, owner, decision, due date and follow-up window |

## Suggested stack

| Part | Choice |
| --- | --- |
| Web app | Next.js, with a market comparison and a thread reader |
| Workers | Python for imports, language detection and duplicate grouping |
| Database | Postgres with pgvector for finding similar comments |
| Job queue | Redis, shared with AI Trend Manager if both run together |
| Analysis | Multilingual LLM with structured output and supporting excerpts |

## First version

1. **Import:** pick one Beach, Please! announcement. Load a permitted sample of English and Spanish conversations with timestamps, parent messages and source links. Show how many can actually be assigned to each market.
2. **Reaction:** compare the two windows. Open one comment that praises the lineup and raises a separate travel concern.
3. **Barriers:** trace one recurring issue to its threads and assign a next step. Show why a similar question from a ticket holder is handled differently.
4. **Validate:** have bilingual reviewers label a held-out sample. Report agreement by language and topic, missed barriers, false alarms and unsupported market assignments. Compare the time to find a supported issue with manual review.

If only example data is available, label the demo as illustrative and leave market conclusions open. Ticket sales data can come later as a separate comparison by market and day.

## Risks

- **Sampling bias:** a loud fan community can dominate the sample. Show the sources and never present comment shares as shares of ticket buyers.
- **Sarcasm and slang:** keep the original wording and thread available for review. Leave uncertain readings unresolved.
- **Geography:** distinguish travel origin, residence and ticket billing country. Only compare markets defined on the same basis.
- **Privacy and access:** use permitted sources, minimize retained text, hide identifiers in the demo and exclude contact details from discovery exports.

## Open questions

- Which announcement has enough accessible conversations in both markets? Can the team provide approved comment exports?
- What does the reported 60% international figure measure: tickets, orders, buyers or revenue? For which edition, period and country definition?
- Which team owns each type of issue, and what can they change before the next ticket release?
- Can the festival share daily ticket totals by market, without personal data, to compare with the conversations?

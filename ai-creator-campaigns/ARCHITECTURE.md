# AI Creator Campaigns

A brand enters a brief and chooses its markets. For each country, the team can see which creators suit this campaign today, why people respond to them and what each creator could post. The deliverable is an editable local post with a preview, script, caption and ticket or product link.

[See the Beach, Please! example for Bulgaria, Hungary and the UK](BEACH-PLEASE.md)

```mermaid
flowchart TD
    A["Country directory and aliases"] --> C["Resolve identities and remove duplicates"]
    B["Permitted posts, replies and mentions"] --> C
    C --> D["Separate reactions by target and topic"]
    D --> E[("Dated evidence by person and market")]
    F["Reviewed events and survey results"] --> E
    G["Brand, objective and approved facts"] --> H["One brief per country"]
    E --> I["Check fit and evidence for this brief"]
    H --> I
    I -->|Missing evidence| J["Request data or flag a conflict"]
    I -->|Plausible fit| K["Reviewer chooses creator and angle"]
    K --> L["Draft local script, caption and storyboard"]
    L --> M["Render preview and check claims and rights"]
    M --> N{"Local, creator and brand approval"}
    N -->|Revise| L
    N -->|Approved| O["Export post and tracked link"]
    O --> P["Measure response by variant"]
```

## Scope

| | Creator selection | Content production |
| --- | --- | --- |
| **Question** | Who can credibly deliver this message in this market right now? | What could they actually film and post? |
| **Inputs** | Brand, campaign, country, audience evidence, recent reactions and reviewed events | Selected creator, permitted format references, approved claims, local language and cleared assets |
| **Output** | A shortlist with reasons, counterevidence, gaps and a review date | An editable preview or approved asset, local copy, shot list, disclosure and call to action |
| **Success** | A reviewer can reproduce the recommendation as of a date | The creator can use the draft and the team can measure the campaign goal |

The first version stops at export. Creators keep control of posting. Do not generate a person's likeness, voice, attendance claim or testimonial without approval.

## Evidence by country, person and date

1. **Build the directory.** Seed public professional profiles from permitted discovery feeds, event rosters and creator submissions. Verify stage names, official accounts and market ties. Manually resolve collisions. Report how many known profiles have current data in each category.
2. **Check rights before collection.** Record allowed purposes, retention, display and deletion for every source. Discovery access alone does not permit person-level analysis. Keep the creator's market, post language and supported audience geography separate. Unknown geography stays unknown.
3. **Read the conversation.** Use the original post, parent reply and local language. “I love her, but this ad is painful” is positive toward the creator and negative toward the ad. The brand is unmentioned. Keep mixed, neutral and unclear readings distinct. Review low-confidence slang or sarcasm.
4. **Build three views.** Show reactions to a specific post, discussion about the person on their own channels and independent mentions. Count each eligible message once per target. Collapse copies, flag coordinated bursts and show dependence on the largest thread. Keep factual event reviews separate from audience hostility.
5. **Compare time periods.** Start with 7 days versus the preceding 28 within each source. Show counts, shares, uncertainty, missing feeds and the date of the last update. For a historical view require both event time and first-seen time to be within the cutoff. Use representative surveys with awareness and “don't know” responses for national estimates. Comments alone describe the observed discussion.

Reuse the [AI Sentiment Analysis](../ai-sentiment-analysis/ARCHITECTURE.md) thread and topic logic where permissions allow. A recurring festival question can inspire a post. It gives no evidence about the creator's reputation. The [AI Trend Manager](../ai-trend-manager/ARCHITECTURE.md) can supply formats and rendering tools.

## How a brand chooses

The brand profile holds its values, tone, product category, audience and exclusions. Each campaign adds its markets, objective, budget, deliverable, dates, evidence requirements and creative boundaries. Review changes per market and version the brief.

- **Check constraints first.** A verified competing deal or incompatible asset goes to a reviewer. An unresolved allegation is not a verified event. Missing critical data produces “insufficient evidence”. A concept can still be explored if clearly labeled.
- **Compare eligible creators.** For a festival, try 40% verified audience overlap, 35% creative fit and 25% response to previous sponsorships. Rate each dimension from 0 to 4 using linked evidence and calculate the weighted mean. Show the components, dissenting evidence, reach and cost separately. These are pilot weights, not a probability of success.
- **Decide for this brief.** An artist's uncensored clip could lead a late-night festival campaign. An all-ages sponsor might require a clean edit. Reassess the edit and record who approved it. Never turn one campaign's decision into a permanent blacklist.

## From shortlist to post

For each market, select a creator, a real audience question or creative hypothesis, and a format supported by their work. Generate two hooks. A local editor chooses one and the system drafts a timed script, caption, on-screen text, disclosure and link. Bind dates, prices and lineup claims to current approved facts. Render a vertical mockup using licensed assets or stand-ins.

```json
{
  "campaign": "beach-please-2027",
  "market": "HU",
  "locale": "hu-HU",
  "creator_candidate": "Sisi",
  "status": "concept_only",
  "format": "15s vertical Reel + Story",
  "hook": "Mi legyen a negyedik hang?",
  "disclosure": "Reklám | Beach, Please!",
  "destination": "https://tickets.beach-please.ro/en",
  "variant": "hu-sound-01",
  "pending": ["audience evidence", "rights", "local review", "creator approval", "brand approval"]
}
```

Bind approvals to the exact version. A copy, footage, disclosure or link change reopens review. On export, assign a tracked link to each market, creator and variant. Compare ticket-page visits per 1,000 Story views and confirmed purchases separately. Feed response to the ad into future creative decisions without treating it as a verdict on the person.

## Data model

| Records | What to keep |
| --- | --- |
| `people`, `accounts`, `markets` | Stable IDs, aliases, category, verified links, local ties and match confidence |
| `source_grants`, `items`, `observations` | Permissions, expiry, thread, timestamps, target, stance, language, geography evidence and model version |
| `snapshots`, `event_reviews`, `survey_waves` | Separate dated source counts, event status, survey methods, uncertainty and evidence references |
| `brands`, `campaign_versions`, `market_briefs` | Client access, goals, rules, asset rights, claim sources and local overrides |
| `assessments`, `decisions` | Brief version, evidence IDs, reasons, gaps, reviewer, expiry and corrections |
| `draft_versions`, `approvals`, `outcomes` | Creator, market, variant, script, asset hash, sign-offs, link and observed results |

## Suggested stack and first version

Start with a Next.js app, Postgres with optional pgvector for candidate retrieval, Redis jobs, Python workers for language analysis and rendering, and S3-compatible private asset storage. Keep brand data isolated by client. Make imports idempotent on source and item ID. Propagate deletions to derived results and revoke affected exports.

1. Pilot Bulgaria, Hungary and the UK with a small reviewed roster, creator-authorized data and one permitted independent feed. Show the coverage gaps.
2. Have two local reviewers label recent replies. Test entity, target and stance accuracy on unseen events. Removing a feed must cause a coverage warning, never a false reputation alert.
3. Produce one editable draft per market. Require local, creator and brand review before publication. Test that changing approved copy blocks final export.

## Access and review

Check each source before enabling it. [YouTube's analytics amendment](https://developers.google.com/youtube/terms/derived-metrics-policy) describes eligible sentiment and pre-campaign uses. [TikTok Research Tools](https://developers.tiktok.com/products/research-api/) require non-commercial research. Exclude [X](https://docs.x.com/developer-terms/restricted-use-cases) and [Reddit](https://support.reddithelp.com/hc/en-us/articles/26410290525844-Public-Content-Policy) from individual profiling.

Avoid sensitive-trait inference and commenter profiles. Provide a correction path and a human review of consequential decisions. Check applicable privacy, advertising and AI rules in each market before launch.

# Synaptic: product spec, version 1.0

Synaptic promotes a brand with short videos. A song, an event, a product or a team all count as brands. It tests AI-made videos on current trends first, then finds real creators to post the ideas that worked.

[DESIGN.md](DESIGN.md) says how the app looks and behaves. [ARCHITECTURE.md](ARCHITECTURE.md) says how it is built and how to connect a real service.

## The flow

```mermaid
flowchart LR
    I[1. Intake] --> T[2. Test]
    DB1[(Trend database)] --> T
    T --> E{3. Evaluation}
    E -->|nothing worked| T
    E -->|something worked| R[4. Ready]
    R --> S[Creator search]
    DB2[(Creator database)] --> S
    S --> P[5. Proposals]
    P --> C[6. Campaign evaluation]
```

| Step | The team decides | Synaptic does | Finished when |
| --- | --- | --- | --- |
| **1. Intake** | What to promote: a song, an event, a product or another brand. Which countries | Asks for a name, a line about it and a picture. A released song comes from a Spotify search, an unreleased one from its file. Finds the strongest parts of the file | The campaign has a name and at least one country |
| **2. Test** | Which trends to test, from a list filtered by country | Makes one AI video for each chosen trend | The team has checked the videos |
| **3. Evaluation** | Nothing. Anyone can mark a comment as read wrong | Posts all videos on test accounts and reads every comment | At least one video worked. If none did, back to step 2 with other trends |
| **4. Ready** | Whether to go on | Shows what people liked, in which countries, and what to avoid | The team moves on to creators |
| **5. Proposals** | Who to ask, and what the proposal says | Searches the creator database, picks eight, and writes each proposal | At least one creator says yes |
| **6. Campaign evaluation** | To be decided | To be decided | To be decided |

### It needs two databases first

- **Trends.** Each one has a name, what people do, where it is strong, how long it will last, and how people feel about it.
- **Creators.** Each one has a country, a platform, the trends they already film, and how followers react to paid posts.

## Rules for each step

**2. Test**
- Up to four trends in a round. Trends from earlier rounds can't be chosen again in the same campaign.
- Filters today: country, platform, growing or fading, and whether someone has to be on camera. The full list is still open.
- The team can change the words, the picture and the part of the song. Every video says it was made with AI.

**3. Evaluation.** A video works when all three are true. These limits are a first guess, and need real data:

| Check | Limit |
| --- | --- |
| Most people like it | More than half of the comments are happy |
| They want to know more | At least two people ask where to find it |
| It puts few people off | No more than one comment in six complains about ads, AI or an old trend |

Comments marked as read wrong leave every count, and can change the result until the team moves on to creators.

**5. Proposals**
- The search picks eight creators from the campaign's countries. Each one gets the video that worked and suits them best.
- The order is: already films that trend, then how followers take paid posts. Countries take turns, and the three closest are ticked.
- The search also reads twelve of their clips, keeps the three that get shared most, and turns them into one clip to make, in three parts. That goes into the proposal.
- The proposal uses only what the test showed, offers payment, and says the post will be marked as an ad.
- When someone says no, the team can ask someone else.

## Rules that keep it honest

1. Not checked is an answer. Gaps are never filled with a guess.
2. Every result opens the comments behind it.
3. Nothing is posted, and nobody is contacted, until the team presses the button.
4. Nobody's face, voice or name is generated without their consent.
5. Example data is labelled where it appears.

## Data

| Record | Holds |
| --- | --- |
| `campaign` | Kind of brand, name, countries, files, which step it is on |
| `round` | The chosen trends, one video for each, when it was posted |
| `video` | Trend, words, picture, part of the song, label, finished file |
| `comment` | Text, language, display name, platform, country of the test account, feeling, theme, set aside or not |
| `proposal` | Creator, video, text, and waiting, yes or no |
| `trend`, `creator` | The two databases above. The app only reads them |

The exact fields are in [app/schema](app/schema/types.json).

## Decided

- **Songs are treated as brands for now** (12 December 2026). They go through the same steps and are tested on current trends, like everything else.

## Decide before building the real thing

1. **How do we run the test accounts?** Posting in bulk from accounts that hide who is behind them can break platform rules and get the accounts closed. New accounts also have no followers, so they may get too few comments to judge. *Suggestion: accounts openly run by Synaptic, plus small paid tests shown in one country at a time. That also tells us the country for certain.*
2. **Which other trend filters do we need?** Language, age group and music style are the likely ones.
3. **How many comments are enough?** The examples use 12 for each video, which is too few for a real decision.
4. **What does step 6 measure?** For songs, possibly how many other people use the sound. For brands, visits or sales by country.
5. **Who pays creators, and when?** The app only says that they are paid.
6. **Where does the sound of a released song come from?** Spotify gives its name, artist and cover, but not a file we can cut into videos. The label's own files are the likely answer.

## Hackathon version

Hand-in is Sunday 13 December 2026, 10:00 Bucharest time.

| Works now | Example data | Not built |
| --- | --- | --- |
| All steps up to a running campaign, including a second round | The Spotify search, over a saved list of real songs. Trends outside the UK and Bulgaria, creators and their answers | Posting to real accounts |
| Opening on Today with four examples. Adding a song or a picture, and finding the strongest part of the song | Comments and how they are read. The creator search: every account, and all but three of the clips' numbers | Contacting or paying creators |
| Making the videos as real files, and changing them | The pictures in the videos, drawn in code | Video generation with AI, ArmaTune, and step 6 |

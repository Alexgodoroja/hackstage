# Synaptic
<img width="1290" height="476" alt="IMG_1287" src="https://github.com/user-attachments/assets/db22b6e1-2798-46a6-b566-b93bff62b768" />


Synaptic is our app for HACKSTAGE. It tests AI-made videos for a song, an event, a product or another brand on current trends, reads what people say about them in each country, then finds real creators to post the ideas that worked.

**The app is in [`synaptic/`](synaptic/).** The other folders are the experiments that led to it.

[What it does](synaptic/SPEC.md) · [How it looks](synaptic/DESIGN.md) · [How it is built](synaptic/ARCHITECTURE.md) · [Set it up](synaptic/app/README.md)

## Run it

Needs Node 22 and ffmpeg.

    cd synaptic/app
    npm install
    npm start          # http://localhost:4400

This version runs on mock data. Pictures and music are not in the repo, and the [setup guide](synaptic/app/README.md) says how to add them.

## The experiments behind it

Each one explored a part of the problem. Together they became Synaptic's flow.

| Experiment | What it explored | Where it is in Synaptic |
| --- | --- | --- |
| [AI Trend Manager](ai-trend-manager/ARCHITECTURE.md) | Matching a song or a creator with live trends | **Test:** choosing the trends to try |
| [AI Sentiment Analysis](ai-sentiment-analysis/ARCHITECTURE.md) | Reading what fans say about a festival or a release, by country | **Evaluation:** reading the comments and deciding what worked |
| [AI Creator Campaigns](ai-creator-campaigns/ARCHITECTURE.md) | Finding creators who fit a campaign in each country, and drafting their posts | **Proposals:** who to ask, and what to write |
| [Mockup](mockup/campaign.html) | An animation that searches through creators and their clips | **Creator search**, between Ready and Proposals |

[IDEAS.md](IDEAS.md) describes each idea as it was first written. The experiments stay here for reference. New work goes into `synaptic/`.

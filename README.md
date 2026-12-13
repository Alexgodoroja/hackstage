<h1>
  <a href="https://github.com/Alexgodoroja/hackstage/raw/main/presentation/SYNAPTIC.mp4"><img src="presentation/preview.gif" width="100%" alt="Watch the Synaptic presentation" /></a>
  Synaptic
</h1>

<img width="569" height="110" alt="IMG_1287" src="https://github.com/user-attachments/assets/5fa88469-3ed3-4ca2-8f7e-c120aad2b810" />

**USE THE PRODUCT:** https://alternative-class-affected-shape.trycloudflare.com

**WATCH THE PRESENTATION:** [SYNAPTIC.mp4](https://github.com/Alexgodoroja/hackstage/raw/main/presentation/SYNAPTIC.mp4) (2 and a half minutes, downloads 47 MB)

Brands do well on domestic audiences but do not have visibility in international markets. We help them break it wide open. At home, everyone knows their name. Abroad, they're a stranger with a budget and a guess. Synaptic turns local trends into short videos, tests them cheaply and reads every comment. Weak ideas fall early. Strong ones return with proof of who cared, where and why. Then it finds the local creators who already speak to that crowd. The brand that left home a stranger arrives with local voices telling its story. Known at home. Wanted everywhere.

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

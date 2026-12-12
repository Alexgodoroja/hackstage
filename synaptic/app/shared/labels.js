// Plain words for the things the app talks about.

// How a comment feels.
export const MOOD = { good: 'Happy', mixed: 'Mixed', neutral: 'Neutral', bad: 'Unhappy' };
// How a trend is doing, and where it is popular.
export const STATES = { growing: 'Growing', top: 'At the top', fading: 'Fading' };
export const SITES = ['TikTok', 'Instagram', 'YouTube'];
// Europe only. [name, after "from", language we write posts in]
export const COUNTRY = {
  UK: ['United Kingdom', 'the UK', 'en'], ES: ['Spain', 'Spain', 'es'], RO: ['Romania', 'Romania', 'ro'], IT: ['Italy', 'Italy', 'it'], BG: ['Bulgaria', 'Bulgaria', 'bg'], HU: ['Hungary', 'Hungary', 'hu'],
  FR: ['France', 'France', 'en'], DE: ['Germany', 'Germany', 'en'], IE: ['Ireland', 'Ireland', 'en'], NL: ['Netherlands', 'the Netherlands', 'en'], PL: ['Poland', 'Poland', 'en'], MD: ['Moldova', 'Moldova', 'ro'],
  PT: ['Portugal', 'Portugal', 'en'], AT: ['Austria', 'Austria', 'en'], CZ: ['Czechia', 'Czechia', 'en'], RS: ['Serbia', 'Serbia', 'en'], GR: ['Greece', 'Greece', 'en'],
};
export const CHOOSE = ['RO', 'UK', 'ES', 'IT', 'DE', 'FR', 'BG', 'HU', 'PL', 'MD', 'GR', 'RS', 'AT', 'CZ', 'PT', 'NL', 'IE'];

// Every campaign follows the same six steps.
export const STEPS = [
  { id: 'intake', name: 'Intake', ask: 'What are we promoting?' },
  { id: 'test', name: 'Test', ask: 'Which trends should we test?' },
  { id: 'evaluation', name: 'Evaluation', ask: 'What did people think?' },
  { id: 'ready', name: 'Ready', ask: 'What did we learn?' },
  { id: 'proposals', name: 'Proposals', ask: 'Who should post it?' },
  { id: 'campaign', name: 'Campaign', ask: 'How did the campaign do?' },
];
// The types of campaign, as the badge says them. "other" is for anything that isn't one of the first three.
export const BRANDS = { song: 'Song', festival: 'Festival', product: 'Product', other: 'Brand' };

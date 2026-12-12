// One adapter for each service. They all start as a mock, which answers from mock/*.json.
// To connect a real one, write for example trends.live.js with the same functions as trends.mock.js
// and start with TRENDS=live. The others stay as they are, and no screen has to change.
// schema/services.json says what each function gets and what it has to return.
import { existsSync } from 'node:fs';
import { SERVICES, wrongWith } from './contract.js';

const checked = (name, adapter) => Object.fromEntries(Object.entries(adapter).map(([method, run]) => [method, async (...args) => {
  const answer = await run(...args), wrong = wrongWith(name, method, answer); if (!wrong) return answer;
  console.error(`The ${name} service sent something unexpected: ${wrong}`); throw Object.assign(new Error('One of our services sent something we could not read. Please try again later.'), { status: 502 });
}]));

// folders: where uploads and finished videos go. Returns every service, and `sources`, which says which are live.
export async function connect(folders, env = process.env) {
  const sources = Object.fromEntries(Object.keys(SERVICES).map((name) => [name, env[name.toUpperCase()] || 'mock'])), services = { sources };
  for (const [name, from] of Object.entries(sources)) {
    const file = new URL(`./${name}.${from}.js`, import.meta.url);
    if (!['mock', 'live'].includes(from) || !existsSync(file)) throw new Error(`${name.toUpperCase()}=${from} needs server/adapters/${name}.${from}.js`);
    const adapter = (await import(file)).default(folders), missing = SERVICES[name].find((method) => typeof adapter[method] !== 'function');
    if (missing) throw new Error(`server/adapters/${name}.${from}.js has no ${missing}()`); services[name] = checked(name, adapter);
  }
  return services;
}

import { readFileSync } from 'node:fs';

// Reads one file of mock data. Only the mock adapters use it.
export const mock = (name) => JSON.parse(readFileSync(new URL(`../../mock/${name}.json`, import.meta.url), 'utf8'));

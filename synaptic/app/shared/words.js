// Small helpers that turn data into text.
import { COUNTRY } from './labels.js';

export const num = (n) => n.toLocaleString('en-US');
export const plural = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
export const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
export const country = (id) => COUNTRY[id]?.[0] ?? id;
export const inCountry = (id) => COUNTRY[id][1];

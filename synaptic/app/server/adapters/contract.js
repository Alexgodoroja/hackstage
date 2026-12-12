// Checks what a service sends back against schema/services.json, mock or live. A real service that
// sends something else fails here with a clear message, and not on a screen.
import Ajv from 'ajv/dist/2020.js';
import { readFileSync } from 'node:fs';

const ajv = new Ajv({ strict: false }), read = (name) => JSON.parse(readFileSync(new URL(`../../schema/${name}.json`, import.meta.url), 'utf8'));
const all = Object.entries(read('services').$defs).filter(([name]) => name.includes('.')); ajv.addSchema([read('types'), read('services')]);
// service > the functions it has to have
export const SERVICES = {};
for (const [name] of all) { const [service, method] = name.split('.'); (SERVICES[service] ??= []).push(method); }

// What is wrong with an answer, or null.
export function wrongWith(service, method, answer) {
  const check = ajv.getSchema(`services.json#/$defs/${service}.${method}/properties/out`); if (!check || check(answer)) return null; // an action has nothing to check
  const [{ instancePath: at, message, params }] = check.errors; return `${service}.${method}${at.replaceAll('/', '.')} ${message}${params?.allowedValues ? `: ${params.allowedValues.join(', ')}` : ''}`;
}

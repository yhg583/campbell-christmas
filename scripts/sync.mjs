// Copies sign-ups from the ntfy topic (which forgets after 12 hours) into
// data/state.json (which is permanent, with full history in git).
// Run by .github/workflows/sync.yml every 10 minutes; safe to run any time.
import { readFile, writeFile } from 'node:fs/promises';
import { parseEvent, applyEvent, loadState, parseNdjson } from '../reducer.js';

const root = new URL('../', import.meta.url);
const config = JSON.parse(await readFile(new URL('config.json', root), 'utf8'));
const file = new URL('data/state.json', root);
const before = await readFile(file, 'utf8').catch(() => '{"v":1,"items":{}}');
const state = loadState(JSON.parse(before));

const res = await fetch(`https://ntfy.sh/${config.topic}/json?poll=1&since=all`);
if (!res.ok) { console.error(`ntfy answered ${res.status}; state left as is`); process.exit(1); }
let applied = 0;
for (const msg of parseNdjson(await res.text())) if (applyEvent(state, parseEvent(msg))) applied++;

const sorted = Object.fromEntries(Object.entries(state.items).sort(([a], [b]) => a.localeCompare(b)));
const after = JSON.stringify({ v: 1, items: sorted }, null, 1) + '\n';
if (after !== before) { await writeFile(file, after); console.log(`updated: ${applied} new event(s)`); }
else console.log('no change');

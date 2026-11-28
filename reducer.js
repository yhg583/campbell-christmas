// Shared by the page (browser) and scripts/sync.mjs (GitHub Action).
// Every sign-up is an event on an ntfy topic. Events are applied by id,
// newest wins, so applying the same event twice (or out of order) is harmless.

export const LIMITS = { name: 40, dish: 60, note: 80, people: 20, amount: 2000 };

function clean(s, max) {
  if (typeof s !== 'string') return '';
  return s.replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g, ' ')
          .replace(/\s+/g, ' ').trim().slice(0, max);
}

// Turn one raw ntfy message ({id, time, message}) into a validated event, or null.
export function parseEvent(msg) {
  if (!msg || msg.event !== 'message' || typeof msg.message !== 'string') return null;
  if (typeof msg.time !== 'number' || typeof msg.id !== 'string') return null;
  let d;
  try { d = JSON.parse(msg.message); } catch { return null; }
  if (!d || d.v !== 1 || typeof d.id !== 'string' || !/^[a-z0-9]{8,24}$/.test(d.id)) return null;
  const at = Number.isInteger(d.at) && d.at > 0 ? d.at : 0; // sender's clock (ms), tie-break inside one second
  const base = { id: d.id, t: msg.time, at, mid: msg.id };
  const c = Number.isInteger(d.c) && d.c > 0 ? d.c : at; // when first added (kept through edits)
  if (d.k === 'del') return { ...base, k: 'del' };
  const name = clean(d.name, LIMITS.name);
  if (!name) return null;
  if (d.k === 'dish') {
    const dish = clean(d.dish, LIMITS.dish);
    if (!dish) return null;
    const cat = typeof d.cat === 'string' && /^[a-z]{2,12}$/.test(d.cat) ? d.cat : 'other';
    const n = Number.isInteger(d.n) && d.n >= 1 && d.n <= LIMITS.people ? d.n : 1;
    return { ...base, c, k: 'dish', name, dish, cat, n, note: clean(d.note, LIMITS.note) };
  }
  if (d.k === 'chip') {
    const amt = Number(d.amt);
    if (!Number.isInteger(amt) || amt < 1 || amt > LIMITS.amount) return null;
    return { ...base, c, k: 'chip', name, amt };
  }
  return null;
}

// Is event a newer than stored b? ntfy times are whole seconds, so inside one
// second a delete wins, then the sender's clock, then the message id.
function newer(a, b) {
  if (!b) return true;
  if (a.t !== b.t) return a.t > b.t;
  const ad = a.k === 'del', bd = !!b.del;
  if (ad !== bd) return ad;
  if ((a.at || 0) !== (b.at || 0)) return (a.at || 0) > (b.at || 0);
  return a.mid > b.mid;
}

// Apply one validated event to state in place. Returns true if anything changed.
export function applyEvent(state, ev) {
  if (!ev) return false;
  const cur = state.items[ev.id];
  if (!newer(ev, cur)) return false;
  if (ev.k === 'del') {
    state.items[ev.id] = { del: true, t: ev.t, at: ev.at, mid: ev.mid };
    return true;
  }
  if (cur && !cur.del && cur.k !== ev.k) return false; // an id never changes kind
  const { id, ...rest } = ev;
  state.items[id] = rest;
  return true;
}

export function emptyState() { return { v: 1, items: {} }; }

// Check a snapshot loaded from data/state.json; anything odd is dropped.
export function loadState(raw) {
  const s = emptyState();
  if (!raw || typeof raw.items !== 'object' || raw.items === null) return s;
  for (const [id, it] of Object.entries(raw.items)) {
    if (!/^[a-z0-9]{8,24}$/.test(id) || !it || typeof it.t !== 'number' || typeof it.mid !== 'string') continue;
    if (it.del) { s.items[id] = { del: true, t: it.t, at: Number.isInteger(it.at) ? it.at : 0, mid: it.mid }; continue; }
    const ev = parseEvent({ event: 'message', id: it.mid, time: it.t,
      message: JSON.stringify({ v: 1, id, at: it.at, c: it.c, k: it.k, name: it.name, dish: it.dish, cat: it.cat, n: it.n, note: it.note, amt: it.amt }) });
    if (ev) applyEvent(s, ev);
  }
  return s;
}

export function parseNdjson(text) {
  const out = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try { out.push(JSON.parse(line)); } catch { /* skip */ }
  }
  return out;
}

// Same text means same dish: "Mashed Potatoes!" == "mashed potatoes".
export function normDish(s) {
  return clean(s, 200).toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\b(the|a|an|some|homemade|my|of)\b/g, '')
    .replace(/s\b/g, '').replace(/\s+/g, ' ').trim();
}

// Venmo link that opens the app on a phone with the amount and note filled in.
export function venmoLink(handle, amount, note) {
  const h = String(handle || '').replace(/^@/, '').trim();
  if (!/^[A-Za-z0-9_-]{5,30}$/.test(h)) return '';
  const q = new URLSearchParams({ txn: 'pay', note: note || '' });
  if (Number.isInteger(amount) && amount > 0) q.set('amount', String(amount));
  return `https://venmo.com/${encodeURIComponent(h)}?${q}`;
}

export function isPlaceholderHandle(h) { return !h || /your-venmo-handle/i.test(h); }

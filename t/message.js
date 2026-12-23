// Reads and writes the links the app sends: #1/<base64url(deflate(json))>, as in TasteCode.swift.
// scripts/site/check.mjs holds the two against each other. Links come from anyone, so sizes are
// capped, every field is bounded, and the page only ever shows them as text.

import { cuisines } from '../art.js';

const VERSION = 1, MAX_TEXT = 65_536, MAX_JSON = 524_288;
const names = { t: 'card', h: 'challenge', b: 'table', l: 'list', w: 'poll', p: 'plate' };

const text = (value, limit = 80) => (typeof value === 'string' ? value.trim().slice(0, limit) : '');
const number = (value, low, high, other = low) => (Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : other);
const array = (value, limit) => (Array.isArray(value) ? value.slice(0, limit) : []);
const stars = (value) => (Number.isFinite(value) ? number(Math.round(value * 2) / 2, 0.5, 5) : null);
const date = (value) => number(value, 0, 4e9, 0);

/** The same letters the app takes for equal: no case, no accents, no dotless i. */
export const fold = (value) => value.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ı/g, 'i');
export const keyOf = ({ name, city }) => `${fold(name)}|${fold(city)}`;

function place(raw) {
  const [y, x] = [raw?.y, raw?.x];
  const hasPin = Math.abs(y) <= 90 && Math.abs(x) <= 180;
  return { name: text(raw?.n), city: text(raw?.c, 60), cuisine: Object.hasOwn(cuisines, raw?.k ?? '') ? raw.k : 'other', pin: hasPin ? [y, x] : null };
}

const readers = {
  plate: (raw) => ({
    from: text(raw.n, 40), place: place(raw.p), date: date(raw.d), rating: stars(raw.r) ?? 3, finish: number(raw.f, 0, 3), note: text(raw.t, 600),
    dishes: array(raw.i, 5).map((dish) => ({ name: text(dish?.n), rating: stars(dish?.r) })).filter((dish) => dish.name),
  }),
  poll: (raw) => {
    const choices = array(raw.p, 4).map(place);
    return {
      raw, from: text(raw.n, 40), day: date(raw.d), choices,
      votes: array(raw.v, 50).map((vote) => ({ name: text(vote?.n, 40), choice: vote?.v })).filter((vote) => vote.name && choices[vote.choice]),
    };
  },
  list: (raw) => {
    const tastes = Object(raw.f?.r);
    return {
      from: text(raw.f?.n, 40), title: text(raw.n), isInvitation: Boolean(raw.o),
      places: array(raw.e, 500).filter((entry) => !entry?.g).map((entry) => place(entry?.p)).filter((one) => one.name).map((one) => {
        const taste = Object.hasOwn(tastes, keyOf(one)) ? tastes[keyOf(one)] : null;
        return { ...one, rating: stars(taste?.r), finish: number(taste?.f, 0, 3) };
      }),
    };
  },
  card: (raw) => ({
    from: text(raw.n, 40), plates: number(raw.p, 0, 99_999), cities: number(raw.c, 0, 9_999),
    places: array(raw.f, 36).map((one) => ({ ...place(one), rating: stars(one?.r), finish: 2 })).filter((one) => one.name),
  }),
  table: (raw) => ({ from: text(raw.n, 40), place: place(raw.p), date: date(raw.d) }),
  challenge: (raw) => ({ from: text(raw.n, 40) }),
};
const isWhole = {
  plate: (it) => it.place.name, table: (it) => it.place.name, list: (it) => it.title,
  poll: (it) => it.choices.length > 1 && it.choices.every((one) => one.name), card: () => true, challenge: () => true,
};

async function through(stream, bytes, limit) {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader(), parts = [];
  for (let size = 0; ;) {
    const { done, value } = await reader.read();
    if (done) return new Uint8Array(await new Blob(parts).arrayBuffer());
    // A tiny link must not grow without end.
    if ((size += value.length) > limit) { reader.cancel(); throw new Error('damaged'); }
    parts.push(value);
  }
}

/** What a link says. Throws an Error called notOurs, tooNew or damaged. */
export async function read(hash) {
  const match = /^#?(\d+)\/([\w-]+)$/.exec(hash);
  if (!match || hash.length > MAX_TEXT) throw new Error('notOurs');
  if (Number(match[1]) > VERSION) throw new Error('tooNew');
  try {
    const packed = Uint8Array.from(atob(match[2].replace(/-/g, '+').replace(/_/g, '/')), (letter) => letter.charCodeAt(0));
    const envelope = JSON.parse(new TextDecoder().decode(await through(new DecompressionStream('deflate-raw'), packed, MAX_JSON)));
    const key = Object.keys(names).find((one) => envelope[one] && typeof envelope[one] === 'object'), kind = names[key];
    const message = { kind, ...readers[kind](envelope[key]) };
    if (!message.from || !isWhole[kind](message)) throw new Error('damaged');
    return message;
  } catch { throw new Error('damaged'); }
}

/** The poll with one more plate on it, as a new link. Voting again moves the plate. */
export async function vote(poll, { choice, voter, name, now = Date.now() }) {
  const votes = array(poll.raw.v, 50).filter((one) => String(one?.i).toUpperCase() !== voter.toUpperCase());
  const w = { ...poll.raw, v: [...votes, { i: voter, n: name.trim().slice(0, 40), v: choice, t: Math.floor(now / 1000) }] };
  const packed = await through(new CompressionStream('deflate-raw'), new TextEncoder().encode(JSON.stringify({ w })), MAX_JSON);
  return `#${VERSION}/${btoa(Array.from(packed, (byte) => String.fromCharCode(byte)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}

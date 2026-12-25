// Reads the links the app sends: #2/<base64url(deflate(json))>, as in TasteCode.swift.
// scripts/site/check.mjs holds the two against each other. Links come from anyone, so sizes are
// capped, every field is bounded, and the page only ever shows them as text.

import { bands, cuisines, drawings, layouts, lobeChoices, ornaments, shapes } from '../art.js';
import { fold } from '../plate.js';

const VERSION = 2, MAX_TEXT = 65_536, MAX_JSON = 524_288;
const names = { t: 'card', h: 'challenge', b: 'table', l: 'list', w: 'poll', p: 'plate', s: 'hamper', k: 'ticket' };

const text = (value, limit = 80) => (typeof value === 'string' ? value.trim().slice(0, limit) : '');
const number = (value, low, high, other = low) => (Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : other);
const array = (value, limit) => (Array.isArray(value) ? value.slice(0, limit) : []);
const stars = (value) => (Number.isFinite(value) ? number(Math.round(value * 2) / 2, 0.5, 5) : null);
const date = (value) => number(value, 0, 4e9, 0);

export const keyOf = ({ name, city }) => `${fold(name)}|${fold(city)}`;

function place(raw) {
  const [y, x] = [raw?.y, raw?.x];
  const hasPin = Math.abs(y) <= 90 && Math.abs(x) <= 180;
  // Kitchens the app learned later travel in a field of their own.
  const cuisine = [raw?.j, raw?.k].find((one) => typeof one === 'string' && Object.hasOwn(cuisines, one)) ?? 'other';
  return { name: text(raw?.n), city: text(raw?.c, 60), cuisine, pin: hasPin ? [y, x] : null };
}

const oneOf = (value, choices, other = null) => (choices.includes(value) ? value : other);
const color = (value, other) => `#${(Number.isInteger(value) && value >= 0 && value <= 0xffffffff ? value & 0xffffff : other).toString(16).padStart(6, '0')}`;

/** A drawing made with a finger: for each line a byte for ink and width, one for how many points, then the points. */
function sketch(value) {
  let bytes;
  try { bytes = Uint8Array.from(atob(value), (letter) => letter.charCodeAt(0)); } catch { return null; }
  const lines = [];
  for (let at = 0, room = 900; at + 1 < bytes.length;) {
    const [head, count] = [bytes[at], bytes[at + 1]], ink = ['cobalt', 'tint', 'bare'][head >> 4], end = at + 2 + count * 2;
    if (!ink || end > bytes.length) break;
    if (count && count <= room) {
      lines.push({ ink, width: [0.045, 0.09, 0.16, 0.28][Math.min(head & 15, 3)], points: Array.from({ length: count }, (_, i) => [bytes[at + 2 + i * 2] / 127.5 - 1, bytes[at + 3 + i * 2] / 127.5 - 1]) });
      room -= count;
    }
    at = end;
  }
  return lines;
}

/** A plate somebody designed, as in PlateLook.swift. Whatever is odd about it becomes plain. */
const look = (raw) => (raw && typeof raw === 'object' ? {
  shape: oneOf(raw.s, shapes, 'scalloped'), lobes: oneOf(raw.q, lobeChoices, 12), layout: oneOf(raw.l, layouts, 'classic'),
  material: oneOf(raw.m, ['porcelain', 'stoneware', 'crackle', 'enamel', 'copper'], 'porcelain'),
  rim: color(raw.r, 0xf1e4cc), well: color(raw.w, 0xffffff), brush: color(raw.b, 0x2746a6), accent: color(raw.a, 0xc8932b),
  ornament: oneOf(raw.o, Object.keys(ornaments)), band: oneOf(raw.e, Object.keys(bands), 'line'),
  motif: oneOf(raw.d, Object.keys(drawings.classic)), drawings: oneOf(raw.k, Object.keys(drawings), 'classic'), sketch: typeof raw.x === 'string' ? sketch(raw.x) : null,
} : null);

/** One visit of somebody who sent a whole restaurant. */
const evening = (raw) => ({
  date: date(raw?.date), rating: stars(raw?.rating) ?? 3, note: text(raw?.note, 4_000), look: look(raw?.look),
  dishes: array(raw?.dishes, 12).map((dish) => ({ name: text(dish?.name), rating: stars(dish?.rating) })).filter((dish) => dish.name),
});

const readers = {
  plate: (raw) => ({
    from: text(raw.n, 40), place: place(raw.p), date: date(raw.d), rating: stars(raw.r) ?? 3, finish: number(raw.f, 0, 3), look: look(raw.l), note: text(raw.t, 600),
    dishes: array(raw.i, 5).map((dish) => ({ name: text(dish?.n), rating: stars(dish?.r) })).filter((dish) => dish.name),
  }),
  poll: (raw) => {
    const choices = array(raw.p, 4).map(place);
    return {
      from: text(raw.n, 40), day: date(raw.d), choices,
      votes: array(raw.v, 50).map((vote) => ({ name: text(vote?.n, 40), choice: vote?.v })).filter((vote) => vote.name && choices[vote.choice]),
    };
  },
  list: (raw) => {
    const tastes = Object(raw.f?.r);
    return {
      from: text(raw.f?.n, 40), title: text(raw.n), isInvitation: Boolean(raw.o),
      places: array(raw.e, 500).filter((entry) => !entry?.g).map((entry) => place(entry?.p)).filter((one) => one.name).map((one) => {
        const taste = Object.hasOwn(tastes, keyOf(one)) ? tastes[keyOf(one)] : null;
        return { ...one, rating: stars(taste?.r), finish: number(taste?.f, 0, 3), look: look(taste?.l) };
      }),
    };
  },
  card: (raw) => ({
    from: text(raw.n, 40), hasPlus: raw.e === true, plates: number(raw.p, 0, 99_999), cities: number(raw.c, 0, 9_999),
    places: array(raw.f, 36).map((one) => ({ ...place(one), rating: stars(one?.r), finish: 2, look: look(one?.l) })).filter((one) => one.name),
  }),
  table: (raw) => ({ from: text(raw.n, 40), place: place(raw.p), date: date(raw.d) }),
  challenge: (raw) => ({ from: text(raw.n, 40) }),
  hamper: (raw) => {
    const stops = array(raw.s, 500).map((stop) => {
      const visits = array(stop?.v, 100).map(evening), sum = visits.reduce((all, one) => all + one.rating, 0);
      return { ...place(stop?.p), visits, rating: stars(sum / visits.length), finish: 2, look: visits[0]?.look ?? null };
    }).filter((one) => one.name);
    const lists = array(raw.l, 50).map((list) => readers.list(Object(list))).filter((list) => list.title), seen = new Set();
    const places = [...stops, ...lists.flatMap((list) => list.places)].filter((one) => !seen.has(keyOf(one)) && seen.add(keyOf(one)));
    return { from: text(raw.f?.n, 40), words: text(raw.w, 280), places, lists: lists.map((list) => list.title) };
  },
  ticket: (raw) => ({
    from: text(raw.f?.n, 40), words: text(raw.w, 280), title: text(raw.n), count: number(raw.p, 0, 99_999), visits: number(raw.v, 0, 9_999), photos: number(raw.h, 0, 999),
    lists: number(raw.l, 0, 99), until: date(raw.d), places: array(raw.s, 3).map((one) => ({ ...place(one), rating: null, finish: 0, look: null })).filter((one) => one.name),
  }),
};
const isWhole = {
  plate: (it) => it.place.name, table: (it) => it.place.name, list: (it) => it.title,
  poll: (it) => it.choices.length > 1 && it.choices.every((one) => one.name), card: () => true, challenge: () => true,
  hamper: (it) => it.places.length || it.lists.length, ticket: (it) => it.count || it.lists,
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

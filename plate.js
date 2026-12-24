// The app's plates, in a browser. The painting follows PlatePainter.swift, the shape and the
// weight in the hand follow PlateModel.swift and PlateStage.swift. No libraries.
import { drawings as paintings, ornaments, bands, layouts, lobeChoices, cities, cuisines } from './art.js';

// MARK: Design

export const glazes = {
  rose: { pastel: '#f5c2c8', pigment: '#c75a6c', wash: '#f9dadd' },
  apricot: { pastel: '#facfac', pigment: '#cc7230', wash: '#fce0c8' },
  butter: { pastel: '#f7e39c', pigment: '#c2902a', wash: '#faedbf' },
  pistachio: { pastel: '#cae2b8', pigment: '#63924a', wash: '#ddecd1' },
  celadon: { pastel: '#b8dfd4', pigment: '#348577', wash: '#d2eae3' },
  sky: { pastel: '#bfdaf2', pigment: '#4680b4', wash: '#d8e8f6' },
};
export const finishes = ['biscuit', 'glazed', 'painted', 'gilded'];
export const cobalt = '#2746a6';
const gold = '#d9a441', clay = '#e8d8c6', speck = '#8a6a4c';

/** The sets of Glazes.swift. Best rating first, and the well is the glaze mixed with a tone. */
const palettes = {
  pastel: { glazes: Object.values(glazes).map((one) => one.pastel), pigments: Object.values(glazes).map((one) => one.pigment), brush: cobalt, tone: '#ffffff', depth: 0.5 },
  iznik: {
    glazes: ['#f6dcd5', '#f9e6cd', '#f6efc8', '#ddefd6', '#cdece9', '#d5e5f7'], pigments: ['#c43d2a', '#d67a1e', '#b8921b', '#2a8a55', '#0f929c', '#3576c8'],
    brush: '#18307f', tone: '#ffffff', depth: 0.86,
  },
  earth: {
    glazes: ['#cb8770', '#d6a06b', '#ddbf7c', '#afb386', '#9db0a3', '#a3b1bb'], pigments: ['#8a3320', '#9c4f18', '#93650f', '#4f5c28', '#34605a', '#34526c'],
    brush: '#36201a', tone: '#f9eedc', depth: 0.55,
  },
  night: {
    glazes: ['#74304a', '#80492b', '#6e5b20', '#3e5e3b', '#1e585a', '#263e70'], pigments: ['#f29caa', '#f3b37b', '#f0d172', '#b6da9e', '#8fd8cc', '#9dc6f2'],
    brush: '#f6e9ce', tone: '#120e18', depth: 0.42,
  },
};

export const glazeFor = (rating) =>
  rating >= 5 ? 'rose' : rating >= 4.5 ? 'apricot' : rating >= 4 ? 'butter' : rating >= 3.5 ? 'pistachio' : rating >= 2.5 ? 'celadon' : 'sky';

/** The same letters the app takes for equal: no case, no accents, no dotless i, no wide forms. */
export const fold = (value) => value.trim().replace(/[\uff00-\uffef]+/g, (wide) => wide.normalize('NFKC')).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ı/g, 'i').replace(/ß/g, 'ss');

const wrap = (value) => BigInt.asUintN(64, value);
const hashOf = (key) => new TextEncoder().encode(key).reduce((hash, byte) => wrap((hash ^ BigInt(byte)) * 0x100000001b3n), 0xcbf29ce484222325n);

/** What a restaurant serves on, as in Tableware.swift: the kitchen decides which shapes fit, the name picks. */
function tableware(name, cuisine) {
  const shapes = cuisines[cuisine][2], key = fold(name);
  if (!key) return { shape: shapes[0], layout: 'classic', glazes: 'pastel', drawings: 'classic' };
  let state = hashOf(key);
  const pick = (choices) => {
    state = wrap(state + 0x9e3779b97f4a7c15n);
    let z = wrap((state ^ (state >> 30n)) * 0xbf58476d1ce4e5b9n);
    z = wrap((z ^ (z >> 27n)) * 0x94d049bb133111ebn);
    return choices[Number((z ^ (z >> 31n)) % BigInt(choices.length))];
  };
  // The order of these is part of the recipe.
  return { shape: pick(shapes), layout: pick(layouts), glazes: pick(['pastel', 'iznik', 'earth', 'night', 'pastel', 'iznik']), drawings: pick(Object.keys(paintings)) };
}

/** What a city draws around the edge, as in CityRim.swift. */
function rimOf(city) {
  const key = fold(city), hash = hashOf(key), pick = (choices, shift) => choices[Number((hash >> shift) % BigInt(choices.length))];
  if (!key) return [12, 'dots', 'line'];
  return Object.hasOwn(cities, key) ? cities[key] : [pick(lobeChoices, 40n), pick(Object.keys(ornaments), 16n), pick(Object.keys(bands), 52n)];
}

/** A drawing made with a finger, as strokes. */
const strokesOf = (sketch) => sketch.map(({ ink, width, points: [first, ...rest] }) => {
  if (!rest.length) return [ink, 0, `M${first[0] - width / 2} ${first[1]}a${width / 2} ${width / 2} 0 1 0 ${width} 0a${width / 2} ${width / 2} 0 1 0 ${-width} 0Z`];
  const middles = rest.slice(0, -1).map((a, i) => `Q${a.join(' ')} ${(a[0] + rest[i + 1][0]) / 2} ${(a[1] + rest[i + 1][1]) / 2}`);
  return [ink, width, `M${first.join(' ')}${middles.join('')}L${rest.at(-1).join(' ')}`];
});

/** A plate exactly as the app would make it. `look` is one somebody designed in the studio. */
export function design({ name = '', city = '', cuisine = 'other', rating = 4, finish = 'gilded', look = null }) {
  const glaze = glazeFor(rating);
  if (look) {
    const { shape, lobes, layout, material, rim, well, brush: ink, accent, ornament, band, motif, drawings, sketch } = look;
    return {
      glaze, finish, layout, material, ornament, band, drawings, form: new Form(shape, lobes), coat: finish === 'gilded' ? finish : 'painted',
      paint: { rim, well, brush: ink, pigment: accent }, drawing: sketch ? strokesOf(sketch) : motif ? paintings[drawings][motif] : [],
    };
  }
  const set = tableware(name, cuisine), [lobes, ornament, band] = rimOf(city), place = Object.keys(glazes).indexOf(glaze);
  // Bare clay has no glaze on it yet, whichever set is on the shelf.
  const isBare = finish === 'biscuit', palette = palettes[set.glazes], rim = isBare ? mix(glazes[glaze].pastel, clay, 0.6) : palette.glazes[place];
  return {
    glaze, finish, ...set, ornament, band, form: new Form(set.shape, lobes), coat: finish, material: 'porcelain', drawing: paintings[set.drawings][cuisines[cuisine][0]],
    paint: { rim, well: isBare ? mix(rim, '#ffffff', 0.25) : mix(rim, palette.tone, palette.depth), brush: isBare ? cobalt : palette.brush, pigment: palette.pigments[place] },
  };
}

// MARK: Form

const TAU = Math.PI * 2, SHOULDER = 0.655;

/** 1 at the tip of a lobe, a little less between two. */
export const reach = (angle, lobes) => 1 - (0.03 + 0.42 / lobes) * (1 - Math.abs(Math.cos((lobes * angle) / 2)) ** 0.85);
const easeRim = (radius) => { const t = Math.min(Math.max((radius - 0.62) / 0.38, 0), 1); return t * t * (3 - 2 * t); };

const foot = [[0.58, -0.034], [0.56, -0.052], [0.53, -0.052], [0.51, -0.034], [0.48, -0.026], [0.24, -0.026], [0, -0.026]];
/** Cross-sections from the middle of the front, over the edge, to the middle of the back. */
const profiles = {
  bowl: [
    [[0, 0], [0.28, 0.004], [0.42, 0.022], [0.53, 0.062], [0.62, 0.118], [0.7, 0.18], [0.8, 0.262], [0.89, 0.328], [0.955, 0.366], [0.985, 0.374], [1, 0.362]],
    [[0.992, 0.348], [0.955, 0.334], [0.86, 0.27], [0.74, 0.176], [0.63, 0.086], [0.55, 0.02], [0.5, -0.03], [0.48, -0.052], [0.45, -0.052], [0.43, -0.034], [0.4, -0.026], [0.22, -0.026], [0, -0.026]],
  ],
  coupe: [
    [[0, 0], [0.3, 0.001], [0.5, 0.008], [0.65, 0.026], [0.78, 0.058], [0.88, 0.096], [0.95, 0.13], [0.985, 0.142], [1, 0.134]],
    [[0.99, 0.12], [0.95, 0.104], [0.85, 0.062], [0.72, 0.018], [0.62, -0.012], ...foot],
  ],
  plate: [
    [[0, 0], [0.3, 0], [0.52, 0.002], [0.585, 0.012], [0.625, 0.04], [0.655, 0.066], [0.7, 0.082], [0.8, 0.108], [0.9, 0.136], [0.965, 0.156], [0.99, 0.158], [1, 0.148]],
    [[0.992, 0.136], [0.96, 0.122], [0.85, 0.09], [0.72, 0.054], [0.62, 0.006], ...foot],
  ],
};

/** How far a direction is from the top, whichever way around. */
const sideOf = (angle) => Math.abs(angle - Math.round(angle / TAU) * TAU);
/** Three petals on top of a round cup. */
function tulip(side) {
  const reach = [1, 0.86, 0.8, 0.93, 1, 0.93, 0.85, 0.82, 0.82, 0.83, 0.84, 0.84, 0.84, 0.84, 0.84, 0.84, 0.84];
  const at = (side / Math.PI) * 16, index = Math.min(Math.floor(at), 15), t = at - index, [from, to] = [reach[index], reach[index + 1]];
  const start = index ? (to - reach[index - 1]) / 2 : to - from, end = index === 15 ? to - from : (reach[index + 2] - from) / 2;
  return from + t * (start + t * (3 * (to - from) - 2 * start - end + t * (2 * (from - to) + start + end)));
}

/** Every point of a path somewhere else. */
const moved = (d, to) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => to(Number(x), Number(y)).map((n) => n.toFixed(4)).join(' '));

/** The outline of a plate and everything that follows it, as in PlateForm.swift. */
export class Form {
  constructor(shape, lobes) {
    const fours = Math.floor((lobes + 3) / 4) * 4, twos = Math.floor((lobes + 1) / 2) * 2;
    this.shape = shape;
    this.lobes = {
      oval: fours, square: fours, leaf: fours, tray: fours, quatrefoil: fours, star: Math.floor((lobes + 4) / 5) * 5,
      heart: twos, tulip: twos, cat: twos, triangle: Math.floor((lobes + 2) / 3) * 3,
      octagon: lobes <= 12 ? 8 : lobes <= 16 ? 16 : 24, blossom: lobes <= 10 ? 12 : 16, baroque: lobes <= 12 ? 16 : 24,
    }[shape] ?? lobes;
    this.steps = shape === 'fluted' || shape === 'cat' ? 288 : this.lobes * Math.max(10, Math.floor(104 / this.lobes) * 2);
    /** How much smaller a drawing has to be to fit in the middle. */
    this.room = {
      oval: 0.86, leaf: 0.74, star: 0.74, tray: 0.74, cat: 0.74, square: 0.95, octagon: 0.95, quatrefoil: 0.95, pebble: 0.95, triangle: 0.82, tulip: 0.82, heart: 0.68,
    }[shape] ?? 1;
    this.profile = profiles[shape === 'pebble' ? 'coupe' : shape] ?? profiles.plate;
  }
  /** How far a direction reaches, compared to a circle. The well has this shape too. */
  body(angle) {
    const x = Math.sin(angle), y = Math.abs(Math.cos(angle));
    switch (this.shape) {
      case 'oval': return 0.76 / Math.hypot(0.76 * x, y);
      case 'square': return 0.8123 / (Math.abs(x) ** 5 + y ** 5) ** 0.2;
      case 'octagon': return Math.cos(Math.PI / 8) / Math.cos(angle - (Math.round(angle / (Math.PI / 4)) * Math.PI) / 4);
      case 'leaf': return Math.hypot(0.46 * y, 1) - 0.46 * y;
      case 'tray': return 0.9192 / (Math.abs(x) ** 6 + (y / 0.66) ** 6) ** (1 / 6);
      case 'quatrefoil': {
        const turn = angle - (Math.round(angle / (Math.PI / 2)) * Math.PI) / 2;
        return 0.42 * Math.cos(turn) + Math.sqrt(0.3364 - 0.1764 * Math.sin(turn) ** 2);
      }
      case 'pebble': return (1 + 0.05 * Math.cos(2 * angle - 1.1) + 0.03 * Math.cos(3 * angle + 0.7)) / 1.07603;
      case 'triangle': return 1 - 0.11 * (1 - Math.cos(3 * angle));
      case 'heart': {
        const side = Math.hypot(sideOf(angle), 0.1), [dx, dy] = [Math.sin(side), -Math.cos(side)], along = dx * 0.4291 - dy * 0.3172;
        return side < 1.55 ? along + Math.sqrt(along * along - 0.067214) : 0.589692 / (0.764152 * dx + 0.645036 * dy);
      }
      case 'star': {
        const soft = Math.hypot(angle - (Math.round(angle / (Math.PI / 2.5)) * Math.PI) / 2.5, 0.12);
        return (0.78329 * Math.sin(Math.PI / 5)) / (Math.sin(soft) + 0.7 * Math.sin(Math.PI / 5 - soft));
      }
      case 'tulip': return tulip(sideOf(angle));
      case 'cat': return 0.588 / Math.hypot(0.7 * x, 0.84 * y);
      default: return 1;
    }
  }
  /** What is cut out of the edge. It only shapes the rim, the well keeps its own shape. */
  edge(angle) {
    const wave = Math.abs(Math.sin((this.lobes * angle) / 4));
    switch (this.shape) {
      case 'scalloped': return reach(angle, this.lobes);
      case 'fluted': return 1 - 0.011 * (1 - Math.cos(36 * angle));
      case 'blossom': return 1 - 0.15 * (1 - Math.abs(Math.cos((this.lobes * angle) / 4)) ** 0.6);
      case 'baroque': return 1 - 0.105 * wave ** 0.6 + 0.05 * wave * wave;
      case 'cat': return 1 + 0.3634 * Math.max(0, 1 - (Math.hypot(sideOf(angle) - 0.5672, 0.03) - 0.03) / 0.32);
      default: return 1;
    }
  }
  reach(angle) { return this.body(angle) * this.edge(angle); }
  /** Where a ring of a round plate ends up on this one. */
  turn(radius, angle) { return radius * this.body(angle) * (1 - (1 - this.edge(angle)) * easeRim(radius)); }
  /** The same for paint. Narrow lobes are cut through the pattern, wide ones carry it along. */
  place(radius, angle) { return this.shape === 'blossom' || this.shape === 'baroque' ? this.turn(radius, angle) : radius * this.body(angle); }
  dip(angle, radius) { return (1 - this.edge(angle)) * easeRim(radius) * (this.shape === 'fluted' ? 1.7 : 0.34); }

  outline(radius = 1) { return ring(this.steps, (angle) => radius * this.reach(angle)); }
  ring(radius) { return ring(this.steps, (angle) => this.place(radius, angle)); }
  /** Paint made for a round plate, brought onto this one. */
  bend(d) {
    if (['scalloped', 'round', 'coupe', 'bowl', 'fluted'].includes(this.shape)) return d;
    return moved(d, (x, y) => {
      const radius = Math.hypot(x, y), scale = radius ? this.place(radius, Math.atan2(x, -y)) / radius : 1;
      return [x * scale, y * scale];
    });
  }
}

// MARK: Painting

function mix(a, b, amount) {
  const part = (hex, at) => parseInt(hex.slice(at, at + 2), 16);
  return '#' + [1, 3, 5].map((at) => Math.round(part(a, at) + (part(b, at) - part(a, at)) * amount).toString(16).padStart(2, '0')).join('');
}

function ring(count, radiusAt) {
  const path = new Path2D();
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * TAU, r = radiusAt(angle);
    path.lineTo(Math.sin(angle) * r, -Math.cos(angle) * r);
  }
  path.closePath();
  return path;
}
export const scallop = (lobes, radius = 1) => ring(lobes * 16, (angle) => radius * reach(angle, lobes));

const disc = (radius, x = 0, y = 0) => { const path = new Path2D(); path.arc(x, y, radius, 0, TAU); return path; };
const everything = () => new Path2D('M-1.2-1.2H1.2V1.2H-1.2Z');
const fill = (c, path, color, rule) => { c.fillStyle = color; c.fill(path, rule); };
const line = (c, path, color, width) => { c.strokeStyle = color; c.lineWidth = width; c.stroke(path); };

export function brush(c, strokes, colors) {
  for (const [pigment, width, d] of strokes) {
    const path = new Path2D(d);
    if (width) line(c, path, colors[pigment], width); else fill(c, path, colors[pigment]);
  }
}

/** Bends a pattern around the plate, the way Frieze does in RimArt.swift. */
function runAround({ width, tiles, marks }, lobes, radius, size) {
  const step = TAU / lobes, perLobe = width ? Math.max(1, Math.round((step * radius) / width)) : 1, half = step / perLobe / 2;
  const around = ([pigment, thickness, d], count, start, turn, reach) => [pigment, thickness, Array.from({ length: count }, (_, i) => moved(d, (x, y) => {
    const angle = start + i * turn + x * reach, r = radius - y * size;
    return [Math.sin(angle) * r, -Math.cos(angle) * r];
  })).join('')];
  return [...tiles.map((tile) => around(tile, lobes * perLobe, half, half * 2, half)), ...marks.map(([at, mark]) => around(mark, lobes, at * step, step, size / radius))];
}

const rimStrokes = (ornament, band, lobes) => [
  ...runAround(bands[band], lobes, 0.689, 0.018), ...(ornament ? runAround(ornaments[ornament], lobes, 0.815, Math.min(0.105, ((0.815 * TAU) / lobes) * 0.36)) : []),
];

function leaf(x0, y0, x1, y1, width) {
  const [x, y] = [(x0 + x1) / 2, (y0 + y1) / 2], [dx, dy] = [-(y1 - y0) * width, (x1 - x0) * width], at = (...points) => points.map((n) => n.toFixed(4)).join(' ');
  return `M${at(x0, y0)}Q${at(x + dx, y + dy)} ${at(x1, y1)}Q${at(x - dx, y - dy)} ${at(x0, y0)}Z`;
}

/** The rim and the middle of a painted plate, in the composition of its restaurant. */
function compose(c, { form, layout, ornament, band, drawing }, paint) {
  const count = form.lobes, step = TAU / count, spread = (number, draw) => { for (let i = 0; i < number; i++) draw(i, ((i + 0.5) / number) * TAU); };
  const pattern = (cobalt, tint, bare, scale = 1) => brush(c, rimStrokes(ornament, band, count).map(([pigment, width, d]) => [pigment, width, form.bend(scale === 1 ? d : moved(d, (x, y) => [x * scale, y * scale]))]), { cobalt, tint, bare });
  const ink = {
    reserved: { cobalt: paint.well, tint: mix(paint.rim, paint.pigment, 0.25), bare: paint.brush },
    medallion: { cobalt: paint.brush, tint: paint.well, bare: mix(paint.rim, paint.pigment, 0.3) },
    rings: { cobalt: paint.brush, tint: paint.pigment, bare: paint.rim },
  }[layout] ?? { cobalt: paint.brush, tint: paint.pigment, bare: paint.well };
  const middle = ({ medallion: 0.37, rings: 0.37, wreath: 0.37, checkered: 0.5, scattered: 0.2 }[layout] ?? 0.41) * form.room;
  const draw = (size = 1, x = 0, y = 0) => { c.save(); c.translate(x, y); c.scale(middle * size, middle * size); brush(c, drawing, ink); c.restore(); };
  const leaves = (number, from, to, lean, width, color) => spread(number, (i, angle) => fill(c, new Path2D(form.bend(
    leaf(Math.sin(angle) * from, -Math.cos(angle) * from, Math.sin(angle + lean) * to, -Math.cos(angle + lean) * to, width))), color(i)));
  /** A piece of a ring, up to the edge of the plate. */
  const tile = (from, to, inner, outer) => {
    const path = new Path2D(), angles = [0, 1, 2, 3, 4, 5, 6].map((i) => from + ((to - from) * i) / 6);
    for (const [angle, radius] of [...angles.map((one) => [one, outer]), ...angles.reverse().map((one) => [one, inner])]) {
      const r = form.turn(radius, angle);
      path.lineTo(Math.sin(angle) * r, -Math.cos(angle) * r);
    }
    path.closePath();
    return path;
  };

  if (layout === 'inked') {
    const outside = everything();
    outside.addPath(form.ring(SHOULDER));
    fill(c, outside, paint.brush, 'evenodd');
    pattern(paint.well, mix(paint.rim, paint.pigment, 0.25), paint.brush);
  } else if (layout === 'checkered') {
    // Two rows of tiles along the edge, and the city's pattern a little further in.
    const number = Math.floor((Math.round((TAU * 0.92) / 0.085 / count) * count) / 2) * 2, width = TAU / number;
    for (let i = 0; i < number; i++) { const row = i % 2 ? 0.043 : 0; fill(c, tile(i * width, (i + 1) * width, 0.868 + row, 0.911 + row), paint.brush); }
    pattern(paint.brush, paint.pigment, paint.rim, 0.945);
  } else {
    if (layout === 'reserved') fill(c, form.ring(SHOULDER), paint.brush);
    if (layout === 'panels') {
      for (let i = 0; i < count; i++) fill(c, tile(i * step - step / 4, i * step + step / 4, SHOULDER, 1.15), mix(paint.rim, paint.pigment, 0.42));
      for (let i = 0; i < count * 2; i++) { const angle = ((i + 0.5) * step) / 2; line(c, tile(angle, angle, SHOULDER, 1.15), paint.brush, 0.007); }
    }
    pattern(paint.brush, layout === 'panels' ? paint.well : paint.pigment, paint.rim);
  }
  line(c, form.ring(SHOULDER), layout === 'inked' || layout === 'reserved' ? paint.pigment : paint.brush, 0.016);

  const plate = (radius, color, width) => { fill(c, form.ring(radius), color); line(c, form.ring(radius), paint.brush, width); };
  if (layout === 'medallion') {
    leaves(count * 2, 0.475, 0.585, 0, 0.34, (i) => (i % 2 ? paint.pigment : paint.brush));
    plate(0.475, ink.bare, 0.012);
    draw();
  } else if (layout === 'rings') {
    plate(0.6, paint.pigment, 0.008);
    plate(0.545, paint.well, 0.008);
    plate(0.47, paint.rim, 0.012);
    draw();
  } else if (layout === 'wreath') {
    leaves(28, 0.505, 0.565, 0.17, 0.3, () => paint.brush);
    leaves(28, 0.5, 0.455, 0.17, 0.3, () => paint.pigment);
    draw();
  } else if (layout === 'scattered') {
    draw();
    spread(6, (_, angle) => { const r = form.place(0.43, angle); draw(0.675, Math.sin(angle) * r, -Math.cos(angle) * r); });
  } else {
    if (layout !== 'checkered') line(c, form.ring(0.5), ink.cobalt, 0.006);
    draw();
  }
}

/** Numbers that are the same every time, for speckles and cracks. */
const dice = (seed) => (low = 0, high = 1) => low + ((seed = (seed * 16807) % 2147483647) / 2147483647) * (high - low);

/** What the material leaves on the surface, over the paint and under the gold. */
function finishMaterial(c, { form, material, paint }) {
  const roll = dice(7), spot = () => { const angle = roll(0, TAU), r = Math.sqrt(roll()); return [Math.cos(angle) * r, Math.sin(angle) * r]; };
  c.save();
  if (material === 'stoneware') {
    c.globalAlpha = 0.42;
    for (let i = 0; i < 260; i++) fill(c, disc(roll(0.003, 0.009), ...spot()), '#4a3626');
  } else if (material === 'crackle') {
    c.globalAlpha = 0.3;
    for (let i = 0; i < 110; i++) {
      const crack = new Path2D();
      let [x, y] = spot(), angle = roll(0, TAU);
      crack.moveTo(x, y);
      for (let part = 0; part < 4; part++) {
        const length = roll(0.05, 0.13);
        angle += roll(-0.7, 0.7);
        crack.lineTo((x += Math.cos(angle) * length), (y += Math.sin(angle) * length));
      }
      line(c, crack, '#4a3626', 0.004);
    }
  } else if (material === 'enamel') {
    const edge = everything();
    edge.addPath(form.outline(0.95));
    fill(c, edge, paint.brush, 'evenodd');
  } else if (material === 'copper') {
    for (let i = 0; i < 240; i++) {
      const [x, y] = spot(), size = roll(0.03, 0.055);
      c.globalAlpha = 0.1;
      fill(c, disc(size, x, y), '#000');
      c.globalAlpha = 0.13;
      fill(c, disc(size * 0.8, x - size * 0.2, y - size * 0.25), '#fff');
    }
  }
  c.restore();
}

function gild(c, { finish, form, layout }, color) {
  if (finish !== 'gilded') return;
  const edge = everything();
  edge.addPath(form.outline(0.955));
  fill(c, edge, color, 'evenodd');
  line(c, form.ring(SHOULDER - 0.045), color, 0.022);
  if (!['classic', 'inked', 'panels', 'reserved'].includes(layout)) return;
  for (let i = 0; i < form.lobes; i++) {
    const angle = ((i + 0.5) / form.lobes) * TAU, r = form.place(0.55, angle);
    fill(c, disc(0.016, Math.sin(angle) * r, -Math.cos(angle) * r), color);
  }
}

function paintLayers(c, plate, paint) {
  const { form, coat, drawing } = plate;
  fill(c, everything(), paint.rim);
  fill(c, form.ring(SHOULDER), paint.well);
  if (coat === 'biscuit') {
    const roll = dice(form.lobes);
    for (let i = 0; i < 110; i++) {
      const angle = roll(0, TAU), r = Math.sqrt(roll());
      fill(c, disc(roll(0.004, 0.011), Math.cos(angle) * r, Math.sin(angle) * r), mix(paint.rim, speck, 0.45));
    }
    line(c, form.ring(SHOULDER), mix(paint.rim, speck, 0.25), 0.014);
  } else if (coat === 'glazed') {
    line(c, form.ring(SHOULDER), paint.pigment, 0.014);
    c.save();
    c.scale(0.41 * form.room, 0.41 * form.room);
    brush(c, drawing, { cobalt: paint.rim, tint: mix(paint.rim, paint.well, 0.45), bare: paint.well });
    c.restore();
  } else compose(c, plate, paint);
}

function paint(c, plate) {
  paintLayers(c, plate, plate.paint);
  finishMaterial(c, plate);
  gild(c, plate, gold);
}

/** A square canvas drawn in a box from -1 to 1. */
export function board(pixels, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = pixels;
  const c = canvas.getContext('2d');
  c.translate(pixels / 2, pixels / 2);
  c.scale(pixels / 2, pixels / 2);
  c.lineJoin = c.lineCap = 'round';
  draw(c);
  return canvas;
}

/** Flat tones that say "raised rim" and "shiny" without a gradient. */
function shade(c, { form, coat, material }) {
  const { shape } = form;
  /** The side of a ring that turns away from the light. The deeper, the wider. */
  const crescent = (radius, depth, alpha) => {
    const side = everything();
    side.addPath(form.ring(radius), new DOMMatrix([1, 0, 0, 1, 0.018 * depth, 0.026 * depth]));
    c.save();
    c.clip(form.ring(radius));
    fill(c, side, `rgb(91 107 120 / ${alpha})`, 'evenodd');
    c.restore();
  };
  c.save();
  c.globalCompositeOperation = 'multiply';
  if (shape === 'bowl') { crescent(0.97, 5, 0.2); crescent(SHOULDER, 4, 0.26); } else if (shape === 'coupe' || shape === 'pebble') crescent(0.985, 2.4, 0.24); else crescent(SHOULDER, 1, 0.2);
  if (shape === 'fluted') {
    for (let i = 0; i < 36; i++) {
      const angle = ((i + 0.5) / 36) * TAU, [x, y] = [Math.sin(angle), -Math.cos(angle)];
      line(c, new Path2D(`M${x * 0.72} ${y * 0.72}L${x} ${y}`), 'rgb(91 107 120 / .24)', 0.02);
    }
  }
  c.restore();
  if (coat === 'biscuit' || material === 'stoneware') return;
  for (const [from, to] of [[-2.55, -2.05], [-1.93, -1.86]]) {
    const arc = new Path2D();
    for (let i = 0; i <= 16; i++) { const angle = from + ((to - from) * i) / 16 + Math.PI / 2, r = form.place(0.905, angle); arc.lineTo(Math.sin(angle) * r, -Math.cos(angle) * r); }
    line(c, arc, 'rgb(255 255 255 / .7)', 0.026);
  }
}

/** The flat picture used on shelves. */
export const picture = (plate, pixels) => board(pixels, (c) => {
  c.clip(plate.form.outline(0.985));
  paint(c, plate);
  shade(c, plate);
});

const slab = 'Superclarendon, Rockwell, "Roboto Slab", Georgia, serif';

/** What is written underneath, as in PlatePainter.swift: the whole name on one line, else smaller and on two, else cut short. */
function stampLines(c, [name, ...others]) {
  const fontOf = ({ size, isName }) => `${isName ? 700 : 400} ${size}px ${slab}`;
  const widthOf = (one) => { c.font = fontOf(one); return c.measureText(one.text).width; };
  // A circle has less room the further a line is from its middle.
  const roomFor = ({ y, size }) => 2 * Math.sqrt(Math.max(0, 36 * 36 - (Math.abs(y) + size * 0.4) ** 2));
  const cut = (one) => {
    if (widthOf(one) <= roomFor(one)) return;
    const letters = [...one.text];
    while (letters.length && widthOf(one) > roomFor(one)) { letters.pop(); one.text = `${letters.join('').trimEnd()}…`; }
  };
  const stacked = (parts, size) => {
    const stack = [...parts.map((text) => ({ text, size, isName: true })), ...others.map((text, i) => ({ text, size: [6, 6, 5][i], isName: false }))];
    let height = 0;
    stack.forEach((one, i) => { const own = one.size * (i < parts.length - 1 ? 1.2 : 1.45); one.y = height + own / 2; height += own; });
    for (const one of stack) one.y -= height / 2;
    stack.slice(parts.length).forEach(cut);
    return stack;
  };
  const isWhole = (stack) => stack.every((one) => !one.isName || widthOf(one) <= roomFor(one));
  const widest = (stack) => Math.max(widthOf(stack[0]), widthOf(stack[1]));
  const words = name.split(' ').filter(Boolean), halves = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
  const best = [8.5, 7.5].map((size) => stacked([name], size)).find(isWhole)
    ?? [7.5, 6.5].map((size) => halves.map((parts) => stacked(parts, size)).filter(isWhole).sort((a, b) => widest(a) - widest(b))[0]).find(Boolean)
    ?? halves.map((parts) => stacked(parts, 6.5)).findLast((stack) => widthOf(stack[0]) <= roomFor(stack[0])) ?? stacked([name], 6.5);
  best.forEach(cut);
  return best.map((one) => ({ ...one, font: fontOf(one) }));
}

const underside = ({ form, paint }, stamp) => board(stamp.length ? 1024 : 128, (c) => {
  fill(c, everything(), mix(paint.rim, paint.well, 0.7));
  c.scale(-1, 1); // Seen from below.
  line(c, form.ring(0.4), paint.brush, 0.008);
  if (!stamp.length) return;
  c.scale(0.01 * form.room, 0.01 * form.room);
  c.fillStyle = paint.brush;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const { text, font, y } of stampLines(c, stamp)) { c.font = font; c.fillText(text, 0, y); }
});

export const cloth = (dark, pixels = 2048) => board(pixels, (c) => {
  const stitch = dark ? '#aebeff' : cobalt;
  c.fillStyle = dark ? '#563d2b' : '#fffdf7';
  c.fillRect(-1, -1, 2, 2);
  for (const [radius, width] of [[0.915, 0.014], [0.888, 0.005]]) line(c, scallop(32, radius), stitch, width);
  c.globalAlpha = 0.5;
  for (let i = 0; i < 32; i++) fill(c, disc(0.008, Math.sin((i / 32) * TAU) * 0.955, -Math.cos((i / 32) * TAU) * 0.955), stitch);
});

// MARK: Shape

function plateMesh(form) {
  const columns = form.steps, [front, back] = form.profile, rings = [...front, ...back];
  const count = rings.length * columns, at = new Float32Array(count * 3), normal = new Float32Array(count * 3), uv = new Float32Array(count * 2);
  let v = 0;
  for (const [radius, height] of rings) {
    for (let column = 0; column < columns; column++, v++) {
      const angle = (column / columns) * TAU, r = form.turn(radius, angle);
      at.set([Math.sin(angle) * r, height - form.dip(angle, radius), -Math.cos(angle) * r], v * 3);
      uv.set([0.5 + (Math.sin(angle) * r) / 2, 0.5 + (Math.cos(angle) * r) / 2], v * 2);
    }
  }
  const index = [];
  let frontCount = 0;
  for (let r = 0; r < rings.length - 1; r++) {
    if (r === front.length - 1) frontCount = index.length;
    for (let column = 0; column < columns; column++) {
      const a = r * columns + column, b = r * columns + ((column + 1) % columns), c = a + columns, d = b + columns;
      for (const [i, j, k] of [[a, b, c], [b, d, c]]) {
        const [ux, uy, uz, wx, wy, wz] = [0, 1, 2].map((n) => at[j * 3 + n] - at[i * 3 + n]).concat([0, 1, 2].map((n) => at[k * 3 + n] - at[i * 3 + n]));
        const face = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
        if (face[0] ** 2 + face[1] ** 2 + face[2] ** 2 < 1e-14) continue;
        index.push(i, j, k);
        for (const vertex of [i, j, k]) for (let n = 0; n < 3; n++) normal[vertex * 3 + n] += face[n];
      }
    }
  }
  for (let i = 0; i < count; i++) {
    const n = normal.subarray(i * 3, i * 3 + 3), size = Math.hypot(...n);
    if (i < columns || !size) n.set([0, 1, 0]);
    else if (i >= count - columns) n.set([0, -1, 0]);
    else for (let k = 0; k < 3; k++) n[k] /= size;
  }
  return { at, normal, uv, index, frontCount };
}

/** A flat disc. Scalloped for the cloth. */
function discMesh(count, radiusAt) {
  const at = [0, 0, 0], uv = [0.5, 0.5], index = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * TAU, r = radiusAt(angle), x = Math.sin(angle) * r, y = -Math.cos(angle) * r;
    at.push(x, 0, y);
    uv.push(0.5 + x / 2, 0.5 - y / 2);
    index.push(0, ((i + 1) % count) + 1, i + 1);
  }
  return { at, normal: at.map((_, i) => (i % 3 === 1 ? 1 : 0)), uv, index, frontCount: index.length };
}

// MARK: Matrices, column by column

const multiply = (a, b) => {
  const out = new Float32Array(16);
  for (let c = 0; c < 16; c += 4) for (let r = 0; r < 4; r++) out[c + r] = a[r] * b[c] + a[r + 4] * b[c + 1] + a[r + 8] * b[c + 2] + a[r + 12] * b[c + 3];
  return out;
};
export const chain = (...matrices) => matrices.reduce(multiply);
export const turnY = (a) => { const s = Math.sin(a), c = Math.cos(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
export const turnX = (a) => { const s = Math.sin(a), c = Math.cos(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
export const place = (x, y, z, size = 1) => [size, 0, 0, 0, 0, size, 0, 0, 0, 0, size, 0, x, y, z, 1];

/** Looks from `eye` at `to`. `view` is the vertical angle in degrees. */
export function camera(eye, to, view, aspect) {
  const unit = (v) => { const size = Math.hypot(...v); return v.map((n) => n / size); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const z = unit(eye.map((n, i) => n - to[i])), x = unit(cross([0, 1, 0], z)), y = cross(z, x), f = 1 / Math.tan((view * Math.PI) / 360);
  const look = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
  const near = 0.5, far = 30, matrix = multiply([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0], look);
  /** Where a point of the picture, from -1 to 1, meets the table top. */
  const onTable = (px, py) => {
    const ray = x.map((n, i) => (n * px * aspect + y[i] * py) / f - z[i]), t = -eye[1] / ray[1];
    return [eye[0] + ray[0] * t, eye[2] + ray[2] * t];
  };
  return { eye, matrix, onTable };
}

// MARK: Light

const vertexShader = `#version 300 es
in vec3 at; in vec3 normal; in vec2 uv;
uniform mat4 camera, model;
out vec3 vNormal, vWorld, vLocal; out vec2 vUV;
void main() {
  vec4 world = model * vec4(at, 1.);
  vNormal = mat3(model) * normal; vWorld = world.xyz; vLocal = at; vUV = uv;
  gl_Position = camera * world;
}`;

const fragmentShader = `#version 300 es
precision highp float;
in vec3 vNormal, vWorld, vLocal; in vec2 vUV;
uniform sampler2D skinA, skinB, metalA, metalB;
uniform mat4 model;
uniform vec3 eye;
uniform vec2 sway, squash;
uniform vec3 wall;
uniform float pour, glossA, glossB, flat_, opacity;
out vec4 color;

const vec3 SUN = normalize(vec3(-1.4, 2.6, 1.6));

float pane(vec2 at, vec2 low, vec2 high, float soft) {
  vec2 inside = smoothstep(low - soft, low + soft, at) * (1. - smoothstep(high - soft, high + soft, at));
  return inside.x * inside.y;
}
// The app's studio: a white room, two tall windows, a darker floor.
float room(vec3 d, float soft) {
  float up = asin(clamp(d.y, -1., 1.)), around = atan(d.x, -d.z) + 3.1416 + sway.x;
  up += sway.y;
  float light = mix(mix(.3, .5, smoothstep(-.7 - soft, -.3 + soft, up)), .66, smoothstep(.5 - soft, .8 + soft, up));
  light += 3.4 * pane(vec2(around, up), vec2(.74, -.02), vec2(1.5, 1.15), .02 + soft);
  light += 3.4 * pane(vec2(around, up), vec2(3.68, .56), vec2(4.86, 1.3), .02 + soft);
  light += 2.4 * pane(vec2(around, up), vec2(5.2, -.14), vec2(5.52, .71), .02 + soft);
  return light;
}

void main() {
  if (flat_ > .5) {
    vec4 paint = texture(skinA, vUV);
    color = vec4(paint.rgb * paint.a, paint.a) * opacity;
    return;
  }
  vec3 n = normalize(vNormal), toEye = normalize(eye - vWorld);
  float r = length(vLocal.xz), angle = atan(vLocal.x, vLocal.z);

  // Glaze runs out from the middle, thicker at its edge.
  float edge = pour * 1.32 - .16 + .035 * sin(angle * 5. + 1.) + .022 * sin(angle * 11. + pour * 5.) + .012 * sin(angle * 23.);
  float covered = pour <= 0. ? 0. : pour >= 1. ? 1. : 1. - smoothstep(edge - .006, edge + .006, r);
  float lip = pour > 0. && pour < 1. ? smoothstep(edge - .075, edge - .012, r) * covered : 0.;
  vec3 outward = mat3(model) * vec3(sin(angle), 0., cos(angle));
  n = normalize(n + outward * lip * .7);

  vec3 paint = pow(mix(texture(skinA, vUV).rgb, texture(skinB, vUV).rgb, covered), vec3(2.2));
  float metal = mix(texture(metalA, vUV).r, texture(metalB, vUV).r, covered), gloss = mix(glossA, glossB, covered);

  // The rim keeps a little sun off the edge of the well. The wall is where it starts and ends, and its height.
  vec3 sun = transpose(mat3(model)) * SUN;
  sun /= length(sun);
  float shade = vLocal.y < wall.z - .005 && sun.y > .05
    ? 1. - .3 * smoothstep(wall.x, wall.y, length((vLocal.xz + sun.xz / sun.y * (wall.z - vLocal.y)) * squash)) * (1. - smoothstep(wall.x - .12, wall.y + .04, length(vLocal.xz * squash))) : 1.;

  float facing = max(dot(n, toEye), 0.), lit = max(dot(n, SUN), 0.) * shade;
  vec3 light = vec3(1., .985, .96) * lit * .62 + mix(vec3(.3, .27, .25), vec3(.55, .56, .58), n.y * .5 + .5);
  vec3 matte = paint * light;

  vec3 bounce = reflect(-toEye, n), halfway = normalize(SUN + toEye);
  float coat = (.045 + .955 * pow(1. - facing, 5.)) * gloss, spark = pow(max(dot(n, halfway), 0.), 1400.) * 5. * gloss * shade;
  vec3 gold = paint * (room(bounce, .22) * 1.05 + .3 + pow(max(dot(n, halfway), 0.), 90.) * 1.4 * shade);
  vec3 result = mix(matte, gold, metal) + coat * room(bounce, 0.) * (1. - metal * .6) + spark;
  color = vec4(pow(min(result, 1.), vec3(1. / 2.2)), 1.) * opacity;
}`;

/** One renderer for every scene on the page. Scenes own a plain canvas and get copies. */
function openStudio() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program), ...gl.getAttachedShaders(program).map((s) => gl.getShaderInfoLog(s)));
    return null;
  }
  gl.useProgram(program);
  const uniform = Object.fromEntries(
    ['camera', 'model', 'eye', 'sway', 'pour', 'glossA', 'glossB', 'flat_', 'opacity', 'squash', 'wall', 'skinA', 'skinB', 'metalA', 'metalB'].map((name) => [name, gl.getUniformLocation(program, name)]),
  );
  ['skinA', 'skinB', 'metalA', 'metalB'].forEach((name, unit) => gl.uniform1i(uniform[name], unit));
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.enable(gl.SCISSOR_TEST);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');

  function texture(source) {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return made;
  }
  const flatColor = (color) => texture(board(1, (c) => { c.fillStyle = color; c.fillRect(-1, -1, 2, 2); }));
  const noMetal = flatColor('#000');

  function mesh({ at, normal, uv, index, frontCount }) {
    const shape = gl.createVertexArray();
    gl.bindVertexArray(shape);
    [['at', at, 3], ['normal', normal, 3], ['uv', uv, 2]].forEach(([name, values, size]) => {
      const where = gl.getAttribLocation(program, name);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(values), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(where);
      gl.vertexAttribPointer(where, size, gl.FLOAT, false, 0, 0);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
    return { shape, count: index.length, frontCount };
  }
  const meshes = new Map(), meshFor = (form) => {
    const key = `${form.shape} ${form.lobes}`;
    if (!meshes.has(key)) meshes.set(key, mesh(plateMesh(form)));
    return meshes.get(key);
  };

  const bind = (...textures) => textures.forEach((one, unit) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, one); });

  return {
    texture,
    clothMesh: mesh(discMesh(32 * 12, (angle) => reach(angle, 32))),
    shadowMesh: mesh(discMesh(48, () => 1)),
    shadow: texture(board(128, (c) => {
      const falloff = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      for (const [at, alpha] of [[0, 0.36], [0.62, 0.3], [1, 0]]) falloff.addColorStop(at, `rgb(43 26 14 / ${alpha})`);
      c.fillStyle = falloff;
      c.fillRect(-1, -1, 2, 2);
    })),

    /** Glaze and paint for a plate. */
    skin(plate, { pixels = 1024, stamp = [] } = {}) {
      const isCopper = plate.material === 'copper';
      const metal = (plate.finish === 'gilded' || isCopper) && texture(board(pixels / 2, (c) => {
        if (isCopper) paintLayers(c, plate, { rim: '#ffffff', well: '#ffffff', brush: '#000000', pigment: '#000000' }); else c.fillRect(-1, -1, 2, 2);
        gild(c, plate, '#fff');
      }));
      const made = { plate, front: texture(board(pixels, (c) => paint(c, plate))), back: texture(underside(plate, stamp)), metal: metal || noMetal, gloss: plate.coat === 'biscuit' ? 0.04 : { stoneware: 0.14, copper: 0.3 }[plate.material] ?? 1 };
      made.dispose = () => [made.front, made.back, metal].forEach((one) => one && gl.deleteTexture(one));
      return made;
    },

    begin(width, height, view, sway) {
      if (canvas.width < width || canvas.height < height) { canvas.width = Math.max(canvas.width, width); canvas.height = Math.max(canvas.height, height); }
      gl.viewport(0, 0, width, height);
      gl.scissor(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(uniform.camera, false, view.matrix);
      gl.uniform3fv(uniform.eye, view.eye);
      gl.uniform2fv(uniform.sway, sway);
    },
    flat(shape, paint, model, opacity = 1) {
      gl.depthMask(shape !== this.shadowMesh); // Shadows overlap, so they must not hide one another.
      gl.uniform1f(uniform.flat_, 1);
      gl.uniform1f(uniform.opacity, opacity);
      gl.uniformMatrix4fv(uniform.model, false, model);
      bind(paint, noMetal, noMetal, noMetal);
      gl.bindVertexArray(shape.shape);
      gl.drawElements(gl.TRIANGLES, shape.count, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
    },
    /** `next` is poured over `skin` as `pour` goes from 0 to 1. */
    plate(skin, model, next = skin, pour = 0) {
      const { form } = (pour > 0 ? next : skin).plate, shape = meshFor(form);
      gl.uniform2fv(uniform.squash, {
        oval: [1, 1.32], leaf: [1, 1.56], square: [1.14, 1.14], octagon: [1.04, 1.04], tray: [1.09, 1.65], quatrefoil: [1.08, 1.08], pebble: [1.07, 1.07],
        triangle: [1.12, 1.12], heart: [1.12, 1.16], star: [1.18, 1.18], tulip: [1.18, 1.14], cat: [1.19, 1.43],
      }[form.shape] ?? [1, 1]);
      gl.uniform3fv(uniform.wall, { bowl: [0.9, 1.02, 0.365], coupe: [0.88, 1, 0.14], pebble: [0.88, 1, 0.14] }[form.shape] ?? [0.72, 0.86, 0.145]);
      gl.uniform1f(uniform.flat_, 0);
      gl.uniform1f(uniform.opacity, 1);
      gl.uniformMatrix4fv(uniform.model, false, model);
      gl.uniform1f(uniform.pour, pour);
      gl.uniform1f(uniform.glossA, skin.gloss);
      gl.uniform1f(uniform.glossB, next.gloss);
      gl.bindVertexArray(shape.shape);
      bind(skin.front, next.front, skin.metal, next.metal);
      gl.drawElements(gl.TRIANGLES, shape.frontCount, gl.UNSIGNED_SHORT, 0);
      bind(skin.back, next.back, noMetal, noMetal);
      gl.drawElements(gl.TRIANGLES, shape.count - shape.frontCount, gl.UNSIGNED_SHORT, shape.frontCount * 2);
    },
    copy(to, width, height) {
      to.clearRect(0, 0, width, height);
      to.drawImage(canvas, 0, canvas.height - height, width, height, 0, 0, width, height);
    },
  };
}
export const studio = openStudio();
export const isCalm = matchMedia('(prefers-reduced-motion: reduce)');

// MARK: Scenes

const scenes = new Set();
let frame = 0, last = 0;

function tick(now) {
  // A frame can be stamped a little earlier than the moment that asked for it.
  const dt = Math.min(Math.max(now - last, 0) / 1000, 1 / 30);
  last = now;
  frame = 0;
  for (const scene of scenes) if (scene.isVisible && scene.isAwake) scene.render(dt);
  schedule();
}
function schedule() {
  if (frame || ![...scenes].some((scene) => scene.isVisible && scene.isAwake)) return;
  if (!last || performance.now() - last > 100) last = performance.now();
  frame = requestAnimationFrame(tick);
}

/** A canvas that draws only while it is on screen and something in it still moves. */
export class Scene {
  isVisible = false;
  isAwake = true;
  sway = [0, 0];
  swayTarget = [0, 0];

  /** `step(dt)` moves things and returns whether they are still moving. `draw(studio)` paints them. */
  constructor(canvas, { eye, to, view, step, draw }) {
    Object.assign(this, { canvas, eye, to, view, step, draw });
    this.context = canvas.getContext('2d');
    scenes.add(this);
    new ResizeObserver(() => this.resize()).observe(canvas);
    new IntersectionObserver(([entry]) => { this.isVisible = entry.isIntersecting; this.wake(); }).observe(canvas);
    addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse' || !this.isVisible || isCalm.matches) return;
      this.swayTarget = [(event.clientX / innerWidth - 0.5) * 0.5, (event.clientY / innerHeight - 0.5) * 0.3];
      this.wake();
    }, { passive: true });
  }
  resize() {
    const { width, height } = this.canvas.getBoundingClientRect(), density = Math.min(devicePixelRatio, 2);
    [this.canvas.width, this.canvas.height] = [Math.max(1, Math.round(width * density)), Math.max(1, Math.round(height * density))];
    this.camera = camera(this.eye, this.to, this.view(width / Math.max(1, height)), width / Math.max(1, height));
    if (this.isVisible) this.render(0);
    this.wake();
  }
  wake() { this.isAwake = true; schedule(); }
  render(dt) {
    if (!this.camera) return;
    let isMoving = this.step(dt);
    for (const i of [0, 1]) {
      const gap = this.swayTarget[i] - this.sway[i];
      this.sway[i] += gap * Math.min(1, dt * 7);
      isMoving ||= Math.abs(gap) > 0.002;
    }
    this.isAwake = isMoving;
    const { width, height } = this.canvas;
    studio.begin(width, height, this.camera, this.sway);
    this.draw(studio);
    studio.copy(this.context, width, height);
  }
  /** A pointer, from -1 to 1 across the canvas, y up. */
  locate({ clientX, clientY }) {
    const box = this.canvas.getBoundingClientRect();
    return [((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2];
  }
}

/** A value pulled toward a target. */
export class Pull {
  velocity = 0;
  constructor(value, stiffness = 120, damping = 15) { Object.assign(this, { value, target: value, stiffness, damping }); }
  step(dt) {
    this.velocity += ((this.target - this.value) * this.stiffness - this.velocity * this.damping) * dt;
    this.value += this.velocity * dt;
    return Math.abs(this.velocity) > 0.004 || Math.abs(this.target - this.value) > 0.002;
  }
}

/** A plate in the hand: drag it to spin, let go and it rocks back upright, turn it over. */
export class Rig {
  static REST = 1.06;
  spin = 0;
  velocity = 0;
  isHeld = false;
  tilt = new Pull(Rig.REST);
  turn = new Pull(0, 70, 11);
  height = new Pull(0, 60, 10);
  size = new Pull(1, 90, 12);

  get isTurned() { return Math.round(this.turn.target / Math.PI) % 2 !== 0; }
  /** Turned over, the plate leans the other way, so the stamp faces the light too. */
  lean(angle) { this.tilt.target = this.isTurned ? Math.PI - angle : angle; }
  drag(dx, dy = 0) {
    this.isHeld = true;
    this.spin += dx * 0.011 * (this.isTurned ? -1 : 1);
    const now = this.isTurned ? Math.PI - this.tilt.target : this.tilt.target;
    this.lean(Math.min(1.5, Math.max(0.45, now + dy * 0.006)));
  }
  release(speed) {
    this.isHeld = false;
    this.velocity = Math.min(30, Math.max(-30, speed * 0.011)) * (this.isTurned ? -1 : 1);
    this.lean(Rig.REST);
  }
  flip() { this.turn.target += Math.PI; this.lean(Rig.REST); }
  /** Up and out of the kiln, spinning. */
  fire() {
    if (this.isTurned) this.flip();
    if (isCalm.matches) return;
    this.height.value = -1.7;
    this.size.value = 0.35;
    this.tilt.value = 0.2;
    this.velocity = 26;
  }
  step(dt) {
    if (!this.isHeld) {
      // Weighted like a real one: once slow, it rocks back until the painting is upright.
      if (Math.abs(this.velocity) < 3) this.velocity -= (Math.sin(this.spin) * 9 + this.velocity * 2.4) * dt;
      this.velocity *= Math.exp(-1.5 * dt);
      this.spin += this.velocity * dt;
    }
    const moving = [this.tilt, this.turn, this.height, this.size].map((pull) => pull.step(dt)).some(Boolean);
    return moving || (!this.isHeld && (Math.abs(this.velocity) > 0.01 || Math.abs(Math.sin(this.spin)) > 0.003));
  }
  matrix(sway = [0, 0]) {
    return chain(place(0, this.height.value, 0, this.size.value), turnY(this.turn.value + sway[0] * 0.5), turnX(this.tilt.value + sway[1] * 0.5), turnY(this.spin));
  }
}

/** Sideways drags on a canvas. Vertical ones still scroll the page. */
export function draggable(canvas, { drag, release, tap }) {
  let from = null, last, speed = 0, moved = 0;
  canvas.addEventListener('pointerdown', (event) => {
    from = last = event;
    speed = moved = 0;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!from) return;
    const dx = event.clientX - last.clientX, dy = event.clientY - last.clientY, dt = Math.max(1, event.timeStamp - last.timeStamp) / 1000;
    moved += Math.abs(dx) + Math.abs(dy);
    if (moved < 6) return;
    speed = speed * 0.5 + (dx / dt) * 0.5;
    last = event;
    drag(dx, dy);
  });
  const end = (event) => {
    if (!from) return;
    const wasTap = moved < 6 && event.type === 'pointerup', isStale = event.timeStamp - last.timeStamp > 80;
    from = null;
    release(wasTap || isStale ? 0 : speed);
    if (wasTap) tap?.(event);
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
}

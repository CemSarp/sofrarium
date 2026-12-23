// The app's plates, in a browser. The painting follows PlatePainter.swift, the shape and the
// weight in the hand follow PlateModel.swift and PlateStage.swift. No libraries.
import { motifs } from './art.js';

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
const ornaments = ['dots', 'petals', 'waves', 'leaves', 'triangles', 'lattice'];
const lobeChoices = [8, 10, 12, 16, 20];
export const cobalt = '#2746a6';
const gold = '#d9a441', clay = '#e8d8c6', speck = '#8a6a4c';

export const glazeFor = (rating) =>
  rating >= 5 ? 'rose' : rating >= 4.5 ? 'apricot' : rating >= 4 ? 'butter' : rating >= 3.5 ? 'pistachio' : rating >= 2.5 ? 'celadon' : 'sky';

/** A plate exactly as the app would make it: the city shapes the rim, the rating picks the glaze. */
export function design({ city = '', rating = 4, motif = 'star', finish = 'gilded' }) {
  const key = city.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ı/g, 'i');
  let hash = 0xcbf29ce484222325n;
  for (const byte of new TextEncoder().encode(key)) hash = ((hash ^ BigInt(byte)) * 0x100000001b3n) & 0xffffffffffffffffn;
  return {
    glaze: glazeFor(rating), motif, finish,
    lobes: key ? lobeChoices[Number(hash % 5n)] : 12,
    ornament: key ? ornaments[Number((hash >> 16n) % 6n)] : 'dots',
  };
}

// MARK: Painting

const TAU = Math.PI * 2, SHOULDER = 0.655;

function mix(a, b, amount) {
  const part = (hex, at) => parseInt(hex.slice(at, at + 2), 16);
  return '#' + [1, 3, 5].map((at) => Math.round(part(a, at) + (part(b, at) - part(a, at)) * amount).toString(16).padStart(2, '0')).join('');
}

/** 1 at the tip of a lobe, a little less between two. */
export const reach = (angle, lobes) => 1 - (0.03 + 0.42 / lobes) * (1 - Math.abs(Math.cos((lobes * angle) / 2)) ** 0.85);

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
const fill = (c, path, color, rule) => { c.fillStyle = color; c.fill(path, rule); };
const line = (c, path, color, width) => { c.strokeStyle = color; c.lineWidth = width; c.stroke(path); };

/** Pointed oval, the basic mark of a loaded brush. */
function leaf(x0, y0, x1, y1, width) {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, nx = -(y1 - y0) * width, ny = (x1 - x0) * width;
  const path = new Path2D();
  path.moveTo(x0, y0);
  path.quadraticCurveTo(mx + nx, my + ny, x1, y1);
  path.quadraticCurveTo(mx - nx, my - ny, x0, y0);
  return path;
}

export function brush(c, motif, colors) {
  for (const [pigment, width, d] of motifs[motif]) {
    const path = new Path2D(d);
    if (width) line(c, path, colors[pigment], width); else fill(c, path, colors[pigment]);
  }
}

function paintRim(c, { ornament, lobes }, colors) {
  const radius = 0.815, step = TAU / lobes, size = Math.min(0.105, radius * step * 0.36);
  const at = (position, path, pigment, offset = 0) => {
    c.save();
    c.rotate(position * step);
    c.translate(0, -(radius + offset));
    c.scale(size, size);
    fill(c, path, colors[pigment]);
    c.restore();
  };
  const wave = (amount, width) => line(c, ring(lobes * 24, (a) => radius + Math.cos(a * lobes) * amount), colors.cobalt, width);
  if (ornament === 'waves') wave(size * 0.55, 0.02);
  if (ornament === 'leaves') wave(0, 0.014);
  const triangle = new Path2D('M-.95-.85L.95-.85L0 .85Z');
  for (let i = 0; i < lobes; i++) {
    switch (ornament) {
      case 'dots':
        at(i, disc(0.62), 'cobalt'); at(i, disc(0.24), 'bare'); at(i + 0.5, disc(0.34), 'tint', -0.01); break;
      case 'petals':
        at(i, leaf(0, 0.95, 0, -1.05, 0.3), 'cobalt');
        at(i, leaf(0.1, 0.95, 0.95, -0.35, 0.24), 'tint'); at(i, leaf(-0.1, 0.95, -0.95, -0.35, 0.24), 'tint'); break;
      case 'waves':
        at(i, disc(0.3), 'tint', -size * 0.35); at(i + 0.5, disc(0.3), 'tint', size * 0.35); break;
      case 'leaves':
        at(i, leaf(-0.7, 0, 0.35, -1, 0.3), 'cobalt'); at(i + 0.5, leaf(-0.7, 0, 0.35, 1, 0.3), 'tint'); break;
      case 'triangles':
        at(i, triangle, 'cobalt'); at(i, disc(0.22, 0, -0.38), 'bare'); at(i + 0.5, disc(0.28, 0, 0.45), 'tint'); break;
      case 'lattice': at(i, disc(0.3), 'tint');
    }
  }
  if (ornament === 'lattice') { wave(size * 0.7, 0.017); wave(-size * 0.7, 0.017); }
}

function gild(c, { finish, lobes }, color) {
  if (finish !== 'gilded') return;
  const edge = new Path2D('M-1.2-1.2H1.2V1.2H-1.2Z');
  edge.addPath(scallop(lobes, 0.955));
  fill(c, edge, color, 'evenodd');
  line(c, disc(SHOULDER - 0.045), color, 0.022);
  for (let i = 0; i < lobes; i++) {
    const angle = ((i + 0.5) / lobes) * TAU;
    fill(c, disc(0.016, Math.sin(angle) * 0.55, -Math.cos(angle) * 0.55), color);
  }
}

const baseOf = ({ glaze, finish }) => (finish === 'biscuit' ? mix(glazes[glaze].pastel, clay, 0.6) : glazes[glaze].pastel);

function paint(c, plate) {
  const base = baseOf(plate), well = mix(base, '#ffffff', plate.finish === 'biscuit' ? 0.25 : 0.5), { pigment } = glazes[plate.glaze];
  c.fillStyle = base;
  c.fillRect(-1.2, -1.2, 2.4, 2.4);
  fill(c, disc(SHOULDER), well);
  const middle = (colors) => { c.save(); c.scale(0.41, 0.41); brush(c, plate.motif, colors); c.restore(); };
  if (plate.finish === 'biscuit') {
    let seed = plate.lobes;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 110; i++) {
      const angle = random() * TAU, r = Math.sqrt(random());
      fill(c, disc(0.004 + random() * 0.007, Math.cos(angle) * r, Math.sin(angle) * r), mix(base, speck, 0.45));
    }
    line(c, disc(SHOULDER), mix(base, speck, 0.25), 0.014);
  } else if (plate.finish === 'glazed') {
    line(c, disc(SHOULDER), pigment, 0.014);
    middle({ cobalt: base, tint: mix(base, well, 0.45), bare: well });
  } else {
    line(c, disc(SHOULDER), cobalt, 0.016);
    line(c, disc(SHOULDER + 0.035), cobalt, 0.007);
    paintRim(c, plate, { cobalt, tint: pigment, bare: base });
    line(c, disc(0.5), cobalt, 0.006);
    middle({ cobalt, tint: pigment, bare: well });
  }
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

/** The flat picture used on shelves. */
export const picture = (plate, pixels) => board(pixels, (c) => {
  c.save();
  c.clip(scallop(plate.lobes, 0.985));
  paint(c, plate);
  const crescent = disc(SHOULDER);
  crescent.addPath(disc(SHOULDER, 0.018, 0.026));
  c.globalCompositeOperation = 'multiply';
  fill(c, crescent, 'rgb(91 107 120 / .2)', 'evenodd');
  c.restore();
  if (plate.finish === 'biscuit') return;
  c.strokeStyle = 'rgb(255 255 255 / .7)';
  c.lineWidth = 0.026;
  for (const [from, to] of [[-2.55, -2.05], [-1.93, -1.86]]) { c.beginPath(); c.arc(0, 0, 0.905, from, to); c.stroke(); }
});

const slab = 'Superclarendon, Rockwell, "Roboto Slab", Georgia, serif';

const underside = (plate, stamp) => board(stamp.length ? 1024 : 128, (c) => {
  c.fillStyle = mix(baseOf(plate), '#ffffff', 0.35);
  c.fillRect(-1.2, -1.2, 2.4, 2.4);
  c.scale(-1, 1); // Seen from below.
  line(c, disc(0.4), cobalt, 0.008);
  c.scale(0.01, 0.01);
  c.fillStyle = cobalt;
  c.textAlign = 'center';
  const sizes = [8.5, 6, 6, 5], height = stamp.reduce((sum, _, i) => sum + sizes[i] * 1.45, 0);
  let y = -height / 2;
  stamp.forEach((text, i) => {
    c.font = `${i ? 400 : 700} ${sizes[i]}px ${slab}`;
    c.fillText(text, 0, y + sizes[i], 66);
    y += sizes[i] * 1.45;
  });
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

/** Cross-section from the middle of the front, over the edge, to the middle of the back. */
const front = [[0, 0], [0.3, 0], [0.52, 0.002], [0.585, 0.012], [0.625, 0.04], [0.655, 0.066], [0.7, 0.082], [0.8, 0.108], [0.9, 0.136], [0.965, 0.156], [0.99, 0.158], [1, 0.148]];
const back = [[0.992, 0.136], [0.96, 0.122], [0.85, 0.09], [0.72, 0.054], [0.62, 0.006], [0.58, -0.034], [0.56, -0.052], [0.53, -0.052], [0.51, -0.034], [0.48, -0.026], [0.24, -0.026], [0, -0.026]];

function plateMesh(lobes) {
  const columns = lobes * Math.max(10, Math.floor(200 / lobes)), rings = [...front, ...back];
  const count = rings.length * columns, at = new Float32Array(count * 3), normal = new Float32Array(count * 3), uv = new Float32Array(count * 2);
  let v = 0;
  for (const [radius, height] of rings) {
    // Lobes only shape the rim. The well stays round.
    const t = Math.min(Math.max((radius - 0.62) / 0.38, 0), 1), pinch = t * t * (3 - 2 * t);
    for (let column = 0; column < columns; column++, v++) {
      const angle = (column / columns) * TAU, short = (1 - reach(angle, lobes)) * pinch, r = radius * (1 - short);
      at.set([Math.sin(angle) * r, height - short * 0.34, -Math.cos(angle) * r], v * 3);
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
uniform vec2 sway;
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

  // The rim keeps a little sun off the edge of the well.
  vec3 sun = transpose(mat3(model)) * SUN;
  sun /= length(sun);
  float shade = vLocal.y < .14 && sun.y > .05
    ? 1. - .3 * smoothstep(.72, .86, length(vLocal.xz + sun.xz / sun.y * (.145 - vLocal.y))) * (1. - smoothstep(.6, .9, r)) : 1.;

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
    ['camera', 'model', 'eye', 'sway', 'pour', 'glossA', 'glossB', 'flat_', 'opacity', 'skinA', 'skinB', 'metalA', 'metalB'].map((name) => [name, gl.getUniformLocation(program, name)]),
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
  const meshes = new Map(), meshFor = (lobes) => { if (!meshes.has(lobes)) meshes.set(lobes, mesh(plateMesh(lobes))); return meshes.get(lobes); };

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
      const metal = plate.finish === 'gilded' && texture(board(pixels / 2, (c) => { c.fillRect(-1, -1, 2, 2); gild(c, plate, '#fff'); }));
      const made = { plate, front: texture(board(pixels, (c) => paint(c, plate))), back: texture(underside(plate, stamp)), metal: metal || noMetal, gloss: plate.finish === 'biscuit' ? 0.04 : 1 };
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
      const shape = meshFor((pour > 0 ? next : skin).plate.lobes);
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

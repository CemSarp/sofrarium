import { Pull, Rig, Scene, board, brush, camera, chain, cloth, cobalt, design, draggable, finishes, glazeFor, glazes, isCalm, picture, place, scallop, studio, turnX, turnY } from './plate.js';
import { cuisines, drawings } from './art.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const text = JSON.parse($('#text').textContent);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const ease = (t) => t * t * (3 - 2 * t);
/** Vertical view that keeps a width in the picture when the canvas is narrow. */
const fit = (tall, wide) => (aspect) => Math.max(tall, (Math.atan(Math.tan((wide * Math.PI) / 360) / aspect) * 360) / Math.PI);

// MARK: Sound, computed like in the app: struck porcelain, no files

const speaker = { isOn: false, context: null };
const strikes = {
  clink: [[0, 2050, 0.3, 0.22], [0.028, 2620, 0.24, 0.14]],
  tick: [[0, 1450, 0.12, 0.1]],
  reveal: [0, 2, 4, 5, 7].map((note, i) => [i * 0.075, 784 * 2 ** (note / 12), 0.5, 0.14]),
};
function play(cue) {
  if (!speaker.isOn) return;
  const { context } = speaker, rate = context.sampleRate, buffer = context.createBuffer(1, rate * 2, rate), out = buffer.getChannelData(0);
  for (const [at, pitch, decay, gain] of strikes[cue]) {
    for (let i = 0, start = Math.floor(at * rate); start + i < out.length; i++) {
      const time = i / rate;
      let value = 0;
      for (const [ratio, loudness, life] of [[1, 1, 1], [2.32, 0.5, 0.6], [4.25, 0.26, 0.38], [6.63, 0.13, 0.22]]) {
        value += Math.sin(2 * Math.PI * pitch * ratio * time) * loudness * Math.exp(-time / (decay * life * 0.5));
      }
      out[start + i] += value * gain * Math.min(1, time / 0.001);
    }
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  source.start();
}
$('#sound').addEventListener('click', ({ currentTarget: button }) => {
  speaker.isOn = !speaker.isOn;
  speaker.context ??= new AudioContext();
  button.setAttribute('aria-pressed', speaker.isOn);
  play('clink');
});

// MARK: The table

function setTable() {
  const canvas = $('#table'), caption = $('#memory'), plates = text.memories.map((memory) => design({ ...memory, name: memory.place }));
  const spots = plates.map((_, i) => (i === 6 ? { x: 0, z: 0, angle: null } : { x: Math.sin((i / 6) * 2 * Math.PI) * 1.56, z: Math.cos((i / 6) * 2 * Math.PI) * 1.56, angle: (i / 6) * 2 * Math.PI }));
  const size = 0.75;
  let chosen = 0;

  function say(index) {
    chosen = index;
    const { place: name, city, note } = text.memories[index];
    caption.replaceChildren(
      Object.assign(document.createElement('q'), { textContent: note }),
      Object.assign(document.createElement('cite'), { textContent: `${name}, ${city}` }),
    );
    if (!isCalm.matches) caption.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  say(0);
  $('#another').hidden = false;

  if (!studio) {
    const c = canvas.getContext('2d');
    canvas.width = canvas.height = 1200;
    c.save(); c.translate(600, 600); c.clip(new Path2D(scallop(32, 590))); c.drawImage(cloth(), -600, -600, 1200, 1200); c.restore();
    spots.forEach((spot, i) => c.drawImage(picture(plates[i], 400), 600 + spot.x * 225 - 165, 600 + spot.z * 225 - 165, 330, 330));
    $('#another').addEventListener('click', () => say((chosen + 1) % plates.length));
    return;
  }

  const seats = plates.map((plate, i) => {
    const y = new Pull(isCalm.matches ? 0 : 2.6, 95, 12);
    y.target = 0;
    return { ...spots[i], y, skin: null, plate, delay: 0.25 + i * 0.07 };
  });
  const linen = studio.texture(cloth());
  let angle = 0, velocity = 0, goal = null, isHeld = false, scrolled = scrollY;

  const scene = new Scene(canvas, {
    eye: [0, 5.5, 5.6], to: [0, 0, 0.4], view: fit(33, 41),
    step(dt) {
      // One plate per frame, so painting them never holds up the page.
      const next = seats.find((seat) => !seat.skin);
      if (next) next.skin = studio.skin(next.plate, { pixels: 512 });
      if (!isHeld) {
        if (goal !== null) {
          velocity += ((goal - angle) * 26 - velocity * 9) * dt;
          if (Math.abs(goal - angle) < 0.003 && Math.abs(velocity) < 0.01) { goal = null; velocity = 0; }
        } else velocity *= Math.exp(-1.7 * dt);
        angle += velocity * dt;
      }
      let isMoving = Boolean(next) || goal !== null || Math.abs(velocity) > 0.004;
      for (const seat of seats) {
        if (seat.delay > 0) { seat.delay -= dt; isMoving = true; continue; }
        if (!seat.skin) continue;
        if (seat.y.step(dt)) isMoving = true;
        // Porcelain does not sink into the cloth. It bounces, barely.
        if (seat.y.value < 0) { seat.y.value = 0; seat.y.velocity *= -0.28; }
      }
      return isMoving;
    },
    draw() {
      const table = turnY(angle);
      studio.flat(studio.clothMesh, linen, chain(place(0, -0.05, 0, 2.6), table));
      const laid = seats.filter((seat) => seat.skin && (seat.delay <= 0 || isCalm.matches));
      // Paintings stay upright for the person at the table, however far it has turned. The plate in the middle goes along,
      // because it would seem to float above a cloth that moves under it.
      const facing = ({ angle: place }) => turnY(place === null ? 0 : -angle);
      for (const seat of laid) {
        const { x, z, y } = seat;
        const lift = y.value;
        studio.flat(studio.shadowMesh, studio.shadow, chain(table, place(x, -0.03, z), facing(seat), place(0.04 + lift * 0.2, 0, 0.05 + lift * 0.1, 1.25 * size)), Math.max(0, 1 - lift * 0.5));
      }
      for (const seat of laid) studio.plate(seat.skin, chain(table, place(seat.x, seat.y.value + 0.04, seat.z, size), facing(seat)));
    },
  });

  function choose(index) {
    say(index);
    play('clink');
    const seat = seats[index];
    if (!isCalm.matches) seat.y.velocity = 3.2;
    if (seat.angle !== null) {
      const turn = 2 * Math.PI;
      goal = -seat.angle + Math.round((angle + seat.angle) / turn) * turn;
      if (isCalm.matches) { angle = goal; goal = null; }
    }
    scene.wake();
  }
  $('#another').addEventListener('click', () => choose((chosen + 1) % seats.length));
  draggable(canvas, {
    drag(dx) { isHeld = true; goal = null; angle += dx * 0.0062; scene.wake(); },
    release(speed) { isHeld = false; velocity = clamp(speed * 0.0062, -9, 9); scene.wake(); },
    tap(event) {
      const [x, z] = scene.camera.onTable(...scene.locate(event)), s = Math.sin(angle), c = Math.cos(angle);
      const near = seats.map((seat, i) => [Math.hypot(seat.x * c + seat.z * s - x, seat.z * c - seat.x * s - z), i]).sort((a, b) => a[0] - b[0])[0];
      if (near[0] < size) choose(near[1]);
    },
  });
  addEventListener('scroll', () => {
    const by = scrollY - scrolled;
    scrolled = scrollY;
    if (!scene.isVisible || isCalm.matches || goal !== null) return;
    angle += by * 0.0011;
    scene.wake();
  }, { passive: true });
}

// MARK: From clay to gold

function setStory() {
  const canvas = $('#workshop'), steps = $$('.step'), badges = $$('#badges li'), earned = [0, 2, 3, 5];
  const plates = finishes.map((finish) => design({ city: 'İstanbul', rating: 5, cuisine: 'turkish', finish }));
  let target = 0, now = 0, shown = -1;

  function mark() {
    const index = Math.round(now);
    if (index === shown) return;
    shown = index;
    steps.forEach((step, i) => step.classList.toggle('now', i === index));
    badges.forEach((badge, i) => badge.classList.toggle('done', i < earned[index]));
    if (!studio) { const c = canvas.getContext('2d'); canvas.width = canvas.height = 900; c.drawImage(picture(plates[index], 860), 20, 20); }
  }
  function measure() {
    const middle = innerHeight * (innerWidth < 800 ? 0.72 : 0.5), centers = steps.map((step) => { const box = step.getBoundingClientRect(); return box.top + box.height / 2; });
    target = clamp((middle - centers[0]) / ((centers[3] - centers[0]) / 3), 0, 3);
    if (isCalm.matches || !studio) { target = Math.round(target); now = target; mark(); }
    scene?.wake();
  }
  let skins = [], scene = null;
  if (studio) scene = new Scene(canvas, {
    eye: [0, 0, 4.7], to: [0, 0, 0], view: fit(28, 28),
    step(dt) {
      if (skins.length < 4) skins.push(studio.skin(plates[skins.length]));
      now += (target - now) * Math.min(1, dt * 6);
      if (Math.abs(target - now) < 0.001) now = target;
      mark();
      return skins.length < 4 || now !== target;
    },
    draw() {
      const from = Math.min(Math.floor(now), skins.length - 1), to = Math.min(from + 1, skins.length - 1), part = clamp((now - from - 0.2) / 0.6, 0, 1);
      const spin = (from + ease(part)) * 2 * Math.PI, lean = Rig.REST - 0.34 * Math.sin(part * Math.PI);
      studio.plate(skins[from], chain(turnY(scene.sway[0] * 0.5), turnX(lean + scene.sway[1] * 0.5), turnY(spin)), skins[to], to === from ? 0 : ease(part));
    },
  });
  addEventListener('scroll', measure, { passive: true });
  addEventListener('resize', measure);
  measure();
  mark();
}

// MARK: Make one

function setMaker() {
  const form = $('#maker'), canvas = $('#plate'), rating = $('#rating'), dish = $('#dish'), verdict = $('#verdict'), after = $('#after');
  const read = () => ({
    place: form.elements.place.value.trim(), city: form.elements.city.value.trim(),
    cuisine: form.elements.cuisine.value, rating: Number(rating.value), finish: 'gilded',
  });
  const stampOf = ({ place: name, city }) => [name || text.somewhere, city, new Date().toLocaleDateString(document.documentElement.lang, { dateStyle: 'long' }), 'Sofrarium'].filter(Boolean);

  const plateFor = (visit) => design({ ...visit, name: visit.place }), motifOf = (cuisine) => drawings.classic[cuisines[cuisine][0]];
  // Chips wear the app's motifs.
  for (const label of $$('.motifs label')) {
    const name = $('input', label).value;
    $('span', label).before(board(72, (c) => { c.scale(0.9, 0.9); brush(c, motifOf(name), { cobalt, tint: glazes.apricot.pigment, bare: '#fffbf2' }); }));
  }

  // The serving dish: the better it was, the more sauce the bread has mopped up.
  const crust = [0.96, 0.86, 1, 0.9, 0.98, 0.8, 0.94, 0.84, 1, 0.88];
  const mop = new Pull(rating.value / 5, 190, 24);
  let mopping = 0;
  function drawDish() {
    const density = Math.min(devicePixelRatio, 2), width = dish.clientWidth, height = dish.clientHeight, rim = 11, c = dish.getContext('2d');
    if (!width) return;
    dish.width = width * density; dish.height = height * density;
    c.scale(density, density);
    c.lineCap = c.lineJoin = 'round';
    const pill = (inset) => { const path = new Path2D(); path.roundRect(inset, inset, width - inset * 2, height - inset * 2, height / 2 - inset); return path; };
    c.fillStyle = '#fffdf7'; c.fill(pill(1));
    c.strokeStyle = cobalt; c.lineWidth = 1.5; c.stroke(pill(1));
    c.lineWidth = 3.5; c.setLineDash([0.1, 9]); c.stroke(pill(rim / 2)); c.setLineDash([]);
    const glaze = glazes[glazeFor(Number(rating.value))], well = width - rim * 2, bread = clamp(well * mop.value, 26, well - 26) + rim;
    c.save();
    c.clip(pill(rim));
    c.fillStyle = glaze.wash; c.fillRect(0, 0, width, height);
    for (let i = 0; i < 5; i++) {
      c.save(); c.translate(rim + (well * (i + 0.5)) / 5, height / 2); c.scale(height * 0.25, height * 0.25);
      brush(c, motifOf(form.elements.cuisine.value), { cobalt, tint: glaze.pigment, bare: glaze.wash }); c.restore();
    }
    // Hidden at both ends, so a full dish has no edge and a clean one has no rest.
    const edge = rim - 8 + (well + 16) * mop.value, sauce = new Path2D();
    sauce.moveTo(width + 16, 0);
    for (let i = 0; i <= 24; i++) sauce.lineTo(edge + Math.sin((i / 24) * 9) * 5.6 + Math.cos((i / 24) * 17) * 2.4, (height * i) / 24);
    sauce.lineTo(width + 16, height);
    c.clip(sauce);
    c.fillStyle = '#c4512f'; c.fillRect(0, 0, width, height);
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 40; i++) {
      const x = random() * width, y = rim + random() * (height - rim * 2);
      c.beginPath();
      if (i % 3) { c.fillStyle = '#e07b45'; c.ellipse(x, y, 1.5 + random() * 2.5, 1.2 + random() * 2, 0, 0, 7); } else { c.fillStyle = '#5e7a35'; c.ellipse(x, y, 3.5, 1.4, random() * 3, 0, 7); }
      c.fill();
    }
    c.restore();
    c.translate(bread, height / 2);
    c.rotate(((-14 + mop.value * 40) * Math.PI) / 180);
    const loaf = (size) => {
      const at = crust.map((r, i) => [Math.cos((i / 10) * 2 * Math.PI) * 26 * r * size, Math.sin((i / 10) * 2 * Math.PI) * 24 * r * size]), path = new Path2D();
      at.forEach(([x, y], i) => { const [nx, ny] = at[(i + 1) % 10], [px, py] = at[(i + 9) % 10]; if (!i) path.moveTo((x + px) / 2, (y + py) / 2); path.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2); });
      return path;
    };
    c.fillStyle = '#c98a45'; c.fill(loaf(1.12));
    c.fillStyle = '#f6e0b4'; c.fill(loaf(0.88));
    c.fillStyle = '#e2c084';
    for (const [x, y, r] of [[-6, -4, 2.6], [4, -8, 1.8], [7, 4, 3], [-3, 8, 1.8], [-11, 3, 1.5]]) { c.beginPath(); c.ellipse(x, y, r, r * 0.75, 0, 0, 7); c.fill(); }
  }
  function wipe() {
    mopping = 0;
    const isMoving = mop.step(1 / 60);
    drawDish();
    if (isMoving) mopping = requestAnimationFrame(wipe);
  }
  function rate() {
    const value = Number(rating.value);
    mop.target = value / 5;
    if (isCalm.matches) mop.value = mop.target;
    verdict.textContent = text.verdicts[value * 2 - 1];
    rating.setAttribute('aria-valuetext', `${text.verdicts[value * 2 - 1]}, ${value.toLocaleString(document.documentElement.lang)} / 5`);
    if (!mopping) mopping = requestAnimationFrame(wipe);
  }
  new ResizeObserver(drawDish).observe(dish);

  const rig = new Rig();
  let skin = null, next = null, pour = 0, wanted = null, scene = null;
  const paintFlat = () => { const c = canvas.getContext('2d'); canvas.width = canvas.height = 900; c.drawImage(picture(plateFor(read()), 860), 20, 20); };
  /** Pours a new glaze over the plate on the stand. */
  function dress(stamp = []) {
    if (!studio) return paintFlat();
    wanted = { plate: plateFor(read()), stamp };
    scene.wake();
  }
  if (studio) {
    scene = new Scene(canvas, {
      eye: [0, 0, 4.7], to: [0, 0, 0], view: fit(28, 28),
      step(dt) {
        if (wanted && !next) {
          const made = studio.skin(wanted.plate, { stamp: wanted.stamp });
          wanted = null;
          if (!skin || isCalm.matches) { skin?.dispose(); skin = made; } else { next = made; pour = 0; }
        }
        if (next) {
          pour += dt / 0.75;
          if (pour >= 1) { skin.dispose(); [skin, next, pour] = [next, null, 0]; }
        }
        return rig.step(dt) || Boolean(next || wanted);
      },
      draw() { if (skin) studio.plate(skin, rig.matrix(scene.sway), next ?? skin, next ? ease(pour) : 0); },
    });
    draggable(canvas, {
      drag(dx, dy) { rig.drag(dx, dy); scene.wake(); },
      release(speed) { rig.release(speed); scene.wake(); },
    });
    canvas.addEventListener('dblclick', turnOver);
  }
  function turnOver() {
    if (!scene) return;
    rig.flip();
    play('clink');
    scene.wake();
  }

  let typing = 0;
  form.addEventListener('input', ({ target }) => {
    if (target === rating) { rate(); play('tick'); }
    if (target.name === 'cuisine') drawDish();
    after.hidden = true;
    clearTimeout(typing);
    typing = setTimeout(dress, target === rating || target.type === 'text' ? 220 : 0);
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    clearTimeout(typing);
    const visit = read();
    dress(stampOf(visit));
    rig.fire();
    play('reveal');
    $('#fired').textContent = visit.city ? text.firedIn.replace('{city}', visit.city) : text.fired;
    after.hidden = false;
    if (canvas.getBoundingClientRect().top < 0 || innerWidth < 800) canvas.scrollIntoView({ behavior: isCalm.matches ? 'auto' : 'smooth', block: 'center' });
  });
  $('#turn').hidden = !studio;
  $('#turn').addEventListener('click', turnOver);
  $('#save').addEventListener('click', async () => {
    const visit = read(), side = 1080, sheet = document.createElement('canvas'), c = sheet.getContext('2d');
    sheet.width = side; sheet.height = 1350;
    c.fillStyle = '#faf1df'; c.fillRect(0, 0, side, 1350);
    c.drawImage(picture(plateFor(visit), 1520), 160, 150, 760, 760);
    c.textAlign = 'center';
    c.fillStyle = '#35241a'; c.font = '700 64px Superclarendon, Rockwell, Georgia, serif'; c.fillText(visit.place || text.somewhere, 540, 1050, 920);
    c.fillStyle = '#6e5845'; c.font = '36px ui-serif, Georgia, serif'; [visit.city, verdict.textContent].filter(Boolean).forEach((words, i) => c.fillText(words, 540, 1112 + i * 50, 920));
    c.fillStyle = cobalt; c.font = '400 32px Superclarendon, Rockwell, Georgia, serif'; c.fillText('Sofrarium', 540, 1262);
    const blob = await new Promise((done) => sheet.toBlob(done, 'image/png')), file = new File([blob], 'sofrarium.png', { type: 'image/png' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
  rate();
  dress();
}

// MARK: Shelves

function setShelves() {
  const seen = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    seen.unobserve(target);
    if (target.dataset.plates) {
      const row = $('.row', target);
      target.dataset.plates.split(' ').forEach((code, i) => {
        const [name, cuisine, rating, finish] = code.split(':'), plan = design({ name, city: target.dataset.city, cuisine, rating: Number(rating), finish: finishes[finish] });
        const plate = picture(plan, 288);
        plate.style.setProperty('--i', i);
        // A platter leaves room below it in its square. It still stands on the board.
        plate.style.setProperty('--sink', `${(1 - plan.form.reach(Math.PI) * 0.985) * 50}%`);
        plate.addEventListener('pointerdown', () => play('clink'));
        row.append(plate);
      });
      row.offsetWidth; // Lets the plates start above the board before they come down.
    }
    target.classList.add('seen');
  }), { rootMargin: '0px 0px -12% 0px' });
  $$('.shelf, .stitch').forEach((one) => seen.observe(one));
}

setTable();
setStory();
setMaker();
setShelves();

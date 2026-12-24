// Shows what a friend sent, for people without the app. What was sent stands behind the # of the
// address, which browsers keep to themselves, so it never reaches a server.
import { Rig, Scene, design, draggable, finishes, glazes, picture, studio } from '../plate.js';
import { read, vote } from './message.js';

const texts = JSON.parse(document.querySelector('#text').textContent), main = document.querySelector('main');
let language = navigator.languages.map((one) => one.slice(0, 2)).find((one) => texts[one]) ?? 'en', message, problem;
const isApple = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent), isPhone = isApple && navigator.maxTouchPoints > 1;

const say = (key, values = {}) => texts[language][key].replace(/\{(\w+)\}/g, (_, name) => values[name]);
const day = (seconds) => new Date(seconds * 1000).toLocaleDateString(language, { dateStyle: 'long' });
const score = (rating) => rating.toLocaleString(language, { minimumFractionDigits: 1 });
const about = ({ city, cuisine }) => [city, cuisine !== 'other' && texts[language].cuisines[cuisine]].filter(Boolean).join(' · ');

/** An element with properties and children. Strings become text, never markup. */
function make(tag, properties = {}, ...children) {
  const element = Object.assign(document.createElement(tag), properties);
  element.append(...children.filter((child) => child !== null && child !== undefined));
  return element;
}
const plateOf = (place, rating, finish, look) => design({ ...place, rating: rating ?? 4, finish: finishes[rating ? finish : 0], look });
const small = (place, rating, finish, look) => Object.assign(picture(plateOf(place, rating, finish, look), 192), { className: 'dish' });
const mark = (rating) => rating && make('span', { className: 'mark', textContent: score(rating) });

function mapOf({ name, city, pin }) {
  const words = encodeURIComponent([name, city].filter(Boolean).join(', '));
  return isApple ? `https://maps.apple.com/?q=${words}${pin ? `&ll=${pin}` : ''}` : `https://www.google.com/maps/search/?api=1&query=${words}`;
}
const link = (href, label, className) => make('a', { href, className, textContent: label, rel: 'noreferrer', target: href.startsWith('http') ? '_blank' : '' });

/** The way into the app on an iPhone, and what the app is everywhere else. */
function door(label = say('open')) {
  const home = language === 'tr' ? '../tr/' : '../';
  return make('div', { className: 'door' },
    isPhone ? link(`sofrarium://t/${location.hash.slice(1)}`, label, 'button') : null,
    make('p', { className: 'soft' }, `${say('app')} `, texts.store ? link(texts.store, say('store')) : link(home, say('more'))));
}

const views = {
  plate({ from, place, date, rating, finish, note, dishes }) {
    const canvas = make('canvas', { className: 'turning', role: 'img', ariaLabel: say('plateLabel', { place: place.name }) });
    return [
      canvas, make('p', { className: 'soft', textContent: say('plateFrom', { from }) }), make('h1', { textContent: place.name }),
      make('p', { className: 'soft', textContent: [about(place), day(date)].filter(Boolean).join(' · ') }),
      make('p', { className: 'voice verdict' }, `${texts[language].verdicts[rating * 2 - 1]} `, mark(rating)),
      note ? make('blockquote', { className: 'voice', textContent: note }) : null,
      dishes.length ? make('ul', { className: 'rows' }, ...dishes.map((dish) => make('li', {}, make('span', { textContent: dish.name }), mark(dish.rating)))) : null,
      door(), link(mapOf(place), say('map'), 'quiet'),
    ];
  },
  list({ from, title, places, isInvitation }) {
    return [
      make('p', { className: 'soft', textContent: say(isInvitation ? 'listTogether' : 'listFrom', { from }) }), make('h1', { textContent: title }),
      rows(places), door(isInvitation ? say('keepTogether') : undefined),
    ];
  },
  card({ from, hasPlus, plates, cities, places }) {
    return [
      make('p', { className: 'soft', textContent: say('cardFrom') }), make('h1', { textContent: from }),
      hasPlus ? make('p', { className: 'has-plus', textContent: 'Sofrarium Plus' }) : null,
      make('p', { className: 'voice', textContent: say('cardSums', { plates: plates.toLocaleString(language), cities: cities.toLocaleString(language) }) }),
      places.length ? make('h2', { textContent: say('favourites') }) : null, rows(places), door(say('addFriend', { from })),
    ];
  },
  table({ from, place, date }) {
    return [
      small(place, 4.5, 2), make('p', { className: 'soft', textContent: say('tableFrom', { from }) }), make('h1', { textContent: place.name }),
      make('p', { className: 'soft', textContent: [about(place), day(date)].filter(Boolean).join(' · ') }), make('p', { className: 'voice', textContent: say('tableAbout') }), door(),
    ];
  },
  challenge: ({ from }) => [make('h1', { textContent: say('challengeFrom', { from }) }), make('p', { className: 'voice', textContent: say('challengeAbout') }), door()],
  poll,
};

const rows = (places) => make('ul', { className: 'rows' }, ...places.map((place) => make('li', {},
  link(mapOf(place), '', 'row-link'), small(place, place.rating, place.finish, place.look),
  make('span', {}, make('strong', { textContent: place.name }), make('small', { textContent: about(place) })), mark(place.rating))));

function poll({ from, day: evening, choices, votes }) {
  const isOver = Date.now() / 1000 > evening + 2 * 86_400;
  const cast = mine('voter') && message.raw.v?.find((one) => one?.i === mine('voter'))?.v;
  const form = make('form', { className: 'ballot' },
    ...choices.map((place, index) => {
      const voters = votes.filter((one) => one.choice === index).map((one) => one.name);
      return make('label', { className: 'choice' },
        make('input', { type: 'radio', name: 'choice', value: index, required: true, disabled: isOver, checked: index === cast }), small(place, 4.5, 2),
        make('span', {}, make('strong', { textContent: place.name }), make('small', { textContent: about(place) }), voters.length ? make('small', { className: 'voters', textContent: voters.join(', ') }) : null),
        voters.length ? make('span', { className: 'count', textContent: voters.length.toLocaleString(language) }) : null);
    }),
    isOver ? null : make('label', { className: 'field' }, say('yourName'), make('input', { type: 'text', name: 'who', maxLength: 40, required: true, autocomplete: 'given-name', value: mine('name') ?? '' })),
    isOver ? make('p', { className: 'soft', textContent: say('pollOver') }) : make('button', { className: choices[cast] ? 'quiet' : 'button', textContent: say(choices[cast] ? 'movePlate' : 'putPlate') }));
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = form.elements.who.value.trim();
    if (!name) return form.elements.who.focus();
    // Kept on this phone only, so that changing one's mind moves the plate instead of adding one.
    const voter = mine('voter') ?? crypto.randomUUID().toUpperCase();
    mine('voter', voter);
    mine('name', name);
    history.replaceState(null, '', await vote(message, { choice: Number(form.elements.choice.value), voter, name }));
    message = await read(location.hash);
    show();
    main.querySelector('.sent').scrollIntoView({ block: 'center' });
    main.querySelector('.sent button').focus({ preventScroll: true });
  });
  const send = make('button', { type: 'button', className: 'button', textContent: say('sendBack') });
  send.addEventListener('click', async () => {
    const url = location.href;
    if (navigator.share) return navigator.share({ url }).catch(() => {});
    await navigator.clipboard.writeText(url);
    send.textContent = say('copied');
  });
  return [
    make('h1', { textContent: say('pollTitle') }), make('p', { className: 'voice', textContent: say('pollFrom', { from }) }), make('p', { className: 'soft', textContent: day(evening) }), form,
    choices[cast] && !isOver ? make('div', { className: 'sent', role: 'status' }, make('p', { className: 'voice', textContent: say('plateDown') }), send) : null, door(),
  ];
}

/** Two words this browser remembers for votes. Private windows may forget them. */
function mine(key, value) {
  try { return value === undefined ? localStorage.getItem(`sofrarium.${key}`) : localStorage.setItem(`sofrarium.${key}`, value); } catch { return null; }
}

/** The plate in the hand, as in the app. */
function setTurning(canvas, plate) {
  if (!studio) { [canvas.width, canvas.height] = [900, 900]; canvas.getContext('2d').drawImage(picture(plate, 860), 20, 20); return; }
  const rig = new Rig(), skin = studio.skin(plate);
  const scene = new Scene(canvas, { eye: [0, 0, 4.7], to: [0, 0, 0], view: () => 28, step: (dt) => rig.step(dt), draw: () => studio.plate(skin, rig.matrix(scene.sway)) });
  rig.fire();
  draggable(canvas, { drag(dx, dy) { rig.drag(dx, dy); scene.wake(); }, release(speed) { rig.release(speed); scene.wake(); } });
  canvas.addEventListener('dblclick', () => { rig.flip(); scene.wake(); });
}

function show() {
  document.documentElement.lang = language;
  document.querySelector('#language').textContent = texts[language].other;
  const content = problem
    ? [make('h1', { textContent: say(problem === 'tooNew' ? 'tooNew' : 'damaged') }), make('p', { className: 'voice', textContent: say(problem === 'tooNew' ? 'tooNewAbout' : 'damagedAbout') }), door()]
    : views[message.kind](message).filter(Boolean);
  main.className = `letter ${problem ? 'problem' : message.kind}`;
  main.replaceChildren(...content);
  if (message?.kind === 'plate') {
    const plate = plateOf(message.place, message.rating, message.finish, message.look);
    main.style.setProperty('--glaze', glazes[plate.glaze].wash);
    setTurning(main.querySelector('.turning'), plate);
  }
  document.title = `${main.querySelector('h1').textContent} · Sofrarium`;
}

async function open() {
  if (location.hash.length < 2) return location.replace(language === 'tr' ? '../tr/' : '../');
  [message, problem] = [null, null];
  try { message = await read(location.hash); } catch (error) { problem = error.message; }
  show();
}
document.querySelector('#language').addEventListener('click', () => { language = language === 'tr' ? 'en' : 'tr'; show(); });
addEventListener('hashchange', open);
open();

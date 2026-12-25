// Shows what a friend sent, for people without the app. What was sent stands behind the # of the address, or waits
// sealed in iCloud with its key behind the #. Browsers keep that part to themselves, so no server can read it.
import { Rig, Scene, design, draggable, finishes, glazes, picture, studio } from '../plate.js';
import { fetchLetter, isShort } from './cloud.js';
import { read } from './message.js';
import { fill } from './words.js';

const texts = JSON.parse(document.querySelector('#text').textContent), main = document.querySelector('main'), root = new URL('..', import.meta.url).href;
/** `code` is what the button hands to the app: everything, once it is here, so that older versions understand it. */
let language = navigator.languages.map((one) => one.slice(0, 2)).find((one) => texts[one]) ?? 'en', message, problem, code;
const isApple = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent), isPhone = isApple && navigator.maxTouchPoints > 1;

const say = (key, values = {}) => fill(texts[language][key], values, texts[language].one);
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
  const home = language === 'tr' ? `${root}tr/` : root;
  return make('div', { className: 'door' },
    isPhone ? link(`sofrarium://t/${code.slice(1)}`, label, 'button') : null,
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
  hamper({ from, words, places, lists }) {
    const [only] = places, isOne = places.length === 1 && !lists.length;
    return [
      isOne ? small(only, only.rating, only.finish, only.look) : null, make('p', { className: 'soft', textContent: say('sentBy', { from }) }),
      make('h1', { textContent: isOne ? only.name : lists.length === 1 ? lists[0] : say('places', { count: places.length.toLocaleString(language) }) }),
      isOne && about(only) ? make('p', { className: 'soft', textContent: about(only) }) : null, lists.length > 1 ? make('p', { className: 'soft', textContent: lists.join(', ') }) : null,
      words ? make('blockquote', { className: 'voice', textContent: words }) : null,
      isOne ? evenings(only.visits) : rows(places), door(say('addThese')), isOne ? link(mapOf(only), say('map'), 'quiet') : null,
    ];
  },
  ticket({ from, words, title, count, visits, photos, lists, until, places }) {
    return [
      make('p', { className: 'soft', textContent: say('sentBy', { from }) }), make('h1', { textContent: title || say(lists ? 'lists' : 'places', { count: (lists || count).toLocaleString(language) }) }),
      words ? make('blockquote', { className: 'voice', textContent: words }) : null, rows(places),
      make('p', { className: 'voice', textContent: say('waiting', { visits: visits.toLocaleString(language), photos: photos.toLocaleString(language), date: day(until) }) }), door(say('addThese')),
    ];
  },
  poll,
};

const evenings = (visits) => (visits.length ? make('ul', { className: 'rows' }, ...visits.slice(0, 20).map(({ date, rating, note, dishes }) => make('li', {},
  make('span', {}, make('strong', { textContent: day(date) }), note ? make('span', { className: 'note', textContent: note }) : null, dishes.length ? make('small', { textContent: dishes.map((dish) => dish.name).join(', ') }) : null), mark(rating)))) : null);

const rows = (places) => make('ul', { className: 'rows' }, ...places.map((place) => make('li', {},
  link(mapOf(place), '', 'row-link'), small(place, place.rating, place.finish, place.look),
  make('span', {}, make('strong', { textContent: place.name }), make('small', { textContent: about(place) })), mark(place.rating))));

/** Votes happen in the app. Links to one are only out there from older versions, and from Messages. */
function poll({ from, day: evening, choices, votes }) {
  return [
    make('h1', { textContent: say('pollTitle') }), make('p', { className: 'voice', textContent: say('pollFrom', { from }) }), make('p', { className: 'soft', textContent: day(evening) }),
    make('ul', { className: 'rows' }, ...choices.map((place, index) => {
      const voters = votes.filter((one) => one.choice === index).map((one) => one.name);
      return make('li', {}, small(place, 4.5, 2), make('span', {}, make('strong', { textContent: place.name }), make('small', { textContent: voters.join(', ') || about(place) })), voters.length ? make('span', { className: 'mark', textContent: voters.length.toLocaleString(language) }) : null);
    })), door(say('putPlate')),
  ];
}

/** What to say when there is nothing to show. */
const problems = { tooNew: ['tooNew', 'tooNewAbout'], inApp: ['inApp', 'inAppAbout'], gone: ['gone', 'goneAbout'], offline: ['offline', 'offlineAbout'] };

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
    ? [make('h1', { textContent: say((problems[problem] ?? ['damaged'])[0]) }), make('p', { className: 'voice', textContent: say((problems[problem] ?? ['', 'damagedAbout'])[1]) }), door()]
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
  const { hash } = location;
  if (hash.length < 2) return location.replace(language === 'tr' ? `${root}tr/` : root);
  [message, problem, code] = [null, null, hash];
  try {
    if (isShort(hash)) code = await fetchLetter(hash, texts.cloud);
    message = await read(code);
  } catch (error) { problem = error.message; }
  if (hash === location.hash) show();
}
document.querySelector('#language').addEventListener('click', () => { language = language === 'tr' ? 'en' : 'tr'; show(); });
addEventListener('hashchange', open);
open();

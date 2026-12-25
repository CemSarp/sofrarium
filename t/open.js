// Leads from a link into the app. What was sent stands behind the # of the address, or waits sealed in iCloud with its
// key behind the #. Browsers keep that part to themselves, and this page only hands it on to the app.
const parts = [...document.querySelectorAll('main > [lang]')], other = document.querySelector('#language');
const isPhone = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
let language = navigator.languages.map((one) => one.slice(0, 2)).find((one) => parts.some((part) => part.lang === one)) ?? document.documentElement.lang;

function show() {
  document.documentElement.lang = language;
  other.textContent = language === 'tr' ? 'English' : 'Türkçe';
  for (const part of parts) {
    part.hidden = part.lang !== language;
    const open = part.querySelector('.open'), canOpen = isPhone && location.hash.length > 1;
    open.href = `sofrarium://t/${location.hash.slice(1)}`;
    open.hidden = !canOpen;
    part.querySelector('.elsewhere').hidden = canOpen;
  }
}
other.addEventListener('click', () => { language = language === 'tr' ? 'en' : 'tr'; show(); });
addEventListener('hashchange', show);
show();

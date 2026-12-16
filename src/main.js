import '@fontsource-variable/manrope';
import '@m3e/web/theme';
import '@m3e/web/button';
import '@m3e/web/chips';
import '@m3e/web/dialog';
import '@m3e/web/form-field';
import '@m3e/web/icon-button';
import '@m3e/web/shape';
import './styles.css';
import { categories, fetchCatalog } from './catalog.js';
import { contacts } from './contacts.js';

const byId = (id) => document.getElementById(id);
const root = document.documentElement;
const theme = byId('site-theme');
const themeToggle = byId('theme-toggle');
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
const currentTheme = () => root.dataset.theme ?? (systemTheme.matches ? 'dark' : 'light');

function syncTheme() {
  const dark = currentTheme() === 'dark';
  theme.setAttribute('scheme', dark ? 'dark' : 'light');
  themeToggle.setAttribute('aria-label', dark ? 'Включить светлую тему' : 'Включить тёмную тему');
  themeToggle.querySelector('use').setAttribute('href', dark ? '#sun' : '#moon');
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).backgroundColor;
}

themeToggle.addEventListener('click', () => {
  root.dataset.theme = currentTheme() === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem('3d-pen-theme', root.dataset.theme);
  } catch { /* The current page can still switch themes. */ }
  syncTheme();
});

systemTheme.addEventListener('change', () => {
  if (!root.dataset.theme) syncTheme();
});
syncTheme();

const content = byId('content');
const navLinks = document.querySelectorAll('.site-nav a');
const routes = new Map([['#home', 'hero-title'], ['#catalog', 'catalog-title'], ['#about', 'about-title'], ['#contacts', 'contact-title']]);
let routeFrame;

function navigate(route, { push = false, focus = false } = {}) {
  if (!routes.has(route)) route = '#home';
  if (push && location.hash !== route) history.pushState(null, '', route);
  for (const link of navLinks) {
    if (link.hash === route) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
  cancelAnimationFrame(routeFrame);
  routeFrame = requestAnimationFrame(() => {
    content.scrollTop = route === '#home' ? 0 : content.scrollTop + byId(route.slice(1)).getBoundingClientRect().top - content.getBoundingClientRect().top - 16;
    if (focus) byId(routes.get(route)).focus({ preventScroll: true });
  });
}

document.addEventListener('click', (event) => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.composedPath().find((node) => node.matches?.('a[href], m3e-button[href]'));
  const route = link?.getAttribute('href');
  if (!routes.has(route)) return;
  event.preventDefault();
  navigate(route, { push: true, focus: true });
});

window.addEventListener('hashchange', () => navigate(location.hash));
navigate(location.hash);

const pluralModels = new Intl.PluralRules('ru');
const cards = new Map();
const grid = byId('products');
const credits = byId('asset-credits');
let products;

function renderModel(model) {
  const card = byId('product-template').content.firstElementChild.cloneNode(true);
  if (model.tone) card.dataset.tone = model.tone;
  const image = card.querySelector('img');
  image.src = model.image;
  card.querySelector('.product-title').textContent = model.name;
  card.querySelector('.product-category').textContent = categories[model.category];
  card.querySelector('.product-description').textContent = model.description;
  card.querySelector('.product-spec').textContent = model.spec;
  const open = card.querySelector('.asset-open');
  open.setAttribute('aria-label', `Подробнее: ${model.name}`);
  open.addEventListener('click', () => showAsset(model, open));
  cards.set(model.id, card);
  grid.append(card);

  const item = document.createElement('li');
  const assetLink = document.createElement('a');
  assetLink.href = model.source;
  assetLink.textContent = model.name;
  item.append(assetLink, ` — ${model.author}`);
  credits.append(item);
}

const filters = [...document.querySelectorAll('m3e-filter-chip')];
const search = byId('model-search');
let category = 'all';
const normalize = (text) => text.toLocaleLowerCase('ru').replaceAll('ё', 'е').trim();

function filterCatalog() {
  if (!products) return;
  const words = normalize(search.value).split(/\s+/).filter(Boolean);
  let count = 0;
  for (const model of products) {
    const text = normalize(`${model.name} ${model.description} ${model.spec} ${categories[model.category]}`);
    const visible = (category === 'all' || model.category === category) && words.every((word) => text.includes(word));
    cards.get(model.id).hidden = !visible;
    if (visible) count++;
  }
  byId('model-count').textContent = `${count} ${{ one: 'модель', few: 'модели', many: 'моделей' }[pluralModels.select(count)]}`;
  byId('catalog-empty').hidden = count > 0;
}

async function loadCatalog() {
  const count = byId('model-count');
  const errorState = byId('catalog-error');
  const retrying = !errorState.hidden;
  errorState.hidden = true;
  grid.setAttribute('aria-busy', 'true');
  count.textContent = 'Загружаем модели…';
  try {
    products = await fetchCatalog();
    products.forEach(renderModel);
    filterCatalog();
    if (location.hash === '#about' || location.hash === '#contacts') navigate(location.hash);
    if (retrying) search.focus();
  } catch (error) {
    console.error('Ошибка загрузки каталога:', error);
    count.textContent = 'Каталог недоступен';
    errorState.hidden = false;
    if (retrying) byId('retry-catalog').focus();
  } finally {
    grid.removeAttribute('aria-busy');
  }
}

function selectCategory(value) {
  category = value;
  for (const chip of filters) chip.selected = chip.getAttribute('value') === value;
  filterCatalog();
}

for (const chip of filters) chip.addEventListener('change', () => selectCategory(chip.getAttribute('value')));
search.addEventListener('input', filterCatalog);
byId('reset-filters').addEventListener('click', () => {
  search.value = '';
  selectCategory('all');
  search.focus();
});
byId('retry-catalog').addEventListener('click', loadCatalog);
loadCatalog();

const emailButton = byId('contact-email');
function prepareEmail(model) {
  const subject = model ? `3D-Pen — ${model.name}` : '3D-Pen — заказ 3D-ассета';
  const body = `Здравствуйте! Хотелось бы обсудить 3D-ассет.\n\nОбъект:${model ? ` ${model.name}` : ''}\nГде будет использоваться:\nДвижок и формат файла:\nЛимит полигонов и размер текстур:\n\nРеференсы приложу к письму.`;
  emailButton.setAttribute('href', `mailto:${contacts.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
}
prepareEmail();
if (contacts.email) {
  emailButton.querySelector('span').textContent = 'Написать на почту';
  byId('contact-email-note').textContent = contacts.email;
}

for (const channel of ['telegram', 'vk', 'phone']) {
  if (!contacts[channel]) continue;
  const button = byId(`contact-${channel}`);
  const isPhone = channel === 'phone';
  button.setAttribute('href', isPhone ? `tel:${contacts.phone.replace(/[^+\d]/g, '')}` : contacts[channel]);
  if (isPhone) button.querySelector('span').textContent = contacts.phone;
  button.hidden = false;
}

const shareButton = byId('contact-share');
if (navigator.share || navigator.clipboard?.writeText) {
  if (!navigator.share) shareButton.querySelector('span').textContent = 'Скопировать ссылку';
  shareButton.hidden = false;
  shareButton.addEventListener('click', async () => {
    const url = new URL('#contacts', location.href).href;
    const status = byId('contact-status');
    status.hidden = true;
    try {
      if (navigator.share) {
        await navigator.share({ title: '3D-Pen — контакты', url });
        return;
      }
      await navigator.clipboard.writeText(url);
      status.textContent = 'Ссылка скопирована.';
    } catch (error) {
      if (error.name === 'AbortError') return;
      status.textContent = 'Не удалось поделиться. Ссылку можно скопировать из адресной строки.';
    }
    status.hidden = false;
  });
}

const modal = byId('asset-dialog');
let activeAsset;
let assetTrigger;
let requestingAsset = false;

function showAsset(model, trigger) {
  activeAsset = model;
  assetTrigger = trigger;
  const photo = byId('asset-photo');
  photo.src = model.image;
  photo.alt = model.name;
  byId('asset-reference').dataset.tone = model.tone ?? '';
  byId('asset-source').setAttribute('href', model.source);
  byId('asset-title').textContent = model.name;
  byId('asset-category').textContent = `${categories[model.category]} · ${model.spec}`;
  byId('asset-description').textContent = model.description;
  modal.show();
}

byId('asset-request').addEventListener('click', (event) => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  requestingAsset = true;
  modal.hide();
});

modal.addEventListener('closed', () => {
  if (requestingAsset) {
    prepareEmail(activeAsset);
    navigate('#contacts', { push: true, focus: true });
  } else {
    assetTrigger?.focus();
  }
  requestingAsset = false;
  activeAsset = undefined;
  assetTrigger = undefined;
});

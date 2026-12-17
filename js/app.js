'use strict';

const STORAGE_KEY = 'kodalibre.resume-builder';

const CONTACT_KEYS = ['name', 'title', 'email', 'phone', 'location', 'website', 'link'];
const ENTRY_KEYS = ['title', 'organization', 'location', 'start', 'end', 'details'];
const LISTS = {
  experience: { noun: 'Experience', heading: 'Work experience', title: 'Job title', organization: 'Company' },
  education: { noun: 'Education', heading: 'Education', title: 'Degree or course', organization: 'School' },
};
// Resumes saved before styles existed named one of three templates instead.
const OLD_TEMPLATES = { classic: 'finance', modern: 'tech', compact: 'general' };
const A4_HEIGHT_MM = 297;
const A4_WIDTH_PX = (210 * 96) / 25.4;

const $ = (selector) => document.querySelector(selector);
const form = $('#form');
const sheet = $('#sheet');
const previewPane = $('#preview');
const styleList = $('#style-list');

/* ---------- Data ---------- */

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const toText = (value) => (typeof value === 'string' || typeof value === 'number' ? String(value) : '');

function pickText(source, keys) {
  const from = isObject(source) ? source : {};
  return Object.fromEntries(keys.map((key) => [key, toText(from[key])]));
}

// Turns any object into a complete, well-typed resume. Unknown fields are dropped.
function normalize(data) {
  const entries = (list) =>
    (Array.isArray(list) ? list : []).filter(isObject).map((entry) => pickText(entry, ENTRY_KEYS));
  const style = data.style ?? OLD_TEMPLATES[data.template];
  return {
    style: Object.hasOwn(STYLES, style) ? style : 'general',
    contact: pickText(data.contact, CONTACT_KEYS),
    summary: toText(data.summary),
    experience: entries(data.experience),
    education: entries(data.education),
    skills: toText(data.skills),
    languages: toText(data.languages),
  };
}

function emptyResume(style) {
  return normalize({ style, experience: [{}], education: [{}] });
}

const entryHasContent = (entry) => ENTRY_KEYS.some((key) => entry[key].trim());

function hasContent(data) {
  return Boolean(
    CONTACT_KEYS.some((key) => data.contact[key].trim()) ||
    data.summary.trim() || data.skills.trim() || data.languages.trim() ||
    data.experience.some(entryHasContent) || data.education.some(entryHasContent)
  );
}

/* ---------- Storage ---------- */

function load() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return normalize(JSON.parse(saved));
  } catch (error) {
    console.warn('Could not load the saved resume.', error);
    showMessage('Your saved resume could not be loaded, so you are starting with an empty one.', true);
  }
  return emptyResume();
}

function save() {
  const state = $('#save-state');
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(resume));
    state.textContent = 'Saved in this browser.';
    state.classList.remove('error');
  } catch (error) {
    console.warn('Autosave failed.', error);
    state.textContent = 'Autosave is not working. Save as PDF before you leave.';
    state.classList.add('error');
  }
}

/* ---------- Small helpers ---------- */

function showMessage(text, isError = false) {
  const message = $('#message');
  message.textContent = text;
  message.classList.toggle('error', isError);
}

// Strings passed as children become text nodes, so user input is never parsed as HTML.
function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter(Boolean));
  return node;
}

function fileBaseName() {
  const name = resume.contact.name.trim().replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '').replace(/\s+/g, '-');
  return name ? `${name}-resume` : 'resume';
}

/* ---------- Form ---------- */

function createEntry(listName, entry, index, count) {
  const labels = LISTS[listName];
  const position = `${labels.noun} ${index + 1}`;

  const field = (key, labelText, className) => {
    const input = document.createElement(key === 'details' ? 'textarea' : 'input');
    if (key === 'details') input.rows = 4;
    else input.type = 'text';
    input.dataset.key = key;
    input.value = entry[key];
    return el('label', className, `${labelText} `, input);
  };

  const button = (action, text, disabled) => {
    const node = el('button', action === 'remove' ? 'danger' : '', text);
    node.type = 'button';
    node.dataset.action = action;
    node.disabled = disabled;
    node.setAttribute('aria-label', `${text}: ${position}`);
    return node;
  };

  const fieldset = el('fieldset', 'entry-form',
    el('legend', '', position),
    el('div', 'fields',
      field('title', labels.title),
      field('organization', labels.organization),
      field('location', 'Location', 'wide'),
      field('start', 'Start date'),
      field('end', 'End date'),
      field('details', 'Details, one bullet point per line', 'wide')),
    el('div', 'entry-actions',
      button('up', 'Move up', index === 0),
      button('down', 'Move down', index === count - 1),
      button('remove', 'Remove', false)));
  fieldset.dataset.list = listName;
  fieldset.dataset.index = index;
  return fieldset;
}

function renderList(listName) {
  const entries = resume[listName];
  $(`#${listName}-list`).replaceChildren(
    ...entries.map((entry, index) => createEntry(listName, entry, index, entries.length)));
}

function readField(path) {
  return path.split('.').reduce((value, key) => value[key], resume);
}

function renderForm() {
  for (const input of form.querySelectorAll('[data-field]')) input.value = readField(input.dataset.field);
  Object.keys(LISTS).forEach(renderList);
}

function focusEntry(listName, index, selector) {
  $(`#${listName}-list`).children[index].querySelector(selector).focus();
}

function handleEntryAction(button) {
  const fieldset = button.closest('.entry-form');
  const listName = fieldset.dataset.list;
  const index = Number(fieldset.dataset.index);
  const entries = resume[listName];
  const { noun } = LISTS[listName];
  const action = button.dataset.action;

  if (action === 'remove') {
    if (entryHasContent(entries[index]) && !confirm(`Remove ${noun} ${index + 1}? This cannot be undone.`)) return;
    entries.splice(index, 1);
    renderList(listName);
    if (entries.length) focusEntry(listName, Math.min(index, entries.length - 1), 'input');
    else $(`[data-add="${listName}"]`).focus();
    showMessage(`${noun} ${index + 1} removed.`);
  } else {
    const target = action === 'up' ? index - 1 : index + 1;
    [entries[index], entries[target]] = [entries[target], entries[index]];
    renderList(listName);
    // At either end of the list the same button is disabled, so focus the opposite one.
    const atEnd = target === (action === 'up' ? 0 : entries.length - 1);
    const opposite = action === 'up' ? 'down' : 'up';
    focusEntry(listName, target, `[data-action="${atEnd ? opposite : action}"]`);
    showMessage(`${noun} moved to position ${target + 1} of ${entries.length}.`);
  }
  update();
}

/* ---------- Preview ---------- */

const lines = (text) => text.split('\n').map((line) => line.trim()).filter(Boolean);
const commaList = (text) => text.split(/[,\n]/).map((item) => item.trim()).filter(Boolean).join(', ');
const joinFilled = (parts, separator) => parts.map((part) => part.trim()).filter(Boolean).join(separator);

// Returns a safe http(s) address, or null when the text is not a web link.
function webUrl(text) {
  if (/\s/.test(text)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    return url.hostname.includes('.') && !url.username ? url.href : null;
  } catch {
    return null; // Not a web address, so it is shown as plain text.
  }
}

function contactItem(key, text) {
  let href = null;
  if (key === 'email' && /^[^\s@?&]+@[^\s@?&]+$/.test(text)) href = `mailto:${text}`;
  if (key === 'phone' && /^[+\d\s().-]+$/.test(text)) href = `tel:${text.replace(/[^+\d]/g, '')}`;
  if (key === 'website' || key === 'link') href = webUrl(text);
  if (!href) return el('li', '', text);
  const link = el('a', '', text.replace(/^https?:\/\//i, ''));
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return el('li', '', link);
}

function resumeHeader({ contact }) {
  const items = ['email', 'phone', 'location', 'website', 'link']
    .map((key) => [key, contact[key].trim()])
    .filter(([, text]) => text)
    .map(([key, text]) => contactItem(key, text));
  const name = contact.name.trim();
  const title = contact.title.trim();
  if (!name && !title && !items.length) return null;
  return el('header', 'r-header',
    name && el('h1', '', name),
    title && el('p', 'r-title', title),
    items.length && el('ul', 'r-contact', ...items));
}

function resumeSection(heading, ...content) {
  return el('section', 'r-section', el('h2', '', heading), ...content);
}

function resumeEntry(entry) {
  const title = entry.title.trim();
  const place = joinFilled([entry.organization, entry.location], ', ');
  const dates = joinFilled([entry.start, entry.end], ' – ');
  const bullets = lines(entry.details);
  return el('div', 'r-entry',
    el('div', 'r-entry-head',
      (title || place) && el('h3', '', title || place),
      title && place && el('p', 'r-place', place),
      dates && el('p', 'r-dates', dates)),
    bullets.length && el('ul', 'r-bullets', ...bullets.map((line) => el('li', '', line))));
}

function renderSheet(node, data) {
  const parts = [];
  if (hasContent(data)) {
    parts.push(resumeHeader(data));
    const summary = lines(data.summary);
    if (summary.length) parts.push(resumeSection('Summary', ...summary.map((line) => el('p', '', line))));
    for (const listName of Object.keys(LISTS)) {
      const entries = data[listName].filter(entryHasContent);
      if (entries.length) parts.push(resumeSection(LISTS[listName].heading, ...entries.map(resumeEntry)));
    }
    const skills = commaList(data.skills);
    if (skills) parts.push(resumeSection('Skills', el('p', '', skills)));
    const languages = commaList(data.languages);
    if (languages) parts.push(resumeSection('Languages', el('p', '', languages)));
  } else {
    parts.push(el('p', 'r-empty no-print', 'Your resume appears here as you type. Choose “Load example” to see a finished one.'));
  }
  node.replaceChildren(...parts.filter(Boolean));
  node.className = `sheet style-${data.style}`;
  node.style.setProperty('--page-margin', `${STYLES[data.style].marginMm}mm`);
}

function renderPreview() {
  renderSheet(sheet, resume);
  const margin = repeatsPadding ? '0' : `${STYLES[resume.style].marginMm}mm`;
  $('#page-style').textContent = `@page { size: A4; margin: ${margin}; }`;
  $('#style-name').textContent = STYLES[resume.style].name;
  layoutPreview();
}

// Browsers that repeat padding on every printed page can use a zero page margin,
// which keeps the browser's own date and URL off the PDF. Others get a normal page margin.
const repeatsPadding = CSS.supports('box-decoration-break', 'clone');
document.documentElement.classList.toggle('page-margins', !repeatsPadding);

function layoutPreview() {
  if (!previewPane.clientWidth) return; // Not on screen: laid out when it appears.
  const paneStyle = getComputedStyle(previewPane);
  const available = previewPane.clientWidth - parseFloat(paneStyle.paddingLeft) - parseFloat(paneStyle.paddingRight);
  sheet.style.setProperty('--zoom', Math.min(1, available / A4_WIDTH_PX));

  const first = sheet.firstElementChild?.getBoundingClientRect();
  const last = sheet.lastElementChild?.getBoundingClientRect();
  const pixelsPerMm = sheet.getBoundingClientRect().width / 210;
  const contentMm = first ? (last.bottom - first.top) / pixelsPerMm : 0;
  const pages = Math.max(1, Math.ceil(contentMm / (A4_HEIGHT_MM - 2 * STYLES[resume.style].marginMm)));
  $('#page-count').textContent = pages === 1 ? 'About 1 page.' : `About ${pages} pages.`;
}

/* ---------- Screens ---------- */

// "#styles" is the style picker and "#editor" the editor, so the Back button moves between them.
function showScreen(screen) {
  for (const node of document.querySelectorAll('[data-screen]')) node.hidden = node.dataset.screen !== screen;
  if (screen === 'picker') renderPicker();
}

function currentScreen() {
  return $('#picker').hidden ? 'editor' : 'picker';
}

function styleCard(id) {
  const { name, description } = STYLES[id];
  const page = document.createElement('article');
  renderSheet(page, normalize({ ...EXAMPLE_RESUME, style: id }));
  const thumb = el('div', 'thumb', page);
  thumb.inert = true; // A picture of the style: its links and headings are not part of the page.
  const button = el('button', '', name);
  button.type = 'button';
  button.dataset.style = id;
  return el('li', 'card', thumb, el('h3', 'card-title', button), el('p', 'card-text', description));
}

function renderPicker() {
  const started = hasContent(resume);
  $('#back-to-editor').hidden = !started;
  for (const button of styleList.querySelectorAll('[data-style]')) {
    if (started && button.dataset.style === resume.style) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  }
}

styleList.append(...Object.keys(STYLES).map(styleCard));
new ResizeObserver(() => {
  const width = styleList.querySelector('.thumb').clientWidth;
  if (width) styleList.style.setProperty('--thumb-scale', width / A4_WIDTH_PX);
}).observe(styleList);

styleList.addEventListener('click', ({ target }) => {
  if (!target.dataset.style) return;
  resume.style = target.dataset.style;
  update();
  location.hash = '#editor';
});

window.addEventListener('hashchange', () => {
  const screen = { '#styles': 'picker', '#editor': 'editor' }[location.hash];
  if (!screen) return; // "#preview" is the skip link.
  if (screen === 'picker') showMessage('');
  showScreen(screen);
  $(`main[data-screen="${screen}"] h2`).focus();
});

/* ---------- Actions ---------- */

function update() {
  renderPreview();
  save();
}

function replaceResume(next) {
  resume = next;
  renderForm();
  update();
}

function confirmReplace() {
  return !hasContent(resume) || confirm('This replaces everything you have entered so far. Continue?');
}

/* ---------- LinkedIn ---------- */

const linkedInDialog = $('#linkedin-dialog');

function showLinkedInStatus(text, isError = false) {
  const status = $('#linkedin-status');
  status.textContent = text;
  status.classList.toggle('error', isError);
}

async function importLinkedIn(file) {
  showLinkedInStatus('Reading the file…');
  try {
    const data = await readLinkedInPdf(file);
    if (!linkedInDialog.open) return; // Cancelled in the meantime.
    if (!confirmReplace()) {
      showLinkedInStatus('Nothing was changed.');
      return;
    }
    for (const listName of Object.keys(LISTS)) if (!data[listName].length) data[listName] = [{}];
    replaceResume(normalize({ ...data, style: resume.style }));
    linkedInDialog.close();
    const next = currentScreen() === 'picker' ? 'Choose a style, then check' : 'Check';
    showMessage(`Filled in from LinkedIn. ${next} every field, because some may be missing or in the wrong place. LinkedIn's PDF only includes your top skills.`);
    renderPicker();
  } catch (error) {
    if (!(error instanceof LinkedInError)) console.error('LinkedIn import failed.', error);
    const reason = error instanceof LinkedInError ? error.message : 'Something in this file could not be understood.';
    showLinkedInStatus(`${reason} Your resume was not changed.`, true);
  }
}

for (const button of document.querySelectorAll('[data-linkedin]')) {
  button.addEventListener('click', () => {
    showLinkedInStatus('');
    linkedInDialog.showModal();
  });
}

$('#linkedin-close').addEventListener('click', () => linkedInDialog.close());
$('#linkedin-file').addEventListener('change', ({ target }) => {
  const [file] = target.files;
  if (file) importLinkedIn(file);
  target.value = ''; // Allows choosing the same file again.
});

/* ---------- Form events ---------- */

form.addEventListener('submit', (event) => event.preventDefault());

form.addEventListener('input', ({ target }) => {
  if (target.dataset.field) {
    const path = target.dataset.field.split('.');
    const key = path.pop();
    (path.length ? resume[path[0]] : resume)[key] = target.value;
  } else if (target.dataset.key) {
    const { list, index } = target.closest('.entry-form').dataset;
    resume[list][index][target.dataset.key] = target.value;
  }
  update();
});

form.addEventListener('click', ({ target }) => {
  if (target.dataset.action) handleEntryAction(target);
  const listName = target.dataset.add;
  if (listName) {
    resume[listName].push(pickText({}, ENTRY_KEYS));
    renderList(listName);
    focusEntry(listName, resume[listName].length - 1, 'input');
    update();
  }
});

$('#load-example').addEventListener('click', () => {
  if (!confirmReplace()) return;
  replaceResume(normalize({ ...EXAMPLE_RESUME, style: resume.style }));
  showMessage('Example loaded.');
});

$('#clear').addEventListener('click', () => {
  if (!confirm('Clear the whole resume? This cannot be undone.')) return;
  replaceResume(emptyResume(resume.style));
  showMessage('Resume cleared.');
});

$('#print').addEventListener('click', () => {
  if (!hasContent(resume)) {
    showMessage('Your resume is empty. Add some details first.', true);
    return;
  }
  showMessage('In the print dialog, choose “Save as PDF” as the printer.');
  window.print();
});

// Browsers suggest the page title as the PDF file name.
const appTitle = document.title;
window.addEventListener('beforeprint', () => { document.title = fileBaseName(); });
window.addEventListener('afterprint', () => { document.title = appTitle; });

/* ---------- Start ---------- */

let resume = load();
renderForm();
renderPreview();
// A saved resume opens in the editor. Everyone else chooses a style first.
const firstScreen = hasContent(resume) ? 'editor' : 'picker';
history.replaceState(null, '', firstScreen === 'editor' ? '#editor' : '#styles');
showScreen(firstScreen);
new ResizeObserver(layoutPreview).observe(previewPane);

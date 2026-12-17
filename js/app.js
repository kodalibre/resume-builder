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
const PHOTO_URL = /^data:image\/(jpeg|svg\+xml)[;,]/;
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
    photo: PHOTO_URL.test(data.photo) ? data.photo : '',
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
    data.photo || data.summary.trim() || data.skills.trim() || data.languages.trim() ||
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

const isEntryPath = (path) => Object.hasOwn(LISTS, path.split('.')[0]);

// A path such as "contact.name" or "experience.0.title" names one field, in the form and in the preview.
function readField(path) {
  return path.split('.').reduce((value, key) => value[key], resume);
}

function writeField(path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  keys.reduce((parent, key) => parent[key], resume)[last] = value;
}

function inputPath(input) {
  if (input.dataset.field) return input.dataset.field;
  if (!input.dataset.key) return null;
  const { list, index } = input.closest('.entry-form').dataset;
  return `${list}.${index}.${input.dataset.key}`;
}

function inputFor(path) {
  if (!isEntryPath(path)) return form.querySelector(`[data-field="${path}"]`);
  const [list, index, key] = path.split('.');
  return $(`#${list}-list`).children[index]?.querySelector(`[data-key="${key}"]`);
}

function renderForm() {
  for (const input of form.querySelectorAll('[data-field]')) input.value = readField(input.dataset.field);
  Object.keys(LISTS).forEach(renderList);
  renderPhotoField();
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
    if (entryHasContent(entries[index]) && !confirm(`Remove ${noun} ${index + 1}? You can undo this until you close the page.`)) return;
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
const commaItems = (text) => text.split(/[,\n]/).map((item) => item.trim()).filter(Boolean);

// Marks a node as showing one field, which makes it editable in the preview. A field that is a list
// has one node per item.
function bind(node, path) {
  node.dataset.path = path;
  return node;
}

// Puts the filled fields of an entry side by side.
function joinFields(entry, path, keys, separator) {
  const spans = keys.filter((key) => entry[key].trim())
    .map((key) => bind(el('span', '', entry[key].trim()), `${path}.${key}`));
  return spans.flatMap((span, index) => (index ? [separator, span] : [span]));
}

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

function photoImage(data) {
  if (!data.photo || !STYLES[data.style].photo) return null;
  const image = el('img', 'r-photo');
  image.src = data.photo;
  image.alt = '';
  return image;
}

function contactList({ contact }) {
  const items = ['email', 'phone', 'location', 'website', 'link']
    .filter((key) => contact[key].trim())
    .map((key) => bind(contactItem(key, contact[key].trim()), `contact.${key}`));
  return items.length ? el('ul', 'r-contact', ...items) : null;
}

function resumeHeader({ contact }, ...extra) {
  const name = contact.name.trim();
  const title = contact.title.trim();
  if (!name && !title && !extra.some(Boolean)) return null;
  const [photo, contacts] = extra;
  return el('header', 'r-header',
    photo,
    el('div', 'r-identity',
      name && bind(el('h1', '', name), 'contact.name'),
      title && bind(el('p', 'r-title', title), 'contact.title'),
      contacts));
}

function resumeSection(heading, ...content) {
  return el('section', 'r-section', el('h2', '', heading), ...content);
}

function resumeEntry(entry, path) {
  const title = entry.title.trim();
  const place = joinFields(entry, path, ['organization', 'location'], ', ');
  const dates = joinFields(entry, path, ['start', 'end'], ' – ');
  const bullets = lines(entry.details);
  return el('div', 'r-entry',
    el('div', 'r-entry-head',
      title ? el('h3', '', bind(el('span', '', title), `${path}.title`)) : place.length && el('h3', '', ...place),
      title && place.length && el('p', 'r-place', ...place),
      dates.length && el('p', 'r-dates', ...dates)),
    bullets.length && el('ul', 'r-bullets', ...bullets.map((line) => bind(el('li', '', line), `${path}.details`))));
}

function commaSection(heading, data, path) {
  const items = commaItems(data[path]);
  if (!items.length) return null;
  return resumeSection(heading, STYLES[data.style].sidebar
    ? el('ul', 'r-items', ...items.map((item) => bind(el('li', '', item), path)))
    : bind(el('p', '', items.join(', ')), path));
}

function resumeParts(data) {
  const summary = lines(data.summary);
  const story = [
    summary.length && resumeSection('Summary', ...summary.map((line) => bind(el('p', '', line), 'summary'))),
    ...Object.keys(LISTS).map((listName) => {
      const entries = data[listName]
        .map((entry, index) => entryHasContent(entry) && resumeEntry(entry, `${listName}.${index}`))
        .filter(Boolean);
      return entries.length && resumeSection(LISTS[listName].heading, ...entries);
    }),
  ];
  const lists = [commaSection('Skills', data, 'skills'), commaSection('Languages', data, 'languages')];
  const photo = photoImage(data);
  const contacts = contactList(data);
  if (!STYLES[data.style].sidebar) return [resumeHeader(data, photo, contacts), ...story, ...lists];
  // The main column comes first, so that software reading the PDF finds the name and the jobs first.
  return [
    el('div', 'r-main', resumeHeader(data), ...story),
    el('div', 'r-side', photo, contacts && resumeSection('Contact', contacts), ...lists),
  ];
}

function renderSheet(node, data) {
  const parts = hasContent(data)
    ? resumeParts(data)
    : [el('p', 'r-empty no-print', 'Your resume appears here as you type. Choose “Load example” to see a finished one.')];
  const oldPhoto = node.querySelector('.r-photo');
  node.replaceChildren(...parts.filter(Boolean));
  // Keeping the same image avoids a flicker at every keystroke.
  const photo = node.querySelector('.r-photo');
  if (oldPhoto && photo?.src === oldPhoto.src) photo.replaceWith(oldPhoto);
  node.className = `sheet style-${data.style}`;
  node.classList.toggle('is-empty', !hasContent(data));
  node.style.setProperty('--page-margin', `${STYLES[data.style].marginMm}mm`);
}

function renderPreview() {
  renderSheet(sheet, resume);
  for (const node of sheet.querySelectorAll('[data-path]')) {
    node.setAttribute('contenteditable', 'plaintext-only');
    node.spellcheck = false;
  }
  const { name, marginMm, photo } = STYLES[resume.style];
  $('#page-style').textContent = `@page { size: A4; margin: ${repeatsPadding ? '0' : `${marginMm}mm`}; }`;
  $('#style-name').textContent = name;
  $('#photo-note').hidden = photo;
  $('#photo-note').textContent = `The ${name} style does not show a photo.`;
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

  const boxes = [...sheet.children].map((node) => node.getBoundingClientRect());
  const top = Math.min(...boxes.map((box) => box.top));
  const bottom = Math.max(...boxes.map((box) => box.bottom));
  const pixelsPerMm = sheet.getBoundingClientRect().width / 210;
  const contentMm = (bottom - top) / pixelsPerMm;
  const pages = Math.max(1, Math.ceil(contentMm / (A4_HEIGHT_MM - 2 * STYLES[resume.style].marginMm)));
  $('#page-count').textContent = pages === 1 ? 'About 1 page.' : `About ${pages} pages.`;
}

/* ---------- Editing in the preview ---------- */

const previewNodes = (path) => [...sheet.querySelectorAll(`[data-path="${path}"]`)];
// Browsers type a non-breaking space at the end of a line.
const typedText = (node) => node.textContent.replace(/[\u00a0\n]/g, ' ');
const isLineList = (path) => path === 'summary' || path.endsWith('.details');
const isItem = (node) => isLineList(node.dataset.path) || Boolean(node.closest('.r-items'));

// Start and end of the selection, as positions in the text of the node.
function selectionIn(node) {
  const range = getSelection().getRangeAt(0);
  const before = range.cloneRange();
  before.selectNodeContents(node);
  before.setEnd(range.startContainer, range.startOffset);
  const start = before.toString().length;
  return { start, end: start + range.toString().length };
}

function placeCaret(node, offset) {
  node.focus();
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  let rest = offset;
  while (walker.nextNode()) {
    const { length } = walker.currentNode;
    if (rest <= length) {
      getSelection().collapse(walker.currentNode, rest);
      return;
    }
    rest -= length;
  }
  getSelection().selectAllChildren(node);
  getSelection().collapseToEnd();
}

// Saves what was typed in the preview. The preview itself is left alone, to keep the caret in place.
function commitPreview(path) {
  const nodes = previewNodes(path);
  const value = nodes.length === 1
    ? typedText(nodes[0])
    : nodes.map(typedText).filter((text) => text.trim()).join(isLineList(path) ? '\n' : ', ');
  writeField(path, value);
  inputFor(path).value = value;
  layoutPreview();
  save();
  record(path);
}

// Replaces the selection. In lists, every new line becomes a new item.
function insertInPreview(node, text) {
  const { start, end } = selectionIn(node);
  const before = typedText(node).slice(0, start);
  const after = typedText(node).slice(end);
  const pieces = isItem(node) ? text.split(/\r?\n/) : [text.replace(/\s*\r?\n\s*/g, ' ')];
  const offset = (pieces.length === 1 ? before.length : 0) + pieces.at(-1).length;
  pieces[0] = before + pieces[0];
  pieces[pieces.length - 1] += after;
  node.textContent = pieces[0];
  let last = node;
  for (const piece of pieces.slice(1)) {
    const next = node.cloneNode(false);
    next.textContent = piece;
    last.after(next);
    last = next;
  }
  placeCaret(last, offset);
  commitPreview(node.dataset.path);
}

sheet.addEventListener('input', ({ target, isComposing }) => {
  if (!target.dataset.path) return;
  if (!target.textContent && !isComposing) target.replaceChildren(); // Browsers leave a line break behind.
  commitPreview(target.dataset.path);
});

sheet.addEventListener('beforeinput', (event) => {
  if (['insertParagraph', 'insertLineBreak'].includes(event.inputType)) {
    event.preventDefault();
    if (isItem(event.target)) insertInPreview(event.target, '\n');
  } else if (event.inputType === 'insertFromDrop') {
    event.preventDefault();
  }
});

sheet.addEventListener('paste', (event) => {
  const node = event.target.closest('[data-path]');
  if (!node) return;
  event.preventDefault();
  insertInPreview(node, event.clipboardData.getData('text/plain').trim());
});

// Backspace at the start of a list item joins it to the one before.
sheet.addEventListener('keydown', (event) => {
  const node = event.target;
  if (event.key !== 'Backspace' || event.isComposing || !node.dataset.path || !isItem(node)) return;
  const { start, end } = selectionIn(node);
  const previous = node.previousElementSibling;
  if (start || end || previous?.dataset.path !== node.dataset.path) return;
  event.preventDefault();
  const offset = previous.textContent.length;
  previous.textContent += node.textContent;
  node.remove();
  placeCaret(previous, offset);
  commitPreview(previous.dataset.path);
});

// A field that was emptied disappears once the caret leaves it.
sheet.addEventListener('focusout', ({ target }) => {
  if (!target.dataset.path || target.textContent.trim()) return;
  setTimeout(() => {
    if (target.isConnected && document.activeElement !== target) keepingFocus(renderPreview);
  });
});

/* ---------- Undo and redo ---------- */

const UNDO_STEPS = 100;
const past = [];
const future = [];
let present = null; // The resume as JSON, as of the last recorded change.
let lastEdit = { path: null, time: 0 };

function showHistory() {
  $('#undo').disabled = !past.length;
  $('#redo').disabled = !future.length;
}

// Quick typing in one field counts as a single step.
function record(path = null) {
  const next = JSON.stringify(resume);
  if (next === present) return;
  const sameEdit = path && path === lastEdit.path && Date.now() - lastEdit.time < 800;
  if (!sameEdit) past.push(present);
  if (past.length > UNDO_STEPS) past.shift();
  future.length = 0;
  present = next;
  lastEdit = { path, time: Date.now() };
  showHistory();
}

function travel(from, to) {
  if (!from.length) return;
  to.push(present);
  present = from.pop();
  lastEdit = { path: null, time: 0 };
  keepingFocus(() => {
    resume = normalize(JSON.parse(present));
    renderForm();
    renderPreview();
  });
  save();
  showHistory();
}

const undo = () => travel(past, future);
const redo = () => travel(future, past);

// Redraws, then puts the caret back in the same field, after the text that changed.
function keepingFocus(redraw) {
  const active = document.activeElement;
  const inPreview = sheet.contains(active) && active.dataset.path;
  const path = inPreview || (form.contains(active) && inputPath(active));
  if (!path) {
    redraw();
    return;
  }
  const index = inPreview ? previewNodes(path).indexOf(active) : 0;
  const read = (node) => (inPreview ? node.textContent : node.value);
  const before = read(active);
  const caret = inPreview ? selectionIn(active).end : active.selectionEnd;
  redraw();
  const node = inPreview ? previewNodes(path)[index] : inputFor(path);
  if (!node) return;
  const after = read(node);
  let same = 0;
  while (same < Math.min(before.length, after.length) && before.at(-1 - same) === after.at(-1 - same)) same++;
  const offset = before === after ? caret : after.length - same;
  if (inPreview) {
    placeCaret(node, offset);
  } else {
    node.focus();
    if (node.type !== 'email') node.setSelectionRange(offset, offset); // Not allowed on email fields.
  }
}

const canTravel = () => currentScreen() === 'editor' && !linkedInDialog.open;

document.addEventListener('keydown', (event) => {
  if (!(event.ctrlKey || event.metaKey) || event.altKey || !canTravel()) return;
  const key = event.key.toLowerCase();
  if (key !== 'z' && key !== 'y') return;
  event.preventDefault();
  if (key === 'y' || event.shiftKey) redo();
  else undo();
});

// Undo and Redo from the browser's own menus.
document.addEventListener('beforeinput', (event) => {
  if (!['historyUndo', 'historyRedo'].includes(event.inputType)) return;
  event.preventDefault();
  if (event.inputType === 'historyUndo') undo();
  else redo();
});

$('#undo').addEventListener('click', undo);
$('#redo').addEventListener('click', redo);

/* ---------- Photo ---------- */

const PHOTO_SIZE = 480;

// Crops the picture to a square and shrinks it, so that it fits in the browser's storage.
async function readPhoto(file) {
  const picture = await createImageBitmap(file);
  const side = Math.min(picture.width, picture.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PHOTO_SIZE;
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
  // In tall pictures the face is usually above the middle.
  context.drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 4, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
  picture.close();
  return canvas.toDataURL('image/jpeg', 0.88);
}

function renderPhotoField() {
  const image = $('#photo-preview');
  image.hidden = !resume.photo;
  if (resume.photo) image.src = resume.photo;
  else image.removeAttribute('src');
  $('#photo-choose').textContent = resume.photo ? 'Change photo' : 'Add photo';
  $('#photo-remove').hidden = !resume.photo;
}

function setPhoto(photo) {
  resume.photo = photo;
  renderPhotoField();
  update();
}

$('#photo-choose').addEventListener('click', () => $('#photo-file').click());
$('#photo-remove').addEventListener('click', () => {
  setPhoto('');
  $('#photo-choose').focus();
});
sheet.addEventListener('click', ({ target }) => {
  if (target.matches('.r-photo')) $('#photo-file').click();
});
$('#photo-file').addEventListener('change', async ({ target }) => {
  const [file] = target.files;
  target.value = ''; // Allows choosing the same file again.
  if (!file) return;
  try {
    setPhoto(await readPhoto(file));
    showMessage('');
  } catch (error) {
    console.warn('Could not read the photo.', error);
    showMessage('That picture could not be read. Use a JPEG or PNG file.', true);
  }
});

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

// The path is given while typing in a field, see record().
function update(path) {
  renderPreview();
  save();
  record(path);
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
    replaceResume(normalize({ ...data, style: resume.style, photo: resume.photo }));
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
  const path = inputPath(target);
  if (!path) return;
  writeField(path, target.value);
  update(path);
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
  if (!confirm('Clear the whole resume? You can undo this until you close the page.')) return;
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
window.addEventListener('beforeprint', () => {
  document.title = fileBaseName();
  keepingFocus(renderPreview); // Refreshes links and drops fields that were just emptied.
});
window.addEventListener('afterprint', () => { document.title = appTitle; });

/* ---------- Start ---------- */

let resume = load();
present = JSON.stringify(resume);
renderForm();
renderPreview();
// A saved resume opens in the editor. Everyone else chooses a style first.
const firstScreen = hasContent(resume) ? 'editor' : 'picker';
history.replaceState(null, '', firstScreen === 'editor' ? '#editor' : '#styles');
showScreen(firstScreen);
new ResizeObserver(layoutPreview).observe(previewPane);

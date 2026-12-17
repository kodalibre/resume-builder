'use strict';

const STORAGE_KEY = 'kodalibre.resume-builder';
const FORMAT = 'kodalibre-resume';
const VERSION = 1;

const CONTACT_KEYS = ['name', 'title', 'email', 'phone', 'location', 'website', 'link'];
const ENTRY_KEYS = ['title', 'organization', 'location', 'start', 'end', 'details'];
const LISTS = {
  experience: { noun: 'Experience', heading: 'Work experience', title: 'Job title', organization: 'Company' },
  education: { noun: 'Education', heading: 'Education', title: 'Degree or course', organization: 'School' },
};
const TEMPLATE_MARGINS_MM = { classic: 18, modern: 16, compact: 12 };
const PAPERS = {
  a4: { css: 'A4', width: 210, height: 297 },
  letter: { css: 'letter', width: 215.9, height: 279.4 },
};

const $ = (selector) => document.querySelector(selector);
const form = $('#form');
const sheet = $('#sheet');
const previewPane = $('#preview');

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
  return {
    format: FORMAT,
    version: VERSION,
    template: Object.hasOwn(TEMPLATE_MARGINS_MM, data.template) ? data.template : 'classic',
    paper: Object.hasOwn(PAPERS, data.paper) ? data.paper : 'a4',
    contact: pickText(data.contact, CONTACT_KEYS),
    summary: toText(data.summary),
    experience: entries(data.experience),
    education: entries(data.education),
    skills: toText(data.skills),
    languages: toText(data.languages),
  };
}

function emptyResume(settings = {}) {
  return normalize({ ...settings, experience: [{}], education: [{}] });
}

// Throws an Error with a user-facing message if the text is not a resume file.
function parseResumeFile(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  if (!isObject(data) || data.format !== FORMAT) {
    throw new Error('That file was not exported from Resume Builder.');
  }
  if (data.version !== VERSION) {
    throw new Error('That file uses a version of the format this app cannot read.');
  }
  return normalize(data);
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
    if (saved) return parseResumeFile(saved);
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
    state.textContent = 'Autosave is not working. Use Export data to keep a copy.';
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
  $(`input[name="template"][value="${resume.template}"]`).checked = true;
  $('#paper').value = resume.paper;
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

function renderPreview() {
  const parts = [];
  if (hasContent(resume)) {
    parts.push(resumeHeader(resume));
    const summary = lines(resume.summary);
    if (summary.length) parts.push(resumeSection('Summary', ...summary.map((line) => el('p', '', line))));
    for (const listName of Object.keys(LISTS)) {
      const entries = resume[listName].filter(entryHasContent);
      if (entries.length) parts.push(resumeSection(LISTS[listName].heading, ...entries.map(resumeEntry)));
    }
    const skills = commaList(resume.skills);
    if (skills) parts.push(resumeSection('Skills', el('p', '', skills)));
    const languages = commaList(resume.languages);
    if (languages) parts.push(resumeSection('Languages', el('p', '', languages)));
  } else {
    parts.push(el('p', 'r-empty no-print', 'Your resume appears here as you type. Choose “Load example” to see a finished one.'));
  }
  sheet.replaceChildren(...parts.filter(Boolean));
  layoutPreview();
}

// Browsers that repeat padding on every printed page can use a zero page margin,
// which keeps the browser's own date and URL off the PDF. Others get a normal page margin.
const repeatsPadding = CSS.supports('box-decoration-break', 'clone');
document.documentElement.classList.toggle('page-margins', !repeatsPadding);

function layoutPreview() {
  const paper = PAPERS[resume.paper];
  const margin = TEMPLATE_MARGINS_MM[resume.template];
  sheet.className = `sheet template-${resume.template}`;
  sheet.style.setProperty('--page-width', `${paper.width}mm`);
  sheet.style.setProperty('--page-height', `${paper.height}mm`);
  sheet.style.setProperty('--page-margin', `${margin}mm`);
  $('#page-style').textContent = `@page { size: ${paper.css}; margin: ${repeatsPadding ? '0' : `${margin}mm`}; }`;

  const paneStyle = getComputedStyle(previewPane);
  const available = previewPane.clientWidth - parseFloat(paneStyle.paddingLeft) - parseFloat(paneStyle.paddingRight);
  const naturalWidth = (paper.width * 96) / 25.4;
  sheet.style.setProperty('--zoom', Math.min(1, available / naturalWidth));

  const first = sheet.firstElementChild?.getBoundingClientRect();
  const last = sheet.lastElementChild?.getBoundingClientRect();
  const pixelsPerMm = sheet.getBoundingClientRect().width / paper.width;
  const contentMm = first ? (last.bottom - first.top) / pixelsPerMm : 0;
  const pages = Math.max(1, Math.ceil(contentMm / (paper.height - 2 * margin)));
  $('#page-count').textContent = pages === 1 ? 'About 1 page.' : `About ${pages} pages.`;
}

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

function exportData() {
  const blob = new Blob([JSON.stringify(resume, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${fileBaseName()}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  showMessage('Your resume data was exported as a JSON file.');
}

async function importData(file) {
  try {
    const next = parseResumeFile(await file.text());
    if (!confirmReplace()) return;
    replaceResume(next);
    showMessage('Resume data imported.');
  } catch (error) {
    console.warn('Import failed.', error);
    showMessage(`Import failed. ${error.message} Your current resume was not changed.`, true);
  }
}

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

for (const radio of document.querySelectorAll('input[name="template"]')) {
  radio.addEventListener('change', () => {
    resume.template = radio.value;
    layoutPreview();
    save();
  });
}

$('#paper').addEventListener('change', ({ target }) => {
  resume.paper = target.value;
  layoutPreview();
  save();
});

$('#load-example').addEventListener('click', () => {
  if (!confirmReplace()) return;
  replaceResume(normalize({ ...EXAMPLE_RESUME, template: resume.template, paper: resume.paper }));
  showMessage('Example loaded.');
});

$('#clear').addEventListener('click', () => {
  if (!confirm('Clear the whole resume? This cannot be undone.')) return;
  replaceResume(emptyResume({ template: resume.template, paper: resume.paper }));
  showMessage('Resume cleared.');
});

$('#export-data').addEventListener('click', exportData);
$('#import-data').addEventListener('click', () => $('#import-file').click());
$('#import-file').addEventListener('change', ({ target }) => {
  const [file] = target.files;
  if (file) importData(file);
  target.value = ''; // Allows choosing the same file again.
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
new ResizeObserver(layoutPreview).observe(previewPane);

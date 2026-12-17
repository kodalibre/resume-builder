'use strict';

/* Reads the PDF that LinkedIn makes with "Save to PDF" and returns resume fields.
   The file is parsed in the browser and never leaves it.

   That PDF has a narrow left column (contact, top skills, languages) and a main column
   (name, headline, location, summary, experience, education). Nothing in the file says
   what each line is, so it is worked out from the column, the text size and the headings. */

// The message of this error is shown to the user.
class LinkedInError extends Error {}

const LINKEDIN_HEADINGS = {
  contact: ['contact', 'contacto', 'coordonnées', 'kontakt', 'contato', 'contatti'],
  skills: ['top skills', 'principales compétences', 'aptitudes principales', 'top-kenntnisse', 'principais competências', 'competenze principali'],
  languages: ['languages', 'langues', 'idiomas', 'languages (sprachen)', 'sprachen', 'lingue'],
  summary: ['summary', 'résumé', 'extracto', 'zusammenfassung', 'resumo', 'riepilogo'],
  experience: ['experience', 'expérience', 'experiencia', 'berufserfahrung', 'experiência', 'esperienza'],
  education: ['education', 'formation', 'educación', 'ausbildung', 'formação acadêmica', 'formazione'],
};

const headingKey = (text) =>
  Object.keys(LINKEDIN_HEADINGS).find((key) => LINKEDIN_HEADINGS[key].includes(text.toLowerCase()));

async function readLinkedInPdf(file) {
  let pdfjs;
  try {
    pdfjs = await import('../lib/pdfjs/pdf.min.mjs');
  } catch (error) {
    console.warn('Could not load pdf.js.', error);
    throw new LinkedInError(location.protocol === 'file:'
      ? 'This feature does not work when the app is opened as a local file. See "Run it locally" in the README.'
      : 'The PDF reader could not be loaded. Check your connection and try again.');
  }
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs/pdf.worker.min.mjs', document.baseURI).href;

  const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
  const pages = [];
  try {
    const pdf = await task.promise;
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const [{ items }, annotations] = await Promise.all([page.getTextContent(), page.getAnnotations()]);
      pages.push({ items, links: annotations.map(({ url }) => url).filter(Boolean) });
    }
  } catch (error) {
    console.warn('Could not read the PDF.', error);
    throw new LinkedInError('This file could not be read as a PDF.');
  } finally {
    await task.destroy();
  }
  return parseLinkedInPages(pages);
}

function parseLinkedInPages(pages) {
  const notLinkedIn = 'This PDF does not look like a LinkedIn profile. Use the file that "Save to PDF" gives you on your own profile page.';
  const pieces = pages.map(({ items }) => items
    .filter(({ str }) => str)
    .map(({ str, width, transform: [, , c, d, x, y] }) => ({ str, x, y, width, size: Math.hypot(c, d) })));
  const visible = (pieces[0] || []).filter(({ str }) => str.trim());
  if (!visible.length) throw new LinkedInError(notLinkedIn);

  // The name is the largest text on the first page and starts the main column.
  const name = visible.reduce((a, b) => (b.size > a.size ? b : a));
  const isMain = (piece) => piece.x >= name.x - 5;
  const main = sections(pieces.flatMap((page, number) => toLines(page.filter(isMain), number)));
  const side = sections(pieces.flatMap((page, number) => toLines(page.filter((piece) => !isMain(piece)), number)));

  const links = pages.flatMap((page) => page.links);
  const isProfile = (url) => /^https?:\/\/([a-z]+\.)?linkedin\.com\/in\//i.test(url);
  if (!side.contact && !links.some(isProfile) && !(main.experience && main.education)) {
    throw new LinkedInError(notLinkedIn);
  }

  const intro = main.start.filter((line) => line.size < name.size - 1);
  // The location is the last line above the first section. The headline can take several lines.
  const place = intro.length > 1 ? intro.pop().text : '';
  return {
    contact: {
      name: main.start.filter((line) => line.size >= name.size - 1).map((line) => line.text).join(' '),
      title: intro.map((line) => line.text).join(' '),
      location: place,
      ...contactDetails(side.contact || [], links, isProfile),
    },
    summary: texts(main.summary).join('\n'),
    experience: experienceEntries(main.experience || []),
    education: educationEntries(main.education || []),
    skills: sideItems(side.skills).join(', '),
    languages: sideItems(side.languages).join(', '),
  };
}

/* ---------- From positioned text to sections ---------- */

const isPageNumber = ({ text, y }) => y < 20 && /^\D*\d+\D+\d+\D*$/.test(text);

// Joins the pieces of text that share a baseline, from top to bottom.
function toLines(pieces, page) {
  const rows = [];
  for (const piece of [...pieces].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const row = rows.at(-1);
    if (row && Math.abs(row[0].y - piece.y) < 2) row.push(piece);
    else rows.push([piece]);
  }
  return rows.map((row) => {
    row.sort((a, b) => a.x - b.x);
    const last = row.at(-1);
    return {
      text: row.map(({ str }) => str).join('').replace(/\s+/g, ' ').trim(),
      size: Math.max(...row.filter(({ str }) => str.trim()).map(({ size }) => size), 0),
      page,
      y: row[0].y,
      left: row[0].x,
      right: last.x + last.width,
    };
  }).filter((line) => line.text && !isPageNumber(line));
}

// Splits a column at its headings. Lines above the first one go to "start".
function sections(lines) {
  const bodySize = Math.min(...lines.map((line) => line.size));
  const known = lines.filter((line) => headingKey(line.text) && line.size > bodySize * 1.1);
  const headingSize = known[0]?.size;
  const columnRight = Math.max(...lines.map((line) => line.right));
  const result = { start: [] };
  let current = result.start;
  for (const line of lines) {
    if (known.length && Math.abs(line.size - headingSize) < 0.3) {
      current = [];
      const key = headingKey(line.text);
      if (key) result[key] = current; // Other sections, such as certifications, are dropped.
    } else {
      current.push({ ...line, columnRight });
    }
  }
  return result;
}

// Distance between two lines, or null when a page break hides it.
const gap = (upper, lower) => (upper.page === lower.page ? upper.y - lower.y : null);

const BULLET = /^[-–•*▪●◦‣·]\s*/;

// Puts back together the lines that LinkedIn wrapped: the next word did not fit on the line.
function unwrap(lines) {
  const result = [];
  for (const line of lines) {
    const previous = result.at(-1);
    const firstWord = line.text.split(' ')[0].length / line.text.length * (line.right - line.left);
    const wrapped = previous && Math.abs(previous.size - line.size) < 0.3 && !BULLET.test(line.text) &&
      gap(previous, line) < line.size * 2.5 && // More is an empty line.
      previous.right + firstWord + 10 > line.columnRight; // The margin is not exact.
    if (wrapped) result[result.length - 1] = { ...line, text: `${previous.text} ${line.text}` };
    else result.push(line);
  }
  return result;
}

const texts = (lines = []) => unwrap(lines).map((line) => line.text.replace(BULLET, '')).filter(Boolean);

// In the left column, wrapped lines (14pt) are closer together than separate items (18pt).
function sideItems(lines = []) {
  const items = [];
  lines.forEach((line, index) => {
    const space = index ? gap(lines[index - 1], line) : null;
    if (space !== null && space < line.size * 1.5) items.push(`${items.pop()} ${line.text}`);
    else items.push(line.text);
  });
  return items;
}

/* ---------- Contact ---------- */

function contactDetails(lines, links, isProfile) {
  const text = lines.map((line) => line.text).join('\n');
  const clean = (url) => url.replace(/[?#].*$/, '').replace(/^https?:\/\//i, '').replace(/\/$/, '');
  const profile = links.find(isProfile);
  const website = links.find((url) => /^https?:/i.test(url) && !/^https?:\/\/([a-z]+\.)?linkedin\.com\//i.test(url));
  const phone = lines.map((line) => line.text.replace(/\s*\([^\d)]+\)$/, '')).find((line) => /^\+?[\d\s().-]{6,}$/.test(line));
  return {
    email: text.match(/[^\s@]+@[^\s@]+\.[^\s@]+/)?.[0] || '',
    phone: phone || '',
    website: website ? clean(website) : '',
    link: profile ? decodeURI(clean(profile)) : '',
  };
}

/* ---------- Experience and education ---------- */

function splitDates(text) {
  const [start = '', end = ''] = text.split(/\s+[-–—]\s+/);
  return { start: start.trim(), end: end.trim() };
}

// "January 2020 - Present (3 years 2 months)"
const JOB_DATES = /^(?=.*\d{4}).+\s[-–—]\s.+?(\s*\([^)]*\))?$|^[^\d]*\d{4}\s*\([^)]*\)$/;

// Company (largest text), then one or more roles: job title, dates, location, description.
function experienceEntries(lines) {
  const companySize = Math.max(...lines.map((line) => line.size));
  const bodySize = Math.min(...lines.map((line) => line.size));
  const isCompany = (line) => line.size > companySize - 0.3;
  const isTitle = (line) => !isCompany(line) && line.size > bodySize + 0.3;
  const entries = [];
  let company = '';
  let role = null;
  let previous = null;
  for (const line of lines) {
    if (isCompany(line)) {
      company = previous && isCompany(previous) ? `${company} ${line.text}` : line.text;
      role = null;
    } else if (isTitle(line)) {
      if (previous && isTitle(previous)) role.title += ` ${line.text}`;
      else entries.push(role = { title: line.text, organization: company, body: [] });
    } else if (role) {
      role.body.push(line); // Text between company and job title is the total time there.
    }
    previous = line;
  }
  return entries.map(({ title, organization, body }) => {
    const entry = { title, organization, location: '', start: '', end: '' };
    if (body.length && JOB_DATES.test(body[0].text)) {
      const dates = body.shift();
      Object.assign(entry, splitDates(dates.text.replace(/\s*\([^)]*\)$/, '')));
      if (isPlace(dates, ...body)) entry.location = body.shift().text;
    }
    entry.details = texts(body).join('\n');
    return entry;
  });
}

// The location looks like the description below it, but sits closer to the dates (15pt, not 21pt).
// After a page break, the space below tells them apart: 21pt after a location, 18pt inside a description.
function isPlace(dates, line, next) {
  if (!line) return false;
  const above = gap(dates, line);
  if (above !== null) return above < 18;
  const below = next && gap(line, next);
  return below ? below > 19.5 && below < 25 : line.text.length < 60 && !/[.:;!?]$/.test(line.text);
}

// School (largest text), then "Degree, Field · (2010 - 2014)".
function educationEntries(lines) {
  const schoolSize = Math.max(...lines.map((line) => line.size));
  const entries = [];
  let previous = null;
  for (const line of lines) {
    const isSchool = line.size > schoolSize - 0.3;
    if (!isSchool) entries.at(-1).body.push(line.text);
    else if (previous) entries.at(-1).organization += ` ${line.text}`;
    else entries.push({ organization: line.text, body: [] });
    previous = isSchool ? line : null;
  }
  return entries.map(({ organization, body }) => {
    const text = body.join(' ');
    const dates = text.match(/\s*·?\s*\(([^()]*\d{4}[^()]*)\)\s*$/);
    return {
      organization,
      title: (dates ? text.slice(0, dates.index) : text).trim(),
      ...splitDates(dates ? dates[1] : ''),
    };
  });
}

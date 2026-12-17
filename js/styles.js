'use strict';

// The resume styles, in the order the picker shows them.
// To add one: add an entry here and a matching ".style-<id>" block in css/resume.css.
const STYLES = {
  finance: {
    name: 'Finance',
    description: 'Sober, dense and traditional. For banking, audit, law and consulting.',
    marginMm: 15,
  },
  tech: {
    name: 'Tech',
    description: 'Clean and modern. For engineering, data and product roles.',
    marginMm: 16,
  },
  creative: {
    name: 'Creative',
    description: 'More personality, with one accent colour. For design, media and marketing.',
    marginMm: 18,
  },
  general: {
    name: 'General',
    description: 'Neutral and easy to read. Fits any job.',
    marginMm: 17,
  },
};

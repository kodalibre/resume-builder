'use strict';

// The resume styles, in the order the picker shows them.
// To add one: add an entry here and a matching ".style-<id>" block in css/resume.css.
// photo: shows the photo. sidebar: contact, skills and languages go in a side column.
const STYLES = {
  general: {
    name: 'General',
    description: 'Photo and coloured side column. Fits any job.',
    marginMm: 14,
    photo: true,
    sidebar: true,
  },
  finance: {
    name: 'Finance',
    description: 'Sober and traditional, without a photo. For banking, audit, law and consulting.',
    marginMm: 18,
    photo: false,
    sidebar: false,
  },
  tech: {
    name: 'Tech',
    description: 'Clean and modern, with a photo at the top. For engineering, data and product roles.',
    marginMm: 17,
    photo: true,
    sidebar: false,
  },
};

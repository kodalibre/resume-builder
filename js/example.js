'use strict';

// Fictional sample resume used by the "Load example" button.
const EXAMPLE_RESUME = {
  // A drawn silhouette, not a real person.
  photo:
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E" +
    "%3Cpath fill='%23cfd8ea' d='M0 0h100v100H0z'/%3E%3Ccircle cx='50' cy='40' r='18' fill='%237f90b5'/%3E" +
    "%3Cpath d='M14 100c0-26 16-38 36-38s36 12 36 38z' fill='%237f90b5'/%3E%3C/svg%3E",
  contact: {
    name: 'Maya Lindqvist',
    title: 'Operations Manager',
    email: 'maya.lindqvist@example.com',
    phone: '+1 555 010 0142',
    location: 'Portland, OR',
    website: 'maya-lindqvist.example.com',
    link: 'linkedin.example.com/in/maya-lindqvist',
  },
  summary:
    'Operations manager with nine years of experience in food distribution and retail logistics. ' +
    'I run warehouse teams of up to 40 people and like turning messy processes into ones that new hires can learn in a day.',
  experience: [
    {
      title: 'Operations Manager',
      organization: 'Harbor & Pine Foods',
      location: 'Portland, OR',
      start: 'Mar 2021',
      end: 'Present',
      details:
        'Lead a team of 38 across two warehouses serving 210 grocery stores\n' +
        'Cut average order turnaround from 31 to 19 hours by reorganizing picking zones\n' +
        'Introduced a cross-training program that reduced overtime by 22%',
    },
    {
      title: 'Logistics Coordinator',
      organization: 'Northfield Supply Co.',
      location: 'Seattle, WA',
      start: 'Jun 2017',
      end: 'Feb 2021',
      details:
        'Planned daily routes for 14 drivers and negotiated rates with six carriers\n' +
        'Replaced paper delivery logs with a shared tracking sheet used by every depot\n' +
        'Trained and mentored five new coordinators',
    },
    {
      title: 'Inventory Assistant',
      organization: 'Bluebird Home Goods',
      location: 'Seattle, WA',
      start: 'Aug 2015',
      end: 'May 2017',
      details:
        'Ran weekly cycle counts and raised stock accuracy from 91% to 98%\n' +
        'Wrote the receiving checklist still used for seasonal staff',
    },
  ],
  education: [
    {
      title: 'BSc in Supply Chain Management',
      organization: 'Cascade Valley University',
      location: 'Tacoma, WA',
      start: '2011',
      end: '2015',
      details: 'Final project on reducing waste in regional produce distribution',
    },
  ],
  skills:
    'Team leadership, Inventory planning, Route planning, Vendor negotiation, Process improvement, Budgeting, Excel, SQL basics',
  languages: 'English (native), Swedish (fluent), Spanish (intermediate)',
};

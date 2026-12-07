export default {
  type: 'x-shows',
  label: 'Shows list',
  description: 'Dated list of shows. Shows on or after today are listed as upcoming (soonest first); older ones move to past shows by themselves (newest first).',
  // full = upcoming + past (Shows page); next = upcoming only (home page).
  variants: ['full', 'next'],
  fields: {
    upcomingHeading: { type: 'text', label: 'Upcoming heading', default: 'Upcoming Shows' },
    pastHeading: { type: 'text', label: 'Past heading', default: 'Past Shows', hint: 'only shown on the full list' },
    emptyText: { type: 'text', label: 'Text when nothing is coming up', hint: 'leave blank to show just the heading' },
    image: { type: 'media', label: 'Photo' },
    imageSide: { type: 'select', label: 'Photo side', options: ['right', 'left'] },
    shows: {
      type: 'list', label: 'Shows',
      fields: {
        date: { type: 'text', label: 'Date', required: true, hint: 'like 11/20/26' },
        title: { type: 'text', label: 'Show', required: true },
        url: { type: 'text', label: 'Link (optional)', hint: 'tickets, RSVP or event page' },
      },
    },
  },
};

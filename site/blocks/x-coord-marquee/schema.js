export default {
  type: 'x-coord-marquee',
  label: 'Scrolling river text',
  description: 'A line of text riding a slow wave across the page — the river coordinates on the home page.',
  variants: ['default'],
  fields: {
    text: { type: 'text', label: 'Text', default: '41.939407, -87.692014', maxLength: 60 },
    speed: { type: 'select', label: 'Speed', options: ['slow', 'normal', 'fast'] },
  },
};

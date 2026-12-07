export default {
  type: 'x-river-hero',
  label: 'Big photo header',
  description: 'Full-width photo (or a plain dark band) with an optional big heading and buttons. Sits under the floating site header, which turns cream over it.',
  variants: ['default'],
  fields: {
    image: { type: 'media', label: 'Background photo' },
    heading: { type: 'text', label: 'Heading' },
    headingStyle: { type: 'select', label: 'Heading style', options: ['plain', 'underline', 'boxed'], hint: 'underline = yellow bar under the words; boxed = cream box behind them' },
    align: { type: 'select', label: 'Line up text', options: ['center', 'left'] },
    buttons: { type: 'list', label: 'Buttons', max: 2, fields: { link: { type: 'link', label: 'Button' } } },
    buttonColor: { type: 'select', label: 'Button colour', options: ['black', 'yellow'] },
    height: { type: 'select', label: 'Height', options: ['tall', 'medium', 'short'] },
    divider: { type: 'select', label: 'Bottom edge', options: ['none', 'curve'] },
  },
};

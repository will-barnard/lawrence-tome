export default {
  type: 'x-collage',
  label: 'Photo collage',
  description: 'A few large photos stepping down the page, alternating left and right.',
  variants: ['default'],
  fields: {
    images: { type: 'list', label: 'Photos', fields: { image: { type: 'media', label: 'Photo', required: true }, caption: { type: 'text', label: 'Caption' } } },
  },
};

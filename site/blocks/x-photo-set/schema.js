export default {
  type: 'x-photo-set',
  label: 'Photo set',
  description: 'A grid of photos from one show, with the show name, date and photographer credit. Click a photo to see it full size.',
  variants: ['default'],
  fields: {
    title: { type: 'text', label: 'Show' },
    date: { type: 'text', label: 'Date' },
    credit: { type: 'richtext', label: 'Credit', hint: 'e.g. Photos by Dank (@dankfoto) — select the handle and add a link' },
    captionPosition: { type: 'select', label: 'Put the show/credit', options: ['above', 'below'] },
    columns: { type: 'number', label: 'Columns', min: 1, max: 6, default: 3 },
    images: { type: 'list', label: 'Photos', fields: { image: { type: 'media', label: 'Photo', required: true } } },
  },
};

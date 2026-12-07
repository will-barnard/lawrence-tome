export default {
  type: 'x-feature',
  label: 'Text beside a photo',
  description: 'Big heading, text and a button on one side, a photo on the other. The photo can be plain, have an arched shape, or run to the edge of the screen.',
  variants: ['default'],
  fields: {
    heading: { type: 'textarea', label: 'Heading', hint: 'a new line here starts a new line on the site' },
    subheading: { type: 'textarea', label: 'Second heading' },
    body: { type: 'richtext', label: 'Text' },
    button: { type: 'link', label: 'Button' },
    image: { type: 'media', label: 'Photo' },
    imageSide: { type: 'select', label: 'Photo side', options: ['right', 'left'] },
    imageShape: { type: 'select', label: 'Photo shape', options: ['plain', 'arch', 'bleed', 'panel'], hint: 'bleed = runs to the edge of the screen; panel = fills its whole half of the section, edge to edge and top to bottom' },
    imageWidth: { type: 'select', label: 'Photo width', options: ['half', 'narrow'] },
    imageAspect: { type: 'select', label: 'Photo crop', options: ['natural', 'portrait', 'square', 'wide'], hint: 'natural = show the whole photo' },
    divider: { type: 'select', label: 'Bottom edge', options: ['none', 'slant', 'curve'] },
  },
};

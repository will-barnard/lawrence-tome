export default {
  type: 'x-video',
  label: 'Videos',
  description: 'One or more videos (YouTube or Vimeo links, or an uploaded .mp4) with an optional heading, text and a credit under each.',
  variants: ['default'],
  fields: {
    heading: { type: 'text', label: 'Heading' },
    headingLevel: { type: 'select', label: 'Heading size', options: ['h2', 'h1', 'h3'] },
    body: { type: 'textarea', label: 'Text' },
    size: { type: 'select', label: 'Video width', options: ['medium', 'wide', 'full'], hint: 'full = edge to edge' },
    videos: {
      type: 'list', label: 'Videos',
      fields: {
        src: { type: 'text', label: 'Video link', hint: 'paste a YouTube or Vimeo link, or the /media/… address of an uploaded .mp4' },
        title: { type: 'text', label: 'Title (for screen readers)' },
        credit: { type: 'text', label: 'Credit', hint: 'e.g. Shot by …' },
        note: { type: 'text', label: 'Note for the editor (not shown on the site)', adminOnly: true },
      },
    },
  },
};

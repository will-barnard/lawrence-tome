export default {
  type: 'x-newsletter',
  label: 'Email sign-up',
  description: 'Mailing-list sign-up form. Sign-ups land in the admin under "Email list".',
  variants: ['default'],
  fields: {
    heading: { type: 'text', label: 'Heading' },
    intro: { type: 'richtext', label: 'Text above the form' },
    askName: { type: 'boolean', label: 'Ask for first and last name', default: true },
    firstNameLabel: { type: 'text', label: 'First name box', default: 'First Name' },
    lastNameLabel: { type: 'text', label: 'Last name box', default: 'Last Name' },
    emailLabel: { type: 'text', label: 'Email box', default: 'Email Address' },
    buttonLabel: { type: 'text', label: 'Button text', default: 'Sign Up' },
    successMessage: { type: 'text', label: 'Thank-you message', default: 'Thank you!' },
    footnote: { type: 'text', label: 'Small text under the form' },
  },
};

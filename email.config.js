/**
 * Project settings. One project = one copy of the template = one target.
 */
export default {
  // 'html'     static emails filled with sample data, no tags at all
  // 'server'   templates with neutral {{ }} / {% %} tags for any backend
  // 'klaviyo'  Klaviyo's own tags, split into blocks
  // 'mailchimp'  ZIP archives with merge tags and editable areas
  target: 'html',

  // Language of the emails, for screen readers and hyphenation.
  lang: 'en',

  // Where the images will be hosted, e.g. 'https://cdn.client.com/email/'.
  // Empty → relative "images/…" paths: fine for a handoff, but a sent email
  // needs absolute URLs.
  imageBaseUrl: '',

  // Texts to warn about until they are replaced, e.g. '+38 000'.
  // "[ Any text in spaced brackets ]" is always reported.
  placeholders: [],

  // Features to use although Gmail, Apple Mail or Outlook don't support them:
  //   { 'box-shadow': 'Decoration, the card also has a border' }
  // The name is the one from the build error, the reason is for your team.
  allowedFeatures: {},

  // Project-specific variables, or overrides of the target's own ones:
  //   city: { output: "{{ person|lookup:'City' }}", preview: 'Auckland' }
  // `output` goes to the export, `preview` (optional) is shown locally.
  vars: {},

  // Build-time template tags. They differ from Nunjucks' defaults on purpose:
  // {{ }} and {% %} belong to the email platform and must pass through as is.
  tags: {
    blockStart: '[%',
    blockEnd: '%]',
    variableStart: '[[',
    variableEnd: ']]',
    commentStart: '[#',
    commentEnd: '#]'
  }
};

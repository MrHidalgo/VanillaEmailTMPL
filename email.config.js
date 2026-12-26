/**
 * Project settings. One project = one copy of the template = one target.
 */
export default {
  // 'html' (plain static HTML, no platform tags) or 'klaviyo'.
  // Any file in lib/targets/ is a target.
  target: 'html',

  // Where the images will be hosted, e.g. 'https://cdn.client.com/email/'.
  // Empty → relative "images/…" paths: fine for a handoff, but a sent email
  // needs absolute URLs.
  imageBaseUrl: '',

  // Project-specific variables, or overrides of the target's own ones:
  //   city: { output: "{{ person|lookup:'City' }}", preview: 'Auckland' }
  // `output` goes to the export, `preview` is shown locally.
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

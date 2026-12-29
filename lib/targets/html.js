/**
 * Plain static HTML: the default when nobody knows where the emails will be
 * sent from. Tags are filled with the sample data, personal values get neutral
 * text, so nothing odd is sent if nobody replaces them.
 */
export default {
  platformTags: false,
  exportBlocks: false,
  vars: {
    address: { output: '' },
    badge: { output: '' },
    firstName: { output: 'there' },
    // Placeholders: the build warns until the real URLs are in place.
    unsubscribeUrl: { output: '#unsubscribe' },
    preferencesUrl: { output: '#preferences' },
    browserUrl: { output: '#view-in-browser' },
    year: { output: String(new Date().getFullYear()) }
  }
};

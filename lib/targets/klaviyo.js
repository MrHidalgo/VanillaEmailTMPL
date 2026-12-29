/** Klaviyo: its own tags, every block also as a separate file. */
export default {
  syntax: 'klaviyo',
  platformTags: true,
  exportBlocks: true,
  // Single quotes only where a value can end up inside href="…".
  vars: {
    address: { output: '' },
    badge: { output: '' },
    firstName: {
      output: "{{ first_name|default:'there' }}",
      preview: 'Anna'
    },
    unsubscribeUrl: {
      output: '{% unsubscribe_link %}',
      preview: '#unsubscribe'
    },
    preferencesUrl: {
      output: '{% manage_preferences_link %}',
      preview: '#preferences'
    },
    browserUrl: { output: '{% web_view_link %}', preview: '#view-in-browser' },
    // The year of sending, not of the build.
    year: {
      output: '{% today "%Y" %}',
      preview: String(new Date().getFullYear())
    }
  }
};

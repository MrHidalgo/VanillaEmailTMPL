/**
 * Plain static HTML: the default when the platform is unknown or there is
 * none. Values that a platform would fill in get neutral text, so nothing odd
 * is sent if nobody replaces them.
 */
export default {
  platformTags: false,
  exportBlocks: false,
  vars: {
    firstName: { output: 'there', preview: 'there' },
    // Placeholders: the build warns until the real URLs are in place.
    unsubscribeUrl: { output: '#unsubscribe', preview: '#unsubscribe' },
    browserUrl: { output: '#view-in-browser', preview: '#view-in-browser' }
  }
};

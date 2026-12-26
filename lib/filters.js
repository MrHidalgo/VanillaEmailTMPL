// Anything between {{ }} or {% %} belongs to the platform.
const PLATFORM_TAG = /(\{\{.*?\}\}|\{%.*?%\})/s;

/** Applies `fn` to the text around platform tags, never to the tags. */
function outsideTags(value, fn) {
  return String(value ?? '')
    .split(PLATFORM_TAG)
    .map((part, index) => (index % 2 ? part : fn(part)))
    .join('');
}

const escapeAmp = (text) => text.replace(/&(?!#?\w+;)/g, '&amp;');

/** Copy that may contain inline HTML (<br>, <strong>, <a>). */
export const rich = (value) => outsideTags(value, escapeAmp);

/** Attribute values: href, alt, title. */
export const attr = (value) =>
  outsideTags(value, (text) =>
    escapeAmp(text)
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
  );

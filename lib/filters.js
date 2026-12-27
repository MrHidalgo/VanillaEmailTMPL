// Anything between {{ }} or {% %} belongs to the platform.
export const PLATFORM_TAG = /(\{\{.*?\}\}|\{%.*?%\})/s;

/** Applies `fn` to the text around platform tags, never to the tags. */
function outsideTags(value, fn) {
  return String(value ?? '')
    .split(PLATFORM_TAG)
    .map((part, index) => (index % 2 ? part : fn(part)))
    .join('');
}

const escapeAmp = (text) => text.replace(/&(?!#?\w+;)/g, '&amp;');

/**
 * Ukrainian typography: a preposition or a number never stays at the end of a
 * line. Runs twice because short words can follow each other: "і в саду".
 * Other languages are left alone.
 */
const bindShortWords = (text) => {
  const bind = (value) =>
    value.replace(/(^|[\s«(>;])([а-яіїєґ]{1,2}) (?=\S)/gi, '$1$2&nbsp;');
  return bind(bind(text)).replace(/(\d) (?=[а-яіїєґ])/gi, '$1&nbsp;');
};

/** Copy that may contain inline HTML (<br>, <strong>, <a>). */
export const rich = (value) =>
  outsideTags(value, (text) => bindShortWords(escapeAmp(text)));

/** Attribute values: href, alt, title. */
export const attr = (value) =>
  outsideTags(value, (text) =>
    escapeAmp(text)
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
  );

/**
 * Runs `fn` on HTML with the platform tags hidden: HTML parsers read the quotes
 * in {% if item.last == "yes" %} as the end of an attribute.
 */
export function withHiddenTags(html, fn) {
  const tags = [];
  const hidden = html.replace(new RegExp(PLATFORM_TAG, 'gs'), (tag) => {
    tags.push(tag);
    return `__TAG${tags.length - 1}__`;
  });
  return fn(hidden).replace(/__TAG(\d+)__/g, (_match, index) => tags[index]);
}

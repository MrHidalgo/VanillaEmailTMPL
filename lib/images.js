const SOURCES = /(?:\ssrc="|\sbackground="|url\(['"]?)([^"')]+)/g;
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Files from src/images that an email uses. A name may contain a platform tag:
 * "icon-{{ item.icon }}.png" matches every "icon-*.png".
 *
 * @param {RegExp} tag  what a tag looks like, see lib/syntax/
 */
export function findImages(html, available, tag) {
  const wholeTag = new RegExp(`^(?:${tag.source})$`, 's');
  const found = new Set();
  const missing = new Set();

  for (const [, url] of html.matchAll(SOURCES)) {
    // The whole address comes from the platform.
    if (wholeTag.test(url)) continue;
    const name = url.replace(/^.*\/(?=[^/]*$)/, '');
    const pattern = new RegExp(
      `^${name
        .split(new RegExp(tag.source, 's'))
        .map(escapeRegExp)
        .join('[\\w-]+')}$`
    );
    const matches = available.filter((file) => pattern.test(file));
    matches.forEach((file) => found.add(file));
    if (!matches.length) missing.add(name);
  }
  return { found: [...found], missing: [...missing] };
}

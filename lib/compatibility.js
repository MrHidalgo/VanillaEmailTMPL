import { caniemail } from 'caniemail';

import config from '../email.config.js';
import { outlookMarkup, withoutStyles } from './clients.js';

const CLIENTS = [
  { name: 'Gmail', globs: ['gmail.*'] },
  { name: 'Apple Mail', globs: ['apple-mail.*'] },
  {
    name: 'Outlook on Windows',
    globs: ['outlook.windows'],
    view: outlookMarkup
  },
  {
    name: 'new Outlook',
    globs: [
      'outlook.outlook-com',
      'outlook.ios',
      'outlook.android',
      'outlook.macos'
    ]
  }
];

/**
 * Features the template uses although a client doesn't support them, with the
 * reason why that is safe. Add the project's own in email.config.js.
 */
const ALLOWED = {
  'color-scheme meta tag': 'Ignored where dark mode is not supported',
  'target attribute': 'These clients open every link in a new tab anyway',
  'Local anchors': 'Placeholders only, checked separately',
  '<body> element': 'The background is repeated on the first table',
  'display:none':
    'Preheader and phone images: mso-hide or max-height also hide',
  opacity: 'Preheader only, hidden in other ways too',
  overflow: 'Preheader only, hidden in other ways too',
  'max-height property': 'Preheader only, hidden in other ways too',
  'border-radius': 'Outlook shows straight corners',
  'white-space': 'Price cells also have the nowrap attribute',
  'table-layout': 'Cells have equal content, so columns stay even'
};

/**
 * Checks the markup against caniemail.com data. Only the base of the email is
 * checked, without <style>: rules in head.scss are improvements, and the email
 * must work without them.
 *
 * @param {RegExp} tag  what a platform tag looks like, see lib/syntax/
 * @returns {string[]}
 */
export function findUnsupported(html, tag) {
  const allowed = { ...ALLOWED, ...config.allowedFeatures };
  const found = new Map();
  // Removed, not hidden: a tag may stand inside style="…" as a condition, and
  // the CSS of both branches is checked then.
  const plain = html.replace(new RegExp(tag.source, 'gs'), '');

  for (const { name, globs, view = (value) => value } of CLIENTS) {
    const markup = withoutStyles(view(plain)).trim();
    if (!markup) continue;

    let issues;
    try {
      ({ issues } = caniemail({ clients: globs, html: markup }));
    } catch (error) {
      return [`Broken style="…" attribute: ${error.reason ?? error.message}`];
    }
    for (const { title, support } of [...issues.errors.values()].flat()) {
      if (support !== 'none' || title in allowed) continue;
      found.set(title, (found.get(title) ?? new Set()).add(name));
    }
  }

  return [...found].map(
    ([title, clients]) =>
      `Not supported in ${[...clients].join(', ')}: ${title}`
  );
}

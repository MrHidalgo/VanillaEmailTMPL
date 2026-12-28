import { expect, it } from 'vitest';

import { checkEmail, GMAIL_LIMIT } from '../lib/checks.js';

const target = { platformTags: false };
const email = { type: 'transactional' };
const messages = (html, options = {}) =>
  checkEmail(html, { ...email, ...options }, target)
    .map(({ level, message }) => `${level}: ${message}`)
    .join('\n');

it.each([
  ['missing alt', '<img src="https://a.b/c.png" width="1">', 'without alt'],
  ['missing width', '<img src="https://a.b/c.png" alt="">', 'without width'],
  ['webp', '<img src="https://a.b/c.webp" width="1" alt="">', 'Unsupported'],
  ['relative image', '<img src="a.png" width="1" alt="">', 'imageBaseUrl'],
  ['empty link', '<a href="#">x</a>', 'without a URL'],
  ['placeholder link', '<a href="#unsubscribe">x</a>', 'Placeholder'],
  ['build tags', '<p>[[ title ]]</p>', 'Build-time tags'],
  ['platform tags in static HTML', '<p>{{ name }}</p>', 'Platform tags'],
  ['printed undefined', '<p>undefined</p>', 'Empty value'],
  ['a text placeholder', '<p>[ Review, 25 words ]</p>', 'Placeholder text'],
  ['flexbox', '<p style="display: flex">x</p>', 'flex/grid'],
  ['size', 'x'.repeat(GMAIL_LIMIT + 1), 'Gmail clips']
])('reports %s', (_name, html, expected) => {
  expect(messages(html)).toContain(expected);
});

it('requires an unsubscribe link in marketing emails only', () => {
  expect(messages('<p>Hi</p>', { type: 'marketing' })).toContain('unsubscribe');
  expect(messages('<p>Hi</p>')).toBe('');
});

it('checks table balance separately for Outlook', () => {
  const html = '<!--[if mso]><table><tr><td><![endif]--><p>x</p>';
  expect(messages(html)).toContain('Unbalanced <table> for Outlook');
  expect(messages(html)).not.toContain('other clients');
});

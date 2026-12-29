import { expect, it } from 'vitest';

import { checkEmail, GMAIL_LIMIT } from '../lib/checks.js';
import { getTarget } from '../lib/targets/index.js';

const target = getTarget('html');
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
  ['flexbox', '<p style="display: flex">x</p>', 'display:flex'],
  ['gap', '<p style="gap: 4px">x</p>', 'Outlook on Windows: gap'],
  ['a broken style', '<p style="color red">x</p>', 'Broken style'],
  ['a video', '<video src="a"></video>', '<video> element'],
  [
    'CSS that only Outlook lacks',
    '<p style="background-image: url(a.png)">x</p>',
    'Not supported in Outlook on Windows: background-image'
  ],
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

const footer = '<a href="*|UNSUB|*">Unsubscribe</a>*|LIST:ADDRESSLINE|*';
const mailchimp = (html, subject = '') =>
  checkEmail(html, { ...email, subject, preheader: '' }, getTarget('mailchimp'))
    .map(({ message }) => message)
    .join('\n');

it('accepts a correct Mailchimp template', () => {
  const html = `<div mc:repeatable="a"><p mc:edit="b">*|IF:C|*x*|END:IF|*</p></div><!--*|IF:A|*--><p>x</p><!--*|END:IF|*-->`;
  expect(mailchimp(html + footer)).toBe('');
});

it.each([
  ['repeated names', '<p mc:edit="a"></p><p mc:edit="a"></p>', 'used twice'],
  ['nested areas', '<div mc:edit="a"><p mc:edit="b"></p></div>', 'inside'],
  ['a locked row', '<p mc:edit="a"><b mc:repeatable="b"></b></p>', 'repeated'],
  ['two roles', '<p mc:repeatable="a" mc:hideable>x</p>', 'same element'],
  ['a visible condition', '*|IF:A|*x*|END:IF|*', 'HTML comment'],
  ['a long field name', '<p>*|VISIT_DATE_LONG|*</p>', 'over 10 characters'],
  [
    'an image wider than its column',
    '<img mc:edit="a" src="a.png" alt="" width="240" style="max-width:552px">',
    'max-width'
  ]
])('mailchimp reports %s', (_name, html, expected) => {
  expect(mailchimp(html + footer)).toContain(expected);
});

it('mailchimp needs a locked unsubscribe link, an address, a plain subject', () => {
  expect(mailchimp('<p>x</p>')).toMatch(/UNSUB[\s\S]*postal/);
  expect(mailchimp(`<div mc:edit="a">${footer}</div>`)).toContain('deleted');
  expect(mailchimp(footer, '*|IF:FNAME|*Hi*|END:IF|*')).toContain('subject');
});

it('allows improvements in <style> and known fallbacks', () => {
  const html =
    '<style>.a:hover { gap: 1px }</style><p style="border-radius: 4px">x</p>';
  expect(messages(html)).toBe('');
});

it('reads the markup each client gets', () => {
  const flex = '<p style="display: flex">x</p>';
  const notForOutlook = `<!--[if !mso]><!-->${flex}<!--<![endif]-->`;
  const onlyOutlook = '<!--[if mso]><p style="gap: 1px">x</p><![endif]-->';
  expect(messages(notForOutlook)).not.toContain('Outlook on Windows');
  expect(messages(onlyOutlook)).toContain('in Outlook on Windows: gap');
});

it('checks CSS around platform tags inside style', () => {
  const html =
    '<p style="{% if a == "b" %}gap: 1px;{% endif %}color: {{ c }}">x</p>';
  const issues = checkEmail(html, email, getTarget('server'));
  expect(issues.map(({ message }) => message).join()).toMatch(
    /^Not supported in Gmail, Outlook on Windows: gap[^,]*(, [\w-]+)*$/
  );
});

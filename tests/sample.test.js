import { expect, it } from 'vitest';

import { createFilters, withHiddenTags } from '../lib/filters.js';
import { findImages } from '../lib/images.js';
import { readSample } from '../lib/sample.js';
import { syntaxes } from '../lib/syntax/index.js';
import server from '../lib/targets/server.js';

const { neutral, mailchimp } = syntaxes;
const { fillHtml, fillText } = neutral;
const { rich, attr } = createFilters(neutral.tag);

it('escapes copy and attributes, never platform tags', () => {
  expect(rich('A & B<br>&copy; {{ a|b:"&" }}')).toBe(
    'A &amp; B<br>&copy; {{ a|b:"&" }}'
  );
  expect(attr('/?a=1&b="x"{{ url }}')).toBe(
    '/?a=1&amp;b=&quot;x&quot;{{ url }}'
  );
});

it('keeps short Ukrainian words and numbers with the next word', () => {
  expect(rich('Обід і в саду, 10 хвилин')).toBe(
    'Обід і&nbsp;в&nbsp;саду, 10&nbsp;хвилин'
  );
  expect(rich('Ready in 10 days')).toBe('Ready in 10 days');
});

it('hides tags with quotes from the HTML parser', () => {
  const source = '<p style="{% if a == "b" %}x{% endif %}">';
  let seen;
  const result = withHiddenTags(
    source,
    neutral.tag,
    (hidden) => (seen = hidden)
  );
  expect(seen).toBe('<p style="__TAG0__x__TAG1__">');
  expect(result).toBe(source);
});

it('merges a variant into the sample and resolves images', () => {
  const sample = readSample({}, 'neutral', 'one-item', '/img/');
  expect(sample.order.items).toHaveLength(1);
  expect(sample.order.items[0].image_url).toBe('/img/mug.png');
  expect(sample.order.number).toBe('1042');
});

it('escapes typed text in HTML, not in subjects', () => {
  const data = { name: "<b>O'Neil</b>" };
  expect(fillHtml('{{ name }}', data)).toBe('&lt;b&gt;O&#39;Neil&lt;/b&gt;');
  expect(fillText('{{ name }}', data)).toBe("<b>O'Neil</b>");
});

it('stops on a tag that is missing from the sample', () => {
  expect(() => fillHtml('{{ order.typo }}', { order: {} })).toThrow(/typo/);
});

it('finds images, also with a tag in the name', () => {
  const html =
    '<img src="images/a.png"><img src="images/icon-{{ x.icon }}.png"><img src="{{ x.url }}"><img src="images/lost.png">';
  expect(
    findImages(html, ['a.png', 'icon-cup.png', 'b.png'], neutral.tag)
  ).toEqual({
    found: ['a.png', 'icon-cup.png'],
    missing: ['lost.png']
  });
});

it.each([
  ['{{ a.b }}{% if a.b != "" %}x{% else %}y{% endif %}', 0],
  ['{% for i in a.b %}{{ i.c }}{% endfor %}', 0],
  ['{{ a.b|upper }}', 1],
  ['{% if a.b %}x{% endif %}', 1],
  ['{% for i in a.b %}{{ loop.last|int }}', 2]
])('checks the common server syntax: %s', (html, count) => {
  expect(server.check(html)).toHaveLength(count);
});

const greeting = '*|IF:FNAME|*Hi *|FNAME|*, thank*|ELSE:|*Thank*|END:IF|* you.';

it.each([
  [greeting, { FNAME: 'Anna' }, 'Hi Anna, thank you.'],
  [greeting, { FNAME: '' }, 'Thank you.'],
  ['*|IFNOT:A|*no*|END:IF|*', { A: '' }, 'no'],
  ['*|IF:A|*a*|IF:B|*b*|END:IF|*c*|END:IF|*', { A: '1', B: '' }, 'ac']
])('fills merge tags: %s', (source, data, expected) => {
  expect(mailchimp.fillText(source, data)).toBe(expected);
});

it('escapes merge tag values in HTML and stops on broken ones', () => {
  expect(mailchimp.fillHtml('*|FNAME|*', { FNAME: 'Ann & <b>' })).toBe(
    'Ann &amp; &lt;b&gt;'
  );
  expect(() => mailchimp.fillText('*|FNAMEE|*', {})).toThrow(/FNAMEE/);
  expect(() => mailchimp.fillText('*|IF:A|*x', { A: '1' })).toThrow(
    /Unbalanced/
  );
});

it('changes only the text around merge tags', () => {
  const filters = createFilters(mailchimp.tag);
  expect(filters.rich('A & B *|A:B&C|*')).toBe('A &amp; B *|A:B&C|*');
});

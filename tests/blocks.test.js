import { expect, it } from 'vitest';

import { diffBlocks, splitBlocks } from '../lib/blocks.js';
import { attr, rich } from '../lib/filters.js';

const block = (name, content) =>
  `<!-- block: ${name} -->${content}<!-- /block: ${name} -->`;

it('splits an email into styles and blocks', () => {
  const html = block('text', 'a') + block('cta', 'b') + block('text', 'c');
  expect(splitBlocks(html, '.x{}').map(({ file, id }) => [file, id])).toEqual([
    ['00-styles.html', 'styles-1'],
    ['01-text.html', 'text-1'],
    ['02-cta.html', 'cta-1'],
    ['03-text.html', 'text-2']
  ]);
});

it('lists what differs from the published version', () => {
  expect(
    diffBlocks({ a: '1', b: '2', c: '3' }, { a: '1', b: '0', d: '4' })
  ).toEqual([
    { key: 'b', status: 'changed' },
    { key: 'c', status: 'new' },
    { key: 'd', status: 'removed' }
  ]);
});

it('escapes copy and attributes, never platform tags', () => {
  expect(rich('A & B<br>&copy; {{ a|b:"&" }}')).toBe(
    'A &amp; B<br>&copy; {{ a|b:"&" }}'
  );
  expect(attr('/?a=1&b="x"{{ url }}')).toBe(
    '/?a=1&amp;b=&quot;x&quot;{{ url }}'
  );
});

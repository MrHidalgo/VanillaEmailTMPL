import { expect, it } from 'vitest';

import { collectBlocks, diffBlocks, splitBlocks } from '../lib/blocks.js';

const block = (name, content, shared = '') =>
  `<!-- block: ${name}${shared} -->${content}<!-- /block: ${name} -->`;

it('names files the way they are named in Klaviyo', () => {
  const html =
    block('styles', 's', ' shared') +
    block('hero', 'a') +
    block('footer', 'b', ' shared');
  expect(splitBlocks(html).map(({ file }) => file)).toEqual([
    '00-U-styles.html',
    '01-L-hero.html',
    '02-U-footer.html'
  ]);
});

it('lists a shared block once and a local one per email', () => {
  const blocks = splitBlocks(
    block('footer', 'f', ' shared') + block('cta', 'c')
  );
  const result = collectBlocks([
    { email: 'one', blocks },
    { email: 'two', blocks }
  ]);
  expect(Object.keys(result)).toEqual(['shared/footer', 'one/cta', 'two/cta']);
  expect(result['shared/footer'].emails).toEqual(['one', 'two']);
});

it('stops when a shared block is not the same everywhere', () => {
  expect(() =>
    collectBlocks([
      { email: 'one', blocks: splitBlocks(block('footer', 'a', ' shared')) },
      { email: 'two', blocks: splitBlocks(block('footer', 'b', ' shared')) }
    ])
  ).toThrow(/"footer" differs between one and two/);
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

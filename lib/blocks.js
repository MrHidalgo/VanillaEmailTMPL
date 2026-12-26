import { createHash } from 'node:crypto';

const BLOCK = /<!-- block: ([\w-]+) -->\n?([\s\S]*?)<!-- \/block: \1 -->/g;

/**
 * Cuts a rendered email into separate files for platforms with a block editor.
 * Works because every block is self-contained (own width, background and
 * Outlook wrapper). The shared <style> always goes first.
 */
export function splitBlocks(html, headCss) {
  const blocks = [...html.matchAll(BLOCK)].map(([, name, content]) => ({
    name,
    html: content.trim()
  }));

  const seen = {};
  return [
    { name: 'styles', html: `<style>\n${headCss}\n</style>` },
    ...blocks
  ].map((block, index) => ({
    ...block,
    // Without the position: inserting a block must not mark the rest changed.
    id: `${block.name}-${(seen[block.name] = (seen[block.name] ?? 0) + 1)}`,
    file: `${String(index).padStart(2, '0')}-${block.name}.html`,
    hash: createHash('sha256').update(block.html).digest('hex').slice(0, 12)
  }));
}

/**
 * Compares freshly built blocks with the ones marked as published.
 * Both arguments: { "<email>/<block id>": "<hash>" }.
 */
export function diffBlocks(current, published) {
  const keys = [
    ...new Set([...Object.keys(current), ...Object.keys(published)])
  ];
  return keys.sort().flatMap((key) => {
    if (!(key in published)) return [{ key, status: 'new' }];
    if (!(key in current)) return [{ key, status: 'removed' }];
    return current[key] === published[key] ? [] : [{ key, status: 'changed' }];
  });
}

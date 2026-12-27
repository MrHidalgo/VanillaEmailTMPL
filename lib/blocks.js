import { createHash } from 'node:crypto';

const BLOCK =
  /<!-- block: ([\w-]+)( shared)? -->\n?([\s\S]*?)<!-- \/block: \1 -->/g;

/**
 * Cuts a rendered email into separate files for Klaviyo's block editor. Works
 * because every block is self-contained (own width, background and Outlook
 * wrapper).
 *
 * File name: NN-U-name.html (universal, shared by emails) or NN-L-name.html
 * (local, lives in this email only).
 */
export function splitBlocks(html) {
  const seen = {};
  return [...html.matchAll(BLOCK)].map(([, name, shared, content], index) => {
    const block = content.trim();
    const count = (seen[name] = (seen[name] ?? 0) + 1);
    return {
      name,
      shared: Boolean(shared),
      html: block,
      // Without the position: inserting a block must not mark the rest changed.
      id: count > 1 ? `${name}-${count}` : name,
      file: `${String(index).padStart(2, '0')}-${shared ? 'U' : 'L'}-${name}.html`,
      hash: createHash('sha256').update(block).digest('hex').slice(0, 12)
    };
  });
}

/**
 * Collects the blocks of all emails: a shared one is listed once, with the
 * emails it is used in.
 *
 * @param {{ email: string, blocks: object[] }[]} emails
 * @returns {Record<string, { hash: string, html: string, emails: string[] }>}
 */
export function collectBlocks(emails) {
  const result = {};
  for (const { email, blocks } of emails) {
    for (const { id, name, shared, hash, html } of blocks) {
      const key = shared ? `shared/${name}` : `${email}/${id}`;
      const known = result[key];
      // Klaviyo keeps one copy of a universal block for all emails.
      if (known && known.hash !== hash) {
        throw new Error(
          `Shared block "${name}" differs between ${known.emails[0]} and ${email}`
        );
      }
      if (!known) result[key] = { hash, html, emails: [] };
      if (!result[key].emails.includes(email)) result[key].emails.push(email);
    }
  }
  return result;
}

/**
 * Compares freshly built blocks with the ones marked as published.
 * Both arguments: { "<block key>": "<hash>" }.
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

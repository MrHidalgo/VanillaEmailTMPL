import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { zipSync } from 'fflate';

import { collectBlocks, diffBlocks, splitBlocks } from '../lib/blocks.js';
import { checkEmail, error } from '../lib/checks.js';
import { listEmails } from '../lib/emails.js';
import { findImages } from '../lib/images.js';
import { DIST, IMAGES, ROOT } from '../lib/paths.js';
import { renderEmail } from '../lib/render.js';
import { getSyntax } from '../lib/syntax/index.js';
import { getTarget } from '../lib/targets/index.js';

const { values: args } = parseArgs({
  options: {
    target: { type: 'string' },
    // Also export every variant of the sample data, for review.
    variants: { type: 'boolean', default: false },
    // Remember the current blocks as the ones that are live on the platform.
    'mark-published': { type: 'boolean', default: false }
  }
});

const target = getTarget(args.target);
const outDir = path.join(DIST, target.name);
const publishedFile = path.join(ROOT, `published.${target.name}.json`);
const available = readdirSync(IMAGES);

const manifest = [];
const exported = [];
let failed = false;

function write(file, content) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
}

const toKb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

const toJson = (value) => `${JSON.stringify(value, null, 2)}\n`;

/** One HTML file and its images side by side. */
function createZip(name, html, files) {
  return zipSync(
    { [`${name}.html`]: Buffer.from(html), ...Object.fromEntries(files) },
    // A fixed date keeps the archive identical while the email is unchanged.
    { mtime: new Date('2026-01-01T00:00:00') }
  );
}

function buildEmail(email, variant) {
  const { html, subject, preheader } = renderEmail(email, { target, variant });
  const name = [email.name, variant].filter(Boolean).join('--');
  const { found, missing } = findImages(
    html,
    available,
    getSyntax(email, target).tag
  );
  const files = found.map((file) => [
    file,
    readFileSync(path.join(IMAGES, file))
  ]);
  const issues = [
    ...checkEmail(html, email, target),
    ...missing.map((file) => error(`Image not found in src/images: ${file}`))
  ];

  let size = toKb(Buffer.byteLength(html));

  if (target.zip) {
    const zip = createZip(name, html, files);
    write(path.join(outDir, `${name}.zip`), zip);
    size += `, zip ${toKb(zip.length)}`;
    if (zip.length > target.zip.limit) {
      issues.push(
        error(`ZIP is ${toKb(zip.length)}, limit ${toKb(target.zip.limit)}`)
      );
    }
  } else {
    write(path.join(outDir, `${name}.html`), html);
    for (const [file, content] of files) {
      write(path.join(outDir, 'images', file), content);
    }
  }
  manifest.push({
    file: `${name}.${target.zip ? 'zip' : 'html'}`,
    subject,
    preheader,
    type: email.type
  });
  if (target.exportBlocks) {
    exported.push({ email: email.name, blocks: splitBlocks(html) });
  }

  console.log(`  ${name}  ${size}`);
  for (const { level, message } of issues) {
    console.log(`    ${level === 'error' ? '✖' : '!'} ${message}`);
  }
  failed ||= issues.some((issue) => issue.level === 'error');
}

/** Writes the blocks and lists the ones that differ from the live version. */
function exportBlocks() {
  const blocks = collectBlocks(exported);
  const hashes = Object.fromEntries(
    Object.entries(blocks).map(([key, { hash }]) => [key, hash])
  );

  for (const { email, blocks: list } of exported) {
    for (const { file, html } of list) {
      write(path.join(outDir, 'blocks', email, file), `${html}\n`);
    }
  }
  for (const [key, { html }] of Object.entries(blocks)) {
    if (key.startsWith('shared/')) {
      write(path.join(outDir, 'blocks', `${key}.html`), `${html}\n`);
    }
  }

  if (args['mark-published']) {
    if (failed) return;
    write(publishedFile, toJson(hashes));
    console.log(`\nSaved to ${path.basename(publishedFile)}`);
    return;
  }
  if (!existsSync(publishedFile)) {
    console.log(
      '\nNothing is marked as published yet. After pasting the blocks into the platform run: npm run publish:mark'
    );
    return;
  }

  const changes = diffBlocks(
    hashes,
    JSON.parse(readFileSync(publishedFile, 'utf-8'))
  );
  if (!changes.length) {
    console.log('\nAll blocks match the published version.');
    return;
  }
  console.log('\nTo update on the platform:');
  for (const { key, status } of changes) {
    const usedIn = key.startsWith('shared/') && blocks[key]?.emails.length;
    const scope = usedIn
      ? `  (universal: update once, used in ${usedIn} emails)`
      : '';
    console.log(`  ${status}  ${key}${scope}`);
  }
}

console.log(`\nTarget: ${target.name}\n`);
rmSync(outDir, { recursive: true, force: true });

for (const email of listEmails(target)) {
  buildEmail(email);
  // Templates with tags are the same for every variant.
  if (args.variants && !target.platformTags) {
    email.variants.forEach((variant) => buildEmail(email, variant));
  }
}

// Subjects contain tags too, so the server takes them from here.
write(path.join(outDir, 'manifest.json'), toJson(manifest));

if (target.exportBlocks) exportBlocks();

console.log(
  `\n${failed ? 'Failed' : 'Done'}: ${path.relative(ROOT, outDir)}/\n`
);
if (failed) process.exitCode = 1;

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { diffBlocks, splitBlocks } from '../lib/blocks.js';
import { checkEmail } from '../lib/checks.js';
import { listEmails } from '../lib/emails.js';
import { DIST, IMAGES, ROOT } from '../lib/paths.js';
import { renderEmail } from '../lib/render.js';
import { getTarget } from '../lib/targets/index.js';

const { values: args } = parseArgs({
  options: {
    target: { type: 'string' },
    // Remember the current blocks as the ones that are live on the platform.
    'mark-published': { type: 'boolean', default: false }
  }
});

const target = getTarget(args.target);
const outDir = path.join(DIST, target.name);
const publishedFile = path.join(ROOT, `published.${target.name}.json`);

function write(file, content) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
}

/** Copies only the images this email uses. */
function copyImages(html, emailDir) {
  const names = [...html.matchAll(/\ssrc="(?:[^"{]*\/)?([^"/{}]+)"/g)].map(
    (match) => match[1]
  );
  for (const name of new Set(names)) {
    const source = path.join(IMAGES, name);
    if (!existsSync(source)) continue;
    mkdirSync(path.join(emailDir, 'images'), { recursive: true });
    copyFileSync(source, path.join(emailDir, 'images', name));
  }
}

rmSync(outDir, { recursive: true, force: true });

const emails = listEmails(target.name);
const hashes = {};
let failed = false;

console.log(`\nTarget: ${target.name}\n`);

for (const email of emails) {
  const { html, headCss } = renderEmail(email, { target });
  const issues = checkEmail(html, email, target);
  const emailDir = path.join(outDir, email.name);

  write(path.join(emailDir, 'index.html'), html);
  copyImages(html, emailDir);

  if (target.exportBlocks) {
    for (const block of splitBlocks(html, headCss)) {
      write(path.join(emailDir, 'blocks', block.file), `${block.html}\n`);
      hashes[`${email.name}/${block.id}`] = block.hash;
    }
  }

  const size = (Buffer.byteLength(html) / 1024).toFixed(1);
  console.log(`  ${email.name}  ${size} KB`);
  for (const { level, message } of issues) {
    console.log(`    ${level === 'error' ? '✖' : '!'} ${message}`);
  }
  failed ||= issues.some((issue) => issue.level === 'error');
}

if (target.exportBlocks) {
  const published = existsSync(publishedFile)
    ? JSON.parse(readFileSync(publishedFile, 'utf-8'))
    : {};
  const changes = diffBlocks(hashes, published);

  if (args['mark-published'] && !failed) {
    write(publishedFile, `${JSON.stringify(hashes, null, 2)}\n`);
    console.log(`\nSaved to ${path.basename(publishedFile)}`);
  } else if (!existsSync(publishedFile)) {
    console.log(
      '\nNothing is marked as published yet. After pasting the blocks into the platform run: npm run publish:mark'
    );
  } else if (changes.length) {
    console.log('\nTo update on the platform:');
    for (const { key, status } of changes) console.log(`  ${status}  ${key}`);
  } else {
    console.log('\nAll blocks match the published version.');
  }
}

console.log(
  `\n${failed ? 'Failed' : 'Done'}: ${path.relative(ROOT, outDir)}/\n`
);
if (failed) process.exitCode = 1;

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { EMAILS } from './paths.js';
import { syntaxes } from './syntax/index.js';

const TYPES = ['marketing', 'transactional'];

/**
 * An email is a folder in src/emails/ with index.njk (blocks and copy) and
 * data.json:
 *   subject, preheader, type   required
 *   syntax     whose tags the email is written with: neutral, klaviyo,
 *              mailchimp. Without it the email has no tags of its own and
 *              suits every target
 *   sample     file in src/samples/, by default named after the syntax
 *   base       variant of the sample this email is always sent for
 *   variants   variants of the sample to preview and test it with
 */
export function loadEmail(name, dir = EMAILS) {
  const file = path.join(dir, name, 'data.json');
  const email = JSON.parse(readFileSync(file, 'utf-8'));

  for (const key of ['subject', 'preheader']) {
    if (!email[key]) throw new Error(`${name}/data.json: "${key}" is missing`);
  }
  if (!TYPES.includes(email.type)) {
    throw new Error(
      `${name}/data.json: "type" must be one of ${TYPES.join(', ')}`
    );
  }

  if (email.syntax && !(email.syntax in syntaxes)) {
    throw new Error(
      `${name}/data.json: "syntax" must be one of ${Object.keys(syntaxes).join(', ')}`
    );
  }
  if (email.targets) {
    throw new Error(`${name}/data.json: use "syntax" instead of "targets"`);
  }

  return { variants: [], ...email, name };
}

/** An email with tags suits its own platform and the html target. */
const fits = (email, target) =>
  !email.syntax || !target.syntax || email.syntax === target.syntax;

/** All emails that can be built for the given target, sorted by name. */
export function listEmails(target, dir = EMAILS) {
  return readdirSync(dir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        existsSync(path.join(dir, entry.name, 'index.njk'))
    )
    .map((entry) => loadEmail(entry.name, dir))
    .filter((email) => fits(email, target))
    .sort((a, b) => a.name.localeCompare(b.name));
}

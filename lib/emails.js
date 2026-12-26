import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { EMAILS } from './paths.js';

const TYPES = ['marketing', 'transactional'];

/**
 * An email is a folder in src/emails/ with index.njk and data.json.
 *
 * data.json:
 *   subject, preheader, type   required
 *   targets                    optional, e.g. ["klaviyo"]: skip it elsewhere
 *   data                       content, available in the template as `data`
 *   variants                   { "<name>": { …keys that replace those in data } }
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

  return { data: {}, variants: {}, ...email, name };
}

/** All emails that can be built for the given target, sorted by name. */
export function listEmails(targetName, dir = EMAILS) {
  return readdirSync(dir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        existsSync(path.join(dir, entry.name, 'index.njk'))
    )
    .map((entry) => loadEmail(entry.name, dir))
    .filter((email) => !email.targets || email.targets.includes(targetName))
    .sort((a, b) => a.name.localeCompare(b.name));
}

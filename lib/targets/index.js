import config from '../../email.config.js';
import html from './html.js';
import klaviyo from './klaviyo.js';
import mailchimp from './mailchimp.js';
import server from './server.js';

/**
 * A target describes everything that depends on where the email is sent from:
 *   syntax         how its tags are written, see lib/syntax/. The html target
 *                  has none: it fills the tags of any email
 *   vars           { name: { output, preview? } }. The same names everywhere;
 *                  empty `address` → the one from theme.json
 *   platformTags   true → keep {{ }} / {% %}, false → fill with sample data
 *   exportBlocks   true to also export every block as a separate file
 *   zip            optional { limit }: every email is a ZIP with its images
 *   meta           optional { subject, preheader }: tags to print in <head>
 *                  instead of the texts from data.json
 *   zones          optional { edit, repeat, hide }: (name) => attribute, for
 *                  platforms where people edit the template
 *   check          optional (html, email) => issues: the platform's own rules
 */
const targets = { html, server, klaviyo, mailchimp };

export const targetNames = Object.keys(targets);

export function getTarget(name = config.target) {
  const target = targets[name];
  if (!target) {
    throw new Error(
      `Unknown target "${name}". Available: ${targetNames.join(', ')}`
    );
  }
  return { ...target, name, vars: { ...target.vars, ...config.vars } };
}

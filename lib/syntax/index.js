import klaviyo from './klaviyo.js';
import mailchimp from './mailchimp.js';
import neutral from './neutral.js';

/**
 * A syntax is how one platform writes its tags. Nothing outside this folder
 * knows what a tag looks like, so platforms can't get in each other's way.
 *   tag       matches one whole tag, no flags
 *   trace     finds leftovers of this syntax where they don't belong
 *   strict    true → a tag that is missing from the sample stops every build
 *   fillHtml  (source, sample, { subject, preheader }) => html
 *   fillText  (source, sample) => text, for subjects: nothing is escaped
 *
 * The example data is in src/samples/<syntax>.json.
 */
export const syntaxes = { neutral, klaviyo, mailchimp };

/**
 * A platform target always uses its own syntax. The html target can fill any,
 * so there the email decides.
 */
export function getSyntax(email, target) {
  const name = target.syntax ?? email.syntax ?? 'neutral';
  return { ...syntaxes[name], name };
}

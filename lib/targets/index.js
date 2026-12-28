import config from '../../email.config.js';
import html from './html.js';
import klaviyo from './klaviyo.js';
import server from './server.js';

/**
 * A target describes everything that depends on where the email is sent from:
 *   vars           { name: { output, preview? } }
 *   platformTags   true → keep {{ }} / {% %}, false → fill with sample data
 *   exportBlocks   true to also export every block as a separate file
 *   fill           optional (source, data) => string: runs the platform's own
 *                  tags with sample data. Default: the neutral syntax
 *   check          optional (html) => issues: the platform's own rules
 */
const targets = { html, server, klaviyo };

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

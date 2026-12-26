import config from '../../email.config.js';
import html from './html.js';
import klaviyo from './klaviyo.js';

/**
 * A target describes everything that depends on where the email is sent from:
 *   vars            { name: { output, preview } }
 *   platformTags    true if the export may contain {{ }} / {% %}
 *   exportBlocks    true to also export every block as a separate file
 *   renderPreview   optional (html, data) => html: runs the platform's own
 *                   tags with sample data, for the local preview only
 */
const targets = { html, klaviyo };

export function getTarget(name = config.target) {
  const target = targets[name];
  if (!target) {
    throw new Error(
      `Unknown target "${name}". Available: ${Object.keys(targets).join(', ')}`
    );
  }
  return { ...target, name, vars: { ...target.vars, ...config.vars } };
}

import { error } from '../checks.js';
import neutral from '../syntax/neutral.js';

/**
 * Templates for any backend: the site's own server or a service that isn't
 * chosen yet. The export keeps `{{ order.number }}` for the server to fill in.
 *
 * Only the syntax shared by Jinja2, Django, Twig, Nunjucks and Liquid is
 * allowed. Filters, `elif` and `loop.last` have different names in each, and
 * `{% if name %}` treats an empty string differently: compare with "" instead.
 */
const COMMON_SYNTAX = [
  /^\{\{ [\w.]+ \}\}$/,
  /^\{% if [\w.]+ (==|!=) ("[^"]*"|'[^']*') %\}$/,
  /^\{% for \w+ in [\w.]+ %\}$/,
  /^\{% (else|endif|endfor) %\}$/
];

function check(html) {
  const tags = html.match(new RegExp(neutral.tag, 'gs')) ?? [];
  const count = (pattern) => tags.filter((tag) => pattern.test(tag)).length;

  const issues = tags
    .filter((tag) => !COMMON_SYNTAX.some((pattern) => pattern.test(tag)))
    .map((tag) => error(`Not supported by every template engine: ${tag}`));
  for (const name of ['if', 'for']) {
    if (
      count(new RegExp(`^{% ${name} `)) !== count(new RegExp(`end${name} `))
    ) {
      issues.push(error(`Unbalanced {% ${name} %} and {% end${name} %}`));
    }
  }
  return issues;
}

export default {
  syntax: 'neutral',
  platformTags: true,
  exportBlocks: false,
  check,
  // The data must have the same names, see src/samples/neutral.json.
  vars: {
    address: { output: '' },
    badge: { output: '' },
    firstName: { output: '{{ customer.first_name }}' },
    unsubscribeUrl: { output: '{{ links.unsubscribe }}' },
    preferencesUrl: { output: '{{ links.preferences }}' },
    browserUrl: { output: '{{ links.browser }}' },
    year: { output: '{{ year }}' }
  }
};

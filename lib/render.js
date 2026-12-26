import juicePackage from 'juice';
import nunjucks from 'nunjucks';

import config from '../email.config.js';
import { attr, rich } from './filters.js';
import { EMAILS, SRC } from './paths.js';
import { compileStyles, readTheme } from './styles.js';

const juice = juicePackage.default ?? juicePackage;
const HEAD_STYLES = '/* head styles */';

/** A typo in a variable name must stop the build, not print an empty string. */
function strictVars(target, mode) {
  const values = Object.fromEntries(
    Object.entries(target.vars).map(([key, value]) => [key, value[mode]])
  );
  return new Proxy(values, {
    get(object, key) {
      if (typeof key === 'symbol' || key in object) return object[key];
      throw new Error(`Unknown variable "vars.${key}" (${target.name} target)`);
    }
  });
}

function createEnvironment({ target, theme, mode, emailsDir }) {
  const env = new nunjucks.Environment(
    new nunjucks.FileSystemLoader([`${SRC}/template`, emailsDir]),
    {
      // Copy is authored by us and goes through `rich` / `attr` instead:
      // autoescape would also escape the platform's tags.
      autoescape: false,
      throwOnUndefined: true,
      trimBlocks: true,
      lstripBlocks: true,
      tags: config.tags
    }
  );

  const imageBase =
    mode === 'preview'
      ? '/images/'
      : config.imageBaseUrl
        ? `${config.imageBaseUrl.replace(/\/+$/, '')}/`
        : 'images/';

  env.addFilter('rich', rich);
  env.addFilter('attr', attr);

  // Globals, not context: imported macros can only see globals.
  env.addGlobal('theme', theme);
  env.addGlobal('vars', strictVars(target, mode));
  env.addGlobal('image', (src) =>
    /^(https?:|\{\{|\{%)/.test(src) ? src : imageBase + src
  );
  env.addGlobal('year', new Date().getFullYear());

  return env;
}

/** Drops class names that no rule in <style> uses once CSS is inlined. */
function removeUnusedClasses(html, headCss) {
  const used = new Set(
    [...headCss.matchAll(/\.([a-zA-Z_][\w-]*)/g)].map((match) => match[1])
  );
  return html.replace(/ class="([^"{}]*)"/g, (_match, value) => {
    const kept = value.split(/\s+/).filter((name) => used.has(name));
    return kept.length ? ` class="${kept.join(' ')}"` : '';
  });
}

/**
 * Renders one email to a complete HTML document.
 *
 * @param {object} email     result of loadEmail()
 * @param {object} options
 * @param {object} options.target   result of getTarget()
 * @param {'output'|'preview'} [options.mode]
 * @param {string} [options.variant]  key of email.variants
 * @returns {{ html: string, headCss: string }}
 */
export function renderEmail(
  email,
  { target, mode = 'output', variant, emailsDir = EMAILS }
) {
  const theme = readTheme();
  const styles = compileStyles(theme);
  const env = createEnvironment({ target, theme, mode, emailsDir });
  const data = { ...email.data, ...(email.variants[variant] ?? {}) };

  const markup = env.render(`${email.name}/index.njk`, { email, data });

  let html = juice.inlineContent(markup, styles.inline, {
    // Widths, heights and bgcolor are written explicitly in the macros.
    applyWidthAttributes: false,
    applyHeightAttributes: false,
    applyAttributesTableElements: false
  });
  html = removeUnusedClasses(html, styles.head)
    // Replacer function: the CSS may contain `$`.
    .replace(HEAD_STYLES, () => styles.head)
    // The inliner shortens alt="" to a bare alt, which some tools report.
    .replace(/(<img\b[^>]*?\salt)(?=[\s>])/g, '$1=""')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{2,}/g, '\n');

  if (mode === 'preview' && target.renderPreview) {
    html = target.renderPreview(html, data);
  }

  return { html, headCss: styles.head };
}

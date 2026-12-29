import juicePackage from 'juice';
import nunjucks from 'nunjucks';

import config from '../email.config.js';
import { createFilters, withHiddenTags } from './filters.js';
import { EMAILS, SRC } from './paths.js';
import { readSample } from './sample.js';
import { compileStyles, readTheme } from './styles.js';
import { getSyntax } from './syntax/index.js';

const juice = juicePackage.default ?? juicePackage;
const HEAD_STYLES = '/* head styles */';

/** A typo in a variable name must stop the build, not print an empty string. */
function strictVars(target, mode) {
  const values = Object.fromEntries(
    Object.entries(target.vars).map(([key, value]) => [
      key,
      value[mode] ?? value.output
    ])
  );
  return new Proxy(values, {
    get(object, key) {
      if (typeof key === 'symbol' || key in object) return object[key];
      throw new Error(`Unknown variable "vars.${key}" (${target.name} target)`);
    }
  });
}

function createEnvironment({
  target,
  syntax,
  theme,
  mode,
  imageBase,
  emailsDir
}) {
  const { rich, attr } = createFilters(syntax.tag);
  const external = new RegExp(`^(?:https?:|${syntax.tag.source})`, 's');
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

  env.addFilter('rich', rich);
  env.addFilter('attr', attr);

  // Globals, not context: imported macros can only see globals.
  env.addGlobal('theme', theme);
  env.addGlobal('vars', strictVars(target, mode));
  env.addGlobal('image', (src) => (external.test(src) ? src : imageBase + src));
  // What people may change in the platform's editor. Prints nothing where
  // there is no such editor, so the same block suits every target.
  env.addGlobal('zone', (kind, name) => {
    const attribute = name && target.zones?.[kind]?.(name);
    return attribute ? ` ${attribute}` : '';
  });
  env.addGlobal('lang', config.lang);

  return env;
}

function getImageBase(target, mode) {
  if (mode === 'preview') return '/images/';
  if (config.imageBaseUrl) return `${config.imageBaseUrl.replace(/\/+$/, '')}/`;
  // In a ZIP the images lie next to the HTML.
  return target.zip ? '' : 'images/';
}

/**
 * Drops class names that no rule in <style> uses once CSS is inlined.
 * m-* (phones) and d-* (dark mode) only work through <style>, so an unknown
 * one is a typo: white text on white in dark mode, for example.
 */
function removeUnusedClasses(html, headCss) {
  const used = new Set(
    [...headCss.matchAll(/\.([a-zA-Z_][\w-]*)/g)].map((match) => match[1])
  );
  return html.replace(/ class="([^"{}*]*)"/g, (_match, value) => {
    const names = value.split(/\s+/);
    const typo = names.find((name) => /^[md]-/.test(name) && !used.has(name));
    if (typo) throw new Error(`No rule for class "${typo}" in head.scss`);
    // mso-*: rules for Outlook, in its own <style> in base.njk.
    const kept = names.filter(
      (name) => used.has(name) || name.startsWith('mso-')
    );
    return kept.length ? ` class="${kept.join(' ')}"` : '';
  });
}

/** Block markers are only needed to cut the email into blocks. */
const simplifyMarkers = (html) =>
  html.replace(/<!-- (\/?)block: ([\w-]+)(?: shared)? -->/g, '<!-- $1$2 -->');

/**
 * Renders one email to a complete HTML document.
 *
 * @param {object} email     result of loadEmail()
 * @param {object} options
 * @param {object} options.target   result of getTarget()
 * @param {'output'|'preview'} [options.mode]
 * @param {string} [options.variant]  variant of the email's sample data
 * @returns {{ html: string, subject: string, preheader: string }}
 */
export function renderEmail(
  email,
  { target, mode = 'output', variant, emailsDir = EMAILS }
) {
  const theme = readTheme();
  const styles = compileStyles(theme);
  const syntax = getSyntax(email, target);
  const imageBase = getImageBase(target, mode);
  const env = createEnvironment({
    target,
    syntax,
    theme,
    mode,
    imageBase,
    emailsDir
  });

  const markup = env.render(`${email.name}/index.njk`, {
    email: { ...email, ...target.meta }
  });

  let html = withHiddenTags(markup, syntax.tag, (source) =>
    juice.inlineContent(source, styles.inline, {
      // Widths, heights and bgcolor are written explicitly in the macros.
      applyWidthAttributes: false,
      applyHeightAttributes: false,
      applyAttributesTableElements: false
    })
  );
  html = removeUnusedClasses(html, styles.head)
    // Replacer function: the CSS may contain `$`.
    .replace(HEAD_STYLES, () => styles.head)
    // The inliner shortens alt="" to a bare alt, which some tools report.
    .replace(/(<img\b[^>]*?\salt)(?=[\s>])/g, '$1=""')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{2,}/g, '\n');
  if (!target.exportBlocks) html = simplifyMarkers(html);

  const isTemplate = mode !== 'preview' && target.platformTags;
  const raw = { html, subject: email.subject, preheader: email.preheader };
  if (isTemplate && !syntax.strict) return raw;

  // Templates are filled too, only to stop on a misspelt tag.
  const sample = readSample(email, syntax.name, variant, imageBase);
  const subject = syntax.fillText(email.subject, sample);
  const preheader = syntax.fillText(email.preheader, sample);
  const filled = {
    html: syntax.fillHtml(html, sample, { subject, preheader }),
    subject,
    preheader
  };
  // The local preview always shows filled emails, whatever the target is.
  return isTemplate ? raw : filled;
}

import config from '../email.config.js';
import { getSyntax, syntaxes } from './syntax/index.js';

/** Gmail clips the message at about 102 KB of HTML. */
export const GMAIL_LIMIT = 102 * 1024;
const SIZE_WARNING = 90 * 1024;

/** Issue builders, also for the targets' own checks. */
export const error = (message) => ({ level: 'error', message });
export const warning = (message) => ({ level: 'warning', message });

const attribute = (tag, name) =>
  tag
    .match(new RegExp(`\\s${name}=("([^"]*)"|'([^']*)')`))
    ?.slice(2)
    .find((value) => value !== undefined);

const unique = (list) => [...new Set(list)];

function checkSize(html) {
  const bytes = Buffer.byteLength(html);
  const size = `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes > GMAIL_LIMIT) {
    return [error(`HTML is ${size}: Gmail clips messages over 102 KB`)];
  }
  if (bytes > SIZE_WARNING) {
    return [warning(`HTML is ${size}: close to Gmail's 102 KB limit`)];
  }
  return [];
}

function checkImages(html, target, syntax) {
  const issues = [];
  for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) {
    const src = attribute(tag, 'src') ?? '';
    const isPlatformTag = syntax.tag.test(src);

    if (!src) issues.push(error('Image without src'));
    // alt="" is valid for decoration, a missing alt is not.
    if (attribute(tag, 'alt') === undefined) {
      issues.push(error(`Image without alt: ${src}`));
    }
    if (!attribute(tag, 'width')) {
      issues.push(error(`Image without width (breaks Outlook): ${src}`));
    }
    if (/\.(webp|avif|svg)(\?|$)/i.test(src)) {
      issues.push(error(`Unsupported image format, use PNG/JPG/GIF: ${src}`));
    }
    // A ZIP carries its images, the platform hosts them after the import.
    if (src && !target.zip && !isPlatformTag && !/^https?:/.test(src)) {
      issues.push(
        warning('Relative image paths: set imageBaseUrl before sending')
      );
    }
  }
  return issues;
}

function checkLinks(html) {
  const issues = [];
  for (const [tag] of html.matchAll(/<a\b[^>]*>/g)) {
    const href = attribute(tag, 'href');
    if (!href || href === '#') {
      issues.push(error('Link without a URL'));
    } else if (href.startsWith('#')) {
      issues.push(warning(`Placeholder link to replace: ${href}`));
    } else if (href.startsWith('http:')) {
      issues.push(warning(`Insecure link: ${href}`));
    }
  }
  return issues;
}

/**
 * Tables must balance both for Outlook, which reads the conditional comments,
 * and for everyone else, who doesn't.
 */
function checkTables(html) {
  const count = (source, pattern) => (source.match(pattern) ?? []).length;
  const views = {
    Outlook: html,
    'other clients': html.replace(/<!--\[if[\s\S]*?<!\[endif\]-->/g, '')
  };
  return Object.entries(views).flatMap(([client, source]) =>
    ['table', 'tr', 'td'].flatMap((tag) => {
      const opened = count(source, new RegExp(`<${tag}[\\s>]`, 'g'));
      const closed = count(source, new RegExp(`</${tag}>`, 'g'));
      return opened === closed
        ? []
        : [
            error(
              `Unbalanced <${tag}> for ${client}: ${opened} opened, ${closed} closed`
            )
          ];
    })
  );
}

/** Tags of another platform would be sent to people as text. */
function checkForeignTags(markup, target, syntax) {
  const allowed = target.platformTags ? String(syntax.trace) : '';
  const foreign = Object.values(syntaxes).filter(
    ({ trace }) => String(trace) !== allowed && trace.test(markup)
  );
  return foreign.map(({ trace }) =>
    error(
      `Platform tags that the ${target.name} target can't use: ${markup.match(trace)[0].trim()}`
    )
  );
}

function checkContent(html, email, target, syntax) {
  const issues = [];
  const markup = html.replace(/<style[\s\S]*?<\/style>/g, '');

  if (email.type === 'marketing' && !/unsubscribe/i.test(markup)) {
    issues.push(error('Marketing email without an unsubscribe link'));
  }
  if (/\[%|%\]|\[\[|\]\]/.test(markup)) {
    issues.push(error('Build-time tags left in the output'));
  }
  issues.push(...checkForeignTags(markup, target, syntax));
  if (/>\s*(undefined|null|NaN|\[object Object\])\s*</.test(markup)) {
    issues.push(error('Empty value printed as text (undefined, null, NaN)'));
  }

  // Text that someone still has to provide: "[ Verified review, 25 words ]" or
  // anything listed in `placeholders` in email.config.js.
  const visible = markup
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(new RegExp(syntax.tag, 'gs'), '')
    .replace(/&nbsp;/g, ' ');
  const placeholders = [
    ...[...visible.matchAll(/\[ [^\][<>]+ \]/g)].map(([text]) => text),
    ...config.placeholders.filter((text) => visible.includes(text))
  ];
  for (const text of placeholders) {
    issues.push(warning(`Placeholder text to replace: ${text}`));
  }

  for (const [property, pattern] of [
    ['display: flex/grid', /style="[^"]*display:\s*(inline-)?(flex|grid)/],
    ['position', /style="[^"]*[;"\s]position:/],
    ['var()', /style="[^"]*var\(/]
  ]) {
    if (pattern.test(markup)) {
      issues.push(warning(`Poorly supported CSS in email: ${property}`));
    }
  }
  return issues;
}

/** @returns {{ level: 'error'|'warning', message: string }[]} */
export function checkEmail(html, email, target) {
  const syntax = getSyntax(email, target);
  const issues = [
    ...checkSize(html),
    ...checkContent(html, email, target, syntax),
    ...checkTables(html),
    ...checkImages(html, target, syntax),
    ...checkLinks(html),
    ...(target.check?.(html, email) ?? [])
  ];
  return unique(issues.map((issue) => JSON.stringify(issue))).map((issue) =>
    JSON.parse(issue)
  );
}

/**
 * What is left of an email in clients that drop a part of it. Used by the
 * checks and by the preview, so this file must also run in a browser.
 */

const STYLE = /<style\b[^>]*>[\s\S]*?<\/style>/g;

const WEB_FONT = /<link\b[^>]*rel="stylesheet"[^>]*>/g;

/** Gmail drops <style> for some accounts and in clipped or forwarded emails. */
export const withoutStyles = (html) =>
  html.replace(STYLE, '').replace(WEB_FONT, '');

/** The markup Outlook on Windows reads: its own conditional comments. */
export const outlookMarkup = (html) =>
  html
    .replace(/<!--\[if !mso\]><!-->[\s\S]*?<!--<!\[endif\]-->/g, '')
    .replace(/<!--\[if mso\]>([\s\S]*?)<!\[endif\]-->/g, '$1');

// Word ignores these, so the layout must not depend on them.
const IGNORED_BY_WORD =
  /(?:^|;)\s*(?:max-width|max-height|border-radius|overflow|opacity|box-shadow|background-image|display:\s*inline-block)\b[^;]*/g;

/**
 * A rough copy of Outlook on Windows for a browser: its markup without the CSS
 * that Word ignores. It shows a broken structure, not exact spacing.
 */
export function likeOutlook(html) {
  return outlookMarkup(html)
    .replace(/<xml>[\s\S]*?<\/xml>/g, '')
    .replace(/@media[^{]*\{/g, '@media not all {')
    .replace(/<(\w+)([^>]*?)\sstyle="([^"]*)"/g, (_match, tag, rest, style) => {
      let css = /mso-hide:\s*all/.test(style) ? 'display:none' : style;
      css = css.replace(IGNORED_BY_WORD, '');
      // Padding works on table cells only, where it has its own property.
      if (tag !== 'td') css = css.replace(/(?:^|;)\s*padding[^;]*/g, '');
      // The width of an image comes from its attribute.
      if (tag === 'img') css = css.replace(/(?:^|;)\s*width:\s*[\d.]+%/g, '');
      css = css.replace(/mso-padding-alt:/g, 'padding:');
      return `<${tag}${rest} style="${css.replace(/^;/, '')}"`;
    });
}

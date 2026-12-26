import { readFileSync } from 'node:fs';
import path from 'node:path';

import * as sass from 'sass';

import { SRC } from './paths.js';

export function readTheme() {
  return JSON.parse(readFileSync(path.join(SRC, 'theme.json'), 'utf-8'));
}

const toMap = (object) =>
  `(${Object.entries(object)
    .map(([key, value]) => `'${key}': ${value}`)
    .join(', ')})`;

/**
 * Makes theme.json available in SCSS as `@use 'theme:tokens'`, so colours and
 * sizes live in one file for both the markup and the styles.
 */
function themeImporter(theme) {
  const contents = `
    @use 'sass:map';
    $width: ${theme.width}px;
    $gutter: ${theme.gutter}px;
    $breakpoint: ${theme.breakpoint}px;
    $colors: ${toMap(theme.colors)};
    $dark: ${toMap(theme.dark)};
    $font-heading: ${theme.fonts.heading};
    $font-body: ${theme.fonts.body};
    @function color($name) {
      @if not map.has-key($colors, $name) { @error 'Unknown colour: #{$name}'; }
      @return map.get($colors, $name);
    }
    @function dark($name) {
      @if not map.has-key($dark, $name) { @error 'Unknown dark colour: #{$name}'; }
      @return map.get($dark, $name);
    }
  `;
  return {
    canonicalize: (url) =>
      url === 'theme:tokens' ? new URL('theme:tokens') : null,
    load: () => ({ contents, syntax: 'scss' })
  };
}

/**
 * inline.scss → moved into style="" attributes.
 * head.scss   → stays in <style>: resets, media queries, dark mode.
 */
export function compileStyles(theme) {
  const compile = (file) =>
    sass.compile(path.join(SRC, 'styles', file), {
      importers: [themeImporter(theme)],
      style: 'expanded',
      charset: false
    }).css;

  return { inline: compile('inline.scss'), head: compile('head.scss') };
}

# VanillaEmailTMPL

Starter template for HTML emails: Nunjucks macros, SCSS that is inlined at build time, and a local preview. The output is plain HTML by default. Platform tags (Klaviyo) are an optional target.

## Quick start

Requires Node.js `>=22.12`.

```bash
npm install
npm run dev      # preview with live reload
npm run build    # dist/html/<email>/index.html + images/
```

| Script                  | Purpose                                                  |
| :---------------------- | :------------------------------------------------------- |
| `npm run dev:klaviyo`   | Preview with Klaviyo tags filled with sample data        |
| `npm run build:klaviyo` | Full emails and separate blocks in `dist/klaviyo/`       |
| `npm run publish:mark`  | Remember the current blocks as the ones live in Klaviyo  |
| `npm run check`         | Lint, formatting, tests, both builds (the same as in CI) |

## New project

1. Copy the template and choose `target` in `email.config.js`.
2. Put the client's brand, colours, fonts and address into `src/theme.json`. Both the markup and SCSS read it.
3. Replace the demo emails in `src/emails/` and the images in `src/images/`.
4. Set `imageBaseUrl` when you know where the images will be hosted. Relative paths are fine for a handoff, but not for a sent email.

## Structure

```
email.config.js            target, image host, project variables
src/
  theme.json               brand, colours, dark colours, fonts, sizes
  emails/<name>/           index.njk (blocks in order) + data.json (content)
  images/                  PNG, JPG or GIF at 2x size
  styles/inline.scss       moved into style="" at build time
  styles/head.scss         stays in <style>: phones (m-*), dark mode (d-*)
  template/
    layouts/base.njk       document, preheader, Outlook settings
    utilities/             section, columns, spacer, title, text, button, picture
    blocks/                header, hero, text, cta, coupon, product-grid,
                           product-list, summary, features, testimonial, footer
lib/                       render, inlining, checks, targets
preview/                   preview UI
published.<target>.json    hashes of the live blocks (created by publish:mark)
```

## Emails

`data.json` holds the content:

```json
{
  "subject": "Welcome",
  "preheader": "Inbox preview text",
  "type": "marketing",
  "data": { "title": "Hello" },
  "variants": { "long-names": { "title": "A much longer title" } }
}
```

- `type`: `marketing` must have an unsubscribe link, `transactional` need not.
- `variants` replace top-level keys of `data`. Use them to preview long names, one item, no discount.
- `targets` (optional), e.g. `["klaviyo"]`, skips the email for other targets.

## Template tags

Build-time tags are `[[ value ]]`, `[% block %]` and `[# comment #]`, because `{{ }}` and `{% %}` belong to the email platform and are exported untouched.

```njk
[[ cta.cta({ value: 'Shop now', url: 'https://example.com' }) ]]
```

Every block is built with `layout.section()`. It has its own width, background and Outlook wrapper, so it can be pasted into a block editor alone.

## Targets

A target supplies the values that depend on the platform. Templates use neutral names:

| Template              | `html`         | `klaviyo`                           |
| :-------------------- | :------------- | :---------------------------------- |
| `vars.firstName`      | `there`        | `{{ first_name\|default:'there' }}` |
| `vars.unsubscribeUrl` | `#unsubscribe` | `{% unsubscribe_link %}`            |

Add your own in `email.config.js` → `vars`. An unknown name stops the build.

Loops and conditions are written in the platform's own syntax around the shared blocks: see `src/emails/abandoned-cart/`. To support another platform, add a file to `lib/targets/` and register it in `lib/targets/index.js`.

### Klaviyo

1. `npm run build:klaviyo`, then paste the files from `dist/klaviyo/<email>/blocks/`, `00-styles.html` first.
2. `npm run publish:mark` and commit `published.klaviyo.json`.
3. After later edits, the build lists the blocks to update.

The local preview uses LiquidJS, which doesn't support `{% with %}` or filters inside `{% if %}`. The export isn't affected.

## Checks

The build fails on: more than 102 KB of HTML, images without `alt` or `width`, WebP/SVG images, empty links, unbalanced tables, leftover tags, and marketing emails without an unsubscribe link. It warns about placeholders, relative image paths and poorly supported CSS.

They don't replace a real send. Before handing off, test in Gmail, Apple Mail and classic Outlook for Windows.

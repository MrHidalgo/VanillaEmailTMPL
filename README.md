# VanillaEmailTMPL

Starter template for HTML emails: Nunjucks macros, SCSS that is inlined at build time, and a local preview. One source gives static HTML, templates for any backend, or blocks for Klaviyo.

## Quick start

Requires Node.js `>=22.12` and Google Chrome (only for `check:width`).

```bash
npm install
npm run dev      # preview with live reload
npm run build    # dist/html/: static emails + images/
```

| Script                           | Purpose                                                        |
| :------------------------------- | :------------------------------------------------------------- |
| `npm run build:server`           | Templates with neutral `{{ }}` tags in `dist/server/`          |
| `npm run build:klaviyo`          | Full emails and separate blocks in `dist/klaviyo/`             |
| `npm run dev:server`, `:klaviyo` | Preview another target                                         |
| `npm run build -- --variants`    | Also export every sample data variant, for review              |
| `npm run publish:mark`           | Remember the current blocks as the ones live in Klaviyo        |
| `npm run check`                  | Lint, formatting, tests, all builds, width (the same as in CI) |

## Which target

| The client says                      | Target                           | You hand over                      |
| :----------------------------------- | :------------------------------- | :--------------------------------- |
| Nothing, or "just HTML"              | `html`                           | Static emails with no tags         |
| "Our own server", or not decided yet | `server`, and `html` as examples | Templates, images, `manifest.json` |
| Klaviyo                              | `klaviyo`                        | Blocks to paste                    |

Write emails with changing data once, with neutral tags. `html` fills them with the sample data, `server` keeps them, so the decision can wait. If the platform turns out to have its own syntax, add a file to `lib/targets/` and rename the tags in the emails; the blocks stay the same.

## New project

1. Choose `target` and `lang` in `email.config.js`.
2. Put the client's brand, colours, fonts and address into `src/theme.json`. Both the markup and SCSS read it.
3. Replace the demo emails in `src/emails/`, the data in `src/samples/` and the images in `src/images/`.
4. Set `imageBaseUrl` when you know where the images will be hosted. Relative paths are fine for a handoff, but not for a sent email.

The blocks are a skeleton, not a style. Redesign them for each brand, so two clients never get the same-looking email.

## Structure

```
email.config.js            target, language, image host, project variables
src/
  theme.json               brand, colours, dark colours, fonts, sizes
  emails/<name>/           index.njk (blocks and copy) + data.json (subject, type)
  samples/                 example data for the tags, with variants
  images/                  PNG, JPG or GIF at 2x size
  styles/inline.scss       moved into style="" at build time (c-*)
  styles/head.scss         stays in <style>: phones (m-*), dark mode (d-*)
  template/
    layouts/base.njk       document, preheader, Outlook settings
    utilities/             section, columns, media, spacer, title, text, button …
    blocks/                header, hero, text, cta, coupon, product-grid,
                           product-list, summary, progress, steps, media,
                           features, testimonial, footer
lib/                       render, inlining, checks, targets
preview/                   preview UI
published.<target>.json    hashes of the live blocks (created by publish:mark)
```

## Emails

`data.json`:

- `subject`, `preheader`: may contain tags.
- `type`: `marketing` must have an unsubscribe link, `transactional` need not.
- `targets` (optional), e.g. `["klaviyo"]`: skips the email for other targets.
- `sample` (optional): file in `src/samples/`, `default` if omitted.
- `variants` (optional): cases from that file to preview and test: long names, one item, no discount.
- `base` (optional): a variant the email is always sent for.

A sample holds `data` and `variants`; a variant lists only what differs. Lists are replaced, not merged. `"image:mug.png"` points to `src/images/`. A tag that is missing from the sample stops the build, so the sample always documents the full data.

## Template tags

Build-time tags are `[[ value ]]`, `[% block %]` and `[# comment #]`, because `{{ }}` and `{% %}` belong to the email platform and are exported untouched.

```njk
[[ cta.cta({ value: 'View your order', url: '{{ links.order }}' }) ]]
[[ tags.when('order.discount != ""', '…') ]]
```

Values that differ between targets have neutral names. Add your own in `email.config.js` → `vars`. An unknown name stops the build.

| Template              | `html`             | `server`                    | `klaviyo`                           |
| :-------------------- | :----------------- | :-------------------------- | :---------------------------------- |
| `vars.firstName`      | `there`            | `{{ customer.first_name }}` | `{{ first_name\|default:'there' }}` |
| `vars.unsubscribeUrl` | `#unsubscribe`     | `{{ links.unsubscribe }}`   | `{% unsubscribe_link %}`            |
| `vars.preferencesUrl` | `#preferences`     | `{{ links.preferences }}`   | `{% manage_preferences_link %}`     |
| `vars.browserUrl`     | `#view-in-browser` | `{{ links.browser }}`       | `{% web_view_link %}`               |
| `vars.year`           | Year of the build  | `{{ year }}`                | `{% today "%Y" %}`                  |

## Handing over to a backend

1. Set `imageBaseUrl`, run `npm run build:server` and upload `dist/server/images/`.
2. The server renders `dist/server/<email>.html` with data shaped like `src/samples/default.json`. Subjects and preheaders are in `manifest.json`.

Only the syntax shared by Jinja2, Django, Twig, Nunjucks and Liquid is allowed, and the build checks it: `{{ a.b }}`, `{% if a.b == "x" %} … {% else %} … {% endif %}`, `{% for item in a.list %} … {% endfor %}`. No filters, so the server passes ready-made prices and dates.

- **Turn on HTML autoescaping** for the body. Don't escape the subject: it is plain text.
- **A link must not change anything on GET.** Mail scanners open links on their own. "Approve" or "Cancel" leads to a page where a button sends a POST.
- Personal links need an unguessable token, not just an order number.
- Marketing emails also need the `List-Unsubscribe` and `List-Unsubscribe-Post` headers.

## Klaviyo

1. `npm run build:klaviyo`. Paste the files from `dist/klaviyo/blocks/`, `styles` first:
   - **U, universal**: `shared/<block>.html`, once for all emails.
   - **L, local**: `<email>/NN-L-<block>.html`, in that email only.
2. `npm run publish:mark` and commit `published.klaviyo.json`.
3. After later edits, the build lists the blocks to update.

A universal block has `shared: true` in `layout.section()`. The build stops if it isn't the same in every email. Loops and conditions use Klaviyo's own syntax: see `src/emails/abandoned-cart/`.

The local preview only imitates Klaviyo. Check its own preview before going live.

## Rules that save time

- **Outlook on Windows** ignores rounded corners and phone images, and shows straight corners and the desktop picture instead.
- **Dark mode**: give every background a `d-bg-*` class and every text a `d-*` class. A class without a rule in `head.scss` stops the build. For a light-only brand, set both `color-scheme` meta tags and `:root` to `light only` and remove the dark rules.
- **Pictures with detail** need their own crop for phones: `phoneSrc` in `ui.picture()`.
- **Web fonts**: set `fonts.url` in `theme.json`. Only some clients load them, mostly Apple Mail, so check the fallback size too.
- **Text to be written** goes in spaced brackets: `[ Verified review, 25 words ]`. The build reports it.
- **Ukrainian copy**: non-breaking spaces after short words and numbers are added by the build.

## Checks

The build fails on: more than 102 KB of HTML, images without `alt` or `width`, missing or WebP/SVG images, empty links, unbalanced tables, leftover or unsupported tags, and marketing emails without an unsubscribe link. It warns about placeholders, relative image paths and poorly supported CSS. `check:width` opens every email and variant in Chrome at 320–600 px.

They don't replace a real send. Before handing off, test in Gmail, Apple Mail and classic Outlook for Windows.

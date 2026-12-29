# VanillaEmailTMPL

Starter template for HTML emails: Nunjucks macros, SCSS that is inlined at build time, and a local preview. One set of blocks gives static HTML, templates for any backend, blocks for Klaviyo or ZIPs for Mailchimp.

## Quick start

Requires Node.js `>=22.12` and Google Chrome (only for `check:width`).

```bash
npm install
npm run dev      # preview with live reload
npm run build    # dist/html/: static emails + images/
```

| Script                                         | Purpose                                                        |
| :--------------------------------------------- | :------------------------------------------------------------- |
| `npm run build:server`                         | Templates with neutral `{{ }}` tags in `dist/server/`          |
| `npm run build:klaviyo`                        | Full emails and separate blocks in `dist/klaviyo/`             |
| `npm run build:mailchimp`                      | A ZIP per email in `dist/mailchimp/`                           |
| `npm run dev:server`, `:klaviyo`, `:mailchimp` | Preview another target                                         |
| `npm run build -- --variants`                  | Also export every sample data variant, for review              |
| `npm run publish:mark`                         | Remember the current blocks as the ones live in Klaviyo        |
| `npm run check`                                | Lint, formatting, tests, all builds, width (the same as in CI) |

## Which target

| The client says                      | Target                           | You hand over                      |
| :----------------------------------- | :------------------------------- | :--------------------------------- |
| Nothing, or "just HTML"              | `html`                           | Static emails with no tags         |
| "Our own server", or not decided yet | `server`, and `html` as examples | Templates, images, `manifest.json` |
| Klaviyo                              | `klaviyo`                        | Blocks to paste                    |
| Mailchimp                            | `mailchimp`                      | ZIPs to import                     |

If the platform isn't known yet, write emails with neutral tags: `html` fills them with the sample data, `server` keeps them, so the decision can wait. If it turns out to be Klaviyo or Mailchimp, only the tags in the emails change; the blocks stay the same.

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
  samples/                 example data for the tags, one file per syntax
  images/                  PNG, JPG or GIF at 2x size
  styles/inline.scss       moved into style="" at build time (c-*)
  styles/head.scss         stays in <style>: phones (m-*), dark mode (d-*)
  template/
    layouts/base.njk       document, preheader, Outlook settings
    utilities/             section, columns, media, spacer, title, text, button …
    blocks/                header, hero, text, cta, coupon, product-grid,
                           product-list, summary, progress, steps, media,
                           features, testimonial, footer
lib/                       render, inlining, checks, syntax/, targets/
preview/                   preview UI
published.<target>.json    hashes of the live blocks (created by publish:mark)
```

## Emails

`data.json`:

- `subject`, `preheader`: may contain tags.
- `type`: `marketing` must have an unsubscribe link, `transactional` need not.
- `syntax` (optional): whose tags the email is written with, see below.
- `sample` (optional): file in `src/samples/`, by default named after the syntax.
- `variants` (optional): cases from that file to preview and test: long names, one item, no discount.
- `base` (optional): a variant the email is always sent for.

A sample holds `data` and `variants`; a variant lists only what differs. Lists are replaced, not merged. `"image:mug.png"` points to `src/images/`. A tag that is missing from the sample stops the build, so the sample always documents the full data.

## Syntaxes stay apart

| `syntax`    | Tags                         | Built for           |
| :---------- | :--------------------------- | :------------------ |
| none        | Only `vars.*`                | Every target        |
| `neutral`   | `{{ order.number }}`         | `server`, `html`    |
| `klaviyo`   | `{{ event.x\|default:'y' }}` | `klaviyo`, `html`   |
| `mailchimp` | `*\|FNAME\|*`                | `mailchimp`, `html` |

An email never gets into a target that can't read its tags, and tags of another platform stop the build. Each syntax is one file in `lib/syntax/`, each target one file in `lib/targets/`; nothing else knows about them. To add a platform:

1. `lib/syntax/<name>.js`: what a tag looks like and how to fill it. Skip this if the platform uses one of the syntaxes above.
2. `lib/targets/<name>.js`: `vars`, the export format and the platform's own checks.
3. Register both in the `index.js` next to them and add `src/samples/<name>.json`.

## Template tags

Build-time tags are `[[ value ]]`, `[% block %]` and `[# comment #]`. Everything else belongs to the email platform and is exported untouched.

```njk
[[ cta.cta({ value: 'View your order', url: '{{ links.order }}' }) ]]
[[ tags.when('order.discount != ""', '…') ]]
```

Values that differ between targets have neutral names. Add your own in `email.config.js` → `vars`. An unknown name stops the build.

| Template              | `html`             | `server`                    | `klaviyo`                           | `mailchimp`              |
| :-------------------- | :----------------- | :-------------------------- | :---------------------------------- | :----------------------- |
| `vars.firstName`      | `there`            | `{{ customer.first_name }}` | `{{ first_name\|default:'there' }}` | `*\|FNAME\|*` or `there` |
| `vars.unsubscribeUrl` | `#unsubscribe`     | `{{ links.unsubscribe }}`   | `{% unsubscribe_link %}`            | `*\|UNSUB\|*`            |
| `vars.preferencesUrl` | `#preferences`     | `{{ links.preferences }}`   | `{% manage_preferences_link %}`     | `*\|UPDATE_PROFILE\|*`   |
| `vars.browserUrl`     | `#view-in-browser` | `{{ links.browser }}`       | `{% web_view_link %}`               | `*\|ARCHIVE\|*`          |
| `vars.year`           | Year of the build  | `{{ year }}`                | `{% today "%Y" %}`                  | `*\|CURRENT_YEAR\|*`     |

## Handing over to a backend

1. Set `imageBaseUrl`, run `npm run build:server` and upload `dist/server/images/`.
2. The server renders `dist/server/<email>.html` with data shaped like `src/samples/neutral.json`. Subjects and preheaders are in `manifest.json`.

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

## Mailchimp

1. `npm run build:mailchimp`
2. **Email templates → Code your own → Import ZIP**, choose `dist/mailchimp/<email>.zip`. The images come with it.
3. Create the audience fields listed in `src/samples/mailchimp.json`, names up to 10 characters. Use the **Text** type for dates: the field holds "Thursday, March 11".
4. Copy the subject and preview text from `manifest.json`.

What people can change in the editor is set with props:

- `edit: 'hero'` makes the texts, buttons and images of a block editable (`mc:edit`). The prefix must be unique in the email. Without it the block is locked.
- `steps` with `edit` also lets them add, copy and delete a step (`mc:repeatable`).
- `hideable: true` lets them switch the block off (`mc:hideable`).

Keep blocks made of audience fields locked, and don't rename an area once its template is in use: campaigns lose the text in it. Other targets ignore these props.

Mailchimp doesn't sync blocks between templates. After changing the header or footer, build and import the ZIPs again.

## Rules that save time

- **Outlook on Windows** ignores rounded corners and phone images, and shows straight corners and the desktop picture instead.
- **Dark mode**: give every background a `d-bg-*` class and every text a `d-*` class. A class without a rule in `head.scss` stops the build. For a light-only brand, set both `color-scheme` meta tags and `:root` to `light only` and remove the dark rules.
- **Phones**: `mpt` and `mpb` in `layout.section()` set smaller vertical padding, `wide: true` stretches a button.
- **Buttons in dark mode** use `button` and `button-text` in `dark` in `theme.json`, so a dark button doesn't vanish.
- **Large pictures** need `fluid: true` in `ui.picture()`, or they stretch the email where `<style>` is dropped.
- **Pictures with detail** need their own crop for phones: `phoneSrc` in `ui.picture()`.
- **Web fonts**: set `fonts.url` in `theme.json`, and `outlook` and `outlookHeading` for Outlook on Windows. Only some clients load them, mostly Apple Mail, so check the fallback size too.
- **Text to be written** goes in spaced brackets: `[ Verified review, 25 words ]`. The build reports it.
- **Ukrainian copy**: non-breaking spaces after short words and numbers are added by the build.

## Checks

**`npm run build`** fails on:

- HTML and CSS that Gmail, Apple Mail or Outlook don't support, by [caniemail.com](https://www.caniemail.com) data. Only the base of the email is checked, without `<style>`: rules in `head.scss` are improvements, and the email must work without them.
- more than 102 KB of HTML, unbalanced tables, broken `style` attributes;
- images without `alt` or `width`, missing or WebP/SVG images, empty links;
- misspelt, leftover or foreign tags, and marketing emails without an unsubscribe link.

It warns about placeholders and relative image paths.

If an unsupported feature has a safe fallback, allow it in `email.config.js` and say why:

```js
allowedFeatures: { 'background-image': 'Outlook shows the solid colour under it' }
```

**`npm run check:width`** opens every email and variant in Chrome: at 320–600 px, the same without `<style>` (some Gmail accounts drop it), and in a rough copy of Outlook on Windows, where a block without its own table fills the window.

**In the preview**, the Client menu shows the last two.

### What still needs a real send

- Outlook on Windows draws with Word. The copy shows a broken structure, not spacing.
- Gmail and Outlook recolour emails in dark mode in their own way.
- caniemail data is as fresh as the installed package: update it now and then.

Before handing off, send a test to Gmail, Apple Mail and classic Outlook for Windows.

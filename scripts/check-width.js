/**
 * Opens every email with every sample data variant in Chrome and fails if it
 * is wider than the screen, also without <style>, or if it falls apart in a
 * rough copy of Outlook on Windows. Uses the installed Google Chrome.
 */
import puppeteer from 'puppeteer-core';

import { likeOutlook, withoutStyles } from '../lib/clients.js';
import { listEmails } from '../lib/emails.js';
import { renderEmail } from '../lib/render.js';
import { readTheme } from '../lib/styles.js';
import { getTarget, targetNames } from '../lib/targets/index.js';

const WIDTHS = [320, 360, 375, 390, 430, 600];
const VIEWS = { 'full support': (html) => html, 'no <style>': withoutStyles };

/** Outlook has no max-width: without its own tables a block fills the window. */
const measureWidest = `Math.max(
  ...[...document.querySelectorAll('table table, img')].map(
    (element) => element.getBoundingClientRect().width
  )
)`;

const browser = await puppeteer.launch({
  channel: 'chrome',
  // GitHub's runners and root users can't use Chrome's own sandbox.
  args: process.env.CI || process.getuid?.() === 0 ? ['--no-sandbox'] : []
});
const problems = [];
const { width: emailWidth } = readTheme();

try {
  const page = await browser.newPage();
  // Image sizes are set in the markup, so the files are not needed.
  await page.setRequestInterception(true);
  page.on('request', (request) =>
    request.url().startsWith('http') ? request.abort() : request.continue()
  );

  const cases = targetNames.flatMap((name) =>
    listEmails(getTarget(name)).flatMap((email) =>
      [undefined, ...email.variants].map((variant) => ({
        target: getTarget(name),
        email,
        variant
      }))
    )
  );
  for (const { target, email, variant } of cases) {
    const { html } = renderEmail(email, { target, variant, mode: 'preview' });
    const name = `${target.name}/${email.name} (${variant ?? 'default'})`;

    for (const [view, transform] of Object.entries(VIEWS)) {
      for (const width of WIDTHS) {
        await page.setViewport({ width, height: 800 });
        await page.setContent(transform(html));
        const actual = await page.evaluate(
          'document.documentElement.scrollWidth'
        );
        if (actual > width) {
          problems.push(`${name}, ${view}: ${actual}px on a ${width}px screen`);
        }
      }
    }

    await page.setViewport({ width: 1000, height: 800 });
    await page.setContent(likeOutlook(html));
    const widest = Math.round(await page.evaluate(measureWidest));
    if (widest > emailWidth) {
      problems.push(`${name}, Outlook: ${widest}px instead of ${emailWidth}px`);
    }
  }
} finally {
  await browser.close();
}

if (problems.length) {
  console.error(`✖ Too wide:\n  ${problems.join('\n  ')}`);
  process.exitCode = 1;
} else {
  console.log(
    `Every email fits screens from ${WIDTHS[0]}px and holds its width in Outlook`
  );
}

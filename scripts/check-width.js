/**
 * Opens every email with every sample data variant in Chrome and fails if it
 * is wider than the screen. Uses the installed Google Chrome.
 */
import puppeteer from 'puppeteer-core';

import { listEmails } from '../lib/emails.js';
import { renderEmail } from '../lib/render.js';
import { getTarget, targetNames } from '../lib/targets/index.js';

const WIDTHS = [320, 360, 375, 390, 430, 600];

const browser = await puppeteer.launch({
  channel: 'chrome',
  // GitHub's runners and root users can't use Chrome's own sandbox.
  args: process.env.CI || process.getuid?.() === 0 ? ['--no-sandbox'] : []
});
const problems = [];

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
    for (const width of WIDTHS) {
      await page.setViewport({ width, height: 800 });
      await page.setContent(html);
      const actual = await page.evaluate(
        'document.documentElement.scrollWidth'
      );
      if (actual > width) {
        problems.push(
          `${target.name}/${email.name} (${variant ?? 'default'}): ${actual}px on a ${width}px screen`
        );
      }
    }
  }
} finally {
  await browser.close();
}

if (problems.length) {
  console.error(`✖ Wider than the screen:\n  ${problems.join('\n  ')}`);
  process.exitCode = 1;
} else {
  console.log(`Every email fits screens from ${WIDTHS[0]}px`);
}

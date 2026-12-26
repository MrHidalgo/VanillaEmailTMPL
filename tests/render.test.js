import { describe, expect, it } from 'vitest';

import { checkEmail } from '../lib/checks.js';
import { listEmails, loadEmail } from '../lib/emails.js';
import { renderEmail } from '../lib/render.js';
import { getTarget } from '../lib/targets/index.js';

const html = getTarget('html');
const klaviyo = getTarget('klaviyo');

describe.each([html, klaviyo])('every email, $name target', (target) => {
  const cases = listEmails(target.name).flatMap((email) =>
    [undefined, ...Object.keys(email.variants)].map((variant) => [
      email.name,
      variant ?? 'default',
      email,
      variant
    ])
  );

  it.each(cases)('%s (%s) has no errors', (_name, _label, email, variant) => {
    const { html: output } = renderEmail(email, { target, variant });
    const errors = checkEmail(output, email, target).filter(
      ({ level }) => level === 'error'
    );
    expect(errors).toEqual([]);
  });
});

describe('html target', () => {
  it('has no platform tags', () => {
    const { html: output } = renderEmail(loadEmail('welcome'), {
      target: html
    });
    expect(output).not.toMatch(/\{\{|\{%/);
    expect(output).toContain('Hi there,');
  });

  it('skips emails written for another platform', () => {
    const names = listEmails('html').map(({ name }) => name);
    expect(names).not.toContain('abandoned-cart');
  });
});

describe('klaviyo target', () => {
  const email = loadEmail('abandoned-cart');

  it('exports platform tags untouched', () => {
    const { html: output } = renderEmail(email, { target: klaviyo });
    expect(output).toContain('{% for item in event.extra.line_items %}');
    expect(output).toContain('{{ item.line_price|floatformat:"2g" }}');
    expect(output).toContain(
      `href="{{ event.extra.checkout_url|default:'https://example.com/cart' }}"`
    );
    expect(output).toContain('href="{% unsubscribe_link %}"');
  });

  it('fills them with sample data in the preview', () => {
    const { html: output } = renderEmail(email, {
      target: klaviyo,
      mode: 'preview'
    });
    expect(output).toContain('$1,750.85');
    expect(output).toContain('Hi Anna');
    expect(output).not.toMatch(/\{\{|\{%/);
  });
});

it('keeps Outlook comments and media queries, inlines the rest', () => {
  const { html: output } = renderEmail(loadEmail('welcome'), { target: html });
  expect(output).toContain('<!--[if mso]>');
  expect(output).toContain('@media only screen and (max-width: 600px)');
  expect(output).not.toContain('class="c-');
});

it('stops on an unknown variable', () => {
  const target = { ...html, vars: {} };
  expect(() => renderEmail(loadEmail('welcome'), { target })).toThrow(
    /vars\.firstName/
  );
});

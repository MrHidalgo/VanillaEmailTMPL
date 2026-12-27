import { describe, expect, it } from 'vitest';

import { splitBlocks } from '../lib/blocks.js';
import { checkEmail } from '../lib/checks.js';
import { listEmails, loadEmail } from '../lib/emails.js';
import { renderEmail } from '../lib/render.js';
import { getTarget, targetNames } from '../lib/targets/index.js';

const html = getTarget('html');
const server = getTarget('server');
const klaviyo = getTarget('klaviyo');
const render = (name, target, options) =>
  renderEmail(loadEmail(name), { target, ...options });

describe.each(targetNames)('every email, %s target', (targetName) => {
  const target = getTarget(targetName);
  const cases = listEmails(targetName).flatMap((email) =>
    [undefined, ...email.variants].map((variant) => [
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

  it.each(cases)('%s (%s) previews', (_name, _label, email, variant) => {
    const preview = renderEmail(email, { target, variant, mode: 'preview' });
    expect(Object.values(preview).join('\n')).not.toMatch(
      /\{\{|\{%|NaN|undefined|\[object/
    );
  });
});

describe('html target', () => {
  it('has no platform tags and no block markers', () => {
    const { html: output, subject } = render('order-confirmation', html);
    expect(output).not.toMatch(/\{\{|\{%|block:/);
    expect(output).toContain('src="images/mug.png"');
    expect(subject).toBe('Your order #1042 is confirmed');
  });

  it('greets everyone the same way, not with a test name', () => {
    expect(render('welcome', html).html).toContain('Hi there,');
  });

  it('skips emails written for another platform', () => {
    const names = listEmails('html').map(({ name }) => name);
    expect(names).not.toContain('abandoned-cart');
  });

  it('follows the conditions in the sample data', () => {
    const variant = { variant: 'one-item' };
    expect(render('order-confirmation', html).html).not.toContain('Discount');
    expect(render('order-confirmation', html, variant).html).toContain(
      'Discount'
    );
  });
});

describe('server target', () => {
  it('keeps the tags, also inside attributes and conditions', () => {
    const { html: output, subject } = render('order-confirmation', server);
    expect(output).toContain('href="{{ links.order }}"');
    expect(output).toContain('{% if item.old_price != "" %}');
    expect(subject).toBe('Your order #{{ order.number }} is confirmed');
    expect(output).not.toContain('__TAG');
  });
});

describe('klaviyo target', () => {
  it('exports platform tags untouched', () => {
    const { html: output } = render('abandoned-cart', klaviyo);
    expect(output).toContain('{% for item in event.extra.line_items %}');
    expect(output).toContain('{{ item.line_price|floatformat:"2g" }}');
    expect(output).toContain(
      `href="{{ event.extra.checkout_url|default:'https://example.com/cart' }}"`
    );
    expect(output).toContain('href="{% unsubscribe_link %}"');
  });

  it('puts the styles with the Outlook settings first', () => {
    const [styles] = splitBlocks(render('welcome', klaviyo).html);
    expect(styles.file).toBe('00-U-styles.html');
    expect(styles.html).toContain('<o:PixelsPerInch>96</o:PixelsPerInch>');
    expect(styles.html).toContain('@media only screen');
  });

  it.each([
    ['{{ list|length }} item{{ list|length|pluralize }}', '4 items'],
    ["{% for i in list|slice:':3' %}{{ i }}{% endfor %}", '123'],
    ['{% if list|length > 3 %}yes{% else %}no{% endif %}', 'yes'],
    ["{% if event|lookup:'$value' > 3000 %}big{% endif %}", 'big'],
    ['{{ event|lookup:\'$value\'|divide:4|floatformat:"2g" }}', '1,000.25'],
    ["{{ event.empty.0|default:'none' }}", 'none'],
    ["{% coupon_code 'SAMPLE' %}", 'SAMPLE-A1B2C3']
  ])('previews %s', (template, expected) => {
    const data = { list: [1, 2, 3, 4], event: { $value: 4001, empty: [] } };
    expect(klaviyo.fill(template, data)).toBe(expected);
  });
});

it('keeps Outlook comments, media queries and dark mode, inlines the rest', () => {
  const { html: output } = render('welcome', html);
  expect(output).toContain('<!--[if mso]>');
  expect(output).toContain('@media only screen and (max-width: 600px)');
  expect(output).toContain('[data-ogsb] .d-bg-surface');
  expect(output).toContain('class="d-bg-surface"');
  expect(output).not.toContain('class="c-');
});

it('stops on an unknown variable', () => {
  const target = { ...html, vars: {} };
  expect(() => render('welcome', target)).toThrow(/vars\.firstName/);
});

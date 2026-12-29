import { describe, expect, it } from 'vitest';

import { splitBlocks } from '../lib/blocks.js';
import { checkEmail } from '../lib/checks.js';
import { listEmails, loadEmail } from '../lib/emails.js';
import { renderEmail } from '../lib/render.js';
import { syntaxes } from '../lib/syntax/index.js';
import { getTarget, targetNames } from '../lib/targets/index.js';

const html = getTarget('html');
const server = getTarget('server');
const klaviyo = getTarget('klaviyo');
const mailchimp = getTarget('mailchimp');
const render = (name, target, options) =>
  renderEmail(loadEmail(name), { target, ...options });

describe.each(targetNames)('every email, %s target', (targetName) => {
  const target = getTarget(targetName);
  const cases = listEmails(target).flatMap((email) =>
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
      /\{\{|\{%|\*\||NaN|undefined|\[object/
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

  it.each(['order-confirmation', 'abandoned-cart', 'class-reminder'])(
    'fills %s, whatever syntax it is written in',
    (name) => {
      const { html: output } = render(name, html);
      expect(output).not.toMatch(/\{\{|\{%|\*\||\smc:/);
    }
  );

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
    expect(syntaxes.klaviyo.fillHtml(template, data)).toBe(expected);
  });
});

describe('mailchimp target', () => {
  it('keeps merge tags and marks the editable areas', () => {
    const { html: output, subject } = render('class-reminder', mailchimp);
    expect(output).toContain('See you on *|CDATE|*');
    expect(output).toContain('<title>*|MC:SUBJECT|*</title>');
    expect(output).toContain('mc:edit="prepare_1_title"');
    expect(output).toContain('mc:repeatable="prepare_row"');
    expect(output).toContain('*|LIST:ADDRESSLINE|*');
    expect(output).not.toContain('__TAG');
    expect(subject).toBe('Your pottery class: *|CDATE|*');
  });

  it('puts images next to the HTML and lets people hide blocks', () => {
    const { html: output } = render('welcome', mailchimp);
    expect(output).toContain('src="bowl.png"');
    expect(output).toContain('<div mc:hideable');
  });

  it('marks nothing in the header and footer', () => {
    const { html: output } = render('welcome', mailchimp);
    for (const name of ['header', 'footer']) {
      const [, block] = output.split(new RegExp(`<!-- /?${name} -->`));
      expect(block).toContain('<table');
      expect(block).not.toContain('mc:');
    }
  });
});

describe('platforms stay apart', () => {
  it.each([
    ['server', ['order-confirmation', 'welcome']],
    ['klaviyo', ['abandoned-cart', 'welcome']],
    ['mailchimp', ['class-reminder', 'welcome']]
  ])('%s gets its own emails and the ones without tags', (name, expected) => {
    const emails = listEmails(getTarget(name));
    expect(emails.map((email) => email.name)).toEqual(expected);
  });

  it.each([
    ['server', '*|FNAME|*'],
    ['klaviyo', '*|FNAME|*'],
    ['mailchimp', '{{ first_name }}'],
    ['mailchimp', '{% unsubscribe_link %}'],
    ['server', '<p mc:edit="a">x</p>'],
    ['html', '{{ first_name }}'],
    ['html', '*|FNAME|*']
  ])('%s rejects %s', (name, source) => {
    const email = { type: 'transactional', subject: '', preheader: '' };
    const messages = checkEmail(source, email, getTarget(name)).map(
      ({ message }) => message
    );
    expect(messages.join()).toContain(`the ${name} target can't use`);
  });

  it('gives every target the same variables', () => {
    const names = targetNames.map((name) =>
      Object.keys(getTarget(name).vars).sort()
    );
    names.forEach((list) => expect(list).toEqual(names[0]));
  });
});

it.each([
  [server, 'order-confirmation', '{{ order.totl }}'],
  [mailchimp, 'class-reminder', '*|CDTAE|*']
])('stops a template with a misspelt tag', (target, name, subject) => {
  expect(() =>
    renderEmail({ ...loadEmail(name), subject }, { target })
  ).toThrow(/totl|CDTAE/);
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

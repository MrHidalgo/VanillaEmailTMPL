import { Liquid } from 'liquidjs';

/**
 * Klaviyo templates use Django syntax. LiquidJS is close enough for a local
 * preview, but not identical: `{% with %}` and filters inside `{% if %}` are
 * not supported. The export never goes through it. The final check is always
 * Klaviyo's own preview.
 */
const engine = new Liquid();

const formatNumber = (value, digits) =>
  Number(value).toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  });

// floatformat:0 → "3", floatformat:"2g" → "1,750.85"
engine.registerFilter('floatformat', (value, format = 1) => {
  const digits = Math.abs(parseInt(format, 10)) || 0;
  return String(format).endsWith('g')
    ? formatNumber(value, digits)
    : Number(value).toFixed(digits);
});
engine.registerFilter('truncatechars', (value, max) => {
  const text = String(value ?? '');
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
});
engine.registerFilter('lookup', (object, key) => object?.[key]);

// {% unsubscribe_link %} and friends print a URL.
for (const name of [
  'unsubscribe_link',
  'manage_preferences_link',
  'web_view_link'
]) {
  engine.registerTag(name, {
    parse() {},
    render: () => `#${name}`
  });
}

export default {
  platformTags: true,
  exportBlocks: true,
  // Single quotes only: these values end up inside href="…".
  vars: {
    firstName: {
      output: "{{ first_name|default:'there' }}",
      preview: 'Anna'
    },
    unsubscribeUrl: {
      output: '{% unsubscribe_link %}',
      preview: '#unsubscribe'
    },
    browserUrl: { output: '{% web_view_link %}', preview: '#view-in-browser' }
  },
  renderPreview: (html, data) => engine.parseAndRenderSync(html, data)
};

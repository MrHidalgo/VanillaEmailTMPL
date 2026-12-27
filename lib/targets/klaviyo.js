import nunjucks from 'nunjucks';

/**
 * Klaviyo templates use Django syntax. Nunjucks understands almost all of it,
 * so for the local preview the few differences are translated first. The export
 * never goes through this: the tags in it are exactly as written.
 */
const env = new nunjucks.Environment(null, { autoescape: false });

const toList = (value) =>
  Array.isArray(value) ? value : Array.from(String(value ?? ''));

env.addFilter('add', (value, amount) => Number(value) + Number(amount));
env.addFilter('divide', (value, by) => Number(value) / Number(by));
env.addFilter('lookup', (object, key) => object?.[key]);
env.addFilter('pluralize', (count) => (Number(count) === 1 ? '' : 's'));
// Django replaces every empty value, Nunjucks only undefined.
env.addFilter('default', (value, fallback) => value || fallback);
env.addFilter('slice', (value, range) => {
  const [start, end] = String(range).split(':');
  return toList(value).slice(Number(start) || 0, end ? Number(end) : undefined);
});
env.addFilter('truncatechars', (value, max) => {
  const text = String(value ?? '');
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
});
// floatformat:0 → "3", floatformat:"2g" → "1,750.85"
env.addFilter('floatformat', (value, format = 1) => {
  const digits = Math.abs(parseInt(format, 10)) || 0;
  if (!Number.isFinite(Number(value ?? NaN))) return '';
  return Number(value).toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: String(format).endsWith('g')
  });
});

const TAG = /\{\{.*?\}\}|\{%.*?%\}/gs;

/** `x|filter:arg` → `x|filter(arg)`, `list.0` → `list[0]`, forloop → loop. */
function translate(tag) {
  return tag
    .replace(/\|\s*(\w+)\s*:\s*('[^']*'|"[^"]*"|[\w.-]+)/g, '|$1($2)')
    .replace(/\.(\d+)(?=[.|\s%}])/g, '[$1]')
    .replace(/\bforloop\./g, 'loop.');
}

/** Tags that Klaviyo replaces with its own values. */
const klaviyoTags = [
  [/\{%\s*today\s+["']%Y["']\s*%\}/g, () => String(new Date().getFullYear())],
  [/\{%\s*coupon_code\s+'([^']+)'\s*%\}/g, (_tag, name) => `${name}-A1B2C3`],
  [
    /\{%\s*(unsubscribe_link|manage_preferences_link|web_view_link)\s*%\}/g,
    (_tag, name) => `#${name}`
  ]
];

function fill(html, data) {
  const prepared = klaviyoTags
    .reduce((result, [pattern, value]) => result.replace(pattern, value), html)
    .replace(TAG, translate);
  return env.renderString(prepared, data);
}

export default {
  platformTags: true,
  exportBlocks: true,
  // Single quotes only where a value can end up inside href="…".
  vars: {
    firstName: {
      output: "{{ first_name|default:'there' }}",
      preview: 'Anna'
    },
    unsubscribeUrl: {
      output: '{% unsubscribe_link %}',
      preview: '#unsubscribe'
    },
    preferencesUrl: {
      output: '{% manage_preferences_link %}',
      preview: '#preferences'
    },
    browserUrl: { output: '{% web_view_link %}', preview: '#view-in-browser' },
    // The year of sending, not of the build.
    year: {
      output: '{% today "%Y" %}',
      preview: String(new Date().getFullYear())
    }
  },
  fill
};

const OPEN = /\*\|(IF|IFNOT):([\w:]+)\|\*/;
const CLOSE = '*|END:IF|*';
const ELSE = '*|ELSE:|*';
// Only the innermost condition: it has no other *|IF:…|* inside.
const CONDITION = new RegExp(
  `${OPEN.source}((?:(?!\\*\\|IF(?:NOT)?:)[\\s\\S])*?)\\*\\|END:IF\\|\\*`
);

/** Tags Mailchimp fills in on its own. Everything else is an audience field. */
export const SYSTEM_TAGS = {
  'LIST:ADDRESSLINE': 'Company name, 1 Sample Street, City',
  UNSUB: '#unsubscribe',
  UPDATE_PROFILE: '#preferences',
  ARCHIVE: '#view-in-browser',
  CURRENT_YEAR: String(new Date().getFullYear()),
  REWARDS: '',
  'HTML:REWARDS': '',
  'MC:SUBJECT': '',
  MC_PREVIEW_TEXT: ''
};

const escapeHtml = (text) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Replaces merge tags with values, the way Mailchimp does on sending. */
function fill(source, data, escape) {
  const values = { ...SYSTEM_TAGS, ...data };
  const read = (name) => {
    if (!(name in values)) {
      throw new Error(`Merge tag *|${name}|* is not in the sample data`);
    }
    return String(values[name]);
  };

  let result = source;
  let match;
  while ((match = result.match(CONDITION))) {
    const [whole, type, name, content] = match;
    const [yes, no = ''] = content.split(ELSE);
    const show = Boolean(read(name)) === (type === 'IF');
    result = result.replace(whole, () => (show ? yes : no));
  }
  if (OPEN.test(result) || result.includes(CLOSE) || result.includes(ELSE)) {
    throw new Error('Unbalanced *|IF:…|* and *|END:IF|*');
  }
  return result.replace(/\*\|([\w:]+)\|\*/g, (_tag, name) =>
    escape(read(name))
  );
}

/** `*|FNAME|*`: Mailchimp's merge tags. */
export default {
  tag: /\*\|.*?\|\*/,
  trace: /\*\||\smc:\w/,
  strict: true,
  fillHtml: (source, sample, { subject = '', preheader = '' } = {}) =>
    fill(
      source,
      { ...sample, 'MC:SUBJECT': subject, MC_PREVIEW_TEXT: preheader },
      escapeHtml
    ),
  fillText: (source, sample) => fill(source, sample, (value) => value)
};

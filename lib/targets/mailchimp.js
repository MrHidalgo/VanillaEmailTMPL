import { load } from 'cheerio';

import { error } from '../checks.js';
import mailchimpSyntax, { SYSTEM_TAGS } from '../syntax/mailchimp.js';

/** Rules of Mailchimp's template language. Breaking them fails silently there. */
function check(html, email) {
  const $ = load(html);
  const issues = [];
  const names = $('[mc\\:edit]')
    .map((_index, element) => $(element).attr('mc:edit'))
    .get();

  const repeated = names.filter((name, index) => names.indexOf(name) !== index);
  for (const name of new Set(repeated)) {
    issues.push(error(`mc:edit="${name}" is used twice: names must be unique`));
  }
  if ($('[mc\\:edit] [mc\\:edit]').length) {
    issues.push(error('mc:edit inside another mc:edit'));
  }
  if ($('[mc\\:edit] [mc\\:repeatable]').length) {
    issues.push(error('mc:repeatable inside mc:edit can not be repeated'));
  }
  if ($('[mc\\:repeatable][mc\\:hideable]').length) {
    issues.push(error('mc:repeatable and mc:hideable on the same element'));
  }
  // The editor makes an edited image as wide as its inline max-width.
  $('img[mc\\:edit]').each((_index, element) => {
    const width = $(element).attr('width');
    const [, maxWidth] =
      /max-width:\s*(\d+)px/.exec($(element).attr('style')) ?? [];
    if (width !== maxWidth) {
      issues.push(
        error(`Editable image: max-width must equal its width, ${width}px`)
      );
    }
  });

  const unsubscribe = $('a[href="*|UNSUB|*"]');
  if (!unsubscribe.length) {
    issues.push(error('No *|UNSUB|* link: Mailchimp requires it'));
  }
  if (unsubscribe.closest('[mc\\:edit]').length) {
    issues.push(error('*|UNSUB|* is inside mc:edit and can be deleted'));
  }
  if (!html.includes('*|LIST:ADDRESS')) {
    issues.push(error('No postal address: add *|LIST:ADDRESSLINE|*'));
  }

  const tags = html.match(new RegExp(mailchimpSyntax.tag, 'gs')) ?? [];
  for (const tag of new Set(tags)) {
    const name = tag.slice(2, -2).replace(/^(IF|IFNOT):/, '');
    if (/^(ELSE|END):/.test(name) || name in SYSTEM_TAGS) continue;
    if (name.length > 10) {
      issues.push(error(`Field name over 10 characters: ${name}`));
    }
  }

  // Visible as text in the editor, unless inside copy that people edit.
  $('[mc\\:edit]').remove();
  if (/\*\|(IF|ELSE|END)/.test($('body').text())) {
    issues.push(error('Wrap *|IF:…|* outside mc:edit in an HTML comment'));
  }
  if (/\*\|IF/.test(email.subject + email.preheader)) {
    issues.push(error('Conditions do not work in the subject or preview text'));
  }
  return issues;
}

/** Mailchimp, "Code your own" → "Import ZIP". */
export default {
  syntax: 'mailchimp',
  platformTags: true,
  exportBlocks: false,
  // Our own budget. The import form takes up to 15 MB, Mailchimp's help page
  // still says 1 MB, and a light email loads faster anyway.
  zip: { limit: 1024 * 1024 },
  // The subject and preview text are typed into the campaign by hand.
  meta: { subject: '*|MC:SUBJECT|*', preheader: '*|MC_PREVIEW_TEXT|*' },
  zones: {
    edit: (name) => `mc:edit="${name}"`,
    repeat: (name) => `mc:repeatable="${name}"`,
    hide: () => 'mc:hideable'
  },
  vars: {
    firstName: {
      output: '*|IF:FNAME|**|FNAME|**|ELSE:|*there*|END:IF|*'
    },
    unsubscribeUrl: { output: '*|UNSUB|*' },
    preferencesUrl: { output: '*|UPDATE_PROFILE|*' },
    browserUrl: { output: '*|ARCHIVE|*' },
    year: { output: '*|CURRENT_YEAR|*' },
    // The address of the audience: Mailchimp requires it.
    address: { output: '*|LIST:ADDRESSLINE|*' },
    // Required on the Free plan, empty on paid ones. The condition is in
    // comments, or the editor shows it as text.
    badge: {
      output:
        '<!--*|IF:REWARDS|*--><div style="padding-top:20px;">*|HTML:REWARDS|*</div><!--*|END:IF|*-->'
    }
  },
  check
};

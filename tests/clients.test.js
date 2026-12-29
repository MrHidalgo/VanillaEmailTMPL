import { expect, it } from 'vitest';

import { likeOutlook, outlookMarkup, withoutStyles } from '../lib/clients.js';

it('drops styles and web fonts, keeps the rest', () => {
  expect(
    withoutStyles(
      '<style>a{}</style><link rel="stylesheet" href="x"><p style="color:red">x</p>'
    )
  ).toBe('<p style="color:red">x</p>');
});

it('reads conditional comments the way Outlook does', () => {
  expect(
    outlookMarkup(
      '<!--[if mso]><b>1</b><![endif]--><!--[if !mso]><!--><i>2</i><!--<![endif]-->3'
    )
  ).toBe('<b>1</b>3');
});

it('takes the width of an image from its attribute', () => {
  expect(
    likeOutlook('<img width="9" style="width:100%;max-width:9px;border:0">')
  ).toBe('<img width="9" style="border:0">');
});

it('removes what Word ignores', () => {
  expect(
    likeOutlook(
      '<div style="max-width:600px;color:red;padding:4px">a</div><td style="mso-padding-alt:9px;padding-top:2px">b</td><i style="mso-hide:all">c</i>'
    )
  ).toBe(
    '<div style="color:red">a</div><td style="padding:9px;padding-top:2px">b</td><i style="display:none">c</i>'
  );
});

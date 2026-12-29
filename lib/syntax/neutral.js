import { Liquid } from 'liquidjs';

// strictVariables: a tag that is missing from the sample stops the build, so
// the sample always describes the full data the server has to pass.
// outputEscape: names and notes are typed by people and must be escaped.
const html = new Liquid({ strictVariables: true, outputEscape: 'escape' });
// Subjects are plain text: an escaped apostrophe would be shown as is.
const text = new Liquid({ strictVariables: true });

/** `{{ order.number }}`: the part shared by most template engines. */
export default {
  tag: /\{\{.*?\}\}|\{%.*?%\}/,
  trace: /\{\{|\{%/,
  strict: true,
  fillHtml: (source, sample) => html.parseAndRenderSync(source, sample),
  fillText: (source, sample) => text.parseAndRenderSync(source, sample)
};

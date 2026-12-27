import { Liquid } from 'liquidjs';

import { readData } from './paths.js';

// strictVariables: a tag that is missing from the sample stops the build, so
// the sample always describes the full data the server has to pass.
// outputEscape: names and notes are typed by people and must be escaped.
const html = new Liquid({ strictVariables: true, outputEscape: 'escape' });
// Subjects are plain text: an escaped apostrophe would be shown as is.
const text = new Liquid({ strictVariables: true });

const isObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

export function merge(base, override = {}) {
  const result = { ...base };
  for (const [key, value] of Object.entries(override)) {
    result[key] =
      isObject(value) && isObject(base[key]) ? merge(base[key], value) : value;
  }
  return result;
}

/** "image:file.jpg" in the sample data points to src/images/. */
function resolveImages(value, imageBase) {
  if (Array.isArray(value)) {
    return value.map((item) => resolveImages(item, imageBase));
  }
  if (isObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        resolveImages(item, imageBase)
      ])
    );
  }
  return typeof value === 'string'
    ? value.replace(/^image:/, imageBase)
    : value;
}

/**
 * Example data for an email: src/samples/<sample>.json with the changes from
 * its variants. First the one the email is always sent for (`base` in
 * data.json), then the chosen one.
 */
export function readSample(email, variant, imageBase = '') {
  const { data, variants = {} } = readData(`samples/${email.sample}.json`);
  const sample = [email.base, variant]
    .filter(Boolean)
    .reduce((result, name) => {
      if (!variants[name]) {
        throw new Error(`samples/${email.sample}.json: no variant "${name}"`);
      }
      return merge(result, variants[name]);
    }, data);
  return resolveImages(sample, imageBase);
}

export const fillHtml = (source, sample) =>
  html.parseAndRenderSync(source, sample);

export const fillText = (source, sample) =>
  text.parseAndRenderSync(source, sample);

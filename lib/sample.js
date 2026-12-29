import { readData } from './paths.js';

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
 * Example data for an email: src/samples/<syntax>.json, or the file named
 * in `sample`, with the changes from its variants. First the one the email is always sent for (`base` in
 * data.json), then the chosen one.
 */
export function readSample(email, syntaxName, variant, imageBase = '') {
  const file = `samples/${email.sample ?? syntaxName}.json`;
  const { data, variants = {} } = readData(file);
  const sample = [email.base, variant]
    .filter(Boolean)
    .reduce((result, name) => {
      if (!variants[name]) {
        throw new Error(`${file}: no variant "${name}"`);
      }
      return merge(result, variants[name]);
    }, data);
  return resolveImages(sample, imageBase);
}

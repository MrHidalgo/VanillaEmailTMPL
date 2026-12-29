import { likeOutlook, withoutStyles } from '../lib/clients.js';

const CLIENTS = { gmail: withoutStyles, outlook: likeOutlook };
const $ = (selector) => document.querySelector(selector);

const frame = $('[data-frame]');
const controls = $('[data-controls]');
const errorBox = $('[data-error]');
const { variant, width, client, dark, noimages } = controls.elements;

// The state lives in the URL, so it survives the reload after each edit.
const params = new URLSearchParams(location.search);
let output = '';

async function getJson(url) {
  const response = await fetch(url);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error);
  return body;
}

function showError(message = '') {
  errorBox.textContent = message;
  errorBox.hidden = !message;
}

/** Clients, dark mode and blocked images are simulated in the markup. */
function simulate(html) {
  let result = (CLIENTS[client.value]?.(html) ?? html).replace(
    /@media \(prefers-color-scheme: dark\)/g,
    dark.checked ? '@media all' : '@media not all'
  );
  if (noimages.checked) {
    result = result.replace(
      /(<img\b[^>]*?\ssrc=)"[^"]*"/g,
      '$1"about:invalid"'
    );
  }
  // Links open in a new tab instead of replacing the preview.
  return result.replace('<head>', '<head><base target="_blank">');
}

function renderList({ emails, target }, current) {
  $('[data-target]').textContent = target;
  $('[data-list]').replaceChildren(
    ...emails.map(({ name }) => {
      const link = document.createElement('a');
      const next = new URLSearchParams(params);
      next.set('email', name);
      next.delete('variant');
      link.href = `?${next}`;
      link.textContent = name;
      if (name === current.name) link.setAttribute('aria-current', 'page');
      return link;
    })
  );
}

function renderIssues({ issues, size }) {
  $('[data-size]').textContent =
    `${(size / 1024).toFixed(1)} KB of 102 KB (Gmail limit)`;
  $('[data-issues]').replaceChildren(
    ...issues.map(({ level, message }) => {
      const item = document.createElement('li');
      item.dataset.level = level;
      item.textContent = message;
      return item;
    })
  );
}

async function init() {
  const list = await getJson('/api/emails');
  const current =
    list.emails.find(({ name }) => name === params.get('email')) ??
    list.emails[0];
  if (!current) {
    showError('No emails for this target. Add a folder to src/emails/.');
    return;
  }

  renderList(list, current);
  variant.replaceChildren(
    new Option('Default', ''),
    ...current.variants.map((name) => new Option(name, name))
  );
  variant.value = current.variants.includes(params.get('variant'))
    ? params.get('variant')
    : '';
  width.value = params.get('width') ?? '700';
  client.value = params.get('client') ?? '';
  dark.checked = params.has('dark');
  noimages.checked = params.has('noimages');
  frame.style.width = `${width.value}px`;

  const email = await getJson(
    `/api/email/${encodeURIComponent(current.name)}?${new URLSearchParams(
      variant.value ? { variant: variant.value } : {}
    )}`
  );
  output = email.output;
  $('[data-subject]').textContent = email.subject;
  $('[data-preheader]').textContent = email.preheader;
  renderIssues(email);
  showError(
    email.previewError &&
      `The local preview can't run these platform tags (the export is not affected): ${email.previewError}`
  );
  frame.srcdoc = simulate(email.preview ?? email.output);
}

controls.addEventListener('change', () => {
  for (const { name, value, type, checked } of controls.elements) {
    if (!name) continue;
    const next = type === 'checkbox' ? (checked ? '1' : '') : value;
    if (next) params.set(name, next);
    else params.delete(name);
  }
  history.replaceState(null, '', `?${params}`);
  init().catch((error) => showError(error.message));
});

$('[data-copy]').addEventListener('click', async ({ currentTarget }) => {
  await navigator.clipboard.writeText(output);
  currentTarget.textContent = 'Copied';
  setTimeout(() => (currentTarget.textContent = 'Copy HTML'), 1500);
});

init().catch((error) => showError(error.message));

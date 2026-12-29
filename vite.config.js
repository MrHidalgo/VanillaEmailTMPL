import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { defineConfig } from 'vite';

import config from './email.config.js';
import { checkEmail } from './lib/checks.js';
import { listEmails, loadEmail } from './lib/emails.js';
import { IMAGES, ROOT, SRC } from './lib/paths.js';
import { renderEmail } from './lib/render.js';
import { getTarget } from './lib/targets/index.js';

const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif'
};

/**
 * Dev server for the preview UI (preview/). Emails are rendered on every
 * request, so there is nothing to rebuild:
 *   /api/emails          list for the sidebar
 *   /api/email/<name>    { preview, output, subject, preheader, issues, size }
 *   /images/<file>       src/images
 */
function emailPreview(targetName) {
  const target = getTarget(targetName);

  const routes = {
    list: () => ({
      target: target.name,
      emails: listEmails(target).map(({ name, variants }) => ({
        name,
        variants
      }))
    }),
    email(name, variant) {
      const email = loadEmail(name);
      const { html: output, ...meta } = renderEmail(email, { target, variant });
      const result = {
        ...meta,
        output,
        issues: checkEmail(output, email, target),
        size: Buffer.byteLength(output)
      };
      try {
        const { html: preview, ...filled } = renderEmail(email, {
          target,
          variant,
          mode: 'preview'
        });
        Object.assign(result, filled, { preview });
      } catch (error) {
        // The export is still valid: only the local engine failed.
        result.previewError = error.message;
      }
      return result;
    }
  };

  return {
    name: 'email-preview',
    configureServer(server) {
      server.watcher.add(SRC);
      server.watcher.on('all', (_event, file) => {
        if (file.startsWith(SRC)) server.ws.send({ type: 'full-reload' });
      });

      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url, 'http://localhost');
        const [, scope, resource, param] = url.pathname.split('/');

        if (scope === 'images' && resource) {
          const file = path.join(
            IMAGES,
            path.basename(decodeURIComponent(resource))
          );
          if (!existsSync(file)) return next();
          res.setHeader(
            'Content-Type',
            MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream'
          );
          return res.end(await readFile(file));
        }

        if (scope !== 'api') return next();

        res.setHeader('Content-Type', 'application/json');
        try {
          const body =
            resource === 'emails'
              ? routes.list()
              : routes.email(
                  path.basename(decodeURIComponent(param ?? '')),
                  url.searchParams.get('variant') ?? undefined
                );
          res.end(JSON.stringify(body));
        } catch (error) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: error.message }));
        }
      });
    }
  };
}

export default defineConfig(({ mode }) => ({
  root: 'preview',
  // preview/ imports lib/clients.js.
  server: { open: true, fs: { allow: [ROOT] } },
  // `vite --mode server` previews another target without editing the config.
  plugins: [emailPreview(mode === 'development' ? config.target : mode)]
}));

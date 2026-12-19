# PROGRESS V1 — Deployment Package

Personal, map-first learning workspace. This is the implementation of the agreed single-user V1, not a multi-user or public SaaS release.

## Layout

- `backend/` — Express 5, Node ES modules, Sequelize 6, MySQL 8.4; feature modules with models, services, routes and transactional map operations.
- `frontend/` — React + Vite + Tailwind + React Flow + Zustand, React Router and Lucide; Graphite workspace.
- `frontend/dist/` — tested production build; rebuild after changing the source.
- `deploy/` — sample Nginx HTTPS configuration (private access for both UI and API).
- `backend/test/` — automated unit tests; `backend/scripts/smoke-api.mjs` — real-server smoke test.

No application authentication, archives, or restore-workspace persistence. Maps support required/optional nested roads, manual leaf and automatic parent completion, live progress, append/insert, Smart Delete, subtree reparenting, visual destination, notes, resource ordering, search/filter, collapse, zoom/pan, and in-session snapshot undo/redo. History is capped at 50 operations; a reload resets it.

## Requirements

- Node.js 22 LTS (or 24 LTS), npm.
- **MySQL 8.4** (not SQLite or MariaDB), running locally to the backend.
- On deployment: your HTTPS domain/certificate, Nginx, a service manager, and a private access boundary.

## 1. Local setup

From the extracted project directory:

In a MySQL administrative session, create a dedicated database and account. Replace the placeholder with a strong *unique* password. Never commit it.

```sql
CREATE DATABASE progress CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER 'progress_app'@'127.0.0.1' IDENTIFIED BY 'REPLACE_WITH_YOUR_PASSWORD';
GRANT ALL PRIVILEGES ON progress.* TO 'progress_app'@'127.0.0.1';
```

Use a new, empty database. Do not apply the old SQL schema and the migrations together. Migration metadata is maintained by Umzug.

```bash
cd backend
cp .env.example .env
chmod 600 .env
# Edit .env: DB_PASSWORD, DB_NAME, DB_USER, DB_HOST, PORT as needed.
npm ci
npm run db:migrate
npm run db:seed
npm run db:verify
npm test
npm run dev
```

In another terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open the localhost URL printed by Vite. For local development Vite proxies /api to localhost:3000. Use the same port as in the backend .env, or edit the Vite proxy. The default owner record has ID 1; do not delete it.

## 2. Test against the actual MySQL-backed server

After migrations and seed, keep backend running and execute:

```bash
cd backend
npm run smoke
```

The smoke test creates a uniquely named temporary journey and deletes only that journey on exit. Run it against a development/test database before deployment. It checks actual API responses, transaction mutations, derived status, resource ordering, undo/redo restore and stale-state rejection. Use `PROGRESS_API_URL=http://127.0.0.1:3000/api/v1` if needed. Do not target an existing shared production workspace for initial testing.

## 3. Single-server deployment (Linux)

1. Create the dedicated MySQL database and user as above. Restrict MySQL connectivity to localhost. Copy the project onto your server in a directory owned by a non-root service account (example: `/srv/progress`).
2. Configure `backend/.env` with `NODE_ENV=production`, `HOST=127.0.0.1`, `PORT=3000`, `LOG_LEVEL=info`, and your private DB credentials. Run the installation, migration, seed, verification and smoke-test commands above. Stop the temporary development server.
3. With your process manager of choice, start the backend. For example, with PM2 already installed for your service account:

```bash
cd /srv/progress/backend
npm ci --omit=dev
pm2 start src/server.js --name progress-api
pm2 save
# Configure PM2's startup service using the instructions printed by:
pm2 startup
```

4. Build the frontend and publish only the contents of `dist`. Do not serve source files, .env, migrations or the backend folder with Nginx.

```bash
cd /srv/progress/frontend
npm ci
npm run build
sudo mkdir -p /var/www/progress
sudo cp -a dist/. /var/www/progress/
```

5. Obtain a valid HTTPS certificate for your domain (using your server's certificate tooling or your provider). Set actual certificate paths and hostname in `deploy/nginx.progress.conf.example` before enabling it.
6. Create a password file using the server's `htpasswd` utility (Ubuntu package: apache2-utils). Pick a strong password; the utility prompts for it.

```bash
sudo htpasswd -c /etc/nginx/.progress.htpasswd progress
```

   Restrict the file's permissions to root and the Nginx worker group, e.g. root:www-data and mode 640 on a typical Ubuntu server. If the file already exists, omit `-c` to avoid replacing it. Basic Auth is a deployment-layer gate, not an app account system. Use HTTPS only, or run the site behind a private VPN instead.

7. On an Ubuntu-style Nginx installation, copy the edited config to `/etc/nginx/sites-available/progress`, link it from `sites-enabled`, and check the config:

```bash
sudo nginx -t
sudo systemctl reload nginx
```

   Keep ports 3000 and 3306 closed to external traffic; expose only the required web ports. Check that an unauthenticated request to both the home page and /api/v1/journeys is refused. Use the browser over HTTPS to test all flows. The app has no independent per-user authorization; never publish the API directly.

Nginx documentation: [Basic Auth](https://nginx.org/en/docs/http/ngx_http_auth_basic_module.html), [reverse proxy](https://nginx.org/en/docs/http/ngx_http_proxy_module.html).

## 4. Operations

- Back up the database before upgrades with your MySQL backup process (and verify recovery in a test database). Keep .env outside any public directory.
- Redeploy: install from lockfiles, run pending migrations, rebuild frontend, publish dist, restart backend; re-run smoke tests in staging.
- Errors include request IDs. Backend logs use Pino. No credentials or request bodies are intentionally logged.
- The app uses local coordinates and live derived task counts. Shift-drag a regular milestone to reorder; drag a side-road root onto another milestone to reparent its entire subtree. Click a road label to collapse/expand; select a node to show quick actions and details. Press Ctrl/Cmd+Z for undo, Ctrl/Cmd+Shift+Z for redo, Ctrl/Cmd+F for search.

## Verification and limitations

- npm installation and frontend Vite production build were run in the development environment. The frontend bundle contains React Flow, Markdown and app code; Vite may report a large chunk warning.
- 15 backend unit tests passed (including pure domain logic, HTTP validation/error handling and migration/model checks). Browser smoke test passed against a mocked API: journey list, map opening, automatic completion, notes autosave, resource creation, collapse/expand, milestone creation, undo/redo, and dashboard. The browser test does not prove database integration. The actual MySQL server was not available in the build environment. **Run the real-server migration, schema verification and smoke test before deploying.**
- Single owner ID 1, same-origin API, no application login. The HTTPS private access gate is a deployment decision for this V1.
- Designed for desktop map editing; narrow-screen UI is responsive, but full mobile touch editing and heavy maps have not been exhaustively tested. Resource icon type is inferred from URL without storing a type. The 50-command session limit and resource type fallback are implementation defaults.
- This code is a release candidate, not a guarantee of production reliability.

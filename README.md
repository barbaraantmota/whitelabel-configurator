This repo holds two isolated configurators. Do not share Workers, KV, secrets, or Webflow between them.

- **Zuid (white-label):** `zuid-configurator/` + `zuid-configurator-component/` — Worker name `configurator-zuid`. See those folders’ READMEs.
- **BAAS (live client, do not reuse):** `baas-configurator/` + `baas-configurator-component/` — Worker name `baascycling-v2`. Notes below.

---

Interactive bike configurator: pick a model (Novel Aero / Gravel) + options, see a live preview and price, submit a build request.

Flow: Webflow CMS → Cloudflare Worker → KV (cached JSON) → React component in Webflow

Files
src/index.js — entry (createConfigurator(BAAS))
export/worker-core.js — generic engine (reused across projects)
export/project.baas.js — BAAS config: collection IDs, field slugs, groups
wrangler.jsonc — Worker name, KV binding, cron
Configurator.jsx / Configurator.webflow.tsx — the Webflow code component

Deployments
Worker: baascycling-v2
URL: baascycling-v2.baascycling.workers.dev


Edit/add an option (colour, wheel, price) — CMS only:


Edit the item; set name, price-delta, Available on (reference the model[s]), image if needed.
Publish the site (saving ≠ publishing — the Worker reads published data only).

Add a new group (e.g. Tyres) — add a block to project.baas.js, then deploy + rebuild.

Change the component UI — edit Configurator.jsx, then npx webflow devlink import + republish.

Deploy & rebuild:
npx wrangler deploy
export KEY=$(grep WEBHOOK_KEY .dev.vars | cut -d= -f2)
curl -X POST "https://baascycling-v2.baascycling.workers.dev/rebuild?key=$KEY"

Verify:
curl -s "https://baascycling-v2.baascycling.workers.dev/config?t=$RANDOM" | python3 -c "
import sys,json; d=json.load(sys.stdin)
for g in d['groups']: print(g['id'], len(g['options']['aero']), len(g['options']['gravel']))"

Secrets (Cloudflare, never in code):
WEBFLOW_TOKEN — Webflow Site token, cms:read
WEBHOOK_KEY — guards /rebuild; must match the ?key= in the publish webhook

Publish webhook (per site)
Webflow → Site settings → Apps & integrations → Webhooks → Site publish →
https://<worker>.baascycling.workers.dev/rebuild?key=<WEBHOOK_KEY>

Key rules
Availability = Multi-reference to Models.
Empty = shown nowhere.
requireRender: true hides options without a per-model image; false shows them as text/swatches.
Images are per-model (frame---novel-aero / -gravel). No image on a model = no preview change for that model.

Troubleshooting
1. CMS edits not showing: Publish the site; check the webhook fires (npx wrangler tail)
2. Group has no options: Set available-on + publish; check slug; requireRender:false if no images
3. /rebuild 403: Use the real key ($KEY), not a placeholder
4. Changes not live after deploy: Wrong folder (grep '"name"' wrangler.jsonc) or rebuild didn't run
5. Component vanishes: Empty models — check variant field/map resolves
6. resource_not_found: Stale collection ID — update collectionId

Reuse
New project = new Worker (own folder, KV, secrets, webhook) + new project.<client>.js + the same component pointed at the new /config. For 3D, swap the renderer and use render types part/material/toggle.
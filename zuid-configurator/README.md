# Zuid configurator Worker

Isolated white-label Worker for Zuid. Do not share KV, secrets, webhooks, or Webflow with BAAS.

## Identity

- Folder: `zuid-configurator/`
- Worker name: `configurator-zuid` (must stay unique — never `baascycling-v2`)
- Project file: `export/project.zuid.js`
- Entry: `src/index.js` → `createConfigurator(ZUID)`

## Before first deploy

1. Confirm `wrangler.jsonc` `"name"` is `configurator-zuid`.
2. KV is already isolated: Cloudflare title `configurator-zuid`, id `83315c7fd226453d915556ea2e7347e8`. The Worker binding stays `CONFIG_KV` (code uses `env.CONFIG_KV`). Do not reuse BAAS ids `2386f00d…` or `cea0d360…`.

3. Copy `.dev.vars.example` to `.dev.vars` and fill `WEBFLOW_TOKEN` and `WEBHOOK_KEY` for the **new** Webflow project only.

## Adding option groups (CMS only)

`export/project.zuid.js` only stores the **Settings** collection id (`6ab12776587cf576b41631f9`). That collection is a registry: each item is one configurator group.

| Settings field | Purpose |
|---|---|
| `collection-id` | Id of the option collection (e.g. layouts, front-window-or-doors) |
| `label` | Heading in the UI |
| `order` | Sort order (1, 2, 3…) and default preview layer order |
| `multi-select` | Switch: more than one option allowed |
| `required` | Switch: user must pick something |
| `parent` | Optional. Reference to another Settings item, or the parent collection slug. Nested groups render under that parent. |
| `step` | Optional Option: **Step 1**, **Step 2**, **Step 3**. Tabs show only when Step 2 or Step 3 is used. Empty, Step 1 only, or field missing → no tab bar. |
| `layout` | Optional Option: **Colors**, **1 Per Row**, **2 Per Row**, **3 Per Row**. Empty → 1 per row. |

The product/variant list is inferred: the first Settings collection that has no `available-on` field (usually order 1). Other groups can still use `available-on` to limit options to those items.

To add a group: create the collection in Webflow, add a Settings item with its id, **publish**. No code change.

**Preview mode** is chosen in `project.zuid.js`, not Webflow:

```js
preview: { mode: 'scroll' }, // or 'stack'
```

- `stack` — one preview pane; option groups with a CMS `gallery` (or `image`) field layer the first image on top of each other.
- `scroll` — a group whose option collection has `gallery` (or `gallery-1` / `gallery-2` / `gallery-3`) starts a sticky-image section; more than one image on the selected option shows a slider. Groups without those fields stay in the previous section.

Use the same field slugs on option collections so the Worker can map them automatically:

`name`, `price-delta` or `price`, `available-on`, `out-of-stock-on`, `gallery` (or `gallery-1`, `gallery-2`, `gallery-3`), `image`, `swatch`, `spec`, `inner-image`, `order`

## UI copy (CMS)

Create a collection with slug **`copy`** (also accepted: `configurator-copy`, `ui-copy`). No code change. Each item is one string:

Each item is one string. Items must be **published** (the Worker reads live items only).

| Field | Purpose |
|---|---|
| Name | Copy key, camelCase (e.g. `heroTitle`). Webflow’s slug may drop hyphens; Name is what the UI looks up |
| Item slug | Optional. Auto-generated is fine |
| `nl` | Dutch text |
| `en` | English text |
| `text` | Optional. Used for both languages when `nl` / `en` are empty |

Only the strings in this collection are shown. Empty or missing items render as blank. Placeholders like `{label}` and `{email}` must stay in the text.

Useful slugs: `hero-title`, `hero-intro`, `next`, `buy`, `shipping-lead`, `section-summary`, `nav-review`, `share-title`.

Publish the site (webhook `/rebuild`) after editing.

## Endpoints

- `GET /config` — cached JSON from KV
- `POST /rebuild?key=<WEBHOOK_KEY>` — reread published CMS (`/items/live`) into KV

The Worker only reads Webflow on publish (webhook) or the daily cron — not on every `/config` hit.

Sibling component: `zuid-configurator-component/`.

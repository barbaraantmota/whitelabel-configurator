# Zuid configurator component

Webflow DevLink React component for the Zuid white-label configurator. Isolated from BAAS — do not import from `baas-configurator-component`.

- Library name: `zuid-configurator`
- Permanent component file: `Configurator.webflow.tsx` (never rename)
- `webflow.json` → `options.ssr: false`
- Colours: `--text-primary`, `--text-link`, `--background-primary`, `--background-secondary`, `--background-tertiary`.
- Fonts: `--_typ---font-headline` (titles), `--_typ---font-body` (everything else).
- Copy lives only in the Webflow CMS collection `copy` (or `configurator-copy`). There is no in-repo string dictionary.
- Group order, nesting, steps, layout, and preview layers come from Worker `/config` (Settings), not from `customizer.config.ts`.
- Set **Config URL** on the component in the Designer (Worker `/config`). There is no default in code.
- Preview shell (`stack` vs `scroll`) comes from the Worker project file (`preview.mode`), not from Webflow.
- Option collections use a Multi-image CMS field `gallery` (fallback: `gallery-1`, `gallery-2`, `gallery-3`). More than one image on the selected option shows a slider; stack mode uses the first image as the layer.

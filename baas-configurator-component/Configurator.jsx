import { useState, useEffect, useMemo, useCallback } from "react";

const CDN = "https://cdn.prod.website-files.com/6a3e39780514827811292825/";

const DEFAULT_CONFIG = {
  models: [
    { id: "aero", label: "Novel Aero", basePrice: 0 },
    { id: "gravel", label: "Novel Gravel", basePrice: 0 },
  ],
  layers: ["wheels", "frame", "cockpit"],
  groups: [
    { id: "frame", label: "Colour", showName: true, options: { aero: [], gravel: [] } },
    { id: "cockpit", label: "Seatpost + cockpit", options: { aero: [], gravel: [] } },
    { id: "wheels", label: "Wheels", options: { aero: [], gravel: [] } },
  ],
};

const firstId = (config, groupId, model) => {
  const opts = config.groups.find((g) => g.id === groupId)?.options[model] ?? [];
  return (opts.find((o) => o.default)?.id) ?? opts[0]?.id ?? null;
};
const defaultSelection = (config, model) =>
  Object.fromEntries(config.groups.map((g) => [g.id, firstId(config, g.id, model)]));

export default function Configurator({
  config = DEFAULT_CONFIG,
  configUrl = "",
  submitUrl = "",
  currency = "EUR",
  locale = "nl-NL",
}) {
  const [cfg, setCfg] = useState(config);
  const [loading, setLoading] = useState(!!configUrl);
  const [model, setModel] = useState(config.models[0].id);
  const [selection, setSelection] = useState(() => defaultSelection(config, config.models[0].id));
  const [sent, setSent] = useState(false);

  const money = useMemo(
    () => new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 }),
    [locale, currency]
  );

  // Fetch live config from the Worker; fall back to baked-in config on error.
  useEffect(() => {
    if (!configUrl) return;
    let alive = true;
    (async () => {
      try {
        const res = await fetch(configUrl);
        if (!res.ok) throw new Error(res.status);
        const remote = await res.json();
        if (alive) setCfg(remote);
      } catch (e) {
        console.error("[configurator] config fetch failed, using fallback", e);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [configUrl]);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const m = p.get("m") && cfg.models.some((x) => x.id === p.get("m")) ? p.get("m") : cfg.models[0].id;
    const next = defaultSelection(cfg, m);
    cfg.groups.forEach((g) => {
      const v = p.get(g.id);
      if (v && g.options[m]?.some((o) => o.id === v)) next[g.id] = v;
    });
    setModel(m);
    setSelection(next);
  }, [cfg]);

  const optionsFor = useCallback(
    (groupId) => cfg.groups.find((g) => g.id === groupId)?.options[model] ?? [],
    [cfg, model]
  );
  const selected = useCallback(
    (groupId) => optionsFor(groupId).find((o) => o.id === selection[groupId]) ?? optionsFor(groupId)[0],
    [optionsFor, selection]
  );

  // Push state to the URL (shareable).
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    p.set("m", model);
    cfg.groups.forEach((g) => selection[g.id] && p.set(g.id, selection[g.id]));
    window.history.replaceState(null, "", `${window.location.pathname}?${p}`);
  }, [model, selection, cfg]);

  const switchModel = (m) => { setModel(m); setSelection(defaultSelection(cfg, m)); setSent(false); };
  const pick = (groupId, id) => { setSelection((s) => ({ ...s, [groupId]: id })); setSent(false); };

  const basePrice = cfg.models.find((x) => x.id === model)?.basePrice || 0;
  const total = basePrice + cfg.groups.reduce((sum, g) => sum + (selected(g.id)?.price || 0), 0);

  const summary = useMemo(
    () => ({
      model: cfg.models.find((x) => x.id === model)?.label,
      basePrice,
      options: cfg.groups.map((g) => ({ group: g.label, choice: selected(g.id)?.label, price: selected(g.id)?.price })),
      total, currency,
      shareUrl: typeof window !== "undefined" ? window.location.href : "",
    }),
    [model, selection, total] // eslint-disable-line
  );

  const submit = async () => {
    if (submitUrl) {
      try {
        await fetch(submitUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(summary) });
      } catch (e) { console.error("[configurator] submit failed", e); }
    } else {
      console.log("[configurator] summary", summary);
    }
    setSent(true);
  };

  const nameOf = (groupId) => cfg.groups.find((g) => g.id === groupId)?.showName;

  return (
    <div className="cfg">
      <style>{`
        .cfg{--cfg-bg:var(--_color---bg,#f4f4f4);--cfg-fg:var(--_color---fg,#111);--cfg-line:var(--cfg-line,#dcdcdc);--cfg-accent:var(--_color---accent,#111);
          display:grid;grid-template-columns:1.6fr 1fr;gap:0;font-family:var(--_typography---font,inherit);color:var(--cfg-fg);min-height:520px;border:1px solid var(--cfg-line)}
        @media(max-width:760px){.cfg{grid-template-columns:1fr}}
        .cfg__preview{position:relative;background:var(--cfg-bg);display:flex;align-items:center;justify-content:center;overflow:hidden}
        .cfg__stack{position:relative;width:100%;aspect-ratio:4/3}
        .cfg__stack img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
        .cfg__badge{position:absolute;top:10px;left:10px;font-size:11px;background:#000;color:#fff;padding:3px 8px;border-radius:999px;opacity:.7}
        .cfg__panel{padding:20px 22px;overflow:auto}
        .cfg h4{font-size:12px;letter-spacing:.06em;text-transform:uppercase;margin:20px 0 8px;opacity:.7}
        .cfg h4:first-child{margin-top:0}
        .cfg__row{display:flex;flex-wrap:wrap;gap:8px}
        .cfg__opt{border:1px solid var(--cfg-line);background:#fff;padding:8px 12px;border-radius:8px;cursor:pointer;font-size:13px;display:flex;align-items:center;gap:8px;transition:border-color .12s,box-shadow .12s}
        .cfg__opt:hover{border-color:var(--cfg-accent)}
        .cfg__opt[aria-pressed="true"]{border-color:var(--cfg-accent);box-shadow:inset 0 0 0 1px var(--cfg-accent)}
        .cfg__swatch{width:16px;height:16px;border-radius:50%;border:1px solid rgba(0,0,0,.15)}
        .cfg__name{font-size:13px;opacity:.7;margin-top:2px}
        .cfg__foot{position:sticky;bottom:0;margin-top:24px;padding-top:14px;border-top:1px solid var(--cfg-line);background:#fff}
        .cfg__total{display:flex;justify-content:space-between;align-items:baseline;font-weight:600;font-size:18px}
        .cfg__cta{margin-top:12px;width:100%;padding:12px;border:none;border-radius:8px;background:var(--cfg-accent);color:#fff;font-size:14px;cursor:pointer}
        .cfg__sent{margin-top:10px;font-size:13px;color:#177245}
      `}</style>

      <div className="cfg__preview">
        {loading && <span className="cfg__badge">Loading latest options…</span>}
        <div className="cfg__stack">
          {cfg.layers.map((layerId) => {
  const opt = selected(layerId);
  return opt?.image ? <img key={layerId} src={opt.image} alt={opt?.label || ""} loading="lazy" /> : null;
})}
        </div>
      </div>

      <div className="cfg__panel">
        <h4>Model</h4>
        <div className="cfg__row">
          {cfg.models.map((m) => (
            <button key={m.id} className="cfg__opt" aria-pressed={model === m.id} onClick={() => switchModel(m.id)}>
              {m.label}
            </button>
          ))}
        </div>

        {cfg.groups.map((g) => (
          <div key={g.id}>
            <h4>{g.label}</h4>
            {nameOf(g.id) && <div className="cfg__name">{selected(g.id)?.label}</div>}
            <div className="cfg__row">
              {optionsFor(g.id).map((o) => (
                <button key={o.id} className="cfg__opt" aria-pressed={selection[g.id] === o.id} onClick={() => pick(g.id, o.id)} title={o.label}>
                  {o.swatch && <span className="cfg__swatch" style={{ background: o.swatch }} />}
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        ))}

        <div className="cfg__foot">
          <div className="cfg__total"><span>Total</span><span>{money.format(total)}</span></div>
          <button className="cfg__cta" onClick={submit}>Request this build</button>
          {sent && <div className="cfg__sent">Summary generated — check the console / your endpoint.</div>}
        </div>
      </div>
    </div>
  );
}
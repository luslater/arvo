"use client";

import { useId, useMemo, useState } from "react";
import { links, simulator as S } from "./content";
import { brl, anos } from "@/lib/format";

type Key = "invested" | "monthly" | "income";

const monthlyRate = Math.pow(1 + S.realRate, 1 / 12) - 1;
const fv = (P: number, C: number, n: number) =>
  P * Math.pow(1 + monthlyRate, n) + (C * (Math.pow(1 + monthlyRate, n) - 1)) / monthlyRate;

export function Simulator() {
  const id = useId();
  const [v, setV] = useState<Record<Key, number>>(() =>
    Object.fromEntries(S.fields.map((f) => [f.key, f.value])) as Record<Key, number>,
  );

  const r = useMemo(() => {
    const target = (v.income * 12) / S.withdrawalRate;
    let m = 0;
    const maxMonths = 60 * 12;
    while (fv(v.invested, v.monthly, m) < target && m < maxMonths) m++;
    const reached = fv(v.invested, v.monthly, m) >= target;
    const years = Math.ceil(m / 12);
    const year = new Date().getFullYear() + years;
    const income20 = (fv(v.invested, v.monthly, 240) * S.withdrawalRate) / 12;

    const span = Math.max((reached ? years : 30) + 5, 10);
    const pts = Array.from({ length: span + 1 }, (_, y) => fv(v.invested, v.monthly, y * 12));
    const top = Math.max(target * 1.3, pts[span] * 1.02);
    const W = 260;
    const H = 84;
    const x = (i: number) => 2 + ((W - 4) * i) / span;
    const yv = (val: number) => 4 + (H - 8) * (1 - val / top);
    const line = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${yv(p).toFixed(1)}`).join(" ");
    const area = `${line} L${x(span).toFixed(1)} ${H} L${x(0).toFixed(1)} ${H}Z`;
    const ty = yv(target);
    const mx = reached ? x(years) : null;
    return { target, reached, years, year, income20, line, area, ty, mx, W, H };
  }, [v]);

  return (
    <form className="ah-card ah-sim" id="simulador" aria-labelledby={`${id}-t`} onSubmit={(e) => e.preventDefault()}>
      <span className="ah-eyebrow">{S.label}</span>
      <h2 id={`${id}-t`} className="ah-sim__title">{S.title}</h2>

      <div className="ah-sim__fields">
        {S.fields.map((f) => {
          const val = v[f.key as Key];
          const pctFill = ((val - f.min) / (f.max - f.min)) * 100;
          return (
            <div className="ah-field" key={f.key}>
              <div className="ah-field__row">
                <label htmlFor={`${id}-${f.key}`}>{f.label}</label>
                <output htmlFor={`${id}-${f.key}`}>{brl(val)}</output>
              </div>
              <input
                id={`${id}-${f.key}`}
                type="range"
                min={f.min}
                max={f.max}
                step={f.step}
                value={val}
                aria-valuetext={brl(val)}
                style={{ ["--fill" as string]: `${pctFill}%` }}
                onChange={(e) => setV((s) => ({ ...s, [f.key]: Number(e.target.value) }))}
              />
            </div>
          );
        })}
      </div>

      <div className="ah-sim__result" aria-live="polite">
        <div className="ah-sim__big">
          <span className="ah-sim__kicker">Independência financeira</span>
          {r.reached ? (
            <>
              <strong className="num">{r.year}</strong>
              <small>{r.years === 0 ? "você já chegou lá" : `em ${anos(r.years)}`}</small>
            </>
          ) : (
            <>
              <strong className="num">60+ anos</strong>
              <small>aumente o aporte para chegar lá</small>
            </>
          )}
        </div>
        <div className="ah-sim__fig">
          <svg className="ah-sim__chart" viewBox={`0 0 ${r.W} ${r.H}`} preserveAspectRatio="none" aria-hidden="true">
            <path d={r.area} className="ah-sim__area" />
            <path d={r.line} className="ah-sim__line" />
            <line x1="0" x2={r.W} y1={r.ty} y2={r.ty} className="ah-sim__target" />
            {r.mx !== null && <circle cx={r.mx} cy={r.ty} r="3.5" className="ah-sim__dot" />}
          </svg>
        </div>
      </div>

      <dl className="ah-sim__facts">
        <div>
          <dt>Patrimônio necessário</dt>
          <dd className="num">{brl(r.target)}</dd>
        </div>
        <div>
          <dt>Renda possível em 20 anos</dt>
          <dd className="num">{brl(r.income20)}/mês</dd>
        </div>
      </dl>

      <a className="ah-btn ah-btn--conclude ah-btn--block" href={links.diagnostico}>
        {S.cta}
      </a>
      <p className="ah-sim__note">{S.note}</p>
    </form>
  );
}

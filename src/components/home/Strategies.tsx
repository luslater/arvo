"use client";

import { useRef, useState, useMemo } from "react";
import { links, strategies as S } from "./content";
import { pct } from "@/lib/format";
import { HISTORICAL_DATA } from "@/data/historicalData";
import { RECOMMENDED_PORTFOLIOS } from "@/data/portfoliosData";

type Range = "1A" | "2A" | "3A" | "Máx.";

const PORTFOLIO_COLORS = ["#BFA075", "#4FA080", "#123044", "#2B6E76"];
const VOL_LABELS = ["Baixa", "Baixa a moderada", "Moderada a alta", "Alta"];
const PT_MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function formatMonthYear(ds: string) {
  if (!ds || ds === "Início") return "Início";
  const parts = ds.split("-");
  if (parts.length < 2) return ds;
  const m = parseInt(parts[1], 10);
  const y = parts[0];
  return `${PT_MONTHS[m - 1]}. ${y}`;
}

function formatShortMonth(ds: string) {
  if (!ds || ds === "Início") return "Início";
  const parts = ds.split("-");
  if (parts.length < 2) return ds;
  const m = parseInt(parts[1], 10);
  const y = parts[0].slice(2);
  return `${PT_MONTHS[m - 1]}. ${y}`;
}

function niceMax(val: number) {
  if (val <= 0) return 0.1;
  const steps = [0.1, 0.2, 0.25, 0.4, 0.5, 0.6, 0.8, 1.0, 1.2, 1.5, 2.0];
  for (const s of steps) {
    if (val <= s) return s;
  }
  return Math.ceil(val * 10) / 10;
}

export function Strategies() {
  const [selectedIdx, setSelectedIdx] = useState(2); // Visão selecionada por padrão
  const [range, setRange] = useState<Range>("Máx.");
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const { items, period, chartSeries, xLabels, maxVal } = useMemo(() => {
    const portfoliosToCalc = ["Abrigo", "Ritmo", "Visão", "Oceano"];
    const iqPortfolios = RECOMMENDED_PORTFOLIOS.filter(
      (p) => p.itype === "IQ" && p.tier === "Normal" && portfoliosToCalc.includes(p.perfil),
    );
    const numMonths = HISTORICAL_DATA.months.length;

    const cdiSeries = [1];
    let currentCdi = 1;
    for (let m = 0; m < numMonths; m++) {
      currentCdi *= 1 + HISTORICAL_DATA.cdi[m];
      cdiSeries.push(currentCdi);
    }

    const fullPortSeries: Record<string, number[]> = {};
    portfoliosToCalc.forEach((pf) => {
      fullPortSeries[pf] = [1];
      let currentVal = 1;
      const pData = iqPortfolios.find((x) => x.perfil === pf);
      if (pData) {
        for (let m = 0; m < numMonths; m++) {
          let mRet = 0;
          for (const [fundName, weight] of Object.entries(pData.weights)) {
            const fund = HISTORICAL_DATA.funds.find((f) => f.name === fundName);
            if (fund && typeof fund.values[m] === "number") {
              mRet += weight * fund.values[m];
            }
          }
          currentVal *= 1 + mRet;
          fullPortSeries[pf].push(currentVal);
        }
      } else {
        for (let m = 0; m < numMonths; m++) fullPortSeries[pf].push(1);
      }
    });

    let sliceLen = numMonths + 1;
    if (range === "1A") sliceLen = 13;
    if (range === "2A") sliceLen = 25;
    if (range === "3A") sliceLen = 37;
    if (sliceLen > numMonths + 1) sliceLen = numMonths + 1;

    const startIdx = numMonths + 1 - sliceLen;
    const rebase = (series: number[]) => {
      const base = series[startIdx];
      return series.slice(startIdx).map((v) => v / base - 1);
    };

    const cdiRebased = rebase(cdiSeries);
    const portRebased: Record<string, number[]> = {};
    let maxFound = Math.max(...cdiRebased);
    portfoliosToCalc.forEach((pf) => {
      portRebased[pf] = rebase(fullPortSeries[pf]);
      maxFound = Math.max(maxFound, ...portRebased[pf]);
    });

    const cTot = cdiSeries[numMonths] / cdiSeries[startIdx] - 1;
    const calculated = S.items.map((item, idx) => {
      const pfName = portfoliosToCalc[idx];
      const pTot = fullPortSeries[pfName][numMonths] / fullPortSeries[pfName][startIdx] - 1;
      const cdiPct = cTot > 0 ? (pTot / cTot) * 100 : item.cdi;
      return {
        ...item,
        color: PORTFOLIO_COLORS[idx],
        cdi: Number(cdiPct.toFixed(2)),
        totalReturn: pTot * 100,
      };
    });

    const startMonthStr =
      startIdx === 0 ? formatMonthYear(HISTORICAL_DATA.months[0]) : formatMonthYear(HISTORICAL_DATA.months[startIdx]);
    const endMonthStr = formatMonthYear(HISTORICAL_DATA.months[numMonths - 1]);
    const dynamicPeriod = `Investidor Qualificado · Acumulado de ${startMonthStr} a ${endMonthStr}`;

    const allDates = ["Início", ...HISTORICAL_DATA.months];
    const slicedDates = allDates.slice(startIdx);
    const tickCount = 6;
    const labels: { label: string; ratio: number }[] = [];
    for (let k = 0; k <= tickCount; k++) {
      const pos = Math.round((k * (slicedDates.length - 1)) / tickCount);
      const rawDate = slicedDates[pos];
      labels.push({
        label: pos === 0 && startIdx === 0 ? "Início" : formatShortMonth(rawDate),
        ratio: k / tickCount,
      });
    }

    return {
      items: calculated,
      period: dynamicPeriod,
      chartSeries: { CDI: cdiRebased, ...portRebased } as Record<string, number[]>,
      xLabels: labels,
      maxVal: niceMax(maxFound),
    };
  }, [range]);

  const current = items[selectedIdx];
  const barMax = Math.max(150, ...items.map((x) => x.cdi) ) * 1.04;

  const onKey = (e: React.KeyboardEvent) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (selectedIdx + d + items.length) % items.length;
    setSelectedIdx(n);
    tabs.current[n]?.focus();
  };

  // Coordenadas do SVG do gráfico integrado
  const W = 960;
  const H = 310;
  const L = 52;
  const R = 14;
  const T = 16;
  const B = 32;
  const nPts = chartSeries.CDI.length;
  const xPos = (idx: number) => L + ((W - L - R) * idx) / Math.max(1, nPts - 1);
  const yPos = (val: number) => T + (H - T - B) * (1 - val / maxVal);
  const toPath = (arr: number[]) =>
    arr.map((v, idx) => `${idx === 0 ? "M" : "L"}${xPos(idx).toFixed(1)} ${yPos(v).toFixed(1)}`).join(" ");

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((frac) => maxVal * frac);
  const activeSeries = chartSeries[current.name];

  return (
    <div className="ah-card ah-strat">
      {/* 1. Abas das 4 carteiras */}
      <div className="ah-tabs" role="tablist" aria-label="Estratégias ARVO" onKeyDown={onKey}>
        {items.map((x, k) => (
          <button
            key={x.id}
            ref={(el) => {
              tabs.current[k] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${x.id}`}
            aria-selected={k === selectedIdx}
            aria-controls={`panel-${x.id}`}
            tabIndex={k === selectedIdx ? 0 : -1}
            className="ah-tab"
            onClick={() => setSelectedIdx(k)}
          >
            <span className="ah-tab__dot" style={{ background: x.color }} />
            {x.name}
          </button>
        ))}
      </div>

      {/* 2. Corpo 2 colunas: descrição/volatilidade + resultado/barras */}
      <div className="ah-strat__body" role="tabpanel" id={`panel-${current.id}`} aria-labelledby={`tab-${current.id}`}>
        <div className="ah-strat__info">
          <span className="ah-eyebrow">{current.kind}</span>
          <h3 className="ah-strat__name">{current.name}</h3>
          <p className="ah-strat__text">{current.text}</p>
          <div className="ah-risk" aria-label={`Volatilidade: ${VOL_LABELS[current.risk - 1]}`}>
            <span>Volatilidade</span>
            <span className="ah-risk__bars">
              {[1, 2, 3, 4].map((n) => (
                <span key={n} className={n <= current.risk ? "is-on" : ""} />
              ))}
            </span>
            <span>{VOL_LABELS[current.risk - 1]}</span>
          </div>
        </div>

        <div className="ah-strat__result">
          <span className="ah-strat__rlabel">Resultado</span>
          <div className="ah-strat__big num">
            {pct(current.cdi, 2)}
            <span>do CDI</span>
          </div>
          <span className="ah-strat__rlabel">{period}</span>
          <ul className="ah-bars" aria-label="Comparação com o CDI">
            {items.map((x, k) => (
              <li key={x.id} className={k === selectedIdx ? "is-active" : ""}>
                <span>{x.name}</span>
                <span className="ah-bars__track">
                  <span
                    className="ah-bars__fill"
                    style={{
                      width: `${Math.min(100, (x.cdi / barMax) * 100)}%`,
                      background: x.color,
                      opacity: k === selectedIdx ? 1 : 0.45,
                    }}
                  />
                </span>
                <span className="ah-bars__val num">{pct(x.cdi, 2)}</span>
              </li>
            ))}
            <li>
              <span>CDI</span>
              <span className="ah-bars__track">
                <span
                  className="ah-bars__fill"
                  style={{
                    width: `${Math.min(100, (100 / barMax) * 100)}%`,
                    background: "var(--ref-cdi)",
                    opacity: 0.5,
                  }}
                />
              </span>
              <span className="ah-bars__val num">100,00%</span>
            </li>
          </ul>
        </div>
      </div>

      {/* 3. Gráfico "Carteira ARVO vs. CDI" dentro do mesmo card */}
      <div className="ah-chart-section">
        <div className="ah-chart-head">
          <h4>Carteira ARVO vs. CDI</h4>
          <div className="ah-chart-controls">
            <div className="ah-chart-legend" aria-label="Legenda do gráfico">
              {items.map((x) => (
                <span key={x.id}>
                  <i style={{ background: x.color }} />
                  {x.name}
                </span>
              ))}
              <span>
                <i style={{ background: "repeating-linear-gradient(90deg, #8A918A 0 4px, transparent 4px 7px)" }} />
                CDI
              </span>
            </div>
            <div className="ah-range-group" role="group" aria-label="Período do gráfico">
              {(["1A", "2A", "3A", "Máx."] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  className={range === r ? "is-on" : ""}
                  onClick={() => setRange(r)}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="ah-chart-fig">
          <svg
            className="ah-chart-svg"
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label={`Retorno acumulado das carteiras ARVO contra o CDI (${period})`}
          >
            {/* Linhas de grade horizontais e eixo Y em pt-BR */}
            {yTicks.map((v, idx) => (
              <g key={idx}>
                <line x1={L} x2={W - R} y1={yPos(v)} y2={yPos(v)} stroke="#E6EAEC" strokeWidth="1" />
                <text x={L - 10} y={yPos(v) + 4} textAnchor="end">
                  {pct(v * 100, 0)}
                </text>
              </g>
            ))}

            {/* Eixo X */}
            {xLabels.map((tk, idx) => (
              <text
                key={idx}
                x={L + (W - L - R) * tk.ratio}
                y={H - 8}
                textAnchor={idx === 0 ? "start" : idx === xLabels.length - 1 ? "end" : "middle"}
              >
                {tk.label}
              </text>
            ))}

            {/* CDI tracejado */}
            <path
              d={toPath(chartSeries.CDI)}
              fill="none"
              stroke="#8A918A"
              strokeWidth="1.6"
              strokeDasharray="4 4"
            />

            {/* Demais carteiras com 30% de opacidade */}
            {items.map((x, idx) =>
              idx !== selectedIdx ? (
                <path
                  key={x.id}
                  d={toPath(chartSeries[x.name])}
                  fill="none"
                  stroke={x.color}
                  strokeOpacity="0.3"
                  strokeWidth="1.6"
                />
              ) : null,
            )}

            {/* Carteira selecionada em destaque: área 7% + linha 2,6px + marcador final */}
            <path
              d={`${toPath(activeSeries)} L${xPos(nPts - 1).toFixed(1)} ${yPos(0).toFixed(1)} L${xPos(0).toFixed(1)} ${yPos(0).toFixed(1)}Z`}
              fill={current.color}
              fillOpacity="0.07"
            />
            <path
              d={toPath(activeSeries)}
              fill="none"
              stroke={current.color}
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle
              cx={xPos(nPts - 1)}
              cy={yPos(activeSeries[nPts - 1])}
              r="4.5"
              fill="#FFFFFF"
              stroke={current.color}
              strokeWidth="2.5"
            />
          </svg>
        </div>
      </div>

      {/* 4. Rodapé */}
      <div className="ah-strat__foot">
        <span>{S.disclaimer}</span>
        <a className="ah-link" href={links.cadastro}>
          {S.cta}
        </a>
      </div>
    </div>
  );
}

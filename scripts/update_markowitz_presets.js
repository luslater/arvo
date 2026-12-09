/**
 * Atualiza os pontos das carteiras (presets) do Markowitz com os pesos novos
 * (src/data/portfoliosData.ts) e a série histórica (src/data/historicalData.ts).
 * Fronteira, correlações e Monte Carlo permanecem como universo de fundos.
 */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

function loadTsJson(file, marker) {
    const s = fs.readFileSync(path.join(root, file), 'utf8');
    const i = s.indexOf(marker);
    const start = s.indexOf('=', i) + 1;
    // find JSON start after '='
    const jsonStart = s.slice(start).search(/[\[{]/) + start;
    let depth = 0, end = jsonStart, inStr = false, esc = false;
    for (let k = jsonStart; k < s.length; k++) {
        const ch = s[k];
        if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
        if (ch === '"') { inStr = true; continue; }
        if (ch === '{' || ch === '[') depth++;
        if (ch === '}' || ch === ']') { depth--; if (depth === 0) { end = k + 1; break; } }
    }
    return JSON.parse(s.slice(jsonStart, end));
}

const hist = loadTsJson('src/data/historicalData.ts', 'export const HISTORICAL_DATA');
const portfolios = loadTsJson('src/data/portfoliosData.ts', 'export const RECOMMENDED_PORTFOLIOS');
const byName = new Map(hist.funds.map(f => [f.name, f.values]));
const n = hist.months.length;

function stats(weights) {
    const rets = [];
    for (let m = 0; m < n; m++) {
        let r = 0;
        for (const [asset, w] of Object.entries(weights)) {
            const v = byName.get(asset);
            if (!v) throw new Error('Série não encontrada: ' + asset);
            r += w * v[m];
        }
        rets.push(r);
    }
    const prod = rets.reduce((p, r) => p * (1 + r), 1);
    const ret = Math.pow(prod, 12 / n) - 1;
    const mean = rets.reduce((a, b) => a + b, 0) / n;
    const variance = rets.reduce((s, r) => s + Math.pow(r - mean, 2), 0) / (n - 1);
    const vol = Math.sqrt(variance) * Math.sqrt(12);
    return { ret: parseFloat(ret.toFixed(5)), vol: parseFloat(vol.toFixed(5)) };
}

const file = path.join(root, 'src/config/markowitz-data.ts');
const src = fs.readFileSync(file, 'utf8');
const jsonStart = src.indexOf('{');
const jsonEnd = src.lastIndexOf('}') + 1;
const data = JSON.parse(src.slice(jsonStart, jsonEnd));

for (const [key, itype] of [['geral', 'Geral'], ['iq', 'IQ']]) {
    for (const perfil of ['Abrigo', 'Ritmo', 'Visão', 'Oceano']) {
        const p = portfolios.find(x => x.itype === itype && x.tier === 'Normal' && x.perfil === perfil);
        if (!p) throw new Error(`Carteira não encontrada: ${itype} ${perfil}`);
        data[key].presets[perfil] = stats(p.weights);
        console.log(key, perfil, JSON.stringify(data[key].presets[perfil]));
    }
}
fs.writeFileSync(file, src.slice(0, jsonStart) + JSON.stringify(data) + src.slice(jsonEnd), 'utf8');
console.log('[+] src/config/markowitz-data.ts presets atualizados');

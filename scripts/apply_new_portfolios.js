/**
 * Aplica as carteiras novas (data/carteiras_arvo_novas.json) na Planilha Oficial
 * (abas "Geral Light - IG", "Carteira IG" e "Carteira IQ") e nas alocações sugeridas
 * da Escada (src/config/portfolios.ts).
 *
 * Depois de rodar este script, rode `node scripts/sync_platform_data.js`
 * para regenerar historicalData / portfoliosData / diagnostic-data / chart-history.
 */
const fs = require('fs');
const path = require('path');
const xlsx = require('xlsx');

const root = path.join(__dirname, '..');
const jsonPath = path.join(root, 'data/carteiras_arvo_novas.json');
const wbPath = path.join(root, 'data/Planilha Oficial.xlsx');
const cfgPath = path.join(root, 'src/config/portfolios.ts');

const novas = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

// 1. Validate
novas.carteiras.forEach(c => {
    const s = c.ativos.reduce((a, b) => a + b.peso, 0);
    if (Math.abs(s - 1) > 1e-6) throw new Error(`Pesos não somam 100%: ${c.nome_planilha} = ${s}`);
});

// 2. Rewrite sheets in the workbook
const SHEET_BY_FAMILY = {
    'Geral Light': 'Geral Light - IG',
    'Investidor Geral': 'Carteira IG',
    'Investidor Qualificado': 'Carteira IQ'
};
const wb = xlsx.read(fs.readFileSync(wbPath), { type: "buffer" });
for (const [familia, sheetName] of Object.entries(SHEET_BY_FAMILY)) {
    const old = wb.Sheets[sheetName];
    const pctFmt = old && old['C2'] ? old['C2'].z : undefined;
    const rows = [['Nome da carteira', 'Ativo', 'Porcentagem na carteira', 'Nível']];
    novas.carteiras
        .filter(c => c.familia === familia)
        .sort((a, b) => a.nivel - b.nivel)
        .forEach(c => c.ativos.forEach(a => rows.push([c.nome_planilha, a.ativo, a.peso, c.nivel])));
    const ws = xlsx.utils.aoa_to_sheet(rows);
    if (pctFmt) {
        for (let r = 2; r <= rows.length; r++) {
            const cell = ws[`C${r}`];
            if (cell) cell.z = pctFmt;
        }
    }
    if (old && old['!cols']) ws['!cols'] = old['!cols'];
    wb.Sheets[sheetName] = ws;
    console.log(`[sheet] ${sheetName}: ${rows.length - 1} linhas`);
}
xlsx.writeFile(wb, wbPath);
console.log('[+] Planilha Oficial atualizada em data/');

// 3. Rewrite SUGGESTED_ALLOCATIONS (Escada) from Normal-tier portfolios
const src = fs.readFileSync(cfgPath, 'utf8');
const libStart = src.indexOf('export const FUNDS_LIBRARY');
const libJsonStart = src.indexOf('= [', libStart) + 2;
const libEnd = src.indexOf('\n];', libJsonStart) + 2;
const lib = JSON.parse(src.slice(libJsonStart, libEnd));

const slug = s => s.toLowerCase().replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
const byName = new Map(lib.map(f => [f.name, f]));

// Fundos novos na biblioteca
const EXTRA_FUNDS = {
    'Genoa Capital Radar': {
        shortName: 'Genoa Radar', type: 'Multimercado', category: 'visao', color: 'amber',
        yield12m: 'CDI + α', risk: 4, description: 'Multimercado Macro'
    },
    'Bahia AM DI': {
        shortName: 'Bahia AM DI', type: 'Renda Fixa', category: 'abrigo', color: 'blue',
        yield12m: '~100% CDI', risk: 1, description: 'Renda Fixa Referenciado DI'
    },
    'MAPFRE RF FIF': {
        shortName: 'MAPFRE RF', type: 'Renda Fixa', category: 'abrigo', color: 'blue',
        yield12m: 'CDI + α', risk: 2, description: 'Renda Fixa Crédito Privado'
    },
    'Capitania Yield 120': {
        shortName: 'Capitânia Yield 120', type: 'Renda Fixa', category: 'abrigo', color: 'blue',
        yield12m: 'CDI + α', risk: 2, description: 'Crédito Privado High Grade (IQ)'
    }
};
novas.carteiras.forEach(c => c.ativos.forEach(a => {
    if (byName.has(a.ativo)) return;
    const extra = EXTRA_FUNDS[a.ativo];
    if (!extra) throw new Error(`Ativo sem cadastro na biblioteca da Escada: ${a.ativo}`);
    const card = { id: slug(a.ativo), name: a.ativo, ...extra };
    lib.push(card);
    byName.set(a.ativo, card);
    console.log('[lib] novo fundo na biblioteca:', a.ativo);
}));

const STEPS = { reserva: 'Reserva', abrigo: 'Abrigo', ritmo: 'Ritmo', visao: 'Visão', oceano: 'Oceano' };
function buildAlloc(familia) {
    const out = {};
    for (const [key, perfil] of Object.entries(STEPS)) {
        const c = novas.carteiras.find(x => x.familia === familia && x.perfil.toLowerCase() === perfil.toLowerCase());
        if (!c) throw new Error(`Carteira não encontrada: ${familia} / ${perfil}`);
        out[key] = c.ativos.map(a => ({
            fundId: byName.get(a.ativo).id,
            weight: parseFloat((a.peso * 100).toFixed(2))
        }));
    }
    return out;
}
const allocGeral = buildAlloc('Investidor Geral');
const allocIQ = buildAlloc('Investidor Qualificado');

const head = src.slice(0, libJsonStart);
const typeLine = 'Record<StepKey, { fundId: string; weight: number }[]>';
const tail = src.slice(src.indexOf('export function getSuggestedAllocations'));
const out =
    head + JSON.stringify(lib, null, 4) + ';\n\n' +
    `export const SUGGESTED_ALLOCATIONS_GERAL: ${typeLine} = ${JSON.stringify(allocGeral, null, 4)};\n\n` +
    `export const SUGGESTED_ALLOCATIONS_IQ: ${typeLine} = ${JSON.stringify(allocIQ, null, 4)};\n\n` +
    tail;
fs.writeFileSync(cfgPath, out, 'utf8');
console.log('[+] src/config/portfolios.ts atualizado');

// 4. Mapa ativo -> classe (usado pelas telas logadas: alocação, rebalanceamento, aderência)
const classMap = {};
novas.carteiras.forEach(c => c.ativos.forEach(a => { classMap[a.ativo] = a.classe; }));
const classesOut = `// AUTO-GENERATED by scripts/apply_new_portfolios.js (carteiras de ${novas.versao})
export const ASSET_CLASS_BY_NAME: Record<string, string> = ${JSON.stringify(classMap, null, 2)};
`;
fs.writeFileSync(path.join(root, 'src/data/assetClasses.ts'), classesOut, 'utf8');
console.log('[+] src/data/assetClasses.ts atualizado');

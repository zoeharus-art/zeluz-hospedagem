'use strict';
/*
 * PROVA: o recesso de fim de ano é reposto; o feriado, não (Story 6.126 — Adriana, 17/dez/2026).
 *
 * «Dia 24 e 31 não está deixando marcar reposição. E precisa marcar reposição, porque é um dia que a Zêluz
 *  fecha, não é por feriado, mas é sim porque nós fechamos porque a gente quer, dia 24 e 31. Então, esses dias
 *  a gente repõe aos alunos. Feriado a gente não repõe, mas os dias que nós fechamos, nós repomos, dia 24 e 31.
 *  Então, todo mundo desses dias que pedir, a gente tem direito à reposição.»
 *
 * No app real (Chromium, sem rede, banco de mentira, relógio parado na quinta 17/12/2026, 10h):
 * 1) ORIGEM: a falta avisada de 24/12 e de 31/12 vira crédito, num dia só, em alguns dias e no período; a troca
 *    que sai do recesso vale (e desfazê-la não manda ninguém «voltar a vir» com a casa fechada).
 * 2) DESTINO: ninguém repõe, troca para ou marca dia extra em 24 ou 31/12; a tela diz
 *    «24/12/2026 é Recesso de Natal: a Zêluz não abre. Escolha outro dia.».
 * 3) FERIADO: 25/12, 08/12 e 15/11 continuam sem crédito e não saem numa troca; a data que a Gestão acrescenta
 *    (mesmo com «Recesso» no nome) continua feriado.
 * 4) A Gestão tirou o recesso de um ano: o dia é comum (vira crédito e pode ser dia de repor).
 * 5) Recesso no sábado ou no domingo (2028 e 2033): nada de crédito; em 2027 (sexta) vira crédito.
 * Dados inventados, sem telefone.  Uso: node tests/reposicao-recesso205.test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const APP = path.join(__dirname, '..', 'auaulandia', 'index.html');
let ok = 0; const falhas = [];
async function prova(nome, fn) {
  try { await fn(); ok++; console.log('  ✓ ' + nome); }
  catch (e) { falhas.push(nome + ' — ' + e.message); console.log('  ✗ ' + nome + '\n      ' + e.message); }
}

// Banco de mentira + FILHOts fictícios, cada um de um tutor (sem irmãos). Roda DENTRO da página.
function montar(feriadosGestao) {
  window.__dados = {}; window.__grav = [];
  const val = (c) => c.split('/').filter(Boolean).reduce((o, k) => (o && o[k] !== undefined ? o[k] : null), window.__dados);
  const por = (c, v) => { const ks = c.split('/').filter(Boolean); let o = window.__dados; ks.slice(0, -1).forEach((k) => { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k]; }); if (v === null) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = v; };
  const snap = (c) => ({ val: () => { const v = val(c); return v == null ? null : JSON.parse(JSON.stringify(v)); }, exists: () => val(c) != null, forEach() {}, key: c.split('/').pop() });
  const ref = (c) => { const x = {
    key: c.split('/').pop(), once: () => Promise.resolve(snap(c)), on() { return () => {}; }, off() {},
    set: (v) => { window.__grav.push({ op: 'set', c, v }); por(c, v); return Promise.resolve(); },
    update: (v) => { window.__grav.push({ op: 'update', c, v }); Object.keys(v || {}).forEach((k) => por(c + '/' + k, v[k])); return Promise.resolve(); },
    remove: () => { window.__grav.push({ op: 'remove', c }); por(c, null); return Promise.resolve(); },
    transaction: (fn) => { const cur = val(c); const nv = fn(cur == null ? null : JSON.parse(JSON.stringify(cur))); if (nv !== undefined) { window.__grav.push({ op: 'transaction', c, v: nv }); por(c, nv); } return Promise.resolve({ committed: nv !== undefined, snapshot: snap(c) }); },
    push: (v) => { const r = ref(c + '/k' + Math.random().toString(36).slice(2, 8)); if (v !== undefined) { window.__grav.push({ op: 'push', c, v }); por(r.caminho, v); const pr = Promise.resolve(); r.then = pr.then.bind(pr); r.catch = pr.catch.bind(pr); } return r; },
    caminho: c, child: (k) => ref(c + '/' + k), orderByKey: () => x, orderByChild: () => x, startAt: () => x, endAt: () => x, equalTo: () => x, limitToLast: () => x, limitToFirst: () => x }; return x; };
  DB = { ref };
  window.zMapaUma = () => Promise.resolve({});
  window.tgCfgPronta = () => Promise.resolve(null);
  window.orcFeriadosGarantir = () => Promise.resolve();
  orcFeriadosCfg = feriadosGestao ? Object.assign({}, ORC_FERIADOS_PADRAO, feriadosGestao) : null;
  const u = { role: 'consultora', nome: 'Recepção Teste' };
  sessionStorage.setItem('zeluz_login', JSON.stringify(u)); aplicarLogin(u);
  REPO_CACHE = {}; REPO_LIDO = true; REP_FER_LENDO = false;
  IRMAOS_CACHE = {};
  const fic = [
    { n: 'Mel Teste', raca: 'SRD', freq: '2x', tutor: 'Tutora Teste Um', dias: ['seg', 'qui'] },
    { n: 'Lua Teste', raca: 'SRD', freq: '2x', tutor: 'Tutora Teste Dois', dias: ['qui', 'sex'] },
    { n: 'Sol Teste', raca: 'SRD', freq: '2x', tutor: 'Tutor Teste Tres', dias: ['ter', 'qui'] },
    { n: 'Rio Teste', raca: 'SRD', freq: '5x', tutor: 'Tutor Teste Quatro', dias: ['seg', 'ter', 'qua', 'qui', 'sex'] }
  ];
  PELUDINHOS.length = 0; fic.forEach((x) => PELUDINHOS.push(x));
  // As ajudas das provas (moram na página).
  window.__espera = (ms) => new Promise((okk) => setTimeout(okk, ms));
  // As faltas avisadas (créditos vivos) gravadas para o FILHOt i, em ordem de data.
  window.__creditos = (i) => {
    const no = ((window.__dados.daycare || {}).reposicao || {})[pelKey(PELUDINHOS[i])] || {};
    const L = no.lancamentos || {};
    return Object.keys(L).map((k) => L[k]).filter((l) => l && l.tipo === 'credito').map((l) => l.data + (l.troca ? (' troca ' + l.troca.de + '>' + l.troca.para) : '') + (l.volta ? (' volta ' + l.volta) : '')).sort();
  };
  window.__gravRep = () => window.__grav.filter((g) => /^daycare\/reposicao\//.test(g.c)).length;
  // «Um dia só»: abre a janela, escolhe o dia, o motivo e (se houver) o dia de repor, e confirma.
  window.__lancarDia = async (i, data, volta) => {
    const antes = window.__gravRep();
    repAbrirLancar(PELUDINHOS[i]); await window.__espera(120);
    document.getElementById('repData').value = data;
    repMotivoSel('viagem');
    const v = document.getElementById('repVolta'); v.value = volta || ''; v.dispatchEvent(new Event('change'));
    await window.__espera(80);
    const caixa = (document.getElementById('repVagasBox') || {}).textContent || '';
    repConfirmar(); await window.__espera(450);
    return { aviso: document.getElementById('repWarn').textContent, caixa, gravou: window.__gravRep() - antes, creditos: window.__creditos(i) };
  };
  // «Período»: as duas datas, a prévia e a confirmação.
  window.__lancarPeriodo = async (i, de, ate) => {
    const antes = window.__gravRep();
    repAbrirLancar(PELUDINHOS[i]); await window.__espera(120);
    repSetModo('periodo');
    document.getElementById('repDe').value = de; document.getElementById('repAte').value = ate;
    repPreverDias();
    repMotivoSel('viagem');
    const previa = document.getElementById('repPrevia').textContent;
    repConfirmar(); await window.__espera(600);
    return { previa, aviso: document.getElementById('repWarn').textContent, gravou: window.__gravRep() - antes, creditos: window.__creditos(i) };
  };
}
const rodar = (p, feriadosGestao, corpo) => p.evaluate('(' + montar.toString() + ')(' + JSON.stringify(feriadosGestao || null) + ');(' + corpo.toString() + ')()');

(async () => {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) { chromium = null; }
  if (!chromium) { console.log('playwright não está instalado'); process.exit(1); }
  const b = await chromium.launch();
  const paginas = [];
  const abrir = async () => {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    const erros = [];
    p.on('pageerror', (e) => { const m = String(e.message || e); if (!/prevSecVirar is not defined/.test(m)) erros.push(m); });
    await p.clock.install({ time: new Date('2026-12-17T10:00:00-03:00') });
    await p.route(/^https?:/, (r) => r.abort());
    await p.goto('file:///' + APP.split(path.sep).join('/'));
    await p.waitForTimeout(600);
    paginas.push({ p, erros });
    return p;
  };

  // ------------------------------------------------------------------ 1. ORIGEM: o recesso é reposto
  console.log('Origem: a falta avisada do recesso vira crédito');
  const A = await abrir();
  const a1 = await rodar(A, null, async () => ({
    d24: await window.__lancarDia(0, '2026-12-24', ''),
    d31: await window.__lancarDia(0, '2026-12-31', ''),
  }));
  await prova('«Um dia só»: a falta avisada de 24/12 e a de 31/12 viram crédito (Mel vem às quintas)', () => {
    assert.strictEqual(a1.d24.aviso, '', a1.d24.aviso);
    assert.strictEqual(a1.d31.aviso, '', a1.d31.aviso);
    assert.deepStrictEqual(a1.d31.creditos, ['2026-12-24', '2026-12-31']);
  });

  const a2 = await rodar(A, null, async () => window.__lancarPeriodo(1, '2026-12-21', '2027-01-01'));
  await prova('«Período» de 21/12 a 01/01: entram 24/12 e 31/12 (recesso); ficam de fora 25/12 e 01/01 (feriados)', () => {
    assert.deepStrictEqual(a2.creditos, ['2026-12-24', '2026-12-31']);
    assert.match(a2.previa, /viria em 2 dias/);
    assert.match(a2.previa, /25\/12 \(sexta-feira\) não entra: é feriado \(Natal\)\. A Zêluz não abre e o dia não é reposto\./);
    assert.match(a2.previa, /01\/01 \(sexta-feira\) não entra: é feriado \(Confraternização Universal\)/);
    assert.ok(!/Recesso/.test(a2.previa), 'o recesso não aparece como dia de fora: ' + a2.previa);
  });

  const a3 = await rodar(A, null, async () => ({
    periodo: repPeriodoAnalise(PELUDINHOS[3], '2026-12-21', '2026-12-31'),
    alguns: repAlgunsAnalise(PELUDINHOS[1], ['2026-12-24', '2026-12-25', '2026-12-31']),
  }));
  await prova('as contas puras: período e «alguns dias» põem o recesso em «entram» e o Natal em «fora»', () => {
    assert.deepStrictEqual(a3.periodo.entram, ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31']);
    assert.deepStrictEqual(a3.periodo.feriados.map((o) => o.iso), ['2026-12-25']);
    assert.deepStrictEqual(a3.alguns.entram, ['2026-12-24', '2026-12-31']);
    assert.deepStrictEqual(a3.alguns.fora, [{ iso: '2026-12-25', porque: 'é feriado (Natal). A Zêluz não abre e o dia não é reposto' }]);
  });

  console.log('Origem: a troca que sai do recesso');
  const a4 = await rodar(A, null, async () => {
    const vt = dxVeredito(PELUDINHOS[0], '2026-12-29', { de: '2026-12-24' });
    const vf = dxVeredito(PELUDINHOS[1], '2026-12-29', { de: '2026-12-25' });
    const r = await window.__lancarDia(2, '2026-12-24', '2026-12-30');
    const L = window.__creditos(2);
    const cred = { _id: 'fa-2026-12-24', tipo: 'credito', data: '2026-12-24', motivo: 'viagem', nasceu_troca: true, troca: { de: '2026-12-24', para: '2026-12-30' }, volta: '2026-12-30', prazo24h: '2026-12-30' };
    return { vt: { ok: vt.ok, tipo: vt.tipo, motivo: vt.motivo }, vf: { ok: vf.ok, motivo: vf.motivo }, r, L,
      como: repComoDesmarcar(cred, [cred], '2026-12-17', false, '2026-12-17'), desfaz: repTrocaComoDesfaz(cred, '2026-12-17') };
  });
  await prova('a troca de 24/12 (recesso) para 29/12 vale; a de 25/12 (Natal) continua barrada', () => {
    assert.deepStrictEqual(a4.vt, { ok: true, tipo: 'troca', motivo: '' });
    assert.strictEqual(a4.vf.ok, false);
    assert.strictEqual(a4.vf.motivo, '25/12/2026 é feriado (Natal): a Zêluz não abre e o dia não é reposto. Não há dia para trocar.');
  });
  await prova('a falta de 24/12 com o dia de repor em 30/12 (não é dia do Sol) nasce como troca', () => {
    assert.strictEqual(a4.r.aviso, '', a4.r.aviso);
    assert.deepStrictEqual(a4.L, ['2026-12-24 troca 2026-12-24>2026-12-30 volta 2026-12-30']);
  });
  await prova('desfazer a troca que saiu do recesso: ninguém «volta a vir» em 24/12; a falta fica e vira reposição', () => {
    assert.ok(a4.como.opcoes.indexOf('troca-volta') < 0, JSON.stringify(a4.como.opcoes));
    assert.ok(a4.como.opcoes.indexOf('troca-vira-reposicao') >= 0, JSON.stringify(a4.como.opcoes));
    assert.strictEqual(a4.desfaz.estorna, false);
    assert.strictEqual(a4.desfaz.texto, '24/12/2026 é Recesso de Natal: a Zêluz não abre. A falta avisada fica e vira reposição sem dia.');
  });

  // ------------------------------------------------------------------ 2. DESTINO: a casa continua fechada
  console.log('Destino: ninguém repõe, troca para ou marca dia extra no recesso');
  const B = await abrir();
  const b1 = await rodar(B, null, async () => {
    const r24 = await window.__lancarDia(3, '2026-12-21', '2026-12-24');
    const r31 = await window.__lancarDia(1, '2026-12-24', '2026-12-31');
    const dx = dxVeredito(PELUDINHOS[0], '2026-12-24');
    const dxT = dxVeredito(PELUDINHOS[0], '2026-12-31', { de: '2026-12-28' });
    const prox = trocaProximosDias(12).map((o) => o.iso);
    return { r24, r31, dx: { ok: dx.ok, motivo: dx.motivo }, dxT: { ok: dxT.ok, motivo: dxT.motivo }, prox,
      rep: [repFeriadoDiaRepor('2026-12-24'), repFeriadoDiaRepor('2026-12-31'), repFeriadoDiaRepor('2026-12-25')] };
  });
  await prova('o dia de repor em 24/12 ou 31/12 continua barrado, com o nome do recesso; nada é gravado', () => {
    assert.strictEqual(b1.r24.aviso, '24/12/2026 é Recesso de Natal: a Zêluz não abre. Escolha outro dia.');
    assert.strictEqual(b1.r24.caixa, '24/12/2026 é Recesso de Natal: a Zêluz não abre. Escolha outro dia.');
    assert.strictEqual(b1.r31.aviso, '31/12/2026 é Recesso de Ano-Novo: a Zêluz não abre. Escolha outro dia.');
    assert.strictEqual(b1.r24.gravou + b1.r31.gravou, 0);
  });
  await prova('o Dia extra e a troca PARA o recesso continuam barrados; a lista de dias para trocar pula 24, 25, 31/12 e 01/01', () => {
    assert.deepStrictEqual(b1.dx, { ok: false, motivo: '24/12/2026 é Recesso de Natal: a Zêluz não abre. Escolha outro dia.' });
    assert.deepStrictEqual(b1.dxT, { ok: false, motivo: '31/12/2026 é Recesso de Ano-Novo: a Zêluz não abre. Escolha outro dia.' });
    ['2026-12-24', '2026-12-25', '2026-12-31', '2027-01-01'].forEach((d) => assert.ok(b1.prox.indexOf(d) < 0, d + ' ' + b1.prox));
    assert.ok(b1.prox.indexOf('2026-12-23') >= 0 && b1.prox.indexOf('2026-12-28') >= 0, b1.prox.join(' '));
  });
  await prova('o feriado continua dizendo «é feriado (...)» no dia de repor', () => {
    assert.strictEqual(b1.rep[2], '25/12/2026 é feriado (Natal): a Zêluz não abre. Escolha outro dia.');
  });

  // ------------------------------------------------------------------ 3. FERIADO: tudo igual
  console.log('Feriado: continua sem crédito');
  const C = await abrir();
  const c1 = await rodar(C, { '2026-12-30': 'Recesso da Zêluz' }, async () => ({
    natal: await window.__lancarDia(1, '2026-12-25', ''),
    bh: await window.__lancarDia(2, '2026-12-08', ''),
    rep: await window.__lancarDia(3, '2026-11-15', ''),
    gestao: await window.__lancarDia(3, '2026-12-30', ''),
    periodo: repPeriodoAnalise(PELUDINHOS[3], '2026-12-28', '2026-12-31'),
    corrigir: repCorrigirDataRecusa(PELUDINHOS[3], { _id: 'x', tipo: 'credito', data: '2026-12-21' }, '2026-12-25', []),
    corrigirRec: repCorrigirDataRecusa(PELUDINHOS[3], { _id: 'x', tipo: 'credito', data: '2026-12-21' }, '2026-12-24', []),
  }));
  await prova('25/12 (Natal), 08/12 (BH) e 15/11 (nacional): «é feriado», nada é gravado', () => {
    assert.strictEqual(c1.natal.aviso, '25/12/2026 é feriado (Natal). A Zêluz não abre e o dia não é reposto: nada foi lançado.');
    assert.strictEqual(c1.bh.aviso, '08/12/2026 é feriado (Imaculada Conceição (BH)). A Zêluz não abre e o dia não é reposto: nada foi lançado.');
    assert.strictEqual(c1.rep.aviso, '15/11/2026 é feriado (Proclamação da República). A Zêluz não abre e o dia não é reposto: nada foi lançado.');
    assert.strictEqual(c1.natal.gravou + c1.bh.gravou + c1.rep.gravou, 0);
  });
  await prova('a data que a Gestão acrescenta (30/12, «Recesso da Zêluz») continua feriado: sem crédito', () => {
    assert.strictEqual(c1.gestao.aviso, '30/12/2026 é feriado (Recesso da Zêluz). A Zêluz não abre e o dia não é reposto: nada foi lançado.');
    assert.strictEqual(c1.gestao.gravou, 0);
    assert.deepStrictEqual(c1.periodo.entram, ['2026-12-28', '2026-12-29', '2026-12-31']);
    assert.deepStrictEqual(c1.periodo.feriados.map((o) => o.iso), ['2026-12-30']);
  });
  await prova('corrigir a data da falta: para o Natal continua barrado; para o recesso, pode', () => {
    assert.strictEqual(c1.corrigir, '25/12/2026 é feriado (Natal). A Zêluz não abre e o dia não é reposto: nada foi lançado.');
    assert.strictEqual(c1.corrigirRec, '');
  });

  // ------------------------------------------------------------------ 4. A Gestão tirou o recesso
  console.log('A Gestão tirou o recesso de um ano');
  const D = await abrir();
  const d1 = await rodar(D, { '2026-12-24': false }, async () => ({
    falta: await window.__lancarDia(0, '2026-12-24', ''),
    destino: repFeriadoDiaRepor('2026-12-24'), outro: repFeriadoDiaRepor('2026-12-31'),
    dx: dxVeredito(PELUDINHOS[2], '2026-12-24').motivo, nome: repFeriadoNome('2026-12-24'),
  }));
  await prova('sem o recesso, 24/12 é dia comum: a falta vira crédito e o dia pode ser de repor; 31/12 continua recesso', () => {
    assert.strictEqual(d1.falta.aviso, '');
    assert.deepStrictEqual(d1.falta.creditos, ['2026-12-24']);
    assert.strictEqual(d1.nome, '');
    assert.strictEqual(d1.destino, '');
    assert.ok(!/Recesso|feriado/.test(d1.dx), d1.dx);
    assert.strictEqual(d1.outro, '31/12/2026 é Recesso de Ano-Novo: a Zêluz não abre. Escolha outro dia.');
  });
  const d2 = await rodar(D, { '2026-12-24': 'recesso da Zêluz' }, async () => ({
    falta: await window.__lancarDia(0, '2026-12-24', ''), destino: repFeriadoDiaRepor('2026-12-24'),
  }));
  await prova('o 24/12 gravado pela Gestão com outro nome continua recesso (pela data): vira crédito, e o dia de repor diz o nome dela', () => {
    assert.strictEqual(d2.falta.aviso, '');
    assert.deepStrictEqual(d2.falta.creditos, ['2026-12-24']);
    assert.strictEqual(d2.destino, '24/12/2026 é recesso da Zêluz: a Zêluz não abre. Escolha outro dia.');
  });

  // ------------------------------------------------------------------ 5. Recesso no fim de semana
  console.log('Recesso no sábado ou no domingo');
  const E = await abrir();
  const e1 = await rodar(E, null, async () => ({
    dom: await window.__lancarDia(3, '2028-12-24', ''),
    sab: await window.__lancarDia(3, '2033-12-31', ''),
    sexta: await window.__lancarDia(3, '2027-12-24', ''),
    per28: repPeriodoAnalise(PELUDINHOS[3], '2028-12-22', '2029-01-02'),
    alg28: repAlgunsAnalise(PELUDINHOS[3], ['2028-12-24', '2033-12-24']),
    troca28: dxVeredito(PELUDINHOS[3], '2028-12-27', { de: '2028-12-24' }).motivo,
    dx28: dxVeredito(PELUDINHOS[0], '2028-12-24').motivo,
  }));
  await prova('24/12/2028 (domingo) e 31/12/2033 (sábado): não há Day Care, nada é gravado, e a tela diz por quê', () => {
    assert.strictEqual(e1.dom.aviso, '24/12/2028 é Recesso de Natal num domingo, dia sem Day Care, e não há o que repor: nada foi lançado.');
    assert.strictEqual(e1.sab.aviso, '31/12/2033 é Recesso de Ano-Novo num sábado, dia sem Day Care, e não há o que repor: nada foi lançado.');
    assert.strictEqual(e1.dom.gravou + e1.sab.gravou, 0);
  });
  await prova('24/12/2027 (sexta-feira) é recesso num dia de semana: vira crédito', () => {
    assert.strictEqual(e1.sexta.aviso, '');
    assert.deepStrictEqual(e1.sexta.creditos, ['2027-12-24']);
  });
  await prova('no período, em «alguns dias», na troca e no Dia extra, o recesso do fim de semana não vira nada', () => {
    assert.deepStrictEqual(e1.per28.entram, ['2028-12-22', '2028-12-26', '2028-12-27', '2028-12-28', '2028-12-29', '2029-01-02']);
    assert.deepStrictEqual(e1.per28.feriados.map((o) => o.iso), ['2028-12-25', '2029-01-01']);
    assert.deepStrictEqual(e1.alg28.entram, []);
    assert.deepStrictEqual(e1.alg28.fora.map((o) => o.porque), ['é domingo: não há Day Care', 'é sábado: não há Day Care']);
    assert.match(e1.troca28, /^24\/12\/2028 é Recesso de Natal num domingo, dia sem Day Care, e não há o que repor\. Não há dia para trocar\.$/);
    assert.strictEqual(e1.dx28, 'O Day Care não funciona no fim de semana. Escolha um dia de semana.');
  });

  // ------------------------------------------------------------------ regras da casa
  console.log('Regras da casa');
  await prova('os textos novos: sem vocabulário proibido, sem emoji, sem janela nativa nova', () => {
    const html = fs.readFileSync(APP, 'utf8');
    const i = html.indexOf('  // O RECESSO É REPOSTO (Story 6.126'), j = html.indexOf('  // A lista de feriados com o recesso da Gestão', i);
    assert.ok(i > 0 && j > i, 'o bloco do recesso');
    const bloco = html.slice(i, j).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    assert.ok(!/\b(c[ãa]o|c[ãa]es|cachorros?|animal|bicho|dono|funcion[áa]rio)\b/i.test(bloco), 'vocabulário da casa');
    assert.ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(bloco), 'sem emoji');
    assert.ok(!/\b(alert|confirm|prompt)\s*\(/.test(bloco), 'sem janela nativa');
  });

  for (const x of paginas) await prova('sem erro de JavaScript na página', () => assert.deepStrictEqual(x.erros, []));
  await b.close();
  console.log('\n' + ok + ' provas passaram' + (falhas.length ? ', ' + falhas.length + ' falharam' : ''));
  process.exit(falhas.length ? 1 : 0);
})();

'use strict';
/*
 * PROVA: a falta avisada / troca vale para os irmãos do mesmo tutor num lançamento só (Adriana, 30/nov/2026).
 *
 * «Geralmente quando o peludinho é do mesmo tutor, a troca é pedida dos dois. Então ser automático; se o tutor
 *  não quiser os dois, a consultora na tela pode desmarcar o outro. Isso agiliza muito a troca, ao invés de fazer
 *  duas. Menos clique, menos possibilidade de erro, mais agilidade.»
 *
 * No app real (Chromium, sem rede, banco de mentira, relógio parado em segunda 30/11 10h):
 * 1) Irmão = mesmo tutor (telefone diferente desfaz) ou vínculo de irmãos cadastrado; só quem tem dias de Day Care.
 * 2) Escolhido um FILHOt, os irmãos aparecem MARCADOS na janela «Lançar falta avisada».
 * 3) Um irmão que não pode receber a mesma falta (não vem nesse dia, já tem a falta lançada) barra o lançamento
 *    inteiro ANTES de gravar: nada entra, e a tela diz qual desmarcar.
 * 4) Com os irmãos certos marcados, UM toque grava a troca de cada um, e a confirmação traz UMA mensagem ao tutor
 *    («a troca do X e do Y do dia 01/12 para quinta-feira, dia 03/12»).
 * 5) Desmarcado o irmão, é exatamente o lançamento de antes (um FILHOt, a mensagem de sempre).
 * Dados inventados.  Uso: node tests/falta-irmaos201.test.js   (FOTO_IRM=pasta para salvar as fotos)
 */
const assert = require('assert');
const path = require('path');

const APP = path.join(__dirname, '..', 'auaulandia', 'index.html');
let ok = 0; const falhas = [];
async function prova(nome, fn) {
  try { await fn(); ok++; console.log('  ✓ ' + nome); }
  catch (e) { falhas.push(nome + ' — ' + e.message); console.log('  ✗ ' + nome + '\n      ' + e.message); }
}

// Banco de mentira + FILHOts fictícios. Roda DENTRO da página.
function montar(extra) {
  window.__dados = {}; window.__grav = [];
  const val = (c) => c.split('/').filter(Boolean).reduce((o, k) => (o && o[k] !== undefined ? o[k] : null), window.__dados);
  const por = (c, v) => { const ks = c.split('/').filter(Boolean); let o = window.__dados; ks.slice(0, -1).forEach((k) => { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k]; }); if (v === null) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = v; };
  // O que entra em daycare/reposicao aparece no Extrato deste aparelho (o papel do ouvinte do Firebase).
  const espelho = (c, v) => { const m = /^daycare\/reposicao\/([^/]+)\/lancamentos\/([^/]+)$/.exec(c); if (!m) return; REPO_CACHE[m[1]] = REPO_CACHE[m[1]] || { lancamentos: {} }; REPO_CACHE[m[1]].lancamentos = REPO_CACHE[m[1]].lancamentos || {}; REPO_CACHE[m[1]].lancamentos[m[2]] = v; };
  const snap = (c) => ({ val: () => { const v = val(c); return v == null ? null : JSON.parse(JSON.stringify(v)); }, exists: () => val(c) != null, forEach() {}, key: c.split('/').pop() });
  const ref = (c) => { const x = {
    key: c.split('/').pop(), once: () => Promise.resolve(snap(c)), on() { return () => {}; }, off() {},
    set: (v) => { window.__grav.push({ op: 'set', c, v }); por(c, v); return Promise.resolve(); },
    update: (v) => { window.__grav.push({ op: 'update', c, v }); Object.keys(v || {}).forEach((k) => por(c + '/' + k, v[k])); return Promise.resolve(); },
    remove: () => { window.__grav.push({ op: 'remove', c }); por(c, null); return Promise.resolve(); },
    transaction: (fn) => { const cur = val(c); const nv = fn(cur == null ? null : JSON.parse(JSON.stringify(cur))); if (nv !== undefined) { window.__grav.push({ op: 'transaction', c, v: nv }); por(c, nv); espelho(c, nv); } return Promise.resolve({ committed: nv !== undefined, snapshot: snap(c) }); },
    push: (v) => { const r = ref(c + '/k' + Math.random().toString(36).slice(2, 8)); if (v !== undefined) { window.__grav.push({ op: 'push', c, v }); por(r.caminho, v); const pr = Promise.resolve(); r.then = pr.then.bind(pr); r.catch = pr.catch.bind(pr); } return r; },
    caminho: c, child: (k) => ref(c + '/' + k), orderByKey: () => x, orderByChild: () => x, startAt: () => x, endAt: () => x, equalTo: () => x, limitToLast: () => x, limitToFirst: () => x }; return x; };
  DB = { ref };
  window.zMapaUma = () => Promise.resolve({});
  window.tgCfgPronta = () => Promise.resolve(null);
  window.orcFeriadosGarantir = () => Promise.resolve();
  const u = { role: 'consultora', nome: 'Recepção Teste' };
  sessionStorage.setItem('zeluz_login', JSON.stringify(u)); aplicarLogin(u);
  REPO_CACHE = {}; REPO_LIDO = true; REP_FER_LENDO = false;
  IRMAOS_CACHE = {};
  const fic = [
    { n: 'Mel Teste', raca: 'SRD', freq: '2x', tutor: 'Tutora Ficticia', dias: ['ter', 'sex'], tel: '31 90000-0001' },
    { n: 'Lua Teste', raca: 'SRD', freq: '2x', tutor: 'Tutora Ficticia', dias: ['ter', 'sex'], tel: '31 90000-0001' },
    { n: 'Sol Teste', raca: 'SRD', freq: '1x', tutor: 'Tutora Ficticia', dias: ['seg'] },
    { n: 'Rio Teste', raca: 'SRD', freq: '1x', tutor: 'Tutora Ficticia', dias: ['ter'], tel: '31 90000-0999' },
    { n: 'Nina Teste', raca: 'SRD', freq: '1x', tutor: 'Outra Tutora Ficticia', dias: ['ter'] },
    { n: 'Bia Teste', raca: 'SRD', freq: '1x', tutor: 'Tutora Ficticia', dias: [] },
    { n: 'Zeca Teste', raca: 'SRD', freq: '1x', tutor: 'Tutor Sozinho Ficticio', dias: ['ter'] }
  ];
  PELUDINHOS.length = 0; fic.forEach((x) => PELUDINHOS.push(x));
  if (extra === 'lua-ja-lancada') REPO_CACHE[pelKey(PELUDINHOS[1])] = { lancamentos: { 'fa-2026-12-01': { tipo: 'credito', data: '2026-12-01', motivo: 'outro', ts: Date.now() - 1000 } } };
}
const rodar = (p, extra, corpo) => p.evaluate('(' + montar.toString() + ')(' + JSON.stringify(extra || '') + ');(' + corpo.toString() + ')()');

// Preenche a janela: Mel, terça 01/12, motivo «Outro», repor na quinta 03/12.
async function preencher() {
  const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
  repAbrirLancar(PELUDINHOS[0]); await espera(150);
  document.getElementById('repData').value = '2026-12-01';
  const mot = [...document.querySelectorAll('#repMotivo button')].find((b) => /Outro/.test(b.textContent)); mot.click();
  const v = document.getElementById('repVolta'); v.value = '2026-12-03'; v.dispatchEvent(new Event('change'));
  await espera(100);
}
const comPreencher = (fn) => fn.toString().replace('(PREENCHER)', '(' + preencher.toString() + ')');

(async () => {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) { chromium = null; }
  if (!chromium) { console.log('playwright não está instalado'); process.exit(1); }
  const b = await chromium.launch();
  const abrir = async () => {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    const erros = [];
    p.on('pageerror', (e) => { const m = String(e.message || e); if (!/prevSecVirar is not defined/.test(m)) erros.push(m); });
    await p.clock.install({ time: new Date('2026-11-30T10:00:00-03:00') });
    await p.route(/^https?:/, (r) => r.abort());
    await p.goto('file:///' + APP.split(path.sep).join('/'));
    await p.waitForTimeout(600);
    return { p, erros };
  };
  const foto = async (p, nome) => { if (process.env.FOTO_IRM) await p.screenshot({ path: path.join(process.env.FOTO_IRM, nome) }); };

  console.log('Quem é irmão');
  const A = await abrir();
  const r1 = await rodar(A.p, '', () => ({
    mel: repIrmaosDe(PELUDINHOS[0]).map(pelNome),
    zeca: repIrmaosDe(PELUDINHOS[6]).map(pelNome),
    vinculo: (function () { IRMAOS_CACHE = { v1: { a: pelKey(PELUDINHOS[6]), b: pelKey(PELUDINHOS[4]) } }; const r = repIrmaosDe(PELUDINHOS[6]).map(pelNome); IRMAOS_CACHE = {}; return r; })()
  }));
  await prova('mesmo tutor com dias de Day Care entra; telefone diferente, outro tutor e ficha sem dias ficam fora', () => {
    assert.deepStrictEqual(r1.mel, ['Lua Teste', 'Sol Teste']);
  });
  await prova('sem irmão, a lista é vazia; o vínculo de irmãos cadastrado vale mesmo com tutor diferente', () => {
    assert.deepStrictEqual(r1.zeca, []);
    assert.deepStrictEqual(r1.vinculo, ['Nina Teste']);
  });

  console.log('A janela «Lançar falta avisada»');
  const r2 = await rodar(A.p, '', comPreencher(async () => {
    await (PREENCHER)();
    const box = document.getElementById('repIrmaosBox');
    return { visivel: box.style.display !== 'none' && box.offsetHeight > 0, texto: box.textContent,
      marcados: [...box.querySelectorAll('input[type=checkbox]')].map((i) => i.checked) };
  }));
  await A.p.evaluate(() => document.getElementById('repIrmaosBox').scrollIntoView({ block: 'center' }));
  await foto(A.p, 'irmaos-janela.png');
  await prova('os irmãos aparecem marcados, com o resumo de para quem vai', () => {
    assert.ok(r2.visivel, 'caixa à vista');
    assert.deepStrictEqual(r2.marcados, [true, true]);
    assert.match(r2.texto, /Mesmo tutor: lançar junto/);
    assert.match(r2.texto, /Vai lançar a mesma falta para 3 FILHOts: Mel Teste, Lua Teste e Sol Teste/);
  });

  const r3 = await A.p.evaluate(async () => {
    repConfirmar(); await new Promise((ok) => setTimeout(ok, 200));
    return { aviso: document.getElementById('repWarn').textContent, grav: window.__grav.filter((g) => /reposicao/.test(g.c)).length, todas: window.__grav.map((g) => g.op + ' ' + g.c), aberta: document.getElementById('repModal').classList.contains('on') };
  });
  await prova('irmão que não vem nesse dia barra tudo antes de gravar e a tela diz quem desmarcar', () => {
    assert.strictEqual(r3.grav, 0, 'nada gravado: ' + JSON.stringify(r3.todas));
    assert.ok(r3.aberta, 'a janela continua aberta');
    assert.match(r3.aviso, /não é dia do Sol Teste/);
    assert.match(r3.aviso, /desmarque Sol Teste/);
  });

  const r4 = await A.p.evaluate(async () => {
    const cb = [...document.querySelectorAll('#repIrmaosBox input[type=checkbox]')];
    cb[1].click(); await new Promise((ok) => setTimeout(ok, 50));
    const nota = document.querySelector('#repIrmaosBox .rep-irm-nota').textContent;
    repConfirmar(); await new Promise((ok) => setTimeout(ok, 600));
    const box = document.getElementById('repMsgBox');
    const reps = window.__grav.filter((g) => g.op === 'transaction' && /daycare\/reposicao\//.test(g.c));
    return { nota, gravados: reps.map((g) => ({ c: g.c, troca: g.v.troca && (g.v.troca.de + '>' + g.v.troca.para), volta: g.v.volta })),
      titulo: box ? box.firstChild.firstChild.textContent : '', texto: box ? box.textContent : '',
      msg: (document.getElementById('repMsgTxt') || {}).value || '', mensagens: document.querySelectorAll('#repMsgTxt').length,
      fechada: !document.getElementById('repModal').classList.contains('on'), sel: pelNome(repPelSel) };
  });
  await foto(A.p, 'irmaos-confirmacao.png');
  await prova('desmarcado o irmão que não vem, o resumo muda na hora', () => {
    assert.match(r4.nota, /para 2 FILHOts: Mel Teste e Lua Teste/);
  });
  await prova('um toque grava a troca dos dois (01/12 → 03/12), cada um no extrato dele', () => {
    assert.strictEqual(r4.gravados.length, 2, JSON.stringify(r4.gravados));
    assert.ok(r4.gravados.some((g) => /mel teste__tutora ficticia/.test(g.c)), 'Mel');
    assert.ok(r4.gravados.some((g) => /lua teste__tutora ficticia/.test(g.c)), 'Lua');
    r4.gravados.forEach((g) => { assert.strictEqual(g.troca, '2026-12-01>2026-12-03'); assert.strictEqual(g.volta, '2026-12-03'); });
    assert.ok(!r4.gravados.some((g) => /sol teste/.test(g.c)), 'Sol desmarcado não entra');
  });
  await prova('a confirmação é uma só, com uma mensagem só ao tutor falando dos dois', () => {
    assert.ok(r4.fechada, 'a janela de lançar fechou');
    assert.match(r4.titulo, /Reposição lançada — Mel Teste e Lua Teste/);
    assert.strictEqual(r4.mensagens, 1);
    assert.strictEqual((r4.texto.match(/É TROCA de dia/g) || []).length, 2, 'uma linha por FILHOt');
    assert.strictEqual((r4.texto.match(/marque em Reposições/g) || []).length, 1, 'a instrução comum aparece uma vez');
    assert.match(r4.msg, /estamos fazendo a troca d[oa] Mel Teste e d[oa] Lua Teste do dia 01\/12 para quinta-feira, dia 03\/12\./);
    assert.ok((r4.msg.match(/[Pp]razo/g) || []).length <= 1, 'o prazo não se repete');
    assert.strictEqual(r4.sel, 'Mel Teste', 'a janela volta para o FILHOt escolhido');
  });

  console.log('Irmão desmarcado = o lançamento de sempre');
  const B = await abrir();
  const r5 = await rodar(B.p, '', comPreencher(async () => {
    await (PREENCHER)();
    // a caixa é redesenhada a cada toque: procura de novo a próxima marcada
    let c; while ((c = document.querySelector('#repIrmaosBox input[type=checkbox]:checked'))) c.click();
    const nota = document.querySelector('#repIrmaosBox .rep-irm-nota').textContent;
    repConfirmar(); await new Promise((ok) => setTimeout(ok, 600));
    const box = document.getElementById('repMsgBox');
    return { nota, n: window.__grav.filter((g) => g.op === 'transaction' && /daycare\/reposicao\//.test(g.c)).length, outras: window.__grav.filter((g) => g.op === 'transaction').map((g) => g.c), titulo: box ? box.firstChild.firstChild.textContent : '',
      msg: (document.getElementById('repMsgTxt') || {}).value || '' };
  }));
  await prova('com os irmãos desmarcados, só o escolhido entra e a mensagem é a de sempre', () => {
    assert.match(r5.nota, /Vai lançar só para Mel Teste/);
    assert.strictEqual(r5.n, 1);
    assert.strictEqual(r5.titulo, '✅ Reposição lançada');
    assert.match(r5.msg, /estamos fazendo a troca d[oa] Mel Teste do dia 01\/12 para quinta-feira, dia 03\/12\./);
  });

  console.log('Irmão com a falta já lançada');
  const C = await abrir();
  const r6 = await rodar(C.p, 'lua-ja-lancada', comPreencher(async () => {
    await (PREENCHER)();
    const cb = [...document.querySelectorAll('#repIrmaosBox input[type=checkbox]')]; cb[1].click();
    repConfirmar(); await new Promise((ok) => setTimeout(ok, 300));
    return { aviso: document.getElementById('repWarn').textContent, n: window.__grav.filter((g) => /reposicao/.test(g.c)).length };
  }));
  await prova('a falta do irmão já lançada barra antes de gravar: nem a do escolhido entra', () => {
    assert.strictEqual(r6.n, 0);
    assert.match(r6.aviso, /já foi lançada/);
    assert.match(r6.aviso, /desmarque Lua Teste/);
  });

  console.log('FILHOt sem irmão');
  const r7 = await C.p.evaluate(async () => {
    repAbrirLancar(PELUDINHOS[6]); await new Promise((ok) => setTimeout(ok, 120));
    const box = document.getElementById('repIrmaosBox');
    return { escondida: box.style.display === 'none' };
  });
  await prova('sem irmão, a caixa não aparece', () => assert.ok(r7.escondida));

  for (const x of [A, B, C]) {
    await prova('sem erro de JavaScript na página', () => assert.deepStrictEqual(x.erros, []));
  }
  await b.close();
  console.log('\n' + ok + ' provas passaram' + (falhas.length ? ', ' + falhas.length + ' falharam' : ''));
  process.exit(falhas.length ? 1 : 0);
})();

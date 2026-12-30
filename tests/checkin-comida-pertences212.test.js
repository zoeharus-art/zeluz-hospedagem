'use strict';

// Story 6.131, itens 3 e 7 — a comida que a tela não mostra não conta; os pertences do check-in em quadradinhos.
// Adriana, 22/12/2026: «eu não quero mais os itens do passado ficando […]. Ele está ali quadradinho, eu vou clicando o que a pessoa trouxe».
//
// Roda o index.html REAL no Chromium (375 × 667, toque), com a rede bloqueada, o banco de mentira da 6.94 (criarBancoFalso, de
// tests/zelozinha-tela94.test.js), a casa da 6.128 (montarCasa, de tests/remedio-da-estadia209.test.js) e o relógio do Playwright.
// Só dados inventados («Teste»). Sem o Playwright, as provas de tela ficam PULADAS.
//
//   node tests/checkin-comida-pertences212.test.js                    (e com TZ=America/Sao_Paulo e TZ=UTC)
//   PROVAS=AC5,AC6 node tests/checkin-comida-pertences212.test.js     (só as provas cujo id começa assim)
//   APP212=/outro/index.html node tests/…                             (a mesma prova em outra cópia — o master, por exemplo)
//   FOTOS212=/pasta node tests/…                                      (guarda as fotos da prova AC14)

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const APP = process.env.APP212 || path.join(__dirname, '..', 'auaulandia', 'index.html');
const ler = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
const T94 = ler('zelozinha-tela94.test.js'), T209 = ler('remedio-da-estadia209.test.js');
const i94 = T94.indexOf('function criarBancoFalso('), BANCO_SRC = T94.slice(i94, T94.indexOf('\nconst BANCO_SRC', i94));
const i209 = T209.indexOf('function montarCasa(S) {'), MONTAR = T209.slice(i209, T209.indexOf('\n}\n', i209) + 2);
const FILTRO = String(process.env.PROVAS || '').split(',').map((s) => s.trim()).filter(Boolean);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { chromium = null; }

const fila = [];
const prova = (id, nome, fn, tela) => fila.push({ id, nome, fn, tela: tela !== false });
const esperar = (n) => new Promise((r) => setTimeout(r, n));
const ms = (iso) => new Date(iso + '-03:00').getTime();
const eq = (a, b, m) => assert.deepStrictEqual(a, b, m);

// ---- a casa: hoje é 20/12/2026. O número escondido é sempre 137 (natural) ou 241 (ração), para achar em qualquer texto.
const P = {};
['amora', 'bidu', 'cacau', 'duda', 'eva', 'fofo', 'gil', 'hugo', 'iris', 'juca', 'kika', 'lola', 'mila', 'nino', 'pipo'].forEach((n) => {
  P[n] = { n: n.charAt(0).toUpperCase() + n.slice(1) + ' Teste', tutor: 'Tutor ' + n + ' Teste', raca: 'SRD' };
});
const K = (p) => (p.n + '__' + p.tutor).toLowerCase();
const ref = (racao, natural, extra, on) => ({ on: on !== false, hora: '', racao: racao || '', natural: natural || '', extra: extra || '' });
const alim = (tipo, cafe, almoco, jantar, o) => Object.assign({ tipo, marca: 'Marca Teste', unidade: 'gramas', refs: { fixas: { cafe, almoco, jantar } }, dias: 6, trazida: '',
  entrada: { cafe: false, almoco: false, jantar: true }, saida: { cafe: true, almoco: false, jantar: false } }, o || {});
const NAO = ref('', '', '', false);
const E = (p, o) => Object.assign({ nome: p.n, tutor: p.tutor, raca: p.raca, refKey: K(p), status: 'ativa', origem: 'checkin', tipo: 'hospedagem', assinatura: 'data:image/png;base64,x',
  entrada: '2026-12-18', saida: '2026-12-23', _ts: ms('2026-12-18T09:00:00') }, o);
const F = (a, o) => Object.assign({ medEmUso: 'Não', alim: a }, o || {});
const RACAO = () => alim('Ração', ref('', '137'), ref('45', '137', 'um fio de azeite'), ref('60', '137'), {
  refs: { fixas: { cafe: ref('', '137'), almoco: ref('45', '137', 'um fio de azeite'), jantar: ref('60', '137') }, extras: [{ nome: 'Lanche', hora: '16:00', racao: '15', natural: '137', extra: '' }] },
  qtd: '60', refeicoes: '4', minimo: 600, trazida: '900', deficit: -300, racaoRefeicoes: { cafe: false, almoco: true, jantar: true },
  comida: { qtd: '137', refeicoes: { cafe: true, almoco: true, jantar: true }, minimo: 2466, trazida: '100', deficit: 2366 } });
const NATURAL = () => alim('Comida natural', ref('241'), ref('241', '110'), ref('241', '120', 'cenoura'), {
  qtd: '241', refeicoes: '3', minimo: 3000, trazida: '', deficit: 3000, racaoRefeicoes: { cafe: true, almoco: true, jantar: true },
  comida: { qtd: '120', refeicoes: { cafe: false, almoco: true, jantar: true }, minimo: 1000, trazida: '1200', deficit: -200 } });
const it = (uid, k, nome, spec) => Object.assign(uid ? { uid } : {}, { k, nome, spec: spec || '', etiquetado: false });
const med = (nome, id) => ({ nome, q: '1', u: 'comprimido', horarios: ['08:00'], agendaId: id });
const velha = (p, o) => E(p, Object.assign({ status: 'finalizada', entrada: '2026-11-10', saida: '2026-11-14', _ts: ms('2026-11-10T09:00:00') }, o));

function casa() {
  return { papel: 'consultora', peludinhos: Object.values(P), planilha: ['Nenhum Teste'], banco: Object.assign({}, {
    ['daycare/cadastro/' + K(P.juca) + '/alim_plano']: { tipo: 'Ração', marca: 'Marca Teste', unidade: 'gramas', refs: RACAO().refs, confirmado_em: '2026-12-01' },
    ['auaulandia/medicacao-agenda/' + K(P.lola)]: { itens: { m1: { nome: 'Remédio Teste', q: '1', u: 'comprimido', horarios: ['08:00'], tipo: 'medicamento', continuo: true, dataInicio: '2026-12-18' } }, estadiaId: '-L1', _ts: 5 },
  }), estadias: {
    // a última estadia da Amora acumulou itens repetidos de várias vezes
    '-A1': velha(P.amora, { ficha: F(RACAO()), pertences: [it('a1', 'racao', 'Ração', 'Royal, 2 kg'), it('a2', 'cama', 'Cama', 'azul'), it('a3', 'cama', 'cama (azul)'), it('a4', 'cama', 'CAMA', 'Azul'),
      it('a5', 'guia', 'Guia, coleira e peitoral', 'vermelhos'), it('a6', 'outro', 'Outro'), it('a7', 'outro', 'Escova de dente')] }),
    '-B1': velha(P.bidu, { ficha: F(NATURAL()), pertences: { manta: { spec: 'verde' }, cama: { spec: '' } } }),
    '-C0': velha(P.cacau, { ficha: F(RACAO()), pertences: [it('c0', 'outro', 'Escova de dente')] }),
    '-C1': E(P.cacau, { ficha: F(RACAO()), pertences: [it('c1', 'cama', 'Cama', 'rosa'), it('c2', 'outro', 'Pote'), it('c3', 'outro', 'Pasta dental')],
      conferencia: { concluida: true, concluida_por: 'Conferente Teste', pertences: { c1: { ok: true }, c2: { ok: true }, c3: { ok: true } } } }),
    // o identificador da antiga vem depois do da atual: é ela que o app acha como «a última»
    '-D9': velha(P.duda, { ficha: F(RACAO()), pertences: [it('d0', 'outro', 'Pote')] }),
    '-D1': E(P.duda, { ficha: F(alim('Ração', ref('30'), NAO, ref('30'))) }),
    '-E1': E(P.eva, { ficha: F(alim('Ração', ref('30'), NAO, ref('30'))), pertences: { cama: { spec: 'rosa' }, guia: { spec: 'azul' } } }),
    '-F1': E(P.fofo, { ficha: F(alim('Ração', ref('30'), NAO, ref('30'))), pertences: [it('', 'outro', 'Brinquedo'), it('', 'outro', 'Brinquedo'), it('f3', 'cama', 'Cama')] }),
    '-G1': E(P.gil, { ficha: F(NATURAL()), pertences: [it('g1', 'cama', 'Cama')] }),
    '-H1': E(P.hugo, { ficha: F(alim('', ref('30', '137'), NAO, ref('30', '137'))) }),
    '-K1': E(P.kika, { ficha: F(alim('Ração + natural', ref('30', '137'), NAO, ref('30', '137'))) }),
    '-L1': E(P.lola, { ficha: F(alim('Ração', ref('30'), NAO, ref('30')), { medEmUso: 'Sim' }), pertences: [it('l1', 'cama', 'Cama', 'rosa'), it('l2', 'outro', 'Pote')], medicacao: [med('Remédio Teste', 'm1')],
      conferencia: { concluida: true, pertences: { l1: { ok: true }, l2: { ok: true } } } }),
    '-M1': E(P.mila, { ficha: F(Object.assign(RACAO(), { trazida: '', deficit: 600 })) }),
    '-N1': E(P.nino, { ficha: F(alim('Ração', ref('30'), NAO, ref('30'))), pertences: [it('n1', 'cama', 'Cama', 'rosa'), it('n2', 'outro', 'Pote')] }),
    '-P1': velha(P.pipo, { status: 'cancelada', ficha: F(RACAO()), pertences: [it('p1', 'outro', 'Pote')] }),
  } };
}

let NAV = null; const PAG = {};
// uma página por grupo de provas: a casa é montada de novo em cada uma
async function pagina(nome, op) {
  if (PAG[nome]) return PAG[nome];
  const ctx = await NAV.newContext(Object.assign({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, timezoneId: 'America/Sao_Paulo', deviceScaleFactor: 2 }, op || {}));
  const page = await ctx.newPage(), erros = [];
  page.on('pageerror', (e) => erros.push(String(e.message).slice(0, 160)));
  await page.route(/^https?:/, (r) => r.abort());
  await page.addInitScript(BANCO_SRC + '\nwindow.criarBancoFalso=criarBancoFalso;');
  await page.clock.install({ time: new Date('2026-12-20T09:30:00-03:00') });
  await page.goto('file://' + APP);
  await page.waitForFunction(() => document.readyState === 'complete' && typeof aplicarLogin === 'function' && typeof PELUDINHOS !== 'undefined', null, { timeout: 30000 });
  await page.evaluate('(' + MONTAR + ')(' + JSON.stringify(casa()) + ')');
  await page.evaluate((x) => { pelCadCache[x[0]] = { alim_plano: x[1] }; }, [K(P.juca), casa().banco['daycare/cadastro/' + K(P.juca) + '/alim_plano']]);
  await esperar(500);
  await page.evaluate(() => {
    window.__al = []; window.__perg = []; window.__resp = [];
    zAlertao = function (t, l) { window.__al.push([t].concat(l || [])); };
    // cada janela de escolha fica anotada; a resposta é o botão que começa pelo próximo texto da fila (sem resposta: fica aberta)
    // (a pergunta da comida da vez passada, da outra parte da story, é respondida aqui: a prova dela é a 211)
    zEscolha = function (t, l, bs) { if (/^A comida veio da (ficha|vez passada)/.test(t)) { setTimeout(() => bs[0].fn(), 10); return; } window.__perg.push({ t, l: [].concat(l || []), b: bs.map((b) => b.t) }); const r = window.__resp.shift(); const b = r && bs.filter((x) => x.t.indexOf(r) >= 0)[0]; if (b) setTimeout(() => b.fn && b.fn(), 10); };
    ciBaixarBlob = () => true; tgAvisar = () => Promise.resolve({ ok: true, msgId: 1 }); ciQuemRecebeu = () => Promise.resolve('Recepção Teste');
    window.__aud = []; const aud0 = audit; audit = function (a, d, m) { window.__aud.push([a, d]); return aud0(a, d, m); };
    const base = DB.ref; let cont = 0;
    DB.ref = function (p) { const r = base(p); if (String(p) === 'auaulandia/estadias') { const p0 = r.push; r.push = function (v) { if (v !== undefined) return p0(v); cont += 1; const k = '-O' + cont + 'novo', f = base('auaulandia/estadias/' + k); f.key = k; return f; }; } return r; };
    window.v = (id) => ((document.getElementById(id) || {}).value || '');
    window.quads = () => [...document.querySelectorAll('#ciPertQuad [role=checkbox]')].map((b) => (b.getAttribute('aria-checked') === 'true' ? '[x] ' : '[ ] ') + b.querySelector('span').textContent);
  });
  const X = { page, ctx, erros };
  X.vai = async (s) => { for (let i = 0; i < (s || 4); i += 1) { await page.clock.fastForward(1000); await esperar(35); } };
  X.abre = async (p) => {
    await page.evaluate((n) => { window.__al = []; window.__perg = []; window.__resp = []; window.__aud = []; if (typeof ciCorrigindoId !== 'undefined') { ciCorrigindoId = null; ciEditandoId = null; } ciEscolher(PELUDINHOS.findIndex((x) => x.n === n)); }, p.n);
    await X.vai(4);
    // só as perguntas desta story interessam: o que falta de assinatura e o remédio de antes ficam respondidos
    await page.evaluate(() => { window.__falt0 = window.__falt0 || ciFaltandoBloqueios; ciFaltandoBloqueios = () => []; MED_GATE_ULTIMO['auaulandia|' + ciKey()] = true; });
  };
  X.modo = async (f, id) => { await page.evaluate((a) => { window[a[0]] ? window[a[0]](a[1]) : eval(a[0])(a[1]); }, [f, id]); await X.vai(4); };
  X.toca = async (txt) => { const ok = await page.evaluate((t) => { const b = [...document.querySelectorAll('#ciPertQuad [role=checkbox]')].find((x) => x.querySelector('span').textContent === t); if (!b) return false; b.click(); return true; }, txt); assert.ok(ok, 'quadradinho ausente: ' + txt); };
  X.quads = () => page.evaluate(() => window.quads());
  X.escreve = (t) => page.evaluate((x) => { const e = document.getElementById('ciPertTexto'); e.value = x; e.dispatchEvent(new Event('input')); }, t);
  X.dia = () => page.evaluate(() => ciColetarPert().map((p) => ciPertLinha(p)));
  X.motivo = () => page.evaluate(() => { const m = document.getElementById('ciCorrigirMotivo'); if (m) m.value = 'o tutor não trouxe esses itens'; const q = document.getElementById('ciCorrigirQuem'); if (q) q.value = 'Recepção Teste'; });
  X.salva = async (resp) => { await page.evaluate((r) => { window.__perg = []; window.__al = []; window.__resp = r || []; ciSalvar(); }, resp || []); await X.vai(5); return page.evaluate(() => ({ perg: window.__perg, al: window.__al, preso: __ciSalvando, st: (document.getElementById('ci-status') || {}).textContent })); };
  X.est = (id) => page.evaluate((i) => window.__banco.ler('auaulandia/estadias/' + i), id);
  X.novas = (p) => page.evaluate((n) => { const t = window.__banco.ler('auaulandia/estadias') || {}; return Object.keys(t).filter((k) => k.indexOf('-O') === 0 && t[k].nome === n).map((k) => t[k]); }, p.n);
  PAG[nome] = X;
  return X;
}
const nomes = (l) => (l || []).map((p) => p.nome + (p.spec ? ' — ' + p.spec : ''));
const tipo = (X, t) => X.page.evaluate((x) => { setSeg('ciAlimTipo', x); ciAlimTipoChange(); ciCalcRacao(); }, t);

// ================================================================== a comida
prova('L1', 'a função única é PURA: limpa só o tipo «Ração» e o «Comida natural», nunca muda o que recebeu, e o tipo vazio fica como está', () => {
  const M = require(path.join(path.dirname(APP), 'alimentacao-hospede.js'));
  const r = RACAO(), n = NATURAL(), rt = JSON.stringify(r), nt = JSON.stringify(n), a = M.alimDoTipo(r), b = M.alimDoTipo(n);
  eq([JSON.stringify(r), JSON.stringify(n)], [rt, nt], 'mudou o que recebeu');
  assert.ok(!/137/.test(JSON.stringify(a)) && !/241/.test(JSON.stringify(b)), JSON.stringify([a, b]));
  eq([a.refs.fixas.cafe.on, a.refs.fixas.almoco, a.refs.extras[0].racao, a.qtd, a.minimo], [true, ref('45', '', 'um fio de azeite'), '15', '60', 600]);
  eq([b.refs.fixas.jantar, b.qtd, b.minimo, b.deficit, b.racaoRefeicoes, b.comida.qtd], [ref('', '120', 'cenoura'), '', 0, 0, { cafe: false, almoco: false, jantar: false }, '120']);
  eq(M.alimDoTipo(a), a, 'segunda passada muda');
  for (const x of [null, undefined, {}, alim('', ref('3', '137'), NAO, NAO), alim('Ração + natural', ref('3', '137'), NAO, NAO), { tipo: 'Ração', qtd: '50' }, { tipo: 'Comida natural', qtd: '50' }]) assert.strictEqual(M.alimDoTipo(x), x, JSON.stringify(x));
}, false);

prova('AC5a', 'check-in novo, tipo «Ração», última estadia com natural escondida: fora da tela, do total do dia, da estadia gravada e do PDF', async () => {
  const X = await pagina('comida');
  await X.abre(P.amora);
  const r = await X.page.evaluate(() => ({ refs: JSON.stringify(ciRefs) + JSON.stringify(ciRefsExtras), total: (document.getElementById('ciAlimSummary') || {}).innerText, tot: ciRefTotalDia ? JSON.stringify(ciRefTotalDia()) : '', res: ciAlimResumoFrase ? String(ciAlimResumoFrase()) : '', ficha: JSON.stringify(ciColetarFicha().ficha.alim), prob: ciAlimProblemas() }));
  assert.ok(!/137/.test(JSON.stringify(r)), 'a natural escondida apareceu: ' + JSON.stringify(r));
  assert.ok(r.prob.length >= 1, 'o café marcado e vazio tem de pedir a quantidade: ' + JSON.stringify(r.prob));   // AC18, na tela do check-in
  await X.escreve('Cama azul');
  await X.page.evaluate(() => { ciRefs.cafe.racao = '20'; });
  await X.salva();
  const e = (await X.novas(P.amora))[0];
  assert.ok(e, 'não gravou'); assert.ok(!/137/.test(JSON.stringify(e.ficha.alim)), JSON.stringify(e.ficha.alim));
  eq([e.ficha.alim.refs.fixas.almoco.extra, e.ficha.alim.refs.fixas.jantar.racao], ['um fio de azeite', '60']);
});
prova('AC5b', 'o espelho: tipo «Comida natural» com ração herdada; e o plano da ficha com valor escondido', async () => {
  const X = await pagina('comida');
  await X.abre(P.bidu);
  let r = await X.page.evaluate(() => JSON.stringify([ciRefs, (document.getElementById('ciAlimSummary') || {}).innerText, ciColetarFicha().ficha.alim]));
  assert.ok(!/241/.test(r) && /120/.test(r), r);
  await X.abre(P.juca);
  r = await X.page.evaluate(() => JSON.stringify([ciRefs, ciRefsExtras, ciColetarFicha().ficha.alim, ciPlanoDaTela()]));
  assert.ok(!/137/.test(r) && /"racao":"60"/.test(r), r);
  // «Ração + natural» mostra e grava os dois
  await X.abre(P.iris); await tipo(X, 'Ração + natural');
  r = await X.page.evaluate(() => { ciRefs.jantar = { on: true, hora: '', racao: '30', natural: '137', extra: '' }; ciRenderRefs(); return ciColetarFicha().ficha.alim; });
  eq([r.refs.fixas.jantar.racao, r.refs.fixas.jantar.natural], ['30', '137']);
});
prova('AC19', 'trocar o tipo e voltar traz o número digitado; e corrigir só a saída não diz que a comida mudou', async () => {
  const X = await pagina('comida');
  await X.abre(P.iris); await tipo(X, 'Ração + natural');
  await X.page.evaluate(() => { ciRefs.jantar = { on: true, hora: '', racao: '30', natural: '88', extra: '' }; ciRenderRefs(); });
  await tipo(X, 'Ração');
  const so = await X.page.evaluate(() => JSON.stringify([ciColetarFicha().ficha.alim, (document.getElementById('ciAlimSummary') || {}).innerText]));
  assert.ok(!/88/.test(so), 'no tipo Ração o 88 ainda conta: ' + so);
  await tipo(X, 'Ração + natural');
  eq(await X.page.evaluate(() => [ciRefs.jantar.natural, ciColetarFicha().ficha.alim.refs.fixas.jantar.natural]), ['88', '88']);
  await X.abre(P.mila); await X.modo('ciCorrigirExistente', '-M1');
  await X.page.evaluate(() => { document.getElementById('ciSaida').value = '2026-12-24'; ciCalcRacao(); });
  const d = await X.page.evaluate(() => ciDiffCorrecao(window.__ciAntes, ciColetarFicha(), ciColetarMeds()));
  assert.ok(d.some((x) => /^Saída/.test(x)) && !d.some((x) => /Alimenta/.test(x)), JSON.stringify(d));
  // e a comida que mudou de verdade continua dita, em português
  const d2 = await X.page.evaluate(() => { ciRefs.jantar.racao = '75'; return ciDiffCorrecao(window.__ciAntes, ciColetarFicha(), ciColetarMeds()).filter((x) => /Alimenta/.test(x)); });
  assert.ok(d2.length === 1 && /Jantar/.test(d2[0]) && /60/.test(d2[0]) && /75/.test(d2[0]) && !/[{}]/.test(d2[0]), JSON.stringify(d2));
});

// cada leitor da estadia gravada (lista b1 da story), em texto
const LEITORES = (n) => {
  const h = hospedes.find((x) => x.nome === n) || { nome: n, tutor: (PELUDINHOS.find((x) => x.n === n) || {}).tutor };
  const k = medAgendaKey(h), id = Object.keys(EST_TODAS).filter((i) => EST_TODAS[i].nome === n && EST_TODAS[i].status === 'ativa')[0], e = EST_TODAS[id];
  const o = {}, tira = (x) => { const d = document.createElement('div'); d.innerHTML = String(x || ''); return d.textContent; };
  o.plantaoCard = tira(alimMarcaDoCard(h));
  ['cafe', 'almoco', 'jantar'].forEach((t) => { o['plantao_' + t] = tira(plRefCaixaFicha(h, t)); o['destaque_' + t] = tira(fichaDestaqueRefeicao(h, t)); });
  const op = { EST_TODAS, mcrEstadiaDoHosp, medAgendaKey, zHojeISO };
  o.almocoCard = JSON.stringify(almDadosHospede29({ hospede: h, refKey: k, estadiaId: id }, { n, tutor: h.tutor }));
  const caf = cafeParticipantesAtivos();
  o.cafe = JSON.stringify(caf.participantes.concat(caf.conferencias).filter((c) => JSON.stringify(c).indexOf(n) >= 0).map((c) => [c.estado || '', c.porcao || ZeluzCafeOperacional.porcao(c)]));
  o.falta = JSON.stringify(faltasDaEstadia(JSON.parse(JSON.stringify(e))));
  cfEstadia = JSON.parse(JSON.stringify(e)); cfEstadiaId = id; cfConf = { pertences: {}, medicacaoEtiqueta: {}, medicacao: {}, racao: {}, comida: {}, fotos: [1] };
  renderCfFichaCompleta(); o.conferencia = document.getElementById('cfFichaCompleta').textContent; o.confItens = JSON.stringify([cfListaItens(), cfPendencias(), cfMinimoRacao(), cfComidaNec()]);
  const z0 = zPdfDocBlob; let sec = null; zPdfDocBlob = (x) => { sec = x.secoes; return null; };
  try { ciFichaPdfBlob({ hosp: h, d: { ficha: e.ficha, entrada: e.entrada, saida: e.saida, pertences: [] }, meds: [] }); } finally { zPdfDocBlob = z0; }
  o.pdf = JSON.stringify(sec);
  o.fichaPlano = tira(fichaPlanoAlimHospTexto(e.ficha.alim));
  o.mudar = mcrDiffComida(mcrComidaDe({ ficha: { alim: {} } }), mcrComidaDe(e)).join(' | ');
  return o;
};
prova('AC6', 'a estadia JÁ gravada com valor escondido aparece certa em cada leitor (Plantão, ficha, PDF, café, almoço, jantar, falta, Conferência, «Mudar comida»), sem gravar nada', async () => {
  const X = await pagina('leitores');
  const antes = await X.page.evaluate(() => JSON.stringify(window.__banco.ler('auaulandia/estadias')));
  const c = await X.page.evaluate(LEITORES, P.cacau.n), g = await X.page.evaluate(LEITORES, P.gil.n), k = await X.page.evaluate(LEITORES, P.kika.n), h = await X.page.evaluate(LEITORES, P.hugo.n);
  const ruinsC = Object.keys(c).filter((x) => /137|2466/.test(c[x])), ruinsG = Object.keys(g).filter((x) => /241/.test(g[x]));
  eq([ruinsC, ruinsG], [[], []], 'leitores com o número escondido: ' + JSON.stringify([ruinsC.map((x) => [x, c[x]]), ruinsG.map((x) => [x, g[x]])]).slice(0, 1500));
  assert.ok(/60/.test(c.plantaoCard) && /60/.test(c.plantao_jantar) && /azeite/.test(c.plantao_almoco) && /60/.test(c.pdf) && /45/.test(c.almocoCard), JSON.stringify(c));
  assert.ok(/120/.test(g.plantaoCard) && /cenoura/.test(g.plantao_jantar) && /110/.test(g.almocoCard), JSON.stringify(g));
  assert.ok(!/Comida natural|comida natural/.test(c.confItens) && !/Conferir a ração/.test(g.confItens) && !/raç|racao/i.test(g.falta), JSON.stringify([c.confItens, g.confItens, g.falta]));
  // «Ração + natural» mostra os dois; o tipo vazio (estadia antiga) fica como está
  for (const x of [k, h]) assert.ok(/30/.test(x.plantao_jantar) && /137/.test(x.plantao_jantar) && /137/.test(x.pdf), JSON.stringify(x));
  eq(await X.page.evaluate(() => JSON.stringify(window.__banco.ler('auaulandia/estadias'))), antes, 'o banco mudou só de olhar');
});
prova('AC18', 'a refeição marcada que só tinha o valor escondido diz «quantidade a confirmar» (nunca «não come» nem some)', async () => {
  const X = await pagina('leitores');
  const c = await X.page.evaluate(LEITORES, P.cacau.n), g = await X.page.evaluate(LEITORES, P.gil.n);
  for (const x of [c, g]) {
    for (const t of ['plantao_cafe', 'destaque_cafe', 'pdf', 'conferencia', 'fichaPlano']) assert.ok(/quantidade a confirmar/i.test(x[t]), t + ': ' + x[t]);
    assert.ok(/conferir-quantidade/.test(x.cafe), 'café: ' + x.cafe);
  }
  // almoço e jantar marcados e vazios, no Plantão, no almoço e na lista do jantar
  await X.page.evaluate(() => { ['almoco', 'jantar'].forEach((t) => { EST_TODAS['-C1'].ficha.alim.refs.fixas[t] = { on: true, hora: '', racao: '', natural: '137', extra: '' }; }); const k = medAgendaKey({ nome: 'Cacau Teste', tutor: 'Tutor cacau Teste' }); if (CF_ESTADIAS[k]) CF_ESTADIAS[k].e = EST_TODAS['-C1']; });
  const v = await X.page.evaluate(LEITORES, P.cacau.n);
  for (const t of ['plantaoCard', 'plantao_almoco', 'plantao_jantar', 'almocoCard']) assert.ok(/quantidade a confirmar|Confirme a refeição e a quantidade/i.test(v[t]) && !/137|não come/.test(v[t]), t + ': ' + v[t]);
});
prova('AC5c', '«Mudar comida e remédio» no tipo «Ração»: grava sem a natural escondida e recalcula o mínimo; trocar o tipo e voltar na tela não perde o digitado', async () => {
  const X = await pagina('mudar');
  await X.page.evaluate(() => { mcrAbrirEstadia('-C1', 'plantao', {}); }); await X.vai(3);
  const tela = () => X.page.evaluate(() => (document.getElementById('mcrTela') || {}).innerText || '');
  const toca = async (s) => { const ok = await X.page.evaluate((x) => { const b = [...document.querySelectorAll('#mcrTela button')].find((y) => y.textContent.trim().startsWith(x)); if (b) b.click(); return !!b; }, s); assert.ok(ok, 'botão ausente: ' + s); await X.vai(1); };
  assert.ok(!/137/.test(await tela()), 'a tela mostra a natural escondida');
  await toca('Mudar o que ele come');
  await toca('Ração + natural');
  await X.page.evaluate(() => { mcrSetRef('jantar', 'natural', '88'); }); await toca('Ração');
  await toca('Ração + natural'); eq(await X.page.evaluate(() => MCR.comida.refs.fixas.jantar.natural), '88'); await toca('Ração');
  await X.page.evaluate(() => { mcrSetRef('cafe', 'racao', '20'); mcrSetRef('jantar', 'racao', '65'); MCR.motivo = 'o tutor mudou a ração do jantar'; MCR.quem = 'Recepção Teste'; mcrRender(); });
  await toca('Conferir e salvar'); assert.ok(!/88|137/.test(await tela()), await tela());
  await toca('Salvar'); await X.vai(4);
  const a = (await X.est('-C1')).ficha.alim;
  assert.ok(!/"natural":"(88|137)"/.test(JSON.stringify(a)) && a.refs.fixas.jantar.racao === '65' && !a.comida, JSON.stringify(a));
});

// ================================================================== os pertences
prova('AC11a', 'check-in novo: a lista do dia começa vazia, com um quadradinho desmarcado por item da última vez, sem repetir; vírgula e parênteses não partem o item', async () => {
  const X = await pagina('pertences');
  await X.abre(P.amora);
  eq(await X.dia(), []); eq(await X.page.evaluate(() => v('ciPertTexto')), '');
  eq(await X.quads(), ['[ ] Comida — Ração Royal, 2 kg', '[ ] Cama — azul', '[ ] Guia, coleira e peitoral — vermelhos', '[ ] Escova de dente']);
  assert.ok(/Da última vez ele trouxe\. Toque só no que veio hoje:/.test(await X.page.evaluate(() => document.getElementById('ciPertQuad').innerText)));
  assert.ok(/Acrescentar outros/.test(await X.page.evaluate(() => document.getElementById('ciCardPert').innerText)));
  // a estadia antiga em mapa também vira quadradinho; sem estadia (ou só a excluída), a faixa não aparece
  await X.abre(P.bidu); eq((await X.quads()).length, 2); eq(await X.dia(), []);
  for (const p of [P.iris, P.pipo]) { await X.abre(p); eq(await X.quads(), []); eq(await X.dia(), []); eq(await X.page.evaluate(() => document.getElementById('ciPertQuad').innerText), ''); }
});
prova('AC11b', 'tocar marca, tocar de novo tira, escrever o mesmo à mão conta uma vez; grava só o que foi tocado ou escrito, com identificação nova e sem conferência', async () => {
  const X = await pagina('pertences');
  await X.abre(P.amora);
  await X.toca('Cama — azul'); await X.toca('Guia, coleira e peitoral — vermelhos'); await X.toca('Cama — azul');
  eq(await X.dia(), ['Guia, coleira e peitoral — vermelhos']);
  await X.toca('Cama — azul');
  await X.escreve('cama (azul)\nPote de água\npote de comida');
  eq(await X.dia(), ['Cama — azul', 'Guia, coleira e peitoral — vermelhos', 'Pote de água', 'Pote de comida']);
  // o texto e os quadradinhos não se atropelam
  await X.escreve('Pote de água'); eq((await X.quads()).filter((q) => q[1] === 'x').length, 2);
  const r = await X.salva(); eq(r.perg.filter((q) => /pertence/i.test(q.t)), []);
  const e = (await X.novas(P.amora))[0];
  eq(nomes(e.pertences), ['Cama — azul', 'Guia, coleira e peitoral — vermelhos', 'Pote de água']);
  const u = e.pertences.map((p) => p.uid); assert.ok(u.every((x) => x && !/^a\d$/.test(x)) && new Set(u).size === 3, JSON.stringify(u));
  assert.ok(e.pertences.every((p) => p.etiquetado === false && !('q' in p)) && !e.conferencia, JSON.stringify(e.pertences));
});
prova('AC12c', 'check-in novo sem nada: «Ele veio sem nenhum pertence?» uma vez só; «não» não grava, registra e não prende o botão; «sim» grava', async () => {
  const X = await pagina('pertences');
  await X.abre(P.bidu);
  let r = await X.salva(['Não, vou marcar']);
  eq(r.perg.map((q) => q.t), ['Ele veio sem nenhum pertence?']); eq([(await X.novas(P.bidu)).length, r.preso], [0, false]);
  assert.ok((await X.page.evaluate(() => window.__aud)).some((a) => a[0] === 'checkin-bloqueado' && /pertence/.test(a[1])));
  r = await X.salva(['Sim, veio sem nada']);
  eq(r.perg.map((q) => q.t), ['Ele veio sem nenhum pertence?']); eq((await X.novas(P.bidu)).length, 1); eq(nomes((await X.novas(P.bidu))[0].pertences), []);
});
prova('AC11d', 'a resposta atrasada da última estadia não mexe na tela de outro FILHOt nem no Corrigir ligado', async () => {
  const X = await pagina('pertences');
  const r = await X.page.evaluate(() => { ciEscolher(PELUDINHOS.findIndex((x) => x.n === 'Amora Teste')); ciEscolher(PELUDINHOS.findIndex((x) => x.n === 'Iris Teste')); return true; }); assert.ok(r);
  await X.vai(4); eq([await X.quads(), await X.dia()], [[], []]);
  await X.abre(P.duda); await X.modo('ciCorrigirExistente', '-D1');
  await X.page.evaluate(() => ciPreencherUltimaEstadia()); await X.vai(3);
  eq([await X.quads(), await X.dia()], [[], []], 'item do passado voltou no Corrigir');
});
prova('AC12a', 'Corrigir: só os itens DESTE check-in, marcados; desmarcar tira ao salvar; os outros conservam o uid e a conferência; o escrito parecido não herda', async () => {
  const X = await pagina('pertences');
  await X.abre(P.cacau); await X.modo('ciCorrigirExistente', '-C1');
  eq(await X.quads(), ['[x] Cama — rosa', '[x] Pote', '[x] Pasta dental']); eq(await X.page.evaluate(() => v('ciPertTexto')), '');
  await X.toca('Pasta dental'); await X.escreve('Pote de vidro'); await X.motivo();
  const r = await X.salva(); eq(r.perg.map((q) => q.t).filter((t) => /pertence|Tirar/.test(t)), []);
  const e = await X.est('-C1');
  eq(nomes(e.pertences), ['Cama — rosa', 'Pote', 'Pote de vidro']); eq(e.pertences.slice(0, 2).map((p) => p.uid), ['c1', 'c2']);
  assert.ok(!/^c\d$/.test(e.pertences[2].uid), 'o parecido herdou a identificação'); eq(Object.keys(e.conferencia.pertences), ['c1', 'c2', 'c3']);
  const c = e.correcoes[e.correcoes.length - 1]; assert.ok(c.mudou.some((m) => /saiu «Pasta dental»/.test(m)) && c.quem === 'Recepção Teste', JSON.stringify(c.mudou));
  eq(nomes(c.antes.pertences), ['Cama — rosa', 'Pote', 'Pasta dental']);
  // só tirar não é «chegou material novo»: a Conferência continua feita
  await X.abre(P.nino); await X.modo('ciCorrigirExistente', '-N1'); await X.toca('Pote'); await X.motivo(); await X.salva();
  const n = await X.est('-N1'); eq([nomes(n.pertences), !!(n.conferencia || {}).reaberta_em], [['Cama — rosa'], false]);
});
prova('AC12b', 'Corrigir: a estadia sem pertences abre vazia; a antiga em mapa e a sem identificação são corrigidas; dois iguais são dois', async () => {
  const X = await pagina('pertences');
  await X.abre(P.duda); await X.modo('ciCorrigirExistente', '-D1'); eq([await X.quads(), await X.dia()], [[], []]);
  await X.abre(P.eva); await X.modo('ciCorrigirExistente', '-E1'); eq((await X.quads()).map((q) => q.slice(0, 3)), ['[x]', '[x]']);
  await X.page.evaluate(() => [...document.querySelectorAll('#ciPertQuad button')].find((b) => /azul/.test(b.textContent)).click()); await X.motivo(); await X.salva();
  eq((await X.est('-E1')).pertences.map((p) => [p.k, p.spec]), [['cama', 'rosa']]);
  await X.abre(P.fofo); await X.modo('ciCorrigirExistente', '-F1'); eq(await X.quads(), ['[x] Brinquedo', '[x] Brinquedo', '[x] Cama']);
  await X.toca('Brinquedo'); await X.motivo(); await X.salva();
  const f = await X.est('-F1'); eq(nomes(f.pertences), ['Brinquedo', 'Cama']); eq(f.pertences.map((p) => p.uid || ''), ['', 'f3']);
});
prova('AC13a', 'Acrescentar: desmarcar pergunta uma vez; «Manter» conserva tudo; «Sim, tirar» tira, com quem, quando, o item e o motivo; o remédio não é tocado', async () => {
  const X = await pagina('acrescentar');
  await X.abre(P.lola); await X.modo('ciAcrescentarNoExistente', '-L1');
  eq(await X.quads(), ['[x] Cama — rosa', '[x] Pote']);
  const cartao = await X.page.evaluate(() => document.getElementById('ciJaHospedado').innerText);
  assert.ok(/Tirar este item/.test(cartao) && /Remédio: Remédio Teste/.test(cartao) && !/nada que já está no check-in sai por aqui/.test(cartao) && !/Pertence: /.test(cartao), cartao);
  await X.toca('Pote');
  let r = await X.salva(['Manter']);
  eq(r.perg.map((q) => q.l[0]), ['Sai do check-in: Pote. Não veio?']); eq(r.perg[0].b, ['Sim, tirar', 'Manter']);
  let e = await X.est('-L1'); eq([nomes(e.pertences), e.pertences.map((p) => p.uid), e.correcoes || null], [['Cama — rosa', 'Pote'], ['l1', 'l2'], null]);
  assert.ok(e.conferencia.concluida && e.conferencia.pertences.l2, 'a conferência mudou');
  await X.abre(P.lola); await X.modo('ciAcrescentarNoExistente', '-L1'); await X.toca('Pote'); await X.escreve('Toalha azul');
  r = await X.salva(['Sim, tirar']);
  eq([r.perg.length, r.preso], [1, false]); assert.ok(r.al.some((a) => /Saiu do check-in: Pote/.test(a.join(' '))), JSON.stringify(r.al));
  assert.ok(!r.al.concat([r.perg]).some((a) => /NADA FOI REMOVIDO/.test(JSON.stringify(a))));
  e = await X.est('-L1'); eq(nomes(e.pertences), ['Cama — rosa', 'Toalha azul']); eq([e.pertences[0].uid, e.medicacao.map((m) => m.nome)], ['l1', ['Remédio Teste']]);
  const c = e.correcoes[0]; eq([c.motivo, c.mudou, !!c.quem, !!c.quando], ['O item anotado não veio hoje', ['Pertences: saiu «Pote»'], true, true]);
  assert.ok((await X.page.evaluate(() => window.__banco.ler('auaulandia/medicacao-agenda'))) !== null);
});
prova('AC21', 'janela «JÁ ESTÁ HOSPEDADO»: Acrescentar só soma, sem falar de item que a tela não mostrou; Substituir diz «Saem do check-in», com a saída de manter', async () => {
  const X = await pagina('acrescentar');
  await X.abre(P.nino); await X.escreve('cama rosa\nToalha');
  let r = await X.salva(['ACRESCENTAR']);
  let e = await X.est('-N1'); eq(nomes(e.pertences), ['Cama — rosa', 'Pote', 'Toalha']); eq(e.pertences.slice(0, 2).map((p) => p.uid), ['n1', 'n2']);
  assert.ok(!/NADA FOI REMOVIDO|continuam no check-in|Tirar do check-in/i.test(JSON.stringify([r.al, r.perg])), JSON.stringify(r));
  const substitui = async (oQue) => {
    await X.abre(P.nino); await X.escreve('cama rosa\nManta nova'); await X.salva(['SUBSTITUIR']);
    const t = await X.page.evaluate(() => document.getElementById('zAlertaoBox').innerText); assert.ok(/Saem do check-in: Pote; Toalha/.test(t), t);
    await X.page.evaluate((q) => { document.getElementById('zCampoTexto').value = 'o check-in de ontem estava errado'; const s = document.getElementById('zCampoTextoSel'); if (q) s.value = q; document.getElementById('zCampoOk').click(); }, oQue); await X.vai(5);
    return X.est('-N1');
  };
  e = await substitui('manter'); eq(nomes(e.pertences).slice().sort(), ['Cama rosa', 'Manta nova', 'Pote', 'Toalha']); eq(e.pertences.filter((p) => p.nome === 'Pote')[0].uid, 'n2');
  e = await substitui(''); eq(nomes(e.pertences), ['Cama rosa', 'Manta nova']); eq(e.pertences[0].uid, 'n1', 'o item que já estava perde a conferência');
  assert.ok(e.correcoes.slice(-1)[0].mudou.some((m) => /saiu «Pote»/.test(m)), JSON.stringify(e.correcoes.slice(-1)[0].mudou));
});
prova('AC14', 'os quadradinhos a 375 px e a 1280 px: 44 px de altura, sem rolagem para o lado, também com nome muito comprido', async () => {
  for (const [nome, op] of [['foto375', {}], ['foto1280', { viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 }]]) {
    const X = await pagina(nome, op);
    await X.page.evaluate(() => { DB.ref('auaulandia/estadias/-A1/pertences/7').set({ uid: 'a8', k: 'outro', nome: 'Caixa de transporte grande com a manta de casa e o brinquedo que não pode lavar', spec: 'PalavraMuitoCompridaSemEspaçoParaVerSeQuebraALinha' }); });
    await X.page.evaluate(() => { try { document.querySelectorAll('#zAlertaoBox').forEach((x) => x.remove()); } catch (e) { /* nada a fechar */ } const a = document.querySelector('[data-v="checkin"]'); if (a) a.click(); });
    await X.abre(P.amora); await X.toca('Cama — azul'); await X.escreve('Toalha azul');
    const m = await X.page.evaluate(() => { const c = document.getElementById('ciCardPert'); c.scrollIntoView({ block: 'start' });
      return { b: [...c.querySelectorAll('[role=checkbox]')].map((x) => { const r = x.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), r.right <= innerWidth && r.left >= 0]; }), lado: document.documentElement.scrollWidth <= innerWidth, card: c.scrollWidth <= c.clientWidth + 1 }; });
    if (process.env.FOTOS212) {
      await X.page.addStyleTag({ content: '.mobtop,.head{position:static !important}' });   // o cabeçalho preso não cobre a foto
      await (await X.page.$('#ciCardPert')).screenshot({ path: path.join(process.env.FOTOS212, 'pertences-' + nome + '.png') });
      await X.abre(P.lola); await X.modo('ciAcrescentarNoExistente', '-L1'); await X.toca('Pote');
      await (await X.page.$('#ciCardPert')).screenshot({ path: path.join(process.env.FOTOS212, 'acrescentar-' + nome + '.png') });
      await (await X.page.$('#ciJaHospedado')).screenshot({ path: path.join(process.env.FOTOS212, 'cartao-' + nome + '.png') });
    }
    assert.ok(m.b.length === 5 && m.b.every((x) => x[0] >= 44 && x[1] >= 44 && x[2]) && m.lado && m.card, JSON.stringify(m));
  }
});

// ================================================================== rodar
(async () => {
  let ok = 0, falhou = 0, pulou = 0; const ruins = [];
  const vez = fila.filter((p) => !FILTRO.length || FILTRO.some((f) => p.id.indexOf(f) === 0));
  if (chromium && vez.some((p) => p.tela)) NAV = await chromium.launch();
  for (const p of vez) {
    if (p.tela && !NAV) { pulou += 1; console.log('  - ' + p.id + ' PULADO (sem Playwright)'); continue; }
    try { await p.fn(); ok += 1; console.log('  ✓ ' + p.id + ' ' + p.nome); } catch (e) { falhou += 1; ruins.push(p.id); console.log('  ✗ ' + p.id + ' ' + p.nome + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 14).join('\n      ').slice(0, 1800)); }
  }
  for (const k of Object.keys(PAG)) { if (PAG[k].erros.length) console.log('  (erros da página ' + k + ': ' + PAG[k].erros.slice(0, 3).join(' | ') + ')'); await PAG[k].ctx.close(); }
  if (NAV) await NAV.close();
  console.log('\ncheckin-comida-pertences212: ' + ok + ' passaram, ' + falhou + ' falharam' + (pulou ? (', ' + pulou + ' puladas') : '') + (ruins.length ? (' — ' + ruins.join(', ')) : ''));
  process.exit(falhou ? 1 : 0);
})();

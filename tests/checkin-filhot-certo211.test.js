'use strict';

// Story 6.131 (parte A) — o check-in salva no FILHOt certo, só com o que veio hoje.
// Adriana, 29/12/2026: a recepção não conseguia salvar o check-in (o ✎ Corrigir de um FILHOt ficava ligado na tela do outro) e o
// que era do passado voltava marcado. Aqui: os modos da tela, o Salvar que pergunta e resolve ali, os recados, a resposta do banco
// que chega atrasada e o check-in novo que nasce sem o passado marcado. (A comida escondida e os pertences têm a prova deles, a 212; as
// provas J- são as da junção das duas partes: a tela de um FILHOt só, os quadradinhos e as perguntas do Salvar.)
//
// Roda o index.html REAL no Chromium a 375 × 667, com a rede bloqueada, o banco de mentira da 6.94 (criarBancoFalso) e a casa da
// 6.128 (montarCasa). Só dados inventados («Teste»). Os cartazes são os de verdade: a prova toca nos botões deles.
//
//   TZ=America/Sao_Paulo node tests/checkin-filhot-certo211.test.js      (e com TZ=UTC: o aparelho também fica em UTC)
//   PROVAS=AC1,AC2 node tests/checkin-filhot-certo211.test.js            (só as provas cujo id começa assim)
//   APP211=/outro/index.html node tests/…                                (a mesma prova em outra cópia — o master, por exemplo)

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const APP = process.env.APP211 || path.join(__dirname, '..', 'auaulandia', 'index.html');
const html = fs.readFileSync(APP, 'utf8');
const T94 = fs.readFileSync(path.join(__dirname, 'zelozinha-tela94.test.js'), 'utf8');
const iBanco = T94.indexOf('function criarBancoFalso(');
const BANCO_SRC = T94.slice(iBanco, T94.indexOf('\nconst BANCO_SRC', iBanco));
const T209 = fs.readFileSync(path.join(__dirname, 'remedio-da-estadia209.test.js'), 'utf8');
const iCasa = T209.indexOf('function montarCasa(S) {');
const MONTAR = T209.slice(iCasa, T209.indexOf('\n}\n', iCasa) + 2);
const FUSO = process.env.TZ === 'UTC' ? 'UTC' : 'America/Sao_Paulo';
const FILTRO = String(process.env.PROVAS || '').split(',').map((s) => s.trim()).filter(Boolean);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (e2) { chromium = null; } }

const fila = [];
const prova = (id, nome, fn) => fila.push({ id, nome, fn });
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const ms = (iso) => new Date(iso + '-03:00').getTime();
const DIA = '2026-12-20', AMANHA = '2026-12-21';

// ================================================================== a casa de teste (hoje = 20/12/2026)
const K = (p) => (p.n + '__' + p.tutor).toLowerCase();
const P = {
  amora: { n: 'Amora Teste', tutor: 'Ana Teste', raca: 'Spitz Alemão' },     // já veio (estadia finalizada, com banho, datas e recados)
  bidu: { n: 'Bidu Teste', tutor: 'Beto Teste', raca: 'SRD' },               // nunca veio
  cacau: { n: 'Cacau Teste', tutor: 'Cida Teste', raca: 'SRD' },             // hospedado, com recados, sem ração e dois remédios
  duda: { n: 'Duda Teste', tutor: 'Davi Teste', raca: 'SRD' },               // hospedada, sem remédio
  eva: { n: 'Eva Filhota Teste', tutor: 'Enzo Teste', raca: 'SRD' },         // a última vez foi pernoite
  flor: { n: 'Flor Teste', tutor: 'Fabi Teste', raca: 'SRD' },               // a última estadia foi excluída
  gigi: { n: 'Gigi Teste', tutor: 'Gabi Teste', raca: 'SRD' },               // hospedada, com a refKey antiga
  hugo: { n: 'Hugo Teste', tutor: 'Helena Teste', raca: 'SRD' },             // hospedado, sem refKey
  luna1: { n: 'Luna Teste', tutor: 'Lia Teste', raca: 'SRD' },               // xarás: a Luna da Lia está hospedada
  luna2: { n: 'Luna Teste', tutor: 'Rui Teste', raca: 'SRD' },
  nina: { n: 'Nina Teste', tutor: 'Noel Teste', raca: 'SRD' },               // tomava um remédio na estadia que acabou
};
const refeicoes = (r) => ({ fixas: { cafe: { on: true, hora: '08:00', racao: r, natural: '', extra: '' }, almoco: { on: false, hora: '', racao: '', natural: '', extra: '' }, jantar: { on: true, hora: '18:00', racao: r, natural: '', extra: '' } } });
const alim = (r, x) => Object.assign({ tipo: 'Ração', marca: 'Marca Teste', unidade: 'gramas', refs: refeicoes(r), refeicoes: '2', qtd: r, trazida: '', obs: '', dias: 5, minimo: 600,
  entrada: { cafe: false, almoco: false, jantar: true }, saida: { cafe: true, almoco: false, jantar: false } }, x || {});
const med = (nome, h) => ({ nome, q: '1', u: 'comprimido', horarios: [h], tipo: 'medicamento', continuo: true, dataInicio: '2026-12-01' });
const est = (p, o) => Object.assign({ nome: p.n, tutor: p.tutor, raca: p.raca, refKey: K(p), status: 'ativa', origem: 'checkin', tipo: 'hospedagem', assinatura: 'data:image/png;base64,x',
  assinado_por: p.tutor, _ts: ms('2026-12-18T09:00:00') }, o);
const CONF = { estado: 'confirmado', quem: 'Recepção Antiga Teste', ts: 111 };
const MOTIVO = 'a tutora ligou e mudou';
function casa() {
  const S = { papel: 'consultora', peludinhos: Object.values(P), planilha: ['Cacau Teste (Cida)'], banco: {}, estadias: {
    '-A1': est(P.amora, { status: 'finalizada', entrada: '2026-11-10', saida: '2026-11-14',
      ficha: { medEmUso: 'Não', obsGeral: 'Recado da vez passada', alim: alim('70', { trazida: '800', obs: 'Comida da vez passada' }), banho: 'Sim', spa: { banho: 'Sim', tipo: 'Banho Teste', horario: '10:00', aConfirmar: false } },
      pertences: [{ uid: 'p1', k: 'cama', nome: 'Cama', spec: 'azul' }] }),
    '-C1': est(P.cacau, { entrada: '2026-12-18', saida: '2026-12-23',
      ficha: { medEmUso: 'Sim', obsGeral: 'Tutora pediu para ver se manca à noite', medObs: 'Dar o comprimido no patê', coleira: { tem: 'Sim', qual: 'Coleira Teste' },
        alim: alim('60', { trazida: '900', obs: 'Servir com água morna', confirmacao: CONF }), banho: 'Sim', spa: { banho: 'Sim', tipo: 'Hidratação Teste', horario: '14:30', aConfirmar: false } },
      alimentacao: { sem_racao: true, comida_umida: true, quem: 'Recepção Antiga Teste', ts: 1 },
      pertences: [{ uid: 'c1', k: 'comida', nome: 'Comida', spec: 'saco' }, { uid: 'c2', k: 'cama', nome: 'Cama', spec: 'rosa' }],
      medicacao: [{ nome: 'Remédio Um Teste', q: '1', u: 'comprimido', horarios: ['08:00'], agendaId: 'm1', continuo: true, dataInicio: '2026-12-01', tipo: 'medicamento', origem: 'tutor' }] }),
    '-D1': est(P.duda, { entrada: '2026-12-19', saida: '2026-12-22', ficha: { medEmUso: 'Não', obsGeral: 'Recado da Duda', alim: alim('50') }, pertences: [] }),
    '-E1': est(P.eva, { status: 'finalizada', tipo: 'pernoite', pernoite: true, noites: 1, entrada: '2026-11-03', saida: '2026-11-04', ficha: { medEmUso: 'Não', alim: alim('55') }, pertences: [] }),
    '-F1': est(P.flor, { status: 'cancelada', exclusao: { x1: { ts: 5, quem: 'Gestão Teste' } }, entrada: '2026-12-10', saida: '2026-12-26', ficha: { medEmUso: 'Não', obsGeral: 'Recado excluído', alim: alim('99'), spa: { banho: 'Sim' } }, pertences: [{ uid: 'f1', k: 'cama', nome: 'Cama', spec: 'excluída' }] }),
    '-G1': est(P.gigi, { refKey: 'gigi teste__nome antigo', entrada: '2026-12-19', saida: '2026-12-22', ficha: { medEmUso: 'Não', alim: alim('40') }, pertences: [] }),
    '-H1': est(P.hugo, { refKey: '', entrada: '2026-12-19', saida: '2026-12-22', ficha: { medEmUso: 'Não', alim: alim('45') }, pertences: [] }),
    '-L1': est(P.luna1, { entrada: '2026-12-19', saida: '2026-12-22', ficha: { medEmUso: 'Não', alim: alim('30') }, pertences: [] }),
    '-N1': est(P.nina, { status: 'finalizada', entrada: '2026-11-10', saida: '2026-11-14', ficha: { medEmUso: 'Sim', alim: alim('35') }, pertences: [], medicacao: [{ nome: 'Remédio Antigo Teste', agendaId: 'n1' }] }),
  } };
  S.banco['auaulandia/medicacao-agenda/' + K(P.cacau)] = { itens: { m1: med('Remédio Um Teste', '08:00') }, estadiaId: '-C1', _ts: 5 };
  S.banco['auaulandia/medicacao-agenda/' + K(P.nina)] = { itens: { n1: med('Remédio Antigo Teste', '09:00') }, estadiaId: '-N1', _ts: 5 };
  return S;
}

// ================================================================== abrir o app e mexer nele
let NAVEGADOR = null, ABERTAS = [];
async function abrir(S) {
  const ctx = await NAVEGADOR.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, timezoneId: FUSO });
  ABERTAS.push(ctx);
  const page = await ctx.newPage();
  page.erros = [];
  page.on('pageerror', (e) => page.erros.push(String((e && e.message) || e).slice(0, 200)));
  await page.route(/^https?:/, (r) => r.abort());
  await page.addInitScript(BANCO_SRC + '\nwindow.criarBancoFalso=criarBancoFalso;');
  await page.clock.install({ time: new Date(DIA + 'T12:30:00-03:00') });
  await page.goto('file://' + APP);
  await page.waitForFunction(() => document.readyState === 'complete' && typeof aplicarLogin === 'function' && typeof PELUDINHOS !== 'undefined', null, { timeout: 40000 });
  await page.evaluate('(' + MONTAR + ')(' + JSON.stringify(S || casa()) + ')');
  await page.evaluate(() => {
    ciBaixarBlob = () => true; tgAvisar = (x) => { (window.__tg = window.__tg || []).push(x); return Promise.resolve({ ok: true, msgId: 1 }); };
    window.__pdf = []; window.__pp = []; const pdf0 = ciFichaPdfBlob; ciFichaPdfBlob = (F) => { window.__pp.push(((F.d || {}).pertences || []).map((p) => p.nome)); window.__pdf.push(JSON.parse(JSON.stringify({ nome: (F.hosp || {}).nome, entrada: (F.d || {}).entrada, saida: (F.d || {}).saida, obs: ((F.d || {}).ficha || {}).obsGeral }))); return pdf0(F); };
    window.__aud = []; const a0 = audit; audit = function (a, d, m) { window.__aud.push([a, String(d || ''), (m && m.pet) || '']); return a0.apply(this, arguments); };
    window.alert = (t) => { (window.__alertas = window.__alertas || []).push(String(t)); };
    // o banco que responde quando a prova manda: segurar(/caminho/) prende as leituras seguintes; soltar() entrega (com o valor lido na hora)
    window.__presas = []; window.__segura = null;
    window.segurar = (re) => { window.__segura = new RegExp(re); };
    window.pararDeSegurar = () => { window.__segura = null; };
    window.soltar = () => { window.__segura = null; const L = window.__presas; window.__presas = []; L.forEach((f) => f()); return L.length; };
    const passa = (p, pr) => (window.__segura && window.__segura.test(String(p))) ? new Promise((res, rej) => window.__presas.push(() => pr.then(res, rej))) : pr;
    const base = DB.ref;
    const amarra = (o, p) => { ['once', 'set', 'update', 'transaction'].forEach((n) => { const f = o[n]; if (typeof f !== 'function') return; o[n] = function () { return passa(p + '#' + n, f.apply(o, arguments)); }; });
      ['orderByChild', 'orderByKey', 'limitToLast', 'equalTo'].forEach((n) => { const f = o[n]; if (typeof f !== 'function' || o['__' + n]) return; o['__' + n] = 1; o[n] = function () { const c = f.apply(o, arguments); return c === o ? o : amarra(c, p + '?'); }; }); return o; };
    DB.ref = function (p) { const r = amarra(base(p), String(p)), push0 = r.push; r.push = function (v) { if (v !== undefined) return push0(v); const k = push0().key, f = amarra(base(p + '/' + k), p + '/' + k); f.key = k; return f; }; return r; };
    const um0 = zMapaUma; zMapaUma = function (p) { return passa('mapa:' + p, um0(p)); };
    window.val = (id) => ((document.getElementById(id) || {}).value || '');
    window.cartaz = () => { const b = document.getElementById('zAlertaoBox'); return b ? b.innerText.replace(/\s+/g, ' ').trim() : ''; };
    window.idxDe = (n, t) => PELUDINHOS.findIndex((x) => x.n === n && x.tutor === t);
    // a ficha como fica no app: a cópia do aparelho e o cadastro (no app, é o ouvinte de `daycare/cadastro` que o atualiza; 6.130, F16)
    window.naFicha = (p, x) => { const r = setPelExtra(p, x); pelAplicarNoCache(pelKey(p), x); return r; };
  });
  await vai(page, 2);
  return page;
}
async function vai(page, n) { for (let i = 0; i < (n || 3); i += 1) { await page.clock.fastForward(500); await esperar(25); } }
const av = (page, fn, arg) => page.evaluate(fn, arg);
const ler = (page, p) => av(page, (x) => window.__banco.ler(x), p);
const estadia = (page, id) => ler(page, 'auaulandia/estadias/' + id);
const doNome = (page, p) => av(page, (x) => { const t = window.__banco.ler('auaulandia/estadias') || {}; return Object.keys(t).filter((k) => t[k].nome === x.n && t[k].tutor === x.tutor).map((k) => Object.assign({ id: k }, t[k])); }, p);
const cartaz = (page) => av(page, () => window.cartaz());
const auditoria = (page, a) => av(page, (x) => window.__aud.filter((l) => l[0] === x).map((l) => l[1]), a);
const abreFilhot = async (page, p, n) => { await av(page, (x) => ciEscolher(idxDe(x.n, x.tutor)), p); await vai(page, n === undefined ? 4 : n); };
// toca no botão do cartaz que está na tela (o texto começa assim)
async function toca(page, texto, n) {
  const ok = await av(page, (t) => { const b = Array.from(document.querySelectorAll('#zAlertaoBox button')).find((x) => x.textContent.trim().indexOf(t) === 0 && x.offsetParent !== null); if (!b) return false; b.click(); return true; }, texto);
  assert.ok(ok, 'sem o botão «' + texto + '» no cartaz: ' + (await cartaz(page) || '(nenhum cartaz)'));
  await vai(page, n === undefined ? 3 : n);
}
// preenche à mão o que o Salvar exige (sem mexer na comida que já veio)
async function preenche(page, o) {
  await av(page, (x) => {
    if (x.med !== null) { setSeg('ciMedEmUso', x.med || 'Não'); ciMedEmUsoChange(true); }
    if (x.med === 'Sim') { document.querySelectorAll('#ciMeds .magitem[data-daficha="1"] .ci-med-conf button[data-cf="ok"]').forEach((b) => ciMedConfirmar(b)); document.getElementById('ciGateChk').checked = true; }
    if (x.saida) document.getElementById('ciSaida').value = x.saida;
    if (x.obs) document.getElementById('ciObsGeral').value = x.obs;
    if (!ciRefsAtivas().length || x.comida) { ciRefs.cafe.on = false; ciRefToggle('cafe'); ciRefSet('cafe', 'racao', x.comida || '50'); }
    if (x.conf) { CI_ALIM_CONF = ''; ciAlimConfirmar(x.conf); }
    if (x.pert !== null) { const c = document.getElementById('ciPertTexto'); if (c) { c.value = x.pert || 'Mochila preta Teste'; c.dispatchEvent(new Event('input', { bubbles: true })); c.dispatchEvent(new Event('change', { bubbles: true })); } }
    document.getElementById('ciSemTutor').checked = true; ciSemTutorChange(); document.getElementById('ciQuemDeixou').value = 'Taxi Teste';
    ciCalcDias();
  }, o || {});
}
// (com a tela sem pertence, a pergunta «Ele veio sem nenhum pertence?», da outra parte da story, é respondida aqui: a prova dela é a 212)
const salvar = async (page, n) => { await av(page, () => ciSalvar()); await vai(page, n === undefined ? 5 : n); if (/^Ele veio sem nenhum pertence\?/.test(await cartaz(page))) await toca(page, 'Sim, veio sem nada', n === undefined ? 5 : n); };
// responde ao que o Salvar perguntar de rotina (quem recebeu o material) até o fim; devolve os cartazes vistos
async function ateOFim(page, respostas) {
  const vistos = [];
  for (let i = 0; i < 14; i += 1) {
    const c = await cartaz(page);
    if (c) vistos.push(c);
    const r = (respostas || []).find((x) => c.indexOf(x[0]) >= 0);
    if (r) { await toca(page, r[1]); continue; }
    if (/Nome de quem recebeu/.test(c)) { await av(page, () => { document.getElementById('zCampoTexto').value = 'Recepção Teste'; }); await toca(page, 'Confirmar quem recebeu'); continue; }
    if (/^✅/.test(c)) return vistos;
    if (c) return vistos;
    await vai(page, 2);
  }
  return vistos;
}
const tela = (page) => av(page, () => ({ nome: ciHosp && ciHosp.nome, tutor: ciHosp && ciHosp.tutor, modo: [ciCorrigindoId, ciEditandoId], entrada: val('ciEntrada'), saida: val('ciSaida'), pern: ciTipoEstadia, seg: segVal('ciTipoEstadia'),
  banho: segVal('ciBanho'), banhoTipo: val('ciBanhoTipo'), cafe: ciRefs.cafe.racao, marca: val('ciAlimMarca'), traz: val('ciAlimTraz'), obs: [val('ciObsGeral'), val('ciMedObs'), val('ciAlimObs')], quadro: (document.getElementById('ciJaHospedado') || {}).innerText || '',
  salvo: ciSalvoAgora, status: (document.getElementById('ci-status') || {}).textContent, botao: (document.getElementById('ciBtnSalvar') || {}).textContent, preso: document.getElementById('ciBtnSalvar').disabled, sem: CI_ALIM_SEM_RACAO, conf: CI_ALIM_CONF }));
const corrigir = async (page, p, id) => { await abreFilhot(page, p); await av(page, (i) => { ciCorrigirExistente(i); }, id); await vai(page, 4); };
const acrescentar = async (page, p, id) => { await abreFilhot(page, p); await av(page, (i) => { ciAcrescentarNoExistente(i); }, id); await vai(page, 4); };
const estadiasDe = (page) => ler(page, 'auaulandia/estadias');
const semVolta = (e) => { const x = JSON.parse(JSON.stringify(e)); ['_ts', '_ultimaEdicao', 'checkinFeito', 'correcoes', 'conferencia', 'pdf'].forEach((k) => delete x[k]); return x; };

// ================================================================== AC1 — o modo não passa de um FILHOt para o outro
async function novoDoBidu(page, antes, extra) {
  await preenche(page, Object.assign({ saida: '2026-12-22' }, extra || {}));
  await salvar(page);
  const vistos = await ateOFim(page, [['É isso mesmo hoje', 'É isso mesmo']]);
  const b = await doNome(page, P.bidu);
  assert.strictEqual(b.length, 1, 'a estadia nova do Bidu; cartazes: ' + JSON.stringify(vistos.map((x) => x.slice(0, 160))));
  assert.strictEqual(b[0].refKey, K(P.bidu));
  const agora = await estadiasDe(page); delete agora[b[0].id];
  assert.deepStrictEqual(agora, antes, 'as outras estadias ficam iguais');
  return b[0];
}
prova('AC1-busca', 'o ✎ Corrigir do Cacau aberto e abandonado; o check-in novo do Bidu pela busca é gravado como estadia nova dele e a do Cacau fica igual', async () => {
  const page = await abrir(); const antes = await estadiasDe(page);
  await corrigir(page, P.cacau, '-C1');
  assert.deepStrictEqual((await tela(page)).modo, ['-C1', null]);
  await av(page, () => ciVoltar());
  await abreFilhot(page, P.bidu);
  await novoDoBidu(page, antes);
});
prova('AC1-menu', 'idem, saindo pelo menu Check-in; e o Acrescentar abandonado não deixa nada ligado', async () => {
  const page = await abrir(); const antes = await estadiasDe(page);
  await corrigir(page, P.cacau, '-C1');
  await acrescentar(page, P.duda, '-D1');
  assert.deepStrictEqual((await tela(page)).modo, [null, '-D1'], 'ligar o Acrescentar desliga o Corrigir');
  await av(page, () => { ciSalvoAgora = true; abrirCheckin(); });
  assert.deepStrictEqual(await av(page, () => [ciCorrigindoId, ciEditandoId, CI_ACR_ESTADIA, window.__ciAntes]), [null, null, null, null], 'o menu desliga tudo');
  await abreFilhot(page, P.bidu);
  await novoDoBidu(page, antes);
});
prova('AC1-orcamento', 'idem, abrindo o Bidu pelo orçamento: valem as datas do orçamento; e o orçamento sem ficha também desliga o modo', async () => {
  const page = await abrir(); const antes = await estadiasDe(page);
  await corrigir(page, P.cacau, '-C1');
  await av(page, () => { ORC_LISTA_CACHE = Object.assign(ORC_LISTA_CACHE || {}, { o2: { pets: [{ nome: 'Fulano Sem Ficha Teste', tutor: 'Zé Teste', key: '' }], entrada: '2026-12-20', saida: '2026-12-22', tutor: 'Zé Teste' } }); ciSalvoAgora = true; return orcAbrirCheckin('o2'); });
  assert.deepStrictEqual((await tela(page)).modo, [null, null], 'sem ficha achada');
  await corrigir(page, P.cacau, '-C1');
  await av(page, (p) => { ORC_LISTA_CACHE.o1 = { pets: [{ nome: p.n, tutor: p.tutor, key: p.k }], entrada: '2026-12-20', saida: '2026-12-24', tutor: p.tutor }; ciSalvoAgora = true; return orcAbrirCheckin('o1'); }, Object.assign({ k: K(P.bidu) }, P.bidu));
  await vai(page, 4);
  const t = await tela(page);
  assert.deepStrictEqual([t.nome, t.modo, t.entrada, t.saida], ['Bidu Teste', [null, null], '2026-12-20', '2026-12-24']);
  const b = await novoDoBidu(page, antes, { saida: '' });
  assert.deepStrictEqual([b.entrada, b.saida], ['2026-12-20', '2026-12-24']);
});
prova('AC1-pernoite', 'idem, abrindo o Bidu pela fila de pernoite: a estadia nova é a pernoite dele, e a fila fecha com ela', async () => {
  const page = await abrir(); const antes = await estadiasDe(page);
  await corrigir(page, P.cacau, '-C1');
  const chave = await av(page, (p) => { const c = dcKey(p.n, p.tutor); const r = { nome: p.n, chave: c, status: 'aguardando' }; window.__banco.poe(pernNo(pernHoje()) + '/' + c, r); PERN_FILA = Object.assign({}, PERN_FILA || {}); PERN_FILA[c] = r; PERN_FILA_DIA = pernHoje(); ciSalvoAgora = true; pernFazerCheckin(c); return c; }, P.bidu);
  await vai(page, 4);
  const t = await tela(page);
  assert.deepStrictEqual([t.nome, t.modo, t.entrada, t.saida, t.pern], ['Bidu Teste', [null, null], DIA, AMANHA, 'pernoite']);
  const b = await novoDoBidu(page, antes, { saida: '', conf: 'confirmado' });
  assert.deepStrictEqual([b.tipo, b.origem, b.entrada, b.saida], ['pernoite', 'daycare-pernoite', DIA, AMANHA]);
  const f = await av(page, (c) => window.__banco.ler(pernNo(pernHoje()) + '/' + c), chave);
  assert.deepStrictEqual([f.status, f.estadiaId], ['checkin_feito', b.id]);
});
prova('AC1-outro-corrigir', 'o ✎ Corrigir do Cacau abandonado e o ✎ Corrigir da Duda: só a da Duda muda', async () => {
  const page = await abrir(); const antes = await estadia(page, '-C1');
  await corrigir(page, P.cacau, '-C1');
  await av(page, () => ciVoltar());
  await corrigir(page, P.duda, '-D1');
  await av(page, (m) => { document.getElementById('ciSaida').value = '2026-12-24'; document.getElementById('ciCorrigirMotivo').value = m; document.getElementById('ciCorrigirQuem').value = 'Recepção Teste'; }, MOTIVO);
  await preenche(page, { med: null, pert: null });
  await salvar(page); await ateOFim(page);
  assert.strictEqual((await estadia(page, '-D1')).saida, '2026-12-24');
  assert.deepStrictEqual(await estadia(page, '-C1'), antes);
  assert.deepStrictEqual((await tela(page)).modo, [null, null], 'salvo: o modo desliga');
});
prova('AC1-substituir', 'com o ✎ Corrigir do Cacau abandonado, a janela «JÁ ESTÁ HOSPEDADO» da Duda › SUBSTITUIR muda só a Duda', async () => {
  const page = await abrir(); const antes = await estadia(page, '-C1');
  await corrigir(page, P.cacau, '-C1');
  await av(page, () => ciVoltar());
  await abreFilhot(page, P.duda);
  await preenche(page, { saida: '2026-12-25', conf: 'confirmado', pert: null });
  await salvar(page);
  assert.ok(/JÁ ESTÁ HOSPEDADO/.test(await cartaz(page)), await cartaz(page));
  await toca(page, '✎ SUBSTITUIR');
  await av(page, (m) => { document.getElementById('zCampoTexto').value = m; }, MOTIVO);
  await toca(page, 'Substituir'); await ateOFim(page);
  const d = await estadia(page, '-D1');
  assert.strictEqual(d.saida, '2026-12-25');
  assert.strictEqual(d.correcoes.length, 1);
  assert.deepStrictEqual(await estadia(page, '-C1'), antes);
});

// ================================================================== AC2 — a última barreira
prova('AC2-barreira', 'com o modo forçado na estadia de outro FILHOt, nada é gravado, o aviso diz a saída, e o Salvar seguinte grava a estadia do FILHOt aberto', async () => {
  const page = await abrir(); const antes = await estadiasDe(page);
  await abreFilhot(page, P.bidu);
  await preenche(page, { saida: '2026-12-22' });
  for (const modo of ['corrigir', 'acrescentar']) {
    await av(page, (x) => { ciCorrigindoId = null; ciEditandoId = null; if (x.modo === 'corrigir') ciCorrigindoId = '-C1'; else ciEditandoId = '-C1'; window.__ciAntes = { ficha: {}, medicacao: [], pertences: [], entrada: '', saida: '' };
      const q = document.getElementById('ciJaHospedado'); q.style.display = 'block'; q.innerHTML = '<input id="ciCorrigirMotivo" value="' + x.m + '"><input id="ciCorrigirQuem" value="Recepção Teste">'; }, { modo, m: MOTIVO });
    await salvar(page);
    const c = await cartaz(page);
    assert.deepStrictEqual(await estadiasDe(page), antes, modo + ': nada gravado');
    assert.ok(/NÃO FOI SALVO/.test(c) && /outro FILHOt/.test(c) && /Bidu Teste/.test(c), modo + ': ' + c);
    assert.ok((await auditoria(page, 'checkin-bloqueado')).some((x) => /outro FILHOt/.test(x)), 'registro');
    await toca(page, 'Continuar o check-in de Bidu Teste');
    const t = await tela(page);
    assert.deepStrictEqual([t.modo, t.preso, t.saida], [[null, null], false, '2026-12-22'], 'o modo desligou e a tela ficou');
  }
  await salvar(page); await ateOFim(page);
  assert.strictEqual((await doNome(page, P.bidu)).length, 1);
});
prova('AC2-xaras', 'xarás com tutor diferente não se misturam; a estadia do mesmo FILHOt com a refKey antiga ou vazia salva normalmente', async () => {
  const page = await abrir(); const antes = await estadiasDe(page);
  await abreFilhot(page, P.luna2);
  await av(page, () => { ciCorrigirExistente('-L1'); }); await vai(page, 4);
  await preenche(page, { saida: '2026-12-26', pert: null });
  await av(page, (m) => { const a = document.getElementById('ciCorrigirMotivo'); if (a) { a.value = m; document.getElementById('ciCorrigirQuem').value = 'Recepção Teste'; } }, MOTIVO);
  await salvar(page); await ateOFim(page, [['É isso mesmo hoje', 'É isso mesmo']]);
  assert.deepStrictEqual((await estadia(page, '-L1')), antes['-L1'], 'a Luna da Lia não é tocada pela tela da Luna do Rui');
  for (const [p, id] of [[P.gigi, '-G1'], [P.hugo, '-H1']]) {
    await av(page, () => { const b = document.getElementById('zAlertaoBox'); if (b) b.remove(); });
    await corrigir(page, p, id);
    await preenche(page, { saida: '2026-12-26', med: null, pert: null });
    await av(page, (m) => { document.getElementById('ciCorrigirMotivo').value = m; document.getElementById('ciCorrigirQuem').value = 'Recepção Teste'; }, MOTIVO);
    await salvar(page); await ateOFim(page);
    assert.strictEqual((await estadia(page, id)).saida, '2026-12-26', p.n + ': ' + await cartaz(page));
  }
});

// ================================================================== AC3 e AC4 — o Salvar pergunta e resolve ali
prova('AC3-botoes', 'sem motivo, a pergunta abre no Salvar; cada um dos quatro botões salva sem novo toque, com o motivo aceito pela régua e o nome; motivo curto em «Outro motivo» diz o que falta e fica aberto', async () => {
  const page = await abrir();
  const casos = [['O tutor avisou', 'O tutor avisou que mudou'], ['Foi lançado errado', 'Foi lançado errado no check-in'], ['Não veio', 'O item anotado não veio hoje'], ['Outro motivo', 'a saída combinada mudou ontem']];
  for (let i = 0; i < casos.length; i += 1) {
    const [botao, motivo] = casos[i], saida = '2026-12-2' + (4 + i);
    await av(page, () => { const b = document.getElementById('zAlertaoBox'); if (b) b.remove(); });
    await corrigir(page, P.duda, '-D1');
    await preenche(page, { saida, med: null, pert: null });
    await salvar(page);
    const c = await cartaz(page);
    assert.ok(/Por que você está mudando\?/.test(c) && /Seu nome/.test(c), c);
    assert.strictEqual(await av(page, () => document.getElementById('ciPmQuem').value), await av(page, () => quemSou()), 'o nome vem preenchido');
    if (i === 0) {   // sem nome: diz e fica aberto
      await av(page, () => { document.getElementById('ciPmQuem').value = ''; });
      await toca(page, botao);
      assert.ok(/Escreva o seu nome/.test(await cartaz(page)), await cartaz(page));
      await av(page, () => { document.getElementById('ciPmQuem').value = 'Recepção Teste'; });
    }
    await toca(page, botao, 3);
    if (botao === 'Outro motivo') {
      await av(page, () => { document.getElementById('ciPmTexto').value = 'mudou tudo'; });
      await toca(page, 'Salvar com este motivo');
      assert.ok(/pelo menos 4 palavras/.test(await cartaz(page)), await cartaz(page));
      assert.strictEqual((await estadia(page, '-D1')).correcoes.length, i, 'nada gravado ainda');
      await av(page, (m) => { document.getElementById('ciPmTexto').value = m; }, motivo);
      await toca(page, 'Salvar com este motivo');
    }
    await ateOFim(page);
    const d = await estadia(page, '-D1'), k = d.correcoes[d.correcoes.length - 1];
    assert.deepStrictEqual([d.saida, d.correcoes.length, k.motivo, k.quem === '' || k.quem === '-'], [saida, i + 1, motivo, false], botao);
    assert.strictEqual(await av(page, (m) => motivoQuatroPalavras(m).ok, motivo), true);
  }
});
prova('AC3-desistir', 'desistir não grava e não perde a tela; o motivo curto do cartão vermelho abre a pergunta com o texto; só o nome faltando pede só o nome', async () => {
  const page = await abrir(); const antes = await estadiasDe(page);
  await corrigir(page, P.duda, '-D1');
  await preenche(page, { saida: '2026-12-27', med: null, pert: null });
  await salvar(page);
  await toca(page, 'Desistir');
  assert.deepStrictEqual(await estadiasDe(page), antes);
  let t = await tela(page);
  assert.deepStrictEqual([t.saida, t.modo, t.preso, await cartaz(page)], ['2026-12-27', ['-D1', null], false, '']);
  assert.ok((await auditoria(page, 'checkin-bloqueado')).some((x) => /desistiu/.test(x)), JSON.stringify(await auditoria(page, 'checkin-bloqueado')));
  await av(page, () => { document.getElementById('ciCorrigirMotivo').value = 'mudou'; });
  await salvar(page);
  assert.deepStrictEqual([/pelo menos 4 palavras/.test(await cartaz(page)), await av(page, () => document.getElementById('ciPmTexto').value)], [true, 'mudou'], await cartaz(page));
  await toca(page, 'Desistir');
  await av(page, (m) => { document.getElementById('ciCorrigirMotivo').value = m; document.getElementById('ciCorrigirQuem').value = ''; }, MOTIVO);
  await salvar(page);
  assert.ok(!/Foi lançado errado/.test(await cartaz(page)) && /Seu nome/.test(await cartaz(page)), 'pede só o nome: ' + await cartaz(page));
  await av(page, () => { document.getElementById('ciPmQuem').value = 'Recepção Teste'; });
  await toca(page, 'Salvar'); await ateOFim(page);
  const d = await estadia(page, '-D1');
  assert.deepStrictEqual([d.saida, d.correcoes[0].motivo, d.correcoes[0].quem], ['2026-12-27', MOTIVO, 'Recepção Teste']);
});
prova('AC4-registro', 'cada recusa e cada desistência deixam registro com o motivo, e nenhuma manda procurar um campo que não está na tela', async () => {
  const page = await abrir(); const novo = async (n) => { const L = await auditoria(page, 'checkin-bloqueado'); assert.ok(L.length > n, 'sem registro: ' + (await cartaz(page))); return L; };
  let n = 0; const conta = async () => { n = (await auditoria(page, 'checkin-bloqueado')).length; };
  const limpa = () => av(page, () => { const b = document.getElementById('zAlertaoBox'); if (b) b.remove(); });
  // nada mudou
  await corrigir(page, P.duda, '-D1'); await preenche(page, { med: null, pert: null });
  await av(page, () => { ciDiffCorrecao = ((f) => function () { return window.__semDiff ? [] : f.apply(this, arguments); })(ciDiffCorrecao); window.__semDiff = true; });
  await conta(); await salvar(page); assert.ok(/NADA MUDOU/.test(await cartaz(page))); await novo(n); await limpa(); await av(page, () => { window.__semDiff = false; });
  // cancelar a janela «já está hospedado»
  await abreFilhot(page, P.duda); await preenche(page, { saida: '2026-12-25', conf: 'confirmado', pert: null }); await conta(); await salvar(page); await toca(page, 'Cancelar'); await novo(n);
  // desistir do motivo do SUBSTITUIR
  await conta(); await salvar(page); await toca(page, '✎ SUBSTITUIR'); await toca(page, 'Cancelar'); await novo(n);
  // ACRESCENTAR com «Não» e remédio no check-in que já existe
  await abreFilhot(page, P.cacau); await preenche(page, { saida: '2026-12-25', conf: 'confirmado', pert: null }); await conta(); await salvar(page); await toca(page, '✅ ACRESCENTAR'); assert.ok(/PARA DIZER QUE PAROU/.test(await cartaz(page))); await novo(n); await limpa();
  // cancelar a pergunta de quem recebeu
  await abreFilhot(page, P.duda); await av(page, () => { ciAcrescentarNoExistente('-D1'); }); await vai(page, 4); await preenche(page, { med: null }); await conta(); await salvar(page);
  assert.ok(/Nome de quem recebeu/.test(await cartaz(page)), await cartaz(page)); await toca(page, 'Cancelar'); await toca(page, 'Cancelar o lançamento'); await novo(n);
  assert.strictEqual((await tela(page)).preso, false);
  // tocar de novo enquanto salva
  await conta(); await av(page, () => { __ciTravar(true); ciSalvar(); }); await novo(n); await av(page, () => __ciTravar(false)); await limpa();
  // a estadia não pôde ser lida
  await abreFilhot(page, P.duda); await conta(); await av(page, () => { window.__banco.falhar(['auaulandia/estadias/-D1']); ciCorrigirExistente('-D1'); }); await vai(page, 4); await av(page, () => window.__banco.falhar([])); await novo(n); await limpa();
  // não conferiu se já está hospedado
  await abreFilhot(page, P.bidu); await preenche(page, { saida: '2026-12-25' }); await conta(); await av(page, () => { const z = zMapaUma; zMapaUma = () => { zMapaUma = z; return Promise.reject(new Error('teste')); }; }); await salvar(page);
  assert.ok(/NÃO CONSEGUI CONFERIR/.test(await cartaz(page)), await cartaz(page)); await toca(page, 'Cancelar'); await novo(n);
  // nenhum FILHOt aberto
  await conta(); await av(page, () => { ciHosp = null; ciSalvar(); }); await novo(n); await limpa();
  const orfas = await av(page, () => window.__aud.filter((l) => /cartão vermelho/.test(l[1])));
  assert.deepStrictEqual(orfas, []);
});

// ================================================================== AC16 e AC17 — trocar de FILHOt com o banco lento
prova('AC16', 'o quadro «já está hospedado», o ✎ Corrigir e o Acrescentar do Cacau com a resposta atrasada: a tela do Bidu, aberta antes, não mostra o quadro, não entra em modo e não recebe dado', async () => {
  const page = await abrir();
  const caso = async (re, toque, nome) => {
    if (toque) await abreFilhot(page, P.cacau);
    await av(page, (r) => segurar(r), re);
    if (toque) await av(page, (f) => { window[f]('-C1'); }, toque); else await abreFilhot(page, P.cacau, 1);
    await vai(page, 2);
    await av(page, () => pararDeSegurar());
    await abreFilhot(page, P.bidu, 3);
    const antes = await tela(page);
    const n = await av(page, () => soltar()); await vai(page, 4);
    assert.ok(n > 0, nome + ': a prova não segurou nada');
    const t = await tela(page);
    assert.deepStrictEqual(t, antes, nome);
    assert.deepStrictEqual([t.nome, t.modo, t.quadro.trim()], ['Bidu Teste', [null, null], ''], nome);
    assert.strictEqual(await av(page, () => !!document.getElementById('zAlertaoBox')), false, nome + ': sem cartaz na tela do outro');
  };
  await caso('^mapa:auaulandia/estadias', '', 'o quadro');
  await caso('^auaulandia/estadias/-C1#once', 'ciCorrigirExistente', 'o ✎ Corrigir');
  await caso('^auaulandia/estadias/-C1#once', 'ciAcrescentarNoExistente', 'o Acrescentar');
  // o mesmo FILHOt aberto de novo: o toque era da tela de antes, e o modo não liga sozinho na nova
  await abreFilhot(page, P.cacau);
  await av(page, () => { segurar('^auaulandia/estadias/-C1#once'); ciCorrigirExistente('-C1'); }); await vai(page, 2);
  await av(page, () => pararDeSegurar()); await abreFilhot(page, P.cacau, 3);
  await av(page, () => soltar()); await vai(page, 4);
  assert.deepStrictEqual((await tela(page)).modo, [null, null], 'o Cacau aberto de novo');
});
prova('AC17-novo', 'o Salvar da Amora em andamento (o banco lento) e o Bidu aberto no meio: a estadia, a ficha, o PDF e o fim da gravação são da Amora; a tela do Bidu continua aberta e «não salva»', async () => {
  const page = await abrir();
  await abreFilhot(page, P.amora);
  await preenche(page, { saida: '2026-12-23', comida: '88', conf: 'mudou', obs: 'Recado de hoje da Amora' });
  await av(page, () => segurar('^mapa:auaulandia/estadias'));
  await salvar(page, 2);
  await av(page, () => pararDeSegurar());
  await abreFilhot(page, P.bidu, 3);
  await av(page, () => { document.getElementById('ciObsGeral').value = 'Recado do Bidu'; });
  assert.ok(await av(page, () => soltar()) > 0, 'segurou');
  await vai(page, 5); await ateOFim(page);
  const a = (await doNome(page, P.amora)).filter((e) => e.id !== '-A1');
  assert.strictEqual(a.length, 1, 'a estadia da Amora');
  assert.deepStrictEqual([a[0].refKey, a[0].saida, a[0].ficha.alim.refs.fixas.cafe.racao, a[0].ficha.obsGeral], [K(P.amora), '2026-12-23', '88', 'Recado de hoje da Amora']);
  assert.strictEqual((await doNome(page, P.bidu)).length, 0);
  const plano = await av(page, (ps) => ps.map((p) => { const x = pelExtra(PELUDINHOS[idxDe(p.n, p.tutor)]).alim_plano; return x ? x.refs.fixas.cafe.racao : null; }), [P.amora, P.bidu]);
  assert.deepStrictEqual(plano, ['88', null], 'o plano guardado na ficha');
  assert.deepStrictEqual((await av(page, () => window.__pdf)).pop(), { nome: 'Amora Teste', entrada: DIA, saida: '2026-12-23', obs: 'Recado de hoje da Amora' });
  assert.ok((await av(page, () => (window.__tg || []).map((x) => x.texto).join(' '))).indexOf('Recado do Bidu') < 0, 'o Telegram leva a Amora');
  const t = await tela(page);
  assert.deepStrictEqual([t.nome, t.salvo, t.obs[0], /Salv/.test(t.status || '')], ['Bidu Teste', false, 'Recado do Bidu', false], t.status);
});
prova('AC17-remedio', 'o Salvar do Cacau (✎ Corrigir, com remédio) em andamento e o Bidu aberto: a agenda e a estadia são do Cacau; o Bidu não ganha agenda', async () => {
  const page = await abrir();
  await corrigir(page, P.cacau, '-C1');
  await preenche(page, { med: 'Sim', saida: '2026-12-26', pert: null });
  await av(page, (m) => { document.getElementById('ciCorrigirMotivo').value = m; document.getElementById('ciCorrigirQuem').value = 'Recepção Teste'; segurar('^auaulandia/estadias/-C1#once'); }, MOTIVO);
  await salvar(page, 2);
  await av(page, () => pararDeSegurar());
  await abreFilhot(page, P.bidu, 3);
  assert.ok(await av(page, () => soltar()) > 0, 'segurou'); await vai(page, 5); await ateOFim(page);
  const c = await estadia(page, '-C1'), ag = await ler(page, 'auaulandia/medicacao-agenda');
  assert.deepStrictEqual([c.nome, c.saida, c.ficha.obsGeral, c.medicacao.map((m) => m.nome)], ['Cacau Teste', '2026-12-26', 'Tutora pediu para ver se manca à noite', ['Remédio Um Teste']]);
  assert.deepStrictEqual([ag[K(P.cacau)].nome, ag[K(P.cacau)].tutor, ag[K(P.bidu)]], ['Cacau Teste', 'Cida Teste', undefined]);
  const t = await tela(page);
  assert.deepStrictEqual([t.nome, t.modo, t.salvo], ['Bidu Teste', [null, null], false]);
});
prova('AC17-nao', '«Não está em uso» com a lista de remédios atrasada e o Bidu aberto na espera: a Nina é salva inteira e o remédio de antes fica «já não toma mais»; o Bidu não', async () => {
  const page = await abrir();
  await av(page, () => segurar('^auaulandia/medicacao-agenda/nina'));
  await abreFilhot(page, P.nina, 3);
  await preenche(page, { saida: '2026-12-22', comida: '36', med: 'Não' });
  await salvar(page, 2);
  assert.strictEqual((await doNome(page, P.nina)).length, 1, 'esperou a lista');
  await abreFilhot(page, P.bidu, 2);
  await av(page, () => { pararDeSegurar(); return soltar(); }); await vai(page, 4);
  await av(page, () => soltar()); await vai(page, 6); await ateOFim(page);
  const n = (await doNome(page, P.nina)).filter((e) => e.id !== '-N1'), m = await ler(page, 'auaulandia/medicacao-agenda/' + K(P.nina) + '/itens/n1');
  assert.deepStrictEqual([n.length, n[0] && n[0].saida, n[0] && n[0].ficha.medEmUso, !!(m.paradoEm || m.parado || m.fim)], [1, '2026-12-22', 'Não', true], JSON.stringify(m));
  assert.deepStrictEqual([(await doNome(page, P.bidu)).length, (await tela(page)).nome, (await tela(page)).salvo], [0, 'Bidu Teste', false]);
});
prova('AC17-pergunta', 'parado na pergunta da saída no passado, com o Bidu aberto antes da resposta: «Salvar assim mesmo» grava a Amora, inteira', async () => {
  const page = await abrir();
  await abreFilhot(page, P.amora);
  await preenche(page, { saida: '2026-12-15', comida: '77' });
  await av(page, () => { document.getElementById('ciEntrada').value = '2026-12-12'; });
  await salvar(page);
  assert.ok(/no passado \(15\/12\)/.test(await cartaz(page)), await cartaz(page));
  await av(page, (x) => { const b = document.getElementById('zAlertaoBox'); ciEscolher(idxDe(x.n, x.tutor)); if (!document.getElementById('zAlertaoBox')) document.body.appendChild(b); }, P.bidu); await vai(page, 3);
  await toca(page, 'Salvar assim mesmo'); await ateOFim(page);
  const a = (await doNome(page, P.amora)).filter((e) => e.id !== '-A1');
  assert.deepStrictEqual([a.length, a[0] && a[0].saida, a[0] && a[0].ficha.alim.refs.fixas.cafe.racao], [1, '2026-12-15', '77']);
  assert.deepStrictEqual([(await doNome(page, P.bidu)).length, (await tela(page)).salvo], [0, false]);
});

// ================================================================== AC7 e AC8 — os recados e o que é da estadia
prova('AC7', 'dois check-ins seguidos: os três recados e o «quanto trouxe» não passam de um FILHOt para o outro, e o da vez passada não volta', async () => {
  const page = await abrir();
  await abreFilhot(page, P.bidu);
  await av(page, () => { ['ciObsGeral', 'ciMedObs', 'ciAlimObs', 'ciAlimTraz'].forEach((id) => { document.getElementById(id).value = 'do Bidu'; }); });
  await abreFilhot(page, P.amora);
  const t = await tela(page);
  assert.deepStrictEqual([t.obs, t.traz], [['', '', ''], '']);
});
prova('AC8-corrigir', 'o ✎ Corrigir mudando só a saída: os recados, o «quanto trouxe», o «sem ração» (com quem e quando), a confirmação da comida, a coleira, o banho e a comida ficam iguais', async () => {
  const page = await abrir(); const antes = await estadia(page, '-C1');
  await corrigir(page, P.cacau, '-C1');
  await preenche(page, { med: 'Sim', saida: '2026-12-23', pert: null });
  await av(page, (m) => { document.getElementById('ciSaida').value = '2026-12-24'; document.getElementById('ciCorrigirMotivo').value = m; document.getElementById('ciCorrigirQuem').value = 'Recepção Teste'; }, MOTIVO);
  await salvar(page); await ateOFim(page);
  const d = await estadia(page, '-C1');
  iguais(d, antes, '2026-12-24');
});
function iguais(d, antes, saida, op) {
  op = op || {};
  assert.strictEqual(d.saida, saida, 'gravou');
  assert.strictEqual(d.entrada, antes.entrada);
  assert.deepStrictEqual([d.ficha.obsGeral, d.ficha.medObs, d.ficha.alim.obs, d.ficha.alim.trazida], [antes.ficha.obsGeral, antes.ficha.medObs, antes.ficha.alim.obs, antes.ficha.alim.trazida], 'recados e quanto trouxe');
  assert.deepStrictEqual(d.alimentacao, antes.alimentacao, 'sem ração');
  if (!op.semConf) assert.deepStrictEqual(d.ficha.alim.confirmacao, antes.ficha.alim.confirmacao, 'a confirmação da comida');
  assert.deepStrictEqual([d.ficha.alim.tipo, d.ficha.alim.marca, d.ficha.alim.unidade, d.ficha.alim.refs.fixas, d.ficha.alim.entrada, d.ficha.alim.saida], [antes.ficha.alim.tipo, antes.ficha.alim.marca, antes.ficha.alim.unidade, antes.ficha.alim.refs.fixas, antes.ficha.alim.entrada, antes.ficha.alim.saida], 'a comida');
  assert.deepStrictEqual(d.ficha.coleira, antes.ficha.coleira, 'a coleira');
  assert.deepStrictEqual([d.ficha.banho, d.ficha.spa.banho, d.ficha.spa.tipo, d.ficha.spa.horario], [antes.ficha.banho, antes.ficha.spa.banho, antes.ficha.spa.tipo, antes.ficha.spa.horario], 'o banho');
}
prova('AC8-acrescentar', 'o Acrescentar mudando só a saída: idem; e o bilhete de um orçamento do mesmo FILHOt não troca as datas da estadia', async () => {
  const page = await abrir(); const antes = await estadia(page, '-C1');
  await av(page, (k) => { ORC_CI_DATAS = { orcId: 'x', petKey: k, entrada: '2027-01-10', saida: '2027-01-12' }; }, K(P.cacau));
  await acrescentar(page, P.cacau, '-C1');
  const t = await tela(page);
  assert.deepStrictEqual([t.entrada, t.saida], ['2026-12-18', '2026-12-23'], 'as datas da estadia');
  await preenche(page, { med: 'Sim', saida: '2026-12-25', pert: null });
  await salvar(page); await ateOFim(page);
  iguais(await estadia(page, '-C1'), antes, '2026-12-25');
});
prova('AC8-plano', 'reabrir a estadia com a comida «Mudou» de antes não regrava a ficha; mexer na comida pede a palavra de novo', async () => {
  const S = casa(); S.estadias['-D1'].ficha.alim.confirmacao = { estado: 'mudou', quem: 'Recepção Antiga Teste', ts: 7 };
  const page = await abrir(S);
  await corrigir(page, P.duda, '-D1');
  assert.strictEqual((await tela(page)).conf, 'mudou');
  await preenche(page, { med: null, saida: '2026-12-25', pert: null });
  await av(page, (m) => { document.getElementById('ciCorrigirMotivo').value = m; document.getElementById('ciCorrigirQuem').value = 'Recepção Teste'; window.__plano = 0; const f = setPelExtra; setPelExtra = function (p, x) { if (x && x.alim_plano) window.__plano += 1; return f.apply(this, arguments); }; }, MOTIVO);
  await salvar(page); await ateOFim(page);
  assert.deepStrictEqual([(await estadia(page, '-D1')).ficha.alim.confirmacao, await av(page, () => window.__plano)], [{ estado: 'mudou', quem: 'Recepção Antiga Teste', ts: 7 }, 0]);
  await av(page, () => ciRefSet('cafe', 'racao', '51'));
  assert.strictEqual((await tela(page)).conf, '');
});

// ================================================================== AC9 — a resposta atrasada
prova('AC9-outro', 'a última estadia da Amora chega com a tela já no Bidu: nada muda', async () => {
  const page = await abrir();
  await av(page, () => segurar('^auaulandia/(estadias\\?|manuais)'));
  await abreFilhot(page, P.amora, 2);
  await av(page, () => { setSeg('ciTipoEstadia', 'Pernoite (uma noite)'); ciTipoEstadiaChange('pernoite'); });
  await vai(page, 1);
  await av(page, () => pararDeSegurar());
  await abreFilhot(page, P.bidu, 3);
  const antes = await tela(page);
  assert.ok(await av(page, () => soltar()) > 0, 'segurou'); await vai(page, 4);
  assert.deepStrictEqual(await tela(page), antes);
  assert.strictEqual(antes.cafe, '');
});
prova('AC9-modo', 'a última estadia chega depois de ligado o ✎ Corrigir, e depois de salvo: a tela não muda; o que a pessoa já preencheu na comida não é trocado', async () => {
  const S = casa(); S.estadias['-Z9'] = est(P.duda, { status: 'finalizada', entrada: '2026-10-01', saida: '2026-10-03', ficha: { medEmUso: 'Não', alim: alim('11') }, pertences: [] });
  const page = await abrir(S);
  await av(page, () => segurar('^auaulandia/estadias\\?'));
  await abreFilhot(page, P.duda, 2);
  await av(page, () => { ciCorrigirExistente('-D1'); }); await vai(page, 3);
  let antes = await tela(page);
  assert.deepStrictEqual([antes.modo, antes.cafe], [['-D1', null], '50']);
  assert.ok(await av(page, () => soltar()) > 0); await vai(page, 4);
  assert.deepStrictEqual(await tela(page), antes, 'depois do modo');
  // depois de salvo
  await av(page, () => { ciVoltar(); segurar('^auaulandia/estadias\\?'); });
  await abreFilhot(page, P.bidu, 2);
  await av(page, () => { const k = ciKey(); window.__banco.poe('auaulandia/estadias/-B0', { nome: 'Bidu Teste', tutor: 'Beto Teste', refKey: k, status: 'finalizada', entrada: '2026-10-01', saida: '2026-10-03', ficha: { alim: { tipo: 'Ração', marca: 'Velha Teste', unidade: 'gramas', refs: { fixas: { cafe: { on: true, racao: '12' } } } } } }); ciPreencherUltimaEstadia(); });
  await preenche(page, { saida: '2026-12-22', comida: '33', conf: 'confirmado' });
  await salvar(page); await ateOFim(page);
  antes = await tela(page);
  assert.strictEqual(antes.salvo, true, await cartaz(page));
  await av(page, () => soltar()); await vai(page, 4);
  assert.deepStrictEqual(await tela(page), antes, 'depois de salvo');
  // o que foi preenchido à mão
  await av(page, () => { const b = document.getElementById('zAlertaoBox'); if (b) b.remove(); segurar('^auaulandia/estadias\\?'); });
  await abreFilhot(page, P.amora, 2);
  await preenche(page, { med: null, comida: '44', pert: null });
  await av(page, () => soltar()); await vai(page, 4);
  let t = await tela(page);
  assert.deepStrictEqual([t.cafe, t.marca], ['44', ''], 'a comida escrita à mão fica');
  // idem com o plano da ficha
  await av(page, (p) => naFicha(PELUDINHOS[idxDe(p.n, p.tutor)], { alim_plano: { tipo: 'Ração', unidade: 'gramas', marca: 'Plano Teste', refs: { fixas: { cafe: { on: true, hora: '', racao: '61', natural: '', extra: '' } }, extras: [] } } }), P.flor);
  await av(page, () => segurar('^auaulandia/estadias\\?'));
  await abreFilhot(page, P.flor, 2);
  await preenche(page, { med: null, comida: '45', pert: null });
  await av(page, () => soltar()); await vai(page, 4);
  t = await tela(page);
  assert.deepStrictEqual([t.cafe, t.marca], ['45', ''], 'o plano da ficha não troca a comida escrita à mão');
});
prova('AC9-remedio', 'a lista de remédios de antes chega depois de a pessoa ter escrito um à mão: a linha escrita não some', async () => {
  const page = await abrir();
  await av(page, () => segurar('^auaulandia/medicacao-agenda/nina'));
  await abreFilhot(page, P.nina, 2);
  await av(page, () => { setSeg('ciMedEmUso', 'Sim'); ciMedEmUsoChange(true); document.querySelector('#ciMeds .magitem [data-c=m]').value = 'Escrito à Mão Teste'; });
  await av(page, () => soltar()); await vai(page, 4);
  assert.deepStrictEqual((await av(page, () => Array.from(document.querySelectorAll('#ciMeds .magitem [data-c=m]')).map((x) => x.value))).sort(), ['Escrito à Mão Teste', 'Remédio Antigo Teste']);
});

// ================================================================== AC10 e AC20 — o check-in novo sem o passado marcado
prova('AC10-novo', 'quem já veio: entrada hoje, saída em branco, sem pernoite e sem banho; a comida vem como sugestão; a última vez de pernoite não marca pernoite', async () => {
  const page = await abrir();
  await abreFilhot(page, P.amora);
  let t = await tela(page);
  assert.deepStrictEqual([t.entrada, t.saida, t.pern, t.banho, t.banhoTipo, t.cafe, t.marca], [DIA, '', 'hospedagem', '', '', '70', 'Marca Teste']);
  assert.deepStrictEqual(await av(page, () => [Array.from(document.querySelectorAll('#ciMealEnt .on')).map((b) => b.dataset.m), Array.from(document.querySelectorAll('#ciMealSai .on')).map((b) => b.dataset.m)]), [['jantar'], ['cafe']], 'os botões do primeiro e do último dia');
  await abreFilhot(page, P.eva);
  t = await tela(page);
  assert.deepStrictEqual([t.entrada, t.saida, t.pern, t.seg, t.cafe], [DIA, '', 'hospedagem', '', '55']);
  // com o orçamento: as datas dele
  await av(page, (p) => { ORC_LISTA_CACHE = Object.assign(ORC_LISTA_CACHE || {}, { o1: { pets: [{ nome: p.n, tutor: p.tutor, key: p.k }], entrada: '2026-12-21', saida: '2026-12-29', tutor: p.tutor } }); ciSalvoAgora = true; return orcAbrirCheckin('o1'); }, Object.assign({ k: K(P.amora) }, P.amora));
  await vai(page, 4); t = await tela(page);
  assert.deepStrictEqual([t.nome, t.entrada, t.saida], ['Amora Teste', '2026-12-21', '2026-12-29']);
  // voltar e abrir o mesmo FILHOt pela busca: as datas do orçamento continuam valendo
  await av(page, () => { ciVoltar(); }); await abreFilhot(page, P.amora); t = await tela(page);
  assert.deepStrictEqual([t.nome, t.entrada, t.saida], ['Amora Teste', '2026-12-21', '2026-12-29'], 'pela busca');
});
prova('AC10-excluida', 'a última estadia excluída não empresta nada; vale o plano da ficha', async () => {
  const page = await abrir();
  await abreFilhot(page, P.flor);
  let t = await tela(page);
  assert.deepStrictEqual([t.entrada, t.saida, t.banho, t.cafe, t.marca, t.obs[0], await av(page, () => (ciPertSel || []).length)], [DIA, '', '', '', '', '', 0]);
  await av(page, (p) => naFicha(PELUDINHOS[idxDe(p.n, p.tutor)], { alim_plano: { tipo: 'Ração', unidade: 'gramas', marca: 'Plano Teste', refs: { fixas: { cafe: { on: true, hora: '', racao: '61', natural: '', extra: '' } }, extras: [] } } }), P.flor);
  await abreFilhot(page, P.flor); t = await tela(page);
  assert.deepStrictEqual([t.cafe, t.marca], ['61', 'Plano Teste']);
});
prova('AC10-passado', 'a saída no passado: a pergunta aparece; «Corrigir a data» não grava e destaca o campo; «Salvar assim mesmo» salva', async () => {
  const page = await abrir();
  await abreFilhot(page, P.bidu);
  await preenche(page, { saida: '2026-12-19' });
  await av(page, () => { document.getElementById('ciEntrada').value = '2026-12-17'; });
  await salvar(page);
  assert.ok(/A saída está no passado \(19\/12\)\. Com essa data o alarme do remédio não toca\./.test(await cartaz(page)), await cartaz(page));
  await toca(page, 'Corrigir a data');
  assert.deepStrictEqual([(await doNome(page, P.bidu)).length, await av(page, () => document.getElementById('ciSaida').classList.contains('z-falta')), (await tela(page)).preso], [0, true, false]);
  await salvar(page); await toca(page, 'Salvar assim mesmo'); await ateOFim(page);
  assert.strictEqual((await doNome(page, P.bidu))[0].saida, '2026-12-19');
});
prova('AC20', 'a comida da vez passada sem nenhum toque: a pergunta aparece uma vez; «Vou ajustar» não grava; «É isso mesmo» salva com a confirmação; comida mexida ou confirmada não pergunta', async () => {
  const page = await abrir();
  await abreFilhot(page, P.amora);
  await preenche(page, { saida: '2026-12-22' });
  await salvar(page);
  assert.ok(/A comida veio da vez passada\. É isso mesmo hoje\?/.test(await cartaz(page)), await cartaz(page));
  await toca(page, 'Vou ajustar');
  assert.deepStrictEqual([(await doNome(page, P.amora)).length, (await tela(page)).preso, await av(page, () => document.getElementById('ciAlimConfirma').classList.contains('z-falta'))], [1, false, true]);
  await salvar(page); await toca(page, 'É isso mesmo');
  const v = await ateOFim(page);
  assert.ok(!v.some((x) => /É isso mesmo hoje/.test(x)), 'uma vez só');
  const a = (await doNome(page, P.amora)).filter((e) => e.id !== '-A1')[0];
  assert.deepStrictEqual([a.ficha.alim.confirmacao.estado, a.ficha.alim.refs.fixas.cafe.racao, a.ficha.alim.trazida, a.saida], ['confirmado', '70', '', '2026-12-22']);
  for (const [p, o] of [[P.eva, { conf: 'confirmado' }], [P.nina, { comida: '36' }]]) {
    await av(page, () => { const b = document.getElementById('zAlertaoBox'); if (b) b.remove(); });
    await abreFilhot(page, p); await preenche(page, Object.assign({ saida: '2026-12-22' }, o)); await salvar(page);
    const w = await ateOFim(page);
    assert.ok(!w.some((x) => /É isso mesmo hoje/.test(x)), p.n + ': ' + w.join(' | '));
    assert.strictEqual((await doNome(page, p)).length, 2, p.n);
  }
});
prova('AC22', 'as perguntas vêm uma de cada vez, na ordem, cada uma uma vez: saída no passado, comida, remédio de antes; desistir nunca deixa o botão em «Salvando…»; dois toques no Salvar não fazem duas estadias', async () => {
  const page = await abrir();
  await abreFilhot(page, P.nina);
  await av(page, () => { document.querySelectorAll('#ciMeds .magitem').forEach((x) => x.remove()); setSeg('ciMedEmUso', 'Sim'); ciMedEmUsoChange(true); });
  await preenche(page, { med: null, saida: '2026-12-18' });
  await av(page, () => { document.getElementById('ciEntrada').value = '2026-12-16'; const f = ciFaltandoBloqueios; ciFaltandoBloqueios = () => f().filter((x) => !/medica|remédio|NOME|veio da ficha/i.test(x.t)); });
  const vistas = [];
  await salvar(page);
  for (const [frase, botao] of [['no passado', 'Salvar assim mesmo'], ['É isso mesmo hoje', 'É isso mesmo'], ['não toma mais', 'Não toma mais']]) {
    const c = await cartaz(page); vistas.push(c.slice(0, 80));
    assert.ok(c.indexOf(frase) >= 0, 'esperava «' + frase + '»: ' + c);
    assert.strictEqual((await tela(page)).preso, false, 'o botão livre durante a pergunta');
    await toca(page, botao);
  }
  const v = await ateOFim(page);
  assert.strictEqual((await doNome(page, P.nina)).length, 2, JSON.stringify(v));
  // dois toques com a leitura pendente: uma estadia só
  await av(page, () => { const b = document.getElementById('zAlertaoBox'); if (b) b.remove(); });
  await abreFilhot(page, P.bidu); await preenche(page, { saida: '2026-12-22', med: 'Não' });
  await av(page, () => { setSeg('ciMedEmUso', 'Sim'); ciFaltandoBloqueios = () => []; segurar('^auaulandia/medicacao-agenda/'); ciSalvar(); }); await vai(page, 1);
  await av(page, () => { ciSalvar(); }); await vai(page, 1);
  await av(page, () => soltar()); await vai(page, 6); await ateOFim(page);
  assert.strictEqual((await doNome(page, P.bidu)).length, 1, 'uma estadia do Bidu');
});

// ================================================================== AC21 (a parte dos campos) — a janela «JÁ ESTÁ HOSPEDADO»
async function pelaJanela(page, botao, o) {
  await abreFilhot(page, P.cacau);
  await preenche(page, Object.assign({ med: 'Sim', conf: 'confirmado', pert: null }, o || {}));
  await salvar(page);
  assert.ok(/JÁ ESTÁ HOSPEDADO/.test(await cartaz(page)), await cartaz(page));
  await toca(page, botao);
  if (/SUBSTITUIR/.test(botao)) { await av(page, (m) => { document.getElementById('zCampoTexto').value = m; }, MOTIVO); await toca(page, 'Substituir'); }
  await ateOFim(page);
}
prova('AC21-acrescentar', 'a tela em branco › ACRESCENTAR: entrada, saída, recados, «quanto trouxe», coleira, banho e «sem ração» gravados ficam iguais', async () => {
  const page = await abrir(); const antes = await estadia(page, '-C1');
  await pelaJanela(page, '✅ ACRESCENTAR');
  const d = await estadia(page, '-C1');
  assert.strictEqual(d.checkinFeito && d.checkinFeito.via, 'acrescentar');
  iguais(d, antes, '2026-12-23', { semConf: true });
  assert.deepStrictEqual([d.ficha.alim.dias, (await av(page, () => window.__pdf)).pop().saida], [6, '2026-12-23'], 'os dias da comida e o PDF');
});
prova('AC21-substituir', 'a tela em branco › SUBSTITUIR: idem; o que foi preenchido na tela (a saída e o recado) entra', async () => {
  const page = await abrir(); const antes = await estadia(page, '-C1');
  await pelaJanela(page, '✎ SUBSTITUIR', { saida: '2026-12-25', obs: 'Recado novo de hoje' });
  const d = await estadia(page, '-C1');
  assert.deepStrictEqual([d.checkinFeito && d.checkinFeito.via, d.ficha.obsGeral], ['substituir', 'Recado novo de hoje']);
  iguais(d, Object.assign({}, antes, { ficha: Object.assign({}, antes.ficha, { obsGeral: 'Recado novo de hoje' }) }), '2026-12-25', { semConf: true });
  assert.ok(!d.correcoes[0].mudou.some((x) => /coleira|Entrada|banho|medObs/i.test(x)), 'o histórico não acusa o que não mudou: ' + JSON.stringify(d.correcoes[0].mudou));
});

// ================================================================== a junção das duas partes: o FILHOt da tela, os quadradinhos e as perguntas do Salvar
const quads = (page) => av(page, () => Array.from(document.querySelectorAll('#ciPertQuad [role=checkbox]')).map((b) => (b.getAttribute('aria-checked') === 'true' ? '[x] ' : '[ ] ') + b.querySelector('span').textContent));
const quad = async (page, texto) => { const ok = await av(page, (t) => { const b = Array.from(document.querySelectorAll('#ciPertQuad [role=checkbox]')).find((x) => x.querySelector('span').textContent === t); if (!b) return false; b.click(); return true; }, texto); assert.ok(ok, 'sem o quadradinho «' + texto + '»: ' + JSON.stringify(await quads(page))); };
const escreve = (page, t) => av(page, (x) => { const c = document.getElementById('ciPertTexto'); c.value = x; c.dispatchEvent(new Event('input', { bubbles: true })); }, t);
const pertDaTela = (page) => av(page, () => [Array.from(document.querySelectorAll('#ciPertQuad [role=checkbox]')).length, (ciPertSel || []).length, val('ciPertTexto'), CI_ACR_ESTADIA]);
const itens = (e) => (e.pertences || []).map((p) => (p.uid || '') + ':' + p.nome + (p.spec ? ' ' + p.spec : ''));
// a pergunta aberta na tela de um e, antes da resposta, a tela passa para outro FILHOt (como no AC17-pergunta)
const abreComPergunta = async (page, p) => { await av(page, (x) => { const b = document.getElementById('zAlertaoBox'); ciEscolher(idxDe(x.n, x.tutor)); if (!document.getElementById('zAlertaoBox')) document.body.appendChild(b); }, p); await vai(page, 3); };
// a pessoa demora 40 segundos com a pergunta aberta: a pergunta é a mesma e o botão continua solto
async function demora(page, frase) {
  const c = await cartaz(page); assert.ok(c.indexOf(frase) >= 0, 'esperava «' + frase + '»: ' + (c || '(nenhum cartaz)'));
  assert.strictEqual(await av(page, () => document.querySelectorAll('#zAlertaoBox').length), 1, 'uma pergunta por vez');
  await page.clock.fastForward(40000); await esperar(40);
  assert.deepStrictEqual([await cartaz(page), (await tela(page)).preso, (await auditoria(page, 'checkin-bloqueado')).filter((x) => /25s/.test(x))], [c, false, []], 'o prazo de 25 segundos não corre com a pergunta aberta');
}
// o fim do Salvar: o cartaz de salvo, ou o «vai faltar» que vem logo depois dele
const FIM = /^(✅|⚠️ VAI FALTAR)/;
const casaComVelha = () => { const S = casa(); S.estadias['-Z9'] = est(P.duda, { status: 'finalizada', entrada: '2026-10-01', saida: '2026-10-03', ficha: { medEmUso: 'Não', alim: alim('11') }, pertences: [{ uid: 'z1', k: 'outro', nome: 'Pote velho' }] }); return S; };

prova('J-troca', 'trocar de FILHOt leva embora os quadradinhos, o que foi marcado, o escrito e a estadia guardada; a estadia nova só tem o que é dela', async () => {
  const page = await abrir(); const antes = await estadiasDe(page);
  await acrescentar(page, P.cacau, '-C1');
  assert.deepStrictEqual(await quads(page), ['[x] Comida — saco', '[x] Cama — rosa']);
  await quad(page, 'Cama — rosa'); await escreve(page, 'Toalha do Cacau');
  await abreFilhot(page, P.amora);
  assert.deepStrictEqual([await quads(page), await pertDaTela(page)], [['[ ] Cama — azul'], [1, 0, '', null]]);
  await quad(page, 'Cama — azul');
  await abreFilhot(page, P.bidu);
  assert.deepStrictEqual(await pertDaTela(page), [0, 0, '', null], 'nada da Amora nem do Cacau');
  const b = await novoDoBidu(page, antes);
  assert.deepStrictEqual(b.pertences.map((p) => p.nome), ['Mochila preta Teste']);
});
prova('J-atrasada', 'a última estadia que chega atrasada não põe quadradinho na tela de outro FILHOt, nem no ✎ Corrigir, nem depois de salvo; na tela certa, não apaga o que já foi escrito', async () => {
  const page = await abrir(casaComVelha());
  const segura = () => av(page, () => segurar('^auaulandia/estadias\\?'));
  await segura(); await abreFilhot(page, P.amora, 2); await av(page, () => pararDeSegurar());
  await abreFilhot(page, P.bidu, 3); assert.ok(await av(page, () => soltar()) > 0, 'segurou'); await vai(page, 4);
  assert.deepStrictEqual([await pertDaTela(page), (await tela(page)).cafe], [[0, 0, '', null], ''], 'a tela do Bidu, sem o quadradinho nem a comida da Amora');
  await segura(); await abreFilhot(page, P.duda, 2); await av(page, () => { ciCorrigirExistente('-D1'); }); await vai(page, 3);
  assert.ok(await av(page, () => soltar()) > 0); await vai(page, 4);
  assert.deepStrictEqual([(await tela(page)).modo, await quads(page)], [['-D1', null], []], 'o ✎ Corrigir da Duda, sem o pote velho');
  await segura(); await abreFilhot(page, P.amora, 2); await escreve(page, 'Toalha azul');
  await av(page, () => soltar()); await vai(page, 4);
  assert.deepStrictEqual([await quads(page), await av(page, () => ciColetarPert().map((p) => p.nome))], [['[ ] Cama — azul'], ['Toalha azul']]);
  await segura(); await abreFilhot(page, P.amora, 2); await preenche(page, { saida: '2026-12-22', comida: '70', conf: 'confirmado' }); await salvar(page); await ateOFim(page);
  assert.strictEqual((await tela(page)).salvo, true, await cartaz(page));
  await av(page, () => soltar()); await vai(page, 4);
  assert.deepStrictEqual(await quads(page), ['[x] Mochila preta Teste'], 'depois de salvo: só o que foi gravado');
});
for (const [id, abre, extra] of [['J-corrigir', corrigir, { motivo: true }], ['J-acrescentar', acrescentar, {}]]) {
  prova(id, 'reabrir traz juntos os itens gravados (marcados) e os recados; mudar só a saída deixa tudo igual, com a identificação de cada item, e sem pergunta de pertence', async () => {
    const page = await abrir(); const antes = await estadia(page, '-C1');
    await abre(page, P.cacau, '-C1');
    const t = await tela(page);
    assert.deepStrictEqual([await quads(page), t.obs, t.traz, !!t.sem], [['[x] Comida — saco', '[x] Cama — rosa'], ['Tutora pediu para ver se manca à noite', 'Dar o comprimido no patê', 'Servir com água morna'], '900', true]);
    await preenche(page, { med: 'Sim', saida: '2026-12-24', pert: null });
    await salvar(page);
    const v = await ateOFim(page, extra.motivo ? [['Por que você está mudando?', 'O tutor avisou']] : []);
    assert.deepStrictEqual(v.map((x) => (FIM.test(x) ? 'fim' : x.replace(/ .*/, ''))), extra.motivo ? ['Por', 'fim'] : ['fim'], JSON.stringify(v));
    const d = await estadia(page, '-C1');
    iguais(d, antes, '2026-12-24'); assert.deepStrictEqual(itens(d), itens(antes));
  });
}
prova('J-motivo', '✎ Corrigir com um item desmarcado: só a pergunta do motivo (nunca a do «não veio?» junto); o prazo de 25 segundos não corre; «Não veio» tira o item e guarda os recados', async () => {
  const page = await abrir(); const antes = await estadia(page, '-C1');
  await corrigir(page, P.cacau, '-C1'); await preenche(page, { med: 'Sim', pert: null });
  await quad(page, 'Cama — rosa'); await salvar(page);
  await demora(page, 'Por que você está mudando?');
  await toca(page, 'Não veio');
  const v = await ateOFim(page), d = await estadia(page, '-C1');
  assert.ok(v.length === 1 && FIM.test(v[0]), JSON.stringify(v));
  assert.deepStrictEqual([itens(d), d.correcoes.length, d.correcoes[0].motivo, d.correcoes[0].mudou], [['c1:Comida saco'], 1, 'O item anotado não veio hoje', ['Pertences: saiu «Cama — rosa»']]);
  iguais(d, antes, '2026-12-23');
});
prova('J-tirar', 'Acrescentar com um item desmarcado: só a pergunta «não veio?», uma vez, sem prazo; «Manter» segue salvando com o item, a tela volta a marcá-lo e o PDF o leva; «Sim, tirar» tira com o registro', async () => {
  const page = await abrir();
  await acrescentar(page, P.cacau, '-C1'); await preenche(page, { med: 'Sim', saida: '2026-12-25', pert: null });
  await quad(page, 'Cama — rosa'); await salvar(page);
  await demora(page, 'Sai do check-in: Cama — rosa. Não veio?');
  await toca(page, 'Manter'); let v = await ateOFim(page), d = await estadia(page, '-C1');
  assert.ok(v.length === 1 && FIM.test(v[0]), JSON.stringify(v)); assert.deepStrictEqual(await auditoria(page, 'checkin-remocao-ignorada'), []);
  assert.deepStrictEqual([d.saida, itens(d), d.correcoes, await quads(page), (await av(page, () => window.__pp)).pop()], ['2026-12-25', ['c1:Comida saco', 'c2:Cama rosa'], undefined, ['[x] Comida — saco', '[x] Cama — rosa'], ['Comida', 'Cama']]);
  await av(page, () => { const b = document.getElementById('zAlertaoBox'); if (b) b.remove(); });
  await acrescentar(page, P.cacau, '-C1'); await preenche(page, { med: 'Sim', pert: null }); await quad(page, 'Cama — rosa'); await salvar(page); await toca(page, 'Sim, tirar'); v = await ateOFim(page); d = await estadia(page, '-C1');
  assert.deepStrictEqual([v.length, itens(d), d.correcoes.length, d.correcoes[0].motivo, d.medicacao.length, d.ficha.obsGeral], [1, ['c1:Comida saco'], 1, 'O item anotado não veio hoje', 1, 'Tutora pediu para ver se manca à noite'], JSON.stringify(v));
});
prova('J-ordem', 'todas as perguntas num Salvar só, uma por vez, na ordem, cada uma sem prazo correndo: saída no passado, comida, nenhum pertence, remédio de antes, «já está hospedado», o motivo com os itens que saem', async () => {
  // a agenda de remédio do Cacau ainda é a da estadia que acabou: é ela que faz a pergunta do remédio de antes
  const S = casa(); S.estadias['-C0'] = est(P.cacau, { status: 'finalizada', entrada: '2026-12-01', saida: '2026-12-05', ficha: {}, pertences: [] }); S.banco['auaulandia/medicacao-agenda/' + K(P.cacau)].estadiaId = '-C0';
  const page = await abrir(S);
  await abreFilhot(page, P.cacau);
  await av(page, () => { document.querySelectorAll('#ciMeds .magitem').forEach((x) => x.remove()); setSeg('ciMedEmUso', 'Sim'); ciMedEmUsoChange(true); });
  await preenche(page, { med: null, saida: '2026-12-18', pert: null });
  await av(page, () => { document.getElementById('ciEntrada').value = '2026-12-16'; const f = ciFaltandoBloqueios; ciFaltandoBloqueios = () => f().filter((x) => !/medica|remédio|NOME|veio da ficha/i.test(x.t)); });
  await av(page, () => ciSalvar()); await vai(page, 4);
  for (const [frase, botao] of [['no passado', 'Salvar assim mesmo'], ['É isso mesmo hoje?', 'É isso mesmo'], ['Ele veio sem nenhum pertence?', 'Sim, veio sem nada'], ['não toma mais', 'Não toma mais'], ['JÁ ESTÁ HOSPEDADO', '✎ SUBSTITUIR']]) { await demora(page, frase); await toca(page, botao, 4); }
  await demora(page, 'Saem do check-in: Comida — saco; Cama — rosa.');
  await av(page, (m) => { document.getElementById('zCampoTexto').value = m; document.getElementById('zCampoTextoSel').value = 'manter'; }, MOTIVO);
  await toca(page, 'Substituir'); await ateOFim(page);
  const d = await estadia(page, '-C1');
  assert.deepStrictEqual([d.checkinFeito && d.checkinFeito.via, itens(d), d.entrada, d.ficha.obsGeral, (await doNome(page, P.cacau)).length], ['substituir', ['c1:Comida saco', 'c2:Cama rosa'], '2026-12-16', 'Tutora pediu para ver se manca à noite', 2], 'nenhuma estadia a mais');
});
prova('J-pergunta-outro', 'a pergunta de um FILHOt respondida com a tela já em outro: «Sim, tirar» e «Manter» do Cacau e «veio sem nada» da Amora valem para eles; a tela do outro não ganha nem perde nada', async () => {
  const S = casa(); S.estadias['-E9'] = est(P.eva, { entrada: '2026-12-19', saida: '2026-12-23', ficha: { medEmUso: 'Não', alim: alim('55') }, pertences: [{ uid: 'e1', k: 'guia', nome: 'Guia', spec: 'verde' }] });
  const page = await abrir(S);
  for (const [botao, fica] of [['Manter', ['c1:Comida saco', 'c2:Cama rosa']], ['Sim, tirar', ['c1:Comida saco']]]) {
    await acrescentar(page, P.cacau, '-C1'); await preenche(page, { med: 'Sim', pert: null }); await quad(page, 'Cama — rosa'); await salvar(page);
    await abreComPergunta(page, P.amora); await quad(page, 'Cama — azul'); const antes = await tela(page);
    await toca(page, botao); await ateOFim(page);
    assert.deepStrictEqual(itens(await estadia(page, '-C1')), fica, botao);
    assert.deepStrictEqual([await tela(page), await quads(page)], [antes, ['[x] Cama — azul']], botao + ': a tela da Amora');
    await av(page, () => { const b = document.getElementById('zAlertaoBox'); if (b) b.remove(); });
  }
  // o outro também está no Acrescentar, com um item dele desmarcado: o «Manter» do Cacau não o marca de volta
  await acrescentar(page, P.cacau, '-C1'); await preenche(page, { med: 'Sim', pert: null }); await quad(page, 'Comida — saco'); await salvar(page);
  await abreComPergunta(page, P.eva); await av(page, () => { ciAcrescentarNoExistente('-E9'); }); await vai(page, 3); await quad(page, 'Guia — verde');
  assert.deepStrictEqual(await quads(page), ['[ ] Guia — verde'], 'a Eva, com a guia desmarcada'); await toca(page, 'Manter'); await ateOFim(page);
  assert.deepStrictEqual([await quads(page), itens(await estadia(page, '-C1')), itens(await estadia(page, '-E9'))], [['[ ] Guia — verde'], ['c1:Comida saco'], ['e1:Guia verde']]);
  await av(page, () => { const b = document.getElementById('zAlertaoBox'); if (b) b.remove(); });
  await abreFilhot(page, P.amora); await preenche(page, { saida: '2026-12-23', conf: 'confirmado', pert: null });
  await av(page, () => ciSalvar()); await vai(page, 4); await abreComPergunta(page, P.duda); await escreve(page, 'Bola da Duda');
  await toca(page, 'Sim, veio sem nada'); await ateOFim(page);
  const a = (await doNome(page, P.amora)).filter((e) => e.id !== '-A1');
  assert.deepStrictEqual([a.length, itens(a[0]), a[0].saida, (await tela(page)).nome, await av(page, () => ciColetarPert().map((p) => p.nome)), (await doNome(page, P.duda)).length], [1, [], '2026-12-23', 'Duda Teste', ['Bola da Duda'], 1]);
});
prova('J-substituir-outro', 'SUBSTITUIR com a leitura da estadia lenta e o Bidu aberto no meio: o Cacau é gravado inteiro, com os itens que saem ditos antes, e o histórico não acusa o que é da tela do Bidu; o Salvar fica solto quando a pergunta abre', async () => {
  const page = await abrir();
  await abreFilhot(page, P.cacau); await preenche(page, { med: 'Sim', conf: 'confirmado', saida: '2026-12-26', pert: null }); await quad(page, 'Cama — rosa');
  await salvar(page); await av(page, () => segurar('^auaulandia/estadias/-C1#once'));
  await toca(page, '✎ SUBSTITUIR', 1); assert.strictEqual((await tela(page)).preso, true, 'lendo a estadia');
  await av(page, () => pararDeSegurar()); await abreFilhot(page, P.bidu, 2);
  // um cartaz do Bidu está na frente: o do Cacau espera a vez, em vez de tomar o lugar dele
  await av(page, () => ciSalvar()); assert.ok(await av(page, () => soltar()) > 0, 'segurou'); await vai(page, 3);
  assert.ok(/JÁ ESTOU SALVANDO/.test(await cartaz(page)), await cartaz(page)); await toca(page, 'Entendi'); await page.clock.fastForward(1100); await vai(page, 3);
  await demora(page, 'Saem do check-in: Comida — saco.');
  await av(page, (m) => { document.getElementById('zCampoTexto').value = m; }, MOTIVO); await toca(page, 'Substituir'); await ateOFim(page);
  const d = await estadia(page, '-C1');
  assert.deepStrictEqual([itens(d), d.saida, d.alimentacao && d.alimentacao.sem_racao, d.ficha.spa.tipo, d.ficha.obsGeral], [['c2:Cama rosa'], '2026-12-26', true, 'Hidratação Teste', 'Tutora pediu para ver se manca à noite']);
  assert.ok(d.correcoes[0].mudou.some((x) => /saiu «Comida — saco»/.test(x)) && !d.correcoes[0].mudou.some((x) => /sem ração|banho|spa/i.test(x)), JSON.stringify(d.correcoes[0].mudou));
  assert.deepStrictEqual([(await doNome(page, P.bidu)).length, (await tela(page)).salvo, await pertDaTela(page)], [0, false, [0, 0, '', null]]);
});
prova('J-duas', 'Salvar duas vezes seguidas: nada duplica e nada some — no check-in novo, pela janela com a tela em branco, e no Acrescentar com item tirado', async () => {
  const page = await abrir(); const antes = await estadia(page, '-C1');
  const fecha = () => av(page, () => { const b = document.getElementById('zAlertaoBox'); if (b) b.remove(); });
  await abreFilhot(page, P.amora); await preenche(page, { saida: '2026-12-23', conf: 'confirmado', pert: 'Toalha azul' }); await quad(page, 'Cama — azul');
  await salvar(page); await ateOFim(page); await fecha();
  const a1 = (await doNome(page, P.amora)).filter((e) => e.id !== '-A1');
  assert.deepStrictEqual([a1.length, a1[0].pertences.map((p) => p.nome)], [1, ['Cama', 'Toalha azul']]); assert.ok(a1[0].pertences.every((p) => p.uid && p.uid !== 'p1'));
  await salvar(page); await toca(page, '✅ ACRESCENTAR'); await ateOFim(page); await fecha();
  const a2 = (await doNome(page, P.amora)).filter((e) => e.id !== '-A1');
  assert.deepStrictEqual([a2.length, itens(a2[0]), a2[0].saida], [1, itens(a1[0]), '2026-12-23']);
  // pela janela, com a tela em branco: o 2º Salvar também não apaga
  await abreFilhot(page, P.cacau); await preenche(page, { med: 'Sim', conf: 'confirmado', pert: null });
  for (const n of [1, 2]) { await salvar(page); await toca(page, '✅ ACRESCENTAR'); await ateOFim(page); await fecha(); const d = await estadia(page, '-C1'); iguais(d, antes, '2026-12-23', { semConf: true }); assert.deepStrictEqual([itens(d), (await av(page, () => window.__pp)).pop()], [itens(antes), ['Comida', 'Cama']], 'vez ' + n + ' (a estadia e a ficha em PDF)'); }
  // o Acrescentar que tirou um item: salvar de novo não o traz de volta nem escreve outro registro
  await acrescentar(page, P.cacau, '-C1'); await preenche(page, { med: 'Sim', pert: null }); await quad(page, 'Cama — rosa'); await salvar(page); await toca(page, 'Sim, tirar'); await ateOFim(page); await fecha();
  await salvar(page); await toca(page, '✅ ACRESCENTAR'); await ateOFim(page);
  const d = await estadia(page, '-C1');
  assert.deepStrictEqual([itens(d), d.correcoes.length, d.saida, d.ficha.obsGeral], [['c1:Comida saco'], 1, '2026-12-23', antes.ficha.obsGeral]);
});
prova('J-pernoite', 'a fila de pernoite de quem já veio: datas da noite, quadradinhos desmarcados; com a tela em outro FILHOt na pergunta dos pertences, a estadia e a fila são de quem salvou', async () => {
  const page = await abrir();
  const chave = await av(page, (p) => { const c = dcKey(p.n, p.tutor); const r = { nome: p.n, chave: c, status: 'aguardando' }; window.__banco.poe(pernNo(pernHoje()) + '/' + c, r); PERN_FILA = Object.assign({}, PERN_FILA || {}); PERN_FILA[c] = r; PERN_FILA_DIA = pernHoje(); ciSalvoAgora = true; pernFazerCheckin(c); return c; }, P.amora);
  await vai(page, 4); const t = await tela(page);
  assert.deepStrictEqual([t.nome, t.entrada, t.saida, t.pern, await quads(page)], ['Amora Teste', DIA, AMANHA, 'pernoite', ['[ ] Cama — azul']]);
  await preenche(page, { conf: 'confirmado', pert: null }); await av(page, () => ciSalvar()); await vai(page, 4);
  assert.ok(/^Ele veio sem nenhum pertence\?/.test(await cartaz(page)), await cartaz(page));
  await abreComPergunta(page, P.bidu); await toca(page, 'Sim, veio sem nada'); await ateOFim(page);
  const a = (await doNome(page, P.amora)).filter((e) => e.id !== '-A1'), f = await av(page, (c) => window.__banco.ler(pernNo(pernHoje()) + '/' + c), chave);
  assert.deepStrictEqual([a.length, a[0].tipo, a[0].entrada, a[0].saida, itens(a[0]), f.status, f.estadiaId, (await doNome(page, P.bidu)).length], [1, 'pernoite', DIA, AMANHA, [], 'checkin_feito', a[0].id, 0]);
});

// ================================================================== os achados do QA (QA6131-01 a 08)
const fecha = (page) => av(page, () => { const b = document.getElementById('zAlertaoBox'); if (b) b.remove(); });
// anota os avisos finais (título e linhas), mesmo que outro cartaz venha por cima logo depois
const anotaAvisos = (page) => av(page, () => { window.__av = []; const z = zAlertao; zAlertao = function (t, l) { window.__av.push([t].concat(l || []).join(' ')); return z.apply(this, arguments); }; });
const avisos = (page) => av(page, () => window.__av.join(' || '));
const planoNaFicha = (page, p, q) => av(page, (x) => naFicha(PELUDINHOS[idxDe(x.p.n, x.p.tutor)], { alim_plano: { tipo: 'Ração', unidade: 'gramas', marca: 'Plano Teste', refs: { fixas: { cafe: { on: true, hora: '08:00', racao: x.q, natural: '', extra: '' }, almoco: { on: false, hora: '', racao: '', natural: '', extra: '' }, jantar: { on: true, hora: '18:00', racao: x.q, natural: '', extra: '' } }, extras: [] } } }), { p, q });
for (const [nome, abre, motivo] of [['corrigir', corrigir, true], ['acrescentar', acrescentar, false]]) {
  prova('Q1-' + nome, 'salvar e, na mesma tela, desmarcar mais um item e salvar de novo: o quadro não diz mais «Modo … ligado», e a janela pergunta «Tirar do check-in?»; «Manter» deixa, «Sim, tirar» tira com o registro', async () => {
    const page = await abrir();
    await abre(page, P.cacau, '-C1'); await preenche(page, { med: 'Sim', saida: '2026-12-24', pert: null }); await salvar(page);
    await ateOFim(page, motivo ? [['Por que você está mudando?', 'O tutor avisou']] : []); await fecha(page); await vai(page, 2);
    const t = await tela(page), jaTinha = ((await estadia(page, '-C1')).correcoes || []).length;
    assert.deepStrictEqual([t.modo, /Modo (CORRIGIR|ACRESCENTAR) ligado/.test(t.quadro), /já está hospedado/.test(t.quadro), await quads(page)], [[null, null], false, true, ['[x] Comida — saco', '[x] Cama — rosa']], t.quadro);
    for (const [botao, fica, n] of [['Manter', ['c1:Comida saco', 'c2:Cama rosa'], 0], ['Sim, tirar', ['c1:Comida saco'], 1]]) {
      await quad(page, 'Cama — rosa'); await salvar(page); await toca(page, '✅ ACRESCENTAR');
      await demora(page, 'Sai do check-in: Cama — rosa. Não veio?'); await toca(page, botao); await ateOFim(page); await fecha(page);
      const d = await estadia(page, '-C1');
      assert.deepStrictEqual([itens(d), (d.correcoes || []).length, d.saida, await quads(page)], [fica, jaTinha + n, '2026-12-24', n ? ['[x] Comida — saco'] : ['[x] Comida — saco', '[x] Cama — rosa']], botao);
      if (n) assert.deepStrictEqual([d.correcoes[jaTinha].motivo, d.correcoes[jaTinha].mudou], ['O item anotado não veio hoje', ['Pertences: saiu «Cama — rosa»']]);
    }
  });
}
prova('Q1-novo', 'idem depois do check-in novo: a tela mostra o que ficou gravado, e tirar tudo pergunta só «Tirar do check-in?»; o que a pessoa mexe enquanto grava não se perde', async () => {
  const page = await abrir();
  await abreFilhot(page, P.amora); await preenche(page, { saida: '2026-12-23', conf: 'confirmado', pert: 'Toalha azul' }); await quad(page, 'Cama — azul'); await salvar(page); await ateOFim(page); await fecha(page);
  assert.deepStrictEqual([await quads(page), await av(page, () => val('ciPertTexto'))], [['[x] Cama — azul', '[x] Toalha azul'], '']);
  await quad(page, 'Toalha azul'); await quad(page, 'Cama — azul'); await av(page, () => ciSalvar()); await vai(page, 5); await toca(page, '✅ ACRESCENTAR');
  assert.ok(/Sai do check-in: Cama — azul; Toalha azul\. Não veio\?/.test(await cartaz(page)), await cartaz(page));
  await toca(page, 'Sim, tirar'); await ateOFim(page); await fecha(page);
  const a = (await doNome(page, P.amora)).filter((e) => e.id !== '-A1');
  assert.deepStrictEqual([a.length, itens(a[0]), a[0].correcoes.length], [1, [], 1]);
  await acrescentar(page, P.cacau, '-C1'); await preenche(page, { med: 'Sim', pert: null }); await av(page, () => segurar('^auaulandia/estadias/-C1#update')); await salvar(page, 2);
  await quad(page, 'Cama — rosa'); await escreve(page, 'Bola verde'); assert.ok(await av(page, () => soltar()) > 0, 'segurou'); await vai(page, 4); await ateOFim(page); await fecha(page);
  assert.deepStrictEqual([await quads(page), await av(page, () => val('ciPertTexto')), itens(await estadia(page, '-C1'))], [['[x] Comida — saco', '[ ] Cama — rosa'], 'Bola verde', ['c1:Comida saco', 'c2:Cama rosa']]);
});
prova('Q2', 'janela «JÁ ESTÁ HOSPEDADO» › ACRESCENTAR com recado escrito: o de antes continua e o novo entra ao lado, nos três recados; salvar de novo não repete', async () => {
  const page = await abrir();
  await abreFilhot(page, P.cacau); await preenche(page, { med: 'Sim', conf: 'confirmado', pert: null, obs: 'Trouxe patê novo' });
  await av(page, () => { document.getElementById('ciMedObs').value = 'Só depois de comer'; document.getElementById('ciAlimObs').value = 'Pote azul'; });
  for (const n of [1, 2]) {
    await salvar(page); await toca(page, '✅ ACRESCENTAR'); await ateOFim(page); await fecha(page);
    const d = await estadia(page, '-C1');
    assert.deepStrictEqual([d.ficha.obsGeral, d.ficha.medObs, d.ficha.alim.obs, d.correcoes], ['Tutora pediu para ver se manca à noite · Trouxe patê novo', 'Dar o comprimido no patê · Só depois de comer', 'Servir com água morna · Pote azul', undefined], 'vez ' + n);
  }
  assert.strictEqual((await av(page, () => window.__pdf)).pop().obs, 'Tutora pediu para ver se manca à noite · Trouxe patê novo', 'a ficha em PDF');
});
prova('Q3', 'a mesma janela com a comida da ficha diferente da estadia: sem ninguém mudar a comida na tela, ACRESCENTAR deixa a da estadia e diz; mudada na tela, entra, com o antes e o depois no aviso e no histórico', async () => {
  const S = casa(); S.estadias['-D1'].ficha.alim.confirmacao = { estado: 'mudou', quem: 'Vet Teste', ts: 9 };
  const page = await abrir(S); await anotaAvisos(page); const antes = await estadia(page, '-D1');
  await planoNaFicha(page, P.duda, '61');
  for (const n of [1, 2]) {
    if (n === 1) { await abreFilhot(page, P.duda); await preenche(page, { pert: 'Caneca' }); assert.deepStrictEqual([(await tela(page)).cafe, (await tela(page)).marca], ['61', 'Plano Teste']); }
    await salvar(page);
    if (n === 1) { assert.ok(/^A comida veio da ficha\. É isso mesmo hoje\?/.test(await cartaz(page)), await cartaz(page)); await toca(page, 'É isso mesmo'); }
    await toca(page, '✅ ACRESCENTAR'); await ateOFim(page); await fecha(page);
    const d = await estadia(page, '-D1');
    assert.deepStrictEqual([d.ficha.alim.refs.fixas, d.ficha.alim.marca, d.ficha.alim.confirmacao, d.correcoes, d.pertences.map((p) => p.nome)], [antes.ficha.alim.refs.fixas, 'Marca Teste', antes.ficha.alim.confirmacao, undefined, ['Caneca']], 'vez ' + n);
    // volta 4 (QA6131V3-01): depois da 1ª vez, a tela já mostra a comida da estadia; não há mais comida de fora para avisar
    assert.strictEqual(/A comida continua a que já estava no check-in: Café da manhã \(08:00\): 50g de ração/.test(await avisos(page)), n === 1, await avisos(page));
    assert.deepStrictEqual([(await tela(page)).cafe, (await tela(page)).marca], ['50', 'Marca Teste']);
    await av(page, () => { window.__av = []; });
  }
  await abreFilhot(page, P.duda); await preenche(page, { comida: '33', conf: 'mudou', pert: null }); await salvar(page); await toca(page, '✅ ACRESCENTAR'); await ateOFim(page);
  const d = await estadia(page, '-D1'), k = (d.correcoes || [])[0] || {};
  assert.deepStrictEqual([d.ficha.alim.refs.fixas.cafe.racao, d.ficha.alim.confirmacao.estado, (d.correcoes || []).length, k.antes && k.antes.ficha.alim.refs.fixas.cafe.racao], ['33', 'mudou', 1, '50']);
  assert.ok(/^Alimentação: .*Café da manhã: 50 g → 33 g de ração/.test(k.mudou[0]) && /A comida mudou: .*50 g → 33 g de ração/.test(await avisos(page)), JSON.stringify([k.mudou, await avisos(page)]));
});
prova('Q3-antiga', 'a mesma janela: a estadia antiga (comida no formato velho) não perde a quantidade; a que tinha a comida em branco recebe a da ficha', async () => {
  const velha = { tipo: 'Ração', marca: 'Marca Velha Teste', unidade: 'gramas', qtd: '35', refeicoes: '2', racaoRefeicoes: { cafe: true, almoco: false, jantar: true } };
  const comida = async (page) => { const a = (await estadia(page, '-D1')).ficha.alim || {}; return [a.marca || '', String(a.qtd || ''), ((((a.refs || {}).fixas || {}).cafe || {}).racao) || '']; };
  for (const [gravada, fim] of [
    [velha, ['Marca Velha Teste', '35', '35']],
    [{ tipo: '', marca: '', unidade: 'gramas', obs: '' }, ['Plano Teste', '61', '61']]]) {
    const S = casa(); S.estadias['-D1'].ficha.alim = gravada;
    const page = await abrir(S); await planoNaFicha(page, P.duda, '61');
    await abreFilhot(page, P.duda); await preenche(page, { pert: 'Caneca' });
    await salvar(page); await toca(page, 'É isso mesmo'); await toca(page, '✅ ACRESCENTAR'); const v = await ateOFim(page);
    assert.deepStrictEqual(await comida(page), fim, JSON.stringify(v));
  }
});
prova('Q3-palavra', 'a mesma janela: «Mudou» tocado na faixa, sem trocar número, vale como a palavra da pessoa, e a comida da tela entra com o histórico; e «É isso mesmo» sobre a comida que não entrou não vai para a ficha', async () => {
  let page = await abrir(); await planoNaFicha(page, P.duda, '61');
  await abreFilhot(page, P.duda); await preenche(page, { conf: 'mudou', pert: 'Caneca' }); await salvar(page); await toca(page, '✅ ACRESCENTAR'); await ateOFim(page);
  let d = await estadia(page, '-D1');
  assert.deepStrictEqual([d.ficha.alim.refs.fixas.cafe.racao, (d.correcoes || []).length], ['61', 1]);
  // a última estadia pela chave é uma já terminada, com outra comida, e a ficha não tem comida combinada
  const S = casa(); S.estadias['-D9'] = JSON.parse(JSON.stringify(Object.assign({}, S.estadias['-D1'], { status: 'finalizada', entrada: '2026-11-01', saida: '2026-11-03' }))); S.estadias['-D9'].ficha.alim.refs.fixas.cafe.racao = '77';
  page = await abrir(S); await abreFilhot(page, P.duda); assert.strictEqual((await tela(page)).cafe, '77', 'a sugestão'); await preenche(page, { pert: 'Caneca' });
  await salvar(page); await toca(page, 'É isso mesmo'); await toca(page, '✅ ACRESCENTAR'); await ateOFim(page);
  d = await estadia(page, '-D1');
  assert.deepStrictEqual([d.ficha.alim.refs.fixas.cafe.racao, await av(page, (p) => !!ciPlanoDaFicha(PELUDINHOS[idxDe(p.n, p.tutor)]), P.duda)], ['50', false]);
});
prova('Q1-outra', 'salvo o ✎ Corrigir, a estadia terminou em outro aparelho e há outra em andamento: o item desmarcado é da primeira, e nada sai da segunda', async () => {
  const page = await abrir();
  await corrigir(page, P.cacau, '-C1'); await preenche(page, { med: 'Sim', saida: '2026-12-24', pert: null }); await salvar(page);
  await ateOFim(page, [['Por que você está mudando?', 'O tutor avisou']]); await fecha(page);
  await av(page, () => { const n = JSON.parse(JSON.stringify(window.__banco.ler('auaulandia/estadias/-C1'))); n._ts = Date.now() + 9; delete n.correcoes; n.pertences = [{ uid: 'z1', k: 'comida', nome: 'Comida', spec: 'saco' }, { uid: 'z2', k: 'cama', nome: 'Cama', spec: 'rosa' }]; return DB.ref('auaulandia/estadias/-C1').update({ status: 'finalizada' }).then(() => DB.ref('auaulandia/estadias/-C9').set(n)).then(() => { Z_MAPAS['auaulandia/estadias'].mapa = window.__banco.ler('auaulandia/estadias'); }); });   // o retrato ao vivo: o banco de mentira não avisa filho por filho
  await vai(page, 3); assert.strictEqual(await av(page, () => __ciEstadiaAtivaNoBanco(ciKey(), ciHosp).then((a) => a && a.id)), '-C9', 'o app já vê a outra estadia');
  // volta 2 (QA6131V2-01): a tela continua sendo a da primeira — é ela que muda, e a segunda não recebe nada
  const outra = await estadia(page, '-C9');
  await quad(page, 'Cama — rosa'); await salvar(page); await toca(page, '✅ ACRESCENTAR'); await toca(page, 'Sim, tirar'); await ateOFim(page);
  assert.deepStrictEqual([await estadia(page, '-C9'), itens(await estadia(page, '-C1'))], [outra, ['c1:Comida saco']]);
});
prova('Q4', '✎ Corrigir uma estadia sem o campo do banho: só a saída entra no histórico; sem mudar nada, «NADA MUDOU»', async () => {
  const page = await abrir();
  await corrigir(page, P.duda, '-D1'); await preenche(page, { med: null, pert: null }); await salvar(page);
  assert.ok(/^NADA MUDOU/.test(await cartaz(page)), await cartaz(page)); await fecha(page);
  await av(page, () => { document.getElementById('ciSaida').value = '2026-12-24'; }); await salvar(page); await toca(page, 'O tutor avisou'); await ateOFim(page);
  const m = (await estadia(page, '-D1')).correcoes[0].mudou; assert.ok(m.length === 1 && /^Saída: /.test(m[0]), JSON.stringify(m));
});
prova('Q5', '✎ Corrigir uma estadia lançada sem comida: a comida da ficha vira pergunta antes de gravar; «Vou ajustar» não grava', async () => {
  const S = casa(); delete S.estadias['-H1'].ficha.alim;
  const page = await abrir(S); await planoNaFicha(page, P.hugo, '88');
  await corrigir(page, P.hugo, '-H1'); await preenche(page, { med: null, saida: '2026-12-24', pert: null }); await salvar(page);
  assert.ok(/^A comida veio da ficha\. É isso mesmo hoje\?.*88g/.test(await cartaz(page)), await cartaz(page));
  await toca(page, 'Vou ajustar'); assert.deepStrictEqual([(await estadia(page, '-H1')).saida, (await tela(page)).preso], ['2026-12-22', false]);
  await salvar(page); await toca(page, 'É isso mesmo'); await toca(page, 'O tutor avisou'); await ateOFim(page);
  const d = await estadia(page, '-H1'); assert.deepStrictEqual([d.saida, d.ficha.alim.refs.fixas.cafe.racao, d.ficha.alim.confirmacao.estado], ['2026-12-24', '88', 'confirmado']);
});
prova('Q6', 'o orçamento antigo, sem chave de FILHOt: as datas valem só para o primeiro FILHOt aberto', async () => {
  const page = await abrir();
  await av(page, () => { ORC_LISTA_CACHE = Object.assign(ORC_LISTA_CACHE || {}, { o2: { pets: [{ nome: 'Fulano Sem Ficha Teste', tutor: 'Zé Teste', key: '' }], entrada: '2026-12-20', saida: '2026-12-31', tutor: 'Zé Teste' } }); ciSalvoAgora = true; return orcAbrirCheckin('o2'); }); await vai(page, 3);
  const saidas = []; for (const p of [P.bidu, P.amora, P.luna2]) { await abreFilhot(page, p); saidas.push((await tela(page)).saida); }
  assert.deepStrictEqual(saidas, ['2026-12-31', '', '']);
});
prova('Q7', 'a 375 px, a escolha dos pertences no SUBSTITUIR aparece inteira, sem rolar; o cartão vermelho não diz mais que o motivo é obrigatório ali', async () => {
  const page = await abrir();
  await abreFilhot(page, P.cacau); await preenche(page, { med: 'Sim', conf: 'confirmado', pert: null }); await salvar(page); await toca(page, '✎ SUBSTITUIR');
  const m = await av(page, () => { const s = document.getElementById('zCampoTextoSel').getBoundingClientRect(), c = document.getElementById('zCampoTexto').getBoundingClientRect(), ok = document.getElementById('zCampoOk').getBoundingClientRect(); return [c.top, s.bottom, ok.top, ok.bottom].map(Math.round); });
  assert.ok(m[0] > 0 && m[1] <= m[2] && m[3] <= 667, 'campo, escolha e botão: ' + JSON.stringify(m)); await fecha(page);
  await corrigir(page, P.duda, '-D1'); const q = (await tela(page)).quadro; assert.ok(!/obrigatório|dois campos/i.test(q) && /eu pergunto ao salvar/.test(q), q);
});
prova('Q8', 'a saída de hoje não é passado: a pergunta da saída não aparece', async () => {
  const page = await abrir();
  await abreFilhot(page, P.bidu); await preenche(page, { saida: DIA }); await salvar(page); const v = await ateOFim(page);
  assert.ok(v.length && !v.some((x) => /no passado/.test(x)), JSON.stringify(v)); assert.strictEqual((await doNome(page, P.bidu))[0].saida, DIA);
});

// ================================================================== AC14 e AC15
// ================================================================== os achados do QA, volta 2 (QA6131V2-01 a 06)
const POTES = [{ uid: 'd1', k: 'outro', nome: 'Pote' }, { uid: 'd2', k: 'cama', nome: 'Cama', spec: 'rosa' }];
const fimR = async (page) => { const v = await ateOFim(page, [['Por que você está mudando?', 'O tutor avisou'], ['A saída está no passado', 'Salvar assim mesmo']]); return v; };
// o caminho da casa: Hóspedes › «Corrigir comida, remédio, datas ou pertences», na estadia da Duda, tirando a Cama
async function corrigeTerminada(page) {
  await av(page, () => { EST_TODAS = window.__banco.ler('auaulandia/estadias'); hospCorrigirInformacao('-D1'); }); await vai(page, 6);
  assert.deepStrictEqual([(await tela(page)).modo[0], await quads(page)], ['-D1', ['[x] Pote', '[x] Cama — rosa']]);
  await preenche(page, { med: null, pert: null }); await quad(page, 'Cama — rosa'); await salvar(page); await fimR(page); await fecha(page);
  assert.deepStrictEqual([itens(await estadia(page, '-D1')), await quads(page)], [['d1:Pote'], ['[x] Pote']]);
}
// o 2º Salvar até a janela (com a saída no passado, a pergunta dela vem antes)
async function ateAJanela(page) { await salvar(page); for (const [q, b] of [['A saída está no passado', 'Salvar assim mesmo'], ['Ele veio sem nenhum pertence', 'Sim, veio sem nada']]) if ((await cartaz(page)).indexOf(q) === 0) await toca(page, b, 5); return cartaz(page); }
for (const [nome, op] of [['finalizada', { status: 'finalizada' }], ['passada', { saida: '2026-12-19' }]]) {
  prova('R1-' + nome, 'corrigida a estadia que já terminou, o Salvar seguinte na mesma tela pergunta e vai para a mesma estadia, com e sem item desmarcado; nunca nasce outra sem a pessoa pedir', async () => {
    const S = casa(); Object.assign(S.estadias['-D1'], { pertences: POTES }, op);
    const page = await abrir(S); const total = Object.keys(S.estadias).length, antes = await estadia(page, '-D1');
    await corrigeTerminada(page);
    // sem mexer em nada: pergunta, e Cancelar não grava
    let c = await ateAJanela(page); assert.ok(/JÁ TERMINOU/.test(c) && !/JÁ ESTÁ HOSPEDADO|em curso|desmarcou/.test(c), c || '(nenhum cartaz)');
    const parada = await estadiasDe(page); await toca(page, 'Cancelar'); assert.deepStrictEqual([await estadiasDe(page), (await tela(page)).preso], [parada, false]);
    // o Pote desmarcado sai dela, com a pergunta e o registro
    await quad(page, 'Pote'); c = await ateAJanela(page); assert.ok(/JÁ TERMINOU/.test(c) && /Você desmarcou: Pote\./.test(c), c);
    await toca(page, '✅ ACRESCENTAR'); assert.ok(/Sai do check-in: Pote\. Não veio\?/.test(await cartaz(page)), await cartaz(page)); await toca(page, 'Sim, tirar'); await fimR(page); await fecha(page);
    const d = await estadia(page, '-D1'), u = d.correcoes[d.correcoes.length - 1];
    assert.deepStrictEqual([itens(d), u.motivo, u.mudou, d.status, d.entrada, d.saida, Object.keys(await estadiasDe(page)).length], [[], 'O item anotado não veio hoje', ['Pertences: saiu «Pote»'], antes.status, antes.entrada, antes.saida, total]);
    // SUBSTITUIR também vai para ela
    await escreve(page, 'Caneca'); await ateAJanela(page); await toca(page, '✎ SUBSTITUIR'); await av(page, (m) => { document.getElementById('zCampoTexto').value = m; }, MOTIVO); await toca(page, 'Substituir'); await fimR(page); await fecha(page);
    assert.deepStrictEqual([(await estadia(page, '-D1')).pertences.map((p) => p.nome), Object.keys(await estadiasDe(page)).length], [['Caneca'], total]);
    // quem voltou de verdade: a tela recomeça como check-in novo, sem as datas, o recado e os itens da que acabou; e só ele cria outra
    await ateAJanela(page); await toca(page, 'Ele voltou: abrir um check-in novo'); const t = await tela(page);
    assert.deepStrictEqual([t.nome, t.modo, t.entrada, t.saida, t.obs, await quads(page), Object.keys(await estadiasDe(page)).length], ['Duda Teste', [null, null], DIA, '', ['', '', ''], ['[ ] Caneca'], total]);
    await preenche(page, { saida: '2026-12-26', conf: 'confirmado', pert: 'Bola verde' }); await salvar(page); await fimR(page);
    assert.deepStrictEqual((await doNome(page, P.duda)).filter((e) => e.id !== '-D1').map((e) => [e.status, e.entrada, e.saida, e.pertences.map((p) => p.nome + (p.spec ? ' ' + p.spec : ''))]), [['ativa', DIA, '2026-12-26', ['Bola verde']]]);
  });
}
prova('R1-novo', 'o check-in novo salvo com a saída no passado: tocar em Salvar de novo pergunta, e não cria outra estadia', async () => {
  const page = await abrir(); await abreFilhot(page, P.bidu); await preenche(page, { saida: '2026-12-19' }); await av(page, () => { document.getElementById('ciEntrada').value = '2026-12-17'; });
  await salvar(page); await toca(page, 'Salvar assim mesmo'); await ateOFim(page); await fecha(page);
  assert.ok(/JÁ TERMINOU/.test(await ateAJanela(page)), await cartaz(page)); await toca(page, '✅ ACRESCENTAR'); await ateOFim(page);
  assert.strictEqual((await doNome(page, P.bidu)).length, 1);
});
prova('R1-atual', 'corrigida a estadia antiga de quem está hospedado agora: o Salvar seguinte continua na antiga, e a de agora fica igual byte a byte', async () => {
  const S = casa(); S.estadias['-D1'] = Object.assign(S.estadias['-D1'], { status: 'finalizada', entrada: '2026-11-01', saida: '2026-11-03', pertences: POTES });
  S.estadias['-D5'] = est(P.duda, { entrada: '2026-12-19', saida: '2026-12-24', ficha: { medEmUso: 'Não', obsGeral: 'Recado de agora', alim: alim('77') }, pertences: [{ uid: 'k1', k: 'outro', nome: 'Pote' }] });
  const page = await abrir(S); const agora = await estadia(page, '-D5'); await corrigeTerminada(page);
  await quad(page, 'Pote'); const c = await ateAJanela(page); assert.ok(/JÁ TERMINOU/.test(c) && /01\/11\/2026/.test(c), c);
  await toca(page, '✅ ACRESCENTAR'); await toca(page, 'Sim, tirar'); await fimR(page); await fecha(page);
  assert.deepStrictEqual([await estadia(page, '-D5'), itens(await estadia(page, '-D1'))], [agora, []]);
  // o check-in novo com ele hospedado: a tela em branco mostra o quadro de sempre
  await ateAJanela(page); await toca(page, 'Ele voltou: abrir um check-in novo', 5); const t = await tela(page); assert.ok(/já está hospedado desde 19\/12\/2026/.test(t.quadro) && t.obs[0] === '', JSON.stringify(t));
  assert.deepStrictEqual([await estadia(page, '-D5'), (await doNome(page, P.duda)).length], [agora, 2]);
});
prova('R1-excluida', 'a estadia da tela foi excluída em outro aparelho: o Salvar seguinte não mexe nela', async () => {
  const S = casa(); Object.assign(S.estadias['-D1'], { pertences: POTES, status: 'finalizada' });
  const page = await abrir(S); await corrigeTerminada(page); await av(page, () => DB.ref('auaulandia/estadias/-D1').update({ status: 'cancelada' })); const antes = await estadia(page, '-D1');
  await quad(page, 'Pote'); await salvar(page); const v = await fimR(page); assert.ok(!v.some((x) => /JÁ TERMINOU/.test(x)), JSON.stringify(v)); assert.deepStrictEqual(await estadia(page, '-D1'), antes);
});
prova('R1-tela', 'a janela da hospedagem que já terminou a 375 px: sem rolagem lateral, botões de 44 px ou mais, tudo dentro da tela, e o item desmarcado à vista sem rolar', async () => {
  const S = casa(); Object.assign(S.estadias['-D1'], { pertences: POTES, status: 'finalizada' });
  const page = await abrir(S); await corrigeTerminada(page); await quad(page, 'Pote'); await ateAJanela(page);
  const m = await av(page, () => { const b = Array.from(document.querySelectorAll('#zEscolhaBts button')).map((x) => x.getBoundingClientRect()); return { n: b.length, baixo: Math.min(...b.map((x) => x.height)), fundo: Math.max(...b.map((x) => x.bottom)), lado: document.documentElement.scrollWidth, topo: Math.min(...b.map((x) => x.top)), aviso: Array.from(document.querySelectorAll('#zAlertaoBox div')).filter((x) => /^Você desmarcou/.test(x.textContent)).pop().getBoundingClientRect().bottom }; });
  if (process.env.FOTO211) await page.screenshot({ path: process.env.FOTO211 });
  assert.ok(m.n === 4 && m.baixo >= 44 && m.fundo <= 667 && m.lado <= 375 && m.aviso <= m.topo, JSON.stringify(m));
});
prova('R1-leitura', 'a leitura da estadia da tela que não responde: o app diz que não conseguiu conferir, e não cria outra calado', async () => {
  const S = casa(); Object.assign(S.estadias['-D1'], { pertences: POTES, status: 'finalizada' });
  const page = await abrir(S); await corrigeTerminada(page); await av(page, () => segurar('^auaulandia/estadias/-D1#once')); await quad(page, 'Pote'); await salvar(page, 22);
  assert.ok(/^NÃO CONSEGUI CONFERIR/.test(await cartaz(page)), await cartaz(page) || '(nenhum cartaz)'); await toca(page, 'Cancelar');
  assert.deepStrictEqual([(await doNome(page, P.duda)).length, (await tela(page)).preso], [1, false]);
});
prova('R2', 'o recado apagado ou trocado na tela que acabou de salvar (e no Acrescentar) fica no histórico, com o antes, e no aviso; o recado que não mudou não entra', async () => {
  for (const [abre, depois] of [[corrigir, true], [acrescentar, false]]) {
    const page = await abrir(); await anotaAvisos(page); await abre(page, P.cacau, '-C1'); await preenche(page, { med: 'Sim', saida: '2026-12-24', pert: null });
    if (depois) { await salvar(page); await fimR(page); await fecha(page); }
    const n = ((await estadia(page, '-C1')).correcoes || []).length;
    await av(page, () => { window.__av = []; ciPor('ciObsGeral', ''); ciPor('ciMedObs', 'Dar no queijo'); }); await salvar(page); if (depois) await toca(page, '✅ ACRESCENTAR'); await ateOFim(page); await fecha(page);
    const d = await estadia(page, '-C1'), k = (d.correcoes || [])[n] || {}, quer = ['Observações da estadia: «Tutora pediu para ver se manca à noite» → apagado', 'Observação da medicação: «Dar o comprimido no patê» → «Dar no queijo»'];
    assert.deepStrictEqual([d.ficha.obsGeral, d.ficha.medObs, (d.correcoes || []).length, k.mudou, k.quem, k.antes && k.antes.ficha.obsGeral], ['', 'Dar no queijo', n + 1, [quer.join('; ')], await av(page, () => quemSou()), 'Tutora pediu para ver se manca à noite']);
    assert.ok((await avisos(page)).indexOf('O recado mudou: ' + quer.join('; ') + '.') >= 0, await avisos(page));
  }
});
prova('R3', 'a janela «já está hospedado» diz o item desmarcado e o caminho para tirar; sem item desmarcado, não diz', async () => {
  const page = await abrir(); await corrigir(page, P.cacau, '-C1'); await preenche(page, { med: 'Sim', saida: '2026-12-24', pert: null }); await salvar(page); await fimR(page); await fecha(page);
  await salvar(page); assert.ok(/JÁ ESTÁ HOSPEDADO/.test(await cartaz(page)) && !/desmarcou/.test(await cartaz(page)), await cartaz(page)); await toca(page, 'Cancelar');
  await quad(page, 'Cama — rosa'); await salvar(page); assert.ok(/JÁ ESTÁ HOSPEDADO Você desmarcou: Cama — rosa\. Para tirar, toque em ACRESCENTAR: eu pergunto antes\./.test(await cartaz(page)), await cartaz(page));
});
prova('R4', '«quanto trouxe» trocado pela janela: o aviso diz que o número é o total e não soma; o que estava em branco não ganha esse aviso', async () => {
  for (const [gravado, diz] of [['500', true], ['', false]]) {
    const S = casa(); S.estadias['-D1'].ficha.alim.trazida = gravado; const page = await abrir(S); await anotaAvisos(page);
    await abreFilhot(page, P.duda); await preenche(page, { conf: 'confirmado', pert: 'Caneca' }); await av(page, () => ciPor('ciAlimTraz', '300')); await salvar(page); await toca(page, '✅ ACRESCENTAR'); await ateOFim(page);
    assert.deepStrictEqual([(await estadia(page, '-D1')).ficha.alim.trazida, /«quanto trouxe» é o total da estadia: o app não soma/.test(await avisos(page))], ['300', diz], await avisos(page));
  }
});
prova('R5', '✎ Corrigir uma estadia sem o campo do banho, ligando o banho: o histórico mostra o tipo e a hora; e os recados aparecem com o nome que está na tela', async () => {
  const page = await abrir(); await corrigir(page, P.duda, '-D1'); await preenche(page, { med: null, pert: null });
  await av(page, () => { setSeg('ciBanho', 'Sim'); ciBanhoChange(); ciPor('ciBanhoTipo', 'Hidratação Teste'); ciPor('ciBanhoHora', '16:00'); ciPor('ciObsGeral', 'Recado certo'); ciPor('ciMedObs', 'Com patê'); });
  await salvar(page); await toca(page, 'O tutor avisou'); await ateOFim(page);
  const d = await estadia(page, '-D1'), m = d.correcoes[0].mudou, tem = (re) => m.some((x) => re.test(x));
  assert.deepStrictEqual([d.ficha.spa.tipo, d.ficha.spa.horario, tem(/^spa: .*Hidratação Teste.*16:00/), tem(/^Banho na saída: .*Sim/), tem(/^Observações da estadia: "Recado da Duda" → "Recado certo"/), tem(/^Observação da medicação: .*Com patê/), tem(/obsGeral|medObs|^banho/)], ['Hidratação Teste', '16:00', true, true, true, true, false], JSON.stringify(m));
});
// ================================================================== os achados do QA, volta 3 (QA6131V3-01, 03, 06 e 07)
const naTela = (page) => av(page, () => ({ entrada: val('ciEntrada'), saida: val('ciSaida'), obs: [val('ciObsGeral'), val('ciMedObs'), val('ciAlimObs')], traz: val('ciAlimTraz'), cafe: ciRefs.cafe.racao, marca: val('ciAlimMarca'), conf: CI_ALIM_CONF, sem: !!CI_ALIM_SEM_RACAO, banho: [segVal('ciBanho'), val('ciBanhoTipo'), val('ciBanhoHora')], coleira: ciColeiraTexto(ciColeiraDaTela()) }));
const noBanco = (e) => { const a = e.ficha.alim, s = e.ficha.spa || {}, c = e.ficha.coleira || {}; return { entrada: e.entrada, saida: e.saida, obs: [e.ficha.obsGeral, e.ficha.medObs, a.obs], traz: a.trazida, cafe: a.refs.fixas.cafe.racao, marca: a.marca, conf: (a.confirmacao || {}).estado || '', sem: !!(e.alimentacao && e.alimentacao.sem_racao), banho: [s.banho || '', s.tipo || '', s.horario || ''], coleira: !c.tem ? '' : c.tem === 'Sim' ? 'Sim — ' + c.qual : c.tem }; };
// o Salvar pela janela «JÁ ESTÁ HOSPEDADO» (ou «JÁ TERMINOU»), até o fim
async function salvaPelaJanela(page, botao) {
  await salvar(page); if (/É isso mesmo hoje/.test(await cartaz(page))) await toca(page, 'É isso mesmo');
  assert.ok(/JÁ ESTÁ HOSPEDADO|JÁ TERMINOU/.test(await cartaz(page)), await cartaz(page) || '(nenhum cartaz)'); await toca(page, botao);
  if (botao[0] === '✎') { await av(page, (m) => { document.getElementById('zCampoTexto').value = m; }, MOTIVO); await toca(page, 'Substituir'); }
  await ateOFim(page, [['Tirar do check-in?', 'Sim, tirar']]); await fecha(page); await vai(page, 2); await fecha(page);
}
const ACR = '✅ ACRESCENTAR', SUB = '✎ SUBSTITUIR';
const RECADOS = ['ciObsGeral', 'ciMedObs', 'ciAlimObs'];
for (const [nome, primeiro, segundo] of [['acr-acr', ACR, ACR], ['acr-sub', ACR, SUB], ['sub-acr', SUB, ACR], ['sub-sub', SUB, SUB]]) {
  prova('S1-recado-' + nome, 'salvo pela janela, a tela mostra os três recados que ficaram gravados; trocados e depois apagados ali, o Salvar seguinte grava o que está na tela, com o antes no histórico e no aviso', async () => {
    const page = await abrir(); await anotaAvisos(page);
    await abreFilhot(page, P.cacau); await preenche(page, { med: 'Sim', conf: 'confirmado', pert: 'Caneca', obs: 'Dar às 8 em ponto' }); await av(page, () => { ciPor('ciMedObs', 'Remédio às 8 em ponto'); ciPor('ciAlimObs', 'Comida às 8 em ponto'); });
    await salvaPelaJanela(page, primeiro);
    let d = await estadia(page, '-C1');
    const soma = primeiro === ACR ? ['Tutora pediu para ver se manca à noite · Dar às 8 em ponto', 'Dar o comprimido no patê · Remédio às 8 em ponto', 'Servir com água morna · Comida às 8 em ponto'] : ['Dar às 8 em ponto', 'Remédio às 8 em ponto', 'Comida às 8 em ponto'];
    assert.deepStrictEqual([noBanco(d).obs, (await naTela(page)).obs], [soma, soma]);
    let antes = soma;
    for (const depois of [['Dar às 10 em ponto', 'Remédio às 10 em ponto', 'Comida às 10 em ponto'], ['', '', '']]) {
      const n = (d.correcoes || []).length; await av(page, ([ids, v]) => { window.__av = []; ids.forEach((id, i) => ciPor(id, v[i])); }, [RECADOS, depois]);
      await salvaPelaJanela(page, segundo); d = await estadia(page, '-C1');
      const novo = (d.correcoes || []).slice(n), hist = JSON.stringify(novo.map((x) => x.mudou)), aviso = await avisos(page);
      assert.deepStrictEqual([noBanco(d).obs, (await naTela(page)).obs, novo.length > 0], [depois, depois, true], hist);
      assert.deepStrictEqual([novo[0].antes.ficha.obsGeral, novo[0].antes.ficha.medObs, novo[0].antes.ficha.alim.obs], antes);
      for (const t of antes) { assert.ok(hist.indexOf(t.slice(0, 30)) >= 0, 'histórico sem «' + t + '»: ' + hist); assert.ok(aviso.indexOf(t.slice(0, 30)) >= 0, 'aviso sem «' + t + '»: ' + aviso); }
      antes = depois;
    }
  });
}
prova('S1-campos', 'salvo pela janela com a tela em branco, cada campo mostra o que está gravado; salvar de novo sem mexer não muda nada; trocado e apagado, grava o que está na tela, com histórico e aviso', async () => {
  const page = await abrir(); await anotaAvisos(page); await planoNaFicha(page, P.cacau, '61'); const gravada = noBanco(await estadia(page, '-C1'));
  await abreFilhot(page, P.cacau); await preenche(page, { med: 'Sim', pert: 'Caneca' }); await salvaPelaJanela(page, ACR);
  assert.deepStrictEqual([noBanco(await estadia(page, '-C1')), await naTela(page)], [gravada, gravada], 'a tela é a da estadia');
  // (a lista vazia de refeições extras, que a tela sempre grava, não é mudança)
  const inteira = async () => { const e = semVolta(await estadia(page, '-C1')), x = e.ficha.alim.refs; if (x.extras && !x.extras.length) delete x.extras; return e; };
  const parada = await inteira(); await salvaPelaJanela(page, ACR);
  assert.deepStrictEqual([await inteira(), (await estadia(page, '-C1')).correcoes], [parada, undefined], 'sem mexer, nada muda');
  // trocado (a comida mexida pede a palavra do tutor de novo: AC8-plano)
  await av(page, () => { window.__av = []; ciPor('ciSaida', '2026-12-26'); ciPor('ciAlimTraz', '300'); ciPor('ciBanhoTipo', 'Banho Novo Teste'); ciPor('ciBanhoHora', '16:00'); ciColeiraAplicar({ tem: 'Sim', qual: 'Coleira Nova' }); ciAlimSemRacaoAlternar(); ciRefSet('cafe', 'racao', '33'); });
  await salvaPelaJanela(page, ACR);
  const quer = Object.assign({}, gravada, { saida: '2026-12-26', traz: '300', cafe: '33', conf: '', banho: ['Sim', 'Banho Novo Teste', '16:00'], coleira: 'Sim — Coleira Nova', sem: false });
  let d = await estadia(page, '-C1'), hist = JSON.stringify(d.correcoes.map((x) => x.mudou)), aviso = await avisos(page);
  assert.deepStrictEqual([noBanco(d), await naTela(page)], [quer, quer]);
  for (const [onde, t] of [['histórico', hist], ['aviso', aviso]]) for (const re of [/Saída: 23\/12\/2026 → 26\/12\/2026/, /Quanto trouxe de ração: 900 → 300/, /60 g → 33 g de ração/, /Banho na saída: Sim, Hidratação Teste, 14:30 → Sim, Banho Novo Teste, 16:00/, /Coleira.*: Sim — Coleira Teste → Sim — Coleira Nova/, /desmarcou «sem ração/]) assert.ok(re.test(t), onde + ' sem ' + re + ': ' + t);
  assert.strictEqual(d.correcoes[0].antes.saida, '2026-12-23');
  // apagado ou trocado para «Não», e a volta: o banho mudado duas vezes na mesma tela vale nas duas
  for (const banho of ['Não', 'Sim']) {
    const n = d.correcoes.length; await av(page, (b) => { window.__av = []; ciPor('ciSaida', b === 'Não' ? '' : '2026-12-27'); ciPor('ciAlimTraz', ''); setSeg('ciBanho', b); ciBanhoChange(); }, banho);
    await salvaPelaJanela(page, ACR); d = await estadia(page, '-C1'); const b = noBanco(d);
    assert.deepStrictEqual([b.saida, b.traz, b.banho[0], d.correcoes.length > n, /Banho na saída: /.test(await avisos(page))], [banho === 'Não' ? '' : '2026-12-27', '', banho, true, true], await avisos(page));
  }
  // o pertence que entrou pela janela: desmarcado, sai com a pergunta
  await quad(page, 'Caneca'); await salvaPelaJanela(page, ACR); assert.deepStrictEqual(itens(await estadia(page, '-C1')), ['c1:Comida saco', 'c2:Cama rosa']);
});
prova('S1-gravando', 'o que a pessoa mexe na tela enquanto o Salvar da janela ainda grava continua mexido, e o resto passa a mostrar o gravado', async () => {
  const page = await abrir(); await abreFilhot(page, P.cacau); await preenche(page, { med: 'Sim', conf: 'confirmado', pert: null });
  await salvar(page); await av(page, () => segurar('^auaulandia/estadias/-C1#update')); await toca(page, ACR);
  await av(page, () => { ciPor('ciMedObs', 'Escrito enquanto gravava'); ciPor('ciSaida', '2026-12-28'); setSeg('ciBanho', 'Não'); ciBanhoChange(); ciRefSet('cafe', 'racao', '44'); });
  assert.ok(await av(page, () => soltar()) > 0, 'segurou'); await vai(page, 4); await ateOFim(page); await fecha(page);
  const t = await naTela(page); assert.deepStrictEqual([t.obs, t.saida, t.banho[0], t.cafe, t.traz, t.coleira], [['Tutora pediu para ver se manca à noite', 'Escrito enquanto gravava', 'Servir com água morna'], '2026-12-28', 'Não', '44', '900', 'Sim — Coleira Teste']);
  await salvaPelaJanela(page, ACR); const b = noBanco(await estadia(page, '-C1')); assert.deepStrictEqual([b.obs[1], b.saida, b.banho[0], b.cafe], ['Escrito enquanto gravava', '2026-12-28', 'Não', '44']);
});
prova('S1-banho', 'o banho trocado para «Não», salvo, e trocado de volta para «Sim» na mesma tela do ✎ Corrigir: o segundo Salvar grava o que está na tela', async () => {
  const page = await abrir(); await corrigir(page, P.cacau, '-C1'); await preenche(page, { med: 'Sim', pert: null }); const banho = (b) => av(page, (x) => { setSeg('ciBanho', x); ciBanhoChange(); }, b);
  await banho('Não'); await salvar(page); await fimR(page); await fecha(page); assert.strictEqual((await estadia(page, '-C1')).ficha.spa.banho, 'Não');
  await banho('Sim'); await salvaPelaJanela(page, ACR); assert.deepStrictEqual(noBanco(await estadia(page, '-C1')).banho, ['Sim', 'Hidratação Teste', '14:30']);
});
prova('S3', 'corrigir a hospedagem que já terminou não abre «VAI FALTAR» nem cria cobrança em «Pendências com o tutor»; a que está em andamento continua criando', async () => {
  for (const [op, n] of [[{ status: 'finalizada', entrada: '2026-11-01', saida: '2026-11-04' }, 0], [{ entrada: '2026-12-15', saida: '2026-12-19' }, 0], [{ status: 'finalizada' }, 0], [{}, 1]]) {
    const S = casa(); Object.assign(S.estadias['-D1'], op); S.estadias['-D1'].ficha.alim.trazida = '100';
    const page = await abrir(S); await anotaAvisos(page); await corrigir(page, P.duda, '-D1'); await preenche(page, { med: null, pert: null, obs: 'Outro recado' }); await salvar(page); await toca(page, 'O tutor avisou'); await ateOFim(page); await vai(page, 6);
    const c = Object.values((await ler(page, 'auaulandia/avisos-racao')) || {}).filter((x) => x.estadiaId === '-D1');
    assert.deepStrictEqual([(await estadia(page, '-D1')).ficha.obsGeral, c.length, /VAI FALTAR/.test(await avisos(page))], ['Outro recado', n, n > 0], JSON.stringify(op) + await avisos(page));
  }
});
prova('S6-saida', 'na tela da estadia salva que já terminou, sem mudar a data, o Salvar não pergunta «A saída está no passado»; mudada para outro dia que passou, pergunta; excluída a estadia, pergunta antes de criar outra', async () => {
  const nova = async (op) => { const S = casa(); Object.assign(S.estadias['-D1'], { pertences: POTES }, op); const page = await abrir(S); await corrigeTerminada(page); return page; };
  for (const op of [{ status: 'finalizada', saida: '2026-12-19' }, { saida: '2026-12-19' }]) {
    const page = await nova(op); await salvar(page); assert.ok(/JÁ TERMINOU/.test(await cartaz(page)), await cartaz(page)); await toca(page, 'Cancelar');
    await av(page, () => ciPor('ciSaida', '2026-12-18')); await salvar(page); assert.ok(/^A saída está no passado \(18\/12\)/.test(await cartaz(page)), await cartaz(page));
  }
  const page = await nova({ saida: '2026-12-19' }); await av(page, () => DB.ref('auaulandia/estadias/-D1').update({ status: 'cancelada' })); const total = Object.keys(await estadiasDe(page)).length;
  await salvar(page); assert.ok(/^A saída está no passado \(19\/12\)/.test(await cartaz(page)), await cartaz(page)); assert.deepStrictEqual([(await tela(page)).preso, Object.keys(await estadiasDe(page)).length], [false, total]);
  await toca(page, 'Salvar assim mesmo', 5); await fimR(page); assert.strictEqual(Object.keys(await estadiasDe(page)).length, total + 1);
  // o banco não respondeu sobre a estadia da tela: «Salvar assim mesmo» também pergunta da data antes de criar
  const p2 = await nova({ saida: '2026-12-19' }), n2 = Object.keys(await estadiasDe(p2)).length; await av(p2, () => segurar('^auaulandia/estadias/-D1#once')); await salvar(p2, 22);
  await toca(p2, 'Salvar assim mesmo'); assert.ok(/^A saída está no passado \(19\/12\)/.test(await cartaz(p2)), await cartaz(p2)); assert.strictEqual(Object.keys(await estadiasDe(p2)).length, n2);
});
prova('S6-voltou', '«Ele voltou: abrir um check-in novo» com a tela rolada: volta ao alto, com o nome do FILHOt à vista', async () => {
  const S = casa(); Object.assign(S.estadias['-D1'], { pertences: POTES, status: 'finalizada' }); const page = await abrir(S); await corrigeTerminada(page);
  await av(page, () => document.getElementById('ciBtnSalvar').scrollIntoView({ block: 'center', behavior: 'instant' })); const rolada = await av(page, () => scrollY); await ateAJanela(page); await toca(page, 'Ele voltou: abrir um check-in novo', 1);
  const m = await av(page, () => { const r = document.getElementById('ciNome').getBoundingClientRect(), t = document.elementFromPoint(r.left + 5, r.top + r.height / 2); return [scrollY, r.top >= 0 && r.bottom <= innerHeight, !!t && document.getElementById('ciNome').contains(t), document.getElementById('ciNome').textContent]; });
  assert.ok(rolada > 600, 'estava rolada: ' + rolada); assert.deepStrictEqual(m, [0, true, true, 'Duda Teste']);
});
prova('S7', '«Ele voltou» tocado com a tela já em outro FILHOt: a tela do outro e o que foi escrito nela ficam como estão', async () => {
  const S = casa(); Object.assign(S.estadias['-D1'], { pertences: POTES, status: 'finalizada' }); const page = await abrir(S); await corrigeTerminada(page);
  await av(page, () => segurar('^auaulandia/estadias/-D1#once')); await salvar(page, 2); await abreFilhot(page, P.bidu); await av(page, () => ciPor('ciObsGeral', 'Texto do Bidu')); await escreve(page, 'Bola do Bidu');
  assert.ok(await av(page, () => soltar()) > 0, 'segurou'); await vai(page, 4); assert.ok(/ESTA HOSPEDAGEM DE Duda Teste JÁ TERMINOU/.test(await cartaz(page)), await cartaz(page)); const antes = await estadiasDe(page);
  await toca(page, 'Ele voltou: abrir um check-in novo'); assert.ok(/^ABRA O CHECK-IN DE NOVO/.test(await cartaz(page)), await cartaz(page));
  const t = await tela(page); assert.deepStrictEqual([t.nome, t.obs[0], await av(page, () => val('ciPertTexto')), await estadiasDe(page)], ['Bidu Teste', 'Texto do Bidu', 'Bola do Bidu', antes]);
});
prova('AC14', 'a pergunta do motivo a 375 px: sem rolagem lateral, botões de 44 px ou mais, tudo dentro da tela', async () => {
  const page = await abrir();
  await corrigir(page, P.duda, '-D1'); await preenche(page, { saida: '2026-12-27', med: null, pert: null }); await salvar(page);
  await toca(page, 'Outro motivo');
  const m = await av(page, () => { const b = document.getElementById('zAlertaoBox'); return { lado: document.documentElement.scrollWidth <= window.innerWidth, botoes: Array.from(b.querySelectorAll('button,input')).filter((x) => x.offsetParent).map((x) => { const r = x.getBoundingClientRect(); return [x.textContent.trim() || x.id, Math.round(r.height), r.left >= 0 && r.right <= 375]; }), alto: b.firstElementChild.getBoundingClientRect().height <= window.innerHeight }; });
  assert.ok(m.lado && m.alto, JSON.stringify(m));
  assert.ok(m.botoes.length >= 6 && m.botoes.every((x) => x[1] >= 44 && x[2]), JSON.stringify(m.botoes));
});
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
function fonte(nome) { const m = new RegExp('\\n  (async )?function ' + nome + '\\(').exec(html); return m ? html.slice(m.index + 1, html.indexOf('\n  }\n', m.index + 1) + 4) : ''; }
const GUARDAS = { medDiffAcao: '700d1ca00fb64e98', motivoQuatroPalavras: 'a7175e01c364fd3c', mcrTravaAgenda: 'fc243a86aceb7e89', mcrReguaDaAgenda: 'd3b0dd820a086d91', ciMedMarcarParou: '26db070792e31d2a', ciMedTravar: '33e398e622109349', ciMedPreparar: '3e4cf011bdf841af', ciMedConferirTela: '6c99e03de2994cca', medAgendaRecusaDaTela: 'd45647d85ecf465c', pendAvisarChegada: 'fe2bf78d579085f7', '#v-daycare': 'fc497126c2f1117c' };
prova('AC15', 'a régua do remédio, a régua do motivo, a trava da agenda e a tela do Day Care são as do master (sha)', async () => {
  const agora = {}; Object.keys(GUARDAS).forEach((n) => { agora[n] = n === '#v-daycare' ? sha(html.slice(html.indexOf('id="v-daycare"'), html.indexOf('id="v-daycare"') + 20000)) : sha(fonte(n)); });
  assert.deepStrictEqual(agora, GUARDAS);
});

// ================================================================== rodar
(async () => {
  let ok = 0, falhou = 0, pulou = 0; const nomes = [];
  const escolhidas = fila.filter((p) => !FILTRO.length || FILTRO.some((f) => p.id.indexOf(f) === 0));
  if (chromium) NAVEGADOR = await chromium.launch();
  for (const p of escolhidas) {
    if (!NAVEGADOR) { pulou += 1; console.log('  - ' + p.id + ' PULADO (sem Playwright)'); continue; }
    const t0 = Date.now();
    try { await p.fn(); ok += 1; console.log('  ✓ ' + p.id + ' ' + p.nome + ' (' + (Date.now() - t0) + ' ms)'); }
    catch (e) { falhou += 1; nomes.push(p.id); console.log('  ✗ ' + p.id + ' ' + p.nome + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 14).join('\n      ')); }
    for (const c of ABERTAS) await c.close();
    ABERTAS = [];
  }
  if (NAVEGADOR) await NAVEGADOR.close();
  console.log('\ncheckin-filhot-certo211 (' + FUSO + '): ' + ok + ' passaram, ' + falhou + ' falharam' + (pulou ? (', ' + pulou + ' puladas') : '') + (nomes.length ? (' — ' + nomes.join(', ')) : ''));
  process.exit(falhou ? 1 : 0);
})();

'use strict';

// Story 6.130 — um hóspede, uma ficha (fim do cartão em dobro) e o plano alimentar da ficha que acompanha o check-in.
// Adriana, 29/12/2026: mudou o check-in da hospedagem, «mas o plano alimentar continua do mesmo jeito e errado», e o mesmo FILHOt
// aparecia duas vezes. A causa das duas: a ficha achada pela referência era recusada porque o tutor da estadia (nome inteiro) é
// diferente do tutor da lista (primeiro nome); e o plano só ia para a ficha com o toque em «Mudou».
// Roda o index.html REAL no Chromium (375 × 667, toque, rede bloqueada), com o banco de mentira da 6.94 (criarBancoFalso, de
// tests/zelozinha-tela94.test.js) e o relógio do Playwright. Só dados inventados («Teste»). O aparelho usa o fuso de TZ.
//
//   TZ=America/Sao_Paulo node tests/hospede-uma-ficha210.test.js     (e com TZ=UTC)
//   PROVAS=AC1,AC2 …                                                 (só as provas cujo id começa assim)
//   APP210=/outra/auaulandia/index.html …                            (a mesma prova em outra cópia — o master, por exemplo)
//
// No master f6de1c9 as provas da regra nova falham (19 de 21); as de controle (AC13, hóspede sem ficha e pernoite; AC14, a área
// protegida) passam nos dois. As F1 a F8 são da volta 1 do QA: no b45efd5, 8 das 9 falham (a F8 só cobre o que já estava certo).
// As F14 a F15-folga, a Z1 e a C1 são da volta 3: no 32fbaec, as quatro F14, a Z1 e a C1 falham; a F15 e a F15-folga só cobrem o que já estava
// certo (guardam os mutantes X4 e X1 do QA).
// As F16 a F20 são da volta 4: no 252e7d5, as quatro F16, a F17 e a F19 falham; a F18 (decisão) e a F20 só cobrem o que já estava certo (guardam os
// mutantes N1 a N4 do QA).
// As F21 a F25 são da volta 5: na junção com a 6.131 (1fdf739), as três F21, as cinco F22, a F23, a F24 e a F25 falham.
// As F27 a F29 são da volta 6: no 80eb992 a F27 e a F27-errado falham; a F28 (decisão) e as três F29 cobrem o que já estava certo (as F29 guardam os
// mutantes S2, S3 e S4 do QA).
// A F30 e a F30-trocada são da volta 7: no c5769e6 as duas falham.

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const APP = process.env.APP210 || path.join(__dirname, '..', 'auaulandia', 'index.html');
const html = fs.readFileSync(APP, 'utf8');
const T94 = fs.readFileSync(path.join(__dirname, 'zelozinha-tela94.test.js'), 'utf8');
const iBanco = T94.indexOf('function criarBancoFalso(');
const BANCO_SRC = T94.slice(iBanco, T94.indexOf('\nconst BANCO_SRC', iBanco));
const FILTRO = String(process.env.PROVAS || '').split(',').map((s) => s.trim()).filter(Boolean);
const FUSO = process.env.TZ || 'America/Sao_Paulo';
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { chromium = null; }

const fila = [];
function prova(id, nome, fn, tela) { fila.push({ id, nome, fn, tela: tela !== false }); }
const esperar = (t) => new Promise((r) => setTimeout(r, t));
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
// Todo horário é o de São Paulo (a regra das 11h lê o relógio de São Paulo, em qualquer fuso do aparelho); o dia é o mesmo nos dois.
const DESVIO = '-03:00';
const ms = (iso) => new Date(iso + DESVIO).getTime();
const HOJE = '2026-12-29';   // uma terça-feira
const KEY = (n, t) => (n + '__' + t).toLowerCase().replace(/[.#$[\]/]/g, '-');
const DC = (n, t) => KEY(n, t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ /g, '-');

// ================================================================== o mundo de teste (roda dentro da página)
function montarCasa(S) {
  var op = { latencia: 0 }; window.__op = op;
  var banco = criarBancoFalso({}, op);
  // o push() sem valor devolve uma referência que grava (é assim que o check-in novo cria a estadia)
  var ref0 = banco.ref; banco.ref = function (p) { var r = ref0(p), push0 = r.push; r.push = function (v) { return v === undefined ? ref0(p + '/' + push0().key) : push0(v); }; return r; };
  window.__banco = banco; DB = banco;
  window.firebase = { auth: function () { return { currentUser: { uid: 'uid-teste' }, onAuthStateChanged: function () { return function () {}; } }; }, database: { ServerValue: { TIMESTAMP: banco.SV } } };
  var d = new Date(), cel = { v: 'Date(' + d.getFullYear() + ',' + d.getMonth() + ',' + d.getDate() + ')' };
  fetchSheet = function () { return Promise.resolve({ rows: [{ c: [cel].concat((S.planilha || []).map(function (x) { return { v: x }; })) }] }); };
  PELUDINHOS.length = 0;
  S.peludinhos.forEach(function (p) { var k = pelKey(p); PELUDINHOS.push(p); pelCadCache[k] = JSON.parse(JSON.stringify((S.cadastro || {})[k] || {})); banco.poe('daycare/cadastro/' + k, pelCadCache[k]); });
  CARTEIRA_CARREGADA = true;
  Object.keys(S.banco || {}).forEach(function (p) { banco.poe(p, S.banco[p]); });
  almCadCache = JSON.parse(JSON.stringify((S.banco || {})['daycare/almoco-cad'] || {}));
  banco.poe('auaulandia/estadias', S.estadias || {});
  _cfIndexarEstadias(JSON.parse(JSON.stringify(S.estadias || {})));
  INAT_LIMITE_MS = 24 * 3600 * 1000; RECARGA_PARADO_MS = 24 * 3600 * 1000;
  aplicarLogin({ monId: 'teste-' + S.papel, pessoa: 'Pessoa Teste', nome: 'Pessoa', role: S.papel });
  window.__alertas = []; zAlertao = function (t, l, o) { window.__alertas.push({ t: t, l: (l || []).slice(), o: o || {} }); };
  window.alert = function (t) { window.__alertas.push({ t: 'alert', l: [String(t)] }); };
  return true;
}
const avaliar = (page, fn, arg) => page.evaluate(fn, arg);

// ---- os FILHOts da casa -------------------------------------------------------------------------------------------------------
const refs = (cafe, almoco, jantar, extra) => {
  const r = (q) => (q == null ? { on: false, hora: '', racao: '', natural: '', extra: '' } : Object.assign({ on: true, hora: '', racao: '', natural: '', extra: '' }, typeof q === 'object' ? q : { racao: String(q) }));
  return { fixas: { cafe: r(cafe), almoco: r(almoco), jantar: r(jantar) }, extras: extra || [] };
};
const plano = (cafe, almoco, jantar, o) => Object.assign({ tipo: 'Ração', unidade: 'gramas', marca: '', refs: refs(cafe, almoco, jantar) }, o || {});
const est = (n, t, o) => Object.assign({ nome: n, tutor: t, refKey: KEY(n, t), status: 'ativa', origem: 'checkin', assinatura: 'data:image/png;base64,Teste', entrada: '2026-12-27', saida: '2026-12-31',
  _ts: ms('2026-12-27T09:00:00'), ficha: { medEmUso: 'Não', alim: plano(50, 50, 50) } }, o || {});
const almDe = (e, a) => { e.ficha = { medEmUso: 'Não', alim: a }; return e; };

// O Day Care de terça. A lista diz só o primeiro nome do tutor; o cadastro foi completado depois; a estadia leva o nome inteiro.
const FOTO = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
const SOUZA = 'Ana Teste de Souza';
const K = {
  mel: DC('Mel Teste', 'Ana'), melAntiga: DC('Mel Teste', SOUZA), pipa: DC('Pipa Teste', 'Lia Teste'), falta: DC('Falta Teste', 'Leo'),
  sol: DC('Sol Teste', 'Eva'), solAntiga: DC('Sol Teste', 'Eva Teste Lima'), dia: DC('Dia Teste', 'Ivo'), diaAntiga: DC('Dia Teste', 'Ivo Teste Reis'),
  thorH: DC('Thor Teste', 'Bia'), thorX: DC('Thor Teste', 'Bia Teste Lima'),
};
function casaDC() {
  const T = (n, t, dias) => ({ n, raca: 'SRD', tutor: t, freq: '1x', nasc: '2020-01-01', dias: dias || ['ter'] });
  const peludinhos = [T('Mel Teste', 'Ana'), T('Pipa Teste', 'Lia Teste'), T('Falta Teste', 'Leo'), T('Sol Teste', 'Eva'), T('Dia Teste', 'Ivo'), T('Quarta Teste', 'Gil Teste', ['qua']),
    T('Thor Teste', 'Bia'), T('Thor Teste', 'Bia Teste Lima'),                 // xarás: a chave antiga do 1º é a chave da ficha do 2º
    T('Nina Teste', 'Rui'), T('Bob Teste', 'Hugo'), T('Duo Teste', 'Noel'), T('Duo Teste', 'Noel')];
  const cadastro = {};
  const cad = (n, t, o) => { cadastro[KEY(n, t)] = Object.assign({ n, tutor: t }, o); };
  cad('Mel Teste', 'Ana', { tutor: SOUZA, foto: FOTO }); cad('Falta Teste', 'Leo', { tutor: 'Leo Teste Alves' }); cad('Sol Teste', 'Eva', { tutor: 'Eva Teste Lima' }); cad('Dia Teste', 'Ivo', { tutor: 'Ivo Teste Reis' });
  cad('Thor Teste', 'Bia', { tutor: 'Bia Teste Lima' }); cad('Thor Teste', 'Bia Teste Lima', {}); cad('Bob Teste', 'Hugo', { n: 'Bob Novo Teste' });
  const H = (n, tLista, tutor, qtd, o) => est(n, tLista, Object.assign({ tutor, ficha: { medEmUso: 'Não', alim: plano(20, qtd, 50) } }, o || {}));
  const estadias = {
    e_mel: H('Mel Teste', 'Ana', SOUZA, 77), e_falta: H('Falta Teste', 'Leo', 'Leo Teste Alves', 61), e_sol: H('Sol Teste', 'Eva', 'Eva Teste Lima', 62), e_dia: H('Dia Teste', 'Ivo', 'Ivo Teste Reis', 63),
    e_thor: H('Thor Teste', 'Bia', 'Bia Teste Lima', 64),
    e_troca: H('Zuca Teste', '-', 'Rui', 65, { refKey: KEY('Nina Teste', 'Rui') }),                    // a referência aponta para ficha de OUTRO nome (troca pela metade)
    e_bob: H('Bob Novo Teste', '-', 'Hugo Teste Dias', 66, { refKey: KEY('Bob Teste', 'Hugo') }),      // o nome de hoje do cadastro
    e_duo: H('Duo Teste', '-', 'Noel Teste Sá', 67, { refKey: KEY('Duo Teste', 'Noel') }),             // duas fichas com a mesma referência
    e_novo: H('Novo Teste', 'Gui Teste', 'Gui Teste', 68),                                             // hóspede sem ficha
    e_semref: H('Pipoca Sem Ref Teste', '-', 'Zoe Teste', 69, { refKey: null }),
  };
  const banco = { 'daycare/almoco-cad': {} };
  ['Mel Teste__Ana', 'Pipa Teste__Lia Teste', 'Thor Teste__Bia Teste Lima'].forEach((x) => { const [n, t] = x.split('__'); banco['daycare/almoco-cad'][KEY(n, t)] = { alim: 'Cadastro Day Care', quant: '999g do cadastro' }; });
  // as marcas feitas HOJE no cartão antigo (a chave com o nome inteiro do tutor), antes de a versão nova abrir
  banco['daycare/almoco/' + HOJE] = { [K.solAntiga]: 'nao', [K.sol]: 'na', [K.diaAntiga]: 'tudo', [K.dia]: 'nao', [K.thorX]: 'tudo' };
  banco['daycare/atividade/' + HOJE + '/almoco2'] = { [K.solAntiga]: 'comeu' };
  banco['daycare/chamada/' + HOJE] = { [K.solAntiga]: 'veio', [K.sol]: 'faltou', [K.falta]: 'faltou' };
  banco['daycare/almoco-excecao/' + HOJE] = { [K.solAntiga]: { oque: 'Exceção Teste', quem: 'Recepção Teste' } };
  return { peludinhos, cadastro, estadias, banco, papel: 'gestao', planilha: [] };
}

// ================================================================== abrir o app e mexer nele
let NAVEGADOR = null;
const PAGINAS = {};
async function abrir(hora, S) {
  const ctx = await NAVEGADOR.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, timezoneId: FUSO });
  const page = await ctx.newPage(); const erros = [];
  page.on('pageerror', (e) => { const t = String((e && e.message) || e).slice(0, 200); if (!/prevSecVirar is not defined/.test(t)) erros.push(t); });
  await page.route(/^https?:/, (r) => r.abort());
  await page.addInitScript(BANCO_SRC + '\nwindow.criarBancoFalso=criarBancoFalso;');
  await page.clock.install({ time: new Date(HOJE + 'T' + hora + DESVIO) });
  await page.goto('file://' + APP);
  await page.waitForFunction(() => document.readyState === 'complete' && typeof aplicarLogin === 'function' && typeof PELUDINHOS !== 'undefined', null, { timeout: 30000 });
  await page.evaluate('(' + montarCasa.toString() + ')(' + JSON.stringify(S) + ')');
  await esperar(500);
  return { ctx, page, erros };
}
async function pagina(nome, hora, S) { if (!PAGINAS[nome]) PAGINAS[nome] = await abrir(hora, S); return PAGINAS[nome]; }

// ---- o Almoço do Day Care de verdade: a tela aberta na grade, com as marcas lidas do banco ------------------------------------
async function almoco(page) {
  await avaliar(page, async () => {
    const ler = (p) => DB.ref(p).once('value').then((s) => s.val() || {});
    const dia = dcDataKey();
    abrirAtividade('almoco'); almStep = 'grade';
    planDia = { dia, faltas: [{ p: PELUDINHOS.find((x) => x.n === 'Falta Teste') }], reposicao: [], avulso: [] };
    almMarcas = await ler('daycare/almoco/' + dia); dcChamada = await ler('daycare/chamada/' + dia); ALM_EXCECOES = await ler('daycare/almoco-excecao/' + dia);
    renderAlmStep(); renderAlmoco();
  });
  await esperar(150);
}
const cartoes = (page, busca) => avaliar(page, (b) => {
  const el = document.getElementById('dcBusca'); el.value = b || ''; dcBuscaVal = b || ''; renderAlmoco();
  const r = Array.from(document.querySelectorAll('#almGrid .alm-card')).map((c) => ({ nome: (c.querySelector('.nm') || {}).textContent || '', txt: c.innerText.replace(/\s+/g, ' '), foto: /url\(/.test((c.querySelector('.ph') || {}).getAttribute('style') || ''),
    ficha: (((c.firstElementChild || {}).getAttribute && c.firstElementChild.getAttribute('onclick')) || '').replace(/^abrirPeludinhoDay\((\d+)\)$/, (_, i) => PELUDINHOS[+i].n + '|' + PELUDINHOS[+i].tutor),
    on: Array.from(c.querySelectorAll('.on')).map((x) => x.textContent), fora: c.classList.contains('fora-dia') }));
  el.value = ''; dcBuscaVal = '';
  return r;
}, busca);
const doNome = (l, n) => l.filter((c) => c.nome === n || c.nome.indexOf(n + ' - ') === 0);
const tocar = (page, nome, botao) => avaliar(page, (o) => {
  const c = Array.from(document.querySelectorAll('#almGrid .alm-card')).filter((x) => x.querySelector('.nm').textContent.indexOf(o.nome) === 0);
  if (c.length !== 1) return 'cartões: ' + c.length;
  Array.from(c[0].querySelectorAll('button')).find((b) => b.textContent.trim() === o.botao).click(); return 'ok';
}, { nome, botao });
const casaD = () => pagina('daycare', '10:59:00', casaDC());
const lerBanco = (page, p) => avaliar(page, (x) => window.__banco.ler(x), p);
const versoes = async (page) => ({ antes: await cartoes(page), busca: await cartoes(page, 'teste') });

// ================================================================== a identidade, no módulo
prova('AC5', 'AC5 e AC13: a referência que aponta para ficha de outro nome, ou para duas fichas, não liga; o nome de hoje do cadastro liga; sem ficha e sem referência continuam como sempre (nunca só pelo nome)', async () => {
  const { page } = await casaD();
  const r = await avaliar(page, () => {
    const L = {}; turmaDoDia().filter((o) => o.hospede).forEach((o) => { L[o.p.n + '|' + o.p.tutor] = (typeof o.i === 'number') ? (PELUDINHOS[o.i].n + '|' + PELUDINHOS[o.i].tutor) : 'sem ficha'; }); return L;
  });
  assert.strictEqual(r['Bob Teste|Hugo'], 'Bob Teste|Hugo', 'o nome de hoje do cadastro liga a estadia à ficha: ' + JSON.stringify(r));
  assert.strictEqual(r['Zuca Teste|Rui'], 'sem ficha', 'outro nome: continua separada');
  assert.strictEqual(r['Duo Teste|Noel Teste Sá'], 'sem ficha', 'duas fichas com a mesma referência: separada');
  assert.strictEqual(r['Novo Teste|Gui Teste'], 'sem ficha'); assert.strictEqual(r['Pipoca Sem Ref Teste|Zoe Teste'], 'sem ficha');
  const p = await avaliar(page, () => { const base = { pronto: true, dia: '2026-12-29', dcKey, pelKey, peludinhos: [{ n: 'Lua Teste', tutor: 'Ana' }] };
    const um = (e) => ZeluzHospedesAtividades.listarHospedesAtivos(Object.assign({ estadias: { x: Object.assign({ status: 'ativa', entrada: '2026-12-28', saida: '2026-12-30' }, e) } }, base)).itens.map((i) => typeof i.i);
    return [um({ nome: 'Lua Teste', tutor: 'Ana' }), um({ nome: 'Lua Teste', tutor: 'Bia' }), um({ nome: 'Lua Teste', tutor: 'Ana', refKey: 'lua teste__outra' }), um({ nome: 'Lua Teste', tutor: 'Bia', refKey: 'lua teste__outra' })]; });
  assert.deepStrictEqual(p, [['number'], ['string'], ['number'], ['string']], 'sem referência útil: só nome + tutor iguais');
});

// ================================================================== o Almoço
async function conferirMel(page, hora) {
  const v = await versoes(page);
  Object.keys(v).forEach((k) => {
    const c = doNome(v[k], 'Mel Teste'); assert.strictEqual(c.length, 1, hora + ' (' + k + '): um cartão só, e não ' + c.length);
    assert.ok(/77 gramas de ração/.test(c[0].txt) && !/999g/.test(c[0].txt), hora + ' (' + k + '): a comida do check-in — ' + c[0].txt);
    assert.ok(c[0].foto && c[0].ficha === 'Mel Teste|Ana', hora + ' (' + k + '): a foto e o clique da ficha');
    assert.ok(!/NAO E DE/.test(c[0].txt), hora + ' (' + k + '): sem «NAO E DE»');
  });
}
prova('AC1', 'AC1: o Auluno de terça hospedado, com o tutor completado no cadastro, tem um cartão só no Almoço — com a foto, o clique para a ficha e a comida do check-in', async () => {
  const { page } = await casaD(); await almoco(page); await conferirMel(page, '10h59');
});
prova('AC15', 'AC15: o hóspede com falta avisada na planilha e «faltou» na chamada continua no Almoço; o Auluno não hospedado com falta avisada sai, como sempre', async () => {
  const { page } = await casaD(); await almoco(page);
  const faltou = (nomes) => avaliar(page, (l) => { planDia.faltas = l.map((n) => ({ p: PELUDINHOS.find((x) => x.n === n) })); }, nomes);
  await faltou(['Falta Teste', 'Pipa Teste']);   // a planilha relê sozinha: a falta entra logo antes do desenho
  const l = await cartoes(page), c = doNome(l, 'Falta Teste');
  assert.strictEqual(c.length, 1, 'um cartão'); assert.ok(/61 gramas de ração/.test(c[0].txt) && c[0].ficha === 'Falta Teste|Leo', JSON.stringify(c[0]));
  assert.strictEqual(doNome(l, 'Pipa Teste').length, 0, 'não hospedado: sai do almoço');
  await faltou([]);
});
prova('AC4-ab', 'AC4a e b: a marca feita hoje na chave antiga aparece no cartão único; entre duas marcas vale a de quem comeu mais; «veio» vence «faltou»; quem comeu no 2º horário não entra na lista de avisos aos tutores', async () => {
  const { page } = await casaD(); await almoco(page);
  const l = await cartoes(page);
  assert.deepStrictEqual(doNome(l, 'Dia Teste').map((c) => c.on), [['Comeu']], '«tudo» na antiga vence «não comeu» na nova');
  assert.deepStrictEqual(doNome(l, 'Sol Teste').map((c) => c.on), [['Não comeu']], '«não comeu» vence «não se aplica»');
  assert.deepStrictEqual(await avaliar(page, () => ['tudo:nao', 'nao:tudo', 'metade:tudo', 'na:nao', 'faltou:veio', ':metade', 'nao:'].map((x) => { const [a, b] = x.split(':'); return ZeluzHospedesAtividades.marcaQueVale(a || undefined, b || undefined); })),
    ['tudo', 'tudo', 'tudo', 'nao', 'veio', 'metade', 'nao']);
  const ch = await avaliar(page, () => { abrirAtividade('chamada'); renderDaycare(); const c = Array.from(document.querySelectorAll('#dcGrid .pet')).filter((x) => /Sol Teste/.test(x.textContent));
    const seg = Array.from(document.querySelectorAll('#dcResumo .dc-stat')).map((x) => x.textContent); return [c.length, c.map((x) => x.outerHTML.indexOf('veio') >= 0 && / veio|veio"/.test(x.className + x.innerHTML)), seg]; });
  assert.strictEqual(ch[0], 1, 'um cartão na chamada'); assert.ok(/^1presentes/.test(ch[2][0]), 'o «veio» da chave antiga conta: ' + ch[2].join(' '));
  const s2 = await avaliar(page, async () => { abrirAtividade('almoco2'); genMarcas = (await DB.ref('daycare/atividade/' + dcDataKey() + '/almoco2').once('value')).val() || {}; renderGenerico();
    window.__empAlm1 = (await DB.ref('daycare/almoco/' + dcDataKey()).once('value')).val(); window.__empAlm2 = genMarcas;
    return [Array.from(document.querySelectorAll('#genGrid .pet')).filter((x) => /Sol Teste/.test(x.textContent)).map((x) => Array.from(x.querySelectorAll('.on')).map((b) => b.textContent.trim())), empLista().map((x) => x.nome)]; });
  assert.deepStrictEqual(s2[0].length, 1, 'um cartão no 2º horário'); assert.ok(/omeu/.test(s2[0][0].join('')), 'já servido no 2º horário: ' + JSON.stringify(s2[0]));
  assert.ok(s2[1].indexOf('Sol Teste') < 0, 'comeu no 2º horário: ninguém avisa o tutor — ' + s2[1]);
});
prova('AC4-d', 'AC4d: a exceção de comida respondida hoje na chave antiga aparece no cartão único; o aviso já mandado ao grupo não é oferecido nem mandado de novo', async () => {
  const { page } = await casaD(); await almoco(page);
  assert.ok(/Exceção Teste/.test(doNome(await cartoes(page), 'Sol Teste')[0].txt), 'a exceção do dia');
  const r = await avaliar(page, async (K) => {
    window.__empAlm1 = {}; window.__empAlm1[K.mel] = 'nao'; window.__empAlm2 = {}; window.__empAlm2[K.mel] = 'nao';
    EMP_AVISOS = {}; EMP_AVISOS[K.melAntiga] = { quem: 'Recepção Teste', ts: 1 };
    const linha = empLista().filter((x) => x.nome === 'Mel Teste');
    window.__tg = []; const guarda = tgAvisar, prazo = almTgPodeSair, cfg = TG_CFG; TG_CFG = { url: 'ponte-de-teste' }; almTgPodeSair = function () { return { pode: true }; }; tgAvisar = function (o) { window.__tg.push(o.texto || ''); return Promise.resolve({ ok: true }); };
    const dia = dcDataKey(); window.__banco.poe('daycare/avisos-telegram-comida/' + dia + '/' + K.melAntiga, { ok: true, ts: 1 });
    avisarGrupoComida(K.mel); await new Promise((ok) => setTimeout(ok, 300)); const mel = window.__tg.length;
    avisarGrupoComida(K.pipa); await new Promise((ok) => setTimeout(ok, 300));   // controle: quem ainda não foi avisado vai ao grupo
    tgAvisar = guarda; almTgPodeSair = prazo; TG_CFG = cfg; return { linhas: linha.length, avisado: !!(linha[0] && linha[0].aviso), mel, pipa: window.__tg.length > mel };
  }, K);
  assert.deepStrictEqual(r, { linhas: 1, avisado: true, mel: 0, pipa: true });
});
prova('AC6', 'AC6: dois xarás, um hospedado — a chave antiga de um é a chave da ficha do outro: ela não é lida, e nenhum recebe a comida, a marca ou a ficha do outro', async () => {
  const { page } = await casaD(); await almoco(page);
  const c = doNome(await cartoes(page), 'Thor Teste'); assert.strictEqual(c.length, 2, 'dois FILHOts, dois cartões: ' + JSON.stringify(c));
  const h = c.find((x) => x.ficha === 'Thor Teste|Bia'), x = c.find((y) => y.ficha === 'Thor Teste|Bia Teste Lima');
  assert.ok(h && /64 gramas de ração/.test(h.txt) && !h.on.length, 'o hospedado: a comida dele e sem a marca do outro — ' + JSON.stringify(h));
  assert.ok(x && /999g do cadastro/.test(x.txt) && !/64 gramas/.test(x.txt) && x.on.join() === 'Comeu', 'o outro: a comida do cadastro dele e a marca dele — ' + JSON.stringify(x));
  await avaliar(page, () => { const b = Array.from(document.querySelectorAll('#almGrid .alm-card')).find((y) => /64 gramas/.test(y.innerText)); Array.from(b.querySelectorAll('button')).find((z) => z.textContent === 'Metade').click(); });
  await esperar(100);
  assert.deepStrictEqual([await lerBanco(page, 'daycare/almoco/' + HOJE + '/' + K.thorH), await lerBanco(page, 'daycare/almoco/' + HOJE + '/' + K.thorX)], ['metade', 'tudo'], 'marcar um não mexe no outro');
});
prova('AC3', 'AC3: «Comeu» no cartão do hóspede anda o contador uma vez, grava uma chave só e ninguém fica faltando dele; «Não comeu» leva uma linha só ao 2º horário e aos avisos', async () => {
  const { page } = await casaD(); await almoco(page);
  const conta = async () => Number((/Faltam (\d+) de/.exec(await avaliar(page, () => document.getElementById('almCount').textContent)) || [])[1]);
  const antes = await conta(), nos = Object.keys(await lerBanco(page, 'daycare/almoco/' + HOJE)).length;
  assert.strictEqual(await tocar(page, 'Mel Teste', 'Comeu'), 'ok'); await esperar(120);
  assert.strictEqual(await conta(), antes - 1, 'o contador anda uma vez');
  const depois = await lerBanco(page, 'daycare/almoco/' + HOJE);
  assert.strictEqual(Object.keys(depois).length, nos + 1); assert.strictEqual(depois[K.mel], 'tudo'); assert.ok(!depois[K.melAntiga]);
  assert.strictEqual(await tocar(page, 'Mel Teste', 'Não comeu'), 'ok'); await esperar(120);
  const r = await avaliar(page, () => { window.__empAlm1 = Object.assign({}, almMarcas); window.__empAlm2 = {}; EMP_AVISOS = {}; return [listaSegundoHorario().filter((o) => /Mel Teste/.test(o.p.n)).length, empLista().filter((x) => x.nome === 'Mel Teste').length]; });
  assert.deepStrictEqual(r, [1, 1], 'uma linha no 2º horário e uma nos avisos');
  await tocar(page, 'Mel Teste', 'Não comeu'); await esperar(100);
});
prova('AC4-c', 'AC4c: desmarcar ou trocar a marca vale de verdade — a chave antiga sai na mesma gravação e a marca não volta quando a tela redesenha (Almoço, 2º horário e chamada)', async () => {
  const { page } = await casaD(); await almoco(page);
  assert.strictEqual(await tocar(page, 'Dia Teste', 'Comeu'), 'ok'); await esperar(120);   // já estava «Comeu» (na antiga): o toque desmarca
  await almoco(page);
  assert.deepStrictEqual(doNome(await cartoes(page), 'Dia Teste').map((c) => c.on), [[]], 'desmarcado');
  const b = await lerBanco(page, 'daycare/almoco/' + HOJE); assert.ok(!b[K.dia] && !b[K.diaAntiga], 'as duas chaves saíram: ' + JSON.stringify(b));
  assert.strictEqual(await tocar(page, 'Sol Teste', 'Metade'), 'ok'); await esperar(120); await almoco(page);
  assert.deepStrictEqual(doNome(await cartoes(page), 'Sol Teste').map((c) => c.on), [['Metade']]);
  const r = await avaliar(page, async (K) => { const dia = dcDataKey(), ler = (p) => DB.ref(p).once('value').then((s) => s.val() || {});
    dcAtiv = 'almoco2'; genMarcas = await ler('daycare/atividade/' + dia + '/almoco2'); marcarAlmoco2(K.sol, 'comeu'); await new Promise((ok) => setTimeout(ok, 60)); const g = await ler('daycare/atividade/' + dia + '/almoco2');
    dcAtiv = 'chamada'; dcChamada = await ler('daycare/chamada/' + dia); marcarPresenca(K.sol, 'veio'); await new Promise((ok) => setTimeout(ok, 60)); const c = await ler('daycare/chamada/' + dia);
    return [g[K.sol] || '', g[K.solAntiga] || '', c[K.sol] || '', c[K.solAntiga] || '']; }, K);
  assert.deepStrictEqual(r, ['', '', '', ''], 'o toque na marca que já está posta desmarca nas duas chaves');
  await almoco(page);
});
prova('AC2', 'AC2: às 11h01 o hóspede continua com um cartão só, com e sem busca; o Auluno do dia sem check-in, achado pela busca, aparece «Ainda não chegou»; o de outro dia, com o selo de sempre', async () => {
  const { page } = await casaD();
  for (let i = 0; i < 4; i++) { await page.clock.fastForward(60000); await esperar(60); }
  await almoco(page); await conferirMel(page, '11h01');
  const b = await cartoes(page, 'teste'), s = await cartoes(page);
  assert.strictEqual(doNome(s, 'Pipa Teste').length, 0, 'sem check-in às 11h01, sai da lista (a regra das 11h)');
  const p = doNome(b, 'Pipa Teste'); assert.strictEqual(p.length, 1); assert.ok(/Ainda não chegou/.test(p[0].txt) && !/NAO E DE/.test(p[0].txt), p[0].txt);
  const q = doNome(b, 'Quarta Teste'); assert.strictEqual(q.length, 1); assert.ok(/NAO E DE TER/.test(q[0].txt), q[0].txt);
  assert.strictEqual(doNome(b, 'Falta Teste').length, 1, 'o hóspede com falta avisada, na busca: um só');
});

// ================================================================== o plano da ficha
const NOMES = ['Muda', 'Igual', 'Branco', 'Semracao', 'Corrige', 'Naomexe', 'Sodesta', 'Antiga', 'Semacesso', 'Recusa', 'Um', 'Dois', 'Velha', 'Nova', 'Copiada', 'Cancelada', 'Ultimaso', 'Vazia', 'Mudou', 'Ativa', 'Dupla', 'Semcomida', 'Encerrada', 'Pernoite', 'Corrigida'];
const N = (x) => x + ' Teste', T0 = (x) => 'Tutora ' + x + ' Teste', KC = (x) => KEY(N(x), T0(x));
const CONF = (iso) => ({ estado: 'mudou', quem: 'Recepção Teste', ts: ms(iso) });
function casaCI() {
  const cadastro = {}, estadias = {};
  NOMES.forEach((x) => { cadastro[KC(x)] = { alim_plano: Object.assign(plano(50, 50, 50), { conf: CONF('2026-12-10T10:00:00') }) }; });
  delete cadastro[KC('Vazia')].alim_plano;
  const E = (x, a, o) => almDe(est(N(x), T0(x), o || {}), a);
  const fim = { status: 'finalizada', entrada: '2026-12-15', saida: '2026-12-18', _ts: ms('2026-12-15T09:00:00') };
  estadias.e01 = E('Corrige', plano(50, 50, 50)); estadias.e02 = E('Naomexe', plano(70, 70, 70));
  estadias.e03 = E('Sodesta', plano(70, 70, 70), { alteracoes: { a1: { quando: ms('2026-12-28T10:00:00'), comida: { ficha: true } }, a2: { quando: ms('2026-12-28T12:00:00'), comida: { ficha: false } } } });
  estadias.e04 = E('Antiga', plano(50, 50, 50), { entrada: '2026-11-01', saida: '2026-11-05', status: 'finalizada' }); estadias.e05 = E('Antiga', plano(50, 50, 50), { entrada: '2026-12-10', saida: '2026-12-12', status: 'finalizada' });
  estadias.e06 = E('Velha', plano(33, 33, 33), fim); estadias.e07 = E('Nova', plano(33, 33, 33), Object.assign({}, fim, { entrada: '2026-12-01', saida: '2026-12-03', _ts: ms('2026-12-01T09:00:00') }));
  estadias.e08 = E('Copiada', plano(33, 33, 33), Object.assign({}, fim, { origem: 'aba-hospedes', assinatura: null })); estadias.e09 = E('Cancelada', plano(33, 33, 33), Object.assign({}, fim, { status: 'cancelada' }));
  estadias.e10 = E('Ultimaso', plano(33, 33, 33), Object.assign({}, fim, { checkinFeito: { ts: ms('2026-12-15T09:00:00') }, alteracoes: { a1: { quando: ms('2026-12-16T12:00:00'), comida: { ficha: false } } } }));
  // a última é só a cópia da aba Hóspedes; a comida mais nova é a da hospedagem de antes dela
  estadias.e11 = E('Corrigida', plano(33, 33, 33), fim); estadias.e12 = E('Corrigida', plano(11, 11, 11), Object.assign({}, fim, { origem: 'pernoite-recepcao', assinatura: null, entrada: '2026-12-20', saida: '2026-12-21', _ts: ms('2026-12-20T09:00:00') }));
  estadias.e13 = E('Ativa', plano(77, 77, 77, { marca: 'Ração' })); estadias.e14 = E('Dupla', plano(77, 77, 77)); estadias.e15 = E('Dupla', plano(78, 78, 78));
  estadias.e16 = E('Semcomida', plano(null, null, null)); estadias.e17 = E('Encerrada', plano(77, 77, 77), { status: 'finalizada', entrada: '2026-12-20', saida: '2026-12-28' });
  return { peludinhos: NOMES.map((x) => ({ n: N(x), tutor: T0(x), raca: 'SRD', dias: [] })), cadastro, estadias, banco: {}, papel: 'consultora', planilha: [] };
}
const casaC = () => pagina('checkin', '14:00:00', casaCI());
// Fora da prova (de propósito): os campos obrigatórios do check-in, a pergunta do remédio da estadia anterior, o «quem recebeu» e o PDF.
async function abrirCI(page, x) {
  await avaliar(page, (nome) => {
    if (!window.__pronta) { window.__pronta = true; window.__falta0 = ciFaltandoBloqueios;
      ciFaltandoBloqueios = function () { return []; }; zTexto = function () { return Promise.resolve('Recepção Teste'); }; ciFichaObrigatoria = function () { return Promise.resolve({ ok: true }); }; ciFichaLinhaOk = function () { return 'PDF ok'; };
      // as duas perguntas da 6.131 no Salvar («a comida veio da ficha, é isso mesmo?» e «veio sem nenhum pertence?») respondidas com «sim»: são provadas na 211 e na 212
      const esc0 = zEscolha, per0 = zPergunta;
      zEscolha = function (t, l, b) { if (/^A comida veio da /.test(t)) { setTimeout(b[0].fn, 0); return undefined; } return esc0.apply(null, arguments); };
      zPergunta = function (t) { return /nenhum pertence/.test(t) ? Promise.resolve(true) : per0.apply(null, arguments); }; }
    ciEscolher(PELUDINHOS.findIndex((p) => p.n === nome)); MED_GATE_ULTIMO['auaulandia|' + ciKey()] = true; window.__alertas = [];
  }, N(x));
  await esperar(120);
  await avaliar(page, () => { document.getElementById('ciEntrada').value = '2026-12-29'; document.getElementById('ciSaida').value = '2026-12-31'; });
}
const comer = (page, r) => avaliar(page, (o) => { Object.keys(o).forEach((k) => { if (!ciRefs[k].on) ciRefToggle(k); ciRefSet(k, 'racao', String(o[k])); }); }, r);
const faixa = (page) => avaliar(page, () => (document.getElementById('ciAlimConfirma') || {}).innerText || '');
const planoNaTela = (page) => avaliar(page, () => ['cafe', 'almoco', 'jantar'].map((k) => (ciRefs[k].on ? ciRefs[k].racao : '-')).join('/'));
async function salvar(page) {
  await avaliar(page, () => { const m = document.getElementById('ciCorrigirMotivo'), q = document.getElementById('ciCorrigirQuem'); if (m) m.value = 'a tutora ligou e mudou a comida'; if (q) q.value = 'Recepção Teste'; ciSalvar(); });
  for (let i = 0; i < 30; i++) { await esperar(60); if (await avaliar(page, () => !__ciSalvando && window.__banco.pendentes() === 0 && window.__alertas.length > 0)) break; if (i > 6) await page.clock.fastForward(1000); }
  await avaliar(page, () => { _cfIndexarEstadias(JSON.parse(JSON.stringify(window.__banco.ler('auaulandia/estadias') || {}))); });
}
const ficha = (page, x) => lerBanco(page, 'daycare/cadastro/' + KC(x) + '/alim_plano');
const cartaz = (page) => avaliar(page, () => window.__alertas.map((a) => a.t + ' :: ' + a.l.join(' | ')).join('\n'));
const ultima = async (page, x) => { const l = await lerBanco(page, 'auaulandia/estadias') || {}; return Object.keys(l).filter((k) => l[k].refKey === KC(x)).map((k) => l[k]).sort((a, b) => (a._ts || 0) - (b._ts || 0)).pop(); };
const g = (p) => p && ['cafe', 'almoco', 'jantar'].map((k) => (p.refs.fixas[k].on ? p.refs.fixas[k].racao : '-')).join('/');
const ANTES = /Ao salvar, a ficha dele passa a dizer isto/, MUDOU = /A ficha de \S+ Teste agora diz: /, NAO = /A ficha de \S+ Teste NÃO mudou: /;

prova('AC8', 'AC8: check-in novo com a comida diferente da ficha, sem tocar em nada — a tela avisa antes, a ficha passa a dizer o mesmo que a estadia (com quem e quando) e o cartaz confirma; com a comida igual, nada é gravado nem avisado', async () => {
  const { page } = await casaC();
  await abrirCI(page, 'Muda'); assert.ok(!ANTES.test(await faixa(page)), 'sem mexer, sem aviso');
  await comer(page, { cafe: 20 }); assert.ok(ANTES.test(await faixa(page)), 'o aviso antes de salvar: ' + await faixa(page));
  await salvar(page);
  const f = await ficha(page, 'Muda'), e = await ultima(page, 'Muda');
  assert.strictEqual(g(f), '20/50/50', 'a ficha: ' + await cartaz(page)); assert.strictEqual(g(e.ficha.alim), g(f), 'a estadia e a ficha dizem o mesmo');
  assert.ok(f.conf.estado === 'mudou' && f.conf.quem && f.conf.ts >= ms(HOJE + 'T14:00:00'), JSON.stringify(f.conf)); assert.match(await cartaz(page), MUDOU);
  await abrirCI(page, 'Igual');
  await avaliar(page, () => { setSeg('ciAlimUnid', ''); ciRefSet('cafe', 'racao', ' 50 '); ciRefSet('jantar', 'racao', '50,0'); document.getElementById('ciAlimMarca').value = '  '; });
  assert.ok(!ANTES.test(await faixa(page)), 'espaço e unidade vazia não são diferença');
  await salvar(page); assert.ok(await ultima(page, 'Igual'), 'o check-in salvou');
  assert.strictEqual((await ficha(page, 'Igual')).conf.ts, ms('2026-12-10T10:00:00'), 'a ficha não foi regravada'); assert.ok(!/A ficha de/.test(await cartaz(page)), await cartaz(page));
  await abrirCI(page, 'Vazia'); await comer(page, { almoco: 40 }); await salvar(page);
  assert.deepStrictEqual([g(await ficha(page, 'Vazia')), (await ficha(page, 'Vazia')).conf.estado], ['-/40/-', 'confirmado'], 'a ficha vazia aprende na primeira vez');
});
prova('AC9', 'AC9: comida em branco, refeição marcada sem quantidade ou só «Não trouxe ração» — o plano da ficha fica como estava', async () => {
  const { page } = await casaC();
  await abrirCI(page, 'Branco'); await avaliar(page, () => { ciRefsZerar(); ciRefToggle('cafe'); }); assert.ok(!ANTES.test(await faixa(page)));
  await avaliar(page, () => ciAlimConfirmar('mudou')); await salvar(page);
  assert.ok(await ultima(page, 'Branco')); assert.strictEqual(g(await ficha(page, 'Branco')), '50/50/50');
  await abrirCI(page, 'Semracao'); await avaliar(page, () => ciAlimSemRacaoAlternar()); await salvar(page);
  assert.strictEqual((await ultima(page, 'Semracao')).alimentacao.sem_racao, true, 'fica na estadia'); assert.strictEqual((await ficha(page, 'Semracao')).conf.ts, ms('2026-12-10T10:00:00'));
});
async function corrigir(page, x, id) { await abrirCI(page, x); await avaliar(page, (i) => ciCorrigirExistente(i), id); await esperar(150); }
prova('AC7', 'AC7: o check-in corrigido que acrescenta um complemento, sem tocar em «Mudou» — a estadia e a ficha dizem a mesma coisa; a tela avisou antes e confirmou depois', async () => {
  const { page } = await casaC(); await corrigir(page, 'Corrige', 'e01');
  assert.ok(!ANTES.test(await faixa(page)));
  await avaliar(page, () => ciRefSet('cafe', 'extra', '1/2 ovo cozido')); assert.match(await faixa(page), ANTES);
  await salvar(page);
  const f = await ficha(page, 'Corrige'), e = await lerBanco(page, 'auaulandia/estadias/e01');
  assert.strictEqual(e.ficha.alim.refs.fixas.cafe.extra, '1/2 ovo cozido', await cartaz(page)); assert.strictEqual(f.refs.fixas.cafe.extra, '1/2 ovo cozido', 'a ficha acompanhou');
  assert.match(await cartaz(page), MUDOU); assert.match(await cartaz(page), /1\/2 ovo cozido/);
});
prova('AC17', 'AC17: corrigir sem mexer na comida, corrigir comida «só desta vez» e corrigir estadia antiga não mudam a ficha (e a tela diz «continua como está»); com o toque em «Mudou», muda', async () => {
  const { page } = await casaC();
  await corrigir(page, 'Naomexe', 'e02'); await avaliar(page, () => { document.getElementById('ciSaida').value = '2027-01-02'; }); assert.ok(!ANTES.test(await faixa(page)));
  await salvar(page); assert.strictEqual((await lerBanco(page, 'auaulandia/estadias/e02')).saida, '2027-01-02', await cartaz(page)); assert.strictEqual(g(await ficha(page, 'Naomexe')), '50/50/50');
  await corrigir(page, 'Sodesta', 'e03'); assert.match(await faixa(page), /a ficha continua como está/); await comer(page, { cafe: 71 }); assert.match(await faixa(page), /a ficha continua como está/);
  await salvar(page); assert.strictEqual(g((await lerBanco(page, 'auaulandia/estadias/e03')).ficha.alim), '71/70/70', await cartaz(page)); assert.strictEqual(g(await ficha(page, 'Sodesta')), '50/50/50'); assert.match(await cartaz(page), /continua como está/);
  await corrigir(page, 'Antiga', 'e04'); await comer(page, { cafe: 72 }); assert.match(await faixa(page), /a ficha continua como está/);
  await avaliar(page, () => { document.getElementById('ciEntrada').value = '2026-11-01'; document.getElementById('ciSaida').value = '2026-11-05'; });
  await salvar(page); assert.strictEqual(g((await lerBanco(page, 'auaulandia/estadias/e04')).ficha.alim), '72/50/50'); assert.strictEqual(g(await ficha(page, 'Antiga')), '50/50/50');
  await corrigir(page, 'Sodesta', 'e03'); await comer(page, { cafe: 73 }); await avaliar(page, () => ciAlimConfirmar('mudou')); assert.match(await faixa(page), ANTES);
  await salvar(page); assert.strictEqual(g(await ficha(page, 'Sodesta')), '73/70/70', 'o toque em «Mudou» leva para a ficha');
});
prova('AC18', 'AC18: quem não pode editar ficha, ou a ficha recusando a gravação — o check-in fica salvo e a tela diz que a ficha não mudou', async () => {
  const { page } = await casaC();
  await abrirCI(page, 'Semacesso'); await avaliar(page, () => { window.__pode = canEditPel; canEditPel = function () { return false; }; }); await comer(page, { cafe: 21 });
  assert.match(await faixa(page), /O seu acesso não muda a ficha/); await salvar(page); await avaliar(page, () => { canEditPel = window.__pode; });
  assert.strictEqual(g((await ultima(page, 'Semacesso')).ficha.alim), '21/50/50'); assert.strictEqual(g(await ficha(page, 'Semacesso')), '50/50/50'); assert.match(await cartaz(page), NAO); assert.match(await cartaz(page), /O check-in está salvo/);
  await abrirCI(page, 'Recusa'); await comer(page, { cafe: 22 });
  await avaliar(page, (k) => { window.__ref = DB.ref; DB.ref = function (p) { const r = window.__ref.apply(DB, arguments); if (String(p || '').indexOf('daycare/cadastro/' + k) === 0) { r.update = r.set = function () { return Promise.reject(new Error('recusa de teste')); }; } return r; }; }, KC('Recusa'));
  await salvar(page); await avaliar(page, () => { DB.ref = window.__ref; });
  assert.strictEqual(g((await ultima(page, 'Recusa')).ficha.alim), '22/50/50'); assert.strictEqual(g(await ficha(page, 'Recusa')), '50/50/50'); assert.match(await cartaz(page), NAO);
});
prova('AC16', 'AC16: Salvar num FILHOt e abrir outro antes de o banco responder — a ficha e a estadia do primeiro recebem a comida dele; a do segundo não recebe nada; a leitura atrasada do primeiro não escreve na tela do segundo', async () => {
  const { page } = await casaC();
  await abrirCI(page, 'Um'); await comer(page, { cafe: 88, almoco: 88, jantar: 88 });
  await avaliar(page, (dois) => { window.__op.latencia = 250; ciSalvar(); ciEscolher(PELUDINHOS.findIndex((p) => p.n === dois)); }, N('Dois'));
  for (let i = 0; i < 40; i++) { await esperar(100); if (await avaliar(page, () => window.__alertas.length > 0 && window.__banco.pendentes() === 0)) break; }
  await avaliar(page, () => { window.__op.latencia = 0; });
  assert.strictEqual(g(await ficha(page, 'Um')), '88/88/88', 'a do primeiro recebe o plano dele: ' + await cartaz(page)); assert.strictEqual(g(await ficha(page, 'Dois')), '50/50/50'); assert.strictEqual((await ficha(page, 'Dois')).conf.ts, ms('2026-12-10T10:00:00'));
  const e = await ultima(page, 'Um'); assert.ok(e && e.nome === N('Um') && g(e.ficha.alim) === '88/88/88', 'a estadia é do primeiro: ' + JSON.stringify(e && [e.nome, e.refKey])); assert.ok(!(await ultima(page, 'Dois')), 'nenhuma estadia no segundo');
  // a leitura da última hospedagem do 1º chega depois de abrir o 2º: a comida dele não cai na tela do 2º
  await avaliar(page, (n) => { window.__op.latencia = 300; ciEscolher(PELUDINHOS.findIndex((p) => p.n === n[0])); window.__op.latencia = 30; ciEscolher(PELUDINHOS.findIndex((p) => p.n === n[1])); }, [N('Velha'), N('Dois')]);
  await esperar(700); await avaliar(page, () => { window.__op.latencia = 0; });
  assert.strictEqual(await planoNaTela(page), '50/50/50', 'a tela do segundo com a comida dele');
  // e o ✎ Corrigir aberto antes de a leitura voltar: a tela fica com a comida da estadia corrigida, não com a da ficha
  await avaliar(page, (n) => { window.__op.latencia = 300; ciEscolher(PELUDINHOS.findIndex((p) => p.n === n)); window.__op.latencia = 20; ciCorrigirExistente('e10'); }, N('Ultimaso'));
  await esperar(700); await avaliar(page, () => { window.__op.latencia = 0; });
  assert.strictEqual(await planoNaTela(page), '33/33/33', 'a leitura atrasada não troca a comida da estadia que está sendo corrigida');
});
prova('AC11', 'AC11: o próximo check-in nasce da comida mais nova — a da última hospedagem quando a ficha está atrasada; a da ficha quando ela é mais nova, ou quando a estadia é só cópia, foi cancelada ou terminou em «só desta vez»', async () => {
  const { page } = await casaC(); const r = {};
  for (const x of ['Velha', 'Nova', 'Copiada', 'Cancelada', 'Ultimaso', 'Corrigida']) { await abrirCI(page, x); r[x] = await planoNaTela(page); if (x === 'Velha') r.aviso = [ANTES.test(await faixa(page)), /última hospedagem/.test(await faixa(page)), await avaliar(page, () => CI_ALIM_PLANO_TINHA)]; }
  assert.deepStrictEqual(r, { Velha: '33/33/33', aviso: [true, true, true], Nova: '50/50/50', Copiada: '50/50/50', Cancelada: '50/50/50', Ultimaso: '50/50/50', Corrigida: '33/33/33' });
  const d = await avaliar(page, (F) => { const alim = (q) => ({ alim: { tipo: 'Ração', refs: { fixas: { cafe: { on: true, racao: q } } } } }), b = { status: 'ativa', _ts: 100, ficha: alim('9'), origem: 'checkin', assinatura: 'x' }, d1 = (o) => ciComidaData(Object.assign({}, b, o));
    return [d1({}), d1({ origem: 'aba-hospedes' }), d1({ origem: 'aba-hospedes', checkinFeito: { ts: 500 } }), d1({ checkinFeito: { ts: 500 } }), d1({ _ultimaEdicao: { ts: 400 }, _ts: 400 }), d1({ datas_historico: { a: 1 }, _ts: 400 }),
      d1({ origem: 'aba-hospedes', correcoes: [{ quando: 300, antes: { ficha: alim('8') } }, { quando: 700, antes: { ficha: alim('9') } }] }), d1({ alteracoes: { a: { quando: 900, comida: { ficha: true } }, b: { quando: 950, comida: { antes: 1 } } } }),
      d1({ alteracoes: { b: { quando: 950, comida: { ficha: false } }, a: { quando: 900, comida: { ficha: true } } } }), ciComidaMaisNova([b], { conf: { ts: 100 } }), ciComidaMaisNova([b], { conf: {} }), ciComidaMaisNova([Object.assign({}, b, { _ts: 900, ficha: {} })], { conf: { ts: 100 } })]; });
  assert.deepStrictEqual(d, [100, 0, 0, 500, 0, 0, 300, 900, 0, null, null, null], 'a data da comida; no empate ou na dúvida, a ficha');
});
prova('AC10', 'AC10: com hospedagem ativa, o bloco da ficha mostra a comida da estadia, com as datas; depois da saída, com duas ativas, sem comida ou com as estadias não lidas, mostra a da ficha', async () => {
  const { page } = await casaC();
  const r = await avaliar(page, (L) => { const D = document.createElement('div'), t = (n) => { const p = PELUDINHOS.find((x) => x.n === n); D.innerHTML = fichaPlanoAlimHospHTML(pelExtra(p), p); return D.querySelector('.fres-leitura').textContent; };
    const o = L.map(t); const v = CF_ESTADIAS_LIDO; CF_ESTADIAS_LIDO = false; o.push(t(L[0])); CF_ESTADIAS_LIDO = v; abrirPeludinho(PELUDINHOS.findIndex((x) => x.n === L[0])); o.push(/Nesta hospedagem, de 27\/12 a 31\/12/.test(document.body.textContent)); D.innerHTML = fichaPlanoAlimHospHTML({}); o.push(/Ainda não há plano/.test(D.textContent)); return o; }, ['Ativa', 'Encerrada', 'Dupla', 'Semcomida'].map(N));
  assert.match(r[0], /^Nesta hospedagem, de 27\/12 a 31\/12: Ração\. Café da manhã: 77g de ração/);
  r.slice(1, 5).forEach((t, i) => assert.ok(/^Ração — Café da manhã: 50g de ração/.test(t), i + ': ' + t)); assert.deepStrictEqual(r.slice(5), [true, true]);
});
prova('AC12', 'AC12: marca «Ração» (ou igual ao tipo) não se repete no texto; a marca de verdade continua', async () => {
  const { page } = await casaC();
  const r = await avaliar(page, () => { const refs = { fixas: { cafe: { on: true, racao: '20', natural: '100', extra: '1/2 ovo cozido' }, almoco: { on: true, racao: '50' }, jantar: { on: true, racao: '50' } } }, t = (m, tipo) => fichaPlanoAlimHospTexto({ tipo, marca: m, refs });
    return [t('Ração', 'Ração'), t(' racao ', 'Ração + natural'), t('Comida natural', 'Comida natural'), t('Marca Exemplo', 'Ração'), t('', 'Ração')]; });
  // 6.131: a quantidade que o tipo esconde não aparece (a natural no tipo «Ração», a ração no tipo «Comida natural»)
  const J = ' · Almoço: 50g de ração · Jantar: 50g de ração', L = 'Café da manhã: 20g de ração + 1/2 ovo cozido' + J, Q = ': quantidade a confirmar';
  assert.deepStrictEqual(r, ['Ração. ' + L, 'Ração + natural. Café da manhã: 20g de ração + 100g de natural + 1/2 ovo cozido' + J, 'Comida natural. Café da manhã: 100g de natural + 1/2 ovo cozido · Almoço' + Q + ' · Jantar' + Q, 'ração Marca Exemplo · Ração — ' + L, 'Ração — ' + L]);
});
prova('AC13', 'AC13 e pernoite: o hóspede sem ficha e a estadia sem referência têm um cartão cada; a pernoite continua cobrando a resposta sobre a comida', async () => {
  const d = await casaD(); await almoco(d.page); const l = await cartoes(d.page);
  assert.deepStrictEqual(['Novo Teste', 'Pipoca Sem Ref Teste'].map((n) => doNome(l, n).length), [1, 1]); assert.ok(/68 gramas/.test(doNome(l, 'Novo Teste')[0].txt));
  const { page } = await casaC(); await abrirCI(page, 'Pernoite');
  assert.deepStrictEqual(await avaliar(page, () => { ciTipoEstadia = 'pernoite'; const f = () => window.__falta0().some((x) => x && x.f === 'ciAlimConfirma'); const a = f(); ciAlimConfirmar('confirmado'); const b = f(); ciTipoEstadia = 'hospedagem'; return [a, b]; }), [true, false]);
});

// ================================================================== volta 1 do QA (29/12/2026): os achados F1 a F8
// A ficha é de Zuca; a hospedagem `z1`, com a referência dela, está no nome de Zaza. Agosto é a hospedagem que ninguém encerrou.
const NOMESV = ['Zuca', 'Homo', 'Agosto', 'Velhinha', 'Acresce', 'Sozinha', 'Volta', 'Voltanova', 'Voltarecusa', 'Racao', 'Racaomudou', 'Racaocorrige', 'Errado', 'Errada2', 'Certo', 'L0', 'L5', 'L60', 'L250', 'Semrede', 'Troca1', 'Troca2', 'Marca'];
function casaVolta() {
  const cadastro = {}, s = {}; NOMESV.forEach((x) => { cadastro[KC(x)] = { alim_plano: Object.assign(plano(50, 50, 50), { conf: CONF('2026-12-10T10:00:00') }) }; });
  ['L0', 'L5', 'L60', 'L250', 'Semrede', 'Troca1'].forEach((x) => { cadastro[KC(x)].alim_plano.conf = CONF('2026-12-28T10:00:00'); });
  const E = (x, q, o) => almDe(est(N(x), T0(x), o || {}), plano(q, q, q)), agosto = { entrada: '2026-08-01', saida: '2026-08-05', _ts: ms('2026-08-01T09:00:00') };
  const dez = { entrada: '2026-12-10', saida: '2026-12-12', status: 'finalizada', _ts: ms('2026-12-10T10:00:00') };
  s.z1 = almDe(est('Zaza Teste', T0('Zuca'), { refKey: KC('Zuca') }), plano(65, 65, 65)); s.h1 = almDe(est(N('Homo'), 'Outra Tutora Teste'), plano(64, 64, 64));
  s.q1 = E('Agosto', 10, agosto); s.q2 = E('Agosto', 50, dez); s.w1 = E('Velhinha', 10, agosto); s.w2 = E('Velhinha', 50, dez); s.r1 = E('Acresce', 10, agosto); s.r2 = E('Acresce', 50, dez);
  s.p1 = E('Sozinha', 10, Object.assign({}, agosto, { status: 'finalizada' }));
  ['Volta', 'Racaocorrige'].forEach((x, i) => { s['v' + i] = E(x, 50); }); ['L0', 'L5', 'L60', 'L250', 'Semrede', 'Troca1'].forEach((x) => { s['c' + x] = E(x, 77); });
  // a última é só a cópia da pernoite, com marca; a comida mais nova é a de antes dela, sem marca
  s.m1 = E('Marca', 33, { status: 'finalizada', entrada: '2026-12-15', saida: '2026-12-18', _ts: ms('2026-12-15T09:00:00') });
  s.m2 = almDe(est(N('Marca'), T0('Marca'), { status: 'finalizada', origem: 'pernoite-recepcao', assinatura: null, entrada: '2026-12-20', saida: '2026-12-21', _ts: ms('2026-12-20T09:00:00') }), plano(11, 11, 11, { marca: 'Marca Copiada', tipo: 'Ração + natural' }));
  return { peludinhos: NOMESV.map((x) => ({ n: N(x), tutor: T0(x), raca: 'SRD', dias: [] })), cadastro, estadias: s, banco: {}, papel: 'gestao', planilha: [] };
}
const casaV = () => pagina('volta1', '14:00:00', casaVolta());
const datas = (page, a, b) => avaliar(page, (d) => { document.getElementById('ciEntrada').value = d[0]; document.getElementById('ciSaida').value = d[1]; }, [a, b]);
const estadia = (page, id) => lerBanco(page, 'auaulandia/estadias/' + id);
const CONTINUA = /continua como está/;
// Salvar de novo na mesma tela, com ele já hospedado: a pergunta do app, respondida com SUBSTITUIR.
async function substituir(page) {
  await avaliar(page, () => { window.__z0 = zEscolha; zEscolha = function (t, l, b) { const x = (b || []).find((y) => /SUBSTITUIR/.test(y.t)); if (x) setTimeout(x.fn, 0); else window.__z0.apply(null, arguments); }; zTexto = function () { return Promise.resolve('a tutora voltou atrás na comida'); }; window.__alertas = []; });
  await salvar(page); await avaliar(page, () => { zEscolha = window.__z0; });
}

prova('F1', 'F1: a hospedagem no nome de OUTRO, ligada a esta ficha pela referência — não pré-preenche, não vai para a ficha (nem com «Mudou»), e a tela diz de quem ela é; a que está ligada a outra ficha, também não', async () => {
  const { page } = await casaV();
  await abrirCI(page, 'Zuca'); assert.strictEqual(await planoNaTela(page), '50/50/50', 'o check-in novo nasce da ficha dela');
  await corrigir(page, 'Zuca', 'z1'); await comer(page, { cafe: 66 }); assert.match(await faixa(page), /A ficha de Zuca Teste continua como está: esta hospedagem está no nome de Zaza Teste/);
  await avaliar(page, () => ciAlimConfirmar('mudou')); assert.ok(!ANTES.test(await faixa(page)), await faixa(page));
  await salvar(page); assert.strictEqual(g((await estadia(page, 'z1')).ficha.alim), '66/65/65', await cartaz(page));
  assert.strictEqual(g(await ficha(page, 'Zuca')), '50/50/50', 'a comida do outro não entra na ficha'); assert.match(await cartaz(page), /continua como está: esta hospedagem está no nome de Zaza/);
  await corrigir(page, 'Homo', 'h1'); assert.match(await cartaz(page), /ESTA ESTADIA NÃO É DE HOMO/, 'a de outra ficha nem abre (6.131)'); assert.strictEqual(await avaliar(page, () => ciCorrigindoId), null);
  assert.strictEqual(await planoNaTela(page), '50/50/50', 'a comida do outro não chegou à tela'); assert.strictEqual(g(await ficha(page, 'Homo')), '50/50/50');
  // «Mudar comida e remédio» na mesma hospedagem: a comida dela muda, a ficha do outro não é oferecida
  const m = await avaliar(page, async () => { const o = [], esp = (t) => new Promise((r) => setTimeout(r, t)); for (const id of ['z1', 'v0']) { mcrAbrirEstadia(id, 'hospedes'); await esp(200); o.push([MCR.id, MCR.fichaIncerta, MCR.ficha, /Guardar também na ficha/.test(document.getElementById('mcrTela').textContent)]); mcrFechar(); } return o; });
  assert.deepStrictEqual(m, [['z1', true, false, false], ['v0', false, true, true]]);
  // na hora de gravar, contra a estadia lida do banco (ela pode ter mudado de ficha em outro aparelho)
  const r = await avaliar(page, (k) => { const p = PELUDINHOS.find((x) => pelKey(x) === k), t = (e) => { const D = { p, gravar: true, tocou: true }; ciPlanoConferirEstadia(D, e, 'id1'); return [D.gravar, D.motivo || '', D.estadia]; };
    return [t({}), t({ refKey: k, nome: p.n }), t({ refKey: k, nome: 'Zaza Teste' }), t({ refKey: 'outro__outra', nome: p.n })]; }, KC('Zuca'));
  assert.deepStrictEqual(r, [[true, '', 'id1'], [true, '', 'id1'], [false, 'outro-nome', 'id1'], [false, 'outra-ficha', 'id1']]);
});
prova('F3', 'F3: o bloco da ficha não mostra a comida da hospedagem no nome de outro; o nome de hoje do cadastro continua valendo', async () => {
  const { page } = await casaV();
  const r = await avaliar(page, (k) => { const D = document.createElement('div'), p = PELUDINHOS.find((x) => pelKey(x) === k), t = () => { D.innerHTML = fichaPlanoAlimHospHTML(pelExtra(p), p); return D.textContent; };
    const o = [t()], v = pelCadCache[k]; pelCadCache[k] = Object.assign({}, v, { n: 'Zaza Teste' }); o.push(t()); pelCadCache[k] = v; return o; }, KC('Zuca'));
  assert.ok(/Café da manhã: 50g/.test(r[0]) && !/Nesta hospedagem/.test(r[0]), r[0]); assert.match(r[1], /Nesta hospedagem.*(65|66)g/);
});
prova('F2', 'F2: acertar SÓ a data (Corrigir) ou acrescentar item numa hospedagem de agosto, com a ficha em dia — o próximo check-in nasce da ficha, e a ficha continua; corrigir a COMIDA da de agosto, também', async () => {
  const { page } = await casaV();
  const proximo = async (x) => { await avaliar(page, () => { ciEditandoId = null; ciCorrigindoId = null; }); await abrirCI(page, x); return planoNaTela(page); };
  await corrigir(page, 'Agosto', 'q1'); await datas(page, '2026-08-01', '2026-08-06'); await salvar(page); assert.strictEqual((await estadia(page, 'q1')).saida, '2026-08-06', await cartaz(page));
  assert.strictEqual(await proximo('Agosto'), '50/50/50', 'só a data mudou');
  await corrigir(page, 'Velhinha', 'w1'); await comer(page, { cafe: 12 }); assert.match(await faixa(page), CONTINUA); await datas(page, '2026-08-01', '2026-08-05'); await salvar(page);
  assert.strictEqual(g((await estadia(page, 'w1')).ficha.alim), '12/10/10', await cartaz(page)); assert.deepStrictEqual([g(await ficha(page, 'Velhinha')), await proximo('Velhinha')], ['50/50/50', '50/50/50']);
  await abrirCI(page, 'Acresce'); await avaliar(page, () => ciAcrescentarNoExistente('r1')); await esperar(150); await datas(page, '2026-08-01', '2026-08-06'); await salvar(page);
  assert.strictEqual(((await estadia(page, 'r1')).checkinFeito || {}).via, 'acrescentar', await cartaz(page)); assert.strictEqual(await proximo('Acresce'), '50/50/50', 'o acrescentar não é «a comida mudou»');
  // a única hospedagem dele, encerrada em agosto, com a ficha confirmada em dezembro: a ficha é mais nova que ela
  await corrigir(page, 'Sozinha', 'p1'); await comer(page, { cafe: 13 }); assert.match(await faixa(page), /confirmada depois desta hospedagem/); await datas(page, '2026-08-01', '2026-08-05'); await salvar(page);
  assert.deepStrictEqual([g((await estadia(page, 'p1')).ficha.alim), g(await ficha(page, 'Sozinha')), await proximo('Sozinha')], ['13/10/10', '50/50/50', '50/50/50'], await cartaz(page));
  // com «Mudou», vai; e a correção seguinte da mesma hospedagem continua acompanhando (o plano da ficha veio dela)
  await corrigir(page, 'Sozinha', 'p1'); await comer(page, { cafe: 14 }); await avaliar(page, () => ciAlimConfirmar('mudou')); await datas(page, '2026-08-01', '2026-08-05'); await salvar(page); assert.strictEqual(g(await ficha(page, 'Sozinha')), '14/10/10');
  await corrigir(page, 'Sozinha', 'p1'); await comer(page, { cafe: 15 }); assert.match(await faixa(page), ANTES); await datas(page, '2026-08-01', '2026-08-05'); await salvar(page); assert.strictEqual(g(await ficha(page, 'Sozinha')), '15/10/10', await cartaz(page));
});
prova('F2-pura', 'F2 e F8 (U4, U5): a data da comida e a vez da hospedagem — a correção só conta quando mudou a comida; cópia, «sem ração», antes da troca de ficha e hospedagem que não é a mais nova não vencem', async () => {
  const { page } = await casaV();
  const r = await avaliar(page, () => {
    const alim = (q) => ({ alim: { tipo: 'Ração', refs: { fixas: { cafe: { on: true, racao: q } } } } }), b = { status: 'ativa', _ts: 100, ficha: alim('9'), origem: 'checkin', assinatura: 'x' }, d = (o, a) => ciComidaData(Object.assign({}, b, o), a);
    const so = [{ quando: 700, antes: { ficha: alim('9'), entrada: 'x' } }], comida = [{ quando: 700, antes: { ficha: alim('8') } }];
    const o = { datas: [d({ checkinFeito: { ts: 900, via: 'corrigir' }, correcoes: so }), d({ checkinFeito: { ts: 900, via: 'substituir' }, correcoes: so }), d({ checkinFeito: { ts: 900, via: 'acrescentar' }, _ultimaEdicao: { ts: 900 } }),
      d({ checkinFeito: { ts: 900, via: 'corrigir' }, correcoes: comida }), d({ correcoes: comida }, true), d({}, true), d({ alimentacao: { sem_racao: true } }), d({ origem: 'pernoite-recepcao', checkinFeito: { ts: 900, via: 'corrigir' } }), d({ origem: 'pernoite-recepcao', checkinFeito: { ts: 900 } }),
      d({ correcoes: comida, trocaFicha: { t: { ts: 800 } } }), d({ correcoes: comida, trocaFicha: { t: { ts: 600 } } })] };
    const E = (en, sa, st, ex) => Object.assign({ refKey: 'a', nome: 'A', entrada: en, saida: sa, status: st || 'ativa' }, ex), H = '2026-12-29', T = { ag: E('2026-08-01', ''), de: E('2026-12-10', '2026-12-12', 'finalizada'), ca: E('2026-12-20', '2026-12-22', 'cancelada'), fu: E('2027-01-10', '2027-01-12') };
    const v = (id, tirar) => { const M = Object.assign({}, T); (tirar || []).forEach((k) => delete M[k]); return ciEstadiaVale(id, T[id], M, H); };
    o.vale = [v('ag'), v('ag', ['de']), v('de', ['fu']), v('de')];   // a de agosto aberta com outra depois; sozinha (a futura não conta para quem está na casa); a de dezembro com a cancelada depois; com a futura
    const F = { conf: { ts: 500 } }, com = (q, en, ex) => Object.assign({}, b, { ficha: alim(q), entrada: en }, ex), n = (l) => { const x = ciComidaMaisNova(l, F); return x ? x.ficha.alim.refs.fixas.cafe.racao : 'ficha'; };
    o.nova = [n([com('1', '2026-08-01', { correcoes: comida }), com('2', '2026-12-10')]), n([com('1', '2026-08-01', { correcoes: comida })]), n([com('1', '2026-08-01', { correcoes: comida }), com('2', '2026-12-10', { status: 'cancelada' })]),
      n([com('1', '2026-08-01', { _ts: 600 }), com('2', '2026-12-10', { origem: 'aba-hospedes', _ts: 900 })]), n([com('1', '2026-08-01', { correcoes: comida }), com('2', '2026-12-10', { origem: 'aba-hospedes', _ts: 900 })])];
    return o; });
  assert.deepStrictEqual(r, { datas: [0, 0, 0, 700, 0, 100, 0, 0, 0, 0, 700], vale: [false, true, true, false], nova: ['ficha', '1', '1', '1', 'ficha'] });
});
prova('F4', 'F4: salvar, voltar atrás na mesma tela e salvar de novo — a ficha acompanha a volta, na correção e no check-in novo; se a ficha recusou, salvar de novo tenta outra vez', async () => {
  const { page } = await casaV();
  await corrigir(page, 'Volta', 'v0'); await comer(page, { cafe: 99 }); await salvar(page); assert.strictEqual(g(await ficha(page, 'Volta')), '99/50/50', await cartaz(page));
  await comer(page, { cafe: 50 }); assert.match(await faixa(page), ANTES, 'a tela avisa que a ficha volta junto'); await substituir(page);
  assert.deepStrictEqual([g((await estadia(page, 'v0')).ficha.alim), g(await ficha(page, 'Volta'))], ['50/50/50', '50/50/50'], await cartaz(page));
  await abrirCI(page, 'Voltanova'); await comer(page, { jantar: 98 }); await salvar(page); assert.strictEqual(g(await ficha(page, 'Voltanova')), '50/50/98');
  await comer(page, { jantar: 50 }); assert.match(await faixa(page), ANTES); await substituir(page);
  assert.deepStrictEqual([g((await ultima(page, 'Voltanova')).ficha.alim), g(await ficha(page, 'Voltanova'))], ['50/50/50', '50/50/50'], await cartaz(page));
  await abrirCI(page, 'Voltarecusa'); await comer(page, { cafe: 97 });
  await avaliar(page, (k) => { window.__ref = DB.ref; DB.ref = function (p) { const r = window.__ref.apply(DB, arguments); if (String(p || '').indexOf('daycare/cadastro/' + k) === 0) r.update = r.set = function () { return Promise.reject(new Error('recusa de teste')); }; return r; }; }, KC('Voltarecusa'));
  await salvar(page); await avaliar(page, () => { DB.ref = window.__ref; });
  assert.match(await cartaz(page), NAO); assert.strictEqual(g(await ficha(page, 'Voltarecusa')), '50/50/50'); assert.match(await faixa(page), ANTES);
  await substituir(page); assert.strictEqual(g(await ficha(page, 'Voltarecusa')), '97/50/50', await cartaz(page));
});
prova('F5', 'F5: «Não trouxe ração» com a comida da casa escrita no lugar — a ficha não muda, a faixa diz uma coisa só e o próximo check-in vem da ficha; com «Mudou», muda; ao reabrir, a marca volta e não se perde', async () => {
  const { page } = await casaV(); const lata = () => ['cafe', 'almoco', 'jantar'].forEach((k) => { ciRefSet(k, 'racao', ''); ciRefSet(k, 'extra', '1 lata da casa'); });
  await abrirCI(page, 'Racao'); await avaliar(page, () => ciAlimSemRacaoAlternar()); await avaliar(page, lata);
  let f = await faixa(page); assert.ok(!ANTES.test(f), f); assert.match(f, /a ficha dele continua dizendo o que ele come de verdade/); assert.match(f, /toque em «Mudou»/);
  await salvar(page); assert.strictEqual(g(await ficha(page, 'Racao')), '50/50/50', await cartaz(page)); assert.match(await cartaz(page), /continua como está: hoje ele não trouxe ração/);
  const id = await avaliar(page, (k) => Object.keys(EST_TODAS).find((x) => EST_TODAS[x].refKey === k), KC('Racao')); assert.strictEqual((await estadia(page, id)).ficha.alim.refs.fixas.cafe.extra, '1 lata da casa');
  await corrigir(page, 'Racao', id); assert.strictEqual(await avaliar(page, () => !!CI_ALIM_SEM_RACAO), true, 'a marca volta ao reabrir'); await avaliar(page, () => ciRefSet('cafe', 'extra', '2 latas da casa')); await salvar(page);
  assert.deepStrictEqual([(await estadia(page, id)).alimentacao.sem_racao, g(await ficha(page, 'Racao'))], [true, '50/50/50'], 'a correção não tira a marca nem leva a comida da casa para a ficha');
  await avaliar(page, () => { ciEditandoId = null; ciCorrigindoId = null; }); await abrirCI(page, 'Racao'); assert.strictEqual(await planoNaTela(page), '50/50/50', 'o próximo check-in');
  await abrirCI(page, 'Racaomudou'); await avaliar(page, () => ciAlimSemRacaoAlternar()); await avaliar(page, lata); await avaliar(page, () => ciAlimConfirmar('mudou'));
  f = await faixa(page); assert.match(f, ANTES); assert.ok(!/continua dizendo/.test(f), 'uma coisa só: ' + f); await salvar(page); assert.strictEqual((await ficha(page, 'Racaomudou')).refs.fixas.cafe.extra, '1 lata da casa');
});
prova('F6', 'F6: o check-in feito no FILHOt errado — a ficha guarda o plano de antes (com quem e quando); a troca de ficha avisa e devolve esse plano; retomar não repete; plano arrumado à mão não é trocado', async () => {
  const { page } = await casaV(); const de = KC('Errado'), antes = await ficha(page, 'Errado');
  await abrirCI(page, 'Errado'); await comer(page, { cafe: 90, almoco: 90, jantar: 90 }); await salvar(page);
  const id = await avaliar(page, (k) => Object.keys(EST_TODAS).find((x) => EST_TODAS[x].refKey === k), de); let f = await ficha(page, 'Errado');
  assert.deepStrictEqual([g(f), g(f.anterior), f.anterior.conf, f.conf.estadia, f.conf.estado], ['90/90/90', '50/50/50', antes.conf, id, 'mudou']);
  await corrigir(page, 'Errado', id); await comer(page, { cafe: 91 }); await salvar(page); f = await ficha(page, 'Errado');
  assert.deepStrictEqual([g(f), g(f.anterior), f.anterior.anterior === undefined], ['91/90/90', '50/50/50', true], 'a 2ª gravação da mesma hospedagem não perde o de antes: ' + await cartaz(page));
  const trocar = (k, i) => avaliar(page, async (o) => { hospAssinarPorSenha = function () { return { ok: true, nome: 'Gestão Teste', papel: 'gestao' }; }; const esp = (t) => new Promise((r) => setTimeout(r, t));
    HOSP_CORR = null; hospCorrigirAbrir(o.id, { origem: 'hospedes' }); hospCorrEscolher('trocar'); hospTrocarAlvo(PELUDINHOS.findIndex((p) => p.n === 'Certo Teste')); await esp(80); const tela = document.body.textContent, conf = ((HOSP_CORR.plano || {}).conferir || []).map((c) => c.k).filter((k) => /comida/.test(k));
    if (o.antes) { const p = JSON.parse(JSON.stringify(window.__banco.ler('daycare/cadastro/' + o.de + '/alim_plano'))); p.refs.fixas.cafe.racao = '44'; p.conf = { estado: 'mudou', quem: 'Recepção Teste', ts: Date.now() }; window.__banco.poe('daycare/cadastro/' + o.de + '/alim_plano', p); }
    const r = await Promise.race([hospTrocarGravar('foi lançada na ficha errada hoje', 'x'), esp(3000).then(() => 'demorou')]); return { r, tela: /Volta para a ficha de Err\S+ Teste[^]*50g de ração/.test(tela), conf, passo: HOSP_CORR && HOSP_CORR.msg }; }, { id: i, de: k, antes: k !== de });
  const t = await trocar(de, id); assert.ok(t.r && t.r.ok, JSON.stringify(t)); assert.ok(t.tela, 'o cartaz diz o que volta'); assert.deepStrictEqual(t.conf, ['c0_comida-da-antiga']);
  assert.deepStrictEqual(await ficha(page, 'Errado'), antes, 'a ficha errada voltou a ser a de antes, com quem e quando'); assert.strictEqual(await avaliar(page, (k) => pelCadCache[k].alim_plano.refs.fixas.cafe.racao, de), '50', 'e a tela também');
  assert.strictEqual(g(await ficha(page, 'Certo')), '50/50/50', 'a ficha certa não muda sozinha'); assert.strictEqual((await estadia(page, id)).refKey, KC('Certo'));
  await avaliar(page, async (o) => { const tf = window.__banco.ler('auaulandia/estadias/' + o.id + '/trocaFicha'), tk = Object.keys(tf)[0]; window.__banco.poe('daycare/cadastro/' + o.de + '/alim_plano/refs/fixas/cafe/racao', '45'); await hospTrocaAplicar(o.id, tk, tf[tk], 'Gestão Teste'); }, { id, de });
  assert.strictEqual(g(await ficha(page, 'Errado')), '45/50/50', 'aplicar de novo não devolve outra vez');
  await avaliar(page, () => { HOSP_CORR = null; hospCorrRender(); }); await abrirCI(page, 'Errada2'); await comer(page, { cafe: 90 }); await salvar(page);
  const id2 = await avaliar(page, (k) => Object.keys(EST_TODAS).find((x) => EST_TODAS[x].refKey === k), KC('Errada2')), t2 = await trocar(KC('Errada2'), id2); assert.ok(t2.r && t2.r.ok, JSON.stringify(t2));
  assert.strictEqual(g(await ficha(page, 'Errada2')), '44/50/50', 'quem arrumou à mão com o cartaz aberto manda');
  await avaliar(page, () => { HOSP_CORR = null; hospCorrRender(); });
});
prova('F7', 'F7: Hóspedes › Corrigir, com a rede de 0 a 250 ms — a tela fica com a comida da hospedagem (77), e salvar só a data não troca a comida servida; se a hospedagem não abre, a da ficha volta; abrir outro no meio não mistura', async () => {
  const { page } = await casaV(); const r = {};
  for (const l of [0, 5, 60, 250]) {
    await avaliar(page, (o) => { if (!window.__falta0) { window.__falta0 = ciFaltandoBloqueios; ciFaltandoBloqueios = function () { return []; }; } window.__op.latencia = o.l; HOSP_CORR = { id: o.i, e: EST_TODAS[o.i] }; hospCorrigirInformacao(o.i); }, { i: 'cL' + l, l }); await esperar(l * 3 + 250);
    const tela = await planoNaTela(page); await avaliar(page, () => { window.__op.latencia = 0; document.getElementById('ciSaida').value = '2027-01-04'; MED_GATE_ULTIMO['auaulandia|' + ciKey()] = true; window.__alertas = []; }); await salvar(page);
    const e = await estadia(page, 'cL' + l); r[l] = [tela, g(e.ficha.alim), e.saida, g(await ficha(page, 'L' + l))];
  }
  const certo = ['77/77/77', '77/77/77', '2027-01-04', '50/50/50']; assert.deepStrictEqual(r, { 0: certo, 5: certo, 60: certo, 250: certo });
  // a leitura da hospedagem falha: o pré-preenchimento descartado é refeito
  await avaliar(page, (n) => { window.__ref = DB.ref; DB.ref = function (p) { const x = window.__ref.apply(DB, arguments); if (p === 'auaulandia/estadias/cSemrede') x.once = function () { return new Promise((ok, nao) => setTimeout(() => nao(new Error('sem rede de teste')), 200)); }; return x; };
    window.__op.latencia = 60; ciEscolher(PELUDINHOS.findIndex((p) => p.n === n)); ciRefsZerar(); ciCorrigirExistente('cSemrede'); }, N('Semrede'));
  await esperar(700); await avaliar(page, () => { DB.ref = window.__ref; window.__op.latencia = 0; }); assert.strictEqual(await planoNaTela(page), '50/50/50', 'sem a hospedagem, vale a ficha');
  // ✎ Corrigir de um e, antes de abrir, outro FILHOt: a comida do primeiro não cai na tela do segundo
  await avaliar(page, (n) => { ciEscolher(PELUDINHOS.findIndex((p) => p.n === n[0])); window.__op.latencia = 200; ciCorrigirExistente('cTroca1'); window.__op.latencia = 0; ciEscolher(PELUDINHOS.findIndex((p) => p.n === n[1])); }, [N('Troca1'), N('Troca2')]);
  await esperar(500); assert.deepStrictEqual([await planoNaTela(page), await avaliar(page, () => ciCorrigindoId)], ['50/50/50', null], 'a tela do segundo');
});
prova('F8', 'F8: as provas que faltavam — «metade» vence «não comeu»; dois hóspedes com a mesma chave antiga não a usam; o hóspede com avulsa é uma linha; a comida da hospedagem mais nova entra inteira, sem a marca de outra', async () => {
  const Z = require(path.join(path.dirname(APP), 'hospedes-atividades.js')), dc = (a, b) => DC(a || '', b || ''), pk = (p) => KEY(p.n, p.tutor);
  const E = (nome, tutor, refKey) => ({ nome, tutor, refKey, status: 'ativa', entrada: '2026-12-27', saida: '2026-12-31' }), casa = (peludinhos, estadias) => ({ pronto: true, dia: HOJE, peludinhos, dcKey: dc, pelKey: pk, estadias });
  assert.deepStrictEqual([Z.marcaQueVale('nao', 'metade'), Z.marcaQueVale('metade', 'nao'), Z.marcaQueVale('metade', 'tudo')], ['metade', 'metade', 'tudo']);
  const l = Z.listarHospedesAtivos(casa([{ n: 'Maya', tutor: 'Ana' }, { n: 'Maya', tutor: 'Bia' }], { a: E('Maya', 'Ana Bia Teste', 'maya__ana'), b: E('Maya', 'Ana Bia Teste', 'maya__bia') })).itens;
  assert.deepStrictEqual(l.map((x) => [x.p.tutor, x.chaveEstadia]), [['Ana', undefined], ['Bia', undefined]], 'a marca de uma nunca vale para a outra');
  const p = { n: 'Avu', tutor: 'Lia' }; assert.strictEqual(Z.juntarTurma([{ p, i: 0 }, { p: { n: 'Avu', tutor: 'Lia Teste' }, i: 'av1', avulso: true }], casa([p], { a: E('Avu', 'Lia Teste', 'avu__lia') })).itens.length, 1);
  const { page } = await casaV(); await abrirCI(page, 'Marca');
  assert.deepStrictEqual([await planoNaTela(page), await avaliar(page, () => [document.getElementById('ciAlimMarca').value, segVal('ciAlimTipo')])], ['33/33/33', ['', 'Ração']]);
});

// ================================================================== volta 2 do QA (29/12/2026): os achados F10 a F13
const NOMESW = ['Lancada', 'Trocada', 'Iguala', 'Igualb', 'Legado', 'Legadob', 'Primeira', 'Primeirab', 'Pernova', 'Copnova', 'Copcomida', 'Semsaida', 'Futura', 'Vizinho', 'Sodata', 'Soitem'];
function casaVolta2() {
  const cadastro = {}, s = {}; NOMESW.forEach((x) => { cadastro[KC(x)] = { alim_plano: Object.assign(plano(50, 50, 50), { conf: CONF('2026-12-10T10:00:00') }) }; }); ['Primeira', 'Primeirab'].forEach((x) => { cadastro[KC(x)] = {}; });
  const E = (x, q, o) => almDe(est(N(x), T0(x), o || {}), plano(q, q, q)), copia = (o) => Object.assign({ origem: 'aba-hospedes', assinatura: null, entrada: '2026-12-28', _ts: ms('2026-12-28T18:00:00') }, o || {});
  // hospedagem de agora com uma cópia mais nova junto: a pernoite da Recepção (encerrada), a da aba Hóspedes, a cópia cuja comida alguém mudou
  s.p1 = E('Pernova', 50); s.p2 = E('Pernova', 50, copia({ origem: 'pernoite-recepcao', status: 'finalizada', saida: '2026-12-28' })); s.c1 = E('Copnova', 50); s.c2 = E('Copnova', 50, copia());
  s.m1 = E('Copcomida', 50); s.m2 = E('Copcomida', 58, copia({ alteracoes: { a1: { quando: ms('2026-12-28T19:00:00'), comida: { ficha: true } } } }));
  s.s1 = E('Semsaida', 10, { entrada: '2026-08-01', saida: '', _ts: ms('2026-08-01T09:00:00') }); s.s2 = E('Semsaida', 50, copia({ status: 'finalizada', saida: '2026-12-29' }));   // a de agosto que ninguém encerrou
  s.f1 = E('Futura', 50); s.f2 = E('Futura', 50, { entrada: '2027-01-10', saida: '2027-01-12', _ts: ms('2026-12-28T18:00:00') });
  s.v1 = E('Vizinho', 50); s.v2 = almDe(est('Outro Nome Teste', T0('Vizinho'), { refKey: KC('Vizinho'), entrada: '2026-12-28', saida: '2026-12-28', status: 'finalizada' }), plano(70, 70, 70));
  s.d1 = E('Sodata', 77, { checkinFeito: { ts: ms('2026-12-27T09:00:00'), quem: 'Recepção Teste' } }); s.d2 = E('Soitem', 77, { checkinFeito: { ts: ms('2026-12-27T09:00:00'), quem: 'Recepção Teste' } });
  return { peludinhos: NOMESW.map((x) => ({ n: N(x), tutor: T0(x), raca: 'SRD', dias: [] })), cadastro, estadias: s, banco: {}, papel: 'gestao', planilha: [] };
}
const casaW = () => pagina('volta2', '14:00:00', casaVolta2());
const soltar = (page) => avaliar(page, () => { ciEditandoId = null; ciCorrigindoId = null; HOSP_CORR = null; hospCorrRender(); });
const nascer = async (page, x) => { await soltar(page); await abrirCI(page, x); return planoNaTela(page); };
const idDe = (page, x) => avaliar(page, (k) => Object.keys(EST_TODAS).find((i) => EST_TODAS[i].refKey === k), KC(x));
// «Mudar comida e remédio» pela tela, com «Guardar também na ficha» como vem (ligado)
async function mudarComida(page, id, cafe) {
  await avaliar(page, (i) => { MCR = null; __medConectado = true; mcrAbrirEstadia(i, 'hospedes'); }, id); await esperar(250);
  const r = await avaliar(page, (q) => { const liga = MCR.ficha; mcrSetRef('cafe', 'racao', q); mcrSetMotivo('a tutora ligou e mudou a comida'); mcrSetQuem('Recepção Teste'); mcrConferir(); mcrGravar(); return liga; }, String(cafe));
  for (let i = 0; i < 20; i++) { await esperar(60); if (await avaliar(page, () => MCR.etapa === 'salvo' && window.__banco.pendentes() === 0)) break; }
  const fim = await avaliar(page, () => { const e = MCR.etapa; mcrFechar(); _cfIndexarEstadias(JSON.parse(JSON.stringify(window.__banco.ler('auaulandia/estadias')))); return e; }); assert.deepStrictEqual([r, fim], [true, 'salvo']);
}
// Hóspedes › Corrigir › Trocar a ficha, do cartaz à gravação: o que ele diz e a pendência que fica para a Gestão
async function trocarFicha(page, id, x) {
  await soltar(page);
  const t = await avaliar(page, async (o) => { hospAssinarPorSenha = function () { return { ok: true, nome: 'Gestão Teste', papel: 'gestao' }; }; const esp = (n) => new Promise((r) => setTimeout(r, n));
    hospCorrigirAbrir(o.id, { origem: 'hospedes' }); hospCorrEscolher('trocar'); hospTrocarAlvo(PELUDINHOS.findIndex((p) => p.n === o.n)); await esp(120); const D = document.createElement('div'); D.innerHTML = hospCorrHtml(HOSP_CORR);
    const r = await Promise.race([hospTrocarGravar('foi lançada na ficha errada hoje', 'x'), esp(3000).then(() => 'demorou')]); return { txt: D.textContent, ok: !!(r && r.ok) }; }, { id, n: N(x) });
  assert.ok(t.ok, 'a troca gravou'); await soltar(page); const tf = (await estadia(page, id)).trocaFicha;
  return { volta: /Volta para a ficha de/.test(t.txt), semAntes: /o de antes não ficou guardado/.test(t.txt), pendencias: Object.values(tf)[0].conferir.map((c) => c.tipo).filter((k) => /comida/.test(k)) };
}

prova('F10', 'F10: hospedagem no FILHOt errado, tudo pela tela — «Mudar comida e remédio» (com a ficha) e depois Corrigir: a troca devolve à ficha errada a comida DELA, e o próximo check-in dela nasce dessa', async () => {
  const { page } = await casaW();
  for (const [x, y, antesMuda] of [['Lancada', 'Trocada', true], ['Iguala', 'Igualb', false]]) {   // com e sem a ficha já gravada pelo check-in
    await nascer(page, x); const dela = await ficha(page, x); if (antesMuda) await comer(page, { cafe: 90 }); await salvar(page); const id = await idDe(page, x);
    await mudarComida(page, id, 80); let f = await ficha(page, x);
    assert.deepStrictEqual([g(f), f.anterior, f.conf.estadia, f.conf.via], ['80/50/50', dela, id, 'mudar-comida'], 'a ficha guarda o de antes também por «Mudar comida e remédio»');
    await soltar(page); await corrigir(page, x, id); await comer(page, { cafe: 85 }); await salvar(page); f = await ficha(page, x); assert.deepStrictEqual([g(f), f.anterior], ['85/50/50', dela], await cartaz(page));
    assert.deepStrictEqual(await trocarFicha(page, id, y), { volta: true, semAntes: false, pendencias: ['comida-da-antiga'] });
    assert.deepStrictEqual([await ficha(page, x), g(await ficha(page, y)), await nascer(page, x)], [dela, '50/50/50', '50/50/50'], 'nada da comida do outro fica na ficha errada');
  }
});
prova('F10-legado', 'F10: a ficha foi gravada DURANTE a hospedagem, sem dizer por qual (aparelho com a versão de antes) — o Corrigir não toma essa comida como «a de antes»: a troca não promete devolver, e a pendência «o de antes não ficou guardado» continua; ficha que estava vazia volta a ficar vazia', async () => {
  const { page } = await casaW();
  const antiga = (x, id, estado) => avaliar(page, (o) => { const pl = JSON.parse(JSON.stringify(window.__banco.ler('auaulandia/estadias/' + o.id + '/ficha/alim'))); pl.refs.fixas.cafe.racao = '80';
    const v = { tipo: pl.tipo, unidade: pl.unidade || '', marca: pl.marca || '', refs: pl.refs, conf: { estado: o.estado, quem: 'Recepção Teste', ts: Date.now() } }; window.__banco.poe('daycare/cadastro/' + o.k + '/alim_plano', v); pelCadCache[o.k].alim_plano = JSON.parse(JSON.stringify(v)); }, { k: KC(x), id, estado });
  await nascer(page, 'Legado'); await salvar(page); let id = await idDe(page, 'Legado'); await antiga('Legado', id, 'mudou'); await soltar(page); await corrigir(page, 'Legado', id); await comer(page, { cafe: 85 }); await salvar(page);
  let f = await ficha(page, 'Legado'); assert.deepStrictEqual([g(f), f.anterior === undefined, f.conf.estado], ['85/50/50', true, 'mudou'], await cartaz(page));
  assert.deepStrictEqual(await trocarFicha(page, id, 'Legadob'), { volta: false, semAntes: true, pendencias: ['comida-mudou'] });
  await nascer(page, 'Primeira'); await comer(page, { cafe: 81, almoco: 81, jantar: 81 }); await salvar(page); id = await idDe(page, 'Primeira'); await antiga('Primeira', id, 'confirmado'); await soltar(page); await corrigir(page, 'Primeira', id); await comer(page, { cafe: 86 }); await salvar(page);
  f = await ficha(page, 'Primeira'); assert.deepStrictEqual([g(f), f.conf.estado], ['86/81/81', 'confirmado']); await trocarFicha(page, id, 'Primeirab');
  assert.deepStrictEqual([await ficha(page, 'Primeira') || null, g(await ficha(page, 'Primeirab'))], [null, '86/81/81'], 'a comida é do outro: sai da ficha que estava vazia e vai para a certa');
  // no check-in novo, tudo o que a ficha tem é de antes dele; no Corrigir, a hospedagem começou quando foi criada (o id do banco), e não quando foi salva
  assert.deepStrictEqual(await avaliar(page, (ts) => { let id = '', n = ts; for (let i = 0; i < 8; i++) { id = HOSP_PUSH_CHARS[n % 64] + id; n = Math.floor(n / 64); } id += 'abcdefghijkl'; const t = (e) => { const D = { p: PELUDINHOS[0], gravar: true }; ciPlanoConferirEstadia(D, e, id); return D.desde; }; return [t({}), t({ entrada: '2026-12-20', _ts: ts + 9e8 }) - ts]; }, ms('2026-12-20T09:00:00')), [0, 0]);
});
prova('F12', 'F12: hospedagem de agora com uma cópia mais nova junto (pernoite da Recepção ou aba Hóspedes) — corrigir a comida vai para a ficha e para o próximo check-in; a cópia cuja comida alguém mudou, e a de agosto sem saída, continuam sem levar', async () => {
  const { page } = await casaW(); const r = {};
  for (const [x, id] of [['Pernova', 'p1'], ['Copnova', 'c1'], ['Futura', 'f1'], ['Copcomida', 'm1'], ['Semsaida', 's1']]) {
    await soltar(page); await corrigir(page, x, id); await comer(page, { cafe: 67 }); const a = await faixa(page); if (x === 'Semsaida') await datas(page, '2026-08-01', ''); await salvar(page);
    r[x] = [ANTES.test(a), CONTINUA.test(a), g((await estadia(page, id)).ficha.alim), g(await ficha(page, x))];
  }
  assert.deepStrictEqual(r, { Pernova: [true, false, '67/50/50', '67/50/50'], Copnova: [true, false, '67/50/50', '67/50/50'], Futura: [true, false, '67/50/50', '67/50/50'], Copcomida: [false, true, '67/50/50', '50/50/50'], Semsaida: [false, true, '67/10/10', '50/50/50'] }, await cartaz(page));
  assert.deepStrictEqual([await nascer(page, 'Pernova'), await nascer(page, 'Copnova'), await nascer(page, 'Semsaida')], ['67/50/50', '67/50/50', '50/50/50'], 'o próximo check-in');
  assert.strictEqual(g((await ficha(page, 'Pernova')).anterior), '50/50/50', 'o plano confirmado antes de a hospedagem começar é guardado como «o de antes»');
  // a hospedagem que já acabou, com a cópia feita depois dela, continua sem ser a mais nova
  assert.strictEqual(await avaliar(page, () => { const E = (en, sa, st, or) => ({ refKey: 'a', nome: 'A', entrada: en, saida: sa, status: st, origem: or }), T = { fim: E('2026-12-10', '2026-12-12', 'finalizada', 'checkin'), cop: E('2026-12-20', '2026-12-21', 'finalizada', 'aba-hospedes') }; return ciEstadiaVale('fim', T.fim, T, '2026-12-29'); }), false);
});
prova('F13', 'F13: a hospedagem mais nova no nome de OUTRO, com a mesma referência, não tira a vez da hospedagem dele — corrigir a comida vai para a ficha', async () => {
  const { page } = await casaW(); await soltar(page); await corrigir(page, 'Vizinho', 'v1'); await comer(page, { cafe: 42 }); assert.match(await faixa(page), ANTES); await salvar(page);
  assert.deepStrictEqual([g((await estadia(page, 'v1')).ficha.alim), g(await ficha(page, 'Vizinho')), g((await estadia(page, 'v2')).ficha.alim)], ['42/50/50', '42/50/50', '70/70/70'], await cartaz(page));
});
prova('F11', 'F11 (decisão, Dev Notes 4): ficha atrasada e check-in com outra comida — depois de acertar só a data, ou de um «Acrescentar», o próximo check-in nasce da ficha, e a tela diz que veio dela', async () => {
  const { page } = await casaW(); assert.deepStrictEqual([await nascer(page, 'Sodata'), await nascer(page, 'Soitem')], ['77/77/77', '77/77/77'], 'antes de mexer, a da hospedagem (AC11)');
  await soltar(page); await corrigir(page, 'Sodata', 'd1'); await datas(page, '2026-12-27', '2027-01-02'); await salvar(page); await nascer(page, 'Soitem'); await avaliar(page, () => ciAcrescentarNoExistente('d2')); await esperar(200); await salvar(page);
  assert.deepStrictEqual([(await estadia(page, 'd1')).checkinFeito.via, (await estadia(page, 'd2')).checkinFeito.via], ['corrigir', 'acrescentar'], await cartaz(page));
  for (const x of ['Sodata', 'Soitem']) { assert.strictEqual(await nascer(page, x), '50/50/50', x); assert.match(await faixa(page), /Isto veio da ficha dele/); assert.strictEqual(g(await ficha(page, x)), '50/50/50'); }
});

// ================================================================== volta 3 do QA (29/12/2026): F14, F15, Z1 e C1
// Toda hospedagem daqui foi criada em 27/12 às 9h. O plano de «antiga versão» diz quem e quando, mas não por qual hospedagem.
const CRIADA = ms('2026-12-27T09:00:00'), NOMESX = ['Engano', 'Enganov', 'Enganosem', 'Enganoleg', 'Enganomao', 'Enganofalha', 'Dupla1', 'Dupla2', 'Reabre', 'Reabrev', 'Reabremao', 'Reabrenova', 'Neto', 'Netob', 'Outrahosp', 'Outrahospb', 'Velhover', 'Velhoverb', 'Folga', 'Folgab', 'Foradela', 'Foradelab', 'Lata', 'Latab', 'Semmarca'];
function casaVolta3() {
  const cadastro = {}, s = {}; NOMESX.forEach((x) => { cadastro[KC(x)] = { alim_plano: Object.assign(plano(50, 50, 50), { conf: CONF('2026-12-10T10:00:00') }) }; }); ['Enganov', 'Reabrev'].forEach((x) => { cadastro[KC(x)] = {}; });
  const E = (x, q, o) => almDe(est(N(x), T0(x), Object.assign({ criado_ts: CRIADA }, o || {})), plano(q, q, q)), daVersaoAntiga = (x, ts, o) => { cadastro[KC(x)].alim_plano = Object.assign(plano(80, 50, 50), { conf: Object.assign({ estado: 'mudou', quem: 'Recepção Teste', ts }, o || {}) }); };
  s.leg = E('Enganoleg', 80); daVersaoAntiga('Enganoleg', CRIADA + 3600000);
  s.vv = E('Velhover', 80); daVersaoAntiga('Velhover', CRIADA + 6 * 3600000, { via: 'mudar-comida' });
  s.fo = E('Folga', 80); daVersaoAntiga('Folga', CRIADA - 5 * 3600000); s.fd = E('Foradela', 80); daVersaoAntiga('Foradela', CRIADA - 7 * 3600000);
  s.oh1 = E('Outrahosp', 50); s.oh2 = E('Outrahosp', 80, { entrada: '2026-12-28', criado_ts: CRIADA + 3600000 }); daVersaoAntiga('Outrahosp', CRIADA + 3700000, { estado: 'confirmado', estadia: 'oh2' }); delete cadastro[KC('Outrahospb')].alim_plano;
  ['Lata', 'Latab'].forEach((x, i) => { s['la' + i] = E(x, 0); s['la' + i].alimentacao = { sem_racao: true, quem: 'Recepção Teste', ts: CRIADA }; s['la' + i].ficha.alim = plano({ extra: '1 lata da casa' }, { extra: '1 lata da casa' }, { extra: '1 lata da casa' }); });
  s.sm = E('Semmarca', 50);   // uma hospedagem só, sem a marca (C1)
  return { peludinhos: NOMESX.map((x) => ({ n: N(x), tutor: T0(x), raca: 'SRD', dias: [] })), cadastro, estadias: s, banco: {}, papel: 'gestao', planilha: [] };
}
const casaX = () => pagina('volta3', '14:00:00', casaVolta3());
const texto = (t) => String(t || '').replace(/\s+/g, ' ');
// Hóspedes › Corrigir › Excluir, do cartaz à gravação: o que a tela diz antes e depois. `mexe` roda com o cartaz já aberto.
async function excluirHosp(page, id, mexe) {
  await soltar(page); await avaliar(page, (i) => { hospAssinarExclusaoPorSenha = function () { return { ok: true, nome: 'Gestão Teste', papel: 'gestao' }; }; tgCfgPronta = function () { return Promise.resolve(null); }; hospCorrigirAbrir(i, { origem: 'hospedes' }); hospCorrEscolher('excluir'); }, id);
  for (let i = 0; i < 40; i++) { await esperar(50); if (await avaliar(page, () => HOSP_CORR.passo === 'excluir')) break; await page.clock.fastForward(500); }
  const antes = await avaliar(page, () => { const D = document.createElement('div'); D.innerHTML = hospCorrHtml(HOSP_CORR); return D.textContent; }); if (mexe) await mexe();
  const r = await avaliar(page, () => Promise.race([hospExcluirGravar('foi lançada no FILHOt errado hoje', 'x', { planilha: 'manter', orcamento: 'manter' }), new Promise((ok) => setTimeout(() => ok({ erro: 'demorou' }), 4000))]));
  const depois = await avaliar(page, () => { const D = document.createElement('div'); D.innerHTML = hospCorrHtml(HOSP_CORR); return D.textContent; }), pend = await avaliar(page, (i) => hospPendenciasAbertas(EST_TODAS[i]).map((c) => c.tipo), id);
  assert.ok(r && r.ok, 'excluiu: ' + JSON.stringify(r)); assert.strictEqual((await estadia(page, id)).status, 'cancelada'); await soltar(page);
  return { antes: texto(antes), depois: texto(depois), pend };
}
// «Reabrir a hospedagem», do cartaz à gravação
async function reabrir(page, id) {
  await avaliar(page, (i) => { corrAssinar = function () { return { ok: true, nome: 'Gestão Teste', papel: 'gestao' }; }; window.__escolha = []; zEscolha = function (t, l) { window.__escolha.push([t].concat(l || []).join(' ')); }; window.__alertas = []; hospReabrirExcluidaAbrir(i); }, id); await esperar(200);
  const antes = await avaliar(page, async () => { const e = CORR_ATUAL.op.campos.map((c) => c.valor); corrToque('continuar', { valores: e }); return document.getElementById('corrBox').textContent; });
  const r = await avaliar(page, () => corrToque('confirmar', { motivo: 'a hospedagem aconteceu de verdade', senha: 'x' })); await esperar(200);
  const depois = await avaliar(page, () => { try { corrFechar(); } catch (e) { /* já fechou */ } return window.__escolha.concat(window.__alertas.map((a) => [a.t].concat(a.l).join(' '))).join(' '); });
  assert.ok(r && r.ok, 'reabriu: ' + JSON.stringify(r)); assert.strictEqual((await estadia(page, id)).status, 'ativa');
  return { antes: texto(antes), depois: texto(depois) };
}
const lancar = async (page, x, q) => { await nascer(page, x); await comer(page, q); await salvar(page); return idDe(page, x); };
const porNaFicha = (page, x, v) => avaliar(page, (o) => { window.__banco.poe('daycare/cadastro/' + o.k + '/alim_plano', o.v); pelCadCache[o.k] = Object.assign({}, pelCadCache[o.k], { alim_plano: JSON.parse(JSON.stringify(o.v)) }); }, { k: KC(x), v });
const NOVE = { cafe: 90, almoco: 90, jantar: 90 };

prova('F14', 'F14: hospedagem lançada no FILHOt errado e EXCLUÍDA — a ficha volta a dizer o que dizia antes (com quem e quando), o próximo check-in nasce disso, e a tela diz antes e depois; a que estava vazia volta a ficar vazia', async () => {
  const { page } = await casaX(); const dela = await ficha(page, 'Engano'); let id = await lancar(page, 'Engano', NOVE); assert.strictEqual(g(await ficha(page, 'Engano')), '90/90/90');
  let r = await excluirHosp(page, id); assert.deepStrictEqual([await ficha(page, 'Engano'), r.pend], [dela, []], 'a comida do outro sai da ficha: ' + r.depois);
  assert.match(r.antes, /A ficha de Engano Teste: «O que ele come» volta a ser o de antes desta hospedagem — Ração — Café da manhã: 50g de ração/); assert.match(r.depois, /A ficha de Engano Teste voltou a dizer o que dizia antes desta hospedagem/);
  assert.deepStrictEqual([await avaliar(page, (k) => pelCadCache[k].alim_plano.refs.fixas.cafe.racao, KC('Engano')), await nascer(page, 'Engano')], ['50', '50/50/50'], 'a tela e o próximo check-in');
  id = await lancar(page, 'Enganov', NOVE); assert.strictEqual((await ficha(page, 'Enganov')).conf.estado, 'confirmado'); r = await excluirHosp(page, id);
  assert.deepStrictEqual([await ficha(page, 'Enganov') || null, r.pend, await avaliar(page, (k) => pelCadCache[k].alim_plano === undefined, KC('Enganov'))], [null, [], true], r.depois);
  assert.match(r.antes, /A ficha de Enganov Teste: «O que ele come» foi escrito nesta hospedagem e antes estava vazio: volta a ficar vazio/); assert.match(r.depois, /A ficha de Enganov Teste voltou a ficar sem «O que ele come», como antes desta hospedagem/);
});
prova('F14-conferir', 'F14: sem o plano de antes guardado, ficha mexida com o cartaz aberto, ou o banco recusando — a ficha não é trocada, a tela não promete, e fica a pendência com o texto certo; «Conferido» fecha', async () => {
  const { page } = await casaX(); let r = await excluirHosp(page, 'leg');
  assert.deepStrictEqual([g(await ficha(page, 'Enganoleg')), r.pend], ['80/50/50', ['comida-mudou']]); assert.ok(!/volta a ser/.test(r.antes), r.antes);
  assert.match(r.antes, /o de antes não ficou guardado\. A ficha não muda sozinha: fica uma pendência para conferir com a tutora/); assert.match(r.depois, /Conferir .*1 item.*foi escrito nesta hospedagem, lançada por engano, e o de antes não ficou guardado: confira com a tutora de Enganoleg Teste e corrija na ficha/); assert.ok(!/veterin/.test(r.depois));
  assert.match(await avaliar(page, () => hospCorrLinha('leg', EST_TODAS.leg, 'cancelada').botao), /Conferir \(1\)/, 'o botão na linha do histórico');
  assert.deepStrictEqual(await avaliar(page, async () => { const p = hospPendenciasAbertas(EST_TODAS.leg)[0], q = await hospConferido('leg', p.tk, p.k, 'Gestão Teste'), e = window.__banco.ler('auaulandia/estadias/leg'); return [q.ok, hospPendenciasAbertas(EST_TODAS.leg).length, hospPendenciasAbertas(e).length, !!e.trocaFicha]; }), [true, 0, 0, false]);
  let id = await lancar(page, 'Enganomao', NOVE); const mao = Object.assign(plano(44, 44, 44), { conf: { estado: 'mudou', quem: 'Recepção Teste', ts: ms(HOJE + 'T15:30:00') } });
  r = await excluirHosp(page, id, () => porNaFicha(page, 'Enganomao', mao)); assert.deepStrictEqual([g(await ficha(page, 'Enganomao')), r.pend], ['44/44/44', []], 'quem arrumou à mão manda'); assert.match(r.depois, /A ficha de Enganomao Teste continua como está: ela mudou enquanto este cartaz estava aberto/);
  id = await lancar(page, 'Enganofalha', NOVE);
  r = await excluirHosp(page, id, () => avaliar(page, (k) => { window.__ref = DB.ref; DB.ref = function (p) { const x = window.__ref.apply(DB, arguments); if (String(p || '').indexOf('daycare/cadastro/' + k) === 0) x.update = x.set = function () { return Promise.reject(new Error('recusa de teste')); }; return x; }; }, KC('Enganofalha'))); await avaliar(page, () => { DB.ref = window.__ref; });
  assert.deepStrictEqual([g(await ficha(page, 'Enganofalha')), r.pend], ['90/90/90', ['comida-nao-voltou']]); assert.match(r.depois, /Atenção: a ficha de Enganofalha Teste ainda não voltou/);
  // o «de antes» é a comida de OUTRA hospedagem também excluída: não volta
  const a = await lancar(page, 'Neto', { cafe: 91, almoco: 91, jantar: 91 }); await avaliar(page, (i) => { const e = window.__banco.ler('auaulandia/estadias/' + i); e.status = 'finalizada'; window.__banco.poe('auaulandia/estadias/' + i, e); _cfIndexarEstadias(JSON.parse(JSON.stringify(window.__banco.ler('auaulandia/estadias')))); }, a);
  await lancar(page, 'Neto', { cafe: 92, almoco: 92, jantar: 92 }); const b = (await ficha(page, 'Neto')).conf.estadia; assert.ok(b && b !== a); await avaliar(page, (i) => { window.__banco.poe('auaulandia/estadias/' + i + '/status', 'cancelada'); EST_TODAS[i].status = 'cancelada'; }, a);
  r = await excluirHosp(page, b); assert.deepStrictEqual([g(await ficha(page, 'Neto')), r.pend], ['92/92/92', ['comida-mudou']], 'a comida da outra excluída não entra');
});
prova('F14-dupla', 'F14: hospedagem lançada DUAS vezes e uma excluída — a outra continua valendo com a mesma comida: a ficha em dia não volta para a comida velha; o plano que veio de outra hospedagem também não sai, nem vai para a ficha certa numa troca', async () => {
  const { page } = await casaX(); const id = await lancar(page, 'Dupla1', NOVE);
  await avaliar(page, (i) => { const e = window.__banco.ler('auaulandia/estadias/' + i); e.criado_ts = Date.now(); e._ts = Date.now(); window.__banco.poe('auaulandia/estadias/dup2', e); _cfIndexarEstadias(JSON.parse(JSON.stringify(window.__banco.ler('auaulandia/estadias')))); }, id);
  let r = await excluirHosp(page, id); assert.deepStrictEqual([g(await ficha(page, 'Dupla1')), r.pend], ['90/90/90', []], 'a ficha em dia continua'); assert.match(r.antes, /A ficha de Dupla1 Teste continua como está: outra hospedagem dele, de 2\d\/12, tem esta mesma comida/);
  const t = await trocarFicha(page, 'oh1', 'Outrahospb'); assert.deepStrictEqual([g(await ficha(page, 'Outrahosp')), await ficha(page, 'Outrahospb') || null, t.pendencias], ['80/50/50', null, ['comida-da-antiga']], 'a comida é da outra hospedagem do próprio FILHOt');
});
prova('F14-reabrir', 'F14: «Reabrir» a excluída — a ficha volta a acompanhar a hospedagem só se ninguém mexeu nela; mexida à mão, ou com hospedagem mais nova, continua como está, e a tela avisa', async () => {
  const { page } = await casaX();
  for (const [x, vazia] of [['Reabre', false], ['Reabrev', true]]) {
    const id = await lancar(page, x, NOVE), dela = await ficha(page, x); await excluirHosp(page, id); assert.strictEqual(g(await ficha(page, x)), vazia ? undefined : '50/50/50');
    const r = await reabrir(page, id); assert.deepStrictEqual(await ficha(page, x), dela, 'inteira, com o plano de antes dentro'); assert.match(r.antes, new RegExp('A ficha de ' + x + ' Teste volta a dizer a comida desta hospedagem')); assert.match(r.depois, new RegExp('A ficha de ' + x + ' Teste voltou a dizer a comida desta hospedagem'));
    assert.strictEqual(await avaliar(page, (k) => pelCadCache[k].alim_plano.refs.fixas.cafe.racao, KC(x)), '90'); if (!vazia) { await excluirHosp(page, id); assert.strictEqual(g(await ficha(page, x)), '50/50/50', 'excluir outra vez devolve outra vez'); }
  }
  let id = await lancar(page, 'Reabremao', NOVE); await excluirHosp(page, id); await porNaFicha(page, 'Reabremao', Object.assign(plano(41, 41, 41), { conf: { estado: 'mudou', quem: 'Recepção Teste', ts: ms(HOJE + 'T16:00:00') } }));
  await avaliar(page, (o) => { const x = Object.values(window.__banco.ler('auaulandia/estadias/' + o.id + '/exclusao'))[0]; window.__banco.poe('auaulandia/medicacao-agenda/' + o.k + '/itens/ci_r1', { nome: 'Remédio Teste', paradoEm: { motivo: 'hospedagem excluída (lançada por engano)', ts: x.ts } }); }, { id, k: KC('Reabremao') });
  let r = await reabrir(page, id); assert.strictEqual(g(await ficha(page, 'Reabremao')), '41/41/41');
  assert.match(await avaliar(page, () => { window.__alertas.find((a) => a.t === 'HOSPEDAGEM REABERTA').o.aoFechar(); return window.__escolha.join(' '); }), /Remédio Teste.*não voltaram/, 'com remédio parado, o aviso dele vem logo depois do da ficha'); const AVISA = /A ficha de \S+ Teste continua como está: ela mudou depois da exclusão\. Confira com a tutora/; assert.match(r.antes, AVISA); assert.match(r.depois, AVISA);
  id = await lancar(page, 'Reabrenova', NOVE); await excluirHosp(page, id);
  await avaliar(page, (o) => { const e = JSON.parse(JSON.stringify(window.__banco.ler('auaulandia/estadias/' + o))); delete e.exclusao; delete e.canceladaPor; delete e.canceladaTs; e.status = 'ativa'; e.entrada = '2026-12-29'; e.ficha.alim.refs.fixas.cafe.racao = '50'; window.__banco.poe('auaulandia/estadias/' + o + '/entrada', '2026-12-26'); window.__banco.poe('auaulandia/estadias/nova1', e); _cfIndexarEstadias(JSON.parse(JSON.stringify(window.__banco.ler('auaulandia/estadias')))); }, id);
  r = await reabrir(page, id); assert.strictEqual(g(await ficha(page, 'Reabrenova')), '50/50/50'); assert.match(r.antes, /A ficha de Reabrenova Teste continua como está: há outra hospedagem dele mais nova/); assert.match(r.depois, /continua como está: há outra hospedagem dele mais nova/);
});
prova('F15', 'F15 (a W13 do QA): plano gravado pela versão de antes DURANTE a hospedagem — «Mudar comida e remédio» e depois Corrigir não o chamam de «o de antes»; a troca não promete devolver e a pendência continua', async () => {
  const { page } = await casaX(); await mudarComida(page, 'vv', 85); let f = await ficha(page, 'Velhover'); assert.deepStrictEqual([g(f), f.anterior === undefined, f.conf.estadia], ['85/80/80', true, 'vv'], JSON.stringify(f.anterior));
  await soltar(page); await corrigir(page, 'Velhover', 'vv'); await comer(page, { cafe: 86 }); await salvar(page); f = await ficha(page, 'Velhover'); assert.deepStrictEqual([g(f), f.anterior === undefined], ['86/80/80', true], await cartaz(page));
  assert.deepStrictEqual(await trocarFicha(page, 'vv', 'Velhoverb'), { volta: false, semAntes: true, pendencias: ['comida-mudou'] });
});
prova('F15-folga', 'F15: a folga de 6 horas — a tela do check-in fica aberta enquanto o tutor conta tudo: o plano gravado até 6 h antes de a hospedagem nascer pode ser dela e não é «o de antes»; o de 7 h antes é, e a troca devolve', async () => {
  const { page } = await casaX(); const r = {};
  for (const [x, id, y] of [['Folga', 'fo', 'Folgab'], ['Foradela', 'fd', 'Foradelab']]) { await soltar(page); await corrigir(page, x, id); await comer(page, { cafe: 85 }); await salvar(page); const f = await ficha(page, x); r[x] = [g(f), f.anterior ? g(f.anterior) : null]; const t = await trocarFicha(page, id, y); r[x].push(t.volta, t.semAntes, g(await ficha(page, x))); }
  assert.deepStrictEqual(r, { Folga: ['85/80/80', null, false, true, '85/80/80'], Foradela: ['85/80/80', '80/50/50', true, false, '80/50/50'] });
});
// A regra do master f6de1c9, congelada aqui: quem a Zelozinha já reconhecia como hospedado (nome E tutor iguais aos da lista, ou um dos dois em branco).
function hospedadosDoMaster(dia) {
  const s = (v) => (typeof v === 'string' ? v.trim() : ''), vistos = {}, chaves = {}, out = [];
  Object.keys(EST_TODAS).forEach((id) => {
    const e = EST_TODAS[id]; if ((e.status || 'ativa') !== 'ativa' || !(e.entrada <= dia) || (e.saida && e.saida < dia)) return;
    const ref = s(e.refKey) || ('estadia:' + id); if (vistos[ref]) return; vistos[ref] = 1;
    const alvo = dcKey(e.nome, e.tutor), k = (p) => s(dcKey(p.n, p.tutor)), porRef = PELUDINHOS.filter((p) => pelKey(p) === s(e.refKey)), igual = PELUDINHOS.filter((p) => k(p) === alvo);
    const p = porRef.length > 1 ? null : (porRef.length === 1 ? ((s(e.nome) && s(e.tutor) && k(porRef[0]) !== alvo) ? null : porRef[0]) : (igual.length === 1 ? igual[0] : null));
    if (!p || pelInativo(p) || ehMoradorZeluz(p) || chaves[k(p)]) return; chaves[k(p)] = 1;
    out.push({ dcKey: k(p), estadia: id, entrada: e.entrada || '', saida: e.saida || '', nome: pelNome(p), tutor: String(p.tutor || '') });
  });
  return out;
}
function casaZelozinha() {
  const S = { peludinhos: [], cadastro: {}, estadias: {}, banco: {}, papel: 'gestao', planilha: [] };
  const F = (n, t, cad) => { S.peludinhos.push({ n, tutor: t, raca: 'SRD', dias: [] }); S.cadastro[KEY(n, t)] = cad || {}; }, H = (id, n, t, ref, o) => { S.estadias[id] = est(n, t, Object.assign({ refKey: ref }, o || {})); };
  F('Igual Teste', 'Ana Teste'); F('Curto Teste', 'Bia'); F('Xara Teste', 'Caio'); F('Xara Teste', 'Caio Teste Dias'); F('Antigo Teste', 'Davi Teste', { n: 'Atual Teste' }); F('Semtutor Teste', 'Eva Teste'); F('Pernoite Teste', 'Fabi Teste'); F('Pernoitec Teste', 'Gil'); F('Semref Teste', 'Hugo Teste'); F('Dono Trocado Teste', 'Iara Teste'); F('Apelido Teste', 'Joel Teste');
  H('z01', 'Igual Teste', 'Ana Teste', KEY('Igual Teste', 'Ana Teste')); H('z02', 'Curto Teste', 'Bia Teste de Lima', KEY('Curto Teste', 'Bia')); H('z03', 'Xara Teste', 'Caio Teste Dias', KEY('Xara Teste', 'Caio')); H('z04', 'Xara Teste', 'Caio Teste Dias', KEY('Xara Teste', 'Caio Teste Dias'));
  H('z05', 'Atual Teste', 'Davi Teste', KEY('Antigo Teste', 'Davi Teste')); H('z06', 'Semtutor Teste', '', KEY('Semtutor Teste', 'Eva Teste')); H('z07', 'Pernoite Teste', 'Fabi Teste', KEY('Pernoite Teste', 'Fabi Teste'), { origem: 'pernoite-recepcao', entrada: HOJE, saida: '2026-12-30' });
  H('z08', 'Pernoitec Teste', 'Gil Teste Reis', KEY('Pernoitec Teste', 'Gil'), { origem: 'pernoite-recepcao', entrada: HOJE, saida: '2026-12-30' }); H('z09', 'Semref Teste', 'Hugo Teste', null); H('z10', 'Outro Teste', 'Iara Teste', KEY('Dono Trocado Teste', 'Iara Teste')); H('z11', 'Outro Nome Teste', '', KEY('Apelido Teste', 'Joel Teste'));
  H('z12', 'Igual Teste', 'Ana Teste', KEY('Igual Teste', 'Ana Teste'), { entrada: '2027-01-05', saida: '2027-01-08' }); H('z13', 'Avulso Teste', 'Kiko Teste', KEY('Avulso Teste', 'Kiko Teste'));
  return S;
}
prova('Z1', 'Z1 (resposta da Adriana à pergunta 100, 29/12/2026): quem o app só reconhece como hospedado por causa deste conserto não entra na fila da Zelozinha; quem ela já reconhecia continua; a lista é a do master', async () => {
  const { page } = await pagina('zelozinha', '14:00:00', casaZelozinha());
  const r = await avaliar(page, new Function('dia', hospedadosDoMaster.toString() + '; return { fila: zelozinhaHospedadosDoDia(dia), master: hospedadosDoMaster(dia), cuidar: urg29MedHospedes(dia).itens.filter(function (o) { return typeof o.i === "number"; }).map(function (o) { return o.estadiaId; }).sort() };'), HOJE);
  assert.deepStrictEqual(r.fila, r.master, 'a lista do master, item por item'); assert.deepStrictEqual(r.fila.map((x) => x.estadia), ['z01', 'z04', 'z06', 'z07', 'z09', 'z11']);
  ['z02', 'z03', 'z05', 'z08'].forEach((id) => { assert.ok(r.cuidar.indexOf(id) >= 0, id + ' está hospedado, para cuidar dele'); assert.ok(!r.fila.some((x) => x.estadia === id), id + ' fica fora da fila'); });
});
prova('C1', 'C1: «Não trouxe ração» ligado — em «Mudar comida e remédio», «Guardar também na ficha» vem DESLIGADO, com o porquê; a comida da casa não vai para a ficha; quem quiser liga com um toque; sem a marca, vem ligado como sempre', async () => {
  const { page } = await casaX(); const tela = () => avaliar(page, () => [MCR.ficha, document.getElementById('mcrTela').textContent.replace(/\s+/g, ' ')]), abre = async (id) => { await avaliar(page, (i) => { MCR = null; __medConectado = true; mcrAbrirEstadia(i, 'hospedes'); }, id); await esperar(250); }, PORQUE = /Ele não trouxe ração: esta é a comida da casa, e a ficha continua dizendo o que ele come de verdade\. Para guardar assim mesmo, toque aqui em cima\./;
  const gravar = async () => { await avaliar(page, () => { mcrSetRef('cafe', 'extra', '2 latas da casa'); mcrSetMotivo('ele comeu bem e pediu mais'); mcrSetQuem('Recepção Teste'); mcrConferir(); mcrGravar(); }); for (let i = 0; i < 20; i++) { await esperar(60); if (await avaliar(page, () => MCR.etapa === 'salvo' && window.__banco.pendentes() === 0)) break; } assert.strictEqual(await avaliar(page, () => { const e = MCR.etapa; mcrFechar(); return e; }), 'salvo'); };
  await abre('la0'); let t = await tela(); assert.strictEqual(t[0], false, 'vem desligado'); assert.match(t[1], PORQUE); await gravar();
  assert.deepStrictEqual([(await estadia(page, 'la0')).ficha.alim.refs.fixas.cafe.extra, g(await ficha(page, 'Lata'))], ['2 latas da casa', '50/50/50'], 'a hospedagem muda, a ficha não');
  await abre('la1'); await avaliar(page, () => mcrToggleFicha()); t = await tela(); assert.strictEqual(t[0], true, 'um toque liga'); assert.ok(!PORQUE.test(t[1])); await gravar(); assert.strictEqual((await ficha(page, 'Latab')).refs.fixas.cafe.extra, '2 latas da casa');
  // um FILHOt com UMA hospedagem ativa: o Outrahosp tem duas até a F14-dupla trocar uma de ficha, e com duas a mudança não abre (é o certo)
  await abre('sm'); t = await tela(); assert.strictEqual(t[0], true, 'sem a marca, ligado como sempre'); assert.ok(!PORQUE.test(t[1])); await avaliar(page, () => mcrToggleSemRacao()); t = await tela(); assert.strictEqual(t[0], false, 'ligar a marca aqui também desliga'); assert.match(t[1], PORQUE);
  await avaliar(page, () => mcrToggleSemRacao()); assert.strictEqual((await tela())[0], true, 'marcou sem querer e desmarcou: volta como estava'); await avaliar(page, () => mcrFechar());
});

// ================================================================== volta 4 do QA (29/12/2026): F16 a F20
const NOMESY = ['Semnada', 'Verdade', 'Marcada', 'Baixada', 'Baixadav', 'Aparelho', 'Certa77', 'Agosto90', 'Trocou60', 'Copialeva', 'Pendencia', 'Instante', 'Lataabre', 'Escolhe', 'Naochegou', 'Mudoutoque', 'Semcarteira', 'Ultimavelha', 'Doisapar', 'Mesmacomida', 'Copiada9', 'Dobrada9', 'Socopia9'];
function casaVolta4() {
  const cadastro = {}, s = {}; NOMESY.forEach((x) => { cadastro[KC(x)] = { alim_plano: Object.assign(plano(50, 50, 50), { conf: CONF('2026-12-10T10:00:00') }) }; }); ['Semnada', 'Verdade', 'Baixadav', 'Aparelho', 'Instante', 'Copiada9', 'Dobrada9', 'Socopia9'].forEach((x) => { cadastro[KC(x)] = { obs: 'fica' }; });
  const E = (x, q, o) => almDe(est(N(x), T0(x), Object.assign({ criado_ts: CRIADA }, o || {})), plano(q, q, q)), fim = (dia, ate) => ({ status: 'finalizada', entrada: dia, saida: ate, _ts: ms(dia + 'T09:00:00'), criado_ts: ms(dia + 'T09:00:00') });
  s['-A1'] = E('Verdade', 52, fim('2026-12-15', '2026-12-18'));   // a chave vem antes da que o app cria, como no banco de verdade
  s.a2 = E('Certa77', 77, { status: 'finalizada' }); s.a3 = E('Agosto90', 90, fim('2026-08-01', '2026-08-05')); s.a4 = E('Trocou60', 77, fim('2026-12-12', '2026-12-14')); s.a5 = E('Trocou60', 60, fim('2026-12-20', '2026-12-22'));
  s.a6 = E('Pendencia', 80); cadastro[KC('Pendencia')].alim_plano = Object.assign(plano(80, 50, 50), { conf: { estado: 'mudou', quem: 'Recepção Teste', ts: CRIADA + 3600000 } }); s.a7 = E('Escolhe', 50);
  s.a8 = E('Lataabre', 0); s.a8.alimentacao = { sem_racao: true, quem: 'Recepção Teste', ts: CRIADA }; s.a8.ficha.alim = plano({ extra: '1 lata da casa' }, { extra: '1 lata da casa' }, { extra: '1 lata da casa' }); s.a9 = E('Ultimavelha', 33, fim('2026-12-01', '2026-12-03'));
  return { peludinhos: NOMESY.map((x) => ({ n: N(x), tutor: T0(x), raca: 'SRD', dias: [] })), cadastro, estadias: s, banco: {}, papel: 'gestao', planilha: [] };
}
const casaY = () => pagina('volta4', '14:00:00', casaVolta4());
const naEstadia = (page, id, v) => avaliar(page, (o) => { Object.keys(o.v).forEach((c) => window.__banco.poe('auaulandia/estadias/' + o.id + '/' + c, o.v[c])); _cfIndexarEstadias(JSON.parse(JSON.stringify(window.__banco.ler('auaulandia/estadias')))); }, { id, v });
const doUltimo = (page, x) => avaliar(page, (k) => Object.keys(EST_TODAS).filter((i) => EST_TODAS[i].refKey === k).sort((a, b) => hospCriadaEm(a, EST_TODAS[a]) - hospCriadaEm(b, EST_TODAS[b])).pop(), KC(x));
const semCadastro = (page, x) => avaliar(page, (k) => { pelCadCache[k] = {}; try { localStorage.removeItem('zeluz_pel_' + k); } catch (e) { /* sem cópia */ } }, KC(x));   // o cadastro dele ainda não chegou a este aparelho

prova('F16', 'F16: ficha SEM «O que ele come» e hospedagem lançada por engano, excluída — o próximo check-in não nasce com a comida dela: nasce em branco, ou com a da última hospedagem de verdade; salvo sem tocar em nada, a ficha continua vazia', async () => {
  const { page } = await casaY(); let id = await lancar(page, 'Semnada', NOVE); assert.strictEqual(g(await ficha(page, 'Semnada')), '90/90/90'); await excluirHosp(page, id); assert.ok(!(await ficha(page, 'Semnada')));
  assert.strictEqual(await nascer(page, 'Semnada'), '-/-/-', 'a comida da excluída não volta'); await salvar(page); const nova = await doUltimo(page, 'Semnada'); assert.ok(nova && nova !== id, 'salvou outra hospedagem: ' + await cartaz(page));
  assert.deepStrictEqual([g((await estadia(page, nova)).ficha.alim), await ficha(page, 'Semnada') || null], ['-/-/-', null], 'nem a hospedagem nova nem a ficha ficam com a comida do outro');
  await lancar(page, 'Verdade', NOVE); id = await doUltimo(page, 'Verdade'); await excluirHosp(page, id); assert.strictEqual(await nascer(page, 'Verdade'), '52/52/52', 'a última que vale é a de verdade');
  // a ficha que TEM comida: a marca (que ela não diz) também não vem da excluída
  await nascer(page, 'Marcada'); await comer(page, NOVE); await avaliar(page, () => { document.getElementById('ciAlimMarca').value = 'Marca Engano'; }); await salvar(page); id = await idDe(page, 'Marcada'); assert.strictEqual((await ficha(page, 'Marcada')).marca, 'Marca Engano'); await excluirHosp(page, id);
  assert.deepStrictEqual([await nascer(page, 'Marcada'), await avaliar(page, () => document.getElementById('ciAlimMarca').value)], ['50/50/50', '']);
});
prova('F16-copia', 'F16: a cópia (aba Hóspedes) feita antes da exclusão só repete a comida da excluída — com a ficha vazia, o próximo check-in também não nasce dela; se outra hospedagem de verdade diz a mesma comida, nasce; e segue valendo a cópia sem nenhuma exclusão, a que alguém mudou e a que diz outra comida', async () => {
  const { page } = await casaY();
  for (const [x, dobro, nasce] of [['Copiada9', false, '-/-/-'], ['Dobrada9', true, '90/90/90']]) { const id = await lancar(page, x, NOVE);
    await avaliar(page, (o) => { const T = window.__banco, e = T.ler('auaulandia/estadias/' + o.id); T.poe('auaulandia/estadias/zcopia' + o.x, { nome: e.nome, tutor: e.tutor, refKey: e.refKey, status: 'ativa', origem: 'aba-hospedes', entrada: '2026-12-30', saida: '2027-01-02', _ts: Date.now() + 60000, ficha: e.ficha });
      if (o.dobro) T.poe('auaulandia/estadias/-A' + o.x, Object.assign({}, e, { entrada: '2026-12-28' })); _cfIndexarEstadias(JSON.parse(JSON.stringify(T.ler('auaulandia/estadias')))); }, { id, x, dobro });
    await excluirHosp(page, id); assert.strictEqual(await nascer(page, x), nasce, x); }
  await avaliar(page, (so) => { const T = window.__banco; T.poe('auaulandia/estadias/zcopiaSo', Object.assign({}, T.ler('auaulandia/estadias/zcopiaCopiada9'), so));
    _cfIndexarEstadias(JSON.parse(JSON.stringify(T.ler('auaulandia/estadias')))); }, { nome: N('Socopia9'), tutor: T0('Socopia9'), refKey: KC('Socopia9') });
  assert.strictEqual(await nascer(page, 'Socopia9'), '90/90/90', 'só a cópia');
  await naEstadia(page, 'zcopiaCopiada9', { alteracoes: { m1: { quando: ms(HOJE + 'T13:00:00'), quem: 'Recepção Teste', comida: { ficha: true } } } });
  assert.strictEqual(await nascer(page, 'Copiada9'), '90/90/90', 'alguém confirmou a comida na própria cópia');
  await naEstadia(page, 'zcopiaCopiada9', { alteracoes: null, ficha: { medEmUso: 'Não', alim: plano(60, 60, 60) } });
  assert.strictEqual(await nascer(page, 'Copiada9'), '60/60/60', 'a cópia diz outra comida, que não é a da excluída');
});
prova('F16-baixa', 'F16: a baixa dada por cima da exclusão (tela velha) não traz de volta a comida da excluída, nem com a ficha vazia nem com a ficha em dia', async () => {
  const { page } = await casaY();
  for (const [x, nasce] of [['Baixadav', '-/-/-'], ['Baixada', '50/50/50']]) { const id = await lancar(page, x, NOVE); await excluirHosp(page, id); await naEstadia(page, id, { status: 'encerrada', encerradaEm: HOJE, encerradaTs: ms(HOJE + 'T16:00:00') }); assert.strictEqual(await nascer(page, x), nasce, x); }
});
prova('F16-aparelho', 'F16: a exclusão feita em OUTRO aparelho — a cópia guardada neste não traz de volta o plano que a ficha já não tem, nem no check-in nem na tela da ficha', async () => {
  const { page } = await casaY(); const id = await lancar(page, 'Aparelho', NOVE), k = KC('Aparelho');
  await avaliar(page, (o) => { window.__banco.poe('daycare/cadastro/' + o.k + '/alim_plano', null); pelCadCache[o.k] = { obs: 'fica' }; }, { k }); await naEstadia(page, id, { status: 'cancelada' });
  assert.ok(await avaliar(page, (c) => !!JSON.parse(localStorage.getItem('zeluz_pel_' + c) || '{}').alim_plano, k), 'a cópia do aparelho ainda tem o plano');
  assert.strictEqual(await nascer(page, 'Aparelho'), '-/-/-');
  assert.match(await avaliar(page, (n) => { const p = PELUDINHOS.find((x) => x.n === n); return fichaPlanoAlimHospHTML(pelExtra(p), p); }, N('Aparelho')), /Ainda não há plano alimentar/);
});
prova('F17', 'F17: a hospedagem certa é de antes desta versão (77, a ficha em 50) e foi lançada em dobro — excluir a segunda deixa a ficha em 77, a comida da que vale; comida mais velha que a ficha, ou que já não é a última dele, não segura', async () => {
  const { page } = await casaY(); const SETE = { cafe: 77, almoco: 77, jantar: 77 };
  await lancar(page, 'Certa77', SETE); let id = await doUltimo(page, 'Certa77'); assert.notStrictEqual(id, 'a2'); await naEstadia(page, 'a2', { status: 'ativa' }); let r = await excluirHosp(page, id);
  assert.deepStrictEqual([g(await ficha(page, 'Certa77')), r.pend], ['77/77/77', []]); assert.match(r.antes, /A ficha de Certa77 Teste continua como está: outra hospedagem dele, de 27\/12, tem esta mesma comida/); assert.strictEqual(await nascer(page, 'Certa77'), '77/77/77');
  await lancar(page, 'Agosto90', NOVE); id = await doUltimo(page, 'Agosto90'); await excluirHosp(page, id); assert.deepStrictEqual([g(await ficha(page, 'Agosto90')), await nascer(page, 'Agosto90')], ['50/50/50', '50/50/50'], 'a de agosto é mais velha que a ficha');
  await lancar(page, 'Trocou60', SETE); id = await doUltimo(page, 'Trocou60'); await excluirHosp(page, id); assert.deepStrictEqual([g(await ficha(page, 'Trocou60')), await nascer(page, 'Trocou60')], ['50/50/50', '60/60/60'], 'a última comida dele é 60, não 77');
});
prova('F18', 'F18 (decisão, Dev Notes 7) e C1: aberta com «Não trouxe ração» marcado, desmarcar NÃO liga «Guardar também na ficha» — o que está na tela ainda é a comida da casa; um toque liga; e a escolha de quem desligou não é trocada', async () => {
  const { page } = await casaY(); const abre = async (id) => { await avaliar(page, (i) => { MCR = null; __medConectado = true; mcrAbrirEstadia(i, 'hospedes'); }, id); await esperar(250); }, st = () => avaliar(page, () => [MCR.comida.semRacao, MCR.ficha]);
  const toca = (l) => avaliar(page, (x) => { x.forEach((f) => ({ sr: mcrToggleSemRacao, fi: mcrToggleFicha })[f]()); }, l);
  await abre('a8'); assert.deepStrictEqual(await st(), [true, false]); await toca(['sr']); assert.deepStrictEqual(await st(), [false, false]);
  await avaliar(page, () => { mcrSetMotivo('a tutora trouxe a ração agora'); mcrSetQuem('Recepção Teste'); mcrConferir(); mcrGravar(); }); for (let i = 0; i < 20; i++) { await esperar(60); if (await avaliar(page, () => MCR.etapa === 'salvo' && window.__banco.pendentes() === 0)) break; }
  assert.strictEqual(await avaliar(page, () => { const e = MCR.etapa; mcrFechar(); return e; }), 'salvo'); assert.strictEqual(g(await ficha(page, 'Lataabre')), '50/50/50', 'só desmarcar não leva a lata da casa para a ficha');
  await abre('a8'); assert.strictEqual((await st())[0], false, 'a marca saiu da hospedagem'); await avaliar(page, () => mcrFechar());
  await abre('a7'); await toca(['sr', 'fi', 'fi', 'sr']); assert.deepStrictEqual(await st(), [false, false], 'quem desligou de propósito fica desligado'); await toca(['fi']); assert.deepStrictEqual(await st(), [false, true]); await avaliar(page, () => { MCR = null; mcrFechar(); });
});
prova('F19', 'F19: o cadastro ainda não chegou ao aparelho, ou a ficha mudou em outro — o check-in não grava sozinho por cima do que ela diz, e a tela avisa; com «Mudou» grava, guarda o de antes, e a exclusão devolve', async () => {
  const { page } = await casaY(); const dela = await ficha(page, 'Naochegou'); await semCadastro(page, 'Naochegou'); let id = await lancar(page, 'Naochegou', NOVE);
  assert.deepStrictEqual(await ficha(page, 'Naochegou'), dela, 'a ficha no banco dizia 50: ' + await cartaz(page)); assert.match(await cartaz(page), /A ficha de Naochegou Teste continua como está: ela diz outra coisa, que ainda não tinha chegado a esta tela/); assert.strictEqual(g((await estadia(page, id)).ficha.alim), '90/90/90');
  assert.match(await faixa(page), /A ficha dele diz outra coisa: .*50g/, 'agora ela chegou: a faixa diz o que ela diz (F22)'); assert.ok(!ANTES.test(await faixa(page)), 'e o segundo Salvar também não grava sozinho'); const r = await excluirHosp(page, id); assert.deepStrictEqual([await ficha(page, 'Naochegou'), r.pend], [dela, []]); assert.ok(!/estava vazio/.test(r.antes), r.antes);
  await nascer(page, 'Mudoutoque'); await semCadastro(page, 'Mudoutoque'); await comer(page, NOVE); await avaliar(page, () => ciAlimConfirmar('mudou')); await salvar(page); id = await idDe(page, 'Mudoutoque'); let f = await ficha(page, 'Mudoutoque');
  assert.deepStrictEqual([g(f), g(f.anterior), f.conf.estado], ['90/90/90', '50/50/50', 'mudou'], await cartaz(page)); await excluirHosp(page, id); assert.strictEqual(g(await ficha(page, 'Mudoutoque')), '50/50/50');
  // a comida velha da última hospedagem, que veio porque a ficha não tinha chegado, não vai para a ficha
  await semCadastro(page, 'Ultimavelha'); assert.strictEqual(await nascer(page, 'Ultimavelha'), '33/33/33'); await salvar(page); assert.strictEqual(g(await ficha(page, 'Ultimavelha')), '50/50/50');
  // a carteira inteira ainda não chegou: a faixa diz antes
  await avaliar(page, () => { CARTEIRA_CARREGADA = false; }); await semCadastro(page, 'Semcarteira'); await nascer(page, 'Semcarteira'); await comer(page, NOVE); const t = await faixa(page); await salvar(page); const c = await cartaz(page); await avaliar(page, () => { CARTEIRA_CARREGADA = true; });
  assert.match(t, /O cadastro ainda não chegou a este aparelho: a ficha dele continua como está/); assert.ok(!/ainda não tem o que ele come/.test(t) && !ANTES.test(t), t); assert.match(c, /A ficha de Semcarteira Teste continua como está: o cadastro ainda não chegou a este aparelho/); assert.strictEqual(g(await ficha(page, 'Semcarteira')), '50/50/50');
  // outro aparelho mudou a ficha com esta tela aberta: vale a de lá; se ela já diz a mesma comida, nada a gravar nem a avisar
  const deLa = (q, h) => Object.assign(plano(q, q, q), { conf: { estado: 'mudou', quem: 'Outra Recepção Teste', ts: ms(HOJE + h) } });
  for (const [x, q, diz] of [['Doisapar', 44, true], ['Mesmacomida', 90, false]]) { await nascer(page, x); await comer(page, NOVE); await avaliar(page, (o) => window.__banco.poe('daycare/cadastro/' + o.k + '/alim_plano', o.v), { k: KC(x), v: deLa(q, 'T14:30:00') }); await salvar(page); f = await ficha(page, x);
    assert.deepStrictEqual([g(f), f.conf.quem, /continua como está/.test(await cartaz(page))], [q + '/' + q + '/' + q, 'Outra Recepção Teste', diz], await cartaz(page)); }
});
prova('F20', 'F20 (a Y15 do QA e as que faltavam): a cópia da aba Hóspedes não segura a comida errada na ficha; a pendência da exclusão some ao reabrir e volta na próxima exclusão; a ficha vazia preenchida no instante do Reabrir não é trocada', async () => {
  const { page } = await casaY(); const dela = await ficha(page, 'Copialeva'); let id = await lancar(page, 'Copialeva', NOVE);
  await avaliar(page, (i) => { const e = window.__banco.ler('auaulandia/estadias/' + i); window.__banco.poe('auaulandia/estadias/copia1', { nome: e.nome, tutor: e.tutor, refKey: e.refKey, status: 'ativa', origem: 'aba-hospedes', entrada: '2026-12-30', saida: '2027-01-02', _ts: Date.now() + 60000, ficha: e.ficha }); _cfIndexarEstadias(JSON.parse(JSON.stringify(window.__banco.ler('auaulandia/estadias')))); }, id);
  await excluirHosp(page, id); assert.deepStrictEqual(await ficha(page, 'Copialeva'), dela);
  const pend = () => avaliar(page, () => hospPendenciasAbertas(EST_TODAS.a6).length); await excluirHosp(page, 'a6'); assert.strictEqual(await pend(), 1); await reabrir(page, 'a6'); assert.strictEqual(await pend(), 0, 'reaberta: a comida é a dela'); await excluirHosp(page, 'a6'); assert.strictEqual(await pend(), 1);
  // alguém preenche a ficha entre a conferência e a gravação do Reabrir
  id = await lancar(page, 'Instante', NOVE); await excluirHosp(page, id); assert.ok(!(await ficha(page, 'Instante')));
  await avaliar(page, (o) => { window.__ref = DB.ref; window.__lidas = 0; const cam = 'daycare/cadastro/' + o.k + '/alim_plano'; DB.ref = function (p) { const r = window.__ref.apply(DB, arguments); if (p === cam) { const once = r.once; r.once = function () { return once.apply(r, arguments).then((s) => { window.__lidas += 1; if (window.__lidas === 2) window.__banco.poe(cam, o.v); return s; }); }; } return r; }; }, { k: KC('Instante'), v: Object.assign(plano(41, 41, 41), { conf: { estado: 'mudou', quem: 'Recepção Teste', ts: ms(HOJE + 'T16:00:00') } }) });
  const r = await reabrir(page, id); const lidas = await avaliar(page, () => { DB.ref = window.__ref; return window.__lidas; }); assert.deepStrictEqual([lidas, g(await ficha(page, 'Instante'))], [3, '41/41/41']); assert.match(r.depois, /A ficha de Instante Teste continua como está: ela mudou depois da exclusão/);
});

// ================================================================== volta 5 do QA (30/12/2026): F21 a F26
const NOMESZ = ['D12', 'D21', 'V12', 'V21', 'T123', 'T132', 'T312', 'T213', 'Dtroca', 'Dcerta', 'Doutra', 'Chega', 'Chegavazia', 'Chegamexida', 'Avisa', 'Semaviso', 'Esvazia', 'Corrigeaviso', 'Corrigechega', 'Depois', 'Respondida', 'Abaexc', 'Abavale', 'Mcrbanco', 'Mcrcai', 'Duasboas', 'Escondida', 'Depoisdata', 'Corrigida9', 'Ditaantes', 'Jafalou', 'Pergunta'];
const VAZIASZ = ['V12', 'V21', 'T132', 'T213', 'Chegavazia', 'Abaexc', 'Duasboas', 'Corrigida9', 'Ditaantes'];
function casaVolta5() {
  const cadastro = {}, s = {}; NOMESZ.forEach((x) => { cadastro[KC(x)] = VAZIASZ.includes(x) ? { obs: 'fica' } : { alim_plano: Object.assign(plano(50, 50, 50), { conf: CONF('2026-12-10T10:00:00') }) }; });
  const E = (x, q, o) => almDe(est(N(x), T0(x), Object.assign({ criado_ts: CRIADA }, o || {})), plano(q, q, q)), velha = { status: 'finalizada', entrada: '2026-12-01', saida: '2026-12-03', _ts: ms('2026-12-01T09:00:00'), criado_ts: ms('2026-12-01T09:00:00') };
  ['Chega', 'Chegavazia', 'Chegamexida', 'Respondida'].forEach((x, i) => { s['-Z' + i] = E(x, 77, velha); }); s['-Z8'] = E('Corrigeaviso', 50); s['-Z9'] = E('Corrigechega', 50); s['-ZA'] = E('Abavale', 61, velha);
  s['-AB'] = E('Duasboas', 30, velha); s['-AC'] = E('Duasboas', 52, Object.assign({}, velha, { entrada: '2026-12-15', saida: '2026-12-18', _ts: ms('2026-12-15T09:00:00'), criado_ts: ms('2026-12-15T09:00:00') }));
  s['-ZF'] = E('Jafalou', 70); s['-ZF'].ficha.alim.confirmacao = { estado: 'mudou', quem: 'Recepção Teste', ts: CRIADA }; s['-ZE'] = E('Depoisdata', 50); s['-ZD'] = E('Escondida', 60); ['cafe', 'almoco', 'jantar'].forEach((k) => { cadastro[KC('Escondida')].alim_plano.refs.fixas[k].natural = '100'; });   // no tipo «Ração», a tela não mostra a natural
  return { peludinhos: NOMESZ.map((x) => ({ n: N(x), tutor: T0(x), raca: 'SRD', dias: [] })), cadastro, estadias: s, banco: {}, papel: 'gestao', planilha: [] };
}
const casaZ = () => pagina('volta5', '14:00:00', casaVolta5());
// A mesma hospedagem lançada de novo, sem tocar na comida: na janela «já está hospedado», o botão «Criar mesmo assim» (ele duplica).
const emDobro = async (page, x) => {
  await avaliar(page, () => { window.__z0 = zEscolha; zEscolha = function (t, l, b) { const y = (b || []).find((z) => /duplica\)/.test(z.t)); if (y) { setTimeout(y.fn, 0); return undefined; } return window.__z0.apply(null, arguments); }; });
  try { await nascer(page, x); await salvar(page); return await doUltimo(page, x); } finally { await avaliar(page, () => { zEscolha = window.__z0; }); }
};
const salvarDeNovo = async (page) => { await substituir(page); assert.match(await cartaz(page), /SUBSTITUÍDO|CORREÇÃO SALVA/, 'o segundo Salvar gravou'); };
const deOutro = (q, h, extra) => Object.assign(plano(q, q, q), { conf: Object.assign({ estado: 'mudou', quem: 'Outra Recepção Teste', ts: ms(HOJE + h) }, extra || {}) });
// Outro aparelho gravou na ficha. `avisa`: o ouvinte do cadastro já trouxe a mudança a este aparelho (o cache trocado e a mesma chamada do ouvinte).
const naOutraTela = (page, x, pl, avisa) => avaliar(page, (o) => {
  window.__banco.poe('daycare/cadastro/' + o.k + '/alim_plano', o.pl); if (!o.avisa) return;
  pelCadCache = Object.assign({}, pelCadCache); pelCadCache[o.k] = JSON.parse(JSON.stringify(window.__banco.ler('daycare/cadastro/' + o.k) || {})); CARTEIRA_CARREGADA = true; if (typeof ciFichaChegou === 'function') ciFichaChegou();
}, { k: KC(x), pl, avisa: !!avisa });
// Abre o check-in novo antes de o cadastro chegar; `chega` traz o que está no banco, pelo caminho do ouvinte.
const semCarteira = (page, x) => avaliar(page, (k) => { window.__cad = pelCadCache; pelCadCache = {}; CARTEIRA_CARREGADA = false; try { localStorage.removeItem('zeluz_pel_' + k); } catch (e) { /* sem cópia */ } }, KC(x));
const chega = (page) => avaliar(page, () => { pelCadCache = window.__cad; CARTEIRA_CARREGADA = true; if (typeof ciFichaChegou === 'function') ciFichaChegou(); });
const OUTRA = /A ficha dele diz outra coisa: /, FICA = /Ao salvar, a ficha dele continua como está\. Se o certo é o que está nesta tela, toque em «Mudou»/, vazia = async (page, x) => g(await ficha(page, x)) || 'vazia';

prova('F21', 'F21: lançada em dobro no FILHOt errado — excluídas as duas, nas duas ordens, a ficha volta a dizer o de antes (ou volta a ficar vazia); depois da primeira, enquanto a outra vale, ela não muda', async () => {
  const { page } = await casaZ();
  for (const [x, ordem, antes, prox] of [['D12', [0, 1], '50/50/50', '50/50/50'], ['D21', [1, 0], '50/50/50', '50/50/50'], ['V12', [0, 1], 'vazia', '-/-/-'], ['V21', [1, 0], 'vazia', '-/-/-']]) {
    const ids = [await lancar(page, x, NOVE)]; ids.push(await emDobro(page, x)); assert.notStrictEqual(ids[0], ids[1], x + ': ' + await cartaz(page)); const f = await vazia(page, x);
    await excluirHosp(page, ids[ordem[0]]); assert.deepStrictEqual([f, await vazia(page, x)], ['90/90/90', '90/90/90'], x + ': a outra ainda vale'); await excluirHosp(page, ids[ordem[1]]);
    assert.deepStrictEqual([await vazia(page, x), await nascer(page, x)], [antes, prox], x);
  }
});
prova('F21-tres', 'F21: três lançamentos iguais, em quatro ordens de exclusão — só depois da última a ficha volta ao de antes', async () => {
  const { page } = await casaZ();
  for (const [x, ordem, antes] of [['T123', [0, 1, 2], '50/50/50'], ['T132', [0, 2, 1], 'vazia'], ['T312', [2, 0, 1], '50/50/50'], ['T213', [1, 0, 2], 'vazia']]) {
    const ids = [await lancar(page, x, NOVE)]; ids.push(await emDobro(page, x)); ids.push(await emDobro(page, x)); assert.strictEqual(new Set(ids).size, 3, x); const v = [];
    for (const i of ordem) { await excluirHosp(page, ids[i]); v.push(await vazia(page, x)); }
    assert.deepStrictEqual(v, ['90/90/90', '90/90/90', antes], x);
  }
});
prova('F21-trocada', 'F21: em dobro no errado, uma vai para a ficha certa (trocar) e a outra é excluída — a errada volta ao de antes; se a que ficou diz outra comida, a ficha não é mexida por ela', async () => {
  const { page } = await casaZ(); const a = await lancar(page, 'Dtroca', NOVE), b = await emDobro(page, 'Dtroca');
  await trocarFicha(page, a, 'Dcerta'); assert.strictEqual(await vazia(page, 'Dtroca'), '90/90/90', 'a outra ainda está nesta ficha'); await excluirHosp(page, b); assert.strictEqual(await vazia(page, 'Dtroca'), '50/50/50');
  const c = await lancar(page, 'Doutra', NOVE), d = await emDobro(page, 'Doutra'); await naEstadia(page, c, { status: 'cancelada' }); await naEstadia(page, d, { ficha: { medEmUso: 'Não', alim: plano(33, 33, 33) } });
  await excluirHosp(page, d); assert.strictEqual(await vazia(page, 'Doutra'), '90/90/90', 'a comida da ficha não é a desta hospedagem: ninguém adivinha');
});
prova('F22-chega', 'F22: o cadastro chega com o check-in aberto e a comida sem toque — a comida e a faixa se refazem com o que a ficha diz (inclusive quando ela diz que está vazia); salvo assim, a ficha não muda', async () => {
  const { page } = await casaZ(); assert.ok(/ciRenderCadastroFalta\(ciPelAtual\);[^\n]*\n[^\n]*\n[^\n]*ciFichaChegou\(\)/.test(html), 'o ouvinte do cadastro chama');
  await semCarteira(page, 'Chega'); assert.strictEqual(await nascer(page, 'Chega'), '77/77/77', 'sem o cadastro, a da última hospedagem'); await avaliar(page, () => { document.getElementById('ciAlimTraz').value = '321'; ciAlimSemRacaoAlternar(); ciAlimSemRacaoAlternar(); }); await chega(page);
  assert.deepStrictEqual([await planoNaTela(page), await avaliar(page, () => document.getElementById('ciAlimTraz').value)], ['50/50/50', '321']); assert.match(await faixa(page), /Isto veio da ficha dele/); assert.ok(!OUTRA.test(await faixa(page)));
  await salvar(page); assert.deepStrictEqual([g((await estadia(page, await doUltimo(page, 'Chega'))).ficha.alim), (await ficha(page, 'Chega')).conf.ts], ['50/50/50', ms('2026-12-10T10:00:00')], await cartaz(page));
  await semCarteira(page, 'Chegavazia'); await nascer(page, 'Chegavazia'); await chega(page); assert.strictEqual(await planoNaTela(page), '77/77/77', 'ficha vazia: a da última hospedagem continua sendo a sugestão'); assert.match(await faixa(page), /ainda não tem o que ele come/);
  await comer(page, { jantar: 20 }); await salvar(page); assert.strictEqual(await vazia(page, 'Chegavazia'), '77/77/20', 'a ficha vazia aprende na primeira vez');
  // mudou em outro aparelho, com esta tela aberta e sem toque: a de lá aparece; mexida a comida DEPOIS disso, a pessoa já viu, e a ficha acompanha
  await nascer(page, 'Avisa'); await naOutraTela(page, 'Avisa', deOutro(55, 'T14:00:30'), true); assert.strictEqual(await planoNaTela(page), '55/55/55'); await comer(page, { jantar: 21 }); assert.match(await faixa(page), ANTES);
  await salvar(page); const f = await ficha(page, 'Avisa'); assert.deepStrictEqual([g(f), g(f.anterior)], ['55/55/21', '55/55/55'], await cartaz(page));
  // a ficha muda com a pergunta do Salvar aberta: a tela fica com a comida que a pergunta mostrou e que é a gravada
  await nascer(page, 'Pergunta'); await avaliar(page, () => { window.__z0 = zEscolha; zEscolha = function (tt, l, b) { if (/^A comida veio da /.test(tt)) window.__sim = b[0].fn; else window.__z0.apply(null, arguments); }; ciSalvar(); });
  await naOutraTela(page, 'Pergunta', deOutro(55, 'T14:00:30'), true); await avaliar(page, () => { zEscolha = window.__z0; window.__sim(); }); for (let i = 0; i < 40 && !(await avaliar(page, () => window.__alertas.length > 0 && window.__banco.pendentes() === 0)); i++) { await esperar(60); await page.clock.fastForward(1000); }
  await avaliar(page, () => _cfIndexarEstadias(JSON.parse(JSON.stringify(window.__banco.ler('auaulandia/estadias'))))); assert.deepStrictEqual([await planoNaTela(page), g((await estadia(page, await doUltimo(page, 'Pergunta'))).ficha.alim), await vazia(page, 'Pergunta')], ['50/50/50', '50/50/50', '55/55/55'], await cartaz(page));
});
prova('F22-mexida', 'F22 (a Q10 do QA): a tela nasceu da hospedagem antiga (77), a pessoa mudou o jantar e só então o cadastro chegou — a comida dela fica, a faixa diz que a ficha diz outra coisa, e nem o 1º nem o 2º Salvar trocam a ficha; com «Mudou», troca e guarda o de antes', async () => {
  const { page } = await casaZ(); const x = 'Chegamexida', dela = await ficha(page, x);
  await semCarteira(page, x); assert.strictEqual(await nascer(page, x), '77/77/77'); await comer(page, { jantar: 20 }); await chega(page); let t = await faixa(page);
  assert.strictEqual(await planoNaTela(page), '77/77/20', 'o que a pessoa escreveu fica'); assert.ok(OUTRA.test(t) && /50g/.test(t) && FICA.test(t) && !ANTES.test(t) && !/Isto veio da/.test(t), t);
  await salvar(page); assert.deepStrictEqual(await ficha(page, x), dela, await cartaz(page)); assert.match(await cartaz(page), /continua como está: ela diz outra coisa/); assert.strictEqual(g((await estadia(page, await doUltimo(page, x))).ficha.alim), '77/77/20');
  await avaliar(page, () => { document.getElementById('ciSaida').value = '2027-01-01'; }); await salvarDeNovo(page); assert.strictEqual((await estadia(page, await doUltimo(page, x))).saida, '2027-01-01'); assert.deepStrictEqual(await ficha(page, x), dela, 'o segundo Salvar segue a mesma regra'); t = await faixa(page); assert.ok(OUTRA.test(t) && FICA.test(t), t);
  await avaliar(page, () => ciAlimConfirmar('mudou')); assert.match(await faixa(page), ANTES); await salvarDeNovo(page); const f = await ficha(page, x); assert.deepStrictEqual([g(f), g(f.anterior), (f.anterior || { conf: {} }).conf.ts], ['77/77/20', '50/50/50', dela.conf.ts], await cartaz(page));
});
prova('F22-outro', 'F22 (as Q10b, Q10c e Q13 do QA): a ficha mudou em outro aparelho depois da comida mexida — com e sem o aviso do banco, no 1º e no 2º Salvar, fica a de lá; a que foi esvaziada lá não volta a ser escrita; a resposta «Confirmado» também conta como toque', async () => {
  const { page } = await casaZ();
  await nascer(page, 'Respondida'); await avaliar(page, () => ciAlimConfirmar('confirmado')); await naOutraTela(page, 'Respondida', deOutro(55, 'T14:00:30'), true); assert.strictEqual(await planoNaTela(page), '50/50/50', 'a comida que a pessoa confirmou não muda sozinha'); assert.match(await faixa(page), OUTRA);
  await salvar(page); assert.strictEqual(await vazia(page, 'Respondida'), '55/55/55'); assert.match(await cartaz(page), /continua como está: ela diz outra coisa/);
  for (const [x, pl, fica] of [['Semaviso', deOutro(55, 'T14:00:30'), '55/55/55'], ['Esvazia', null, 'vazia']]) {
    await nascer(page, x); await comer(page, { jantar: 20 }); await naOutraTela(page, x, pl, false); assert.match(await faixa(page), ANTES, x + ': o aparelho ainda não sabe');
    await salvar(page); assert.strictEqual(await vazia(page, x), fica, x + ' 1º: ' + await cartaz(page)); assert.match(await cartaz(page), pl ? /continua como está: ela diz outra coisa/ : /continua como está: o que ele come saiu dela depois que esta tela abriu/);
    assert.match(await faixa(page), pl ? OUTRA : /A ficha dele não diz mais o que ele come/); await avaliar(page, () => { document.getElementById('ciSaida').value = '2027-01-01'; }); await salvarDeNovo(page); assert.strictEqual(await vazia(page, x), fica, x + ' 2º');
  }
});
prova('F22-corrigir', 'F22: no ✎ Corrigir — o plano que outro aparelho gravou pela MESMA hospedagem também não é trocado sozinho; se a ficha muda antes de qualquer toque, ela vale como vista ao abrir', async () => {
  const { page } = await casaZ();
  await corrigir(page, 'Corrigeaviso', '-Z8'); await comer(page, { jantar: 20 }); await naOutraTela(page, 'Corrigeaviso', deOutro(56, 'T14:00:30', { estadia: '-Z8' }), false); await salvar(page);
  assert.deepStrictEqual([g((await estadia(page, '-Z8')).ficha.alim), await vazia(page, 'Corrigeaviso')], ['50/50/20', '56/56/56'], await cartaz(page));
  await corrigir(page, 'Corrigechega', '-Z9'); await naOutraTela(page, 'Corrigechega', deOutro(57, 'T14:00:30', { estadia: 'outra' }), true); assert.strictEqual(await planoNaTela(page), '50/50/50', 'a comida da tela é a da hospedagem'); assert.ok(!OUTRA.test(await faixa(page)));
  await comer(page, { jantar: 20 }); assert.match(await faixa(page), ANTES); await salvar(page); const f = await ficha(page, 'Corrigechega'); assert.deepStrictEqual([g(f), g(f.anterior)], ['50/50/20', '57/57/57'], await cartaz(page));
});
prova('F22-depois', 'F22: a tela já salva — o que ela mesma gravou conta como visto (o próximo Salvar acompanha), e o que outro aparelho gravou depois, não', async () => {
  const { page } = await casaZ(); const x = 'Depois'; await lancar(page, x, NOVE); await comer(page, { jantar: 91 }); await salvarDeNovo(page); assert.strictEqual(await vazia(page, x), '90/90/91', await cartaz(page));
  await naOutraTela(page, x, deOutro(58, 'T14:30:00'), true); assert.strictEqual(await planoNaTela(page), '90/90/91', 'a tela salva não troca a comida'); await comer(page, { jantar: 92 }); assert.match(await faixa(page), OUTRA); await salvarDeNovo(page); assert.strictEqual(await vazia(page, x), '58/58/58', await cartaz(page));
  // e no ✎ Corrigir salvo só com a data, sem tocar na comida
  await corrigir(page, 'Depoisdata', '-ZE'); await avaliar(page, () => { document.getElementById('ciSaida').value = '2027-01-01'; }); await salvar(page); assert.strictEqual((await estadia(page, '-ZE')).saida, '2027-01-01', await cartaz(page));
  await naOutraTela(page, 'Depoisdata', deOutro(59, 'T14:40:00'), true); await comer(page, { jantar: 23 }); assert.match(await faixa(page), OUTRA); await salvarDeNovo(page); assert.deepStrictEqual([g((await estadia(page, '-ZE')).ficha.alim), await vazia(page, 'Depoisdata')], ['50/50/23', '59/59/59'], await cartaz(page));
});
prova('J1', 'junção com a 6.131: a quantidade que o tipo esconde (a natural no tipo «Ração») não é diferença — corrigida para a mesma ração da ficha, ela não é regravada nem a tela avisa', async () => {
  const { page } = await casaZ(); const dela = await ficha(page, 'Escondida'); await corrigir(page, 'Escondida', '-ZD'); await comer(page, { cafe: 50, almoco: 50, jantar: 50 }); assert.ok(!ANTES.test(await faixa(page)) && !OUTRA.test(await faixa(page)), await faixa(page));
  await salvar(page); assert.strictEqual(g((await estadia(page, '-ZD')).ficha.alim), '50/50/50', await cartaz(page)); assert.deepStrictEqual(await ficha(page, 'Escondida'), dela);
});
prova('J2', 'junção com a 6.131: o «Mudou» que já estava gravado na hospedagem não é um toque de agora — corrigir só a data não leva a comida dela para a ficha', async () => {
  const { page } = await casaZ(); const dela = await ficha(page, 'Jafalou'); await corrigir(page, 'Jafalou', '-ZF'); assert.strictEqual(await avaliar(page, () => CI_ALIM_CONF), 'mudou'); assert.ok(!ANTES.test(await faixa(page)), await faixa(page));
  await avaliar(page, () => { document.getElementById('ciSaida').value = '2027-01-01'; }); await salvar(page); assert.strictEqual((await estadia(page, '-ZF')).saida, '2027-01-01', await cartaz(page)); assert.deepStrictEqual(await ficha(page, 'Jafalou'), dela);
});
prova('F23', 'F23: a hospedagem lançada pela aba Hóspedes não copia a comida da excluída, nem quando ela levou baixa por cima; a de verdade, copia', async () => {
  const { page } = await casaZ(); const lanca = async (x) => { await avaliar(page, (o) => { window.alert = function () {}; hospNovaPernoite = false; _hospGravarNova({ refKey: o.k, nome: o.n, tutor: o.t, raca: 'SRD' }, '2026-12-30', '2027-01-02', false); }, { k: KC(x), n: N(x), t: T0(x) }); await esperar(250);
    await avaliar(page, () => _cfIndexarEstadias(JSON.parse(JSON.stringify(window.__banco.ler('auaulandia/estadias'))))); return g(((await estadia(page, await doUltimo(page, x))).ficha || {}).alim) || 'sem comida'; };
  const id = await lancar(page, 'Abaexc', NOVE); await excluirHosp(page, id); await naEstadia(page, id, { status: 'encerrada', encerradaEm: HOJE, encerradaTs: ms(HOJE + 'T16:00:00') }); assert.strictEqual(await lanca('Abaexc'), 'sem comida'); assert.strictEqual(await lanca('Abavale'), '61/61/61');
});
prova('F24', 'F24: com a ficha vazia, a cópia (aba Hóspedes) da hospedagem errada, que foi corrigida depois da cópia e então excluída, também não empresta a comida; a cópia com outra comida, sim', async () => {
  const { page } = await casaZ();
  for (const [x, q, nasce] of [['Corrigida9', 0, '-/-/-'], ['Ditaantes', 62, '62/62/62']]) { const id = await lancar(page, x, NOVE);
    await avaliar(page, (o) => { const T = window.__banco, e = T.ler('auaulandia/estadias/' + o.id); T.poe('auaulandia/estadias/zcopia' + o.x, { nome: e.nome, tutor: e.tutor, refKey: e.refKey, status: 'ativa', origem: 'aba-hospedes', entrada: '2026-12-30', saida: '2027-01-02', _ts: Date.now(), ficha: o.pl ? { medEmUso: 'Não', alim: o.pl } : e.ficha }); _cfIndexarEstadias(JSON.parse(JSON.stringify(T.ler('auaulandia/estadias')))); }, { id, x, pl: q && plano(q, q, q) });
    await soltar(page); await corrigir(page, x, id); await comer(page, { cafe: 95 }); await salvar(page); assert.strictEqual(g((await estadia(page, id)).ficha.alim), '95/90/90', await cartaz(page));
    await excluirHosp(page, id); assert.strictEqual(await vazia(page, x), 'vazia'); assert.strictEqual(await nascer(page, x), nasce, x); }
});
prova('F25', 'F25: «Mudar comida e remédio» com a ficha mudada em outro aparelho — o plano «de antes» guardado é o do banco, e a exclusão devolve esse; se o banco não responde à leitura, vale o deste aparelho', async () => {
  const { page } = await casaZ(); let id = await lancar(page, 'Mcrbanco', { cafe: 50 }); await naOutraTela(page, 'Mcrbanco', deOutro(55, 'T14:30:00', { estadia: 'outra' }), false); await mudarComida(page, id, '66');
  let f = await ficha(page, 'Mcrbanco'); assert.deepStrictEqual([g(f), g(f.anterior)], ['66/50/50', '55/55/55']); await excluirHosp(page, id); assert.strictEqual(await vazia(page, 'Mcrbanco'), '55/55/55');
  id = await lancar(page, 'Mcrcai', { cafe: 50 }); await avaliar(page, (k) => { window.__ref = DB.ref; DB.ref = function (p) { const r = window.__ref.apply(DB, arguments); if (p === 'daycare/cadastro/' + k + '/alim_plano') r.once = function () { return Promise.reject(new Error('leitura recusada de teste')); }; return r; }; }, KC('Mcrcai'));
  await mudarComida(page, id, '67'); await avaliar(page, () => { DB.ref = window.__ref; }); f = await ficha(page, 'Mcrcai'); assert.deepStrictEqual([g(f), g(f.anterior)], ['67/50/50', '50/50/50']);
});
prova('F26', 'F26 (a Q14 do QA): ficha vazia, duas hospedagens de verdade terminadas (30 e depois 52) e a errada excluída — vem a mais nova das duas', async () => {
  const { page } = await casaZ(); await excluirHosp(page, await (async () => { await lancar(page, 'Duasboas', NOVE); return doUltimo(page, 'Duasboas'); })()); assert.deepStrictEqual([await vazia(page, 'Duasboas'), await nascer(page, 'Duasboas')], ['vazia', '52/52/52']);
});

// ================================================================== volta 6 do QA (30/12/2026): F27 a F29
const NOMESQ = ['Semcorrecao', 'Sodatadela', 'Ativaainda', 'Semdobro', 'Comcopia', 'Erradotres', 'Outra12', 'Outra21', 'Retratoum', 'Retratodois', 'Sobra', 'Ficounada', 'Ficouvolta', 'Ficoumuda', 'Duasba', 'Duasbab', 'Duasabb', 'Duasab', 'Duastroca', 'Duascerta'];
function casaVolta6() {
  const cadastro = {}, s = {}, r = (q) => ({ racao: String(q) }); NOMESQ.forEach((x) => { cadastro[KC(x)] = { alim_plano: Object.assign(plano(50, 50, 50), { conf: CONF('2026-12-10T10:00:00') }) }; });
  cadastro[KC('Retratodois')].alim_plano = Object.assign(plano(65, 65, 65), { conf: CONF('2026-12-10T10:00:00') }); cadastro[KC('Sobra')].alim_plano = Object.assign(plano(r(66), null, r(66), { marca: 'Marca Teste' }), { conf: CONF('2026-12-10T10:00:00') });
  s['-Q1'] = est(N('Sobra'), T0('Sobra'), { criado_ts: CRIADA, ficha: { medEmUso: 'Não' } });   // hospedagem sem comida gravada
  ['Ficounada', 'Ficouvolta', 'Ficoumuda'].forEach((x, i) => { cadastro[KC(x)].alim_plano = Object.assign(plano(75, 75, 75), { conf: CONF('2026-12-28T10:00:00') }); s['-Q' + (i + 2)] = almDe(est(N(x), T0(x), { criado_ts: CRIADA }), plano(33, 33, 33)); });
  return { peludinhos: NOMESQ.map((x) => ({ n: N(x), tutor: T0(x), raca: 'SRD', dias: [] })), cadastro, estadias: s, banco: {}, papel: 'gestao', planilha: [] };
}
const casaQ = () => pagina('volta6', '14:00:00', casaVolta6());

prova('F27', 'F27 (a X4 do QA): no FILHOt CERTO, a comida nova (90) lançada em dobro, a primeira excluída, e depois outra hospedagem com a mesma comida lançada e excluída — a ficha fica com a nova enquanto uma hospedagem dele que vale diz a mesma coisa, também quando a que ficou só teve a data corrigida', async () => {
  const { page } = await casaQ(); const fim = {};
  for (const x of ['Semcorrecao', 'Sodatadela', 'Ativaainda', 'Semdobro']) {
    let b = await lancar(page, x, NOVE);
    if (x !== 'Semdobro') { const a = b; b = await emDobro(page, x); assert.notStrictEqual(a, b, x); await excluirHosp(page, a); }
    if (x === 'Sodatadela') { await corrigir(page, x, b); await avaliar(page, () => { document.getElementById('ciSaida').value = '2027-01-01'; }); await salvar(page); assert.strictEqual((await estadia(page, b)).saida, '2027-01-01', await cartaz(page)); }
    if (x !== 'Ativaainda') await naEstadia(page, b, { status: 'finalizada' });
    const c = await emDobro(page, x); assert.notStrictEqual(c, b, x + ': a nova'); assert.strictEqual(await vazia(page, x), '90/90/90', x + ': antes de sair a nova');
    const e = await excluirHosp(page, c); fim[x] = [await vazia(page, x), await nascer(page, x), CONTINUA.test(e.antes), e.pend.length];
  }
  const certo = ['90/90/90', '90/90/90', true, 0]; assert.deepStrictEqual(fim, { Semcorrecao: certo, Sodatadela: certo, Ativaainda: certo, Semdobro: certo });
});
prova('F27-errado', 'F27 e F21: no FILHOt ERRADO, em dobro e com uma cópia da aba Hóspedes no meio — a cópia só repete a comida do outro e não a segura: excluídas as duas, a ficha volta a dizer a dele; com a data de uma corrigida e uma terceira igual, também, depois da última', async () => {
  const { page } = await casaQ(); const x = 'Comcopia', dela = await ficha(page, x), a = await lancar(page, x, NOVE), b = await emDobro(page, x);
  await avaliar(page, (i) => { const T = window.__banco, e = T.ler('auaulandia/estadias/' + i); T.poe('auaulandia/estadias/zcopiaQ', { nome: e.nome, tutor: e.tutor, refKey: e.refKey, status: 'ativa', origem: 'aba-hospedes', entrada: '2026-12-30', saida: '2027-01-02', _ts: Date.now() + 60000, ficha: e.ficha }); _cfIndexarEstadias(JSON.parse(JSON.stringify(T.ler('auaulandia/estadias')))); }, b);
  await excluirHosp(page, a); assert.strictEqual(await vazia(page, x), '90/90/90', 'a outra ainda vale'); await excluirHosp(page, b); assert.deepStrictEqual(await ficha(page, x), dela);
  const y = 'Erradotres', antes = await ficha(page, y), v = [], c = [await lancar(page, y, NOVE)]; c.push(await emDobro(page, y)); await excluirHosp(page, c[0]);
  await corrigir(page, y, c[1]); await avaliar(page, () => { document.getElementById('ciSaida').value = '2027-01-01'; }); await salvar(page); c.push(await emDobro(page, y)); assert.strictEqual(new Set(c).size, 3);
  for (const i of [2, 1]) { await excluirHosp(page, c[i]); v.push(await ficha(page, y)); } assert.deepStrictEqual([g(v[0]), v[1]], ['90/90/90', antes], 'enquanto uma vale, fica; depois da última, volta');
});
prova('F28', 'F28 (decisão, Dev Notes 9; a X2 do QA): em dobro no FILHOt errado, com a segunda corrigida para outra comida — excluídas as duas, em qualquer ordem, a ficha não volta sozinha, e fica aberta a pendência de conferir com a tutora', async () => {
  const { page } = await casaQ();
  for (const [x, ordem] of [['Outra12', [0, 1]], ['Outra21', [1, 0]]]) {
    const ids = [await lancar(page, x, NOVE)]; ids.push(await emDobro(page, x)); await soltar(page); await corrigir(page, x, ids[1]); await comer(page, { jantar: 95 }); await salvar(page); assert.strictEqual(await vazia(page, x), '90/90/95', await cartaz(page));
    for (const i of ordem) await excluirHosp(page, ids[i]);
    const p = await avaliar(page, (l) => [].concat(...l.map((i) => hospPendenciasAbertas(EST_TODAS[i]).map((c) => c.texto))), ids);
    assert.strictEqual(p.length, 1, x + ' (' + await vazia(page, x) + '): ' + JSON.stringify(p)); assert.match(p[0], /«O que ele come» da ficha de \S+ Teste.*confira com a tutora de \S+ Teste e corrija na ficha/);
  }
});
prova('F29-retrato', 'F29 (a Y-S2 do QA): a ficha do 1º responde devagar e a pessoa já abriu o 2º — o que a tela guarda depois de salvar o 1º não entra na do 2º', async () => {
  const { page } = await casaQ(); await nascer(page, 'Retratoum'); await comer(page, { cafe: 81, jantar: 82 });
  await avaliar(page, (k) => { window.__ref = DB.ref; window.__presas = []; DB.ref = function (p) { const r = window.__ref.apply(DB, arguments); if (String(p).indexOf('daycare/cadastro/' + k) === 0) ['once', 'set', 'update', 'transaction'].forEach((m) => { const f = r[m]; if (typeof f === 'function') r[m] = function () { const v = f.apply(r, arguments); return new Promise((ok, erro) => { window.__presas.push(() => Promise.resolve(v).then(ok, erro)); }); }; }); return r; }; ciSalvar(); }, KC('Retratoum'));
  for (let i = 0; i < 30 && !(await avaliar(page, () => window.__presas.length)); i++) await esperar(60);
  const ver = () => avaliar(page, () => [ciHosp.nome, CI_ALIM_ABERTA && CI_ALIM_ABERTA.e.refKey, CI_FICHA_VISTA && CI_FICHA_VISTA.plano && CI_FICHA_VISTA.plano.refs.fixas.cafe.racao]);
  await abrirCI(page, 'Retratodois'); const certo = [N('Retratodois'), null, '65']; assert.deepStrictEqual(await ver(), certo, 'antes de o 1º responder'); assert.ok(await avaliar(page, () => window.__presas.length) > 0, 'a ficha do 1º ainda não respondeu');
  // responde uma de cada vez, até a gravação do 1º acabar
  for (let i = 0; i < 40 && !(await avaliar(page, () => { const l = window.__presas; window.__presas = []; l.forEach((f) => f()); return !l.length && !__ciSalvando && window.__alertas.length > 0; })); i++) { await esperar(60); if (i > 6) await page.clock.fastForward(1000); }
  await avaliar(page, () => { DB.ref = window.__ref; }); assert.deepStrictEqual([g(await ficha(page, 'Retratoum')), await vazia(page, 'Retratodois')], ['81/50/82', '65/65/65'], await cartaz(page)); assert.deepStrictEqual(await ver(), certo, 'a tela do 2º continua sendo a do 2º');
});
prova('F29-sobra', 'F29 (a Y-S3 do QA): no ✎ Corrigir de uma hospedagem sem comida gravada, a ficha muda em outro aparelho e agora diz menos (sem café e sem marca) — a sugestão se refaz inteira, sem sobra da anterior', async () => {
  const { page } = await casaQ(); await soltar(page); await corrigir(page, 'Sobra', '-Q1'); const ver = async () => [await planoNaTela(page), await avaliar(page, () => document.getElementById('ciAlimMarca').value)];
  assert.deepStrictEqual(await ver(), ['66/-/66', 'Marca Teste']); await naOutraTela(page, 'Sobra', Object.assign(plano(null, null, 75), { conf: { estado: 'mudou', quem: 'Outra Recepção Teste', ts: ms(HOJE + 'T14:00:30') } }), true); assert.deepStrictEqual(await ver(), ['-/-/75', '']);
});
prova('F29-ficou', 'F29 (a Z-S4 do QA): a comida sugerida (75) não entrou pela janela «já está hospedado» (a da hospedagem, 33, ficou) — a ficha continua em 75 no 1º Salvar, e no 2º sem mudança, ou reescrita igual; só a comida mudada depois, com o aviso na tela, vai para a ficha', async () => {
  const { page } = await casaQ();
  for (const [x, id, muda, noFim, avisa] of [['Ficounada', '-Q2', null, '75/75/75', false], ['Ficouvolta', '-Q3', { cafe: 33, jantar: 33 }, '75/75/75', false], ['Ficoumuda', '-Q4', { jantar: 20 }, '33/33/20', true]]) {
    assert.strictEqual(await nascer(page, x), '75/75/75', x);
    await avaliar(page, () => { window.__z0 = zEscolha; zEscolha = function (t, l, b) { const y = (b || []).find((z) => /ACRESCENTAR/.test(z.t)); if (y) setTimeout(y.fn, 0); else window.__z0.apply(null, arguments); }; });
    await salvar(page); await avaliar(page, () => { zEscolha = window.__z0; }); const dela = await ficha(page, x);
    assert.deepStrictEqual([await planoNaTela(page), g((await estadia(page, id)).ficha.alim), g(dela), dela.conf.ts], ['33/33/33', '33/33/33', '75/75/75', ms('2026-12-28T10:00:00')], x + ' 1º: ' + await cartaz(page));
    if (muda) await comer(page, muda); assert.strictEqual(ANTES.test(await faixa(page)), avisa, x + ': ' + await faixa(page));
    await salvarDeNovo(page); assert.deepStrictEqual([g((await estadia(page, id)).ficha.alim), await vazia(page, x)], [avisa ? noFim : '33/33/33', noFim], x + ' 2º: ' + await cartaz(page));
  }
});

// ================================================================== volta 7 do QA (30/12/2026): F30
// No FILHOt errado, em dobro com 90, e as duas corrigidas para 95 (`ordem`: 0 é a primeira lançada). O relógio anda entre um passo e outro.
const duasCorrigidas = async (page, x, ordem) => {
  const passa = () => page.clock.fastForward(5000), ids = [await lancar(page, x, NOVE)]; await passa(); ids.push(await emDobro(page, x)); assert.notStrictEqual(ids[0], ids[1], x + ': ' + await cartaz(page));
  for (const i of ordem) { await passa(); await soltar(page); await corrigir(page, x, ids[i]); await comer(page, { cafe: 95, almoco: 95, jantar: 95 }); await salvar(page); assert.strictEqual(g((await estadia(page, ids[i])).ficha.alim), '95/95/95', x + ': ' + await cartaz(page)); }
  await passa(); assert.strictEqual(await vazia(page, x), '95/95/95', x); return ids;
};
const pendencias = (page, ids) => avaliar(page, (l) => [].concat(...l.map((i) => hospPendenciasAbertas(EST_TODAS[i]).map((c) => c.texto))), ids);
prova('F30', 'F30 (a W7 do QA): em dobro no FILHOt errado, as duas corrigidas para a mesma comida e as duas excluídas, nas quatro ordens — a ficha volta a dizer a dele, ou fica aberta a pendência de conferir com a tutora; nunca volta calada à comida do outro', async () => {
  const { page } = await casaQ(); const fim = {}, telas = {};
  for (const [x, corrige, exclui] of [['Duasba', [1, 0], [1, 0]], ['Duasbab', [1, 0], [0, 1]], ['Duasabb', [0, 1], [1, 0]], ['Duasab', [0, 1], [0, 1]]]) {
    const ids = await duasCorrigidas(page, x, corrige); await excluirHosp(page, ids[exclui[0]]); assert.strictEqual(await vazia(page, x), '95/95/95', x + ': a outra ainda vale'); await page.clock.fastForward(5000);
    const e = await excluirHosp(page, ids[exclui[1]]), p = await pendencias(page, ids); telas[x] = e; fim[x] = [await vazia(page, x), p.length, p.every((t) => /«O que ele come» da ficha de \S+ Teste.*confira com a tutora de \S+ Teste e corrija na ficha/.test(t))];
  }
  assert.deepStrictEqual(fim, { Duasba: ['95/95/95', 1, true], Duasbab: ['95/95/95', 1, true], Duasabb: ['50/50/50', 0, true], Duasab: ['50/50/50', 0, true] });
  for (const t of [telas.Duasba.antes, telas.Duasba.depois]) assert.ok(!/volta a ser o de antes|voltou a dizer/.test(t), 'a tela não promete o que não faz: ' + t);
});
prova('F30-trocada', 'F30 (a W10 do QA): o mesmo, com a última trocada para a ficha certa em vez de excluída — a errada não volta calada à comida do outro, fica a pendência, e a ficha certa não muda', async () => {
  const { page } = await casaQ(); const x = 'Duastroca', y = 'Duascerta', dela = await ficha(page, y), ids = await duasCorrigidas(page, x, [1, 0]);
  await excluirHosp(page, ids[1]); await page.clock.fastForward(5000); await trocarFicha(page, ids[0], y); const p = (await pendencias(page, ids)).filter((t) => /O que ele come/.test(t) && t.includes('da ficha de ' + N(x)));
  assert.deepStrictEqual([await vazia(page, x), p.length], ['95/95/95', 1], JSON.stringify(await pendencias(page, ids))); assert.match(p[0], /confira com a tutora de Duastroca Teste.* e corrija na ficha/); assert.deepStrictEqual(await ficha(page, y), dela);
});

// ================================================================== o arquivo
prova('AC14', 'AC14 (parte do arquivo): a área protegida igual ao master f6de1c9 — a lista e o texto de cada ck*, ckt* e pt*, pendAvisarChegada, medDiffAcao e o #v-daycare; nenhuma função nova começa com ck, ckt ou pt', () => {
  const pos = [...html.matchAll(/\n  (?:async )?function ([A-Za-z0-9_$]+)\(/g)].map((m) => [m[1], m.index]);
  const nomes = pos.map((x) => x[0]).filter((n) => /^(ck|pt)/.test(n)).sort(); assert.deepStrictEqual([nomes.length, sha(nomes.join(','))], [156, '10a33f6857c1175f']);
  const txt = pos.map(([nm, i], k) => (/^(ck|pt)/.test(nm) ? nm + '=' + sha(html.slice(i, k + 1 < pos.length ? pos[k + 1][1] : html.length)) : null)).filter(Boolean).sort();
  assert.deepStrictEqual([txt.length, sha(txt.join('\n'))], [156, '9fceec76515ec06b']);
  const i = html.indexOf('id="v-daycare"'), j = html.indexOf('id="v-', i + 10); assert.strictEqual(sha(html.slice(i, j)), '4c438983ed2b9c0a');
  const a = html.indexOf('\n  function pendAvisarChegada(') + 1 || html.indexOf('\n  async function pendAvisarChegada(') + 1; assert.strictEqual(sha(html.slice(a, html.indexOf('\n  }\n', a) + 4)), 'fe2bf78d579085f7');
  const m = html.indexOf('\n  function medDiffAcao(') + 1; assert.strictEqual(sha(html.slice(m, html.indexOf('\n  }\n', m) + 4)), '700d1ca00fb64e98');
}, false);
prova('AC19', 'AC19: a versão 2026-12-29-04 no app e no `?v=` de hospedes-atividades.js (o módulo mexido chega novo ao aparelho)', () => {
  assert.ok(html.includes("const APP_VERSAO='2026-12-29-04';"), 'a versão do app'); assert.strictEqual(html.split('2026-12-29-04').length - 1, 20, 'os 19 lugares de sempre e o módulo');
  assert.ok(html.includes('<script src="hospedes-atividades.js?v=2026-12-29-04"></script>')); assert.ok(!html.includes('2026-12-23-01'), 'nada da versão anterior');
}, false);

// ================================================================== rodar
(async () => {
  let ok = 0, falhou = 0, pulou = 0; const nomes = [], t0 = Date.now();
  const escolhidas = fila.filter((p) => !FILTRO.length || FILTRO.some((f) => p.id === f || p.id.indexOf(f + '-') === 0));
  if (chromium && escolhidas.some((p) => p.tela)) NAVEGADOR = await chromium.launch();
  for (const p of escolhidas) {
    if (p.tela && !NAVEGADOR) { pulou += 1; console.log('  - ' + p.id + ' PULADO (sem Playwright)'); continue; }
    try { await p.fn(); ok += 1; console.log('  ✓ ' + p.id + ' ' + p.nome); }
    catch (e) { falhou += 1; nomes.push(p.id); console.log('  ✗ ' + p.id + ' ' + p.nome + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 12).join('\n      ')); }
  }
  for (const k of Object.keys(PAGINAS)) {
    if (PAGINAS[k].erros.length) { falhou += 1; nomes.push('erros-' + k); console.log('  ✗ erros da página ' + k + ': ' + PAGINAS[k].erros.slice(0, 3).join(' | ')); }
    await PAGINAS[k].ctx.close();
  }
  if (NAVEGADOR) await NAVEGADOR.close();
  console.log('\nhospede-uma-ficha210 (' + FUSO + '): ' + ok + ' passaram, ' + falhou + ' falharam' + (pulou ? (', ' + pulou + ' puladas') : '') + (nomes.length ? (' — ' + nomes.join(', ')) : '') + ' em ' + Math.round((Date.now() - t0) / 1000) + ' s');
  process.exit(falhou ? 1 : 0);
})();

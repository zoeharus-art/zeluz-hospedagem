'use strict';

// Story 6.128 — o remédio da estadia (o alarme toca só o que o check-in desta estadia confirmou).
// Adriana, 20/12/2026: «tem que tirar esse despertador… na hora de fazer o check-in, está pegando dados antigos e os peludos não
// estão tomando». Resposta 89 (22/12/2026): «remédio antigo não toca e nem de quem não está na hospedagem».
// A agenda continua uma por FILHOt, para sempre (não é parada nem apagada). O que muda é o que TOCA: o confirmado no check-in desta
// estadia (a lista `medicacao`, pelo `agendaId` ou pelo nome) ou o lançado ou mudado durante ela. Sem check-in salvo, nada toca. Na
// dúvida, toca (o pior erro é o remédio confirmado não tocar).
//
// Roda o index.html REAL no Chromium a 375 × 667 (toque, fuso America/Sao_Paulo), com a rede bloqueada, o banco de mentira da 6.94
// (criarBancoFalso, de tests/zelozinha-tela94.test.js), a planilha de mentira e o relógio do Playwright. Só dados inventados
// («Teste»). As provas de tela precisam do Playwright (sem ele: PULADO); as L… leem só o arquivo.
//
//   node tests/remedio-da-estadia209.test.js                  (e com TZ=America/Sao_Paulo)
//   PROVAS=AC1,AC2 node tests/remedio-da-estadia209.test.js   (só as provas cujo id começa assim)
//   APP209=/outro/index.html node tests/…                     (a mesma prova em outra cópia — o master, por exemplo)
//
// No master 0bb4786 as provas da regra nova falham (o remédio antigo toca, a pergunta vem «Sim» sozinha, existe o «Tudo igual»…);
// as de controle (área protegida, Day Care, PERM, agenda sem gravação) passam nos dois.

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const APP = process.env.APP209 || path.join(__dirname, '..', 'auaulandia', 'index.html');
const html = fs.readFileSync(APP, 'utf8');
const T94 = fs.readFileSync(path.join(__dirname, 'zelozinha-tela94.test.js'), 'utf8');
const iBanco = T94.indexOf('function criarBancoFalso(');
const BANCO_SRC = T94.slice(iBanco, T94.indexOf('\nconst BANCO_SRC', iBanco));
const FILTRO = String(process.env.PROVAS || '').split(',').map((s) => s.trim()).filter(Boolean);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { chromium = null; }

const fila = [];
function prova(id, nome, fn, tela) { fila.push({ id, nome, fn, tela: tela !== false }); }
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
// o instante de um horário de São Paulo (-03:00), em milissegundos — igual em TZ=UTC e em TZ=America/Sao_Paulo
const ms = (iso) => new Date(iso + '-03:00').getTime();

function funcao(nome) {
  const m = new RegExp('\\n  (async )?function ' + nome + '\\(').exec(html);
  assert.ok(m, 'função ausente: ' + nome);
  const inicio = m.index + 1;
  const abre = html.indexOf('{', html.indexOf(')', inicio));
  let nivel = 0;
  for (let i = abre; i < html.length; i += 1) {
    const c = html[i];
    if (c === '"' || c === "'" || c === '`') {
      const q = c; i += 1;
      while (i < html.length && html[i] !== q) { if (html[i] === '\\') i += 1; i += 1; }
      continue;
    }
    if (c === '/' && html[i + 1] === '/') { while (i < html.length && html[i] !== '\n') i += 1; continue; }
    if (c === '/' && html[i + 1] === '*') { i = html.indexOf('*/', i + 2) + 1; continue; }
    if (c === '{') nivel += 1;
    if (c === '}' && --nivel === 0) return html.slice(inicio, i + 1);
  }
  throw new Error('função incompleta: ' + nome);
}
// o hash da Fase 0 (FUN661): do «function nome(» até o primeiro «\n  }\n»
function fun661(nome) {
  const m = new RegExp('\\n  (async )?function ' + nome + '\\(').exec(html); if (!m) return null;
  const i = m.index + 1, j = html.indexOf('\n  }\n', i); return sha(html.slice(i, j + 4));
}

// ================================================================== o mundo de teste (roda dentro da página)
function montarCasa(S) {
  var banco = criarBancoFalso({}, {});
  window.__banco = banco; DB = banco;
  window.firebase = { auth: function () { return { currentUser: { uid: 'uid-teste' }, onAuthStateChanged: function () { return function () {}; } }; }, database: { ServerValue: { TIMESTAMP: banco.SV } } };
  var dHoje = new Date(); var dOntem = new Date(); dOntem.setDate(dOntem.getDate() - 1); var dAmanha = new Date(); dAmanha.setDate(dAmanha.getDate() + 1);
  var cel = function (d) { return { v: 'Date(' + d.getFullYear() + ',' + d.getMonth() + ',' + d.getDate() + ')' }; };
  var linha = function (d) { return { c: [cel(d)].concat(S.planilha.map(function (x) { return { v: x }; })) }; };
  fetchSheet = function () { return Promise.resolve({ rows: [linha(dOntem), linha(dHoje), linha(dAmanha)] }); };
  PELUDINHOS.length = 0;
  S.peludinhos.forEach(function (p) { PELUDINHOS.push(p); pelCadCache[pelKey(p)] = {}; banco.poe('daycare/cadastro/' + pelKey(p), { n: p.n, tutor: p.tutor }); });
  CARTEIRA_CARREGADA = true;
  Object.keys(S.banco || {}).forEach(function (p) { banco.poe(p, S.banco[p]); });
  banco.poe('auaulandia/estadias', S.estadias || {});
  if (typeof _cfIndexarEstadias === 'function') _cfIndexarEstadias(JSON.parse(JSON.stringify(S.estadias || {})));
  INAT_LIMITE_MS = 24 * 3600 * 1000; RECARGA_PARADO_MS = 24 * 3600 * 1000;
  aplicarLogin({ monId: 'teste-' + (S.papel || 'plantonista'), pessoa: 'Pessoa Teste', nome: 'Pessoa', role: S.papel || 'plantonista' });
  try { sessionStorage.setItem('zeluz_pessoa_turno', 'Pessoa Teste'); } catch (e) { /* sem sessão, a dose pede o nome */ }
  DB.ref('auaulandia/medicacao-agenda').on('value', function (s) { MED_AGENDA_GERAL = s.val() || {}; MED_AGENDA_GERAL_CARREGADA = true; });
  try { carregarHospedes(); } catch (e) { /* a lista se acerta na próxima leitura */ }
  return true;
}

// ---- os FILHOts da casa (hoje = 20/12/2026, um domingo; as estadias e os remédios inventados) --------------------------------
const DIA = '2026-12-20';
const KEY = (n, t) => (n + '__' + t).toLowerCase();
const P = {
  dolly: { n: 'Dolly Teste', tutor: 'Ana Teste', raca: 'Spitz Alemão' },
  mel: { n: 'Mel Teste', tutor: 'Joana Teste', raca: 'SRD' },
  thor: { n: 'Thor Teste', tutor: 'Carlos Teste', raca: 'SRD' },
  bolota: { n: 'Bolota Teste', tutor: 'Bia Teste', raca: 'Shih Tzu' },
  pipoca: { n: 'Pipoca Teste', tutor: 'Bia Teste', raca: 'Shih Tzu' },
  nina: { n: 'Nina Teste', tutor: 'Eva Teste', raca: 'SRD' },
  kiko: { n: 'Kiko Teste', tutor: 'Lia Teste', raca: 'SRD' },
  lua: { n: 'Lua Teste', tutor: 'Rui Teste', raca: 'SRD' },
  bento: { n: 'Bento Teste', tutor: 'Ivo Teste', raca: 'SRD' },
  fred: { n: 'Fred Teste', tutor: 'Gil Teste', raca: 'SRD' },
  gaia: { n: 'Gaia Teste', tutor: 'Hugo Teste', raca: 'SRD' },
  iris: { n: 'Iris Teste', tutor: 'Jo Teste', raca: 'SRD' },
  zeca: { n: 'Zeca Teste', tutor: 'Lu Teste', raca: 'SRD' },
  tito: { n: 'Tito Teste', tutor: 'Noé Teste', raca: 'SRD' },
};
const K = {}; Object.keys(P).forEach((k) => { K[k] = KEY(P[k].n, P[k].tutor); });
const med = (nome, hs, extra) => Object.assign({ nome, q: '1', u: 'comprimido', horarios: [].concat(hs), tipo: 'medicamento', continuo: true, dataInicio: '2026-10-01' }, extra || {});
const est = (p, o) => Object.assign({ nome: p.n, tutor: p.tutor, refKey: KEY(p.n, p.tutor), status: 'ativa', origem: 'checkin', assinatura: 'data:image/png;base64,Teste', _ts: ms('2026-12-18T09:00:00'), ficha: { medEmUso: 'Sim' } }, o || {});

function casa() {
  const agenda = {};
  // Dolly (o caso do pedido): o Colírio Optvet criado em 18/11 (check-in de novembro), a estadia com entrada em 18/12 e a lista sem ele.
  agenda[K.dolly] = {
    col1: med('Colírio Optvet Teste', ['06:00', '10:00', '14:00', '22:00'], { u: 'gota', dataInicio: '2026-11-18', historico: [{ quem: 'Recepção Teste', quando: '18/11 10:00', acao: 'Lançou', ts: ms('2026-11-18T10:00:00') }],
      informado_por: { quem: 'Recepção Teste', quando: '19/12 15:00', ts: ms('2026-12-19T15:00:00') } }),   // o «Salvar medicamentos» carimba todos: não é mudança
    zen1: med('Zenrelia Teste', ['08:00'], { dataInicio: '2026-11-01' }),
  };
  // Mel: o nome da agenda e o da lista diferem só por acento, maiúscula ou espaço; o agendaId com outro nome; a corrente da troca por datas.
  agenda[K.mel] = {
    c1: med('Colírio  Optvet ', ['08:00']), z1: med('ZENRELIA', ['08:00']), b1: med('Betaína', ['12:00']), rx1: med('Remédio X Teste', ['14:00']),
    tr1: med('Trocado Teste', ['09:00'], { continuo: false, dataFim: '2026-12-19', trocadoPor: 'mcr_t_tr1_20261220' }),
    mcr_t_tr1_20261220: med('Trocado Teste', ['09:15'], { dataInicio: '2026-12-20', continuacaoDe: 'tr1' }),
    a_velho: med('Velho Teste', ['16:00'], { historico: [{ quem: 'X', quando: '01/10 10:00', acao: 'Lançou' }] }),
  };
  // Thor: as portas que mudam a agenda (cada item fora da lista; a entrada é 18/12).
  const T = {};
  T.base = med('Base Teste', ['07:30']);
  T['novo_' + ms('2026-12-19T15:00:00') + '_ab'] = med('Plantão Novo Teste', ['11:00']);
  T.a_ph = med('Plantão Mudou Teste', ['11:05'], { historico: [{ quem: 'X', quando: '01/11 10:00', acao: 'Lançou' }, { quem: 'Plantonista Teste', quando: '19/12 08:30', acao: 'Mudou a dose' }] });
  T['fmn_' + ms('2026-12-18T00:10:00') + '_cd'] = med('Ficha Zero e Dez Teste', ['11:10']);
  T['fmn_' + ms('2026-11-10T10:00:00') + '_ef'] = med('Ficha Carimbada Teste', ['11:15'], { informado_por: { quem: 'Recepção Teste', quando: '19/12 10:00', ts: ms('2026-12-19T10:00:00') } });
  T['fmn_' + ms('2026-12-17T22:30:00') + '_gh'] = med('Ficha Véspera Teste', ['11:20']);
  T.mcr_n_mcr_teste_20261219 = med('Mudar Comida Teste', ['11:25'], { dataInicio: '2026-12-19', historico: [{ quem: 'Recepção Teste', quando: '19/12 10:00', acao: 'Lançou', ts: ms('2026-12-19T10:00:00') }] });
  T['vet_' + ms('2026-12-19T11:00:00') + '_ij'] = med('Vet Prescreveu Teste', ['11:30']);
  T['vet_' + ms('2026-10-01T09:00:00') + '_kl'] = med('Vet Alterou Teste', ['11:35'], { historico: [{ quem: 'Vet Teste', quando: '19/12 11:30', acao: 'Alterou a dose' }] });
  T.a_rold = med('Voltou Teste', ['11:40'], { continuo: false, dataFim: '2026-12-18', retomadoPor: 'mcr_t_a_rold_20261219', retomadoEm: '2026-12-19', historico: [{ quem: 'X', quando: '01/10 10:00', acao: 'Lançou' }] });
  T.mcr_t_a_rold_20261219 = med('Voltou Teste', ['11:40'], { dataInicio: '2026-12-19', continuacaoDe: 'a_rold' });
  T.a_troca = med('Trocou de Ficha Teste', ['11:45'], { trocado_de: 'thor errado teste__carlos teste', historico: [{ quem: 'Gestão Teste', quando: '19/12 09:00', acao: 'Mudou de ficha: veio da ficha de Thor Errado Teste' }] });
  T.a_desf = med('Desfez Parou Teste', ['11:50'], { historico: [{ quem: 'Gestão Teste', quando: '19/12 09:40', acao: 'Desfez o «Parou de tomar»' }] });
  T.q_ano = med('Com Ano Antes Teste', ['11:55'], { historico: [{ quem: 'X', quando: '15/12/2026, 10:00:00', acao: 'Mudou' }] });
  T.q_ano2 = med('Com Ano Depois Teste', ['12:00'], { historico: [{ quem: 'X', quando: '19/12/2026, 10:00:00', acao: 'Mudou' }] });
  T.q_naosei = med('Data Ilegível Teste', ['12:05'], { historico: [{ quem: 'X', quando: 'ontem à tarde', acao: 'Mudou' }] });
  agenda[K.thor] = T;
  agenda[K.bolota] = { pb: med('Probiótico Teste', ['08:00']), bv: med('Antigo Bolota Teste', ['18:00']) };
  agenda[K.pipoca] = { po: med('Ômega Teste', ['08:00']), pp: med('Probiótico Teste', ['20:00']) };
  agenda[K.nina] = { n1: med('Nina Remédio Teste', ['10:00']), n2: med('Nina Gota Teste', ['21:00']) };
  agenda[K.kiko] = { k1: med('Kiko Remédio Teste', ['10:00']) };
  agenda[K.lua] = { l1: med('Lua Remédio Teste', ['10:00']) };
  agenda[K.bento] = { bn_old: med('Bento Antigo Teste', ['10:00']) };
  agenda[K.bento]['novo_' + ms('2026-12-19T09:00:00') + '_mn'] = med('Bento Novo Teste', ['10:30']);
  agenda[K.fred] = { f_old: med('Fred Antigo Teste', ['10:00']) };
  agenda[K.gaia] = { g1: med('Gaia Remédio Teste', ['10:00']), g2: med('Gaia Antigo Teste', ['10:10']) };
  agenda[K.iris] = { i1: med('Iris Remédio Teste', ['10:00']) };
  agenda[K.tito] = { t1: med('Tito Remédio Teste', ['10:00']) };
  agenda[K.zeca] = { zr: med('Zeca Remédio Teste', ['10:00']), zv: med('Zeca Antigo Teste', ['10:20']) };

  const E = {
    e_dolly: est(P.dolly, { entrada: '2026-12-18', saida: '2026-12-23', medicacao: [{ nome: 'Zenrelia Teste', agendaId: 'zen1', horarios: ['08:00'] }] }),
    e_dolly_velha: est(P.dolly, { entrada: '2026-11-18', saida: '2026-11-22', status: 'finalizada', medicacao: [{ nome: 'Colírio Optvet Teste', agendaId: 'col1' }] }),
    e_mel: est(P.mel, { entrada: '2026-12-19', saida: '2026-12-22', medicacao: [{ nome: 'colirio optvet' }, { nome: 'Zenrelia' }, { nome: 'betaina' }, { nome: 'Outro Nome Teste', agendaId: 'rx1' }, { nome: 'Trocado (antes)', agendaId: 'tr1' }] }),
    e_thor: est(P.thor, { entrada: '2026-12-18', saida: '2026-12-26', medicacao: [{ nome: 'Base Teste', agendaId: 'base' }] }),
    e_bolota: est(P.bolota, { entrada: '2026-12-19', saida: '2026-12-21', medicacao: [{ nome: 'Probiótico Teste', agendaId: 'pb' }] }),
    e_pipoca: est(P.pipoca, { entrada: '2026-12-19', saida: '2026-12-21', medicacao: [{ nome: 'Ômega Teste', agendaId: 'po' }] }),
    // Nina: lançada pela aba Hóspedes, com a ficha da vez passada copiada (o «Sim» de lá), sem passar pelo check-in
    e_nina: { nome: P.nina.n, tutor: P.nina.tutor, refKey: K.nina, status: 'ativa', origem: 'aba-hospedes', entrada: '2026-12-19', saida: '2026-12-22', ficha: { medEmUso: 'Sim' }, ficha_copiada_de: '2026-11-01', _ts: ms('2026-12-19T08:00:00') },
    // Lua: pernoite da recepção que só passou pelo «Mudar comida e remédio» (não é o formulário do check-in)
    e_lua: { nome: P.lua.n, tutor: P.lua.tutor, refKey: K.lua, status: 'ativa', origem: 'pernoite-recepcao', pernoite: true, entrada: '2026-12-20', saida: '2026-12-21',
      medicacao: [{ nome: 'Lua Remédio Teste', agendaId: 'l1' }], _ultimaEdicao: { quem: 'Recepção Teste', ts: ms('2026-12-20T08:00:00'), via: 'mudar-comida-remedio' }, _ts: ms('2026-12-20T08:00:00') },
    // Bento: check-in com «Não» (o banco não guarda a lista vazia)
    e_bento: est(P.bento, { entrada: '2026-12-18', saida: '2026-12-22', ficha: { medEmUso: 'Não' } }),
    // Fred: check-in antigo, sem a pergunta e sem a lista (sem origem: de antes de o campo existir)
    e_fred: { nome: P.fred.n, tutor: P.fred.tutor, refKey: K.fred, status: 'ativa', entrada: '2026-12-17', saida: '2026-12-23', ficha: {}, _ts: ms('2026-12-17T09:00:00') },
    // Gaia: a saída era ontem e ninguém deu baixa; Iris: a saída foi há 5 dias
    e_gaia: est(P.gaia, { entrada: '2026-12-15', saida: '2026-12-19', medicacao: [{ nome: 'Gaia Remédio Teste', agendaId: 'g1' }] }),
    e_iris: est(P.iris, { entrada: '2026-12-10', saida: '2026-12-15', medicacao: [{ nome: 'Iris Remédio Teste', agendaId: 'i1' }] }),
    // Zeca: a hospedagem trocou de ficha (de «Zeca Errado Teste» para a ficha certa): a estadia aponta para a chave certa
    e_zeca: est(P.zeca, { entrada: '2026-12-18', saida: '2026-12-22', medicacao: [{ nome: 'Zeca Remédio Teste', agendaId: 'zr' }],
      trocaFicha: { t1: { de: { refKey: 'zeca errado teste__lu teste', nome: 'Zeca Errado Teste', tutor: 'Lu Teste' }, para: { refKey: K.zeca, nome: P.zeca.n, tutor: P.zeca.tutor }, ts: ms('2026-12-19T09:00:00'), completa: true } },
      correcoes: [{ quando: ms('2026-12-19T09:00:00'), quem: 'Gestão Teste', motivo: 'troca de ficha: lançada na ficha errada', mudou: ['FILHOt'] }] }),
    // Tito: lançada pela aba Hóspedes na ficha errada e trocada de ficha (a troca grava `correcoes` e a lista copiada):
    // a troca não é o formulário do check-in
    e_tito: { nome: P.tito.n, tutor: P.tito.tutor, refKey: K.tito, status: 'ativa', origem: 'aba-hospedes', entrada: '2026-12-19', saida: '2026-12-22', ficha: { medEmUso: 'Sim' },
      medicacao: [{ nome: 'Tito Remédio Teste', agendaId: 't1' }], trocaFicha: { t1: { de: { refKey: 'tito errado teste__noé teste' }, para: { refKey: K.tito }, ts: ms('2026-12-19T09:00:00') } },
      correcoes: [{ quando: ms('2026-12-19T09:00:00'), quem: 'Gestão Teste', motivo: 'troca de ficha: lançada na ficha errada', mudou: ['FILHOt'] }], _ts: ms('2026-12-19T08:00:00') },
    // Kiko: na planilha de hoje, sem estadia nenhuma
  };
  const banco = {};
  Object.keys(agenda).forEach((k) => { banco['auaulandia/medicacao-agenda/' + k + '/itens'] = agenda[k]; banco['auaulandia/medicacao-agenda/' + k + '/_ts'] = 1; });
  banco['auaulandia/medicacao-log/' + DIA + '/' + K.dolly] = { 'col1_10-00': { quem: 'Plantonista Teste', ts: ms(DIA + 'T09:05:00'), horario: '10:00', nome: 'Colírio Optvet Teste' } };
  // o Day Care do Kiko: a dose dos pertences, como hoje
  banco['daycare/med-dia/' + DIA] = { [K.kiko]: { nome: P.kiko.n, itens: { d1: { nome: 'Day Care Remédio Teste', dose: '1', horarios: ['13:00'] } } } };
  return { peludinhos: Object.keys(P).map((k) => P[k]), estadias: E, banco, papel: 'plantonista',
    planilha: Object.keys(P).map((k) => P[k].n + ' / ' + P[k].tutor + ' / ' + P[k].raca) };
}

// ================================================================== abrir o app e mexer nele
let NAVEGADOR = null;
const PAGINAS = {};
// `tz`: o fuso do APARELHO (a página). Por padrão, São Paulo (a casa); a prova AC12-tz abre um aparelho em UTC (QA6128v2-09).
async function abrir(quando, S, tz) {
  const ctx = await NAVEGADOR.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, timezoneId: tz || 'America/Sao_Paulo' });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', (e) => { const t = String((e && e.message) || e).slice(0, 200); if (!/prevSecVirar is not defined/.test(t)) erros.push(t); });
  await page.route(/^https?:/, (r) => r.abort());
  await page.addInitScript(BANCO_SRC + '\nwindow.criarBancoFalso=criarBancoFalso;');
  await page.clock.install({ time: new Date(quando) });
  await page.goto('file://' + APP);
  await page.waitForFunction(() => document.readyState === 'complete' && typeof aplicarLogin === 'function' && typeof abrirPlantao === 'function' && typeof PELUDINHOS !== 'undefined', null, { timeout: 30000 });
  await page.evaluate('(' + montarCasa.toString() + ')(' + JSON.stringify(S) + ')');
  await page.waitForFunction((n) => (typeof hospedes !== 'undefined') && hospedes.length >= n, S.planilha.length, { timeout: 20000 });
  await esperar(800);
  return { ctx, page, erros };
}
async function pagina(nome, quando, S, tz) {
  if (!PAGINAS[nome]) PAGINAS[nome] = await abrir(quando, S, tz);
  return PAGINAS[nome];
}
const casaA = () => pagina('casa', DIA + 'T09:30:00-03:00', casa());

// A fila do alarme montada de novo (a mesma carregarAgendaMedTodos de sempre): ['chave|item|hora', …], o vigia e as gravações na agenda.
async function montarFila(page) {
  await page.evaluate(() => { MED_AGENDA_TODOS = null; carregarAgendaMedTodos(); });
  await page.waitForFunction(() => Array.isArray(MED_AGENDA_TODOS) && window.__banco.pendentes() === 0, null, { timeout: 15000 });
  await esperar(150);
  return page.evaluate(() => ({
    fila: MED_AGENDA_TODOS.map((x) => x.key + '|' + x.itemId + '|' + x.horario).sort(),
    dc: MED_AGENDA_TODOS.filter((x) => String(x.key).indexOf('dc__') === 0),
    vigia: window.__banco.ler('auaulandia/med-vigia/' + dataKeyAtual()) || null,
    inteira: MED_AGENDA_INTEIRA,
    gravAgenda: window.__banco.log.gravacoes.filter((g) => String(g.path).indexOf('auaulandia/medicacao-agenda') === 0).map((g) => g.op + ' ' + g.path),
  }));
}
const doFilhot = (F, k) => F.fila.filter((x) => x.indexOf(k + '|') === 0).map((x) => x.slice(k.length + 1));

async function semAlarme(page) { await page.evaluate(() => { const d = document.getElementById('despMed'); if (d) d.style.display = 'none'; try { despMedNaTela = false; } catch (e) { /* sem o alarme na tela */ } }); }
async function tocarHospede(page, nome) {
  await page.evaluate(() => { try { if (document.getElementById('hosp-ficha').style.display === 'block') fecharPlantao(); } catch (e) { /* já fechada */ } });
  await esperar(250);
  await semAlarme(page);
  const cards = await page.$$('#hospGrid .pet:not(.add)');
  let achou = false;
  for (const c of cards) { const t = await c.$eval('.nm', (e) => e.innerText); if (t.indexOf(nome) === 0) { await c.scrollIntoViewIfNeeded(); await c.tap(); achou = true; break; } }
  assert.ok(achou, 'cartão ausente: ' + nome);
  await page.waitForFunction(() => document.getElementById('hosp-ficha').style.display === 'block', null, { timeout: 10000 });
  await page.waitForFunction(() => typeof MAG_RESUMO !== 'undefined' && !MAG_RESUMO.carregando, null, { timeout: 10000 }).catch(() => {});
  await esperar(500);
}
const lerFicha = (page) => page.evaluate(() => {
  const mag = document.getElementById('magHoje') || {};
  const dei = Array.from(document.querySelectorAll('#magHoje .mag-dose')).filter((d) => /Dei agora/.test(d.innerText)).map((d) => (d.querySelector('.mag-dose-nome') || {}).innerText || '');
  const slot = document.createElement('div'); slot.className = 'med-confirm-slot'; document.body.appendChild(slot);
  let rel = ''; try { renderRelMedConfirm(); rel = slot.innerText; } catch (e) { rel = 'ERRO ' + e.message; } slot.remove();
  return { mag: mag.innerText || '', dei, resumo: JSON.parse(JSON.stringify(MAG_RESUMO || {})), destaque: (document.getElementById('hfDestaque') || {}).innerText || '',
    passada: Array.from(document.querySelectorAll('#magHoje .med-estadia-passada')).map((x) => x.innerText), rel, sub: (document.getElementById('tps-med') || {}).innerText || '',
    diag: [document.body.dataset.plantaoTurno || '-', fichaEhHoje(), (currentHosp || {}).nome, Object.keys(MED_AGENDA_ITENS || {}).join(',')].join(' | ') };
});
const avaliar = (page, fn, arg) => page.evaluate(fn, arg);

// ================================================================== L — o arquivo
// Os valores são os do master 0bb4786, calculados do mesmo jeito que a guarda 6.61 P30 da Fase 0 (a lista e o #v-daycare) e, a mais,
// o texto inteiro de cada função ck*/ckt*/pt* (os valores gravados na 6.61 P30 são de uma cópia anterior do master: lá a lista tinha
// 154 funções; no master de hoje, 156).
prova('L1', 'AC20: a área protegida igual ao master 0bb4786 (a lista e o texto inteiro de cada ck*, ckt* e pt*, pendAvisarChegada e o #v-daycare); nenhuma função nova começa com ck, ckt ou pt; a versão nova 2026-12-29-03 nos 20 lugares', () => {
  const ckpt = [...html.matchAll(/\n  (?:async )?function ((?:ck|pt)[A-Za-z0-9_$]*)\(/g)].map((m) => m[1]).sort();
  assert.deepStrictEqual([ckpt.length, sha(ckpt.join(','))], [156, '10a33f6857c1175f'], 'as mesmas funções ck*/pt*');
  // o texto de cada ck*/ckt*/pt*, do «function» até a próxima função do mesmo nível
  const pos = [...html.matchAll(/\n  (?:async )?function ([A-Za-z0-9_$]+)\(/g)].map((m) => [m[1], m.index]);
  const txt = pos.map(([nm, i], k) => (/^(ck|pt)/.test(nm) ? nm + '=' + sha(html.slice(i, k + 1 < pos.length ? pos[k + 1][1] : html.length)) : null)).filter(Boolean).sort();
  assert.deepStrictEqual([txt.length, sha(txt.join('\n'))], [156, '9fceec76515ec06b'], 'o texto de cada ck*/ckt*/pt* igual');
  const i = html.indexOf('id="v-daycare"'), j = html.indexOf('id="v-', i + 10);
  assert.strictEqual(sha(html.slice(i, j)), '4c438983ed2b9c0a', 'o #v-daycare igual');
  assert.deepStrictEqual({ p: fun661('pendAvisarChegada'), t: fun661('trocaCarregar'), c: fun661('ckRedesenharDeFora') }, { p: 'fe2bf78d579085f7', t: '3893d62161e06fd6', c: 'c90b931912e9b863' });
  assert.match(html, /const APP_VERSAO='2026-12-29-03';/);
  assert.strictEqual(html.split('2026-12-29-03').length - 1, 20);   // 6.130: 19 → 20, o módulo hospedes-atividades.js mudou e ganhou a versão no `?v=`
}, false);
prova('L2', 'AC19 e AC6: o Day Care, o cadastro, o vigia, o alarme na tela, o registro da dose, o estoque e a tabela PERM com o mesmo texto do master (sha)', () => {
  const BASE = { medContinuosDaChave: '6766aae6579502d0', medResumoTexto: '551789abaf2d7564', medLinhaHTML: '68149afb812e8e93', medPreMarcarLanc: 'b27a0b872680ccfd',
    medDosesDoCheckinDia: 'd6be5cb6a05e045f', medDosesDosLancamentos: '9ea98a595f201f3e', medJuntarDoDia: '802a140db5bd3995', checarDespertadorMed: 'cf7c2b213a8a1591' /* Story 6.132 (AC1, AC7): confere o registro e a agenda com o alarme aberto, a fila por grupos e a vez que cede; no master, 'e4e9168382c7d8d8' */,
    medVigiaGravar: '3d7e70f3ca54a181' /* Fase 0 (6.47, 4ª rodada): só a condição do «parcial» ganha «|| __medAgendaEstSemLer» (o índice das estadias sem ler); no master, '6b4476b3de05cec0' */, coFinalizar: '0c142a2f9c78346a', medVigenteEm: 'ece718f04ea09cff', medAgendaKey: 'd6e836f70f7f3cb4', medCorrenteDe: '35fe31d08cfa3217',
    registrarDoseAgendada: '849e2b40a4ed833a', salvarMedAgenda: '6ff5bc91a3a82215' /* volta 6 (QA6128v5-01): a linha do histórico pela medDiffAcaoDaTela (o período e o local da pomada também contam); na volta 4 (QA6128v3-01), '0355554c3489f42f', só a linha do medDiffAcao com medNormParaDiff nos dois lados; no master, '22d04de1ac504969' */, coletarMedAgendaForm: '1dbfce6b33a52ebd', renderEstoqueResumo: '0bba84486ba04e77',
    descontarEstoquePorDose: '7e81978227126404', tocarEstoqueAcabando: 'f950b6b0ca1cf5e7', ciMedMarcarParou: '26db070792e31d2a' };
  const agora = {}; Object.keys(BASE).forEach((n) => { agora[n] = sha(funcao(n)); });
  assert.deepStrictEqual(agora, BASE);
  const i = html.indexOf('  const PERM={'), j = html.indexOf('\n  };\n', i);
  assert.strictEqual(sha(html.slice(i, j)), '8e76b5ec7361542d', 'a tabela PERM igual');
}, false);
const PURAS = ['medNormParaDiff', 'medDiffAcaoDaTela', 'medNormItemInteiro', 'medFreqParaDiff', 'medEstadiaFimDia', 'medLinhaNaoMuda', 'medLinhaSoDaRefeicao', 'medTrocaSoDaRefeicao', 'medDoseMudouNaTroca', 'medDiaLocalDe', 'medDiaDoQuando', 'medDiaMudanca', 'medNaListaDaEstadia', 'medListaDaEstadia', 'medEstadiaChave', 'medEstadiaEhDoFilhot', 'medEstadiaPassouCheckin', 'medEstadiaDoFilhot', 'medValeNaEstadia', 'medEstadiaFichaHTML'];
prova('L3', 'AC12 e AC18: as funções novas da regra são puras (não leem nem gravam no banco, não usam toISOString nem cor escrita à mão) e nenhuma começa com ck, ckt ou pt', () => {
  PURAS.forEach((nm) => {
    const f = funcao(nm);
    assert.ok(!/DB\s*\.\s*ref|\.once\(|\.set\(|\.update\(|\.transaction\(|\.remove\(|localStorage|sessionStorage|audit\(/.test(f), nm + ' não lê nem grava');
    assert.ok(!/toISOString/.test(f), nm + ' sem toISOString (o dia é o do aparelho)');
    assert.ok(!/#[0-9a-fA-F]{3,6}\b/.test(f), nm + ' sem cor escrita à mão');
    assert.ok(!/^(ck|ckt|pt)/.test(nm), nm + ' fora da área protegida');
  });
  assert.ok(/if\(!medValeNaEstadia\(it, id, ctxEst, itens\)\) return;/.test(funcao('carregarAgendaMedTodos')), 'o filtro no laço da agenda, antes do push');
  assert.ok(!/medValeNaEstadia|medEstadiaDoFilhot/.test(funcao('carregarAgendaMedTodos').split("var hojeDc=dcDataKey();")[1] || 'x'), 'a parte do Day Care sem o filtro');
}, false);

// ================================================================== U — as regras puras, na página
prova('AC12-U', 'AC12 e AC3: o dia de cada «quando» (dd/mm HH:MM sem ano; dd/mm/aaaa, HH:MM:SS) e do id; a virada do ano (31/12 → 01/01); a data ilegível é «não sei» e toca', async () => {
  const { page } = await casaA();
  const r = await avaliar(page, () => ({
    a: medDiaDoQuando('19/12 08:30', '2026-12-20'), b: medDiaDoQuando('15/12/2026, 10:00:00', '2026-12-20'), c: medDiaDoQuando('31/12 10:00', '2027-01-02'),
    d: medDiaDoQuando('01/01 08:00', '2027-01-02'), e: medDiaDoQuando('ontem à tarde', '2026-12-20'), f: medDiaDoQuando('31/02 10:00', '2026-12-20'),
    g: medDiaLocalDe(new Date(2026, 11, 17, 22, 30).getTime()), h: medDiaLocalDe(new Date(2026, 11, 18, 0, 10).getTime()),
    // a virada do ano: entrada 01/01/2027, hoje 02/01; «31/12» é de 2026 (antes da entrada) e «01/01», de 2027
    v1: medValeNaEstadia({ nome: 'X', historico: [{ quando: '31/12 10:00' }] }, 'a1', { modo: 'lista', lista: [], entrada: '2027-01-01', hoje: '2027-01-02' }, null),
    v2: medValeNaEstadia({ nome: 'X', historico: [{ quando: '01/01 08:00' }] }, 'a1', { modo: 'lista', lista: [], entrada: '2027-01-01', hoje: '2027-01-02' }, null),
    v3: medValeNaEstadia({ nome: 'X', historico: [{ quando: 'ontem à tarde' }] }, 'a1', { modo: 'lista', lista: [], entrada: '2026-12-18', hoje: '2026-12-20' }, null),
    v4: medValeNaEstadia({ nome: 'X', historico: [{ quando: '31/12 23:50' }] }, 'a1', { modo: 'lista', lista: [], entrada: '2027-01-01', hoje: '2027-01-01' }, null),
  }));
  assert.deepStrictEqual(r, { a: '2026-12-19', b: '2026-12-15', c: '2026-12-31', d: '2027-01-01', e: '', f: '', g: '2026-12-17', h: '2026-12-18', v1: false, v2: true, v3: true, v4: false });
});

// ================================================================== A — a fila do alarme (o mesmo carregarAgendaMedTodos)
let FILA = null;
async function filaCasa() { if (!FILA) { const { page } = await casaA(); FILA = await montarFila(page); } return FILA; }
prova('AC1', 'AC1: o confirmado toca: «Colírio  Optvet » × «colirio optvet», «ZENRELIA» × «Zenrelia», «Betaína» × «betaina», o agendaId com outro nome e o item novo da troca de horário por datas (a corrente, id sem milissegundos)', async () => {
  const F = await filaCasa();
  assert.deepStrictEqual(doFilhot(F, K.mel), ['b1|12:00', 'c1|08:00', 'mcr_t_tr1_20261220|09:15', 'rx1|14:00', 'z1|08:00']);
});
prova('AC2', 'AC2: o caso Dolly — Colírio Optvet criado em 18/11, entrada 18/12, a lista sem ele: não entra na fila, no vigia nem na «Medicação em atraso» da Gestão; o Zenrelia confirmado entra', async () => {
  const F = await filaCasa();
  assert.deepStrictEqual(doFilhot(F, K.dolly), ['zen1|08:00']);
  const esp = Object.keys((F.vigia && F.vigia.esperadas) || {}).filter((k) => k.indexOf(K.dolly.replace(/[.#$\[\]\/]/g, '-')) === 0).sort();
  assert.deepStrictEqual(esp, [K.dolly + '__zen1_08-00'], 'no vigia, só o confirmado');
  assert.ok(!F.vigia.parcial, 'o retrato do vigia inteiro');
  // a «Medicação em atraso» da Gestão lê a mesma fila (dosesMedDoDia): o Colírio não entra
  const { page } = await casaA();
  const gestao = await avaliar(page, (k) => dosesMedDoDia().then((d) => d.filter((x) => x.key === k).map((x) => x.itemId + '|' + x.horario).sort()), K.dolly);
  assert.deepStrictEqual(gestao, ['zen1|08:00'], 'a «Medicação em atraso» da Gestão');
});
prova('AC3', 'AC3: o lançado ou mudado durante a estadia toca, por cada porta (Plantão novo e mudado, Ficha › Medicamentos a 0h10 do dia da entrada, Mudar comida e remédio, Cuidado Vet prescrever e alterar, «Voltou a tomar», troca de ficha, «Desfazer o parou», «dd/mm/aaaa»); não toca: o carimbo informado_por.ts, a véspera às 22h30, o «dd/mm/aaaa» antes da entrada; a data ilegível toca', async () => {
  const F = await filaCasa();
  const hs = doFilhot(F, K.thor).map((x) => x.split('|')[1]).sort();
  // 07:30 base (lista) · 11:00 Plantão novo · 11:05 Plantão mudou · 11:10 Ficha 0h10 · 11:25 Mudar comida · 11:30 Vet prescreveu · 11:35 Vet alterou
  // 11:40 Voltou a tomar · 11:45 troca de ficha · 11:50 desfez o parou · 12:00 com ano depois · 12:05 data ilegível
  assert.deepStrictEqual(hs, ['07:30', '11:00', '11:05', '11:10', '11:25', '11:30', '11:35', '11:40', '11:45', '11:50', '12:00', '12:05']);
});
prova('AC4', 'AC4: sem check-in salvo, nada toca — a estadia da aba Hóspedes com o «Sim» copiado da vez passada, a da aba Hóspedes que só passou pela troca de ficha, a pernoite da recepção que só passou pelo «Mudar comida e remédio» e o FILHOt da planilha sem estadia', async () => {
  const F = await filaCasa();
  assert.deepStrictEqual([doFilhot(F, K.nina), doFilhot(F, K.tito), doFilhot(F, K.lua), doFilhot(F, K.kiko)], [[], [], [], []]);
});
prova('AC5', 'AC5: o check-in com «Não» (sem a lista no banco) só toca o mudado durante a estadia; sem a resposta e sem a lista (check-in antigo), toca como hoje', async () => {
  const F = await filaCasa();
  assert.deepStrictEqual(doFilhot(F, K.bento), ['novo_' + ms('2026-12-19T09:00:00') + '_mn|10:30']);
  assert.deepStrictEqual(doFilhot(F, K.fred), ['f_old|10:00']);
});
prova('AC6', 'AC6: a dose do Day Care entra como hoje, item por item (medJuntarDoDia), também de quem está «aguardando check-in»', async () => {
  const { page } = await casaA(); const F = await filaCasa();
  const esperado = await avaliar(page, async (dia) => {
    const md = window.__banco.ler('daycare/med-dia/' + dia) || {};
    return medJuntarDoDia(medDosesDoCheckinDia(md), medDosesDosLancamentos({}, {}), {});
  }, DIA);
  assert.ok(esperado.length >= 1);
  assert.deepStrictEqual(F.dc, esperado);
});
prova('AC7', 'AC7: irmãos do mesmo tutor, check-ins separados: cada um toca só a própria lista, também com o mesmo remédio em horários diferentes', async () => {
  const F = await filaCasa();
  assert.deepStrictEqual([doFilhot(F, K.bolota), doFilhot(F, K.pipoca)], [['pb|08:00'], ['po|08:00']]);
});
prova('AC11', 'AC11: a saída era ontem (sem baixa): vale a lista daquela estadia; a saída há 5 dias: nada toca', async () => {
  const F = await filaCasa();
  assert.deepStrictEqual([doFilhot(F, K.gaia), doFilhot(F, K.iris)], [['g1|10:00'], []]);
});
prova('AC3-troca', 'AC3 (f): depois da troca de ficha, a estadia se acha pela chave certa (a nova): o remédio da lista toca e o antigo não', async () => {
  const F = await filaCasa();
  assert.deepStrictEqual(doFilhot(F, K.zeca), ['zr|10:00']);
});
prova('AC18', 'AC18: nada é gravado em auaulandia/medicacao-agenda ao montar a fila', async () => {
  const F = await filaCasa();
  assert.deepStrictEqual(F.gravAgenda, []);
});

// ================================================================== B — a ficha do Plantão
prova('AC13', 'AC13: Dolly — o Colírio no bloco «Da estadia passada, não confirmado neste check-in» (nome, dose, horários, desde 18/11), sem «Dei agora», fora do resumo, do destaque, do «Do outro plantão» e do «Foi dado?»; a dose dele já registrada hoje continua como dada', async () => {
  const { page } = await casaA();
  await tocarHospede(page, 'Dolly Teste');
  const f = await lerFicha(page);
  assert.strictEqual(f.passada.length, 1, 'um bloco: ' + f.mag);
  assert.match(f.passada[0], /^Da estadia passada, não confirmado neste check-in/);
  assert.match(f.passada[0], /Colírio Optvet Teste · 1 gota · 06:00, 10:00, 14:00, 22:00 · desde 18\/11/);
  assert.deepStrictEqual(f.dei, ['Zenrelia Teste'], 'o «Dei agora» só no confirmado');
  assert.strictEqual(f.resumo.itens, 1, 'o tópico MEDICAMENTO conta 1 remédio');
  assert.ok(!f.resumo.lista.some((x) => /Colírio/.test(x.nome)), 'fora do resumo');
  assert.ok(/10:00 — 1 remédio dado · Plantonista Teste/.test(f.mag), 'a dose das 10:00 já registrada aparece como dada: ' + f.mag.replace(/\n/g, ' / '));
  assert.ok(/Zenrelia Teste/.test(f.destaque) && !/Colírio/.test(f.destaque), 'fora do quadro de destaque: ' + f.destaque + ' [' + f.diag + ']');
  assert.ok(!/Do outro plantão, sem registro/.test(f.mag), 'a dose das 06:00 do Colírio não vira «Do outro plantão, sem registro»');
  assert.match(f.rel, /Colírio Optvet Teste[\s\S]*da estadia passada, não confirmado neste check-in/);
  assert.ok(!/Colírio Optvet Teste\s*10:00/.test(f.rel.split('Não dar hoje')[0]), 'o Colírio não é perguntado no «Foi dado?»');
});
prova('AC13-ontem', 'AC13: com a ficha segurada em ontem, a faixa «remédio de hoje» (fichaDosesHojeDe, 6.127) usa a mesma regra: o Colírio da estadia passada não avisa', async () => {
  const { page } = await casaA();
  const r = await avaliar(page, (k) => {
    const h = hospedes.filter((x) => medAgendaKey(x) === k)[0];
    return fichaDosesHojeDe(h, k, (MED_AGENDA_GERAL[k] || {}).itens || {}, {}, 99999, zHojeISO()).map((x) => x.itemId + '|' + x.h).sort();
  }, K.dolly);
  assert.deepStrictEqual(r, ['zen1|08:00']);
});
prova('AC14', 'AC14: sem check-in salvo, a ficha diz «Aguardando check-in — da última vez tomava: …» e não tem botão de dar', async () => {
  const { page } = await casaA();
  await tocarHospede(page, 'Nina Teste');
  const f = await lerFicha(page);
  assert.match(f.mag, /Aguardando check-in — da última vez tomava: Nina (Remédio|Gota) Teste, Nina (Remédio|Gota) Teste/);
  assert.deepStrictEqual(f.dei, []);
  assert.strictEqual(f.resumo.itens, 0);
});
prova('AC5b-ficha', 'AC5 (b) e AC11: a ficha avisa «O check-in de Fred Teste não tem a lista de remédios: confirme com a recepção»; «A saída de Gaia Teste era 19/12: confira as datas em Hóspedes»; Iris com a saída de 15/12 fica «Aguardando check-in»', async () => {
  const { page } = await casaA();
  await tocarHospede(page, 'Fred Teste');
  assert.match((await lerFicha(page)).mag, /O check-in de Fred Teste não tem a lista de remédios: confirme com a recepção\./);
  await tocarHospede(page, 'Gaia Teste');
  const g = await lerFicha(page);
  assert.match(g.mag, /A saída de Gaia Teste era 19\/12: confira as datas em Hóspedes\./);
  assert.deepStrictEqual(g.dei.length, 1);
  await tocarHospede(page, 'Iris Teste');
  const i = await lerFicha(page);
  assert.match(i.mag, /A saída de Iris Teste era 15\/12: confira as datas em Hóspedes\./);
  assert.match(i.mag, /Aguardando check-in — da última vez tomava: Iris Remédio Teste/);
  assert.deepStrictEqual(i.dei, []);
});

// ================================================================== A — na dúvida, toca; a fila se refaz sozinha
prova('AC10', 'AC10: o índice das estadias ainda não chegou: toca o que está em vigor (o Colírio da Dolly também) e o retrato do vigia sai «parcial»', async () => {
  const { page } = await casaA();
  await avaliar(page, () => { CF_ESTADIAS_LIDO = false; });
  const F = await montarFila(page);
  await avaliar(page, () => { CF_ESTADIAS_LIDO = true; });
  assert.deepStrictEqual(doFilhot(F, K.dolly), ['col1|06:00', 'col1|10:00', 'col1|14:00', 'col1|22:00', 'zen1|08:00']);
  assert.deepStrictEqual(doFilhot(F, K.nina).length, 2);
  assert.strictEqual(F.vigia.parcial, true, 'o vigia marcado «parcial»');
  // QA6128-07: a fila dessa carga é a de antes (toca tudo), então a agenda continua «inteira» para o descarte do adiado
  // (medAdiadoForaDaAgenda): o índice sem ler só marca o vigia «parcial».
  assert.strictEqual(F.inteira, true, 'MED_AGENDA_INTEIRA');
  await montarFila(page);   // de volta ao índice lido
});
prova('AC8', 'AC8 e AC9: sem recarregar, em até 10 s no aparelho da plantonista — o Acrescentar põe o Colírio na fila, o Corrigir tira o Zenrelia e o check-out cala a Dolly; a agenda no banco continua igual', async () => {
  const { page } = await casaA();
  await montarFila(page);
  await avaliar(page, () => { MCR_ALARME_SIG = null; mcrRearmarAlarme(); });
  const mudar = async (fn) => {
    await avaliar(page, fn);
    await page.clock.fastForward(3500); await esperar(400);
    await page.waitForFunction(() => window.__banco.pendentes() === 0, null, { timeout: 10000 });
    await page.clock.fastForward(6000); await esperar(400);   // ainda dentro dos 10 s
    return page.evaluate(() => MED_AGENDA_TODOS.filter((x) => x.key === 'dolly teste__ana teste').map((x) => x.itemId + '|' + x.horario).sort());
  };
  const agenda0 = await avaliar(page, () => JSON.stringify(window.__banco.ler('auaulandia/medicacao-agenda/dolly teste__ana teste')));
  const a = await mudar(() => { const v = JSON.parse(JSON.stringify(EST_TODAS)); v.e_dolly.medicacao.push({ nome: 'Colírio Optvet Teste', agendaId: 'col1' }); v.e_dolly._ultimaEdicao = { quem: 'Recepção Teste', ts: Date.now(), acrescentou: ['Colírio Optvet Teste'] }; _cfIndexarEstadias(v); });
  assert.deepStrictEqual(a, ['col1|06:00', 'col1|10:00', 'col1|14:00', 'col1|22:00', 'zen1|08:00'], 'o Acrescentar');
  const c = await mudar(() => { const v = JSON.parse(JSON.stringify(EST_TODAS)); v.e_dolly.medicacao = v.e_dolly.medicacao.filter((m) => m.agendaId !== 'zen1'); v.e_dolly.correcoes = [{ quando: Date.now(), quem: 'Recepção Teste', motivo: 'o tutor disse que parou' }]; _cfIndexarEstadias(v); });
  assert.deepStrictEqual(c, ['col1|06:00', 'col1|10:00', 'col1|14:00', 'col1|22:00'], 'o Corrigir');
  const o = await mudar(() => { const v = JSON.parse(JSON.stringify(EST_TODAS)); v.e_dolly.status = 'finalizada'; _cfIndexarEstadias(v); });
  assert.deepStrictEqual(o, [], 'o check-out');
  const agenda1 = await avaliar(page, () => JSON.stringify(window.__banco.ler('auaulandia/medicacao-agenda/dolly teste__ana teste')));
  assert.strictEqual(agenda1, agenda0, 'a agenda igual');
});

// ================================================================== A — 24/12 e 31/12 às 10h (plantão de dia, Day Care fechado)
function casaFeriado(dia) {
  const p = { n: 'Duque Teste', tutor: 'Rosa Teste', raca: 'SRD' }, k = KEY(p.n, p.tutor);
  const d0 = new Date(dia + 'T12:00:00-03:00'); d0.setDate(d0.getDate() - 2);
  const entrada = d0.getFullYear() + '-' + String(d0.getMonth() + 1).padStart(2, '0') + '-' + String(d0.getDate()).padStart(2, '0');
  const banco = {};
  banco['auaulandia/medicacao-agenda/' + k + '/itens'] = { cf: med('Confirmado Teste', ['10:00']), an: med('Antigo Teste', ['10:00'], { dataInicio: '2026-09-01' }) };
  banco['auaulandia/medicacao-agenda/' + k + '/_ts'] = 1;
  return { peludinhos: [p], estadias: { e1: est(p, { entrada, saida: '2027-01-05', medicacao: [{ nome: 'Confirmado Teste', agendaId: 'cf' }] }) }, banco, papel: 'plantonista', planilha: [p.n + ' / ' + p.tutor + ' / SRD'] };
}
async function alarmeAs(dia) {
  const { page } = await pagina('feriado' + dia, dia + 'T10:00:30-03:00', casaFeriado(dia));
  const F = await montarFila(page);
  await avaliar(page, () => { try { despMedNaTela = false; } catch (e) { /* sem alarme */ } checarDespertadorMed(); });
  await page.waitForFunction(() => { const d = document.getElementById('despMed'); return d && getComputedStyle(d).display !== 'none'; }, null, { timeout: 8000 }).catch(() => {});
  await esperar(300);
  const txt = await avaliar(page, () => { const d = document.getElementById('despMed'); return d && getComputedStyle(d).display !== 'none' ? d.innerText.replace(/\s+/g, ' ') : ''; });
  return { F, txt };
}
prova('AC12-24', 'AC12: 24/12 às 10h00, a plantonista recebe o alarme do remédio confirmado das 10:00 e não recebe o da estadia passada', async () => {
  const { F, txt } = await alarmeAs('2026-12-24');
  assert.deepStrictEqual(F.fila, ['duque teste__rosa teste|cf|10:00']);
  assert.ok(/Confirmado Teste/.test(txt) && !/Antigo Teste/.test(txt), 'o alarme: ' + txt);
});
prova('AC12-31', 'AC12: 31/12 às 10h00, idem', async () => {
  const { F, txt } = await alarmeAs('2026-12-31');
  assert.deepStrictEqual(F.fila, ['duque teste__rosa teste|cf|10:00']);
  assert.ok(/Confirmado Teste/.test(txt) && !/Antigo Teste/.test(txt), 'o alarme: ' + txt);
});

// ================================================================== C — o check-in
function casaCheckin() {
  const S = casa(); S.papel = 'consultora'; return S;
}
const casaC = () => pagina('checkin', DIA + 'T09:30:00-03:00', casaCheckin());
async function abrirCheckin(page, nome, atraso) {
  await avaliar(page, (o) => {
    window.__ref0 = window.__ref0 || DB.ref;
    DB.ref = function (p) {
      const r = window.__ref0(p);
      if (o.atraso && /^auaulandia\/medicacao-agenda\/[^/]+\/itens$/.test(String(p))) { const once0 = r.once; r.once = function () { const a = arguments; return new Promise((res) => setTimeout(res, o.atraso)).then(() => once0.apply(r, a)); }; }
      return r;
    };
    window.__banco.falhar(o.falhar ? ['auaulandia/medicacao-agenda/dolly teste__ana teste/itens'] : []);
    window.__fb = []; window.__alertas = [];
    if (!window.__fb0) { window.__fb0 = ciFaltandoBloqueios; window.__za0 = zAlertao; }
    ciFaltandoBloqueios = function () { window.__fb.push({ parou: ciMedNaoEmUso().map((x) => x.nome).sort() }); return [{ t: 'a prova para aqui', f: 'ciMedEmUso' }]; };
    zAlertao = function (t, l, op) { window.__alertas.push({ t, l, op: op || {} }); };
    const i = PELUDINHOS.findIndex((x) => x.n === o.nome);
    ciEscolher(i);
  }, { nome, atraso: atraso || 0, falhar: atraso === 'falha' });
}
const lerCheckin = (page) => avaliar(page, () => ({
  resp: segVal('ciMedEmUso') || '', status: (document.getElementById('ci-med-status') || {}).textContent || '', ci: (document.getElementById('ci-status') || {}).textContent || '',
  tudoIgual: Array.from(document.querySelectorAll('button')).filter((b) => /Tudo igual/i.test(b.textContent)).length + ((document.getElementById('ciMedTudoIgual') || {}).innerHTML || '').length,
  linhas: Array.from(document.querySelectorAll('#ciMeds .magitem[data-daficha="1"]')).map((el) => ((el.querySelector('[data-c=m]') || {}).value || '')).sort(),
  fb: window.__fb.slice(), alertas: window.__alertas.map((a) => a.t),
}));
prova('AC15', 'AC15: no check-in novo da Dolly (remédios em vigor na agenda), a lista chega e a pergunta continua sem resposta; o Salvar cobra «Falta responder: ele está em uso de alguma medicação? Toque em Sim ou em Não.»', async () => {
  const { page } = await casaC();
  await abrirCheckin(page, 'Dolly Teste');
  await esperar(600);
  const c = await lerCheckin(page);
  assert.deepStrictEqual(c.linhas, ['Colírio Optvet Teste', 'Zenrelia Teste'], 'a lista de antes chegou');
  assert.strictEqual(c.resp, '', 'sem resposta');
  const falta = await avaliar(page, () => window.__fb0().map((x) => x.t));
  assert.ok(falta.indexOf('Falta responder: ele está em uso de alguma medicação? Toque em Sim ou em Não.') >= 0, falta.join(' | '));
});
prova('AC15-po', 'AC15 (@po): no Corrigir e no Acrescentar a resposta vem da estadia, menos na estadia lançada sem check-in (aba Hóspedes, ficha copiada): o «Sim» copiado não preenche a pergunta', async () => {
  const { page } = await casaC();
  await abrirCheckin(page, 'Dolly Teste');
  await esperar(600);
  const r = await avaliar(page, () => {
    setSeg('ciMedEmUso', ''); ciRespostasDaEstadia({ origem: 'aba-hospedes', ficha_copiada_de: '2026-11-01', ficha: { medEmUso: 'Sim' } }); const a = segVal('ciMedEmUso') || '';
    setSeg('ciMedEmUso', ''); ciRespostasDaEstadia({ origem: 'pernoite-recepcao', ficha: { medEmUso: 'Sim' }, _ultimaEdicao: { via: 'mudar-comida-remedio' } }); const b = segVal('ciMedEmUso') || '';
    setSeg('ciMedEmUso', ''); ciRespostasDaEstadia({ origem: 'checkin', assinatura: 'x', ficha: { medEmUso: 'Sim' }, medicacao: [{ nome: 'Zenrelia Teste' }] }); const c = segVal('ciMedEmUso') || '';
    setSeg('ciMedEmUso', ''); ciRespostasDaEstadia({ origem: 'aba-hospedes', ficha_copiada_de: '2026-11-01', ficha: { medEmUso: 'Sim' }, _ultimaEdicao: { quem: 'X', acrescentou: ['Y'] } }); const d = segVal('ciMedEmUso') || '';
    return [a, b, c, d];
  });
  assert.deepStrictEqual(r, ['', '', 'Sim', 'Sim']);
});
prova('AC16', 'AC16: com os remédios de antes na lista, não existe o «Tudo igual — confirmar todos»; cada um tem «Confirmado» ou «Mudou»; o texto de ajuda não cita o «Tudo igual»', async () => {
  const { page } = await casaC();
  await abrirCheckin(page, 'Dolly Teste');
  await esperar(600);
  await avaliar(page, () => { setSeg('ciMedEmUso', 'Sim'); ciMedEmUsoChange(true); try { ciMedTudoIgualRender(); } catch (e) { /* a função pode nem existir */ } });
  const c = await lerCheckin(page);
  assert.strictEqual(c.tudoIgual, 0, 'sem o botão');
  assert.strictEqual(c.status, 'Medicação que já está na ficha deste FILHOt — confirme com o tutor: Confirmado ou Mudou em cada item. O check-in não fecha sem isso.');
  const porLinha = await avaliar(page, () => Array.from(document.querySelectorAll('#ciMeds .magitem[data-daficha="1"]')).map((el) => el.querySelectorAll('.ci-med-conf button').length));
  assert.deepStrictEqual(porLinha, [2, 2]);
});
prova('AC17', 'AC17: a lista de antes atrasada 1,5 s; «Não» e Salvar: a tela mostra «Carregando os remédios de antes…», o salvar só segue depois de a lista chegar e os dois remédios que vieram ficam «já não toma mais»', async () => {
  const { page } = await casaC();
  await abrirCheckin(page, 'Dolly Teste', 1500);
  await avaliar(page, () => { setSeg('ciMedEmUso', 'Não'); ciMedEmUsoChange(true); ciSalvar(); });
  await esperar(200);
  const antes = await lerCheckin(page);
  assert.deepStrictEqual(antes.fb, [], 'o salvar esperou');
  assert.strictEqual(antes.ci, 'Carregando os remédios de antes…');
  await page.clock.fastForward(1600); await esperar(800);
  const depois = await lerCheckin(page);
  assert.deepStrictEqual(depois.fb, [{ parou: ['Colírio Optvet Teste', 'Zenrelia Teste'] }]);
  assert.strictEqual(depois.resp, 'Não');
});
prova('AC17-falha', 'AC17: a leitura dos remédios de antes falha: a tela diz que não conseguiu ler e, só depois de a pessoa ler, o salvar segue com «Não»', async () => {
  const { page } = await casaC();
  await abrirCheckin(page, 'Dolly Teste', 'falha');
  await esperar(500);
  await avaliar(page, () => { setSeg('ciMedEmUso', 'Não'); ciMedEmUsoChange(true); ciSalvar(); });
  await esperar(300);
  const c = await lerCheckin(page);
  assert.deepStrictEqual([c.alertas, c.fb], [['NÃO CONSEGUI LER OS REMÉDIOS DE ANTES'], []]);
  await avaliar(page, () => { window.__alertas[0].op.aoFechar(); });
  await esperar(300);
  assert.deepStrictEqual((await lerCheckin(page)).fb, [{ parou: [] }]);
  await avaliar(page, () => { window.__banco.falhar([]); });
});
prova('AC18-checkin', 'AC18: abrir o check-in, responder e salvar (até a validação) não grava nada em auaulandia/medicacao-agenda', async () => {
  const { page } = await casaC();
  const g = await avaliar(page, () => window.__banco.log.gravacoes.filter((x) => String(x.path).indexOf('auaulandia/medicacao-agenda') === 0).length);
  assert.strictEqual(g, 0);
});

// ================================================================== volta 1 do QA (QA6128-01 a 05): a casa das provas novas
// Dora: o «Parou de tomar» no remédio da estadia passada (a limpeza certa) não o faz voltar a tocar (QA6128-01); a mudança de
// hoje gravada só com «dd/mm HH:MM» (sem ts) toca. Natal: o «dd/mm» sem ano de um FILHOt que se hospeda todo Natal
// (QA6128-02). Sol: estadia sem refKey e a planilha com o primeiro nome do tutor (QA6128-04). Ceu: a pernoite do Day Care
// lançada, ainda sem check-in, e Vivi: a estadia da aba Hóspedes sem check-in — o lançado na noite dele toca, o da vez passada
// não (QA6128-03). Repolho (a mascote), Teca (estadia sem o campo status) e Duda (duas estadias ativas) (QA6128-05).
const Q = {
  dora: { n: 'Dora Teste', tutor: 'Edu Teste', raca: 'SRD' },
  natal: { n: 'Natal Teste', tutor: 'Noel Teste', raca: 'SRD' },
  sol: { n: 'Sol Teste', tutor: 'Ana Maria Teste', raca: 'SRD' },
  ceu: { n: 'Ceu Teste', tutor: 'Ines Teste', raca: 'SRD' },
  vivi: { n: 'Vivi Teste', tutor: 'Otto Teste', raca: 'SRD' },
  repolho: { n: 'Repolho', tutor: 'Zêluz Teste', raca: 'SRD' },
  teca: { n: 'Teca Teste', tutor: 'Paz Teste', raca: 'SRD' },
  duda: { n: 'Duda Teste', tutor: 'Rita Teste', raca: 'SRD' },
};
const KQ = {}; Object.keys(Q).forEach((k) => { KQ[k] = KEY(Q[k].n, Q[k].tutor); });
function casaQ() {
  const ag = {};
  const lancou = (dia) => ({ quem: 'Recepção Teste', quando: dia.slice(8, 10) + '/' + dia.slice(5, 7) + ' 10:00', acao: 'Lançou', ts: ms(dia + 'T10:00:00') });
  ag[KQ.dora] = {
    d_ok: med('Dora Confirmado Teste', ['08:00']),
    // fmedParou (Ficha › Medicamentos): dataFim = hoje, paradoEm de hoje e a linha «Parou de tomar — …» com agoraBR (sem ts)
    d_fmed: med('Dora Parou Ficha Teste', ['06:00', '14:00', '22:00'], { continuo: false, dataFim: DIA, dataInicio: '2026-11-18',
      paradoEm: { quem: 'Gestão Teste', data: DIA, quando: '20/12 08:00', ts: ms(DIA + 'T08:00:00'), motivo: 'o tutor disse que não usa mais' },
      historico: [lancou('2026-11-18'), { quem: 'Gestão Teste', quando: '20/12 08:00', acao: 'Parou de tomar — o tutor disse que não usa mais' }] }),
    // mcrParou («Parou de tomar depois de hoje», Mudar comida e remédio): a linha com ts
    d_mcr: med('Dora Parou Mudar Teste', ['15:00'], { continuo: false, dataFim: DIA, dataInicio: '2026-11-18',
      paradoEm: { quem: 'Recepção Teste', data: DIA, quando: '20/12 08:10', ts: ms(DIA + 'T08:10:00'), motivo: 'acabou' },
      historico: [lancou('2026-11-18'), { quem: 'Recepção Teste', quando: '20/12 08:10', acao: 'Parou de tomar depois de hoje — acabou', motivo: 'acabou', ts: ms(DIA + 'T08:10:00') }] }),
    // a dose mudada HOJE pelo Plantão («Salvar agenda»: agoraBR, sem ts): toca
    d_hoje: med('Dora Mudou Hoje Teste', ['16:00'], { dataInicio: '2026-11-18', historico: [lancou('2026-11-18'), { quem: 'Plantonista Teste', quando: '20/12 08:00', acao: 'Mudou a dose' }] }),
  };
  ag[KQ.natal] = {
    n_ok: med('Natal Confirmado Teste', ['08:00']),
    // a dose mudada em 19/12/2025 (sem ts) e uma linha com ts depois dela (05/01/2026): o «19/12» é de 2025
    n_ano: med('Natal Ano Passado Teste', ['09:00'], { dataInicio: '2025-11-18', historico: [lancou('2025-11-18'), { quem: 'Plantonista Teste', quando: '19/12 08:30', acao: 'Mudou a dose' },
      { quem: 'Recepção Teste', quando: '05/01 10:00', acao: 'Mudou o horário (Mudar comida e remédio)', ts: ms('2026-01-05T10:00:00') }] }),
  };
  ag[KQ.sol] = { s1: med('Sol Remédio Teste', ['10:00']), s_old: med('Sol Antigo Teste', ['10:30']) };
  ag[KQ.ceu] = { c_old: med('Ceu Contínuo Teste', ['21:00']) };
  ag[KQ.ceu]['novo_' + ms(DIA + 'T08:00:00') + '_zz'] = med('Ceu Lançado Hoje Teste', ['22:00'], { dataInicio: DIA });
  ag[KQ.vivi] = { v_old: med('Vivi Antigo Teste', ['10:00']) };
  ag[KQ.vivi]['novo_' + ms('2026-12-19T20:00:00') + '_vv'] = med('Vivi Lançado na Noite Teste', ['09:00'], { dataInicio: '2026-12-19' });
  ag[KQ.repolho] = { r1: med('Repolho Remédio Teste', ['10:00']) };
  ag[KQ.teca] = { t_ok: med('Teca Confirmado Teste', ['08:00']), t_old: med('Teca Antigo Teste', ['09:00']) };
  ag[KQ.duda] = { du_ok: med('Duda Confirmado Teste', ['08:00']), du_old: med('Duda Antigo Teste', ['09:00']) };
  const E = {
    q_dora: est(Q.dora, { entrada: '2026-12-18', saida: '2026-12-23', medicacao: [{ nome: 'Dora Confirmado Teste', agendaId: 'd_ok' }] }),
    q_natal: est(Q.natal, { entrada: '2026-12-18', saida: '2026-12-26', medicacao: [{ nome: 'Natal Confirmado Teste', agendaId: 'n_ok' }] }),
    // sem refKey (estadia antiga, ou digitada à mão na aba Hóspedes)
    q_sol: { nome: Q.sol.n, tutor: Q.sol.tutor, status: 'ativa', origem: 'checkin', assinatura: 'x', entrada: '2026-12-18', saida: '2026-12-26', medicacao: [{ nome: 'Sol Remédio Teste', agendaId: 's1' }], _ts: ms('2026-12-18T09:00:00') },
    q_vivi: { nome: Q.vivi.n, tutor: Q.vivi.tutor, refKey: KQ.vivi, status: 'ativa', origem: 'aba-hospedes', entrada: '2026-12-19', saida: '2026-12-22', ficha: { medEmUso: 'Sim' }, ficha_copiada_de: '2026-11-01', _ts: ms('2026-12-19T08:00:00') },
    q_teca: (() => { const e = est(Q.teca, { entrada: '2026-12-19', saida: '2026-12-22', medicacao: [{ nome: 'Teca Confirmado Teste', agendaId: 't_ok' }] }); delete e.status; return e; })(),
    q_duda1: est(Q.duda, { entrada: '2026-12-18', saida: '2026-12-22', medicacao: [{ nome: 'Duda Confirmado Teste', agendaId: 'du_ok' }] }),
    q_duda2: est(Q.duda, { entrada: '2026-12-19', saida: '2026-12-21', medicacao: [{ nome: 'Duda Confirmado Teste', agendaId: 'du_ok' }], _ts: ms('2026-12-19T09:00:00') }),
  };
  const banco = {};
  Object.keys(ag).forEach((k) => { banco['auaulandia/medicacao-agenda/' + k + '/itens'] = ag[k]; banco['auaulandia/medicacao-agenda/' + k + '/_ts'] = 1; });
  banco['daycare/pernoites/' + DIA] = { [KQ.ceu]: { nome: Q.ceu.n, status: 'aguardando' } };
  const naPlanilha = ['dora', 'natal', 'vivi', 'repolho', 'teca', 'duda'].map((k) => Q[k].n + ' / ' + Q[k].tutor + ' / ' + Q[k].raca).concat(['Sol Teste / Ana / SRD']);
  return { peludinhos: Object.keys(Q).map((k) => Q[k]), estadias: E, banco, papel: 'plantonista', planilha: naPlanilha };
}
const casaQA = () => pagina('casaQ', DIA + 'T09:30:00-03:00', casaQ());
let FILAQ = null;
async function filaQ() { if (!FILAQ) { const { page } = await casaQA(); FILAQ = await montarFila(page); } return FILAQ; }
prova('AC2-parou', 'AC2 (QA6128-01): o «Parou de tomar» feito hoje num remédio da estadia passada (Ficha › Medicamentos, sem ts; Mudar comida e remédio, com ts) não o faz voltar a tocar; nem a fila, nem o vigia', async () => {
  const F = await filaQ();
  assert.deepStrictEqual(doFilhot(F, KQ.dora), ['d_hoje|16:00', 'd_ok|08:00']);
  const esp = Object.keys((F.vigia && F.vigia.esperadas) || {}).filter((k) => k.indexOf(KQ.dora) === 0).sort();
  assert.deepStrictEqual(esp, [KQ.dora + '__d_hoje_16-00', KQ.dora + '__d_ok_08-00']);
});
prova('AC3-hoje', 'AC3 (QA6128-05, QM03): a dose mudada hoje pelo Plantão, gravada só com «20/12 08:00» (sem ts), toca', async () => {
  const F = await filaQ();
  assert.ok(doFilhot(F, KQ.dora).indexOf('d_hoje|16:00') >= 0, JSON.stringify(doFilhot(F, KQ.dora)));
});
prova('AC12-ano', 'AC12 (QA6128-02): o «dd/mm» sem ano não passa da linha datada que veio depois (o FILHOt que se hospeda todo Natal); sem linha datada depois, toca (na dúvida); fora do piso, «não sei»', async () => {
  const F = await filaQ();
  assert.deepStrictEqual(doFilhot(F, KQ.natal), ['n_ok|08:00'], 'o «19/12» de 2025 não toca');
  const { page } = await casaQA();
  const r = await avaliar(page, (o) => {
    const ctx = { modo: 'lista', lista: [], entrada: '2026-12-18', hoje: '2026-12-20' };
    const L = (h) => ({ nome: 'X', historico: h });
    return {
      // a linha datada depois (05/01/2026) põe o «19/12» em 2025
      teto: medDiaMudanca(L([{ quando: '18/11 10:00', ts: o.a }, { quando: '19/12 08:30' }, { quando: '05/01 10:00', ts: o.b }]), 'a1', '2026-12-20'),
      // duas linhas sem ano em ordem: «19/12» e depois «05/01» — a de 19/12 é de 2025
      ordem: medDiaMudanca(L([{ quando: '19/12 08:30' }, { quando: '05/01 10:00' }]), 'a1', '2026-12-20'),
      // a linha «dd/mm/aaaa» depois também é teto
      comAno: medDiaMudanca(L([{ quando: '19/12 08:30' }, { quando: '05/01/2026, 10:00:00' }]), 'a1', '2026-12-20').dia,
      // sem linha datada depois: o ano mais recente (a mudança de agora, sem ts, não pode calar)
      semTeto: medValeNaEstadia(L([{ quando: '18/11 10:00' }, { quando: '19/12 08:30' }]), 'a1', ctx, null),
      // o piso: o id do Plantão de 19/12/2026 e uma linha «18/12» (sem ano) depois dele — não cabe: «não sei», toca
      piso: medDiaMudanca(L([{ quando: '18/12 10:00' }]), 'novo_' + o.c + '_ab', '2026-12-20'),
      // a linha de hoje sem ts (QM03)
      hoje: medDiaDoQuando('20/12 08:00', '2026-12-20'),
      // 29/02 sem ano: o último 29/02 que não passa de hoje
      bis: medDiaDoQuando('29/02 10:00', '2026-12-20'),
      // a parada não conta, o «Desfez o "parou"» conta
      parou: medDiaMudanca(L([{ quando: '18/11 10:00', ts: o.a2 }, { quando: '20/12 08:00', acao: 'Parou de tomar — acabou' }]), 'a1', '2026-12-20').dia,
      desfez: medDiaMudanca(L([{ quando: '18/11 10:00', ts: o.a2 }, { quando: '19/12 09:40', acao: 'Desfez o "parou" (troca de ficha da hospedagem): uso contínuo' }]), 'a1', '2026-12-20').dia,
      paradoEm: medDiaMudanca(Object.assign(L([{ quando: '18/11 10:00', ts: o.a2 }]), { paradoEm: { data: '2026-12-20', ts: o.d } }), 'a1', '2026-12-20').dia,
    };
  }, { a: ms('2025-11-18T10:00:00'), b: ms('2026-01-05T10:00:00'), c: ms('2026-12-19T09:00:00'), a2: ms('2026-11-18T10:00:00'), d: ms('2026-12-20T08:00:00') });
  assert.deepStrictEqual(r, {
    teto: { dia: '2026-01-05', naoSei: false }, ordem: { dia: '2026-01-05', naoSei: false }, comAno: '2026-01-05', semTeto: true,
    piso: { dia: '2026-12-19', naoSei: true }, hoje: '2026-12-20', bis: '2024-02-29', parou: '2026-11-18', desfez: '2026-12-19', paradoEm: '2026-11-18',
  });
});
prova('AC1-semref', 'AC1 (QA6128-04): estadia sem refKey e a planilha com o primeiro nome do tutor («Ana» × «Ana Maria Teste»): o confirmado toca; a outra «Sol Teste», de outro tutor, não conta como dela', async () => {
  const F = await filaQ();
  assert.deepStrictEqual(doFilhot(F, KQ.sol), ['s1|10:00']);
  // a régua de hospMesmoFilhot: o tutor escrito de dois jeitos é o mesmo; outro tutor (com os dois preenchidos) é outro FILHOt
  const { page } = await casaQA();
  const r = await avaliar(page, (k) => {
    const h = hospedes.filter((x) => medAgendaKey(x) === k && x.nome === 'Sol Teste')[0];
    return [h.tutor, medEstadiaEhDoFilhot({ nome: 'Sol Teste', tutor: 'Ana Maria Teste' }, h, k), medEstadiaEhDoFilhot({ nome: 'sol  teste', tutor: 'ANA' }, h, k),
      medEstadiaEhDoFilhot({ nome: 'Sol Teste', tutor: 'Bruno Teste' }, h, k), medEstadiaEhDoFilhot({ nome: 'Solange Teste', tutor: 'Ana Maria Teste' }, h, k),
      medEstadiaEhDoFilhot({ nome: 'Sol Teste', tutor: 'Ana Maria Teste', refKey: 'outra__chave' }, h, k)];
  }, KQ.sol);
  assert.deepStrictEqual(r, ['Ana', true, true, false, false, false]);
});
prova('AC4-noite', 'AC4 e AC14 (QA6128-03): sem check-in salvo — a pernoite do Day Care lançada e a estadia da aba Hóspedes —, o remédio lançado na noite dele toca; o da vez passada continua sem tocar e fica no «Aguardando check-in»', async () => {
  const F = await filaQ();
  assert.deepStrictEqual(doFilhot(F, KQ.ceu), ['novo_' + ms(DIA + 'T08:00:00') + '_zz|22:00'], 'a pernoite do Day Care');
  assert.deepStrictEqual(doFilhot(F, KQ.vivi), ['novo_' + ms('2026-12-19T20:00:00') + '_vv|09:00'], 'a estadia da aba Hóspedes');
  const { page } = await casaQA();
  await tocarHospede(page, 'Vivi Teste');
  const f = await lerFicha(page);
  assert.match(f.mag, /Aguardando check-in — da última vez tomava: Vivi Antigo Teste/);
  assert.deepStrictEqual(f.dei, ['Vivi Lançado na Noite Teste'], 'o «Dei agora» só no lançado na noite');
});
prova('AC10-duas', 'AC10 e AC5 (QA6128-05): a mascote sem estadia toca como antes; a estadia sem o campo status vale como ativa; duas estadias ativas ao mesmo tempo tocam tudo, com o aviso na ficha', async () => {
  const F = await filaQ();
  assert.deepStrictEqual([doFilhot(F, KQ.repolho), doFilhot(F, KQ.teca), doFilhot(F, KQ.duda)], [['r1|10:00'], ['t_ok|08:00'], ['du_ok|08:00', 'du_old|09:00']]);
  const { page } = await casaQA();
  await tocarHospede(page, 'Duda Teste');
  assert.match((await lerFicha(page)).mag, /Há 2 hospedagens ativas deste FILHOt ao mesmo tempo\. Resolva em Hóspedes antes \(Gestão\)\./);
});

// ================================================================== volta 2 do QA (QA6128v2-01 a 09): a casa das provas novas
// Caco: o check-out feito hoje (finalizada) e Enzo: a saída antecipada hoje (encerrada) — o lançado ou mudado ontem não toca
// (QA6128v2-01); Beto: o check-out foi ontem e ele continua na planilha de hoje — só o lançado hoje toca. Vera: o «Ciente do
// término» e o «Ainda preciso reavaliar» da vet numa receita da estadia passada (QA6128v2-03). Rex: a saída era ontem (sem
// baixa) e há uma reserva para 27/12 (QA6128v2-04); Rui: a saída era ontem e há uma estadia mais nova, com check-out feito hoje
// (QA6128v2-06). Noel: o «dd/mm» entre duas linhas datadas de anos diferentes (QA6128v2-05). Nilo: o check-in com «Não» feito
// hoje (QA6128v2-07). Olga: sem check-in, a linha do histórico sem data legível (QA6128v2-08).
const V = {
  caco: { n: 'Caco Teste', tutor: 'Ugo Teste', raca: 'SRD' },
  enzo: { n: 'Enzo Teste', tutor: 'Vado Teste', raca: 'SRD' },
  beto: { n: 'Beto Teste', tutor: 'Davi Teste', raca: 'SRD' },
  vera: { n: 'Vera Teste', tutor: 'Wal Teste', raca: 'SRD' },
  rex: { n: 'Rex Teste', tutor: 'Yan Teste', raca: 'SRD' },
  rui: { n: 'Rui Teste', tutor: 'Saulo Teste', raca: 'SRD' },
  noel: { n: 'Noel Teste', tutor: 'Nara Teste', raca: 'SRD' },
  nilo: { n: 'Nilo Teste', tutor: 'Otávio Teste', raca: 'SRD' },
  olga: { n: 'Olga Teste', tutor: 'Pia Teste', raca: 'SRD' },
  pia: { n: 'Pia Teste', tutor: 'Quézia Teste', raca: 'SRD' },
};
const KV = {}; Object.keys(V).forEach((k) => { KV[k] = KEY(V[k].n, V[k].tutor); });
function casaV() {
  const ag = {};
  const lancou = (dia) => ({ quem: 'Recepção Teste', quando: dia.slice(8, 10) + '/' + dia.slice(5, 7) + ' 10:00', acao: 'Lançou', ts: ms(dia + 'T10:00:00') });
  // Caco: o confirmado, o lançado ontem à noite pelo Plantão, o mudado ontem com ts (Mudar comida e remédio) e sem ts (agoraBR)
  ag[KV.caco] = { c_ok: med('Caco Confirmado Teste', ['10:00']),
    c_mud: med('Caco Mudou Ontem Teste', ['22:00'], { historico: [lancou('2026-11-01'), { quem: 'Recepção Teste', quando: '19/12 21:00', acao: 'Dose mudou de 1 para 2', ts: ms('2026-12-19T21:00:00') }] }),
    c_mud2: med('Caco Plantão Ontem Teste', ['23:00'], { historico: [lancou('2026-11-01'), { quem: 'Plantonista Teste', quando: '19/12 22:00', acao: 'Alterou dose' }] }) };
  ag[KV.caco]['novo_' + ms('2026-12-19T20:00:00') + '_cp'] = med('Caco Lançado Ontem Teste', ['21:00'], { dataInicio: '2026-12-19' });
  ag[KV.enzo] = {}; ag[KV.enzo]['novo_' + ms('2026-12-19T20:00:00') + '_en'] = med('Enzo Lançado Ontem Teste', ['21:00'], { dataInicio: '2026-12-19' });
  ag[KV.beto] = {};
  ag[KV.beto]['novo_' + ms('2026-12-19T08:00:00') + '_b1'] = med('Beto Lançado na Saída Teste', ['21:00'], { dataInicio: '2026-12-19' });
  ag[KV.beto]['novo_' + ms(DIA + 'T08:00:00') + '_b2'] = med('Beto Lançado Hoje Teste', ['21:30'], { dataInicio: DIA });
  // Vera: duas receitas da vet de uma estadia passada que terminam hoje; numa, o «Ciente do término» hoje (agoraBR, sem ts);
  // na outra, o «Ciente» ontem e o «Ainda preciso reavaliar» hoje (com ts)
  ag[KV.vera] = { v_ok: med('Vera Confirmado Teste', ['08:00']) };
  ag[KV.vera]['vet_' + ms('2026-11-10T09:00:00') + '_vt'] = med('Vera Receita Antiga Teste', ['14:00', '22:00'], { origem: 'vet', continuo: false, dataInicio: '2026-11-10', dataFim: DIA, fimCiente: true,
    historico: [{ quem: 'Vet Teste', quando: '10/11 09:00', acao: 'Prescreveu', ts: ms('2026-11-10T09:00:00') }, { quem: 'Vet Teste', quando: '20/12 08:00', acao: 'Ciente do término', motivo: 'Última dose em 20/12/2026' }] });
  ag[KV.vera]['vet_' + ms('2026-11-05T09:00:00') + '_vr'] = med('Vera Reavaliar Teste', ['15:00'], { origem: 'vet', continuo: false, dataInicio: '2026-11-05', dataFim: DIA,
    historico: [{ quem: 'Vet Teste', quando: '05/11 09:00', acao: 'Prescreveu', ts: ms('2026-11-05T09:00:00') }, { quem: 'Vet Teste', quando: '19/12 10:00', acao: 'Ciente do término', motivo: 'Última dose em 20/12/2026' },
      { quem: 'Vet Teste', quando: '20/12 08:30', acao: 'Ainda preciso reavaliar — o «Ciente do término» foi desfeito', motivo: 'rever', ts: ms(DIA + 'T08:30:00') }] });
  ag[KV.rex] = { r_ok: med('Rex Confirmado Teste', ['10:00']), r_old: med('Rex Antigo Teste', ['11:00']) };
  ag[KV.rui] = { u_a: med('Rui Estadia Vencida Teste', ['10:00']), u_b: med('Rui Pernoite Teste', ['11:00']) };
  // Noel: «19/12» (sem ano) entre o Lançou de 2025 e uma linha com ts de 05/01/2026, e depois a parada de hoje (com ts): o
  // teto do «19/12» é a linha datada mais PERTO depois dele (05/01/2026), não a mais longe (hoje) — o «19/12» é de 2025
  ag[KV.noel] = { n_ok: med('Noel Confirmado Teste', ['08:00']),
    n_teto: med('Noel Ano Passado Teste', ['09:30'], { continuo: false, dataInicio: '2025-11-18', dataFim: DIA, paradoEm: { quem: 'Recepção Teste', data: DIA, ts: ms(DIA + 'T08:10:00'), motivo: 'acabou' },
      historico: [lancou('2025-11-18'), { quem: 'Plantonista Teste', quando: '19/12 08:30', acao: 'Mudou a dose' },
        { quem: 'Recepção Teste', quando: '05/01 10:00', acao: 'Horário mudou de 09:00 para 09:30', ts: ms('2026-01-05T10:00:00') },
        { quem: 'Recepção Teste', quando: '20/12 08:10', acao: 'Parou de tomar depois de hoje — acabou', ts: ms(DIA + 'T08:10:00') }] }) };
  ag[KV.nilo] = {};
  ag[KV.nilo]['novo_' + ms('2026-12-19T20:00:00') + '_na'] = med('Nilo Lançado Ontem Teste', ['10:00'], { dataInicio: '2026-12-19' });
  ag[KV.nilo]['novo_' + ms(DIA + 'T09:00:00') + '_nb'] = med('Nilo Lançado Hoje Teste', ['11:00'], { dataInicio: DIA });
  ag[KV.olga] = { o1: med('Olga Sem Data Teste', ['10:00'], { historico: [{ quem: 'X', acao: 'Mudou a dose' }] }), o2: med('Olga Data Ilegível Teste', ['11:00'], { historico: [{ quem: 'X', quando: 'ontem à tarde', acao: 'Mudou' }] }) };
  // Pia: a estadia começou em 17/12 e ainda não passou pelo check-in: o mudado desde a entrada (18/12) toca; o de antes, não
  ag[KV.pia] = { p_dentro: med('Pia Mudou na Estadia Teste', ['10:00'], { historico: [lancou('2026-11-01'), { quem: 'Recepção Teste', quando: '18/12 09:00', acao: 'Horário mudou de 09:00 para 10:00', ts: ms('2026-12-18T09:00:00') }] }),
    p_antes: med('Pia Mudou Antes Teste', ['11:00'], { historico: [lancou('2026-11-01'), { quem: 'Recepção Teste', quando: '16/12 09:00', acao: 'Dose mudou de 1 para 2', ts: ms('2026-12-16T09:00:00') }] }) };
  const E = {
    v_pia: { nome: V.pia.n, tutor: V.pia.tutor, refKey: KV.pia, status: 'ativa', origem: 'aba-hospedes', entrada: '2026-12-17', saida: '2026-12-22', _ts: ms('2026-12-16T08:00:00') },
    v_caco: est(V.caco, { entrada: '2026-12-18', saida: DIA, status: 'finalizada', checkout: { ts: ms(DIA + 'T08:00:00'), quem: 'Recepção Teste' }, medicacao: [{ nome: 'Caco Confirmado Teste', agendaId: 'c_ok' }] }),
    // a saída antecipada grava status, saida, saida_real e encerradaEm (hospSaidaAntecipada)
    v_enzo: est(V.enzo, { entrada: '2026-12-18', status: 'encerrada', saida: DIA, saida_real: DIA, encerradaEm: DIA, saida_antecipada: { em: DIA, noites: 3, por: 'Gestão Teste' } }),
    v_beto: est(V.beto, { entrada: '2026-12-16', saida: '2026-12-19', status: 'finalizada', checkout: { ts: ms('2026-12-19T11:00:00'), quem: 'Recepção Teste' } }),
    v_vera: est(V.vera, { entrada: '2026-12-18', saida: '2026-12-23', medicacao: [{ nome: 'Vera Confirmado Teste', agendaId: 'v_ok' }] }),
    v_rex: est(V.rex, { entrada: '2026-12-15', saida: '2026-12-19', medicacao: [{ nome: 'Rex Confirmado Teste', agendaId: 'r_ok' }] }),
    v_rex_reserva: { nome: V.rex.n, tutor: V.rex.tutor, refKey: KV.rex, status: 'ativa', origem: 'aba-hospedes', entrada: '2026-12-27', saida: '2026-12-29', _ts: ms('2026-12-10T08:00:00') },
    v_rui: est(V.rui, { entrada: '2026-12-15', saida: '2026-12-19', medicacao: [{ nome: 'Rui Estadia Vencida Teste', agendaId: 'u_a' }] }),
    v_rui2: est(V.rui, { entrada: '2026-12-19', saida: DIA, status: 'finalizada', origem: 'pernoite-checkin', checkout: { ts: ms(DIA + 'T08:30:00'), quem: 'Recepção Teste' }, medicacao: [{ nome: 'Rui Pernoite Teste', agendaId: 'u_b' }], _ts: ms('2026-12-19T19:00:00') }),
    v_noel: est(V.noel, { entrada: '2026-12-18', saida: '2026-12-26', medicacao: [{ nome: 'Noel Confirmado Teste', agendaId: 'n_ok' }] }),
    v_nilo: est(V.nilo, { entrada: DIA, saida: '2026-12-23', ficha: { medEmUso: 'Não' }, _ts: ms(DIA + 'T08:30:00') }),
    v_olga: { nome: V.olga.n, tutor: V.olga.tutor, refKey: KV.olga, status: 'ativa', origem: 'aba-hospedes', entrada: '2026-12-19', saida: '2026-12-22', ficha: { medEmUso: 'Sim' }, ficha_copiada_de: '2026-11-01', _ts: ms('2026-12-19T08:00:00') },
  };
  const banco = {};
  Object.keys(ag).forEach((k) => { banco['auaulandia/medicacao-agenda/' + k + '/itens'] = ag[k]; banco['auaulandia/medicacao-agenda/' + k + '/_ts'] = 1; });
  return { peludinhos: Object.keys(V).map((k) => V[k]), estadias: E, banco, papel: 'plantonista', planilha: Object.keys(V).map((k) => V[k].n + ' / ' + V[k].tutor + ' / ' + V[k].raca) };
}
const casaVA = () => pagina('casaV', DIA + 'T09:30:00-03:00', casaV());
let FILAV = null;
async function filaV() { if (!FILAV) { const { page } = await casaVA(); FILAV = await montarFila(page); } return FILAV; }
prova('AC9-saiu', 'AC9 e a 89 (QA6128v2-01): depois do check-out (finalizada hoje) ou da saída antecipada (encerrada hoje), nada toca daquele FILHOt — nem o lançado ou mudado ontem; o check-out foi ontem e ele ainda está na planilha: só o lançado hoje toca; a ficha diz «Check-out feito: nenhum remédio toca»', async () => {
  const F = await filaV();
  assert.deepStrictEqual([doFilhot(F, KV.caco), doFilhot(F, KV.enzo)], [[], []], 'check-out e saída antecipada');
  assert.deepStrictEqual(doFilhot(F, KV.beto), ['novo_' + ms(DIA + 'T08:00:00') + '_b2|21:30'], 'o check-out de ontem');
  const esp = Object.keys((F.vigia && F.vigia.esperadas) || {}).filter((k) => k.indexOf(KV.caco) === 0 || k.indexOf(KV.enzo) === 0);
  assert.deepStrictEqual(esp, [], 'nada no vigia');
  const { page } = await casaVA();
  await tocarHospede(page, 'Caco Teste');
  const f = await lerFicha(page);
  assert.match(f.mag, /Check-out feito: nenhum remédio toca\. Tomava: /);
  assert.ok(/Caco Confirmado Teste/.test(f.mag) && /Caco Lançado Ontem Teste/.test(f.mag), f.mag);
  assert.deepStrictEqual([f.dei, f.resumo.itens], [[], 0], 'sem «Dei agora» e fora da contagem');
  assert.match(f.rel, /Caco Confirmado Teste[\s\S]*check-out feito/);
  assert.ok(!/Aguardando check-in/.test(f.mag), 'não é «Aguardando check-in»');
});
prova('AC11-reserva', 'AC11 (QA6128v2-04 e 06): a saída era ontem (sem baixa) e há uma reserva para 27/12: o confirmado continua tocando; a saída era ontem e há uma estadia mais nova, com check-out feito hoje: nada toca', async () => {
  const F = await filaV();
  assert.deepStrictEqual(doFilhot(F, KV.rex), ['r_ok|10:00'], 'a reserva futura não é «estadia mais nova»');
  assert.deepStrictEqual(doFilhot(F, KV.rui), [], 'a estadia mais nova é a que vale: ele saiu hoje');
});
prova('AC2-ciente', 'AC2 (QA6128v2-03): o «Ciente do término» da vet hoje e o «Ainda preciso reavaliar» que o desfaz não fazem a receita da estadia passada voltar a tocar', async () => {
  const F = await filaV();
  assert.deepStrictEqual(doFilhot(F, KV.vera), ['v_ok|08:00']);
  const { page } = await casaVA();
  const r = await avaliar(page, () => ['Ciente do término', 'Ainda preciso reavaliar — o «Ciente do término» foi desfeito', 'Parou de tomar — acabou', 'Alterou estoque', 'Alterou estoque (ficha)',
    'Alterou estoque (check-in)', 'Alterou dose, estoque', 'Alterou dose', 'Reativou', 'Prescreveu', 'Lançou', 'Desfez o "parou" (troca de ficha da hospedagem): uso contínuo', '', null].map((a) => medLinhaNaoMuda(a)));
  assert.deepStrictEqual(r, [true, true, true, true, true, true, false, false, false, false, false, false, false, false]);
  // a linha que não muda o remédio, mesmo com a data que não se lê, não faz «não sei» (não faz tocar)
  const n = await avaliar(page, (t) => medDiaMudanca({ nome: 'X', historico: [{ quando: '10/11 09:00', acao: 'Prescreveu', ts: t }, { quando: 'hoje cedo', acao: 'Ciente do término' }, { quando: '01/01 08:00', acao: 'Alterou estoque' }] }, 'vet_' + t + '_x', '2026-12-20'), ms('2026-11-10T09:00:00'));
  assert.deepStrictEqual(n, { dia: '2026-11-10', naoSei: false });
});
prova('AC12-teto', 'AC12 (QA6128v2-05): o «dd/mm» sem ano entre duas linhas datadas de anos diferentes fica no ano da linha mais PERTO depois dele (não a mais longe)', async () => {
  const F = await filaV();
  assert.deepStrictEqual(doFilhot(F, KV.noel), ['n_ok|08:00'], 'o «19/12» de 2025 não toca');
  const { page } = await casaVA();
  const r = await avaliar(page, (k) => medDiaMudanca(MED_AGENDA_GERAL[k].itens.n_teto, 'n_teto', '2026-12-20'), KV.noel);
  assert.deepStrictEqual(r, { dia: '2026-01-05', naoSei: false });
});
prova('AC5-nao', 'AC5 (a) (QA6128v2-07): o check-in com «Não» feito hoje: o remédio lançado ontem (antes do check-in) não toca; o lançado hoje toca', async () => {
  const F = await filaV();
  assert.deepStrictEqual(doFilhot(F, KV.nilo), ['novo_' + ms(DIA + 'T09:00:00') + '_nb|11:00']);
});
prova('AC4-semdata', 'AC4 (QA6128v2-08): sem check-in salvo, a linha do histórico sem data (ou com data que não se lê) não faz o remédio tocar — sem check-in, só o lançado com a data lida toca', async () => {
  const F = await filaV();
  assert.deepStrictEqual(doFilhot(F, KV.olga), []);
  // a estadia sem check-in desde 17/12: o «desde» é o dia da entrada, não ontem
  assert.deepStrictEqual(doFilhot(F, KV.pia), ['p_dentro|10:00']);
});

// QA6128v2-02 e QA6128v3-01: o «Salvar agenda» do Plantão e o «Salvar medicamentos» da Ficha, de ponta a ponta, no banco de
// mentira. Até a volta 3, os dois gravavam «Alterou estoque» em todo item (medDiffAcao comparava o estoque pelo texto, e o banco
// devolve as chaves em outra ordem). Desde a volta 4, os dois lados passam pela medNormParaDiff: o remédio que não mudou não
// ganha linha nenhuma no histórico, e o remédio da estadia passada continua fora da fila.
const casaS = () => pagina('casaS', DIA + 'T09:30:00-03:00', casa());
const histDe = (page, k) => avaliar(page, (kk) => { const it = window.__banco.ler('auaulandia/medicacao-agenda/' + kk + '/itens') || {}; const o = {}; Object.keys(it).sort().forEach((id) => { o[id] = (it[id].historico || []).map((h) => h.acao); }); return o; }, k);
prova('AC3-salvar', 'AC3 (QA6128v2-02, QA6128v3-01): o «Salvar agenda» do Plantão sem mudar nada não grava linha nenhuma no histórico (nem «Alterou estoque»), e o Colírio da estadia passada continua fora da fila', async () => {
  const { page } = await casaS();
  await tocarHospede(page, 'Dolly Teste');
  assert.deepStrictEqual(doFilhot(await montarFila(page), K.dolly), ['zen1|08:00'], 'antes');
  const e1 = await avaliar(page, async () => {
    aplicarLogin({ monId: 'teste-gestao', pessoa: 'Gestão Teste', nome: 'Gestão', role: 'gestao' });
    try { renderMedAgenda(); const p = salvarMedAgenda(); if (p && p.then) await p; } catch (e) { return 'ERRO ' + e.message; }
    await new Promise((ok) => setTimeout(ok, 1500));
    return '';
  });
  assert.strictEqual(e1, '');
  await page.clock.fastForward(4000); await esperar(300);
  const h1 = await histDe(page, K.dolly);
  const g1 = await avaliar(page, () => window.__banco.log.gravacoes.filter((g) => /medicacao-agenda\/dolly teste__ana teste\/itens\/(col1|zen1)$/.test(String(g.path))).length);
  assert.ok(g1 >= 2, 'o «Salvar agenda» passou e gravou os itens: ' + g1);
  assert.deepStrictEqual(h1, { col1: ['Lançou'], zen1: [] }, 'sem mudança, sem linha nova: ' + JSON.stringify(h1));
  assert.deepStrictEqual(doFilhot(await montarFila(page), K.dolly), ['zen1|08:00'], 'depois do «Salvar agenda»');
});
// a Ficha › Medicamentos: o Colírio com estoque gravado na ordem do banco (as chaves em ordem alfabética); a dose do Zenrelia
// muda (1 → 2) e o Colírio fica como está
function casaFicha() {
  const S = casa(); S.papel = 'gestao';
  S.banco['auaulandia/medicacao-agenda/' + K.dolly + '/itens'].col1.estoque = { inicial: 30, modo: 'contavel', restante: 20 };
  return S;
}
prova('AC3-ficha', 'AC3 (QA6128v2-02, QA6128v3-01): o «Salvar medicamentos» da Ficha › Medicamentos mudando só a dose do Zenrelia grava «Alterou dose (ficha)» nele e nada no Colírio (o estoque na ordem do banco), e o Colírio da estadia passada continua fora da fila', async () => {
  const { page } = await pagina('casaFicha', DIA + 'T09:30:00-03:00', casaFicha());
  assert.deepStrictEqual(doFilhot(await montarFila(page), K.dolly), ['zen1|08:00'], 'antes');
  const e2 = await avaliar(page, async () => {
    try {
      pelAtual = PELUDINHOS.filter((p) => p.n === 'Dolly Teste')[0];
      ['fmedItens', 'fmed-status'].forEach((id) => { if (!document.getElementById(id)) { const d = document.createElement('div'); d.id = id; document.body.appendChild(d); } });
      zPergunta = function () { return Promise.resolve(true); };
      FMED_KEY = ''; fmedRender();
      await new Promise((ok) => setTimeout(ok, 800));
      const q = document.querySelector('#fmedItens .magitem[data-id="zen1"] [data-c=q]'); if (!q) return 'sem a linha do Zenrelia';
      q.value = '2';
      await fmedSalvar();
      await new Promise((ok) => setTimeout(ok, 1500));
      return (document.getElementById('fmed-status') || {}).textContent || '';
    } catch (e) { return 'ERRO ' + e.message; }
  });
  assert.ok(!/ERRO|sem a linha|✋|Nada mudou|Não consegui/.test(e2), 'o «Salvar medicamentos»: ' + e2);
  await page.clock.fastForward(4000); await esperar(300);
  const h2 = await histDe(page, K.dolly);
  assert.deepStrictEqual(h2, { col1: ['Lançou'], zen1: ['Alterou dose (ficha)'] }, 'o «Salvar medicamentos» gravou: ' + JSON.stringify(h2));
  assert.deepStrictEqual(doFilhot(await montarFila(page), K.dolly), ['zen1|08:00'], 'depois do «Salvar medicamentos»');
});

// QA6128v2-09: o aparelho em UTC (a página, não só o Node). Às 00h30 de 20/12 em UTC (21h30 de 19/12 em São Paulo), o dia do
// aparelho é 20/12: o remédio lançado às 00h10 (UTC) é do dia da entrada e toca; o das 23h50 de 19/12 (UTC), não.
function casaTZ() {
  const p = { n: 'Fuso Teste', tutor: 'Tais Teste', raca: 'SRD' }, k = KEY(p.n, p.tutor);
  const it = { f_ok: med('Fuso Confirmado Teste', ['08:00']) };
  it['novo_' + Date.UTC(2026, 11, 20, 0, 10) + '_f1'] = med('Fuso Depois da Meia-Noite Teste', ['09:00'], { dataInicio: '2026-12-20' });
  it['novo_' + Date.UTC(2026, 11, 19, 23, 50) + '_f2'] = med('Fuso Antes da Meia-Noite Teste', ['09:10'], { dataInicio: '2026-12-19' });
  const banco = {}; banco['auaulandia/medicacao-agenda/' + k + '/itens'] = it; banco['auaulandia/medicacao-agenda/' + k + '/_ts'] = 1;
  return { peludinhos: [p], estadias: { e1: est(p, { entrada: '2026-12-20', saida: '2026-12-23', medicacao: [{ nome: 'Fuso Confirmado Teste', agendaId: 'f_ok' }] }) }, banco, papel: 'plantonista', planilha: [p.n + ' / ' + p.tutor + ' / SRD'] };
}
prova('AC12-tz', 'AC12 (QA6128v2-09): o aparelho em UTC — o dia é o do aparelho (zHojeISO): o lançado às 00h10 (UTC) do dia da entrada toca; o das 23h50 da véspera (UTC), não', async () => {
  const { page } = await pagina('fusoUTC', '2026-12-20T00:30:00Z', casaTZ(), 'UTC');
  const r = await avaliar(page, (t) => [zHojeISO(), dataKeyAtual(), medDiaLocalDe(t[0]), medDiaLocalDe(t[1]), new Date().getTimezoneOffset()], [Date.UTC(2026, 11, 20, 0, 10), Date.UTC(2026, 11, 19, 23, 50)]);
  assert.deepStrictEqual(r, ['2026-12-20', '2026-12-20', '2026-12-20', '2026-12-19', 0]);
  const F = await montarFila(page);
  assert.deepStrictEqual(F.fila, ['fuso teste__tais teste|f_ok|08:00', 'fuso teste__tais teste|novo_' + Date.UTC(2026, 11, 20, 0, 10) + '_f1|09:00']);
});

// ================================================================== volta 4 (QA6128v3-01 a 06): a casa das provas novas
// Vêm da volta 3 do QA (Z-*), mais as que matam os mutantes X07, X11, X12, X14 e X15 que sobreviviam à suíte.
const Z = {
  zara: { n: 'Zara Teste', tutor: 'Olga Teste', raca: 'SRD' },     // a saída era ontem e o check-out foi feito hoje
  zico: { n: 'Zico Teste', tutor: 'Paula Teste', raca: 'SRD' },    // a saída era anteontem e o check-out foi feito hoje
  alba: { n: 'Alba Teste', tutor: 'Rita Teste', raca: 'SRD' },     // aba Hóspedes → Acrescentar → Mudar comida e remédio (o dado de antes desta versão)
  alma: { n: 'Alma Teste', tutor: 'Sara Teste', raca: 'SRD' },     // aba Hóspedes → Acrescentar (controle)
  bia: { n: 'Bia Teste', tutor: 'Tina Teste', raca: 'SRD' },       // check-out de manhã e check-in novo no mesmo dia
  vito: { n: 'Vito Teste', tutor: 'Úrsula Teste', raca: 'SRD' },   // a receita da vet suspensa e reativada hoje
  saul: { n: 'Saul Teste', tutor: 'Gina Teste', raca: 'SRD' },     // último dia (saída hoje), antes do check-out
  ilda: { n: 'Ilda Teste', tutor: 'Hugo Z Teste', raca: 'SRD' },   // entregue sem o tutor (sem assinatura), aba Hóspedes
  ugo: { n: 'Ugo Teste', tutor: 'Vera Teste', raca: 'SRD' },       // aba Hóspedes refeita pelo formulário: só o assinado_por (X12)
  caio: { n: 'Caio Teste', tutor: 'Xênia Teste', raca: 'SRD' },    // check-out hoje e uma reserva cancelada mais nova (X07)
  ana2: { n: 'Anita Teste', tutor: 'Yara Teste', raca: 'SRD' },    // baixa lançada hoje com a data de ontem (encerrada)
};
const KZ = {}; Object.keys(Z).forEach((k) => { KZ[k] = KEY(Z[k].n, Z[k].tutor); });
function casaZ() {
  const ag = {};
  const lancou = (dia) => ({ quem: 'Recepção Teste', quando: dia.slice(8, 10) + '/' + dia.slice(5, 7) + ' 10:00', acao: 'Lançou', ts: ms(dia + 'T10:00:00') });
  ag[KZ.zara] = { z_ok: med('Zara Confirmado Teste', ['21:00']),
    z_mud: med('Zara Mudou Hoje Teste', ['22:00'], { historico: [lancou('2026-11-01'), { quem: 'Recepção Teste', quando: '20/12 08:30', acao: 'Dose mudou de 1 para 2', ts: ms(DIA + 'T08:30:00') }] }) };
  ag[KZ.zara]['novo_' + ms(DIA + 'T08:00:00') + '_za'] = med('Zara Lançado Hoje Teste', ['20:00'], { dataInicio: DIA });
  ag[KZ.zico] = {}; ag[KZ.zico]['novo_' + ms('2026-12-19T20:00:00') + '_zi'] = med('Zico Lançado Ontem Teste', ['20:00'], { dataInicio: '2026-12-19' });
  ag[KZ.alba] = { a_ok: med('Alba Confirmado Teste', ['21:00'], { historico: [lancou('2026-10-01')] }) };
  ag[KZ.alma] = { m_ok: med('Alma Confirmado Teste', ['21:00'], { historico: [lancou('2026-10-01')] }) };
  ag[KZ.bia] = { b_ok: med('Bia Confirmado Teste', ['21:00']), b_old: med('Bia Da Estadia Que Acabou Teste', ['22:00']) };
  ag[KZ.vito] = { v_ok: med('Vito Confirmado Teste', ['08:00']) };
  ag[KZ.vito]['vet_' + ms('2026-11-10T09:00:00') + '_vr'] = med('Vito Reativado Teste', ['14:00'], { origem: 'vet', dataInicio: '2026-11-10',
    historico: [{ quem: 'Vet Teste', quando: '10/11 09:00', acao: 'Prescreveu' }, { quem: 'Vet Teste', quando: '20/11 09:00', acao: 'Suspendeu', motivo: 'x' }, { quem: 'Vet Teste', quando: '20/12 08:00', acao: 'Reativou', motivo: 'voltou' }] });
  ag[KZ.saul] = { s_ok: med('Saul Confirmado Teste', ['21:00']), s_old: med('Saul Antigo Teste', ['22:00']) };
  ag[KZ.ilda] = { i_ok: med('Ilda Confirmado Teste', ['21:00'], { historico: [lancou('2026-10-01')] }) };
  ag[KZ.ugo] = { u_ok: med('Ugo Confirmado Teste', ['21:00'], { historico: [lancou('2026-10-01')] }) };
  ag[KZ.caio] = {}; ag[KZ.caio]['novo_' + ms('2026-12-19T20:00:00') + '_ca'] = med('Caio Lançado Ontem Teste', ['20:00'], { dataInicio: '2026-12-19' });
  ag[KZ.ana2] = {}; ag[KZ.ana2]['novo_' + ms('2026-12-19T20:00:00') + '_an'] = med('Anita Lançado Ontem Teste', ['20:00'], { dataInicio: '2026-12-19' });
  ag[KZ.ana2]['novo_' + ms(DIA + 'T08:30:00') + '_ah'] = med('Anita Lançado Hoje Teste', ['20:30'], { dataInicio: DIA });   // depois da baixa (08h00): com o fim em ontem, tocaria
  const abaH = (p, k, o) => Object.assign({ nome: p.n, tutor: p.tutor, refKey: k, status: 'ativa', origem: 'aba-hospedes', ficha_copiada_de: '2026-11-01', entrada: '2026-12-18', saida: '2026-12-23', ficha: { medEmUso: 'Sim' }, _ts: ms('2026-12-18T10:00:00') }, o);
  const E = {
    z_zara: est(Z.zara, { entrada: '2026-12-15', saida: '2026-12-19', status: 'finalizada', checkout: { ts: ms(DIA + 'T09:00:00'), quem: 'Recepção Teste' }, medicacao: [{ nome: 'Zara Confirmado Teste', agendaId: 'z_ok' }] }),
    z_zico: est(Z.zico, { entrada: '2026-12-12', saida: '2026-12-18', status: 'finalizada', checkout: { ts: ms(DIA + 'T09:10:00'), quem: 'Recepção Teste' } }),
    // o Acrescentar de antes desta versão gravava `_ultimaEdicao:{quem,ts,acrescentou}`, a lista e o gate_conferido; depois, o
    // «Mudar comida e remédio» REGRAVA `_ultimaEdicao` com via:'mudar-comida-remedio'. Sem o carimbo `checkinFeito` (de antes)
    z_alba: abaH(Z.alba, KZ.alba, { medicacao: [{ nome: 'Alba Confirmado Teste', agendaId: 'a_ok' }], gate_conferido: true,
      conferencia: { concluida: false, reaberta_em: ms('2026-12-18T10:00:00'), recebido_por: 'Recepção Teste' },
      alteracoes: { a1: { quando: ms('2026-12-19T10:00:00'), quem: 'Gestão Teste', frases: ['Café: mudou'] } },
      _ultimaEdicao: { quem: 'Gestão Teste', ts: ms('2026-12-19T10:00:00'), via: 'mudar-comida-remedio', aid: 'a1', mudou: ['Café: mudou'] }, _ts: ms('2026-12-19T10:00:00') }),
    z_alma: abaH(Z.alma, KZ.alma, { medicacao: [{ nome: 'Alma Confirmado Teste', agendaId: 'm_ok' }], gate_conferido: true,
      _ultimaEdicao: { quem: 'Recepção Teste', ts: ms('2026-12-18T10:00:00'), acrescentou: ['Medicação: Alma Confirmado Teste'] } }),
    z_bia_velha: est(Z.bia, { entrada: '2026-12-10', saida: DIA, status: 'finalizada', checkout: { ts: ms(DIA + 'T08:00:00'), quem: 'Recepção Teste' }, medicacao: [{ nome: 'Bia Da Estadia Que Acabou Teste', agendaId: 'b_old' }], _ts: ms('2026-12-10T09:00:00') }),
    z_bia_nova: est(Z.bia, { entrada: DIA, saida: '2026-12-25', medicacao: [{ nome: 'Bia Confirmado Teste', agendaId: 'b_ok' }], _ts: ms(DIA + 'T09:00:00') }),
    z_vito: est(Z.vito, { entrada: '2026-12-18', saida: '2026-12-23', medicacao: [{ nome: 'Vito Confirmado Teste', agendaId: 'v_ok' }] }),
    z_saul: est(Z.saul, { entrada: '2026-12-17', saida: DIA, medicacao: [{ nome: 'Saul Confirmado Teste', agendaId: 's_ok' }] }),
    // o Corrigir com «Substituir» de antes desta versão, entregue sem o tutor: entregaSemTutor:true e assinatura null (sem o
    // gate_conferido e sem o checkinFeito: só o entregaSemTutor diz que passou pelo formulário — mata o X11)
    z_ilda: abaH(Z.ilda, KZ.ilda, { ficha_copiada_de: null, medicacao: [{ nome: 'Ilda Confirmado Teste', agendaId: 'i_ok' }], entregaSemTutor: true, assinatura: null, quemDeixou: 'Motorista Teste' }),
    // idem com o tutor, mas sem a imagem da assinatura: só o assinado_por (mata o X12)
    z_ugo: abaH(Z.ugo, KZ.ugo, { ficha_copiada_de: null, medicacao: [{ nome: 'Ugo Confirmado Teste', agendaId: 'u_ok' }], assinado_por: 'Vera Teste', assinatura: null }),
    // Caio: o check-out foi hoje; a reserva cancelada (entrada ontem) é mais nova que a estadia — não é a «última estadia» (X07)
    z_caio: est(Z.caio, { entrada: '2026-12-15', saida: DIA, status: 'finalizada', checkout: { ts: ms(DIA + 'T08:40:00'), quem: 'Recepção Teste' } }),
    z_caio_canc: est(Z.caio, { entrada: '2026-12-19', saida: '2026-12-22', status: 'cancelada', _ts: ms('2026-12-19T07:00:00') }),
    // Anita: a baixa lançada hoje às 08h com a data de ontem (status encerrada, encerradaEm ontem, encerradaTs hoje)
    z_ana2: est(Z.ana2, { entrada: '2026-12-14', saida: '2026-12-19', status: 'encerrada', encerradaEm: '2026-12-19', encerradaPor: 'Gestão Teste', encerradaTs: ms(DIA + 'T08:00:00') }),
  };
  const banco = {};
  Object.keys(ag).forEach((k) => { banco['auaulandia/medicacao-agenda/' + k + '/itens'] = ag[k]; banco['auaulandia/medicacao-agenda/' + k + '/_ts'] = 1; });
  return { peludinhos: Object.keys(Z).map((k) => Z[k]), estadias: E, banco, papel: 'plantonista', planilha: Object.keys(Z).map((k) => Z[k].n + ' / ' + Z[k].tutor + ' / ' + Z[k].raca) };
}
const casaZA = () => pagina('casaZ', DIA + 'T09:30:00-03:00', casaZ());
let FILAZ = null;
async function filaZ() { if (!FILAZ) { const { page } = await casaZA(); FILAZ = await montarFila(page); } return FILAZ; }
prova('Z-checkout-tarde', 'QA6128v3-03: a saída era ontem (sem baixa) e o check-out foi feito HOJE: nada toca — nem o lançado hoje pelo Plantão, nem o mudado hoje', async () => {
  assert.deepStrictEqual(doFilhot(await filaZ(), KZ.zara), [], 'Zara (check-out hoje, saída ontem)');
});
prova('Z-checkout-tarde2', 'QA6128v3-03: a saída era anteontem e o check-out foi feito HOJE: nada toca — nem o lançado ontem; a baixa lançada hoje com a data de ontem, idem', async () => {
  const F = await filaZ();
  assert.deepStrictEqual(doFilhot(F, KZ.zico), [], 'Zico (check-out hoje, saída anteontem)');
  assert.deepStrictEqual(doFilhot(F, KZ.ana2), [], 'Anita (baixa lançada hoje, com a data de ontem): nem o lançado hoje');
});
prova('Z-cancelada', 'QA6128v3-04 (X07): o check-out foi hoje e há uma reserva cancelada mais nova (entrada ontem): nada toca — a cancelada não é a última estadia', async () => {
  assert.deepStrictEqual(doFilhot(await filaZ(), KZ.caio), []);
});
prova('Z-acrescentar-mcr', 'QA6128v3-02: estadia da aba Hóspedes que passou pelo Acrescentar (de antes desta versão) e, depois, pelo «Mudar comida e remédio»: o remédio confirmado no Acrescentar continua tocando', async () => {
  const F = await filaZ();
  assert.deepStrictEqual(doFilhot(F, KZ.alma), ['m_ok|21:00'], 'controle: só o Acrescentar');
  assert.deepStrictEqual(doFilhot(F, KZ.alba), ['a_ok|21:00'], 'Alba: Acrescentar e depois Mudar comida e remédio');
});
prova('Z-volta-mesmo-dia', 'QA3: check-out de manhã e check-in novo no mesmo dia: toca só a lista do check-in novo', async () => {
  assert.deepStrictEqual(doFilhot(await filaZ(), KZ.bia), ['b_ok|21:00']);
});
prova('Z-vet-reativou', 'QA3: a receita da vet antiga, suspensa e reativada hoje (Cuidado Vet), toca (AC3 d)', async () => {
  assert.deepStrictEqual(doFilhot(await filaZ(), KZ.vito), ['v_ok|08:00', 'vet_' + ms('2026-11-10T09:00:00') + '_vr|14:00']);
});
prova('Z-ultimo-dia', 'QA6128v3-04 (X14): no último dia (saída hoje), antes do check-out, o confirmado toca e o antigo não', async () => {
  assert.deepStrictEqual(doFilhot(await filaZ(), KZ.saul), ['s_ok|21:00']);
});
prova('Z-sem-tutor', 'QA6128v3-04 (X11, X12): estadia da aba Hóspedes refeita pelo formulário — sem o tutor (entregaSemTutor, sem assinatura) ou só com o nome de quem assinou: o confirmado toca', async () => {
  const F = await filaZ();
  assert.deepStrictEqual(doFilhot(F, KZ.ilda), ['i_ok|21:00'], 'Ilda: entregaSemTutor');
  assert.deepStrictEqual(doFilhot(F, KZ.ugo), ['u_ok|21:00'], 'Ugo: assinado_por');
});
prova('Z-ficha-checkout-tarde', 'QA6128v3-03 e 06: a ficha do Plantão da Zara (check-out hoje, saída ontem) diz «Check-out feito: nenhum remédio toca» e não «Aguardando check-in»; sem «Dei agora»', async () => {
  const { page } = await casaZA();
  await tocarHospede(page, 'Zara Teste');
  const f = await lerFicha(page);
  assert.match(f.mag, /Check-out feito: nenhum remédio toca\. Tomava: /, f.mag.slice(0, 400));
  assert.ok(!/Aguardando check-in/.test(f.mag), 'sem «Aguardando check-in»: ' + f.mag.slice(0, 400));
  assert.deepStrictEqual(f.dei, []);
  assert.match(f.rel, /check-out feito/, 'o «Foi dado?» diz o motivo');
});
prova('Z-ficha-sem-ctx', 'QA6128v3-04 (X15): a regra da estadia falha ao abrir a ficha (erro dentro da medEstadiaDoFilhot): a ficha mostra como antes — o Colírio da Dolly com «Dei agora», sem o bloco da estadia passada (na dúvida, toca)', async () => {
  const { page } = await casaA();
  await avaliar(page, () => { window.__medEst0 = medEstadiaDoFilhot; window.medEstadiaDoFilhot = function () { throw new Error('prova: a regra falhou'); }; });
  try {
    await tocarHospede(page, 'Dolly Teste');
    const f = await lerFicha(page);
    assert.deepStrictEqual(f.passada, [], 'sem o bloco');
    assert.deepStrictEqual(Array.from(new Set(f.dei)).sort(), ['Colírio Optvet Teste', 'Zenrelia Teste'], 'os dois com «Dei agora»: ' + JSON.stringify(f.dei) + ' ' + f.mag.slice(0, 300));
  } finally {
    await avaliar(page, () => { window.medEstadiaDoFilhot = window.__medEst0; });
    await page.evaluate(() => { try { fecharPlantao(); } catch (e) { /* já fechada */ } });
  }
});
prova('Z-fim-dia', 'QA6128v3-03: medEstadiaFimDia — o dia do check-out (checkout.ts), a saída sem ele; a baixa e a saída antecipada pelo maior entre a data e o dia em que foram lançadas', async () => {
  const { page } = await casaA();
  const r = await avaliar(page, (t) => [
    medEstadiaFimDia({ status: 'finalizada', saida: '2026-12-19', checkout: { ts: t.hoje } }),
    medEstadiaFimDia({ status: 'finalizada', saida: '2026-12-22', checkout: { ts: t.hoje } }),
    medEstadiaFimDia({ status: 'finalizada', saida: '2026-12-19' }),
    medEstadiaFimDia({ status: 'finalizada' }),
    medEstadiaFimDia({ status: 'encerrada', saida: '2026-12-19', encerradaEm: '2026-12-19', encerradaTs: t.hoje }),
    medEstadiaFimDia({ status: 'encerrada', saida: '2026-12-19', saida_real: '2026-12-19', saida_antecipada: { em: '2026-12-19', ts: t.ontem } }),
    medEstadiaFimDia({ status: 'encerrada', saida: '2026-12-19' }),
    medEstadiaFimDia({ status: 'ativa', saida: '2026-12-19' }),
  ], { hoje: ms(DIA + 'T09:00:00'), ontem: ms('2026-12-19T18:00:00') });
  assert.deepStrictEqual(r, [DIA, DIA, '2026-12-19', '', DIA, '2026-12-19', '2026-12-19', '']);
});

prova('Z-passou', 'QA6128v3-02: medEstadiaPassouCheckin — o carimbo `checkinFeito` e o `gate_conferido` (só o formulário grava) valem mesmo com o `_ultimaEdicao` regravado pelo «Mudar comida e remédio»; sem eles, a aba Hóspedes e a pernoite da recepção continuam sem check-in', async () => {
  const { page } = await casaA();
  const r = await avaliar(page, () => {
    const mcr = { quem: 'Gestão Teste', ts: 1, via: 'mudar-comida-remedio' };
    return [
      medEstadiaPassouCheckin({ origem: 'aba-hospedes', checkinFeito: { ts: 1, quem: 'Recepção Teste', via: 'acrescentar' }, _ultimaEdicao: mcr }),
      medEstadiaPassouCheckin({ origem: 'pernoite-recepcao', checkinFeito: { ts: 1, quem: 'Recepção Teste', via: 'corrigir' } }),
      medEstadiaPassouCheckin({ origem: 'aba-hospedes', gate_conferido: false, _ultimaEdicao: mcr }),
      medEstadiaPassouCheckin({ origem: 'aba-hospedes', ficha_copiada_de: '2026-11-01', _ultimaEdicao: mcr }),
      medEstadiaPassouCheckin({ origem: 'pernoite-recepcao', gate_conferido: 'sim', _ultimaEdicao: mcr }),
      medEstadiaPassouCheckin({ origem: 'aba-hospedes', correcoes: [{ motivo: 'troca de ficha: errada' }] }),
    ];
  });
  assert.deepStrictEqual(r, [true, true, true, false, false, false]);
});
// QA6128v3-01: salvar sem mudar nada não grava «Alterou …» — o `quando` na ordem do banco, a hora antiga sem o zero, o nome com
// espaço sobrando. A medNormParaDiff escreve os dois lados do mesmo jeito; a mudança de verdade continua aparecendo.
prova('Z-norm', 'QA6128v3-01: medNormParaDiff + medDiffAcao — o `quando` em outra ordem, o «fixo», a hora «6:00», o nome com espaço e o estoque {} não são mudança; a hora, o jantar e a dose diferentes são', async () => {
  const { page } = await casaA();
  const r = await avaliar(page, () => {
    const base = { nome: 'Colírio Teste', q: '1', u: 'gota', horarios: ['06:00', '22:00'], quando: { ref: 'jantar', rel: 'antes', min: 30 }, estoque: { modo: 'contavel' } };
    const d = (a, b) => medDiffAcao(medNormParaDiff(a), medNormParaDiff(b));
    const c = (o) => Object.assign(JSON.parse(JSON.stringify(base)), o);
    return [
      d(c({ quando: { min: 30, ref: 'jantar', rel: 'antes' } }), base),
      d(c({ horarios: ['6:00', '22:00'], nome: 'Colírio Teste ', q: ' 1' }), base),
      d(c({ estoque: {} }), base),
      d(c({ estoque: undefined }), base),
      d(c({ quando: { ref: 'fixo' } }), c({ quando: undefined })),
      d(c({ quando: { min: '30', ref: 'jantar', rel: 'antes' } }), base),
      // volta 8 (QA6128v7-01): com o `quando`, a hora é a derivada da refeição nos dois lados; a hora diferente é mudança no horário fixo
      d(c({ horarios: ['07:00', '22:00'], quando: undefined }), c({ quando: undefined })) || 'nada',
      d(c({ quando: { min: 30, ref: 'almoco', rel: 'antes' } }), base) || 'nada',
      d(c({ q: '2' }), base) || 'nada',
      d(c({ estoque: { inicial: 30, modo: 'contavel', restante: 20 } }), c({ estoque: { modo: 'contavel', restante: 20, inicial: 30 } })),
      d(null, base) || 'nada',
    ];
  });
  assert.deepStrictEqual(r.slice(0, 6), [null, null, null, null, null, null], 'sem mudança: ' + JSON.stringify(r));
  assert.ok(/hor/i.test(r[6]) && /quando/i.test(r[7]) && /dose/i.test(r[8]), 'as mudanças de verdade: ' + JSON.stringify(r.slice(6, 9)));
  assert.strictEqual(r[9], null, 'o estoque em outra ordem');
  assert.strictEqual(r[10], 'Criou');
});
prova('Z-linha-horario', 'QA6128v3-01 (o dado que já está no banco): «Horário mudou de 6:00, 22:00 para 06:00, 22:00 a partir de …» não é mudança; com hora diferente, ou que não se lê, é', async () => {
  const { page } = await casaA();
  const r = await avaliar(page, () => ['Horário mudou de 6:00, 22:00 para 06:00, 22:00 a partir de 20/12',
    'Horário mudou de 22:00, 6:00 para 06:00, 22:00 — vale a partir de hoje', 'Horário mudou de 6:00 para 07:00 a partir de 20/12',
    'Horário mudou de — para 06:00 a partir de 20/12', 'Horário mudou de 6:00, 22:00 para 06:00 a partir de 20/12', 'Horário mudou de tarde para 06:00'].map((a) => medLinhaNaoMuda(a)));
  assert.deepStrictEqual(r, [true, true, false, false, false, false]);
});
// o remédio ligado à refeição («30 min antes do jantar»): `quando` gravado na ordem do banco (chaves em ordem alfabética)
function casaQuando() {
  const S = casa();
  S.banco['auaulandia/medicacao-agenda/' + K.dolly + '/itens'].col1 = med('Colírio Optvet Teste', ['18:00'], { u: 'gota', dataInicio: '2026-11-18',
    quando: { min: 30, ref: 'jantar', rel: 'antes' }, derivado_de: 'quando', historico: [{ quem: 'Recepção Teste', quando: '18/11 10:00', acao: 'Lançou', ts: ms('2026-11-18T10:00:00') }] });
  return S;
}
// o remédio antigo gravado com a hora sem o zero e o nome com espaço sobrando
function casaLegado() {
  const S = casa();
  S.banco['auaulandia/medicacao-agenda/' + K.dolly + '/itens'].col1 = med('Colírio Optvet Teste ', ['6:00', '22:00'], { u: 'gota', dataInicio: '2026-11-18',
    historico: [{ quem: 'Recepção Teste', quando: '18/11 10:00', acao: 'Lançou', ts: ms('2026-11-18T10:00:00') }] });
  return S;
}
async function salvarAgendaSemMudar(page) {
  await tocarHospede(page, 'Dolly Teste');
  assert.deepStrictEqual(doFilhot(await montarFila(page), K.dolly), ['zen1|08:00'], 'antes');
  const e1 = await avaliar(page, async () => {
    aplicarLogin({ monId: 'teste-gestao', pessoa: 'Gestão Teste', nome: 'Gestão', role: 'gestao' });
    try { renderMedAgenda(); const p = salvarMedAgenda(); if (p && p.then) await p; } catch (e) { return 'ERRO ' + e.message; }
    await new Promise((ok) => setTimeout(ok, 1500));
    return '';
  });
  assert.strictEqual(e1, '');
  await page.clock.fastForward(4000); await esperar(300);
}
prova('Z-salvar-quando', 'QA6128v3-01: o «Salvar agenda» do Plantão sem mudar nada, com o remédio antigo ligado ao jantar (`quando` na ordem do banco): nenhuma linha nova, e o remédio da estadia passada continua fora da fila', async () => {
  const { page } = await pagina('casaQuando', DIA + 'T09:30:00-03:00', casaQuando());
  await salvarAgendaSemMudar(page);
  const h1 = await histDe(page, K.dolly);
  assert.deepStrictEqual(h1, { col1: ['Lançou'], zen1: [] }, 'sem linha nova');
  assert.deepStrictEqual(doFilhot(await montarFila(page), K.dolly), ['zen1|08:00'], 'depois do «Salvar agenda»');
});
prova('Z-salvar-legado', 'QA6128v3-01: o «Salvar agenda» sem mudar nada, com o remédio antigo gravado com «6:00» e o nome com espaço sobrando: o remédio da estadia passada continua fora da fila (a troca por datas com os mesmos horários não conta)', async () => {
  const { page } = await pagina('casaLegado', DIA + 'T09:30:00-03:00', casaLegado());
  await salvarAgendaSemMudar(page);
  const h1 = await histDe(page, K.dolly);
  const fila = doFilhot(await montarFila(page), K.dolly);
  assert.deepStrictEqual(fila, ['zen1|08:00'], 'depois do «Salvar agenda» — histórico: ' + JSON.stringify(h1));
});
function casaQuandoFicha() { const S = casaQuando(); S.papel = 'gestao'; return S; }
prova('Z-ficha-quando', 'QA6128v3-01: o «Salvar medicamentos» da Ficha mudando só a dose do Zenrelia, com o Colírio antigo ligado ao jantar: nada no Colírio, e ele continua fora da fila', async () => {
  const { page } = await pagina('casaQuandoFicha', DIA + 'T09:30:00-03:00', casaQuandoFicha());
  assert.deepStrictEqual(doFilhot(await montarFila(page), K.dolly), ['zen1|08:00'], 'antes');
  const e2 = await avaliar(page, async () => {
    try {
      pelAtual = PELUDINHOS.filter((p) => p.n === 'Dolly Teste')[0];
      ['fmedItens', 'fmed-status'].forEach((id) => { if (!document.getElementById(id)) { const d = document.createElement('div'); d.id = id; document.body.appendChild(d); } });
      zPergunta = function () { return Promise.resolve(true); };
      FMED_KEY = ''; fmedRender();
      await new Promise((ok) => setTimeout(ok, 800));
      const q = document.querySelector('#fmedItens .magitem[data-id="zen1"] [data-c=q]'); if (!q) return 'sem a linha do Zenrelia';
      q.value = '2';
      await fmedSalvar();
      await new Promise((ok) => setTimeout(ok, 1500));
      return (document.getElementById('fmed-status') || {}).textContent || '';
    } catch (e) { return 'ERRO ' + e.message; }
  });
  assert.ok(!/ERRO|sem a linha|✋|Nada mudou|Não consegui/.test(e2), 'o «Salvar medicamentos»: ' + e2);
  await page.clock.fastForward(4000); await esperar(300);
  const h2 = await histDe(page, K.dolly);
  assert.deepStrictEqual(h2, { col1: ['Lançou'], zen1: ['Alterou dose (ficha)'] }, 'o histórico');
  assert.deepStrictEqual(doFilhot(await montarFila(page), K.dolly), ['zen1|08:00'], 'depois');
});

// QA6128v3-02 e 05: o «Acrescentar ao check-in dele» e o «Corrigir» DE VERDADE (o ciSalvar e o __ciGravar, no banco de mentira),
// até a fila do alarme; depois, o «Mudar comida e remédio» regrava o `_ultimaEdicao` (o mesmo campo, o mesmo valor da L89528) e
// o remédio continua tocando. A Nina é a estadia da aba Hóspedes, com o «Sim» copiado da vez passada e sem check-in.
// Fora da prova (de propósito): os campos obrigatórios do check-in (ciFaltandoBloqueios → []), a pergunta do remédio da estadia
// anterior (o medGate, que tem prova própria) e a janela «quem recebeu» (zTexto → 'Recepção Teste').
async function ciPrepararGravar(page) {
  await avaliar(page, () => {
    ciFaltandoBloqueios = function () { return []; };
    zTexto = function () { return Promise.resolve('Recepção Teste'); };
    window.__escolhas = []; zEscolha = function (t) { window.__escolhas.push(t); };
    MED_GATE_ULTIMO['auaulandia|' + ciKey()] = true;
  });
}
async function ciEsperarGravar(page) {
  for (let i = 0; i < 20; i++) { await page.clock.fastForward(1000); await esperar(150); if (await avaliar(page, () => !__ciSalvando && window.__banco.pendentes() === 0)) break; }
  await esperar(300);
}
const reindexar = (page) => avaliar(page, () => { _cfIndexarEstadias(JSON.parse(JSON.stringify(window.__banco.ler('auaulandia/estadias') || {}))); });
const mcrRegrava = (page, id) => avaliar(page, (i) => DB.ref('auaulandia/estadias/' + i).update({ _ultimaEdicao: { quem: 'Gestão Teste', ts: Date.now(), via: 'mudar-comida-remedio', aid: 'aprova', mudou: ['Café: mudou'] }, _ts: Date.now() }), id);
prova('E2E-acrescentar', 'QA6128v3-02 e 05: o Acrescentar de verdade na estadia da aba Hóspedes (Nina) grava o carimbo `checkinFeito` e põe na fila o remédio confirmado; depois do «Mudar comida e remédio», ele continua tocando', async () => {
  const { page } = await pagina('e2eAcr', DIA + 'T09:30:00-03:00', casaCheckin());
  assert.deepStrictEqual(doFilhot(await montarFila(page), K.nina), [], 'antes: aguardando check-in');
  await abrirCheckin(page, 'Nina Teste');
  await esperar(600);
  await avaliar(page, () => ciAcrescentarNoExistente('e_nina'));
  await esperar(900);
  await ciPrepararGravar(page);
  const tela = await avaliar(page, () => {
    setSeg('ciMedEmUso', 'Sim'); ciMedEmUsoChange(true);
    const linhas = Array.from(document.querySelectorAll('#ciMeds .magitem[data-daficha="1"]'));
    linhas.forEach((el) => { const b = el.querySelector('.ci-med-conf button[data-cf="ok"]'); if (b) ciMedConfirmar(b); });
    const r = { modo: [ciEditandoId, ciCorrigindoId], linhas: linhas.map((el) => (el.querySelector('[data-c=m]') || {}).value || '').sort() };
    ciSalvar();
    return r;
  });
  assert.deepStrictEqual(tela, { modo: ['e_nina', null], linhas: ['Nina Gota Teste', 'Nina Remédio Teste'] }, 'a tela do Acrescentar');
  await ciEsperarGravar(page);
  const e = await avaliar(page, () => window.__banco.ler('auaulandia/estadias/e_nina'));
  assert.ok(e && e.checkinFeito && e.checkinFeito.via === 'acrescentar' && Number(e.checkinFeito.ts) > 0, 'o carimbo: ' + JSON.stringify(e && e.checkinFeito) + ' ' + JSON.stringify(await avaliar(page, () => [(document.getElementById('ci-status') || {}).textContent, window.__escolhas])));
  assert.deepStrictEqual((e.medicacao || []).map((m) => m.agendaId).sort(), ['n1', 'n2'], 'a lista do Acrescentar');
  assert.deepStrictEqual(await histDe(page, K.nina), { n1: [], n2: [] }, 'confirmar sem mudar não grava «Alterou …» na agenda (QA6128v3-01, o check-in)');
  await reindexar(page);
  assert.deepStrictEqual(doFilhot(await montarFila(page), K.nina), ['n1|10:00', 'n2|21:00'], 'depois do Acrescentar');
  await mcrRegrava(page, 'e_nina'); await esperar(200); await reindexar(page);
  assert.strictEqual(await avaliar(page, () => window.__banco.ler('auaulandia/estadias/e_nina/_ultimaEdicao/via')), 'mudar-comida-remedio');
  assert.deepStrictEqual(doFilhot(await montarFila(page), K.nina), ['n1|10:00', 'n2|21:00'], 'depois do «Mudar comida e remédio»');
});
prova('E2E-corrigir', 'QA6128v3-02 e 05: o Corrigir de verdade na estadia da aba Hóspedes (Nina) — com o motivo e o nome — grava o carimbo `checkinFeito` e põe na fila o remédio confirmado; depois do «Mudar comida e remédio», ele continua tocando', async () => {
  const { page } = await pagina('e2eCorr', DIA + 'T09:30:00-03:00', casaCheckin());
  assert.deepStrictEqual(doFilhot(await montarFila(page), K.nina), [], 'antes: aguardando check-in');
  await abrirCheckin(page, 'Nina Teste');
  await esperar(600);
  await avaliar(page, () => ciCorrigirExistente('e_nina'));
  await esperar(900);
  await ciPrepararGravar(page);
  const tela = await avaliar(page, () => {
    setSeg('ciMedEmUso', 'Sim'); ciMedEmUsoChange(true);
    const linhas = Array.from(document.querySelectorAll('#ciMeds .magitem[data-daficha="1"]'));
    linhas.forEach((el) => { const b = el.querySelector('.ci-med-conf button[data-cf="ok"]'); if (b) ciMedConfirmar(b); });
    document.getElementById('ciCorrigirMotivo').value = 'o tutor confirmou os dois remédios';
    document.getElementById('ciCorrigirQuem').value = 'Recepção Teste';
    const r = { modo: [ciEditandoId, ciCorrigindoId], linhas: linhas.map((el) => (el.querySelector('[data-c=m]') || {}).value || '').sort() };
    ciSalvar();
    return r;
  });
  assert.deepStrictEqual(tela, { modo: [null, 'e_nina'], linhas: ['Nina Gota Teste', 'Nina Remédio Teste'] }, 'a tela do Corrigir');
  await ciEsperarGravar(page);
  const e = await avaliar(page, () => window.__banco.ler('auaulandia/estadias/e_nina'));
  assert.ok(e && e.checkinFeito && e.checkinFeito.via === 'corrigir' && e.checkinFeito.quem === 'Recepção Teste', 'o carimbo: ' + JSON.stringify(e && e.checkinFeito) + ' ' + JSON.stringify(await avaliar(page, () => [(document.getElementById('ci-status') || {}).textContent, window.__escolhas, window.__alertas.map((a) => a.t + ': ' + (a.l || []).join(' '))])));
  assert.deepStrictEqual((e.medicacao || []).map((m) => m.agendaId).sort(), ['n1', 'n2'], 'a lista do Corrigir');
  await reindexar(page);
  assert.deepStrictEqual(doFilhot(await montarFila(page), K.nina), ['n1|10:00', 'n2|21:00'], 'depois do Corrigir');
  await mcrRegrava(page, 'e_nina'); await esperar(200); await reindexar(page);
  assert.deepStrictEqual(doFilhot(await montarFila(page), K.nina), ['n1|10:00', 'n2|21:00'], 'depois do «Mudar comida e remédio»');
});

// ================================================================== S — o sinal da troca de ficha (Fase 0, 6.54 MC8 d)
// O aparelho do Plantão que só RECEBE o sinal da troca (o ouvinte das estadias ainda não trouxe a estadia na ficha nova): o card
// vai para a ficha certa (hospCardsDoSinal) e o índice das estadias DESTE aparelho também (hospIndiceDoSinal). Antes da correção, o
// índice continuava apontando a ficha antiga, a regra não achava a estadia («sem estadia») e o Probiótico lançado durante a
// hospedagem parava de tocar na ficha certa — o falso negativo. O remédio antigo (de antes da entrada) continua fora.
const PS = { velha: { n: 'Sol Velha Teste', tutor: 'Duda Teste', raca: 'SRD' }, nova: { n: 'Sol Nova Teste', tutor: 'Duda Teste', raca: 'Spitz Alemão' }, outro: { n: 'Lia Outra Teste', tutor: 'Ivo Outro Teste', raca: 'SRD' } };
const KS = { velha: KEY(PS.velha.n, PS.velha.tutor), nova: KEY(PS.nova.n, PS.nova.tutor) };
function casaSinal() {
  const banco = {};
  // a agenda já está na ficha nova (a troca moveu), com o remédio confirmado no check-in, o lançado durante a estadia e o antigo
  banco['auaulandia/medicacao-agenda/' + KS.nova + '/itens'] = {
    l1: med('Lista Teste', ['08:00'], { trocado_de: KS.velha }),
    mcr_n_probiotico_20261218: med('Probiótico Teste', ['10:00'], { dataInicio: '2026-12-18', trocado_de: KS.velha,
      historico: [{ quem: 'Plantão Teste', quando: '18/12 18:00', acao: 'Lançou', ts: ms('2026-12-18T18:00:00') }] }),
    velho: med('Velho Teste', ['16:00'], { dataInicio: '2026-11-01', trocado_de: KS.velha, historico: [{ quem: 'X', quando: '01/11 10:00', acao: 'Lançou', ts: ms('2026-11-01T10:00:00') }] }),
  };
  banco['auaulandia/medicacao-agenda/' + KS.nova + '/_ts'] = 1;
  // o índice deste aparelho (e o banco, como o ouvinte o viu por último): a estadia ainda na ficha antiga
  const E = { e_sol: est(PS.velha, { entrada: '2026-12-18', saida: '2026-12-23', medicacao: [{ nome: 'Lista Teste', agendaId: 'l1' }] }) };
  // a planilha do dia tem outro FILHOt: o card da Sol é o da estadia (hospede, com a ficha), como no Plantão de verdade
  return { peludinhos: [PS.velha, PS.nova, PS.outro], estadias: E, banco, papel: 'plantonista', planilha: [PS.outro.n + ' / ' + PS.outro.tutor + ' / ' + PS.outro.raca] };
}
prova('S-sinal-troca', 'Fase 0 (6.54 MC8 d): o aparelho que só recebe o sinal da troca de ficha — o card e o índice das estadias vão para a ficha certa; o confirmado no check-in e o Probiótico lançado durante a estadia tocam lá, o remédio antigo não', async () => {
  const { page } = await pagina('sinal', DIA + 'T09:30:00-03:00', casaSinal());
  await page.waitForFunction((k) => hospedes.some((h) => h.hospede && h.refKey === k), KS.velha, { timeout: 15000 });
  await avaliar(page, (v) => { hospSinalAgenda(v, false); }, { tipo: 'troca', ts: ms('2026-12-20T09:00:00'), fase: 'feito', de: KS.velha, para: KS.nova, nome: PS.nova.n, tutor: PS.nova.tutor,
    raca: PS.nova.raca, itens: ['l1', 'mcr_n_probiotico_20261218', 'velho'], estadia: 'e_sol' });
  await page.waitForFunction(() => window.__banco.pendentes() === 0, null, { timeout: 10000 });
  const F = await montarFila(page);
  assert.deepStrictEqual(doFilhot(F, KS.nova), ['l1|08:00', 'mcr_n_probiotico_20261218|10:00'], 'na ficha certa: o confirmado e o lançado durante a estadia (o antigo, não)');
  assert.deepStrictEqual(doFilhot(F, KS.velha), [], 'nada na ficha antiga');
  const r = await avaliar(page, () => ({ card: hospedes.filter((h) => h.hospede).map((h) => [h.refKey, h.nome]), ref: (EST_TODAS.e_sol || {}).refKey, lido: CF_ESTADIAS_LIDO }));
  assert.deepStrictEqual(r, { card: [[KS.nova, PS.nova.n]], ref: KS.nova, lido: true }, 'o card e o índice na ficha nova');
  // o ouvinte das estadias chega (com o banco ainda antigo, a estadia na ficha velha): o índice volta a ser o do banco — ele manda
  await reindexar(page);
  assert.strictEqual(await avaliar(page, () => (EST_TODAS.e_sol || {}).refKey), KS.velha, 'o ouvinte regrava o índice inteiro com o que está no banco');
  // a troca que não é desta estadia (outra estadia) e a exclusão não mexem no índice
  const outros = await avaliar(page, (k) => [hospIndiceDoSinal({ tipo: 'troca', de: k.velha, para: k.nova, estadia: 'e_outra' }), hospIndiceDoSinal({ tipo: 'exclusao', de: k.velha, para: '', estadia: 'e_sol' }),
    hospIndiceDoSinal({ tipo: 'troca', de: k.nova, para: k.velha, estadia: 'e_sol' }), (EST_TODAS.e_sol || {}).refKey], KS);
  assert.deepStrictEqual(outros, [false, false, false, KS.velha]);
});

// ================================================================== volta 5 (QA6128v4): o remédio antigo gravado com a hora sem o zero
// QA6128v4-01 (alta): a régua via «6:00» × «06:00» como horário mudado e fazia a troca por datas com os mesmos horários; o trocado
// não ganhava a linha do medDiffAcao, e a única linha («Horário mudou de 6:00, 22:00 para 06:00, 22:00 … — dose 1 gota → 2 gotas …»)
// era ignorada pela medLinhaNaoMuda: o remédio antigo MUDADO durante a estadia (dose, observação) não tocava. As provas Q4-* são as
// do QA da volta 4 (qa6128/v4/q/t/qa4.test.js), copiadas; as V5-* matam os mutantes que sobreviviam (QA6128v4-02 e 03, 05).
async function salvarAgendaMexendo(page, mexer, nome) {
  await tocarHospede(page, nome || 'Dolly Teste');
  const e1 = await avaliar(page, async (mx) => {
    aplicarLogin({ monId: 'teste-gestao', pessoa: 'Gestão Teste', nome: 'Gestão', role: 'gestao' });
    try {
      renderMedAgenda(); await new Promise((ok) => setTimeout(ok, 300));
      const row = document.querySelector('#magItens .magitem[data-id="col1"]'); if (!row) return 'sem a linha col1';
      (new Function('row', mx))(row);
      const p = salvarMedAgenda(); if (p && p.then) await p;
    } catch (e) { return 'ERRO ' + e.message; }
    await new Promise((ok) => setTimeout(ok, 1500));
    return '';
  }, mexer);
  assert.strictEqual(e1, '');
  await page.clock.fastForward(4000); await esperar(300);
}
async function fichaMexendo(page, mexer) {
  const e2 = await avaliar(page, async (mx) => {
    try {
      pelAtual = PELUDINHOS.filter((p) => p.n === 'Dolly Teste')[0];
      ['fmedItens', 'fmed-status'].forEach((id) => { if (!document.getElementById(id)) { const d = document.createElement('div'); d.id = id; document.body.appendChild(d); } });
      zPergunta = function () { return Promise.resolve(true); };
      FMED_KEY = ''; fmedRender();
      await new Promise((ok) => setTimeout(ok, 800));
      const row = document.querySelector('#fmedItens .magitem[data-id="col1"]'); if (!row) return 'sem a linha do Colírio';
      (new Function('row', mx))(row);
      await fmedSalvar();
      await new Promise((ok) => setTimeout(ok, 1500));
      return (document.getElementById('fmed-status') || {}).textContent || '';
    } catch (e) { return 'ERRO ' + e.message; }
  }, mexer);
  assert.ok(!/ERRO|sem a linha|Não consegui/.test(e2), 'o «Salvar medicamentos»: ' + e2);
  await page.clock.fastForward(4000); await esperar(300);
}
const itensDe = (page, k) => avaliar(page, (kk) => window.__banco.ler('auaulandia/medicacao-agenda/' + kk + '/itens') || {}, k);
const colDe = (F) => doFilhot(F, K.dolly).filter((x) => /col1/.test(x));
function casaLegadoFicha() { const S = casaLegado(); S.papel = 'gestao'; return S; }
prova('Q4-dose-agenda-legado', 'QA6128v4-01: o «Salvar agenda» do Plantão MUDANDO a dose do Colírio antigo gravado com «6:00»: é mudança durante a estadia e o Colírio toca (AC3a); a hora fica como estava no banco e não nasce item de troca', async () => {
  const { page } = await pagina('q4legA', DIA + 'T09:30:00-03:00', casaLegado());
  await salvarAgendaMexendo(page, "row.querySelector('[data-c=q]').value='2';");
  const h = await histDe(page, K.dolly);
  const it = await itensDe(page, K.dolly);
  const F = await montarFila(page);
  assert.ok(colDe(F).length > 0, 'o Colírio com a dose mudada hoje não toca — fila: ' + JSON.stringify(doFilhot(F, K.dolly)) + ' — histórico: ' + JSON.stringify(h));
  assert.deepStrictEqual([Object.keys(it).sort(), it.col1.q, it.col1.horarios, h.col1], [['col1', 'zen1'], '2', ['6:00', '22:00'], ['Lançou', 'Alterou dose']]);
});
prova('Q4-dose-ficha-legado', 'QA6128v4-01: o «Salvar medicamentos» da Ficha MUDANDO a dose do Colírio antigo gravado com «6:00»: o Colírio toca (AC3b), com a linha «Alterou dose (ficha)»', async () => {
  const { page } = await pagina('q4legF', DIA + 'T09:30:00-03:00', casaLegadoFicha());
  await fichaMexendo(page, "row.querySelector('[data-c=q]').value='3';");
  const h = await histDe(page, K.dolly);
  const it = await itensDe(page, K.dolly);
  const F = await montarFila(page);
  assert.ok(colDe(F).length > 0, 'o Colírio com a dose mudada hoje não toca — fila: ' + JSON.stringify(doFilhot(F, K.dolly)) + ' — histórico: ' + JSON.stringify(h));
  assert.deepStrictEqual([Object.keys(it).sort(), it.col1.horarios, h.col1], [['col1', 'zen1'], ['6:00', '22:00'], ['Lançou', 'Alterou dose (ficha)']]);
});
prova('Q4-obs-agenda-legado', 'QA6128v4-01: o «Salvar agenda» mudando só a observação do Colírio antigo gravado com «6:00»: a linha «Alterou observação» volta ao histórico e o Colírio toca', async () => {
  const { page } = await pagina('q4legO', DIA + 'T09:30:00-03:00', casaLegado());
  await salvarAgendaMexendo(page, "var o=row.querySelector('[data-c=obs]'); if(!o) throw new Error('sem obs'); o.value='pingar no olho esquerdo, nova orientação da vet';");
  const h = await histDe(page, K.dolly);
  const F = await montarFila(page);
  assert.ok(colDe(F).length > 0, 'o Colírio com a observação mudada hoje não toca — fila: ' + JSON.stringify(doFilhot(F, K.dolly)) + ' — histórico: ' + JSON.stringify(h));
  assert.deepStrictEqual(h.col1, ['Lançou', 'Alterou observação']);
});
prova('V5-obs-ficha-legado', 'QA6128v4-02 (N20): o «Salvar medicamentos» da Ficha mudando só a observação do Colírio antigo gravado com «6:00»: «Alterou observação (ficha)» e toca', async () => {
  const { page } = await pagina('v5obsF', DIA + 'T09:30:00-03:00', casaLegadoFicha());
  await fichaMexendo(page, "var o=row.querySelector('[data-c=obs]'); if(!o) throw new Error('sem obs'); o.value='pingar no olho esquerdo, nova orientação da vet';");
  const h = await histDe(page, K.dolly);
  const F = await montarFila(page);
  assert.ok(colDe(F).length > 0, 'fila: ' + JSON.stringify(doFilhot(F, K.dolly)) + ' — histórico: ' + JSON.stringify(h));
  assert.deepStrictEqual(h.col1, ['Lançou', 'Alterou observação (ficha)']);
});
prova('V5-obs-agenda', 'QA6128v4-02 (N20): o «Salvar agenda» mudando só a observação do Colírio antigo (horas com o zero): «Alterou observação» e toca', async () => {
  const { page } = await pagina('v5obs', DIA + 'T09:30:00-03:00', casa());
  await salvarAgendaMexendo(page, "var o=row.querySelector('[data-c=obs]'); if(!o) throw new Error('sem obs'); o.value='pingar no olho esquerdo, nova orientação da vet';");
  const h = await histDe(page, K.dolly);
  const F = await montarFila(page);
  assert.ok(colDe(F).length > 0, 'fila: ' + JSON.stringify(doFilhot(F, K.dolly)) + ' — histórico: ' + JSON.stringify(h));
  assert.deepStrictEqual(h.col1, ['Lançou', 'Alterou observação']);
});
prova('V5-nome-agenda', 'QA6128v4-02 (N06): o «Salvar agenda» mudando só o nome do Colírio antigo: «Alterou dose» (o nome conta junto com a dose) e toca', async () => {
  const { page } = await pagina('v5nome', DIA + 'T09:30:00-03:00', casa());
  await salvarAgendaMexendo(page, "row.querySelector('[data-c=m]').value='Colírio Optvet Forte Teste';");
  const h = await histDe(page, K.dolly);
  const F = await montarFila(page);
  assert.ok(colDe(F).length > 0, 'fila: ' + JSON.stringify(doFilhot(F, K.dolly)) + ' — histórico: ' + JSON.stringify(h));
  assert.deepStrictEqual(h.col1, ['Lançou', 'Alterou dose']);
});
prova('V5-nome-ficha-legado', 'QA6128v4-02 (N06): o «Salvar medicamentos» da Ficha mudando só o nome do Colírio antigo gravado com «6:00»: «Alterou dose (ficha)» e toca', async () => {
  const { page } = await pagina('v5nomeF', DIA + 'T09:30:00-03:00', casaLegadoFicha());
  await fichaMexendo(page, "row.querySelector('[data-c=m]').value='Colírio Optvet Forte Teste';");
  const h = await histDe(page, K.dolly);
  const F = await montarFila(page);
  assert.ok(colDe(F).length > 0, 'fila: ' + JSON.stringify(doFilhot(F, K.dolly)) + ' — histórico: ' + JSON.stringify(h));
  assert.deepStrictEqual(h.col1, ['Lançou', 'Alterou dose (ficha)']);
});
// «na hora, antes do jantar» e «na hora, depois do jantar» dão a mesma hora (18:30): só o `rel` muda
function casaNaHora() {
  const S = casa();
  S.banco['auaulandia/medicacao-agenda/' + K.dolly + '/itens'].col1 = med('Colírio Optvet Teste', ['18:30'], { u: 'gota', dataInicio: '2026-11-18',
    quando: { min: 0, ref: 'jantar', rel: 'antes' }, derivado_de: 'quando', historico: [{ quem: 'Recepção Teste', quando: '18/11 10:00', acao: 'Lançou', ts: ms('2026-11-18T10:00:00') }] });
  return S;
}
prova('V5-rel-mesma-hora', 'QA6128v4-02 (N04): o «Salvar agenda» mudando «na hora, antes do jantar» para «na hora, depois do jantar» (a mesma hora, 18:30): «Alterou quando dar» e toca', async () => {
  const { page } = await pagina('v5rel', DIA + 'T09:30:00-03:00', casaNaHora());
  await salvarAgendaMexendo(page, "var b=row.querySelector('.mag-quando'); if(!b) throw new Error('sem .mag-quando'); b.dataset.rel='depois';");
  const h = await histDe(page, K.dolly);
  const it = await itensDe(page, K.dolly);
  const F = await montarFila(page);
  assert.ok(colDe(F).length > 0, 'fila: ' + JSON.stringify(doFilhot(F, K.dolly)) + ' — histórico: ' + JSON.stringify(h));
  assert.deepStrictEqual([it.col1.horarios, it.col1.quando.rel, h.col1], [['18:30'], 'depois', ['Lançou', 'Alterou quando dar']]);
});
prova('V5-u-norm', 'QA6128v4-02 (N03, N04, N06, N20): medNormParaDiff + medDiffAcao — o mesmo remédio com a mesma hora gravada e só o min, só o rel, só o nome ou só a observação diferentes é mudança', async () => {
  const { page } = await casaA();
  const r = await avaliar(page, () => {
    const b = { nome: 'Colírio Teste', q: '1', u: 'gota', horarios: ['18:00'], quando: { ref: 'jantar', rel: 'antes', min: 30 }, derivado_de: 'quando', obs: 'olho direito' };
    const d = (x) => medDiffAcao(medNormParaDiff(b), medNormParaDiff(Object.assign({}, b, x)));
    return [d({}), d({ quando: { ref: 'jantar', rel: 'antes', min: 60 } }), d({ quando: { ref: 'jantar', rel: 'depois', min: 30 } }), d({ nome: 'Colírio Forte Teste' }), d({ obs: 'olho esquerdo' })];
  });
  // volta 8 (QA6128v7-01): o min e o antes/depois mudam também a hora derivada da refeição, e a linha diz «horário, quando dar»
  assert.deepStrictEqual(r, [null, 'Alterou horário, quando dar', 'Alterou horário, quando dar', 'Alterou dose', 'Alterou observação']);
});
// QA6128v4-05: o `quando` sem o `min` (o formulário mostra 45): salvar sem mudar não é «Alterou quando dar»
function casaSemMin() {
  const S = casa();
  S.banco['auaulandia/medicacao-agenda/' + K.dolly + '/itens'].col1 = med('Colírio Optvet Teste', ['17:45'], { u: 'gota', dataInicio: '2026-11-18',
    quando: { ref: 'jantar', rel: 'antes' }, derivado_de: 'quando', historico: [{ quem: 'Recepção Teste', quando: '18/11 10:00', acao: 'Lançou', ts: ms('2026-11-18T10:00:00') }] });
  return S;
}
prova('V5-sem-min', 'QA6128v4-05: o «Salvar agenda» sem mudar nada, com o remédio antigo ligado ao jantar sem o `min` guardado (o formulário mostra 45 min): nenhuma linha nova, e ele continua fora da fila', async () => {
  const { page } = await pagina('v5semmin', DIA + 'T09:30:00-03:00', casaSemMin());
  await salvarAgendaSemMudar(page);
  const h = await histDe(page, K.dolly);
  assert.deepStrictEqual(h, { col1: ['Lançou'], zen1: [] }, 'sem linha nova');
  assert.deepStrictEqual(doFilhot(await montarFila(page), K.dolly), ['zen1|08:00'], 'depois do «Salvar agenda»');
  assert.strictEqual(await avaliar(page, () => medDiffAcao(medNormParaDiff({ nome: 'X', q: '1', u: 'gota', horarios: ['17:45'], quando: { ref: 'jantar', rel: 'antes' } }),
    medNormParaDiff({ nome: 'X', q: '1', u: 'gota', horarios: ['17:45'], quando: { ref: 'jantar', rel: 'antes', min: 30 } }))), 'Alterou horário, quando dar', 'o min guardado diferente do que o formulário mostra continua sendo mudança (volta 8: e a hora derivada também muda)');
});
prova('V5-legado-dose-dada', 'QA6128v4-01: o «Salvar agenda» mudando a dose do remédio antigo «6:00» cuja dose das 6:00 já foi dada hoje: a hora fica «6:00» (o registro da dose de hoje continua casando) e não nasce item de troca', async () => {
  const S = casaLegado();
  S.banco['auaulandia/medicacao-log/' + DIA + '/' + K.dolly] = { 'col1_6-00': { quem: 'Plantão Teste', ts: ms(DIA + 'T06:05:00'), horario: '6:00' } };
  const { page } = await pagina('v5dada', DIA + 'T09:30:00-03:00', S);
  await salvarAgendaMexendo(page, "row.querySelector('[data-c=q]').value='2';");
  const it = await itensDe(page, K.dolly);
  assert.deepStrictEqual([Object.keys(it).sort(), it.col1.horarios, it.col1.q], [['col1', 'zen1'], ['6:00', '22:00'], '2']);
});
prova('Q4-u-linha', 'QA6128v4-01: medLinhaNaoMuda — a linha da troca por datas com os mesmos horários MAS com a dose mudada junto («— dose 1 → 2, vale na próxima dose») é mudança; com só o «a partir de» e o motivo, não é', async () => {
  const { page } = await casaA();
  const r = await avaliar(page, () => [
    medLinhaNaoMuda('Horário mudou de 6:00, 22:00 para 06:00, 22:00 a partir de 21/12 — dose 1 gota → 2 gotas, vale na próxima dose — Plantão: o horário de hoje já passou'),
    medLinhaNaoMuda('Horário mudou de 6:00 para 06:00 — já vale hoje — o tutor pediu'),
    medLinhaNaoMuda('Horário mudou de 6:00, 22:00 para 06:00, 22:00 a partir de segunda, 21/12 — Salvar agenda do Plantão: o horário de hoje já passou', 'Salvar agenda do Plantão: o horário de hoje já passou'),
    medLinhaNaoMuda('Horário mudou de 6:00, 22:00 para 06:00, 22:00 a partir de segunda, 21/12 — dose 1 gota → 2 gotas, vale na próxima dose — Salvar agenda do Plantão: o horário de hoje já passou', 'Salvar agenda do Plantão: o horário de hoje já passou'),
    medLinhaNaoMuda('Horário mudou de 6:00 para 06:00 a partir de 21/12 — dose 1 → 2, vale na próxima dose'),
    medLinhaNaoMuda('Horário mudou de 6:00 para 06:00 a partir de 21/12 — outra coisa — Plantão: motivo', 'Plantão: motivo'),
    medLinhaNaoMuda('Horário mudou de 6:00 para 06:00 a partir de segunda, 21/12', 'Plantão: o motivo que não está na linha'),
    medLinhaNaoMuda('Horário mudou de 6:00 para 06:00 a partir de 21/12 — as doses ficam a 2 h uma da outra — Plantão: motivo', 'Plantão: motivo'),
  ]);
  assert.deepStrictEqual(r, [false, true, true, false, false, false, false, false]);
});
prova('V5-u-motivo', 'QA6128v4-01: medDiaMudanca lê o campo `motivo` da linha — a troca por datas com os mesmos horários, cujo motivo escrito tem « — » dentro, não é mudança; a mesma linha com a dose mudada junto é', async () => {
  const { page } = await casaA();
  const r = await avaliar(page, () => {
    const mot = 'Mudar comida e remédio: a vet pediu — sem pressa';
    const lin = (extra) => ({ quem: 'Gestão Teste', quando: '20/12 09:00', acao: 'Horário mudou de 6:00 para 06:00 a partir de segunda, 21/12' + extra + ' — ' + mot, motivo: mot });
    const it = (extra) => ({ nome: 'X', q: '1', u: 'gota', horarios: ['6:00'], historico: [{ quem: 'Recepção Teste', quando: '18/11 10:00', acao: 'Lançou', ts: new Date('2026-11-18T10:00:00-03:00').getTime() }, lin(extra)] });
    return [medDiaMudanca(it(''), 'col1', '2026-12-20'), medDiaMudanca(it(' — dose 1 gota → 2 gotas, vale na próxima dose'), 'col1', '2026-12-20')];
  });
  assert.deepStrictEqual(r, [{ dia: '2026-11-18', naoSei: false }, { dia: '2026-12-20', naoSei: false }]);
});
// QA6128v4-03: as provas da volta 2 do QA que matam os mutantes Q05 e Q10 (qa6128v2/t/qa2.test.js), copiadas
prova('R-AC10-ficha', 'QA6128v4-03 (Q05), AC10: índice das estadias sem ler — a ficha do Plantão mostra tudo como antes (sem «Aguardando check-in», com «Dei agora» no remédio da Nina)', async () => {
  const { page } = await pagina('rAC10f', DIA + 'T09:30:00-03:00', casa());
  await avaliar(page, () => { CF_ESTADIAS_LIDO = false; });
  await tocarHospede(page, 'Nina Teste');
  const f = await lerFicha(page);
  await avaliar(page, () => { CF_ESTADIAS_LIDO = true; });
  assert.ok(!/Aguardando check-in/.test(f.mag), f.mag);
  assert.ok(f.dei.length >= 1, 'Dei agora: ' + JSON.stringify(f.dei));
});
const PR = { ana: { n: 'Ana Teste', tutor: 'Edu Teste', raca: 'SRD' } };
const KPR = { ana: KEY(PR.ana.n, PR.ana.tutor) };
function casaRefMaiusc() {
  const banco = {};
  banco['auaulandia/medicacao-agenda/' + KPR.ana + '/itens'] = { a_ok: med('Ana Confirmado Teste', ['10:00']), a_old: med('Ana Antigo Teste', ['11:00']) };
  banco['auaulandia/medicacao-agenda/' + KPR.ana + '/_ts'] = 1;
  const E = { r_ana: est(PR.ana, { refKey: 'Ana Teste__Edu Teste', entrada: '2026-12-18', saida: '2026-12-23', medicacao: [{ nome: 'Ana Confirmado Teste', agendaId: 'a_ok' }] }) };
  return { peludinhos: [PR.ana], estadias: E, banco, papel: 'plantonista', planilha: [PR.ana.n + ' / ' + PR.ana.tutor + ' / ' + PR.ana.raca] };
}
prova('R-refkey-maiusc', 'QA6128v4-03 (Q10), AC1: refKey da estadia com maiúsculas (dado antigo): o confirmado toca e o antigo não', async () => {
  const { page } = await pagina('rRefM', DIA + 'T09:30:00-03:00', casaRefMaiusc());
  const F = await montarFila(page);
  assert.deepStrictEqual(doFilhot(F, KPR.ana), ['a_ok|10:00']);
});
// QA6128v4-02 (N11): o check-out de ontem à noite (21h30 em São Paulo = 00h30 UTC de hoje): o fim é ontem, no dia do aparelho
const QN = { noite: { n: 'Noite Teste', tutor: 'Quésia Teste', raca: 'SRD' }, cedo: { n: 'Cedo Teste', tutor: 'Rosa Teste', raca: 'SRD' } };
const KQN = {}; Object.keys(QN).forEach((k) => { KQN[k] = KEY(QN[k].n, QN[k].tutor); });
function casaQN() {
  const ag = {};
  ag[KQN.noite] = { n_old: med('Noite Antigo Teste', ['21:00']) }; ag[KQN.noite]['novo_' + ms(DIA + 'T08:00:00') + '_nq'] = med('Noite Lançado Hoje Teste', ['20:00'], { dataInicio: DIA });
  ag[KQN.cedo] = { c_old: med('Cedo Antigo Teste', ['21:00']) }; ag[KQN.cedo]['novo_' + ms(DIA + 'T08:00:00') + '_cq'] = med('Cedo Lançado Hoje Teste', ['20:00'], { dataInicio: DIA });
  const E = {
    q_noite: est(QN.noite, { entrada: '2026-12-15', saida: '2026-12-19', status: 'finalizada', checkout: { ts: ms('2026-12-19T21:30:00'), quem: 'Recepção Teste' }, medicacao: [{ nome: 'Noite Antigo Teste', agendaId: 'n_old' }] }),
    q_cedo: est(QN.cedo, { entrada: '2026-12-15', saida: '2026-12-21', status: 'finalizada', checkout: { ts: ms('2026-12-19T11:00:00'), quem: 'Recepção Teste' }, medicacao: [{ nome: 'Cedo Antigo Teste', agendaId: 'c_old' }] }),
  };
  const banco = {};
  Object.keys(ag).forEach((k) => { banco['auaulandia/medicacao-agenda/' + k + '/itens'] = ag[k]; banco['auaulandia/medicacao-agenda/' + k + '/_ts'] = 1; });
  return { peludinhos: Object.keys(QN).map((k) => QN[k]), estadias: E, banco, papel: 'plantonista', planilha: Object.keys(QN).map((k) => QN[k].n + ' / ' + QN[k].tutor + ' / ' + QN[k].raca) };
}
prova('Q4-checkout-noite', 'QA6128v4-02 (N11, fuso): o check-out de ontem às 21h30 (00h30 UTC de hoje) — o fim é ontem: o lançado hoje toca, o antigo não; idem o check-out de ontem antes da saída combinada (amanhã)', async () => {
  const { page } = await pagina('q4qn', DIA + 'T09:30:00-03:00', casaQN());
  const F = await montarFila(page);
  assert.deepStrictEqual([doFilhot(F, KQN.noite), doFilhot(F, KQN.cedo)], [['novo_' + ms(DIA + 'T08:00:00') + '_nq|20:00'], ['novo_' + ms(DIA + 'T08:00:00') + '_cq|20:00']]);
});
prova('Q4-checkout-noite-utc', 'QA6128v4-02 (fuso, aparelho em UTC às 01h00 de 21/12 = 22h00 de 20/12 em SP): o check-out de 20/12 às 21h30 SP é 21/12 00h30 UTC = hoje no aparelho: «saiu», nada toca', async () => {
  const S = casaQN();
  S.estadias.q_noite.checkout.ts = ms('2026-12-20T21:30:00');
  const { page } = await pagina('q4qnu', '2026-12-21T01:00:00Z', S, 'UTC');
  const r = await avaliar(page, () => zHojeISO());
  const F = await montarFila(page);
  assert.deepStrictEqual([r, doFilhot(F, KQN.noite)], ['2026-12-21', []]);
});

// ================================================================== volta 6 (QA6128v5): o período e o local também são mudança
// QA6128v5-01 (alta): o medDiffAcao não compara o início, o «tomar até», o «uso contínuo», a frequência nem o local da pomada. Mudar só
// isso num remédio da estadia passada, pelo «Salvar agenda» do Plantão, não deixava linha no histórico, e o remédio mudado durante a
// estadia não tocava (no master, toca). A linha agora é a da medDiffAcaoDaTela («Alterou período», «Alterou local»). As provas V6-fim,
// V6-continuo e V6-inicio são as Q5-* do QA da volta 5 (qa6128/v5/t/qa5.test.js), copiadas e reforçadas com o histórico.
function casaFim(extra) {
  const S = casa();
  S.banco['auaulandia/medicacao-agenda/' + K.dolly + '/itens'].col1 = med('Colírio Optvet Teste', ['06:00', '22:00'], Object.assign({ u: 'gota', dataInicio: '2026-11-18', continuo: false, dataFim: '2026-12-19',
    historico: [{ quem: 'Recepção Teste', quando: '18/11 10:00', acao: 'Lançou', ts: ms('2026-11-18T10:00:00') }] }, extra || {}));
  return S;
}
const colItem = (page) => avaliar(page, (k) => window.__banco.ler('auaulandia/medicacao-agenda/' + k + '/itens/col1') || {}, K.dolly);
prova('V6-base', 'QA6128v5-01 (controle): o Colírio da estadia passada que acabou ontem não toca', async () => {
  const { page } = await pagina('v6base', DIA + 'T09:30:00-03:00', casaFim());
  assert.deepStrictEqual(colDe(await montarFila(page)), []);
});
prova('V6-fim-agenda', 'QA6128v5-01: o «Salvar agenda» do Plantão prolongando só o «tomar até» do Colírio (19/12 → 30/12) durante a estadia: a linha «Alterou período» e o Colírio toca (AC3a)', async () => {
  const { page } = await pagina('v6fim', DIA + 'T09:30:00-03:00', casaFim());
  await salvarAgendaMexendo(page, "var f=row.querySelector('[data-c=fim]'); if(!f) throw new Error('sem fim'); f.value='2026-12-30';");
  const h = await histDe(page, K.dolly);
  const it = await colItem(page);
  const F = await montarFila(page);
  assert.deepStrictEqual([it.dataFim, h.col1], ['2026-12-30', ['Lançou', 'Alterou período']], JSON.stringify(h));
  assert.deepStrictEqual(colDe(F), ['col1|06:00', 'col1|22:00'], 'fila: ' + JSON.stringify(doFilhot(F, K.dolly)));
});
prova('V6-continuo-agenda', 'QA6128v5-01: o «Salvar agenda» ligando só o «uso contínuo» do Colírio que acabou ontem: a linha «Alterou período» e o Colírio toca (AC3a)', async () => {
  const { page } = await pagina('v6cont', DIA + 'T09:30:00-03:00', casaFim());
  await salvarAgendaMexendo(page, "var c=row.querySelector('.mag-continuo'); if(!c) throw new Error('sem .mag-continuo'); c.classList.add('on');");
  const h = await histDe(page, K.dolly);
  const it = await colItem(page);
  const F = await montarFila(page);
  assert.deepStrictEqual([it.continuo, h.col1], [true, ['Lançou', 'Alterou período']], JSON.stringify(h));
  assert.deepStrictEqual(colDe(F), ['col1|06:00', 'col1|22:00'], 'fila: ' + JSON.stringify(doFilhot(F, K.dolly)));
});
prova('V6-inicio-agenda', 'QA6128v5-01: o «Salvar agenda» trazendo só o início do Colírio de 25/12 para hoje (20/12): a linha «Alterou período» e o Colírio toca (AC3a)', async () => {
  const { page } = await pagina('v6ini', DIA + 'T09:30:00-03:00', casaFim({ continuo: true, dataFim: '', dataInicio: '2026-12-25' }));
  assert.deepStrictEqual(colDe(await montarFila(page)), [], 'antes');
  await salvarAgendaMexendo(page, "var f=row.querySelector('[data-c=ini]'); if(!f) throw new Error('sem ini'); f.value='2026-12-20';");
  const h = await histDe(page, K.dolly);
  const it = await colItem(page);
  const F = await montarFila(page);
  assert.deepStrictEqual([it.dataInicio, h.col1], ['2026-12-20', ['Lançou', 'Alterou período']], JSON.stringify(h));
  assert.deepStrictEqual(colDe(F), ['col1|06:00', 'col1|22:00'], 'fila: ' + JSON.stringify(doFilhot(F, K.dolly)));
});
prova('V6-freq-agenda', 'QA6128v5-01: o «Salvar agenda» mudando só a frequência do Colírio (todos os dias → só domingo, hoje): a linha «Alterou período» e o Colírio toca (AC3a)', async () => {
  const { page } = await pagina('v6freq', DIA + 'T09:30:00-03:00', casaFim({ continuo: true, dataFim: '' }));
  assert.deepStrictEqual(colDe(await montarFila(page)), [], 'antes: em vigor, mas da estadia passada');
  await salvarAgendaMexendo(page, "var b=row.querySelector('.mag-freq'); if(!b) throw new Error('sem .mag-freq'); b.dataset.freqtipo='dias'; var d=row.querySelector('.mag-diaw[data-dw=dom]'); if(!d) throw new Error('sem dom'); d.classList.add('on');");
  const h = await histDe(page, K.dolly);
  const it = await colItem(page);
  const F = await montarFila(page);
  assert.deepStrictEqual([it.freq, h.col1], [{ tipo: 'dias', dias: ['dom'] }, ['Lançou', 'Alterou período']], JSON.stringify(h));
  assert.deepStrictEqual(colDe(F), ['col1|06:00', 'col1|22:00'], 'fila: ' + JSON.stringify(doFilhot(F, K.dolly)));
});
// salvar SEM mudar nada (o período gravado de jeitos que o formulário escreve diferente) não grava linha e não traz o remédio antigo
prova('V6-sem-mudar-periodo', 'QA6128v5-01 (contra o remédio antigo tocar): o «Salvar agenda» sem mudar nada — «tomar até» em 30/12, os dias fora de ordem («sex, dom, seg»), o «fim» velho guardado com o «uso contínuo» ligado, a frequência «diario» gravada, a pomada com o local — nenhuma linha nova e nada da estadia passada toca', async () => {
  const S = casaFim({ dataFim: '2026-12-30', freq: { tipo: 'dias', dias: ['sex', 'dom', 'seg'] } });
  const it = S.banco['auaulandia/medicacao-agenda/' + K.dolly + '/itens'];
  it.pom = med('Pomada Teste', ['09:00'], { u: 'pomada', q: '', local: 'orelha direita', continuo: true, dataFim: '2026-12-01', freq: { tipo: 'diario', dias: [] }, dataInicio: '2026-11-18',
    historico: [{ quem: 'Recepção Teste', quando: '18/11 10:00', acao: 'Lançou', ts: ms('2026-11-18T10:00:00') }] });
  const { page } = await pagina('v6sem', DIA + 'T09:30:00-03:00', S);
  assert.deepStrictEqual(doFilhot(await montarFila(page), K.dolly), ['zen1|08:00'], 'antes');
  await salvarAgendaMexendo(page, '');
  const h = await histDe(page, K.dolly);
  assert.deepStrictEqual([h.col1, h.pom], [['Lançou'], ['Lançou']], JSON.stringify(h));
  assert.deepStrictEqual(doFilhot(await montarFila(page), K.dolly), ['zen1|08:00'], 'depois');
});
// o local da pomada (fmedFrase mostra, o medDiffAcao não compara): pela Ficha e pelo Plantão
function casaPomada() {
  const S = casa(); S.papel = 'gestao';
  S.banco['auaulandia/medicacao-agenda/' + K.dolly + '/itens'].col1 = med('Pomada Otológica Teste', ['21:00'], { u: 'pomada', q: '', local: 'orelha direita', dataInicio: '2026-11-18',
    continuo: false, dataFim: '2026-12-19', historico: [{ quem: 'Recepção Teste', quando: '18/11 10:00', acao: 'Lançou', ts: ms('2026-11-18T10:00:00') }] });
  return S;
}
prova('V6-local-ficha', 'QA6128v5-01: o «Salvar medicamentos» da Ficha mudando o local da pomada da estadia passada e prolongando o «tomar até»: a linha «Alterou período, local (ficha)» e a pomada toca (AC3b)', async () => {
  const { page } = await pagina('v6locF', DIA + 'T09:30:00-03:00', casaPomada());
  await fichaMexendo(page, "var l=row.querySelector('[data-c=local]'); if(!l) throw new Error('sem local'); l.value='orelha esquerda'; var f=row.querySelector('[data-c=fim]'); if(!f) throw new Error('sem fim'); f.value='2026-12-30';");
  const h = await histDe(page, K.dolly);
  const it = await colItem(page);
  const F = await montarFila(page);
  assert.deepStrictEqual([it.local, it.dataFim, h.col1], ['orelha esquerda', '2026-12-30', ['Lançou', 'Alterou período, local (ficha)']], JSON.stringify(h));
  assert.deepStrictEqual(colDe(F), ['col1|21:00'], 'fila: ' + JSON.stringify(doFilhot(F, K.dolly)));
});
prova('V6-local-agenda', 'QA6128v5-01: o «Salvar agenda» mudando só o local da pomada em vigor da estadia passada: a linha «Alterou local» e a pomada toca (AC3a)', async () => {
  const S = casaPomada(); S.papel = 'plantonista'; S.banco['auaulandia/medicacao-agenda/' + K.dolly + '/itens'].col1.continuo = true;
  const { page } = await pagina('v6locA', DIA + 'T09:30:00-03:00', S);
  assert.deepStrictEqual(colDe(await montarFila(page)), [], 'antes');
  await salvarAgendaMexendo(page, "var l=row.querySelector('[data-c=local]'); if(!l) throw new Error('sem local'); l.value='orelha esquerda';");
  const h = await histDe(page, K.dolly);
  const F = await montarFila(page);
  assert.deepStrictEqual(h.col1, ['Lançou', 'Alterou local'], JSON.stringify(h));
  assert.deepStrictEqual(colDe(F), ['col1|21:00'], 'fila: ' + JSON.stringify(doFilhot(F, K.dolly)));
});
// a Ficha com SÓ o período mudado: o resumo (fmedResumo, como no master) não vê a data, diz «Nada mudou» e não grava nada — o remédio
// no banco é o mesmo, e continua fora (o mesmo resultado que o master daria, sem nada gravado). É por isso que a Q5-fim-ficha do QA não
// conseguia salvar a data.
prova('V6-fim-ficha', 'QA6128v5-01 (controle): a Ficha com só o «tomar até» mudado diz «Nada mudou» e não grava nada na agenda', async () => {
  const S = casaFim(); S.papel = 'gestao';
  const { page } = await pagina('v6fimF', DIA + 'T09:30:00-03:00', S);
  const st = await avaliar(page, async () => {
    pelAtual = PELUDINHOS.filter((p) => p.n === 'Dolly Teste')[0];
    ['fmedItens', 'fmed-status'].forEach((id) => { if (!document.getElementById(id)) { const d = document.createElement('div'); d.id = id; document.body.appendChild(d); } });
    zPergunta = function () { return Promise.resolve(true); };
    FMED_KEY = ''; fmedRender(); await new Promise((ok) => setTimeout(ok, 800));
    const f = document.querySelector('#fmedItens .magitem[data-id="col1"] [data-c=fim]'); if (!f) return 'sem a linha';
    f.value = '2026-12-30'; window.__banco.log.gravacoes.length = 0;
    await fmedSalvar(); await new Promise((ok) => setTimeout(ok, 800));
    return [(document.getElementById('fmed-status') || {}).textContent || '', window.__banco.log.gravacoes.filter((g) => String(g.path).indexOf('auaulandia/medicacao-agenda') === 0).length];
  });
  assert.deepStrictEqual(st, ['Nada mudou — não havia o que salvar.', 0]);
  assert.deepStrictEqual([(await colItem(page)).dataFim, colDe(await montarFila(page))], ['2026-12-19', []]);
});
prova('V6-u-diff', 'QA6128v5-01: medDiffAcaoDaTela linha a linha — o período e o local contam; o «fim» com o «uso contínuo» ligado, os dias em outra ordem, o «diario» e o «dias» sem dia, a chave que o formulário não manda (o update não apaga) e o local de quem não é pomada não contam; «Criou» fica', async () => {
  const { page } = await casaA();
  const r = await avaliar(page, () => {
    const b = { nome: 'X', q: '1', u: 'gota', horarios: ['08:00'], dataInicio: '2026-11-18', continuo: false, dataFim: '2026-12-19', freq: { tipo: 'dias', dias: ['sex', 'seg'] } };
    const m = (o) => Object.assign({}, b, o);
    const sem = (o, ...cs) => { const x = m(o); cs.forEach((c) => { delete x[c]; }); return x; };
    return [
      medDiffAcaoDaTela(b, m({})),
      medDiffAcaoDaTela(b, m({ dataFim: '2026-12-30' })),
      medDiffAcaoDaTela(b, m({ dataInicio: '2026-12-20' })),
      medDiffAcaoDaTela(b, sem({ continuo: true }, 'dataFim')),
      medDiffAcaoDaTela(m({ continuo: true, dataFim: '2026-12-01' }), sem({ continuo: true }, 'dataFim')),
      medDiffAcaoDaTela(b, m({ freq: { tipo: 'dias', dias: ['seg', 'sex'] } })),
      medDiffAcaoDaTela(b, m({ freq: { tipo: 'alternado', dias: [] } })),
      medDiffAcaoDaTela(m({ freq: { tipo: 'diario', dias: [] } }), sem({}, 'freq')),
      medDiffAcaoDaTela(m({ freq: { tipo: 'dias', dias: [] } }), sem({}, 'freq')),
      medDiffAcaoDaTela(b, sem({}, 'dataInicio', 'freq', 'dataFim')),   // volta 7: o formulário mostrava as três; vir sem elas é a pessoa apagando (na dúvida, toca)
      medDiffAcaoDaTela(b, m({ q: '2', dataFim: '2026-12-30' })),
      medDiffAcaoDaTela(m({ u: 'pomada', q: '', local: 'orelha' }), m({ u: 'pomada', q: '', local: 'pata' })),
      medDiffAcaoDaTela(m({ local: 'orelha' }), m({ local: 'pata' })),
      medDiffAcaoDaTela(null, m({})),
      medDiffAcaoDaTela(b, m({ estoque: { modo: 'contavel', inicial: 5 }, dataFim: '2026-12-30' })),
      // sem frequência no banco e «todos os dias» (ou «dias» sem dia) no lado novo: o mesmo (M6_08, M6_09)
      medDiffAcaoDaTela(sem({}, 'freq'), m({ freq: { tipo: 'diario', dias: [] } })),
      medDiffAcaoDaTela(sem({}, 'freq'), m({ freq: { tipo: 'dias', dias: [] } })),
      // sem «tomar até», ligar o «uso contínuo» conta (M6_11)
      medDiffAcaoDaTela(m({ dataFim: '' }), m({ dataFim: '', continuo: true })),
    ];
  });
  assert.deepStrictEqual(r, [null, 'Alterou período', 'Alterou período', 'Alterou período', null, null, 'Alterou período', null, null, 'Alterou período',
    'Alterou dose, período', 'Alterou local', null, 'Criou', 'Alterou estoque, período', null, null, 'Alterou período']);
  // a linha «Alterou período» (e «… estoque, período») conta como mudança na leitura
  const L = await avaliar(page, () => [medLinhaNaoMuda('Alterou período'), medLinhaNaoMuda('Alterou período (ficha)'), medLinhaNaoMuda('Alterou estoque, período'), medLinhaNaoMuda('Alterou local (ficha)')]);
  assert.deepStrictEqual(L, [false, false, false, false]);
});
// QA6128v5-02 (W01): a mudança DE VERDADE de um horário, com o mesmo número de horários, não pode virar «a hora do banco»
prova('V6-hora-agenda', 'QA6128v5-02: o «Salvar agenda» mudando um horário que ainda não passou (22:00 → 23:00) do Colírio da estadia passada: a hora nova fica gravada, a linha da mudança vai para o histórico e o Colírio toca às 23:00', async () => {
  const { page } = await pagina('v6hora', DIA + 'T09:30:00-03:00', casa());
  await salvarAgendaMexendo(page, "var hs=row.querySelectorAll('[data-c=h]'); var a=Array.from(hs).filter(function(x){ return /22/.test(x.value); })[0]; if(!a) throw new Error('sem 22:00'); a.value='23:00';");
  const h = await histDe(page, K.dolly);
  const it = await colItem(page);
  const F = await montarFila(page);
  assert.deepStrictEqual([it.horarios, h.col1], [['06:00', '10:00', '14:00', '23:00'], ['Lançou', 'Alterou horário']], JSON.stringify(h));
  assert.ok(colDe(F).indexOf('col1|23:00') >= 0 && colDe(F).indexOf('col1|22:00') < 0, 'fila: ' + JSON.stringify(doFilhot(F, K.dolly)));
});
prova('V6-hora-legado', 'QA6128v5-02: o Colírio antigo gravado com «6:00, 22:00» mudando 6:00 → 07:00 às 09:30 (já passou: troca por datas, começa amanhã): a linha «Horário mudou de 6:00, 22:00 para …» vai para o histórico e o Colírio toca hoje às 22:00', async () => {
  const { page } = await pagina('v6horaL', DIA + 'T09:30:00-03:00', casaLegado());
  await salvarAgendaMexendo(page, "var hs=row.querySelectorAll('[data-c=h]'); var a=Array.from(hs).filter(function(x){ return /^0?6/.test(x.value); })[0]; if(!a) throw new Error('sem 6:00'); a.value='07:00';");
  const it = await itensDe(page, K.dolly);
  const F = await montarFila(page);
  const ult = ((it.col1 || {}).historico || []).slice(-1)[0] || {};
  assert.ok(/^Horário mudou de 6:00, 22:00 para 07:00, 22:00/.test(String(ult.acao)), 'a linha: ' + JSON.stringify(ult));
  assert.deepStrictEqual(it.col1.horarios, ['6:00', '22:00'], 'hoje continua o horário de antes');
  assert.ok(colDe(F).indexOf('col1|22:00') >= 0, 'fila: ' + JSON.stringify(doFilhot(F, K.dolly)));
});
// QA6128v5-03 (W08): a estadia vencida há DOIS dias (saída anteontem, sem baixa) é «aguardando», como a de 5 dias: nada da lista toca
const PV = { duda: { n: 'Duda Vencida Teste', tutor: 'Téo Teste', raca: 'SRD' } };
const KPV = { duda: KEY(PV.duda.n, PV.duda.tutor) };
function casaVencida2() {
  const banco = {};
  banco['auaulandia/medicacao-agenda/' + KPV.duda + '/itens'] = { d1: med('Duda Remédio Teste', ['10:00']), d2: med('Duda Antigo Teste', ['10:10']) };
  banco['auaulandia/medicacao-agenda/' + KPV.duda + '/_ts'] = 1;
  const E = { e_duda: est(PV.duda, { entrada: '2026-12-14', saida: '2026-12-18', medicacao: [{ nome: 'Duda Remédio Teste', agendaId: 'd1' }] }) };
  return { peludinhos: [PV.duda], estadias: E, banco, papel: 'plantonista', planilha: [PV.duda.n + ' / ' + PV.duda.tutor + ' / ' + PV.duda.raca] };
}
prova('V6-vencida-2dias', 'QA6128v5-03, AC11: a saída era anteontem (18/12) e ninguém deu baixa: nada da lista toca, e a ficha diz a frase das datas e «Aguardando check-in»', async () => {
  const { page } = await pagina('v6venc2', DIA + 'T09:30:00-03:00', casaVencida2());
  assert.deepStrictEqual(doFilhot(await montarFila(page), KPV.duda), []);
  await tocarHospede(page, PV.duda.n);
  const f = await lerFicha(page);
  assert.match(f.mag, /A saída de Duda Vencida Teste era 18\/12: confira as datas em Hóspedes\./);
  assert.match(f.mag, /Aguardando check-in — da última vez tomava: /);
  assert.deepStrictEqual(f.dei, []);
});

// ================================================================== volta 7 (QA6128v6): o item INTEIRO, e não uma lista de campos
// QA6128v6-01 (alta): a volta 6 comparava uma lista de campos (a do medDiffAcao, mais o período e o local), e o «tomar até» não contava
// com o «uso contínuo» ligado. O formulário não manda continuo:false e o update não apaga a chave: desligar o «uso contínuo» e pôr
// «tomar até» 27/12 deixava o banco com continuo:true e dataFim 27/12, sem linha nenhuma, e o remédio mudado durante a estadia não
// tocava. A medDiffAcaoDaTela agora compara o item inteiro (o do banco × o que fica no banco), pela medNormItemInteiro, com uma lista
// fechada de chaves de controle de fora. As provas V7-matriz-* passam por CADA chave que cada porta pode mudar (e pelo dado antigo
// salvo sem mudar nada), pela tela de verdade.
const v7Lancou = () => [{ quem: 'Recepção Teste', quando: '18/11 10:00', acao: 'Lançou', ts: ms('2026-11-18T10:00:00') }];
const v7Base = (extra) => med('Colírio Optvet Teste', ['06:00', '22:00'], Object.assign({ u: 'gota', dataInicio: '2026-11-18', continuo: true, historico: v7Lancou() }, extra || {}));
const v7Zen = () => med('Zenrelia Teste', ['08:00'], { dataInicio: '2026-11-01' });
// a agenda da Dolly volta ao começo (o Colírio da estadia passada, em vigor, e o Zenrelia confirmado no check-in)
const v7Repor = (page, item) => avaliar(page, (a) => { window.__banco.poe('auaulandia/medicacao-agenda/' + a.k + '/itens', { col1: a.item, zen1: a.zen }); }, { k: K.dolly, item, zen: v7Zen() });
const v7Sem = (o, ...cs) => { const x = Object.assign({}, o); cs.forEach((c) => { delete x[c]; }); return x; };
const BOTAO = (sel, txt) => "var b=Array.from(row.querySelectorAll('" + sel + "')).filter(function(x){ return x.textContent.trim()==='" + txt + "'; })[0]; if(!b) throw new Error('sem o botão " + txt + "'); b.click();";
const VALOR = (c, v) => "var e=row.querySelector('[data-c=" + c + "]'); if(!e) throw new Error('sem " + c + "'); e.value='" + v + "';";
const QUANDO = (campo, v) => "var q=row.querySelector('.mag-quando'); if(!q) throw new Error('sem .mag-quando'); q.dataset." + campo + "='" + v + "';";
const CONT = (on) => "var c=row.querySelector('.mag-continuo'); if(!c) throw new Error('sem .mag-continuo'); c.classList." + (on ? 'add' : 'remove') + "('on');";
const FREQ = (tipo, dias) => "var b=row.querySelector('.mag-freq'); if(!b) throw new Error('sem .mag-freq'); b.dataset.freqtipo='" + tipo + "';" + (dias || []).map((d) => "var d=row.querySelector('.mag-diaw[data-dw=" + d + "]'); d.classList.add('on');").join('');
const POMADA = { u: 'pomada', q: '', local: 'orelha direita', horarios: ['21:00'] };
const QJ = { quando: { min: 30, ref: 'jantar', rel: 'antes' }, derivado_de: 'quando', horarios: ['18:00'] };
const FIM = { continuo: false, dataFim: '2026-12-25' };
const DOM = { freq: { tipo: 'dias', dias: ['dom'] } };
// [chave, o que muda, o item de antes (a mais do v7Base), o que a pessoa faz na linha, a linha que o Plantão grava, toca?]
const V7_PLANTAO = [
  ['nome', 'o nome', {}, VALOR('m', 'Colírio Outro Teste'), 'Alterou dose', true],
  ['q', 'a quantidade', {}, VALOR('q', '2'), 'Alterou dose', true],
  ['u', 'a medida', {}, BOTAO('.medunits button', 'ml'), 'Alterou dose', true],
  ['horarios', 'um horário (22:00 → 23:00)', {}, "var a=Array.from(row.querySelectorAll('[data-c=h]')).filter(function(x){ return x.value==='22:00'; })[0]; a.value='23:00';", 'Alterou horário', true],
  ['tipo', 'medicamento → suplemento', {}, BOTAO('.mag-tipo button', 'Suplemento'), 'Alterou outros dados', true],
  ['origem', 'a origem (receita da vet)', {}, "row.querySelector('.mag-origem button[data-o=vet]').click();", 'Alterou origem', true],
  ['obs', 'a observação', {}, VALOR('obs', 'Com comida Teste'), 'Alterou observação', true],
  ['obs', 'a observação apagada', { obs: 'Antes Teste' }, VALOR('obs', ''), 'Alterou observação', true],
  ['motivo', 'o para quê', {}, VALOR('motivo', 'olho seco Teste'), 'Alterou para quê', true],
  ['quando.min', '30 → 15 min antes do jantar', QJ, QUANDO('min', '15'), 'Alterou horário, quando dar', true],
  ['quando.rel', 'antes → depois do jantar', QJ, QUANDO('rel', 'depois'), 'Alterou horário, quando dar', true],
  ['quando.ref', 'jantar → horário fixo', QJ, QUANDO('ref', 'fixo'), 'Alterou quando dar', true],
  ['dataInicio', 'o início (18/11 → 19/11)', {}, VALOR('ini', '2026-11-19'), 'Alterou período', true],
  ['dataInicio', 'o início apagado', {}, VALOR('ini', ''), 'Alterou período', true],
  ['dataFim', 'o «tomar até» (25/12 → 30/12)', FIM, VALOR('fim', '2026-12-30'), 'Alterou período', true],
  ['dataFim', 'o «tomar até» apagado', FIM, VALOR('fim', ''), 'Alterou período', true],
  ['continuo', 'o «uso contínuo» ligado', FIM, CONT(true), 'Alterou período', true],
  ['continuo+dataFim', 'o «uso contínuo» desligado e «tomar até» 27/12 (QA6128v6-01)', {}, CONT(false) + VALOR('fim', '2026-12-27'), 'Alterou período', true],
  ['continuo', 'o «uso contínuo» desligado, sem «tomar até»', {}, CONT(false), 'Alterou período', true],
  ['freq', 'todos os dias → só domingo (hoje)', {}, FREQ('dias', ['dom']), 'Alterou período', true],
  ['freq', 'todos os dias → dia sim, dia não', {}, FREQ('alternado'), 'Alterou período', true],
  ['freq.dias', 'domingo → domingo e segunda', DOM, FREQ('dias', ['seg']), 'Alterou período', true],
  ['freq', 'só domingo → todos os dias', DOM, FREQ('diario'), 'Alterou período', true],
  ['local', 'o local da pomada', POMADA, VALOR('local', 'orelha esquerda'), 'Alterou local', true],
  ['estoque.inicial', 'quantas unidades vieram (decisão da volta 2: o estoque sozinho não é receita, não toca)', {}, VALOR('einicial', '20'), 'Alterou estoque', false],
  ['estoque.modo', 'contável → pote (idem)', {}, "row.querySelector('.mag-est-modo button[data-modo=naocontavel]').click();", 'Alterou estoque', false],
];
const V7_FICHA = [
  ['nome', 'o nome', {}, VALOR('m', 'Colírio Outro Teste'), 'Alterou dose (ficha)', true],
  ['q', 'a quantidade', {}, VALOR('q', '2'), 'Alterou dose (ficha)', true],
  ['u', 'a medida', {}, BOTAO('.medunits button', 'ml'), 'Alterou dose (ficha)', true],
  ['horarios', 'um horário (22:00 → 23:00)', {}, "var a=Array.from(row.querySelectorAll('[data-c=h]')).filter(function(x){ return x.value==='22:00'; })[0]; a.value='23:00';", 'Alterou horário (ficha)', true],
  ['motivo', 'o para quê', {}, VALOR('motivo', 'olho seco Teste'), 'Alterou para quê (ficha)', true],
  ['quando.min', '30 → 15 min antes do jantar', QJ, QUANDO('min', '15'), 'Alterou horário, quando dar (ficha)', true],
  ['local', 'o local da pomada', POMADA, VALOR('local', 'orelha esquerda'), 'Alterou local (ficha)', true],
  ['dose+dataFim', 'a quantidade e o «tomar até» juntos', FIM, VALOR('q', '2') + VALOR('fim', '2026-12-30'), 'Alterou dose, período (ficha)', true],
  ['tipo+nome', 'o nome e o tipo juntos', {}, VALOR('m', 'Colírio Outro Teste') + BOTAO('.mag-tipo button', 'Suplemento'), 'Alterou dose, outros dados (ficha)', true],
  // a Ficha (o resumo fmedResumo, como no master) não vê estes campos sozinhos: diz «Nada mudou» e não grava nada (QA6128v6-04)
  ['obs', 'a observação', {}, VALOR('obs', 'Com comida Teste'), null, false],
  ['tipo', 'medicamento → suplemento', {}, BOTAO('.mag-tipo button', 'Suplemento'), null, false],
  ['origem', 'a origem', {}, "row.querySelector('.mag-origem button[data-o=vet]').click();", null, false],
  ['dataInicio', 'o início', {}, VALOR('ini', '2026-11-19'), null, false],
  ['dataFim', 'o «tomar até»', FIM, VALOR('fim', '2026-12-30'), null, false],
  ['continuo', 'o «uso contínuo» ligado', FIM, CONT(true), null, false],
  ['continuo+dataFim', 'o «uso contínuo» desligado e «tomar até» 27/12', {}, CONT(false) + VALOR('fim', '2026-12-27'), null, false],
  ['freq', 'todos os dias → só domingo', {}, FREQ('dias', ['dom']), null, false],
  ['estoque.inicial', 'quantas unidades vieram', {}, VALOR('einicial', '20'), null, false],
];
// o «Salvar agenda» do Plantão com a ficha da Dolly já aberta (abrir o cartão 25 vezes seguidas trava a tela de teste): a agenda é
// lida de novo do banco (a mesma carregarAgendaMed de quando se abre a ficha) e salva pela tela
async function v7Plantao(page, mexer) {
  const aberta = await avaliar(page, () => document.getElementById('hosp-ficha').style.display === 'block' && (currentHosp || {}).nome === 'Dolly Teste');
  if (!aberta) await tocarHospede(page, 'Dolly Teste');
  const e1 = await avaliar(page, async (mx) => {
    aplicarLogin({ monId: 'teste-gestao', pessoa: 'Gestão Teste', nome: 'Gestão', role: 'gestao' });
    try {
      carregarMedAgenda(); await new Promise((ok) => setTimeout(ok, 500));
      renderMedAgenda(); await new Promise((ok) => setTimeout(ok, 300));
      const row = document.querySelector('#magItens .magitem[data-id="col1"]'); if (!row) return 'sem a linha col1';
      (new Function('row', mx))(row);
      const p = salvarMedAgenda(); if (p && p.then) await p;
    } catch (e) { return 'ERRO ' + e.message; }
    await new Promise((ok) => setTimeout(ok, 1500));
    return '';
  }, mexer);
  assert.strictEqual(e1, '');
  await page.clock.fastForward(4000); await esperar(300);
  await semAlarme(page);
}
async function v7Matriz(page, casos, porta) {
  const out = [];
  for (const [chave, oque, antes, mexer, linha, toca] of casos) {
    await v7Repor(page, v7Base(antes));
    let st = '';
    if (porta === 'ficha') {
      st = await avaliar(page, async (mx) => {
        try {
          pelAtual = PELUDINHOS.filter((p) => p.n === 'Dolly Teste')[0];
          ['fmedItens', 'fmed-status'].forEach((id) => { if (!document.getElementById(id)) { const d = document.createElement('div'); d.id = id; document.body.appendChild(d); } });
          zPergunta = function () { return Promise.resolve(true); };
          FMED_KEY = ''; fmedRender(); await new Promise((ok) => setTimeout(ok, 800));
          const row = document.querySelector('#fmedItens .magitem[data-id="col1"]'); if (!row) return 'sem a linha';
          (new Function('row', mx))(row);
          await fmedSalvar(); await new Promise((ok) => setTimeout(ok, 1500));
          return (document.getElementById('fmed-status') || {}).textContent || '';
        } catch (e) { return 'ERRO ' + e.message; }
      }, mexer);
      await page.clock.fastForward(4000); await esperar(300);
    } else {
      await v7Plantao(page, mexer);
    }
    const h = (await histDe(page, K.dolly)).col1 || [];
    const F = await montarFila(page);
    out.push([chave, oque, h.slice(1), colDe(F).length > 0, /ERRO|sem a linha|Não consegui|✋/.test(st) ? st : (/Nada mudou/.test(st) ? 'Nada mudou' : '')]);
  }
  console.log('      [' + porta + '] ' + out.map((o) => o[0] + ' (' + o[1] + '): ' + (o[2].join(' | ') || (o[4] || 'nenhuma linha')) + (o[3] ? ' · TOCA' : ' · não toca')).join('\n      [' + porta + '] '));
  return out;
}
prova('V7-matriz-agenda', 'QA6128v6-01 (a matriz): o Plantão «Salvar agenda» mudando SÓ uma chave do Colírio da estadia passada (em vigor), uma de cada vez — nome, quantidade, medida, horário, tipo, origem, observação (também apagada), para quê, o «quando» (min, antes/depois, horário fixo), início (também apagado), «tomar até» (também apagado), «uso contínuo» (ligado; desligado com e sem «tomar até»), frequência (dias, dia sim dia não, outros dias, de volta a todos os dias), local da pomada e estoque: grava a linha e toca (o estoque sozinho grava «Alterou estoque» e não toca, decisão da volta 2)', async () => {
  const { page } = await pagina('v7mA', DIA + 'T09:30:00-03:00', casa());
  const r = await v7Matriz(page, V7_PLANTAO, 'agenda');
  assert.deepStrictEqual(r.map((o) => [o[0], o[1], o[2], o[3], o[4]]), V7_PLANTAO.map((c) => [c[0], c[1], [c[4]], c[5], '']));
});
prova('V7-matriz-ficha', 'QA6128v6-01 (a matriz): a Ficha › Medicamentos «Salvar medicamentos» mudando SÓ uma chave — nome, quantidade, medida, horário, para quê, «quando», local da pomada (e a dose com o «tomar até», o nome com o tipo): grava a linha «(ficha)» e toca; observação, tipo, origem, início, «tomar até», «uso contínuo», frequência e estoque SOZINHOS: a Ficha diz «Nada mudou» e não grava nada (como no master; QA6128v6-04)', async () => {
  const S = casa(); S.papel = 'gestao';
  const { page } = await pagina('v7mF', DIA + 'T09:30:00-03:00', S);
  const r = await v7Matriz(page, V7_FICHA, 'ficha');
  assert.deepStrictEqual(r.map((o) => [o[0], o[1], o[2], o[3], o[4]]), V7_FICHA.map((c) => [c[0], c[1], c[4] ? [c[4]] : [], c[5], c[4] ? '' : 'Nada mudou']));
});
// a matriz ao contrário: cada forma de dado antigo, salva SEM mudar nada — nenhuma linha e não toca (o Colírio está em vigor: se a
// comparação visse mudança, ele tocaria)
const V7_LEGADO = [
  ['a hora sem o zero («6:00, 22:00»)', { horarios: ['6:00', '22:00'] }],
  ['o «quando» com as chaves na ordem do banco ({min, ref, rel})', QJ],
  ['o «quando» sem o min (o formulário mostra 45)', { quando: { ref: 'jantar', rel: 'antes' }, derivado_de: 'quando', horarios: ['17:45'] }],
  ['o «quando» sem o derivado_de', { quando: { ref: 'jantar', rel: 'antes', min: 30 }, horarios: ['18:00'] }],
  ['o estoque {}', { estoque: {} }],
  ['o estoque com os contadores das doses', { estoque: { modo: 'contavel', inicial: 20, restante: 12, contados: { d1: 1 }, devolvidos: { d0: 1 } } }],
  ['o «uso contínuo» com um «tomar até» velho', { continuo: true, dataFim: '2026-12-01' }],
  ['a frequência «diario» gravada', { freq: { tipo: 'diario', dias: [] } }],
  ['a frequência «dias» sem dia', { freq: { tipo: 'dias', dias: [] } }],
  ['os dias fora de ordem («sex, dom, seg»)', { freq: { tipo: 'dias', dias: ['sex', 'dom', 'seg'] } }],
  ['o «dia sim, dia não» sem a lista de dias', { freq: { tipo: 'alternado' } }],
  ['o dia da semana que nenhum botão conhece («Dom»)', { freq: { tipo: 'dias', dias: ['Dom'] } }],
  ['o local numa gota (não é pomada)', { local: 'olho direito' }],
  ['a pomada com a quantidade antiga guardada', { u: 'pomada', q: '1', local: 'orelha direita', horarios: ['21:00'] }],
  ['os campos vazios gravados (observação, para quê, «tomar até»)', { obs: '', motivo: '', dataFim: '' }],
  ['sem tipo e sem origem', '__sem_tipo_origem'],
  ['o tipo com maiúscula («Medicamento»)', { tipo: 'Medicamento' }],
  ['o início fora do formato de data («18/11/2026»)', { dataInicio: '18/11/2026' }],
  ['o «uso contínuo» como texto («true»)', { continuo: 'true' }],
];
prova('V7-legado-sem-mudar', 'QA6128v6-01 (a matriz ao contrário): o «Salvar agenda» sem mudar nada, com cada forma de dado antigo — hora sem o zero, ordem das chaves do «quando», sem o min, sem o derivado_de, estoque {}, os contadores do estoque, «uso contínuo» com «tomar até», «diario», «dias» sem dia, dias fora de ordem, «dia sim, dia não» sem dias, «Dom», local em quem não é pomada, a pomada com quantidade, campo vazio × ausente, sem tipo e origem, tipo com maiúscula, início fora do formato e «uso contínuo» como texto: nenhuma linha, e o Colírio (em vigor, da estadia passada) não toca', async () => {
  const { page } = await pagina('v7leg', DIA + 'T09:30:00-03:00', casa());
  const out = [];
  for (const [oque, extra] of V7_LEGADO) {
    const item = extra === '__sem_tipo_origem' ? v7Sem(v7Base(), 'tipo', 'origem') : v7Base(extra);
    await v7Repor(page, item);
    await v7Plantao(page, '');
    const h = (await histDe(page, K.dolly)).col1 || [];
    out.push([oque, h.slice(1), colDe(await montarFila(page))]);
  }
  console.log('      [legado] ' + out.map((o) => o[0] + ': ' + (o[1].join(' | ') || 'nenhuma linha') + (o[2].length ? ' · TOCA' : ' · não toca')).join('\n      [legado] '));
  assert.deepStrictEqual(out, V7_LEGADO.map((c) => [c[0], [], []]));
});
prova('V7-legado-ficha', 'QA6128v6-01 (a matriz ao contrário, pela Ficha): o dado antigo com a hora sem o zero (a Ficha salva: o resumo vê «6:00» × «06:00») e, junto, estoque {}, «uso contínuo» com «tomar até» velho, dias fora de ordem, observação vazia, local numa gota e sem tipo; e a pomada com a quantidade antiga: nenhuma linha, e não toca', async () => {
  const S = casa(); S.papel = 'gestao';
  const { page } = await pagina('v7legF', DIA + 'T09:30:00-03:00', S);
  const casos = [
    ['a hora sem o zero e o resto', v7Sem(v7Base({ horarios: ['6:00', '22:00'], estoque: {}, continuo: true, dataFim: '2026-12-01', freq: { tipo: 'dias', dias: ['sex', 'dom', 'seg', 'ter', 'qua', 'qui', 'sab'] }, obs: '', local: 'olho direito' }), 'tipo')],
    ['a pomada com a quantidade antiga e a hora sem o zero', v7Base({ u: 'pomada', q: '1', local: 'orelha direita', horarios: ['9:00'] })],
  ];
  const out = [];
  for (const [oque, item] of casos) {
    await v7Repor(page, item);
    await fichaMexendo(page, '');
    const h = (await histDe(page, K.dolly)).col1 || [];
    out.push([oque, h.slice(1), colDe(await montarFila(page))]);
  }
  assert.deepStrictEqual(out, casos.map((c) => [c[0], [], []]));
});
prova('V7-continuo-desliga', 'QA6128v6-01 (a Q6-continuo-desliga do QA, reforçada): o «Salvar agenda» desligando o «uso contínuo» do Colírio em vigor da estadia passada e pondo «tomar até» 27/12: o banco fica com continuo:true e dataFim 27/12 (o update não apaga), a linha «Alterou período» vai para o histórico e o Colírio toca', async () => {
  const { page } = await pagina('v7cd', DIA + 'T09:30:00-03:00', casaFim({ continuo: true, dataFim: '' }));
  assert.deepStrictEqual(colDe(await montarFila(page)), [], 'antes');
  await salvarAgendaMexendo(page, CONT(false) + VALOR('fim', '2026-12-27'));
  const h = await histDe(page, K.dolly); const it = await colItem(page); const F = await montarFila(page);
  assert.deepStrictEqual([it.continuo, it.dataFim, h.col1], [true, '2026-12-27', ['Lançou', 'Alterou período']], JSON.stringify(h));
  assert.deepStrictEqual(colDe(F), ['col1|06:00', 'col1|22:00'], 'fila: ' + JSON.stringify(doFilhot(F, K.dolly)));
});
// QA6128v6-02 (X12): a linha do histórico com o ts de verdade — 22h30 da véspera da entrada (já o dia seguinte em UTC) não conta; 0h10
// do dia da entrada conta; e o mesmo pelos milissegundos do id. A prova Q6c-ts-vespera do QA, copiada.
prova('V7-ts-vespera', 'QA6128v6-02 (X12, AC12): a linha com ts das 22h30 de 17/12 (São Paulo) não conta para a entrada 18/12; a das 00h10 de 18/12 conta; o mesmo pelos milissegundos do id', async () => {
  const { page } = await casaA();
  const r = await avaliar(page, () => {
    const it = (iso) => ({ nome: 'X', q: '1', u: 'gota', horarios: ['08:00'], continuo: true, dataInicio: '2026-11-18', historico: [{ quem: 'R', quando: '18/11 10:00', acao: 'Lançou', ts: new Date('2026-11-18T10:00:00-03:00').getTime() }, { quem: 'G', quando: '', acao: 'Alterou período', ts: new Date(iso).getTime() }] });
    const ctx = { modo: 'lista', lista: [], entrada: '2026-12-18', hoje: '2026-12-20' };
    return [medValeNaEstadia(it('2026-12-17T22:30:00-03:00'), 'col1', ctx, {}), medValeNaEstadia(it('2026-12-18T00:10:00-03:00'), 'col1', ctx, {}),
      medValeNaEstadia({ nome: 'Y', q: '1', u: 'gota', horarios: ['08:00'], continuo: true }, 'novo_' + new Date('2026-12-17T22:30:00-03:00').getTime() + '_q6', ctx, {}),
      medValeNaEstadia({ nome: 'Y', q: '1', u: 'gota', horarios: ['08:00'], continuo: true }, 'novo_' + new Date('2026-12-18T00:10:00-03:00').getTime() + '_q6', ctx, {})];
  });
  assert.deepStrictEqual(r, [false, true, false, true]);
});
prova('V7-u-diff', 'QA6128v6-01 e 06: medDiffAcaoDaTela pelo item inteiro — o «tomar até» com o «uso contínuo» ligado conta; a chave sem rótulo é «outros dados»; a frequência inteira entra (um campo a mais muda); de fora só o histórico, o informado_por, o derivado_de e os contadores do estoque; vazio é ausente; o que a pessoa desligou ou apagou no período conta', async () => {
  const { page } = await casaA();
  const r = await avaliar(page, () => {
    const b = { nome: 'X', q: '1', u: 'gota', horarios: ['08:00'], tipo: 'medicamento', origem: 'tutor', dataInicio: '2026-11-18', continuo: true, historico: [{ acao: 'Lançou' }] };
    const m = (o) => Object.assign({}, b, o);
    const sem = (o, ...cs) => { const x = m(o); cs.forEach((c) => { delete x[c]; }); return x; };
    return [
      medDiffAcaoDaTela(b, sem({ dataFim: '2026-12-27' }, 'continuo')),                                  // 0 QA6128v6-01: o banco fica continuo:true, dataFim 27/12
      medDiffAcaoDaTela(b, m({})),                                                                         // 1 nada
      medDiffAcaoDaTela(b, m({ tipo: 'suplemento' })),                                                     // 2 sem rótulo próprio
      medDiffAcaoDaTela(b, m({ xyz: 'novo' })),                                                            // 3 a chave que ninguém conhece também conta
      medDiffAcaoDaTela(b, m({ q: '2', tipo: 'suplemento' })),                                             // 4 a ordem dos rótulos
      medDiffAcaoDaTela(b, m({ historico: [{ acao: 'Lançou' }, { acao: 'Outra' }], informado_por: { ts: 1 }, derivado_de: 'quando' })),  // 5 de fora
      medDiffAcaoDaTela(m({ estoque: { modo: 'contavel', inicial: 20, restante: 20 } }), m({ estoque: { modo: 'contavel', inicial: 20, restante: 12, contados: { a: 1 } } })),  // 6 o contador: só a linha do medDiffAcao, que não toca
      medDiffAcaoDaTela(m({ freq: { tipo: 'alternado', ref: 'a' } }), m({ freq: { tipo: 'alternado', ref: 'b' } })),                // 7 QA6128v6-06
      medDiffAcaoDaTela(m({ freq: { tipo: 'dias', dias: { 0: 'seg', 1: 'sex' } } }), m({ freq: { tipo: 'dias', dias: ['sex', 'seg'] } })),  // 8 os dias como objeto
      medDiffAcaoDaTela(m({ obs: '', motivo: null, xyz: [], w: {}, k: false }), sem({}, 'origem', 'tipo')),                             // 9 vazio = ausente
      medDiffAcaoDaTela(m({ u: 'pomada', q: '1', local: 'orelha' }), m({ u: 'pomada', q: '', local: 'orelha' })),                       // 10 a pomada com o q antigo
      medDiffAcaoDaTela(m({ continuo: false, dataFim: '2026-12-25' }), sem({ continuo: false }, 'dataFim')),                            // 11 apagou o «tomar até»
      medDiffAcaoDaTela(b, sem({}, 'dataInicio')),                                                                                         // 12 apagou o início
      medDiffAcaoDaTela(m({ freq: { tipo: 'dias', dias: ['dom'] } }), sem({}, 'freq')),                                                  // 13 voltou para todos os dias
      medDiffAcaoDaTela(m({ freq: { tipo: 'dias', dias: ['Dom'] } }), sem({}, 'freq')),                                                  // 14 «Dom» (nenhum botão acende): não
      medDiffAcaoDaTela(m({ dataInicio: '18/11/2026' }), sem({}, 'dataInicio')),                                                         // 15 o início que o calendário não mostra: não
      medDiffAcaoDaTela(m({ continuo: true, dataFim: '2026-12-01' }), m({ continuo: true })),                                            // 16 o fim velho com o «uso contínuo»
      medDiffAcaoDaTela(m({ continuo: true, dataFim: '2026-12-01' }), m({ continuo: true, dataFim: '2026-12-02' })),                     // 17 o fim mudou: conta
      medDiffAcaoDaTela(null, m({})),                                                                                                       // 18
    ];
  });
  assert.deepStrictEqual(r, ['Alterou período', null, 'Alterou outros dados', 'Alterou outros dados', 'Alterou dose, outros dados', null, 'Alterou estoque',
    'Alterou período', null, null, null, 'Alterou período', 'Alterou período', 'Alterou período', null, null, null, 'Alterou período', 'Criou']);
  const L = await avaliar(page, () => [medLinhaNaoMuda('Alterou outros dados'), medLinhaNaoMuda('Alterou outros dados (ficha)'), medLinhaNaoMuda('Alterou estoque')]);
  assert.deepStrictEqual(L, [false, false, true], 'a linha «outros dados» conta; o estoque sozinho continua sem contar');
});

// ================================================================== volta 8 do dev (QA independente, volta 7): as provas Q7-* do QA, copiadas como V8-*
// (QA6128v7-01: a refeição mudada em Configurações; QA6128v7-02: as formas de dado antigo que a tela não mostra), e as V8-* novas
const V8_LEGADO = [
  ['o tipo «Suplemento» com maiúscula', { tipo: 'Suplemento' }],
  ['o tipo «suplemento » com espaço', { tipo: 'suplemento ' }],
  ['a frequência com um campo a mais ({tipo:alternado, desde})', { freq: { tipo: 'alternado', dias: [], desde: '2026-11-18' } }],
  ['os dias com um conhecido e um que nenhum botão acende («seg», «Dom»)', { freq: { tipo: 'dias', dias: ['seg', 'Dom'] } }],
  ['a frequência com um tipo que o formulário não conhece («semanal»)', { freq: { tipo: 'semanal', dias: ['seg'] } }],
  ['a origem que nenhum botão conhece («checkin»)', { origem: 'checkin' }],
  ['o horário escrito («06:00», «noite»)', { horarios: ['06:00', '22:00', 'noite'] }],
  ['o estoque «pote» sem o nível', { estoque: { modo: 'naocontavel' } }],
  ['o estoque com a quantidade como texto («20»)', { estoque: { modo: 'contavel', inicial: '20', restante: 20 } }],
  ['o «uso contínuo» como texto «false»', { continuo: 'false' }],
  ['o «tomar até» no futuro com uso contínuo desligado', { continuo: false, dataFim: '2026-12-30' }],
  ['a observação com espaço sobrando', { obs: ' Com comida Teste ' }],
];
prova('V8-legado-sem-mudar', 'QA6128v7 (a Q7 do QA): o «Salvar agenda» sem mudar nada, com formas de dado antigo que a matriz do dev não tem: nenhuma linha e o Colírio da estadia passada não toca', async () => {
  const { page } = await pagina('v8leg', DIA + 'T09:30:00-03:00', casa());
  const out = [];
  for (const [oque, extra] of V8_LEGADO) {
    await v7Repor(page, v7Base(extra));
    await v7Plantao(page, '');
    const h = (await histDe(page, K.dolly)).col1 || [];
    out.push([oque, h.slice(1), colDe(await montarFila(page))]);
  }
  console.log('      [v8-legado] ' + out.map((o) => o[0] + ': ' + (o[1].join(' | ') || 'nenhuma linha') + (o[2].length ? ' · TOCA' : ' · não toca')).join('\n      [v8-legado] '));
  // volta 9 (QA6128v8-04): o estoque «pote» sem o nível e a quantidade como texto também não gravam linha (na volta 8, «Alterou estoque»)
  assert.deepStrictEqual(out, V8_LEGADO.map((c) => [c[0], [], []]));
});
// a Ficha salva de verdade porque o Zenrelia (confirmado) muda; o Colírio antigo fica como estava, ou muda só numa chave que o
// resumo da Ficha não vê
async function v8Ficha(page, mexerCol) {
  return avaliar(page, async (mx) => {
    try {
      pelAtual = PELUDINHOS.filter((p) => p.n === 'Dolly Teste')[0];
      ['fmedItens', 'fmed-status'].forEach((id) => { if (!document.getElementById(id)) { const d = document.createElement('div'); d.id = id; document.body.appendChild(d); } });
      zPergunta = function () { return Promise.resolve(true); };
      FMED_KEY = ''; fmedRender(); await new Promise((ok) => setTimeout(ok, 800));
      const z = document.querySelector('#fmedItens .magitem[data-id="zen1"]'); if (!z) return 'sem a linha zen1';
      z.querySelector('[data-c=q]').value = '2';
      const row = document.querySelector('#fmedItens .magitem[data-id="col1"]'); if (!row) return 'sem a linha col1';
      (new Function('row', mx))(row);
      await fmedSalvar(); await new Promise((ok) => setTimeout(ok, 1500));
      return (document.getElementById('fmed-status') || {}).textContent || '';
    } catch (e) { return 'ERRO ' + e.message; }
  }, mexerCol);
}
const V8_FICHA_SEM = [
  ['uso contínuo', {}],
  ['«tomar até» 25/12', FIM],
  ['só domingo', DOM],
  ['antes do jantar', QJ],
  ['pomada', POMADA],
  ['dia sim, dia não', { freq: { tipo: 'alternado', dias: [] } }],
  ['suplemento, receita da vet, com observação e para quê', { tipo: 'suplemento', origem: 'vet', obs: 'Com comida Teste', motivo: 'olho Teste' }],
  ['estoque contado', { estoque: { modo: 'contavel', inicial: 20, restante: 14 } }],
];
prova('V8-ficha-outro-muda', 'QA6128v7 (a Q7 do QA): a Ficha «Salvar medicamentos» mudando só o Zenrelia (a Ficha grava todos): o Colírio da estadia passada, em cada forma válida, não ganha linha e não toca', async () => {
  const S = casa(); S.papel = 'gestao';
  const { page } = await pagina('v8fo', DIA + 'T09:30:00-03:00', S);
  const out = [];
  for (const [oque, extra] of V8_FICHA_SEM) {
    await v7Repor(page, v7Base(extra));
    const st = await v8Ficha(page, '');
    await page.clock.fastForward(4000); await esperar(300);
    const h = await histDe(page, K.dolly);
    out.push([oque, (h.col1 || []).slice(1), colDe(await montarFila(page)), /ERRO|sem a linha|✋|Não consegui/.test(st) ? st : '', (h.zen1 || []).slice(-1)[0] || '']);
  }
  console.log('      [v8-ficha-sem] ' + out.map((o) => o[0] + ': ' + (o[1].join(' | ') || 'nenhuma linha') + (o[2].length ? ' · TOCA' : ' · não toca') + ' · zen1: ' + o[4] + (o[3] ? ' · ' + o[3] : '')).join('\n      [v8-ficha-sem] '));
  assert.deepStrictEqual(out.map((o) => [o[0], o[1], o[2], o[3], o[4]]), V8_FICHA_SEM.map((c) => [c[0], [], [], '', 'Alterou dose (ficha)']));
});
const V8_FICHA_COM = [
  ['a observação', {}, VALOR('obs', 'Com comida Teste'), 'Alterou observação (ficha)'],
  ['o tipo', {}, BOTAO('.mag-tipo button', 'Suplemento'), 'Alterou outros dados (ficha)'],
  ['a origem', {}, "row.querySelector('.mag-origem button[data-o=vet]').click();", 'Alterou origem (ficha)'],
  ['o «tomar até»', FIM, VALOR('fim', '2026-12-30'), 'Alterou período (ficha)'],
  ['o «uso contínuo» desligado e «tomar até» 27/12', {}, CONT(false) + VALOR('fim', '2026-12-27'), 'Alterou período (ficha)'],
  ['a frequência de volta a todos os dias', DOM, FREQ('diario'), 'Alterou período (ficha)'],
  ['o início apagado', {}, VALOR('ini', ''), null],
];
prova('V8-ficha-com-outro', 'QA6128v7 (a Q7 do QA): a Ficha salva (o Zenrelia muda) e o Colírio da estadia passada muda só numa chave que o resumo da Ficha não vê: a linha « (ficha)» vai para o histórico e o Colírio toca (o início apagado a Ficha barra: «DESDE QUANDO»)', async () => {
  const S = casa(); S.papel = 'gestao';
  const { page } = await pagina('v8fc', DIA + 'T09:30:00-03:00', S);
  const out = [];
  for (const [oque, antes, mexer, linha] of V8_FICHA_COM) {
    await v7Repor(page, v7Base(antes));
    const st = await v8Ficha(page, mexer);
    await page.clock.fastForward(4000); await esperar(300);
    const h = await histDe(page, K.dolly);
    out.push([oque, (h.col1 || []).slice(1), colDe(await montarFila(page)).length > 0, /✋/.test(st) ? 'barrou' : '']);
  }
  console.log('      [v8-ficha-com] ' + out.map((o) => o[0] + ': ' + (o[1].join(' | ') || 'nenhuma linha') + (o[2] ? ' · TOCA' : ' · não toca') + (o[3] ? ' · ' + o[3] : '')).join('\n      [v8-ficha-com] '));
  assert.deepStrictEqual(out, V8_FICHA_COM.map((c) => [c[0], c[3] ? [c[3]] : [], !!c[3], c[3] ? '' : 'barrou']));
});
// o Plantão mudando o Zenrelia e deixando o Colírio: o Colírio (de cada forma) não ganha linha
prova('V8-agenda-outro-muda', 'QA6128v7 (a Q7 do QA): o Plantão «Salvar agenda» mudando só o Zenrelia: o Colírio da estadia passada, em cada forma válida, não ganha linha e não toca', async () => {
  const { page } = await pagina('v8ao', DIA + 'T09:30:00-03:00', casa());
  const out = [];
  for (const [oque, extra] of V8_FICHA_SEM) {
    await v7Repor(page, v7Base(extra));
    const aberta = await avaliar(page, () => document.getElementById('hosp-ficha').style.display === 'block' && (currentHosp || {}).nome === 'Dolly Teste');
    if (!aberta) await tocarHospede(page, 'Dolly Teste');
    const e1 = await avaliar(page, async () => {
      aplicarLogin({ monId: 'teste-gestao', pessoa: 'Gestão Teste', nome: 'Gestão', role: 'gestao' });
      try {
        carregarMedAgenda(); await new Promise((ok) => setTimeout(ok, 500));
        renderMedAgenda(); await new Promise((ok) => setTimeout(ok, 300));
        const z = document.querySelector('#magItens .magitem[data-id="zen1"]'); if (!z) return 'sem zen1';
        z.querySelector('[data-c=q]').value = '2';
        const p = salvarMedAgenda(); if (p && p.then) await p;
      } catch (e) { return 'ERRO ' + e.message; }
      await new Promise((ok) => setTimeout(ok, 1500)); return '';
    });
    await page.clock.fastForward(4000); await esperar(300); await semAlarme(page);
    const h = await histDe(page, K.dolly);
    out.push([oque, (h.col1 || []).slice(1), colDe(await montarFila(page)), e1, (h.zen1 || []).slice(-1)[0] || '']);
  }
  console.log('      [v8-agenda-sem] ' + out.map((o) => o[0] + ': ' + (o[1].join(' | ') || 'nenhuma linha') + (o[2].length ? ' · TOCA' : ' · não toca') + ' · zen1: ' + o[4]).join('\n      [v8-agenda-sem] '));
  assert.deepStrictEqual(out, V8_FICHA_SEM.map((c) => [c[0], [], [], '', 'Alterou dose']));
});
prova('V8-u-linhas', 'QA6128v7 (a Q7 do QA): a medLinhaNaoMuda — «Alterou estoque, período» e «Alterou estoque, outros dados» contam (só o estoque sozinho não); a medDiffAcaoDaTela com o «uso contínuo» desligado mantendo o «tomar até» velho conta', async () => {
  const { page } = await casaA();
  const r = await avaliar(page, () => {
    const b = { nome: 'X', q: '1', u: 'gota', horarios: ['08:00'], tipo: 'medicamento', origem: 'tutor', dataInicio: '2026-11-18', continuo: true, dataFim: '2026-12-01' };
    const it = Object.assign({}, b); delete it.continuo;
    return [medLinhaNaoMuda('Alterou estoque, período'), medLinhaNaoMuda('Alterou estoque, outros dados (ficha)'), medLinhaNaoMuda('Alterou estoque (ficha)'),
      medDiffAcaoDaTela(b, it), medDiffAcaoDaTela(b, Object.assign({}, b, { xpto: 'Teste' }))];
  });
  assert.deepStrictEqual(r, [false, false, true, 'Alterou período', 'Alterou outros dados']);
});
prova('V8-refeicao-mudou', 'QA6128v7 (a Q7 do QA): o horário do jantar muda em Configurações (19:30) e o Plantão salva a agenda SEM mexer no Colírio antigo ligado ao jantar: nenhuma linha e não toca', async () => {
  const { page } = await pagina('v8ref', DIA + 'T09:30:00-03:00', casa());
  await v7Repor(page, v7Base(QJ));
  const antes = await avaliar(page, () => { const a = REF_HORAS.jantar; REF_HORAS = Object.assign({}, REF_HORAS, { jantar: '19:30' }); return a; });
  await v7Plantao(page, '');
  const h = (await histDe(page, K.dolly)).col1 || [];
  const it = await colItem(page);
  const F = colDe(await montarFila(page));
  console.log('      [v8-ref] jantar antes ' + antes + ' · linhas: ' + (h.slice(1).join(' | ') || 'nenhuma') + ' · horários no banco: ' + JSON.stringify(it.horarios) + (F.length ? ' · TOCA ' + F.join(',') : ' · não toca'));
  assert.deepStrictEqual([h.slice(1), F], [[], []]);
});
prova('V8-refeicao-ficha', 'QA6128v7-01 (a Q7 do QA; AC3, a última frase): o jantar muda em Configurações (19:30) e a Ficha salva mudando só o Zenrelia: o Colírio antigo ligado ao jantar não ganha linha e não toca', async () => {
  const S = casa(); S.papel = 'gestao';
  const { page } = await pagina('v8reff', DIA + 'T09:30:00-03:00', S);
  await v7Repor(page, v7Base(QJ));
  await avaliar(page, () => { REF_HORAS = Object.assign({}, REF_HORAS, { jantar: '19:30' }); });
  const st = await v8Ficha(page, '');
  await page.clock.fastForward(4000); await esperar(300);
  const h = await histDe(page, K.dolly);
  const F = colDe(await montarFila(page));
  console.log('      [v8-ref-ficha] ' + st.slice(0, 80) + ' · col1: ' + ((h.col1 || []).slice(1).join(' | ') || 'nenhuma') + ' · zen1: ' + (h.zen1 || []).slice(-1)[0] + (F.length ? ' · TOCA ' + F.join(',') : ' · não toca'));
  assert.deepStrictEqual([(h.col1 || []).slice(1), F], [[], []]);
});

// QA6128v7-01: com o jantar mudado em Configurações (19:30), mudar de verdade o «quando» do Colírio da estadia passada continua gravando a
// linha e tocando, pelas duas portas; salvar a Ficha sem mudar nada não grava linha no Colírio
const V8_REF = [
  ['quando.min', '30 → 15 min antes do jantar', QUANDO('min', '15')],
  ['quando.rel', 'antes → depois do jantar', QUANDO('rel', 'depois')],
  ['quando.ref', 'jantar → almoço', QUANDO('ref', 'almoco')],
  ['quando.ref', 'jantar → horário fixo (a caixa mostra 18:00, a hora gravada)', QUANDO('ref', 'fixo')],
];
const v8Jantar = (page, h) => avaliar(page, (hh) => { REF_HORAS = Object.assign({}, REF_HORAS, { jantar: hh }); return REF_HORAS.jantar; }, h);
prova('V8-refeicao-matriz', 'QA6128v7-01: o jantar mudado em Configurações (19:30) e o «quando» do Colírio da estadia passada mudado de verdade (os minutos, o antes/depois, a refeição, o horário fixo): o Plantão grava «Alterou horário, quando dar» e o Colírio toca na hora nova', async () => {
  const { page } = await pagina('v8refm', DIA + 'T09:30:00-03:00', casa());
  const out = [];
  for (const [chave, oque, mexer] of V8_REF) {
    await v7Repor(page, v7Base(QJ));
    await v8Jantar(page, '19:30');
    await v7Plantao(page, mexer);
    const h = (await histDe(page, K.dolly)).col1 || [];
    const it = await colItem(page);
    out.push([chave, oque, h.slice(1), colDe(await montarFila(page)).map((x) => x.split('|')[1]), it.horarios]);
  }
  await v8Jantar(page, '18:30');
  console.log('      [v8-ref-agenda] ' + out.map((o) => o[1] + ': ' + (o[2].join(' | ') || 'nenhuma') + ' · banco ' + JSON.stringify(o[4]) + (o[3].length ? ' · TOCA ' + o[3].join(',') : ' · não toca')).join('\n      [v8-ref-agenda] '));
  assert.deepStrictEqual(out.map((o) => [o[0], o[2], o[3]]), [
    ['quando.min', ['Alterou horário, quando dar'], ['19:15']],
    ['quando.rel', ['Alterou horário, quando dar'], ['20:00']],
    ['quando.ref', ['Alterou horário, quando dar'], ['11:30']],
    ['quando.ref', ['Alterou horário, quando dar'], ['18:00']],
  ]);
});
prova('V8-refeicao-ficha-matriz', 'QA6128v7-01: pela Ficha, com o jantar mudado (19:30): o «quando» mudado de verdade grava « (ficha)» e toca; a Ficha salva sem mudar nada (nem o Zenrelia): o Colírio fica sem linha e não toca', async () => {
  const S = casa(); S.papel = 'gestao';
  const { page } = await pagina('v8reffm', DIA + 'T09:30:00-03:00', S);
  const fichaSalva = (mx) => avaliar(page, async (m) => {
    try {
      pelAtual = PELUDINHOS.filter((p) => p.n === 'Dolly Teste')[0];
      ['fmedItens', 'fmed-status'].forEach((id) => { if (!document.getElementById(id)) { const d = document.createElement('div'); d.id = id; document.body.appendChild(d); } });
      zPergunta = function () { return Promise.resolve(true); };
      FMED_KEY = ''; fmedRender(); await new Promise((ok) => setTimeout(ok, 800));
      const row = document.querySelector('#fmedItens .magitem[data-id="col1"]'); if (!row) return 'sem a linha col1';
      (new Function('row', m))(row);
      await fmedSalvar(); await new Promise((ok) => setTimeout(ok, 1500));
      return (document.getElementById('fmed-status') || {}).textContent || '';
    } catch (e) { return 'ERRO ' + e.message; }
  }, mx);
  const out = [];
  for (const [oque, mexer] of [['30 → 15 min antes do jantar', QUANDO('min', '15')], ['nada mudado', '']]) {
    await v7Repor(page, v7Base(QJ));
    await v8Jantar(page, '19:30');
    const st = await fichaSalva(mexer);
    await page.clock.fastForward(4000); await esperar(300);
    const h = await histDe(page, K.dolly);
    out.push([oque, (h.col1 || []).slice(1), colDe(await montarFila(page)).map((x) => x.split('|')[1]), /ERRO|sem a linha|✋/.test(st) ? st : '', (h.zen1 || []).slice(1)]);
  }
  await v8Jantar(page, '18:30');
  console.log('      [v8-ref-ficha] ' + out.map((o) => o[0] + ': ' + (o[1].join(' | ') || 'nenhuma') + (o[2].length ? ' · TOCA ' + o[2].join(',') : ' · não toca') + ' · zen1: ' + (o[4].join(' | ') || 'nenhuma') + (o[3] ? ' · ' + o[3] : '')).join('\n      [v8-ref-ficha] '));
  assert.deepStrictEqual(out, [['30 → 15 min antes do jantar', ['Alterou horário, quando dar (ficha)'], ['19:15'], '', []], ['nada mudado', [], [], '', []]]);
});
prova('V8-refeicao-checkin', 'QA6128v7-01 (a comparação do check-in, ciMedPreparar): com o jantar mudado (19:30), o Colírio antigo ligado ao jantar trazido sem mudar não ganha «Alterou horário (check-in)»; com os minutos mudados ganha «Alterou horário, quando dar (check-in)»', async () => {
  const { page } = await casaA();
  const r = await avaliar(page, async (k) => {
    const antes = REF_HORAS.jantar; REF_HORAS = Object.assign({}, REF_HORAS, { jantar: '19:30' });
    const guardado = { nome: 'Colírio Optvet Teste', q: '1', u: 'gota', horarios: ['18:00'], quando: { min: 30, ref: 'jantar', rel: 'antes' }, derivado_de: 'quando', tipo: 'medicamento', origem: 'tutor', continuo: true, dataInicio: '2026-11-18', historico: [{ quem: 'R', quando: '18/11 10:00', acao: 'Lançou' }] };
    const daTela = (min) => { const q = { min: min, ref: 'jantar', rel: 'antes' }; return { nome: 'Colírio Optvet Teste', q: '1', u: 'gota', horarios: [medQuandoHorario(q)], quando: q, derivado_de: 'quando', tipo: 'medicamento', origem: 'tutor', continuo: true, dataInicio: '2026-11-18' }; };
    const uma = async (min) => {
      const P = { key: k, meds: { col1: daTela(min) }, medLido: { key: k, itens: { col1: JSON.parse(JSON.stringify(guardado)) } }, medCarregados: {} };
      let res;
      try { res = await ciMedPreparar('novo', P); } catch (e) { return 'ERRO ' + e.message; }
      if (!res || !res.ok) return 'não preparou: ' + JSON.stringify(res && (res.recusa || (res.erro && res.erro.message)));
      return ((P.medFinal.col1 || {}).historico || []).map((h) => h.acao).slice(1);
    };
    const out = [await uma(30), await uma(15)];
    REF_HORAS = Object.assign({}, REF_HORAS, { jantar: antes });
    return out;
  }, K.dolly);
  assert.deepStrictEqual(r, [[], ['Alterou horário, quando dar (check-in)']]);
});
prova('V8-u-diff', 'QA6128v7-01 e 02: medDiffAcaoDaTela e a linha do check-in — a hora derivada da refeição pelos dois lados (o jantar mudado não é mudança; os minutos, sim); o tipo como a tela acende; a origem que não tem botão é «tutor»; o horário escrito não conta; os dias sem botão não contam; na frequência, o campo a mais conta só quando o formulário o manda', async () => {
  const { page } = await casaA();
  const r = await avaliar(page, () => {
    const antes = REF_HORAS.jantar;
    const b = { nome: 'X', q: '1', u: 'gota', horarios: ['08:00'], tipo: 'medicamento', origem: 'tutor', dataInicio: '2026-11-18', continuo: true };
    const m = (o) => Object.assign({}, b, o);
    const QJ8 = (min, h) => ({ quando: { min: min, ref: 'jantar', rel: 'antes' }, derivado_de: 'quando', horarios: [h] });
    const ck = (p, n) => medDiffAcao(medNormParaDiff(p), medNormParaDiff(n));
    REF_HORAS = Object.assign({}, REF_HORAS, { jantar: '19:30' });
    const out = [
      medDiffAcaoDaTela(m(QJ8(30, '18:00')), m(QJ8(30, '19:00'))),                         // 0 o jantar mudou em Configurações: nada
      medDiffAcaoDaTela(m(QJ8(30, '18:00')), m(QJ8(15, '19:15'))),                         // 1 os minutos mudaram: conta
      ck(m(QJ8(30, '18:00')), m(QJ8(30, '19:00'))),                                         // 2 a linha do check-in: nada
      ck(m(QJ8(30, '18:00')), m(QJ8(15, '19:15'))),                                         // 3 a linha do check-in: conta
      medDiffAcaoDaTela(m({ quando: { ref: 'jantar', rel: 'antes' }, horarios: ['18:30'] }), m(QJ8(45, '18:45'))),  // 4 sem o min (vale 45): nada
      medDiffAcaoDaTela(m({ quando: { ref: 'ceia', rel: 'antes', min: 0 }, horarios: ['21:00'] }), m({ quando: { ref: 'ceia', rel: 'antes', min: 0 }, horarios: ['22:00'] })),  // 5 refeição sem hora: vale a hora gravada
    ];
    REF_HORAS = Object.assign({}, REF_HORAS, { jantar: antes });
    return out.concat([
      medDiffAcaoDaTela(m({ tipo: 'Suplemento' }), m({})),                                  // 6 nenhum botão acende: o formulário grava «medicamento»
      medDiffAcaoDaTela(m({ tipo: 'Suplemento' }), m({ tipo: 'suplemento' })),               // 7 a pessoa tocou em Suplemento: conta
      medDiffAcaoDaTela(m({ tipo: 'suplemento' }), m({})),                                  // 8 suplemento → medicamento: conta
      medDiffAcaoDaTela(m({ origem: 'checkin' }), m({})),                                   // 9 a origem sem botão: «tutor»
      medDiffAcaoDaTela(m({ origem: 'checkin' }), m({ origem: 'vet' })),                    // 10 a pessoa tocou em Receita da vet: conta
      medDiffAcaoDaTela(m({ horarios: ['06:00', 'noite'] }), m({ horarios: ['06:00'] })),    // 11 o horário escrito: o formulário não o grava
      medDiffAcaoDaTela(m({ horarios: ['06:00', 'noite'] }), m({ horarios: ['06:00', '21:00'] })),  // 12 a pessoa pôs uma hora: conta
      medDiffAcaoDaTela(m({ freq: { tipo: 'dias', dias: ['seg', 'Dom'] } }), m({ freq: { tipo: 'dias', dias: ['seg'] } })),          // 13 «Dom» sem botão
      medDiffAcaoDaTela(m({ freq: { tipo: 'dias', dias: ['seg', 'Dom'] } }), m({ freq: { tipo: 'dias', dias: ['seg', 'ter'] } })),   // 14 a pessoa acendeu a terça: conta
      medDiffAcaoDaTela(m({ freq: { tipo: 'alternado', dias: [], desde: '2026-11-18' } }), m({ freq: { tipo: 'alternado', dias: [] } })),  // 15 o campo que a tela não mostra
      medDiffAcaoDaTela(m({ freq: { tipo: 'alternado', ref: 'a' } }), m({ freq: { tipo: 'alternado', ref: 'b' } })),                 // 16 o campo que o formulário manda conta (QA6128v6-06)
      medDiffAcaoDaTela(m({ freq: { tipo: 'alternado', dias: [], desde: '2026-11-18' } }), m({ freq: { tipo: 'dias', dias: ['dom'] } })),  // 17 o tipo mudou: conta
      medDiffAcaoDaTela(m({ freq: { tipo: 'dias', dias: ['Dom'] } }), m({})),               // 18 só «Dom»: nenhum dia com botão, é «todos os dias»
      medDiffAcaoDaTela(m({ origem: 'familia' }), m({})),                                   // 19 os três botões de origem contam: família → tutor
      medDiffAcaoDaTela(m({ origem: 'vet' }), m({ origem: 'familia' })),                    // 20 vet → família
      medDiffAcaoDaTela(m({ tipo: 'suplemento ' }), m({})),                                 // 21 «suplemento » com espaço: nenhum botão acende
    ]);
  });
  assert.deepStrictEqual(r, [null, 'Alterou horário, quando dar', null, 'Alterou horário, quando dar', null, 'Alterou horário',
    null, 'Alterou outros dados', 'Alterou outros dados', null, 'Alterou origem', null, 'Alterou horário', null, 'Alterou período', null, 'Alterou período', 'Alterou período', null,
    'Alterou origem', 'Alterou origem', null]);
});

// ================================================================== volta 9 do dev (QA independente, volta 8): a refeição mudada à noite e de madrugada
// QA6128v8-01: o jantar muda em Configurações (18:30 → 19:30) e, à noite (o horário de hoje já passou) ou de madrugada, alguém salva sem
// mexer no Colírio da estadia passada ligado ao jantar. A agenda segue a refeição como no master (a troca por datas: hoje 18:00, amanhã
// 19:00; a 6.62 QA662-12 da Fase 0 guarda isso), mas essa troca não é mudança do remédio: a linha dela leva a marca `soRefeicao` e não
// conta para a estadia. O Colírio antigo não toca e o 18:00 de hoje não entra na fila. Mudar de verdade (a observação, a dose, os
// minutos) continua tocando; o remédio confirmado no check-in, ligado ao jantar, continua tocando.
const v9Estado = (page) => avaliar(page, (k) => {
  const itens = window.__banco.ler('auaulandia/medicacao-agenda/' + k + '/itens') || {};
  const h = hospedes.filter((x) => x.nome === 'Dolly Teste')[0] || currentHosp;
  const ctx = medEstadiaDoFilhot(h, k, EST_TODAS || {}, CF_ESTADIAS_LIDO === true, dataKeyAtual());
  const o = {};
  Object.keys(itens).sort().forEach((id) => {
    const it = itens[id];
    o[id] = { linhas: (it.historico || []).slice(1).map((x) => x.acao), marca: (it.historico || []).slice(1).map((x) => x.soRefeicao === true),
      vale: medValeNaEstadia(it, id, ctx, itens), h: it.horarios, ini: it.dataInicio || '', fim: it.dataFim || '' };
  });
  return { ctx: ctx && ctx.modo, o };
}, K.dolly);
const v9Col = (E) => Object.keys(E.o).filter((id) => /col1/.test(id));
const V9_LINHA = /^Horário mudou de 18:00 para 19:00 a partir de segunda, 21\/12 — /;
// a troca da refeição como no master, sem nenhuma linha «Alterou», e o Colírio antigo (os dois itens da corrente) sem valer
function v9SoRefeicao(E, F, rotulo) {
  const ids = v9Col(E);
  assert.deepStrictEqual(ids, ['col1', 'mcr_t_col1_20261221'], rotulo + ': a troca por datas da refeição, como no master');
  assert.deepStrictEqual([E.o.col1.h, E.o.col1.fim, E.o.mcr_t_col1_20261221.h, E.o.mcr_t_col1_20261221.ini], [['18:00'], DIA, ['19:00'], '2026-12-21'], rotulo + ': hoje 18:00, amanhã 19:00');
  assert.ok(E.o.col1.linhas.length === 1 && V9_LINHA.test(E.o.col1.linhas[0]) && E.o.col1.marca[0] === true, rotulo + ': só a linha da troca, com a marca: ' + JSON.stringify(E.o.col1));
  assert.ok(ids.every((id) => !E.o[id].linhas.some((l) => /^Alterou/.test(l))), rotulo + ': nenhuma linha «Alterou»');
  assert.deepStrictEqual([ids.filter((id) => E.o[id].vale), F], [[], []], rotulo + ': o Colírio da estadia passada não vale e não está na fila');
}
const v9Plantao = async (page, mexer) => { await v7Plantao(page, mexer); return [await v9Estado(page), colDe(await montarFila(page))]; };
const v9Ficha = async (page, mexer) => { const st = await v8Ficha(page, mexer); await page.clock.fastForward(4000); await esperar(300); return [await v9Estado(page), colDe(await montarFila(page)), st]; };
for (const [id, hora, porta] of [['V9-ref-noite', '21:00', 'plantao'], ['V9-ref-noite-ficha', '21:00', 'ficha'], ['V9-ref-madrugada', '05:30', 'plantao'], ['V9-ref-madrugada-ficha', '05:30', 'ficha']]) {
  prova(id, 'QA6128v8-01: o jantar muda em Configurações (19:30) e, às ' + hora + ', ' + (porta === 'ficha' ? 'a Ficha salva mudando só o Zenrelia' : 'o Plantão salva a agenda sem mexer') + ': a agenda segue a refeição (amanhã 19:00), sem linha «Alterou», e o Colírio da estadia passada não toca (nem o 18:00 de hoje)', async () => {
    const S = casa(); if (porta === 'ficha') S.papel = 'gestao';
    const { page } = await pagina('v9' + id, DIA + 'T' + hora + ':00-03:00', S);
    await v7Repor(page, v7Base(QJ));
    await v8Jantar(page, '19:30');
    const [E, F, st] = porta === 'ficha' ? await v9Ficha(page, '') : await v9Plantao(page, '');
    await v8Jantar(page, '18:30');
    console.log('      [' + id + '] ' + (st ? st.slice(0, 120) + ' · ' : '') + JSON.stringify(E.o));
    v9SoRefeicao(E, F, id);
  });
}
// contra o falso negativo: à noite, com a refeição mudada, o que muda de verdade continua tocando
const V9_MUDA = [
  ['V9-ref-noite-obs', 'plantao', 'a observação', VALOR('obs', 'Com comida Teste')],
  ['V9-ref-noite-dose', 'plantao', 'a quantidade', VALOR('q', '2')],
  ['V9-ref-noite-min', 'plantao', 'os minutos (30 → 15)', QUANDO('min', '15')],
  ['V9-ref-noite-ficha-dose', 'ficha', 'a quantidade', VALOR('q', '2')],
  ['V9-ref-madrugada-obs', 'plantao', 'a observação (05:30)', VALOR('obs', 'Com comida Teste')],
];
for (const [id, porta, oque, mexer] of V9_MUDA) {
  prova(id, 'QA6128v8-01 (contra o falso negativo): com o jantar a 19:30, ' + (/05:30/.test(oque) ? 'de madrugada' : 'às 21:00') + ', mudar de verdade ' + oque + ' do Colírio pel' + (porta === 'ficha' ? 'a Ficha' : 'o Plantão') + ' faz ele valer e tocar', async () => {
    const S = casa(); if (porta === 'ficha') S.papel = 'gestao';
    const hora = /05:30/.test(oque) ? '05:30' : '21:00';
    const { page } = await pagina('v9m' + id, DIA + 'T' + hora + ':00-03:00', S);
    await v7Repor(page, v7Base(QJ));
    await v8Jantar(page, '19:30');
    const [E, F] = porta === 'ficha' ? await v9Ficha(page, mexer) : await v9Plantao(page, mexer);
    await v8Jantar(page, '18:30');
    console.log('      [' + id + '] ' + JSON.stringify(E.o) + ' · fila ' + F.join(','));
    assert.ok(v9Col(E).some((x) => E.o[x].vale), 'o Colírio mudado não vale: ' + JSON.stringify(E.o));
    assert.ok(F.length > 0, 'o Colírio mudado não está na fila');
    assert.ok(v9Col(E).every((x) => !E.o[x].marca.some(Boolean)), 'a linha da troca não pode levar a marca da refeição quando outra coisa mudou: ' + JSON.stringify(E.o));
  });
}
prova('V9-ref-noite-confirmado', 'QA6128v8-01 (AC1, contra o falso negativo): o Zenrelia confirmado no check-in, ligado ao jantar; o jantar muda (19:30) e o Plantão salva às 21:00 sem mexer: a troca da refeição continua a corrente e o Zenrelia toca hoje às 18:00 (atrasado) e amanhã às 19:00', async () => {
  const { page } = await pagina('v9conf', DIA + 'T21:00:00-03:00', casa());
  await avaliar(page, (a) => { window.__banco.poe('auaulandia/medicacao-agenda/' + a.k + '/itens', { col1: a.col, zen1: a.zen }); }, { k: K.dolly, col: v7Base(), zen: Object.assign(v7Zen(), QJ) });
  await v8Jantar(page, '19:30');
  await v7Plantao(page, '');
  const E = await v9Estado(page);
  const F = await montarFila(page);
  await v8Jantar(page, '18:30');
  const zs = Object.keys(E.o).filter((x) => /zen1/.test(x));
  console.log('      [v9-conf] ' + JSON.stringify(E.o) + ' · fila ' + doFilhot(F, K.dolly).join(','));
  assert.deepStrictEqual([zs, zs.map((x) => E.o[x].vale), doFilhot(F, K.dolly).filter((x) => /zen1/.test(x))], [['mcr_t_zen1_20261221', 'zen1'], [true, true], ['zen1|18:00']]);
});
prova('V9-ref-checkin-noite', 'QA6128v8-01 (a porta do check-in, ciMedPreparar, às 21:00): com o jantar a 19:30, o Colírio trazido sem mudar vira a troca da refeição com a marca (não conta); com os minutos mudados, a troca sem a marca (conta)', async () => {
  const { page } = await pagina('v9ci', DIA + 'T21:00:00-03:00', casa());
  const r = await avaliar(page, async (k) => {
    const antes = REF_HORAS.jantar; REF_HORAS = Object.assign({}, REF_HORAS, { jantar: '19:30' });
    const guardado = { nome: 'Colírio Optvet Teste', q: '1', u: 'gota', horarios: ['18:00'], quando: { min: 30, ref: 'jantar', rel: 'antes' }, derivado_de: 'quando', tipo: 'medicamento', origem: 'tutor', continuo: true, dataInicio: '2026-11-18', historico: [{ quem: 'R', quando: '18/11 10:00', acao: 'Lançou', ts: new Date('2026-11-18T10:00:00-03:00').getTime() }] };
    const daTela = (min) => { const q = { min: min, ref: 'jantar', rel: 'antes' }; return { nome: 'Colírio Optvet Teste', q: '1', u: 'gota', horarios: [medQuandoHorario(q)], quando: q, derivado_de: 'quando', tipo: 'medicamento', origem: 'tutor', continuo: true, dataInicio: '2026-11-18' }; };
    const uma = async (min) => {
      const P = { key: k, meds: { col1: daTela(min) }, medLido: { key: k, itens: { col1: JSON.parse(JSON.stringify(guardado)) } }, medCarregados: {} };
      let res;
      try { res = await ciMedPreparar('novo', P); } catch (e) { return 'ERRO ' + e.message; }
      if (!res || !res.ok) return 'não preparou: ' + JSON.stringify(res && (res.recusa || (res.erro && res.erro.message)));
      const F = P.medFinal;
      return Object.keys(F).sort().map((id) => [id, (F[id].historico || []).slice(1).map((h) => [h.acao.slice(0, 33), h.soRefeicao === true]), medDiaMudanca(F[id], id, dataKeyAtual()).dia]);
    };
    const out = [await uma(30), await uma(15)];
    REF_HORAS = Object.assign({}, REF_HORAS, { jantar: antes });
    return out;
  }, K.dolly);
  console.log('      [v9-checkin] ' + JSON.stringify(r));
  const L = 'Horário mudou de 18:00 para 19:00';
  assert.deepStrictEqual(r, [
    [['col1', [[L, true]], '2026-11-18'], ['mcr_t_col1_20261221', [[L, true]], '2026-11-18']],
    [['col1', [['Horário mudou de 18:00 para 19:15', false]], DIA], ['mcr_t_col1_20261221', [['Horário mudou de 18:00 para 19:15', false]], DIA]],
  ]);
});
prova('V9-u-regua', 'QA6128v8-01 — a régua (mcrAgendaRegua) e a medDiaMudanca, puras: a troca só da refeição leva a marca, e só ela; a linha com a marca não conta; com a dose junto, conta', async () => {
  const { page } = await casaA();
  const r = await avaliar(page, (dia) => {
    const antes = REF_HORAS.jantar; REF_HORAS = Object.assign({}, REF_HORAS, { jantar: '19:30' });
    const QJ9 = (min) => ({ quando: { min: min, ref: 'jantar', rel: 'antes' }, derivado_de: 'quando', horarios: [medQuandoHorario({ min: min, ref: 'jantar', rel: 'antes' })] });
    const b = { nome: 'Colírio Teste', q: '1', u: 'gota', tipo: 'medicamento', origem: 'tutor', continuo: true, dataInicio: '2026-11-18', historico: [{ quem: 'R', quando: '18/11 10:00', acao: 'Lançou', ts: new Date('2026-11-18T10:00:00-03:00').getTime() }] };
    const prev = Object.assign({}, b, { quando: { min: 30, ref: 'jantar', rel: 'antes' }, derivado_de: 'quando', horarios: ['18:00'] });
    const caso = (form, min, porta) => {
      const g = mcrAgendaRegua({ col1: form }, { col1: prev }, {}, dia, min, 'Teste', '20/12 21:00', 1, porta);
      const nv = Object.keys(g.novos)[0] || '';
      const L = ((g.itens.col1 || {}).historico || []).slice(1);
      return [!!g.trocados.col1, nv, L.map((x) => x.soRefeicao === true), (g.itens.col1.horarios || []).join(',')];
    };
    const f = (o) => Object.assign({}, b, QJ9(30), o || {});
    const out = [
      caso(f(), 1260),                                    // 0 sem mexer, 21:00: a troca da refeição, com a marca
      caso(f({ obs: 'Com comida Teste' }), 1260),          // 1 a observação mudou junto: sem a marca
      caso(f({ q: '2' }), 1260),                           // 2 a dose mudou junto: sem a marca
      caso(Object.assign({}, b, QJ9(15)), 1260),           // 3 os minutos mudaram: sem a marca
      caso(f(), 1260, 'checkin'),                          // 4 a porta do check-in, sem mexer: com a marca
      caso(f(), 1260, 'ficha'),                            // 5 a Ficha, sem mexer: com a marca
      caso(f(), 570),                                      // 6 de manhã (09:30): vale hoje, sem troca (como na volta 8)
      caso(f({ origem: 'vet' }), 1260, 'ficha'),           // 7 a origem mudou junto: sem a marca
      caso(f({ horarios: ['20:00'] }), 1260),              // 8 a mesma regra, mas a hora nova não é a que a refeição dá: sem a marca
    ];
    // o horário fixo mudado de verdade à noite: troca sem a marca
    const fx = mcrAgendaRegua({ col1: Object.assign({}, b, { horarios: ['19:00'] }) }, { col1: Object.assign({}, b, { horarios: ['18:00'] }) }, {}, dia, 1260, 'Teste', '20/12 21:00', 1);
    out.push([!!fx.trocados.col1, ((fx.itens.col1.historico || []).slice(1)).map((x) => x.soRefeicao === true)]);
    REF_HORAS = Object.assign({}, REF_HORAS, { jantar: antes });
    const hj = new Date(dia + 'T21:00:00-03:00').getTime();
    const linha = (o) => Object.assign({ quem: 'T', quando: '20/12 21:00', ts: hj, acao: 'Horário mudou de 18:00 para 19:00 a partir de segunda, 21/12 — Salvar agenda do Plantão: o horário de hoje já passou ou está perto demais', motivo: 'Salvar agenda do Plantão: o horário de hoje já passou ou está perto demais' }, o);
    const dm = (l) => medDiaMudanca(Object.assign({}, b, { historico: b.historico.concat([l]) }), 'col1', dia).dia;
    out.push([
      dm(linha({ soRefeicao: true })),                                                                                 // a linha da refeição: não conta
      dm(linha({})),                                                                                                   // sem a marca: conta
      dm(linha({ soRefeicao: true, acao: 'Horário mudou de 18:00 para 19:00 a partir de segunda, 21/12 — dose 1 gota → 2 gotas, vale na próxima dose — Salvar agenda do Plantão: o horário de hoje já passou ou está perto demais' })),  // a dose junto: conta
      dm(linha({ soRefeicao: true, acao: 'Alterou observação' })),                                                     // a marca numa linha que não é da troca: conta
      dm(linha({ soRefeicao: 'sim' })),                                                                                // a marca só vale como true
      dm(linha({ soRefeicao: true, acao: 'Alterou observação', motivo: '' })),                                         // a marca numa linha que não é da troca, sem o motivo: conta
      dm(linha({ soRefeicao: true, motivo: 'Salvar agenda do Plantão: a dose das 18:00 de hoje já foi dada', acao: 'Horário mudou de 18:00 para 19:00 a partir de segunda, 21/12 — Salvar agenda do Plantão: a dose das 18:00 de hoje já foi dada' })),  // a «dose» do motivo não conta
    ]);
    return out;
  }, DIA);
  const T = 'mcr_t_col1_20261221';
  assert.deepStrictEqual(r, [
    [true, T, [true], '18:00'], [true, T, [false], '18:00'], [true, T, [false], '18:00'], [true, T, [false], '18:00'], [true, T, [true], '18:00'], [true, T, [true], '18:00'],
    [false, '', [], '19:00'], [true, T, [false], '18:00'], [true, T, [false], '18:00'], [true, [false]],
    ['2026-11-18', DIA, DIA, DIA, DIA, DIA, '2026-11-18'],
  ]);
});
// QA6128v8-04: o estoque gravado num jeito que a tela mostra igual não é mudança
prova('V9-estoque-legado', 'QA6128v8-04: o «Salvar agenda» sem mudar, com o estoque «pote» sem o nível (a tela mostra «Cheio») e com a quantidade como texto («20»): nenhuma linha; o nível e a quantidade mudados de verdade continuam gravando «Alterou estoque»', async () => {
  const { page } = await pagina('v9est', DIA + 'T09:30:00-03:00', casa());
  const out = [];
  for (const [oque, extra, mexer] of [
    ['pote sem o nível', { estoque: { modo: 'naocontavel' } }, ''],
    ['a quantidade como texto', { estoque: { modo: 'contavel', inicial: '20', restante: 20 } }, ''],
    ['pote: o nível mudado para «Pela metade»', { estoque: { modo: 'naocontavel' } }, "row.querySelector('.mag-est-nivel button[data-n=metade]').click();"],
    ['a quantidade mudada (20 → 30)', { estoque: { modo: 'contavel', inicial: '20', restante: 20 } }, VALOR('einicial', '30')],
  ]) {
    await v7Repor(page, v7Base(extra));
    await v7Plantao(page, mexer);
    out.push([oque, ((await histDe(page, K.dolly)).col1 || []).slice(1), colDe(await montarFila(page))]);
  }
  console.log('      [v9-estoque] ' + JSON.stringify(out));
  assert.deepStrictEqual(out, [['pote sem o nível', [], []], ['a quantidade como texto', [], []], ['pote: o nível mudado para «Pela metade»', ['Alterou estoque'], []], ['a quantidade mudada (20 → 30)', ['Alterou estoque'], []]]);
  const u = await avaliar(page, () => [
    medDiffAcaoDaTela({ nome: 'X', horarios: ['08:00'], estoque: { modo: 'naocontavel' } }, { nome: 'X', horarios: ['08:00'], estoque: { modo: 'naocontavel', nivel: 'cheio' } }),
    medDiffAcaoDaTela({ nome: 'X', horarios: ['08:00'], estoque: { modo: 'naocontavel' } }, { nome: 'X', horarios: ['08:00'], estoque: { modo: 'naocontavel', nivel: 'poucos' } }),
    medDiffAcaoDaTela({ nome: 'X', horarios: ['08:00'], estoque: { modo: 'contavel', inicial: '20', restante: '20' } }, { nome: 'X', horarios: ['08:00'], estoque: { modo: 'contavel', inicial: 20, restante: 20 } }),
    medDiffAcaoDaTela({ nome: 'X', horarios: ['08:00'], estoque: { modo: 'contavel', inicial: '20' } }, { nome: 'X', horarios: ['08:00'], estoque: { modo: 'contavel', inicial: 30 } }),
    medDiffAcaoDaTela({ nome: 'X', horarios: ['08:00'], estoque: { modo: 'contavel', inicial: 'vinte' } }, { nome: 'X', horarios: ['08:00'], estoque: { modo: 'contavel' } }),
  ]);
  assert.deepStrictEqual(u, [null, 'Alterou estoque', null, 'Alterou estoque', null]);
});

// ================================================================== volta 10 (QA6128v9): a marca da refeição não depende da forma do dado antigo
// As formas de dado antigo do Colírio da estadia passada ligado ao jantar (a Q9-legado-noite do QA). Antes da volta 10, à noite e de
// madrugada, a pomada com a dose antiga guardada, a dose com espaço e o «quando» sem o min faziam a troca por datas SEM a marca: tocava.
const V10_LEGADO = [
  ['pomada com a dose antiga guardada (q 1)', { u: 'pomada', q: '1', local: 'orelha direita' }],
  ['a dose com espaço («1 »)', { q: '1 ' }],
  ['a dose como número (1)', { q: 1 }],
  ['o «quando» sem o min (vale 45; hora 17:45)', { quando: { ref: 'jantar', rel: 'antes' }, horarios: ['17:45'] }],
  ['o «quando» com o min como texto («30»)', { quando: { ref: 'jantar', rel: 'antes', min: '30' } }],
  ['o «quando» sem o rel', { quando: { ref: 'jantar', min: 30 } }],
  ['o nome com espaço sobrando', { nome: 'Colírio Optvet Teste ' }],
  ['a hora gravada velha (18:15, a refeição dá 18:00)', { horarios: ['18:15'] }],
  ['o tipo «Suplemento»', { tipo: 'Suplemento' }],
  ['a origem «checkin»', { origem: 'checkin' }],
];
const v10Salvar = (page, porta, mexer) => (porta === 'ficha' ? v9Ficha(page, mexer) : v9Plantao(page, mexer));
for (const [id, hora, porta] of [['V10-legado-noite', '21:00', 'plantao'], ['V10-legado-noite-ficha', '21:00', 'ficha'], ['V10-legado-madrugada', '05:30', 'plantao'],
  ['V10-legado-madrugada-ficha', '05:30', 'ficha'], ['V10-legado-manha', '09:30', 'plantao'], ['V10-legado-tarde', '15:00', 'plantao'], ['V10-legado-manha-ficha', '09:30', 'ficha']]) {
  prova(id, 'QA6128v9-01: às ' + hora + ', o jantar mudado em Configurações (19:30) e ' + (porta === 'ficha' ? 'a Ficha salva mudando só o Zenrelia' : 'o Plantão salva sem mexer') + ': nenhuma das 10 formas de dado antigo do Colírio da estadia passada ligado ao jantar toca, e nenhuma linha fica sem a marca da refeição', async () => {
    const S = casa(); if (porta === 'ficha') S.papel = 'gestao';
    const { page } = await pagina('v10' + id, DIA + 'T' + hora + ':00-03:00', S);
    const out = [];
    for (const [oque, extra] of V10_LEGADO) {
      await v7Repor(page, v7Base(Object.assign({}, QJ, extra)));
      await v8Jantar(page, '19:30');
      const [E, F, st] = await v10Salvar(page, porta, '');
      await v8Jantar(page, '18:30');
      const ids = v9Col(E);
      const toca = ids.some((x) => E.o[x].vale) || F.length > 0;
      const semMarca = ids.some((x) => E.o[x].linhas.some((l, i) => !E.o[x].marca[i]));
      out.push([oque, toca ? 'TOCA' : 'não toca', semMarca ? 'LINHA SEM A MARCA' : '', F.join(','), (st && /ERRO|sem a linha/.test(st)) ? st : '', ids.map((x) => x + ': ' + E.o[x].linhas.map((l, i) => l + (E.o[x].marca[i] ? ' [M]' : '')).join(' | ')).join(' ;; ')]);
    }
    console.log('      [' + id + '] ' + out.map((o) => o.join(' · ')).join('\n      [' + id + '] '));
    assert.deepStrictEqual(out.filter((o) => o[1] === 'TOCA' || o[2] || o[4]).map((o) => o[0]), []);
  });
}
// Contra o falso negativo (QA6128v9-02, a Q9-muda-noite do QA, que mata o mutante N9_09 — a comparação estreita no lugar da do item
// inteiro): à noite e de madrugada, com o jantar mudado, cada mudança de verdade pelo Plantão e pela Ficha vale (toca) e a linha não
// leva a marca da refeição.
const V10_MUDA = [
  ['o «tomar até» (uso contínuo desligado)', {}, CONT(false) + VALOR('fim', '2026-12-27')],
  ['a origem', {}, "row.querySelector('.mag-origem button[data-o=vet]').click();"],
  ['o tipo', {}, BOTAO('.mag-tipo button', 'Suplemento')],
  ['o para quê', {}, VALOR('motivo', 'olho seco Teste')],
  ['a frequência', {}, FREQ('alternado')],
  ['o início', {}, VALOR('ini', '2026-11-19')],
  ['o nome', {}, VALOR('m', 'Colírio Outro Teste')],
  ['o local da pomada', { u: 'pomada', q: '', local: 'orelha direita' }, VALOR('local', 'orelha esquerda')],
  ['a medida', {}, BOTAO('.medunits button', 'ml')],
  ['antes → depois do jantar', {}, QUANDO('rel', 'depois')],
  ['a dose', {}, VALOR('q', '2')],
  ['a observação', {}, VALOR('obs', 'Com comida Teste')],
  ['os minutos (30 → 15)', {}, QUANDO('min', '15')],
];
for (const [id, hora, porta] of [['V10-muda-noite', '21:00', 'plantao'], ['V10-muda-noite-ficha', '21:00', 'ficha'], ['V10-muda-madrugada', '05:30', 'plantao'], ['V10-muda-madrugada-ficha', '05:30', 'ficha']]) {
  prova(id, 'QA6128v9-02 (contra o falso negativo): às ' + hora + ', com o jantar a 19:30, mudar de verdade cada um dos 13 campos do Colírio da estadia passada pel' + (porta === 'ficha' ? 'a Ficha' : 'o Plantão') + ' faz ele valer (toca), e a linha não leva a marca da refeição', async () => {
    const S = casa(); if (porta === 'ficha') S.papel = 'gestao';
    const { page } = await pagina('v10' + id, DIA + 'T' + hora + ':00-03:00', S);
    const out = [];
    for (const [oque, extra, mexer] of V10_MUDA) {
      await v7Repor(page, v7Base(Object.assign({}, QJ, extra)));
      await v8Jantar(page, '19:30');
      const [E, F, st] = await v10Salvar(page, porta, mexer);
      await v8Jantar(page, '18:30');
      const ids = v9Col(E);
      const vale = ids.some((x) => E.o[x].vale), marca = ids.some((x) => E.o[x].marca.some(Boolean));
      out.push([oque, vale ? 'toca' : 'NÃO TOCA', marca ? 'COM A MARCA' : '', (st && /ERRO|sem a linha|✋/.test(st)) ? st.slice(0, 120) : '', F.join(','), ids.map((x) => x + ': ' + E.o[x].linhas.join(' | ')).join(' ;; ')]);
    }
    console.log('      [' + id + '] ' + out.map((o) => o.join(' · ')).join('\n      [' + id + '] '));
    assert.deepStrictEqual(out.filter((o) => o[1] !== 'toca' || o[2] || o[3]).map((o) => o[0]), []);
  });
}
prova('V10-u-marca', 'QA6128v9-01 — puras: a régua (mcrAgendaRegua) marca a troca só da refeição também com o dado antigo (pomada com a dose guardada, a dose com espaço, o «quando» sem o min), às 21:00 e às 05:30, pelas três portas da tela e pelo check-in, sem a «dose X → X» na linha; a dose e os minutos mudados de verdade não levam a marca; a medDoseMudouNaTroca e a medTrocaSoDaRefeicao', async () => {
  const { page } = await casaA();
  const r = await avaliar(page, (dia) => {
    const antes = REF_HORAS.jantar; REF_HORAS = Object.assign({}, REF_HORAS, { jantar: '19:30' });
    const b = { nome: 'Colírio Teste', q: '1', u: 'gota', tipo: 'medicamento', origem: 'tutor', continuo: true, dataInicio: '2026-11-18', historico: [{ quem: 'R', quando: '18/11 10:00', acao: 'Lançou', ts: new Date('2026-11-18T10:00:00-03:00').getTime() }] };
    const QJx = { quando: { min: 30, ref: 'jantar', rel: 'antes' }, derivado_de: 'quando', horarios: ['18:00'] };
    // o item como o formulário o grava (a mesma conta do coletarMedAgendaForm e do coletarQuandoBox)
    const tela = (p, mud) => { const it = Object.assign({}, p, { nome: String(p.nome).trim(), q: medEhLocal(p.u) ? '' : String(p.q).trim(), quando: { ref: p.quando.ref, rel: (p.quando.rel === 'depois') ? 'depois' : 'antes', min: (p.quando.min != null) ? (parseInt(p.quando.min, 10) || 0) : 45 } }, mud || {}); it.horarios = [medQuandoHorario(it.quando)]; it.derivado_de = 'quando'; return it; };
    const caso = (p, min, porta, mud) => { const g = mcrAgendaRegua({ col1: tela(p, mud) }, { col1: p }, {}, dia, min, 'Teste', '20/12 21:00', 1, porta); const L = ((g.itens.col1 || {}).historico || []).slice(1); return [!!g.trocados.col1, L.map((x) => (x.soRefeicao === true ? 'M ' : '') + x.acao.slice(0, 70))]; };
    const formas = [Object.assign({}, b, QJx), Object.assign({}, b, QJx, { u: 'pomada', q: '1', local: 'orelha' }), Object.assign({}, b, QJx, { q: '1 ' }), Object.assign({}, b, QJx, { quando: { ref: 'jantar', rel: 'antes' }, horarios: ['17:45'] })];
    const marcadas = [];
    [1260, 330].forEach((min) => { [undefined, 'plantao', 'ficha', 'vet', 'checkin'].forEach((porta) => { formas.forEach((f) => { marcadas.push(caso(f, min, porta)); }); }); });
    const reais = [caso(formas[0], 1260, 'plantao', { q: '2' }), caso(formas[2], 1260, 'ficha', { q: '2' }), caso(formas[3], 1260, 'plantao', { quando: { ref: 'jantar', rel: 'antes', min: 15 } }), caso(formas[1], 330, 'plantao', { local: 'orelha esquerda' })];
    const dose = [medDoseMudouNaTroca({ q: '1', u: 'pomada' }, { q: '', u: 'pomada' }), medDoseMudouNaTroca({ q: '1 ', u: 'gota' }, { q: '1', u: 'gota' }), medDoseMudouNaTroca({ q: 1, u: 'gota' }, { q: '1', u: 'gota' }),
      medDoseMudouNaTroca({ q: '1', u: 'gota' }, { q: '2', u: 'gota' }), medDoseMudouNaTroca({ q: '1', u: 'gota' }, { q: '1', u: 'ml' }), medDoseMudouNaTroca({ q: '1', u: 'gota ' }, { q: '1', u: 'gota' })];
    const so = [
      medTrocaSoDaRefeicao(formas[3], tela(formas[3]), ['18:45'], 'plantao'),
      medTrocaSoDaRefeicao(formas[3], tela(formas[3], { quando: { ref: 'jantar', rel: 'antes', min: 15 } }), ['19:15'], 'plantao'),
      medTrocaSoDaRefeicao(Object.assign({}, b, { horarios: ['18:00'] }), Object.assign({}, b, { horarios: ['19:00'] }), ['19:00'], 'plantao'),
      medTrocaSoDaRefeicao(formas[1], tela(formas[1]), ['19:00'], 'checkin'),
      medTrocaSoDaRefeicao(null, tela(formas[0]), ['19:00'], 'plantao'),
    ];
    REF_HORAS = Object.assign({}, REF_HORAS, { jantar: antes });
    return { marcadas, reais, dose, so };
  }, DIA);
  console.log('      [v10-u-marca] ' + JSON.stringify(r));
  assert.ok(r.marcadas.length === 40 && r.marcadas.every((x) => x[0] && x[1].length === 1 && /^M Horário mudou de /.test(x[1][0]) && !/dose|→/.test(x[1][0])), 'a troca só da refeição, com a marca e sem a «dose X → X»: ' + JSON.stringify(r.marcadas));
  assert.ok(r.reais.every((x) => x[0] && x[1].length && x[1].every((l) => !/^M /.test(l))), 'a mudança de verdade não leva a marca: ' + JSON.stringify(r.reais));
  assert.deepStrictEqual(r.dose, [false, false, false, true, true, false]);
  assert.deepStrictEqual(r.so, [true, false, false, true, false]);
});
prova('V10-estoque-legado', 'QA6128v9-03: o «Salvar agenda» sem mudar, com o estoque contável antigo (sem o restante; o restante como texto; os dois como texto; com consumo): nenhuma linha e não toca; a quantidade mudada de verdade continua gravando «Alterou estoque»', async () => {
  const { page } = await pagina('v10est', DIA + 'T09:30:00-03:00', casa());
  const out = [];
  for (const [oque, extra, mexer] of [
    ['contável sem o restante', { estoque: { modo: 'contavel', inicial: 30 } }, ''],
    ['restante como texto', { estoque: { modo: 'contavel', inicial: 30, restante: '12' } }, ''],
    ['os dois como texto', { estoque: { modo: 'contavel', inicial: '30', restante: '12' } }, ''],
    ['contável com consumo (30/12)', { estoque: { modo: 'contavel', inicial: 30, restante: 12 } }, ''],
    ['restante como texto e a quantidade mudada (30 → 40)', { estoque: { modo: 'contavel', inicial: 30, restante: '12' } }, VALOR('einicial', '40')],
    ['com consumo e a quantidade mudada (30 → 40)', { estoque: { modo: 'contavel', inicial: 30, restante: 12 } }, VALOR('einicial', '40')],
  ]) {
    await v7Repor(page, v7Base(extra));
    await v7Plantao(page, mexer);
    out.push([oque, ((await histDe(page, K.dolly)).col1 || []).slice(1), colDe(await montarFila(page))]);
  }
  console.log('      [v10-estoque] ' + JSON.stringify(out));
  assert.deepStrictEqual(out.map((o) => [o[0], o[1], o[2].length]), [['contável sem o restante', [], 0], ['restante como texto', [], 0], ['os dois como texto', [], 0], ['contável com consumo (30/12)', [], 0],
    ['restante como texto e a quantidade mudada (30 → 40)', ['Alterou estoque'], 0], ['com consumo e a quantidade mudada (30 → 40)', ['Alterou estoque'], 0]]);
  const u = await avaliar(page, () => {
    const X = (e) => ({ nome: 'X', horarios: ['08:00'], estoque: e });
    return [
      medDiffAcaoDaTela(X({ modo: 'contavel', inicial: 30 }), X({ modo: 'contavel', inicial: 30, restante: 30 })),
      medDiffAcaoDaTela(X({ modo: 'contavel', inicial: 30, restante: '12' }), X({ modo: 'contavel', inicial: 30, restante: 30 })),
      medDiffAcaoDaTela(X({ modo: 'contavel', inicial: '30', restante: '12' }), X({ modo: 'contavel', inicial: 30, restante: 30 })),
      medDiffAcaoDaTela(X({ modo: 'contavel', inicial: 30, restante: 12 }), X({ modo: 'contavel', inicial: 30, restante: 12 })),
      medDiffAcaoDaTela(X({ modo: 'contavel', inicial: 30, restante: 12 }), X({ modo: 'contavel', inicial: 30, restante: 30 })),
      medDiffAcaoDaTela(X({ modo: 'contavel', inicial: 30 }), X({ modo: 'contavel', inicial: 40, restante: 40 })),
      JSON.stringify(medNormParaDiff(X({ inicial: 30, restante: 12 })).estoque),
      medDiffAcaoDaTela(X({ modo: 'contavel', inicial: '30', restante: 12 }), X({ modo: 'contavel', inicial: 30, restante: 30 })),
      medDiffAcaoDaTela(X({ modo: 'contavel', restante: 12 }), X({ modo: 'contavel' })),
    ];
  });
  assert.deepStrictEqual(u, [null, null, null, null, 'Alterou estoque', 'Alterou estoque', '{"inicial":30,"modo":"contavel","restante":30}', null, null]);
});

// ================================================================== volta 11 (QA6128v10-01): o estoque mudado junto com a troca da refeição
// O estoque sozinho não faz o remédio da vez passada tocar (volta 2). À noite e de madrugada, com a refeição mudada em Configurações, o
// salvar que muda SÓ o estoque fazia a troca por datas sem a marca, e o remédio antigo voltava a tocar. Agora a marca fica.
const v11Linha = (E, ids) => ids.map((x) => x + ': ' + E.o[x].linhas.map((l, i) => l.slice(0, 90) + (E.o[x].marca[i] ? ' [M]' : '')).join(' | ')).join(' ;; ');
const V11_ESTOQUE = [
  ['a quantidade (30 → 40)', { estoque: { modo: 'contavel', inicial: 30, restante: 30 } }, VALOR('einicial', '40')],
  ['o nível do pote', { estoque: { modo: 'naocontavel', nivel: 'cheio' } }, "row.querySelector('.mag-est-nivel button[data-n=metade]').click();"],
];
for (const [id, hora, porta, jantar] of [['V11-estoque-noite', '21:00', 'plantao', true], ['V11-estoque-madrugada', '05:30', 'plantao', true], ['V11-estoque-noite-ficha', '21:00', 'ficha', true], ['V11-estoque-madrugada-ficha', '05:30', 'ficha', true],
  ['V11-estoque-manha', '09:30', 'plantao', true], ['V11-estoque-manha-ficha', '09:30', 'ficha', true], ['V11-estoque-noite-sem-jantar', '21:00', 'plantao', false], ['V11-estoque-noite-ficha-sem-jantar', '21:00', 'ficha', false]]) {
  prova(id, 'QA6128v10-01: às ' + hora + (jantar ? ', com o jantar mudado (19:30)' : ', sem mudar o jantar') + ', pel' + (porta === 'ficha' ? 'a Ficha' : 'o Plantão') + ', mudar SÓ o estoque do Colírio da estadia passada (a quantidade, o nível do pote) não faz ele tocar; a troca da refeição, se houver, leva a marca', async () => {
    const S = casa(); if (porta === 'ficha') S.papel = 'gestao';
    const { page } = await pagina('v11' + id, DIA + 'T' + hora + ':00-03:00', S);
    const out = [];
    for (const [oque, extra, mexer] of V11_ESTOQUE) {
      await v7Repor(page, v7Base(Object.assign({}, QJ, extra)));
      if (jantar) await v8Jantar(page, '19:30');
      const [E, F, st] = await v10Salvar(page, porta, mexer);
      await v8Jantar(page, '18:30');
      const ids = v9Col(E);
      const troca = ids.map((x) => E.o[x].linhas.map((l, i) => [l, E.o[x].marca[i]]).filter((y) => /^Horário mudou de /.test(y[0]))).flat();
      out.push([oque, (ids.some((x) => E.o[x].vale) || F.length) ? 'TOCA' : 'não toca', troca.some((y) => !y[1]) ? 'TROCA SEM A MARCA' : '', (st && /ERRO|sem a linha|✋/.test(st)) ? st.slice(0, 120) : '', F.join(','), v11Linha(E, ids)]);
    }
    console.log('      [' + id + '] ' + out.map((o) => o.join(' · ')).join('\n      [' + id + '] '));
    assert.deepStrictEqual(out.filter((o) => o[1] === 'TOCA' || o[2] || o[3]).map((o) => o[0]), []);
  });
}
// contra o falso negativo: o estoque mudado JUNTO com outra coisa de verdade continua tocando, sem a marca
const V11_ESTOQUE_E = [
  ['o estoque e a dose', { estoque: { modo: 'contavel', inicial: 30, restante: 30 } }, VALOR('einicial', '40') + VALOR('q', '2')],
  ['o estoque e a observação', { estoque: { modo: 'contavel', inicial: 30, restante: 30 } }, VALOR('einicial', '40') + VALOR('obs', 'Com comida Teste')],
  ['o estoque e os minutos (30 → 15)', { estoque: { modo: 'contavel', inicial: 30, restante: 30 } }, VALOR('einicial', '40') + QUANDO('min', '15')],
  ['o estoque e o para quê', { estoque: { modo: 'contavel', inicial: 30, restante: 30 } }, VALOR('einicial', '40') + VALOR('motivo', 'olho seco Teste')],
  ['o nível do pote e a origem', { estoque: { modo: 'naocontavel', nivel: 'cheio' } }, "row.querySelector('.mag-est-nivel button[data-n=metade]').click();row.querySelector('.mag-origem button[data-o=vet]').click();"],
  // o estoque vem ANTES do período, do local e dos «outros dados» na linha («Alterou estoque, período»): o começo igual não basta
  ['o estoque e o início', { estoque: { modo: 'contavel', inicial: 30, restante: 30 } }, VALOR('einicial', '40') + VALOR('ini', '2026-11-19')],
  ['o estoque e o «tomar até» (uso contínuo desligado)', { estoque: { modo: 'contavel', inicial: 30, restante: 30 } }, VALOR('einicial', '40') + CONT(false) + VALOR('fim', '2026-12-27')],
  ['o estoque e o tipo', { estoque: { modo: 'contavel', inicial: 30, restante: 30 } }, VALOR('einicial', '40') + BOTAO('.mag-tipo button', 'Suplemento')],
  ['o estoque e o local da pomada', { u: 'pomada', q: '', local: 'orelha direita', estoque: { modo: 'contavel', inicial: 30, restante: 30 } }, VALOR('einicial', '40') + VALOR('local', 'orelha esquerda')],
  // QA6128v11-01: o nome entra na linha como «dose» («Alterou dose, estoque»), mas a medDoseMudouNaTroca só olha a quantidade e a medida
  ['o estoque e o nome', { estoque: { modo: 'contavel', inicial: 30, restante: 30 } }, VALOR('einicial', '40') + VALOR('m', 'Colírio Outro Teste')],
];
for (const [id, hora, porta] of [['V11-estoque-e-noite', '21:00', 'plantao'], ['V11-estoque-e-madrugada', '05:30', 'plantao'], ['V11-estoque-e-noite-ficha', '21:00', 'ficha'], ['V11-estoque-e-madrugada-ficha', '05:30', 'ficha']]) {
  prova(id, 'QA6128v10-01 (contra o falso negativo): às ' + hora + ', com o jantar a 19:30, pel' + (porta === 'ficha' ? 'a Ficha' : 'o Plantão') + ', o estoque mudado junto com outro campo de verdade faz o Colírio da estadia passada valer (toca), e a linha não leva a marca', async () => {
    const S = casa(); if (porta === 'ficha') S.papel = 'gestao';
    const { page } = await pagina('v11' + id, DIA + 'T' + hora + ':00-03:00', S);
    const out = [];
    for (const [oque, extra, mexer] of V11_ESTOQUE_E) {
      await v7Repor(page, v7Base(Object.assign({}, QJ, extra)));
      await v8Jantar(page, '19:30');
      const [E, F, st] = await v10Salvar(page, porta, mexer);
      await v8Jantar(page, '18:30');
      const ids = v9Col(E);
      const vale = ids.some((x) => E.o[x].vale), marca = ids.some((x) => E.o[x].marca.some(Boolean));
      out.push([oque, vale ? 'toca' : 'NÃO TOCA', marca ? 'COM A MARCA' : '', (st && /ERRO|sem a linha|✋/.test(st)) ? st.slice(0, 120) : '', F.join(','), v11Linha(E, ids)]);
    }
    console.log('      [' + id + '] ' + out.map((o) => o.join(' · ')).join('\n      [' + id + '] '));
    assert.deepStrictEqual(out.filter((o) => o[1] !== 'toca' || o[2] || o[3]).map((o) => o[0]), []);
  });
}
// a prova do QA da volta 10 (Q10-mudado-ontem-noite): o remédio mudado ONTEM, durante a estadia, e a troca da refeição à noite sem mexer
prova('V11-mudado-ontem-noite', 'QA6128v10 (contra o falso negativo): o Colírio mudado ontem pelo Plantão (Alterou observação, 19/12); hoje às 21:00 o jantar muda e o Plantão salva sem mexer: os dois itens da corrente continuam valendo', async () => {
  const { page } = await pagina('v11ontem', DIA + 'T21:00:00-03:00', casa());
  const h = v7Lancou().concat([{ quem: 'Plantonista Teste', quando: '19/12/2026, 10:00:00', acao: 'Alterou observação', ts: ms('2026-12-19T10:00:00') }]);
  await v7Repor(page, v7Base(Object.assign({}, QJ, { obs: 'Teste', historico: h })));
  const E0 = await v9Estado(page);
  await v8Jantar(page, '19:30');
  const [E, F] = await v9Plantao(page, '');
  await v8Jantar(page, '18:30');
  const ids = v9Col(E);
  console.log('      [v11-ontem] antes: ' + JSON.stringify(v9Col(E0).map((x) => [x, E0.o[x].vale])) + ' · depois: ' + JSON.stringify(ids.map((x) => [x, E.o[x].vale])) + ' · ' + v11Linha(E, ids) + ' · fila ' + F.join(','));
  assert.ok(E0.o.col1.vale, 'antes da troca ele já valia');
  assert.ok(ids.length === 2 && ids.every((x) => E.o[x].vale), 'os dois itens da corrente precisam valer');
});
// puras: a régua e a medTrocaSoDaRefeicao com o estoque; e a prova do QA da volta 10 (Q10-u-reais): as mudanças de verdade sem a marca
prova('V11-u-estoque', 'QA6128v10-01 e 02 — puras: a mcrAgendaRegua às 21:00 e às 05:30, pelas portas da tela, do Cuidado Vet, do check-in e sem porta: o estoque mudado sozinho na troca da refeição leva a marca; com outro campo junto, não; as mudanças de verdade fora da dose, do min e do local não levam a marca; a medTrocaSoDaRefeicao com a hora nova diferente da derivada', async () => {
  const { page } = await casaA();
  const r = await avaliar(page, (dia) => {
    const antes = REF_HORAS.jantar; REF_HORAS = Object.assign({}, REF_HORAS, { jantar: '19:30' });
    const b = { nome: 'Colírio Teste', q: '1', u: 'gota', tipo: 'medicamento', origem: 'tutor', continuo: true, dataInicio: '2026-11-18', quando: { min: 30, ref: 'jantar', rel: 'antes' }, derivado_de: 'quando', horarios: ['18:00'], estoque: { modo: 'contavel', inicial: 30, restante: 30 }, historico: [{ quem: 'R', quando: '18/11 10:00', acao: 'Lançou', ts: new Date('2026-11-18T10:00:00-03:00').getTime() }] };
    const tela = (mud) => { const it = Object.assign({}, b, mud || {}); it.horarios = [medQuandoHorario(it.quando)]; return it; };
    const caso = (min, porta, mud, base) => { const bb = Object.assign({}, b, base || {}); const it = Object.assign({}, bb, mud || {}); it.horarios = [medQuandoHorario(it.quando)]; const g = mcrAgendaRegua({ col1: it }, { col1: bb }, {}, dia, min, 'Teste', '20/12 21:00', 1, porta); const L = ((g.itens.col1 || {}).historico || []).slice(1); return [min, porta || '-', JSON.stringify(mud), !!g.trocados.col1, L.some((x) => x.soRefeicao === true)]; };
    const so = [], junto = [], reais = [];
    const EST = [{ estoque: { modo: 'contavel', inicial: 40, restante: 40 } }, { estoque: { modo: 'naocontavel', nivel: 'metade' } }];
    // QA6128v11-02 (de quebra): o estoque de antes em outro modo (o pote → contável; sem estoque → contável) também é estoque sozinho
    const SO_BASE = [[{ estoque: { modo: 'naocontavel', nivel: 'metade' } }, { estoque: { modo: 'contavel', inicial: 20, restante: 20 } }], [{ estoque: undefined }, { estoque: { modo: 'contavel', inicial: 20, restante: 20 } }]];
    // QA6128v11-01: o nome e a medida («Alterou dose, estoque») e o antes → depois, junto com o estoque, não levam a marca
    const JUNTO = [{ obs: 'y' }, { q: '2' }, { motivo: 'x' }, { origem: 'vet' }, { quando: { min: 15, ref: 'jantar', rel: 'antes' } }, { nome: 'Outro Teste' }, { u: 'ml' }, { quando: { min: 30, ref: 'jantar', rel: 'depois' } }];
    // o que vem DEPOIS do estoque na linha da tela (o período, os «outros dados»); o check-in não compara esses (a medDiffAcao)
    const JUNTO_TELA = [{ dataInicio: '2026-11-19' }, { continuo: false, dataFim: '2026-12-27' }, { freq: { tipo: 'alternado', dias: [] } }, { tipo: 'suplemento' }, { freq: { tipo: 'dias', dias: ['seg', 'dom'] } }, { extraTeste: 'x' }];
    const REAIS = [{ tipo: 'suplemento' }, { freq: { tipo: 'alternado', dias: [] } }, { continuo: false, dataFim: '2026-12-27' }, { dataInicio: '2026-11-19' }, { origem: 'vet' }, { motivo: 'x' }, { obs: 'y' }, { nome: 'Outro Teste' }, { u: 'ml' }, { freq: { tipo: 'dias', dias: ['seg'] } }];
    [1260, 330].forEach((min) => { [undefined, 'plantao', 'ficha', 'vet', 'checkin'].forEach((porta) => {
      EST.forEach((e) => { so.push(caso(min, porta, e)); });
      SO_BASE.forEach(([base, m]) => { so.push(caso(min, porta, m, base)); });
      JUNTO.forEach((j) => { junto.push(caso(min, porta, Object.assign({}, EST[0], j))); });
      if (porta !== 'checkin') JUNTO_TELA.forEach((j) => { junto.push(caso(min, porta, Object.assign({}, EST[0], j))); });
      if (porta !== 'checkin') REAIS.forEach((m) => { reais.push(caso(min, porta, m)); });
    }); });
    const p = Object.assign({}, b), it = tela();
    const fn = [
      medTrocaSoDaRefeicao(p, Object.assign({}, it, EST[0]), it.horarios, 'plantao'),
      medTrocaSoDaRefeicao(p, Object.assign({}, it, EST[0], { obs: 'y' }), it.horarios, 'plantao'),
      medTrocaSoDaRefeicao(p, Object.assign({}, it, EST[0]), it.horarios, 'checkin'),
      medTrocaSoDaRefeicao(p, it, ['19:15'], 'plantao'),
      medTrocaSoDaRefeicao(p, Object.assign({}, it, EST[0]), ['19:15'], 'plantao'),
      medDiffAcaoDaTela(p, Object.assign({}, it, EST[0])),
      medLinhaNaoMuda(medDiffAcaoDaTela(p, Object.assign({}, it, EST[0]))),
      medDiffAcaoDaTela(p, Object.assign({}, it, EST[0], { nome: 'Outro Teste' })),
      medTrocaSoDaRefeicao(p, Object.assign({}, it, EST[0], { nome: 'Outro Teste' }), it.horarios, 'plantao'),
      medTrocaSoDaRefeicao(p, Object.assign({}, it, EST[0], { nome: 'Outro Teste' }), it.horarios, 'checkin'),
    ];
    REF_HORAS = Object.assign({}, REF_HORAS, { jantar: antes });
    return { so, junto, reais, fn };
  }, DIA);
  const ruins = r.so.filter((x) => !x[3] || !x[4]).concat(r.junto.filter((x) => !x[3] || x[4])).concat(r.reais.filter((x) => !x[3] || x[4]));
  console.log('      [v11-u-estoque] ' + r.so.length + ' + ' + r.junto.length + ' + ' + r.reais.length + ' casos; ruins: ' + JSON.stringify(ruins) + ' · fn ' + JSON.stringify(r.fn));
  assert.deepStrictEqual([r.so.length, r.junto.length, r.reais.length], [40, 128, 80]);
  assert.deepStrictEqual(ruins, []);
  assert.deepStrictEqual(r.fn, [true, false, true, false, false, 'Alterou estoque', true, 'Alterou dose, estoque', false, false]);
});

// ================================================================== rodar
(async () => {
  let ok = 0, falhou = 0, pulou = 0; const nomes = [];
  const escolhidas = fila.filter((p) => !FILTRO.length || FILTRO.some((f) => p.id.indexOf(f) === 0));
  if (chromium && escolhidas.some((p) => p.tela)) NAVEGADOR = await chromium.launch();
  for (const p of escolhidas) {
    if (p.tela && !NAVEGADOR) { pulou += 1; console.log('  - ' + p.id + ' PULADO (sem Playwright)'); continue; }
    try { await p.fn(); ok += 1; console.log('  ✓ ' + p.id + ' ' + p.nome); }
    catch (e) { falhou += 1; nomes.push(p.id); console.log('  ✗ ' + p.id + ' ' + p.nome + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 6).join('\n      ')); }
  }
  for (const k of Object.keys(PAGINAS)) {
    if (PAGINAS[k].erros.length) console.log('  (erros da página ' + k + ': ' + PAGINAS[k].erros.slice(0, 3).join(' | ') + ')');
    await PAGINAS[k].ctx.close();
  }
  if (NAVEGADOR) await NAVEGADOR.close();
  console.log('\nremedio-da-estadia209: ' + ok + ' passaram, ' + falhou + ' falharam' + (pulou ? (', ' + pulou + ' puladas') : '') + (nomes.length ? (' — ' + nomes.join(', ')) : ''));
  process.exit(falhou ? 1 : 0);
})();

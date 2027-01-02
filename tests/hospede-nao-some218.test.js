'use strict';

// Story 6.146 — quem está na casa não some do Plantão, e o remédio dele toca, quando outra hospedagem dele é gravada por último.
// Adriana: «remédio antigo não toca e nem de quem não está na hospedagem» (89). Os dois erros que esta prova guarda: o app esconder (e
// calar) quem está na casa, e o app mostrar (e tocar para) quem já foi embora.
//
// TABELA, QUADRO1, REGRA, QUADRO4 e GARANTIA = os Quadros 5, 1, 2 e 4 e a garantia da story, em função pura (vm do Node, sem navegador).
// As outras abrem o app INTEIRO no Chromium (375 × 667, toque), em dois aparelhos ligados ao mesmo banco de mentira: na RECEPÇÃO a mudança
// é feita pelos botões da tela; no PLANTÃO lê-se a lista, a comida do card, a ficha e o alarme. Só dados inventados («Teste»).
// AC16 a AC24 (2ª parte): o Plantão JÁ ABERTO recebe quem entrou e quem saiu em outro aparelho.
//
//   TZ=America/Sao_Paulo node tests/hospede-nao-some218.test.js      (e com TZ=UTC: o aparelho também fica em UTC)
//   PROVAS=TABELA,QUADRO1,REGRA,QUADRO4,GARANTIA node tests/…   (as puras, 3 segundos)
//   PROVAS=AC1,AC2 node tests/…                                       (só estas, com as variantes: AC1-futura, AC1-baixa…; rode em partes)
//   APP218=/outro/index.html node tests/…                             (a mesma prova em outra cópia: o vermelho e os defeitos plantados)

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const APP = path.resolve(process.env.APP218 || path.join(__dirname, '..', 'auaulandia', 'index.html'));
const html = fs.readFileSync(APP, 'utf8');
const FUSO = process.env.TZ || 'America/Sao_Paulo';
process.env.TZ = FUSO;   // a prova e o aparelho no mesmo fuso
const FILTRO = String(process.env.PROVAS || '').split(',').map((s) => s.trim()).filter(Boolean);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { chromium = null; }

const fila = [];
const prova = (id, nome, fn, tela) => fila.push({ id, nome, fn, tela: tela !== false });
const ANTEONTEM = '2026-12-28', ONTEM = '2026-12-29', HOJE = '2026-12-30', AMANHA = '2026-12-31';   // o dia da prova: quarta, 30/12/2026
const as = (h, d) => new Date((d || HOJE) + 'T' + h + ':00').getTime();
const BR = (iso) => iso.split('-').reverse().join('/');

// ================================================================== as funções do app, sem navegador
function funcao(nome, obrigatoria) {
  const m = new RegExp('\\n  (async )?function ' + nome + '\\(').exec(html);
  if (!m) { assert.ok(!obrigatoria, 'função ausente: ' + nome); return ''; }
  const inicio = m.index + 1, linha = html.slice(inicio, html.indexOf('\n', inicio));
  if (/\}\s*(\/[/*].*)?$/.test(linha) && linha.split('{').length === linha.split('}').length) return linha;
  return html.slice(inicio, html.indexOf('\n  }\n', inicio) + 4);
}
const ctx = vm.createContext({ console, CF_ESTADIAS: {}, EST_TODAS: {} });
vm.runInContext(['hospEstadiaGanha', 'mcrAgoraNaCasa', 'medEstadiaFimDia', 'medDiaLocalDe', 'hospSaidaCombinada', 'hospCriadaEm', 'hospPushTs', 'addDiasISO', 'medEstadiaPassouCheckin'].map((n) => funcao(n, true))
  .concat(['hospEstadiaDoDia', 'coEstadiaDe'].map((n) => funcao(n))).join('\n') + '\n' + /\n  (?:var|const) HOSP_PUSH_CHARS=[^\n]*/.exec(html)[0], ctx, { filename: 'hospedagens-puro.js' });
// a escolha de antes desta story: a gravada por último, e só depois se ela vale hoje
const escolhaAntiga = (L) => L.reduce((a, x) => (ctx.hospEstadiaGanha(x.e, a && a.e) ? x : a), null);
// a escolha do app. Na versão de antes a função não existe: lá a tabela cai pelo que o app mostra, e não por falta da função
const escolha = ctx.hospEstadiaDoDia ? (L, h) => ctx.hospEstadiaDoDia(L, h) : (L) => escolhaAntiga(L);
const naCasa = (x, h) => !!x && ctx.mcrAgoraNaCasa(x.e, h);
const ordens = (L) => (L.length < 2 ? [L] : L.flatMap((q, i) => ordens([...L.slice(0, i), ...L.slice(i + 1)]).map((r) => [q, ...r])));

// ------------------------------------------------------------------ as hospedagens da tabela (outubro de 2026)
// o `id` no formato do banco: os 8 primeiros caracteres são a hora em que a hospedagem nasceu (armadilha 2 da story)
const LETRAS = '-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz';
const idDe = (ts, fim) => { let r = '', t = ts; for (let i = 0; i < 8; i += 1) { r = LETRAS[t % 64] + r; t = Math.floor(t / 64); } return r + 'abcdefghijk' + fim; };
const em = (d, h) => as(h || '10:00', '2026-' + d);
const H = (n, entrada, saida, criada, o) => ({ n, id: idDe(em(...criada), n), e: Object.assign({ nome: 'Luna Teste', tutor: 'Ana Teste', raca: 'SRD', refKey: 'luna teste__ana teste', status: 'ativa', origem: 'checkin', assinatura: 'x',
  entrada: '2026-' + entrada, saida: saida ? '2026-' + saida : '', _ts: em(...criada) }, o || {}) });
const SEM_CHECKIN = { origem: 'aba-hospedes', assinatura: null };
const A = (o) => H('A', '10-09', '10-13', ['10-09', '08:00'], o);
const B = (o) => H('B', '10-20', '10-22', ['10-09', '15:00'], Object.assign({}, SEM_CHECKIN, o));
const X = (o) => H('X', '10-13', '10-15', ['10-10', '09:00'], o);
const X0 = (o) => H('X', '10-13', '', ['10-10', '09:00'], o);
const checkout = (d, h) => ({ status: 'finalizada', checkout: { ts: em(d, h || '09:00') } });
const baixa = (d, combinada) => ({ status: 'encerrada', saida: '2026-' + d, encerradaEm: '2026-' + d, encerradaTs: em(d, '09:00'), saida_combinada: '2026-' + combinada });
// a hospedagem que o Check-out abre (coAbrirFicha → coEstadiaDe); na versão de antes, a do índice
const noCheckoutAbre = (L, hoje) => {
  const r = escolha(L, hoje); if (!ctx.coEstadiaDe) return r;
  L.forEach((x) => { x.e.refKey = x.e.refKey || 'k'; }); ctx.EST_TODAS = Object.fromEntries(L.map((x) => [x.id, x.e])); ctx.CF_ESTADIAS = { [r.e.refKey]: r }; ctx.hojeISO = () => hoje;
  const a = ctx.coEstadiaDe(r.e.refKey); return L.find((x) => x.id === a.id);
};
// o «Finalizar check-out» tocado na tela que o app abre: a saída cai na hospedagem que ele escolher
let LEITURA = 0;   // em que ordem a tela leu as hospedagens ao abrir o Check-out: a TABELA passa por todas
const finalizarNaTela = (L, hoje, c) => { const o = ordens(L); Object.assign(noCheckoutAbre(o[LEITURA % o.length], hoje).e, c); return L; };
// ele voltou: a recepção salvou o formulário do check-in («ACRESCENTAR») da hospedagem `n`, que tinha ficado aberta
const voltouPela = (L, n, ts) => { const x = L.find((y) => y.n === n); if (x.e.status === 'ativa') Object.assign(x.e, { _ts: ts, checkinFeito: { ts, via: 'acrescentar' } }); return L; };
const DIA12 = '2026-10-12', DIA11 = '2026-10-11';
const T = (o) => H('T', '10-15', '10-18', ['10-10', '10:00'], o);                                 // a terceira da fila
const AL = (o) => A(Object.assign({ saida: '2026-10-14' }, o)), D = (o) => H('X', '10-12', '10-14', ['10-10', '09:00'], o);   // uma inteira dentro da outra
const misto = (o, a) => [A(a), H('X', '10-11', '10-12', ['10-09', '11:00'], o), H('Y', '10-13', '10-16', ['10-09', '12:00'], o)], DIA10 = '2026-10-10';   // uma dentro da primeira E outra emendada depois dela

// [id, situação, as hospedagens, dia, esperado, o que o app mostrava antes (com «!», o erro)]. Um por linha do Quadro 5 da story.
// 'fora' = não aparece no Plantão. Em `abre`, o que se confere é a hospedagem que a ficha e o Check-out abrem. '—' = não se compara.
const QUADRO5 = [
  ['Q1a', 'check-out caiu na B em 11/10', () => [A(), B(checkout('10-11'))], '10-11', 'fora', 'fora'],
  ['Q1b', 'o mesmo, dia 12', () => [A(), B(checkout('10-11'))], '10-12', 'fora', 'fora'],
  ['Q1c', 'o mesmo, dia 14', () => [A(), B(checkout('10-11'))], '10-14', 'fora', 'fora'],
  ['Q2a', 'a emendada com X, na véspera da emenda', () => [A(), X()], '10-12', 'A', '!fora'],
  ['Q2b', 'a emendada, no dia da emenda', () => [A(), X()], '10-13', 'X', 'X'],
  ['Q3a', 'check-out na X em 12/10, antes de ela começar', () => [A(), X(checkout('10-12'))], '10-12', 'fora', 'fora'],
  ['Q3b', 'o mesmo, dia 13', () => [A(), X(checkout('10-12'))], '10-13', 'fora', 'fora'],
  ['Q4a', 'saída antecipada em 12/10 pelo botão Finalizar', () => finalizarNaTela([A(), X()], DIA12, checkout('10-12')), '10-13', 'fora', 'fora'],
  ['Q4b', 'a mesma saída, com a A mexida depois da X', () => finalizarNaTela([A({ _ts: em('10-11', '15:00') }), X()], DIA12, checkout('10-12')), '10-13', 'fora', 'fora'],
  ['Q4c', 'o mesmo, com a X sem check-in', () => finalizarNaTela([A({ _ts: em('10-11', '15:00') }), X(SEM_CHECKIN)], DIA12, checkout('10-12')), '10-13', 'fora', 'fora'],
  ['Q4d', 'Finalizar no dia da emenda, com a A mexida depois da X', () => finalizarNaTela([A({ _ts: em('10-11', '15:00') }), X()], '2026-10-13', checkout('10-13')), '10-13', 'fora', 'fora'],
  ['Q4e', 'o mesmo, dia 14', () => finalizarNaTela([A({ _ts: em('10-11', '15:00') }), X()], '2026-10-13', checkout('10-13')), '10-14', 'fora', 'fora'],
  ['Q5', 'a mesma saída, com a X sem check-in', () => finalizarNaTela([A(), X(SEM_CHECKIN)], DIA12, checkout('10-12')), '10-13', 'fora', 'fora'],
  ['Q6', 'baixa na X em 12/10', () => [A(), X(baixa('10-12', '10-15'))], '10-13', 'fora', 'fora'],
  ['Q7a', 'uma só, aberta', () => [A()], '10-11', 'A', 'A'],
  ['Q7b', 'uma só, com check-out em 11/10', () => [A(checkout('10-11'))], '10-11', 'fora', 'fora'],
  ['Q8', 'bolsa já marcada na B', () => [A(), B({ checkout_etapa1: { ts: 1 } })], '10-12', 'A', '!fora'],
  ['Q9a', 'check-out na X no dia em que ela começa', () => [A(), X(checkout('10-13'))], '10-13', 'fora', 'fora'],
  ['Q9b', 'o mesmo, dia 14', () => [A(), X(checkout('10-13'))], '10-14', 'fora', 'fora'],
  ['Q10a', 'baixa na A em 13/10, X segue', () => [A(baixa('10-13', '10-13')), X()], '10-13', 'X', 'X'],
  ['Q10b', 'check-out na A em 13/10, com a A mexida depois da X; X segue', () => [A(Object.assign(checkout('10-13'), { _ts: em('10-12') })), X()], '10-13', 'X', '!fora'],
  ['Q11', 'antiga aberta sem saída desde 01/08 e outra (05 a 08) com check-out', () => [H('O', '08-01', '', ['08-01']), H('Y', '10-05', '10-08', ['10-05'], checkout('10-08'))], '10-11', 'fora', 'fora'],
  ['Q12', 'check-out na B e outra reserva gravada depois', () => [A(), B(checkout('10-11')), H('C', '10-25', '10-27', ['10-11', '16:00'], SEM_CHECKIN)], '10-12', 'fora', 'fora'],
  ['Q13', 'baixa na X em 13/10 e reserva gravada depois', () => [A(), X(baixa('10-13', '10-15')), B({ _ts: em('10-12') })], '10-13', 'fora', 'fora'],
  ['REQ-001a', 'emendada sem data de saída', () => [A(), X0()], '10-12', 'A', '!fora'],
  ['REQ-001b', 'a mesma, depois do Finalizar de 12/10', () => finalizarNaTela([A(), X0()], DIA12, checkout('10-12')), '10-13', 'fora', 'fora'],
  ['REQ-001c', 'o mesmo, dia 14', () => finalizarNaTela([A(), X0()], DIA12, checkout('10-12')), '10-14', 'fora', 'fora'],
  ['REL-001a', 'check-out na B e a A mexida DEPOIS', () => [A({ _ts: em('10-11', '15:00') }), B(checkout('10-11'))], '10-11', 'fora', '!A'],
  ['REL-001b', 'o mesmo, dia 12', () => [A({ _ts: em('10-11', '15:00') }), B(checkout('10-11'))], '10-12', 'fora', '!A'],
  ['REL-002', 'ficha aberta às 23:58 de 12/10, Finalizar às 00:03', () => finalizarNaTela([A(), X()], DIA12, checkout('10-13', '00:03')), '10-13', 'fora', 'fora'],
  ['N1', 'hospedado com reserva B depois', () => [A(), B()], '10-12', 'A', '!fora'],
  ['N2', 'o mesmo, no dia da saída', () => [A(), B()], '10-13', 'A', '!fora'],
  ['N3', 'em dobro, baixa de limpeza na cópia velha; check-in mais novo', () => [H('D', '10-09', '10-13', ['10-01'], Object.assign({}, SEM_CHECKIN, baixa('10-10', '10-13'))), A()], '10-11', 'A', 'A'],
  ['N4', 'saiu (o check-out caiu na B) e voltou no mesmo dia', () => [A(), B(checkout('10-11')), H('V', '10-11', '10-14', ['10-11', '18:00'])], '10-11', 'V', 'V'],
  ['N5', 'voltou 2 dias depois; a B com check-out antigo', () => [A({ saida: '2026-10-12' }), B(checkout('10-11')), H('V', '10-13', '10-14', ['10-13', '09:00'])], '10-13', 'V', 'V'],
  ['N6', 'antiga aberta sem saída e a vencida sem baixa', () => [H('O', '08-01', '', ['08-01']), A()], '10-20', 'fora', 'fora'],
  ['N7', 'em dobro, check-out na mais velha', () => [A(checkout('10-11')), H('D', '10-09', '10-13', ['10-09', '12:00'])], '10-11', 'fora', '!D'],
  ['N8', 'aberta sem saída com reserva B', () => [A({ saida: '' }), B()], '10-12', 'A', '!fora'],
  ['N9', 'a B cancelada', () => [A(), B({ status: 'cancelada' })], '10-12', 'A', 'A'],
  ['E1', 'a vencida ontem sem baixa, com reserva B', () => [A(), B()], '10-14', 'abre A', '!abre B'],
  ['E2', 'aberta sem saída, outra cancelada que começou depois, e reserva B', () => [A({ saida: '' }), B(), H('Z', '10-11', '10-12', ['10-11', '09:00'], { status: 'cancelada' })], '10-12', 'abre A', '!abre B'],
  ['E3', 'aberta sem saída gravada por último, e a A, que venceu ontem', () => [A(), H('O', '10-01', '', ['10-01'], { _ts: em('10-12') })], '10-14', 'O', 'O'],
  ['E4', 'antiga sem saída, mexida depois do check-out feito em outra', () => [H('O', '08-01', '', ['08-01'], { _ts: em('10-09') }), H('Y', '10-05', '10-08', ['10-05'], checkout('10-08'))], '10-11', 'fora', '!O'],
  ['E5', 'reserva em dobro, sem check-in, gravada depois, com baixa em 11/10', () => [A(), H('D', '10-09', '10-13', ['10-09', '12:00'], Object.assign({}, SEM_CHECKIN, baixa('10-11', '10-13')))], '10-11', 'A', '!fora'],
  ['E6', 'saiu e voltou no mesmo dia; alguém mexe depois na A, já finalizada', () => [A(Object.assign(checkout('10-11'), { _ts: em('10-11', '19:00') })), H('V', '10-11', '10-14', ['10-11', '18:00'])], '10-11', 'V', '!fora'],
  ['E7', 'check-out na B em 11/10; voltou em 12/10 pela mesma A (formulário do check-in)', () => [A({ _ts: em('10-12', '09:00'), checkinFeito: { ts: em('10-12', '09:00'), via: 'acrescentar' } }), B(checkout('10-11'))], '10-12', 'A', 'A'],
  ['E8', 'o mesmo, e a comida mudada depois', () => [A({ _ts: em('10-12', '15:00'), _ultimaEdicao: { via: 'mudar-comida-remedio', ts: 1 }, checkinFeito: { ts: em('10-12', '09:00'), via: 'acrescentar' } }), B(checkout('10-11'))], '10-12', 'A', 'A'],
  ['E9', 'A sem data de saída, e a X, sem check-in, com baixa em 13/10', () => [A({ saida: '' }), X(Object.assign({}, SEM_CHECKIN, baixa('10-13', '10-15')))], '10-13', 'A', '!fora'],
  ['E10', 'A que venceu ontem, com o check-out caído na B e mexida depois', () => [A({ _ts: em('10-11', '15:00') }), B(checkout('10-11'))], '10-14', 'abre B', '!abre A'],
  ['L1', 'limite, igual a antes: em dobro, as duas com check-in, baixa na gravada por último', () => [A(), H('D', '10-09', '10-13', ['10-09', '12:00'], baixa('10-11', '10-13'))], '10-11', 'fora', 'fora'],
  ['L2', 'o mesmo limite, com as duas sem check-in', () => [A(SEM_CHECKIN), H('D', '10-09', '10-13', ['10-09', '12:00'], Object.assign({}, SEM_CHECKIN, baixa('10-11', '10-13')))], '10-11', 'fora', 'fora'],
  ['F1a', 'três em fila, Finalizar em 12/10', () => finalizarNaTela([A(), X(), T()], DIA12, checkout('10-12')), '10-13', 'fora', 'fora'],
  ['F1b', 'o mesmo, quando a terceira começa', () => finalizarNaTela([A(), X(), T()], DIA12, checkout('10-12')), '10-15', 'fora', 'fora'],
  ['F1c', 'a F1a, com X e T sem check-in', () => finalizarNaTela([A(), X(SEM_CHECKIN), T(SEM_CHECKIN)], DIA12, checkout('10-12')), '10-13', 'fora', 'fora'],
  ['F2', 'três em fila, e ele fica', () => [A(), X(), T()], '10-15', 'T', 'T'],
  ['F3', 'a F1, e ele volta em 15/10 pelo formulário do check-in na T', () => voltouPela(finalizarNaTela([A(), X(), T()], DIA12, checkout('10-12')), 'T', em('10-15', '09:00')), '10-15', 'T', '—'],
  ['D1', 'uma dentro da outra, Finalizar em 11/10', () => finalizarNaTela([AL(), D()], DIA11, checkout('10-11')), '10-12', 'fora', 'fora'],
  ['D2', 'a D1, com a A mexida por último', () => finalizarNaTela([AL({ _ts: em('10-10', '20:00') }), D()], DIA11, checkout('10-11')), '10-12', 'fora', 'fora'],
  ['D3', 'a D1, com a X sem check-in', () => finalizarNaTela([AL(), D(SEM_CHECKIN)], DIA11, checkout('10-11')), '10-12', 'fora', 'fora'],
  ['D4', 'uma dentro da outra, e ele fica', () => [AL(), D()], '10-12', 'X', 'X'],
  ['D5', 'a D1, e ele volta em 12/10 pelo formulário do check-in na X', () => voltouPela(finalizarNaTela([AL(), D()], DIA11, checkout('10-11')), 'X', em('10-12', '09:00')), '10-12', 'X', '—'],
  ['D6', 'a D1, e ele volta em 12/10 num check-in novo (12 a 13); no dia 14 segue pela X', () => finalizarNaTela([AL(), D()], DIA11, checkout('10-11')).concat(H('V', '10-12', '10-13', ['10-12', '09:00'])), '10-14', 'X', '—'],
  ['D7', 'Finalizar em 11/10 na A (até 13), e uma reserva de 14 a 16: é outra vinda', () => finalizarNaTela([A(), H('R', '10-14', '10-16', ['10-10', '09:00'], SEM_CHECKIN)], DIA11, checkout('10-11')), '10-14', 'R', '!fora'],
  ['D8', 'check-out gravado na A em 12/10, a véspera; X emendada aberta, sem novo check-in', () => [A(checkout('10-12')), X()], '10-13', 'fora', '!X'],
  ['M1', 'uma dentro da primeira E outra emendada depois dela, Finalizar em 10/10: cai na emendada', () => finalizarNaTela(misto(), DIA10, checkout('10-10')), '10-11', 'fora', 'fora'],
  ['M2', 'a M1, com as duas seguintes sem check-in', () => finalizarNaTela(misto(SEM_CHECKIN), DIA10, checkout('10-10')), '10-12', 'fora', 'fora'],
  ['M3', 'a M1, com a A mexida por último', () => finalizarNaTela(misto({}, { _ts: em('10-10', '08:00') }), DIA10, checkout('10-10')), '10-11', 'fora', 'fora'],
  ['M4', 'a M1, com a de dentro terminando junto com a primeira', () => finalizarNaTela(misto().map((x) => (x.n === 'X' ? H('X', '10-11', '10-13', ['10-09', '11:00']) : x)), DIA10, checkout('10-10')), '10-12', 'fora', 'fora'],
  ['M5', 'as três, e ele fica', () => misto(), '10-11', 'X', '!fora'],
  ['M6', 'a M1, e ele volta em 11/10 pelo formulário do check-in na de dentro', () => voltouPela(finalizarNaTela(misto(), DIA10, checkout('10-10')), 'X', em('10-11', '09:00')), '10-11', 'X', '—'],
  ['M7a', 'check-out gravado na A no dia da emenda; ele segue na X e na T', () => [A(checkout('10-13')), X(), T()], '10-15', 'T', 'T'],
  ['M7b', 'o mesmo, dia 16', () => [A(checkout('10-13')), X(), T()], '10-16', 'T', 'T'],
  ['M8', 'check-out caiu na B em 11/10; X emendada com a A, sem novo check-in', () => [A(), B(checkout('10-11')), X()], '10-14', 'fora', '!X'],
];
const mostra = (esc, L, dia, abre) => { const r = esc(L, dia); return abre ? 'abre ' + r.n : (naCasa(r, dia) ? r.n : 'fora'); };

prova('TABELA', 'Quadro 5: as 73 linhas, em todas as ordens de leitura, com o resultado esperado', () => {
  assert.strictEqual(QUADRO5.length, 73); assert.strictEqual(new Set(QUADRO5.map((l) => l[0])).size, 73);
  const erradas = [];
  for (const [id, texto, monta, dia, esperado] of QUADRO5) {
    const vistos = [...new Set([0, 1, 2, 3, 4, 5].flatMap((n) => { LEITURA = n; return ordens(monta()).map((o) => mostra(escolha, o, '2026-' + dia, /^abre/.test(esperado))); }))].join(' ou '); LEITURA = 0;
    if (process.env.LINHAS) console.log('      ' + id.padEnd(9) + (vistos === esperado ? 'certo  ' : 'ERRADO ') + dia + ' · ' + texto + ': esperado ' + esperado + ', veio ' + vistos);
    if (vistos !== esperado) erradas.push(id + ' (esperado ' + esperado + ', veio ' + vistos + ')');
  }
  assert.deepStrictEqual(erradas, [], erradas.length + ' de 73 linhas erradas: ' + erradas.join('; '));
}, false);

prova('TABELA-antes', 'a coluna «antes» do Quadro 5 é a da versão sem o conserto: 20 linhas erradas, e nas outras que se comparam nada muda', () => {
  const errou = [];
  for (const [id, , monta, dia, esperado, antes] of QUADRO5) {
    if (['Q4a', 'Q4b', 'Q4c', 'Q4d', 'Q4e', 'Q5', 'REQ-001b', 'REQ-001c', 'REL-002', 'F1a', 'F1b', 'F1c', 'D1', 'D2', 'D3', 'M1', 'M2', 'M3', 'M4'].includes(id)) { assert.strictEqual(antes, esperado, id); continue; }   // a tela de antes escolhia por outra régua
    if (['F3', 'D5', 'D6', 'D7', 'M6'].includes(id)) continue;   // idem; a coluna é a da story, e aqui não se compara
    assert.strictEqual(mostra(escolhaAntiga, monta(), '2026-' + dia, /^abre/.test(esperado)), antes.replace('!', ''), id);
    assert.strictEqual(antes[0] === '!', antes.replace('!', '') !== esperado, id); if (antes[0] === '!') errou.push(id);
  }
  assert.strictEqual(errou.length, 20, errou.join(' '));
}, false);

prova('QUADRO1', 'Quadro 1: os seis passos, cada um com a beirada que o separa do vizinho', () => {
  const casos = [   // [passo, as hospedagens, dia, qual vale]
    ['2 começa hoje', [H('H', '10-12', '10-15', ['10-01']), B()], 'H'], ['2 sai hoje', [A({ saida: '2026-10-12' }), B()], 'A'], ['2 sem data de saída', [A({ saida: '' }), B()], 'A'],
    ['3 a antiga sem data, com outra que cobre o dia, gravada antes dela', [H('O', '10-01', '', ['10-12']), A()], 'A'], ['3 as duas sem data de saída: a que começou depois', [H('O', '10-01', '', ['10-01']), A({ saida: '' })], 'A'],
    ['3 a outra começou no mesmo dia: vale a gravada por último', [A({ saida: '', _ts: em('10-11') }), H('D', '10-09', '10-14', ['10-09', '12:00'])], 'A'],
    ['3 quem já saiu por outra não derruba a aberta sem data', [H('O', '10-01', '', ['10-11', '12:00'], { checkinFeito: { ts: em('10-11', '12:00') } }), H('X', '10-10', '10-16', ['10-09']), H('Y', '10-10', '10-11', ['10-10'], checkout('10-11'))], 'O'],
    ['3 quem tem data de saída não é «a antiga esquecida»', [H('L', '10-01', '10-20', ['10-11']), A()], 'L'],
    ['4 duas que cobrem o dia: a gravada por último', [A(), H('D', '10-09', '10-14', ['10-09', '12:00'])], 'D'],
    ['5 a que venceu ontem, antes da reserva', [A({ saida: '2026-10-11' }), B()], 'A'], ['5 a que venceu anteontem não', [A({ saida: '2026-10-10' }), B()], 'B'], ['5 a de ontem, já com baixa, não', [A(baixa('10-11', '10-11')), B()], 'B'],
    ['6 só reservas: a gravada por último', [B(), H('C', '10-25', '10-27', ['10-11'], SEM_CHECKIN)], 'C'], ['6 a excluída só vale sozinha', [A({ saida: '2026-10-01' }), B({ status: 'cancelada' })], 'A'], ['6 só a excluída', [B({ status: 'cancelada' })], 'B'],
  ], erradas = [];
  for (const [nome, L, esperado] of casos) for (const o of ordens(L)) { const veio = escolha(o, DIA12).n; if (veio !== esperado) erradas.push(nome + ': ' + veio); }
  assert.deepStrictEqual([...new Set(erradas)], []);
}, false);

// ------------------------------------------------------------------ o Quadro 2, linha por linha (Y fechada tira, ou não, a X aberta)
// cada linha com a beirada que a separa da vizinha. `fica`: a X continua valendo no dia
prova('REGRA', 'Quadro 2: cada linha e cada beirada (a saída registrada em outra hospedagem tira a que está aberta, ou não)', () => {
  const x = (o) => H('X', '10-10', '10-16', ['10-10', '08:00'], o), dia = '2026-10-12';
  const x5 = (o) => H('X', '10-10', '10-16', ['10-07'], o), y5 = (a, b) => H('Y', a, b, ['10-05'], checkout('10-09')), z5 = (h, o) => H('Z', '10-09', '10-10', ['10-09', h], o);   // linha 5: o check-out é de 09/10, às 09:00
  const p5 = (b, o) => H('P', '10-05', b, ['10-04'], o);   // a hospedagem em que ele estava, e que ficou aberta
  const casos = [
    // a condição de entrada: o dia em que a saída foi registrada é a entrada de X ou depois
    ['0 o check-out é de antes de X chegar', H('X', '10-10', '10-16', ['10-07']), H('Y', '10-05', '10-09', ['10-08'], checkout('10-09')), 'fica'],
    ['0 o check-out é do dia em que X chegou', x(), H('Y', '10-11', '10-20', ['10-11'], checkout('10-10', '12:00')), 'sai'],
    ['0 a outra está aberta', x(), H('Y', '10-20', '10-22', ['10-11']), 'fica'],
    ['0 a outra foi excluída', x(), H('Y', '10-20', '10-22', ['10-11'], { status: 'cancelada', checkout: { ts: em('10-12', '09:00') } }), 'fica'],
    // 1: o check-out, e X nasceu (ou o formulário do check-in foi salvo) depois dele
    ['1 X nasceu depois do check-out', H('X', '10-12', '10-16', ['10-12', '18:00']), H('Y', '10-12', '10-14', ['10-11'], checkout('10-12')), 'fica'],
    ['1 o formulário do check-in foi salvo depois', x({ checkinFeito: { ts: em('10-12', '09:01') } }), H('Y', '10-20', '10-22', ['10-11'], checkout('10-12')), 'fica'],
    ['1 o formulário foi salvo antes', x({ checkinFeito: { ts: em('10-12', '08:59') } }), H('Y', '10-20', '10-22', ['10-11'], checkout('10-12')), 'sai'],
    ['1 o check-out sem hora não prova que ele voltou', x({ checkinFeito: { ts: em('10-12', '09:01') } }), H('Y', '10-10', '10-12', ['10-11'], { status: 'finalizada', checkout: {} }), 'sai'],
    // 2: o check-out, e X começa na entrada de Y ou antes: sai, mesmo mexida depois
    ['2 X começa antes, mexida depois', x({ _ts: em('10-12', '20:00') }), H('Y', '10-20', '10-22', ['10-11'], checkout('10-12')), 'sai'],
    ['2 X começa no mesmo dia, mexida depois', x({ _ts: em('10-12', '20:00') }), H('Y', '10-10', '10-12', ['10-09'], checkout('10-12')), 'sai'],
    ['2 X começa depois, mexida depois: não é esta linha', x({ _ts: em('10-12', '20:00') }), H('Y', '10-09', '10-12', ['10-09'], checkout('10-12')), 'fica'],
    // 3: a baixa na que nunca teve check-in não tira a que teve
    ['3 baixa na reserva sem check-in, X com check-in', x(), H('Y', '10-10', '10-16', ['10-11'], Object.assign({}, SEM_CHECKIN, baixa('10-12', '10-16'))), 'fica'],
    ['3 as duas sem check-in', x(SEM_CHECKIN), H('Y', '10-10', '10-16', ['10-11'], Object.assign({}, SEM_CHECKIN, baixa('10-12', '10-16'))), 'sai'],
    ['3 as duas com check-in', x(), H('Y', '10-10', '10-16', ['10-11'], baixa('10-12', '10-16')), 'sai'],
    ['3 saída antecipada na que não teve check-in: não é esta linha', x(), H('Y', '10-10', '10-16', ['10-11'], Object.assign({}, SEM_CHECKIN, { status: 'encerrada', saida: '2026-10-12', saida_real: '2026-10-12', encerradaEm: '2026-10-12', encerradaTs: em('10-12'), credito_noites: 4, saida_antecipada: { em: '2026-10-12', noites: 4, ts: em('10-12') } })), 'sai'],
    // 4: o resto, pelo «gravada por último» e pela saída combinada
    ['4 baixa em Y, gravada antes de X', x(), H('Y', '10-10', '10-16', ['10-09'], baixa('10-12', '10-16')), 'fica'],
    ['4 baixa em Y, gravada no mesmo instante', x(), H('Y', '10-10', '10-16', ['10-10', '08:00'], baixa('10-12', '10-16')), 'sai'],
    ['4 a saída combinada de Y é o dia em que X chega (emenda)', x(), H('Y', '10-05', '10-10', ['10-11'], baixa('10-10', '10-10')), 'fica'],
    ['4 a saída combinada de Y é depois de X chegar', x(), H('Y', '10-05', '10-11', ['10-11'], baixa('10-11', '10-11')), 'sai'],
    ['4 check-out em Y que começou antes, com a saída combinada depois de X chegar', x(), H('Y', '10-05', '10-14', ['10-11'], checkout('10-12')), 'sai'],
    // a hospedagem sem o campo `status` é ativa; a fechada sem data de fim vale como saída registrada depois; a saída combinada manda, e não a data em que saiu
    ['4 X sem o campo status', x({ status: undefined }), H('Y', '10-20', '10-22', ['10-11'], checkout('10-12')), 'sai'],
    ['4 a outra sem o campo status está aberta', x(), H('Y', '10-20', '10-22', ['10-11'], { status: undefined }), 'fica'],
    ['2 check-out sem hora e sem data de saída: não se sabe o dia, vale como depois', x(), H('Y', '10-11', '', ['10-09'], { status: 'finalizada', checkout: {} }), 'sai'],
    ['4 baixa em Y no dia em que X chega, com a saída combinada depois', x(), H('Y', '10-05', '10-14', ['10-11'], baixa('10-10', '10-14')), 'sai'],
    // 5: o check-out ANTES de X começar. X estava marcada até a saída combinada de Y: sai; volta com o check-in, em qualquer hospedagem dele
    ['5 X começa dentro de Y', x5(), y5('10-05', '10-20'), 'sai'], ['5 X começa no dia da saída combinada', x5(), y5('10-05', '10-10'), 'sai'], ['5 X começa no dia seguinte a ela', x5(), y5('10-05', '10-09'), 'fica'],
    ['5 Y sem data de saída', x5(), y5('10-05', ''), 'fica'], ['5 X começa no mesmo dia de Y', x5(), y5('10-10', '10-20'), 'sai'], ['5 X começa antes de Y', x5(), y5('10-11', '10-20'), 'fica'],
    ['5 baixa, e não check-out', x5(), H('Y', '10-05', '10-20', ['10-08'], baixa('10-09', '10-20')), 'fica'],
    ['5 saída antecipada, e não check-out', x5(), H('Y', '10-05', '10-20', ['10-08'], Object.assign(baixa('10-09', '10-20'), { saida_antecipada: { em: '2026-10-09', noites: 11, ts: em('10-09') } })), 'fica'],
    ['5 X nasceu depois do check-out', H('X', '10-10', '10-16', ['10-09', '12:00'], SEM_CHECKIN), y5('10-05', '10-20'), 'fica'], ['5 o formulário do check-in de X salvo depois', x5({ checkinFeito: { ts: em('10-12', '08:00') } }), y5('10-05', '10-20'), 'fica'],
    ['5 o formulário de X salvo antes', x5({ checkinFeito: { ts: em('10-09', '08:59') } }), y5('10-05', '10-20'), 'sai'], ['5 X mexida depois do check-out, sem check-in', x5({ _ts: em('10-10', '20:00') }), y5('10-05', '10-20'), 'sai'],
    ['5 check-in dele em outra, depois', x5(), y5('10-05', '10-20'), 'fica', z5('18:00')], ['5 o mesmo check-in, e ele já saiu dessa outra no dia dela', x5(), y5('10-05', '10-20'), 'fica', z5('18:00', { status: 'encerrada', saida: '2026-10-10', encerradaEm: '2026-10-10' })],
    ['5 check-in dele em outra, antes', x5(), y5('10-05', '10-20'), 'sai', z5('08:00')], ['5 check-in de depois, excluído', x5(), y5('10-05', '10-20'), 'sai', z5('18:00', { status: 'cancelada' })], ['5 reserva lançada depois, sem check-in', x5(), y5('10-05', '10-20'), 'sai', z5('18:00', SEM_CHECKIN)],
    // 5, a segunda metade: o check-out caiu na emendada (Y); X estava marcada até a saída da que ele deixou (P), e cai com ela
    ['5 X começa dentro da que ele deixou', x5(), y5('10-12', '10-20'), 'sai', p5('10-13')], ['5 X começa no dia da saída dela', x5(), y5('10-12', '10-20'), 'sai', p5('10-10')], ['5 X começa no dia seguinte a ela', x5(), y5('10-12', '10-20'), 'fica', p5('10-09')],
    ['5 a que ele deixou, sem data de saída', x5(), y5('10-12', '10-20'), 'fica', p5('', { _ts: 1 })], ['5 a outra só começa depois do check-out', x5(), y5('10-12', '10-20'), 'fica', H('P', '10-10', '10-11', ['10-04'])],
    ['5 a outra foi excluída', x5(), y5('10-12', '10-20'), 'fica', p5('10-13', { status: 'cancelada' })], ['5 limite: a que ele deixou teve baixa depois', x5(), y5('10-12', '10-20'), 'fica', p5('10-09', baixa('10-09', '10-13'))],
    ['5 a outra ficou: o check-out foi na de antes, no dia da emenda', x5(), y5('10-05', '10-09'), 'fica', H('P', '10-09', '10-11', ['10-06'])], ['5 o mesmo, mas esse check-out tirou a outra (linha 4)', x5(), y5('10-05', '10-09'), 'sai', H('P', '10-08', '10-11', ['10-04'])],
    ['5 a outra foi lançada à mão depois do check-out', x5(), y5('10-12', '10-20'), 'fica', H('P', '10-09', '10-11', ['10-09', '18:00'], SEM_CHECKIN)],
    ['5 dentro da que ele deixou, mas foi baixa', x5(), H('Y', '10-12', '10-20', ['10-08'], baixa('10-09', '10-20')), 'fica', p5('10-11')], ['5 dentro da que ele deixou, e o check-in de X salvo depois', x5({ checkinFeito: { ts: em('10-12', '08:00') } }), y5('10-12', '10-20'), 'fica', p5('10-13')],
  ], erradas = [];
  for (const [nome, xx, y, esperado, z] of casos) for (const L of ordens([xx, y].concat(z || []))) { const r = escolha(L, dia), veio = r === xx ? 'fica' : 'sai'; if (veio !== esperado) erradas.push(nome + ': ' + veio); }
  assert.deepStrictEqual([...new Set(erradas)], []);
}, false);

prova('QUADRO4', 'Quadro 4: o Check-out da emendada abre a continuação; cada condição que falta deixa a de agora', () => {
  const casos = [   // [situação, as hospedagens, qual o Check-out abre, o dia (sem ele, 12/10)]
    ['a emendada, gravada depois', () => [A(), X()], 'X'], ['a emendada sem data de saída', () => [A(), X0()], 'X'], ['a continuação começa antes do fim da de agora', () => [A({ saida: '2026-10-14' }), X()], 'X'],
    ['a de agora sem data de saída', () => [A({ saida: '' }), X()], 'A'], ['a outra começa depois da saída', () => [A(), X({ entrada: '2026-10-14' })], 'A'], ['a outra termina no mesmo dia', () => [A(), X({ saida: '2026-10-13' })], 'A'],
    ['a outra foi gravada antes', () => [A(), X({ _ts: em('10-08') })], 'X'], ['no dia da emenda, a outra gravada antes', () => [A(), X({ _ts: em('10-08') })], 'X', '2026-10-13'],
    ['duas continuações: a gravada por último', () => [A({ _ts: em('10-12') }), X(), H('W', '10-13', '10-17', ['10-11'])], 'W'],
    ['duas continuações: a gravada por último, mesmo terminando antes', () => [A({ _ts: em('10-12') }), X({ _ts: em('10-11', '12:00') }), H('W', '10-13', '10-17', ['10-11'])], 'X'],
    ['a outra começou ontem, gravada antes: as duas já valem hoje, e fica a de agora', () => [A({ _ts: em('10-12') }), X({ entrada: '2026-10-11' })], 'A'],
    ['as duas começam hoje: a reserva de antes não é continuação do check-in de hoje', () => [H('A', '10-12', '10-14', ['10-12', '08:00']), H('R', '10-12', '10-15', ['10-01'], SEM_CHECKIN)], 'A'], ['a outra foi excluída', () => [A(), X({ status: 'cancelada' })], 'A'],
    ['a outra, sem check-in, teve baixa', () => [A(), X(Object.assign({}, SEM_CHECKIN, baixa('10-13', '10-15'), { saida: '2026-10-15' }))], 'A'], ['a outra é de outro FILHOt', () => [A(), X({ refKey: 'outra teste__ana teste' })], 'A'],
    ['três em fila: a segunda, e não a terceira', () => [A(), X(), T()], 'X'], ['três em fila, a primeira mexida por último', () => [A({ _ts: em('10-12') }), X(), T()], 'X'], ['três em fila, a segunda gravada por último', () => [A(), X({ _ts: em('10-11') }), T()], 'X'],
    ['três em fila, a terceira sem data de saída', () => [A(), X(), T({ saida: '' })], 'X'], ['três em fila, no dia da primeira emenda', () => [A({ _ts: em('10-12') }), X(), T()], 'X', '2026-10-13'],
    ['a de agora já está fechada, e a seguinte saiu com ela: fica a fechada', () => [A(checkout('10-12')), X()], 'A'],
    ['a outra é a antiga esquecida, sem data, que já tinha começado', () => [A(), H('O', '08-01', '', ['08-01'], { _ts: em('10-10') })], 'A'],
  ], erradas = [];
  for (const [nome, monta, esperado, dia = DIA12] of casos) for (const L of ordens(monta())) {
    const dela = L.filter((x) => x.e.refKey === 'luna teste__ana teste'), todas = ctx.EST_TODAS; let veio;
    if (dela.length === L.length) veio = noCheckoutAbre(L, dia).n;
    else { const r = escolha(dela, DIA12); ctx.EST_TODAS = Object.fromEntries(L.map((x) => [x.id, x.e])); ctx.CF_ESTADIAS = { [r.e.refKey]: r }; ctx.hojeISO = () => DIA12; veio = ctx.coEstadiaDe ? L.find((x) => x.id === ctx.coEstadiaDe(r.e.refKey).id).n : r.n; }
    ctx.EST_TODAS = todas; if (veio !== esperado) erradas.push(nome + ': abre ' + veio);
  }
  assert.deepStrictEqual([...new Set(erradas)], []);
}, false);

prova('REGRA-pura', 'a escolha não grava nada, não muda a lista recebida e nunca devolve vazio para quem tem hospedagem', () => {
  for (const [id, , monta, dia] of QUADRO5) { const L = monta(), antes = JSON.stringify(L), r = escolha(L, '2026-' + dia); assert.ok(r && L.includes(r), id); assert.strictEqual(JSON.stringify(L), antes, id); }
  const antiga = escolha([H('O', '08-01', '', ['08-01']), A(checkout('10-11'))], '2026-10-11'); assert.ok(antiga, 'todas fechadas ou fora: ainda assim devolve uma');
}, false);

// ------------------------------------------------------------------ a garantia, em pares e trios
prova('GARANTIA', 'quem aparece com a escolha antiga só some se houver check-out em outra hospedagem dele; e quem tem data que cobre o dia nunca fica fora sem saída registrada (pares: todos; trios: 60.000 sorteados)', () => {
  const hoje = '2026-10-12', periodos = { cobre: ['10-09', '10-14'], longa: ['10-01', '10-14'], 'sai hoje': ['10-09', '10-12'], 'chega hoje': ['10-12', '10-15'], dentro: ['10-11', '10-14'], emenda: ['10-14', '10-16'], futura: ['10-20', '10-22'], 'venceu ontem': ['10-08', '10-11'], antiga: ['09-10', '09-14'], 'sem saída': ['10-09', ''], 'sem saída desde agosto': ['08-01', ''] };
  const estados = {
    ativa: () => ({}), cancelada: () => ({ status: 'cancelada' }), 'check-out hoje': () => checkout('10-12'), 'check-out ontem': () => checkout('10-11', '18:00'), 'check-out no dia dela': (a, b) => (b && b < '10-12' ? checkout(b, '17:00') : null),
    'baixa hoje': (a, b) => (a <= '10-12' ? Object.assign(baixa('10-12', b || '10-12'), b ? {} : { saida_combinada: '' }) : null), 'baixa de limpeza': (a, b) => (b && b < '10-12' ? Object.assign(baixa(b, b), { encerradaTs: em('10-12', '09:00') }) : null),
    'saída antecipada': (a, b) => (b && a <= '10-11' && b > '10-11' ? { status: 'encerrada', saida: '2026-10-11', saida_real: '2026-10-11', encerradaEm: '2026-10-11', encerradaTs: em('10-11', '18:00'), credito_noites: Number(b.slice(3)) - 11, saida_antecipada: { em: '2026-10-11', noites: Number(b.slice(3)) - 11, ts: em('10-11', '18:00') } } : null),
  };
  const tipos = [];
  for (const p of Object.keys(periodos)) for (const s of Object.keys(estados)) for (const c of [1, 0]) { const [a, b] = periodos[p], o = estados[s](a, b); if (o) tipos.push({ n: p + ', ' + s + (c ? '' : ', sem check-in'), faz: (i, ts) => H('ABC'[i], a, b, ['08-01', '0' + (8 + (i % 2)) + ':0' + i], Object.assign({}, c ? {} : SEM_CHECKIN, { _ts: ts }, o)) }); }
  assert.strictEqual(tipos.length, 122);
  let vistos = 0; const ruins = [];
  const olha = (L) => {
    vistos += 1; const antes = naCasa(escolhaAntiga(L), hoje), r = escolha(L, hoje), agora = naCasa(r, hoje), nome = L.slice().sort((a, b) => a.e._ts - b.e._ts).map((x) => x.t).join(' < ');
    if (r !== escolha(L.slice().reverse(), hoje)) ruins.push('muda com a ordem de leitura: ' + nome);
    if (antes && !agora && !L.some((x) => x.e.status === 'finalizada')) ruins.push('aparecia e some sem check-out: ' + nome);
    if (!agora && L.some((x) => x.e.saida && naCasa(x, hoje)) && !L.some((x) => /finalizada|encerrada/.test(x.e.status))) ruins.push('fora sem saída registrada: ' + nome);
  };
  const faz = (t, i, ts) => Object.assign(t.faz(i, ts), { t: t.n }), t0 = em('10-05');
  for (const a of tipos) for (const b of tipos) for (const o of [[0, 1], [1, 0]]) olha([faz(a, 0, t0 + o[0] * 1e6), faz(b, 1, t0 + o[1] * 1e6)]);
  let sd = 7; const sorteia = (n) => { sd = (sd + 0x6D2B79F5) | 0; let z = Math.imul(sd ^ (sd >>> 15), 1 | sd); z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z; return Math.floor((((z ^ (z >>> 14)) >>> 0) / 4294967296) * n); };
  for (let q = 0; q < 60000; q += 1) { const o = ordens([0, 1, 2])[sorteia(6)]; olha([0, 1, 2].map((i) => faz(tipos[sorteia(tipos.length)], i, t0 + o[i] * 1e6))); }
  assert.strictEqual(vistos, 122 * 122 * 2 + 60000); assert.deepStrictEqual(ruins.slice(0, 8), [], ruins.length + ' casos');
}, false);

// ================================================================== o banco de mentira de dois aparelhos
// Cópia da 6.144 (tests/banco-sem-internet.js), que ainda não está nesta versão: um servidor só, aqui no Node, e um cliente dentro da
// página de cada aparelho, com a memória e a fila da biblioteca de verdade. Nesta prova a internet não cai; as mudanças são a chave do
// push, no formato do banco de verdade, e o banco lento (`lento`: quantos ms demora a resposta de cada caminho).
// ------------------------------------------------------------------ o cliente (roda na página: só ES5, sem nada de fora)
function criarClienteBanco(envia, op) {
  op = op || {};
  var SV = { '.sv': 'timestamp' };
  var serv = null, escritas = [], ouvidos = {}, gets = {}, info = [], conectado = false, n = 0, seq = 0, cont = { leituras: [], gravacoes: [] };

  // a chave do push no formato do banco de verdade (20 letras, as 8 primeiras com a hora): é dela que o app tira quando a hospedagem nasceu
  function chaveNova() {
    var L = '-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz', t = Date.now(), q = ++seq, r = '', f = '', i;
    for (i = 0; i < 8; i += 1) { r = L.charAt(t % 64) + r; t = Math.floor(t / 64); } for (i = 0; i < 4; i += 1) { f = L.charAt(q % 64) + f; q = Math.floor(q / 64); } return r + 'zzzzzzzz' + f;
  }
  function partes(p) { return String(p || '').split('/').filter(function (x) { return x !== ''; }); }
  function norm(p) { return partes(p).join('/'); }
  function dentro(filho, pai) { return pai === '' || filho === pai || filho.indexOf(pai + '/') === 0; }
  function resto(filho, pai) { return pai === '' ? filho : filho.slice(pai.length + 1); }
  function ordem(a, b) { var ia = /^(0|[1-9]\d{0,9})$/.test(a), ib = /^(0|[1-9]\d{0,9})$/.test(b); return ia && ib ? a - b : ia ? -1 : ib ? 1 : a < b ? -1 : a > b ? 1 : 0; }
  // guardado: objeto simples, chaves em ordem, sem nulo e sem objeto vazio
  function limpa(v) {
    if (v === null || v === undefined) return null; if (typeof v !== 'object') return v;
    var o = {}, k = Object.keys(v).sort(ordem), m = 0; k.forEach(function (c) { var x = limpa(v[c]); if (x !== null) { o[c] = x; m += 1; } }); return m ? o : null;
  }
  function pegar(v, p) { partes(p).some(function (k) { v = (v !== null && typeof v === 'object' && k in v) ? v[k] : null; return v === null; }); return v; }
  function por(v, p, novo) {
    var ps = partes(p); if (!ps.length) return limpa(novo);
    var o = (v && typeof v === 'object') ? Object.assign({}, v) : {}, f = por(ps[0] in o ? o[ps[0]] : null, ps.slice(1).join('/'), novo);
    if (f === null) delete o[ps[0]]; else o[ps[0]] = f; return limpa(o);
  }
  // o que o app recebe: a lista volta a ser lista, como a biblioteca faz
  function sai(v) {
    if (v === null || typeof v !== 'object') return v;
    var k = Object.keys(v), num = k.every(function (x) { return /^(0|[1-9]\d*)$/.test(x); }), max = num ? Math.max.apply(null, k.map(Number)) : 0;
    if (num && k.length && max < 2 * k.length) { var a = []; k.forEach(function (x) { a[Number(x)] = sai(v[x]); }); for (var i = 0; i <= max; i += 1) if (!(i in a)) a[i] = null; return a; }
    var o = {}; k.forEach(function (x) { o[x] = sai(v[x]); }); return o;
  }
  function comHora(v, antes) {
    if (!v || typeof v !== 'object') return v;
    if ('.sv' in v) return v['.sv'] === 'timestamp' ? Date.now() : ((typeof antes === 'number' ? antes : 0) + v['.sv'].increment);
    var o = {}; Object.keys(v).forEach(function (k) { o[k] = comHora(v[k], antes && typeof antes === 'object' ? antes[k] : null); }); return o;
  }
  function cru(v) { return v === undefined ? null : JSON.parse(JSON.stringify(v)); }
  function snap(v, path) {
    var ref0 = function () { return ref(path); };
    var s = { key: partes(path).pop() || null, val: function () { return sai(v); }, exists: function () { return v !== null; }, child: function (c) { return snap(pegar(v, c), norm(path + '/' + c)); },
      hasChild: function (c) { return pegar(v, c) !== null; }, hasChildren: function () { return !!v && typeof v === 'object'; }, numChildren: function () { return v && typeof v === 'object' ? Object.keys(v).length : 0; },
      forEach: function (f) { return !!(v && typeof v === 'object' && Object.keys(v).sort(ordem).some(function (k) { return f(snap(v[k], path + '/' + k)) === true; })); }, toJSON: function () { return sai(v); }, exportVal: function () { return sai(v); } };
    Object.defineProperty(s, 'ref', { get: ref0 }); return s;
  }

  // ---------------------------------------------------------------- a memória
  function coberto(path) { return Object.keys(ouvidos).some(function (id) { var o = ouvidos[id]; return !o.q && o.carregado && dentro(path, o.path); }); }
  // o valor que este aparelho mostra: o do servidor, se o conhece, com as gravações dele por cima. sem: a gravação a não contar
  function local(path, sem) {
    var ok = coberto(path), v = ok ? pegar(serv, path) : null;
    escritas.forEach(function (e) {
      if (sem && e.id >= sem) return;
      e.partes.forEach(function (x) { if (dentro(path, x[0])) { ok = true; v = pegar(x[1], resto(path, x[0])); } else if (ok && dentro(x[0], path)) v = por(v, resto(x[0], path), x[1]); });
    });
    return { ok: ok, v: limpa(v) };
  }
  function valorDe(o) { if (!o.q) return local(o.path); if (o.carregado) return { ok: true, v: o.valor }; return { ok: false, v: null }; }
  function avisar(o, r) {
    var a = valorDe(o); if (!a.ok || r.fora) return;
    var antes = r.ult, visto = r.visto, novo = JSON.stringify(a.v); if (visto && novo === r.txt) return;
    r.ult = a.v; r.txt = novo; r.visto = true;
    if (r.ev === 'value') { r.fn(snap(a.v, o.path)); return; }
    var x = (antes && typeof antes === 'object') ? antes : {}, y = (a.v && typeof a.v === 'object') ? a.v : {};
    if (r.ev === 'child_removed') Object.keys(x).sort(ordem).forEach(function (k) { if (!(k in y)) r.fn(snap(x[k], o.path + '/' + k)); });
    else Object.keys(y).sort(ordem).forEach(function (k) { var nasceu = !(k in x); if (r.ev === 'child_added' ? nasceu : (r.ev === 'child_changed' && !nasceu && JSON.stringify(x[k]) !== JSON.stringify(y[k]))) r.fn(snap(y[k], o.path + '/' + k)); });
  }
  function disparar(p) { Object.keys(ouvidos).forEach(function (id) { var o = ouvidos[id]; if (!o || (p !== undefined && !dentro(o.path, p) && !dentro(p, o.path))) return; o.regs.slice().forEach(function (r) { avisar(o, r); }); }); }

  // ---------------------------------------------------------------- a rede
  function manda(m) { if (conectado) envia(m); }
  function pedirOuvido(o) { if (o.enviado || !conectado) return; if (!o.q && Object.keys(ouvidos).some(function (id) { var x = ouvidos[id]; return x !== o && !x.q && x.enviado && dentro(o.path, x.path); })) return; o.enviado = true; manda({ t: 'ouve', id: o.id, path: o.path, q: o.q }); }
  function mandarEscrita(e) {
    if (!conectado || e.saiu) return;
    // uma transação por vez no mesmo caminho: a seguinte espera a resposta da de antes
    if (e.fn && escritas.some(function (x) { return x.fn && x.id < e.id && (dentro(x.path, e.path) || dentro(e.path, x.path)); })) return;
    e.saiu = true; manda({ t: e.tipo, req: e.id, path: e.path, valor: e.bruto, espera: e.espera });
  }
  function tirar(e) { var i = escritas.indexOf(e); if (i >= 0) escritas.splice(i, 1); }
  function mudouConexao(v) { conectado = v; info.slice().forEach(function (f) { f(snap(v, '.info/connected')); }); }
  function rodar(e, entrada) {
    var r = e.fn(sai(entrada)); if (r === undefined) { tirar(e); disparar(e.path); e.fim(null, false, snap(entrada, e.path)); return false; }
    e.espera = JSON.stringify(entrada); e.bruto = cru(r); e.partes = [[e.path, limpa(comHora(cru(r), entrada))]]; e.saiu = false; return true;
  }
  // depois de uma transação acabar, as que esperavam atrás dela conferem a entrada e saem
  function seguir() { escritas.slice().forEach(function (e) { if (!e.fn || e.saiu || escritas.indexOf(e) < 0) return; var a = local(e.path, e.id); if (JSON.stringify(a.v) !== e.espera && !rodar(e, a.v)) return; disparar(e.path); mandarEscrita(e); }); }

  function escrever(tipo, path, bruto, pedacos) {
    var e = { id: ++n, tipo: tipo, path: path, bruto: bruto, partes: pedacos }; cont.gravacoes.push({ op: tipo, path: path, valor: bruto, em: Date.now() });
    var p = new Promise(function (ok, nao) { e.fim = function (erro) { if (erro) nao(erro); else ok(); }; });
    escritas.push(e); disparar(path); mandarEscrita(e); return p;
  }
  function transacao(path, fn, fim) {
    cont.leituras.push({ op: 'transaction', path: path, em: Date.now() });
    var vigia = ouvir(path, null, 'value', function () {}, null, true), e = { id: ++n, tipo: 'troca', path: path, fn: fn, partes: [] };
    var p = new Promise(function (ok, nao) { e.fim = function (erro, valeu, s) { parar(vigia); if (typeof fim === 'function') fim(erro, !!valeu, s || null); if (erro) nao(erro); else ok({ committed: !!valeu, snapshot: s }); }; });
    escritas.push(e); var a = local(path, e.id);
    if (rodar(e, a.v)) { cont.gravacoes.push({ op: 'transaction', path: path, valor: e.bruto, em: Date.now() }); disparar(path); mandarEscrita(e); }
    return p;
  }
  function ouvir(path, q, ev, fn, cancela, interno) {
    var id = path + (q ? '?' + JSON.stringify(q) : ''), o = ouvidos[id] || (ouvidos[id] = { id: id, path: path, q: q, regs: [], carregado: false, enviado: false, valor: null });
    if (!interno) cont.leituras.push({ op: 'on', path: path, ev: ev, em: Date.now() });
    var r = { ev: ev, fn: fn, cancela: cancela, o: o }; o.regs.push(r); pedirOuvido(o); avisar(o, r); return r;
  }
  function parar(r) {
    var o = r.o; r.fora = true; o.regs = o.regs.filter(function (x) { return x !== r; }); if (o.regs.length || ouvidos[o.id] !== o) return;
    delete ouvidos[o.id]; if (o.enviado) manda({ t: 'para', id: o.id });
    // quem estava coberto por este ouvinte passa a ter o seu
    Object.keys(ouvidos).forEach(function (id) { pedirOuvido(ouvidos[id]); });
  }

  function consulta(path, q) {
    var r = {}, com = function (o) { return consulta(path, Object.assign({}, q || {}, o)); };
    r.on = function (ev, fn, cancela) {
      if (path === '.info/connected') { cont.leituras.push({ op: 'on', path: path, em: Date.now() }); info.push(fn); fn(snap(conectado, path)); return fn; }
      if (path.indexOf('.info') === 0) { fn(snap(path === '.info/serverTimeOffset' ? 0 : null, path)); return fn; }
      var x = ouvir(path, q, ev, fn, cancela); x.publico = true; return fn;
    };
    r.off = function (ev, fn) {
      if (path === '.info/connected') { info = info.filter(function (f) { return fn && f !== fn; }); return; }
      var o = ouvidos[path + (q ? '?' + JSON.stringify(q) : '')]; if (o) o.regs.slice().forEach(function (x) { if (x.publico && (!ev || x.ev === ev) && (!fn || x.fn === fn)) parar(x); });
    };
    r.once = function (ev, fn, erro) {
      cont.leituras.push({ op: 'once', path: path, em: Date.now() });
      if (path === '.info/connected') return Promise.resolve(snap(conectado, path)); if (path.indexOf('.info') === 0) return Promise.resolve(snap(path === '.info/serverTimeOffset' ? 0 : null, path));
      return new Promise(function (ok, nao) {
        var x = null, feito = false;
        x = ouvir(path, q, ev || 'value', function (s) { if (feito) return; feito = true; if (x) parar(x); if (typeof fn === 'function') fn(s); ok(s); }, function (e) { if (typeof erro === 'function') erro(e); nao(e); }, true);
        if (feito) parar(x);
      });
    };
    r.get = function () {
      cont.leituras.push({ op: 'get', path: path, em: Date.now() });
      if (!q && coberto(path)) return Promise.resolve(snap(local(path).v, path));
      return new Promise(function (ok, nao) { var g = { t: 'pega', req: ++n, path: path, q: q }; gets[g.req] = { m: g, ok: ok, nao: nao }; manda(g); });
    };
    ['orderByKey', 'orderByValue', 'orderByChild'].forEach(function (f) { r[f] = function (c) { return com({ por: f.slice(7).toLowerCase(), c: c }); }; });
    ['startAt', 'endAt', 'startAfter', 'endBefore', 'equalTo', 'limitToLast', 'limitToFirst'].forEach(function (f) { r[f] = function (v) { var o = {}; o[f] = v; return com(o); }; });
    return r;
  }
  function ref(p) {
    var path = norm(p), r = consulta(path, null);
    r.key = partes(path).pop() || null; r.path = path; r.toString = function () { return 'mentira://teste/' + path; };
    r.child = function (c) { return ref(path + '/' + c); };
    Object.defineProperty(r, 'parent', { get: function () { return path ? ref(partes(path).slice(0, -1).join('/')) : null; } }); Object.defineProperty(r, 'root', { get: function () { return ref(''); } }); Object.defineProperty(r, 'ref', { get: function () { return ref(path); } });
    r.set = function (v, fim) { var b = cru(v), pr = escrever('poe', path, b, [[path, limpa(comHora(b, local(path).v))]]); if (typeof fim === 'function') pr.then(function () { fim(null); }, fim); return pr; };
    r.remove = function (fim) { return r.set(null, fim); };
    r.update = function (o, fim) { var b = cru(o) || {}, pr = escrever('junta', path, b, Object.keys(b).map(function (k) { var c = norm(path + '/' + k); return [c, limpa(comHora(b[k], local(c).v))]; })); if (typeof fim === 'function') pr.then(function () { fim(null); }, fim); return pr; };
    r.push = function (v, fim) { var k = chaveNova(), f = ref(path + '/' + k), pr = v === undefined ? Promise.resolve() : f.set(v, fim); f.then = function (a, b) { return pr.then(function () { delete f.then; return f; }).then(a, b); }; f.catch = function (b) { return pr.catch(b); }; return f; };
    r.transaction = function (fn, fim) { return transacao(path, fn, fim); };
    r.onDisconnect = function () { var nada = function () { return Promise.resolve(); }; return { set: nada, update: nada, remove: nada, cancel: nada }; };
    return r;
  }

  // ---------------------------------------------------------------- o que chega do servidor
  function receber(m) {
    if (m.t === 'dado') { var o = ouvidos[m.id]; if (!o) return; o.carregado = true; if (o.q) o.valor = limpa(m.v); else serv = por(serv, o.path, m.v); disparar(o.path); return; }
    if (m.t === 'recusa-ouve') { var c = ouvidos[m.id]; if (!c) return; delete ouvidos[m.id]; c.regs.forEach(function (r) { r.fora = true; if (typeof r.cancela === 'function') r.cancela(new Error('permission_denied at /' + c.path + ': Client doesn\'t have permission to access the desired data.')); }); return; }
    if (m.t === 'pegou') { var g = gets[m.req]; if (!g) return; delete gets[m.req]; if (m.erro) g.nao(new Error(m.erro)); else g.ok(snap(limpa(m.v), g.m.path)); return; }
    var e = escritas.filter(function (x) { return x.id === m.req; })[0]; if (!e) return;
    if (m.t === 'velho') { e.saiu = false; var a = local(e.path, e.id); if (!rodar(e, a.ok ? a.v : limpa(m.v))) { seguir(); return; } disparar(e.path); mandarEscrita(e); return; }
    var v = e.partes.length ? e.partes[0][1] : null; tirar(e); disparar(e.path);
    if (m.t === 'recusa') e.fim(new Error(e.fn ? 'permission_denied' : 'PERMISSION_DENIED: Permission denied')); else if (e.fn) e.fim(null, true, snap(v, e.path)); else e.fim(null);
    if (e.fn) seguir();
  }
  function cair() {
    if (!conectado) return;
    var perdidas = escritas.filter(function (e) { return e.fn && e.saiu; }); escritas.forEach(function (e) { e.saiu = false; }); Object.keys(ouvidos).forEach(function (id) { ouvidos[id].enviado = false; });
    conectado = false; perdidas.forEach(function (e) { tirar(e); disparar(e.path); });   // a cópia se desfaz antes do «desconectado», como na biblioteca
    mudouConexao(false); perdidas.forEach(function (e) { e.fim(new Error('disconnect')); });
  }
  function ligar() {
    if (conectado) return; conectado = true;
    Object.keys(ouvidos).sort(function (a, b) { return a.length - b.length; }).forEach(function (id) { pedirOuvido(ouvidos[id]); });
    seguir(); escritas.slice().forEach(mandarEscrita); Object.keys(gets).forEach(function (k) { manda(gets[k].m); });
    mudouConexao(true);
  }
  var db = { ref: ref, refFromURL: function () { return ref(''); }, goOffline: function () {}, goOnline: function () {}, useEmulator: function () {} };
  return { db: db, SV: SV, receber: receber, cair: cair, ligar: ligar, log: cont, conectado: function () { return conectado; }, naFila: function () { return escritas.map(function (e) { return e.path; }); }, ouvindo: function () { return Object.keys(ouvidos).map(function (id) { return ouvidos[id].path; }); }, ler: function (p) { var a = local(norm(p)); return a.ok ? sai(a.v) : undefined; },
    // coberto(p): a leitura deste caminho sairia da memória? (a armadilha da prova de vida)
    responderiaDaMemoria: function (p) { return local(norm(p)).ok; } };
}

// ------------------------------------------------------------------ o servidor (Node)
const partes = (p) => String(p || '').split('/').filter(Boolean);
const norm = (p) => partes(p).join('/');
const ordem = (a, b) => { const ia = /^(0|[1-9]\d{0,9})$/.test(a), ib = /^(0|[1-9]\d{0,9})$/.test(b); return ia && ib ? a - b : ia ? -1 : ib ? 1 : a < b ? -1 : a > b ? 1 : 0; };
const limpa = (v) => { if (v === null || v === undefined) return null; if (typeof v !== 'object') return v; const o = {}; let n = 0; Object.keys(v).sort(ordem).forEach((k) => { const x = limpa(v[k]); if (x !== null) { o[k] = x; n += 1; } }); return n ? o : null; };
const pegar = (v, p) => { for (const k of partes(p)) { v = v !== null && typeof v === 'object' && k in v ? v[k] : null; if (v === null) return null; } return v; };
const por = (v, p, novo) => { const ps = partes(p); if (!ps.length) return limpa(novo); const o = v && typeof v === 'object' ? { ...v } : {}, f = por(ps[0] in o ? o[ps[0]] : null, ps.slice(1).join('/'), novo); if (f === null) delete o[ps[0]]; else o[ps[0]] = f; return limpa(o); };
const toca = (a, b) => a === '' || b === '' || a === b || a.startsWith(b + '/') || b.startsWith(a + '/');
const comeca = (lista, p) => (lista || []).some((x) => p === x || p.startsWith(x + '/'));

class Servidor {
  // entregar(nome, mensagem): como a mensagem chega ao aparelho (a prova diz)
  constructor(dados, entregar) { this.arv = limpa(dados || {}); this.entregar = entregar; this.ap = {}; this.log = []; this.agora = () => Date.now(); }
  aparelho(nome) { return this.ap[nome] || (this.ap[nome] = { nome, rede: 'ok', ouve: {}, calar: [], negar: [], lento: 0, sessao: 0 }); }
  ler(p) { const v = pegar(this.arv, norm(p)); return v === null ? null : JSON.parse(JSON.stringify(v)); }
  // «outro aparelho», ou a arrumação da cena
  gravar(p, v, quem) { p = norm(p); this.arv = por(this.arv, p, v) || {}; this.log.push({ quem: quem || 'fora', op: 'poe', path: p, em: this.agora() }); this.avisar(p); }
  mandar(a, m, p) { if (a.rede !== 'ok') return; if (comeca(a.calar, p)) { this.log.push({ quem: a.nome, op: 'calou', path: p, em: this.agora() }); return; } this.entregar(a.nome, Object.assign({ ms: typeof a.lento === 'function' ? a.lento(p) || 0 : a.lento }, m)); }
  avisar(p) { Object.values(this.ap).forEach((a) => Object.values(a.ouve).forEach((o) => { if (toca(p, o.path)) this.mandar(a, { t: 'dado', id: o.id, v: this.consultar(o.path, o.q) }, o.path); })); }
  consultar(p, q) {
    const v = pegar(this.arv, p); if (!q || !v || typeof v !== 'object') return v;
    const de = (k) => (q.por === 'child' ? pegar(v[k], q.c) : q.por === 'value' ? v[k] : k), cmp = (a, b) => (a === b ? 0 : a === null ? -1 : b === null ? 1 : typeof a === 'number' && typeof b === 'number' ? a - b : String(a) < String(b) ? -1 : 1);
    let ks = Object.keys(v).sort((a, b) => cmp(de(a), de(b)) || ordem(a, b)).filter((k) => { const x = de(k); return !('startAt' in q && cmp(x, q.startAt) < 0) && !('endAt' in q && cmp(x, q.endAt) > 0) && !('startAfter' in q && cmp(x, q.startAfter) <= 0) && !('endBefore' in q && cmp(x, q.endBefore) >= 0) && !('equalTo' in q && cmp(x, q.equalTo) !== 0); });
    if (q.limitToLast) ks = ks.slice(-q.limitToLast); if (q.limitToFirst) ks = ks.slice(0, q.limitToFirst);
    return limpa(Object.fromEntries(ks.map((k) => [k, v[k]])));
  }
  resolver(v, antes) { if (!v || typeof v !== 'object') return v; if ('.sv' in v) return v['.sv'] === 'timestamp' ? this.agora() : (typeof antes === 'number' ? antes : 0) + v['.sv'].increment; const o = {}; Object.keys(v).forEach((k) => { o[k] = this.resolver(v[k], antes && typeof antes === 'object' ? antes[k] : null); }); return o; }
  // chega do aparelho
  chegou(nome, m) {
    const a = this.aparelho(nome); if (a.rede !== 'ok') return; const p = norm(m.path), reg = (op, c) => this.log.push({ quem: nome, op, path: c === undefined ? p : c, req: m.req, em: this.agora(), valor: m.valor });
    if (m.t === 'para') { delete a.ouve[m.id]; return; }
    if (m.t === 'ouve') { reg('ouve'); if (comeca(a.negar, p)) { this.mandar(a, { t: 'recusa-ouve', id: m.id }, p); return; } a.ouve[m.id] = { id: m.id, path: p, q: m.q }; this.mandar(a, { t: 'dado', id: m.id, v: this.consultar(p, m.q) }, p); return; }
    if (m.t === 'pega') { reg('pega'); this.mandar(a, comeca(a.negar, p) ? { t: 'pegou', req: m.req, erro: 'Permission denied' } : { t: 'pegou', req: m.req, v: this.consultar(p, m.q) }, p); return; }
    if (comeca(a.negar, p)) { this.mandar(a, { t: 'recusa', req: m.req }, p); return; }
    if (m.t === 'troca' && JSON.stringify(pegar(this.arv, p)) !== m.espera) { this.mandar(a, { t: 'velho', req: m.req, v: pegar(this.arv, p) }, p); return; }
    if (m.t === 'junta') { const ks = Object.keys(m.valor || {}); ks.forEach((k) => { const c = norm(p + '/' + k); this.arv = por(this.arv, c, this.resolver(m.valor[k], pegar(this.arv, c))) || {}; }); reg('junta'); ks.forEach((k) => this.avisar(norm(p + '/' + k))); } else { this.arv = por(this.arv, p, this.resolver(m.valor, pegar(this.arv, p))) || {}; reg(m.t === 'troca' ? 'transacao' : 'poe'); this.avisar(p); }
    this.mandar(a, { t: 'feito', req: m.req }, p);
  }
  // a rede do aparelho mudou (a prova chama também cair()/ligar() no cliente dele)
  rede(nome, estado) { const a = this.aparelho(nome); a.rede = estado; if (estado === 'cai') a.ouve = {}; }
  nasceu(nome) { const a = this.aparelho(nome); a.ouve = {}; a.sessao += 1; }
  // o que o aparelho gravou de verdade no servidor
  gravou(nome, re) { return this.log.filter((l) => l.quem === nome && /^(poe|junta|transacao)$/.test(l.op) && (!re || re.test(l.path))); }
}

// ================================================================== a casa: o app inteiro, aberto em dois aparelhos
function antesDoApp(nome, quem) {
  window.__cli = criarClienteBanco(function (m) { window.__sai(JSON.stringify(m)); }, { nome: nome });
  window.__chega = function (l) { l.forEach(function (m) { if (m.ms) setTimeout(function () { __cli.receber(m); }, m.ms); else __cli.receber(m); }); };   // ms: o banco lento, no relógio da página
  var usuario = { uid: 'uid-' + nome, isAnonymous: true };
  var auth = { currentUser: usuario, signInAnonymously: function () { return Promise.resolve({ user: usuario }); }, onAuthStateChanged: function (f) { Promise.resolve().then(function () { f(usuario); }); return function () {}; }, setPersistence: function () { return Promise.resolve(); } };
  var database = function () { return __cli.db; }; database.ServerValue = { TIMESTAMP: __cli.SV, increment: function (n) { return { '.sv': { increment: n } }; } };
  window.firebase = { initializeApp: function () { return {}; }, apps: [{}], app: function () { return {}; }, auth: function () { return auth; }, database: database };
  try { sessionStorage.setItem('zeluz_login', JSON.stringify(quem)); localStorage.setItem('zeluz_device_ok', '1'); } catch (e) { /* sem espaço */ }
  window.__alertas = []; window.alert = function (t) { __alertas.push(String(t)); };
}
let NAV = null, CASAS = [];
const fecharNavegador = async () => { if (NAV) await NAV.close(); NAV = null; };
const fecharCasas = async () => { for (const c of CASAS) await c.fim(); CASAS = []; };
const esperar = (n) => new Promise((r) => setTimeout(r, n));
const BIA = { n: 'Bia Teste', tutor: 'Ana Teste', raca: 'SRD' }, K = (BIA.n + '__' + BIA.tutor).toLowerCase();

// dados = { estadias, agenda, log, planilha:{dia:['Nome / Tutor / Raça']} }. A planilha do dia vem vazia: quem aparece vem da hospedagem
function criarCasa(dados) {
  const ds = {}; let hora = 0;
  const S = new Servidor({ auaulandia: { estadias: dados.estadias, 'medicacao-agenda': dados.agenda || null, 'medicacao-log': dados.log || null }, daycare: { cadastro: { [K]: { _novo: true, n: BIA.n, tutor: BIA.tutor, raca: BIA.raca } } } }, (nome, m) => { if (ds[nome]) ds[nome].caixa.push(JSON.parse(JSON.stringify(m))); });
  S.agora = () => hora;
  const casa = { S, ds, fim: async () => { for (const D of Object.values(ds)) await D.c.close(); } }; CASAS.push(casa);
  casa.aparelho = async (nome, quando, quem) => {
    if (!NAV || !NAV.isConnected()) NAV = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
    hora = Math.max(hora, quando);
    const c = await NAV.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, timezoneId: FUSO, locale: 'pt-BR' }), p = await c.newPage();
    const D = { nome, c, p, casa, caixa: [], erros: [], agora: quando, planilha: 0, semPlanilha: false }; ds[nome] = D;
    p.on('pageerror', (e) => { const t = String((e && e.message) || e).slice(0, 220); if (!/prevSecVirar is not defined/.test(t)) D.erros.push(t); });   // este já existe na versão no ar
    await p.exposeFunction('__sai', (m) => { S.chegou(nome, JSON.parse(m)); });
    await p.route(/^https?:/, (r) => {
      const m = /responseHandler:([^&;]+)&sheet=([^&]*)/.exec(r.request().url()); if (!m) return r.abort();
      if (/Hospedagem/.test(decodeURIComponent(m[2]))) D.planilha += 1; if (D.semPlanilha) return r.abort();
      const cel = (d) => { const [a, b, x] = d.split('-').map(Number); return { v: 'Date(' + a + ',' + (b - 1) + ',' + x + ')' }; }, dias = Object.assign({ [ANTEONTEM]: [], [ONTEM]: [], [HOJE]: [], [AMANHA]: [] }, dados.planilha || {});
      return r.fulfill({ contentType: 'text/javascript', body: m[1] + '(' + JSON.stringify({ table: { cols: [], rows: /Hospedagem/.test(decodeURIComponent(m[2])) ? Object.keys(dias).map((d) => ({ c: [cel(d)].concat(dias[d].map((x) => ({ v: x }))) })) : [] } }) + ')' });
    });
    await p.addInitScript(`window.criarClienteBanco=${criarClienteBanco.toString()};(${antesDoApp.toString()})(${JSON.stringify(nome)},${JSON.stringify(quem)});`);
    await p.clock.install({ time: new Date(quando) });
    await p.goto('file://' + APP, { waitUntil: 'load' });
    await p.waitForFunction(() => typeof checarDespertadorMed === 'function' && typeof PELUDINHOS !== 'undefined' && !!DB, null, { timeout: 40000, polling: 50 });
    // sem ninguém mexer, o app se tranca sozinho em minutos; a casa de teste só tem a Bia
    await p.evaluate(() => { INAT_LIMITE_MS = 24 * 3600 * 1000; const t = PELUDINHOS.filter((x) => /Teste$/.test(x.n)); PELUDINHOS.length = 0; t.forEach((x) => PELUDINHOS.push(x)); ciBaixarBlob = () => true; __cli.ligar(); });
    await casa.assenta(D); await casa.anda(D, 5000); return D;
  };
  // entrega o que o servidor mandou, até não haver mais nada no caminho
  casa.assenta = async (D) => { for (let i = 0, quietos = 0; i < 200 && quietos < 2; i += 1) { if (D.caixa.length) { quietos = 0; const l = D.caixa.splice(0); await D.p.evaluate((x) => { __chega(x); }, l); } else { quietos += 1; await D.p.evaluate(() => 0); } } };
  casa.anda = async (D, ms, passo) => { passo = passo || 1000; for (let i = 0; i < ms; i += passo) { const n = Math.min(passo, ms - i); D.agora += n; hora = Math.max(hora, D.agora); await D.p.clock.runFor(n); for (const x of Object.values(ds)) await casa.assenta(x); } };
  // leva todos os aparelhos até a hora: um pulo (cada relógio da página dispara uma vez) e os últimos 2 minutos passo a passo
  casa.ate = async (alvo) => {
    for (const D of Object.values(ds)) { const falta = alvo - D.agora; if (falta > 180000) { D.agora += falta - 120000; hora = Math.max(hora, D.agora); await D.p.clock.fastForward(falta - 120000); await casa.assenta(D); } }
    for (const D of Object.values(ds)) await casa.anda(D, Math.max(0, alvo - D.agora), 5000);
    for (const D of Object.values(ds)) await casa.assenta(D);
  };
  return casa;
}

// ------------------------------------------------------------------ o dedo na tela
// toca no que está à vista com este texto (botão, cartão ou linha), como a pessoa toca: se estiver coberto ou fora da tela, a prova cai
async function tocar(D, texto, dentro) {
  const l = D.p.locator((dentro || 'body') + ' :is(button, a, label, summary, .av-card, .vet-pet, .pet, .cf-top):visible').filter({ hasText: texto }).first();
  try { await l.tap({ timeout: 6000 }); } catch (e) { throw new Error('não consegui tocar em «' + texto + '»: ' + String(e.message).split('\n')[0] + ' — na tela: ' + (await cartaz(D) || (await D.p.evaluate(() => (document.querySelector('.view.active') || document.body).innerText)).replace(/\s+/g, ' ').slice(0, 300))); }
  await D.casa.anda(D, 1500, 500);
}
const escreve = async (D, id, v) => { await D.p.locator('#' + id).fill(v); await D.casa.anda(D, 300, 300); };
const cartaz = (D) => D.p.evaluate(() => { const b = document.getElementById('zAlertaoBox'); return b ? b.innerText.replace(/\s+/g, ' ').trim() : ''; });
const menu = async (D, v) => { await D.p.evaluate((x) => { const a = document.querySelector('#nav a[data-v="' + x + '"]'); a.click(); }, v); await D.casa.anda(D, 1500, 500); };

// ------------------------------------------------------------------ o que a recepção faz, pelos botões da tela
// responde aos cartazes de rotina até não haver mais nenhum; devolve os textos vistos
async function responder(D, respostas) {
  const vistos = [], rotina = [[/A saída está no passado/, 'Salvar assim mesmo'], [/sem nenhum pertence/, 'Sim, veio sem nada'], [/A comida veio da vez passada/, 'É isso mesmo'], [/^✅/, ''], [/NÃO CHEGOU AO TELEGRAM/, 'Vou mandar agora'], [/Entendi$/, 'Entendi']];
  for (let i = 0, quietos = 0; i < 20 && quietos < 4; i += 1) {
    const c = await cartaz(D); if (!c) { quietos += 1; await D.casa.anda(D, 1000, 500); continue; }
    quietos = 0; vistos.push(c);
    if (/Nome de quem recebeu/.test(c)) { await escreve(D, 'zCampoTexto', 'Recepção Teste'); await tocar(D, 'Confirmar quem recebeu', '#zAlertaoBox'); continue; }
    const r = (respostas || []).concat(rotina).find((x) => x[0].test(c)); if (!r) throw new Error('cartaz sem resposta na prova: ' + c);
    if (r[2]) await r[2]();
    if (r[1]) await tocar(D, r[1], '#zAlertaoBox'); else { await D.p.locator('#zAlertaoBox button').last().tap(); await D.casa.anda(D, 1000, 500); }
  }
  return vistos;
}
// «+ Nova hospedagem», na aba Hóspedes de hoje
async function novaHospedagem(R, entrada, saida) {
  await menu(R, 'hospedes'); await tocar(R, '+ Nova hospedagem'); await tocar(R, BIA.n, '#hospBuscaModal');
  await escreve(R, 'hospNovaIni', entrada); await escreve(R, 'hospNovaFim', saida); await tocar(R, 'Salvar hospedagem');
  if (/JÁ TEM HOSPEDAGEM ABERTA/.test(await cartaz(R))) await tocar(R, 'lançar assim mesmo', '#zAlertaoBox');
}
// o cartão de uma hospedagem na aba Hóspedes de hoje (as que já saíram ficam numa sanfona fechada)
async function cartaoDe(R, id) {
  await menu(R, 'hospedes'); const dono = '.hosp-est:has([onclick*="' + id + '"])';
  await R.p.evaluate((s) => { const c = document.querySelector('#hospAbaLista ' + s), d = c && c.closest('details'); if (!c) throw new Error('a hospedagem não está na aba'); if (d) d.open = true; }, dono);
  return '#hospAbaLista ' + dono;
}
// o formulário do check-in: o que é obrigatório é preenchido; o botão Salvar é tocado
async function preencher(R, o) {
  await R.p.evaluate((x) => {
    const por = (i, v) => { const e = document.getElementById(i); if (e) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); } };
    if (x.entrada) por('ciEntrada', x.entrada); if (x.saida) por('ciSaida', x.saida);
    const uso = document.getElementById('ciMedEmUso'); if (x.med && uso && uso.offsetParent !== null) { setSeg('ciMedEmUso', x.med); ciMedEmUsoChange(true); }
    if (x.med === 'Sim') { document.querySelectorAll('#ciMeds .magitem[data-daficha="1"] .ci-med-conf button[data-cf="ok"]').forEach((b) => ciMedConfirmar(b)); const g = document.getElementById('ciGateChk'); if (g) g.checked = true; }
    if (!ciRefsAtivas().length) { ciRefs.cafe.on = false; ciRefToggle('cafe'); ciRefSet('cafe', 'racao', '50'); }
    if (x.pertence) por('ciPertTexto', x.pertence); if (x.recado) por('ciObsGeral', x.recado);
    const q = document.getElementById('ciSemTutor'); if (q) { q.checked = true; ciSemTutorChange(); document.getElementById('ciQuemDeixou').value = 'Taxi Teste'; }
    if (x.motivo) { por('ciCorrigirMotivo', x.motivo); por('ciCorrigirQuem', 'Recepção Teste'); }
    ciCalcDias();
  }, o);
  await R.casa.anda(R, 500, 500);
}
const salvarCheckin = (R) => tocar(R, 'Salvar e gerar a ficha', '#v-checkin');
// «Corrigir esta hospedagem» → «Corrigir comida, remédio, datas ou pertences»: o ✎ Corrigir do check-in
async function corrigir(R, id, o) {
  await tocar(R, 'Corrigir esta hospedagem', await cartaoDe(R, id)); await tocar(R, 'Corrigir comida, remédio, datas', '#hospCorrBox'); await R.casa.anda(R, 2000, 500);
  await preencher(R, Object.assign({ med: 'Sim', motivo: 'a tutora ligou e mudou' }, o)); await salvarCheckin(R); return responder(R);
}
async function darBaixa(R, id, dia) {
  await tocar(R, 'Registrar saída (dar baixa)', await cartaoDe(R, id)); await escreve(R, 'hospBxData', dia); await tocar(R, 'Confirmar baixa', '#hospAbaLista'); await tocar(R, 'Dar baixa', '#zAlertaoBox'); await R.casa.anda(R, 1500, 500);
}
async function checkin(R, o, respostas) {
  await menu(R, 'checkin'); await R.p.evaluate((k) => { ciEscolher(PELUDINHOS.findIndex((x) => pelKey(x) === k)); }, K); await R.casa.anda(R, 2500, 500);
  await preencher(R, Object.assign({ med: 'Sim', pertence: 'Mochila Teste' }, o)); await salvarCheckin(R); return responder(R, respostas);
}
// o Check-out inteiro na hospedagem que a tela abrir: «Juntei tudo» e, na recepção, a conferência com o tutor e «finalizar»
async function juntarTudo(R) {
  await menu(R, 'checkout'); await abrirSanfonas(R); await tocar(R, BIA.n, '#coGrid');
  for (let i = 0; i < 12 && await R.p.locator('#coItens .cf-item.critico').count(); i += 1) await tocar(R, /./, '#coItens .cf-item.critico');
  await tocar(R, 'Juntei tudo'); await tocar(R, 'Fechar', '#zAlertaoBox');
}
async function abrirParaFinalizar(R) {
  await menu(R, 'checkoutconf'); await abrirSanfonas(R); await tocar(R, BIA.n, '#coGrid');
  for (let i = 0; i < 12 && await R.p.locator('#coItens .cf-item.critico').count(); i += 1) await tocar(R, /./, '#coItens .cf-item.critico');
  await tocar(R, 'O tutor não veio'); await escreve(R, 'coQuemRetirou', 'Taxi Teste');
}
const finalizar = (R) => tocar(R, 'Confirmar entrega e finalizar');
const abrirSanfonas = (D) => D.p.evaluate(() => { document.querySelectorAll('.view.active details').forEach((d) => { d.open = true; }); });

// ------------------------------------------------------------------ o que se vê no outro aparelho
// o Plantão: os nomes na lista, o texto do card, a fila e o alarme na tela (com som)
const noPlantao = (D) => D.p.evaluate(() => {
  const t = (e) => (e ? e.innerText || e.textContent : '').replace(/\s+/g, ' ').trim(), el = document.getElementById('despMed'), aberto = el.style.display !== 'none' && !!despMedNaTela;
  const card = [...document.querySelectorAll('#hospGrid .pet')].find((c) => /Bia Teste/.test(c.textContent));
  return { lista: [...document.querySelectorAll('#hospGrid .pet:not(.add) .nm')].map((n) => n.textContent.trim()), card: card ? card.textContent.replace(/\s+/g, ' ').trim() : '', saiHoje: !!card && [...card.querySelectorAll('.saida-hoje')].some((e) => /sai hoje/.test(e.textContent)), dia: dataKeyAtual(),
    fila: MED_AGENDA_TODOS.map((x) => x.hospNome + ' ' + x.horario), toca: aberto ? String(despMedNaTela).slice(-5).replace('-', ':') : '', som: aberto && !!despMedLoopTimer, alarme: aberto ? t(el) : '', quem: aberto ? String(despMedNaTela).split('__')[0] : '' };
});
// a ficha do Plantão, aberta pelo card
async function fichaDoPlantao(D) {
  await D.p.evaluate(() => { const c = [...document.querySelectorAll('#hospGrid .pet')].find((x) => /Bia Teste/.test(x.textContent)); if (!c) throw new Error('a Bia não está na lista do Plantão'); c.click(); }); await D.casa.anda(D, 1500, 500);
  return D.p.evaluate(() => document.querySelector('.view.active').textContent.replace(/\s+/g, ' '));
}
// o Check-out (a tela da monitora): [título da sanfona, texto do cartão] de cada vez que a Bia aparece
async function noCheckout(D) {
  await menu(D, 'checkout');
  return D.p.evaluate(() => [...document.querySelectorAll('#coGrid .vet-pet')].filter((c) => /Bia Teste/.test(c.textContent)).map((c) => [(c.closest('details') || c).querySelector('.prev-sec-nome, .nm').textContent.replace(/ \(\d+\).*$/, '').trim(), c.querySelector('.tt').textContent.replace(/^.* · /, '').trim()]));
}
async function naConferencia(D) { await menu(D, 'conferencia'); return D.p.evaluate(() => [...document.querySelectorAll('#cfGrid > *')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()).filter((t) => /Bia Teste/.test(t))); }
const indice = (D) => D.p.evaluate((k) => (CF_ESTADIAS[k] || {}).id || '', K);

// ------------------------------------------------------------------ a cena
const DONO = { nome: 'Gestão Teste', role: 'gestao' }, PLANTONISTA = { nome: 'Ana Plantão Teste', role: 'plantonista' };
const comida = (g) => ({ medEmUso: 'Sim', obsGeral: 'Comida de ' + g + ' g', alim: { tipo: 'Ração', unidade: 'gramas', marca: 'Marca Teste', qtd: String(g), dias: 4, refs: { fixas: { cafe: { on: true, hora: '08:00', racao: String(g) }, almoco: { on: false }, jantar: { on: true, hora: '18:00', racao: String(g) } } } } });
const REM = 'apo_1';
const est = (o) => Object.assign({ nome: BIA.n, tutor: BIA.tutor, raca: BIA.raca, refKey: K, status: 'ativa', origem: 'checkin', tipo: 'hospedagem', assinatura: 'x', assinado_por: BIA.tutor, gate_conferido: true, ficha: comida(50), pertences: [{ uid: 'p1', k: 'outro', nome: 'Pote Teste' }],
  medicacao: [{ nome: 'Remédio Teste', q: '1', u: 'comprimido', horarios: ['08:00'], tipo: 'medicamento', continuo: true, origem: 'tutor', agendaId: REM }] }, o);
const nasceu = (dia, hora) => ({ _ts: as(hora || '10:00', dia), criado_ts: as(hora || '10:00', dia) });
// a de agora: o check-in foi hoje, às 07:00; 50 g; sai em 05/01
const AGORA = idDe(as('07:00'), 'A'), deAgora = (o) => est(Object.assign({ entrada: HOJE, saida: '2027-01-05' }, nasceu(HOJE, '07:00'), o || {}));
const VELHA = idDe(as('10:00', '2026-12-10'), 'V'), velha = (o) => est(Object.assign({ entrada: '2026-12-10', saida: '2026-12-14', ficha: comida(999) }, nasceu('2026-12-10'), o || {}));
const FUTURA = idDe(as('15:00', ONTEM), 'F'), futura = (o) => est(Object.assign({ entrada: '2027-01-15', saida: '2027-01-20', origem: 'aba-hospedes', assinatura: null, assinado_por: null, gate_conferido: null, medicacao: null, pertences: null, ficha: comida(999) }, nasceu(HOJE, '07:05'), o || {}));
// A recepção abre o app às 07:20 e mexe; a plantonista abre o dela DEPOIS (x.plantao), como quem chega para o turno. O Plantão que já estava
// aberto é a 2ª parte (AC17 a AC24, com `aberto`); a comida e a ficha dele mudam na hora (AC3)
async function cena(estadias, o) {
  o = o || {}; const desde = o.desde || HOJE, log = {};
  for (const d of [ANTEONTEM, ONTEM, HOJE]) if (d >= desde && (d < HOJE || o.dada)) log[d] = { [K]: { [REM + '_08-00']: { itemId: REM, horario: '08:00', quem: 'Rui Plantão Teste', ts: as('08:00', d), hora: '08:00', dia: d, pelo_alarme: true } } };
  if (o.hora) Object.values(estadias).forEach((e) => (e.medicacao || []).forEach((m) => { m.horarios = [o.hora]; }));
  const c = criarCasa({ estadias, log: o.hora ? {} : log, planilha: o.planilha, agenda: { [K]: { nome: BIA.n, tutor: BIA.tutor, itens: { [REM]: { nome: 'Remédio Teste', q: '1', u: 'comprimido', horarios: [o.hora || '08:00'], tipo: 'medicamento', continuo: true, dataInicio: desde, historico: [{ quem: 'Recepção Teste', quando: '28/12 10:00', acao: 'Lançou' }] } } } } });
  const x = { c, R: null, P: null, estadia: (id) => c.S.ler('auaulandia/estadias/' + id), ids: () => Object.keys(c.S.ler('auaulandia/estadias') || {}) };
  x.recepcao = async (hora, dia) => { x.R = await c.aparelho('RECEPCAO', as(hora || '07:20', dia), DONO); return x.R; };
  x.plantao = async (hora, dia) => { x.P = await c.aparelho('PLANTAO', hora ? as(hora, dia) : x.R.agora, PLANTONISTA); await menu(x.P, 'hospedagem'); return x.P; };
  x.guardar = async (D) => { assert.deepStrictEqual(D.erros, [], 'erro de programa no aparelho ' + D.nome); delete c.ds[D.nome]; await D.c.close(); };   // o aparelho foi fechado: não anda mais no relógio
  return x;
}
const semErros = (x) => { for (const D of Object.values(x.c.ds)) assert.deepStrictEqual(D.erros, [], 'erro de programa no aparelho ' + D.nome); };
// no Plantão aberto depois da mudança: a Bia está na lista com a comida certa, e às 08:00 o alarme abre com som
async function estaETocaNoPlantao(x, g, dia) {
  if (!x.P) await x.plantao(); await x.c.ate(as('08:01', dia)); const v = await noPlantao(x.P);
  assert.deepStrictEqual([v.lista, v.toca, v.som, v.fila], [[BIA.n], '08:00', true, [BIA.n + ' 08:00']], 'às 08:01: a lista, o alarme, o som e a fila');
  assert.ok(v.card.includes('JANTAR: ' + (g || 50) + ' gramas'), 'a comida do card: ' + v.card); semErros(x); return v;
}
async function foraESemTocar(x, dia) {
  if (!x.P) await x.plantao(); await x.c.ate(as('08:01', dia)); const v = await noPlantao(x.P);
  assert.deepStrictEqual([v.lista, v.toca, v.fila], [[], '', []], 'quem já foi embora: a lista, o alarme e a fila às 08:01'); semErros(x); return v;
}
// «Comida e remédio» de uma hospedagem, na aba Hóspedes: + 5 g em todas as refeições, o motivo pronto, conferir e salvar
async function mudarComida(R, id) {
  await tocar(R, 'Comida e remédio', await cartaoDe(R, id)); await tocar(R, /^\+/, '#mcrTela .mcr-todas'); await tocar(R, 'A tutora ligou e corrigiu', '#mcrTela');
  await tocar(R, 'Conferir e salvar', '#mcrTela'); await tocar(R, /^Salvar$/, '#mcrTela'); await R.casa.anda(R, 3000, 500);
  assert.ok(/Salvo\./.test(await R.p.evaluate(() => (document.getElementById('mcrTela') || {}).innerText || '')), 'a mudança da comida foi salva'); await responder(R); await tocar(R, 'Fechar', '#mcrTela');
}

// ================================================================== AC1: outra hospedagem gravada depois, de cada jeito, pelos botões da tela
prova('AC1-futura', '«+ Nova hospedagem» (15 a 20/01) lançada pela recepção: quem está na casa continua no Plantão e o alarme toca às 08:00', async () => {
  const x = await cena({ [AGORA]: deAgora() }), R = await x.recepcao(); await novaHospedagem(R, '2027-01-15', '2027-01-20');
  const nova = x.ids().find((id) => id !== AGORA); assert.ok(nova && x.estadia(nova)._ts > x.estadia(AGORA)._ts && x.estadia(nova).entrada === '2027-01-15', 'a reserva foi gravada depois');
  await estaETocaNoPlantao(x);
});
prova('AC1-antiga', 'uma hospedagem antiga, vencida e nunca encerrada, que alguém mexeu depois do check-in de hoje', async () => {
  const x = await cena({ [AGORA]: deAgora(), [VELHA]: velha({ _ts: as('07:05') }) }); await x.plantao('07:20'); await estaETocaNoPlantao(x);
});
// guarda: desde a 6.135 o «✎ Corrigir» de uma que já terminou não a faz «gravada por último» (ciCarimboFora); já passava na versão de antes
prova('AC1-corrigir', '«✎ Corrigir» da antiga, por toque, com outra valendo hoje', async () => {
  const x = await cena({ [AGORA]: deAgora(), [VELHA]: velha() }), R = await x.recepcao(); await corrigir(R, VELHA, { recado: 'Recado corrigido agora' });
  assert.strictEqual(x.estadia(VELHA).ficha.obsGeral, 'Recado corrigido agora', 'a antiga foi corrigida'); await estaETocaNoPlantao(x);
});
prova('AC1-baixa', 'a baixa de uma hospedagem antiga que tinha sido mexida depois do check-in de hoje', async () => {
  const x = await cena({ [AGORA]: deAgora(), [VELHA]: velha({ _ts: as('07:05') }) }), R = await x.recepcao(); await darBaixa(R, VELHA, '2026-12-14');
  assert.strictEqual(x.estadia(VELHA).status, 'encerrada'); await estaETocaNoPlantao(x);
});
prova('AC1-checkout', 'uma antiga, com check-out feito no dia dela, mexida depois do check-in de hoje', async () => {
  const x = await cena({ [AGORA]: deAgora(), [VELHA]: velha({ _ts: as('07:05'), status: 'finalizada', checkout: { ts: as('17:00', '2026-12-14') } }) }); await x.plantao('07:20'); await estaETocaNoPlantao(x);
});
prova('AC1-segundo', 'o «2º check-in (duplica)» da semana que vem, feito no formulário', async () => {
  const x = await cena({ [AGORA]: deAgora() }), R = await x.recepcao(); await checkin(R, { entrada: '2027-01-15', saida: '2027-01-20' }, [[/JÁ ESTÁ HOSPEDADO/, 'Criar mesmo assim um 2º check-in']]);
  const nova = x.ids().find((id) => id !== AGORA); assert.ok(nova && x.estadia(nova).entrada === '2027-01-15' && x.estadia(nova).entregaSemTutor === true, 'o 2º check-in foi criado, com o formulário inteiro'); await estaETocaNoPlantao(x);
});

prova('AC2', 'no dia da saída, com a reserva gravada depois: «sai hoje», toca, e está em «Quem vai embora hoje»', async () => {
  const x = await cena({ [AGORA]: deAgora(Object.assign({ entrada: ONTEM, saida: HOJE }, { _ts: as('10:00', ONTEM) })) }, { desde: ONTEM }), R = await x.recepcao(); await novaHospedagem(R, '2027-01-15', '2027-01-20');
  assert.deepStrictEqual(await noCheckout(R), [['Quem vai embora hoje', 'sai ' + BR(HOJE)]]); assert.strictEqual((await estaETocaNoPlantao(x)).saiHoje, true, '«Dormiu · sai hoje» no card');
});

prova('AC3', 'com o Plantão aberto antes: 50 g na de agora e 999 g na reserva; o card, a ficha, a Conferência e o Check-out são da de agora', async () => {
  const x = await cena({ [AGORA]: deAgora() }), P = await x.plantao('07:20'); assert.ok((await noPlantao(P)).card.includes('JANTAR: 50 gramas'));
  x.c.S.gravar('auaulandia/estadias/' + FUTURA, futura({ _ts: as('07:21') })); await x.c.anda(P, 15000, 1000);   // 999 g: a reserva lançada em outro aparelho
  const v = await noPlantao(P); assert.ok(v.card.includes('JANTAR: 50 gramas') && !v.card.includes('999'), 'a comida do card: ' + v.card);
  const f = await fichaDoPlantao(P); assert.ok(f.includes('50') && !f.includes('999'), 'a ficha do Plantão mostra a comida da reserva'); assert.strictEqual(await indice(P), AGORA);
  const R = await x.recepcao(); assert.deepStrictEqual(await noCheckout(R), [['Outras estadias em curso', 'sai 05/01/2027']]); assert.strictEqual((await naConferencia(R)).length, 1, 'na Conferência'); semErros(x);
});

// ------------------------------------------------------------------ AC4: a emendada
const SEGUE = idDe(as('15:00', ONTEM), 'S'), segue = (o) => est(Object.assign({ entrada: AMANHA, saida: '2027-01-05', ficha: comida(999) }, nasceu(ONTEM, '15:00'), { _ts: as('07:05') }, o || {}));
const ateAmanha = (o) => deAgora(Object.assign({ entrada: ONTEM, saida: AMANHA, _ts: as('10:00', ONTEM) }, o || {})), PRIMEIRA = idDe(as('10:00', ONTEM), 'P');
const abreNoCheckout = async (R) => { await menu(R, 'checkout'); await abrirSanfonas(R); await tocar(R, BIA.n, '#coGrid'); return R.p.evaluate(() => coEstadiaId); };
prova('AC4-data', 'emendada, na véspera: no Plantão é a de agora e toca; no Check-out o card e a ficha são da continuação, nunca «Saem AMANHÃ»', async () => {
  const x = await cena({ [PRIMEIRA]: ateAmanha(), [SEGUE]: segue() }, { desde: ONTEM }), R = await x.recepcao();
  assert.deepStrictEqual(await noCheckout(R), [['Outras estadias em curso', 'sai 05/01/2027']]); assert.strictEqual(await abreNoCheckout(R), SEGUE); await estaETocaNoPlantao(x);
});
prova('AC4-sem-data', 'emendada sem data de saída: toca, e o card do Check-out diz «sem data de saída»', async () => {
  const x = await cena({ [PRIMEIRA]: ateAmanha(), [SEGUE]: segue({ saida: '' }) }, { desde: ONTEM }), R = await x.recepcao();
  assert.deepStrictEqual(await noCheckout(R), [['Outras estadias em curso', 'sem data de saída']]); assert.strictEqual(await abreNoCheckout(R), SEGUE); await estaETocaNoPlantao(x);
});
prova('AC4-dia', 'no dia da emenda, tudo é da continuação', async () => {
  const x = await cena({ [PRIMEIRA]: ateAmanha(), [SEGUE]: segue() }, { desde: HOJE, dada: true }); await x.plantao('07:20', AMANHA); await estaETocaNoPlantao(x, 999, AMANHA);
});

// ------------------------------------------------------------------ AC5 a AC7: quem já foi embora não volta
const saiuPela = (quando) => ({ status: 'finalizada', checkout: { ts: quando, quem: 'Recepção Teste' } });
prova('AC5', 'o check-out de hoje caiu na reserva futura: não aparece, não toca, e não está no Check-out', async () => {
  const x = await cena({ [AGORA]: deAgora(), [FUTURA]: futura(saiuPela(as('07:10'))) }), R = await x.recepcao(); assert.deepStrictEqual(await noCheckout(R), []); await foraESemTocar(x);
});
prova('AC7', 'o mesmo, e a recepção muda a comida da que ficou aberta («Comida e remédio»): ele continua fora', async () => {
  const a = deAgora(); delete a.criado_ts; const x = await cena({ [AGORA]: a, [FUTURA]: futura(saiuPela(as('07:10'))) }), R = await x.recepcao(); await mudarComida(R, AGORA);
  assert.ok(x.estadia(AGORA)._ts > as('07:20'), 'a que ficou aberta foi gravada por último'); await foraESemTocar(x);
});
prova('AC6-antecipada', 'emendada: a saída antecipada pelo «Finalizar check-out», por toque, na ficha que o app abre; no dia seguinte ele não volta', async () => {
  const x = await cena({ [PRIMEIRA]: ateAmanha(), [SEGUE]: segue() }, { desde: ONTEM }), R = await x.recepcao(); await juntarTudo(R); await abrirParaFinalizar(R); await finalizar(R);
  assert.strictEqual(x.estadia(SEGUE).status, 'finalizada', 'o check-out caiu na continuação'); assert.strictEqual(x.estadia(PRIMEIRA).status, 'ativa');
  await foraESemTocar(x); await x.guardar(R); await x.guardar(x.P); x.P = null; await x.plantao('07:20', AMANHA); await foraESemTocar(x, AMANHA);
});
// QA146-01: a comida da PRIMEIRA mudada por último; o check-out tem de cair na seguinte mesmo assim, na véspera e no dia da emenda
for (const [qual, o] of [['com', {}], ['sem', { origem: 'aba-hospedes', assinatura: null, assinado_por: null, gate_conferido: null }]]) for (const quando of ['vespera', 'dia']) prova('AC6-mexida-' + quando + '-' + qual, 'emendada, a seguinte ' + qual + ' check-in, a primeira mexida por último, e ele vai embora ' + (quando === 'dia' ? 'no dia da emenda' : 'na véspera') + ' pelo «Finalizar check-out»: não volta nem toca no dia seguinte', async () => {
  const dia = quando === 'dia', x = await cena({ [PRIMEIRA]: ateAmanha(dia ? { entrada: ANTEONTEM, saida: HOJE, _ts: as('08:00') } : {}), [SEGUE]: segue(Object.assign({ _ts: as('15:00', ONTEM) }, o, dia ? { entrada: HOJE } : {})) }, { desde: ONTEM, dada: true }), R = await x.recepcao('08:20');
  if (!dia) await mudarComida(R, PRIMEIRA); assert.ok(x.estadia(PRIMEIRA)._ts > x.estadia(SEGUE)._ts, 'a primeira foi gravada por último');
  await juntarTudo(R); await abrirParaFinalizar(R); await finalizar(R); await x.guardar(R);
  const P = await x.plantao('20:00'), hoje = await noPlantao(P); await x.guardar(P); x.P = null; await x.plantao('07:20', AMANHA); await foraESemTocar(x, AMANHA);
  assert.deepStrictEqual([hoje.lista, x.estadia(SEGUE).status, x.estadia(PRIMEIRA).status], [[], 'finalizada', 'ativa'], 'às 20:00 do dia em que ele foi: a lista, a seguinte e a primeira');
});
prova('AC6-meia-noite', 'a ficha do Check-out aberta às 23:58 e «Finalizar» tocado às 00:03: no dia seguinte ele não volta', async () => {
  const x = await cena({ [PRIMEIRA]: ateAmanha(), [SEGUE]: segue() }, { desde: ONTEM, dada: true }), R = await x.recepcao('23:55'); await juntarTudo(R); await abrirParaFinalizar(R);
  // quem está usando a tela: parado por 3 minutos depois da meia-noite, o app recarrega sozinho e a ficha se fecha
  for (const [h, d] of [['23:57', HOJE], ['23:59', HOJE], ['00:01', AMANHA], ['00:03', AMANHA]]) { await x.c.ate(as(h, d)); await R.p.locator('#coQuemRetirou').tap(); }
  await finalizar(R); assert.deepStrictEqual([x.estadia(SEGUE).status, x.estadia(PRIMEIRA).status], ['finalizada', 'ativa']);
  await x.guardar(R); await x.plantao('07:20', AMANHA); await foraESemTocar(x, AMANHA);
});

// ------------------------------------------------------------------ AC8 a AC11
prova('AC8', 'reserva em dobro, sem check-in, gravada depois: a baixa dela, por toque, não tira do Plantão quem fez o check-in', async () => {
  const D = idDe(as('07:05'), 'D'), x = await cena({ [AGORA]: deAgora(), [D]: futura({ entrada: HOJE, saida: '2027-01-05' }) }), R = await x.recepcao(); await darBaixa(R, D, HOJE);
  assert.deepStrictEqual([x.estadia(D).status, x.estadia(AGORA).status], ['encerrada', 'ativa']); await estaETocaNoPlantao(x);
});
prova('AC9', 'o check-out de ontem caiu na reserva futura, e hoje ele voltou pela mesma hospedagem («ACRESCENTAR ao check-in»): aparece e toca', async () => {
  const x = await cena({ [PRIMEIRA]: deAgora({ entrada: ONTEM, _ts: as('10:00', ONTEM) }), [FUTURA]: futura(Object.assign({ _ts: as('15:00', ONTEM) }, saiuPela(as('18:00', ONTEM)))) }), R = await x.recepcao();
  await checkin(R, { entrada: HOJE, saida: '2027-01-05', pertence: 'Coberta Teste' }, [[/JÁ ESTÁ HOSPEDADO/, 'ACRESCENTAR ao check-in que já existe']]);
  assert.deepStrictEqual([x.ids().length, (x.estadia(PRIMEIRA).checkinFeito || {}).via], [2, 'acrescentar']); await estaETocaNoPlantao(x);
});
prova('AC10', 'a aberta sem data de saída, gravada por último, com outra que venceu ontem: aparece e toca', async () => {
  const O = idDe(as('10:00', '2026-12-01'), 'O'), x = await cena({ [O]: deAgora({ entrada: '2026-12-01', saida: '', _ts: as('07:05') }), [PRIMEIRA]: deAgora({ entrada: ANTEONTEM, saida: ONTEM, _ts: as('10:00', ANTEONTEM), ficha: comida(999) }) }); await x.plantao('07:20'); await estaETocaNoPlantao(x);
});
prova('AC11', 'a vencida ontem sem baixa, com reserva futura: o Check-out a mostra em «Passaram da data» e abre a dela, não a reserva', async () => {
  const x = await cena({ [PRIMEIRA]: deAgora({ entrada: ANTEONTEM, saida: ONTEM, _ts: as('10:00', ANTEONTEM) }), [FUTURA]: futura() }), R = await x.recepcao();
  const c = await noCheckout(R); assert.strictEqual(c.length, 1); assert.ok(/Passaram da data/.test(c[0][0]) && c[0][1] === 'sai ' + BR(ONTEM), JSON.stringify(c)); assert.strictEqual(await abreNoCheckout(R), PRIMEIRA); semErros(x);
});

// ------------------------------------------------------------------ AC13 e AC14: o dia
prova('AC13', 'o app aberto na virada, sem ninguém gravar: a comida e a ficha passam para a hospedagem que começa no dia novo', async () => {
  const x = await cena({ [PRIMEIRA]: deAgora({ entrada: ONTEM, saida: HOJE, _ts: as('07:05') }), [SEGUE]: segue({ _ts: as('15:00', ONTEM) }) }, { desde: ONTEM, dada: true }), P = await x.plantao('23:55'); await x.c.ate(as('23:58'));
  assert.ok((await noPlantao(P)).card.includes('JANTAR: 50 gramas'), 'às 23:58, a de agora'); await x.c.ate(as('00:03', AMANHA));
  const v = await noPlantao(P); assert.strictEqual(v.dia, AMANHA, 'a tela passou para o dia novo'); assert.deepStrictEqual(v.lista, [BIA.n]); assert.ok(v.card.includes('JANTAR: 999 gramas'), 'às 00:03: ' + v.card); assert.strictEqual(await indice(P), SEGUE); semErros(x);
});
// o índice refeito na virada não pode refazer também a fila do alarme: nessa hora a lista de hóspedes ainda é só a planilha do dia
for (const [como, porta] of [['presa', 'calar'], ['recusada', 'negar']]) prova('AC13-' + como, 'a virada com a leitura dos lançamentos do dia ' + como + ': o remédio das 00:30 de quem está na casa, fora da planilha, toca como antes', async () => {
  const de = { [PRIMEIRA]: deAgora({ entrada: ONTEM, _ts: as('10:00', ONTEM) }) }; de[PRIMEIRA].medicacao[0].horarios = ['00:30'];
  const x = await cena(de, { desde: HOJE }); x.c.S.gravar('auaulandia/medicacao-agenda/' + K + '/itens/' + REM + '/horarios', ['00:30']); x.c.S.gravar('auaulandia/medicacao-log/' + HOJE + '/' + K + '/' + REM + '_00-30', { itemId: REM, horario: '00:30', quem: 'Rui Plantão Teste', ts: as('00:30'), hora: '00:30', dia: HOJE, pelo_alarme: true });
  const P = await x.plantao('23:50'); await x.c.ate(as('23:58')); x.c.S.aparelho('PLANTAO')[porta].push('auaulandia/manuais'); await x.c.ate(as('00:01', AMANHA));
  await P.p.waitForFunction((d) => HOSP_ULT_BOM && HOSP_ULT_BOM.dia === d, AMANHA, { timeout: 20000, polling: 50 }); await x.c.ate(as('00:05', AMANHA)); await x.c.ate(as('00:31', AMANHA)); const v = await noPlantao(P);
  assert.deepStrictEqual([v.dia, v.toca, v.som], [AMANHA, '00:30', true], 'às 00:31: o dia da tela, o alarme e o som'); semErros(x);
});
for (const [id, ts] of [['AC14-depois', '07:05'], ['AC14-antes', '06:00']]) prova(id, 'o Plantão aberto no dia em que a reserva começa (02/01), gravada ' + id.slice(5) + ' da de agora: a lista usa a hospedagem daquele dia', async () => {
  const x = await cena({ [AGORA]: deAgora({ saida: '2027-01-01' }), [FUTURA]: futura({ entrada: '2027-01-02', saida: '2027-01-04', _ts: as(ts) }) }), P = await x.plantao('07:20');
  for (let i = 0; i < 3; i += 1) { await tocar(P, '›', '.datenav'); await x.c.anda(P, 2000, 500); }
  const v = await noPlantao(P); assert.deepStrictEqual([v.dia, v.lista], ['2027-01-02', [BIA.n]]); semErros(x);
});

// ================================================================== a 2ª parte: o Plantão JÁ ABERTO, e a mudança feita em outro aparelho
// O Plantão abre às 09:00; às 09:10 outro aparelho muda alguma coisa; o remédio da Bia é das 10:00. Ninguém toca no Plantão.
const DOIS = '2027-01-02', NINA = { n: 'Nina Teste', tutor: 'Lia Teste' }, KN = (NINA.n + '__' + NINA.tutor).toLowerCase();
const aberto = async (estadias, o) => { o = o || {}; const x = await cena(estadias, Object.assign({ hora: '10:00' }, o)); await x.plantao(o.abre || '09:00'); return x; };
const grava = (x, p, v) => x.c.S.gravar('auaulandia/' + p, v);
const muda = (x, id, o) => grava(x, 'estadias/' + id, Object.assign(x.estadia(id), o));
// um minuto depois da última coisa que aconteceu na casa
const umMinuto = (x, D) => x.c.ate((D || x.P).agora + 60000);
const removido = (o) => Object.assign({ nome: BIA.n, tutor: BIA.tutor, quem: 'Gestão Teste', ts: as('09:10'), motivo: 'lancei a ficha da tutora errada', origem: 'override' }, o);
// outro FILHOt chega, com remédio, em outro aparelho
const chega = (x, hora, criada, o) => { const id = idDe(as(criada), 'N'); grava(x, 'medicacao-agenda/' + KN, { nome: NINA.n, tutor: NINA.tutor, itens: { rem_n: { nome: 'Outro Remédio Teste', q: '1', u: 'comprimido', horarios: [hora], tipo: 'medicamento', continuo: true, dataInicio: HOJE, historico: [{ quem: 'Recepção Teste', quando: '30/12 09:10', acao: 'Lançou' }] } } });
  grava(x, 'estadias/' + id, est(Object.assign({ nome: NINA.n, tutor: NINA.tutor, refKey: KN, entrada: HOJE, saida: DOIS, medicacao: [{ nome: 'Outro Remédio Teste', q: '1', u: 'comprimido', horarios: [hora], tipo: 'medicamento', continuo: true, origem: 'tutor', agendaId: 'rem_n' }] }, nasceu(HOJE, criada), o || {}))); return id; };
async function entrouEToca(x, quemMudou) {
  await umMinuto(x, quemMudou); const a = await noPlantao(x.P); await x.c.ate(as('10:01')); const v = await noPlantao(x.P);
  assert.deepStrictEqual([a.lista, a.fila, v.lista, v.toca, v.som], [[BIA.n], [BIA.n + ' 10:00'], [BIA.n], '10:00', true], 'um minuto depois: a lista e a fila; às 10:01: a lista, o alarme e o som'); semErros(x); return a;
}
// `cartao`: com o nome na planilha do dia, o cartão pode ficar
async function saiuESemTocar(x, quemMudou, cartao) {
  await umMinuto(x, quemMudou); const a = await noPlantao(x.P); await x.c.ate(as('10:01')); const v = await noPlantao(x.P), lista = cartao ? [BIA.n] : [];
  assert.deepStrictEqual([a.lista, a.fila, v.lista, v.toca], [lista, [], lista, ''], 'um minuto depois: a lista e a fila; às 10:01: a lista e o alarme'); semErros(x);
}
const naLista = async (x, lista) => assert.deepStrictEqual((await noPlantao(x.P)).lista.sort(), lista === undefined ? [BIA.n] : lista, 'a lista');
const PLAN = { [ONTEM]: ['Bia Teste / Ana Teste / SRD'], [HOJE]: ['Bia Teste / Ana Teste / SRD'] };
const darEntrega = async (R) => { await juntarTudo(R); await abrirParaFinalizar(R); await finalizar(R); await R.casa.anda(R, 2000, 500); };
async function tirarDoPlantao(R) {
  await menu(R, 'hospedagem'); await tocar(R, '✕', '#hospGrid .pet:has-text("Bia Teste")'); await escreve(R, 'hospRemMotivo', 'lancei a ficha da tutora errada'); await tocar(R, 'Confirmar — tirar', '#zAlertaoBox'); await R.casa.anda(R, 2000, 500);
}

// ------------------------------------------------------------------ AC16 e AC17: foi embora antes de a seguinte começar
const TERCEIRA = idDe(as('16:00', ONTEM), 'T'), terceira = (o) => est(Object.assign({ entrada: DOIS, saida: '2027-01-05', ficha: comida(999) }, nasceu(ONTEM, '16:00'), o || {})), SO_RESERVA = { origem: 'aba-hospedes', assinatura: null, assinado_por: null, gate_conferido: null };
const emFila = (o) => ({ [PRIMEIRA]: ateAmanha(), [SEGUE]: segue(Object.assign({ saida: DOIS, _ts: as('15:00', ONTEM) }, o)), [TERCEIRA]: terceira(o) });
const dentro = (o) => ({ [PRIMEIRA]: ateAmanha({ saida: DOIS }), [SEGUE]: segue(Object.assign({ saida: DOIS, _ts: as('15:00', ONTEM) }, o)) });
for (const [id, texto, monta, mexe] of [['fila', 'três em fila', () => emFila()], ['fila-sem', 'três em fila, as seguintes sem check-in', () => emFila(SO_RESERVA)], ['fila-mexida', 'três em fila, a primeira mexida por último', () => emFila(), true],
  ['dentro', 'uma inteira dentro da outra', () => dentro()], ['dentro-sem', 'uma dentro da outra, sem check-in, a primeira mexida por último', () => dentro(SO_RESERVA), true]]) prova('AC16-' + id, texto + ': ele vai embora hoje, pelo «Finalizar check-out»; não aparece nem toca em nenhum dia das seguintes', async () => {
  const x = await cena(monta(), { desde: ONTEM, dada: true }), R = await x.recepcao('08:20'); if (mexe) await mudarComida(R, PRIMEIRA); await darEntrega(R); await x.guardar(R);
  assert.strictEqual(Object.keys(x.c.S.ler('auaulandia/estadias')).filter((k) => x.estadia(k).status === 'finalizada').length, 1, 'um check-out só');
  for (const dia of id.startsWith('fila') ? [AMANHA, DOIS] : [AMANHA]) { await x.plantao('07:20', dia); await foraESemTocar(x, dia); await x.guardar(x.P); x.P = null; }
});
// o check-out cai na emendada, e a de dentro começa antes dela: não pode trazer de volta quem já foi
const mista = (o) => ({ [PRIMEIRA]: ateAmanha({ saida: DOIS }), [SEGUE]: segue(Object.assign({ saida: '2027-01-01', _ts: as('15:00', ONTEM) }, o)), [TERCEIRA]: terceira(o) });
for (const [id, texto, o] of [['mista', 'uma dentro da primeira e outra emendada depois dela', {}], ['mista-sem', 'o mesmo, as duas sem check-in', SO_RESERVA]]) prova('AC16-' + id, texto + ': ele vai embora hoje, pelo «Finalizar check-out»; não aparece nem toca em nenhum dia das seguintes, também no Plantão aberto desde antes', async () => {
  const x = await cena(mista(o), { desde: ONTEM, dada: true }); await x.plantao('08:05'); await naLista(x); const R = await x.recepcao('08:20'); await darEntrega(R); await x.guardar(R);
  assert.deepStrictEqual([PRIMEIRA, SEGUE, TERCEIRA].map((k) => x.estadia(k).status), ['ativa', 'ativa', 'finalizada'], 'o check-out cai na emendada'); await umMinuto(x); await naLista(x, []);
  for (const dia of [AMANHA, '2027-01-01', DOIS]) { await x.guardar(x.P); x.P = null; await x.plantao('07:20', dia); await foraESemTocar(x, dia); }
});
prova('AC8-fila', 'o check-out foi gravado na primeira, no dia da emenda, e ele segue na segunda: quando a terceira da fila começa, aparece e toca, e no outro dia também', async () => {
  const id = (h, f) => idDe(as(h, '2026-12-27'), f), x = await cena({ [id('10:00', 'P')]: ateAmanha({ entrada: '2026-12-27', saida: ONTEM, _ts: as('10:00', '2026-12-27'), status: 'finalizada', checkout: { ts: as('09:00', ONTEM) } }), [id('11:00', 'S')]: deAgora(Object.assign({ entrada: ONTEM, saida: HOJE }, nasceu('2026-12-27', '11:00'))), [id('12:00', 'T')]: deAgora(Object.assign({ entrada: HOJE, saida: DOIS }, nasceu('2026-12-27', '12:00'))) }, { desde: ONTEM });
  for (const dia of [HOJE, AMANHA]) { await x.plantao('07:20', dia); await x.c.ate(as('08:01', dia)); const v = await noPlantao(x.P); assert.deepStrictEqual([v.lista, v.toca, v.som], [[BIA.n], '08:00', true], dia); semErros(x); await x.guardar(x.P); x.P = null; }
});
const porqueSubstituir = (R) => R.p.locator('#zAlertaoBox :is(input[type=text], textarea):visible').first().fill('a tutora ligou e mudou');
for (const [id, botao] of [['acrescentar', 'ACRESCENTAR ao check-in que já existe'], ['substituir', 'SUBSTITUIR'], ['segundo', 'Criar mesmo assim um 2º check-in']]) prova('AC17-' + id, 'ele foi embora, e volta no dia seguinte pelo check-in («' + botao + '»), com o Plantão já aberto: aparece, toca, e segue aparecendo no outro dia', async () => {
  const x = await cena(dentro(id === 'segundo' ? {} : SO_RESERVA), { desde: ONTEM, hora: '10:00' }); let R = await x.recepcao('12:00'); await darEntrega(R); await x.guardar(R);
  const P = await x.plantao('09:00', AMANHA), antes = await noPlantao(P); R = await x.recepcao('09:10', AMANHA); await checkin(R, { entrada: AMANHA, saida: id === 'segundo' ? '2027-01-01' : DOIS }, [[/JÁ ESTÁ HOSPEDADO/, botao], [/Por que o check-in que já existe está errado/, /^Substituir$/, () => porqueSubstituir(R)]]);
  await umMinuto(x, R); const a = await noPlantao(P); await x.c.ate(as('10:01', AMANHA)); const v = await noPlantao(P);
  assert.deepStrictEqual([antes.lista, a.lista, v.toca, v.som], [[], [BIA.n], '10:00', true], 'antes do check-in, um minuto depois dele, e às 10:01'); semErros(x); await x.guardar(R); await x.guardar(P);
  const Q = await x.plantao('09:30', DOIS); await x.c.ate(as('10:01', DOIS)); const d = await noPlantao(Q); assert.deepStrictEqual([d.lista, d.toca], [[BIA.n], '10:00'], 'no dia 02/01, na hospedagem que já estava marcada'); semErros(x);
});

// ------------------------------------------------------------------ AC18: quem entra
prova('AC18-checkin', 'a recepção faz o check-in, por toque, em outro aparelho: em 1 minuto ele está no Plantão aberto, e às 10:00 toca', async () => {
  const x = await aberto({ [VELHA]: velha({ status: 'finalizada', checkout: { ts: as('17:00', '2026-12-14') } }) }); await naLista(x, []); const R = await x.recepcao('09:10');
  await checkin(R, { entrada: HOJE, saida: DOIS }); assert.strictEqual(x.ids().length, 2, 'o check-in foi salvo'); await entrouEToca(x, R);
});
prova('AC18-corrigir', '«✎ Corrigir», por toque, com a entrada passando de amanhã para hoje', async () => {
  const x = await aberto({ [AGORA]: deAgora({ entrada: AMANHA }) }); await naLista(x, []); const R = await x.recepcao('09:10'); await corrigir(R, AGORA, { entrada: HOJE });
  assert.strictEqual(x.estadia(AGORA).entrada, HOJE); await entrouEToca(x, R);
});
prova('AC18-reabrir', 'a hospedagem excluída é reaberta', async () => { const x = await aberto({ [AGORA]: deAgora({ status: 'cancelada' }) }); await naLista(x, []); await x.c.ate(as('09:10')); muda(x, AGORA, { status: 'ativa' }); await entrouEToca(x); });
prova('AC18-planilha', 'com o nome na planilha do dia, o check-in não faz um cartão em dobro, e toca', async () => { const x = await aberto({}, { planilha: PLAN }); await naLista(x); await x.c.ate(as('09:10')); grava(x, 'estadias/' + AGORA, deAgora({ medicacao: [Object.assign({}, est().medicacao[0], { horarios: ['10:00'] })] })); await entrouEToca(x); });

// ------------------------------------------------------------------ AC19: quem sai
prova('AC19-checkout', 'o check-out feito por toque em outro aparelho: o cartão some e às 10:00 não toca', async () => { const x = await aberto({ [AGORA]: deAgora({ entrada: ONTEM, saida: HOJE }) }); await naLista(x); const R = await x.recepcao('09:10'); await darEntrega(R); assert.strictEqual(x.estadia(AGORA).status, 'finalizada'); await saiuESemTocar(x, R); });
prova('AC19-baixa', 'a baixa dada por toque em outro aparelho', async () => { const x = await aberto({ [AGORA]: deAgora() }); await naLista(x); const R = await x.recepcao('09:10'); await darBaixa(R, AGORA, HOJE); assert.strictEqual(x.estadia(AGORA).status, 'encerrada'); await saiuESemTocar(x, R); });
const SAIDAS = [['antecipada', 'a saída antecipada', { status: 'encerrada', saida: HOJE, saida_real: HOJE, encerradaEm: HOJE, encerradaTs: as('09:10'), credito_noites: 6, saida_antecipada: { em: HOJE, noites: 6, ts: as('09:10') } }], ['excluida', 'a hospedagem excluída', { status: 'cancelada' }], ['ontem', 'a data de saída corrigida para ontem', { saida: ONTEM }]];
for (const [id, texto, o] of SAIDAS) prova('AC19-' + id, texto + ', em outro aparelho: o cartão some e às 10:00 não toca', async () => {
  const x = await aberto({ [AGORA]: deAgora({ entrada: ANTEONTEM }) }); await naLista(x); await x.c.ate(as('09:10')); muda(x, AGORA, o); await saiuESemTocar(x);
});
for (const [id, texto, o] of [['checkout', 'o check-out', saiuPela(as('09:10'))], ['baixa', 'a baixa', { status: 'encerrada', saida: HOJE, encerradaEm: HOJE, encerradaTs: as('09:10'), saida_combinada: '2027-01-05' }]].concat(SAIDAS.slice(0, 2))) prova('AC19-' + id + '-planilha', texto + ', com o nome na planilha do dia: o cartão fica e não toca', async () => {
  const x = await aberto({ [AGORA]: deAgora({ entrada: ONTEM }) }, { planilha: PLAN }); await naLista(x); await x.c.ate(as('09:10')); muda(x, AGORA, o); await saiuESemTocar(x, null, true);
});
prova('AC19-hoje', 'a data de saída corrigida para hoje: ele fica, com «sai hoje», e toca', async () => { const x = await aberto({ [AGORA]: deAgora({ entrada: ONTEM }) }); assert.strictEqual((await noPlantao(x.P)).saiHoje, false); await x.c.ate(as('09:10')); muda(x, AGORA, { saida: HOJE }); assert.strictEqual((await entrouEToca(x)).saiHoje, true, '«sai hoje» no cartão'); });

// ------------------------------------------------------------------ AC20: tirado do Plantão, devolvido, e a pernoite
for (const plan of [false, true]) prova('AC20-tirado' + (plan ? '-planilha' : ''), 'a Gestão o tira do Plantão, por toque, em outro aparelho' + (plan ? ', com o nome na planilha do dia' : '') + ': some e não toca', async () => {
  const x = await aberto({ [AGORA]: deAgora() }, { planilha: plan ? PLAN : undefined }); await naLista(x); const R = await x.recepcao('09:10'); await tirarDoPlantao(R); assert.strictEqual(Object.keys(x.c.S.ler('auaulandia/removidos/' + HOJE) || {}).length, 1, 'o tirado foi gravado'); await saiuESemTocar(x, R);
});
// a faixa «Tirados do Plantão hoje», com o botão «Trazer de volta», não se desenha sozinha (o app pede a leitura antes de ligar o banco, e não
// repete; é assim também na versão no ar). Aqui a prova chama a leitura do próprio app, e o botão é tocado de verdade
prova('AC20-devolvido', 'a Gestão toca em «Trazer de volta», em outro aparelho: ele volta e toca', async () => {
  const x = await cena({ [AGORA]: deAgora() }, { hora: '10:00' }); grava(x, 'removidos/' + HOJE + '/' + K, removido({ ts: as('08:00') })); await x.plantao('09:00'); await naLista(x, []); const R = await x.recepcao('09:10'); await menu(R, 'hospedagem');
  await R.p.evaluate(() => carregarRemovidosHoje()); await x.c.anda(R, 1000, 500); await tocar(R, 'Trazer de volta', '#hospRemovidos'); await tocar(R, 'Trazer de volta', '#zAlertaoBox'); await x.c.anda(R, 2000, 500);
  assert.ok((x.c.S.ler('auaulandia/removidos/' + HOJE + '/' + K) || {}).devolvido, 'o devolvido foi gravado'); await entrouEToca(x, R);
});
prova('AC20-pernoite', 'a pernoite de hoje lançada em outro aparelho aparece; cancelada, some', async () => {
  const x = await aberto({}); await naLista(x, []); await x.c.ate(as('09:10')); x.c.S.gravar('daycare/pernoites/' + HOJE + '/' + K, { nome: BIA.n, chave: K, dia: HOJE, status: 'aguardando', quem: 'Recepção Teste', ts: as('09:10') }); await umMinuto(x); await naLista(x);
  x.c.S.gravar('daycare/pernoites/' + HOJE + '/' + K + '/status', 'cancelado'); await umMinuto(x); await naLista(x, []); semErros(x);
});

// ------------------------------------------------------------------ AC21: nada se perde na tela
prova('AC21-ficha', 'com a ficha da Bia aberta e um texto pela metade, outro FILHOt entra: a ficha, o texto e a rolagem ficam; o remédio toca por cima', async () => {
  const x = await aberto({ [AGORA]: deAgora() }); await fichaDoPlantao(x.P);
  const ve = () => x.P.p.evaluate(() => ({ ficha: fichaAberta(), de: (currentHosp || {}).nome, texto: (document.querySelector('[data-prova]') || {}).value, rolagem: Math.round(scrollY) }));
  await abrirSanfonas(x.P); await x.P.p.evaluate(() => { const i = [...document.querySelectorAll('.view.active textarea, .view.active input')].find((e) => e.offsetParent && /^text/.test(e.type)); i.setAttribute('data-prova', '1'); i.value = 'escrevendo Teste'; }); await x.c.anda(x.P, 3000, 1000); await x.P.p.evaluate(() => scrollTo({ top: 500, behavior: 'instant' })); await x.c.anda(x.P, 1000, 500); const antes = await ve();
  await x.c.ate(as('09:10')); chega(x, '15:00', '09:10'); await umMinuto(x); assert.deepStrictEqual(antes, { ficha: true, de: BIA.n, texto: 'escrevendo Teste', rolagem: 500 }); assert.deepStrictEqual(await ve(), antes);
  assert.deepStrictEqual((await noPlantao(x.P)).fila.sort(), [BIA.n + ' 10:00', NINA.n + ' 15:00'], 'quem entrou está na fila'); await x.c.ate(as('10:01')); const v = await noPlantao(x.P); assert.deepStrictEqual([v.toca, (await ve()).texto], ['10:00', 'escrevendo Teste']); semErros(x);
});
prova('AC21-alarme', 'com o alarme da Bia na tela, entra outro FILHOt com remédio na mesma hora: o dela fica; respondido, abre o do outro', async () => {
  const x = await aberto({ [AGORA]: deAgora() }); await x.c.ate(as('10:01')); assert.strictEqual((await noPlantao(x.P)).quem, 'bia teste'); chega(x, '10:00', '10:01'); await umMinuto(x); const a = await noPlantao(x.P); assert.deepStrictEqual([a.quem, a.som], ['bia teste', true], 'o alarme da Bia continua');
  grava(x, 'medicacao-log/' + HOJE + '/' + K + '/' + REM + '_10-00', { itemId: REM, horario: '10:00', quem: 'Rui Plantão Teste', ts: as('10:02'), hora: '10:02', dia: HOJE, pelo_alarme: true }); await x.c.ate(as('10:05')); const v = await noPlantao(x.P); assert.deepStrictEqual([v.quem, v.toca, v.som], ['nina teste', '10:00', true], 'depois da resposta, o do outro'); semErros(x);
});
const adiar = async (x) => { await x.P.p.locator('#despMedB2').tap(); await x.c.anda(x.P, 1000, 500); assert.strictEqual((await noPlantao(x.P)).toca, '', 'adiado'); };
prova('AC21-adiado', 'com o alarme da Bia adiado 5 minutos, entra outro FILHOt: o adiado volta na hora marcada, sem cartaz', async () => {
  const x = await aberto({ [AGORA]: deAgora() }); await x.c.ate(as('10:01')); await adiar(x); chega(x, '15:00', '10:02'); await x.c.ate(as('10:05')); assert.strictEqual((await noPlantao(x.P)).toca, ''); await x.c.ate(as('10:07')); const v = await noPlantao(x.P); assert.deepStrictEqual([v.quem, v.toca, v.som, await cartaz(x.P)], ['bia teste', '10:00', true, '']); semErros(x);
});
// o cartaz do ✕ guardava o lugar do FILHOt na lista; com a lista se refazendo sozinha, o lugar muda entre abrir o cartaz e confirmar
prova('AC21-tirar', 'a Gestão abre o ✕ da Bia e escreve o motivo; no meio, outro FILHOt entra em outro aparelho e toma o lugar dela na lista: quem sai é a Bia, e ninguém no lugar dela', async () => {
  const x = await cena({ [AGORA]: deAgora() }, { hora: '10:00' }), R = await x.recepcao('09:10'), nomes = () => R.p.evaluate(() => hospedes.map((h) => h.nome)); await menu(R, 'hospedagem'); assert.deepStrictEqual(await nomes(), [BIA.n]);
  await tocar(R, '✕', '#hospGrid .pet:has-text("Bia Teste")'); await escreve(R, 'hospRemMotivo', 'lancei a ficha da tutora errada');
  grava(x, 'estadias/' + idDe(as('09:11'), 'M'), est(Object.assign({ nome: 'Amora Teste', tutor: 'Eva Teste', refKey: 'amora teste__eva teste', entrada: HOJE, saida: DOIS, medicacao: null }, nasceu(HOJE, '09:11')))); await x.c.anda(R, 6000, 500); assert.deepStrictEqual(await nomes(), ['Amora Teste', BIA.n], 'a lista se refez com o cartaz aberto');
  await tocar(R, 'Confirmar — tirar', '#zAlertaoBox'); await R.casa.anda(R, 3000, 500); assert.deepStrictEqual([Object.values(x.c.S.ler('auaulandia/removidos/' + HOJE) || {}).map((v) => v.nome), await nomes()], [[BIA.n], ['Amora Teste']], 'quem foi tirado, e quem ficou'); semErros(x);
});

// ------------------------------------------------------------------ AC22: a lista nunca fica pela metade
const LENTOS = /manuais\/|pernoites\/|removidos\//, demora = (x, ms, re) => { x.c.S.aparelho('PLANTAO').lento = ms ? (p) => ((re || LENTOS).test(p) ? ms : 0) : 0; };
const outraCoisaMuda = (x) => grava(x, 'medicacao-agenda/outro teste__ana teste', { nome: 'Outro Teste', itens: { o1: { nome: 'Remédio do Outro Teste', q: '1', u: 'comprimido', horarios: ['18:00'], tipo: 'medicamento', continuo: true, dataInicio: HOJE } } });
const lanca = (x) => grava(x, 'manuais/' + HOJE + '/m9', { nome: 'Lola Teste', tutor: 'Eva Teste', raca: 'SRD' });   // o lançamento à mão faz o app reler tudo
for (const caiu of [false, true]) prova('AC22-lento' + (caiu ? '-planilha' : ''), 'banco lento' + (caiu ? ' e planilha caída' : '') + ': enquanto a lista se refaz, e um remédio muda no meio, ninguém some da lista nem da fila, e toca', async () => {
  const x = await aberto({ [AGORA]: deAgora() }); await x.c.ate(as('09:58')); x.P.semPlanilha = caiu; demora(x, 90000); lanca(x); await x.c.anda(x.P, 8000, 1000); outraCoisaMuda(x); await x.c.anda(x.P, 8000, 1000); const a = await noPlantao(x.P); await x.c.ate(as('10:01')); const v = await noPlantao(x.P);
  assert.deepStrictEqual([a.lista, a.fila, v.toca, v.som], [[BIA.n], [BIA.n + ' 10:00'], '10:00', true], 'relendo: a lista e a fila; às 10:01: o alarme'); await x.c.ate(as('10:03')); assert.deepStrictEqual((await noPlantao(x.P)).lista.sort(), [BIA.n, 'Lola Teste'], 'a lista final'); semErros(x);
});
prova('AC22-adiado', 'banco lento com um remédio adiado: ele não é descartado e volta na hora, sem o cartaz «ALARME ADIADO QUE NÃO VOLTA»', async () => {
  const x = await aberto({ [AGORA]: deAgora() }); await x.c.ate(as('10:01')); await adiar(x); demora(x, 90000); lanca(x); await x.c.anda(x.P, 6000, 1000); outraCoisaMuda(x); await x.c.ate(as('10:04')); const a = await noPlantao(x.P), c = await cartaz(x.P); await x.c.ate(as('10:07')); const v = await noPlantao(x.P);
  assert.deepStrictEqual([a.toca, c, v.quem, v.toca, await cartaz(x.P)], ['', '', 'bia teste', '10:00', '']); semErros(x);
});
prova('AC22-planilha', 'a planilha cai depois de lida: quem ela trouxe continua, e quem entra em outro aparelho aparece e toca', async () => {
  const x = await aberto({}, { planilha: { [HOJE]: ['Lola Teste / Eva Teste / SRD'] } }); await naLista(x, ['Lola Teste']); x.P.semPlanilha = true; await x.c.ate(as('09:10')); grava(x, 'estadias/' + AGORA, deAgora({ medicacao: [Object.assign({}, est().medicacao[0], { horarios: ['10:00'] })] }));
  await umMinuto(x); const a = await noPlantao(x.P); await x.c.ate(as('10:01')); const v = await noPlantao(x.P); assert.deepStrictEqual([a.lista.sort(), v.lista.sort(), v.toca], [[BIA.n, 'Lola Teste'], [BIA.n, 'Lola Teste'], '10:00']); semErros(x);
});
prova('AC22-dia', 'a tela muda de dia com a lista de hoje ainda chegando: a lista de amanhã não recebe quem sai hoje', async () => {
  const x = await aberto({ [AGORA]: deAgora({ entrada: ONTEM, saida: HOJE }) }); await naLista(x); demora(x, 20000); chega(x, '15:00', '09:10', { saida: HOJE }); await x.c.anda(x.P, 4000, 500); demora(x, 0); await tocar(x.P, '›', '.datenav'); await x.c.anda(x.P, 5000, 500); const a = await noPlantao(x.P);
  await x.c.anda(x.P, 30000, 1000); const v = await noPlantao(x.P); assert.deepStrictEqual([a.dia, a.lista, v.dia, v.lista], [AMANHA, [], AMANHA, []], 'amanhã, antes e depois de a lista de hoje chegar'); semErros(x);
});
prova('AC22-vaivem', 'com o banco lento, a tela vai a amanhã e volta a hoje: quem é só de amanhã não fica na lista de hoje', async () => {
  const x = await aberto({ [AGORA]: deAgora({ entrada: ONTEM, saida: HOJE }) }, { planilha: { [HOJE]: ['Lola Teste / Eva Teste / SRD'], [AMANHA]: ['Cacau Teste / Eva Teste / SRD'] } }); await naLista(x, [BIA.n, 'Lola Teste']); demora(x, 20000);
  await tocar(x.P, '›', '.datenav'); await x.c.anda(x.P, 3000, 500); await naLista(x, ['Cacau Teste']); await tocar(x.P, '‹', '.datenav'); await x.c.anda(x.P, 3000, 500); const a = await noPlantao(x.P); await x.c.ate(as('10:01')); const v = await noPlantao(x.P);
  assert.deepStrictEqual([a.dia, a.lista.includes('Cacau Teste'), v.lista.sort(), v.toca], [HOJE, false, [BIA.n, 'Lola Teste'], '10:00']); semErros(x);
});
prova('AC22-virada', 'o check-in que chega logo depois da meia-noite, com o app aberto desde antes: aparece e toca às 00:30', async () => {
  const x = await cena({}, { hora: '00:30', desde: AMANHA }); await x.plantao('23:50'); await x.c.ate(as('00:02', AMANHA)); grava(x, 'estadias/' + AGORA, deAgora({ entrada: AMANHA, _ts: as('00:02', AMANHA), medicacao: [Object.assign({}, est().medicacao[0], { horarios: ['00:30'] })] })); await umMinuto(x); const a = await noPlantao(x.P); await x.c.ate(as('00:31', AMANHA)); const v = await noPlantao(x.P);
  assert.deepStrictEqual([a.dia, a.lista, v.toca, v.som], [AMANHA, [BIA.n], '00:30', true]); semErros(x);
});
prova('AC22-virada-planilha', 'a planilha cai antes da meia-noite: depois da virada, quem ela trouxe continua, e quem tem hospedagem aparece', async () => {
  const x = await aberto({ [AGORA]: deAgora() }, { planilha: { [HOJE]: ['Lola Teste / Eva Teste / SRD'] }, abre: '23:50' }); await naLista(x, [BIA.n, 'Lola Teste']); x.P.semPlanilha = true; await x.c.ate(as('00:05', AMANHA)); assert.strictEqual((await noPlantao(x.P)).dia, AMANHA); await naLista(x, [BIA.n, 'Lola Teste']); semErros(x);
});
prova('AC22-abrindo', 'o check-in que chega com a primeira lista ainda sendo montada: entra e toca', async () => {
  const x = await cena({}, { hora: '10:00' }); x.c.S.aparelho('PLANTAO').lento = (p) => (LENTOS.test(p) ? 20000 : 0); await x.plantao('09:00'); grava(x, 'estadias/' + AGORA, deAgora({ medicacao: [Object.assign({}, est().medicacao[0], { horarios: ['10:00'] })] })); await x.c.anda(x.P, 2000, 500); demora(x, 0); await entrouEToca(x);
});

// ------------------------------------------------------------------ AC23: quanto se lê do banco
// uma carga da lista = uma leitura de auaulandia/removidos/{dia}
const leu = (x, de, re) => x.c.S.log.filter((l) => l.quem === 'PLANTAO' && l.em >= de && /^(ouve|pega)$/.test(l.op) && re.test(l.path)).length;
const mede = async (x, faz, ms) => { const de = x.P.agora + 1, pl = x.P.planilha; await x.c.anda(x.P, 1, 1); await faz(); await x.c.anda(x.P, ms || 40000, 1000); return { cargas: leu(x, de, /^auaulandia\/removidos\/\d/), estadias: leu(x, de, /^auaulandia\/estadias/), planilha: x.P.planilha - pl }; };
const NADA = { cargas: 0, estadias: 0, planilha: 0 }, UMA = { cargas: 1, estadias: 0, planilha: 0 };
prova('AC23', 'quem entra, sai ou é tirado: uma carga da lista, sem reler a planilha nem o nó das hospedagens; conferência, comida, reserva e pernoite de outro dia: nenhuma', async () => {
  const x = await aberto({ [AGORA]: deAgora() }); await x.c.ate(as('09:05')); let N; const v = {};
  v.conferencia = await mede(x, async () => { for (let i = 0; i < 20; i += 1) { grava(x, 'estadias/' + AGORA + '/conferencia/item' + i, { ok: true, ts: x.P.agora }); await x.c.anda(x.P, 1000, 500); } });
  v.comida = await mede(x, () => grava(x, 'estadias/' + AGORA + '/ficha/obsGeral', 'outra comida')); v.bolsa = await mede(x, () => grava(x, 'estadias/' + AGORA + '/checkout_etapa1', { ts: x.P.agora })); v.reserva = await mede(x, () => grava(x, 'estadias/' + FUTURA, futura()));
  v['pernoite de outro dia'] = await mede(x, () => x.c.S.gravar('daycare/pernoites/2027-01-20/' + K, { nome: BIA.n, chave: K, dia: '2027-01-20', status: 'aguardando', ts: 1 }));
  for (const k of Object.keys(v)) assert.deepStrictEqual(v[k], NADA, k); const g = {};
  g.entra = await mede(x, () => { N = chega(x, '15:00', '09:10'); }); g.sai = await mede(x, () => muda(x, N, saiuPela(as('09:11')))); g['sai hoje'] = await mede(x, () => muda(x, AGORA, { saida: HOJE })); g.tirado = await mede(x, () => grava(x, 'removidos/' + HOJE + '/' + K, removido())); g.pernoite = await mede(x, () => x.c.S.gravar('daycare/pernoites/' + HOJE + '/' + KN, { nome: NINA.n, chave: KN, dia: HOJE, status: 'aguardando', ts: 1 }));
  for (const k of Object.keys(g)) assert.deepStrictEqual(g[k], UMA, k); await naLista(x, [NINA.n]); semErros(x);
});
prova('AC23-abrir', 'abrir o app e mudar o dia da tela carregam a lista as mesmas vezes de antes', async () => {
  const x = await cena({ [AGORA]: deAgora() }, { hora: '10:00' }), v = []; grava(x, 'removidos/' + ONTEM + '/' + KN, removido({ nome: NINA.n, tutor: NINA.tutor })); await x.plantao('09:00'); await x.c.ate(as('09:05')); v.push(leu(x, 0, /^auaulandia\/removidos\/\d/));
  v.push((await mede(x, () => tocar(x.P, '›', '.datenav'))).cargas); assert.deepStrictEqual(v, [3, 1], 'ao abrir; ao mudar o dia'); semErros(x);
});
prova('AC23-rajada', 'cinco check-ins em 7,5 segundos: no máximo 3 cargas da lista, e os cinco aparecem', async () => {
  const x = await aberto({}); await x.c.ate(as('09:05')); const v = await mede(x, async () => { for (let i = 0; i < 5; i += 1) { const n = 'Novo' + i + ' Teste'; grava(x, 'estadias/' + idDe(as('09:05') + i, 'R' + i), est(Object.assign({ nome: n, refKey: (n + '__' + BIA.tutor).toLowerCase(), entrada: HOJE, saida: DOIS, medicacao: null }, nasceu(HOJE, '09:05')))); await x.c.anda(x.P, 1500, 500); } });
  assert.ok(v.cargas >= 1 && v.cargas <= 3, 'cargas: ' + v.cargas); assert.deepStrictEqual([v.estadias, v.planilha, (await noPlantao(x.P)).lista.length], [0, 0, 5]); semErros(x);
});

// ------------------------------------------------------------------ AC24: todo aparelho aberto
prova('AC24', 'na Gestão, o check-in feito em outro aparelho acerta a lista e entra no retrato da vigia; o alarme não toca ali', async () => {
  const x = await cena({}, { hora: '10:00' }); x.P = await x.c.aparelho('PLANTAO', as('09:00'), DONO); await menu(x.P, 'hospedagem'); await naLista(x, []); await x.c.ate(as('09:10')); grava(x, 'estadias/' + AGORA, deAgora({ medicacao: [Object.assign({}, est().medicacao[0], { horarios: ['10:00'] })] })); await umMinuto(x); const a = await noPlantao(x.P);
  assert.deepStrictEqual([a.lista, a.fila], [[BIA.n], [BIA.n + ' 10:00']]); assert.deepStrictEqual(Object.values((x.c.S.ler('auaulandia/med-vigia/' + HOJE) || {}).esperadas || {}).map((d) => d.hospNome + ' ' + d.horario), [BIA.n + ' 10:00'], 'o retrato da vigia'); await x.c.ate(as('10:01')); assert.strictEqual((await noPlantao(x.P)).toca, ''); semErros(x);
});

// ================================================================== rodar
(async () => {
  let ok = 0, falhou = 0, pulou = 0; const nomes = [];
  for (const p of fila.filter((x) => !FILTRO.length || FILTRO.some((f) => x.id === f || x.id.indexOf(f + '-') === 0))) {
    if (p.tela && !chromium) { pulou += 1; console.log('  - ' + p.id + ' PULADO (sem Playwright)'); continue; }
    const t0 = Date.now();
    try { await p.fn(); ok += 1; console.log('  ✓ ' + p.id + ' ' + p.nome + ' (' + (Date.now() - t0) + ' ms)'); }
    catch (e) { falhou += 1; nomes.push(p.id); console.log('  ✗ ' + p.id + ' ' + p.nome + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 14).join('\n      ')); }
    if (p.tela) await fecharCasas();
  }
  await fecharNavegador();
  console.log('\nhospede-nao-some218 (' + FUSO + '): ' + ok + ' passaram, ' + falhou + ' falharam' + (pulou ? (', ' + pulou + ' puladas') : '') + (nomes.length ? (' — ' + nomes.join(', ')) : ''));
  process.exit(falhou ? 1 : 0);
})();

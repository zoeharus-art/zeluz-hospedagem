'use strict';

// Story 6.135 — mexer em hospedagem antiga não cala o remédio de hoje.
// A agenda de remédio é uma por FILHOt. Corrigir, trocar de ficha ou excluir uma hospedagem que não é a de agora não pode parar, levar
// nem mudar o remédio de quem está na casa hoje; e não pode deixar tocando duas doses do mesmo remédio.
//
// Roda o index.html REAL no Chromium a 375 × 667, com a rede bloqueada e o banco de mentira. As ferramentas de tela (abrir, salvar,
// tocar nos cartazes) são as da 211; a casa, a da 209. Só dados inventados («Teste»).
//
//   TZ=America/Sao_Paulo node tests/corrigir-antiga214.test.js      (e com TZ=UTC: o aparelho também fica em UTC)
//   PROVAS=AC1,AC2 node tests/corrigir-antiga214.test.js            (só as provas cujo id começa assim)
//   APP214=/outro/index.html node tests/…                           (a mesma prova em outra cópia: o vermelho e os defeitos plantados)

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const APP = process.env.APP214 || path.join(__dirname, '..', 'auaulandia', 'index.html');
const html = fs.readFileSync(APP, 'utf8');
const fonteDe = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
const T94 = fonteDe('zelozinha-tela94.test.js'), iBanco = T94.indexOf('function criarBancoFalso(');
const BANCO_SRC = T94.slice(iBanco, T94.indexOf('\nconst BANCO_SRC', iBanco));
const T209 = fonteDe('remedio-da-estadia209.test.js'), iCasa = T209.indexOf('function montarCasa(S) {');
const MONTAR = T209.slice(iCasa, T209.indexOf('\n}\n', iCasa) + 2);
const FUSO = process.env.TZ === 'UTC' ? 'UTC' : 'America/Sao_Paulo';
const Z = FUSO === 'UTC' ? 'Z' : '-03:00';   // o relógio de parede do aparelho é o mesmo nos dois fusos
const FILTRO = String(process.env.PROVAS || '').split(',').map((s) => s.trim()).filter(Boolean);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (e2) { chromium = null; } }

const fila = [];
const prova = (id, nome, fn) => fila.push({ id, nome, fn });
const esperar = (n) => new Promise((r) => setTimeout(r, n));
const ms = (iso) => new Date(iso + Z).getTime();
const HOJE = '2026-12-20';
const K = (p) => (p.n + '__' + p.tutor).toLowerCase();

// ================================================================== a casa de teste (hoje = 20/12/2026)
const P = { bidu: { n: 'Bidu Teste', tutor: 'Tutor Teste', raca: 'SRD' }, tico: { n: 'Tico Teste', tutor: 'Outra Teste', raca: 'SRD' } };
const ANT = 'ci_' + ms('2026-11-16T10:00:00') + '_aa', NOVO = 'ci_' + ms('2026-12-20T10:00:00') + '_bb';
const NO = 'auaulandia/medicacao-agenda/' + K(P.bidu), NOT = 'auaulandia/medicacao-agenda/' + K(P.tico);
const MOTIVO = 'a tutora ligou e mudou';
const refeicoes = (r) => ({ fixas: { cafe: { on: true, hora: '08:00', racao: r, natural: '', extra: '' }, almoco: { on: false, hora: '', racao: '', natural: '', extra: '' }, jantar: { on: true, hora: '18:00', racao: r, natural: '', extra: '' } } });
const alim = (r) => ({ tipo: 'Ração', marca: 'Marca Teste', unidade: 'gramas', refs: refeicoes(r), refeicoes: '2', qtd: r, trazida: '', obs: '', dias: 4, minimo: 600, entrada: { cafe: false, almoco: false, jantar: true }, saida: { cafe: true, almoco: false, jantar: false } });
const med = (nome, h, o) => Object.assign({ nome, q: '1', u: 'comprimido', horarios: [h], tipo: 'medicamento', continuo: true, dataInicio: '2026-12-20' }, o || {});
const linha = (nome, h, id, o) => Object.assign(med(nome, h), { origem: 'tutor' }, id ? { agendaId: id } : {}, o || {});
const est = (o) => Object.assign({ nome: P.bidu.n, tutor: P.bidu.tutor, raca: P.bidu.raca, refKey: K(P.bidu), status: 'ativa', origem: 'checkin', tipo: 'hospedagem', assinatura: 'data:image/png;base64,x', assinado_por: 'Tutor Teste' }, o);
const A = (o) => est(Object.assign({ status: 'finalizada', entrada: '2026-11-16', saida: '2026-11-20', _ts: ms('2026-11-16T10:00:00'), criado_ts: ms('2026-11-16T10:00:00'), gate_conferido: true,
  ficha: { medEmUso: 'Sim', medObs: 'Dar com patê Teste', obsGeral: 'Recado de novembro', alim: alim('70') }, pertences: [{ uid: 'a1', k: 'outro', nome: 'Pote' }, { uid: 'a2', k: 'cama', nome: 'Cama', spec: 'azul' }],
  medicacao: [linha('Remédio Teste Antigo', '08:00', ANT, { continuo: false, dataInicio: '2026-11-16', dataFim: '2026-11-20' })] }, o || {}));
const N = (o) => est(Object.assign({ entrada: '2026-12-20', saida: '2026-12-23', _ts: ms('2026-12-20T10:00:00'), criado_ts: ms('2026-12-20T10:00:00'), gate_conferido: true,
  ficha: { medEmUso: 'Sim', medObs: '', obsGeral: 'Recado de hoje', alim: alim('50') }, pertences: [], medicacao: [linha('Remédio Teste Hoje', '20:00', NOVO)] }, o || {}));
const VENCIDA = { status: 'ativa', entrada: '2026-12-10', saida: '2026-12-15', criado_ts: ms('2026-12-10T10:00:00'), _ts: ms('2026-12-10T10:00:00') };
const RESERVA = { status: 'ativa', entrada: '2027-01-05', saida: '2027-01-09', criado_ts: ms('2026-12-20T11:00:00'), _ts: ms('2026-12-20T11:00:00') };
function casa(estadias, itens, mais) {
  const S = { agora: HOJE + 'T12:30:00', papel: 'consultora', peludinhos: Object.values(P), planilha: ['Bidu Teste / SRD / Tutor Teste'], banco: {}, estadias: estadias || { '-A1': A(), '-N1': N() } };
  S.banco[NO] = { nome: P.bidu.n, tutor: P.bidu.tutor, estadiaId: '-N1', _ts: 5, _quem: 'Recepção Teste', itens: itens || { [ANT]: med('Remédio Teste Antigo', '08:00', { continuo: false, dataInicio: '2026-11-16', dataFim: '2026-11-20' }), [NOVO]: med('Remédio Teste Hoje', '20:00') } };
  return Object.assign(S, mais || {});
}

// ================================================================== as ferramentas da 211 (o mesmo texto; só o relógio é da casa)
const T211 = fonteDe('checkin-filhot-certo211.test.js');
const FERR = T211.slice(T211.indexOf('let NAVEGADOR = null, ABERTAS = [];'), T211.indexOf('// ================================================================== AC1 —')).replace("new Date(DIA + 'T12:30:00-03:00')", "new Date(((S || {}).agora || (DIA + 'T12:30:00')) + Z)");
assert.ok(/\+ Z\)/.test(FERR) && /const semVolta/.test(FERR), 'as ferramentas da 211 mudaram de lugar');
const F = new Function('assert', 'esperar', 'APP', 'BANCO_SRC', 'MONTAR', 'FUSO', 'DIA', 'Z', 'casa', 'P', 'K',
  FERR + '\nreturn { abrir, vai, av, ler, estadia, cartaz, auditoria, abreFilhot, toca, preenche, salvar, ateOFim, tela, corrigir, acrescentar, estadiasDe, ligar: (n) => { NAVEGADOR = n; }, fecharAbas: async () => { for (const c of ABERTAS) await c.close(); ABERTAS = []; } };')(assert, esperar, APP, BANCO_SRC, MONTAR, FUSO, HOJE, Z, casa, P, K);
const { vai, av, ler, estadia, cartaz, auditoria, abreFilhot, toca, preenche, salvar, tela, corrigir, acrescentar, estadiasDe } = F;

// a tela do Check-in aberta, como está quando a recepção corrige (o que a prova chama de visível é o que se vê nela)
async function abrir(S) {
  const page = await F.abrir(S);
  await av(page, () => document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === 'v-checkin'))); return page;
}

// ================================================================== a fila do alarme, a foto do que não pode mudar e o Salvar até o fim
const filaDoAlarme = async (page) => {
  await av(page, () => { EST_TODAS = window.__banco.ler('auaulandia/estadias') || {}; if (typeof _cfIndexarEstadias === 'function') _cfIndexarEstadias(window.__banco.ler('auaulandia/estadias') || {}); MED_AGENDA_TODOS = null; carregarAgendaMedTodos(); });
  for (let i = 0; i < 40; i += 1) { await vai(page, 1); if (await av(page, () => Array.isArray(MED_AGENDA_TODOS) && window.__banco.pendentes() === 0)) break; }
  await vai(page, 1);
  return av(page, () => (MED_AGENDA_TODOS || []).map((x) => x.key + '|' + x.itemId + '|' + x.horario).sort());
};
const daVez = [K(P.bidu) + '|' + NOVO + '|20:00'];
const foto = async (page) => ({ agenda: JSON.stringify(await ler(page, NO)), n: JSON.stringify(await estadia(page, '-N1')) });
async function intacto(page, antes, filaCerta) {
  const d = await foto(page);
  assert.strictEqual(d.agenda, antes.agenda, 'a agenda do FILHOt mudou');
  assert.strictEqual(d.n, antes.n, 'a hospedagem de agora mudou');
  assert.deepStrictEqual(await filaDoAlarme(page), filaCerta || daVez, 'a fila do alarme');
}
// responde às perguntas de rotina (datas no passado, quem recebeu) e devolve todos os cartazes vistos
async function ateOFim(page, mais) {
  const v = await F.ateOFim(page, (mais || []).concat([['Por que você está mudando?', 'O tutor avisou'], ['A saída está no passado', 'Salvar assim mesmo'], ['É isso mesmo hoje', 'É isso mesmo'], ['Faltam os pertences', 'Salvar assim mesmo']]));
  if (!v.length) v.push('(nenhum cartaz) ' + JSON.stringify(await av(page, () => [(document.getElementById('ci-status') || {}).textContent, ciFaltandoBloqueios().map((x) => x.t), ciHosp && ciHosp.nome])));
  return v;
}
const fecha = (page) => av(page, () => { const b = document.getElementById('zAlertaoBox'); if (b) b.remove(); });
const visivel = (page, id) => av(page, (i) => { const e = document.getElementById(i); return !!(e && e.offsetParent !== null); }, id);
const recado = (page, t) => av(page, (x) => { document.getElementById('ciObsGeral').value = x.t; const m = document.getElementById('ciCorrigirMotivo'); if (m) m.value = x.m; const q = document.getElementById('ciCorrigirQuem'); if (q) q.value = 'Recepção Teste'; }, { t, m: MOTIVO });
// o que a recepção faz: responde o remédio se a tela perguntar, e só muda o recado
async function soORecado(page, resposta, texto) {
  await preenche(page, { med: (await visivel(page, 'ciMedEmUso')) ? resposta : null, pert: null });
  await recado(page, texto || 'Recado corrigido Teste');
  await salvar(page);
  return ateOFim(page);
}
// o Salvar que passa pela janela «já terminou» ou «já está hospedado»; em SUBSTITUIR, o motivo é escrito
async function ateAJanela(page) { await salvar(page); for (let i = 0; i < 4 && /A saída está no passado/.test(await cartaz(page)); i += 1) await toca(page, 'Salvar assim mesmo', 5); return cartaz(page); }
async function pelaJanela(page, botao) {
  assert.ok(/JÁ TERMINOU|JÁ ESTÁ HOSPEDADO/.test(await ateAJanela(page)), await cartaz(page)); await toca(page, botao);
  if (/SUBSTITUIR/.test(botao)) { await av(page, (m) => { document.getElementById('zCampoTexto').value = m; }, MOTIVO); await toca(page, 'Substituir'); }
  return ateOFim(page);
}
const cartaoMed = (page) => av(page, () => { const c = document.getElementById('ciCardMed'); return { texto: c.innerText.replace(/\s+/g, ' ').trim(), botoes: Array.from(c.querySelectorAll('button')).filter((b) => b.offsetParent !== null).map((b) => b.textContent.trim()) }; });
// Trocar a ficha e Excluir, pelo cartaz de «Corrigir esta hospedagem»
async function abreTroca(page, id) {
  await av(page, (x) => { EST_TODAS = window.__banco.ler('auaulandia/estadias'); hospAssinarPorSenha = () => ({ ok: true, nome: 'Gestão Teste', papel: 'gestao' }); hospCorrigirAbrir(x.id, { origem: 'hospedes' }); hospCorrEscolher('trocar'); hospTrocarAlvo(idxDe(x.p.n, x.p.tutor)); }, { id, p: P.tico });
  await vai(page, 5); assert.strictEqual(await av(page, () => HOSP_CORR && HOSP_CORR.passo), 'trocar-confirmar', await av(page, () => HOSP_CORR && HOSP_CORR.msg));
}
async function abreExcluir(page, id) {
  await av(page, (x) => { EST_TODAS = window.__banco.ler('auaulandia/estadias'); hospAssinarExclusaoPorSenha = () => ({ ok: true, nome: 'Gestão Teste', papel: 'gestao' }); hospCorrigirAbrir(x, { origem: 'hospedes' }); hospCorrEscolher('excluir'); }, id);
  await vai(page, 5); assert.deepStrictEqual(await av(page, () => [HOSP_CORR && HOSP_CORR.passo, HOSP_CORR && HOSP_CORR.provas && HOSP_CORR.provas.bloqueia]), ['excluir', false], await av(page, () => HOSP_CORR && HOSP_CORR.msg));
}
const textoCorr = (page) => av(page, () => { const d = document.createElement('div'); d.innerHTML = hospCorrHtml(HOSP_CORR); return d.textContent.replace(/\s+/g, ' ').trim(); });
async function grava(page, qual, pl) {
  await av(page, (x) => { window.__r = null; (x.q === 'trocar' ? hospTrocarGravar('foi lançada na ficha errada hoje', 'x') : hospExcluirGravar('foi lançada no FILHOt errado hoje', 'x', { planilha: x.pl || 'manter', orcamento: 'manter' })).then((r) => { window.__r = r; }, (e) => { window.__r = { ok: false, erro: 'REJEITOU ' + e }; }); }, { q: qual, pl });
  for (let i = 0; i < 30; i += 1) { await vai(page, 1); const r = await av(page, () => window.__r); if (r) return r; }
  return { ok: false, erro: 'demorou' };
}
const itensDe = async (page, no) => Object.keys(((await ler(page, no)) || {}).itens || {}).sort();
// outro aparelho gravou. O banco de mentira não separa os eventos do ouvinte (child_added, child_changed): o retrato vivo das estadias é posto aqui
const poe = async (page, p, v) => { await av(page, (x) => { window.__banco.ref(x.p).set(x.v); const m = Z_MAPAS['auaulandia/estadias']; if (m && /^auaulandia\/estadias\//.test(x.p)) m.mapa = window.__banco.ler('auaulandia/estadias'); }, { p, v }); await vai(page, 2); };

// ================================================================== AC1 — só o recado; o remédio de hoje intacto
for (const resp of ['Não', 'Sim']) {
  prova('AC1-' + (resp === 'Sim' ? 'sim' : 'nao'), 'corrigir só o recado da hospedagem terminada (se a tela perguntar «Está em uso?», a resposta é «' + resp + '»): o recado muda, o remédio de hoje fica igual e na fila', async () => {
    const page = await abrir(casa()); assert.deepStrictEqual(await filaDoAlarme(page), daVez, 'antes');
    const f = await foto(page), a0 = await estadia(page, '-A1');
    await corrigir(page, P.bidu, '-A1');
    const vistos = await soORecado(page, resp), a = await estadia(page, '-A1');
    assert.strictEqual(a.ficha.obsGeral, 'Recado corrigido Teste', JSON.stringify(vistos));
    await intacto(page, f);
    assert.ok(!vistos.some((c) => /toma mais|Remédio Teste/.test(c)), 'nenhuma pergunta de remédio: ' + JSON.stringify(vistos));
    assert.deepStrictEqual([a.medicacao, a.ficha.medEmUso, a.gate_conferido, a.status, a.entrada, a.saida], [a0.medicacao, 'Sim', true, 'finalizada', a0.entrada, a0.saida]);
  });
}

// ================================================================== AC10 a AC13, AC16, AC18 — Trocar a ficha e Excluir
prova('AC10', 'excluir a antiga sem prova: o remédio do check-in de hoje não para, o cartaz diz que ele continua tocando, e ele segue na fila; o que é só da antiga para', async () => {
  const page = await abrir(casa({ '-A1': A(VENCIDA), '-N1': N() }, { ['ci_' + ms('2026-12-10T10:00:00') + '_aa']: med('Remédio Teste Antigo', '08:00', { dataInicio: '2026-12-10' }), [NOVO]: med('Remédio Teste Hoje', '20:00') }));
  const n0 = await estadia(page, '-N1');
  await abreExcluir(page, '-A1'); const t = await textoCorr(page);
  const r = await grava(page, 'excluir'); assert.ok(r.ok, r.erro);
  const it = (await ler(page, NO)).itens;
  assert.deepStrictEqual(it[NOVO], med('Remédio Teste Hoje', '20:00'), 'o remédio de hoje ficou como estava');
  assert.ok(it['ci_' + ms('2026-12-10T10:00:00') + '_aa'].paradoEm, 'o da antiga parou');
  assert.deepStrictEqual([(await estadia(page, '-A1')).status, await estadia(page, '-N1')], ['cancelada', n0]);
  assert.deepStrictEqual(await filaDoAlarme(page), daVez);
  assert.ok(t.includes('Continua tocando, porque está na hospedagem de agora: Remédio Teste Hoje.'), t);
  assert.ok(/para \(nada é apagado\): Remédio Teste Antigo\./.test(t), t);
});
prova('AC10-dobro', 'a hospedagem lançada em dobro, com o mesmo remédio e outra dose em outro registro: excluída a errada, o registro dela para, o da certa toca, e só uma dose fica na fila', async () => {
  const E1 = 'ci_' + ms('2026-12-20T09:00:00') + '_er';
  const page = await abrir(casa({ '-A1': A({ status: 'ativa', entrada: '2026-12-20', saida: '2026-12-23', criado_ts: ms('2026-12-20T09:00:00'), _ts: ms('2026-12-20T09:00:00'), medicacao: [linha('Remédio Teste Hoje', '20:00', E1, { q: '2' })] }), '-N1': N() },
    { [E1]: med('Remédio Teste Hoje', '20:00', { q: '2' }), [NOVO]: med('Remédio Teste Hoje', '20:00') }));
  assert.strictEqual((await filaDoAlarme(page)).length, 2, 'antes, as duas tocam');
  await abreExcluir(page, '-A1'); const r = await grava(page, 'excluir'); assert.ok(r.ok, r.erro);
  const it = (await ler(page, NO)).itens;
  assert.deepStrictEqual([!!it[E1].paradoEm, it[NOVO]], [true, med('Remédio Teste Hoje', '20:00')]);
  assert.deepStrictEqual(await filaDoAlarme(page), daVez);
});
const ESTOQUE = { modo: 'contavel', inicial: 10, restante: 9, contados: { ['2026-12-20__' + NOVO + '_10-00']: true } };
const comEstoque = () => { const S = casa(null, { [ANT]: med('Remédio Teste Antigo', '08:00', { continuo: false, dataInicio: '2026-11-16', dataFim: '2026-11-20' }), [NOVO]: med('Remédio Teste Hoje', '20:00', { estoque: ESTOQUE }) });
  S.banco['auaulandia/medicacao-log/' + HOJE + '/' + K(P.bidu)] = { [NOVO + '_10-00']: { nome: 'Remédio Teste Hoje', itemId: NOVO, q: '1', u: 'comprimido', horario: '10:00', quem: 'Plantonista Teste', ts: ms('2026-12-20T10:05:00') } }; return S; };
async function conferTroca(page, log) {
  assert.deepStrictEqual([await itensDe(page, NO), await itensDe(page, NOT)], [[NOVO], [ANT]], 'o de hoje fica; o da antiga vai');
  assert.deepStrictEqual((await ler(page, NO)).itens[NOVO], med('Remédio Teste Hoje', '20:00', { estoque: ESTOQUE }));
  assert.deepStrictEqual([await ler(page, 'auaulandia/medicacao-log/' + HOJE + '/' + K(P.bidu)), await ler(page, 'auaulandia/medicacao-log/' + HOJE + '/' + K(P.tico))].map((x) => x || null), [log, null], 'as doses de hoje não mudam de ficha');
  assert.strictEqual((await estadia(page, '-A1')).refKey, K(P.tico));
  assert.deepStrictEqual(await filaDoAlarme(page), daVez);
}
prova('AC11', 'trocar a ficha da antiga: o remédio de hoje fica na ficha de origem, com as doses e o estoque; o que é só da antiga vai', async () => {
  const page = await abrir(comEstoque()); const log = await ler(page, 'auaulandia/medicacao-log/' + HOJE + '/' + K(P.bidu)), n0 = await estadia(page, '-N1');
  await abreTroca(page, '-A1'); const t = await textoCorr(page);
  const r = await grava(page, 'trocar'); assert.ok(r.ok, r.erro);
  await conferTroca(page, log); assert.deepStrictEqual(await estadia(page, '-N1'), n0);
  assert.ok(t.includes('Continua tocando, porque está na hospedagem de agora: Remédio Teste Hoje.') && !/Vai para a ficha certa[^]*"Remédio Teste Hoje"/.test(t), t);
});
prova('AC11-retomar', 'a troca que ficou pela metade, com o plano guardado de antes (que levava o remédio de hoje): o «retomar» também o deixa na ficha de origem', async () => {
  const S = comEstoque(), de = { refKey: K(P.bidu), nome: P.bidu.n, tutor: P.bidu.tutor, raca: 'SRD' }, para = { refKey: K(P.tico), nome: P.tico.n, tutor: P.tico.tutor, raca: 'SRD' };
  const itens = S.banco[NO].itens, dose = S.banco['auaulandia/medicacao-log/' + HOJE + '/' + K(P.bidu)][NOVO + '_10-00'];
  Object.assign(S.estadias['-A1'], { nome: P.tico.n, tutor: P.tico.tutor, refKey: K(P.tico), trocaFicha: { t1: { tk: 't1', de, para, ts: ms('2026-12-20T12:00:00'), quem: 'Gestão Teste', motivo: MOTIVO,
    plano: { mover: [{ id: ANT, item: itens[ANT] }, { id: NOVO, item: itens[NOVO] }], copiarLog: [{ dia: HOJE, doseId: NOVO + '_10-00', dose }] } } } });
  const page = await abrir(S); const log = await ler(page, 'auaulandia/medicacao-log/' + HOJE + '/' + K(P.bidu));
  await av(page, () => { window.__r = null; hospRetomarTroca('-A1', 't1').then((r) => { window.__r = r; }); }); for (let i = 0; i < 20 && !(await av(page, () => window.__r)); i += 1) await vai(page, 1);
  const r = await av(page, () => window.__r); assert.ok(r && r.ok, JSON.stringify(r));
  await conferTroca(page, log); assert.strictEqual((await estadia(page, '-A1')).trocaFicha.t1.completa, true);
});
const DOBRO = { status: 'ativa', entrada: '2026-12-19', saida: '2026-12-21', criado_ts: ms('2026-12-19T09:00:00'), _ts: ms('2026-12-19T09:00:00'), medicacao: [], ficha: { medEmUso: 'Não', alim: alim('70') } };
prova('AC12', 'excluir a lançada em dobro com «Tirar do Plantão»: saem só os dias que a outra não cobre, o cartaz diz quais ficam, e ele continua no Plantão e no alarme', async () => {
  const page = await abrir(casa({ '-A1': A(DOBRO), '-N1': N() }));
  await abreExcluir(page, '-A1'); const t = await textoCorr(page);
  const r = await grava(page, 'excluir', 'tirar'); assert.ok(r.ok, r.erro);
  const rem = (await ler(page, 'auaulandia/removidos')) || {};
  assert.deepStrictEqual(Object.keys(rem).sort(), ['2026-12-19'], 'os dias tirados');
  await av(page, () => { try { carregarHospedes(); } catch (e) { /* redesenho */ } }); await vai(page, 4);
  assert.ok(await av(page, () => hospedes.some((h) => /Bidu/.test(h.nome))), 'segue no Plantão');
  assert.deepStrictEqual(await filaDoAlarme(page), daVez);
  assert.ok(/20\/12/.test(t) && /21\/12/.test(t) && /fica/i.test(t), t);
});
const VET = 'vet_' + ms('2026-12-20T09:00:00') + '_cc';
const semCheckin = (o) => N(Object.assign({ origem: 'aba-hospedes', assinatura: null, assinado_por: null, gate_conferido: null, ficha: { alim: alim('50') }, medicacao: [] }, o || {}));
for (const resp of ['Não', 'Sim']) {
  prova('AC16-' + (resp === 'Sim' ? 'sim' : 'nao'), 'a antiga vencida sem baixa e a de agora SEM check-in, com um remédio lançado hoje pela veterinária: corrigir a antiga («' + resp + '») não o cala nem o leva', async () => {
    const page = await abrir(casa({ '-A1': A(Object.assign({}, VENCIDA, { medicacao: [linha('Remédio Teste Antigo', '08:00', ANT)] })), '-N1': semCheckin() }, { [VET]: med('Remédio Teste Hoje', '20:00') }));
    const f = await foto(page), q = [K(P.bidu) + '|' + VET + '|20:00']; assert.deepStrictEqual(await filaDoAlarme(page), q, 'antes');
    await corrigir(page, P.bidu, '-A1'); await soORecado(page, resp);
    assert.strictEqual((await estadia(page, '-A1')).ficha.obsGeral, 'Recado corrigido Teste'); await intacto(page, f, q);
  });
}
prova('AC16-ontem', 'a antiga vencida e a de agora com a saída ontem, sem baixa e ainda tocando: corrigir a antiga não cala o remédio dela', async () => {
  const page = await abrir(casa({ '-A1': A(VENCIDA), '-N1': N({ entrada: '2026-12-17', saida: '2026-12-19' }) })), f = await foto(page); assert.deepStrictEqual(await filaDoAlarme(page), daVez, 'antes');
  await corrigir(page, P.bidu, '-A1'); await soORecado(page, 'Não'); assert.strictEqual((await estadia(page, '-A1')).ficha.obsGeral, 'Recado corrigido Teste'); await intacto(page, f);
});
// o remédio que nasceu na antiga e foi confirmado no check-in de hoje, feito em outro aparelho com o cartaz já aberto
const VELHO = 'ci_' + ms('2026-12-10T10:00:00') + '_vv';
const casaAberta = () => casa({ '-A1': A(Object.assign({}, VENCIDA, { medicacao: [linha('Remédio Teste Hoje', '20:00', VELHO)] })) }, { [VELHO]: med('Remédio Teste Hoje', '20:00', { dataInicio: '2026-12-10' }) });
const chegaN = async (page) => { await poe(page, NO + '/itens/' + VELHO + '/confirmado_em_checkin', { ts: ms('2026-12-20T12:29:00'), quem: 'Recepção Teste' }); await poe(page, 'auaulandia/estadias/-N1', N({ _ts: ms('2026-12-20T12:31:00'), medicacao: [linha('Remédio Teste Hoje', '20:00', VELHO)] })); };
for (const qual of ['excluir', 'trocar']) {
  const abre = qual === 'excluir' ? abreExcluir : abreTroca;
  prova('AC18-' + qual, 'com o cartaz de «' + qual + '» aberto, outro aparelho faz o check-in de hoje: ao gravar, o remédio dele não para nem muda de ficha', async () => {
    const page = await abrir(casaAberta()); await abre(page, '-A1');
    assert.ok(!/Continua tocando/.test(await textoCorr(page)), 'antes do check-in, nada é protegido');
    await chegaN(page); const it = (await ler(page, NO)).itens[VELHO];
    const r = await grava(page, qual); assert.ok(r.ok, r.erro);
    assert.deepStrictEqual([(await ler(page, NO)).itens[VELHO], await ler(page, NOT + '/itens') || null], [it, null]);
    assert.deepStrictEqual(await filaDoAlarme(page), [K(P.bidu) + '|' + VELHO + '|20:00']);
  });
  prova('AC18-' + qual + '-falha', 'sem conseguir ler as hospedagens dele, nada é gravado e o cartaz diz', async () => {
    const page = await abrir(casa({ '-A1': A(Object.assign({}, VENCIDA)), '-N1': N() })); await abre(page, '-A1');
    const antes = JSON.stringify([await estadiasDe(page), await ler(page, 'auaulandia/medicacao-agenda')]);
    await av(page, () => { zMapaUma = () => Promise.resolve({}); });   // é o que ela entrega quando a leitura falha
    const r = await grava(page, qual); assert.strictEqual(r.ok, false);
    assert.ok(/hospedagens de Bidu Teste/.test(r.erro) && /Nada foi gravado/.test(r.erro), r.erro);
    assert.strictEqual(JSON.stringify([await estadiasDe(page), await ler(page, 'auaulandia/medicacao-agenda')]), antes);
    assert.ok((await textoCorr(page)).includes(r.erro));
  });
}

// ================================================================== AC2 a AC5 — o cartão só para ler e o que fica na hospedagem antiga
const T = {
  terminou: 'Esta hospedagem já terminou. O remédio dela fica como foi registrado, e o remédio de hoje não muda por aqui.',
  outra: 'Esta não é a hospedagem de agora de Bidu Teste. O remédio de hoje não muda por aqui.',
  ganhou: 'Enquanto esta tela estava aberta, Bidu Teste ganhou outra hospedagem. Nada foi salvo. Abra o ✎ Corrigir de novo.',
  acabou: 'Enquanto esta tela estava aberta, esta hospedagem de Bidu Teste terminou. Nada foi salvo. Abra o ✎ Corrigir de novo.',
  semBanco: 'Não consegui conferir se esta é a hospedagem de agora de Bidu Teste. Nada foi salvo. Toque em Salvar de novo.',
  janela: 'O que esta tela diz do remédio não foi gravado: esta não é a hospedagem de agora. Para mudar o que ele toma, use a ficha, aba Medicamentos.',
};
const BOTAO = 'Abrir a hospedagem de agora', FICHA = 'Para mudar o que ele toma, use a ficha, aba Medicamentos.', FIM = 'O remédio de hoje não mudou.';
async function soParaLer(page, texto, temOutra) {
  const c = await cartaoMed(page);
  assert.ok(c.texto.includes(texto) && c.texto.includes('Remédio Teste Antigo') && c.texto.includes('08:00') && !c.texto.includes('Remédio Teste Hoje'), c.texto);
  assert.deepStrictEqual([c.botoes, c.texto.includes(FICHA), await visivel(page, 'ciMedEmUso'), await visivel(page, 'ciGateChk'), await visivel(page, 'ciMedObs')], [temOutra ? [BOTAO] : [], !temOutra, false, false, true], c.texto);
}
const diz = (vistos, t) => assert.ok(vistos.some((c) => c.includes(t)), 'faltou «' + t + '»: ' + JSON.stringify(vistos));
const naoDiz = (vistos, re) => assert.ok(!vistos.some((c) => re.test(c)), 'apareceu ' + re + ': ' + JSON.stringify(vistos));
prova('AC2', 'o cartão do remédio da hospedagem terminada: o dela, só para ler, sem Sim, Não, Confirmado nem Mudou; o botão abre o ✎ Corrigir da hospedagem de agora, com o remédio dela para mexer', async () => {
  const page = await abrir(casa()); await corrigir(page, P.bidu, '-A1');
  await soParaLer(page, T.terminou, true);
  assert.ok((await tela(page)).quadro.replace(/\s+/g, ' ').includes('O que você mudar aqui substitui o que estava no check-in de Bidu Teste, menos o remédio.'), (await tela(page)).quadro);
  await av(page, () => Array.from(document.querySelectorAll('#ciMedFora button')).find((b) => b.offsetParent !== null).click()); await vai(page, 5);
  const c = await cartaoMed(page), t = await tela(page);
  assert.deepStrictEqual([t.modo[0], t.entrada, await visivel(page, 'ciMedEmUso'), await visivel(page, 'ciGateChk'), await visivel(page, 'ciMedFora')], ['-N1', '2026-12-20', true, true, false], c.texto);
  assert.ok(await av(page, () => Array.from(document.querySelectorAll('#ciMeds [data-c=m]')).some((i) => i.value === 'Remédio Teste Hoje')), 'o remédio de hoje está na tela');
  assert.ok(t.quadro.includes('inclusive a medicação'), t.quadro);
});
prova('AC2-atrasada', 'com a agenda chegando só depois de ligado o ✎ Corrigir, o cartão continua o da hospedagem antiga, e salvar não toca na agenda', async () => {
  const page = await abrir(casa()), f = await foto(page);
  await av(page, () => segurar('medicacao-agenda/')); await corrigir(page, P.bidu, '-A1');
  await soParaLer(page, T.terminou, true); assert.ok(await av(page, () => soltar()) > 0, 'a leitura estava presa'); await vai(page, 4);
  await soParaLer(page, T.terminou, true); await soORecado(page, 'Não');
  assert.strictEqual((await estadia(page, '-A1')).ficha.obsGeral, 'Recado corrigido Teste'); await intacto(page, f);
});
prova('AC2-vazio', 'a hospedagem antiga sem remédio, e sem outra de agora: diz que não há remédio e onde mudar', async () => {
  const page = await abrir(casa({ '-A1': A({ medicacao: [], ficha: { medEmUso: 'Não', alim: alim('70') } }) })); await corrigir(page, P.bidu, '-A1');
  const c = await cartaoMed(page);
  assert.ok(c.texto.includes('Nenhum remédio registrado nesta hospedagem.') && c.texto.includes(FICHA) && !c.botoes.length, c.texto);
});
prova('AC3', 'recado, datas, comida e pertences da antiga mudam; o remédio dela, o histórico, a ficha em PDF e o aviso final dizem a verdade', async () => {
  const page = await abrir(casa()), f = await foto(page), a0 = await estadia(page, '-A1');
  await av(page, () => { window.__meds = []; const p = ciFichaPdfBlob; ciFichaPdfBlob = (F) => { window.__meds.push((F.meds || []).map((m) => m.nome)); return p(F); }; });
  await corrigir(page, P.bidu, '-A1');
  await av(page, () => { document.getElementById('ciSaida').value = '2026-11-21'; ciRefSet('cafe', 'racao', '75'); ciCalcDias(); const c = document.getElementById('ciPertTexto'); c.value = 'Bola Teste'; c.dispatchEvent(new Event('input', { bubbles: true })); });
  const vistos = await soORecado(page, 'Não'), a = await estadia(page, '-A1');
  assert.deepStrictEqual([a.medicacao, a.ficha.medEmUso, a.gate_conferido], [a0.medicacao, 'Sim', true]);
  assert.deepStrictEqual([a.saida, a.ficha.alim.refs.fixas.cafe.racao, a.ficha.obsGeral, a.pertences.some((p) => /Bola Teste/.test(p.nome))], ['2026-11-21', '75', 'Recado corrigido Teste', true], JSON.stringify(vistos));
  const hist = a.correcoes[a.correcoes.length - 1]; assert.ok(hist.mudou.length && !hist.mudou.some((x) => /medica|remédio/i.test(x)), JSON.stringify(hist.mudou));
  assert.deepStrictEqual([await auditoria(page, 'ficha-medicamentos'), await auditoria(page, 'checkin-remedio-parou')], [[], []]);
  const pdfs = await av(page, () => window.__meds); assert.ok(pdfs.length && pdfs.every((m) => m.join() === 'Remédio Teste Antigo'), JSON.stringify(pdfs));
  diz(vistos, FIM); naoDiz(vistos, /alarme da medicação já foi refeito/); await intacto(page, f);
});
prova('AC3-nada', 'aberta e salva sem mudar nada, a tela diz que nada mudou: o remédio que não aparece não conta como mudança', async () => {
  const page = await abrir(casa()), a0 = await estadia(page, '-A1'); await corrigir(page, P.bidu, '-A1');
  assert.strictEqual(await av(page, () => ciTelaTemMudanca()), false);
  await preenche(page, { med: null, pert: null }); await salvar(page); assert.ok(/^NADA MUDOU/.test(await cartaz(page)), await cartaz(page)); assert.deepStrictEqual(await estadia(page, '-A1'), a0);
});
prova('AC4', 'a tela forçada, com «Não» tocado e a lista do que parou no pacote: a agenda fica intacta', async () => {
  const page = await abrir(casa()), f = await foto(page); await corrigir(page, P.bidu, '-A1');
  await av(page, () => { setSeg('ciMedEmUso', 'Não'); CI_MED_NAO_TOCADO = true; ciMedEmUsoChange(true); });
  await av(page, (x) => { const g = __ciGravar; __ciGravar = function (m, i, p) { window.__forcado = true; p.medEmUsoNao = true; p.medParou = [{ id: x, nome: 'Remédio Teste Hoje' }]; return g(m, i, p); }; }, NOVO);
  const v = await soORecado(page, 'Não'); assert.ok(await av(page, () => window.__forcado));
  assert.strictEqual((await estadia(page, '-A1')).ficha.obsGeral, 'Recado corrigido Teste', JSON.stringify(v)); await intacto(page, f);
});
const VERSOES = [{ quando: ms('2026-11-17T10:00:00'), quem: 'Recepção Teste', motivo: MOTIVO, mudou: ['Recado'], antes: { entrada: '2026-11-16', saida: '2026-11-20', ficha: { medEmUso: 'Não', obsGeral: 'Recado da versão', alim: alim('70') }, medicacao: [linha('Remédio Teste Hoje', '20:00', NOVO)], pertences: [{ uid: 'a1', k: 'outro', nome: 'Pote' }] } }];
prova('AC5-hospedes', 'pela aba Hóspedes, e no segundo Salvar da mesma tela: nada muda na agenda', async () => {
  const page = await abrir(casa()), f = await foto(page);
  await av(page, () => { EST_TODAS = window.__banco.ler('auaulandia/estadias'); hospCorrigirInformacao('-A1'); }); await vai(page, 6);
  await soParaLer(page, T.terminou, true); await soORecado(page, 'Não', 'Primeiro recado'); await fecha(page); await intacto(page, f);
  assert.strictEqual((await tela(page)).modo[0], null, 'o modo desligou'); await soParaLer(page, T.terminou, true);
  // o segundo Salvar, na mesma tela, vai pela janela
  await preenche(page, { med: null, pert: null }); await recado(page, 'Segundo recado'); const v = await pelaJanela(page, '✎ SUBSTITUIR');
  assert.strictEqual((await estadia(page, '-A1')).ficha.obsGeral, 'Segundo recado', JSON.stringify(v)); diz(v, FIM); await intacto(page, f);
  assert.deepStrictEqual((await estadia(page, '-A1')).medicacao, A().medicacao);
});
prova('AC5-versao', 'voltar a uma versão que tinha o remédio de hoje e «Não» em uso: volta o recado; o remédio não vem', async () => {
  const page = await abrir(casa({ '-A1': A({ correcoes: VERSOES }), '-N1': N() })), f = await foto(page), a0 = await estadia(page, '-A1');
  await abreFilhot(page, P.bidu); await av(page, () => { ciCorrigirPelaVersao('-A1', 0); }); await vai(page, 6);
  await soParaLer(page, T.terminou, true); await av(page, (m) => { document.getElementById('ciCorrigirMotivo').value = m; document.getElementById('ciCorrigirQuem').value = 'Recepção Teste'; }, MOTIVO);
  await preenche(page, { med: null, pert: null }); await salvar(page); const v = await ateOFim(page), a = await estadia(page, '-A1');
  assert.deepStrictEqual([a.ficha.obsGeral, a.ficha.medEmUso, a.medicacao], ['Recado da versão', 'Sim', a0.medicacao], JSON.stringify(v)); await intacto(page, f);
});
prova('AC5-tirar', '«Tirar este item» de um pertence tira só ele; o de um remédio não tira nada, e o Acrescentar não oferece tirar remédio', async () => {
  const page = await abrir(casa()), f = await foto(page), a0 = await estadia(page, '-A1');
  await abreFilhot(page, P.bidu); await av(page, () => { ciTirarItens('-A1', [{ tipo: 'pertence', chave: 'u:a2' }, { tipo: 'remedio', chave: 'n:Remédio Teste Hoje' }]); }); await vai(page, 6);
  await preenche(page, { med: null, pert: null }); await recado(page, 'Recado de novembro'); await salvar(page); const v = await ateOFim(page), a = await estadia(page, '-A1');
  assert.deepStrictEqual([a.pertences.map((p) => p.nome), a.medicacao], [['Pote'], a0.medicacao], JSON.stringify(v)); await intacto(page, f); await fecha(page);
  await acrescentar(page, P.bidu, '-A1'); const q = (await tela(page)).quadro; assert.ok(q.includes('Modo ACRESCENTAR ligado') && !/Remédio Teste|tirar um remédio/.test(q), q); await soParaLer(page, T.terminou, true);
  await preenche(page, { med: null, pert: 'Manta Teste' }); await salvar(page); const v2 = await ateOFim(page), b = await estadia(page, '-A1');
  assert.deepStrictEqual([b.pertences.map((p) => p.nome).join().includes('Manta Teste'), b.medicacao, b.gate_conferido], [true, a0.medicacao, true], JSON.stringify(v2)); diz(v2, FIM); await intacto(page, f);
});

// ================================================================== AC6, AC7, AC19 — a vencida, a sem saída e a reserva
for (const [nome, op] of [['vencida', VENCIDA], ['sem-saida', Object.assign({}, VENCIDA, { saida: '' })]]) {
  prova('AC6-' + nome, 'a antiga ainda ativa (' + nome + '), com a de agora mais nova: o remédio dela só para ler, e salvar não toca na agenda', async () => {
    const page = await abrir(casa({ '-A1': A(op), '-N1': N() })), f = await foto(page), a0 = await estadia(page, '-A1');
    await corrigir(page, P.bidu, '-A1'); await soParaLer(page, T.outra, true);
    if (!op.saida) await av(page, () => { document.getElementById('ciSaida').value = '2026-12-15'; ciCalcDias(); });
    const v = await soORecado(page, 'Não'), a = await estadia(page, '-A1');
    assert.deepStrictEqual([a.ficha.obsGeral, a.medicacao, a.ficha.medEmUso, a.gate_conferido], ['Recado corrigido Teste', a0.medicacao, 'Sim', true], JSON.stringify(v)); diz(v, FIM); await intacto(page, f);
  });
}
prova('AC7', 'a reserva futura: corrigida, a agenda fica intacta; e a janela «já está hospedado» oferece a de agora, mesmo com a reserva gravada por último', async () => {
  const S = casa({ '-A1': A(RESERVA), '-N1': N() }); const page = await abrir(S), f = await foto(page);
  await corrigir(page, P.bidu, '-A1'); await soParaLer(page, T.outra, true); const v = await soORecado(page, 'Não');
  assert.strictEqual((await estadia(page, '-A1')).ficha.obsGeral, 'Recado corrigido Teste', JSON.stringify(v)); await intacto(page, f);
  const achou = await av(page, (h) => __ciEstadiaAtivaNoBanco(h.k, h).then((x) => x && x.id), { k: K(P.bidu), refKey: K(P.bidu), nome: P.bidu.n, tutor: P.bidu.tutor }); assert.strictEqual(achou, '-N1');
});
prova('AC19', 'a reserva com outro remédio gravado: mudar o recado não pergunta «não toma mais?», não cria pendência, e o «VAI FALTAR» conta o remédio gravado nela', async () => {
  const page = await abrir(casa({ '-A1': A(RESERVA), '-N1': N() }, { [NOVO]: med('Remédio Teste Hoje', '20:00') })), f = await foto(page);
  await av(page, () => { window.__falta = []; checarFaltasDaEstadia = (id, e) => { window.__falta.push([id, (e.medicacao || []).map((m) => m.nome)]); }; });
  const antes = await av(page, () => JSON.stringify([window.__banco.ler('auaulandia/pendencias') || null, window.__banco.ler('auaulandia/avisos') || null, window.__banco.ler('auaulandia/avisos-racao') || null]));
  await corrigir(page, P.bidu, '-A1'); const v = await soORecado(page, 'Não'); await vai(page, 4);
  naoDiz(v, /tomava|não toma mais/); await intacto(page, f);
  assert.deepStrictEqual(await av(page, () => window.__falta), [['-A1', ['Remédio Teste Antigo']]]);
  assert.strictEqual(await av(page, () => JSON.stringify([window.__banco.ler('auaulandia/pendencias') || null, window.__banco.ler('auaulandia/avisos') || null, window.__banco.ler('auaulandia/avisos-racao') || null])), antes);
});

// ================================================================== AC8 — a hospedagem de agora: nada muda
const soN = (o) => ({ '-A1': A(), '-N1': N(o) });
const deAgora = [['agora', soN(), '-N1'],
  ['vencida-sozinha', { '-N1': N({ entrada: '2026-12-10', saida: '2026-12-15' }) }, '-N1'],
  ['mesma-entrada', { '-N1': N(), '-A1': N({ _ts: ms('2026-12-20T11:00:00'), criado_ts: ms('2026-12-20T11:00:00') }) }, '-N1']];
for (const [nome, estadias, id] of deAgora) {
  prova('AC8-' + nome, 'corrigir com «Não» marca que parou; com «Mudou» grava a dose nova: igual ao que era', async () => {
    let page = await abrir(casa(estadias)); await corrigir(page, P.bidu, id);
    assert.deepStrictEqual([await visivel(page, 'ciMedEmUso'), await visivel(page, 'ciMedFora')], [true, false]);
    let v = await soORecado(page, 'Não'); let it = (await ler(page, NO)).itens[NOVO];
    assert.ok(it.paradoEm, JSON.stringify([it, v])); assert.deepStrictEqual((await estadia(page, id)).medicacao || [], []); naoDiz(v, /O remédio de hoje não mudou/);
    page = await abrir(casa(estadias)); await corrigir(page, P.bidu, id);
    await preenche(page, { med: 'Sim', pert: null });
    await av(page, () => { const l = Array.from(document.querySelectorAll('#ciMeds .magitem')).find((x) => x.querySelector('[data-c=m]').value === 'Remédio Teste Hoje'); ciMedMudou(l.querySelector('[data-cf=mudou]')); const q = l.querySelector('[data-c=q]'); q.value = '2'; q.dispatchEvent(new Event('input', { bubbles: true })); q.dispatchEvent(new Event('change', { bubbles: true })); });
    await av(page, () => { window.__av = []; const z = zAlertao; zAlertao = function (t, l, o) { window.__av.push([t].concat(l || [], JSON.stringify(o || {})).join(' ')); return z.apply(this, arguments); }; });
    await recado(page, 'Dose nova Teste'); await salvar(page); v = (await ateOFim(page)).concat(await av(page, () => window.__av));
    const no = await ler(page, NO), vivos = Object.values(no.itens).filter((x) => x.nome === 'Remédio Teste Hoje' && !x.paradoEm && !x.dataFim);
    assert.deepStrictEqual([vivos.map((x) => x.q), (await estadia(page, id)).medicacao.map((m) => m.q)], [['2'], ['2']], JSON.stringify(v)); diz(v, 'O alarme da medicação já foi refeito.');
    assert.strictEqual((await filaDoAlarme(page)).length, 1, 'a dose de hoje toca uma vez');
  });
}

prova('AC8-tirada', 'na hospedagem de agora, a linha tirada da tela sai da agenda, e a outra continua: igual ao que era', async () => {
  const OUTRO = 'ci_' + ms('2026-12-20T10:00:00') + '_dd', dois = [linha('Remédio Teste Hoje', '20:00', NOVO), linha('Segundo Teste', '18:00', OUTRO)];
  const page = await abrir(casa({ '-A1': A(), '-N1': N({ medicacao: dois }) }, { [NOVO]: med('Remédio Teste Hoje', '20:00'), [OUTRO]: med('Segundo Teste', '18:00') })); await corrigir(page, P.bidu, '-N1');
  await av(page, () => { const l = Array.from(document.querySelectorAll('#ciMeds .magitem')).find((x) => x.querySelector('[data-c=m]').value === 'Segundo Teste'); l.parentNode.removeChild(l); });
  const v = await soORecado(page, 'Sim'); assert.deepStrictEqual((await estadia(page, '-N1')).medicacao.map((m) => m.nome), ['Remédio Teste Hoje'], JSON.stringify(v));
  assert.deepStrictEqual(await filaDoAlarme(page), daVez);
});

// ================================================================== AC9 — o que mudou no banco com a tela aberta
async function recusou(page, id, f, texto) {
  const v = await soORecado(page, 'Sim'), antes = f.e;
  assert.ok(v.some((c) => c.includes(texto)) || (await tela(page)).status.includes(texto), JSON.stringify(v));
  assert.deepStrictEqual(await estadia(page, id), antes, 'nada foi salvo'); assert.strictEqual(JSON.stringify(await ler(page, NO)), f.agenda);
}
prova('AC9-ganhou', 'a vencida aberta no ✎ Corrigir, e outro aparelho faz o check-in de hoje: nada é gravado, e a tela diz por quê', async () => {
  const page = await abrir(casa({ '-A1': A(Object.assign({}, VENCIDA, { medicacao: [linha('Remédio Teste Hoje', '20:00', NOVO)] })) }, { [NOVO]: med('Remédio Teste Hoje', '20:00') }));
  await corrigir(page, P.bidu, '-A1'); assert.ok(await visivel(page, 'ciMedEmUso'));
  await poe(page, 'auaulandia/estadias/-N1', N({ _ts: ms('2026-12-20T12:31:00') })); const f = Object.assign(await foto(page), { e: await estadia(page, '-A1') });
  await recusou(page, '-A1', f, T.ganhou);
});
prova('AC9-terminou', 'a de agora aberta, e o check-out feito em outro aparelho: nada é gravado', async () => {
  const page = await abrir(casa()); await corrigir(page, P.bidu, '-N1');
  await poe(page, 'auaulandia/estadias/-N1/status', 'finalizada'); const f = Object.assign(await foto(page), { e: await estadia(page, '-N1') });
  await recusou(page, '-N1', f, T.acabou);
});
prova('AC9-banco', 'o banco sem resposta na hora de conferir: nada é gravado, e o Salvar seguinte, com o banco de volta, grava', async () => {
  const page = await abrir(casa()); await corrigir(page, P.bidu, '-N1'); const f = Object.assign(await foto(page), { e: await estadia(page, '-N1') });
  await av(page, () => { window.__um = zMapaUma; zMapaUma = () => Promise.resolve({}); }); await recusou(page, '-N1', f, T.semBanco); await fecha(page);
  await av(page, () => { zMapaUma = window.__um; }); const v = await soORecado(page, 'Sim');
  assert.strictEqual((await estadia(page, '-N1')).ficha.obsGeral, 'Recado corrigido Teste', JSON.stringify(v));
});
prova('AC9-prazo', 'a leitura da hospedagem que nunca responde não prende a tela: depois do prazo, o mesmo aviso', async () => {
  const page = await abrir(casa()); await corrigir(page, P.bidu, '-N1'); const f = Object.assign(await foto(page), { e: await estadia(page, '-N1') });
  await preenche(page, { med: 'Sim', pert: null }); await recado(page, 'Recado corrigido Teste'); await av(page, () => segurar('estadias/-N1#once')); await salvar(page);
  let c = ''; for (let i = 0; i < 12 && !c.includes(T.semBanco); i += 1) { await vai(page, 5); c = await cartaz(page); if (c && !c.includes(T.semBanco)) await ateOFim(page).catch(() => {}); }
  assert.ok(c.includes(T.semBanco), c); assert.strictEqual((await tela(page)).preso, false); assert.deepStrictEqual(await estadia(page, '-N1'), f.e);
});
prova('AC9-virada', 'aberta às 23:58 como a de agora e salva depois da meia-noite, no dia em que a outra começa: nada é gravado', async () => {
  const S = casa({ '-A1': A({ status: 'ativa', entrada: '2026-12-18', saida: '2026-12-20', _ts: ms('2026-12-18T10:00:00'), criado_ts: ms('2026-12-18T10:00:00'), medicacao: [linha('Remédio Teste Hoje', '20:00', NOVO)] }), '-N1': N({ entrada: '2026-12-21' }) }, { [NOVO]: med('Remédio Teste Hoje', '20:00') }, { agora: HOJE + 'T23:58:00' });
  const page = await abrir(S); await corrigir(page, P.bidu, '-A1'); assert.ok(await visivel(page, 'ciMedEmUso'), 'às 23:58 é a de agora');
  await page.clock.fastForward(180000); const f = Object.assign(await foto(page), { e: await estadia(page, '-A1') }); await recusou(page, '-A1', f, T.ganhou);
});

// ================================================================== AC13, AC14, AC15
prova('AC13-excluir', 'sem outra hospedagem de agora, «Excluir» para o remédio dela e tira todos os dias do Plantão', async () => {
  const page = await abrir(casa({ '-A1': A(Object.assign({}, DOBRO, { medicacao: [linha('Remédio Teste Hoje', '20:00', VELHO)] })) }, { [VELHO]: med('Remédio Teste Hoje', '20:00', { dataInicio: '2026-12-19' }) }));
  await av(page, (x) => window.__banco.ref('auaulandia/estadias/-A1/criado_ts').set(x), ms('2026-12-10T10:00:00')); await vai(page, 1);
  await abreExcluir(page, '-A1'); const t = await textoCorr(page); assert.ok(!/Continua tocando|nesses dias ele fica/.test(t), t);
  const r = await grava(page, 'excluir', 'tirar'); assert.ok(r.ok, r.erro);
  assert.ok((await ler(page, NO)).itens[VELHO].paradoEm); assert.deepStrictEqual(Object.keys(await ler(page, 'auaulandia/removidos')).sort(), ['2026-12-19', '2026-12-20', '2026-12-21']); assert.deepStrictEqual(await filaDoAlarme(page), []);
});
prova('AC13-trocar', 'sem outra hospedagem de agora, «Trocar a ficha» leva o remédio dela', async () => {
  const page = await abrir(casaAberta()); await abreTroca(page, '-A1'); assert.ok(!/Continua tocando/.test(await textoCorr(page)));
  const r = await grava(page, 'trocar'); assert.ok(r.ok, r.erro); assert.deepStrictEqual([await itensDe(page, NO), await itensDe(page, NOT)], [[], [VELHO]]);
});
prova('AC14', 'a antiga corrigida sem tocar na comida: a comida da hospedagem de agora e o plano da ficha ficam iguais', async () => {
  const page = await abrir(casa()); await av(page, (x) => { naFicha(PELUDINHOS[idxDe(x.p.n, x.p.tutor)], { alim_plano: x.a }); }, { p: P.bidu, a: { tipo: 'Ração', unidade: 'gramas', marca: 'Marca Teste', refs: refeicoes('50') } }); await vai(page, 2);
  const le = async () => JSON.stringify([(await estadia(page, '-N1')).ficha.alim, await ler(page, 'daycare/cadastro/' + K(P.bidu) + '/alim_plano')]), antes = await le(); assert.ok(/"50"/.test(antes));
  await corrigir(page, P.bidu, '-A1'); await soORecado(page, 'Não'); assert.strictEqual((await estadia(page, '-A1')).ficha.obsGeral, 'Recado corrigido Teste'); assert.strictEqual(await le(), antes);
});
prova('AC15', 'a 375 px, com um nome de remédio comprido: sem rolagem lateral, e o botão com 44 px', async () => {
  const page = await abrir(casa({ '-A1': A({ medicacao: [linha('RemédioTesteComNomeMuitoCompridoSemEspaçoNenhumParaQuebrarALinha', '08:00', ANT)] }), '-N1': N() })); await corrigir(page, P.bidu, '-A1');
  const m = await av(page, () => { const c = document.getElementById('ciMedFora'), b = c.querySelector('button'), r = b.getBoundingClientRect(); return [document.documentElement.scrollWidth <= 375, c.scrollWidth <= c.clientWidth, r.height >= 44, r.right <= 375]; });
  assert.deepStrictEqual(m, [true, true, true, true]);
  if (process.env.FOTO214) await (await page.$('#ciCardMed')).screenshot({ path: process.env.FOTO214 });
  assert.deepStrictEqual(page.erros.filter((e) => !/prevSecVirar/.test(e)), []);   // o prevSecVirar é da carga da página, igual na BASE
});

// ================================================================== AC17 — pela janela, a hospedagem que terminou em outro aparelho
for (const [caminho, botao] of [['substituir', '✎ SUBSTITUIR'], ['acrescentar', '✅ ACRESCENTAR']]) for (const resp of ['Sim', 'Não']) {
  prova('AC17-' + caminho + '-' + (resp === 'Sim' ? 'remedio' : 'nao'), 'a tela de um check-in já salvo e terminado em outro aparelho, com «' + resp + '» no remédio: o resto é salvo, o remédio não, e o aviso final conta', async () => {
    const page = await abrir(casa({ '-N1': N() })); await corrigir(page, P.bidu, '-N1'); await soORecado(page, 'Sim', 'Primeiro recado'); await fecha(page);
    await poe(page, 'auaulandia/estadias/-N1/status', 'finalizada'); const n0 = await estadia(page, '-N1'), ag = JSON.stringify(await ler(page, NO));
    await preenche(page, { med: resp, pert: 'Bola Teste' }); await recado(page, 'Segundo recado');
    const v = await pelaJanela(page, botao), n = await estadia(page, '-N1');
    assert.ok(n.pertences.some((p) => /Bola Teste/.test(p.nome)), JSON.stringify(v)); if (caminho === 'substituir') assert.strictEqual(n.ficha.obsGeral, 'Segundo recado');
    assert.deepStrictEqual([n.medicacao, n.ficha.medEmUso, n.gate_conferido, n.status], [n0.medicacao, n0.ficha.medEmUso, n0.gate_conferido, 'finalizada']); assert.strictEqual(JSON.stringify(await ler(page, NO)), ag);
    diz(v, T.janela); naoDiz(v, /PARA DIZER QUE PAROU/); assert.strictEqual(Object.keys(await estadiasDe(page)).length, 1);
  });
}
prova('AC17-segundo', 'da tela de uma reserva, «Criar mesmo assim um 2º check-in» não nasce sem a resposta do remédio: a pergunta volta, e nada é gravado', async () => {
  const page = await abrir(casa({ '-A1': A(RESERVA), '-N1': N() })); await corrigir(page, P.bidu, '-A1'); await soORecado(page, 'Não', 'Primeiro recado'); await fecha(page);
  const f = await foto(page), todas = JSON.stringify(await estadiasDe(page)); await preenche(page, { med: null, pert: null }); await recado(page, 'Segundo recado');
  assert.ok(/JÁ ESTÁ HOSPEDADO/.test(await ateAJanela(page)) && /menos o remédio/.test(await cartaz(page)), await cartaz(page));
  await toca(page, 'Criar mesmo assim um 2º check-in', 5);
  assert.strictEqual(JSON.stringify(await estadiasDe(page)), todas, 'nada nasceu'); assert.deepStrictEqual([await visivel(page, 'ciMedEmUso'), await av(page, () => segVal('ciMedEmUso') || '')], [true, ''], 'a pergunta voltou, sem resposta'); await intacto(page, f);
});

// ================================================================== a régua, pura, e a virada do dia
prova('REGUA', 'a hospedagem de agora: a tabela dos casos, com a virada do dia', async () => {
  const page = await abrir(casa()); const H = { refKey: K(P.bidu), nome: P.bidu.n, tutor: P.bidu.tutor };
  const r = (id, todas, hoje) => av(page, (x) => ciNaoEhDeAgora(x.id, x.t[x.id], x.t, x.h, x.hoje), { id, t: todas, h: H, hoje: hoje || HOJE });
  const a = (e, s, o) => N(Object.assign({ entrada: e, saida: s }, o || {})), sem = (e, s) => semCheckin({ entrada: e, saida: s });
  const casos = [
    ['terminada', { A: A(), N: N() }, 'A', 'terminou'], ['cancelada', { A: a('2026-12-20', '2026-12-23', { status: 'cancelada' }), N: N() }, 'A', 'terminou'], ['sem status é ativa', { A: a('2026-12-20', '2026-12-23', { status: null }) }, 'A', ''],
    ['vencida com outra', { A: a('2026-12-10', '2026-12-15'), N: N() }, 'A', 'outra'], ['a outra', { A: a('2026-12-10', '2026-12-15'), N: N() }, 'N', ''], ['vencida com outra sem check-in', { A: a('2026-12-10', '2026-12-15'), N: sem('2026-12-20', '2026-12-23') }, 'A', 'outra'],
    ['vencida sozinha', { A: a('2026-12-10', '2026-12-15') }, 'A', ''], ['vencida e reserva', { A: a('2026-12-10', '2026-12-15'), N: a('2027-01-05', '2027-01-09') }, 'A', ''],
    ['reserva com a de agora', { A: a('2027-01-05', '2027-01-09'), N: N() }, 'A', 'outra'], ['reserva sozinha', { A: a('2027-01-05', '2027-01-09') }, 'A', ''],
    ['as duas valem: a mais velha', { A: a('2026-12-19', '2026-12-22'), N: N() }, 'A', 'outra'], ['as duas valem: a mais nova', { A: a('2026-12-19', '2026-12-22'), N: N() }, 'N', ''], ['as duas valem: a mais nova sem check-in', { A: a('2026-12-19', '2026-12-22'), N: sem('2026-12-20', '2026-12-23') }, 'A', ''],
    ['mesma entrada', { A: a('2026-12-20', '2026-12-22'), N: N() }, 'A', ''], ['sem saída, com a de agora mais nova', { A: a('2026-12-10', ''), N: N() }, 'A', 'outra'],
    ['saída ontem ainda toca', { A: a('2026-12-10', '2026-12-15'), N: a('2026-12-17', '2026-12-19') }, 'A', 'outra'], ['a de saída ontem', { A: a('2026-12-10', '2026-12-15'), N: a('2026-12-17', '2026-12-19') }, 'N', ''],
    ['de outro FILHOt', { A: a('2026-12-10', '2026-12-15'), N: N({ nome: P.tico.n, tutor: P.tico.tutor, refKey: K(P.tico) }) }, 'A', ''],
    ['véspera da entrada da outra', { A: a('2026-12-18', '2026-12-20'), N: a('2026-12-21', '2026-12-23') }, 'A', '', '2026-12-20'], ['o dia em que a outra entra', { A: a('2026-12-18', '2026-12-20'), N: a('2026-12-21', '2026-12-23') }, 'A', 'outra', '2026-12-21'],
  ];
  for (const [nome, t, id, certo, hoje] of casos) assert.strictEqual(await r(id, t, hoje), certo, nome);
});

// ================================================================== V2 — a correção que não perguntou do remédio não vale como check-in (QA6135V1-01)
// A reserva lançada pela aba Hóspedes não passou pelo check-in: a ficha dela é cópia da última vez, com o «Sim» ou o «Não» de lá, que ninguém deu.
const CONTINUO = { [ANT]: med('Remédio Teste Antigo', '08:00', { dataInicio: '2026-11-16' }), [NOVO]: med('Remédio Teste Hoje', '20:00', { continuo: false, dataFim: '2026-12-23' }) };
const reservaNua = (r, o) => { const e = A(Object.assign({}, RESERVA, { origem: 'aba-hospedes', medicacao: [], ficha: { medEmUso: r, obsGeral: 'Cópia da vez passada', alim: alim('70') } }, o || {})); ['assinatura', 'assinado_por', 'gate_conferido'].forEach((k) => delete e[k]); return e; };
const passou = (page, id) => av(page, (x) => medEstadiaPassouCheckin(window.__banco.ler('auaulandia/estadias/' + x)), id);
// o dia da chegada, com o banco como ficou: a outra terminou; o que o alarme diz da reserva, e a fila dele
async function chegada(page, itens) {
  const e = await estadiasDe(page); if (e['-N1']) Object.assign(e['-N1'], { status: 'finalizada', checkout: { ts: ms('2026-12-23T12:00:00') } });
  const p2 = await abrir(casa(e, itens || CONTINUO, { agora: '2027-01-05T07:30:00' }));
  const c = await av(p2, (x) => { const r = medEstadiaDoFilhot({ nome: x.p.n, tutor: x.p.tutor }, x.k, window.__banco.ler('auaulandia/estadias'), true, '2027-01-05'); return r.modo + ':' + (r.motivo || ''); }, { p: P.bidu, k: K(P.bidu) });
  assert.deepStrictEqual([c, await filaDoAlarme(p2)], ['aguardando:sem-checkin', []], 'o alarme no dia da chegada'); return p2;
}
const FALTA_MED = 'ele está em uso de alguma medicação';
const quemFalta = (page) => av(page, () => ciFaltandoBloqueios().map((x) => x.t).join(' | '));
const abreModo = { corrigir, acrescentar };

for (const copia of ['Não', 'Sim']) for (const chega of ['corrigir', 'acrescentar']) {
  prova('V2-chegada-' + (copia === 'Sim' ? 'sim' : 'nao') + '-' + chega, 'reserva sem check-in com «' + copia + '» copiado, corrigido só o recado antes: na chegada o alarme continua aguardando, «' + chega + '» pergunta do remédio sem resposta pronta e só salva com ela', async () => {
    const page = await abrir(casa({ '-A1': reservaNua(copia), '-N1': N() }, CONTINUO)), ag = JSON.stringify(await ler(page, NO));
    await corrigir(page, P.bidu, '-A1'); const v = await soORecado(page, copia), a = await estadia(page, '-A1');
    assert.deepStrictEqual([a.ficha.obsGeral, a.ficha.medEmUso, await passou(page, '-A1')], ['Recado corrigido Teste', copia, false], JSON.stringify(v)); assert.strictEqual(JSON.stringify(await ler(page, NO)), ag);
    const p2 = await chegada(page); await abreModo[chega](p2, P.bidu, '-A1');
    assert.deepStrictEqual([await visivel(p2, 'ciMedEmUso'), await av(p2, () => segVal('ciMedEmUso') || '')], [true, ''], 'a pergunta volta, sem resposta');
    await preenche(p2, { med: null, pert: 'Mochila Teste' }); await recado(p2, 'Recado da chegada Teste'); assert.ok((await quemFalta(p2)).includes(FALTA_MED), await quemFalta(p2));
    const antes = JSON.stringify(await estadia(p2, '-A1')), t = await (async () => { await salvar(p2); return ateOFim(p2); })();
    assert.ok(!t.some((c) => /^✅/.test(c)), 'salvou sem a resposta: ' + JSON.stringify(t)); assert.strictEqual(JSON.stringify(await estadia(p2, '-A1')), antes); await fecha(p2);
    // a resposta do tutor vale: o «Não» só entra pelo Corrigir (o Acrescentar nunca tira remédio, como sempre); com «Sim» e «Confirmado», o remédio toca
    const r = chega === 'corrigir' ? 'Não' : 'Sim'; await preenche(p2, { med: r, pert: null }); await salvar(p2); const w = await ateOFim(p2, [['tomava Remédio Teste Hoje — não toma mais?', 'Não toma mais']]), d = await estadia(p2, '-A1');
    assert.deepStrictEqual([await passou(p2, '-A1'), d.ficha.medEmUso, d.ficha.obsGeral], [true, r, 'Recado da chegada Teste'], JSON.stringify(w));
    assert.deepStrictEqual(await filaDoAlarme(p2), r === 'Sim' ? [K(P.bidu) + '|' + ANT + '|08:00'] : []);
  });
}
// as outras portas da mesma tela: o Acrescentar, e o segundo Salvar, que passa pela janela «já está hospedado»
for (const porta of ['acrescentar', 'janela-acrescentar', 'janela-substituir']) prova('V2-porta-' + porta, 'reserva sem check-in, mexida antes da chegada por «' + porta + '»: o que mudou é salvo, e ela continua sem check-in', async () => {
  const page = await abrir(casa({ '-A1': reservaNua('Não'), '-N1': N() }, CONTINUO)), ag = JSON.stringify(await ler(page, NO));
  if (porta === 'acrescentar') { await acrescentar(page, P.bidu, '-A1'); await preenche(page, { med: null, pert: 'Manta Teste', obs: 'Recado da porta Teste' }); await salvar(page); const v = await ateOFim(page); assert.ok(v.some((c) => /^✅/.test(c)), JSON.stringify(v)); }
  else {
    await corrigir(page, P.bidu, '-A1'); await soORecado(page, 'Não'); await fecha(page); await preenche(page, { med: null, pert: 'Manta Teste', obs: 'Recado da porta Teste' });
    const v = await pelaJanela(page, porta === 'janela-substituir' ? '✎ SUBSTITUIR' : '✅ ACRESCENTAR'); assert.ok(v.some((c) => /^✅/.test(c)), JSON.stringify(v));
  }
  const a = await estadia(page, '-A1'); assert.ok(a.pertences.some((p) => /Manta Teste/.test(p.nome)), JSON.stringify(a.pertences));
  assert.deepStrictEqual([await passou(page, '-A1'), a.ficha.medEmUso, JSON.stringify(await ler(page, NO)) === ag], [false, 'Não', true]);
  assert.strictEqual(a.ficha.obsGeral, 'Recado da porta Teste'); assert.ok(JSON.stringify(a.correcoesSemCheckin).includes('Recado da porta Teste'), 'o recado de antes e o de depois ficam no histórico');
  if (porta === 'janela-substituir') { const h = a.correcoesSemCheckin, u = h[h.length - 1]; assert.deepStrictEqual([u.assinou.entregaSemTutor, !!u.antes.pertences], [true, true], 'quem entregou fica no histórico'); }
  await chegada(page);
});
prova('V2-colada', 'reserva sem check-in que começa no dia em que a de agora sai, corrigida antes: nesse dia, a de agora continua a de agora, e o «Não» nela vale', async () => {
  const page = await abrir(casa({ '-A1': reservaNua('Não', { entrada: '2026-12-23', saida: '2026-12-27' }), '-N1': N() })); await corrigir(page, P.bidu, '-A1'); await soORecado(page, 'Não');
  const e = await estadiasDe(page); assert.strictEqual(e['-A1'].ficha.obsGeral, 'Recado corrigido Teste');
  const p2 = await abrir(casa(e, null, { agora: '2026-12-23T09:00:00' })); await corrigir(p2, P.bidu, '-N1');
  assert.deepStrictEqual([await visivel(p2, 'ciMedEmUso'), await visivel(p2, 'ciMedFora')], [true, false]); const v = await soORecado(p2, 'Não'); assert.ok((await ler(p2, NO)).itens[NOVO].paradoEm, JSON.stringify(v));
});
prova('V2-historico', 'o que mudou antes da chegada fica no histórico, junto com o de depois, do mais novo para o mais velho, e dá para voltar a ele', async () => {
  const page = await abrir(casa({ '-A1': reservaNua('Não'), '-N1': N() }, CONTINUO)); await corrigir(page, P.bidu, '-A1'); await soORecado(page, 'Não');
  const p2 = await chegada(page); await corrigir(p2, P.bidu, '-A1'); await preenche(p2, { med: 'Não', pert: null }); await recado(p2, 'Recado da chegada Teste'); await salvar(p2); await ateOFim(p2); await fecha(p2);
  const t = await av(p2, () => { const d = document.createElement('div'); d.innerHTML = ciCorrecoesHTML(window.__banco.ler('auaulandia/estadias/-A1'), 'checkin', '-A1'); return d.textContent; });
  assert.ok(t.includes('Correções deste check-in (2)') && t.indexOf('"Recado corrigido Teste" → "Recado da chegada Teste"') > 0 && t.indexOf('"Recado corrigido Teste" → "Recado da chegada Teste"') < t.indexOf('"Cópia da vez passada" → "Recado corrigido Teste"'), t);
  await av(p2, () => { ciCorrigirPelaVersao('-A1', 0); }); await vai(p2, 5); assert.strictEqual(await av(p2, () => val('ciObsGeral')), 'Cópia da vez passada');
});
prova('V2-comida', 'a comida corrigida na reserva sem check-in continua valendo como comida dita hoje; o recado sozinho, não', async () => {
  for (const muda of [false, true]) {
    const page = await abrir(casa({ '-A1': reservaNua('Não'), '-N1': N() })); await corrigir(page, P.bidu, '-A1');
    if (muda) await preenche(page, { med: null, pert: null, comida: '90', conf: 'mudou' });
    await soORecado(page, 'Não'); const a = await estadia(page, '-A1');
    assert.deepStrictEqual([a.ficha.alim.refs.fixas.cafe.racao, await av(page, (e) => ciComidaData(e) > 0, a), await passou(page, '-A1')], [muda ? '90' : '70', muda, false]);
  }
});
prova('V2-recusa', 'recusado o 2º check-in sem a resposta do remédio: a linha de aviso não fica em «Salvando»', async () => {
  const page = await abrir(casa({ '-A1': A(RESERVA), '-N1': N() })); await corrigir(page, P.bidu, '-A1'); await soORecado(page, 'Não'); await fecha(page);
  await preenche(page, { med: null, pert: 'Manta Teste' }); await ateAJanela(page); await toca(page, 'Criar mesmo assim', 8); const t = await tela(page);
  assert.ok(!/Salvando/.test(t.status), t.status); assert.strictEqual(t.preso, false); assert.strictEqual(Object.keys(await estadiasDe(page)).length, 2);
});
prova('V2-seguinte', 'da hospedagem antiga de um para o check-in de outro: a marca não passa, e o remédio do outro é perguntado', async () => {
  const page = await abrir(casa()); await corrigir(page, P.bidu, '-A1'); assert.ok(await visivel(page, 'ciMedFora')); await abreFilhot(page, P.tico);
  assert.deepStrictEqual([await visivel(page, 'ciMedFora'), await visivel(page, 'ciMedEmUso')], [false, true]);
});
prova('V2-corrente', 'o remédio de agora com a troca de horário por datas: excluir ou trocar a antiga não mexe em nenhum elo', async () => {
  const V = 'ci_' + ms('2026-12-10T10:00:00') + '_xx', T = 'mcr_t_' + V + '_20261220';
  for (const q of ['excluir', 'trocar']) {
    const page = await abrir(casa({ '-A1': A(Object.assign({}, VENCIDA, { medicacao: [linha('Remédio Teste Hoje', '20:00', V)] })), '-N1': N({ medicacao: [linha('Remédio Teste Hoje', '21:00', T)] }) },
      { [V]: med('Remédio Teste Hoje', '20:00', { dataInicio: '2026-12-10', continuo: false, dataFim: '2026-12-19', trocadoPor: T }), [T]: med('Remédio Teste Hoje', '21:00', { continuacaoDe: V }) })), a = JSON.stringify((await ler(page, NO)).itens);
    await (q === 'excluir' ? abreExcluir : abreTroca)(page, '-A1'); const r = await grava(page, q); assert.ok(r.ok, r.erro);
    assert.strictEqual(JSON.stringify((await ler(page, NO)).itens), a, q); assert.deepStrictEqual(await filaDoAlarme(page), [K(P.bidu) + '|' + T + '|21:00']);
  }
});

// ================================================================== V3 — as datas que vão ser gravadas também contam (QA6135V2-01)
// A hospedagem do remédio saiu ontem, sem baixa, e ainda toca. Mudar as datas de OUTRA, de modo que ela passe a valer hoje, faz o alarme
// passar a olhar para ela: sem a resposta do remédio, nada é gravado, e a pergunta aparece.
const SAIU = (o) => N(Object.assign({ entrada: '2026-12-15', saida: '2026-12-19', criado_ts: ms('2026-12-15T10:00:00'), _ts: ms('2026-12-15T10:00:00') }, o || {}));
const FEITA = (o) => A(Object.assign({}, RESERVA, { ficha: { medEmUso: 'Não', obsGeral: 'x', alim: alim('70') }, medicacao: [] }, o || {}));
const AMANHA = { entrada: '2026-12-21', saida: '2026-12-25' };
const DATAS = { 'reserva-nua': [() => reservaNua('Não', AMANHA), { e: '2026-12-20' }], 'reserva-feita': [() => FEITA(AMANHA), { e: '2026-12-20' }], 'vencida-esticada': [() => A(VENCIDA), { s: '2026-12-24' }] };
const poeDatas = (page, d) => av(page, (x) => { if (x.e) document.getElementById('ciEntrada').value = x.e; if (x.s !== undefined) document.getElementById('ciSaida').value = x.s; ciCalcDias(); }, d);
const PASSA = 'Nada foi salvo: falta responder sobre o remédio. Com estas datas, é esta hospedagem que vai valer para Bidu Teste. Primeiro, responda nesta tela: «Está em uso de alguma medicação?». Depois, toque em Salvar de novo.';
const CALARIA = 'Nada foi salvo: com estas datas, um remédio de Bidu Teste pode parar de tocar. Primeiro, confira as datas. Se estão certas, veja a hospedagem de agora: se ele vai embora ou já foi, faça o check-out; se vai ficar, mude a data de saída. Depois, salve esta de novo.';
const hojeNaFila = async (page) => (await filaDoAlarme(page)).filter((x) => /_bb\|/.test(x));
const tudoIgual = async (page) => JSON.stringify([await estadiasDe(page), await ler(page, NO)]);
// salva só com as datas mudadas; a tela tem de recusar, perguntar do remédio e não gravar nada
async function perguntou(page, d) {
  const antes = await tudoIgual(page); await poeDatas(page, d); const v = await soORecado(page, 'Sim');
  assert.strictEqual(await tudoIgual(page), antes, 'nada foi gravado: ' + JSON.stringify(v)); diz(v, PASSA); assert.deepStrictEqual(await hojeNaFila(page), daVez); await fecha(page);
  assert.deepStrictEqual([await visivel(page, 'ciMedEmUso'), await visivel(page, 'ciMedFora'), await av(page, () => segVal('ciMedEmUso') || '')], [true, false, ''], 'a pergunta aparece, sem resposta');
  assert.ok((await quemFalta(page)).includes(FALTA_MED), await quemFalta(page)); assert.strictEqual((await tela(page)).preso, false);
}
for (const c of Object.keys(DATAS)) for (const modo of ['corrigir', 'acrescentar']) prova('V3-' + c + '-ontem-' + modo, 'as datas de outra hospedagem (' + c + ') mudadas para valer hoje, com a do remédio de saída ontem: a tela pergunta do remédio antes de gravar; com «Sim» e «Confirmado», ele continua tocando, uma vez só', async () => {
  const page = await abrir(casa({ '-A1': DATAS[c][0](), '-N1': SAIU() })); assert.deepStrictEqual(await filaDoAlarme(page), daVez, 'antes');
  await abreModo[modo](page, P.bidu, '-A1'); assert.strictEqual(await visivel(page, 'ciMedEmUso'), false); await perguntou(page, DATAS[c][1]);
  const v = await soORecado(page, 'Sim'), a = await estadia(page, '-A1'); assert.ok(v.some((x) => /^✅|VAI FALTAR/.test(x)), JSON.stringify(v));
  assert.deepStrictEqual([a.entrada, a.saida, a.ficha.medEmUso, a.medicacao.map((m) => m.nome).includes('Remédio Teste Hoje'), await passou(page, '-A1')], [DATAS[c][1].e || '2026-12-10', DATAS[c][1].s || '2026-12-25', 'Sim', true, true]);
  assert.deepStrictEqual(await hojeNaFila(page), daVez, 'o remédio de hoje, uma vez só'); naoDiz(v, /não mudou|não foi gravado/);
});
for (const c of Object.keys(DATAS)) prova('V3-' + c + '-hoje', 'a mesma mudança de datas, com a do remédio ainda na casa hoje: o remédio de hoje continua tocando', async () => {
  const page = await abrir(casa({ '-A1': DATAS[c][0](), '-N1': N(c === 'vencida-esticada' ? {} : { entrada: '2026-12-15', saida: HOJE }) })); await corrigir(page, P.bidu, '-A1');
  await perguntou(page, DATAS[c][1]);
  const v = await soORecado(page, 'Sim'), a = await estadia(page, '-A1'); assert.deepStrictEqual([a.entrada, a.saida], [DATAS[c][1].e || '2026-12-10', DATAS[c][1].s || '2026-12-25'], JSON.stringify(v)); assert.deepStrictEqual(await hojeNaFila(page), daVez);
});
prova('V3-nao', 'perguntada, a pessoa diz «Não»: a resposta vale, e o remédio fica como «já não toma mais»', async () => {
  const page = await abrir(casa({ '-A1': reservaNua('Não', AMANHA), '-N1': SAIU() })); await corrigir(page, P.bidu, '-A1'); await perguntou(page, { e: HOJE });
  await soORecado(page, 'Não'); assert.ok((await ler(page, NO)).itens[NOVO].paradoEm); assert.strictEqual((await estadia(page, '-A1')).entrada, HOJE);
});
prova('V3-desfaz', 'perguntada, a pessoa volta as datas como estavam: salva o resto, o remédio não é tocado, e o aviso final conta', async () => {
  const page = await abrir(casa({ '-A1': reservaNua('Não', AMANHA), '-N1': SAIU() })), f = await foto(page); await corrigir(page, P.bidu, '-A1'); await perguntou(page, { e: HOJE });
  await poeDatas(page, { e: '2026-12-21' }); const v = await soORecado(page, 'Não'), a = await estadia(page, '-A1');
  assert.deepStrictEqual([a.entrada, a.ficha.obsGeral, a.ficha.medEmUso, await passou(page, '-A1')], ['2026-12-21', 'Recado corrigido Teste', 'Não', false], JSON.stringify(v)); await intacto(page, f); diz(v, T.janela);
});
for (const c of Object.keys(DATAS)) prova('V3-outra-chegou-' + c, 'perguntada, e outro aparelho faz o check-in de hoje antes do Salvar: o «Não» não era sobre ele; nada é gravado, e o remédio desse check-in continua', async () => {
  const page = await abrir(casa({ '-A1': DATAS[c][0](), '-N1': SAIU() })); await corrigir(page, P.bidu, '-A1'); await perguntou(page, DATAS[c][1]);
  await poe(page, 'auaulandia/estadias/-N2', N({ medicacao: [linha('Remédio Teste Hoje', '20:00', NOVO)] })); const antes = await tudoIgual(page);
  const v = await soORecado(page, 'Não'); assert.strictEqual(await tudoIgual(page), antes, JSON.stringify(v)); diz(v, T.ganhou); assert.deepStrictEqual(await hojeNaFila(page), daVez);
});
for (const botao of ['✎ SUBSTITUIR', '✅ ACRESCENTAR']) prova('V3-janela-' + (/SUB/.test(botao) ? 'substituir' : 'acrescentar'), 'o check-in feito inteiro na tela, com «Sim» e a entrada de ontem, e na janela a reserva de amanhã: a resposta já está na tela, vale, e o remédio continua tocando', async () => {
  const page = await abrir(casa({ '-A1': reservaNua('Não', AMANHA), '-N1': SAIU() })); await abreFilhot(page, P.bidu); await preenche(page, { med: 'Sim', pert: 'Mochila Teste', saida: '2026-12-25', conf: 'igual' }); await poeDatas(page, { e: '2026-12-19' });
  const c = await ateAJanela(page); assert.ok(!/menos o remédio/.test(c), c); const v = await pelaJanela(page, botao), a = await estadia(page, '-A1');
  assert.deepStrictEqual([a.entrada, a.saida, a.ficha.medEmUso, (a.medicacao || []).map((m) => m.nome)], ['2026-12-19', '2026-12-25', 'Sim', ['Remédio Teste Hoje']], JSON.stringify(v)); naoDiz(v, /não foi gravado/);
  assert.deepStrictEqual(await hojeNaFila(page), daVez);
});
prova('V3-janela-de-amanha', 'o mesmo, sem mexer na entrada que o app pôs: a reserva continua começando amanhã, a janela diz «menos o remédio», e o de hoje continua tocando', async () => {
  const page = await abrir(casa({ '-A1': reservaNua('Não', AMANHA), '-N1': SAIU() })), f = await foto(page); await abreFilhot(page, P.bidu); await preenche(page, { med: 'Sim', pert: 'Mochila Teste', saida: '2026-12-25', conf: 'igual' });
  const c = await ateAJanela(page); assert.ok(/menos o remédio/.test(c), c); const v = await pelaJanela(page, '✅ ACRESCENTAR'), a = await estadia(page, '-A1');
  assert.deepStrictEqual([a.entrada, await passou(page, '-A1'), a.pertences.some((x) => /Mochila Teste/.test(x.nome))], ['2026-12-21', false, true], JSON.stringify(v)); diz(v, T.janela); await intacto(page, f);
});
// as datas não a fazem valer hoje, mas a põem à frente da de agora na conta do alarme: não há o que perguntar aqui, e nada é gravado
for (const [nome, estadias, d] of [['terminada', () => ({ '-A1': A(), '-N1': SAIU() }), { e: '2026-12-16', s: '2026-12-18' }], ['vencida', () => ({ '-A1': A(VENCIDA), '-N1': SAIU() }), { e: '2026-12-16', s: '2026-12-18' }]]) prova('V3-calaria-' + nome, 'a hospedagem ' + nome + ' com datas que a põem à frente da de agora, que saiu ontem: nada é gravado, e a tela diz o caminho', async () => {
  const page = await abrir(casa(estadias())); await corrigir(page, P.bidu, '-A1'); const antes = await tudoIgual(page); await poeDatas(page, d); const v = await soORecado(page, 'Sim');
  assert.strictEqual(await tudoIgual(page), antes, JSON.stringify(v)); diz(v, CALARIA); assert.deepStrictEqual(await hojeNaFila(page), daVez); assert.strictEqual(await visivel(page, 'ciMedFora'), true);
});
prova('V3-livre', 'as datas que não mexem com hoje são salvas sem pergunta: a reserva empurrada, a terminada acertada e a de agora esticada', async () => {
  for (const [id, a, d, espera] of [['-A1', reservaNua('Não', AMANHA), { e: '2026-12-22', s: '2026-12-26' }, ['2026-12-22', '2026-12-26']], ['-A1', A(), { e: '2026-11-15', s: '2026-11-21' }, ['2026-11-15', '2026-11-21']], ['-N1', reservaNua('Não', AMANHA), { s: '2026-12-22' }, ['2026-12-15', '2026-12-22']]]) {
    const page = await abrir(casa({ '-A1': a, '-N1': SAIU() })); await corrigir(page, P.bidu, id); await poeDatas(page, d); const v = await soORecado(page, 'Sim'), e = await estadia(page, id);
    assert.deepStrictEqual([e.entrada, e.saida], espera, JSON.stringify(v)); assert.deepStrictEqual(await hojeNaFila(page), daVez); naoDiz(v, /om estas datas/);
  }
});
prova('V3-banco', 'datas mudadas e as hospedagens dele sem leitura: nada é gravado; com a leitura de volta, a pergunta aparece', async () => {
  const page = await abrir(casa({ '-A1': reservaNua('Não', AMANHA), '-N1': SAIU() })); await corrigir(page, P.bidu, '-A1'); const antes = await tudoIgual(page); await poeDatas(page, { e: HOJE });
  await av(page, () => { window.__lidas = ciEstadiasLidas; ciEstadiasLidas = () => Promise.resolve(null); }); const v = await soORecado(page, 'Sim');
  assert.strictEqual(await tudoIgual(page), antes); diz(v, T.semBanco); await fecha(page); await av(page, () => { ciEstadiasLidas = window.__lidas; }); await perguntou(page, { e: HOJE });
});
prova('V3-cartaz', 'quando a pergunta volta, o quadro vermelho deixa de dizer «menos o remédio»; e a marca não passa para outra hospedagem aberta depois', async () => {
  const page = await abrir(casa({ '-A1': reservaNua('Não', AMANHA), '-N1': SAIU() })); await corrigir(page, P.bidu, '-A1'); assert.ok(/menos o remédio/.test((await tela(page)).quadro)); await perguntou(page, { e: HOJE });
  assert.ok(!/menos o remédio/.test((await tela(page)).quadro) && /inclusive a medicação e a alimentação/.test((await tela(page)).quadro), (await tela(page)).quadro);
  await corrigir(page, P.bidu, '-A1'); assert.deepStrictEqual([await visivel(page, 'ciMedFora'), await visivel(page, 'ciMedEmUso')], [true, false]); await perguntou(page, { e: HOJE });
});
prova('V3-sorteio', '20 mil correções sorteadas (o sorteador não repete): a régua não recusa a que não muda as datas; e, quando deixa passar, nenhum remédio da hospedagem de agora deixa de tocar hoje, amanhã, nem no dia seguinte à saída dela', async () => {
  const page = await abrir(casa()); const r = await av(page, (x) => {
    let s = 135; const n = (k) => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % k; };
    const dia = (d) => addDiasISO(x.hoje, d), conta = { '': 0, passa: 0, cala: 0, recado: 0, depois: 0 }, erros = [];
    const h = { refKey: x.k, nome: x.p.n, tutor: x.p.tutor }, IDS = ['r0', 'r1', 'r2', 'r3', 'r4'];
    const datas = () => { const e = dia(n(9) - 6); return { entrada: e, saida: n(8) ? addDiasISO(e, n(7)) : '' }; };
    const uma = () => Object.assign({ nome: x.p.n, tutor: x.p.tutor, refKey: x.k, status: ['ativa', 'ativa', 'ativa', 'finalizada', 'encerrada'][n(5)], origem: n(3) ? 'checkin' : 'aba-hospedes', _ts: n(100000) * 10,
      ficha: { medEmUso: ['Sim', 'Não', null][n(3)] }, medicacao: IDS.filter(() => !n(3)).map((id) => ({ nome: id, agendaId: id })) }, datas());
    for (let i = 0; i < 20000; i += 1) {
      const T = {}, duas = !!n(2); for (let j = 0; j < (duas ? 2 : 3 + n(2)); j += 1) T['e' + j] = uma();
      const ag = {}; IDS.forEach((id) => { ag[id] = { nome: id, horarios: ['20:00'], dataInicio: dia(n(9) - 8), continuo: true }; });
      const toca = (todas, d) => { const c = medEstadiaDoFilhot(h, x.k, todas, true, d); return IDS.filter((id) => medValeNaEstadia(ag[id], id, c, ag)); };
      if (!ciNaoEhDeAgora('e0', T.e0, T, h, x.hoje)) continue;
      const soRecado = !n(4), d = soRecado ? { entrada: T.e0.entrada, saida: T.e0.saida } : datas(), m = ciDatasMexem('e0', T.e0, d, T, h, x.k, x.hoje);
      if (soRecado) { conta.recado += 1; if (m) erros.push('recusou sem mudar as datas: ' + JSON.stringify(T)); } else conta[m] += 1;
      const sem = Object.assign({}, T); delete sem.e0; const valem = ciValemHoje(sem, h, x.hoje); if (m || !valem.length || d.entrada > x.hoje) continue;   // a que só começa depois de hoje: quem pergunta é a chegada
      const nova = Object.assign({}, T.e0, d, { _ts: T.e0._ts + 1 }), dias = [x.hoje, dia(1)], fins = valem.map((v) => v.e.saida), dd = fins.every(Boolean) ? addDiasISO(fins.slice().sort().pop(), 1) : '';
      if (duas && dd > dia(1) && mcrAgoraNaCasa(nova, dd)) { dias.push(dd); conta.depois += 1; }
      for (const q of dias) { const daOutra = toca(sem, q), antes = toca(T, q).filter((id) => daOutra.includes(id)), depois = toca(Object.assign({}, T, { e0: nova }), q); if (antes.some((id) => !depois.includes(id)) && erros.length < 3) erros.push(JSON.stringify([q, T, d, antes, depois])); }
    }
    return { conta, erros: erros.slice(0, 3) };
  }, { hoje: HOJE, k: K(P.bidu), p: P.bidu });
  assert.deepStrictEqual(r.erros, []); const c = r.conta; assert.ok(c[''] > 2000 && c.passa > 500 && c.cala > 50 && c.recado > 1000 && c.depois > 20, JSON.stringify(c));
});
// o achado baixo V2-02: a 2ª correção antes da chegada não apaga o histórico da 1ª
prova('V3-historico', 'reserva sem check-in corrigida duas vezes antes da chegada: as duas correções ficam no histórico', async () => {
  const page = await abrir(casa({ '-A1': reservaNua('Não'), '-N1': N() })); for (const t of ['Primeiro recado', 'Segundo recado']) { await corrigir(page, P.bidu, '-A1'); await soORecado(page, 'Não', t); await fecha(page); }
  const h = (await estadia(page, '-A1')).correcoesSemCheckin; assert.strictEqual(h.length, 2); assert.deepStrictEqual(h.map((x) => x.antes.ficha.obsGeral), ['Cópia da vez passada', 'Primeiro recado']);
});

// ================================================================== V4 — o fecho: AC22 (o dia seguinte à saída), AC23 (o carimbo), AC24 (o caminho) e AC25
// «-N1» é a de agora (a do remédio que toca hoje) e «-A1», a outra, que está sendo corrigida.
const filaNoDia = async (page, dia) => hojeNaFila(await abrir(casa(await estadiasDe(page), (await ler(page, NO)).itens, { agora: dia + 'T09:00:00' })));
const salvou = (v) => assert.ok(v.some((x) => /^✅|VAI FALTAR/.test(x)), JSON.stringify(v));
for (const [quando, saida, seguinte] of [['hoje', HOJE, '2026-12-21'], ['em2dias', '2026-12-22', '2026-12-23']]) for (const [ate, s] of [['24', '2026-12-24'], ['semsaida', '']]) for (const modo of (s ? ['corrigir', 'acrescentar'] : ['corrigir'])) prova('V4-dia-' + quando + '-' + ate + '-' + modo, 'a de agora sai ' + quando + ', e a outra, que já começou, passa a cobrir o dia seguinte: nada é gravado sem a resposta; com «Sim», o remédio toca hoje e no dia seguinte à saída, uma vez só', async () => {
  const page = await abrir(casa({ '-A1': A(VENCIDA), '-N1': SAIU({ saida }) })); await abreModo[modo](page, P.bidu, '-A1'); await perguntou(page, { s });
  const v = await soORecado(page, 'Sim'); salvou(v); assert.strictEqual((await estadia(page, '-A1')).saida || '', s);
  assert.deepStrictEqual([await hojeNaFila(page), await filaNoDia(page, seguinte)], [daVez, daVez]);
});
prova('V4-dia-nao', 'perguntada, a pessoa diz «Não»: a resposta vale, e o remédio para', async () => {
  const page = await abrir(casa({ '-A1': A(VENCIDA), '-N1': SAIU({ saida: HOJE }) })); await corrigir(page, P.bidu, '-A1'); await perguntou(page, { s: '2026-12-24' });
  await soORecado(page, 'Não'); assert.ok((await ler(page, NO)).itens[NOVO].paradoEm); assert.strictEqual((await estadia(page, '-A1')).saida, '2026-12-24');
});
for (const [nome, a, n, d, dias] of [
  ['ate-a-saida', () => A(VENCIDA), { saida: '2026-12-22' }, { s: '2026-12-22' }, [HOJE, '2026-12-23']],
  ['de-agora-sem-saida', () => A(VENCIDA), { saida: '' }, { s: '2026-12-24' }, [HOJE, '2026-12-25']],
  ['reserva-amanha', () => reservaNua('Não', { entrada: '2026-12-22', saida: '2026-12-26' }), { saida: HOJE }, { e: '2026-12-21' }, [HOJE]],
]) prova('V4-livre-' + nome, 'datas que não pedem pergunta (' + nome + '): salva, sem cartaz, e o remédio não é tocado', async () => {
  const page = await abrir(casa({ '-A1': a(), '-N1': SAIU(n) })), f = await foto(page); await corrigir(page, P.bidu, '-A1'); await poeDatas(page, d); const v = await soORecado(page, 'Sim'), e = await estadia(page, '-A1');
  salvou(v); naoDiz(v, /om estas datas/); assert.deepStrictEqual([e.entrada, e.saida], [d.e || '2026-12-10', d.s || '2026-12-26']); await intacto(page, f);
  for (const q of dias.slice(1)) assert.deepStrictEqual(await filaNoDia(page, q), daVez, q);
});
// AC23: lançada em dobro, com a mesma entrada, e a do remédio com a saída ontem, sem baixa
const IGUAL = { terminada: () => A({ entrada: '2026-12-15', saida: '2026-12-18', _ts: ms('2026-12-15T09:00:00'), criado_ts: ms('2026-12-15T09:00:00') }), vencida: () => A(Object.assign({}, VENCIDA, { entrada: '2026-12-15', saida: '2026-12-18', _ts: ms('2026-12-15T09:00:00') })) };
for (const c of Object.keys(IGUAL)) for (const modo of ['corrigir', 'acrescentar']) prova('V4-recado-' + c + '-' + modo, 'a outra (' + c + ') com a mesma entrada da de agora, e só o recado mudado (' + modo + '): é gravado, sem recusa e sem pergunta, também no segundo Salvar, pela janela; o remédio segue na fila, e quem estava com «Trocar a ficha» aberto fica sabendo', async () => {
  const page = await abrir(casa({ '-A1': IGUAL[c](), '-N1': SAIU() })), f = await foto(page); assert.deepStrictEqual(await hojeNaFila(page), daVez, 'antes'); let ts = (await estadia(page, '-A1'))._ts;
  const conf = async (v, texto) => { const e = await estadia(page, '-A1'); salvou(v); naoDiz(v, /om estas datas|Nada foi salvo/); assert.strictEqual(e.ficha.obsGeral, texto); await intacto(page, f);
    assert.strictEqual(e._ts, ts + 1, 'o carimbo anda um passo, e não vira a hora de agora');
    assert.ok(/outra pessoa mexeu/.test(await av(page, (x) => hospTrocaPatch(x.e, { refKey: x.e.refKey, _ts: x.ts }, { de: { refKey: x.e.refKey }, para: { refKey: 'x' } }).erro, { e, ts })), 'a trava vê a mudança'); ts += 1; };
  const muda = async (texto) => { await preenche(page, { med: null, pert: null, obs: texto }); await recado(page, texto); };
  await abreModo[modo](page, P.bidu, '-A1'); await muda('Recado um Teste'); await salvar(page); await conf(await ateOFim(page), 'Recado um Teste');
  await fecha(page); await muda('Recado dois Teste'); await conf(await pelaJanela(page, modo === 'corrigir' ? '✎ SUBSTITUIR' : '✅ ACRESCENTAR'), 'Recado dois Teste');
});
prova('V4-entrada', 'a entrada da terminada acertada para a mesma da de agora: salva, e o remédio segue na fila; se a terminada foi gravada por último, o remédio pararia: nada é gravado, e a tela diz o caminho', async () => {
  for (const ts of [ms('2026-12-14T10:00:00'), ms('2026-12-18T10:00:00')]) {
    const page = await abrir(casa({ '-A1': A({ entrada: '2026-12-14', saida: '2026-12-18', _ts: ts }), '-N1': SAIU() })); await corrigir(page, P.bidu, '-A1'); const antes = await tudoIgual(page); await poeDatas(page, { e: '2026-12-15' });
    const v = await soORecado(page, 'Sim'); if (ts < ms('2026-12-15T10:00:00')) { salvou(v); assert.strictEqual((await estadia(page, '-A1')).entrada, '2026-12-15'); } else { diz(v, CALARIA); assert.strictEqual(await tudoIgual(page), antes); }
    assert.deepStrictEqual(await hojeNaFila(page), daVez);
  }
});
// AC24: a recusa diz um caminho, e o caminho funciona, na mesma tela
const FOI = { checkout: { status: 'finalizada', saida: HOJE, checkout: { ts: ms(HOJE + 'T12:00:00') } }, baixa: { status: 'encerrada', encerradaEm: HOJE, encerradaTs: ms(HOJE + 'T12:00:00') } };
const CAMINHO = { checkout: FOI.checkout, baixa: FOI.baixa, 'saida-amanha': { saida: '2026-12-21' } };
for (const [quando, saida] of [['hoje', '2026-12-19'], ['amanha', HOJE]]) for (const c of Object.keys(CAMINHO)) prova('V4-caminho-' + quando + '-' + c, 'datas da terminada que calariam o remédio ' + quando + ': nada é gravado, e o cartaz diz o caminho; feito o caminho (' + c + '), a mesma correção é salva', async () => {
  const page = await abrir(casa({ '-A1': A(), '-N1': SAIU({ saida }) })); await corrigir(page, P.bidu, '-A1'); const antes = await tudoIgual(page); await poeDatas(page, { e: '2026-12-16', s: '2026-12-18' });
  diz(await soORecado(page, 'Sim'), CALARIA); assert.strictEqual(await tudoIgual(page), antes); assert.deepStrictEqual(await hojeNaFila(page), daVez); await fecha(page);
  await poe(page, 'auaulandia/estadias/-N1', Object.assign(await estadia(page, '-N1'), CAMINHO[c])); const ag = JSON.stringify(await ler(page, NO)), v = await soORecado(page, 'Sim'), a = await estadia(page, '-A1');
  salvou(v); naoDiz(v, /om estas datas/); assert.deepStrictEqual([a.entrada, a.saida, JSON.stringify(await ler(page, NO)) === ag], ['2026-12-16', '2026-12-18', true]);
  if (c === 'saida-amanha') assert.deepStrictEqual([await hojeNaFila(page), await filaNoDia(page, '2026-12-21')], [daVez, daVez]);
});
for (const c of Object.keys(FOI)) for (const r of ['nua', 'feita']) prova('V4-jafoi-' + c + '-' + r, 'a reserva aberta com ele na casa, e a de agora com ' + c + ' em outro aparelho: a entrada puxada para hoje é salva, sem recusa e sem tocar no remédio', async () => {
  const page = await abrir(casa({ '-A1': r === 'nua' ? reservaNua('Não', AMANHA) : FEITA(AMANHA), '-N1': SAIU({ saida: HOJE }) })); await corrigir(page, P.bidu, '-A1'); await poeDatas(page, { e: HOJE });
  await poe(page, 'auaulandia/estadias/-N1', Object.assign(await estadia(page, '-N1'), FOI[c])); const ag = JSON.stringify(await ler(page, NO)), v = await soORecado(page, 'Sim');
  salvou(v); naoDiz(v, /om estas datas/); assert.deepStrictEqual([(await estadia(page, '-A1')).entrada, JSON.stringify(await ler(page, NO)) === ag], [HOJE, true]);
});
// QA6135V4-03: a recusa é só para o que a MUDANÇA causou. Quem já estava à frente da de agora antes da correção continua à frente depois dela: recusar seria à toa
for (const [quando, saida, antes] of [['ontem', '2026-12-19', null], ['hoje', HOJE, daVez]]) for (const c of ['terminada', 'vencida']) prova('V4-ja-era-' + quando + '-' + c, 'a ' + c + ' com a entrada mais nova que a da de agora (saída ' + quando + ') já estava à frente dela antes da correção: acertadas as datas, é gravada, sem recusa e sem pergunta, e o alarme fica como estava', async () => {
  const datas = { entrada: '2026-12-16', saida: '2026-12-18', _ts: ms('2026-12-16T10:00:00'), criado_ts: ms('2026-12-16T10:00:00') };
  const page = await abrir(casa({ '-A1': A(Object.assign(datas, c === 'vencida' ? { status: 'ativa' } : {})), '-N1': SAIU({ saida }) })), f = await foto(page), fila0 = await filaDoAlarme(page); if (antes) assert.deepStrictEqual(fila0, antes, 'antes');
  await corrigir(page, P.bidu, '-A1'); await poeDatas(page, { s: '2026-12-17' }); const v = await soORecado(page, 'Sim'), e = await estadia(page, '-A1');
  salvou(v); naoDiz(v, /om estas datas|Nada foi salvo/); assert.deepStrictEqual([e.entrada, e.saida, e.ficha.obsGeral], ['2026-12-16', '2026-12-17', 'Recado corrigido Teste']); await intacto(page, f, fila0);
});
for (const porta of ['busca', 'botao']) prova('V4-marca-' + porta, 'a pergunta que voltou por causa das datas não passa para a hospedagem aberta depois (' + porta + '): o ✎ Corrigir da de agora, terminada em outro aparelho, é recusado como sempre', async () => {
  const page = await abrir(casa({ '-A1': reservaNua('Não', AMANHA), '-N1': SAIU() })); await corrigir(page, P.bidu, '-A1'); await perguntou(page, { e: HOJE });
  if (porta === 'busca') await corrigir(page, P.bidu, '-N1'); else { await av(page, () => { ciCorrigirExistente('-N1'); }); await vai(page, 4); }   // o botão «✎ Corrigir informação errada» abre sem buscar o FILHOt de novo
  await poe(page, 'auaulandia/estadias/-N1/status', 'finalizada'); const antes = await tudoIgual(page), v = await soORecado(page, 'Não');
  assert.strictEqual(await tudoIgual(page), antes, JSON.stringify(v)); diz(v, T.acabou);
});

// ================================================================== rodar
(async () => {
  let ok = 0, falhou = 0, pulou = 0; const nomes = [];
  const escolhidas = fila.filter((p) => !FILTRO.length || FILTRO.some((f) => p.id.indexOf(f) === 0));
  let nav = null; if (chromium) { nav = await chromium.launch(); F.ligar(nav); }
  for (const p of escolhidas) {
    if (!nav) { pulou += 1; console.log('  - ' + p.id + ' PULADO (sem Playwright)'); continue; }
    const t0 = Date.now();
    try { await p.fn(); ok += 1; console.log('  ✓ ' + p.id + ' ' + p.nome + ' (' + (Date.now() - t0) + ' ms)'); }
    catch (e) { falhou += 1; nomes.push(p.id); console.log('  ✗ ' + p.id + ' ' + p.nome + '\n      ' + String((e && e.message) || e).split('\n').slice(0, 14).join('\n      ')); }
    await F.fecharAbas();
  }
  if (nav) await nav.close();
  console.log('\ncorrigir-antiga214 (' + FUSO + '): ' + ok + ' passaram, ' + falhou + ' falharam' + (pulou ? (', ' + pulou + ' puladas') : '') + (nomes.length ? (' — ' + nomes.join(', ')) : ''));
  process.exit(falhou ? 1 : 0);
})();

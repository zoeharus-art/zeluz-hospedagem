'use strict';
/*
 * PROVA: dia lotado AVISA, NÃO TRAVA (Adriana, 15/dez/2026).
 *
 * «Esse lembrete precisa ocorrer, mas não pode travar a pessoa de fazer, porque senão vai depender
 *  da Márcia, vai depender de um gestor para poder fazer isso.»
 *
 * O avulso no dia lotado (Lançamentos do dia → «Lançar na planilha») mostra o aviso com quem já
 * está no dia e pergunta «É isso mesmo?». Quem confirma lança, e o lançamento guarda quem passou
 * do limite. Quem volta não lança nada. A Gestão continua lançando sem pergunta.
 *
 * A função é tirada do próprio index.html e roda num sandbox, com o resto falso. Sem rede e sem
 * banco. Todo dado é inventado («Teste 01»).
 *
 * Uso:  node tests/dia-lotado-aviso.test.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const html = fs.readFileSync(path.join(__dirname, '..', 'auaulandia', 'index.html'), 'utf8');
const ini = html.indexOf('  async function dashForaLancarSel(k){');
assert.ok(ini > 0, 'dashForaLancarSel não achada (ou deixou de ser async)');
const fim = html.indexOf('\n  // ===== HORÁRIOS PRONTOS', ini);
assert.ok(fim > ini, 'o fim de dashForaLancarSel não foi achado');
const SRC = html.slice(ini, fim);

let ok = 0; const falhas = []; let fila = Promise.resolve();
function prova(nome, fn) {
  fila = fila.then(async () => {
    try { await fn(); ok++; console.log('  ✓ ' + nome); }
    catch (e) { falhas.push(nome + ' — ' + e.message); console.log('  ✗ ' + nome + '\n      ' + e.message); }
  });
}

function montar(op) {
  const s = {
    perguntas: [], alertas: [], lancados: [], auditoria: [], det: {},
    cheio: op.cheio, gestao: !!op.gestao, resposta: op.resposta,
  };
  const ctx = {
    alert: (m) => s.alertas.push(m),
    zPergunta: (t, l, o) => { s.perguntas.push({ t, l, o }); return Promise.resolve(s.resposta); },
    dashDetFalta: () => '', dashForaEhAvulso: () => true, dashForaValor: () => 'Teste 01/SRD (AVULSO · NÃO MATRICULADO)',
    dashDia: () => '2026-12-16', repBRdata: () => '16/12/2026',
    vagasDoDia: (d) => ({ dia: d, limite: 5, usadas: s.cheio ? 5 : 2, cheio: s.cheio, lido: true }),
    vagasPodeEncaixar: () => s.gestao,
    vagasNomesFrase: () => 'Teste 02 (troca), Teste 03 (avulso)',
    pessoaDoTurno: () => 'Consultora Teste',
    dashDet: (k) => (s.det[k] = s.det[k] || {}),
    dashLancar: (k, valor) => s.lancados.push({ k, valor, aut: (s.det[k] || {}).autorizacao }),
    audit: (tipo, txt) => s.auditoria.push(tipo + ': ' + txt),
    renderDash: () => {}, vagasGarantirDias: () => {},
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  return { s, rodar: () => ctx.dashForaLancarSel('avulso') };
}

console.log('Dia lotado: avisa, não trava');
prova('o aviso aparece, com quem já está no dia, e pergunta «É isso mesmo?»', async () => {
  const { s, rodar } = montar({ cheio: true, resposta: false });
  await rodar();
  assert.strictEqual(s.perguntas.length, 1);
  const p = s.perguntas[0];
  assert.match(p.t, /16\/12\/2026 está lotado \(5 de 5\)/);
  assert.match(p.l.join(' '), /Nesse dia já estão: Teste 02 \(troca\), Teste 03 \(avulso\)\./);
  assert.match(p.l.join(' '), /É isso mesmo\? Por exemplo: a Márcia liberou\./);
  assert.strictEqual(p.o.sim, 'Lançar mesmo assim');
  assert.strictEqual(p.o.nao, 'Voltar sem lançar');
  assert.ok(!/fale com a Márcia antes de lançar/.test(JSON.stringify(p)), 'não manda mais procurar a Márcia antes');
  assert.deepStrictEqual(s.alertas, [], 'nada de janelinha que só barra');
});
prova('quem volta sem lançar: nada é lançado nem registrado', async () => {
  const { s, rodar } = montar({ cheio: true, resposta: false });
  await rodar();
  assert.deepStrictEqual(s.lancados, []);
  assert.deepStrictEqual(s.auditoria, []);
});
prova('quem confirma LANÇA, e o lançamento guarda quem passou do limite e quantas vagas o dia tinha', async () => {
  const { s, rodar } = montar({ cheio: true, resposta: true });
  await rodar();
  assert.strictEqual(s.lancados.length, 1);
  const a = s.lancados[0].aut;
  assert.strictEqual(a.quem, 'Consultora Teste');
  assert.strictEqual(a.acima_do_limite, true);
  assert.strictEqual(a.usadas, 5);
  assert.strictEqual(a.limite, 5);
  assert.strictEqual(typeof a.ts, 'number');
  assert.strictEqual(s.auditoria.length, 1);
  assert.match(s.auditoria[0], /^vaga-acima-do-limite: .*5 de 5.*Consultora Teste/);
});
prova('a Gestão lança no dia lotado sem pergunta, como antes', async () => {
  const { s, rodar } = montar({ cheio: true, gestao: true });
  await rodar();
  assert.strictEqual(s.perguntas.length, 0);
  assert.strictEqual(s.lancados.length, 1);
  assert.strictEqual(s.lancados[0].aut.quem, 'Consultora Teste');
  assert.ok(!s.lancados[0].aut.acima_do_limite);
});
prova('com vaga, lança direto, sem pergunta e sem autorização', async () => {
  const { s, rodar } = montar({ cheio: false });
  await rodar();
  assert.strictEqual(s.perguntas.length, 0);
  assert.strictEqual(s.lancados.length, 1);
  assert.strictEqual(s.lancados[0].aut, undefined);
});
prova('nenhuma janelinha nativa nesta função', () => {
  const semComentario = SRC.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/\b(confirm|prompt)\s*\(/.test(semComentario));
});

// ---------------------------------------------------- 2. a caixa de vagas, a falta e a troca
function trecho(de, ate) {
  const i = html.indexOf(de); assert.ok(i > 0, 'não achei: ' + de);
  const j = html.indexOf(ate, i + de.length); assert.ok(j > i, 'não achei o fim depois de: ' + de);
  return html.slice(i, j);
}
const AVISO = trecho('  function vagasAvisoHTML(dia, acaoPedir){', '\n\n  /* ---- A CONFIRMAÇÃO');
const ROTULO = trecho('  function repBotaoRotulo(){', '\n  // "Avisar a Márcia": lança a falta');
const VAGA_TROCA = trecho('  function trocaReabrirVaga(dataISO, t, aceitaLotado){', '\n  // A transação do reabrir');

function caixa(gestao) {
  const ctx = {
    esc: (s) => String(s), vagasDetalheFrase: () => '5 de avulso', vagasNomesFrase: () => 'Teste 01, Teste 02',
    vagasFrase: () => '', vagasPodeEncaixar: () => gestao,
    vagasDoDia: (d) => ({ dia: d, lido: true, cheio: true, usadas: 5, limite: 5, livres: 0 }),
  };
  vm.createContext(ctx); vm.runInContext(AVISO, ctx); return ctx;
}
console.log('\nA caixa de vagas, a falta e a troca');
// 21/dez/2026 (Adriana): «apenas dado como atenção: avisar a Márcia! Mas pode marcar». O botão «Avisar a
// Márcia», que só pedia licença e não marcava, saiu; o aviso vai sozinho depois de marcar
// (tests/vagas-aviso-marcia207.test.js).
prova('a caixa do dia lotado avisa e diz que dá para marcar; a Márcia é avisada sozinha', () => {
  const h = caixa(false).vagasAvisoHTML('2026-12-16', 'dxPedir()');
  assert.match(h, /Dia lotado \(5 de 5\)\. Atenção: avise a Márcia\./);
  assert.match(h, /Pode marcar mesmo assim: ao gravar, a Márcia recebe um aviso no grupo da Gestão, com o seu nome\./);
  assert.ok(!/<button/.test(h), h);
  assert.ok(!/Peça à Márcia\.<\/strong>|Só com autorização da Márcia|disabled/.test(h), h);
});
prova('no Lançamentos do dia (sem pedido), a caixa avisa sem botão apagado', () => {
  const h = caixa(false).vagasAvisoHTML('2026-12-16');
  assert.ok(!/<button/.test(h), h);
});
prova('a Gestão continua vendo «Márcia autorizou»', () => {
  assert.match(caixa(true).vagasAvisoHTML('2026-12-16', 'dxPedir()'), /«Márcia autorizou»/);
});
prova('o botão da falta com o dia de repor lotado diz «Lançar reposição» (o dia de repor entra)', () => {
  const ctx = {
    document: { getElementById: () => ({ value: '2026-12-16' }) }, repFeriadoNome: () => '',
    vagasDoDia: () => ({ lido: true, cheio: true }), repEhDiaDele: () => false, repPelSel: null, REP_DIA_DELE_BOTAO: 'x',
    vagasPodeEncaixar: () => false,
  };
  vm.createContext(ctx); vm.runInContext(ROTULO, ctx);
  assert.strictEqual(ctx.repBotaoRotulo(), 'Lançar reposição');
});
prova('a troca cancelada reabre no dia lotado depois do «sim»; se lotou com o cartaz aberto, volta para perguntar', () => {
  const ctx = {
    vagasDoDia: () => ({ lido: true, livres: 0, ocupantes: [] }), fmtBR: () => '16/12/2026',
    vagasNomeChave: (s) => s.toLowerCase(), VAGAS_TIPO_ROTULO: {},
  };
  vm.createContext(ctx); vm.runInContext(VAGA_TROCA, ctx);
  assert.strictEqual(ctx.trocaReabrirVaga('2026-12-16', { nome: 'Teste 01' }, true), '');
  assert.match(ctx.trocaReabrirVaga('2026-12-16', { nome: 'Teste 01' }, false), /lotou enquanto o cartaz estava aberto/);
});
prova('o Dia extra pergunta antes de lançar o avulso no dia lotado e não apaga o botão', () => {
  const dx = trecho('  async function dxConfirmar(){', '\n  function dxPedir(){');
  assert.match(dx, /await zPergunta\('O dia '\+repBRdata\(dia\)\+' está lotado/);
  assert.match(dx, /aut\.acima_do_limite=true/);
  assert.ok(!/só ela abre o encaixe da diária avulsa/.test(dx));
  assert.ok(!/bt\.disabled=!!\(v\.ok && v\.tipo==='avulso' && cheio/.test(html), 'o botão do Dia extra não fica mais apagado');
});

fila.then(() => {
  console.log('\n' + ok + ' provas passaram' + (falhas.length ? ', ' + falhas.length + ' falharam' : ''));
  if (falhas.length) process.exit(1);
});

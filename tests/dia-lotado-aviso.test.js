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

fila.then(() => {
  console.log('\n' + ok + ' provas passaram' + (falhas.length ? ', ' + falhas.length + ' falharam' : ''));
  if (falhas.length) process.exit(1);
});

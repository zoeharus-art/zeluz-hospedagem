'use strict';
/*
 * PROVA: dia lotado — ATENÇÃO, AVISE A MÁRCIA, MAS PODE MARCAR (Adriana, 21/dez/2026).
 *
 * «Quando marcamos reposição temos 5 vagas. Podemos marcar mais se a Márcia permitir. Preciso que
 *  seja apenas dado como atenção: avisar a Márcia! Mas pode marcar. Não é para travar!»
 *
 * O que muda:
 *  1. A caixa do dia lotado diz «Atenção: avise a Márcia» e «Pode marcar mesmo assim». Sai o botão
 *     «Avisar a Márcia», que só pedia licença e NÃO marcava (a reposição ficava parada esperando).
 *  2. Marcou acima do limite (reposição, troca, avulso): fica marcado, e a Márcia recebe o aviso no
 *     grupo da Gestão, com quem marcou e quantas vagas o dia já tinha. O rastro vai para a auditoria.
 *  3. O aviso que falha nunca desfaz nem impede a marcação.
 *  4. A Gestão (quem abre encaixe) continua com «Márcia autorizou» e não manda aviso para si mesma.
 *
 * As funções são tiradas do próprio index.html e rodam num sandbox, com o resto falso. Sem rede e
 * sem banco. Todo dado é inventado («Teste 01»).
 *
 * Uso:  node tests/vagas-aviso-marcia207.test.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const html = fs.readFileSync(path.join(__dirname, '..', 'auaulandia', 'index.html'), 'utf8');
function trecho(ini, fim) {
  const i = html.indexOf(ini);
  assert.ok(i > 0, 'não achei: ' + ini.trim());
  const j = html.indexOf(fim, i + ini.length);
  assert.ok(j > i, 'não achei o fim depois de: ' + ini.trim());
  return html.slice(i, j);
}
const AVISO = trecho('  function vagasAvisoHTML(dia, acaoPedir){', '\n  /* ---- A CONFIRMAÇÃO');
const ACIMA = trecho('  function vagasAvisarAcima(dia, quem, tipo, vg, op){', '\n  // Põe o `volta` num crédito que já existe.');
const DX = trecho('  async function dxConfirmar(){', '\n  // "Avisar a Márcia" do dia extra');
const DASH = trecho('  async function dashForaLancarSel(k){', '\n  // ===== HORÁRIOS PRONTOS');
const REPC = trecho('  function repConfirmar(op){', '\n  function repPrazoLinha(dia, troca){');

let ok = 0; const falhas = []; let fila = Promise.resolve();
function prova(nome, fn) {
  fila = fila.then(async () => {
    try { await fn(); ok++; console.log('  ✓ ' + nome); }
    catch (e) { falhas.push(nome + ' — ' + e.message); console.log('  ✗ ' + nome + '\n      ' + e.message); }
  });
}
const espera = () => new Promise((r) => setTimeout(r, 0));
async function esperaTudo() { for (let i = 0; i < 6; i++) await espera(); }

// ---- 1. A caixa do dia lotado -----------------------------------------------------------------
function caixa(gestao) {
  const ctx = {
    esc: (s) => String(s), vagasDetalheFrase: () => '5 de reposição', vagasNomesFrase: () => 'Teste 01, Teste 02',
    vagasFrase: () => '', vagasPodeEncaixar: () => gestao,
    vagasDoDia: (d) => ({ dia: d, lido: true, cheio: true, usadas: 5, limite: 5, livres: 0 }),
  };
  vm.createContext(ctx); vm.runInContext(AVISO, ctx); return ctx;
}
console.log('A caixa do dia lotado');
prova('diz «Atenção: avise a Márcia» e «Pode marcar mesmo assim», com quem já está no dia', () => {
  const h = caixa(false).vagasAvisoHTML('2026-12-22', 'repPedirEncaixe()');
  assert.match(h, /Dia lotado \(5 de 5\)\. Atenção: avise a Márcia\./);
  assert.match(h, /Pode marcar mesmo assim: ao gravar, a Márcia recebe um aviso no grupo da Gestão, com o seu nome\./);
  assert.match(h, /Neste dia já há 5 de reposição\./);
  assert.match(h, /Teste 01, Teste 02/);
});
prova('sem o botão «Avisar a Márcia» que só pedia licença (em nenhuma das telas que passavam o gesto)', () => {
  for (const acao of ['repPedirEncaixe()', 'dxPedir()', undefined]) {
    const h = caixa(false).vagasAvisoHTML('2026-12-22', acao);
    assert.ok(!/<button/.test(h), 'botão na caixa: ' + h);
    assert.ok(!/peça antes à Márcia|autorização da Márcia|precisa da Márcia/i.test(h), 'manda pedir licença: ' + h);
  }
});
prova('a Gestão continua vendo «Márcia autorizou»', () => {
  const h = caixa(true).vagasAvisoHTML('2026-12-22', 'dxPedir()');
  assert.match(h, /«Márcia autorizou»/);
  assert.ok(!/Pode marcar mesmo assim/.test(h));
});

// ---- 2. O aviso à Márcia -------------------------------------------------------------------------
function aviso(op) {
  op = op || {};
  const s = { audit: [], tg: [] };
  const ctx = {
    pelNome: (p) => p.n, repBRdata: (d) => d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4),
    pessoaDoTurno: () => 'Consultora Teste', quemSou: () => 'login-teste',
    audit: (tipo, txt, extra) => s.audit.push({ tipo, txt, extra }),
    tgGrupoNaPonte: () => (op.semGrupo ? Promise.resolve(false) : Promise.resolve(true)),
    tgAvisar: (o) => { if (op.tgQuebra) throw new Error('rede caiu'); s.tg.push(o); return Promise.resolve({ ok: !op.tgRecusa }); },
  };
  if (op.semTelegram) { delete ctx.tgAvisar; }
  vm.createContext(ctx); vm.runInContext(ACIMA, ctx); return { s, ctx };
}
console.log('\nO aviso à Márcia');
prova('vai para o grupo da Gestão com o nome, o dia, o tipo, «já marcado», as vagas e quem marcou', async () => {
  const { s, ctx } = aviso();
  const r = await ctx.vagasAvisarAcima('2026-12-22', { n: 'Teste 01' }, 'reposicao', { usadas: 5, limite: 5 });
  assert.strictEqual(r, true);
  assert.strictEqual(s.tg.length, 1);
  assert.strictEqual(s.tg[0].grupo, 'gestao');
  assert.strictEqual(s.tg[0].texto, 'Aviso para a Márcia: dia lotado em 22/12/2026 (5 de 5 antes desta marcação)\nTeste 01: reposição, já marcado.\nQuem marcou: Consultora Teste');
});
prova('o rastro vai para a auditoria como «vaga-acima-do-limite», com quem marcou', async () => {
  const { s, ctx } = aviso();
  await ctx.vagasAvisarAcima('2026-12-22', { n: 'Teste 01' }, 'troca', { usadas: 6, limite: 5 });
  assert.strictEqual(s.audit.length, 1);
  assert.strictEqual(s.audit[0].tipo, 'vaga-acima-do-limite');
  assert.match(s.audit[0].txt, /troca de dia de Teste 01 marcada em 22\/12\/2026 com o dia lotado \(6 de 5\), por Consultora Teste; o app manda o aviso à Márcia no grupo da Gestão$/);
  assert.ok(!/foi avisada/.test(s.audit[0].txt), 'o rastro não afirma o aviso antes de ele sair');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(s.audit[0].extra)), { dia: '2026-12-22', pet: 'Teste 01', assinou: 'Consultora Teste' });
});
prova('«semAudit» (o rastro já gravado antes) só manda o aviso; o nome pode vir como texto', async () => {
  const { s, ctx } = aviso();
  await ctx.vagasAvisarAcima('2026-12-22', 'Teste 02', 'avulso', { usadas: 5, limite: 5 }, { semAudit: true });
  assert.strictEqual(s.audit.length, 0);
  assert.match(s.tg[0].texto, /Teste 02: avulso \(diária a mais\), já marcado\./);
});
prova('o aviso que falha nunca lança erro (a marcação não é desfeita nem travada)', async () => {
  for (const op of [{ tgQuebra: true }, { semGrupo: true }, { semTelegram: true }, { tgRecusa: true }]) {
    const { ctx } = aviso(op);
    let r;
    assert.doesNotThrow(() => { r = ctx.vagasAvisarAcima('2026-12-22', { n: 'Teste 01' }, 'reposicao', { usadas: 5, limite: 5 }); });
    assert.strictEqual(await r, false, JSON.stringify(op));
  }
});
prova('o aviso que não saiu fica no rastro (QA da 6.129, A5); o que saiu não grava falha', async () => {
  for (const op of [{ tgQuebra: true }, { semGrupo: true }, { semTelegram: true }, { tgRecusa: true }]) {
    const { s, ctx } = aviso(op);
    await ctx.vagasAvisarAcima('2026-12-22', { n: 'Teste 01' }, 'avulso', { usadas: 5, limite: 5 }, { semAudit: true });
    assert.deepStrictEqual(s.audit.map((a) => a.tipo), ['vaga-acima-aviso-falhou'], JSON.stringify(op));
    assert.match(s.audit[0].txt, /o aviso à Márcia do dia lotado 22\/12\/2026 \(Teste 01, avulso \(diária a mais\)\) não saiu no grupo da Gestão/);
  }
  const { s, ctx } = aviso();
  await ctx.vagasAvisarAcima('2026-12-22', { n: 'Teste 01' }, 'avulso', { usadas: 5, limite: 5 }, { semAudit: true });
  assert.strictEqual(s.audit.length, 0);
});

// ---- 3. O Dia extra (Marcar reposição, troca, mudar o dia, avulso) --------------------------------
function dx(op) {
  const s = { avisos: [], modais: [], troca: [], agendou: [], perguntas: [], warn: '', alertas: [], audit: [], avulso: [] };
  const el = { dxWarn: { textContent: '' }, dxOk: { textContent: '', disabled: false } };
  const vg = { dia: '2026-12-22', lido: true, cheio: op.cheio, usadas: op.cheio ? 5 : 2, limite: 5, livres: op.cheio ? 0 : 3 };
  const ctx = {
    document: { getElementById: (id) => el[id] || null },
    dxPel: { n: 'Teste 01' }, dxDia: '2026-12-22',
    dxVeredito: () => Object.assign({ ok: true, tipo: op.tipo, de: '2026-12-21', valor_cent: 9700, matriculado: true }, op.mudar ? { mudar: true } : {}),
    dxTrocaAtual: () => null, dxMudarAtual: () => null,
    REP_FER_LENDO: false, REP_FER_ESPERA: '', REPO_LIDO: true, repExtratoEsperaTexto: () => '',
    vagasDoDia: () => vg, repBRdata: (d) => d, vagasPodeEncaixar: () => !!op.gestao,
    zPergunta: (t, l, o) => { s.perguntas.push({ t, l, o }); return Promise.resolve(op.resposta !== false); },
    vagasNomesFrase: () => 'Teste 02', pessoaDoTurno: () => 'Consultora Teste', quemSou: () => 'x',
    audit: (t, x) => s.audit.push(t), dxBotaoRotulo: () => 'Lançar', repAuditDiaDele: () => {}, dxFechar: () => {},
    zAlertao: (t, l) => s.alertas.push({ t, l }), vagasCarregarDia: () => Promise.resolve(), renderReposicao: () => {},
    zErroAviso: (a, e) => a + ' ' + e.message,
    repTrocaGravar: () => { s.troca.push(1); return op.falhaGravar ? Promise.reject(new Error('banco caiu')) : Promise.resolve({}); },
    repTrocaJaFeitaTexto: () => '', repConexaoCaiu: () => false, REP_CONEXAO_CAIU_TROCA: '',
    repTrocaFeitaModal: () => s.modais.push({ t: 'troca' }),
    dxCreditoParaMarcar: () => ({ _id: 'fa-1', data: '2026-12-21' }), repLivresParaMarcar: () => 0,
    repAgendarVolta: () => { s.agendou.push(1); return op.falhaGravar ? Promise.reject(new Error('banco caiu')) : Promise.resolve(); },
    dxMudarRastro: () => {}, repMsgModal: (t, linhas) => s.modais.push({ t, linhas }), repNoDia: (d) => 'em ' + d,
    DASH_AUTO_MIN: 5, repPrazo: () => ({ dentro: false }), repPrazoTexto: () => '', repPrazoLinha: () => 'prazo',
    repMensagem: () => '', repTelDe: () => '', pelNome: (p) => p.n, fmtBR: (d) => d, fmtCent: (c) => 'R$ ' + c,
    dxLancarAvulso: () => { s.avulso.push(1); return Promise.resolve(true); },
    vagasAvisarAcima: (dia, quem, tipo, v, o) => { s.avisos.push({ dia, quem: (quem && quem.n) || quem, tipo, usadas: v.usadas, semAudit: !!(o && o.semAudit) }); return Promise.resolve(true); },
    vagasAcimaLinha: () => 'LINHA-ACIMA', vagasJaOcupa: () => !!op.jaOcupa, Date,
  };
  vm.createContext(ctx); vm.runInContext(DX, ctx);
  return { s, el, rodar: async () => { await ctx.dxConfirmar(); await esperaTudo(); } };
}
console.log('\nO Dia extra');
prova('reposição no dia lotado: marca sem perguntar, avisa a Márcia e a tela diz isso', async () => {
  const { s, el, rodar } = dx({ tipo: 'reposicao', cheio: true });
  await rodar();
  assert.strictEqual(s.perguntas.length, 0, 'reposição não pergunta');
  assert.strictEqual(s.agendou.length, 1, 'marcou');
  assert.deepStrictEqual(s.avisos, [{ dia: '2026-12-22', quem: 'Teste 01', tipo: 'reposicao', usadas: 5, semAudit: false }]);
  assert.ok(s.modais[0].linhas.includes('LINHA-ACIMA'), JSON.stringify(s.modais));
  assert.strictEqual(el.dxWarn.textContent, '');
});
prova('«Mudar o dia» para um dia lotado também marca e avisa', async () => {
  const { s, rodar } = dx({ tipo: 'reposicao', cheio: true, mudar: true });
  await rodar();
  assert.strictEqual(s.agendou.length, 1);
  assert.strictEqual(s.avisos.length, 1);
});
prova('troca no dia lotado: faz a troca e avisa a Márcia', async () => {
  const { s, rodar } = dx({ tipo: 'troca', cheio: true });
  await rodar();
  assert.strictEqual(s.troca.length, 1);
  assert.deepStrictEqual(s.avisos.map((a) => a.tipo), ['troca']);
});
prova('avulso no dia lotado: pergunta, lança e avisa (sem repetir o rastro, que já foi gravado)', async () => {
  const { s, rodar } = dx({ tipo: 'avulso', cheio: true });
  await rodar();
  assert.strictEqual(s.perguntas.length, 1);
  assert.match(s.perguntas[0].l.join(' '), /e a Márcia recebe um aviso\./);
  assert.strictEqual(s.avulso.length, 1);
  assert.deepStrictEqual(s.audit, ['vaga-acima-do-limite']);
  assert.deepStrictEqual(s.avisos.map((a) => [a.tipo, a.semAudit]), [['avulso', true]]);
});
prova('avulso: quem volta sem lançar não avisa ninguém', async () => {
  const { s, rodar } = dx({ tipo: 'avulso', cheio: true, resposta: false });
  await rodar();
  assert.strictEqual(s.avulso.length, 0);
  assert.strictEqual(s.avisos.length, 0);
});
prova('dia com vaga: nada de aviso nem linha a mais', async () => {
  for (const tipo of ['reposicao', 'troca', 'avulso']) {
    const { s, rodar } = dx({ tipo, cheio: false });
    await rodar();
    assert.strictEqual(s.avisos.length, 0, tipo);
    assert.ok(!JSON.stringify(s.modais).includes('LINHA-ACIMA'), tipo);
  }
});
prova('a troca que converte a reposição já marcada no mesmo dia não avisa à toa (o FILHOt já ocupava a vaga, A7)', async () => {
  for (const tipo of ['troca', 'reposicao']) {
    const { s, rodar } = dx({ tipo, cheio: true, jaOcupa: true });
    await rodar();
    assert.strictEqual(s.avisos.length, 0, tipo);
    assert.ok(!JSON.stringify(s.modais).includes('LINHA-ACIMA'), tipo);
  }
});
prova('a Gestão marca no dia lotado sem mandar aviso a si mesma', async () => {
  const { s, rodar } = dx({ tipo: 'reposicao', cheio: true, gestao: true });
  await rodar();
  assert.strictEqual(s.agendou.length, 1);
  assert.strictEqual(s.avisos.length, 0);
});
prova('a gravação que falha não manda aviso (nada foi marcado)', async () => {
  for (const tipo of ['reposicao', 'troca']) {
    const { s, rodar } = dx({ tipo, cheio: true, falhaGravar: true });
    await rodar();
    assert.strictEqual(s.avisos.length, 0, tipo);
  }
});

// ---- 4. Os Lançamentos do dia (avulso sem ficha) ---------------------------------------------------
function dash(op) {
  const s = { lancados: [], avisos: [], det: {} };
  const ctx = {
    alert: () => {}, zPergunta: () => Promise.resolve(op.resposta !== false),
    dashDetFalta: () => '', dashForaEhAvulso: () => true, dashForaValor: () => 'Teste 03/SRD (AVULSO · NÃO MATRICULADO)',
    dashDia: () => '2026-12-22', repBRdata: (d) => d,
    vagasDoDia: (d) => ({ dia: d, limite: 5, usadas: op.cheio ? 5 : 2, cheio: op.cheio, lido: true }),
    vagasPodeEncaixar: () => !!op.gestao, vagasNomesFrase: () => '', pessoaDoTurno: () => 'Consultora Teste',
    dashDet: (k) => (s.det[k] = s.det[k] || {}),
    dashLancar: (k, valor) => { s.lancados.push(valor); return op.falha ? false : (op.jaLancado ? undefined : Promise.resolve(true)); },
    audit: () => {}, renderDash: () => {}, vagasGarantirDias: () => {},
    vagasAvisarAcima: (dia, quem, tipo, v, o) => { s.avisos.push({ dia, quem, tipo, semAudit: !!(o && o.semAudit) }); return Promise.resolve(true); },
  };
  vm.createContext(ctx); vm.runInContext(DASH, ctx);
  return { s, rodar: async () => { await ctx.dashForaLancarSel('avulso'); await esperaTudo(); } };
}
console.log('\nOs Lançamentos do dia');
prova('avulso no dia lotado: lança e avisa a Márcia com o nome de quem chegou', async () => {
  const { s, rodar } = dash({ cheio: true });
  await rodar();
  assert.strictEqual(s.lancados.length, 1);
  assert.deepStrictEqual(s.avisos, [{ dia: '2026-12-22', quem: 'Teste 03/SRD', tipo: 'avulso', semAudit: true }]);
});
prova('dia com vaga, a Gestão, o «não» e a gravação que falha: sem aviso', async () => {
  for (const op of [{ cheio: false }, { cheio: true, gestao: true }, { cheio: true, resposta: false }, { cheio: true, falha: true }, { cheio: true, jaLancado: true }]) {
    const { s, rodar } = dash(op);
    await rodar();
    assert.strictEqual(s.avisos.length, 0, JSON.stringify(op));
  }
});

// ---- 5. A falta avisada com o dia de repor (repConfirmar) e os textos fixos --------------------------
console.log('\nA falta avisada e os textos fixos');
prova('a falta avisada guarda as vagas de ANTES de gravar e, com o dia lotado, marca, avisa e diz na tela', () => {
  assert.match(REPC, /diaLotado=false, vgAntes=null;\n    if\(volta\)\{ vgAntes=vagasDoDia\(volta\); diaLotado=!!\(vgAntes&&vgAntes\.lido&&vgAntes\.cheio\); \}/);
  const i = REPC.indexOf("if(diaLotado && voltaEfetiva && !vagasPodeEncaixar()){");
  const j = REPC.indexOf("if(!_mesmo()) repMsgModal('✅ Reposição lançada'");
  assert.ok(i > 0 && j > i, 'o aviso vem antes da confirmação na tela');
  const bloco = REPC.slice(i, j);
  assert.match(bloco, /vagasAvisarAcima\(voltaEfetiva, p, _troca\?'troca':'reposicao', vgAntes\);/);
  assert.match(bloco, /_este\.linhas\.push\(vagasAcimaLinha\(voltaEfetiva, vgAntes\)\);/);
  // o dia de repor continua entrando no dia lotado (nada zera o voltaEfetiva por estar lotado)
  assert.ok(!/diaLotado\)\s*\{?\s*voltaEfetiva=''/.test(REPC) && !/if\(diaLotado[^)]*\)\s*voltaEfetiva\s*=/.test(REPC));
});
prova('a frase da tela depois de marcar no dia lotado', () => {
  const ctx = { repBRdata: (d) => '22/12/2026' };
  vm.createContext(ctx);
  vm.runInContext(trecho('  function vagasAcimaLinha(dia, vg){', '\n  // Põe o `volta`'), ctx);
  assert.strictEqual(ctx.vagasAcimaLinha('2026-12-22', { usadas: 5, limite: 5 }),
    'O dia 22/12/2026 estava lotado (5 de 5): ficou marcado mesmo assim, e a Márcia recebe um aviso no grupo da Gestão.');
});
prova('a troca reaberta no dia lotado avisa a Márcia depois de reabrir, com as vagas de ANTES (A3)', () => {
  const T = trecho('  function trocaReabrirCartaz(dataISO, k, t, lotadoOk, vAntes){', '\n  // A vaga para reabrir');
  assert.match(T, /if\(r && r\.ok && lotadoOk && !vagasPodeEncaixar\(\)\) vagasAvisarAcima\(dataISO, nome, 'troca', vAntes\|\|vagasDoDia\(dataISO\), \{semAudit:true\}\);/);
  const A = trecho('  function trocaReabrirAbrir(dataISO, k){', '\n  function trocaReabrirCartaz(');
  assert.match(A, /return trocaReabrirCartaz\(dataISO, k, t, vdia\.livres<=0, vdia\);/);
  assert.match(A, /com o seu nome registrado'\+\(vagasPodeEncaixar\(\)\?'\.':', e a Márcia recebe um aviso\.'\)/);
});
prova('nenhum texto da tela manda pedir licença à Márcia para as 5 vagas do dia', () => {
  assert.ok(!html.includes('Acima de 5 vagas no dia, precisa da autorização da Márcia.'));
  assert.ok(!html.includes("vagas no dia, precisa da autorização da Márcia.'"));
  assert.ok(!html.includes('Acima disso o dia só recebe mais alguém com a <strong>autorização da Márcia</strong>'));
  assert.ok(html.includes('Acima de 5 vagas no dia: pode marcar. Atenção: avise a Márcia (o app manda o aviso).'));
});
prova('regras da casa nos textos novos: sem cão/cachorro/dono/funcionário e sem emoji', () => {
  const novos = [AVISO, ACIMA, 'Acima de 5 vagas no dia: pode marcar. Atenção: avise a Márcia (o app manda o aviso).'].join('\n');
  assert.ok(!/\b(cão|cães|cachorro|dono|funcionário)\b/i.test(novos));
  assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(ACIMA + AVISO));
});

// ---- 6. O dia ainda não lido e o FILHOt que já ocupa o dia (QA da 6.129, A4 e A7) -------------------
function depois(op) {
  const s = { avisos: [], leituras: 0 };
  let leu = 0;
  const ocup = (op.outros || []).map((n, i) => ({ nome: n, chave: 'k' + i })).concat(op.comEle ? [{ nome: 'Teste 01', chave: 'chave-teste-01' }] : []);
  const ctx = {
    pelKey: () => 'chave-teste-01', pelNome: (p) => p.n, pendBase: (n) => n, vagasNomeChave: (n) => String(n).toLowerCase(),
    vagasPodeEncaixar: () => !!op.gestao,
    vagasGarantirDias: () => { s.leituras++; leu++; return Promise.resolve(true); },
    vagasDoDia: (d) => ({ dia: d, limite: 5, lido: op.nuncaLe ? false : (leu >= (op.leAposLeituras || 1)), ocupantes: ocup }),
    vagasAvisarAcima: (dia, p, tipo, vg) => { s.avisos.push({ dia, tipo, usadas: vg.usadas, limite: vg.limite }); return Promise.resolve(true); },
    setTimeout: (f) => setTimeout(f, 0), Promise,
  };
  vm.createContext(ctx);
  vm.runInContext(trecho('  function vagasJaOcupa(vg, p){', '\n  // Põe o `volta`'), ctx);
  return { s, ctx };
}
console.log('\nO dia ainda não lido e quem já ocupa o dia');
prova('dia não lido na hora de gravar: lê depois e, com 5 outros no dia, avisa a Márcia (5 de 5 antes)', async () => {
  const { s, ctx } = depois({ outros: ['A', 'B', 'C', 'D', 'E'], comEle: true });
  await ctx.vagasAvisarAcimaDepois('2026-12-22', { n: 'Teste 01' }, 'reposicao');
  assert.deepStrictEqual(s.avisos, [{ dia: '2026-12-22', tipo: 'reposicao', usadas: 5, limite: 5 }]);
});
prova('dia não lido: com 4 outros (ele é o 5º), não avisa', async () => {
  const { s, ctx } = depois({ outros: ['A', 'B', 'C', 'D'], comEle: true });
  await ctx.vagasAvisarAcimaDepois('2026-12-22', { n: 'Teste 01' }, 'reposicao');
  assert.strictEqual(s.avisos.length, 0);
});
prova('dia não lido: a primeira leitura não chegou, tenta mais uma vez e avisa; nunca chega, não avisa e não quebra', async () => {
  const a = depois({ outros: ['A', 'B', 'C', 'D', 'E', 'F'], leAposLeituras: 2 });
  await a.ctx.vagasAvisarAcimaDepois('2026-12-22', { n: 'Teste 01' }, 'troca');
  assert.deepStrictEqual(a.s.avisos.map((x) => [x.tipo, x.usadas]), [['troca', 6]]);
  assert.strictEqual(a.s.leituras, 2);
  const b = depois({ outros: ['A', 'B', 'C', 'D', 'E'], nuncaLe: true });
  assert.strictEqual(await b.ctx.vagasAvisarAcimaDepois('2026-12-22', { n: 'Teste 01' }, 'reposicao'), false);
  assert.strictEqual(b.s.avisos.length, 0);
  assert.strictEqual(b.s.leituras, 2, 'tenta no máximo duas vezes');
});
prova('dia não lido: a Gestão não manda aviso a si mesma', async () => {
  const { s, ctx } = depois({ outros: ['A', 'B', 'C', 'D', 'E'], gestao: true });
  await ctx.vagasAvisarAcimaDepois('2026-12-22', { n: 'Teste 01' }, 'reposicao');
  assert.strictEqual(s.avisos.length, 0);
});
prova('«já ocupa o dia»: pela chave da ficha ou pelo nome; outro FILHOt não conta', () => {
  const { ctx } = depois({});
  assert.strictEqual(ctx.vagasJaOcupa({ ocupantes: [{ chave: 'chave-teste-01' }] }, { n: 'Teste 01' }), true);
  assert.strictEqual(ctx.vagasJaOcupa({ ocupantes: [{ chave: 'teste 01' }] }, { n: 'Teste 01' }), true);
  assert.strictEqual(ctx.vagasJaOcupa({ ocupantes: [{ chave: 'k1' }, { chave: 'teste 02' }] }, { n: 'Teste 01' }), false);
  assert.strictEqual(ctx.vagasJaOcupa(null, { n: 'Teste 01' }), false);
});

// ---- 7. A porta principal: «+ Falta» com o dia de repor (repConfirmar), rodando de verdade (A2) ------
function rep(op) {
  op = op || {};
  const s = { gravados: [], avisos: [], depois: [], pedidos: [], modais: [] };
  const el = {
    repWarn: { textContent: '' }, repObs: { value: '' }, repVolta: { value: '2026-12-22' }, repData: { value: '2026-12-18' },
  };
  const btn = { disabled: false, textContent: '' };
  const vg = { dia: '2026-12-22', limite: 5, usadas: op.cheio ? 5 : 2, cheio: !!op.cheio, lido: op.lido !== false, ocupantes: [] };
  const ctx = {
    document: { getElementById: (id) => el[id] || null, querySelector: () => btn },
    repPelSel: { n: 'Teste 01', tutor: 'Tutor Teste' }, repMotivoAtual: 'doente', repModoAtual: 'dia', repAlgunsDatas: [],
    REP_FER_LENDO: false, REP_FER_ESPERA: '', REPO_LIDO: true, repExtratoEsperaTexto: () => '',
    repHojeISO: () => '2026-12-18', repFeriadoDiaRepor: () => '', repFeriadoSemReposicao: () => '',
    vagasDoDia: () => vg, repVoltaOcupada: () => null, repVoltaOcupadaTexto: () => '',
    REP_FILA: [], REP_ACUM: [], REP_PRINCIPAL: null, repIrmaosMarcados: () => [], repIrmaoBarreira: () => '',
    REP_LANCANDO: false, REP_LANC_GER: 1, repBotaoRotulo: () => 'Lançar reposição', REP_CORRIGE_LOTE: null,
    repBRdata: (d) => d, repOrigemFechadaPorque: () => '', repCreditoVivoNaData: () => false, repFaltaJaLancadaTexto: () => '',
    repTrocaCabe: () => !!op.troca, pessoaDoTurno: () => 'Consultora Teste', quemSou: () => 'x',
    repSaldoReposicao: () => 1, repLancamentos: () => [], repFaltaChave: (d) => 'fa-' + d,
    repGravar: (p, r) => { s.gravados.push(r); return Promise.resolve({ committed: true, key: 'fa-' + r.data }); },
    repRecusasConferir: () => Promise.resolve(), repVoltaRecusadaTexto: () => '', repJaLancadaTexto: () => '',
    zAlertao: (t, l) => s.modais.push({ t, l }), repFilaFalhou: () => {}, audit: () => {}, pelNome: (p) => p.n,
    REP_MOTIVOS: { doente: 'doente' }, repAuditDiaDele: () => {}, repFechar: () => {}, banhoFaltaAgendar: () => {},
    dcDataKey: () => '2026-12-18', pendFaltaAvisadaVarrer: () => {}, dcKey: () => 'k', _logFalhaGrav: () => {},
    vagasPedir: () => { s.pedidos.push(1); return Promise.resolve(); }, zErroFrase: (x) => String(x), zErroMotivo: () => '',
    repTelDe: () => '', repEhFemea: () => false, repPrazoLinha: () => 'prazo', repParteJaLancadaTexto: () => '', repDataComSemana: (d) => d,
    vagasPodeEncaixar: () => !!op.gestao,
    vagasAvisarAcima: (dia, p, tipo, v) => { s.avisos.push({ dia, tipo, usadas: v.usadas }); return Promise.resolve(true); },
    vagasAvisarAcimaDepois: (dia, p, tipo) => { s.depois.push({ dia, tipo }); return Promise.resolve(false); },
    vagasAcimaLinha: () => 'LINHA-ACIMA',
    repMsgModal: (t, l) => s.modais.push({ t, l }), repMensagem: () => '', repFilaProximo: () => {}, repFilaMostrar: () => {},
    renderReposicao: () => {}, setTimeout: () => 0, repConexaoCaiu: () => false, zErroGrav: () => '', zErroTipo: () => '',
    Date, Promise,
  };
  vm.createContext(ctx); vm.runInContext(REPC, ctx);
  return { s, el, ctx, rodar: async () => { ctx.repConfirmar({}); await esperaTudo(); } };
}
console.log('\nA porta principal: «+ Falta» com o dia de repor');
prova('dia de repor lotado (5 de 5): GRAVA com o dia marcado, avisa a Márcia UMA vez e a tela não manda pedir licença', async () => {
  const { s, el, ctx, rodar } = rep({ cheio: true });
  await rodar();
  assert.strictEqual(s.gravados.length, 1, 'gravou: ' + el.repWarn.textContent);
  assert.strictEqual(s.gravados[0].volta, '2026-12-22', 'o dia de repor entrou');
  assert.deepStrictEqual(s.avisos, [{ dia: '2026-12-22', tipo: 'reposicao', usadas: 5 }]);
  assert.strictEqual(s.pedidos.length, 0, 'não fica pedido de encaixe parado esperando a Márcia');
  assert.strictEqual(el.repWarn.textContent, '');
  const linhas = (ctx.REP_ACUM[0] || {}).linhas || [];
  assert.ok(linhas.includes('LINHA-ACIMA'), JSON.stringify(linhas));
  assert.ok(!/peça|LOTADO, então ele NÃO ficou agendado|pedido de encaixe/i.test(linhas.join(' ')), JSON.stringify(linhas));
});
prova('troca (o dia que sai é dele) para um dia lotado: grava a troca e avisa como troca', async () => {
  const { s, rodar } = rep({ cheio: true, troca: true });
  await rodar();
  assert.strictEqual(s.gravados.length, 1);
  assert.ok(s.gravados[0].troca && s.gravados[0].troca.para === '2026-12-22');
  assert.deepStrictEqual(s.avisos.map((a) => a.tipo), ['troca']);
});
prova('dia com vaga e a Gestão no dia lotado: grava, sem aviso', async () => {
  for (const op of [{ cheio: false }, { cheio: true, gestao: true }]) {
    const { s, rodar } = rep(op);
    await rodar();
    assert.strictEqual(s.gravados.length, 1, JSON.stringify(op));
    assert.strictEqual(s.avisos.length + s.depois.length, 0, JSON.stringify(op));
  }
});
prova('dia de repor ainda não lido: grava na hora e confere as vagas depois (sem segurar ninguém)', async () => {
  const { s, el, rodar } = rep({ cheio: true, lido: false });
  await rodar();
  assert.strictEqual(s.gravados.length, 1, el.repWarn.textContent);
  assert.strictEqual(s.gravados[0].volta, '2026-12-22');
  assert.strictEqual(s.avisos.length, 0, 'sem a leitura, não afirma que estava lotado');
  assert.deepStrictEqual(s.depois, [{ dia: '2026-12-22', tipo: 'reposicao' }]);
});

fila.then(() => {
  console.log('\nvagas-aviso-marcia207: ' + ok + ' de ' + (ok + falhas.length) + ' provas passaram');
  if (falhas.length) { console.log(falhas.join('\n')); process.exit(1); }
});

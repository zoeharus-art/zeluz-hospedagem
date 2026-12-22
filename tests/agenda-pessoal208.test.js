// Pessoal da Márcia (Adriana, 21/dez/2026): a Márcia marca «Pessoal» na própria agenda e isso
// trava a recepção de marcar avaliação ou entrevista naquele horário; o app dela abre na Agenda.
'use strict';
const watchdog = setTimeout(() => { console.error('Teste assíncrono não terminou em 5 segundos'); process.exit(1); }, 5000);
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const X = require('../auaulandia/agenda-marcia/pessoal.js');
const P = require('../auaulandia/agenda-marcia/painel.js');
const raizRepo = path.join(__dirname, '..');
const dia = '2026-12-22';
const tick = () => new Promise(r => setImmediate(r));
let falhas = 0, passou = 0;
async function t(nome, fn) { try { await fn(); passou++; console.log('ok  ' + nome); } catch (e) { falhas++; console.log('FALHOU ' + nome + '\n   ' + (e && e.message)); } }

const blocoAlmoco = { id: 'p1', dia, tipo: 'pessoal', inicio: '12:00', fim: '13:30', diaTodo: false, quem: 'Márcia · Gestora', cancelado: false };

// ---------- regras puras ----------
async function regras() {
  await t('bloqueio: começo trava, fim libera', () => {
    assert.equal(X.bloqueio([blocoAlmoco], '12:00').id, 'p1');
    assert.equal(X.bloqueio([blocoAlmoco], '13:29').id, 'p1');
    assert.equal(X.bloqueio([blocoAlmoco], '13:30'), null);
    assert.equal(X.bloqueio([blocoAlmoco], '11:59'), null);
  });
  await t('bloqueio: cancelado não trava; dia todo trava qualquer hora', () => {
    assert.equal(X.bloqueio([Object.assign({}, blocoAlmoco, { cancelado: true })], '12:30'), null);
    assert.ok(X.bloqueio([{ id: 'p2', inicio: '00:00', fim: '23:59', diaTodo: true, cancelado: false }], '07:15'));
  });
  await t('mensagem diz o intervalo e manda escolher outro horário', () => {
    assert.equal(X.mensagemBloqueio(blocoAlmoco), 'Das 12:00 às 13:30 a Márcia está ocupada (Pessoal). Escolha outro horário.');
    assert.match(X.mensagemBloqueio({ diaTodo: true }), /o dia todo/);
  });
  await t('validar: fim depois do início; dia todo dispensa horário', () => {
    assert.equal(X.validar({ inicio: '14:00', fim: '13:00' }).valido, false);
    assert.equal(X.validar({ inicio: '', fim: '13:00' }).valido, false);
    assert.deepEqual(X.validar({ inicio: '14:00', fim: '16:00' }).valor, { diaTodo: false, inicio: '14:00', fim: '16:00' });
    assert.deepEqual(X.validar({ diaTodo: true }).valor, { diaTodo: true, inicio: '00:00', fim: '23:59' });
  });
  await t('choques: só agendamento ativo que começa dentro do intervalo', () => {
    const ag = [{ hora: '12:30', nome: 'A' }, { hora: '13:30', nome: 'B' }, { hora: '12:45', nome: 'C', cancelada: true }];
    assert.deepEqual(X.choques(ag, '12:00', '13:30', false).map(a => a.nome), ['A']);
  });
  await t('lista ignora registro torto e ordena pelo início', () => {
    const l = X.lista(dia, { b: { inicio: '16:00', fim: '18:00' }, a: { inicio: '08:00', fim: '09:00' }, ruim: { inicio: '10:00', fim: '09:00' }, 'x/y': { inicio: '10:00', fim: '11:00' } });
    assert.deepEqual(l.map(x => x.id), ['a', 'b']);
  });
}

// ---------- módulo com banco falso ----------
function bancoFalso() {
  const dados = {};
  return { dados, ref(p) { return { set(v) { dados[p] = JSON.parse(JSON.stringify(v)); return Promise.resolve(); }, on(_, cb) { cb({ val: () => null }); }, off() {}, once() { return Promise.resolve({ val: () => null }); }, orderByKey() { return this; }, startAt() { return this; }, endAt() { return this; } }; } };
}
async function modulo() {
  await t('marcar grava intervalo, quem e quando no caminho do dia', async () => {
    const db = bancoFalso();
    const m = X.criar({ db, pode: () => true, podeMarcar: () => true, autor: () => ({ id: 'marcia', nome: 'Márcia · Gestora' }), agora: () => Date.UTC(2026, 11, 22, 15, 0) });
    const it = await m.marcar({ dia, inicio: '12:00', fim: '13:30' });
    const chave = Object.keys(db.dados)[0];
    assert.ok(chave.startsWith('daycare/agenda-marcia/pessoal/' + dia + '/p'));
    const reg = db.dados[chave];
    assert.equal(reg.inicio, '12:00'); assert.equal(reg.fim, '13:30'); assert.equal(reg.autorId, 'marcia'); assert.equal(reg.autorNome, 'Márcia · Gestora');
    assert.match(reg.quando, /^22\/12\/2026,? 12:00$/);
    assert.equal(it.tipo, 'pessoal');
    await m.cancelar({ dia, id: it.id });
    assert.equal(db.dados['daycare/agenda-marcia/pessoal/' + dia + '/' + it.id + '/cancelado'].quem, 'Márcia · Gestora');
  });
  await t('quem não é Gestão não marca nem cancela', async () => {
    const db = bancoFalso();
    const m = X.criar({ db, pode: () => true, podeMarcar: () => false, autor: () => ({ id: 'rec', nome: 'Recepção' }) });
    await assert.rejects(m.marcar({ dia, inicio: '12:00', fim: '13:00' }), /SEM_PERMISSAO/);
    await assert.rejects(m.cancelar({ dia, id: 'p1' }), /SEM_PERMISSAO/);
    assert.equal(Object.keys(db.dados).length, 0);
  });
}

// ---------- painel ----------
function raiz() { return { innerHTML: '', handlers: {}, addEventListener(k, v) { this.handlers[k] = v; }, removeEventListener() {}, contains() { return true; }, querySelector() { return null; }, querySelectorAll() { return []; } }; }
function form(id, v) { return { closest() { return this; }, getAttribute() { return id; }, querySelector(sel) { const m = sel.match(/name="(.+)"/), n = m && m[1]; return n && Object.hasOwn(v, n) ? { value: v[n], checked: v[n] === true } : null; } }; }
function botao(acao) { return { target: { closest(sel) { return sel === '[data-am-pessoal]' ? { getAttribute: () => acao } : null; } } }; }
function campo(nome, valor, tipo) { return { type: tipo || 'input', target: { hasAttribute: n => n === 'data-am-pessoal-campo', getAttribute: () => nome, value: valor, checked: valor === true, closest: () => null } }; }
const entrevista = { id: 'entrevista:e1', dia, tipo: 'entrevista', nome: 'Joana', vaga: 'Monitora', telefone: '+5531900000000', hora: '12:30', revisao: 1, fingerprint: 'f1', estado: 'ativa' };
function montar(gestao, itensPessoal, salvos, marcados, estado) {
  const r = raiz();
  const fonte = Object.assign({}, X, {
    observar(d, cb) { cb({ dia: d, estado: estado || 'pronto', itens: estado === 'falha' ? [] : itensPessoal }); return () => {}; },
    observarMes(m, cb) { cb({ mes: m, estado: 'pronto', dias: { [dia]: true } }); return () => {}; },
    consultar() { return Promise.resolve(itensPessoal); },
    marcar(c) { marcados.push(c); return Promise.resolve({}); },
    cancelar(c) { marcados.push(Object.assign({ cancelar: true }, c)); return Promise.resolve({ ok: true }); },
    podeMarcar: () => gestao,
  });
  P.montar(r, { podeEntrevista: true, dia, carregar: () => Promise.resolve({ dia, estado: 'pronto', itens: [entrevista] }), salvar: c => { salvos.push(c); return Promise.reject(new Error('teste')); }, pessoal: fonte });
  return r;
}
const novaEntrevista = h => form('novo', { tipo: 'entrevista', nome: 'Candidata fictícia', vaga: 'Recepção', telefone: '(31) 90000-0000', hora: h });
async function painel() {
  await t('recepção vê o Pessoal, sem botões de marcar ou cancelar', async () => {
    const r = montar(false, [blocoAlmoco], [], []); await tick();
    assert.match(r.innerHTML, /Pessoal da Márcia/);
    assert.match(r.innerHTML, /12:00 às 13:30/);
    assert.match(r.innerHTML, /am208__linha/);
    assert.doesNotMatch(r.innerHTML, /Marcar Pessoal/);
    assert.doesNotMatch(r.innerHTML, /data-am-pessoal="cancelar:/);
  });
  await t('recepção não agenda dentro do Pessoal e nada é salvo', async () => {
    const salvos = [], r = montar(false, [blocoAlmoco], salvos, []); await tick();
    r.handlers.submit({ target: novaEntrevista('12:45'), preventDefault() {} }); await tick();
    assert.equal(salvos.length, 0);
    assert.match(r.innerHTML, /Das 12:00 às 13:30 a Márcia está ocupada \(Pessoal\)\. Escolha outro horário\./);
  });
  await t('Pessoal que não carregou: a recepção não agenda (falha fechada)', async () => {
    const salvos = [], r = montar(false, [blocoAlmoco], salvos, [], 'falha'); await tick();
    r.handlers.submit({ target: novaEntrevista('09:00'), preventDefault() {} }); await tick();
    assert.equal(salvos.length, 0);
    assert.match(r.innerHTML, /O Pessoal da Márcia ainda não carregou/);
  });
  await t('desfazer cancelamento dentro do Pessoal também é barrado', async () => {
    const salvos = [], r = raiz();
    const cancelada = Object.assign({}, entrevista, { id: 'entrevista:e2', hora: '12:15', estado: 'cancelada', cancelada: true, cancelamento: { ativo: true, motivo: 'x', quem: 'Equipe', quando: '21/12/2026' } });
    const fonte = Object.assign({}, X, { observar(d, cb) { cb({ dia: d, estado: 'pronto', itens: [blocoAlmoco] }); return () => {}; }, observarMes() { return () => {}; }, podeMarcar: () => false });
    P.montar(r, { podeEntrevista: true, dia, carregar: () => Promise.resolve({ dia, estado: 'pronto', itens: [cancelada] }), salvar: c => { salvos.push(c); return Promise.reject(new Error('teste')); }, pessoal: fonte });
    await tick();
    r.handlers.click({ target: { closest(sel) { return sel.indexOf('data-am-reativar') >= 0 ? { hasAttribute: n => n === 'data-am-reativar', getAttribute: () => 'entrevista:e2' } : null; } } }); await tick();
    assert.equal(salvos.length, 0);
    assert.match(r.innerHTML, /Das 12:00 às 13:30 a Márcia está ocupada/);
  });
  await t('recepção agenda fora do Pessoal (13:30 já está livre)', async () => {
    const salvos = [], r = montar(false, [blocoAlmoco], salvos, []); await tick();
    r.handlers.submit({ target: novaEntrevista('13:30'), preventDefault() {} }); await tick();
    assert.equal(salvos.length, 1);
    assert.equal(salvos[0].avaliacao.hora, '13:30');
  });
  await t('a Gestão agenda por cima do próprio Pessoal', async () => {
    const salvos = [], r = montar(true, [blocoAlmoco], salvos, []); await tick();
    r.handlers.submit({ target: novaEntrevista('12:45'), preventDefault() {} }); await tick();
    assert.equal(salvos.length, 1);
  });
  await t('Gestão marca Pessoal; por cima de agendamento pergunta antes', async () => {
    const marcados = [], r = montar(true, [], [], marcados); await tick();
    assert.match(r.innerHTML, /\+ Marcar Pessoal/);
    r.handlers.click(botao('abrir'));
    assert.match(r.innerHTML, /Salvar Pessoal/);
    r.handlers.input(campo('inicio', '12:00'));
    r.handlers.input(campo('fim', '13:00'));
    r.handlers.click(botao('salvar'));
    assert.equal(marcados.length, 0);
    assert.match(r.innerHTML, /Nesse horário já está marcado: 12:30 · Entrevista · Joana/);
    r.handlers.click(botao('mesmo-assim')); await tick();
    assert.deepEqual(marcados, [{ dia, diaTodo: false, inicio: '12:00', fim: '13:00' }]);
    assert.doesNotMatch(r.innerHTML, /Salvar Pessoal/);
  });
  await t('Gestão: fim antes do início não salva', async () => {
    const marcados = [], r = montar(true, [], [], marcados); await tick();
    r.handlers.click(botao('abrir'));
    r.handlers.input(campo('inicio', '15:00'));
    r.handlers.input(campo('fim', '14:00'));
    r.handlers.click(botao('salvar'));
    assert.equal(marcados.length, 0);
    assert.match(r.innerHTML, /O fim precisa ser depois do início\./);
  });
  await t('Gestão: o dia todo também pergunta se já há agendamento', async () => {
    const marcados = [], r = montar(true, [], [], marcados); await tick();
    r.handlers.click(botao('abrir'));
    r.handlers.change(campo('diaTodo', true, 'change'));
    assert.match(r.innerHTML, /type="checkbox" data-am-pessoal-campo="diaTodo" checked/);
    r.handlers.click(botao('salvar'));
    assert.match(r.innerHTML, /Marcar mesmo assim/);
    r.handlers.click(botao('mesmo-assim')); await tick();
    assert.deepEqual(marcados, [{ dia, diaTodo: true, inicio: '00:00', fim: '23:59' }]);
  });
  await t('Gestão cancela com pergunta dentro da tela', async () => {
    const marcados = [], r = montar(true, [blocoAlmoco], [], marcados); await tick();
    r.handlers.click(botao('cancelar:p1'));
    assert.match(r.innerHTML, /Cancelar este Pessoal\?/);
    r.handlers.click(botao('cancelar-nao'));
    assert.equal(marcados.length, 0);
    r.handlers.click(botao('cancelar:p1'));
    r.handlers.click(botao('cancelar-sim:p1')); await tick();
    assert.deepEqual(marcados, [{ cancelar: true, dia, id: 'p1' }]);
  });
  await t('dia com Pessoal ganha o pontinho no calendário', async () => {
    const r = montar(false, [blocoAlmoco], [], []); await tick();
    assert.match(r.innerHTML, /data-am-dia="2026-12-22" aria-label="[^"]*tem agendamento"/);
  });
  await t('sem o módulo, o painel continua igual (sem card)', async () => {
    const r = raiz();
    P.montar(r, { dia, carregar: () => Promise.resolve({ dia, estado: 'pronto', itens: [] }) }); await tick();
    assert.doesNotMatch(r.innerHTML, /Pessoal da Márcia/);
  });
}

// ---------- tela inicial e publicação ----------
async function app() {
  const html = fs.readFileSync(path.join(raizRepo, 'auaulandia/index.html'), 'utf8');
  await t('a Márcia abre na Agenda Márcia; a Adriana continua no Início', () => {
    const i = html.indexOf('function telaInicialDe(u){'), f = html.indexOf('\n  }', i);
    const ctx = {}; vm.runInNewContext(html.slice(i, f + 4) + ';this.fn=telaInicialDe;', ctx);
    assert.equal(ctx.fn({ id: 'marcia', role: 'gestao' }), 'agendamarcia');
    assert.equal(ctx.fn({ id: 'adriana', role: 'gestao' }), 'inicio');
    assert.equal(ctx.fn({ id: 'x', role: 'consultora' }), 'renovacao');
  });
  await t('o app carrega pessoal.js antes do app.js da agenda e o site publica o arquivo', () => {
    const a = html.indexOf('src="agenda-marcia/pessoal.js'), b = html.indexOf('src="agenda-marcia/app.js');
    assert.ok(a > 0 && b > a);
    const lista = fs.readFileSync(path.join(raizRepo, '.github/site-permitidos.txt'), 'utf8');
    assert.match(lista, /^auaulandia\/agenda-marcia\/pessoal\.js\r?$/m);
  });
  await t('o app.js entrega o Pessoal ao painel e só a Gestão/Diretoria marca', () => {
    const src = fs.readFileSync(path.join(raizRepo, 'auaulandia/agenda-marcia/app.js'), 'utf8');
    assert.match(src, /pessoal:root\.ZeluzAgendaMarciaPessoal/);
    assert.match(src, /\['gestao','diretoria'\]\.indexOf/);
    assert.match(src, /pessoal:pes\?Object\.assign\(\{\},op\.pessoal,pes\):null/);
  });
}

(async () => {
  await regras(); await modulo(); await painel(); await app();
  clearTimeout(watchdog);
  console.log('\n' + passou + ' passaram, ' + falhas + ' falharam');
  process.exit(falhas ? 1 : 0);
})();

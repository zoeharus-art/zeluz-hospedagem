'use strict';
/*
 * PROVA: a plantonista marca a refeição de quem está na casa e refaz o relatório que passou (Adriana, 09/dez/2026).
 *
 * «Vai marcar alimentação e aparece essa mensagem. Que conferência é essa? Já foi conferido!»
 * «Ao salvar conseguir revisar e refazer justificando. Às vezes a pessoa marca errado e precisa de refazer e não consegue.»
 *
 * - Saída hoje com «jantar: não» no último dia: a ficha não cobra o jantar; se ele ficou e comeu, pergunta uma vez e grava.
 * - Check-in incompleto e pernoite sem check-in de hotel: marca direto, com o motivo à vista.
 * - Relatório salvo: «Revisar e refazer», pelo login de quem passou, com o motivo e a versão anterior guardada.
 *   Linha de remédio continua com a Gestão; a pergunta de remédio que sumiu da tela não conta como mudança.
 *
 * App real no Chromium, sem rede; o banco é de mentira (memória). Dados inventados.
 * Uso:  node tests/plantao-refeicao-refazer204.test.js
 */
const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');

const RAIZ = path.join(__dirname, '..', 'auaulandia');
const APP = path.join(RAIZ, 'index.html');
const R = require(path.join(RAIZ, 'refeicoes-do-dia.js'));
let ok = 0; const falhas = [];
async function prova(nome, fn) {
  try { await fn(); ok++; console.log('  ✓ ' + nome); }
  catch (e) { falhas.push(nome + ' — ' + e.message); console.log('  ✗ ' + nome + '\n      ' + e.message); }
}

// Dentro da página: banco em memória com leitura, escrita e transação.
function instalar() {
  window.__banco = {};
  const ps = (c) => c.split('/').filter(Boolean);
  const ler = (c) => ps(c).reduce((o, k) => (o && o[k] !== undefined ? o[k] : null), window.__banco);
  const por = (c, v) => { const a = ps(c); let o = window.__banco; a.slice(0, -1).forEach((k) => { o = (o[k] = o[k] || {}); }); if (v === null) delete o[a[a.length - 1]]; else o[a[a.length - 1]] = JSON.parse(JSON.stringify(v)); };
  const foto = (c) => ({ val: () => { const v = ler(c); return v === null ? null : JSON.parse(JSON.stringify(v)); }, exists: () => ler(c) !== null, forEach() {} });
  let n = 0;
  const ref = (c) => { const x = { once: () => Promise.resolve(foto(c)), on() { return () => {}; }, off() {}, child: (k) => ref(c + '/' + k),
    set: (v) => { por(c, v); return Promise.resolve(); }, remove: () => { por(c, null); return Promise.resolve(); },
    update: (u) => { Object.keys(u).forEach((k) => por(c + '/' + k, u[k])); return Promise.resolve(); },
    push: (v) => { const k = 'p' + (++n); if (v !== undefined) por(c + '/' + k, v); const r = Promise.resolve({ key: k }); r.key = k; return r; },
    transaction: (f) => { const r = f(foto(c).val()); if (r !== undefined) por(c, r); return Promise.resolve({ committed: r !== undefined, snapshot: foto(c) }); },
    orderByKey: () => x, orderByChild: () => x, startAt: () => x, endAt: () => x, equalTo: () => x, limitToLast: () => x, limitToFirst: () => x }; return x; };
  DB = { ref: (c) => ref(c || '') };
  window.__ler = ler;
  window.__avisos = []; window.alert = (t) => { window.__avisos.push(String(t)); };
  window.__txt = (el) => (el ? el.innerText.replace(/\s+/g, ' ').trim() : '');
  window.__espera = (ms) => new Promise((r) => setTimeout(r, ms || 60));
}

async function abrir(b, login) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  await p.route(/^https?:/, (r) => r.abort());
  await p.goto('file:///' + APP.replace(/\\/g, '/'));
  await p.waitForTimeout(700);
  await p.evaluate(instalar);
  await p.evaluate((u) => {
    sessionStorage.setItem('zeluz_login', JSON.stringify(u)); aplicarLogin(u);
    ZeluzPlantaoTurno.turno = function () { return 'noturno'; }; document.body.dataset.plantaoTurno = 'noturno';
    const hoje = cafeDataKey(), mais = (n) => orcMaisDias(hoje, n), dj = plRefDia('jantar');
    const alim = (x) => Object.assign({ unidade: 'gramas', marca: 'Ração do Teste', obs: '', entrada: { cafe: false, almoco: true, jantar: true }, saida: { cafe: true, almoco: true, jantar: false },
      refs: { fixas: { cafe: { on: true, racao: '20' }, almoco: { on: true, racao: '30' }, jantar: { on: true, racao: '25' } } } }, x || {});
    const est = (nome, x, a) => Object.assign({ nome, tutor: 'Tutora Teste', raca: 'SRD', refKey: nome.toLowerCase() + '__tutora teste', status: 'ativa', entrada: mais(-4), saida: mais(4), ficha: { alim: alim(a) } }, x || {});
    _cfIndexarEstadias({ e1: est('Teste 01', { saida: dj }), e2: est('Teste 02'), e3: est('Teste 03', { entrada: dj }, { entrada: null }) });
    hospedes = ['Teste 01', 'Teste 02', 'Teste 03', 'Teste 04'].map((n) => ({ nome: n, tutor: 'Tutora Teste', raca: 'SRD', refKey: n.toLowerCase() + '__tutora teste', ini: 'T', cor: '#234D67', hospede: n !== 'Teste 04', pernoite: n === 'Teste 04' }));
    const t = Date.now();
    cafeLeitura = { dia: hoje, geracao: 99, cafe: 'ok', turno: 'ok', promessa: null, atualizadoEm: t + 9e6 }; cafeMarcas = {};
    ['almoco', 'jantar'].forEach((x) => { PL_REF[x].leitura = { dia: plRefDia(x), ger: 99, estado: 'ok', promessa: null, em: t + 9e6 }; PL_REF[x].marcas = {}; });
    REF_DC.dia = hoje; REF_DC.estado = 'ok'; REF_DC.em = t + 9e6; REF_DC.promessa = null; REF_DC.almoco2 = {}; REF_DC.marcas = {};
    window.__ficha = (nome) => { const i = hospedes.findIndex((h) => h.nome === nome); abrirPlantao(i); refHojePintar(); const c = document.getElementById('tp-alim'); c.classList.remove('collapsed'); const f = document.getElementById('refHojeFicha');
      return { t: __txt(f), pisca: f.querySelectorAll('.ref-pisca').length, topico: __txt(c.querySelector('.tp-sub')), botoes: [...f.querySelectorAll('.seg button')].map(__txt) }; };
    window.__marca = (nome) => { const h = hospedes.find((x) => x.nome === nome); return __ler('auaulandia/jantar/' + plRefDia('jantar') + '/' + cafeKey(h)); };
    window.__cartaz = () => [...document.querySelectorAll('button')].filter((x) => /^(Marcar assim mesmo|Não marcar)$/.test(__txt(x)));
  }, login);
  return p;
}

(async () => {
  const b = await chromium.launch();

  console.log('A refeição');
  await prova('núcleo: a refeição dispensada no check-in não conta como falta na faixa', () => {
    const r = R.juntar({ cafe: { estado: 'tudo' }, almocoPlantao: { estado: 'tudo' } });
    assert.deepStrictEqual(R.faixa(r, 'noturno', { jantar: true }), { texto: 'HOJE: café ok · almoço ok · jantar não tem hoje', classe: 'ok' });
    assert.strictEqual(R.faixa(r, 'noturno').classe, 'falta');
  });
  const p = await abrir(b, { role: 'plantonista', nome: 'Plantonista', pessoa: 'Paula Teste' });
  await prova('saída hoje sem jantar: a ficha explica, mostra a porção e não cobra', async () => {
    const f = await p.evaluate(() => __ficha('Teste 01'));
    assert.ok(/Teste 01 não tem jantar hoje/.test(f.t) && /25 g de ração/.test(f.t) && /Não precisa marcar/.test(f.t), f.t);
    assert.ok(!/AGORA|Falta marcar/.test(f.t) && f.pisca === 0, f.t);
    assert.ok(/sem jantar hoje/.test(f.topico), f.topico);
  });
  await prova('ele ficou e comeu: pergunta uma vez e grava com o nome de quem marcou', async () => {
    const r = await p.evaluate(async () => { __ficha('Teste 01'); fichaRefMarcar('jantar', 'tudo'); await __espera(); const antes = __marca('Teste 01'), bt = __cartaz().map(__txt);
      __cartaz().find((x) => /assim mesmo/.test(__txt(x))).click(); await __espera(); return { antes, bt, m: __marca('Teste 01'), avisos: __avisos.slice(), t: __txt(document.getElementById('refHojeFicha')) }; });
    assert.strictEqual(r.antes, null); assert.deepStrictEqual(r.bt.sort(), ['Marcar assim mesmo', 'Não marcar']);
    assert.deepStrictEqual([r.m.estado, r.m.quem], ['tudo', 'Paula Teste']); assert.deepStrictEqual(r.avisos, []);
    assert.ok(/Marcado por Paula Teste/.test(r.t), r.t);
  });
  await prova('marcou errado: a segunda resposta troca sem perguntar de novo e guarda a anterior', async () => {
    const r = await p.evaluate(async () => { fichaRefMarcar('jantar', 'metade'); await __espera(); return { c: __cartaz().length, m: __marca('Teste 01') }; });
    assert.strictEqual(r.c, 0); assert.strictEqual(r.m.estado, 'metade'); assert.strictEqual(r.m.antes.estado, 'tudo');
  });
  await prova('«Não marcar» não grava nada', async () => {
    const r = await p.evaluate(async () => { PL_REF.jantar.marcas = {}; window.__banco = {}; __ficha('Teste 01'); fichaRefMarcar('jantar', 'nao'); await __espera(); __cartaz().find((x) => /Não marcar/.test(__txt(x))).click(); await __espera(); return __marca('Teste 01'); });
    assert.strictEqual(r, null);
  });
  await prova('check-in incompleto e pernoite sem check-in: marca direto, sem aviso de conferência', async () => {
    const r = await p.evaluate(async () => { const f = __ficha('Teste 03'); fichaRefMarcar('jantar', 'tudo'); await __espera(); const a = __marca('Teste 03'); __ficha('Teste 04'); fichaRefMarcar('jantar', 'metade'); await __espera(); return { t: f.t, a, b: __marca('Teste 04'), c: __cartaz().length, avisos: __avisos.slice() }; });
    assert.ok(/Falta marcar\. No check-in, as refeições do dia de entrada/.test(r.t), r.t);
    assert.deepStrictEqual([r.a && r.a.estado, r.b && r.b.estado, r.c, r.avisos], ['tudo', 'metade', 0, []]);
  });
  await prova('quem tem jantar confirmado continua como antes: pisca e grava direto', async () => {
    const r = await p.evaluate(async () => { const f = __ficha('Teste 02'); fichaRefMarcar('jantar', 'tudo'); await __espera(); return { f, m: __marca('Teste 02'), c: __cartaz().length }; });
    assert.ok(/AGORA/.test(r.f.t) && r.f.pisca === 1, r.f.t); assert.deepStrictEqual([r.m.estado, r.c], ['tudo', 0]);
  });
  await prova('café: a mesma regra (no dia da entrada ele não tomou café aqui)', async () => {
    const r = await p.evaluate(async () => { const h = { nome: 'Teste 05', tutor: 'Tutora Teste', raca: 'SRD', refKey: 'teste 05__tutora teste', ini: 'T', cor: '#234D67', hospede: true }; hospedes.push(h);
      const e = JSON.parse(JSON.stringify(EST_TODAS.e2)); e.nome = 'Teste 05'; e.refKey = h.refKey; e.entrada = cafeDataKey(); const T = Object.assign({}, EST_TODAS, { e5: e }); _cfIndexarEstadias(T);
      __ficha('Teste 05'); fichaRefMarcar('cafe', 'tudo'); await __espera(); const n = __cartaz().length; if (n) __cartaz().find((x) => /assim mesmo/.test(__txt(x))).click(); await __espera();
      return { n, m: __ler('auaulandia/cafe/' + cafeDataKey() + '/' + cafeKey(h)), avisos: __avisos.slice() }; });
    assert.deepStrictEqual([r.n, r.m && r.m.estado, r.avisos], [2, 'tudo', []]);
  });

  console.log('Refazer o relatório');
  const passado = (pg, quem, extra) => pg.evaluate(async ([quem, extra]) => {
    __ficha('Teste 02'); await __espera();
    const base = coletarCard('card-noite'); Object.keys(base.byQ).forEach((k) => { base.byQ[k] = ''; });
    Object.assign(base.byQ, { 'Como passou a noite?': 'Agitado', 'Bebeu água?': 'Sim', 'Vomitou?': 'Não' }, extra || {});
    base.passou = quem; base._ts = Date.now() - 60000;
    const c = 'auaulandia/relatorios/' + relFichaKey('noite') + '/noite'; DB.ref(c).set(base); aplicarCard('card-noite', base); REL_CUR.noite = JSON.parse(JSON.stringify(base)); relCorrPintar('noite', base);
    window.__rel = () => __ler(c);
    const card = document.getElementById('card-noite'); card.classList.remove('collapsed');
    const bt = [...card.querySelectorAll('button')].find((x) => __txt(x) === 'Revisar e refazer');
    return { tem: !!bt, t: __txt(document.getElementById('relcorr-noite')) };
  }, [quem, extra]);
  const refazer = (pg, motivo) => pg.evaluate(async (motivo) => {
    const card = document.getElementById('card-noite');
    [...card.querySelectorAll('button')].find((x) => __txt(x) === 'Revisar e refazer').click();
    const guia = __txt(document.getElementById('relrefaz-noite')), botao = __txt(card.querySelector('.rel-assina .btn-primary'));
    const l = [...card.querySelectorAll('.obsline')].find((x) => __txt(x.querySelector('.q')) === 'Como passou a noite?');
    [...l.querySelectorAll('button')].find((x) => /inteira/.test(__txt(x))).click();
    const d = coletarCard('card-noite'); d.passou = 'Paula Teste'; d._ts = Date.now(); relCorrigirAbrir('noite', d);
    const cart = __txt(document.getElementById('corrBox')), senha = !!document.getElementById('corrSenha');
    await corrToque('confirmar', { motivo: '' }); const semMotivo = __txt(document.getElementById('corrAviso'));
    if (senha) return { guia, botao, cart, senha };
    await corrToque('confirmar', { motivo }); await __espera();
    return { guia, botao, cart, senha, semMotivo, rel: __rel(), st: __txt(document.getElementById('status-noite')), guiaDepois: !!document.getElementById('relrefaz-noite'), hist: __txt(document.getElementById('relcorr-noite')) };
  }, motivo);

  await prova('quem passou vê «Revisar e refazer», muda a resposta e grava só com o motivo, sem senha', async () => {
    const a = await passado(p, 'Paula Teste'); assert.ok(a.tem, a.t);
    const r = await refazer(p, 'Errei');
    assert.ok(/Refazendo o Relatório da Noite/i.test(r.guia), r.guia); assert.strictEqual(r.botao, 'Salvar a correção');
    assert.strictEqual(r.senha, false, r.cart); assert.ok(/Agitado/.test(r.cart) && /Dormiu a noite inteira/.test(r.cart), r.cart);
    assert.ok(/motivo/i.test(r.semMotivo), r.semMotivo);
    assert.strictEqual(r.rel.byQ['Como passou a noite?'], 'Dormiu a noite inteira');
    const v = Object.values(r.rel.versoes || {}); assert.strictEqual(v.length, 1);
    assert.deepStrictEqual([v[0].byQ['Como passou a noite?'], v[0].corrigida.motivo, v[0].corrigida.registro.por], ['Agitado', 'Errei', 'Paula Teste']);
    assert.strictEqual(r.guiaDepois, false); assert.ok(/Versões anteriores \(1\)/.test(r.hist), r.hist);
  });
  await prova('pelo botão «Salvar a correção» de verdade: abre o motivo e grava, com a assinatura de quem recebeu zerada', async () => {
    const r = await p.evaluate(async () => {
      __ficha('Teste 02'); await __espera(); const card = document.getElementById('card-noite'); card.classList.remove('collapsed');
      card.querySelectorAll('.obsline').forEach((l) => { const b = l.querySelector('.seg button'); if (b) pick(b); }); document.getElementById('passou-noite').value = 'Paula Teste';
      const base = coletarCard('card-noite'); base.passou = 'Paula Teste'; base.recebeu = 'Monitor Teste'; base._ts = Date.now() - 60000;
      const c = 'auaulandia/relatorios/' + relFichaKey('noite') + '/noite'; await DB.ref(c).set(base); aplicarCard('card-noite', base); REL_CUR.noite = JSON.parse(JSON.stringify(base)); relCorrPintar('noite', base);
      [...card.querySelectorAll('button')].find((x) => __txt(x) === 'Revisar e refazer').click();
      const l = [...card.querySelectorAll('.obsline')].find((x) => __txt(x.querySelector('.q')) === 'Como passou a noite?'); pick([...l.querySelectorAll('button')].find((x) => /Agitado/.test(__txt(x))));
      [...card.querySelectorAll('.rel-assina button')].find((x) => __txt(x) === 'Salvar a correção').click(); await __espera();
      const cart = __txt(document.getElementById('corrBox')), senha = !!document.getElementById('corrSenha'); if (!cart) return { cart, st: __txt(document.getElementById('status-noite')) };
      await corrToque('confirmar', { motivo: 'Marquei errado' }); await __espera(); const v = __ler(c); return { cart, senha, resp: v.byQ['Como passou a noite?'], recebeu: v.recebeu || '', antes: Object.values(v.versoes || {}).map((x) => x.recebeu) };
    });
    assert.ok(/Corrigir o Relatório da Noite/.test(r.cart), JSON.stringify(r));
    assert.deepStrictEqual([r.senha, r.resp, r.recebeu, r.antes], [false, 'Agitado', '', ['Monitor Teste']]);
  });
  await prova('a pergunta do remédio que sumiu da tela não vira mudança nem pede a Gestão', async () => {
    await passado(p, 'Paula Teste', { 'med|Remédio Teste|20:00': 'Sim' });
    const r = await refazer(p, 'Errei'); assert.strictEqual(r.senha, false, r.cart); assert.ok(!/Remédio/.test(r.cart), r.cart);
    assert.strictEqual(r.rel.byQ['med|Remédio Teste|20:00'], 'Sim');
  });
  await prova('mudar a resposta de um remédio continua pedindo a senha da Gestão', async () => {
    await passado(p, 'Paula Teste', { 'med|Remédio Teste|20:00': 'Sim' });
    const r = await p.evaluate(async () => { const d = coletarCard('card-noite'); d.passou = 'Paula Teste'; d.byQ['med|Remédio Teste|20:00'] = 'Não'; relCorrigirAbrir('noite', d); const x = { s: !!document.getElementById('corrSenha'), t: __txt(document.getElementById('corrBox')) }; corrFechar(); return x; });
    assert.ok(r.s && /Gestão/i.test(r.t), r.t);
  });
  await prova('outra plantonista não refaz o relatório alheio: a tela diz quem refaz', async () => {
    const a = await passado(p, 'Outra Pessoa'); assert.strictEqual(a.tem, false); assert.ok(/Quem refaz é Outra Pessoa/.test(a.t), a.t);
    const s = await p.evaluate(() => [relMesmaPessoa('Ana', 'Ana Paula'), relMesmaPessoa('Ana', 'Mariana'), relMesmaPessoa('', 'Ana'), relMesmaPessoa('José', 'jose silva')]);
    assert.deepStrictEqual(s, [true, false, false, true]);
  });
  await prova('depois de 24 horas, ou já corrigido uma vez dentro do prazo antigo, quem corrige é a Gestão', async () => {
    const r = await p.evaluate(() => { const h = 3600000, n = Date.now(), f = (x) => relRefazLogin(Object.assign({ passou: 'Paula Teste' }, x)); return [f({ _ts: n - 23 * h }), f({ _ts: n - 25 * h }), f({ _ts: n - h, versoes: { v1: { _ts: n - 25 * h } } }), f({}), relCorrHTML('noite', { passou: 'Paula Teste', _ts: n - 25 * h })]; });
    assert.deepStrictEqual(r.slice(0, 4), ['Paula Teste', '', '', '']); assert.ok(/24 horas/.test(r[4]) && !/Revisar e refazer/.test(r[4]), r[4]);
  });
  await prova('login de posto sem nome não refaz pelo login', async () => {
    const r = await p.evaluate(() => { const u = sessionStorage.getItem('zeluz_login'); sessionStorage.setItem('zeluz_login', JSON.stringify({ role: 'plantonista', nome: 'Plantonista' })); const x = relRefazLogin({ passou: 'Plantonista' }); sessionStorage.setItem('zeluz_login', u); return x; });
    assert.strictEqual(r, '');
  });
  if (process.env.FOTOS) {
    const f = async (n) => p.screenshot({ path: path.join(process.env.FOTOS, n + '.png') });
    await p.evaluate(() => { PL_REF.jantar.marcas = {}; window.__banco = {}; __ficha('Teste 01'); document.getElementById('refHojeFicha').scrollIntoView({ block: 'end' }); });
    await p.waitForTimeout(500); await f('jantar-1-ficha');
    await p.evaluate(() => { fichaRefMarcar('jantar', 'tudo'); }); await p.waitForTimeout(400); await f('jantar-2-pergunta');
    await p.evaluate(() => { __cartaz().find((x) => /Não marcar/.test(__txt(x))).click(); });
    await passado(p, 'Paula Teste'); await p.evaluate(() => { document.getElementById('relcorr-noite').scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(500); await f('refazer-1-botao');
    await p.evaluate(() => { relRefazerAbrir('noite'); }); await p.waitForTimeout(900); await f('refazer-2-guia');
    await p.evaluate(() => { const d = coletarCard('card-noite'); d.passou = 'Paula Teste'; d.byQ['Como passou a noite?'] = 'Dormiu a noite inteira'; relCorrigirAbrir('noite', d); }); await p.waitForTimeout(400); await f('refazer-3-motivo');
  }
  await b.close();
  console.log('\n' + ok + ' de ' + (ok + falhas.length) + ' provas passaram.');
  if (falhas.length) { console.log(falhas.join('\n')); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });

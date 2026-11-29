'use strict';
/*
 * PROVA: Agenda do dia com todos os vencimentos, ligada à ficha, e os hospedados na fila da Zelozinha (Adriana, 28/nov/2026).
 *
 * «Precisa ter uma agenda completa de todos os peludinhos; esses cuidados são essenciais e indispensáveis, então precisa de perfeição.»
 * «Se eles estão hospedados conosco, mesmo que não passem pelo check-in, tem que entrar em contato com o tutor se tiver vencendo algo deles.»
 * «Pode construir mas tudo precisa estar conectado com a ficha do peludinho.»
 *
 * 1) Hook 41: o recibo da hospedagem (estadia que cobre o dia) vale como presença; estadia vencida ou de outro FILHOt, não.
 * 2) A fila se completa sozinha também com os hospedados (de segunda a sexta), e o item leva a estadia (presenca).
 * 3) O serviço da VPS aceita o item com a estadia no lugar do check-in, e recusa sem os dois ou com a estadia fora do dia.
 * 4) A tela, no app real (Chromium, sem rede, banco de mentira): o FILHOt do Day Care SEM check-in aparece (o caso de 27/11),
 *    o hospedado aparece com o que vence antes da saída, o tutor é o TUTOR PRINCIPAL da ficha, quem faltou não aparece,
 *    quem está em dia não tem cartão, e o toque no cuidado grava NA FICHA.
 * Dados inventados.  Uso: node tests/agenda-vencimentos199.test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const APP = path.join(__dirname, '..', 'auaulandia', 'index.html');
const html = fs.readFileSync(APP, 'utf8');
let ok = 0; const falhas = [];
async function prova(nome, fn) {
  try { await fn(); ok++; console.log('  ✓ ' + nome); }
  catch (e) { falhas.push(nome + ' — ' + e.message); console.log('  ✗ ' + nome + '\n      ' + e.message); }
}
const J = (x) => JSON.parse(JSON.stringify(x));

// ---------- 1) o hook 41 ----------
function hook() {
  const ini = html.indexOf('/* zelozinha41-hook/zelozinha41-hook.js */'), fim = html.indexOf('/* zelozinha40/zelozinha40-rtdb-repositorio.js */');
  assert.ok(ini > 0 && fim > ini, 'achei o hook 41');
  const ctx = { Zelozinha41Adaptador: {}, ZeluzPrevencaoFontes: { tipoCuidado: (x) => ({ ecto_p: 'ectoparasita', verm_p: 'vermifugo' })[x && x.k] || '', evidenciaDoRegistro: () => null } };
  ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(html.slice(ini, fim), ctx);
  return ctx.Zelozinha41Hook;
}
const HOJE = '2026-11-27', DC = 'teste-hosp__tutora-ficticia';
const portas = {
  cadastroPronto: () => true, vencimentosProntos: () => true, vencAnterioresProntos: () => true,
  peludinhos: () => [{ n: 'Teste Hosp', tutor: 'Tutora Fictícia' }],
  dcKey: () => DC, pelKey: () => 'teste hosp__tutora fictícia', pelNome: (x) => x.n, pelExtra: () => ({}),
  vencItensDe: (ex, dia) => [{ k: 'ecto_p', vence: '2026-11-20' }].filter((x) => x.vence <= dia),
  vencRegDeDia: () => null, vencRespostaDe: () => null, vencRespDef: () => null, vencTipoDoItemObj: () => 'antip'
};
const reciboH = (o) => Object.assign({ confirmed: true, tipo: 'hospedagem', dia: HOJE, dcKey: DC, estadia: 'e1', path: 'auaulandia/estadias/e1', entrada: '2026-11-25', saida: '2026-11-30', quem: 'hospedagem', nome: 'Teste Hosp', tutor: 'Tutora Fictícia' }, o || {});

// ---------- 2) a fila do app ----------
function zelozinhaSimples() {
  const m = html.match(/<script[^>]*id="zelozinha-simples"[^>]*>([\s\S]*?)<\/script>/); assert.ok(m, 'script zelozinha-simples');
  const ctx = { Intl, Date, JSON, Object, Array, Number, String, RegExp, Error, Promise, Math, setTimeout, clearTimeout, setInterval: () => 0, clearInterval: () => {} };
  ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(m[1], ctx);
  return ctx.ZelozinhaSimples;
}

(async () => {
  console.log('Hook 41: a estadia vale como presença');
  const H = hook();
  await prova('o recibo da hospedagem que cobre o dia passa e traz o cuidado vencido', () => {
    const s = H.snapshot(reciboH(), portas, {});
    assert.strictEqual(s.ok, true, s.motivo);
    assert.deepStrictEqual(J(s.prevencoes.map((x) => x.itemK)), ['ecto_p']);
  });
  await prova('estadia que já terminou, que ainda não começou ou com caminho trocado não passa', () => {
    for (const o of [{ saida: '2026-11-26' }, { entrada: '2026-11-28' }, { path: 'auaulandia/estadias/outra' }, { tipo: 'saida' }, { estadia: '' }]) {
      const s = H.snapshot(reciboH(o), portas, {});
      assert.strictEqual(s.ok, false, JSON.stringify(o));
    }
  });
  await prova('o check-in do corpo continua valendo como sempre', () => {
    const s = H.snapshot({ confirmed: true, tipo: 'entrada', dia: HOJE, dcKey: DC, path: 'daycare/checkin-corpo/' + HOJE + '/' + DC, fim: 1, quem: 'Monitora', nome: 'Teste Hosp', tutor: 'Tutora Fictícia' }, portas, {});
    assert.strictEqual(s.ok, true, s.motivo);
  });

  console.log('A fila se completa sozinha com os hospedados');
  const ZS = zelozinhaSimples();
  const rodarCompletar = async (dia, mapa) => {
    const recebidos = [];
    const c = ZS.criarCompletar({
      fabrica: { receber: (r) => { recebidos.push(J(r)); return Promise.resolve({ status: 'na-fila' }); } },
      hoje: () => dia, portas: () => ({}), ator: () => ({ id: 'equipe' }), esperaMs: 0,
      mapaVivo: (c0, v, fn) => fn(mapa || {}), desligarMapa: () => {},
      hospedados: () => [{ dcKey: DC, estadia: 'e1', entrada: '2026-11-25', saida: '2026-11-30', nome: 'Teste Hosp', tutor: 'Tutora Fictícia' }]
    });
    c.ligar(); await new Promise((r) => setTimeout(r, 30)); await c.rodar(); c.desligar();
    return recebidos;
  };
  await prova('na sexta, o hospedado sem check-in vai para a fábrica com o recibo da hospedagem', async () => {
    const r = await rodarCompletar(HOJE);
    const h = r.find((x) => x.tipo === 'hospedagem');
    assert.ok(h, JSON.stringify(r));
    assert.strictEqual(h.path, 'auaulandia/estadias/e1'); assert.strictEqual(h.dcKey, DC); assert.strictEqual(h.entrada, '2026-11-25');
  });
  await prova('no sábado, não (a Zelozinha não manda no fim de semana)', async () => {
    const r = await rodarCompletar('2026-11-28');
    assert.ok(!r.some((x) => x.tipo === 'hospedagem'), JSON.stringify(r));
  });
  await prova('quem já tem check-in hoje vai pelo check-in, uma vez só', async () => {
    const r = await rodarCompletar(HOJE, { [DC]: { tipo: 'entrada', fim: 1, quem: 'Monitora', nome: 'Teste Hosp', tutor: 'Tutora Fictícia' } });
    assert.strictEqual(r.filter((x) => x.dcKey === DC).length, 1, JSON.stringify(r));
    assert.strictEqual(r[0].tipo, 'entrada');
  });

  console.log('O serviço da VPS confere a estadia no lugar do check-in');
  const N = require('../zelozinha/simples/nucleo');
  const M = require('../zelozinha/simples/mensagem-unica41');
  const cad = { n: 'Teste Hosp', tutor: 'Tutora Fictícia', tel: '31999990000', tutorPrinc: 'Tutor 1' };
  const texto = M.gerarMensagem({ nomeTutor: 'Tutora', nomePeludo: 'Teste Hosp', dia: HOJE, presencaConfirmada: true, cuidados: [{ itemK: 'ecto_p', vence: '2026-11-20' }], veterinariaConfirmada: false }).texto;
  const item = (o) => Object.assign({ dia: HOJE, dcKey: DC, pelKey: 'teste hosp__tutora fictícia', nome: 'Teste Hosp', tutor: 'Tutora Fictícia', para: '5531999990000', texto, itens: [{ itemK: 'ecto_p', vence: '2026-11-20' }],
    presenca: { tipo: 'hospedagem', estadia: 'e1', entrada: '2026-11-25', saida: '2026-11-30' } }, o || {});
  const conferir = (it, checkin) => N.conferirItem({ item: it, cadastro: cad, checkin: checkin || null, gerar: M.gerarMensagem });
  await prova('com a estadia que cobre o dia e sem check-in, o item confere', () => assert.deepStrictEqual(conferir(item()), { ok: true }));
  await prova('sem check-in e sem estadia, nada sai', () => assert.strictEqual(conferir(item({ presenca: null })).ok, false));
  await prova('estadia que terminou ontem ou começa amanhã: nada sai', () => {
    assert.strictEqual(conferir(item({ presenca: { tipo: 'hospedagem', estadia: 'e1', entrada: '2026-11-20', saida: '2026-11-26' } })).ok, false);
    assert.strictEqual(conferir(item({ presenca: { tipo: 'hospedagem', estadia: 'e1', entrada: '2026-11-28', saida: '' } })).ok, false);
  });
  await prova('a estadia não dispensa as outras conferências (telefone do tutor principal)', () => assert.strictEqual(conferir(item({ para: '5531988887777' })).ok, false));
  await prova('o serviço está na versão simples-8', () => assert.strictEqual(N.VERSAO, 'simples-8'));

  // ---------- 4) a tela, no app real ----------
  console.log('A Agenda do dia no app');
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) { chromium = null; }
  if (!chromium) { falhas.push('playwright não está instalado'); }
  else {
    const b = await chromium.launch();
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    const erros = [];
    p.on('pageerror', (e) => { const m = String(e.message || e); if (!/prevSecVirar is not defined/.test(m)) erros.push(m); });
    await p.clock.install({ time: new Date('2026-11-27T11:00:00-03:00') });
    await p.route(/^https?:/, (r) => r.abort());
    await p.goto('file:///' + APP.split(path.sep).join('/'));
    await p.waitForTimeout(600);
    const r = await p.evaluate(async () => {
      window.__dados = {}; window.__grav = [];
      const val = (c) => c.split('/').filter(Boolean).reduce((o, k) => (o && o[k] !== undefined ? o[k] : null), window.__dados);
      const por = (c, v) => { const ks = c.split('/').filter(Boolean); let o = window.__dados; ks.slice(0, -1).forEach((k) => { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k]; }); if (v === null) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = v; };
      const snap = (c) => ({ val: () => { const v = val(c); return v == null ? null : JSON.parse(JSON.stringify(v)); }, exists: () => val(c) != null, forEach() {}, key: c.split('/').pop() });
      const ref = (c) => { const x = {
        key: c.split('/').pop(), once: () => Promise.resolve(snap(c)), on() { return () => {}; }, off() {},
        set: (v) => { window.__grav.push({ op: 'set', c, v }); por(c, v); return Promise.resolve(); },
        update: (v) => { window.__grav.push({ op: 'update', c, v }); Object.keys(v || {}).forEach((k) => por(c + '/' + k, v[k])); return Promise.resolve(); },
        remove: () => { window.__grav.push({ op: 'remove', c }); por(c, null); return Promise.resolve(); },
        transaction: (fn) => { const cur = val(c); const nv = fn(cur == null ? null : JSON.parse(JSON.stringify(cur))); if (nv !== undefined) { window.__grav.push({ op: 'tx', c, v: nv }); por(c, nv); } return Promise.resolve({ committed: nv !== undefined, snapshot: snap(c) }); },
        push: () => ref(c + '/k' + Math.random().toString(36).slice(2, 8)),
        child: (k) => ref(c + '/' + k), orderByKey: () => x, orderByChild: () => x, startAt: () => x, endAt: () => x, equalTo: () => x, limitToLast: () => x, limitToFirst: () => x }; return x; };
      DB = { ref };
      window.zMapaUma = () => Promise.resolve({});
      window.tgCfgPronta = () => Promise.resolve(null);
      const u = { role: 'diretoria', nome: 'Gestão Teste' };
      sessionStorage.setItem('zeluz_login', JSON.stringify(u)); aplicarLogin(u);
      const todos = ['seg', 'ter', 'qua', 'qui', 'sex'];
      PELUDINHOS = [
        { n: 'Teste Um', tutor: 'Tutor Um Fictício', raca: 'Westie', categoria: 'auluno', freq: '5x', dias: todos },
        { n: 'Teste Dois', tutor: 'Tutora Dois Fictícia', raca: 'Spitz', categoria: 'auluno', freq: '5x', dias: todos },
        { n: 'Teste Falta', tutor: 'Tutora Tres Fictícia', raca: 'SRD', categoria: 'auluno', freq: '5x', dias: todos },
        { n: 'Teste Emdia', tutor: 'Tutora Quatro Fictícia', raca: 'SRD', categoria: 'auluno', freq: '5x', dias: todos },
        { n: 'Teste Hosp', tutor: 'Tutora Cinco Fictícia', raca: 'Poodle', categoria: 'auluno', freq: 'hospede', dias: [] }
      ];
      const k = (i) => pelKey(PELUDINHOS[i]), d = (i) => dcKey(PELUDINHOS[i].n, PELUDINHOS[i].tutor);
      const longe = '2027-06-01';
      const emDia = { vac_mult_p: longe, vac_gripe_p: longe, vac_raiva_p: longe, verm_p: longe, ecto_p: longe, escova_p: longe };
      pelCadCache = {};
      pelCadCache[k(0)] = Object.assign({}, emDia, { tel: '31 99999-0001', tutorPrinc: 'Tutor 1', ecto_p: '2026-11-22' });
      pelCadCache[k(1)] = Object.assign({}, emDia, { tel: '31 99999-0002', tutorPrinc: 'Tutor 2', tutor2: 'Segundo Tutor Fictício', tel2: '31 98888-0002', verm_p: '2026-11-27' });
      pelCadCache[k(2)] = Object.assign({}, emDia, { tel: '31 99999-0003', ecto_p: '2026-11-01' });
      pelCadCache[k(3)] = Object.assign({}, emDia, { tel: '31 99999-0004' });
      pelCadCache[k(4)] = Object.assign({}, emDia, { tel: '31 99999-0005', verm_p: '2026-11-10', vac_raiva_p: '2026-11-29' });
      EST_TODAS = { e1: { refKey: k(4), nome: 'Teste Hosp', tutor: 'Tutora Cinco Fictícia', status: 'ativa', entrada: '2026-11-25', saida: '2026-11-30' } };
      CF_ESTADIAS_LIDO = true;
      window.hojeChamadaMapa = () => ({ [d(2)]: 'faltou' });
      window.hojeCheckinMapa = () => ({ [d(1)]: { tipo: 'entrada', hora: '08:10' } });
      agendaIr();
      await new Promise((ok) => setTimeout(ok, 500));
      const raiz = document.getElementById('agendaRoot');
      const visivel = !!document.querySelector('#v-hoje.active') && !document.getElementById('hub116-pane-agenda').hidden && !document.getElementById('v-agendadia');
      const cartoes = [...raiz.querySelectorAll('.ag-cartao')].map((c) => ({ k: c.dataset.ag, txt: c.textContent, resumo: c.querySelector('summary').textContent }));
      const fechados = [...raiz.querySelectorAll('.ag-cartao')].every((c) => !c.open);
      const badge = document.querySelector('[data-ag-badge]').textContent.trim();
      const out = { visivel, cartoes, fechados, badge, semCk: (document.getElementById('agSemCk') || {}).textContent || '', topo: raiz.querySelector('.card').textContent,
        hosp: zelozinhaHospedadosDoDia('2026-11-27'), dEll: d(0), dDois: d(1), dHosp: d(4), dFalta: d(2), dEmdia: d(3), kEll: k(0) };
      return out;
    });
    if (process.env.FOTO_AGENDA) await p.screenshot({ path: process.env.FOTO_AGENDA, fullPage: true });
    const r2 = await p.evaluate(async () => {
      const raiz = document.getElementById('agendaRoot'), d = (i) => dcKey(PELUDINHOS[i].n, PELUDINHOS[i].tutor), k = (i) => pelKey(PELUDINHOS[i]);
      const cart = () => raiz.querySelector('.ag-cartao[data-ag="' + d(0) + '"]');
      const out = {};
      cart().querySelector('summary').click(); await new Promise((ok) => setTimeout(ok, 150));
      out.abriu = !!cart().open;
      agendaRender(); out.continuaAberto = !!cart().open;
      agendaAbrirTodos(true); out.todosAbertos = [...raiz.querySelectorAll('.ag-cartao')].every((c) => c.open);
      agendaAbrirTodos(false); out.todosFechados = [...raiz.querySelectorAll('.ag-cartao')].every((c) => !c.open);
      cart().querySelector('summary').click(); await new Promise((ok) => setTimeout(ok, 150));
      const chip = cart().querySelector('.prev-corrige-chip');
      out.temChip = !!chip;
      if (chip) {
        chip.click(); await new Promise((ok) => setTimeout(ok, 200));
        out.abertoComPainel = !!cart().open;
        const sel = [...raiz.querySelectorAll('[id^=prevCorrige_] select')][0];   // o carrapaticida pede o produto (a duração depende dele)
        if (sel) { sel.value = [...sel.options].map((o) => o.value).find((v) => /bravecto/i.test(v)) || sel.options[2].value; sel.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((ok) => setTimeout(ok, 100)); }
        const bt = [...raiz.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Feito hoje');
        out.temFeito = !!bt;
        if (bt) { bt.click(); await new Promise((ok) => setTimeout(ok, 1200)); }
        out.gravouFicha = __grav.filter((g) => g.c.indexOf('daycare/cadastro/') === 0).map((g) => g.c);
        out.todasGrav = __grav.map((g) => g.op + ' ' + g.c);
        out.depois = [...raiz.querySelectorAll('.ag-cartao')].map((c) => c.dataset.ag);
        out.aviso = raiz.innerText;
      }
      zelozinha116AbrirFila('resolvido'); await new Promise((ok) => setTimeout(ok, 800));
      out.abaRes = !document.getElementById('hub116-pane-resolvido').hidden && document.getElementById('hub116-pane-agenda').hidden;
      out.resolvido = document.getElementById('agendaResolvidoRoot').innerText;
      out.badgeRes = document.querySelector('[data-ag-res-badge]').textContent.trim();
      out.kEll = k(0); out.dEll = d(0);
      return out;
    });
    Object.assign(r, { temChip: r2.temChip, temFeito: r2.temFeito, gravouFicha: r2.gravouFicha, todasGrav: r2.todasGrav, depois: r2.depois, alerta: '' });
    if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO, fullPage: true });   // a foto da tela (dados inventados), para mostrar
    const doK = (kk) => r.cartoes.find((c) => c.k === kk);
    await prova('o item do menu abre a Zelozinha na aba Agenda do dia (a tela separada não existe mais)', () => assert.ok(r.visivel));
    await prova('os cartões abrem fechados, com o resumo à vista (quantos cuidados e o motivo)', () => {
      assert.ok(r.fechados, 'todos fechados');
      const c = r.cartoes.find((x) => x.k === r.dEll); assert.ok(/cuidado/.test(c.resumo) && /Falta o check-in/.test(c.resumo), c.resumo);
    });
    await prova('a aba Agenda do dia mostra quantos precisam de ação', () => assert.ok(/^\d+$/.test(r.badge) && Number(r.badge) >= 1, r.badge));
    await prova('um toque abre o cartão; ele continua aberto quando a tela redesenha', () => { assert.ok(r2.abriu); assert.ok(r2.continuaAberto); });
    await prova('«Abrir todos» e «Fechar todos» funcionam', () => { assert.ok(r2.todosAbertos); assert.ok(r2.todosFechados); });
    await prova('com o painel da data aberto, o cartão não fecha sozinho', () => assert.ok(r2.abertoComPainel));
    await prova('o cuidado gravado aparece na aba Resolvido, com o número na aba', () => {
      assert.ok(r2.abaRes, 'a aba Resolvido abriu');
      assert.ok(/Resolvido hoje \(1\)/.test(r2.resolvido) && /Teste Um/.test(r2.resolvido) && /Ectoparasitas|Carrapaticida/i.test(r2.resolvido), r2.resolvido);
      assert.ok(/Desfazer/.test(r2.resolvido), 'dá para desfazer');
      assert.strictEqual(r2.badgeRes, '1');
    });
    await prova('a agenda avisa que há resolvidos e leva à aba Resolvido', () => assert.ok(/1 cuidado resolvido hoje/.test(r2.aviso) && /Ver na aba Resolvido/.test(r2.aviso), r2.aviso));
    await prova('o FILHOt do Day Care sem check-in aparece, com o carrapaticida vencido (o caso de 27/11)', () => {
      const c = doK(r.dEll); assert.ok(c, JSON.stringify(r.cartoes.map((x) => x.k)));
      assert.ok(/carrapat/i.test(c.txt) && /venceu/.test(c.txt), c.txt);
      assert.ok(/sem check-in/.test(c.txt), c.txt);
      assert.ok(/Falta o check-in/.test(c.txt), 'diz por que a Zelozinha não mandou');
    });
    await prova('depois das 10h, o aviso vermelho lista quem é esperado e não tem check-in', () => {
      assert.ok(/Esperados hoje sem check-in/.test(r.semCk), r.semCk);
      assert.ok(/Teste Um/.test(r.semCk) && /Teste Emdia/.test(r.semCk), r.semCk);
      assert.ok(!/Teste Dois/.test(r.semCk), 'quem tem check-in não entra');
    });
    await prova('o hospedado aparece sem check-in, com o vencido e o que vence antes da saída', () => {
      const c = doK(r.dHosp); assert.ok(c, 'hospedado');
      assert.ok(/Hospedado/.test(c.txt) && /estadia vale como presença/.test(c.txt), c.txt);
      assert.ok(/vermífugo/i.test(c.txt) && /antes da saída/.test(c.txt), c.txt);
      assert.ok(!/Teste Hosp/.test(r.semCk), 'hospedado não é cobrado pelo check-in do Day Care');
    });
    await prova('o tutor do cartão é o TUTOR PRINCIPAL da ficha (Tutor 2 quando a ficha diz Tutor 2)', () => {
      const c = doK(r.dDois); assert.ok(c, 'cartão do Teste Dois');
      assert.ok(/Segundo Tutor Fictício/.test(c.txt) && /98888-0002/.test(c.txt), c.txt);
      assert.ok(!/Tutora Dois Fictícia/.test(c.txt.replace(/Teste Dois/, '')), 'o Tutor 1 não aparece como contato');
    });
    await prova('quem faltou não aparece; quem está em dia não tem cartão', () => {
      assert.ok(!doK(r.dFalta), 'faltou'); assert.ok(!doK(r.dEmdia), 'em dia: ' + (doK(r.dEmdia) || {}).txt);
      assert.ok(/1 em dia/.test(r.topo), r.topo);
    });
    await prova('a fila da Zelozinha recebe o hospedado de hoje, com a estadia', () => {
      assert.strictEqual(r.hosp.length, 1, JSON.stringify(r.hosp));
      assert.strictEqual(r.hosp[0].dcKey, r.dHosp); assert.strictEqual(r.hosp[0].estadia, 'e1'); assert.strictEqual(r.hosp[0].nome, 'Teste Hosp');
    });
    await prova('ligada à ficha: o toque no cuidado abre o painel e «Feito hoje» grava na ficha do FILHOt', () => {
      assert.ok(r.temChip, 'o cuidado é botão'); assert.ok(r.temFeito, 'o painel abriu na agenda');
      assert.ok(r.gravouFicha.some((c) => c.indexOf(r.kEll) >= 0), JSON.stringify(r.todasGrav));
    });
    await prova('com a ficha em dia, o cartão sai da agenda', () => assert.ok(!r.depois.includes(r.dEll), JSON.stringify(r.depois)));
    await prova('sem erro na página', () => assert.deepStrictEqual(erros, []));
    await b.close();
  }

  console.log('\n' + ok + ' provas passaram' + (falhas.length ? ', ' + falhas.length + ' falharam' : ''));
  if (falhas.length) { falhas.forEach((f) => console.log(' - ' + f)); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });

'use strict';
/*
 * PROVA: a faixa VAI FALTAR — ração, comida ou remédio que vai acabar e ninguém resolveu (Adriana, 29/nov/2026).
 *
 * «A ração do FILHOt não vai dar e ninguém resolveu desde quinta-feira. Foi para a recepção, que não tomou isso para
 *  resolver; a informação existe mas nada foi feito. Precisa aparecer como pendente para quem fez o check-in, precisa
 *  de um alarme, algo que diga: vai faltar ração ou vai faltar medicamento e ninguém resolveu. A resolução passa pela
 *  recepção, mas cabe aos monitores cobrarem.»
 *
 * No app real (Chromium, sem rede, banco de mentira, relógio parado em 29/11 20h):
 * 1) Entra todo aviso de ração/comida/remédio ABERTO de hóspede que ainda está na casa; o encerrado e o de quem já
 *    foi embora ficam fora.
 * 2) O relógio: sem providência há 4 horas = vermelho; providência da Recepção segura 24 h; vencida, vermelho de novo.
 * 3) A ração diz quando acaba (a pesagem do check-in: o que veio, o mínimo e os dias).
 * 4) A faixa aparece em qualquer tela para a equipe; a Recepção vê «Resolver» (leva ao aviso), o monitor vê
 *    «Cobrei a recepção» (grava a cobrança no próprio aviso, com nome e hora, fora da trilha que encerra).
 * 5) Quem não é da equipe da casa (veterinária) não vê a faixa.
 * Dados inventados.  Uso: node tests/vai-faltar200.test.js   (FOTO_VF=pasta para salvar as fotos)
 */
const assert = require('assert');
const path = require('path');

const APP = path.join(__dirname, '..', 'auaulandia', 'index.html');
let ok = 0; const falhas = [];
async function prova(nome, fn) {
  try { await fn(); ok++; console.log('  ✓ ' + nome); }
  catch (e) { falhas.push(nome + ' — ' + e.message); console.log('  ✗ ' + nome + '\n      ' + e.message); }
}

// Monta o banco de mentira, os hóspedes e os avisos. Roda DENTRO da página.
function montar(papel) {
  window.__dados = {}; window.__grav = [];
  const val = (c) => c.split('/').filter(Boolean).reduce((o, k) => (o && o[k] !== undefined ? o[k] : null), window.__dados);
  const por = (c, v) => { const ks = c.split('/').filter(Boolean); let o = window.__dados; ks.slice(0, -1).forEach((k) => { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k]; }); if (v === null) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = v; };
  const snap = (c) => ({ val: () => { const v = val(c); return v == null ? null : JSON.parse(JSON.stringify(v)); }, exists: () => val(c) != null, forEach() {}, key: c.split('/').pop() });
  const ref = (c) => { const x = {
    key: c.split('/').pop(), once: () => Promise.resolve(snap(c)), on() { return () => {}; }, off() {},
    set: (v) => { window.__grav.push({ op: 'set', c, v }); por(c, v); return Promise.resolve(); },
    update: (v) => { window.__grav.push({ op: 'update', c, v }); Object.keys(v || {}).forEach((k) => por(c + '/' + k, v[k])); return Promise.resolve(); },
    remove: () => { window.__grav.push({ op: 'remove', c }); por(c, null); return Promise.resolve(); },
    transaction: (fn) => { const cur = val(c); const nv = fn(cur == null ? null : JSON.parse(JSON.stringify(cur))); if (nv !== undefined) { por(c, nv); } return Promise.resolve({ committed: nv !== undefined, snapshot: snap(c) }); },
    push: (v) => { const r = ref(c + '/k' + Math.random().toString(36).slice(2, 8)); if (v !== undefined) { window.__grav.push({ op: 'push', c, v }); por(r.caminho, v); const pr = Promise.resolve(); r.then = pr.then.bind(pr); r.catch = pr.catch.bind(pr); } return r; },
    caminho: c, child: (k) => ref(c + '/' + k), orderByKey: () => x, orderByChild: () => x, startAt: () => x, endAt: () => x, equalTo: () => x, limitToLast: () => x, limitToFirst: () => x }; return x; };
  DB = { ref };
  window.zMapaUma = () => Promise.resolve({});
  window.tgCfgPronta = () => Promise.resolve(null);
  const u = { role: papel, nome: papel === 'monitor' ? 'Monitora Teste' : 'Recepção Teste' };
  sessionStorage.setItem('zeluz_login', JSON.stringify(u)); aplicarLogin(u);
  const H = 3600000, agora = Date.now();
  EST_TODAS = {
    eUm: { refKey: 'teste um__tutor um ficticio', nome: 'Teste Um', tutor: 'Tutor Um Fictício', status: 'ativa', entrada: '2026-11-26', saida: '2026-12-02',
      conferencia: { racao: { modo: 'peso', pesoTrazido: 500, minimoNecessario: 635, dias: 5, unidade: 'g' } } },
    eDois: { refKey: 'teste dois__tutora dois ficticia', nome: 'Teste Dois', tutor: 'Tutora Dois Fictícia', status: 'ativa', entrada: '2026-11-25', saida: '2026-12-05' },
    eTres: { refKey: 'teste tres__tutora tres ficticia', nome: 'Teste Tres', tutor: 'Tutora Três Fictícia', status: 'ativa', entrada: '2026-11-27', saida: '2026-12-01' },
    eVelho: { refKey: 'teste foi__tutor quatro ficticio', nome: 'Teste Foi', tutor: 'Tutor Quatro Fictício', status: 'ativa', entrada: '2026-11-20', saida: '2026-11-27' }
  };
  CF_ESTADIAS_LIDO = true;
  AVISOS_RACAO_CACHE = {
    rUm: { hospNome: 'Teste Um', estadiaId: 'eUm', tipo: 'racao', itemNome: 'Ração/comida', deficit: 135, unidade: 'gramas', status: 'pendente', criado_por: 'Supervisora Teste', _ts: agora - 79 * H },
    rTres: { hospNome: 'Teste Tres', estadiaId: 'eTres', tipo: 'racao', itemNome: 'Ração/comida', deficit: 80, unidade: 'g', status: 'em_processo', criado_por: 'Monitora Teste', _ts: agora - 50 * H,
      entries: [{ acao: 'Liguei para a tutora, ela traz no sábado', assinatura: 'Recepção Teste', quando: '28/11 14:00', ts: agora - 30 * H }] },
    rFoi: { hospNome: 'Teste Foi', estadiaId: 'eVelho', tipo: 'racao', itemNome: 'Ração/comida', deficit: 40, unidade: 'g', status: 'pendente', _ts: agora - 90 * H },
    rFeito: { hospNome: 'Teste Um', estadiaId: 'eUm', tipo: 'racao', itemNome: 'Petisco', deficit: 3, unidade: 'un', status: 'resolvido', _ts: agora - 60 * H }
  };
  AVISOS_ESTOQUE_CACHE = {
    sDois: { hospNome: 'Teste Dois', key: 'teste dois__tutora dois ficticia', medNome: 'Remédio Fictício', restante: 3, unidade: 'cápsula', status: 'pendente', criado_por: 'Plantonista Teste', _ts: agora - 1 * H },
    sAnd: { hospNome: 'Teste Dois', key: 'teste dois__tutora dois ficticia', medNome: 'Colírio Fictício', unidade: 'ml', status: 'em_processo', _ts: agora - 20 * H,
      entries: [{ acao: 'Tutora avisada, traz amanhã cedo', assinatura: 'Recepção Teste', quando: '29/11 18:00', ts: agora - 2 * H }] }
  };
}
const rodar = (p, papel, corpo) => p.evaluate('(' + montar.toString() + ')(' + JSON.stringify(papel) + ');(' + corpo.toString() + ')()');

(async () => {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) { chromium = null; }
  if (!chromium) { console.log('playwright não está instalado'); process.exit(1); }
  const b = await chromium.launch();
  const abrir = async (largura) => {
    const p = await b.newPage({ viewport: { width: largura || 390, height: 844 } });
    const erros = [];
    p.on('pageerror', (e) => { const m = String(e.message || e); if (!/prevSecVirar is not defined/.test(m)) erros.push(m); });
    await p.clock.install({ time: new Date('2026-11-29T20:00:00-03:00') });
    await p.route(/^https?:/, (r) => r.abort());
    await p.goto('file:///' + APP.split(path.sep).join('/'));
    await p.waitForTimeout(600);
    return { p, erros };
  };
  const foto = async (p, nome) => { if (process.env.FOTO_VF) await p.screenshot({ path: path.join(process.env.FOTO_VF, nome) }); };

  console.log('O que entra na faixa e com que cor');
  const A = await abrir();
  const r1 = await rodar(A.p, 'consultora', () => {
    const it = vaiFaltarItens();
    return { itens: it.map((x) => ({ id: x.id, nivel: x.nivel, acaba: x.acaba, falta: x.falta, oque: x.oque })),
      depois4h: vaiFaltarItens(Date.now() + 3 * 3600000 + 1000).find((x) => x.id === 'sDois').nivel,
      antes4h: vaiFaltarItens(Date.now() + 2 * 3600000).find((x) => x.id === 'sDois').nivel,
      provVence: vaiFaltarItens(Date.now() + 23 * 3600000).find((x) => x.id === 'sAnd').nivel };
  });
  await prova('entram só os avisos abertos de quem está na casa (o encerrado e o de quem foi embora ficam fora)', () => {
    assert.deepStrictEqual(r1.itens.map((x) => x.id).sort(), ['rTres', 'rUm', 'sAnd', 'sDois']);
  });
  await prova('aberto há 3 dias sem providência = vermelho, e o vermelho vem primeiro', () => {
    assert.strictEqual(r1.itens.find((x) => x.id === 'rUm').nivel, 'vermelho');
    assert.ok(r1.itens[0].nivel === 'vermelho' && r1.itens[1].nivel === 'vermelho', JSON.stringify(r1.itens));
  });
  await prova('providência da Recepção há 30 h (venceu) volta a ser vermelho; há 2 h fica «em andamento»', () => {
    assert.strictEqual(r1.itens.find((x) => x.id === 'rTres').nivel, 'vermelho');
    assert.strictEqual(r1.itens.find((x) => x.id === 'sAnd').nivel, 'andamento');
    assert.strictEqual(r1.provVence, 'vermelho');
  });
  await prova('aviso novo: antes das 4 horas é «novo», depois das 4 horas vira vermelho sozinho', () => {
    assert.strictEqual(r1.itens.find((x) => x.id === 'sDois').nivel, 'novo');
    assert.strictEqual(r1.antes4h, 'novo');
    assert.strictEqual(r1.depois4h, 'vermelho');
  });
  await prova('a ração diz quando acaba (500 g, 127 g por dia, entrada 26/11 = acaba em 29/11)', () => {
    const c = r1.itens.find((x) => x.id === 'rUm');
    assert.strictEqual(c.acaba, '2026-11-29');
    assert.match(c.falta, /faltam 135 gramas/);
  });

  console.log('A faixa na tela da Recepção');
  const r2 = await A.p.evaluate(async () => {
    irParaView('hoje'); await new Promise((ok) => setTimeout(ok, 200));
    VF_ABERTA = false; vaiFaltarRender();
    const f = document.getElementById('vaiFaltarFaixa');
    const out = { visivel: !f.hidden && f.offsetHeight > 0, nivel: f.dataset.vfNivel, topo: f.querySelector('.vf-topo').textContent };
    f.querySelector('.vf-topo').click(); await new Promise((ok) => setTimeout(ok, 100));
    out.linhas = [...f.querySelectorAll('.vf-item')].map((x) => x.textContent);
    out.botoes = [...f.querySelectorAll('.vf-bt')].map((x) => x.textContent);
    window.scrollTo(0, 0);
    return out;
  });
  await foto(A.p, 'vai-faltar-recepcao.png');
  await prova('a faixa aparece fora da Recepção, vermelha, com o resumo', () => {
    assert.ok(r2.visivel, 'faixa à vista');
    assert.strictEqual(r2.nivel, 'vermelho');
    assert.match(r2.topo, /VAI FALTAR/);
    assert.match(r2.topo, /4 itens · 2 sem solução/);
    assert.match(r2.topo, /Teste Um/);
  });
  await prova('aberta, cada linha diz o quê, quanto, quando acaba, há quanto tempo e quem abriu', () => {
    const c = r2.linhas.find((x) => /Teste Um/.test(x));
    assert.match(c, /vai faltar ração\/comida/);
    assert.match(c, /acaba hoje/);
    assert.match(c, /Ninguém resolveu/);
    assert.match(c, /há 3 dias por Supervisora Teste/);
    assert.ok(r2.linhas.some((x) => /A providência de 28\/11 14:00 venceu/.test(x)), 'providência vencida dita');
    assert.ok(r2.linhas.some((x) => /Recepção: Tutora avisada, traz amanhã cedo/.test(x)), 'providência em andamento dita');
  });
  await prova('a Recepção vê «Resolver», que leva ao aviso na Recepção com a lista aberta', async () => {
    assert.ok(r2.botoes.length === 4 && r2.botoes.every((x) => x === 'Resolver'), JSON.stringify(r2.botoes));
    const r = await A.p.evaluate(async () => {
      document.querySelector('#vaiFaltarFaixa .vf-bt').click(); await new Promise((ok) => setTimeout(ok, 500));
      const s = document.getElementById('prevSec_rcp-racao');
      return { tela: !!document.querySelector('#v-recepcao.active'), aberta: !!(s && s.open) };
    });
    assert.ok(r.tela, 'foi para a Recepção'); assert.ok(r.aberta, 'abriu os avisos de ração');
  });
  await prova('sem erro de script na página', () => assert.deepStrictEqual(A.erros, []));
  await A.p.close();

  console.log('A faixa para o monitor: cobrar a Recepção');
  const M = await abrir();
  const r3 = await rodar(M.p, 'monitor', async () => {
    irParaView('daycare'); await new Promise((ok) => setTimeout(ok, 200));
    VF_ABERTA = true; vaiFaltarRender();
    const f = document.getElementById('vaiFaltarFaixa');
    const out = { visivel: !f.hidden, botoes: [...f.querySelectorAll('.vf-bt')].map((x) => x.textContent) };
    const bt = [...f.querySelectorAll('.vf-item')].find((x) => /Teste Um/.test(x.textContent)).querySelector('.vf-bt');
    bt.click(); await new Promise((ok) => setTimeout(ok, 150));
    out.grav = window.__grav.filter((g) => g.op === 'push' && /cobrancas/.test(g.c));
    const no = ((window.__dados.auaulandia || {})['avisos-racao'] || {}).rUm || {};
    AVISOS_RACAO_CACHE.rUm.cobrancas = no.cobrancas;          // o ouvinte do banco traria isto de volta
    vaiFaltarRender();
    out.linha = [...f.querySelectorAll('.vf-item')].find((x) => /Teste Um/.test(x.textContent)).textContent;
    out.statusIntacto = AVISOS_RACAO_CACHE.rUm.status === 'pendente' && !AVISOS_RACAO_CACHE.rUm.entries;
    window.scrollTo(0, 0);
    return out;
  });
  await foto(M.p, 'vai-faltar-monitor.png');
  await prova('o monitor vê a mesma faixa, com «Cobrei a recepção» no lugar de «Resolver»', () => {
    assert.ok(r3.visivel);
    assert.ok(r3.botoes.length === 4 && r3.botoes.every((x) => x === 'Cobrei a recepção'), JSON.stringify(r3.botoes));
  });
  await prova('a cobrança grava no próprio aviso, com nome e hora, e aparece na linha', () => {
    assert.strictEqual(r3.grav.length, 1);
    assert.strictEqual(r3.grav[0].c, 'auaulandia/avisos-racao/rUm/cobrancas');
    assert.strictEqual(r3.grav[0].v.quem, 'Monitora Teste');
    assert.strictEqual(r3.grav[0].v.quando, '29/11 20:00');
    assert.match(r3.linha, /Cobrado 1x — o último por Monitora Teste, 29\/11 20:00/);
  });
  await prova('cobrar não encerra nem mexe na trilha do aviso (continua aberto e vermelho)', () => {
    assert.ok(r3.statusIntacto);
    assert.match(r3.linha, /Ninguém resolveu/);
  });
  await prova('sem erro de script na página do monitor', () => assert.deepStrictEqual(M.erros, []));
  await M.p.close();

  console.log('Quem não vê a faixa');
  const V = await abrir();
  const r4 = await rodar(V.p, 'vet', () => { vaiFaltarRender(); return !document.getElementById('vaiFaltarFaixa').hidden; });
  await prova('a veterinária (fora da equipe da casa) não vê a faixa', () => assert.strictEqual(r4, false));
  await V.p.close();

  if (process.env.FOTO_VF) {
    const W = await abrir(1280);
    await rodar(W.p, 'consultora', async () => { irParaView('hoje'); await new Promise((ok) => setTimeout(ok, 200)); VF_ABERTA = true; vaiFaltarRender(); window.scrollTo(0, 0); });
    await foto(W.p, 'vai-faltar-computador.png');
    await W.p.close();
  }
  await b.close();
  console.log('\n' + ok + ' provas passaram' + (falhas.length ? ', ' + falhas.length + ' falharam:\n - ' + falhas.join('\n - ') : '.'));
  process.exit(falhas.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

'use strict';

// Story 6.127 — a segurança da ficha do Plantão (o que ficou do pedido 68), refeita sobre o app de hoje.
// Adriana, 22/10/2026: «Clicou no hóspede, abre a ficha com os dados que as plantonistas precisam: Medicação, alimentação, dados
// gerais. [...] fica rolando a tela e não acha a informação.» Respostas 75 e 76: a Medicação abre sozinha quando há remédio na próxima
// hora; alergia e restrição nunca ficam escondidas. Resposta 88 (17/12/2026): «88 - sim».
// Sem desfazer as decisões mais novas dela: o remédio e a refeição TRAVADOS NO TURNO (24/11: «às 8h não aparece a medicação da noite»;
// dia 7h00–18h49, noite 18h50–6h59), o Relatório da Noite único (27/11) e a refeição marcada só na ficha (refHojeFicha).
//
// Roda o index.html REAL no Chromium a 375 × 667 (toque, fuso America/Sao_Paulo, escala 1), com a rede bloqueada, o banco de mentira
// da 6.94 (criarBancoFalso, de tests/zelozinha-tela94.test.js), a planilha de mentira e o relógio do Playwright. Só dados inventados
// («Teste»). As provas C… precisam do Playwright (sem ele: PULADO); as L… leem só o arquivo.
//
//   node tests/plantao-seguranca206.test.js                 (e com TZ=America/Sao_Paulo)
//   PROVAS=C1,C5 node tests/plantao-seguranca206.test.js    (só algumas)
//   APP206=/outro/index.html node tests/…                   (a mesma prova em outra cópia — o master, por exemplo)
//
// No master b95d180 cada prova C… e a L2 falham (cada uma é uma falta confirmada em docs/zeluz/auaulandia/pr68-o-que-falta.md);
// a L1 (a área protegida e as decisões que não mudam) é controle e passa nos dois.

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const APP = process.env.APP206 || path.join(__dirname, '..', 'auaulandia', 'index.html');
const html = fs.readFileSync(APP, 'utf8');
const T94 = fs.readFileSync(path.join(__dirname, 'zelozinha-tela94.test.js'), 'utf8');
const iBanco = T94.indexOf('function criarBancoFalso(');
const BANCO_SRC = T94.slice(iBanco, T94.indexOf('\nconst BANCO_SRC', iBanco));
const FILTRO = String(process.env.PROVAS || '').split(',').map((s) => s.trim()).filter(Boolean);
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { chromium = null; }

const fila = [];
function prova(id, nome, fn) { fila.push({ id, nome, fn }); }
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);

// O texto de uma função do app, do «function nome(» até a chave que fecha (pulando texto entre aspas e comentários).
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

// ================================================================== o mundo de teste (roda dentro da página)
function montarPlantao(S) {
  var banco = criarBancoFalso({}, {});
  window.__banco = banco; DB = banco;
  window.firebase = { auth: function () { return { currentUser: { uid: 'uid-teste' }, onAuthStateChanged: function () { return function () {}; } }; }, database: { ServerValue: { TIMESTAMP: banco.SV } } };
  var dHoje = new Date(); var dOntem = new Date(); dOntem.setDate(dOntem.getDate() - 1); var dAmanha = new Date(); dAmanha.setDate(dAmanha.getDate() + 1);
  var cel = function (d) { return { v: 'Date(' + d.getFullYear() + ',' + d.getMonth() + ',' + d.getDate() + ')' }; };
  var linha = function (d) { return { c: [cel(d)].concat(S.planilha.map(function (x) { return { v: x }; })) }; };
  // a planilha com ontem, hoje e amanhã: depois da meia-noite, a lista do dia novo tem os mesmos hóspedes
  fetchSheet = function () { return Promise.resolve({ rows: [linha(dOntem), linha(dHoje), linha(dAmanha)] }); };
  PELUDINHOS.length = 0;
  S.peludinhos.forEach(function (p) { PELUDINHOS.push(p); pelCadCache[pelKey(p)] = p.cad || {}; banco.poe('daycare/cadastro/' + pelKey(p), Object.assign({ n: p.n, tutor: p.tutor }, p.cad || {})); });
  CARTEIRA_CARREGADA = true;
  almCadCache = S.almoco || {}; ALM_CAD_CACHE = S.almoco || {}; ALM_CAD_TENTOU = true;
  banco.poe('daycare/almoco-cad', S.almoco || {});
  Object.keys(S.banco || {}).forEach(function (p) { banco.poe(p, S.banco[p]); });
  ALERTAS_CACHE = S.alertas || {};
  banco.poe('auaulandia/alertas', S.alertas || {});
  if (typeof _cfIndexarEstadias === 'function') _cfIndexarEstadias(S.estadias || {});
  // a pessoa está com o celular na mão: sem a trava de inatividade e sem a recarga do aparelho parado durante a prova
  INAT_LIMITE_MS = 24 * 3600 * 1000; RECARGA_PARADO_MS = 24 * 3600 * 1000;
  aplicarLogin({ monId: 'plantonista-teste', pessoa: 'Plantonista Teste', nome: 'Plantonista', role: S.papel || 'plantonista' });
  try { sessionStorage.setItem('zeluz_pessoa_turno', 'Plantonista Teste'); } catch (e) { /* sem sessão, a dose pede o nome */ }
  // a agenda da casa em memória, como no login (o ouvinte de auaulandia/medicacao-agenda, MED_AGENDA_GERAL)
  if (S.agendaDaCasa !== false) DB.ref('auaulandia/medicacao-agenda').on('value', function (s) { MED_AGENDA_GERAL = s.val() || {}; MED_AGENDA_GERAL_CARREGADA = true; });
  try { carregarHospedes(); } catch (e) { /* a lista se acerta na próxima leitura */ }
  return true;
}

const K = { bis: 'biscoito teste__rita teste', mel: 'mel teste__joana teste', thor: 'thor teste__carlos teste' };
const ontemDe = (dia) => { const d = new Date(dia + 'T12:00:00-03:00'); d.setDate(d.getDate() - 1); return d.toISOString().slice(0, 10); };
const amanhaDe = (dia) => { const d = new Date(dia + 'T12:00:00-03:00'); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); };
// dia = 'AAAA-MM-DD' (o dia da tela); o = variações do caso
function cenario(dia, o) {
  o = o || {};
  const ontem = ontemDe(dia), amanha = amanhaDe(dia);
  const P = [
    { n: 'Biscoito Teste', tutor: 'Rita Teste', raca: 'Spitz Alemão', cad: o.bisCad || { alergia: 'frango', restricao: 'sem grãos', ansioso: 'Sim' } },
    { n: 'Mel Teste', tutor: 'Joana Teste', raca: 'SRD', cad: { alergia: 'peixe', restricao: 'sem grãos' } },
    { n: 'Thor Teste', tutor: 'Carlos Teste', raca: 'SRD', cad: o.thorCad || { restricao: 'lactose' } },
  ];
  const est = (p, f) => ({ nome: p.n, tutor: p.tutor, refKey: (p.n + '__' + p.tutor).toLowerCase(), status: 'ativa', entrada: ontem, saida: '2026-11-08', ficha: f });
  const estadias = {
    est1: est(P[0], { obsGeral: 'Tutora pediu para olhar se ele manca à noite', medObs: 'Dar o comprimido escondido no petisco',
      alim: { unidade: 'gramas', marca: 'Ração Teste Natural', obs: 'Servir morno, em pote raso', refs: { fixas: { jantar: { on: true, racao: '80' }, cafe: { on: true, racao: '60' } } } } }),
    est2: est(P[1], { obsGeral: '', alim: { unidade: 'gramas', marca: 'Comida natural Teste (geladeira)', obs: '', refs: { fixas: { jantar: { on: true, natural: '150 g' }, cafe: { on: true, natural: '100 g' } } } } }),
  };
  if (o.semRacao) estadias.est1.alimentacao = { sem_racao: true };
  const banco = {};
  const itens = { a1: { nome: 'Apoquel Teste', q: '1', u: 'comprimido', horarios: ['08:00', '20:00'], tipo: 'medicamento', continuo: true, dataInicio: '2026-10-01' } };
  if (o.colirio) itens.c1 = { nome: 'Colírio Teste', q: '1', u: 'gota', horarios: [].concat(o.colirio), tipo: 'medicamento', continuo: true, dataInicio: '2026-10-01' };
  Object.assign(itens, o.itens || {});
  if (o.semRemedio) Object.keys(itens).forEach((k) => delete itens[k]);
  banco['auaulandia/medicacao-agenda/' + K.bis + '/itens'] = itens;
  banco['auaulandia/medicacao-agenda/' + K.bis + '/_ts'] = 1;
  if (o.itensMel) { banco['auaulandia/medicacao-agenda/' + K.mel + '/itens'] = o.itensMel; banco['auaulandia/medicacao-agenda/' + K.mel + '/_ts'] = 1; }
  const logDia = {};
  if (o.dose08 !== false) logDia['a1_08-00'] = { quem: 'Plantonista Teste', ts: new Date(dia + 'T08:05:00-03:00').getTime(), horario: '08:00', nome: 'Apoquel Teste' };
  Object.assign(logDia, o.logDia || {});
  banco['auaulandia/medicacao-log/' + dia + '/' + K.bis] = logDia;
  if (o.logAmanha) banco['auaulandia/medicacao-log/' + amanha + '/' + K.bis] = o.logAmanha;
  // o pernoite sem check-in (lançado à mão): repete o almoço do Day Care
  banco['auaulandia/manuais/' + dia] = { m1: { nome: P[2].n, tutor: P[2].tutor, raca: 'SRD', refKey: K.thor, noites: 2 } };
  banco['auaulandia/manuais/' + amanha] = { m1: { nome: P[2].n, tutor: P[2].tutor, raca: 'SRD', refKey: K.thor, noites: 1 } };
  const almoco = {}; almoco[K.thor] = { alim: 'Ração Teste Light', quant: '90 g', restr: 'sem grãos' };
  const alertas = {};
  if (o.alertas !== false) {
    const ts = new Date(dia + 'T18:00:00-03:00').getTime();
    const fim = new Date(dia + 'T12:00:00-03:00'); fim.setDate(fim.getDate() + 2);
    alertas[K.bis] = {
      x1: { txt: 'Suspeita de virose — afastado dos outros', quem: 'Monitora Teste', ts: ts, desde: ontem, ate: 'pernoite', ateTs: fim.getTime() },
      x2: { txt: 'Dorme sozinho — não aceita os outros', quem: 'Monitora Teste', ts: ts - 60000, desde: ontem, ate: 'tirar', ateTs: 0 },
    };
  }
  return { peludinhos: P, estadias, banco, almoco, alertas, papel: o.papel || 'plantonista', agendaDaCasa: o.agendaDaCasa,
    planilha: ['Biscoito Teste / Rita Teste / Spitz Alemão', 'Mel Teste / Joana Teste / SRD'] };
}

// ================================================================== abrir o app e mexer nele
let NAVEGADOR = null;
async function abrir(quando, S) {
  const ctx = await NAVEGADOR.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, timezoneId: 'America/Sao_Paulo' });
  const page = await ctx.newPage();
  const erros = [];
  // «prevSecVirar is not defined»: o ontoggle das sanfonas do Plantão que nascem abertas dispara antes de o script principal carregar
  // (acontece igual no master; não é desta story).
  page.on('pageerror', (e) => { const t = String((e && e.message) || e).slice(0, 200); if (!/prevSecVirar is not defined/.test(t)) erros.push(t); });
  await page.route(/^https?:/, (r) => r.abort());
  await page.addInitScript(BANCO_SRC + '\nwindow.criarBancoFalso=criarBancoFalso;');
  await page.clock.install({ time: new Date(quando) });
  await page.goto('file://' + APP);
  await page.waitForFunction(() => document.readyState === 'complete' && typeof aplicarLogin === 'function' && typeof abrirPlantao === 'function' && typeof PELUDINHOS !== 'undefined', null, { timeout: 30000 });
  await page.evaluate('(' + montarPlantao.toString() + ')(' + JSON.stringify(S) + ')');
  await page.waitForFunction(() => document.querySelectorAll('#hospGrid .pet:not(.add)').length >= 3, null, { timeout: 20000 });
  await esperar(800);
  return { ctx, page, erros };
}
async function semAlarme(page) { await page.evaluate(() => { const d = document.getElementById('despMed'); if (d && !despMedNaTela) d.style.display = 'none'; }); }
async function tocarHospede(page, nome) {
  await semAlarme(page);
  const cards = await page.$$('#hospGrid .pet:not(.add)');
  let achou = false;
  for (const c of cards) { const t = await c.$eval('.nm', (e) => e.innerText); if (t.indexOf(nome) === 0) { await c.scrollIntoViewIfNeeded(); await c.tap(); achou = true; break; } }
  assert.ok(achou, 'cartão ausente: ' + nome);
  await page.waitForFunction(() => document.getElementById('hosp-ficha').style.display === 'block', null, { timeout: 10000 });
  await page.waitForFunction(() => typeof MAG_RESUMO !== 'undefined' && !MAG_RESUMO.carregando, null, { timeout: 10000 }).catch(() => {});
  await esperar(500);
  await page.evaluate(() => window.scrollTo(0, 0)); await esperar(250);
}
async function voltar(page) { await page.evaluate(() => fecharPlantao()); await esperar(300); }
// o relógio anda `ms` e depois mais 31 s (uma batida do relógio da ficha, que é de 30 s)
async function andar(page, ms) { await page.clock.fastForward(ms); await esperar(300); await page.clock.fastForward(31000); await esperar(600); }
async function irAte(page, iso) { const agora = await page.evaluate(() => Date.now()); await andar(page, Math.max(0, Date.parse(iso) - agora - 31000)); }
const lerFicha = (page) => page.evaluate(() => {
  const c = document.getElementById('tp-med'), s = document.getElementById('tps-med');
  const vis = (el) => !!(el && getComputedStyle(el).display !== 'none' && el.offsetParent !== null);
  const faixa = document.getElementById('hf-ontem-faixa');
  return { fechado: c.classList.contains('collapsed'), pisca: c.classList.contains('tp-pisca'), ok: c.classList.contains('tp-ok'),
    est: (document.getElementById('tpe-med') || {}).innerText || '', sub: s.innerText, critico: Array.from(s.querySelectorAll('.tp-sub-critico')).map((x) => x.innerText).join(' | '),
    corCritico: (() => { const x = s.querySelector('.tp-sub-critico'); return x ? getComputedStyle(x).color : ''; })(),
    horas: Array.from(document.querySelectorAll('#magHoje .mag-hora')).map((d) => d.className.replace('mag-hora', '').trim() + ':' + d.innerText.replace(/\s+/g, ' ')),
    magTxt: (document.getElementById('magHoje') || {}).innerText || '',
    rotulo: document.getElementById('hf-datelabel').innerText, faixa: vis(faixa) ? faixa.innerText : '',
    alarme: (() => { const d = document.getElementById('despMed'); return d && getComputedStyle(d).display !== 'none' ? d.innerText.replace(/\s+/g, ' ') : ''; })(),
    ficha: document.getElementById('hosp-ficha').style.display, dataTela: dataKeyAtual(), hoje: zHojeISO() };
});
const corCritico = (page) => page.evaluate(() => { const d = document.createElement('div'); d.style.color = 'var(--crm-critico)'; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; });

// ================================================================== L — o arquivo
// L1 (controle): as decisões mais novas da Adriana continuam no código — o remédio travado no turno em renderMedAgendaHoje (cc12ba7),
// a refeição marcada só na ficha (refHojeFicha), o destaque do alto (#hfDestaque) e o Relatório da Noite único; e a área protegida.
prova('L1', 'as decisões mais novas continuam: remédio e refeição travados no turno, o refHojeFicha, o #hfDestaque, o Relatório da Noite único', () => {
  const r = funcao('renderMedAgendaHoje');
  assert.ok(/ZeluzPlantaoTurno\.doseNoTurno\(r\.h,_turnoMag\)/.test(r), 'renderMedAgendaHoje continua travada no turno');
  assert.ok(/Do outro plantão, sem registro: /.test(r) && /Avise a gestão\./.test(r), 'a linha da dose do outro plantão continua');
  const c = funcao('carregarFicha');
  assert.ok(/<div id="refHojeFicha">'\+/.test(c) && /refHojeFichaHTML\(currentHosp\)/.test(c), 'a refeição se marca só na ficha (refHojeFicha)');
  assert.ok(/relFichaKey\('noite'\)/.test(c) && /_ci0\.style\.display='none'/.test(c), 'o Relatório da Noite é o do relógio; o do Jantar fica escondido');
  assert.ok(/<div id="hfDestaque"><\/div>/.test(html) && /ZeluzPlantaoTurno\.doseNoTurno\(x,agora\)/.test(funcao('fichaDestaqueHTML')), 'o destaque do alto, travado no turno');
});


// L2: o código novo da ficha (não existe no master).
const NOVAS = ['fichaPor', 'fichaHoraTxt', 'fichaListaTxt', 'fichaDiaCurto', 'fichaPorHora', 'fichaMedResumo', 'fichaMedAutoZerar', 'fichaMedAutoAbrir',
  'fichaTextoContido', 'fichaRestrAlmoco', 'fichaNaoPodeLista', 'fichaTarjasExtraHTML', 'fichaTarjasExtraPintar', 'fichaAlimTopoHTML', 'fichaAlimTopoPintar',
  'fichaAlimResumoPrefixo', 'fichaOntemFaixaPintar', 'fichaItensHojeDe', 'fichaDosesHojeDe', 'fichaDosesHoje', 'fichaLogHoje',
  'fichaMedHojeProximas', 'fichaMedHojeTxt', 'fichaDoseHojeChegou', 'fichaEmUso', 'fichaVirarParaHoje', 'fichaMagDesatualizada', 'fichaMagOcupada',
  'fichaMagRefazer', 'fichaRelogioTick'];
// jantaSlotRender do master b95d180, com a linha da observação do SEM RAÇÃO de volta ao texto de lá: o resto da função não mudou.
const JANTA_NOVA = "        // 6.127: com check-in, a observação da comida é instrução de servir («Servir morno»), nunca «NÃO PODE»; sem check-in, é a restrição do almoço.\n"
  + "        +(a.obs?('<div>'+(a.fonte==='checkin'?'Observação da alimentação: ':'NÃO PODE: ')+escAttr(a.obs)+'</div>'):'')";
const JANTA_VELHA = "        +(a.obs?('<div>NÃO PODE: '+escAttr(a.obs)+'</div>'):'')";
const JANTA_MASTER = 'cb1e12fd9e8c16e0';
prova('L2', 'o código novo da ficha não grava no banco, não guarda nada no aparelho, não usa cor escrita à mão nem os prefixos protegidos; a passagem para hoje é o «Hoje» de sempre; a única leitura nova é o registro de hoje; jantaSlotRender só com a linha do SEM RAÇÃO', () => {
  NOVAS.forEach((nm) => {
    const f = funcao(nm);
    assert.ok(!/DB\s*\.\s*ref|\.once\(|\.set\(|\.update\(|\.transaction\(|\.ref\([^)]*\)\.remove\(|localStorage|sessionStorage|carregar[A-Z]|audit\(/.test(f), nm + ' não lê nem grava');
    assert.ok(!/^(ck|ckt|pt)/.test(nm) && !/pendAvisarChegada/.test(f), nm + ' fora da área protegida');
    assert.ok(!/#[0-9a-fA-F]{3,6}\b/.test(f), nm + ' sem cor escrita à mão');
  });
  assert.deepStrictEqual(NOVAS.filter((nm) => /fichaHoje\(|fichaMudaDia\(|goToToday\(|changeDate\(/.test(funcao(nm))), ['fichaVirarParaHoje'], 'só a passagem para hoje troca o dia');
  assert.ok(/\n    fichaHoje\(\);\n/.test(funcao('fichaVirarParaHoje')), 'pelo fichaHoje() de sempre');
  assert.deepStrictEqual(NOVAS.filter((nm) => /zMapaVivo\(|zMapaUma\(/.test(funcao(nm))), ['fichaLogHoje'], 'só fichaLogHoje abre o retrato');
  assert.ok(/var p='auaulandia\/medicacao-log\/'\+zHojeISO\(\)/.test(funcao('fichaLogHoje')) && /return medLogSemAnuladas\(m\.mapa\);/.test(funcao('fichaLogHoje')), 'o registro de hoje, e só ele, pelo filtro da anulada');
  assert.deepStrictEqual(NOVAS.filter((nm) => nm !== 'fichaLogHoje' && /fichaLogHoje\(true\)/.test(funcao(nm))), ['fichaRelogioTick'], 'só o relógio da ficha liga o registro');
  assert.ok(/if\(it\.suspenso \|\| medItemAnulado\(it\) \|\| !medVigenteEm\(it, hoje\)\) return;/.test(funcao('fichaDosesHojeDe')), 'a regra do alarme no dia de hoje');
  assert.deepStrictEqual(NOVAS.filter((nm) => /MED_AGENDA_TODOS/.test(funcao(nm))), [], 'nenhuma usa a fila do alarme montada para o dia da tela');
  assert.deepStrictEqual(NOVAS.filter((nm) => /bipDespertador\(|AudioContext|position:\s*sticky/.test(funcao(nm))), [], 'sem bip e sem faixa grudada (item 8 do pedido 68 fica de fora)');
  const ini = html.indexOf('setInterval(function(){ try{ if(!document.hidden) fichaRelogioTick();');
  assert.ok(ini > 0 && /30000\)/.test(html.slice(ini, ini + 200)), 'o relógio da ficha, de 30 em 30 segundos');
  assert.ok(/id="hf-ontem-faixa"[^>]*onclick="fichaHoje\(\)"/.test(html), 'a faixa de ontem leva para a de hoje pelo «Hoje» de sempre');
  const j = funcao('jantaSlotRender');
  assert.strictEqual(j.split(JANTA_NOVA).length - 1, 1, 'a linha nova do SEM RAÇÃO, uma vez só (o ramo «sem jantar lançado» continua com NÃO PODE)');
  // 6.131 (29/12/2026): a refeição marcada sem número diz «quantidade a confirmar» (antes, «sem quantidade lançada»), de propósito.
  const volta131 = j.replace("'quantidade a confirmar'", "'sem quantidade lançada'");
  assert.strictEqual(sha(volta131.replace(JANTA_NOVA, JANTA_VELHA)), JANTA_MASTER, 'o resto de jantaSlotRender igual ao master');
});

// ================================================================== C — no Chromium
// C1 (itens 3 e 4): a ficha aberta desde as 19h40; às 20h01 e às 20h40 o resumo e a hora das 20h acompanham o relógio, sem toque e
// sem ler nem gravar no banco; o atrasado vem primeiro, com o nome, em vermelho.
prova('C1', 'ficha aberta às 19h40: às 20h01 e às 20h40 o resumo diz «ATRASADA desde 20h: Apoquel Teste · próxima 22h: Colírio Teste» (o atrasado em vermelho) e a hora das 20h fica ATRASADA, sem toque e sem ler o banco', async () => {
  const { ctx, page, erros } = await abrir('2026-11-03T19:40:00-03:00', cenario('2026-11-03', { colirio: '22:00' }));
  try {
    await tocarHospede(page, 'Biscoito Teste');
    const antes = await lerFicha(page);
    assert.strictEqual(antes.sub, 'próxima 20h: Apoquel Teste', '19h40: ' + antes.sub);
    assert.ok(antes.pisca && /DAR/.test(antes.est), '19h40: pisca, a dose das 20h está a 20 minutos');
    assert.ok(antes.horas.some((h) => /^proxima:20:00/.test(h)) && !antes.horas.some((h) => /^08:00|atrasada/.test(h)), '19h40: ' + antes.horas.join(' | '));
    for (const [salto, hora] of [[21 * 60 * 1000, '20h01'], [39 * 60 * 1000, '20h40']]) {
      await andar(page, salto);
      const r = await lerFicha(page);
      assert.strictEqual(r.sub, 'ATRASADA desde 20h: Apoquel Teste · próxima 22h: Colírio Teste', hora + ': ' + r.sub);
      assert.strictEqual(r.critico, 'ATRASADA desde 20h: Apoquel Teste', hora + ': o atrasado em vermelho');
      assert.strictEqual(r.corCritico, await corCritico(page), hora + ': na cor --crm-critico');
      assert.ok(r.horas.some((h) => /^atrasada:20:00/.test(h)) && r.horas.some((h) => /^proxima:22:00/.test(h)), hora + ': a hora das 20h ATRASADA — ' + r.horas.join(' | '));
      assert.ok(r.pisca, hora + ': pisca com a dose atrasada');
    }
    // o relógio da ficha não lê nem grava
    const conta = await page.evaluate(() => { const L = __banco.log; const a = L.leituras.length, g = L.gravacoes.length; fichaRelogioTick(); fichaRelogioTick(); fichaTopicosPintar(); return { l: L.leituras.length - a, g: L.gravacoes.length - g }; });
    assert.deepStrictEqual(conta, { l: 0, g: 0 }, 'o relógio da ficha: zero leituras e zero gravações');
    // o alarme das 20h continua abrindo por cima da ficha
    const alarme = await page.evaluate(() => { despMedNaTela = null; checarDespertadorMed(); return new Promise((r) => setTimeout(() => { const d = document.getElementById('despMed'); r(d && getComputedStyle(d).display !== 'none' ? d.innerText.replace(/\s+/g, ' ') : ''); }, 600)); });
    assert.ok(/Biscoito Teste toma Apoquel Teste/.test(alarme), 'o alarme das 20h abre por cima da ficha: ' + alarme);
    assert.deepStrictEqual(erros, [], 'sem erro de página');
  } finally { await ctx.close(); }
});

// C2 (itens 1 e 2): a Medicação abre sozinha uma vez por abertura, só com dose DO PLANTÃO até 60 minutos à frente ou atrasada; o pisca
// também. A dose do outro plantão sem registro não abre nem pisca (às 19h40 o remédio das 8h não vira botão: 24/11), mas o resumo não
// fica verde e diz para avisar a gestão. O toque da pessoa vale mais.
prova('C2', 'a Medicação abre sozinha e pisca só com dose do plantão até 60 minutos à frente ou atrasada (19h40 e 19h00 abrem; 18h55, 14h e o suspenso, o anulado e o que terminou ontem não); a dose das 8h sem registro às 19h40 não abre e não deixa verde; o toque da pessoa vale mais', async () => {
  const { ctx, page, erros } = await abrir('2026-11-03T19:40:00-03:00', cenario('2026-11-03', { colirio: '22:00' }));
  try {
    const caso = async (hora, mudar) => {
      await voltar(page);
      await page.clock.setSystemTime(new Date('2026-11-03T' + hora + ':00-03:00'));
      await page.evaluate((m) => {
        const k = 'biscoito teste__rita teste', B = __banco;
        const base = { a1: { nome: 'Apoquel Teste', q: '1', u: 'comprimido', horarios: ['08:00', '20:00'], tipo: 'medicamento', continuo: true, dataInicio: '2026-10-01' },
          c1: { nome: 'Colírio Teste', q: '1', u: 'gota', horarios: [m.colirio || '22:00'], tipo: 'medicamento', continuo: true, dataInicio: '2026-10-01' } };
        const log = { 'a1_08-00': { quem: 'Plantonista Teste', ts: 1 } };
        (m.tirar || []).forEach((x) => delete log[x]);
        Object.assign(log, m.log || {});
        Object.keys(m.item || {}).forEach((x) => { base[x] = Object.assign({}, base[x], m.item[x]); });
        B.poe('auaulandia/medicacao-agenda/' + k + '/itens', base);
        B.poe('auaulandia/medicacao-log/2026-11-03/' + k, log);
      }, mudar || {});
      await tocarHospede(page, 'Biscoito Teste');
      return lerFicha(page);
    };
    let r = await caso('19:40');
    assert.ok(!r.fechado && r.pisca, '19h40, dose às 20h: abre e pisca — ' + JSON.stringify(r));
    r = await caso('19:00');
    assert.ok(!r.fechado && r.pisca, '19h00, dose às 20h (60 minutos): abre e pisca — ' + JSON.stringify(r));
    r = await caso('18:55');
    assert.ok(r.fechado && !r.pisca && r.sub === 'próxima 20h: Apoquel Teste' && r.est === '', '18h55, dose às 20h (65 minutos): fechada, sem piscar — ' + JSON.stringify(r));
    r = await caso('14:00', { colirio: '16:00' });
    assert.ok(r.fechado && !r.pisca && r.sub === 'próxima 16h: Colírio Teste', '14h, dose às 16h: fechada, sem piscar — ' + JSON.stringify(r));
    r = await caso('15:10', { colirio: '16:00' });
    assert.ok(!r.fechado && r.pisca, '15h10, dose às 16h (50 minutos): abre e pisca — ' + JSON.stringify(r));
    // a dose das 8h sem registro, às 19h40, com a das 20h dada e o Colírio às 22h: é do outro plantão (24/11) — não abre, não pisca e não fica verde
    r = await caso('19:40', { tirar: ['a1_08-00'], log: { 'a1_20-00': { quem: 'Plantonista Teste', ts: 2 } } });
    assert.ok(r.fechado && !r.pisca && !r.ok, '19h40, a das 8h sem registro: fechada, sem piscar, não verde — ' + JSON.stringify(r));
    assert.strictEqual(r.sub, 'próxima 22h: Colírio Teste · Do outro plantão, sem registro: 8h. Avise a gestão', '19h40: ' + r.sub);
    assert.strictEqual(r.critico, 'Do outro plantão, sem registro: 8h. Avise a gestão', 'a dose do outro plantão em vermelho');
    assert.ok(!r.horas.some((h) => /08:00/.test(h)) && /Do outro plantão, sem registro: 08:00\. Avise a gestão\./.test(r.magTxt), 'dentro do tópico, como no master: a linha para a gestão, sem botão');
    r = await caso('19:40', { tirar: ['a1_08-00'], log: { 'a1_20-00': { quem: 'Plantonista Teste', ts: 2 } }, item: { c1: { suspenso: true } } });
    assert.ok(r.fechado && !r.ok && r.critico === 'Do outro plantão, sem registro: 8h. Avise a gestão', '19h40, o plantão todo dado e a das 8h sem registro: nunca «tudo dado» — ' + JSON.stringify(r));
    r = await caso('21:40', { log: { 'a1_20-00': { quem: 'Plantonista Teste', ts: 2 } }, item: { c1: { suspenso: true } } });
    assert.ok(r.fechado && r.ok && r.sub === 'Todas as doses deste plantão foram registradas', 'remédio suspenso pela veterinária: fechada, e o plantão todo dado — ' + JSON.stringify(r));
    r = await caso('21:40', { log: { 'a1_20-00': { quem: 'Plantonista Teste', ts: 2 } }, item: { c1: { anulado: { por: 'Gestão Teste', ts: 1 } } } });
    assert.ok(r.fechado && !r.pisca, 'remédio lançado por engano (anulado): fechada — ' + JSON.stringify(r));
    r = await caso('21:40', { log: { 'a1_20-00': { quem: 'Plantonista Teste', ts: 2 } }, item: { c1: { continuo: false, dataFim: '2026-11-02' } } });
    assert.ok(r.fechado && !r.pisca, 'remédio que terminou ontem: fechada — ' + JSON.stringify(r));
    // o toque da pessoa vale mais: fechou, nenhum redesenho reabre
    r = await caso('19:40');
    assert.ok(!r.fechado, 'abriu sozinha');
    await page.tap('#tp-med .rel-head'); await esperar(300);
    await page.evaluate(() => { renderMedAgendaHoje(); fichaTopicosPintar(); fichaRelogioTick(); }); await andar(page, 0);
    assert.ok((await lerFicha(page)).fechado, 'a pessoa fechou: continua fechada depois dos redesenhos e do relógio');
    // o toque ANTES de a agenda chegar também vale
    await voltar(page);
    const cedo = await page.evaluate(() => { abrirPlantao(hospedes.findIndex((h) => /Biscoito/.test(h.nome))); const c = MAG_RESUMO.carregando === true; toggleRel('tp-med'); toggleRel('tp-med'); return c; });
    assert.ok(cedo, 'os dois toques foram com a agenda ainda carregando');
    await page.waitForFunction(() => !MAG_RESUMO.carregando, null, { timeout: 5000 }).catch(() => {});
    await esperar(400); await page.evaluate(() => { fichaTopicosPintar(); fichaRelogioTick(); }); await esperar(200);
    assert.ok((await lerFicha(page)).fechado, 'tocou antes de a agenda chegar: a Medicação não abre sozinha depois');
    // trocar de hóspede decide de novo: a Mel (sem remédio) não abre; o Biscoito de novo abre
    await voltar(page); await tocarHospede(page, 'Mel Teste');
    assert.ok((await lerFicha(page)).fechado, 'Mel, sem remédio: fechada');
    await voltar(page); await tocarHospede(page, 'Biscoito Teste');
    assert.ok(!(await lerFicha(page)).fechado, 'Biscoito de novo: decide de novo e abre');
    // a ficha de ontem não abre sozinha
    await page.evaluate(() => fichaMudaDia(-1)); await esperar(400);
    await page.waitForFunction(() => !MAG_RESUMO.carregando, null, { timeout: 5000 }).catch(() => {});
    await esperar(300);
    assert.ok((await lerFicha(page)).fechado, 'a ficha de ontem: fechada');
    assert.deepStrictEqual(erros, [], 'sem erro de página');
  } finally { await ctx.close(); }
  // aberta às 18h40 (plantão do dia: o remédio das 20h ainda não é deste plantão) e deixada aberta: às 19h01 a Medicação abre sozinha
  const b = await abrir('2026-11-03T18:40:00-03:00', cenario('2026-11-03'));
  try {
    await tocarHospede(b.page, 'Biscoito Teste');
    let r = await lerFicha(b.page);
    assert.ok(r.fechado && !r.pisca, '18h40: fechada — ' + JSON.stringify(r));
    await andar(b.page, 20 * 60 * 1000);   // 19h01
    r = await lerFicha(b.page);
    assert.ok(!r.fechado && r.pisca && r.sub === 'próxima 20h: Apoquel Teste', '19h01, com a ficha aberta desde as 18h40: abriu sozinha — ' + JSON.stringify(r));
    assert.deepStrictEqual(b.erros, [], 'sem erro de página');
  } finally { await b.ctx.close(); }
});

// C3 (itens 5 e 6): a ficha aberta na virada do dia não se apresenta como «Hoje» nem como «tudo dado».
prova('C3', 'ficha aberta das 23h55 às 0h05, 2h e 7h10: «Ontem · 03/11», a faixa «Esta ficha é de ontem», nunca verde, «2 doses de 03/11 sem registro (20h e 22h)» em vermelho; às 7h10, o remédio de hoje às 8h; a faixa leva para hoje', async () => {
  const { ctx, page, erros } = await abrir('2026-11-03T23:55:00-03:00', cenario('2026-11-03', { colirio: '22:00' }));
  try {
    await tocarHospede(page, 'Biscoito Teste');
    const a = await lerFicha(page);
    assert.strictEqual(a.sub, '2 ATRASADAS desde 20h: Apoquel Teste e Colírio Teste', '23h55: ' + a.sub);
    for (const [salto, hora] of [[10 * 60 * 1000, '0h05'], [(115) * 60 * 1000, '2h'], [(5 * 60 + 10) * 60 * 1000, '7h10']]) {
      await andar(page, salto);
      await semAlarme(page);
      const r = await lerFicha(page);
      assert.strictEqual(r.dataTela, '2026-11-03', hora + ': a ficha continua em 03/11 (a tela espera a ficha fechar)');
      assert.ok(/^Ontem · 03\/11\/2026/.test(r.rotulo), hora + ': o rótulo diz Ontem — ' + r.rotulo);
      const remHoje = hora === '7h10';
      assert.strictEqual(r.faixa, remHoje ? 'Esta ficha é de ontem. Remédio de hoje às 8h: toque para ver a de hoje' : 'Esta ficha é de ontem: toque para ver a de hoje', hora + ': a faixa no alto da ficha');
      assert.ok(!r.ok && !/tudo dado/.test(r.est + r.sub), hora + ': nunca verde «tudo dado» — ' + JSON.stringify(r));
      assert.strictEqual(r.est, 'Ficha de ontem', hora + ': o estado neutro «Ficha de ontem»');
      assert.strictEqual(r.critico, '2 doses de 03/11 sem registro (20h e 22h)' + (remHoje ? ' | Remédio de hoje às 8h: Apoquel Teste' : ''), hora + ': ' + r.sub);
      assert.ok(!r.horas.some((h) => /atrasada|proxima/.test(h)), hora + ': a ficha de ontem não diz ATRASADA nem PRÓXIMA DOSE como se fosse hoje — ' + r.horas.join(' | '));
    }
    // a faixa leva para a de hoje (com a pergunta da dose de ontem, quando houver)
    await semAlarme(page);
    await page.tap('#hf-ontem-faixa'); await esperar(500);
    const ir = await page.$('text=Ir para hoje mesmo assim'); if (ir) { await ir.tap(); await esperar(800); }
    const h = await lerFicha(page);
    assert.strictEqual(h.dataTela, '2026-11-04', 'a ficha passou para hoje');
    assert.strictEqual(h.faixa, '', 'a faixa some com a ficha de hoje');
    assert.deepStrictEqual(erros, [], 'sem erro de página');
  } finally { await ctx.close(); }
});

// C4 (item 7): a ficha segurada em ontem passa sozinha para hoje na hora de uma dose de hoje, e o alarme de sempre toca por cima dela.
// Antes disso, a faixa e o resumo avisam do remédio de hoje. O teclado aberto segura (e a faixa avisa); o Relatório da Noite pela
// metade não segura (o rascunho fica no banco desde 27/11 e volta na ficha de hoje). Quem não recebe o alarme fica em ontem.
const LOG_0311_TUDO_DADO = { 'a1_08-00': { quem: 'Plantonista Teste', ts: 1 }, 'a1_20-00': { quem: 'Plantonista Teste', ts: 2 }, 'c1_00-15': { quem: 'Plantonista Teste', ts: 3 } };
const TEXTO_NOITE = 'Plantonista Teste: dormiu bem até agora';
prova('C4', 'ficha aberta às 23h55, tudo de 03/11 dado e o Colírio às 0h15: às 0h05 a faixa e o resumo avisam do remédio de hoje; às 0h16 a ficha passou para hoje e o alarme toca por cima dela; o teclado aberto segura e avisa; o Relatório da Noite pela metade não segura nem se perde; a Gestão fica em ontem', async () => {
  const { ctx, page, erros } = await abrir('2026-11-03T23:55:00-03:00', cenario('2026-11-03', { colirio: '00:15', logDia: LOG_0311_TUDO_DADO }));
  try {
    await tocarHospede(page, 'Biscoito Teste');
    const g0 = await page.evaluate(() => __banco.log.gravacoes.length);
    await andar(page, 10 * 60 * 1000);   // 0h05
    let r = await lerFicha(page);
    assert.ok(r.dataTela === '2026-11-03' && /^Ontem · 03\/11\/2026/.test(r.rotulo) && r.alarme === '', '0h05: a ficha ainda em ontem, sem alarme — ' + JSON.stringify(r));
    assert.strictEqual(r.faixa, 'Esta ficha é de ontem. Remédio de hoje às 0h15: toque para ver a de hoje', '0h05: a faixa avisa do remédio de hoje');
    assert.strictEqual(r.sub, 'Todas as doses de 03/11 registradas · Remédio de hoje às 0h15: Colírio Teste', '0h05: ' + r.sub);
    assert.strictEqual(r.critico, 'Remédio de hoje às 0h15: Colírio Teste', '0h05: o remédio de hoje em vermelho');
    await irAte(page, '2026-11-04T00:16:00-03:00');
    r = await lerFicha(page);
    assert.ok(r.ficha === 'block' && r.dataTela === '2026-11-04' && /^Hoje · 04\/11\/2026/.test(r.rotulo) && r.faixa === '', '0h16: a ficha passou para hoje, aberta — ' + JSON.stringify(r));
    assert.ok(/Biscoito Teste toma Colírio Teste/.test(r.alarme), '0h16: o alarme do Colírio toca por cima da ficha — ' + JSON.stringify(r));
    const grav = await page.evaluate((g) => __banco.log.gravacoes.slice(g).map((x) => x.path).filter((p) => /medicacao|relatorios/.test(p)), g0);
    assert.deepStrictEqual(grav, [], 'a passagem para hoje não grava dose nem relatório');
    assert.deepStrictEqual(erros, [], 'sem erro de página');
  } finally { await ctx.close(); }
  // o teclado aberto num campo da ficha: espera e a faixa avisa; fora do campo, passa e toca
  const b = await abrir('2026-11-03T23:55:00-03:00', cenario('2026-11-03', { colirio: '00:15', logDia: LOG_0311_TUDO_DADO }));
  try {
    const pg = b.page;
    await tocarHospede(pg, 'Biscoito Teste');
    await pg.evaluate(() => { const c = document.getElementById('tp-med'); if (c.classList.contains('collapsed')) toggleRel('tp-med'); });
    await pg.focus('#magAvNome');
    await irAte(pg, '2026-11-04T00:16:00-03:00');
    let r = await lerFicha(pg);
    const v = await pg.evaluate(() => fichaVirarParaHoje());
    assert.ok(v === 'espera: campo com o cursor' && r.dataTela === '2026-11-03' && r.faixa === 'Esta ficha é de ontem. Remédio de hoje às 0h15: toque para ver a de hoje' && r.critico === 'Remédio de hoje às 0h15: Colírio Teste',
      '0h16 com o cursor no campo: espera, e a faixa e o resumo avisam — ' + v + ' / ' + JSON.stringify(r));
    await pg.evaluate(() => document.activeElement && document.activeElement.blur());
    await andar(pg, 0);
    r = await lerFicha(pg);
    assert.ok(r.dataTela === '2026-11-04' && /Biscoito Teste toma Colírio Teste/.test(r.alarme), 'fora do campo: passou para hoje e o alarme toca — ' + JSON.stringify(r));
    assert.deepStrictEqual(b.erros, [], 'sem erro de página');
  } finally { await b.ctx.close(); }
  // o Relatório da Noite pela metade (marcado e escrito, sem assinar): não segura a ficha; na de hoje, o que foi marcado continua lá
  const c = await abrir('2026-11-03T23:55:00-03:00', cenario('2026-11-03', { colirio: '00:15', logDia: LOG_0311_TUDO_DADO }));
  try {
    const pg = c.page;
    await tocarHospede(pg, 'Biscoito Teste');
    await pg.evaluate(() => toggleRel('card-noite')); await esperar(300);
    const marcou = await pg.evaluate(() => { const b = document.querySelector('#card-noite .obsline .seg button'); b.click(); return { q: b.closest('.obsline').querySelector('.q').textContent.trim(), v: b.textContent.trim() }; });
    await pg.fill('#card-noite textarea', TEXTO_NOITE);
    await pg.evaluate(() => document.activeElement && document.activeElement.blur());
    await esperar(1200);
    await irAte(pg, '2026-11-04T00:16:00-03:00');
    const r = await lerFicha(pg);
    const rel = await pg.evaluate((q) => { const l = Array.from(document.querySelectorAll('#card-noite .obsline')).find((x) => (x.querySelector('.q') || {}).textContent.trim() === q); const on = l && l.querySelector('button.on');
      return { texto: document.querySelector('#card-noite textarea').value, marca: on ? on.textContent.trim() : '' }; }, marcou.q);
    assert.ok(r.dataTela === '2026-11-04' && /Biscoito Teste toma Colírio Teste/.test(r.alarme), 'o relatório pela metade não segura: passou para hoje e o alarme toca — ' + JSON.stringify(r));
    assert.deepStrictEqual(rel, { texto: TEXTO_NOITE, marca: marcou.v }, 'o que foi marcado e escrito na noite continua na ficha de hoje (o rascunho)');
    assert.deepStrictEqual(c.erros, [], 'sem erro de página');
  } finally { await c.ctx.close(); }
  // quem não recebe o alarme (a Gestão): a ficha fica em ontem — o alarme não é dela, e a virada não a tira do dia que ela lê
  const g = await abrir('2026-11-03T23:55:00-03:00', cenario('2026-11-03', { colirio: '00:15', logDia: LOG_0311_TUDO_DADO, papel: 'gestao' }));
  try {
    const pg = g.page;
    await pg.evaluate(() => irParaView('hospedagem')); await esperar(800);   // a Gestão entra pelo Início
    await tocarHospede(pg, 'Biscoito Teste');
    await irAte(pg, '2026-11-04T00:16:00-03:00');
    const r = await lerFicha(pg);
    const v = await pg.evaluate(() => fichaVirarParaHoje());
    assert.ok(v === 'espera: não recebe o alarme' && r.ficha === 'block' && r.dataTela === '2026-11-03' && r.alarme === '', 'Gestão às 0h16: a ficha fica em ontem — ' + v + ' / ' + JSON.stringify(r));
    assert.deepStrictEqual(g.erros, [], 'sem erro de página');
  } finally { await g.ctx.close(); }
});

// C5 (item 7): com a ficha segurada em ontem, a dose «de hoje» é a da agenda que vale HOJE (a regra do alarme: início, fim e frequência).
// O remédio que terminou ontem, o de terça (hoje, 04/11/2026, é quarta), o de dia sim, dia não que foi ontem, o suspenso e o anulado
// não avisam nem levam a ficha para hoje; o que começa hoje avisa e leva, com o alarme por cima. Com a agenda da casa em memória
// (MED_AGENDA_GERAL, como no aparelho) e só com a do FILHOt da ficha.
const NAO_VALEM_HOJE = { c1: { nome: 'Colírio Teste', q: '1', u: 'gota', horarios: ['00:15'], tipo: 'medicamento', continuo: false, dataInicio: '2026-10-25', dataFim: '2026-11-03' },
  f1: { nome: 'Vermífugo Teste', q: '1', u: 'comprimido', horarios: ['00:15'], tipo: 'medicamento', continuo: true, dataInicio: '2026-10-01', freq: { tipo: 'dias', dias: ['ter'] } },
  p1: { nome: 'Probiótico Teste', q: '1', u: 'sachê', horarios: ['00:15'], tipo: 'suplemento', continuo: true, dataInicio: '2026-11-03', freq: { tipo: 'alternado' } },
  s1: { nome: 'Gotas Suspensas Teste', q: '2', u: 'gota', horarios: ['00:15'], tipo: 'medicamento', continuo: true, dataInicio: '2026-10-01', suspenso: true },
  x1: { nome: 'Xarope Anulado Teste', q: '5', u: 'ml', horarios: ['00:15'], tipo: 'medicamento', continuo: true, dataInicio: '2026-10-01', anulado: { quem: 'Gestão Teste', ts: 1 } } };
const COMECA_HOJE = { n1: { nome: 'Antibiótico Teste', q: '1', u: 'comprimido', horarios: ['00:15'], tipo: 'medicamento', continuo: true, dataInicio: '2026-11-04' } };
const LOG_0311_COM_TODOS = Object.assign({}, LOG_0311_TUDO_DADO, { 'f1_00-15': { quem: 'Plantonista Teste', ts: 4 }, 'p1_00-15': { quem: 'Plantonista Teste', ts: 5 } });
prova('C5', 'ficha segurada em ontem: o remédio que terminou ontem, o de terça (hoje é quarta), o de dia sim, dia não, o suspenso e o anulado não avisam nem levam para hoje; o que começa hoje avisa às 0h05 e, às 0h16, leva a ficha para hoje com o alarme por cima (com a agenda da casa em memória e sem ela)', async () => {
  for (const casa of [true, false]) {
    const modo = casa ? '[agenda da casa] ' : '[só a do FILHOt] ';
    const a = await abrir('2026-11-03T23:55:00-03:00', cenario('2026-11-03', { logDia: LOG_0311_COM_TODOS, itens: NAO_VALEM_HOJE, agendaDaCasa: casa }));
    try {
      const page = a.page;
      await tocarHospede(page, 'Biscoito Teste');
      for (const quando of ['2026-11-04T00:05:00-03:00', '2026-11-04T00:16:00-03:00', '2026-11-04T00:40:00-03:00']) {
        await irAte(page, quando);
        const r = await lerFicha(page), v = await page.evaluate(() => (typeof fichaVirarParaHoje === 'function' ? fichaVirarParaHoje() : 'não existe'));
        assert.ok(r.dataTela === '2026-11-03' && r.faixa === 'Esta ficha é de ontem: toque para ver a de hoje' && r.alarme === '' && v === '', modo + quando.slice(11, 16) + ': nenhum remédio de hoje — ' + v + ' / ' + JSON.stringify(r));
        assert.ok(r.sub === 'Todas as doses de 03/11 registradas' && r.critico === '', modo + quando.slice(11, 16) + ': o resumo diz o mesmo — ' + r.sub);
      }
      assert.deepStrictEqual(a.erros, [], modo + 'sem erro de página');
    } finally { await a.ctx.close(); }
    const b = await abrir('2026-11-03T23:55:00-03:00', cenario('2026-11-03', { logDia: LOG_0311_COM_TODOS, itens: Object.assign({}, NAO_VALEM_HOJE, COMECA_HOJE), agendaDaCasa: casa }));
    try {
      const page = b.page;
      await tocarHospede(page, 'Biscoito Teste');
      await irAte(page, '2026-11-04T00:05:00-03:00');
      let r = await lerFicha(page);
      assert.ok(r.dataTela === '2026-11-03' && r.faixa === 'Esta ficha é de ontem. Remédio de hoje às 0h15: toque para ver a de hoje' && r.critico === 'Remédio de hoje às 0h15: Antibiótico Teste',
        modo + '0h05: a faixa e o resumo avisam só do que começa hoje — ' + JSON.stringify(r));
      await irAte(page, '2026-11-04T00:16:00-03:00');
      r = await lerFicha(page);
      assert.ok(r.ficha === 'block' && r.dataTela === '2026-11-04' && /^Hoje · 04\/11\/2026/.test(r.rotulo) && /Biscoito Teste toma Antibiótico Teste/.test(r.alarme) && !/Colírio|Vermífugo|Probiótico|Suspensas|Anulado/.test(r.alarme),
        modo + '0h16: a ficha passou para hoje e o alarme do Antibiótico toca por cima dela — ' + JSON.stringify(r));
      assert.deepStrictEqual(b.erros, [], modo + 'sem erro de página');
    } finally { await b.ctx.close(); }
  }
});

// C6 (item 7, sem dose dupla): a dose de hoje registrada em outro aparelho cala o aviso da ficha segurada em ontem, na hora; anulada, o
// aviso volta. A única leitura nova é o registro de hoje (o mesmo retrato do alarme); este aparelho não grava nenhuma dose.
prova('C6', 'a dose de hoje registrada em outro aparelho às 0h12 cala a faixa e o resumo na hora, e a ficha não passa para hoje (sem dose dupla); anulada, o aviso volta; só o registro de hoje é lido a mais', async () => {
  const { ctx, page, erros } = await abrir('2026-11-03T23:55:00-03:00', cenario('2026-11-03', { colirio: '00:15', logDia: LOG_0311_TUDO_DADO }));
  try {
    await tocarHospede(page, 'Biscoito Teste');
    const L0 = await page.evaluate(() => ({ l: __banco.log.leituras.length, g: __banco.log.gravacoes.length, lidas: __banco.log.leituras.map((x) => x.op + ' ' + x.path) }));
    await irAte(page, '2026-11-04T00:05:00-03:00');
    let r = await lerFicha(page);
    assert.ok(/Remédio de hoje às 0h15/.test(r.faixa) && r.critico === 'Remédio de hoje às 0h15: Colírio Teste', '0h05: avisa — ' + JSON.stringify(r));
    await irAte(page, '2026-11-04T00:09:00-03:00');
    const entregue = await page.evaluate((k) => {
      const P = 'auaulandia/medicacao-log/2026-11-04';
      window.__banco.poe(P + '/' + k + '/c1_00-15', { quem: 'Outra Plantonista Teste', ts: Date.now() });
      const m = Z_MAPAS[P]; if (!m || !m.pronto) return 'sem o retrato vivo de hoje';
      m.mapa[k] = window.__banco.ler(P + '/' + k); Object.keys(m.slots).forEach((x) => m.slots[x](m.mapa));
      return Object.keys(m.slots).join(',');
    }, K.bis);
    assert.ok(/_fichaDoseHoje/.test(entregue), 'a ficha escuta o registro de hoje: ' + entregue);
    await esperar(300);
    r = await lerFicha(page);
    assert.ok(r.faixa === 'Esta ficha é de ontem: toque para ver a de hoje' && r.sub === 'Todas as doses de 03/11 registradas' && r.critico === '', '0h09, logo depois do registro (sem esperar a batida): o aviso cala — ' + JSON.stringify(r));
    for (const quando of ['2026-11-04T00:16:00-03:00', '2026-11-04T02:00:00-03:00']) {
      await irAte(page, quando);
      r = await lerFicha(page);
      const v = await page.evaluate(() => fichaVirarParaHoje());
      assert.ok(r.dataTela === '2026-11-03' && r.alarme === '' && v === '', quando.slice(11, 16) + ': a ficha não passa para hoje e nenhum alarme do Colírio (dado em outro aparelho) — ' + v + ' / ' + JSON.stringify(r));
    }
    // a anulada não conta: anulado o registro da outra plantonista, o aviso volta e a ficha passa para hoje com o alarme
    await page.evaluate((k) => { const P = 'auaulandia/medicacao-log/2026-11-04', m = Z_MAPAS[P];
      window.__banco.poe(P + '/' + k + '/c1_00-15', { quem: 'Outra Plantonista Teste', ts: Date.now(), anulada: { quem: 'Gestão Teste', ts: Date.now() } });
      m.mapa[k] = window.__banco.ler(P + '/' + k); Object.keys(m.slots).forEach((x) => m.slots[x](m.mapa)); }, K.bis);
    await esperar(300);
    r = await lerFicha(page);
    assert.ok(/Remédio de hoje às 0h15/.test(r.faixa) && r.critico === 'Remédio de hoje às 0h15: Colírio Teste', 'a dose anulada volta a avisar — ' + JSON.stringify(r));
    await andar(page, 0);
    r = await lerFicha(page);
    assert.ok(r.dataTela === '2026-11-04' && /Biscoito Teste toma Colírio Teste/.test(r.alarme), 'a dose anulada: a ficha passa para hoje e o alarme toca — ' + JSON.stringify(r));
    const D = await page.evaluate(() => ({ lidas: __banco.log.leituras.map((x) => ({ op: x.op, path: x.path })), grav: __banco.log.gravacoes.map((x) => x.path) }));
    const antes = new Set(L0.lidas);
    const novasLog = Array.from(new Set(D.lidas.slice(L0.l).filter((x) => /medicacao-log\/2026-11-04/.test(x.path) && !antes.has(x.op + ' ' + x.path)).map((x) => x.path.split('/').slice(0, 3).join('/'))));
    assert.deepStrictEqual(novasLog, ['auaulandia/medicacao-log/2026-11-04'], 'do registro de hoje, só ele: ' + novasLog.join(', '));
    assert.deepStrictEqual(D.grav.slice(L0.g).filter((p) => /medicacao-log/.test(p)), [], 'este aparelho não grava nenhuma dose');
    assert.deepStrictEqual(erros, [], 'sem erro de página');
  } finally { await ctx.close(); }
});

// C7 (item 8): os alertas desta estadia ficam à vista, sem tocar, numa tarja só, na faixa do alto (logo depois da tarja da alergia e antes
// dos tópicos); o resumo do ALERTA mostra só o que a faixa do alto não mostra. A restrição do almoço do Day Care entra na faixa quando o
// cadastro tem outra (item 9). A medida da primeira tela no celular (o que cabe em 667 px) é da parte 2 desta conferência.
prova('C7', 'os alertas da estadia («Suspeita de virose…», «Dorme sozinho…») ficam à vista, sem tocar, numa tarja só na faixa do alto; o resumo do ALERTA mostra só o que a faixa não mostra; «RESTRIÇÃO (almoço do Day Care): sem grãos» na faixa do Thor', async () => {
  const ler = (page) => page.evaluate(() => {
    const vis = (t) => Array.from(document.querySelectorAll('#hosp-ficha *')).filter((e) => e.children.length === 0 && e.innerText && e.innerText.indexOf(t) >= 0 && e.offsetParent !== null)
      .map((e) => { const b = e.getBoundingClientRect(), tp = document.getElementById('tp-alerta').getBoundingClientRect(), al = document.getElementById('hf-pills');
        return { naFaixa: !!e.closest('#hf-pills-extra'), antesDosTopicos: b.bottom <= tp.top, colada: !!al && al.offsetHeight > 0 && Math.abs(b.top - al.getBoundingClientRect().bottom) <= 24,
          fechadoEmTopico: !!e.closest('.rel-card.collapsed .rel-body') }; });
    return { virose: vis('Suspeita de virose'), dorme: vis('Dorme sozinho'), sub: document.getElementById('tps-alerta').innerText, n: document.getElementById('tpn-alerta').innerText,
      est: (document.getElementById('tpe-alerta') || {}).innerText || '', subVisivel: getComputedStyle(document.getElementById('tps-alerta')).display !== 'none',
      pills: document.getElementById('hf-pills').innerText.replace(/\s+/g, ' '), tarjas: Array.from(document.querySelectorAll('#hf-pills-extra .alert-pill')).map((x) => x.innerText.replace(/\s+/g, ' ')) };
  });
  const { ctx, page, erros } = await abrir('2026-11-03T19:40:00-03:00', cenario('2026-11-03'));
  try {
    await tocarHospede(page, 'Biscoito Teste');
    let r = await ler(page);
    assert.ok(r.virose.some((x) => x.naFaixa && x.antesDosTopicos && x.colada && !x.fechadoEmTopico), 'a virose à vista, na faixa do alto, logo depois das tarjas da alergia e da restrição: ' + JSON.stringify(r.virose));
    assert.ok(r.dorme.some((x) => x.naFaixa && x.antesDosTopicos && !x.fechadoEmTopico), '«Dorme sozinho» à vista, na faixa do alto: ' + JSON.stringify(r.dorme));
    assert.deepStrictEqual(r.tarjas, ['ALERTA: Suspeita de virose — afastado dos outros · Dorme sozinho — não aceita os outros'], 'os dois alertas da estadia numa tarja só');
    assert.ok(r.sub === '' && !r.subVisivel && r.n === '3' && /LER/.test(r.est), 'o resumo do ALERTA não repete a faixa: ' + JSON.stringify(r));
    await voltar(page); await tocarHospede(page, 'Thor Teste');
    r = await ler(page);
    assert.ok(/RESTRIÇÃO: lactose/.test(r.pills), 'a faixa de sempre: ' + r.pills);
    assert.deepStrictEqual(r.tarjas, ['RESTRIÇÃO (almoço do Day Care): sem grãos'], 'a restrição do almoço que o cadastro não tem vira tarja');
    assert.deepStrictEqual(erros, [], 'sem erro de página');
  } finally { await ctx.close(); }
  // um alerta fixo de convivência (não aparece na faixa do alto): é ele que o resumo mostra
  const S = cenario('2026-11-03'); S.peludinhos[0].cad.alertas_fixos = { mach: { on: true, quem: 'Gestão Teste', ts: 1 } };
  const b = await abrir('2026-11-03T19:40:00-03:00', S);
  try {
    await tocarHospede(b.page, 'Biscoito Teste');
    const r = await ler(b.page);
    assert.ok(r.sub === 'NÃO pode ficar com MACHOS' && r.subVisivel && r.n === '4', 'o resumo com o fixo que a faixa não mostra: ' + JSON.stringify(r));
    assert.deepStrictEqual(b.erros, [], 'sem erro de página');
  } finally { await b.ctx.close(); }
  // o caso-base: o cadastro sem restrição e o almoço com «sem grãos» — continua «RESTRIÇÃO: sem grãos» na faixa, sem tarja repetida
  const c = await abrir('2026-11-03T19:40:00-03:00', cenario('2026-11-03', { thorCad: {} }));
  try {
    await tocarHospede(c.page, 'Thor Teste');
    const r = await ler(c.page);
    assert.ok(/RESTRIÇÃO: sem grãos/.test(r.pills) && r.tarjas.length === 0, JSON.stringify(r));
    assert.deepStrictEqual(c.erros, [], 'sem erro de página');
  } finally { await c.ctx.close(); }
});

// C8 (itens 10 e 11): «NÃO PODE» em vermelho no alto da Alimentação e no começo do resumo dela; ANSIOSO dentro da Alimentação. A marcação
// da refeição do plantão continua no mesmo lugar (refHojeFicha). A alergia mudada com a ficha aberta redesenha o NÃO PODE.
prova('C8', 'Alimentação: começa por «NÃO PODE: frango · sem grãos» (vermelho, 16 px), com o ANSIOSO dentro; o resumo começa por «NÃO PODE: … · ANSIOSO: caixa própria · Falta marcar: jantar»; Thor com a alergia, a restrição do cadastro e a do almoço; a refeição continua marcada no mesmo lugar; a alergia nova chega sem reabrir', async () => {
  const { ctx, page, erros } = await abrir('2026-11-03T19:40:00-03:00', cenario('2026-11-03', { thorCad: { alergia: 'carne de porco', restricao: 'lactose' } }));
  try {
    const crit = await corCritico(page);
    const ler = () => page.evaluate(() => { const corpo = document.querySelector('#tp-alim .rel-body'); const n = document.querySelector('#hf-alim-topo .hf-naopode');
      return { primeiro: Array.from(corpo.children).filter((x) => getComputedStyle(x).display !== 'none')[0].id, txt: n ? n.innerText : '', px: n ? parseFloat(getComputedStyle(n).fontSize) : 0, cor: n ? getComputedStyle(n).color : '',
        ansioso: Array.from(document.querySelectorAll('#tp-alim .rel-body .alert-pill')).map((x) => x.innerText).join(' | '), resumo: document.getElementById('tps-alim').innerText,
        critico: Array.from(document.querySelectorAll('#tps-alim .tp-sub-critico')).map((x) => x.innerText).join(' | '),
        marcar: Array.from(document.querySelectorAll('#hf-alim-info #refHojeFicha .seg button')).map((b) => b.innerText.trim()).join(','), pisca: document.getElementById('tp-alim').classList.contains('tp-pisca') }; });
    await tocarHospede(page, 'Biscoito Teste');
    let r = await ler();
    assert.strictEqual(r.primeiro, 'hf-alim-topo', 'o NÃO PODE é o primeiro bloco da Alimentação');
    assert.strictEqual(r.txt, 'NÃO PODE: frango · sem grãos');
    assert.ok(r.px >= 16 && r.cor === crit, 'vermelho e com 16 px: ' + r.px + ' ' + r.cor);
    assert.strictEqual(r.ansioso, 'ANSIOSO: come em caixa própria — servir logo após quem tem banho', 'o ANSIOSO dentro da Alimentação');
    assert.ok(/^NÃO PODE: frango · sem grãos · ANSIOSO: caixa própria · Falta marcar: jantar$/.test(r.resumo), 'o resumo: ' + r.resumo);
    assert.strictEqual(r.critico, 'NÃO PODE: frango · sem grãos', 'o NÃO PODE do resumo em vermelho');
    assert.ok(r.pisca && /Comeu/.test(r.marcar), 'o jantar do plantão continua para marcar na ficha (refHojeFicha), e o tópico pisca como antes: ' + r.marcar);
    // a alergia mudada com a ficha aberta chega ao NÃO PODE e ao resumo, sem reabrir
    await page.evaluate(() => setHospAlergia('alergia', 'camarão')); await esperar(400);
    r = await ler();
    assert.ok(r.txt === 'NÃO PODE: camarão · sem grãos' && /^NÃO PODE: camarão · sem grãos/.test(r.resumo), 'a edição chegou: ' + r.txt + ' / ' + r.resumo);
    await voltar(page); await tocarHospede(page, 'Mel Teste');
    r = await ler();
    assert.ok(r.txt === 'NÃO PODE: peixe · sem grãos' && r.ansioso === '' && !/ANSIOSO/.test(r.resumo), 'Mel, sem ANSIOSO: ' + JSON.stringify(r));
    await voltar(page); await tocarHospede(page, 'Thor Teste');
    r = await ler();
    assert.ok(r.txt === 'NÃO PODE: carne de porco · lactose · sem grãos' && /^NÃO PODE: carne de porco · lactose · sem grãos · /.test(r.resumo), 'Thor, sem check-in: a alergia, a restrição do cadastro e a do almoço — ' + JSON.stringify(r));
    assert.deepStrictEqual(erros, [], 'sem erro de página');
  } finally { await ctx.close(); }
  // de dia (8h10), o mesmo NÃO PODE em cima do café e do almoço
  const b = await abrir('2026-11-03T08:10:00-03:00', cenario('2026-11-03'));
  try {
    await tocarHospede(b.page, 'Biscoito Teste');
    const r = await b.page.evaluate(() => ({ topo: (document.querySelector('#hf-alim-topo .hf-naopode') || {}).innerText || '', resumo: document.getElementById('tps-alim').innerText }));
    assert.ok(r.topo === 'NÃO PODE: frango · sem grãos' && /^NÃO PODE: frango · sem grãos · ANSIOSO: caixa própria · /.test(r.resumo), '8h10: ' + JSON.stringify(r));
    assert.deepStrictEqual(b.erros, [], 'sem erro de página');
  } finally { await b.ctx.close(); }
});

// C9 (item 12): no hóspede SEM RAÇÃO com check-in, a instrução da comida («Servir morno») nunca aparece como «NÃO PODE».
prova('C9', 'SEM RAÇÃO com check-in: a instrução da comida aparece como «Observação da alimentação: Servir morno, em pote raso» na Alimentação e nunca como «NÃO PODE: Servir morno…»; o NÃO PODE verdadeiro continua no alto', async () => {
  const { ctx, page, erros } = await abrir('2026-11-03T19:40:00-03:00', cenario('2026-11-03', { semRacao: true }));
  try {
    await tocarHospede(page, 'Biscoito Teste');
    const r = await page.evaluate(() => { const c = document.getElementById('tp-alim'); if (c.classList.contains('collapsed')) toggleRel('tp-alim');
      return { ficha: document.getElementById('hosp-ficha').innerText, alim: document.querySelector('#tp-alim .rel-body').innerText,
        naoPode: (document.querySelector('#hf-alim-topo .hf-naopode') || {}).innerText || '',
        linhas: Array.from(document.querySelectorAll('#hf-alim-info .janta-box > div')).map((d) => d.innerText.trim()) }; });
    assert.ok(!/NÃO PODE: Servir morno/.test(r.ficha), 'a instrução da comida não vira NÃO PODE: ' + r.alim);
    assert.ok(r.linhas.indexOf('Observação da alimentação: Servir morno, em pote raso') >= 0, 'a instrução com o rótulo certo: ' + JSON.stringify(r.linhas));
    assert.strictEqual(r.naoPode, 'NÃO PODE: frango · sem grãos', 'o NÃO PODE verdadeiro continua no alto');
    assert.ok(/SEM RAÇÃO — Biscoito Teste come a comida úmida da casa hoje/.test(r.alim), 'o aviso SEM RAÇÃO continua: ' + r.alim);
    assert.deepStrictEqual(erros, [], 'sem erro de página');
  } finally { await ctx.close(); }
});

// ================================================================== a rodada
(async () => {
  const sel = fila.filter((p) => !FILTRO.length || FILTRO.indexOf(p.id) >= 0);
  const precisaNav = sel.some((p) => p.id[0] === 'C');
  if (precisaNav && chromium) NAVEGADOR = await chromium.launch();
  const falhas = []; let ok = 0, pulado = 0;
  try {
    for (const p of sel) {
      if (p.id[0] === 'C' && !NAVEGADOR) { pulado += 1; console.log('  - PULADO ' + p.id + ' ' + p.nome + ' (sem Playwright)'); continue; }
      try { await p.fn(); ok += 1; console.log('  ✓ ' + p.id + ' ' + p.nome); }
      catch (e) { falhas.push(p.id + ' ' + p.nome); console.log('  ✗ ' + p.id + ' ' + p.nome + '\n      ' + String((e && e.message) || e).split('\n').slice(0, process.env.TUDO ? 400 : 8).join('\n      ')); }
    }
  } finally { if (NAVEGADOR) await NAVEGADOR.close(); }
  console.log('\nplantao-seguranca206: ' + ok + ' passaram, ' + falhas.length + ' falharam' + (pulado ? (', ' + pulado + ' puladas') : ''));
  if (falhas.length) { console.log('FALHARAM:\n  ' + falhas.join('\n  ')); process.exitCode = 1; }
})().catch((e) => { console.error(e); process.exitCode = 1; });

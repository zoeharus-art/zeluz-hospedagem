'use strict';

// Story 6.132 — o alarme do remédio nunca manda dar em dobro.
// Adriana, 29/12/2026: «ela ainda da o remédio e pode falar com a gestão a Márcia!» (99: a dose que passou da hora ainda é dada) e
// «somente a da hora / não as duas - senão é superdosagem» (106: duas doses do mesmo remédio esperando). Os dois piores erros que
// esta prova guarda: o app mandar dar uma dose que já foi dada (ou duas do mesmo remédio), e o app calar uma dose que ninguém deu.
//
// V… = as regras puras, num vm do Node, sem navegador (não precisam de trava). As outras rodam o index.html REAL no Chromium
// (toque, 360 ou 375 px, rede bloqueada, o banco de mentira da 6.94 e o relógio do Playwright). Só dados inventados («Teste»).
//
//   PROVAS=V node tests/alarme-uma-dose213.test.js        (as puras, 1 segundo)
//   PROVAS=A node tests/alarme-uma-dose213.test.js        (A já dado e fechado · B a dose da hora e a fila · C a senha · D de quem é e o
//                                                          tamanho · E outro aparelho, a virada e o recarregar · F e G volta 2 · H volta 3: o toque
//                                                          sem registro; H10 a H14 volta 4 · W os caminhos do QA — uma parte por vez)
//   APP213=/outro/index.html node tests/…                 (a mesma prova em outra cópia: o master, um mutante)
//   FUSO=UTC (o fuso do aparelho; por padrão, o do TZ, e sem TZ, America/Sao_Paulo)

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const APP = process.env.APP213 || path.join(__dirname, '..', 'auaulandia', 'index.html');
const html = fs.readFileSync(APP, 'utf8');
const T94 = fs.readFileSync(path.join(__dirname, 'zelozinha-tela94.test.js'), 'utf8');
const iBanco = T94.indexOf('function criarBancoFalso(');
const BANCO_SRC = T94.slice(iBanco, T94.indexOf('\nconst BANCO_SRC', iBanco));
const FILTRO = String(process.env.PROVAS || '').split(',').map((s) => s.trim()).filter(Boolean);
const FUSO = process.env.FUSO || process.env.TZ || 'America/Sao_Paulo';
process.env.TZ = FUSO;   // a prova e o aparelho no mesmo fuso
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { chromium = null; }

const fila = [];
function prova(id, nome, fn, tela) { fila.push({ id, nome, fn, tela: tela !== false }); }
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const HOJE = '2026-12-30', ONTEM = '2026-12-29';
// a hora do APARELHO (o fuso da prova): o alarme é todo no relógio dele
const as = (hhmm, dia, seg) => new Date((dia || HOJE) + 'T' + hhmm + ':' + String(seg || 0).padStart(2, '0')).getTime();

function funcao(nome) {
  const m = new RegExp('\\n  (async )?function ' + nome + '\\(').exec(html);
  assert.ok(m, 'função ausente: ' + nome);
  const inicio = m.index + 1, fim = html.indexOf('\n  }\n', inicio), linha = html.indexOf('\n', inicio);
  // a função de uma linha só acaba na própria linha
  if (/\}\s*(\/[/*].*)?$/.test(html.slice(inicio, linha)) && (html.slice(inicio, linha).split('{').length === html.slice(inicio, linha).split('}').length)) return html.slice(inicio, linha);
  return html.slice(inicio, fim + 4);
}
const linhaDe = (re) => { const m = re.exec(html); assert.ok(m, 'linha ausente: ' + re); return m[0]; };

// ================================================================== os textos da story, letra por letra
const MARCIA = 'a Gestão (Márcia)';
const T1 = 'Dê o remédio agora — este alarme não desaparece sozinho.';
const T2 = 'Remédio atrasado. Veja se alguém já deu. Se ninguém deu, dê agora. Na dúvida, fale com a Gestão (Márcia).';
const T3 = 'Dê só uma dose: a das 20:00. A das 08:00 ficou sem registro. Não dê as duas. Fale com a Gestão (Márcia) sobre a das 08:00.';
const T3_ATR = 'Remédio atrasado. Veja se alguém já deu a das 20:00. Se ninguém deu, dê só uma dose: a das 20:00. A das 08:00 ficou sem registro. Não dê as duas. Fale com a Gestão (Márcia) sobre a das 08:00.';
const T3_TRES = 'Dê só uma dose: a das 20:00. As das 08:00 e 14:00 ficaram sem registro. Não dê mais de uma. Fale com a Gestão (Márcia) sobre elas.';
const T4 = 'Não dê a das 08:00: este remédio já foi dado às 20:05. Fale com a Gestão (Márcia) sobre a das 08:00.';
const T5 = 'A dose das 08:00 deste remédio foi dada às 19:00, muito perto desta. Fale com a Gestão (Márcia) antes de dar.';
const T7 = 'Passou do horário seguro desta dose: não dê sem falar com a Gestão (Márcia).';
const T7_BEIRA = 'Está no limite do horário seguro desta dose: não dê sem falar com a Gestão (Márcia).';
const T9 = 'A dose NÃO foi registrada. Se você deu o remédio, toque de novo em «Dei o remédio».';
const T10 = 'A dose NÃO foi registrada. Quem deu o remédio toca em «Dei o remédio» e digita a própria senha.';
const T11 = 'Não consegui ler o registro. Confira se ninguém deu.';
const T14 = 'A das 08:00 foi registrada às 19:50. Se foi dada há pouco, fale com a Gestão (Márcia) antes de dar esta. Se foi dada na hora certa, dê esta agora.';
// volta 3 (QA132-04): o «Dei o remédio» que ainda não virou registro. T17: o texto do T5, letra por letra
const T16 = (hora, quem) => `${quem || 'Ana Plantão Teste'} tocou em «Dei o remédio» às ${hora}. Veja se alguém já deu. Se ninguém deu, dê agora. Na dúvida, fale com a Gestão (Márcia).`;
const T16_T3 = (hora) => `Ana Plantão Teste tocou em «Dei o remédio» às ${hora}. Veja se alguém já deu a das 20:00. Se ninguém deu, dê só uma dose: a das 20:00. A das 08:00 ficou sem registro. Não dê as duas. Fale com a Gestão (Márcia) sobre a das 08:00.`;
const T17 = (hora) => T5.replace('às 19:00', 'às ' + hora);
const ADIAR = 'ADIAR 5 min', NAO_VOU = 'Entendi — não vou dar', ENTENDI = 'Entendi';

// ================================================================== V — as regras puras (vm, sem navegador)
const PURAS = ['zHojeISO', 'magDoseId', 'medHoraHHMM', 'medMinutosDe', 'minutosAte', 'medDoseValendo', 'medDoseTsNoDia', 'medOntemTeto', 'medAtrasoTexto', 'medDiaAnterior', 'medDiaSeguinte', 'medRotuloDia',
  'medLogDaBatida', 'medUmaPorVez', 'medHoraTs', 'medTxHoras', 'medTxDuasDoses', 'medTxJaDada', 'medTxSemRegistro', 'medGrupoDaDose', 'medFilaEscolher', 'medDespTextos', 'medTardiaMarcar', 'medTardiaDoLog', 'medTardiaPerto', 'medTardiaAviso',
  'medRegistradaPerto', 'medNaoDarFeito', 'medCausa'];
// as da volta 3, e a medLogPorConfirmar da volta 4 (não existem na versão de antes: lá a prova falha pelo que o alarme diz, e não por falta da função)
const TOCOU = ['medTocouLer', 'medTocouGuardar', 'medTocouMarcar', 'medTocouTirar', 'medTocouRever', 'medTocouDaDose', 'medTocouTarde', 'medTxTocou', 'medLogPorConfirmar'].filter((n) => new RegExp('\\n  function ' + n + '\\(').test(html));
let V = null;
function mundoV(troca) {
  if (V && !troca) return V;
  const ctx = { console };
  vm.createContext(ctx);
  const src = [
    'var __agora=0; var __RD=Date; function relogio(ms){ __agora=ms; } Date=function(){ var a=Array.prototype.slice.call(arguments); if(!a.length) return new __RD(__agora); return new (Function.prototype.bind.apply(__RD,[null].concat(a)))(); }; Date.now=function(){ return __agora; }; Date.prototype=__RD.prototype;',
    'var MED_AGENDA_TODOS=[], despMedSnooze={}, despMedSnoozePend={}, despMedOntemPend={}, __medGravando=null, __medProvisorias={}, __ls={}, localStorage={getItem:function(k){ return k in __ls ? __ls[k] : null; }, setItem:function(k,v){ __ls[k]=String(v); }};',
    linhaDe(/\n  const DESP_ANTES_MIN=5;/).replace('const', 'var'),
    linhaDe(/\n  var MED_GESTAO=[^\n]*/), linhaDe(/\n  var MED_ATRASADA_MIN=[^\n]*/), linhaDe(/\n  var MED_ONTEM_TETO_MS=[^\n]*/), linhaDe(/\n  var MED_ONTEM_BEIRA_MS=[^\n]*/),
    linhaDe(/\n  var MED_TX_PASSOU=[^\n]*\n[^\n]*/), linhaDe(/\n  var __medTardia=\{\}[^\n]*/), linhaDe(/\n  var MED_LOG_BATIDA=[^\n]*/), linhaDe(/\n  var MED_NAO_VOU_DAR_TX=[^\n]*/), TOCOU.length ? linhaDe(/\n  var MED_TOQUES_KEY=[^\n]*/) : 'var __medTocou={};',
  ].concat(PURAS.concat(TOCOU).map(funcao)).join('\n');
  vm.runInContext(troca ? troca(src) : src, ctx, { filename: 'alarme-puro.js' });
  ctx.J = (s) => JSON.parse(vm.runInContext('JSON.stringify(' + s + ')', ctx) || 'null');
  ctx.R = (s) => vm.runInContext(s, ctx);
  if (!troca) V = ctx; return ctx;
}
const ag = (hs, o) => hs.map((h) => Object.assign({ key: 'bia teste__ana teste', itemId: 'apo_1', horario: h, nome: 'Apoquel Teste', hospNome: 'Bia Teste' }, o || {}));
const reg = (h, dia, o) => Object.assign({ itemId: 'apo_1', horario: '', quem: 'Rui Plantão Teste', ts: as(h, dia) }, o || {});
// o que o alarme diz da dose das `h`, às `hora`, com o registro `doDia` ({'08-00': {...}}) e a agenda `hs`
function diz(h, hora, hs, doDia, o) {
  const v = mundoV(), log = {}; o = o || {};
  Object.keys(doDia || {}).forEach((d) => { log['apo_1_' + d] = doDia[d]; });
  v.__a = ag(hs); v.__l = { 'bia teste__ana teste': log };
  v.R('relogio(' + as(hora, o.agoraDia, o.seg) + '); __medTardia={}; __medTocou={}; __medGravando=null; MED_AGENDA_TODOS=__a;' + (o.antes || ''));
  return v.J(`medDespTextos({key:'bia teste__ana teste', itemId:'apo_1', horario:'${h}'}, '${o.dia || HOJE}', ${as(hora, o.agoraDia, o.seg)}, ${o.semLog ? 'null' : '__l'})`);
}
const D12 = ['08:00', '20:00'], D3 = ['08:00', '14:00', '20:00'];

prova('V1', 'AC5: a atrasada sozinha — 08:29 T1; 08:30, 11:01, 19:50 e 23:59 T2, com o atraso certo; nunca «não dê» pelo atraso', () => {
  let r = diz('08:00', '08:29', ['08:00'], {}, { seg: 59 });
  assert.deepStrictEqual([r.instr, r.atraso, r.quando, r.naoDar, r.caso], [T1, '', '08:00', false, 'T1']);
  [['08:30', ' — há 30 min'], ['11:01', ' — há 3 h 1 min'], ['11:10', ' — há 3 h 10 min'], ['19:50', ' — há 11 h 50 min'], ['23:59', ' — há 15 h 59 min']].forEach(([h, a]) => {
    r = diz('08:00', h, h === '19:50' ? D12 : ['08:00'], {});
    assert.deepStrictEqual([r.instr, r.atraso, r.quando, r.naoDar, r.passou, r.caso], [T2, a, '08:00', false, false, 'T2'], h);
  });
  // o Day Care: a mesma régua
  const v = mundoV(); v.R(`relogio(${as('11:01')}); MED_AGENDA_TODOS=[];`);
  assert.strictEqual(v.J(`medDespTextos({key:'dc__bia', itemId:'lanc_1', horario:'08:00'}, '${HOJE}', ${as('11:01')}, {})`).instr, T2);
}, false);

prova('V2', 'AC6: duas do mesmo remédio — só a da hora manda dar (T3), a anterior nunca; com a da hora atrasada; com três; a tratada não é citada; a anterior com a seguinte registrada é o T4', () => {
  let r = diz('20:00', '19:55', D12, {}); assert.deepStrictEqual([r.instr, r.naoDar, r.caso, r.citadas.map((c) => c.horario)], [T3, false, 'T3', ['08:00']]);
  r = diz('20:00', '20:31', D12, {}); assert.deepStrictEqual([r.instr, r.atraso, r.caso], [T3_ATR, ' — há 31 min', 'T3']);
  r = diz('20:00', '19:55', D3, {}); assert.deepStrictEqual([r.instr, r.citadas.map((c) => c.doseId)], [T3_TRES, ['apo_1_08-00', 'apo_1_14-00']]);
  r = diz('20:00', '19:55', ['06:00', '10:00', '14:00', '20:00'], {}); assert.ok(r.instr.indexOf('As das 06:00, 10:00 e 14:00 ficaram sem registro. Não dê mais de uma.') > 0, r.instr);
  r = diz('20:00', '19:55', D3, { '14-00': reg('14:05') }); assert.deepStrictEqual([r.instr, r.caso], [T1, 'T1'], 'a das 14:00 registrada: a das 08:00 já foi tratada');
  r = diz('08:00', '20:10', D12, { '20-00': reg('20:05') }); assert.deepStrictEqual([r.instr, r.naoDar, r.atraso, r.caso], [T4, true, ' — há 12 h 10 min', 'T4']);
  r = diz('08:00', '20:10', ['08:00'], { '20-00': reg('20:05') }); assert.strictEqual(r.instr, T4, 'pelo registro, mesmo que o horário tenha saído da agenda');
  r = diz('08:00', '20:10', D12, { '20-00': reg('20:05', HOJE, { anulada: { por: 'Márcia Teste' } }) }); assert.notStrictEqual(r.caso, 'T4', 'a dose anulada não conta como dada');
  r = diz('08:00', '20:10', ['08:00'], {}); assert.strictEqual(r.instr, T2, 'o horário das 20:00 saiu antes de alguém dar: a das 08:00 volta ao T2');
  // outro remédio, outra ficha: não conta
  const v = mundoV(); v.R(`relogio(${as('19:55')}); MED_AGENDA_TODOS=[{key:'k',itemId:'a',horario:'08:00'},{key:'k',itemId:'a_2',horario:'14:00'},{key:'m',itemId:'a',horario:'14:00'},{key:'k',itemId:'a',horario:'20:00'}];`);
  assert.deepStrictEqual(v.J(`medUmaPorVez({key:'k',itemId:'a',horario:'20:00'}, '${HOJE}', MED_AGENDA_TODOS, {k:{'a_2_14-00':{ts:1}}}, ${as('19:55')}).antes.map(function(x){ return x.horario; })`), ['08:00']);
  // sem o registro lido, o alarme não afirma que falta registro
  r = diz('20:00', '19:55', D12, {}, { semLog: true }); assert.strictEqual(r.instr, T1);
}, false);

prova('V3', 'AC5, AC6: em TODA hora do dia, no máximo uma ordem de dar do mesmo remédio (3 horários × 8 combinações de registro × de 5 em 5 minutos); e nenhuma dose devida fica sem alarme', () => {
  const v = mundoV(); let n = 0;
  for (const hs of [D12, D3, ['00:30', '08:30', '16:30'], ['08:00', '12:00', '16:00', '20:00']]) {
    for (let mask = 0; mask < (1 << hs.length); mask += 1) {
      const doDia = {}; hs.forEach((h, i) => { if (mask & (1 << i)) doDia['apo_1_' + h.replace(':', '-')] = reg(h, HOJE, { pelo_alarme: true, horario: h }); });
      for (let m = 0; m < 1440; m += 5) {
        const hh = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), agora = as(hh);
        const l = {}; Object.keys(doDia).forEach((d) => { if (doDia[d].ts <= agora) l[d] = doDia[d]; });
        v.__a = ag(hs); v.__l = { 'bia teste__ana teste': l }; v.R(`relogio(${agora}); __medTardia={}; MED_AGENDA_TODOS=__a; medTardiaDoLog(__l, '${HOJE}');`);
        const abre = v.J(`__a.map(function(it){ var d=magDoseId(it.itemId,it.horario); return {h:it.horario, g:(__l[it.key][d]?-1:medGrupoDaDose(it, '${HOJE}', __l, ${agora})), t:medDespTextos(it, '${HOJE}', ${agora}, __l)}; })`).filter((x) => x.g > 0);
        const mandam = abre.filter((x) => !x.t.naoDar); n += 1;
        assert.ok(mandam.length <= 1, hs + ' ' + hh + ' máscara ' + mask + ': ' + mandam.map((x) => x.h + ' ' + x.t.caso));
        // a última dose devida sem registro sempre toca
        const devidas = hs.filter((h) => as(h) - agora <= 5 * 60000 && !l['apo_1_' + h.replace(':', '-')]);
        if (devidas.length) assert.ok(abre.some((x) => x.h === devidas[devidas.length - 1]), hs + ' ' + hh + ' máscara ' + mask + ': a das ' + devidas[devidas.length - 1] + ' calada');
        // a anterior que não abre está citada na da hora
        devidas.forEach((h) => { if (!abre.some((x) => x.h === h)) { const reg1 = hs.some((k) => k > h && l['apo_1_' + k.replace(':', '-')]); assert.ok(reg1 || abre.some((x) => x.t.citadas.some((c) => c.horario === h)), hs + ' ' + hh + ': a das ' + h + ' nem toca nem é citada'); } });
      }
    }
  }
  assert.ok(n > 10000, String(n));
}, false);

prova('V4', 'AC8: a anterior dada tarde pelo alarme (T5), pelo registro; 16:59 não avisa; a longe não avisa; a de fora do alarme é o T14, nunca o T5; a desfeita não avisa; com outra sem registro, a frase final', () => {
  const pelo = (h, o) => reg(h, HOJE, Object.assign({ pelo_alarme: true, horario: '08:00' }, o || {})), marca = `medTardiaDoLog(__l, '${HOJE}');`;
  let r = diz('20:00', '19:55', D12, { '08-00': pelo('19:00') }, { antes: marca }); assert.deepStrictEqual([r.instr, r.naoDar, r.caso], [T5, true, 'T5']);
  r = diz('20:00', '19:55', D12, { '08-00': pelo('16:59') }, { antes: marca }); assert.deepStrictEqual([r.instr, r.naoDar], [T1, false], '16:59');
  r = diz('20:00', '19:55', D12, { '08-00': pelo('17:00') }, { antes: marca }); assert.strictEqual(r.caso, 'T5', '17:00: 3 h em ponto');
  // de 4 em 4 h: a das 08:00 dada às 10:05 avisa a das 12:00 e não a das 16:00
  const Q = ['08:00', '12:00', '16:00', '20:00'];
  r = diz('12:00', '11:55', Q, { '08-00': pelo('10:05') }, { antes: marca }); assert.strictEqual(r.instr, 'A dose das 08:00 deste remédio foi dada às 10:05, muito perto desta. Fale com a Gestão (Márcia) antes de dar.');
  r = diz('16:00', '15:55', Q, { '08-00': pelo('10:05'), '12-00': pelo('12:00', { horario: '12:00' }) }, { antes: marca }); assert.strictEqual(r.instr, T1, 'longe');
  // com a das 14:00 sem registro no meio: o T5 da das 20:00 cita as duas
  r = diz('20:00', '19:55', D3, { '08-00': pelo('19:00') }, { antes: marca });
  assert.deepStrictEqual([r.instr, r.citadas.map((c) => c.horario)], [T5 + ' A das 14:00 ficou sem registro: fale sobre ela também.', ['14:00']]);
  // pela ficha
  r = diz('20:00', '19:55', D12, { '08-00': reg('19:50', HOJE, { horario: '08:00' }) }, { antes: marca }); assert.deepStrictEqual([r.instr, r.naoDar, r.caso], [T14, false, 'T14']);
  r = diz('20:00', '19:55', D3, { '08-00': reg('19:50', HOJE, { horario: '08:00' }) }, { antes: marca }); assert.strictEqual(r.instr, T14 + ' A das 14:00 ficou sem registro: fale sobre ela também.');
  r = diz('20:00', '19:55', ['08:00', '10:00', '14:00', '20:00'], { '08-00': reg('19:50', HOJE, { horario: '08:00' }) }, { antes: marca });
  assert.ok(/ As das 10:00 e 14:00 ficaram sem registro: fale sobre elas também\.$/.test(r.instr), r.instr);
  r = diz('20:00', '19:55', D12, { '08-00': reg('08:10', HOJE, { horario: '08:00' }) }, { antes: marca }); assert.strictEqual(r.instr, T1, 'registrada pela ficha na hora certa');
  // desfeita: nem T5 nem T14
  r = diz('20:00', '19:55', D12, { '08-00': pelo('19:00', { anulada: { por: 'Márcia Teste' } }) }, { antes: marca }); assert.strictEqual(r.caso, 'T3');
  // vista no registro e desfeita depois: a marca sai
  const v = mundoV(); v.__a = ag(D12); v.__l = { 'bia teste__ana teste': { 'apo_1_08-00': pelo('19:00') } };
  v.R(`relogio(${as('19:10')}); __medTardia={}; MED_AGENDA_TODOS=__a; medTardiaDoLog(__l, '${HOJE}');`); assert.strictEqual(v.J('Object.keys(__medTardia).length'), 1);
  v.R(`medTardiaDoLog({'bia teste__ana teste':{}}, '${HOJE}');`); assert.strictEqual(v.J('Object.keys(__medTardia).length'), 0, 'desfeita: a marca sai');
}, false);

prova('V5', 'AC8, AC16: a virada (a das 16:30 dada às 23:50 avisa a das 00:30) e a dose de ontem, com o limite, a beira de 30 s e o T6 de sempre; na virada, a das 20:00 passa do T2 ao T7', () => {
  const Q8 = ['00:30', '08:30', '16:30'];
  const antes = `medTardiaDoLog({'bia teste__ana teste':{'apo_1_16-30':{itemId:'apo_1', horario:'16:30', quem:'Rui', ts:${as('23:50', ONTEM)}, pelo_alarme:true}}}, '${ONTEM}');`;
  let r = diz('00:30', '00:25', Q8, {}, { antes });
  assert.deepStrictEqual([r.instr, r.naoDar], ['A dose das 16:30 de ontem deste remédio foi dada às 23:50, muito perto desta. Fale com a Gestão (Márcia) antes de dar.', true]);
  r = diz('08:30', '08:25', Q8, { '00-30': reg('00:31') }, { antes }); assert.strictEqual(r.instr, T1, 'a seguinte, longe, não avisa');
  // ontem
  r = diz('22:30', '00:20', ['22:30'], {}, { dia: ONTEM });
  assert.deepStrictEqual([r.instr, r.quando, r.atraso, r.naoDar, r.caso], ['Dose de ontem: confira se ninguém deu antes de dar. Se ninguém deu, dê o remédio agora — este alarme não desaparece sozinho.', '22:30 de ontem', ' — há 1 h 50 min', false, 'T6']);
  r = diz('22:30', '01:29', ['22:30'], {}, { dia: ONTEM, seg: 31 }); assert.deepStrictEqual([r.instr, r.naoDar, r.caso], [T7_BEIRA, true, 'T7']);
  r = diz('22:30', '01:30', ['22:30'], {}, { dia: ONTEM, seg: 1 }); assert.deepStrictEqual([r.instr, r.naoDar, r.passou], [T7, true, true]);
  r = diz('20:00', '23:59', ['20:00'], {}); assert.strictEqual(r.instr, T2);
  r = diz('20:00', '00:00', ['20:00'], {}, { dia: ONTEM }); assert.strictEqual(r.instr, T7);
  // de ontem não se fala em duas doses
  r = diz('22:30', '00:20', ['20:30', '22:30'], {}, { dia: ONTEM }); assert.ok(['T6', 'T7'].indexOf(r.caso) >= 0 && !/só uma dose/.test(r.instr), r.instr);
}, false);

prova('V6', 'a fila: 1º as da hora, 2º as atrasadas, 3º as que só avisam «já foi dado»; por horário em cada grupo; a adiada, a respondida e a registrada ficam de fora', () => {
  const v = mundoV(), it = (k, h, i) => ({ key: k, itemId: i || 'a', horario: h });
  v.__f = [it('x', '08:00'), it('x', '19:50'), it('y', '09:00', 'b'), it('z', '19:52', 'c'), it('w', '19:58', 'd'), it('u', '20:30', 'e')]; v.__l = { x: { 'a_19-50': { ts: 1, quem: 'R' } } };
  const seq = []; v.R(`relogio(${as('19:55')}); MED_AGENDA_TODOS=__f; despMedSnooze={}; __medNaoDar={};`);
  for (let i = 0; i < 6; i += 1) { const c = v.J(`medFilaEscolher(__f, __l, '${HOJE}', ${as('19:55')})`); if (!c) break; seq.push(c.sk + '|' + c.g); v.R(`__medNaoDar['${HOJE}|${c.sk}']=1;`); }
  assert.deepStrictEqual(seq, ['z__c_19-52|1', 'w__d_19-58|1', 'y__b_09-00|2', 'x__a_08-00|3']);
  v.R(`__medNaoDar={}; despMedSnooze={'z__c_19-52':${as('19:59')}};`); assert.strictEqual(v.J(`medFilaEscolher(__f, __l, '${HOJE}', ${as('19:55')}).sk`), 'w__d_19-58');
  // a seguinte do mesmo remédio espera resposta, adiada: a anterior não abre sozinha
  v.__f = [it('x', '08:00'), it('x', '20:00')]; v.R(`MED_AGENDA_TODOS=__f; __medNaoDar={}; despMedSnooze={'x__a_20-00':${as('19:59')}};`); assert.strictEqual(v.J(`medFilaEscolher(__f, {}, '${HOJE}', ${as('19:55')})`), null);
}, false);

prova('V7', 'AC15: a Gestão mora numa constante só (trocar muda todos, também os que citam a Márcia) e a varredura do arquivo: ninguém é mandado à veterinária por causa de remédio', () => {
  assert.strictEqual(html.split("MED_GESTAO='a Gestão'").length - 1, 1, 'uma constante só'); assert.strictEqual(html.split("' (Márcia)'").length - 1, 1);
  const v = mundoV(); assert.deepStrictEqual(v.J('[MED_GESTAO, MED_GESTAO_MARCIA]'), ['a Gestão', MARCIA]);
  const tr = mundoV((x) => { assert.strictEqual(x.split("MED_GESTAO='a Gestão'").length, 2); return x.replace("MED_GESTAO='a Gestão'", "MED_GESTAO='a Direção'"); }); assert.strictEqual(tr.J('MED_GESTAO_MARCIA'), 'a Direção (Márcia)');
  const it = "{key:'k', itemId:'i', horario:'08:00'}", it20 = "{key:'k', itemId:'i', horario:'20:00'}", ag2 = `[${it}, ${it20}]`;
  const tx = tr.J(`(relogio(${as('20:10')}), MED_AGENDA_TODOS=${ag2}, [medDespTextos(${it20}, '${HOJE}', ${as('19:55')}, {}), medDespTextos(${it}, '${HOJE}', ${as('11:01')}, {}), medDespTextos(${it}, '${HOJE}', ${as('20:10')}, {k:{'i_20-00':{quem:'Rui Teste', ts:${as('20:05')}}}}),
    medDespTextos(${it20}, '${HOJE}', ${as('19:55')}, {k:{'i_08-00':{quem:'Rui Teste', ts:${as('19:50')}}}}), (medTardiaDoLog({k:{'i_08-00':{quem:'Rui Teste', ts:${as('19:50')}, pelo_alarme:true}}}, '${HOJE}'), medDespTextos(${it20}, '${HOJE}', ${as('19:55')}, {k:{'i_08-00':{quem:'Rui Teste', ts:${as('19:50')}, pelo_alarme:true}}}))].map(function(x){ return x.instr; }).concat([MED_TX_PASSOU, MED_TX_BEIRA]))`);
  tx.forEach((t) => assert.ok(/a Direção \(Márcia\)/.test(t) && !/Gestão/.test(t), t));
  // o que manda falar, confirmar, conferir ou esperar a ordem da veterinária, fora dos comentários
  const cod = html.split('\n').map((l) => l.replace(/\/\*.*?\*\//g, '').replace(/(^|\s)\/\/.*$/, ''));
  const RE = /(fal(e|ar|ou)|confir(a|me|mei|mar|mou)|se)[^'"`«».]{0,40}\bveterin[aá]ria\b|\bveterin[aá]ria\b[^'"`«».]{0,30}(mandar dar|mandou|confirm(ou|ar)|já está avaliando)/i;
  let fn = ''; const achou = []; cod.forEach((l, i) => { const m = /^  (?:async )?function (\w+)/.exec(l); if (m) fn = m[1]; if (RE.test(l)) achou.push(fn + ': ' + l.trim().slice(0, 400)); });
  const REMEDIO = /rem[eé]dio|dose|medica|dar |alarme|troca de ficha|saiu da lista/i;
  const fica = [/A nossa veterinária já está avaliando/];   // o texto ao tutor espera a pergunta 107 (H132-2)
  const sobra = achou.filter((l) => REMEDIO.test(l) && !fica.some((r) => r.test(l)) && !/suspens|prescri|receit|Cuidado Vet|vacina|reavalia|agenda(r|mos) com a nossa/i.test(l));
  if (process.env.LISTAR) console.log(achou.join('\n'));
  assert.deepStrictEqual(sobra, [], 'nenhuma função fica de fora pelo nome (volta 3, QA132-06)');
  // os três do check-in, letra por letra, montados com a constante
  const ci = (g) => { const c = vm.createContext({}); return vm.runInContext("var MED_GESTAO='" + g + "', MED_GESTAO_MARCIA=MED_GESTAO+' (Márcia)'; " + funcao('ciMedParecidoFrase') + "\nciMedParecidoFrase({nomeNovo:'Apoquel 16 mg', nomeTirado:'Apoquel', tocaHoje:['20:00'], dadas:['08:00']})", c); };
  assert.strictEqual(ci('a Gestão'), 'Atenção: «Apoquel 16 mg» entrou como remédio novo e toca hoje às 20:00. «Apoquel», que saiu da lista, já teve a dose de hoje (08:00). Se é o mesmo remédio, fale com a Gestão (Márcia) antes das 20:00: a dose de hoje pode sair em dobro.');
  assert.ok(/ fale com a Direção \(Márcia\) antes das 20:00/.test(ci('a Direção')));
  const ler = funcao('ciMedLerDeNovo'), frase = (ini) => { const m = new RegExp("('" + ini + "(?:[^']*'\\+MED_GESTAO_MARCIA\\+')[^']*')").exec(ler); assert.ok(m, ini); return vm.runInNewContext("MED_GESTAO_MARCIA='a Gestão (Márcia)'; " + m[1]); };
  assert.strictEqual(frase('Saiu da lista em outro aparelho: '), 'Saiu da lista em outro aparelho: fale com a Gestão (Márcia).');
  assert.strictEqual(frase('Saiu da lista em outro aparelho \\(parou'), 'Saiu da lista em outro aparelho (parou, foi suspenso ou apagado): fale com a Gestão (Márcia) e tire esta linha se for o caso.');
}, false);

prova('V8', 'AC19: a área protegida igual ao master (a lista e o texto inteiro de cada ck*, ckt* e pt*, pendAvisarChegada, medDiffAcao, #v-daycare) e a versão nova em todos os lugares', () => {
  const ckpt = [...html.matchAll(/\n  (?:async )?function ((?:ck|pt)[A-Za-z0-9_$]*)\(/g)].map((m) => m[1]).sort();
  assert.deepStrictEqual([ckpt.length, sha(ckpt.join(','))], [156, '10a33f6857c1175f']);
  const pos = [...html.matchAll(/\n  (?:async )?function ([A-Za-z0-9_$]+)\(/g)].map((m) => [m[1], m.index]);
  const txt = pos.map(([nm, i], k) => (/^(ck|pt)/.test(nm) ? nm + '=' + sha(html.slice(i, k + 1 < pos.length ? pos[k + 1][1] : html.length)) : null)).filter(Boolean).sort();
  assert.deepStrictEqual([txt.length, sha(txt.join('\n'))], [156, '9fceec76515ec06b']);
  const i = html.indexOf('id="v-daycare"'), j = html.indexOf('id="v-', i + 10); assert.strictEqual(sha(html.slice(i, j)), '4c438983ed2b9c0a');
  assert.strictEqual(sha(funcao('pendAvisarChegada')), 'fe2bf78d579085f7');
  assert.match(html, /const APP_VERSAO='2026-12-30-01';/);
  assert.deepStrictEqual([html.split('2026-12-30-01').length - 1, html.split('2026-12-29-04').length - 1], [20, 0]);
}, false);

prova('V10', 'QA132-07: uma marca por dose dada tarde, e o aviso é o da que está mais perto — 08, 10, 12 e 18: a das 12:00 dada às 15:06 e depois a das 10:00 às 16:22, a das 18:00 mostra o T5 da das 12:00; o T5 e o T4 dizem de qual registro vieram', () => {
  const pelo = (hr, h) => reg(h, HOJE, { pelo_alarme: true, horario: hr }), hs = ['08:00', '10:00', '12:00', '18:00'], marca = `medTardiaDoLog(__l, '${HOJE}');`;
  let r = diz('18:00', '17:55', hs, { '12-00': pelo('12:00', '15:06'), '10-00': pelo('10:00', '16:22') }, { antes: marca });
  assert.deepStrictEqual([r.instr, r.por], ['A dose das 12:00 deste remédio foi dada às 15:06, muito perto desta. Fale com a Gestão (Márcia) antes de dar.', { dia: HOJE, key: 'bia teste__ana teste', doseId: 'apo_1_12-00', ts: as('15:06') }]);
  // as duas perto: a mais recente
  r = diz('12:00', '11:55', ['04:00', '08:00', '12:00'], { '04-00': pelo('04:00', '10:01'), '08-00': pelo('08:00', '11:00') }, { antes: marca }); assert.ok(/^A dose das 08:00 deste remédio foi dada às 11:00/.test(r.instr), r.instr);
  r = diz('08:00', '20:10', D12, { '20-00': reg('20:05') }); assert.deepStrictEqual(r.por, { dia: HOJE, key: 'bia teste__ana teste', doseId: 'apo_1_20-00', ts: as('20:05') }, 'o T4');
}, false);

// volta 3: o toque guardado como o app guarda ({'dia|ficha|dose': toque})
const toqueDe = (h, hora, dia, o) => { const t = Object.assign({ dia: dia || HOJE, key: 'bia teste__ana teste', itemId: 'apo_1', doseId: 'apo_1_' + h.replace(':', '-'), horario: h, ts: as(hora, dia), quem: 'Ana Plantão Teste' }, o || {}); return `__medTocou['${t.dia}|${t.key}|${t.doseId}']=${JSON.stringify(t)};`; };
prova('V11', 'QA132-04 (AC20, AC21, AC24): o toque sem registro só avisa — a seguinte perto é o T17 (com o ADIAR, a régua do T5, «de ontem» na virada, a tocada não é citada); a mesma dose é o T16, também no lugar do T3; T4, T5 e T14 na ordem da story; durante a gravação o texto não troca', () => {
  let r = diz('20:00', '19:55', D12, {}, { antes: toqueDe('08:00', '19:50') });
  assert.deepStrictEqual([r.instr, r.naoDar, r.caso, r.por, r.citadas], [T17('19:50'), false, 'T17', null, []]);
  // a régua: 3 h em ponto avisa, um minuto a mais não; tocada na hora dela não avisa; a de horário anterior não é avisada por ela
  r = diz('20:00', '19:55', D12, {}, { antes: toqueDe('08:00', '17:00') }); assert.strictEqual(r.caso, 'T17');
  r = diz('20:00', '19:55', D12, {}, { antes: toqueDe('08:00', '16:59') }); assert.deepStrictEqual([r.instr, r.caso], [T3, 'T3']);
  r = diz('20:00', '19:55', D12, {}, { antes: toqueDe('08:00', '08:05') }); assert.deepStrictEqual([r.instr, r.caso], [T3, 'T3'], 'tocada às 08:05');
  r = diz('12:00', '11:55', ['08:00', '12:00', '16:00', '20:00'], {}, { antes: toqueDe('08:00', '09:59') }); assert.strictEqual(r.caso, 'T3', 'de 4 em 4 h: 1 h 59 min depois da hora não é tarde');
  r = diz('12:00', '11:55', ['08:00', '12:00', '16:00', '20:00'], {}, { antes: toqueDe('08:00', '10:00') }); assert.strictEqual(r.caso, 'T3', '2 h em ponto: a régua do T5 (medTardiaMarcar) também não marca');
  r = diz('12:00', '11:55', ['08:00', '12:00', '16:00', '20:00'], {}, { antes: toqueDe('08:00', '10:01') }); assert.strictEqual(r.caso, 'T17');
  r = diz('08:00', '19:55', ['08:00', '19:58'], {}, { antes: toqueDe('19:58', '19:54') }); assert.notStrictEqual(r.caso, 'T17');
  r = diz('20:00', '19:55', D12, {}, { antes: toqueDe('08:00', '19:50', HOJE, { itemId: 'oto_1' }) }); assert.strictEqual(r.caso, 'T3', 'outro remédio não conta');
  r = diz('20:00', '19:55', D12, {}, { antes: toqueDe('08:00', '19:50', HOJE, { key: 'thor' }) }); assert.strictEqual(r.caso, 'T3', 'outro FILHOt não conta');
  // com a das 14:00 sem toque: cita a das 14:00, e não a das 08:00
  r = diz('20:00', '19:55', D3, {}, { antes: toqueDe('08:00', '19:50') }); assert.deepStrictEqual([r.instr, r.citadas.map((c) => c.horario)], [T17('19:50') + ' A das 14:00 ficou sem registro: fale sobre ela também.', ['14:00']]);
  // na virada
  const Q8 = ['00:30', '08:30', '16:30'];
  r = diz('00:30', '00:25', Q8, {}, { antes: toqueDe('16:30', '23:50', ONTEM) }); assert.deepStrictEqual([r.instr, r.naoDar, r.caso], ['A dose das 16:30 de ontem deste remédio foi dada às 23:50, muito perto desta. Fale com a Gestão (Márcia) antes de dar.', false, 'T17']);
  r = diz('08:30', '08:25', Q8, { '00-30': reg('00:31') }, { antes: toqueDe('16:30', '23:50', ONTEM) }); assert.strictEqual(r.instr, T1, 'a longe não avisa');
  // a dose de ontem: T7, T5, T17 e T6
  r = diz('22:30', '00:20', ['14:30', '22:30'], {}, { dia: ONTEM, antes: toqueDe('14:30', '22:10', ONTEM) }); assert.deepStrictEqual([r.instr, r.naoDar, r.caso], ['A dose das 14:30 de ontem deste remédio foi dada às 22:10, muito perto desta. Fale com a Gestão (Márcia) antes de dar.', false, 'T17']);
  r = diz('22:30', '01:40', ['14:30', '22:30'], {}, { dia: ONTEM, antes: toqueDe('14:30', '22:10', ONTEM) }); assert.deepStrictEqual([r.instr, r.caso], [T7, 'T7']);
  r = diz('22:30', '00:20', ['22:30'], {}, { dia: ONTEM, antes: toqueDe('22:30', '00:10', ONTEM) }); assert.strictEqual(r.caso, 'T6', 'o T6 já manda conferir');
  // a mesma dose, antes e depois dos 30 minutos; no lugar do T3, do T3 atrasado e do T3 de três
  r = diz('08:00', '08:03', ['08:00'], {}, { antes: toqueDe('08:00', '08:02') }); assert.deepStrictEqual([r.instr, r.naoDar, r.caso, r.por, r.atraso], [T16('08:02'), false, 'T16', null, '']);
  r = diz('08:00', '09:10', ['08:00'], {}, { antes: toqueDe('08:00', '08:02') }); assert.deepStrictEqual([r.instr, r.atraso], [T16('08:02'), ' — há 1 h 10 min']);
  for (const h of ['19:58', '20:31']) { r = diz('20:00', h, D12, {}, { antes: toqueDe('20:00', '19:57') }); assert.deepStrictEqual([r.instr, r.caso, r.citadas.map((c) => c.horario)], [T16_T3('19:57'), 'T16', ['08:00']], h); }
  r = diz('20:00', '19:58', D3, {}, { antes: toqueDe('20:00', '19:57') }); assert.ok(/^Ana Plantão Teste tocou em «Dei o remédio» às 19:57\. Veja se alguém já deu a das 20:00\. Se ninguém deu, dê só uma dose: a das 20:00\. As das 08:00 e 14:00 ficaram sem registro\. Não dê mais de uma\. Fale com a Gestão \(Márcia\) sobre elas\.$/.test(r.instr), r.instr);
  r = diz('08:00', '08:03', ['08:00'], {}, { semLog: true, antes: toqueDe('08:00', '08:02') }); assert.strictEqual(r.instr, T16('08:02'), 'também sem ler o registro');
  // a ordem: T4 e T5 antes do T17; T17 antes do T14 e do T16; T14 antes do T16
  r = diz('08:00', '20:10', D12, { '20-00': reg('20:05') }, { antes: toqueDe('08:00', '19:50') }); assert.deepStrictEqual([r.instr, r.naoDar], [T4, true]);
  const marca = `medTardiaDoLog(__l, '${HOJE}');`, pelo = (hr, h) => reg(h, HOJE, { pelo_alarme: true, horario: hr });
  r = diz('20:00', '19:55', D3, { '08-00': pelo('08:00', '19:00') }, { antes: marca + toqueDe('14:00', '19:50') }); assert.deepStrictEqual([r.caso, r.naoDar], ['T5', true]);
  r = diz('20:00', '19:55', D3, { '08-00': reg('19:40', HOJE, { horario: '08:00' }) }, { antes: marca + toqueDe('14:00', '19:50') }); assert.deepStrictEqual([r.instr, r.caso], ['A dose das 14:00 deste remédio foi dada às 19:50, muito perto desta. Fale com a Gestão (Márcia) antes de dar.', 'T17']);
  r = diz('20:00', '19:58', D12, {}, { antes: toqueDe('08:00', '19:50') + toqueDe('20:00', '19:57') }); assert.strictEqual(r.caso, 'T17');
  r = diz('20:00', '19:58', D12, { '08-00': reg('19:50', HOJE, { horario: '08:00' }) }, { antes: marca + toqueDe('20:00', '19:57') }); assert.strictEqual(r.instr, T14);
  // enquanto grava, o texto é o de antes do toque (o T1; no segundo toque, o T16 do primeiro)
  const gr = (antes) => `__medGravando={sk:'bia teste__ana teste__apo_1_08-00', dia:'${HOJE}', antes:${antes}};`;
  r = diz('08:00', '08:02', ['08:00'], {}, { antes: toqueDe('08:00', '08:02') + gr('null') }); assert.strictEqual(r.instr, T1);
  r = diz('08:00', '08:06', ['08:00'], {}, { antes: toqueDe('08:00', '08:06') + gr(JSON.stringify({ ts: as('08:02'), quem: 'Ana Plantão Teste' })) }); assert.strictEqual(r.instr, T16('08:02'));
}, false);

prova('V12', 'QA132-04 (AC23, AC24): o toque sai com a dose valendo no registro, de qualquer porta, também o guardado; a anulada e a de outro dia não o tiram; o de anteontem é ignorado; o aparelho que não guarda não quebra; em toda hora do dia, no máximo uma ordem de dar do mesmo remédio', () => {
  const v = mundoV(), k = 'bia teste__ana teste', n = () => v.J('Object.keys(__medTocou)'), g = () => v.J("Object.keys(JSON.parse(__ls.zeluz_med_toques||'{}'))"), id = (d) => [d + '|' + k + '|apo_1_08-00'];
  const marca = (dia, hora) => v.R(`medTocouMarcar({key:'${k}', itemId:'apo_1', horario:'08:00'}, 'apo_1_08-00', '${dia}', {ts:${as(hora, dia)}, quem:'Ana Plantão Teste'});`);
  const le = (dia, r) => { v.__l = { [k]: r ? { 'apo_1_08-00': r } : {} }; v.R(`medTardiaDoLog(__l, '${dia}');`); };
  v.R(`relogio(${as('08:02')}); __medTocou={}; __ls={}; MED_AGENDA_TODOS=[];`); marca(HOJE, '08:02'); assert.deepStrictEqual([n(), g()], [id(HOJE), id(HOJE)]);
  le(HOJE, null); le(ONTEM, reg('08:05')); le(HOJE, reg('08:05', HOJE, { anulada: { por: 'Márcia Teste' } })); assert.deepStrictEqual([n(), g()], [id(HOJE), id(HOJE)], 'sem a dose valendo, fica');
  le(HOJE, reg('08:05')); assert.deepStrictEqual([n(), g()], [[], []], 'registrada por outra pessoa, ou pela ficha');
  le(HOJE, reg('08:05', HOJE, { anulada: { por: 'Márcia Teste' } })); assert.deepStrictEqual(n(), [], 'desfeita depois: não volta');
  // reaberto: o de hoje e o de ontem valem; o de anteontem, o estragado e o vazio, não
  for (const [dia, vale] of [[HOJE, 1], [ONTEM, 1], ['2026-12-28', 0]]) { v.R(`__ls={}; __medTocou={};`); marca(dia, '23:50'); v.R('__medTocou=medTocouLer();'); assert.strictEqual(n().length, vale, dia); }
  for (const x of ['', '{', 'null', '[1,2]', '{"a":null}', '{"a":{"dia":"2026-12-30"}}']) { v.__x = x; v.R('__ls={zeluz_med_toques:__x}; __medTocou=medTocouLer();'); assert.deepStrictEqual(n(), [], x); }
  v.R(`__medTocou={}; __ls={};`); marca('2026-12-28', '23:50'); le(HOJE, null); assert.deepStrictEqual([n(), g()], [[], []], 'o app aberto há dias também esquece');
  v.R(`__medTocou={}; var __lsBom=localStorage; localStorage={getItem:function(){ throw new Error('x'); }, setItem:function(){ throw new Error('cheio'); }};`); marca(HOJE, '08:02'); assert.strictEqual(n().length, 1, 'sem guardar, vale a memória'); assert.deepStrictEqual(v.J('medTocouLer()'), {}); v.R('localStorage=__lsBom; __medTocou={};');
  // o dia inteiro, com qualquer dose tocada a qualquer hora e sem registro: nunca duas ordens, e nenhuma dose calada pelo toque
  let c = 0; for (const hs of [D12, D3, ['00:30', '08:30', '16:30']]) for (const h of hs) for (let mt = parseInt(h, 10) * 60; mt < 1440; mt += 95) {
    const hh = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    for (let m = mt; m < 1440; m += 10) {
      const agora = as(hh(m)); v.__a = ag(hs); v.__l = { [k]: {} }; v.R(`relogio(${agora}); __medTardia={}; __medTocou={}; MED_AGENDA_TODOS=__a; ${toqueDe(h, hh(mt))}`);
      const l = v.J(`__a.map(function(it){ return {h:it.horario, g:medGrupoDaDose(it, '${HOJE}', __l, ${agora}), t:medDespTextos(it, '${HOJE}', ${agora}, __l)}; })`), abre = l.filter((x) => x.g > 0), dev = hs.filter((x) => as(x) - agora <= 5 * 60000); c += 1;
      assert.ok(abre.length <= 1 && abre.every((x) => !x.t.naoDar), hs + ' ' + hh(m)); if (dev.length) assert.strictEqual(abre[0].h, dev[dev.length - 1]);
      if (abre[0] && abre[0].h === h) assert.strictEqual(abre[0].t.caso, 'T16', 'tocada e sem registro, a mesma dose nunca diz «dê agora» sozinho'); } }
  assert.ok(c > 1000, String(c));
}, false);

prova('V9', '«Desfazer esta dose»: a sozinha volta a tocar (a frase de sempre); a anterior de uma dose que já chegou ou já foi dada, não', () => {
  const f = funcao('medDoseCascataAlarme');
  const v = mundoV();
  v.R('var medItemAnulado=function(){ return false; }, medVigenteEm=function(){ return true; }, addDiasISO=medDiaSeguinte, corrHora=function(){ return ""; };' + f.replace('function medDoseCascataAlarme', 'var medDoseCascataAlarme=function'));
  const c = (hora, log) => { v.__l = log || {}; v.R(`relogio(${as(hora)});`); return v.J(`medDoseCascataAlarme({key:'k', reg:{itemId:'a', horario:'08:00'}, item:{horarios:['08:00','20:00']}, dia:'${HOJE}', hoje:'${HOJE}', agora:${as(hora)}, log:__l, fila:[]})`); };
  assert.strictEqual(c('12:00'), 'O alarme volta a pedir esta dose agora (o horário dela, 08:00, já passou; o alarme só para quando alguém registrar)');
  const nao = 'O alarme não manda dar esta dose: já chegou a hora da dose das 20:00 deste remédio. Fale com a Gestão (Márcia) sobre ela.';
  assert.strictEqual(c('19:55'), nao); assert.strictEqual(c('21:00', { 'a_20-00': { ts: as('20:05'), quem: 'Rui' }, 'a_08-00': { ts: as('08:05'), quem: 'Rui' } }), nao);
}, false);

// ================================================================== o navegador: a casa de mentira
function montarCasa(S) {
  var banco = criarBancoFalso({}, { latencia: function () { return window.__lat || 0; } });
  // O banco de mentira da 6.94 avisa o nó inteiro; o app ouve o registro do dia filho a filho (zMapaVivo): aqui, a diferença
  // entre um aviso e o outro vira child_added, child_changed e child_removed, como no Firebase.
  var refCru = banco.ref;
  banco.ref = function (p) {
    var r = refCru(p), on = r.on;
    r.on = function (ev, fn, er) {
      if (!/^child_/.test(ev)) return on.call(r, ev, fn, er);
      var antes = {};
      return on.call(r, 'value', function (s) {
        var agora = s.val() || {}, filho = function (k, v) { fn({ key: k, val: function () { return v === undefined ? null : JSON.parse(JSON.stringify(v)); } }); };
        if (ev === 'child_removed') Object.keys(antes).forEach(function (k) { if (!(k in agora)) filho(k, antes[k]); });
        else Object.keys(agora).forEach(function (k) { var novo = !(k in antes), mudou = !novo && JSON.stringify(antes[k]) !== JSON.stringify(agora[k]); if (ev === 'child_added' ? novo : mudou) filho(k, agora[k]); });
        antes = agora;
      }, er);
    };
    return r;
  };
  window.__banco = banco; DB = banco;
  window.firebase = { auth: function () { return { currentUser: { uid: 'uid-teste' }, onAuthStateChanged: function () { return function () {}; } }; }, database: { ServerValue: { TIMESTAMP: banco.SV } } };
  fetchSheet = function () { return Promise.resolve({ rows: [] }); };
  hospedes = []; HOSP_PLANILHA = true;
  carregarHospedes = function () { window.__recarregou = (window.__recarregou || 0) + 1; carregarAgendaMedTodos(); };   // a lista da casa é a do teste
  PELUDINHOS.length = 0;
  S.pets.forEach(function (p) {
    PELUDINHOS.push(p); pelCadCache[pelKey(p)] = {}; if (p.foto) FOTOS[pelKey(p)] = p.foto;
    if (!p.fora) hospedes.push({ nome: p.n, tutor: p.semTutor ? '' : p.tutor, raca: p.semTutor ? '' : p.raca, refKey: p.semRef ? '' : pelKey(p), ini: p.n[0], cor: '#234D67', hospede: true });
  });
  CARTEIRA_CARREGADA = true;
  INAT_LIMITE_MS = 24 * 3600 * 1000; RECARGA_PARADO_MS = 24 * 3600 * 1000;
  window.__alertas = []; window.alert = function (t) { window.__alertas.push(String(t)); };
  window.__cartazes = []; var za = zAlertao; zAlertao = function (t, l, o) { window.__cartazes.push(t + ' | ' + [].concat(l || []).join(' ')); if (window.__cartazReal) return za(t, l, o); };
  window.__aud = []; audit = function (t, m) { window.__aud.push(t + ': ' + m); };
  medTgAvisarDose = function () {}; medVigiaGravar = function () { window.__cargaFeita = __medAgendaGeracao; }; carregarMedAtrasadaGestora = function () {};
  // as senhas de mentira: 1111 Ana (plantonista), 2222 Rui (plantonista), 3333 a Gestão, 4444 o posto, 5555 provisória
  senhaPerfil = function (v) { return ({ 1111: { nome: 'Ana Plantão Teste', role: 'plantonista' }, 2222: { nome: 'Rui Plantão Teste', role: 'plantonista' }, 3333: { nome: 'Márcia Teste', role: 'gestao' }, 4444: { nome: 'Plantonista', role: 'plantonista' }, 5555: { nome: 'Rui Plantão Teste', role: 'plantonista' } })[v] || null; };
  senhasRuntime = function () { return {}; };
  senhaMarcarSemConferir = function (u) { return u; };
  senhaFixaPelaGuardada = function (v) { return v === '5555' ? { provisoria: true, id: 'x' } : null; };
  window.__prov = null; sfAbrir = function (m, id, op) { window.__prov = op; return Promise.resolve(); };
  timeListaNaoChegou = function () { return false; };
  entrarComo(S.nome || 'Ana Plantão Teste', S.papel || 'plantonista');
  DB.ref('auaulandia/medicacao-agenda').on('value', function (s) { MED_AGENDA_GERAL = s.val() || {}; MED_AGENDA_GERAL_CARREGADA = true; });
  return true;
}
function entrarComo(nome, papel) {
  try { sessionStorage.removeItem('zeluz_pessoa_turno'); } catch (e) { /* sem sessão */ }
  aplicarLogin({ nome: nome, role: papel }); document.getElementById('loginScreen').style.display = 'none';
}
// uma cena: o relógio na hora pedida, a agenda e o registro do banco, o alarme zerado (o aparelho que acabou de abrir)
function cenaNaPagina(c) {
  try { fecharDespertadorMed(); } catch (e) { /* sem alarme */ }
  var z = document.getElementById('zAlertaoBox'); if (z) z.remove();
  try { medOntemFichaDesligar(); } catch (e) { /* não existe no master */ }
  ['despMedSnooze', 'despMedSnoozePend', 'despMedOntemPend', 'despMedSnoozeDia', 'despMedSnoozeIt', '__medTardia', '__medNaoDar', 'MED_AGENDA_SUSPENSOS', 'HOSP_MED_MOVIDOS', '__medProvisorias'].concat(c.recarregado ? [] : ['__medTocou']).forEach(function (n) { try { eval(n + '={}'); } catch (e) { /* não existe no master */ } });
  ['__medToque', '__medGravando', '__medAviso', '__medSumiu', '__medOntemConf', '__medOntemPedido', '__medTroca', 'MED_LOG_BATIDA'].forEach(function (n) { try { if (typeof eval(n) !== 'undefined') eval(n + '=null'); } catch (e) { /* não existe no master */ } });
  ['__medAcordouEm', '__medBatida', '__medOutroDiaLendo', '__medTrocaEm', '__medDedoEm'].forEach(function (n) { try { if (typeof eval(n) !== 'undefined') eval(n + '=0'); } catch (e) { /* idem */ } });
  try { __medOntemLido = c.lerOntem ? '' : zHojeISO(); } catch (e) { /* não existe no master */ }
  __medDescarteAviso = []; __diaForcarAgora = false; APARELHO_REVOGADO = null; ACESSO_TRAVA = null; __pedindoNomeTurno = false;
  _appTrancado = false; document.getElementById('lockScreen').style.display = 'none';
  Object.keys(Z_MAPAS).forEach(function (p) { if (p.indexOf('auaulandia/medicacao-log/') === 0) { try { Z_MAPAS[p].ref && Z_MAPAS[p].ref.off(); } catch (e) { /* sem ouvinte */ } delete Z_MAPAS[p]; } });
  if (!c.recarregado) { try { localStorage.removeItem('zeluz_med_toques'); } catch (e) { /* sem espaço */ } }
  DB = __banco; window.__fila = []; __medConectado = true;
  // a fila da cena de antes sai já: a batida do próprio app não abre a dose velha enquanto a nova carrega (volta 3, QA132-12)
  MED_AGENDA_TODOS = []; MED_AGENDA_DIA = '';
  window.__lat = 0; __banco.falhar([]); __banco.falharEscrita([]); __banco.log.gravacoes.length = 0;
  __banco.poe('auaulandia/medicacao-log', c.log || null); __banco.poe('daycare/med-dia', null); __banco.poe('daycare/dashboard', null); __banco.poe('daycare/chamada', null);
  if (c.dc) __banco.poe('daycare/med-dia/' + dcDataKey(), c.dc);
  window.__alertas.length = 0; window.__cartazes.length = 0; window.__aud.length = 0;
  var est = {}; PELUDINHOS.forEach(function (p, i) { if (!p.fora) est['e' + i] = { nome: p.n, tutor: p.tutor, raca: p.raca, refKey: pelKey(p), status: 'ativa', origem: 'checkin', assinatura: 'x', entrada: '2026-12-20', saida: '2027-01-10', _ts: 1, ficha: { medEmUso: 'Sim' } }; });
  EST_TODAS = est; CF_ESTADIAS_LIDO = true;
  if (c.papel || c.nome) entrarComo(c.nome || 'Ana Plantão Teste', c.papel || 'plantonista'); else entrarComo('Ana Plantão Teste', 'plantonista');
  selectedDate = new Date(); DIA_TELA_AUTO = zHojeISO(); APP_DIA_ABERTO = zHojeISO();
  __banco.poe('auaulandia/medicacao-agenda', null);
  Object.keys(c.agenda || {}).forEach(function (k) { __banco.poe('auaulandia/medicacao-agenda/' + k + '/itens', c.agenda[k]); });
  __banco.ref('auaulandia/medicacao-agenda').update({ _x: Date.now() });
  window.__cargaFeita = -1; carregarAgendaMedTodos(); medLogHoje();
}
let NAVEGADOR = null;
const PAGINAS = {};
async function abrir(quando, S, tam) {
  const ctx = await NAVEGADOR.newContext({ viewport: tam || { width: 375, height: 667 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, timezoneId: FUSO });
  const page = await ctx.newPage(); const erros = [];
  page.on('pageerror', (e) => { const t = String((e && e.message) || e).slice(0, 200); if (!/prevSecVirar is not defined/.test(t)) erros.push(t); });
  await page.route(/^https?:/, (r) => r.abort());
  await page.addInitScript(BANCO_SRC + '\nwindow.criarBancoFalso=criarBancoFalso;');
  await page.clock.install({ time: new Date(quando) });
  await page.goto('file://' + APP); await montar(page, S);
  return { ctx, page, erros };
}
async function montar(page, S) {
  await page.waitForFunction(() => document.readyState === 'complete' && typeof aplicarLogin === 'function' && typeof PELUDINHOS !== 'undefined' && typeof mostrarDespertadorMed === 'function', null, { timeout: 30000 });
  await page.evaluate(`window.entrarComo=${entrarComo.toString()}; (${montarCasa.toString()})(${JSON.stringify(S)})`);
}
async function pagina(nome, S, tam) { if (!PAGINAS[nome]) PAGINAS[nome] = await abrir(as('10:00'), S || CASA, tam); return PAGINAS[nome].page; }
const P = (n, tutor, raca, o) => Object.assign({ n, tutor, raca }, o || {});
const K = (n, t) => (n + '__' + t).toLowerCase();
const BIA = K('Bia Teste', 'Ana Teste'), THOR = K('Thor Teste', 'Carlos Teste'), LUA = K('Lua Teste', 'Eva Teste');
const CASA = { pets: [P('Bia Teste', 'Ana Teste', 'Spitz Alemão'), P('Thor Teste', 'Carlos Teste', 'SRD'), P('Lua Teste', 'Eva Teste', 'Shih Tzu')] };
const med = (nome, hs, o) => Object.assign({ nome, q: '1', u: 'comprimido', horarios: [].concat(hs), tipo: 'medicamento', continuo: true, dataInicio: '2026-12-21', historico: [{ quem: 'X', quando: '21/12 10:00', acao: 'Lançou' }] }, o || {});
const APO = (hs, o) => ({ apo_1: med('Apoquel Teste', hs, o) });
const logDe = (k, doses, dia) => ({ [dia || HOJE]: { [k]: doses } });
const R = (item, horario, hora, o, dia) => Object.assign({ itemId: item, nome: 'X', horario, quem: 'Rui Plantão Teste', ts: as(hora, dia), avulso: false }, o || {});

// as promessas assentam, a carga da agenda que estiver em curso termina, e a gravação sem atraso de propósito recebe a resposta
const assentar = async (page) => {
  for (let n = 0; n < 60; n += 1) { const ok = await page.evaluate(async () => { for (let i = 0; i < 25; i += 1) await Promise.resolve(); return (!window.__cargaFeita || window.__cargaFeita === __medAgendaGeracao) && (window.__lat > 0 || (window.__fila || []).length || typeof __medProvisorias === 'undefined' || !Object.keys(__medProvisorias).length); }); await esperar(ok ? 20 : 30); if (ok) break; }
  await page.evaluate(async () => { for (let i = 0; i < 25; i += 1) await Promise.resolve(); });
};
async function cena(page, quando, c) {
  await page.clock.setSystemTime(quando);
  await page.evaluate(`(${cenaNaPagina.toString()})(${JSON.stringify(c)})`);
  // a cena só começa com a agenda DELA carregada e sem alarme da cena de antes (volta 3, QA132-12); senão, falha dizendo isso
  const falta = () => page.evaluate((a) => {
    if (window.__cargaFeita !== __medAgendaGeracao || MED_AGENDA_DIA !== dataKeyAtual()) return 'a agenda da cena não carregou';
    const velha = MED_AGENDA_TODOS.filter((x) => x.key.indexOf('dc__') !== 0 && !(((a[x.key] || {})[x.itemId] || {}).horarios || []).includes(x.horario)); if (velha.length) return 'a fila ainda tem a dose da cena de antes: ' + velha[0].key + ' ' + velha[0].horario;
    if (typeof __medTrocaEm !== 'undefined' && __medTrocaEm) return 'um alarme entrou no lugar de outro durante a montagem';
    return (despMedNaTela && !MED_AGENDA_TODOS.some((x) => x.key + '__' + magDoseId(x.itemId, x.horario) === despMedNaTela)) ? 'há um alarme da cena de antes: ' + despMedNaTela : '';
  }, c.agenda || {});
  let f = 'x'; for (let n = 0; n < 8 && f; n += 1) { await assentar(page); await assentar(page); f = await falta(); }
  assert.strictEqual(f, '', 'a cena não montou: ' + f);
}
// a hora passa a ser `quando` e o app faz uma batida de 30 s (a mesma função do relógio dele)
async function bate(page, quando) {
  if (quando) await page.clock.setSystemTime(quando);
  await page.evaluate(() => { __medBatida = Date.now(); checarDespertadorMed(); }); await assentar(page);
}
const ver = (page) => page.evaluate(() => {
  const el = document.getElementById('despMed'), t = (id) => { const e = document.getElementById(id); return e ? e.textContent.trim() : ''; };
  const aberto = el.style.display !== 'none' && !!despMedNaTela, b1 = document.getElementById('despMedB1'), b2 = document.getElementById('despMedB2');
  return { aberto, sk: despMedNaTela, dia: despMedAtualDia, quando: t('despMedQuando'), atraso: t('despMedAtraso'), instr: t('despMedInstr'), extra: t('despMedExtra'), troca: t('despMedTroca'), quem: t('despMedQuem'),
    dei: !!b1 && getComputedStyle(b1).visibility === 'visible', b2: b2 ? b2.textContent.trim() : '', som: !!despMedLoopTimer, texto: aberto ? el.textContent : '' };
});
const doses = (page, k, dia) => page.evaluate(([k1, d]) => __banco.ler('auaulandia/medicacao-log/' + d + '/' + k1) || {}, [k, dia || HOJE]);
const gravadas = (page) => page.evaluate(() => __banco.log.gravacoes.filter((g) => g.path.indexOf('auaulandia/medicacao-log/') === 0 && g.op === 'transaction').map((g) => g.path.split('/').slice(2).join('/') + ' ' + g.valor.quem));
const outroDeu = (page, k, d, r, dia) => page.evaluate(([k1, d1, r1, dd]) => { __banco.ref('auaulandia/medicacao-log/' + dd + '/' + k1 + '/' + d1).set(r1); }, [k, d, r, dia || HOJE]).then(() => assentar(page));
const tocar = async (page, id) => { await page.locator('#' + id).tap({ force: true, timeout: 4000 }); await assentar(page); };
const passa = async (page, ms) => { await page.clock.runFor(ms); await assentar(page); };

// ================================================================== A — já dado, desfeito, fechado (item 1)
prova('A1', 'AC1, AC3: outra pessoa registrou com o alarme aberto — em até 30 s o som para, aparece «Já dado por … às …» e nenhum toque grava; desfeita, a instrução, os dois botões e o som voltam; desfeita depois do «Entendi», volta a abrir', async () => {
  const page = await pagina('p'); await cena(page, as('08:02'), { agenda: { [BIA]: APO(['08:00']) } });
  await bate(page); let v = await ver(page); assert.deepStrictEqual([v.aberto, v.instr, v.dei, v.b2, v.som], [true, T1, true, ADIAR, true]);
  const lugar = () => page.evaluate(() => ['despMedB1', 'despMedB2'].map((i) => { const r = document.getElementById(i).getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)].join(); }).join(' '));
  const antes = await lugar();
  await outroDeu(page, BIA, 'apo_1_08-00', R('apo_1', '08:00', '08:03')); await bate(page, as('08:03', HOJE, 30));
  v = await ver(page); assert.deepStrictEqual([v.aberto, v.instr, v.dei, v.b2, v.som], [true, 'Já dado por Rui Plantão Teste às 08:03. Não dê de novo.', false, ENTENDI, false]);
  assert.strictEqual(await lugar(), antes, 'os botões não mudam de lugar debaixo do dedo');
  // o toque no lugar do «Dei o remédio» não faz nada nem cai na tela de trás
  const p1 = await page.evaluate(() => { const r = document.getElementById('despMedB1').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  assert.ok(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y).closest('#despMed'), p1)); await page.touchscreen.tap(p1[0], p1[1]); await assentar(page);
  await page.evaluate(() => confirmarDoseDespertador()); await assentar(page);
  assert.deepStrictEqual(await gravadas(page), []); assert.strictEqual((await doses(page, BIA))['apo_1_08-00'].quem, 'Rui Plantão Teste'); assert.strictEqual((await ver(page)).aberto, true);
  await outroDeu(page, BIA, 'apo_1_08-00', R('apo_1', '08:00', '08:03', { anulada: { por: 'Márcia Teste' } })); await bate(page, as('08:04'));
  v = await ver(page); assert.deepStrictEqual([v.aberto, v.instr, v.dei, v.b2, v.som], [true, T1, true, ADIAR, true], 'desfeita: volta');
  await outroDeu(page, BIA, 'apo_1_08-00', R('apo_1', '08:00', '08:05', { quem: '' })); await bate(page, as('08:05', HOJE, 30));
  v = await ver(page); assert.strictEqual(v.instr, 'Já dado às 08:05. Não dê de novo.', 'sem nome'); await passa(page, 1500);
  await tocar(page, 'despMedB2'); assert.strictEqual((await ver(page)).aberto, false);
  assert.strictEqual(await page.evaluate(() => Object.keys(__medNaoDar).length), 0, 'o «Entendi» do já dado não é «não vou dar»');
  await outroDeu(page, BIA, 'apo_1_08-00', R('apo_1', '08:00', '08:05', { anulada: { por: 'Márcia Teste' } })); await bate(page, as('08:06', HOJE, 30));
  v = await ver(page); assert.deepStrictEqual([v.aberto, v.som, v.instr], [true, true, T1]);
  // a dose de ontem, com a tela já em hoje: a conferência é a leitura da ficha naquele dia; desfeita, volta como de ontem
  await cena(page, as('00:10'), { agenda: { [BIA]: APO(['23:50']) } }); await page.evaluate(() => mostrarDespertadorMed(MED_AGENDA_TODOS[0], 'apo_1_23-50', '2026-12-29')); await bate(page, as('00:10', HOJE, 30)); const deOntem = await ver(page); assert.ok(/^Dose de ontem: confira/.test(deOntem.instr) && deOntem.som, deOntem.instr);
  await outroDeu(page, BIA, 'apo_1_23-50', R('apo_1', '23:50', '00:11'), ONTEM); await bate(page, as('00:11')); v = await ver(page); assert.deepStrictEqual([v.instr, v.som, v.dia], ['Já dado por Rui Plantão Teste às 00:11. Não dê de novo.', false, ONTEM]);
  await outroDeu(page, BIA, 'apo_1_23-50', R('apo_1', '23:50', '00:11', { anulada: { por: 'Márcia Teste' } }), ONTEM); await bate(page, as('00:12')); v = await ver(page); assert.deepStrictEqual([v.aberto, v.instr, v.som, v.b2, v.dia], [true, deOntem.instr, true, ADIAR, ONTEM]);
});

prova('A2', 'AC2: os dois tocam quase juntos (o outro já está no servidor, este aparelho ainda não viu): um registro só, o de quem gravou primeiro, e o segundo é avisado de quem e a que horas', async () => {
  const page = await pagina('p'); await cena(page, as('08:02'), { agenda: { [BIA]: APO(['08:00']) } }); await bate(page);
  await page.evaluate(([k, r]) => { const a = __banco.arvore().auaulandia; a['medicacao-log'] = { '2026-12-30': { [k]: { 'apo_1_08-00': r } } }; }, [BIA, R('apo_1', '08:00', '08:02')]);
  await tocar(page, 'despMedB1');
  assert.strictEqual((await doses(page, BIA))['apo_1_08-00'].quem, 'Rui Plantão Teste'); assert.deepStrictEqual(await gravadas(page), []);
  assert.deepStrictEqual(await page.evaluate(() => __cartazes), ['ESTA DOSE JÁ FOI REGISTRADA | A dose de Apoquel Teste das 08:00 já foi assinada por Rui Plantão Teste às 08:02. Não registrei de novo — o FILHOt não pode receber a mesma dose duas vezes.']);
  assert.strictEqual((await ver(page)).som, false);
});

prova('A3', 'AC4: parou, suspenso, mudou de horário, foi para casa, trocou de ficha — o alarme fecha dizendo por quê, sem som; com a agenda pela metade, de outro dia, sem as estadias ou sem conexão, não fecha', async () => {
  const page = await pagina('p');
  const mudar = async (agenda, extra) => { await page.evaluate(([k, a, x]) => { if (a) __banco.ref('auaulandia/medicacao-agenda/' + k + '/itens').set(a); if (x) (0, eval)(x); carregarAgendaMedTodos(); }, [BIA, agenda, extra || '']); await assentar(page); await assentar(page); };
  const casos = [
    ['O remédio foi parado', APO(['08:00'], { continuo: false, dataFim: ONTEM, paradoEm: HOJE })],
    ['O remédio está suspenso', APO(['08:00'], { suspenso: { por: 'Vet Teste' } })],
    ['O horário mudou', APO(['09:30'])],
    ['Já foi para casa', null, "EST_TODAS.e0=Object.assign({},EST_TODAS.e0,{status:'finalizada',saida:'2026-12-30',checkout:{ts:Date.now()}});"],
    ['O remédio passou para outra ficha', null, "HOSP_MED_MOVIDOS['" + BIA + "|apo_1']='outra teste__ana teste';"],
  ];
  for (const [motivo, a, x] of casos) {
    await cena(page, as('08:02'), { agenda: { [BIA]: APO(['08:00']) } }); await bate(page); assert.strictEqual((await ver(page)).instr, T1, motivo);
    await mudar(a, x); await bate(page, as('08:02', HOJE, 30));
    const v = await ver(page);
    assert.deepStrictEqual([v.aberto, v.instr, v.dei, v.b2, v.som], [true, `Este alarme fechou: Apoquel Teste de Bia Teste, das 08:00. ${motivo}. Nada foi registrado.`, false, ENTENDI, false], motivo);
    await passa(page, 1500); await tocar(page, 'despMedB2'); assert.strictEqual((await ver(page)).aberto, false); assert.deepStrictEqual(await doses(page, BIA), {});
  }
  // na dúvida, toca
  const duvidas = [['a agenda pela metade', "MED_AGENDA_TODOS=[]; MED_AGENDA_INTEIRA=false;"], ['a agenda de outro dia', "MED_AGENDA_TODOS=[]; MED_AGENDA_DIA='2026-12-29';"], ['as estadias por ler', 'MED_AGENDA_TODOS=[]; __medAgendaEstSemLer=true;'], ['a agenda pela metade, também sem a ficha', 'MED_AGENDA_TODOS=[]; MED_AGENDA_GERAL={}; MED_AGENDA_INTEIRA=false;']];
  for (const [rot, js] of duvidas) {
    await cena(page, as('08:02'), { agenda: { [BIA]: APO(['08:00']) } }); await bate(page); await page.evaluate((s) => (0, eval)(s), js); await bate(page, as('08:02', HOJE, 30)); await bate(page, as('08:03', HOJE, 30));
    const v = await ver(page); assert.deepStrictEqual([v.aberto, v.som, v.instr, v.extra], [true, true, T1, T11], rot);
  }
  // sem conexão: continua tocando e diz para conferir; o registro que não responde também
  await cena(page, as('08:02'), { agenda: { [BIA]: APO(['08:00']) } }); await bate(page); await page.context().setOffline(true); await bate(page, as('08:02', HOJE, 30));
  let v = await ver(page); assert.deepStrictEqual([v.som, v.instr, v.extra], [true, T1, T11]); await page.context().setOffline(false); await bate(page, as('08:03')); assert.strictEqual((await ver(page)).extra, '');
  // o FILHOt some da lista de hóspedes por um instante (a lista ainda montando): não fecha na primeira vez, e com a estadia ativa não fecha nunca
  await page.evaluate(() => { window.__h = hospedes; hospedes = []; carregarAgendaMedTodos(); }); await assentar(page); await assentar(page); await bate(page, as('08:03', HOJE, 30)); await bate(page, as('08:04', HOJE, 30));
  v = await ver(page); await page.evaluate(() => { hospedes = window.__h; }); assert.deepStrictEqual([v.som, v.instr], [true, T1], 'a estadia ativa segura');
});

prova('A4', 'AC4, AC7: o «Já dado» e o «Este alarme fechou» esquecidos contam como tela livre: à 00:00 a tela passa para o dia novo e a dose da 00:30 toca às 00:25; também cede ao adiado de ontem, à atualização e à pergunta do «Hoje»', async () => {
  const page = await pagina('p');
  for (const tipo of ['dado', 'fechou']) {
    await cena(page, as('23:00', ONTEM), { agenda: { [BIA]: { apo_1: med('Apoquel Teste', ['22:58']), oto_1: med('Otomax Teste', ['00:30']) } }, log: logDe(BIA, { 'oto_1_00-30': R('oto_1', '00:30', '00:31', {}, ONTEM) }, ONTEM) });
    await bate(page); assert.strictEqual((await ver(page)).sk, BIA + '__apo_1_22-58');
    if (tipo === 'dado') await outroDeu(page, BIA, 'apo_1_22-58', R('apo_1', '22:58', '23:01', {}, ONTEM), ONTEM);
    else { await page.evaluate((k) => { __banco.ref('auaulandia/medicacao-agenda/' + k + '/itens/apo_1').update({ suspenso: { por: 'V' } }); carregarAgendaMedTodos(); }, BIA); await assentar(page); }
    await bate(page, as('23:01', ONTEM, 30)); assert.strictEqual((await ver(page)).som, false);
    await page.clock.setSystemTime(as('00:00', HOJE, 10));
    // a tela confere o registro de ontem uma vez (6.47) e passa: o aviso mudo não a segura
    const r = []; for (let i = 0; i < 3 && r.indexOf('avancou') < 0; i += 1) { r.push(await page.evaluate(() => { __medBatida = Date.now(); return zDiaTrabalhoAberto() || zDiaTelaAvancar(); })); await assentar(page); }
    assert.deepStrictEqual([r[r.length - 1], await page.evaluate(() => [dataKeyAtual(), zDiaOntemSegura(), zMotivoParado() !== undefined].join())], ['avancou', HOJE + ',false,true'], tipo + ' ' + r);
    await assentar(page); await assentar(page); await bate(page, as('00:25', HOJE, 5));
    const v = await ver(page); assert.deepStrictEqual([v.sk, v.dia, v.som, v.instr], [BIA + '__oto_1_00-30', HOJE, true, T1], tipo + ': a da madrugada toca');
  }
  // o adiado de ontem abre por cima do «Já dado»
  await cena(page, as('23:50', ONTEM), { agenda: { [BIA]: APO(['23:50']), [THOR]: { oto_1: med('Otomax Teste', ['00:01']) } } }); await bate(page); await passa(page, 1500); await page.evaluate(() => adiarDoseDespertador());
  await page.clock.setSystemTime(as('00:00', HOJE, 10)); await page.evaluate(() => { __medBatida = Date.now(); zDiaTelaAvancar(); }); await assentar(page); await assentar(page);
  await bate(page, as('00:00', HOJE, 40));
  let v = await ver(page); if (v.sk === BIA + '__apo_1_23-50') { await passa(page, 1500); await page.evaluate(() => adiarDoseDespertador()); await bate(page); v = await ver(page); }
  assert.strictEqual(v.sk, THOR + '__oto_1_00-01'); await outroDeu(page, THOR, 'oto_1_00-01', R('oto_1', '00:01', '00:01'));
  await bate(page, as('00:01', HOJE, 30)); assert.strictEqual((await ver(page)).som, false); await bate(page, as('00:07')); await bate(page, as('00:07', HOJE, 30));
  v = await ver(page); assert.deepStrictEqual([v.sk, v.dia, v.som], [BIA + '__apo_1_23-50', ONTEM, true]);
  assert.strictEqual(v.troca, 'Mudou o alarme. O de Thor Teste (Otomax Teste, das 00:01) já foi dado por Rui Plantão Teste às 00:01. Não dê de novo.');
});

prova('A5', 'AC18: registrar pela ficha com o alarme da mesma dose tocando fecha o alarme neste aparelho; e o registro da ficha não leva o sinal do alarme', async () => {
  const page = await pagina('p'); await cena(page, as('08:02'), { agenda: { [BIA]: APO(['08:00']) } }); await bate(page);
  await page.evaluate((k) => registrarDoseAgendadaGlobal({ key: k, itemId: 'apo_1', nome: 'Apoquel Teste', q: '1', u: 'comprimido', horario: '08:00', hospNome: 'Bia Teste' }, 'apo_1_08-00'), BIA); await assentar(page);
  assert.strictEqual((await ver(page)).aberto, false); const d = (await doses(page, BIA))['apo_1_08-00']; assert.deepStrictEqual([d.quem, 'pelo_alarme' in d], ['Ana Plantão Teste', false]);
  // a tela Medicação passa o dia, e mesmo assim não é o alarme
  await page.evaluate(([k, h]) => registrarDoseAgendadaGlobal({ key: k, itemId: 'apo_1', nome: 'Apoquel Teste', q: '1', u: 'comprimido', horario: '09:00', hospNome: 'Bia Teste' }, 'apo_1_09-00', h), [BIA, HOJE]); await assentar(page);
  assert.strictEqual('pelo_alarme' in (await doses(page, BIA))['apo_1_09-00'], false);
  // o alarme leva
  await cena(page, as('08:02'), { agenda: { [BIA]: APO(['08:00']) } }); await bate(page); await tocar(page, 'despMedB1');
  const a = (await doses(page, BIA))['apo_1_08-00']; assert.deepStrictEqual([a.quem, a.pelo_alarme, a.ts > 0], ['Ana Plantão Teste', true, true]); assert.strictEqual((await ver(page)).aberto, false);
});

// ================================================================== B — a dose da hora, a fila, a troca (item 2)
prova('B1', 'AC6: às 19:55 abre um alarme só, o T3, nos três casos (nada na tela, o das 08:00 aberto, o das 08:00 adiado); «Dei o remédio» registra só a das 20:00, e a das 08:00 não toca mais aqui e fica sem registro, com rastro', async () => {
  const page = await pagina('p');
  for (const caso of ['nada', 'aberto', 'adiado', 'dormiu']) {
    await cena(page, caso === 'nada' ? as('19:54', HOJE, 40) : as('19:53'), { agenda: { [BIA]: APO(['08:00', '20:00']) } });
    if (caso !== 'nada') { await bate(page); let v = await ver(page); assert.deepStrictEqual([v.sk, v.instr, v.atraso], [BIA + '__apo_1_08-00', T2, '— há 11 h 53 min']); }
    if (caso === 'adiado') { await passa(page, 1500); await tocar(page, 'despMedB2'); assert.strictEqual((await ver(page)).aberto, false); }
    await bate(page, caso === 'dormiu' ? as('20:31') : as('19:55', HOJE, 5));
    const v = await ver(page); assert.deepStrictEqual([v.sk, v.instr, v.dei, v.b2, v.troca], [BIA + '__apo_1_20-00', caso === 'dormiu' ? T3_ATR : T3, true, ADIAR, ''], caso);
    await passa(page, 1500); await tocar(page, 'despMedB1');
    assert.deepStrictEqual(Object.keys(await doses(page, BIA)), ['apo_1_20-00'], caso); assert.strictEqual((await ver(page)).aberto, false);
    await bate(page, as('20:32')); await bate(page, as('21:30')); assert.strictEqual((await ver(page)).aberto, false, caso + ': a das 08:00 não toca mais neste aparelho');
    assert.ok((await page.evaluate(() => __aud)).some((t) => /08:00/.test(t) && /Apoquel/.test(t)), 'o rastro'); assert.strictEqual(await page.evaluate(() => Object.keys(despMedSnoozePend).length), 0);
    assert.deepStrictEqual(await page.evaluate(() => dosesMedDoDia().then((l) => l.map((x) => x.horario + ' ' + x.status))), ['08:00 atrasada', '20:00 cumprida'], 'segue atrasada no painel');
  }
});

prova('B2', 'AC6: no outro aparelho, a das 20:00 dada mostra o T8 e, uma vez, o T4 da das 08:00; o ADIAR do T3 não vale como resposta, e a das 08:00 não abre sozinha enquanto isso; «Entendi — não vou dar» no T5 vale para a citada', async () => {
  const page = await pagina('p'); await cena(page, as('19:55', HOJE, 10), { agenda: { [BIA]: APO(['08:00', '20:00']) } }); await bate(page); assert.strictEqual((await ver(page)).instr, T3);
  await passa(page, 1500); await tocar(page, 'despMedB2'); await bate(page, as('19:57')); assert.strictEqual((await ver(page)).aberto, false, 'adiado: a das 08:00 não abre sozinha');
  await bate(page, as('20:00', HOJE, 20)); let v = await ver(page); assert.deepStrictEqual([v.sk, v.instr], [BIA + '__apo_1_20-00', T3], 'volta como T3');
  await outroDeu(page, BIA, 'apo_1_20-00', R('apo_1', '20:00', '20:05', { pelo_alarme: true })); await bate(page, as('20:05', HOJE, 30));
  v = await ver(page); assert.deepStrictEqual([v.instr, v.som, v.b2], ['Já dado por Rui Plantão Teste às 20:05. Não dê de novo.', false, ENTENDI], 'primeiro o T8');
  await bate(page, as('20:06')); v = await ver(page);   // sem ninguém tocar: na batida seguinte, o T4
  assert.deepStrictEqual([v.sk, v.instr, v.b2], [BIA + '__apo_1_08-00', T4, NAO_VOU]);
  await passa(page, 1500); await tocar(page, 'despMedB2'); await bate(page, as('20:40')); assert.strictEqual((await ver(page)).aberto, false, 'uma vez só'); assert.deepStrictEqual(Object.keys(await doses(page, BIA)), ['apo_1_20-00']);
  // o T5 com outra sem registro: a resposta vale para a citada
  await cena(page, as('19:55', HOJE, 10), { agenda: { [BIA]: APO(['08:00', '14:00', '20:00']) }, log: logDe(BIA, { 'apo_1_08-00': R('apo_1', '08:00', '19:00', { pelo_alarme: true }) }) }); await bate(page);
  v = await ver(page); assert.deepStrictEqual([v.instr, v.b2], [T5 + ' A das 14:00 ficou sem registro: fale sobre ela também.', NAO_VOU]); await tocar(page, 'despMedB2');
  await bate(page, as('20:10')); await bate(page, as('21:00')); assert.strictEqual((await ver(page)).aberto, false); assert.deepStrictEqual(Object.keys(await doses(page, BIA)), ['apo_1_08-00'], 'nada grava «não dada»');
  assert.ok((await page.evaluate(() => __aud)).filter((t) => /med-alarme-nao-vou-dar/.test(t)).length >= 2);
});

prova('B3', 'AC6: a gravação que falha não cala a anterior; o horário das 20:00 que sai devolve a das 08:00 ao T2; suspenso o remédio, nenhuma toca; três esperando, uma ordem só', async () => {
  const page = await pagina('p'); await cena(page, as('19:55', HOJE, 10), { agenda: { [BIA]: APO(['08:00', '20:00']) } }); await bate(page);
  await page.evaluate(() => { const d = DB.ref; window.__ref = d; DB = Object.assign({}, __banco, { ref: (p) => { const r = d(p); if (/medicacao-log/.test(p)) r.transaction = () => Promise.reject(new Error('recusada (teste)')); return r; } }); });
  await tocar(page, 'despMedB1'); let v = await ver(page); assert.deepStrictEqual([v.aberto, v.som, v.instr, v.extra], [true, true, T16_T3('19:55'), T9]); await page.evaluate(() => { DB = __banco; });   // volta 3: diz quem tocou
  assert.strictEqual(await page.evaluate(() => Object.keys(__medNaoDar).length), 0, 'a anterior não foi respondida');
  const agenda = async (a) => { await page.evaluate(([k, x]) => { __banco.ref('auaulandia/medicacao-agenda/' + k + '/itens').set(x); carregarAgendaMedTodos(); }, [BIA, a]); await assentar(page); await assentar(page); };
  await agenda(APO(['08:00'])); await bate(page, as('19:56')); await bate(page, as('19:56', HOJE, 40)); await bate(page, as('19:57', HOJE, 10));
  v = await ver(page); assert.deepStrictEqual([v.sk, v.instr, v.som], [BIA + '__apo_1_08-00', T2, true]);
  await agenda(APO(['08:00', '20:00'], { suspenso: { por: 'V' } })); await bate(page, as('19:58')); assert.strictEqual((await ver(page)).som, false); await bate(page, as('20:10')); assert.strictEqual((await ver(page)).som, false);
  await cena(page, as('19:55', HOJE, 10), { agenda: { [BIA]: APO(['08:00', '14:00', '20:00']) } }); await bate(page); assert.strictEqual((await ver(page)).instr, T3_TRES); await tocar(page, 'despMedB1');
  await bate(page, as('20:30')); assert.strictEqual((await ver(page)).aberto, false); assert.deepStrictEqual(Object.keys(await doses(page, BIA)), ['apo_1_20-00']);
});

prova('B4', 'AC7: com o atrasado de um FILHOt aberto, a dose da hora de outro abre em até 30 s, com a linha do T15; respondida, o atrasado volta; dois atrasados não se revezam; na troca, o toque só vale depois de 1 s e se começou no alarme novo', async () => {
  const page = await pagina('p'); await cena(page, as('19:40'), { agenda: { [BIA]: APO(['16:00']), [THOR]: { oto_1: med('Otomax Teste', ['20:00']) }, [LUA]: { pre_1: med('Prednisolona Teste', ['15:00']) } } });
  await bate(page); assert.strictEqual((await ver(page)).sk, LUA + '__pre_1_15-00'); await bate(page, as('19:41')); assert.strictEqual((await ver(page)).sk, LUA + '__pre_1_15-00', 'atrasado não cede para atrasado');
  await bate(page, as('19:55', HOJE, 2)); let v = await ver(page);
  assert.deepStrictEqual([v.sk, v.instr, v.troca, v.som], [THOR + '__oto_1_20-00', T1, 'Mudou o alarme. O de Lua Teste (Prednisolona Teste, das 15:00) volta depois deste.', true]);
  await page.evaluate(() => { document.getElementById('despMedB1').click(); }); assert.deepStrictEqual(await gravadas(page), [], 'nem sem o dedo (teclado, leitor de tela)');
  await tocar(page, 'despMedB1'); assert.deepStrictEqual(await gravadas(page), [], 'o toque no instante da troca não registra'); await tocar(page, 'despMedB2'); assert.strictEqual((await ver(page)).sk, THOR + '__oto_1_20-00', 'nem fecha');
  // começou antes, terminou depois de 1 s: também não vale
  await page.evaluate(() => { __medDedoEm = __medTrocaEm - 50; }); await page.clock.setSystemTime(as('19:55', HOJE, 5)); await page.evaluate(() => { const b = document.getElementById('despMedB1'); b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); }); await assentar(page);
  assert.deepStrictEqual(await gravadas(page), []);
  await bate(page, as('19:56')); assert.strictEqual((await ver(page)).sk, THOR + '__oto_1_20-00', 'não reveza');
  await tocar(page, 'despMedB1'); assert.deepStrictEqual(await gravadas(page), [HOJE + '/' + THOR + '/oto_1_20-00 Ana Plantão Teste']);
  await bate(page, as('19:56', HOJE, 30)); v = await ver(page); assert.deepStrictEqual([v.sk, v.instr, v.troca], [LUA + '__pre_1_15-00', T2, ''], 'o atrasado volta');
  // dois atrasados: o de horário mais cedo, que volta do ADIAR, não toma a vez do que está na tela
  await cena(page, as('19:40'), { agenda: { [BIA]: APO(['16:00']), [LUA]: { pre_1: med('Prednisolona Teste', ['15:00']) } } }); await bate(page); await passa(page, 1500); await tocar(page, 'despMedB2'); await bate(page, as('19:41')); assert.strictEqual((await ver(page)).sk, BIA + '__apo_1_16-00');
  await bate(page, as('19:47')); assert.strictEqual((await ver(page)).sk, BIA + '__apo_1_16-00', 'o adiado que venceu espera a vez');
  // o que saiu foi dado por outra pessoa enquanto o novo está na tela
  await cena(page, as('19:40'), { agenda: { [LUA]: { pre_1: med('Prednisolona Teste', ['15:00']) }, [THOR]: { oto_1: med('Otomax Teste', ['20:00']) } } }); await bate(page); await bate(page, as('19:55', HOJE, 2));
  await outroDeu(page, LUA, 'pre_1_15-00', R('pre_1', '15:00', '19:56')); await bate(page, as('19:56', HOJE, 30));
  assert.strictEqual((await ver(page)).troca, 'Mudou o alarme. O de Lua Teste (Prednisolona Teste, das 15:00) já foi dado por Rui Plantão Teste às 19:56. Não dê de novo.');
});

prova('B5', 'AC7: o ADIAR na atrasada volta em 5 minutos com o atraso atualizado, e os outros tocam nesse meio-tempo; o de ontem não cede; com um toque sendo gravado, não há troca', async () => {
  const page = await pagina('p'); await cena(page, as('19:52'), { agenda: { [BIA]: APO(['16:00']), [THOR]: { oto_1: med('Otomax Teste', ['20:00']) } } }); await bate(page); await tocar(page, 'despMedB2');
  await bate(page, as('19:55', HOJE, 5)); assert.strictEqual((await ver(page)).sk, THOR + '__oto_1_20-00'); await tocar(page, 'despMedB1'); await bate(page, as('19:56')); assert.strictEqual((await ver(page)).aberto, false);
  await bate(page, as('19:57', HOJE, 10)); let v = await ver(page); assert.deepStrictEqual([v.sk, v.instr, v.atraso], [BIA + '__apo_1_16-00', T2, '— há 3 h 57 min']);
  // sendo gravado: não cede
  await cena(page, as('19:54'), { agenda: { [BIA]: APO(['16:00']), [THOR]: { oto_1: med('Otomax Teste', ['20:00']) } } }); await bate(page); await page.evaluate(() => { window.__lat = 8000; }); await tocar(page, 'despMedB1');
  await page.clock.setSystemTime(as('19:55', HOJE, 5)); await page.evaluate(() => { window.__lat = 0; checarDespertadorMed(); }); await assentar(page); v = await ver(page); assert.strictEqual(v.sk, BIA + '__apo_1_16-00', 'não cede enquanto grava');
  await passa(page, 9000); assert.deepStrictEqual(await gravadas(page), [HOJE + '/' + BIA + '/apo_1_16-00 Ana Plantão Teste']);
  // o de ontem não cede
  await cena(page, as('23:58', ONTEM), { agenda: { [BIA]: APO(['23:50']), [THOR]: { oto_1: med('Otomax Teste', ['00:20']) } }, log: logDe(THOR, { 'oto_1_00-20': R('oto_1', '00:20', '00:21', {}, ONTEM) }, ONTEM) }); await bate(page); v = await ver(page); assert.deepStrictEqual([v.sk, v.dia], [BIA + '__apo_1_23-50', ONTEM], 'aberto antes da virada');
  await page.clock.setSystemTime(as('00:16')); await page.evaluate(() => { selectedDate = new Date(); DIA_TELA_AUTO = zHojeISO(); carregarAgendaMedTodos(); }); await assentar(page); await assentar(page); await bate(page, as('00:16', HOJE, 30));
  v = await ver(page); assert.deepStrictEqual([v.sk, v.dia], [BIA + '__apo_1_23-50', ONTEM]);
});

prova('B6', 'AC8: a das 08:00 dada pelo alarme às 19:00 faz o T5 na das 20:00, neste aparelho; pela ficha às 19:50, com o T3 aberto, vira T14 com o ADIAR, e nunca T1 nem T5; desfeita, nenhum aviso', async () => {
  const page = await pagina('p'); await cena(page, as('19:00'), { agenda: { [BIA]: APO(['08:00', '20:00']) } }); await bate(page); assert.strictEqual((await ver(page)).instr, T2); await tocar(page, 'despMedB1');
  await bate(page, as('19:55', HOJE, 5)); let v = await ver(page); assert.deepStrictEqual([v.instr, v.dei, v.b2], [T5, true, NAO_VOU]);
  // desfeita: volta a ser T3, sem o T5
  const d = (await doses(page, BIA))['apo_1_08-00']; await outroDeu(page, BIA, 'apo_1_08-00', Object.assign({}, d, { anulada: { por: 'Márcia Teste' } })); await bate(page, as('19:56')); assert.strictEqual((await ver(page)).instr, T3);
  await outroDeu(page, BIA, 'apo_1_08-00', R('apo_1', '08:00', '19:50')); await bate(page, as('19:56', HOJE, 30)); v = await ver(page); assert.deepStrictEqual([v.instr, v.b2, v.som], [T14, ADIAR, true]);
});

// ================================================================== C — o celular trancado e a gravação que não termina (item 3)
const trancar = async (page) => { await page.evaluate(() => trancarApp()); await assentar(page); };
const senha = async (page, v) => { await page.evaluate((s) => { document.getElementById('lockPwd').value = s; destrancarApp(); }, v); await assentar(page); };
const cad = (page) => page.evaluate(() => ({ trancado: _appTrancado, err: document.getElementById('lockErr').textContent.trim() }));
const T12 = 'Digite sua senha para registrar: Apoquel Teste de Bia Teste, das 08:00.';
async function cenaTrancada(page, o) { await cena(page, as('08:02'), Object.assign({ agenda: { [BIA]: APO(['08:00']) } }, o || {})); await bate(page); await trancar(page); await passa(page, 1500); }

prova('C1', 'AC10: trancado, um toque e a senha — a tela diz qual dose, um registro só, no nome de quem digitou, sem segundo toque; o alarme confirma; e a dose de ontem fica no dia em que o alarme abriu', async () => {
  const page = await pagina('p'); await cenaTrancada(page); await tocar(page, 'despMedB1');
  assert.deepStrictEqual(await cad(page), { trancado: true, err: T12 }); assert.deepStrictEqual(await gravadas(page), []);
  await senha(page, '2222'); assert.deepStrictEqual(await gravadas(page), [HOJE + '/' + BIA + '/apo_1_08-00 Rui Plantão Teste']); assert.strictEqual((await cad(page)).trancado, false);
  let v = await ver(page); assert.deepStrictEqual([v.instr, v.som, v.b2], ['Já dado por Rui Plantão Teste às 08:02. Não dê de novo.', false, ENTENDI], 'o alarme confirma');
  // de ontem
  await cena(page, as('23:58', ONTEM), { agenda: { [BIA]: APO(['23:50']) } }); await bate(page); await trancar(page); await passa(page, 1500); await page.clock.setSystemTime(as('00:03')); await page.evaluate(() => { __medBatida = Date.now(); }); await bate(page);
  await tocar(page, 'despMedB1'); assert.strictEqual((await cad(page)).err, 'Digite sua senha para registrar: Apoquel Teste de Bia Teste, das 23:50 de ontem.');
  await senha(page, '2222'); assert.deepStrictEqual(await gravadas(page), [ONTEM + '/' + BIA + '/apo_1_23-50 Rui Plantão Teste']);
});

prova('C2', 'AC11: senha errada guarda o toque; 1 minuto depois ele vence, o som volta e o alarme diz; ADIAR, sair, a provisória cancelada e o celular retirado descartam; sem toque, destrancar não registra nada', async () => {
  const page = await pagina('p'); await cenaTrancada(page); await tocar(page, 'despMedB1');
  await senha(page, '9999'); assert.strictEqual((await cad(page)).err, 'Senha incorreta. Tente de novo. ' + T12); await senha(page, '1111');
  assert.deepStrictEqual(await gravadas(page), [HOJE + '/' + BIA + '/apo_1_08-00 Ana Plantão Teste'], 'errou uma e acertou a outra: registra');
  await cenaTrancada(page); await tocar(page, 'despMedB1'); await senha(page, '9999'); assert.strictEqual((await ver(page)).som, false); await passa(page, 61000);
  let v = await ver(page); assert.deepStrictEqual([v.som, v.extra, v.instr], [true, T9, T1]); assert.strictEqual((await cad(page)).err.indexOf('registrar'), -1); await senha(page, '1111'); assert.deepStrictEqual(await gravadas(page), [], 'vencido');
  await cenaTrancada(page); await tocar(page, 'despMedB1'); await tocar(page, 'despMedB2'); await senha(page, '1111'); v = await ver(page); assert.deepStrictEqual([await gravadas(page), v.aberto], [[], false], 'ADIAR');
  await cenaTrancada(page); await tocar(page, 'despMedB1'); await page.evaluate(() => logout()); await passa(page, 500); await page.evaluate(() => { entrarComo('Rui Plantão Teste', 'plantonista'); }); await assentar(page); assert.deepStrictEqual(await gravadas(page), [], 'sair da conta');
  await cenaTrancada(page); await tocar(page, 'despMedB1'); await senha(page, '5555'); await page.evaluate(() => { const o = window.__prov; const f = o && (o.aoCancelar || o.cancelar); if (f) f(); }); await assentar(page);
  assert.deepStrictEqual(await gravadas(page), []); v = await ver(page); assert.deepStrictEqual([v.som, v.extra], [true, T9], 'a provisória que não termina');
  await cenaTrancada(page); await page.evaluate(() => { APARELHO_REVOGADO = { ts: 1 }; }); await tocar(page, 'despMedB1'); v = await ver(page); assert.deepStrictEqual([v.som, v.extra, await gravadas(page)], [true, T9, []], 'o celular retirado');
  await cenaTrancada(page); await senha(page, '2222'); assert.deepStrictEqual(await gravadas(page), []); v = await ver(page); assert.deepStrictEqual([v.aberto, v.som, v.extra], [true, true, ''], 'sem toque, só destranca');
});

prova('C3', 'AC11: a senha de quem não recebe o alarme destranca, não registra e o alarme continua com o T10; quem deu toca de novo', async () => {
  const page = await pagina('p'); await cenaTrancada(page); await tocar(page, 'despMedB1'); await senha(page, '3333');
  let v = await ver(page); assert.deepStrictEqual([(await cad(page)).trancado, await gravadas(page), v.aberto, v.instr, v.extra, v.som], [false, [], true, T1, T10, true]);
  await bate(page, as('08:03')); v = await ver(page); assert.deepStrictEqual([v.aberto, v.extra], [true, T10]);
  // e com a Gestão no aparelho, o alarme aberto ainda vê o registro do outro
  await outroDeu(page, BIA, 'apo_1_08-00', R('apo_1', '08:00', '08:03')); await bate(page, as('08:03', HOJE, 30)); assert.strictEqual((await ver(page)).instr, 'Já dado por Rui Plantão Teste às 08:03. Não dê de novo.');
  await cenaTrancada(page); await tocar(page, 'despMedB1'); await senha(page, '3333'); await passa(page, 1500); await tocar(page, 'despMedB1');
  assert.deepStrictEqual(await gravadas(page), [HOJE + '/' + BIA + '/apo_1_08-00 Márcia Teste'], 'se foi ela que deu, toca de novo');
});

prova('C4', 'AC10, AC11, AC13: o login de posto pede o nome e registra em seguida (trancado e destrancado); cancelar não registra e o som volta', async () => {
  const page = await pagina('p'); const nome = async (v) => { if (v) { await page.locator('#turnoNome').fill(v); await page.getByRole('button', { name: 'É esta pessoa que está no turno' }).tap(); } else await page.getByRole('button', { name: 'Agora não' }).tap(); await assentar(page); await assentar(page); };
  await cenaTrancada(page); await tocar(page, 'despMedB1'); await senha(page, '4444'); assert.deepStrictEqual(await gravadas(page), [], 'só depois do nome'); assert.strictEqual(await page.locator('#turnoNome').count(), 1);
  await nome('Joana Silva'); assert.deepStrictEqual(await gravadas(page), [HOJE + '/' + BIA + '/apo_1_08-00 Joana Silva']);
  await cenaTrancada(page); await tocar(page, 'despMedB1'); await senha(page, '4444'); await nome(''); let v = await ver(page); assert.deepStrictEqual([await gravadas(page), v.som, v.extra], [[], true, T9]);
  await cena(page, as('08:02'), { agenda: { [BIA]: APO(['08:00']) }, nome: 'Plantonista' }); await bate(page); await tocar(page, 'despMedB1'); await nome('Joana Silva'); assert.deepStrictEqual(await gravadas(page), [HOJE + '/' + BIA + '/apo_1_08-00 Joana Silva'], 'destrancado');
  await cena(page, as('08:02'), { agenda: { [BIA]: APO(['08:00']) }, nome: 'Plantonista' }); await bate(page); await tocar(page, 'despMedB1'); await nome(''); v = await ver(page); assert.deepStrictEqual([await gravadas(page), v.som, v.extra, v.dei], [[], true, T9, true]);
});

prova('C5', 'AC12: com o toque guardado o alarme não cede a vez (até 1 minuto); dada por outra pessoa, desfeita ou parada nesse tempo, nada é registrado em dobro nem na dose errada', async () => {
  const page = await pagina('p'), casa = { agenda: { [BIA]: APO(['16:00']), [THOR]: { oto_1: med('Otomax Teste', ['20:00']) } } };
  await cena(page, as('19:54', HOJE, 30), casa); await bate(page); await trancar(page); await tocar(page, 'despMedB1'); await bate(page, as('19:55', HOJE, 5)); assert.strictEqual((await ver(page)).sk, BIA + '__apo_1_16-00', 'não cede');
  await senha(page, '2222'); assert.deepStrictEqual(await gravadas(page), [HOJE + '/' + BIA + '/apo_1_16-00 Rui Plantão Teste']); await bate(page, as('19:55', HOJE, 35)); assert.strictEqual((await ver(page)).sk, THOR + '__oto_1_20-00');
  await cena(page, as('19:54', HOJE, 30), casa); await bate(page); await trancar(page); await tocar(page, 'despMedB1'); await bate(page, as('19:55', HOJE, 5)); await bate(page, as('19:55', HOJE, 35)); await bate(page, as('19:56', HOJE, 5)); assert.strictEqual((await ver(page)).sk, THOR + '__oto_1_20-00', 'vencido o minuto, cede');
  await senha(page, '2222'); assert.deepStrictEqual(await gravadas(page), [], 'a senha não registra a dose do outro');
  // outra pessoa deu
  await cenaTrancada(page); await tocar(page, 'despMedB1'); await outroDeu(page, BIA, 'apo_1_08-00', R('apo_1', '08:00', '08:02', { quem: 'Eva Teste' })); await bate(page, as('08:02', HOJE, 30)); await senha(page, '2222');
  assert.deepStrictEqual([await gravadas(page), (await doses(page, BIA))['apo_1_08-00'].quem, (await ver(page)).instr], [[], 'Eva Teste', 'Já dado por Eva Teste às 08:02. Não dê de novo.']);
  // o toque guardado de outra dose nunca registra a que está na tela
  await cenaTrancada(page); await tocar(page, 'despMedB1'); await page.evaluate(() => { __medToque.sk = 'thor teste__carlos teste__oto_1_08-00'; }); await senha(page, '2222'); assert.deepStrictEqual(await gravadas(page), []);
  // o remédio foi parado
  await cenaTrancada(page); await tocar(page, 'despMedB1'); await page.evaluate((k) => { __banco.ref('auaulandia/medicacao-agenda/' + k + '/itens/apo_1').update({ continuo: false, dataFim: '2026-12-29', paradoEm: '2026-12-30' }); carregarAgendaMedTodos(); }, BIA); await assentar(page); await assentar(page); await bate(page, as('08:02', HOJE, 30)); await senha(page, '2222');
  assert.deepStrictEqual(await gravadas(page), []); assert.ok(/^Este alarme fechou: .*O remédio foi parado/.test((await ver(page)).instr));
});

prova('C6', 'AC13: destrancado, a gravação recusada, lançada em erro ou sem resposta religa o som e diz; quando a atrasada chega, vira «Já dado»; a pendente não aparece como dada por outra pessoa', async () => {
  const page = await pagina('p');
  for (const modo of ['recusa', 'erro']) {
    await cena(page, as('08:02'), { agenda: { [BIA]: APO(['08:00']) } }); await bate(page);
    await page.evaluate((m) => { if (m === 'recusa') __banco.falharEscrita(['auaulandia/medicacao-log']); else DB = Object.assign({}, __banco, { ref: (p) => { if (/medicacao-log/.test(p)) { const r = __banco.ref(p); r.transaction = () => Promise.reject(new Error('sem banco (teste)')); return r; } return __banco.ref(p); } }); }, modo);
    await tocar(page, 'despMedB1'); const v = await ver(page); await page.evaluate(() => { DB = __banco; __banco.falharEscrita([]); });
    assert.deepStrictEqual([v.aberto, v.som, v.instr, v.extra, v.dei], [true, true, T16('08:02'), T9, true], modo); assert.deepStrictEqual(await page.evaluate(() => __cartazes.filter((c) => /JÁ FOI/.test(c))), [], modo);
    await passa(page, 1500); await tocar(page, 'despMedB1'); assert.deepStrictEqual(await gravadas(page), [HOJE + '/' + BIA + '/apo_1_08-00 Ana Plantão Teste'], modo + ': o segundo toque registra');
  }
  await cena(page, as('08:02'), { agenda: { [BIA]: APO(['08:00']) } }); await bate(page); await page.evaluate(() => { window.__lat = 45000; }); await tocar(page, 'despMedB1');
  await passa(page, 21000); let v = await ver(page); assert.deepStrictEqual([v.som, v.extra, v.instr], [true, T9, T16('08:02')], 'sem resposta em 20 s'); await page.evaluate(() => { window.__lat = 0; });
  await bate(page); v = await ver(page); assert.deepStrictEqual([v.som, v.instr], [true, T16('08:02')], 'a pendente não é «Já dado»');
  await passa(page, 26000); await bate(page); v = await ver(page); assert.deepStrictEqual([v.som, v.instr], [false, 'Já dado por Ana Plantão Teste às 08:02. Não dê de novo.']); assert.strictEqual((await gravadas(page)).length, 1);
});

prova('C7', 'AC13: sem internet, como o Firebase faz (a gravação aparece no aparelho e fica na fila; o segundo toque encontra a primeira): o alarme não se cala, não diz que outra pessoa deu, e confirma quando a internet volta', async () => {
  const page = await pagina('p'); await cena(page, as('08:02'), { agenda: { [BIA]: APO(['08:00']) } }); await bate(page);
  await page.evaluate(() => {
    window.__fila = [];
    DB = Object.assign({}, __banco, { ref: (p) => {
      const r = __banco.ref(p); if (!/medicacao-log\/.*\/.*\//.test(p)) return r;
      r.transaction = (f) => { const v = f(__banco.ler(p)); if (v === undefined) return Promise.resolve({ committed: false, snapshot: { val: () => __banco.ler(p) } }); __banco.ref(p).set(v); return new Promise((ok) => __fila.push(() => ok({ committed: true, snapshot: { val: () => v } }))); };
      return r;
    } });
  });
  const toque = async () => { await page.locator('#despMedB1').tap({ force: true, timeout: 4000 }); await page.evaluate(async () => { for (let i = 0; i < 30; i += 1) await Promise.resolve(); }); };
  await toque(); await page.clock.runFor(21000); let v = await ver(page); assert.deepStrictEqual([v.aberto, v.som, v.extra, v.instr], [true, true, T9, T16('08:02')], 'sem resposta em 20 s');
  await toque(); v = await ver(page); assert.deepStrictEqual([v.aberto, v.som, v.extra], [true, true, T9], 'o segundo toque'); assert.deepStrictEqual(await page.evaluate(() => __cartazes.filter((c) => /JÁ FOI/.test(c))), []);
  await page.evaluate(() => { checarDespertadorMed(); }); v = await ver(page); assert.deepStrictEqual([v.som, v.instr], [true, T16('08:02')], 'a pendente não é «Já dado»');
  await page.evaluate(() => { __fila.forEach((f) => f()); DB = __banco; }); await assentar(page); v = await ver(page);
  assert.deepStrictEqual([v.som, v.instr, await page.evaluate(() => __fila.length)], [false, 'Já dado por Ana Plantão Teste às 08:02. Não dê de novo.', 1]);
});

// ================================================================== D — de quem é e o tamanho (item 4)
const FOTO1 = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="red"/></svg>';
const FOTO2 = FOTO1.replace('red', 'blue');
const CASA_X = { pets: [P('Mel Teste', 'Ana Teste', 'Spitz Alemão', { foto: FOTO1 }), P('Mel Teste', 'Bruno Teste', 'Shih Tzu', { foto: FOTO2 }), P('Nino Teste', 'Caio Teste', 'SRD')] };
const quem = (page) => page.evaluate(() => { const f = document.getElementById('despMedFoto'), i = f && f.querySelector('img'); return { quem: (document.getElementById('despMedQuem') || {}).textContent, foto: i ? i.getAttribute('src') : '', ini: f ? f.textContent.trim() : '', nome: document.querySelector('#despMed strong').textContent }; });

prova('D1', 'AC14: foto, nome, raça e tutor certos com dois xarás; sem ficha que os separe, a inicial e nunca a foto do outro; sem foto, a inicial; no Day Care também', async () => {
  const page = await pagina('x', CASA_X), M1 = K('Mel Teste', 'Ana Teste'), M2 = K('Mel Teste', 'Bruno Teste'), NI = K('Nino Teste', 'Caio Teste');
  for (const [k, tutor, raca, foto] of [[M1, 'Ana Teste', 'Spitz Alemão', FOTO1], [M2, 'Bruno Teste', 'Shih Tzu', FOTO2], [NI, 'Caio Teste', 'SRD', '']]) {
    await cena(page, as('08:02'), { agenda: { [k]: APO(['08:00']) } }); await bate(page); assert.strictEqual((await ver(page)).som, true); await passa(page, 100); const q = await quem(page);
    assert.deepStrictEqual([q.quem, q.foto, foto ? '' : q.ini], [raca + ' · Tutor: ' + tutor, foto, foto ? '' : 'N'], k);
  }
  // sem ligação que os separe
  const it = { key: 'mel teste__', itemId: 'apo_1', nome: 'Apoquel Teste', q: '1', u: 'comprimido', horario: '08:00', hospNome: 'Mel Teste' };
  await cena(page, as('08:02'), { agenda: {} }); await page.evaluate((x) => mostrarDespertadorMed(x, 'apo_1_08-00', '2026-12-30'), it); await passa(page, 100);
  let q = await quem(page); assert.deepStrictEqual([q.foto, q.ini, q.nome], ['', 'M', 'Mel Teste']); assert.ok(!/Ana|Bruno/.test(q.quem || ''), q.quem);
  // o xará que não está no cadastro (a chave diz outro tutor): a inicial, e nunca a foto nem o tutor do que está; o mesmo tutor, só com o primeiro nome: é ele
  await page.evaluate(([x, f]) => { FOTOS['nino teste__caio teste'] = f; mostrarDespertadorMed(Object.assign({}, x, { key: 'nino teste__outra dona teste', hospNome: 'Nino Teste' }), 'apo_1_08-00', '2026-12-30'); }, [it, FOTO1]); await passa(page, 100);
  q = await quem(page); assert.deepStrictEqual([q.foto, q.ini, /Caio|SRD/.test(q.quem || '')], ['', 'N', false]);
  await page.evaluate((x) => mostrarDespertadorMed(Object.assign({}, x, { key: 'nino teste__caio', hospNome: 'Nino Teste' }), 'apo_1_08-00', '2026-12-30'), it); await passa(page, 100);
  q = await quem(page); assert.deepStrictEqual([q.foto, q.quem], [FOTO1, 'SRD · Tutor: Caio Teste']); await page.evaluate(() => { delete FOTOS['nino teste__caio teste']; });
  // o Day Care: a chave de lá
  await page.evaluate((x) => mostrarDespertadorMed(Object.assign({}, x, { key: 'dc__' + dcKey('Mel Teste', 'Bruno Teste') }), 'apo_1_08-00', '2026-12-30'), it); await passa(page, 100);
  q = await quem(page); assert.deepStrictEqual([q.quem, q.foto], ['Shih Tzu · Tutor: Bruno Teste', FOTO2]);
  // a foto que falha: fica a inicial, e o som já estava tocando
  await page.evaluate((x) => { FOTOS[x.key] = 'https://exemplo.invalid/x.jpg'; mostrarDespertadorMed(x, 'apo_1_08-00', '2026-12-30'); }, Object.assign({}, it, { key: M1 })); assert.strictEqual((await ver(page)).som, true); await esperar(150); await passa(page, 200);
  q = await quem(page); assert.deepStrictEqual([q.foto, q.ini], ['', 'M']); await page.evaluate(([k, f]) => { FOTOS[k] = f; }, [M1, FOTO1]);
});

const LONGO = 'Maximiliano Bartolomeu Teste';
for (const [id, w, h] of [['D2', 360, 640], ['D3', 375, 667], ['D4', 320, 568]]) {   // D4: o menor celular (volta 2)
  prova(id, `AC17: a ${w} px, com o maior dos textos, os botões visíveis, com 44 px ou mais e 16 px, sem sair do lugar quando o texto troca; trancado, o campo e o «Entrar» livres, também com o teclado aberto`, async () => {
    const S = { pets: [P(LONGO, 'Fernanda Cavalcanti de Albuquerque Teste', 'Spitz Alemão'), P('Thor Teste', 'Carlos Teste', 'SRD')] }, page = await pagina('t' + w, S, { width: w, height: h }), KL = K(LONGO, 'Fernanda Cavalcanti de Albuquerque Teste');
    const obs = 'Dar junto com a comida, escondido no patê, e conferir se engoliu; se cuspir, avisar a Gestão antes de repetir e anotar no diário';
    const grande = { apo_1: med('Prednisolona Manipulada Sabor Bacon Teste', ['06:00', '14:00', '20:00'], { obs, local: 'orelha esquerda e a dobra do pescoço, do lado de dentro' }) };
    const caixa = () => page.evaluate(() => { const r = (i) => { const b = document.getElementById(i).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); }; const cs = (i) => parseFloat(getComputedStyle(document.getElementById(i)).fontSize); const tx = document.querySelector('#despMed .desp-tx');
      const topo = (i) => { const b = document.getElementById(i).getBoundingClientRect(), e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!(e && e.closest('#' + i)); };
      return { b1: r('despMedB1'), b2: r('despMedB2'), f: [cs('despMedB1'), cs('despMedB2')], instr: cs('despMedInstr'), livre: [topo('despMedB1'), topo('despMedB2')], larg: document.getElementById('despMed').scrollWidth, rola: getComputedStyle(tx).overflowY, alt: Math.round(document.getElementById('despMed').getBoundingClientRect().bottom) }; });
    await cena(page, as('19:40'), { agenda: { [K('Thor Teste', 'Carlos Teste')]: { oto_1: med('Otomax Teste', ['15:00']) }, [KL]: grande } }); await bate(page); await bate(page, as('19:40', HOJE, 30));
    // o da tela é o das 14:00; o do Thor (15:00) espera. O maior: o T3 atrasado, com a linha da troca
    await page.evaluate(() => { const it = MED_AGENDA_TODOS.find((x) => x.itemId === 'oto_1'); mostrarDespertadorMed(it, 'oto_1_15-00', '2026-12-30'); }); await page.clock.setSystemTime(as('20:31'));
    await page.evaluate(() => { const it = MED_AGENDA_TODOS.find((x) => x.horario === '20:00'); mostrarDespertadorMed(it, magDoseId(it.itemId, it.horario), '2026-12-30'); }); await bate(page); await passa(page, 1600);
    const v = await ver(page); assert.ok(/^Remédio atrasado\. Veja se alguém já deu a das 20:00\..*As das 06:00 e 14:00/.test(v.instr), v.instr); assert.ok(/^Mudou o alarme\. O de Thor Teste/.test(v.troca), v.troca);
    const c = await caixa(); [c.b1, c.b2].forEach((b) => { assert.ok(b[3] - b[1] >= 44 && b[3] <= h && b[1] >= 0 && b[0] >= 0 && b[2] <= w, JSON.stringify(c)); }); assert.deepStrictEqual([c.f.every((x) => x >= 16), c.instr >= 16, c.livre, c.larg <= w, c.rola], [true, true, [true, true], true, 'auto'], JSON.stringify(c));
    // o texto troca (o T9, o já dado): o botão fica onde está
    await page.evaluate(() => { __banco.falharEscrita(['auaulandia/medicacao-log']); }); await tocar(page, 'despMedB1'); assert.strictEqual((await ver(page)).extra, T9); await ESPERA_TODO(page, ['despMedExtra'], 'o T9 no maior dos textos'); let c2 = await caixa(); assert.deepStrictEqual([c2.b1, c2.b2], [c.b1, c.b2]); await page.evaluate(() => __banco.falharEscrita([]));
    // (a do Thor é dada antes: com ela esperando, o alarme dela entraria no lugar do «Já dado»)
    await outroDeu(page, K('Thor Teste', 'Carlos Teste'), 'oto_1_15-00', R('oto_1', '15:00', '20:31'));
    await outroDeu(page, KL, 'apo_1_20-00', R('apo_1', '20:00', '20:31')); await bate(page, as('20:31', HOJE, 30)); const vd = await ver(page); assert.ok(/^Já dado/.test(vd.instr), JSON.stringify(vd)); c2 = await caixa(); assert.deepStrictEqual([c2.b1, c2.b2], [c.b1, c.b2]);
    // trancado: o campo e o «Entrar» livres, com e sem o teclado
    await cena(page, as('20:31'), { agenda: { [KL]: grande } }); await bate(page); await trancar(page); await tocar(page, 'despMedB1');
    for (const alt of [h, 360]) {
      await page.setViewportSize({ width: w, height: alt }); await page.evaluate(() => window.dispatchEvent(new Event('resize'))); await passa(page, 400);
      const t = await page.evaluate(() => { const liv = (e) => { const r = e.getBoundingClientRect(), x = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return [Math.round(r.top) >= 0 && Math.round(r.bottom) <= innerHeight, x === e, [Math.round(r.top), Math.round(r.bottom)]]; }; return [liv(document.getElementById('lockPwd')), liv(document.querySelector('.lock-btn')), liv(document.getElementById('despMedB1')), document.getElementById('lockErr').textContent, parseFloat(getComputedStyle(document.getElementById('lockErr')).fontSize) >= 16]; });
      assert.ok(t.slice(0, 3).every((x) => x[0] && x[1]), alt + ' ' + JSON.stringify(t)); assert.ok(/^Digite sua senha para registrar: Prednisolona/.test(t[3]) && t[4], JSON.stringify(t));
    }
    // a senha errada com o toque guardado (o maior texto da caixa), logo depois de tocar em «Entrar», com e sem o teclado
    for (const alt of [360, h]) {
      await page.evaluate(() => { __medToque = null; __medTrocaEm = 0; document.getElementById('lockErr').textContent = ''; }); await page.setViewportSize({ width: w, height: alt }); await page.evaluate(() => window.dispatchEvent(new Event('resize'))); await passa(page, 200); await tocar(page, 'despMedB1'); assert.ok(await senhaLivre(page), alt + ': o T12, sem esperar a batida');
      await senha(page, '0000'); assert.ok(/^Senha incorreta\. Tente de novo\. Digite sua senha para registrar: Prednisolona/.test(await page.evaluate(() => document.getElementById('lockErr').textContent))); assert.ok(await senhaLivre(page), alt + ': a senha errada'); await ESPERA_TODO(page, ['despMedB1', 'despMedB2', 'lockErr'], alt + ', a senha errada');
    }
    // vencido o minuto: o T9 à vista, e o T11 junto, também com o teclado aberto (a D2 e a D3 mediam só o texto do HTML: QA132-02)
    await passa(page, 61500); for (const alt of [360, h]) { await page.setViewportSize({ width: w, height: alt }); await page.evaluate(() => window.dispatchEvent(new Event('resize'))); await passa(page, 400); assert.strictEqual((await ver(page)).extra, T9); await ESPERA_TODO(page, ['despMedExtra', 'despMedB1', 'despMedB2'], 'trancado, ' + alt + ' de altura'); assert.ok(await senhaLivre(page), alt + ': a senha livre'); }
    await page.evaluate(() => { __medConectado = false; }); await bate(page); assert.strictEqual((await ver(page)).extra, T9 + ' ' + T11); await ESPERA_TODO(page, ['despMedExtra', 'despMedB1', 'despMedB2'], 'trancado, os dois avisos'); assert.ok(await senhaLivre(page)); await page.evaluate(() => { __medConectado = true; });
    await page.setViewportSize({ width: w, height: h });
  });
}

// ================================================================== E — outro aparelho, a virada, o recarregar
prova('E1', 'AC1, AC2, AC8, AC18 com dois aparelhos de verdade (duas páginas, o registro de um chega ao outro): já dado, os dois juntos, o T5 e o T14 no outro', async () => {
  const a = await pagina('p'), b = await pagina('p2'); const c = { agenda: { [BIA]: APO(['08:00', '20:00']) } };
  const levar = async () => { const d = await doses(a, BIA); await b.evaluate(([k, x]) => { __banco.ref('auaulandia/medicacao-log/2026-12-30/' + k).set(x); }, [BIA, d]); await assentar(b); };
  for (const p of [a, b]) { await cena(p, as('19:00'), Object.assign({ nome: p === b ? 'Eva Plantão Teste' : 'Ana Plantão Teste' }, c)); await bate(p); assert.strictEqual((await ver(p)).instr, T2); }
  await tocar(a, 'despMedB1'); await levar(); await bate(b, as('19:00', HOJE, 30)); let v = await ver(b); assert.deepStrictEqual([v.instr, v.som, v.dei], ['Já dado por Ana Plantão Teste às 19:00. Não dê de novo.', false, false]);
  for (const p of [a, b]) { await bate(p, as('19:55', HOJE, 5)); await bate(p, as('19:55', HOJE, 35)); v = await ver(p); assert.deepStrictEqual([v.sk, v.instr, v.b2], [BIA + '__apo_1_20-00', T5, NAO_VOU], 'o T5 nos dois'); }
  // recarregado: a memória do aparelho some, o registro diz
  await b.evaluate(() => { fecharDespertadorMed(); __medTardia = {}; }); await bate(b, as('19:56')); assert.strictEqual((await ver(b)).instr, T5);
  // pela ficha: o alarme aberto do outro vira «Já dado»
  for (const p of [a, b]) { await cena(p, as('08:02'), c); await bate(p); }
  await a.evaluate((k) => registrarDoseAgendadaGlobal({ key: k, itemId: 'apo_1', nome: 'Apoquel Teste', q: '1', u: 'comprimido', horario: '08:00', hospNome: 'Bia Teste' }, 'apo_1_08-00'), BIA); await assentar(a); await levar(); await bate(b, as('08:02', HOJE, 30));
  assert.deepStrictEqual([(await ver(a)).aberto, (await ver(b)).instr], [false, 'Já dado por Ana Plantão Teste às 08:02. Não dê de novo.']);
});

prova('E2', 'AC8: na virada, o aparelho recarregado lê o registro de ontem uma vez só (nunca a cada batida) e a das 16:30 dada pelo alarme às 23:50 faz o T5 na da 00:30; a registrada pela ficha, não', async () => {
  const page = await pagina('p');
  for (const pelo of [true, false]) {
    await cena(page, as('00:10'), { lerOntem: true, agenda: { [BIA]: APO(['00:30', '08:30', '16:30']) }, log: { [ONTEM]: { [BIA]: { 'apo_1_16-30': R('apo_1', '16:30', '23:50', pelo ? { pelo_alarme: true } : {}, ONTEM) } } } });
    await page.evaluate(() => { __banco.log.leituras.length = 0; }); await passa(page, 16000); for (const s of [20, 50]) await bate(page, as('00:24', HOJE, s)); await passa(page, 65000); await bate(page, as('00:26'));
    const n = await page.evaluate(() => __banco.log.leituras.filter((l) => l.op === 'once' && l.path === 'auaulandia/medicacao-log/2026-12-29').length); assert.strictEqual(n, 1, 'uma leitura');
    const v = await ver(page); assert.strictEqual(v.sk, BIA + '__apo_1_00-30');
    assert.strictEqual(v.instr, pelo ? 'A dose das 16:30 de ontem deste remédio foi dada às 23:50, muito perto desta. Fale com a Gestão (Márcia) antes de dar.' : T1);
  }
});

prova('E3', 'AC7, AC9: recarregado no meio, o atrasado que cedeu a vez volta depois; «Entendi — não vou dar» não grava nada, e a dose segue atrasada no painel da Gestão', async () => {
  const page = await pagina('p'), c = { agenda: { [BIA]: APO(['16:00']), [THOR]: { oto_1: med('Otomax Teste', ['20:00']) } } };
  await cena(page, as('19:40'), c); await bate(page); await bate(page, as('19:55', HOJE, 2)); assert.strictEqual((await ver(page)).sk, THOR + '__oto_1_20-00');
  await cena(page, as('19:56'), c); await bate(page); assert.strictEqual((await ver(page)).sk, THOR + '__oto_1_20-00'); await tocar(page, 'despMedB1'); await bate(page, as('19:56', HOJE, 30)); assert.strictEqual((await ver(page)).sk, BIA + '__apo_1_16-00');
  await cena(page, as('20:10'), { agenda: { [BIA]: APO(['08:00', '20:00']) }, log: logDe(BIA, { 'apo_1_20-00': R('apo_1', '20:00', '20:05') }) }); await bate(page); assert.strictEqual((await ver(page)).instr, T4); await tocar(page, 'despMedB2');
  assert.deepStrictEqual([await gravadas(page), Object.keys(await doses(page, BIA))], [[], ['apo_1_20-00']]); assert.ok((await page.evaluate(() => __aud)).some((t) => /med-alarme-nao-vou-dar/.test(t)));
  assert.deepStrictEqual(await page.evaluate(() => dosesMedDoDia().then((l) => l.map((x) => x.horario + ' ' + x.status))), ['08:00 atrasada', '20:00 cumprida']);
});

prova('E4', 'AC16: o Day Care entra na fila como antes, e o texto novo, o já dado e a dose só com a presença valem para ele', async () => {
  const page = await pagina('p'); const kd = await page.evaluate(() => dcKey('Thor Teste', 'Carlos Teste'));
  await cena(page, as('11:01'), { dc: { [kd]: { nome: 'Thor Teste', itens: { dia_1: { nome: 'Otomax Teste', dose: '1 gota', horarios: ['08:00'] } } } } }); await bate(page); const v = await ver(page);
  const n = await page.evaluate(() => MED_AGENDA_TODOS.filter((x) => /^dc__/.test(x.key)).length);
  if (n) { assert.deepStrictEqual([v.instr, v.atraso, v.dei, v.b2], [T2, '— há 3 h 1 min', true, ADIAR]); assert.strictEqual(v.quem, 'SRD · Tutor: Carlos Teste');
    await outroDeu(page, v.sk.slice(0, v.sk.lastIndexOf('__')), v.sk.slice(v.sk.lastIndexOf('__') + 2), R('dia_1', '08:00', '11:01')); await bate(page, as('11:01', HOJE, 30)); assert.ok(/^Já dado por Rui/.test((await ver(page)).instr)); }
  else assert.fail('o Day Care não entrou na fila da cena');
});

// ================================================================== F — volta 2 (achados QA132-01, 03, 05, 07 e 08)
const desfazer = async (page, k, d, dia) => { const r = (await doses(page, k, dia))[d]; await outroDeu(page, k, d, Object.assign({}, r, { anulada: { por: 'Márcia Teste' } }), dia); };
const T5_ONTEM = (h, dada) => `A dose das ${h} de ontem deste remédio foi dada às ${dada}, muito perto desta. Fale com a Gestão (Márcia) antes de dar.`;

prova('F1', 'QA132-01: o «Entendi — não vou dar» do T5 vale enquanto existe o registro que o causou — desfeita a das 08:00, a das 20:00 volta a tocar (T3), também com uma citada; registrada de novo, o aviso é o do registro novo; com o registro valendo, segue calado', async () => {
  const page = await pagina('p'), dada = R('apo_1', '08:00', '19:00', { pelo_alarme: true });
  await cena(page, as('19:55', HOJE, 10), { agenda: { [BIA]: APO(['08:00', '20:00']) }, log: logDe(BIA, { 'apo_1_08-00': dada }) });
  await bate(page); assert.strictEqual((await ver(page)).instr, T5); await tocar(page, 'despMedB2');
  for (const h of ['19:56', '19:57']) { await bate(page, as(h)); assert.strictEqual((await ver(page)).aberto, false, 'o registro vale: a resposta também'); }
  await desfazer(page, BIA, 'apo_1_08-00'); await bate(page, as('19:58')); let v = await ver(page);
  assert.deepStrictEqual([v.aberto, v.sk, v.instr, v.som, v.b2], [true, BIA + '__apo_1_20-00', T3, true, ADIAR], 'nenhuma dose dada hoje: o alarme volta');
  // respondido outra vez a um registro novo (outra hora): vale para ele, e só para ele
  await outroDeu(page, BIA, 'apo_1_08-00', R('apo_1', '08:00', '19:58', { pelo_alarme: true })); await bate(page, as('19:58', HOJE, 30)); v = await ver(page); assert.ok(/foi dada às 19:58, muito perto/.test(v.instr), v.instr); await passa(page, 1500); await tocar(page, 'despMedB2'); await bate(page, as('19:59')); assert.strictEqual((await ver(page)).aberto, false);
  await outroDeu(page, BIA, 'apo_1_08-00', R('apo_1', '08:00', '19:50')); await bate(page, as('19:59', HOJE, 30)); v = await ver(page); assert.deepStrictEqual([v.instr, v.b2, v.som], [T14, ADIAR, true], 'agora é a da ficha: o alarme volta a perguntar');
  // com outra sem registro: as duas voltam, numa ordem só
  await cena(page, as('19:55', HOJE, 10), { agenda: { [BIA]: APO(['08:00', '14:00', '20:00']) }, log: logDe(BIA, { 'apo_1_08-00': dada }) }); await bate(page); await tocar(page, 'despMedB2');
  await desfazer(page, BIA, 'apo_1_08-00'); await bate(page, as('19:58')); assert.strictEqual((await ver(page)).instr, T3_TRES);
  await page.evaluate((k) => { __banco.ref('auaulandia/medicacao-agenda/' + k + '/itens/apo_1').update({ horarios: ['08:00', '14:00'] }); carregarAgendaMedTodos(); }, BIA); await assentar(page); await assentar(page); await bate(page, as('19:59')); await bate(page, as('19:59', HOJE, 40)); await bate(page, as('20:00', HOJE, 10));
  v = await ver(page); assert.deepStrictEqual([v.sk, v.som], [BIA + '__apo_1_14-00', true], 'a citada também tinha voltado');
});

prova('F2', 'QA132-01: a anterior citada (T3) e a do T4 voltam se a dose que as calou é desfeita; a resposta à de ontem (T7) não depende de registro e fica; o toque no «Entendi» com o aviso já vencido não cala', async () => {
  const page = await pagina('p'), agenda = async (hs) => { await page.evaluate(([k, h]) => { __banco.ref('auaulandia/medicacao-agenda/' + k + '/itens/apo_1').update({ horarios: h }); carregarAgendaMedTodos(); }, [BIA, hs]); await assentar(page); await assentar(page); };
  // o T3: deu a das 20:00, que foi desfeita e saiu da agenda
  await cena(page, as('19:55', HOJE, 10), { agenda: { [BIA]: APO(['08:00', '20:00']) } }); await bate(page); await tocar(page, 'despMedB1'); await bate(page, as('19:57')); assert.strictEqual((await ver(page)).aberto, false);
  await desfazer(page, BIA, 'apo_1_20-00'); await agenda(['08:00']); await bate(page, as('19:58')); let v = await ver(page); assert.deepStrictEqual([v.sk, v.instr, v.som], [BIA + '__apo_1_08-00', T2, true], 'ninguém deu nada hoje');
  // o T4 respondido
  await cena(page, as('20:10'), { agenda: { [BIA]: APO(['08:00', '20:00']) }, log: logDe(BIA, { 'apo_1_20-00': R('apo_1', '20:00', '20:05') }) }); await bate(page); assert.strictEqual((await ver(page)).instr, T4); await tocar(page, 'despMedB2'); await bate(page, as('20:11')); assert.strictEqual((await ver(page)).aberto, false);
  await desfazer(page, BIA, 'apo_1_20-00'); await agenda(['08:00']); await bate(page, as('20:12')); v = await ver(page); assert.deepStrictEqual([v.sk, v.instr], [BIA + '__apo_1_08-00', T2]);
  // a de ontem, passada do limite: respondida, não volta
  await cena(page, as('23:00', ONTEM), { agenda: { [BIA]: APO(['20:00']) } }); await bate(page); await page.clock.setSystemTime(as('00:01')); await page.evaluate(() => { __medBatida = Date.now(); }); await bate(page); assert.strictEqual((await ver(page)).instr, T7); await passa(page, 1500); await page.evaluate(() => despMedSegundoBotao()); await assentar(page);
  for (const h of ['00:02', '00:03']) { await bate(page, as(h)); assert.strictEqual((await ver(page)).aberto, false, h); }
  // desfeita entre a última batida e o toque: o texto já não diz «não dê», e o toque não vale como resposta
  await cena(page, as('19:55', HOJE, 10), { agenda: { [BIA]: APO(['08:00', '20:00']) }, log: logDe(BIA, { 'apo_1_08-00': R('apo_1', '08:00', '19:00', { pelo_alarme: true }) }) }); await bate(page); await page.evaluate(() => { __medTardia = {}; MED_LOG_BATIDA.log = {}; }); await tocar(page, 'despMedB2');
  v = await ver(page); assert.deepStrictEqual([v.aberto, v.instr, v.b2, v.som, await page.evaluate(() => Object.keys(__medNaoDar).length)], [true, T3, ADIAR, true, 0]);
});

prova('F3', 'QA132-01 de madrugada: a das 00:30 dada às 03:50, a das 04:30 respondida, a das 00:30 desfeita; e a causa no registro de ONTEM (a das 16:30 dada às 23:50) desfeita depois do «Entendi»: o alarme volta', async () => {
  const page = await pagina('p'); await cena(page, as('03:50'), { agenda: { [BIA]: APO(['00:30', '04:30']) } }); await bate(page); await tocar(page, 'despMedB1'); await bate(page, as('04:26')); assert.ok(/^A dose das 00:30 deste remédio foi dada às 03:50/.test((await ver(page)).instr)); await tocar(page, 'despMedB2');
  await desfazer(page, BIA, 'apo_1_00-30'); await bate(page, as('04:28')); let v = await ver(page); assert.deepStrictEqual([v.sk, v.som, /^Dê só uma dose: a das 04:30\./.test(v.instr)], [BIA + '__apo_1_04-30', true, true]);
  await cena(page, as('00:25', HOJE, 5), { agenda: { [BIA]: APO(['00:30', '08:30', '16:30']) }, log: { [ONTEM]: { [BIA]: { 'apo_1_16-30': R('apo_1', '16:30', '23:50', { pelo_alarme: true }, ONTEM) } } } }); await bate(page);
  v = await ver(page); assert.strictEqual(v.instr, T5_ONTEM('16:30', '23:50')); await tocar(page, 'despMedB2'); await bate(page, as('00:26')); assert.strictEqual((await ver(page)).aberto, false);
  // o ouvinte caiu (o acesso caiu): a resposta que depende do registro de ontem volta a ouvir
  await page.evaluate(() => medOntemFichaDesligar()); await passa(page, 16000); assert.strictEqual(await page.evaluate((d) => __banco.ouvintesEm('auaulandia/medicacao-log/' + d), ONTEM), 1);
  await desfazer(page, BIA, 'apo_1_16-30', ONTEM); await passa(page, 1000); await bate(page, as('01:05')); v = await ver(page); assert.deepStrictEqual([v.sk, v.instr, v.som], [BIA + '__apo_1_00-30', T2, true]);
});

prova('F4', 'QA132-03 e QA132-05 (MQ4): a dose de ONTEM dada pelo alarme de outro aparelho, depois que este já leu o registro de ontem, avisa na de hoje — de madrugada, de manhã e a qualquer hora, também com o alarme já aberto; desfeita, a ordem de dar volta; o ouvinte é um por ficha e o do dia anterior é desligado', async () => {
  const page = await pagina('p'), dc = 'apo_1_';
  for (const [hs, dada, bat] of [[['08:00', '20:00'], '06:40', '07:55'], [['08:30', '22:30'], '06:30', '08:25'], [['08:00', '20:00'], '05:30', '07:55'], [['00:30', '08:30', '16:30'], '00:15', '00:25'], [['14:00', '20:00'], '12:10', '13:55']]) {
    const ult = hs[hs.length - 1], prox = hs[0]; await cena(page, as('00:10'), { lerOntem: true, agenda: { [BIA]: APO(hs) } }); await passa(page, 16000); assert.strictEqual(await page.evaluate(() => __medOntemLido), HOJE);
    await outroDeu(page, BIA, dc + ult.replace(':', '-'), R('apo_1', ult, dada, { pelo_alarme: true }), ONTEM); await page.clock.setSystemTime(as(bat)); await passa(page, 1000); await bate(page); await bate(page, as(bat, HOJE, 30));
    const v = await ver(page); assert.deepStrictEqual([v.sk, v.instr, v.b2], [BIA + '__' + dc + prox.replace(':', '-'), T5_ONTEM(ult, dada), NAO_VOU], ult + ' dada às ' + dada);
  }
  // o alarme de hoje já aberto quando a de ontem é dada no outro aparelho
  await cena(page, as('07:55', HOJE, 5), { agenda: { [BIA]: APO(['08:00', '20:00']) } }); await bate(page); assert.strictEqual((await ver(page)).instr, T1);
  await outroDeu(page, BIA, 'apo_1_20-00', R('apo_1', '20:00', '07:56', { pelo_alarme: true }), ONTEM); await bate(page, as('07:56', HOJE, 30)); let v = await ver(page); assert.deepStrictEqual([v.instr, v.b2], [T5_ONTEM('20:00', '07:56'), NAO_VOU]);
  await desfazer(page, BIA, 'apo_1_20-00', ONTEM); await bate(page, as('07:57')); v = await ver(page); assert.deepStrictEqual([v.instr, v.b2, v.som], [T1, ADIAR, true]);
  // a de ontem dada NESTE aparelho e desfeita antes de outra leitura: a marca sai, e o alarme não cita uma dose que ninguém deu
  await page.evaluate(() => { const it = MED_AGENDA_TODOS.find((x) => x.horario === '20:00'); fecharDespertadorMed(); mostrarDespertadorMed(it, 'apo_1_20-00', '2026-12-29'); }); await tocar(page, 'despMedB1'); await bate(page, as('07:57', HOJE, 20)); assert.ok(/ de ontem deste remédio foi dada às 07:57/.test((await ver(page)).instr));
  await desfazer(page, BIA, 'apo_1_20-00', ONTEM); await bate(page, as('07:57', HOJE, 40)); assert.strictEqual((await ver(page)).instr, T1);
  // pela ficha, a de ontem não avisa (fora do escopo, como antes)
  await outroDeu(page, BIA, 'apo_1_20-00', R('apo_1', '20:00', '07:57'), ONTEM); await bate(page, as('07:58')); assert.strictEqual((await ver(page)).instr, T1);
  const ouve = (d) => page.evaluate((x) => __banco.ouvintesEm('auaulandia/medicacao-log/' + x), d);
  await passa(page, 1500); await tocar(page, 'despMedB2'); await bate(page, as('08:04')); assert.strictEqual(await ouve(ONTEM), 1, 'um por ficha, também com o alarme reaberto');
  await page.clock.setSystemTime(new Date('2026-12-31T07:55:05').getTime()); await page.evaluate(() => { fecharDespertadorMed(); selectedDate = new Date(); DIA_TELA_AUTO = zHojeISO(); APP_DIA_ABERTO = zHojeISO(); carregarAgendaMedTodos(); }); await assentar(page); await assentar(page); await bate(page);
  assert.strictEqual((await ver(page)).aberto, true); assert.strictEqual(await ouve(ONTEM), 0, 'o do dia anterior foi desligado');
});

prova('F5', 'QA132-05 (MQ3): com o «Já dado» na tela, a leitura que falha ou não responde não religa a ordem de dar nem o som; a que volta dizendo que foi desfeita, religa', async () => {
  const page = await pagina('p'), dado = 'Já dado por Rui Plantão Teste às 00:11. Não dê de novo.';
  await cena(page, as('00:10'), { agenda: { [BIA]: APO(['23:50']) } }); await page.evaluate(() => mostrarDespertadorMed(MED_AGENDA_TODOS[0], 'apo_1_23-50', '2026-12-29')); await bate(page, as('00:10', HOJE, 30)); await outroDeu(page, BIA, 'apo_1_23-50', R('apo_1', '23:50', '00:11'), ONTEM); await bate(page, as('00:11')); assert.strictEqual((await ver(page)).instr, dado);
  await page.evaluate(() => __banco.falhar(['auaulandia/medicacao-log'])); let v; for (const s of [30, 59]) { await bate(page, as('00:11', HOJE, s)); v = await ver(page); assert.deepStrictEqual([v.instr, v.som, v.dei, v.b2], [dado, false, false, ENTENDI], 'a leitura falhou'); }
  await page.evaluate(() => { __banco.falhar([]); window.__lat = 0; window.__db = DB; DB = Object.assign({}, __banco, { ref: (p) => { const r = __banco.ref(p); if (/medicacao-log/.test(p)) r.once = () => new Promise(() => {}); return r; } }); });
  for (const h of ['00:12', '00:13', '00:14']) { await bate(page, as(h)); v = await ver(page); assert.deepStrictEqual([v.instr, v.som, v.dei], [dado, false, false], 'a leitura não respondeu'); }
  await page.evaluate(() => { DB = window.__db; }); await desfazer(page, BIA, 'apo_1_23-50', ONTEM); await bate(page, as('00:15')); v = await ver(page); assert.deepStrictEqual([v.som, v.dei, /^Dose de ontem: confira/.test(v.instr)], [true, true, true]);
});

prova('F6', 'QA132-05 (MQ5): no login de posto, o nome dito depois de vencido o minuto não registra (trancado e destrancado): o som volta, o alarme diz, e a dose continua sendo pedida', async () => {
  const page = await pagina('p'), nome = async (v) => { await page.locator('#turnoNome').fill(v); await page.getByRole('button', { name: 'É esta pessoa que está no turno' }).tap(); await assentar(page); await assentar(page); };
  await cenaTrancada(page); await tocar(page, 'despMedB1'); await passa(page, 40000); await senha(page, '4444'); await passa(page, 21000); let v = await ver(page); assert.deepStrictEqual([v.som, v.extra], [true, T9], 'o minuto conta do toque'); await nome('Joana Silva');
  assert.deepStrictEqual(await gravadas(page), []); v = await ver(page); assert.deepStrictEqual([v.aberto, v.som, v.extra, v.dei], [true, true, T9, true]);
  await cena(page, as('08:02'), { agenda: { [BIA]: APO(['08:00']) }, nome: 'Plantonista' }); await bate(page); await tocar(page, 'despMedB1'); await passa(page, 61000); await nome('Joana Silva'); v = await ver(page); assert.deepStrictEqual([await gravadas(page), v.som, v.extra], [[], true, T9]);
});

prova('F7', 'QA132-08: o único hóspede da casa sai com o alarme tocando — a lista vazia e o check-out lido fecham o alarme; a lista vazia sem o check-out, não', async () => {
  const page = await pagina('p'); await cena(page, as('08:02'), { agenda: { [BIA]: APO(['08:00']) } }); await bate(page);
  await page.evaluate(() => { window.__h = hospedes; hospedes = []; carregarAgendaMedTodos(); }); await assentar(page); await assentar(page); for (const h of ['08:03', '08:04']) await bate(page, as(h));
  let v = await ver(page); assert.deepStrictEqual([v.som, v.instr], [true, T1], 'a lista pode estar montando');
  // sem estadia nenhuma lida que o cubra, e a lista vazia: também não é prova de que saiu
  await page.evaluate(() => { window.__e = EST_TODAS.e0; delete EST_TODAS.e0; carregarAgendaMedTodos(); }); await assentar(page); await assentar(page); for (const h of ['08:04', '08:05', '08:06']) await bate(page, as(h, HOJE, 30));
  v = await ver(page); assert.deepStrictEqual([v.som, v.instr], [true, T1], 'a lista vazia sem estadia lida'); await page.evaluate(() => { EST_TODAS.e0 = window.__e; });
  await page.evaluate(() => { EST_TODAS.e0 = Object.assign({}, EST_TODAS.e0, { status: 'finalizada', saida: '2026-12-30', checkout: { ts: Date.now() } }); carregarAgendaMedTodos(); }); await assentar(page); await assentar(page); for (const h of ['08:07', '08:08', '08:09']) await bate(page, as(h));
  v = await ver(page); await page.evaluate(() => { hospedes = window.__h; }); assert.deepStrictEqual([v.som, v.instr], [false, 'Este alarme fechou: Apoquel Teste de Bia Teste, das 08:00. Já foi para casa. Nada foi registrado.']);
});

// ================================================================== G — o que se soma ao caso está À VISTA (QA132-02)
// a parte do TEXTO de um elemento que quem olha a tela enxerga (0 a 100), linha por linha: cortado pela rolagem, coberto ou fora da tela não conta
const aVista = (page, id) => page.evaluate((i) => {
  const e = document.getElementById(i); if (!e || !e.textContent.trim()) return -1; const g = document.createRange(); g.selectNodeContents(e); let ok = 0, n = 0;
  for (const b of g.getClientRects()) for (const fy of [0.1, 0.5, 0.9]) for (const fx of [0.02, 0.5, 0.98]) { const t = document.elementFromPoint(b.left + b.width * fx, b.top + b.height * fy); n += 1; if (t && t.closest('#' + i)) ok += 1; }
  return n ? Math.round(100 * ok / n) : 0;
}, id);
const ESPERA_TODO = async (page, ids, rot) => { for (const i of ids) assert.strictEqual(await aVista(page, i), 100, rot + ': ' + i + ' inteiro à vista'); };
const botoes = (page) => page.evaluate(() => ['despMedB1', 'despMedB2'].map((i) => { const r = document.getElementById(i).getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).join(); }).join(' '));
const senhaLivre = (page) => page.evaluate(() => [document.getElementById('lockPwd'), document.querySelector('.lock-btn')].every((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === e; }));
for (const [id, w, h] of [['G1', 360, 640], ['G2', 375, 667], ['G3', 1366, 768], ['G4', 320, 568]]) {
  prova(id, `AC11, AC13, AC17 a ${w} px: o T9, o T10, o T11 e os dois juntos, e o T1 que vira T2 e T3 atrasado, inteiros à vista, trancado e destrancado, sem os botões saírem do lugar`, async () => {
    const page = await pagina('g' + w, { pets: [P('Bia Teste', 'Ana Teste', 'Spitz Alemão'), P('Thor Teste', 'Carlos Teste', 'SRD')] }, { width: w, height: h });
    for (const tr of [false, true]) {
      const s = w + (tr ? ' trancado ' : ' aberto '), fim = async () => { await page.evaluate(() => { __medConectado = true; __banco.falharEscrita([]); }); };
      const abre = async (hora, hs) => { await fim(); await cena(page, as(hora), { agenda: { [BIA]: APO(hs || ['08:00']) } }); await bate(page); if (tr) await trancar(page); await passa(page, 1600); return botoes(page); };
      const confere = async (rot, antes, tx) => { await passa(page, 100); const v = await ver(page); assert.strictEqual(v.extra, tx, s + rot); // a 320 × 568, trancado, o T3 atrasado (6 linhas) não cabe com a senha: o fim dele rola, e o começo («dê só uma dose») e o aviso ficam à vista
        const rola = w === 320 && tr && /T3/.test(rot); if (rola) assert.ok(await aVista(page, 'despMedInstr') >= 50, s + rot + ': o começo da instrução à vista'); await ESPERA_TODO(page, ['despMedInstr', 'despMedExtra'].filter((x) => (x === 'despMedInstr' ? !rola : tx)), s + rot); assert.strictEqual(await botoes(page), antes, s + rot + ': os botões no lugar'); if (tr && await page.evaluate(() => _appTrancado)) assert.ok(await senhaLivre(page), s + rot + ': a senha livre'); };
      const semGravar = async () => { if (tr) { await tocar(page, 'despMedB1'); await passa(page, 61500); } else { await page.evaluate(() => __banco.falharEscrita(['auaulandia/medicacao-log'])); await tocar(page, 'despMedB1'); } };
      for (const [hora, hs, caso] of [['08:02', null, 'T1'], ['11:10', null, 'T2'], ['20:31', ['08:00', '20:00'], 'T3 atrasado']]) {
        let b = await abre(hora, hs); await semGravar(); await passa(page, 100);
        // volta 3: destrancado, a gravação falhou e o texto passa a dizer quem tocou (T16): o cartaz cresce na hora, como com o T5, só para baixo; daí em diante, nada se mexe
        if (!tr) { const v = await ver(page), l = (x) => x.split(/[ ,]/).map(Number), n = await botoes(page); assert.ok(/^Ana Plantão Teste tocou em «Dei o remédio» às /.test(v.instr), v.instr); assert.ok(l(n).every((y, i) => (i % 4 === 1 ? y >= l(b)[i] : y === l(b)[i])), s + caso + ': só para baixo ' + b + ' > ' + n); b = n; }
        await confere(caso + ' + T9', b, T9);
        await page.evaluate(() => { __medConectado = false; }); await bate(page); await confere(caso + ' + T9 + T11', b, T9 + ' ' + T11);
        b = await abre(hora, hs); await page.evaluate(() => { __medConectado = false; }); await bate(page); await confere(caso + ' + T11', b, T11);
      }
      await fim(); let b = await abre('08:28'); await bate(page, as('08:31')); assert.strictEqual((await ver(page)).instr, T2); await confere('T1 vira T2', b, '');
      b = await abre('20:28', ['08:00', '20:00']); assert.strictEqual((await ver(page)).instr, T3); await bate(page, as('20:31')); assert.strictEqual((await ver(page)).instr, T3_ATR); await confere('T3 vira T3 atrasado', b, '');
      // o T5 que chega com o alarme já aberto (a de ontem, dada por outro aparelho) não tem hora marcada: o cartaz cresce, e a instrução aparece inteira
      await abre('08:02', ['08:00', '20:00']); await outroDeu(page, BIA, 'apo_1_20-00', R('apo_1', '20:00', '08:02', { pelo_alarme: true }), ONTEM); await passa(page, 100);
      const v5 = await ver(page); assert.ok(/ de ontem deste remédio foi dada às 08:02/.test(v5.instr), v5.instr); await ESPERA_TODO(page, ['despMedInstr', 'despMedB1', 'despMedB2'], s + 'T1 vira T5'); if (tr) assert.ok(await senhaLivre(page), s + 'T1 vira T5: a senha livre');
      if (tr) { await abre('08:02'); await tocar(page, 'despMedB1'); await senha(page, '3333'); b = await botoes(page); await confere('T10 depois da senha da Gestão', b, T10); }
      // o teclado aberto: o que se soma à vista, e a senha livre
      if (tr && w < 1000) {
        for (const guardado of [false, true]) {
          await abre('08:02'); await page.setViewportSize({ width: w, height: 360 }); await page.evaluate(() => window.dispatchEvent(new Event('resize'))); await passa(page, 300);
          if (guardado) await tocar(page, 'despMedB1'); else await semGravar(); await page.evaluate(() => { __medConectado = false; }); await bate(page); await passa(page, 100);
          assert.strictEqual((await ver(page)).extra, guardado ? T11 : T9 + ' ' + T11); await ESPERA_TODO(page, ['despMedExtra', 'despMedB1', 'despMedB2'], s + 'com o teclado'); assert.ok(await senhaLivre(page), s + 'com o teclado: a senha livre');
          await fim(); await page.setViewportSize({ width: w, height: h });
        }
      }
      // o aviso de «sem som» também está à vista
      await abre('08:02'); await page.evaluate(() => { despMedAC = { state: 'suspended', resume: () => Promise.reject(new Error('sem toque')) }; medSomConferir(); }); await ESPERA_TODO(page, ['despMedSemSom', 'despMedInstr'], s + 'sem som'); if (tr) { assert.ok(await senhaLivre(page), s + 'sem som: a senha livre'); await ESPERA_TODO(page, ['lockNome'], s + 'sem som'); } await page.evaluate(() => { despMedAC = null; });
    }
  });
}

// ================================================================== H — volta 3 (QA132-04, 09 e 14): o toque que ainda não virou registro, e a hospedagem excluída
// Sem internet, como a biblioteca do banco faz: a gravação aparece no aparelho e a resposta não vem. __fila[i].ok(): a internet voltou e o banco
// confirmou; __fila[i].cai(motivo): recusada («disconnect», quando a queda é notada; ou a permissão), e a cópia do aparelho se desfaz;
// __fila[i].outro(registro): a internet voltou, e no banco já estava o registro de outro aparelho: vale o dele.
const semInternet = (page) => page.evaluate(() => {
  window.__fila = [];
  DB = Object.assign({}, __banco, { ref: (p) => {
    const r = __banco.ref(p); if (!/medicacao-log\/.*\/.*\//.test(p)) return r;
    r.transaction = (f) => { const antes = __banco.ler(p), v = f(antes === undefined ? null : antes); if (v === undefined) return Promise.resolve({ committed: false, snapshot: { val: () => __banco.ler(p) } });
      __banco.ref(p).set(v); return new Promise((ok, nao) => __fila.push({ ok: () => ok({ committed: true, snapshot: { val: () => v } }), cai: (m) => { __banco.ref(p).set(antes === undefined ? null : antes); nao(new Error(m)); },
        outro: (reg) => { __banco.ref(p).set(reg); if (f(reg) !== undefined) return nao(new Error('gravou por cima do registro de outra pessoa')); ok({ committed: false, snapshot: { val: () => reg } }); } })); };
    return r;
  } });
});
const responde = async (page, como, motivo) => { await page.evaluate(([c, m]) => { DB = __banco; window.__fila.splice(0).forEach((g) => g[c](m)); }, [como, motivo || '']); await assentar(page); };
const toques = (page) => page.evaluate(() => [typeof __medTocou === 'undefined' ? null : Object.keys(__medTocou).length, Object.keys(JSON.parse(localStorage.getItem('zeluz_med_toques') || '{}')).length]);
const vazio = async (page, k, dia) => assert.deepStrictEqual(await doses(page, k, dia), {}, 'nada registrado');
const DUAS = { agenda: { [BIA]: APO(['08:00', '20:00']) } }, SO8 = { agenda: { [BIA]: APO(['08:00']) } };

prova('H1', 'AC20, AC22: «Dei o remédio» na das 08:00 às 19:50 sem registro (na fila, recusada com «disconnect», recusada por permissão) — às 19:55 a das 20:00 abre com o T17, ADIAR e som; confirmada, vira T5 com «Entendi — não vou dar», um registro só, na hora do toque; tocada às 08:05, não avisa', async () => {
  const page = await pagina('p');
  for (const modo of ['fila', 'disconnect', 'permissão']) {
    await cena(page, as('19:50'), DUAS); await bate(page); assert.strictEqual((await ver(page)).instr, T2, modo); await semInternet(page); await tocar(page, 'despMedB1');
    if (modo !== 'fila') { await passa(page, 3000); await responde(page, 'cai', modo === 'disconnect' ? 'disconnect' : 'permission_denied'); await vazio(page, BIA); } else await passa(page, 21000);
    let v = await ver(page); assert.deepStrictEqual([v.sk, v.instr, v.extra, v.som, v.b2], [BIA + '__apo_1_08-00', T16('19:50'), T9, true, ADIAR], modo + ': o T16, sem esperar a batida');
    await bate(page, as('19:55', HOJE, 5)); v = await ver(page); assert.deepStrictEqual([v.sk, v.instr, v.dei, v.b2, v.som], [BIA + '__apo_1_20-00', T17('19:50'), true, ADIAR, true], modo);
    await bate(page, as('19:55', HOJE, 35)); assert.strictEqual((await ver(page)).instr, T17('19:50'), modo + ': continua');
    // o ADIAR não é resposta: volta em 5 minutos, e nada fica calado
    await passa(page, 1500); await tocar(page, 'despMedB2'); assert.deepStrictEqual([(await ver(page)).aberto, await page.evaluate(() => Object.keys(__medNaoDar).length)], [false, 0]); await bate(page, as('19:58')); assert.strictEqual((await ver(page)).aberto, false, modo + ': a das 08:00 não abre sozinha');
    await bate(page, as('20:00', HOJE, 45)); v = await ver(page); assert.deepStrictEqual([v.sk, v.instr, v.som], [BIA + '__apo_1_20-00', T17('19:50'), true], modo + ': voltou do ADIAR');
    if (modo === 'fila') {
      await responde(page, 'ok'); await bate(page, as('20:01', HOJE, 10)); v = await ver(page); assert.deepStrictEqual([v.sk, v.instr, v.b2], [BIA + '__apo_1_20-00', T5.replace('19:00', '19:50'), NAO_VOU], 'o banco confirmou');
      const d = await doses(page, BIA); assert.deepStrictEqual([Object.keys(d), new Date(d['apo_1_08-00'].ts).getTime() - as('19:50') < 10000, d['apo_1_08-00'].pelo_alarme], [['apo_1_08-00'], true, true]); assert.deepStrictEqual(await toques(page), [0, 0]);
    } else {
      // a gravação se perdeu: quem deu registra a anterior pela ficha
      await page.evaluate((k) => registrarDoseAgendadaGlobal({ key: k, itemId: 'apo_1', nome: 'Apoquel Teste', q: '1', u: 'comprimido', horario: '08:00', hospNome: 'Bia Teste' }, 'apo_1_08-00'), BIA); await assentar(page); await bate(page, as('20:01', HOJE, 10));
      v = await ver(page); assert.deepStrictEqual([v.instr, v.b2, await toques(page)], [T14.replace('às 19:50', 'às 20:00'), ADIAR, [0, 0]], modo);
    }
  }
  // tocada na hora dela: a seguinte está longe
  await cena(page, as('08:05'), DUAS); await bate(page); await semInternet(page); await tocar(page, 'despMedB1'); await responde(page, 'cai', 'disconnect'); await passa(page, 1500); await bate(page, as('19:55', HOJE, 5)); assert.strictEqual((await ver(page)).instr, T3);
  // três horários, a das 14:00 sem toque: só ela é citada, e a resposta («Dei o remédio») não cala a das 08:00
  await cena(page, as('13:50'), { agenda: { [BIA]: APO(['08:00', '14:00', '20:00']) } }); await bate(page); await page.clock.setSystemTime(as('19:50')); await page.evaluate(() => { const it = MED_AGENDA_TODOS.find((x) => x.horario === '08:00'); mostrarDespertadorMed(it, 'apo_1_08-00', '2026-12-30'); }); await passa(page, 1500);
  await semInternet(page); await tocar(page, 'despMedB1'); await responde(page, 'cai', 'disconnect'); await bate(page, as('19:55', HOJE, 5)); assert.strictEqual((await ver(page)).instr, T17('19:50') + ' A das 14:00 ficou sem registro: fale sobre ela também.');
  await passa(page, 1500); await tocar(page, 'despMedB1'); await bate(page, as('19:56')); const v = await ver(page); assert.deepStrictEqual([v.sk, /^Não dê a das 08:00: este remédio já foi dado às 19:55/.test(v.instr), Object.keys(await doses(page, BIA))], [BIA + '__apo_1_08-00', true, ['apo_1_20-00']], 'a tocada ainda avisa a Gestão (T4)');
});

prova('H2', 'AC21, AC22: a mesma dose — nos 20 segundos o texto não troca e o som está parado; depois, o T16 com o T9; o segundo toque não troca o texto, não diz «já foi registrada» e não cria outra dose; confirmada, T8; recusada, continua, e um toque novo registra; no lugar do T3; com internet, o T16 nunca aparece', async () => {
  const page = await pagina('p'); await cena(page, as('08:02'), SO8); await bate(page); await semInternet(page); await tocar(page, 'despMedB1');
  let v = await ver(page); assert.deepStrictEqual([v.instr, v.som, v.extra], [T1, false, '']); await passa(page, 5000); await bate(page); v = await ver(page); assert.deepStrictEqual([v.instr, v.som, v.extra], [T1, false, ''], 'gravando'); await passa(page, 16000);
  v = await ver(page); assert.deepStrictEqual([v.aberto, v.som, v.instr, v.extra, v.dei, v.b2], [true, true, T16('08:02'), T9, true, ADIAR]);
  await bate(page, as('08:05')); assert.strictEqual((await ver(page)).instr, T16('08:02'), 'a hora do toque, e não a de agora');
  await tocar(page, 'despMedB1'); await bate(page); v = await ver(page); assert.deepStrictEqual([v.instr.replace('08:05', '08:02'), v.som], [T16('08:02'), true], 'o segundo toque encontra o primeiro na fila'); assert.deepStrictEqual(await page.evaluate(() => [__cartazes.filter((c) => /JÁ FOI/.test(c)).length, __fila.length]), [0, 1]);
  await responde(page, 'ok'); await bate(page, as('08:05', HOJE, 30)); v = await ver(page); assert.deepStrictEqual([v.som, v.instr, Object.keys(await doses(page, BIA)), await toques(page)], [false, 'Já dado por Ana Plantão Teste às 08:02. Não dê de novo.', ['apo_1_08-00'], [0, 0]]);
  // recusada; o segundo toque, enquanto grava, continua com o texto do primeiro
  await cena(page, as('08:02'), SO8); await bate(page); await semInternet(page); await tocar(page, 'despMedB1'); await responde(page, 'cai', 'disconnect'); assert.strictEqual((await ver(page)).instr, T16('08:02')); await passa(page, 1500);
  await semInternet(page); await page.clock.setSystemTime(as('08:06')); await tocar(page, 'despMedB1'); await bate(page); v = await ver(page); assert.deepStrictEqual([v.instr, v.som], [T16('08:02'), false], 'gravando de novo: nunca volta ao «Dê o remédio agora»');
  await responde(page, 'cai', 'permission_denied'); v = await ver(page); assert.deepStrictEqual([v.instr, v.som, v.extra], [T16('08:06'), true, T9], 'vale a hora do último toque'); await vazio(page, BIA);
  for (const h of ['08:29', '08:31', '11:10']) { await bate(page, as(h)); v = await ver(page); assert.deepStrictEqual([v.instr, v.som], [T16('08:06'), true], h); }
  await passa(page, 1500); await tocar(page, 'despMedB1'); assert.deepStrictEqual([await gravadas(page), (await ver(page)).aberto, await toques(page)], [[HOJE + '/' + BIA + '/apo_1_08-00 Ana Plantão Teste'], false, [0, 0]], 'o toque novo registra');
  // no lugar do T3
  await cena(page, as('19:57'), DUAS); await bate(page); assert.strictEqual((await ver(page)).instr, T3); await semInternet(page); await tocar(page, 'despMedB1'); await passa(page, 21000); v = await ver(page); assert.deepStrictEqual([v.sk, v.instr, v.extra, v.b2, v.som], [BIA + '__apo_1_20-00', T16_T3('19:57'), T9, ADIAR, true]);
  // com internet, também lenta: o cartaz nunca passa pelo T16
  await cena(page, as('08:02'), SO8); await bate(page); await page.evaluate(() => { window.__lat = 6000; window.__viu = []; window.__obs = new MutationObserver(() => __viu.push((document.getElementById('despMedInstr') || {}).textContent)); __obs.observe(document.getElementById('despMed'), { subtree: true, childList: true, characterData: true }); });
  await tocar(page, 'despMedB1'); await bate(page); await passa(page, 3000); await bate(page); await passa(page, 4000); await page.evaluate(() => { __lat = 0; __obs.disconnect(); }); await assentar(page);
  assert.deepStrictEqual([await page.evaluate(() => __viu.filter((t) => /tocou em/.test(t || ''))), (await ver(page)).aberto, await toques(page)], [[], false, [0, 0]]);
});

prova('H3', 'AC23: recarregado de verdade com o toque sem registro — a mesma dose mostra o T16 e a seguinte, perto, o T17; o app não grava dose nenhuma sozinho; sem poder guardar, nada quebra e vale a memória', async () => {
  const page = await pagina('r'); await cena(page, as('19:50'), DUAS); await bate(page); await semInternet(page); await tocar(page, 'despMedB1'); await passa(page, 21000); assert.strictEqual((await ver(page)).instr, T16('19:50'));
  const reabrir = async (quando) => { await page.reload(); await montar(page, CASA); await cena(page, quando, Object.assign({ recarregado: true }, DUAS)); };
  await reabrir(as('19:52')); await bate(page); let v = await ver(page); assert.deepStrictEqual([v.sk, v.instr, v.som, v.b2], [BIA + '__apo_1_08-00', T16('19:50'), true, ADIAR]);
  await bate(page, as('19:55', HOJE, 5)); v = await ver(page); assert.deepStrictEqual([v.sk, v.instr, v.som, v.b2], [BIA + '__apo_1_20-00', T17('19:50'), true, ADIAR]);
  await vazio(page, BIA); assert.deepStrictEqual(await page.evaluate(() => __banco.log.gravacoes.filter((g) => /medicacao-log/.test(g.path)).length), 0, 'nenhuma gravação sozinha');
  // registrada: o guardado também sai, e reabrir não traz o aviso
  await outroDeu(page, BIA, 'apo_1_08-00', R('apo_1', '08:00', '19:55')); await bate(page, as('19:56')); assert.deepStrictEqual(await toques(page), [0, 0]); await reabrir(as('19:57')); await bate(page); assert.strictEqual((await ver(page)).instr, T3);
  // o aparelho sem espaço
  await cena(page, as('19:50'), DUAS); await bate(page); await page.evaluate(() => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem = function (k) { if (k === 'zeluz_med_toques') throw new Error('QuotaExceededError'); return __set.apply(this, arguments); }; });
  await semInternet(page); await tocar(page, 'despMedB1'); await responde(page, 'cai', 'disconnect'); v = await ver(page); assert.deepStrictEqual([v.instr, v.som, v.extra], [T16('19:50'), true, T9]); await bate(page, as('19:55', HOJE, 5)); assert.strictEqual((await ver(page)).instr, T17('19:50'));
  await page.evaluate(() => { Storage.prototype.setItem = __set; }); assert.deepStrictEqual(PAGINAS.r.erros, []);
});

prova('H4', 'AC24: o toque nunca cala — com ele, a dose continua abrindo com som, também depois do ADIAR; a registrada por qualquer porta (outro aparelho, a ficha) o apaga, também o guardado; desfeita depois, o alarme volta ao T1, ao T2 ou ao T3', async () => {
  const page = await pagina('p'), perde = async (hora, c) => { await cena(page, as(hora), c); await bate(page); await semInternet(page); await tocar(page, 'despMedB1'); await responde(page, 'cai', 'disconnect'); assert.deepStrictEqual(await toques(page), [1, 1]); await passa(page, 1500); };
  await perde('08:02', SO8); await tocar(page, 'despMedB2'); await bate(page, as('08:04')); assert.strictEqual((await ver(page)).aberto, false); await bate(page, as('08:08')); let v = await ver(page); assert.deepStrictEqual([v.aberto, v.som, v.instr, v.b2], [true, true, T16('08:02'), ADIAR]);
  await outroDeu(page, BIA, 'apo_1_08-00', R('apo_1', '08:00', '08:09')); await bate(page, as('08:09')); v = await ver(page); assert.deepStrictEqual([v.instr, v.som, await toques(page)], ['Já dado por Rui Plantão Teste às 08:09. Não dê de novo.', false, [0, 0]]);
  await desfazer(page, BIA, 'apo_1_08-00'); await bate(page, as('08:10')); v = await ver(page); assert.deepStrictEqual([v.instr, v.som], [T1, true], 'desfeita: sem o T16'); await bate(page, as('08:40')); assert.strictEqual((await ver(page)).instr, T2);
  // pela ficha deste aparelho, com o T17 na tela
  await perde('19:50', DUAS); await bate(page, as('19:55', HOJE, 5)); assert.strictEqual((await ver(page)).instr, T17('19:50'));
  await page.evaluate((k) => registrarDoseAgendadaGlobal({ key: k, itemId: 'apo_1', nome: 'Apoquel Teste', q: '1', u: 'comprimido', horario: '08:00', hospNome: 'Bia Teste' }, 'apo_1_08-00'), BIA); await assentar(page); await bate(page, as('19:55', HOJE, 35)); assert.deepStrictEqual([(await ver(page)).instr, await toques(page)], [T14.replace('às 19:50', 'às 19:55'), [0, 0]]);
  await desfazer(page, BIA, 'apo_1_08-00'); await bate(page, as('19:56')); v = await ver(page); assert.deepStrictEqual([v.instr, v.som], [T3, true], 'desfeita: sem o T17');
  // o toque no segundo botão do T17 é ADIAR, mesmo que alguém o chame por dentro: não entra na lista do «Entendi»
  await perde('19:50', DUAS); await bate(page, as('19:55', HOJE, 5)); await page.evaluate(() => medNaoVouDar()); await assentar(page); v = await ver(page); assert.deepStrictEqual([v.aberto, v.som, v.instr, await page.evaluate(() => Object.keys(__medNaoDar).length)], [true, true, T17('19:50'), 0]);
});

prova('H5', 'AC20 e AC22 na virada: a das 16:30 de ontem tocada às 23:50, ainda na fila, faz a da 00:30 mostrar o T17 com «de ontem» (a leitura do registro de ontem não toma a gravação da fila por confirmada); confirmada, vira o T5', async () => {
  const page = await pagina('p'); await cena(page, as('23:50', ONTEM), { agenda: { [BIA]: APO(['00:30', '08:30', '16:30']) }, log: logDe(BIA, { 'apo_1_00-30': R('apo_1', '00:30', '00:31', {}, ONTEM), 'apo_1_08-30': R('apo_1', '08:30', '08:31', {}, ONTEM) }, ONTEM) });
  await bate(page); assert.strictEqual((await ver(page)).sk, BIA + '__apo_1_16-30'); await semInternet(page); await tocar(page, 'despMedB1'); await passa(page, 21000); assert.strictEqual((await ver(page)).instr, T16('23:50')); await tocar(page, 'despMedB2');
  await page.clock.setSystemTime(as('00:20')); await page.evaluate(() => { despMedSnooze = {}; despMedSnoozePend = {}; despMedSnoozeDia = {}; despMedSnoozeIt = {}; __medOntemLido = ''; selectedDate = new Date(); DIA_TELA_AUTO = zHojeISO(); APP_DIA_ABERTO = zHojeISO(); carregarAgendaMedTodos(); }); await assentar(page); await assentar(page);
  await passa(page, 16000); assert.strictEqual(await page.evaluate(() => __medOntemLido), HOJE, 'leu o registro de ontem'); await bate(page, as('00:25', HOJE, 5)); await bate(page, as('00:25', HOJE, 35));
  let v = await ver(page); assert.deepStrictEqual([v.sk, v.instr, v.b2, v.som], [BIA + '__apo_1_00-30', T5_ONTEM('16:30', '23:50'), ADIAR, true]);
  await responde(page, 'ok'); await bate(page, as('00:26')); v = await ver(page); assert.deepStrictEqual([v.instr, v.b2, await toques(page)], [T5_ONTEM('16:30', '23:50'), NAO_VOU, [0, 0]]);
  // perdida, e registrada por outro aparelho no dia dela: o aviso passa a ser o do registro
  await cena(page, as('00:24'), { agenda: { [BIA]: APO(['00:30', '08:30', '16:30']) } }); await page.evaluate(([k, ts]) => medTocouMarcar({ key: k, itemId: 'apo_1', horario: '16:30' }, 'apo_1_16-30', '2026-12-29', { ts, quem: 'Ana Plantão Teste' }), [BIA, as('23:50', ONTEM)]);
  await bate(page, as('00:25', HOJE, 5)); assert.deepStrictEqual([(await ver(page)).instr, (await ver(page)).b2], [T5_ONTEM('16:30', '23:50'), ADIAR]); await outroDeu(page, BIA, 'apo_1_16-30', R('apo_1', '16:30', '23:52', { pelo_alarme: true }, ONTEM), ONTEM); await bate(page, as('00:26'));
  v = await ver(page); assert.deepStrictEqual([v.instr, v.b2, await toques(page)], [T5_ONTEM('16:30', '23:52'), NAO_VOU, [0, 0]]);
});

prova('H6', 'AC25: a hospedagem excluída com o alarme tocando — fecha com o motivo dela, sem som, também a única da casa; reaberta, com outra que vale no dia (também sem check-in), fora das datas ou sem prova, continua tocando; o check-out continua «Já foi para casa»', async () => {
  const page = await pagina('p'), exc = { status: 'cancelada', exclusao: { x1: { ts: as('08:02'), por: 'Márcia Teste' } } }, fechou = (m) => `Este alarme fechou: Apoquel Teste de Bia Teste, das 08:00. ${m}. Nada foi registrado.`;
  const caso = async (est, so) => {
    await cena(page, as('08:02'), SO8); await bate(page); assert.strictEqual((await ver(page)).instr, T1); await page.evaluate(([e, s]) => { window.__h = hospedes; hospedes = s ? [] : hospedes.filter((h) => h.nome !== 'Bia Teste'); const b = EST_TODAS.e0; delete EST_TODAS.e0; e.forEach((x, i) => { EST_TODAS['n' + i] = Object.assign({}, b, x); }); carregarAgendaMedTodos(); }, [est, so]); await assentar(page); await assentar(page);
    await bate(page, as('08:03')); const cedo = await ver(page); await bate(page, as('08:03', HOJE, 30)); await bate(page, as('08:04')); const v = await ver(page); await page.evaluate(() => { hospedes = window.__h; }); return [cedo.som, v.som, v.instr];
  };
  for (const so of [false, true]) {
    const r = so ? 'a única da casa' : 'com outro hóspede';
    assert.deepStrictEqual(await caso([exc], so), [true, false, fechou('A hospedagem foi excluída')], r + ' (e só depois de duas leituras)');
    assert.deepStrictEqual(await caso([Object.assign({}, exc, { status: 'encerrada', encerradaEm: '2026-12-25', encerradaTs: as('08:02', '2026-12-25'), saida: HOJE })], so), [true, false, fechou('A hospedagem foi excluída')], r + ': a baixa por cima da exclusão não a desfaz');
    assert.deepStrictEqual(await caso([{ status: 'cancelada' }], so), [true, false, fechou('A hospedagem foi excluída')], r + ': a cancelada antiga, sem o registro de quem excluiu');
    assert.deepStrictEqual(await caso([{ status: 'finalizada', saida: HOJE, checkout: { ts: as('08:02') } }], so), [true, false, fechou('Já foi para casa')], r + ': check-out');
    assert.deepStrictEqual(await caso([exc, { _ts: 2 }], so), [true, true, T1], r + ': outra vale no dia');
    assert.deepStrictEqual(await caso([exc, { _ts: 2, origem: 'aba-hospedes', assinatura: null, ficha: {} }], so), [true, true, T1], r + ': outra vale no dia, sem check-in');
    assert.deepStrictEqual(await caso([Object.assign({}, exc, { status: 'ativa', reaberturas: { r1: { registro: { ts: as('08:03') } } } })], so), [true, true, T1], r + ': reaberta');
  }
  assert.deepStrictEqual(await caso([Object.assign({}, exc, { entrada: '2027-01-05', saida: '2027-01-08' })], true), [true, true, T1], 'a excluída é de outra data: a lista vazia não prova nada');
  assert.deepStrictEqual(await caso([Object.assign({}, exc, { entrada: '2026-12-01', saida: '2026-12-05' })], true), [true, true, T1], 'a excluída já tinha passado');
  assert.deepStrictEqual(await caso([], true), [true, true, T1], 'a lista vazia sem estadia nenhuma');
});

for (const [id, w, h] of [['H7', 360, 640], ['H8', 375, 667], ['H9', 1366, 768]]) {
  prova(id, `AC26 a ${w} px, trancado e destrancado: o T16 com o T9 e o T17, inteiros e com os botões à vista; no lugar do T3, com nome comprido, a primeira ordem e os botões à vista; a senha livre`, async () => {
    const page = await pagina('g' + w, { pets: [P('Bia Teste', 'Ana Teste', 'Spitz Alemão'), P('Thor Teste', 'Carlos Teste', 'SRD')] }, { width: w, height: h });
    // a primeira ordem do texto (até o primeiro ponto depois de «Veja se») está à vista?
    const ordem = () => page.evaluate(() => { const e = document.getElementById('despMedInstr'), n = e.firstChild, t = n.data, i = t.indexOf('Veja se alguém já deu'), g = document.createRange(); g.setStart(n, i); g.setEnd(n, t.indexOf('.', i) + 1); return [...g.getClientRects()].every((b) => [0.1, 0.5, 0.9].every((fy) => { const x = document.elementFromPoint(b.left + b.width / 2, b.top + b.height * fy); return !!(x && x.closest('#despMedInstr')); })); });
    for (const tr of [false, true]) {
      const s = w + (tr ? ' trancado: ' : ' aberto: '), perde = async (hora, c) => { await cena(page, as(hora), c); await bate(page); await passa(page, 1600); await semInternet(page); await tocar(page, 'despMedB1'); await responde(page, 'cai', 'disconnect'); if (tr) await trancar(page); await passa(page, 200); };
      const inteiro = async (rot, ids) => { await ESPERA_TODO(page, ids.concat(['despMedB1', 'despMedB2']), s + rot); if (tr) assert.ok(await senhaLivre(page), s + rot + ': a senha livre'); };
      for (const hora of ['08:02', '11:10']) { await perde(hora, SO8); const v = await ver(page); assert.deepStrictEqual([v.instr, v.extra], [T16(hora), T9]); await inteiro('T16 e T9, ' + hora, ['despMedInstr', 'despMedExtra']); await bate(page); await inteiro('na batida seguinte', ['despMedInstr', 'despMedExtra']); }
      await perde('19:50', DUAS); await bate(page, as('19:55', HOJE, 5)); assert.strictEqual((await ver(page)).instr, T17('19:50')); await inteiro('T17', ['despMedInstr']);
      const nome = 'Maria Fernanda Cavalcanti'; await perde('19:57', Object.assign({ nome }, DUAS)); assert.strictEqual((await ver(page)).instr, T16_T3('19:57').replace('Ana Plantão Teste', nome)); assert.ok(await ordem(), s + 'a primeira ordem à vista'); await inteiro('T16 no lugar do T3', ['despMedExtra']);
    }
  });
}

// ================================================================== H10 a H14 — volta 4 (QA132-16): a mesma dose registrada por outra porta, e essa gravação também por confirmar
// O «Dei agora» da ficha de verdade, com os dois toques dele, e o alarme tocando por cima (o mesmo registro que a tela Medicação chama).
const naFicha = async (page, hora) => {
  await page.evaluate(() => abrirPlantao(hospedes.findIndex((h) => h.nome === 'Bia Teste'))); await assentar(page); await passa(page, 1500);
  const b = page.locator(`#magHoje button[onclick*="registrarDoseAgendada('apo_1','${hora}'"]`); assert.strictEqual(await b.count(), 1, 'o «Dei agora» da das ' + hora);
  for (let i = 0; i < 2; i += 1) { await b.evaluate((e) => e.scrollIntoView({ block: 'end', behavior: 'instant' })); await b.tap({ timeout: 4000 }); await assentar(page); }
};
// pela tela Medicação (urg29MedRegistrarConfirmado): o mesmo registro, com o dia e sem ser pelo alarme. A ficha do plantão da noite não mostra a das 08:00
const pelaTela = (page, hora, dia) => page.evaluate(([k, h, d]) => registrarDoseAgendadaGlobal({ key: k, itemId: 'apo_1', nome: 'Apoquel Teste', q: '1', u: 'comprimido', horario: h, hospNome: 'Bia Teste' }, 'apo_1_' + h.replace(':', '-'), d || undefined), [BIA, hora, dia || '']).then(() => assentar(page));
const perdeNoAlarme = async (page, hora, c) => { await cena(page, as(hora), c); await bate(page); await semInternet(page); await tocar(page, 'despMedB1'); await responde(page, 'cai', 'disconnect'); assert.deepStrictEqual(await toques(page), [1, 1]); await passa(page, 1500); };
const NOITE = { agenda: { [BIA]: APO(['19:00', '23:00']) } }, T17_N = 'A dose das 19:00 deste remédio foi dada às 21:30, muito perto desta. Fale com a Gestão (Márcia) antes de dar.';

prova('H10', 'QA132-16 (a O5c do QA): com o T17 na tela, a anterior registrada pela ficha ou pela tela Medicação, ainda sem internet — o T17 continua enquanto o banco não confirma e depois que a gravação se perde; confirmada, o toque sai e vale o registro, um só', async () => {
  const page = await pagina('p');
  for (const [rot, c, antes, seg, depois, sk, t17, porta] of [['ficha', NOITE, '21:30', '22:55', '22:56', '23-00', T17_N, () => naFicha(page, '19:00')], ['Medicação', DUAS, '19:50', '19:55', '19:56', '20-00', T17('19:50'), () => pelaTela(page, '08:00', HOJE)]]) {
    for (const modo of ['disconnect', 'permission_denied', 'ok']) {
      const r = rot + ', ' + modo + ': ', olha = async (q) => { const v = await ver(page); assert.deepStrictEqual([v.sk, v.instr, v.b2, v.som], [BIA + '__apo_1_' + sk, t17, ADIAR, true], r + q); assert.deepStrictEqual(await toques(page), [1, 1], r + q); };
      await perdeNoAlarme(page, antes, c); await bate(page, as(seg, HOJE, 5)); await olha('o T17');
      await semInternet(page); await page.clock.setSystemTime(as(depois)); await porta(); assert.strictEqual(await page.evaluate(() => __fila.length), 1, r + 'a gravação saiu'); await bate(page, as(depois, HOJE, 30)); await olha('por confirmar'); await passa(page, 25000); await bate(page); await olha('ainda por confirmar');
      if (modo !== 'ok') { await responde(page, 'cai', modo); await olha('perdida, antes da batida'); await bate(page, as(depois.replace(/\d$/, '8'))); await olha('perdida'); assert.deepStrictEqual(await doses(page, BIA), {}); assert.strictEqual(await page.evaluate(() => __alertas.length), 1, r + 'a tela diz que não registrou'); continue; }
      await responde(page, 'ok'); await bate(page, as(depois.replace(/\d$/, '8'))); const v = await ver(page), d = await doses(page, BIA); assert.deepStrictEqual([v.sk, v.b2, await toques(page), Object.keys(d).length], [BIA + '__apo_1_' + sk, ADIAR, [0, 0], 1], r); assert.ok(/^A das \d\d:00 foi registrada às \d\d:56\. Se foi dada há pouco, fale/.test(v.instr), r + v.instr);
    }
  }
});

prova('H11', 'QA132-16 (a O5a do QA): a mesma dose, tocada no alarme e depois na ficha, as duas sem internet — o T16 continua com som enquanto a da ficha está por confirmar e depois que ela se perde; o toque no alarme não diz «já foi registrada»; confirmada, o alarme fecha e não volta', async () => {
  const page = await pagina('p'), t16 = async (q, hora) => { const v = await ver(page); assert.deepStrictEqual([v.aberto, v.instr, v.som, v.b2, v.dei], [true, T16(hora || '08:02'), true, ADIAR, true], q); assert.deepStrictEqual(await toques(page), [1, 1], q); };
  for (const modo of ['disconnect', 'permission_denied', 'ok']) {
    await perdeNoAlarme(page, '08:02', DUAS); await semInternet(page); await page.clock.setSystemTime(as('08:03')); await naFicha(page, '08:00'); assert.strictEqual(await page.evaluate(() => __fila.length), 1, 'a gravação da ficha saiu');
    await bate(page, as('08:03', HOJE, 30)); await t16(modo + ': por confirmar'); await tocar(page, 'despMedB2'); await bate(page, as('08:09')); await t16(modo + ': voltou do ADIAR');
    if (modo === 'ok') { await responde(page, 'ok'); await bate(page, as('08:09', HOJE, 30)); await bate(page, as('08:10')); assert.deepStrictEqual([(await ver(page)).som, await toques(page), (await doses(page, BIA))['apo_1_08-00'].quem], [false, [0, 0], 'Ana Plantão Teste']); continue; }
    await responde(page, 'cai', modo); await bate(page, as('08:10')); await t16(modo + ': perdida'); await bate(page, as('08:40')); await t16(modo + ': 30 minutos depois'); assert.deepStrictEqual(await doses(page, BIA), {});
    await passa(page, 1500); await tocar(page, 'despMedB1'); assert.deepStrictEqual([Object.keys(await doses(page, BIA)), await toques(page)], [['apo_1_08-00'], [0, 0]], 'um toque novo registra');
  }
  // a ficha por confirmar e, só então, o toque no alarme da mesma dose: nada está registrado, e o toque fica
  await cena(page, as('08:02'), DUAS); await bate(page); await semInternet(page); await pelaTela(page, '08:00'); await tocar(page, 'despMedB1'); let v = await ver(page);
  assert.deepStrictEqual([v.extra, v.som, await toques(page), await page.evaluate(() => __cartazes.filter((x) => /JÁ FOI/.test(x)).length)], [T9, true, [1, 1], 0]); await bate(page); await t16('a ficha primeiro'); await responde(page, 'cai', 'disconnect'); await bate(page, as('08:03')); await t16('a ficha primeiro, perdida');
});

prova('H12', 'QA132-16 (a O5b do QA): o app recarregado com a gravação da ficha por confirmar — ela se perde, o T16 e o T17 continuam, e nada é gravado sozinho', async () => {
  const page = await pagina('r'), reabre = async (quando, c) => { await page.reload(); await montar(page, CASA); await cena(page, quando, Object.assign({ recarregado: true }, c)); await bate(page); };
  await perdeNoAlarme(page, '08:02', DUAS); await semInternet(page); await naFicha(page, '08:00'); await bate(page, as('08:03')); await reabre(as('08:04'), DUAS);
  let v = await ver(page); assert.deepStrictEqual([v.instr, v.som, v.b2, await toques(page)], [T16('08:02'), true, ADIAR, [1, 1]]);
  await perdeNoAlarme(page, '21:30', NOITE); await bate(page, as('22:55', HOJE, 5)); await semInternet(page); await page.clock.setSystemTime(as('22:56')); await naFicha(page, '19:00'); await bate(page, as('22:56', HOJE, 30)); await reabre(as('22:57'), NOITE);
  v = await ver(page); assert.deepStrictEqual([v.sk, v.instr, v.som, v.b2, await toques(page)], [BIA + '__apo_1_23-00', T17_N, true, ADIAR, [1, 1]]);
  assert.deepStrictEqual(await page.evaluate(() => __banco.log.gravacoes.filter((g) => /medicacao-log/.test(g.path)).length), 0, 'nenhuma gravação sozinha');
});

prova('H13', 'QA132-16, os cruzamentos: a ficha encontra a gravação do alarme por confirmar (T17, e nunca o T5 com «Entendi»); o toque antigo com a ficha tarde por confirmar mostra o T14, e não manda dar; sem toque no alarme, a ficha continua como antes; na virada, a de ontem confirmada pela ficha tira o toque', async () => {
  const page = await pagina('p'); await cena(page, as('19:50'), DUAS); await bate(page); await semInternet(page); await tocar(page, 'despMedB1'); await passa(page, 21000);
  await page.clock.setSystemTime(as('19:52')); await pelaTela(page, '08:00'); for (const s of [5, 35]) { await bate(page, as('19:55', HOJE, s)); const v = await ver(page); assert.deepStrictEqual([v.instr, v.b2, v.som, await toques(page)], [T17('19:50'), ADIAR, true, [1, 1]], 'a do alarme por confirmar'); }
  await responde(page, 'cai', 'disconnect'); await bate(page, as('19:56')); let v = await ver(page); assert.deepStrictEqual([v.instr, v.b2], [T17('19:50'), ADIAR], 'perdida');
  // tocada às 08:05 (longe da seguinte) e registrada pela ficha às 19:50, ainda por confirmar
  await perdeNoAlarme(page, '08:05', DUAS); await page.clock.setSystemTime(as('19:50')); await semInternet(page); await pelaTela(page, '08:00'); await bate(page, as('19:55', HOJE, 5)); v = await ver(page); assert.deepStrictEqual([v.sk, v.instr, v.b2, await toques(page)], [BIA + '__apo_1_20-00', T14, ADIAR, [1, 1]]);
  await responde(page, 'ok'); await bate(page, as('19:56')); assert.deepStrictEqual([(await ver(page)).instr, await toques(page)], [T14, [0, 0]]);
  // sem toque no alarme: por confirmar, o T14; perdida, o T3 (limite aceito na story), e nenhum toque é criado
  await cena(page, as('19:50'), DUAS); await semInternet(page); await pelaTela(page, '08:00'); await bate(page, as('19:55', HOJE, 5)); assert.deepStrictEqual([(await ver(page)).instr, await toques(page)], [T14, [0, 0]]); await responde(page, 'cai', 'disconnect'); await bate(page, as('19:56')); assert.deepStrictEqual([(await ver(page)).instr, await toques(page)], [T3, [0, 0]]);
  // a mesma dose, só pela ficha e por confirmar: o alarme dela não manda dar de novo logo depois do «Dei agora»
  await cena(page, as('08:02'), SO8); await bate(page); await semInternet(page); await pelaTela(page, '08:00'); for (const s of [30, 58]) { await bate(page, as('08:02', HOJE, s)); v = await ver(page); assert.ok(!v.som && v.instr !== T1, 'por confirmar, sem toque: ' + JSON.stringify([v.som, v.instr])); }
  // confirmada, a gravação deixa de estar por confirmar
  await responde(page, 'ok'); assert.deepStrictEqual(await page.evaluate(() => Object.keys(__medProvisorias)), [], 'nada por confirmar');
  // na virada: a das 16:30 de ontem, tocada às 23:50 e perdida, registrada às 00:26 no dia dela
  const Q8 = { agenda: { [BIA]: APO(['00:30', '08:30', '16:30']) } }, toqueDeOntem = () => page.evaluate(([k, ts]) => medTocouMarcar({ key: k, itemId: 'apo_1', horario: '16:30' }, 'apo_1_16-30', '2026-12-29', { ts, quem: 'Ana Plantão Teste' }), [BIA, as('23:50', ONTEM)]);
  await cena(page, as('00:24'), Q8); await toqueDeOntem(); await bate(page, as('00:25', HOJE, 5)); await semInternet(page); await page.clock.setSystemTime(as('00:26')); await pelaTela(page, '16:30', ONTEM); await bate(page, as('00:26', HOJE, 30)); v = await ver(page); assert.deepStrictEqual([v.sk, v.instr, v.b2, await toques(page)], [BIA + '__apo_1_00-30', T5_ONTEM('16:30', '23:50'), ADIAR, [1, 1]], 'a de ontem por confirmar');
  await responde(page, 'ok'); await bate(page, as('00:27')); assert.deepStrictEqual([await toques(page), Object.keys(await doses(page, BIA, ONTEM))], [[0, 0], ['apo_1_16-30']], 'a de ontem confirmada');
});

prova('H14', 'QA132-23 (a A3 do QA): outro aparelho registrou primeiro — a gravação da ficha é recusada com o registro dele, o toque sai e nada fica por confirmar, também com um toque no alarme no meio; vale o registro dele na seguinte, e, desfeito, o alarme volta', async () => {
  const page = await pagina('p'), porConfirmar = () => page.evaluate(() => Object.keys(__medProvisorias).length);
  for (const alarmeTambem of [false, true]) {
    const r = alarmeTambem ? 'com o alarme no meio: ' : 'só a ficha: '; await perdeNoAlarme(page, '21:30', NOITE); await semInternet(page); await page.clock.setSystemTime(as('21:33')); await naFicha(page, '19:00');
    if (alarmeTambem) { await bate(page, as('21:34')); await passa(page, 1500); await tocar(page, 'despMedB1'); }
    assert.deepStrictEqual([await toques(page), await porConfirmar(), await page.evaluate(() => __fila.length)], [[1, 1], 1, 1], r + 'antes, por confirmar');
    await responde(page, 'outro', R('apo_1', '19:00', '21:20', { pelo_alarme: true })); await bate(page, as('21:35')); let v = await ver(page), d = await doses(page, BIA);
    assert.deepStrictEqual([v.som, await toques(page), await porConfirmar(), Object.keys(d), d['apo_1_19-00'].quem], [false, [0, 0], 0, ['apo_1_19-00'], 'Rui Plantão Teste'], r + 'chegou o registro do outro aparelho');
    await bate(page, as('22:55', HOJE, 5)); v = await ver(page); assert.deepStrictEqual([v.sk, v.instr, v.b2], [BIA + '__apo_1_23-00', T17_N.replace('21:30', '21:20'), NAO_VOU], r + 'a seguinte cita o registro dele');
    await desfazer(page, BIA, 'apo_1_19-00'); await bate(page, as('22:56')); v = await ver(page); assert.deepStrictEqual([/^Dê só uma dose: a das 23:00/.test(v.instr), v.b2, v.som], [true, ADIAR, true], r + 'desfeita: ' + v.instr);
  }
});

// ================================================================== W — os caminhos do QA (volta 2, QA132-13): pegam os defeitos RQ1, RQ4 e RQ5
prova('W11', 'três sem registro, a das 20:00 dada em outro aparelho: as DUAS anteriores avisam (T4), uma de cada vez', async () => {
  const page = await pagina('p'), vistas = []; await cena(page, as('20:10'), { agenda: { [BIA]: APO(['08:00', '14:00', '20:00']) }, log: logDe(BIA, { 'apo_1_20-00': R('apo_1', '20:00', '20:05') }) });
  for (const m of [10, 12, 14, 16]) { await bate(page, as('20:' + m)); const v = await ver(page); if (v.aberto) { assert.ok(/^Não dê a das /.test(v.instr), v.instr); vistas.push(v.sk.slice(-5)); await passa(page, 1500); await tocar(page, 'despMedB2'); } }
  assert.deepStrictEqual(vistas, ['08-00', '14-00']);
});
prova('W12', 'os dois tocam no T3 quase juntos: quem perdeu é avisado de quem deu e ainda recebe o T4 da anterior', async () => {
  const page = await pagina('p'); await cena(page, as('19:56'), DUAS); await bate(page); assert.strictEqual((await ver(page)).instr, T3);
  await page.evaluate(([k, r]) => { const a = __banco.arvore().auaulandia; a['medicacao-log'] = { '2026-12-30': { [k]: { 'apo_1_20-00': r } } }; }, [BIA, R('apo_1', '20:00', '19:56')]);
  await tocar(page, 'despMedB1'); assert.strictEqual((await doses(page, BIA))['apo_1_20-00'].quem, 'Rui Plantão Teste'); assert.ok(/já foi assinada por Rui Plantão Teste às 19:56/.test((await page.evaluate(() => __cartazes)).join()));
  await page.evaluate(() => { __banco.ref('auaulandia/medicacao-log').update({ _x: null }); }); await assentar(page); await bate(page, as('19:57')); await bate(page, as('19:58')); const v = await ver(page); assert.ok(/^Não dê a das 08:00: este remédio já foi dado às 19:56/.test(v.instr), JSON.stringify(v));
});
prova('W13', 'a leitura da ficha de ontem de um FILHOt não derruba a resposta dada na de outro', async () => {
  const page = await pagina('p'), t = R('apo_1', '16:30', '23:50', { pelo_alarme: true }, ONTEM), g = ['00:30', '08:30', '16:30'], v1 = [];
  await cena(page, as('00:25', HOJE, 5), { agenda: { [BIA]: APO(g), [THOR]: { oto_1: med('Otomax Teste', g) } }, log: { [ONTEM]: { [BIA]: { 'apo_1_16-30': t }, [THOR]: { 'oto_1_16-30': Object.assign({}, t, { itemId: 'oto_1' }) } } } });
  for (const s of ['00:25', '00:26', '00:27', '00:28', '00:29']) { await bate(page, as(s, HOJE, 20)); const v = await ver(page); if (v.aberto) { assert.ok(/muito perto/.test(v.instr), v.instr); v1.push(v.sk); await passa(page, 1500); await tocar(page, 'despMedB2'); } }
  assert.strictEqual(v1.length, 2, JSON.stringify(v1));
});

prova('W14', 'QA132-18 (a X1 do QA): a hospedagem excluída é de OUTRO FILHOt, ou de um xará com outro tutor, com e sem ficha — o alarme da Bia continua tocando', async () => {
  const page = await pagina('p'), exc = { status: 'cancelada', exclusao: { x1: { ts: as('08:02'), por: 'Márcia Teste' } } };
  for (const [rot, o] of [['Thor, com ficha', { nome: 'Thor Teste', tutor: 'Carlos Teste', refKey: THOR }], ['xará, com ficha', { nome: 'Bia Teste', tutor: 'Zeca Teste', refKey: K('Bia Teste', 'Zeca Teste') }], ['xará, sem ficha', { nome: 'Bia Teste', tutor: 'Zeca Teste', refKey: null }], ['Thor, sem ficha', { nome: 'Thor Teste', tutor: 'Carlos Teste', refKey: null }]]) {
    await cena(page, as('08:02'), SO8); await bate(page); assert.strictEqual((await ver(page)).instr, T1, rot);
    await page.evaluate((x) => { window.__h = hospedes; hospedes = []; const b = EST_TODAS.e0; Object.keys(EST_TODAS).forEach((k) => delete EST_TODAS[k]); EST_TODAS.z = Object.assign({}, b, x); carregarAgendaMedTodos(); }, Object.assign({}, exc, o)); await assentar(page); await assentar(page);
    for (const h of ['08:03', '08:04', '08:05']) await bate(page, as(h)); const v = await ver(page); await page.evaluate(() => { hospedes = window.__h; }); assert.deepStrictEqual([v.aberto, v.som, v.instr], [true, true, T1], rot);
  }
});

// ================================================================== rodar
(async () => {
  let ok = 0, falhou = 0, pulou = 0; const nomes = [];
  const escolhidas = fila.filter((p) => !FILTRO.length || FILTRO.some((f) => p.id.indexOf(f) === 0));
  if (chromium && escolhidas.some((p) => p.tela)) NAVEGADOR = await chromium.launch();
  for (const p of escolhidas) {
    if (p.tela && !NAVEGADOR) { pulou += 1; console.log('  - ' + p.id + ' PULADO (sem Playwright)'); continue; }
    const t0 = Date.now();
    try { await p.fn(); ok += 1; console.log('  ✓ ' + p.id + ' ' + p.nome + ' (' + (Date.now() - t0) + ' ms)'); }
    catch (e) { falhou += 1; nomes.push(p.id); console.log('  ✗ ' + p.id + ' ' + p.nome + '\n      ' + String((e && (process.env.PILHA ? e.stack : e.message)) || e).split('\n').slice(0, process.env.PILHA ? 40 : 14).join('\n      ')); }
  }
  for (const k of Object.keys(PAGINAS)) {
    if (PAGINAS[k].erros.length) console.log('  (erros da página ' + k + ': ' + PAGINAS[k].erros.slice(0, 3).join(' | ') + ')');
    await PAGINAS[k].ctx.close();
  }
  if (NAVEGADOR) await NAVEGADOR.close();
  console.log('\nalarme-uma-dose213 (' + FUSO + '): ' + ok + ' passaram, ' + falhou + ' falharam' + (pulou ? (', ' + pulou + ' puladas') : '') + (nomes.length ? (' — ' + nomes.join(', ')) : ''));
  process.exit(falhou ? 1 : 0);
})();

'use strict';
/*
 * PROVA: o «autorizou» marcado por engano pode ser cancelado (Adriana, 07/dez/2026).
 *
 * «Cliquei errado no peludinho, preciso ter a opção de cancelar isso. O tutor dessa não respondeu ainda.»
 *
 * Causa: desde 02/12 o «autorizou» dá a data na ficha na hora e o cartão sai da lista da Zelozinha. Para cancelar era preciso
 * achar o «Corrigir» e depois trocar a resposta, e a troca para «Não respondeu» parava no meio (só aceitava «Vai fazer em casa»).
 *   1. «Cancelar a autorização» aparece no «Já em dia hoje», ao lado do «Corrigir», só no cuidado de prevenção;
 *   2. aparece em «Falta completar as escolhas» para quem escolhe (recepção e Gestão); a monitora não vê;
 *   3. tocar: pergunta antes; «Manter» não muda nada;
 *   4. confirmado: a data de hoje sai da ficha (volta ao que era) e a marca da ficha fica «desfeito» (não grava de novo);
 *      quando o cartão não volta a tempo, diz o que falta (tocar em «Não respondeu» no cartão);
 *   5. já no Snoopy ou já dado: não cancela e não mexe na ficha;
 *   6. a troca para «Não respondeu» usa o caminho direto e a ficha volta junto com a linha.
 * App real no Chromium, sem rede; o banco é de mentira, na memória. Dados inventados.
 * Uso:  node tests/cancelar-autorizacao203.test.js
 */
const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');

const APP = path.join(__dirname, '..', 'auaulandia', 'index.html');
let ok = 0; const falhas = [];
async function prova(nome, fn) {
  try { await fn(); ok++; console.log('  ✓ ' + nome); }
  catch (e) { falhas.push(nome + ' — ' + e.message); console.log('  ✗ ' + nome + '\n      ' + e.message); }
}

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const erros = []; p.on('pageerror', (e) => erros.push(String(e.message || e)));
  await p.route(/^https?:/, (r) => r.abort());
  await p.goto('file:///' + APP.replace(/\\/g, '/'));
  await p.waitForTimeout(700);

  // o banco de mentira e um cenário por chamada
  await p.evaluate(() => {
    window.__cena = (opc) => {
      opc = opc || {};
      const dia = zPainel44Dia(), pet = { n: 'Teste01', tutor: 'Tutora' }, pk = pelKey(pet), dc = dcKey(pet.n, pet.tutor);
      const banco = { daycare: { 'prev-ficha': {}, dashboard: {}, snoopy: {} } };
      const partes = (c) => String(c).split('/').filter(Boolean);
      const ler = (c) => partes(c).reduce((o, k) => (o && typeof o === 'object') ? o[k] : undefined, banco);
      const copia = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
      const pôr = (c, v) => { const ps = partes(c), ult = ps.pop(); let o = banco; ps.forEach((k) => { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k]; }); if (v === null) delete o[ult]; else o[ult] = copia(v); };
      DB = { ref: (c) => ({
        once: async () => ({ val: () => copia(ler(c)) }),
        on: () => {}, off: () => {}, set: async (v) => pôr(c, v), remove: async () => pôr(c, null),
        update: async (o) => Object.keys(o).forEach((k) => pôr(c + '/' + k, o[k])),
        transaction: async (fn) => { const v = fn(copia(ler(c))); if (v === undefined) return { committed: false }; pôr(c, v); return { committed: true }; } }) };
      const ov = { protocolo: 'cuidado57', chave: dc, itemK: 'ecto_p', origemResposta: 'loja', linhaId: 'r57_x' };
      pôr('daycare/dashboard/' + dia + '/carrapaticida/r57_x', { chave: dc, valor: 'Teste01/SRD (CONFERIR ORIENTAÇÃO)', origemVencimento: ov,
        det: { cuidado57_estado: opc.dado ? 'realizado-conferido' : 'conferir-orientacao' } });
      pôr('daycare/prev-ficha/' + dia + '/carrapaticida/r57_x', { chave: dc, pelKey: pk, estado: 'aplicado', itemK: 'ecto_p',
        antes: { ecto_t: '2026-10-27', ecto_p: dia }, depois: { ecto_t: dia, ecto_p: '2026-12-26', ecto_p_lanc: { dia, quem: 'Teste', ts: 1 } } });
      if (opc.snoopy) pôr('daycare/snoopy/' + dia + '/carrapaticida/r57_x', { eventos: { e1: { tipo: 'confirmacao' } } });
      const ficha = { ecto_t: dia, ecto_p: '2026-12-26', ecto_p_lanc: { dia, quem: 'Teste', ts: 1 } };
      const S = { dia, dc, ficha, gravou: [], perguntas: [], avisos: [] };
      S.ler = ler;
      dashCuidado36PetPorDc = () => pet; canEditPel = () => true; pelExtra = () => ficha;
      prevGravar = (pp, patch) => { S.gravou.push(patch); Object.assign(ficha, patch); return Promise.resolve({ ok: true }); };
      zPergunta = (t, l) => { S.perguntas.push(t + ' | ' + (l || []).join(' | ')); return Promise.resolve(opc.responde !== false); };
      zAlertao = (t, l) => { S.avisos.push(t + ' | ' + (l || []).join(' | ')); };
      const Z = window.ZelozinhaSimples;
      Z._vivo.dia = dia; Z._vivo.fila = { [dc]: { estado: 'enviado', nome: 'Teste01', tutor: 'Tutora', enviadoEm: 2, itens: [{ itemK: 'ecto_p' }], texto: 'oi' } };
      return S;
    };
    window.__clicaCancelar = async (S) => {
      const caixa = document.createElement('div'); caixa.className = 'zt694'; caixa.innerHTML = window.ZelozinhaSimples.secaoEmDiaHTML(S.dia, {}); document.body.appendChild(caixa);
      const bt = caixa.querySelector('[data-zt694-acao="cancelar-emdia"]');
      if (!bt) return 'sem botão';
      bt.click();
      await new Promise((ok) => setTimeout(ok, 30));
      for (let i = 0; i < 100 && bt.disabled; i++) await new Promise((ok) => setTimeout(ok, 50));
      caixa.remove();
      return '';
    };
  });

  const tela = await p.evaluate(() => {
    const S = window.__cena(), Z = window.ZelozinhaSimples;
    Z._vivo.fila.teste02__tutora = { estado: 'enviado', nome: 'Teste02', tutor: 'Tutora', enviadoEm: 1, itens: [{ itemK: 'vac_raiva_p' }], texto: 'oi' };
    const h = Z.secaoEmDiaHTML(S.dia, {});
    const quem = (acao) => (h.match(new RegExp('data-zt694-acao="' + acao + '" data-zt694-dc="([^"]+)"', 'g')) || []).map((x) => x.split('dc="')[1].replace('"', ''));
    return { corrigir: quem('corrigir-emdia'), cancelar: quem('cancelar-emdia'), dc: S.dc };
  });

  const roda = (opc) => p.evaluate(async (opc) => {
    const S = window.__cena(opc), e = await window.__clicaCancelar(S);
    return { e, perguntas: S.perguntas, gravou: S.gravou, ficha: S.ficha, avisos: S.avisos, dia: S.dia,
      marca: S.ler('daycare/prev-ficha/' + S.dia + '/carrapaticida/r57_x/estado'), linha: !!S.ler('daycare/dashboard/' + S.dia + '/carrapaticida/r57_x') };
  }, opc);
  const manter = await roda({ responde: false });
  const sim = await roda({});
  const snoopy = await roda({ snoopy: true });
  const dado = await roda({ dado: true });

  const fonte = require('fs').readFileSync(APP, 'utf8');

  console.log('Cancelar a autorização marcada por engano');
  await prova('«Cancelar a autorização» aparece no «Já em dia hoje» ao lado do «Corrigir», só no cuidado de prevenção', async () => {
    assert.deepStrictEqual(tela.corrigir, [tela.dc]);
    assert.deepStrictEqual(tela.cancelar, [tela.dc]);
  });
  await prova('«Falta completar as escolhas» tem o botão, só para quem escolhe', async () => {
    assert.ok(/\+cancelar57HTML\(x\)\+'<\/div>'/.test(fonte), 'o bloco não chama o botão');
    assert.ok(/function cancelar57HTML\(x\)\{[\s\S]{0,200}!dashEsc57Pode\(\)\)return '';/.test(fonte), 'o botão não confere quem escolhe');
  });
  await prova('pergunta antes; «Manter» não muda nada', async () => {
    assert.strictEqual(manter.e, '');
    assert.strictEqual(manter.perguntas.length, 1);
    assert.ok(/Cancelar a autorização de Teste01\?/.test(manter.perguntas[0]), manter.perguntas[0]);
    assert.ok(/volta para «Não respondeu»/.test(manter.perguntas[0]), manter.perguntas[0]);
    assert.strictEqual(manter.gravou.length, 0);
    assert.strictEqual(manter.marca, 'aplicado');
    assert.strictEqual(manter.linha, true);
  });
  await prova('confirmado: a data de hoje sai da ficha e a marca fica «desfeito»', async () => {
    assert.strictEqual(sim.e, '');
    assert.strictEqual(sim.gravou.length, 1, JSON.stringify(sim.avisos));
    assert.strictEqual(sim.gravou[0].ecto_t, '2026-10-27');
    assert.strictEqual(sim.ficha.ecto_p, sim.dia);
    assert.strictEqual(sim.marca, 'desfeito');
  });
  await prova('sem o cartão de volta a tempo, diz o que falta fazer', async () => {
    assert.ok(sim.avisos.some((a) => /FALTA TROCAR A RESPOSTA/.test(a) && /«Não respondeu»/.test(a)), JSON.stringify(sim.avisos));
  });
  await prova('já no Snoopy: não cancela e não mexe na ficha', async () => {
    assert.strictEqual(snoopy.perguntas.length, 0);
    assert.strictEqual(snoopy.gravou.length, 0);
    assert.strictEqual(snoopy.marca, 'aplicado');
    assert.ok(snoopy.avisos.some((a) => /JÁ ESTÁ NO SNOOPY/.test(a)), JSON.stringify(snoopy.avisos));
  });
  await prova('já dado: não cancela e não mexe na ficha', async () => {
    assert.strictEqual(dado.perguntas.length, 0);
    assert.strictEqual(dado.gravou.length, 0);
    assert.ok(dado.avisos.some((a) => /JÁ FOI DADO/.test(a)), JSON.stringify(dado.avisos));
  });
  await prova('trocar para «Não respondeu» tira a linha pelo caminho direto e a ficha volta junto', async () => {
    assert.ok(/\(valor==='autorizar_externo'\|\|valor==='aguardar'\)&&tarefaPendente&&linhaPendente&&!sn/.test(fonte), 'caminho direto');
    assert.ok(/function respostaE\(r,valor\)/.test(fonte), 'conferência da resposta');
    assert.ok(/A linha saiu da lista do Day Care\.'\);\n[^\n]*\n\s*try\{if\(typeof dashPrevFichaDesfazer==='function'\)await dashPrevFichaDesfazer\(c\.dia,l\.item,l\.id\);/.test(fonte), 'a ficha volta com a linha');
  });
  await prova('sem erro novo na página', async () => { assert.deepStrictEqual(erros.filter((x) => !/prevSecVirar/.test(x)), []); });

  await b.close();
  const total = ok + falhas.length;
  console.log('cancelar-autorizacao203: ' + ok + ' de ' + total + ' provas passaram' + (falhas.length ? (', ' + falhas.length + ' falharam') : ''));
  if (falhas.length) process.exitCode = 1;
})().catch((e) => { console.error(e); process.exit(1); });

'use strict';
/*
 * PROVA: o «autorizou» da Zelozinha atualiza a ficha na hora, e as escolhas que chegam depois atualizam de novo (Adriana, 02/dez/2026).
 *
 * «Estamos colocando na zelozinha que o tutor autorizou fazer [...] e nenhum foi atualizado na ficha [...] preciso que isso
 *  seja automático! colocar na zelozinha atualiza a ficha e consequentemente tudo que precisa da ficha do peludo.» E: «as
 *  escolhas precisam de atualização da mesma forma [...] quando o tutor manda, precisamos preencher, e o daycare saber se
 *  eles passaram ou se será pós banho».
 *
 * Causa: a linha do cuidado autorizado (cuidado57) esperava as escolhas (nome, quanto, onde vai passar) para gravar a ficha,
 * e só gravava quando alguém abria os Lançamentos do dia. Ninguém voltou para escolher: a ficha ficou sem a data e a
 * Zelozinha cobrou o tutor de novo.
 *   1. com o check-in do dia, a ficha recebe a data sem as escolhas, na hora (sem abrir os Lançamentos do dia);
 *   2. sem check-in, não grava;
 *   3. a escolha que chega depois (esquema, nome, produto) regrava a ficha; «quanto» e «onde vai passar» não mexem nela;
 *   4. o carrapaticida sem produto (nem na ficha) espera o produto e grava quando ele chega;
 *   5. a marca de antes desta versão (sem as escolhas guardadas) fica como está; a ficha mexida na Prevenção não volta;
 *   6. a linha dos Lançamentos do dia mostra o que falta: a recepção escolhe ali, a monitora vê o que falta;
 *   7. a escolha feita na linha vai para a linha e para a ficha; com a resposta trocada no meio, não grava.
 * App real no Chromium, sem rede; o banco é de mentira, na memória. Dados inventados.
 * Uso:  node tests/autorizou-ficha202.test.js
 */
const fs = require('fs');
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

  const r = await p.evaluate(async () => {
    const dia = zPainel44Dia(), out = { dia };
    const banco = { daycare: { 'prev-ficha': {}, dashboard: {} } };
    const partes = (c) => String(c).split('/').filter(Boolean);
    const ler = (c) => partes(c).reduce((o, k) => (o && typeof o === 'object') ? o[k] : undefined, banco);
    const copia = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
    const pôr = (c, v) => { const ps = partes(c), ult = ps.pop(); let o = banco; ps.forEach((k) => { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k]; }); if (v === null) delete o[ult]; else o[ult] = copia(v); };
    DB = { ref: (c) => ({
      once: async () => ({ val: () => copia(ler(c)) }),
      on: () => {}, off: () => {}, set: async (v) => pôr(c, v), remove: async () => pôr(c, null),
      update: async (o) => Object.keys(o).forEach((k) => pôr(c + '/' + k, o[k])),
      transaction: async (fn) => { const v = fn(copia(ler(c))); if (v === undefined) return { committed: false, snapshot: { val: () => copia(ler(c)) } }; pôr(c, v); return { committed: true, snapshot: { val: () => copia(ler(c)) } }; } }) };
    const pets = { a: { n: 'Teste01', tutor: 'Tutora' }, b: { n: 'Teste02', tutor: 'Tutora' }, c: { n: 'Teste03', tutor: 'Tutora' } };
    const fichas = { [pelKey(pets.a)]: { verm_t: '2026-08-01', verm_p: dia }, [pelKey(pets.b)]: { ecto_t: '2026-09-01', ecto_p: dia }, [pelKey(pets.c)]: { ecto_t: '2026-09-01', ecto_p: dia } };
    const comCheckin = {}, gravou = [];
    dashCuidado36PetPorDc = (ch) => Object.values(pets).find((x) => dcKey(x.n, x.tutor) === ch) || null;
    canEditPel = () => true; pelExtra = (x) => fichas[pelKey(x)];
    dashCuidado36Presenca = (ref, x) => Promise.resolve(comCheckin[pelKey(x)] ? { tipo: 'checkin' } : null);
    prevGravar = (x, patch) => { gravou.push({ pet: x.n, patch: JSON.parse(JSON.stringify(patch)) }); Object.assign(fichas[pelKey(x)], patch); return Promise.resolve({ ok: true }); };
    zAlertao = () => {}; audit = () => {}; dashDia = () => '1999-01-01'; zHojeISO = () => dia;
    const ov = (x, itemK, linhaId) => ({ protocolo: 'cuidado57', chave: dcKey(x.n, x.tutor), itemK, origemResposta: 'bolsa', linhaId, respostaId: 'resp-' + linhaId, revisao: 1, cycleKey: 'ck-' + linhaId });
    const linha = (x, itemK, linhaId, det) => ({ chave: dcKey(x.n, x.tutor), valor: x.n + '/SRD (CONFERIR ORIENTAÇÃO)', origemVencimento: ov(x, itemK, linhaId), det: Object.assign({ cuidado57_estado: 'conferir-orientacao' }, det || {}) });
    const L = (k, id) => 'daycare/dashboard/' + dia + '/' + k + '/' + id, M = (k, id) => 'daycare/prev-ficha/' + dia + '/' + k + '/' + id;
    const rotulos = ectoProdutosLista().filter((x) => x !== 'Outro' && (parseInt(ECTO_DUR[x], 10) || 0) > 0).map((x) => String(ectoRotulo(x)).toUpperCase());
    out.rotulo = rotulos[0] || '';

    // 1 e 2: vermífugo autorizado, sem escolhas — sem check-in não grava; com check-in grava na hora
    pôr(L('vermifugo', 'v1'), linha(pets.a, 'verm_p', 'v1'));
    out.semCheckin = await dashPrevFichaUmaLinha(dia, 'vermifugo', 'v1');
    out.semCheckinMarca = ler(M('vermifugo', 'v1')) === undefined;
    comCheckin[pelKey(pets.a)] = true;
    out.comCheckin = await dashPrevFichaUmaLinha(dia, 'vermifugo', 'v1');
    out.marca1 = copia(ler(M('vermifugo', 'v1')));
    out.ficha1 = Object.assign({}, fichas[pelKey(pets.a)]);
    // 3: «quanto» não mexe na ficha; o esquema e o nome regravam
    pôr(L('vermifugo', 'v1') + '/det/qtd', '1 COMPRIMIDO');
    out.soQtd = await dashPrevFichaUmaLinha(dia, 'vermifugo', 'v1');
    const nGrav = gravou.length;
    pôr(L('vermifugo', 'v1') + '/det/doses', '1ª DE 2 DOSES');
    pôr(L('vermifugo', 'v1') + '/det/nome', 'VERMIFUGO TESTE');
    out.regravou = await dashPrevFichaUmaLinha(dia, 'vermifugo', 'v1');
    out.gravNoRegravar = gravou.length - nGrav;
    out.ficha2 = Object.assign({}, fichas[pelKey(pets.a)]);
    out.marca2 = copia(ler(M('vermifugo', 'v1')));
    out.deNovo = await dashPrevFichaUmaLinha(dia, 'vermifugo', 'v1');

    // 4: carrapaticida sem produto e ficha sem produto: espera; o produto chega e grava
    comCheckin[pelKey(pets.b)] = true;
    pôr(L('carrapaticida', 'e1'), linha(pets.b, 'ecto_p', 'e1'));
    await dashPrevFichaUmaLinha(dia, 'carrapaticida', 'e1');
    out.semProduto = copia(ler(M('carrapaticida', 'e1')));
    pôr(L('carrapaticida', 'e1') + '/det/prod', out.rotulo);
    out.comProduto = await dashPrevFichaUmaLinha(dia, 'carrapaticida', 'e1');
    out.marcaProduto = copia(ler(M('carrapaticida', 'e1')));
    out.fichaB = Object.assign({}, fichas[pelKey(pets.b)]);

    // 5a: marca de antes desta versão (sem detSig) não é regravada
    comCheckin[pelKey(pets.c)] = true;
    pôr(L('carrapaticida', 'e2'), linha(pets.c, 'ecto_p', 'e2', { prod: out.rotulo }));
    pôr(M('carrapaticida', 'e2'), { chave: dcKey(pets.c.n, pets.c.tutor), pelKey: pelKey(pets.c), estado: 'aplicado', itemK: 'ecto_p', antes: { ecto_t: '2026-09-01' }, depois: { ecto_t: dia } });
    const nAntes = gravou.length;
    out.antiga = await dashPrevFichaUmaLinha(dia, 'carrapaticida', 'e2');
    out.antigaGrav = gravou.length - nAntes;
    // 5b: a ficha mexida na Prevenção depois do lançamento não volta; a marca aprende as escolhas novas
    pôr(L('carrapaticida', 'e3'), linha(pets.c, 'ecto_p', 'e3', { prod: out.rotulo }));
    await dashPrevFichaUmaLinha(dia, 'carrapaticida', 'e3');
    out.e3Aplicou = (ler(M('carrapaticida', 'e3')) || {}).estado;
    fichas[pelKey(pets.c)].ecto_p = '2027-06-30';
    pôr(L('carrapaticida', 'e3') + '/det/prod', rotulos[1] || out.rotulo);
    pôr(L('carrapaticida', 'e3') + '/det/qtd', '1 COMPRIMIDO');
    pôr(L('carrapaticida', 'e3') + '/det/nome', '');
    pôr(L('carrapaticida', 'e3') + '/det/doses', 'X');
    const nMexida = gravou.length;
    out.mexida = await dashPrevFichaUmaLinha(dia, 'carrapaticida', 'e3');
    out.mexidaGrav = gravou.length - nMexida;
    out.mexidaMarca = copia(ler(M('carrapaticida', 'e3')));
    out.mexidaSig = dashPrevFichaSig(copia(ler(L('carrapaticida', 'e3'))));
    out.mexidaDeNovo = await dashPrevFichaUmaLinha(dia, 'carrapaticida', 'e3');

    // 6: a linha dos Lançamentos do dia — recepção escolhe, monitora vê o que falta
    const sem = linha(pets.b, 'ecto_p', 'e9');
    dashEditarAtor = () => ({ valido: true, nome: 'Recepção Teste' });
    out.htmlRecepcao = dashEsc57HTML('carrapaticida', 'e9', sem, dia);
    dashEditarAtor = () => ({ valido: false, nome: 'Monitora Teste' });
    out.htmlMonitora = dashEsc57HTML('carrapaticida', 'e9', sem, dia);
    dashEditarAtor = () => ({ valido: true, nome: 'Recepção Teste' });
    const comprimido = ((DASH_ECTO_PROD || []).filter((x) => !/^PIPETA /.test(x.v))[0] || {}).v || out.rotulo;
    const completa = linha(pets.b, 'ecto_p', 'e8', { prod: comprimido, qtd: '1 COMPRIMIDO', passa: 'DEPOIS DO BANHO' });
    out.htmlCompleta = dashEsc57HTML('carrapaticida', 'e8', completa, dia);
    out.htmlMao = dashEsc57HTML('carrapaticida', 'm1', { chave: 'x', valor: 'x', det: { prod: 'x' } }, dia);
    out.celula = dashCelulaComDose(completa);

    // 7: a escolha feita na linha vai para a linha e para a ficha
    dashEsc57HTML('vermifugo', 'v1', copia(ler(L('vermifugo', 'v1'))), dia);
    const nEsc = gravou.length;
    out.escolheu = await dashEsc57Gravar(dia, 'vermifugo', 'v1', 'nome', 'NOME CORRIGIDO');
    for (let i = 0; i < 40 && !/NOME CORRIGIDO/i.test(String(fichas[pelKey(pets.a)].verm_nome)); i++) await new Promise((ok) => setTimeout(ok, 25));
    out.linhaNome = (ler(L('vermifugo', 'v1') + '/det') || {}).nome;
    out.fichaNome = fichas[pelKey(pets.a)].verm_nome;
    out.gravEsc = gravou.length - nEsc;
    // resposta trocada no meio (outra revisão): a escolha não entra
    pôr(L('vermifugo', 'v1') + '/origemVencimento/revisao', 2);
    out.recusada = await dashEsc57Gravar(dia, 'vermifugo', 'v1', 'qtd', 'MEIO COMPRIMIDO');
    out.qtdFicou = (ler(L('vermifugo', 'v1') + '/det') || {}).qtd;
    return out;
  });

  console.log('Autorizou na Zelozinha: ficha na hora, escolhas depois');
  await prova('há produto de carrapaticida na lista para o teste', async () => { assert.ok(r.rotulo, 'lista de produtos vazia'); });
  await prova('sem check-in a ficha não muda', async () => {
    assert.strictEqual(r.semCheckin, false);
    assert.strictEqual(r.semCheckinMarca, true);
  });
  await prova('com check-in, o «autorizou» sem escolhas já dá a data na ficha, sem abrir os Lançamentos do dia', async () => {
    assert.strictEqual(r.comCheckin, true);
    assert.strictEqual(r.marca1.estado, 'aplicado');
    assert.strictEqual(r.ficha1.verm_t, r.dia);
    assert.ok(r.ficha1.verm_p > r.dia, r.ficha1.verm_p);
    assert.strictEqual(typeof r.marca1.detSig, 'string');
  });
  await prova('«quanto» não mexe na ficha; o esquema e o nome que chegam depois regravam a ficha', async () => {
    assert.strictEqual(r.soQtd, false);
    assert.strictEqual(r.regravou, 'aplicou');
    assert.strictEqual(r.gravNoRegravar, 2, 'uma volta e uma gravação');
    assert.strictEqual(r.ficha2.verm_t, r.dia);
    assert.strictEqual(r.ficha2.verm_doses, '2 doses');
    assert.ok(r.ficha2.verm_2a > r.dia, 'a 2ª dose ganhou data');
    assert.ok(/VERMIFUGO TESTE/i.test(String(r.ficha2.verm_nome)), r.ficha2.verm_nome);
    assert.strictEqual(r.marca2.estado, 'aplicado');
    assert.strictEqual(r.deNovo, false, 'sem escolha nova, não grava de novo');
  });
  await prova('carrapaticida sem produto espera o produto e grava quando ele chega', async () => {
    assert.strictEqual(r.semProduto.estado, 'nao-aplicado');
    assert.strictEqual(r.semProduto.motivo, 'produto');
    assert.strictEqual(r.comProduto, 'aplicou');
    assert.strictEqual(r.marcaProduto.estado, 'aplicado');
    assert.strictEqual(r.fichaB.ecto_t, r.dia);
  });
  await prova('a marca de antes desta versão fica como está', async () => {
    assert.strictEqual(r.antiga, false);
    assert.strictEqual(r.antigaGrav, 0);
  });
  await prova('a ficha mexida na Prevenção depois do lançamento não volta, e não tenta de novo a cada minuto', async () => {
    assert.strictEqual(r.e3Aplicou, 'aplicado');
    assert.strictEqual(r.mexida, 'mudou');
    assert.strictEqual(r.mexidaGrav, 0);
    assert.strictEqual(r.mexidaMarca.estado, 'aplicado');
    assert.strictEqual(r.mexidaMarca.detSig, r.mexidaSig);
    assert.strictEqual(r.mexidaDeNovo, false);
  });
  await prova('na linha dos Lançamentos do dia a recepção escolhe o que falta, com «Onde vai passar?»', async () => {
    assert.ok(/Falta escolher:/.test(r.htmlRecepcao), r.htmlRecepcao.slice(0, 300));
    assert.ok(/Onde vai passar\?/.test(r.htmlRecepcao));
    assert.ok(/data-esc57-valor="NO DAY CARE"/.test(r.htmlRecepcao) && /data-esc57-valor="DEPOIS DO BANHO"/.test(r.htmlRecepcao));
    assert.ok(/data-esc57-campo="prod"/.test(r.htmlRecepcao) && /data-esc57-campo="qtd"/.test(r.htmlRecepcao));
    assert.ok(!/data-esc57-campo="onde"/.test(r.htmlRecepcao), 'a origem (bolsa/loja) fica no cartão');
  });
  await prova('a monitora vê o que falta, sem botões', async () => {
    assert.ok(/Falta a recepção escolher:/.test(r.htmlMonitora), r.htmlMonitora);
    assert.ok(!/<button/.test(r.htmlMonitora));
  });
  await prova('completa: a linha diz «Depois do banho» e oferece «mudar escolhas»; a linha à mão não muda', async () => {
    assert.ok(/mudar escolhas/.test(r.htmlCompleta), r.htmlCompleta);
    assert.ok(/DEPOIS DO BANHO/.test(r.celula), r.celula);
    assert.strictEqual(r.htmlMao, '');
  });
  await prova('a escolha feita na linha vai para a linha e para a ficha', async () => {
    assert.strictEqual(r.escolheu, true);
    assert.strictEqual(r.linhaNome, 'NOME CORRIGIDO');
    assert.ok(/NOME CORRIGIDO/i.test(String(r.fichaNome)), r.fichaNome);
    assert.ok(r.gravEsc >= 2, 'a ficha foi regravada');
  });
  await prova('resposta trocada no meio (outra revisão): a escolha não é gravada', async () => {
    assert.strictEqual(r.recusada, false);
    assert.notStrictEqual(r.qtdFicou, 'MEIO COMPRIMIDO');
  });
  await prova('a Zelozinha grava a ficha no «autorizou» e em cada escolha, e mostra «Falta completar as escolhas»', async () => {
    const html = fs.readFileSync(APP, 'utf8');
    assert.ok(/if\(daLinha\(valor\)&&typeof dashPrevFichaUmaLinha==='function'\)salvos\.forEach/.test(html));
    assert.ok(/if\(res\.mudou&&typeof dashPrevFichaUmaLinha==='function'\)\{try\{dashPrevFichaUmaLinha\(c\.dia,l\.item,l\.id\)/.test(html));
    assert.ok(html.includes('Falta completar as escolhas (') && html.includes('+esc57HTML(fila)+emDiaHoje(fila)'));
    assert.ok(html.includes('+dashEsc57HTML(it.k,id,o,__diaDash)+'));
  });
  await prova('sem erro novo na página', async () => { assert.deepStrictEqual(erros.filter((x) => !/prevSecVirar/.test(x)), []); });

  await b.close();
  const total = ok + falhas.length;
  console.log('autorizou-ficha202: ' + ok + ' de ' + total + ' provas passaram' + (falhas.length ? (', ' + falhas.length + ' falharam') : ''));
  if (falhas.length) process.exitCode = 1;
})().catch((e) => { console.error(e); process.exit(1); });

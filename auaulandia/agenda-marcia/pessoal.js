/* ===== Pessoal da Márcia (Adriana, 21/dez/2026) =====
   «Preciso que ela possa colocar compromissos na agenda dela, como Pessoal [...] o que trava a
   marcação de compromissos na agenda dela pela recepção.»
   Um Pessoal é só um intervalo de horário (ou o dia todo), sem descrição. Mora em
   daycare/agenda-marcia/pessoal/<AAAA-MM-DD>/<id>. Quem marca e cancela: a Gestão (Márcia,
   Adriana) e a Diretoria. Quem vê: todo mundo que abre a Agenda Márcia. Enquanto o Pessoal
   está ativo, a recepção não consegue marcar avaliação nem entrevista que comece dentro dele. */
(function (raiz, fabrica) {
  var api = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (raiz) raiz.ZeluzAgendaMarciaPessoal = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var RAIZ = 'daycare/agenda-marcia/pessoal';
  var HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
  function txt(v, n) { return (typeof v === 'string' ? v : '').replace(/\s+/g, ' ').trim().slice(0, n || 120); }
  function diaOk(v) { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v || ''))) return false; var d = new Date(v + 'T12:00:00Z'); return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v; }
  function idOk(v) { return typeof v === 'string' && !!v && v.length <= 60 && !/[.#$\[\]\/]/.test(v); }

  /* Um registro do banco vira item da tela; o que não fecha (hora torta, fim antes do início) fica de fora. */
  function item(dia, id, v) {
    if (!v || typeof v !== 'object' || !idOk(id)) return null;
    var todo = v.diaTodo === true, ini = todo ? '00:00' : txt(v.inicio, 5), fim = todo ? '23:59' : txt(v.fim, 5);
    if (!HORA.test(ini) || !HORA.test(fim) || (!todo && fim <= ini)) return null;
    var c = v.cancelado && typeof v.cancelado === 'object' ? v.cancelado : null;
    return { id: id, dia: dia, tipo: 'pessoal', inicio: ini, fim: fim, diaTodo: todo, quem: txt(v.autorNome, 80), quando: txt(v.quando, 40), cancelado: !!c, canceladoPor: c ? txt(c.quem, 80) : '' };
  }
  function lista(dia, v) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return [];
    return Object.keys(v).map(function (k) { return item(dia, k, v[k]); }).filter(Boolean)
      .sort(function (a, b) { return a.inicio.localeCompare(b.inicio) || a.fim.localeCompare(b.fim); });
  }
  function ativos(itens) { return (Array.isArray(itens) ? itens : []).filter(function (x) { return x && !x.cancelado; }); }
  /* O horário cai dentro de um Pessoal ativo? Começo conta, fim não (12:00 às 13:30 trava 12:00 e 13:29, libera 13:30). */
  function bloqueio(itens, hora) {
    if (!HORA.test(String(hora || ''))) return null;
    return ativos(itens).filter(function (x) { return x.diaTodo || (hora >= x.inicio && hora < x.fim); })[0] || null;
  }
  function rotulo(x) { return x.diaTodo ? 'O dia todo' : x.inicio + ' às ' + x.fim; }
  function mensagemBloqueio(x) {
    return x.diaTodo ? 'Neste dia a Márcia está ocupada (Pessoal, o dia todo). Escolha outro dia.'
      : 'Das ' + x.inicio + ' às ' + x.fim + ' a Márcia está ocupada (Pessoal). Escolha outro horário.';
  }
  /* Agendamentos ativos do dia que caem dentro do intervalo novo (para perguntar antes de marcar por cima). */
  function choques(agendamentos, ini, fim, diaTodo) {
    return (Array.isArray(agendamentos) ? agendamentos : []).filter(function (a) {
      return a && !a.cancelada && !a.remarcacao159 && HORA.test(String(a.hora || '')) && (diaTodo || (a.hora >= ini && a.hora < fim));
    });
  }
  function validar(v) {
    v = v || {}; var todo = v.diaTodo === true, ini = txt(v.inicio, 5), fim = txt(v.fim, 5), e = [];
    if (!todo) {
      if (!HORA.test(ini)) e.push('Informe o início.');
      if (!HORA.test(fim)) e.push('Informe o fim.');
      if (!e.length && fim <= ini) e.push('O fim precisa ser depois do início.');
    }
    return { valido: !e.length, erros: e, valor: todo ? { diaTodo: true, inicio: '00:00', fim: '23:59' } : { diaTodo: false, inicio: ini, fim: fim } };
  }
  function carimbo(agora) {
    var n = typeof agora === 'function' ? agora() : Date.now(), d = new Date(n);
    return { ts: d.getTime(), quando: new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d) };
  }
  function novoId() {
    var c = typeof globalThis !== 'undefined' && globalThis.crypto, s = '';
    if (c && typeof c.getRandomValues === 'function') { var a = new Uint8Array(8); c.getRandomValues(a); s = Array.prototype.map.call(a, function (x) { return x.toString(16).padStart(2, '0'); }).join(''); }
    else s = Math.random().toString(16).slice(2, 18);
    return 'p' + Date.now().toString(36) + s;
  }

  function criar(deps) {
    deps = deps || {}; var db = deps.db, offs = [];
    function pode() { try { return typeof deps.pode === 'function' && deps.pode() === true; } catch (_) { return false; } }
    function podeMarcar() { try { return pode() && typeof deps.podeMarcar === 'function' && deps.podeMarcar() === true; } catch (_) { return false; } }
    function autor() { try { var a = deps.autor(); return a && txt(a.id) && txt(a.nome) ? { id: txt(a.id), nome: txt(a.nome, 80) } : null; } catch (_) { return null; } }
    function observar(dia, cb) {
      if (!diaOk(dia) || !pode() || !db) { cb({ dia: dia, estado: 'falha', itens: [] }); return function () {}; }
      var vivo = true, ref = db.ref(RAIZ + '/' + dia);
      function ok(s) { if (vivo) cb({ dia: dia, estado: 'pronto', itens: lista(dia, s && typeof s.val === 'function' ? s.val() : null) }); }
      function erro() { if (vivo) cb({ dia: dia, estado: 'falha', itens: [] }); }
      cb({ dia: dia, estado: 'carregando', itens: [] });
      try { ref.on('value', ok, erro); } catch (_) { erro(); }
      var off = function () { if (!vivo) return; vivo = false; try { ref.off('value', ok); } catch (_) {} };
      offs.push(off); return off;
    }
    function observarMes(mes, cb) {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(mes || '')) || !pode() || !db) { cb({ mes: mes, estado: 'falha', dias: {} }); return function () {}; }
      var vivo = true, q = null;
      function ok(s) {
        if (!vivo) return; var v = s && typeof s.val === 'function' ? s.val() : null, dias = {};
        if (v && typeof v === 'object') Object.keys(v).forEach(function (d) { if (d.slice(0, 7) === mes && diaOk(d) && ativos(lista(d, v[d])).length) dias[d] = true; });
        cb({ mes: mes, estado: 'pronto', dias: dias });
      }
      function erro() { if (vivo) cb({ mes: mes, estado: 'falha', dias: {} }); }
      try { q = db.ref(RAIZ).orderByKey().startAt(mes + '-01').endAt(mes + '-31'); q.on('value', ok, erro); } catch (_) { erro(); }
      var off = function () { if (!vivo) return; vivo = false; try { if (q) q.off('value', ok); } catch (_) {} };
      offs.push(off); return off;
    }
    /* Lê um dia uma vez (remarcação para outro dia). */
    function consultar(dia) {
      if (!diaOk(dia) || !pode() || !db) return Promise.reject(new Error('SEM_PERMISSAO'));
      return Promise.resolve(db.ref(RAIZ + '/' + dia).once('value')).then(function (s) { return lista(dia, s && typeof s.val === 'function' ? s.val() : null); });
    }
    function marcar(cmd) {
      cmd = cmd || {}; var a = autor(), v = validar(cmd);
      if (!podeMarcar() || !a) return Promise.reject(new Error('SEM_PERMISSAO'));
      if (!diaOk(cmd.dia)) return Promise.reject(new Error('DIA_INVALIDO'));
      if (!v.valido) return Promise.reject(new Error('CAMPOS_INVALIDOS'));
      var id = novoId(), c = carimbo(deps.agora);
      var reg = { diaTodo: v.valor.diaTodo, inicio: v.valor.inicio, fim: v.valor.fim, autorId: a.id, autorNome: a.nome, ts: c.ts, quando: c.quando };
      return Promise.resolve(db.ref(RAIZ + '/' + cmd.dia + '/' + id).set(reg)).then(function () { return item(cmd.dia, id, reg); });
    }
    function cancelar(cmd) {
      cmd = cmd || {}; var a = autor();
      if (!podeMarcar() || !a) return Promise.reject(new Error('SEM_PERMISSAO'));
      if (!diaOk(cmd.dia) || !idOk(cmd.id)) return Promise.reject(new Error('COMANDO_INVALIDO'));
      var c = carimbo(deps.agora);
      return Promise.resolve(db.ref(RAIZ + '/' + cmd.dia + '/' + cmd.id + '/cancelado').set({ quem: a.nome, autorId: a.id, ts: c.ts, quando: c.quando })).then(function () { return { ok: true, id: cmd.id, dia: cmd.dia }; });
    }
    return { observar: observar, observarMes: observarMes, consultar: consultar, marcar: marcar, cancelar: cancelar, podeMarcar: podeMarcar,
      fechar: function () { offs.splice(0).forEach(function (f) { try { f(); } catch (_) {} }); } };
  }
  return { criar: criar, lista: lista, item: item, ativos: ativos, bloqueio: bloqueio, mensagemBloqueio: mensagemBloqueio, choques: choques, validar: validar, rotulo: rotulo, RAIZ: RAIZ };
});

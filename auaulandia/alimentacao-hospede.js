/* Leitura pura da comida do check-in de hotel. Não consulta nem grava banco. */
(function(root,factory){ var api=factory(); if(typeof module==='object'&&module.exports)module.exports=api; if(root)root.ZeluzAlimentacaoHospede=api; })(typeof globalThis!=='undefined'?globalThis:this,function(){
  function texto(v){ return v==null?'':String(v).trim(); }
  function tem(obj,k){ return !!obj && Object.prototype.hasOwnProperty.call(obj,k); }
  // Story 6.131 (item 3): O QUE A TELA NÃO MOSTRA NÃO CONTA. No tipo «Ração» a comida natural fica escondida na tela; no tipo «Comida
  // natural», a ração. O número de uma vez passada ficava gravado ali e saía no Plantão, no PDF e no jantar. Esta é a ÚNICA função que
  // decide isso; quem lê, soma, compara ou grava a comida passa por ela. PURA: nunca muda o que recebeu nem o banco; devolve o mesmo
  // objeto quando não há nada escondido. Só o número some: a refeição marcada, o horário e o complemento ficam (a refeição que só tinha
  // o valor escondido fica marcada e vazia: «quantidade a confirmar»). Tipo vazio ou desconhecido: fica como está.
  function semOutra(r,campo){ if(!r||typeof r!=='object'||!texto(r[campo])) return r; var c=Object.assign({},r); c[campo]=''; return c; }
  function alimDoTipo(alim){
    var a=alim, campo=(a&&a.tipo==='Ração')?'natural':((a&&a.tipo==='Comida natural')?'racao':'');
    if(!campo) return alim;
    var refs=a.refs, mudou=false, out=Object.assign({},a);
    if(refs&&typeof refs==='object'){
      var limpa=function(o){ var n=Array.isArray(o)?[]:{}; Object.keys(o).forEach(function(k){ n[k]=semOutra(o[k],campo); if(n[k]!==o[k]) mudou=true; }); return n; };
      out.refs=Object.assign({},refs);
      if(refs.fixas&&typeof refs.fixas==='object') out.refs.fixas=limpa(refs.fixas);
      if(refs.extras&&typeof refs.extras==='object') out.refs.extras=limpa(refs.extras);
    }
    // Os campos derivados que as telas antigas leem (qtd, racaoRefeicoes, minimo, deficit, comida) seguem o mesmo tipo.
    if(campo==='natural'){ if(a.comida){ out.comida=null; mudou=true; } }
    else if((refs&&refs.fixas)||a.comida){   // a ficha antiga, com uma quantidade só e sem `comida`: o `qtd` é tudo o que se sabe dela
      if(texto(a.qtd)){ out.qtd=''; mudou=true; }
      if(Object.keys(a.racaoRefeicoes||{}).some(function(k){ return a.racaoRefeicoes[k]; })){ out.racaoRefeicoes={cafe:false,almoco:false,jantar:false}; mudou=true; }
      if(parseFloat(a.minimo)>0){ out.minimo=0; out.deficit=(0-(parseFloat(texto(a.trazida).replace(',','.'))||0))||0; mudou=true; }
    }
    return mudou?out:alim;
  }
  function refeicaoDaEstadia(estadia,tipo){
    var e=estadia||{}, a=alimDoTipo(e.ficha&&e.ficha.alim), r=a&&a.refs&&a.refs.fixas&&a.refs.fixas[tipo];
    if(!r || typeof r!=='object') return {estado:'sem-registro',tipo:tipo,origem:'sem-fonte'};
    var ligada=tem(r,'on')?r.on===true:null;
    var q={racao:texto(r.racao),natural:texto(r.natural),extra:texto(r.extra),hora:texto(r.hora)};
    // Regra da Adriana (02/11/2026): número na ração com a Medida em branco é gramas. Texto ou fração continua a conferir.
    var unidade=texto(a.unidade)||(/^\d+(?:[.,]\d+)?$/.test(q.racao)?'gramas':'');
    var base={tipo:tipo,origem:'checkin-hotel',referencia:'ficha.alim.refs.fixas.'+tipo,
      quantidade:q,unidade:unidade,marca:texto(a.marca||a.tipo),
      restricao:texto(a.obs),semRacao:!!(e.alimentacao&&e.alimentacao.sem_racao)};
    if(ligada===false) return Object.assign(base,{estado:'nao-oferecer'});
    if(ligada!==true) return Object.assign(base,{estado:'conferir-refeicao'});
    if(!q.racao&&!q.natural&&!q.extra) return Object.assign(base,{estado:'conferir-quantidade'});
    if(q.racao&&!base.unidade) return Object.assign(base,{estado:'conferir-unidade-racao'});
    return Object.assign(base,{estado:'oferecer'});
  }
  function doCheckinAtivo(portas,hospede,tipo){
    portas=portas||{};
    if(typeof portas.mcrEstadiaDoHosp!=='function'||typeof portas.medAgendaKey!=='function'||typeof portas.zHojeISO!=='function')
      return {estado:'carregando',tipo:tipo,origem:'porta-ausente'};
    var chave=texto(portas.medAgendaKey(hospede||{}));
    if(!chave) return {estado:'conferencia-identidade',tipo:tipo,origem:'chave-ausente'};
    var r=portas.mcrEstadiaDoHosp(chave,portas.EST_TODAS||{},portas.zHojeISO());
    if(!r||!r.id||!r.est) return {estado:'sem-estadia-ativa',tipo:tipo,origem:'mcrEstadiaDoHosp'};
    if(texto(r.est.refKey).toLowerCase()!==chave.toLowerCase())
      return {estado:'conferencia-identidade',tipo:tipo,origem:'mcrEstadiaDoHosp',referencia:chave};
    var out=refeicaoDaEstadia(r.est,tipo); out.estadiaId=texto(r.id); out.refKey=chave; return out;
  }
  function almocoParaCard(plano,fallback){
    if(plano&&plano.origem==='checkin-hotel'){
      var q=plano.quantidade||{};
      var f=fallback||{}, u=texto(plano.unidade);
      function porcaoRacao(v){ return v?(v+(u?' '+u:'')+' de ração'):''; }
      function porcaoNatural(v){ return v?(v+' g de comida natural'):''; }
      var restr=[texto(f.restr),texto(plano.restricao)].filter(Boolean).filter(function(v,i,a){ return a.indexOf(v)===i; }).join(' · ');
      return {alim:plano.estado==='nao-oferecer'?'Não almoça':(plano.marca||'Check-in do hotel'),
        // Nunca supõe gramas: a unidade só aparece quando está na ficha deste check-in.
        quant:plano.semRacao?'':(plano.estado==='conferir-quantidade'?'quantidade a confirmar':[porcaoRacao(q.racao),porcaoNatural(q.natural)].filter(Boolean).join(' + ')),
        extra:q.extra?('Complemento: '+q.extra):'', lento:!!f.lento,
        restr:restr,nao:plano.estado==='nao-oferecer',semRacao:!!plano.semRacao,
        // Os dois separados (Story 6.121): a restrição do cadastro e a observação do check-in desta estadia
        // (como dar, misturas, manias). A tela decide a cor de cada um num ponto só; restr continua juntando.
        restrCadastro:texto(f.restr),obsCheckin:texto(plano.restricao),
        fonte:'checkin-hotel',conferir:plano.estado.indexOf('conferir-')===0};
    }
    if(!fallback) return null;
    // O cadastro antigo é referência clínica, nunca confirmação do check-in desta hospedagem.
    var copia={}; Object.keys(fallback).forEach(function(k){ copia[k]=fallback[k]; }); copia.fonte='cadastro-daycare'; copia.conferirCheckin=true; return copia;
  }
  function almocoAtivo(portas,hospede,fallback){
    return almocoParaCard(doCheckinAtivo(portas,hospede,'almoco'),fallback);
  }
  function almocoDaLinha(portas,linha,fallback){
    portas=portas||{}; linha=linha||{};
    var T=portas.EST_TODAS||{}, id=texto(linha.estadiaId), chave=texto(linha.refKey), est=id?T[id]:null;
    if(est){
      // Não confia em uma linha antiga: o helper real revalida data/status e denuncia duas estadias.
      if(!chave||typeof portas.mcrEstadiaDoHosp!=='function'||typeof portas.zHojeISO!=='function') return {alim:'',quant:'',extra:'',lento:false,restr:'',nao:false,fonte:'conferencia-identidade',conferir:true};
      var checado=portas.mcrEstadiaDoHosp(chave,T,portas.zHojeISO());
      if(!checado||checado.id!==id||checado.est!==est||texto(est.refKey).toLowerCase()!==chave.toLowerCase()) return {alim:'',quant:'',extra:'',lento:false,restr:'',nao:false,fonte:'conferencia-identidade',conferir:true};
      return almocoParaCard(refeicaoDaEstadia(est,'almoco'),fallback);
    }
    // A linha sintética não tem índice numérico de aluno. A referência preservada é suficiente.
    var p={}; Object.keys(portas).forEach(function(k){ p[k]=portas[k]; });
    p.medAgendaKey=function(){ return chave || (typeof portas.medAgendaKey==='function'?portas.medAgendaKey((linha||{}).p||{}):''); };
    return almocoAtivo(p,linha.p||{},fallback);
  }
  function cafeAtivo(portas,hospede){
    var plano=doCheckinAtivo(portas,hospede,'cafe');
    if(plano.origem!=='checkin-hotel') return plano;
    var e=(portas||{}).EST_TODAS&&portas.EST_TODAS[plano.estadiaId], a=e&&e.ficha&&e.ficha.alim, hoje=typeof (portas||{}).zHojeISO==='function'?portas.zHojeISO():'';
    if(!e||!a||!hoje) return Object.assign(plano,{estado:'conferir-dia'});
    var entra=String(e.entrada||'')===hoje, sai=String(e.saida||'')===hoje;
    if(!entra&&!sai) return plano;
    var deEntrada=a.entrada&&a.entrada.cafe, deSaida=a.saida&&a.saida.cafe;
    if((entra&&!a.entrada)||(sai&&!a.saida)) return Object.assign(plano,{estado:'conferir-dia'});
    if((entra&&deEntrada===true)||(sai&&deSaida===true)) return plano;
    return Object.assign(plano,{estado:'nao-oferecer-no-dia'});
  }
  return {alimDoTipo:alimDoTipo,refeicaoDaEstadia:refeicaoDaEstadia,doCheckinAtivo:doCheckinAtivo,almocoParaCard:almocoParaCard,almocoAtivo:almocoAtivo,almocoDaLinha:almocoDaLinha,cafeAtivo:cafeAtivo};
});

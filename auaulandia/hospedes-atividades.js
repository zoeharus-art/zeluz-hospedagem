/* Núcleo puro do patch de hóspedes nas atividades. Sem DOM, DB ou escrita. */
(function(root,factory){ var api=factory(); if(typeof module==='object'&&module.exports)module.exports=api; if(root)root.ZeluzHospedesAtividades=api; })(typeof globalThis!=='undefined'?globalThis:this,function(){
  function s(v){ return typeof v==='string'?v.trim():''; }
  function iso(v){
    v=s(v); if(!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
    var p=v.split('-'), d=new Date(Number(p[0]),Number(p[1])-1,Number(p[2]));
    return d.getFullYear()===Number(p[0]) && d.getMonth()===Number(p[1])-1 && d.getDate()===Number(p[2]);
  }
  function cobre(e,dia){
    e=e||{};
    if(String(e.status||'ativa')!=='ativa' || !iso(dia)) return false;
    var ent=s(e.entrada), sai=s(e.saida);
    if(!iso(ent) || ent>dia) return false;
    if(sai && !iso(sai)) return false;
    return !sai || sai>=dia; // a saída só exclui depois de efetivada; no dia dela ainda está na casa
  }
  function chaveEstadia(id,e,dcKey){ return s(e.refKey)||('estadia:'+s(id))||dcKey(e.nome,e.tutor); }
  // Story 6.130: a refKey é a identidade; o NOME confere (o da lista ou o de hoje no cadastro). O tutor não separa
  // mais: a lista diz «Ana» e a estadia, «Ana Teste de Souza» (era a segunda FILHOt igual na tela).
  function nomeConfere(nome,p,dcKey,pelNome){
    if(!s(nome)) return true;
    var alvo=s(dcKey(nome,'')), atual='';
    if(typeof pelNome==='function') try{ atual=s(pelNome(p)); }catch(x){ atual=''; } // sem o nome do cadastro, vale o da lista
    return s(dcKey(p.n,''))===alvo || (!!atual && s(dcKey(atual,''))===alvo);
  }
  function acharFicha(e,refKey,peludinhos,pelKey,dcKey,pelNome,soTutorIgual){
    var P=Array.isArray(peludinhos)?peludinhos:[], alvo=dcKey(e.nome,e.tutor);
    var porRef=P.filter(function(p){ return s(pelKey(p))===refKey; });
    if(porRef.length>1) return {p:null,conferencia:'refkey-ambigua'};
    if(porRef.length===1){
      // soTutorIgual (só a fila da Zelozinha usa; Adriana, 29/12/2026): a regra de antes da 6.130, nome E tutor iguais aos da lista
      if(soTutorIgual?(s(e.nome)&&s(e.tutor)&&s(dcKey(porRef[0].n,porRef[0].tutor))!==alvo):!nomeConfere(e.nome,porRef[0],dcKey,pelNome))
        return {p:null,conferencia:'identidade-divergente'};
      return {p:porRef[0],conferencia:''};
    }
    var exata=P.filter(function(p){ return s(dcKey(p.n,p.tutor))===alvo; });
    return exata.length===1?{p:exata[0],conferencia:''}:{p:null,conferencia:exata.length?'chave-ambigua':''};
  }
  // Story 6.130: a chave que a estadia usava antes de se ligar à ficha (nome e tutor escritos nela). As marcas do dia
  // podem estar lá. Só vai adiante se não for a chave de outra ficha nem de outro hóspede: marca de um xará nunca é do outro.
  function chaveAntiga(e,p,deFicha,dcKey){
    if(!p||!s(e.nome)||!s(e.tutor)) return '';
    var k=s(dcKey(e.nome,e.tutor));
    if(!k||k===s(dcKey(p.n,p.tutor))) return '';
    return deFicha(k)?'':k;
  }
  function chavesDasFichas(peludinhos,dcKey){
    var m=null; // uma volta só por leitura, e só quando algum hóspede precisa
    return function(k){ if(!m){ m={}; (Array.isArray(peludinhos)?peludinhos:[]).forEach(function(x){ m[s(dcKey(x.n,x.tutor))]=true; }); } return m[k]===true; };
  }
  function soChaveSegura(itens,dcKey){
    itens.forEach(function(o){
      if(!o.chaveEstadia) return;
      var minha=s(dcKey(o.p.n,o.p.tutor));
      var outro=itens.some(function(x){ return x!==o && s(dcKey(x.p.n,x.p.tutor))!==minha && x.chaves.indexOf(o.chaveEstadia)>=0; });
      if(outro) o.repetida=true;
    });
    itens.forEach(function(o){ if(o.repetida) delete o.chaveEstadia; delete o.repetida; delete o.chaves; });
  }
  function listar(entrada){
    entrada=entrada||{};
    if(entrada.pronto!==true) return {pronto:false,itens:[]};
    var dia=s(entrada.dia), T=entrada.estadias||{}, pel=entrada.peludinhos||[];
    var dcKey=entrada.dcKey, pelKey=entrada.pelKey;
    if(!iso(dia)||typeof dcKey!=='function'||typeof pelKey!=='function') return {pronto:false,itens:[]};
    var vistos={}, out=[], deFicha=chavesDasFichas(pel,dcKey);
    Object.keys(T).forEach(function(id){
      var e=T[id]||{}; if(!cobre(e,dia)) return;
      var ref=chaveEstadia(id,e,dcKey); if(vistos[ref]) return; vistos[ref]=true;
      var achou=acharFicha(e,s(e.refKey),pel,pelKey,dcKey,entrada.pelNome,entrada.soTutorIgual===true), p=achou.p;
      // Sem ficha, a referência da estadia é preservada. Nenhum casamento por nome isolado.
      var item={p:p||{n:s(e.nome),tutor:s(e.tutor),raca:s(e.raca),freq:'hospede',dias:[]},
        i:p?pel.indexOf(p):('hosp'+ref), hospede:true, refKey:ref, estadiaId:s(id), conferencia:achou.conferencia};
      var antiga=chaveAntiga(e,p,deFicha,dcKey); if(antiga) item.chaveEstadia=antiga;
      item.chaves=[s(dcKey(item.p.n,item.p.tutor)),s(dcKey(e.nome,e.tutor))];
      out.push(item);
    });
    soChaveSegura(out,dcKey);
    return {pronto:true,itens:out};
  }
  // Story 6.130: qual das duas marcas vale (a da chave da ficha ou a da antiga). A de quem comeu mais; «veio» vence «faltou».
  var PESO_MARCA={tudo:5,comeu:5,feito:5,veio:5,metade:4,nao:3,na:2,faltou:1};
  function marcaQueVale(nova,antiga){
    function peso(v){ return PESO_MARCA[s(v&&typeof v==='object'?(v.estado||v.valor):v)]||0; }
    if(!nova) return antiga||nova;
    return peso(antiga)>peso(nova)?antiga:nova;
  }
  // Story 6.130: a diária avulsa guarda o tutor inteiro, como a estadia: era a mesma linha do hóspede e continua sendo uma só.
  function unirAvulsa(base,o,dcKey){
    var i=-1; if(!o.chaveEstadia) return;
    base.forEach(function(x,n){ if(typeof x.i!=='number' && s(dcKey(x.p.n,x.p.tutor))===o.chaveEstadia) i=n; });
    if(i<0) return;
    var k=s(dcKey(o.p.n,o.p.tutor)), dele=base.filter(function(x){ return s(dcKey(x.p.n,x.p.tutor))===k; })[0];
    if(dele){ dele.avulso=base[i].avulso; base.splice(i,1); }
    else { base[i].p=o.p; base[i].i=o.i; }
  }
  function juntar(turma, entrada){
    var base=Array.isArray(turma)?turma.slice():[], L=listar(entrada);
    if(!L.pronto) return {pronto:false,itens:base};
    var dcKey=entrada.dcKey, vistos={};
    L.itens.forEach(function(o){ unirAvulsa(base,o,dcKey); });
    base.forEach(function(o){ vistos[dcKey(o.p.n,o.p.tutor)]=true; });
    L.itens.forEach(function(o){
      var k=dcKey(o.p.n,o.p.tutor);
      if(vistos[k]){
        // O aluno fixo continua sendo a mesma linha, mas a hospedagem precisa sobreviver ao
        // filtro de presença/banho das 11h.
        base.forEach(function(x){ if(dcKey(x.p.n,x.p.tutor)===k){ x.hospede=true; x.refKey=o.refKey; x.estadiaId=o.estadiaId; if(o.chaveEstadia) x.chaveEstadia=o.chaveEstadia; } });
        return;
      }
      vistos[k]=true; base.push(o);
    });
    return {pronto:true,itens:base};
  }
  function aplicarNaTurma(base, entrada){
    var j=juntar(base,entrada);
    if(j.pronto) base.splice.apply(base,[0,base.length].concat(j.itens));
    return {pronto:j.pronto,itens:base};
  }
  return {estadiaCobreDia:cobre,listarHospedesAtivos:listar,juntarTurma:juntar,aplicarNaTurma:aplicarNaTurma,marcaQueVale:marcaQueVale,nomeConfere:nomeConfere};
});

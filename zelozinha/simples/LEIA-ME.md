# Zelozinha simples

Pedido da Adriana (29/10/2026): «Quero que a zelozinha entre no app da forma mais simples possível, para mandar essas mensagens. Com menos gasto de tudo, e da forma mais tranquila, mandando mensagem devagar como se fosse um humano.»

## Como funciona

1. **A fila nasce no check-in.** Quando o check-in do corpo é salvo, o app confere o que o FILHOt tem devendo hoje e ainda sem resposta. Depois monta a mensagem com o texto aprovado (`mensagem-unica41`, sem mudar uma letra) e grava **um** item em `daycare/zelozinha-fila/<dia>/<dcKey>`. O item que já existe nunca é sobrescrito.
2. **O serviço só envia.** De segunda a sexta, das 7h às 13h (São Paulo), ele pega o item «pronto» mais antigo (que já esperou 10 minutos, ver «Espera» abaixo) e mostra «digitando…» por 4 a 9 segundos antes de enviar. Depois espera de 3 a 7 minutos, sorteados, até o próximo.
3. **Cada item tem o seu estado:**
   - `pronto`: está na fila.
   - `enviando`: está saindo agora.
   - `enviado`: saiu.
   - `conferir`: o WhatsApp não confirmou. Só esse item para; o resto segue.
   - `falhou`: o WhatsApp recusou, ou o telefone não tem WhatsApp.
   - `cancelado`: o FILHOt saiu antes do envio.
4. **Sinal de vida.** A cada 2 minutos, o serviço grava em `daycare/zelozinha-saude/vps` a hora e o estado do WhatsApp. Sem sinal por mais de 5 minutos, a tela mostra a faixa vermelha «Zelozinha parada».
5. **Pausa.** O botão da tela grava em `daycare/zelozinha-controle/estado`, e quem pode usar é a Diretoria ou a Supervisão. O serviço respeita a pausa no próximo passo.
6. **Depois do envio, é humano.** Os botões dos cartões continuam os mesmos.

O serviço não escolhe quem recebe: isso nasce no app. Ele também **não confia na fila**. Antes de cada envio, confere no banco cinco coisas:
- o item está na chave do FILHOt, e essa chave sai da chave da ficha (a mesma regra do app);
- o nome do FILHOt é o da ficha;
- o FILHOt tem check-in hoje, ou está hospedado: o item traz a estadia que cobre o dia (`presenca`, desde `simples-8`);
- o telefone é o do tutor principal da ficha;
- o texto é exatamente o texto aprovado para aqueles cuidados, remontado pelo próprio serviço.

Se algo não bater, nada sai e o item fica «Não enviada». Assim, nem quem consegue gravar no banco faz o WhatsApp da Zêluz mandar outra coisa ou para outra pessoa. Se o FILHOt já saiu, o envio é cancelado. O serviço grava só o estado do item e o sinal de vida.

## Regras que continuam

- Vacina só entra na mensagem nos dias da veterinária: segunda, terça, quarta e sexta (30/10/2026, pela agenda, sem confirmação diária). Na quinta e no sábado, ou com um registro do dia dizendo que ela não veio, a mensagem sai com os outros cuidados, e a vacina aparece no cartão como contato humano.
- A troca da escova fica com a equipe.
- Ficha com `comunicacaoZelozinha.modo: humano` não entra na fila.
- Quem recebe é o tutor principal da ficha (Tutor 1 ou Tutor 2), com o telefone dele. Sem telefone, o check-in avisa a recepção.
- Na dúvida, o item vai para Conferir. Nada é reenviado sozinho, nem depois de um reinício.

**Irmãos (30/10/2026):** «tutor dono de dois peludinhos, sempre se tiver coisa junta mandar juntos, na mesma mensagem». Quando chega a vez de um FILHOt, os outros «prontos» do mesmo dia para o mesmo telefone saem na mesma mensagem, até cinco, com o texto aprovado para irmãos (`mensagem-irmaos.js`). Cada um é conferido antes, como sempre; quem não confere ou já saiu fica de fora. Todos os cartões ficam «ENVIADA», e «Ver mensagem» mostra o texto que saiu (`textoEnviado`). O irmão que entra na fila depois que a mensagem saiu recebe uma mensagem separada.

**Espera de 10 minutos (04/11/2026):** dois irmãos fizeram check-in com 26 segundos de diferença, a fila estava vazia e saíram duas mensagens. Agora só sai quem está na fila há 10 minutos (`esperaIrmaosMs`, ajustável em `simples` no arquivo de configuração), e os irmãos «prontos» entram na mesma mensagem sem esperar. Quem entra depois das 12h50 não espera, para não ficar preso até o dia seguinte, e item sem hora de criação sai sem esperar.

**Só o primeiro nome do tutor (10/11/2026, `simples-6`):** toda mensagem chama o tutor pelo primeiro nome da ficha («Fulana Fictícia» → «Fulana»; corta no espaço, na barra e na vírgula). O app monta o texto assim (`ZelozinhaSimples.primeiroNome`) e o serviço confere com a mesma regra (`primeiroNome` em `nucleo.js`), inclusive no texto dos irmãos e no aviso do plano. A fila continua guardando o nome inteiro da ficha em `tutor`. Texto com sobrenome na fila não sai.

**Cuidado já em dia não sai (11/11/2026, `simples-9`):** a fila guarda o vencimento que o aparelho do check-in viu. Antes de enviar, o serviço relê a ficha: se o mesmo cuidado já tem vencimento depois desse (foi lançado depois que a fila foi montada), o item vira «cancelado» com o motivo, e nada sai (`cuidadosJaEmDia` em `nucleo.js`). O app faz a mesma conta no check-in, com a ficha lida do banco na hora.

**Plano com cuidados incluídos (05/11/2026; cuidados pagos com doses desde 09/11/2026, `simples-5`):** a família que paga cuidados junto com o plano não recebe pergunta por eles, só o aviso, e só no dia em que o FILHOt vem (vence 05, vem 06: dá e avisa em 06; se não vier, não avisa nada). O que vale é o que foi marcado na ficha › aba Plano › «Cuidados pagos junto com o plano»: `daycare/cadastro/<chave>/plano_cuidados/<início do plano> = { fim, itens: { verm_p: 2, ... } }`, com o período do plano e a quantidade de doses (1 a 6). A 2ª dose do vermífugo gasta do vermífugo. No check-in, o app gasta a dose do dia numa transação em `plano_usos/<cuidado>/<dia>` (vários aparelhos ao mesmo tempo não gastam duas, e o check-in repetido no dia não gasta de novo) e põe o aviso na fila na chave `<dcKey>~plano`, com `tipo: "plano"` e o texto de `aviso-plano.js`: «Oi, {tutor}, tudo bem? Hoje {o/a} {nome} recebe aqui {cuidado}, conforme fechado no plano. Qualquer novidade, a gente conta. 💛». O que não foi pago, já gastou as doses ou está fora do período vai na pergunta de sempre, na chave `<dcKey>`: nesse dia a família recebe duas mensagens. A chave antiga `cuidadosNoPlano` não decide mais nada; a aba da Zelozinha só mostra quem ainda precisa ser marcado na ficha. O serviço não confia na fila: antes de enviar o aviso, confere na ficha lida do banco que cada cuidado está pago no plano que vale no dia e que a dose do dia está gasta (senão, «Não enviada»). Ele trata o aviso como os outros itens, com três diferenças: (1) remonta o texto com `aviso-plano.js`, e não com `mensagem-unica41`; (2) aviso só sai junto com outro aviso do mesmo telefone (irmãos recebem um aviso só); (3) pergunta e aviso nunca saem na mesma mensagem. O texto de `mensagem-unica41` não mudou nenhuma letra.

**Cobrança do «Vai fazer em casa» (pedido de 17/11/2026, textos aprovados em 19/11/2026, `simples-7`):** «Se tiver ainda pendente no próximo dia, a Zelozinha precisa mandar mensagem». Quando a questão da aba «Sem finalização» está aberta em «Vai fazer em casa», a Zelozinha manda uma cobrança no próximo dia em que o FILHOt volta à Zêluz, depois do check-in. O app põe o item na fila, na chave `<dcKey>~cobranca`, com `tipo: "cobranca"`, um cuidado só e `origem: {dia, itemK}`, que é a questão de origem. O texto vem de `cobranca-casa.js` e leva o primeiro nome do tutor e do FILHOt, vai formatado em linhas e com emojis leves (💛 🐾, pedido de 19/11/2026) e nunca diz «em casa». Para vermífugo, carrapaticida e coleira, o texto pergunta o produto e a data e oferece fazer hoje. Para vacina, pede a foto do cartão assinado pelo médico-veterinário e oferece agendar.

**Hospedados sem o check-in do dia (pedido de 28/11/2026, `simples-8`):** «Se eles estão hospedados conosco, mesmo que não passem pelo check-in, tem que entrar em contato com o tutor se tiver vencendo algo deles. Eles terão o check-in feito no dia de entrada na hospedagem.» De segunda a sexta, a fila que se completa sozinha também põe na fila quem tem estadia ativa no dia (`auaulandia/estadias`, entrada até hoje e saída de hoje em diante ou em aberto) e não fez o check-in do corpo hoje. O item leva `presenca: {tipo: "hospedagem", estadia, entrada, saida}`. A identidade do serviço não lê as estadias, então o serviço confere as datas da própria `presenca` no lugar do check-in. O telefone do tutor principal, a ficha e o texto aprovado continuam conferidos com o banco. Sem check-in e sem `presenca` válida, nada sai.

Regras do app (ligação da aba «Sem finalização»):
- Só entra na fila de segunda a sexta.
- A ficha precisa confirmar que o cuidado ainda vence; na dúvida, não cobra.
- Cada questão é cobrada uma vez. A cobrança que saiu, ficou em Conferir ou foi recusada não se repete. A que não chegou a sair (o FILHOt saiu antes, ou ela ficou na fila depois das 13h) volta na próxima vinda.
- Um FILHOt recebe no máximo uma cobrança por dia.
- Se a questão fecha antes do envio, a cobrança «pronta» sai da fila.

O serviço trata a cobrança como os outros itens, com três diferenças:
1. Remonta o texto com `cobranca-casa.js` e o confere.
2. Recusa a cobrança que não vem de uma questão de um dia anterior.
3. A cobrança sai sempre sozinha: nunca vai junto com irmãos nem com a pergunta do dia.

O cartão da aba «Sem finalização» mostra o estado: espera a próxima vinda, na fila de hoje, cobrou (com o texto), não saiu ou recusada. O texto de `mensagem-unica41` não mudou nenhuma letra.

**A fila se completa sozinha (30/10/2026):** além do check-in, todo aparelho logado olha os check-ins do dia e põe na fila quem tem check-in e cuidado vencendo e ainda não está nela. Gravar é «só se não existir», então nada se duplica.

## Arquivos

| Arquivo | O que é |
|---|---|
| `nucleo.js` | As decisões, sem rede e sem banco: horário, intervalo, próximo da fila e leitura das respostas do WhatsApp |
| `zelozinha.js` | O serviço: escuta a fila e a pausa, confere, envia, marca e dá sinal de vida |
| `mensagem-unica41.js` | Cópia idêntica do texto aprovado que está no app. A prova falha se as duas ficarem diferentes |
| `mensagem-irmaos.js` | O texto aprovado para irmãos do mesmo tutor, também idêntico ao do app (`<script id="mensagem-irmaos">`) |
| `aviso-plano.js` | O aviso do plano com cuidados incluídos (abaixo), idêntico ao do app (`<script id="aviso-plano">`). A prova falha se as duas cópias ficarem diferentes |
| `cobranca-casa.js` | A cobrança do «Vai fazer em casa», idêntica à do app (`<script id="cobranca-casa">`). A prova falha se as duas cópias ficarem diferentes |
| `package.json` | Uma dependência só: `firebase-admin` 14.5.0 |
| `zelozinha.service` | A unidade do systemd |

No app, a parte da fila e da tela é o bloco `<script id="zelozinha-simples">` do `auaulandia/index.html`.

A prova é `node tests/zelozinha-simples166.test.js`, que o GitHub também roda pela `zelozinha/provas/simples166.test.js`. Ela não usa rede nem banco e só tem dado inventado.

## Instalar na VPS (só com o OK da Adriana, fora da janela de envio)

A configuração já existe na VPS e não muda: `/etc/zeluz-piloto/automatico80.json`, com o endereço do banco, a identidade técnica e o acesso ao WhatsApp. O serviço lê esse arquivo como está. Nenhum segredo entra no projeto.

1. Copie a pasta `zelozinha/simples/` para `/opt/zelozinha/`.
2. Em `/opt/zelozinha`, rode `npm install --omit=dev`.
3. Copie a unidade: `cp /opt/zelozinha/zelozinha.service /etc/systemd/system/`. Depois rode `systemctl daemon-reload` e `systemctl enable --now zelozinha`.
4. Confira com `journalctl -u zelozinha -n 20`. Tem de aparecer `{"ok":true,"zelozinha":"simples-9",…}`.
5. A tela da Zelozinha deve mostrar «WhatsApp conectado», sem a faixa vermelha.
6. O webhook da instância do WhatsApp ainda aponta para a ponte antiga, que foi desligada. Desligue esse webhook, porque o serviço novo não usa eventos de entrada.

**Parar numa emergência:** use o botão «Pausar Zelozinha» na tela, ou `systemctl stop zelozinha`. Parar não apaga nada: a fila fica no banco.

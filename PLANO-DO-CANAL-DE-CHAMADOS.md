# O canal de chamados e a liberação de acesso — o pedido, a campainha e a porta

> **O que este documento é.** A proposta da frente **L17** do `PLANEJAMENTO-LASTRO.md` — o botão
> «Abrir chamado», a fila no painel da raiz, e a **liberação de um aparelho por link pessoal**.
> Nasceu de uma pergunta minha sobre a Fase 0a («o que acontece quando a lista de IPs de uma escola
> está vazia?»), e a resposta dela trouxe o desenho inteiro — incluindo **uma correcção que invalidou
> metade do que eu tinha escrito**.
>
> **O que este documento não é.** Não é código, não é cronograma, e não decide nada sozinho. As
> decisões abertas estão na §10, e são dela.

---

## 0. A correcção que abriu este plano — 09/12/2026

A versão anterior da frente L17, escrita horas antes, punha **o chamado a transportar o IP** de quem
o abria, com uma frase que parecia elegante: *«o pedido é a autorização da captura»*. Parecia
economia: um canal, um dado, nenhum registo a manter.

**Estava errada, e o erro é fatal.** A Fase 0a fecha o endereço de cada escola a uma lista de IPs.
Quem está fora da lista **não abre a página** — portanto **não abre o chamado**. A campainha ficava
do lado de fora da porta, e a porta é que estava trancada. Não era um pormenor de implementação: era
a razão de ser da frente a apontar para o lado errado.

Palavras dela, que resolveram isto em duas frases:

> *«A gente realmente não precisa capturar o IP de quem está a pedir, quem é professor ou direção. A
> gente não precisa saber de nada disso. A gente vai usar o mesmo mecanismo que já temos pensado, né,
> para solucionar esse problema quando a gente quer disparar para aluno. […] É o que a gente já usa
> com o consultor, né, quando vai atender uma escola para ser uma nova cliente. E aí ele disponibiliza
> um link com token. A gente vai fazer a mesma coisa.»*

**E a consequência de desenho, que é a espinha deste plano:** são **duas coisas**, e nunca foram uma.

---

## 1. Duas coisas, e a diferença entre elas

| | **o chamado** | **a liberação de acesso** |
|:--|:--|:--|
| **para que serve** | a escola pede **qualquer coisa**: uma falha, uma dúvida, uma impressão errada, mais um aparelho | autorizar **um aparelho** a abrir a escola |
| **de onde se abre** | de dentro, na rede já autorizada | **de fora**, por um **link pessoal** que ela manda |
| **o que leva** | o tipo, o texto, a escola, a hora | o nome, o e-mail e o telefone da pessoa; o **link** com token |
| **o que se captura** | **nada de rede.** Nada de IP | o IP e a rede **do aparelho que clicou** |
| **quando se captura** | nunca | **no instante em que o link é aberto** |
| **onde vive** | `padd/<escola>/chamados` | `padd/<escola>/acessos` |
| **quem responde** | ela, na fila do painel da raiz | o próprio sistema, sozinho |

**A regra que sai da tabela e vale a pena dizer em voz alta:** *o chamado não sabe de rede; a
liberação não sabe de conversa.* Um chamado com IP seria vigilância sem propósito; uma liberação com
fila humana seria uma porta que só abre quando alguém está acordado.

---

## 2. O chamado — o que a escola vê

**O botão.** Na linha do título **«A escola»**, na **extremidade direita**, na mesma linha —
palavras dela: *«Pode ficar na mesma linha do título A escola do lado direito, na extremidade oposta,
né, do lado direito, abrir chamado.»*

**O caminho.** *«Clicou ali, leva pra um outro caminho.»* Um endereço próprio,
`/bastidores/estudio/chamados/novo`, e não um painel que abre por cima da secção. A razão é a mesma
que fez a página do PO e a do plano nascerem em caminho próprio: **um formulário que substitui a
página inteira pode ser guardado, reaberto e citado**; uma gaveta que abre por cima, não.

**O formulário — três campos, e nenhum deles é livre por omissão:**

| campo | obrigatório | porquê |
|:--|:--|:--|
| **tipo** | sim | é ele que decide a fila, e é o que ela escolhe primeiro para saber o que está a ler |
| **mensagem** | sim | o que aconteceu, escrito por quem viu |
| **a página onde aconteceu** | não, e vem preenchida | o endereço de onde o botão foi tocado, para o chamado dizer onde doeu |

**Os tipos, na língua de quem usa o sistema** — e é ela quem fecha a lista:

- **Não consigo entrar** — a página não abre, ou pede senha e não aceita
- **Uma falha** — algo apareceu errado, ou não respondeu
- **Mais um aparelho** — um professor ou um aluno precisa de entrar de outro telemóvel
- **Uma dúvida** — como se faz isto
- **Outra coisa** — e aí o texto é que manda

**A imagem não entra aqui, e é decisão dela:** *«Nós não temos imagem, não usamos imagem. […] o
sistema não vai trabalhar com imagem. Não tem nenhuma imagem no sistema.»* O que o painel mostra é o
**alerta** e **os links** — para o e-mail e para o WhatsApp, que já sabem transportar imagem. **A
imagem viaja fora do sistema**, pelos canais que a sabem levar, e nunca é guardada aqui.

---

## 3. O que chega ao painel da raiz

*«A mensagem vai chegar lá no meu painel raiz. E aí tem ali a mensagem, ela tem que ser instantânea.
E também vai para o meu WhatsApp, né, esse chamado. E aí vai ter uma fila, se tiver muito chamado
para atender, aí entra numa fila.»*

**A fila, com os cinco estados.** E «virou tarefa» é um estado, não uma nota:

| estado | o que quer dizer | o que se faz |
|:--|:--|:--|
| **aberto** | chegou, e ninguém lhe tocou | aparece no topo |
| **em atendimento** | ela pegou | sai do topo, fica na lista |
| **aguardando terceiros** | depende de quem não é desta casa — a escola, um fornecedor, a Meta | fica com a data de quando se pode voltar a olhar |
| **virou tarefa** | deixou de ser pedido e passou a ser obra | muda de fila, e o registo é o mesmo |
| **resolvido** | fechado | com **a frase do que se fez**, que é o que um ano depois se lê |

**O alerta, e o que ele contém.** Não a mensagem inteira: **o aviso e os links**. É o que ela pediu:
*«no meu painel chega só o alerta, não chega a mensagem completa, a mensagem vai para o e-mail onde dá
para enviar sim imagem. E o WhatsApp que também dá para enviar imagem.»*

**E o «instantâneo» — a pergunta que fica aberta e é dela.** O painel da raiz não tem hoje **nenhum
canal aberto** com o servidor. Há duas maneiras, e as duas são honestas:

| caminho | como funciona | o que custa |
|:--|:--|:--|
| **sondagem** | o painel pergunta de 10 em 10 segundos, e mostra o que mudou | uma requisição cada 10 s enquanto a aba estiver aberta; no KV isso é leitura barata, mas não é zero |
| **streaming** | o Worker mantém a resposta aberta e empurra | o Worker passa a ter ligações longas, e a Cloudflare cobra **tempo de CPU** por ligação aberta — é a solução mais bonita e a mais cara |

**A recomendação é a sondagem**, e por uma razão que não é a do custo: **a fila não é um chat**. Um
chamado que aparece com dez segundos de atraso é indistinguível de um instantâneo para quem está a
trabalhar noutra coisa. O streaming só se justifica quando o atraso muda a decisão — e aqui não muda.

**O WhatsApp chega por fora do sistema.** A API da Meta (a **Fase D** do `PLANO-DOS-RELATORIOS.md`)
manda a mensagem; o painel guarda **o link para ela**, e não uma cópia.

---

## 4. A liberação — o link pessoal

**A história, em cinco actos, e é a dela:**

1. **Alguém pede.** Por telefone, por e-mail, por WhatsApp, ou pelo botão — tanto faz. *«Quando pedem
   para mim para abrir acesso para alguém usar, eu vou pedir o e-mail, tenho que colocar
   obrigatoriamente o contato dessa pessoa, né, o e-mail e o telefone, o nome completo da pessoa.»*
2. **Ela pede os três dados**, e são obrigatórios: **nome completo, e-mail, telefone.**
3. **Ela gera o link**, e o link aparece **uma vez só** — com um «Copiar».
4. **Ela manda o link** ao e-mail e/ou ao WhatsApp da pessoa.
5. **A pessoa clica — no aparelho que vai usar.** Nesse instante o sistema lê o IP e a rede **daquele
   aparelho**, e autoriza **aquele**.

**O passo 5 é a decisão inteira, e ela disse-a com a clareza de quem já viu o problema:**
*«mas tem que ser pelo dispositivo que ela vai usar, né? Isso tem que ficar bem claro.»*

**Porque é que isto é melhor do que qualquer alternativa:**
- **não precisa de log de acessos** — não há histórico de quem andou onde;
- **não precisa de saber quem é** — a pessoa identifica-se ao clicar, não ao pedir;
- **não guarda IP de quem nunca autorizou nada** — o IP só existe no instante em que alguém o oferece
  ao sistema, e essa oferta **é** o pedido;
- e **um IP por link**, portanto um link perdido não abre a escola a uma rede inteira.

**O mecanismo é o que já existe**, e não se inventa nenhum:

| peça | onde está hoje | o que faz |
|:--|:--|:--|
| `segredo.novoToken()` | `motor/nucleo/segredo.js` | 32 hex, CSPRNG do runtime — nunca `Math.random` |
| `segredo.hashDoToken(âmbito, token)` | idem | **o KV guarda só o hash**; o token não se recupera |
| `segredo.validadeDe(agora, dias)` | idem | o prazo, em instante ISO |
| o âmbito dentro do hash | idem | impede que um token de um uso sirva noutro |

**Três âmbitos existem** (`convite`, `acesso`, `visita`). A liberação pede o **quarto**:
**`liberacao`**. E é o âmbito que faz a separação ser real, e não uma convenção: um token de visita
não confere num registo de liberação, porque o texto hasheado é diferente.

**O registo de um acesso**, em `padd/<escola>/acessos`:

```json
{
  "id": "acesso-2026-12-09T21-40-00",
  "pessoa": { "nome": "…", "email": "…", "telefone": "…" },
  "tokenHash": "…",
  "criadoEm": "2026-12-09T21:40:00.000Z",
  "expiraEm":  "2026-12-16T21:40:00.000Z",
  "abertoEm":  null,
  "redeDoAcesso": null,
  "revogadoEm": null,
  "historico": [{ "em": "…", "o": "criado" }]
}
```

**O prazo: sete dias.** Não trinta, que é o da visita. A diferença não é arbitrária: uma visita tem
de durar o tempo de a escola decidir; um link de acesso dura o tempo de uma pessoa clicar no
WhatsApp que acabou de receber. **Sete dias é folga larga para isso e curto para um link esquecido
num telefone emprestado.**

**O que acontece quando o link é aberto:**

1. o token é procurado pelo **hash** na lista daquela escola;
2. não achado → **404**, sem dizer se o token existe noutro sítio;
3. achado mas **expirado** → uma página que diz *«este link expirou — peça outro à escola»*, e o
   registo ganha o elo;
4. achado e **já aberto** → a página diz **quando** e **de que rede** foi aberto, e oferece o pedido
   de um novo — **um link, um aparelho**, e abrir duas vezes não acrescenta uma vaga;
5. achado, válido e não aberto → **autoriza o IP do pedido** e grava `abertoEm` + `redeDoAcesso`.

**E o que a pessoa vê nesse instante** — três linhas, e nenhuma delas é técnica:

> **Acesso liberado.**
> Este aparelho já pode abrir o Sistema Lastro.
> Se um dia precisar de entrar de outro aparelho, peça um link novo à escola.

---

## 5. A conta dos aparelhos

A decisão de 09/12 foi: **quatro dispositivos** por aluno, e **qualquer um** dentro da rede da
escola. A liberação de um aparelho **é uma vaga**, e não a lista inteira.

**Portanto a mesma lista serve duas portas**, e é isso que faz o desenho não duplicar:

| quem entra | por onde | o que conta como vaga |
|:--|:--|:--|
| **a escola** (direção, professores, estúdio) | a rede da escola, ou um IP liberado | **nenhuma** — a rede da escola é a casa |
| **o aluno, o pai** | o link que o sistema dispara | um dos **quatro** |
| **um aparelho novo da escola** | o link que ela manda | **nenhuma** — é a mesma casa, noutro endereço |

**A consequência que fica escrita:** a lista de IPs de uma escola tem **duas espécies de linha** — a
**casa** (a rede da escola, tantas quantas ela tiver) e os **aparelhos liberados** (com prazo, e com
a pessoa a quem foram dados). Sem essa distinção, revogar uma vaga apagaria a rede da escola; com
ela, cada linha sabe o que é.

---

## 6. O que a 0a precisa de saber deste plano

A 0a é o portão. Este plano é a campainha e a porta de serviço. **A ordem entre as duas importa, e a
razão está medida:**

**Se o portão fechar primeiro:**
- a escola que muda de rede **não abre nada** — nem o painel, nem o chamado, nem a página do link;
- e **o link de liberação não serve**, porque a página que ele abre é servida pelo Worker da escola,
  que está atrás do mesmo portão.

**Portanto a 0a tem de tratar o caminho do link como uma excepção declarada**, do mesmo modo que a
Fase 0b tratou as leituras da configuração: **a rota `/acesso/<token>` responde a qualquer rede**,
porque é ela que **cria** a autorização. Fechá-la seria pedir a chave a quem está a bater à porta.

**E há uma segunda exigência, que é de desenho e não de código:** o portão tem de consultar a lista
**depois** de a liberação a ter escrito. Duas leituras do KV em pontos diferentes do mesmo pedido
divergiriam — é a mesma família do `fetchDoPedido` contar subpedidos separados.

---

## 7. Onde cada peça vai morar

| peça | caminho | género |
|:--|:--|:--|
| o botão, o formulário e a lista | `motor/servidor/bastidores.js` (a secção «A escola») | página da escola |
| a fila e os estados | `motor/servidor/raiz.js` | painel da raiz |
| a regra dos estados | `motor/nucleo/chamados.js` | **novo** — o núcleo puro |
| a liberação | `motor/nucleo/liberacao.js` | **novo** — o núcleo puro |
| o âmbito novo | `motor/nucleo/segredo.js` (`AMBITOS`) | uma linha |
| a rota do link | `motor/servidor/producao.js` | a ponte, ao lado do portão |
| as provas | `experimentos/provar-o-canal-de-chamados.js`, `provar-a-liberacao-de-acesso.js` | prova, com a negativa |

**As duas peças de núcleo são puras**, e é isso que as torna prováveis sem servidor: recebem listas,
devolvem listas. A regra de «que estados podem ir para onde» e a regra de «este token vale» medem-se
sem um Worker, sem KV e sem rede — que é a disciplina que o `consultores.js` já segue.

---

## 8. As fases, e o que cada uma prova

| # | o que | o que se mede no fim |
|:--|:--|:--|
| **1** ✅ | `motor/nucleo/chamados.js` — os cinco estados, as transições permitidas e as recusadas | a prova reprova a transição inventada · **feito, 57 asserções** |
| **2** ✅ | O botão, a rota e o formulário na escola; a chave `padd/<escola>/chamados` | abre-se um chamado na leaf, e ele está no KV com a escola e a hora · **feito, 50 + 12 asserções** |
| **3** | A fila no painel da raiz — lista, estados, mudança de estado | muda-se um estado e a mudança persiste; um chamado de outra escola não aparece |
| **4** ✅ | `motor/nucleo/liberacao.js` — o token, o prazo, o uso único, a reemissão | o mesmo token não vale duas vezes; expirado não vale; reemitido invalida o anterior |
| **5** ◐ | O âmbito `liberacao` no `segredo.js`, e a rota `/acesso/<token>` | um token de visita **não** abre uma liberação — e a prova mede a negativa |
| **6** | A captura do IP **no aparelho que clica**, e a escrita na lista de IPs da escola | o IP gravado é o de quem clicou, e não o do Worker |
| **7** | O alerta no painel da raiz com os links, e a entrega no WhatsApp | o alerta chega; o link do WhatsApp leva à mensagem |
| **8** | A 0a, com a excepção da rota `/acesso/<token>` declarada | a escola abre da rede autorizada e dá 404 fora; **o link do acesso abre de qualquer rede** |

**◐ = metade medida, e a outra metade não.** O âmbito `liberacao` está em `segredo.js` e está
provado (o mesmo token dá hashes diferentes por âmbito — é aritmética, não convenção de nomes), mas
a **rota `/acesso/<token>` não existe**: `grep` em `motor/servidor/` não a encontra, a 09/12/2026. A
fase 6 é que a constrói. Marcar a 5 como fechada seria dizer «está feito» sobre o que não foi medido
— e o número que aqui se escrevesse não teria onde ser conferido.

**A fase 2 pediu DUAS provas, e a razão vale para as restantes.** A marcação («o `<a>` é filho do
`<h2>`, e existe o `margin-left:auto`») não é o que ela pediu — ela pediu um **lugar na tela**. Por
isso a fase 2 fechou com `provar-o-canal-de-chamados.js` (marcação e comportamento, 50) **e**
`provar-o-lugar-do-botao.js` (geometria, no navegador, sobre a página que o servidor entrega, 12).
Uma pergunta de geometria não se responde no fonte: um `margin-left:auto` num `flex` que quebrou a
linha deixa de funcionar sem que uma só letra do fonte mude.

**As fases 1 a 6 fecham a L17. A 8 é a 0a**, e vem depois — é o que ela decidiu: *«pode fazer a L17
primeiro e aí você cria o seu plano […] e aí então a gente depois faz volta pra zero A e finaliza pra
produzir o muro.»*

**Cada fase fecha com um teste de mão dela na leaf**, registado como *o que ela viu*. É a mesma regra
do §8.0 do `PLANO-DOS-RELATORIOS.md`.

---

## 9. O que este plano **não** faz

- **Não guarda imagem nenhuma.** Nunca, em sítio nenhum.
- **Não mantém um log de acessos.** O IP existe num sítio só: no registo de um link que alguém abriu
  para pedir acesso. Fechado o link, o IP fica como prova do que foi autorizado — e não como
  histórico de navegação.
- **Não observa quem pede.** Quem abre um chamado não é identificado por rede; quem clica num link
  identifica-se a si mesmo.
- **Não é um chat.** Não há conversa dentro do sistema: o texto do chamado é o pedido, e a resposta
  vai pelos canais de sempre.
- **Não substitui o e-mail nem o WhatsApp.** É o que os liga.

---

## 10. As decisões que ficam abertas

| # | a pergunta | o que eu recomendo | porquê |
|:--|:--|:--|:--|
| **D1** | a lista dos tipos de chamado — fecha em cinco, ou nasce com cinco e cresce? | **nasce com cinco**, e cada tipo novo entra com uma linha e um motivo | uma lista que cresce sem disciplina deixa de ser uma lista |
| **D2** | o «instantâneo» — sondagem de 10 s ou streaming? | **sondagem**, e a §3 diz porquê | a fila não é um chat; dez segundos não mudam decisão nenhuma |
| **D3** | a liberação serve **uma vez**, ou serve até expirar? | **uma vez**, e a §4 diz o que se vê na segunda | um link que serve muitas vezes é uma rede inteira a entrar por um telefone emprestado |
| **D4** | o prazo do link de liberação — sete dias? | **sete**, contra os trinta da visita | um link de visita espera uma decisão; um link de acesso espera um clique |
| **D5** | quem pode **revogar** uma vaga — ela, na raiz, ou também a direção da escola? | **as duas**, com registo de quem revogou | a escola é dona do próprio elenco; ela é dona da infraestrutura |
| **D6** | o chamado «mais um aparelho» **gera o link sozinho**, ou é ela que o cria ao atender? | **ela**, ao atender | um link que nasce de um pedido ainda não lido seria uma porta aberta por quem pediu |
| **D7** | quantos chamados abertos ao mesmo tempo por escola? | **sem tecto**, e a fila ordena | um tecto transformaria um problema em recusa |

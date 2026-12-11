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

## 0.2 A segunda correcção: o chamado não tem formulário novo — é o «Fale conosco» (09/12/2026)

A primeira correcção (§0) tirou o IP do chamado. **Esta tira-lhe a superfície.** O §2 desenha um
endereço próprio (`/bastidores/estudio/chamados/novo`) e um formulário novo, e a fase 2 construiu-o.
Ela viu-o e disse o contrário, com uma razão que é de economia e de hábito:

> *«A respeito do chamado, nós já temos, né, o fale conosco. A gente precisa apenas incluir uma lista
> nesse fale conosco pra poder classificar qual é o tipo de chamado, o tipo de fala que a pessoa quer
> ter comigo. […] Vamos aproveitar o fale conosco porque ele já tá pronto. A gente só precisa
> estruturar ele pra ter os dados do chamado de acordo com o tipo de chamado.»*

**E não é contradição dela, é revisão — e vale dizer as duas coisas com a data.** O §2 nasceu de
outra frase, também dela: *«Clicou ali, leva pra um outro caminho.»* Um endereço próprio era o que
ela queria **antes de ver**. Depois de ver, quis o que já existe. As duas frases são verdadeiras, e a
segunda vale porque é posterior: quem decide é quem usa.

**E há um segundo argumento, que é o que fecha a questão: o «Fale conosco» já está em todas as
páginas.** Ele é do `tools/templates/nav.js`, entra no rodapé de qualquer tela que carregue o
script — a raiz, os Bastidores, o site de cada escola e as páginas de aula dos pacotes (medido:
`publicacao/breu/plano-observacao/index.html` carrega `/assets/nav.js`). **Um formulário novo só existiria onde alguém
se lembrasse de o pôr**; o do rodapé já está onde o problema acontece, e é lá que a pessoa está
quando se irrita.

### O que fica, o que muda, o que morre

| peça | desfecho |
|:--|:--|
| `motor/nucleo/contato.js` — validar, carimbar, a lista, o tecto, o aviso por e-mail | **fica**, e é ele que ganha os campos novos |
| `contatos/entradas` — a caixa de entrada única, lida no painel da raiz em `/contatos` | **fica**, e é ela que passa a guardar o chamado |
| `motor/nucleo/chamados.js` — os cinco estados, as transições, a fila | **fica**: são os estados do chamado, e o `contato` não os tem |
| `paginaDoChamadoNovo`, `SCRIPT_DO_CHAMADO` | **morre.** É a segunda superfície para a mesma coisa |
| `GET /bastidores/estudio/chamados/novo` e `POST /api/bastidores/chamados` | **morrem** com ela |
| `padd/<escola>/chamados` | **morre.** Duas listas de chamados são duas filas, e uma delas fica por ler |
| o botão «Abrir chamado» em «A escola» | **fica**, e passa a **abrir a janela do «Fale conosco»** em vez de navegar |
| a página pública (`lastro.padd.com.br`) | **fica como está**: **sem** a lista de tipos. Palavras dela: *«Este não vai ter essa lista de chamado, porque afinal de contas não é um chamado.»* |

**Isto não é desperdício, e o que se aproveita da fase 2 é o que importava.** O que ela deu foi a
**regra** — os cinco estados, as transições que existem e as que não existem (um `resolvido` não
reabre), a fila por antigüidade, o resumo sem os resolvidos — e essa regra é a mesma quer o chamado
chegue por um formulário novo quer pelo rodapé. Morre a **casa**; fica o **regimento**. E o
`provar-os-estados-do-chamado.js` (57 asserções) continua a medir o que sempre mediu.

### Os campos iniciais tornam-se leitura, e o texto passa a ser opcional

> *«Aqueles campos iniciais que tem, eles vão continuar existindo e já podem ser preenchidos
> automaticamente quando vem de uma escola e eles se tornam somente leitura. E aí quando escolhe o
> tipo de chamado, aí abre ou não um formulário pra isso, né? […] E assim o texto ele passa a ser
> opcional, porque às vezes as pessoas não se comunicam muito bem escrevendo o texto.»*

| campo | na página pública | dentro de uma escola |
|:--|:--|:--|
| **nome** | preenchido à mão, obrigatório | **preenchido e em leitura** quando se sabe quem está; à mão quando não se sabe (a página da aluna) |
| **escola** | à mão, obrigatório | **preenchido e em leitura** — a casa sabe o próprio nome |
| **e-mail** e **telefone** | à mão, obrigatórios | **em leitura** quando o registo os tem; à mão quando não tem |
| **mensagem** | **obrigatória** (é tudo o que há) | **opcional**, excepto em «outra coisa» |

**A regra do texto, e a razão dela é a frase acima:** o texto é opcional **sempre que houver
formulário**, porque é o formulário que estrutura; e é **obrigatório em «outra coisa»**, porque nesse
tipo não há formulário nenhum e as palavras são tudo o que se tem. Sem essa excepção, «outra coisa»
com o texto vazio é um chamado que não diz nada e não se pode responder.

### As três listas, na língua de quem usa o sistema

**Nada aqui é terminologia de programador.** «Erro 500» e «rota» não aparecem; «a página ficou a
carregar e não abriu» sim. As listas são **fechadas no núcleo**, como os tipos já são: um valor que
não está aqui é recusado com a lista ao lado, porque uma lista que cresce sem disciplina deixa de
poder filtrar-se.

#### Lista 1 — «O que você quer falar comigo?»

| id | o que se lê | quando é esta |
|:--|:--|:--|
| `nao-consigo-entrar` | Não consigo entrar | a tela pede a senha e não aceita, ou o link não abre |
| `alguma-coisa-quebrou` | Alguma coisa não está funcionando | um botão não responde, uma página não abre, apareceu um aviso |
| `informacao-errada` | Uma informação está errada | aparece na tela um dado diferente do que foi lançado |
| `mais-um-aparelho` | Liberar mais um aparelho | a secretaria precisa de abrir **o relatório de uma aluna** noutro telemóvel — e escolhe-a numa lista, pelo nome; o pedido leva o `id` dela |
| `nao-entendi` | Não entendi como se faz | quer fazer alguma coisa e não acha onde |
| `outra-coisa` | Outra coisa | o que não cabe nas outras — **e aqui o texto é obrigatório** |

São **seis**, e não cinco: `informacao-errada` entrou porque um dado trocado não é uma falha do
sistema nem uma dúvida de uso, e é o tipo que ela vai querer contar à parte. **«Quero pedir uma coisa
nova» ficou de fora de propósito**: um pedido e uma falha separam-se no **estado** («virou tarefa») e
não no tipo — o tipo diz o que a pessoa quer dizer, o estado diz o que se fez com isso.

#### Lista 2 — «Onde você estava?» (sempre com «Não sei dizer» à frente do resto)

Sai das páginas que existem, e não de uma ideia do que existiria — cada linha foi conferida no
`nav.json` de uma escola, no menu do Estúdio e nas rotas do Worker.

| grupo | o que se lê |
|:--|:--|
| **Na escola** (o site que qualquer um abre) | A página inicial da escola · A apresentação do sistema · Os planos de ensino dos ciclos |
| **Na área do professor** (a que pede a senha) | A tela da senha · A anamnese do aluno · O plano de ensino de um aluno · O Plano de Observação · A lista de aulas · As aulas dadas · A condução da aula |
| **No Estúdio** (a direção) | A tela da senha do Estúdio · O painel inicial · Aparência · A escola (cadastro, plano, pagamento) · Professores · Alunas · Salas · Audição · Dicionário · Estilo · Turmas · Financeiro |
| **Na página da aluna** (o que a família abre) | A anamnese que a família preencheu — **é a única que existe hoje** |
| **Não sei dizer** | Não sei / não me lembro |

**Três linhas que ela quer e que ainda não têm página ficam de fora, e não por esquecimento:** «a
página da aluna» e «o relatório» são do `PLANO-DOS-RELATORIOS.md` e não existem ainda — medi, e o
`publicacao/breu/` não tem nenhuma das duas. Uma opção de lista que aponta para uma página que
ninguém pode abrir é uma pergunta sem resposta; entram quando as páginas entrarem, e o sítio delas na
lista já está feito.

**E a lista abre já na página onde a pessoa está** — quem está no Estúdio vê «O painel inicial»
marcado; quem está na página da aluna vê «A página da aluna». Um campo que se preenche sozinho com a
verdade é melhor do que um que se preenche sozinho com um palpite, e é o mesmo princípio dos campos
iniciais em leitura.

#### Lista 3 — «O que aconteceu?»

| id | o que se lê |
|:--|:--|
| `erro-com-numero` | Apareceu uma mensagem de erro com um número |
| `aviso-sem-numero` | Apareceu um aviso, mas sem número |
| `cliquei-e-nada` | Cliquei e nada aconteceu |
| `ficou-a-carregar` | A página ficou a carregar e não abriu |
| `senha-nao-aceite` | A senha não foi aceite |
| `dado-diferente` | Aparece uma informação diferente da que eu lancei |
| `nao-achei` | Não achei onde é |
| `pedido-proprio` | É um pedido meu |

**E há UMA regra condicional, que é dela e é de facto** (10/12/2026): quando o tipo é **«Liberar mais
um aparelho»**, o «onde aconteceu» fica **bloqueado** — um pedido de acesso não aconteceu em página
nenhuma, não há falha a localizar — e o «o que você viu na tela» passa sozinho a **«É um pedido
meu»**. Todos os outros tipos deixam as duas listas livres.

A frase antiga da última opção era «Nada deu errado — é um pedido meu», e ela cortou-a: uma lista que
começa por uma negativa obriga a ler a negação para chegar ao que a pessoa quer dizer. «É um pedido
meu» diz o que é.

**É esta a lista que responde ao «erro 500, erro 400» dela.** O número não desaparece — a primeira
linha existe exactamente para o caso em que ele aparece —, mas **não é o nome da opção**: quem está
com pressa reconhece «apareceu um aviso com um número» e não reconhece «HTTP 500». A distinção entre
com número e sem número é a única que muda o que se faz a seguir: com número há um rasto no registo
do Worker; sem número, não há.

### O que isto obriga a mudar, e o preço declarado

| onde | o que muda | o preço |
|:--|:--|:--|
| `motor/nucleo/contato.js` | os três campos novos, as listas fechadas, e a regra do texto opcional | é núcleo puro: mede-se sem Worker, e é a primeira coisa a fazer |
| `motor/nucleo/chamados.js` | o estado passa a viver na **mesma** entrada de contacto | os cinco estados deixam de ter lista própria |
| `tools/templates/nav.js` | a janela ganha as três listas, os campos em leitura e o formulário por tipo | **`tools/` é congelado**: exige motivo declarado, entrada no REGISTO e **commit próprio** |
| `raiz/assets/nav.js` e as três cópias em `professores/**/assets/nav.js` | regenerar com `tools/gerar-raiz.sh` e `cp`, senão o `check-identidade` reprova | as cópias são conferidas **byte a byte**, e é isso que impede a divergência |
| `motor/servidor/bastidores.js` | **sai** a página e a rota do chamado; **fica** o botão, a abrir a janela | — |
| `motor/servidor/producao.js` + `raiz.js` | a página tem de **dizer à janela** qual é a escola, para os campos virem preenchidos | hoje o `<html>` não leva o slug nem o nome: é uma injeção nova, e é ela que dá sentido ao «somente leitura» |
| `motor/servidor/painel-html.js` | a lista de `/contatos` ganha as colunas do tipo, do onde e do estado | — |
| `experimentos/provar-fale-conosco.js` (51 asserções) | passa a medir as listas, o preenchimento e a leitura | é a prova que já existe, e cresce em vez de nascer outra |

**A injeção da escola é o ponto mais delicado, e vale dizer porquê.** O `nav.js` é um script **igual
em todas as casas** — é o que faz uma correcção chegar a todas as escolas de uma vez. Ele não pode
levar o nome de uma escola dentro. O que ele pode é **ler** o que a página lhe diz, e hoje a página
não diz nada: o `<html>` do Estúdio leva `data-modo`, `data-paleta`, `data-modo-fonte` e
`data-escola-teste`, e **não** leva o slug nem o nome. É essa a linha que falta.

### Duas decisões que ficam abertas, e são dela

1. **A caixa de entrada é uma só, e tem tecto de 200.** Um pedido de venda e um chamado de suporte
   passam a disputar as mesmas duzentas vagas, e o mais antigo sai. **A recomendação é separar o
   tecto por natureza** — duzentos chamados e duzentos pedidos de contacto —, mantendo **uma lista
   só** na tela; o que muda é a conta do que se descarta, não a página.
2. **O «somente leitura» do nome, na página da aluna.** Ali não há sessão: quem escreve pode ser a
   mãe, o pai, a avó ou a própria aluna. **A recomendação é o nome ficar livre nessa página** e só a
   **escola** vir preenchida e em leitura — porque a escola é um facto e o nome de quem escreve é
   uma pergunta.

---

## 1. Duas coisas, e a diferença entre elas

| | **o chamado** | **a liberação de acesso** |
|:--|:--|:--|
| **para que serve** | a escola pede **qualquer coisa**: uma falha, uma dúvida, uma impressão errada, mais um aparelho | autorizar **um aparelho** a abrir a escola |
| **de onde se abre** | de dentro, na rede já autorizada | **de fora**, por um **link pessoal** que ela manda |
| **o que leva** | o tipo, o texto, a escola, a hora | o nome, o e-mail e o telefone da pessoa; o **link** com token |
| **o que se captura** | **nada de rede.** Nada de IP | o IP e a rede **do aparelho que clicou** |
| **quando se captura** | nunca | **no instante em que o link é aberto** |
| **onde vive** | `contatos/entradas` — **uma caixa só**, a mesma do «Fale conosco» (§0.2) | `padd/<escola>/acessos` |
| **quem responde** | ela, na fila do painel da raiz | o próprio sistema, sozinho |

**A regra que sai da tabela e vale a pena dizer em voz alta:** *o chamado não sabe de rede; a
liberação não sabe de conversa.* Um chamado com IP seria vigilância sem propósito; uma liberação com
fila humana seria uma porta que só abre quando alguém está acordado.

---

## 2. O chamado — o que a escola vê

> **⚠ SUBSTITUÍDO PELA §0.2 (09/12/2026).** O endereço próprio e o formulário novo que este capítulo
> desenha **não se fazem**: o chamado é o «Fale conosco» do rodapé, que já está em todas as páginas.
> O que **continua válido** neste capítulo: os tipos na língua de quem usa o sistema, o princípio de
> que a imagem não entra aqui, e a lista dos três campos — que passam a ser três **listas** mais os
> campos iniciais em leitura. Lê-se o §0.2 primeiro.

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
  "id": "acesso-2026-12-10T21-40-00-b3f1",
  "aluna": { "id": "vava", "apelido": "Vavá" },
  "pessoa": { "nome": "…", "email": "…", "telefone": "…" },
  "tokenHash": "…",
  "codigoHash": "…",
  "criadoEm": "2026-12-10T21:40:00.000Z",
  "aparelhos": [],
  "tentativas": 0,
  "revogadoEm": null,
  "historico": [{ "em": "…", "o": "criado" }]
}
```

**O registo mudou a 10/12/2026, e o motivo está no `REGISTRO-2026.md`.** Saíram o `expiraEm`, o
`abertoEm` e o `redeDoAcesso` — não há prazo, e o aparelho passou a ser uma **lista**, porque um link
serve a família e não um telemóvel só. Entraram a **`aluna`** (a âncora: sem ela o link abre uma porta
e não diz de que relatório), o **`codigoHash`** (salgado com o hash do token), os **`aparelhos`** e o
**`tentativas`**.

**Não há prazo.** A primeira redacção dizia sete dias, e ela corrigiu-o pelo caminho que importa — a
experiência: *«Serve a família, permanente até quatro aparelhos por aluno.»* O relatório não é um
documento que se emite, é um lugar que se atualiza; um link que expira obrigaria a reenviar tudo no
ciclo seguinte. Sem prazo, a **revogação** deixa de ser rede de segurança e passa a ser a única porta
de fecho.

**O que acontece quando o link é aberto:**

1. o token é procurado pelo **hash** na lista daquela escola;
2. não achado → **404**, sem dizer se o token existe noutro sítio;
3. achado mas **revogado**, ou com as **quatro vagas gastas** → a página diz qual dos dois, e manda
   pedir à escola;
4. o aparelho **já está na lista** (o cookie) → entra sem código. É a porta giratória: o código pede-se
   uma vez por aparelho, e não em cada abertura;
5. aparelho **novo** → a página pede o **código de seis dígitos** que veio junto com o link. Código
   errado não gasta vaga, **conta uma tentativa**, e às dez o link fecha até ela emitir outro;
6. aparelho novo com o código certo → **autoriza o IP do pedido**, grava o aparelho e põe o cookie.

**E o que a pessoa vê nesse instante** — e o que ela **não** vê:

> **Aparelho autorizado.**
> Este aparelho está autorizado a abrir o relatório de *Vavá*.
> O relatório ainda está a ser preparado: as páginas de cada aluna são a fase seguinte do sistema, e
> este acesso já está guardado para quando elas existirem.
> Este acesso está em 1 de 4 aparelhos — ainda pode entrar em 3 aparelhos, com o mesmo link e o mesmo
> código.

**A frase do parágrafo do meio é uma dívida declarada, e não uma promessa.** O relatório é a Fase C do
`PLANO-DOS-RELATORIOS.md`; enquanto não existir, a página di-lo. Uma página a dizer «pronto» sem
destino seria a mentira que este mecanismo existe para não contar.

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
| **a janela com as três listas** | `tools/templates/nav.js` — o «Fale conosco» (§0.2) | **congelado**: commit próprio, com motivo |
| **o formulário, as listas e a regra do texto** | `motor/nucleo/contato.js` | o núcleo puro que já existe, e cresce |
| o botão «Abrir chamado» | `motor/servidor/bastidores.js` (a secção «A escola») | abre a janela; **não** navega |
| a fila e os estados | `motor/servidor/raiz.js` e `motor/servidor/painel-html.js` (`/contatos`) | painel da raiz |
| a regra dos estados | `motor/nucleo/chamados.js` | o núcleo puro que já existe |
| a liberação | `motor/nucleo/liberacao.js` | **novo** — o núcleo puro |
| o âmbito novo | `motor/nucleo/segredo.js` (`AMBITOS`) | uma linha |
| a rota do link | `motor/servidor/producao.js` | a ponte, ao lado do portão |
| as provas | `experimentos/provar-fale-conosco.js` (cresce), `provar-os-estados-do-chamado.js`, `provar-a-liberacao-de-acesso.js` | prova, com a negativa |

**As duas peças de núcleo são puras**, e é isso que as torna prováveis sem servidor: recebem listas,
devolvem listas. A regra de «que estados podem ir para onde» e a regra de «este token vale» medem-se
sem um Worker, sem KV e sem rede — que é a disciplina que o `consultores.js` já segue.

---

## 8. As fases, e o que cada uma prova

| # | o que | o que se mede no fim |
|:--|:--|:--|
| **1** ✅ | `motor/nucleo/chamados.js` — os cinco estados, as transições permitidas e as recusadas | a prova reprova a transição inventada · **feito, 57 asserções** |
| **2** ✗ | O botão, a rota e o formulário na escola | **desfeito a 09/12/2026.** A página, a rota, a chave e o botão saíram; as duas provas também. A lição (uma página nova é um cliente novo do portão) está registada no `bastidores.js` |
| **2.1** ✅ | `motor/nucleo/contato.js` — as três listas fechadas, os campos, e a regra do texto (§0.2) | «outra coisa» sem texto é recusada; com formulário, o texto vazio passa; um tipo inventado é recusado com a lista ao lado · **feito, 45 asserções** |
| **2.2** ✅ | A janela do «Fale conosco» — as listas, os campos em leitura, e nenhuma prosa | **commit próprio**, com motivo: `tools/` é congelado · **feito** |
| **2.3** ✅ | A página diz à janela qual é a escola | no Estúdio vêm nome, e-mail e telefone em leitura; nas páginas de escola só o nome; a página pública não tem lista nenhuma · **feito** |
| **2.4** ✅ | As três etiquetas de filtro no nicho dos chamados (10/12/2026) | listar só os recebidos, só os em análise, só os concluídos; a etiqueta de uma faixa vazia nasce **desabilitada**; clicar na acesa devolve a lista inteira · **feito, 112 asserções no `provar-o-chamado-que-responde` (secção H) e 40 no `provar-o-sino-no-telemovel` (secção G)** — e é a mesma regra que está em `IDENTIDADE-VISUAL.md` §«A etiqueta que filtra» |
| **3** ✅ | A fila no painel da raiz — lista, estados, mudança de estado | muda-se um estado e a mudança persiste; um chamado de outra escola não aparece · **feito, 10/12, commit `23cb36c0`** · testado à mão por ela a 10/12 |
| **4** ✅ | `motor/nucleo/liberacao.js` — o token, o prazo, o uso único, a reemissão | o mesmo token não vale duas vezes; expirado não vale; reemitido invalida o anterior · **feito, 72 asserções** |
| **5** ✅ | O âmbito `liberacao` no `segredo.js`, e a rota `/acesso/<token>` | um token de visita **não** abre uma liberação — e a prova mede a negativa · **feito, 10/12, commit `c4c5526f`**: a rota existe em `motor/servidor/producao.js` e é servida **antes** de todos os portões |
| **6** ✅ | A captura do IP **no aparelho que clica**, e a escrita na lista de IPs da escola | o IP gravado é o de quem clicou, e não o do Worker · **feito, 10/12, commit `c4c5526f`**: `redeDoPedido` é o único lugar do sistema que **lê** um endereço, e sem endereço a abertura é **recusada** |
| **6.1** ✅ | O lugar do gesto: o bloco escondido de **quem vai usar o aparelho** no «Fale conosco», e o botão que gera o link no painel da raiz | o bloco só existe para «Liberar mais um aparelho», e os campos são exigidos **só** nesse tipo; o link nasce na raiz, vai para o e-mail e para o WhatsApp **do destino**, e a entrada do chamado guarda o **id**, nunca o link · **feito, 10/12, commits `e157a531` (`tools/`, congelado) e `7f06e123`, 33 asserções** |
| **6.3** ✅ | **A aluna escolhe-se numa LISTA** — o campo deixa de ser um CPF digitado e passa a ser um filtro pelo nome, com o CPF mascarado e o telefone ao lado; e o telefone entra no cadastro da aluna | o CPF nunca sai inteiro do servidor; a lista mostra `nome — 461.***.***-005 — telefone` e só as ativas; o pedido leva o `id`; sem o bilhete da direção a janela diz que o pedido é da secretaria · **feito, 10/12, commits `5a95024e` (`tools/`, congelado) e `2bd5f142`; 101 asserções na janela, 124 no link** |
| **6.2** ✅ | **A âncora e o código** — o link passa a ser de uma aluna (CPF → `alunaId`), com código de seis dígitos em cada aparelho novo, quatro vagas, e **sem prazo** | o pedido de aparelho sem o CPF de uma aluna ativa é recusado; a página pede o código no aparelho novo e não o pede no mesmo; o quinto aparelho é recusado com a frase que diz a quem pedir; o código errado não gasta vaga e conta tentativa · **feito, 10/12, commits `af1b1ecb` (`tools/`, congelado) e `86f192ec`; 102 asserções na liberação, 105 no link, 37 no pedido** |
| **7** ◐ | O alerta no painel da raiz com os links, e a entrega no WhatsApp | **o alerta está feito** (10/12): a linha do pedido diz «para *nome*», marca o acesso gerado, e o bloco de copiar traz o link **e o código**. **A entrega no WhatsApp não está**: o botão abre o `wa.me` com a mensagem pronta — a API da Meta é a fase D do `PLANO-DOS-RELATORIOS.md` e não existe. Fica declarada como pendente de terceiros, e o e-mail já funciona |
| **8** ✅ | A 0a, com a excepção da rota `/acesso/<token>` declarada | a escola abre da rede autorizada e dá **404** fora; **o link do acesso abre de qualquer rede**; a escola nasce com o IP da criação, e o painel da raiz escreve e apaga a lista · **feito, 11/12**: `motor/nucleo/portao-de-rede.js` (a regra), `acessos.portaoDeRede` (o fio), o portão em `producao.js` depois de `/acesso/`, a captura em `responderCriacao`, e a página `/enderecos` · **45 asserções no `provar-o-portao-da-rede`** |

**A 8 FECHOU A 11/12/2026, e ela não é só do canal de chamados: é a Fase 0a do
`PLANO-DOS-RELATORIOS.md`.** Os dois planos encontravam-se exactamente neste ponto — a mesma
verificação por escola, a mesma lista no registo, a mesma excepção do link do aluno. A nota que
dizia «a 8 é a 0a, e vem depois» deixou de ser uma promessa: está feita, medida e no ar.

**◐ não sobrou nenhum, a 10/12/2026.** O âmbito `liberacao` estava em `segredo.js` desde a fase 4,
mas a **rota `/acesso/<token>` não existia** — e essa metade ficou escrita como meio até a fase 6 a
construir. Construída, e mais: a rota é servida antes de todos os portões, porque uma escola desligada
para consertar um problema é exactamente quando alguém precisa de entrar num aparelho novo.

**A fase 2 foi refeita a meio, e é o próprio método a funcionar.** Ela viu a página e disse que o
chamado já tem casa — o «Fale conosco» do rodapé. A §0.2 regista a correcção, e as fases **2.1 a
2.3** substituem a metade que morre. O que se perde está declarado (a página e a rota); o que se
mantém é o que a fase 2 tinha de substância: a regra dos estados e a chave de leitura do painel.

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
| **D6** ✅ | o chamado «mais um aparelho» **gera o link sozinho**, ou é ela que o cria ao atender? | **ela**, ao atender | um link que nasce de um pedido ainda não lido seria uma porta aberta por quem pediu · **decidido por ela a 10/12/2026, e o sítio também**: *«a escola não libera nada, quem libera sou eu»* — o gesto vive no painel da raiz, na linha do chamado, e não num nicho novo da escola |
| **D8** ✅ | o link do aparelho leva também um **código de seis dígitos**, como o acesso da aluna (§10.4 do `PLANO-DOS-RELATORIOS.md`)? | **sim** — e a recomendação anterior («não») foi **corrigida** | a 10/12 eu recomendei «não», com o argumento de que um link de uso único e sete dias não ganha com um código. **O argumento caiu com o desenho**: o link deixou de ser de uso único e passou a servir quatro aparelhos e a não expirar (D3', D4'). Com essa forma, o código é o que impede que um link reencaminhado abra o relatório de uma criança em quatro telemóveis. Palavras dela: *«na minha cabeça a gente coloca código.»* |
| **D8.1** | quantas tentativas de código antes de fechar o link? | **dez**, e depois um bloqueio até ela emitir outro | seis dígitos são um milhão de hipóteses; a um pedido por segundo é uma tarde. Dez e uma parede são uma parede. E o contador **reseta** quando o código confere, para que um erro de dedo não persiga a família |
| **D7** | quantos chamados abertos ao mesmo tempo por escola? | **sem tecto**, e a fila ordena | um tecto transformaria um problema em recusa |

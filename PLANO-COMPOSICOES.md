# Plano — as composições da escola no dicionário

> **Status.** Análise de **03/12/2026**. **Nada foi implementado** — nenhum verbete foi tocado, o
> formulário de lançamento que acabou de entrar não foi mexido, e nenhuma modalidade foi
> generalizada a partir do balé clássico. Este documento responde ao que foi pedido: como o
> dicionário se organiza hoje, o que é um elemento simples, um exercício complexo e uma composição,
> onde a composição deve morar, como se representa na tela, como se guarda, e **o que depende de
> decisão da proprietária antes de uma linha de código** (§G).
>
> **A pergunta, em uma frase.** O professor quer ensinar o *Battement jeté*; vai ao dicionário e
> escolhe o verbete; mas ele não dança só com a perna — compõe o *Battement jeté* com o *port de
> bras*. O exercício que ele dá na aula é **o encontro dos dois**, e no sistema ele continua a
> chamar-se *Battement jeté*. O que este plano desenha é o nome próprio desse encontro.
>
> **A decisão que trava todas as outras** é a §G-1 (o que a composição é, afinal: um termo novo do
> dicionário, ou um objecto próprio). As §§G-2 a §G-9 decorrem dela.

---

## A. Diagnóstico — o que existe hoje, medido

### A.1 O dicionário de uma modalidade são dois ficheiros, com uma camada de escola em cada um

`biblioteca/modalidades/bale-classico/`:

| Ficheiro | O que declara | Medido em 03/12/2026 |
|:--|:--|:--|
| `vocabulario.json` | os **nomes**: `id`, `termo`, `categoria`, `tradicao`, `complexidade`, `descricao`, `fonte`, `escola` | **102 termos** — 74 `simples`, 28 `complexo`; **9** com `escola` |
| `notacao.json` | os **verbetes**: a execução de um nome — música, compasso, trechos, sinais | **6 verbetes**, **8 variantes** (`<tempos>\|<compasso>@<escola>`) |

As oito categorias do vocabulário, contadas: `passo` 31 · `posicao` 13 · `direcao` 20 · `salto` 17 ·
`ligacao` 9 · `giro` 6 · `conceito` 2 · `qualidade` 4.

**A camada de escola já existe, e é ela que faz este plano ser pequeno.** Um termo do catálogo não
tem `escola`; um termo que a escola declarou tem o slug dela. No alfabeto, a mesma ideia é a chave
`… @breu`. `compor()` (`motor/nucleo/produtos/comum.js:142`) junta as duas camadas **por `id`**, e a
da escola vence.

E há uma consequência medida que muda o desenho da §E: **o `id` não é único no ficheiro**. Seis ids
aparecem repetidos, porque o mesmo nome existe no catálogo e numa ou duas escolas:

```
plie ×3            → catálogo (passo) · calango (passo) · breu (conceito)
battement-tendu ×2 · battement-jete ×2 · rond-de-jambe-a-terre ×2
battement-fondu ×3 · grand-battement ×2
```

A identidade de um termo é **(id, camada)** — e a camada é a do catálogo ou a de uma escola. Não é
um detalhe: a *Plié* do `breu` está classificada como **conceito**, e a do catálogo como **passo**.
Quem citar «plie» sem dizer de quem está a citar cita o catálogo — ou o `breu`, conforme a ordem da
leitura. Uma composição do `breu` que reúne o *Plié* tem de resolver o *Plié* do `breu`.

### A.2 O passo 1 do Estilo escolhe numa lista que o **servidor** filtra por quatro categorias

O exercício, no Estilo, não se escreve: escolhe-se num `<select id="vbnome">`
(`motor/servidor/bastidores.js:11522`) que nasce de `GET /api/bastidores/verbete`
(`bastidores.js:30067`). E esse endereço filtra o vocabulário:

```js
const CATEGORIAS_DE_EXERCICIO = ['passo', 'salto', 'ligacao', 'giro'];
```

**É aqui que uma composição é impossível hoje** — e não numa tela que falte. Um nome que não pertença
a uma destas quatro categorias **não chega ao passo 1**, porque nunca sai do servidor. O `<select>`
ainda agrupa por categoria na ordem do dia de aula (`passo`, `salto`, `ligacao`, `giro`), o que quer
dizer que acrescentar uma quinta categoria já tem onde aparecer.

### A.3 O verbete já é uma composição — sem nome próprio

Esta é a medição que decide o plano. O verbete do *Battement jeté* do `breu`, na variante
`8|2/4@breu`, tem quatro trechos:

| direção | contagem | categoria | sinais |
|:--|:--|:--|:--|
| a-la-seconde | 1–2 | **Peso** | `5ª → - ● + 5ª` |
| devant | 1–2 | **Peso** | `5ª → - ● × 5ª` |
| *(sem direção)* | 1–2 | **Braço** | `prep → 1ª → 2ª` |
| *(sem direção)* | 1–2 | **Braço** | `→ 1ª → 2ª` |

Duas partes de **Peso** (a técnica do passo, o pé) e duas de **Braço** (a expressão, a poiese) — no
mesmo exercício, debaixo do mesmo nome. Isto é, literalmente, «o Battement jeté com port de bras».

**Ou seja: a composição já existe no dado.** O que não existe é o **nome próprio** dela. O contentor
já está construído — a identidade do verbete é `(termo, tempos, compasso, escola)`, e é por isso que
o `breu` pode ter o *Battement jeté* dele sem tocar no do `batata`. O que falta é o verbete poder
chamar-se outra coisa.

Isto corrige o desenho que este plano teria se partisse do zero: **não há contentor a inventar**.
Há um nome a acrescentar, e uma lista a dizer o que ele reúne.

### A.4 O nome do exercício é a chave de toda a cadeia

O nome atravessa o sistema **sozinho**, e é comparado por texto em cada estação:

| estação | como o exercício viaja | onde |
|:--|:--|:--|
| o repertório da curadoria | `[{termo: 'Battement jeté'}]` | `envelopes/*.json` |
| a sequência do plano | `Conteúdo do nível` = o **nome** | `sequencia.js` → `conteudoDaLinha` |
| a régua do repertório | `termoForaDoRepertorio(nome, repertorio)` — compara **nome com nome** | `sequencia.js:147` |
| a notação | casa o nome com `verbetes[nome]` | `motor/nucleo/notacao.js` |
| a folha de captura | a coluna e a chave levam o nome (ou o slug dele) | `derivar-ciclo.js` |

O `id` existe e é o slug (P-17: «o nome de exibição nunca vira chave»), mas **na cadeia o que viaja
é o nome**. É por isso que a §E.5 declara um risco.

Consequência para este plano, e é dura: **qualquer que seja o desenho, a composição tem de ter um
nome que a cadeia inteira consiga carregar** — e esse nome tem de resolver para um verbete, senão a
aula cai em lacuna.

### A.5 A «classificação» diz simples/complexo — e não diz **o que compõe o quê**

O campo `complexidade` (rótulo no ecrã: **Classificação**, corrigido a 19/11/2026) aceita dois
valores, `simples` e `complexo`, e o vazio é uma resposta («ainda não classificado»). O texto de
ajuda diz o que ela quer dizer:

> **Simples** é o exercício que não pede nenhum exercício, passo ou movimento anterior — pode ser
> ensinado directo, sem precedência. **Complexo** é o que reúne mais de um simples: quem o aprende
> já tem de ter aprendido os que o compõem. Serve de aviso ao montar a aula.

**É uma classificação, não uma estrutura.** Nenhum campo diz **quais** são os «que o compõem». O
`Battement fondu` está marcado `complexo` e nada no dado diz que reúne o plié, o coupé, o retiré e o
attitude — está escrito na ajuda, em prosa, e não no ficheiro. E o dado não é de confiança: o
**`Sauté`** está marcado `complexo`, com `descricao` vazia.

A camada que resolveria isto — `exige` / `ensina` / `expressa`, a «camada pedagógica do verbete» —
está **desenhada e não existe**: 0 das 9 unidades (`PLANEJAMENTO-LASTRO.md:1104`, C22).

**A lacuna, dita por inteiro:** o projecto não tem hoje como responder «de que é feito este
exercício». Uma composição pode, portanto, validar-se contra **nomes que existem**, e não contra uma
estrutura de precedência — porque a estrutura não está lá.

### A.6 O que já se pode reutilizar

| o que | onde | serve para |
|:--|:--|:--|
| o verbete com identidade `(termo, tempos, compasso, escola)` | `notacao.json` | o contentor da composição — **já feito** |
| a camada de escola nos dois ficheiros | `escola` / `@slug` | a composição de uma escola não aparece na outra |
| `compor()` catálogo × escola | `comum.js:142` | uma lista, uma precedência, um passo 1 |
| o CRUD do termo e do verbete | `termo-repo.js`, `verbete.js` | gravar a composição sem inventar caminho novo |
| a recusa de apagar o que já compõe um plano | `bastidores.js:30313-30316` (409 com `motivo: 'plano'`), `provar-verbete.js` §G | o passado não se apaga |
| o cartão `.trio-plano` + `.trio` | `ciclo.css:2407` | a ficha da composição na lista |
| o `.escolhedor` | `ciclo.css` + a página | escolher os elementos que ela reúne |

### A.7 O «lixo» que ela teme já existe, e é medível

Este plano acrescenta termos à camada de escola — e por isso foi preciso medir o que acontece a essa
camada **quando a escola desaparece**. A resposta, medida em 03/12/2026:

| escola | o que resta em `escola/<slug>/` | termos no `vocabulario.json` | variantes no `notacao.json` |
|:--|:--|--:|--:|
| `batata` | só `indice.json` — **expurgada** | **2** | **2** |
| `calango` | só `indice.json` — **expurgada** | **2** | **2** |
| `breu` | envelopes, linhas de base — **viva** | 6 | 4 |

**O expurgo não toca na biblioteca.** Nem `motor/servidor/repo-escola.js` (o expurgo do repositório,
pela página) nem `escola/expurgar.js` (o local) mencionam o vocabulário ou o alfabeto: eles apagam
`professores/<professor>/**`, `escola/<slug>/**` e as chaves de KV. Os dois ficheiros partilhados
ficam intactos.

O resultado é este, e é o que ela chamou «lixo»: **quatro dos nove termos e quatro das oito variantes
de verbete pertencem a escolas que já não existem.** Estão invisíveis — o Dicionário de outra escola
compõe o catálogo com **os dela** (`separarPorEscola`), e por isso não os mostra —, mas estão no
ficheiro, e o ficheiro é de todos.

**A consequência para este plano, dita sem rodeio:** uma composição do `breu` gravada hoje fica no
dicionário partilhado depois do expurgo do `breu`, com `escola: 'breu'` a apontar para uma escola que
só tem `indice.json`. Isso não é um risco futuro — **é o estado presente dos termos do `batata` e do
`calango`.** Se a regra é «o que for gerado tem de ser na dimensão nova e o antigo tem de ser
esquecido», então o expurgo tem de aprender a levar a camada de escola do dicionário consigo (§G-9).

---

## B. Modelo conceitual

### B.1 Três degraus, e a fronteira de cada um

| degrau | o que é | exemplo | como está no dado hoje |
|:--|:--|:--|:--|
| **1. Elemento** | uma unidade do vocabulário da modalidade. Não é um exercício de aula: é a peça de que os exercícios são feitos | `Plié`, `Port de bras`, `Croisé`, `5ª posição` | um termo do `vocabulario.json` |
| **2. Exercício** | o que o professor faz na sala, com começo e fim, e a que se dá um nome. Pode ser **simples** (um elemento) ou **complexo** (um elemento cuja própria definição organiza mais de um movimento) | `Battement tendu`, `Battement fondu`, `Pirouette` | um termo de categoria `passo`/`salto`/`ligacao`/`giro` **+ um verbete** |
| **3. Composição** | um exercício que **a escola compõe**: reúne dois ou mais elementos que já existem, ganha identidade própria e um nome próprio | `Demi-plié com braços à la seconde`, `Battement jeté com port de bras` | **não existe** como nome (existe como conteúdo, §A.3) |

As fronteiras, em uma linha cada:

- **Elemento ≠ exercício** — é o que o `README.md` da biblioteca já fixa: «Passo ≠ posição ≠ direção
  ≠ exercício ≠ família».
- **Exercício complexo ≠ composição** — o complexo é **do dicionário** (é um elemento cuja definição
  organiza movimentos: o fondue tem coupé, retiré e atitude dentro da sua própria definição). A
  composição é **da escola** (reúne elementos que já existem, e o encontro é dela).
- **Composição ≠ passo** — o `Battement jeté` é o passo do dicionário; o exercício *Battement jeté
  com port de bras* é a composição, e são **homónimos** (§B.4).

### B.2 O desencontro: o «complexo» dela e o `complexo` do vocabulário

Aqui há uma regra por decidir, e ela não se resolve sozinha — por isso fica escrita em vez de
escolhida em silêncio.

| quem | o que «complexo» quer dizer | consequência |
|:--|:--|:--|
| **a etiqueta no dado** (`complexidade: complexo`) | «reúne mais de um simples; quem o aprende já tem de ter aprendido os que o compõem» — uma relação de **precedência** | serve de **aviso** a quem monta a aula |
| **a explicação dela** (03/12/2026) | «a definição do exercício organiza mais de um movimento» — uma relação de **estrutura** | serve para dizer **do que o exercício é feito** |

As duas leem-se quase iguais e não são a mesma coisa: a precedência diz «aprende-se depois»; a
estrutura diz «é feito de». O fondue satisfaz as duas. O `Sauté` marcado `complexo` satisfaz a
primeira por hábito e não satisfaz a segunda.

**A leitura que me parece certa, e que peço que confirme (§G-2):** o `complexo` do vocabulário fica
como está — é sobre o **elemento**, e serve ao aviso. A composição não é um terceiro valor desta
etiqueta: é **outro substantivo**. E se for preciso classificar uma composição para o mesmo aviso, a
resposta é **derivada** das partes (a composição avisa aquilo que as partes exigem), e não declarada
à mão — senão passa a haver duas respostas para a mesma pergunta, e a segunda a divergir.

### B.3 A composição não é uma terceira classificação

Se `composicao` fosse um valor de `complexidade`, um exercício passaria a ser simultaneamente
«simples» e «composição», e o campo deixaria de responder a uma pergunta para responder a duas. A
regra do `.selo`, que a casa já fixou a 12/11/2026 («um selo responde a UMA pergunta»), é o mesmo
princípio uma camada abaixo: **um campo, uma pergunta**. A composição é um **tipo de exercício**, e
o tipo mora na `categoria` — que é onde a pergunta «que espécie de coisa é esta?» já se faz.

### B.4 A identidade de uma composição

São cinco coisas, e nenhuma é decoração:

1. **O nome** — escrito pela escola, e é a chave de toda a cadeia (§A.4).
2. **O que ela reúne** — a lista de elementos, por `id` e pela camada onde foram achados (§A.1).
3. **A definição** — o que ela é e como se executa. É o `descricao` que o Dicionário já pede.
4. **A ordem** — a composição pode ter uma ordem de execução (o plié desce, depois o braço abre).
   Sem ela, «reúne» é um saco; com ela, é um exercício.
5. **A camada** — de que escola é (ou do catálogo, se for vendável).

E o que a composição **não** tem: uma posição no dicionário da modalidade. Ela não é um elemento do
balé clássico; é um exercício **daquela** escola. Isso não a impede de ser um termo do ficheiro —
nove termos do ficheiro já são de escola —, mas decide o que a §C recomenda.

**O homónimo, declarado.** O nome do exercício e o nome do passo coincidem («Battement jeté»), e a
partir daqui podem coincidir três coisas: o passo do dicionário, o exercício que a aula usa, e a
composição que a escola fez com ele. O que os distingue, no dado, é a **categoria** e o **dono** —
nunca o texto do nome. É por isso que a §D não propõe etiquetas a explicar o homónimo: a etiqueta
seria texto a resolver um problema que o dado já resolve.

### B.5 Onde a composição encosta no dicionário, e onde **não** encosta

| encosta | não encosta |
|:--|:--|
| escolhe elementos **do** dicionário — não inventa vocabulário | não altera nenhum verbete existente |
| herda a tradição e o método dos elementos que reúne | não é um elemento novo da modalidade |
| ganha um verbete, como qualquer exercício | não entra na `progressao.json` (a progressão é de referência, não da escola) |
| aparece no passo 1 do Estilo | não é pré-requisito de nada até a camada pedagógica existir (§A.5) |

### B.6 A modalidade: extensível, e sem antecipar

O vocabulário e o alfabeto são **por modalidade** (`biblioteca/modalidades/<slug>/`), e o registo
(`modalidades.json`) tem cinco: `bale-classico` com conteúdo, e `danca-moderna`, `jazz`,
`contemporaneo`, `circo` **sem conteúdo ainda**.

Nada neste plano é do balé, e o que nele é do balé está dito: a **ordenação** dos eixos (técnica vs
poiese), a **notação** (Pé/Peso/Perna/Braço/Cabeça) e a **regra de precedência** do `complexo` são
do clássico. O que é de todas as modalidades é só isto: um exercício tem nome, tem definição, pode
ser feito de outros, e a escola compõe. A composição **não traz nenhuma regra de balé consigo** — e
é por isso que ela pode nascer numa modalidade que ainda não tem alfabeto: uma composição de
contemporâneo reuniria elementos que ainda não existem, e o formulário diria isso (a lista de
elementos viria vazia), em vez de fingir que sabe.

---

## C. Alternativas de navegação

### Alternativa A — Dentro do Dicionário

A composição é um **termo** do vocabulário, com `categoria: composicao`, `escola: <slug>`. A lista do
Dicionário ganha um **filtro de tipo** (Elementos · Composições) e o formulário um campo novo («o que
ela reúne», com o `.escolhedor`). O passo 1 do Estilo passa a aceitar a quinta categoria.

| | |
|:--|:--|
| **a favor** | uma verdade só, um CRUD só, uma precedência só (`compor`), **um** passo 1. O verbete já resolve o resto sem uma linha nova (§A.3). Não nasce um quarto lugar que cria termos — e foi exactamente esse defeito que o Dicionário foi criado para corrigir a 19/11/2026 |
| **contra** | o Dicionário passa a ter dois substantivos debaixo do mesmo nome: o alfabeto da modalidade (que se vende, e é de todos) e os exercícios privados de uma escola. A lista cresce com os dois |
| **contra, e é o mais sério** | 63 itens no passo 1 passam a 63 + N composições na mesma lista. Sem agrupamento, o professor escolhe num monte |

### Alternativa B — Item de menu próprio («Composições»)

Uma secção nova no grupo **Pedagogia**, ao lado de `#dicionario` e `#estilo`, com a sua lista e o seu
formulário; o passo 1 do Estilo junta as duas listas.

| | |
|:--|:--|
| **a favor** | o substantivo nasce limpo. Uma composição tem **corpo** (o que reúne, em ordem) que a ficha de um termo não tem onde mostrar, e uma lista própria pode mostrar «onde ela já entrou» sem espremer isso numa caixa de 1/3 |
| **a favor** | o Dicionário continua a ser o que o nome diz: o alfabeto. A composição fica onde ela é — na escola |
| **contra** | **um quarto lugar que cria termos**, e o Estilo passa a ler de duas fontes — a divergência ao primeiro termo é o que `compor` existe para evitar |
| **contra** | a composição **precisa** de um verbete para produzir documento. Ou o local novo cria o verbete também (dois cadastros, outra vez), ou delega no Dicionário (dois lugares para a mesma coisa) |

### Alternativa C — Nasce onde é usada: no passo 1 do Estilo

No passo 1, ao lado do `<select>`, um gesto «compor a partir destes» — o professor compõe no momento
em que escolhe.

| | |
|:--|:--|
| **a favor** | é o momento em que a necessidade aparece, e é o que ela descreveu («ele foi no step 1 e escolheu; e aí ele percebeu que também tem os braços») |
| **contra** | **é o defeito que o Dicionário acabou de corrigir.** A nota de 19/11/2026 está escrita no código: «O Estilo criava-o no passo 1 porque não havia outro lugar — e por isso o mesmo formulário era dois cadastros». Repetir isso para a composição é desfazer a correcção |
| **contra** | compor é um acto de **definição** (o que este exercício é), e o passo 1 é um acto de **execução** (que exercício vou dar). Misturar os dois numa tela é o que produz o campo que ninguém sabe se está a preencher |

### Comparação

| critério | A · no Dicionário | B · menu próprio | C · no Estilo |
|:--|:--:|:--:|:--:|
| um lugar que cria termos | **sim** | não | sim |
| uma lista no passo 1 | **sim** | não | sim |
| mostra o corpo da composição | razoável | **sim** | não |
| repete o defeito de 19/11/2026 | não | não | **sim** |
| código novo | pequeno | médio | médio |
| coerente com «a escola declara, não duplica» | **sim** | sim | sim |

### Recomendação: **A**, com o substantivo à vista

A composição é um termo em todos os sentidos mecânicos — tem nome, definição, tradição, verbete e
dono. Tratá-la como outra coisa obrigaria a duplicar o CRUD, a precedência e a resolução do verbete,
e cada duplicação destas diverge à primeira correcção.

O que a B tem de bom — o corpo da composição não caber numa ficha de termo — **não é um lugar, é uma
peça a mais na ficha**, e a §D mostra que a ficha já tem onde (`.trio-dono`, declarado como «o
complemento»).

E a objecção séria da A — 63 itens na lista, medidos — resolve-se no sítio onde o problema está: **o filtro da
lista** e o **agrupamento do passo 1**. A página já agrupa o passo 1 por categoria desde sempre; a
quinta categoria entra como quinto grupo. Não é um desenho novo; é o mesmo desenho com um grupo a
mais.

---

## D. Proposta visual

Todas as peças abaixo são do catálogo de [`IDENTIDADE-VISUAL.md`](./IDENTIDADE-VISUAL.md). Nenhuma
classe nasce aqui — e a checagem 8 (Peça) do `tools/check-identidade.js` é o que o garante quando
isto passar a marcação.

### D.1 A ficha da composição na lista — a mesma `.trio-plano`

A ficha do Dicionário (`linhaDoDicionario`, `bastidores.js:21946`) já é um cartão:

```
┌──────────────────────────────────────────────────────────────────────┐
│ Battement jeté com port de bras  [da escola]       [Editar] [Excluir] │  .trio-linha
│ O pé abre e fecha em quinta, e o braço passa por…                      │  .trio-frase
│ ┌────────────┐ ┌────────────┐ ┌────────────┐                          │  .trio
│ │Categoria ? │ │Tradição  ? │ │Classif.  ? │                          │
│ │ Composição │ │  Vaganova  │ │     —      │                          │
│ └────────────┘ └────────────┘ └────────────┘                          │
│ Reúne Battement jeté · Port de bras                                   │  .trio-dono
└──────────────────────────────────────────────────────────────────────┘
```

Três decisões, e nenhuma delas é gosto:

- **Nada de um segundo selo.** O selo responde a **uma** pergunta e já responde «de quem é este
  verbete» (`da escola` / `catálogo`). «É composição» não é um segundo selo: é a **Categoria**, e a
  caixa que já faz essa pergunta passa a dar essa resposta. É a regra de 12/11/2026 aplicada uma
  camada abaixo.
- **«Reúne …» vai no `.trio-dono`**, e não como quarta caixa: a `.trio` é de **três** por desenho
  declarado (`ciclo.css:2535`), e a quarta caixa faria o desenho dizer o que já não é verdade. O
  `.trio-dono` está na folha exactamente para «quem tiver outra coisa para dizer ali» — e dizê-lo em
  texto solto, separado por `·`, é a mesma leitura da `.fatos`.
- **A ficha não se distingue por cor.** Uma composição não é um estado nem um aviso; é um exercício.
  Pintá-la diferente seria pedir ao desenho que respondesse a uma pergunta que ninguém fez.

### D.2 A lista e o filtro

A coluna da lista (`div.col-lista[data-paginar][data-por-pagina="7"]`) ganha **um filtro de tipo**,
com a peça `.filtro-dobra` que a casa já usa (e que nasce fechada no telemóvel — medido: o filtro
aberto custava 204 px de uma tela de 850).

```
Procurar  ▸
  Tipo:  ( • ) Tudo   (   ) Elementos   (   ) Composições        12 de 102
```

Duas opções e um «tudo» — não uma lista de oito categorias. O Dicionário já mostra a categoria na
ficha; o filtro responde à pergunta que a lista longa faz: **«onde estão as minhas»**. É a mesma
pergunta que a etiqueta «da escola» responde numa ficha e não responde numa lista de 102.

### D.3 O formulário — um campo novo, e só um

O formulário do Dicionário ganha, **depois da Classificação e antes da definição**:

```
O que ela reúne                                          ← rótulo .campo-rotulo
┌──────────────────────────────────────────────────┐
│ Battement jeté ×  │ Port de bras ×                │    ← .escolhedor → .escolhidos/.escolhido
└──────────────────────────────────────────────────┘
  [ Battement jeté ▾ ]  [ Adicionar ]                   ← o menu + o botão, como no repertório
```

- **A peça é o `.escolhedor`**, declarada no catálogo para «uma escolha entre MUITAS, ou variável — os
  84 termos» — hoje **102**, dos quais 63 são exercitáveis. É literalmente o mesmo gesto do repertório
  da curadoria: menu, «Adicionar», ficha com «×».
- **A ordem é a que se acrescenta**, e não uma lista arrastável. Uma composição tem ordem (§B.4) e a
  ordem em que o professor acrescenta os elementos **é** a ordem que ele pensou. Um <em>drag and
  drop</em> seria uma peça nova e um gesto a aprender para o mesmo resultado.
- **O campo só aparece com `categoria: composicao` escolhida.** Um campo «o que ela reúne» num termo
  que não é composição é uma pergunta que não se aplica — e a casa já fixou que o formulário é
  «rótulo, campo e nada mais».
- **Sem texto de ajuda novo.** Os `.trio-painel` explicam o que cada caixa quer dizer; o campo novo
  não ganha parágrafo de instrução (§ «Não coloca mais esse tipo de coisa», 03/12/2026).

### D.4 O passo 1 do Estilo — um agrupamento a mais, e nada mais

O `<select id="vbnome">` já agrupa por categoria, nesta ordem: `passo`, `salto`, `ligacao`, `giro`.

```
— escolha o exercício —
▸ Passos
    Battement tendu · Battement jeté · Plié …
▸ Saltos
    …
▸ Ligações
▸ Giros
▸ Composições                          ← o grupo novo, por último
    Battement jeté com port de bras · Demi-plié com braços à la seconde
```

Os rótulos são os de `ROTULO_DE_CATEGORIA` (`bastidores.js:19294`), no plural — e é por isso que a
quinta entrada desse mapa é trabalho da fase 1 e não do desenho: sem ela, o grupo aparece sem nome.

Por último, e não primeiro, por uma razão de leitura: o professor que abre a lista procura o
vocabulário; a composição é o que ele já fez, e ele sabe o nome dela. Um grupo no topo tentaria
vender-lhe o que ele já tem.

**O `<select>` não leva marca nenhuma, e já não levava.** As opções são o `termo` puro
(`bastidores.js:21363`); a etiqueta «em turma» (`emTurma`) vive na **lista de verbetes** do Estilo, que
é outra lista. A composição recebe-a sem trabalho porque é um verbete como os outros — e a lista de
verbetes não muda.

### D.5 O que **não** se propõe

- Nenhuma aba nova, nenhum modal novo, nenhuma cor nova.
- Nenhum texto a explicar «o que é uma composição» dentro da tela. O substantivo está na categoria;
  quem lê o cartão já sabe.
- Nenhuma peça nova. Se a implementação sentir falta de uma, o caminho é o `check-identidade.js`
  reprovar e a peça nascer na folha, no catálogo e na prova — não aqui.

---

## E. Proposta técnica

### E.1 O dado — um termo, e uma lista

```json
{
  "id": "battement-jete-com-port-de-bras",
  "termo": "Battement jeté com port de bras",
  "categoria": "composicao",
  "tradicao": "Vaganova",
  "complexidade": "",
  "descricao": "…o que é e como se executa, escrito pela escola…",
  "fonte": "…procedência, como em qualquer termo…",
  "escola": "breu",
  "reune": ["battement-jete", "port-de-bras"]
}
```

Decisões dentro desta forma, e porquê:

- **`reune` guarda `id`, não nome.** P-17: o nome de exibição não é chave. O cartão mostra o `termo`
  resolvido; o dado guarda o `id`.
- **`reune` é uma lista de `id`, e a resolução é a da camada da composição.** É a consequência da
  §A.1: `plie` existe três vezes. Regra proposta: resolve-se **primeiro na camada da escola da
  composição**, e só depois no catálogo — a mesma precedência de `compor()`, aplicada ao elemento e
  não à lista. Sem esta regra, a composição do `breu` que reúne `plie` cita o *Plié* do catálogo
  (`passo`) em vez do do `breu` (`conceito`), e a diferença não dá erro nenhum — dá um exercício
  errado.
- **`complexidade` fica vazio**, e por decisão dela (§G-2): se for para avisar, deriva-se das partes.
  Gravar uma classificação à mão aqui criaria a segunda resposta para a mesma pergunta (§B.2).
- **O verbete é obrigatório**, e é o que faz a composição produzir documento: o nome da composição
  tem de existir em `notacao.json` como qualquer exercício, senão a aula cai em lacuna (§A.4).
- **`categoria: composicao` entra em TRÊS sítios, e o primeiro é o que declara.** As categorias do
  vocabulário são declaradas em `biblioteca/modalidades/bale-classico/tradicoes.json` → `categorias`
  (um mapa `chave → descrição`), e é de lá que `catalogo-seed.js:113` as exporta; é esse o sítio da
  verdade. Depois: `CATEGORIAS_DE_EXERCICIO` (`bastidores.js:30079`, de onde sai o passo 1) e
  `ROTULO_DE_CATEGORIA` (`bastidores.js:19294` — o mapa dos rótulos dos grupos do `<select>`, que hoje
  só conhece os quatro). Sem o terceiro, o grupo novo aparece sem nome.
- **`reune` mora no TERMO**, e não no verbete — com a consequência declarada na §E.4: o verbete tem
  versões datadas e o termo não. Guarda-se no termo porque `reune` não entra no documento impresso, e
  o que entra (o nome e as células) já está protegido.
- **A ordem é a da lista.** `reune` é indexado; a ordem de execução é a ordem da escrita. Não se
  acrescenta um campo `ordem` — a posição na lista já é a ordem, e um segundo campo seria a segunda
  resposta.

### E.2 A validação — quatro recusas, e cada uma com a sua mensagem

| recusa | quando | porquê |
|:--|:--|:--|
| **elemento inexistente** | um `id` de `reune` não resolve em nenhuma camada | a composição citaria o nada |
| **menos de dois elementos** | `reune` tem 0 ou 1 | um só elemento não é uma composição: é o próprio elemento, com nome trocado |
| **elemento que é composição** | um `id` de `reune` é ele próprio `categoria: composicao` | **§G-4**: compor composições é uma decisão, não um efeito secundário |
| **sem verbete** | o nome não existe em `notacao.json` | a aula cairia em lacuna sem ninguém saber. **É mais estrito do que a regra dos elementos** — 102 termos e 6 verbetes —, e de propósito: um elemento pode esperar pelo verbete (a progressão de referência declara-o antes de alguém o decompor), mas a composição **nasce** para ser dada numa aula |

A guarda é do **servidor**, e não da tela — é a regra que `verbete.js` já escreve no cabeçalho: «A
tela é uma conveniência; a guarda é o servidor». A mensagem diz a razão: «o elemento *X* não existe
nesta escola nem no catálogo» é informação; «erro de validação» não é.

### E.3 A cadeia — o que muda, e o que não muda

| estação | muda? | o quê |
|:--|:--|:--|
| passo 1 do Estilo | **sim** | a quinta categoria em `CATEGORIAS_DE_EXERCICIO` e no agrupamento do `<select>` |
| verbete | **não** | o contentor já serve a composição (§A.3) |
| `repertorio` da curadoria | **não** | já é uma lista de nomes livres |
| `Conteúdo do nível` | **não** | já aceita qualquer nome; a régua só compara com o repertório |
| notação / folha / captura | **não** | as chaves já derivam do nome (§A.4) |
| âncora `.fipp` | **não** | o `vocabulario.json` já entra no hash; a composição entra com ele |
| índices | **não** | `indices/` indexa ciclos e escolas, não o vocabulário |

**Uma coisa muda de significado e tem de ser dita:** os eixos (técnica / poiese) de uma composição
saem dos **trechos do verbete**, como hoje. Se a composição *Battement jeté com port de bras* tem no
verbete dois trechos de Peso e dois de Braço, o plano e a captura mostram os dois eixos — sem que
ninguém declare nada. É a regra que acabou de entrar («cada eixo mede a parte do exercício que lhe
pertence»), a funcionar sem alteração. **A composição não precisa de dizer a que eixo pertence: o
verbete diz por ela.**

### E.4 A versão — a pergunta já está respondida, e a resposta é «versões datadas»

A pergunta que ela pediu para responder com fundamento tem **uma resposta já decidida e já
implementada** neste repositório, e é preciso dizê-lo antes das hipóteses: o verbete tem **versões
datadas**.

- `motor/nucleo/notacao.js:571` → `estadoDoVerbete(registro, data)` escolhe o estado que valia
  **naquela data**. Três casos, sem relógio: sem data (ou posterior ao último `ate`), vale o estado
  corrente; com data anterior a um `ate`, vale o `versoes` dessa entrada; com data anterior a todos,
  vale a entrada mais antiga.
- `motor/servidor/verbete.js:938-965` → quando o verbete está **vinculado** (compõe um plano), a
  gravação não o reescreve por baixo: o estado anterior vai para `versoes[]` com `ate` (a data em que
  deixou de valer) e `motivo`. Sem vínculo, não se cria histórico — «não há passado a guardar».
- A decisão está registada como dela: *«A ESCOLHA DELA, entre as três: **versões datadas**. Um verbete
  que já compõe um plano não se reescreve por baixo do documento»* (`provar-verbete.js:1747`), e a
  §J dessa prova mede o caminho inteiro — o mesmo envelope derivado com duas datas sai com dois
  textos.

Isto arruma a §E.4 quase toda, e por uma razão que a §A.3 já tinha medido: **a composição é o
verbete**. A execução dela — as células, as contagens, os sinais que o documento impresso mostra — é
o verbete, e portanto **já tem histórico datado, sem uma linha nova**.

E há uma segunda guarda, que também já existe e que foi feita exactamente para este caso: o `.fipp`
guarda **dois** shas desde 20/11/2026 — `notacao_sha` (o alfabeto) e `notacao_vocabulario_sha` (o
vocabulário). O motivo está escrito no `tools/hash-ciclo.sh:271-274`: *«o vocabulário diz o NOME do
exercício, a tradição e a classificação — e as três são do documento impresso. Uma alteração de nome
não muda o `notacao.json`, portanto o selo antigo não a via.»* **Renomear uma composição é
exactamente esse caso** — e agora é visto. E quando a única divergência é o dicionário, o `--check`
sai com **código 2** e o `derivados.yml` **não reancora** de propósito: «para o `derivados.yml` não
reancorar e deixar o sinal de pé». A âncora não só detecta a alteração — ela recusa-se a apagá-la do
radar.

**O que continua em aberto, e é pequeno mas real.** O `vocabulario.json` **não tem `versoes`**: as
versões datadas vivem no alfabeto, e o termo não as tem. Ora, `reune` e `descricao` são atributos do
**termo** (§E.1), não do verbete. As duas arrumações possíveis:

| onde `reune` mora | o que ganha | o que custa |
|:--|:--|:--|
| **no termo** (`vocabulario.json`) — a proposta da §E.1 | o formulário do Dicionário edita-o, a lista mostra-o, e o CRUD já existe | **não tem histórico datado**: corrigir «reúne» não diz desde quando. A âncora acusa (o `notacao_vocabulario_sha` muda), mas acusa *que* mudou, não *quando* cada versão valeu |
| **no verbete** (`notacao.json`) | herda `versoes[]` de graça, e é onde `metodo`, `posicao` e `cobre` já vivem | o formulário do Dicionário **não edita verbetes** — a composição passaria a ser editada no Estilo, que é o defeito de 19/11/2026 outra vez |

**A recomendação é o termo — e a razão é de consequência, não de gosto: `reune` não entra no documento
impresso.** O que o documento mostra de uma composição é o **nome** e as **células**; as duas estão
protegidas (o nome pelo `notacao_vocabulario_sha`, as células pelas versões datadas do verbete). O
`reune` é o que explica a composição a quem a lê na tela; corrigi-lo não muda uma aula publicada. Um
histórico datado para um campo que não sai no documento seria guarda a mais — e a casa já pagou o
preço de guardar duas vezes a mesma coisa.

**O que isto NÃO faz, dito por inteiro:** corrigir o `reune` de uma composição que já entrou num plano
é uma alteração **sem data de validade**, e ler hoje o plano de Outubro mostra a lista de hoje. É
aceitável porque a lista não é o documento. **Se ela quiser que seja datado também**, então `reune`
migra para o verbete e o formulário do Dicionário ganha a mão no verbete — e isso é uma decisão maior
do que a composição (§G-5).

### E.5 O risco do nome como chave, e o que ele já custa

A cadeia compara **nomes** (§A.4), e um nome composto — «Demi-plié com braços à la seconde» — traz
acentos, espaços e um `à`. Três consequências, todas já medidas neste repositório:

- **o slug colapsa.** `slugDe` (`derivar-ciclo.js:50`) tira os acentos e transforma **tudo o que não
  seja letra sem acento ou dígito** em `_`: «Demi-plié com braços» e «Demi plié com bracos» dão o
  mesmo `demi_plie_com_bracos`. É a colisão que a captura acabou de resolver por posição
  (`chavesDoBloco`), e aqui volta a aparecer;
- **a comparação é por texto exacto.** `termoForaDoRepertorio` compara nomes com nomes: um espaço a
  mais na curadoria e a aula fica fora do repertório — o sintoma é o exercício desaparecer da aula,
  sem erro;
- **renomear uma composição é renomear a chave.** O nome vai no plano, no repertório e nas chaves da
  captura; um «renomear» que mudasse o texto quebraria os três.

**Não se propõe resolver isto agora.** Propõe-se **declará-lo**: a composição torna visível uma
dívida que já existe no exercício simples («Battement jeté» já tem acento). A regra que impede o pior
é pequena e cabe nesta fase: **o nome de uma composição não se edita depois de ela entrar num plano**
— o formulário mostra o campo travado com a razão, e a alternativa é criar outra. É a mesma lógica da
recusa de apagar o que já compõe um plano.

### E.6 A homonímia com `compor()`

O substantivo do domínio é **composição**, e `compor()` já é o nome da função que junta catálogo e
escola (`comum.js:142`) — dois sentidos da mesma palavra no mesmo código, e a confusão aparece à
primeira leitura de quem chegar depois.

Regra proposta, e é só de nomes: **o domínio fica com «composição» e com `reune`**; a função de
catálogo **não se renomeia** (renomear `compor` toca em todos os produtos, e o passado não se
reescreve). Nenhuma função nova deste plano se chama `compor*`. Se em algum sítio for preciso
desambiguar, escreve-se `exercicioComposto`, e nunca `composicao` para as duas coisas.

---

## F. Plano de implementação

Quatro fases, e a ordem é a das dependências: a categoria antes do formulário, o formulário antes do
passo 1, tudo antes da prova.

| # | fase | o que entra | ficheiros | prova |
|:--|:--|:--|:--|:--|
| **1** | **a categoria existe** | `composicao` em `tradicoes.json` → `categorias`; em `CATEGORIAS_DE_EXERCICIO`; e em `ROTULO_DE_CATEGORIA`; `reune` no `validarTermo` | `biblioteca/modalidades/bale-classico/tradicoes.json`, `catalogo-seed.js`, `termo-repo.js`, `bastidores.js` (30079 e 19294) | `provar-dicionario` estendida: a categoria chega ao servidor e ao passo 1 |
| **2** | **o formulário** | o campo «o que ela reúne» com `.escolhedor`, visível só com a categoria; as quatro recusas da §E.2 | `bastidores.js` (formulário + `POST`), `termo-repo.js` | nova `provar-a-composicao.js`: grava, recusa os quatro casos, e o cartão diz «Reúne …» |
| **3** | **a ficha e a lista** | `.trio-dono` com «Reúne …»; o filtro de tipo na coluna da lista | `bastidores.js` | a mesma prova: o filtro conta 102 + N, e o `check-identidade` a 0 erros |
| **4** | **a composição produz documento** | um ciclo de teste com uma composição real, de ponta a ponta: repertório → sequência → verbete → aula → notação → captura | nenhum (é medição) | `gerar-ciclo.sh` + `check-pacote.js` + `hash-ciclo.sh --check`, e a leitura da aula gerada |

**Dependências e riscos, declarados:**

- **A fase 4 depende de haver um verbete para a composição.** Sem ele, a aula cai em lacuna — e é
  melhor descobrir isso na fase 4 do que na mão da professora.
- **O `EXPURGO` do `breu` apaga o rasto — e hoje não apaga o do dicionário.** A composição nasce como
  termo `escola: 'breu'`; o expurgo remove `professores/**`, `escola/**` e as chaves de KV, e **não
  toca** em `vocabulario.json` nem em `notacao.json` (§A.7, medido: 4 termos e 4 variantes de verbete
  de duas escolas já expurgadas continuam lá). Ou a §G-9 se resolve **antes** desta fase, ou a
  primeira composição do `breu` torna o problema maior do que ele já é.
- **A `danca-moderna` não tem alfabeto.** A fase 1 não pode presumir que há elementos para reunir:
  numa modalidade sem vocabulário, o `.escolhedor` vem vazio e o formulário diz isso.
- **Nada disto toca no formulário de lançamento** que acabou de entrar (`ee719284`), nem em nenhum
  verbete existente, nem no `.md` de nenhuma aula.

**O que fica de fora, de propósito:** a camada pedagógica (`exige`/`ensina`/`expressa`) — é a L1/C22,
uma frente própria; a composição de composições (§G-4); a renomeação (fase seguinte, se ela quiser);
e qualquer generalização do balé para as outras modalidades.

---

## G. Decisões que dependem da proprietária

Cada uma com a minha recomendação e com o que muda se a resposta for a outra. **A §G-1 trava as
outras.**

**G-1 · O que a composição é, afinal?**
Recomendo: **um termo do dicionário**, com `categoria: composicao` e uma lista `reune` (Alternativa A).
Se for um objecto próprio (Alternativa B), o CRUD, a precedência e o passo 1 passam a ter duas
fontes, e a composição precisa de um segundo caminho até ao verbete.
**E há um acto que é dela, e não do código:** acrescentar `composicao` às categorias é **declarar
conteúdo**, e a P-16 diz que o conteúdo se declara uma vez por quem sabe — `tradicoes.json` →
`categorias` ganha a chave com a descrição que ela ditar.

**G-2 · O «complexo» do vocabulário e o «complexo» dela são a mesma coisa?**
Recomendo: **não são, e o campo fica como está.** A classificação fica sobre o elemento e serve ao
aviso; a composição não é um terceiro valor. Se ela quiser o aviso também nas composições, ele
**deriva-se** das partes.

**G-3 · A composição tem de ter verbete?**
Recomendo: **sim, e é obrigatório.** Sem verbete não há música, não há trechos, não há eixos, e a
aula cai em lacuna. A alternativa — uma composição sem verbete — produziria um exercício que aparece
no plano e não aparece na aula.

**G-4 · Uma composição pode reunir outra composição?**
Recomendo: **não nesta fase**, com a recusa a dizer porquê. Compor composições parece natural e abre
uma recursão sem fundo: o que é uma composição de terceiro grau, e quantas vezes o documento a
expande? Se ela quiser, é uma decisão própria com uma regra de profundidade.

**G-5 · O `reune` e a definição de uma composição passam a ter versões datadas?**
Recomendo: **não nesta fase.** O que uma aula publicada mostra — o nome e as células — já está
protegido: o nome pelo `notacao_vocabulario_sha` do `.fipp`, as células pelas versões datadas do
verbete (`estadoDoVerbete`, §E.4). O `reune` não sai no documento, e por isso não ganha histórico.
Se ela quiser que ganhe, `reune` migra para o verbete — e então o formulário do Dicionário passa a ter
mão no verbete, que é uma decisão maior do que as composições.

**G-6 · O nome de uma composição pode ser editado depois de ela entrar num plano?**
Recomendo: **não** — o nome é a chave de toda a cadeia (§A.4, §E.5). O campo fica travado com a
razão à vista.
**E a alternativa não é tão limpa como parece, por uma assimetria medida:** o *verbete* tem
«descontinuar» e «retomar» (`verbete.js:808-861`), o **termo não tem** — o `descontinuar` que existe
fora dele é o das **turmas** (`marcarTurmasSemHabilitacao`). Ou seja, «criar outra e descontinuar a
anterior» deixa o termo velho a aparecer para sempre na lista do Dicionário — que é exactamente o
«lixo que não pode mais acontecer». Se ela precisar de renomear, então o rename tem de ser uma
operação própria: renomear o termo **e** o verbete **e** as citações nos planos, num só acto — não um
`POST` do formulário.

**G-7 · O nome da composição é escrito livremente, ou é montado a partir dos elementos?**
*Não tenho recomendação firme, e por isso pergunto em vez de escolher.* Escrito («Demi-plié com braços
à la seconde») é o que ela descreveu, e é o que o professor faz. Montado («Battement jeté + Port de
bras») garante que o nome diga sempre o que ela reúne — e nunca mais se desactualiza quando um
elemento sai. **Escrito**, com a lista ao lado a mostrar o que ela reúne, é a minha inclinação — mas é
uma decisão de produto, e a segunda opção protege contra a composição que muda e o nome que fica.

**G-8 · Onde ela aparece na lista do Dicionário — filtro, ou ordem?**
Recomendo: **um filtro de tipo** (Tudo / Elementos / Composições), e não uma ordem que ponha as
composições no topo. A ordem da lista é a do cadastro, e mudá-la faria a mesma lista mudar de
critério duas vezes — por tipo e por data.

**G-9 · O expurgo de uma escola passa a levar consigo os termos e os verbetes dela?**
Recomendo: **sim — e antes das composições**, porque hoje já há lixo no dicionário partilhado
(§A.7: 4 termos e 4 variantes de verbete de `batata` e `calango`, duas escolas expurgadas). Parece
pequeno e não é: a camada de escola do dicionário é a única parte do repositório que o expurgo não
alcança, e as composições vão viver exactamente nela. Sem esta decisão, cada composição do `breu`
acrescenta ao lixo que ela disse que não podia mais acontecer.
*Consequências a decidir comigo:* (a) o expurgo passa a **editar** dois ficheiros partilhados — o que
é uma escrita nova, num sítio onde nenhuma escola até hoje escreveu; (b) os verbetes `@<escola>`
saem, e como o alfabeto é **da modalidade e não da escola**, o `notacao_sha` de **todos** os ciclos
muda — o `--check` responde **2** em cada um e o `derivados.yml` não reancora de propósito, ou seja,
é uma reancoragem manual de todos os ciclos vivos; (c) um termo do catálogo que a escola tenha
**adoptado** (`plie` do `breu`, com `categoria: conceito`) não se apaga — sai a entrada da escola e
volta a valer a do catálogo, o que **muda a categoria** do termo para quem já o usava. Este último é
o caso que eu não resolveria sem a sua palavra.

---

## O que **não** se fez, e porquê

Nenhum ficheiro de código foi alterado; nenhum verbete foi tocado; o formulário de lançamento que
acabou de entrar não foi mexido; nenhuma regra do balé clássico foi estendida a outra modalidade;
nenhum modelo paralelo ao vocabulário foi desenhado; nenhum conceito estabelecido foi renomeado. Este
documento é análise, e o número de decisões em §G é a medida de quanto ainda depende dela.

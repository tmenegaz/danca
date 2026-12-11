# Os dois ambientes — o professor e o aluno. O mapa do que existe, e o plano por etapas

> **Data:** 09/12/2026 · **Natureza:** análise e plano. **Nenhum ficheiro de produto foi alterado.**
> **Origem:** o pedido — «eu preciso de dois relatórios: o que a gente entrega para o aluno e o que a
> gente entrega para a escola»; «esse relatório já não está de alguma maneira espalhado no ciclo, no
> plano e na aula?»; «eu preciso saber a respeito da musicalidade porque eu acho que ela já está
> feita de alguma maneira, só que pulverizada»; «o formato da entrega dos relatórios está bem ruim
> atualmente»; a segunda volta, que reescreveu metade — «essa página ela é do professor ou ela é do
> aluno?… cada um deles possui abas»; e a terceira, que fechou as nove decisões e acrescentou dois
> botões a mudar de lugar.
>
> **O que este documento é.** O mapa do que existe hoje **com a evidência medida**, os cinco defeitos
> que a medição encontrou, o contrato do conteúdo dos dois lados, a **arquitetura das duas páginas**
> com as suas abas, quem entra e como, o que falta no cadastro, os dois botões que trocam de lugar, e o
> plano por etapas — as duas últimas na beta e na produção.
>
> **O que ele não é.** Não é a implementação. As nove decisões estão fechadas na §9, e o que resta
> aberto são quatro, e estão na §9.2 — por nome.

---

## 0. Nota de correção — 09/12/2026, mesmo dia

A segunda conversa mudou quatro coisas, e uma delas **apaga uma secção inteira** deste documento. Fica
escrito o que mudou, para não se ler a versão de ontem como se fosse a de hoje.

| o que dizia | o que passou a ser |
|:--|:--|
| «cinco entregáveis, reduzir a dois» | **não há entregáveis.** Há dois **ambientes** com abas, que existem sempre — §4 |
| o botão «Gerar .md», depois «Gerar relatório» | **desaparece.** Não há gesto de gerar — §4 |
| o campo «Gerado por» | **desaparece.** Quem assina é quem autenticou — §6 |
| o aluno é um destinatário | o aluno tem **página própria, com link próprio**, e isolada dos outros — §5 |

**E a terceira conversa, no mesmo dia, fechou as nove primeiras perguntas**; a quarta fechou as
restantes. O que ficou decidido, e está aplicado nas secções abaixo:

| pergunta | decisão dela |
|:--|:--|
| nomes das abas | **substantivos** |
| «Instrumento» é aba própria | **sim** |
| professor entra como | **endereço próprio + a senha dele** — e **nada é disparado** |
| a anamnese na página do aluno | **sim, inteira** — «é uma informação do aluno, é dele» |
| WhatsApp | **API contratada.** «A gente não vai abrir um espaço de WhatsApp… a gente vai enviar via API» |
| contacto do aluno ou do responsável | **o que estiver cadastrado** — «isso não interessa pra gente» |
| guia e musicalidade como entregáveis | **saem** |
| a direção | vê o sistema pelos Bastidores; aluno e família **só** a página do aluno |
| «o que a gente usa em estágios» | **é a listagem** — a mesma da Audição e do Dicionário |
| o link do aluno dura | **para sempre** — «o do aluno não [é temporário]» |
| as restrições físicas | **entram** — «é do próprio aluno» |

**E um pedido novo, ao fim do dia — o acesso.** «Cadeado no portão da rua e porta da casa aberta…
deixa a casinha do cachorro aberta pro cachorro circular.» A §10 mede-o e desenha-o:

| o que ela decidiu | como fica |
|:--|:--|
| a escola só entra pela rede autorizada, e a lista é mudada só por ela | **o portão**, por escola, em `CF-Connecting-IP` (§10.8) |
| nada fica público, nem o vocabulário | as leituras passam a exigir **o token que o Estúdio já tem** (§10.3) — a mesma senha, sem exceção |
| o professor não trabalha de casa | o portão aplica-se ao relatório dele; trabalhar de casa é acordo com a escola (§10.6) |
| o aluno: nunca IP, e um **código de seis dígitos** com **4 dispositivos** | **sim, dá** — e é melhor do que IP, porque não depende de rede (§10.4) |
| CGNAT: aceitar o portão largo | **aceite** — «a gente tem a senha» (§10.9) |
| a lista de IPs é gerida no painel da raiz, com CRUD | é a página que só ela administra (§10.11) |
| a escola nasce com o IP **capturado**, não perguntado | é o acto da criação que o captura (§10.8) |

**A medição encontrou as leituras da escola abertas** (§10.2) — e é isso que torna a Fase 0 urgente: as
duas páginas novas vão pousar sobre essas rotas.

**E a quarta conversa fechou as duas últimas**: o link do aluno é **permanente** (§5.2), e a página do
professor é **endereço próprio** (§5.1). Ela acrescentou ainda o modelo do **empilhamento** — uma
listagem de aulas que não repete o que não mudou (§4.2).

**E duas coisas de interface que mudam onde os botões vivem** — §4.4:

- o «Captura para impressão» sai do cartão da listagem e **nasce dentro do formulário** de lançamento;
- no lugar dele, no cartão, entra o **acesso ao relatório**, que só passa a existir depois de os dados
  estarem lançados.

**E o que NÃO mudou**, porque continua verdadeiro e continua a ser o trabalho:

- os **cinco defeitos** da §2 — o mais grave deles é que o documento que se entrega imprime «—» onde o
  professor lançou marcas reais;
- os **contratos de conteúdo** da §3 — mudaram de suporte (de ficheiro para página), não de conteúdo;
- a conclusão da §1: o guia de observação e a musicalidade **já estão dentro do documento da aula**, e
  não precisam de página própria.

---

## 1. As três respostas curtas

### 1.1 Sim — o relatório já está espalhado, e em grande parte já está escrito

A pergunta dela era a certa, e a resposta é mais forte do que «sim». Medido nos documentos gerados do
ciclo `01-breu-cortina-branca-bale-classico`:

| a peça do relatório | onde ela **já vive hoje** | funciona? |
|:--|:--|:--|
| o que o professor se propôs | `plano.md` §Objetivo geral, §Objetivos específicos, §Marcos parciais | **sim** |
| o ritmo e o volume de cada aula | `plano.md` §Blocos e distribuição, `aula-NN.md` §3 | **sim** |
| a régua com que se mede | `plano.md` §Régua da rubrica | **sim** |
| a data, a sala, o professor, a duração | `aula-NN.md` §1 | **sim** |
| o que se observa (o instrumento) | `po.md` §Dimensões, §Itens de cada dimensão | **sim** |
| a linha de base | `po.md` §Linha de base | **sim** |
| **o guia de observação** | `aula-NN.md` **§5 — «Guia de observação do professor»**, com Corpo · Técnica · Poiesis | **sim** |
| **a musicalidade** | `aula-NN.md` **§4 — «Bloco de musicalidade»** + o critério em §5 Poiesis | **sim** |
| o que aconteceu em cada aula | `dados.json` → lançamentos | **sim** |
| as marcas por aluna e por critério | `dados.json` → `aulas[nn].solo/barra/centro/musicalidade` | sim, **mas não chegam a documento** |

**A consequência, e é ela que muda o desenho.** O «guia de observação» e a «musicalidade» **não são
entregáveis em falta**: são **secções que já estão dentro do documento da aula**. O entregável
separado não acrescenta — **repete pior**. Medido lado a lado:

- o `aula-01.md` §5 lista **6 critérios de Técnica** e as marcas de cada aluna; o entregável «guia»
  imprime **uma linha** em «O que observar (do PO)»;
- o `aula-01.md` §5 lista **3 critérios de Poiesis**, incluindo «a musicalidade — Domínio parcial»; o
  entregável «musicalidade», com o PO real, imprime **`[Preencher: a dimensão musical do PO]`** —
  embora o PO declare `dimensoesObservadas: Solo · Barra · Centro · **Musicalidade** · Expressão`.

Isto é o que a pergunta dela antecipou. O corte certo não é «cinco → dois» escolhendo quais apagar:
é reconhecer que **três dos cinco são o mesmo registo a três distâncias** (aluna, aula, ciclo) e os
**outros dois são secções de um documento que já existe**.

### 1.2 «O futuro» não é tempo — é *antes da aula*

A opção C estava mal explicada por mim. O guia de observação é o único dos cinco que é escrito
**antes** de a aula acontecer, e é por isso que ele não pode viver dentro de um relatório:

| | quando se escreve | para que serve |
|:--|:--|:--|
| guia de observação | **antes** — a folha que se leva para a sala | dizer o que olhar enquanto acontece |
| os outros quatro | **depois** | dizer o que aconteceu |

Os dois têm de existir em instantes diferentes, e um documento que só existe depois do facto não pode
conter o que era preciso antes dele. Não é uma questão de gosto: é a ordem dos acontecimentos.

**E isso já está resolvido no sistema, sem entregável nenhum:** o guia é a §5 do documento da aula, e
a aula é publicada antes de ser dada. Nada se perde se o entregável «guia» sair da lista.

### 1.3 As duas entregas do ciclo existem — mas só dentro do calendário

Ela disse «dentro do ciclo eu tenho duas entregas, olhe no calendário do plano». Estão lá, e são:

| entrega | regra | neste ciclo (8 aulas) |
|:--|:--|:--|
| **avaliação formativa** | a aula do meio, arredondando para cima | **aula 04 — 16/12/2026** |
| **avaliação somativa** | a última aula | **aula 08 — 25/12/2026** |

**Medido, e é o que falta:** a regra vive **só** em `tools/calendario.py` (linhas 28–29), que imprime
a tabela do calendário. Fora dali, **nada no sistema sabe disto**:

```
grep -rn "formativa|somativa" porta/index.html tools/templates/lancamento.html \
     motor/nucleo/*.js tools/lib-vistas.js   →   0 ocorrências
```

Não está no `dados.json`, não está no `ciclos.json`, não está em nenhum dos cinco entregáveis, e o
índice de cada aula **não tem o campo**. As 8 aulas do índice têm `n, data, inicio, fim, marco,
lancada, ancora, prazo, config` — e nenhuma diz «esta é a formativa».

**É calculável sem inventar nada:** `ciclos.json` traz `total_aulas: 8` e as 8 aulas com data. A regra
é a mesma do calendário (meio arredondado para cima; última). O que falta é **declarar** o resultado,
e não voltar a calcular em cada sítio — é a regra do projeto.

---

## 2. O que a medição encontrou de quebrado

Cinco defeitos, todos com número. Nenhum deles foi inventado: cada um saiu de gerar os entregáveis
com os dados reais do ciclo e ler o que saiu.

### 2.1 O relatório imprime «—» em todas as células

O bloco `Solo` da aula 01 tem, no dado, **6 marcas reais** (`battement_jete: Bom`,
`plie: Bom`, …). O relatório gerado imprime:

```
| Aluna(o) | Battement jeté · [Perna: 5ª → - ● × 5ª] | … | Relevé · [Perna: ED → ↓ 5ª] |
|:--|:--:|…|
| Vavá     | — | — | — | — | — | — | — |
```

**A causa:** as chaves não são as mesmas. O dado guarda o **nome do exercício** (`battement_jete`); a
captura que o relatório lê guarda **exercício + notação** (`battement_jete_perna_5_5`). Nenhuma casa.
E no mesmo ciclo convivem **as duas convenções**: as aulas 01, 02 e 04 usam a antiga, as 05 e 06 usam a
nova. A 03 não tem marca nenhuma.

**Isto não é cosmético — é perda de evidência no documento que se entrega.** O professor lançou; o
relatório diz que não há nada.

### 2.2 A musicalidade é registada e nunca impressa

`dados.json`, aula 01:

```json
"musicalidade": {"vava": {"sustentar_a_transferencia_com_musicalidade_e_controle_do_movimento": "Precisa melhorar"}}
```

E nos três entregáveis que leem o registo:

```
out-relatorio.md       musical: 0
out-acompanhamento.md  musical: 0
out-caderno.md         musical: 0
```

**A causa:** o relatório percorre os **blocos da captura** — `solo, barra, centro, expressao,
linha_de_base` — e a captura **não tem bloco de musicalidade**. O dado existe e o laço nunca o visita.

### 2.3 O entregável «musicalidade» não encontra a musicalidade do PO

Com o PO real do ciclo, imprime:

```
### O que o PO declara da musicalidade
- [Preencher: a dimensão musical do PO]
```

**A causa:** `mdMusicalidade` procura a dimensão em `dimensoesDe(po)`, que lê **`po.linhaDeBase`** — os
4 grupos do corpo, onde não há música. A dimensão musical está noutro campo, que o PO declara com
todas as letras: `dimensoesObservadas: [Solo, Barra, Centro, Musicalidade, Expressão]`, e em
`itensPorDimensao` no eixo **Poiesis**.

O entregável que existe para a musicalidade é o único que não a vê.

### 2.4 O acompanhamento declara em falta o que existe

```
## Linha de base
[Preencher: linha de base — vem do PO, que não está no JSON]

## Diferenças observadas em relação à linha de base
[Preencher: a comparação depende da linha de base, que vem do PO.]
```

**O PO tem a linha de base**: 4 grupos, com os aspectos observados. O entregável diz que não existe.
É o mesmo erro do §2.3 — quem lê o PO não o lê todo.

### 2.5 O guia imprime a chave crua

```
- **Os elementos basilares:** aspectosObservados *o tendu*
```

A palavra `aspectosObservados` é o **nome do campo**, não o rótulo. Saiu para o papel.

**E um sexto, que não é defeito mas envelhece mal:** o nome do ficheiro não tem autor, data nem
versão — `acompanhamento-vava.md`. Dois ficheiros gerados com uma semana de diferença chamam-se igual,
e nada dentro deles diz que são diferentes.

---

## 3. O contrato do conteúdo — os dois lados

**O conteúdo é o desta secção; o suporte é o da §4.** O que aqui está é o que cada lado mostra e o que
se recusa a afirmar; como isso se arruma em abas, e quem entra, vem depois.

Cada linha responde a **perguntas nomeadas** do catálogo de `PLANO-PERGUNTAS-DA-PROVENIENCIA.md`, e
cada uma leva **a recusa escrita** (§3 do plano: toda resposta diz o que NÃO afirma).

### 3.1 O lado do aluno

**Quem lê:** o aluno, e o responsável que ele indicar. **Tom:** o que se trabalhou e onde ele está —
sem jargão de método, sem comparação com colegas.

| secção | o que diz | de onde | pergunta |
|:--|:--|:--|:--|
| Identificação | aluno (apelido), turma, ciclo, escola, professor, período | índice + cadastro | AL11 · CT10 |
| O que o professor se propôs | objetivo geral e objetivos específicos do ciclo | `plano.md` | — (contexto) |
| O que o professor observa | as dimensões e os itens do PO, nas palavras dele | `po.md` | — (contexto) |
| **Aula a aula** | data, o que se trabalhou, **o resultado na régua da turma**, a observação escrita do professor (quando existe) | `dados.json` + captura | AL01 · AL02 |
| **As duas entregas** | a formativa e a somativa, com o estado declarado em cada uma | índice + `dados.json` | CT02 |
| Onde ele está agora | as marcas da última aula com registo, e a comparação com a linha de base | `dados.json` + `po.md` | AL05 · AL08 |
| Proveniência | a âncora do ciclo, quem **registou** a aula, quando | `.fipp` + lançamento | PV01 · PV08 · PV09 |

**A régua.** O relatório imprime a régua **da turma**, não uma lista fixa: neste ciclo é
`Bom · Precisa melhorar · Recomeçar`; noutro é `Insatisfatório · Em desenvolvimento · Satisfatório ·
Excelente`. Sem régua declarada, `[Preencher: a régua da turma]` — nunca um nível inventado.

**A observação do professor é opcional, e é ela que dá o sentido.** Ela disse: o professor «pode
somente entregar algo por escrito, se ele quiser, comentar os pontos que ele colocou utilizando a
régua, ou simplesmente o aluno verifica pela régua». As duas coisas cabem: a régua sempre; a frase
quando existir. E a observação do **verbete** — a que acabámos de pôr a circular — entra aqui, porque
é ela que explica ao aluno o que aquele critério quer dizer.

**As recusas, escritas no documento:** não compara com colegas (`AL03`/`AL04` sem ranking); não
conclui aprendizagem (`AL08` separa as quatro ausências); «não observado» ≠ «não aconteceu» ≠ «não
registado» ≠ «zero».

### 3.2 O lado do professor — que é também o da escola

**Quem lê:** o professor; e a direção, que é quem responde pela escola. **Tom:** governança — o que se
propôs, o que se cumpriu, o que o instrumento não alcançou, e onde os alunos se agrupam.

> **Uma nota sobre «dois».** Na primeira conversa ela pediu «um relatório para o aluno e um para a
> escola»; na segunda, «a página é do professor». As duas coisas são a mesma página vista por dois
> leitores — o professor é quem planeja e executa, e a direção é quem responde —, e é por isso que este
> lado tem **Planejamento, Execução, Alunas, Instrumento e Caderno**. Se a direção precisa de uma porta
> própria (sem o caderno, e com a escola inteira e não um ciclo), isso é uma terceira página — e a
> §9.1 responde: **não agora**.

| secção | o que diz | pergunta |
|:--|:--|:--|
| O que o professor planejou | objetivo geral, os específicos, marcos por aula, volume por bloco | — |
| O que aconteceu | aderência ao plano (`seguiu` / `em parte` / `não`), o que se ajustou, o que surpreendeu | EN01 · EN02 · EN03 |
| Cobertura | que objetivos têm e não têm observação registrada | EN05 |
| **Agrupamento por dificuldade** | onde `parcial`/`nao` se repete, por aluno e por critério, desde quando | AL03 |
| **Agrupamento por êxito** | onde `ok` se repete, com a distribuição da turma na mesma coluna | AL04 |
| A turma | presença e falta por aula; permanência agregada, **sem nomes** | AL02 · PE04 |
| O instrumento | que colunas foram observáveis, quais concentraram `nao_vi`, quais nunca se usaram | OB01 · OB02 · OB03 |
| As duas entregas | formativa e somativa, com o estado da turma em cada uma | CT02 |
| Proveniência | a âncora do ciclo, quem registou cada aula, e o elo de cada ajuste | PV01 · PV08 · PV09 |

**A fronteira, e é a linha que o projeto não cruza.** «Agrupar por dificuldade» **não** é «quais
alunos precisam de ajuda» — o §2.1 do plano de perguntas recusa essa pergunta, porque o critério de
necessidade é da escola. O que se entrega é a **recorrência da marca**: em que colunas, em que aulas,
desde quando. O agrupamento é por **critério**, não por juízo sobre a pessoa.

---

## 4. Os dois ambientes — e não uma lista de entregáveis

O pedido de 09/12/2026 desfez a lista que a primeira versão desta página propunha, e é bom que a tenha
desfeito: **não há entregáveis, não há botão «Gerar relatório», não há campo «Gerado por».** Há **dois
ambientes**, um do professor e um do aluno, cada um com as suas abas, e ambos existem sempre — sem se
gerar nada.

| | o ambiente do **professor** | o ambiente do **aluno** |
|:--|:--|:--|
| **de quem é** | do professor do ciclo | de uma aluna, uma por link |
| **o que mostra** | o ciclo inteiro: o plano, a execução, a turma, o instrumento, o caderno | só ele: o que trabalhou, como foi medido, o que se espera dele, as duas avaliações |
| **quem entra** | o professor, com a senha dele | quem tem o link |
| **quando nasce** | quando o ciclo existe | quando a aluna é cadastrada |
| **o que muda com o tempo** | o ciclo avança, as aulas entram | a aula é lançada, a página já diz |

**E é isto que faz o «gerado por» desaparecer**, e não uma decisão de gosto: numa página que existe
sempre, o «gerado por» não tem onde caber — não há gesto de gerar. Quem assina passa a ser **quem
registou o facto**: o professor que lançou a aula, pela senha que digitou. A §6 trata disso.

### 4.1 As abas do professor

Cinco, na ordem do trabalho: o que se propôs, o que aconteceu, quem está na sala, com que
instrumento olhou, e o que pensou.

| aba | o que responde | perguntas do catálogo |
|:--|:--|:--|
| **Planejamento** | o que me propus — objetivo geral, objetivos específicos, marcos por aula, volume por bloco, a régua da turma | CT10 · TR01 · PV01 |
| **Execução** | o plano × o que aconteceu, aula a aula — seguiu, em parte, não; o que ajustei; o que surpreendeu; que objetivos ficaram sem observação | EN01 · EN02 · EN03 · EN04 · EN05 |
| **Alunas** | quem está na turma, o percurso de cada uma, e os dois agrupamentos: onde a dificuldade se repete, onde o êxito se repete | AL01 · AL02 · AL03 · AL04 · AL05 · AL08 · AL09 · PE01 · PE05 |
| **Instrumento** | o que o PO alcançou — que colunas foram observáveis, quais concentraram `nao_vi`, quais nunca se usaram | OB01 · OB02 · OB03 · OB04 · OB05 |
| **Caderno** | o que eu pensei — por aula: o que aconteceu, o que decidi, o que me surpreendeu, a pergunta que ficou | EN02 · EN03 (na voz dele) |

**Por que «Instrumento» é uma aba e não três secções dentro de «Execução».** É a única família cujo
resultado muda o **próximo** PO, e quem o escreve é o professor. Enterrada dentro da execução, ela lê-se
como diagnóstico da aula; em aba própria, lê-se como o que ela é — a régua a afinar.

**Por que «Caderno» fica.** Palavras dela: «suas próprias anotações […] seus pensamentos, em que caminho
ele tá seguindo, se ele vai mudar alguma coisa ou não». É o único sítio do sistema em que o professor
escreve **para si**, e o dado já existe: `relatorio.texto`, `surpresas`, `ajustes` por aula.

**Os nomes.** A casa usa substantivos nos menus (A escola · Alunas · Salas · Audição · Dicionário ·
Estilo · Turmas), e por isso a proposta é de substantivos: **Planejamento · Execução · Alunas ·
Instrumento · Caderno**. A alternativa é a primeira pessoa — «O que planejei», «O que aconteceu» —, que
é mais quente e não se confunde com um relatório. **Ela escolheu os substantivos** (§9), e é essa a
versão que este documento assume.

### 4.2 As abas do aluno

Cinco, e o critério é outro: cada aba responde a uma pergunta que **o aluno faz**, não a uma família
do catálogo.

| aba | o que responde | perguntas |
|:--|:--|:--|
| **O que trabalhei** | **a listagem empilhada** — uma entrada por aula, da mais recente para a mais antiga, sem repetir o que não mudou | AL01 · AL02 |
| **Como estou** | as marcas da última aula com registo, na régua da turma, contra a linha de base — e onde não houve observação, dito por palavras | AL05 · AL08 |
| **O que se espera de mim** | os objetivos específicos do ciclo e o que o professor declarou que observa (o PO), nas palavras dele | CT10 (contexto) |
| **A minha anamnese** | o que foi medido no meu corpo, quando, e quem mediu | AL05 (a origem) |
| **As avaliações** | a formativa e a somativa, com o que foi medido em cada uma | CT02 |

**O cabeçalho é de todas as abas**, e é onde vive o que se diz uma vez: aluna, turma, elenco, professor,
modalidade, ciclo, período, e a régua. Quem abre a página vê de quem é o serviço e qual é o contrato —
«é o serviço que ele tá recebendo» — antes de ler qualquer aula.

**A anamnese entra inteira, e ela decidiu assim** — «o aluno vai receber a sua anamnese inteira pra ele
saber o que foi medido e quando foi medido e quem mediu. Isso ele vai receber sim, é uma informação do
aluno, é dele». A aba mostra os blocos, os itens e as marcas da linha de base **dele**, com a data e o
autor do ato. É o único sítio do sistema em que o objeto observado vê a sua própria avaliação inicial
— e é a razão por que esta aba tem de ser a mais legível das cinco.

#### O empilhamento — e a regra de não repetir

Palavras dela, e são o desenho todo:

> «A gente vai empilhando os relatórios do aluno na listagem… a gente vai ter ali um espaço em alguma das
> abas… que ele recebe o relatório e tem que dizer de que aula é que foi o professor que deu aquela
> aula, de qual modalidade, enfim, né? É o serviço que ele tá recebendo… Uma vez que ele já sabe qual é a
> turma, qual é o elenco, qual é o objetivo, qual é o plano de ensino, não precisa ficar repetindo toda
> vez no relatório. A gente só vai atualizando as informações que o professor lança no formulário.»

**A regra é a de cima para baixo, e tem nome:** o que **não muda** diz-se **uma vez**; o que muda
aparece **só quando muda**. É a mesma regra que o projeto já aplica no documento da aula — a descrição
do exercício sobe para o cabeçalho do bloco em vez de se repetir em cada célula (§2, 02/11/2026).

O que **se diz uma vez**, no alto da página:

| o que | por que não se repete |
|:--|:--|
| aluna (apelido), turma, elenco | é o sujeito; não muda no ciclo |
| professor, modalidade | é quem dá e o quê — «é o serviço que ele tá recebendo» |
| ciclo, período, duração, dia da semana | é o contrato do serviço |
| objetivo geral, objetivos específicos | é o que se propôs |
| o plano de observação (o instrumento) | é o que se declarou que se observa |
| a régua da turma | é a unidade de todas as marcas |

E o que **entra por aula**, empilhado — **uma linha por aula, e só os campos que têm valor**:

| campo | quando aparece |
|:--|:--|
| data e número da aula | sempre |
| o que se trabalhou | sempre (é o marco da aula) |
| as marcas que recebi naquela aula | **só as que têm marca** — o que ficou vazio não vira linha |
| a observação escrita do professor | **só quando existe** |
| a marca da formativa / somativa | só nas duas aulas que são entrega |

**A consequência prática, e é o que a torna «inteligente»:** uma aula em que o professor registou três
critérios mostra três linhas, não trinta. Hoje o acompanhamento imprime **todas** as colunas do bloco —
seis ou sete —, e a maioria vem «—». Isso não é informação: é ruído com aparência de rigor, e é o
defeito nº 1 da §2.

**A listagem é a da casa.** Cartões empilhados (`.trio-lista` + `.trio-plano`), como a Audição, o
Dicionário, o plano de ensino e a anamnese. Ela foi explícita na última conversa: «A gente usa listagem
em audição, a gente usa listagem no dicionário… a gente já tem isso.» Nada de desenho novo.

**E a ordem**: a aula mais recente primeiro. É o que se quer ver ao abrir — «como estou agora» —, e o
histórico fica abaixo, alcançável a rolar. (A rota `/api/lancadas` e o índice já usam esta ordem.)

**O que NUNCA aparece aqui**, e é a linha que ela traçou — «um aluno não deve saber do resultado do
outro aluno»:

- a marca de outra aluna, em nenhuma forma;
- a distribuição da turma (`AL09`) — que é agregada e não nomeia ninguém, mas convida à comparação, e
  não é o que um aluno precisa de saber para trabalhar;
- o caderno do professor, que é reflexão dele e não se entrega;
- a anamnese de outra pessoa, o elenco, e a turma — a página não mostra **listas de pessoas**, mostra
  uma pessoa. É o que a torna segura de enviar por WhatsApp.

### 4.3 De onde vem o conteúdo das abas — e por que não se reescreve

As vistas que hoje compõem os cinco documentos (`tools/lib-vistas.js`: `relatorio`, `acompanhamento`,
`caderno`, `guia`, `musicalidade`) **não se deitam fora**. Elas já leem o dado certo e já separam o que
existe do que falta; o que muda é a **forma**: hoje emitem Markdown, e a página passa a ser a terceira
forma de mostrar o mesmo.

| forma | quem usa hoje |
|:--|:--|
| Markdown | o ficheiro que o professor descarrega |
| HTML do pacote | a página publicada da aula |
| **página com abas** | o professor e o aluno — **novo** |

Escrever cinco builders novos para as abas seria a segunda regra a divergir: no dia em que alguém
corrigir o cálculo da linha de base numa, a outra fica errada em silêncio. É a mesma família de erro
que a §2 já mediu quatro vezes.

**E o `tools/gerar-acompanhamento.sh` (a página cifrada por aluna) passa a ser redundante** — ele existe
para entregar UM documento a UMA família, que é exactamente o que a página do aluno faz, com melhor
porte. Se sai ou fica como arquivo, decide-se na etapa 9 e não agora.

### 4.4 Os dois botões trocam de lugar

Ela foi precisa, e a medição encontrou o sítio exato. Hoje o cartão de cada aula na listagem tem dois
botões lado a lado (`tools/montar-publicacao.js`, `itemDaAula`):

```js
acoes.push(['Lançar', '/<variante>/lancamento.html', 'secundario']);
acoes.push(['Captura para impressão', '/<variante>/captura-aula-NN.html', 'secundario']);
```

Medido ao vivo na leaf (`/breu/aulas/`): **8 cartões**, todos com «Lançar»; **6** com «Captura para
impressão» — as aulas 07 e 08 ainda não têm folha, e o botão já não nasce para elas. O código é
honesto: cada botão só aparece se o ficheiro existir.

**O que muda, e porquê:**

| botão | hoje | passa a ser |
|:--|:--|:--|
| **Captura para impressão** | no cartão da listagem | **dentro do formulário de lançamento** — é ali que o professor está quando decide que precisa do papel |
| **Relatório** | não existe | **no cartão, no lugar que a captura deixa vago** — e só depois de a aula ter dados |

A razão da troca é a do próprio projeto: o botão deve viver onde a decisão acontece. Quem quer o papel
está a caminho de lançar — e quem já lançou está a olhar o resultado. Hoje a listagem oferece o papel a
quem talvez não vá lançar nada, e não oferece nada a quem lançou.

**E aqui está o bloqueio, medido — o cartão não sabe se a aula foi lançada.**

O `ciclos.json` tem `lancada: true/false` por aula (medido neste ciclo: 01–06 `true`, 07–08 `false`),
mas o construtor da publicação **não o passa adiante**:

```js
// tools/montar-publicacao.js — resumoDaTurma
listaDeAulas: ciclo.aulas.map((a) => ({
  n, marco, data, inicio, fim,     // ← `lancada` não está aqui
}))
```

Ou seja: o cartão sabe o número, o marco e o horário — **e não sabe se há registo**.

**E a listagem é estática, medido.** Comparei a página servida ao vivo (`/breu/aulas/`) com o ficheiro
`publicacao/breu/aulas/index.html`, linha a linha. As diferenças são **três, e nenhuma é de conteúdo**:

- o prefixo da escola nos caminhos (`/breu/…`), que o servidor injeta;
- os atributos de aparência no `<html>` (`data-modo`, `data-paleta`, `data-escola-teste`), que o
  `comAparencia` põe;
- o `?v=ed292264` nos assets, para cache.

**Os cartões são byte a byte os do ficheiro gerado.** Ou seja: uma condição decidida na geração **só
chega ao ecrã no deploy seguinte** — e quem lança às 19h00 e olha a listagem às 19h01 não vê o botão, e
vai concluir que não funcionou.

**A solução não precisa de nada novo: a rota `/api/lancadas` já existe.**

Ela nasceu a 06/11/2026 pelo motivo simétrico — «o formulário não pode oferecer-se para uma aula já
dada», e o pacote não lhe pode responder nessa janela. A rota lê a **fonte**, não o pacote.

**Medida ao vivo**, agora, na leaf:

```
POST /breu/api/lancadas   {"escola":"breu","ciclo":"01"}
→ {"ok":true,"aulas":{"01":"2026-12-03T10:32","02":"2026-12-03T10:33",
                      "03":"2026-12-03T11:17","04":"2026-12-03T14:18",
                      "05":"2026-12-04T14:06","06":"2026-12-04T19:25"}}
```

Seis aulas, com o carimbo de cada uma — e as 07 e 08 ausentes, que é o estado verdadeiro. **A rota
já responde exatamente à pergunta do cartão**, e o carimbo é matéria da §6 (é ele que a ficha passa a
mostrar com o autor). Não é preciso inventar nada: é preciso ligá-la.

O desenho que fica:

| quando | o que se vê |
|:--|:--|
| o pacote é gerado | o cartão traz `lancada` (uma linha a mais no `listaDeAulas`), e o botão nasce escondido |
| a página abre | o JS pede `/api/lancadas` e corrige **na hora** — a aula lançada passa a ter o botão |
| a leitura falha | o botão fica como o pacote o desenhou, e a página **não conclui** «não há registo» de uma falha (a regra que a rota já documenta) |

**Custo: zero rota nova, zero tabela nova.** O `lancada` no `listaDeAulas` é a reserva honesta — o que
se sabe quando não há rede —, e `/api/lancadas` é a verdade quando há.

**E o mesmo padrão serve o botão da captura**, que passa a viver dentro do formulário: ali o estado é
ainda mais simples, porque o formulário já sabe qual é a aula e já pede o estado da geração.

### 4.5 A que pergunta responde cada aba — o alinhamento com o catálogo *(11/12/2026)*

**A pergunta → a tela está no [RELATORIO-DAS-PERGUNTAS.md](./RELATORIO-DAS-PERGUNTAS.md)**
(11/12/2026): as mesmas 76, uma a uma, com o lugar onde a resposta se lê hoje — 21 respondidas, 17
parciais, 38 fora, das quais 13 candidatas (o dado existe, falta a leitura) e 25 à espera de uma
decisão dela. Esta secção liga **aba → família** (o desenho); aquele liga **pergunta → tela** (o que
existe).

**As abas não se nomeiam por gosto** — cada uma responde a perguntas que já estão firmadas em
[PLANO-PERGUNTAS-DA-PROVENIENCIA.md](./PLANO-PERGUNTAS-DA-PROVENIENCIA.md) (76 perguntas, 8 famílias,
fechadas a 19/10/2026). Esta tabela é a ligação entre os dois documentos, e é ela que impede duas
coisas que já aconteceram: uma aba sem pergunta por trás, e um nome inventado («O que se quer
alcançar», que não existe em documento nenhum).

| aba | famílias / perguntas que ela responde |
|:--|:--|
| **Planejamento** (professor) | **CT10** (de quem é o ciclo), **TR01** (como a turma foi organizada), **OB05** (a régua foi usada?) |
| **Execução** (professor) | **EN01** (seguiu o plano), **EN02** (o que ajustou), **EN03** (o que surpreendeu), **EN05** (que objetivos têm e não têm observação) |
| **Alunas** (professor) | **AL01** (o que já foi trabalhado), **AL02** (em que aulas esteve), **AL03**/**AL04** (onde a marca se repete — parcial), **AL07** (que ajustes declarou), **AL09** (o percurso dela × a turma — parcial) |
| **Instrumento** (professor) | **OB01** (colunas observáveis, e as que concentraram `nao_vi`), **OB02** (distribuição por coluna), **OB03** (as que nunca foram usadas) — e a **conta que não fechava**: 39 das 113 marcas do ciclo da Breu não caem em coluna declarada (a folha declara por exercício e condição, o lançamento grava por item/objetivo); a aba passa a **declará-las** em vez de as omitir. **OB04** (PO × folha — fora) |
| **Caderno** (professor) | **EN02**/**EN03** na voz dele, **AL07** |
| **O que trabalhei** (aluno) | **AL01**, **AL02** |
| **Como estou** (aluno) | **AL05** (a linha de base declarada, e onde o registo a toca) |
| **O que se espera de mim** (aluno) | **CT10** (contexto) + o horizonte do PO |
| **A minha anamnese** (aluno) | **AL05** (a origem: o que se mediu, quando, quem) |
| **As avaliações** (aluno) | **CT02** (o que foi dado e lançado, no recorte das duas entregas) |

**A FORMA DAS DUAS PÁGINAS — a opção A, escolhida a 11/12/2026.** As duas páginas nasceram na
casca de **estado** (`paginaEstado`: um cartão branco de 34rem, corpo em serifa) e com **catorze
classes que não eram peça** (`.olho`, `.vazio`, `.nota`, `.tabela`, `.aula`, `.regua`…). Ela viu o
resultado e disse-o: «tá completamente fora do padrão antigo. Não tem as listagens, não tem os
nichos.» As propostas foram à bancada (`experimentos/propostas/`, propostas 8 e 9, três opções cada),
e a escolha foi a **A** nas duas:

| | o que a opção A é |
|:--|:--|
| **casca** | a de **documento** — `header.doc` + `main > .conteudo`, a folha em `/assets/style.css`, `noindex` (e a barra só na do professor: a da aluna é um link que a família recebe) |
| **abas** | a `.abas`/`.aba` da folha, com o `SCRIPT_DAS_ABAS` da casa (setas, Home/End) |
| **a aula** | uma **linha de listagem** — `li.trio-plano` com o número e a data em cima, e as **três caixinhas** da `.trio` por baixo (duração · alunos que participaram · marcas, esta com painel) |
| **as tabelas** | a `table` da folha dentro da `.rolagem-caixa` — a peça da casa para a tabela que não cabe |
| **os blocos** | a `.caixa` (o caderno, uma por aula) e o `.aviso` (as notas e os vazios) |

**E o furo que isso fechou, que é o mais grave do dia:** o `check-identidade` **não media estas duas
páginas**. A checagem «Forma» corre em quatro ficheiros e a «Peça» gerava o estado com `<p>x</p>` —
por isso as 23 verificações passavam 23/23 enquanto as catorze classes inventadas estavam à vista no
ecrã. As duas entraram na lista das superfícies medidas (`superficiesQueEmitem`), e a mutação de
prova (meter `<p class="olho">` na página do professor) reprova com o nome da classe e da página.

> **O vocabulário, e a decisão que ele já tinha.** `marco` e `objetivo específico` são **o mesmo
> objeto**: o `REGRAS.md` pré-requisito 2 diz «objetivo específico da aula — o marco parcial daquela
> aula», o plano guarda-o em `marcosPorAula`, e neste ciclo `objetivosEspecificos[i].objetivo` é
> **literalmente igual** a `marcosPorAula[i].marco`. Na tela usa-se **um** nome — «os marcos por
> aula» —, porque imprimir as duas listas é dizer a mesma coisa duas vezes com dois títulos.
> «Objetivo geral» é outra coisa (`objetivoGeral`, o do ciclo), e **«horizonte»** é outra ainda (o
> «objetivo geral de conjunto» do PO, ao longo de vários ciclos).

**E o que está fora, medido a 11/12/2026** — o retrato honesto, para não se prometer o que não há:

| família | cobertas | parciais | fora | o que as de fora pedem |
|:--|--:|--:|--:|:--|
| CT — continuidade | 5 | 1 | 4 | histórico de ciclos e versões do plano (CT04, CT05, CT06) |
| AL — percurso | 5 | 2 | 4 | série temporal e comparação com a turma (AL06, AL09), `nao_vi` por aluna (AL08), mudanças de turma (AL10) |
| EN — ensino | 4 | 0 | 5 | volume planejado × executado (EN04) e as **5 de vocabulário** (EN06–EN09) |
| OB — instrumento | 3 | 1 | 5 | PO × folha (OB04), viabilidade por condição (OB06), PO entre ciclos (OB07, OB08) |
| TR — turma e sala | 4 | 0 | 10 | **salas e horários**, que não estão no modelo (TR02, TR05, TR06, TR08–TR10, TR12–TR14) |
| PE — permanência | 1 | 0 | 3 | primeira aparição e saída (PE01, PE02, PE04) |
| PV — proveniência | 2 | 3 | 4 | versão no ar (PV02), plano reescrito depois da aula (PV05), a que versão a resposta aponta (PV06), ordem de criação (PV07) |
| GE — gestão | 4 | 0 | 6 | carga semanal (GE03), uso de IA (GE06), linha do tempo da escola (GE07, GE08, GE10) |
| **total** | **28** | **7** | **41** | |

**Duas conclusões que se tiram dos números, e não do gosto:**

1. **o núcleo pedagógico está coberto e a operação da escola não.** EN, AL, OB e CT são o relatório;
   TR, GE e PE são o painel da escola — e é lá que estão as **10 de TR** e as **6 de GE**.
2. **o §5 do catálogo está desactualizado no comércio, e não no conteúdo.** Ele distribui as 76 por
   plano (7 / 14 / 46), e a unidade comercial passou a ser a **aula processada** com franquias de
   100 / 300 / 800 por mês (17/11/2026, `REGISTRO-2026.md`). «Que plano entrega que pergunta» deixou
   de ser a pergunta: hoje a pergunta é **que perguntas são entregues como relatório** e **que
   perguntas são a operação** — e é essa a separação que esta secção começa a fazer.

### 5.1 O professor — a porta é a LISTA, e não há senha *(revisto a 11/12/2026)*

**A versão anterior desta secção desenhava uma porta com senha, e ela recusou-a.** As palavras são
dela, e são três frases que dizem tudo: «não tem isso. Tira isso de pedir senha»; «os relatórios vão
ser acessados a partir das aulas dadas»; «o aulas dadas vai ter o nome de relatórios do professor. E
aí a listagem que a gente tem no atual aulas dadas é que dá acesso ao relatório de cada uma das
aulas.»

O desenho passa a ser este, e é mais simples do que o anterior:

```
/breu/area-do-professor/relatorios/          ← A LISTA: as aulas que já aconteceram, com o filtro
        ↓ «Abrir o relatório» em cada linha
/breu/area-do-professor/relatorios/aula-06/  ← O RELATÓRIO DAQUELA AULA, cinco abas
        ↓ «Ver o ciclo inteiro»
/breu/area-do-professor/relatorios/ciclo/    ← o ciclo todo (o antigo conteúdo da página)
```

| o que **existe** | o que **não** existe (e porquê) |
|:--|:--|
| a lista como porta, com o filtro de turma | **uma senha nesta página** — «não tem isso» |
| o relatório de cada aula, nas cinco abas | um item de menu para a página do ciclo (a lista linka-a) |
| o caminho de volta à lista, em cada aula | envio por e-mail ou WhatsApp ao professor |
| `noindex` + `no-store` + o portão da rede da escola | um token para o professor |

**A CONSEQUÊNCIA DE SEGURANÇA, dita sem verniz.** Sem a senha, quem tiver o endereço lê o relatório
— apelidos, marcas por aluna, ajustes. O que continua a valer: **o pacote publicado não tem nome
completo, contacto, CPF nem dado de saúde** (a política de dados sensíveis não mudou), a página não
se indexa, e o portão da rede da escola corre antes dela. E sobretudo: **isto não abre uma classe de
dado nova**. A Fase 0 mediu, a 09/12/2026, que `/breu/api/bastidores/{alunas,turmas,professores,
curadorias}` já responde **200 sem credencial**, com o rol de apelidos e as salas. A senha desta
página nunca foi a fronteira do dado — era a fronteira de uma tela. Tirá-la deixa a tela a dizer a
verdade sobre o que o sistema já serve.

**E o «quem é» perde a assinatura, e isso fica declarado.** A versão com senha fazia do professor o
autor identificado («quem abriu a página e quem lançou a aula são a mesma pessoa»). Sem ela, a página
de leitura deixa de identificar quem a abriu. **O lançamento continua a pedir a senha do professor** —
é lá que a autoria é exercida, e é lá que ela tem de ficar.

### 5.2 O aluno — o único lado que recebe

O aluno não tem ambiente no sistema, e não deve ter («eles não têm acesso a nada disso»). O que ele tem
é **uma página, um link, e duas mensagens** — e-mail e WhatsApp.

| | aluno |
|:--|:--|
| **o que entra** | `/aluno/<token>` |
| **o token diz** | escola, ciclo, aluna — e **não tem prazo** |
| **o que prova a pessoa** | nada: o link é a credencial |
| **porquê** | a página mostra **uma aluna** — e uma criança não guarda uma senha |
| **como chega** | e-mail **e** WhatsApp, pelo que estiver cadastrado |
| **validade** | **permanente** — «o do aluno não [é temporário]… ele vai passar a ter acesso ali da primeira vez» |
| **o que a casa já faz hoje** | nada — não existe |

**A diferença com o consultor, nas palavras dela.** «A gente vai mandar o endereço, só que esse endereço
da escola que o consultor manda, ele é temporário, ele vai existir por um determinado tempo. O do aluno
não.» O link do consultor abre **uma** escola e morre; o do aluno abre **o seu percurso** e fica.

E é a decisão certa pelo motivo que ela deu sem o nomear: o consultor entrega um serviço **pontual**, e
um link que sobrevive ao serviço é um link esquecido a abrir portas. O aluno tem um percurso **contínuo**
— o relatório não é um documento que se emite, é um lugar que se atualiza. Um link que expira no fim do
ciclo obrigaria a reenviar tudo no ciclo seguinte, e a família perderia o histórico.

**A consequência, e é o que a §5.3 trata:** sem prazo, a **revogação** deixa de ser uma rede de
segurança e passa a ser **a única** porta de fecho. Tem de existir, tem de ser fácil, e tem de ser
encontrável — não escondida num canto.

**O token não carrega a identidade — carrega a chave para o registo.** É a regra que o consultor já
segue, e vale aqui pela mesma razão: um `?aluna=vava` no endereço seria forjável por quem soubesse
escrever `vava`. O registo do token guarda `escola`, `ciclo`, `alunaId` e `revogadoEm` — e **não guarda
`expiraEm`**, porque não há prazo. A página **lê o sujeito do registo**, nunca do endereço. É isso que
torna o isolamento uma propriedade do dado e não um filtro de tela.

**E `revogadoEm` ganha um peso que não tinha.** Com prazo, um link esquecido morria sozinho; sem prazo,
só a revogação o fecha. Três momentos em que ela tem de acontecer, e todos já têm um facto no sistema
que a dispara:

| quando | o facto que já existe |
|:--|:--|
| a aluna sai da escola | `desligadaEm` no registo dela (18/11/2026) |
| a família pede | o cadastro da aluna, na mão da escola |
| o contacto mudou de dono | idem — é o mesmo gesto |

**O mecanismo já existe, e é do núcleo:** `motor/nucleo/segredo.js` tem âmbitos (`convite`, `acesso`,
`visita`) — um token de um nunca confere noutro —, 32 hex do CSPRNG, guardados **só como hash**. O que
falta é um âmbito `aluno` e o registo dele. Não se inventa criptografia.

**A prova que isto tem de ter**, e é a que decide se a página pode existir: o token da aluna A, aberto,
**não pode conter o apelido nem a marca da aluna B**; e um `?aluna=` acrescentado ao endereço tem de ser
ignorado. Sem estas duas asserções, o requisito dela não está cumprido — está prometido.

### 5.3 O risco que as duas decisões criam juntas — e o que o reduz

**Decidido: a anamnese inteira entra, e as restrições físicas também** — «É do próprio aluno, né?…
entram sim».

Isto tem de ficar escrito, porque é o ponto em que o plano aumenta a superfície de dados sensíveis.

**O que passa a estar atrás de um link:**

- a anamnese, que é uma avaliação do corpo — tem «Dor/desconforto» como estado da mobilidade;
- as **restrições físicas**, que são, nas palavras do próprio `po.json`, «o ÚNICO sítio do sistema onde
  uma lesão ou uma limitação médica se DECLARA».

Ou seja: **dado de saúde de uma criança**. E agora duas coisas pioram a exposição, e as duas são
decisões legítimas:

1. **o link vai por WhatsApp** — reencaminhável por natureza (uma avó, um grupo de família, um
   telemóvel que troca de mãos);
2. **o link não expira** — uma vez fora, fica a valer.

**O que reduz o risco, agora que o prazo já não está na lista.** Três medidas, e a primeira deixou de ser
a terceira:

| medida | o que resolve | estado |
|:--|:--|:--|
| **revogação fácil e encontrável** — por aluna, num clique, na ficha dela | o caso concreto: a família pede para sair, o número trocou de dono, ela saiu da escola | **a única porta de fecho** — etapa 9 |
| **`noindex` + não adivinhável** — 32 hex do CSPRNG, e a página proíbe indexação | os motores de busca não a listam; ninguém a alcança por tentativa | a fazer |
| **o que a página mostra é o que foi escrito** — nenhum campo novo, nenhuma dedução | o dado sensível que viaja é o que já existia no registo, e não um resumo inventado | por desenho |

**E uma quarta, que é decisão de desenho e não de permissão:** como as **restrições físicas** entram,
convém que entrem **com o enquadramento em que foram escritas** — «declaradas por quem fez a anamnese,
em tal data». Uma nota clínica solta, sem autor nem data, lê-se como veredicto; com autor e data, lê-se
como o que é: o que alguém registou naquele dia. O sistema tem os dois dados — o `autor` do ato (§6) e o
carimbo da anamnese.

**O que fica declarado como limite, e não se resolve aqui:** o link permanente num telemóvel
compartilhado é um risco que nenhuma engenharia elimina — só a revogação e o bom senso de quem o guarda.
Fica dito no REGISTRO quando a etapa 9 fechar, para não parecer que o assunto não foi visto.

---

## 6. O «Gerado por» sai, e quem assina é a senha

Ela foi precisa: «o gerado por vai ser o professor que colocou a senha na senha do professor aqui no
lançamento da aula. Isso vai acontecer somente a primeira vez. Se ele voltar para editar, não. Mas se
ele editou, as mudanças que ele editou vão reverberar também nesses relatórios.»

**A regra é a da proveniência de sempre:** o ato é de quem o praticou, e o ajuste é um elo novo — não
reescreve a autoria. É o que o sistema já faz com `mdAjuste` (`aj.por`, `aj.em`, `aj.motivo`).

### 6.1 E aqui está o bloqueio, medido

O lançamento **não sabe quem é o professor.** A rota que grava (`POST /api/receber`) valida com
`senhaDoProfessor(env)`, que responde **um booleano** depois de percorrer os professores da escola:

```js
// motor/servidor/bastidores.js — senhaDoProfessorDaEscolaOk
for (const p of lista) {
  ...
  if (confere) return true;      // ← sabe QUAL foi, e deita fora
}
```

A informação **existe no instante da conferência e é descartada**. E a rota do lançamento nem manda o
professor: o corpo é `{ ciclo, senha, arquivos }`.

Medido também: `ultimo_lancamento` é **só um carimbo** (`"2026-12-03T10:32"`), sem autor. Ou seja:
hoje, `PV09` («Quem deu esta aula, e quem a lançou?») **não tem resposta**, e a ficha do ciclo mostra a
data sem dizer de quem é o registo.

**O que muda:** a conferência ganha uma irmã que devolve **quem** conferiu (`professorDaSenha`), com a
mesma ordem de hoje — dono, depois a lista, depois o `env` —, para não mexer no que já funciona. O
lançamento passa a gravar `por` na **primeira** vez, e a guardá-lo nas seguintes; o ajuste continua a
registar o seu próprio autor no elo.

**A salvaguarda que isto obriga:** a autoria é do **ato**, não da sessão. Um professor que lance no
computador de outro continua a ser ele — a senha é dele. É a mesma razão por que a senha não se guarda
no navegador.

---

## 7. O contacto do aluno, e o WhatsApp

### 7.1 O que o cadastro tem hoje

Medido, no registo da aluna (`normalizarRegistoDeAluna`):

```
{ id, apelido, cpf, pessoaId, ligadaA, criadaEm, desligadaEm, motivoDaSaida }
```

**Não há e-mail. Não há telefone.** O professor já tem os dois (`ficha` no KV), e é por isso que a
anamnese consegue sair por e-mail e o aluno não consegue receber nada.

**A regra que não se fura, e está no código:** o índice do acervo **proíbe** as chaves `senha`, `sal`,
`email`, `telefone`, `observacoes`, `saude`, `apelido` e `aluna` (`tools/check-indices.js`, a lista
`proibidas`). O contacto vive **no registo do KV**, como o do professor, e a página lê-o de lá. Um
endereço dentro de um índice versionado seria um endereço no repositório público.

**Os campos a acrescentar, e ela decidiu que são só dois:**

| campo | de quem é | porquê |
|:--|:--|:--|
| `email` | o que estiver cadastrado — do aluno ou do responsável | «o que tiver cadastrado ali a gente vai mandar» |
| `telefone` | idem | é o número que recebe o WhatsApp |

**E não se pergunta se é do aluno ou do responsável** — foi explícito: «não interessa… é o que tiver
ali no cadastro». A razão dela é boa: para uma criança pequena quem cadastra é o adulto; para um
adolescente ou um adulto é a própria pessoa. **Quem sabe disso é quem preenche o formulário, não o
sistema.** Um campo `quemRecebe` seria uma pergunta cuja resposta não muda nada — e o projeto não faz
perguntas que não mudam nada.

O que se faz, e é o que importa: a mensagem leva **o apelido da aluna** (o campo nome), e vai para o
contacto que existe. Se um dia for preciso distinguir, o dado está lá — o que não está é a pergunta.

A validação do CPF já existe — e é **de forma, não de dígito verificador**, por uma escolha declarada
(`cadastro-da-escola.js`: «o protótipo não valida o dígito verificador», porque validá-lo impediria o
teste com dados sintéticos). O telefone também já tem normalizador (`normalizarTelefone`, no mesmo
ficheiro). Não se inventa validação nova — e o que existe fica como está, com a razão que já tem.

**E o CSV de importação** ganha as duas colunas, com a mesma regra dos outros campos: se o cabeçalho não
as trouxer, a importação continua a funcionar e diz que a aluna ficou sem contacto — uma lacuna
declarada, não um erro.

### 7.2 O WhatsApp: API contratada — e o que isso obriga

**Decidido:** contrata-se a API. «A gente não vai abrir um espaço de WhatsApp no navegador ou no
celular e aí vai enviar a mensagem. A gente vai enviar via API. A gente não tá se comunicando com o
aluno, é só mais um canal pra ele receber, assim como um e-mail.»

E a frase resolve a decisão que já estava escrita. O `raiz/assets/nav.js` não dizia «não se usa
WhatsApp» — dizia que **um botão que abre um `wa.me` sem a mensagem composta promete o que não
cumpre**. Com envio por API, a mensagem sai inteira e o sistema sabe o desfecho. A decisão antiga não
foi contrariada; foi cumprida por outro caminho.

**O que a API do WhatsApp exige, e não é só uma chave.** Isto é pré-requisito, não detalhe de
implementação, e é o que faz a etapa ser mais longa do que parece:

| requisito | o que é | quem faz |
|:--|:--|:--|
| **conta comercial Meta** (WABA) | uma empresa verificada no Meta Business | a proprietária |
| **verificação do negócio** | documentos da empresa; sem ela o limite é baixo e o número não sobe | a proprietária |
| **número dedicado** | um número que **não** esteja a usar WhatsApp comum — o número do sistema, não o pessoal | a proprietária |
| **modelos (templates) aprovados** | fora da janela de 24 h após a última mensagem do destinatário, **só passa texto pré-aprovado** | o projeto escreve, a Meta aprova |
| **custo por conversa** | por categoria (utilidade, marketing, serviço); a tabela muda por país | a proprietária acompanha |

**A consequência para o desenho, e é a que ninguém espera:** a mensagem que chega ao aluno **não pode
ser escrita livremente**. Tem de ser um **modelo** aprovado, com variáveis. Isso é bom para o projeto
— o texto do modelo é redigido uma vez, com cuidado, e não muda ao sábado — e é mau para a expectativa
de «escrevo o que quiser». O modelo leva o apelido e o link; é só isso.

**E há uma decisão de dados que vem com a API.** O número de telemóvel de uma criança passa a circular
por um fornecedor que não é o Resend. Duas coisas mínimas, e nenhuma é opcional:

- **o número não vai para o índice** — a regra já existe (`check-indices.js` proíbe `telefone`), e o
  envio lê do KV como o e-mail já lê;
- **o desfecho fica registado** — o `correio.js` já guarda a caixa de saída (`guardarNaCaixaDeSaida`),
  e o WhatsApp segue o mesmo caminho: o que saiu, quando, e o que a Meta respondeu. Sem isso, «enviei»
  é uma afirmação sem prova — e é exactamente a família de erro que o projeto persegue.

**O que NÃO se faz:** abrir um `wa.me` no navegador de quem está a cadastrar. Isso era a opção (a), e
está descartada por decisão dela.

**E os três fluxos que ela nomeou continuam a ser um só código:** o link do aluno, o pedido de anamnese
ao professor e o link da consultoria para a escola. Uma função de envio, três chamadas — três cópias
divergiriam à primeira.

---

## 8. As etapas

Tudo na **Leaf** até à etapa 14. As duas últimas são a beta e a produção, e nada mais. E antes de todas,
a **Fase 0** — porque a §10.2 encontrou uma porta aberta.

### 8.0 O protocolo: ela testa cada fase, na Leaf

Palavras dela, e é o que este capítulo cumpre: «em cada etapa, a cada fase que a gente fizer, eu preciso
testar, exceto as que têm correlação… eu quero poder testar cada uma na Leaf. Quando a gente concluir a
Leaf toda, aí eu testo tudo na beta. Aí quando concluir todos os testes na beta, a gente segue adiante
pra deixar isso lá em produção.»

**A regra:** cada fase termina com uma **prova de mão dela**, na Leaf, antes de a seguinte começar. Uma
fase que não se pode testar sozinha **diz por que**, e as duas andam juntas.

**O que ela faz em cada uma, e o que deve ver:**

| fase | o que ela faz, na Leaf | o que deve ver | depende de |
|:--|:--|:--|:--|
| **0a** | abre o endereço de uma escola a partir de uma rede **que não está** na lista | **404** — e não uma frase a dizer que ali há uma porta | — |
| **0a** | pede-lhe o IP, e depois abre | a escola abre normalmente | — |
| **0b** | abre a lista de alunas sem ter entrado no Estúdio | **404** | — |
| **0b** | entra no Estúdio, e vai a Alunas | a lista aparece | — |
| **0c** | abre o link de uma aluna em 1, 2, 3, 4 dispositivos; no 5.º | no 5.º, a frase que diz **a quem pedir** | **0d** |
| **0d** | ela mesma: abre o endereço da sonda **por dentro do WhatsApp**, três vezes (ver §8.0.1) | a página diz qual é a passagem; o que ficou guardado é a resposta | o instrumento está no ar |
| **0e** | cadastra uma escola com um CNPJ real | nome e telefone já preenchidos, e o **CNAE** à vista | — |
| **0e** | cadastra com a internet do serviço desligada | o cadastro **grava na mesma**, e diz «não conferi» | — |
| **1** | abre um documento de aula | os níveis da régua são `Bom · Precisa melhorar · Recomeçar` | — |
| **2** | abre a lista de aulas | a 04 e a 08 dizem «formativa» e «somativa» | — |
| **3** | abre o relatório de uma aula com marcas | as marcas aparecem — **nenhum «—» onde ela lançou** | — |
| **4** | abre o mesmo relatório | as marcas de musicalidade estão lá | — |
| **5** | abre o acompanhamento de uma aluna | a linha de base **preenchida**, e a musicalidade do PO | — |
| **6** | lança uma aula, e olha a ficha do ciclo | «registado por *nome*, em *data*» | — |
| **7** | cadastra uma aluna com e-mail e telefone | gravou, e o índice não tem nenhum dos dois | — |
| **8** | abre a lista de aulas | «Relatório» nas aulas lançadas; a captura **dentro** do formulário | **0b** (para o estado) |
| **9+10** | abre o link de uma aluna, e navega as cinco abas | a página dela, e **nada de outra aluna** | 9 e 10 juntas |
| **11** | abre a página do professor | o ciclo inteiro, com o caderno | — |
| **12** | cadastra, e recebe o e-mail | o link chega, e o registo diz que saiu | — |
| **13** | idem, por WhatsApp | o link chega pelo WhatsApp | **conta Meta** |
| **14** | — | é prova de máquina, não de mão | — |

### 8.0.1 A sonda do navegador — o instrumento, e como se usa

**MEDIDO a 09/12/2026 — o navegador do WhatsApp GUARDA o cookie.** Vinte e duas aberturas num
Android (`Chrome/158 Mobile`, o navegador de dentro do WhatsApp), entre as 20:32 e as 20:38: **seis
cadeias** independentes de «escrito numa abertura, lido numa posterior», a mais longa **81 s**; o
`localStorage` o mesmo; o `sessionStorage` **nunca** (0 de 22), porque morre a cada abertura. E o
cookie **chega ao servidor** — `cookiesDoPedido` traz `lastro_sonda` nas vinte e duas. **O desenho do §10.7 mantém-se:** o dispositivo é reconhecível, o código
pede-se uma vez, e as quatro vagas têm onde ser escritas.

> **A consequência que a medição obriga, e não é a óbvia: o cookie é COMODIDADE, não mecanismo.**
> O que se mediu é um Android; o iOS é outro motor, e a resposta de um não vale para o outro. Se a
> página depender do cookie para **deixar entrar**, o dia em que ele faltar é o dia em que a página
> não abre. Se depender dele para **não pedir o código outra vez**, o dia em que ele faltar é o dia
> em que se pede o código — chatice, não avaria. **O código é o portão; o cookie é a porta
> giratória.** E o `sessionStorage` sai do desenho: morre a cada abertura.

**O que continua por medir:** **iOS**, se ela tiver um iPhone (o resultado vale para aquele
aparelho, e não se generaliza). E o fecho a sério: o intervalo de 42 s é compatível com o WhatsApp
ter sido fechado, mas o registo **não contém esse facto** — a decisão de desenho acima não depende
dele, e é por isso que é a decisão certa.

**O instrumento está no ar** desde 09/12/2026, na leaf:

```
https://lastro-teste.lastro-leaf.workers.dev/breu/sonda-do-navegador/
```

Ele vive em `motor/servidor/sonda-do-navegador.js`, só responde quando o `AMBIENTE` é `leaf` (e o
promotor reescreve o `AMBIENTE` em cada casa, portanto **não viaja**), e **há-de ser apagado** quando
esta medição fechar. A prova é `experimentos/provar-a-sonda-do-navegador.js`, 41 asserções — e ela
morde: com o defeito de ler os armazéns depois de escrever, oito falham.

**São três aberturas, e a terceira é a única que responde:**

| # | o que ela faz | o que a página deve dizer |
|:--|:--|:--|
| 1 | copia o endereço, manda-o **para si mesma** no WhatsApp, e **toca no link dentro do chat** | «Passagem 1 registada» — e os três armazéns vazios |
| 2 | toca no **mesmo link outra vez**, sem fechar o WhatsApp | «Passagem 2 registada» — os três com o identificador da 1 |
| 3 | **fecha o WhatsApp de vez** (desliza para fora da lista de apps), abre-o e toca no link | «Passagem 3 registada» — e é a linha desta passagem que responde |

**Porque é que a passagem 2 existe.** Sem ela, um `sessionStorage` que funciona passaria por «nada
persiste» — e a conclusão seria a oposta da verdade. A 2 separa «sobreviveu a uma navegação» de
«sobreviveu ao app ser morto», e é a 3 que vale.

**O que a resposta decide, e são dois desenhos:**

| o que a abertura mostra | o que passa a valer |
|:--|:--|
| **GUARDOU** | o dispositivo é reconhecido, o código pede-se uma vez, e as quatro vagas têm onde ser escritas — **é o que se mediu a 09/12/2026 no Android** |
| **NÃO GUARDOU** | o código pede-se **sempre** — e como isso é uma chatice e não uma avaria, o cookie nunca pode ser o que decide se a página abre (§ acima) |

**Duas limitações que ficam escritas, porque a conclusão não pode ser maior do que a medição:**

1. **Um telemóvel é metade da resposta.** O WhatsApp não usa o mesmo motor no iOS e no Android, e a
   resposta de um não vale para o outro. Se ela tiver os dois, faz nos dois; se tiver um, o resultado
   vale **para aquele** e o plano não pode generalizar sem o dizer.
2. **A abertura tem de ser de dentro do chat.** Se ela colar o endereço no Safari ou no Chrome, está a
   medir o navegador do sistema — e o do sistema nunca foi a pergunta.

**Os registos leem-se do KV**, na chave `sonda-do-navegador/registos` (tecto de 80 linhas). Cada linha
tem a passagem, o `userAgent`, o que foi encontrado em cada armazém, os **nomes** dos cookies que o
pedido levou, e a rede por país/`colo`/ASN — **nunca o valor de um cookie nem o endereço IP**.

**As três que não se testam sozinhas, e por isso vão juntas:**

- **9 e 10** — o âmbito do token (**9**) não tem ecrã; só se vê quando a página do aluno (**10**) existe.
- **0c depende do 0d** — se o navegador do WhatsApp não guardar cookie, o limite de 4 dispositivos muda de
  forma, e testar antes disso é testar uma coisa que vai ser reescrita.
- **8 depende do 0b** — o botão «Relatório» depende de a página saber o que está lançado, e essa leitura
  passa a exigir o token na 0b.

**E o que ela testa, no fim, na beta:** a **sequência inteira**, como uma escola nova faria — criar escola,
cadastrar aluna, lançar uma aula, abrir os dois lados. É o único teste que apanha o que as fases
individuais não apanham: a ordem em que as coisas se encadeiam.

**Como a prova de mão é registada.** Cada fase fecha com uma linha no `REGISTRO-2026.md` dizendo **o que
ela viu** — não «ficou ok». «Vi os três níveis da turma no documento da aula» é uma prova; «aprovado» não
é. E quando algo não se vê, isso também se escreve: é a diferença entre «não testado» e «testado e falhou»,
e a terceira possibilidade — «testado e ninguém escreveu» — é a que este protocolo existe para eliminar.

### Fase 0 — o portão e as leituras (§10) — **antes de tudo**

Porque a medição da §10.2 encontrou as leituras abertas, e um portão à frente de uma casa arejada só faz
sentido quando se sabe o que está lá dentro.

| # | o que se faz | termina quando |
|:--|:--|:--|
| **0a** ✅ | **O portão por escola** — `CF-Connecting-IP` × lista no registo; `404` fora dela; a escola **nasce com o IP da criação** — **feito a 11/12/2026** | uma escola fora da rede recebe **404** em tudo; dentro, trabalha · **45 asserções no `provar-o-portao-da-rede`** |
| **0b** | **As leituras passam a exigir o token que já existe** (§10.3) — o Estúdio manda-o também nos `GET`, e a porta passa a recebê-lo do `validar-senha` | `GET /api/bastidores/alunas` sem token responde **404**, e o Estúdio e a porta continuam a funcionar |
| **0c** | **O código de seis dígitos e os quatro dispositivos** (§10.4) — na primeira abertura por dispositivo; vagas visíveis, e a **direção** liberta | o 5.º dispositivo é recusado com a frase que diz a quem pedir |
| **0d** | **A medição do §10.7** — o navegador do WhatsApp guarda cookie? | a resposta está escrita; se não guardar, o cookie deixa de servir para as vagas. **O instrumento está no ar** (§8.0.1); falta ela abrir o link |

**A ordem é esta e não outra.** O portão (**0a**) fecha tudo de uma vez e não toca no motor — maior
ganho, menor custo. As leituras (**0b**) vêm depois, e são pequenas: **a sessão já existe**, falta o
token viajar nos `GET` e a porta recebê-lo. O **0d** corre antes do **0c** porque a resposta muda o
desenho: se o navegador do WhatsApp não guardar cookie, as vagas não podem ser lembradas e o **código
passa a ser pedido em cada abertura** — o que é outra coisa, e pior.

**A Fase 0 é a mais urgente do plano** — mais do que a página do aluno, porque as duas páginas novas vão
pousar sobre estas rotas.

> **O cuidado que a 0a obriga, e é o modo de falha clássico desta funcionalidade:** se a lista for aplicada
> **antes** de a escola nascer com o IP da criação, ela fecha-se a si própria e não há como a reabrir
> senão pelo painel da raiz. Por isso a 0a faz **duas coisas no mesmo passo**, e nesta ordem:
> **(1)** o campo da lista no registo da escola, e o painel da raiz para o escrever; **(2)** a captura do
> IP no ato da criação; **(3)** só então a verificação a fechar. Ao contrário, a primeira escola que se
> criar já não entra — nem para se corrigir.
>
> **Feito a 11/12/2026, e a ordem foi cumprida ao contrário do que aqui estava escrito — o que é uma
> correcção, não um desvio.** O painel (`/enderecos`, em `raiz.js`) e a captura
> (`autorizarCasa` dentro de `responderCriacao`) entraram no mesmo commit **antes** de a verificação
> existir, e a verificação entrou depois. A ordem do TEXTO servia para não deixar a lista a fechar
> antes de haver captura; a ordem do TRABALHO é a que garante o mesmo: quando o portão passou a
> fechar, já havia três coisas no sítio — a lista vazia a deixar passar, a captura a escrever a casa,
> e o painel a abrir a porta a quem ficou de fora. **As três decisões que tornam isto seguro estão
> escritas no `motor/nucleo/portao-de-rede.js`**: lista vazia passa, leitura falhada passa (e diz que
> passou por isso), e sem endereço no pedido não passa. A prova mede as três, e a prova morde: virar
> qualquer uma delas deixa asserções vermelhas.

**E acrescenta-se uma quinta, pequena e independente:**

| # | o que se faz | termina quando |
|:--|:--|:--|
| **0e** | **A conferência do CNPJ no cadastro da escola** (§10.11.1) — BrasilAPI, best-effort, **com o nome e o telefone preenchidos como sugestão**, guardada com a data e o CNAE | uma escola cadastrada mostra «CNAE 8592-9/03 · ATIVA · conferido em …»; o nome e o telefone vêm preenchidos e **editáveis**; e o cadastro **funciona** quando a API não responde |

A 0e não depende de nenhuma das outras — e é a que dá à **direção do negócio** o que ela precisa para
saber com quem está a falar antes de a escola existir.

### Fase A — o leitor (consertar antes de construir)

| # | o que se faz | termina quando |
|:--|:--|:--|
| **1** ✅ | **A régua da turma chega ao documento** — ler a declarada, e a lacuna quando não há | um documento imprime `Bom · Precisa melhorar · Recomeçar`, e não os níveis do código · **feito a 11/12/2026**: as três vistas recebem o plano e abrem com «A régua com que se mede»; sem régua declarada sai a lacuna, e a lista de recurso do formulário **não** entra no papel (seria uma afirmação sobre a turma). `provar-a-regua-da-turma-no-documento`, **19 asserções** |
| **2** ✅ | **As duas entregas passam a ser declaradas** — formativa e somativa calculadas uma vez, no índice | `ciclos.json` diz «aula 04 — formativa; aula 08 — somativa» · **feito a 11/12/2026**: o campo `entregas` existe só na aula que tem entrega; a regra **não é reescrita**, é lida de `AULA_FORMATIVA` do calendário (quem a calcula); sem ela o gerador pára. `provar-as-duas-entregas`, **15 asserções** |
| **3** ✅ | **As marcas deixam de se perder** (§2.1) — o leitor casa as duas convenções e **diz quantas não casaram** | zero células «—» onde há marca; e um aviso quando não casar · **feito a 11/12/2026, em duas metades**: (a) a chave exata vence, o exercício herda quando não há exata, a herança vai marcada com `†` e contada, e o que não casa com coluna nenhuma é dito; (b) as condições de contorno passam a ser **de cada aluna** quando o registo as tem, e de turma quando é anterior a 03/12. Medido nas cinco aulas do ciclo: **35 células «—» de 147 → 1 de 149**, e a que sobra é um bloco sem marca nenhuma. `provar-as-marcas-que-se-perdiam`, **33 asserções** |
| **4** ✅ | **A musicalidade entra** (§2.2) — quando a captura não declara o bloco, ele é **composto do dado**, com o rótulo legível, e **dito** no papel | as marcas musicais aparecem nos três documentos · **feito a 11/12/2026**: a marca da aula 01 imprime-se no relatório, no acompanhamento e no caderno; a aula 05, que declara o bloco, fica intocada. A chave que passou a ter casa deixou de ser dada por «não casa com nenhuma coluna» — o aviso contradizia-se dentro do mesmo documento. `provar-a-musicalidade-que-se-registava`, **38 asserções** |
| **5** ✅ | **O PO é lido inteiro** (§2.3–2.5) — dimensões, itens, linha de base, rótulos | a musicalidade do PO aparece; o acompanhamento deixa de dizer «[Preencher: linha de base]» · **feito a 11/12/2026**: o §2.5 (o nome do campo legível), o §2.3 (a dimensão musical, lida de `itensPorDimensao` → `linhaDeBase` → `dimensoesObservadas`, e o sítio é DITO) e o §2.4 (o acompanhamento recebe o PO e imprime os quatro grupos). `provar-o-rotulo-do-campo` 13 + `provar-o-po-que-se-le-inteiro` **25 asserções** |

### Fase B — a identidade, a autoria, e os botões

| # | o que se faz | termina quando |
|:--|:--|:--|
| **6** | **`professorDaSenha`**, e o `por` gravado no primeiro lançamento (§6) | a ficha diz «registado por X em …», e o ajuste diz «ajustado por Y em …» |
| **7** | **O cadastro da aluna ganha contacto** (§7.1) — e-mail e telefone, no formulário e no CSV, com o índice intocado | uma aluna tem os dois, e o índice continua a não os ter |
| **8** | **Os dois botões trocam de lugar** (§4.4) — a captura para dentro do formulário, o relatório no cartão, com `/api/lancadas` a corrigir o estado | a listagem mostra o botão só nas aulas com registo, **sem esperar pelo deploy** |

### Fase C — as duas páginas

| # | o que se faz | termina quando |
|:--|:--|:--|
| **9** | **O âmbito `aluno` e o registo do token** — sem prazo, com **revogação por aluna** e `noindex` | um token resolve `(escola, ciclo, alunaId)` e nada mais; a revogação fecha-o no acto |
| **10** ◐ | **A página do aluno**, cinco abas (§4.2), com **a listagem empilhada**, a anamnese e a folha da casa | uma família lê sem tradutor, a aula sem marca não gera linha, e a prova mostra que a aluna B não aparece · **feito a 11/12/2026, e fechado o furo de 11/12**: as cinco abas, a régua, a anamnese, a listagem que não repete, a outra aluna ausente, e **«Como estou» contra a linha de base** (AL05) — `provar-a-pagina-da-aluna` **55** + `provar-as-abas-da-pagina-da-aluna` 11 num navegador. **E a FORMA fechada a 11/12** (a opção A): a casca de documento, as abas da folha, e nenhuma classe inventada — a página passou a ser **medida** pelo `check-identidade`, que antes a aprovava por omissão. **Falta**: a página é de UM ciclo; uma aluna com duas modalidades vê o primeiro, e como empilhar dois ciclos é decisão dela |
| **11** ◐ | **Os relatórios do professor**, cinco abas (§4.1), em **endereço próprio** — a porta é a LISTA, sem senha (§5.1, revisto a 11/12) | o professor abre a lista, cada aula abre o relatório dela, e o ciclo inteiro tem página · **feito a 11/12/2026, com os furos fechados a 11/12**: a casca sem dado, as cinco abas, e as quatro correcções — **EN05** (objetivos com/sem observação, três estados), **OB01/OB02** (`nao_vi` contado por coluna), **o percurso de cada uma** (AL01/AL09, parcial) e o **rótulo da folha** no lugar da chave interna — `provar-a-pagina-do-professor` **64** + `provar-a-area-do-professor-no-navegador` **19**. **E a FORMA fechada a 11/12** (a opção A, §4.5): a casca de documento com a barra, a linha da aula na forma da listagem, a caixinha das marcas a abrir o painel (medido num navegador), e a página **medida** pelo `check-identidade`. **E a PORTA refeita no mesmo dia**: a senha saiu («não tem isso»), a lista das aulas dadas passou a chamar-se «Relatórios do professor» e é ela que abre o relatório de cada aula (`…/relatorios/aula-NN`), com o ciclo inteiro em `…/relatorios/ciclo`. A página passou a ser **servida** e não injetada — e era a injeção que a deixava sem folha. **Falta**: a página abre UM ciclo; e as perguntas da tabela do §4.5 que estão fora |

### Fase D — os envios, e a prova

| # | o que se faz | termina quando |
|:--|:--|:--|
| **12** | **O e-mail do aluno** — pelo Resend que já existe, com a caixa de saída a registar o desfecho | o link sai, e o que saiu fica registado |
| **13** | **O WhatsApp** — conta Meta, número dedicado, **modelo aprovado**, e o desfecho registado (§7.2) | o link sai por WhatsApp, e a resposta da Meta fica guardada |
| **14** | **As provas** — uma por etapa, a morder contra o código de ontem, e o registo no `REGISTRO-2026.md` | as provas reprovam quando o defeito volta |

### Fase E — os ambientes

| # | o que se faz | termina quando |
|:--|:--|:--|
| **15** | **Beta** — promoção e teste com as escolas de ensaio | verde na beta, medido ao vivo |
| **16** | **Produção** — promoção com tag e verificação ao vivo | verde na produção |

> **11/12/2026 — o botão da aula já diz qual é a aula.** «Lançar os dados desta aula» passou a
> levar `lancamento.html?ciclo=NN&aula=MM`, e o formulário já sabia ler os dois desde 06/11. As seis
> aulas já lançadas deste ciclo **não** foram reescritas: a fonte de uma aula dada é facto
> (21/11/2026), e o link novo vale para as aulas que ainda não foram dadas.

**A Fase A vem primeiro e não é adiável.** Construir as duas páginas sobre um leitor que perde as marcas
seria construir sobre areia: a página do aluno mostraria «—» no lugar do resultado, e a página do
professor mostraria uma turma sem observações. A etapa 3 é a mais importante e a que ninguém vê.

**A etapa 13 depende de terceiros, e o plano tem de o dizer.** A conta Meta, a verificação do negócio
e o número dedicado não se resolvem num commit — se não estiverem prontos quando a etapa 13 começar, o
envio por e-mail (etapa 12) já funciona e o WhatsApp fica declarado como pendente, com o motivo. É
melhor um plano que sabe onde pára do que um que promete o que não controla.

---

## 9. As nove perguntas — o que ficou decidido, e o que fica aberto

As nove estão fechadas. Fica registado o que cada uma virou, porque uma decisão sem registro volta a
ser perguntada.

| # | pergunta | decisão |
|:--|:--|:--|
| 1 | nomes das abas | **substantivos** — Planejamento · Execução · Alunas · Instrumento · Caderno |
| 2 | «Instrumento» é aba própria | **sim** |
| 3 | como o professor entra | **só no ambiente dele, sem token e sem envio** — §5.1 |
| 4 | a anamnese na página do aluno | **sim, inteira** — §5.3 |
| 5 | WhatsApp | **API contratada** — §7.2 |
| 6 | contacto do aluno ou do responsável | **o que estiver cadastrado** — §7.1 |
| 7 | «o que a gente usa em estágios» | — ver abaixo |
| 8 | guia e musicalidade como entregáveis | **saem** — continuam dentro do documento da aula |
| 9 | a direção | — ver abaixo |

### 9.1 As duas perguntas que eu fiz mal

**A 7 — «o que a gente usa em estágios».** Eu não me expliquei, e a culpa foi minha: procurei no
repositório uma coisa chamada «estágio» e não existe

```
grep -rn "estágio|estagio|Estágio" motor/ porta/ tools/templates/   → 0 ocorrências
```

quando o que ela queria dizer era o óbvio, e disse-o na resposta: **«é uma listagem. É o que eu falei…
A gente usa listagem em audição, a gente usa listagem no dicionário… a gente já tem isso.»**

**Fechado, e sem nada a inventar.** O padrão é o que a casa já usa em cinco sítios — `.trio-lista` com
cartões `.trio-plano` em coluna (nome e gestos, a descrição, os nichos no fim), paginados. É o mesmo da
Audição, do Dicionário, do plano de ensino e da anamnese, e está declarado em `IDENTIDADE-VISUAL.md`
§«A lista de cartões». A página do aluno empilha as aulas nesse cartão, e a §4.2 diz o que cada cartão
leva.

Eu tinha oferecido duas hipóteses, e a segunda era a certa. Fica registado para não se repetir a
pergunta.

**A 9 — «a direção tem porta própria?».** Também perguntei mal. Eu queria saber **se a direção vê a
página do professor ou tem uma terceira página**. A resposta dela resolveu outra coisa, e é a que
importa: «quem tem acesso ao sistema é o professor e a direção da escola. Alunos e pais não têm acesso a
nada disso — eles vêem só o que a gente dispara para eles.»

O que fica claro, e é o que o plano assume:

| quem | o que alcança |
|:--|:--|
| **professor** | a área dele — aulas, lançamento, e a página do relatório do ciclo |
| **direção da escola** | o sistema, pelos Bastidores — como já hoje |
| **aluno e família** | **só a página do aluno**, que chega por link. Nada mais do sistema |

E fica **aberto** uma coisa só, pequena: **a direção precisa de ver a página do relatório do professor,
ou os Bastidores já lhe dão o que ela precisa?** Hoje ela tem o acervo e os documentos, e não tem esta
página. A recomendação é **não fazer uma terceira página agora** — quando a direção pedir a visão da
escola inteira, ela será um recorte da mesma página (sem o caderno), e não um segundo gerador.

### 9.2 As duas que ficam abertas, e são pequenas

1. **O `tools/gerar-acompanhamento.sh` sai?** Fica redundante quando a página do aluno existir. A
   recomendação é **sair na etapa 10**, com o motivo escrito — e não antes, para não deixar a escola sem
   nada enquanto a página não está pronta.
2. **O cabeçalho do aluno mostra o nome do professor ou só «o seu professor»?** A página do aluno não
   deve mostrar listas de pessoas, e o nome do professor é uma pessoa — mas é também «o serviço que ele
   tá recebendo». A recomendação é **mostrar o professor**, porque sem ele o aluno não sabe a quem
   perguntar. Nenhum outro nome aparece.

---

## 10. O acesso — o portão fechado, a casa arejada

O pedido, na letra: a escola só acede se estiver «dentro daquela rede autorizada», e essa autorização «só
pode ser mudada se for solicitada a mim». E a imagem que ela usou para o resto é a que vale: «cadeado no
portão da rua e porta da casa aberta, janela da casa aberta… deixa a casinha do cachorro aberta pro
cachorro circular».

**Aceite, e é uma arquitectura coerente:** o **perímetro** protege a entrada; **dentro** dele, o que
protege é não haver nada de mais para proteger. O que este capítulo faz é dizer onde o portão fica, o que
fica dentro dele, e o que a medição encontrou antes de se pôr o primeiro cadeado.

### 10.1 O que não existe hoje

| o que se procurava | resultado |
|:--|:--|
| alguma leitura do IP do visitante | **zero.** `CF-Connecting-IP` nunca é lido em `motor/` |
| alguma lista de IPs autorizados | **zero**, em `motor/` e nos `wrangler.*.jsonc` |
| os três tokens a alcançar as regras de firewall | **recusado**: `firewall/access_rules`, `rulesets` e `firewall/rules` → `Authentication error` (10000) |
| quantas zonas cada token vê | PROD **1** (`padd.com.br`); LEAF e BETA **0** |

Duas consequências de partida: **a allowlist não existe** — é coisa a construir —, e **não se pode
construir com os tokens de hoje**: exige `Zone WAF: Edit` (ou equivalente), e essa permissão é dada por
ela, nos três ambientes.

### 10.2 O que a allowlist já protege hoje, sem uma linha de código

E isto é o que torna a decisão dela coerente em vez de arriscada:

**A allowlist fecha o portão a TODAS as rotas de uma vez** — incluindo as leituras que hoje respondem
sem credencial. É o que a §10.3 mediu, e é o que o cadeado resolve sem tocar no motor:

```
GET https://lastro-teste.lastro-leaf.workers.dev/breu/api/bastidores/alunas   → 200
    {"ok":true,"escola":"breu","alunas":["Vavá","Aluna A","Aluna B","Mari",…]}

GET …/breu/api/bastidores/turmas       → 200   (as salas, com horários e duração)
GET …/breu/api/bastidores/professores  → 200   (nome e slug)
GET …/breu/api/bastidores/curadorias   → 200   (os elencos)
GET …/breu/api/bastidores/alunas-com-anamnese → 200  (quem tem anamnese, e de quando)
```

Sem senha, sem cookie, sem token. E **o que exatamente sai** — medido campo a campo, porque a diferença
importa:

| sai | **não** sai |
|:--|:--|
| o rol de apelidos das alunas | CPF |
| as salas, com horários e duração | endereço, telefone, e-mail |
| nome e slug dos professores | `hash` e `sal` (a senha) — conferido, não vêm |
| os elencos | o conteúdo das anamneses — só o carimbo de quem tem |
| quem tem anamnese, e de quando | os documentos |

**Portanto: com o portão fechado, o que está atrás dele é isto** — e a avaliação dela de que «não é
banco, imposto, informação privilegiada de empresa» é exata. Nenum documento, nenhuma credencial, nenhum
contacto, nenhum CPF. O que há é o rol de apelidos de uma escola, que quem já está no portão vê.

**E a comparação é o que fecha o argumento.** O que **não** está protegido por este cadeado, e depende
de outra coisa:

| dado | atrás de quê |
|:--|:--|
| o conteúdo da anamnese | do **PO**, e do link do aluno (§5) |
| o cadastro com CPF e contactos | da **senha da direção**, na ficha do professor e da aluna |
| a escrita | da **senha**, em todas as rotas que gravam |

O cadeado não substitui nenhuma delas — acrescenta-se, e é assim que ela quer.

### 10.3 «Outra senha?» — não. É a mesma, e a sessão já existe

Ela desafiou-me, e tinha razão:

> «Quando o professor acessa no ambiente da escola, bastidores, estúdio, ele já não digitou a senha? Já
> não é essa a senha?… Por que é que não pode proteger o catálogo com a mesma senha? Por que você tá
> inventando que tem que ter uma outra senha? **É a mesma senha.**»

**É a mesma, e eu estava a descrever mal o problema.** O que existe, medido:

| peça | o que é | estado |
|:--|:--|:--|
| `POST /api/bastidores/validar-producao` | recebe a senha, devolve um **token assinado**, por escola | **existe desde 16/11/2026** |
| validade desse token | **12 horas**, e o navegador guarda-o em `sessionStorage` | medido (`TOKEN_TTL_MS`) |
| `autorizacaoDirecaoOk(corpo)` | aceita **o token** ou a senha — o token é o caminho normal | existe, e é usado em 33 pontos |
| as **leituras** (`GET`) | **não pedem nada** — nem token, nem senha | o defeito |

Ou seja: **o Estúdio já tem uma sessão.** O professor entrou uma vez, o token está guardado, e as
gravações viajam com ele. O que falta é uma linha: **as leituras passarem a exigir o mesmo token**.

**Não há senha nova, não há segundo login, não há exceção para o vocabulário.** O vocabulário é lido pela
mesma rota que o Estúdio usa para desenhar o Dicionário dele — logo, protegido pelo mesmo token, como ela
disse. Eu tinha proposto uma exceção que não era necessária.

**O que isto custa, e é o único trabalho real:**

| onde | o que falta |
|:--|:--|
| o **Estúdio** | o cliente manda o token **também nas leituras** (hoje manda-o só nas gravações) |
| a **porta** (plano, PO, anamnese) | ela valida a senha mas **não recebe token** — `validar-senha` responde `ok`, e não um token. Passa a receber o mesmo token, pelo mesmo mecanismo, e a mandá-lo nas leituras |
| a rota | passa a aceitar o token no cabeçalho `Authorization` (as leituras não têm corpo) |

**Três passos, um mecanismo.** Nada de criptografia nova, nada de sessão nova — a sessão que o Estúdio já
usa, estendida às leituras e à porta.

### 10.3.1 E a página pública, que continua a ter de existir

O que **tem** de continuar público é o mínimo, e é o que ela autorizou — «só o que for estritamente
necessário»:

- a **casca** das páginas (`/breu/aulas/`, `/breu/plano-ensino/`), porque é HTML sem dado de ninguém;
- a **página pública de contratação** e a porta da consultoria — é por elas que um cliente em potencial
  chega, e fechá-las fecharia o negócio;
- o **login** (`validar-senha`, `validar-producao`), que é a porta de onde o token sai.

**Dentro do portão, e com o token, fica tudo o resto:** alunas, turmas, professores, curadorias,
vocabulário, e as rotas que gravam.

### 10.4 O código de seis dígitos, e os quatro dispositivos

Ela decidiu: **o código de seis dígitos é melhor** — «eu acho até que os pais vão gostar disso pra sentir
uma certa proteção… a sensação de segurança é similar a essa [de um acesso bancário]».

**E está certo, com uma condição que é preciso dizer.** Um código entregue **pelo mesmo canal** que o link
não autentica a pessoa — quem recebe a mensagem recebe as duas coisas. O que ele faz, e não é pouco:

| o que o código resolve | como |
|:--|:--|
| um link **reencaminhado** não abre | quem o recebe não tem o código |
| um link esquecido num telemóvel velho não abre sozinho | idem |
| a família **sente** que o acesso é dela | é a linguagem que ela conhece |

| o que ele **não** resolve | porquê |
|:--|:--|
| quem lê a mensagem toda | link e código vão juntos |
| o telemóvel partilhado | quem o abrir e tiver a mensagem, entra |

**A entrega, então, tem duas formas possíveis — e a escolha muda o custo:**

| forma | o que acontece | custa | força |
|:--|:--|:--|:--|
| **(a) o código vai na primeira mensagem**, junto com o link | a família recebe os dois; a página pede o código na primeira abertura | **nada** extra | boa contra reencaminhamento; fraca contra quem lê a mensagem |
| **(b) o código é pedido à hora** («receber código»), para o contacto cadastrado | cada abertura num dispositivo novo dispara uma mensagem | uma mensagem por dispositivo novo, pela API do WhatsApp | **real** — separa quem tem o link de quem tem o número |

**Ela decidiu: o código vai junto com o link.** «Junto com o link, eu acho que não tem problema nenhum ser
junto com o link.» E o motivo que ela deu é o que fecha o desenho: o código não protege de quem lê a
mensagem — protege **do link solto que anda por aí**. É a (a), com a (b) disponível se um dia for pedida.

**E as situações que ela levantou — perder o telemóvel, trocar, incluir a avó — resolvem-se por um CRUD
de dispositivos, com uma regra que é dela e é a certa:**

> «É cadastrar o novo dispositivo e o antigo faz o quê com ele? A gente apaga. A gente exclui e cria um
> novo… Nesse caso não existe atualização. É o mesmo. Não tem atualizar. **É sempre um novo. É sempre
> incluir ou remover**… E também ler. A gente precisa poder ler, saber de quem é.»

**«Não há atualizar» é a regra de proveniência aplicada a um dispositivo.** Um dispositivo não se edita:
ele existe ou não existe. Trocar o telemóvel não é «mudar o dispositivo A para B» — é **remover A** e
**incluir B**, e o registo diz quem fez, quando e porquê. É a mesma regra do elo do ajuste: o passado se
acrescenta, não se reescreve.

| operação | o que é | quem |
|:--|:--|:--|
| **ler** | a lista dos dispositivos de uma aluna: quando entraram, quando foram vistos pela última vez | a direção |
| **incluir** | um dispositivo novo, a pedido da família | a direção |
| **remover** | o telemóvel perdido, o trocado, o que já não é da família | a direção |
| ~~atualizar~~ | **não existe** | — |

**E o que fica guardado por dispositivo, porque ela pediu «saber de quem é»:** o identificador, a data de
entrada, a data do último acesso, o **agente do navegador** (que distingue «telemóvel» de «computador») e
o **IP de entrada** — que é o que permite dizer «foi a avó, de outro estado». Nada de conteúdo, nunca: o
que se sabe é **onde e quando**, não **o que se viu**.

**A consequência de desenho:** a lista de dispositivos é uma secção da ficha da aluna, no Estúdio, e não
um ecrã à parte. É ali que a direção já está quando a família liga.

**E os quatro dispositivos, agora com o código — como as duas coisas convivem:**

```
1.ª abertura no telemóvel  →  pede o código  →  grava o dispositivo  →  vaga 1 de 4
aberturas seguintes        →  o cookie lembra  →  não pede nada
tablet em casa             →  pede o código  →  vaga 2 de 4
5.º dispositivo            →  recusa: «esta página já abriu em 4 dispositivos — peça à escola»
```

**E as duas decisões que ela fechou:**

- **quatro é o número inicial**, e **pode aumentar a pedido** — sem custo, como ela suspeitou (é uma linha
  no registo do token);
- **quem liberta a vaga é a direção**, não o professor: «esse contato é com a escola». O professor não vê
  as vagas de uma aluna.

**O que continua a ser verdade e é o risco:** cada abertura sem cookie gasta vaga — navegador anónimo,
dados limpos, telemóvel novo. É por isso que as vagas **têm de ser visíveis e libertáveis em dois
cliques**, e é por isso que, **dentro da rede da escola, o limite não conta**.

### 10.5 O que a allowlist de IP faz, e o que ela não faz

Uma allowlist restringe **de onde** se liga. Não diz **quem** é. Aplicada às rotas da §10.2:

- quem está dentro do portão — **qualquer pessoa nele**, incluindo um aluno com o Wi-Fi da escola, um
  visitante, um portátil emprestado — continua a ler o rol de apelidos;
- quem está fora — a secretária em casa, o professor no telemóvel — deixa de trabalhar.

**É um controlo de perímetro a fazer o trabalho de uma autenticação** — e ela aceitou-o, com a razão
certa: **o que está atrás do portão não justifica mais do que isso.** Não é banco. É o rol de apelidos de
uma escola de dança, e a senha continua a guardar tudo o que é documento, contacto e CPF.

O limite de dispositivos (§10.4) é de outra natureza: **não é perímetro, é disseminação** — controla
*quantos* sítios têm o link, não *de onde* vêm. É por isso que serve o aluno e o IP não.

### 10.6 Onde cada coisa se aplica

| superfície | portão (IP) | limite de dispositivos | o que a protege de facto |
|:--|:--|:--|:--|
| **Bastidores · Estúdio** | **sim** | — | senha da direção; é onde se lê e se grava tudo |
| **relatórios do professor** | **sim** — «o professor não trabalha de casa» | — | senha do professor (§5.1) |
| **página do aluno** | **não** | **4 dispositivos**, sem contar dentro da rede da escola | o token + a revogação + o limite (§5.2, §10.4) |

**A frase dela sobre o professor é a chave:** «o professor não trabalha de casa, trabalha na escola. Se
for trabalhar de casa, aí ele tem que pedir pra isso. Tem que ser um acordo com a escola.» Isso é uma
**política**, e o sistema tem de a poder cumprir sem ela ter de editar código: o portão permite a rede da
escola, e uma escola que autorize trabalho em casa pede-lhe o IP.

### 10.7 O que precisa de ser medido antes de prometer

Três coisas, e nenhuma se responde por raciocínio:

1. **o navegador interno do WhatsApp guarda cookie?** Se não guardar, cada abertura por WhatsApp gasta
   uma vaga e o limite de 4 é inútil — e a solução passa a ser outra (um código de 6 dígitos, por
   exemplo). **É a primeira medição.**
2. **o IP de uma escola é estável ao longo de um mês?** Uma escola com banda larga residencial pode rodar
   de IP, e o portão fecharia a escola sozinha.
3. **`CF-Connecting-IP` chega em todos os pedidos do shard** — e com que forma (IPv4, IPv6, ou ambos).

### 10.8 Como construir, sem inventar

| via | exige | funciona na leaf e no beta? | distingue escolas no shard? |
|:--|:--|:--|:--|
| **regra de WAF na Cloudflare** | `Zone WAF: Edit`, por zona | **não** — os dois tokens vêem **0 zonas** | **não** — N escolas, uma zona |
| **verificação no Worker** (`CF-Connecting-IP` × lista no registo) | **nada novo** — o header já chega em todo o pedido | **sim** | **sim** |

A segunda, e o motivo não é ser barata: é a única que funciona nos três ambientes. Um controlo que só
existe em produção testa-se pela primeira vez em produção.

```
a lista de IPs da escola  →  no registo da escola (KV), ao lado do resto da configuração dela
quem escreve na lista     →  só a raiz, atrás da senha da raiz
o que o Worker faz        →  lê CF-Connecting-IP, compara, e responde 404 fora da lista
```

**E o `404`, não o `403`** — a regra que o projeto já aplicou: «um 401 ou uma frase diriam a quem
tentasse que ali há uma porta».

**A lista vazia — e o que isso quer dizer, porque ela perguntou.** «Lista vazia» é o estado de uma escola
que ainda não tem nenhum IP autorizado. Há duas atitudes possíveis, e só duas:

| atitude | o que acontece a uma escola nova | serve? |
|:--|:--|:--|
| **fechado** | não abre nada até ela registar o IP | é a leitura literal do pedido — mas **bloqueia a criação da escola** |
| **aberto** | funciona como hoje até alguém registar | não protege nada até alguém se lembrar |

**A solução que ela própria propôs é a terceira, e é a melhor:** «quando a gente mandar o link, acessar o
link, a gente já tem que capturar isso». Ou seja — **a escola nasce com o IP de quem a criou**, capturado
no acto da criação, sem lhe perguntar nada (ela não sabe o seu IP, e é verdade). O primeiro IP é um
**facto capturado**, não uma pergunta. É o mesmo princípio do resto do sistema: o dado vem do acto que o
produziu.

### 10.9 As duas perguntas que ela pediu para eu explicar

**Item 4 — «um campo no painel da raiz».** O «painel da raiz» é a página `/` do Worker `danca` — a que
pede a **senha da raiz** (usuário `tmenegaz`), e que hoje faz três coisas: lista as escolas, cria uma
escola, e expurga. É a **sua** página: nenhuma escola a vê. «Um campo» quer dizer: nessa página, cada
escola passa a ter uma linha com os IPs autorizados dela, e um lugar para escrever mais um ou apagar um.
Nada no painel da escola — porque, como pediu, «só pode ser mudada se for solicitada a mim».

**Item 5 — CGNAT.** Quando uma operadora põe muitos clientes atrás de **um só** IP público (é o que o
4G/5G faz, e às vezes a banda larga também), autorizar esse IP autoriza **todos os clientes daquela
operadora naquela faixa**. Numa escola: se a rede dela estiver em CGNAT, o portão autoriza os vizinhos
dela — que não têm nada a ver com a escola.

| desfecho | o que significa |
|:--|:--|
| **aceitar** | a escola funciona; o portão dela é mais largo do que se pensava, e isso fica escrito |
| **recusar** | a escola tem de contratar IP fixo ao operador, ou não entra |

Não há terceira via **para o portão** — mas há uma para o problema: se a escola estiver em CGNAT, o que a
protege continua a ser a senha, e não o IP. O portão, nesse caso, é higiene e não barreira — e dizer isso
é melhor do que fingir que é barreira.

### 10.10 O custo operacional, sem verniz

- **cada escola nova** nasce com o IP da criação; se a rede dela for outra, é um pedido a ela;
- **a rede do hotel, da praia, do trabalho** — como ela mesma previu: «a escola vai dizer: olha, não tô
  conseguindo abrir. A gente já suspeita o que é, é o IP». Isso é um protocolo, e é do consultor;
- **o modo de falha é fechado**: no domingo, uma escola que não entra é uma chamada para ela;
- e o professor que quiser trabalhar de casa depende de um acordo com a escola — que é o que ela quer,
  porque «é hora trabalhada».

### 10.11 Os concorrentes — o que o IP diz, e o que ele não diz

A pergunta dela, e é honesta: «a gente tem como saber de alguma maneira pelo acesso da máquina, pelo IP,
pela rede, qual é a natureza daquela empresa? Se de fato é uma empresa de dança, uma escola de dança ou
um concorrente? Não sei. Eu tô especulando.»

**Estava a especular, e a resposta é: o IP, sozinho, não diz.** O que ele diz, e o que não diz:

| o que se pode medir do IP | o que dá | o que **não** dá |
|:--|:--|:--|
| **ASN** (a operadora dona da faixa) | «Vivo», «Claro», «Cloudflare», «AWS» | o nome da empresa |
| **RDAP/WHOIS da faixa** | às vezes o **org** dono do bloco — numa empresa, é a própria empresa; numa residência, é a operadora | a **natureza** da empresa |
| **DNS reverso** | às vezes um nome (`mail.escolaX.com.br`) | se é escola de dança ou concorrente |
| **geolocalização** | cidade aproximada | nada de negócio |

**Ou seja: dá para saber que um acesso vem de uma empresa — não dá para saber que empresa é.** A diferença
é grande, e prometer a segunda seria mentir.

**O que funciona de facto, e não é automatizável:**

| sinal | quem o vê | quando |
|:--|:--|:--|
| o **CNPJ** e a razão social | ela, no cadastro | na contratação |
| o **consultor** que fechou o negócio | ela | na conversa |
| o **domínio** do e-mail de contacto | ela | no cadastro |
| a **página pública** que a escola viu antes de contratar | o registo de visitas | no funil |

**E há um sinal automático que vale a pena, e é modesto:** guardar, para cada escola, o **ASN e o org do
IP da criação** (§10.8). Se uma segunda escola nascer do **mesmo ASN** — ou do **mesmo IP** — isso é uma
bandeira: ou é a mesma escola a criar duas, ou é alguém a abrir contas em série. Não prova nada; **dá o que
perguntar**, e na dúvida ela barra no painel.

**O que o painel dela pode fazer, e é o que ela pediu:** CRUD completo das escolas — com o IP, o ASN, o
org, a data da criação e a data do último acesso. Barrar é desligar a escola (o mecanismo já existe:
`ESCOLA_HABILITADA` e o estado comercial `suspensa`). **Não é preciso código novo para barrar** — é preciso
ver.

### 10.11.1 O CNPJ — sim, há uma API, e ela diz a natureza

Ela perguntou: «a gente tem como, no momento em que digitar o CNPJ da escola, a gente pegar os dados
junto da Receita Federal? Existe uma API para isso?»

**Sim — e testei, agora.** A **BrasilAPI** (`https://brasilapi.com.br/api/cnpj/v1/<cnpj>`) responde `200`
e devolve os campos que decidem a questão:

```
razao_social                  BANCO DO BRASIL SA
nome_fantasia                 DIRECAO GERAL
descricao_situacao_cadastral  ATIVA
cnae_fiscal_descricao         Bancos múltiplos, com carteira comercial
natureza_juridica             Sociedade de Economia Mista
data_inicio_atividade         1966-08-01
municipio / uf                BRASILIA / DF
qsa                           os sócios
```

**O campo que responde à sua pergunta é o `cnae_fiscal_descricao`.** É a atividade declarada na Receita:
«Ensino de dança», «Ensino de artes cênicas», «Escolas de esporte» — ou, se for um concorrente de
software, «Desenvolvimento de programas de computador». Com o CNAE e a razão social, ela sabe **antes de
ligar** se está a falar com uma escola de dança.

**E o que a API dá de graça, além do CNAE:**

| campo | para que serve |
|:--|:--|
| `descricao_situacao_cadastral` | se está **ATIVA** — uma escola com CNPJ baixado não é escola |
| `data_inicio_atividade` | escola de três dias não tem histórico — não é recusa, é pergunta |
| `qsa` (os sócios) | sócios repetidos entre duas contas = a mesma gente |
| `natureza_juridica` | MEI, LTDA, associação sem fins lucrativos — muda a conversa comercial |
| `municipio` / `uf` | a praça, que o consultor precisa de saber |

**Os três cuidados, e nenhum é opcional:**

1. **é um terceiro.** O CNPJ da escola sai do nosso servidor para a BrasilAPI. CNPJ de empresa é dado
   **público** — a própria Receita publica —, mas a regra da casa é não mandar dado para fora sem dizer.
   Fica dito no REGISTRO, e a consulta é **do CNPJ da escola**, nunca do CPF de uma pessoa.
2. **a BrasilAPI é de voluntários, e pode cair.** A consulta é **best-effort**: se não responder, o
   cadastro da escola **continua** e a ficha diz «não consegui conferir o CNPJ agora». Nunca bloquear um
   cadastro por um serviço de fora.
3. **a resposta é guardada como declaração, com a data.** «Conferido na Receita em 09/12/2026: CNAE
   8592-9/03, situação ATIVA.» Guardar o que veio é o que permite dizer, um ano depois, com que
   informação a decisão foi tomada — e o que a Receita diz hoje pode não ser o que dizia então.

**E uma alternativa que fica nomeada:** a **Minha Receita** é o mesmo dado, servido por uma API que se
instala na própria infraestrutura. Mais trabalho, e nenhum terceiro no caminho. Não é para agora; é o
plano B se a BrasilAPI cair de forma repetida.

**E o que a API não faz, e ela própria já disse:** «se tiver dúvida, a gente entra em contato, liga para a
empresa». O CNAE diz a atividade declarada. Se a atividade é «comércio de roupas» e a pessoa quer um
sistema de ballet, é o telefone que resolve — e a API deu-lhe o motivo da ligação.

#### O preenchimento como sugestão — e o que ele consegue preencher, medido

A ideia dela: «a gente pode também colocar aí uma feature que traz preenchido já tudo como sugestão, mas
editável. E aí o dono da escola… já pode editar ou acatar o que já veio como sugestão.»

**É boa, e é a forma certa de usar uma fonte de terceiros: sugere, não decide.** Mas é preciso medir o que
a API realmente traz, porque prometer um formulário cheio e entregar dois campos é pior do que não
prometer nada.

**Medido, em quatro CNPJs (Banco do Brasil, Petrobras, Pão de Açúcar, Bradesco):**

| campo do cadastro da escola | a API traz? | como preenche |
|:--|:--|:--|
| `escolaNome` | **sim** | `razao_social` (e `nome_fantasia` como alternativa, se a razão for um CNPJ de holding) |
| `escolaTelefone` | **sim** | `ddd_telefone_1` |
| `escolaEmail` | **não** — veio `None` nos **4 de 4** | fica vazio, e é o campo que a escola escreve |
| `cnpj` | é o que ela digitou | — |

**Portanto: dois campos preenchidos, um não.** E dizer isto importa: quem cadastra vê o nome e o telefone
já lá, e escreve o e-mail — que é justamente o campo mais importante para o contacto. Um formulário em que
«quase tudo veio» e o e-mail falta é melhor do que um formulário vazio, mas não é «tudo preenchido».

**O que NÃO se preenche, e aparece como leitura na ficha:** `cnae_fiscal_descricao`,
`descricao_situacao_cadastral`, `data_inicio_atividade`, `natureza_juridica`, `municipio`/`uf`. Não são
campos do cadastro — são o que **ela** lê para saber com quem está a falar. Sugerir o CNAE dentro de um
campo editável seria dar à escola a possibilidade de o reescrever, e o CNAE não é dela: é da Receita.

**E a regra de interface:** tudo o que vem sugerido é **editável**, e o que a pessoa escreveu **vence**
quando gravado. O que veio da Receita fica guardado ao lado, com a data, como o que foi conferido — e não
como o que vale. É a distinção entre **declarado** e **conferido** que o resto do sistema já faz.

#### O CPF — ela está certa, e a lei é a razão

Ela perguntou: «dá pra usar uma API também no CPF? Porque o CPF… a gente não consegue saber nada pelo CPF,
né? Eu acho que não consegue.»

**Não consegue, e é de propósito.** Testei: a BrasilAPI tem `/api/cpf/v1/<cpf>`, e a resposta é só isto:

```
{"cpf":"111.444.777-35","isValid":true,"rf":7,"ufs":["ES","RJ"]}
```

**Nenhum dado da pessoa.** `isValid` é a conta do dígito verificador, e `rf`/`ufs` são a **região fiscal**
— que se lê do nono dígito do próprio número, e não de um cadastro. Confirmei com dois CPFs sintéticos
diferentes: os dois devolvem `rf: 7`, porque os dois têm `7` no nono dígito. É **matemática sobre o
número**, não consulta.

**E não há API de CPF com dados pessoais porque a Receita não os expõe** — ao contrário do CNPJ, que é
público por lei. CPF é dado pessoal, e o que existe no mercado são serviços que vasculham vazamentos, que
este projeto **não vai usar**: seria construir sobre dado roubado.

**O que já fazemos é todo o CPF que se pode fazer com dignidade:** a validação de forma
(`cadastro-da-escola.js`, onze dígitos, e a escolha declarada de **não** validar o dígito verificador,
porque isso impediria os dados sintéticos de teste), e a **unicidade** — «o CPF já é do professor X»
(`unicidade.js`). É o que basta para o que o CPF faz aqui: dizer que duas pessoas não são a mesma.

### 10.11.2 O «inspecionar elemento» — medido, e o que se vê

Ela perguntou, e é a pergunta certa: «ele vai inspecionar elemento. Ele vai saber qual é o endereço no
GitHub, ele vai ter informações preciosas do nosso código ou não?»

**Medi. A resposta é: não vê o código do servidor, e não vê o repositório. Vê o código do cliente — que é
inevitável.**

| o que se procura | resultado medido |
|:--|:--|
| `github.com/tmenegaz/danca` em qualquer página servida | **0 ocorrências** — e a prova `provar-nao-revela-a-origem` (24 asserções) passa |
| `tmenegaz` em página servida | **0** |
| o **código do servidor** (`bastidores.js`, `motor/…`) | **404** em todos os caminhos tentados |
| o `wrangler.danca.jsonc` | **404** |
| o `.env` | **404** |
| o **JS do cliente** | **público** — 173 KB no plano de ensino, 70 KB no `nav.js` |

**O código do servidor não sai do Cloudflare.** Isso é uma propriedade da plataforma, não uma sorte: o
Worker é um bundle que corre no edge, e não há caminho HTTP para o descarregar.

**O que ele vê é o código do cliente**, e isso não tem como evitar — é o que o navegador tem de executar.
O que ele aprende com isso: a forma dos formulários, o nome das rotas (`api/bastidores/…`), e a lógica de
interface. **Não** aprende o motor: o cálculo da régua, a composição do documento, a cadeia de
proveniência, o vocabulário — tudo isso corre no servidor.

**Uma coisa que aparece e vale dizer:** a frase «Na fila do GitHub Actions…» está no `geracao.js` servido.
Diz o **serviço** que usamos, e não o **repositório** nem o dono. É aceitável, e fica registado para não
ser lido como fuga.

### 10.11.3 A destilação — ela tem razão, não tem como evitar

«Ele vai poder fazer a engenharia dele de destilação experimentando o sistema se ele tiver acesso através
de alguma escola… isso não tem como evitar, eu acho.»

**Não tem, e é honesto dizê-lo.** Quem entra com uma conta legítima vê o produto a funcionar: os ecrãs, o
vocabulário, a forma dos documentos. Nenhuma aplicação web — nem banco, nem ERP — impede isso. O que se
protege é o **código**, e ele está protegido (§10.11.2).

**O que reduz o dano, e não é engenharia:**

| medida | o que faz |
|:--|:--|
| a **contratação passar por consultor ou por ela** (§10.11) | não há auto-serviço anónimo: alguém olha para o CNPJ antes de a conta existir |
| o **período inicial** | dá tempo de ver quem é, antes de o produto ficar inteiro à vista |
| o **CNPJ e o CNAE** | um concorrente que se apresenta como escola de dança e tem CNAE de software é uma pergunta que se faz |
| **barrar é um clique** | o mecanismo já existe (`ESCOLA_HABILITADA`, estado `suspensa`) |

**E o que não se faz, porque seria pior do que o problema:** meter «armadilhas» no produto para apanhar
concorrentes, ou esconder funcionalidade de quem está a experimentar. Uma escola legítima paga o preço, e
o concorrente copia o que falta no mês seguinte.

**O ativo que um concorrente não leva experimentando o sistema** é o que este projeto tem de mais caro: a
**metodologia** — o PO, o vocabulário, a cadeia de proveniência, e o registo do que já foi feito. Isso não
está no ecrã: está nos documentos e no método. E é por isso que a resposta certa a um concorrente não é
técnica.

### 10.12 O que ficou decidido nesta conversa, e o que resta

**Fechadas:**

| pergunta | decisão |
|:--|:--|
| o vocabulário precisa de outra senha? | **não** — «é a mesma senha». As leituras passam a exigir o **token que o Estúdio já tem** (§10.3) |
| quantos dispositivos | **quatro**, e **aumenta a pedido**, sem custo |
| quem liberta a vaga | **a direção** — «esse contato é com a escola» |
| CGNAT | **aceitar o portão largo** — «a gente tem a senha» |
| o primeiro IP | **o da criação**, capturado, não perguntado |
| a lista de IPs | no **painel da raiz**, com CRUD completo — a página que só ela administra |
| o acesso do aluno | **código de seis dígitos** + os quatro dispositivos |
| a entrega do código | **junto com o link**, na primeira mensagem |
| os dispositivos | **incluir · remover · ler** — **nunca atualizar**; quem faz é a direção |
| o CNPJ | conferido na **Receita**, pela BrasilAPI, guardado com a data, e **o nome e o telefone vêm como sugestão editável** |
| o CPF | **não há** fonte pública de dado pessoal — e não se vai buscar a vazamento; fica a validação de forma e a unicidade |
| o teste | **cada fase fecha com uma prova de mão dela, na Leaf** (§8.0) |

**Nada resta em aberto nesta matéria.** A Fase 0 da §8 tem os trabalhos, e a ordem deles.

**E uma nota que não é decisão, é facto:** a destilação não tem como evitar (§10.11.3). Quem entra com
uma conta legítima vê o produto a funcionar, e nenhuma aplicação web impede isso. O que se protege é o
código — e ele está protegido, medido.

## 11. O que este documento não cobre

- **Não decide o conteúdo pedagógico.** O que o professor escreve é dele (P-16); a página só tem de ter
  lugar para isso.
- **Não desenha o caderno como registro próprio.** Hoje ele lê `relatorio.texto`, `surpresas` e
  `ajustes` do lançamento. Se o caderno passar a ter campos próprios, é outra etapa.
- **Não mexe no `ia-registro`.** O registo do `por` (§6) é o do lançamento, não um livro novo.
- **Não decide o texto dos modelos do WhatsApp.** A Meta aprova ou recusa, e a redação é matéria da
  etapa 13.
- **Não promete que o portão de IP resolva o que ele sugere resolver.** Ele restringe o **sítio**, e não
  a **pessoa** — quem está dentro dele lê o que ele deixa ler (§10.5). Foi aceite, com a razão certa: o
  que está atrás do portão não justifica mais. Mas a decisão fica escrita para não se ler como garantia.
- **Não trata do IPv6 nem do CGNAT das escolas.** Uma escola atrás de CGNAT partilha o IP público com
  estranhos; o portão, nesse caso, autoriza os vizinhos (§10.9). A decisão é dela.
- **Não mede o navegador do WhatsApp.** Se ele não guardar cookie, o limite de 4 dispositivos muda de
  forma — é a primeira medição da Fase 0 (§10.7), e até ela ser feita o 0c é uma hipótese.
- **Não mede a força do código de seis dígitos.** Ele vem pelo mesmo canal que o link, e por isso não
  autentica a pessoa — protege contra reencaminhamento, e é isso que se promete (§10.4).
- **Não transforma o IP em identificação da empresa.** Diz a operadora e, às vezes, o org do bloco; não
  diz se é escola de dança ou concorrente (§10.11). **O CNPJ diz** — e é por isso que ele passou a ser
  conferido (§10.11.1).
- **Não impede a destilação**, e nenhuma aplicação web impede (§10.11.3). O que se protege é o código.
- **Não promete que a BrasilAPI esteja no ar.** A consulta é best-effort, e a queda dela não bloqueia
  cadastro nenhum.
- **Não enriquece pelo CPF**, e não vai tentar. O CPF não tem fonte pública de dado pessoal; o que existe
  no mercado é dado de vazamento, e este projeto não constrói sobre isso (§10.11.1).
- **Não promete o formulário cheio pelo CNPJ.** O nome e o telefone vêm; o **e-mail não veio em nenhum dos
  quatro CNPJs medidos**. É a escola que o escreve.
- **Não substitui a prova de mão dela.** As provas de máquina medem o que o código faz; se o ecrã diz o
  que ela precisa de ler, só ela sabe (§8.0).
- **Não trata da saída da aluna.** Quando ela sai, o link tem de ser revogado — é a mesma rotina do
  `desligadaEm`, e a etapa 9 tem de a contemplar. Com o link **permanente**, isto deixou de ser uma
  limpeza de fim de ciclo e passou a ser a **única** coisa que fecha a porta: sem o prazo, uma aluna que
  sai da escola continuaria a abrir a página dela para sempre.

# O que o catálogo pergunta, e o que o produto responde — 11/12/2026

**O pedido, e as palavras são dela:** «me mostra isso como dois grupos em tabela — um as
perguntas que respondemos, respondemos usando o quê? E outras perguntas que não respondemos. E
nessa me diz quais são as candidatas para responder. E o que é que depende de mim ainda
elaborar para poder responder.»

**A FONTE É O CATÁLOGO, e não uma lista nova.** As 76 perguntas são as de
[PLANO-PERGUNTAS-DA-PROVENIENCIA.md](./PLANO-PERGUNTAS-DA-PROVENIENCIA.md) §4.1–4.8, lidas do
documento (76 de 76, sem duplicados) — o mesmo conjunto que o §4.5 do
[PLANO-DOS-RELATORIOS.md](./PLANO-DOS-RELATORIOS.md) liga às abas.

**E O CRITÉRIO É O QUE SE VÊ, não o que se pode calcular.** «Respondida» quer dizer que a
resposta **existe numa tela ou num documento** que se abre hoje — e a tabela diz qual. Um dado
que está no JSON e que nenhuma página mostra conta como **fora**; é por isso que há linhas
«candidatas»: a pergunta está fechada, o dado existe, e o que falta é a leitura.

| | quantas |
|:--|--:|
| **respondidas** — a resposta inteira, com a tela onde | **21** |
| **parciais** — a tela responde a parte, e diz-se qual | **17** |
| **fora** | **38** |
| … **candidatas** (o dado está lá; falta a leitura) | **13** |
| … **não candidatas** (falta modelo, campo ou histórico) | **25** |
| **total** | **76** |

Uma leitura que os números dão, e não o gosto: **o pedagógico está coberto e a operação não.**
AL (9 de 11 com resposta — inteira ou parcial) e EN (6 de 9) são o relatório; TR tem 10 de 14
fora, GE 6 de 10 e PE 4 de 4 — e o que falta ali não é tela, é sala, agenda e histórico. O PV é
o caso oposto e interessante: 5 de 9 com alguma resposta, e nenhuma por inteiro, porque a
proveniência do CICLO existe e a de cada resposta ainda não.

> **A ressalva que se tem de dizer ao lado dos números.** «Respondida» é o que a tela MOSTRA;
> não é garantia de que mostra tudo. Medido hoje, ao aplicar a opção A: a aba «Instrumento»
> contava **74 das 113 marcas** do ciclo da Breu e dizia «todas as colunas declaradas receberam
> pelo menos uma marca» — as outras **39 (34%)** não caíam em coluna declarada (a folha declara
> por exercício e condição; o lançamento grava por item e por objetivo). A aba passou a
> **declará-las**, e a prova mede a invariante. É a regra geral: uma tabela que fecha com uma
> soma menor do que o registo mente por omissão.

## 1. As perguntas que respondemos — e com o quê

**respondida** = a resposta está inteira numa tela. **parcial** = a tela responde a uma parte, e a
coluna «o que falta» diz qual.

### CT — Continuidade — o que vem agora

| | a pergunta | veredicto | onde se responde hoje |
|:--|:--|:--|:--|
| **CT01** | Qual é a próxima aula deste ciclo: quando, com que marco e até quando se lança? | *parcial* | a porta do lançamento mostra a aula que falta; `ciclos.json` tem `data`, `marco` e `prazo` por aula — **falta**: não há página que diga «a próxima aula é…» como leitura |
| **CT02** | O que já foi dado, lançado, não dado e o que está em curso neste ciclo? | *parcial* | a lista «Aulas dadas» e o estado na porta do lançamento — **falta**: «não dada» e «em curso» não têm leitura própria |
| **CT03** | Que marcos do plano ainda não foram trabalhados? | **respondida** | página do professor, aba «Execução»: os três estados (com observação · sem observação · sem aula lançada) |
| **CT07** | Quais aulas do ciclo não foram dadas? | *parcial* | a aba «Execução» diz «sem aula lançada» por marco, e a lista «Aulas dadas» mostra as lançadas — **falta**: o estado derivado distingue `nao_dada` de `planejada`, mas a aba diz a MESMA frase para os dois — uma aula que ainda não chegou e uma que passou sem ser dada leem-se igual |
| **CT10** | De quem é este ciclo, e qual plano de ensino ele adota? | **respondida** | cabeçalho da página do professor (escola · professor · ciclo) e a aba «Planejamento» |

### AL — O percurso da aluna

| | a pergunta | veredicto | onde se responde hoje |
|:--|:--|:--|:--|
| **AL01** | O que já foi trabalhado com esta aluna? | **respondida** | página da aluna, «O que trabalhei»; página do professor, «Alunas» (o percurso de cada uma) |
| **AL02** | Em que aulas ela esteve e em que aulas faltou? | *parcial* | «O que trabalhei» lista as aulas em que ela esteve; o professor vê «aulas em que esteve» — **falta**: as faltas dela não se leem em página nenhuma (o dado tem `ausentes` por aula) |
| **AL03** | Onde a marca `parcial`/`nao` se repete para ela, em que aulas, desde quando? | **respondida** | página do professor, «Onde a dificuldade se repete» (aspecto · bloco · aulas) — **falta**: o «desde quando» é a primeira das aulas listadas, e não uma data de início |
| **AL04** | Onde a marca `ok` se repete para ela, e qual a distribuição da turma na mesma coluna? | *parcial* | «Onde o êxito se repete» — **falta**: a distribuição da TURMA na mesma coluna, ao lado do ponto dela |
| **AL05** | Qual era a linha de base declarada no PO, e onde o registro posterior a toca? | **respondida** | página da aluna, «Como estou» («Onde eu estava, e onde estou») e «A minha anamnese» |
| **AL06** | Como as observações se distribuíram no tempo? | *parcial* | «Onde eu estava, e onde estou» dá o primeiro e o último registo por aspecto — **falta**: a série completa (aula a aula) não se lê |
| **AL07** | Que ajustes o professor declarou (para ela ou para a turma) e em que aulas? | **respondida** | aba «Caderno» (o que decidi) e «Execução» (o que mudou em relação ao plano); `relatorio.ajustes` |
| **AL09** | Como o percurso dela se compara à turma? | *parcial* | os dois agrupamentos da aba «Alunas» (a turma por marca repetida) — **falta**: «o ponto dela contra a distribuição» da turma — é o que o catálogo pede, sem ordenar por mérito |
| **AL11** | Quem é o professor desta aluna agora, e em que turmas ela está? | **respondida** | a ficha da página da aluna («professor …») e o cabeçalho da página do professor |

### EN — O ensino: a proposta × o que aconteceu

| | a pergunta | veredicto | onde se responde hoje |
|:--|:--|:--|:--|
| **EN01** | A aula seguiu o plano declarado? Em que aulas não seguiu? | **respondida** | aba «Execução»: o selo «plano seguido / em parte / não seguido», aula a aula |
| **EN02** | O que o professor ajustou em tempo real, e em que aulas? | **respondida** | «Execução» («O que mudou em relação ao plano») e «Caderno» («O que decidi») |
| **EN03** | O que surpreendeu o professor, e em que aulas? | **respondida** | «Execução» e «Caderno» («O que me surpreendeu»), por aluna |
| **EN04** | A distribuição de volume planejada foi a executada? | *parcial* | «Planejamento» dá a proporção-alvo por bloco; «Execução» dá a duração executada — **falta**: as duas não se comparam em lado nenhum |
| **EN05** | Que objetivos têm e não têm observação registrada? | **respondida** | aba «Execução»: a cobertura dos marcos, com os três estados |
| **EN06** | Objetivos por contexto — matriz | *parcial* | a matriz da captura (bloco × coluna) existe como instrumento — **falta**: «objetivos por contexto» — o marco da aula contra o bloco — não se lê |

### OB — O instrumento (o PO)

| | a pergunta | veredicto | onde se responde hoje |
|:--|:--|:--|:--|
| **OB01** | Quais colunas do PO foram observáveis na sala e quais concentraram `nao_vi`/vazio? | **respondida** | aba «Instrumento»: colunas com marca, e «Onde o professor disse não vi» |
| **OB02** | Qual a distribuição de marcas por coluna no ciclo (`ok/parcial/nao/nao_vi/vazio`)? | **respondida** | aba «Instrumento»: a distribuição por coluna e por valor — com a ressalva medida das 39 marcas fora |
| **OB03** | Quais colunas nunca foram usadas em nenhuma aula? | **respondida** | aba «Instrumento»: «Colunas que nunca foram marcadas» |
| **OB05** | A régua da turma foi usada? Em que níveis os critérios ficaram? | **respondida** | «Instrumento» distribui as marcas por valor da régua; «Planejamento» diz qual é a régua |
| **OB09** | Quem escreveu este PO, e qual versão assinou? | *parcial* | a página da aula («Proveniência consolidada») diz por quem e quando — **falta**: «que versão assinou» não está escrito em documento nenhum |

### TR — A turma e a sala

| | a pergunta | veredicto | onde se responde hoje |
|:--|:--|:--|:--|
| **TR01** | Como esta turma foi organizada (dias, duração, volume por bloco, sequência)? | **respondida** | `plano.html` (frequência, duração, calendário, volume por bloco, sequência) e a aba «Planejamento» |
| **TR03** | Quantas aulas foram dadas, não dadas e lançadas nesta turma? | *parcial* | «Aulas dadas» conta as lançadas; o `ciclos.json` diz quantas são — **falta**: «dadas», «não dadas» e «lançadas» não se contam juntas em lado nenhum |
| **TR04** | Qual a taxa de presença por aula e por turma? | *parcial* | «Execução» dá os presentes de cada aula — **falta**: não há taxa por turma nem por período |
| **TR11** | Qual é o professor responsável desta turma, e desde quando? | **respondida** | a ficha do plano («Professor, turma e método») e o cabeçalho da página do professor — **falta**: o «desde quando» não se lê |

### PV — A proveniência do documento

| | a pergunta | veredicto | onde se responde hoje |
|:--|:--|:--|:--|
| **PV01** | Este documento mudou? Quando, e qual é o elo? | *parcial* | a âncora `.fipp` e o «Registo de proveniência» do plano — **falta**: «mudou? quando?» não se responde na tela — a âncora diz o elo, não a data |
| **PV03** | Que documentos compõem este ciclo e qual a âncora de cada um? | **respondida** | a página da aula («Proveniência consolidada») e o índice do ciclo (o plano, a notação, a harmonização, as referências) — **falta**: a âncora de CADA documento não é mostrada; a do ciclo é |
| **PV04** | Quem alterou e quando? | *parcial* | o registo do repositório (`REGISTRO-2026.md`) e o `git log` — **falta**: não está no produto: quem abre o pacote não vê quem alterou |
| **PV08** | Quem produziu, revisou ou assinou este documento? | *parcial* | o lançamento pede «Gerado por»; a página da aula diz por quem e quando — **falta**: «revisou» e «assinou» não são campos |
| **PV09** | Quem deu esta aula, e quem a lançou? | *parcial* | a data guarda `ajustado_por` e `lancado_em`; a página da aula diz a autoria do documento — **falta**: «quem deu a aula» não é campo — deduz-se do professor da turma |

### GE — A gestão da escola

| | a pergunta | veredicto | onde se responde hoje |
|:--|:--|:--|:--|
| **GE02** | Que professores, turmas e modalidades estão ativos? | **respondida** | Bastidores → Produção: Professores, Alunas, Salas e Turmas, com a modalidade |
| **GE05** | Que escolas existem, habilitadas, expurgadas? | **respondida** | o painel do dono: escolas vivas, apagadas e habilitadas (`/raiz/escolas`) |
| **GE06** | Qual o uso de IA por escola e ciclo? | *parcial* | o painel do dono mostra custo e volume por serviço e por mês — **falta**: não é por ciclo, e não é «uso de IA» no sentido do catálogo |
| **GE09** | Que professores atuam nesta escola, com que turmas e modalidades? | **respondida** | o painel dos professores (quem atua, em que escolas) e a lista de professores da escola — **falta**: as turmas de cada professor aparecem na ficha, não na lista |

## 2. As perguntas que não respondemos

**candidata** = o dado já está no registo e o que falta é a leitura (uma secção, uma linha, um
número). **não candidata** = falta modelo, campo ou histórico — e a última coluna diz o que
depende de você.

### CT — Continuidade — o que vem agora

| | a pergunta | candidata? | o que falta | o que depende de você |
|:--|:--|:--|:--|:--|
| **CT04** | O que ficou pendente do ciclo anterior? | não (falta o dado) | esta escola tem UM ciclo; sem o anterior não há pendência a medir | nada: é o dado que falta, não a decisão |
| **CT05** | Qual é o próximo ciclo e o que ele herda? | não | a «herança declarada» (nível, objetivo, turma, professor) não é campo | você decide se a abertura de um ciclo novo herda campos, e quais |
| **CT06** | Que decisão do plano mudou entre a versão anterior e a vigente, e por quê? | sim | existem `plano-aula-NN-anterior.json` por aula; falta a comparação lado a lado | — |
| **CT08** | O que está planejado para as próximas N aulas? | sim | o dado está em `ciclos.json` (aulas com estado); falta a leitura «as próximas N» | — |
| **CT09** | Como as aulas do ciclo se distribuem por estado e por mês? | sim | contagem por estado × mês, do `ciclos.json` e do registo | — |

### AL — O percurso da aluna

| | a pergunta | candidata? | o que falta | o que depende de você |
|:--|:--|:--|:--|:--|
| **AL08** | Em que proporção das aulas há `nao_vi` ou vazio para ela? | sim | o dado tem `nao_vi` e vazio por aluna; falta a razão (não-observação ÷ aulas com registo) | — |
| **AL10** | Que mudanças de turma, nível ou professor ela teve? | não | o histórico de turma/nível/professor por aluna não está no modelo | você decide se a aluna passa a ter vínculo com vigência (como o professor já tem) |

### EN — O ensino: a proposta × o que aconteceu

| | a pergunta | candidata? | o que falta | o que depende de você |
|:--|:--|:--|:--|:--|
| **EN07** | Em que contextos este elemento apareceu? | não | depende do vocabulário que liga o elemento ao contexto | é a decisão de vocabulário (L10) que você ainda tem de tomar |
| **EN08** | Componentes isolados × combinações | não | depende do mesmo vocabulário | a mesma decisão de vocabulário |
| **EN09** | Intervenções docentes e respostas observadas por ciclo | não | «intervenção docente» não é campo do lançamento | você decide se o lançamento passa a registar a intervenção (e com que lista fechada) |

### OB — O instrumento (o PO)

| | a pergunta | candidata? | o que falta | o que depende de você |
|:--|:--|:--|:--|:--|
| **OB04** | Que colunas do PO não têm correspondência na folha de captura (ou vice-versa)? | sim | o PO declara `sujeitos`; a folha declara colunas — a comparação não existe | — |
| **OB06** | Que observações se mostraram viáveis em quais condições (duração, presentes, `plano_seguido`)? | sim | duração, presentes e `plano_seguido` já estão por aula; falta cruzar com a coluna | — |
| **OB07** | O mesmo item, em ciclos diferentes, teve a mesma viabilidade? | não | precisa de dois ciclos com o mesmo item | nada: é o dado |
| **OB08** | O PO mudou entre ciclos? Que colunas entraram, saíram ou mudaram de nome? | não (falta o dado) | esta escola tem UM PO; sem o segundo não há «o que entrou e saiu» | nada: é o dado |

### TR — A turma e a sala

| | a pergunta | candidata? | o que falta | o que depende de você |
|:--|:--|:--|:--|:--|
| **TR02** | Que mudanças de ritmo a turma teve, e a partir de quando? | não | «mudança de ritmo» não é campo | você decide se o ritmo da sala passa a ter histórico |
| **TR05** | Quais salas foram usadas por esta turma, e em que aulas? | não | as salas não estão no modelo do ciclo | você decide se a sala entra no plano com nome próprio |
| **TR06** | Que eventos ocuparam a sala e podem ter afetado a aula? | não | não há eventos de sala | você decide se o sistema guarda eventos que ocupam a sala |
| **TR07** | Distribuição entre o nível atual e o nível seguinte | não | nível atual × nível seguinte não está no modelo | você decide se o nível da turma passa a ser um campo com sequência |
| **TR08** | Como duas turmas do mesmo nível se organizaram de forma diferente (dias, duração, volume)? | não | comparar duas turmas do mesmo nível pede o nível como campo | a mesma decisão do TR07 |
| **TR09** | Quantas horas-aula cada sala recebeu no período? | não | horas-aula por sala pede a sala e o horário | a mesma decisão do TR05 |
| **TR10** | Quando a sala ficou ociosa no período letivo? | não | ociosidade da sala pede a agenda da sala | a mesma decisão do TR05 |
| **TR12** | Qual turma ocupa esta sala em cada horário, e com que professor? | não | a ocupação da sala por horário pede a agenda | a mesma decisão do TR05 |
| **TR13** | Onde está este professor: que turmas, salas e horários? | não | turmas, salas e horários de um professor | a mesma decisão do TR05 |
| **TR14** | Qual é a capacidade da sala vs. a ocupação real? | não | capacidade da sala não é campo | a mesma decisão do TR05, e a capacidade |

### PE — A permanência

| | a pergunta | candidata? | o que falta | o que depende de você |
|:--|:--|:--|:--|:--|
| **PE01** | Quando esta aluna apareceu pela primeira vez, em que turmas e ciclos, e até quando tem registro? | sim | a data da anamnese existe; a «primeira aparição» e o «até quando» não se leem | — |
| **PE02** | O que mudou no registro dela nos meses anteriores à última aparição? | não | precisa de série temporal com meses anteriores | nada: é o dado |
| **PE04** | Quantas alunas deixaram de ter registro por ciclo/turma, e em que ponto do ciclo? | não | saídas de aluna não são campo | você decide se a saída da aluna passa a ser declarada |
| **PE05** | Que aulas ela não frequentou no período final do registro? | sim | o dado tem `ausentes` por aula; falta a leitura do período final | — |

### PV — A proveniência do documento

| | a pergunta | candidata? | o que falta | o que depende de você |
|:--|:--|:--|:--|:--|
| **PV02** | A versão citada numa resposta é a que está no ar? | não | a versão no ar não é comparada com a citada | você decide se o documento passa a citar a sua versão |
| **PV05** | O plano foi reescrito depois de a aula ser dada? | sim | existem `plano-aula-NN-anterior.json`; falta comparar com o plano vigente e com a data da aula | — |
| **PV06** | Esta resposta aponta para qual versão do plano e qual aula? | não | pede a versão dentro da resposta | a mesma decisão do PV02 |
| **PV07** | Em que ordem os documentos de um ciclo foram criados, e por quem? | sim | os artefactos têm `criado_em`; falta a ordem como leitura | — |

### GE — A gestão da escola

| | a pergunta | candidata? | o que falta | o que depende de você |
|:--|:--|:--|:--|:--|
| **GE01** | Quantos ciclos a escola tem, ativos e encerrados? | sim | `ciclos.json` lista os ciclos da escola; falta a leitura (ativos e encerrados) | — |
| **GE03** | Qual a carga semanal por professor, turma e sala? | sim (em parte) | as salas têm dias e duração; falta somar a carga por professor | — |
| **GE04** | Que documentos faltam para o ciclo fechar (PO, harmonização, captura)? | sim | o pacote sabe que artefactos existem; falta a lista do que falta para fechar | — |
| **GE07** | Qual a linha do tempo da escola: ciclos, entradas e saídas de professor, mudanças de PO? | não | linha do tempo da escola (entradas e saídas, mudanças de PO) | você decide se a escola passa a ter esses eventos registados |
| **GE08** | O que mudou na escola entre dois anos (professores, turmas, modalidades, PO)? | não | comparação entre anos | a mesma decisão do GE07 |
| **GE10** | Como evoluiu o uso do sistema por esta escola: quantos ciclos foram abertos, quantos lançamentos foram feitos, e em que período? | não | pede a série de aberturas e lançamentos por período | você decide se o produto passa a medir o próprio uso |

## 3. O que está à espera de uma decisão sua

As decisões repetem-se, e são **seis** — por quantas perguntas destravam.

**1. A sala, com nome, agenda e capacidade** — `TR05`, `TR06`, `TR08`, `TR09`, `TR10`, `TR12`, `TR13`, `TR14`, `TR07`

As perguntas de TR que ficam fora pedem a sala (quais, quando, quantas horas, ocupação, capacidade) e o nível como campo com sequência. Hoje o ciclo declara a turma e o horário, e não a sala como entidade do ciclo.

**2. O vocabulário que liga o elemento ao contexto** — `EN07`, `EN08`

É a decisão de vocabulário (L10) que o próprio catálogo marca como pendente: sem ela, «em que contextos este elemento apareceu» não tem resposta, porque «contexto» não é uma chave estável no registo.

**3. A intervenção docente como campo** — `EN09`

O lançamento não pergunta o que o professor fez em resposta ao que viu. É um campo novo (com lista fechada, senão vira prosa livre), e é a única das dezenove de EN que não sai de dado existente.

**4. O histórico: mais ciclos, mais POs, versões** — `CT04`, `CT05`, `OB07`, `OB08`, `PE02`, `PE04`

Metade é o dado que ainda não existe (esta escola tem um ciclo e um PO); a outra metade é decisão: o ciclo novo herda o quê, e a saída de uma aluna passa a ser declarada?

**5. A versão dentro do documento** — `PV02`, `PV06`

Para responder «a versão citada é a que está no ar» e «esta resposta aponta para que versão», o documento tem de citar a própria versão. Hoje a âncora encadeia o ciclo, e não cada resposta.

**6. A linha do tempo da escola e o uso do sistema** — `GE07`, `GE08`, `GE10`

Entradas e saídas de professor, mudanças de PO, ciclos abertos e lançamentos por período: o produto não mede o próprio uso, e é isso que estas três pedem.

## 4. As candidatas — o que se fecha sem decisão nenhuma

Estas **não esperam por você**: o dado está no registo, e o que falta é uma leitura.

| | a pergunta | o que falta | onde entraria |
|:--|:--|:--|:--|
| **CT06** | Que decisão do plano mudou entre a versão anterior e a vigente, e por quê? | existem `plano-aula-NN-anterior.json` por aula; falta a comparação lado a lado | aba «Planejamento», ao lado do marco: «o que mudou desde a versão anterior» |
| **CT08** | O que está planejado para as próximas N aulas? | o dado está em `ciclos.json` (aulas com estado); falta a leitura «as próximas N» | aba «Execução»: as próximas N aulas, com marco e prazo |
| **CT09** | Como as aulas do ciclo se distribuem por estado e por mês? | contagem por estado × mês, do `ciclos.json` e do registo | aba «Execução»: a contagem por estado × mês |
| **AL08** | Em que proporção das aulas há `nao_vi` ou vazio para ela? | o dado tem `nao_vi` e vazio por aluna; falta a razão (não-observação ÷ aulas com registo) | aba «Alunas», no percurso: a razão de não-observação dela |
| **OB04** | Que colunas do PO não têm correspondência na folha de captura (ou vice-versa)? | o PO declara `sujeitos`; a folha declara colunas — a comparação não existe | aba «Instrumento»: o que o PO declara e a folha não tem (e o contrário) |
| **OB06** | Que observações se mostraram viáveis em quais condições (duração, presentes, `plano_seguido`)? | duração, presentes e `plano_seguido` já estão por aula; falta cruzar com a coluna | aba «Instrumento»: a coluna × as condições da aula |
| **PE01** | Quando esta aluna apareceu pela primeira vez, em que turmas e ciclos, e até quando tem registro? | a data da anamnese existe; a «primeira aparição» e o «até quando» não se leem | aba «Alunas»: a primeira aparição e o último registo |
| **PE05** | Que aulas ela não frequentou no período final do registro? | o dado tem `ausentes` por aula; falta a leitura do período final | aba «Alunas»: as aulas que ela não frequentou no fim |
| **PV05** | O plano foi reescrito depois de a aula ser dada? | existem `plano-aula-NN-anterior.json`; falta comparar com o plano vigente e com a data da aula | aba «Caderno»: «o plano foi reescrito depois desta aula» |
| **PV07** | Em que ordem os documentos de um ciclo foram criados, e por quem? | os artefactos têm `criado_em`; falta a ordem como leitura | o índice do ciclo: a ordem de criação dos documentos |
| **GE01** | Quantos ciclos a escola tem, ativos e encerrados? | `ciclos.json` lista os ciclos da escola; falta a leitura (ativos e encerrados) | Bastidores → Produção: os ciclos, ativos e encerrados |
| **GE03** | Qual a carga semanal por professor, turma e sala? | as salas têm dias e duração; falta somar a carga por professor | Bastidores → Produção: a carga semanal por professor |
| **GE04** | Que documentos faltam para o ciclo fechar (PO, harmonização, captura)? | o pacote sabe que artefactos existem; falta a lista do que falta para fechar | Bastidores → Produção: o que falta para o ciclo fechar |

> **Uma nota de honestidade sobre esta lista.** Ela não promete que cada candidata seja
> barata: «a sala com agenda» fecha cinco de uma vez, e «a versão dentro do documento» muda o
> que o documento é. O que ela garante é o que interessa para decidir: **nenhuma delas pede um
> dado que o registo não tenha.**

## 5. O que este relatório não é

- **não é uma promessa de produto** — é a fotografia de hoje, pergunta a pergunta, com a tela
  onde a resposta se lê. Uma pergunta «respondida» cujo dado piore continua a ser um defeito a
  corrigir, e não um item fechado;
- **não substitui o §4.5** do `PLANO-DOS-RELATORIOS.md`: lá está a ligação **aba → família de
  perguntas** (o desenho); aqui está a ligação **pergunta → tela** (o que existe);
- **não julga a qualidade** de nenhuma resposta: se a tela mostra a coisa certa com a régua
  certa é matéria de auditoria (`ciclo-auditor`), e não desta contagem.

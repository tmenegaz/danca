# Planejamento de frentes — Sistema Lastro

> **Resumo (para o HANDOFF):** o mapa de evolução do **Sistema Lastro** (o nome comercial do
> produto; `Projeto Ciclo` segue como o nome do protótipo e deste repositório). Diagnóstico do
> que existe hoje — as três fontes, o envelope, as famílias de chave, os identificadores, os
> relacionamentos, os índices, o versionamento e o comercial — e **dezassete frentes** com objetivo,
> lacunas, dependências, entregas, critérios verificáveis, riscos e prioridade. Nada foi
> implementado: este documento é o mapa, não a obra.
>
> **Escopo.** Este documento é do **Projeto Ciclo** — a memória da aula dada, **protótipo
> testado no universo da dança** (não é agnóstico: o projeto agnóstico será criado a partir
> dele). O nome comercial do produto é o **Sistema Lastro**; o **FIPP não é implementado
> aqui** — a âncora deste repositório é uma âncora de proveniência encadeada
> (`tools/hash-ciclo.sh` → `.fipp`), **aproximação** do framework, que pertence ao projeto de
> mestrado, em outro diretório. Onde este documento disser «proveniência», entenda-se essa
> âncora.

> **Como este documento foi produzido.** Leitura do repositório e **medição do que está no ar**
> — o KV de produção foi **listado e lido** (somente leitura), os `wrangler.*.jsonc` foram
> comparados, e cada afirmação traz o caminho `arquivo:linha` ou a chave medida. **Nenhuma
> linha de código de produto foi alterada** para escrevê-lo. Onde a evidência não fecha, está
> escrito «não verificado» — não preenchido por dedução. As duas descrições de frente que
> originaram este mapa são o **texto 1** (integridade dos dados, indexação semântica e
> proveniência documental) e o **texto 2** (consultas pedagógicas, cruzamento de dados e
> organização comercial dos planos).
>
> **Revisão de 15/10/2026 — contra os textos autoritativos.** Os dois textos foram recebidos
> como **arquivo** (e conferidos: **byte a byte idênticos** ao que já servira de base), e cada
> requisito foi reconferido um a um contra este documento. A conferência encontrou **quatro
> lacunas** — e o documento foi completado: **§2.10** (as quatro categorias — *existe · existe
> parcialmente · não existe · precisa de decisão* —, que **os dois** textos exigem por palavras
> próprias no seu último parágrafo), **§2.11** (as seis operações do «Gerar PO», classificadas —
> pedidas pelo texto 1 §2), **§7** (as oito perguntas do catálogo, uma a uma, com o dado
> existente e a classe) e **§8** (a matriz de cobertura: cada requisito dos dois textos e onde é
> respondido). Da conferência saiu também o achado **C10** e a frente **L10** (§3, §4): quatro
> dos conceitos com que o texto 2 formula as perguntas **não existem** no modelo de dados.
>
> **Incorporação de 15/10/2026 — a frente L11.** O dono do produto entregou um **rascunho** da
> frente «A porta paga» (cobrança, verificação e liberação de escolas) e pediu que ele fosse
> auditado contra o repositório e incorporado como **L11**. O rascunho foi reconferido item por
> item: o que ele afirma sobre o código foi **medido** (§L11, «Situação atual»), o que ele supõe
> sobre o provedor foi **conferido na documentação pública** (§L11, matriz do provedor) e o que
> não se confirmou ficou declarado como pendente. **Uma afirmação do rascunho não se confirmou no
> código** — ele descreve um «acesso público sem autenticação administrativa» que **não existe**
> (§C11): hoje a raiz inteira está atrás de senha. Isso muda o ponto de partida da frente, e está
> registado como contradição, não corrigido em silêncio. Nasceu também **C11** (§3). Nenhuma linha
> de código de produto foi alterada.
>
> **Reconferência de 15/10/2026 (mesmo dia) — a credencial do provedor.** Voltando à documentação
> de Checkout para responder «é isto o que a cobrança precisa para informar o pagamento?», três
> factos novos ficaram **medidos** e entram na frente: a unidade de `amount` é **centavos**
> (documentado, com as palavras da própria página); a API **não** documenta e **não** exige
> credencial de transporte — `POST /links` sem identificação nenhuma responde **400** de validação,
> não 401/403; e o **cadastro** público cria a **conta** (com o `handle`), sem emitir chave. O
> conjunto está em §L11, «A credencial» — e acrescentou ao desenho a regra de tratar o `handle`
> como **segredo operacional**. Também aqui nenhuma linha de código de produto foi alterada.
>
> **Incorporação de 16/10/2026 — a estratégia comercial e o modelo manual.** O dono do produto
> entregou a **estratégia comercial e de pagamento** (três meses gratuitos do plano Básico sem
> cartão; contratação por Pix com **conciliação manual** do administrador; a InfinitePay como
> **caminho futuro**, não como dependência da primeira versão) e pediu que ela fosse incorporada
> ao planeamento, **sem implementar**. Ela **muda o modelo de operação da L11** — que tinha sido
> desenhada sobre um provedor automatizado — e acrescenta uma frente nova, **L12 — a jornada
> comercial**, para o que é oferta e comunicação em vez de cobrança. As **contradições** que a
> conferência encontrou estão registadas em **§3 (C12, C13, C14)** e **não foram resolvidas por
> dedução**. O que a incorporação tocou, além da L11 e da L12: o **§2.9** (a varredura que mostra
> que a «regra dos 30 dias» **não existe** neste repositório), o **§2.10** (C12–C14 entram em
> «precisa de decisão»), o **§4** (o quadro-resumo passa a doze frentes), o **§5** (L12 na camada 5),
> o **§8** (a terceira matriz de cobertura) e o **§9** (as perguntas que ficaram abertas).
> Nenhuma linha de código de produto foi alterada — e nenhuma será nesta etapa.
>
> **Registo de 16/10/2026 — a identidade visual como escolha do usuário.** O dono do produto
> explorou **seis direções de paleta**, cada uma com variante **clara** e **noturna**, e pediu que
> o estudo fosse **documentado** — a identidade vigente (bordô e ouro) **não muda**, e nada de
> código se escreve nesta rodada. Entra a frente **L13 — a identidade visual como escolha**, com o
> catálogo das doze combinações, os requisitos da implementação futura, os critérios de
> acessibilidade e **uma pergunta que o modelo de acesso não responde** (a preferência é de quem?).
> O contrato da identidade é o `IDENTIDADE-VISUAL.md`, que ganhou o catálogo e a funcionalidade
> futura; aqui registam-se a frente, as dependências e a decisão pendente. O quadro-resumo passa a
> **treze** frentes (§4), a sequência ganha a **camada 6 — a forma** (§5), a §8 ganha a quarta
> matriz de cobertura e a §9 acolhe **C15**. Nenhuma linha de código de produto foi alterada.
>
> **Incorporação de 16/10/2026 — a cobrança Pix por arquivo.** O dono do produto entregou uma
> **proposta operacional** de cobrança que **dispensa, na primeira versão, a integração bancária**:
> ele gera a cobrança na **área Pix do banco** da conta de pessoa jurídica — com QR Code, Pix copia
> e cola, chave e compartilhamento —, **descreve** nela o identificador da escola ou do professor
> (o **slug**), e o material resultante é **organizado por arquivo** e conciliado **à mão**. A
> proposta **não substitui** a conciliação manual que a L11 já contemplava: **complementa-a**,
> dizendo **como** o material chega, **onde** é guardado e **o que** a confirmação humana precisa
> garantir. Entrou na **§L11**, como subsecção — o ponto de menor duplicação —, datada e marcada
> como **proposta futura**. Nasceu **uma** contradição nova, **C16** (*onde vive o **material** de
> cobrança, e o que dele é público*), **distinta** de **C11** (*onde vive o **estado** comercial*):
> material não é estado, e a proposta **não** pode virar um segundo controle de pagamentos. O
> **§2.10** acolhe C16, o **§4** nomeia-a na linha da L11 e o **§9** ganha a lista do que esta
> rodada **não** decidiu. Nenhuma linha de código de produto foi alterada — e **nada** da proposta
> foi implementado.
>
> **Registo de 16/10/2026 — as lacunas de fundação.** Uma **avaliação do dono do produto** (sobre a
> proposta comercial e o catálogo de identidades) apontou três ausências que este documento
> **media**, mas **não elevava a decisão**: o **papel de administrador** do Sistema Lastro —
> invocado pela L11 (a confirmação de pagamento) e pela L12 (o e-mail) e **inexistente** (§L12,
> situação atual); o **`pagante` que significa duas coisas** (a trava de expurgo do andaime, §2.9, e
> o estado comercial da L12); e a **natureza da L13** — **escolha de quem já é usuário** (*A*) ou
> **instrumento de aquisição** (*B*), e, com ela, a pergunta de **quando** a paleta se escolhe (na
> contratação ou dentro do sistema). Nasceram **C17** e **C18**, e a **C15** ganhou uma **quarta
> dimensão** («quando», e para quê) — sem que nenhum dos três seja decidido por dedução. O
> **§2.10** acolhe C17 e C18, o **§4** nomeia-as nas linhas da L11 e da L12, e o **§9** ganha a
> lista do que esta rodada **não** decidiu. Nenhuma linha de código de produto foi alterada — e
> **nada** foi implementado.
>
> **Registo de 02/11/2026 — os três aspectos macro, e a musicalidade que não se pergunta.** A
> pesquisadora declarou o eixo que qualquer modalidade tem de ter — **força e flexibilidade**, o
> **elemento da técnica/código** e a **poiésis** —, e a declaração tem duas consequências neste
> documento. A primeira é uma **contradição nova**, a **C20**: a **Regra 4** pede «pré-requisitos de
> força e flexibilidade» e o campo que a alimenta é «**Condições do espaço**», que é outra coisa (o
> piso, a barra, o espelho); e a força e a flexibilidade **existem** — na **anamnese**, e desde
> 02/11/2026 chegam ao **ponto de partida** do PO com os quinze campos que ela escolheu. A segunda é
> de **taxonomia**: se os três aspectos são o que se observa, eles são os **eixos das dimensões** —
> hoje só «Técnica» o é —, e isso toca a **L1**, a **L10** e a ligação bloco ↔ dimensão (**P1**), onde
> um eixo a mais é uma dimensão a mais a ligar.
>
> No mesmo dia ficou assente, pela terceira vez e agora por escrito no código, que a **musicalidade
> não se pergunta**: o professor decide-a no **verbete** (a grade de contagens, por música) e no
> **plano** (os tempos e o compasso), e o documento da aula **consolida** — o pulso é a contagem, o
> acento é o tempo do compasso em que ela cai, a frase é o exercício inteiro sobre a música. É a mesma
> família da decisão 31 já registada no `ESTADO-ATUAL` («o que a sequência já responde não se escreve
> outra vez»), e é o princípio que o §L1 tem de respeitar: **um campo por dado, e o dado no sítio onde
> se decide**. Nenhuma linha de código de produto foi alterada nesta rodada de planeamento.

> **Registo de 17/11/2026 — a auditoria dos workflows, e o minuto que virou unidade comercial.** A
> unidade de cobrança passou a ser **a aula processada** (franquias de 100 / 300 / 800 por mês, a
> R$ 69,90 / 99,90 / 139,90), e com ela a pergunta deixou de ser «quantos professores e alunas cabem»
> para ser «quantas aulas cabem». O §L9f responde com medição e não com estimativa: **uma aula
> custa um minuto facturado** (1 job, 14 s, medido em quatro execuções), a **consolidação dos
> workflows reduziu 65,4%** do custo do mesmo trabalho (4,51 → 1,56 min/push), e o modelo
> `jobs × ⌈s/60⌉` **reproduz a fatura do GitHub com 3,5% de erro** nas dez linhas diárias em que foi
> conferido. A fatura de novembro gastou **1.965 dos 2.000 minutos em 17 dias** — e o achado que
> reordena a conta é que **o maior consumidor é o desenvolvimento do produto (522 min/mês), não as
> escolas**. A projecção caiu de 193% para **67% da cota**, a capacidade é de **1.478 aulas/mês**, e
> o gatilho de migração é a **projecção acima de 2.000 min** — porque o que dói não é o preço do
> minuto (R$ 0,033, contra R$ 0,175 a 0,699 de receita por aula) e sim o **bloqueio das execuções**,
> que faz o lançamento da professora falhar em silêncio. Nasceu **C24** (o mínimo de uso declarado de
> 5 aulas/dia = 110/mês contra a franquia de 100 do plano de entrada) — **e a proprietária fechou-a no
> mesmo dia**: as 5/dia são de uma escola **no tamanho máximo**, e uma escola do Básico lança ~13/mês,
> logo 100 é folgado. Fechá-la abriu a **C25** (a mesma escola máxima aparece com 110 e com 440
> aulas/mês, um factor de 4 na capacidade) — **e a C25 foi resolvida no mesmo dia**: conta-se **440**,
> por prudência. E a **regra das extensões foi corrigida por ela**: não é
> um piso de R$ 0,15 — é que **o preço da aula da extensão seja maior do que o preço da aula do plano
> de cima**, o que põe o preço em R$ 0,50/aula (e não nos R$ 0,20 que eu propunha, abaixo da fronteira
> dos R$ 0,333) e faz do preço da extensão um **comando** — ele escolhe **onde a migração acontece**
> (às 160 aulas do Básico, às 380 do Intermediário) — e não um custo a minimizar. A prova fixa as duas
> coisas e **reprova** a minha proposta anterior. Nenhuma linha de código de produto foi alterada — a
> auditoria é leitura da API, da fatura e dos workflows.

> **Registo de 17/11/2026 — o ADITIVO COMERCIAL entra no documento.** O aditivo que declara a
> **aula processada** como unidade de contratação — franquias de 100 / 300 / 800, renovação mensal
> **não cumulativa**, ensaios e oficinas contando igual, professores e alunos como **custo interno
> medido e não limite comercial**, downgrade sem apagar dados, extensões de +20 / +50 / +100 e a regra
> de que **o plano superior tem de ser mais vantajoso por aula** — estava escrito **fora** do
> documento (numa cópia em `tools/`), e o §L9f da auditoria já o citava como ausente. Passa a ser o
> **§ADITIVO COMERCIAL**, no fim, **verbatim**: o texto é dela, e traduzi-lo perdê-lo-ia. Ele
> **substitui, para o desenho da oferta**, as capacidades por professores e alunas dos §L8, §L9b e
> §L9c — e essas passagens **ficam** como histórico das medições que trouxeram até aqui. O
> `biblioteca/comercial/planos.json` continua com a matriz **antiga** (1/10 · 3/40 · 6/90), que é o
> que o produto cobra hoje: a distância entre o aditivo e o dado é a obra que a L8 tem pela frente.

> **Registo de 11/12/2026 — o ADITIVO COMERCIAL II retifica uma metade do primeiro.** A proprietária
> decidiu que entra uma **cobrança por aluno** vinculada aos planos (R$ 9,90 · 7,90 · 5,90 por aluno
> ativo, somados à base e aos pacotes), «de forma que a escola seja recompensada conforme cresce e
> cadastra mais alunos». O §ADITIVO §2 de 17/11 proibia usar professores e alunos **para calcular a
> mensalidade**; essa metade fica **retificada**, e a outra metade — «nem para bloquear a escola por
> ter mais pessoas cadastradas» — fica **de pé, sem excepção**. O texto completo, os números e o que
> ainda não está decidido (o pró-rata do mês, o custo marginal de uma ficha, o ponto de viragem da
> migração) estão no **§ADITIVO COMERCIAL II**, no fim. O catálogo passa a ter `porAluno` por degrau.

> **Registo de 11/12/2026 — o ADITIVO COMERCIAL III abre a porta do lado da escola (o repasse).** No
> mesmo dia, e como consequência do anterior: se cada aluno passa a **custar** à escola, a escola tem
> interesse em **esconder** os graduados — que é exactamente o medo que o aditivo de 17/11 tinha. O
> §ADITIVO COMERCIAL III dá-lhe a volta: a escola passa a poder **vender o acesso à família** até um
> **tecto de R$ 29,90 por aluno ativo**, e cada aluno novo deixa de ser custo para ser margem de até
> R$ 24,00. Três regras: o tecto é **um só** nos três degraus; **não há cobrança por uso** (nem por
> relatório, nem por consulta); e o tecto é **do lado da escola** — a receita da proprietária continua
> a ser só `porAluno`. O valor é **proposta dela, não medição** (não há neste repositório nenhum dado
> de quanto uma escola cobra a uma família), e o que ainda não está decidido — a linha na página da
> família, os irmãos, e a cobrança pela própria plataforma — está no **§ADITIVO COMERCIAL III §3**. A
> simulação, com os cenários que já estavam documentados, está no `CUSTO-DOS-FLUXOS` §10.5.2.

---

## 1. O nome e o que ele designa

O produto tem nome comercial próprio; o repositório continua a ser o **Projeto Ciclo** — o
protótipo a partir do qual o produto se constrói. Os dois convivem, e a convivência é
declarada (não é renomeação silenciosa):

| Nível | Forma | Quando usar |
|:--|:--|:--|
| Marca curta | **Lastro** | onde o contexto já é o produto (interface, ícone, assinatura) |
| Sistema | **Sistema Lastro** | o sistema como um todo (documentação, contrato, apresentação) |
| Solução | **Plataforma Lastro** | quando se fala da solução tecnológica (infraestrutura, integração) |
| Descrição | **Lastro — Sistema de Memória e Observabilidade Pedagógica em Dança** | documentos técnicos e apresentações — **proposta** de denominação descritiva, **não** um subtítulo confirmado |

**O conceito central, que nenhuma frente pode contrariar:** o Lastro **registra e organiza
evidências para apoiar a reflexão pedagógica; não substitui o professor nem toma decisões sobre
o aluno.** Toda frente abaixo tem um critério que reprova a solução que cruze essa linha.

---

## 2. Estado atual — inventário com evidência

### 2.1 O que existe, em peças

| Peça | Onde | O que é |
|:--|:--|:--|
| Fontes de verdade | `professores/*/ciclos/*.md`, `*.conf`, `*.json` | Markdown/JSON/`.conf` versionados no Git |
| Contrato de cada artefato | `ciclo-XX-{schema,po-schema,plano-schema,aula-schema,captura-schema}.json` | JSON Schema versionado (P-08) |
| Recipiente da elicitação | `porta/envelope/elicitacao-schema.json` | o **envelope** — versão `1.3.0`, `additionalProperties: false` no topo |
| Conteúdo dos formulários | `porta/conteudo/anamnese.json`, `porta/plano/conteudo/plano.json`, `porta/po/conteudo/po.json` | os nós respondíveis (o que a porta serve) |
| Motor (lógica pura) | `motor/nucleo/*` | `porta.js`, `elicitar.js`, `derivar-*.js`, `chaves.js`, `lancamento.js`, `ia.js` — sem IO |
| Adaptadores | `motor/adaptadores/{node,cloudflare}.js` | o contrato de 6 verbos (`ler/guardar/anexar/listar/existe/apagar`) |
| Servidor (rotas) | `motor/servidor/rotas.js` | **as rotas da porta, declaradas uma vez** |
| Painel da direção | `motor/servidor/bastidores.js` | a Produção (alunas, professores, turmas, vocabulário, curadoria) |
| Escritores (write-back) | `motor/servidor/escrever-{po,plano,ciclo}.js` | GitHub Contents API → fonte no repositório |
| Cofre de runtime | KV `PADD_KV` | envelopes, anamnese cifrada, lançamentos, bastidores, registro de custo |
| Gerador + validadores | `tools/gerar-ciclo.sh`, `tools/validar-*-ciclo.js`, `tools/check-pacote.js` | build (pandoc/pdflatex) e validação |
| Âncora | `tools/hash-ciclo.sh` → `ciclo-XX-<escola>.fipp` | SHA-256 encadeado (`parentHash`) |
| Índice por escola | `escola/<escola>/indice.json` | inventário do que a escola tem + log de expurgo |
| Andaime de habilitação | `raiz/escolas-habilitadas.json` | `{escola: {habilitada, desde?, pagante?, kv?}}` |

### 2.2 As três fontes, o envelope e os 111 nós

Medido hoje com `porta.mapa(conteudo)` (o próprio código que serve o formulário):

| Formulário | Nós respondíveis | Obrigatórios | Conteúdo |
|:--|--:|--:|:--|
| Anamnese | **53** | 49 | `porta/conteudo/anamnese.json` |
| Plano de ensino | **25** | 14 | `porta/plano/conteudo/plano.json` |
| Plano de Observação (PO) | **33** | 19 | `porta/po/conteudo/po.json` |
| **Total** | **111** | 82 | — |

As **formas de pergunta** hoje suportadas (contagem de nós que as usam): 101 são campo de texto
simples/valor escalar; 2 são **tabela** (grelha), 2 são **porMarco** (matriz objetivo × bloco),
e há 1 de cada: **medida**, **data**, **periodicidade**, **registro**, **escala**, **lista**;
5 são **múltipla escolha**, 7 têm **linha aberta**, 5 são **de contexto** (`deContexto`), 4 vêm
**da turma** (`daTurma`), 1 vem **da curadoria** (`daCuradoria`).

> **Contradição a registrar (C6).** `FRENTES.md:66-69` (laudo L4, de 12/10) declara
> «Plano de ensino **26** / PO **~35**». O medido hoje é **25** e **33** — o nó 17 saiu do
> plano (14/10) e os módulos condicionais mudaram a contagem do PO. O laudo **não foi
> corrigido aqui** (não é o objeto deste documento): fica registado para o próximo elo.

### 2.3 Onde o dado vive hoje — as famílias de chave, lidas do KV em produção

Listagem real (`npx wrangler kv key list --remote`), namespace **partilhado**
(`2ee331c7a5bc446ca86c8f2cb039ec16`, o que o `tools/criar-escola.sh:434-437` grava para toda
escola nova):

| Chave | Família | Quem escreve | Quem lê |
|:--|:--|:--|:--|
| `barra/envelope/anamnese-20261014-0035.json` | envelope (namespaçado pelo adaptador) | `motor/nucleo/porta.js:351-358` | a porta (`lerEnvelope`, `anamneses`, `planos`, `vinculos*`) |
| `barra/leticia/01/anamnese/anamnese-20261014-0035` | cofre da anamnese (cifrado) | `motor/nucleo/cofre.js:128` | `GET /api/anamnese` (`rotas.js:271`) |
| `bastidores/barra/{alunas,professores,turmas,vocabulario,curadorias,turma-conteudos}` | Produção | `motor/servidor/bastidores.js` | a própria Produção e a porta (`daTurma`, `daCuradoria`) |
| `diaghilev/fokini/01-2026-10-05T1453/{ciclo-01-…-dados-….json,ciclos.json}` | **lançamento** | `motor/nucleo/lancamento.js:92` | **ninguém** (ver C1) |
| `ia-registro/<AAAA-MM>.jsonl` | registro de custo da IA (um ficheiro por mês, desde 13/11/2026) | `motor/nucleo/registro-de-custo.js` · `motor/servidor/rotas.js` | **ninguém** (ver C7) |

No namespace **da Maria** (`f1d475e179954f17accb7bedb59de53f`, ligado por
`wrangler.maria.jsonc:32`) foram medidos **três envelopes de 12/10** —
`envelope/anamnese-20261012-1149.json`, `envelope/plano-20261012-1225.json`,
`envelope/po-20261012-1938.json` — **sem o prefixo da escola** (ver C2).

### 2.4 Identificadores — o que é estável e o que não é

Esta é a medição que sustenta a frente L2. Cada caso é dado real, não exemplo.

| Entidade | Identificador hoje | Onde | Estável? |
|:--|:--|:--|:--|
| Escola | slug (pasta, `ESCOLA_SLUG`, subdomínio) | `professores/*/ciclos/ciclo-XX-<escola>.conf` | **sim** |
| Ciclo | `"01"` (string, 2 dígitos) | `.conf`, YAML dos `.md`, chaves do KV | **sim** |
| Turma | `id` slug — ex. `bale-nivel-1` | `bastidores/<escola>/turmas` | **sim** |
| Termo do vocabulário | `id` slug — ex. `plie` | `bastidores/<escola>/vocabulario` | **sim** |
| Relação turma ↔ termo | chaveada por **id dos dois** | `bastidores/<escola>/turma-conteudos` | **sim** (é o bom exemplo) |
| **Aluna** | **o apelido, e nada mais** — `["Vavá"]` | `bastidores/<escola>/alunas` | **não** |
| **Professor** | `{nome, sal, hash}` — o **slug é derivado do nome** por `slugificar(p.nome)` | `bastidores.js:964-970` | **não** |
| **Curadoria → turma** | **o nome de exibição** — `turmas: ["Balé Nível 1"]` | `bastidores/<escola>/curadorias` | **não** |
| Curadoria → aluna / repertório | o apelido / o nome do passo | idem | **não** |
| Coluna da folha de captura | `chave` curta e estável, declarada | `ciclo-XX-captura-schema.json` → `_declaracao.porVariante.<v>.blocos.<t>.colunas.<rótulo>` | **sim** |
| Nó do formulário | `id` no conteúdo (ex. `contexto-frequencia`) | `porta/**/conteudo/*.json` | **sim** |
| Aula | `n` (`"01"`) no índice do ciclo | `ciclos.json` do pacote | **sim** |
| Vínculo aula ↔ marco do plano | **o TEXTO do marco** | `ciclos.json` → `aulas[].marco` | **não** (ver C4) |

**O precedente que resolve o problema existe, e é de uma só camada.** O
`ciclo-XX-captura-schema.json` já declara, por variante, o par **rótulo ↔ chave ↔ tipo** de cada
coluna, e o próprio arquivo diz por quê: *«A folha continua sendo a fonte dos RÓTULOS; esta
declaração é a autoridade sobre as CHAVES e os TIPOS»* (`_declaracao._nota`) — com as chaves
«escolhidas CURTAS e ESTÁVEIS». Ou seja: o mecanismo que a frente L1 pede **existe para a folha
de captura** e **não existe para os 111 nós** dos três formulários, cujo destino a jusante é o
`id` do nó (bom) mas cuja **chave no documento derivado é derivada do rótulo visível**
(`chaveDaColuna` em `tools/lib-extracao-md.js` — `Escola / espaço` → `escolaEspaco`).

### 2.5 Relacionamentos — como se ligam hoje

- **Derivados por varredura, não persistidos.** `vinculos()` (`porta.js:371`) e
  `vinculosDePlano()` (`porta.js:393`) **listam todos os envelopes de PO** (`listar('envelope/')`),
  leem cada um e verificam quem declara o apelido em `sujeitos` / o id do plano em
  `plano-de-ensino`. O comentário é explícito: *«É DERIVADO — […] não se grava nada»*.
- **Direção do fluxo, confirmada** (`FRENTES.md` L3): anamnese → (nada a jusante) · plano → PO ·
  PO consome as duas. Unidirecional.
- **O que liga o que**: PO → anamnese (por apelido, em `sujeitos`); PO → plano (por `id` de
  envelope, em `plano-de-ensino`); curadoria → turma/alunas (**por nome**); aula → marco
  (**por texto**).
- **O lançamento não declara vínculo nenhum.** O JSON de dados medido tem
  `{ciclo, escola, aulas, apelidos}` — `aulas.01` traz `data`, `presentes`, `ausentes`,
  `duracao_min`, `condicoes_contorno` e um objeto **por apelido × chave de coluna**
  (`eixo_peso.<apelido>.eixo_vertical`). Não há id de plano, nem de versão, nem de turma.

### 2.6 Índices

| Índice | Existe? | Evidência |
|:--|:--|:--|
| Índice por escola (inventário + expurgo) | **sim, gerado e não lido pela aplicação** | `escola/barra/indice.json`; `tools/criar-escola.sh:457-463`; lido só pelo andaime de expurgo |
| Listagem de envelopes por prefixo | **sim** (`listar(prefixo)`) | `porta.js:292-299` |
| Índice por aula do ciclo | **sim** | `ciclos.json` → `aulas[]` (`n`, `data`, `marco`, `estado`, `lancada`, `ancora`, `prazo`, `config`) |
| Índice invertido (elemento → ocorrências) | **não** | não encontrado: a única forma é varrer os envelopes |
| Índice de coluna/termo sobre os lançamentos | **não** | o lançamento é um blob por carimbo, sem leitor |
| Busca textual | **não** | não encontrado em `motor/`, `tools/`, `porta/` |
| Exportação (CSV/planilha) | **não** | não encontrado |

### 2.7 Versionamento, imutabilidade e proveniência

**O que existe e funciona:**

- A âncora `SHA-256(id : tipo : parentHash : hash_das_fontes)`. Cobre
  (`tools/lib-fontes.sh` → `fontes_do_ciclo`): os dois `.conf`, o `po.md` (`ARQUIVO_PO`), o
  **JSON de dados do ciclo**, os `.md` do `DOCS` **e os relatórios pós-aula da variante**
  (`relatorios/ciclo-NN/aula-*-<escola>.md`). **Não cobre**: os schemas, os conteúdos de
  `porta/`, o `tools/`, os JSON derivados (`po-XX.json`, `plano-XX.json`), os pacotes e os
  acompanhamentos.
- **Uma âncora por documento** existe: `ciclo-01-maria.fipp` **e** `ciclo-01-maria-aula-01.fipp`.
- O **elo do ajuste**, implementado: `POST /api/anamnese-ajuste/:id` (`rotas.js:182`) grava um
  envelope **novo** com `ajuste_de` / `ajustado_em` / `motivo` (schema do envelope,
  `properties.ajuste_de`); `DELETE /api/anamnese-vinculo/:id` (`rotas.js:167`) **recusa** apagar
  o que está vinculado («a proveniência não a apaga — ajuste-a, que acrescenta um elo»); e
  `PUT /api/anamnese-editar/:id` (`rotas.js:222`) só edita em sítio **a solta**.
- O envelope é **versionado** — mas o que ele versiona é o **formato do envelope**, não o **plano
  de que ele fala**: `VERSAO_DO_ENVELOPE = '1.3.0'` (`motor/nucleo/elicitar.js`), com o motivo
  da subida escrito (1.1.0 → 1.2.0, pelo elo do ajuste; 1.2.0 → 1.3.0, pela `turma` no
  `contexto` — as duas aditivas, `elicitar.js`). É o **padrão** da casa
  para introduzir versão: constante declarada, motivo registado — e é esse padrão que faltava
  aplicar ao documento publicado.
- O envelope carrega **proveniência por campo**: cada resposta é
  `{valor, origem, respondente, nota}` — medido: 35 respostas do PO com `origem: "perguntado"`,
  `respondente: "professor"`.
- `git log` é a cadeia de custódia real do conteúdo (`ARQUITETURA-GERAL.md` §4.1).

**Os buracos medidos:**

- **`ancora: null`** em todos os envelopes lidos e em `ciclos.json → aulas[].ancora`: o campo do
  ponteiro de proveniência **existe e não tem produtor** (o próprio `_nota` do índice o declara).
- **`conteudo.digest: null`**: não se sabe **contra que versão do conteúdo** o professor
  respondeu.
- **O lançamento não é fonte versionada e não tem leitor** (C1) — embora o **relatório pós-aula**
  seja, esse sim, fonte da âncora, e as pastas `professores/tiago/{relatorios,cadernos,campo}/`
  estejam hoje **vazias**.
- **Duas políticas de escrita convivem** (C3 — a convivência **persiste** até L5): `escrever-po.js:71-92` e `escrever-plano.js`
  **sobrescrevem** (`sha` → `PUT`); `escrever-ciclo.js` **nunca sobrescreve** (só escreve o que
  não existe).
- **A âncora deteta a mudança e não a preserva** — medido em cópia de bancada (repositório
  intocado): editar o `ciclo-01-maria-po.md` muda o `hash_conteudo` e o `--check` **acusa**
  (`c1448825342a…` → `4f5d04223be8…`); mas o `.fipp` é **reescrito no lugar** — reancorar troca
  o `hash_conteudo` e o `ancorado_em` e **não deixa rasto do valor anterior**, e o `.fipp` não
  tem **nenhum** campo de elo ou de versão (`parentHash` encadeia **o ciclo anterior** na mesma
  variante, não o estado anterior do mesmo documento — `hash-ciclo.sh:195-210`). O estado
  anterior do PO publicado existe, hoje, **só no histórico do Git**.
- **O único elo do plano é derivado e sem consumidor**: `plano-aula-NN.json` →
  `plano-aula-NN-anterior.json` (`gerar-ciclo.sh:254-257`, `cp` **antes** do `mv`, e a ordem é
  deliberada) — a disciplina do elo **existe**, mas num artefacto **derivado** (fora da âncora,
  fora do `.conf`) e que a nota de correção de 28/09/2026 diz **não ser lido** por ninguém.
- **O lançamento já é imutável e já tem identidade própria**: `lancamento.js:88-92` grava
  **verbatim** e **recusa** carimbo já existente — o carimbo (`2026-10-05T1453`) **é** um id
  imutável de lançamento. O que falta não é imutabilidade: é a **referência de volta** à versão
  do plano observado.
- **A cobertura da âncora é lista declarada, não curinga**: `DOCS` (do `.conf`, expandido por
  `docs_derivado`) + um **único** `ARQUIVO_PO` (`lib-fontes.sh:131`) — logo uma versão guardada
  em **arquivo separado** não entra na âncora sozinha, e `ARQUIVO_PO` é um caminho só. É o
  constrangimento que pesa na escolha de S1 (§3).

### 2.8 Consultas existentes

Tudo o que a aplicação responde hoje é **leitura de uma chave** ou **listagem por prefixo**,
seguida de filtro em memória:

| Consulta | Rota | Como |
|:--|:--|:--|
| Seleção de sujeitos do PO | `GET /api/anamneses` (`rotas.js:136`) | varre envelopes, um por apelido vigente |
| Estante de planos | `GET /api/planos` (`rotas.js:143`) | varre envelopes de plano |
| Gestão (estados) | `GET /api/anamnese-estados`, `/api/plano-estados` | derivado por varredura |
| Listas da Produção | `GET /api/bastidores/*` | lê a coleção do KV |
| Vista por aluna | `tools/gerar-acompanhamento.sh` | deriva de PO + relatórios pós-aula, determinística |
| Vistas | `tools/lib-vistas.js` (`caderno`, `relatorio`, `acompanhamento`, `guia`) | derivadas, determinísticas |

**Não existe**: cruzamento entre entidades (aluna × objetivo × contexto × aula × ciclo), filtro
por período, agregação, ranking, nem qualquer resultado que ligue o lançamento ao plano. As
perguntas T01–T05 e P01–P03 do texto 2 **não são respondíveis hoje** — não por falta de dado,
mas por falta de **leitor** (o lançamento não tem rota) e de **chave estável** para cruzar
(2.4).

### 2.9 Comercial

**Não existe nada.** Verificado por varredura em `motor/`, `tools/`, `porta/`, `workers/`:
nenhum plano comercial, preço, assinatura, cobrança, gateway, multiusuário por plano ou cota por
plano. O que há:

- `raiz/escolas-habilitadas.json` → `pagante: true` como **trava do expurgo** (lido por
  `motor/servidor/raiz.js:73-74`, «escola pagante — não se apaga») — é a **única** pegada
  comercial no código, e é um andaime declarado, que «sai quando a Produção nascer».
- `motor/nucleo/ia.js:32` → `limiteTurnos = 30` (freio **de sessão**, não cota).
- `ia-registro/<AAAA-MM>.jsonl` → medido: `tokens_in: 0`, `tokens_out: 0`,
  `custo_estimado: "0 (stub)"`.
- O custo da IA foi **medido em experimento** (`experimentos/pe/freio-custo.md`, ≈20 500
  tokens/PO, teto 33 000) — é evidência, **não** um medidor de produção.
- Os valores de referência (Básico R$ 62,38 · Intermediário R$ 99,88 · Avançado R$ 137,38; os
  compromissos trimestral/semestral/anual; adicionais R$ 49,90 + 20%; hora técnica R$ 120,00)
  existem **apenas no texto que originou este documento** — **em nenhum lugar do repositório**.
  **A escada de assinatura foi revista em 10/11/2026** (§L8): passa a **R$ 69,90 · R$ 99,90 ·
  R$ 139,90** — o piso de R$ 69,90 é decisão do dono do produto.
- **A MATRIZ DE CAPACIDADE TAMBÉM NÃO EXISTE — nem em prosa** (10/11/2026). A assinatura define
  **funcionalidade**; a **capacidade** (professores × alunos) é cobrada **por volume**, em dois
  eixos ortogonais, e **acrescida à mensalidade**. É o §L9b. **A varredura confirma que não há
  cota nenhuma no código**: zero `maxItems` em qualquer schema (os do ciclo, o de captura e o da
  elicitação), zero `max_*` no motor, nenhum limite no KV — `alunas`, `turmas` e `professores` são
  listas sem teto. O `limiteTurnos = 30` (`motor/nucleo/ia.js:32`) é freio de **sessão**, não
  cota (§L7). Ou seja: **não há o que «aumentar» — há o que criar.**

**O que existe de PRAZO — e a regra dos 30 dias, procurada e não encontrada.** A estratégia de
16/10/2026 (§L12) fala de «suspensão após 30 dias sem pagamento» como uma «regra existente».
**Varredura feita, e o resultado é negativo:** não há «30 dias», nem «trinta dias», em
`PLANEJAMENTO-LASTRO.md`, `motor/`, `tools/`, `porta/`, `biblioteca/`, `prompts/` nem
`experimentos/`. O que existe é outra coisa, com outro nome e outros números:

- **O expurgo, que é APAGAMENTO — não suspensão.** `motor/servidor/raiz.js:29`
  (`PRAZO_EXPURGO_MS = 3 * 60 * 1000`) e a ordem de verificação em `raiz.js:211-213`:
  **(1)** desabilitada? **(2)** não está a pagar? **(3)** o `desde` existe? **(4)** o prazo
  venceu? — só então apaga. `pagante === true` **impede** o expurgo (`raiz.js:243`).
- **O prazo é 3 minutos no teste, e «a produção vai a 3 meses»** — a intenção está declarada em
  dois lugares: o comentário da constante (`raiz.js:26`) e `IDEIA-PAINEL-ESCOLA.md` §17.5
  («Para teste o prazo é **3 minutos** (em vez de **3 meses**)»). É a **única** constante a
  trocar, e ela **não foi trocada**: o que está no ar expurga em 3 minutos.
- **Desabilitar não é o mesmo que dever.** A flag é `habilitada`, do andaime, e o expurgo a lê;
  a dívida entra como `pagante`. São dois campos, e é a combinação deles que decide.

**A consequência, dita uma vez:** «suspensão aos 30 dias» **não tem onde morar hoje** — não é uma
regra deste repositório, e não se deve escrevê-la como se fosse. O que se pode dizer é o que se
mediu: existe **apagamento** com carência de 3 meses (intenção), e **suspensão** — bloquear sem
apagar — **não existe em lugar nenhum**. As três durações que a estratégia nomeia (2 h, 48 h,
3 meses de oferta) e esta quarta (o prazo de expurgo) estão em **§3 C12**, para decisão.

**As duas pegadas comerciais que existem** — e são andaime declarado: `pagante` (trava do
expurgo) e `habilitada` (interruptor). Nenhuma delas é plano, preço, cobrança ou período. E a
palavra `pagante` significa aqui **«não apagar»**, e **não** o estado comercial da L12: são **dois
significados com a mesma palavra** (**C18**).

**Os componentes que a porta paga toca** — medidos em 15/10/2026 para a frente **L11** (§4), com
o detalhe e a evidência na tabela da própria frente. O resumo, porque ele corrige duas leituras:

- **A raiz não tem KV.** O `wrangler.danca.jsonc` tem **só** `ASSETS` e o Cron (`*/5 * * * *`);
  não há `kv_namespaces`. A rota de pagamento **não tem onde gravar** hoje — e é a razão do item
  **C11** (§3).
- **A porta tem um lado só, e é o autenticado.** `autorizado()` (`motor/servidor/raiz.js:32`) é
  conferido **uma vez** (`:268`) e cobre a página e todas as rotas de produto; a única rota sem
  senha é `/api/saude` (`:261`). Medido no ar: `/` sem credencial → **401**. O «fluxo público» que
  o rascunho de L11 supõe **não existe** — não é um defeito de configuração, é obra por fazer.
- **A habilitação não é dinâmica.** `ESCOLA_HABILITADA` é **var do Worker** (mudar = `deploy`), e
  `raiz/escolas-habilitadas.json` é **asset da raiz** (mudar = deploy da raiz). São **duas**
  fontes para a mesma ideia, e nenhuma delas serve para um webhook de pagamento.

### 2.10 As quatro categorias — o que existe, o que existe parcialmente, o que não existe, o que precisa de decisão

> **Por que esta secção existe.** Os **dois** textos exigem-no por palavras próprias: «o
> diagnóstico deve **separar claramente** o que já existe, o que existe parcialmente, o que não
> existe e o que ainda precisa de ser decidido» (texto 1 §9) e «o agente deve **separar** o que já
> existe, o que existe parcialmente, o que ainda não existe e o que depende de decisão comercial
> ou arquitetural» (texto 2 §10). As lacunas por frente (§4) dizem o que falta **a cada frente**;
> esta tabela diz o que está **em pé hoje**, numa leitura só — e é a que responde ao pedido.

| Categoria | O que está nela |
|:--|:--|
| **EXISTE** | Fonte de verdade em ficheiros + Git; contrato por artefacto (schema versionado); documento derivado por transformação determinística; as três fontes com chave-valor por `id` de nó no envelope; a **âncora encadeada** por ciclo **e por aula**; o **elo do ajuste** com `motivo` e a recusa de apagar o vinculado; o envelope **versionado** (`1.3.0`) com proveniência **por campo** (`{valor, origem, respondente, nota}`); o armazenamento por contrato de 6 verbos com adaptador `fs`↔KV; turma e termo com **id slug** e a relação turma↔termo chaveada por id; o **índice por aula** do ciclo (`aulas[]` com `estado`/`prazo`/`lancada`); a **vista determinística** por aluna; o isolamento por escola na família do envelope; o `pagante` como trava de expurgo; o cadastro de professores com **senha em hash + sal** (nunca em claro); **a identidade visual como contrato** — fonte única (`tools/templates/ciclo.css`), papel por token, piso de contraste **medido** e validador (`tools/check-identidade.js`) |
| **EXISTE PARCIALMENTE** | **Chave estável dos campos**: existe para a folha de captura (`_declaracao`, rótulo↔chave↔tipo) e **não** para os 111 nós (a chave do derivado vem do rótulo visível); **identidade das entidades**: escola/ciclo/turma/termo têm id, **aluna e professor não**; **índice**: existe por escola (inventário, não lido pela aplicação) e por aula, **não** há índice invertido nem de consulta; **proveniência**: existe por campo e por elo de ajuste, **falta** o produtor de `ancora` e de `conteudo.digest`; **leitura do lançamento**: o dado **está gravado** e **não tem rota**; **relações**: existem derivadas por varredura (`vinculos`, `vinculosDePlano`) e faltam declaradas; **imutabilidade**: implementada para a anamnese (ajuste) e **não** para o PO (sobrescrito); **medidor de IA**: escrito e **nunca lido** |
| **NÃO EXISTE** | Cruzamento entre entidades, filtro, agregação e **busca textual**; **exportação**; leitor do lançamento; as cinco camadas de indexação do texto 1 §4 como camadas; o **conceito de «contexto»** (isolado × combinação), de **«componente»**, de **«intervenção docente»** e de **«resposta observada»** — medidos: **zero** ocorrências nos três conteúdos (§7); `modalidade` como campo (vive só na curadoria); a referência **curricular** versionada e os objetivos do **próximo nível**; tudo o comercial (plano, preço, assinatura, cobrança, cota, limite por plano); **o catálogo de paletas e o seletor de aparência** — as seis famílias e as doze combinações **não existem no código** (nenhum hex, nenhum item de menu, nenhuma persistência: §L13); o vínculo persistido entre lançamento e versão do plano — **decidido em 15/10/2026 que passa a existir**, realiza-se em **L5** (§3 C3) |
| **PRECISA DE DECISÃO** | **C1** lançamento: fonte versionada × leitura do KV · **C2** namespace partilhado × separado (isolamento) · **C4** vínculo da aula ao marco por id · **C5** quais consultas em cada plano (C5b) — **«todas» já decidida** em 18/10/2026: é a fotografia da data de vigência (C5a) · **C6** contagem de nós · **C7** leitor do medidor · **C8** valores comerciais como dado · **C9** a frase de B5 sobre os envelopes · **C10** os quatro conceitos ausentes do modelo (§3) — e, com ela, a ordem: acrescentar o vocabulário do domínio (L10) antes ou depois de L6 · **C11** onde vive o **estado comercial** (plano, período, pagamento, provisionamento) — KV × Git × D1 —, e, com ela, o achado de que **não existe lado público** na porta (§3). **Entraram em 16/10/2026: C12** as **quatro durações** (2 h · 48 h · 3 meses de oferta · e a «regra dos 30 dias» de suspensão, que **não existe** no repositório), e o que «suspender» bloqueia · **C13** em que **instalação** vive a página de planos e pagamentos (o Worker da escola, onde `ESCOLA_SLUG` identifica, ou a raiz, onde não há escola a identificar) · **C14** quando **começam as 48 h** de conciliação · **C16** onde vive o **material** de cobrança que o banco gera (QR Code, copia e cola, instruções) e o que dele é **público** — decisão **distinta** de **C11**, que continua a ser o «onde» do **estado** comercial, e que a proposta **não** pode duplicar · **Entraram em 16/10/2026 (a avaliação): C17** quem é o **«administrador»** do Sistema Lastro — a direção da escola, o dono da plataforma, ou ambos com fronteiras —, papel que a L11 (a confirmação) e a L12 (o e-mail) invocam e que **não existe** · **C18** `pagante` com **dois significados** (a trava de expurgo do andaime × o estado comercial da L12), e **o que faz uma escola ser `pagante`**. **Entrou em 10/11/2026: C23** a **assimetria da escada** — a assinatura subiu +37,50 sempre, enquanto a capacidade sobe 3× a quantidade por 5/3 do preço, e o passo de R$ 30 não compra capacidade nenhuma porque um lote de 30 alunos custa os mesmos R$ 30. **Entraram em 01–02/11/2026: C19** o que é uma **«turma pronta»** (só o esqueleto, ou o conteúdo pedagógico) e **de quem é o ritmo** — **resolvida a 02/11/2026 nas duas metades**: a extensão depende do plano contratado, e o ritmo é **do contrato** (já existe, obrigatório, no cadastro da turma) · **C20** os **três aspectos macro** que o Lastro observa (força e flexibilidade · técnica/código · poiésis) e a **Regra 4**, que pede o primeiro e é alimentada por um campo sobre o espaço · **C21** a **Regra 15 substituída** (o dado venceu o arquivo paralelo) · **C22** o **verbete como átomo do syllabus**, os quatro degraus com os seus bloqueios e a **viabilidade do motor**, medida — e, a 02/11/2026, a **correção de leitura**: o gerador **não é o quarto produto**, é o **meio**, e o que se vende são **três**. A decisão de **como** isso se constrói está no [PLANO-PRODUTOS-DO-MOTOR.md](./PLANO-PRODUTOS-DO-MOTOR.md), que declara ainda as **nove colisões** com os planos existentes e o ajuste de cada uma. **Entrou em 17/11/2026: C24** o **plano de entrada é menor do que o menor uso declarado** — franquia do Básico **100 aulas/mês** contra o mínimo de **5/dia = 110/mês** (§L9f) — **RESOLVIDA no mesmo dia** pela proprietária: as 5/dia são de uma escola **no tamanho máximo**, e uma escola do Básico lança ~13/mês, logo 100 é folgado. **E, ao fechá-la, abriu-se a C25**: a **mesma** escola no tamanho máximo aparece com **110 aulas/mês** (a resposta da C24) e com **440** (§L9c, «20 prof × 1 aula/dia × 22 dias») — um factor de 4 que muda a capacidade de **13 escolas para 3** e a conta da escola grande de **R$ 79,90 para R$ 139,90**, sem decisão. **Entrou em 11/12/2026: C26** — a **cobrança por aluno** foi decidida (9,90 · 7,90 · 5,90 por aluno
ativo, somados ao plano e aos pacotes), e deixou **três pontas em aberto** que não são de código: o
**pró-rata** do mês de entrada, o **custo marginal** de uma ficha de aluno (que não está medido) e o
**ponto de viragem** em que subir de degrau passa a ser mais barato do que ficar e pagar por aluno —
as três no §ADITIVO COMERCIAL II §3. **Saiu desta lista em 18/10/2026: C15** — decidida pelo dono do produto: **a preferência de aparência é da escola** (e, com ela, o mecanismo passa a ser o **servidor**, porque a escolha de uma escola não pode viver num navegador) — §3 C15. **Saiu desta lista em 15/10/2026: C3** — decidida (o PO/plano publicado passa a ter versão explícita que o lançamento referencia); as sub-decisões de desenho **S1–S4** foram **aprovadas no mesmo dia**, e as três **de produto** (**S5** o formato do ordinal · **S6** quando reancorar · **S7** como o formulário mostra a versão) foram **decididas em seguida** — o desenho de L5 está **completo** — §3 C3 e §L5 |

### 2.11 O que acontece quando o professor aciona «Gerar PO», operação por operação

> **Por que esta secção existe.** O texto 1 §2 pede-o literalmente: «o agente deve examinar o
> comportamento atual da aplicação para identificar **quais operações já acontecem** quando o
> professor gera o PO, **quais são executadas parcialmente** e **quais ainda não existem**» — e
> enumera seis. A tabela responde a essas seis, com o caminho no código.

| # | Operação (texto 1 §2) | Estado | Onde |
|:--|:--|:--|:--|
| 1 | **Publicação e disponibilização do PO** | **Acontece** | `escrever-po.js` → GitHub Contents API grava `ciclo-XX-<escola>-po.md`; o `.md` entra no `DOCS` e vai ao pacote |
| 2 | **Atualização dos menus e da navegação** | **Acontece, por regeneração** | o menu não é editado: é **reconstruído** por `tools/gerar-ciclo.sh` a partir do `DOCS` do `.conf`, e o `escrever-ciclo.js` liga o `DOCS` quando está vazio |
| 3 | **Disponibilização dos formulários de lançamento** | **Acontece parcialmente** | `declaracaoDeCaptura` + `derivarCaptura` geram a folha (`captura-aula-NN.md`) e a declaração de tipos; **mas** os `blocos`/`colunas` derivam das **dimensões do PO**, e o lançamento em si **não é lido por ninguém** (C1) |
| 4 | **Geração/atualização de documentos derivados** | **Acontece** | `escrever-ciclo.js` deriva **as outras seis fontes** (`aula-01`, `dados`, `referencias`, `notacao`, `glossario`, `harmonizacao`), e a política é **nunca sobrescrever** o que já existe |
| 5 | **Disponibilização das estruturas de consulta** | **Não acontece** | não há índice, tabela, view nem rota de consulta criada no «Gerar PO»; o que existe é o pacote estático + as leituras de chave da porta |
| 6 | **Criação/atualização dos vínculos** (plano ↔ ciclo ↔ aula ↔ elementos ↔ objetivos ↔ intervenções ↔ respostas) | **Acontece parcialmente, e só para dois elos** | **plano→PO**: `vinculosDePlano()` deriva do nó `plano-de-ensino` · **anamnese→PO**: `vinculos()` deriva de `sujeitos` · **aula→marco**: só o **texto** em `ciclos.json` (C4) · **elementos/objetivos/intervenções/respostas**: não existem como entidades — são **prosa** dentro de `dimensoes-observacao`/`itens-por-dimensao`, e «intervenção» e «resposta observada» **não existem** (§7) |

**A leitura honesta das seis:** duas acontecem por inteiro (1, 4), uma por regeneração (2), duas
parcialmente (3, 6) e uma não existe (5). E nenhuma delas **deixa rasto de vínculo**: o que o
«Gerar PO» produz é **documento**, não **relação** — a relação continua a ser recalculada por
varredura a cada leitura (`porta.js:371-414`).

---

## 3. Contradições — registadas para decisão, não decididas

> O pedido foi explícito: registar em vez de escolher em silêncio. Cada uma traz **o que o texto
> diz**, **o que o código faz** e **o que precisa de decisão**.

**C1 — O lançamento é gravado e não volta.** *O texto 1 §2* descreve o «Gerar PO» como o início
de operações derivadas, e *ARQUITETURA-GERAL.md §7* diz que o KV é rascunho e que «assim que
esses dados viram conteúdo de verdade, eles voltam a ser arquivo». **O código**: o lançamento
grava em `<escola>/<professor>/<ciclo>-<carimbo>/` (`lancamento.js:81-95`) e **nenhuma rota o
lê** — não há `listar` sobre essa família em `motor/`. O envelope é escrito e relido **só pela
porta**. Consequência: o registro da aula dada (o dado que o produto existe para guardar) está
no KV, sem leitor e sem caminho de volta ao Git. **Decisão**: o lançamento vira fonte
versionada (relatório pós-aula derivado, que a âncora já cobre) ou passa a ser lido direto do
KV por uma rota? *(Frentes L3, L4, L6.)*

**C2 — O isolamento entre escolas tem duas respostas.** O adaptador afirma *«O KV é
COMPARTILHADO entre escolas (o mesmo namespace)»* e namespaça `envelope/` e `ia-registro/` pelo
slug (`motor/adaptadores/cloudflare.js:28-47`); o `criar-escola.sh` grava o **mesmo** id para
toda escola nova — coerente. **Mas** `wrangler.maria.jsonc:32` liga **outro** namespace, e é
nele que estão os 3 envelopes da Maria — **sem** prefixo de escola. **Decisões**: (i) a Maria é
migrada para o namespace partilhado (e então as chaves existentes precisam ser renomeadas, ou o
adaptador procura `maria/envelope/…` e não acha); (ii) ou namespaces separados são a regra (e o
namespaçamento por slug vira redundante, e a consulta agregada entre escolas precisa de outra
porta). *(Frentes L1, L4, L9.)*

**C3 — Sobrescrita do PO/plano publicado.** *O texto 1 §6* pede que «a versão anterior não seja
silenciosamente sobrescrita» e que os registros sigam ligados à versão que os originou. **O
código**: o PO e o plano **são sobrescritos** (`escrever-po.js:71-92`, com `sha` — o histórico
fica no Git, o arquivo muda); as seis fontes derivadas **nunca** são (`escrever-ciclo.js`);
`ARQUITETURA-GERAL.md` §4.1-4.2 responde que «a história **é** o Git». **Decisão**: o histórico
do Git **basta** como versão de domínio, ou passa a haver versão explícita (`po` v1/v2) que o
lançamento referencia? *(Frentes L5, L3.)*

> ### ✅ C3 — RESOLVIDA em 15/10/2026
>
> *Registo como elo: o parágrafo acima é o que se pensava antes e **não** se apaga. O que segue é
> o que passou a valer.*
>
> **Decisão do produto, por palavras do dono do produto:** «**o PO/plano publicado passa a ter
> versão explícita que o lançamento referencia**». Isto responde à pergunta da frente L5 pelo
> lado que a torna maior, não menor: o Git **não basta** como versão de domínio — a versão passa
> a ser um **artefacto do sistema**, endereçável por quem lê o dado, e não um detalhe de quem
> versiona o repositório.
>
> **Os três factos medidos que delimitam a implementação** (todos em §2.7, medidos hoje):
>
> 1. **A deteção já existe; falta a preservação.** Editar um plano publicado **já** faz
>    `hash-ciclo.sh --check` acusar a divergência (provado em cópia de bancada), mas o `.fipp` é
>    **reescrito no lugar** e **não guarda o valor anterior** — e não tem campo de versão. A
>    mudança não é silenciosa para o **repositório**; é silenciosa para o **produto**.
> 2. **O padrão da casa para introduzir versão já existe** — `VERSAO_DO_ENVELOPE = '1.3.0'` com o
>    motivo da subida registado (`elicitar.js:81-86`). É esse padrão que se aplica ao plano.
> 3. **O lançamento já é imutável** (grava verbatim e recusa carimbo repetido,
>    `lancamento.js:88-92`) e **já tem identidade própria** (o carimbo). O que falta nele é
>    **uma linha**: a referência à versão do plano que ele observou.
>
> **O que a decisão ainda NÃO determina** — registado como sub-decisão, para não ser escolhido em
> silêncio (todas vivem em L5). **Nota do mesmo dia:** estas quatro foram **propostas e aprovadas**
> ainda em 15/10/2026, no fecho de §L5 — a lista abaixo fica como o **enunciado** delas, e o
> desenho aprovado está lá:
>
> - **S1 — Onde mora o ordinal da versão.** (a) no front-matter do próprio `.md` (`versao: N`) —
>   entra no `hash_conteudo`, e logo é **inforjável**: subir a versão muda o hash, e mudar o
>   conteúdo sem subir a versão também muda o hash, o que torna a edição não declarada
>   **detetável**; (b) em **arquivo por versão** — mas medido: a cobertura é **lista declarada**
>   (`DOCS` + um único `ARQUIVO_PO`), logo o arquivo da versão anterior **não entra na âncora
>   sozinho**, e declará-lo exigiria tocar `ARQUIVO_PO` no `.conf`; (c) em campo novo do `.fipp`
>   — ficaria **fora** da fórmula, como `po_state` e `ancorado_em` (por desenho,
>   `hash-ciclo.sh:32-34`).
> - **S2 — Onde mora o elo para a versão anterior.** O precedente existe e é bom
>   (`plano-aula-NN.json` → `-anterior.json`, `cp` antes do `mv`), mas está num artefacto
>   **derivado e sem consumidor**; esta decisão **dá-lhe o consumidor que faltava**. Falta dizer
>   se o elo é um **arquivo** (a disciplina do `cp`), um **campo do `.fipp`**, ou o **commit do
>   Git** — e, nesta última hipótese, qual commit fica declarado.
> - **S3 — A granularidade.** O PO e o plano são **por ciclo**; o lançamento é **por aula**. O
>   lançamento referencia a versão do plano **do ciclo em vigor**, a versão do **plano da aula**
>   (`plano-aula-NN`), ou ambas?
> - **S4 — A retroatividade.** O PO e o plano **já publicados** (Maria) **não têm versão**. São
>   declarados v1 **retroativamente** (derivado do facto de serem o estado publicado), ou ficam
>   «sem versão declarada» e a versão só passa a existir da próxima publicação em diante?
>
> **Não implementado.** Nesta fase — diagnóstico e planeamento — **nenhuma linha de produto foi
> escrita** para esta decisão; o que existe agora é a decisão, a medida e o desenho em L5.

**C4 — O vínculo da aula ao plano é por TEXTO.** `ciclos.json → aulas[].marco` guarda o **texto**
do marco do plano; se o plano muda a redação, o vínculo antigo não se reencontra. E o
lançamento não carrega referência nenhuma ao plano. **Decisão**: o vínculo passa a ser por id de
marco? *(Frentes L2, L5.)*

**C5 — O catálogo tem 8 e a distribuição pede 3/7/todas.** *O texto 2 §4* propõe oito perguntas
(T01–T05, P01–P03) e *§5* atribui 3 ao Básico, 7 ao Intermediário e «todas» ao Avançado — e o
próprio texto diz que *«a distribuição comercial exata deve ser validada quando o catálogo for
formalizado»*. **Partida em duas em 18/10/2026.**

- **C5a — «todas» — RESOLVIDA** por decisão do dono do produto: são **as perguntas disponíveis na
  data de vigência do contrato**. Contratado em 18/10/2026, o Avançado leva o que existe nesse dia;
  o que o produto ganhar depois **não entra** — fica para renovação ou upgrade. Isso obriga o
  catálogo a ser **fotografia datada** (`catalogo@AAAA-MM-DD`) e o contrato a nomear **qual**
  fotografia congelou (L9).
- **C5b — quais consultas em cada plano — NÃO BLOQUEIA, e não pode ser respondida agora.** A
  repartição foi tratada como premissa; não é: é **consequência** do catálogo fechado. A unidade da
  decisão é o **poder** que o plano entrega — **operar** (x) · **cruzar para escolher** (x²) ·
  **decidir sobre o programa** (x³) —, não a contagem de consultas, que no texto 2 era bússola e só
  isso. O catálogo tem hoje **55 perguntas firmadas em 8 famílias**, e a **grade** que mede a
  cobertura (54 células: 29 ocupadas, 17 dívidas, 8 recusas) está em
  [PLANO-PERGUNTAS-DA-PROVENIENCIA.md](./PLANO-PERGUNTAS-DA-PROVENIENCIA.md) §4.9; a repartição sai
  quando a grade saturar (§5 daquele documento). *(Frentes L6, L9.)*

**C6 — Duas contagens de nós.** Ver §2.2. Registada; `FRENTES.md` não foi alterado.

**C7 — O medidor de uso é escrito e nunca lido.** Ver §2.9. O «acompanhamento da utilização» do
*texto 2 §2* não tem, hoje, como ser observado. *(Frente L7.)*

**C8 — Os valores comerciais não estão no sistema.** O *texto 2 §9* trata os valores como
«parâmetros comerciais a validar no sistema». No repositório **não existem**. Não os copiei para
o código (não há para onde); ficam aqui como **parâmetros declarados a implementar**, com a
origem nomeada. *(Frente L8.)*

**C9 — O registo de FRENTES B5 não corresponde ao medido.** `FRENTES.md:294` afirma «o «envelope
vivo» era **fantasma** — a KV não tem um único envelope». Medido hoje: existem **3 envelopes**
na Maria (12/10) e **1 anamnese** no cofre. Não sei se a frase se referia ao namespace
partilhado ou se foi medida antes daqueles dados existirem — **não escolho**: registo, e a
medição está em §2.3. *(Afecta a leitura das decisões de B5.)*

**C10 — Quatro conceitos com que os textos formulam as perguntas não existem no modelo.**
O texto 2 pergunta por «**componentes** técnicos», «**combinações**», por «**intervenções
docentes e respostas observadas**» e por uma **matriz de objetivos × contexto** — e o texto 1 §7
exige que o modelo relacione «elementos técnicos, **componentes**, exercícios e **combinações**» e
«**intervenção docente e resposta observada**». **Medido nos três conteúdos** (§7): `componente`
**0**, `combina` **0**, `interven` **0**, `resposta observada` **0** ocorrências; `modalidade`
aparece **2 vezes, em prosa** dentro de uma explicação da anamnese («tempo de exposição à
modalidade») e **não** como campo — a modalidade vive, hoje, só na **curadoria** do KV
(`bastidores/<escola>/curadorias`). O mais próximo que existe é `itens-por-dimensao` (PO) para
«componente», e `aula-1-sequencia`/`estrutura-de-cada-aula` (plano) para a ideia de sequência —
**mas o «contexto» (isolado × combinação) não é modelado como relação**, é prosa dentro de um
item. **A consequência é de escopo:** quatro das oito perguntas do catálogo **não** são
«implementar um filtro» — pedem **vocabulário novo no domínio**, e decidir esse vocabulário é
decisão de **conteúdo** (P-16), não de infraestrutura. **Não escolho** se ele se acrescenta antes
ou depois do catálogo: registo a contradição e proponho a frente **L10** (§4) como o lugar da
decisão. *(Afeta L6 — e é a razão pela qual L6 não pode ser a primeira.)*

**C11 — A porta não tem lado público, e a habilitação tem duas fontes — nenhuma delas do
pagamento.** Três medições, e as três afetam o ponto de partida de L11.

1. **O rascunho da frente L11 afirma** que existem «dois fluxos de acesso»: um administrativo
   autenticado e um «**acesso público sem autenticação administrativa**», que «permite iniciar a
   criação de uma nova escola». **O código não tem o segundo.** Há **um** portão — `autorizado()`
   em `motor/servidor/raiz.js:32`, conferido uma única vez em `raiz.js:268` — e ele cobre **tudo**
   menos uma rota: a página inteira (o ASSETS), `/api/criar-escola` (`raiz.js:457`),
   `/api/apagar-escola` (`:351`), `/api/escolas` (`:321`), `/api/professores` (`:307`) e
   `/api/expurgar` (`:281`). O **único** caminho sem senha é `/api/saude` (`:261`), que é sonda de
   saúde. Medido no ar: `/` sem credencial → **401**. **A consequência para L11 é de escopo:**
   «ampliar o fluxo público» não é ampliar — é **construir** o lado público e **separá-lo** do
   lado administrativo, que hoje é o mesmo. E o risco é o oposto do que o rascunho supõe: não é o
   público ver o administrativo, é **não haver público nenhum** para onde levar o pagamento.
2. **A habilitação de uma escola tem duas fontes, em dois Workers.** `ESCOLA_HABILITADA` é uma
   **variável do Worker da escola** (`wrangler.fita.jsonc`: `"ESCOLA_HABILITADA": "sim"`) — muda
   por `wrangler deploy` da escola; `raiz/escolas-habilitadas.json` é um **asset da raiz** — muda
   por deploy da raiz. O **expurgo** decide por esta segunda (`raiz.js:229`, `reg.pagante === true`
   → «escola pagante — não se apaga»), e o **Worker da escola** decide pela primeira. As duas
   concordam hoje por disciplina, não por **uma** regra — e nenhuma das duas **existe** para o
   pagamento.
3. **Nenhuma das duas é dinâmica, e nenhuma sabe de pagamento.** O andaime declara a própria
   morte — «Quando a Produção nascer, este arquivo SAI e a flag passa a viver no `ESCOLA.conf`» —
   e `pagante` é a **única** pegada comercial do código, com um significado só: **não apagar**
   (§2.9). Não há campo que diga *desde quando* a escola paga, *até quando*, *quanto*, nem *qual
   plano* — e as duas mudanças exigem **deploy**, que não é o que um webhook de pagamento pode
   fazer.

**A decisão que fica por tomar** — e que **precede** qualquer implementação de L11: **onde vive o
estado comercial** (plano, período, pagamento confirmado, provisionamento). Três candidatas, com o
que cada uma custa: **KV** (existe o `PADD_KV` compartilhado; o rascunho propõe um namespace novo
e exclusivo — mas o KV não oferece garantia transacional nem de unicidade, e é o lugar errado para
uma decisão de dinheiro); **Git** (já é o mecanismo com que o expurgo escreve estado — §L11, «o
commit do expurgo» —, é versionado e auditável, mas põe estado financeiro no histórico do produto
e depende do `GITHUB_TOKEN`); e uma terceira que este documento **não tinha considerado antes
desta frente**: o **Cloudflare D1** (banco com transação, no mesmo runtime, sem servidor nem VPS).
Escolher entre as três é decisão de **arquitetura**, e vem **antes** do modelo de estados —
registo-a aqui em vez de a presumir. *(Afeta L11 e L9: é a mesma pergunta que C2 e o «onde a
habilitação do plano vive» — §8, declarado — já faziam, agora com as mãos no dinheiro.)*

> **Decidido a 02/11/2026 — a metade do «onde».** O **estado comercial não vive no KV**: nem o
> plano, nem o período, nem o pagamento. Vive num **ficheiro declarativo do repositório** — o
> «`.conf` da escola» no sentido genérico, que é como ela o nomeou. **Não** existe um ficheiro com
> esse nome: o que existe, versionado e **por escola**, é `escola/<slug>/indice.json` (que já
> guarda `estado.habilitada`, `arquivos` e o histórico de `expurgo`) e os `vars` de
> `wrangler.<slug>.jsonc` (`ESCOLA_SLUG`, `ESCOLA_HABILITADA`). A razão, nas palavras dela: «o
> conf faz o negócio acontecer e fica lá no repositório, e não há custo de KV».
>
> **E a norma confirma-o.** O `PROTOCOLO.md` (norma de 01/11/2026) reserva o KV para o **cadastro
> dos Bastidores** — o que as telas escrevem. O estado comercial **não é cadastro**: é a memória de
> uma decisão de dinheiro, tem de se poder auditar com `git diff`, e a enumeração (`kv.list`) é o
> último recurso daquela norma porque tem cota diária — a que acabou em 18/10/2026. Pô-lo no KV
> seria gastar o recurso escasso e ficar sem história.
>
> **O que continua aberto na C11, e é dela:** o **lado público** da porta (hoje não há nenhum), a
> **confirmação de pagamento** (nenhum webhook pode mudar um ficheiro do repositório sem um
> mecanismo — e esse **não** foi decidido), e o **modelo de estados** (desde/até quando, o que
> suspende). E **onde exactamente** a chave entra: em `indice.json → estado` (o mínimo, hoje) ou
> num `ESCOLA.conf` próprio, que continua a ser o destino da **declaração pedagógica**
> (`IDEIA-PAINEL-ESCOLA.md` §10). A escolha do **sítio** — repositório, nunca KV — está tomada.

**C12 — As quatro durações, e qual delas é qual.** A estratégia de 16/10/2026 (§L12) nomeia
**três** prazos e menciona um **quarto** como «regra existente». Varridos, nenhum deles se
relaciona hoje com o outro no repositório, e um deles **não existe** (§2.9, medido):

| Duração | O que a estratégia diz | O que o repositório tem |
|:--|:--|:--|
| **2 h** | prazo para o usuário **pagar**, contado da criação da solicitação | **nada** — não há solicitação, nem prazo |
| **48 h** | janela de **conciliação** pelo administrador | **nada** — e o **marco inicial é indeterminado** (C14) |
| **3 meses** | **período gratuito** do Básico, sem cobrar ao fim | **nada** — não há plano, nem período |
| **«30 dias»** | «a regra existente de eventual **suspensão** após 30 dias sem pagamento» | **não existe** — nem 30 dias, nem suspensão (§2.9). O que existe é **expurgo** (apagamento) com carência de **3 meses** na intenção (`raiz.js:26`, `IDEIA-PAINEL-ESCOLA.md` §17.5), **hoje em 3 minutos** no ar |

**As três perguntas que isto deixa**, e são suas — não as respondo por dedução:

1. **A «regra dos 30 dias» é para criar, ou veio de outro projeto?** Se ela é para valer, ela
   **não substitui** o expurgo de 3 meses: **suspender** (bloquear sem apagar) e **expurgar**
   (apagar) são coisas diferentes, e hoje só a segunda existe no código. Escrevê-las como uma só
   regra faria um atraso de pagamento apagar uma escola.
2. **3 meses de oferta e 3 meses de expurgo são o mesmo 3 meses?** Por coincidência os dois
   números são iguais, e por isso mesmo a confusão é fácil: um é **oferta** (tempo grátis antes de
   precisar pagar) e o outro é **carência antes de apagar**. Convergir os dois — se for essa a
   intenção — é decisão declarada, não coincidência.
3. **O que «suspensão» bloqueia?** A estratégia diz que ela «deverá bloquear as operações não
   autorizadas sem apagar automaticamente os dados da escola». Isso é **mais largo** que o
   `ESCOLA_HABILITADA = 'nao'` de hoje, que devolve 503 em **tudo** — inclusive na página de
   pagamento, o que impediria a própria escola de pagar e se reativar.

*(Afeta L12, L11 e o andaime do expurgo. A pergunta 1 precisa de resposta antes de L12 ter
critério de aceite para «suspender».)*

**C13 — Em que instalação vive a página de planos e pagamentos.** A estratégia (§3) pede que o
sistema **identifique automaticamente a escola da instalação atual**, e proíbe que o usuário
escolha a escola de uma lista pública. Medido, o mecanismo confiável para isso existe e é **um
só**: a variável **`ESCOLA_SLUG`**, que vive no **Worker de cada escola** (`wrangler.fita.jsonc`,
medida). A **raiz** (`wrangler.danca.jsonc`) **não tem `ESCOLA_SLUG`** — ela não é uma escola,
serve **todas**. Daí a contradição, que é de arquitetura e não de detalhe:

- **Se a página de pagamento vive no Worker da escola** → `ESCOLA_SLUG` identifica a escola sem
  ambiguidade, e a regra «não pagar pela instalação de terceiros» é **estrutural** (a instalação
  não alcança outra). É o caminho que a arquitetura de instalações isoladas sustenta.
- **Se ela vive na raiz** — que é onde a estratégia põe a **rota pública** («criar uma escola,
  conhecer o Sistema Lastro, consultar os planos e iniciar a contratação», §2) — então **não há
  escola a identificar**: quem chega ali ainda **não tem** instalação. Quem acabou de criar a
  escola é redirecionado para o subdomínio dela, e é lá que a contratação continua.

**O mecanismo já existe, e já recusa em voz alta.** Medido: a ponte da escola compara o subdomínio
com o `ESCOLA_SLUG` e **falha de propósito** quando não batem — `identidadeOk`, em
`motor/servidor/producao.js:58`, publicado em `/api/saude` (200, ou 500 com o **erro nomeado**:
«`ESCOLA_SLUG` ausente ou divergente do subdomínio — config × Worker trocados»). E
`escolaDe(env, url)`, em `motor/servidor/bastidores.js:97`, **prefere a var do Worker** ao
parâmetro `?escola=` — que só sobrevive como recurso de desenvolvimento. Isto é: a regra que a
estratégia pede — identificar **sem** deixar o usuário escolher — **já está implementada** onde a
escola existe, e **não tem onde ser implementada** onde ela não existe (a raiz). É a contradição,
dita por medição e não por opinião.

**A convergência que proponho, e que NÃO decido:** a raiz apresenta a oferta (é pública, não
identifica escola nenhuma porque não há nenhuma) e **entrega** a contratação à instalação da
escola, onde `ESCOLA_SLUG` responde. Isso satisfaz as duas exigências — a rota pública existe, e a
escola nunca é presumida. Mas é **decisão de arquitetura**, e por isso fica aqui. *(Afeta L11
(E2) e L12.)*

**C14 — Quando começa a contagem das 48 h.** A estratégia fixa a janela de conciliação em 48 h e
manda que o **marco temporal seja definido no documento** — «não decida sozinho». Não decidido, e
o motivo de não ser indiferente: cada candidato produz um sistema diferente, e um deles produz um
bloqueio indevido.

| Marco candidato | O que decorre |
|:--|:--|
| **(a)** da **criação** da solicitação | as 2 h de pagamento e as 48 h de conciliação **começam juntas** (a janela de conciliação corre enquanto o usuário ainda pode pagar); é o mais simples de calcular e o mais generoso com quem demora a pagar |
| **(b)** do **fim** das 2 h | as duas somam **50 h** para pagar-e-conciliar; se o pagamento chega na 49.ª hora, o sistema já sinalizou atraso — e a escola **não** foi bloqueada (a estratégia proíbe bloquear durante a conciliação) |
| **(c)** da **confirmação do pagamento** pelo usuário | o relógio passa a depender do usuário **avisar** — e quem paga e não avisa nunca sai da janela. É o candidato que a estratégia **não** pode querer, e está aqui para ser visto e descartado por você, não por mim |

**O que é fato, e vale para os três:** a estratégia diz, por palavras próprias, que «o fim do prazo
de duas horas **não deverá ser confundido com inadimplência definitiva**» e que «o fim da janela de
conciliação de 48 horas **não deverá resultar automaticamente em exclusão de dados**». Logo, **nada
disso bloqueia nem apaga sozinho** — é o que o desenho tem de garantir, qualquer que seja o marco.
*(Afeta L11 e L12.)*

> **DECIDIDA em 18/10/2026, pelo dono do produto — a preferência é DA ESCOLA.** A escolha de
> aparência pertence à **escola**, e não a cada pessoa nem a cada navegador: decide-se uma vez,
> na instalação que o `ESCOLA_SLUG` identifica, e vale para todos os que usam aquela escola.
> O que isto resolve, e o que continua aberto, está no bloco **«O que a decisão de 18/10 fecha»**,
> logo abaixo da tabela dos três caminhos. O texto original fica inteiro — é a razão pela qual a
> pergunta existia, e ela continua a ser a razão pela qual a resposta é esta.

**C15 — A preferência de aparência é de quem.** A tarefa de 16/10/2026 (§L13) manda **não presumir**
que a paleta escolhida valha para todos os usuários de uma escola, e confirmá-lo contra o modelo de
acesso. **Medido, e o modelo não responde:**

- **A senha da Produção é uma por escola.** `senhaDaEscolaOk` (`motor/servidor/bastidores.js:468`)
  aceita a senha da **direção** *ou a de qualquer professor cadastrado* — e é decisão declarada no
  próprio código: o dado da escola «não pertence a um professor», e quem lança aula pode ser
  qualquer um da casa.
  **Correção de 18/10/2026 — a função citada é a errada.** O portão da **Produção** é
  `senhaDaDirecaoOk`, que aceita **duas** senhas: a da **escola** (`SENHA_ADMIN`) e a do
  **professor principal** (`SENHA_PROFESSOR`) — e só essas duas. `senhaDaEscolaOk` é a política
  **larga**, e serve a outra coisa: abrir o **dado cifrado do ciclo** (`motor/servidor/
  cloudflare.js`), onde qualquer professor da casa entra, porque o dado é da escola. A conclusão
  desta secção **não muda** — continua a não haver *usuário* a quem pendurar a preferência —, mas
  a razão fica dita com a função certa.
- **Depois do portão, o que a página guarda é a senha, não quem entrou.** O `entrar()` do gate põe
  o valor em `sessionStorage` — **estado por aba**, que esquece ao fechar. O sistema autentica **um
  segredo**, não **uma pessoa**.

Isto é: **hoje não há a quem pendurar uma preferência por usuário.** Não é um detalhe de aparência —
é a mesma classe de lacuna que a **C11** encontrou na porta (não há lado público) e a **C13** na
identificação da escola (não há escola na raiz): **o modelo de acesso não tem a entidade que a
funcionalidade supõe.** Os três caminhos, e **nenhum escolhido**:

| Caminho | O que exige | O que custa |
|:--|:--|:--|
| **por escola** ✅ **escolhido em 18/10/2026** | nada de novo: é a chave que a instalação já tem | a escolha de um vale para todos — que é o que a tarefa mandava **não presumir**, e que **agora está decidido** |
| **por usuário** | dar **identidade** a quem entra | é decisão de **acesso**, com consequência de segurança — não de forma |
| **por navegador** — *o que está implementado hoje* | nada: a preferência vive no navegador de cada um | não viaja entre dispositivos, e não pertence nem ao usuário nem à escola |

**O que a decisão de 18/10 fecha.**

| Fecha | Como |
|:--|:--|
| **De quem é** | **da escola**. Há chave para isso: o `ESCOLA_SLUG`, que a instalação já tem e que nada precisa de inventar |
| **O mecanismo de aplicação** | **no servidor**. Uma preferência da escola não pode viver num navegador — ela vale para todos, e tem de viajar. O caminho já existe: `env.ASSETS` em `motor/servidor/cloudflare.js`, com o HTML roteado ao Worker (`run_worker_first` como lista nos `wrangler.<escola>.jsonc` — só os assets vão direto ao ASSETS, 13/11/2026) |
| **A tabela `PARES` e o «qual paleta o PDF lê»** | a **vigente da escola**. O PDF e o deck seguem a paleta da escola; com uma só paleta por escola, o problema dos doze `:root` não se põe nesta etapa |

**O que a decisão de 18/10 NÃO fecha — e não é esquecimento.**

1. **Os hex das doze combinações continuam a não existir.** A decisão é «de quem», e não «quais».
   Nenhum valor foi inventado: as imagens de referência continuam a ser **estudo**, e a V1 (medir
   cada par contra os fundos reais) continua inteira.
2. **O *quando* — a natureza *A × B*.** Com a preferência na escola, a paleta pode ser escolhida
   **na contratação** (e então é parte do provisionamento, território de **C11/C16**) ou **depois,
   dentro do sistema** (o que está desenhado). As duas pontas terminam na escola; muda **onde o
   valor mora**.
3. **Quem, dentro da escola, pode mudar — respondido em 18/10/2026.** O dono do produto declarou
   a regra do acesso, e ela **é o que o código já faz** para a Produção:

   | Quem | O que abre |
   |:--|:--|
   | **senha da escola** (`SENHA_ADMIN`) | **tudo** — Produção, Estúdio, Área do Professor, lançamento |
   | **professor principal** (`SENHA_PROFESSOR`, o dono) | **tudo** — é o representante da escola |
   | **demais professores** | **não entram na Produção**; abrem o **Estúdio**, a **Área do Professor** e o **lançamento** |

   O portão da Produção é `senhaDaDirecaoOk` — **só** as duas primeiras. Logo o seletor de
   aparência, estando **em Produção**, está no lugar certo: só a escola e o professor principal lá
   chegam, e o que se aplica é a vontade da escola. Isto **fecha a parte da C17** que interessava
   a esta decisão — *quem administra a Produção* — e deixa aberto o resto da C17 (o administrador
   **da plataforma** e o e-mail da L12).

**A quarta dimensão — *quando* a preferência se escolhe, e para quê (a natureza *A × B*).** Uma
avaliação de 16/10/2026 separou **duas coisas que a L13 pode estar a misturar**: **(A)** a
identidade como **escolha de quem já é usuário** — doze combinações, seletor global, preferência
persistida: conforto e pertencimento; e **(B)** a identidade como **instrumento de aquisição** — a
escola reconhece-se numa paleta, e isso serve **quem ainda não é usuário**. A L13 está desenhada
para **A**; servir **B** exige uma decisão de **produto** que ainda não existe: a paleta é escolhida
**na contratação** (como se escolhe o nome — e então ela é **parte do provisionamento**) ou
**depois, dentro do sistema** (o que está desenhado)?

**O que isto faz à C15 — e o que não faz.** Se a escolha for **na contratação** (B), a preferência é
**da escola** e mora no **estado comercial** que a L11 vai criar (território de **C11/C16**) — e a
C15 **encolhe** para o primeiro caminho da tabela acima. Mas ela **não se elimina**: **mudar** a
paleta depois reabre o «de quem», porque o modelo de acesso continua a autenticar **um segredo por
escola**, não uma pessoa (a nota abaixo vale igual). Isto é: a natureza **A × B** é uma **decisão do
dono do produto**, e **precede** a **V0** — ela decide *quando* se escolhe, e a V0 decide *de quem*
é a escolha.

> **Nota honesta, e é uma porta que não se abre por acidente.** `senhaDaEscolaOk` **percorre** a
> lista de professores e sabe **qual** senha bateu: a identidade **existe no dado** e **não é
> usada**. Transformar isso em «quem entrou» é possível — e é **decisão de acesso**, não um efeito
> colateral de um seletor de cores. **Confirma-se em 18/10/2026, e é por isso que o seletor pode
> viver em Produção:** ali o portão é o estreito (`senhaDaDirecaoOk`), e a porta fica fechada aos
> demais professores **sem precisar de identidade**.

*(Afeta L13. **Precede** o desenho da persistência: é ela que decide se há um campo novo no dado da
escola. **Precede também a V0**, e por duas perguntas — «de **quem**» é a escolha, e «**quando**»
ela se faz: na contratação (*B*) ou dentro do sistema (*A*).)*

**C16 — Onde vive o material de cobrança, e o que dele é público.** A proposta de 16/10/2026
(§L11, «A cobrança Pix por arquivo») **desacopla** o **material** da cobrança do **estado**
comercial: o material é o que o banco gera (QR Code, Pix copia e cola, chave, compartilhamento — no
formato que **ainda não se conhece**), e o estado é o que a L11 já modela. Medido, **nada disto
existe** (§2.9); e a arquitetura vigente oferece **dois** caminhos legítimos para o material, com
consequências diferentes:

- **No GitHub** — o material vira **arquivo versionado**, fonte de verdade, com a cadeia de revisão
  do repositório; mas versionar cobrança tem **custo de exposição** (informação privada com
  histórico) e de **atualização** (mudar um estado exige *commit* e *deploy*).
- **No Worker/Cloudflare (KV ou equivalente)** — o material fica como **dado operacional**,
  atualizável sem novo *deploy* completo; mas o KV **não** dá transação nem unicidade — e já é o
  ponto que a **C11** pesa para o **estado**.

O que a decisão tem de fechar, e **nenhum** destes caminhos fecha sozinho: **o que pode ser
público** (o material de pagamento, se a arquitetura o exigir) e **o que tem de ser privado** (o
material bancário, o extrato, o estado); e **qual mecanismo é a fonte de verdade do estado de
pagamento** — que é a **C11**, e **não** se duplica aqui. **Não presumir** que toda cobrança vire
arquivo estático: QR Code, instruções e estado têm requisitos de exposição e de atualização
diferentes. E, qualquer que seja o caminho, a proposta **não** pode criar um **segundo controle de
pagamentos** — os campos e os estados têm de ser os que a L11 define.

*(Afeta L11 (a organização dos arquivos e as etapas de publicação) e a decisão **C11** — com quem
partilha o «onde», sem com ela se confundir. **Precede** a ferramenta local futura: é ela que decide
onde a ferramenta grava.)*

**C17 — Quem é o «administrador» do Sistema Lastro.** A estratégia invoca um **administrador** que
confirma pagamentos (§L11) e recebe o e-mail administrativo (§L12 J4) — e a medição mostra que
**esse papel não existe**: o que existe são **duas senhas**, e nenhuma delas é «o administrador». O
portão da Produção autentica a **direção da escola** (`senhaDaEscolaOk`,
`motor/servidor/bastidores.js:468`), e a raiz autentica **o dono da plataforma** (`SENHA_RAIZ`,
`motor/servidor/raiz.js:32`).

> **Nota de 18/10/2026 — a metade da C17 que interessa à Produção está respondida.** O dono do
> produto declarou a regra do acesso, e ela é a que o código já pratica: **a senha da escola**
> (`SENHA_ADMIN`) e a do **professor principal** (`SENHA_PROFESSOR`) abrem **tudo**, inclusive a
> Produção; **os demais professores não entram na Produção** — abrem o Estúdio, a Área do Professor
> e o lançamento. O portão da Produção é `senhaDaDirecaoOk` (**só** as duas primeiras); a política
> larga (`senhaDaEscolaOk`, que percorre todos os professores) serve ao **dado cifrado do ciclo**, e
> não a este portão — a citação acima confunde as duas, e fica corrigida aqui. **Continua aberto**
> o que a C17 perguntava para o **comercial**: quem confirma o pagamento e recebe o e-mail
> administrativo, quando o candidato é o **dono da plataforma** — que a raiz autentica e que não
> tem `ESCOLA_SLUG`. São dois segredos de **escopos diferentes**, e nenhum deles nomeia uma
pessoa — como a **C15** já mediu, o sistema autentica um **segredo**, não um **usuário**.

A pergunta é de **acesso** (e, porque confirma dinheiro, de **segurança**), e tem três respostas
possíveis, **nenhuma escolhida**:

| Candidato | O que é | O que custa |
|:--|:--|:--|
| **a direção da escola** | o portão que já existe por escola | o dono da plataforma **não** é administrador; quem confirma o pagamento é a própria escola que paga — e **quem paga não deveria confirmar o próprio crédito** |
| **o dono da plataforma** | a senha da raiz, que já existe | a raiz **não é uma escola** e não tem `ESCOLA_SLUG` (**C13**); confirmar exige o contexto da escola, que falta na raiz |
| **ambos, com fronteiras** | a escola administra o seu dado; o dono administra o comercial | exige **desenhar duas fronteiras** e o mecanismo que diz **quem está a agir** — que **não existe** hoje |

**O que decide, e por que precede.** O papel **precede** o desenho da **confirmação** (§L11, a
cobrança por arquivo) e o **destino** do e-mail administrativo (§L12 J4): os dois nomeiam uma pessoa
que o modelo **não tem**. E é a **mesma classe** de lacuna da C11 (não há lado público), da C13 (não
há escola na raiz) e da C15 (não há usuário): **a funcionalidade supõe uma entidade que o acesso não
oferece.**

*(Afeta L11 (a confirmação) e L12 (o e-mail). **Precede** as duas — e é decisão de **acesso**, não
de implementação.)*

**C18 — `pagante` significa duas coisas.** A palavra `pagante` existe hoje com **um** sentido e está
a ser usada com **outro**: no andaime, `raiz/escolas-habilitadas.json` → `pagante: true` é **trava
de expurgo** — significa «escola pagante — **não se apaga**» (`motor/servidor/raiz.js:73-74`,
`:243`); na L12, `pagante` é **estado comercial**, um dos quatro (`gratuito` · `solicitou` ·
`pagante` · `expirado-sem-contratar`, §L12 entrega (f)). São **dois significados**, a mesma palavra,
e **nenhum** deles foi definido: a trava diz apenas «não apagar», e o estado diz apenas «pagou» —
mas **o que faz uma escola ser `pagante`** (ter **plano activo**, ou **já ter pago pelo menos uma
vez**?) não está escrito em lugar nenhum, e a diferença decide o estado `expirado-sem-contratar`.

**Por que isto não é preciosismo.** Duas consequências concretas: **(1)** um campo com dois
significados é uma fonte de defeito — quem lê `pagante` no andaime espera «não apagar», quem o lê na
L12 espera «contratou», e o código passa a depender de **qual** dos dois se quis dizer; **(2)** a
L12 **não pode** definir os quatro estados sem responder à primeira pergunta, porque `pagante` é um
deles. As duas decisões que isto pede: **renomear** um dos dois (a trava do expurgo e/ou o estado
comercial), e **definir** o que faz uma escola ser `pagante`. **Nada foi renomeado** — registar a
colisão é o que esta entrada faz.

*(Afeta §2.9 (o andaime), §L12 (os quatro estados) e a L9 (o plano que os precede). Não é decisão de
arquitetura: é de **vocabulário** — e de vocabulário que o dinheiro vai ler.)*

**C19 — O que é uma «turma pronta», e de quem é o ritmo.** A pesquisadora, a 01/11/2026, deu ao
botão «Carregar as turmas iniciais» um destino comercial: «carregar já turmas prontas, tudo pronto,
montado já para o professor […] eu quero poder vender isso no futuro» (frente **L14**). A decisão
tinha duas metades. **A primeira está fechada, e a segunda estava mal posta — o ritmo já existe.**

- **A extensão — RESOLVIDA a 02/11/2026, e a resposta é «depende do plano contratado».** A
  pesquisadora: no **Básico e no Intermediário** a turma pronta é **configuração** (nome, nível de
  referência, associações turma↔termo — o esqueleto); no **Avançado** é **configuração e conteúdo
  pedagógico**, e é o **cliente** que escolhe se quer gerar o conteúdo ou só configurar. Isto fecha
  a metade que a C19 deixava aberta e dá à **L14** o tamanho que ela não tinha: a oferta tem **duas
  naturezas**, e o plano decide qual.
- **O ritmo — CORRIGIDO a 02/11/2026: não está em aberto, e nunca esteve.** A primeira redação desta
  entrada dizia que as três saídas (a/b/c) decidiam «quantas perguntas a carga faz». **É falso, e a
  medição está no código:** o ritmo é **obrigatório no cadastro da turma**, e o servidor recusa
  três vezes sem ele — gravar a turma (`bastidores.js:7402`), atribuí-la a um professor
  (`:7463`) e gerar o ciclo (`:8203`, `:8343`), sempre com a frase que nomeia o que falta. O
  formulário pede **os dias da semana e a hora de início de cada um**, a **duração de cada aula** e
  o **início e o fim do período** (`:3174`–`:3190`); a **frequência** não se digita — ela é a
  contagem dos dias, derivada (`frequenciaDaTurma`, `:822`). E o cartão da turma **diz o que
  falta** (`:1957`).

  A pergunta certa nunca foi «quem fornece o ritmo ao catálogo»: é **«o ritmo pode ir dentro do
  pacote?»**, e a resposta é **não** — ele é do **contrato da escola**, não do conteúdo, e a mesma
  «Balé Nível 1» é 2×/semana numa escola e 3× noutra. O que resta não é uma decisão de modelo: é uma
  **consequência para a oferta** — a turma pronta vende-se **sem ritmo**, e o ritmo entra no ato de
  contratação, onde já entra hoje, obrigatório. Nada a construir; **a L14 deixa de ter esta lacuna**
  e passa a ter de o **dizer** na oferta.

**O que fica decidido, e já está feito:** o aviso. O botão **diz o que não traz** — no `confirm`, e
não em prosa fixa na página (a regra da casa é que o formulário não explica): «Vem o nome e o nível
de referência de cada turma — NÃO vem o ritmo (dias, hora, duração e período)». Com o ritmo
localizado como **do contrato**, este aviso deixa de ser uma lacuna por resolver e passa a ser a
**frase certa**: o que se carrega é a configuração, e o ritmo declara-se depois, na turma, onde é
obrigatório.

*(Afeta §L14 (a frente que isto destranca), §L8 (o valor) e a L9 (a trava por plano). A metade do
ritmo **fechou-se pela negativa** — não há decisão a tomar, há uma consequência a escrever na
oferta; a da extensão é **comercial**, e está resolvida.)*

**C20 — O que o Lastro observa: três aspectos macro, e a Regra 4 pede um quarto que ninguém declara.**
A pesquisadora declarou, a 02/11/2026, o eixo que **qualquer modalidade** tem de ter — não é do balé
clássico, é do que se observa em dança:

- **Força e flexibilidade** — «a gente tem que ter isso, para o balé clássico e para qualquer outra
  habilidade que a gente queira em dança, em qualquer modalidade»;
- **o elemento da técnica, do código** — «o balé clássico é a técnica do balé clássico, a codificação
  do balé clássico, qualquer que seja a tradição. Marta Graham é a técnica, release é a técnica, o hip
  hop tem as suas técnicas também, a dança de salão também tem»;
- **a poiésis** — «a parte da expressividade, a parte do olhar, a parte da condução que o professor faz
  através do contexto, através do processo pedagógico dele, através do estímulo e transmissão da
  oralidade, através da história da dança. E é por isso que a gente tem o vídeo e é por isso que a
  gente tem a música, é por isso que a gente tem os *pas de bras*».

**E é aqui que a contradição se mede.** A **Regra 4** usa a expressão «pré-requisitos de **força e
flexibilidade**» — o primeiro dos três aspectos —, mas o **campo** que a alimenta no plano de ensino é
«**Condições do espaço**»: «o que a sala e o material precisam ter». São duas coisas diferentes com o
mesmo nome de regra, e o documento da aula dizia a primeira por cima do conteúdo da segunda. Corrigido
o título (02/11/2026), **a contradição que sobra é do modelo**: a força e a flexibilidade **existem** —
estão na **anamnese**, em campos que já se perguntam (`flexibilidade-dos-isquiotibiais`,
`flexibilidade-dos-adutores`, `controle-de-carga-no-demi-grand-plie`, …), e desde 02/11/2026 chegam ao
**ponto de partida** do PO com os quinze campos que ela escolheu. O que está por decidir é **o que a
Regra 4 quer dizer**: (a) passa a falar do espaço e do material, e a força e a flexibilidade ficam
onde estão (a anamnese → o PO); ou (b) nasce no plano um campo próprio para elas, e o «Condições do
espaço» fica só com a sala.

**A consequência para o produto, e é a que interessa a este documento:** se os três aspectos são o que
o Lastro observa, eles são **a taxonomia das dimensões** — hoje o eixo («Técnica») é declarado no
conteúdo do PO, e nada impede que os outros dois passem a ser eixos de primeira classe. Isso toca a
**L1** (o dicionário de campos), a **L10** (o vocabulário do domínio que falta) e a ligação
bloco ↔ dimensão (**P1**), porque um eixo a mais é uma dimensão a mais a ligar.

**Onde cada um dos três já existe hoje — medido a 02/11/2026, e é o que dá tamanho à C20.** A
primeira leitura desta contradição dizia «o modelo tem um eixo só, e é o técnico». É verdade sobre a
**string** e falso sobre o **modelo**: `"eixo"` aparece **uma vez**
(`porta/po/conteudo/po.json:196`) e o rótulo da dimensão é montado por concatenação — `doPlano.eixo` +
`" — "` + o bloco —, o que dá, no envelope da `batata`, `["Técnica — Barra", "Técnica — Centro",
"Técnica — Musicalidade", "Técnica — Expressão"]`. O eixo não é uma classificação: é um **prefixo**,
e come os dois blocos que não são lugares na sala.

| Eixo | Onde já existe | O que lhe falta para ser eixo |
|:--|:--|:--|
| **Corpo** | anamnese (15 campos: 7 de flexibilidade, 8 de força) · PO `linha-de-base` e `restricoes` · PO `inclusao`/`exclusao` · o recorte da **Audição/Elenco** · Regra 4 (o plano deixou de perguntar o corpo a 07/11/2026) | a **ligação ao exercício**: nenhum verbete diz o que o movimento exige do corpo |
| **Técnica / código** | `notacao.json` (verbetes, gramática, sinais) · `vocabulario.json` (93 termos, 8 categorias) · `progressao.json` · plano (blocos, volume, sequência) · PO (dimensões e itens) | a **haste declarada**: nada diz que estes são ramos do mesmo eixo |
| **Expressão / poiésis** | música (verbete + sequência + §4) · repertório (bloco 10) · vídeo de referência (bloco 9) · 4 termos de `qualidade` · as dimensões «Musicalidade» e «Expressão» do PO | um **lugar declarado**; e o que não existe mesmo: **oralidade, história da dança, carácter** |

**E o objetivo, que a pesquisadora apontou como o sítio do «olhar», não é um quarto eixo — é o
cruzamento.** Já existe, duas vezes, no plano: `estrutura-de-cada-aula` marca «onde cada objetivo é
trabalhado» **por bloco** (na `batata`: `["Barra", "Centro", "Musicalidade", "Expressão"]` — o
objetivo já atravessa técnica e poiésis), e cada linha de `aula-1-sequencia` traz `Objetivo
específico` + `Bloco` + `Conteúdo do nível` + `Tempos` + `Compasso`. Dos quatro elementos que a frase
dela decompõe — técnica, música, contexto pelo vídeo, e exigência de corpo —, **três já estão ligados
à linha do objetivo; o corpo é o único que não está.**

**Decidido a 02/11/2026, e é a alternativa (b).** A pesquisadora: «você vai colocar, ó, antes da
música e vídeo de referência você vai colocar esse item que é relacionado a força e flexibilidade,
que é o aspecto físico, o aspecto do corpo das meninas». O **plano de ensino ganhou o bloco 10,
«Aspecto físico — força e flexibilidade»** — e ele é **lido, não escrito**: consolida as anamneses
das alunas da turma por aspecto (nunca uma linha por aluna) e marca como **ponto de atenção** quem
não está no melhor nível, usando a **ordem das opções da própria anamnese** como régua. O «Condições
preliminares» fica com o espaço e o material, e o §2 da aula passou a dizer «(o espaço e o material)»
no título, para não voltar a ler-se como se fosse a força e a flexibilidade. **O que sobra por
decidir é só a redação da Regra 4**, que é texto congelado (`CONGELAMENTO.md`) e continua a usar a
expressão «pré-requisitos de força e flexibilidade»: ou se lhe dá o sentido do bloco 10, ou se
declara que essa expressão quer dizer o espaço e o material, e a força e a flexibilidade vivem no
bloco 10. A decisão é dela, e não se toma por dentro do gerador.

*(Afeta §L1, §L10, a ligação bloco ↔ dimensão (P1) e a decisão da Regra 4. A metade da taxonomia é de
**domínio**; a do campo no plano é de **formulário**.)*

**C21 — A Regra 15 foi substituída, e o motor dos verbetes está prometido.** Duas coisas de
02/11/2026, e nenhuma das duas é uma contradição: são o que muda no que este documento assume.

- **A Regra 15** («bloco próprio em cada aula + arquivo paralelo do ciclo») foi **substituída pelo
  que o código faz** — o **verbete** declara a grade de contagens por música, a **sequência do
  plano** declara os tempos e o compasso, e a **§4 da aula** consolida os dois. O `REGRAS.md` é
  congelado e ganhou uma **nota de substituição** com motivo declarado. A consequência para este
  documento: **a L1 (o dicionário de campos) já tem um pedaço feito** — o vocabulário da modalidade
  e o alfabeto da notação são chave-valor no repositório, e a musicalidade é o primeiro domínio em
  que a chave-valor do verbete virou documento. O que ainda não é dado é o **dicionário do que
  acontece** (`catalogo-seed.js`), indexado por notação.
- **O motor dos verbetes**, anunciado pela pesquisadora: «essa parte toda aqui dos verbetes vai ter
  que gerar um motor, e a gente vai criar arquivos JSON de chave e valor para o dicionário, para o
  syllabus e para outras propostas que eu vou te apresentar». **A proposta não existe ainda**, e ela
  pediu tempo para ler este documento antes de a trazer. Fica registado — e **nada se desenha antes
  de a proposta existir**. Quando vier, o sítio é este: é a **L1** com um segundo consumidor, e é o
  que decide se o dicionário do que acontece sai do código para o repositório.

*(Afeta §L1, a L10 e a decisão da Regra 15, que fica fechada. A metade do motor é de **produto**; a
do dicionário é de **dado**.)*

**C22 — O verbete é o átomo de um syllabus: quatro degraus, e a viabilidade de cada um.** A
pesquisadora trouxe, a 02/11/2026, a leitura que dá nome ao que o sistema já faz sem o dizer: quando
o professor define um elemento técnico pelo dicionário, diz em que posição e direção ele acontece,
gera a notação e o guarda à espera de uma aula, **não está a fazer «um verbete» — está a construir a
unidade mínima de um syllabus.** Daí saem **quatro** produtos, e não três, com bloqueios distintos.

**O que o átomo é hoje, medido** (é a base de tudo): `biblioteca/modalidades/bale-classico/`
`notacao.json` **v15** — 11 verbetes, **13 músicas**, **43 células**, cada célula com `contagem`,
`categoria`, `sinais` e `descricao`; 11 dos 11 verbetes declaram `posicao` (membro + termo), e 8 dos
13 pares `cobre == tempos`. O `vocabulario.json` tem **93 termos** em 8 categorias (passo 23,
direção 20, salto 17, posição 13, ligação 9, giro 6, qualidade 4, conceito 1), 59 com descrição e
30 com `fonte` de dicionário. O `progressao.json` tem 13 turmas e 9 associações. E a cadeia já existe
de ponta a ponta: catálogo → `semear-catalogo` → `turma-conteudos` → `Conteúdo do nível` da sequência
(`plano.json`, `selecoes["Conteúdo do nível"].fonte = "termosDaTurma"`) → aula, plano, captura,
notação, glossário.

**Os quatro degraus, e o que bloqueia cada um.**

| # | O que se vende | Existe? | O que bloqueia, medido |
|:--|:--|:--|:--|
| **1** | **Dicionário** — o vocabulário e os verbetes | **sim**, o conteúdo | **a separação catálogo × escola** e a **licença**. O `POST /api/bastidores/termo` grava em `biblioteca/modalidades/bale-classico/vocabulario.json` (`termo-repo.js`), que é o **catálogo** — uma escola que acrescente um termo altera o catálogo de todos. E não há `LICENSE`, e a licença está **a definir desde 18/09/2026** (`REGISTRO.md:109`) — a **decisão de 02/11/2026** está na `ARQUITETURA-GERAL.md` §10 |
| **2** | **Syllabus** — a sequência por nível, com os três eixos por unidade | **parcial**: há ordem (13 turmas, 9 associações), não há programa | **a camada pedagógica do verbete** (exige/ensina/expressa) não existe em nenhum dos três ficheiros, e **os três eixos não são eixos** — são prefixo de rótulo (ver **C20**) |
| **3** | **Aula pronta** — a sessão montada | **a mecânica sim**, o objecto vendável não | o mesmo do syllabus, e a **natureza da oferta**: no Básico/Intermediário é configuração; no Avançado é configuração + conteúdo (**C19**, resolvida) |
| **4** | **Gerador** — a ferramenta que produz 2 e 3 a partir de 1 | **não** | depende dos três acima; é o plano Avançado da L8/L9 |

**A escada é de baixo para cima, e a ordem não é preferência — é dependência.** O dicionário pode
vender-se assim que houver separação e licença; o syllabus precisa da camada pedagógica e dos eixos;
a aula pronta precisa do syllabus; o gerador precisa de tudo. Vender o gerador primeiro é vender a
máquina antes de haver o que ela produz.

**Correção de 02/11/2026 — o gerador não é o quarto produto: é o MEIO.** A pesquisadora fechou a
decisão no mesmo dia, com palavras próprias: «o gerador que daí entrega, né, a aula pronta, o
syllabus e o dicionário». Ou seja, **o que se vende são três coisas** (dicionário, syllabus, aula
pronta) e o gerador é o que as produz — e é por isso que o Avançado «recebe as benesses» e o Básico e
o Intermediário «fazem tudo». O degrau 4 da tabela acima **não sai**: ele continua a ser o último a
existir, mas deixa de ser um produto na prateleira e passa a ser a **condição** dos outros três. A
escada passa a ler-se **três produtos + um motor**, e o motor é **um só** — a medição que o sustenta
está no [PLANO-PRODUTOS-DO-MOTOR.md](./PLANO-PRODUTOS-DO-MOTOR.md) §3.

**A viabilidade do motor — o veredicto, e o que o sustenta.** **É viável, e o átomo já tem a forma
certa**: chave-valor, por música, com a notação derivada e não escrita (o `motor/nucleo/notacao.js`
compõe `[Pé: 5ª → +]` a partir de `categoria` + `sinais`), e os três consumidores que já o leem — a
aula, o plano e o glossário. Um motor que gere produtos a partir do dicionário **não precisa de um
modelo novo**; precisa de quatro coisas, e três delas são de **arrumação**, não de invenção:

1. **uma identidade estável por unidade.** Hoje o verbete é chaveado pelo **nome** do exercício, e o
   `PUT /api/bastidores/termo` **recusa** mudar o nome de um termo em uso justamente porque o `id`
   deriva dele. Para vender e versionar, a unidade precisa de `id` próprio e de versão — e é a
   **L2** (identidade estável), já aberta;
2. **a separação catálogo × adições da escola** (ver o degrau 1) — é o **pré-requisito**, não um
   detalhe: sem ela, o catálogo que se vende é o mesmo ficheiro que a escola edita;
3. **a camada pedagógica por unidade** — três campos, e são **de conteúdo** (P-16): o que a unidade
   **exige** do corpo, o que ela **ensina** (o eixo prioritário) e o que ela **expressa** (música,
   carácter, história, oralidade). Sem eles o syllabus é uma lista de exercícios;
4. **uma leitura só do vocabulário.** Medido, há **duas**: `lerModalidade` lê do **GitHub** e
   `termos()` lê do **bundle** (`CATALOGO.TERMOS`, `require` do JSON). É por isso que o termo criado
   aparece na lista local e não no plano até ao deploy. Um motor que gera produtos não pode ter duas
   frescuras diferentes para a mesma fonte.

E há um **pré-requisito de integridade** que não é de arquitetura e é o mais barato de todos:
**4 das 13 músicas do alfabeto têm `cobre` diferente dos tempos** (Rond de jambe en l'air 3 em 4,
Battement dégagé 6 em 4, Battement fondu 6 em 2, Relevé 1 em 2) — o `Plié`, que era o quinto, deixou
de ser inconsistente a 02/11/2026, quando as células passaram a ser contadas por **pista** (pernas e
braços correm em paralelo) e a régua passou a ser a maior. Um motor que gere
produtos a partir de átomos inconsistentes gera produtos inconsistentes — e desde 02/11/2026 a
gravação **recusa** esses verbetes, o que quer dizer que os quatro não podem ser regravados sem
correção. **É a primeira tarefa do degrau 1, e é de conteúdo, não de código.**

**O que não está decidido, e é dela.** O que sobe para este documento e com que palavras; se os três
eixos passam a primeira classe (C20); e a ordem comercial entre os degraus. **Nada foi desenhado nem
alterado no código por causa desta entrada** — o que ela acrescenta é a **medição**, e o veredicto de
viabilidade.

*(Afeta §L1, §L2 (identidade estável), §L10, a C19, a C20 e as frentes L8, L9 e L14. A metade do
motor é de **produto**; a da camada pedagógica é de **conteúdo** (P-16); a da separação é de
**dado**.)*

**C23 — A escada de assinatura: o degrau do meio só se vende com a capacidade que decidiu
subir.** Aberta e **resolvida a 10/11/2026**, no mesmo dia; o que fica é o registo do que a
aritmética mostrou — e a pergunta de preço que ela deixa.

**O que está decidido.** A capacidade cobra-se por lote, com **uma só regra**: triplicar a
quantidade custa 5/3 do preço — 1 professor por R$ 30 ou 3 por R$ 50; 10 alunos por R$ 30 ou 30
por R$ 50. Em ambos os eixos o preço por unidade cai **−44%** do primeiro lote para o segundo, e o
lote é **recorrente** (entra na mensalidade, não se paga uma vez). A assinatura é
R$ **69,90 · 99,90 · 139,90**, com a capacidade incluída de **1 prof/10 alunos · 3/40 · 6/90**.

**O defeito que a medição encontrou, e a correção.** Com a primeira escala (`2/25 · 4/60`), o
passo de preço do Básico para o Intermediário era **R$ 30** — e um lote de **30 alunos custa os
mesmos R$ 30**. A capacidade incluída quase não comprava capacidade: o Intermediário ganhava em
**2 dos 15 perfis**, e o Básico ganhava no **miolo do mercado** (solo, uma a quatro turmas). O solo
que precisava de alunos ficava no Básico e comprava um lote; o degrau do meio era vendido pelas
**14 consultas**, e não pela capacidade — contra a intenção declarada.

**A decisão: subir a capacidade incluída e manter o preço.** É a alavanca. Medido sobre quinze
perfis de escola:

| Perfil | Básico | Intermediário | Avançado | Contrata |
|:--|--:|--:|--:|:--|
| 1 prof · 10 alunos | **69,90** | 99,90 | 139,90 | Básico |
| 1 prof · 20 alunos | **99,90** | **99,90** | 139,90 | empate |
| 1 prof · 25 alunos | 119,90 | **99,90** | 139,90 | Intermediário |
| 1 prof · 30 alunos | 119,90 | **99,90** | 139,90 | Intermediário |
| 1 prof · 40 alunos | 119,90 | **99,90** | 139,90 | Intermediário |
| 1 prof · 60 alunos | 169,90 | 149,90 | **139,90** | Avançado |
| 2 prof · 25 alunos | 149,90 | **99,90** | 139,90 | Intermediário |
| 2 prof · 40 alunos | 149,90 | **99,90** | 139,90 | Intermediário |
| 3 prof · 40 alunos | 169,90 | **99,90** | 139,90 | Intermediário |
| 3 prof · 50 alunos | 199,90 | **129,90** | 139,90 | Intermediário |
| 4 prof · 60 alunos | 219,90 | 179,90 | **139,90** | Avançado |
| 6 prof · 80 alunos | 299,90 | 229,90 | **139,90** | Avançado |
| 6 prof · 90 alunos | 319,90 | 249,90 | **139,90** | Avançado |
| 8 prof · 100 alunos | 349,90 | 299,90 | **219,90** | Avançado |
| 8 prof · 120 alunos | 399,90 | 349,90 | **239,90** | Avançado |

**O Intermediário passa a ser o plano mais vendido: 7 dos 15 perfis** (era 2), e vence em
todo o miolo — do solo com duas turmas à direção com três professores. O Básico fica com o
professor de uma turma; o Avançado, com a escola de três professores para cima. **A intuição do
dono do produto («no Intermediário fica interessante contratar os dois») realiza-se por
aritmética**, e não por desconto.

**O preço dessa decisão, medido — e é o que fica em aberto.** A capacidade incluída subiu e o preço
não; logo, **a escada só perde receita**. Contra a escala anterior (`1/10 · 2/25 · 4/60`), os mesmos
quinze perfis rendem **R$ 490 a menos por mês** — e a perda concentra-se exatamente onde a decisão
quis ganhar: **R$ 20** no solo com 30 e com 40 alunos, **R$ 40** no de 2 professores com 40 e no de
3 com 40, **R$ 10** no de 3 com 50, **R$ 100** em cada uma das escolas de 6 professores (passam a
pagar R$ 139,90 onde pagavam R$ 239,90) e **R$ 80** em cada uma das de 8. Nos outros **seis perfis
o preço não muda** — muda só o plano que se contrata. E a geometria **deixa de ser constante**: o
preço por turma-equivalente cai **−59%** do Básico para o Intermediário e **−35%** do
Intermediário para o Avançado (era −37% nos dois). A regra que sobrevive é a essencial — **cai
sempre** —; a que morre é «cai no mesmo percentual».

**A alternativa, para o dia em que a margem apertar** (não aplicada): manter a geometria constante
exigiria **R$ 69,90 · 154,13 · 208,07** — o que dobra o preço do Intermediário e, medido,
**devolve o plano ao problema de origem** (o Básico volta a ganhar em 8 de 15 perfis). Ou seja: **a
constância do desconto e a venda do degrau do meio são incompatíveis** com esta distribuição de
consultas. Escolheu-se o degrau do meio — e está certo: o produto precisa de um meio, não de uma
curva bonita. Um meio-termo existe e não foi escolhido: `69,90 · 119,90 · 169,90` dá receita
intermédia (**+R$ 320** sobre a decisão) ao custo de o Intermediário vencer em 4 de 15 em vez de 7.

**As outras duas decisões, do mesmo dia.**

- **A aresta dos 30 alunos FICA DECLARADA.** De 30 para 31 alunos o lote salta de R$ 50 para
  R$ 80. Não se cria um terceiro lote: a resposta à aresta é a **assinatura de cima** (o
  Intermediário inclui 40), e um lote de 90 a R$ 83,35 só serviria a quem já devia estar no
  Avançado. A tela diz o salto antes do clique; o preço não se esconde.
- **A régua dos 20% por professor adicional MORRE.** 20% de R$ 69,90 são R$ 13,98, que não fala com
  os R$ 30 do lote — e o mesmo professor custaria 2,2× mais só por a escola ter escolhido um plano
  com mais consultas, o que contradiz «ortogonal». A matriz substitui a sobretaxa por um preço
  unitário; é **mudança comercial declarada**.

**O teto é 6 professores e 90 alunos, e acima disso a escola fala com ela (15/11/2026).** A
pergunta de preço que esta decisão deixava em aberto fica **respondida**, e a resposta não é subir
o preço: **6/90 é o teto da escada**, e uma escola maior não contrata um plano maior — ela
**procura a proprietária**, que refaz o preço para aquele caso. O número não precisa de crescer
porque há um caminho declarado para o que não cabe nele, e é isso que impede a tabela de ser ao
mesmo tempo o máximo e a única resposta.

Com isso, a receita que a decisão custou (**R$ 490/mês** nos quinze perfis medidos) deixa de ser
uma perda em aberto e passa a ser o **preço de um teto explícito**: abaixo de 6/90 vende-se por
tabela; acima, vende-se por conversa. As duas coisas são compatíveis porque são degraus
diferentes de decisão, e não duas versões da mesma tabela.

*(Afeta §L8 (a escada e o calculador), §L9b (a capacidade incluída) e a distribuição comercial de
[PLANO-PERGUNTAS-DA-PROVENIENCIA.md](./PLANO-PERGUNTAS-DA-PROVENIENCIA.md) §5 — **que não muda**:
as consultas de cada degrau são as mesmas, 7 · 14 · 46.)*

---

**C24 — O plano de entrada é menor do que o menor uso já declarado.** Aberta a 17/11/2026 pela
aritmética da auditoria (§L9f) e **RESOLVIDA no mesmo dia** pela resposta da proprietária. O registo
fica, porque a pergunta era boa e a resposta é curta.

**O que a conta mostrava.** O §L9c registou, a 16/11/2026, que o consumo se conta em **aulas
lançadas** e que «são **no mínimo 5 por dia**». Cinco por dia em 22 dias úteis são **110 aulas por
mês**. A franquia do **Básico** — a unidade comercial declarada nesta rodada — é de **100 aulas por
mês**. O degrau de entrada parecia vender menos do que o menor uso já declarado.

**A resposta dela, e é decisiva:** «É uma escola. Uma escola no **tamanho máximo**, exatamente.»
As 5/dia são o consumo de uma escola **no tamanho máximo**, e não de qualquer escola — a pergunta era
se o mínimo de 5/dia fora dito a pensar na escola de uma turma ou na escola no seu tamanho máximo, e
a resposta é a segunda.

**O que isso fecha.** Uma escola do **Básico** é **1 professor, 1 turma**, a 3 lançamentos por semana
— ~**13 aulas/mês**. A franquia de 100 é **sete vezes e meia** o que ela usa. **O degrau de entrada
está folgado, não apertado; não havia contradição — havia duas frases a falar de escalas
diferentes.** E há uma consequência de desenho que vale registar: para chegar às 100 aulas «aos
pouquinhos» uma escola teria de ser ~8× a escola mínima, logo **a extensão não serve o crescimento
miudinho a partir do Básico** — serve a escola que já é grande e precisa de mais um professor-de-aulas
do que a franquia dá.

*(Afeta §L9f ponto 10 (a capacidade) e §L8 (a escada). A taxa de uso continua **declarada** e não
medida — não há escola pagante a lançar aulas.)*

---

**C25 — A escola no tamanho máximo gasta 110 ou 440 aulas por mês.** Aberta a 17/11/2026 **pela
resposta que fechou a C24**, e **RESOLVIDA no mesmo dia** pela proprietária.

**O que a conta mostra.** A resposta da C24 fixa o consumo de uma escola no tamanho máximo em
**110 aulas/mês** (5 por dia × 22 dias). O §L9c, ao calcular o teto de 20 professores e 500 alunas,
usou outra conta para a **mesma** escola: «20 professores × 1 aula/dia × 22 dias» = **440 aulas/mês**.
**As duas descrevem a escola no tamanho máximo e diferem por um factor de quatro.**

**O que muda, e não é pouco.**

| leitura | aulas/mês na escola máxima | capacidade na cota (1.478 aulas) | o plano que essa escola compra |
|:--|--:|--:|:--|
| a da C24 | **110** | **13 escolas** | **Básico + 1 pacote (+20) = R$ 79,90** |
| a do §L9c | **440** | **3 escolas** | **Avançado = R$ 139,90** |

**É a diferença entre 13 escolas na cota gratuita e 3 — e entre a escola grande pagar R$ 79,90 ou
R$ 139,90.** E a segunda coluna explica-se: a 440 aulas o Avançado vence as alternativas
(Intermediário + 140 aulas de extensão custaria R$ 169,90 contra R$ 139,90), enquanto a 110 aulas a
rota mais barata é o Básico com um pacote. **A mesma escola, o mesmo produto, R$ 60 de diferença por
mês.**

**A pergunta que decide:** a escola máxima lança **5 aulas por dia** (uma escola de 20 professores
onde só cinco lançam por dia, o que é plausível em dias rotativos) ou **uma aula por professor por
dia** (440)? As duas são hipóteses de trabalho, e nenhuma foi medida — **não há escola pagante a
lançar aulas**, e é essa a razão pela qual o número não se pode derivar.

**A decisão dela, e a razão:** «Eu acho que a gente tem que contar com a capacidade **menor**, né?
Para a gente ser prudente.» Conta-se **440 aulas/mês** para a escola no tamanho máximo — a leitura
conservadora, **3 escolas** na cota gratuita e não 13. E a razão pela qual o número real não se pode
derivar hoje é a que fica registada: «a gente não sabe como é que a escola vai adotar de fato dentro
do seu negócio de verdade, se ela vai pagar percentual para o professor ou se ela vai pagar por hora
aula.» O número depende de um **modelo de negócio da escola** que ainda não existe; planeia-se com o
pior caso e mede-se com o contador quando houver escolas a lançar. *(Afeta §L9f pontos 7 e 10, §L8 e
a receita projectada. O `planos.json → teto.aulas` continua `null`, e por outro motivo: a promessa
comercial é a franquia — 100/300/800 à data desta decisão, **130/320/500 desde 25/11/2026** —, e o
teto de aulas era a capacidade da infraestrutura, que esta decisão fixa na leitura conservadora de
440 aulas/mês. Nota de 27/11/2026: a capacidade **derivada** de 440 mudou com a unidade medida de
2,0 min/aula — de 3 escolas para 1,7, isto é, uma; ver
[PLANO-CONTADOR-DE-AULAS.md](./PLANO-CONTADOR-DE-AULAS.md) §7.2.)*

---

## 4. As frentes

Dezasseis frentes. Cada uma traz os oito itens pedidos. A **prioridade** é sugerida — a decisão é sua.
A **L16** entrou a 09/12/2026, por um facto externo ao repositório — a reforma tributária —, e é a única
cuja especificação **não se pode fechar lendo o código**: depende de uma norma que muda.
A **L13** (a identidade visual como escolha, 16/10/2026) **não reordena nada**: entra em **P3**, com
o mesmo peso da L12, e o motivo está declarado na própria frente. A classificação do que existe
hoje está em **§2.10**; o catálogo pergunta por pergunta, em **§7**; e a cobertura de cada requisito
— dos dois textos, da **estratégia comercial de 16/10/2026** e da **atualização da identidade
visual** —, em **§8**.

**Quadro-resumo** (para priorizar — o detalhe de cada frente está na sua secção):

| # | Frente | Prioridade | Destranca | Depende de |
|:--|:--|:--|:--|:--|
| **L1** | Dicionário de campos: chave-valor para os 111 nós | **P0** | L2, L4, L6, L10 | — |
| **L2** | Identidade estável das entidades e das referências | **P0** | L3, L4, L6, L9 | — (cruza L1 em `sujeitos`) |
| **L10** | O vocabulário do domínio que falta (contexto · componente · intervenção · resposta) | **P1** | 4 das 8 perguntas (§7) | L1, L2 · **decisão de conteúdo (P-16)** |
| **L5** | **Versão explícita do plano publicado** — a que o lançamento referencia | **P1** | L3, L6 | **desenho completo**: C3 decidida · **S1–S4 aprovadas** · **S5–S7 decididas** (15/10/2026) |
| **L3** | O lançamento e o envelope deixam de ser rascunho | **P1** | L4, L6 | L1, L2 · decisão **C1** · **carrega a referência de versão de L5** |
| **L4** | Mapa de relações e índice | **P2** | L6 | L1, L2, L10, L3 |
| **L6** | O catálogo de consultas determinísticas | **P2** | L9 | L1–L4 **+ L10** |
| **L7** | A fronteira da IA e a medição de uso | **P2** | L9 | (independente do dado) |
| **L8** | Composição comercial e a fonte única dos valores | **P3** | L9 | confirmação dos valores (**C8**) |
| **L9** | Cotas, habilitação e limites por plano | **P3** | — | L6 + L7 + L8 · decisão **C2** |
| **L11** | A porta paga: cobrança, verificação e liberação de escolas | **P2** | o lado público da porta | L8 (o valor) · **decisão C11** (onde vive o estado) · **C16** (onde vive o material de cobrança) · **C17** (quem é o administrador que confirma) · **dependências externas** (provedor) |
| **L12** | A jornada comercial: a oferta, o período gratuito e a comunicação | **P3** | a contratação | L8 (o valor) · L9 (a trava) · **C12** (as durações) · **C13** (onde a página vive) · **C17** (o administrador do e-mail) · **C18** (os quatro estados e o que é «pagante») · **o canal** (externo) |
| **L13** | A identidade visual como escolha: o catálogo das doze combinações | **P3** | — (não destranca frente nenhuma) | o contrato de forma (`IDENTIDADE-VISUAL.md`) · **C15 decidida em 18/10/2026: a preferência é da escola**, e o mecanismo é o servidor · o *quando* (*A × B*) continua aberto, e decide **onde o valor mora** |
| **L14** | O catálogo de turmas prontas — a oferta que se vende | **P3** | uma fonte de receita nova, e o primeiro conteúdo vendável | L8 (o valor) · L9 (a trava) · L11/L12 (a venda) · **decisão C19** (o que é «turma pronta») · **o ritmo do catálogo** (ver a frente) |
| **L16** | **A nota fiscal de serviço** — a Lastro para a escola, e cada professor para a escola que o contrata | **P4** | a conformidade fiscal do produto e dos professores | **a verificação da norma** (§L16) · L8 (o valor) · L11 (quem paga, e quanto) · o emitente municipal e o certificado (externos) |
| **L17** | **O canal de chamados** — a escola pede a liberação de acesso, e o pedido leva o IP, a rede e o aparelho de quem pediu | **P2** | a campainha do portão da 0a, e o pedido de liberação de dispositivo | **L14** (o portão por escola) · a **API da Meta** (só para a metade do WhatsApp) |

> **A trilha mais curta até valor entregue:** L1 + L2 → L3 → L4 → **T01 ou P01** (as duas únicas
> perguntas do catálogo que ficam viáveis sem decisão de conteúdo — §7). O resto do catálogo
> espera por L10.

### L1 — Dicionário de campos: chave-valor para os 111 nós

- **Objetivo e justificativa.** Cada campo dos três formulários passa a ter **chave estável,
  declarada e independente do texto visível**, com significado, tipo, origem, obrigatoriedade e
  relações — de modo que uma alteração de redação na interface não rompa o que já foi
  registado. É a base de tudo o que vem depois: sem chave estável, nenhuma consulta, nenhum
  índice e nenhuma proveniência se sustentam.
- **Situação atual.** O `id` do nó é estável e vive no conteúdo (`porta/**/conteudo/*.json`);
  o envelope é chave-valor por `id` do nó (`respostas.<id>`); **mas** a chave no documento
  derivado é **derivada do rótulo** (`chaveDaColuna`, `tools/lib-extracao-md.js`) — e o
  precedente certo existe **só** na folha de captura (`_declaracao.porVariante.…colunas.<rótulo>
  → {chave, tipo}`). Ver §2.4 e §2.2 (101 dos 111 nós são texto simples).
- **Lacunas.** (1) Não existe dicionário único dos 111 nós; (2) a chave derivada do rótulo muda
  quando a redação muda; (3) não há campo declarado «documentos/consultas que usam este campo»;
  (4) não há versão da definição do campo; (5) a distinção valor informado × valor derivado
  existe no envelope (`origem`/`respondente`) e **não** está declarada no dicionário.
- **Dependências técnicas e de domínio.** Do domínio: a redação final dos rótulos (trava
  P-16 — não inventar conteúdo). Técnicas: os validadores (`tools/validar-*-ciclo.js`) e o
  `porta.mapa()`; e a lacuna **(4)** desta frente — a versão da **definição** do campo, que é
  coisa distinta da versão do **documento** decidida em **C3**.
- **Entregas.** (a) O dicionário dos 111 nós num arquivo versionado, gerado do conteúdo (não
  escrito à mão) — id, rótulo, chave, tipo, obrigatoriedade, dono (formulário/nó), origem
  possível, documentos que o consomem; (b) o **validador** que reprova nó sem chave declarada e
  chave duplicada; (c) a migração das chaves derivadas do rótulo para as chaves declaradas,
  preservando a leitura das fontes já publicadas.
- **Critérios verificáveis.** (i) `node tools/<validador-do-dicionário>` sai 0 e cobre 111/111
  nós; (ii) renomear o rótulo de um nó **não** altera nenhuma chave extraída — provado por
  teste que troca o rótulo e reconfere o JSON derivado; (iii) o dicionário é **gerado**: rodar
  duas vezes produz o mesmo arquivo; (iv) as fontes publicadas (Maria, Marau) continuam
  extraindo exatamente os mesmos valores de hoje (regressão byte a byte).
- **Riscos e decisões por confirmar.** (a) a **lacuna (4)** — a versão da **definição** do campo
  (que **não** é a versão do documento, decidida em C3); (b) se a chave declarada
  substitui ou convive com a derivada (a convivência pode ser permanente para leitura legada);
  (c) C2 (o dicionário é por escola ou global?).
- **Prioridade.** **P0** — bloqueia L2, L4, L6. É a primeira a executar.

### L2 — Identidade estável das entidades e das referências

- **Objetivo e justificativa.** Dar identificador estável a **aluna** e a **professor** (hoje o
  da aluna é o apelido, o do professor é uma função do nome — §2.4), e converter as referências
  que hoje apontam para **texto visível** (curadoria → turma por nome; aula → marco por texto)
  em referências por id. Sem isto, renomear uma turma ou corrigir a grafia de um nome **rompe
  silenciosamente** o vínculo — e as consultas por trajetória devolvem nada.
- **Situação atual.** Estáveis e corretos: escola, ciclo, turma (`bale-nivel-1`), termo
  (`plie`) e a relação turma↔termo (chaveada por id — **o bom exemplo do repositório**, medido).
  Instáveis: `alunas: ["Vavá"]` (sem id), `professores: [{nome, sal, hash}]` (sem slug — o slug
  é derivado na leitura), `curadorias[].turmas: ["Balé Nível 1"]` (nome), `aulas[].marco`
  (texto).
- **Lacunas.** Não há registro de entidades com id; não há id na aluna; o professor não tem slug
  persistido; a curadoria referencia por rótulo; o apelido é a única chave de correlação entre
  anamnese, PO e lançamento (é ele que liga tudo — e é texto).
- **Dependências técnicas e de domínio.** Domínio: **P-12** (apelidos estáveis, nunca nome
  completo) — o id **não pode** ser o nome real nem dados de menor; e a decisão de se a aluna
  pertence à escola ou ao professor (P-13). Técnicas: as coleções do KV, o adaptador, a porta
  (`daCuradoria`), e L1 (a chave do campo `sujeitos`).
- **Entregas.** (a) Registro de entidades com id estável e migração dos dados existentes
  (alunas, professores) — preservando o apelido como **rótulo**, não como chave; (b) a regra de
  composição de id documentada e validada (slug estável, sem dado pessoal); (c) a conversão das
  referências por rótulo em referências por id, com **leitura legada** do que já está gravado;
  (d) o mapa de relações (§2.5) declarado em arquivo, não derivado por varredura de leitura.
- **Critérios verificáveis.** (i) Renomear uma turma **não** quebra a curadoria (teste: renomeia
  e reconfere o vínculo e a consulta); (ii) corrigir a grafia do nome do professor **não** muda
  a pasta nem o vínculo; (iii) nenhum id contém nome completo, contato ou dado de saúde (teste
  por padrão sobre os dados reais); (iv) os dados já gravados no KV continuam resolvendo depois
  da migração; (v) as consultas de trajetória (L6) devolvem o mesmo conjunto antes e depois da
  migração.
- **Riscos e decisões por confirmar.** (a) **Risco alto**: dois apelidos iguais em escolas
  diferentes / duas alunas com o mesmo apelido; (b) a fusão de identidades (duas fichas da mesma
  pessoa); (c) a aluna é da escola ou do professor — e o que acontece no expurgo de uma escola
  (`escola/<escola>/indice.json` já registra o que apagar); (d) **C4** (o vínculo por id) e o que
  a **versão** de L5 passa a congelar das referências.
- **Prioridade.** **P0** — paralela a L1 (L2 não depende de L1 para começar, mas as duas se
  cruzam no nó `sujeitos`).

### L3 — O lançamento e o envelope deixam de ser rascunho

- **Objetivo e justificativa.** Fechar o buraco maior do diagnóstico: o registro da aula dada é
  gravado e **não tem leitor** (C1), e a proveniência de entrada está declarada e vazia
  (`ancora: null`, `conteudo.digest: null`, §2.7). Sem isto, o produto guarda dados que não
  consegue devolver — e a própria âncora não sabe contra que versão do conteúdo se respondeu.
- **Situação atual.** Escrita: `lancamento.lancar` (`motor/nucleo/lancamento.js:81`),
  `gravarEnvelope` (`porta.js:351`), `guardarAnamnese` (`cofre.js:128`). Leitura: **só** o
  envelope (pela porta) e o cofre (`GET /api/anamnese`). O lançamento: **nenhuma**. E o
  envelope é lido por **varredura completa** da família (§2.5).
- **Lacunas.** Não há rota que leia um lançamento; o lançamento não vira fonte versionada nem
  alimenta os relatórios pós-aula **que a âncora já cobre**; `ancora` e `digest` não têm
  produtor; o envelope não fica ligado à versão do conteúdo nem à do plano.
- **Dependências técnicas e de domínio.** L1 (chaves das colunas) e L2 (id da aluna) para o
  lançamento ser legível por chave e não por apelido; `tools/lib-fontes.sh` para decidir o que
  entra na âncora; e a decisão C1.
- **Entregas.** (a) A rota de leitura do lançamento (listar/ler por escola-professor-ciclo);
  (b) a materialização do lançamento em **fonte** (o relatório pós-aula derivado, que a âncora
  já cobre, em `professores/<p>/relatorios/ciclo-NN/`), ou a decisão explícita de o manter no KV
  com leitor; (c) `conteudo.digest` preenchido (hash do conteúdo do formulário no momento da
  resposta) e `ancora` com produtor; (d) o registro de **aula planejada × aula realizada** com
  o mesmo rigor do resto (aula não realizada **não** é evidência de realização).
- **Critérios verificáveis.** (i) Lançar uma aula de teste e **ler de volta** pela rota, com o
  mesmo conteúdo; (ii) o documento derivado do lançamento entra na cobertura da âncora
  (`hash-ciclo.sh --check` passa a acusar divergência quando ele muda); (iii) `ancora` e
  `conteudo.digest` não nulos nos artefatos novos, e a ausência deles nos antigos declarada
  (não inventada); (iv) nenhuma ausência de observação é apresentada como resultado (teste
  sobre a saída).
- **Riscos e decisões por confirmar.** (a) C1 (fonte versionada × leitura do KV) — decide o
  desenho todo; (b) dados pessoais de menores no KV: o que se materializa como arquivo público
  (o pacote é público; a P-12 e a cifra existem por isso); (c) reancorar o passado quando o
  lançamento passa a ser fonte (o que muda em ciclos já ancorados).
- **Prioridade.** **P1** — depois de L1/L2 começarem; é o que transforma dado guardado em dado
  recuperável.

### L4 — Mapa de relações e índice

- **Objetivo e justificativa.** Substituir a varredura completa dos envelopes (§2.5) por
  **relações declaradas e consultáveis** e por **índices** adequados — sem inventar índice para
  cada propriedade, mas garantindo que exista o que as consultas reais precisam. É a diferença
  entre «o dado está lá» e «o dado se encontra».
- **Situação atual.** Relações **derivadas por varredura em memória** (`vinculos()`,
  `vinculosDePlano()`); índice por escola existe e a aplicação não o lê
  (`escola/<escola>/indice.json`); índice por aula existe (`ciclos.json → aulas[]`); **não há**
  índice invertido, busca textual nem exportação (§2.6). O KV oferece apenas `get/put/list` por
  prefixo (`motor/nucleo/armazenamento.js`).
- **Lacunas.** As cinco camadas que o texto 1 §4 separa não existem como camadas: há
  identificação semântica parcial (id de turma/termo), relacionamento informal (texto),
  indexação técnica inexistente, indexação documental inexistente, e indexação para consulta
  inexistente.
- **Dependências técnicas e de domínio.** L1 (chave dos campos) e L2 (id das entidades) —
  o mapa de relações é a consequência das duas. Decisão C2 (o índice é por escola ou
  transversal?).
- **Entregas.** (a) O **mapa de relações** declarado (entidade → entidade, por qual chave, com
  cardinalidade), versionado e validado; (b) os **documentos de índice** que o gerador
  reconstrói (por ciclo: aulas × marcos × blocos × aluna; por escola: turmas × termos ×
  alunos × curadorias) — reconstruíveis, como o resto (P-04); (c) a generalização do
  `escola/<escola>/indice.json` de inventário de arquivos para inventário **de dados**; (d) a
  definição do que **não** é indexado (e por quê — minimização de dados, §8 do texto 1).
- **Critérios verificáveis.** (i) O mesmo resultado de `vinculos()` antes e depois, com
  **zero** varredura de envelopes na rota (medido por contagem de leituras); (ii) os índices são
  **reconstruíveis**: apagá-los e regenerar produz o mesmo arquivo; (iii) o mapa de relações
  reprova relação declarada cuja chave não existe no registro de campos/entidades; (iv) o
  índice não expõe dado pessoal além do apelido (teste por padrão).
- **Riscos e decisões por confirmar.** (a) Índice é dado derivado (fora da âncora) ou fonte
  (dentro)? — se ele entrar na âncora, cada lançamento reancora o ciclo; (b) C2; (c) o índice
  por escola pode virar superfície de exposição entre escolas — precisa da decisão de
  isolamento antes de existir.
- **Prioridade.** **P2** — habilita L6; não bloqueia L3.

### L5 — Versão explícita do plano publicado, que o lançamento referencia

> **Decidida em 15/10/2026** (§3 C3): o PO/plano publicado **passa a ter versão explícita**, e o
> **lançamento a referencia**. O Git **não basta** como versão de domínio. A frente deixa de
> esperar decisão e passa a ter escopo; as sub-decisões de desenho **S1–S4** foram **aprovadas**
> em 15/10/2026 (ver o fecho desta secção), e as três de produto (**S5–S7**) foram **decididas em
> seguida** — o **desenho de L5 está completo** — §3 C3.

- **Objetivo e justificativa.** Que o PO publicado preserve a versão que serviu de referência à
  observação, e que uma alteração posterior **não** faça parecer que o professor observou o que
  não estava previsto — o pedido do texto 1 §6. Hoje o PO **é sobrescrito** e os registros
  **não referenciam versão nenhuma**.
- **Situação atual (medida — §2.7).** `escrever-po.js:71-92` e `escrever-plano.js` atualizam com
  `sha` (sobrescrevem; o histórico fica no Git); `escrever-ciclo.js` **não** sobrescreve; a
  âncora existe por ciclo **e por aula**; o `.fipp` **deteta** a mudança mas é **reescrito no
  lugar** e não tem campo de versão nem elo para o estado anterior; o único elo do plano
  (`plano-aula-NN-anterior.json`) é **derivado e sem consumidor**; `VERSAO_DO_ENVELOPE`
  (`elicitar.js:86`) é o **padrão** de como a casa introduz uma versão, mas versiona o envelope,
  não o plano; o lançamento **já é imutável** e tem carimbo próprio, faltando-lhe só a referência
  de volta.
- **Lacunas.** Não há **versão de domínio** do PO/plano (ordinal, identidade e regra de quando
  sobe); não há **elo** para a versão anterior fora do Git; o lançamento **não diz** a que versão
  se refere; não há regra verificável que separe «correção antes de publicar» de «mudança depois
  de observado»; o ajuste está implementado **para a anamnese** e não para o PO.
- **Dependências técnicas e de domínio.** L3 (é o registro que **carrega** a referência — sem
  leitor do lançamento, a versão fica declarada e não consultável); a âncora por aula
  (`ARQUITETURA-AULA.md` §5.2); a regra planejada → ajuste (`ARQUITETURA-AULA.md`); e, se S1
  escolher a opção (b), o **congelado** `tools/lib-fontes.sh` / `tools/hash-ciclo.sh` (a cobertura
  é lista declarada — §2.7).
- **Entregas.** (a) A **regra escrita**: o que pode ser editado e quando, e o que **cria** versão
  nova; (b) a **versão explícita** do PO e do plano, com o **elo** para a anterior no mesmo
  desenho do ajuste da anamnese (e, aqui, **dando consumidor** ao par `-anterior` que já existe);
  (c) o **vínculo do lançamento à versão** que ele observou; (d) o validador que **reprova**
  operação capaz de reescrever o passado.
- **Critérios verificáveis.** (i) Alterar um PO já utilizado por lançamentos **produz versão
  nova e elo** (ou é recusado) — **nunca** sobrescreve em silêncio: o teste altera e confere o
  estado antes/depois; (ii) cada lançamento **declara a versão que observou**, e «qual versão
  estava em vigor nesta aula?» é **respondível** a partir do lançamento; (iii) a versão anterior
  é **recuperável** sem depender de `git` — é artefacto do sistema; (iv) `hash-ciclo.sh --check`
  continua a acusar a divergência de uma fonte alterada (**já funciona** — provado) e **não**
  acusa o que não é fonte; (v) subir a versão **não** reescreve nenhum lançamento já gravado
  (o carimbo imutável é conferido no teste).
- **Riscos e decisões por confirmar.** (a) **S5–S7 decididas** (o desenho está **completo**); o que
  resta é a **obra** — e o risco de ela virar burocracia, que é o risco (c) abaixo; (b) custo de reconstruir o passado já publicado; (c) risco de a versão explícita virar burocracia que o
  professor evita — o produto **não pode punir a correção** (P-03/P-04: a proveniência
  acrescenta); (d) se a versão entrar no `hash_conteudo` (S1-a), **toda** mudança de versão
  reancora o ciclo — o que é correto, mas muda o hábito de ancoragem.
- **Prioridade.** **P1** — destravada por C3; destrava **L3** (a referência precisa de um registro
  que a guarde) e alimenta **L6** (a pergunta «qual versão estava em vigor?» só é respondível se
  existir). Começa pela **regra**, depois pelo ordinal, depois pelo vínculo no lançamento.

#### Proposta de desenho para S1–S4 *(15/10/2026, ainda sem código — a proposta tal como foi feita; a **aprovação** está no fecho desta secção)*

> Cada sub-decisão traz a **recomendação**, o que a sustenta **na medição** e o que ela **custa**.
> Nada aqui está decidido: está proposto.

**O que a medição mostrou antes de propor — o encaixe já existe, falta ligá-lo:**

- As fontes publicadas **já têm frente YAML**: `ciclo-01-maria-po.md` e `-plano.md` começam por
  `--- projeto: … frente: … ---`. Não é mecanismo novo — é uma chave nova numa estrutura viva.
- O leitor dessa frente **existe e está em uso**: `lerYamlCabecalho`
  (`tools/lib-extracao-md.js:56`) é chamado pelos **quatro** validadores (plano, PO, aula,
  captura). E o **`plano-NN.json` que o pacote publica é a saída JSON desse mesmo validador**
  (`gerar-ciclo.sh:215-216` → `validar-plano-ciclo.js --json`) — o artefacto que o formulário já
  lê passa exatamente pelo código que **já lê a frente**.
- O **formulário de lançamento já busca `po-XX.json` e `plano-XX.json`** no pacote, por convenção
  de nome (`tools/templates/lancamento.html:283-300`). O lançamento **pode declarar a versão que
  observou** sem rota nova.
- Os documentos **derivados já emitem frente** (`derivar-plano-ciclo.js:524` → `frente`, `ciclo`,
  `escola`, `professor`, `title`): uma frente que nomeia **versão** segue a mesma convenção.

**S1 — o ordinal mora na frente YAML da fonte. Recomendo `versao: N`.**
Sustentação: a frente inteira faz parte do conteúdo hasheado (o `hash_conteudo` é calculado sobre
o **arquivo**, `hash-ciclo.sh:191-193`), logo o ordinal fica **dentro da âncora e inforjável** —
subir a versão muda o hash, e mudar o conteúdo sem subir a versão **também** muda o hash, o que
torna a edição não declarada **detetável**. Custa: uma chave na frente de cada fonte, mais expor o
`meta` na saída `--json` dos validadores (**uma linha**) para a versão chegar ao pacote e ao
formulário. **Rejeito** a versão em **arquivo separado** (`po-v2.md`): medido, a cobertura é lista
declarada com um **único** `ARQUIVO_PO` — o irmão não seria testemunhado pela âncora, e apontar
`ARQUIVO_PO` para o novo tornaria a versão **antiga permanentemente não verificável** (o
`hash_conteudo` dela nunca mais poderia ser recalculado), que é o oposto do objetivo. **Rejeito** o
ordinal no `.fipp` como autoridade — o `.fipp` é regenerado e os seus campos ficam **fora** da
fórmula — mas **aceito-o como espelho**, opcional, para quem lê a cadeia à mão.

**S2 — o elo é o par no `.fipp` mais o lançamento.** Recomendo: (i) o gerador da âncora **lê o
`.fipp` anterior antes de o reescrever** (já o lê, no `--check`) e grava `versao_anterior` +
`hash_conteudo_anterior`, com a mesma disciplina do `cp` **antes** do `mv` de `gerar-ciclo.sh:254`
— interrompido, o resultado é «sem elo», como hoje; (ii) e o **lançamento**, declarando a versão
que observou, torna-se o **testemunho de domínio** da transição: se um lançamento diz v1 e o
seguinte diz v2, a passagem está testemunhada pelo **dado**, não por um artefacto — que é o
princípio da casa («o ajuste não se declara, ele se vê», P-03/P-04). Custa: um par de campos no
gerador e a ordem deliberada que ele já usa. **Isto dá o consumidor que `plano-aula-NN-anterior`
nunca teve.**

**S3 — a referência é às FONTES, por documento; o derivado não ganha ordinal próprio.**
Recomendo que o lançamento registe **duas** versões — a do **PO** e a do **plano** —, porque as
duas fontes são cobertas pela âncora e mudam **independentemente** (um ordinal conjunto não saberia
dizer qual das duas avançou). O `plano-aula-NN.json` **não** ganha ordinal: é derivado, regenerado
a cada geração, e já tem o seu elo (`-anterior`); dar-lhe versão própria criaria **duas
autoridades** para o mesmo facto. Custa: dois campos no JSON de lançamento, que hoje não tem
nenhum (`{ciclo, escola, aulas, apelidos}`).

**S4 — não retroagir: ausência de `versao` significa «legado», e a regra é declarada.**
Recomendo **não** declarar v1 retroativamente para o que já está publicado (Maria): afirmar que
«a versão em vigor era v1» é afirmar algo que **ninguém testemunhou**, e a casa não inventa valor
que não foi medido. Custa: a ausência vira um **estado com nome** — o validador **avisa** (não
reprova) quando a fonte não declara `versao`, e é o **escritor** que a carimba ao salvar, porque é
ele — o caminho que **sobrescreve** — que sabe que está produzindo uma versão nova. Nota que
facilita a decisão: **não existe hoje nenhum lançamento contra o PO da Maria** (o único lançamento
gravado é o de `diaghilev/fokini`), logo a retroatividade não tem consumidor.

**A regra de quando a versão sobe — e ela não é uma quinta decisão, é consequência de S1–S2.**
Sobe quando o **conteúdo muda**: o escritor compara o hash do que vai gravar com o `hash_conteudo`
em vigor; igual → **mesma versão, sem elo**; diferente → **versão nova + elo**. E a distinção que
o texto 1 §6 pede — «correção antes de publicar» × «mudança depois de observado» — **não é
questão de versionamento e sim de lançamento**: se **nenhum** lançamento referencia a versão N, a
edição é correção; se algum referencia, é mudança depois de observado, e o produto **recusa** ou
**avisa em alto e bom som**. É isto que os critérios (i) e (v) de L5 verificam.

**O que esta proposta não faz.** Não escolhe o **formato** do ordinal (número sequencial ou data
+ sequência), não decide se a mudança de versão **reancora na hora** ou no fecho do ciclo, e não
define como o formulário **apresenta** a versão ao professor — três pontos que ficam para a
aprovação, porque os três são **de produto** e não de encaixe técnico.

#### ✅ S1–S4 — APROVADAS em 15/10/2026, **como proposto**

> *A proposta acima fica **como está** — é o que se pensou e o que se propôs. O que segue é o que
> passou a valer. A proveniência acrescenta; não edita.*

**Decisão do dono do produto:** aprova **S1–S4 como propostos**. A aprovação é do **desenho**, não
da implementação. Valem, portanto, as quatro recomendações: **S1** ordinal na frente YAML da fonte
· **S2** elo no par do `.fipp` **mais** o lançamento como testemunho · **S3** referência às
**fontes**, por documento, sem ordinal no derivado · **S4** sem retroação, com a ausência
declarada como **legado**. E vale a regra que delas decorre: **a versão sobe quando o conteúdo
muda** (igual → mesma versão, sem elo), e a distinção «correção antes de publicar» × «mudança
depois de observado» **resolve-se pelo lançamento**, não pelo versionamento.

**O que a aprovação NÃO fechou — três pontos de produto, agora com nome próprio** (a proposta já os
declarava fora do seu escopo; a aprovação não os puxou para dentro):

- **S5 — o FORMATO do ordinal.** Número sequencial (`versao: 2`), ou data + sequência
  (`versao: 2026-10-15.1`)? O número é simples de ler e de comparar; a data diz **quando** sem
  consultar o Git.
- **S6 — QUANDO reancorar.** A subida de versão reancora **na hora** (o `.fipp` acompanha cada
  publicação) ou **no fecho do ciclo** (a âncora consolida o ciclo inteiro)? A primeira mantém a
  cadeia sempre verificável; a segunda escreve menos e deixa janelas de divergência.
- **S7 — COMO o formulário mostra a versão** ao professor — e **se** mostra. Mostrar é
  transparência; mostrar demais convida a que o professor «escolha» versão, o que o produto não
  quer.

Nenhum dos três bloqueia o começo da implementação — mas os três mudam o que se escreve, e por
isso **não** foram decididos por omissão.

**Estado deste elo:** **desenho aprovado, nada implementado.** Nenhuma linha de código de produto
foi escrita — nem na proposta, nem na aprovação.

#### ✅ S5–S7 — DECIDIDAS em 15/10/2026 *(o desenho de L5 fica completo)*

> *O enunciado acima fica como o que se perguntou. O que segue é o que passou a valer.*

**S5 — número sequencial inteiro** (`versao: 2`). O argumento não é gosto: é a **regra 6** do §6 —
*determinismo*. Uma data dentro da versão faz o artefacto **depender do relógio** e deixar de ser
reconstruível; e o «quando» **já existe em três lugares** — `ancorado_em` no `.fipp`, o **carimbo**
do lançamento e o Git. Pôr a data na versão **duplicaria** o que já existe, e informação duplicada
diverge. A função da versão é **ordenar e endereçar**, não datar. *(Nota técnica: o leitor da frente
devolve strings — `lib-extracao-md.js:67` —, logo o número precisa de coerção; o formato data
precisaria de um parser.)*

**S6 — reancorar na hora**, a cada publicação. **Medido: qualquer edição numa fonte coberta já faz o
`--check` falhar hoje.** Adiar para o fecho do ciclo **institucionalizaria um estado que a ferramenta
reporta como erro** — a janela de divergência passaria a ser o normal, e o `--check` deixaria de
servir como cadeia de custódia. E a versão e o `hash_conteudo` têm de **andar juntos**, senão podem
contradizer-se; o elo de **S2** só é inequívoco **no instante em que a versão sobe**. Custo: nenhum
novo — a exigência já existe hoje.

**S7 — mostrar discreto e somente-leitura.** O argumento é de produto: **o professor não pode
escolher a versão**. A referência é **observada e registada**, não **selecionada** — se fosse
selecionável, a evidência seria falsificável, e o produto perderia exactamente o que esta decisão
veio proteger. Em troca, ele **deve** ver contra que versão lançou: é isso que faz uma alteração
posterior não parecer que observou o que não estava previsto. O **alerta** (a versão mudou desde o
último lançamento) fica para quando **L3** der leitor ao lançamento — sem leitor, não há com o que
comparar.

**Com isto o desenho de L5 está completo:** a decisão (**C3**), o desenho (**S1–S4**) e as três
questões de produto (**S5–S7**) estão fechados. **Nada implementado** — o que falta é a obra, não a
decisão.

### L6 — O catálogo de consultas determinísticas

- **Objetivo e justificativa.** Responder, por **regras determinísticas**, às perguntas que o
  professor faz sobre a trajetória das suas alunas — organizando o que já está registrado e
  permitindo abrir o registro original. É a frente que dá valor comercial ao acervo, e a única
  em que o produto se diferencia sem tocar na qualidade do dado.
- **Situação atual.** **Nada existe** (§2.8). Não há cruzamento entre entidades, nem filtro,
  nem agregação. As listas que existem são leitura de chave ou varredura de prefixo. E das oito
  perguntas do texto 2, **nenhuma** é respondível hoje — três são de **cruzamento** (T01, T03,
  P01) e **quatro exigem vocabulário que o modelo não tem** (T02, T04, T05, P02): ver **§7**,
  pergunta por pergunta.
- **Lacunas.** (a) As 8 perguntas do texto 2 não têm especificação de entradas, filtros,
  agrupamentos e saídas — a **classe** de cada uma já está medida no **§7**; (b) o dado de que
  elas dependem **não é legível** (C1); (c) não há chave estável para cruzar (L1/L2); (d) não há
  identificador estável de consulta — o texto usa `T01…P03`, que é um começo, e a distribuição
  comercial precisa que os ids sejam estáveis; (e) **quatro perguntas dependem de L10** — não
  por falta de código, mas porque o conceito não existe (§3 C10).
- **Dependências técnicas e de domínio.** **L1, L2, L3, L4** e **L10**. Do domínio: o que
  «contexto» significa (exercício isolado × combinação × sequência × bloco) — e a proibição de
  juízo.
- **Entregas.** (a) O **catálogo** com identificador estável por consulta (`T01`…) e, por
  consulta: entradas, filtros, agrupamentos, saída e **os vínculos de proveniência que o
  resultado exibe**; (b) a classificação em **[SIMPLES] × [CRUZAMENTO] × [VOCABULÁRIO]** — já
  feita no §7, e é ela que ordena a implementação; (c) a implementação das de **[CRUZAMENTO]**
  primeiro (T01, T03, P01 — é o caminho curto até uma consulta que funcione); (d) o
  **dicionário de recusas**: o que a consulta **não** responde.
- **Critérios verificáveis.** (i) Cada consulta tem teste com dados sintéticos **e** com o dado
  real da escola; (ii) toda saída distingue «**sem registro**» de «não domina» — teste que
  verifica que a ausência aparece como ausência (é o critério que protege `não considere a
  ausência de evidência como prova de ausência de aprendizagem`); (iii) cada resultado traz o
  caminho para o registro original (aula, data, versão do plano); (iv) **nenhuma** consulta
  chama IA — teste que falha se a rota importar `ia.js`; (v) a consulta não decide, não
  classifica e não ordena por mérito (revisão de saída por lista de expressões proibidas).
- **Riscos e decisões por confirmar.** (a) **Risco central**: a consulta virar avaliação — a
  fronteira que o projeto declara e ainda não desenhou; (b) o «contexto» precisa de definição do
  domínio antes de ser implementável; (c) C5b (quais consultas em cada plano); (d) o que fazer com o dado
  que **não foi observado** (declarar, nunca inferir).
- **Prioridade.** **P2** — depois de L1–L4; é onde o produto passa a valer.

### L7 — A fronteira da IA e a medição de uso

> **Nota de 12/11/2026 — esta frente está SUPERADA EM PARTE, e não se apaga (P-03/P-04).** O que
> muda: (a) o provedor está **decidido** — **Llama da Cloudflare** (Workers AI,
> `@cf/meta/llama-3.1-8b-instruct-awq`), **sem API externa**, e o «DeepSeek» do stub deixa de ser
> o amanhã; (b) a IA **passa a consultar os registos da própria escola** por ferramentas com
> contrato explícito — a frase «a IA não é mecanismo de consulta aos registros», que esta frente
> cita do texto 2 §2, continua a valer como proibição de **assistente geral e de consulta livre**,
> e deixa de valer como proibição de **ferramenta com contrato dentro do formulário**; (c) a
> arquitetura é **MCP + busca estruturada, sem RAG**, e está desenhada em
> [ARQUITETURA-AGENTE.md](ARQUITETURA-AGENTE.md). O que **não** muda, e esta frente mantém:
> a IA não avalia, não decide e não substitui o professor; o registo de custo existe e é
> anexado; e o escopo continua a ser «auxiliar na elaboração de planos e anamneses» — agora com
> o Estilo e o PO no mesmo âmbito. **A frente que substitui esta é a L15.**

- **Objetivo e justificativa.** Fixar o escopo da IA (auxiliar na elaboração de planos e
  anamneses) e **medir** o uso, para que o custo seja rastreável por escola/período e as cotas
  dos planos comerciais tenham base. O texto 2 §2 é explícito: a IA **não** é assistente geral
  nem mecanismo de consulta aos registros.
- **Situação atual.** A IA é um **stub** (`motor/nucleo/ia.js`) com contrato de turno e freio de
  sessão (`limiteTurnos = 30`); o registro de custo é **anexado e nunca lido**
  (`motor/nucleo/registro-de-custo.js`; `ia-registro/<AAAA-MM>.jsonl`, um ficheiro por mês), com
  `tokens_in/out = 0` e
  `custo_estimado: "0 (stub)"`; existe um teto medido em experimento
  (`experimentos/pe/freio-custo.md`).
- **Lacunas.** Sem medidor lido não há cota, sem cota não há plano; e não há trava verificável
  que impeça a IA de ser usada para responder consultas (hoje não há consulta — o risco nasce
  com L6).
- **Dependências técnicas e de domínio.** L6 (para a trava de escopo fazer sentido) e a decisão
  de qual IA real substitui o stub. Do domínio: o que a IA pode e não pode fazer (§2 do texto 2).
- **Entregas.** (a) O medidor **lido**: rota de uso por escola/professor/período, alimentada
  pelo registro existente (com tokens reais); (b) a declaração explícita do escopo da IA, no
  código e no documento; (c) a trava que impede a IA de responder consulta do catálogo;
  (d) o limite por plano como **parâmetro declarado**, não espalhado em código.
- **Critérios verificáveis.** (i) O registro de custo tem leitor e a soma por período é
  conferível; (ii) com a IA real, uma elicitação de referência consome tokens medidos e o
  número aparece no registro; (iii) teste que falha se uma rota de consulta importar `ia.js`;
  (iv) o limite de turnos e o de tokens agem sobre a mesma sessão.
- **Riscos e decisões por confirmar.** (a) Qual provedor/limites reais (o stub mascara o custo);
  (b) o que conta como «um ciclo de referência» para a cota (o texto 2 usa essa unidade — ela
  precisa de definição verificável); (c) privacidade: o que do prompt pode ser registrado.
- **Prioridade.** **P2** — independente das frentes de dado; bloqueia L9.

### L8 — Composição comercial e a fonte única dos valores

- **Objetivo e justificativa.** Transformar a composição comercial (planos, capacidades,
  adicionais, períodos, descontos, hora técnica) em **dado declarado num lugar só** — para que o
  preço exibido, o calculado e o cobrado não divirjam. O texto 2 §9 pede exatamente isso:
  «identificar onde os preços, períodos, descontos, limites e adicionais estão definidos
  atualmente, verificar se há duplicação de regras e propor uma fonte consistente».
- **Situação atual.** **Não existe** (§2.9). Nem preço, nem plano, nem cota, nem cobrança. A
  única pegada é `pagante: true` no andaime de expurgo.
- **Lacunas.** Não há fonte de verdade de valores; **não há representação da capacidade** — nem
  «professor adicional», nem «aluno» (o cadastro é uma lista sem limite); não há período
  contratado. E há uma lacuna de **forma**: a escada de assinatura nunca teve uma **geometria
  verificável** — os três valores do texto de origem (62,38 · 99,88 · 137,38) sobem **+37,50
  sempre**, ao passo que a capacidade decidida em 10/11/2026 sobe **3× a quantidade por 5/3 do
  preço** (−44% por unidade, nos dois eixos). Duas lógicas de preço no mesmo produto é o defeito
  a corrigir — ver **C23**.
- **Dependências técnicas e de domínio.** L2 (professor com id — a capacidade é **uma contagem**,
  e uma contagem de apelidos sem id estável conta o mesmo aluno duas vezes); decisões comerciais
  que **não** são minhas (os valores do §2.9 do texto 2, e a regra do desconto).
- **Entregas.** (a) A **fonte única** dos parâmetros comerciais (arquivo versionado, com os
  valores como **dados** — hoje eles só existem no texto); (b) a representação da composição, com
  **duas camadas ortogonais**: a **assinatura** (funcionalidade — as consultas do catálogo) e a
  **capacidade** (volume — lotes de professores e de alunos, **recorrentes**); (c) o **calculador**
  do valor contratado para qualquer período (mensal/trimestral/semestral/anual) — **e o calculador
  da mensalidade como `assinatura + Σ lotes`**, porque o lote **não é pagamento único**: é
  incorporado no mês; (d) o registro da demanda personalizada (classificação, orçamento por hora
  técnica, escopo aprovado).
- **A ESCADA, DECIDIDA A 10/11/2026 — e a regra que ela obedece.** R$ **69,90 · 99,90 · 139,90**,
  com a capacidade incluída de **1 prof/10 alunos · 3/40 · 6/90**. **A regra é a mesma da
  capacidade: cada degrau entrega mais por menos, por unidade.** Medida em **turma-equivalente**
  (1 professor + 10 alunos = 1 turma), a capacidade vai **2 → 7 → 15** e o preço por unidade cai
  **34,95 → 14,27 → 9,33** — ou seja **−59%** e **−35%**. A unidade da conta **das consultas** é a
  **consulta nova** de cada degrau (7 · 14 · 46), e não o total com o Núcleo (16 · 23 · 55): o
  Núcleo é comum e dilui o total, fazendo o Intermediário parecer caro.
- **O QUE A ESCADA NÃO CONSEGUE SER, e é medido.** O desconto **não é constante**: era −37% nos
  dois passos com a capacidade anterior (`2/25 · 4/60`), e é −59% / −35% com esta. **A constância
  e a venda do degrau do meio são incompatíveis** com a distribuição de consultas aprovada
  (7 · 14 · 46): manter −37% exigiria R$ 69,90 · 154,13 · 208,07, e aí o Básico volta a ganhar em 8
  de 15 perfis. Escolheu-se o degrau do meio — a regra que vale é a essencial (**cai sempre**), e
  não a estética do mesmo percentual. Ver **§3 C23**, com a tabela e a conta da receita.
- **A ESCADA QUE NÃO SE USA.** A que copia o 5/3 do lote para o preço (69,90 · 116,50 · 194,20)
  faz o preço por consulta **subir** no Intermediário — o oposto do que o produto promete —, e a
  que mantém −37% constante esvazia o meio. As duas estão registadas para não voltarem como
  novidade.
- **A TERCEIRA PARCELA (11/12/2026).** A mensalidade deixou de ser `assinatura + Σ lotes` e passou
  a ser **plano + pacotes + alunos ativos × valor por aluno** (ver o §ADITIVO COMERCIAL II). O que
  muda nesta frente: o valor **não** se congela no contrato — a parcela dos alunos depende do
  cadastro e é recalculada a cada fatura em aberto (`comercial.valorDoMes`); e o critério (i) abaixo
  passa a ter de reproduzir também a parcela dos alunos, incluindo o caso em que **não se contou**
  (`null`, e não `0`).

- **Critérios verificáveis.** (i) O calculador reproduz os valores de referência do texto 2 §9
  para os quatro períodos e para 0..N adicionais (tabela de casos, incluindo os descontos de
  5/10/20%); (ii) alterar um valor num lugar só muda o exibido e o calculado — teste que muda a
  fonte e reconfere; (iii) nenhum valor duplicado em código (varredura por número);
  (iv) a fonte é reconstruível/legível por humano; **(v) a mensalidade é `assinatura + Σ lotes`
  e o lote é RECORRENTE** — o calculador de um período de N meses multiplica o total mensal, e
  não soma o lote uma vez (uma escola com o Intermediário, 2 professores e 35 alunos paga
  R$ 99,90 + R$ 30,00 = **R$ 129,90 por mês**, e R$ 389,70 no trimestre); **(vi) a geometria da
  escada é conferível**: `preço / consulta nova` cai a cada degrau, e o teste reprova uma escada
  em que suba.
- **Riscos e decisões por confirmar.** (a) Os valores são **de referência** — confirmar antes de
  virar dado; (b) a política de desconto (5/10/20 «em relação ao preço mensal de referência») e
  a soma com adicionais precisam de uma regra única (o acréscimo incide sobre a base do
  período, e o desconto também? a ordem importa); **(c) a regra dos 20% por professor adicional
  está MORTA** com a matriz: 20% de R$ 69,90 são R$ 13,98, que não se relaciona com o lote de
  R$ 30 — a matriz substitui a sobretaxa por um preço unitário fixo, e isso é **mudança
  comercial declarada**, não detalhe; (d) tributação/faturamento — fora de escopo até haver
  decisão.
- **Prioridade.** **P3** — pode começar em paralelo (é independente das frentes de dado), mas os
  valores precisam da sua confirmação.

### L9 — Cotas, habilitação e limites por plano

> **A FRENTE PARTIU-SE EM DUAS A 10/11/2026.** A **assinatura** (Básica · Intermediária ·
> Avançada) define **funcionalidade** — quais consultas do catálogo, e com que profundidade. A
> **capacidade** (professores × alunos) é um eixo **ortogonal**, cobrado por volume e **acrescido
> à mensalidade**. **L9a** é a habilitação por funcionalidade — o que esta frente já dizia.
> **L9b** é a capacidade por volume — novo. A separação não é de arrumação: **é a decisão**, e a
> razão está em **C23**.

- **Objetivo e justificativa.** Ligar a composição comercial ao acesso — **sem degradar o dado**:
  o texto 2 §1 é explícito que «a base de dados e os registros pedagógicos não devem perder
  qualidade, integridade ou propriedade conforme o plano contratado».
- **Situação atual.** Não existe habilitação por capacidade **nem por funcionalidade**. Existe o
  andaime `raiz/escolas-habilitadas.json` (`habilitada`, e `pagante` como trava de expurgo) lido
  por `motor/servidor/raiz.js`; existe `ESCOLA_HABILITADA` como variável do Worker; existe
  `limiteTurnos` de sessão. **Nada** liga plano a capacidade — e **nada** liga plano a consulta.
- **Lacunas.** Sem L6 não há catálogo para distribuir; sem L7 não há medição para cortar; sem L8
  não há composição para consultar; e falta decidir **onde** a trava vive (o andaime declara que
  «quando a Produção nascer, este arquivo SAI e a flag passa a viver no `ESCOLA.conf`»). **A
  lacuna nova do L9b**: não há hoje **como contar** professores nem alunos para comparar com um
  teto — e as duas listas estão no KV, sem contador.

**L9a — A funcionalidade (o que a assinatura entrega).**

- **Entregas.** (a) A habilitação declarada por escola — `assinatura`, `catalogo` (a fotografia
  datada de C5a), `capacidade`, `vigencia` — na fonte única; (b) a distribuição do catálogo por
  plano, com o conjunto de consultas **derivado** do catálogo, não copiado; (c) a cota de IA
  efetiva, com aviso antes de esgotar.
- **Critérios verificáveis.** (i) subir de assinatura **libera** as consultas do degrau sem
  regenerar conteúdo; (ii) descer de assinatura **não apaga** nada — apenas restringe o acesso
  automatizado; (iii) a cota esgotada não corrompe o registro em curso; (iv) o conjunto de
  consultas de uma escola é **recomputável** de `catalogo@data` + `assinatura` — e o teste
  compara-o com o que a rota devolve.

**L9b — A capacidade (o volume, cobrado por lote).**

> **O EIXO DAS PESSOAS MUDOU DUAS VEZES, e o histórico fica.** Os lotes de professores e alunos
> (10/11/2026) foram **retirados do comercial** a 17/11/2026 pelo §ADITIVO §2 — ficaram como legado
> de leitura para os contratos antigos —, e a 11/12/2026 o eixo dos **alunos voltou**, não por lote
> e não como trava, mas como **preço por aluno** (R$ 9,90 · 7,90 · 5,90 por aluno ativo, §ADITIVO
> COMERCIAL II). O que se lê abaixo é o desenho de 10/11, mantido como registo: a geometria dos lotes
> já não é a que se vende, e a cobrança de hoje está no aditivo II.

- **A REGRA, decidida a 10/11/2026.** Dois eixos, cada um com lotes de quantidade e preço, e a
  **mesma geometria** nos dois:
  | Eixo | Lote 1 | Lote 2 | Preço por unidade |
  |:--|--:|--:|:--|
  | **Professores** | 1 → R$ 30 | 3 → R$ 50 | 30,00 → **16,67** (−44%) |
  | **Alunos** | 10 → R$ 30 | 30 → R$ 50 | 3,00 → **1,67** (−44%) |
  Triplicar a quantidade custa **5/3 do preço** — o desconto é sempre o mesmo, e é o que torna o
  preço explicável ao cliente sem tabela.
- **O LOTE É RECORRENTE, e não um pagamento único.** A mensalidade é `assinatura + Σ lotes`. Uma
  escola no Intermediário, com 2 professores e 35 alunos, paga R$ 99,90 + R$ 30,00 = **R$ 129,90
  por mês** — e não R$ 99,90 uma vez e R$ 30 depois. Isto contrasta com o modelo antigo, em que
  R$ 49,90 era **implementação única** e só os 20% eram recorrentes (§2.9).
- **O LOTE É UMA FAIXA, e a escola leva a combinação mais barata que cobre o que precisa.** Não
  é «bloco de 10 que se multiplica»: 25 alunos custam R$ 50 (lote de 30), e não R$ 90 (três
  blocos de 10). O único artefacto é a **aresta dos 30**: de 30 para 31 alunos o preço salta de
  R$ 50 para R$ 80. Está declarado, e **não se cria um terceiro lote**: a resposta à aresta é a
  assinatura de cima (o Intermediário já inclui 40, o Avançado inclui 90), e um lote de 90 a
  R$ 83,35 serviria só a quem já devia estar no Avançado. A tela diz o salto antes do clique.
- **A CAPACIDADE INCLUÍDA NA ASSINATURA é um desconto de pacote, e cresce com o degrau**
  (1 prof/10 alunos · 3/40 · 6/90). Ao preço do lote, ela vale R$ 60 · R$ 130 · R$ 250; a
  assinatura custa R$ 69,90 · R$ 99,90 · R$ 139,90. O prêmio é **+R$ 9,90 · −R$ 30,10 ·
  −R$ 110,10**: no Básico a escola paga o software (+17% sobre a capacidade avulsa); no
  Intermediário leva-a com 23% de desconto; no Avançado, com **44%**. É a mesma lógica promocional
  do lote aplicada ao pacote — e é ela, e não o preço, que faz o degrau do meio vender-se (§3
  **C23**).
- **A TRAVA É DO MOTOR, e a recusa tem dois remédios.** A estratégia §9 é explícita: «o motor
  deverá validar o plano e suas permissões; a interface não será considerada mecanismo suficiente
  de controle de acesso». A recusa de cadastro **não** é «o Básico não permite 2 professores» —
  é **«a capacidade contratada está cheia»**, e oferece as duas saídas: **acrescentar um lote**
  ou **subir de assinatura**. Mensagens diferentes para o mesmo bloqueio escondem que a primeira
  é reversível.
- **As contagens são DERIVADAS, nunca um contador guardado.** Professores = a lista
  `bastidores/<escola>/professores`; alunos = `bastidores/<escola>/alunas` (o **cadastro**, não o
  elenco nem a curadoria — uma aluna em duas turmas conta **uma vez**). Um contador guardado
  diverge em silêncio, e é o defeito que este projeto já pagou três vezes.
- **O LIMITE HONESTO, enquanto L2 não fechar.** A aluna não tem id estável: «contar alunas» é
  contar **apelidos**, e a mesma pessoa pode ter dois. O teto é, até L2, uma **aproximação** — e
  tem de estar dito na tela, não escondido.
- **O TETO PEDAGÓGICO NÃO É REGRA DE VALIDAÇÃO.** «Mais de 10 alunos é raro» é a **curva de
  preço**, não uma proibição. Um grupo de 28 numa turma é legítimo; se o produto quiser dizer
  isso, diz como **aviso** («o sistema foi pensado para grupos pequenos»), nunca como recusa.
  **Nenhum schema muda por causa desta frente** — verificado: não há `maxItems` em schema nenhum,
  e o caminho errado seria travá-lo no **array do elenco**, o que recusaria a uma escola no teto
  **re-enviar** o elenco dela ou registar uma falta.
- **O LUGAR DA VERDADE.** `escola/<slug>/indice.json` → `estado.plano`, ao lado de
  `habilitada`. Três razões medidas: o ficheiro **já existe**, é versionado, e é o que o expurgo
  lê — e C11 já decidiu «repositório, nunca KV». **Não** em `professores/<slug>/perfil.json`: esse
  é a habilitação **da pessoa**, e é deliberadamente **fora do tenant** (o expurgo da escola não o
  apaga); pôr ali a capacidade faria a competência de alguém depender do contrato de uma casa.
- **Critérios verificáveis.** (vi) Numa escola no teto, cadastrar mais um professor ou aluna é
  **recusado** com a mensagem que nomeia **as duas saídas**; (vii) o mesmo dado continua **legível
  e íntegro** depois da recusa (nenhuma remoção; teste que confere contagens antes e depois);
  (viii) acrescentar um lote **libera** o cadastro sem tocar nos dados; (ix) descer de capacidade
  **não apaga** ninguém — restringe o cadastro novo; (x) a contagem é a **mesma** que a listagem
  mostra (uma regra, um sítio).
- **O que esta frente NÃO faz.** Não limita **leitura** nem **exportação**: a capacidade limita o
  **cadastro**, não o acesso ao que já existe — a mesma regra do «o plano limita a consulta, não a
  saída» (§L9a e [PLANO-PERGUNTAS-DA-PROVENIENCIA.md](./PLANO-PERGUNTAS-DA-PROVENIENCIA.md) §5.6).
  E não entra em nenhuma **resposta pedagógica**: a contagem comercial não aparece no catálogo de
  consultas, porque as perguntas de vínculo devolvem **nomes**, nunca contagens por professor
  (§3 C5, `check-indices` verificação 13).
- **Riscos e decisões por confirmar.** (a) **Risco de produto**: a trava virar punição ao dado da
  escola — a regra acima existe para impedir; (b) **C23** — **resolvida a 10/11/2026**: a
  capacidade incluída subiu para `1 prof/10 alunos · 3/40 · 6/90` e é ela que decide **qual plano
  se vende**, com o custo de R$ 490/mês nos quinze perfis medidos; (c) o **preço do degrau acima
  de 30 alunos**, que fica declarado e não decidido; (d) C2 (multi-escola, namespace); (e) C5;
  (f) o preço e a cobrança reais e o momento de faturamento.
- **Prioridade.** **P3** para o L9a (depende de L6, L7 e L8). **O L9b tem uma fatia barata que não
  depende de nada**: contar as duas listas e comparar com `estado.plano.capacidade`. Ela pode
  entrar antes do resto — é leitura do KV que a Produção já faz, e é o que impede a escola de
  crescer sem contrato.

### L9c — O piso e o teto: «a partir de», e até onde *(16/11/2026)*

> **A PALAVRA ESTAVA ERRADA, e a correcção é dela:** «Capacidade dá ideia de teto, então dá ideia de
> que tem só nove professores e 120 alunos. O nosso não é capacidade, o nosso é a partir de.» O
> número do plano **não é um máximo** que a escola tem — é o **piso** que ela contratou: a garantia
> de que, quando o sistema particiona, aquela escola tem espaço para operar. E há um **teto**, que
> não estava dito: «ela tem um teto […] Qual é o teto de quem contrata o plano intermediário? É o
> base do plano avançado menos um.» Esta frente é a que dá nome e número às duas coisas.

- **As duas palavras, e o que cada uma trava.**
  - **Piso** — o que a escola comprou (o plano + os adicionais). É a trava do **cadastro** (§L9b):
    acima dele, cadastrar professor ou aluna é recusado com as duas saídas, comprar um adicional ou
    subir de degrau.
  - **Teto** — até onde o plano dela vai. Acima dele não é questão de preço: é subir de degrau, ou
    falar com a proprietária (a decisão de 15/11/2026, «acima, vende-se por conversa»).
- **A regra do teto é derivada, e não copiada.** `teto(plano) = piso(plano de cima) − 1`:

  | Plano | Piso | Teto | De onde vem o teto |
  |:--|--:|--:|:--|
  | Básico | 1 prof · 10 alunas | **2 · 39** | o piso do Intermediário menos um |
  | Intermediário | 3 · 40 | **5 · 89** | o piso do Avançado menos um |
  | Avançado | 6 · 90 | **20 · 500** | declarado — é o topo da escada, e o número vem da conta abaixo |

  Só o topo declara um número (`planos.json`, chave `teto`): os outros dois o mudam sozinhos se a
  escada mudar, e um teto copiado à mão é o primeiro número a divergir. **O teto nunca fica abaixo
  do piso**: quem compra um adicional no plano de baixo leva o piso a 4 professores, e um teto de 2
  punha a escola fora do teto ao comprar. O teto sobe até ao piso, e não além.
- **A conta do teto do Avançado, com o que foi medido.** Quinze perfis de 500 alunas e 20
  professores é um estúdio grande; a pergunta era se a infraestrutura gratuita o suporta. Medido:

  | Recurso | Cota gratuita | Uma escola no teto | Fração |
  |:--|--:|--:|--:|
  | **GitHub Actions** (repo privado) | **2.000 min/mês** | 20 prof × 1 aula/dia × 22 dias = 440 lançamentos × **54 s** = **396 min/mês** | **20%** |
  | Escritas de KV | 1.000/dia | 20 prof × 2 lançamentos × 3 escritas ≈ 120/dia | 17% |
  | Pedidos ao Worker | 100.000/dia | 20 prof × 6 cargas × 3 pedidos ≈ 360/dia | 0,5% |
  | Leituras de KV | 100.000/dia | ≈ 1.000/dia | 1,4% |
  | Armazenamento de KV | 1 GB | 440 envelopes/mês × 14,5 KB ≈ 6,4 MB/mês (77 MB/ano) | 8%/ano |
  | Workers AI | 10.000 Neurons/dia | só no Avançado; ~116 interações/dia na conta (§L7) | — |

  O que aperta **não** são as alunas — 500 fichas são registo, não actores —, e não são os pedidos:
  são os **minutos de Ações**, porque cada lançamento de aula passa por três workflows (reancorar,
  publicar as escolas, regerar os índices) e a mediana dos últimos 40 é de **54 s**. Com 30% de
  folga reservada para os picos (1.400 min/mês utilizáveis), cabem **três escolas no teto**
  (3 × 396 = 1.188 min, 59% do total); a quarta levaria a 79% e já come a folga. *(A margem de 30%
  foi retirada a 16/11/2026, e a conta refeita sem ela está abaixo — estes números ficam como o
  registo do que se pensou antes da correcção, e não como a conta de hoje.)* **É por isso que
  20/500 é o teto e não um número redondo maior:** é o maior que mantém três estúdios desse tamanho
  a funcionar na conta gratuita, e a quarta é a conversa que ela já decidiu ter.

  > **Nota de 27/11/2026 — os «três» eram a 1 min por aula.** Esta conta usou **1 min por
  > lançamento**. A unidade hoje **medida** é **2,0 min por aula** (§L9f, e a correcção de 25/11 no
  > `REGISTRO-2026.md`), e com ela `1 478 ÷ 880 = 1,7`: **uma escola no tamanho máximo**, não três.
  > A decisão da C25 — contar **440 aulas/mês** — não muda; o que muda é a capacidade que dela se
  > deriva, e é menor. O número antigo fica como o registo do que se pensou; a conta de hoje está no
  > [PLANO-CONTADOR-DE-AULAS.md](./PLANO-CONTADOR-DE-AULAS.md) §7.2.

- **A CONTA DO QUE CONSOME: AULAS LANÇADAS, E NÃO ALUNAS** *(declarado a 16/11/2026)*. «Eu quis
  dizer aulas.» E são **no mínimo 5 por dia**, com cada turma lançada **três vezes ou mais por
  semana**. Duas consequências, e a segunda é a que corrige o que esta frente dizia antes:

  1. **O que consome é `turmas × aulas por semana`**, e uma aula lançada custa o mesmo quer a turma
     tenha 5 ou 30 alunas. As 500 fichas do teto não gastam nada — são registo, não actores.
  2. **O CUSTO POR LANÇAMENTO NÃO É 54 SEGUNDOS — É 4 MINUTOS FACTURADOS.** O GitHub factura cada
     *job* arredondado para o minuto, e um único «Guardar» dispara **quatro jobs** em três workflows:
     `reancorar` (10 s) + `descobrir` (6 s) + `publicar` (23 s) + `regerar` (25 s). Medido nos jobs
     reais: 64 s de relógio, **4 minutos de cota**. A conta anterior desta secção somava os 54 s como
     se fossem fracção de minuto, e por isso dava três escolas no pior caso — **dá uma, e no caso
     comum nenhuma.** A tabela, na altura contra os **1.400 min** (2.000 menos a margem de 30%, que
     saiu a seguir — a conta sem margem está mais abaixo):

  | Cenário de uma escola | Turmas | Aulas/sem. | Lanç./mês | Min. facturados | Escolas em 1.400 min |
  |:--|--:|--:|--:|--:|--:|
  | o mínimo declarado (5/dia) | — | — | 110 | **440** | **3** (1.320 = 94%) |
  | caso comum (500 ÷ ~17) | 30 | 3 | 390 | **1.560** | **0** — uma escola já passa |
  | o máximo do teto (500 ÷ 5) | 100 | 3 | 1.300 | **5.200** | **0** — 2,6× a cota inteira |

  **A ALAVANCA ESTÁ NO NÚMERO DE JOBS, NÃO NO TETO.** Os quatro jobs por lançamento são 4 minutos de
  cota para 64 segundos de trabalho. Consolidados num só, o mesmo lançamento passa a custar
  **1 minuto** — e a tabela muda de sinal.
  **A MARGEM DE 30% SAIU** *(16/11/2026)*: «vamos tirar essa margem de segurança porque, afinal de
  contas, já que é por processo não faz sentido, não tem problema de espaço, não tem manobra para
  ser feita.» É verdade — o consumo é **tempo de processo**, não espaço ocupado: não há depósito a
  transbordar, e a conta que interessa é a cota inteira, **2.000 min**. A tabela, com um job por
  lançamento e sem margem:

  | Cenário, com um job por lançamento | Lanç./mês | Min. facturados | Escolas em **2.000 min** |
  |:--|--:|--:|--:|
  | o mínimo declarado (5/dia) | 110 | **110** | **18** (1.980 = 99%) |
  | caso comum (30 turmas × 3/sem.) | 390 | **390** | **5** (1.950 = 97,5%) |
  | o máximo do teto (100 turmas × 3/sem.) | 1.300 | **1.300** | **1** (65%) |

  É a diferença entre «o teto é uma promessa que a infraestrutura não sustenta» e «o teto é uma
  promessa que cinco escolas do caso comum sustentam».

  **FEITO EM 16/11/2026, e o que ele custou.** Decidido por ela («consolidar agora»), os dois
  workflows do derivado — `reancorar.yml` e `regerar-indices.yml` — passaram a **um**
  (`.github/workflows/derivados.yml`, um job e seis passos), e as três armadilhas que os dois
  documentavam (o `--check` como guarda, o `conflito-do-derivado.sh` a recalcular em vez de
  escolher, e o `atualizar-commit-derivado.sh` no lugar do `--amend` cego) foram uma a uma para o
  arquivo novo. **Um lançamento passa a ser 1 job em vez de 2** — e o segundo não era trabalho: o
  `reancorar` já regerava o índice, porque a âncora entra no acervo.

  **FEITO TAMBÉM O SEGUNDO PASSO, a 17/11/2026 — e era a alavanca maior.** O que faltava era o
  `deploy-raiz.yml` (1 job) e o `deploy-escolas.yml` (`descobrir` + `publicar` = 2 jobs): os dois
  disparavam em **cada push que tocasse em `motor/**`**, porque os dois tinham esse caminho nos
  `paths`. Medido no painel do monitor: **11 pushes → 11 execuções de cada um**, ou seja **3 jobs
  — 3 minutos de cota — por push**, para ~60 segundos de trabalho. Passaram a **um fluxo, um job,
  um minuto** (`.github/workflows/publicar.yml`): a raiz sobe primeiro, as escolas a seguir, num
  laço em vez de uma matriz. A independência entre escolas que a matriz dava preserva-se
  recolhendo as falhas e saindo vermelho no fim.

  O que se ganhou, em número: **de 3 min por push para 1** — com os 42 pushes de um dia de
  trabalho, de **126 min/dia para 42**, ou seja de ~3.700 min/mês para **~1.260**, dentro dos
  2.000 do plano gratuito. **A conclusão que isso muda é a da contratação:** antes desta
  consolidação, o GitHub Pro ($4) era o caminho mais barato ($6,50 contra $8,50 de excedente
  puro). Depois dela, **o plano gratuito chega** — e a contratação deixa de ser necessária para
  este volume. Planos maiores voltam à mesa quando o número de escolas empurrar o uso acima de
  2.000 min outra vez, e o monitor diz quando.

- **O PREÇO, e a ordem das contratações** *(medido a 16/11/2026 nas páginas de preço do GitHub e da
  Cloudflare — não é estimativa)*. **O GitHub vem primeiro**, e ela intuiu porquê: é ele que está
  mais perto do limite. Duas coisas a saber sobre a factura do GitHub:

  1. **O incluído é um valor em DÓLAR, não um pacote de minutos.** O plano gratuito inclui
     **$12/mês de «compute»**, e o minuto do runner `ubuntu-24.04` (Linux 2-core) custa
     **$0,006** — o que dá os 2.000 minutos que a página comercial anuncia. O excedente é cobrado
     **ao mesmo preço por minuto**, com cartão registado; sem cartão, o uso **bloqueia** ao chegar
     ao fim do incluído.
  2. **Subir de plano é quase sempre pior do que pagar o excedente** — e é isso que torna a decisão
     pequena: o Team custa **$4 por pessoa/mês** e inclui $18 (3.000 min); o Enterprise Cloud,
     **$21 por pessoa/mês**, inclui $300 (50.000 min).

  A escada, para **uma** pessoa, com os cruzamentos calculados ao cêntimo:

  | Uso mensal | Caminho mais barato | Custo/mês |
  |:--|:--|--:|
  | até 2.000 min | **Grátis** | **$0** |
  | 2.000 – 2.667 min | Grátis + excedente ($0,006/min) | até $4,00 |
  | 2.667 – 5.833 min | **Team** ($4/pessoa, 3.000 min) | $4,00 (+ excedente acima de 3.000) |
  | acima de 5.833 min | **Enterprise Cloud** ($21/pessoa, 50.000 min) | $21,00 |

  Traduzido para a operação dela: **cinco escolas no caso comum = $0** (1.950 min). A **sexta**
  custa **$2,04/mês** (340 min de excedente). Dez escolas no caso comum custam **$9,40/mês** — e
  aí o Team ($4 + 900 min de excedente) empata com o excedente puro. **O Cloudflare vem depois e é
  mais simples:** o plano pago é **$5/mês por conta** (10 milhões de pedidos e 30 milhões de ms de
  CPU incluídos; os assets estáticos são gratuitos e ilimitados), e o plano gratuito já dá 100.000
  pedidos/dia — a escola no teto consome menos de 1% disso. O que aperta no Cloudflare **não são os
  pedidos**: são as **escritas de KV** (1.000/dia no gratuito), que ainda **não foram medidas** — a
  estimativa que esta secção trazia («≈120/dia por escola») era um palpite e sai da conta;
  mede-se quando o Cloudflare entrar na fila, e é por isso que ele vem em segundo.
- **A ORDEM É GitHub, depois Cloudflare** *(16/11/2026)*. E o gatilho é mais tarde do que «três
  escolas no teto»: pelos números de hoje, a **sexta** escola no caso comum — ou a **décima nona**
  no mínimo declarado — é a primeira que custa alguma coisa. Não é uma decisão de arquitetura; é
  uma linha na fatura.
- **O que se vigia, então, não são 500 alunas: são as aulas lançadas no mês.** É essa a grandeza que
  o ecrã deve medir quando houver medição — e é ela, e não a contagem de fichas, que diz se a folga
  está a ser comida.
- **A resposta quando a conta aperta está decidida** *(16/11/2026)*: «difícil achar 3 escolas desse
  tamanho. Se chegar a ter 3 escolas desse tamanho, vamos para o plano pago.» Portanto **o que se
  muda ao chegar lá é o plano de GitHub/Cloudflare — nunca o teto de cada escola.** O teto é uma
  promessa comercial; a conta é uma decisão de infraestrutura, e uma promessa não se encolhe porque
  a infraestrutura ficou pequena. **E o gatilho, com o CI consolidado, é ainda mais tarde:** a
  quinta escola do caso comum cabe nos 2.000 min, e a sexta custa $2,04/mês — uma linha na fatura,
  não uma decisão de arquitetura.
- **O piso é uma reserva, e ela já existe na estrutura.** Quando o sistema particiona, cada escola
  tem o seu próprio par Worker + KV (`wrangler.<escola>.jsonc`), e é isso que garante o espaço do
  piso: o contrato de uma escola nunca divide namespace com o de outra. O que o piso pede é que o
  particionamento **não** junte duas escolas num namespace para poupar — pouparia um par de
  credenciais e custaria a garantia.
- **O que fica por decidir.** (a) ~~a cadência~~ — **respondida a 16/11/2026: 5 lançamentos por dia
  no mínimo, 3 ou mais por semana por turma.** (b) ~~a consolidação dos jobs do derivado~~ —
  **decidida e feita a 16/11/2026** (`derivados.yml`, um job). (c) ~~o caminho ao chegar a três
  escolas no teto~~ — **decidido: plano pago**, e o teto não se encolhe. (d) O número 20/500 está
  declarado no catálogo num sítio só; mudá-lo é mudar uma chave. **(e) A publicação continua com
  1 + N jobs** (um por escola): deixa de pesar nos lançamentos e passa a pesar nas gerações de
  pacote, e é a próxima alavanca se a conta apertar de novo.

### L9d — O Resend, e o painel que mede as três cotas *(17/11/2026)*

> **O QUE ELA PEDIU, e são duas coisas que só valem juntas:** «A gente tem também que medir o Resend,
> porque agora a gente usa para envio de e-mails. Eu preciso de um monitor que me mostre isso, além
> dessa documentação que eu estou te pedindo, que tem que estar lá no planejamento lastro como
> evidência no nosso cenário atual.» E a razão, que decide o desenho: «para não ser pega de surpresa
> e poder se programar, me planejar para poder tomar medidas antes que seja tarde demais.»

- **A TERCEIRA COTA, e ela tem uma armadilha que as outras duas não têm.** O Resend entra no sistema
  com a correspondência que já existe — o convite de recriação, a despedida da escola, o aviso de
  expurgo à proprietária. A cota do plano gratuito é **de duas naturezas ao mesmo tempo**:

  | Plano | Por mês | Por dia | Excedente |
  |:--|--:|--:|:--|
  | **Free** | 3.000 | **100** | não há — recusa |
  | Pro | 50.000 | sem limite | US$ 0,90 / mil |
  | Scale | 100.000 | sem limite | US$ 0,90 / mil |

  **A diária chega primeiro, e é invisível numa leitura mensal.** No dia 3 do mês a cota mensal está
  a 3% e a diária pode estar a 100%: um lote de e-mails de expurgo — uma escola com trinta alunas
  gera trinta cartas — esgota os 100 do dia numa tarde. Um painel que só mostrasse o mês diria
  «97% de folga» no minuto em que o provedor recusa o envio. É a mesma família do défice que o
  §L9c já pagou duas vezes: o número que se olha não é o número que aperta.
- **O QUE SE MEDE, E O QUE NÃO SE MEDE.** Cada fornecedor responde a uma pergunta diferente, e o
  painel diz qual:

  | Fornecedor | Mede-se | Não se mede (e porquê) |
  |:--|:--|:--|
  | **GitHub** | os runs da janela e os **minutos facturados** (cada job arredondado ao minuto, pela API dos jobs) | nada — é a cota que decide o teto, e é a que está medida de verdade |
  | **Resend** | o que o **sistema pediu** ao provedor, por mês e por dia | a fatura (bounces e repetições contam lá e só lá) |
  | **Cloudflare** | a **ocupação**: escolas, chaves no KV e bytes | pedidos e operações de KV por dia — a analítica exige um token com permissão própria, que o Worker não tem |

  **O que não se mede é dito, e não aparece como zero.** Um zero com cara de medição é pior do que a
  ausência do número: ninguém o vai conferir, e a decisão toma-se sobre ele.
- **O CUSTO DO CORREIO POR ESCOLA, e porque é o próximo número a faltar.** Hoje o contador diz
  quantas mensagens saíram; não diz de que escola. A conta que interessa — «o correio desta escola
  cabe nos dois reais que ela paga?» — fica por fazer, e o obstáculo é o desenho: o prefixo do KV é
  do tenant (`bastidores/<escola>/correio/`), e a caixa de saída guarda as cartas **que não saíram**.
  Um contador por escola é uma linha em cada envio; fica declarado como a próxima peça.
- **A RECEITA, E O QUE ELA FAZ AO CUSTO.** O painel lê o **mesmo livro** que o Financeiro — a soma
  dos contratos em vigor menos os descontos concedidos — e mostra o mês, o ano, o recebido e o em
  aberto. Uma segunda conta da receita daria um segundo número, e o que ficasse a valer seria o que
  ela lesse primeiro. A coluna que decide a migração é a **fração da receita**, e não o valor em
  dólar: o mesmo US$ 5 sobre R$ 1.400 é 0,4% e não muda decisão nenhuma; sobre R$ 70 é 7%, e muda.
  O câmbio é **declarado** (`CAMBIO_USD_BRL`, no `env` do Worker) e aparece no ecrã — buscar a
  cotação seria uma dependência que falha em silêncio e muda o número sem ninguém saber.
- **A ESCADA DA MIGRAÇÃO, e o gatilho de cada degrau** (o que o comparador do painel calcula):

  | Degrau | Custo | Gatilho |
  |:--|--:|:--|
  | GitHub Team | US$ 4/pessoa | acima de 2.000 min facturados no mês |
  | GitHub Enterprise Cloud | US$ 21/pessoa | acima de 5.833 min no mês |
  | Cloudflare Workers Paid | US$ 5/conta | ao chegar a 1.000 escritas de KV por dia |
  | Resend Pro (50 mil) | US$ 20 | ao chegar a 3.000 e-mails no mês, **ou 100 no dia** |
  | Resend Scale (100 mil) | US$ 90 | ao chegar a 50.000 e-mails no mês |

  Somados, os cinco degraus são **US$ 140/mês**. É o teto do custo de infraestrutura da operação
  atual — e é o número com que a receita tem de ser comparada, não com cada degrau isolado.
- **Onde isto vive.** A conta é pura e mora em `motor/nucleo/monitoramento.js` (as cotas com
  procedência e data, a conta dos minutos, a receita, o impacto da migração); a leitura do mundo —
  GitHub e KV, com cache — em `motor/servidor/leitura-do-monitor.js`; a página em
  `motor/servidor/painel-html.js` (`paginaDoMonitoramento`, três abas: consumo, receita, migração);
  e a rota `/monitoramento` (e `/api/monitoramento`, em JSON) no `raiz.js`. O botão está na coluna
  da esquerda do painel, ao lado do Financeiro, e é do dono pela mesma razão: as cotas e a receita
  são a conta dela.
- **A DISCIPLINA DE LEITURA, que é o que torna o painel sustentável.** Abrir o painel não pode gastar
  a cota que ele mede. Por isso: os runs vêm numa listagem paginada (não um pedido por run), os jobs
  medem-se **uma vez por run e ficam em cache** (com tecto de 12 medições por abertura, para caber
  nos 50 subpedidos do Worker), e as chaves do KV de cada escola são lidas **de hora a hora** (com
  tecto de 20 escolas), porque `list()` é operação de cota. O que a cache guarda é o RESULTADO da
  conta, nunca o resultado de um run que ainda está a correr.
- **O DEFEITO QUE O PRIMEIRO DIA EM PRODUÇÃO EXPÔS, e a correcção dele** *(17/11/2026)*. Na primeira
  leitura ao vivo o painel mostrou **557 minutos de 2.000 (27,7%)**, com uma nota discreta de que 461
  execuções estavam por medir. A contagem real da janela, feita à parte: **2.810 execuções em 30
  dias**. Ou seja, o número mostrado era cerca de **um quinto** do real, e a cota provavelmente já
  estava estourada — **o pior defeito possível num monitor**, e exactamente o que ela pediu para não
  acontecer («para não ser pega de surpresa»). Duas causas, e as duas eram de desenho:

  1. **A janela era uma amostra**: o tecto de 5 páginas lia 500 das 2.810 execuções. Uma amostra
     apresentada como total é uma mentira por omissão. Passou a **30 páginas**, que é a janela
     inteira (30 subpedidos, dentro dos 50 do Worker).
  2. **O não medido valia 1 minuto**, e um run deste sistema custa 4 quando tem quatro jobs. O
     mínimo por execução é um **piso arbitrário**, e um piso arbitrário somado a milhares de
     execuções não é um piso: é um erro de 5×. Passou a haver **calibragem por fluxo**: mede-se uma
     amostra por workflow, calcula-se a média de minutos facturados por execução **daquele fluxo**, e
     essa média vale para as que faltam. O fluxo sem nenhuma medição continua no mínimo de 1, e a
     página diz quantas foram medidas e quantas foram estimadas.

  A lição, para a próxima cota que se medir: **um número parcial tem de ser apresentado como
  parcial**, e o rodapé que o dizia estava certo — o que estava errado era o número grande em cima
  dele, que ninguém lê como parcial.

- **A SEGUNDA DESCOBERTA DO MESMO DIA, e é pior do que a primeira: a REGRA e o FORNECEDOR não
  concordam.** A conta do painel aplica o que o GitHub **documenta** — «cada job arredondado ao
  minuto». O que o GitHub **factura** lê-se noutro sítio: no campo `billable` de
  `GET /repos/{dono}/{repo}/actions/runs/{id}/timing`. Perguntou-se-lhe, e a resposta, para as
  execuções medidas:

  > `billable.UBUNTU.total_ms = 0` — em **todas** elas, com os jobs a demorarem **13 a 34 segundos**
  > de relógio.

  A regra dá-lhes 1 minuto por job; o fornecedor dá-lhes zero. Uma das duas coisas está errada, e
  não é o código que o decide: **é a fatura**. Duas leituras possíveis, e nenhuma delas se pode
  fechar daqui:

  1. **O repositório não está a ser facturado** (e então o tecto não está a ser consumido, e a
     mudança para o plano Team não tem razão de ser). A favor desta leitura está um facto
     operacional: são 2.812 execuções em 30 dias — mais de 2.800 minutos mesmo a 1 minuto cada — e
     um plano gratuito com repositório privado sem meio de pagamento **bloquearia** as execuções bem
     antes disso. As publicações correm, e correram hoje.
  2. **O campo `billable` não é de confiança nesta conta** e a fatura mostra outra coisa.

  **O que o código passou a fazer, porque isto não se resolve com uma opinião:** pede o campo de
  facturação **uma vez de 6 em 6 horas** (um subpedido, quatro por dia) e mostra-o **ao lado** do
  número da regra. Quando os dois discordam, a página diz que discordam, diz qual dos dois é o
  número grande, e manda à única fonte que fecha a questão — GitHub → Settings → Billing → Actions.
  O que ela **nunca** faz é escolher um dos dois em silêncio: um painel que esconde a divergência
  entre o que calcula e o que lhe cobram não serve para «não ser pega de surpresa»; serve para o
  contrário.
- **AS DUAS LEITURAS ACIMA FICARAM FECHADAS NO MESMO DIA, e nenhuma delas era a certa.** A
  proprietária leu a fatura e respondeu com números, a 17/11/2026:

  > «Esse mês eu tenho ultrapassado por dia mais ou menos uma média de 90 centavos de dólar. Esse
  > mês passei **1930 minutos dos 2000 minutos/mês**. Do dia 1º de novembro até o dia 17 de
  > novembro, eu tenho que pagar **12 dólares** no mês que vem. […] Alerta de pagamento aqui não
  > tenho nenhum.»

  Ou seja: **está a ser facturado** (a hipótese 1 cai) e **o campo `billable` é que não serve** (a
  hipótese 2 confirma-se). E há uma terceira coisa, que nenhuma das duas leituras previa: o ciclo é
  **mensal e reseta no dia 1**, enquanto o painel media **30 dias rolantes** — comparava duas coisas
  que não se somam. Foi essa a razão de o painel dizer 3.623 min onde a fatura dizia 1.930.

  **O que mudou, e é o desenho todo:**
  1. **O número principal é o da fatura.** `GET /users/{login}/settings/billing/actions`
     (`{total_minutes_used, included_minutes, total_paid_minutes_used}`) passa a ser a fonte;
     a regra dos jobs passa a ser **atribuição** — diz de quem é o gasto, e a soma dela não tem de
     bater com a fatura. A página diz qual dos dois números é qual, na mesma linha.
  2. **A janela é o ciclo, não 30 dias.** Começa no dia 1, que é onde a fatura começa.
  3. **A projecção.** Uma cota lida no dia 17 não diz se há problema: 1.930 de 2.000 é 96,5%. O
     painel passa a fechar a conta do mês pelo ritmo — *a este ritmo, o mês fecha em 3.406 min;
     passa o incluído em 1.406 min, o que dá US$ 8,44 de excedente*. É essa a frase que serve para
     «me programar antes que seja tarde».
  4. **O orçamento de subpedidos, explícito.** Com 20 escolas, 30 páginas + 12 medições + 20
     listagens passavam dos 50 subpedidos do Worker e **a rota caía** — um monitor que derruba a
     página que o mostra. As parcelas passam a ser atribuídas: facturação (1) + conferência (1) +
     listagens (até 8) primeiro, e o resto divide-se entre páginas e medições.

  **A permissão que falta, e ela é exacta porque o GitHub a diz no próprio 403.** O cabeçalho
  `x-accepted-github-permissions` da resposta 403 respondeu **`plan=read`**. O token em uso é fino
  (não envia `X-OAuth-Scopes`), e o que lhe falta é a permissão de **conta**: GitHub → Settings →
  Developer settings → Personal access tokens → o token → *Account permissions* → **Plan:
  Read-only**. Não é preciso token novo, nem muda o valor do token (logo, nada a actualizar nos
  segredos das Actions).
- **Critérios verificáveis (acrescento).** (viii) A conferência é nula quando o fornecedor não
  respondeu — `null` não é zero; (ix) com `billable` a zero, a página diz que esse campo **não serve
  para medir** (e não que «o fornecedor discorda» — foi o que a fatura provou); (x) com a fatura
  ilegível, o número grande é declarado como REGRA e a página nomeia a permissão que falta; (xi) o
  número principal é o da fatura quando ela é legível (`fonteDoGasto === 'factura'`), e a atribuição
  por fluxo continua visível sem se confundir com ele; (xii) a projecção do fim do ciclo aparece em
  dólares, com o **líquido** a pagar e não o bruto; (xiii) a janela começa no dia 1 do mês.

- **A FRANQUIA DO GITHUB NÃO É UM LIMITE — É UM DESCONTO, E FOI ISSO QUE SE LEU MAL.** Ela publicou
  a decomposição de utilização de 2026, e ela diz, mês a mês: `bruto` e `cobrado`. Todos os meses
  com **cobrado $0,00**:

  | mês | bruto | cobrado |
  |:--|--:|--:|
  | mai a set. 2026 | $0,02 a $0,02 | $0,00 |
  | out. 2026 | $6,45 | $0,00 |
  | nov. 2026 (1 a 17) | $11,60 | $0,00 |

  A leitura espontânea foi «vou pagar a soma desses meses, uns $18,11, no dia 30». **Não é isso.** A
  franquia do GitHub não aparece como «minutos incluídos» na fatura: aparece como **desconto igual
  ao valor usado**. Um mês dentro da franquia tem `bruto === desconto` e `líquido === 0`. A
  franquia são **$12 por mês** (2.000 min × $0,006), e **nenhum mês chegou lá** — daí os $0,00.

  O que isso muda no desenho, e é o quarto número que faltava:
  1. **O número que decide é o crédito que RESTA** ($12,00 − desconto), não o bruto, não o líquido.
     Em 17/11 restavam **$0,40**.
  2. **A projecção passa a ser em dólares e em líquido.** O mês fecha em 3.411 min = $20,47 brutos;
     descontada a franquia, **$8,47 a pagar** — e não «vinte dólares», que assustaria sem informar.
  3. **A data em que o crédito acaba.** $0,40 ÷ $0,68 por dia = **0,6 dias**: o crédito esgota-se
     **no próprio dia 17/18**. É a resposta literal a «me programar antes que seja tarde».
  4. **A atribuição por fluxo passa a declarar o seu desvio.** A regra (cada job arredondado ao
     minuto) deu 2.312 min até 17/11; a fatura diz **1.933**. A regra corre **+20%** acima, porque
     conta como facturado o que o fornecedor não conta. A página di-lo no rodapé da tabela, em vez
     de deixar duas somas a discordar sem explicação.
- **O ENDEREÇO DA API MUDOU, e o antigo mente.** `/users/{login}/settings/billing/actions` responde
  agora **410 Gone** («This endpoint has been moved»). O que existe é o relatório da plataforma
  nova: `GET /users/{login}/settings/billing/usage?year=AAAA&month=MM`, com linhas por dia e por SKU
  e os quatro campos (`quantity`, `grossAmount`, `discountAmount`, `netAmount`).
- **Critérios verificáveis (acrescento dois).** (xiv) um mês inteiro dentro da franquia paga zero,
  por muito que o bruto assuste (outubro: $6,45 bruto, $0,00 líquido, $5,55 de crédito por usar);
  (xv) o ecrã mostra o crédito que resta **e a data em que ele acaba**, e mostra o **líquido**
  projectado, não o bruto.

- **A PROJECÇÃO PASSOU A SER RUN RATE, e ela própria mostrou porquê.** A primeira versão projectava
  `ritmo × dias do mês`, e ficou errada no momento em que a rotina mudou a meio do mês: os dias
  caros já passados eram re-contabilizados como se fossem repetir-se. Medido a 17/11/2026, no mesmo
  dia da consolidação da publicação: a média do mês dava 3.416 min; a cauda de 7 dias com
  `ritmo × 30` dava 3.561 — as duas erradas, porque **os 1.936 min já gastos não vão ser gastos
  outra vez**.
  **A conta certa é o run rate: já gasto + ritmo × dias que faltam.** E o ritmo vem dos **últimos 7
  dias**, não do mês — uma média de 30 dias não vê uma mudança de rotina, uma de 7 vê.
  **E são DUAS perguntas, com dois números:** «este mês ainda cabe?» (run rate, carrega a herança
  dos dias caros) e «preciso de contratar?» (**mês inteiro ao ritmo de agora**, sem herança
  nenhuma). Confundi-las é o que faz alguém pagar um plano por causa de um mês que já passou.
- **Critérios verificáveis (mais um).** (xvi) a projecção é `já gasto + ritmo × dias que faltam`, e
  não `ritmo × dias do mês`; o ritmo vem dos últimos 7 dias, e o ecrã **diz qual janela usou**.
- **Critérios verificáveis.** (i) Um run de 11 s conta 1 minuto, e um de quatro jobs conta 4 — a
  mesma regra que fez a conta do §L9c mudar de sinal; (ii) o painel mostra as duas cotas do Resend e
  diz qual manda; (iii) o que não foi medido aparece dito, com o motivo, e nunca como zero; (iv) a
  receita é a do livro do financeiro, com um desconto por escola (o mais recente); (v) a migração
  traduz cada degrau em fração da receita, e não calcula nada sem câmbio declarado; (vi) a barra é
  `<progress>` — peça da folha — e não um `<div>` com `style=""`; (vii) abrir o painel duas vezes
  seguidas não repete as medições caras.
- **O que fica por decidir.** (a) O contador do correio **por escola** (o custo unitário que falta);
  (b) ler a analítica do Cloudflare, se ela autorizar um token com essa permissão; (c) o câmbio —
  hoje declarado à mão, e um valor fixo envelhece: ou ela o revê, ou passa a vir de uma fonte, com o
  custo de depender dela.

### L9e — A ROTAÇÃO: público enquanto o crédito aperta, privado no dia 1.º *(17/11/2026)*

> **A DECISÃO DELA, e é dela:** «a gente vai migrar, mas a gente não vai migrar para cima. […]
> o repositório ele vai se tornar público até o fechamento do mês e depois, no dia primeiro de cada
> mês, ele volta a ser privado. […] Eu não vou arcar com esse custo.»

**A POLÍTICA.** Enquanto o produto está em desenvolvimento, o `danca` (privado) consome o compute
incluído do plano Free. Quando o crédito do mês está a **cinco dias do fim**, o repositório passa a
**público** — porque *«standard GitHub-hosted runners in public repositories»* são **gratuitos e
ilimitados** e não consomem o incluído — e no **dia 1.º de cada mês volta a privado**. Não há
mudança de plano: a escada de preços do §L9c continua a ser a referência para o dia em que o
volume justificar contratar.

**PORQUE ISTO FUNCIONA, e o que custa.** O plano Free dá **$12 de compute por mês** (~2.000 min a
$0,006). Em público essa conta desaparece. O que se troca é **exposição**: um repositório público é
legível e clonável por qualquer pessoa. O que fica exposto, medido a 17/11/2026: **~62 MB**, com as
fontes pedagógicas em `professores/`, a tabela de preços em `biblioteca/comercial/planos.json`, o
motor em `motor/` e as provas em `experimentos/`. **Não fica exposto nenhum segredo** — `.dev.vars`,
`tools/.senhas-locais` e `tools/.escolas-teste` estão no `.gitignore` e a conferência do `pre-push`
(o hook real, corrido) dá «as 7 senhas não estão em arquivo versionado»; uma varredura ao
**histórico inteiro** (2.600 commits) a `ghp_`, `github_pat_`, `sk-`, AWS e chaves privadas não
encontra nada. Os *secrets* do GitHub são **write-only**: nem tornando o repositório público se lê
um de volta.

**O RISCO NÃO É O QUE SE EXPÕE — É O QUE SE ESQUECE.** A política é assimétrica: esquecer de a
tornar pública dói no bolso e nota-se (as execuções bloqueiam ou a fatura aparece); esquecer de a
tornar **privada no dia 1.º** não dói em lado nenhum — fica público e ninguém dá por isso. Por isso
o lembrete vive **no painel**, onde ela olha todos os dias (§L9d), e não numa nota de rodapé: o
bloco do GitHub diz em que metade do ciclo está, com o aviso explícito de que no dia 1.º volta a
privado.

**O PAINEL DEIXOU DE MENTIR SOBRE O DINHEIRO.** Num repositório público os minutos não são cobrados,
portanto mostrar «US$ 8,91 a pagar» seria a mesma família de erro da amostra de 500 execuções — um
número que parece medido e não é. Passaram a existir **três respostas distintas**, e o ecrã diz qual
é qual: `repositorioPublico` (a visibilidade), `liquidoDaFaturaUsd` (o que a fatura registou) e
`cobravelUsd` (o que sai da conta, **zero** em público). A projecção idem: em público, o previsto
cobrável é zero.

**Critérios verificáveis.** (xvii) num repositório público a cobrança é zero, mesmo com a fatura a
registar valor, e a projecção do fim do mês também; (xviii) num privado a projecção continua a
existir; (xix) o ecrã diz em que metade do ciclo está e **nomeia o dia 1.º** como o momento de
voltar a privado; (xx) a visibilidade é lida do GitHub (`GET /repos/{dono}/{repo}` → `private`),
com a mesma cache de hora da fatura — e `null` quando não se conseguiu ler, caso em que o painel
não afirma nem uma coisa nem outra.

**O BOTÃO DE MIGRAR, E O QUE ELE RECUSA FAZER** *(acrescento do mesmo dia)*. Ela pediu: «todos esses
planos aqui têm que ter o botão para migrar, **para aqueles que for possível**. […] a migração do
plano gratuito ela é para o tipo, se aquele repositório ele é público ou privado. Dá para fazer isso
por aqui sem eu precisar ir toda vez lá no GitHub?»

A resposta, medida e não suposta:

| degrau | migração por API? | porquê |
|:--|:--|:--|
| **GitHub Free** | **sim** | a migração não é de plano, é de **visibilidade**: `PATCH /repos/{dono}/{repo}` com `private`. É a rotação desta secção. |
| GitHub Team / Enterprise | **não** | mudar de plano é uma **subscrição de pagamento**; o GitHub não expõe essa alteração na API, só a leitura do consumo. |
| Cloudflare Workers Paid | **não** | a subscrição muda no painel, com perfil de facturação; o token do Worker não tem (nem deve ter) essa permissão. |
| Resend Pro / Scale | **não** | o Resend não expõe mudança de plano na API. |

A coluna «Migrar» existe em **todas** as linhas e o conteúdo é que muda: onde há caminho, há um
formulário; onde não há, está a razão e o sítio onde se faz à mão. **Um botão que promete o que não
faz é pior do que não ter botão** — quem carrega fica a achar que mudou de plano e só descobre o
contrário na fatura seguinte.

**Três decisões de desenho, e cada uma tem um motivo que não é estético:**

1. **É um POST de formulário, não um `fetch`.** A acção mais perigosa desta casa — abrir o
   repositório — não pode depender de um script correr. Sem JavaScript, o botão continua a
   funcionar.
2. **A confirmação é uma dobra, e o servidor exige `confirmado=sim`.** Tornar público não se
   desfaz: quem já clonou, tem. Um clique acidental não pode ser suficiente, e a falta do campo é
   **recusa** — não um valor por omissão.
3. **A defesa contra CSRF é o `Origin`.** A autenticação é `Basic`, que o navegador reenvia sozinho;
   um POST de outro sítio chegaria autenticado. Um pedido **sem** `Origin` (curl, script) passa — e
   é o correcto: quem não tem o cabeçalho também não tem as credenciais do navegador de outra pessoa.

**A permissão que falta, e como se sabe.** O token em uso tem `administration=**read**`; o `PATCH`
responde **403** com `x-accepted-github-permissions: administration=write`. O botão não inventa
sucesso: diz «não foi feito», mostra o motivo, e o motivo **nomeia a permissão lida do cabeçalho** —
«o token não pode» não diz a ninguém o que corrigir. Para o botão funcionar: GitHub → Settings →
Developer settings → o token → **Administration: Read and write**, e o segredo do Worker reposto com
o token novo.

**Critérios verificáveis.** (xxi) o plano gratuito está na escada a custo zero, e é o único com
`migrar.possivel`; (xxii) os cinco planos pagos têm linha com migração recusada, motivo e ligação;
(xxiii) no ecrã há **um** botão de submeter — o do gratuito; (xxiv) o formulário pede
`confirmado=sim` e o servidor recusa sem ele; (xxv) um 403 devolve a permissão que falta, lida do
cabeçalho; (xxvi) um pedido sem visibilidade definida é recusado em vez de assumir um valor.

**O QUE FICA POR DECIDIR.** (a) A conta tem **45 repositórios públicos** antigos (portfólio de
ensino, 2017-2019) e três privados; nenhum dos públicos tem conteúdo do Lastro. (b) Um CPF **válido
e não-sintético** (`021.500.629-17`) estava em fixtures de `experimentos/provar-cadastro-do-professor.js`
e num comentário de `motor/servidor/unicidade.js`; foi substituído por um sintético (`987.654.321-00`)
**no presente**, mas continua em **3 commits do histórico** (2026-11-16). As âncoras `.fipp` cobrem
**conteúdo de ficheiros** e não commits, logo uma reescrita não as quebraria — mas custaria os SHAs
citados no `REGISTRO.md`, que é a razão pela qual a decisão fica aberta e não foi tomada por mim.

### L9f — A auditoria dos workflows: o minuto, a aula e a conta *(17/11/2026)*

> **O PEDIDO, nas palavras dela:** «O próximo passo mais produtivo é fazer uma auditoria quantitativa
> dos workflows optimizados, com minutos faturados, quantidade de execuções e projecção mensal. Assim
> dimensionamos as extensões com dados reais, e não com estimativas.» E os cinco números que a
> auditoria tem de responder: minutos facturados por processamento · processamentos por dia · minutos
> por mês num cenário real · capacidade disponível para novas escolas · em que momento migrar para
> plano pago, pela conta `capacidade = minutos disponíveis ÷ minutos facturados por processamento`.
>
> **O que esta secção dimensiona.** A unidade comercial declarada nesta rodada — **a aula
> processada**, com franquias de **100 / 300 / 800 aulas por mês** (Básico / Intermediário /
> Avançado) e os preços **R$ 69,90 / 99,90 / 139,90**. *O aditivo que fixa essa unidade por escrito
> ainda não está neste ficheiro à data desta auditoria; a auditoria vale pelos números que mede, e
> eles não dependem de onde o aditivo está escrito.*

**1. O método, e a prova de que o método presta.** O GitHub não devolve os minutos facturados por
execução: o campo `timing.billable` veio **`0` nas dezassete execuções amostradas** (dezassete nomes
de fluxo, um representante de cada), tal como o §L9d já tinha achado. A única via é reconstruir a
regra da casa — **cada job arredondado ao minuto, para cima** — e conferi-la contra a fatura.

| posto (por volume) | medido (jobs × ⌈s/60⌉) | fatura | erro |
|:--|--:|--:|--:|
| 1.º | 348 | 321 | +8,4% |
| 2.º | 214 | 205 | +4,4% |
| 3.º | 186 | 177 | +5,1% |
| 4.º | 153 | 151 | +1,3% |
| 5.º | 114 | 118 | −3,4% |
| 6.º | 110 | 101 | +8,9% |
| 7.º | 70 | 73 | −4,1% |
| 8.º | 50 | 54 | −7,4% |
| 9.º | 36 | 37 | −2,7% |
| 10.º | 31 | 31 | 0% |
| **soma** | **1.312** | **1.268** | **+3,5%** |

A fatura de novembro traz **uma linha por dia**, mas a API de uso **não devolve a data de cada
linha** — por isso a conferência é **por posto e não por data**: os dez volumes medidos (8 a 17/11)
ordenados, contra as dez linhas da fatura ordenadas. As duas séries casam **posto a posto**, e o
erro nunca passa de 8,9%. E o erro tem sinal: o modelo **sobrestima 3,5%** no total, porque conta o
job inteiro quando a fatura pode arredondar de outra maneira. Um modelo que erra para cima é o que
se quer numa conta de capacidade. *(As 1.000 execuções analisadas vêm da paginação da API, que
satura em 1.000: a janela pedida foi de 30 dias e o que voltou cobre **8 a 17/11**. A fatura cobre o
mês inteiro, e é ela que dá os dias 1 a 7 — 697 min em sete dias, 99,6/dia.)*

**2. Quanto custa cada operação — medido, não estimado.**

| operação | fluxo | jobs | relógio (p50) | minutos facturados | n |
|:--|:--|--:|--:|--:|--:|
| **lançar uma aula** | `Fechar os derivados` | **1** | 14 s | **1 min** | 10 |
| editar o `.conf` de uma variante | `Fechar os derivados` **+** `Publicar o sistema` | 2 | 51 s no total | **2 min** | 3 |
| **publicar código** | `Publicar o sistema` | **1** | 40 s | **1 min** | 21 |
| **gerar o pacote de um ciclo** | `Gerar o ciclo` | **1** | 110 s | **2 min** | 52 |
| **habilitar uma escola** | `Criar a escola` | **1** | 39 s | **1 min** (p90 65 s; máx **1.363 s = 23 min**) | 23 |

**A aula custa um minuto, e é o número que a franquia comercial usa.** O «Guardar» do lançamento
escreve `professores/<prof>/ciclos/ciclo-NN-<variante>-*` num **commit só** (a árvore, não um ficheiro
de cada vez): casa `professores/**` do `derivados.yml` e **não** casa nenhuma das entradas do
`publicar.yml` — o `professores/**/ciclos/ciclo-*/**` pede uma **pasta**, e o lançamento escreve
**ficheiros**; o `professores/**/ciclos/*.conf` pede um `.conf`, e o lançamento não toca nele. Um
job, um minuto. Medido depois do corte: **quatro execuções de `Fechar os derivados`, 16 s e 33 s
(dois pares) — 1 minuto cada.**

**3. A consolidação, medida dos dois lados.** O mesmo trabalho, antes e depois:

| | pushes | execuções | jobs | minutos | min/push |
|:--|--:|--:|--:|--:|--:|
| **8–17/11 até ao corte (13:01Z)** | 285 | 972 | 1.155 | **1.284** | **4,51** (mediana 3 · p90 10 · máx 27) |
| **17/11 depois do corte** | 23 | 28 | 28 | **28** | **1,22** (mediana 1 · p90 2 · máx 2) |
| **contrafactual**: os mesmos 285 pushes, com o modelo de hoje | 285 | — | — | **444** | **1,56** |

**A redução é de 65,4%.** E há uma segunda economia que não estava à vista: no regime antigo
1.284 min de cota compravam 447 min de relógio (**2,87×** de desperdício de arredondamento); no
regime novo, 28 min compram 16,3 min (**1,72×**). **A consolidação não encurtou o trabalho — tirou
o arredondamento que se pagava por trabalho que não existia.**

**4. A fatura, e o crédito que resta.** Lido hoje pela API de uso, nas duas competências:

| mês | minutos | bruto | desconto | **cobrado** |
|:--|--:|--:|--:|--:|
| outubro/2026 | **1.075** | US$ 6,45 | US$ 6,45 | **US$ 0,00** |
| novembro/2026 (1–17) | **1.965** | US$ 11,79 | US$ 11,79 | **US$ 0,00** |

Novembro gastou **98,25% da cota em 17 dias**, e o crédito de $12 está a **US$ 0,21 do fim**. É o
estado que o §L9e antecipou: o `pagar` só aparece quando o crédito acaba, e ele está a acabar.

**5. Quem consome: a engenharia, não as escolas.** O contrafactual partido por classe, nos mesmos
dez dias:

| classe | minutos (modelo de hoje) | projecção/mês |
|:--|--:|--:|
| **engenharia (deploys do sistema)** | **174** | **522** |
| escola (lançamentos) | 173 | 519 |
| geração de pacotes | 74 | 222 |
| habilitação de escolas | 23 | 69 |

**O maior consumidor da cota gratuita é o desenvolvimento do próprio produto — 522 min/mês, mais do
que uma escola inteira do Intermediário.** É a descoberta que muda a leitura do §L9c: a pergunta
«quantas escolas cabem» tem, à frente, uma pergunta que ninguém tinha feito — «quanto é que a nossa
própria obra come». E é por isso que o §L9e existe (rotação para público) e que ele é
**temporário**: no dia em que houver escola pagante, o repositório tem de ficar **privado**, porque
as fontes pedagógicas não se expõem. **Toda a conta desta secção é a conta do mundo privado.**

**6. A projecção do mês.** 444 min em dez dias = **44,4 min/dia → 1.332 min/mês = 67% da cota**. No
modelo antigo, o mesmo trabalho projectava **3.852 min = 193%** — mais do que o dobro da cota, com
execuções bloqueadas perto do dia 20. **A consolidação mudou o mês de «não cabe» para «cabe com um
terço de folga», sem reduzir um único passo do trabalho.**

**7. A capacidade para novas escolas.** `capacidade = (2.000 − engenharia) ÷ minutos por aula` =
`(2.000 − 522) ÷ 1` = **1.478 aulas/mês**. Repartidas pela franquia (que é um **teto**, não um
consumo):

| só com um plano | franquia | min/escola | escolas no teto | a 40% de uso | receita/mês a 40% |
|:--|--:|--:|--:|--:|--:|
| Básico | 100 aulas | 100 | **14** | **36** | R$ 2.516 |
| Intermediário | 300 aulas | 300 | **4** | **12** | R$ 1.199 |
| Avançado | 800 aulas | 800 | **1** | **4** | R$ 560 |

**A cota gratuita favorece muitas escolas pequenas, e não poucas grandes** — a franquia do Avançado
(800 aulas) come 40% da cota inteira sozinha. Não é um problema de desenho; é a aritmética a dizer
que **o plano de topo é o que obriga a pagar**, e ele é o que paga menos por minuto.

**8. Quando migrar — e o gatilho não é o dinheiro.** O minuto excedente custa **US$ 0,006 = R$ 0,033**
(câmbio 5,50). Uma aula além da cota custa **três cêntimos e três décimos** contra uma receita de
**R$ 0,175 a R$ 0,699 por aula**: a margem do compute é de **81% a 95%**, e dentro da cota é 100%.
**O compute nunca foi o problema económico.** A escada, em minutos:

| degrau | franquia | custo | ponto de indiferença |
|:--|--:|--:|:--|
| Free | 2.000 min | US$ 0 | até 2.000 min |
| Free + excedente | — | US$ 0,006/min | 2.000 → 2.666 min (o excedente custa até $4) |
| **Team** | 3.000 min | **US$ 4/pessoa** | **acima de 2.666 min** — 666 min × $0,006 = $4 |
| Free+excedente ou Team+excedente | — | — | ~5.833 min (2.833 × $0,006 + $4 = $21) |
| **Enterprise** | 50.000 min | US$ 21/pessoa | acima de ~5.833 min |

**O que dói não é a fatura, é a paragem.** Em repositório privado e cota esgotada, o GitHub **bloqueia
as execuções** — e o lançamento da professora falha sem que ninguém tenha dito que ia falhar. O
gatilho da migração é, portanto, **de disponibilidade, e não de preço**: migra-se quando a
**projecção do mês** passa dos 2.000 min, e a projecção existe no painel do §L9d exactamente para
isso ser visto antes e não depois. Hoje a projecção é **67%**.

**9. As extensões — a regra dela, e porque a minha estava incompleta.** *(Reescrito a 17/11/2026
depois de ela corrigir o critério; a versão anterior está no `REGISTRO.md` como o que se pensou
primeiro.)*

**O que eu tinha escrito, e o que faltava.** Eu deduzi um **piso** — «a extensão não pode ser tão
barata que o plano de baixo alcance a franquia do de cima» — e parei aí. O piso é
**R$ 0,15/aula** para o Básico (69,90 + 200 × 0,15 = 99,90) e R$ 0,08 para o Intermediário, e a
aritmética está certa. Mas um piso, sozinho, diz que **qualquer preço acima de 15 centavos serve** —
e eu propus o mais próximo do piso (R$ 0,20). Foi essa a leitura errada, e não a conta.

**A regra dela, e é a que manda:** «o custo unitário da aula da extensão é **maior** do que o custo
unitário da aula no próximo plano». O piso de 15 centavos é uma **consequência fraca** dessa regra; a
regra é mais forte e produz um número diferente:

| o que se compara | conta | resultado |
|:--|:--|--:|
| a aula do **Intermediário** (o plano acima do Básico) | 99,90 ÷ 300 | **R$ 0,333** |
| a aula do **Avançado** | 139,90 ÷ 800 | **R$ 0,175** |
| a aula do **Básico** (o que a escola já tem) | 69,90 ÷ 100 | **R$ 0,699** |

**A extensão tem de ficar acima de R$ 0,333.** Abaixo disso ela seria mais barata do que a aula do
plano de cima, e **ninguém migraria nunca** — foi exactamente o defeito da minha proposta de
R$ 0,20. E há uma segunda ponta, que só existe no degrau de entrada: acima de **R$ 0,699** ela seria
mais cara do que a aula do **próprio** plano em que a escola está, e deixaria de ser expansão para ser
penalidade.

**E aqui a prova corrigiu a prosa, que é para isso que ela serve.** Se se exigirem as duas pontas ao
mesmo tempo, as janelas **não se tocam**:

| degrau | «mais caro do que o plano de cima» | «mais barato do que o próprio» | janela |
|:--|--:|--:|:--|
| sobre o **Básico** | R$ 0,333 | R$ 0,699 | **(0,333 ; 0,699)** |
| sobre o **Intermediário** | R$ 0,175 | R$ 0,333 | (0,175 ; 0,333) |
| sobre o **Avançado** | não há plano acima | R$ 0,175 | **vazia** |

**A interseção das três é vazia** — `max(pisos) = 0,333` não é menor do que `min(tectos) = 0,175` —,
logo **não existe um preço único que satisfaça as duas pontas em toda a escada**. A conclusão não é
que a regra está errada: é que **a regra que se escreve é a de cima** («o preço da aula da extensão é
maior do que o preço da aula do plano de cima»), essa sim cumprível por um preço único, e a ponta de
baixo é um **bónus do degrau de entrada**, não uma condição. Nas palavras dela, é assim mesmo: o que
tem de valer é que **migrar seja melhor por aula**; que a extensão seja ou não melhor do que o plano
em que a escola já está é secundário — e quando não é, o efeito é empurrar para cima, que é o que se
quer.

**O argumento dela, e ele fecha.** «Vai chegar um momento que quem vai crescer de verdade migra de
plano, mas quem está crescendo aos pouquinhos compra a extensão.» Há, então, **dois** critérios ao
mesmo tempo, e eles não se contradizem — cruzam-se num ponto:

1. **Por aula, o plano para onde se migraria é sempre melhor.** É a regra acima: a extensão custa
   mais por aula do que **o plano de cima**. Sempre. Não há preço que mude isso — e é isso que
   garante que subir nunca sai mais caro por unidade.
2. **No desembolso de hoje, a extensão é menor.** Quem precisa de 140 aulas paga R$ 85,90
   (Básico + 2 pacotes) e não R$ 99,90 — e não compra 300 aulas que não vai usar.

**O ponto de viragem (F\*) é onde as duas coisas se encontram:** `F* = franquia do plano + (preço do
plano de cima − preço do plano de baixo) ÷ preço da aula da extensão`. Abaixo de F\*, o desembolso
manda e a extensão ganha; acima, o preço por aula manda e o plano ganha. **E o preço da extensão é,
portanto, um comando e não um custo a minimizar: ele escolhe ONDE a migração acontece.**

| preço da aula da extensão | migra do Básico aos | % da franquia de 300 | migra do Intermediário aos | % da franquia de 800 | +20 | +50 | +100 |
|:--|--:|--:|--:|--:|--:|--:|--:|
| R$ 0,30 — **reprova a regra** | 200 | 67% | 433 | 54% | R$ 6 | R$ 15 | R$ 30 |
| R$ 0,35 | 186 | 62% | 414 | 52% | R$ 7 | R$ 17,50 | R$ 35 |
| R$ 0,40 | 175 | 58% | 400 | 50% | R$ 8 | R$ 20 | R$ 40 |
| **R$ 0,50** | **160** | **53%** | **380** | **48%** | **R$ 10** | **R$ 25** | **R$ 50** |
| R$ 0,60 | 150 | 50% | 367 | 46% | R$ 12 | R$ 30 | R$ 60 |

**A proposta: R$ 0,50 por aula**, nos três tamanhos que o aditivo já fixa (+20 / +50 / +100). Os
motivos, e são três:

- **Cumpre a regra dela com folga** (0,50 > 0,333 > 0,175) e fica **abaixo da aula do próprio Básico**
  (0,699) — no degrau de entrada a extensão **melhora** o preço médio de quem a compra, que é o que a
  torna atraente nesse degrau. Nos dois de cima ela fica acima (0,50 > 0,333) e o efeito inverte-se:
  encarece o médio e **empurra para o plano de cima**, que é exactamente o que se quer.
- **Dá os números redondos que a conciliação manual pede:** R$ 10, R$ 25, R$ 50. Com R$ 0,40 sairiam
  R$ 8, R$ 20, R$ 40 — também redondos. Com R$ 0,35, R$ 7 / R$ 17,50 / R$ 35: não.
- **Põe a migração perto de metade da franquia** (160 de 300; 380 de 800), que é o ponto em que a
  escola já sabe que cresceu. Mais perto do tecto (R$ 0,30) e ela migra sem ter crescido; mais longe
  e a extensão vira o plano de facto.

**O desembolso, medido com os pacotes de +20 e a R$ 0,50:**

| a escola precisa de | Básico + pacotes | desembolso | o Intermediário dá 300 por | quem ganha |
|:--|:--|--:|--:|:--|
| 120 aulas | +1 | **R$ 79,90** | R$ 99,90 | extensão |
| 140 aulas | +2 | **R$ 89,90** | R$ 99,90 | extensão |
| 160 aulas | +3 | **R$ 99,90** | R$ 99,90 | **empate — e é aqui que se migra** |
| 200 aulas | +5 | R$ 119,90 | **R$ 99,90** | plano |
| 300 aulas | +10 | R$ 169,90 | **R$ 99,90** | plano, por R$ 70 |

**A margem do compute não muda com isto:** uma aula custa **R$ 0,033** de minuto excedente (ou nada,
dentro da cota), contra **R$ 0,50** de receita. **A extensão tem 93% de margem**, e o preço dela não
se decide pelo custo — decide-se pelo posicionamento. Foi por isso que o meu «bilhete mínimo para a
conciliação manual» era um critério errado: **a extensão não é uma segunda cobrança.** O aditivo já a
define como recorrente e **somada à franquia** («somar-se à franquia do plano em cada renovação
mensal»), logo entra no **mesmo Pix mensal** da escola. Não acrescenta uma linha a conciliar — só
muda o número da que já existe. O critério morre, e o número que sobra é o arredondamento, que é por
onde a proposta acima foi escolhida.

**Onde a ponta de baixo não se aplica, e são os dois degraus de cima.** A R$ 0,50 a extensão fica
**acima** da aula do Intermediário (R$ 0,333) e muito acima da do Avançado (R$ 0,175) — logo, para
quem já está nesses planos, a extensão é **mais cara por aula do que o plano que ele tem**. Não é um
defeito: é a regra a empurrar para cima, e no Intermediário a migração fica às **380 aulas** — o
Avançado dá 800 por R$ 139,90, e quem chega lá compra-o. E no **topo** é o limite do desenho: **não há
plano acima**, a janela é vazia, e uma extensão no Avançado custa **2,86× a aula do próprio plano** —
a aula mais cara do catálogo. É consequência **declarada**: acima de 800 aulas não há upgrade, há
conversa, e o aditivo já diz que acima do topo a escola fala com ela.

**10. A contradição que a aritmética revelou (C24) — RESOLVIDA a 17/11/2026.** O §L9c registou «no
mínimo 5 aulas por dia», que são **110 aulas/mês**, e a franquia do **Básico é 100**. Perguntei se as
5/dia eram da escola de uma turma ou da escola no tamanho máximo, porque a resposta mudava o preço do
degrau de entrada.

**A resposta dela, e é decisiva: «É uma escola. Uma escola no tamanho máximo, exatamente.»** As
5/dia — 110 aulas/mês — são o consumo de uma **escola no tamanho máximo**, e não de qualquer escola.
Logo:

- **Uma escola do Básico (1 professor, 1 turma, 3 lançamentos por semana) lança ~13 aulas/mês.** A
  franquia de 100 é **sete vezes e meia** o que ela usa. O degrau de entrada está folgado, e não
  apertado: **não há contradição**, havia duas frases a falar de escalas diferentes.
- **Nenhuma escola vai precisar de extensão por crescer «aos pouquinhos» a partir do Básico** — para
  chegar às 100 aulas ela tem de ser ~8× a escola mínima. **A extensão serve a escola que já é
  grande**, e é por isso que ela existe numa escada de três degraus com saltos de 3× e 2,7×.

**O que a resposta dela muda na conta da capacidade — e é o achado desta rodada.** Se a escola no
tamanho máximo consome **110 aulas/mês**, então a cota gratuita sustenta `1.478 ÷ 110` = **13 escolas
no tamanho máximo** (e não as 3 que o §L9c calculava). Mas o §L9c calculou essas 3 a partir de
**440** aulas/mês — «20 professores × 1 aula/dia × 22 dias» —, e **110 ≠ 440 é um factor de 4**. Não
escolho por dedução: é a **C25**.

**11. O que já está implementado — e o que não está** *(acrescento do mesmo dia, 17/11/2026)*.

O aditivo **substituiu a matriz comercial**, e uma matriz comercial em documento não muda o que o
produto cobra. Foi por isso que uma parte foi implementada **no mesmo dia**, e a outra ficou
declarada. A fronteira entre as duas é o **contador de aulas**, e ela é explícita:

| peça | estado | onde |
|:--|:--|:--|
| O catálogo com as franquias **100 / 300 / 800** e os pacotes **+20 / +50 / +100** a R$ 0,50/aula | **feito** | `biblioteca/comercial/planos.json` — `assinaturas[].aulas`, `pacotesDeAulas` |
| Os lotes de professores/alunos como **legado de leitura** — nada novo os vende, e um contrato antigo continua legível | **feito** | idem, `lotes._nota` |
| `franquiaDoPlano`, `franquiaDoContrato`, `situacaoDaFranquia` (os quatro estados e o **excedente**) | **feito** | `motor/nucleo/comercial.js` |
| **O cadastro deixou de ser travado** pelo plano — `cabe` é sempre `true`, e a referência de tamanho continua medida e avisada | **feito** | `comercial.js → travaDoPiso` |
| O cartão da escola e o Financeiro do painel mostram **a franquia** e já não chamam «piso/teto» a um limite que não trava | **feito** | `bastidores.js`, `painel-html.js` |
| O formulário do contrato aceita **pacotes de aulas**, e a rota grava-os | **feito** | `painel-html.js`, `raiz.js` |
| A receita do monitoramento lida **em aulas** (franquia vendida, preço por aula contratada e usada) | **feito** | `monitoramento.js → receita().aulas` |
| **O contador de aulas** — somar as aulas processadas por escola e por mês | **NÃO feito, e é o próximo** | `PLANO-CONTADOR-DE-AULAS.md` |
| O **excedente cobrado** no Financeiro | **não** — depende do contador | — |
| O botão «criar a aula N» | **não** — está desenhado | `PLANO-CONTADOR-DE-AULAS.md` §5 |
| A telemetria separada de cadastro e de aulas (§ADITIVO §6) | **não** | — |

**E o que não se fez tem uma razão que não é falta de tempo.** A franquia sem contador é uma
promessa que não se pode verificar: o cartão mostra «100 aulas por mês» e **cala o consumo**, porque
`aulasUsadas` chega `null`. Dizer «0 de 100» sobre uma contagem que não se fez seria afirmar que a
escola não trabalhou. É a mesma regra do `ancora: null`: o campo que não tem produtor sai nulo, e
não sai zero.

**A aula 01 conta — e a pergunta foi minha, não dela.** «É claro que a aula um conta, que nasce com
o ciclo. É a primeira aula, ela se chama aula um.» A regra do plano do contador não tem excepção: uma
aula conta quando está no `aulas` do `-dados.json`, e a aula 01 está lá desde o primeiro dia. Fica
dito o que isso implica, para não voltar como surpresa: **um ciclo gerado e nunca usado consome uma
unidade** — a geração do ciclo é o acto que cria a primeira aula, e é o mais caro de todos (2 minutos
de Actions). Se incomodar, o remédio é comercial, não um contador que ignora o que aconteceu.

**E a inadimplência tem uma escada, e é uma regra de negócio inteira** *(17/11/2026)*: um mês sem
pagamento → contactar; dois → contactar outra vez; **três → a escola pode ser expurgada**. E a
resposta à pergunta que faltava — «o que acontece a uma escola sem pagamento e com aulas
processadas?» — é: **fica desabilitada**. «O máximo que ela consegue é visualizar as coisas, ela não
consegue criar, editar, não consegue fazer nada, só consegue visualizar. E aí isso vai durar três
meses e aí não tendo jeito de resolver, ela vai ser expurgada.»

**Quem desabilita é ela**, e isso não é detalhe de implementação — é a alavanca: «quem é que habilita
ou desabilita? Sou eu. Eu que faço isso. […] é uma estratégia minha para negociação.» O que estava
feito continua a valer: a suspensão devolve **402** à escrita e deixa passar toda a leitura
(`producao.js`, `ehEscrita`), porque cortar a leitura de um relatório já escrito seria apagar
trabalho, e não cobrar. O que foi **acrescentado** é a tabela do monitor: quem deve, há quantos meses,
desde quando, quanto, e em que degrau da escada — **só quem deve**, o mais antigo primeiro, e o mês
que ainda não venceu não conta.

**O regime de teste está LIGADO, e é um risco medido.** `CARENCIA_DE_TESTE_MINUTOS = 5` e a chave
`expurgo/regime-de-teste-desde` existe no KV (gravada a 16/11/2026): hoje a carência do expurgo é de
**cinco minutos**, e não de três meses. O próprio código o declara — «uma escola suspensa por engano é
apagada cinco minutos depois». A regra de negócio que ela acaba de enunciar é de **três meses**, logo
o interruptor tem de voltar a `null` **antes** de existir uma escola de verdade a pagar.

**E a C25 ficou resolvida no mesmo dia, com a prudência dela:** «Eu acho que a gente tem que contar
com a capacidade menor, né? Para a gente ser prudente.» **440 aulas/mês** para a escola no tamanho
máximo — a leitura conservadora, **3 escolas** na cota gratuita e não 13. A razão pela qual o número
real não se pode derivar é a que fica: «a gente não sabe como é que a escola vai adotar de fato
dentro do seu negócio de verdade, se ela vai pagar percentual para o professor ou se ela vai pagar
por hora aula.» O número depende de um modelo de negócio da escola que ainda não existe; planeia-se
com o pior caso e mede-se com o contador quando houver escolas a lançar.

**Critérios verificáveis.** (xxvii) o painel mostra os minutos faturados da janela e eles batem com
a fatura da API de uso dentro de 5% — o modelo `jobs × ⌈s/60⌉` é o que se usa, e `timing.billable`
não se lê; (xxviii) o custo de **um lançamento** aparece como **1 minuto**, e um teste que o force a
2 reprova; (xxix) a projecção do mês aparece **em minutos e em percentagem da cota**, com o número de
dias que faltam; (xxx) a capacidade em escolas é calculada a partir da franquia **e** de uma taxa de
uso declarada — nunca da franquia sozinha; (xxxi) o gatilho de migração é a **projecção acima de
2.000 min**, e não o crédito gasto; (xxxii) **o preço da aula de qualquer extensão é maior do que o
preço da aula de qualquer plano** — a asserção corre sobre a tabela inteira, e uma extensão a R$ 0,30
tem de reprovar; (xxxiii) o **ponto de viragem** de cada degrau é calculado e exibido, e acima dele o
plano de cima tem de custar **menos** do que o plano de baixo com extensões de volume equivalente;
(xxxiv) o catálogo declara 100 / 300 / 800 e o código não repete nenhum desses números; (xxxv) `travaDoPiso` devolve `cabe: true` para qualquer quantidade de pessoas, e `referencia`/`aviso` quando passa; (xxxvi) a conta devolve `excedente` e nunca uma recusa por franquia; (xxxvii) `situacaoDaFranquia` distingue `usadas: null` de `usadas: 0`; (xxxviii) nenhuma superfície chama «piso» ou «teto» ao número de pessoas; (xxxix) a soma de aulas do parque é `null` quando algum contrato não tem contagem — nunca uma parte apresentada como o todo. Estes seis últimos são os da **implementação de 17/11/2026**, e correm em `experimentos/provar-a-franquia-de-aulas.js` (42 asserções). Os quatro seguintes são os da **inadimplência**, que a proprietária enunciou como regra de negócio a 17/11/2026: (xl) a escola suspensa **lê tudo e não escreve nada** — a escrita devolve 402 com a frase do núcleo, e a leitura passa; (xli) a inadimplência conta **só os meses vencidos e não pagos**, e um mês que ainda não venceu não é atraso; (xlii) a lista de devedores traz **só quem deve**, o mais antigo primeiro, e diz o degrau de cada escola (1–2 = contactar; 3+ = pode expurgar); (xliii) o sistema **conta e não decide** — desabilitar e expurgar não se derivam de uma contagem de meses, porque a alavanca da negociação é dela. Correm em `experimentos/provar-monitoramento.js` (104 asserções).

**O que esta auditoria NÃO mede, e não pode medir hoje.** (a) **A taxa de uso real de uma escola** —
não existe nenhuma escola pagante a lançar aulas; o que há são as escolas de teste, e o consumo delas
é o *nosso*. Por isso as tabelas do ponto 7 têm a coluna «a 40% de uso» **declarada**, não medida.
(b) **O tráfego de leitura** (KV, pedidos ao Worker): a fatura do GitHub não o vê e o §L9c já mostrou
que ele é fração de 1%; medir isso é o painel do §L9d, e ele já o lê. (c) **O custo das outras
quotas** — Resend (3.000/mês **e** 100/dia) e Cloudflare — continuam onde o §L9d as pôs: medidas,
mas fora desta conta, que é a dos minutos.

### L10 — O vocabulário do domínio que falta (identificadores estáveis · contexto · intervenção · resposta)

- **Objetivo e justificativa.** Dar existência modelada aos conceitos com que as perguntas do
  catálogo são formuladas — **componente técnico**, **combinação** (o «contexto»),
  **intervenção docente** e **resposta observada** — e à **modalidade** e ao **nível** como
  entidades referenciáveis. Sem isto, quatro das oito perguntas (T02, T04, T05, P02) **não têm
  como ser respondidas**: não é o dado que falta ler, é o conceito que não existe (§2.10, §3 C10,
  §7).
- **Situação atual.** Medido nos três conteúdos: `componente` **0**, `combina` **0**,
  `interven` **0**, `resposta observada` **0** ocorrências. `modalidade` só em prosa na anamnese e
  como atributo da **curadoria** no KV. `exercício` só no plano (5), `objetivo` no plano (53) e no
  PO (18). O que mais se aproxima: `itens-por-dimensao` (PO — os itens que o PO manda observar, que
  **são** o «componente» de facto) e `aula-1-sequencia`/`estrutura-de-cada-aula` (plano — a
  sequência e os blocos).
- **Lacunas.** (1) O «contexto» (isolado × combinação × sequência × bloco) não é uma **relação**,
  é prosa; (2) a intervenção docente não é registada em sítio nenhum; (3) a resposta observada só
  existe como célula do lançamento, sem entidade própria; (4) a modalidade não é campo; (5) o
  «componente» existe como **item de dimensão do PO** e não como **entidade reutilizável** entre
  ciclos — sem identidade, dois ciclos não sabem que falam do mesmo plié.
- **Dependências técnicas e de domínio.** **É uma frente de conteúdo (P-16) antes de ser de
  código**: o vocabulário tem de ser declarado e aprovado antes de ser modelado. Depende de L1
  (as chaves) e L2 (as identidades); alimenta L6 (§7 — é o que destranca T02/T04/T05/P02) e a
  ideia de «elemento técnico» que a proveniência (§2.7) e o índice (L4) usam.
- **Entregas.** (a) O **vocabulário declarado** dos conceitos em falta, com definição de domínio e
  o campo `[Preencher]` onde a decisão for da pesquisadora (não inventar a definição de
  «combinação» — ela difere entre tradições, e o texto 1 §7 proíbe presumir equivalência);
  (b) o **identificador estável** de cada conceito e a ligação ao que já existe
  (`itens-por-dimensao` do PO como origem do «componente»); (c) a **relação** componente ×
  contexto (o que transforma a prosa em cruzável); (d) o lugar de registo da **intervenção** e da
  **resposta** na captura — se forem registadas na aula, entram na folha; e a decisão de **não**
  os registar, se for essa.
- **Critérios verificáveis.** (i) Cada conceito novo tem definição **citável** (de onde vem) e
  `[Preencher]` onde não há fonte — nenhum definido por dedução; (ii) renomear o rótulo de um
  conceito não muda o seu id (herda o critério de L1); (iii) as quatro perguntas T02/T04/T05/P02
  passam a ter os dados que precisam **declarados** — verificado pelo quadro do §7 preenchido sem
  lacuna; (iv) nenhuma definição nova colapsa tradições distintas no mesmo conceito (revisão
  contra o princípio do texto 1 §7).
- **Riscos e decisões por confirmar.** (a) **Risco alto de conteúdo**: definir «combinação» por
  analogia com RAD quando a tradição é outra (Graham, Limón, Cunningham — a lista que o utente
  traz) — é a razão de a frente ser de conteúdo, não de engenharia; (b) C10 (ordem: L10 antes ou
  depois de L6); (c) o que fazer com o que já está escrito como prosa nos PO publicados —
  permanece prosa, declarado, e não se reinterpreta.
- **Prioridade.** **P1** — tem de correr **antes** de L6 (é o que a destranca parcialmente) e em
  paralelo com L1/L2; não bloqueia L3.

### L11 — A porta paga: cobrança, verificação e liberação de escolas

> **MUDANÇA DE MODELO — 16/10/2026.** Esta frente foi desenhada sobre um **provedor
> automatizado** (a InfinitePay, com webhook e verificação activa). A estratégia entregue em
> 16/10/2026 (§L12) **inverte a ordem**: a primeira versão cobra por **Pix com conciliação
> MANUAL** do administrador, e a integração com provedor passa a **caminho futuro**. O que isso
> muda aqui: o **adaptador de pagamento** (E1) deixa de ser a peça central e passa a ser a
> **porta** por onde a integração futura entrará; a **verificação** (E5) continua obrigatória como
> desenho, mas na primeira versão **quem verifica é uma pessoa**, conferindo o crédito na conta —
> e a estratégia é explícita que **comprovante enviado pelo usuário não é confirmação**. A **E8**
> deixa de ser «a integração» e passa a ser **uma** integração possível. O resto — o lado público
> (E2), o valor (E3), a autorização de uso único (E6), a recuperação (E7) — **não muda**.

- **Objetivo e justificativa.** Fazer a porta de entrada do Lastro ser **paga e automática**: a
  pessoa entra na página pública, escolhe o plano, paga por **Pix**, e — **só depois de o
  pagamento estar confirmado pelo servidor** — a criação da escola é autorizada, sem ninguém
  conferir extrato à mão. A justificativa é do dono do produto e é comercial: hoje **não existe
  nada** de plano, preço, cobrança ou assinatura (§2.9), e a porta pública que a cobrança exige
  **também não existe** (C11). A frente existe para que a decisão de «abrir o sistema ao público»
  seja **um desenho**, não um improviso — e para que o dinheiro nunca seja o que autoriza uma
  escola sem verificação.

- **Origem — e o que este documento fez com ela.** A frente nasce de um **rascunho do dono do
  produto** (entregue em 15/10/2026, sobre «a porta paga»). O rascunho foi tratado como **texto a
  auditar**, não como especificação pronta: cada afirmação dele sobre o **código** foi medida
  (§«Situação atual»), cada capacidade que ele supõe do **provedor** foi conferida na
  documentação pública (§«O provedor em avaliação») e o que não se confirmou ficou **declarado
  como pendente**, não preenchido por dedução. **Uma afirmação sua não resistiu à medição** — a de
  que já existe um fluxo público (C11) —, e o efeito dela é de escopo, não de detalhe.

- **Situação atual — inventário medido.** Os sete componentes que a frente toca, um a um, com o
  que a medição mostrou. **Nada disto foi alterado**; é leitura.

  | # | Componente | O que existe hoje (medido) | Serve para L11? |
  |:--|:--|:--|:--|
  | 1 | **A página e o portão** — `raiz/index.html`, `motor/servidor/raiz.js:32` e `:268` | **Um** portão para tudo: Basic auth (`tmenegaz` + secret `SENHA_RAIZ`), conferido uma vez, cobrindo a página e todas as rotas de produto. Pública só `/api/saude` (`:261`). `/` sem credencial → **401** | **Não** — não há lado público. É a **obra** de C11-1 |
  | 2 | **O endpoint de criação** — `POST /api/criar-escola` (`raiz.js:457`) | Ativo atrás da senha; exige `CLOUDFLARE_API_TOKEN` + `GITHUB_TOKEN` (secrets); valida identidade do professor (homônimo/slug, `validarCriacaoEscola`); provisiona no Cloudflare e **dispara o Action** | **Sim** — é onde a autorização entra (E6) |
  | 3 | **O Action** — `.github/workflows/criar-escola.yml` | `workflow_dispatch`; 9 inputs, **8 obrigatórios**; monta professor + ciclo + pacote-zero + `wrangler.<escola>.jsonc`, sobe o motor e commita | **Sim** — é a consequência pesada (6.5 do rascunho) |
  | 4 | **O Cron** — `wrangler.danca.jsonc` → `triggers.crons: ["*/5 * * * *"]` → `scheduled()` (`raiz.js:176`) | A cada 5 min chama `expurgar(env)`: lê o andaime e apaga a escola **desabilitada** cujo prazo venceu | **Sim, como precedente** — é o único relógio que existe, e é o que pode retomar provisionamento (E7) |
  | 5 | **O andaime** — `raiz/escolas-habilitadas.json` | Fixture **editada à mão e reimplantada**; hoje lista só `maria` (escola já expurgada). Declara a própria morte: «este arquivo SAI e a flag passa a viver no `ESCOLA.conf`» | **Não** — e é a **evidência** de C11-3 |
  | 6 | **A flag** — `ESCOLA_HABILITADA` (`wrangler.fita.jsonc`) | Var do Worker da escola (`"sim"`); mudá-la é **deploy**. Lida pelo motor da escola, **não** pelo expurgo | **Não**, por agora — mas é onde a habilitação **deveria** viver (§8, declarado) |
  | 7 | **O commit do expurgo** — `motor/servidor/repo-escola.js:226-398` | Git Data API: lê `refs` → `commits` → `trees`, `POST /git/trees` com `base_tree`, `POST /git/commits` com `parents:[commitSha]`, `PATCH /git/refs/heads/main` | **Como precedente** — é o **único** mecanismo do repositório que escreve estado sem interação humana, e é **versionado** |

  **O que não existe, medido:** nenhum plano, preço, período, cobrança, gateway, assinatura, cota
  ou limite por plano (§2.9); **nenhum namespace KV na raiz** — o `wrangler.danca.jsonc` não tem
  `kv_namespaces` (só ASSETS e o Cron), logo a rota de pagamento **não tem onde gravar** hoje;
  nenhum webhook; nenhuma autorização de uso único; nenhum campo de dinheiro.

- **O provedor em avaliação — o que está documentado, o que não está, o que falta confirmar.**
  Provedor: **InfinitePay** (a brasileira — domínio `infinitepay.io`; API em
  `api.checkout.infinitepay.io`; a conta é identificada pela **InfiniteTag**, o `handle`, sem o
  `$`). **Confirmar que o domínio e o produto correspondem à conta efetivamente contratada** — a
  documentação conferida é esta e nenhuma outra, e nome parecido não é o mesmo serviço.

  | Capacidade | O que diz a documentação oficial | Estado |
  |:--|:--|:--|
  | Criar link de checkout | `POST https://api.checkout.infinitepay.io/links` | **documentado** |
  | Consultar pagamento | `POST https://api.checkout.infinitepay.io/payment_check` — corpo `{handle, order_nsu, transaction_nsu, slug}`; resposta `{success, paid, amount, paid_amount, installments, capture_method}` | **documentado** |
  | `order_nsu` (pedido no *seu* sistema) | opcional; se ausente, a InfinitePay gera | **documentado** |
  | `redirect_url` (volta ao site) | devolve `receipt_url`, `order_nsu`, `slug`, `capture_method`, `transaction_nsu` | **documentado** |
  | `webhook_url` (notificação) | responder **200 em menos de 1 s**; responder **400 faz a InfinitePay retentar** | **documentado** |
  | `capture_method` | `"credit_card"` ou `"pix"` | **documentado** |
  | **Verificação de autenticidade do webhook** (assinatura/segredo) | — | **NÃO documentado** |
  | **Autenticação da API de cobrança** (chave, token, segredo, cabeçalho) | varredura da página inteira de Checkout por `authorization`, `bearer`, `api key`, `token`, `secret`, `hmac`, `credencial`, `autentica`: **zero** ocorrências | **NÃO documentado** — e **medido**: `POST /links` **sem** credencial nenhuma responde **400** de validação, **não** 401/403 (§«A credencial») |
  | **Como se obtém a credencial** | o cadastro público (`buy.infinitepay.io/cadastro/onboarding/checkout-integrado`) pede CPF ou CNPJ/MEI, representante legal, celular e código no WhatsApp — e **não** emite chave, token nem segredo | **documentado** (é a **conta**, não uma credencial de API) |
  | **`handle` (InfiniteTag)** | é como a API identifica a conta — e é o **nome público** dela no App, usado sem o `$` | **documentado** |
  | **Sandbox / ambiente de teste** | varredura na página de Checkout: **zero** ocorrências de «sandbox», «homologação» ou «ambiente de teste» | **NÃO documentado** |
  | **API de planos e assinaturas** | a documentação de API cobre **links de Checkout**; a página de recorrência descreve a gestão **pelo App** | **NÃO documentado** |
  | **Recorrência por Pix** | a página de recorrência diz «Pix taxa zero **ou** cartão em até 12x», e que «**se o cliente usar cartão**, a cobrança acontece **automaticamente** todo mês» — para Pix, o que se promete é **enviar a cobrança** e **lembrar por WhatsApp** | **parcial** — cobrança repetida, sim; **débito automático por Pix, não** |
  | **Pix automático / recorrente por autorização** | nada | **NÃO confirmado** |
  | **Taxa zero no produto de API** | «Pix com taxa zero» aparece como **argumento de venda**; as condições do produto de API não estão na página | **NÃO confirmado** |
  | **Unidade de `amount`** | «O valor do produto deve ser colocado em centavos, então R$ 10,00 = 1000 centavos» | **documentado** — fecha o item que antes era «aparente — confirmar» |

  **A leitura honesta desta matriz:** o que a InfinitePay documenta cobre **cobrança avulsa com
  confirmação** — que é exactamente o que L11 precisa para **cada período** — e **não** documenta
  **gestão de assinatura por API**. Isto não invalida o provedor: sustenta a decisão de modelar a
  assinatura como **uma cobrança por período** (o que o rascunho já pede) em vez de confiar numa
  assinatura administrada pelo provedor. **O que a matriz NÃO autoriza** é presumir sandbox,
  assinatura por API ou débito automático por Pix — nenhum dos três está documentado.

- **A credencial — as três medições de 15/10/2026.** Três leituras independentes apontam para o
  mesmo lugar, e é por isso que ficam escritas juntas:

  1. **A documentação não descreve autenticação nenhuma.** Varredura da página inteira de Checkout
     por `authorization`, `bearer`, `api key`, `token`, `secret`, `hmac`, `credencial` e
     `autentica`: **zero** ocorrências. O **único** dado que identifica a conta é o `handle`.
  2. **A API responde a quem não se identifica.** `POST https://api.checkout.infinitepay.io/links`
     com corpo `{}` e **sem** credencial nenhuma devolveu **400** —
     `{"success":false,"message":"param is missing or the value is empty or invalid: handle"}`.
     Não devolveu **401** nem **403**: havendo camada de autenticação, a requisição morreria
     **antes** da validação; ela atravessou e foi reprovada **por falta do parâmetro**. *(Nada foi
     criado — sem `handle` não há link. O mesmo caminho em `GET` devolve 404: só existe o POST.)*
  3. **O cadastro entrega uma conta, não uma credencial.** O fluxo público de cadastro
     (`buy.infinitepay.io/cadastro/onboarding/checkout-integrado`) pede CPF ou CNPJ/MEI, dados do
     representante legal, celular e um código no WhatsApp: é onde **a conta e o `handle` nascem**.
     Em passo nenhum ele emite chave de API, token ou segredo.

  **O que isto prova — e o que não prova.** Fica **provado** que não há credencial de API
  documentada nem camada de autenticação no transporte. Fica **por confirmar**, e é pergunta para
  a conta, se um `handle` válido basta para criar um link em nome dela: isso não se ensaia sem uma
  conta real, e não se ensaia à custa de dinheiro de ninguém.

  **A consequência, que passa a valer como regra de desenho.** No Lastro quem cobra é **a
  plataforma**, e a escola é o `order_nsu` — logo há **um** `handle`, e ele cobre **toda** a
  superfície de receita, não a de uma escola só. Duas disciplinas saem disto, e são critérios de
  aceite: (a) o `handle` é tratado como **segredo operacional** — não entra em página pública, não
  entra em asset do Worker, não vai ao navegador, e vive em *secret* como qualquer outro; (b) a
  autorização que libera uma escola **não pode** depender do sigilo do `handle` — quem a concede é
  a **verificação activa** e o **token de uso único**. A disciplina que vinha da matriz fica
  reforçada: a notificação é **sinal**, a prova é a consulta — porque não há assinatura que a
  autentique.

- **Sandbox: não confirmado → a simulação local.** Como **não há sandbox documentado**, a primeira
  etapa técnica **não pode** depender do provedor. Entrega-se um **adaptador de pagamento** com
  duas implementações atrás da **mesma interface**: a **simulada** (local, sem rede, sem dinheiro)
  e a **real** (só depois da confirmação). A simulação produz os três desfechos que interessam —
  **aprovado**, **pendente** e **recusado** —, entrega webhook de teste e permite rodar o ciclo
  inteiro do Lastro sem tocar em conta de ninguém. **Duas travas de desenho**, e são critérios de
  aceite, não recomendações: a simulação **não pode** ser confundível com confirmação real (o modo
  é explícito na configuração e no log), e **nenhum pagamento simulado libera escola em
  produção**. Sem sandbox, o que se perde é a confiança nos **detalhes** do provedor (formato de
  erro, latência, repetição de webhook); é isso que a E8 fecha, quando a conta responder.

- **Lacunas.** (1) **Não há lado público** na porta (C11-1) — a frente começa por construí-lo;
  (2) **não há onde gravar** o pedido: a raiz não tem KV (medido) e a decisão de arquitetura está
  aberta (C11); (3) **não há fonte de valor** para o backend calcular (é L8 — §2.9, C8);
  (4) **não há assinatura nem período** modelados, nem regra de renovação, tolerância, suspensão
  ou reativação; (5) **não há webhook nem verificação** — e o provedor **não documenta** como
  autenticar a notificação, o que torna a verificação ativa (`payment_check`) **obrigatória**, não
  opcional; (6) **não há autorização de uso único** ligando o pagamento à criação; (7) **não há
  idempotência** em lugar nenhum do fluxo (a repetição de webhook é documentada como
  comportamento do provedor — «400 faz retentar» —, logo repetição é o caso **normal**);
  (8) **não há política** de inadimplência, cancelamento ou devolução; (9) **não há sandbox** e,
  portanto, **não há como ensaiar** contra o provedor.

- **Dependências técnicas e de domínio.**
  - **L8** (a fonte única dos valores) — o valor **calculado no backend** sai dela; sem ela, o
    preço voltaria a existir em dois lugares, que é o que L8 existe para impedir. Pode-se
    construir tudo o resto com um valor de teste **declarado como teste**.
  - **C11** (onde vive o estado comercial) — **precede** o modelo de estados. É decisão de
    arquitetura, não de implementação.
  - **Dependências externas** (não são minhas de decidir e **não** estão confirmadas): sandbox;
    **se existe alguma credencial de API além do `handle`** (a documentação não descreve nenhuma e
    a medição confirma que o endpoint não a exige — ver «A credencial»); gestão de assinaturas por
    API; recorrência por Pix e o que ela significa (cobrança enviada × débito automático);
    condições de taxa **do produto de API**; verificação de autenticidade do webhook.
  - **Decisões comerciais** que não são minhas: valores (C8), política de tolerância e de
    suspensão, e o que acontece com a escola na inadimplência.
  - **L9** — se L11 criar o estado de plano/período, é ele que L9 vai ler; a ordem entre as duas
    precisa de decisão (ver «Ordem de implementação», E7).

- **Entregas.** (a) O **lado público** da porta, separado do administrativo, sem enfraquecer o
  portão atual; (b) a **interface do adaptador de pagamento** + a **implementação simulada**; (c) a
  **fonte do valor** no backend (de L8) e o **pedido** registrado antes de falar com o provedor;
  (d) o **webhook** que responde rápido e **não confia em si mesmo** + a **verificação ativa**;
  (e) a **autorização de uso única**, ligada ao pedido, validada no servidor e consumida no
  provisionamento; (f) o **modelo de estados** do pedido e do período; (g) a **recuperação** pelo
  Cron dos pagamentos confirmados sem provisionamento; (h) a **matriz do provedor** com o que
  falta confirmar, para ir à conta com perguntas fechadas.

- **Ordem de implementação — por etapas, e por que nesta ordem.**

  | Etapa | O que é | Depende de | Critério de aceite da etapa |
  |:--|:--|:--|:--|
  | **E0** | **Decidir onde vive o estado comercial** (C11). Não é código | — | A decisão está escrita, datada e com o motivo; as três candidatas foram comparadas |
  | **E1** | **O adaptador + a simulação local.** Interface única; três desfechos; webhook de teste | E0 (para saber onde gravar) | O ciclo inteiro corre **sem rede**: aprovado → autoriza; pendente → não autoriza; recusado → não autoriza; **nenhuma** transação real |
  | **E2** | **O lado público da porta.** Separar público × administrativo em `raiz.js` e na página | C11-1 | `/` abre **sem senha**; as cinco rotas administrativas continuam **401** sem credencial; nenhum dado administrativo vaza para o público |
  | **E3** | **O pedido e a fonte do valor.** Cria, registra e calcula no backend | **L8** + E0 | O navegador **não** envia preço; o valor calculado vem da fonte única; o pedido existe **antes** de o provedor ser chamado; alterar a fonte muda o valor cobrado |
  | **E4** | **O checkout.** Criar o link e devolver à página | E3 · (provedor, se confirmado) | O pedido gera um checkout; a página mostra o QR/link; `order_nsu` volta identificável |
  | **E5** | **O webhook + a verificação.** O coração da segurança | E4 | Responde **<1 s**; **não** libera nada por si; verifica no provedor e confere pedido, valor, moeda e método; **notificação repetida não duplica efeito** (provado); notificação inválida **não** libera |
  | **E6** | **A autorização de uso único + o encaixe em `/api/criar-escola`** | E5 | Token aleatório, com validade, **consumido uma vez**, que **não** permite trocar plano nem dados; sem token válido o endpoint recusa; a página **não** emite token |
  | **E7** | **A recuperação (Cron) e a habilitação sem deploy** | E6 | Pagamento confirmado sem provisionamento é **retomado** pelo Cron, **idempotente**, sem duplicar escola; habilitar/desabilitar deixa de exigir `deploy` (desfecho de C11-3); a ordem com **L9** fica decidida |
  | **E8** | **A integração real** — só com o provedor confirmado | as respostas do provedor | Credenciais em **secrets** — **o `handle` entre elas**; o modo real **não** pode ser ativado por engano pelo ambiente de teste; cada item pendente da matriz do provedor tem resposta registada |

  **O que não se deve fazer.** Ligar a **E8** antes da **E1** (não há sandbox: ensaiar em produção
  é a única alternativa, e é a que não existe); e implementar a **E5** antes da **E0** (o webhook
  grava estado — sem saber onde, grava no lugar errado, e é dinheiro).

- **Critérios verificáveis.** Para além dos critérios por etapa acima, a frente só está pronta
  quando se demonstrar: **(i)** o valor vem do backend, e o navegador não o pode alterar;
  **(ii)** pedido não confirmado **não** libera criação; **(iii)** pagamento confirmado é
  **verificado no servidor**, não aceite da notificação; **(iv)** webhooks repetidos **não**
  duplicam escola nem período; **(v)** falha no Action **não** perde o pagamento confirmado;
  **(vi)** a recuperação retoma o provisionamento **sem** escola duplicada; **(vii)** a autorização
  é de **uso único** — o segundo uso é recusado; **(viii)** cada período da assinatura tem
  confirmação **própria** (o primeiro pagamento não autoriza o mês seguinte); **(ix)** o ambiente
  de teste **não** movimenta dinheiro e **não** alcança produção; **(x)** o acesso administrativo e
  o expurgo **continuam** funcionando — teste que os exerce depois da mudança; **(xi)** custos,
  limites e dependências externas estão **documentados**; **(xii)** nenhum segredo do provedor
  chega ao navegador — **incluído o `handle`**, que é a credencial que a API de facto usa.

- **Riscos e decisões por confirmar.**
  - **O risco maior não é técnico:** é o **preço**. Sem a confirmação de C8, o valor cobrado seria
    inventado — e cobrar é irreversível de outra forma. A E3 pode ser construída com valor de
    teste; a **E8 não**.
  - **Verificar sem mecanismo documentado.** Como a autenticidade do webhook **não** está
    documentada, a notificação é tratada como **sinal**, e a **prova** é a consulta ao provedor.
    Se o provedor documentar assinatura mais tarde, ela **soma** — não substitui a consulta.
  - **Uma credencial só, e ela é pública por natureza.** O `handle` é o nome da conta no App e é
    também o único dado que autoriza criar cobranças (§«A credencial»). Guardá-lo como segredo
    operacional **não** o torna secreto contra quem já o conheça — por isso o desenho **não pode**
    depender do sigilo do `handle` para coisa nenhuma: quem libera a escola é a **verificação
    activa** e o **token de uso único**.
  - **Estado de dinheiro em armazenamento sem transação.** Se a decisão de C11 cair no **KV**, a
    consequência tem de estar declarada: sem transação nem unicidade, a **idempotência passa a ser
    responsabilidade do código** (chave derivada do `order_nsu`/`transaction_nsu`, leitura antes de
    escrever, e a verificação ativa como árbitro). É aceitável para o volume previsto e **não** é
    aceitável se o volume crescer.
  - **Assinatura sem API de assinatura.** Modelar cada período como **uma cobrança** é o que a
    documentação sustenta. O que fica por decidir é **quem** dispara a cobrança do mês seguinte —
    o Cron do Lastro (o que exige gerar um link novo por período) ou a recorrência do App (o que
    devolve a gestão para a mão de alguém, exactamente o que a frente quer evitar). **Decisão de
    arquitetura e de operação**, e por isso registada, não escolhida.
  - **Política de inadimplência** — quanto tempo, o que suspende, o que acontece aos dados. **Não
    a invento:** decisão comercial (o rascunho também a pede e não a fixa).
  - **Exposição de dado pessoal.** A página pública passa a colectar dados de comprador
    (`customer`: nome, e-mail, telefone, opcionalmente). É o primeiro ponto do sistema que recebe
    dado de pessoa **de fora** do ciclo pedagógico: a regra 7 do §6 continua a valer, e a
    separação entre dado de pagamento e dado de aluna é critério de aceite, não estilo.
  - **Custo.** «Pix taxa zero» é **publicidade**, e as condições do produto de API não estão na
    página. Não presumir que a integração inteira seja gratuita; registar as taxas **da conta**,
    quando houver conta.
  - **Parcelamento ≠ assinatura.** Preservado do rascunho e sublinhado: `installments` aparece nas
    respostas do provedor e é **parcelamento de compra**. Se o cartão entrar algum dia, entra como
    **assinatura recorrente**, nunca como compra parcelada apresentada ao cliente como mensalidade.

- **Prioridade.** **P2** — **independente das frentes de dado** (L1–L7) e por isso pode começar
  desde já **em simulação**: E1 e E2 não dependem de nada externo nem do provedor. O que a segura
  é **E3** (o valor, que é L8/C8) e **E0** (a decisão de arquitetura). A **E8** espera o provedor —
  e é a única parte que espera.

#### A cobrança Pix por arquivo — proposta operacional *(16/10/2026, sem implementação)*

> **O que esta subsecção é.** Uma **proposta do dono do produto** para a **primeira versão** da
> cobrança, **alternativa** à integração com provedor: ele gera a cobrança na área Pix do **banco**
> da conta de pessoa jurídica, e o material resultante é organizado por arquivo e conciliado à mão.
> Ela **não substitui** a conciliação manual que a «Mudança de modelo» acima já declarava —
> **complementa-a**, dizendo **como** o material chega, **onde** é guardado e **o que** a
> confirmação humana precisa garantir. **Nada disto está implementado**, e o formato do material do
> banco **não foi inventado**: está declarado como **a verificar** (abaixo).

- **O fluxo, como proposto.** O proprietário da conta: (1) gera a cobrança na área Pix do banco,
  preenchendo a **descrição** com um identificador inequívoco do destinatário — preferencialmente o
  **slug** da escola ou do professor, combinado com o que for necessário; (2) copia as informações
  ou o arquivo que o banco disponibiliza (QR Code, Pix copia e cola, chave, link de
  compartilhamento — o que o banco oferecer); (3) entrega o conteúdo a uma **ferramenta local**
  futura, ou o deposita num arquivo **no formato a definir**; (4) a ferramenta identifica o
  destinatário, organiza o material e o associa ao **registro comercial** correspondente; (5) o
  material é publicado ou disponibilizado no ambiente apropriado, conforme a arquitetura vigente;
  (6) quando o crédito aparece no **extrato**, o proprietário **confirma o pagamento à mão**; (7) a
  ferramenta registra a confirmação e atualiza o **estado comercial**, executando o que for
  necessário para manter o acesso contratado habilitado.

- **O que o material do banco é — e o que ele não é.** O formato **não é conhecido**: o banco pode
  devolver HTML, PDF, imagem, o texto do Pix copia e cola, um arquivo estruturado, ou uma
  combinação. **Antes de definir o formato de entrada é preciso inspecionar um exemplo real** — sem
  dados bancários sensíveis — e só então decidir. **Não presumir que o QR Code isolado carregue os
  dados comerciais necessários** para identificar o destinatário: a identidade do destinatário vem
  da **descrição** e do **registro**, não do desenho do QR Code.

- **A organização dos arquivos — conceitual, não fixada.** A proposta é organizá-los por
  **identificador de domínio e subdomínio** e por **data**, para que cada cobrança seja localizável.
  A estrutura conceitual pensada é: **destinatário** (escola ou professor) · **identificador** (o
  slug) · **data de emissão** · **plano ou finalidade** · **material Pix recebido do banco** ·
  **estado de pagamento** · **data de confirmação**, quando houver. Isto é **proposta**, e **não**
  fixa caminho, extensão nem formato: os padrões do repositório (sufixo da escola, um arquivo por
  artefato, saídas geradas fora do Git) têm de ser **verificados** antes, e é o que a **C16** deixa
  em aberto.

- **GitHub × Cloudflare × Worker × KV — o que a solução futura tem de respeitar.** A arquitetura
  vigente: o **GitHub** guarda os arquivos versionados que são **fontes de verdade**; o
  **Cloudflare** serve os estáticos implantados; o **Worker** executa as operações dinâmicas já
  previstas; o **KV**, onde couber, guarda o dado operacional para o qual foi previsto. Duas
  possibilidades de operação ficam **registadas como alternativas**, não escolhidas: **(A) pelo
  GitHub** — preparar ou atualizar os arquivos localmente, revisar, versionar e implantar pelo
  processo existente; **(B) pelo Worker/Cloudflare** — publicar ou atualizar **apenas** o dado
  operacional apropriado, sem um *deploy* completo quando ele não for necessário. **Não decidir
  antecipadamente que toda cobrança vira arquivo estático**: QR Code, instruções de pagamento,
  estado comercial e informação privada têm requisitos de exposição e de atualização
  **diferentes**. Fica registada, para decisão, a necessidade de saber **o que pode ser público, o
  que é privado, e qual mecanismo é a fonte de verdade do estado de pagamento** — a última parte é a
  **C11**, e **não** se duplica aqui.

- **A confirmação manual — o que ela tem de garantir.** Quem confirma é o proprietário ou um
  administrador autorizado, **depois** de ver o crédito no extrato — e as regras abaixo **reafirmam
  e estendem** a «Mudança de modelo» desta frente, sem a contradizer: **(i)** o QR Code gerado
  **não** comprova pagamento; **(ii)** o comprovante enviado pelo cliente **não** é confirmação
  definitiva; **(iii)** a **descrição** Pix ajuda a conciliação, mas **não** serve, isolada, como
  prova suficiente de identidade; **(iv)** a confirmação manual tem de deixar **registro
  rastreável**; **(v)** o estado comercial atualizado tem de ficar associado ao **destinatário
  correto**; **(vi)** a operação tem de ser **idempotente** — confirmar duas vezes a mesma cobrança
  **não** pode duplicar pagamento, crédito nem mudar estado indevidamente; **(vii)** uma cobrança
  **não** pode ser ligada a uma escola ou professor **só porque o nome coincide** com outro
  registro; **(viii)** falha na publicação ou na atualização tem de ser **detectável e
  recuperável**. Os campos e estados exactos têm de ser **compatibilizados com o modelo comercial
  que a L11 já define** — e **não** pode nascer um **segundo controle de pagamentos**.

- **A ferramenta local futura — possibilidade, não entrega.** Fica registada como possibilidade
  futura uma ferramenta local que receba o conteúdo copiado do banco e automatize o repetitivo.
  Depois de **especificação e implementação próprias**, ela poderá: (1) receber o material Pix;
  (2) validar o formato; (3) pedir ou identificar o destinatário; (4) organizar os arquivos por
  identificador e data; (5) preparar os arquivos para publicação; (6) permitir revisão antes de
  publicar; (7) registrar a confirmação manual de pagamento; (8) atualizar o estado comercial pelo
  mecanismo apropriado; (9) executar ou orientar o *deploy* necessário; (10) mostrar o resultado da
  operação e permitir recuperação em caso de falha. **A ferramenta não pode marcar pagamento
  sozinha** só porque um arquivo foi inserido ou publicado. A estimativa do proprietário de
  «≈ **2 minutos por cliente**» na operação manual fica registada como **hipótese dele** —
  **não** como desempenho medido; nada foi cronometrado.

- **Segurança e privacidade — o que não pode ser publicado.** Antes de implementar, é preciso
  definir **o que do banco se preserva e o que se descarta**. **Não** vão para o GitHub, para
  estáticos nem para páginas públicas: **extratos** bancários; **dados pessoais** desnecessários;
  informação privada da **conta** bancária; **credenciais, tokens ou segredos**; e informação
  administrativa que permita **mudar o estado comercial sem autorização**. O material Pix é tratado
  conforme a sua natureza e a finalidade de **disponibilizar a cobrança**; o **estado de pagamento**
  tem **controle de acesso próprio** — é a regra 7 do §6 aplicada ao dinheiro.

- **O que esta subsecção NÃO é.** Não é implementação: não há código, não há arquivo de cobrança
  criado, não há cobrança real publicada, e **nada** do Worker, do KV ou do *deploy* foi tocado.
  Não é integração bancária: **não** há webhook, gateway, API de banco nem automação. E **não**
  substitui a conciliação manual por confirmação automática — a confirmação continua **humana**.

---

### L12 — A jornada comercial: a oferta, o período gratuito e a comunicação

- **Objetivo e justificativa.** Fazer a escola **conhecer e contratar** o plano sem que ninguém
  empurre: a oferta declarada num lugar só (o plano Básico com **três meses gratuitos**, sem
  cartão, sem cadastro de meio de pagamento e **sem cobrança automática** no fim), uma secção
  **permanente** onde os três planos são visíveis com preços, recursos e limites, e uma
  **comunicação não intrusiva** que avisa o fim do período gratuito **antes** de ele chegar. A
  justificativa é comercial e é do dono do produto: o período gratuito é a porta, e a contratação
  tem de ser um ato **consciente** — não um susto na fatura nem um pop-up a cada acesso.

- **Situação atual — medida.** **Nada existe** (§2.9): não há plano, preço, período, oferta,
  aviso ou mensagem. Não há **e-mail** em lugar nenhum do motor (`motor/`, `tools/` — varredura:
  zero ocorrências de envio, SMTP ou serviço de terceiros). Não há **menu** de planos: o menu do
  topo tem `Sistema Lastro` e o grupo `Bastidores` (`criar-escola.sh`, `gerar_nav_zero`), e mais
  nada. E não há **papel de administrador**: existe a senha da direção (a da escola) e a senha da
  raiz (a do dono do produto) — nenhuma das duas é «o administrador do Sistema Lastro» que a
  estratégia nomeia.

- **Lacunas.** (1) **Não há onde declarar a oferta** — nem o período gratuito, nem o que ele
  inclui; (2) **não há como contar o tempo** de uma escola desde a criação: a data de criação
  existe no índice da escola (`escola/<slug>/indice.json`, medido: `criado_em`), mas **nada a
  lê**; (3) **não há secção de planos** no menu, e criá-la é alterar a **navegação** (o que
  `CONGELAMENTO.md` exige motivo declarado + commit próprio — para quando se implementar, não
  agora); (4) **não há canal de mensagem** — sem e-mail, «avisar os últimos 15 dias» não tem por
  onde sair; (5) **não há sinal de bloqueio suave**: o único interruptor é `ESCOLA_HABILITADA`, que
  devolve **503 em tudo**; (6) **não há distinção entre «não pagou» e «não contratou»** — e no fim
  do período gratuito a escola está na segunda situação, não na primeira.

- **Dependências técnicas e de domínio.**
  - **L8** (os valores) — os preços dos três planos **não estão no repositório** (§2.9, C8). A
    secção de planos pode ser construída com valor declarado como **rascunho**, mas não **entra no
    ar** sem C8.
  - **L9** (cotas e limites por plano) — a estratégia §9 é explícita: «o motor deverá validar o
    plano e suas permissões. A interface **não** será considerada mecanismo suficiente de controle
    de acesso». Isso é **exactamente** o que L9 entrega, e **já está lá** (critérios (i)–(v)). L12
    não o duplica: aponta.
  - **C13** (onde vive a página de pagamentos) e **C14** (quando começam as 48 h) — decidem o que a
    jornada faz no fim.
  - **C12** (as quatro durações) — o fim do período gratuito **não** é dívida: é o **começo** da
    possibilidade de contratar. Tratá-lo pela regra de inadimplência seria bloquear quem nunca
    deveu nada.
  - **Canal de mensagem** — o e-mail administrativo de L11 §4 e os avisos desta frente dependem de
    um serviço que **não existe** no projeto. É **dependência externa** nova, e não está escolhida.

- **Entregas.** (a) A **oferta declarada** — o que o período gratuito inclui, por quanto tempo, e
  o que **não** acontece quando ele acaba (não há cobrança automática); (b) a **secção permanente
  «Planos, Pagamentos e Condições»** no menu, com os três planos e os recursos por plano — os
  superiores **visíveis e explicados**, e **bloqueados** quando não autorizados (a trava é de L9,
  não da interface); (c) a **contagem do período gratuito** por escola, a partir do `criado_em`
  que já existe, com a data de fim **visível** para a escola (não escondida); (d) a **comunicação
  não intrusiva** — a programação de mensagens declarada como *proposta inicial ajustável*; (e) o
  **aviso antecipado** do fim do período gratuito, com a antecedência que a decisão fixar;
  (f) o **estado comercial explícito** de cada escola, com os quatro que hoje **não** se
  distinguem: `gratuito` · `solicitou` · `pagante` · `expirado-sem-contratar`.

- **A comunicação, como proposta e não como regra.** A estratégia sugere cinco marcos —
  **boas-vindas no 1.º dia**, **avaliação por volta do 7.º**, **apresentação dos planos por volta
  do 14.º** e **avisos nos últimos 15 dias** (dois, portanto: o primeiro a 15 dias do fim e outro
  mais perto). Ela própria os marca como «proposta inicial ajustável». Registo-os aqui como o que
  são — **cadência sugerida**, a confirmar — e não como desenho fechado, porque a cadência depende
  de o canal existir, e o canal não existe. **Duas regras da estratégia que valem desde já**, e
  são critérios de aceite: **não** apresentar janelas comerciais a cada acesso, e **separar** o
  pedido de avaliação da oferta de contratação (a mesma caixa de diálogo não faz as duas coisas).

- **Ordem de implementação.**

  | Etapa | O que é | Depende de | Critério de aceite da etapa |
  |:--|:--|:--|:--|
  | **J0** | **Decidir as quatro durações** (C12) e o **marco das 48 h** (C14) | — | As quatro durações estão escritas, datadas e com o motivo; suspensão e expurgo estão **separados** por definição |
  | **J1** | **O estado comercial da escola** — os quatro estados, e onde vivem | J0 · **C11** (o mesmo lugar do estado de L11) | Os quatro estados existem e são distinguíveis; uma escola **gratuita** nunca é lida como inadimplente |
  | **J2** | **A oferta e a secção de planos** (sem preço no ar) | J1 · **C13** (onde a página vive) | A secção existe e explica os três planos; os recursos não autorizados aparecem **bloqueados**; o preço exibido vem da **fonte única** de L8 — e enquanto C8 não fechar, **não vai ao ar** |
  | **J3** | **A contagem do período gratuito** | J1 | A data de fim é calculada e **visível** para a escola; uma escola de teste criada hoje mostra o fim a três meses |
  | **J4** | **A comunicação** | J3 · **o canal** (escolha externa) | O aviso do fim sai **antes** do fim; nenhuma janela comercial aparece por acesso; avaliação e oferta são mensagens **separadas** |
  | **J5** | **O bloqueio suave** | J1 · **C12** (pergunta 3) | Suspender bloqueia as operações não autorizadas **sem** apagar dado **e sem** impedir a página de pagamento; medido com contagens antes e depois |

  **O que não se deve fazer.** Ligar o **J2** antes do **J1** (uma secção de planos sem estado
  comercial não sabe a quem está a mostrar o quê), e tratar o **fim do período gratuito** com a
  régua da **inadimplência** (C12, pergunta 1) — é a confusão que bloqueia quem nunca deveu.

- **Critérios verificáveis.** **(i)** Uma escola recém-criada é `gratuito` e tem os recursos do
  Básico; **(ii)** ao fim dos três meses **sem** contratação, `ESCOLA_HABILITADA` **não** é
  desligada automaticamente e **nenhum** dado é apagado; **(iii)** o preço exibido, o calculado e o
  cobrado são o **mesmo número** (L8, critério (ii)); **(iv)** um recurso de plano superior aparece
  **explicado e bloqueado**, e a tentativa de o usar é recusada **pelo motor**, não pela tela;
  **(v)** nenhuma mensagem comercial aparece no 2.º acesso do mesmo dia; **(vi)** a avaliação do
  7.º dia e a oferta do 14.º são mensagens **distintas**; **(vii)** o aviso do fim do período
  gratuito chega **antes** do fim, e o evento fica registado; **(viii)** descer de plano **não
  apaga** dado (o critério (iv) de L9, exercido); **(ix)** a suspensão **não** impede a escola de
  pagar e se reativar; **(x)** o e-mail administrativo **não** altera estado comercial por si só
  (a mesma regra dura que L11 §4 declara).

- **Riscos e decisões por confirmar.**
  - **O risco maior é de produto, e não de código:** o período gratuito é uma **promessa**. Se ao
    fim dos três meses o sistema bloquear de repente, a promessa vira armadilha — e o dano é de
    reputação, não de dado. É o que a pergunta 1 de C12 protege.
  - **Bloqueio suave sem canal.** «Avisar antes» pressupõe um canal confiável (e-mail de
    alguém). Sem ele, o aviso mais honesto é **dentro do sistema** — e isso só alcança quem entra.
    Não escolho o canal: é dependência externa, com custo.
  - **Preço em página pública.** A secção de planos é pública (C13) e os preços são C8. Publicar
    antes de C8 fechar é o modo mais rápido de o preço errado circular.
  - **Três planos, um só disponível.** A estratégia quer os superiores **visíveis e bloqueados**.
    Feito sem cuidado, isso é publicidade a portas fechadas — e o critério é que cada recurso
    diga **o que é**, não que fique cinzento.

- **Prioridade.** **P3** — depois de L8 (o valor) e L9 (a trava), e **depois de J0**, que é
  decisão e não código. **J1 e J3 não dependem de nada externo** e podem começar desde já; o que
  espera é a **J2** (C8) e a **J4** (o canal).

---

### L13 — A identidade visual como escolha: o catálogo das doze combinações

- **Objetivo e justificativa.** Deixar a **aparência** do sistema ser escolha de quem o usa, dentro
  de um catálogo **fechado e medido** — seis famílias de paleta, cada uma com variante **clara** e
  **noturna** —, em vez de uma identidade única imposta a todas as escolas. A justificativa é de
  produto e de uso real: as escolas do universo da dança **não têm a mesma cara**, e uma paleta de
  teatro clássico não é o que uma escola de bairro quer na tela às 21h. A frente existe para que a
  escolha seja **uma decisão com contrato** — e não uma preferência que cada página resolve por si,
  que é como a identidade divergiu em quatro arquivos na primeira vez (é a origem de
  `IDENTIDADE-VISUAL.md`).

- **Documentação concluída, funcionalidade NÃO implementada — dito uma vez, e sem rodeio.**

  | | Estado |
  |:--|:--|
  | O **contrato** da identidade (tokens, papéis, piso de contraste, validador) | **documentado e em vigor** desde 25/09/2026 |
  | O **catálogo** das seis famílias × duas variantes | **documentado** em 16/10/2026 — nomes provisórios, **sem hex** |
  | A **funcionalidade** (menu «Identidade visual», campo «Paleta de cores», aplicação global, persistência) | **não implementada** — nem uma linha |
  | Os **hex** de cada família | **não existem** — a especificar e medir antes de implementar |

- **Situação atual — medida.** A identidade **existe e está em vigor**; o catálogo **não**. O que a
  medição de 16/10/2026 estabeleceu, e que decide o esforço da frente:

  - **O caminho está aberto.** `tools/templates/ciclo.css` é a fonte única, e o **corpo** dela
    **não escreve um único hex**: usa `var(--…)` **66 vezes** (medido). Trocar os valores do
    `:root` re-veste **todos** os componentes sem reescrever uma regra — é o que torna o escopo
    global viável sem tocar em componente nenhum.
  - **Uma folha só para a interface inteira.** Os Bastidores carregam **a mesma** folha do pacote
    (`motor/servidor/bastidores.js:550`), e o pacote recebe `assets/style.css` como **cópia
    gerada** da fonte.
  - **Mas a paleta é resolvida na geração, não no uso.** A cópia do pacote é **gerada** e o
    validador exige que ela seja **idêntica** à fonte (`check-identidade.js`, a checagem
    «circuito»). Um estático não muda de cor porque alguém escolheu uma opção — e a escolha é de
    **pessoa**, não de pacote.
  - **Há uma chave de escola confiável.** `ESCOLA_SLUG` (var do Worker de cada escola) — o mesmo
    mecanismo que a **C13** mediu. Não há lista pública, e o parâmetro `?escola=` é recurso de
    desenvolvimento (`escolaDe`, `bastidores.js:97`).

- **Lacunas.** (1) **Não há catálogo** — as doze combinações não existem em lugar nenhum do
  código, e nenhum dos seus hex está especificado; (2) **não há item de menu** «Identidade visual»
  no painel administrativo — e acrescentá-lo é alterar **navegação** (`CONGELAMENTO.md`, «exige
  motivo declarado»); (3) **os leitores da fonte assumem um só `:root`** — `tools/lib-tokens.js`
  corta o bloco no **primeiro** `}` depois do primeiro `:root`, e `check-identidade.js` faz o mesmo
  (`lerTokens`): doze paletas num arquivo exigem que os dois saibam **qual** ler; (4) **não há
  mecanismo de aplicação** escolhido — navegador ou servidor, e cada um arrasta consequências
  distintas — **decidido em 18/10/2026: servidor**, porque a preferência é da escola (C15); (5)
  **não há onde guardar a preferência** — o *de quem* está respondido (**C15: da escola**), o
  *onde no dado* não; (6) **o validador mede uma paleta** — com o catálogo, tem de medir **cada
  combinação contra os fundos reais**, e os semânticos (`--ok`, `--alerta`, `--falha`) não podem
  perder o significado em nenhuma delas; (7) **não há noturna nenhuma** — a vigente não tem par
  noturno, e a variante noturna da Bordô de Cena também é estudo.

- **Dependências técnicas e de domínio.**
  - **O contrato de forma** — `IDENTIDADE-VISUAL.md` (livre). É onde o catálogo, os requisitos e o
    critério de acessibilidade estão declarados. **A frente implementa o que ele descreve**; se o
    desenho precisar de outra coisa, muda-se o **contrato**, com data.
  - **A decisão do mecanismo** — aplicar **no navegador** (um script reescreve os tokens no `:root`
    a partir da preferência guardada; funciona em página estática e não exige regerar nada) ou
    **no servidor** (o Worker injeta a paleta; o caminho existe — `"run_worker_first": true` nos
    `wrangler.<escola>.jsonc` — hoje uma lista de regras, e não `true`, pela cota do dia: ver a
    entrada de 13/11/2026 no `REGISTRO.md` —, e `env.ASSETS` em `motor/servidor/cloudflare.js:188`). **Escolhido
    em 18/10/2026: o servidor** — consequência directa de a preferência ser **da escola**: uma
    escolha que vale para todos não pode viver no navegador de cada um. O que se implementa hoje
    (o tema no navegador) é o caminho **provisório**, e está declarado como tal.
  - **C15** — a preferência é **por escola**, **por usuário** ou **por navegador**. **Precede** o
    desenho: é ela que decide se há um campo novo no dado da escola, e é ela que trava a
    persistência. **DECIDIDA em 18/10/2026: por escola** — e a razão de a pergunta existir
    continua medida em §3 C15. O que a decisão arrasta: o mecanismo passa a ser o **servidor**, e
    o valor mora no **dado da escola** (onde, ainda não: ver o *A × B*, abaixo).
  - **Infraestrutura congelada** — `tools/templates/ciclo.css`, `tools/lib-tokens.js`,
    `tools/check-identidade.js`, e `tools/templates/*.html` se o mecanismo exigir um script.
    Alterá-los exige **motivo declarado + `REGISTRO.md` + commit próprio** — **na implementação**,
    não agora.
  - **C13** (onde a página de planos vive) — **não** é dependência: as duas são de instalação, e a
    identidade visual pertence ao **painel administrativo**, que já existe.

- **Entregas.** (a) Os **tokens das doze combinações** na fonte única — cada família com clara e
  noturna, **medidos** antes de escritos; (b) a **entrada de menu «Identidade visual»** na área de
  configuração do painel (alteração de navegação: motivo declarado); (c) o campo **«Paleta de
  cores»** com as doze opções, na ordem do catálogo, cada família com as duas variantes juntas;
  (d) o **mecanismo de aplicação global** — a escolha feita uma vez e valendo em cabeçalho,
  navegação, formulários, tabelas, cartões, modais e mensagens; (e) a **persistência** da
  preferência entre sessões, **no dado da escola** (C15 decidida: a preferência é da escola), e
  aplicada pelo servidor; (f) o **validador
  estendido** — `PARES` contra as doze combinações e contra os fundos reais, com a **cópia única**
  continuando a valer (as doze paletas são **acréscimo à fonte**, não cópias espalhadas); (g) a
  **noturna concebida para cada família**, nunca uma inversão automática; (h) os **leitores da
  fonte** capazes de dizer **qual** paleta ler — `lib-tokens.js` (o PDF) e `check-identidade.js`.

- **Ordem de implementação.**

  | Etapa | O que é | Depende de | Critério de aceite da etapa |
  |:--|:--|:--|:--|
  | **V0** ✅ **18/10/2026** | **Decidir de quem é a preferência** (C15) | — | **Feito:** a decisão está escrita, datada e com o motivo (§3 C15) — **a preferência é da escola**. Os três caminhos foram comparados contra o modelo de acesso **medido**, e é a medição que sustenta a escolha: por usuário não há onde pendurar |
  | **V1** | **Especificar e medir** os hex das doze combinações, na fonte única | V0 não; o **critério** sim (WCAG 2.1 AA) | Cada par de `PARES` passa, em cada combinação, **contra os fundos reais**; nenhum hex entra sem a medição publicada; a identidade vigente **não** muda de valor |
  | **V2** | **O validador estendido** — mede as doze, e a cópia única continua a valer | V1 | `check-identidade.js` mede a **matriz** completa e reprova a combinação que falhar; o deck e o PDF continuam conferidos contra a paleta vigente |
  | **V3** | **O mecanismo de aplicação global** | V0 · a decisão navegador × servidor | A escolha re-veste **todas** as telas sem regerar pacote (navegador) **ou** com o servidor injectando; nenhum componente passa a conhecer o nome de uma paleta |
  | **V4** | **O item de menu e o campo** | V3 · **motivo declarado** (navegação + `tools/`) | O menu abre a configuração; o campo oferece as **doze**, na ordem do catálogo; o rótulo é «Paleta de cores» |
  | **V5** | **A persistência** | V0 · V3 | A preferência sobrevive ao fechar e reabrir; a troca **não** toca em dado pedagógico, registro, versão de plano, permissão nem regra de negócio — verificado por contagem antes e depois |

- **Critérios verificáveis.** **(i)** A identidade vigente **não** muda ao introduzir o catálogo —
  os tokens de hoje mantêm os valores de hoje; **(ii)** as **doze** combinações são oferecidas, na
  ordem do catálogo, com as duas variantes de cada família juntas; **(iii)** cada combinação passa
  no piso medido — **4,5:1** texto, **3,0:1** traço com função — **contra os fundos reais** dos
  componentes; **(iv)** os semânticos continuam a comunicar resultado em **toda** combinação (não
  viram ornamento); **(v)** a escolha vale em **todas** as telas — cabeçalho, navegação,
  formulários, tabelas, cartões, modais e mensagens —, e não por página; **(vi)** a preferência
  **persiste** entre sessões; **(vii)** a escolha **não** depende de `prefers-color-scheme` (o
  sistema operativo pode, no máximo, sugerir o valor inicial); **(viii)** a troca **não** altera
  dado pedagógico, registro, versão de plano, permissão nem regra de negócio — provado por
  contagem; **(ix)** o `.fipp` **não** é reancorado pela troca de paleta (é forma, não fonte de
  ciclo); **(x)** zero dependência nova — o catálogo é CSS nativo.

- **Riscos e decisões por confirmar.**
  - **O risco maior é de arquitetura, e não de cor:** aplicar no **navegador** não cria campo no
    dado e não exige regerar pacote, mas a preferência **não viaja** entre dispositivos; aplicar no
    **servidor** viaja, e cria um campo **de alguém** — que é exatamente o que C15 não respondeu.
    **Resolvido em 18/10/2026:** C15 respondeu (**da escola**), e por isso o caminho é o
    **servidor**. O risco que fica é outro, e é menor: o campo é um, e é da instalação.
  - **A noturna é trabalho, não inversão.** Doze combinações são doze desenhos: inverter a clara
    produz contraste que reprova e uma cor que não é a da família. O critério (iii) é o que impede
    a pressa.
  - **Os leitores da fonte quebram se o arquivo passar a ter doze `:root`.** O `lib-tokens.js`
    alimenta o **PDF** (`--latex`), e ele lê o **primeiro** bloco. Um `:root` a mais antes dele
    muda a cor do PDF **em silêncio** — é a mesma classe de defeito que originou o validador.
  - **O deck e o PDF seguem a vigente.** O deck **declara** os tokens e o validador confere se
    batem com a fonte; o PDF recebe `\definecolor` **injetado**. Com doze paletas, **qual** delas o
    deck e o PDF usam é pergunta a responder em V2 — e a resposta provável é «a vigente», mas isso
    é decisão, não consequência.
  - **Verificação de acessibilidade não se faz no olho.** Sem a medição, o catálogo é gosto.
  - **A natureza da frente — *A × B* — é decisão de produto, e precede a V0.** Se a paleta se
    escolhe **na contratação** (*B* — instrumento de aquisição), ela é **parte do provisionamento** e
    a preferência é **da escola**, morando no estado comercial (território de **C11/C16**); se se
    escolhe **dentro do sistema** (*A* — conforto de quem já é usuário, o que está desenhado), a
    pergunta «de quem» continua aberta. **Não decidida** — e é o que **reordena** a V0: primeiro
    *quando*, depois *de quem* (a quarta dimensão da **C15**, §3).
    **Nota de 18/10/2026:** o «de quem» foi decidido (**a escola**), e é o *quando* que fica. Com
    as duas pontas a terminarem na escola, ele deixa de ser uma pergunta sobre a **V0** e passa a
    ser sobre a **V5** (a persistência): *o valor mora no dado da escola desde a contratação, ou
    nasce no primeiro uso?* Continua a ser **decisão de produto**, e não bloqueia mais a V0.

- **Prioridade.** **P3** — e **não reordena nada**: nenhuma frente depende dela, e ela não depende
  de nenhuma frente. É a única frente do documento nessa posição, e o motivo é declarado: ela é de
  **forma**, e a forma não bloqueia conteúdo, cobrança nem porta. **V1 é a parte independente** e
  pode começar assim que houver o critério — o que ela **não** pode é começar sem V0, porque os hex
  de doze combinações são caros de escolher e baratos de escolher duas vezes.

---

### L14 — O catálogo de turmas prontas: a oferta que se vende

- **Objetivo e justificativa.** Transformar o botão «Carregar as turmas iniciais» — hoje um
  andaime de desenvolvimento, que enche o cadastro com as turmas de referência do
  `progressao.json` — na **primeira oferta comercial de conteúdo do produto**: turmas já
  montadas, prontas para o professor usar, que a escola **compra** em vez de construir. A
  pesquisadora, a 01/11/2026: «quando esse botão carregar turma for acionado, eu penso em
  carregar já turmas prontas, tudo pronto, montado já para o professor. E eu quero poder vender
  isso no futuro […] então no futuro eu quero usar isso, mas eu acho que isso tem que entrar com
  um plano». É a diferença entre **um serviço** (a escola contrata o sistema e o alimenta) e
  **um produto** (a escola compra conteúdo e o usa) — e o sistema já tem o conteúdo: 94 termos,
  a progressão de níveis, os verbetes da notação e as associações turma↔conteúdo.
- **Situação atual.** **Existe o mecanismo e não existe a oferta.** `POST
  /api/bastidores/semear-catalogo` carrega `CATALOGO.TURMAS` e `CATALOGO.RELACOES` do
  `biblioteca/modalidades/bale-classico/progressao.json` para o cadastro da escola, sem duplicar
  o que já existe — idempotente, medido. O botão está hoje dentro do «+» do verbete
  («Verbetes da notação» → exercício novo), para onde foi a 01/11/2026 quando a página do
  vocabulário saiu (§2.1).
  **O QUE ELE NÃO TRAZ, e é a lacuna que esta frente tem de fechar:** as turmas do catálogo
  têm **nome, ordem, programa e nível de referência** e **não têm o RITMO** — dias, hora de cada
  dia, duração e período. Medido: `comporConf` **lança** «a turma não tem o que a geração exige:
  os dias da semana da turma; a duração de cada aula; o início do período; o fim do período».
  Uma turma semeada assim serve para a curadoria e para o repertório e **não gera ciclo**: nasce
  pela metade. Hoje o aviso está no `confirm` do botão; a frente tem de resolver a causa.
- **Lacunas.** **(0) — A SEPARAÇÃO CATÁLOGO PÚBLICO × ADIÇÕES DA ESCOLA, e é a primeira, porque
  sem ela nenhuma das outras se resolve.** Medido a 02/11/2026: `POST /api/bastidores/termo` grava
  em `biblioteca/modalidades/bale-classico/vocabulario.json` (`motor/servidor/termo-repo.js`), que
  é o **catálogo da modalidade**. Uma escola que acrescente um termo **altera o catálogo de
  todos** — e a decisão **17** («o vocabulário vive no repositório, numa lista só») é o que hoje
  garante que ele não se divide. As duas coisas são verdadeiras ao mesmo tempo e uma delas tem de
  ceder: **vender** o catálogo exige que o que a escola constrói seja **dela**, e que o que se
  vende seja **igual para todos**. É pré-requisito do degrau 1 da **C22**, e não um detalhe dele.
  (a) O ritmo — **RESOLVIDO a 02/11/2026, e pela negativa**: o catálogo **não deve** declará-lo,
  porque ele é do **contrato** e já é obrigatório no cadastro da turma (ver **C19**); o que a
  oferta tem de fazer é **dizê-lo**, como o `confirm` do botão já diz;
  (b) não há noção de «turma pronta» como **objeto vendável** — hoje `progressao.json` é
  conteúdo da modalidade, e não há preço, versão, autoria nem licença; (c) não há
  **curadoria de conteúdo**: quem responde por uma turma que a escola paga para usar; (d) não
  há como a escola **acrescentar ao** catálogo o que ela construiu (o inverso da compra), que é
  o que separa um catálogo vivo de uma lista fixa — **e é a mesma lacuna (0)**, vista do outro
  lado; (e) não há registro de **o que foi comprado** — a escola que carrega hoje não sabe depois
  o que veio do catálogo e o que é dela.
- **Dependências técnicas e de domínio.** L8 (o valor — sem preço não há oferta) e L9 (a trava
  por plano — quantas turmas prontas o plano inclui); L11/L12 para o ato de compra; **C19** (o
  que exatamente é «turma pronta»: só o esqueleto de níveis e associações, ou também as aulas,
  os planos de ensino e os POs de referência?) — **resolvida a 02/11/2026**: a extensão depende do
  plano contratado; e a **separação catálogo × escola** (lacuna 0), que decide se a oferta pode
  existir. O **ritmo deixou de ser dependência**: é do contrato, é obrigatório na turma, e o
  catálogo não o transporta.
- **Entregas.** **(0) A separação** — o catálogo público num ficheiro (o que se vende, igual para
  todos) e as adições da escola noutro (o que ela construiu, e é dela), com o leitor a **compor** os
  dois na leitura e o cadastro a **escrever no da escola**. Sem isto, as restantes entregas
  vendem o ficheiro que a escola edita. (a) O **ritmo** — **deixou de ser entrega no catálogo**: o
  aviso do `confirm` já diz o que a carga não traz, e o ritmo declara-se na turma, onde é
  obrigatório; (b) o **objeto «turma pronta»** com `id`, versão, autoria,
  nível de referência e associações — separado do cadastro da escola, que passa a **referenciá-lo**
  (`turmaProntaId`) em vez de o copiar, para a escola receber correções; (c) a **marca de
  origem** em cada turma carregada (do catálogo × da escola), que é o que permite dizer depois o
  que foi comprado; (d) o **catálogo como oferta**: o que está incluído, o que é adicional, e a
  ligação a L8; (e) a via inversa — a escola propõe ao catálogo o que construiu, com curadoria;
  (f) **a turma pronta REFERENCIA o syllabus, não o contém** (02/11/2026): ela leva `syllabusId` +
  versão, e o conteúdo pedagógico do nível vive no produto **syllabus**, com a sua licença e a sua
  âncora. Sem isto ficam **dois catálogos** a divergir — o da turma e o do syllabus —, e o segundo
  seria o primeiro copiado. Ver [PLANO-PRODUTOS-DO-MOTOR.md](./PLANO-PRODUTOS-DO-MOTOR.md) §6.
- **Critérios verificáveis.** (0) Uma escola que cria um termo **não altera** o ficheiro do
  catálogo, e outra escola **não vê** o termo dela; o catálogo, lido em paralelo, não muda;
  (i) uma turma carregada do catálogo **gera ciclo** assim que o ritmo é declarado — que é o
  único passo manual, e é obrigatório de qualquer forma; (ii) carregar duas vezes
  não duplica (idempotência, que já se mede); (iii) a marca de origem distingue catálogo de
  escola, e sobrevive à regeração dos índices; (iv) uma correção no catálogo chega às escolas que
  o compraram sem lhes apagar o que é delas; (v) o preço e o que está incluído saem de L8, não do
  código.
- **Riscos e decisões por confirmar.** (a) **C19** — o que é «turma pronta» (só o esqueleto, ou
  as aulas e os planos também): é a decisão que dá tamanho à frente; (b) **o ritmo**: sem ele a
  oferta não entrega o que promete, e é a lacuna medida hoje; (c) **propriedade intelectual do
  conteúdo** — de quem é a turma pronta, e o que impede uma escola de a repassar; (d) **o
  catálogo envelhece**: uma turma vendida em 2026 e corrigida em 2027 muda debaixo dos pés de
  quem já a usa — a resposta é versão, e ela custa; (e) **a fronteira com o gratuito**: o que a
  escola recebe sem comprar (as turmas de referência, que hoje são o andaime) e o que passa a ser
  oferta.
- **Prioridade.** **P3** — não destranca nenhuma frente de dado, e depende de L8 e L9 para ser
  oferta. Mas é a única frente que **cria conteúdo vendável a partir de conteúdo que já existe**,
  e por isso é a que tem o melhor retorno por unidade de trabalho — desde que C19 e o ritmo
  estejam decididos.

### L15 — O agente: copiloto de redação por ferramentas (MCP), sem RAG

- **Objetivo e justificativa.** Dar ao professor, **dentro dos formulários**, ajuda para formular o
  que ele ainda não escreveu — objetivo, marco, volume, critério de observação, decomposição de um
  exercício, o delta da aula do dia — a partir do que já está registado (plano anterior, linha de
  base, vocabulário, envelopes). A decisão de 12/11/2026 é **fechada** e não se reabre: modelo
  **Llama da Cloudflare** (Workers AI, `@cf/meta/llama-3.1-8b-instruct-awq`), **sem API externa**;
  arquitetura **MCP + busca estruturada**; **sem RAG**, porque 100 % do que o agente consulta é
  chave-valor; plano gratuito por agora; venda na assinatura avançada com créditos, e **o crédito é o
  Neuron**. As **superfícies são quatro** — plano de ensino, plano de observação, Estilo e a
  elaboração da aula N —, e a quarta **espera a tela da aula** (ver a lacuna (e)). O desenho completo
  — contratos das oito ferramentas, prompt de sistema, tectos, prova — está em
  [ARQUITETURA-AGENTE.md](ARQUITETURA-AGENTE.md).
- **Situação atual.** **Nada implementado** (CONFIRMADO: não há binding `ai` em nenhum
  `wrangler.<escola>.jsonc`, não há `motor/servidor/agente.js`, não há rota de agente). O que existe é
  o **stub legado** `motor/nucleo/ia.js` com a rota `POST /api/ia` e o registo
  `ia-registro/<AAAA-MM>.jsonl` (`tokens = 0`, `custo_estimado: "0 (stub)"`) — que a frente **não
  usa** e **não apaga**. Das quatro superfícies, **três existem** (`/plano-ensino/`,
  `/plano-observacao/` na Porta, `#verbetes` na Produção) e a **da aula N não** (CONFIRMADO: não há
  rota, nem tela, nem formulário; `PLANO-NAVEGACAO.md` §9.2 propõe e declara não feita).
- **Lacunas.** (a) As **chaves estáveis** (L1/L2) — metade das ferramentas procuram por `id`, e um
  `id` instável transforma uma ferramenta num `grep`; (b) o **catálogo de consultas** (L6) está
  implementado em **6 das 76** perguntas (`GE01`, `CT01`, `PV01`, `AL01`, `TR01`, `OB01` em
  `motor/nucleo/indices.js`), e a ferramenta `perguntar_ao_catalogo` só pode oferecer o que existe;
  (c) o **medidor de custo** é escrito e **nunca lido** — sem leitor não há cota, e sem cota não há
  crédito; (d) o contador de subpedidos **não conta KV**, e o agente lê KV em quase todas as voltas;
  (e) **a tela da aula N não existe** — **pendência declarada há muito** (a §8 do `ESTADO-ATUAL.md`,
  «A aula N», com o caminho crítico medido), e não achado desta frente — e sem ela a quarta superfície
  não se constrói; o pré-requisito dela é de outra frente (`PLANO-AULA-E-OBSERVACAO.md`: a confirmação
  de alinhamento com o PO, que é do professor), e a **sequência é decisão dela** (12/11/2026): testar
  e ajustar o que existe primeiro, e a aula 2, 3, … N depois;
  (f) **o professor não é identificado na Porta** — **DECIDIDO** a 12/11/2026 (opção (c)): o painel usa
  o professor declarado **e declara-o na tela**, e o recorte por professor fica sendo **aviso, não
  fronteira**; o identificador vem depois, e depende de **L2**. A dívida que fica: as rotas
  `GET /api/envelopes` e `/api/envelope/:id`, sob o prefixo da porta, **não pedem senha** — exposição
  anterior a esta frente, que o recorte do agente **não fecha**.
- **Dependências técnicas e de domínio.** L1/L2 (chaves) e L6 (catálogo) para as ferramentas;
  L7 para o medidor (é esta frente que lhe dá matéria); L9/L11 para a cota e a conversão do crédito
  (a **unidade** está decidida: o Neuron); e **L2** para a metade «depois» da identidade do professor.
  Do domínio: o que a IA **pode** e **não pode** dizer (§2 do texto 2 — preservado), o desenho da tela
  da aula N, e a identidade do professor na Porta (a metade «agora» está decidida — (f)).
- **Entregas.** (a) O binding `ai` declarado nos três `wrangler`, com o modelo e a `vars`
  `SUBPEDIDOS` explícita; (b) o núcleo puro `motor/nucleo/agente/` (registo das 8 ferramentas,
  contrato, condução, mensagens) e o servidor `motor/servidor/agente.js` (`POST /api/agente`) e
  `motor/servidor/mcp.js` (`POST /api/mcp`, JSON-RPC sem sessão); (c) o **prompt de sistema**
  versionado em `prompts/agente-sistema.md` (P-19, com o ritual dos congelados); (d) o painel
  «Assistente» nas **três** superfícies que existem, **sem peça nova** de identidade visual — e o
  campo `aula` já no `contexto` do pedido, para a quarta ser ligá-lo quando a tela nascer; (e) o
  registo de custo com `modelo`, `ferramentas[]` e `neurons_estimados`; (f)
  `experimentos/provar-agente.js`; (g) a **escada de melhoria** do modelo antes de subir para o 70B
  (§7.2.1 do `ARQUITETURA-AGENTE.md`), medida com os mesmos 20 casos em cada degrau; (h) o **recorte
  do formulário pelo servidor** e as **quatro ausências** distintas nos leitores (§4.2 e §5.10 do
  mesmo documento); (i) a **prova de seleção das ferramentas**, que só corre com o modelo real e é
  dosada (§9.4); (j) a **nota que declara a identidade** no painel da Porta (`.caixa.nota`), e a
  ausência dela nos Bastidores (§4.1 e §11 do mesmo documento).
- **Critérios verificáveis.** (i) O registo de ferramentas é **só de leitura** e a prova mede isso
  por lista, não por confiança; (ii) `tools/list` do MCP é idêntico ao registo do núcleo; (iii) os
  tectos (4 voltas, 8 ferramentas, 12.000 tokens de resultado) fecham o laço e a resposta diz qual
  fechou; (iv) uma interação típica gasta **1 a 6 subpedidos** e o **rebuild do índice nunca corre
  dentro do laço**; (v) o `Neurons` por interação está medido e gravado; (vi) o agente **não tem**
  ferramenta que escreva, publique ou dispare `workflow_dispatch`; (vii) nenhum degrau da escada é
  adoptado sem os 20 casos a dizer o que mudou; (viii) **nenhuma ferramenta devolve envelope de outro
  professor** nem decifra anamnese, e a prova mede-o; (ix) as **quatro ausências** chegam distintas, e
  a `indisponivel` não se confunde com `nao_existe`; (x) o pedido leva o **recorte** do formulário, não
  os 27.538 B — medido em bytes, não em intenção; (xi) o painel da Porta **declara** que o professor
  é o indicado, e a prova mede a nota visível — não a promessa num comentário.
- **Riscos e decisões por confirmar.** (a) O 8B AWQ **aceita `tools`** no Workers AI? (se não, o
  transporte passa a «JSON no texto» + validação em tempo de execução); (b) **10.000 Neurons por dia
  são da conta, não da escola** — três escolas a usar o agente consomem a mesma cota (≈116
  interações/dia medidas pela tabela de preços de 12/11/2026), e desde 12/11/2026 essa cota é a
  **matéria-prima do crédito**; (c) a qualidade do 8B em português pedagógico é **incógnita a
  medir** (20 casos) — e **decidido a 12/11/2026**: antes de subir para o 70B (2,7× o Neuron),
  percorre-se a **escada** prompt → exemplos → ferramentas → amostragem, cada degrau medido; (d) a
  **CPU de 10 ms** por pedido no plano gratuito, com o `JSON.parse` do índice como suspeito; (e) o
  contador que não vê KV é **dívida herdada** do §5.26 e tem de ser corrigida nesta frente; (f) **a
  tela da aula N não existe** — a quarta superfície é a única que depende de outra frente, e o
  painel dela não se constrói antes.
- **Prioridade.** **P2** — depois de L1/L2 e em paralelo com L6; não destranca nenhuma frente de
  dado, mas é a primeira que **usa** o dado que já existe para produzir valor visível ao professor.


### L16 — A nota fiscal de serviço: a Lastro para a escola, e cada professor para a escola que o contrata

- **Objetivo e justificativa.** Emitir **nota fiscal de serviço** em dois sentidos, e são dois
  negócios diferentes que partilham o mesmo mecanismo: **(1)** a **Lastro** emite para a escola o
  serviço que vendeu — no seu próprio nome, pelo emitente da prefeitura; **(2)** cada **professor**
  que usa o sistema emite para a escola que o contratou, pelo serviço que prestou. O segundo é o que
  torna isto uma frente de produto e não só de retaguarda: **o professor que dá aula como pessoa
  física passa a ter no Lastro o instrumento com que se formaliza**, e o sistema já sabe o que ele
  fez — que ciclos, que aulas, para que escola, em que período.

  **A origem é externa ao repositório**, e foi declarada pela proprietária a 09/12/2026: a **reforma
  tributária** que entra em vigor no ano seguinte cria a obrigação de emitir nota, por via de um
  imposto novo (**CBS**), a pessoas físicas que recebem a partir de um determinado valor e não têm
  vínculo de emprego — que passariam a ter uma inscrição própria, «uma espécie de CNPJ», que **não é
  MEI nem empresa**. Palavras dela: *«eu não sei exatamente o termo, mas seria tipo um CNPJ
  digital… isso pode ser interessante pra gente»*.

- **Situação atual.** **O mecanismo fiscal não existe; o lugar onde ele encaixa já existe.**
  Medido a 09/12/2026, com `grep -rniE "nota fiscal|nfs-?e|reforma tribut|\bCBS\b|\bIBS\b|\bMEI\b"`
  em todos os `.md`: **uma** ocorrência de direito fiscal, e não é ruído —
  `PLANO-DO-CONSULTOR.md` §4.1 já trata do caso **«um consultor pode ser uma pessoa que factura por
  MEI»**, e o tratamento **está implementado**, não só escrito: `motor/nucleo/consultores.js`
  aceita **CPF e CNPJ como alternativas que não se substituem** (pelo menos um, e a recusa nomeia
  qual falta), e `normalizarCnpj` já vive em `motor/nucleo/cadastro-da-escola.js`. **É o mesmo
  encaixe que a inscrição do professor vai precisar** — dois documentos, uma pessoa, e nenhum dos
  dois a fazer de conta que o outro não existe.

  > **Correção de 09/12/2026, e vale mais do que a frase que substitui.** A primeira versão deste
  > item afirmava **«0 ocorrências»**. O número era falso: a varredura deixa uma, e é a única que
  > importava. O erro foi de leitura, não de comando — eu procurei «existe direito fiscal?» e
  > respondi «não», quando a pergunta que servia era «existe algum sítio que já trate de emitente
  > de documento fiscal?» e a resposta é **sim**. É a mesma família do `if` que filtrava o título
  > vazio: a pergunta certa não é a que eu fiz.

  Fora isso: não há emitente, não há certificado, não há integração, não há valor de serviço. O
  que existe é **o encaixe para o segundo emitente** — e é por aí que esta frente começa, em vez
  de inventar um modelo novo ao lado do que já está pensado.

- **A VERIFICAR — e é o primeiro trabalho desta frente, não o último.** Tudo o que se sabe da norma
  hoje é **declarado**, e a regra da casa é que declarado não é medido:

  | o que foi declarado | o que falta saber |
  |:--|:--|
  | «acima de três mil reais» — *«eu acho que»* | qual é o **limite exato**, e se é por mês ou por ano |
  | «um imposto novo chamado CBS» | se a obrigação da nota decorre da **CBS**, do **IBS**, ou dos dois — e qual deles toca o serviço de ensino |
  | «tipo um CNPJ digital» | **o nome e a natureza** da inscrição — e se ela serve para o emitente municipal |
  | «toda pessoa física que recebe» | se é **só** quem não tem vínculo, e como se prova isso |
  | o serviço de dança | se continua sob o **ISS** municipal, ou se migra, e **quando** |
  | a NFS-e | se o padrão **nacional** já cobre o município, e se dispensa o credenciamento local |

  **Nada desta frente se implementa antes de a tabela acima estar preenchida** — e não se preenche
  por raciocínio: preenche-se com a norma e com um contador. Escrever código sobre «eu acho que é
  três mil» é a mesma família de erro que inventar uma data pedagógica.

- **Lacunas.** (a) **O valor do serviço não existe em sítio nenhum** — o sistema sabe *quantas* aulas,
  não *por quanto*; e o preço do contrato entre professor e escola é dado de fora (L8 trata do valor
  da Lastro, não deste); (b) **quem é o emitente** — a Lastro, o professor, ou os dois com identidades
  separadas (é a mesma pergunta de C11/L11, mas com consequência fiscal); (c) **o certificado e o
  emitente municipal** são externos, e nenhum dos três ambientes os tem; (d) **não há registo de
  «serviço prestado no período»** — e é aqui que esta frente toca a que está em curso: **o relatório
  que se está a construir é a prova do serviço que a nota fatura** (ver «Riscos»); (e) **o
  professor como pessoa jurídica fiscal** não tem identidade no sistema — hoje ele tem `slug`, `cpf` e
  contacto, e mais nada.

- **Dependências.** **A norma verificada** (bloqueia tudo) · **L8** (o valor) · **L11** (quem é o
  emitente e onde vive o estado) · **o emitente municipal e o certificado** (externos, por ambiente) ·
  e, para o lado do professor, **o relatório do professor da frente em curso** — que é o documento que
  descreve o serviço.

- **Entregas.** (1) A tabela do «a verificar» **preenchida**, com a fonte de cada linha, e a decisão
  escrita sobre **quem emite o quê**; (2) o **registo do serviço prestado** por período — que ciclos, que
  aulas, para que escola, com que professor — derivado do que já existe, sem pedir nada novo ao
  professor; (3) a **identidade fiscal** de cada emitente (professor e Lastro), no registo e não no
  índice; (4) a **emissão** propriamente dita, com o desfecho guardado como o `correio` já guarda os
  seus; (5) o **cancelamento e a substituição** — uma nota errada não se apaga, corrige-se por nota
  nova, que é a regra da proveniência aplicada ao fisco.

- **Critérios verificáveis.** Uma nota emitida em **homologação** no município de ensaio, com o
  número e o `id` guardados no registo; o valor e o período conferidos contra o registo do serviço;
  uma nota cancelada com o motivo, e a substituta ligada à anterior; e a prova de que **nenhum dado de
  aluno** entra na nota (a nota é do serviço, não de quem o recebeu).

- **Riscos.** (a) **É matéria fiscal, e a lei muda** — o desenho tem de aceitar que a regra de hoje não
  é a de amanhã, e que o código vai ser mexido; (b) **o erro fiscal tem custo real**, e não é um
  ecrã feio: daí a verificação antes de qualquer linha; (c) **privacidade**: uma nota fiscal com o
  nome do aluno seria a pior fuga possível — o serviço é «aulas de balé», não «aulas para a Vavá»;
  (d) **a tentação de fundir esta frente com L8/L11**: partilham o valor e o emitente, e separá-las
  por completo produziria duas verdades sobre o mesmo número — o que se partilha é a **fonte** do
  valor, não o desenho da nota.

- **Prioridade.** **P4** — a mais baixa, e é deliberado. Não destranca nada do que está em curso, e o
  seu primeiro trabalho (**verificar a norma**) não precisa de código. Entra na pauta **agora** por uma
  razão só: a reforma é do ano que vem, e uma frente que só se pensa quando dói é uma frente que se
  faz com pressa e sobre a norma de ontem.

  **E há um elo com o que está em curso, que vale registar antes de se esquecer:** o **relatório do
  professor** (a frente em construção, `PLANO-DOS-RELATORIOS.md`) é, para esta frente, **a descrição do
  serviço prestado** — é dele que sai «o que se fez no período» que a nota precisa de declarar. Não é
  coincidência: um sistema que registra o que aconteceu em cada aula tem, de graça, a matéria-prima da
  nota que fatura a aula. O que ele **não** tem é o preço.

---

### L17 — O canal de chamados: a escola pede, e o pedido traz consigo a prova

- **Objetivo e justificativa.** Dar à escola **um caminho para pedir**, dentro do Estúdio, e fazer
  esse pedido chegar a quem decide — **sem e-mail, sem telefone, sem «fala com a administração»**.
  A frente existe porque a anterior a tornou necessária: a **Fase 0a** fecha o endereço de cada
  escola a uma lista de IPs, e a lista nasce com o IP de quem criou a escola. **No dia em que a
  escola abrir de outra rede — a professora em casa, o telefone no 4G, a diretora na praia — a
  página não abre**, e hoje não há como pedir a liberação a não ser por fora do sistema. Quem fecha
  um portão tem de construir a campainha.

  **Origem, palavra por palavra (09/12/2026):** *«tem que ter um canal de comunicação no bastidores
  estúdio, na parte da escola. Ali tem que ter uma forma de comunicação, abrir um chamado. E aí uma
  lista de tipos de chamado […] a mensagem vai chegar lá no meu painel raiz. E aí tem ali a
  mensagem, ela tem que ser instantânea. E também vai para o meu WhatsApp […] e vai ter uma fila, se
  tiver muito chamado para atender.»*

- **Situação atual.** **Nada existe** (CONFIRMADO, medido a 09/12/2026): não há rota, nem chave de
  KV, nem botão. O que existe é o **contrário** dele — a frase do painel que manda a escola resolver
  por fora: «Para pagar, fale com a administração do Sistema Lastro». E existe o **canal de
  contato** da raiz (`/api/contato`, com e-mail por Resend), que é o **precedente mais próximo** e
  não serve: ele é anónimo (não sabe de que escola vem), não tem tipo, não tem estado, e não tem
  fila.

- **O chamado NÃO transporta a liberação — e essa distinção é a frente.** A primeira versão desta
  secção punha o chamado a levar o IP de quem o abria, com uma frase que parecia elegante («o pedido
  é a autorização da captura»). **Estava errada, e o erro é fatal:** com o portão da 0a fechado, a
  página **não abre** para quem está fora da rede — portanto **o chamado não pode ser aberto por
  quem precisa dele**. A campainha ficaria do lado de fora da porta, e a porta é que estava trancada.
  Palavras dela, que resolvem isto: *«a gente realmente não precisa capturar o IP de quem está a
  pedir, quem é professor ou direção. A gente não precisa saber de nada disso.»*

  São **duas coisas**, e cada uma com o seu caminho:

  | | **o chamado** | **a liberação de acesso** |
  |:--|:--|:--|
  | **para que serve** | a escola pede **qualquer coisa** — uma falha, uma dúvida, uma impressão errada, mais um dispositivo | autorizar **um aparelho** a abrir a escola |
  | **de onde se abre** | de dentro, na rede autorizada | **de fora**, por um **link pessoal** que ela manda |
  | **o que leva** | o tipo, o texto, a escola, a hora | nome, e-mail e telefone da pessoa; o **link** com token |
  | **o que se captura** | **nada de rede.** Nada de IP | o IP e a rede **do aparelho que clicou** — e só no instante em que clica |
  | **onde vive** | `padd/<escola>/chamados` | `padd/<escola>/acessos` |

- **A liberação usa o mecanismo que já existe, e não inventa nenhum.** É o que ela pediu por
  palavras: *«a gente vai usar o mesmo mecanismo que já temos pensado, né, para solucionar esse
  problema quando a gente quer disparar para aluno. […] É o que a gente já usa com o consultor.»*
  Medido a 09/12/2026, o mecanismo é um só e está em `motor/nucleo/segredo.js`:
  **`novoToken()`** (32 hex, CSPRNG), **`hashDoToken(âmbito, token)`** — o KV guarda **só o hash**,
  nunca o token —, **`validadeDe(agora, dias)`**, e o âmbito **dentro do texto hasheado**, que é o
  que impede um token de um uso servir noutro. Já há três âmbitos (`convite`, `acesso`, `visita`);
  a liberação pede um quarto, **`liberacao`**.

  **E o token aparece UMA vez**, no instante em que nasce — é a consequência de guardar só o hash, e
  é a mesma regra que a página do consultor já pratica («aparece uma vez só», com um «Copiar»). Um
  link perdido reemite-se; o perdido deixa de valer quando o novo nasce.

- **O que a imagem nunca faz, e é decisão dela.** *«Nós não temos imagem, não usamos imagem. […] o
  sistema não vai trabalhar com imagem. Não tem nenhuma imagem no sistema.»* O que o painel mostra é
  o **alerta** — «alguém abriu um chamado» — e **os links** para onde a mensagem de facto vive:
  o e-mail e o WhatsApp, que a API da Meta entrega. **A imagem viaja fora do sistema, pelos canais
  que já a sabem transportar**, e nunca é guardada aqui. É o que apaga a lacuna do print que a
  versão anterior deste documento carregava: não há `clipboardData`, não há R2, não há objecto no KV.

- **Os estados de um chamado, e são cinco.** *«eu tenho o chamado aberto e o chamado resolvido […]
  E também tem um chamado que de repente depende de uma outra solução. […] E chamado também pode
  virar tarefa de desenvolvimento.»*

  | estado | o que quer dizer | quem o move |
  |:--|:--|:--|
  | **aberto** | chegou, e ninguém lhe tocou | quem abre; e ela, ao pegar |
  | **em atendimento** | ela pegou, e está a responder | ela |
  | **aguardando terceiros** | depende de uma solução que não é desta casa — a escola, um fornecedor, a Meta | ela |
  | **virou tarefa** | deixou de ser pedido e passou a ser trabalho de desenvolvimento | ela |
  | **resolvido** | fechado, com a frase do que se fez | ela |

  **«Virou tarefa» é um estado e não uma nota**, e a diferença importa: um chamado que virou tarefa
  **sai da fila de atendimento e entra na fila de obra** — e continua a ser o mesmo registo, com a
  mesma história, para que «de onde é que isto veio?» tenha resposta um ano depois.

- **Lacunas.** (a) **O tipo de chamado é vocabulário de gente, não de motor** — «falha», «dúvida»,
  «mais um dispositivo», «chamado técnico»: a lista tem de ser escrita na língua dela e poder
  crescer sem migração; (b) **a entrega no WhatsApp** não depende desta frente nem da nota fiscal:
  depende da **API da Meta** (a Fase D do `PLANO-DOS-RELATORIOS.md`), que ainda não existe — até lá
  o chamado aparece no painel da raiz e a metade do WhatsApp fica **declarada**, não prometida;
  (c) **o «instantâneo»** — o painel da raiz não tem hoje canal aberto, e «instantâneo» quer dizer
  **sondagem de poucos segundos** ou **streaming**: a escolha é dela quando a frente abrir;
  (d) **a escola que muda de rede inteira** não consegue abrir chamado nenhum, porque a página não
  abre — e é por isso que o canal de fora (e-mail, WhatsApp directo) **não é dispensável**, e fica
  declarado na interface em vez de escondido; (e) **quantos aparelhos** uma liberação abre, e se o
  link serve uma vez ou várias — a decisão de 09/12 foi **quatro dispositivos** por aluno e
  «qualquer um dentro da rede da escola»; a liberação de um aparelho é **uma vaga**, e não a lista
  inteira.

- **Entregas.** (1) O botão **«Abrir chamado»** na linha do título «A escola», na extremidade
  direita; (2) a **rota do chamado** — um caminho próprio, como ela pediu («leva pra um outro
  caminho»), com a lista de tipos, o texto e o envio; (3) a chave **`padd/<escola>/chamados`**, com
  o prefixo da escola para o expurgo a levar; (4) o **painel da raiz** com a fila e os cinco
  estados; (5) o **link de liberação** — o quarto âmbito do `segredo.js`, a chave
  `padd/<escola>/acessos`, e a captura do IP e da rede **no aparelho que clica**; (6) a prova, com
  um chamado aberto e lido do outro lado, e um link que liberta um aparelho e não outro.

- **Critérios verificáveis.** Um chamado aberto na leaf **aparece no painel da raiz** com a escola,
  o tipo e a hora; um chamado de uma escola **não aparece** na fila de outra; **o chamado não guarda
  IP nenhum** (a asserção é a negativa, e é ela que protege a decisão); o link de liberação
  **autoriza o aparelho que o abriu, e não outro**; o link **não vale depois de expirado**, nem
  depois de reemitido; **o token só é mostrado uma vez** e o KV só guarda o hash; e a lista de
  tipos **recusa** um tipo que não está declarado, dizendo quais são.

- **Riscos.** O maior não é técnico: **um canal de pedidos é uma promessa de resposta**. Se a fila
  encher e ninguém a atender, a escola aprende que pedir não serve — e nesse dia o portão da 0a
  passa a ser um muro. O segundo: **o IP guardado na liberação é dado pessoal**, e é o primeiro
  sítio do sistema onde ele existe de propósito; vive no KV da escola (que o expurgo leva), **nunca
  num índice**, e com a regra do `check-indices` — fora de qualquer ficheiro versionado. O terceiro,
  e é o que a 0a tem de resolver **junto**: a liberação só serve a quem consegue abrir a página do
  link — e essa página é servida pelo Worker da escola. **Se o portão fechar antes de a liberação
  existir, o link também não abre.**

- **Prioridade: P2** — depende de **L14** (a 0a, o portão por escola) para ter razão de existir, e
  é o que impede a 0a de ser um muro. **Sem esta frente, a 0a não sai.**

## 5. Sequência sugerida

**Por camadas** — cada camada só começa quando a de baixo está fechada:

| Camada | Frentes | Por que nesta ordem |
|:--|:--|:--|
| **0 — a base** | **L1** (dicionário de campos) · **L2** (identidade estável) · **L10** (o vocabulário do domínio que falta) | sem chave estável não há o que cruzar, indexar ou provar — e sem o **conceito** (contexto, componente, intervenção, resposta) não há o que cruzar. L1, L2 e L10 correm em paralelo; cruzam-se no nó `sujeitos` e em `itens-por-dimensao` |
| **1 — a versão e a ponte** | **L5** (versão explícita do plano — **desenho completo**: C3 · S1–S4 · S5–S7) · **L3** (o lançamento e o envelope com leitor — e é ele que **carrega** a referência de versão) | C3 decidida destrava L5 e L3; L5 define **o que** a ponte referencia, L3 constrói **a ponte** — nesta ordem, porque uma referência sem registro onde morar não é consultável, e um registro sem versão não tem o que referenciar |
| **2 — o encontro** | **L4** (mapa de relações e índice) | é a consequência de L1+L2+L10 aplicada ao dado de L3; sem ela, cada consulta varre tudo |
| **3 — o valor** | **L6** (catálogo de consultas) | depende de L1–L4 **e de L10** (sem o vocabulário, quatro das oito perguntas não têm como ser respondidas — §7); é onde o produto passa a valer |
| **4 — o comercial** | **L7** (IA e uso) → **L9** (cotas por plano) · **L8** (composição e valores) | L9 depende de L6+L7+L8. **L8 é independente do dado** e pode começar a qualquer momento, depois da confirmação dos valores. **A fatia barata do L9b** (contar professores e alunos e comparar com a capacidade declarada) não depende de L6, L7 nem L8 completo: lê as duas listas que a Produção já lê, e pode entrar primeiro |
| **5 — a porta** | **L11** (o lado público, o adaptador e a simulação — E1, E2) · **L12** (a oferta, o período gratuito e a comunicação) | **corre em paralelo a tudo o resto**: não depende do dado nem do provedor. O que ela tem de comercial — **E3** o valor, e toda a **L12** — só entra depois de **L8/C8**; e a integração real (**E8**) só entra quando o provedor responder. **J1 e J3 de L12 não dependem de nada externo** e podem começar desde já |
| **6 — a forma** | **L13** (a identidade visual como escolha — o catálogo das doze combinações) | **corre em paralelo a tudo o resto**, e é a camada mais independente do documento: não depende do dado, nem do provedor, nem do valor, nem da porta. O que ela espera **não é uma frente** — é a decisão de **C15** (a preferência é de quem), que **precede** o desenho da persistência — **decidida em 18/10/2026: da escola**. **As duas camadas 5 e 6 são as únicas cujo começo não espera por outra camada** |
| **7 — o copiloto** | **L15** (o agente por ferramentas) | depende de **L1/L2** (as chaves que as ferramentas procuram) e de **L6** (o catálogo a que uma das oito ferramentas encaminha); dá matéria ao medidor de **L7** e só vira produto pago com **L9/L11**. Pode começar pelo **encanamento** (binding, registo, MCP, prova) sem esperar por L6 completo — o que **não** pode é prometer consultas que o catálogo ainda não responde |

| **9 — a campainha** | **L17** (o canal de chamados) | **tem de vir JUNTO com L14, e não depois.** A 0a fecha o endereço de cada escola a uma lista de IPs; sem um caminho para a escola pedir a liberação, o portão vira muro no primeiro dia em que alguém abrir de outra rede. A metade do WhatsApp depende da API da Meta e pode vir depois; a fila no painel da raiz, não |

| **8 — a conformidade** | **L16** (a nota fiscal de serviço) | **não depende de nenhuma camada anterior para começar** — o primeiro trabalho é verificar a norma, e isso não é código. Para *entregar*, depende de **L8** (o valor) e de **L11** (quem paga, e quanto), e de dois elementos externos: o emitente municipal e o certificado. Entra na pauta **agora** e implementa-se **depois**, porque a reforma é do ano seguinte e uma frente pensada com pressa faz-se sobre a norma de ontem |

**O que não se deve fazer.** Implementar L6 antes de L1/L2/L3 **e de L10** — produziria consultas
sobre chaves instáveis, sobre um dado sem leitor e sobre conceitos que o modelo não tem, e cada
consulta teria de ser reescrita depois. E implementar L9 antes de L6: não haveria catálogo para
distribuir nem medição para cortar.

**E o que não se deve fazer no comercial** — duas confusões que a estratégia de 16/10/2026 torna
fáceis, e que custam caro: tratar o **fim do período gratuito** com a régua da **inadimplência**
(quem nunca deveu nada não é inadimplente — §3 C12, pergunta 1), e usar **uma** duração onde a
estratégia nomeia **quatro** (§3 C12). A camada 5 tem **duas** frentes que se encostam: a L11
cobra, a L12 oferece — e a fronteira é o **estado comercial**, que as duas leem e só uma escreve
(quem escreve é decisão de **C11**).

**E o que não se deve fazer na forma** — a armadilha da camada 6, que é nova e tem nome: tratar a
**variante noturna** como a clara **invertida**. Inverter não é desenhar: produz contraste que
reprova e uma cor que não é a da família. A noturna é **concebida para a família**, e o piso medido
(4,5:1 texto · 3,0:1 traço) vale igual nos doze casos. A segunda armadilha é de sequência:
**especificar os hex antes de saber de quem é a preferência** (C15, **decidida em 18/10/2026: da escola**; agora o que falta são os valores) — doze combinações desenhadas
para «o usuário» quando não há usuário a quem pendurá-las é trabalho que se faz duas vezes.

---

## 6. Regras de desenho que valem para todas as frentes

1. **A IA não faz o que é determinístico.** Filtros, validações, consultas, agregações e
   relacionamentos são **regras**; a IA auxilia **a elaboração de planos e anamneses** e nada
   mais (texto 2 §2). Nenhuma consulta do catálogo passa por IA — é critério verificável, não
   recomendação.
   > **Nota de 12/11/2026 — a regra continua a valer, e o âmbito cresceu por decisão.** «A IA
   > auxilia a elaboração de planos e anamneses» passa a incluir **o plano de observação, a
   > anamnese e o verbete do Estilo**, e o agente **passa a poder invocar as consultas do
   > catálogo** — mas **não a calculá-las**: quem responde é a regra (`motor/nucleo/indices.js`),
   > e o agente só escolhe a ferramenta e cita a fonte. «Nenhuma consulta passa por IA» mantém-se
   > no sentido forte: nenhum número é produzido pelo modelo. Ver a frente **L15** e
   > [ARQUITETURA-AGENTE.md](ARQUITETURA-AGENTE.md).
2. **A ausência de registro é uma ausência, não um resultado.** Nunca apresentar «não há
   observação» como «não domina» ou «não aprendeu»; nunca apresentar «aula não realizada» como
   realização.
3. **O produto não avalia e não decide sobre o aluno.** Organiza evidência para a reflexão do
   professor. Toda saída de consulta é organizável, não classificatória.
4. **Proveniência acrescenta, não edita** — e o que já foi lançado continua ligado à versão que
   o originou.
5. **Isolamento entre escolas** não se negocia por conveniência de consulta; consulta agregada
   respeita permissão e não amplia exposição de dado pessoal (e de menores, em especial).
6. **Determinismo**: tudo o que é derivado é reconstruível — rodar duas vezes produz o mesmo
   arquivo (é o que torna uma vista conferível, como já é hoje o `gerar-acompanhamento.sh`).
7. **Dado pessoal**: apelidos estáveis (P-12), nunca nome completo, contato ou dado de saúde em
   claro; a cifra do que é sensível permanece.

---

## 7. O catálogo do texto 2, pergunta por pergunta

> **Por que esta secção existe.** O texto 2 §4 pede que se verifique «se os dados necessários
> estão **efetivamente disponíveis** no modelo atual e **identificar quais relações precisam ser
> desenvolvidas**», e o §10 pede o «**mapa das perguntas que já podem ser respondidas com os dados
> atuais**», a «**identificação dos dados e relacionamentos necessários para cada pergunta**» e a
> «**distinção entre consultas simples e cruzamentos mais complexos**». Esta é a resposta — com o
> que foi **medido**, não com o que se supõe.

**Classificação usada** (as três que o texto 2 §6 usa para orçamentar): **[SIMPLES]** = o dado
existe e falta só o leitor · **[CRUZAMENTO]** = o dado existe em pontas separadas e falta o
vínculo · **[VOCABULÁRIO]** = o conceito que a pergunta usa **não existe no modelo** e precisa de
L10 antes de qualquer código.

| # | Pergunta | Dado que existe hoje | O que falta | Classe |
|:--|:--|:--|:--|:--|
| **T01** | O que já foi trabalhado com esta aluna? | `sujeitos` (apelido) · `marcos-por-aula` (plano) · `linha-de-base` (PO, por aluna) · o lançamento por aluna × coluna, **no KV** | **identidade estável da aluna** (L2) · **leitor do lançamento** (L3) · distinguir planejado × realizado × observado (hoje `lancada` é derivado e o lançamento não tem rota) | **CRUZAMENTO** |
| **T02** | Em quais **contextos** este elemento apareceu? | `itens-por-dimensao` (o «elemento» ≈ item do PO) · `aula-1-sequencia`/`estrutura-de-cada-aula` (plano — a sequência e os blocos) | **o conceito de «contexto»**: medido, `combina` = **0** ocorrências nos três conteúdos. Não é relação, é prosa dentro de um item | **VOCABULÁRIO** |
| **T03** | Como as observações se distribuíram no tempo? | as datas **existem**: `ciclos.json → aulas[].data` e o `data` do lançamento · as observações por aluna × coluna | leitor do lançamento (L3) · identidade (L2) · o vínculo observação → elemento → contexto | **CRUZAMENTO** |
| **T04** | Componentes trabalhados **isoladamente** × observados nas **combinações** | `itens-por-dimensao` (o componente, parcialmente) · `aula-1-sequencia` (a sequência) | **os dois conceitos que a pergunta cruza**: `componente` = **0** e `combina` = **0** — e o registo de **onde** cada um foi trabalhado | **VOCABULÁRIO** |
| **T05** | **Intervenções docentes e respostas observadas** por ciclo | **nada**: `interven` = **0** e `resposta observada` = **0** em todo o conteúdo. A rubrica dá **critério × nível**, não intervenção nem resposta | **os dois conceitos inteiros** (L10) · o lugar de registo na captura · o vínculo ao elemento e ao ciclo | **VOCABULÁRIO** |
| **P01** | Objetivos do nível com e sem observação registrada | `marcos-por-aula` (os objetivos do ciclo) · `rubrica` (o critério) · `linha-de-base` (o que a aluna traz) · o lançamento (as observações) | **leitor do lançamento** (L3) · identidade (L2) · e a distinção explícita **três estados**: «sem observação» × «aula não realizada» × «observação registrada» — que hoje não existe como dado (o `estado`/`lancada` é derivado do índice, não do registo) | **CRUZAMENTO** — a mais próxima de viável |
| **P02** | Objetivos **por contexto** — matriz | `marcos-por-aula` · `itens-por-dimensao` · `dimensoes-observacao` | **o «contexto»** outra vez (`combina` = **0**) — a matriz que a pergunta pede é exactamente a relação que falta | **VOCABULÁRIO** |
| **P03** | Distribuição entre o **nível atual** e o **próximo nível** | `turma.nivelReferencia` e `programaReferencia` (na curadoria/turma, KV) · os objetivos do ciclo atual | **os objetivos do nível SEGUINTE** — não existem como dado em lugar nenhum (só a *referência* ao nível) · a **versão curricular/institucional** que o texto pede (a grade RAD não é versionada no repositório) · multi-ciclo | **VOCABULÁRIO + currículo** — a mais distante |

**O resultado, sem arredondar.** Das **oito** perguntas: **nenhuma** é respondível hoje;
**três** são **[CRUZAMENTO]** (T01, T03, P01) e ficam viáveis **depois de L2+L3+L4**; **quatro**
são **[VOCABULÁRIO]** (T02, T04, T05, P02) e **exigem L10** antes de qualquer linha de código; e
**uma** (P03) exige, além de L10, **dados curriculares que não existem** (os objetivos do próximo
nível e a versão da referência).

**A consequência para a prioridade.** O catálogo **não pode** ser a primeira frente — e o texto 2
também não o pede (`§4`: «o agente deve verificar se os dados necessários estão efectivamente
disponíveis»; `§10`: «proposta de implementação gradual, com dependências e prioridades
explícitas»). O caminho curto até uma pergunta que funcione é **T01 ou P01**, e ambas passam por
L2 → L3 → L4. O caminho até T02/T04/T05/P02 passa, antes, por uma decisão de **conteúdo**.

---

## 8. Cobertura — cada requisito dos textos, e onde é respondido

> **Por que esta secção existe.** Para que o mapa seja **auditável**: nenhum requisito dos textos
> fica sem resposta, e nenhuma resposta fica sem requisito. É a tabela que se relê quando se
> quiser saber «isto já foi pensado?». São **quatro** os textos: o texto 1 (integridade, indexação
> e proveniência), o texto 2 (consultas pedagógicas e organização comercial), a **estratégia
> comercial de 16/10/2026** e a **atualização da identidade visual de 16/10/2026** — as duas
> últimas incorporadas nesta rodada.

### Texto 1 — Integridade dos dados, indexação semântica e proveniência documental

| § | Requisito | Onde é respondido |
|:--|:--|:--|
| §1 | Inventário dos formulários, campos, documentos e fluxos | §2.1, §2.2 (111 nós medidos) |
| §1 | «não presuma que as consultas/índices/relacionamentos existem» | §2.5, §2.6, §2.8 (medidos: não existem) |
| §2 | As **seis** operações do «Gerar PO», separando as que acontecem / parcialmente / não existem | **§2.11** (tabela dedicada) |
| §3 | Chave-valor para **todos** os campos (incl. orientação, validação, relação, auxiliares, sem destino, futuros) | §2.4 + §L1 (a chave existe por `id`; o derivado deriva do rótulo) |
| §3 | Os **11** atributos que se precisa conhecer de cada campo (chave, nome, significado, tipo, cardinalidade, dono, origem, validação, relações, uso, versão da definição) | §L1 entregas (a)+(b) — os 11 estão na entrega; a versão da definição em §L1 lacuna (4) |
| §3 | A chave **não** pode depender do rótulo visível | §2.4, §L1 entrega (c) — é o núcleo do defeito medido |
| §3 | Distinguir valor **informado** × **derivado** | §2.7 (o envelope já tem `origem`/`respondente`/`nota`) + §L1 lacuna (5) |
| §4 | As **cinco** camadas de indexação, distintas e não equivalentes | §2.6, §2.10 («NÃO EXISTE»), §L4 |
| §4 | Não criar índice indiscriminado | §L4 entrega (d) («o que **não** é indexado, e por quê») |
| §5 | Os **sete** itens que a proveniência deve permitir identificar | §2.7 (inventário do que existe e do que falta) + §L3 |
| §5 | «não presuma que logs técnicos bastam» | §2.7 + §L3 critério (ii) (o documento derivado entra na cobertura da âncora) |
| §5 | Distinguir **planejado** × **realizado**; aula não realizada ≠ evidência | §L3 entrega (d) + §6 regra 2 + §7 (P01 exige os três estados) |
| §5 | Ausência de observação ≠ ausência de aprendizagem | §6 regra 2 (critério verificável no §L6 (ii)) |
| §6 | Imutabilidade do PO publicado; versão anterior não sobrescrita em silêncio | **§3 C3 — RESOLVIDA em 15/10/2026** + §L5 (com o medido: o PO **é** sobrescrito, e a âncora deteta sem preservar) |
| §6 | Registos relacionados à versão que os originou | §3 C4 + §L5 entrega (c) |
| §6 | Identificar operações capazes de sobrescrever dados históricos | §2.7 (as duas políticas) + §L5 |
| §7 | As **onze** relações pedagógicas | §2.5 (quais existem) + **§3 C10 e §7** (intervenção, componente, combinação **não existem**) + §L10 |
| §7 | Relações **explícitas e consultáveis**; não depender de semelhança de texto | §2.4 (marco por texto), §3 C4, §L2, §L4 |
| §7 | Linguagem livre preservada, vinculada a conceito estruturado **mediante confirmação**; não presumir equivalência | §L10 entregas (a) e critério (iv) + §L10 risco (a) |
| §8 | Permissões e **isolamento entre escolas**; consulta agregada respeita limites | **§3 C2** + §L4 risco (c) + §L9 |
| §8 | Dados de menores; a indexação não amplia exposição | §L2 risco (a), §L4 crítica (iv), §6 regra 5 |
| §9 | Os **dez** entregáveis do diagnóstico | **§8 esta tabela** + §2, §3, §4, §5 |
| §9 | «separar claramente existe / parcialmente / não existe / a decidir» | **§2.10** (tabela dedicada) |
| §9 | Recuperar dados «sem depender da memória do professor… ou de interpretações automáticas por IA» | §6 regras 1, 2 e 6 + §L6 critério (iv) |

### Texto 2 — Consultas pedagógicas, cruzamento de dados e organização comercial

| § | Requisito | Onde é respondido |
|:--|:--|:--|
| §1 | Levantamento do que existe; não presumir consultas/índices/comercial | §2.8, §2.9 (medidos: nada) |
| §1 | O dado não perde qualidade/integridade/propriedade pelo plano | §L9 critério (ii)/(iv) + §6 regra 5 |
| §2 | IA com escopo restrito (planos e anamneses) | §6 regra 1 + §L7 entrega (b) |
| §2 | IA **não** é assistente geral nem consulta aos registos | §L7 entrega (c) + §L6 critério (iv) — verificável por máquina |
| §2 | Consultas por **regras determinísticas** | §L6 + §6 regra 1 |
| §2 | Custo associado ao uso efetivo, com limites e acompanhamento | §L7 (o medidor é escrito e **nunca lido** — §2.9) |
| §3 | O sistema **não** decide sobre a aluna | §6 regra 3 + §L6 critério (v) |
| §3 | As **seis** distinções que a consulta deve fazer (isolado, combinação, observado por contexto, sem observação, planejada × realizada, intervenção × resposta) | **§7** (as seis, pergunta a pergunta) — quatro delas dependem de L10 |
| §3 | «ausência de registo ≠ prova de ausência de aprendizagem» | §6 regra 2 + §L6 critério (ii) |
| §4 | Verificar se o dado está disponível e que relações faltam | **§7** (tabela com classe por pergunta) |
| §4 | **T01–T05, P01–P03** | **§7** (as oito, uma a uma) |
| §4 | O catálogo é evolutivo | §L6 entrega (a) + §9 (pendência) |
| §5 | Distribuição 3 / 7 / todas | **§3 C5** — «todas» **decidida** em 18/10/2026 (fotografia da data de vigência); a repartição é **consequência** do catálogo fechado (C5b) |
| §5 | A diferença de plano **não** reduz o dado | §L9 critério (ii)/(iv) + §6 regra 5 |
| §5 | «quais consultas podem ser implementadas com o modelo atual…» | **§7** (a classificação SIMPLES/CRUZAMENTO/VOCABULÁRIO faz exactamente isto) |
| §6 | Hora técnica R$ 120,00; orçamento; escopo aprovado; entrega restrita | §L8 entrega (d) + §3 C8 (os valores **não** estão no repositório) |
| §6 | Classificação da demanda (disponível / variação / nova) e destinação | §L8 entrega (d) |
| §6 | Reaproveitar não expõe os dados de quem financiou | §6 regra 5 + §L8 risco (c) |
| §7 | Básico/Intermediário/Avançado: professores, modalidades, consultas, tokens | §L9 + **§3 C10** (a «modalidade» não existe como entidade) |
| §7 | «tokens ≠ consultas»; consulta determinística não consome IA | §L7 + §L6 critério (iv) |
| §8 | Adicional R$ 49,90 + 20% **sobre a base do período** | §L8 entrega (c) + critério (i) |
| §8 | «não aplicar o acréscimo sempre sobre o preço mensal» | §L8 critério (i) (a tabela de casos cobre os quatro períodos) |
| §8 | Preço exibido = calculado = cobrado | §L8 critério (ii) + §2.9 (não existe) |
| §9 | Os valores de referência e os descontos | §3 C8 + §L8 (declarados no documento, **não** no código) |
| §9 | Identificar onde preços/limites/adicionais estão definidos; duplicação; fonte consistente | §2.9 + §L8 entrega (a) e critério (iii) |
| §10 | Os **treze** entregáveis desta frente | **§8 esta tabela** + §2.8, §3, §4, §5, §7 |
| §10 | «separar o que existe / parcialmente / não existe / depende de decisão» | **§2.10** |

### A estratégia comercial de 16/10/2026 — onde cada item é respondido

| § | O que a estratégia pede | Onde é respondido |
|:--|:--|:--|
| §1 | Três meses gratuitos do Básico, **sem cartão** e **sem compromisso**; **não** há cobrança automática no fim | **§L12**, entregas (a) e (c) · critérios (i) e (ii) |
| §1 | Modelo por **Pix com conciliação manual**; a InfinitePay como **alternativa**, não dependência | **§L11** («Mudança de modelo», 16/10/2026) + §L11 entregas (d) e (f) |
| §2 | Separar a **rota administrativa privada** da **rota pública** | **§3 C13** (em que instalação cada uma vive) + §L11 E2 · **§3 C11-1** (a rota pública **não existe** hoje) |
| §2 | A rota pública **não** expõe função administrativa nem dá acesso a dado comercial de outra escola | §L11 E2 (critério) + §6 regra 5 + **§3 C2** (isolamento) |
| §3 | Identificação **automática** da escola, sem lista pública de escolas | **§3 C13** — e a evidência de que o mecanismo **já existe** (`ESCOLA_SLUG` + `identidadeOk`, `producao.js:58`; `escolaDe`, `bastidores.js:97`) + §L11 E2 |
| §3 | Se a identidade **não** for segura, **interromper** a solicitação em vez de presumir a escola | §L11 E2 critério + §L12 J2 critério — **e** o precedente medido: a ponte já responde **500 com o erro nomeado** em vez de seguir (C13) |
| §4 | Os **oito campos** da solicitação de contratação | §L11 entregas (e) e (f) + **§3 C11** (onde o estado vive — precede o modelo) |
| §4 | E-mail administrativo, que **não** altera estado comercial por si só | §L12 J4 + critério (x) · **canal inexistente, medido** (§2.9) |
| §5 | Instruções de cobrança e, quando disponível, QR e Pix copia e cola | §L11 entrega (d) — a interface, com o provedor **opcional** |
| §5 | **Não** presumir a API do Nubank | §L12 dependências («o canal» e a API) — declarado **não verificado** |
| §5 | Comprovante do usuário **não** é confirmação definitiva | §L11 «Mudança de modelo» + §L12 critério (x) |
| §6 | **2 h** para pagar; **48 h** de conciliação; **não** bloquear durante a conferência | **§3 C12** e **§3 C14** (o marco das 48 h **não** é decidido por dedução) · §L12 J5 |
| §6 | Conjunto de evidências; o nome do pagador **não** decide sozinho | §L11 entregas (d)/(f) + §L12 J1 (o estado `solicitou`) |
| §7 | O fim dos prazos **não** é inadimplência nem exclusão automática | **§3 C12** (pergunta 1) · §L12 critério (ii) |
| §7 | O administrador decide, e **toda** mudança fica registada | §L11 entrega (f) + §L12 J1 · **papel inexistente, medido** (§L12 situação atual) |
| §8 | Período gratuito × assinatura paga, com tolerância e regularização | **§3 C12** (as quatro durações) + §L12 J1 e J5 |
| §8 | **Localizar e analisar** a «regra dos 30 dias» antes de mexer | **§2.9** (varredura: **não existe**) + **§3 C12** (as três perguntas) |
| §9 | Secção permanente **«Planos, Pagamentos e Condições»** no menu | §L12 entrega (b) — **e** é alteração de navegação: `CONGELAMENTO.md` exige motivo declarado **quando se implementar** |
| §9 | Recursos superiores **visíveis e bloqueados** | §L12 critérios (iii) e (iv) |
| §9 | O **motor** valida o plano, não a interface | **§L9** critérios (i)–(v) — já escrito, e L12 apenas aponta |
| §10 | Comunicação **não intrusiva**; avaliação **separada** da oferta; aviso antecipado do fim | §L12 «A comunicação, como proposta» + critérios (v)–(vii) |
| §10 | A cadência (1.º · 7.º · 14.º · últimos 15 dias) como **proposta ajustável** | §L12 «A comunicação, como proposta» — registada **como** proposta, não como regra |
| §11 | Auditar as decisões existentes e **não** resolver contradições em silêncio | **§3 C12, C13, C14** (as três que a conferência encontrou) · este §8 · §9 |
| §12 | Só o planeamento; resumo das alterações e lista das dúvidas | este documento — e **§9** (o que não se decidiu) |

### A atualização da identidade visual de 16/10/2026 — onde cada item é respondido

O texto desta rodada não é uma estratégia: é a **documentação de um estudo de forma** e o
**registo de uma funcionalidade futura**. A matriz é dele.

| § | O que foi pedido | Onde é respondido |
|:--|:--|:--|
| §1 | Inspecionar antes de editar; confirmar nomes e caminhos reais; não criar documento duplicado | **`IDENTIDADE-VISUAL.md`** — o documento **já existia** e foi **atualizado**, não duplicado. Os caminhos foram medidos: a fonte única é `tools/templates/ciclo.css`, o validador é `tools/check-identidade.js`, o leitor é `tools/lib-tokens.js` |
| §1 | Preservar as decisões técnicas não substituídas | **`IDENTIDADE-VISUAL.md`**, os tokens · §L13 critério **(i)** (a vigente **não** muda de valor) |
| §2 | A paleta bordô e dourado **continua** a identidade vigente; não declarar as seis como aprovadas | **`IDENTIDADE-VISUAL.md`**, o banner de 16/10/2026 e «O catálogo planejado» · **§L13**, o quadro «documentação concluída × funcionalidade implementada» |
| §2 | Registar as seis direções, cada uma clara e noturna, para avaliação futura | **`IDENTIDADE-VISUAL.md`**, «O catálogo planejado» · §L13 entregas (a) e (g) |
| §2 | As imagens são **estudos**, e o que nelas é ilegível não é especificação | **`IDENTIDADE-VISUAL.md`**, o aviso «As imagens são estudos, não especificação» |
| §3 | As seis famílias **nomeadas**, com carácter, provisórias | **`IDENTIDADE-VISUAL.md`**, a tabela das seis famílias |
| §3 | A lista das **doze** opções, na ordem do catálogo | **`IDENTIDADE-VISUAL.md`**, a lista · §L13 entrega (c) e critério (ii) |
| §3 | **Não** inventar hex a partir das imagens | **`IDENTIDADE-VISUAL.md`** (nenhum hex foi escrito) · §L13 entrega (a) e etapa **V1** |
| §4 | A funcionalidade futura: menu, campo, fluxo de cinco passos, aplicação global | **`IDENTIDADE-VISUAL.md`**, «A funcionalidade futura» · §L13 entregas (b)–(d) |
| §4 | Escopo **global**, não por página ou componente | **`IDENTIDADE-VISUAL.md`** (o corpo do `ciclo.css` é 100% tokens — 66 `var(--…)`, zero hex) · §L13 critério (v) |
| §4 | Respeitar a arquitetura de autenticação, persistência e escopo **já existente** | **§3 C15** — medido: o portão da Produção autentica **um segredo**, não uma pessoa, e por isso **não há usuário** onde pendurar a preferência. **É esta medição que sustentou a decisão de 18/10/2026:** sem usuário, a preferência é da instalação |
| §4 | **Não presumir** que a preferência vale para todos; confirmar contra o modelo de acesso e registar como pendente se não estiver definido | **§3 C15** — os três caminhos foram comparados contra o modelo medido, e a escolha foi **decidida em 18/10/2026: a escola** · **§L13 V0 fechada** |
| §4 | A preferência persiste entre sessões, sem escolher o mecanismo antes de inspecionar | **`IDENTIDADE-VISUAL.md`**, «Onde a preferência é guardada» (KV × navegador, o `sessionStorage` não serve) · §L13 entrega (e) |
| §4 | A troca **não** altera dado pedagógico, registro, versão de plano, permissão nem regra de negócio | **`IDENTIDADE-VISUAL.md`**, «O que a troca NÃO pode tocar» · §L13 critério (viii) |
| §5 | Os **onze** requisitos de implementação, sem implementar | **`IDENTIDADE-VISUAL.md`**, «Requisitos registados» · §L13 entregas e critérios |
| §5 | A escolha **não** pode depender só de `prefers-color-scheme` | **`IDENTIDADE-VISUAL.md`** (a escolha é explícita; o SO sugere, no máximo, o inicial) · §L13 critério (vii) |
| §6 | Preservar o WCAG 2.1 AA (4,5:1 e 3,0:1) | **`IDENTIDADE-VISUAL.md`**, «O critério é medido» e «Acessibilidade» · §L13 critério (iii) |
| §6 | Validar **cada** combinação contra os **fundos reais**; os semânticos mantêm o significado | **`IDENTIDADE-VISUAL.md`**, «Acessibilidade — o critério não muda, a superfície cresce» · §L13 critérios (iii) e (iv) |
| §6 | O catálogo e as regras de contraste **integram** os validadores existentes, sem cópias divergentes | **`IDENTIDADE-VISUAL.md`** (a tabela `PARES` é o lugar) · §L13 entrega (f) e etapa **V2** |
| §7 | Registar no planeamento: objetivo, escopo, dependências, critérios, pendências | **§L13** inteira · **§5** (camada 6) · **§9** |
| §7 | Distinguir documentação concluída de funcionalidade implementada | **§L13**, o quadro do topo · **`IDENTIDADE-VISUAL.md`**, o banner e «Não implementa o que planeja» |
| §7 | Não alterar a ordem de prioridades sem justificativa | **§4** e **§L13 «Prioridade»** — a L13 entra em **P3** e **não reordena nada**; o motivo está declarado |
| §7 | Não marcar como concluída etapa de código não executada | **§L13** — V0 a V5 estão **todas** por fazer, e a frente diz isso por palavras |
| §7 | Registar no handoff: a atualização, que não foi implementado, os arquivos alterados e as decisões abertas | `REGISTRO.md`, entrada de **16/10/2026**, que o `HANDOFF.md` **extrai** (é gerado) — com o bloco «O que ainda não está feito» |
| §7 | Entrada datada no registo cronológico de decisões, no formato já usado | **`REGISTRO.md`**, `## 16/10/2026 — …` |
| §8 | Os sete critérios de conclusão | **§9** (as pendências) e o resumo da entrega |

### O monitor de 17/11/2026 — onde cada pergunta dela é respondida

Não vem dos dois textos: é **pedido do dono do produto**, e é registado para que o painel não seja
confundido com um relatório de vaidade.

| O que ela pediu | Onde é respondido |
|:--|:--|
| Medir o Resend, que agora envia e-mails | **§L9d** — as duas cotas (3.000/mês **e** 100/dia), e por que a diária chega primeiro |
| «Cada processo quando ele ocorre» | **§L9d** e o painel: o resumo do GitHub é por **workflow**, com a última ocorrência e o custo dela |
| «O quanto ele gastou» | **§L9c** (a conta dos minutos facturados) e **§L9d** (o correio pedido ao provedor) |
| «Quanto falta para o teto, qual é a capacidade total» | **§L9c** (GitHub) · **§L9d** (Resend e Cloudflare), no painel e não numa folha |
| Cloudflare com «ocupação de espaços, os workers e o KV» | **§L9d** — a ocupação MEDE-SE; as operações por dia não, e o painel diz porquê |
| «A receita, quanto é faturado» | **§L9d** — do mesmo livro do Financeiro (`$L8`), com os descontos contados uma vez |
| «Qual é o impacto na minha receita» ao mudar de plano | **§L9d** — a escada dos cinco degraus e a coluna da fracção da receita |

### A matriz de capacidade de 10/11/2026 — onde cada item é respondido

Não vem de nenhum dos dois textos: é **decisão do dono do produto**, tomada a 10/11/2026, e é
registada aqui para que a **assinatura** e a **capacidade** não voltem a ser confundidas.

| O que a matriz decide | Onde é respondido |
|:--|:--|
| A assinatura define **funcionalidade**, e só isso | **§L9a** · [PLANO-PERGUNTAS](./PLANO-PERGUNTAS-DA-PROVENIENCIA.md) §5.5 (**inalterado**: 9 · 7 · 14 · 46) |
| A capacidade (**professores × alunos**) é eixo **ortogonal**, cobrado por lote | **§L9b** — a regra `3× a quantidade por 5/3 do preço`, −44% por unidade |
| O lote é **recorrente**: a mensalidade é `assinatura + Σ lotes` | **§L8** entrega (c) e critério (v) · **§2.9** |
| A escada `69,90 · 99,90 · 139,90` com capacidade `1/10 · 3/40 · 6/90` — e o preço por unidade **cai a cada degrau** (−59% · −35%), sem ser constante | **§L8** («A escada, decidida…») · critério (vi) · **§3 C23** |
| A trava é **do motor**, e a recusa tem **dois remédios** | **§L9b** · a estratégia §9, já citada em §L12 |
| A capacidade chama-se **piso** (o que a escola contrata, «a partir de»), e tem um **teto** derivado do degrau de cima | **§L9c** (16/11/2026) — `comercial.tetoDoPlano` |
| A capacidade **não** limita leitura nem exportação | **§L9b** («O que esta frente NÃO faz») · [PLANO-INDICES](./PLANO-INDICES.md) §6.5 · [PLANO-PERGUNTAS](./PLANO-PERGUNTAS-DA-PROVENIENCIA.md) §5.6 |
| Onde vive a verdade da capacidade | **§L9b** («O lugar da verdade»): `escola/<slug>/indice.json → estado.plano` — **nunca** `professores/<slug>/perfil.json` |
| A régua dos 20% por professor adicional **deixa de existir** | **§L8** risco (c) — mudança comercial **declarada** |
| A aresta dos 30 alunos **fica declarada**, sem terceiro lote | **§L9b** · **§3 C23** |
| O que a decisão custou, e o que fica em aberto | **§3 C23** — o Intermediário passa a ser o mais vendido (7 de 15 perfis) **e a escada perde R$ 490/mês** nos quinze perfis medidos |

### O aditivo de 17/11/2026 — o que ele fixa, e onde

| O que o aditivo decide | Onde |
|:--|:--|
| A unidade comercial é a **aula processada** — ensaios, oficinas e actividades extraordinárias contam igual, sábado incluído | **§ADITIVO §1** · **§L9f** inteiro |
| Uma aula = **um minuto facturado** (1 job), e é isso que a franquia mede | **§L9f** pontos 1–2 (medido na fatura) |
| **Franquias** de 100 / 300 / 800 aulas/mês, a quatro semanas por mês | **§ADITIVO §3** (proposta) · **§L9f** ponto 7 |
| Renovação **mensal e não cumulativa**; downgrade sem apagar dados | **§ADITIVO §4** |
| **Professores e alunos** deixam de ser limite comercial exposto — e continuam custo interno medido | **§ADITIVO §2** · muda o **§L9b** e o **§L9c** |
| Extensões de **+20 / +50 / +100** aulas/mês, recorrentes | **§ADITIVO §5** |
| **O preço da aula da extensão é maior do que o preço da aula de qualquer plano** — e por isso há um ponto de viragem onde migrar é melhor | **§L9f** ponto 9 (a regra corrigida por ela) · critérios (xxxii)–(xxxiii) |
| A proposta de preço da extensão: **R$ 0,50/aula** = R$ 10 / R$ 25 / R$ 50 | **§L9f** ponto 9 — migra aos **160** e aos **380** aulas |
| O consumo da escola **no tamanho máximo** | **§3 C24** (110/mês, resolvida) e **§3 C25** (440/mês — resolvida a 17/11/2026, prudência) |
| O que **não** se sabe ainda: o evento técnico que debita uma unidade, e o custo do cadastro | **§ADITIVO §6–7** — a instrumentação é obra, não mapa |

### A auditoria de 17/11/2026 — as cinco perguntas, e onde cada uma é respondida

| A pergunta | Onde é respondida | Com que número |
|:--|:--|:--|
| Quantos **minutos facturados por processamento** | **§L9f** ponto 2 | lançar uma aula = **1 min** (1 job, 14 s) · publicar = **1 min** · gerar o pacote = **2 min** · habilitar escola = **1 min** (máx 23) |
| Quantos **processamentos por dia** | **§L9f** pontos 3–5 | 285 pushes em 10 dias = **28,5/dia** no regime antigo; **44,4 min/dia** no modelo de hoje |
| Quantos **minutos por mês** num cenário real | **§L9f** ponto 6 | **1.332 min = 67% da cota** (o modelo antigo projectava **3.852 = 193%**) |
| **Capacidade** disponível para novas escolas | **§L9f** ponto 7 | **1.478 aulas/mês** depois de 522 min de engenharia — 14 Básico / 4 Intermediário / 1 Avançado **no teto**, e 36 / 12 / 4 **a 40% de uso** |
| **Em que momento** migrar para plano pago | **§L9f** ponto 8 | a **projecção acima de 2.000 min** — não o crédito gasto; e o gatilho é **disponibilidade**, não preço |
| O que **fundamenta** a conta | **§L9f** ponto 1 | o modelo `jobs × ⌈s/60⌉` reproduz a fatura em **+3,5%** (dez linhas diárias); `timing.billable` vem **0** |
| O **dimensionamento** das extensões (+20 / +50 / +100) | **§L9f** ponto 9 | a janela **(R$ 0,333 ; R$ 0,699)** e a proposta a **R$ 0,50/aula** = R$ 10 / R$ 25 / R$ 50; migra aos **160** e aos **380** aulas |
| A contradição que a aritmética achou | **§3 C24** — **resolvida**: as 5/dia são de uma escola **no tamanho máximo**, e o Básico lança ~13/mês | e **C25**, aberta por essa resposta e **resolvida no mesmo dia**: **440 aulas/mês** na escola máxima, por prudência |

### O que os textos exigem e **ainda não tem resposta** — declarado

1. **A definição de «contexto», «componente», «intervenção» e «resposta observada»** (§3 C10) —
   é decisão de conteúdo, e sem ela o §7 mostra quatro perguntas bloqueadas. **Não a escrevi**: o
   texto 1 §7 proíbe presumir equivalência entre tradições, e definir «combinação» por analogia
   com o RAD seria fazê-lo.
2. **A especificação completa de cada consulta** (entradas, filtros, agrupamentos, saídas) —
   depende de (1) e dos ids de L1/L2; a **classe** de cada uma já está no §7.
3. **Quais consultas em cada plano** (§3 C5b) — decisão comercial, que **depende do catálogo
   fechado**; o texto 2 já a marcava como «a validar», e a grade de cobertura está em
   [PLANO-PERGUNTAS-DA-PROVENIENCIA.md](./PLANO-PERGUNTAS-DA-PROVENIENCIA.md) §4.9.
4. **Onde a habilitação do plano vive** (o `ESCOLA.conf` que o andaime promete) — depende de B3 e
   de C2.

---

## 9. O que este documento **não** decidiu

- **Não escolheu** as interpretações das contradições C1–C18 (§3); registou-as. **Exceção: C3**,
  resolvida em **15/10/2026** por decisão do dono do produto («o PO/plano publicado passa a ter
  versão explícita que o lançamento referencia») — e o **desenho** que a realiza (**S1–S4**) foi
  proposto por este documento e **aprovado no mesmo dia** (§3 C3, §L5). Propô-lo e aprová-lo não o
  implementa: o mapa continua a não ter código.
- **Não deixou por decidir** o que a frente L5 precisava: o **desenho está completo** em 15/10/2026
  — **C3** decidida, **S1–S4** aprovadas, **S5–S7** decididas (número sequencial · reancorar na
  hora · mostrar discreto e somente-leitura). O que falta é a **obra**, não a decisão.
- **Não definiu** «contexto», «componente», «intervenção docente» nem «resposta observada»
  (§3 C10, §L10) — é decisão de **conteúdo**, e o texto 1 §7 proíbe presumir equivalência entre
  tradições. É a razão pela qual quatro das oito perguntas ficam bloqueadas (§7).
- **Não inventou** valores comerciais, nem regras de cobrança, nem quais consultas vão em cada
  plano (§2.9, C5b). **Exceção, a 10/11/2026**: a **escada** (69,90 · 99,90 · 139,90) e a **matriz
  de capacidade** (lotes de professores e de alunos, recorrentes) são **decisão do dono do
  produto**, com piso declarado de R$ 69,90 — e entram aqui como **dado a implementar**, não como
  invenção deste documento. O **tamanho da capacidade incluída em cada degrau** — a pergunta que
  este documento tinha deixado aberta — foi decidido no mesmo dia: `1 prof/10 alunos · 3/40 ·
  6/90`, com a tabela dos quinze perfis a prová-lo (§3 C23). O que continua **não** decidido, e é
  decisão de negócio, é o **preço do degrau de alunos acima de 30** e a **cobrança real**.
- **Não decidiu o preço das extensões** *(17/11/2026)*. A auditoria (§L9f ponto 9) fixa a **janela**
  que a regra dela impõe — **R$ 0,333 a R$ 0,699 por aula**, porque abaixo de R$ 0,333 a extensão
  seria mais barata do que a aula do plano de cima e ninguém migraria, e acima de R$ 0,699 seria mais
  cara do que a aula do próprio plano — e propõe **R$ 0,50/aula**, que dá **R$ 10 / R$ 25 / R$ 50**
  nos três tamanhos do aditivo e põe a migração aos **160** e aos **380** aulas. A **proposta** está
  medida; a **decisão** é dela. O critério que eu tinha usado («o bilhete mínimo que a conciliação
  manual justifica») **morreu**: a extensão soma-se à franquia no **mesmo Pix mensal**, logo não
  acrescenta uma linha a conciliar — o que sobra é o arredondamento, e é por aí que a proposta foi
  escolhida.
- **Decidiu quanto gasta a escola no tamanho máximo** *(17/11/2026)* — **C25, resolvida**: **440
  aulas/mês**, que é a leitura **conservadora** («a gente tem que contar com a capacidade menor, para
  a gente ser prudente»), e portanto **3 escolas** na cota gratuita e não 13. O número real não se
  deriva hoje porque depende de um modelo de negócio da escola que ainda não existe — «se ela vai
  pagar percentual para o professor ou se ela vai pagar por hora aula».
- **Não alterou** nenhum arquivo de produto, nenhuma fonte de ciclo, nem o KV (a leitura foi
  somente leitura) — e **não implementou** a versão explícita decidida em C3: esta fase é
  diagnóstico e planeamento, e as três medidas que delimitam a implementação foram feitas em
  **cópia de bancada**, descartada depois.
- **Não escreveu** o dicionário dos 111 campos, o mapa de relações, o vocabulário do domínio nem
  a especificação completa de cada consulta — descreveu-os como entregas de L1, L4, L10 e L6; a
  **classe** de cada uma das oito perguntas está no §7.
- **Não confirmou** o subtítulo descritivo («Lastro — Sistema de Memória e Observabilidade
  Pedagógica em Dança») como denominação oficial: é a **proposta** declarada.
- **Não corrigiu** `FRENTES.md` (contagens de L4, frase de B5) — o que foi medido está em §2.2 e
  C9, para o próximo elo decidir se vale a correção datada.
- **Não decidiu a ordem** entre L10 e L6 (§3 C10): acrescentar o vocabulário do domínio antes de
  construir o catálogo, ou construir as três consultas de **[CRUZAMENTO]** primeiro e deixar as
  quatro de **[VOCABULÁRIO]** para depois.
- **Não confirmou** — e **não presumiu** — nenhuma capacidade da porta paga além do que a
  documentação do provedor efectivamente diz. Sandbox, gestão de assinaturas por API, recorrência
  por Pix, taxa do produto de API e verificação de autenticidade do webhook ficam **declarados como
  pendentes**, item por item, na matriz de **L11** (§4) — com a distinção explícita entre o que
  está **documentado**, o que está **parcialmente** documentado e o que **não** está. **Saiu desta
  lista, em 15/10/2026, a unidade de `amount`**: a documentação diz, com estas palavras, que «o
  valor do produto deve ser colocado em centavos». A frente **não escolheu** provedor: registou a
  **InfinitePay como a em avaliação** — e registou, como **facto medido** e não como suposição, que
  a API de cobrança **não** documenta nem exige credencial além do `handle` (§L11, «A credencial»),
  o que passou a obrigar a tratá-lo como **segredo operacional**.
- **Não decidiu onde vive o estado comercial** de L11 (§3 **C11**): KV, Git ou D1. A decisão é de
  **arquitetura** e **precede** o modelo de estados — e é a razão pela qual a primeira etapa de
  L11 (**E0**) não tem código.
- **Não construiu o lado público da porta** — registou que ele **não existe** (§3 C11-1): a raiz
  inteira está atrás de um só portão, e por isso L11 começa por **separar** o público do
  administrativo, em vez de «ampliar» um fluxo que não há.
- **Não escolheu** quem dispara a cobrança do mês seguinte (o Cron do Lastro, com um link novo por
  período, ou a recorrência do App — que devolveria a gestão à mão de alguém) nem a política de
  inadimplência, tolerância, suspensão, cancelamento ou devolução. São decisões **comerciais e de
  operação**.
- **Não tratou** parcelamento de cartão como assinatura — a regra veio do rascunho do dono do
  produto e fica preservada: se o cartão entrar, entra como **assinatura recorrente**, nunca como
  compra parcelada apresentada ao cliente como mensalidade.
- **Não implementou nada de L11.** A frente é plano — **E0 a E8** —, e nenhum arquivo de produto
  foi alterado para escrevê-la; o que se mediu foi lido, não mudado.

### O que a incorporação de 16/10/2026 não decidiu — as perguntas que são do dono do produto

A estratégia pediu, por palavras próprias, que as contradições **não** fossem resolvidas em
silêncio e que as dúvidas fossem apresentadas **em separado**. Ficaram **cinco**, agrupadas em
**três** contradições (C12, C13, C14), e nenhuma delas tem resposta dedutível do repositório:

1. **A «regra dos 30 dias» existe em algum lugar, ou é para criar?** Não foi encontrada em
   varredura nenhuma (§2.9) e **não é sinónimo** do expurgo de 3 meses — suspender e apagar são
   coisas diferentes, e só a segunda tem código. **C12, pergunta 1.** Sem resposta, a L12 não tem
   como dar critério de aceite a «suspender».
2. **Os 3 meses de oferta e os 3 meses de carência do expurgo são o mesmo prazo?** Convergi-los é
   decisão declarada; hoje são dois números iguais com significados distintos. **C12, pergunta 2.**
3. **O que a suspensão bloqueia, exactamente?** A estratégia quer «as operações não autorizadas» —
   que é **mais estreito** que o `ESCOLA_HABILITADA = 'nao'` de hoje, o qual devolve **503 em
   tudo**, inclusive na página de pagamento, e por isso **impediria a escola de pagar**. **C12,
   pergunta 3.**
4. **Em que instalação vive a página de planos e pagamentos — no Worker da escola ou na raiz?** A
   única identificação de escola que existe é `ESCOLA_SLUG`, e ela **só existe no Worker da
   escola**; na raiz não há escola a identificar. A convergência proposta (a raiz **apresenta** a
   oferta, a instalação da escola **contrata**) não foi decidida. **C13.**
5. **As 48 h de conciliação começam quando?** Da criação (a), do fim das 2 h (b) ou do aviso do
   usuário (c — o candidato que a estratégia **não** pode querer)? Os três produzem sistemas
   diferentes. **C14.** Não decidido — por instrução expressa.

E duas que são dependência **externa**, e por isso não dependem de decisão de arquitetura, mas de
compra:

6. **O canal de mensagem.** Os avisos desta frente (boas-vindas, 7.º dia, 14.º dia, últimos 15
   dias) e o e-mail administrativo de L11 §4 não têm **onde sair**: não há envio de e-mail em
   `motor/` nem em `tools/` (varredura: zero). É serviço novo, com custo, e não está escolhido.
   Enquanto não houver canal, o único aviso honesto é **dentro do sistema** — e alcança só quem
   entra.
7. **A API do provedor de Pix.** A estratégia manda **não presumir** que a API do Nubank é
   acessível. Nada foi presumido: a documentação da InfinitePay continua a ser a única consultada,
   com as suas capacidades declaradas **item por item como pendentes** em §L11, e a conciliação
   fica **manual** até haver resposta. Isto **não** é uma pergunta para responder agora — é o que
   mantém a primeira versão livre de dependência do provedor.

E uma que **não** é pergunta, é aviso de escopo, para quando a L12 for implementada: a secção
permanente **«Planos, Pagamentos e Condições»** acrescenta um item ao **menu** do topo, que é
gerado por `tools/criar-escola.sh` (`gerar_nav_zero`) e descrito em `CONGELAMENTO.md` — a mudança
de navegação exige **motivo declarado + entrada no `REGISTRO.md` + commit próprio**, como qualquer
alteração àquela lista de arquivos. **Não** foi antecipada nesta rodada: o documento é planeamento,
e o `CONGELAMENTO.md` já cobre a hipótese sem precisar de emenda nova.

### O que o registo da identidade visual *(16/10/2026)* não decidiu

Esta rodada é **documental**, e o que ela **não** decidiu é o que a mantém honesta. Nada disto tem
resposta dedutível do repositório:

1. **De quem é a preferência de aparência — da escola, do usuário ou do navegador?** (**C15**) É a
   pergunta que **precede** o desenho: é ela que decide se há um campo novo no dado da escola e
   quem é a chave. **Medido:** o portão da Produção autentica **um segredo por escola**, não uma
   pessoa — logo **não há usuário** onde pendurar a preferência hoje. A tarefa manda **não
   presumir** que ela vale para todos, e a presunção é justamente o que o modelo não autoriza.
   **RESPONDIDA em 18/10/2026, pelo dono do produto: a preferência é DA ESCOLA.** A pergunta que
   resta não é «de quem», é «quem, dentro da escola» — e essa é a **C17**.
2. **O mecanismo de aplicação — no navegador ou no servidor?** O primeiro funciona em página
   estática e não exige regerar pacote; o segundo viaja entre dispositivos e cria um campo «de
   alguém». A decisão arrasta os **leitores da fonte**: `lib-tokens.js` e `check-identidade.js`
   assumem **um só** `:root`, e doze paletas exigem que os dois saibam **qual** ler.
   **RESPONDIDO em 18/10/2026: o servidor** — é a consequência de a preferência ser da escola.
3. **Os hex das doze combinações não existem.** Foram registados **nomes e carácter**, e
   deliberadamente **nenhum valor** — as imagens de referência são **estudo**, não especificação.
   **Confirma-se em 18/10/2026:** a decisão da C15 foi sobre **quem escolhe**, não sobre **quais
   são**. Os valores continuam por especificar e por medir (V1), e nenhum foi inventado.
   Especificar e **medir** cada combinação é a etapa **V1**, e ela não tem valor por dedução.
4. **Qual paleta o PDF e o deck passam a usar.** O deck **declara** os tokens e o validador confere
   se batem com a fonte; o PDF recebe o `\definecolor` **injetado** por `lib-tokens.js`. Com doze
   paletas, «a vigente» é a resposta **provável** e continua a ser **decisão**.
5. **Nada foi implementado.** Não há paleta nova no `ciclo.css`, não há item de menu «Identidade
   visual», não há campo «Paleta de cores», não há persistência e **não houve regeração de pacote**.
   O quadro de §L13 diz isto por palavras: o **contrato** está documentado e em vigor desde
   25/09/2026, o **catálogo** está documentado em 16/10/2026, a **funcionalidade não existe**.
6. **A identidade vigente não foi promovida nem rebaixada.** O sistema continua a ser o de **bordô
   e ouro**; as seis famílias são **estudo**, elegíveis e não eleitas. Nenhum valor de token mudou.

E uma nota de escopo, para quando a L13 for implementada: a entrada de menu **«Identidade visual»**
acrescenta um item ao painel administrativo, e `CONGELAMENTO.md` **já** lista «alterar a estrutura
de menu ou navegação» como exigindo motivo declarado — além de `tools/templates/ciclo.css`,
`tools/lib-tokens.js` e `tools/check-identidade.js`, que são **infraestrutura congelada**. A
implementação é **commit próprio com motivo escrito**, e **não** foi antecipada nesta rodada.

### O que a incorporação de 16/10/2026 *(a cobrança Pix por arquivo)* não decidiu

Esta rodada é **proposta operacional**, e o que ela **não** decidiu é o que a mantém honesta. Nada
disto tem resposta dedutível do repositório:

1. **Qual é o formato do material que o banco gera.** **Não inventado.** Antes de definir a
   entrada, é preciso **inspecionar um exemplo real** — sem dados bancários sensíveis — para saber
   se o banco devolve HTML, PDF, imagem, o texto do Pix copia e cola, um arquivo estruturado ou uma
   combinação. E **não** se presume que o QR Code isolado carregue os dados comerciais do
   destinatário: a identidade vem da **descrição** e do registro.
2. **Onde vive o material de cobrança, e o que dele é público** (**C16**). O material do banco não
   é o estado comercial — e por isso a decisão é **distinta** da **C11**. As duas alternativas (o
   GitHub, versionado, e o Worker/Cloudflare, operacional) estão registadas e **nenhuma escolhida**.
3. **Qual mecanismo é a fonte de verdade do estado de pagamento.** É a pergunta da **C11** — KV, Git
   ou D1 —, e a proposta **não** a responde nem cria um **segundo** controle de pagamentos: os
   campos e os estados têm de ser compatibilizados com o modelo que a L11 já define.
4. **Quais campos e estados do modelo comercial bastam.** **Não se assume** que o estado de
   pagamento que existe hoje já tenha todos os campos necessários (data de emissão, plano ou
   finalidade, data de confirmação, rastro da confirmação). A compatibilização com a L11 é
   **trabalho de desenho**, não um fato consumado.
5. **O formato dos arquivos e o padrão de nomes.** A estrutura conceitual (destinatário ·
   identificador · data · plano · material · estado · confirmação) é **proposta**, e **não** fixa
   caminho, extensão nem formato: os padrões do repositório (sufixo da escola, um arquivo por
   artefato, saídas geradas fora do Git) têm de ser **verificados** antes.
6. **Se a ferramenta local será construída, e quando.** Ela é registada como **possibilidade
   futura**, com dez passos — e **não** tem especificação nem implementação. A estimativa de
   «≈ 2 minutos por cliente» é **hipótese do proprietário**, não desempenho medido.
7. **O que do material se preserva e o que se descarta.** A política de retenção do material
   bancário (o que fica, por quanto tempo, o que é descartado) **precede** a implementação — e não
   se deduz do repositório.
8. **Nada foi implementado.** Não há código, não há arquivo de cobrança criado, não há cobrança real
   publicada, e o Worker, o KV e o *deploy* **não** foram tocados. A conciliação manual **não** foi
   substituída por confirmação automática: quem confirma continua a ser uma **pessoa**, olhando o
   extrato.

### O que a avaliação de 16/10/2026 *(as lacunas de fundação)* não decidiu

Três ausências que o documento **media** e **não** elevava a decisão — a avaliação do dono do produto
nomeou-as. Nenhuma tem resposta dedutível do repositório:

1. **Quem é o «administrador» do Sistema Lastro** (**C17**). A L11 (a confirmação de pagamento) e a
   L12 (o e-mail administrativo) invocam um papel que **não existe**: o que existe são duas senhas de
   escopos diferentes — a direção da escola (`senhaDaEscolaOk`) e o dono da plataforma (`SENHA_RAIZ`)
   —, e nenhuma nomeia uma pessoa. É decisão de **acesso** — e **precede** as duas frentes. Os três
   candidatos estão na **C17**, e **nenhum** escolhido.
2. **`pagante` — dois significados** (**C18**). A trava de expurgo do andaime (§2.9) e o estado
   comercial da L12 partilham a palavra. **Renomear** um deles e **definir** o que faz uma escola ser
   `pagante` (**plano activo** × **já pagou**) são decisões distintas — e a segunda decide o estado
   `expirado-sem-contratar`. **Nada foi renomeado.**
3. **A natureza da L13 — *A × B*** (**C15**, quarta dimensão). A identidade é **escolha de quem já é
   usuário** (*A*) ou **instrumento de aquisição** (*B*)? Se for escolhida **na contratação**, a
   preferência é **da escola** e a C15 encolhe — mas **não** se elimina (mudar depois reabre «de
   quem», porque o acesso não identifica pessoa). É **decisão de produto**, **precede a V0**, e
   reordena-a: primeiro *quando*, depois *de quem*.
   **Nota de 18/10/2026:** o «de quem» foi decidido — **a escola** —, e a previsão desta entrada
   cumpriu-se ao contrário do que ela temia: escolher a escola **não** eliminou a pergunta pelo
   *quando*, mas **deslocou-a**. As duas pontas (*A* e *B*) terminam na escola; o que muda é **onde
   o valor mora** — no provisionamento (território de **C11/C16**) ou no dado da escola criado no
   primeiro uso. Deixa de bloquear a **V0** e passa a ser pergunta da **V5**.

---

## ADITIVO COMERCIAL — capacidade por aulas mensais (17/11/2026)

> **Este aditivo registra a nova direção comercial definida pelo proprietário do produto em
> 17/11/2026.** Ele substitui, para fins de desenho da oferta, as capacidades por professores e
> alunas descritas em L8, L9b e L9c. As passagens anteriores permanecem como histórico das
> decisões e das medições que levaram até aqui; não devem ser lidas como a matriz comercial
> vigente. Os preços ainda não foram decididos.

### 1. Unidade de contratação: aula processada

A unidade comercial dos planos passa a ser a **aula**, expressa como franquia mensal de aulas.
A escola contrata volume de atividade pedagógica processada no Lastro, e não quantidade de
professores, alunos, salas, endereços ou tamanho de turma.

Para a escola, a regra é simples: **uma aula registrada e processada consome uma unidade da
franquia, tenha ela um aluno ou mil, seja o professor mais caro ou mais barato**. A cobrança não
varia com a remuneração do professor, com o número de alunos presentes ou com a quantidade de
salas/unidades da escola.

Contam como aula as atividades pedagógicas registradas no sistema, incluindo:

- aulas regulares;
- ensaios;
- oficinas;
- aulas especiais;
- atividades pedagógicas extraordinárias.

Atividades de sábado entram na mesma franquia, sem calendário ou categoria comercial separados.
A franquia é única por escola e soma as atividades de todas as suas salas e endereços.

### 2. Professores e alunos: custo interno, não unidade comercial

Professores e alunos continuam a existir como entidades e registros necessários ao funcionamento
do produto. Seu cadastro, alteração e remoção geram operações e algum consumo de infraestrutura:
leituras/escritas no KV, processamento de índices e demais operações que o fluxo efetivamente
executar. Portanto, **não é correto afirmar que fichas de alunos ou registros de professores não
custam nada**.

A diferença é de intensidade e frequência: o cadastro e a manutenção de professores tendem a ser
mais estáveis; os registros de alunos mudam mais, mas essas operações são relativamente pontuais.
Já o ciclo recorrente das aulas — criação/preparação do plano, lançamento, edição, validação e
processamento — é o principal vetor esperado de consumo. Por isso, a franquia comercial deve
acompanhar aulas, enquanto o produto monitora internamente o custo dos demais registros.

Não exibir limites comerciais de professores e alunos na oferta. Não usar essas quantidades para
calcular a mensalidade nem para bloquear a escola por ter mais pessoas cadastradas. Isso não
elimina a necessidade de telemetria interna: medir separadamente operações de cadastro/manutenção
e operações ligadas às aulas permite identificar abuso, regressões e mudanças no perfil de custo.

### 3. Franquias mensais de referência

A escada mantém os nomes **Básico, Intermediário e Avançado**, mas sua capacidade passa a ser
expressa em aulas por mês. A conversão comercial de referência usa quatro semanas por mês, para
produzir números simples e previsíveis na comunicação:

| Plano | Referência semanal | Franquia mensal proposta |
|:--|--:|--:|
| Básico | 25 aulas | **100 aulas/mês** |
| Intermediário | 75 aulas | **300 aulas/mês** |
| Avançado | 200 aulas | **800 aulas/mês** |

Essas franquias são uma **proposta de estrutura**, ainda sujeita à simulação de preços, à medição
de consumo e à validação da capacidade operacional. A referência de quatro semanas é comercial;
não pretende afirmar que todos os meses têm exatamente quatro semanas.

### 4. Renovação, não acumulação e mudança de plano

A franquia é renovada a cada mês de vigência, acompanhando o ciclo mensal dos custos recorrentes
da plataforma. É **não cumulativa**: unidades não utilizadas expiram no encerramento do período e
não são transferidas para o mês seguinte. Exemplo: uma escola com 100 aulas/mês que utiliza 50
não passa a ter 150 no mês seguinte; recebe novamente as 100 contratadas.

A escola pode:

1. permanecer no plano e utilizar sua franquia mensal;
2. contratar aulas adicionais recorrentes para acomodar um crescimento gradual;
3. migrar para o plano seguinte quando o volume justificar a mudança;
4. solicitar downgrade quando seu volume diminuir, aplicado no próximo ciclo de cobrança, sem
   apagar registros ou histórico pedagógico.

A redução de plano não pode apagar dados existentes. Se a escola iniciar um novo período com
franquia inferior ao volume que pretende processar, o sistema deve informar a capacidade
contratada e oferecer as alternativas comerciais cabíveis; não deve destruir nem ocultar o
histórico já produzido.

### 5. Extensões de aulas

Manter a possibilidade de expansão por adicionais, agora expressos exclusivamente em aulas por
mês. Como ponto de partida para simulação comercial:

| Extensão | Acréscimo mensal proposto |
|:--|--:|
| Pacote pequeno | +20 aulas/mês |
| Pacote médio | +50 aulas/mês |
| Pacote grande | +100 aulas/mês |

Os tamanhos dos pacotes são hipóteses de trabalho, não preços aprovados. A extensão deve ser
recorrente enquanto contratada e somar-se à franquia do plano em cada renovação mensal. Não há
acumulação de saldo não utilizado.

A regra de posicionamento de preço fica definida: **o plano superior deve ser mais vantajoso por
aula do que permanecer no plano inferior comprando extensões em quantidade suficiente para
alcançar volume semelhante**. A extensão deve atender à escola que cresce gradualmente e precisa
de um acréscimo menor, com desembolso imediato menor; não deve tornar economicamente irracional a
migração de plano. Quando o volume se aproxima de forma recorrente da franquia superior, a troca
de plano deve ser a opção de melhor custo-benefício.

### 6. Regra de consumo e instrumentação técnica

A unidade comercial é a aula processada, mas o medidor precisa corresponder aos eventos reais do
sistema. Não se deve presumir que qualquer clique, edição ou validação equivale automaticamente
a uma aula consumida, nem que todos esses eventos disparam o mesmo conjunto de workflows.

A implementação deverá declarar e testar quais operações compõem o ciclo faturável. A proposta
funcional é contar **uma unidade por aula/sessão pedagógica**, independentemente de quantas
operações técnicas internas sejam necessárias para preparar, editar, validar, registrar ou
processar essa mesma sessão. Reprocessamentos técnicos causados por falha do sistema não devem
consumir uma segunda unidade. A definição final do evento de débito deve evitar tanto a cobrança
duplicada quanto o processamento ilimitado sem medição.

A telemetria deve distinguir, no mínimo:

- operações de cadastro, alteração e remoção de professores;
- operações de cadastro, alteração e remoção de alunos;
- criação e preparação inicial de turmas e seus documentos pedagógicos;
- criação/planejamento de aula;
- lançamento, edição, validação e processamento de cada sessão;
- reprocessamentos automáticos e falhas, identificando se foram causados pelo sistema ou pelo
  usuário.

### 7. Base técnica já documentada e ressalvas

L9c registrou que as listas de professores e alunas estão no KV e que as contagens eram derivadas
dessas listas, sem contador persistido. Também registrou consumo de KV e de GitHub Actions. A
medição histórica de um «Guardar» encontrou quatro jobs, arredondados individualmente, equivalentes
a quatro minutos faturados de Actions para cerca de 64 segundos de relógio. O próprio planejamento
identificou a consolidação dos jobs como alavanca para reduzir esse consumo a um minuto faturado
por lançamento.

Esses números são **medições da arquitetura naquele momento**, não uma garantia de custo atual nem
uma regra comercial. Antes de fixar preços e franquias como definitivos, atualizar a medição no
fluxo vigente e verificar quais operações de aula disparam workflows, quantos jobs são faturados,
quais escritas/leitura de KV ocorrem e quais operações de IA têm custo variável. O custo de
cadastro de alunos e professores deve entrar no modelo econômico interno, mas não precisa ser
apresentado à escola como limite ou componente de preço.

### 8. Decisões tomadas e pendências

**Decidido em 17/11/2026:**

- a unidade comercial passa a ser aula processada;
- a oferta é expressa em franquia mensal;
- aulas regulares, ensaios, oficinas e atividades extraordinárias contam igualmente;
- sábado está incluído;
- professores e alunos deixam de ser limites comerciais expostos à escola;
- a franquia renova mensalmente e não acumula saldo;
- adicionais continuam existindo como expansão gradual;
- a migração para o plano superior deve oferecer melhor custo por aula do que a soma de
  extensões equivalentes;
- downgrade é permitido quando o volume diminuir, sem exclusão de dados.

**Propostas ainda não aprovadas:**

- franquias de 100, 300 e 800 aulas/mês;
- extensões de 20, 50 e 100 aulas/mês;
- preços dos três planos e das extensões;
- limites operacionais internos e alertas de aproximação/esgotamento da franquia;
- evento técnico exato que debita uma unidade, incluindo a distinção entre sessão pedagógica e
  reprocessamento técnico.

**Próxima validação:** atualizar a medição técnica do custo por sessão e dos custos marginais de
cadastro; em seguida, simular a escada de preços e extensões em escolas com diferentes volumes,
verificando que o plano superior seja mais econômico por aula sem retirar da escola pequena a
opção de crescer gradualmente.


---

## ADITIVO COMERCIAL II — a cobrança por aluno (11/12/2026)

> **Este aditivo registra uma decisão do proprietário do produto, tomada a 11/12/2026, e ela
> RETIFICA uma metade do ADITIVO de 17/11/2026.** O texto dela, que fixa a decisão: «além da
> estrutura de franquia/planos que já existe, entra uma cobrança **por aluno** vinculada aos
> planos, de forma que a escola seja recompensada conforme cresce e cadastra mais alunos,
> mantendo uma boa margem para a operação.» O aditivo de 17/11 fica inteiro no documento, e o que
> ele diz de errado passa a estar dito aqui, ao lado — a história não se reescreve.

### 1. O que se cobra, e como

A mensalidade passa a ter **duas parcelas comerciais**, e não uma:

```
mensalidade = plano (a franquia de aulas) + pacotes de aulas contratados + alunos ativos × valor por aluno
```

| plano | base | valor por aluno | desconto sobre o Básico |
|:--|--:|--:|--:|
| **Básico** | R$ 69,90 | **R$ 9,90** | — |
| **Intermediário** | R$ 99,90 | **R$ 7,90** | ≈ 20 % |
| **Avançado** | R$ 139,90 | **R$ 5,90** | ≈ 40 % |

**A regra, em três frases:**

1. **Uma cobrança por aluno** — independentemente da quantidade de turmas ou modalidades que ele
   frequente. O aluno não se multiplica por estar em duas salas.
2. **Sobre todo aluno ativo** — quem está no cadastro e não saiu. Os 10 / 40 / 90 do catálogo são
   **referência interna de tamanho**, e **não** uma franquia gratuita de alunos.
3. **Soma-se à mensalidade** do plano e dos pacotes, e não a substitui.

Números medidos com o catálogo (prova `provar-a-cobranca-por-aluno`): Básico com 10 alunos =
**R$ 168,90**; Intermediário com 40 = **R$ 415,90**; Avançado com 90 = **R$ 670,90**.

### 2. O que isto retifica — e o que NÃO retifica

O §ADITIVO §2 (17/11/2026) diz, em duas frases, duas coisas diferentes:

| a frase de 17/11 | o que fica, a 11/12/2026 |
|:--|:--|
| «Não usar essas quantidades para **calcular a mensalidade**» | **RETIFICADA.** O aluno volta a ser eixo de receita, com preço próprio por degrau. |
| «nem para **bloquear** a escola por ter mais pessoas cadastradas» | **MANTIDA, sem excepção.** Cadastrar continua a não ser recusado. A cobrança é uma linha da fatura, não uma porta fechada. |
| «Não exibir limites comerciais de professores e alunos na oferta» | **MANTIDA para os LIMITES.** O que a oferta passa a mostrar é o **preço** por aluno — que não é um teto e não trava nada. |

É por isso que a decisão é uma **retificação declarada** e não uma contradição: o que o aditivo de
17/11 protegia era a escola de ser travada por crescer; o que a de 11/12 quer é que ela **pague
conforme cresce, com o preço unitário a cair** a cada degrau. As duas convivem.

### 3. As três perguntas que ficaram abertas — **respondidas a 11/12/2026**

As três eram dela, e as respostas são dela. O texto de origem fica, e a resposta ao lado — é a regra
da casa: acrescenta-se, não se reescreve.

> **1. O pró-rata do mês.** «O mês de entrada — hoje uma escola que entra a 20 do mês paga a parcela
> inteira das alunas. Pró-rata ou mês cheio? **Pro-rata**.»

**DECIDIDO: pró-rata, por aluna e por dias.** Cada aluna conta pela fracção do mês em que esteve
activa — quem entrou a 20 de um mês de 31 dias conta 12/31. `comercial.parcelaDosAlunosNoMes` faz a
conta, e ela tem quatro regras:

- **A BASE NÃO SE PRORRATEIA.** O plano e os pacotes são o valor acordado do contrato, e reduzi-los
  no mês de entrada mudaria, em silêncio, o preço que a escola assinou. As duas coisas são perguntas
  diferentes.
- **A SAÍDA É SIMÉTRICA** — quem saiu a 10 conta 10 dias. Não é uma segunda decisão: é a mesma conta,
  e cobrar o mês inteiro a quem esteve dois dias é a mesma injustiça ao contrário. Fica declarado, e
  é dela confirmá-lo.
- **O ARREDONDAMENTO É UM SÓ, no fim.** Soma-se `unidade × dias` de todas e divide-se pelos dias do
  mês. Arredondar por aluna deixa um resto de cêntimos por cabeça que, com 90 alunas, deixa de ser um
  cêntimo — e um erro de reais é um erro que ninguém consegue explicar à escola.
- **SEM DATA, CONTA O MÊS INTEIRO.** Um registo sem `criadaEm` é anterior ao campo, não é uma aluna
  que entrou hoje. A omissão paga, e não desconta: é a direcção certa para um erro de leitura.

> **2. O custo marginal de uma ficha de aluno.** «O custo marginal, eu acho que se ele houver, […]
> ele vai ser muito baixo ou zero. Porque afinal de contas, a gente já faz todo o processo. […] a
> aluna, ela está dentro de uma aula e o que a gente entrega na assinatura são as aulas. Então o custo
> por aluno, ele é insignificante.»

**CONFIRMADO, e a razão é a unidade comercial.** O que consome Actions é o **lançamento da aula** — o
workflow que gera e valida o ciclo —, e ele custa o mesmo com 10 ou com 90 alunas: a aula é uma, e as
alunas são linhas dela. Medido no que o sistema já tem: 2,0 min por aula (§10.1), independente do
tamanho da turma. O que uma ficha acrescenta é **uma escrita de KV no cadastro** e o tamanho do
registo — e o registo de uma aluna vive em KV, não em `professores/**`, pelo que **não dispara o
workflow de derivados** (esse corre a cada push de `professores/**`, e é o professor que o move).
Fica dito o que continua **não medido**: o número de escritas por escola e por dia contra o tecto de
1 000/dia do plano gratuito (§10.12). A conclusão que interessa não depende dele — **o custo por aluna
é insignificante porque a unidade vendida é a aula**, e a aula não fica mais cara por ter mais gente
dentro.

> **3. A migração de degrau no meio do mês.** «Escalonamento / nova faixa a partir da mudança […]
> aplicar o novo valor a partir da virada do mês seguinte é super simples de programar.»

**DECIDIDO: o plano novo vale a partir da virada do mês seguinte.** E a decisão **não criou uma regra
nova**: a rota do contrato já dizia, desde 16/11/2026, que «o plano novo vale a partir da próxima
mensalidade, e é o que a página diz». O que faltava era o **número cumprir a frase** — medido a
11/12/2026, a fatura de todo mês em aberto saía do contrato de HOJE, e um upgrade feito a 10 mudava o
valor do mês a 10. Era um documento a prometer uma coisa e uma conta a fazer outra.

Como passa a funcionar (`comercial.valorEmVigor`): no dia da mudança a rota grava **`planoDesde`** (a
competência seguinte) e **`planoAnterior`** (o retrato do que estava em vigor — plano, valor acordado,
pacotes). Uma competência anterior a `planoDesde` é cobrada pelo retrato; daí em diante, pelo contrato
de hoje. **O mês PAGO continua a ser o do livro** — nada aqui reescreve o que já foi quitado.

**O que isto obriga a declarar:** uma escola que mudou de plano **antes** desta regra não tem retrato,
e a reconstrução do preço antigo é impossível — a página mostra o valor de hoje e diz que a mudança
anterior não ficou registada. Inventar o passado seria pior do que não o ter.

### 4. Onde a decisão vive no produto

| onde | o quê |
|:--|:--|
| `biblioteca/comercial/planos.json` | `assinaturas[].porAluno` (9,90 · 7,90 · 5,90) e `cobrancaPorAluno` — a **fonte única** |
| `motor/nucleo/comercial.js` | `precoPorAluno`, `parcelaDosAlunos`, `parcelaDosAlunosNoMes` (o pró-rata), `valorEmVigor` (o plano de cada competência), `calcular({…, alunos})`, `valorDoMes({…, registos, competencia})`, `contarAlunosAtivos` |
| `motor/nucleo/mensalidades.js` | cada mês é faturado **com a sua competência** (`valorDoMes({…, competencia: mes})`), e a linha leva `alunosNoMes` para a tabela poder mostrar a conta; o mês **pago** continua congelado no livro |
| `motor/servidor/raiz.js` | a rota do contrato grava `planoDesde` + `planoAnterior` quando o plano muda — é o que faz a virada existir |
| `motor/servidor/bastidores.js` | o financeiro mostra a coluna **Alunos** em cada mês (quantidade, unitário, total, e o pró-rata quando houve) |
| `motor/servidor/bastidores.js` · `raiz.js` | a contagem de alunos ativos chega à fatura pela leitura do cadastro (leitura **estrita**: falha → `null`, nunca `0`) |
| a oferta (`raiz/index.html`) e o convite de recriação (`painel-html.js`) | «+ R$ 9,90 por aluno ativo, por mês» — o preço dito antes de contratar |
| prova | `experimentos/provar-a-cobranca-por-aluno.js` |

**A regra que a implementação guarda, e é a de sempre:** sem contagem, a parcela é `null` e o total
**não a inclui** — nunca um zero. Uma fatura que dissesse «0 alunos» sobre uma leitura falhada
baixaria a conta por um erro de rede, e ninguém do lado de quem cobra o notaria.

## ADITIVO COMERCIAL III — o tecto do repasse às famílias (11/12/2026)

> **Este aditivo registra uma proposta da proprietária, e não uma decisão fechada.** As palavras
> dela: «Eu preciso também fazer uma garantia para que a escola que contratar alguma assinatura do
> Sistema Lastro não tente ganhar tanto dinheiro em cima do sistema cobrando de cada aluno
> matriculado, cobrando de cada família um valor por uso, senão isso poderia causar uma rejeição ao
> sistema. […] Eu quero propor um repasse às famílias, um valor que seja o teto. Então eu tô
> imaginando algo em torno de R$ 29,90 sendo o teto que a escola pode cobrar.» E o objectivo, que é
> o mesmo do ADITIVO II: «quanto mais alunos se matriculem, mais eu ganho […] de uma forma justa e
> equilibrada.»

### 1. O que se propõe, e são três regras

A escola pode oferecer à família o acesso ao acompanhamento — «nós temos um sistema informatizado de
planejamento e acompanhamento aluno a aluno» — na rematrícula ou na entrada de um aluno novo, e
cobrar por isso. O limite:

```
o que a família paga, por aluno ativo e por mês  ≤  R$ 29,90   (o tecto)
o que a escola paga ao sistema, por aluno ativo  =  R$ 9,90 · 7,90 · 5,90  (o degrau)
```

1. **O tecto é UM só, igual nos três degraus.** Não varia com o plano, e é de propósito: o preço que a
   família vê não pode denunciar o contrato que a escola assinou.
2. **Não há cobrança por uso.** O pai paga uma vez por mês e usa o que quiser — um relatório ou todos,
   uma consulta ou nenhuma. É esta a regra que responde à preocupação dela: uma taxa por relatório é o
   que transforma o acompanhamento numa coisa que a família aprende a evitar, e a rejeição recai sobre
   o sistema que a escola está a vender. No catálogo ela está escrita como `medidor: null`, e o `null`
   é uma afirmação — para haver cobrança por uso teria de haver um contador, e um contador seria uma
   decisão nova, não um campo a preencher.
3. **O tecto é um TECTO, não um preço.** A escola pode cobrar menos, e pode incluir o acesso na
   mensalidade que já cobra sem cobrar nada a mais. O tecto é a margem dela para vender.

### 2. O que o tecto NÃO é — e a distinção que impede um erro caro

| o tecto **é** | o tecto **não é** |
|:--|:--|
| o máximo que a **escola** pode cobrar à **família** | uma taxa da escola para a **proprietária** |
| o que faz de cada aluno novo uma **margem** para a escola | uma linha da fatura da escola |
| a margem para a escola **vender** | o preço de equilíbrio — esse está muito abaixo |
| um limite **do lado da escola** | um limite de alunos (o §ADITIVO §2 continua de pé) |

**A RECEITA DA PROPRIETÁRIA NÃO MUDA.** Ela continua a receber `plano + pacotes + alunos × valor por
aluno`, como no ADITIVO II. Ao tecto, com o tamanho de referência de cada degrau, a fatura é
**R$ 168,90 · R$ 415,90 · R$ 670,90** — exactamente a de antes. O que a simulação do
`CUSTO-DOS-FLUXOS` §10.5.2 mede é o outro lado: as famílias pagariam **R$ 299,00 · 1 196,00 ·
2 691,00**, e ficariam com as escolas **R$ 130,10 · 780,10 · 2 020,10**.

**E o sistema NÃO cobra nada à família.** Não há meio de pagamento entre a família e o Sistema Lastro,
e não se escreve em lado nenhum que haja: a frase «o Sistema Lastro cobra R$ 29,90 à família» seria
falsa. A cobrança é da escola, no sistema de cobrança dela, e o sistema só declara o limite.

### 3. Os quatro pontos em aberto — **respondidos a 11/12/2026**

Eram quatro, e as respostas são dela. O texto de origem fica, e a resposta ao lado.

> **1. A âncora dos R$ 29,90.** «A âncora dos 29,90 […] R$90,00.»

**RESPONDIDO, e o número é DECLARADO, não medido.** A mensalidade que uma aluna paga é da ordem de
**R$ 90 por uma aula semanal**, e **R$ 180 por duas** (o preço que ela própria pratica como
professora: «duas vezes na semana tá custando R$ 180»; a aula particular, R$ 200). Não há neste
repositório nenhum levantamento de mercado, e um número que se apresentasse como medido sem o ser
seria a falta que o P-22 proíbe: fica **declarado por ela**, com a data.

**E o que a âncora diz, quando se divide — e é o achado que interessa.** Ao tecto, o repasse é
**33 % da mensalidade** de quem paga uma aula semanal (29,90 / 90) e **16,6 %** de quem paga duas
(29,90 / 180). Os dois números descrevem produtos diferentes: em cima de R$ 180 é um adicional que se
aceita; em cima de R$ 90 é **um terço da fatura**, e uma família que já paga pouco é exactamente a
que reage pior a um terço a mais. Não se muda o tecto por causa disto — muda-se a **expectativa**: a
escola que vende o acesso a uma turma de uma aula semanal precisa de o vender como parte do serviço,
e não como uma linha a mais. Fica escrito para que a primeira venda não ensine a lição ao contrário.

> **2. A linha na página da família.** «Vamos publicar.»

**FEITO, e em dois sítios** — os dois que ela nomeou:

- **a oferta** (`raiz/index.html`, o cadastro): «A escola pode cobrar de cada família **até R$ 29,90**
  por aluno, por mês, pelo acesso ao acompanhamento — ou incluir esse acesso na mensalidade que já
  cobra, sem cobrar a mais. **Não há cobrança por uso**». O número vem do catálogo
  (`repasseAsFamilias`), e sem tecto declarado o bloco inteiro desaparece — anunciar um limite que o
  catálogo não afirma seria inventá-lo.
- **a página da aluna** (o link que a família recebe, via token): uma nota no fim, em `.aviso`:
  «O acesso a este acompanhamento é oferecido pela escola. **O Sistema Lastro não cobra nada à
  família**: o valor é o que a escola contratou consigo, e o limite que ela pode cobrar por aluno é
  de R$ 29,90 por mês.»

**A MECÂNICA, e é dela:** «se o pai olhar a sua fatura e ver, opa, espera aí, mas eu tô pagando mais
que isso. Aí ele vai conversar na escola. E se a escola já tiver me oferecido 10, 20, 30 alunos, ela
não vai querer perder o negócio dela. Ela vai diminuir o preço.» O produto **não fiscaliza** o preço
— não há meio de pagamento entre a família e o sistema —, e o que segura o tecto é a família saber o
máximo. É o único mecanismo que existe, e é por isso que ele teve de ser publicado.

> **3. Os irmãos.** «É assunto da escola e não meu.»

**RESPONDIDO, e simplifica o desenho:** o tecto é **por aluno**, e o que a escola faz com uma família
de três filhas é negócio dela — desconto, tecto por família, ou nada. O sistema não modela família nem
parentesco, e **não vai modelar**: seria uma tabela nova para resolver um preço que não é dele. Os
R$ 89,70 de três irmãs deixam de ser um risco do produto e passam a ser uma prática comercial da
escola, à qual o tecto dá o máximo e a liberdade toda abaixo dele.

> **4. Cobrar pela plataforma.** «Eu já não tô cobrando pela plataforma? […] quem tá cobrando é a
> escola, eu não. Eu tô oferecendo o serviço do Lastro e cobro uma assinatura e cobro por aluno dentro
> do sistema.»

**ESCLARECIDO, e é uma distinção de sujeito, não de mecanismo.** Quem cobra à família é **a escola**,
no sistema de cobrança dela, e **discrimina** essa linha para fazer disso marketing — «o acesso ao
sistema» como diferencial. A proprietária cobra **à escola**: a assinatura do plano mais o valor por
aluno. São **duas cobranças, dois devedores, dois meios** — e o que o «outro negócio» designava era
uma terceira coisa que não existe nem se pretende: a **plataforma** a receber da família e a repassar
à escola. Isso pediria meio de pagamento, nota fiscal, estorno e suporte de fraude; nada disso está em
curso, e nada no código o sugere.

### 4. Onde a proposta vive no produto

| onde | o quê |
|:--|:--|
| `biblioteca/comercial/planos.json` | `repasseAsFamilias` (tecto, unidade, periodicidade, `medidor: null`) e `_notaDoRepasseAsFamilias` — a **fonte única** |
| `motor/nucleo/comercial.js` | `tetoDoRepasse`, `margemDoRepasse`, `alunosQuePagamOSistema`, `precoMinimoAFamilia`; o catálogo da página leva o tecto e a margem de cada degrau |
| a oferta (`raiz/index.html`) | **diz o tecto e o intervalo por degrau**, do catálogo: «você pode cobrar de R$ 16,89 a R$ 29,90 por aluno, por mês\*». O **valor que a escola paga** não se escreve — um asterisco remete para o aceite do contrato |
| a página da família (`producao.js` → `pagina-de-documento.js`) | a **nota do rodapé**: o sistema não cobra nada à família; o limite é R$ 29,90/mês |
| provas | `experimentos/provar-o-repasse-as-familias.js` (46) · `experimentos/provar-o-que-o-plano-vende.js` (33) — três mutações mordem em cada |

### 5. O cartão do plano: o que se vende, e o que se cala *(11/12/2026)*

> «O plano básico de 69,90 por mês tá certo. Essa parte que a gente coloca ali a destrinchando de
> que é uma turma, um professor, as consultas do primeiro degrau do catálogo inclui 130 aulas por mês
> e sete consultas. **A gente não tem mais isso.** Olha a documentação. **Você tá vendendo um negócio
> errado.** […] O que a gente consegue medir e entregar e que é custo nosso […] é a **quantidade de
> aulas por mês**. É isso. […] E inclusive não tá de acordo com o financeiro.»

**O DEFEITO, e eram dois numa linha.** O cartão dizia «Uma turma, um professor. As consultas do
primeiro degrau do catálogo.» e «Inclui 130 aulas por mês · 7 consultas»:

1. **Um limite de gente que não existe.** Professores e alunas são a **referência interna** de
   tamanho que o §L9c usa para a capacidade da infraestrutura — e o §ADITIVO §2 já proibia
   apresentá-los como limite comercial. Um número que se mostra é um número que se pode **exigir**:
   a escola que lesse «1 professor» podia reclamar contra o sistema no dia em que tivesse dois.
2. **Uma distribuição de perguntas que já não é a pergunta.** Os 7/14/46 vêm do §5 do
   `PLANO-PERGUNTAS-DA-PROVENIENCIA`, que declara por escrito: «a distribuição por plano (7 / 14 / 46)
   **deixou de ser a pergunta**». A oferta estava a vender uma divisão que o próprio planejamento
   tinha reformado.

**O QUE PASSA A SER DITO, e é tudo o que se mede:**

```
plano  =  franquia de aulas por mês  +  valor por aluno activo (o do degrau)
```

Duas parcelas, e as duas são custo do sistema e facto verificável. Nada mais. Os campos
`professores`, `alunos` e `consultas` **ficam no catálogo** — os dois primeiros são a referência
interna, e o terceiro é a distribuição reformada —, e o que sai é o **texto que os apresentava como
se fossem o que se vende**. A nota está em `_notaDosResumos`.

**E O PREÇO QUE A ESCOLA PAGA SAIU DO CARTÃO, POR DECISÃO DELA:** «não quero tornar público o valor
que ela me repassa […]. Então o valor que ela me repassa vai ficar dentro do contrato, do aceite.» O
que entra no lugar é a **margem dela** — o intervalo entre o ponto em que a linha fecha e o tecto:

| plano | a escola pode cobrar | o mínimo desce com mais alunas |
|:--|:--|:--|
| Básico | **R$ 16,89 a R$ 29,90** | sim — a mensalidade do plano é fixa |
| Intermediário | **R$ 10,40 a R$ 29,90** | sim |
| Avançado | **R$ 7,46 a R$ 29,90** | sim |

**O mínimo é dito com o número de alunas que o degrau espera servir**, e a página acrescenta que ele
**desce** com mais alunas — senão o número vira um piso que ele não é. E o asterisco, por palavras
dela: «\*Valores por aluno conforme faixa/franquia e condições discriminadas no aceite do contrato.»

**O QUE ISTO CUSTA, e fica declarado.** A escola que contrata pela página **não vê o preço por aluno**
que vai pagar; vê que ele existe e que o contrato o discrimina. A proprietária aceitou o risco e
argumentou-o: «qualquer um pode descobrir e não tem problema nenhum […] ela faz o contrato, assina, lê
o contrato, descobre o que quer descobrir e aí cancela em sete dias.» A contrapartida é que o
**aceite tem de trazer o número** — se não trouxer, a oferta fica omissa e não apenas discreta.

**A SEGUNDA VOLTA, E ELA É MAIS RADICAL (11/12/2026, mesma sessão).** Depois de ver o resultado na
página pública, ela cortou mais fundo: «a etapa de plano do
lastro.padd.com.br deve ter apenas o nome do plano, o valor e a franquia e o preço sugerido de
29,90. Mais nada.» E antes disso, sobre o cartão: «para começar, o menor compromisso mensal e a aula
mais cara por unidade […] você tá estragando, matando o meu negócio dizendo um negócio desse.»

**O QUE SAIU, e era tudo meu:** o `resumo` (aconselhamento comercial — e no degrau de entrada, um
argumento **contra** o produto); a nota «quanto mais alunos, menor o mínimo»; o **intervalo** por
degrau; o bloco **«O que este plano inclui»** («turma pronta, configuração, o ritmo, dia, hora,
duração, período» — matéria do **contrato**, não do cartão); a nota do asterisco; e a **conta
corrida** no resumo.

**O QUE FICA NO CARTÃO, e são quatro coisas:** o nome, o valor, a franquia de aulas e o preço
sugerido ao aluno («até R$ 29,90 por mês»). O preço que a **escola** paga por aluno continua fora da
página, no aceite.

**E O RESTO DO FORMULÁRIO, nos três passos que ela nomeou:** sai a nota «a senha com que ele vai
abrir esta escola» (passo 2); saem as três frases do pagamento — para onde vai o dinheiro, «guarde o
comprovante» e «a liberação é manual» —, ficando **a chave e o valor e mais nada**; e a conciliação,
o prazo e a identificação do Pix passam a `data-dono`, que é onde quem cobra os lê.

**A REGRA PASSOU A SER UMA PROIBIÇÃO ESCRITA** — `.github/instructions/proibicoes.instructions.md`
§6: um formulário pede o que precisa; não explica o campo, não dá instruções de vida civil, não
aconselha o negócio de quem compra e não explica o que a escolha inclui depois de ela estar feita.
Ela leu as três frases como «você tá estragando, matando o meu negócio», e a leitura é justa: um
cartão de compra não é o lugar de dizer a alguém que está a comprar a opção pior.

**As três portas dizem o mesmo**, porque as três leem `comercial.catalogoDaPagina()`: a oferta
pública (a escola cria a sua), o **convite de recriação** (o professor recria) e a **visita do
consultor**. Uma página com a sua própria cópia da tabela seria a divergência a nascer — e foi uma
divergência deste tipo que fez a oferta dizer «undefined professor(es)» a 27/11.

**A invariante que a prova guarda, e que protege a escola:** em todo plano pago o tecto é **maior** do
que o valor por aluno. Se um dia não for, o repasse deixa de ser um convite e passa a ser uma
armadilha — a escola perderia dinheiro em cada aluno que vendesse. E a margem negativa tem de se
**ler** negativa: `precoEmTexto` trata negativos como zero, e uma escola a perder R$ 4,90 por aluno
leria «R$ 0,00» — foi uma mutação que destapou isso, e a função passou a marcar o sinal.

## ADITIVO COMERCIAL IV — o formulário do cadastro, que é o funil de venda (12/12/2026)

**Porque isto é matéria comercial e não de desenho.** O cadastro de uma escola é a única página que
fecha um negócio. A pessoa que chega a `lastro.padd.com.br` cria a escola sozinha, escolhe o degrau,
paga o primeiro Pix — e é esse percurso que a escola vai percorrer outra vez sempre que abrir uma
sala nova. Um passo confuso não é um defeito de estilo: é uma venda que não acontece.

**O QUE O FORMULÁRIO DIZ, em quatro passos, e nada mais:**

| passo | o que pede | o que NÃO diz |
|:--|:--|:--|
| 1 | nome da escola, CNPJ (14), e-mail, telefone, senha | nada sobre o nome ser «de teste» — a nota das escolas de teste saiu de todas as casas |
| 2 | quem é o professor — novo, ou um que já existe —, com sete campos em três colunas | que a pasta dele não existe, quantos professores já existem, e a que propósito serve a senha |
| 3 | o plano: nome, preço e franquia; o pacote de aulas extras; e o que a escola pode cobrar por aluno | o que o plano «inclui» além da franquia, o intervalo por degrau, e qualquer conselho sobre qual escolher |
| 4 | a chave Pix, o botão «Copiar» e o valor da primeira mensalidade | para onde vai o dinheiro, o prazo da liberação, e o que fazer com o comprovante |

**AS TRÊS DECISÕES QUE O FUNIL FIXA, e não são de desenho:**

1. **O preço sugerido ao aluno é público; o repasse não.** O cartão diz «preço sugerido ao aluno: até
   R$ 29,90/mês» — é a referência que segura o tecto do lado da família —, e o valor que a escola
   **paga** por aluno vive no aceite. Um número na página e outro no contrato, e o da página é o que
   a família pode conferir.
2. **O dono de escola não é um professor contratável.** Quem já é dono de uma escola não aparece na
   lista de quem se pode contratar: a pergunta «quer contratar-se a si mesmo?» não tem sentido, e a
   lista de um endereço aberto ao público não pode ser o cadastro de clientes de ninguém.
3. **O CPF identifica, e não autentica.** Onze caracteres — dígitos ou o formato alfanumérico novo —,
   em maiúsculas, **sem dígito verificador**. Quem valida identidade é o cartório; aqui o CPF separa
   dois homónimos e nada mais. Recusar um CPF legítimo porque a receita do DV mudou é o pior
   resultado possível para quem está a comprar.

**O QUE ISSO CUSTA, e fica declarado:** o formulário deixou de ter texto de ajuda, e quem chega sem
saber o que é a «franquia de aulas» não a aprende ali. A aposta é que a dúvida dessa pessoa é com a
escola, não com o cartão — e que o cartão, dizendo quatro coisas, se lê. Se a aposta estiver errada,
o sítio de a corrigir é **uma página de apoio**, e não o formulário: o formulário pede.

**A linha que o funil publica, e é a única do tecto que se publica:** a escola cobra **de R$ 16,89 a
R$ 29,90 por aluno, por mês**, conforme o degrau, com o asterisco a remeter para o aceite. É o
mecanismo que segura o tecto — e é por isso que ele está no cartão e não numa nota de rodapé.

# Plano — os três ambientes: leaf, beta e prod

> **Status.** **Documento de decisão, 04/12/2026; passos 2 a 5 e a credencial da prod, 05–06/12/2026.** A
> proprietária aprovou o desenho e a separação de consumo. **Feito:** o link do repositório saiu do
> que a escola descarrega (passo 2, `provar-nao-revela-a-origem` 24/24), as duas contas Cloudflare
> existem e os três namespaces de KV também (passos 3 e 4 — §3.1, com a matriz de isolamento
> medida), e o token da prod deixou de alcançar a leaf e o beta — o defeito 1 está fechado e a §3.3
> registou as três permissões que a substituição partiu. **Por construir:** os repositórios do beta e
> a subscrição do Pro, `promover.js`, a mudança de rota, e o passo 6 (a leaf sair da conta A). Este documento fixa o que foi decidido, mede o que custa e
> declara o que fica em aberto. Ele **revê duas decisões anteriores**: a do
> [`PLANO-SHARD.md`](./PLANO-SHARD.md) §3 (que punha as escolas de teste e as reais na mesma conta) e
> a do [`PLANEJAMENTO-LASTRO.md`](./PLANEJAMENTO-LASTRO.md) §L9e (a rotação público/privado do
> repositório, que este desenho **aposenta** — §5).

> **As palavras dela, e são o motor de tudo isto.** «O nosso ambiente de desenvolvimento ele é
> caótico, né? A gente sobe soluções, roda de novo, corrige e faz commit, faz push e faz deploy, vai
> consumindo e testa e retesta e faz outra vez.» · «A beta ela é o ambiente de teste da prod, tá? E a
> prod é a escola mandando ver.» · «Eu quero explorar ao máximo, tanto na Leaf quanto na Beta, quanto
> na Prod, os planos gratuitos de todos.» · «Eu vou ter que ir pro pago, não tem jeito. Senão eu vou
> perder o meu código.»

---

## 1. Os três ambientes

| | **leaf** | **beta** | **prod** |
|:--|:--|:--|:--|
| **o que é** | desenvolvimento: erra, corrige, refaz | ensaio de cenário: testa o que a prod vai receber | a escola a usar a sério |
| **quem escreve** | a proprietária e os agentes | **só a promoção automática** | **só a promoção com tag e aprovação** |
| **repositório** | `tmenegaz/danca` | `tmenegaz/danca-beta` | `tmenegaz/danca-prod` |
| **visibilidade** | **público** até ao anúncio — decisão da proprietária (§5.1) | **privado** | **privado** |
| **owner (a franquia de minutos)** | a conta pessoal | a conta pessoal | a conta pessoal |
| **plano GitHub** | **Pro $4** — o mesmo plano dos três | Pro $4 | Pro $4 |
| **conta Cloudflare** | **B** (nova) | **C** (nova) | **A** (a de hoje — é a que tem a zona) |
| **namespace de KV** | `leaf` | `beta` (nasce vazio) | `prod` |
| **Workers** (medido a 06/12) | `danca` (o painel) + `lastro-teste` (o shard) | `danca` + o shard, quando nascer | `danca` (o painel) + `lastro-teste` (o shard de hoje) |
| **endereço da escola** | `lastro-teste.lastro-leaf.workers.dev/<escola>/` — **a escola vem no CAMINHO** | `lastro-teste.lastro-beta.workers.dev/<escola>/` — idem | `<escola>.padd.com.br` — **por HOST** |
| **correio** | desligado | desligado | domínio verificado |
| **DeepSeek** | a chave vive aqui | sem chave | sem chave |
| **escolas** | as que fizerem falta ao desenvolvimento | **duas**, e não mais | as que contratarem |

**O CENÁRIO DECIDIDO a 06/12/2026 é o «B»: uma conta pessoal com Pro ($4), três repositórios.**
Não há organizações. A franquia de minutos do GitHub é **uma só** — mas a leaf, sendo **pública**,
tem minutos **ilimitados e gratuitos**, e por isso não gasta a franquia de ninguém: na prática, os
$18 incluídos ficam inteiros para o beta e a prod. Foi esta a razão de recusar as três organizações
(«C», $12): a diferença de $8 por mês compra 1 333 minutos de excedente, e a independência que ela
daria protege uma franquia que quase não se gasta.

**Nenhum recurso é partilhado entre a leaf e o beta.** Contas diferentes, namespaces diferentes,
Workers diferentes, planos diferentes. É o que permite medir o consumo de cada um — e é o que ela
pediu por palavras próprias: *«eu quero que seja separado. Eu quero consumir, contabilizar tudo
separado.»*

**Uma ressalva honesta sobre o correio.** O Resend mede por **conta**, e o domínio verificado é da
prod. Duas saídas: (a) a leaf e o beta simplesmente **não enviam** — a página diz «sem
`RESEND_API_KEY`», o que já é o comportamento actual em [correio.js](./motor/servidor/correio.js)
quando a chave falta; ou (b) uma segunda conta Resend gratuita, se for preciso ensaiar um e-mail. O
recomendado é **(a)**: o correio é o menos crítico dos quatro, e ensaiá-lo não ensina nada que o
painel do Resend já não diga. Fica como decisão aberta (§12).

---

## 1.1 Os endereços, para não se adivinhar nenhum

**Medido a 06/12/2026, às 18:50.** Os três primeiros são os que existem; o resto é o que falta.

### Hoje

| o quê | **leaf** (desenvolvimento) | **prod** (o que é real) |
|:--|:--|:--|
| **o painel** — a área de ajustes, só dela | `danca.lastro-leaf.workers.dev` · **200** com senha, **401** sem | `danca.padd.com.br` · **200** com senha, **401** sem |
| **a página pública** | **não existe na leaf** — e não se inventa uma | `lastro.padd.com.br` · **200** sem senha |
| **a escola** (o `breu`) | `lastro-teste.lastro-leaf.workers.dev/breu/` | `breu.padd.com.br` |
| o Estúdio | `…/breu/bastidores/estudio` | `breu.padd.com.br/bastidores/estudio` |
| a anamnese | `…/breu/area-do-professor/anamnese/` | `breu.padd.com.br/area-do-professor/anamnese/` |
| as aulas | `…/breu/aulas/` | `breu.padd.com.br/aulas/` |
| **senha da direção** | `123` | `123` |
| **senha do professor** | `2805` | `2805` |

**O `lastro-teste` não é o nome de um ambiente.** É o nome do **shard** — o Worker que serve as
escolas de teste, uma pasta por escola. Ele nasceu quando esse era o único shard que havia, e o
nome ficou. O ambiente é a **leaf**, e o painel dela é o `danca.lastro-leaf.workers.dev`. Quem
guarda o endereço de casa guarda o **painel**; o shard é onde as escolas moram.

**O nome limpo é `escolas`, e a mudança é do passo 10 — não de hoje.** `escolas.lastro-leaf.workers.dev/breu/aulas/`
lê-se sem tropeçar, e é o que devia estar lá. Não se muda agora porque **o mesmo script serve a
produção**: as rotas de `*.padd.com.br` apontam a `lastro-teste` na conta A, e mudar-lhe o nome
deixaria as escolas reais sem endereço. O passo 10 já repõe a rota para o `lastro-prod`; é aí que
os três nomes se limpam de uma vez, e não em três gestos separados.

### O que falta, e o que já se sabe do endereço

| | endereço | estado |
|:--|:--|:--|
| **beta** | `lastro-teste.lastro-beta.workers.dev/<escola>/` | **FEITO a 06/12/2026** — o subdomínio `lastro-beta` foi criado no painel da conta C, e medido pela API. O painel é `danca.lastro-beta.workers.dev`. |
| **prod, depois do passo 10** | `lastro-prod` como shard | PENDENTE |

```bash
# criar o subdomínio da conta C quando chegar o passo 8 (o mesmo gesto que criou o lastro-leaf)
curl -s -X PUT "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID_BETA/workers/subdomain" \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN_BETA" -H 'Content-Type: application/json' \
  --data '{"subdomain":"lastro-beta"}'
```

---

## 2. O domínio — a decisão, e o que ela obriga a corrigir

**A decisão (04/12/2026).** O padrão `<escola>.padd.com.br` passa a existir **só na produção**. A
leaf e o beta usam os subdomínios `workers.dev`, que o Cloudflare dá sem DNS, sem certificado e sem
custo. **E o `padd.com.br` deixa de ser «domínio de teste e de brincadeira»: passa a servir as
escolas reais**, enquanto cada escola não contratar o seu próprio domínio — e a mudança para o
domínio dela é um registo DNS e uma rota, sem tocar em código.

**Porque é que isto funciona sem uma linha de código nova.** O
[`mapa-de-escolas.js`](./motor/servidor/mapa-de-escolas.js) resolve a escola de um pedido por duas
formas: o **host exacto**, ou o **primeiro rótulo, se ele for uma escola registada**. Em
`breu.lastro-leaf.workers.dev` o primeiro rótulo é `breu` — que está no mapa. O shard serve
`workers.dev` sem nenhuma alteração.

> **Correção ao que este plano dizia antes.** A primeira redação afirmava que, sem zona DNS, cada
> escola de teste teria de ser um Worker próprio. **Está errado**: o resolvedor por rótulo já existe,
> e o shard funciona em `workers.dev`. São **dois** Workers por ambiente (o shard e o painel), não um
> por escola.

**O que tem de ser corrigido no código, e é um comentário que passa a mentir.** O cabeçalho do
[`dominio-da-escola.js`](./motor/servidor/dominio-da-escola.js), linha 21, justifica a rota explícita
dizendo que *«o `padd.com.br` é usado para outras coisas, de teste e de brincadeira»*. Depois desta
decisão isso é falso, e um comentário que dá a causa errada é pior do que nenhum — é uma lição que
esta casa já pagou uma vez (REGISTRO, 04/12/2026, «O comentário que dizia a causa errada»).

**A dívida de marca, declarada e datada.** Prestar `padd.com.br` a uma escola que paga é uma decisão
de marca, não de infra. Fica registada como **dívida declarada**, a revisitar quando a primeira
escola contratar o domínio dela. O caminho da migração é: DNS da escola → rota → `ZONA_ESCOLAS`.

---

## 3. Cloudflare — três contas, e a documentação autoriza

Um utilizador com **7 dias de idade** e papel de **Super Administrator** cria **até cinco contas Free
adicionais**, com o mesmo e-mail e a mesma senha, por *Accounts → Create Account*
([create-account, lido a 04/12/2026](https://developers.cloudflare.com/fundamentals/account/create-account/)).
Três contas cabem com folga, e a alternância é o selector de contas do dashboard.

| o que separa | como se separa | resultado |
|:--|:--|:--|
| **dado** | um namespace de KV por conta | três mundos que não se vêem |
| **cota** | uma conta por ambiente | 3 × (100 000 pedidos/dia · 1 000 escritas KV/dia · 100 000 leituras · 1 GB) |
| **fatura** | uma conta por ambiente | três linhas no cartão |

Os tectos do plano gratuito, medidos hoje:
[KV limits](https://developers.cloudflare.com/kv/platform/limits/) ·
[Workers limits](https://developers.cloudflare.com/workers/platform/limits/).

**O que isto custa de trabalho, e é real.** A leaf nasce com o KV **vazio**. As escolas de teste que
existem hoje (Breu, Clablun) **não são migradas** — §9 —, portanto não há cópia de chaves a fazer. A
única coisa a copiar são os segredos de cada Worker (`wrangler secret put`), um por um, e são poucos.

**O custo do plano pago é por CONTA, não por Worker.** É o que torna o desenho barato: só a conta da
prod precisa de sair do gratuito, e só no dia em que a escola real estiver a usar.

### 3.1 O que se mediu a 05/12/2026 — as contas e os namespaces existem

As duas contas foram criadas e os três namespaces também. **Os identificadores ficam aqui porque não
são segredo** — são o que os `wrangler.<ambiente>.jsonc` vão carregar, e um id perdido é uma conta
que ninguém sabe ligar ao ambiente.

| ambiente | conta | id da conta | namespace de KV | id do namespace |
|:--|:--|:--|:--|:--|
| **leaf** | `lastro-leaf` | `9c82e9d60b4a58454f283ccf5efae047` | `leaf` | `4ec87401017545b1bcbc421f6993fafb` |
| **beta** | `lastro-beta` | `f75eead63ea8f4d43a218d928a6a5f54` | `beta` | `5252f15ea2944d2392884565a2819c9d` |
| **prod** | a de hoje (`Tmenegaz77@gmail.com's Account`) | `2628f36f9f72bd539b417dcb173d1f12` | `prod` | `b81d2a66b1b24ce191a7ee4bd0b842f8` |

A conta da prod já tinha três namespaces (`ciclos-escolas`, `ciclos-escolas-plano-b`,
`ciclos-escolas-maria`); o `prod` nasce ao lado deles, e **nada lhes é copiado** — as escolas de
teste não migram (§9).

**A matriz de isolamento, medida por tentativa e não por leitura da documentação.** Cada linha é um
pedido real ao `/accounts/<id>/…` com o token da coluna:

| token usado | conta de destino | resposta |
|:--|:--|:--|
| LEAF | BETA | **recusa 10000** |
| BETA | LEAF | **recusa 10000** |
| LEAF | prod | **recusa 10000** |
| BETA | prod | **recusa 10000** |
| LEAF | namespace do beta (id alheio) | **404 `namespace not found`** |
| BETA | namespace da leaf (id alheio) | **404 `namespace not found`** |
| prod | namespace da leaf (id alheio) | **404 `namespace not found`** |

E as três chaves de prova (`__prova-de-isolamento`), escritas e lidas com o token de cada conta,
foram apagadas no fim. Nos três namespaces, a lista de chaves acabou em `[]`.

> **Correção de 05/12/2026 (mesmo dia seguinte).** A primeira redação deste plano dizia, no §14, que
> «o token da prod **não** alcançaria as outras contas». **Está errado**, e a sonda mostrou-o: o
> `CLOUDFLARE_API_TOKEN_PROD` do `.env` é **user-owned com «All accounts»**, e por isso **lê e escreve**
> no KV da leaf e do beta quando lhe é dado o par (conta, namespace) certo. Medido: `PUT` → 200 e
> `DELETE` → 200 numa chave do namespace da leaf.
>
> **O que isto muda, e o que não muda.** O que **não** muda é a direcção que protege a escola: a leaf
> e o beta **não** alcançam a prod — é o que a matriz acima mede, e é a garantia que interessa. O que
> **muda** é a outra direcção, e o efeito prático é este: **enquanto o repositório da leaf tiver o
> token «All accounts» nos segredos, a separação não é efectiva** — um workflow da leaf pode escrever
> na produção. Hoje é assim, porque a leaf ainda publica o shard de teste **e** a raiz na conta A.
>
> **A condição para a garantia valer**, e ela é um passo e não uma promessa: no passo 6, quando a
> leaf deixar de publicar na conta A, o `CLOUDFLARE_API_TOKEN_PROD` sai dos segredos do repositório da
> leaf e fica **só** no repositório da prod. A partir daí, o pior que um erro meu na leaf pode fazer
> é estragar a leaf.

### 3.2 A matriz de credenciais — quem guarda o quê, e o que a prod NÃO guarda

**A regra, decidida a 06/12/2026:** *«o prod ele não pode ter acesso a leaf e a beta»*. E a segunda
metade, que é dela também: a leaf **pode e deve** alcançar o beta — é para lá que ela promove.

**A precisão que faz a regra caber no orçamento:** a leaf não precisa de acesso ao **Cloudflare** do
beta. O deploy na conta do beta é feito pelo workflow **do repositório do beta**, com o token do beta
guardado **lá**. A leaf só precisa de **git** para o repositório do beta. São duas coisas diferentes, e
confundi-las é o que leva a dar uma credencial de nuvem quando bastava uma de repositório.

| | Cloudflare | GitHub | o que **não** tem |
|:--|:--|:--|:--|
| **leaf** | token da conta **B** (leaf), Workers + KV | PAT com escrita **só no repo do beta** | o token «All accounts» (retirado) |
| **beta** | token da conta **C** (beta), Workers + KV | PAT com escrita **só no repo da prod** | nada apontado para a leaf |
| **prod** | token da conta **A** (prod), Workers + KV | **nada** | **nenhuma credencial que aponte para fora** |

**A natureza do token da prod é a peça central, e é uma escolha e não um detalhe.** O token de hoje é
**user-owned com «All accounts»**: existe fora de qualquer conta e é aceite em todas as contas a que o
utilizador tem acesso — foi por isso que ele escreveu no namespace da leaf a 05/12/2026. O que fecha
o defeito é substituí-lo por um **Account API Token da conta A**: um token de conta **só existe dentro
da conta que o emitiu**, por definição e não por configuração. A prova
`provar-isolamento-dos-ambientes.js` §E mede exactamente isso, e está **vermelha** até a substituição
ser feita.

**O que a matriz ainda não garante, e é o segundo defeito — diferente do primeiro.** A leaf publica
hoje `danca` e `lastro-teste` **na conta A**, que é a conta da prod. Enquanto o fizer, o token de
deploy da leaf alcança a conta onde a prod vai viver. Nenhum âmbito de token resolve isto: é preciso a
leaf **deixar de publicar na conta A** (passo 6). A diferença entre os dois:

| defeito | o que é | como fecha |
|:--|:--|:--|
| **1. o token da prod alcança a leaf e o beta** | uma credencial com âmbito a mais | **substituir por um token da conta A** — hoje |
| **2. o token da leaf alcança a conta da prod** | a leaf publica na conta A | **a leaf sair da conta A** — passo 6 |

**E o que fica fora de dúvida:** a direcção que protege a escola — a leaf e o beta **não** alcançam a
prod — já está medida e verde, e é a que a §14 risco 2 não pode deixar cair.

**O que a tabela diz e o que se mediu, a 07/12/2026 — duas linhas não estão satisfeitas, e são as
permissivas.** `experimentos/medir-permissao-dos-tokens.js` mede por **escrita** (um blob solto: sem
ref, sem commit, sem workflow), porque a leitura mente — `danca` é público e `permissions` é o papel
da pessoa:

| token | escreve em | a coluna «GitHub» da tabela acima |
|:--|:--|:--|
| leaf | `danca` | diz «só no repo do beta» → **falta o beta** |
| beta | `danca-beta` | diz «só no repo da prod» → **falta a prod** |
| prod | `danca-prod` | «nada» → o próprio repositório não é «fora» ✅ |

As duas em falta são a direcção **para a frente**, e é de propósito que não são um problema de
segurança: quem promove precisa de escrever no destino. O que elas custam é o passo 9 — a promoção
não se pode automatizar sem elas. E há uma terceira peça que falta, independente dos tokens:
**nenhum workflow empurra a promoção hoje**. O `tools/promover.js` cria o commit e diz «o push é do
workflow da leaf»; esse workflow ainda não existe, e quando existir precisará de um token que escreva
no repositório do destino.

**O nome da credencial, e onde ele muda (07/12/2026).** Duas convenções vivas, e as duas estão certas
no seu sítio: no `.env` o sufixo é **obrigatório** (os três tokens coabitam um ficheiro); no Worker e
no `.dev.vars` o nome **não leva sufixo** (`GITHUB_TOKEN`), porque há um só por Worker. Um nome
errado não dá erro — dá uma funcionalidade a menos, em silêncio. A regra está em
`motor/servidor/credenciais-do-ambiente.js`, é aplicada na entrada dos dois Workers e tolera o
sufixo sem nunca adivinhar entre dois candidatos.

**E o namespace tem de casar com a credencial.** Um script que lê a configuração do **disco** (que
descreve este ambiente) com o token de **outro** recebe «namespace not found», que se lê como «a
escola não tem dados». O id do namespace decide o ambiente: procura-se `CLOUDFLARE_KV_ID_<AMB>` no
`.env`, e sem correspondência não se adivinha.

### 3.3 O mínimo do token, medido — e o que a substituição partiu

A substituição do token da prod (06/12/2026) fechou o defeito 1 e **partiu três coisas em silêncio**.
Nenhuma delas apareceu em prova nenhuma, porque as provas medem o motor e não as permissões da
credencial; apareceram à primeira sonda. Fica a lista, medida, para a próxima vez que alguém criar um
token:

| permissão | para quê | com o token novo (06/12) | antes |
|:--|:--|:--|:--|
| **Account · Workers Scripts · Edit** | o `wrangler deploy`, os segredos | **tem** | tinha |
| **Account · Workers KV Storage · Edit** | os namespaces | **tem** | tinha |
| **Zone · Workers Routes · Edit** | a rota `<escola>.padd.com.br` | **FALTA** — `No access to the specified resource` | tinha |
| **Zone · DNS · Edit** | o registo `A` da escola | **FALTA** — `10000` | **já faltava desde 13/11/2026** (`PLANO-SHARD` §1.0) |
| **Account Analytics · Read** | o painel do Monitoramento (GraphQL) | **FALTA** — `not authorized for that account` | tinha |

**O que cada falta parte, e como se nota:**

- **Workers Routes**: uma escola nova **nasce na mesma** e fica com «Endereço próprio: PENDENTE» — o
  `dominio-da-escola.js` já sabe dizer o que falta, e não perde a criação.
- **DNS**: idem, e é a falta mais antiga — está documentada desde 13/11/2026 e **nunca foi
  acrescentada**. Vale a pena acrescentar as duas na mesma ida ao dashboard.
- **Analytics**: o painel deixa de medir pedidos e operações de KV e diz «não medido». Não parte
  nada; cega uma parte do painel.

**A lição, e não é sobre tokens.** Um token com o âmbito **certo para o objectivo** (deixar de alcançar
a leaf) e **estreito para o resto** é o resultado natural de o criar a olhar para uma permissão só. O
que teria apanhado isto é uma prova que **exercesse o deploy de ponta a ponta** com o token em uso —
que é o passo 8 do §13, e uma razão a mais para ele existir.

---

## 4. O achado que muda a conversa sobre segredo

**Medido a 04/12/2026.** A página que o navegador da escola descarrega **contém o endereço do
repositório**, em texto limpo:

```js
// motor/servidor/geracao-cliente.js:52
var ACOES = 'https://github.com/tmenegaz/danca/actions/workflows/gerar-ciclo.yml';
```

O script é embutido no HTML publicado, e o resultado está em **três** pacotes:
`publicacao/breu/plano-observacao/index.html`,
`publicacao/breu/cortina-branca-bale-classico/plano-observacao/index.html` e
`publicacao/clablun/plano-observacao/index.html`.

**Porque é que isto é o problema, e não o repositório.** O medo dela é *«vão caçar o repositório no
GitHub»*. Não é preciso caçar nada: o caminho está no HTML, com `View Source` ou *Inspecionar
elemento* — exactamente o gesto que ela descreveu. E **tornar o repositório da prod privado não
resolve isto**, porque o bundle é o mesmo que o beta aprovou: o ficheiro que o contém é este, e ele
viaja na promoção.

**O que o link faz hoje.** É a «saída de emergência» do cartão de geração: quando a instância não
consegue consultar o estado, oferece o endereço das execuções para a pessoa ver com os próprios
olhos. É uma boa razão para uma má escolha — o endereço público de um repositório privado não serve a
ninguém, e num repositório privado o link dá **404** a quem não tem acesso.

**A correção, e é pequena.** O cartão passa a nomear o **estado**, não o repositório: «A geração foi
pedida» · «Documentos gerados» · «A geração falhou — ver no painel». Para quem precisa das execuções,
há o painel `danca`, que é autenticado. A prova `provar-nao-revela-a-origem.js` (§11) passa a
varrer a árvore publicada e o bundle e a **reprovar** qualquer ocorrência de `github.com/tmenegaz`,
do nome do repositório ou do endereço `workers.dev`.

---

## 5. GitHub — o que custa, o que não custa, e a decisão

Medido na documentação a 04/12/2026
([billing/concepts/product-billing/github-actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions)):

| afirmação corrente | o que a documentação diz |
|:--|:--|
| «repo privado é o que se paga» | **falso** — repositório privado é gratuito em qualquer plano; o que se paga é **compute** |
| «$12 por conta» | **por owner**: a conta pessoal tem os seus, cada organização tem os seus |
| «público é ilimitado» | **verdade** — runners standard em repo público são gratuitos e não gastam a verba |
| «runner próprio é pago» | **falso** — é **gratuito e ilimitado em qualquer repositório**, e também não gasta a verba |

E a linha que decide o resto: *«usage is charged to the repository owner, not the person who triggered
the workflow runs»*.

### 5.1 A visibilidade é uma DECISÃO HUMANA — e nunca mais uma data

**A regra, decidida por ela a 06/12/2026, com estas palavras:** *«a decisão de tornar privado o
repositório, ela é minha. Ela não pode ser uma decisão automática baseada em data ou em qualquer
outra medida que automatize.»*

Isto **revoga a rotação do §L9e** — a política de «público no fim do mês, privado no dia 1.º» —, e
não por ter sido substituída por outra automação: por **não haver automação nenhuma**. O repositório
`tmenegaz/danca` está **público hoje** (medido a 06/12/2026: `private: false`, e o README responde
**200** a um pedido anónimo), e fica público **até ela decidir** — o gatilho declarado é o dia em que
os testes do beta e da prod estiverem feitos e ela for anunciar a venda.

**O que isto custa, e não é segredo para ninguém:** enquanto o repositório for público, **o código
está exposto** — `motor/`, `tools/`, os planos, os preços. Tornar a prod privada não protege nada,
porque o código da produção é uma cópia do da leaf. A §5.1 anterior afirmava o contrário (que o
runner próprio permitiria uma leaf privada sem custo); **o runner próprio não vai ser construído**: com
o repositório público, os minutos já são ilimitados e gratuitos, e instalar um runner na máquina onde
vive o `.dev.vars` executa código do repositório nessa máquina — um risco que não se compra sem
necessidade.

> **A consequência para o painel:** o lembrete do dia 1.º que o Monitoramento mostrava **sai**. Um
> aviso que pede um gesto que já não deve ser feito é pior do que nenhum.

### 5.2 O que os $4 compram — e não é sigilo

Não é para esconder: repositório privado é gratuito. É por isto:

> *«Users with GitHub Free plans can only configure environments for public repositories.
> Organizations with GitHub Team and users with GitHub Pro can configure environments for private
> repositories.»*
> — [manage-environments, lido a 04/12/2026](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)

O portão de aprovação da produção **só existe** em repositório privado com Pro ($4) ou Team ($4). É a
única razão do plano, e é uma razão boa: um deploy que toca numa escola a pagar deve exigir um gesto
consciente. **O cenário decidido usa Pro** — a mesma capacidade, na conta pessoal, com uma fatura em
vez de três.

### 5.3 A armadilha que isto evita

A mesma página, e é a razão para a rotação morrer:

> *«If you convert a repository from public to private, any configured protection rules or
> environment secrets will be ignored.»*

Uma prod que rotasse de visibilidade **perderia o portão de aprovação e os segredos de ambiente todos
os dias 1.º**, em silêncio. O §L9e foi escrito para um repositório de desenvolvimento; aplicado a uma
produção, desarma-a uma vez por mês.

---

## 6. A árvore promovida

**Lista de INCLUSÃO, e não de exclusão.** Uma lista de exclusões envelhece: nasce um ficheiro novo e
ele passa por omissão. Uma lista de inclusão falha fechada — o que não está lá, não viaja.

**Fica:**

`motor/` · `workers/` · `tools/` (só o que os workflows chamam) · `biblioteca/` (catálogo comercial,
planos, guia do professor) · `professores/` (só as escolas **daquele** ambiente) · `raiz/` ·
`porta/` · `modelo/` · `teste/` · `indices/` · `escola/<slug>/` e os ficheiros soltos de `escola/` ·
`apresentacoes/` (o fonte — ver abaixo) · `experimentos/propostas/` e `experimentos/lib-pacote.js` ·
`package.json` · `wrangler.<ambiente>.jsonc` ·
`.github/workflows/{derivados,gerar-ciclo,publicar,conferir}.yml` · `.github/actions/` ·
`.github/scripts/`

**Sai:**

`PLANEJAMENTO-LASTRO.md` · `PLANO-*.md` · `REGISTRO*.md` · `AGENTS.md` · `HANDOFF.md` ·
`ESTADO-ATUAL.md` · `CONGELAMENTO.md` · `PROTOCOLO.md` · `METODO.md` · `REGRAS.md` · `IDEIA-*.md` ·
`ARQUITETURA-*.md` · `TRANSFERENCIA-IA.md` · o resto de `experimentos/` · `img/` · `publicacao/` ·
`.github/skills/` · `.github/agents/` · `.github/instructions/`

**A regra que decide, e que substitui a lista de "o que o CI chama" (07/12/2026).** Três perguntas,
e a terceira é a que faltava: o que o CI **chama**, o que o motor **lê em execução**, e **o que um
gate lê**. A pergunta errada parece a certa, e a diferença custou cinco deploys falhados no beta, no
mesmo dia, todos da mesma família:

| o que faltava | como se manifestou |
|:--|:--|
| `apresentacoes/` (o deck) | `publicar` parou em «Identidade: consumidor declarado não existe» — um gate **lê** o deck |
| o **bit de execução** (20 ficheiros) | `derivados` parou em «tools/hash-ciclo.sh: Permission denied», e o `if` do workflow leu isso como «divergiu» e mandou reancorar um ciclo íntegro |
| `.github/scripts/` | os workflows **levados** chamam-nos; o job morreria em «No such file» |
| `experimentos/propostas/` | o `publicar` **executa** três bancadas de layout; «Cannot find module» |
| `experimentos/lib-pacote.js`, `escola/expurgar.js` | a clausura das bancadas: o filtro de `escola/` exigia uma pasta de escola e deixava os ficheiros soltos de fora |

O bit de execução é **conteúdo**: uma árvore escrita ficheiro a ficheiro nascia 0644 em tudo, e o
`git add` do destino regista o que o índice disser. A prova passou a exercitar a árvore (corre as
três bancadas e o `hash-ciclo.sh --check`), porque nenhuma asserção por nome apanharia uma clausura.

**Uma correção, medida a 06/12/2026.** Esta lista tinha `publicacao/` e **não devia**: ela não é
versionada na leaf (0 ficheiros no `git ls-files`) e o `publicar.yml` reconstrói-a antes de cada
deploy. Promover o artefacto quando o destino o sabe construir é levar a possibilidade de os dois
discordarem. Ficou de fora, e o `tools/promover.js` é quem a monta na origem.

**E cinco pastas que faltavam à lista, pela mesma medição:** `porta/` (lida pelo
`montar-publicacao`), `modelo/` (`check-schemas`), `teste/` (o motor lê-a em execução), `indices/`
(`check-indices`) e `escola/<slug>/` (os envelopes).

**Dois cuidados, e cada um já custou alguma coisa nesta casa:**

1. **`tools/` não sai todo.** O [`publicar.yml`](./.github/workflows/publicar.yml) chama
   `montar-publicacao.js` e `lib-shard.sh`; o [`derivados.yml`](./.github/workflows/derivados.yml)
   chama `regerar-derivados.js`; a conferência chama `check-identidade` e `check-pacote`. Enxugar
   demais quebra o deploy no sítio onde ele é mais caro.
2. **O `README.md` de cada pacote de ciclo fica.** Ele é copiado para `publicacao/` pelo
   `montar-publicacao.js` e **faz parte do produto** que a escola recebe. Não é documentação de
   planeamento, e já houve um caso em que a regra do `d.name !== 'README.md'` o teria deixado de fora.

---

## 7. A promoção

```
leaf ──(push: PAT com escrita só no repo do beta)──▶ beta ──(push: PAT com escrita só no repo da prod)──▶ prod
```

**Push nos dois saltos — e a prod não guarda credencial nenhuma.** A primeira redação dizia «push
para o beta, **pull** para a prod», e a prod guardava um token `contents:read` da leaf para
descarregar um Release. Isso **contradiz a regra que ela fixou a 06/12/2026** — *«a prod não pode ter
acesso a leaf e a beta»* —, porque ler é acesso. A correcção é a direcção: quem empurra é a origem,
e o destino não tem nada apontado para trás.

| | quem guarda o quê |
|:--|:--|
| leaf → beta | a leaf guarda um PAT fino com `contents:write` **só em `tmenegaz/danca-beta`** |
| beta → prod | o beta guarda um PAT fino com `contents:write` **só em `tmenegaz/danca-prod`** |
| **prod** | **nada.** Nenhum token, nenhum PAT, nenhuma chave que aponte para outro repositório ou outra conta |
| o que trava a prod | o **environment** com *required reviewers* — é para isto que existem os $4 do Team |

**O que isto custa, e não se esconde.** O beta passa a poder escrever na prod. É a consequência
inevitável de a prod não ter acesso a nada: alguém tem de empurrar. O que segura o risco não é o
âmbito da credencial — é o **portão de aprovação**: o commit chega ao repositório da prod e o
*deploy* espera por uma pessoa. Um beta comprometido escreve um commit; não põe código no ar.

**O manifesto dá integridade, não autoria — e a diferença importa.** Como a promoção viaja num
commit, o manifesto `sha256` por ficheiro prova que a árvore que a prod vai publicar é a que o
manifesto descreve (ninguém editou nada pelo caminho). **Não** prova que foi o beta que a aprovou:
quem prova isso é o marcador `Promovido-de:` mais a aprovação humana. Se um dia for preciso provar
autoria por criptografia, o caminho é assinar o commit da promoção e a prod verificar a assinatura —
fica dito como a evolução possível, e não como o que existe.

**O guarda nos dois destinos** recusa commits sem o marcador `Promovido-de: <owner/repo>@<sha>`. É a
lição do `pastaDaTurma` duplicado aplicada **antes de acontecer**: uma segunda cópia editável do
`motor/` é uma divergência à espera de silêncio, e a casa já pagou esse preço duas vezes num só dia.

**O manifesto é por ficheiro**, com `sha256` de cada um. É ele que permite a transferência de prova da
§8 — e é por ficheiro, e não um hash da árvore, porque o que importa é saber **exactamente o que
mudou**.

**O disparo (decidido a 04/12/2026).** O beta promove-se **sozinho** a cada verde na leaf — o beta só
vale se for barato de actualizar. A prod é **manual**, por tag (`prod-2026-12-04.1`) e com aprovação.

**Nada se apaga.** Recuar é promover a sha anterior; o histórico é linear.

---

## 8. O que a suite corre em cada camada

| camada | o que prova | quando | custo |
|:--|:--|:--|:--|
| **leaf** | que o **artefacto** está certo (identidade, schemas, provas, cadeia) | cada push | alto, e é aqui que deve ser |
| **beta** | que o artefacto **se comporta** com dados e cenários (browser, ciclo completo) | cada promoção | médio |
| **prod** | que o artefacto é **o mesmo que o beta aprovou**, e que **a configuração real** funciona | no deploy | baixo, por desenho |

**O princípio, numa frase:** a suite valida o **artefacto**. Se os bytes são os mesmos, repeti-la não
dá informação nenhuma.

**O que a prod acrescenta é o que só existe depois do deploy**, e é isso que ele verifica:

1. **A identidade do artefacto** — o manifesto do beta é comparado com a árvore promovida. O que não
   mudou está provado; o que mudou tem de ser provado.
2. **O *smoke* pós-deploy** — `/api/saude` devolve 200, uma página serve, o domínio resolve, a cadeia
   de proveniência fecha.
3. **O rollback pronto** — a sha anterior, a um comando de distância.

**O que a prod NÃO corre:** `provar-*` de browser, `check-identidade`, `provar-as-telas`. Não por
serem caros (são), mas porque medem um ficheiro que já foi medido e cujo `sha256` não mudou.

**O limite honesto desta poupança.** Se a promoção mexer num ficheiro — um `wrangler.jsonc` diferente,
por exemplo —, o hash muda e a transferência de prova deixa de valer **para esse ficheiro**. É por
isso que o manifesto é por ficheiro. A suite cresce em critério na leaf, onde ela é barata; a prod
paga só o que é novo.

---

## 9. O que não se leva

**REVOGADA A 08/12/2026, por decisão da proprietária.** A regra que segue nesta secção foi a que
presidiu à criação dos ambientes, e deixou de valer para a leaf: «o nosso leaf migra com tudo, com a
sujeira, com o que foi criado, com o que foi apagar, com tudo». A `clablun` foi restaurada na leaf
(pacote do git, dados do KV do beta, e nenhum pagamento — o livro da produção foi esvaziado a 07/12).
O texto fica como memória da decisão anterior; o relato e as fontes estão no `REGISTRO-2026.md`, na
entrada de 08/12/2026.

**Nenhuma escola criada é migrada.** As escolas de teste (Breu, Clablun) são desenvolvimento e não
sobrevivem à mudança: o ambiente novo nasce com o KV vazio, e as escolas nascem de novo quando fizerem
falta. **Não há migração de dados a fazer** — e é a decisão dela: *«a gente pode abandonar ela, porque
é teste aqui, é desenvolvimento […] nenhum lixo delas a gente leva.»*

**O que a leaf leva é o que ela já tem.** A leaf **não é enxugada**: fica com `.dev.vars`, `.env`,
os `ARQUITETURA-*.md`, os `PLANO-*.md`, o `REGISTRO`, os `experimentos/`, as `apresentacoes/` — e os
projectos-satélite que vivem dentro do `danca` (o `experimentos/pe`, o receptor local, os protótipos
de menu e de formulário). São processos em desenvolvimento e vão ser usados mais tarde. **O
`experimentos/` é a estante da leaf; não é lixo.**

**Três avisos, e são operacionais:**

1. **O expurgo é da proprietária.** Nenhum agente o corre. O caminho é o botão da página `danca`, com
   a confirmação que ele pede — e é irreversível.
2. **Há provas que medem contra `publicacao/breu`.** O
   [`provar-o-painel-das-salas.js`](./experimentos/provar-o-painel-das-salas.js) sai com «NÃO FEITO»
   se a árvore não estiver montada, e o mesmo vale para as que leem `publicacao/clablun`. Expurgar as
   escolas de teste **não reprova nada** — mas transforma essas provas em «não executado» até existir
   uma fixture. **Diz-se agora, em vez de se descobrir depois.**
3. **A âncora de proveniência não é afectada.** Expurgar uma escola remove a pasta dela, não a
   cadeia das outras. E a `.fipp` da leaf não precisa de reancoragem por causa deste plano: nenhuma
   fonte de ciclo é tocada.

---

## 10. O custo

| linha | hoje (tudo no gratuito) | no dia em que a prod for paga |
|:--|--:|--:|
| Cloudflare — 3 contas Free | $0 | **$5** (só a conta da prod) |
| Resend — só a prod envia | $0 | **$20** (só acima de 3.000/mês) |
| GitHub — **Pro**, os três repositórios | $0 (ainda Free) | **$4** |
| GitHub — minutos | $0 (leaf pública = ilimitado; franquia de $18 cobre o resto) | $0 até 1 500 aulas/mês |
| DeepSeek — recarga, variável | **$20** | $20 |
| **total** | **$20 ≈ R$ 108** | **$49 ≈ R$ 264,60** |

**O custo do GitHub com o crescimento, medido** (2 min por aula, $0,006/min): a franquia do Pro são
3 000 min = **1 500 aulas/mês**. Além disso, **$0,012 por aula** — e uma escola do plano base são 130
aulas, isto é **$1,56 ≈ R$ 8,42 por mês**, contra os R$ 69,90 que ela paga. O CI é 12% da receita
dessa escola, e nunca é a linha que decide.

**A meta de equilíbrio muda com isto, e o painel tem de dizer as duas.** O bloco «Quantas escolas
pagam este custo» (04/12/2026) calcula com os $49, porque projecta o dia em que a prod for paga. Com
os **$20 de hoje**, o equilíbrio são **2 escolas do Básico** (R$ 139,80) — não 4. O bloco passa a
mostrar **as duas linhas**: o custo de hoje e o custo do dia em que a produção for paga.

**E o número da DeepSeek é orçamento, não fatura.** Os $20 são **recarga**, não mensalidade: o consumo
medido em três leituras no mesmo dia foi **$0,45**. O tecto honesto para a conta de equilíbrio é
$20/mês, com gasto real muito abaixo.

---

## 11. As provas

| prova | o que afirma |
|:--|:--|
| `provar-promocao.js` | a árvore promovida tem os caminhos obrigatórios e **nenhum** dos excluídos; `motor/` é byte-a-byte igual à leaf |
| `provar-guarda-da-promocao.js` | um commit sem o marcador é **recusado**; com o marcador, aceite — e o guarda já se viu recusar |
| `provar-isolamento.js` | o token do beta **não** lê nem escreve uma chave do namespace da prod (404, e não vazio); e o da leaf idem. A sonda manual de 05/12/2026 (§3.1) é o desenho desta prova |
| `provar-nao-revela-a-origem.js` | a árvore publicada e o bundle **não contêm** `github.com/tmenegaz`, o nome do repositório nem o endereço `workers.dev` |
| `provar-arvore-publicada.js` | o que o deploy empacota é `motor/` + assets, e nenhum `.md` de planeamento viaja |

**A primeira a escrever é `provar-nao-revela-a-origem.js`, e ela nasce VERMELHA.** O achado da §4 é o
seu primeiro caso: o link existe hoje, em três pacotes. Uma prova que nunca se viu falhar não é uma
prova — é uma formalidade.

---

## 12. O que fica por decidir

**Os nove ficheiros servidos que nomeiam a bancada (medido a 06/12/2026).** O que a montagem publica
tem nove ficheiros que citam `experimentos/` numa descrição ou num comentário: o `nav.js`, o
`lib-vistas.js`, o `elicitacao-schema.json` e as cópias de cada pacote. O `style.css` já foi
corrigido. Os outros ficam — são dez ficheiros congelados (`tools/templates/`, `porta/`) e mexer
neles é um commit próprio, não uma nota de rodapé do passo 7. **O que decide a altura é a
visibilidade**: hoje o repositório é público por decisão dela, e nesse dia a citação não revela nada
que o `git clone` já não dê. Quando ele for privado, estes nove são os primeiros a corrigir.


1. **O correio da leaf e do beta** — não enviar (§1, recomendado) ou uma segunda conta Resend.
2. **O domínio de marca da prod**, e a data a partir da qual o `padd.com.br` deixa de ser domínio de
   teste. A nota do `dominio-da-escola.js` tem de ser corrigida nessa altura.
3. **A organização dos projectos-satélite** — o `experimentos/` guarda protótipos que ela vai usar
   mais tarde (*«a gente pode até pensar numa forma de organizar melhor isso»*). Fica como pauta
   própria, não como parte deste plano.
4. **A máquina do runner próprio** — esta, ou uma dedicada. Enquanto for esta, o CI depende de ela
   estar ligada.
5. ~~**O nome do repositório em cada organização**~~ — **resolvido a 06/12/2026**: no cenário B os
   três ficam no mesmo owner e não podem chamar-se todos `danca`; são `danca`, `danca-beta` e
   `danca-prod`. Renomear é um clique, e nenhum workflow depende do nome ainda.

---

## 13. A ordem

1. **Este documento aprovado** — e a entrada no `REGISTRO-2026.md`.
2. **Corrigir o achado da §4** — o link do repositório sai do HTML publicado, e
   `provar-nao-revela-a-origem.js` nasce vermelha e passa a verde. *É o único passo que não toca em
   conta nenhuma, e o primeiro por isso.*
3. ~~Criar as contas Cloudflare **B** (leaf) e **C** (beta) — mesmo login.~~ **FEITO a 05/12/2026**
   — §3.1. *Reversível, e as duas estão vazias.*
4. ~~Criar os namespaces de KV de cada conta.~~ **FEITO a 05/12/2026** — `leaf`, `beta` e `prod`,
   com os ids na §3.1, e a matriz de isolamento medida por tentativa.
5. ~~Criar as organizações e os dois repositórios.~~ **FEITO a 06/12/2026, com outra forma:** não
   há organizações (cenário B). Os repositórios **`tmenegaz/danca-beta`** e **`tmenegaz/danca-prod`**
   foram criados **vazios e privados** na conta pessoal. Falta **subscrever o Pro ($4)** — sem ele,
   um repositório privado não configura o portão de aprovação da prod.
6. **Retirar a rotação do §L9e** — ~~incluindo o lembrete do dia 1.º no painel~~ **FEITO a
   06/12/2026**, em quatro sítios: o aviso, a célula e a caixa da migração em `painel-html.js`, a
   linha `github-free` em `monitoramento.js`, dois docblocks em `leitura-do-monitor.js` e um
   comentário em `raiz.js`. E a prova **inverteu-se**: exigia o texto «no dia 1.º ele volta a
   privado» — uma asserção que prende o defeito no sítio — e passa a proibir qualquer data.
   **A segunda metade — tirar a leaf da conta A — está BLOQUEADA por uma regra da Cloudflare**,
   medida também a 06/12: **o Worker de uma rota tem de estar na conta dona da zona**, e
   `padd.com.br` é da conta A. Ver a **§14 risco 2b**, e a escolha que isso deixa em aberto.
   **O runner próprio NÃO se constrói** (§5.1): com o repositório público, os minutos já são
   gratuitos, e um runner na máquina do `.dev.vars` executa código do repositório nessa máquina.
   *O defeito 1 — o token da prod alcançar a leaf — já fechou a 06/12/2026.*
7. `tools/promover.js` + as provas da §11. **Antes de qualquer push para o beta.**

6b. **A LEAF E O BETA SAEM DA CONTA A — e é aqui que o passo 6 se completa.** A escolha é a
   **(iii)** da §14 risco 2b: a escola vem no caminho. **EXECUTADO a 06/12/2026** — o código
   (`provar-escola-por-caminho`, 21/21) e a viragem: os dois Workers da leaf publicados **na conta
   B**, medidos ao vivo. Ver o `REGISTRO-2026.md` para os números.

   O *workers.dev subdomain* da conta B é **`lastro-leaf`**. Os quatro gestos que eram dela foram
   feitos: os segredos `CLOUDFLARE_API_TOKEN_PROD` e `CLOUDFLARE_ACCOUNT_ID` no repositório, e a
   `SENHA_RAIZ` no Worker novo — sem ela o painel responde **500** (*fail-closed*, medido).
   O que está versionado, e agora no ar: `PADD_KV` no namespace `leaf` (`4ec87401…`), a `var`
   `ESCOLA_POR_CAMINHO` no shard, o `HOST_DONO`/`HOST_PUBLICO` do painel em `…workers.dev`, e os
   **sete** `CLOUDFLARE_ACCOUNT_ID` dos três workflows a virem de `secrets.CLOUDFLARE_ACCOUNT_ID`.
8. **Beta no ar, com duas escolas de cenário — FEITO a 06/12/2026.** O subdomínio `lastro-beta`
   criado no painel da conta C; os dois Workers (`danca` e `lastro-teste`) publicados lá; os
   segredos postos; o mapa semeado; e as duas escolas (`breu`, `clablun`) clonadas do prod com o
   `experimentos/clonar-escola.js`. Medido: `/breu/api/saude` e `/clablun/api/saude` **200** com
   `origem: "caminho"`, o Estúdio do `breu` **200**, as duas senhas aceites (`2805` professor,
   `123` direção), e a **mestra igual à dos outros dois** (`impressao: 62960bc8` nos três — a
   cifra é compatível entre ambientes).

   **O «ciclo completo de ponta a ponta» NÃO passou, e não é do beta:** é o **risco 9** — o
   repositório do GitHub está escrito à mão em 42 sítios, e no beta aponta para a leaf. Até ser
   corrigido, o beta não gera (o `GITHUB_TOKEN` foi removido de propósito: falhar é melhor do que
   escrever no sítio errado).

8b. ~~**O repositório por ambiente.**~~ **FEITO a 06/12/2026, medido.** `motor/servidor/ambiente-do-github.js`
   (`donoDoGitHub`/`repoDoGitHub`/`doGitHub`, e `doProcesso` para as duas pontes de Node); os **41
   sítios** substituídos em sete ficheiros; as duas `var` `GITHUB_DONO`/`GITHUB_REPO` nos dois
   `wrangler.*.jsonc`; e o `tools/promover.js` a trocá-las por ambiente (`danca-beta`, `danca-prod`).
   `provar-repo-por-ambiente` **12/12** — e a §3 dela substitui o `fetch` global e lê a URL que sai,
   em vez de confiar na função.

   **O que continua em falta, e é dela.** O `GITHUB_TOKEN` do beta: um PAT fino com
   `contents: write` **só** em `tmenegaz/danca-beta`. Sem ele o beta serve páginas e não gera —
   *fail-closed*, e é o estado actual.
9. Prod com tag e aprovação, e a segunda instância do painel.
10. Repontar `*.padd.com.br/*` do `lastro-teste` para o `lastro-prod`, e **só então** expurgar as
    escolas de teste antigas. *É o único passo com janela de indisponibilidade.*

---

## 14. Riscos declarados

1. **A zona `padd.com.br` fica na conta A, que é a da prod** — e a rota `*.padd.com.br/*` hoje aponta
   ao shard de teste. A mudança de rota é o passo 10, e é o único irreversível em termos de endereço.
2. ~~**O token da prod alcança a leaf e o beta.**~~ **FECHADO a 06/12/2026.** Medido a 05/12: `PUT` e
   `DELETE` no KV da leaf devolviam **200**. A correcção foi a substituição por um **Account API
   Token da conta A** (§3.2), e a prova mede-a: o `/accounts` do token da prod mostra **uma conta
   só**, e a §E diz «não escreve no namespace da leaf nem no do beta». A prova passou a 32/32 e saiu
   da linha de base. **Partiu três permissões no caminho** — ver a §3.3, que é a parte que fica.
2b. **O token da leaf alcança a conta da prod.** Defeito **diferente** do anterior, e não se fecha
   com âmbito: a leaf publica `danca` e `lastro-teste` na conta A, que é a conta da prod. Enquanto o
   fizer, um erro na leaf pode tocar no que a prod vai ser. Fecha no **passo 6**, quando a leaf
   deixar de publicar na conta A. A direcção contrária — a leaf e o beta não alcançam a prod — já
   está medida e verde.

   **E o mecanismo é o CI, não só o Workers — medido a 06/12/2026.** O `CLOUDFLARE_ACCOUNT_ID`
   `2628f36f…` está **escrito à mão em sete sítios** de três workflows (`publicar` 2, `criar-escola`
   4, `gerar-ciclo` 1), e os sete usam `secrets.CLOUDFLARE_API_TOKEN` — que desde 05/12 é o token
   **da prod**. Ou seja: o CI do repositório `danca` (a leaf) publica a leaf **dentro da conta da
   prod**, com a credencial da prod. Isto não veio do desenho; veio da substituição de token de
   05/12, e é o que faz do passo 6 mais do que uma arrumação.

   **A lei que o bloqueia, e não é contornável no plano gratuito.** O Worker de uma rota tem de
   estar **na conta dona da zona**. `padd.com.br` está na conta A; a conta B não tem zona nem
   Workers (medido: `kv namespace list` do token da leaf devolve **um** namespace, o `leaf`). O
   *subdomain setup* — um subdomínio configurado como zona própria noutra conta — é **Enterprise**,
   portanto não serve. Restam duas formas, e a escolha é dela:

   | | o que se faz | o que se perde |
   |:--|:--|:--|
   | **(i) a leaf muda de endereço** | `danca` e `lastro-teste` vão para a conta B e passam a viver em `*.workers.dev`, com a zona `leaf` no `PADD_KV` | o **shard deixa de servir escola nenhuma** em `workers.dev` («a escola não se inventa», `mapa-de-escolas.js`) — a saída é **`ESCOLA_SLUG`**, um Worker por escola de teste (linha 141); e o endereço próprio de uma escola nova nasce **PENDENTE** sem zona (`dominio-da-escola.js`) |
   | **(ii) a leaf fica na conta A** | nada muda hoje | o defeito 2b continua aberto até ao passo 10, e a leaf e a prod partilham conta |
   | **(iii) a escola vem no CAMINHO** — **A ESCOLHA DELA, a 06/12/2026** | a leaf e o beta vão para as contas deles e o shard serve cada escola em `…/<escola>/…`, com `ESCOLA_POR_CAMINHO=sim`; ver a §13 passo 6b | **nada que se use.** O shard é o mesmo nos três («eu não vejo muito sentido em a gente ter um ambiente de produção que não é o espelho do ambiente de desenvolvimento») e o consumo medido na leaf passa a prever o da prod | o endereço da escola muda de forma; a separação público/painel por HOST só é vivida na prod. **E a prod não sente nada:** a origem nova só entra quando o host não resolveu e a `var` a autoriza |

   **O que a escolha não muda:** o `PADD_KV` dos dois configs é o `2ee331c7…`, **da conta A** — a
   leaf escreve hoje no KV da conta da prod, e é essa a parte que uma mudança de endereço corrige de
   graça.
3. ~~**O runner próprio na máquina que guarda o `.dev.vars`**~~ — **não se constrói** (§5.1). Com o
   repositório público os minutos já são gratuitos, e um runner na máquina do `.dev.vars` executa
   código do repositório nessa máquina. O risco deixa de existir por não existir a peça.
3b. **O código está público, por decisão dela, até ao anúncio da venda.** Medido a 06/12/2026: o
   README responde **200** a um pedido anónimo. `motor/`, `tools/`, os planos e a tabela de preços são
   legíveis por qualquer pessoa. **Isto não é um defeito a corrigir** — é uma decisão declarada, com
   gatilho («quando os testes do beta e da prod estiverem feitos e eu for anunciar»). O que se pede à
   próxima sessão é só isto: **não a tornar privada automaticamente, por data ou por qualquer outra
   regra**.
4. **Três cópias do `motor/`** — mitigado pelo guarda e pelo manifesto. Se o guarda for contornado
   uma vez, a divergência é silenciosa e cara.
5. **A leaf deixa de ser o que está no ar** — o ciclo passa a ter três passos, e isso custa tempo.
   É a factura real deste plano, e é em tempo, não em dinheiro.
6. **O painel de controlo é uma instância por ambiente** — três `PADD_KV`, três lugares onde olhar.
7. **A pasta `experimentos/` na leaf é a única cópia dos protótipos.** Não há cópia em lado nenhum, e
   o GitHub não é backup. Fica dito: é um risco que já existe hoje, e este plano não o aumenta nem o
   resolve.
8. ~~**A `SENHA_MESTRA` pode não ser a mesma nos três ambientes.**~~ **FECHADO a 06/12/2026, com
   medida: é a mesma.** O `/api/cofre` da prod e o da leaf devolvem ambos `impressao: 62960bc8`. A
   chave de cada escola é **derivada** da mestra, e com a mesma mestra a promoção não corre o risco
   de cifrar num ambiente e não abrir no outro.

   **O que se pensava, e porque estava errado — fica escrito porque o erro é reutilizável.** Às
   18:12 medi que a `SENHA_RAIZ` de `tools/.senhas-locais` era recusada pela produção, e escrevi
   isso como um facto do sistema. Era um retrato do **ficheiro**, e o ficheiro estava a mudar por
   baixo dela: às 18:22 lá estava a senha real, e a mesma linha passou a responder **200** na prod.
   É a família do «o worktree não sabe que o remoto mudou» — a pergunta «o que o ficheiro diz?» e a
   pergunta «o que o sistema tem?» não são a mesma pergunta.

   **O que se guarda disto, e é operacional.** A mestra existe em **dois sítios**: o
   `.senhas-locais` (local, fora do Git) e o segredo dos Workers. Não há terceiro. Se as duas contas
   forem apagadas sem a ler primeiro, perde-se a chave que cifra todos os acompanhamentos. A
   recuperação é `POST /api/cofre` com o `Basic` do painel — a rota existe desde 25/11 e devolve a
   chave e a impressão digital, de propósito, «para comparar num relatório sem mostrar a chave».

9. **O repositório do GitHub está escrito à mão em 42 sítios do `motor/` — e no beta isso aponta para
   a leaf.** Medido a 06/12/2026: `grep "dono: 'tmenegaz'"` dá **42** ocorrências em sete ficheiros
   (`bastidores.js` 28, `cloudflare.js` 6, `node.js` 4, e um em cada um de `produtos.js`,
   `producao.js`, `disparar.js` e `raiz.js`). O padrão certo **existe** — `env.GITHUB_DONO ||
   'tmenegaz'` e `env.GITHUB_REPO || 'danca'`, em `bastidores.js:29075` e
   `linhas-de-base-repo.js:588` — mas foi aplicado em **dois** sítios de quarenta e dois.

   **Provado, sem escrever nada no GitHub.** Trocar o parâmetro muda o alvo:
   `repo: 'danca'` → `POST api.github.com/repos/tmenegaz/danca/actions/workflows/gerar-ciclo.yml/dispatches`;
   `repo: 'danca-beta'` → o mesmo, com `danca-beta`. O `motor/` não é congelado, portanto a
   correcção não precisa de motivo declarado — precisa de uma função única e de um commit que mexa
   nos sete ficheiros de uma vez.

   **A consequência, no beta de hoje.** Um professor que gerasse um ciclo no beta dispararia o
   workflow **no repositório da leaf**, com o token da leaf. É a mesma família do
   `CLOUDFLARE_ACCOUNT_ID` escrito à mão (que se corrigiu a 06/12): a identidade do ambiente no
   código, a funcionar por acidente enquanto só há um ambiente.

   **Mitigado até ser corrigido:** o `GITHUB_TOKEN` foi **removido** do beta a 06/12/2026. Sem ele o
   motor não escreve — falha e di-lo, em vez de escrever no sítio errado. O beta serve páginas, e
   não gera. É *fail-closed* e é o que se quer até o passo 8b.

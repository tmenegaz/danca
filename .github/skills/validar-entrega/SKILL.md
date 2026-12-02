---
name: validar-entrega
description: 'Use when: validar uma entrega ou uma alteração deste repositório — correr as provas do escopo, as conferências estáticas pertinentes e produzir um relatório com quatro estados (aprovado, reprovado, não executado, inconclusivo) e evidência em disco. Cobre o escopo por caminhos alterados, a leitura do ambiente, a linha de base das provas vermelhas, e a fronteira com o `ciclo-auditor` e com os portões do `pre-commit` e do `conferir.yml`. Não julga conteúdo pedagógico e não substitui a auditoria.'
argument-hint: 'o que validar — ex.: "a entrega do financeiro", ou --mudou motor/servidor/painel-html.js'
---

# Validar uma entrega — medir, e dizer o que não foi medido

Esta skill **mede**. Ela corre as provas que cobrem o escopo, corre as conferências estáticas
pertinentes, e escreve um relatório que distingue quatro estados. O que ela **não** faz: julgar
conteúdo pedagógico (é do `ciclo-auditor`), substituir os portões (`pre-commit`, `conferir.yml`)
ou declarar aprovado o que não correu.

O executor é determinístico e não consome raciocínio do modelo:

```bash
node .github/skills/validar-entrega/scripts/validar.js --mudou <caminhos…>
```

## Quando usar

- Antes de dizer «está pronto» sobre uma alteração que toca `motor/`, `tools/`, `porta/` ou `raiz/`.
- Quando o pedido é «valide esta entrega» e se quer um laudo com evidência, e não uma impressão.
- Quando o `pre-commit` acusou provas e é preciso saber se são **regressão** ou dívida conhecida.
- Quando uma prova diz `NÃO FEITO` e é preciso distinguir «o produto quebrou» de «a máquina não tem
  a ferramenta».

**Não use** para auditar conformidade de ciclo (apelidos, lacunas, âncora `.fipp`) — isso é o agente
`ciclo-auditor`. **Não use** para gerar pacote — isso é `ciclo-entrega`.

## Os quatro estados

| Estado | Significa |
|:--|:--|
| **aprovado** | correu até ao fim, e passou |
| **reprovado** | correu, e falhou uma asserção |
| **não executado** | a prova declarou `NÃO FEITO` / falta a ferramenta — **não mediu** |
| **inconclusivo** | morreu no tecto de tempo, ou a saída não tem veredicto |

A doutrina completa — e por que cada um destes já foi confundido neste repositório — está em
[`./references/estados.md`](./references/estados.md). **Leia antes de interpretar o relatório.**

## Procedimento

1. **Ambiente.** `… validar.js --ambiente` (≈ 50 ms). Ele mede Node, git, `node_modules`, Chrome,
   `puppeteer-core`, `.dev.vars` e a linha de base. Um item **fatal** ausente interrompe: validar
   sem `node_modules` mediria a ausência, não a entrega.
2. **Escopo.** Por omissão, a árvore de trabalho (`git status --porcelain`), incluindo o destino de
   uma renomeação. `--mudou` declara os caminhos; `--desde origin/main` acrescenta o que já foi
   commitado; `--tudo` corre todas as provas (≈ 3 min — use para fechar um ciclo, não a cada edit).
3. **Seleção.** Quem decide que prova cobre que caminho é o `tools/correr-provas.js --listar`. A
   skill **não reimplementa** essa regra: uma segunda cópia divergiria no primeiro dia, e é a
   mesma família de erro do `if` que filtrava o título vazio no `check-pacote.js`.
4. **Execução.** Uma prova de cada vez, com tecto por prova (60 s por omissão). É o que permite
   atribuir o estado a **cada** prova — o runner só devolve um booleano, e é por isso que o
   `NÃO FEITO` e o tecto se perdiam.
5. **Estáticas.** `check-schemas` sempre; `check-sem-destruicao` e `check-identidade --sem-pacotes`
   quando o escopo toca `motor/`, `tools/`, `porta/`, `raiz/`; `check-github-headers` quando toca
   `motor/servidor/`. Nenhuma é pulada em silêncio: o relatório diz quais correram.
6. **Relatório.** `.validacao/<AAAA-MM-DDTHHMM>-<commit>/relatorio.md`, com ambiente, escopo,
   estáticas, as provas em tabela, o que não foi medido, a dívida conhecida e as métricas. A saída
   completa de cada prova que não passou fica em `provas/<nome>.log`.

## O que devolver ao utilizador

O script imprime **três linhas** — veredicto, escopo e caminho do relatório. É isso que entra no
contexto da conversa. **Não** se cola o relatório inteiro nem os logs: quem quiser lê-os abre o
ficheiro. Uma validação com 306 provas não cabe numa conversa, e não precisa.

```
validar: APROVADO SEM REGRESSÃO — 12 aprovada(s), 2 reprovada(s) (0 regressão), 0 não executada(s), 0 inconclusiva(s) · estáticas: 3/3 aprovadas
validar: 1 caminho(s) no escopo · commit bd39cbe9 · 5.3s
validar: relatório em .validacao/2026-12-01T1146-bd39cbe9/relatorio.md
```

`--json` devolve o mesmo em objecto, para quem for encadear noutro script.

## Opções

| Opção | O que faz |
|:--|:--|
| `--ambiente` | só verifica o ambiente (≈ 50 ms), sem correr prova nenhuma |
| `--mudou <caminhos…>` | declara o escopo; sem ele, vale a árvore de trabalho |
| `--desde=<ref>` | acrescenta ao escopo o que já foi commitado desde `<ref>` |
| `--tudo` | corre todas as provas versionadas (≈ 3 min com o tecto por omissão) |
| `--tecto=<s>` | segundos por prova (60 por omissão) |
| `--paralelo=<n>` | provas em paralelo (CPU por omissão) |
| `--objetivo="…"` / `--criterio="…"` | texto que entra no relatório, marcado como **declarado** |
| `--saida=<dir>` | destino da evidência (`.validacao/<carimbo>` por omissão) |
| `--sem-estaticas` | salta as conferências estáticas |
| `--ui` | corre os cenários de tela no navegador e junta-os ao relatório |
| `--json` | resumo legível por máquina no stdout |

## O que os veredictos querem dizer

| Veredicto | Exit | Leitura |
|:--|--:|:--|
| `APROVADO` | 0 | nada reprovado, nada não medido |
| `APROVADO SEM REGRESSÃO` | 0 | há provas reprovadas **na linha de base** — a dívida existe e não é deste commit |
| `APROVADO COM LACUNAS` | 0 | nada reprovado, mas alguma prova **não mediu** — não se conta como aprovada |
| `INCONCLUSIVO` | 2 | alguma prova não terminou (tecto) |
| `REPROVADO` | 1 | há **regressão**: uma prova que passava e deixou de passar |

O exit code é coerente com o `pre-commit`: **só a regressão fecha a porta**. E `INCONCLUSIVO` sai 2
para não se confundir com sucesso em script nenhum.

## As travas

- **Nunca «aprovado» sem saída 0.** Se a prova não correu, o estado é «não executado».
- **A linha de base isenta a novidade, não a reprovação.** Uma validação sobre 98 provas vermelhas
  conhecidas diz «sem regressão», e **lista** as vermelhas. Nunca «tudo certo».
- **Só leitura no repositório.** O script escreve apenas em `.validacao/`, que é ignorada pelo Git.
  Nada em `tools/` — está congelado — e nada nos dados.
- **Sem rede, sem segredos.** Não lê `.dev.vars`, não chama a API do Cloudflare, não vai ao ar. A
  conferência do que está publicado é `experimentos/provar-ambiente.js`, e é outra coisa.
- **Dado sensível fica em disco, local.** Screenshots do painel mostram nome de escola, CNPJ,
  contato e valores: por isso `.validacao/` não é versionada. Ver
  [`./references/evidencias.md`](./references/evidencias.md).

## A interface, quando a entrega é visual

Os cenários de tela medem o que **aparece** — a folha aplicada, a coluna que não cabe, o `404` que
deixa o script sem a função que ele chama. Corre-se com `--ui` (custa um navegador, 2–6 s por
cenário; é por isso que não é o modo por omissão):

```bash
node .github/skills/validar-entrega/scripts/validar.js --mudou motor/servidor/painel-html.js --ui
node .github/skills/validar-entrega/scripts/telas.js --cenario=financeiro --saida=/tmp/telas
```

Um cenário é um módulo em `scripts/cenarios/<nome>.js`, com contrato pequeno:

```js
module.exports = {
  nome: 'estudio-aluna',
  descricao: 'Cadastra uma aluna: a página real, o motor real, o payload guardado.',
  larguras: [1440, 390],
  segredos: ['senha-da-direcao'],        // trocados por «oculto» antes de tocar no disco
  async montar() { return { html, rotas }; },  // marcação DO MOTOR, a cada corrida
  async reiniciar() { /* KV limpo entre larguras, se o cenário grava */ },
  async interagir(page) { /* o gesto: preencher, clicar, submeter */ },
  async verificar(page, { trafego }) { return [{ rotulo: '…', ok: true, detalhe }]; },
};
```

### As rotas de `/api/` — o motor de verdade, e não um stub

`rotas` aceita três formas:

| Forma | Para quê |
|:--|:--|
| `{ status, corpo }` | resposta fixa, quando o que se mede não é a rota |
| `função ({ metodo, caminho, url, corpo, cabecalhos })` | chamar o **motor em processo** |
| `'*'` | a coringa: todo o `/api/` que não foi declarado |

A forma que interessa é a segunda. O `estudio-aluna` entrega as rotas a
`bastidores.fetch(new Request(…))` — **o mesmo código que corre em produção**, sem rede e sem
stub. É por isso que o `POST /api/bastidores/matricula` do cenário passa pela validação do CPF, pela
unicidade do apelido e pela trava do piso: o payload que a tela montou chega ao produto.

**Duas rotas ficam stubadas, e diz-se porquê:** `/api/bastidores/perfil` e `/api/bastidores/verbete`
vão ao GitHub (`lerPerfil`, catálogo de termos). A bancada não tem rede nem token — e pôr o
validador a falar com o exterior é o que o `AGENTS.md` proíbe. O stub é de **ambiente**, não de
produto, e está marcado no ficheiro do cenário.

### O que fica em disco

| Ficheiro | O que é |
|:--|:--|
| `<cenário>-<largura>px.png` | a tela depois do gesto |
| `<cenário>-inicial-<largura>px.png` | a tela antes do gesto |
| `<cenário>/trafego.json` | por pedido: método, caminho, **corpo enviado** e **corpo devolvido** |
| `telas.json` | o resumo de cada verificação, com a largura em que foi medida |

O corpo vem do **servidor**, não do browser: o `res.text()` do Chrome falha às vezes («No resource
with given identifier found») e deixaria uma resposta vazia sem haver defeito nenhum. Uma evidência
que às vezes falta é pior do que não a ter.

O resultado entra no relatório como **resultado de primeira classe**: uma tela reprovada não está
na linha de base, portanto é **regressão** e fecha a porta; uma tela não medida é **lacuna**. Não
há uma segunda régua para a interface — seria uma segunda resposta à mesma pergunta.

**Sem Chrome é «não executado».** `lib-bancada.js` lança um erro marcado com `naoExecutado`, e o
runner traduz para o quarto estado. Nunca «aprovado», nunca «reprovado».

## Onde ficam as evidências — e o que viaja

Duas pastas, dois donos:

| Pasta | O que tem | No Git? |
|:--|:--|:--|
| `.validacao/<carimbo>/` | **tudo**: relatório, ambiente, logs das provas, `telas.json`, `trafego.json` e as **PNG** | não |
| `validacoes/<carimbo>/` | só **texto**: relatório, ambiente, `telas.json`, `trafego.json` | **sim** |

A publicação é pedida, não forçada:

```bash
node .github/skills/validar-entrega/scripts/validar.js --mudou … --ui --publicar
# validar: texto publicado em validacoes/2026-12-01T2337-461ca8c9 (5 ficheiro(s), sem imagens)
```

**Porque é que as imagens não viajam.** Um screenshot do painel mostra nome de escola, CNPJ, contato
e valores — é dado comercial, e o histórico deste repositório é público por rotação. O `.gitignore`
bloqueia `validacoes/**/*.png` (e jpg, webp, gif, pdf), e a publicação nem as copia: duas travas
para o mesmo risco, porque uma só é uma promessa.

**O que é trocado antes de o ficheiro existir.** O token da sessão, o `senha`, o `authorization`, o
`Bearer`/`Basic` e o caminho absoluto desta máquina saem como «oculto» / `.`. Em JSON a redação é
**estrutural** (percorre os valores e troca os campos por nome); em texto, é por **forma** (o token
tem `eyJ…`, o cabeçalho tem `Bearer `). O que não é credencial atravessa intacto — e há prova disso,
porque uma redação que mutila a evidência é tão má como uma que a expõe.

O relatório publicado leva uma **nota** a dizer que as imagens ficaram locais e como as reproduzir.
Um relatório versionado que apontasse para `.validacao/` sem essa nota mandaria quem o lê procurar
uma pasta que não existe no clone.

## A bancada — e por que ela não vai ao ar

`scripts/lib-bancada.js` serve a página em `127.0.0.1`, porta efémera, com `/assets/*` vindo de
`tools/templates/` (incluindo as **renomeações do deploy**: `style.css` ← `ciclo.css`,
`favicon.svg` ← `marca/favicon.svg`) e as rotas `/api/*` que o cenário declara. Uma rota não
declarada responde **501**, não 200 com `{}` — uma resposta vazia faz a página parecer que funcionou.

**Não se usa o `wrangler dev` para isto.** Ele precisa de `.dev.vars` (que não está no repositório)
e sobe um Worker com KV, GitHub e Cloudflare — três serviços para medir a largura de uma coluna.
Depois do episódio de 18/10/2026, quando a cota diária do KV acabou e os endpoints de estado
passaram a responder 500 («sem apelido» em todas as fichas), o `AGENTS.md` fixou a regra: **mede-se
na bancada local, e ao ar vai-se uma vez por escola, no fim.**

A stack é **Puppeteer** (01/12/2026), e `puppeteer-core` está declarado em `devDependencies`. Não é
Playwright por uma razão medida: 61 provas já usam Puppeteer, e um segundo Chromium seria a
infraestrutura duplicada que este projeto proíbe. `lib-bancada.js` resolve o pacote **do
repositório primeiro** e só depois o do `@marp-team/marp-cli` global — a ordem inversa é o que
fazia duas provas saírem `NÃO FEITO` numa máquina sem o marp.

## Critério de conclusão

A validação está feita quando o relatório existe, o veredicto tem evidência correspondente, e as
provas não executadas estão **nomeadas com a razão**. Um relatório que termine sem a secção «O que
não foi medido» está incompleto, mesmo que o veredicto seja `APROVADO`.

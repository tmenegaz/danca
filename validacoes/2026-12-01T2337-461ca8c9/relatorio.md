# Relatório de validação — INCONCLUSIVO

| | |
:--|:--
**Quando** | 2026-12-01 23:37 (UTC-03:00)
**Commit** | `461ca8c9` — feat(estrutura): a validação guarda o payload — cadastrar uma aluna, do gesto à resposta
**Ramo** | `main`
**Escopo** | --mudou — 1 caminho(s)
**Duração** | 29.1s
**Evidência** | `.validacao/2026-12-01T2337-461ca8c9/`

## Escopo

- `motor/servidor/painel-html.js`

## Ambiente

| Item | Estado | Detalhe |
:--|:--|:--
| Node.js | ok | 22.23.5 |
| git | ok | git version 2.53.0 |
| repositório | ok | árvore git presente |
| node_modules | ok | instalado |
| jsdom | ok | resolvido |
| esbuild | ok | resolvido |
| wrangler | ok | resolvido |
| Chrome | ok | /usr/bin/google-chrome |
| puppeteer-core | ok | resolvido |
| .dev.vars | ok | presente |
| linha de base | ok | experimentos/provas-vermelhas.json |
| árvore | incompleto | 5 caminho(s) por commitar |

## Conferências estáticas

| Conferência | Estado | Tempo |
:--|:--|--:
| `schemas` | aprovado | 0.2s |
| `sem-destruicao` | aprovado | 1.6s |
| `github-headers` | aprovado | 0.3s |
| `identidade` | aprovado | 3.6s |

## Provas

**35** prova(s): 30 aprovada(s), 4 reprovada(s), 0 não executada(s), 1 inconclusiva(s).

| Prova | Estado | Tempo | Marca | Causa |
:--|:--|--:|:--|:--
| experimentos/provar-a-carencia-nao-se-burla.js | `reprovado` | 5.4s | linha de base (não é regressão) | FALHOU — 49/58 asserção(ões). |
| experimentos/provar-financeiro-da-escola.js | `reprovado` | 8.1s | linha de base (não é regressão) | FALHOU — 148/155 asserção(ões). |
| experimentos/provar-financeiro.js | `reprovado` | 0.7s | linha de base (não é regressão) | FALHOU — 55/58 asserção(ões). |
| experimentos/provar-o-relogio-nao-mente.js | `reprovado` | 2.5s | linha de base (não é regressão) | FALHOU — 27/30 asserção(ões). |
| experimentos/provar-as-telas.js | `inconclusivo` | 20.0s | lacuna nova | passou o tecto de 20s |
| experimentos/provar-a-analitica-do-cloudflare.js | `aprovado` | 0.2s |  |  |
| experimentos/provar-a-cobranca-pix.js | `aprovado` | 0.6s |  |  |
| experimentos/provar-a-cota-em-aulas.js | `aprovado` | 0.1s |  |  |
| experimentos/provar-a-escola-do-consultor.js | `aprovado` | 0.5s |  |  |
| experimentos/provar-a-escola-em-consultoria.js | `aprovado` | 0.6s |  |  |
| experimentos/provar-a-velocidade-do-monitoramento.js | `aprovado` | 0.1s |  |  |
| experimentos/provar-abas.js | `aprovado` | 3.2s |  |  |
| experimentos/provar-acoes-da-linha.js | `aprovado` | 4.2s |  |  |
| experimentos/provar-cofre-e-shard.js | `aprovado` | 7.7s |  |  |
| experimentos/provar-conciliacao-do-painel.js | `aprovado` | 5.4s |  |  |
| experimentos/provar-escola-a-nascer.js | `aprovado` | 6.6s |  |  |
| experimentos/provar-monitoramento.js | `aprovado` | 6.0s |  |  |
| experimentos/provar-o-cadastro-do-consultor.js | `aprovado` | 0.5s |  |  |
| experimentos/provar-o-contador.js | `aprovado` | 0.8s |  |  |
| experimentos/provar-o-contrato-em-vigor.js | `aprovado` | 2.8s |  |  |
| experimentos/provar-o-copiar.js | `aprovado` | 6.0s |  |  |
| experimentos/provar-o-fim-do-convite.js | `aprovado` | 3.4s |  |  |
| experimentos/provar-o-financeiro-que-fica.js | `aprovado` | 0.4s |  |  |
| experimentos/provar-o-link-do-consultor.js | `aprovado` | 0.7s |  |  |
| experimentos/provar-o-livro-do-consultor.js | `aprovado` | 0.4s |  |  |
| experimentos/provar-o-plano-do-convite.js | `aprovado` | 2.6s |  |  |
| experimentos/provar-o-ponto-de-migracao.js | `aprovado` | 0.1s |  |  |
| experimentos/provar-o-valor-que-nao-se-apaga.js | `aprovado` | 0.4s |  |  |
| experimentos/provar-os-contratos.js | `aprovado` | 0.3s |  |  |
| experimentos/provar-os-dados-da-escola.js | `aprovado` | 0.1s |  |  |
| experimentos/provar-paginacao.js | `aprovado` | 9.9s |  |  |
| experimentos/provar-painel.js | `aprovado` | 0.4s |  |  |
| experimentos/provar-recriar-escola.js | `aprovado` | 4.2s |  |  |
| tela:estudio-aluna | `aprovado` | 0.0s |  |  |
| tela:financeiro | `aprovado` | 0.0s |  |  |

## Telas

Medidas num navegador local, na bancada (`scripts/lib-bancada.js`); as imagens estão em `.validacao/2026-12-01T2337-461ca8c9/telas/`.

| Cenário | Estado | Motivo |
:--|:--|:--
| estudio-aluna | `aprovado` |  |
| financeiro | `aprovado` |  |

O detalhe de cada verificação, com a largura em que foi medida, está em `.validacao/2026-12-01T2337-461ca8c9/telas/telas.json`.

O payload enviado e a resposta recebida, por pedido, estão em:

- `.validacao/2026-12-01T2337-461ca8c9/telas/estudio-aluna/trafego.json` — 62 pedido(s) com corpo
- `.validacao/2026-12-01T2337-461ca8c9/telas/financeiro/trafego.json` — 3 pedido(s) com corpo

## O que não foi medido

- `experimentos/provar-as-telas.js` — inconclusiva: passou o tecto de 20s.
- ambiente: árvore — 5 caminho(s) por commitar.

## Dívida conhecida (não é regressão deste commit)

Estas provas já falhavam antes deste escopo — `experimentos/provas-vermelhas.json`.
Continuam **reprovadas**; o que a linha de base diz é que a reprovação não é nova.

- `experimentos/provar-a-carencia-nao-se-burla.js` — `reprovado`
- `experimentos/provar-financeiro.js` — `reprovado`
- `experimentos/provar-financeiro-da-escola.js` — `reprovado`
- `experimentos/provar-o-relogio-nao-mente.js` — `reprovado`

## Métricas

| Métrica | Valor |
:--|:--
| Provas medidas | 35 |
| Tempo de parede | 29.1s |
| Evidências em disco | 5 log(s) |
| Chamadas ao modelo | **não medido** — a sessão não expõe consumo de tokens |
| Tokens de entrada/saída | **não medido** — mesma razão |

## Como reproduzir

```bash
node .github/skills/validar-entrega/scripts/validar.js --mudou motor/servidor/painel-html.js
```

As saídas completas das provas que não passaram estão em `.validacao/2026-12-01T2337-461ca8c9/provas/`.

---

**Nota da publicação.** Esta cópia está versionada em `validacoes/2026-12-01T2337-461ca8c9/`. As imagens (`*.png`) **não** estão: ficaram na máquina onde a validação correu, em `.validacao/2026-12-01T2337-461ca8c9/telas/`, porque um screenshot do painel mostra nome de escola, CNPJ, contato e valores. Para as reproduzir, corra o comando da secção «Como reproduzir» — as telas são geradas de novo.

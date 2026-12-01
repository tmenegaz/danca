# Evidência — o que se guarda, e o que nunca se guarda

Evidência é o que separa «eu conferi» de «eu acho». Ela fica **em disco**, organizada, e o
relatório aponta para ela por caminho — não a copia para o contexto do modelo. Uma sessão que
carrega seis screenshots de 1 MB para «ver como ficou» gasta a cota da conversa e não ganha
informação que o caminho do ficheiro não desse.

## Onde

`.validacao/<carimbo>/`, na raiz do repositório, **ignorada pelo Git**.

O `<carimbo>` é `AAAA-MM-DDTHHMM-<commit-curto>` — ordenável por nome, e datável contra o commit
que se validou. Sem isso, dois relatórios da mesma tarde não se distinguem.

```
.validacao/2026-12-01T1542-bd39cbe9/
├── relatorio.md          o laudo legível
├── ambiente.json         o retrato do ambiente, legível por máquina
├── provas/               a saída COMPLETA das provas que não passaram
│   └── provar-abas.log
└── (fase 3) telas/       screenshots e o log do console do navegador
```

## O que se guarda

| Evidência | Por quê |
|:--|:--|
| A saída completa de cada prova que não passou | é o que permite reproduzir, sem correr de novo |
| O ambiente medido (versões, presença de ferramentas, estado da árvore) | «passou na minha máquina» deixa de ser desculpa |
| O commit exato | um relatório sem commit é um relatório sobre nada |
| O escopo (os caminhos que dispararam a seleção) | o recorte é parte do resultado |

## O que NUNCA se guarda

- **Segredos.** Nada de `tools/.senhas-locais`, `.dev.vars`, tokens, ou o conteúdo de variáveis de
  ambiente. O `pre-push` já confere o que é versionado; esta regra vale para o que fica **em disco**
  e para o que for colado no relatório.
- **Dado pessoal ou comercial em claro.** Um screenshot do painel mostra nome de escola, CNPJ,
  contato e valores. Por isso `.validacao/` **não é versionada** — e, quando a Fase 3 existir, o
  screenshot de um ecrã com dado de escola é local, nunca anexado a um issue ou a um PR.
- **Acompanhamentos** de alunas, cifrados ou não.
- **Tokens e custo** que o ambiente não expõe: registra-se **«não medido»**, e não uma estimativa
  apresentada como número.

## O que o relatório diz sobre as métricas

O ambiente desta sessão **não expõe** o consumo de tokens do modelo. O relatório declara isso na
linha própria e registra o que **é** medível: número de provas, tempo de parede, número de
evidências, e o tamanho do relatório. Um número inventado num relatório de validação é a mesma
falha de família que um dado pedagógico inventado num caderno.

## Higiene

`.validacao/` acumula. Ao fechar uma entrega, as pastas antigas podem ser apagadas — mas só
depois de o relatório final ter sido lido ou arquivado. Apagar evidência de uma falha ainda aberta
é apagar o rastro que justifica a correção seguinte.

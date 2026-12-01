# Os quatro estados de uma validação

Uma validação que só sabe dizer «passou» e «falhou» mente em dois casos que este repositório
**já viveu**. O primeiro é a prova que não chegou a correr: em 01/12/2026, `provar-abas` e
`provar-acoes-da-linha` imprimiam `puppeteer-core não encontrado — NÃO FEITO` e saíam com código 1.
Contadas como «falha», elas pareciam defeito de produto; contadas como «aprovado», escondiam uma
medição que ninguém fez. O segundo é a prova que estourou o tecto de tempo: o resumo do
`correr-provas.js` já as separa («3 por tecto»), e essa separação existia e era perdida.

| Estado | Significa | Como se reconhece | O que autoriza dizer |
|:--|:--|:--|:--|
| **Aprovado** | a prova correu até ao fim | saída com código 0 | «isto foi medido, e passou» |
| **Reprovado** | a prova correu e falhou uma asserção | código ≠ 0, e a saída **não** declara falta de ambiente | «isto foi medido, e falhou» |
| **Não executado** | a prova **não mediu** o que existe para medir | código ≠ 0 **e** a saída diz `NÃO FEITO`, `não executado`, `skip`, ou o módulo/ferramenta exigida falta | «isto **não** foi medido» — nunca «passou» |
| **Inconclusivo** | a prova começou e não terminou | morta pelo tecto (`SIGTERM`), ou saída sem veredicto legível | «não se sabe» — nunca «passou» |

## Por que «não executado» não é «reprovado»

Um `NÃO FEITO` acusa o **ambiente**, não o código. O conserto é instalar o que falta
(`@marp-team/marp-cli`, que traz o `puppeteer-core`), não corrigir a página. Tratá-lo como
reprovado gasta o esforço de quem lê no sítio errado; tratá-lo como aprovado é pior — é declarar
medido o que ninguém mediu, e o `AGENTS.md` chama a isso «uma mentira por omissão».

## Por que «inconclusivo» não é «reprovado»

O tecto existe para uma prova que pendura não pendurar a suite. Uma prova lenta num portátil
carregado não é um defeito do produto, mas também não é uma aprovação — é uma medição que não
aconteceu. Dizer «inconclusivo» é o que impede a próxima sessão de tratar a lacuna como fechada.

## A linha de base não muda o estado — muda a severidade

`experimentos/provas-vermelhas.json` tem **100** provas que já falhavam antes (medido a
27/11/2026). Elas continuam a ser **reprovadas**: o que a linha de base diz é que a reprovação
**não é nova**. Por isso o relatório mostra os dois dados — o estado e a marca `regressão`
(quando a prova não está na linha de base) —, e é só a **regressão** que faz o exit code ser 1.

Corolário, e é a armadilha: uma validação que resuma «tudo certo» sobre 98 provas vermelhas
conhecidas está a dizer que a dívida não existe. O relatório nomeia-as.

E o inverso também vale, e foi um defeito medido a 01/12/2026: uma prova **não executada** fora da
linha de base **não é regressão**. Não há resultado que se tenha perdido — há uma medição que não
aconteceu. Contá-la como regressão fazia o veredicto dizer «REPROVADO» sobre um `NÃO FEITO`, que é
a confusão de 01/12 ao contrário. A regra está numa função só (`severidade`): `regressao` é
exclusivamente «tinha veredicto, falhou, e não estava na linha de base».

## O que nunca se conclui

- Nunca **aprovado** sem saída de código 0.
- Nunca **aprovado** por ausência de falha registada: uma prova que não foi selecionada é
  «não executado», e diz-se por quê (nenhum caminho mudado a referencia).
- Nunca **reprovado** com base numa saída que declara falta de ambiente.
- Nunca um estado deduzido do nome da prova.

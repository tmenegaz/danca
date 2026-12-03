'use strict';

/**
 * provar-o-objetivo-que-ficava-por-decidir.js — o objetivo criado no calendário passa a declarar os
 * seus blocos, e a lacuna não volta a ser lida como bloco (03/12/2026).
 *
 * AS PALAVRAS DELA, e são três sintomas de uma causa só: «outra [coisa do] bloco, do plano do
 * ciclo, aparece «a decidir» […] porque tem a musicalidade; na aula cinco também centro e
 * musicalidade».
 *
 * O QUE ESTAVA ERRADO. O diálogo do calendário gravava `aula-N-parametro`, `aula-N-sequencia` e
 * `aula-de-cada-objetivo` — e **não** gravava `estrutura-de-cada-aula`, que é onde o plano guarda
 * «este objetivo é trabalhado nestes blocos». Os blocos que ela marcava na caixa serviam só para
 * montar as linhas da sequência. Medido no ciclo da `breu`, objetivo 05:
 *
 *   · a coluna «Blocos onde é trabalhado» saía `[a decidir]`;
 *   · a tabela «Objetivos por bloco e por aula» ganhava uma linha com `[a decidir]` como se fosse
 *     um BLOCO da aula — a lacuna escrita pelo derivador era lida de volta como dado;
 *   · e a aula 05 ficava **sem o bloco da poiese**, porque `blocosDePoieseDaAula` lê esta mesma
 *     estrutura: a Musicalidade estava marcada na sequência e não havia onde a medir.
 *
 * AS TRÊS CORRECÇÕES, e porque cada uma é a sua:
 *
 *   1. O DIÁLOGO PASSA A GRAVAR A ESTRUTURA — um objetivo, uma linha, e recriar a aula substitui
 *      em vez de acrescentar. É a correcção da causa.
 *   2. A RESERVA PARA O QUE ELE JÁ GRAVOU — `blocosDeCadaObjetivo`: a estrutura manda; quando ela
 *      não declara o objetivo, lê-se a sequência da aula que o trabalha, que é a MESMA declaração
 *      no sítio onde ela ficou. Não se preenche objetivo cuja aula nunca nasceu, nem sequência
 *      vazia: aí a lacuna é verdadeira.
 *   3. A LACUNA NÃO É UM BLOCO — `ehLacuna` no leitor da tabela. `[a decidir]` é informação para
 *      quem lê a página; para quem lê a página DE VOLTA é texto, e texto vira dado se ninguém o
 *      separar.
 *
 *   node experimentos/provar-o-objetivo-que-ficava-por-decidir.js
 */

const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const ciclo = require(path.join(RAIZ, 'motor/nucleo/derivar-ciclo.js'));
const planoMod = require(path.join(RAIZ, 'motor/nucleo/derivar-plano-ciclo.js'));
const tabela = require(path.join(RAIZ, 'tools/tabela-objetivos.js'));

let ok = 0; let falhas = 0;
const conferir = (rotulo, condicao, detalhe) => {
  if (condicao) { ok += 1; console.log('  ok    ' + rotulo); return; }
  falhas += 1;
  console.log('  FALHA ' + rotulo + (detalhe ? '  → ' + detalhe : ''));
};
const ler = (rel) => JSON.parse(fs.readFileSync(path.join(RAIZ, rel), 'utf8'));
const texto = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');

const PACOTE = 'professores/demi-plie/ciclos/ciclo-01-breu-cortina-branca-bale-classico';
/* O ENVELOPE MAIS RECENTE, e não um nome escrito à mão: ela elicia planos novos enquanto a sessão
 * corre — o de 13:37 nasceu com a aula 04 já criada —, e uma prova que fixasse um carimbo passaria
 * a medir o dia em que foi escrita. */
const envelopeMaisRecente = (prefixo) => fs.readdirSync(path.join(RAIZ, 'escola/breu/envelopes'))
  .filter((n) => n.startsWith(prefixo) && n.endsWith('.json')).sort().pop();
const plano = ler(path.join('escola/breu/envelopes', envelopeMaisRecente('plano-')));

console.log('A. A reserva: a estrutura manda, a sequência responde pelo que ela não declara');
{
  /* O CASO REAL: a estrutura declara os objetivos 1, 2 e 3, e não o 5 — o diálogo daquela aula
   * não a escrevia. A sequência do 5 diz Centro e Musicalidade, e é a marcação que ela fez. */
  const mapa = planoMod.blocosDeCadaObjetivo(plano);
  conferir('o objetivo 01 vem da ESTRUTURA (Solo · Barra)',
    JSON.stringify(mapa.get(1)) === JSON.stringify(['Solo', 'Barra']), JSON.stringify(mapa.get(1)));
  conferir('…o 03 também (Solo · Centro · Musicalidade)',
    JSON.stringify(mapa.get(3)) === JSON.stringify(['Solo', 'Centro', 'Musicalidade']),
    JSON.stringify(mapa.get(3)));
  /* A ESTRUTURA JÁ DECLARA O 5 (03/12/2026, 16:37) — ela voltou ao plano e gravou a Expressão no
   * objetivo. A asserção antiga media o envelope da manhã, e passaria a medir o dia em que foi
   * escrita. O que se mede agora é a RESERVA, que é a regra: com a estrutura limpa do 5, quem
   * responde é a sequência da aula dele — e o que ela tem de dizer é o que a sequência diz, e não
   * uma lista de blocos fixa aqui. */
  const semEstrutura5 = JSON.parse(JSON.stringify(plano));
  semEstrutura5.respostas['estrutura-de-cada-aula'].valor =
    (semEstrutura5.respostas['estrutura-de-cada-aula'].valor || []).filter((l) => Number(l.marco) !== 5);
  const daSequencia = (plano.respostas['aula-5-sequencia'].valor || [])
    .map((l) => String(l.Bloco || '').trim()).filter(Boolean)
    .filter((b, i, todos) => todos.indexOf(b) === i);
  conferir('o 05, que a estrutura não declara, vem da SEQUÊNCIA da aula dele',
    JSON.stringify(planoMod.blocosDeCadaObjetivo(semEstrutura5).get(5)) === JSON.stringify(daSequencia),
    JSON.stringify([planoMod.blocosDeCadaObjetivo(semEstrutura5).get(5), daSequencia]));
  /* O BURACO NÃO INVENTA: um objetivo além dos que têm aula criada — o 06, num ciclo de cinco —
   * não ganha blocos, porque não há sequência nenhuma de onde os ler. */
  conferir('um objetivo sem aula criada não ganha blocos', !mapa.has(6), JSON.stringify([...mapa.keys()]));

  /* CONTROLO NEGATIVO: sem a sequência do 05 — o caso de um objetivo cuja aula nunca foi criada —
   * a resposta é a lacuna, e não um palpite. */
  /* A ESTRUTURA TAMBÉM SAI, senão o controle não mede a reserva: com a estrutura a declarar o 5,
   * o objetivo tem blocos SEM a sequência — e isso é o comportamento certo, não uma falha. */
  const semSeq = JSON.parse(JSON.stringify(semEstrutura5));
  delete semSeq.respostas['aula-5-sequencia'];
  conferir('CONTROLO: sem a sequência nem a estrutura, o objetivo 05 fica sem blocos',
    !planoMod.blocosDeCadaObjetivo(semSeq).has(5),
    JSON.stringify([...planoMod.blocosDeCadaObjetivo(semSeq).keys()]));
  /* E a estrutura continua a ganhar quando existe: a reserva não sobrepõe o declarado. */
  const comEstrutura = JSON.parse(JSON.stringify(plano));
  comEstrutura.respostas['estrutura-de-cada-aula'].valor.push({ marco: 5, marcados: ['Solo'] });
  conferir('CONTROLO: declarado na estrutura, o 05 é Solo — a reserva não manda',
    JSON.stringify(planoMod.blocosDeCadaObjetivo(comEstrutura).get(5)) === JSON.stringify(['Solo']),
    JSON.stringify(planoMod.blocosDeCadaObjetivo(comEstrutura).get(5)));
}

console.log('B. A poiese da aula 05, que era o sintoma mais caro');
{
  /* A MESMA RAZÃO DA SECÇÃO A: a Expressão entrou no objetivo 5 a 03/12, e a poiese da aula passou
   * a ter os DOIS blocos. O que a prova mede não é a lista — é que a poiese da aula é a do OBJETIVO
   * dela: nenhum bloco de técnica, e todos os de poiese que ele declara. */
  const poieseDa5 = ciclo.blocosDePoieseDaAula(plano, '05');
  const declaradosDo5 = planoMod.blocosDeCadaObjetivo(plano).get(5) || [];
  conferir('a aula 05 trabalha Musicalidade', poieseDa5.indexOf('Musicalidade') !== -1,
    JSON.stringify(poieseDa5));
  conferir('…e Expressão, que o objetivo 5 passou a declarar',
    poieseDa5.indexOf('Expressão') !== -1 && declaradosDo5.indexOf('Expressão') !== -1,
    JSON.stringify([poieseDa5, declaradosDo5]));
  conferir('…e nenhum bloco de técnica entra na poiese',
    poieseDa5.every((b) => ['Musicalidade', 'Expressão'].indexOf(b) !== -1), JSON.stringify(poieseDa5));
  /* E AS OUTRAS NÃO MUDARAM: a reserva não pode acordar poiese em quem não a tem. */
  conferir('…e as aulas 01 e 02 continuam sem poiese',
    ciclo.blocosDePoieseDaAula(plano, '01').length === 0
    && ciclo.blocosDePoieseDaAula(plano, '02').length === 0);
  conferir('…e a aula 03 continua com a dela', ciclo.blocosDePoieseDaAula(plano, '03').join(' · ') === 'Musicalidade');
}

console.log('C. A lacuna não é um bloco — a tabela do plano');
{
  const derivado = ler(path.join(PACOTE, 'plano-01.json'));
  const objetivos = tabela.objetivosDoPlano(derivado);
  conferir('nenhum objetivo traz `[a decidir]` como bloco',
    objetivos.every((o) => o.blocos.every((b) => !/^\[.*\]$/.test(b))),
    JSON.stringify(objetivos.map((o) => [o.n, o.blocos])));
  const indice = new Map([['05', tabela.exerciciosDaFonte(texto(path.join(PACOTE, '..',
    'ciclo-01-breu-cortina-branca-bale-classico-notacao.md')))]
    .filter(([, v]) => v && v.length)]);
  const md = tabela.tabela(derivado, ['aula-05'], indice).join('\n');
  conferir('…e nenhuma linha da tabela tem `[a decidir]` na coluna do bloco',
    !/^\|\s*\[a decidir\]/m.test(md),
    (md.split('\n').find((l) => l.indexOf('[a decidir]') !== -1) || ''));
  conferir('…e o objetivo 05 aparece pelo bloco que a aula trabalhou (Centro)',
    /^\| \*\*Centro\*\* \| \*\*05\*\*/m.test(md),
    (md.split('\n').find((l) => l.indexOf('**05**') !== -1) || ''));
}

console.log('D. O plano publicado e o diálogo');
{
  const html = texto(path.join(PACOTE, 'plano.html'));
  conferir('a coluna «Blocos onde é trabalhado» do objetivo 05 diz Centro · Musicalidade',
    /\| 05[^\n]*Centro · Musicalidade/.test(texto(path.join(PACOTE, '..',
      'ciclo-01-breu-cortina-branca-bale-classico-plano.md')).replace(/^\| \*\*|\*\* \|/gm, '| '))
    || /Centro · Musicalidade/.test(html),
    '');
  /* A CAUSA: o diálogo grava a estrutura. A asserção é sobre a fonte que gera a página — é ela que
   * pode voltar a esquecer-se, e é o que a leitura da tela não mostra. */
  const fonte = texto('motor/nucleo/derivar-plano-ciclo.js');
  conferir('o diálogo grava `estrutura-de-cada-aula`',
    /r\["estrutura-de-cada-aula"\] = \{ valor: est/.test(fonte));
  conferir('…substituindo a linha do objetivo, e não acrescentando outra',
    /est\[k\] = \{ marco: n, marcados: bl \}/.test(fonte));
  /* CONTROLO: a sequência continua a ser escrita — a correcção não trocou uma coisa pela outra. */
  conferir('CONTROLO: o diálogo continua a gravar a sequência e o parâmetro',
    /r\["aula-" \+ n \+ "-sequencia"\]/.test(fonte) && /r\["aula-" \+ n \+ "-parametro"\]/.test(fonte));
}

console.log('');
console.log(falhas ? `FALHOU — ${ok} ok, ${falhas} falha(s).` : `TUDO CERTO — ${ok} asserções, 0 falha(s).`);
process.exit(falhas ? 1 : 0);

#!/usr/bin/env node
'use strict';

/*
 * provar-a-expressao-que-a-aula-nao-mostrava.js — o bloco de poiese entra na aula pelo EXERCÍCIO que
 * o declara (03/12/2026).
 *
 * O QUE ELA VIU, e por que isto é um defeito e não uma preferência:
 *
 *   «no objetivo específico 5 tem a expressão que eu marquei. […] o batman GT é o exercício que tem o
 *    elemento da expressão, que são os braços. Mas ele não consta aqui no exercício. […] assim como
 *    você fez no exercício da musicalidade. […] E na aula 5 eu tenho aqui o bloco da musicalidade, mas
 *    eu não tenho o bloco da expressão. […] No lugar dele o que se observa na expressão é a
 *    musicalidade / musicalidade e pulsação rítmica — não marcado na aula 4. […] eu tô na dúvida aqui
 *    se isso aqui é real.»
 *
 * As TRÊS COISAS ERAM A MESMA COISA MAL LIDA, e a causa é uma só: a sequência da aula vem da resposta
 * `aula-N-sequencia`, escrita pelo diálogo do calendário **quando a aula foi criada**. A Expressão foi
 * marcada no objetivo 5 DEPOIS — a 03/12, ao decompor o Battement jeté em braço no Estilo. A resposta
 * não mudou, e todos os leitores da sequência (a notação, a tabela dos objetivos, o documento da aula,
 * a folha) continuaram a não ver expressão nenhuma na aula 5:
 *
 *   · a coluna «Exercício» da tabela «Objetivos por bloco e por aula» dizia «—» para a Expressão;
 *   · o documento da Aula 05 não tinha bloco de Expressão;
 *   · e a tabela da poiese preenchia os dois blocos com os DOIS ASPECTOS DA ANAMNESE («a musicalidade»,
 *     «Musicalidade e pulsação rítmica»), que é o que a linha de base da turma mediu — e não o que se
 *     observa na aula.
 *
 * A CORREÇÃO tem duas metades, e elas são a mesma regra:
 *
 *   1. `sequenciaEfetiva` — a sequência que se lê é a RESPOSTA MAIS o que o objetivo daquela aula
 *      declara e a resposta não tem (`blocosDeCadaObjetivo`). O bloco que falta entra com os
 *      exercícios que DECLARAM a sua categoria no alfabeto da escola (`blocosDePoiesePorExercicio`),
 *      e só os de poiese: a técnica tem o bloco dela no plano, e não se deduz do exercício.
 *   2. a aula e a folha leem essa sequência, e a linha de base deixa de se disfarçar de observação:
 *      ela fica na sua própria tabela («Linha de base»), com o nome que tem.
 *
 * O QUE SE PROVA, em seis secções e três controlos negativos:
 *
 *   A. a sequência efetiva: a Expressão entra na aula 05 e em mais nenhuma, com o exercício que a
 *      declara — e a Musicalidade não é inventada onde o professor não a marcou;
 *   B. a guarda dos eixos: só os blocos de POIESE recebem exercícios por categoria (o Solo não vira
 *      poiese só porque o Plié tem perna);
 *   C. o documento da aula 05: uma linha por exercício, e os aspectos da anamnese na tabela deles;
 *   D. a folha da aula 05: o bloco da Expressão com a mesma gramática dos outros blocos;
 *   E. o pacote publicado: a coluna «Exercício» da tabela dos objetivos nomeia o Battement jeté;
 *   F. os controlos negativos, com os envelopes VERDADEIROS alterados à mão.
 *
 * SEM REDE e SEM NAVEGADOR: envelopes do acervo, derivadores em processo, e o pacote lido do disco.
 *
 *   node experimentos/provar-a-expressao-que-a-aula-nao-mostrava.js
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');
const eixos = require(path.join(RAIZ, 'motor/nucleo/eixos.js'));
const notacao = require(path.join(RAIZ, 'motor/nucleo/notacao.js'));
const { linhaDeBaseDoElenco } = require(path.join(RAIZ, 'motor/nucleo/linha-de-base.js'));
const planoDerivador = require(path.join(RAIZ, 'motor/nucleo/derivar-plano-ciclo.js'));
const { derivarAula, derivarCaptura } = require(path.join(RAIZ, 'motor/nucleo/derivar-ciclo.js'));

const lerJSON = (p) => JSON.parse(fs.readFileSync(path.join(RAIZ, p), 'utf8'));
const PLANO = lerJSON('escola/breu/envelopes/plano-20261203-1637.json');
const PO = lerJSON('escola/breu/envelopes/po-20261203-1641.json');
const BASE = linhaDeBaseDoElenco([lerJSON('escola/breu/linhas-de-base/tami--20261202-1652.json')], 'tami');
const CTX = Object.assign({}, PLANO.contexto, { aulas: ['01', '02', '03', '04'] });
const VARIANTE = 'ciclo-01-breu-cortina-branca-bale-classico';
const PASTA = path.join(RAIZ, 'professores/demi-plie/ciclos');

let provas = 0;
let falhas = 0;
function provar(titulo, condicao, detalhe) {
  provas += 1;
  if (condicao) { console.log('  ok    ' + titulo); return; }
  falhas += 1;
  console.log('  FALHOU ' + titulo + (detalhe === undefined ? '' : ' → ' + JSON.stringify(detalhe)));
}

/** O bloco de uma linha da sequência, sem acento — a chave que todo o motor usa. */
const bloco = (l) => eixos.semAcento(String((l && (l.Bloco || l.bloco)) || ''));

async function principal() {
  /* ------------------------------------------------------------------------------------
   * A. A SEQUÊNCIA EFETIVA
   * ---------------------------------------------------------------------------------- */
  console.log('A. A sequência que se lê é a resposta mais o que o objetivo declara');

  /* A FUNÇÃO EXISTE? A pergunta vem primeiro, e a prova DEGRADA em vez de morrer num `TypeError`:
   * um controlo negativo contra o HEAD tem de CONTAR as falhas, e não rebentar na primeira — uma
   * prova que não corre não distingue «o defeito estava lá» de «a prova está mal escrita». */
  provar('o derivador do plano sabe compor a sequência efetiva',
    typeof planoDerivador.sequenciaEfetiva === 'function');
  const efetiva = typeof planoDerivador.sequenciaEfetiva === 'function'
    ? planoDerivador.sequenciaEfetiva : () => [];

  const bruta5 = (PLANO.respostas['aula-5-sequencia'] || {}).valor || [];
  const cinco = efetiva(PLANO, '05', { escola: 'breu' });
  const blocosCinco = Array.from(new Set(cinco.map(bloco)));
  provar('a resposta da aula 5 NÃO declara expressão (é o defeito, medido na fonte)',
    bruta5.map(bloco).indexOf('expressao') === -1,
    Array.from(new Set(bruta5.map(bloco))));
  provar('a sequência efetiva da aula 5 declara expressão',
    blocosCinco.indexOf('expressao') !== -1, blocosCinco);
  const daExpressao = cinco.filter((l) => bloco(l) === 'expressao');
  const alvo = daExpressao[0] || {};
  provar('…com UM exercício: o Battement jeté, que é o que decompõe o braço',
    daExpressao.length === 1
      && eixos.semAcento(String(alvo['Conteúdo do nível'])) === 'battement jete',
    daExpressao);
  provar('…e ele leva a marcação da aula: o mesmo objetivo específico dos outros blocos',
    String(alvo['Objetivo específico'] || '') ===
      String((bruta5[0] || {})['Objetivo específico'] || ''),
    [alvo['Objetivo específico'], (bruta5[0] || {})['Objetivo específico']]);
  provar('…e os tempos e o compasso do exercício, copiados da linha que já existia',
    String(alvo['Tempos'] || '') === '8' && String(alvo['Compasso'] || '') === '2/4',
    [alvo['Tempos'], alvo['Compasso']]);

  const quatro = efetiva(PLANO, '04', { escola: 'breu' }).map(bloco);
  provar('a aula 4 fica como estava: nada de expressão lá',
    quatro.indexOf('expressao') === -1, quatro);
  const tres = efetiva(PLANO, '03', { escola: 'breu' }).map(bloco);
  provar('a aula 3 também — só o que o professor marcou',
    tres.indexOf('expressao') === -1 && tres.indexOf('musicalidade') === -1, tres);

  /* ------------------------------------------------------------------------------------
   * B. A GUARDA DOS EIXOS
   * ---------------------------------------------------------------------------------- */
  console.log('B. Só os blocos de poiese recebem exercícios por categoria');
  provar('o derivador sabe ler os exercícios de cada bloco de poiese',
    typeof planoDerivador.blocosDePoiesePorExercicio === 'function');
  const porExercicio = (typeof planoDerivador.blocosDePoiesePorExercicio === 'function'
    ? planoDerivador.blocosDePoiesePorExercicio(bruta5, 'breu')
    : { porBloco: new Map() });
  const chaves = Array.from(porExercicio.porBloco.keys());
  provar('a Expressão recebe o Battement jeté',
    (porExercicio.porBloco.get('Expressão') || []).join() === 'Battement jeté',
    porExercicio.porBloco.get('Expressão'));
  provar('a Musicalidade NÃO é deduzida do exercício (não tem categoria, é o professor que a marca)',
    !porExercicio.porBloco.has('Musicalidade'), chaves);
  provar('e o Solo, a Barra e o Centro nunca são poiese — o Plié tem perna, não tem braço',
    !porExercicio.porBloco.has('Solo') && !porExercicio.porBloco.has('Barra')
    && !porExercicio.porBloco.has('Centro'),
    chaves);

  /* ------------------------------------------------------------------------------------
   * C. O DOCUMENTO DA AULA
   * ---------------------------------------------------------------------------------- */
  console.log('C. A Aula 05 mostra a expressão pelo exercício, e a linha de base no lugar dela');
  const aula = derivarAula({ nn: '05', plano: PLANO, po: PO, contexto: CTX,
    linhaDeBase: BASE, anamneses: { 'Vavá': { carimbo: 'anamnese-20261202-0822' } } });
  /* AS DUAS PARTES DE BRAÇO, E NÃO O EXERCÍCIO INTEIRO (03/12/2026) — cada eixo mede a sua parte:
   * «no aspecto [poiese], que é da expressão, a gente vai medir os dois braços». Ver
   * `provar-a-parte-do-exercicio-que-se-mede`. */
  provar('a aula tem as duas linhas da expressão: os braços do Battement jeté',
    /^\| Expressão \| Battement jeté · \[Braço: prep/m.test(aula)
    && /^\| Expressão \| Battement jeté · \[Braço: →/m.test(aula),
    (aula.split('\n').filter((l) => /^\| Expressão/.test(l)).map((l) => l.slice(0, 50))));
  provar('…e NÃO imprime o aspecto da anamnese como se fosse o que a expressão observa',
    !/^\| Expressão \| a musicalidade/m.test(aula),
    aula.split('\n').filter((l) => /^\| Expressão/.test(l)));
  provar('a poiese tem a Musicalidade com os exercícios da aula',
    /^\| Musicalidade \| Battement jeté \|/m.test(aula));
  const depoisDaLinhaDeBase = aula.slice(aula.indexOf('#### Linha de base'));
  provar('os dois aspectos da anamnese estão na tabela da LINHA DE BASE',
    /^\| a musicalidade \|/m.test(depoisDaLinhaDeBase)
    && /^\| Musicalidade e pulsação rítmica \|/m.test(depoisDaLinhaDeBase));

  /* ------------------------------------------------------------------------------------
   * D. A FOLHA
   * ---------------------------------------------------------------------------------- */
  console.log('D. A folha da Aula 05 tem o bloco da Expressão, na gramática dos outros');
  const folha = derivarCaptura({ nn: '05', po: PO, plano: PLANO, contexto: CTX, linhaDeBase: BASE });
  provar('a folha abre o bloco «Expressão»', /^## Bloco \d+ — Expressão$/m.test(folha),
    folha.split('\n').filter((l) => /^## Bloco .* Expressão/.test(l)));
  provar('…e a tabela dele põe a ALUNA na coluna, como os outros blocos',
    /^\| Critério \| Vavá \|$/m.test(folha),
    folha.split('\n').filter((l) => /^\| (Critério|Aluna\(o\)) \|/.test(l)).slice(0, 4));
  provar('…com o exercício na linha', /^\| Battement jeté \| +\|\s*$/m.test(folha),
    folha.split('\n').filter((l) => /^\| Battement jeté/.test(l)));
  /* A ORIGEM METODOLÓGICA É OUTRA COUSA, e ela é medida aqui porque a folha foi regerada nesta
   * correcção: o dado da anamnese está CIFRADO no repositório, e a ferramenta que regera os
   * derivados não o consegue ler — escreve «não declarada» onde o Worker escreve a verdade. Duas
   * asserções, uma por lado: o derivador imprime o que lhe dão, e o ficheiro em disco não perdeu o
   * que já lá estava. */
  const comMetodo = derivarCaptura({ nn: '05', po: PO, plano: PLANO, contexto: CTX, linhaDeBase: BASE,
    anamneses: { 'Vavá': { metodo: 'Francesa/Cecchetti' } } });
  provar('o derivador imprime a origem metodológica que a anamnese declara',
    /\*\*Origem metodológica \(anamnese\):\*\* Vavá — Francesa\/Cecchetti/.test(comMetodo),
    /^.*Origem metodológica.*$/m.exec(comMetodo));
  const noDisco = fs.readFileSync(path.join(PASTA, VARIANTE + '-captura-aula-05.md'), 'utf8');
  provar('…e o ficheiro regerado NÃO perdeu a declaração que já lá estava',
    /* A ORDEM NÃO É DA PROVA (04/12/2026). A linha lista a origem por aluna na ordem do elenco, e
     * a Mari entrou na turma a 04/12: o nome dela passou para a frente e a asserção, que exigia o
     * «Vavá» colado ao rótulo, passou a reprovar sobre uma declaração que está lá. O que importa é
     * que a declaração dela não se perdeu — e é isso que se mede. */
    /^\*\*Origem metodológica \(anamnese\):\*\* .*Vavá — Francesa\/Cecchetti/m.test(noDisco),
    /^.*Origem metodológica.*$/m.exec(noDisco));

  /* ------------------------------------------------------------------------------------
   * E. O PACOTE PUBLICADO
   * ---------------------------------------------------------------------------------- */
  console.log('E. O pacote publicado põe o Battement jeté na coluna «Exercício»');
  const html = fs.readFileSync(path.join(PASTA, VARIANTE, 'plano.html'), 'utf8');
  const inicio = html.indexOf('id="objetivos-por-bloco-e-por-aula"');
  const fim = html.indexOf('id="', inicio + 40);
  const secao = inicio < 0 ? '' : html.slice(inicio, fim < 0 ? undefined : fim);
  const celulas = Array.from(secao.matchAll(/<tr>([\s\S]*?)<\/tr>/g)).map((m) =>
    Array.from(m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g))
      .map((c) => c[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()));
  const linhaExpressao = celulas.find((c) => c[0] === 'Expressão');
  provar('a tabela do plano tem uma linha de Expressão', !!linhaExpressao, celulas.slice(0, 3));
  provar('…e ela nomeia o exercício, e não «—»',
    !!linhaExpressao && /Battement jeté/.test(linhaExpressao[2] || ''),
    linhaExpressao);

  /* ------------------------------------------------------------------------------------
   * F. OS CONTROLOS NEGATIVOS
   * ---------------------------------------------------------------------------------- */
  console.log('F. Os controlos negativos — a mesma prova, com a declaração tirada');
  const semEstrutura = JSON.parse(JSON.stringify(PLANO));
  delete semEstrutura.respostas['estrutura-de-cada-aula'];
  const semDeclaracao = efetiva(semEstrutura, '05', { escola: 'breu' }).map(bloco);
  provar('sem a estrutura que declara a Expressão, ela NÃO é inventada',
    semDeclaracao.indexOf('expressao') === -1, semDeclaracao);

  const jaTem = JSON.parse(JSON.stringify(PLANO));
  jaTem.respostas['aula-5-sequencia'] = { valor: bruta5.concat([{
    Bloco: 'Expressão',
    'Objetivo específico': bruta5[0]['Objetivo específico'],
    'Conteúdo do nível': 'Battement jeté',
    Tempos: '8',
    Compasso: '2/4',
  }]) };
  const semDuplicar = efetiva(jaTem, '05', { escola: 'breu' });
  provar('quando a resposta JÁ tem a expressão, ela não é acrescentada duas vezes',
    semDuplicar.filter((l) => bloco(l) === 'expressao').length === 1,
    semDuplicar.filter((l) => bloco(l) === 'expressao').length);

  const semCategorias = JSON.parse(JSON.stringify(PLANO));
  semCategorias.contexto.escola = 'escola-que-nao-existe';
  const alheia = efetiva(semCategorias, '05', { escola: 'escola-que-nao-existe' }).map(bloco);
  provar('numa escola sem alfabeto, nenhum exercício declara poiese — e nada se acrescenta',
    alheia.indexOf('expressao') === -1, alheia);

  console.log('\n' + provas + ' asserções, ' + falhas + ' falha(s).');
  if (falhas) process.exit(1);
  console.log('TUDO CERTO — a expressão entra na aula pelo exercício que a declara, a linha de base '
    + 'fica na tabela dela, e o que o professor não marcou não é inventado.');
}

principal().catch((erro) => {
  console.error('FALHOU — a prova não correu: ' + (erro && erro.stack ? erro.stack : erro));
  process.exit(1);
});

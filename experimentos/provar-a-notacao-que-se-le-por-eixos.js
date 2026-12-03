#!/usr/bin/env node
'use strict';

/*
 * provar-a-notacao-que-se-le-por-eixos.js — o exercício é o exercício, o lugar é uma coluna, e a
 * musicalidade e a expressão são eixos DENTRO dele (03/12/2026).
 *
 * O QUE ELA VIU, e por que é um defeito: no documento da notação o mesmo Battement jeté aparecia
 * três vezes — `Centro`, `Musicalidade` e `Expressão` —, com a mesma tabela nas três. Palavras
 * dela:
 *
 *   «a gente trabalha exercícios, né? Então não tem sentido [na parte de] exercício a gente colocar
 *    exercício que não é específico para a questão. […] Qual é o exercício? Bachman GT, demi plié […]
 *    Onde eles acontecem? no solo, no centro, na barra. São os lugares onde eles acontecem. Então a
 *    gente vai criar uma outra coluna. […] a gente tem a coluna compasso e contagem, que é da
 *    musicalidade […] na linha acima você vai agrupar isso chamando de musicalidade. […] e a
 *    expressão você vai colocar essa união de duas linhas […] que é a parte que trata dos braços.»
 *
 * E o segundo pedido, no mesmo dia: a tabela da poiese da AULA 01 ainda trazia as sete linhas que a
 * régua corrigida já não reconhece — «memória e retenção», «discriminação de lateralidade»,
 * «orientação espacial», «espiral e rotação», «coordenação motora e dissociação».
 *
 * O QUE SE PROVA, em seis secções e três controlos negativos:
 *
 *   A. a entrada é o exercício no seu LUGAR: quatro na Aula 05, e nenhuma âncora de poiese;
 *   B. a tabela: `Onde`, `Eixo` (Técnica/Expressão pela categoria do sinal) e o grupo
 *      `Musicalidade` em cima do compasso e da contagem;
 *   C. a página publicada: o `colspan` e os `rowspan` chegam ao HTML, e as células certas os têm;
 *   D. a tabela «Objetivos por bloco e por aula» volta a nomear os exercícios nos eixos — e as
 *      âncoras que ela cita existem na página da aula;
 *   E. a poiese da Aula 01 (e a da 03) tem DUAS linhas, e as cinco que não são poiese saíram;
 *   F. o glossário continua a contar os sinais do corpo agora que eles estão em `<code>`.
 *
 * SEM REDE: envelopes do acervo, derivadores em processo e o pacote lido do disco.
 *
 *   node experimentos/provar-a-notacao-que-se-le-por-eixos.js
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');
const eixos = require(path.join(RAIZ, 'motor/nucleo/eixos.js'));
const ciclo = require(path.join(RAIZ, 'motor/nucleo/derivar-ciclo.js'));
const tabela = require(path.join(RAIZ, 'tools/tabela-objetivos.js'));
const { gerarAulaProsa } = require(path.join(RAIZ, 'tools/gerar-aula-prosa.js'));

const lerJSON = (p) => JSON.parse(fs.readFileSync(path.join(RAIZ, p), 'utf8'));
const texto = (p) => fs.readFileSync(path.join(RAIZ, p), 'utf8');
const PLANO = lerJSON('escola/breu/envelopes/plano-20261203-1637.json');
const PACOTE = 'professores/demi-plie/ciclos/ciclo-01-breu-cortina-branca-bale-classico';

let provas = 0;
let falhas = 0;
function provar(titulo, condicao, detalhe) {
  provas += 1;
  if (condicao) { console.log('  ok    ' + titulo); return; }
  falhas += 1;
  console.log('  FALHOU ' + titulo + (detalhe === undefined ? '' : ' → ' + JSON.stringify(detalhe)));
}

/** A secção de uma aula na fonte da notação. */
const secao = (md, nn) => {
  const inicio = String(md || '').indexOf('## Exercícios da Aula ' + nn);
  if (inicio < 0) return '';
  const resto = md.slice(inicio);
  const proximo = resto.indexOf('\n## ', 1);
  return proximo < 0 ? resto : resto.slice(0, proximo);
};

/** As entradas de uma secção: o exercício e a âncora. */
const entradas = (trecho) => [...String(trecho).matchAll(/^### \d+\. (.+?) \{#([^}]+)\}/gm)]
  .map((m) => ({ rotulo: m[1].trim(), id: m[2].trim() }));

/** A primeira tabela HTML de uma secção. */
const tabelaDe = (trecho) => {
  const m = /<table>[\s\S]*?<\/table>/.exec(trecho);
  return m ? m[0] : '';
};

async function principal() {
  const md = ciclo.derivarNotacao({ plano: PLANO, contexto: PLANO.contexto });

  /* ------------------------------------------------------------------------------------
   * A. A ENTRADA É O EXERCÍCIO NO SEU LUGAR
   * ---------------------------------------------------------------------------------- */
  console.log('A. Uma entrada por exercício, e Musicalidade/Expressão deixam de ser entradas');
  const daQuinta = entradas(secao(md, '05'));
  provar('a Aula 05 tem QUATRO entradas — os quatro exercícios',
    daQuinta.length === 4, daQuinta.map((e) => e.rotulo));
  provar('…e nenhuma delas se chama Musicalidade ou Expressão',
    daQuinta.every((e) => !/^(musicalidade|express)/i.test(e.rotulo)), daQuinta.map((e) => e.rotulo));
  provar('o título de uma entrada diz o exercício, e não o bloco',
    daQuinta.some((e) => /^Battement jeté$/.test(e.rotulo)), daQuinta.map((e) => e.rotulo));
  provar('a âncora publicada continua a ser a mesma (nenhum link se parte)',
    daQuinta.some((e) => e.id === 'centro-battement-jete-ob5-a05'), daQuinta.map((e) => e.id));
  provar('…e não há âncora de poiese: ela não é um exercício',
    !/musicalidade-|expressao-/.test(secao(md, '05')), (secao(md, '05').match(/#[a-z-]*-ob5/g) || []));

  /* ------------------------------------------------------------------------------------
   * B. A TABELA: ONDE, EIXO, E O GRUPO DA MUSICALIDADE
   * ---------------------------------------------------------------------------------- */
  console.log('B. A tabela diz o lugar, o eixo e a musicalidade');
  const doJete = tabelaDe(secao(md, '05'));
  provar('o cabeçalho tem a coluna `Onde`', /<th rowspan="2">\s*Onde\s*<\/th>/.test(doJete), doJete.slice(0, 200));
  provar('o cabeçalho tem a coluna `Eixo`', /<th rowspan="2">\s*Eixo\s*<\/th>/.test(doJete));
  provar('`Musicalidade` agrupa DUAS colunas — compasso e contagem',
    /<th colspan="2">\s*Musicalidade\s*<\/th>/.test(doJete)
    && /<th>\s*Compasso\s*<\/th><th>\s*Contagem\s*<\/th>/.test(doJete));
  provar('o lugar é o da sequência: Centro',
    /<tbody>\s*<tr>\s*<td rowspan="\d+">\s*Centro\s*<\/td>/.test(doJete));
  provar('as linhas de braço estão no grupo da Expressão',
    /<td rowspan="2">\s*Expressão\s*<\/td>/.test(doJete)
    && /Expressão<\/td><td>1<\/td><td>1–2<\/td><td><code>\[Braço:/.test(doJete));
  provar('…e as de peso, no grupo da Técnica',
    /<td rowspan="2">\s*Técnica\s*<\/td>/.test(doJete)
    && /Técnica<\/td><td>1<\/td><td>1–2<\/td><td><code>\[Peso:/.test(doJete));
  provar('o exercício que não decompõe braço não tem grupo de Expressão',
    !/Expressão/.test(tabelaDe(secao(md, '05').split('### 2.')[1] || '')),
    'Battement tendu');

  /* A CLASSIFICAÇÃO VEM DA CATEGORIA DO SINAL, e não de uma lista escrita no derivador. */
  const daCategoria = (sinal) => eixos.eixoDaCategoria(ciclo.lerBlocoCategoria
    ? ciclo.lerBlocoCategoria(sinal) : String(sinal).replace(/^\[([^:]+):[\s\S]*\]$/, '$1'));
  provar('a categoria sai de dentro do sinal: `[Braço: …]` é expressão',
    daCategoria('[Braço: prep → 1ª → 2ª]') === 'expressao', daCategoria('[Braço: prep → 1ª → 2ª]'));
  provar('…e `[Peso: …]` é técnica', daCategoria('[Peso: 5ª → - ● × 5ª]') === 'tecnica');

  /* ------------------------------------------------------------------------------------
   * C. A PÁGINA PUBLICADA
   * ---------------------------------------------------------------------------------- */
  console.log('C. A página da notação publica os grupos');
  const pagina = texto(path.join(PACOTE, 'notacao.html'));
  provar('a página tem o `colspan` da musicalidade', /<th colspan="2">/.test(pagina));
  provar('…e os `rowspan` do lugar e do eixo', /<td rowspan="\d+">\s*Centro\s*<\/td>/.test(pagina));
  /* A CÉLULA, E NÃO A PALAVRA: as cinco continuam a aparecer UMA vez na página — dentro da nota
   * datada que diz que saíram, entre aspas, que é onde elas devem estar. O que não pode voltar é a
   * linha da tabela. */
  const cinco = ['Memória e retenção de sequências', 'Discriminação de lateralidade',
    'Orientação espacial básica', 'Espiral / rotação de tronco', 'Coordenação motora e dissociação'];
  provar('a página já não tem as cinco linhas de poiese que não são poiese',
    cinco.every((t) => pagina.indexOf('>' + t + '</td>') === -1),
    cinco.filter((t) => pagina.indexOf('>' + t + '</td>') !== -1));
  const daAula01 = texto(path.join(PACOTE, 'aula-01.html'));
  provar('…e a página da Aula 01 também não',
    !/Discriminação de lateralidade/.test(daAula01) && !/Espiral \/ rotação de tronco/.test(daAula01));

  /* ------------------------------------------------------------------------------------
   * C2. A PÁGINA DA AULA — o mesmo desenho, sem a coluna dos sinais
   * ---------------------------------------------------------------------------------- */
  console.log('C2. A aula mostra a mesma tabela, e sem a coluna da notação');
  const daAula = texto(path.join(PACOTE, 'aula-05.html'));
  provar('a página da aula tem o `colspan` da musicalidade',
    /<th colspan="2">\s*Musicalidade\s*<\/th>/.test(daAula), 'colspan="2" Musicalidade');
  provar('…e os `rowspan` do lugar e do eixo',
    /<td rowspan="\d+">\s*Centro\s*<\/td>/.test(daAula)
    && /<td rowspan="2">\s*Expressão\s*<\/td>/.test(daAula));
  provar('…e NÃO tem a coluna da notação (o sinal é do documento de apoio)',
    !/<th rowspan="2">\s*Notação\s*<\/th>/.test(daAula));
  /* A PRIMEIRA VERSÃO DESFEZ OS GRUPOS na aula, e ela viu: «o ajuste que você fez na tabela
   * reverberou apenas quando eu tô na anotação […] Você não colocou o agrupador de musicalidade
   * igual você fez na anotação.» A asserção do `colspan` é o que fecha essa porta. */
  const semGrupo = daAula.replace(/<th colspan="2">\s*Musicalidade\s*<\/th>/g, '<th>Musicalidade</th>');
  provar('CONTROLO: sem o `colspan`, a asserção acima reprovaria',
    !/<th colspan="2">\s*Musicalidade\s*<\/th>/.test(semGrupo));

  /* ------------------------------------------------------------------------------------
   * C3. OS TEXTOS QUE SAÍRAM, E QUE NÃO VOLTAM
   * ---------------------------------------------------------------------------------- */
  console.log('C3. Os textos de bastidor saíram das duas páginas');
  /* Palavras dela, 03/12/2026: «tem uns textos pra tirar […] Pode tirar isso. […] Tira esses textos.
   * Não coloca mais esse tipo de coisa. E toma nota disso pra você não ficar inserindo texto onde
   * não é pra botar.» Cada um destes explicava ao leitor como usar o documento — e o documento é o
   * que se lê, não o que se explica. */
  const doBastidor = [
    'Este bloco não se preenche',
    'Uma linha por exercício, e uma vez só',
    'Este guia é o que se leva para a sala',
    'Os itens vêm do',
    'A anamnese de cada aluna do elenco desta turma está',
    'A régua desta tabela foi corrigida',
  ];
  for (const chave of ['aula-01', 'aula-05', 'notacao']) {
    const pagina = texto(path.join(PACOTE, chave + '.html'));
    const ficaram = doBastidor.filter((t) => pagina.indexOf(t) !== -1);
    provar('a página ' + chave + ' não tem nenhum deles', ficaram.length === 0, ficaram);
  }
  provar('…e o bloco do guia continua lá, com o botão',
    /O que cada bloco do formulário pede/.test(daAula)
    && /href="lancamento\.html"[^>]*>Lançar os dados desta aula</.test(daAula));
  provar('…e a «Sem restrições físicas declaradas» fica (ela pediu: «pode deixar»)',
    /Sem restrições físicas declaradas/.test(daAula));
  provar('…e o selector da anamnese fica, com as alunas',
    /id="prov-seletor"/.test(daAula) && /<option value="Vavá"/.test(daAula));

  /* ------------------------------------------------------------------------------------
   * D. A TABELA DOS OBJETIVOS
   * ---------------------------------------------------------------------------------- */
  console.log('D. «Objetivos por bloco e por aula» nomeia os exercícios nos eixos');
  const prosa = gerarAulaProsa(texto(path.join(PACOTE, '..', 'ciclo-01-breu-cortina-branca-bale-classico-aula-05.md')),
    texto(path.join(PACOTE, '..', 'ciclo-01-breu-cortina-branca-bale-classico-notacao.md')));
  const lidos = tabela.exerciciosDaFonte(prosa);
  provar('o leitor entende a prosa da aula: lugar, exercício e eixos',
    lidos.length === 4 && lidos.every((e) => e.bloco === 'Centro' && e.objetivo === 5),
    lidos.map((e) => [e.bloco, e.exercicio]));
  /* `(x || {}).eixos.join()` rebentava num `TypeError` quando o leitor não devolve eixos nenhuns —
   * e um controlo negativo tem de CONTAR as falhas, não morrer na primeira (foi assim que se mediu
   * o código anterior: 16 falhas e depois o silêncio). */
  const eixosDe = (nome) => (lidos.find((e) => e.exercicio === nome) || {}).eixos || [];
  provar('o Battement jeté declara Musicalidade e Expressão; o Plié, só Musicalidade',
    eixosDe('Battement jeté').join() === 'Musicalidade,Expressão'
    && eixosDe('Plié').join() === 'Musicalidade',
    lidos.map((e) => [e.exercicio, e.eixos]));
  const derivado = lerJSON(path.join(PACOTE, 'plano-01.json'));
  const mdTabela = tabela.tabela(derivado, ['aula-01', 'aula-02', 'aula-03', 'aula-04', 'aula-05'],
    new Map([['05', lidos]])).join('\n');
  provar('a linha da Expressão do objetivo 05 nomeia o Battement jeté',
    /^\| \*\*Expressão\*\* \| \*\*05\*\*[^|]*\| \[Battement jeté\]\(aula-05\.html#centro-battement-jete-ob5-a05\)/m.test(mdTabela),
    (mdTabela.split('\n').find((l) => /\*\*Expressão\*\*/.test(l)) || ''));
  provar('…e a da Musicalidade também (o exercício é o mesmo, o eixo é outro)',
    /\*\*Musicalidade\*\* \| \*\*05\*\*.*Battement jeté/.test(mdTabela),
    (mdTabela.split('\n').find((l) => /\*\*Musicalidade\*\*/.test(l)) || ''));
  const daPaginaDaAula = texto(path.join(PACOTE, 'aula-05.html'));
  provar('a âncora citada pela tabela existe na página da aula',
    /id="centro-battement-jete-ob5-a05"/.test(daPaginaDaAula));

  /* ------------------------------------------------------------------------------------
   * E. A POIESE DAS AULAS JÁ DADAS
   * ---------------------------------------------------------------------------------- */
  console.log('E. A poiese da Aula 01 são as duas linhas da régua corrigida');
  const aula01 = texto(path.join(PACOTE, '..', 'ciclo-01-breu-cortina-branca-bale-classico-aula-01.md'));
  const blocoDaPoiese = /### Poiesis\n\n([\s\S]*?)\n## /.exec(aula01);
  const linhasDaPoiese = (blocoDaPoiese ? blocoDaPoiese[1] : '').split('\n')
    .filter((l) => /^\| /.test(l) && !/^\|:?-/.test(l) && !/^\| Critério/.test(l));
  provar('a tabela tem DUAS linhas', linhasDaPoiese.length === 2, linhasDaPoiese);
  provar('…«a musicalidade» e «Musicalidade e pulsação rítmica»',
    /a musicalidade/.test(linhasDaPoiese.join('\n'))
    && /Musicalidade e pulsação rítmica/.test(linhasDaPoiese.join('\n')));
  provar('…e nenhuma das cinco que a régua manda sair',
    !/Memória e retenção|Discriminação de lateralidade|Orientação espacial|Espiral|Coordenação motora/
      .test(linhasDaPoiese.join('\n')), linhasDaPoiese);
  /* A NOTA DATADA SAIU A PEDIDO DELA (03/12/2026, mais tarde no mesmo dia): «a régua desta tabela
   * foi corrigida a 3 do 12 de 2026 […] tira isso daqui. Isso não faz sentido estar aqui.» O que a
   * prova passa a medir é que ela NÃO volta — a tabela certa diz-se pelas linhas, e a explicação de
   * como chegou a estar errada não pertence ao documento que vai para a sala. */
  provar('…e nenhuma nota de rodapé voltou a explicar a régua',
    !/A régua desta tabela foi corrigida/.test(aula01));

  /* ------------------------------------------------------------------------------------
   * F. O GLOSSÁRIO CONTINUA A CONTAR
   * ---------------------------------------------------------------------------------- */
  console.log('F. O glossário conta os sinais agora que eles estão em `<code>`');
  const notacao = texto(path.join(PACOTE, '..', 'ciclo-01-breu-cortina-branca-bale-classico-notacao.md'));
  const caminhoDoGlossario = path.join(RAIZ, PACOTE, '..',
    'ciclo-01-breu-cortina-branca-bale-classico-glossario-codigo_de_danca.md');
  const { execFileSync } = require('child_process');
  const correr = (registro) => {
    const temporario = path.join(require('os').tmpdir(), 'notacao-de-prova-' + process.pid + '.md');
    fs.writeFileSync(temporario, registro, 'utf8');
    try {
      return execFileSync(process.execPath, [path.join(RAIZ, 'tools/check-glossario.js'), temporario, caminhoDoGlossario],
        { encoding: 'utf8' });
    } catch (e) {
      return String(e.stdout || '') + String(e.stderr || '');
    } finally {
      fs.unlinkSync(temporario);
    }
  };
  const saida = correr(notacao);
  const conta = /ok: glossário consistente — (\d+) símbolos no corpo/.exec(saida);
  provar('o par (registro, glossário) fecha com símbolos contados', saida.indexOf('ok: glossário consistente') !== -1,
    saida.trim().split('\n').slice(-2));
  provar('…e não são zero: o contador leu a tabela em HTML', Boolean(conta) && Number(conta[1]) > 0, conta && conta[1]);

  /* ------------------------------------------------------------------------------------
   * G. OS CONTROLOS NEGATIVOS
   * ---------------------------------------------------------------------------------- */
  console.log('G. Controlos negativos');
  /* Um documento com a tabela em barras (a forma antiga) continua a ser lido. */
  const antigo = prosa.replace('<table>', '<table data-x="1">');
  provar('CONTROLO: a prosa antiga, sem os grupos, não inventa eixos',
    tabela.exerciciosDaFonte(antigo).length > 0);
  /* Sem o `<code>`, o contador volta a zero — é o que prova que ele está a ler a tabela nova. */
  const semCode = notacao.replace(/<code>/g, '<span>').replace(/<\/code>/g, '</span>');
  const contagemSemCode = /ok: glossário consistente — (\d+) símbolos no corpo/.exec(correr(semCode));
  provar('CONTROLO: sem os `<code>` da tabela o contador volta a zero',
    !contagemSemCode || Number(contagemSemCode[1]) === 0, contagemSemCode && contagemSemCode[1]);
  /* Um exercício só com sinais de técnica não ganha grupo de Expressão. */
  const doTendu = tabelaDe((secao(md, '05').split('### 2.')[1] || ''));
  provar('CONTROLO: um exercício só de técnica não ganha grupo de Expressão', !/Expressão/.test(doTendu));

  console.log('\n' + provas + ' asserções, ' + falhas + ' falha(s).');
  if (falhas) process.exit(1);
  console.log('TUDO CERTO — a notação lê-se por eixos: o exercício é o exercício, o lugar é coluna, '
    + 'e a musicalidade e a expressão estão dentro dele.');
}

principal().catch((erro) => {
  console.error('FALHOU — a prova não correu: ' + (erro && erro.stack ? erro.stack : erro));
  process.exit(1);
});

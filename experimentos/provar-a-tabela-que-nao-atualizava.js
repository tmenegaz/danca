'use strict';

/**
 * provar-a-tabela-que-nao-atualizava.js — os exercícios da aula 2 e da 3 chegam à tabela do plano
 * (03/12/2026).
 *
 * Palavras dela, a 03/12/2026: «Eu também já dei a aula 2, que tem barra e centro marcado.
 * Objetivo 2, aqui nos objetivos específicos, só que a coluna exercício está vazia, mas eu já
 * escolhi esses exercícios no modal e já dei essa aula, já lancei os dados. […] Os objetivos 3
 * também eu já fiz isso, e também não está atualizado aqui. Então, isso tem que ser sempre
 * atualizado.»
 *
 * O QUE ESTAVA ERRADO, e eram três coisas encadeadas:
 *
 *   1. A FONTE DA NOTAÇÃO SÓ CONHECIA A AULA 01. `derivarNotacao` escrevia uma única secção,
 *      «Exercícios da Aula 01», composta da sequência do ciclo. As aulas 02 e 03 tinham sequência
 *      no plano e não tinham exercício na notação — e a tabela «Objetivos por bloco e por aula»
 *      lê as âncoras DESSA fonte, e por isso a coluna saía «—».
 *   2. O GERADOR SÓ COMPUNHA A AULA 01. Mesmo com três secções na notação, o `gerar-ciclo.sh`
 *      passava `--exercicios aula-01=` e só compunha a página da primeira aula.
 *   3. A ÂNCORA COLIDIA. O mesmo exercício do ciclo aparece em mais de uma aula («Barra —
 *      Battement jeté» serve o objetivo 2 e está na sequência das duas), e o id fechava no
 *      objetivo: as duas secções escreviam `{#barra-battement-jete-ob2}`, e o `normalizar-ids.py`
 *      desempatava com um `-1` posicional — a página da aula 02 saía com
 *      `barra-battement-jete-ob2-1`, e a tabela citava `…-ob2`. Ligação morta, e a coluna vazia.
 *
 * E UMA QUARTA, do mesmo dia, que é outra pergunta: o objetivo 3 está declarado em
 * **Solo · Centro · Musicalidade** (`estrutura-de-cada-aula`) e a aula 3 foi criada em **Barra**
 * com o `Plié`. A tabela só tinha as três linhas declaradas, e nenhuma delas tem exercício em
 * Barra. A linha do par que a aula de facto trabalhou passa a existir — ela vem da SEQUÊNCIA, que
 * é uma resposta do plano, e não de uma suposição.
 *
 * A TERCEIRA CAMADA, medida aqui também: a JUSTIFICATIVA de cada bloco no formulário. Ela vem do
 * bloco 8 do plano («Distribuição do volume»), campo «Justificativa» — «no caso da musicalidade, é
 * pulso e frase» —, e não de uma frase escrita no código.
 */

const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const ciclo = require(path.join(RAIZ, 'motor/nucleo/derivar-ciclo.js'));
const eixos = require(path.join(RAIZ, 'motor/nucleo/eixos.js'));
const prosa = require(path.join(RAIZ, 'tools/gerar-aula-prosa.js'));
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
const envelope = ler('escola/breu/envelopes/plano-20261203-0944.json');
/* O `tabela-objetivos.js` lê o PLANO DERIVADO (`plano-XX.json`), não o envelope: os objetivos
 * específicos, os marcos por aula e a estrutura de cada aula já vêm cruzados de lá. */
const planoDerivado = ler(path.join(PACOTE, 'plano-01.json'));
const contexto = { ciclo: '01', escola: 'Breu', escolaNome: 'Breu' };

/* A notação, em memória: o mesmo documento que o gerador escreve. */
const notacao = ciclo.derivarNotacao({ plano: envelope, contexto });
/* As âncoras declaradas de um pedaço de markdown — a mesma forma que `tabela-objetivos` lê. */
const ancoras = (md) => [...String(md || '').matchAll(/\{#([a-z0-9-]+)\}/g)].map((m) => m[1]);
const daAula = (nn) => prosa.secaoDaAula(notacao, nn);
const ancorasDaAula = (nn) => ancoras(daAula(nn)).filter((a) => /-ob\d/.test(a));

console.log('A. A notação: um bloco por aula, e a âncora não colide');
{
  conferir('a notação tem as três secções de exercícios',
    ['01', '02', '03'].every((nn) => new RegExp('^## Exercícios da Aula ' + nn + '$', 'm').test(notacao)),
    (notacao.match(/^## Exercícios da Aula .*$/gm) || []).join(' · '));
  const todas = ancoras(notacao);
  const repetidas = todas.filter((a, i) => todas.indexOf(a) !== i);
  /* O DEFEITO DE ORIGEM: sem o sufixo da aula, «Barra — Battement jeté» do objetivo 2 aparecia na
   * secção da aula 01 e na da 02 com o MESMO id, e o normalizador desempatava com `-1`. */
  conferir('nenhuma âncora da notação se repete', repetidas.length === 0,
    [...new Set(repetidas)].slice(0, 4).join(' · '));
  conferir('…e o mesmo exercício tem âncora diferente em cada aula',
    ancorasDaAula('01').indexOf('barra-battement-jete-ob2') !== -1
    && ancorasDaAula('02').indexOf('barra-battement-jete-ob2-a02') !== -1,
    ancorasDaAula('02').join(' · '));
  /* A AULA 01 FICA SEM SUFIXO: as âncoras dela estão publicadas (glossário, aulas entregues). */
  conferir('a aula 01 conserva as âncoras de sempre (sem sufixo de aula)',
    ancorasDaAula('01').every((a) => !/-a0\d$/.test(a)), ancorasDaAula('01').slice(0, 3).join(' · '));
  const deUmaAula = ciclo.derivarNotacao({
    plano: { respostas: {
      'marcos-por-aula': { valor: ['objetivo de teste'] },
      'aula-1-sequencia': { valor: [{ Bloco: 'Barra', 'Objetivo específico': '1 — teste',
        'Conteúdo do nível': 'Plié', Tempos: '4', Compasso: '2/4' }] },
      repertorio: { valor: ['Plié'] },
    } },
    contexto,
  }) || '';
  conferir('CONTROLO: um plano de uma só aula continua a sair com uma secção',
    (deUmaAula.match(/^## Exercícios da Aula /gm) || []).length === 1,
    deUmaAula.slice(0, 80));
}

console.log('B. Cada página de aula tem as âncoras DELA, e só as dela');
{
  const conta = { '01': 22, '02': 4, '03': 1 };
  for (const nn of ['01', '02', '03']) {
    conferir('a secção da aula ' + nn + ' tem ' + conta[nn] + ' exercício(s)',
      ancorasDaAula(nn).length === conta[nn], String(ancorasDaAula(nn).length));
  }
  /* A PÁGINA NÃO PODE LEVAR OS EXERCÍCIOS DAS OUTRAS AULAS: a secção da aula 02 não pode conter a
   * âncora `…-ob1` de nenhum exercício da aula 01, e vice-versa. */
  const um = new Set(ancorasDaAula('01'));
  const dois = ancorasDaAula('02');
  conferir('a secção da aula 02 não traz âncoras da aula 01',
    dois.every((a) => !um.has(a)), dois.join(' · '));
  conferir('CONTROLO: uma aula que não existe não devolve secção nenhuma',
    prosa.secaoDaAula(notacao, '09') === '' || ancoras(prosa.secaoDaAula(notacao, '09')).length === 0,
    JSON.stringify(prosa.secaoDaAula(notacao, '09')).slice(0, 60));
}

console.log('C. A tabela cita as âncoras que existem');
{
  const indice = new Map(['01', '02', '03'].map((nn) => [nn, tabela.exerciciosDaFonte(daAula(nn))]));
  const md = tabela.tabela(planoDerivado, ['aula-01', 'aula-02', 'aula-03'], indice).join('\n');
  const alvos = [...md.matchAll(/\[[^\]]+\]\((aula-(\d+)\.html#[a-z0-9-]+)\)/g)]
    .map((m) => ({ link: m[1], nn: m[2], ancora: m[1].split('#')[1] }));
  conferir('a tabela cita exercícios das três aulas',
    new Set(alvos.map((a) => a.nn)).size === 3,
    [...new Set(alvos.map((a) => a.nn))].join(' · '));
  conferir('…e cada citação aponta para uma âncora que a secção daquela aula declara',
    alvos.every((a) => ancorasDaAula(a.nn).indexOf(a.ancora) !== -1),
    alvos.filter((a) => ancorasDaAula(a.nn).indexOf(a.ancora) === -1).map((a) => a.link).join(' · '));
  const linhaDo = (bloco, n) => (md.split('\n').find((l) => l.indexOf('| **' + bloco + '** | **'
    + n) === 0) || '');
  conferir('a linha «Barra · objetivo 02» nomeia o exercício da aula 02',
    /barra-battement-jete-ob2-a02/.test(linhaDo('Barra', '02')), linhaDo('Barra', '02'));
  /* O OBJETIVO 3: a aula foi dada em Barra, e o plano declara Solo · Centro · Musicalidade. A
   * linha do par que a aula trabalhou existe, e as declaradas também continuam lá. */
  conferir('a linha «Barra · objetivo 03» existe e nomeia o `Plié` da aula 03',
    /barra-plie-ob3-a03/.test(linhaDo('Barra', '03')), linhaDo('Barra', '03'));
  conferir('…e as linhas declaradas do objetivo 03 não desapareceram',
    ['Solo', 'Centro', 'Musicalidade'].every((b) => linhaDo(b, '03') !== ''),
    ['Solo', 'Centro', 'Musicalidade'].map((b) => b + ':' + (linhaDo(b, '03') ? 'sim' : 'não')).join(' '));
  /* CONTROLO NEGATIVO: sem o índice, a célula degrada para «—». É o que prova que a asserção
   * acima depende de as âncoras existirem, e não de a tabela escrever sempre a mesma coisa. */
  const semIndice = tabela.tabela(planoDerivado, ['aula-01', 'aula-02', 'aula-03'], new Map()).join('\n');
  conferir('CONTROLO: sem o índice dos exercícios, a célula do objetivo 02 fica «—»',
    /\| \*\*Barra\*\* \| \*\*02\*\*[^|]*\| — \|/.test(semIndice),
    (semIndice.split('\n').find((l) => l.indexOf('| **Barra** | **02') === 0) || ''));
}

console.log('D. A régua da poiese no documento da aula já lançada');
{
  /* A AULA 3 É FACT O — calendário, duração, lançamentos, proveniência não se reescrevem. A RÉGUA
   * da poiese, não: ela é o instrumento de quem lança, e com sete linhas no papel e duas no
   * formulário a marca não se podia ler de volta. As cinco que ela tirou saíram do documento
   * publicado, e o resto do documento não se tocou. */
  const html = texto(path.join(PACOTE, 'aula-03.html'));
  const i = html.indexOf('id="poiesis"');
  const j = html.indexOf('<h2', i + 10);
  const secao = html.slice(i, j > 0 ? j : i + 4000);
  const criterios = [...secao.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)]
    .map((m) => m[1].replace(/\s+/g, ' ').trim())
    .filter((_, i) => i % 3 === 0);
  conferir('o documento da aula 3 lista os dois critérios da poiese',
    criterios.length === 2, criterios.join(' · '));
  conferir('…e os cinco que ela tirou não voltam ao papel',
    criterios.every((c) => !/mem[oó]ria e reten|coordena[cç][aã]o motora|discrimina[cç][aã]o|orienta[cç][aã]o espacial|espiral/i.test(c)),
    criterios.join(' · '));
  /* O FACTO NÃO SE TOCOU: o documento continua a saber a data e a duração da aula, e a secção da
   * proveniência continua lá. É o que distingue corrigir a régua de reescrever a aula. */
  conferir('…e o resto do documento continua a ser a aula dada (data e duração)',
    /14\/12\/2026/.test(html) && /45 minutos/.test(html));
}

console.log('E. O pacote publicado — a ligação morta não volta');
{
  const planoHtml = texto(path.join(PACOTE, 'plano.html'));
  /* AS AULAS SÃO AS QUE O PACOTE TEM, e não uma lista escrita aqui: o ciclo cresce quando ela cria
   * a aula seguinte, e uma prova que fixasse «01 02 03» passaria a medir o dia em que foi escrita. */
  const aulasDoPacote = fs.readdirSync(path.join(RAIZ, PACOTE))
    .map((n) => /^aula-(\d{2})\.html$/.exec(n)).filter(Boolean).map((m) => m[1]).sort();
  const idsDaPagina = {};
  for (const nn of aulasDoPacote) {
    const html = texto(path.join(PACOTE, 'aula-' + nn + '.html'));
    idsDaPagina[nn] = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  }
  const links = [...planoHtml.matchAll(/href="aula-(\d+)\.html#([^"]+)"/g)]
    .map((m) => ({ nn: m[1], ancora: m[2] }))
    .filter((l) => idsDaPagina[l.nn]);
  conferir('o plano publicado liga aos exercícios de todas as aulas do pacote',
    aulasDoPacote.length > 1 && new Set(links.map((l) => l.nn)).size === aulasDoPacote.length,
    aulasDoPacote.join(' · ') + ' → ' + [...new Set(links.map((l) => l.nn))].join(' · '));
  const mortos = links.filter((l) => !idsDaPagina[l.nn].has(l.ancora));
  conferir('…e nenhuma dessas ligações morre na página', mortos.length === 0,
    mortos.slice(0, 3).map((l) => 'aula-' + l.nn + '.html#' + l.ancora).join(' · '));
  /* O SINTOMA, medido na página: a âncora com `-1` posicional. Ela só existe quando duas secções
   * declaram o mesmo id — e a tabela nunca a pode prever. */
  const posicionais = aulasDoPacote
    .flatMap((nn) => [...idsDaPagina[nn]].filter((i) => /-ob\d+-\d+$/.test(i)));
  conferir('…e nenhuma âncora de exercício saiu desempatada por posição', posicionais.length === 0,
    posicionais.join(' · '));
}

console.log('F. A justificativa do bloco vem do plano, e é a que ele escreveu');
{
  const volume = envelope.respostas['distribuicao-de-volume'].valor;
  const justificativa = new Map(volume.linhas
    .map((l) => [String(l.Bloco || '').trim().toLowerCase(), String(l.Justificativa || '').trim()]));
  /* As quatro que ela leu em voz alta na mesma mensagem: «no caso da musicalidade, ele escreveu que
   * a proporção do alvo vai ser de 10%, e […] é trabalhar o pulso e a frase. […] No caso do centro,
   * ele quer saber se houve a transferência e a sequência. No caso da barra, o apoio e o
   * alinhamento. No caso do solo, o aquecimento e a consciência corporal.» */
  const esperado = {
    solo: /aquecimento.*consci/i,
    barra: /apoio.*alinhamento/i,
    centro: /transfer[êe]ncia.*sequ[êe]ncia/i,
    musicalidade: /pulso.*frase/i,
  };
  for (const [bloco, padrao] of Object.entries(esperado)) {
    conferir('o plano justifica «' + bloco + '» com as palavras dele',
      padrao.test(justificativa.get(bloco) || ''), justificativa.get(bloco));
  }
  /* A LIGAÇÃO: o título da folha («Bloco 2 — Barra») tem de cair no nome que o plano usa
   * («Barra») — é o que faz `justificativaDoBloco(esp.nome)` achar a linha. */
  const config = ler(path.join(PACOTE, 'captura-aula-03.json'));
  const titulos = (config.blocos || []).map((b) => b.titulo || '').filter((t) => /^Bloco \d+ — /.test(t));
  conferir('o título de cada bloco da folha cai num bloco do plano',
    titulos.length > 0 && titulos.every((t) => justificativa.has(
      String(eixos.blocoDaDimensao(t) || '').trim().toLowerCase())),
    titulos.map((t) => t + ' → ' + eixos.blocoDaDimensao(t)).join(' · '));
  /* A JUSTIFICATIVA SAIU DA TELA A 03/12/2026 — e o que a prova guarda continua a ser a regra:
   * **o que a página diz de um bloco vem do PLANO, nunca de uma frase escrita no código.**
   *
   * Ela era impressa acima da tabela do espaço («Centro — Transferência e sequência.»). Com o
   * formulário em nichos, o que diz de que trata o bloco são os próprios nichos (Peso, Perna,
   * Braço), e a linha de prosa saiu com as outras — «o formulário tem campos e rótulos, e mais
   * nada» (02/12/2026). O que a página passou a ler do plano é a MÚSICA: o tempo e o compasso de
   * cada exercício (`blocoDeMusicalidade`), que agrupam a musicalidade em nichos. */
  const html = texto('tools/templates/lancamento.html');
  conferir('a página lê a música do PLANO da aula (`blocoDeMusicalidade`), e não de uma lista sua',
    /planoDaAula\.blocoDeMusicalidade/.test(html));
  /* A LEITURA DA MÚSICA PASSOU A SER UMA FUNÇÃO SÓ, NO MÓDULO (03/12/2026): `musicalidadeDe`
   * recebe o plano POR PARÂMETRO, porque a LEITURA do ciclo também agrupa pela mesma regra. A
   * asserção exige a chamada com o exercício — o que ela sempre quis dizer. */
  conferir('…e o tempo de cada exercício vem dessa leitura',
    /musicalidadeDe\(planoDaAula, p\.exercicio\)/.test(html));
  conferir('…e nenhuma justificativa está escrita no código',
    !/Pulso e frase/.test(html) && !/levesa e coordenação motora/.test(html));
  /* CONTROLO: um bloco que o plano não declara não ganha justificativa nenhuma. */
  conferir('CONTROLO: um bloco fora do plano não tem justificativa',
    !justificativa.has(String(eixos.blocoDaDimensao('Bloco 9 — Expressão') || '').toLowerCase()));
}

console.log('');
console.log(falhas ? `FALHOU — ${ok} ok, ${falhas} falha(s).` : `TUDO CERTO — ${ok} asserções, 0 falha(s).`);
process.exit(falhas ? 1 : 0);

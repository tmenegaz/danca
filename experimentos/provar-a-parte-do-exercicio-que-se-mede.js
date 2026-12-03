#!/usr/bin/env node
'use strict';

/*
 * provar-a-parte-do-exercicio-que-se-mede.js — cada eixo mede a SUA parte do exercício, e não o
 * exercício inteiro (03/12/2026).
 *
 * PALAVRAS DELA. «No aspecto técnica a gente mede o exercício inteiro, o batuma GT. Mas o batuma GT
 * ele tem quatro dimensões definidas dentro dele […] duas partes que são pra peso […] e duas partes
 * que são pra braço. […] Então a gente vai medir do aspecto técnico os dois pesos. E no aspecto
 * [poiese], que é da expressão, a gente vai medir os dois braços.» E a razão de ser: «tudo é batuma
 * GT, entendeu? Então tem que ficar claro isso, o que a gente mede do batuma GT.»
 *
 * O QUE ISTO MUDA, e onde: a folha de captura e o formulário de lançamento pediam UMA marca por
 * EXERCÍCIO nas três dimensões — quatro colunas na Técnica, quatro na Musicalidade, uma na
 * Expressão. Passam a pedir uma marca por PARTE, dentro do eixo dela: sete na Técnica (duas de peso
 * do Battement jeté, duas de perna do Battement tendu, uma do Plié, duas de perna do Relevé) e duas
 * na Expressão (os dois braços do Battement jeté). A Musicalidade continua com o exercício inteiro:
 * a música não se decompõe em categorias — é o compasso e a contagem do exercício.
 *
 * O NOME DE CADA LINHA É A NOTAÇÃO DA PARTE com a leitura ao lado — «é o único nome que distingue
 * as quatro», palavras dela — e o exercício vem à frente porque as partes de quatro exercícios
 * vivem na mesma tabela.
 *
 * O QUE SE PROVA, em seis secções e quatro controlos negativos:
 *
 *   A. as partes saem do DICIONÁRIO, pela categoria do sinal, e não de uma lista escrita no código;
 *   B. a Técnica mede as partes técnicas; a Expressão, as de braço; a Musicalidade, o exercício;
 *   C. a folha de captura e o config que o formulário lê têm as mesmas colunas e a mesma chave;
 *   D. a chave de cada coluna é ÚNICA — o slug sozinho colava as duas partes de peso;
 *   E. a aula 01, que declara Expressão na sequência com quatro exercícios, fica só com os braços;
 *   F. o formato antigo não se pode gerar outra vez.
 *
 * SEM REDE: envelopes e alfabeto do repositório, derivadores em processo.
 *
 *   node experimentos/provar-a-parte-do-exercicio-que-se-mede.js
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');
const ciclo = require(path.join(RAIZ, 'motor/nucleo/derivar-ciclo.js'));
const notacao = require(path.join(RAIZ, 'motor/nucleo/notacao.js'));
const eixos = require(path.join(RAIZ, 'motor/nucleo/eixos.js'));
const { linhaDeBaseDoElenco } = require(path.join(RAIZ, 'motor/nucleo/linha-de-base.js'));

const lerJSON = (p) => JSON.parse(fs.readFileSync(path.join(RAIZ, p), 'utf8'));
const texto = (p) => fs.readFileSync(path.join(RAIZ, p), 'utf8');
const PLANO = lerJSON('escola/breu/envelopes/plano-20261203-1637.json');
const PO = lerJSON('escola/breu/envelopes/po-20261203-1641.json');
const BASE = linhaDeBaseDoElenco([lerJSON('escola/breu/linhas-de-base/tami--20261202-1652.json')], 'tami');
const CONTEXTO = Object.assign({}, PLANO.contexto, { aulas: ['01', '02', '03', '04'] });
const PACOTE = 'professores/demi-plie/ciclos/ciclo-01-breu-cortina-branca-bale-classico';
const VARIANTE = 'ciclo-01-breu-cortina-branca-bale-classico';

let provas = 0;
let falhas = 0;
function provar(titulo, condicao, detalhe) {
  provas += 1;
  if (condicao) { console.log('  ok    ' + titulo); return; }
  falhas += 1;
  console.log('  FALHOU ' + titulo + (detalhe === undefined ? '' : ' → ' + JSON.stringify(detalhe)));
}

/* A MESMA FUNÇÃO DA FOLHA, e uma cópia local só para o controlo negativo contra o `HEAD` — onde
 * ela ainda não era exportada e a prova morria antes de contar a falha que interessa. */
const rotuloDoItem = (item) => {
  const s = String(item || '').trim();
  let fundura = 0;
  for (let i = 0; i < s.length; i += 1) {
    if (s[i] === '[') fundura += 1;
    else if (s[i] === ']') fundura = Math.max(0, fundura - 1);
    else if (s[i] === ':' && fundura === 0) return s.slice(0, i).trim();
  }
  return s;
};

const blocoDe = (dims, nome) => dims.find((d) => eixos.semAcento(d.dimensao) === eixos.semAcento(nome))
  || { itens: [] };
const semAcento = (t) => eixos.semAcento(String(t || ''));

async function principal() {
  /* ------------------------------------------------------------------------------------
   * A. AS PARTES SAEM DO DICIONÁRIO
   * ---------------------------------------------------------------------------------- */
  console.log('A. As partes saem do dicionário, pela categoria do sinal');
  const alfabeto = notacao.paraNotacao(notacao.NOTACAO_DO_CICLO);
  const registo = (nome) => {
    const verbete = alfabeto && alfabeto.verbetes && alfabeto.verbetes[nome];
    const registos = (verbete && (verbete.registos || verbete)) || {};
    return registos['8|2/4@breu'] || registos['4|2/4@breu'] || null;
  };
  const celulas = (nome) => {
    const r = registo(nome);
    if (!r || !r.celulas) return [];
    return Object.keys(r.celulas).reduce((t, d) => t.concat(r.celulas[d] || []), []);
  };
  const doJete = celulas('Battement jeté');
  provar('o dicionário da breu decompõe o Battement jeté em QUATRO partes',
    doJete.length === 4, doJete.map((c) => c.categoria));
  provar('…duas de peso', doJete.filter((c) => c.categoria === 'Peso').length === 2);
  provar('…e duas de braço', doJete.filter((c) => c.categoria === 'Braço').length === 2);
  provar('a categoria vira eixo: peso é técnica, braço é expressão',
    eixos.eixoDaCategoria('Peso') === 'tecnica' && eixos.eixoDaCategoria('Braço') === 'expressao');

  /* A FUNÇÃO EXISTE? A pergunta vem primeiro e a prova DEGRADA, para o controlo negativo contra o
   * `HEAD` contar falhas em vez de rebentar num `TypeError` — uma prova que não corre não distingue
   * «o defeito estava lá» de «a prova está mal escrita». */
  provar('o derivador sabe ler as partes de uma aula',
    typeof ciclo.partesPorExercicioEEixo === 'function');
  const partes = typeof ciclo.partesPorExercicioEEixo === 'function'
    ? ciclo.partesPorExercicioEEixo(PLANO, '05') : new Map();
  /* A CHAVE DO MAPA NORMALIZA SEM TIRAR O ACENTO (`semAcentoDeItem`): «battement jeté», com o é.
   * Duas cópias da normalização divergiriam — a prova usa a mesma forma, e não uma parecida. */
  const chave = (nome, eixo) => String(nome).toLowerCase().replace(/\s+/g, ' ').trim() + '|' + eixo;
  provar('o Battement jeté tem duas partes de técnica',
    (partes.get(chave('Battement jeté', 'tecnica')) || []).length === 2,
    partes.get(chave('Battement jeté', 'tecnica')));
  provar('…e duas de expressão',
    (partes.get(chave('Battement jeté', 'expressao')) || []).length === 2);
  provar('o nome de cada parte é a notação dela com a leitura ao lado',
    /^Battement jeté · \[Peso: .+\]: Lê-se: /.test((partes.get(chave('Battement jeté', 'tecnica')) || [''])[0]),
    (partes.get(chave('Battement jeté', 'tecnica')) || [''])[0]);
  provar('o Plié não tem parte de expressão — ele não decompõe braço',
    !partes.has(chave('Plié', 'expressao')));

  /* ------------------------------------------------------------------------------------
   * B. CADA EIXO MEDE A SUA PARTE
   * ---------------------------------------------------------------------------------- */
  console.log('B. Cada eixo mede a sua parte');
  const daQuinta = ciclo.dimensoesEItens(PO, PLANO, '05', BASE);
  const tecnica = blocoDe(daQuinta, 'Centro');
  const musicalidade = blocoDe(daQuinta, 'Musicalidade');
  const expressao = blocoDe(daQuinta, 'Expressão');
  provar('a Técnica do Centro tem SETE critérios — um por parte',
    tecnica.itens.length === 7, tecnica.itens.length);
  provar('…e são as duas de peso do jeté, as duas de perna do tendu, a do plié e as duas do relevé',
    tecnica.itens.filter((i) => /Peso/.test(i)).length === 2
    && tecnica.itens.filter((i) => /Perna/.test(i)).length === 5,
    tecnica.itens.map((i) => i.slice(0, 34)));
  provar('…e nenhuma delas é de braço — o braço não é técnica',
    tecnica.itens.every((i) => !/Braço/.test(i)));
  provar('a Expressão tem DUAS — os dois braços do jeté',
    expressao.itens.length === 2 && expressao.itens.every((i) => /Braço/.test(i)),
    expressao.itens.map((i) => i.slice(0, 34)));
  provar('…e nem o Battement tendu, nem o Plié, nem o Relevé entram nela',
    expressao.itens.every((i) => /^Battement jeté/.test(i)));
  provar('a Musicalidade continua com o EXERCÍCIO INTEIRO',
    musicalidade.itens.length === 4 && musicalidade.itens.join(' · ') === 'Battement jeté · Battement tendu · Plié · Relevé',
    musicalidade.itens);

  /* ------------------------------------------------------------------------------------
   * C. A FOLHA E O CONFIG DO FORMULÁRIO
   * ---------------------------------------------------------------------------------- */
  console.log('C. A folha e o config que o formulário lê dizem o mesmo');
  const folha = texto(path.join(PACOTE, '..', VARIANTE + '-captura-aula-05.md'));
  const linhaDaFolha = (crit) => new RegExp('^\\\\| ' + crit.replace(/[.*+?^${}()|[\]\\\\]/g, '\\\\$&') + ' \\\\|', 'm').test(folha);
  provar('a folha imprime as sete linhas da Técnica',
    tecnica.itens.every((i) => linhaDaFolha(rotuloDoItem(i))), tecnica.itens.length);
  provar('…e as duas da Expressão', expressao.itens.every((i) => linhaDaFolha(rotuloDoItem(i))));
  provar('…e a leitura de cada parte vai ao lado, na legenda',
    /O que cada critério pede/.test(folha) && /Lê-se: Peso, quinta posição, conduz a, ao lado, fecha, atrás/.test(folha));

  const config = lerJSON(path.join(PACOTE, 'captura-aula-05.json'));
  const colunasDe = (rotulo) => {
    const b = (config.blocos || []).find((x) => x.tipo === 'tabela' && semAcento(x.rotulo) === semAcento(rotulo));
    return (b && b.colunas) || [];
  };
  provar('o config do formulário declara as sete colunas da Técnica',
    colunasDe('Centro').length === 7, colunasDe('Centro').length);
  provar('…as duas da Expressão', colunasDe('Expressão').length === 2);
  provar('…e as quatro da Musicalidade', colunasDe('Musicalidade').length === 4);
  provar('as colunas do config são as mesmas da folha, pela ordem',
    JSON.stringify(colunasDe('Centro').map((c) => c.rotulo))
      === JSON.stringify(tecnica.itens.map((i) => rotuloDoItem(i))),
    colunasDe('Centro').map((c) => c.rotulo));

  /* ------------------------------------------------------------------------------------
   * D. A CHAVE É ÚNICA
   * ---------------------------------------------------------------------------------- */
  console.log('D. A chave de cada coluna é única');
  const chaves = colunasDe('Centro').map((c) => c.chave);
  provar('sete colunas, sete chaves', new Set(chaves).size === 7, chaves);
  /* O DEFEITO QUE ISTO FECHA: o slug só guarda letras e dígitos, e as duas partes de peso do mesmo
   * exercício davam `battement_jete_peso_5_5` — duas colunas a gravar a mesma marca. */
  const slug = (t) => (typeof ciclo.slugDe === 'function' ? ciclo.slugDe(t) : '');
  provar('CONTROLO: o slug sozinho colava as duas partes de peso',
    slug('Battement jeté · [Peso: 5ª → - ● × 5ª]') === slug('Battement jeté · [Peso: 5ª → - ● + 5ª]'),
    slug('Battement jeté · [Peso: 5ª → - ● × 5ª]'));
  provar('…e a chave do bloco desempata pela posição',
    chaves[0] === 'battement_jete_peso_5_5' && chaves[1] === 'battement_jete_peso_5_5_2', chaves.slice(0, 2));
  provar('a chave declarada é a mesma que a folha usa para o «Resultado na aula anterior»',
    typeof ciclo.chavesDoBloco === 'function'
    && ciclo.chavesDoBloco(tecnica.itens).get(tecnica.itens[1]) === chaves[1]);

  /* ------------------------------------------------------------------------------------
   * E. A AULA 01 — A EXPRESSÃO QUE TINHA QUATRO
   * ---------------------------------------------------------------------------------- */
  console.log('E. A aula 01 declara Expressão com quatro exercícios, e fica com os braços');
  const daPrimeira = ciclo.dimensoesEItens(PO, PLANO, '01', BASE);
  const expressaoUm = blocoDe(daPrimeira, 'Expressão');
  provar('a Expressão da aula 01 tem DUAS linhas, e não quatro',
    expressaoUm.itens.length === 2, expressaoUm.itens.length);
  provar('…as duas do Battement jeté', expressaoUm.itens.every((i) => /^Battement jeté · \[Braço/.test(i)),
    expressaoUm.itens);
  provar('e a Técnica dela tem sete por bloco',
    blocoDe(daPrimeira, 'Solo').itens.length === 7 && blocoDe(daPrimeira, 'Barra').itens.length === 7);

  /* ------------------------------------------------------------------------------------
   * F. O FORMATO ANTIGO NÃO SE PODE GERAR OUTRA VEZ
   * ---------------------------------------------------------------------------------- */
  console.log('F. O formato antigo não volta');
  /* «O formato antigo que está do um ao quatro vai ser completamente esquecido. É como se nunca
   * tivesse existido quando eu fizer o expurgo.» O que se pode provar aqui é o que o código
   * GERA: uma folha de aula com o exercício inteiro como critério da Técnica não sai de nenhuma
   * aula — em todas, o critério é a parte (ou o exercício, quando o dicionário não o decompõe). */
  const soExercicio = [];
  for (const nn of ['01', '02', '03', '04', '05']) {
    const dims = ciclo.dimensoesEItens(PO, PLANO, nn, BASE);
    for (const d of dims) {
      if (eixos.eixoDoBloco(d.dimensao) !== 'tecnica') continue;
      for (const item of d.itens) {
        if (/^[^·]+$/.test(item)) soExercicio.push(nn + ':' + d.dimensao + ':' + item);
      }
    }
  }
  provar('nenhuma aula gera a Técnica com o exercício inteiro como critério',
    soExercicio.length === 0, soExercicio.slice(0, 4));
  /* E o contrário, que é a regra de recurso: um exercício que o dicionário NÃO decompõe continua a
   * ter a linha dele. Injeta-se um exercício que não está no alfabeto e mede-se. */
  const semVerbete = JSON.parse(JSON.stringify(PLANO));
  semVerbete.respostas['aula-5-sequencia'].valor = semVerbete.respostas['aula-5-sequencia'].valor
    .concat([{ Bloco: 'Centro', 'Objetivo específico': '5 — Equilíbrio', 'Conteúdo do nível': 'Exercício inventado', Tempos: '8', Compasso: '2/4' }]);
  const comInventado = blocoDe(ciclo.dimensoesEItens(PO, semVerbete, '05', BASE), 'Centro');
  provar('um exercício sem verbete continua a ter linha, com o nome dele',
    comInventado.itens.indexOf('Exercício inventado') !== -1, comInventado.itens.slice(-2));
  provar('…e não ganha parte inventada',
    comInventado.itens.filter((i) => /Exercício inventado ·/.test(i)).length === 0);
  /* CONTROLO: sem verbete no dicionário não há partes — tira-se o do `Battement jeté` do alfabeto
   * em processo, mede-se, e repõe-se. A escola sem alfabeto NÃO serve de controlo: o produto compõe
   * pela vista partilhada quando a escola não declara a sua (é a mesma regra da notação), e por
   * isso as partes continuam a sair — como devem. */
  const alfabetoVivo = notacao.paraNotacao(notacao.NOTACAO_DO_CICLO);
  const guardado = alfabetoVivo && alfabetoVivo.verbetes ? alfabetoVivo.verbetes['Battement jeté'] : undefined;
  try {
    if (alfabetoVivo && alfabetoVivo.verbetes) delete alfabetoVivo.verbetes['Battement jeté'];
    const semJete = blocoDe(ciclo.dimensoesEItens(PO, PLANO, '05', BASE), 'Centro');
    provar('CONTROLO: sem verbete, o exercício fica com uma linha só, e sem parte inventada',
      semJete.itens.filter((i) => /^Battement jeté$/.test(i)).length === 1
      && semJete.itens.filter((i) => /^Battement jeté ·/.test(i)).length === 0,
      semJete.itens.slice(0, 3));
  } finally {
    if (guardado !== undefined) alfabetoVivo.verbetes['Battement jeté'] = guardado;
  }

  console.log('\n' + provas + ' asserções, ' + falhas + ' falha(s).');
  if (falhas) process.exit(1);
  console.log('TUDO CERTO — cada eixo mede a sua parte do exercício: a Técnica os pesos e as pernas, '
    + 'a Expressão os braços, a Musicalidade o exercício inteiro.');
}

principal().catch((erro) => {
  console.error('FALHOU — a prova não correu: ' + (erro && erro.stack ? erro.stack : erro));
  process.exit(1);
});

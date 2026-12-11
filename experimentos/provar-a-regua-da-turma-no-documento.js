#!/usr/bin/env node
'use strict';

/*
 * provar-a-regua-da-turma-no-documento.js — o documento diz com que régua mede (11/12/2026).
 *
 * O DEFEITO, e não é de texto: os três documentos que o professor entrega imprimem as marcas —
 * `Bom`, `Precisa melhorar` — **sem dizer com que régua se mede**. Quem lê o papel não sabe se `Bom`
 * é o primeiro de três níveis ou de quatro, nem qual é o pior de todos. A informação existe: o plano
 * do ciclo declara-a em `reguaDaRubrica`, e o formulário já a lê para desenhar os campos. O
 * documento não a recebia, e uma escala sem escala lê-se como opinião.
 *
 * E HÁ UMA SEGUNDA ARMADILHA, que é o que esta prova mais precisa de medir: o formulário tem uma
 * lista de RECURSO (`Satisfatório · Razoável · Em desenvolvimento · Não se aplica`) para o ciclo que
 * não declara régua nenhuma — no papel, essa lista seria uma AFIRMAÇÃO sobre a turma, a dizer que
 * ela mede por níveis que ninguém declarou. O documento declara a lacuna, e nunca a lista do código.
 *
 * O QUE ESTA PROVA MEDE:
 *
 *   A. O CASO REAL — o plano desta escola declara `Bom · Precisa melhorar · Recomeçar`, e as três
 *      vistas imprimem-nos, por essa ordem.
 *   B. A RÉGUA É LIDA, E NÃO FIXA — um plano com outros quatro níveis imprime os outros quatro.
 *      Sem esta secção, uma lista escrita dentro do código passaria na prova anterior.
 *   C. A LISTA DO CÓDIGO NUNCA ENTRA NO PAPEL — sem plano, ou com um plano vazio, sai a lacuna e
 *      não sai `Satisfatório`. É a diferença entre «ninguém declarou» e «esta turma mede assim».
 *   D. AS TRÊS VISTAS, E O QUE NÃO É NÍVEL — relatório, caderno e acompanhamento; e uma lista com
 *      entradas vazias não vira régua.
 *
 *   node experimentos/provar-a-regua-da-turma-no-documento.js
 */

const path = require('path');
const Vistas = require(path.join(__dirname, '..', 'tools/lib-vistas.js'));

const RAIZ = path.join(__dirname, '..');
const PLANO = require(path.join(RAIZ, 'publicacao/breu/cortina-branca-bale-classico/plano-01.json'));
const CAPTURA = require(path.join(RAIZ,
  'publicacao/breu/cortina-branca-bale-classico/captura-aula-01.json'));
const DADOS = require(path.join(RAIZ, 'professores/demi-plie/ciclos/historico',
  'ciclo-01-breu-cortina-branca-bale-classico-dados.antes-de-po-20261204-1912.json'));
const META = { id: '01', escola: 'Breu', duracao_min: 60 };

/* A lista de recurso do formulário, copiada aqui de propósito: esta prova mede que ela NÃO entra no
 * papel, e uma cópia é o que permite afirmá-lo sem depender de a ler do ficheiro do formulário. */
const REGUA_DO_CODIGO = ['Satisfatório', 'Razoável', 'Em desenvolvimento', 'Não se aplica'];
const LACUNA = '[Preencher: a régua da turma';

let n = 0;
let falhas = 0;
function conferir(rotulo, ok, detalhe) {
  n += 1;
  if (ok === true) { console.log('  ok    ' + rotulo); return; }
  falhas += 1;
  if (ok !== false) {
    console.log('  FALHA ' + rotulo + '  → a condição não é um booleano: ' + JSON.stringify(ok));
    return;
  }
  console.log('  FALHA ' + rotulo + (detalhe === undefined ? '' : '  → ' + JSON.stringify(detalhe)));
}

const vistas = (plano) => ({
  relatorio: Vistas.relatorio({ meta: META, dados: DADOS, aulas: ['01'], captura: CAPTURA, plano }),
  caderno: Vistas.caderno({ meta: META, dados: DADOS, aulas: ['01'], captura: CAPTURA, plano }),
  acompanhamento: Vistas.acompanhamento({
    meta: META, dados: DADOS, aluna: 'vava', aulas: ['01'], captura: CAPTURA, plano,
  }),
});
const secao = (md) => {
  const i = md.indexOf('A régua com que se mede');
  if (i === -1) return '';
  const j = md.indexOf('\n## ', i);
  return md.slice(i, j === -1 ? undefined : j);
};

/* ═══ A. O CASO REAL ═══════════════════════════════════════════════════════════════════════════ */

console.log('\nA. O caso real — o plano desta escola');

conferir('o plano declara a régua da turma (a premissa)',
  Array.isArray(PLANO.reguaDaRubrica) && PLANO.reguaDaRubrica.length > 0, PLANO.reguaDaRubrica);

const com = vistas(PLANO);
const sem = vistas(undefined);
const NIVEIS = PLANO.reguaDaRubrica.join(' · ');

['relatorio', 'caderno', 'acompanhamento'].forEach((v) => {
  conferir(`«${v}» imprime a régua da turma, na ordem do plano`,
    secao(com[v]).indexOf(`- ${NIVEIS}`) !== -1, secao(com[v]).split('\n').slice(0, 4));
  conferir(`«${v}» sem plano declara a lacuna`,
    secao(sem[v]).indexOf(LACUNA) !== -1, secao(sem[v]).slice(0, 200));
});

conferir('a régua desta turma não é a do código (senão esta secção não mede nada)',
  NIVEIS !== REGUA_DO_CODIGO.join(' · '), NIVEIS);
conferir('…e as marcas do documento são dela, palavra por palavra',
  com.relatorio.indexOf('Precisa melhorar') !== -1);

/* ═══ B. A RÉGUA É LIDA, E NÃO FIXA ════════════════════════════════════════════════════════════ */

console.log('\nB. Outra turma, outra régua');

const OUTRA = ['Insatisfatório', 'Em desenvolvimento', 'Satisfatório', 'Excelente'];
const outra = vistas(Object.assign({}, PLANO, { reguaDaRubrica: OUTRA }));
['relatorio', 'caderno', 'acompanhamento'].forEach((v) => {
  conferir(`«${v}» imprime os quatro níveis da OUTRA turma`,
    secao(outra[v]).indexOf(`- ${OUTRA.join(' · ')}`) !== -1
    && secao(outra[v]).indexOf('Bom') === -1, secao(outra[v]).split('\n').slice(0, 4));
});

/* ═══ C. A LISTA DO CÓDIGO NUNCA ENTRA NO PAPEL ════════════════════════════════════════════════ */

console.log('\nC. Sem régua declarada, a lacuna — e nunca a lista do código');

const casos = [
  ['sem plano', undefined],
  ['com um plano sem a chave', {}],
  ['com a lista vazia', { reguaDaRubrica: [] }],
  ['com a lista só de vazios', { reguaDaRubrica: ['', '   ', null] }],
  ['com a lista de tipos que não são nível', { reguaDaRubrica: [1, 2, { a: 1 }] }],
];
casos.forEach(([nome, plano]) => {
  const vs = vistas(plano);
  conferir(`sai a lacuna, e não sai nenhum nível do código — ${nome}`,
    ['relatorio', 'caderno', 'acompanhamento'].every((v) => secao(vs[v]).indexOf(LACUNA) !== -1
      && REGUA_DO_CODIGO.every((x) => secao(vs[v]).indexOf(x) === -1)),
    secao(vs.relatorio).slice(0, 200));
});

/* ═══ D. O QUE NÃO É NÍVEL NÃO VIRA NÍVEL ═════════════════════════════════════════════════════ */

console.log('\nD. A lista é limpa antes de ser impressa');

const suja = vistas(Object.assign({}, PLANO, {
  reguaDaRubrica: ['  Bom  ', '', 'Precisa melhorar', '   ', 'Recomeçar'],
}));
conferir('os vazios não entram, e o espaço à volta é aparado',
  secao(suja.relatorio).indexOf('- Bom · Precisa melhorar · Recomeçar') !== -1,
  secao(suja.relatorio).split('\n').slice(0, 4));
conferir('…e não sobra nenhum separador a mais',
  secao(suja.relatorio).indexOf('·  ·') === -1 && secao(suja.relatorio).indexOf('· ·') === -1);

console.log('');
if (falhas) {
  console.log(`FALHOU — ${falhas} de ${n} asserções.`);
  process.exit(1);
}
console.log(`OK — ${n} asserções.`);

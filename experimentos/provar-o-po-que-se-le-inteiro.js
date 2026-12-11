#!/usr/bin/env node
'use strict';

/*
 * provar-o-po-que-se-le-inteiro.js — a dimensão musical e a linha de base deixam de sair como lacuna
 * (11/12/2026).
 *
 * OS DOIS DEFEITOS, e são o §2.3 e o §2.4 do `PLANO-DOS-RELATORIOS.md`. Medidos com o PO real deste
 * ciclo (`publicacao/breu/cortina-branca-bale-classico/po-01.json`):
 *
 *   · o entregável **musicalidade** — o único que existe para a musicalidade — imprimia
 *     `[Preencher: a dimensão musical do PO]`, e o PO declara-a **duas vezes**:
 *     `dimensoesObservadas: […'Musicalidade'…]` e
 *     `itensPorDimensao: [{eixo: 'Poiesis', dimensao: 'Musicalidade', noCorpo: 'a música', …}]`.
 *   · o **acompanhamento** de uma aluna imprimia `[Preencher: linha de base — vem do PO, que não
 *     está no JSON]`, e o PO tem quatro grupos de linha de base.
 *
 * A CAUSA É UMA: quem lê o PO não o lê todo. `mdMusicalidade` procurava a dimensão em
 * `dimensoesDe(po)` — que lê `linhaDeBase` — com o campo `dimensao` e à espera de
 * `trazem · falta · dominam`. Essa forma existe nos fixtures de `experimentos/` e **não** nos PO
 * publicados, que usam `{grupo, aspectosObservados}`. E o acompanhamento não recebia o PO de todo.
 *
 * O QUE ESTA PROVA MEDE, e a última parte é a que impede a correcção de virar fé:
 *
 *   A. O CASO REAL — com o PO desta escola lido do disco, a dimensão aparece (nome, eixo, o corpo e
 *      os itens) e a linha de base aparece (os quatro grupos). Antes, as duas saíam como lacuna — e
 *      o «antes» é MEDIDO, correndo as vistas sem o PO e sem os itens, não afirmado de memória.
 *   B. A ORDEM DAS FONTES — `itensPorDimensao` vence; sem ele, `linhaDeBase` responde; sem nenhum
 *      dos dois, `dimensoesObservadas` dá o nome; e a vista DIZ que os itens não estão declarados.
 *      Sem esta última frase, um PO que só nomeia a dimensão passaria por um PO que a descreve.
 *   C. O QUE NÃO EXISTE CONTINUA LACUNA — sem PO, ou com um PO que não declara a dimensão, o vazio
 *      sai dito. A correcção não inventa dimensão nem linha de base.
 *   D. A FORMA ANTIGA NÃO FOI PERDIDA — um PO no contrato antigo (`{dimensao, trazem, falta,
 *      dominam}`) continua a imprimir o que imprimia.
 *
 *   node experimentos/provar-o-po-que-se-le-inteiro.js
 */

const path = require('path');
const Vistas = require(path.join(__dirname, '..', 'tools/lib-vistas.js'));

const RAIZ = path.join(__dirname, '..');
const PO = require(path.join(RAIZ, 'publicacao/breu/cortina-branca-bale-classico/po-01.json'));
const PLANO = require(path.join(RAIZ, 'publicacao/breu/cortina-branca-bale-classico/plano-01.json'));
const CAPTURA = require(path.join(RAIZ,
  'publicacao/breu/cortina-branca-bale-classico/captura-aula-01.json'));
const DADOS = require(path.join(RAIZ, 'professores/demi-plie/ciclos/historico',
  'ciclo-01-breu-cortina-branca-bale-classico-dados.antes-de-po-20261204-1912.json'));
const META = { id: '01', escola: 'Breu', duracao_min: 60 };
const AUSENTE = '[Preencher';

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

const semPO = (po) => {
  const c = JSON.parse(JSON.stringify(po));
  delete c.itensPorDimensao;
  delete c.dimensoesObservadas;
  delete c.linhaDeBase;
  return c;
};
const musicalidade = (po) => Vistas.musicalidade({ meta: META, po, plano: PLANO });
const acompanhamento = (po) => Vistas.acompanhamento({
  meta: META, dados: DADOS, aluna: 'vava', aulas: ['01'], captura: CAPTURA, po,
});

/* ═══ A. O CASO REAL ═══════════════════════════════════════════════════════════════════════════ */

console.log('\nA. O caso real — o PO desta escola, lido do disco');

conferir('o PO declara a musicalidade em `dimensoesObservadas` (a premissa)',
  (PO.dimensoesObservadas || []).some((d) => /music/i.test(String(d))));
conferir('…e em `itensPorDimensao`, com eixo e corpo (a premissa)',
  (PO.itensPorDimensao || []).some((x) => /music/i.test(String(x.dimensao)) && x.eixo));

const antes = musicalidade(semPO(PO));
const depois = musicalidade(PO);

conferir('antes da correcção a dimensão saía como lacuna',
  antes.indexOf(`${AUSENTE}: a dimensão musical do PO]`) !== -1);
conferir('depois da correcção não há lacuna nenhuma nesta secção',
  depois.indexOf(AUSENTE) === -1, depois.split('\n').filter((l) => l.indexOf(AUSENTE) !== -1));
conferir('o NOME da dimensão está no papel', depois.indexOf('**Musicalidade**') !== -1);
conferir('o EIXO também — é o que o PO declara e o que ninguém lia',
  depois.indexOf('eixo **Poiesis**') !== -1);
conferir('o que ela é NO CORPO', depois.indexOf('no corpo:** a música') !== -1);
conferir('e os itens, que são o que se observa',
  depois.indexOf('sustentar a transferência com musicalidade e controle do movimento') !== -1);

const base = acompanhamento(PO);
const semBase = acompanhamento(undefined);
conferir('antes da correcção a linha de base do acompanhamento saía como lacuna',
  semBase.indexOf(`${AUSENTE}: linha de base`) !== -1);
conferir('depois, os quatro grupos do PO estão lá',
  (PO.linhaDeBase || []).every((g) => base.indexOf(g.grupo) !== -1), PO.linhaDeBase.map((g) => g.grupo));
conferir('…e a lacuna desapareceu do acompanhamento',
  base.indexOf(`${AUSENTE}: linha de base`) === -1);
conferir('…e é dito de quem é a linha de base',
  base.indexOf('A linha de base é do **PO**') !== -1);

/* ═══ B. A ORDEM DAS FONTES ════════════════════════════════════════════════════════════════════ */

console.log('\nB. As três fontes, na ordem declarada');

const soLista = musicalidade({ dimensoesObservadas: ['Solo', 'Musicalidade'] });
conferir('só com `dimensoesObservadas`, o nome sai', soLista.indexOf('**Musicalidade**') !== -1);
conferir('…e a vista DIZ que os itens não estão declarados',
  soLista.indexOf('não declara os itens dela') !== -1);
conferir('…e não inventa eixo nem corpo',
  soLista.indexOf('no corpo:**') === -1 && soLista.indexOf('eixo **') === -1);

const daBase = musicalidade({
  linhaDeBase: [{ grupo: 'Musicalidade', aspectosObservados: 'o pulso' }],
});
conferir('sem `itensPorDimensao`, a linha de base responde', daBase.indexOf('**Musicalidade**') !== -1);
conferir('…e traz o que ela observa', daBase.indexOf('o pulso') !== -1);

const vence = musicalidade({
  dimensoesObservadas: ['Musicalidade'],
  itensPorDimensao: [{ eixo: 'Poiesis', dimensao: 'Musicalidade', noCorpo: 'a música', itens: 'o pulso' }],
});
conferir('`itensPorDimensao` vence a lista — traz eixo e corpo',
  vence.indexOf('eixo **Poiesis**') !== -1 && vence.indexOf('não declara os itens') === -1);

/* ═══ C. O QUE NÃO EXISTE CONTINUA LACUNA ══════════════════════════════════════════════════════ */

console.log('\nC. Sem PO, ou sem a dimensão, o vazio sai dito');

[['sem PO nenhum', undefined],
  ['com um PO vazio', {}],
  ['com um PO que não declara a musicalidade', { dimensoesObservadas: ['Solo'], linhaDeBase: [] }],
].forEach(([nome, po]) => {
  conferir(`a musicalidade sai como lacuna — ${nome}`,
    musicalidade(po).indexOf(`${AUSENTE}: a dimensão musical do PO]`) !== -1);
});

conferir('a linha de base sai como lacuna quando o PO não chegou',
  acompanhamento(undefined).indexOf(`${AUSENTE}: linha de base`) !== -1);
conferir('…e a lacuna não afirma o que não se mediu',
  acompanhamento(undefined).indexOf('não está no JSON') === -1);
conferir('…e diz o que falta, em vez de ficar em branco',
  acompanhamento({}).indexOf('não se inventa') !== -1);

/* ═══ D. A FORMA ANTIGA NÃO SE PERDEU ══════════════════════════════════════════════════════════ */

console.log('\nD. O contrato antigo continua a ler-se');

const antigo = musicalidade({
  linhaDeBase: [{ dimensao: 'Musicalidade', trazem: 'o pulso', falta: 'a respiração', dominam: 'o andamento' }],
});
conferir('o PO do contrato antigo imprime os três campos',
  antigo.indexOf('trazem:** o pulso') !== -1
  && antigo.indexOf('falta:** a respiração') !== -1
  && antigo.indexOf('já dominam:** o andamento') !== -1, antigo.slice(0, 400));

console.log('');
if (falhas) {
  console.log(`FALHOU — ${falhas} de ${n} asserções.`);
  process.exit(1);
}
console.log(`OK — ${n} asserções.`);

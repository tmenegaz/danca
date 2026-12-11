#!/usr/bin/env node
'use strict';

/*
 * provar-a-lista-que-ela-cortou.js — o guia e a musicalidade saem da lista de entregáveis
 * (11/12/2026).
 *
 * A DECISÃO É DELA, E É DE 09/12/2026: «guia e musicalidade como entregáveis **saem**». Repetida
 * hoje — «eu acho que a gente tinha conversado sobre essa musicalidade do ciclo […] e sobre essa
 * lista aqui de entregáveis […] do jeito que aparece não tá certo» — e o que ela viu era a lista a
 * oferecer cinco ficheiros, dois deles do modelo que o plano substitui pelos dois ambientes.
 *
 * O QUE ESTA PROVA MEDE, e a última secção é a que impede o corte de virar perda:
 *
 *   A. A LISTA — três entregáveis: o acompanhamento (por aluna), o relatório (por aula) e o caderno
 *      (do ciclo). O guia e a musicalidade NÃO estão.
 *   B. O CÓDIGO NÃO FICOU ATRÁS — não há ramo a gerar `guia` nem `musicalidade` na página, nem nome
 *      de ficheiro para eles. Um seletor sem a opção e um ramo que ainda a produza seria a lista a
 *      mentir ao contrário.
 *   C. O QUE ELES ERAM NÃO SE PERDEU — o guia continua a ser gerado para a PÁGINA DA AULA
 *      (`tools/gerar-vista.js` chama `Vistas.guia`), e a musicalidade continua a ser impressa nos
 *      documentos quando o ciclo a registou. O que saiu foi o lugar onde eram um ficheiro a
 *      descarregar, não a vista.
 *
 *   node experimentos/provar-a-lista-que-ela-cortou.js
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const PAGINA = path.join(RAIZ, 'tools/templates/lancamento.html');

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

const fonte = fs.readFileSync(PAGINA, 'utf8');

/* ═══ A. A LISTA ═══════════════════════════════════════════════════════════════════════════════ */

console.log('\nA. A lista tem três, e o guia e a musicalidade não estão nela');

const achado = /const ORDEM_ENTREGAVEIS = \[([^\]]*)\]/.exec(fonte);
const ordem = achado ? achado[1] : '';
const nomes = ordem.split(',').map((x) => x.trim().replace(/['"]/g, '')).filter(Boolean);

conferir('a ordem declarada tem os três que ficam',
  JSON.stringify(nomes) === JSON.stringify(['acompanhamento', 'relatorio', 'caderno']), nomes);
conferir('…e o seletor é construído a partir dela (não há uma segunda lista)',
  /ORDEM_ENTREGAVEIS\.forEach/.test(fonte));
conferir('`guia` não é entregável', nomes.indexOf('guia') === -1, nomes);
conferir('`musicalidade` não é entregável', nomes.indexOf('musicalidade') === -1, nomes);

const blocoAchado = /const ENTREGAVEIS = \{[\s\S]*?\n\};/.exec(fonte);
const bloco = blocoAchado ? blocoAchado[0] : '';
conferir('o dicionário dos entregáveis também não os declara',
  bloco.indexOf('guia') === -1 && bloco.indexOf('musicalidade') === -1, bloco);

/* ═══ B. O CÓDIGO NÃO FICOU ATRÁS ═════════════════════════════════════════════════════════════ */

console.log('\nB. Não sobrou ramo a gerar o que a lista já não oferece');

conferir('não há ramo `tipo === guia`', fonte.indexOf("tipo === 'guia'") === -1);
conferir('não há nome de ficheiro para o guia nem para a musicalidade',
  fonte.indexOf('guia-de-observacao-') === -1 && fonte.indexOf('musicalidade-$') === -1);
conferir('e `Vistas.guia` / `Vistas.musicalidade` não são chamados nesta página',
  fonte.indexOf('Vistas.guia(') === -1 && fonte.indexOf('Vistas.musicalidade(') === -1);

/* ═══ C. O QUE ELES ERAM NÃO SE PERDEU ════════════════════════════════════════════════════════ */

console.log('\nC. O guia continua a ser gerado — para a página da aula, não como ficheiro');

const vista = fs.readFileSync(path.join(RAIZ, 'tools/gerar-vista.js'), 'utf8');
conferir('`tools/gerar-vista.js` chama `Vistas.guia`', /Vistas\.guia\(/.test(vista));
conferir('…e a vista tem nome declarado em `gerar-vista`', /guia-de-observacao/.test(vista));

const vis = require(path.join(RAIZ, 'tools/lib-vistas.js'));
conferir('a lib continua a exportar `guia` e `musicalidade`',
  typeof vis.guia === 'function' && typeof vis.musicalidade === 'function');

console.log('');
if (falhas) {
  console.log(`FALHOU — ${falhas} de ${n} asserções.`);
  process.exit(1);
}
console.log(`OK — ${n} asserções.`);

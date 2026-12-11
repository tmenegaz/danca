#!/usr/bin/env node
'use strict';

/*
 * provar-o-botao-diz-qual-e-a-aula.js — «Lançar os dados desta aula» leva à aula (11/12/2026).
 *
 * O DEFEITO, medido na página dela: dentro da aula 06, o botão do guia levava a `lancamento.html`
 * e mais nada. O formulário abria com o filtro em «(todas)» — e a frase dela foi «não tem nenhuma
 * aula selecionada lá em cima, então não vai abrir nada».
 *
 * A CAUSA NÃO ERA O FORMULÁRIO: ele lê `?ciclo=&aula=` desde 06/11 (`aulaPedidaNaUrl`, e a aula
 * pedida sobrevive à senha — é o que o comentário de `trocarCiclo` garante). O elo que faltava era
 * o LINK: o derivador escrevia `href="lancamento.html"` e não dizia de que aula estava a falar.
 *
 * O QUE ESTA PROVA MEDE:
 *
 *   A. O LINK DESTA AULA — o documento da aula 06 traz `lancamento.html?ciclo=01&aula=06`.
 *   B. O QUE NÃO SE INVENTA — num ciclo sem id (`contexto.ciclo` ausente, que o derivador escreve
 *      como `NN`), o link não leva `?aula=NN`: um parâmetro que o formulário recusaria seria uma
 *      promessa que não se cumpre, e o filtro cairia em «(todas)» na mesma.
 *   C. O FORMULÁRIO ACEITA O QUE O LINK MANDA — a página lê `aula` da URL e tem o ramo que a
 *      aplica depois da senha. Se este lado desaparecer, a prova diz, em vez de o link passar a
 *      apontar para o vazio.
 *
 *   node experimentos/provar-o-botao-diz-qual-e-a-aula.js
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const derivar = require(path.join(RAIZ, 'motor/nucleo/derivar-ciclo.js'));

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

/* O PO e o plano desta escola, lidos do disco — a mesma fonte que o gerador usa. */
const PAC = path.join(RAIZ, 'professores/demi-plie/ciclos');
const PO = JSON.parse(fs.readFileSync(path.join(PAC, 'ciclo-01-breu-cortina-branca-bale-classico/po-01.json'), 'utf8'));
const PLANO = JSON.parse(fs.readFileSync(path.join(PAC, 'ciclo-01-breu-cortina-branca-bale-classico/plano-01.json'), 'utf8'));

const aula = (nn, contexto) => derivar.derivarAula({
  nn, plano: PLANO, po: PO, contexto: Object.assign({ escola: 'Breu' }, contexto || {}),
});

const CONTRATO = /<a class="acao" href="([^"]*)">Lançar os dados desta aula<\/a>/;

/* ═══ A. O LINK DESTA AULA ════════════════════════════════════════════════════════════════════ */

console.log('\nA. O botão diz qual é a aula');

const comCiclo = aula('06', { ciclo: '01' });
const link = (CONTRATO.exec(comCiclo) || [])[1];

conferir('o botão do guia existe no documento da aula', Boolean(link), link);
conferir('…e aponta para o formulário com o ciclo e a aula',
  link === 'lancamento.html?ciclo=01&aula=06', link);
conferir('…e continua a ser um caminho RELATIVO (o pacote viaja para qualquer pasta)',
  /^lancamento\.html/.test(String(link)) && String(link).indexOf('://') === -1, link);

const outra = (CONTRATO.exec(aula('02', { ciclo: '01' })) || [])[1];
conferir('outra aula leva a outra aula — o número não está fixo',
  outra === 'lancamento.html?ciclo=01&aula=02', outra);

/* ═══ B. O QUE NÃO SE INVENTA ═════════════════════════════════════════════════════════════════ */

console.log('\nB. Um ciclo sem id não inventa `?aula=NN`');

const semCiclo = (CONTRATO.exec(aula('06', {})) || [])[1];
conferir('sem id de ciclo, o parâmetro do ciclo não entra',
  String(semCiclo).indexOf('ciclo=NN') === -1, semCiclo);
conferir('…e a aula continua a entrar, porque o número dela é verdadeiro',
  semCiclo === 'lancamento.html?aula=06', semCiclo);
conferir('…e nunca fica um `?` pendurado nem um `&` a mais',
  !/\?$|&&|\?&/.test(String(semCiclo)), semCiclo);

/* ═══ C. O FORMULÁRIO ACEITA O QUE O LINK MANDA ═══════════════════════════════════════════════ */

console.log('\nC. O formulário lê os dois parâmetros que o link escreve');

const fonte = fs.readFileSync(path.join(RAIZ, 'tools/templates/lancamento.html'), 'utf8');
conferir('a página lê `aula` da URL', /get\('aula'\)/.test(fonte));
conferir('a página lê `ciclo` da URL', /get\('ciclo'\)/.test(fonte));
conferir('e há o ramo que APLICA a aula pedida depois da senha — sem ele o parâmetro morria no «Abrir»',
  /aulaPedidaNaUrl/.test(fonte) && /const pedida = aulaPedidaNaUrl/.test(fonte));

console.log('');
if (falhas) {
  console.log(`FALHOU — ${falhas} de ${n} asserções.`);
  process.exit(1);
}
console.log(`OK — ${n} asserções.`);

#!/usr/bin/env node
'use strict';

/*
 * provar-o-rotulo-do-campo.js — o documento que se entrega não imprime o nome do campo (11/12/2026).
 *
 * O DEFEITO, e é o §2.5 do `PLANO-DOS-RELATORIOS.md`, um dos cinco que a medição encontrou e que
 * ficaram por corrigir:
 *
 *   «- **Os elementos basilares:** aspectosObservados *o tendu*»
 *
 * `aspectosObservados` é o NOME DO CAMPO no extrator. Saiu impresso no guia de observação — o papel
 * que vai para a mão do professor — porque a vista o usava como rótulo.
 *
 * PORQUE É QUE ESTA PROVA NÃO FOI PARA O `provar-po-completo`: ele já está vermelho, e aborta na
 * asserção 11 («a linha de base segue com as cinco marcas»). Uma asserção acrescentada lá nunca
 * correria — e uma cobertura que não corre é pior do que nenhuma, porque parece que existe.
 *
 * O QUE SE MEDE, e a segunda metade é a que impede a recaída:
 *
 *   A. O CAMPO CONHECIDO — `aspectosObservados` sai «aspectos observados», e a palavra crua não
 *      aparece no documento.
 *   B. O CAMPO QUE NINGUÉM PREVIU — uma chave nova, que não está em dicionário nenhum, sai legível
 *      pela REGRA (o camelCase parte-se). Sem isto, a correcção seria um remendo para a chave de
 *      hoje, e a próxima voltaria a sair crua.
 *   C. O QUE JÁ É PALAVRA NÃO SE TRADUZ — `traz`, `falta`, `dominam` e `dimensao` são vocabulário
 *      do PO; traduzi-los seria inventar.
 *
 * Sem rede e sem navegador: a vista é uma função pura de dados para texto.
 *
 *   node experimentos/provar-o-rotulo-do-campo.js
 */

const path = require('path');
const Vistas = require(path.join(__dirname, '..', 'tools/lib-vistas.js'));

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

const META = { id: '01', escola: 'Breu' };
const guia = (linhaDeBase) => Vistas.guia({
  meta: META, plano: null, aula: '1', data: '2026-10-08',
  po: { phenomenon: ['o eixo'], subjects: ['Vavá'], linhaDeBase },
});
/** A secção da linha de base, e só ela — para a asserção não passar por uma frase de outro sítio. */
const secao = (texto) => {
  const i = texto.indexOf('### Linha de base');
  const j = texto.indexOf('###', i + 5);
  return i === -1 ? '' : texto.slice(i, j === -1 ? undefined : j);
};

console.log('\nA. O campo conhecido sai com a palavra que se lê');
{
  const g = guia([{ dimensao: 'Os elementos basilares', aspectosObservados: 'o tendu',
    precisaDesenvolver: 'a respiração' }]);
  const s = secao(g);
  conferir('o nome do campo NÃO aparece no documento',
    g.indexOf('aspectosObservados') === -1 && g.indexOf('precisaDesenvolver') === -1,
    { aspectos: g.indexOf('aspectosObservados'), precisa: g.indexOf('precisaDesenvolver') });
  conferir('…e o valor sai com o rótulo legível, e não perdido',
    /aspectos observados \*o tendu\*/.test(s), s.replace(/\s+/g, ' ').slice(0, 160));
  conferir('…e o segundo campo também',
    /precisa desenvolver \*a respiração\*/.test(s), s.replace(/\s+/g, ' ').slice(0, 160));
  /* O RÓTULO DA LINHA continua a ser o VALOR da primeira coluna — «Os elementos basilares» —, e
   * não o nome do campo dela. Essa metade nunca esteve errada; mede-se para não se perder. */
  conferir('…e o rótulo da linha continua a ser o valor, e não a chave',
    /\*\*Os elementos basilares:\*\*/.test(s), s.replace(/\s+/g, ' ').slice(0, 120));
}

console.log('\nB. O campo que ninguém previu também sai legível — é a REGRA, e não o dicionário');
{
  const g = guia([{ dimensao: 'Os elementos basilares', oQueElaAindaNaoFaz: 'a quinta' }]);
  const s = secao(g);
  conferir('uma chave nova não sai crua no documento',
    s.indexOf('oQueElaAindaNaoFaz') === -1, s.replace(/\s+/g, ' ').slice(0, 160));
  conferir('…e sai partida em palavras',
    /o que ela ainda nao faz/.test(s), s.replace(/\s+/g, ' ').slice(0, 160));
  /* A REGRA, MEDIDA DIRECTAMENTE — para a asserção não depender de um caso que o guia compõe. */
  const r = Vistas.helpers.rotuloDoCampo;
  conferir('o camelCase parte-se e o resto baixa',
    r('oQueElaAindaNaoFaz') === 'o que ela ainda nao faz' && r('alunoId') === 'aluno id',
    [r('oQueElaAindaNaoFaz'), r('alunoId')]);
  conferir('…e um nome já escrito com espaço ou hífen passa tal e qual',
    r('campo_novo') === 'campo novo' && r('outro-campo') === 'outro campo',
    [r('campo_novo'), r('outro-campo')]);
}

console.log('\nC. O que já é palavra não se traduz');
{
  const r = Vistas.helpers.rotuloDoCampo;
  for (const palavra of ['traz', 'falta', 'dominam', 'dimensao']) {
    conferir('«' + palavra + '» fica «' + palavra + '» — é vocabulário do PO, não um nome de campo',
      r(palavra) === palavra, r(palavra));
  }
  const vazio = r('');
  conferir('uma chave vazia não vira palavra nenhuma', vazio === '', vazio);
}

console.log('');
if (falhas === 0) {
  console.log('TUDO CERTO — ' + n + ' asserções, 0 falha(s).');
} else {
  console.log('FALHOU — ' + falhas + ' de ' + n + ' asserção(ões).');
  process.exitCode = 1;
}

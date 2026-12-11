#!/usr/bin/env node
'use strict';

/*
 * provar-a-musicalidade-que-se-registava.js — os três documentos passam a imprimir a musicalidade
 * que o dado tem (11/12/2026).
 *
 * O DEFEITO, e é o §2.2 do `PLANO-DOS-RELATORIOS.md`. Medido nos ficheiros reais a 11/12/2026: a
 * aula 01 do ciclo tem, no dado, `musicalidade.vava['sustentar_a_transferencia…'] = 'Precisa
 * melhorar'` — e os três documentos (`relatorio`, `acompanhamento`, `caderno`) imprimem **zero**
 * menções à palavra «musical».
 *
 * A CAUSA, lida e não suposta: os três laços percorrem os blocos da **captura do ciclo**, e a
 * captura da aula 01 **não declara** um bloco de musicalidade. A da aula 05 declara
 * (`Bloco 4 — Musicalidade`, `chave: 'musicalidade'`) — e por isso o defeito não aparecia em todas
 * as aulas e não se deu por ele. Um registo que existe e um documento que o não vê.
 *
 * A CORRECÇÃO, e é uma só porta: quando a captura não declara o bloco e o dado tem marcas, o bloco
 * é **composto a partir do dado** (`blocoDaMusicalidadeDoDado`), com as chaves como colunas e o
 * rótulo legível. Os três documentos o recebem pelo mesmo sítio.
 *
 * O QUE ESTA PROVA MEDE, e as duas últimas partes são as que impedem a correcção de virar mentira:
 *
 *   A. O CASO REAL — com os ficheiros desta escola lidos do disco, a aula 01 imprime a marca, e as
 *      três vistas a imprimem. As menções antes da correcção são medidas por uma cópia do
 *      comportamento antigo, não afirmadas de memória.
 *   B. O BLOCO COMPOSTO É DECLARADO — a secção diz que não vem da captura do ciclo. Sem isto, o
 *      documento afirmaria que a aula seguiu uma régua que o ciclo não declara: uma mentira trocada
 *      por outra.
 *   C. A DECLARAÇÃO DO CICLO MANDA — onde a captura declara o bloco (aula 05), nada é composto, a
 *      declaração não aparece, e as colunas são as do ciclo e não as do dado.
 *   D. NÃO SE INVENTA BLOCO — sem marcas, sem musicalidade, com musicalidade vazia ou com um valor
 *      que não é objecto, não nasce bloco nenhum. Um bloco vazio no papel lê-se «não foi observado»,
 *      que é uma afirmação que ninguém fez.
 *   E. OS CHAMADORES ANTIGOS NÃO MUDAM — `blocosDaCaptura(captura)` sem `aula` continua a devolver
 *      exactamente a declaração do ciclo. É o que mantém as provas antigas a medir o que mediam.
 *
 *   node experimentos/provar-a-musicalidade-que-se-registava.js
 */

const path = require('path');
const Vistas = require(path.join(__dirname, '..', 'tools/lib-vistas.js'));

const RAIZ = path.join(__dirname, '..');
const CAPTURA = (n) => require(path.join(RAIZ,
  'publicacao/breu/cortina-branca-bale-classico', 'captura-aula-' + n + '.json'));
const DADOS = require(path.join(RAIZ, 'professores/demi-plie/ciclos/historico',
  'ciclo-01-breu-cortina-branca-bale-classico-dados.antes-de-po-20261204-1912.json'));
const META = { id: '01', escola: 'Breu', duracao_min: 60 };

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

const conta = (texto, palavra) => (String(texto).match(new RegExp(palavra, 'gi')) || []).length;

/* O `dados` é argumento para a prova poder correr as vistas sobre a cópia sem a marca — que é o
 * «antes» — sem nunca tocar no ficheiro. */
const relatorio = (aula, captura, dados) => Vistas.relatorio({
  meta: META, dados: dados || DADOS, aulas: [aula], captura,
});
const caderno = (aula, captura, dados) => Vistas.caderno({
  meta: META, dados: dados || DADOS, aulas: [aula], captura,
});
const acompanhamento = (aula, captura, dados) => Vistas.acompanhamento({
  meta: META, dados: dados || DADOS, aluna: 'vava', aulas: [aula], captura,
});

/* ─── O «ANTES» NÃO SE ESCREVE DE MEMÓRIA ─────────────────────────────────────────────────────
 * «Antes imprimia zero menções» é uma afirmação sobre o passado, e uma afirmação sobre o passado
 * envelhece: bastava alguém mexer na captura ou no dado para deixar de ser verdade sem ninguém
 * notar. A tentação era filtrar o bloco da captura — e está **errado**: a composição lê o *dado*,
 * não a captura, por isso filtrar a captura não reproduz nada e a prova mediria-se a si mesma.
 *
 * O «antes» fiel é outro: a única coisa que a correcção acrescenta é `blocoDaMusicalidadeDoDado`,
 * que lê `aula.musicalidade` e mais nada. Uma cópia da aula **sem** esse campo produz, palavra por
 * palavra, o documento de antes — e é essa cópia que a prova passa às três vistas. */
const AULA_01 = DADOS.aulas['01'];
const CRITERIO = 'sustentar_a_transferencia_com_musicalidade_e_controle_do_movimento';
const DADOS_SEM = JSON.parse(JSON.stringify(DADOS));
delete DADOS_SEM.aulas['01'].musicalidade;

/* ═══ A. O CASO REAL ═══════════════════════════════════════════════════════════════════════════ */

console.log('\nA. O caso real — a aula 01, com os ficheiros desta escola');

const MARCA = AULA_01.musicalidade.vava[CRITERIO];

conferir('o dado da aula 01 tem mesmo a marca (é dela que tudo depende)',
  MARCA === 'Precisa melhorar', MARCA);

conferir('a captura da aula 01 não declara bloco de musicalidade (é o defeito)',
  (CAPTURA('01').blocos || []).every((b) => b.chave !== 'musicalidade'));

/* E é por isso que o laço antigo não tinha o que imprimir: a lista antiga de blocos é a da captura. */
conferir('a lista antiga de blocos não tem musicalidade nenhuma (a causa, medida)',
  Vistas.helpers.blocosDaCaptura(CAPTURA('01')).every((b) => b.chave !== 'musicalidade'));

const antesRel = relatorio('01', CAPTURA('01'), DADOS_SEM);
const depoisRel = relatorio('01', CAPTURA('01'));

/* O QUE SE CONTA NÃO É A PALAVRA — é a marca. «musical» também aparece, antes da correcção, dentro
 * do NOME de um identificador («não casam com nenhuma coluna…: `sustentar_a_transferencia_com_
 * musicalidade…`»). Contar a palavra daria «mencionava» a um documento que não imprimia marca
 * nenhuma — e é esse o erro que esta prova existe para não cometer. Conta-se a secção e o rótulo
 * legível da coluna. */
const ROTULO = 'sustentar a transferencia com musicalidade e controle do movimento';
/* O rótulo é o mesmo nas três vistas; o título não — o relatório abre `### Musicalidade` e o
 * caderno e o acompanhamento escrevem `- **Musicalidade:**`. O que se mede é a marca. */
const temAMarca = (md) => md.indexOf('Musicalidade') !== -1 && md.indexOf(ROTULO) !== -1;

conferir('antes da correcção o relatório não imprime a marca (só o nome dela num aviso)',
  !temAMarca(antesRel), { secao: antesRel.indexOf('### Musicalidade'), rotulo: antesRel.indexOf(ROTULO) });
conferir('depois da correcção o relatório imprime a secção, o rótulo e o valor',
  temAMarca(depoisRel) && depoisRel.indexOf('Precisa melhorar') !== -1);
conferir('…e a palavra «musical» também já aparecia antes (é por isso que não se conta a palavra)',
  conta(antesRel, 'musical') > 0, conta(antesRel, 'musical'));

['relatorio', 'acompanhamento', 'caderno'].forEach((vista) => {
  const de = { relatorio, acompanhamento, caderno }[vista];
  const antes = de('01', CAPTURA('01'), DADOS_SEM);
  const depois = de('01', CAPTURA('01'));
  conferir(`«${vista}»: sem a marca antes, com a marca depois`,
    !temAMarca(antes) && temAMarca(depois)
    && depois.indexOf('Precisa melhorar') !== -1,
    { antes: temAMarca(antes), depois: temAMarca(depois) });
});

/* ═══ B. O BLOCO COMPOSTO É DECLARADO ══════════════════════════════════════════════════════════ */

console.log('\nB. O bloco que não vem da captura diz que não vem');

const DECLARACAO = 'não declara um bloco de musicalidade na captura';
const SECAO = (() => {
  const i = depoisRel.indexOf('### Musicalidade');
  const j = depoisRel.indexOf('\n### ', i + 4);
  return depoisRel.slice(i, j === -1 ? undefined : j);
})();
conferir('a declaração está na secção',
  SECAO.indexOf(DECLARACAO) !== -1);
conferir('a declaração vem depois do título e antes da tabela',
  SECAO.indexOf(DECLARACAO) > 0
  && SECAO.indexOf(DECLARACAO) < SECAO.indexOf('| Aluna(o) |'));
conferir('a declaração diz de onde as colunas vêm',
  /as colunas abaixo são as marcas que a aula registou/.test(SECAO));

/* ═══ C. A DECLARAÇÃO DO CICLO MANDA ═══════════════════════════════════════════════════════════ */

console.log('\nC. Onde a captura declara o bloco, nada é composto');

const CAPTURA_05 = CAPTURA('05');
const depois05 = relatorio('05', CAPTURA_05);
conferir('a captura da aula 05 declara o bloco (senão este grupo não mede nada)',
  (CAPTURA_05.blocos || []).some((b) => b.chave === 'musicalidade'));
conferir('a aula 05 imprime a musicalidade', depois05.indexOf('### Musicalidade') !== -1);
conferir('a aula 05 NÃO leva a declaração de bloco composto',
  depois05.indexOf(DECLARACAO) === -1);
conferir('a aula 05 imprime as colunas do ciclo, e não as chaves do dado',
  depois05.indexOf('Battement jeté') !== -1 && depois05.indexOf('sustentar a transferencia') === -1);

const blocos05 = Vistas.helpers.blocosDaCaptura(CAPTURA_05, DADOS.aulas['05']);
conferir('um bloco de musicalidade só, e sem a marca de composto',
  blocos05.filter((b) => b.chave === 'musicalidade').length === 1
  && blocos05.filter((b) => b.compostoDoDado).length === 0,
  blocos05.filter((b) => b.chave === 'musicalidade').map((b) => !!b.compostoDoDado));

/* ═══ D. NÃO SE INVENTA BLOCO ══════════════════════════════════════════════════════════════════ */

console.log('\nD. Sem marcas não nasce bloco');

const aulaSem = (musicalidade) => Object.assign({}, AULA_01, { musicalidade });
[
  ['sem o campo', aulaSem(null)],
  ['com um objecto vazio', aulaSem({})],
  ['com a pessoa sem marcas', aulaSem({ vava: {} })],
  ['com a marca nula', aulaSem({ vava: { [CRITERIO]: null } })],
  ['com um valor que não é objecto', aulaSem({ vava: 'Bom' })],
  ['com musicalidade em lista', aulaSem([{ vava: 'Bom' }])],
].forEach(([nome, aula]) => {
  conferir(`não compõe bloco — ${nome}`,
    Vistas.helpers.blocoDaMusicalidadeDoDado(aula) === null);
  conferir(`e o relatório não ganha «### Musicalidade» — ${nome}`,
    Vistas.helpers.blocosDaCaptura(CAPTURA('01'), aula).every((b) => b.chave !== 'musicalidade'
      || !b.compostoDoDado));
});

/* ═══ E. OS CHAMADORES ANTIGOS NÃO MUDAM ═══════════════════════════════════════════════════════ */

console.log('\nE. Sem `aula`, o que sai é a declaração do ciclo — como antes');

conferir('sem `aula` a captura da aula 01 não ganha bloco nenhum',
  Vistas.helpers.blocosDaCaptura(CAPTURA('01')).every((b) => b.chave !== 'musicalidade'));
conferir('sem `aula` a captura da aula 05 devolve o que declara',
  Vistas.helpers.blocosDaCaptura(CAPTURA_05).some((b) => b.chave === 'musicalidade'));
conferir('sem `aula` a lista é a mesma do que a captura declara',
  Vistas.helpers.blocosDaCaptura(CAPTURA_05).length
  === (CAPTURA_05.blocos || []).filter((b) => b && b.tipo === 'tabela' && b.chave).length);

/* ═══ F. A MARCA QUE PASSOU A TER CASA NÃO É MAIS DADA POR FORA ═══════════════════════════════ */

console.log('\nF. O aviso das marcas sem coluna deixa de mentir sobre esta');

{
  const avisos = depoisRel.split('\n').filter((l) => /não casam? com nenhuma coluna do ciclo/.test(l));
  conferir('o relatório traz avisos de marcas sem coluna (senão esta secção não mede nada)',
    avisos.length > 0, avisos.length);
  conferir('nenhum aviso diz que o critério da musicalidade não se imprime — agora imprime-se',
    avisos.every((x) => x.indexOf('sustentar_a_transferencia') === -1), avisos);
  conferir('…e o aviso que é verdade continua: `reconhecer_o_apoio…` não é coluna de nada',
    avisos.some((x) => x.indexOf('reconhecer_o_apoio_e_alinhar_o_eixo_vertical') !== -1), avisos);

  const blocoSolo = CAPTURA('01').blocos.find((b) => b.chave === 'solo');
  const todos = Vistas.helpers.blocosDaCaptura(CAPTURA('01'), AULA_01);
  const semCiclo = Vistas.helpers.chavesSemColuna(AULA_01, blocoSolo);
  const comCiclo = Vistas.helpers.chavesSemColuna(AULA_01, blocoSolo, todos);
  conferir('a chamada sem os blocos do ciclo conta 2 — o comportamento de antes, preservado',
    semCiclo.length === 2, semCiclo);
  conferir('com os blocos do ciclo conta 1 — a que tem casa na musicalidade sai da conta',
    comCiclo.length === 1 && comCiclo[0].chave === 'reconhecer_o_apoio_e_alinhar_o_eixo_vertical',
    comCiclo);
  conferir('a conta não é zero: a chave sem casa nenhuma não foi silenciada',
    comCiclo.length > 0);
}

console.log('');
if (falhas) {
  console.log(`FALHOU — ${falhas} de ${n} asserções.`);
  process.exit(1);
}
console.log(`OK — ${n} asserções.`);

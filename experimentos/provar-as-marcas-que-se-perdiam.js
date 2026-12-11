#!/usr/bin/env node
'use strict';

/*
 * provar-as-marcas-que-se-perdiam.js — o relatório deixa de imprimir «—» onde há marca (11/12/2026).
 *
 * O DEFEITO, e é o §2.1 do `PLANO-DOS-RELATORIOS.md`, o mais grave dos cinco que a medição
 * encontrou a 09/12:
 *
 *   «O bloco `Solo` da aula 01 tem, no dado, 6 marcas reais (`battement_jete: Bom`, `plie: Bom`, …).
 *   O relatório gerado imprime `—` em todas as células. […] Isto não é cosmético — é perda de
 *   evidência no documento que se entrega. O professor lançou; o relatório diz que não há nada.»
 *
 * A CAUSA, lida nos ficheiros reais e não suposta: o dado desta aula guarda a marca pelo NOME DO
 * EXERCÍCIO (`battement_jete`); a captura que o relatório percorre declara as colunas por
 * EXERCÍCIO + NOTAÇÃO (`battement_jete_perna_5_5`). E o mesmo ciclo tem as duas convenções: a
 * aula 01 no `solo` usa a antiga; a 05 no `centro` usa a nova.
 *
 * O QUE ESTA PROVA MEDE, e as duas últimas partes são as que impedem a correcção de virar mentira:
 *
 *   A. O CASO REAL — com os ficheiros do ciclo (a captura e os dados desta escola, lidos do disco),
 *      nenhuma célula da aula 01 fica em «—» onde há marca.
 *   B. O SINAL — a marca herdada vai com `†` e a tabela diz porquê e quantas são. Sem isto, o
 *      documento passaria a afirmar que se marcaram duas notações quando o registo diz «o
 *      exercício»: uma mentira trocada por outra.
 *   C. A REGRA — a chave exata vence a herança, a herança mais específica vence a mais curta, e não
 *      se herda por acidente de prefixo (o `battement_tendu` não alimenta as colunas do jeté).
 *   D. O QUE NÃO CASOU É CONTADO — as duas marcas de critério que não são de coluna nenhuma
 *      aparecem ditas, em vez de desaparecerem em silêncio.
 *   E. A CONVENÇÃO NOVA NÃO FOI TOCADA — a aula 05 continua exata, e sem um `†` sequer.
 *
 *   node experimentos/provar-as-marcas-que-se-perdiam.js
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

const relatorio = (aula, captura) => Vistas.relatorio({
  meta: META, dados: DADOS, aulas: [aula], captura,
});
/** A secção de um bloco — do cabeçalho até ao próximo `### `. */
const secao = (md, titulo) => {
  const i = md.indexOf('### ' + titulo);
  if (i === -1) return '';
  const j = md.indexOf('\n### ', i + 4);
  return md.slice(i, j === -1 ? undefined : j);
};
/** A secção «2. Condições de contorno» — do título até ao `## 3.`. */
const secaoDois = (md) => {
  const i = md.indexOf('## 2. Condições');
  if (i === -1) return '';
  const j = md.indexOf('## 3.', i);
  return md.slice(i, j === -1 ? undefined : j);
};
/** As células de dado de uma tabela markdown (sem o cabeçalho nem a linha de alinhamento). */
const celulas = (trecho) => trecho.split('\n')
  .filter((l) => l.startsWith('|') && !/^\|\s*:?-/.test(l))
  .slice(1)                                   // a primeira é o cabeçalho
  .flatMap((l) => l.replace(/^\||\|$/g, '').split('|').slice(1).map((c) => c.trim()));

console.log('\nA. O caso real: a aula 01 tem marcas, e o relatório passa a imprimi-las');
{
  const md = relatorio('01', CAPTURA('01'));
  const solo = secao(md, 'Solo');
  const dados = DADOS.aulas['01'].solo.vava;
  const exercicios = ['battement_jete', 'battement_tendu', 'plie', 'releve'];
  conferir('o dado desta aula tem as quatro marcas de exercício (a premissa da prova)',
    exercicios.every((k) => dados[k] === 'Bom'), exercicios.map((k) => [k, dados[k]]));

  const c = celulas(solo);
  conferir('a secção «Solo» da aula 01 tem uma linha de sete células',
    c.length === 7, c.length);
  conferir('…e NENHUMA célula fica em «—»: era o defeito, e é o que ela viu',
    c.length > 0 && c.every((x) => x !== '—'), c);
  conferir('…e todas dizem o que o professor lançou, palavra por palavra',
    c.length > 0 && c.every((x) => /^Bom/.test(x)), c);
  /* O CONTROLE NEGATIVO — o leitor de ontem, reproduzido: só a chave exata. Se este número não
   * fosse 7, a asserção acima estaria a passar por outra razão. */
  const colunas = (CAPTURA('01').blocos.find((b) => b.chave === 'solo') || {}).colunas || [];
  const exatas = colunas.filter((col) => Object.prototype.hasOwnProperty.call(dados, col.chave));
  conferir('CONTROLO NEGATIVO: pela chave exata, nenhuma das sete colunas casava',
    exatas.length === 0, exatas.map((x) => x.chave));
}

console.log('\nB. O sinal: a herança diz-se, e diz-se quantas são');
{
  const md = relatorio('01', CAPTURA('01'));
  const solo = secao(md, 'Solo');
  const c = celulas(solo);
  conferir('cada marca herdada leva o sinal `†`',
    c.length > 0 && c.every((x) => /†/.test(x)), c);
  conferir('…e a nota diz que a marca é do EXERCÍCIO, e não da notação',
    /marcas vêm do \*\*exercício\*\*, e não da notação/.test(solo), null);
  conferir('…e diz quantas — o número, e não «algumas»',
    /† 7 marcas vêm/.test(solo), (/†[^\n]{0,40}/.exec(solo) || [])[0]);
  conferir('…e explica o que a coluna acrescenta, para não se ler como notação medida',
    /o que a coluna acrescenta é a notação/.test(solo), null);
}

console.log('\nC. A regra: exata vence, específica vence, e não se herda por acidente');
{
  const marca = Vistas.helpers.marcaDaColuna;
  conferir('a chave exata ganha à herança',
    marca({ a_b_c: 'exata', a: 'herdada' }, { chave: 'a_b_c' }).origem === 'exata', null);
  conferir('…e o valor é o da chave exata, não o do prefixo',
    marca({ a_b_c: 'exata', a: 'herdada' }, { chave: 'a_b_c' }).valor === 'exata', null);
  conferir('entre dois prefixos, ganha o MAIS ESPECÍFICO',
    marca({ a: 'curto', a_b: 'longo' }, { chave: 'a_b_c' }).valor === 'longo',
    marca({ a: 'curto', a_b: 'longo' }, { chave: 'a_b_c' }));
  conferir('…e a origem diz de que chave veio',
    marca({ a: 'curto', a_b: 'longo' }, { chave: 'a_b_c' }).de === 'a_b', null);
  /* O ACIDENTE DE PREFIXO, que é o que separa «herdar» de «adivinhar»: `battement_tendu` NÃO é
   * prefixo de `battement_jete_perna_5_5`, e a herança não pode atravessar exercícios. */
  const jeté = { chave: 'battement_jete_perna_5_5' };
  conferir('o `battement_tendu` não alimenta uma coluna do jeté',
    marca({ battement_tendu: 'Bom' }, jeté).origem === 'ausente',
    marca({ battement_tendu: 'Bom' }, jeté));
  /* E O PREFIXO TEM DE ACABAR NO SEPARADOR: `plie` casa com `plie_quadril_…`, mas `pli` não — um
   * prefixo que termina a meio de uma palavra é uma palavra diferente. */
  conferir('o prefixo tem de terminar no separador (`plie` casa, `pli` não)',
    marca({ plie: 'Bom' }, { chave: 'plie_quadril_ed_1_ed' }).origem === 'herdada'
      && marca({ pli: 'Bom' }, { chave: 'plie_quadril_ed_1_ed' }).origem === 'ausente',
    [marca({ plie: 'Bom' }, { chave: 'plie_quadril_ed_1_ed' }).origem,
      marca({ pli: 'Bom' }, { chave: 'plie_quadril_ed_1_ed' }).origem]);
  /* UMA MARCA VAZIA NÃO SE HERDA: um campo em branco não é uma marca — é um campo em branco. */
  conferir('uma marca vazia não serve de herança para coluna nenhuma',
    marca({ plie: '' }, { chave: 'plie_quadril_ed_1_ed' }).origem === 'ausente', null);
}

console.log('\nD. O que não casou é contado, e não desaparece');
{
  const md = relatorio('01', CAPTURA('01'));
  const solo = secao(md, 'Solo');
  const bloco = CAPTURA('01').blocos.find((b) => b.chave === 'solo');
  /* 11/12/2026 — A CONTA BAIXOU DE 2 PARA 1, e não é uma regressão: é o §2.2 a fechar. O critério
   * `sustentar_a_transferencia_com_musicalidade…` está guardado DUAS vezes no dado desta aula — no
   * `solo`, ao lado dos exercícios, e em `musicalidade`. Enquanto a musicalidade não se imprimia, o
   * aviso «não casam com nenhuma coluna do ciclo, e por isso não se imprime aqui» era verdade por
   * acidente para as duas. Agora a segunda imprime-se numa secção própria, e continuar a chamar-lhe
   * «não se imprime aqui» seria o mesmo documento a contradizer-se. A chave que tem casa noutro
   * bloco sai da conta (`chavesSemColuna(aula, bloco, blocosDoCiclo)`); a que não tem continua
   * contada, e nomeada. */
  const todos = Vistas.helpers.blocosDaCaptura(CAPTURA('01'), DADOS.aulas['01']);
  const fora = Vistas.helpers.chavesSemColuna(DADOS.aulas['01'], bloco, todos);
  conferir('a marca de critério que não é de coluna nenhuma continua contada',
    fora.length === 1 && fora[0].chave === 'reconhecer_o_apoio_e_alinhar_o_eixo_vertical', fora);
  conferir('…e o relatório di-lo, com o nome dela',
    /1 marca desta aula não casa com nenhuma coluna do ciclo/.test(solo)
      && solo.indexOf('reconhecer_o_apoio_e_alinhar_o_eixo_vertical') !== -1, null);
  conferir('…e a que passou a ter casa na musicalidade NÃO é dada por fora',
    fora.every((x) => x.chave.indexOf('transferencia_com_musicalidade') === -1), fora);
  /* E O QUE É COLUNA NÃO É CONTADO COMO FORA — senão o aviso aparecia sempre, e um aviso que
   * aparece sempre deixa de se ler. */
  conferir('…e nenhuma chave que é coluna entra na contagem',
    fora.every((x) => !bloco.colunas.some((c) => c.chave === x.chave)), fora);
}

console.log('\nE. A convenção nova não foi tocada: a aula 05 continua exata, e sem sinal');
{
  const md = relatorio('05', CAPTURA('05'));
  const centro = secao(md, 'Centro');
  const c = celulas(centro);
  const dados = DADOS.aulas['05'].centro;
  const colunas = (CAPTURA('05').blocos.find((b) => b.chave === 'centro') || {}).colunas || [];
  conferir('a aula 05 declara a notação em cada coluna (a premissa da secção)',
    colunas.length > 0 && colunas.every((col) => Object.prototype.hasOwnProperty.call(
      dados.mari, col.chave)), colunas.map((x) => x.chave));
  conferir('…e o relatório imprime as sete, exactas',
    c.length === 14 && c.every((x) => /^Bom$/.test(x)), c);
  conferir('…e NENHUMA leva o sinal `†`: a marca é da notação, e não do exercício',
    c.every((x) => x.indexOf('†') === -1), c.filter((x) => /†/.test(x)));
  conferir('…e a nota da herança não aparece nesta secção',
    !/marcas vêm do \*\*exercício\*\*/.test(centro), null);
}

console.log('\nF. As condições de contorno: de cada aluna, e não da turma (11/12/2026)');
{
  /* O QUE FALTAVA, e é o resto do §2.1: o ânimo, o interesse e a harmonia passaram a ser POR ALUNA
   * a 03/12/2026, o formulário já os grava em `por_aluna`, e o relatório continuava a lê-los de
   * `condicoes_contorno` — onde a aula 05 tem `null`. O documento imprimia `—` numa aula em que as
   * duas alunas responderam 5 às três. */
  const md05 = relatorio('05', CAPTURA('05'));
  const sec05 = secaoDois(md05);
  const dados05 = DADOS.aulas['05'];
  conferir('a aula 05 tem as respostas por aluna no dado (a premissa da secção)',
    dados05.por_aluna && dados05.por_aluna.mari && dados05.por_aluna.mari.animo === 5
      && dados05.condicoes_contorno && dados05.condicoes_contorno.animo === null, {
      porAluna: dados05.por_aluna && Object.keys(dados05.por_aluna),
      daTurma: dados05.condicoes_contorno && dados05.condicoes_contorno.animo,
    });
  conferir('…e o relatório imprime uma linha por aluna, com o valor de cada uma',
    /\| Mari \| 5\/5 \| 5\/5 \| 5\/5 \|/.test(sec05)
      && /\| Vavá \| 5\/5 \| 5\/5 \| 5\/5 \|/.test(sec05),
    sec05.replace(/\s+/g, ' ').slice(0, 260));
  conferir('…e NENHUMA célula em «—» nesta secção',
    !/\| — \|/.test(sec05) && !/\| $/.test(sec05), sec05.match(/\| — \|/g));
  conferir('…e diz que as respostas são de cada aluna — a forma do dado de hoje',
    /são \*\*de cada aluna\*\*/.test(sec05), null);
  /* O QUE DEPENDE DA TURMA CONTINUA A SER DA TURMA: o que mudou em relação ao plano não é de
   * ninguém em particular, e passá-lo para dentro da tabela por aluna seria inventar. */
  conferir('…e o «o que mudou em relação ao plano» continua a ser UMA linha, e não uma por aluna',
    (sec05.match(/o que mudou em relação ao plano/gi) || []).length === 1,
    (sec05.match(/o que mudou em relação ao plano/gi) || []).length);

  /* A AULA 04 É DO FORMATO ANTIGO — e aí a tabela é a de turma, como sempre foi. O documento
   * antigo continua a ler-se: é a regra das duas formas, e não uma migração. */
  const sec04 = secaoDois(relatorio('04', CAPTURA('04')));
  conferir('um ciclo anterior a 03/12 continua a ler-se pela tabela de turma',
    /\| Ânimo \| 5 \|/.test(sec04) && /\| Interesse \| 5 \|/.test(sec04), sec04.replace(/\s+/g, ' '));
  conferir('…e NÃO ganha a frase de «cada aluna»: o dado não era de ninguém em particular',
    !/de cada aluna/.test(sec04), null);

  /* QUEM ESTEVE E NÃO RESPONDEU É NOMEADO. «Não respondeu» e «não esteve» são coisas diferentes, e
   * a diferença é do professor — por isso uma não pode virar a outra em silêncio. */
  const aulaSemUma = JSON.parse(JSON.stringify(dados05));
  delete aulaSemUma.por_aluna.vava;
  const mdFalta = Vistas.relatorio({ meta: META, dados: Object.assign({}, DADOS, {
    aulas: Object.assign({}, DADOS.aulas, { '05': aulaSemUma }) }), aulas: ['05'], captura: CAPTURA('05') });
  const secFalta = secaoDois(mdFalta);
  conferir('a aluna que esteve e não respondeu é NOMEADA, e não desaparece da tabela',
    /Est[eê]ve e não respondeu: Vavá/.test(secFalta), secFalta.replace(/\s+/g, ' ').slice(0, 300));
  conferir('…e a que respondeu continua lá',
    /\| Mari \| 5\/5/.test(secFalta), null);

  /* O CONTROLE NEGATIVO — o leitor de ontem, reproduzido: com o dado de hoje, ler
   * `condicoes_contorno` imprime «—». É a diferença que a correcção faz, e ela tem de ser visível. */
  const soDaTurma = Vistas.relatorio({ meta: META, dados: Object.assign({}, DADOS, {
    aulas: Object.assign({}, DADOS.aulas, { '05': Object.assign({}, dados05, { por_aluna: {} }) }) }),
  aulas: ['05'], captura: CAPTURA('05') });
  conferir('CONTROLE NEGATIVO: sem as respostas por aluna, e com a turma a `null`, sai «—»',
    /\| Ânimo \| — \|/.test(secaoDois(soDaTurma)), secaoDois(soDaTurma).replace(/\s+/g, ' '));
}

console.log('');
if (falhas === 0) {
  console.log('TUDO CERTO — ' + n + ' asserções, 0 falha(s).');
} else {
  console.log('FALHOU — ' + falhas + ' de ' + n + ' asserção(ões).');
  process.exitCode = 1;
}

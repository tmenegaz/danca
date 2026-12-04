'use strict';

/**
 * provar-a-poiese-no-formulario.js — a poiese passa a ter onde se marcar (03/12/2026).
 *
 * O QUE ELA MEDIU, com as palavras dela: «Nada foi medido na aula 2, assim como também nada foi
 * medido na aula 3, porque esses campos aqui não estão lá no formulário que eu tenho que lançar os
 * dados da aula dada. Então, a poiese está faltando.»
 *
 * O QUE ESTAVA ACONTECER. O documento imprimia a tabela da poiese em todas as aulas (sete aspectos
 * medidos na anamnese), e o formulário nunca teve onde os marcar — as colunas da folha vinham da
 * sequência da aula, e nenhuma sequência marca Musicalidade. Uma tabela sem formulário.
 *
 * A REGRA QUE ELA DECIDIU: «A poiese está relacionada à musicalidade e à expressão. Quando o
 * professor habilita isso, tem poiese.» Habilita-se no plano de ensino, nos BLOCOS DE CADA
 * OBJETIVO (`estrutura-de-cada-aula`) — e não na sequência, que é onde se decidem os exercícios.
 * Por isso a aula 3 (objetivo 3, marcado em Solo · Centro · Musicalidade) tem poiese, e as aulas 1
 * e 2 não.
 *
 * AS CAMADAS: a regra (quais aulas), as colunas (os aspectos da anamnese que SÃO poiese, a MESMA
 * fonte que o documento já imprime), a folha, a declaração do schema, o documento e a página.
 *
 * E NEM TODO ASPECTO DA ANAMNESE É POIESE (03/12/2026). A primeira versão desta prova exigia os
 * SETE aspectos de dimensão `musicalidade`, e ela corrigiu: «Coordenação motora e dissociação não
 * são poiese. Memória e retenção de sequência não são poiese. Discriminação de lateralidade e
 * orientação espacial básica não são poiese. Espiral e rotação de tronco também não são poiese.»
 * São dois: a musicalidade e a musicalidade e pulsação rítmica — e é `eixos.CAMPOS_DA_POIESE` que
 * o declara, uma vez. As asserções abaixo medem os dois, e uma delas mede o negativo: um aspecto
 * que ficou de fora não pode voltar a entrar por descuido.
 */

const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const ciclo = require(path.join(RAIZ, 'motor/nucleo/derivar-ciclo.js'));
const linhaDeBaseMod = require(path.join(RAIZ, 'motor/nucleo/linha-de-base.js'));
const eixos = require(path.join(RAIZ, 'motor/nucleo/eixos.js'));

let ok = 0; let falhas = 0;
const conferir = (rotulo, condicao, detalhe) => {
  if (condicao) { ok += 1; console.log('  ok    ' + rotulo); return; }
  falhas += 1;
  console.log('  FALHA ' + rotulo + (detalhe ? '  → ' + detalhe : ''));
};
const ler = (rel) => JSON.parse(fs.readFileSync(path.join(RAIZ, rel), 'utf8'));
/* A leitura nunca derruba a prova: se a função desaparecer, a asserção diz «falhou» em vez de
 * rebentar — um controle negativo que só produz stack trace não mede nada. */
const poieseDe = (p, n) => (ciclo.blocosDePoieseDaAula(p, n) || []);
const existe = (rel) => fs.existsSync(path.join(RAIZ, rel));

const po = ler('escola/breu/envelopes/po-20261203-0944.json');
const plano = ler('escola/breu/envelopes/plano-20261203-0944.json');
const pasta = path.join(RAIZ, 'escola/breu/linhas-de-base');
const linhas = fs.readdirSync(pasta).filter((n) => n.endsWith('.json'))
  .map((n) => JSON.parse(fs.readFileSync(path.join(pasta, n), 'utf8')));
const forma = linhaDeBaseMod.linhaDeBaseDoElenco(linhas, 'tami');
const contexto = { ciclo: '01', escola: 'Breu', escolaNome: 'Breu' };

console.log('A. A regra: só as aulas cujo objetivo habilita musicalidade/expressão');
{
  conferir('a linha de base da turma é encontrada', !!forma);
  conferir('a aula 3 trabalha Musicalidade',
    poieseDe(plano, '03').join(' · ') === 'Musicalidade',
    poieseDe(plano, '03').join(' · '));
  conferir('a aula 1 não trabalha poiese (objetivo 1 → Solo · Barra)',
    poieseDe(plano, '01').length === 0);
  conferir('a aula 2 também não (objetivo 2 → Barra · Centro)',
    poieseDe(plano, '02').length === 0);
  /* A ORDEM É A CANÓNICA: «Musicalidade» antes de «Expressão», para o número do bloco não mudar
   * de aula para aula. Um plano que marque as duas declara as duas nesta ordem. */
  const comExpressao = {
    respostas: {
      'marcos-por-aula': { valor: ['objetivo de teste'] },
      'estrutura-de-cada-aula': { valor: [{ marco: 1, marcados: ['Expressão', 'Musicalidade'] }] },
    },
  };
  conferir('…e as duas saem na ordem canónica (Musicalidade, Expressão)',
    poieseDe(comExpressao, '01').join(' · ') === 'Musicalidade · Expressão',
    poieseDe(comExpressao, '01').join(' · '));
  conferir('um plano sem estrutura não inventa poiese', poieseDe({}, '01').length === 0);
}

console.log('B. As colunas: os sete aspectos que a anamnese mediu');
{
  const sete = ciclo.dimensoesEItens(po, plano, '03', forma).filter((d) => d.dimensao === 'Musicalidade');
  const b = sete[0] || { itens: [], objetivo: '', ordem: null, dimensao: '' };
  conferir('a aula 3 tem UM bloco de poiese', sete.length === 1, String(sete.length));
  /* A COLUNA É O EXERCÍCIO, E NÃO O ASPECTO DA ANAMNESE (03/12/2026) — a mesma correcção que o
   * documento já tinha levado: «expressão e musicalidade são elementos que a gente vai ter atenção
   * dentro do exercício». O aspecto da anamnese mede-se UMA vez, no passo 3/4, e não se remarca em
   * cada aula; o que a aula pede é o nível do exercício que se deu. */
  conferir('…com o exercício que a aula trabalha', b.itens.length === 1 && b.itens[0] === 'Plié', b.itens.join(' · '));
  conferir('…e o aspecto da anamnese não volta a ser coluna',
    b.itens.every((i) => !/a musicalidade|pulsação rítmica/i.test(i)), b.itens.join(' · '));
  /* O NEGATIVO, medido: os cinco aspectos que ela tirou da poiese não podem voltar a entrar. */
  conferir('…e os cinco que ela tirou da poiese não estão',
    b.itens.every((i) => !/mem[oó]ria e reten|coordena[cç][aã]o motora|discrimina[cç][aã]o de lateralidade|orienta[cç][aã]o espacial|espiral/i.test(i)),
    b.itens.join(' · '));
  conferir('a declaração de que aspecto é poiese é uma só (`CAMPOS_DA_POIESE`)',
    JSON.stringify(eixos.CAMPOS_DA_POIESE) === JSON.stringify(['musicalidade', 'musicalidade-e-pulsacao-ritmica']),
    JSON.stringify(eixos.CAMPOS_DA_POIESE));
  conferir('…e o objetivo da aula vai junto (a lente, dita uma vez)',
    String(b.objetivo).indexOf('sustentar a transferência') !== -1, b.objetivo);
  conferir('o número do bloco é o do espaço no ciclo (Musicalidade = 4)', b.ordem === 4, String(b.ordem));
  conferir('…e o bloco cai no eixo poiesis (a página agrupa por esta regra)',
    eixos.eixoDoBloco(b.dimensao) === 'poiesis');

  /* A MESMA FONTE DO DOCUMENTO — e é isto que faz o «Resultado na Aula anterior» começar a
   * preencher. A tabela do bloco é a dos EXERCÍCIOS; os aspectos da anamnese vivem na sub-tabela
   * «Linha de base», que é leitura e não marca (ver `provar-o-que-cada-bloco-observa`). */
  const derivada = ciclo.derivarAula({ nn: '03', plano, po, contexto, linhaDeBase: forma,
    calibracao: null, anamneses: {}, aulas: {}, calendario: null, lancamentos: null, professorNome: null });
  const doBloco = ((derivada.split('### Poiesis')[1] || '').split('#### Linha de base')[0] || '');
  const linhasDoBloco = (doBloco.match(/^\| Musicalidade \| (.+?) \|$/gm) || [])
    .map((l) => l.replace(/^\| Musicalidade \| /, '').replace(/ \|$/, ''));
  conferir('as colunas são exactamente as linhas da tabela do bloco',
    JSON.stringify(linhasDoBloco) === JSON.stringify(b.itens), linhasDoBloco.join(' · '));
  conferir('…e os aspectos da anamnese estão na sub-tabela da linha de base',
    /^#### Linha de base$/m.test(derivada) && /^\| a musicalidade \|/m.test(derivada));

  /* SEM LINHA DE BASE NÃO SE INVENTA CRITÉRIO — a mesma cautela do resto do ficheiro. */
  conferir('sem linha de base, a aula 3 não ganha um bloco vazio',
    ciclo.dimensoesEItens(po, plano, '03').every((d) => d.dimensao !== 'Musicalidade'));
  conferir('…e as aulas 1 e 2 não ganham bloco nenhum, com ou sem ela',
    ciclo.dimensoesEItens(po, plano, '01', forma).every((d) => d.dimensao !== 'Musicalidade')
    && ciclo.dimensoesEItens(po, plano, '02', forma).every((d) => d.dimensao !== 'Musicalidade'));
}

console.log('C. A folha e a declaração do schema');
{
  const md = ciclo.derivarCaptura({ nn: '03', po, plano, contexto, linhaDeBase: forma, anamneses: {} });
  conferir('a folha da aula 3 imprime «Bloco 4 — Musicalidade»', /^## Bloco 4 — Musicalidade$/m.test(md));
  conferir('…com o exercício como linha', (md.match(/^\| Plié \|/gm) || []).length === 1);
  const md2 = ciclo.derivarCaptura({ nn: '02', po, plano, contexto, linhaDeBase: forma, anamneses: {} });
  conferir('a folha da aula 2 NÃO imprime bloco de poiese', !/— Musicalidade$/m.test(md2));

  const decl = ciclo.declaracaoDeCaptura({ po, plano, escola: 'Breu', linhaDeBase: forma });
  const musical = decl.blocos['Bloco 4 — Musicalidade'] || { chave: null, colunas: {} };
  conferir('a declaração declara o bloco da Musicalidade', !!decl.blocos['Bloco 4 — Musicalidade']);
  conferir('…com a chave do espaço, e não uma chave nova', musical.chave === 'musicalidade', musical.chave);
  /* A CHAVE É O SLUG DO RÓTULO, e a do exercício é `plie` — a mesma que o formulário grava. */
  conferir('…e com o exercício declarado, na chave que o formulário grava',
    !!musical.colunas['Plié'] && musical.colunas['Plié'].chave === 'plie',
    JSON.stringify(Object.keys(musical.colunas)));
  /* O CONTROLO: sem a linha de base a declaração fica sem estas colunas — e é por isso que a
   * folha e a declaração têm de receber a MESMA. */
  const semBase = ciclo.declaracaoDeCaptura({ po, plano, escola: 'Breu' });
  conferir('CONTROLO: sem a linha de base, a coluna não é declarada',
    !(semBase.blocos['Bloco 4 — Musicalidade'] || { colunas: {} }).colunas['Plié']);
}

console.log('D. O pacote publicado');
{
  const rel = 'professores/demi-plie/ciclos/ciclo-01-breu-cortina-branca-bale-classico/captura-aula-';
  const tres = ler(rel + '03.json');
  const dois = ler(rel + '02.json');
  const bloco = (c) => (c.blocos || []).find((b) => b.chave === 'musicalidade');
  conferir('o config da aula 3 traz o bloco da poiese', !!bloco(tres));
  /* A COLUNA É O EXERCÍCIO DA AULA (03/12/2026) — «Plié» na aula 3, e não os dois aspectos da
   * anamnese, que são leitura e não marca. */
  conferir('…com o exercício da aula como coluna',
    bloco(tres) && (bloco(tres).colunas || []).length === 1
    && bloco(tres).colunas[0].rotulo === 'Plié' && bloco(tres).colunas[0].chave === 'plie',
    bloco(tres) && bloco(tres).colunas);
  conferir('o config da aula 2 não o traz', !bloco(dois));
  /* O TIPO DAS COLUNAS: os aspectos medem-se pela RÉGUA DA TURMA, como todo o critério. */
  conferir('…e cada coluna é do tipo `rubrica` (a régua da turma)',
    bloco(tres) && bloco(tres).colunas.every((c) => c.tipo === 'rubrica'));
}

console.log('E. O documento: a poiese só na aula que a trabalha');
{
  const md = ciclo.derivarAula({ nn: '03', plano, po, contexto, linhaDeBase: forma,
    calibracao: null, anamneses: {}, aulas: {}, calendario: null, lancamentos: null, professorNome: null });
  conferir('a aula 3 imprime o eixo Poiesis', /^### Poiesis$/m.test(md));
  conferir('…com a linha do exercício', (md.match(/^\| Musicalidade \| Plié \|/gm) || []).length === 1);
  const md2 = ciclo.derivarAula({ nn: '02', plano, po, contexto, linhaDeBase: forma,
    calibracao: null, anamneses: {}, aulas: {}, calendario: null, lancamentos: null, professorNome: null });
  conferir('a aula 2 NÃO imprime o eixo Poiesis (não há formulário que o preencha)',
    !/^### Poiesis$/m.test(md2));

  /* O «RESULTADO NA AULA ANTERIOR» DA POIESE LÊ O BLOCO DA POIESE — e é a chave que o formulário
   * grava. Antes lia `linha_de_base`, onde as marcas da poiese nunca estiveram.
   *
   * A CHAVE É O SLUG DO RÓTULO (03/12/2026). A tabela procurava «Musicalidade e pulsação rítmica»
   * — o rótulo —, e o formulário grava `musicalidade_e_pulsacao_ritmica`. Medido no documento da
   * aula 3 do `breu`: sete linhas, sete «não marcado na Aula 02». As duas asserções abaixo são um
   * par: a primeira mede a marca a chegar, a segunda é o CONTROLO — sem a marca, a coluna diz que
   * não houve. Sem o controlo, uma coluna que escrevesse sempre a mesma coisa passaria.
   *
   * O `lancamentos` vai DENTRO do `contexto` (é de lá que `derivarAula` o lê), e a aula anterior
   * tem de existir como lançamento para a coluna sequer aparecer. */
  const comMarca = (val) => ({
    ciclo: '01', escola: 'Breu', escolaNome: 'Breu',
    lancamentos: {
      aulas: {
        '02': { presentes: ['vava'], ausentes: [], data: '2026-12-02', duracao_min: 60,
          condicoes_contorno: {}, relatorio: {}, musicalidade: { vava: val } },
      },
    },
  });
  const md3 = ciclo.derivarAula({ nn: '03', plano, po,
    contexto: comMarca({ plie: 'Bom' }), linhaDeBase: forma,
    calibracao: null, anamneses: {}, aulas: {}, calendario: null, professorNome: null });
  conferir('a marca do bloco `musicalidade` preenche o «Resultado na Aula 02»',
    /^\| Musicalidade \| Plié \| 1 de 1 em «Bom» \|$/m.test(md3),
    (md3.match(/^\| Musicalidade \| Plié.*$/m) || [''])[0]);
  const semMarca = ciclo.derivarAula({ nn: '03', plano, po,
    contexto: comMarca({}), linhaDeBase: forma,
    calibracao: null, anamneses: {}, aulas: {}, calendario: null, professorNome: null });
  conferir('CONTROLO: sem a marca, a mesma linha diz «não marcado na Aula 02»',
    /^\| Musicalidade \| Plié \| não marcado na Aula 02 \|$/m.test(semMarca),
    (semMarca.match(/^\| Musicalidade e pulsação.*$/m) || [''])[0]);
}

console.log('F. A página desenha o bloco no eixo certo');
{
  /* O formulário agrupa os blocos da folha por eixo, com a regra canónica (`eixoDoBloco`). Um bloco
   * com o rótulo «Musicalidade» cai na poiese — não há nada a acrescentar na página, e é isso que
   * se prova: a peça que já existe serve o bloco novo. */
  conferir('«Musicalidade» é poiesis pela regra servida à página',
    eixos.eixoDoBloco('Musicalidade') === 'poiesis');
  const html = fs.readFileSync(path.join(RAIZ, 'tools/templates/lancamento.html'), 'utf8');
  /* O AGRUPAMENTO MUDOU DE FORMA A 03/12/2026: o formulário deixou de desenhar uma tabela por
   * ESPAÇO e passou a desenhar NICHOS por CATEGORIA (a parte que a coluna declara). A pergunta da
   * prova é a mesma — «a página agrupa os blocos pela regra canónica, e não por uma cópia?» —, e
   * as duas peças que a respondem são `parteDaColuna` (a categoria sai do rótulo da folha) e
   * `gruposDoBloco` (o agrupamento). */
  /* O AGRUPAMENTO PASSOU A SER UM SÓ, NO MÓDULO (03/12/2026): o formulário e a LEITURA chamam a
   * MESMA `gruposDoBloco`, e é por isso que ela recebe o plano da aula (é dele que saem os tempos
   * da musicalidade). A asserção deixa de exigir a chamada sem argumentos e passa a exigir as
   * duas coisas: o agrupamento pelo rótulo da folha, e a função única que os dois lados usam. */
  conferir('a página agrupa as colunas da folha pela categoria que elas declaram',
    /parteDaColuna\(c\.rotulo\)/.test(html)
    && /gruposDoBloco\(b,\s*planoDaAula\)/.test(html)
    && /function gruposDoBloco\(b, planoDaAula\)/.test(html));
  conferir('…e o bloco cai no eixo pela regra servida à página (`Eixos.eixoDoBloco`)',
    /eixoDoBloco/.test(html) || /blocoDaDimensao/.test(html));
}

console.log('G. Duas perguntas sobre o mesmo espaço, duas tabelas');
{
  /* Palavras dela: «parecer separadas e com títulos diferentes, cada uma tenha [a sua
   * especificidade]». A folha pergunta «que exercícios da aula acontecem na musicalidade»; a
   * anamnese diz «o que o corpo mostrava antes do ciclo». Eram a MESMA tabela, e a segunda
   * engolia a primeira — quem comparava as duas não sabia qual era qual. */
  const novo = JSON.parse(fs.readFileSync(path.join(RAIZ, 'escola/breu/envelopes/plano-20261203-1337.json'), 'utf8'));
  const md = ciclo.derivarAula({ nn: '05', plano: novo, po, contexto, linhaDeBase: forma,
    calibracao: null, anamneses: {}, aulas: {}, calendario: null, lancamentos: null, professorNome: null });
  const secaoPoiese = (md.split('### Poiesis')[1] || '').split(/\n## /)[0];
  conferir('a aula 05 tem DUAS sub-tabelas na poiese', (secaoPoiese.match(/^#### /gm) || []).length === 2,
    (secaoPoiese.match(/^#### .*$/gm) || []).join(' · '));
  conferir('…a primeira com o nome do BLOCO (Musicalidade)',
    /^#### Musicalidade$/m.test(secaoPoiese));
  conferir('…e a segunda é a linha de base', /^#### Linha de base$/m.test(secaoPoiese));
  /* CADA UMA RESPONDE PELA SUA PERGUNTA: os exercícios na do bloco, os aspectos na da anamnese —
   * e não trocados. */
  const daBase = secaoPoiese.split('#### Linha de base')[1] || '';
  const doBloco = (secaoPoiese.split('#### Linha de base')[0] || '');
  conferir('…a do bloco lista os exercícios', /Battement jeté/.test(doBloco) && !/a musicalidade/.test(doBloco));
  conferir('…e a da linha de base lista os aspectos da anamnese',
    /^\| a musicalidade \|/m.test(daBase) && !/Battement jeté/.test(daBase));
  /* CONTROLO: a aula 03 trabalha o Plié na musicalidade, e por isso tem as duas tabelas — o
   * exercício numa, os aspectos da anamnese na outra. O controlo mudou de aula a 03/12/2026: antes
   * a 03 só tinha os aspectos, e agora tem o exercício, que é o que a aula mede. O que continua a
   * não se inventar é a sub-tabela onde não há o que dizer — e é a aula 02 que o mede, porque não
   * tem bloco de poiese nenhum. */
  const tres = ciclo.derivarAula({ nn: '03', plano, po, contexto, linhaDeBase: forma,
    calibracao: null, anamneses: {}, aulas: {}, calendario: null, lancamentos: null, professorNome: null });
  const secaoTres = (tres.split('### Poiesis')[1] || '').split(/\n## /)[0];
  conferir('a aula 03 tem as duas: o exercício e os aspectos da anamnese',
    (secaoTres.match(/^#### /gm) || []).length === 2
    && /^\| Musicalidade \| Plié \|/m.test(secaoTres) && /^\| a musicalidade \|/m.test(secaoTres));
  const dois = ciclo.derivarAula({ nn: '02', plano, po, contexto, linhaDeBase: forma,
    calibracao: null, anamneses: {}, aulas: {}, calendario: null, lancamentos: null, professorNome: null });
  conferir('CONTROLO: a aula 02 não tem poiese nenhuma — a separação não inventa tabela',
    !/### Poiesis/.test(dois));
}

console.log('');
console.log(falhas ? `FALHOU — ${ok} ok, ${falhas} falha(s).` : `TUDO CERTO — ${ok} asserções, 0 falha(s).`);
process.exit(falhas ? 1 : 0);

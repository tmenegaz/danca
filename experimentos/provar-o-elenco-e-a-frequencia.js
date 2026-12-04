'use strict';

/**
 * provar-o-elenco-e-a-frequencia.js — O NOME DO ELENCO, O NÚMERO DE ALUNAS E QUEM FALTOU
 * (04/12/2026).
 *
 * O QUE ELA PEDIU, em duas frases que são a mesma pergunta em dois documentos:
 *
 *   «Uma das coisas que a aula anterior tem que mostrar é o nome do elenco e a quantidade de alunos.
 *   Assim ele consegue saber, olhando por esse número, se a turma teve alguma atualização da
 *   quantidade de alunos, né? Se entrou aluno ou se saiu aluno.»
 *
 *   «No plano do ciclo também não tem o nome do elenco e a quantidade de alunas. […] A turma ela tem
 *   um elenco. Então tem que existir ali qual é o elenco dessa turma e a quantidade de alunos.»
 *
 * E a terceira, sobre o que cada aula passa a mostrar: «vamos colocar a frequência das alunas […]
 * E se faltou alguma aluna […] coloca um link sem mostrar o nome da aluna, um link que leva direto
 * até a aluna que faltou. E se for mais de uma aluna […] um expand e colapsa ali pra escolher qual
 * aluna que quer contatar.»
 *
 * O QUE SE MEDE AQUI, e cada metade reprova sozinha:
 *
 *   A. O plano do ciclo diz o elenco e quantas alunas tem — e diz que não o tem quando não o tem.
 *   B. O §3.1 da aula diz o elenco e o número de hoje, e o número que havia na aula anterior.
 *   C. A presença conta contra o elenco DAQUELE DIA, e não contra quem foi nomeado — a presença é
 *      derivada, e a soma `presentes+ausentes` deixou de ser «o elenco».
 *   D. O registo anterior à matrícula não vira falta: uma aula lançada antes de a aluna existir não
 *      conta para ela, e a linha diz porquê.
 *   E. Uma falta → um link sem nome. Mais de uma → um bloco que abre, com uma linha por aluna.
 *
 *   node experimentos/provar-o-elenco-e-a-frequencia.js
 */

const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const { derivarAula } = require(path.join(RAIZ, 'motor/nucleo/derivar-ciclo.js'));
const { derivarPlano } = require(path.join(RAIZ, 'motor/nucleo/derivar-plano-ciclo.js'));
const { varianteDoContexto } = require(path.join(RAIZ, 'motor/servidor/escrever-po.js'));

let total = 0;
let falhas = 0;
const conferir = (titulo, ok, detalhe) => {
  total += 1;
  if (!ok) falhas += 1;
  console.log(`  ${ok ? 'ok   ' : 'FALHA'} ${titulo}${detalhe === undefined ? '' : `  → ${JSON.stringify(detalhe)}`}`);
};

/* OS ENVELOPES E A LINHA DE BASE DO REPOSITÓRIO — as fontes de verdade, não uma fixture inventada. */
const ESCOLA = 'breu';
const VARIANTE = 'breu-cortina-branca-bale-classico';
const pastaEnv = path.join(RAIZ, 'escola', ESCOLA, 'envelopes');
const envelopeDe = (prefixo) => {
  const nomes = fs.readdirSync(pastaEnv).filter((n) => n.startsWith(prefixo + '-') && n.endsWith('.json')).sort().reverse();
  for (const n of nomes) {
    const e = JSON.parse(fs.readFileSync(path.join(pastaEnv, n), 'utf8'));
    const c = (e && e.contexto) || {};
    if (String(c.professor || '') === 'demi-plie' && String(c.ciclo || '') === '01'
      && varianteDoContexto(c) === VARIANTE) return e;
  }
  return null;
};
const plano = envelopeDe('plano');
const po = envelopeDe('po');
if (!plano || !po) {
  console.log('  NÃO FEITO — os envelopes do ciclo não estão no disco (a escola foi expurgada?).');
  process.exit(2);
}
const pastaBase = path.join(RAIZ, 'escola', ESCOLA, 'linhas-de-base');
const ficheiros = fs.existsSync(pastaBase)
  ? fs.readdirSync(pastaBase).filter((n) => n.endsWith('.json')).sort() : [];
const linhaDeBase = ficheiros.length
  ? JSON.parse(fs.readFileSync(path.join(pastaBase, ficheiros[ficheiros.length - 1]), 'utf8')) : null;

const CALENDARIO = ['2026-12-09', '2026-12-11', '2026-12-14', '2026-12-16',
  '2026-12-18', '2026-12-21', '2026-12-23', '2026-12-25'];

/** Uma aula lançada, com o mínimo que o §3.1 lê. */
const aulaLancada = (data, quem, quando) => ({
  data, duracao_min: 45, presentes: quem, ausentes: [],
  ultimo_lancamento: quando, condicoes_contorno: {}, relatorio: {}, por_aluna: {},
});

const dadosDe = (matriculas, aulas) => ({
  ciclo: '01', escola: ESCOLA, professor: 'demi-plie',
  apelidos: { mari: 'Mari', vava: 'Vavá' },
  elenco: ['mari', 'vava'], matriculas, aulas,
});

const secao31 = (lancamentos, nn = '05') => {
  const md = derivarAula({
    nn, plano, po, linhaDeBase, anamneses: {},
    contexto: { professor: 'demi-plie', ciclo: '01', escola: ESCOLA, escolaNome: ESCOLA,
      aulas: ['01', '02', '03', '04', '05'], calendario: CALENDARIO,
      professorNome: 'Demi Plié', lancamentos },
    calibracao: { duracaoMinutos: 45 },
  });
  const i = md.indexOf('## 3.1');
  const j = md.indexOf('\n## ', i + 5);
  return md.slice(i, j < 0 ? undefined : j);
};

(async () => {
  console.log('O elenco e a frequência — o nome, o número, e quem faltou');

  /* ------------------------------------------------------------------------------------ A */
  console.log('\nA. O plano do ciclo diz o elenco e quantas alunas tem');
  {
    const md = derivarPlano(plano, { linhaDeBase }).markdown;
    const linha = /^\| \*\*Elenco\*\* \| (.+?) \|$/m.exec(md);
    conferir('o plano tem a linha do Elenco, com o nome do elenco e o número de alunas',
      !!linha && new RegExp('^' + (linhaDeBase.nome || '') + ' · \\d+ aluna').test(linha[1]),
      linha && linha[1]);
    conferir('…e ela fica no grupo «Professor, turma e método», debaixo da Turma',
      (() => {
        const i = md.indexOf('| **Turma observada** |');
        const j = md.indexOf('| **Elenco** |');
        const fim = md.indexOf('**', md.indexOf('**Professor, turma e método**') + 30);
        return i > 0 && j > i && (fim < 0 || j < fim + 400);
      })(), null);
    const semBase = derivarPlano(plano, {}).markdown;
    conferir('sem linha de base, a linha DIZ que não há elenco escolhido — não escreve «0»',
      /\| \*\*Elenco\*\* \| \[a decidir: a turma ainda não tem elenco/.test(semBase)
      && !/\| \*\*Elenco\*\* \| 0/.test(semBase), /^\| \*\*Elenco\*\*.*$/m.exec(semBase));
  }

  /* ------------------------------------------------------------------------------------ B */
  console.log('\nB. A aula diz o elenco e o número — e só isso');
  {
    /* As duas matriculadas desde o início, e o registo da Aula 04 nomeia só uma: é o caso real. */
    const dados = dadosDe(
      { mari: { entrou_em: '2026-12-01', saiu_em: '' }, vava: { entrou_em: '2026-12-01', saiu_em: '' } },
      { '01': aulaLancada('2026-12-09', ['vava'], '2026-12-20T10:00'),
        '02': aulaLancada('2026-12-11', ['vava', 'mari'], '2026-12-20T10:00'),
        '03': aulaLancada('2026-12-14', ['vava'], '2026-12-20T10:00'),
        '04': aulaLancada('2026-12-16', ['vava'], '2026-12-20T10:00') });
    const s31 = secao31(dados);
    const linha = /^- \*\*Elenco\*\* — (.+)$/m.exec(s31);
    /* A LINHA É O NOME E O NÚMERO, E NADA MAIS (04/12/2026, segunda passagem) — «você não tem que
     * botar isso, tem que dizer apenas elenco, o nome de elenco e a quantidade de alunas, mais
     * nada». A versão anterior explicava «na Aula 04 eram 2 alunas» e «o lançamento nomeou 1»:
     * três asserções desta prova exigiam essa prosa, e são elas que se substituem. */
    conferir('a aula diz o elenco e quantas alunas ele tem — o nome e o número, e mais nada',
      !!linha && new RegExp('^«' + (linhaDeBase.nome || '') + '» · 2 alunas\.$').test(linha[1]),
      linha && linha[1]);
    conferir('…e não repete a contagem da aula anterior nem a do lançamento',
      !!linha && !/na Aula \d+ eram/.test(linha[1]) && !/o lançamento nomeou/.test(linha[1]),
      linha && linha[1]);
  }

  /* ------------------------------------------------------------------------------------ C */
  console.log('\nC. A frequência conta contra o elenco daquele dia — e é só o percentual');
  {
    const dados = dadosDe(
      { mari: { entrou_em: '2026-12-01', saiu_em: '' }, vava: { entrou_em: '2026-12-01', saiu_em: '' } },
      { '01': aulaLancada('2026-12-09', ['vava'], '2026-12-20T10:00'),
        '02': aulaLancada('2026-12-11', ['vava'], '2026-12-20T10:00'),
        '03': aulaLancada('2026-12-14', ['vava'], '2026-12-20T10:00'),
        '04': aulaLancada('2026-12-16', ['vava'], '2026-12-20T10:00') });
    const s31 = secao31(dados);
    const linha = /^- \*\*Frequência\*\* — (.+)$/m.exec(s31);
    /* O DENOMINADOR CONTINUA A SER O ELENCO DAQUELE DIA — o que muda é o que se escreve dele: o
     * percentual, e só ele («Presença 100%, 90%, 20%, enfim, mais nada […] Eu prefiro que você use
     * frequência e o percentual. Só isso.»). Uma aluna medida de duas diz 50%, e não 100%. */
    conferir('uma aluna medida de duas diz 50%, e não 100% de 1 de 1',
      !!linha && /^0?50%$/.test(linha[1]), linha && linha[1]);
    conferir('…e a linha é o percentual, sem a conta «x de y do elenco»',
      !!linha && !/de \d+ alunas? do elenco/.test(linha[1]), linha && linha[1]);
  }

  /* ------------------------------------------------------------------------------------ D */
  console.log('\nD. O registo anterior à matrícula não vira falta');
  {
    /* A Mari entrou a 04/12; as quatro aulas foram lançadas a 03/12. */
    const dados = dadosDe(
      { mari: { entrou_em: '2026-12-04', saiu_em: '' }, vava: { entrou_em: '2026-12-01', saiu_em: '' } },
      { '01': aulaLancada('2026-12-09', ['vava'], '2026-12-03T10:00'),
        '02': aulaLancada('2026-12-11', ['vava'], '2026-12-03T10:00'),
        '03': aulaLancada('2026-12-14', ['vava'], '2026-12-03T10:00'),
        '04': aulaLancada('2026-12-16', ['vava'], '2026-12-03T10:00') });
    const s31 = secao31(dados);
    conferir('a aluna que entrou depois dos lançamentos não tem faltas inventadas',
      !/^- \*\*Falta/.test(s31) && !/alunas faltaram/.test(s31), /^- \*\*Falta.*$/m.exec(s31));
    /* A aluna que entrou depois dos lançamentos não entra na conta de antes — nem como falta, nem
     * como uma frase a explicar a ausência dela. Era essa frase («Mari entrou a 04/12/2026, depois
     * dos lançamentos») que a linha da frequência por aluna escrevia; ela saiu. */
    conferir('…e o registo anterior à matrícula não aparece como falta nem como nota de ausência',
      !/entrou a 0?4\/12\/2026, depois dos lançamentos/.test(s31), /^- \*\*Frequência.*$/m.exec(s31));
    conferir('…e a frequência do dia conta contra quem o registo podia conhecer: 100%, uma de uma',
      /^- \*\*Frequência\*\* — 100%$/m.test(s31), /^- \*\*Frequência.*$/m.exec(s31));
  }

  /* ------------------------------------------------------------------------------------ E */
  console.log('\nE. Uma falta é um link; mais de uma é um bloco que abre');
  {
    const umaSo = dadosDe(
      { mari: { entrou_em: '2026-12-01', saiu_em: '' }, vava: { entrou_em: '2026-12-01', saiu_em: '' } },
      { '01': aulaLancada('2026-12-09', ['vava'], '2026-12-20T10:00'),
        '02': aulaLancada('2026-12-11', ['vava', 'mari'], '2026-12-20T10:00'),
        '03': aulaLancada('2026-12-14', ['vava', 'mari'], '2026-12-20T10:00'),
        '04': aulaLancada('2026-12-16', ['vava', 'mari'], '2026-12-20T10:00') });
    const s31 = secao31(umaSo);
    const linha = /^- \*\*Falta\*\* — (.+)$/m.exec(s31);
    conferir('uma aluna com faltas dá uma linha, com as datas e um link para ela',
      !!linha && /09\/12\/2026/.test(linha[1])
      && /\[falar com a aluna\]\(\/area-do-professor\/anamnese\/\?professor=demi-plie&aluna=Mari\)/.test(linha[1]),
      linha && linha[1]);
    conferir('…e o texto do link NÃO mostra o nome dela',
      !!linha && !/\[Mari\]/.test(linha[1]), linha && linha[1]);
    conferir('…e o destino é o endereço da anamnese, com o professor e a aluna',
      /anamnese\/\?professor=demi-plie&aluna=/.test(s31), null);

    const duas = dadosDe(
      { mari: { entrou_em: '2026-12-01', saiu_em: '' }, vava: { entrou_em: '2026-12-01', saiu_em: '' } },
      { '01': aulaLancada('2026-12-09', [], '2026-12-20T10:00'),
        '02': aulaLancada('2026-12-11', ['vava'], '2026-12-20T10:00'),
        '03': aulaLancada('2026-12-14', ['mari'], '2026-12-20T10:00'),
        '04': aulaLancada('2026-12-16', ['vava', 'mari'], '2026-12-20T10:00') });
    const s31b = secao31(duas);
    conferir('duas alunas com faltas dão um bloco que abre, e não duas linhas soltas',
      /<details class="bloco-lista"/.test(s31b) && /2 alunas faltaram até aqui/.test(s31b), null);
    conferir('…e dentro dele há uma linha por aluna, para se escolher a quem falar',
      /<a href="\/area-do-professor\/anamnese\/\?professor=demi-plie&aluna=Mari">Mari<\/a>/.test(s31b)
      && /<a href="\/area-do-professor\/anamnese\/\?professor=demi-plie&aluna=Vav%C3%A1">Vavá<\/a>/.test(s31b),
      (s31b.match(/<li>.+?<\/li>/g) || []));
    conferir('…e o apelido vai codificado no endereço (o «Vavá» tem acento)',
      /aluna=Vav%C3%A1/.test(s31b), null);
  }

  console.log(falhas
    ? `\nFALHOU — ${total - falhas} ok, ${falhas} falha(s).`
    : `\nTUDO CERTO — ${total} asserções: o plano e a aula dizem o elenco e o número de alunas, a `
      + 'presença conta contra o elenco daquele dia, o registo anterior à matrícula não vira falta, '
      + 'e a falta é um link sem nome — ou um bloco que abre, quando são várias.');
  process.exit(falhas ? 1 : 0);
})();

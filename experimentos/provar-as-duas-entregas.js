#!/usr/bin/env node
'use strict';

/*
 * provar-as-duas-entregas.js — o índice declara a avaliação formativa e a somativa (11/12/2026).
 *
 * O DEFEITO, medido no `ciclos.json` de um ciclo real: as 8 aulas de um índice têm
 * `n, data, inicio, fim, marco, lancada, ancora, prazo, config` — e **nenhuma diz** «esta é a
 * formativa». A regra existe e é de cálculo simples (formativa = aula do meio, arredondando para
 * cima; somativa = última), e o que faltava era **declarar o resultado**, e não voltar a calculá-lo
 * em cada sítio.
 *
 * A REGRA NÃO SE REPETE AQUI, e é o que esta prova mais precisa de garantir. Ela já vive num sítio
 * só — `tools/calendario.py`, que a publica em `AULA_FORMATIVA`. O construtor do índice **lê** o que
 * o calendário declarou; se a fórmula fosse repetida no construtor, o índice e o bloco do calendário
 * podiam discordar sem ninguém notar. A secção C mede isso: os dois concordam, aula a aula.
 *
 * COMO SE MEDE UM GERADOR QUE NÃO É UMA FUNÇÃO. O construtor do `ciclos.json` é um bloco Python
 * dentro de `tools/gerar-ciclo.sh`, e correr `gerar-ciclo.sh` inteiro produziria um pacote só para
 * ler um campo. Esta prova **extrai o bloco do próprio script** — entre `python3 - "$PACOTE/
 * ciclos.json" <<'PY'` e o `PY` que o fecha — e corre-o com um calendário de teste. Não é uma cópia
 * da regra: é o código que está em produção, com a entrada controlada. Se o bloco mudar de forma, a
 * extracção falha alto, e não em silêncio.
 *
 *   node experimentos/provar-as-duas-entregas.js
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const GERADOR = path.join(RAIZ, 'tools/gerar-ciclo.sh');
const CALENDARIO = path.join(RAIZ, 'tools/calendario.py');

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

/* ─── o bloco do índice, extraído do gerador ────────────────────────────────────────────────────
 * A marca é o próprio comando (`python3 - "$PACOTE/ciclos.json" <<'PY'`) e o `PY` sozinho na
 * coluna zero a fechá-lo. Nada de índices por número de linha: o script cresce, e uma prova que
 * aponta para a linha 437 mede outra coisa no dia em que alguém acrescentar um comentário acima. */
function blocoDoIndice() {
  const texto = fs.readFileSync(GERADOR, 'utf8');
  const linhas = texto.split('\n');
  const abre = linhas.findIndex((l) => /^python3 - "\$PACOTE\/ciclos\.json" <<'PY'$/.test(l));
  if (abre === -1) throw new Error('o gerador não tem o bloco do `ciclos.json` (a marca mudou?)');
  const fecha = linhas.indexOf('PY', abre);
  if (fecha === -1) throw new Error('o bloco do `ciclos.json` não fecha com `PY`');
  return linhas.slice(abre + 1, fecha).join('\n');
}

/* Os dias do calendário: uma data por aula, sempre a mesma hora, para o prazo não ser o que se mede. */
function calendarioDe(total) {
  const linhas = [];
  for (let i = 1; i <= total; i += 1) {
    const dia = String(9 + (i - 1) * 2).padStart(2, '0');
    linhas.push(`${String(i).padStart(2, '0')}\t2026-12-${dia}\t10:00\t10:45`);
  }
  return linhas.join('\n') + '\n';
}

function indiceDe(total, formativa, extra) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'entregas-'));
  const tsv = path.join(dir, 'aulas.tsv');
  const saida = path.join(dir, 'ciclos.json');
  fs.writeFileSync(tsv, calendarioDe(total), 'utf8');
  const env = Object.assign({}, process.env, {
    CICLO: '01',
    PROFESSOR_SLUG: 'quem-da-aula',
    ESCOLA: 'Escola de Teste',
    INICIO: '09/12/2026',
    FIM: '25/12/2026',
    TOTAL_AULAS: String(total),
    DURACAO_MIN: '45',
    ARQUIVO: 'ciclo-01-escola-de-teste-dados.json',
    AULAS_TSV: tsv,
    PLANO_JSON: '',
    DADOS_FONTE: '',
    FECHAMENTO: '',
    CAP_FOLHAS: '',
    AULA_FORMATIVA: String(formativa),
  }, extra || {});
  const codigo = blocoDoIndice();
  try {
    execFileSync('python3', ['-', saida], { input: codigo, env, stdio: ['pipe', 'pipe', 'pipe'] });
  } catch (e) {
    fs.rmSync(dir, { recursive: true, force: true });
    return { erro: String(e.stderr || e.message).trim(), dir, saida };
  }
  const indice = JSON.parse(fs.readFileSync(saida, 'utf8'));
  fs.rmSync(dir, { recursive: true, force: true });
  return { indice };
}

const entregasDe = (indice, aula) => {
  const a = (indice.ciclos[0].aulas || []).find((x) => String(x.n) === String(aula));
  return a ? a.entregas || null : null;
};

/* ═══ A. O CASO DO PLANO: um ciclo de 8 aulas ══════════════════════════════════════════════════ */

console.log('\nA. Um ciclo de 8 aulas — a formativa na 04, a somativa na 08');

const oito = indiceDe(8, 4);
conferir('o bloco do gerador produz um índice legível', !!oito.indice, oito.erro);
conferir('a aula 04 declara a formativa',
  JSON.stringify(entregasDe(oito.indice, '04')) === '["formativa"]', entregasDe(oito.indice, '04'));
conferir('a aula 08 declara a somativa',
  JSON.stringify(entregasDe(oito.indice, '08')) === '["somativa"]', entregasDe(oito.indice, '08'));
conferir('as outras seis não declaram entrega nenhuma',
  ['01', '02', '03', '05', '06', '07'].every((k) => entregasDe(oito.indice, k) === null));
conferir('e o campo não aparece como `null` — ele não existe onde não há entrega',
  (oito.indice.ciclos[0].aulas || []).filter((a) => 'entregas' in a).length === 2);

/* ═══ B. A REGRA NÃO ESTÁ ESCRITA DUAS VEZES ═══════════════════════════════════════════════════ */

console.log('\nB. O calendário é quem calcula — e o índice lê o que ele declarou');

function formativaDoCalendario(total) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'calendario-'));
  const vars = path.join(dir, 'calendario.vars');
  execFileSync('python3', [CALENDARIO,
    '--escola', 'Escola de Teste', '--frequencia', '1x/semana', '--dias', '4@10:00',
    '--inicio', '09/12/2026', '--total', String(total),
    '--duracao-curta', '45', '--volume-curto', '45',
    '--vars-arquivo', vars], { stdio: ['ignore', 'ignore', 'ignore'] });
  const texto = fs.readFileSync(vars, 'utf8');
  fs.rmSync(dir, { recursive: true, force: true });
  return Number((/AULA_FORMATIVA="(\d+)"/.exec(texto) || [])[1]);
}

[8, 7, 3, 1].forEach((total) => {
  const doCalendario = formativaDoCalendario(total);
  const indice = indiceDe(total, doCalendario);
  conferir(`com ${total} aula(s), o calendário diz ${doCalendario} e o índice entrega lá`,
    (entregasDe(indice.indice, String(doCalendario).padStart(2, '0')) || []).includes('formativa'),
    { calendario: doCalendario, entregas: entregasDe(indice.indice, '01') });
});

/* ═══ C. A ÚLTIMA É A SOMATIVA — E UMA AULA SÓ PODE SER AS DUAS ═══════════════════════════════ */

console.log('\nC. A última aula, e o ciclo de uma aula só');

const tres = indiceDe(3, 2);
conferir('num ciclo de 3, a 02 é formativa e a 03 é somativa',
  JSON.stringify(entregasDe(tres.indice, '02')) === '["formativa"]'
  && JSON.stringify(entregasDe(tres.indice, '03')) === '["somativa"]',
  { dois: entregasDe(tres.indice, '02'), tres: entregasDe(tres.indice, '03') });

const uma = indiceDe(1, 1);
conferir('num ciclo de 1, a mesma aula declara as DUAS (e não uma escolhida por nós)',
  JSON.stringify(entregasDe(uma.indice, '01')) === '["formativa","somativa"]',
  entregasDe(uma.indice, '01'));

/* ═══ D. SEM A FORMATIVA DECLARADA, O GERADOR PÁRA ════════════════════════════════════════════ */

console.log('\nD. Sem a formativa, o gerador pára — e não escreve um índice a que falta a entrega');

[['vazia', ''], ['ilegível', 'quatro'], ['fora do ciclo', '9'], ['zero', '0']].forEach(([nome, valor]) => {
  const r = indiceDe(8, valor);
  conferir(`AULA_FORMATIVA ${nome} → o gerador recusa, e diz porquê`,
    !!r.erro && /AULA_FORMATIVA/.test(r.erro) && !r.indice, r.erro && r.erro.split('\n').pop());
});

console.log('');
if (falhas) {
  console.log(`FALHOU — ${falhas} de ${n} asserções.`);
  process.exit(1);
}
console.log(`OK — ${n} asserções.`);

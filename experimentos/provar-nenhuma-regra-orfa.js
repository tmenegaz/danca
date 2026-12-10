#!/usr/bin/env node
'use strict';

/*
 * provar-nenhuma-regra-orfa.js — nenhum módulo de núcleo fica sem chamador em silêncio (09/12/2026).
 *
 * ── O QUE A PERGUNTA DELA REVELOU ──────────────────────────────────────────────────────────────
 *
 * «Você fez as regras, ok? Entendi isso. Mas você tem, na tarefa a fase, o momento que você vai
 * retomar as regras para seguir adiante o uso delas?»
 *
 * Era a pergunta certa, e a resposta medida foi desconfortável: **nada chamava `chamados.js` nem
 * `liberacao.js`**. Eram regras provadas e não usadas — código que existe, passa em 129 asserções, e
 * não governa nada. E o repositório **não tinha como o dizer**: havia já um terceiro módulo nessa
 * situação, `armazenamento.js`, e ninguém sabia.
 *
 * ── AS TRÊS ESPÉCIES DE ÓRFÃO, E SÓ UMA É DOENÇA ──────────────────────────────────────────────
 *
 *   1. **o contrato** — `armazenamento.js` declara a interface que os adaptadores implementam.
 *      Ninguém o chama porque ele não faz nada: é a assinatura, e a assinatura não é usada, é
 *      cumprida. **Legítimo**, e fica declarado com o motivo.
 *   2. **a regra à espera de fio** — `liberacao.js`. **Legítimo só enquanto a fase que o liga não
 *      existir**, e é por isso que ele declara **a fase** que o vai chamar. Quando a fase fecha, o
 *      módulo ganha chamador, e a linha daqui **tem de sair**.
 *
 *      **O `chamados.js` andou nos dois sentidos três vezes, e é a prova de que esta lista serve.**
 *      Órfão a 09/12 (fase 2), ligado nesse dia pela página do chamado, órfão outra vez quando a
 *      página saiu (fase 3), e finalmente ligado a 10/12 — pelo `contato.js`, pelo `bastidores.js` e
 *      pelo painel. Em cada uma dessas mudanças foi **esta prova** que obrigou a mexer na lista, e
 *      não uma nota num plano.
 *
 *      E a saída **não é opcional nem pode atrasar-se**: a asserção B3 falha no instante em que o
 *      módulo ganha chamador. Esta prova não deixa a lista envelhecer em silêncio.
 *   3. **o código morto** — ninguém chama, ninguém sabe porquê, e não há fase nenhuma. **Doença**, e
 *      a única cura é apagar.
 *
 * ── A PROPRIEDADE QUE FAZ ISTO NÃO APODRECER ──────────────────────────────────────────────────
 *
 * A lista de órfãos é **auto-limpante**, e é essa a parte que interessa: um módulo declarado como
 * órfão que **passa a ter chamador** faz esta prova **falhar**. Portanto ninguém pode «esquecer» a
 * linha — ela tem de sair no mesmo commit que liga o módulo, ou o commit não passa. Uma lista de
 * excepções que ninguém é obrigado a limpar é uma lista que só cresce.
 *
 * É a resposta mecânica à pergunta dela: **o momento em que as regras passam a ser usadas é um
 * commit que esta prova obriga a fazer.**
 *
 *   uso: node experimentos/provar-nenhuma-regra-orfa.js
 */

const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '..');

let passou = 0;
const falhas = [];
function verdade(cond, nome, detalhe) {
  if (cond) { passou += 1; return; }
  falhas.push(nome + (detalhe === undefined ? '' : '\n      obtido:   ' + JSON.stringify(detalhe)));
}

/**
 * OS ÓRFÃOS DECLARADOS. Cada um diz **porque** é órfão e, quando é o caso 2, **qual fase o liga**.
 *
 * Acrescentar uma linha aqui é uma decisão, e a decisão está escrita ao lado. Tirá-la é automático:
 * quando o módulo ganhar chamador, esta prova reprova enquanto a linha ficar.
 */
const ORFAOS = {
  'motor/nucleo/armazenamento.js': {
    especie: 'contrato',
    porque: 'declara a interface que os adaptadores implementam — ninguém o chama porque ele não faz '
      + 'nada, é a assinatura. Não é para ligar: é para cumprir.',
  },
  /* `motor/nucleo/liberacao.js` SAIU DAQUI A 10/12/2026, e foi a própria guarda que o exigiu.
   *
   * Ele era o caso declarado «à espera de fio — fase 4 a 6». As fases 5 e 6 fecharam: o link é
   * criado por `/api/bastidores/acesso`, aberto por `GET /acesso/<token>`, e a vaga é escrita na
   * lista de endereços da escola por `motor/servidor/acessos.js`. No dia em que passou a ter
   * chamador, a prova reprovou sozinha — que é exactamente o que ela existe para fazer. */
};

/** Onde um chamador pode estar: todo o código que pode fazer `require`. */
function fontes() {
  const out = [];
  const varrer = (dir) => {
    const p = path.join(raiz, dir);
    if (!fs.existsSync(p)) return;
    for (const e of fs.readdirSync(p, { withFileTypes: true })) {
      const rel = path.join(dir, e.name);
      if (e.isDirectory()) { varrer(rel); continue; }
      if (!/\.(js|mjs|cjs|jsonc)$/.test(e.name)) continue;
      out.push(rel);
    }
  };
  /* `experimentos/` NÃO ENTRA, e é o ponto todo: uma prova que chama o módulo não é um chamador —
   * é a medida dele. Se a prova contasse, todo o módulo provado estaria «em uso», e esta guarda não
   * guardava nada. */
  for (const d of ['motor', 'workers', 'tools', 'raiz', 'porta']) varrer(d);
  return out;
}

/** Os módulos de núcleo e de servidor — os que declaram regra. */
function modulos() {
  const out = [];
  for (const d of ['motor/nucleo', 'motor/servidor']) {
    const p = path.join(raiz, d);
    if (!fs.existsSync(p)) continue;
    for (const e of fs.readdirSync(p, { withFileTypes: true })) {
      if (e.isFile() && e.name.endsWith('.js')) out.push(path.join(d, e.name));
    }
  }
  return out.sort();
}

const FONTES = fontes();
const CONTEUDO = new Map();
for (const rel of FONTES) {
  try { CONTEUDO.set(rel, fs.readFileSync(path.join(raiz, rel), 'utf8')); } catch (e) { /* ilegível: não conta */ }
}

/**
 * QUEM CHAMA ESTE MÓDULO. Procura o nome do ficheiro entre aspas, com o caminho que for — é assim
 * que este repositório faz `require`: sempre com a extensão, sempre entre aspas.
 */
function chamadores(rel) {
  const base = path.basename(rel, '.js');
  const re = new RegExp('[\'"][^\'"]*/' + base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\.js[\'"]');
  const quem = [];
  for (const [f, t] of CONTEUDO) {
    if (path.normalize(f) === path.normalize(rel)) continue;
    if (re.test(t)) quem.push(f);
  }
  return quem;
}

// ------------------------------------------------------------------ A: o controlo positivo

/* ANTES DE MEDIR OS ÓRFÃOS, A MEDIDA TEM DE SABER ENCONTRAR UM CHAMADOR. Sem isto, uma expressão
 * regular mal escrita devolveria «ninguém chama nada» e a prova aprovaria por omissão — o `.every`
 * sobre uma leitura vazia, que já custou a este repositório mais do que uma vez. */
{
  const conhecido = 'motor/nucleo/ocupacao.js';
  verdade(fs.existsSync(path.join(raiz, conhecido)), 'A1 · o módulo de controlo existe');
  const quem = chamadores(conhecido);
  verdade(quem.length > 0, 'A2 · a medida ENCONTRA chamadores de um módulo que se sabe usado', quem);
  verdade(quem.indexOf('motor/servidor/bastidores.js') !== -1,
    'A3 · …e entre eles está o servidor, que é quem o chama de facto', quem.slice(0, 6));
}

// ------------------------------------------------------------------ B: os órfãos

{
  const todos = modulos();
  verdade(todos.length > 20, 'B1 · a varredura encontrou os módulos (não uma pasta vazia)', todos.length);

  const semChamador = todos.filter((m) => chamadores(m).length === 0);
  const declarados = Object.keys(ORFAOS);

  /* B2 — TODO ÓRFÃO ESTÁ DECLARADO. Um módulo novo que nasça sem chamador e sem linha aqui reprova
   * no commit em que nasce, e não três meses depois. */
  const naoDeclarados = semChamador.filter((m) => declarados.indexOf(path.normalize(m)) === -1
    && declarados.indexOf(m) === -1);
  verdade(naoDeclarados.length === 0,
    'B2 · nenhum módulo está sem chamador e sem declaração',
    naoDeclarados);

  /* B3 — TODA DECLARAÇÃO AINDA É VERDADE. É a metade auto-limpante: quando o módulo ganha chamador,
   * a linha tem de sair, e é esta asserção que o obriga. */
  const jaLigados = declarados.filter((d) => {
    const rel = d.split(path.sep).join('/');
    return fs.existsSync(path.join(raiz, rel)) && chamadores(rel).length > 0;
  });
  verdade(jaLigados.length === 0,
    'B3 · nenhum módulo declarado como órfão já tem chamador — a linha tem de sair no commit que o liga',
    jaLigados.map((m) => m + ' já é chamado por ' + chamadores(m).join(', ')));

  /* B4 — TODA DECLARAÇÃO EXISTE. Uma linha a apontar para um ficheiro apagado é uma excepção a
   * proteger nada, e ficaria a crescer para sempre. */
  const fantasmas = declarados.filter((d) => !fs.existsSync(path.join(raiz, d.split('/').join(path.sep))));
  verdade(fantasmas.length === 0, 'B4 · nenhuma declaração aponta para um ficheiro que já não existe', fantasmas);

  /* B5 — TODA DECLARAÇÃO DIZ PORQUE, e um órfão de espera diz QUAL FASE o liga. */
  for (const [mod, d] of Object.entries(ORFAOS)) {
    verdade(Boolean(d.porque) && d.porque.length > 30, 'B5 · «' + mod + '» diz porquê é órfão');
    verdade(d.especie === 'contrato' || d.especie === 'espera-fio',
      'B5b · «' + mod + '» declara uma espécie conhecida', d.especie);
    if (d.especie === 'espera-fio') {
      verdade(Boolean(d.fase) && /fase/.test(d.fase),
        'B5c · «' + mod + '» é uma regra à espera de fio e diz QUAL FASE a liga', d.fase);
    }
  }
}

// ------------------------------------------------------------------ C: o que a lista NÃO é

{
  /* A LISTA NÃO PODE SER UM DEPÓSITO. Se crescer sem limite, deixa de ser excepção e passa a ser o
   * inventário — e um inventário de código morto é o mesmo que nenhum. */
  const n = Object.keys(ORFAOS).length;
  verdade(n <= 8, 'C1 · a lista de órfãos é curta, e portanto é uma lista de excepções', n);

  const esperando = Object.values(ORFAOS).filter((d) => d.especie === 'espera-fio');
  verdade(esperando.length <= 5,
    'C2 · e as «à espera de fio» são poucas — uma regra que espera demasiado tempo é uma regra que já não se vai ligar',
    esperando.length);
}

// ------------------------------------------------------------------ veredicto

if (falhas.length) {
  console.log('\nFALHAS (' + falhas.length + '):\n');
  falhas.forEach((f, i) => console.log('  ' + (i + 1) + '. ' + f + '\n'));
  console.log('As regras órfãs reprovaram: ' + passou + ' passaram, ' + falhas.length + ' falharam.\n');
  process.exit(1);
}
console.log('\nNenhuma regra órfã: ' + passou + ' de ' + passou + ' asserções.\n');
console.log('  A. a medida sabe encontrar um chamador (controlo positivo)');
console.log('  B. todo órfão está declarado, nenhuma declaração mente, e cada uma diz porquê');
console.log('  C. a lista é curta — é de excepções, não de inventário\n');
console.log('  Declarados: ' + Object.keys(ORFAOS).length
  + ' — ' + Object.values(ORFAOS).filter((d) => d.especie === 'contrato').length + ' contrato(s), '
  + Object.values(ORFAOS).filter((d) => d.especie === 'espera-fio').length + ' à espera de fio\n');
for (const [m, d] of Object.entries(ORFAOS)) {
  console.log('  · ' + m + (d.fase ? '  → ' + d.fase : '  → ' + d.especie));
}
console.log('');

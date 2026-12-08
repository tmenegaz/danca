#!/usr/bin/env node
'use strict';

/*
 * reconstituir-o-livro.js — refaz `financeiro/mensalidades` a partir das cópias de cada pagamento
 * (08/12/2026).
 *
 * PORQUE É QUE ISTO EXISTE, e ele nasceu de um dano real. O livro é uma chave só, mutável, reescrita
 * inteira a cada pagamento. Em 07/12 o expurgo das escolas de teste da produção podou-a e levou as
 * sete linhas pagas da `breu`; o Cloudflare KV **não guarda versões**, e não havia de onde as tirar.
 * A proprietária perguntou: «a gente persiste o registro do pagamento? […] A gente não tá perdendo
 * esses dados?» Estava.
 *
 * O que mudou desde então: cada pagamento passa a ter cópia append-only em
 * `financeiro/pagamentos/<escola>/<mês>` — fora de todos os prefixos de expurgo. Esta ferramenta lê
 * essas cópias e reescreve o livro. É o caminho de volta, e é o único que existe.
 *
 * O QUE ELA NÃO FAZ, e é de propósito:
 *   · não inventa pagamento nenhum — só reescreve o que está numa cópia;
 *   · não apaga o livro antigo sem dizer o que lá estava: o relatório conta, escola por escola, o
 *     que o livro tinha, o que as cópias têm, e o que muda. Se o livro tiver uma linha que as cópias
 *     não têm (gravada antes desta correção), ela **fica** e é nomeada — perder uma linha por
 *     omissão seria repetir o defeito que a ferramenta existe para reparar;
 *   · não corre sem `--executar --motivo`, como todos os instrumentos desta casa.
 *
 *   node tools/reconstituir-o-livro.js --ambiente prod
 *   node tools/reconstituir-o-livro.js --ambiente prod --executar --motivo "…"
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const CHAVE_DO_LIVRO = 'financeiro/mensalidades';
const PREFIXO_DAS_COPIAS = 'financeiro/pagamentos/';

function opcao(nome, omissao) {
  const i = process.argv.indexOf('--' + nome);
  if (i === -1) return omissao;
  const seguinte = process.argv[i + 1];
  return seguinte && !seguinte.startsWith('--') ? seguinte : true;
}

function lerEnv() {
  const mapa = {};
  const f = path.join(RAIZ, '.env');
  if (fs.existsSync(f)) {
    for (const linha of fs.readFileSync(f, 'utf8').split('\n')) {
      const m = /^([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/.exec(linha.trim());
      if (m) mapa[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
    }
  }
  return mapa;
}

/** A ordem do livro, a mesma que `registarPagamento` usa ao gravar: escola, mês, relação. */
const ordenar = (lista) => lista.slice().sort((a, b) => (a.escola === b.escola
  ? (String(a.mes) === String(b.mes)
    ? String(a.relacao || '').localeCompare(String(b.relacao || ''))
    : String(a.mes).localeCompare(String(b.mes)))
  : String(a.escola).localeCompare(String(b.escola))));

/**
 * A JUNÇÃO, PURA E EXPORTADA. Ela é a decisão que a ferramenta toma, e uma decisão que só se mede
 * a correr contra a Cloudflare não se mede: é por isso que ela mora aqui, com os dois sentidos
 * explícitos — o que está nas cópias e falta no livro ENTRA; o que está no livro e não tem cópia
 * FICA. O segundo sentido é o que impede a ferramenta de fazer o mesmo estrago que ela repara.
 */
function juntar({ livro, copias }) {
  const identidade = (r) => String(r.escola) + '|' + String(r.mes) + '|' + String(r.relacao || '');
  const noLivro = new Map((livro || []).map((r) => [identidade(r), r]));
  const nasCopias = new Map((copias || []).map((r) => [identidade(r), r]));
  const aRepor = [...nasCopias.keys()].filter((k) => !noLivro.has(k)).map((k) => nasCopias.get(k));
  const aManter = [...noLivro.keys()].filter((k) => !nasCopias.has(k)).map((k) => noLivro.get(k));
  return { aRepor, aManter, nova: ordenar((livro || []).concat(aRepor)) };
}

async function principal() {
  const ambiente = String(opcao('ambiente', '') || '').trim().toLowerCase();
  const executar = opcao('executar', false) === true;
  const motivo = String(opcao('motivo', '') || '').trim();
  if (!['leaf', 'beta', 'prod'].includes(ambiente)) {
    console.error('uso: --ambiente leaf|beta|prod [--executar --motivo "…"]');
    process.exit(2);
  }
  if (executar && motivo.length < 10) {
    console.error('--executar exige --motivo: uma escrita no livro sem razão escrita é uma escrita sem recibo');
    process.exit(2);
  }

  const env = lerEnv();
  const A = ambiente.toUpperCase();
  const ACC = env['CLOUDFLARE_ACCOUNT_ID_' + A];
  const NS = env['CLOUDFLARE_KV_ID_' + A];
  const TOK = env['CLOUDFLARE_API_TOKEN_' + A];
  if (!ACC || !NS || !TOK) {
    console.error('faltam credenciais de ' + ambiente + ' no `.env`');
    process.exit(2);
  }
  const base = 'https://api.cloudflare.com/client/v4/accounts/' + ACC + '/storage/kv/namespaces/' + NS;
  const kv = (url, init) => fetch(base + url, Object.assign({ headers: { Authorization: 'Bearer ' + TOK } }, init || {}));

  console.log('\nreconstituir o livro · ambiente ' + ambiente
    + (executar ? '  → EXECUTANDO' : '  → ENSAIO (nada será escrito)'));

  /* ── 1. O LIVRO COMO ESTÁ ─────────────────────────────────────────────────────────────────── */
  const bruto = await (await kv('/values/' + encodeURIComponent(CHAVE_DO_LIVRO))).text();
  let livro = { lista: [], atualizadoEm: null };
  let livroLegivel = true;
  if (bruto && bruto.trim() && bruto.trim() !== 'null') {
    try { livro = JSON.parse(bruto); } catch { livroLegivel = false; }
  }
  if (!livroLegivel) {
    console.error('  o livro NÃO é JSON legível. Não se reescreve por cima do que não se leu:');
    console.error('  corrija-o à mão primeiro (o valor bruto tem ' + bruto.length + ' bytes).');
    process.exit(1);
  }
  const doLivro = Array.isArray(livro.lista) ? livro.lista : [];
  console.log('\n1 · o livro (`' + CHAVE_DO_LIVRO + '`)');
  console.log('  linhas ......... ' + doLivro.length
    + (livro.atualizadoEm ? '  · última escrita ' + livro.atualizadoEm : ''));

  /* ── 2. AS CÓPIAS ─────────────────────────────────────────────────────────────────────────── */
  const chaves = [];
  let cursor = null;
  for (let i = 0; i < 20; i += 1) {
    const r = await (await kv('/keys?limit=1000&prefix=' + encodeURIComponent(PREFIXO_DAS_COPIAS)
      + (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''))).json();
    if (!r.success) throw new Error('listar as cópias: ' + JSON.stringify(r.errors));
    for (const k of r.result || []) chaves.push(k.name);
    if (r.result_info && r.result_info.cursor) { cursor = r.result_info.cursor; continue; }
    break;
  }
  console.log('\n2 · as cópias por pagamento (`' + PREFIXO_DAS_COPIAS + '…`)');
  console.log('  chaves ......... ' + chaves.length);

  const dasCopias = [];
  for (const chave of chaves) {
    const texto = await (await kv('/values/' + encodeURIComponent(chave))).text();
    let d = null;
    try { d = JSON.parse(texto); } catch { d = null; }
    if (!d || !Array.isArray(d.registos)) {
      console.log('  ATENÇÃO: `' + chave + '` não é legível — fica de fora');
      continue;
    }
    for (const registo of d.registos) {
      if (registo && registo.escola && registo.mes) dasCopias.push(registo);
    }
  }
  console.log('  registos ....... ' + dasCopias.length);

  /* ── 3. O QUE MUDA ────────────────────────────────────────────────────────────────────────── */
  const juncao = juntar({ livro: doLivro, copias: dasCopias });
  const faltamNoLivro = juncao.aRepor;
  const soNoLivro = juncao.aManter;

  console.log('\n3 · o que muda');
  console.log('  a repor no livro (estão nas cópias e não no livro) .. ' + faltamNoLivro.length);
  for (const r of faltamNoLivro.slice(0, 20)) {
    console.log('     + ' + r.escola + ' · ' + r.mes + ' · ' + (r.status || '?')
      + ' · ' + ((Number(r.recebidoCentavos) || 0) / 100).toFixed(2).replace('.', ',')
      + (r.em ? ' · ' + String(r.em).slice(0, 10) : ''));
  }
  if (faltamNoLivro.length > 20) console.log('     … e mais ' + (faltamNoLivro.length - 20));
  /* AS QUE SÓ ESTÃO NO LIVRO FICAM, e são nomeadas. Apagá-las porque «não têm cópia» seria tratar a
   * ausência de uma cópia como prova de que o pagamento não existiu — e as cópias só passaram a
   * existir hoje. */
  console.log('  a MANTER (no livro e sem cópia) .................... ' + soNoLivro.length);
  for (const r of soNoLivro.slice(0, 20)) {
    console.log('     = ' + r.escola + ' · ' + r.mes + ' · ' + (r.status || '?'));
  }
  if (soNoLivro.length > 20) console.log('     … e mais ' + (soNoLivro.length - 20));

  if (!faltamNoLivro.length) {
    console.log('\nNADA A FAZER — o livro já tem tudo o que as cópias guardam.');
    return;
  }
  if (!executar) {
    console.log('\nENSAIO. Para escrever, repita com --executar --motivo "…"');
    return;
  }

  /* ── 4. A ESCRITA ─────────────────────────────────────────────────────────────────────────── */
  const nova = juncao.nova;
  /* A MESMA TRAVA DO MOTOR, e é por isso que ela está num módulo: `gravarLivro` recusa um livro que
   * encolha. Esta ferramenta nunca encolhe (só junta), mas passar pela trava é o que impede que a
   * ferramenta da recuperação se torne a próxima forma de perder o livro. Um instrumento de
   * recuperação que escrevesse por fora da regra seria a pior ameaça possível: ele corre quando o
   * livro já está mal. */
  const mensalidades = require(path.join(RAIZ, 'motor/nucleo/mensalidades.js'));
  const kvDeBolso = {
    async get(k) { return k === CHAVE_DO_LIVRO ? bruto : null; },
    async put(k, v) {
      const r = await kv('/values/' + encodeURIComponent(k), { method: 'PUT', body: v });
      if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + (await r.text()).slice(0, 200));
      return true;
    },
  };
  const gravado = await mensalidades.gravarLivro(kvDeBolso, nova, new Date().toISOString());
  if (!gravado.ok) {
    console.error('\n  RECUSADO: ' + gravado.erro);
    process.exit(1);
  }
  console.log('\n4 · o livro reescrito');
  console.log('  linhas ......... ' + doLivro.length + ' → ' + nova.length);
  console.log('  motivo ......... ' + motivo);
  console.log('\n  O KV pode levar ~15 s a servir o valor novo noutra borde — medido nesta casa.');
}

module.exports = { juntar, ordenar, CHAVE_DO_LIVRO, PREFIXO_DAS_COPIAS };

if (require.main === module) {
  principal().catch((e) => { console.error('reconstituir: ' + e.message); process.exit(1); });
}

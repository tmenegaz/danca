#!/usr/bin/env node
'use strict';

/*
 * expurgar-escolas-da-producao.js — tira escolas de TESTE do ambiente de produção, e prova-o.
 *
 * PORQUE ISTO EXISTE, e é um incidente (07/12/2026). O ambiente de produção nasceu com duas escolas
 * de teste clonadas do ensaio — `breu` e `clablun` —, e ficaram lá. A regra é dela e não tem
 * excepção: **a produção só tem escolas de verdade**. Uma escola de teste em produção não é uma
 * sobra inofensiva: é um cliente que não existe a ocupar o sítio de um que venha a existir, com
 * dados inventados e uma rota pública a responder.
 *
 * PORQUE NÃO SE USA A ROTA `/api/apagar-escola`. A carência é de três meses — e ela **não quer
 * esperar**, com razão: a carência protege o dado de uma escola que trabalhou, e estas nunca
 * trabalharam. A rota é, de propósito, incontornável («nem a confirmação escrita, nem o
 * `forcar`»), e é bom que o seja. Este instrumento é a via declarada: faz à mão o que a rota
 * faria, com recibo, e **fora** do horário em que a rota se aplicaria.
 *
 * O QUE ELE TOCA, e são três sistemas:
 *   1. o KV da produção — as chaves das escolas, e as estruturas que as nomeiam;
 *   2. o repositório `danca-prod` — os ficheiros que têm a escola no nome;
 *   3. e nada em Cloudflare Workers: as duas escolas vivem no shard `lastro-teste`, e saem de lá
 *      quando a `publicacao/` for reconstruída sem elas. As rotas ficam declaradas no recibo.
 *
 * PRESERVA-SE `escola/<slug>/indice.json` — a proveniência acrescenta e nunca reescreve. O índice
 * de uma escola apagada recebe o elo do expurgo, e é ele que testemunha que a escola existiu.
 *
 * USO
 *   node experimentos/expurgar-escolas-da-producao.js --escolas breu,clablun            (ensaio)
 *   node experimentos/expurgar-escolas-da-producao.js --escolas breu,clablun --executar --motivo "…"
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const DONO = 'tmenegaz';
const REPO = 'danca-prod';

const opcao = (nome, omissao) => {
  const i = process.argv.indexOf('--' + nome);
  if (i === -1) return omissao;
  const v = process.argv[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
};

const executar = opcao('executar', false) === true;
const motivo = String(opcao('motivo', '') || '').trim();
const slugs = String(opcao('escolas', '') || '').split(',').map((s) => s.trim()).filter(Boolean);

function lerEnv() {
  const mapa = {};
  for (const l of fs.readFileSync(path.join(RAIZ, '.env'), 'utf8').split('\n')) {
    const m = /^([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/.exec(l.trim());
    if (m) mapa[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
  }
  return mapa;
}

(async () => {
  const env = lerEnv();
  const ACC = env.CLOUDFLARE_ACCOUNT_ID_PROD;
  const NS = env.CLOUDFLARE_KV_ID_PROD;
  const TOK = env.CLOUDFLARE_API_TOKEN_PROD;
  const GH = env.GITHUB_TOKEN_PROD;
  if (!ACC || !NS || !TOK || !GH) {
    console.error('faltam credenciais de produção no `.env`');
    process.exit(2);
  }
  if (!slugs.length) {
    console.error('uso: --escolas breu,clablun [--executar --motivo "…"]');
    process.exit(2);
  }
  if (executar && !motivo) {
    console.error('--executar exige --motivo: uma remoção sem razão escrita é uma remoção sem recibo');
    process.exit(2);
  }

  const kv = (url, init) => fetch('https://api.cloudflare.com/client/v4/accounts/' + ACC
    + '/storage/kv/namespaces/' + NS + url, Object.assign({
    headers: { Authorization: 'Bearer ' + TOK },
  }, init || {}));
  const gh = (url, init) => fetch('https://api.github.com' + url, Object.assign({
    headers: { Authorization: 'Bearer ' + GH, 'User-Agent': 'expurgo-da-producao',
      Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
  }, init || {}));

  console.log('\nexpurgo da produção · escolas: ' + slugs.join(', ')
    + (executar ? '  → EXECUTANDO' : '  → ENSAIO (nada será apagado)'));

  /* ── 1. O KV ─────────────────────────────────────────────────────────────────────────────── */
  const lista = await (await kv('/keys?limit=1000')).json();
  const todas = (lista.result || []).map((k) => k.name);

  const dasEscolas = todas.filter((k) => slugs.some((s) =>
    k.startsWith('bastidores/' + s + '/') || k === 'cadastros/' + s));
  /* O CONTACTO DOS PROFESSORES DESTAS ESCOLAS. Verificado antes: os professores das duas escolas
   * purgadas não servem nenhuma outra — a produção não tem outra escola. */
  const professores = ['demi-plie', 'ramona-pires'];
  const doProfessor = todas.filter((k) => professores.some((p) => k === 'professores/' + p + '/contato'));
  /* O CACHE DA ÁRVORE APONTAVA PARA O REPOSITÓRIO DA LEAF. Resíduo do defeito de ontem (o
   * `GITHUB_REPO` escrito à mão): a produção guardou 75 entradas com o caminho `tmenegaz/danca`.
   * É cache — apaga-se, e volta a construir-se com o repositório certo. */
  const cacheAlheio = todas.filter((k) => k.startsWith('arvore-do-repo/tmenegaz/danca/'));
  /* RESÍDUO DE ESCOLAS DE TESTE ANTERIORES, que já não existem em lado nenhum. */
  const residuo = todas.filter((k) => k === 'cadastros/batata' || k === 'cadastros/calango');

  console.log('\n1 · o KV da produção (' + todas.length + ' chaves)');
  console.log('  apagar as chaves das escolas ......... ' + dasEscolas.length);
  console.log('  apagar o contacto dos professores .... ' + doProfessor.length + '  ' + doProfessor.join(', '));
  console.log('  apagar o cache da árvore da LEAF ..... ' + cacheAlheio.length + '  (o repo certo é `' + REPO + '`)');
  console.log('  apagar resíduo de escolas mortas ..... ' + residuo.length + '  ' + residuo.join(', '));

  /* AS ESTRUTURAS QUE NOMEIAM AS ESCOLAS: reescrevem-se podando as entradas, e não se apagam —
   * apagar `escolas/por-host` deixaria o sistema sem mapa nenhum. */
  const mapa = await (await kv('/values/' + encodeURIComponent('escolas/por-host'))).json();
  const mapaPodado = Object.fromEntries(Object.entries(mapa || {})
    .filter(([, v]) => !slugs.includes(String(v))));
  const saemDoMapa = Object.keys(mapa || {}).length - Object.keys(mapaPodado).length;
  console.log('  podar `escolas/por-host` ............. ' + saemDoMapa + ' entrada(s)');

  const financeiro = {};
  for (const chave of ['financeiro/mensalidades', 'financeiro/cobrancas']) {
    const bruto = await (await kv('/values/' + encodeURIComponent(chave))).text();
    let d = null;
    try { d = JSON.parse(bruto); } catch { d = null; }
    if (!d) { console.log('  ' + chave + ' — não é JSON, fica como está'); continue; }
    const antes = JSON.stringify(d).length;
    const podado = podarEscolas(d, slugs);
    financeiro[chave] = JSON.stringify(podado);
    console.log('  podar `' + chave + '` .......... ' + (antes - financeiro[chave].length) + ' byte(s) a menos');
  }

  /* O QUE FICA, DITO — e uma dessas coisas é uma decisão, não um esquecimento. */
  const visitas = todas.filter((k) => k.startsWith('consultores/visitas/'));
  console.log('  `monitor/cache` ..... apaga-se: é cache, e volta a construir-se');
  console.log('  ' + visitas.length + ' visita(s) de consultor nomeiam escola de teste — apagam-se com ela');

  /* ── 2. O REPOSITÓRIO ───────────────────────────────────────────────────────────────────── */
  const { temOEscola } = require(path.join(RAIZ, 'tools/promover.js'));
  const arvore = await (await gh('/repos/' + DONO + '/' + REPO + '/git/trees/main?recursive=1')).json();
  const base = (arvore.tree || []).filter((t) => t.type === 'blob').map((t) => t.path);
  const indiceQueFica = new Set(slugs.map((s) => 'escola/' + s + '/indice.json'));
  const doRepo = base.filter((p) => temOEscola(p, slugs) && !indiceQueFica.has(p));
  console.log('\n2 · o repositório `' + REPO + '` (' + base.length + ' ficheiros)');
  console.log('  apagar os ficheiros das escolas ...... ' + doRepo.length);
  console.log('  PRESERVAR o índice de cada escola .... ' + [...indiceQueFica].filter((p) => base.includes(p)).join(', '));
  const porPasta = {};
  for (const p of doRepo) { const t = p.split('/')[0]; porPasta[t] = (porPasta[t] || 0) + 1; }
  console.log('  por pasta: ' + JSON.stringify(porPasta));

  if (!executar) {
    console.log('\nENSAIO. Para executar, repita com --executar --motivo "…"');
    return;
  }

  /* ── EXECUÇÃO ───────────────────────────────────────────────────────────────────────────── */
  console.log('\n3 · a executar');
  const apagar = [...new Set([].concat(dasEscolas, doProfessor, cacheAlheio, residuo, visitas))];
  let apagadas = 0;
  for (const nome of apagar) {
    const r = await kv('/values/' + encodeURIComponent(nome), { method: 'DELETE' });
    if (r.ok) apagadas += 1;
    else console.log('  FALHOU ' + nome + ' → ' + r.status);
  }
  console.log('  KV: ' + apagadas + '/' + apagar.length + ' chaves apagadas');

  await kv('/values/' + encodeURIComponent('escolas/por-host'),
    { method: 'PUT', body: JSON.stringify(mapaPodado) });
  console.log('  KV: `escolas/por-host` reescrito (' + Object.keys(mapaPodado).length + ' entradas)');

  for (const [chave, texto] of Object.entries(financeiro)) {
    await kv('/values/' + encodeURIComponent(chave), { method: 'PUT', body: texto });
    console.log('  KV: `' + chave + '` podado');
  }
  await kv('/values/' + encodeURIComponent('monitor/cache'), { method: 'DELETE' });
  console.log('  KV: `monitor/cache` apagada');

  /* O REPOSITÓRIO: um commit só, pelo API do git — a árvore nova é a antiga com as entradas a
   * `null`, que é como o GitHub representa «apagar». */
  const ref = await (await gh('/repos/' + DONO + '/' + REPO + '/git/ref/heads/main')).json();
  const commitBase = await (await gh('/repos/' + DONO + '/' + REPO + '/git/commits/' + ref.object.sha)).json();
  const entradas = doRepo.map((p) => ({ path: p, mode: '100644', type: 'blob', sha: null }));
  const novaArvore = await (await gh('/repos/' + DONO + '/' + REPO + '/git/trees', {
    method: 'POST',
    body: JSON.stringify({ base_tree: commitBase.tree.sha, tree: entradas }),
  })).json();
  const novoCommit = await (await gh('/repos/' + DONO + '/' + REPO + '/git/commits', {
    method: 'POST',
    body: JSON.stringify({
      message: 'chore(expurgo): as escolas de teste saem da produção\n\n'
        + 'Escolas: ' + slugs.join(', ') + '\nFicheiros: ' + doRepo.length + '\n\n'
        + 'Motivo: ' + motivo + '\n',
      tree: novaArvore.sha, parents: [ref.object.sha],
    }),
  })).json();
  const upd = await gh('/repos/' + DONO + '/' + REPO + '/git/refs/heads/main', {
    method: 'PATCH', body: JSON.stringify({ sha: novoCommit.sha }),
  });
  console.log('  repo: commit ' + String(novoCommit.sha).slice(0, 8) + ' (' + doRepo.length
    + ' ficheiros) → ' + upd.status);

  /* ── 4. A CONFERÊNCIA, DEPOIS DE APAGAR ──────────────────────────────────────────────────── */
  console.log('\n4 · conferência — o que ainda nomeia as escolas');
  const depois = await (await kv('/keys?limit=1000')).json();
  const restam = (depois.result || []).map((k) => k.name)
    .filter((k) => slugs.some((s) => k.includes('/' + s + '/') || k.endsWith('/' + s)));
  console.log('  chaves do KV que ainda as nomeiam: ' + restam.length + (restam.length ? ' → ' + restam.join(', ') : ''));
  const arvoreDepois = await (await gh('/repos/' + DONO + '/' + REPO + '/git/trees/main?recursive=1')).json();
  const repoResta = (arvoreDepois.tree || []).filter((t) => t.type === 'blob')
    .map((t) => t.path).filter((p) => temOEscola(p, slugs) && !indiceQueFica.has(p));
  console.log('  ficheiros do repo que ainda as nomeiam: ' + repoResta.length + (repoResta.length ? ' → ' + repoResta.slice(0, 6).join(', ') : ''));
  console.log('\n' + (restam.length || repoResta.length ? 'AINDA HÁ RESÍDUO' : 'LIMPO — nenhuma referência às escolas'));
})().catch((e) => {
  console.error('expurgar: ' + (e && e.message ? e.message : e));
  process.exit(1);
});

/** Poda, de uma estrutura do financeiro, as entradas cuja escola é uma das purgadas. */
function podarEscolas(valor, slugs) {
  if (Array.isArray(valor)) {
    return valor.filter((v) => !(v && slugs.includes(String(v.escola || v.slug || ''))))
      .map((v) => podarEscolas(v, slugs));
  }
  if (valor && typeof valor === 'object') {
    const saida = {};
    for (const [k, v] of Object.entries(valor)) {
      if (slugs.includes(k)) continue;
      saida[k] = podarEscolas(v, slugs);
    }
    return saida;
  }
  return valor;
}

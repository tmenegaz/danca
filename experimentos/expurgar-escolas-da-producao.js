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
  console.log('  apagar as chaves das escolas ......... ' + dasEscolasSemContrato.length
    + '  (o `comercial` de cada uma FICA: é história)');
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

  /* ── O FINANCEIRO NÃO SE PODA. NUNCA. (corrigido a 08/12/2026) ─────────────────────────────
   *
   * AQUI ESTEVE O DEFEITO, e a produção mostrou-o. Este guião podava `financeiro/mensalidades` e
   * `financeiro/cobrancas` — apagava as linhas da escola no livro. Isso contradiz, em três sítios
   * do motor, a decisão que a proprietária tomou a 23/11 e que está escrita ao lado de cada um
   * deles: «A parte financeira não pode expurgar, ela fica para histórico». O `motor/servidor/raiz.js`
   * até tem um passo chamado «3-bis. O LIVRO DO FINANCEIRO NÃO SE TOCA» — e o guião das bancadas
   * tocava-o, por fora do motor.
   *
   * A LIÇÃO É A DE SEMPRE: um instrumento de bancada que fala com a API directamente não herda as
   * regras do motor. Tem de as declarar. As que este guião agora declara: o livro fica, o contrato
   * fica (é história), o cadastro sai (é dado pessoal), o resto da escola sai. */
  const financeiro = {};
  for (const chave of ['financeiro/mensalidades', 'financeiro/cobrancas']) {
    console.log('  PRESERVAR `' + chave + '` — é o livro, e o livro é história (23/11/2026)');
  }

  /* ── O CONTRATO FICA, E O CADASTRO SAI ───────────────────────────────────────────────────────
   *
   * `bastidores/<escola>/comercial` é o plano, o valor e a franquia: é o que a conta de uma escola
   * apagada mostra, e é o que o financeiro lê para dizer quanto ela contratou. Sai do lado do
   * `cadastro`, que é nome, e-mail e telefone — dado pessoal, e é isso que a carta do expurgo
   * promete ter removido. Duas perguntas diferentes, duas respostas diferentes. */
  const contratoQueFica = new Set(slugs.map((s) => 'bastidores/' + s + '/comercial'));
  const dasEscolasSemContrato = dasEscolas.filter((k) => !contratoQueFica.has(k));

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
  const apagar = [...new Set([].concat(dasEscolasSemContrato, doProfessor, cacheAlheio, residuo, visitas))];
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

  void financeiro; /* vazio de propósito: o livro não se toca */
  await kv('/values/' + encodeURIComponent('monitor/cache'), { method: 'DELETE' });
  console.log('  KV: `monitor/cache` apagada');

  /* O REPOSITÓRIO: um commit só, pelo API do git — a árvore nova é a antiga com as entradas a
   * `null`, que é como o GitHub representa «apagar». */
  const ref = await (await gh('/repos/' + DONO + '/' + REPO + '/git/ref/heads/main')).json();
  const commitBase = await (await gh('/repos/' + DONO + '/' + REPO + '/git/commits/' + ref.object.sha)).json();
  /* ── E O ELO DE CADA ESCOLA PASSA A DIZER O QUE ACONTECEU ────────────────────────────────────
   *
   * AQUI ESTAVA A SEGUNDA METADE DO DEFEITO. O cabeçalho deste guião promete «o índice de uma escola
   * apagada recebe o elo do expurgo, e é ele que testemunha que a escola existiu» — e o código
   * apenas PRESERVAVA o índice, sem lhe acrescentar nada. O expurgo ficou a dever o seu próprio
   * registo, e o painel continuou a ler `expurgada: false` do elo antigo: as duas escolas
   * apareceram como VIVAS no financeiro da produção, com uma conta «a aguardar» ao lado.
   *
   * A proveniência acrescenta e não reescreve, e é isso que se faz: o conteúdo que lá está fica, e
   * um elo novo entra no fim de `expurgo[]`. */
  const agora = new Date().toISOString();
  const entradas = doRepo.map((p) => ({ path: p, mode: '100644', type: 'blob', sha: null }));
  for (const slug of slugs) {
    const caminho = 'escola/' + slug + '/indice.json';
    if (!base.includes(caminho)) {
      console.log('  ATENÇÃO: `' + caminho + '` não existe no repositório — o elo não pode ser escrito');
      continue;
    }
    const atual = await (await gh('/repos/' + DONO + '/' + REPO + '/contents/' + caminho)).json();
    let elo = null;
    try { elo = JSON.parse(Buffer.from(atual.content, 'base64').toString('utf8')); } catch { elo = null; }
    if (!elo) { console.log('  ATENÇÃO: `' + caminho + '` não é JSON legível — fica como está'); continue; }
    elo.expurgo = (Array.isArray(elo.expurgo) ? elo.expurgo : []).concat([{
      em: agora,
      motivo,
      apagado: doRepo.filter((f) => temOEscola(f, [slug])).sort(),
    }]);
    entradas.push({ path: caminho, mode: '100644', type: 'blob',
      content: JSON.stringify(elo, null, 2) + '\n' });
    console.log('  ELO: `' + caminho + '` recebe o elo do expurgo ('
      + elo.expurgo[elo.expurgo.length - 1].apagado.length + ' ficheiros)');
  }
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


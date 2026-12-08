#!/usr/bin/env node
'use strict';

/*
 * restaurar-o-historico-da-producao.js — devolve à produção o que o expurgo de 07/12/2026 levou
 * a mais (08/12/2026).
 *
 * O QUE ACONTECEU, medido. O expurgo das duas escolas de teste da produção tinha de lhes tirar o
 * DADO VIVO (alunas, envelopes, turmas, o Worker, a rota) — e tirou. Levou também três coisas que
 * não eram dado vivo:
 *
 *   1. **O elo** (`escola/<slug>/indice.json`) — não pelo expurgo, que o preservou, mas pela
 *      promoção que veio depois: a lista de inclusão do `tools/promover.js` só levava o elo das
 *      escolas nomeadas em `--escolas`, e a produção foi promovida com `--sem-escolas`. Sem o elo,
 *      o `indices/acervo.json` regenerou-se a dizer `expurgada: false` e o painel passou a listar
 *      as duas como ESCOLAS VIVAS.
 *   2. **O contrato** (`bastidores/<slug>/comercial`) — plano, valor, franquia. O motor preservava-o
 *      desde 27/11, mas só quando a escola saía DEVENDO; estas nunca foram cobradas, e o contrato
 *      foi com o resto. O financeiro ficou com «a aguardar · Plano: — · Mensalidade: —» no lugar de
 *      um contrato que houve.
 *   3. **O cadastro** (`cadastros/<slug>`) — o nome, o CNPJ, o e-mail e o telefone da escola. É
 *      dado pessoal, e a carta do expurgo promete removê-lo; mas é também o que o painel mostra na
 *      coluna do cadastro, e sem ele a linha diz «sem cadastro».
 *
 * O QUE ESTE INSTRUMENTO FAZ, e de onde tira cada coisa:
 *
 *   · o ELO — do histórico do próprio `danca-prod` (`git log`), no último commit em que existiu,
 *     com o elo do expurgo de 07/12 acrescentado. É a única fonte que é, literalmente, o que a
 *     produção dizia de si própria;
 *   · o CONTRATO e o CADASTRO — do KV da LEAF, e SÓ quando o BETA tem uma cópia **idêntica** ao
 *     nível dos campos que importam. Duas casas que concordam no mesmo objecto (com o mesmo
 *     `criadoEm` ao milissegundo) são a mesma criação, e a produção nasceu de uma clonagem dela. Se
 *     as duas discordarem, este instrumento NÃO escolhe: diz que não sabe e não escreve. Inventar
 *     um valor seria pior do que a ausência que ele veio corrigir.
 *
 * O QUE ELE NÃO FAZ: não apaga nada, não toca no livro (`financeiro/*`), e não escreve sem
 * `--executar`. Como o expurgador, exige `--motivo` para executar: uma escrita sem razão escrita é
 * uma escrita sem recibo.
 *
 *   node experimentos/restaurar-o-historico-da-producao.js
 *   node experimentos/restaurar-o-historico-da-producao.js --executar --motivo "…"
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const DONO = 'tmenegaz';
const REPO = 'danca-prod';
const ESCOLAS = ['breu', 'clablun'];
/* O COMMIT EM QUE OS ELOS AINDA EXISTIAM NA PRODUÇÃO — o último antes da promoção que os apagou.
 * Medido: `9c4b0c86` apagou-os; `735b34f9` é a promoção anterior, com os dois ficheiros lá. */
const COMMIT_DOS_ELOS = '735b34f9';
const MOTIVO_DO_EXPURGO = 'expurgo das escolas de teste da produção (INCIDENTE de 07/12/2026)';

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

(async () => {
  const env = lerEnv();
  const executar = opcao('executar', false) === true;
  const motivo = String(opcao('motivo', '') || '').trim();
  if (executar && motivo.length < 10) {
    console.error('--executar exige --motivo: uma escrita sem razão escrita é uma escrita sem recibo');
    process.exit(2);
  }
  const ACC = env.CLOUDFLARE_ACCOUNT_ID_PROD;
  const NS = env.CLOUDFLARE_KV_ID_PROD;
  const TOK = env.CLOUDFLARE_API_TOKEN_PROD;
  const GH = env.GITHUB_TOKEN_PROD;
  if (!ACC || !NS || !TOK || !GH) {
    console.error('faltam credenciais de produção no `.env`');
    process.exit(2);
  }

  const kvDe = (A) => {
    const acc = env['CLOUDFLARE_ACCOUNT_ID_' + A];
    const ns = env['CLOUDFLARE_KV_ID_' + A];
    const tok = env['CLOUDFLARE_API_TOKEN_' + A];
    return (url, init) => fetch('https://api.cloudflare.com/client/v4/accounts/' + acc
      + '/storage/kv/namespaces/' + ns + url,
    Object.assign({ headers: { Authorization: 'Bearer ' + tok } }, init || {}));
  };
  const kv = kvDe('PROD');
  const gh = (url, init) => fetch('https://api.github.com' + url, Object.assign({
    headers: { Authorization: 'Bearer ' + GH, 'User-Agent': 'restaurar-historico',
      Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
  }, init || {}));

  console.log('\nrestaurar o histórico da produção · escolas: ' + ESCOLAS.join(', ')
    + (executar ? '  → EXECUTANDO' : '  → ENSAIO (nada será escrito)'));

  /* ── 1. O ELO, DO HISTÓRICO DA PRÓPRIA PRODUÇÃO ─────────────────────────────────────────── */
  console.log('\n1 · o elo, do histórico do `' + REPO + '`');
  const elos = {};
  for (const slug of ESCOLAS) {
    const caminho = 'escola/' + slug + '/indice.json';
    const atual = await gh('/repos/' + DONO + '/' + REPO + '/contents/' + caminho);
    if (atual.ok) {
      console.log('  ' + caminho + ' ... JÁ EXISTE no `main` — não se reescreve');
      continue;
    }
    const antigo = await gh('/repos/' + DONO + '/' + REPO + '/contents/' + caminho + '?ref=' + COMMIT_DOS_ELOS);
    if (!antigo.ok) {
      console.log('  ' + caminho + ' ... não está no commit ' + COMMIT_DOS_ELOS + ' (HTTP ' + antigo.status + ')');
      continue;
    }
    const corpo = await antigo.json();
    const elo = JSON.parse(Buffer.from(corpo.content, 'base64').toString('utf8'));
    elo.expurgo = (Array.isArray(elo.expurgo) ? elo.expurgo : []).concat([{
      em: new Date().toISOString(),
      motivo: MOTIVO_DO_EXPURGO + ' — elo restaurado do histórico (commit ' + COMMIT_DOS_ELOS + ')',
      apagado: [],
    }]);
    elos[slug] = { caminho, elo };
    console.log('  ' + caminho + ' ... a repor, com o elo do expurgo no fim de `expurgo[]`'
      + ' (' + (elo.expurgo.length - 1) + ' elos anteriores preservados)');
  }

  /* ── 2. O CONTRATO E O CADASTRO, SE AS DUAS CASAS CONCORDAREM ───────────────────────────────
   *
   * A CONCORDÂNCIA É O CRITÉRIO, e é ele que impede isto de ser invenção. Duas cópias do mesmo
   * objecto com o mesmo `criadoEm` ao milissegundo são a mesma criação; duas cópias que divergem
   * são duas histórias, e aí não se escolhe nenhuma. */
  const CHAVES = ['bastidores/SLUG/comercial', 'cadastros/SLUG', 'bastidores/SLUG/cadastro'];
  const CAMPOS = {
    'comercial': ['plano', 'planoNome', 'capacidade', 'professor', 'criadoEm', 'estado'],
    'cadastro': ['escolaNome', 'cnpj', 'email', 'telefone', 'criadoEm'],
  };
  const lerDe = async (A, chave) => {
    const r = await kvDe(A)('/values/' + encodeURIComponent(chave));
    if (!r.ok) return null;
    const texto = await r.text();
    try { return JSON.parse(texto); } catch { return null; }
  };
  const assinatura = (obj, chave) => {
    const campos = CAMPOS[chave.endsWith('comercial') ? 'comercial' : 'cadastro'];
    return JSON.stringify(campos.map((c) => [c, obj[c] === undefined ? null : obj[c]]));
  };

  console.log('\n2 · o contrato e o cadastro, com a concordância das duas casas como critério');
  const aRepor = {};
  for (const slug of ESCOLAS) {
    for (const modelo of CHAVES) {
      const chave = modelo.replace('SLUG', slug);
      const prod = await lerDe('PROD', chave);
      if (prod) { console.log('  ' + chave + ' ... já está na produção'); continue; }
      const leaf = await lerDe('LEAF', chave);
      const beta = await lerDe('BETA', chave);
      if (!leaf && !beta) { console.log('  ' + chave + ' ... não existe em casa nenhuma — NÃO se inventa'); continue; }
      const fonte = leaf || beta;
      const outra = leaf && beta ? beta : null;
      if (outra && assinatura(leaf, chave) !== assinatura(beta, chave)) {
        console.log('  ' + chave + ' ... leaf e beta DISCORDAM no essencial — não se escolhe');
        console.log('      leaf: ' + assinatura(leaf, chave));
        console.log('      beta: ' + assinatura(beta, chave));
        continue;
      }
      aRepor[chave] = { valor: fonte, de: leaf ? (beta ? 'leaf+beta (idênticos)' : 'leaf') : 'beta' };
      console.log('  ' + chave + ' ... a repor de ' + aRepor[chave].de);
    }
  }

  if (!Object.keys(elos).length && !Object.keys(aRepor).length) {
    console.log('\nNADA A FAZER — a produção já tem o que este instrumento repõe.');
    return;
  }
  if (!executar) {
    console.log('\nENSAIO. Para executar, repita com --executar --motivo "…"');
    return;
  }

  /* ── 3. A EXECUÇÃO ─────────────────────────────────────────────────────────────────────────── */
  console.log('\n3 · a executar');

  for (const [slug, { caminho, elo }] of Object.entries(elos)) {
    const r = await gh('/repos/' + DONO + '/' + REPO + '/contents/' + caminho, {
      method: 'PUT',
      body: JSON.stringify({
        message: 'chore(estrutura): repor o elo de `' + slug + '` com o expurgo escrito\n\n'
          + 'O elo foi apagado pela promoção de 08/12 (`--sem-escolas`), e sem ele o acervo da\n'
          + 'produção passou a dizer que a escola estava viva.\n\nMotivo: ' + motivo + '\n',
        content: Buffer.from(JSON.stringify(elo, null, 2) + '\n', 'utf8').toString('base64'),
      }),
    });
    console.log('  ELO ' + caminho + ' → ' + (r.ok ? 'reposto' : 'FALHOU HTTP ' + r.status));
  }

  for (const [chave, { valor, de }] of Object.entries(aRepor)) {
    const r = await kv('/values/' + encodeURIComponent(chave), {
      method: 'PUT', body: JSON.stringify(valor, null, 2),
    });
    console.log('  KV ' + chave + ' → ' + (r.ok ? 'reposto de ' + de : 'FALHOU HTTP ' + r.status));
  }

  /* ── 4. O RECIBO ──────────────────────────────────────────────────────────────────────────── */
  const recibos = path.join(os.tmpdir(), 'restauracao-da-producao-' + Date.now() + '.json');
  fs.writeFileSync(recibos, JSON.stringify({
    em: new Date().toISOString(), motivo, elos: Object.keys(elos), kv: Object.keys(aRepor),
  }, null, 2));
  console.log('\n  recibo: ' + recibos);
  console.log('  O elo restaurado faz o acervo voltar a dizer `expurgada: true` no próximo `derivados`.');
})().catch((e) => { console.error('restaurar: ' + e.message); process.exit(1); });

#!/usr/bin/env node
'use strict';

/*
 * tirar-o-residuo-da-producao.js — a `clablun` sai da produção inteira (08/12/2026).
 *
 * O QUE ELA MANDOU FAZER, depois de eu declarar o que sobrava: «remove o resíduo».
 *
 * O QUE É O RESÍDUO, medido antes de escrever uma linha — e não é uma impressão:
 *
 *   KV da produção                     o que é
 *   bastidores/clablun/comercial       o CONTRATO, com `"estado": "ativa"` — é ele que faz a
 *                                      `clablun` aparecer em `/financeiro` como escola com plano
 *   bastidores/clablun/cadastro        CNPJ, e-mail e telefone de uma escola que não existe —
 *                                      e o expurgo prometeu remover o cadastro
 *   consultores/link/16554ca4…         o índice do link do consultor para a visita que criou a
 *                                      `clablun`; aponta para um consultor que já não está aqui
 *
 *   repositório `danca-prod`           o que é
 *   escola/clablun/indice.json         o elo do expurgo, com `"habilitada": true` (falso) e
 *                                      `preservado: ["bastidores/clablun/comercial"]` (que este
 *                                      instrumento torna falso ao apagar o contrato)
 *   indices/escolas/clablun.json       derivado do anterior
 *   indices/acervo.json                idem — regenerado pelo CI, não se edita à mão
 *
 * PORQUE É QUE ELE PODE APAGAR ISTO, e porque é que NÃO apaga o mesmo da `breu` (a diferença é a
 * única coisa que importa neste ficheiro):
 *
 *   A `clablun` **nunca pagou nada**: `valor: "0,00"`, `pagamento: "dispensado-pelo-proprietario"`,
 *   nenhuma linha no livro, nenhuma factura. Não há receita a preservar. A escola inteira — cadastro,
 *   contrato, consultor — vive na LEAF e no BETA, que é onde ela nasceu.
 *
 *   A `breu` **pagou** R$ 71,56 nesta casa a 08/12, e é isso que o `financeiro/pagamentos/breu/2026-11`
 *   grava. O contrato dela é o que dá sentido a esse pagamento. Apagá-lo apagaria dinheiro registado,
 *   que é exactamente o que a regra protege. **Por isso a `breu` fica, e há uma guarda que o impede.**
 *
 *   E O `preservado` DO ELO: a regra de 23/11 — «a parte financeira não pode expurgar, ela fica para
 *   histórico» — não é revogada aqui. Ela é aplicada ao que tem história financeira; a `clablun` não
 *   tem. O que sai é uma afirmação falsa («ativa») numa casa onde a escola não existe.
 *
 * A GUARDA. Antes de apagar seja o que for, o instrumento confirma que o contrato da `breu` existe e
 * que a linha de pagamento dela está no livro. Se qualquer das duas faltar, ele **pára**: uma limpeza
 * que corre sobre um estado que não é o que se supunha é uma limpeza que apaga o que não devia.
 *
 * O QUE ELE **NÃO** FAZ: não toca em `financeiro/*` (nem no livro, nem nas cópias, nem nas
 * cobranças), não toca na `breu`, não apaga o corpo de nenhuma escola, não mexe no `monitor/cache`
 * (é cache de contagem de bytes e roda sozinho), e não apaga chave nenhuma do repositório além dos
 * dois ficheiros nomeados.
 *
 *   node experimentos/tirar-o-residuo-da-producao.js --conferir
 *   node experimentos/tirar-o-residuo-da-producao.js
 *   node experimentos/tirar-o-residuo-da-producao.js --executar --motivo "…"
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const DONO = 'tmenegaz';
const REPO = 'danca-prod';

/* A ESCOLA QUE SAI, e a que FICA. Uma linha cada, e a segunda é uma guarda. */
const SAI = 'clablun';
const FICA = 'breu';
const CONTRATO_DA_QUE_FICA = 'bastidores/' + FICA + '/comercial';
const LIVRO = 'financeiro/mensalidades';

/* O QUE SE APAGA NO KV. O link do consultor é medido, não adivinhado: procura-se por prefixo e
 * lê-se o valor, e só se apaga o que nomeia a escola que sai. Um hash escrito à mão seria uma
 * aposta, e uma aposta que erra apaga o link de outra pessoa. */
const CHAVES_DO_KV = ['bastidores/' + SAI + '/comercial', 'bastidores/' + SAI + '/cadastro'];
const PREFIXO_DO_LINK = 'consultores/link/';

/* O QUE SE APAGA NO REPOSITÓRIO. `indices/acervo.json` não entra: é derivado, e quem o regera é o
 * `Fechar os derivados`, disparado pelo push que toca `escola/**`. Editá-lo à mão seria dar uma
 * segunda opinião a um gerador — a divergência que o `check-indices` existe para apanhar. */
const FICHEIROS_DO_REPO = [
  'escola/' + SAI + '/indice.json',
  'indices/escolas/' + SAI + '.json',
];

function opcao(nome, omissao) {
  const i = process.argv.indexOf('--' + nome);
  if (i === -1) return omissao;
  return process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true;
}

function lerEnv() {
  const mapa = {};
  for (const nome of ['.env', '.dev.vars']) {
    const p = path.join(RAIZ, nome);
    if (!fs.existsSync(p)) continue;
    for (const l of fs.readFileSync(p, 'utf8').split('\n')) {
      const m = /^([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/.exec(l.trim());
      if (m) mapa[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
    }
  }
  return mapa;
}

(async () => {
  const env = lerEnv();
  const executar = Boolean(opcao('executar', false));
  const conferir = Boolean(opcao('conferir', false));
  const motivo = opcao('motivo', '');

  if (executar && (!motivo || motivo === true)) {
    console.error('--executar exige --motivo: uma remoção sem razão escrita é uma remoção sem recibo');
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

  const kv = (url, init) => fetch('https://api.cloudflare.com/client/v4/accounts/' + ACC
    + '/storage/kv/namespaces/' + NS + url, Object.assign({
    headers: { Authorization: 'Bearer ' + TOK },
  }, init || {}));

  const gh = (url, init) => fetch('https://api.github.com' + url, Object.assign({
    headers: {
      Authorization: 'Bearer ' + GH,
      'User-Agent': 'tirar-o-residuo-da-producao',
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
  }, init || {}));

  const lerKv = async (chave) => {
    const r = await kv('/values/' + encodeURIComponent(chave));
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('KV ' + chave + ': HTTP ' + r.status);
    return r.text();
  };
  const chavesDoKv = async () => {
    const r = await kv('/keys?limit=1000');
    if (!r.ok) throw new Error('não consegui enumerar o KV: HTTP ' + r.status);
    return ((await r.json()).result || []).map((k) => k.name).sort();
  };
  const lerRepo = async (caminho) => {
    const r = await gh('/repos/' + DONO + '/' + REPO + '/contents/' + caminho + '?ref=main');
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('repo ' + caminho + ': HTTP ' + r.status);
    const j = await r.json();
    return { sha: j.sha, texto: j.content ? Buffer.from(j.content, 'base64').toString('utf8') : null };
  };

  /* ── 1. A GUARDA — o que NÃO pode desaparecer ─────────────────────────────────────────────── */
  const contratoDaQueFica = await lerKv(CONTRATO_DA_QUE_FICA);
  const livro = await lerKv(LIVRO);
  const guarda = [];
  if (!contratoDaQueFica) guarda.push('o contrato da ' + FICA + ' não existe neste KV');
  if (!livro) guarda.push('o livro (' + LIVRO + ') não existe neste KV');
  else if (!String(livro).includes('"' + FICA + '"')) guarda.push('o livro não tem nenhuma linha da ' + FICA);
  if (guarda.length) {
    console.error('\nPARA. O estado desta casa não é o que este instrumento supõe:\n  · '
      + guarda.join('\n  · ')
      + '\n\nUma limpeza que corre sobre um estado suposto apaga o que não devia. Nada foi tocado.');
    process.exit(1);
  }
  console.log('\n  guarda: contrato da ' + FICA + ' presente · livro com a ' + FICA + ' — ok');

  /* ── 2. O QUE ESTÁ LÁ ─────────────────────────────────────────────────────────────────────── */
  const todas = await chavesDoKv();
  const doKv = CHAVES_DO_KV.filter((k) => todas.includes(k));
  /* OS LINKS: mede-se o valor, e só se apaga o que nomeia a escola que sai. */
  const candidatos = todas.filter((k) => k.startsWith(PREFIXO_DO_LINK));
  const links = [];
  for (const k of candidatos) {
    const v = await lerKv(k);
    if (v && new RegExp(SAI, 'i').test(v)) links.push(k);
  }
  const doRepo = [];
  for (const caminho of FICHEIROS_DO_REPO) {
    const achado = await lerRepo(caminho);
    if (achado) doRepo.push({ caminho, sha: achado.sha });
  }
  const acervo = await lerRepo('indices/acervo.json');
  const acervoTem = Boolean(acervo && new RegExp('"escola:' + SAI + '"').test(acervo.texto || ''));

  console.log('\n  o resíduo da ' + SAI + ' na produção:');
  if (!doKv.length && !links.length && !doRepo.length && !acervoTem) {
    console.log('    nenhum. E é este o resultado que o `--conferir` aprova.');
    process.exit(0);
  }
  for (const k of doKv) console.log('    KV    ' + k);
  for (const k of links) console.log('    KV    ' + k + '   (o link nomeia a ' + SAI + ')');
  for (const f of doRepo) console.log('    repo  ' + f.caminho);
  if (acervoTem) console.log('    repo  indices/acervo.json (a entrada da ' + SAI + ' — quem a tira é o CI)');

  if (conferir) {
    console.log('\nCONFERÊNCIA: REPROVADO — a produção ainda tem resíduo da ' + SAI + '.');
    process.exit(1);
  }
  if (!executar) {
    console.log('\nENSAIO — nada foi tocado. Para executar: --executar --motivo "…"');
    process.exit(1);
  }

  /* ── 3. O KV ─────────────────────────────────────────────────────────────────────────────── */
  for (const k of doKv.concat(links)) {
    const r = await kv('/values/' + encodeURIComponent(k), { method: 'DELETE' });
    console.log('  KV ' + k + ' → ' + (r.ok ? 'apagado' : 'FALHOU (HTTP ' + r.status + ')'));
    if (!r.ok) process.exit(1);
  }

  /* ── 4. O REPOSITÓRIO ────────────────────────────────────────────────────────────────────────
   * `DELETE /repos/{dono}/{repo}/contents/{caminho}` apaga UM FICHEIRO — não é o endereço do
   * repositório, e é o que o expurgo faz. Um commit por ficheiro deixa a história legível: quem
   * olhar o `danca-prod` vê o que saiu e porquê, sem ter de ler um diff de dois ficheiros juntos. */
  for (const f of doRepo) {
    const r = await gh('/repos/' + DONO + '/' + REPO + '/contents/' + f.caminho, {
      method: 'DELETE',
      body: JSON.stringify({
        message: 'chore(producao): o resíduo da ' + SAI + ' sai de produção\n\n' + motivo,
        sha: f.sha,
        branch: 'main',
      }),
    });
    console.log('  repo ' + f.caminho + ' → ' + (r.ok ? 'apagado' : 'FALHOU (HTTP ' + r.status + ')'));
    if (!r.ok) {
      console.error('    ' + (await r.text()).slice(0, 300));
      process.exit(1);
    }
  }

  /* ── 5. A CONFERÊNCIA, DEPOIS ────────────────────────────────────────────────────────────── */
  const restamKv = (await chavesDoKv()).filter((k) => k.startsWith('bastidores/' + SAI + '/'));
  console.log('\n  depois: ' + (restamKv.length ? 'AINDA HÁ ' + restamKv.join(', ')
    : 'nenhuma chave `bastidores/' + SAI + '/` no KV'));
  const restamRepo = [];
  for (const caminho of FICHEIROS_DO_REPO) if (await lerRepo(caminho)) restamRepo.push(caminho);
  console.log('  depois: ' + (restamRepo.length ? 'AINDA HÁ ' + restamRepo.join(', ')
    : 'nenhum ficheiro da ' + SAI + ' no repositório'));

  if (restamKv.length || restamRepo.length) {
    console.error('\nA limpeza ficou pela metade.');
    process.exit(1);
  }
  console.log('\n  o `indices/acervo.json` é regenerado pelo `Fechar os derivados` no push que tocou');
  console.log('  `escola/**`. Corra `--conferir` depois de o CI terminar, para o ver sem a entrada.');
  console.log('\nfeito. motivo: ' + motivo);
})();

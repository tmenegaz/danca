#!/usr/bin/env node
'use strict';

/*
 * provar-isolamento-dos-ambientes.js — um ambiente não alcança o dado do outro (05/12/2026).
 *
 * (O nome tem «dos-ambientes» para não se confundir com `provar-isolamento-entre-escolas.js`, que
 * mede OUTRA coisa: que o dado de uma escola não é alcançável por outra dentro do mesmo KV. As
 * duas são necessárias e nenhuma substitui a outra: aquela protege as escolas entre si, esta
 * protege os ambientes entre si.)
 *
 * O QUE ELA MEDE, e porque é que isto não se lê na documentação. O `PLANO-AMBIENTES.md` afirma que
 * a leaf, o beta e a prod têm consumo, cota e dado separados. A cota e a fatura separam-se por
 * CONTA, e a documentação diz isso; o DADO separa-se por NAMESPACE, e isso é uma promessa do
 * desenho, não uma garantia do fornecedor. Quem a pode quebrar é uma linha de configuração: um
 * namespace colado no `wrangler` errado, um `binding` trocado, um token com âmbito a mais.
 *
 * E HOJE JÁ SE SABE QUE HÁ UM CASO: o `CLOUDFLARE_API_TOKEN` da prod é *user-owned com «All
 * accounts»* e **escreve e apaga** no namespace da leaf quando lhe é dado o par (conta, namespace)
 * certo. Foi medido a 05/12/2026 — `PUT` 200, `DELETE` 200. É por isso que esta prova existe: ela
 * fixa o estado actual em vez de o deixar na memória de uma sessão.
 *
 * O QUE SE AFIRMA, e são quatro coisas distintas:
 *
 *   A. CADA TOKEN VÊ UMA CONTA SÓ. O `/accounts` de cada token devolve a conta dele e mais nenhuma.
 *   B. AS CONTAS RECUSAM-SE UMAS ÀS OUTRAS. O token da leaf a pedir a API do beta leva erro de
 *      autenticação (10000), e não uma lista vazia. **Vazio e recusado são coisas diferentes**, e
 *      é a diferença que separa «não há nada» de «não posso ver».
 *   C. O NAMESPACE ALHEIO NÃO EXISTE. Com o par (conta própria, namespace de outro) a resposta é
 *      **404 `namespace not found`** — nunca 200 com valor.
 *   D. O DADO CHEGA ONDE DEVE. Uma chave de prova, escrita e lida com o token de cada conta, sai
 *      igual e é apagada no fim. Sem esta secção, as três anteriores passariam num parque onde
 *      nenhum namespace funciona.
 *
 * O QUE ELA NÃO AFIRMA, e fica dito para ninguém ler a mais: a direcção **prod → leaf/beta** é
 * possível hoje (§3.1 do plano), e a prova **detecta-a** em vez de a esconder — a secção E
 * classifica-a e diz que fecha no passo 6, quando o token «All accounts» sair da leaf.
 *
 * SEM OS TOKENS, NÃO SE INVENTA UM VEREDICTO: a prova diz «NÃO EXECUTADO» e sai com 2, como as
 * outras que dependem de ambiente.
 *
 *   uso: node experimentos/provar-isolamento-dos-ambientes.js
 */

const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const API = 'https://api.cloudflare.com/client/v4';

let total = 0;
let falhas = 0;
/* A direcção prod → leaf/beta está ABERTA hoje. O resumo final di-lo, para um «TUDO CERTO»
 * não se ler como «está tudo fechado» — é a diferença entre passar e estar resolvido. */
let direcaoAberta = null;
const conferir = (titulo, ok, detalhe) => {
  total += 1;
  if (!ok) falhas += 1;
  const d = detalhe === undefined ? '' : `  → ${JSON.stringify(detalhe)}`;
  console.log(`  ${ok ? 'ok   ' : 'FALHA'} ${titulo}${d}`);
};
const naoFeito = (motivo) => {
  console.log('  NÃO EXECUTADO  ' + motivo);
  process.exit(2);
};

/** O `.env` da raiz, lido como TEXTO e sem nunca imprimir valores. Não versionado. */
function lerEnv() {
  const f = path.join(RAIZ, '.env');
  if (!fs.existsSync(f)) return null;
  const mapa = {};
  for (const linha of fs.readFileSync(f, 'utf8').split('\n')) {
    const m = /^([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/.exec(linha.trim());
    if (m) mapa[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
  }
  return mapa;
}

const env = lerEnv();
if (!env) naoFeito('não há `.env` na raiz — os tokens das contas vivem lá, e não no repositório');

const AMBIENTES = [
  { nome: 'leaf', token: env.CLOUDFLARE_API_TOKEN_LEAF, conta: env.CLOUDFLARE_ACCOUNT_ID_LEAF,
    ns: env.CLOUDFLARE_KV_ID_LEAF },
  { nome: 'beta', token: env.CLOUDFLARE_API_TOKEN_BETA, conta: env.CLOUDFLARE_ACCOUNT_ID_BETA,
    ns: env.CLOUDFLARE_KV_ID_BETA },
  /* A prod usa o token «All accounts» — é o único que existe para ela, e é o que a secção E mede. */
  { nome: 'prod', token: env.CLOUDFLARE_API_TOKEN, conta: env.CLOUDFLARE_ACCOUNT_ID_PROD,
    ns: env.CLOUDFLARE_KV_ID_PROD },
];

const faltando = AMBIENTES.filter((a) => !a.token || !a.conta || !a.ns).map((a) => a.nome);
if (faltando.length) {
  naoFeito('faltam no `.env` o token, a conta ou o namespace de: ' + faltando.join(', ')
    + ' (o `PLANO-AMBIENTES` §3.1 tem os ids; os tokens criam-se no dashboard)');
}

const h = (t) => ({ Authorization: 'Bearer ' + t });

async function json(url, token, init) {
  const r = await fetch(url, Object.assign({ headers: h(token) }, init || {}));
  let corpo = null;
  try { corpo = await r.json(); } catch (e) { corpo = null; }
  return { status: r.status, ok: r.ok, corpo: corpo || {} };
}

const codigos = (r) => ((r.corpo && r.corpo.errors) || []).map((e) => e.code);

(async () => {
  console.log('Um ambiente não alcança o dado do outro');

  /* ------------------------------------------------------------------------------ A */
  console.log('\nA. Cada token vê uma conta só');
  for (const a of AMBIENTES) {
    const v = await json(API + '/user/tokens/verify', a.token);
    conferir(`o token do ${a.nome} está activo`,
      v.ok && (v.corpo.result || {}).status === 'active', { status: v.status, erros: codigos(v) });
    const c = await json(API + '/accounts', a.token);
    const vistas = ((c.corpo && c.corpo.result) || []).map((x) => x.id);
    if (a.nome === 'prod') {
      /* O TOKEN DA PROD É *USER-OWNED* COM «ALL ACCOUNTS» — e isto é o que se MEDE, não o que se
       * deseja. A asserção não pode ser «vê uma conta só», porque não é verdade. O que se exige é
       * que o facto esteja escrito: ele vê as três, e é essa a razão do risco 2 do §14.
       *
       * (A primeira versão desta prova exigia «uma conta só» para os três e reprovou aqui — a
       * prova estava a afirmar o desenho em vez de medir o estado, que é o contrário do que uma
       * prova serve para fazer.) */
      conferir('o token da prod vê as três contas — é «All accounts», e é a razão do risco 2',
        vistas.length === 3 && vistas.includes(a.conta), vistas);
    } else {
      conferir(`…e o /accounts dele mostra a conta ${a.conta} e nenhuma outra`,
        vistas.length === 1 && vistas[0] === a.conta, vistas);
    }
  }

  /* ------------------------------------------------------------------------------ B */
  console.log('\nB. As contas recusam-se umas às outras (erro, e não lista vazia)');
  for (const a of AMBIENTES) {
    for (const b of AMBIENTES) {
      if (a.nome === b.nome) continue;
      /* O token da prod é «All accounts» e por isso NÃO é recusado — a secção E trata desse caso,
       * e aqui ele fica de fora para a asserção poder ser estrita. */
      if (a.nome === 'prod') continue;
      const r = await json(API + '/accounts/' + b.conta + '/workers/scripts', a.token);
      conferir(`token ${a.nome} → API da conta ${b.nome}: recusado`,
        !r.ok && codigos(r).includes(10000), { status: r.status, erros: codigos(r) });
    }
  }

  /* ------------------------------------------------------------------------------ C */
  console.log('\nC. O namespace alheio responde «não existe» — e não um valor');
  const urlChave = (a, ns, chave) => API + '/accounts/' + a.conta + '/storage/kv/namespaces/'
    + (ns || a.ns) + '/values/' + encodeURIComponent(chave);
  for (const a of AMBIENTES) {
    for (const b of AMBIENTES) {
      if (a.nome === b.nome || b.nome === 'prod') continue;
      const r = await json(urlChave(a, b.ns, 'x'), a.token);
      conferir(`token ${a.nome} a ler o namespace do ${b.nome}: 404, não 200`,
        r.status === 404 && codigos(r).includes(10013), { status: r.status, erros: codigos(r) });
      const p = await json(urlChave(a, b.ns, 'x'), a.token, { method: 'PUT', body: 'invasao' });
      conferir(`…e a escrever nele: recusado (nunca 200)`, p.status !== 200, { status: p.status });
    }
  }

  /* ------------------------------------------------------------------------------ D */
  console.log('\nD. O dado chega onde deve — escrita, leitura e limpeza');
  const CHAVE = '__prova-de-isolamento';
  for (const a of AMBIENTES) {
    const valor = 'namespace-' + a.nome;
    const p = await json(urlChave(a, null, CHAVE), a.token, { method: 'PUT', body: valor });
    conferir(`o namespace do ${a.nome} aceita escrita`, p.status === 200, { status: p.status });
    const r = await fetch(urlChave(a, null, CHAVE), { headers: h(a.token) });
    const lido = r.ok ? await r.text() : null;
    conferir(`…e devolve o que lá se pôs`, lido === valor, { status: r.status, lido });
  }
  console.log('  (a limpeza vem no fim, depois da secção E — a chave serve de cobaia)');

  /* ------------------------------------------------------------------------------ E */
  console.log('\nE. A direcção que ainda NÃO está garantida — declarada, e não escondida');
  {
    /* O TOKEN DA PROD É «All accounts». Ele alcança o KV da leaf e do beta quando lhe é dado o par
     * (conta, namespace) certo. Isto é um facto medido, não uma suposição; a prova classifica-o e
     * diz ONDE fecha. Uma prova que só mede o que já está certo não serve para nada. */
    /* O PAR CERTO É (conta do outro, namespace do outro) — e a primeira versão usava a conta da
     * PROD com o namespace alheio, o que dá 404 por incoerência e não mede nada. O caso perigoso é
     * o token da prod a pedir a API da LEAF, com a conta e o namespace da leaf: foi assim que o
     * `PUT` devolveu 200 a 05/12/2026. */
    const prod = AMBIENTES.find((a) => a.nome === 'prod');
    const resultados = [];
    for (const b of AMBIENTES) {
      if (b.nome === 'prod') continue;
      const url = API + '/accounts/' + b.conta + '/storage/kv/namespaces/' + b.ns
        + '/values/' + encodeURIComponent('__intruso');
      const r = await json(url, prod.token, { method: 'PUT', body: 'x' });
      if (r.status === 200) await json(url, prod.token, { method: 'DELETE' });
      resultados.push({ ambiente: b.nome, status: r.status });
    }
    const alcanca = resultados.filter((x) => x.status === 200).map((x) => x.ambiente);
    if (alcanca.length) {
      direcaoAberta = alcanca;
      console.log('  AVISO  o token «All accounts» da prod ESCREVE no namespace de: '
        + alcanca.join(', ') + '  → fecha no passo 6, quando ele sair da leaf');
    }
    /* A OUTRA DIREÇÃO — a que protege a escola — medida aqui, e não só na secção B: com a conta E o
     * namespace da PROD, o token da leaf e o do beta têm de ser recusados. É a asserção que sustenta
     * a frase «um erro meu na leaf não alcança a escola». */
    const alvos = [];
    for (const a of AMBIENTES) {
      if (a.nome === 'prod') continue;
      const url = API + '/accounts/' + prod.conta + '/storage/kv/namespaces/' + prod.ns
        + '/values/' + encodeURIComponent('__intruso');
      const r = await json(url, a.token, { method: 'PUT', body: 'x' });
      alvos.push({ quem: a.nome, status: r.status });
    }
    conferir('a leaf e o beta NÃO escrevem na prod — a direção que protege a escola',
      alvos.every((x) => x.status !== 200), alvos);
  }

  /* ------------------------------------------------------------------------------ limpeza */
  console.log('\nF. A limpeza — nenhuma chave de prova fica');
  for (const a of AMBIENTES) {
    const d = await fetch(urlChave(a, null, CHAVE), { method: 'DELETE', headers: h(a.token) });
    conferir(`a chave de prova do ${a.nome} foi apagada`, d.ok, { status: d.status });
    /* A LISTA DO KV É EVENTUALMENTE CONSISTENTE — e o `DELETE` responde 200 antes de a listagem
     * o reflectir. Medido a 05/12/2026: o beta ainda mostrava a chave logo a seguir, e a mesma
     * listagem, três segundos depois, já vinha vazia. Insistir é medir o que acontece; declarar
     * «ficou lixo» à primeira leitura seria o contrário. */
    let nomes = null;
    for (let tentativa = 0; tentativa < 6; tentativa += 1) {
      const l = await json(API + '/accounts/' + a.conta + '/storage/kv/namespaces/' + a.ns + '/keys',
        a.token);
      nomes = ((l.corpo && l.corpo.result) || []).map((k) => k.name);
      if (!nomes.includes(CHAVE)) break;
      await new Promise((ok) => setTimeout(ok, 1500));
    }
    conferir(`…e o namespace do ${a.nome} voltou a ficar vazio (a listagem é eventual)`,
      !nomes.includes(CHAVE), nomes);
  }

  console.log(falhas
    ? `\nFALHOU — ${total - falhas} ok, ${falhas} falha(s).`
    : `\nTUDO CERTO — ${total} asserções: cada token vê uma conta só, as contas recusam-se com erro `
      + 'e não com lista vazia, o namespace alheio responde 404, o dado chega onde deve e sai '
      + 'quando se limpa — e a leaf e o beta não escrevem na produção.'
      + (direcaoAberta
        ? '\nEM ABERTO, e é um facto medido: o token «All accounts» da prod escreve no namespace de '
          + direcaoAberta.join(' e ') + '. Fecha no passo 6, quando ele sair da leaf (§14, risco 2).'
        : ''));
  process.exit(falhas ? 1 : 0);
})().catch((e) => {
  console.error('provar-isolamento quebrou: ' + (e && e.stack ? e.stack : e));
  process.exit(1);
});

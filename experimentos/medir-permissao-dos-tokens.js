#!/usr/bin/env node
'use strict';

/*
 * medir-permissao-dos-tokens.js — até onde cada PAT do GitHub alcança, medido por ESCRITA e não por
 * leitura.
 *
 * PORQUE ISTO EXISTE (07/12/2026). Eu medi o âmbito dos três tokens com `GET /repos/{dono}/{repo}` e
 * li o campo `permissions` — que devolveu `push: true` para os três repositórios, com os três
 * tokens. Concluí que a beta e a prod podiam escrever na leaf, escrevi-o no registo e pedi-lhe uma
 * correção que não era precisa. Estava errado, e por duas razões que se somam:
 *
 *   1. `permissions` descreve o PAPEL DA PESSOA no repositório (ela é dona dos três), e não o que o
 *      token pode fazer. Um token restrito a um repositório devolve exactamente o mesmo objecto.
 *   2. `danca` é **público**. Qualquer token — e nenhum token — lê um repositório público. Uma
 *      leitura a responder 200 não diz nada sobre autorização de escrita.
 *
 * A lição, e é a mesma família de todas as outras desta casa: **a pergunta «consigo ler?» não é a
 * pergunta «posso escrever?»**, e um campo que se chama `permissions` não é necessariamente o que
 * parece.
 *
 * A ÚNICA MEDIÇÃO QUE DECIDE é tentar escrever. Esta escreve o menos possível: um **blob solto**
 * (`POST /git/blobs`), que não cria ref, não cria commit, não dispara workflow e não aparece em
 * histórico nenhum — fica inalcançável e é recolhido pelo `gc` do GitHub. Não se cria ficheiro, não
 * se cria ramo, não se toca em `main`.
 *
 *   node experimentos/medir-permissao-dos-tokens.js
 *
 * Lê os três tokens do `.env` (nunca os imprime) e termina com código 1 se algum alcançar um
 * repositório que não é o seu. É a asserção que a §3.2 do PLANO-AMBIENTES promete.
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const DONO = 'tmenegaz';
const REPOS = ['danca', 'danca-beta', 'danca-prod'];

/* O mapa que a decisão exige: cada token só alcança o seu. */
const ESPERADO = {
  LEAF: ['danca'],
  BETA: ['danca-beta'],
  PROD: ['danca-prod'],
};

function lerEnv() {
  const mapa = {};
  const f = path.join(RAIZ, '.env');
  if (fs.existsSync(f)) {
    for (const linha of fs.readFileSync(f, 'utf8').split('\n')) {
      const m = /^([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/.exec(linha.trim());
      if (m) mapa[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
    }
  }
  /* O AMBIENTE DO PROCESSO GANHA AO FICHEIRO, e não é conveniência: é o que torna este instrumento
   * TESTÁVEL. Sem esta precedência, uma contraprova («e se o token da beta fosse o da leaf?») não
   * conseguia injectar nada — mediu-se a contraprova a dar «TUDO CERTO» com o token errado, o que é
   * exactamente o silêncio que esta casa persegue. Medido a 07/12/2026. */
  for (const [k, v] of Object.entries(process.env)) {
    if (/^GITHUB_TOKEN_[A-Z]+$/.test(k) && String(v || '').trim()) mapa[k] = String(v).trim();
  }
  return mapa;
}

/* Os dois verbos são LITERAIS, e de propósito: um helper que recebesse o verbo por parâmetro seria
 * uma «porta de método variável» ao GitHub, que o `check-sem-destruicao` obriga a declarar — e a
 * lista dele tem de estar certa nos dois sentidos. Aqui não há nada a variar: lê-se um repositório e
 * escreve-se um blob. (Nota aprendida a 07/12/2026: este guarda lê o TEXTO do ficheiro, comentários
 * incluídos, portanto nem a prosa pode citar o padrão que ele procura.) */
const cabecalhos = (tok, comCorpo) => Object.assign({
  Authorization: 'Bearer ' + tok, 'User-Agent': 'lastro-medicao',
  Accept: 'application/vnd.github+json',
}, comCorpo ? { 'Content-Type': 'application/json' } : {});

const ler = (url, tok) => fetch(url, { method: 'GET', headers: cabecalhos(tok, false) });

async function escreve(tok, repo) {
  const r = await fetch('https://api.github.com/repos/' + DONO + '/' + repo + '/git/blobs', {
    method: 'POST',
    headers: cabecalhos(tok, true),
    body: JSON.stringify({ content: 'prova-de-permissao ' + new Date().toISOString(), encoding: 'utf-8' }),
  });
  /* 201 = escreveu. 409 = o repositório está VAZIO (a autorização passou; não há onde escrever).
   * 403/404 = não alcança. Qualquer outro código é uma surpresa e conta como «não medido». */
  const diz = { 201: 'escreve', 409: 'escreve (repo vazio)', 403: 'não alcança', 404: 'não alcança' };
  return { codigo: r.status, veredicto: diz[r.status] || ('?' + r.status) };
}

(async () => {
  const env = lerEnv();
  const faltam = ['LEAF', 'BETA', 'PROD'].filter((a) => !env['GITHUB_TOKEN_' + a]);
  if (faltam.length) {
    console.log('  NÃO EXECUTADO  faltam no `.env`: ' + faltam.map((a) => 'GITHUB_TOKEN_' + a).join(', '));
    process.exit(2);
  }

  /* A ARMADILHA, mostrada antes da medição boa: a leitura diz «sim» a tudo. */
  console.log('\n0 · porque a leitura não serve (o erro de 07/12/2026)');
  const retrato = await ler('https://api.github.com/repos/' + DONO + '/danca', env.GITHUB_TOKEN_BETA);
  const corpo = await retrato.json();
  console.log('  o token da BETA a LER o repositório da leaf: HTTP ' + retrato.status
    + ' · private=' + corpo.private
    + ' · permissions.push=' + (corpo.permissions && corpo.permissions.push));
  console.log('  → um repositório público responde 200 a qualquer token, e `permissions` é o papel');
  console.log('    DA PESSOA no repositório. Nenhuma das duas coisas diz «posso escrever».');

  console.log('\n1 · a medição que decide: escrever');
  let falhas = 0;
  const tabela = {};
  for (const amb of ['LEAF', 'BETA', 'PROD']) {
    tabela[amb] = {};
    for (const repo of REPOS) {
      const r = await escreve(env['GITHUB_TOKEN_' + amb], repo);
      tabela[amb][repo] = r;
    }
  }
  const larg = Math.max(...REPOS.map((r) => r.length)) + 2;
  console.log('  ' + 'token'.padEnd(6) + REPOS.map((r) => r.padStart(larg)).join(''));
  for (const amb of ['LEAF', 'BETA', 'PROD']) {
    console.log('  ' + amb.padEnd(6)
      + REPOS.map((r) => tabela[amb][r].veredicto.padStart(larg)).join(''));
  }

  console.log('\n2 · a asserção da §3.2 — cada token só alcança o seu repositório');
  for (const amb of ['LEAF', 'BETA', 'PROD']) {
    for (const repo of REPOS) {
      const alcanca = /escreve/.test(tabela[amb][repo].veredicto);
      const devia = ESPERADO[amb].includes(repo);
      if (alcanca === devia) {
        console.log('  ok    ' + amb + ' → ' + repo + ' : ' + (devia ? 'escreve (é o dele)' : 'não alcança'));
      } else {
        falhas += 1;
        console.log('  FALHA ' + amb + ' → ' + repo + ' : '
          + (alcanca ? 'ESCREVE num repositório que não é o seu' : 'NÃO alcança o próprio repositório')
          + ' (' + tabela[amb][repo].codigo + ')');
      }
    }
  }

  const naoMedidos = [].concat(...Object.values(tabela).map((o) => Object.values(o)))
    .filter((r) => /^\?/.test(r.veredicto)).length;
  if (naoMedidos) console.log('\n  ' + naoMedidos + ' combinação(ões) com resposta inesperada — NÃO MEDIDO');

  console.log('\n' + (falhas ? falhas + ' falha(s)' : 'TUDO CERTO') + ' — e um blob solto não é um commit:'
    + ' não cria ref nem dispara workflow.');
  process.exit(falhas ? 1 : 0);
})().catch((e) => {
  console.error('medir-permissao-dos-tokens: ' + (e && e.message ? e.message : e));
  process.exit(1);
});

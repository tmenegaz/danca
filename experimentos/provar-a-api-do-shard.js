#!/usr/bin/env node
'use strict';

/*
 * provar-a-api-do-shard.js — os `/api/…` das páginas do pacote encontram a escola (11/12/2026).
 *
 * O DEFEITO, e é o que a pesquisadora viveu. No shard `lastro-teste` a árvore é
 * `publicacao/<escola>/<turma>/` servida na raiz, e a escola resolve-se pelo PRIMEIRO SEGMENTO do
 * caminho — mas as páginas estáticas do pacote chamavam a API na raiz (`/api/dados`,
 * `/api/lancadas`, `/api/receber`, `/api/linhas-de-base`). O caminho do pedido é o da ROTA, e
 * `api` não é escola nenhuma: a resolução caía em `'nada'` e o Worker respondia
 *
 *     404  não encontrado
 *
 * **antes** de olhar para a senha. Cada consumidor traduzia esse 404 à sua maneira — «não abri …
 * : não encontrado», «arquivo de dados inválido» —, e o conjunto lê-se como «a senha do professor
 * não serve». Ela limpou cache, cookies e armazenamento três vezes por causa disso.
 *
 * As duas correcções, e são independentes de propósito:
 *
 *   · A PÁGINA manda o prefixo. `data-raiz` já vinha escrito no `<html>` pelo `comAparencia`
 *     (o `nav.js` lê-o desde 10/12); o `lancamento.html` passou a lê-lo para as quatro chamadas.
 *     Determinístico: não depende de nenhum cabeçalho.
 *   · O WORKER aceita a página de onde veio o pedido (`Referer`) quando o caminho não nomeia
 *     ninguém. É a rede para as páginas antigas, em cache, e para as que ninguém tocar.
 *
 * O QUE ESTA PROVA MEDE, e a última secção é a que impede a rede de virar porta:
 *
 *   A. A REGRA — `escolaDoReferer` só devolve escola que o MAPA conhece, e ignora o que não é URL.
 *   B. O CASO REAL, em processo e com o motor de verdade (`producao.fetch`): sem `Referer`, o
 *      `/api/dados` dá **404** — o defeito, reproduzido; com `Referer`, dá **200** e resolve a
 *      escola; e `/breu/api/dados` (o prefixo no caminho) também dá **200**.
 *   C. A PÁGINA — o `lancamento.html` não tem nenhum `fetch('/api/…')` absoluto, lê o `data-raiz`
 *      e compõe as quatro chamadas com ele.
 *   D. O QUE NÃO SE ABRE — `Referer` de uma escola que o mapa não conhece continua a dar 404: a
 *      rede não transforma «qualquer página» em «qualquer escola».
 *
 *   node experimentos/provar-a-api-do-shard.js
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const mapaDeEscolas = require(path.join(RAIZ, 'motor/servidor/mapa-de-escolas.js'));
const producao = require(path.join(RAIZ, 'motor/servidor/producao.js'));

const BASE = 'https://lastro-teste.lastro-leaf.workers.dev';
const ARVORE = path.join(RAIZ, 'publicacao');
const DADOS_NO_SITE = 'breu/cortina-branca-bale-classico/'
  + 'ciclo-01-breu-cortina-branca-bale-classico-dados.json';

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

/* ═══ A. A REGRA ═══════════════════════════════════════════════════════════════════════════════ */

console.log('\nA. A regra — a página só nomeia escola que o mapa conhece');

/* O MAPA TEM A ESCOLA E NÃO TEM ESTE HOST: é o estado do shard vivo (o `/api/saude` de lá diz
 * `origem: "nada"` e `por: null`, e a página `/breu/…` abre — logo a escola está no mapa e o host
 * não). Reproduzi-lo importa: com o mapa a apontar para este host, a resolução vinha do mapa e
 * esta prova não mediria o caminho. */
const MAPA = { 'outro.exemplo.com': 'breu' };

conferir('o `Referer` de uma página da escola resolve a escola',
  mapaDeEscolas.escolaDoReferer(MAPA, BASE + '/breu/cortina-branca-bale-classico/lancamento') === 'breu');
conferir('…e também com a barra final e com query',
  mapaDeEscolas.escolaDoReferer(MAPA, BASE + '/breu/?x=1') === 'breu');
conferir('um `Referer` de escola que o mapa não conhece não resolve nada',
  mapaDeEscolas.escolaDoReferer(MAPA, BASE + '/outra/cortina-branca/lancamento') === null);
conferir('sem `Referer` não resolve nada',
  mapaDeEscolas.escolaDoReferer(MAPA, null) === null);
conferir('e o que não é URL também não',
  mapaDeEscolas.escolaDoReferer(MAPA, 'nao-e-uma-url') === null);
conferir('sem mapa não se inventa escola',
  mapaDeEscolas.escolaDoReferer(null, BASE + '/breu/x') === null);

/* ═══ B. O CASO REAL, EM PROCESSO ══════════════════════════════════════════════════════════════ */

console.log('\nB. O caso real — o motor de verdade contra a árvore publicada');

const pedidosAoAsset = [];
const envDoShard = () => ({
  ESCOLA_HABILITADA: 'sim', PACOTE_PARTILHADO: 'sim', ESCOLA_POR_CAMINHO: 'sim',
  SENHA_CRIPTO: 'x', GITHUB_TOKEN: null, AMBIENTE: 'leaf',
  PADD_KV: {
    async get(k) { return String(k).indexOf('por-host') !== -1 ? JSON.stringify(MAPA) : null; },
    async put() {}, async delete() {},
    async list() { return { keys: [], list_complete: true }; },
  },
  ASSETS: {
    async fetch(p) {
      const u = p instanceof URL ? p : new URL(p.url, 'https://assets.local');
      const rel = u.pathname.replace(/^\/+/, '');
      pedidosAoAsset.push(rel);
      let disco = path.join(ARVORE, rel);
      if (!fs.existsSync(disco)) disco = path.join(RAIZ, rel);
      if (!fs.existsSync(disco) || !fs.statSync(disco).isFile()) {
        return new Response('nao', { status: 404 });
      }
      return new Response(fs.readFileSync(disco),
        { status: 200, headers: { 'content-type': 'application/octet-stream' } });
    },
  },
});

const pedir = async (caminho, cabecalhos) => {
  const r = await producao.fetch(new Request(BASE + caminho, {
    method: 'POST',
    headers: Object.assign({ 'content-type': 'application/json' }, cabecalhos || {}),
    body: JSON.stringify({ arquivo: DADOS_NO_SITE, senha: 'A2805' }),
  }), envDoShard());
  const texto = await r.text();
  let json = null;
  try { json = JSON.parse(texto); } catch (e) { json = null; }
  return { status: r.status, texto, json };
};

(async () => {
  const semReferer = await pedir('/api/dados');
  conferir('SEM `Referer`, o `/api/dados` do shard dá 404 — o defeito, reproduzido',
    semReferer.status === 404, { status: semReferer.status, corpo: semReferer.texto.slice(0, 60) });
  conferir('…e o corpo é o `não encontrado` que ela viu',
    /não encontrado/.test(semReferer.texto));

  const comReferer = await pedir('/api/dados',
    { referer: BASE + '/breu/cortina-branca-bale-classico/lancamento' });
  conferir('COM `Referer` da página da escola, o `/api/dados` responde 200 e chega ao leitor',
    comReferer.status === 200 && comReferer.json && typeof comReferer.json.ok === 'boolean',
    { status: comReferer.status, corpo: comReferer.texto.slice(0, 90) });
  /* AQUI O QUE SE MEDE É A RESOLUÇÃO, E NÃO A LEITURA. O `env` desta prova não tem senha de
   * escola — a conferência de senha vem do registo dela no KV —, e por isso o leitor pára no
   * `senhaOk` antes de tocar no ASSETS. O que interessa é que ele FOI CHAMADO: um 404 de
   * identidade nunca chega a dizer «senha não reconhecida», porque identidade vem antes. */
  conferir('…e o leitor do Worker FOI chamado: a resposta é dele, não um 404 de identidade',
    comReferer.json && /senha não reconhecida/.test(String(comReferer.json.erro || '')),
    comReferer.json && comReferer.json.erro);
  conferir('…e não é «o pacote não tem» — o caminho do ficheiro não é o que falhou',
    !/o pacote não tem/.test(String((comReferer.json || {}).erro || '')));

  const comPrefixo = await pedir('/breu/api/dados');
  conferir('o prefixo no CAMINHO também responde 200 (é o que a página passa a mandar)',
    comPrefixo.status === 200 && comPrefixo.json && typeof comPrefixo.json.ok === 'boolean',
    { status: comPrefixo.status, corpo: comPrefixo.texto.slice(0, 90) });

  /* ═══ C. A PÁGINA ════════════════════════════════════════════════════════════════════════════ */

  console.log('\nC. A página manda o prefixo — e não depende de cabeçalho nenhum');

  const fonte = fs.readFileSync(path.join(RAIZ, 'tools/templates/lancamento.html'), 'utf8');
  const absolutas = fonte.split('\n')
    .map((l, i) => [i + 1, l])
    .filter(([, l]) => /fetch\(\s*['"`]\/api\//.test(l) || /=\s*['"]\/api\//.test(l));
  conferir('não sobrou nenhuma chamada absoluta a `/api/`', absolutas.length === 0, absolutas);

  conferir('a página lê o `data-raiz` que o servidor escreve',
    /getAttribute\('data-raiz'\)/.test(fonte));
  conferir('…e compõe as quatro chamadas com ele',
    ['/api/linhas-de-base', '/api/lancadas', '/api/dados', '/api/receber']
      .every((c) => fonte.indexOf("API('" + c + "')") !== -1),
    ['/api/linhas-de-base', '/api/lancadas', '/api/dados', '/api/receber']
      .filter((c) => fonte.indexOf("API('" + c + "')") === -1));

  /* ═══ D. O QUE NÃO SE ABRE ═══════════════════════════════════════════════════════════════════ */

  console.log('\nD. A rede não transforma qualquer página em qualquer escola');

  const outraEscola = await pedir('/api/dados', { referer: BASE + '/outra-escola/turma/lancamento' });
  conferir('`Referer` de uma escola fora do mapa continua a dar 404',
    outraEscola.status === 404, { status: outraEscola.status });

  const semPasta = await pedir('/api/dados', { referer: BASE + '/' });
  conferir('`Referer` da raiz (sem escola) continua a dar 404',
    semPasta.status === 404, { status: semPasta.status });

  console.log('');
  if (falhas) {
    console.log(`FALHOU — ${falhas} de ${n} asserções.`);
    process.exit(1);
  }
  console.log(`OK — ${n} asserções.`);
})();

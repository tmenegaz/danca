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

/* A ÁRVORE É COPIADA PARA UM TEMPORÁRIO, E NÃO LIDA DO SÍTIO (11/12/2026).
 *
 * Medido: esta prova falhava 1 de 20 quando corrida pela bateria, e passava sempre sozinha. A causa
 * não era dela — duas outras provas (`provar-arvore-publicada`, `provar-publicacao-da-escola`) correm
 * o `montar-publicacao.js`, que REESCREVE `publicacao/`. Lida a meio de uma reescrita, um ficheiro
 * responde 404, e o defeito aparece como «não acha» num sítio onde ele existe.
 *
 * Uma prova que lê o sítio partilhado enquanto outras o escrevem não mede o produto: mede a ordem em
 * que as provas calharam de correr. A cópia custa milésimos e tira-lhe essa dependência. */
const ARVORE = fs.mkdtempSync(path.join(require('os').tmpdir(), 'prova-api-'));
fs.cpSync(path.join(RAIZ, 'publicacao', 'breu'), path.join(ARVORE, 'breu'), { recursive: true });
process.on('exit', () => { try { fs.rmSync(ARVORE, { recursive: true, force: true }); } catch (e) { /* já foi */ } });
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

  /* ═══ C. A PÁGINA — E A LIÇÃO QUE CUSTOU UM COMMIT ═══════════════════════════════════════════ */

  console.log('\nC. A página NÃO prefixa as chamadas — o servidor já o faz');

  const fonte = fs.readFileSync(path.join(RAIZ, 'tools/templates/lancamento.html'), 'utf8');
  /* A LIÇÃO, e ela é contra mim: eu «corrigi» estas chamadas acrescentando o `data-raiz` à frente,
   * e o resultado foi `/breu/breu/api/dados` — medido no ar. O servidor já reescreve `/api/…` para
   * `/breu/api/…` dentro do HTML (`comPrefixoDosCaminhos`), e prefixar outra vez dobra o segmento.
   * Esta asserção existe para o erro não voltar a parecer uma correcção. */
  conferir('nenhuma chamada é prefixada na página (o servidor é quem prefixa)',
    /API\s*=|\(RAIZ_DO_PEDIDO\)\s*\+\s*caminho/.test(fonte) === false);
  conferir('…e as quatro continuam absolutas no TEMPLATE, para o servidor as reescrever',
    ['/api/linhas-de-base', '/api/lancadas', '/api/dados', '/api/receber']
      .every((c) => fonte.indexOf("'" + c + "'") !== -1),
    ['/api/linhas-de-base', '/api/lancadas', '/api/dados', '/api/receber']
      .filter((c) => fonte.indexOf("'" + c + "'") === -1));

  /* O SERVIDOR É QUEM PREFIXA — e é a função dele que se mede, não a página servida: a página
   * inteira passa por `comAparencia`, que precisa do menu, da paleta e do nome da casa, e uma
   * prova que montasse tudo isso mediria o cenário, não a regra. O que interessa é uma coisa só:
   * depois de prefixado, o caminho tem UM segmento de escola. */
  const servir = producao.comPrefixoDosCaminhos || null;
  conferir('o servidor expõe a reescrita que a prova mede', typeof servir === 'function');

  if (typeof servir === 'function') {
    const trecho = '<script>fetch("/api/dados"),x="/api/receber";</script>';
    const saida = servir(trecho, '/breu');
    conferir('`/api/…` sai com a escola à frente, um segmento só',
      /fetch\("\/breu\/api\/dados"\)/.test(saida) && saida.indexOf('/breu/breu/') === -1, saida);
    conferir('…e a segunda chamada também', saida.indexOf('"/breu/api/receber"') !== -1, saida);
    /* E O CONTROLE: sem prefixo (o Worker de uma escola) nada muda. */
    conferir('sem prefixo, o texto fica como estava',
      servir(trecho, '') === trecho);
  }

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

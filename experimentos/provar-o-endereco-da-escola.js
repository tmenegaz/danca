#!/usr/bin/env node
'use strict';

/*
 * provar-o-endereco-da-escola.js — a ligação de uma escola leva ao endereço DA CASA em que se está
 * (08/12/2026).
 *
 * O DEFEITO QUE ISTO GUARDA, medido antes de se escrever uma linha. Ela abriu a lista das vivas no
 * painel da leaf, clicou em «Clablun» e caiu num endereço que não existe:
 *
 *   «quando eu clico nos links ele tá me levando pra o link nome da escola ponto padd.com.br. […]
 *    Esses links estão quebrados, eles não existem.»
 *
 * E não existiam mesmo:
 *
 *   https://breu.padd.com.br/                                  → 404
 *   https://clablun.padd.com.br/                               → 404
 *   https://lastro-teste.lastro-leaf.workers.dev/breu/         → 200
 *   https://lastro-teste.lastro-beta.workers.dev/breu/         → 200
 *
 * A CAUSA NÃO É UM ERRO DE COMPOSIÇÃO — é a pergunta «onde esta escola vive?» ter UMA resposta no
 * código e três na realidade. A §1.1 do `PLANO-AMBIENTES` decidiu a 04/12/2026 que
 * `<escola>.padd.com.br` existe **só na produção** e que a leaf e o beta servem cada escola por
 * CAMINHO, no shard (`…/<escola>/`, com `ESCOLA_POR_CAMINHO=sim`). O plano foi cumprido no motor
 * que RESOLVE o pedido (`mapa-de-escolas.js`, provado em `provar-escola-por-caminho.js`) e nunca
 * chegou ao motor que EMITE a ligação — que continuou a compor a morada da produção nos três.
 *
 * O QUE ESTA PROVA MEDE:
 *
 *   A. QUEM DECIDE. `baseDasEscolas(env)` devolve a base do shard na leaf e no beta, e `null` na
 *      produção — e `null` também quando não há declaração nenhuma, que é o lado seguro: quem não
 *      se declara fica com o comportamento de sempre, e é a produção que o tem.
 *   B. A COMPOSIÇÃO. Com base, `<base>/<escola>/`; sem base, `<escola>.<zona>`. As barras a mais
 *      não produzem `//`.
 *   C. AS TRÊS SUPERFÍCIES QUE EMITEM A LIGAÇÃO — a lista das vivas, a das apagadas e a dos
 *      professores — mudam as três com a base, e as três voltam à forma por host sem ela. É a
 *      asserção que impede o defeito de voltar por uma delas só, que é como ele nasceu.
 *   D. AS ROTAS PASSAM A BASE. As três páginas e o `/api/escolas` — a quarta superfície, e a que
 *      uma prova de marcação não vê. Mede-se no texto da rota, porque o que se procura é a
 *      LIGAÇÃO entre quem sabe o ambiente e quem compõe o endereço.
 *
 * Sem rede: nenhuma destas medidas toca no ar. Os quatro códigos HTTP acima ficam citados como a
 * medição que abriu o caso, e não são repetidos aqui — uma prova que fala com a internet falha por
 * motivo que não é dela.
 *
 *   node experimentos/provar-o-endereco-da-escola.js
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const painel = require(path.join(RAIZ, 'motor/servidor/painel-html.js'));

/** O mapa de escolas guarda um cache por isolate (um `WeakMap`); entre dois cenários da mesma
 *  prova é preciso esquecê-lo, senão o segundo mede o mapa do primeiro. */
function mapaDeEscolasEsquecer(/* kv */) {
  const m = require(path.join(RAIZ, 'motor/servidor/mapa-de-escolas.js'));
  if (typeof m.esquecer === 'function') m.esquecer();
}

let ok = 0;
let ko = 0;
function conferir(titulo, condicao, dado) {
  if (condicao) { ok += 1; console.log('  ok    ' + titulo); return; }
  ko += 1;
  console.log('  FALHA ' + titulo + (dado === undefined ? '' : '  → ' + JSON.stringify(dado)));
}

const LEAF = { AMBIENTE: 'leaf', HOST_SHARD: 'lastro-teste.lastro-leaf.workers.dev' };
const BETA = { AMBIENTE: 'beta', HOST_SHARD: 'lastro-teste.lastro-beta.workers.dev' };
const PROD = { AMBIENTE: 'prod', HOST_SHARD: 'lastro.padd.com.br' };

const ESCOLAS = [
  { slug: 'breu', nome: 'Breu', comercial: { estado: 'ativa' }, criada_em: '2026-11-01T00:00:00Z' },
  { slug: 'clablun', nome: 'Clablun', comercial: { estado: 'ativa' }, criada_em: '2026-11-02T00:00:00Z' },
];
const PROFESSORES = [
  { slug: 'ramona-pires', nome: 'Ramona Pires', escolas: ['clablun'] },
  { slug: 'demi-plie', nome: 'Demi Plié', escolas: ['breu'] },
];

/** Os endereços de escola que uma página emite — só os que apontam para fora. */
const ligacoesDaEscola = (html) => (html.match(/href="(https?:[^"]+)"/g) || [])
  .map((m) => m.slice(6, -1))
  .filter((u) => /lastro|padd/.test(u))
  .sort();

(async () => {
  console.log('\nA. Quem decide a morada — a casa em que se está, e não a que se presume');
  {
    conferir('na leaf, a base é o shard da leaf',
      painel.baseDasEscolas(LEAF) === 'https://lastro-teste.lastro-leaf.workers.dev',
      painel.baseDasEscolas(LEAF));
    conferir('no beta, a base é o shard do beta',
      painel.baseDasEscolas(BETA) === 'https://lastro-teste.lastro-beta.workers.dev',
      painel.baseDasEscolas(BETA));
    /* A PRODUÇÃO É O CONTRA-EXEMPLO, e é ele que dá sentido aos outros dois: lá a escola é
     * servida por HOST, e passar-lhe a base do shard mandaria cada leitor para o endereço de outra
     * escola. */
    conferir('na produção, NÃO há base — lá a escola é servida por host',
      painel.baseDasEscolas(PROD) === null, painel.baseDasEscolas(PROD));
    conferir('…e um ambiente que não se declara também não inventa base',
      painel.baseDasEscolas({}) === null && painel.baseDasEscolas(null) === null
        && painel.baseDasEscolas({ HOST_SHARD: 'x' }) === null, null);
    conferir('…nem uma casa sem o endereço do shard declarado',
      painel.baseDasEscolas({ AMBIENTE: 'leaf' }) === null, null);
  }

  console.log('\nB. A composição — a barra não duplica, e a forma antiga não se perde');
  {
    conferir('com base, a escola vem no CAMINHO, e com barra final',
      painel.urlDaEscola('breu', 'https://lastro-teste.lastro-leaf.workers.dev')
        === 'https://lastro-teste.lastro-leaf.workers.dev/breu/', null);
    conferir('…e uma base que já traz barra não produz `//`',
      painel.urlDaEscola('breu', 'https://x.workers.dev/') === 'https://x.workers.dev/breu/', null);
    conferir('…e o slug vindo em maiúsculas é normalizado (o host é o identificador)',
      painel.urlDaEscola('BREU', 'https://x.workers.dev') === 'https://x.workers.dev/breu/', null);
    conferir('sem base, a forma por host é a de sempre — a produção não muda',
      painel.urlDaEscola('breu', null) === 'https://breu.padd.com.br/', painel.urlDaEscola('breu', null));
  }

  console.log('\nC. As três superfícies que emitem a ligação — as três, e não uma');
  {
    const vivas = painel.paginaDasVivas({ escolas: ESCOLAS, professores: PROFESSORES, base: painel.baseDasEscolas(LEAF) });
    const esperado = [
      'https://lastro-teste.lastro-leaf.workers.dev/breu/',
      'https://lastro-teste.lastro-leaf.workers.dev/clablun/',
    ];
    conferir('a lista das vivas liga ao endereço da leaf', JSON.stringify(ligacoesDaEscola(vivas)) === JSON.stringify(esperado), ligacoesDaEscola(vivas));
    /* A ASSERÇÃO QUE FECHA A CLASSE: não basta haver um endereço certo — o endereço ERRADO tem de
     * ter desaparecido. Um painel que emitisse os dois estaria a oferecer a ligação que não abre ao
     * lado da que abre. */
    conferir('…e não sobrou nenhum `<escola>.padd.com.br` na página',
      !/https:\/\/[a-z0-9-]+\.padd\.com\.br\//.test(vivas), null);

    const vivasProd = painel.paginaDasVivas({ escolas: ESCOLAS, professores: PROFESSORES, base: painel.baseDasEscolas(PROD) });
    conferir('a mesma lista na produção liga por HOST — o comportamento fica preservado',
      /https:\/\/breu\.padd\.com\.br\//.test(vivasProd) && /https:\/\/clablun\.padd\.com\.br\//.test(vivasProd),
      ligacoesDaEscola(vivasProd));
    conferir('…e não tem lá dentro nenhum endereço de shard',
      !/workers\.dev/.test(vivasProd), null);

    /* A LISTA DAS APAGADAS NÃO LIGA À ESCOLA, e isso é a regra e não uma omissão: o nome de uma
     * escola expurgada é texto. Uma ligação ali seria uma porta que não abre — a mesma família de
     * engano, por outra via. O que se mede é isso, e que a base não vaza para lá. */
    const apagadas = painel.paginaDasApagadas({
      escolas: [Object.assign({}, ESCOLAS[0], { expurgada: true, expurgada_em: '2026-12-01T00:00:00Z' })],
      professores: PROFESSORES, base: painel.baseDasEscolas(LEAF),
    });
    conferir('a lista das apagadas não transforma o nome numa ligação (uma porta que não abre)',
      ligacoesDaEscola(apagadas).length === 0 && /Breu/.test(apagadas), ligacoesDaEscola(apagadas));

    const professores = painel.paginaDosProfessores({
      professores: PROFESSORES, escolas: ESCOLAS, base: painel.baseDasEscolas(BETA),
    });
    const doBeta = ligacoesDaEscola(professores);
    conferir('a dos professores também — e com o endereço do BETA, que é outra base',
      doBeta.length === 2 && doBeta.every((u) => u.indexOf('https://lastro-teste.lastro-beta.workers.dev/') === 0), doBeta);
  }

  console.log('\nD. As rotas passam a base — as três páginas e o `/api/escolas`');
  {
    const raiz = fs.readFileSync(path.join(RAIZ, 'motor/servidor/raiz.js'), 'utf8');
    const quantas = (raiz.match(/base: painel\.baseDasEscolas\(env\)/g) || []).length;
    conferir('as três páginas do painel passam `base` (vivas, apagadas, professores)', quantas === 3, quantas);
    conferir('…e o `/api/escolas` compõe pela mesma função, e não por uma segunda opinião',
      /url: painel\.urlDaEscola\(e\.slug, painel\.baseDasEscolas\(env\)\)/.test(raiz), null);
    /* A SEGUNDA COMPOSIÇÃO É O DEFEITO. Aqui esteve `'https://' + dominioDaEscola.hostname(…)` na
     * rota da API enquanto a lista usava outra — duas opiniões sobre o mesmo endereço, e a que
     * fica velha é sempre a que ninguém está a olhar. */
    conferir('…e nenhuma segunda composição do endereço da escola sobrou na rota',
      !/'https:\/\/' \+ dominioDaEscola\.hostname/.test(raiz), null);
  }

  console.log('\nE. A ESCOLA QUE NASCE HOJE — o endereço que a criação devolve é o que abre');
  {
    /* A GARANTIA QUE ELA PEDIU, com as palavras dela: «quando eu criar uma outra escola de teste
     * pelo painel […] a URL dela vai ser similar a essa que você me passou? […] Eu preciso dessa
     * garantia.» A lista já estava certa; a CRIAÇÃO devolvia `null` na leaf — porque devolvia o
     * domínio próprio, que ali não existe. Medido aqui, sem criar escola nenhuma: chama-se o
     * mesmo `provisionarDentroDoShard` com um KV de memória. */
    const prov = require(path.join(RAIZ, 'motor/servidor/provisionar-escola.js'));
    const kvDeMentira = {
      _d: new Map(),
      async get(k) { return this._d.has(k) ? this._d.get(k) : null; },
      async put(k, v) { this._d.set(k, String(v)); },
      async delete(k) { this._d.delete(k); },
      async list() { return { keys: [...this._d.keys()].map((name) => ({ name })), list_complete: true }; },
    };
    const criar = (urlBase) => prov.provisionarDentroDoShard({
      escola: 'batata', nome: 'Batata', senhaAdmin: 'x', senhaProfessor: 'y',
      professorNome: 'Demi Plié', professorSlug: 'demi-plie',
      /* Sem token: `ligarDominio` recusa de imediato e é o caso da leaf — não há zona na conta,
       * e o que se mede é o que a função DEVOLVE quando o domínio próprio não existe. */
      token: null, accountId: null, zona: undefined, shardScript: 'lastro-teste',
      kv: kvDeMentira, urlBase,
    });
    const naLeaf = await criar(painel.baseDasEscolas(LEAF));
    conferir('na leaf, a escola que nasce devolve o endereço do CAMINHO — o que abre',
      naLeaf.url === 'https://lastro-teste.lastro-leaf.workers.dev/batata/', naLeaf.url);
    conferir('…e o domínio próprio continua declarado como inexistente (não se inventa)',
      naLeaf.urlPropria === null, naLeaf.urlPropria);
    const naProd = await criar(painel.baseDasEscolas(PROD));
    conferir('na produção, a criação NÃO devolve endereço de caminho (lá é por host)',
      naProd.url === null, naProd.url);

    /* E O MAPA, que é o que faz `…/batata/` RESOLVER: a resolução por caminho só aceita um
     * primeiro segmento que seja o slug de uma escola que o mapa já conhece. Se a criação não
     * escrevesse o valor no mapa, o endereço devolvido seria uma promessa por cumprir. */
    const mapa = await kvDeMentira.get('escolas/por-host');
    conferir('a criação regista a escola no mapa (é o que faz `…/batata/` resolver)',
      Boolean(mapa) && Object.values(JSON.parse(mapa)).includes('batata'), mapa);

    const resolucao = require(path.join(RAIZ, 'motor/servidor/mapa-de-escolas.js'));
    mapaDeEscolasEsquecer(kvDeMentira);
    const r = await resolucao.resolver({ PADD_KV: kvDeMentira, ESCOLA_POR_CAMINHO: 'sim' },
      'lastro-teste.lastro-leaf.workers.dev', '/batata/aulas/');
    conferir('…e o pedido por `…/batata/aulas/` resolve à escola, pelo caminho',
      r.escola === 'batata' && r.origem === 'caminho', r);
  }

  console.log('\n' + (ko ? 'FALHOU — ' + ok + ' ok, ' + ko + ' falha(s).' : 'TUDO CERTO — ' + ok + ' asserção(ões): a ligação de uma escola leva ao endereço da casa em que se está — o shard, por caminho, na leaf e no beta; o próprio, por host, na produção —, nas duas listas que ligam, na dos professores e na API; a criação devolve o endereço que abre e regista a escola no mapa; e o nome de uma escola apagada não é uma porta que não abre.'));
  process.exit(ko ? 1 : 0);
})();

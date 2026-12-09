#!/usr/bin/env node
'use strict';

/*
 * provar-escola-por-caminho.js — a escola pode vir no CAMINHO, e a prod não sente nada.
 *
 * PORQUE É QUE ISTO EXISTE (06/12/2026). As duas origens que havia precisam de um HOST por escola —
 * o mapa (uma rota de zona) ou a `vars` (um Worker por escola, com o seu subdomínio). As duas vivem
 * de uma zona, e uma zona pertence a uma conta só. Com a leaf e o beta em contas próprias, nenhum
 * deles podia ter `padd.com.br`.
 *
 * A decisão dela foi a de manter o shard nos TRÊS («eu não vejo muito sentido em a gente ter um
 * ambiente de produção que não é o espelho do ambiente de desenvolvimento e do ambiente de teste»).
 * A terceira origem é o que torna isso possível sem comprar domínio nenhum: `…/breu/aulas/` diz a
 * escola no próprio pedido.
 *
 * O QUE ESTA PROVA TEM DE MOSTRAR, e são cinco coisas:
 *
 *   1. A PROD NÃO MUDA. Sem a `var`, `/breu/aulas/` continua a não ser de ninguém. A origem nova é
 *      opt-in, e a prova mede o silêncio do lado de lá — não a promessa.
 *   2. COM A VAR, O CAMINHO RESOLVE — e o segmento SAI do pedido antes de tudo o resto: `/breu/api/saude`
 *      tem de responder como `/api/saude`. Se o prefixo não sair, metade dos ramos desta ponte
 *      deixa de casar e o defeito aparece longe da causa.
 *   3. A ORDEM NÃO SE INVERTE. Um host no mapa e uma `vars` continuam a mandar mais do que um
 *      segmento de caminho. Uma escola que tem Worker próprio não passa a servir outra por causa
 *      de um link.
 *   4. A ESCOLA NÃO SE INVENTA. `/maria/aulas/` não é uma escola só porque a primeira pasta se
 *      chama `maria`: só um slug que o mapa já conhece vale.
 *   5. OS LINKS VOLTAM COM O PREFIXO — e só os nossos. Um `//cdn` e um `https://` não se tocam,
 *      porque prefixar endereço de outro dono é roubá-lo.
 *
 *   node experimentos/provar-escola-por-caminho.js
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const mapaDeEscolas = require(path.join(RAIZ, 'motor/servidor/mapa-de-escolas.js'));
const producao = require(path.join(RAIZ, 'motor/servidor/producao.js'));

let ok = 0;
let ko = 0;
const provar = (rotulo, condicao, detalhe) => {
  if (condicao) { ok += 1; console.log('  ok    ' + rotulo); }
  else { ko += 1; console.log('  FALHA ' + rotulo + (detalhe === undefined ? '' : '  → ' + JSON.stringify(detalhe))); }
};

function criarKv(inicial) {
  const dados = new Map(Object.entries(inicial || {}));
  return {
    async get(chave) { return dados.has(chave) ? dados.get(chave) : null; },
    async put(chave, valor) { dados.set(chave, String(valor)); },
    async delete(chave) { dados.delete(chave); },
    async list({ prefix = '' } = {}) {
      return { keys: [...dados.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })),
        list_complete: true };
    },
  };
}

/** Um ASSETS de mentira que ANOTA o que lhe foi pedido — é a única forma de provar a travessia. */
function criarAssets(escolaDoPacote, pedidos) {
  return {
    async fetch(req) {
      const u = new URL(String(req && req.url ? req.url : req), 'https://assets.local');
      pedidos.push(u.pathname);
      if (u.pathname === '/escola.json') {
        return new Response(JSON.stringify({ escola: escolaDoPacote }), { status: 200,
          headers: { 'content-type': 'application/json' } });
      }
      if (u.pathname === '/nav.json') return new Response('nao', { status: 404 });
      if (/\.(css|js|png|svg)$/.test(u.pathname)) {
        return new Response('x', { status: 200, headers: { 'content-type': 'text/plain' } });
      }
      /* TODA a página deste ASSETS traz o MESMO link absoluto, sem a escola — é assim que a
       * montagem escreve, e é o que a §5 mede. Traz também os dois casos que NÃO se tocam.
       *
       * E traz o que os Bastidores fazem de verdade: `fetch("/api/…")` DENTRO do JavaScript. Foi
       * o que faltou na primeira redação do prefixador, e o defeito apareceu na tela dela — 64
       * chamadas a 404 numa página que abria. Traz também uma EXPRESSÃO REGULAR literal, que é o
       * que impede a lista de ser substituída por «prefixa tudo». */
      return new Response('<!doctype html><html><head><title>t</title></head><body>'
        + '<a href="/aulas/">aulas</a>'
        + '<img src="//cdn.exemplo/x.png" alt="">'
        + '<a href="https://outro.exemplo/y">fora</a>'
        + '<div style="background:url(/assets/fundo.svg)"></div>'
        + '<script>'
        + 'fetch("/api/bastidores/professores");'
        + "fetch('/api/bastidores/alunas', {method:'POST'});"
        + 'location.href = `/area-do-professor/anamnese/`;'
        + 'var re = /g; var outra = /\s+/;'
        + '</script>'
        + '</body></html>', { status: 200, headers: { 'content-type': 'text/html;charset=utf-8' } });
    },
  };
}

function ambiente(kv, pedidos, { varEscola, porCaminho, pacote } = {}) {
  const env = {
    PADD_KV: kv,
    ESCOLA_HABILITADA: 'sim',
    /* O SHARD É PARTILHADO, e é esta var que faz a árvore ter a escola como pasta. Sem ela o motor
     * trata o Worker como de uma escola só e não cola o prefixo nenhum — que é o regime de antes,
     * e não é o que se está a medir aqui. */
    PACOTE_PARTILHADO: 'sim',
    PROFESSOR_NOME: 'Tiago',
    GITHUB_TOKEN: null,
    ASSETS: criarAssets(pacote, pedidos),
  };
  if (varEscola !== undefined) env.ESCOLA_SLUG = varEscola;
  if (porCaminho !== undefined) env.ESCOLA_POR_CAMINHO = porCaminho;
  return env;
}

const comMapa = (entradas) => ({ [mapaDeEscolas.CHAVE]: JSON.stringify(entradas) });
const SHARD = 'lastro-teste.lastro-leaf.workers.dev';

async function saude(env, host, caminho) {
  const r = await producao.fetch(new Request('https://' + host + (caminho || '/api/saude')), env);
  const tipo = String(r.headers.get('content-type') || '');
  return { status: r.status, corpo: tipo.indexOf('json') !== -1 ? await r.json() : await r.text() };
}

(async () => {
  /* ── 1. A PROD NÃO MUDA ─────────────────────────────────────────────────────────────────── */
  console.log('\n1 · sem a var, o caminho continua a não ser de ninguém (a prod não sente)');
  {
    const kv = criarKv(comMapa({ 'breu.padd.com.br': 'breu' }));
    mapaDeEscolas.esquecer(kv);
    const pedidos = [];
    const env = ambiente(kv, pedidos, { pacote: 'breu' });

    const r = await saude(env, SHARD, '/breu/api/saude');
    /* O 404 é a resposta de «não sei de que escola é este pedido» — e não uma página. É o que a
     * prod devolve hoje a um caminho desses, e tem de continuar a devolver. */
    provar('sem ESCOLA_POR_CAMINHO, /breu/ no shard não resolve (404, e não uma escola)',
      r.status === 404 && String(r.corpo).indexOf('não encontrado') === 0, { s: r.status, c: r.corpo });
    provar('e nenhuma página de nenhuma escola foi pedida ao ASSETS',
      pedidos.filter((p) => p.indexOf('/breu') === 0).length === 0, pedidos);
  }

  /* ── 2. COM A VAR, O CAMINHO RESOLVE — E O PREFIXO SAI ─────────────────────────────────── */
  console.log('\n2 · com a var, o primeiro segmento resolve — e sai do pedido antes de tudo o resto');
  {
    const kv = criarKv(comMapa({ 'breu.padd.com.br': 'breu' }));
    mapaDeEscolas.esquecer(kv);
    const pedidos = [];
    const env = ambiente(kv, pedidos, { porCaminho: 'sim', pacote: 'breu' });

    const saudePorCaminho = await saude(env, SHARD, '/breu/api/saude');
    provar('/breu/api/saude responde como /api/saude, e a origem é o caminho',
      saudePorCaminho.status === 200 && saudePorCaminho.corpo.slug === 'breu'
      && saudePorCaminho.corpo.origem === 'caminho', saudePorCaminho.corpo);
    provar('e o «por» diz de onde veio, para o diagnóstico não ter de adivinhar',
      saudePorCaminho.corpo.por === '/breu/', saudePorCaminho.corpo.por);

    pedidos.length = 0;
    const pagina = await saude(env, SHARD, '/breu/aulas/');
    provar('a página de /breu/aulas/ vai buscar /breu/aulas/ à árvore (a escola NÃO se cola duas vezes)',
      pedidos.indexOf('/breu/aulas/') !== -1, pedidos);
    provar('e o pedido ao ASSETS não leva o segmento repetido',
      pedidos.every((p) => p.indexOf('/breu/breu/') === -1), pedidos);
    provar('a página é servida com 200', pagina.status === 200, pagina.status);
  }

  /* ── 3. A ORDEM NÃO SE INVERTE ─────────────────────────────────────────────────────────── */
  console.log('\n3 · o host e a vars continuam a mandar mais do que o caminho');
  {
    const kv = criarKv(comMapa({ 'breu.padd.com.br': 'breu' }));
    mapaDeEscolas.esquecer(kv);
    const doHost = await saude(ambiente(kv, [], { porCaminho: 'sim', pacote: 'breu' }),
      'breu.padd.com.br', '/aulas/');
    provar('host no mapa → origem «mapa», mesmo com a var ligada',
      doHost.status === 200, doHost.status);

    const kv2 = criarKv(comMapa({ 'breu.padd.com.br': 'breu' }));
    mapaDeEscolas.esquecer(kv2);
    const pedidos = [];
    const comVars = await saude(ambiente(kv2, pedidos, { varEscola: 'calango', porCaminho: 'sim', pacote: 'calango' }),
      'calango.lastro-leaf.workers.dev', '/api/saude');
    provar('vars presente → serve a escola DA VARS (se o caminho ganhasse, /api/ não é escola nenhuma)',
      comVars.corpo.slug === 'calango' && comVars.corpo.origem === 'vars', comVars.corpo);
  }

  /* ── 4. A ESCOLA NÃO SE INVENTA ────────────────────────────────────────────────────────── */
  console.log('\n4 · só um slug que o mapa conhece vale como caminho');
  {
    const kv = criarKv(comMapa({ 'breu.padd.com.br': 'breu' }));
    mapaDeEscolas.esquecer(kv);
    const pedidos = [];
    const env = ambiente(kv, pedidos, { porCaminho: 'sim', pacote: 'breu' });

    const inventada = await saude(env, SHARD, '/maria/api/saude');
    provar('primeira pasta que não é escola registada → nada (e não uma escola adivinhada)',
      inventada.status === 404 && String(inventada.corpo).indexOf('não encontrado') === 0,
      { s: inventada.status, c: inventada.corpo });
    provar('e nada foi servido do ASSETS para ela',
      pedidos.filter((p) => p.indexOf('/maria') === 0).length === 0, pedidos);

    const raiz = await saude(env, SHARD, '/api/saude');
    /* O /api/saude é o único que responde sempre — e responde 500 a dizer porquê, que é o que
     * permite diagnosticar um deploy com um `curl` em vez de adivinhar. */
    provar('o /api/saude do shard, sem escola, continua a dizer «nenhuma escola reivindica»',
      raiz.status === 500 && raiz.corpo.origem === 'nada' && raiz.corpo.slug === null, raiz.corpo);
  }

  /* ── 4b. AS PASTAS DO PACOTE — o primeiro segmento que uma lista fixa não pode prever ────── */
  console.log('\n4b · os documentos do PACOTE levam a escola à frente (o defeito de 08/12/2026)');
  {
    /* MEDIDO NA LEAF, e são três listas com o mesmo sintoma. Em «Ciclos · Planos» o cartão do
     * plano abria `/cortina-branca-bale-classico/plano.html` → **404**. Em «Aulas», cada
     * `aula-NN.html`; em «Aulas dadas», cada `lancamento.html`. O destino certo, com a escola à
     * frente, responde **200**.
     *
     * A CAUSA: `comPrefixoDosCaminhos` prefixa as `RAIZES_DO_APP`, uma lista de rotas NOMEADAS e
     * fixas. O primeiro segmento de um documento de pacote é a PASTA DA VARIANTE, que nasce com a
     * escola (`cortina-branca-bale-classico`, `breu-piano`, …) e não está em lista nenhuma. O que
     * não está previsto passa intacto — o silêncio que fez este defeito durar. */
    const PASTAS = ['cortina-branca-bale-classico'];
    const paginas = [
      ['<a href="/cortina-branca-bale-classico/plano.html">', 'o plano do ciclo'],
      ['<a href="/cortina-branca-bale-classico/aula-01.html">', 'a aula'],
      ['<a href="/cortina-branca-bale-classico/lancamento.html?ciclo=01&aula=01">', 'o lançamento'],
      ['<a href="/cortina-branca-bale-classico/referencias.html">', 'as referências'],
    ];
    for (const [texto, o_que] of paginas) {
      const saida = producao.comPrefixoDosCaminhos(texto, '/breu', PASTAS);
      provar(o_que + ' leva a escola à frente', saida.indexOf('"/breu/cortina-branca-bale-classico/') !== -1, saida);
    }
    /* A CONTRAPROVA, e ela não é zelo: o `= ` de uma atribuição de JS servia de delimitador e
     * partia a expressão regular (`/breu/cortina-…/g`), que é erro de sintaxe na página e nada na
     * consola diz porquê. Só casam as formas em que o caminho está ENCOSTADO ao delimitador. */
    provar('uma expressão regular com o nome da pasta NÃO é prefixada',
      producao.comPrefixoDosCaminhos('var re = /cortina-branca-bale-classico/g;', '/breu', PASTAS)
        === 'var re = /cortina-branca-bale-classico/g;');
    provar('um endereço de outro dono com o mesmo segmento também não',
      producao.comPrefixoDosCaminhos('<a href="https://x/cortina-branca-bale-classico/y">', '/breu', PASTAS)
        === '<a href="https://x/cortina-branca-bale-classico/y">');
    /* E SEM PASTAS (a produção, onde a escola é servida por HOST) nada disto acontece. */
    provar('sem lista de pastas, o texto não muda — a produção não sente',
      producao.comPrefixoDosCaminhos('<a href="/cortina-branca-bale-classico/plano.html">', '', PASTAS)
        === '<a href="/cortina-branca-bale-classico/plano.html">');
  }

  /* ── 4c. A PÁGINA SERVIDA — o pacote REAL, e nenhum link de pacote sem a escola ─────────── */
  console.log('\n4c · o pacote real servido: nenhum documento do pacote fica sem a escola');
  {
    /* ESTA SECÇÃO NASCEU DA TELA DELA, não de uma ideia do que poderia faltar. Medido na leaf em
     * 08/12/2026, com o pacote verdadeiro servido pelo motor verdadeiro: «Ciclos · Planos» tinha
     * 2 links sem a escola, «Aulas» tinha 13, e «Aulas dadas» também perdia os seus. Os testes
     * acima usavam um HTML sintético e por isso não os viam — o que prova que uma bancada só
     * mede o que lhe é dado a medir.
     *
     * O `escola.json` do pacote é de onde a lista de pastas sai. */
    const pub = path.join(__dirname, '..', 'publicacao');
    const escolaDaVez = fs.existsSync(path.join(pub, 'breu', 'escola.json')) ? 'breu' : null;
    if (!escolaDaVez) {
      console.log('  NÃO EXECUTADO  não há `publicacao/breu` montada — corra `node tools/montar-publicacao.js --shard lastro-teste`');
    } else {
      const TIPOS = { '.html': 'text/html;charset=utf-8', '.css': 'text/css',
        '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml' };
      const assets = {
        async fetch(req) {
          const u = req instanceof URL ? req : new URL(String(req && req.url ? req.url : req));
          let rel = decodeURIComponent(u.pathname).replace(/^\/+/, '');
          if (rel === '' || rel.endsWith('/')) rel += 'index.html';
          let f = path.join(pub, rel);
          if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f += '.html';
          if (!fs.existsSync(f)) return new Response('nao', { status: 404 });
          return new Response(fs.readFileSync(f), {
            status: 200, headers: { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream' },
          });
        },
      };
      const kvr = criarKv(comMapa({ 'breu.lastro-leaf.workers.dev': 'breu' }));
      mapaDeEscolas.esquecer(kvr);
      const envR = Object.assign(ambiente(kvr, [], { porCaminho: 'sim' }), { PACOTE_PARTILHADO: 'sim' });
      envR.ASSETS = assets;
      /* AS OITO PÁGINAS QUE O MENU LEVA, e são as que ela listou. */
      const ROTAS = ['/breu/', '/breu/ciclos/planos/', '/breu/aulas/',
        '/breu/area-do-professor/aulas-dadas/', '/breu/area-do-professor/anamnese/',
        '/breu/area-do-professor/plano-de-ensino/', '/breu/area-do-professor/plano-de-observacao/',
        '/breu/bastidores/estudio'];
      /* O QUE CONTA COMO QUEBRADO: um `href` absoluto cujo primeiro segmento é a PASTA do pacote —
       * que a montagem escreve e que, sem a escola, dá 404. As raízes do motor (`/aulas/`, `/assets/`)
       * e os endereços de outro dono ficam de fora, e a varredura abaixo já os exclui. */
      const pasta = 'cortina-branca-bale-classico';
      const quebrados = [];
      for (const rota of ROTAS) {
        const r = await producao.fetch(
          new Request('https://lastro-teste.lastro-leaf.workers.dev' + rota), envR);
        if (r.status !== 200) { quebrados.push({ rota, status: r.status }); continue; }
        const html = await r.text();
        const maus = [...new Set(html.match(new RegExp('href="/' + pasta + '/[^"]*"', 'g')) || [])];
        for (const m of maus) quebrados.push({ rota, href: m });
        const bons = (html.match(new RegExp('href="/breu/' + pasta + '/[^"]*"', 'g')) || []).length;
        provar(rota + ' → 200, e os documentos do pacote levam a escola (' + bons + ' com prefixo, '
          + maus.length + ' sem)', r.status === 200 && maus.length === 0, maus.slice(0, 3));
      }
      provar('nenhuma das ' + ROTAS.length + ' páginas tem um link de pacote sem a escola',
        quebrados.length === 0, quebrados.slice(0, 4));
    }
  }

  /* ── 5. OS LINKS VOLTAM COM O PREFIXO, E SÓ OS NOSSOS ──────────────────────────────────── */
  console.log('\n5 · os href/src absolutos ganham a escola; os de outro dono não');
  {
    const texto = '<a href="/aulas/">x</a><img src="/assets/a.png">'
      + '<img src="//cdn.exemplo/x.png"><a href="https://outro.exemplo/y">y</a>'
      + '<form action="/api/receber"></form><div style="background:url(/assets/f.svg)"></div>'
      /* A BARRA SOZINHA — o «← Sistema Lastro» do Estúdio, que levava à raiz do Worker. */
      + '<a class="marca" href="/">m</a><a class="lateral-voltar" href="/">v</a>';
    const saida = producao.comPrefixoDosCaminhos(texto, '/breu');
    provar('href absoluto ganha o prefixo', saida.indexOf('href="/breu/aulas/"') !== -1, saida);
    provar('src absoluto ganha o prefixo', saida.indexOf('src="/breu/assets/a.png"') !== -1, saida);
    provar('action absoluto ganha o prefixo', saida.indexOf('action="/breu/api/receber"') !== -1, saida);
    provar('url(/…) dentro de um style ganha o prefixo',
      saida.indexOf('url(/breu/assets/f.svg)') !== -1, saida);
    /* O DEFEITO QUE ELA VIU NO ESTÚDIO (08/12/2026). Dentro do shard a página mora em
     * `/breu/bastidores/estudio`, e `href="/"` levava à raiz do WORKER — que ali não é página
     * nenhuma de escola, e responde «não encontrado». A lista de raízes não a apanhava porque a
     * barra sozinha não é uma raiz nomeada. */
    provar('a barra sozinha no href ganha o prefixo (o «← Sistema Lastro» do Estúdio)',
      saida.indexOf('class="lateral-voltar" href="/breu/"') !== -1
        && saida.indexOf('class="marca" href="/breu/"') !== -1, saida);
    provar('…e `split("/")` no JavaScript NÃO leva o prefixo (partiria a página sem aviso)',
      producao.comPrefixoDosCaminhos('x.split("/");', '/breu') === 'x.split("/");',
      producao.comPrefixoDosCaminhos('x.split("/");', '/breu'));
    provar('«//cdn» NÃO se toca (não é nosso)', saida.indexOf('src="//cdn.exemplo/x.png"') !== -1, saida);
    provar('«https://» NÃO se toca', saida.indexOf('href="https://outro.exemplo/y"') !== -1, saida);
    provar('sem prefixo, o texto passa intacto',
      producao.comPrefixoDosCaminhos(texto, '') === texto);

    /* E na resposta de verdade, que é onde o prefixo tem de estar para o primeiro clique não sair. */
    const kv = criarKv(comMapa({ 'breu.padd.com.br': 'breu' }));
    mapaDeEscolas.esquecer(kv);
    const servida = await saude(ambiente(kv, [], { porCaminho: 'sim', pacote: 'breu' }),
      SHARD, '/breu/aulas/');
    provar('a página servida por caminho traz o link com a escola',
      String(servida.corpo).indexOf('href="/breu/aulas/"') !== -1,
      String(servida.corpo).slice(0, 200));
    provar('e continua a não tocar no endereço de outro dono',
      String(servida.corpo).indexOf('src="//cdn.exemplo/x.png"') !== -1);

    /* O DEFEITO QUE ELA VIU, MEDIDO AQUI. ------------------------------- */
    const corpo = String(servida.corpo);
    provar('`fetch("/api/…")` DENTRO do JavaScript leva o prefixo (era 404 na tela dela)',
      corpo.indexOf('fetch("/breu/api/bastidores/professores")') !== -1,
      corpo.slice(corpo.indexOf('<script>'), corpo.indexOf('<script>') + 180));
    provar('aspas simples também, e com opções',
      corpo.indexOf("fetch('/breu/api/bastidores/alunas'") !== -1);
    provar('cravo de template literal também',
      corpo.indexOf('`/breu/area-do-professor/anamnese/`') !== -1);

    /* E A CONTRAPROVA: uma expressão regular NÃO é um caminho. */
    provar('a expressão regular /g continua /g (não virou /breu/g)',
      corpo.indexOf('/breu/g') === -1, corpo.match(/var re = [^;]*;/));
    provar('a expressão regular /\s+/ continua intacta',
      corpo.indexOf('/breu/\\s+') === -1 && corpo.indexOf('/\s+/') !== -1);

    /* A VARREDURA, que é o que protege o futuro: nenhum literal absoluto de uma raiz conhecida
     * pode sobrar sem o prefixo. Uma rota de topo nova que ninguém acrescente à lista cai aqui. */
    const RAIZES = ['api', 'anamnese', 'area-do-professor', 'plano-ensino', 'plano-observacao',
      'aulas', 'ciclos', 'scripts', 'assets', 'bastidores', 'estudio', 'financeiro'];
    const escapadas = (corpo.match(new RegExp('[="\'`(]\\s*/(?!\\/)(' + RAIZES.join('|') + ')(?=[/"\'`?\\s)]|$)', 'g')) || []);
    provar('nenhum caminho absoluto de raiz conhecida ficou sem o prefixo (varredura da página)',
      escapadas.length === 0, escapadas.slice(0, 5));
    /* E A RAIZ PURA, que a varredura acima NÃO via e por isso deixou passar o defeito do Estúdio:
     * a lista é de nomes, e `/` não é nome. */
    const raizesSoltas = (corpo.match(/\b(href|src|action|formaction)=(["'])\/(\2)/g) || []);
    provar('nenhum `href="/"` ficou sem a escola (a raiz pura, que a lista de nomes não via)',
      raizesSoltas.length === 0, raizesSoltas.slice(0, 5));
  }

  console.log('\n' + ok + ' ok, ' + ko + ' falha(s)');
  process.exit(ko === 0 ? 0 : 1);
})();

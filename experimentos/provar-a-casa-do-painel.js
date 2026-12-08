#!/usr/bin/env node
'use strict';

/*
 * provar-a-casa-do-painel.js — o painel diz em que ambiente está, e não inventa nenhum.
 *
 * O DEFEITO QUE ISTO PRENDE (07/12/2026). O painel é o MESMO código nos três ambientes, e era o
 * mesmo HTML **byte a byte** — medido: 134 537 bytes idênticos na leaf, no beta e na produção.
 * Nada no ecrã dizia onde se estava. Quem abre três separadores edita naquele que acha que é a
 * leaf e está no da produção, e não há aviso nenhum: é a mesma classe de engano que o
 * `por: "host"` resolveu para as escolas.
 *
 * AS TRÊS COISAS QUE SE MEDEM, e cada uma falha de uma maneira diferente:
 *
 *   1. O DISTINTIVO SAI, e diz a casa certa. Vem da `var` do Worker.
 *   2. SEM A `var`, NÃO SAI NADA. Uma casa inventada é pior do que casa nenhuma: um distintivo a
 *      dizer «Leaf» num Worker de produção mente com toda a confiança. E um valor desconhecido
 *      (`staging`) também não é aceito.
 *   3. A PÁGINA PÚBLICA NÃO O LEVA. Quem a abre não tem de saber em que ambiente o sistema corre;
 *      dizê-lo ali é informação da casa dada a quem passa.
 *
 * E a peça é da folha: `.casa` está em `tools/templates/ciclo.css`, com as três cores em papéis
 * (`--casa-leaf`, `--casa-beta`, `--casa-prod`) — nenhum consumidor declara um hex.
 *
 *   node experimentos/provar-a-casa-do-painel.js
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const raiz = require(path.join(RAIZ, 'motor/servidor/raiz.js'));

let ok = 0;
let ko = 0;
let naoExecutado = 0;
const provar = (rotulo, condicao, detalhe) => {
  if (condicao) { ok += 1; console.log('  ok    ' + rotulo); }
  else {
    ko += 1;
    console.log('  FALHA ' + rotulo + (detalhe === undefined ? '' : '  → '
      + JSON.stringify(detalhe).slice(0, 240)));
  }
};

/* O `ASSETS` falso devolve a página do painel, como o verdadeiro. O HTML é mínimo de propósito: o
 * que se mede é onde o distintivo entra, não a página inteira. */
const PAGINA = '<!doctype html><html><body>'
  + '<span class="topo-marca">logomarca</span><h1>Sistema Lastro</h1>'
  + '</body></html>';

function envCom(extra) {
  return Object.assign({
    SENHA_RAIZ: 'segredo',
    ASSETS: {
      fetch: async () => new Response(PAGINA, {
        status: 200, headers: { 'Content-Type': 'text/html;charset=utf-8' },
      }),
    },
  }, extra || {});
}

const autorizacao = {
  Authorization: 'Basic ' + Buffer.from('tmenegaz:segredo').toString('base64'),
};

async function pedirPagina(env, host) {
  const r = await raiz.fetch(new Request('https://' + (host || 'danca.lastro-leaf.workers.dev') + '/',
    { headers: autorizacao }), env);
  return r.text();
}

(async () => {
  console.log('\n1 · o distintivo sai, com a casa certa');
  for (const casa of ['leaf', 'beta', 'prod']) {
    const html = await pedirPagina(envCom({ AMBIENTE: casa }));
    provar('AMBIENTE=' + casa + ' → distintivo data-casa="' + casa + '"',
      html.indexOf('data-casa="' + casa + '"') !== -1,
      (html.match(/<span class="casa"[^>]*>/) || [])[0]);
  }

  console.log('\n2 · o distintivo vem ANTES da logomarca');
  {
    const html = await pedirPagina(envCom({ AMBIENTE: 'beta' }));
    const iCasa = html.indexOf('class="casa"');
    const iMarca = html.indexOf('class="topo-marca"');
    provar('a casa está antes da marca', iCasa !== -1 && iMarca !== -1 && iCasa < iMarca,
      { iCasa, iMarca });
  }

  console.log('\n3 · sem a `var`, ou com um valor que não é casa, NÃO SE INVENTA NADA');
  for (const [rotulo, env] of [
    ['sem AMBIENTE', envCom({})],
    ['AMBIENTE vazio', envCom({ AMBIENTE: '' })],
    ['AMBIENTE desconhecido (staging)', envCom({ AMBIENTE: 'staging' })],
  ]) {
    const html = await pedirPagina(env);
    provar(rotulo + ' → nenhuma casa desenhada', html.indexOf('class="casa"') === -1,
      (html.match(/<span class="casa"[^>]*>/) || [])[0] || '(nenhuma)');
  }

  console.log('\n4 · a página pública não leva o distintivo');
  {
    /* O modo público é o mesmo `servirAPagina` com outro `modo`. O host público é o que o decide —
     * e a asserção é que a casa lá não aparece, mesmo com a `var` certa. */
    const html = await pedirPagina(envCom({ AMBIENTE: 'prod' }), 'lastro.padd.com.br');
    provar('no endereço público a casa não aparece', html.indexOf('class="casa"') === -1,
      (html.match(/<span class="casa"[^>]*>/) || [])[0] || '(nenhuma)');
  }

  console.log('\n5 · a peça é da folha, e fala por papel');
  {
    const folha = fs.readFileSync(path.join(RAIZ, 'tools/templates/ciclo.css'), 'utf8');
    provar('a folha desenha `.casa`', /^\.casa \{/m.test(folha));
    for (const casa of ['leaf', 'beta', 'prod']) {
      provar('e tem o seletor da casa ' + casa,
        new RegExp('\\.casa\\[data-casa="' + casa + '"\\]').test(folha));
    }
    provar('as três cores são papéis, não hex soltos no componente',
      /--casa-leaf:|--casa-beta:|--casa-prod:/.test(folha));
  }

  console.log('\n6 · os três configs declaram a casa, e o promotor troca-a');
  {
    const conf = fs.readFileSync(path.join(RAIZ, 'wrangler.danca.jsonc'), 'utf8');
    provar('o `wrangler.danca.jsonc` declara `AMBIENTE`', /"AMBIENTE":\s*"[a-z]+"/.test(conf));
    const { ajustarConfiguracao } = require(path.join(RAIZ, 'tools/promover.js'));
    const base = conf.replace(/"CLOUDFLARE_ACCOUNT_ID":\s*"[0-9a-f]{32}"/,
      '"CLOUDFLARE_ACCOUNT_ID": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"');
    const factos = {
      kvLeaf: (/"id":\s*"([0-9a-f]{32})"/.exec(conf) || [])[1],
      kvBeta: 'b'.repeat(32), kvProd: 'c'.repeat(32), subdominioBeta: 'lastro-beta',
      contaLeaf: 'a'.repeat(32), contaBeta: 'b'.repeat(32), contaProd: 'c'.repeat(32),
    };
    for (const alvo of ['beta', 'prod']) {
      const out = ajustarConfiguracao(base, alvo, factos);
      const casa = (/"AMBIENTE":\s*"([a-z]+)"/.exec(out) || [])[1];
      provar('promovido para ' + alvo + ' → AMBIENTE=' + alvo, casa === alvo, casa);
    }
  }

  /* ── 5b. A GEOMETRIA NO TELEMONE, e ela já esteve errada duas vezes ────────────────────────
 *
 * A primeira versão entrava o distintivo ANTES do `<span class="topo-marca">`, e com isso ele
 * passava a ser o TERCEIRO item do grupo da identidade (marca + título + distintivo). Medido a
 * 360px: a linha do topo ia de 146 para 211px de altura e o título encolhia — o cabeçalho
 * «quebrava», nas palavras dela.
 *
 * A segunda (dar-lhe a linha inteira DENTRO do grupo) foi pior: `flex-basis:100%` num grupo que se
 * encolhe espremeu o título a 0px e a linha a 492px.
 *
 * O que resolve é ele NÃO ESTAR NO GRUPO. Mede-se com o Puppeteer na página real, servida de
 * 127.0.0.1 — nunca ao vivo (a regra da casa, e o ar é escasso).
 *
 * AS TRÊS COISAS QUE SE AFIRMAM:
 *   · o título não perde largura por causa do distintivo;
 *   · a linha do topo cresce no máximo uma linha curta (<= 80px) em ecrã pequeno;
 *   · não há transbordo horizontal em nenhuma das larguras.
 *
 * Se o Puppeteer não existir, diz NÃO EXECUTADO — um verde sem medição seria pior do que nenhum. */
{
  console.log('\n5b · a geometria do cabeçalho no telemóvel');
  let puppeteer = null;
  let executablePath = null;
  try {
    const { execSync } = require('child_process');
    const MARP = path.join(execSync('npm root -g').toString().trim(), '@marp-team/marp-cli');
    puppeteer = require(path.join(MARP, 'node_modules', 'puppeteer-core'));
    executablePath = process.env.CHROME_PATH ||
      ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
        .find((p) => fs.existsSync(p));
  } catch (e) { puppeteer = null; }

  if (!puppeteer || !executablePath) {
    console.log('  NÃO EXECUTADO  sem puppeteer/chrome — a geometria não foi medida');
    naoExecutado = (typeof naoExecutado === 'number' ? naoExecutado : 0) + 1;
  } else {
    const http = require('http');
    const pagina = fs.readFileSync(path.join(RAIZ, 'raiz/index.html'), 'utf8');
    /* AS ÂNCORAS SÃO LIDAS DO SERVIDOR, e não copiadas para aqui. Uma cópia à mão mediria uma
     * página que ninguém serve: mudava-se o alvo em `raiz.js`, a prova continuava a medir o antigo,
     * e ficava verde sobre um ecrã partido. É o defeito que esta secção existe para prender, por
     * isso não podia repeti-lo. */
    const fonteDoServidor = fs.readFileSync(path.join(RAIZ, 'motor/servidor/raiz.js'), 'utf8');
    const listaDeAncoras = (/for \(const alvoDaMarca of \[([^\]]+)\]\)/.exec(fonteDoServidor) || [])[1] || '';
    const ancoras = [...listaDeAncoras.matchAll(/'([^']+)'/g)].map((m) => m[1]);
    provar('a lista de âncoras lê-se do `raiz.js`', ancoras.length > 0, ancoras);
    const casa = '<span class="casa" data-casa="leaf" title="Ambiente: Leaf">Leaf</span>';
    let comCasa = pagina;
    let entrou = false;
    for (const alvo of ancoras) {
      if (comCasa.indexOf(alvo) !== -1) { comCasa = comCasa.replace(alvo, casa + alvo); entrou = true; break; }
    }
    provar('o distintivo entra pela âncora que o servidor usa', entrou, ancoras);

    const srv = http.createServer((req, res) => {
      const u = req.url.split('?')[0];
      if (u === '/' || u === '/index.html') {
        res.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' });
        return res.end(u === '/' ? comCasa : pagina);
      }
      const f = path.join(RAIZ, 'raiz', u);
      if (fs.existsSync(f)) { res.writeHead(200); return res.end(fs.readFileSync(f)); }
      res.writeHead(404); return res.end('x');
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const base = 'http://127.0.0.1:' + srv.address().port;
    const browser = await puppeteer.launch({ executablePath,
      args: ['--no-sandbox', '--disable-dev-shm-usage'] });
    const page = await browser.newPage();
    const medir = async (rota, larg) => {
      await page.setViewport({ width: larg, height: 900 });
      await page.goto(base + rota, { waitUntil: 'load' });
      return page.evaluate(() => {
        const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect();
          return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width) }; };
        return {
          linha: Math.round(document.querySelector('.topo-linha').getBoundingClientRect().height),
          titulo: r(document.querySelector('.topo-titulos h1')),
          casa: r(document.querySelector('.casa')),
          marca: r(document.querySelector('.topo-marca')),
          transbordo: document.documentElement.scrollWidth > window.innerWidth,
        };
      });
    };
    for (const larg of [360, 390, 430]) {
      const sem = await medir('/index.html', larg);
      const com = await medir('/', larg);
      /* O TÍTULO PODE PERDER, NO MÁXIMO, A LARGURA DO PRÓPRIO DISTINTIVO. Quando ele partilha a
       * linha com a marca (é o que acontece a 430px), o espaço que ocupa é espaço que o título não
       * tem — e isso é legítimo. O que NÃO é legítimo é ele espremer o título mais do que a sua
       * largura, que foi o defeito das duas primeiras versões (uma delas levou o título a 0px). */
      const perda = (sem.titulo && com.titulo) ? sem.titulo.w - com.titulo.w : null;
      const orcamento = com.casa ? Math.round(com.casa.w) : 0;
      provar(larg + 'px · o título não perde mais do que a largura do distintivo',
        perda !== null && perda <= orcamento && com.titulo.w > 100,
        { perda, orcamento, titulo: com.titulo && com.titulo.w });
      provar(larg + 'px · a linha do topo cresce no máximo uma linha curta (<= 80px)',
        com.linha - sem.linha <= 80, { com: com.linha, sem: sem.linha });
      provar(larg + 'px · sem transbordo horizontal', com.transbordo === false);
      /* E ONDE ELE FICA: antes da marca, na mesma linha quando cabe, ou acima dela quando não. */
      provar(larg + 'px · o distintivo fica antes da marca (x menor) ou acima (y menor)',
        com.casa && com.marca && (com.casa.x < com.marca.x || com.casa.y < com.marca.y),
        { casa: com.casa, marca: com.marca });
    }
    await browser.close();
    srv.close();
  }
}

/* ── 6. NENHUM LEITOR DO ÍNDICE ESQUECE O `env` ──────────────────────────────────────────────
 *
 * O DEFEITO QUE ISTO PRENDE, medido a 08/12/2026 na produção: o financeiro do `danca.padd.com.br`
 * mostrava a `breu` como ESCOLA VIVA. A causa não era o dado — o acervo da produção dizia
 * `expurgada: true`. Era a chamada: `escolasDoIndice({ token })`, sem `env`. Sem `env`, o
 * `doGitHub` cai nos valores POR OMISSÃO, que são o repositório da LEAF — e a página lia o acervo
 * da outra casa. Na leaf a `breu` é viva (expurgada a 27/11 e recriada); na produção está expurgada
 * desde 07/12. Duas casas, duas respostas, e a página mostrava a da outra.
 *
 * É a MESMA família do `GITHUB_REPO` escrito à mão: uma leitura que atravessa os ambientes sem
 * ninguém dar por isso, porque o resultado é plausível. Um acervo sempre existe; o errado também.
 *
 * A asserção é sobre o CÓDIGO, e é de propósito: o que se quer impedir é a chamada esquecida, e
 * essa não tem comportamento — tem forma. Cada leitor do índice tem de nomear a casa. */
{
  const fonte = fs.readFileSync(path.join(RAIZ, 'motor/servidor/raiz.js'), 'utf8');
  const chamadas = [...fonte.matchAll(/(escolasDoIndice|acervoDoIndice)\(\{([^}]*)\}\)/g)]
    .map((m) => ({ funcao: m[1], args: m[2].replace(/\s+/g, ' ').trim() }));
  provar('há leitores do índice para conferir (a asserção seguinte não mede o vazio)',
    chamadas.length >= 4, chamadas.length);
  const semCasa = chamadas.filter((c) => !/\benv\b|\b\.\.\./.test(c.args));
  provar('nenhum leitor do índice esquece o `env` (senão lê o acervo de outra casa)',
    semCasa.length === 0, semCasa);
}

console.log('\n' + ok + ' ok, ' + ko + ' falha(s)');
  process.exit(ko ? 1 : 0);
})().catch((e) => {
  console.error('provar-a-casa-do-painel: ' + (e && e.message ? e.message : e));
  process.exit(1);
});

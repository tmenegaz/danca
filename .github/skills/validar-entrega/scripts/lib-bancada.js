'use strict';

/**
 * lib-bancada.js — a bancada de UI da skill `validar-entrega` (01/12/2026).
 *
 * O QUE ELA É. Um servidor local que serve UMA página montada em processo (a marcação que o motor
 * produz, não uma cópia dela), com a folha e o `nav.js` vindos de `tools/templates/` — e nada mais.
 * Um endereço de 127.0.0.1, porta efémera, e o navegador a apontar para lá.
 *
 * PORQUE ASSIM, E NÃO CONTRA O `wrangler dev`. O `AGENTS.md` fixa a regra depois da cota do KV ter
 * acabado a 18/10/2026: **mede-se na bancada local**, e ao ar vai-se uma vez por escola, no fim. O
 * `wrangler dev` precisa de `.dev.vars` (que não está no repositório) e sobe um Worker inteiro com
 * KV, GitHub e Cloudflare — três serviços para medir a largura de uma coluna. Esta bancada não tem
 * rede, não gasta cota e não precisa de segredo nenhum.
 *
 * O PADRÃO NÃO É NOVO: 61 provas fazem exatamente isto (`http.createServer` + `puppeteer.launch`).
 * O que esta biblioteca acrescenta é a REUTILIZAÇÃO — o `MAPA`/`TIPOS`/`no-store` estava copiado em
 * cada uma, e uma correção no `no-store` tinha de ser feita 61 vezes.
 *
 * SEM PUPPETEER, NÃO MENTE. Se o Chrome ou o `puppeteer-core` faltarem, `abrir()` lança um erro com
 * `naoExecutado: true`. Quem chama traduz isso para o estado **não executado** — e nunca para
 * «aprovado» nem para «reprovado». É a distinção que a skill inteira existe para guardar.
 */

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { execSync } = require('node:child_process');

const RAIZ = path.resolve(__dirname, '..', '..', '..', '..');

/**
 * OS ATIVOS DA CASA. O `ciclo.css` referencia as fontes por caminho relativo (`fontes/x.woff2`),
 * o que no navegador resolve para `/assets/fontes/x.woff2` — e na primeira corrida esta bancada
 * devolvia 404 às duas, o que reprovava a tela por um defeito DA BANCADA. O pacote publicado copia
 * `tools/templates/` inteiro para `assets/`; a bancada passa a espelhar essa regra: `/assets/<resto>`
 * vem de `tools/templates/<resto>`, seja qual for o ficheiro. Um ativo que falte continua a dar
 * 404 — e é isso que se quer apanhar.
 */
const PREFIXO_DE_ATIVOS = '/assets/';
const RAIZ_DE_ATIVOS = path.join(RAIZ, 'tools', 'templates');
/* AS DUAS RENOMEAÇÕES DO DEPLOY. O pacote publica a folha como `assets/style.css` (a partir de
 * `ciclo.css`) e o favicon em `assets/favicon.svg` (a partir de `marca/favicon.svg`). A bancada
 * serve-os pelo nome que a PÁGINA pede, porque é esse que o navegador vai buscar — servir o nome
 * do ficheiro de origem mediria um sítio que não existe. */
const RENOMEADOS = {
  'style.css': 'ciclo.css',
  'favicon.svg': path.join('marca', 'favicon.svg'),
};
const TIPOS = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.html': 'text/html; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

/** O ficheiro de um caminho `/assets/…`, ou `null` — e NUNCA fora de `tools/templates/`. */
function ativoDoCaminho(caminho) {
  if (!caminho.startsWith(PREFIXO_DE_ATIVOS)) return null;
  const pedido = decodeURIComponent(caminho.slice(PREFIXO_DE_ATIVOS.length));
  const relativo = RENOMEADOS[pedido] || pedido;
  if (!relativo || relativo.indexOf('..') !== -1) return null;
  const absoluto = path.join(RAIZ_DE_ATIVOS, relativo);
  if (!absoluto.startsWith(RAIZ_DE_ATIVOS + path.sep)) return null;
  try { return fs.statSync(absoluto).isFile() ? absoluto : null; } catch (erro) { return null; }
}

/**
 * SOBE A BANCADA.
 *
 * `html` é a página servida em `/`. `rotas` são respostas de `/api/*`, por caminho, declaradas pelo
 * cenário: `{ '/api/x': { status: 200, corpo: {…} } }` ou `{ '/api/x': () => ({…}) }`. Um `/api/`
 * que o cenário não declarou responde **501** — e não 200 com `{}`, porque uma resposta vazia faz a
 * página parecer que funcionou e é a pior evidência possível.
 *
 * Devolve `{ base, servidor, fechar }`. `fechar()` é obrigatório: um servidor que fica aberto
 * segura o processo e o validador nunca devolve o controlo.
 */
function servir({ html, rotas } = {}) {
  const declaradas = rotas || {};
  const srv = http.createServer((req, res) => {
    const caminho = String(req.url || '/').split('?')[0];
    const cabecalho = (tipo) => ({ 'content-type': tipo, 'cache-control': 'no-store' });

    if (declaradas[caminho] !== undefined) {
      const r = typeof declaradas[caminho] === 'function' ? declaradas[caminho](req) : declaradas[caminho];
      const status = (r && r.status) || 200;
      const corpo = r && r.corpo !== undefined ? r.corpo : r;
      res.writeHead(status, cabecalho('application/json; charset=utf-8'));
      return res.end(typeof corpo === 'string' ? corpo : JSON.stringify(corpo));
    }
    if (caminho.startsWith('/api/')) {
      res.writeHead(501, cabecalho('application/json; charset=utf-8'));
      return res.end(JSON.stringify({
        ok: false, erro: 'a bancada não declarou esta rota: ' + caminho,
      }));
    }
    if (caminho === '/' || caminho === '/index.html') {
      res.writeHead(200, cabecalho('text/html; charset=utf-8'));
      return res.end(html || '<!doctype html><title>vazio</title>');
    }
    const alvo = ativoDoCaminho(caminho);
    if (!alvo) { res.writeHead(404, cabecalho('text/plain; charset=utf-8')); return res.end('nao encontrado'); }
    /* `no-store` NÃO É DETALHE: sem ele o Chrome guarda a folha por heurística e a segunda
     * navegação mede o CSS da primeira — foi o que fez um controlo negativo passar numa prova. */
    res.writeHead(200, cabecalho(TIPOS[path.extname(alvo)] || 'application/octet-stream'));
    res.end(fs.readFileSync(alvo));
  });

  return new Promise((pronto, falha) => {
    srv.on('error', falha);
    srv.listen(0, '127.0.0.1', () => {
      pronto({
        base: 'http://127.0.0.1:' + srv.address().port,
        servidor: srv,
        fechar: () => new Promise((f) => srv.close(() => f())),
      });
    });
  });
}

/**
 * O Chrome desta máquina, ou `null`.
 *
 * `CHROME_PATH` É AUTORITATIVO: se estiver definido, vale ele — e se apontar para um ficheiro que
 * não existe, o resultado é `null`, e não o Chrome do sistema. Cair para outro binário em silêncio
 * mediria um navegador que ninguém pediu e diria «medido» sobre ele; é a mesma família do caminho
 * que cai no mês seguinte sem aviso.
 */
function executavelDoChrome() {
  if (process.env.CHROME_PATH) {
    return fs.existsSync(process.env.CHROME_PATH) ? process.env.CHROME_PATH : null;
  }
  return ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
    .find((p) => fs.existsSync(p)) || null;
}

/**
 * O `puppeteer-core`: primeiro o do repositório, depois o do `@marp-team/marp-cli` global — que é
 * de onde as provas o tiram hoje. A ordem importa: com o pacote declarado em `devDependencies`, é
 * o do repositório que ganha, e a máquina deixa de depender de um global invisível.
 */
function carregarPuppeteer() {
  const tentativas = [
    () => require('puppeteer-core'),
    () => require(path.join(RAIZ, 'node_modules', 'puppeteer-core')),
  ];
  try {
    const raizGlobal = execSync('npm root -g', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    tentativas.push(() => require(path.join(raizGlobal, '@marp-team', 'marp-cli', 'node_modules', 'puppeteer-core')));
  } catch (erro) { /* sem npm global: as tentativas acima decidem */ }
  for (const t of tentativas) {
    try { return t(); } catch (erro) { /* próxima */ }
  }
  return null;
}

/**
 * ABRE UM NAVEGADOR PARA O CENÁRIO CORRER.
 *
 * Falta de Chrome ou de `puppeteer-core` **não** é falha do produto: lança um erro marcado com
 * `naoExecutado: true`, e quem chama traduz para «não executado».
 */
async function abrir({ largura, altura } = {}) {
  const executablePath = executavelDoChrome();
  if (!executablePath) {
    const erro = new Error('Chrome/Chromium não encontrado — a tela não foi medida');
    erro.naoExecutado = true;
    throw erro;
  }
  const puppeteer = carregarPuppeteer();
  if (!puppeteer) {
    const erro = new Error('puppeteer-core não encontrado — a tela não foi medida');
    erro.naoExecutado = true;
    throw erro;
  }
  const browser = await puppeteer.launch({
    executablePath,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars'],
  });
  const page = await browser.newPage();
  if (largura) await page.setViewport({ width: largura, height: altura || 900 });
  return {
    browser,
    page,
    executablePath,
    versao: await browser.version().catch(() => null),
    fechar: async () => { try { await browser.close(); } catch (erro) { /* já fechado */ } },
  };
}

/**
 * A COLHEITA — o que a página fez de errado, sem julgar.
 *
 * Três listas, e são as três coisas que uma página quebrada deixa: exceções (`pageerror`), erros de
 * consola (`console` tipo `error`) e respostas HTTP de erro. Um 404 de um ativo é a causa mais
 * comum de «a página abre e o script não corre», e sem esta lista ele fica invisível — foi o que o
 * `experimentos/README.md` descreve: «a página abre e o painel diz *Vistas is not defined*», porque
 * a lib deu 404 e o erro veio com a cara de outra coisa.
 */
function recolher(page) {
  const excecoes = [];
  const consola = [];
  const http = [];
  const aoErro = (e) => excecoes.push(String((e && e.message) || e));
  const aoConsole = (m) => {
    if (m.type() === 'error') consola.push(String(m.text()).slice(0, 500));
  };
  const aoRede = (r) => {
    const status = r.status();
    if (status >= 400) http.push({ status, url: r.url().replace(/^http:\/\/127\.0\.0\.1:\d+/, '') });
  };
  page.on('pageerror', aoErro);
  page.on('console', aoConsole);
  page.on('response', aoRede);
  return {
    excecoes,
    consola,
    http,
    limpar() { excecoes.length = 0; consola.length = 0; http.length = 0; },
    /** Falhou alguma coisa? `false` é a única resposta que autoriza «a tela está sã». */
    houveFalha() { return excecoes.length > 0 || consola.length > 0 || http.length > 0; },
    resumo() {
      const partes = [];
      if (excecoes.length) partes.push(excecoes.length + ' exceção(ões)');
      if (consola.length) partes.push(consola.length + ' erro(s) de consola');
      if (http.length) partes.push(http.length + ' resposta(s) HTTP ≥ 400');
      return partes.length ? partes.join(', ') : null;
    },
    soltar() {
      page.off('pageerror', aoErro);
      page.off('console', aoConsole);
      page.off('response', aoRede);
    },
  };
}

/** `1440` → o nome do ficheiro da tela. A largura é a primeira coisa que se procura na pasta. */
function nomeDaTela(cenario, largura) {
  return String(cenario).replace(/[^a-z0-9-]+/gi, '-').toLowerCase()
    + '-' + String(largura).padStart(4, '0') + 'px.png';
}

/** Grava a tela. Devolve o caminho — o relatório aponta, não embute. */
async function capturar(page, destino, cenario, largura) {
  fs.mkdirSync(destino, { recursive: true });
  const caminho = path.join(destino, nomeDaTela(cenario, largura));
  await page.screenshot({ path: caminho, fullPage: true });
  return caminho;
}

module.exports = { servir, abrir, recolher, capturar, nomeDaTela, ativoDoCaminho,
  executavelDoChrome, carregarPuppeteer, RAIZ };

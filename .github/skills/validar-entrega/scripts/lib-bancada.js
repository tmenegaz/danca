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
 * `html` é a página servida em `/`. `rotas` são as respostas de `/api/*`, por caminho:
 *
 *   · um objecto `{ status, corpo }` — resposta fixa;
 *   · uma FUNÇÃO `({ metodo, caminho, corpo, cabecalhos }) => { status, corpo }` — pode ser `async`,
 *     e recebe o corpo do pedido já lido. É por aqui que um cenário chama o MOTOR de verdade em
 *     processo (`bastidores.fetch(new Request(…))`), sem rede e sem stub: o payload que a página
 *     envia é o que o motor real recebe, e a resposta é a resposta real.
 *
 * Um `/api/` que o cenário não declarou responde **501** — e não 200 com `{}`, porque uma resposta
 * vazia faz a página parecer que funcionou e é a pior evidência possível.
 *
 * Devolve `{ base, servidor, fechar }`. `fechar()` é obrigatório: um servidor que fica aberto
 * segura o processo e o validador nunca devolve o controlo.
 */
function servir({ html, rotas, segredos } = {}) {
  const declaradas = rotas || {};
  /* O REGISTO DO INTERCÂMBIO, LADO A LADO COM O SERVIDOR (01/12/2026).
   *
   * O `trafico` do browser funciona, mas o `res.text()` do Chrome falha de vez em quando com
   * «No resource with given identifier found» — e o corpo aparece vazio sem haver defeito nenhum.
   * Uma evidência que às vezes falta é pior do que não a ter: quem lê o relatório não sabe se o
   * servidor respondeu vazio ou se a captura falhou.
   *
   * Aqui o corpo é o que o SERVIDOR escreveu, e o pedido é o que ele recebeu. É a fonte
   * autoritativa, e não depende do protocolo de depuração do Chrome. Os segredos são trocados por
   * «oculto» antes de o registo existir — a mesma regra do `trafico`. */
  const registos = [];
  const ocultar = (texto) => {
    let t = String(texto == null ? '' : texto);
    for (const seg of (Array.isArray(segredos) ? segredos : [])) {
      if (seg && String(seg).length >= 4) t = t.split(String(seg)).join('«oculto»');
    }
    return t.length > 4000 ? t.slice(0, 4000) + '\n…(truncado)' : t;
  };
  const srv = http.createServer((req, res) => {
    const pedidoCompleto = String(req.url || '/');
    const caminho = pedidoCompleto.split('?')[0];
    const cabecalho = (tipo) => ({ 'content-type': tipo, 'cache-control': 'no-store' });

    /** O corpo do pedido, como texto. Vazio se não houver. */
    const lerCorpo = () => new Promise((ok) => {
      let dados = '';
      req.setEncoding('utf8');
      req.on('data', (c) => { dados += c; });
      req.on('end', () => ok(dados));
      req.on('error', () => ok(dados));
    });

    (async () => {
      /* A ROTA CORINGA (`'*'`) serve todo o `/api/` que o cenário não declarou — é o que permite
       * «entrega tudo ao motor real» sem escrever vinte entradas. Só vale para `/api/`: um `*` que
       * apanhasse o HTML ou os ativos esconderia a página em vez de a servir. */
      const coringa = declaradas['*'];
      if (declaradas[caminho] !== undefined || (coringa && caminho.startsWith('/api/'))) {
        const corpo = await lerCorpo();
        const declarada = declaradas[caminho] !== undefined ? declaradas[caminho] : coringa;
        const r = typeof declarada === 'function'
          ? await declarada({
            metodo: req.method,
            caminho,
            /* A QUERY VAI JUNTO (01/12/2026): sem ela, `/api/bastidores/perfil?professor=x` chega
             * ao motor sem o `professor` e responde 400 — a bancada mediria um pedido que a página
             * nunca fez. O handler recebe os dois: o caminho, para casar, e a URL completa, para
             * entregar ao motor. */
            url: pedidoCompleto,
            consulta: pedidoCompleto.indexOf('?') === -1 ? '' : pedidoCompleto.slice(pedidoCompleto.indexOf('?')),
            corpo,
            cabecalhos: req.headers,
          })
          : declarada;
        const status = (r && r.status) || 200;
        let saida = r && r.corpo !== undefined ? r.corpo : r;
        const registo = {
          metodo: req.method,
          caminho,
          url: pedidoCompleto,
          pedido: { corpo: corpo ? ocultar(corpo) : null },
          resposta: { status, corpo: null },
        };
        registos.push(registo);
        /* UM `Response` DE VERDADE (01/12/2026). Um cenário pode entregar a rota ao MOTOR em
         * processo e devolver o `Response` tal e qual — é o que faz o `estudio-aluna`, para o
         * payload chegar ao código de produção. Sem esta linha, o `JSON.stringify(Response)` dá
         * `{}`, a página recebe um corpo vazio e o login falha sem dizer porquê. */
        if (saida && typeof saida.text === 'function' && typeof saida.status === 'number'
          && typeof saida.headers === 'object') {
          const tipo = (saida.headers.get && saida.headers.get('content-type')) || 'application/json; charset=utf-8';
          const texto = await saida.text();
          registo.resposta.status = saida.status || status;
          registo.resposta.corpo = ocultar(texto);
          res.writeHead(saida.status || status, cabecalho(tipo));
          return res.end(texto);
        }
        const corpoResposta = typeof saida === 'string' ? saida : JSON.stringify(saida);
        registo.resposta.corpo = ocultar(corpoResposta);
        res.writeHead(status, cabecalho('application/json; charset=utf-8'));
        return res.end(corpoResposta);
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
      return res.end(fs.readFileSync(alvo));
    })().catch((erro) => {
      if (res.headersSent) return;
      res.writeHead(500, cabecalho('application/json; charset=utf-8'));
      res.end(JSON.stringify({ ok: false, erro: 'a bancada falhou: ' + ((erro && erro.message) || erro) }));
    });
  });

  return new Promise((pronto, falha) => {
    srv.on('error', falha);
    srv.listen(0, '127.0.0.1', () => {
      pronto({
        base: 'http://127.0.0.1:' + srv.address().port,
        servidor: srv,
        registos,
        limparRegistos: () => { registos.length = 0; },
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

/**
 * O TRÁFEGO COMPLETO — o que a página PEDIU e o que o servidor RESPONDEU *(01/12/2026)*.
 *
 * O `recolher` acima guarda só o que deu errado (HTTP ≥ 400). Isso responde a «quebrou?», e não a
 * «o que é que foi enviado, e o que é que voltou?» — que é a pergunta de quem valida um cadastro:
 * preciso de ver o payload que a tela montou, e a resposta que o motor deu, lado a lado.
 *
 * O QUE SE GUARDA, por pedido: método, caminho, tipo, cabeçalhos, corpo do pedido, e — quando há —
 * o estado, os cabeçalhos e o corpo da resposta. `xhr`/`fetch` e o documento por omissão; imagens,
 * fontes e folhas ficam de fora, porque enchem o log sem dizer nada.
 *
 * O QUE NUNCA SE GUARDA: o valor de `Authorization`, `Cookie`, `Set-Cookie` ou qualquer cabeçalho
 * com «senha» no nome — saem como «oculto». E os corpos passam por uma lista de segredos que o
 * cenário declara (`segredos: [senha]`), trocados por «oculto» antes de tocar no disco. Um payload
 * com a senha da direção é o dado mais sensível que esta bancada pode produzir, e `.validacao/` é
 * local mas não é um cofre.
 *
 * Devolve `{ registos, assentar, soltar, limpar }`. `assentar()` espera os corpos das respostas
 * (que chegam depois do pedido) e tem de ser chamado antes de ler `registos`.
 */
function trafico(page, { limite = 4000, segredos = [], tipos } = {}) {
  const relevantes = tipos || new Set(['xhr', 'fetch', 'document']);
  const registos = [];
  const porPedido = new Map();
  const pendentes = [];

  const limparTexto = (texto) => {
    let s = String(texto == null ? '' : texto);
    for (const segredo of segredos) {
      if (segredo && String(segredo).length >= 4) s = s.split(String(segredo)).join('«oculto»');
    }
    /* O TOKEN DA SESSÃO TAMBÉM, e não só o que o cenário declara (01/12/2026): ele é gerado pela
     * rota, não está na lista de segredos, e é uma credencial na forma. Um padrão que pedia três
     * segmentos deixou passar o token desta casa, que tem dois. */
    s = s.replace(/eyJ[A-Za-z0-9_-]{8,}(?:\.[A-Za-z0-9_-]+)+/g, '«oculto»');
    return s.length > limite ? s.slice(0, limite) + '\n…(truncado em ' + limite + ' caracteres)' : s;
  };
  const limparCabecalhos = (entrada) => {
    const saida = {};
    for (const [k, v] of Object.entries(entrada || {})) {
      saida[k] = /authorization|cookie|senha|token|secret/i.test(k) ? '«oculto»' : v;
    }
    return saida;
  };
  const caminhoDe = (url) => String(url).replace(/^https?:\/\/[^/]+/, '');

  const aoPedido = (req) => {
    if (!relevantes.has(req.resourceType())) return;
    if (!req.url().startsWith('http://127.0.0.1') && !req.url().startsWith('http://localhost')) return;
    const registo = {
      metodo: req.method(),
      caminho: caminhoDe(req.url()),
      tipo: req.resourceType(),
      pedido: { cabecalhos: limparCabecalhos(req.headers()), corpo: null },
      resposta: null,
    };
    try {
      const dados = req.postData();
      if (dados !== undefined && dados !== null) registo.pedido.corpo = limparTexto(dados);
    } catch (erro) { /* pedido sem corpo legível */ }
    porPedido.set(req, registo);
    registos.push(registo);
  };

  const aoResposta = (res) => {
    const registo = porPedido.get(res.request());
    if (!registo) return;
    registo.resposta = {
      status: res.status(),
      cabecalhos: limparCabecalhos(res.headers()),
      corpo: null,
    };
    pendentes.push(res.text()
      .then((t) => { registo.resposta.corpo = limparTexto(t); })
      .catch(() => { registo.resposta.corpo = null; }));
  };

  page.on('request', aoPedido);
  page.on('response', aoResposta);
  return {
    registos,
    /** Espera os corpos das respostas que ainda não chegaram. */
    assentar: async () => { await Promise.all(pendentes); },
    limpar() { registos.length = 0; porPedido.clear(); pendentes.length = 0; },
    soltar() {
      page.off('request', aoPedido);
      page.off('response', aoResposta);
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

module.exports = { servir, abrir, recolher, trafico, capturar, nomeDaTela, ativoDoCaminho,
  executavelDoChrome, carregarPuppeteer, RAIZ };

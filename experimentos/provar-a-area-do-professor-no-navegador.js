#!/usr/bin/env node
'use strict';

/*
 * provar-a-area-do-professor-no-navegador.js — a casca abre o conteúdo e as abas TROCAM, num
 * navegador (11/12/2026).
 *
 * PORQUE É UM FICHEIRO SEPARADO, e a razão é a lição desta semana: medir o texto não mede o
 * comportamento. Hoje já custou duas tardes — um comentário sem fecho comentou o script de uma
 * página inteira, e um `<script>` que vinha dentro do HTML injetado **não corre** por
 * `innerHTML`. Este último é o deste ficheiro: a casca da área do professor injeta o corpo que a
 * rota devolve, e o corpo traz o script das abas. Se ele não for religado, as cinco abas aparecem e
 * não trocam — e nada no ecrã diz porquê.
 *
 * O QUE SE MEDE, nesta ordem:
 *
 *   1. A PORTA — a página abre com o campo da senha e NENHUM dado (a casca não tem dado, e é o
 *      critério da etapa);
 *   2. A SENHA ERRADA FICA NA PORTA — o `POST` responde `ok:false`, a mensagem aparece, e o
 *      conteúdo não entra;
 *   3. A SENHA CERTA ABRE — o conteúdo entra, a porta sai, e a primeira aba está à vista;
 *   4. AS ABAS TROCAM — o clique na segunda põe `aria-selected` nela e esconde a primeira. É esta
 *      alínea que falha se o script injetado não correr.
 *
 *   node experimentos/provar-a-area-do-professor-no-navegador.js
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const { execSync } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const PACOTE = path.join(RAIZ, 'professores/demi-plie/ciclos/ciclo-01-breu-cortina-branca-bale-classico');
const FONTE = path.join(RAIZ, 'professores/demi-plie/ciclos/ciclo-01-breu-cortina-branca-bale-classico-dados.json');
const pagina = require(path.join(RAIZ, 'motor/servidor/pagina-do-professor.js'));
const producao = require(path.join(RAIZ, 'motor/servidor/producao.js'));

const MARP = path.join(execSync('npm root -g').toString().trim(), '@marp-team/marp-cli');
const puppeteer = require(path.join(MARP, 'node_modules', 'puppeteer-core'));
const chrome = execSync('which google-chrome || which chromium || which chromium-browser || true')
  .toString().trim();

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

const ARVORE = new Map();
ARVORE.set('escola.json', JSON.stringify({ escola: 'breu', pastas: ['cortina-branca-bale-classico'] }));
ARVORE.set('cortina-branca-bale-classico/ciclos.json', JSON.stringify({
  ciclos: [{ id: '01', arquivo: 'dados.json', inicio: '2026-12-09', fim: '2026-12-25' }],
}));
ARVORE.set('cortina-branca-bale-classico/dados.json', fs.readFileSync(FONTE, 'utf8'));
for (const nome of ['po-01.json', 'plano-01.json']) {
  ARVORE.set('cortina-branca-bale-classico/' + nome, fs.readFileSync(path.join(PACOTE, nome), 'utf8'));
}
for (let i = 1; i <= 6; i += 1) {
  const nn = String(i).padStart(2, '0');
  const arq = path.join(PACOTE, 'captura-aula-' + nn + '.json');
  if (fs.existsSync(arq)) {
    ARVORE.set('cortina-branca-bale-classico/captura-aula-' + nn + '.json', fs.readFileSync(arq, 'utf8'));
  }
}

const kvFalso = (mapa) => ({
  async get(k) { return mapa.has(String(k)) ? mapa.get(String(k)) : null; },
  async put() {}, async delete() {},
  async list() { return { keys: [], list_complete: true }; },
});

const envCom = (mapa) => ({
  ESCOLA_SLUG: 'breu', PACOTE_PARTILHADO: 'sim', SENHA_CRIPTO: 'x', GITHUB_TOKEN: null,
  ASSETS: {
    async fetch(p) {
      const u = p instanceof URL ? p : new URL(p.url, 'https://assets.local');
      const rel = u.pathname.replace(/^\/+/, '').replace(/^breu\//, '');
      if (!ARVORE.has(rel)) return new Response('n', { status: 404 });
      return new Response(ARVORE.get(rel), { status: 200 });
    },
  },
  PADD_KV: kvFalso(mapa),
});

(async () => {
  console.log('A ÁREA DO PROFESSOR, NUM NAVEGADOR — a porta, a senha, e as abas que trocam\n');

  const { hashSenha, salAleatorio } = require(path.join(RAIZ, 'motor/nucleo/senha.js'));
  const sal = salAleatorio();
  const hash = await hashSenha('2805', sal);
  const env = envCom(new Map([
    ['bastidores/breu/dono', JSON.stringify({ professor_hash: hash, professor_sal: sal })],
    ['bastidores/breu/professores', JSON.stringify([{ slug: 'demi-plie', nome: 'Demi Plié' }])],
  ]));

  /* AS DUAS RESPOSTAS REAIS — a casca e o conteúdo saem das MESMAS funções que o Worker usa; o
   * servidor desta bancada só as entrega. Nada aqui reconstruói a regra. */
  const casca = await (await producao.respostaDaAreaDoProfessor(
    new Request('https://breu.local/area-do-professor/relatorios'), env, '')).text();

  /* A PÁGINA INTEIRA — o caminho de quem está SEM JavaScript (`porFormulario`). É a única resposta
   * que traz a casca de DOCUMENTO (`header.doc` + `.conteudo` + a folha), e é ela que se mede em
   * geometria mais abaixo. Pedida aqui, uma vez, com a senha certa. */
  const inteiraHtml = await (await producao.respostaDoConteudoDoProfessor(new Request(
    'https://breu.local/api/area-do-professor',
    { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'senha=2805' }), env, '')).text();
  const responderConteudo = async (req) => {
    const bruto = await new Promise((ok) => { let b = ''; req.on('data', (d) => { b += d; });
      req.on('end', () => ok(b)); });
    const pedido = new Request('https://breu.local/api/area-do-professor', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: bruto,
    });
    const r = await producao.respostaDoConteudoDoProfessor(pedido, env, '');
    return { status: r.status, corpo: await r.text() };
  };

  let PORTA = 0;
  const FOLHA = fs.readFileSync(path.join(RAIZ, 'tools/templates/ciclo.css'), 'utf8');
  /* O `nav.js` TAMBÉM (11/12/2026). Sem ele, o pedido caía no `else` e recebia a casca como se
   * fosse JavaScript — «Unexpected token '<'», um erro de consola que parece da página e é da
   * bancada. Um asset que não existe responde 404, e não HTML. */
  const NAVJS = fs.readFileSync(path.join(RAIZ, 'tools/templates/nav.js'), 'utf8');
  const servidor = http.createServer(async (req, res) => {
    /* A FOLHA DA CASA, servida a sério: sem ela a geometria mediria uma página sem desenho, e a
     * prova diria «está tudo bem» sobre uma tela em Times New Roman do navegador. */
    if (req.url.split('?')[0] === '/assets/style.css') {
      res.writeHead(200, { 'Content-Type': 'text/css;charset=utf-8' });
      return res.end(FOLHA);
    }
    if (req.url.split('?')[0] === '/assets/nav.js') {
      res.writeHead(200, { 'Content-Type': 'application/javascript;charset=utf-8' });
      return res.end(NAVJS);
    }
    if (req.url.split('?')[0].startsWith('/assets/')) {
      res.writeHead(404, { 'Content-Type': 'text/plain;charset=utf-8' });
      return res.end('');
    }
    if (req.url.split('?')[0] === '/sem-js') {
      res.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' });
      return res.end(inteiraHtml);
    }
    if (req.url === '/api/area-do-professor') {
      const r = await responderConteudo(req);
      res.writeHead(r.status, { 'Content-Type': 'application/json;charset=utf-8' });
      return res.end(r.corpo);
    }
    res.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' });
    return res.end(casca);
  });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  PORTA = servidor.address().port;

  const nav = await puppeteer.launch({ executablePath: chrome || undefined, headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  try {
    const pg = await nav.newPage();
    await pg.setViewport({ width: 1280, height: 900 });
    const erros = [];
    pg.on('pageerror', (e) => erros.push(e.message));
    await pg.goto(`http://127.0.0.1:${PORTA}/area-do-professor/relatorios`, { waitUntil: 'networkidle0' });

    /* ── 1. A PORTA ─────────────────────────────────────────────────────────────────────── */
    const porta = await pg.evaluate(() => ({
      temCampo: Boolean(document.getElementById('senha')),
      temBotao: Boolean(document.querySelector('#porta button[type="submit"]')),
      temConteudo: !document.getElementById('conteudo').hidden,
      texto: document.body.textContent.replace(/\s+/g, ' '),
    }));
    conferir('a página abre com o campo da senha e o botão',
      porta.temCampo && porta.temBotao, porta);
    conferir('…e NENHUM dado antes da senha', porta.temConteudo === false
      && !/Planejamento|Aula 06|Mari/.test(porta.texto), porta.texto.slice(0, 140));

    /* ── 2. A SENHA ERRADA ──────────────────────────────────────────────────────────────── */
    await pg.type('#senha', '0000');
    await pg.evaluate(() => document.querySelector('#porta button').click());
    await new Promise((r) => setTimeout(r, 700));
    const depoisErrada = await pg.evaluate(() => ({
      aviso: (document.getElementById('aviso-do-professor') || {}).textContent || '',
      temConteudo: !document.getElementById('conteudo').hidden,
      textoDoConteudo: (document.getElementById('conteudo') || {}).textContent || '',
    }));
    conferir('a senha errada é recusada, e a frase aparece',
      /recusada/i.test(depoisErrada.aviso), depoisErrada.aviso);
    conferir('…e o conteúdo não entra', depoisErrada.temConteudo === false
      && !/Planejamento/.test(depoisErrada.textoDoConteudo), depoisErrada.textoDoConteudo.slice(0, 80));

    /* ── 3. A SENHA CERTA ───────────────────────────────────────────────────────────────── */
    await pg.evaluate(() => { document.getElementById('senha').value = ''; });
    await pg.type('#senha', '2805');
    await pg.evaluate(() => document.querySelector('#porta button').click());
    await new Promise((r) => setTimeout(r, 1200));
    const depoisCerta = await pg.evaluate(() => {
      const alvo = document.getElementById('conteudo');
      return {
        temConteudo: !alvo.hidden,
        portaEscondida: Boolean(document.getElementById('porta-caixa').hidden),
        abas: [...alvo.querySelectorAll('.aba')].map((b) => b.textContent),
        selecionada: (alvo.querySelector('.aba[aria-selected="true"]') || {}).textContent || '',
        painelAberto: Boolean(alvo.querySelector('[role="tabpanel"]:not([hidden])')),
      };
    });
    conferir('a senha certa abre o conteúdo', depoisCerta.temConteudo === true, depoisCerta);
    conferir('…e a porta sai da frente', depoisCerta.portaEscondida === true, depoisCerta.portaEscondida);
    conferir('…e as cinco abas estão lá, com os nomes do plano',
      depoisCerta.abas.join(' · ') === 'Planejamento · Execução · Alunas · Instrumento · Caderno',
      depoisCerta.abas);
    conferir('…e a primeira está aberta', depoisCerta.selecionada === 'Planejamento'
      && depoisCerta.painelAberto === true, depoisCerta);

    /* ── 4. AS ABAS TROCAM (é aqui que o script injetado se prova) ──────────────────────── */
    await pg.evaluate(() => {
      const b = [...document.querySelectorAll('#conteudo .aba')].find((x) => x.textContent === 'Alunas');
      if (b) b.click();
    });
    await new Promise((r) => setTimeout(r, 400));
    const trocada = await pg.evaluate(() => {
      const alvo = document.getElementById('conteudo');
      const abas = [...alvo.querySelectorAll('.aba')];
      const abertos = [...alvo.querySelectorAll('[role="tabpanel"]')]
        .filter((p) => !p.hasAttribute('hidden')).map((p) => p.id);
      return {
        selecionada: (alvo.querySelector('.aba[aria-selected="true"]') || {}).textContent || '',
        quantasSelecionadas: abas.filter((b) => b.getAttribute('aria-selected') === 'true').length,
        abertos,
        textoDoAberto: (document.getElementById('painel-alunas') || {}).textContent || '',
      };
    });
    conferir('o clique na aba «Alunas» a seleciona', trocada.selecionada === 'Alunas', trocada.selecionada);
    conferir('…uma só selecionada de cada vez', trocada.quantasSelecionadas === 1, trocada.quantasSelecionadas);
    conferir('…e um só painel aberto, o dela', trocada.abertos.join(',') === 'painel-alunas', trocada.abertos);
    conferir('…com o conteúdo dela lá dentro', /Mari|Vavá/.test(trocada.textoDoAberto),
      trocada.textoDoAberto.slice(0, 100));

    /* ── 5. A CAIXINHA DA AULA ABRE O PAINEL ────────────────────────────────────────────────
     *
     * A linha da aula passou a ser a da listagem, com as caixinhas da casa (11/12/2026). Uma
     * caixinha que muda o `aria-expanded` e não abre nada é um botão morto — e o script que as abre
     * é o da casa (`SCRIPT_DAS_CAIXAS`), que viaja com o corpo e é religado pela casca. */
    await pg.evaluate(() => {
      const b = [...document.querySelectorAll('#conteudo .aba')].find((x) => x.textContent === 'Execução');
      if (b) b.click();
    });
    await new Promise((r) => setTimeout(r, 300));
    const antesDaCaixa = await pg.evaluate(() => {
      const b = document.querySelector('#painel-execucao .trio-item[data-balao="marcas"]');
      return { existe: Boolean(b), aberto: b ? b.getAttribute('aria-expanded') : null };
    });
    await pg.evaluate(() => {
      const b = document.querySelector('#painel-execucao .trio-item[data-balao="marcas"]');
      if (b) b.click();
    });
    await new Promise((r) => setTimeout(r, 300));
    const depoisDaCaixa = await pg.evaluate(() => {
      const b = document.querySelector('#painel-execucao .trio-item[data-balao="marcas"]');
      const p = document.querySelector('#painel-execucao .trio-painel[data-painel="marcas"]');
      return {
        expandido: b ? b.getAttribute('aria-expanded') : null,
        visivel: p ? !p.hidden : false,
        altura: p ? Math.round(p.getBoundingClientRect().height) : 0,
        texto: p ? p.textContent.replace(/\s+/g, ' ').trim().slice(0, 90) : '',
      };
    });
    conferir('a caixinha das marcas existe na linha da aula', antesDaCaixa.existe === true, antesDaCaixa);
    conferir('…e o toque abre o painel dela, com altura medida',
      depoisDaCaixa.expandido === 'true' && depoisDaCaixa.visivel === true
        && depoisDaCaixa.altura > 10,
      depoisDaCaixa);
    conferir('…e o painel diz o bloco e as marcas', /marca/i.test(depoisDaCaixa.texto),
      depoisDaCaixa.texto);

    /* ── 6. A CASCA É A DA CASA, e isso MEDE-SE ─────────────────────────────────────────────
     *
     * O defeito que ela viu era visual — «completamente fora do padrão» —, e um texto certo numa
     * casca errada continua a ser o defeito. O que se mede é a GEOMETRIA: a coluna do documento
     * (900px menos o `padding` da folha) e o título na serifa do sistema. O cartão de estado dava
     * 544px (`34rem`) e um corpo em serifa de 17px sem `h1` de documento. */
    await pg.goto(`http://127.0.0.1:${PORTA}/sem-js`, { waitUntil: 'networkidle0' });
    const geometria = await pg.evaluate(() => {
      const c = document.querySelector('main > .conteudo');
      const h = document.querySelector('header.doc h1');
      const cs = h ? getComputedStyle(h) : null;
      const folhas = [...document.styleSheets].map((f) => f.href || '').join(' ');
      return {
        largura: c ? Math.round(c.getBoundingClientRect().width) : 0,
        temFolha: /\/assets\/style\.css/.test(folhas),
        titulo: h ? h.textContent.trim() : '',
        tamanhoDoTitulo: cs ? parseFloat(cs.fontSize) : 0,
        fileteDoTitulo: cs ? parseFloat(cs.borderBottomWidth) : 0,
        temEstiloProprio: Boolean(document.querySelector('style')),
      };
    });
    conferir('a página veste a folha da casa (e não um cartão de estado)',
      geometria.temFolha === true && geometria.largura > 700, geometria);
    /* As duas medidas são as da folha e não as do cartão de estado: o `header.doc h1` é 31px com
     * filete de 2px em baixo; o `h1` do estado é `1.5rem` (24px) e não tem filete. É o número que
     * distingue «documento da casa» de «cartão de estado». */
    conferir('…e o título é o de documento, com o filete de 31px da folha',
      geometria.titulo === 'Relatórios do ciclo' && geometria.tamanhoDoTitulo === 31
        && geometria.fileteDoTitulo === 2, geometria);
    conferir('…e não há `<style>` próprio na página — o desenho vem todo da folha',
      geometria.temEstiloProprio === false, geometria.temEstiloProprio);

    conferir('nenhum erro de JavaScript subiu sem resposta', erros.length === 0, erros.slice(0, 3));
  } finally {
    await nav.close();
    servidor.close();
  }

  console.log('\n' + n + ' verificações, ' + falhas + ' falha(s)');
  process.exit(falhas ? 1 : 0);
})().catch((e) => {
  console.log('  FALHA a prova não correu: ' + (e && e.message));
  process.exit(1);
});

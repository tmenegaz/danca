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
  console.log('A ÁREA DO PROFESSOR, NUM NAVEGADOR — a lista, o relatório da aula, e as abas\n');

  const { hashSenha, salAleatorio } = require(path.join(RAIZ, 'motor/nucleo/senha.js'));
  const sal = salAleatorio();
  const hash = await hashSenha('2805', sal);
  const env = envCom(new Map([
    ['bastidores/breu/dono', JSON.stringify({ professor_hash: hash, professor_sal: sal })],
    ['bastidores/breu/professores', JSON.stringify([{ slug: 'demi-plie', nome: 'Demi Plié' }])],
  ]));

  /* AS RESPOSTAS SÃO AS REAIS — saem das MESMAS funções que o Worker usa; o servidor desta bancada
   * só as entrega. Nada aqui reconstruói a regra.
   *
   * E NÃO HÁ MAIS CASCA NEM SENHA (11/12/2026). «Não tem isso. Tira isso de pedir senha.» A página
   * é servida em `GET`, inteira, e o que se mede é o que o browser recebe. */
  const PEDIDO_DA_AULA = new Request('https://breu.local/area-do-professor/relatorios/aula-06');
  const htmlDaAula = await (await producao.respostaDaAreaDoProfessor(
    PEDIDO_DA_AULA, env, '', null, '/area-do-professor/relatorios/aula-06', '06')).text();
  /* A MESMA PÁGINA COM BARRA — é a outra metade da lição do título preso: com barra, a altura é
   * medida e publicada; sem barra, é zero. As duas têm de valer, senão o «sem barra» seria uma
   * correcção que estraga o caso onde a barra existe. */
  const MENU = { coluna: [], barra: [{ tipo: 'link', rotulo: 'Bastidores', href: '/bastidores' }] };
  const htmlDoCiclo = await (await producao.respostaDaAreaDoProfessor(
    new Request('https://breu.local/area-do-professor/relatorios'), env, '', MENU,
    '/area-do-professor/relatorios', '')).text();
  /* A LISTA — a porta de entrada. É montada com um índice falso de uma aula: o que se mede é a
   * marcação e as acções, não o índice desta escola. */
  const aulasDadas = require(path.join(RAIZ, 'motor/servidor/aulas-dadas.js'));
  const lista = await aulasDadas.pagina({
    escola: 'breu', menu: null, pedido: '/area-do-professor/relatorios/',
    indice: { async porEscola() {
      return [{ ciclo: '01', variante: 'cortina-branca-bale-classico', professor: 'demi-plie',
        escola: 'Breu', numero: '06', data: '2026-12-16', duracao: 45, marco: 'dobra e estica',
        prazo: '2026-12-17T10:00', presentes: 2, ausentes: 0,
        lancada_em: '2026-12-16T11:00', ajustada_em: '' }];
    } },
  });
  const htmlDaLista = lista.html;

  let PORTA = 0;
  const FOLHA = fs.readFileSync(path.join(RAIZ, 'tools/templates/ciclo.css'), 'utf8');
  /* O `nav.js` TAMBÉM (11/12/2026). Sem ele, o pedido caía no `else` e recebia a página como se
   * fosse JavaScript — «Unexpected token '<'», um erro de consola que parece da página e é da
   * bancada. Um asset que não existe responde 404, e não HTML. */
  const NAVJS = fs.readFileSync(path.join(RAIZ, 'tools/templates/nav.js'), 'utf8');
  const paginas = {
    '/area-do-professor/relatorios': htmlDaLista,
    '/area-do-professor/relatorios/aula-06': htmlDaAula,
    '/ciclo': htmlDoCiclo,
  };
  const servidor = http.createServer(async (req, res) => {
    const caminho = req.url.split('?')[0];
    /* A FOLHA DA CASA, servida a sério: sem ela a geometria mediria uma página sem desenho, e a
     * prova diria «está tudo bem» sobre uma tela em Times New Roman do navegador. */
    if (caminho === '/assets/style.css') {
      res.writeHead(200, { 'Content-Type': 'text/css;charset=utf-8' });
      return res.end(FOLHA);
    }
    if (caminho === '/assets/nav.js') {
      res.writeHead(200, { 'Content-Type': 'application/javascript;charset=utf-8' });
      return res.end(NAVJS);
    }
    if (caminho.startsWith('/assets/fontes/')) {
      const arq = path.join(RAIZ, 'tools/templates/fontes', path.basename(caminho));
      if (fs.existsSync(arq)) {
        res.writeHead(200, { 'Content-Type': 'font/woff2' });
        return res.end(fs.readFileSync(arq));
      }
    }
    if (caminho === '/assets/favicon.svg') {
      res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
      return res.end(fs.readFileSync(path.join(RAIZ, 'tools/templates/marca/favicon.svg')));
    }
    if (caminho.startsWith('/assets/')) {
      res.writeHead(404, { 'Content-Type': 'text/plain;charset=utf-8' });
      return res.end('');
    }
    if (paginas[caminho]) {
      res.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' });
      return res.end(paginas[caminho]);
    }
    res.writeHead(404, { 'Content-Type': 'text/plain;charset=utf-8' });
    return res.end('');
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

    /* ── 1. A LISTA É A PORTA, e não há senha em lado nenhum ────────────────────────────── */
    await pg.goto(`http://127.0.0.1:${PORTA}/area-do-professor/relatorios`, { waitUntil: 'networkidle0' });
    const daLista = await pg.evaluate(() => ({
      titulo: (document.querySelector('header.doc h1') || {}).textContent || '',
      temSenha: Boolean(document.querySelector('input[type="password"]')),
      temFormularioDePorta: Boolean(document.getElementById('porta')),
      relatorios: [...document.querySelectorAll('.trio-acoes a')].map((a) => a.textContent.trim()),
      destinos: [...document.querySelectorAll('.trio-acoes a')].map((a) => a.getAttribute('href')),
      texto: document.body.textContent.replace(/\s+/g, ' '),
    }));
    conferir('a lista abre sem senha nenhuma', daLista.temSenha === false
      && daLista.temFormularioDePorta === false, daLista.texto.slice(0, 120));
    conferir('…e chama-se «Relatórios do professor»', daLista.titulo === 'Relatórios do professor',
      daLista.titulo);
    conferir('…e cada aula abre o relatório dela', daLista.destinos.indexOf(
      '/area-do-professor/relatorios/aula-06') !== -1 && daLista.relatorios.indexOf(
      'Abrir o relatório') !== -1, daLista.destinos);

    /* ── 2. O RELATÓRIO DE UMA AULA, servido inteiro ────────────────────────────────────── */
    await pg.goto(`http://127.0.0.1:${PORTA}/area-do-professor/relatorios/aula-06`,
      { waitUntil: 'networkidle0' });
    const daAula = await pg.evaluate(() => {
      const c = document.querySelector('main > .conteudo');
      const h = document.querySelector('header.doc h1');
      const cs = h ? getComputedStyle(h) : null;
      return {
        titulo: h ? h.textContent.trim() : '',
        largura: c ? Math.round(c.getBoundingClientRect().width) : 0,
        tamanhoDoTitulo: cs ? parseFloat(cs.fontSize) : 0,
        filete: cs ? parseFloat(cs.borderBottomWidth) : 0,
        temEstiloProprio: Boolean(document.querySelector('style')),
        abas: [...document.querySelectorAll('.aba')].map((b) => b.textContent.trim()),
        selecionada: (document.querySelector('.aba[aria-selected="true"]') || {}).textContent || '',
        painelAberto: [...document.querySelectorAll('[role="tabpanel"]')]
          .filter((p) => !p.hasAttribute('hidden')).map((p) => p.id),
        aulas: [...document.querySelectorAll('#painel-execucao .trio-plano b')]
          .map((b) => b.textContent.trim()),
        voltar: Boolean(document.querySelector('main a[href*="relatorios"]')),
        temSenha: Boolean(document.querySelector('input[type="password"]')),
      };
    });
    conferir('o relatório da aula abre com o título da aula', daAula.titulo === 'Relatório da aula 06',
      daAula.titulo);
    conferir('…com a folha da casa (e nenhum `<style>` próprio)',
      daAula.largura > 700 && daAula.tamanhoDoTitulo === 31 && daAula.filete === 2
        && daAula.temEstiloProprio === false, daAula);
    conferir('…as cinco abas, e não uma senha', daAula.abas.length === 5 && daAula.temSenha === false,
      daAula.abas);
    conferir('…a abrir na aba da aula, que é «Execução»',
      daAula.selecionada === 'Execução' && daAula.painelAberto.join(',') === 'painel-execucao',
      daAula);
    conferir('…e só a aula pedida na lista', daAula.aulas.join(',') === 'Aula 06', daAula.aulas);
    conferir('…com o caminho de volta à lista', daAula.voltar === true, daAula.voltar);

    /* ── 3. AS ABAS TROCAM ──────────────────────────────────────────────────────────────── */
    await pg.evaluate(() => {
      const b = [...document.querySelectorAll('.aba')].find((x) => x.textContent === 'Alunas');
      if (b) b.click();
    });
    await new Promise((r) => setTimeout(r, 300));
    const trocada = await pg.evaluate(() => ({
      selecionada: (document.querySelector('.aba[aria-selected="true"]') || {}).textContent || '',
      abertos: [...document.querySelectorAll('[role="tabpanel"]')]
        .filter((p) => !p.hasAttribute('hidden')).map((p) => p.id),
      texto: (document.getElementById('painel-alunas') || {}).textContent || '',
    }));
    conferir('o clique na aba «Alunas» a seleciona', trocada.selecionada === 'Alunas', trocada);
    conferir('…e um só painel aberto, o dela', trocada.abertos.join(',') === 'painel-alunas', trocada.abertos);
    conferir('…e diz quem esteve nesta aula, e não «1 de 1»',
      /Quem esteve nesta aula/.test(trocada.texto) && !/1 de 1/.test(trocada.texto),
      trocada.texto.replace(/\s+/g, ' ').slice(0, 140));

    /* ── 4. A CAIXINHA DAS MARCAS ABRE O PAINEL ─────────────────────────────────────────── */
    await pg.goto(`http://127.0.0.1:${PORTA}/area-do-professor/relatorios/aula-06`,
      { waitUntil: 'networkidle0' });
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
        && depoisDaCaixa.altura > 10, depoisDaCaixa);
    conferir('…e o painel diz o bloco e as marcas', /marca/i.test(depoisDaCaixa.texto),
      depoisDaCaixa.texto);

    /* ── 5. A BARRA E O TÍTULO PRESO — a página que TEM barra ───────────────────────────── */
    await pg.goto(`http://127.0.0.1:${PORTA}/ciclo`, { waitUntil: 'networkidle0' });
    const comBarra = await pg.evaluate(() => ({
      alturaDaBarra: getComputedStyle(document.documentElement).getPropertyValue('--header-height').trim(),
      tituloPreso: document.querySelector('header.doc').classList.contains('titulo-fixo'),
      posicao: getComputedStyle(document.querySelector('header.doc')).position,
    }));
    conferir('com barra, a altura da barra é medida e o título prende-se',
      comBarra.tituloPreso === true && comBarra.posicao === 'sticky'
        && parseFloat(comBarra.alturaDaBarra) > 0, comBarra);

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

#!/usr/bin/env node
'use strict';

/*
 * provar-as-abas-da-pagina-da-aluna.js — as cinco abas TROCAM, num navegador (11/12/2026).
 *
 * PORQUE É UM FICHEIRO SEPARADO, e a razão é a lição desta tarde: três vezes hoje o HTML saiu certo
 * e a página não funcionou — um comentário sem o fecho comentou o script inteiro, e o botão de lançar
 * nunca aparecia. O que a `provar-a-pagina-da-aluna` mede é o TEXTO; o que esta mede é o
 * COMPORTAMENTO, e um não substitui o outro.
 *
 * Um navegador sem JavaScript veria a primeira aba e não trocava. É degradação aceitável — mas
 * então a página tem de ser honesta sobre isso, e é isso que aqui se mede antes de tudo: **a
 * primeira aba tem de estar visível sem script nenhum.**
 *
 *   node experimentos/provar-as-abas-da-pagina-da-aluna.js
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const { execSync } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const pagina = require(path.join(RAIZ, 'motor/servidor/pagina-da-aluna.js'));
const documento = require(path.join(RAIZ, 'motor/servidor/pagina-de-documento.js'));

const MARP = path.join(execSync('npm root -g').toString().trim(), '@marp-team/marp-cli');
const puppeteer = require(path.join(MARP, 'node_modules', 'puppeteer-core'));
const chrome = execSync('which google-chrome || which chromium || which chromium-browser || true')
  .toString().trim();

const DADOS = require(path.join(RAIZ, 'professores/demi-plie/ciclos',
  'ciclo-01-breu-cortina-branca-bale-classico-dados.json'));
const PO = require(path.join(RAIZ, 'publicacao/breu/cortina-branca-bale-classico/po-01.json'));
const PLANO = require(path.join(RAIZ, 'publicacao/breu/cortina-branca-bale-classico/plano-01.json'));
const META = require(path.join(RAIZ, 'publicacao/breu/cortina-branca-bale-classico/ciclos.json')).ciclos[0];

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

const montada = pagina.paginaDaAluna({
  alunaId: 'vava', apelido: 'Vavá', escola: 'breu', escolaNome: 'Breu',
  modalidade: 'Balé clássico', professorNome: 'Demi Plié',
  regua: PLANO.reguaDaRubrica,
  ciclos: [{ meta: META, dados: DADOS, po: PO, plano: PLANO }],
  anamneses: [{ id: 'a', alunaId: 'vava', quando: '2026-12-04T07:57:00Z',
    professor: 'demi-plie', respostas: { 'o tendu': 'Bom' } }],
});

/* A CASCA É A QUE A ROTA SERVE (11/12/2026) — a de documento, com o script das abas. Enquanto isto
 * era `paginaEstado(corpo)`, os scripts ficavam de fora (eles viajam em `montada.scripts`) e a
 * prova media uma página que já ninguém serve: as abas existiam e não trocavam. */
const html = documento.paginaDeDocumento({
  titulo: montada.titulo,
  subtitulo: montada.subtitulo,
  ficha: montada.ficha,
  corpo: montada.corpo,
  nav: '',
  scripts: montada.scripts || [],
  noindex: true,
});

/* OS ASSETS SÃO SERVIDOS A SÉRIO (11/12/2026). A página passou a ser a de documento, e por isso
 * pede `/assets/style.css` e `/assets/nav.js`; um servidor que devolvesse a página a tudo isso daria
 * «Unexpected token '<'» — um erro de consola que parece da página e é da bancada. */
const FOLHA = require('fs').readFileSync(path.join(RAIZ, 'tools/templates/ciclo.css'), 'utf8');
const NAVJS = require('fs').readFileSync(path.join(RAIZ, 'tools/templates/nav.js'), 'utf8');
const srv = http.createServer((req, res) => {
  const caminho = String(req.url || '/').split('?')[0];
  if (caminho === '/assets/style.css') {
    res.setHeader('content-type', 'text/css; charset=utf-8');
    return res.end(FOLHA);
  }
  if (caminho === '/assets/nav.js') {
    res.setHeader('content-type', 'application/javascript; charset=utf-8');
    return res.end(NAVJS);
  }
  /* AS FONTES E O ÍCONE também (11/12/2026): a folha pede `fontes/…` ao lado dela, e a página pede
   * o favicon. Os três 404 apareciam como «erro de consola» e a prova não distingue um asset que
   * falta de um script que rebenta. */
  if (caminho.startsWith('/assets/fontes/')) {
    const arq = path.join(RAIZ, 'tools/templates/fontes', path.basename(caminho));
    if (require('fs').existsSync(arq)) {
      res.setHeader('content-type', 'font/woff2');
      return res.end(require('fs').readFileSync(arq));
    }
  }
  if (caminho === '/assets/favicon.svg') {
    res.setHeader('content-type', 'image/svg+xml');
    return res.end(require('fs').readFileSync(path.join(RAIZ, 'tools/templates/marca/favicon.svg')));
  }
  if (caminho.startsWith('/assets/')) {
    res.statusCode = 404;
    return res.end('');
  }
  res.setHeader('content-type', 'text/html; charset=utf-8');
  return res.end(html);
});

(async () => {
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = 'http://127.0.0.1:' + srv.address().port;
  console.log('\nA página da aluna, num navegador — ' + base);

  const nav = await puppeteer.launch({ executablePath: chrome || undefined, headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  try {
    const pg = await nav.newPage();
    await pg.setViewport({ width: 420, height: 900 });
    const erros = [];
    pg.on('pageerror', (e) => erros.push(e.message));
    pg.on('console', (m) => { if (m.type() === 'error') erros.push('console: ' + m.text()); });
    await pg.goto(base, { waitUntil: 'networkidle0' });

    const visivel = (id) => pg.evaluate((i) => {
      const p = document.getElementById('painel-' + i);
      if (!p) return null;
      const r = p.getBoundingClientRect();
      return r.height > 0 && r.width > 0;
    }, id);

    conferir('a página abre na primeira aba, e ela está visível',
      (await visivel('trabalhei')) === true);
    conferir('…e as outras quatro estão escondidas',
      (await visivel('como-estou')) === false
      && (await visivel('espera')) === false
      && (await visivel('anamnese')) === false
      && (await visivel('avaliacoes')) === false);

    /* O CLIQUE TROCA DE ABA — e é isto que o HTML sozinho não garante. */
    const abrir = async (id) => {
      await pg.click('#aba-' + id);
      await new Promise((r) => setTimeout(r, 150));
      return { alvo: await visivel(id), primeira: await visivel('trabalhei') };
    };

    let r = await abrir('como-estou');
    conferir('clicar «Como estou» mostra o painel dela', r.alvo === true, r);
    conferir('…e esconde o da primeira', r.primeira === false, r);

    r = await abrir('anamnese');
    conferir('clicar «A minha anamnese» mostra o painel dela', r.alvo === true, r);

    r = await abrir('avaliacoes');
    conferir('clicar «As avaliações» mostra o painel dela', r.alvo === true, r);

    r = await abrir('espera');
    conferir('clicar «O que se espera de mim» mostra o painel dela', r.alvo === true, r);

    /* A MARCA DE ACESSIBILIDADE ACOMPANHA — não é só o `hidden` que muda. */
    const marcada = await pg.evaluate(() => {
      const b = document.getElementById('aba-espera');
      return b && b.getAttribute('aria-selected');
    });
    conferir('a aba aberta leva `aria-selected="true"`', marcada === 'true', marcada);

    const soUma = await pg.evaluate(() => document.querySelectorAll('.aba[aria-selected="true"]').length);
    conferir('…e só UMA aba está marcada de cada vez', soUma === 1, soUma);

    /* NO TELEMÓVEL, AS ABAS NÃO ESTOURAM A LARGURA. É o mesmo cuidado do «a partir do quarto nicho,
     * duas colunas» — a página tem de caber num ecrã de 360 px. */
    await pg.setViewport({ width: 360, height: 800 });
    await new Promise((r2) => setTimeout(r2, 200));
    const estoura = await pg.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    conferir('a 360 px a página não estoura na horizontal', estoura === false);

    /* O TÍTULO PRESO SEM BARRA — a página da aluna não tem barra, e o conteúdo passava VISÍVEL por
     * baixo do título (11/12/2026). «Rolo, fica só Mari um pouco abaixo do topo e eu consigo ver o que
     * tá rolando por trás dela.» A causa era a altura da barra: 120px no padrão da folha, porque o
     * `nav.js` sai antes de a publicar quando não há barra. A casca publica zero, e o título encosta
     * ao topo. O que se mede é a geometria depois de rolar — não o atributo. */
    await pg.setViewport({ width: 1280, height: 800 });
    await pg.evaluate(() => window.scrollTo(0, 600));
    await new Promise((r2) => setTimeout(r2, 350));
    const preso = await pg.evaluate(() => {
      const h = document.querySelector('header.doc');
      const r = h.getBoundingClientRect();
      return {
        alturaDaBarra: getComputedStyle(document.documentElement)
          .getPropertyValue('--header-height').trim(),
        topo: Math.round(r.top),
        altura: Math.round(r.height),
        fundo: getComputedStyle(h).backgroundColor,
        posicao: getComputedStyle(h).position,
      };
    });
    conferir('sem barra, a altura da barra é ZERO (não os 120px do padrão)',
      parseFloat(preso.alturaDaBarra) === 0, preso.alturaDaBarra);
    conferir('…e o título preso encosta ao topo, com fundo opaco (nada passa por baixo)',
      preso.posicao === 'sticky' && preso.topo === 0 && preso.altura > 10
        && !/rgba\(0, 0, 0, 0\)/.test(preso.fundo), preso);

    conferir('nenhum erro de JavaScript', erros.length === 0, erros.slice(0, 4));
  } finally {
    await nav.close();
    srv.close();
  }

  console.log('');
  if (falhas) {
    console.log(`FALHOU — ${falhas} de ${n} asserções.`);
    process.exit(1);
  }
  console.log(`OK — ${n} asserções.`);
})();

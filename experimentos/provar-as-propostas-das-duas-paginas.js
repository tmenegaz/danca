#!/usr/bin/env node
'use strict';

/*
 * provar-as-propostas-das-duas-paginas.js — a bancada das duas páginas existe, e ABRE (11/12/2026).
 *
 * O QUE ELA DISSE, e é a razão desta prova existir: «A última vez que você me entregou o código do
 * experimento, ele tava quebrado. […] o experimento precisa funcionar, porque não pode me entregar o
 * experimento quebrado.» Uma bancada que não abre não é uma proposta: é um ficheiro.
 *
 * O QUE SE MEDE, e a §2 é a que responde ao pedido dela:
 *
 *   1. A BANCADA É CONSTRUÍDA — o `construir.js` escreve as duas páginas, e as duas estão no
 *      índice (senão ninguém as acha).
 *   2. A CASCA É A DO DOCUMENTO, e não a de estado — `header.doc` com o `<h1>` da casa, a barra do
 *      menu, a coluna, e a `.conteudo`. É a correcção do defeito que ela viu: «completamente fora
 *      do padrão».
 *   3. AS CINCO ABAS SÃO AS QUE ELA NOMEOU — Planejamento · Execução · Alunas · Instrumento ·
 *      Caderno, e O que trabalhei · Como estou · O que se espera de mim · A minha anamnese · As
 *      avaliações. As da folha (`.aba`), e não uma segunda invenção de abas.
 *   4. O QUE ELA MANDOU TIRAR NÃO ESTÁ LÁ — «O que se quer alcançar» não aparece em nenhuma das
 *      duas, e «os marcos por aula» aparece **uma vez** em cada uma (o vocabulário da casa, e uma
 *      lista só).
 *   5. AS LISTAGENS E OS NICHOS ESTÃO LÁ — a `.trio-item` é a peça da casa, e a Execução tem uma
 *      linha por aula com as três caixas.
 *   6. ABRE NUM NAVEGADOR SEM ERRO — sem `pageerror`, sem pedido falhado (incluindo a fonte, que
 *      era 404 em `file://` até hoje), e o clique numa aba TROCA o painel.
 *   7. AS TRÊS OPÇÕES MONTAM — clicar em B e em C troca a página, e cada uma continua coerente
 *      (B sem abas e com cinco secções; C com abas e as caixas dentro).
 *
 *   node experimentos/propostas/provar-as-propostas-das-duas-paginas.js
 */

const fs = require('fs');
const path = require('path');
const { execFileSync, execSync } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const BANCADA = path.join(RAIZ, 'experimentos', 'propostas');
const PROFESSOR = path.join(BANCADA, 'proposta-relatorios-do-professor.html');
const ALUNA = path.join(BANCADA, 'proposta-pagina-da-aluna.html');
const INDICE = path.join(BANCADA, 'index.html');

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

const semTags = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

(async () => {
  console.log('AS DUAS PÁGINAS NA BANCADA — e a bancada abre\n');

  /* ── 1. A BANCADA É CONSTRUÍDA ─────────────────────────────────────────────────────────── */
  /* O construtor é o MESMO que o `publicar.yml` corre. Uma prova que montasse as páginas por
   * outra via mediria a prova, e o que se quer medir é o ficheiro que chega à mão dela. */
  const saida = execFileSync(process.execPath, [path.join(BANCADA, 'construir.js')],
    { encoding: 'utf8', cwd: RAIZ, maxBuffer: 16 * 1024 * 1024 });
  conferir('o construtor escreve a página do professor',
    /proposta-relatorios-do-professor\.html/.test(saida), saida.split('\n').slice(-6));
  conferir('…e a da aluna', /proposta-pagina-da-aluna\.html/.test(saida));
  conferir('…e as duas ficam no índice, senão ninguém as acha',
    fs.readFileSync(INDICE, 'utf8').indexOf('proposta-relatorios-do-professor.html') !== -1
    && fs.readFileSync(INDICE, 'utf8').indexOf('proposta-pagina-da-aluna.html') !== -1);

  for (const [rotulo, arquivo] of [['do professor', PROFESSOR], ['da aluna', ALUNA]]) {
    const html = fs.readFileSync(arquivo, 'utf8');

    /* ── 2. A CASCA É A DO DOCUMENTO ─────────────────────────────────────────────────────── */
    conferir('a página ' + rotulo + ' tem a casca do documento (header.doc, .conteudo)',
      /<header class="doc">/.test(html) && /class="conteudo"/.test(html), null);
    conferir('…e a barra do menu e a coluna da casa',
      /class="topnav"/.test(html) && /class="coluna"/.test(html), null);
    /* A CASCA DE ESTADO É A QUE ELA VIU — o cartão branco centrado. Não pode ser a da proposta. */
    const temCascaDeEstado = (html.match(/data-tela="estado"/g) || []).length > 0
      && !/data-tela="documento"/.test(html);
    conferir('…e NÃO a casca das páginas de estado (o cartão branco centrado)',
      !temCascaDeEstado, null);
    conferir('…e traz a folha verdadeira embutida (o `ciclo.css`)',
      html.indexOf('--burgundy') !== -1 && html.indexOf('.trio-item') !== -1, null);
    conferir('…e a fonte da casa vai DENTRO da página, e não por caminho',
      /url\(data:font\/woff2;base64,/.test(html)
      && !/url\('fontes\//.test(html) && !/url\('\.\.\/assets\/fontes\//.test(html), null);
  }

  const prof = fs.readFileSync(PROFESSOR, 'utf8');
  const aluna = fs.readFileSync(ALUNA, 'utf8');

  /* ── 3. AS CINCO ABAS SÃO AS QUE ELA NOMEOU ───────────────────────────────────────────── */
  const ABAS_DO_PROFESSOR = ['Planejamento', 'Execução', 'Alunas', 'Instrumento', 'Caderno'];
  const ABAS_DA_ALUNA = ['O que trabalhei', 'Como estou', 'O que se espera de mim',
    'A minha anamnese', 'As avaliações'];
  ABAS_DO_PROFESSOR.forEach((t) => conferir('a proposta do professor tem a aba «' + t + '»',
    prof.indexOf('>' + t + '</button>') !== -1));
  ABAS_DA_ALUNA.forEach((t) => conferir('a proposta da aluna tem a aba «' + t + '»',
    aluna.indexOf('>' + t + '</button>') !== -1));
  conferir('…e são as abas da FOLHA (`nav.abas` + `button.aba`), e não uma segunda invenção',
    /<nav class="abas" role="tablist"/.test(prof) && /<nav class="abas" role="tablist"/.test(aluna)
    && /class="aba"/.test(prof) && /class="aba-painel"/.test(prof));

  /* ── 4. O QUE ELA MANDOU TIRAR NÃO ESTÁ LÁ ─────────────────────────────────────────────── */
  conferir('«O que se quer alcançar» NÃO aparece na página do professor',
    prof.indexOf('O que se quer alcançar') === -1);
  conferir('…nem na da aluna', aluna.indexOf('O que se quer alcançar') === -1);
  /* O FICHEIRO TEM AS TRÊS OPÇÕES dentro (o construtor as monta todas, e a bancada troca), por isso
   * a contagem no texto do ficheiro mede três páginas. A que INTERESSA é a que se LÊ: uma vez por
   * página montada. Essa conta faz-se no navegador, abaixo, com o `innerText` do que está à vista. */
  conferir('«Os marcos por aula» não se multiplica nas opções — quatro por três páginas, e não mais',
    (prof.match(/Os marcos por aula/g) || []).length === 4,
    (prof.match(/Os marcos por aula/g) || []).length);
  conferir('«O horizonte» está nas duas — é o objetivo de conjunto do PO',
    prof.indexOf('O horizonte') !== -1 && aluna.indexOf('O horizonte') !== -1);

  /* ── 5. AS LISTAGENS E OS NICHOS ──────────────────────────────────────────────────────── */
  conferir('a Execução usa a linha de listagem da casa (`.trio-plano`)',
    /class="trio-plano"/.test(prof), null);
  conferir('…com as três caixinhas por aula (`.trio-item`)', /class="trio-item"/.test(prof), null);
  conferir('…e uma por aula, seis aulas', (prof.match(/class="trio-plano"/g) || []).length === 6,
    (prof.match(/class="trio-plano"/g) || []).length);
  conferir('o bloco é dito nas marcas (Barra · Centro · Musicalidade) — sem ele, duas marcas iguais '
    + 'com valores opostos leem-se como contradição',
    /<h3>Barra<\/h3>/.test(aluna) && /<h3>Centro<\/h3>/.test(aluna));
  conferir('a página da aluna não mostra a chave interna como nome',
    !/perna ed 1\b(?!\s*[○●])/.test(semTags(aluna)), null);
  conferir('…e diz o primeiro registo e o de agora («contra a linha de base»)',
    aluna.indexOf('Onde eu estava, e onde estou') !== -1
    && aluna.indexOf('Primeiro registo') !== -1);

  /* ── 6 e 7. ABRE NUM NAVEGADOR, E AS TRÊS OPÇÕES MONTAM ───────────────────────────────── */
  let puppeteer = null;
  let chrome = '';
  try {
    const MARP = path.join(execSync('npm root -g').toString().trim(), '@marp-team/marp-cli');
    puppeteer = require(path.join(MARP, 'node_modules', 'puppeteer-core'));
    chrome = execSync('which google-chrome || which chromium || which chromium-browser || true')
      .toString().trim();
  } catch (e) { puppeteer = null; }

  if (!puppeteer) {
    conferir('há um navegador para medir a bancada', false, 'puppeteer não encontrado');
  } else {
    const nav = await puppeteer.launch({ executablePath: chrome || undefined, headless: 'new',
      args: ['--no-sandbox', '--disable-dev-shm-usage'] });
    try {
      const pg = await nav.newPage();
      await pg.setViewport({ width: 1280, height: 900 });

      for (const [rotulo, arquivo, abas] of [['do professor', PROFESSOR, ABAS_DO_PROFESSOR],
        ['da aluna', ALUNA, ABAS_DA_ALUNA]]) {
        const erros = [];
        const falhados = [];
        pg.removeAllListeners('pageerror');
        pg.removeAllListeners('requestfailed');
        pg.on('pageerror', (e) => erros.push(e.message));
        pg.on('requestfailed', (q) => falhados.push(q.url().slice(0, 80)));

        await pg.goto('file://' + arquivo, { waitUntil: 'networkidle0' });
        await new Promise((r) => setTimeout(r, 400));

        conferir('a página ' + rotulo + ' abre sem um erro de JavaScript', erros.length === 0, erros);
        conferir('…e sem nenhum pedido falhado (a fonte vai embutida)', falhados.length === 0,
          falhados);

        /* A BANCADA ABRE — é o que ela viu falhar da última vez. */
        const bancada = await pg.evaluate(() => {
          const p = document.getElementById('bancada');
          return { existe: Boolean(p), visivel: Boolean(p) && !p.hidden,
            opcoes: [...document.querySelectorAll('.bancada-opcoes button')].map((b) => b.dataset.escolha) };
        });
        conferir('…e o painel das propostas abre, com as três opções',
          bancada.existe && bancada.visivel && bancada.opcoes.join('') === 'ABC', bancada);

        /* VER A PÁGINA — o gesto que fecha o painel e deixa a proposta à vista. */
        await pg.evaluate(() => { const b = document.getElementById('bancada-ver'); if (b) b.click(); });
        await new Promise((r) => setTimeout(r, 250));

        const antes = await pg.evaluate(() => ({
          selecionada: (document.querySelector('.aba[aria-selected="true"]') || {}).textContent,
          abertos: document.querySelectorAll('.aba-painel:not([hidden])').length,
          h1: (document.querySelector('header.doc h1') || {}).textContent,
          /* UMA VEZ, na página montada. No FICHEIRO são quatro porque ele traz as três opções, e o
           * `innerText` não serve: na página da aluna o título vive numa aba que nasce fechada.
           * A conta é sobre os TÍTULOS do documento — o que o leitor vê quando chega à secção. */
          marcos: [...document.querySelectorAll('h2, h3')]
            .filter((h) => /^Os marcos por aula$/.test(h.textContent.trim())).length,
        }));
        conferir('depois de «Ver a página», a primeira aba está aberta e o título é o da casa',
          antes.selecionada === abas[0] && antes.abertos === 1 && Boolean(antes.h1), antes);
        /* «Os marcos por aula» UMA vez na página que se lê — o vocabulário da casa, uma lista só.
         * É o defeito que ela viu: «O que se quer alcançar» E «os marcos aula-aula» a dizer a
         * mesma coisa com dois títulos. */
        conferir('…e «Os marcos por aula» aparece UMA vez na página que se lê',
          antes.marcos === 1, { marcos: antes.marcos, h2: antes.quantosH2 });

        /* O CLIQUE TROCA O PAINEL — sem isto as abas eram desenho. */
        await pg.evaluate(() => {
          const a = [...document.querySelectorAll('.aba')];
          if (a[1]) a[1].click();
        });
        await new Promise((r) => setTimeout(r, 250));
        const depois = await pg.evaluate(() => ({
          selecionada: (document.querySelector('.aba[aria-selected="true"]') || {}).textContent,
          abertos: document.querySelectorAll('.aba-painel:not([hidden])').length,
          texto: ((document.querySelector('.aba-painel:not([hidden])') || {}).textContent || '').trim(),
        }));
        conferir('…e o clique na segunda aba troca o painel', depois.selecionada === abas[1]
          && depois.abertos === 1 && depois.texto.length > 40, depois);

        /* AS TRÊS OPÇÕES MONTAM. */
        for (const opcao of ['B', 'C']) {
          await pg.evaluate((o) => {
            const b = document.querySelector('.bancada-opcoes button[data-escolha="' + o + '"]');
            if (b) b.click();
          }, opcao);
          await new Promise((r) => setTimeout(r, 350));
          const m = await pg.evaluate(() => ({
            opcao: document.documentElement.dataset.opcao,
            abas: document.querySelectorAll('.aba').length,
            secs: document.querySelectorAll('section.caixa').length,
            h2: (document.querySelector('h2') || {}).textContent || '',
          }));
          if (opcao === 'B') {
            conferir('a opção B monta: sem abas, e com as cinco secções seguidas',
              m.opcao === 'B' && m.abas === 0 && m.secs === 5, m);
          } else {
            conferir('a opção C monta: com as abas outra vez, e o conteúdo dentro',
              m.opcao === 'C' && m.abas === 5 && Boolean(m.h2), m);
          }
        }
        conferir('…e nenhuma opção levantou erro', erros.length === 0, erros);
      }

      /* O TELEMÓVEL — é lá que ela avalia, e é lá que uma grade de três caixinhas parte. */
      await pg.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
      await pg.goto('file://' + PROFESSOR, { waitUntil: 'networkidle0' });
      await new Promise((r) => setTimeout(r, 300));
      await pg.evaluate(() => { const b = document.getElementById('bancada-ver'); if (b) b.click(); });
      await pg.evaluate(() => { const a = [...document.querySelectorAll('.aba')]; if (a[1]) a[1].click(); });
      await new Promise((r) => setTimeout(r, 300));
      const mob = await pg.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        caixas: [...document.querySelectorAll('.trio-item')].slice(0, 3)
          .map((c) => Math.round(c.getBoundingClientRect().width)),
      }));
      conferir('a 390px a página não transborda na horizontal', mob.overflow === 0, mob);
      conferir('…e as três caixinhas da aula cabem lado a lado',
        mob.caixas.length === 3 && mob.caixas.every((w) => w > 60), mob.caixas);
    } finally {
      await nav.close();
    }
  }

  console.log('\n' + n + ' verificações, ' + falhas + ' falha(s)');
  process.exit(falhas ? 1 : 0);
})().catch((e) => {
  console.log('  FALHA a prova não correu: ' + (e && e.message));
  console.log(String(e && e.stack).split('\n').slice(0, 4).join('\n'));
  process.exit(1);
});

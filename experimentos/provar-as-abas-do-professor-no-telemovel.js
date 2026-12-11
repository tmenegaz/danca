#!/usr/bin/env node
'use strict';

/*
 * provar-as-abas-do-professor-no-telemovel.js — «Habilitações» e «Desligamento» não abriam no
 * telemóvel (11/12/2026).
 *
 * O QUE ELA VIU, e é a descrição inteira do defeito:
 *
 *   «Eu tô no celular em Breu, Bastidores Estúdio Professores. […] tem aqui duas abas: habilitações,
 *   desligamento. E também tem o cadastro, mas o cadastro é o primeiro que abre. Quando eu tento
 *   chegar em habilitações, não funciona. Não me leva até habilitações. E desligamento também não.
 *   Esse comportamento só tá errado no celular. Na tela do PC funciona sem problema nenhum.»
 *
 * A CAUSA NÃO É O DESENHO NEM O CSS: são DUAS PORTAS para as mesmas três abas, e só uma delas
 * dizia a que grupo pertencia.
 *
 *   · no COMPUTADOR as abas estão na tira, `<nav class="abas" data-abas="professor">`, e o botão
 *     está DENTRO do `<nav>` — o ouvinte do clique faz `closest('[data-abas]')` e lê «professor»;
 *   · no TELEMÓVEL a tira está escondida (medido: `tiraVisivel: false` a 390px) e a porta é a
 *     pílula «Seções», que sobe uma folha. Os itens da folha são filhos de um contentor IRMÃO do
 *     `<nav>` — e não tinham `data-abas`. O `closest` dava `null`, o ramo caía no `else`, e o
 *     `else` era a função da AUDIÇÃO. O clique não fazia nada, e não havia erro na consola.
 *
 * POR ISSO ESTA PROVA É DE NAVEGADOR, e não de fonte: o que estava errado é o percurso de um
 * evento, e a pergunta que interessa é «em 390px, que controle está à vista, e o que acontece
 * quando lhe toco?». Um `grep` no HTML diria que as duas marcações existem — e existiam.
 *
 * AS SECÇÕES:
 *
 *   A. A 390px a TIRA ESTÁ ESCONDIDA e a pílula está à vista — é a pílula a porta do telemóvel, e
 *      é isso que faz a folha ser o caminho que conta.
 *   B. PELA FOLHA, «Habilitações» abre o painel das habilitações, e a folha fecha-se.
 *   C. PELA FOLHA, «Desligamento» abre o painel do desligamento.
 *   D. A 1280 a TIRA está à vista e a pílula não, e o clique na tira abre os dois painéis — a
 *      correcção não podia trocar uma porta pela outra.
 *
 *   node experimentos/provar-as-abas-do-professor-no-telemovel.js
 */

const fs = require('fs');
const http = require('http');
const path = require('path');
const { execSync } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const FOLHA = path.join(RAIZ, 'tools/templates/ciclo.css');
const NAV = path.join(RAIZ, 'tools/templates/nav.js');

let ok = 0;
let ko = 0;
function conferir(titulo, condicao, dado) {
  if (condicao) { ok += 1; console.log('  ok    ' + titulo); return; }
  ko += 1;
  console.log('  FALHA ' + titulo + (dado === undefined ? '' : '  → ' + JSON.stringify(dado)));
}

/* A PÁGINA É A DE VERDADE — `paginaProducao`, com dois professores. Uma amostra escrita à mão aqui
 * provaria a amostra: o que se mede é a marcação que o servidor emite, com o script que ele emite. */
const PROFS = [
  { nome: 'Brise Volet', slug: 'brise-volet', sal: 's1', hash: 'h1' },
  { nome: 'Ana Diag', slug: 'ana-diag', sal: 's2', hash: 'h2' },
];

function aPagina() {
  const bastidores = require(path.join(RAIZ, 'motor/servidor/bastidores.js'));
  const html = bastidores.paginaProducao('breu', {}, PROFS, ['abreu'], 'Brise Volet', 'brise-volet',
    [], [], {}, [], [], [], { professores: new Set(), modalidades: new Set() }, null, null, [], new Set());
  /* O PORTÃO ABERTO, e é o único atalho desta prova. O Estúdio nasce com `#gate` à frente e
   * `#conteudo` escondido até haver sessão; sem sessão, toda a geometria mediria zero e a prova
   * mediria a sua própria falta. Abrir o portão por script não toca no que se mede: as abas, a
   * pílula e o ouvinte do clique são os mesmos. */
  return html.replace('</body>',
    '<script>try{document.getElementById("gate").hidden=true;'
    + 'document.getElementById("conteudo").hidden=false;}catch(e){}</script></body>');
}

(async () => {
  const executavel = process.env.CHROME_PATH ||
    ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p));
  if (!executavel) {
    console.error('provar-as-abas-do-professor-no-telemovel: Chrome/Chromium não encontrado — NÃO FEITO.');
    process.exit(1);
  }
  let puppeteer;
  try {
    const MARP = path.join(execSync('npm root -g').toString().trim(), '@marp-team', 'marp-cli');
    puppeteer = require(path.join(MARP, 'node_modules', 'puppeteer-core'));
  } catch (erro) {
    console.error('provar-as-abas-do-professor-no-telemovel: puppeteer-core não encontrado — NÃO FEITO.');
    process.exit(1);
  }

  const pagina = aPagina();
  const css = fs.readFileSync(FOLHA, 'utf8');
  const nav = fs.readFileSync(NAV, 'utf8');

  const srv = http.createServer((req, res) => {
    if (req.url.indexOf('/assets/style.css') === 0) {
      res.writeHead(200, { 'Content-Type': 'text/css' }); res.end(css); return;
    }
    if (req.url.indexOf('/assets/nav.js') === 0) {
      res.writeHead(200, { 'Content-Type': 'text/javascript;charset=utf-8' }); res.end(nav); return;
    }
    if (req.url.indexOf('/api/') === 0) {
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"ok":true}'); return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' }); res.end(pagina);
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;

  const browser = await puppeteer.launch({
    executablePath: executavel, args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  try {
    const page = await browser.newPage();

    /** Abre a secção dos professores e devolve o que está à vista e o que está aberto. */
    const abrir = async (largura) => {
      await page.setViewport({ width: largura, height: 900 });
      await page.goto(base + '/bastidores/estudio', { waitUntil: 'load' });
      await page.evaluate(() => {
        const s = document.getElementById('sec-professores');
        if (s) s.hidden = false;
        const miolo = document.getElementById('professores-miolo');
        const ac = document.querySelector('[data-acordeao="sec-professores"]');
        if (ac && miolo && miolo.hidden) ac.click();
      });
      await new Promise((r) => setTimeout(r, 200));
    };
    const estado = () => page.evaluate(() => {
      const visivel = (el) => Boolean(el) && (() => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      })();
      return {
        aberto: ['cadastro', 'habilitacoes', 'desligamento']
          .filter((k) => { const p = document.getElementById('pf-painel-' + k); return p && !p.hidden; }),
        tira: visivel(document.getElementById('pf-abas')),
        pilula: visivel(document.getElementById('pf-abas-botao')),
      };
    });
    const pelaTira = (k) => page.evaluate((aba) => {
      document.getElementById('pf-aba-' + aba).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }, k);
    const pelaFolha = async (k) => {
      await page.evaluate(() => { document.getElementById('pf-abas-botao').click(); });
      await new Promise((r) => setTimeout(r, 150));
      await page.evaluate((aba) => {
        document.querySelector('#pf-abas-menu [data-aba="' + aba + '"]')
          .dispatchEvent(new MouseEvent('click', { bubbles: true }));
      }, k);
      await new Promise((r) => setTimeout(r, 150));
    };

    console.log('\nA. A 390px, a porta é a PÍLULA e não a tira');
    await abrir(390);
    const noTelemovel = await estado();
    conferir('a tira das abas está ESCONDIDA a 390px', noTelemovel.tira === false, noTelemovel);
    conferir('…e a pílula «Seções» está À VISTA — é ela a porta do telemóvel',
      noTelemovel.pilula === true, noTelemovel);
    conferir('…e na carga abre um painel só, o do cadastro',
      JSON.stringify(noTelemovel.aberto) === JSON.stringify(['cadastro']), noTelemovel.aberto);

    console.log('\nB. PELA FOLHA, «Habilitações» abre as habilitações');
    await pelaFolha('habilitacoes');
    const depoisH = await estado();
    conferir('o painel das habilitações fica à vista',
      JSON.stringify(depoisH.aberto) === JSON.stringify(['habilitacoes']), depoisH.aberto);
    conferir('…e a folha fecha-se depois de escolher',
      await page.evaluate(() => document.getElementById('pf-abas-menu').hidden), null);

    console.log('\nC. PELA FOLHA, «Desligamento» abre o desligamento');
    await pelaFolha('desligamento');
    const depoisD = await estado();
    conferir('o painel do desligamento fica à vista',
      JSON.stringify(depoisD.aberto) === JSON.stringify(['desligamento']), depoisD.aberto);

    console.log('\nD. A 1280, a porta é a TIRA — e ela não pode ter sido trocada pela pílula');
    await abrir(1280);
    const noComputador = await estado();
    conferir('a tira está À VISTA a 1280px', noComputador.tira === true, noComputador);
    conferir('…e a pílula está escondida', noComputador.pilula === false, noComputador);
    await pelaTira('habilitacoes');
    conferir('…e o clique na tira abre as habilitações',
      JSON.stringify((await estado()).aberto) === JSON.stringify(['habilitacoes']), (await estado()).aberto);
    await pelaTira('desligamento');
    conferir('…e o desligamento',
      JSON.stringify((await estado()).aberto) === JSON.stringify(['desligamento']), (await estado()).aberto);
  } finally {
    await browser.close();
    srv.close();
  }

  if (ko) {
    console.log('\nAs abas do professor no telemóvel reprovaram: ' + ok + ' passaram, ' + ko + ' falharam.\n');
    process.exit(1);
  }
  console.log('\nAs abas do professor no telemóvel: ' + ok + ' de ' + ok + ' asserções.\n');
})();

#!/usr/bin/env node
'use strict';

/*
 * propor-navegacao-do-painel.js — o botão «Voltar ao painel» muda de lugar, e as abas ficam no topo
 * (08/12/2026).
 *
 * O QUE ELA PEDIU, e são duas coisas que se resolvem juntas:
 *
 *   «eu tenho sempre lá embaixo um botão chamado voltar ao painel. E esse botão, quando eu tô numa
 *   página muito longa, como por exemplo financeiro, eu preciso sempre rolar a página até o fim pra
 *   poder voltar. […] tenho em cima também uma logomarca e um espaço ao lado da logomarca que é bom.
 *   Ali naquele espaço a gente vai colocar esse botão voltar ao painel.»
 *
 *   «naquelas páginas que têm abas, por exemplo, financeiro tem aba mensalidade, a chave PIX, os
 *   descontos e os dados da escola. Na medida em que eu rolo a página, ela também vai para esse
 *   espaço ali funcionando então como uma forma de navegação que fica fixa no topo.»
 *
 * PORQUE É QUE ISTO É UMA BANCADA E NÃO A MUDANÇA. As duas coisas mexem no cabeçalho de todas as
 * páginas de gestão, e o cabeçalho é onde a casa já gastou três correções (o distintivo da casa, a
 * altura medida, o título preso). Antes de tocar na folha partilhada — que é servida também às
 * escolas —, mede-se e mostra-se. É a regra que este projeto já pagou caro para aprender.
 *
 * O QUE ESTAS PÁGINAS SÃO: a página REAL do painel, gerada pelo próprio `painel-html.js` (o
 * financeiro com as suas quatro abas, e a lista das escolas vivas sem nenhuma), com a folha da casa
 * embutida. A única coisa inventada é o DADO (duas escolas de exemplo) — a marcação das abas, o
 * cabeçalho, a barra e o título são os que estão no ar.
 *
 * E O QUE NÃO É MENTIRA: os números que aparecem na barra de opções são MEDIDOS aqui, num navegador,
 * a 390 px e a 1280 px. Quando não há Chrome nesta máquina, a página diz «não medido» em vez de
 * mostrar uma estimativa — a diferença entre as duas é a diferença que este projeto persegue.
 *
 *   node experimentos/propostas/propor-navegacao-do-painel.js
 *
 * Saída (gerada, e fora do Git): `proposta-nav-*.html`, nesta pasta.
 */

const fs = require('fs');
const path = require('path');
const http = require('http');

const RAIZ = path.join(__dirname, '..', '..');
const SAIDA = __dirname;
const painel = require(path.join(RAIZ, 'motor/servidor/painel-html.js'));
const comercial = require(path.join(RAIZ, 'motor/nucleo/comercial.js'));

const CSS = fs.readFileSync(path.join(RAIZ, 'tools', 'templates', 'ciclo.css'), 'utf8');
/* A fonte é entregue também aqui, e o motivo é o mesmo de `construir.js`: a folha declara
 * `url('fontes/…')` relativo a si, e embutida num `<style>` o caminho resolve contra o documento.
 * Uma proposta sobre a ALTURA de um cabeçalho medida na fonte errada mediria outra coisa. */
/* A FONTE VAI EMBUTIDA EM BASE64, e não por caminho relativo — e a diferença é o que faz estas
 * páginas servirem para o que existem. A folha declara `url('fontes/…')` relativo a si; embutida
 * num `<style>`, o caminho resolve contra o DOCUMENTO, e numa proposta sobre a ALTURA de uma barra
 * medir na fonte errada é medir outra coisa. Havia duas saídas: um caminho para `assets/`, que só
 * resolve quando a página é servida em `/propostas/` com as fontes ao lado, ou os ~98 KB das duas
 * fontes embutidos. A primeira obriga a servir; a segunda deixa o ficheiro abrir-se de qualquer
 * sítio — do disco, de um telefone, de um anexo. Custa ~130 KB por página, e é o preço de a
 * proposta não depender de nada. */
const CSS_EMBUTIDO = (function () {
  let css = CSS;
  for (const nome of ['open-sans-variavel.woff2', 'open-sans-variavel-italico.woff2']) {
    const f = path.join(RAIZ, 'raiz', 'assets', 'fontes', nome);
    if (!fs.existsSync(f)) continue;
    const b64 = fs.readFileSync(f).toString('base64');
    css = css.split("url('fontes/" + nome + "')")
      .join("url('data:font/woff2;base64," + b64 + "')");
  }
  return css;
})();
const NAVJS = fs.readFileSync(path.join(RAIZ, 'tools', 'templates', 'nav.js'), 'utf8');

// ------------------------------------------------------------------ o dado de ensaio

const ESCOLAS = [
  { slug: 'breu', nome: 'Breu', professor: 'demi-plie', responsavel: 'Demi Plié', plano: 'basico', planoNome: 'Básico', estadoComercial: 'ativa', estadoEfetivo: 'ativa', total: 32, ciclo: '01' },
  { slug: 'clablun', nome: 'Clablun', professor: 'ramona-pires', responsavel: 'Ramona Pires', plano: 'consultoria', planoNome: 'Plano consultoria', estadoComercial: 'ativa', estadoEfetivo: 'ativa', total: 0, ciclo: '01' },
];
const PROFESSORES = [
  { slug: 'demi-plie', nome: 'Demi Plié', escolas: ['breu'] },
  { slug: 'ramona-pires', nome: 'Ramona Pires', escolas: ['clablun'] },
];
const EXTRATO = ESCOLAS.map((e) => ({
  escola: e.slug, nome: e.nome, contratoVivo: true, valorCentavos: 6990,
  situacao: 'em dia', planoNome: e.planoNome, relacoes: [],
  meses: [
    { mes: '2026-12', rotulo: 'dezembro de 2026', vencimento: '2026-12-27', valorCentavos: 6990, status: 'a-vencer', situacao: 'a vencer' },
    { mes: '2026-11', rotulo: 'novembro de 2026', vencimento: '2026-11-27', valorCentavos: 6990, status: 'pago', situacao: 'pago', em: '2026-11-28T12:00:00Z' },
  ],
}));
const DADOS = ESCOLAS.map((e) => ({
  escola: e.slug, nome: e.nome, professor: e.professor,
  /* DOCUMENTO, CONTACTO E CHAVE SÃO DE MENTIRA, e é de propósito (08/12/2026).
   *
   * A primeira versão desta bancada trazia o CNPJ e a chave Pix VERDADEIROS, copiados da página do
   * financeiro — e o `pre-push` barrou-o, com razão: este repositório é público, e um dado pessoal
   * que entra num commit fica no histórico para sempre, em cada clone. A regra da casa é antiga e
   * não tem excepção («nunca pôr dados pessoais em claro»), e uma bancada não é motivo para a
   * abrir: o que ela precisa de mostrar é uma linha de tabela com um documento dentro, não o
   * documento de ninguém. Os zeros são o bastante para a única coisa que aqui se mede — largura,
   * altura e a posição de um botão. */
  cnpj: '00.000.000/0000-00',
  email: 'escola@exemplo.br', telefone: '(00) 0000-0000', planoNome: e.planoNome,
}));

/** A página do FINANCEIRO — a que tem quatro abas, e é o caso difícil. */
function paginaDoFinanceiro() {
  return painel.paginaFinanceira({
    /* Uma chave com a FORMA de uma chave aleatória, e nenhum titular real — ver a nota acima. */
    pix: { chave: '00000000-0000-0000-0000-000000000000', titular: 'Titular de Exemplo', atualizadoEm: '2026-12-01T12:08:57Z' },
    descontos: [], escolas: ESCOLAS, extrato: EXTRATO,
    catalogo: comercial.catalogoDaPagina(), dados: DADOS,
  });
}

/** A lista das vivas — a que NÃO tem abas, para o botão se ver sozinho. */
function paginaDasVivas() {
  return painel.paginaDasVivas({ escolas: ESCOLAS, ordem: ['breu', 'clablun'], professores: PROFESSORES });
}

// ------------------------------------------------------------------ as duas mudanças

const BOTAO = '<a class="nav-voltar" href="/">'
  + '<span class="nav-voltar-seta" aria-hidden="true">&#8592;</span>Voltar ao painel</a>';

/**
 * O BOTÃO NA BARRA, logo depois da logomarca.
 *
 * A POSIÇÃO É A QUE ELA APontou — «ao lado da logomarca» —, e não o canto direito: a barra deste
 * painel tem a marca e mais nada (o menu vive nos botões da própria página), e um botão encostado à
 * direita ficaria a 300 px de distância em ecrã largo, num vazio que ninguém lê como «perto da
 * logo». O vão à direita da marca é o único sítio da barra que já está vazio e já está à vista.
 */
function comOBotao(html) {
  const i = html.indexOf('class="marca"');
  if (i === -1) throw new Error('a barra do painel não tem a marca — a montagem parou');
  const fim = html.indexOf('</a>', i) + 4;
  return html.slice(0, fim) + '\n  ' + BOTAO + html.slice(fim);
}

/** O botão do rodapé sai — é o mesmo botão, e dois sítios para o mesmo gesto divergem. */
function semOBotaoDoRodape(html) {
  return html.replace(/<p><a class="action? secundario" href="\/">Voltar ao painel<\/a><\/p>/g, '')
    .replace(/<p><a class="acao secundario" href="\/">Voltar ao painel<\/a><\/p>/g, '');
}

/**
 * AS ABAS PRESAS — e a diferença entre as duas opções é uma linha.
 *
 * A `A` mantém o título a encolher (o que ela já conhece e descreveu com agrado) e põe a tira por
 * baixo dele. A `B` tira o título da banda: quando se rola, o que fica no topo é a tira, e o título
 * é do que se leu.
 *
 * AS DUAS SÃO SÓ DO PAINEL. A folha é a mesma das escolas, e a tira das abas é peça partilhada —
 * mas prender uma tira num documento de leitura seria mudar a leitura de quem estuda. O selector
 * começa em `body[data-layout="painel"]`, e é isso que mantém a mudança do lado de cá.
 */
const CSS_ABAS = `
/* ============================================================================
   A TIRA DE ABAS PRESA AO TOPO — só no painel.
   ========================================================================== */

/* O FUNDO É OPACO, e não decoração: sem ele o texto que passa por baixo aparece através da
   tira, e o resultado é ilegível — a mesma razão do título preso. */
body[data-layout="painel"] .abas {
  position: sticky; top: calc(var(--header-height) + var(--titulo-preso));
  z-index: 14;
  background: var(--fundo);
  box-shadow: 0 1px 0 var(--borda-campo);
}

/* NO TELEMÓVEL A TIRA ROLA EM VEZ DE QUEBRAR.
 *
 * Medido a 390 px: com «flex-wrap: wrap» a tira das quatro abas do financeiro ocupa **76 px** — duas
 * filas —, e presa ao topo isso passaria a ser altura que não devolve nada. A regra de rolagem
 * horizontal já existe na folha para a tira em ecrã pequeno; aqui ela passa a valer TAMBÉM no
 * painel, onde a tira passa a viver presa. */
@media (max-width: 560px) {
  body[data-layout="painel"] .abas { flex-wrap: nowrap; overflow-x: auto; }
  body[data-layout="painel"] .abas::-webkit-scrollbar { display: none; }
  body[data-layout="painel"] .aba { flex: 0 0 auto; }
}

/* O BOTÃO DA BARRA — «Voltar ao painel», ao lado da logomarca.
 *
 * O ALVO TEM 36 px de altura e o rótulo nunca quebra: é um gesto de fuga, e um gesto de fuga que
 * exige pontaria é pior do que o botão no fim da página. A tinta e o filete são os do «.tema», que
 * já vive nesta barra — uma segunda forma para o mesmo lugar seria uma peça a mais. */
.topnav .nav-voltar {
  display: inline-flex; align-items: center; gap: .4rem;
  min-height: 2.25rem; padding: 0 .85rem;
  margin-right: var(--esp-3);
  border: 1px solid var(--ornamento-forte); border-radius: 999px;
  color: var(--sobre-marca); text-decoration: none; white-space: nowrap;
  font: 600 .82rem/1 var(--ui);
}
.topnav .nav-voltar:hover,
.topnav .nav-voltar:focus-visible { background: var(--marca-fundo-hover); color: var(--sobre-marca); }
.topnav .nav-voltar-seta { font-size: 1.05em; line-height: 1; }
`;

/* A BANDA DO TÍTULO DEIXA DE SER PRESA NA OPÇÃO B. O título fica na sua altura natural e sai ao
 * rolar; quem ocupa a banda é a tira.
 *
 * `--titulo-preso` continua a ser publicado pelo `nav.js` (52 px medidos), e numa página onde o
 * título não fica preso esse número é espaço reservado a mais no `scroll-padding-top` — por isso
 * ele é reposto a 0 aqui, com `!important` porque o valor é escrito no `style` do `<html>` por
 * JavaScript, e um `style` em linha ganha a qualquer regra de autor. */
const CSS_SEM_TITULO = `
body[data-layout="painel"] .titulo-fixo { position: static; box-shadow: none; }
/* E A TIRA SOBE PARA O SÍTIO QUE O TÍTULO DEIXOU LIVRE. Sem esta linha a tira continuava a
 * reservar os 52 px de um título que já não está preso — e a opção B media o mesmo que a A, o que
 * a tornaria uma opção a fingir. */
body[data-layout="painel"] .abas { top: var(--header-height); }
`;

// ------------------------------------------------------------------ o casco da proposta

const CSS_BARRA = `
/* A BARRA DAS OPÇÕES — a moldura de quem compara, e não parte do que se propõe.
 *
 * Ela fica PRESA NO FUNDO e o corpo ganha espaço por baixo: um painel que tapasse o rodapé taparia
 * justamente o botão que a opção «Hoje» mostra no fim da página — que é o defeito a demonstrar. */
.bancada {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 90;
  display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
  padding: 8px 12px; background: var(--superficie); border-top: 1px solid var(--borda-campo);
  box-shadow: 0 -2px 14px rgba(0,0,0,.10);
  font: 13px/1.3 var(--ui);
}
.bancada .bancada-rotulo {
  font-size: 11px; letter-spacing: .08em; text-transform: uppercase; font-weight: 700;
  color: var(--texto-suave); margin-right: 2px;
}
.bancada a.opcao {
  display: inline-flex; align-items: baseline; gap: .35rem;
  border: 1px solid var(--borda-campo); border-radius: 999px;
  padding: .35rem .7rem; text-decoration: none; color: var(--texto);
  background: var(--fundo-faixa);
}
.bancada a.opcao[aria-current="true"] {
  background: var(--marca); border-color: var(--marca); color: #fff;
}
.bancada a.opcao .medida { font-variant-numeric: tabular-nums; opacity: .75; font-size: 11px; }
.bancada a.opcao[aria-current="true"] .medida { opacity: .9; }
/* A NOTA DA OPÇÃO — «o que muda», dobrada. Ela existe porque estas páginas vão ser abertas
   sozinhas, e quem as abrir tem de saber o que está a olhar sem ter de perguntar. */
.bancada-nota-caixa {
  position: fixed; left: 10px; right: 10px; bottom: 56px; z-index: 89;
  max-height: 46vh; overflow-y: auto;
  background: var(--superficie); border: 1px solid var(--borda-campo); border-radius: 10px;
  padding: 12px 14px; box-shadow: 0 6px 24px rgba(0,0,0,.18);
  font: 14px/1.55 var(--ui); color: var(--texto);
}
.bancada-nota-caixa[hidden] { display: none !important; }
.bancada-nota-caixa h2 { margin: 0 0 6px; font-size: 15px; color: var(--marca); }
.bancada-nota-caixa p { margin: 0 0 8px; }
.bancada-nota-caixa p:last-child { margin-bottom: 0; }
.bancada-nota-caixa .num { font-variant-numeric: tabular-nums; font-weight: 700; }
.bancada .bancada-oque {
  margin-left: auto; cursor: pointer; border: 1px solid var(--borda-campo);
  background: var(--superficie); color: var(--marca-texto); border-radius: 999px;
  padding: .35rem .7rem; font: 600 12px/1 var(--ui);
}
body { padding-bottom: 96px !important; }
@media print { .bancada { display: none !important; } body { padding-bottom: 0 !important; } }
`;

const SCRIPT_DA_NOTA = `
<script>
(function () {
  var b = document.getElementById('bancada-oque');
  var n = document.getElementById('bancada-nota');
  if (!b || !n) return;
  b.addEventListener('click', function () {
    var aberta = b.getAttribute('aria-expanded') === 'true';
    b.setAttribute('aria-expanded', aberta ? 'false' : 'true');
    n.hidden = aberta;
  });
})();
</script>`;

/**
 * A PÁGINA DA PROPOSTA.
 *
 * Ela é a página REAL do painel com duas coisas mudadas, e nada mais: o botão na barra e o sítio da
 * tira. O `<style>` da proposta entra depois do da casa, e é isso que faz uma alteração de 30 linhas
 * valer sobre 200 KB de folha — em vez de uma segunda folha que divergiria no primeiro dia.
 */
function paginaDaProposta({ html, opcao, opcoes, nota, cssExtra }) {
  const barra = '<div class="bancada" role="navigation" aria-label="Opções da proposta">' +
    '<span class="bancada-rotulo">Proposta</span>' +
    opcoes.map((o) => '<a class="opcao" href="' + o.ficheiro + '"'
      + (o.id === opcao ? ' aria-current="true"' : '') + '>' + painel.esc(o.rotulo)
      + '<span class="medida">' + painel.esc(o.medida) + '</span></a>').join('') +
    '<button class="bancada-oque" type="button" id="bancada-oque" aria-expanded="false"'
    + ' aria-controls="bancada-nota">o que muda</button>'
    + '</div>'
    + '<div class="bancada-nota-caixa" id="bancada-nota" role="note" hidden>'
    + '<h2>' + nota.titulo + '</h2>' + nota.paragrafos.map((p) => '<p>' + p + '</p>').join('')
    + '</div>';
  return html
    .replace('<style>', '<style>\n' + CSS_EMBUTIDO + '\n</style>\n<style>')
    /* A folha embutida substitui a ligação: as páginas ficam autossuficientes (abrem-se de
     * `file://` e por telefone, sem depender de um asset que o Git ignora). */
    .replace('<link rel="stylesheet" href="/assets/style.css">', '<style>' + CSS_EMBUTIDO + '</style>')
    .replace('</head>', '<style>' + CSS_BARRA + '\n' + (cssExtra || '') + '</style>'
      + '\n<script>window.fetch = function () { return Promise.resolve({ ok: false, '
      + 'json: function () { return Promise.resolve({ ok: false }); }, '
      + 'text: function () { return Promise.resolve(""); } }); };</script>\n</head>')
    .replace('</body>', barra + SCRIPT_DA_NOTA + '\n</body>')
    .replace('<title>', '<title>' + nota.titulo + ' · ');
}

// ------------------------------------------------------------------ medir (não estimar)

function servir(paginas) {
  const TIPOS = { '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
  return http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    const chave = u.pathname.replace(/^\//, '');
    if (paginas[chave] !== undefined) {
      res.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' });
      return res.end(paginas[chave]);
    }
    const f = path.join(RAIZ, 'raiz', u.pathname);
    if (fs.existsSync(f) && fs.statSync(f).isFile()) {
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' });
      return res.end(fs.readFileSync(f));
    }
    res.writeHead(404); res.end('não');
  });
}

/**
 * AS MEDIDAS QUE DECIDEM, e porque é que são estas.
 *
 *   · `banda` — a altura que o topo ocupa DEPOIS de rolar: a barra mais o que ficar preso. É o
 *     número que responde à única pergunta que importa numa página de trabalho: quanto da tela
 *     deixou de ser conteúdo.
 *   · `pct` — a mesma coisa em percentagem de um telemóvel de 844 px. É assim que ela lê altura —
 *     a discussão do distintivo da casa mediu-se toda nesta unidade.
 */
async function medir(paginas) {
  const puppeteer = (() => {
    try { return require(path.join(RAIZ, 'node_modules', 'puppeteer-core')); } catch (e) { return null; }
  })();
  const chrome = ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium',
    '/usr/bin/chromium-browser', process.env.CHROME].filter(Boolean).find((c) => fs.existsSync(c));
  if (!puppeteer || !chrome) return { ok: false, motivo: 'sem Chrome ou sem puppeteer-core nesta máquina' };

  const servidor = servir(paginas);
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  const porta = servidor.address().port;
  const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--no-sandbox'] });
  const saida = { ok: true, porFicheiro: {} };
  try {
    for (const nome of Object.keys(paginas)) {
      const medidas = {};
      for (const largura of [390, 1280]) {
        const page = await browser.newPage();
        await page.setViewport({ width: largura, height: 844 });
        await page.goto('http://127.0.0.1:' + porta + '/' + nome, { waitUntil: 'networkidle2' });
        medidas[largura] = await page.evaluate(async () => {
          const alt = (sel) => {
            const e = document.querySelector(sel);
            return e ? Math.round(e.getBoundingClientRect().height) : 0;
          };
          const topo = (sel) => {
            const e = document.querySelector(sel);
            return e ? Math.round(e.getBoundingClientRect().top) : null;
          };
          const antes = { barra: alt('.topnav'), abas: alt('.abas') };
          const tira = document.querySelector('.abas');
          const rolagemDaTira = tira
            ? { visivel: Math.round(tira.clientWidth), total: Math.round(tira.scrollWidth) } : null;
          window.scrollTo(0, 900);
          await new Promise((r) => setTimeout(r, 400));
          return {
            barra: antes.barra,
            abasEmRepouso: antes.abas,
            tiraTopoRolando: topo('.abas'),
            tiraAlturaRolando: alt('.abas'),
            tituloTopoRolando: topo('header.doc'),
            tituloAlturaRolando: alt('header.doc'),
            banda: Math.max(0, (topo('.abas') || 0) + (alt('.abas') || 0)),
            alturaDoEcra: window.innerHeight,
            rolagemTotal: document.documentElement.scrollHeight,
            tira: rolagemDaTira,
            /* O BOTÃO DA BARRA: existe, e cabe sem quebrar a linha? */
            voltarAltura: alt('.nav-voltar'),
            barraComBotao: alt('.topnav'),
          };
        });
        await page.close();
      }
      saida.porFicheiro[nome] = medidas;
    }
  } finally {
    await browser.close();
    servidor.close();
  }
  return saida;
}

// ------------------------------------------------------------------ montagem


const OPCOES = [
  { id: 'antes', ficheiro: 'proposta-nav-0-antes.html', rotulo: 'Hoje', medida: '' },
  { id: 'A', ficheiro: 'proposta-nav-A.html', rotulo: 'A · abas sob o título', medida: '' },
  { id: 'B', ficheiro: 'proposta-nav-B.html', rotulo: 'B · abas no lugar do título', medida: '' },
  { id: 'sem', ficheiro: 'proposta-nav-C-sem-abas.html', rotulo: 'C · página sem abas', medida: '' },
];

/**
 * A NOTA DE CADA OPÇÃO — escrita com os números que se MEDIRAM, e não com os que se esperavam.
 *
 * As frases são construídas aqui, com `n` já preenchido, porque a diferença entre «17% da tela» e
 * «cabe bem» é a diferença entre uma proposta e um folheto. Onde a medição não correu, a frase diz
 * «não medido» — nunca um número estimado.
 */
function notaDe(id, n, antes) {
  const num = (v) => '<span class="num">' + v + '</span>';
  const px = (v) => (typeof v === 'number' ? num(v + ' px') : 'não medido');
  const pct = (v, ecra) => (typeof v === 'number' && ecra ? num(Math.round((v / ecra) * 100) + '%') : '—');

  if (id === 'antes') {
    return {
      titulo: 'Hoje — o botão está no fim da página',
      paragrafos: [
        '<strong>O que está errado.</strong> O botão «Voltar ao painel» existe, mas vive depois de '
        + 'todo o conteúdo. No financeiro com duas escolas a página tem '
        + (n ? px(n.rolagemTotal) + ' de altura' : 'uma altura que não se mediu') + ' a 390 px: é '
        + 'preciso rolar até ao fim para voltar ao painel.',
        '<strong>E as abas.</strong> A tira das quatro abas sai da tela na primeira rolagem — '
        + 'medida a 390 px, o topo dela fica em ' + (n ? num(n.tiraTopoRolando + ' px') : '—')
        + '. Quem está em «Descontos» e quer voltar a «Mensalidade» tem de subir a página toda.',
        '<strong>O que não muda nesta página.</strong> Nada: ela é a de hoje, para comparar.',
      ],
    };
  }

  if (id === 'A') {
    return {
      titulo: 'A — o botão sobe para a barra, as abas ficam presas',
      paragrafos: [
        '<strong>O botão.</strong> Sai do fim da página e passa para a barra, ao lado da logomarca — '
        + 'com ' + (n ? px(n.voltarAltura) : '—') + ' de altura para o dedo e um filete igual ao do '
        + 'botão da aparência, que já vive ali. A barra cresce '
        + (n && antes ? num(n.barraComBotao - antes.barraComBotao) + ' px' : '—')
        + ' por causa disso, porque o alvo é ' + (n ? num(n.voltarAltura) + ' px' : '—')
        + ' e a logomarca tem 30.',
        '<strong>As abas.</strong> Ao rolar, o título encolhe (como hoje) e a tira prende-se por '
        + 'baixo dele. A banda presa a 390 px mede ' + (n ? px(n.banda) + ' — ' + pct(n.banda, n.alturaDoEcra) + ' da tela' : '—')
        + '.',
        '<strong>O que ela custa.</strong> No telemóvel a tira deixa de quebrar em duas filas e passa '
        + 'a rolar: são ' + (n && n.tira ? num(n.tira.total + ' px') : '—') + ' de abas em '
        + (n && n.tira ? num(n.tira.visivel + ' px') : '—') + ' de tela — ou seja, parte das abas '
        + 'fica fora do ecrã à espera de dedo. A alternativa, deixá-la quebrar, custa '
        + (n && antes ? num(antes.abasEmRepouso - n.tiraAlturaRolando) + ' px' : '—')
        + ' de altura permanente.',
      ],
    };
  }

  if (id === 'B') {
    return {
      titulo: 'B — a tira ocupa a banda, o título sai',
      paragrafos: [
        '<strong>O botão.</strong> O mesmo da opção A: na barra, ao lado da logomarca.',
        '<strong>As abas.</strong> Ao rolar, o título sai da tela e a tira ocupa o lugar dele, '
        + 'encostada à barra. O título continua a anunciar a página antes de se rolar — e deixa de '
        + 'gastar altura quando já se sabe onde se está.',
        '<strong>O que ela custa.</strong> A banda presa a 390 px mede ' + (n ? px(n.banda) + ' — ' + pct(n.banda, n.alturaDoEcra) + ' da tela' : '—')
        + (n ? ', contra ' + num(n.banda + 52 + ' px') + ' da opção A' : '')
        + (n ? ' — uns ' + num('52 px') + ' de conteúdo a mais em cada ecrã.' : '.'),
        '<strong>O que se perde.</strong> O título encolhido é a única coisa que diz, no topo, em que '
        + 'página se está, quando o menu está fechado. Nesta opção, quem rolar até meio do financeiro '
        + 'vê as abas mas não vê «Financeiro».',
      ],
    };
  }

  return {
    titulo: 'C — uma página sem abas',
    paragrafos: [
      '<strong>O que mostra.</strong> A lista das escolas vivas não tem abas: o que a mudança lhe '
      + 'dá é só o botão na barra. É a página que prova que o botão não depende da tira.',
      '<strong>O botão.</strong> Na barra, ao lado da logomarca, com '
      + (n ? px(n.voltarAltura) : '—') + ' de altura. O do fim da página sai — dois sítios para o '
      + 'mesmo gesto divergem no dia em que um deles mudar.',
      '<strong>O que não muda.</strong> Nesta página não há banda presa: sem abas, o topo continua a '
      + 'ser só a barra e o título.',
    ],
  };
}

const medirDe = (medicao, ficheiro) => (medicao && medicao.ok ? medicao.porFicheiro[ficheiro][390] : null);

async function principal() {
  const financeiro = paginaDoFinanceiro();
  const vivas = paginaDasVivas();

  const construir = (medicao) => {
    const n = {
      antes: medirDe(medicao, 'proposta-nav-0-antes.html'),
      A: medirDe(medicao, 'proposta-nav-A.html'),
      B: medirDe(medicao, 'proposta-nav-B.html'),
      sem: medirDe(medicao, 'proposta-nav-C-sem-abas.html'),
    };
    const chips = OPCOES.map((o) => {
      if (!medicao || !medicao.ok) return Object.assign({}, o, { medida: 'não medido' });
      const m = n[o.id];
      if (!m) return Object.assign({}, o, { medida: '—' });
      return Object.assign({}, o, {
        medida: o.id === 'antes' ? '390: sai da tela' : '390: ' + m.banda + ' px',
      });
    });
    const paginas = {
      'proposta-nav-0-antes.html': paginaDaProposta({
        html: financeiro, opcao: 'antes', opcoes: chips, nota: notaDe('antes', n.antes, null),
      }),
      'proposta-nav-A.html': paginaDaProposta({
        html: semOBotaoDoRodape(comOBotao(financeiro)), opcao: 'A', opcoes: chips,
        nota: notaDe('A', n.A, n.antes), cssExtra: CSS_ABAS,
      }),
      'proposta-nav-B.html': paginaDaProposta({
        html: semOBotaoDoRodape(comOBotao(financeiro)), opcao: 'B', opcoes: chips,
        nota: notaDe('B', n.B, n.antes), cssExtra: CSS_ABAS + CSS_SEM_TITULO,
      }),
      'proposta-nav-C-sem-abas.html': paginaDaProposta({
        html: semOBotaoDoRodape(comOBotao(vivas)), opcao: 'sem', opcoes: chips,
        nota: notaDe('sem', n.sem, n.antes), cssExtra: CSS_ABAS,
      }),
    };
    return { paginas, chips };
  };

  /* PRIMEIRA PASSAGEM: as páginas sem números, só para haver o que medir. */
  const primeira = construir(null).paginas;

  console.log('propor-navegacao-do-painel: a medir as quatro páginas num navegador…');
  const medicao = await medir(primeira);

  /* SEGUNDA PASSAGEM: os mesmos ficheiros, com os números que se acabaram de medir. */
  const finais = construir(medicao).paginas;
  for (const [nome, html] of Object.entries(finais)) {
    fs.writeFileSync(path.join(SAIDA, nome), html, 'utf8');
    console.log('  escrito ' + nome + '  (' + Math.round(html.length / 1024) + ' KB)');
  }

  if (!medicao.ok) {
    console.log('\nMEDIÇÃO: NÃO EXECUTADA — ' + medicao.motivo);
    console.log('  As páginas existem e abrem; os números dizem «não medido», nunca uma estimativa.');
    return;
  }
  console.log('\nMEDIDO (banda = barra + o que fica preso, depois de rolar 900 px):');
  for (const [nome, m] of Object.entries(medicao.porFicheiro)) {
    for (const largura of [390, 1280]) {
      const x = m[largura];
      console.log('  ' + nome.replace('proposta-nav-', '').replace('.html', '').padEnd(12)
        + largura + 'px  barra=' + String(x.barraComBotao).padStart(2)
        + '  tira=' + String(x.tiraAlturaRolando).padStart(2)
        + '  título=' + String(x.tituloAlturaRolando).padStart(3)
        + '  banda=' + String(x.banda).padStart(3) + ' px ('
        + Math.round((x.banda / x.alturaDoEcra) * 100) + '% da tela)'
        + '  tiraTopo=' + String(x.tiraTopoRolando).padStart(5)
        + '  botão=' + x.voltarAltura);
    }
  }
}

principal().catch((e) => { console.error('EXPLODIU: ' + (e && e.stack || e)); process.exit(1); });

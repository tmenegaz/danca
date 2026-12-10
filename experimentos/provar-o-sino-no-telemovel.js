#!/usr/bin/env node
'use strict';

/*
 * provar-o-sino-no-telemovel.js — o sino sai da gaveta, e o quarto nicho passa a duas colunas
 * (10/12/2026).
 *
 * O QUE ELA VIU, e são dois pedidos numa mensagem:
 *
 *   «O sino com o contador não aparece quando eu estou no modo de tela de celular. Tem que corrigir
 *   isso. […] O sininho vai ficar fora desse hambúrguer, tá? Do lado de fora do hambúrguer. […]
 *   Não importa onde eu esteja, vai aparecer o sino, mesmo se eu estiver num endereço …/breu. […]
 *   Não é somente quando eu tô em estúdio bastidores.»
 *
 *   «No modo de tela de celular, quando tiver três nichos, fica bom. Pode deixar eles alinhados na
 *   horizontal. Agora a partir do quarto nichos você vai ter que colocar com duas colunas. […] E aí
 *   sim eu acho que dá pra colocar o contador no chamadas. Aí eu acho que tem espaço.»
 *
 * A CAUSA DO SINO INVISÍVEL NÃO É O SINO: ele era filho do `.nav-links`, e o `.nav-links` É a gaveta
 * do ☰ — a folha esconde-o inteiro abaixo de 768px e abaixo de 1140 com coluna. Um elemento dentro
 * de um contentor escondido não tem `display` que o salve.
 *
 * POR ISSO A PROVA MEDE EM PÁGINA E A VÁRIAS LARGURAS, e não lê o fonte: a única pergunta que
 * interessa é «em 390px, que caixas estão à vista e onde?» — e essa pergunta só o navegador responde.
 * O `display` do `.nav-links` não é uma suposição da prova: é o que a folha computa.
 *
 * AS SECÇÕES:
 *
 *   A. O SINO EXISTE DUAS VEZES, e é a mesma peça (mesmo endereço, mesmo número, mesmo rótulo).
 *   B. NO TELEMÓVEL (390) o de fora está à vista e o de dentro não — e o de fora está NA BARRA,
 *      à ESQUERDA do ☰, na mesma linha. É geometria, não `display`.
 *   C. NO COMPUTADOR (1280) é o contrário, e o de dentro continua à esquerda da palavra
 *      «Bastidores» — a posição que ela pediu a 10/12, e que não podia ter-se perdido.
 *   D. COM A GAVETA ABERTA o sino continua FORA dela. É a frase inteira: «do lado de fora do
 *      hambúrguer», e não «escondido enquanto o menu está aberto».
 *   E. O NÚMERO VEM DO `<html>` e é o mesmo nas duas cópias — se divergirem, um dos dois mente.
 *   F. OS NICHOIS: três numa fila, quatro em duas colunas — medido pelo número de pistas do `grid`,
 *      e não pela largura das caixas (que é consequência).
 *   G. O CONTADOR DO NICHO: escondido na fila de três, à vista nas duas colunas.
 *   H. 320px: nada disto transborda a tela.
 *
 *   node experimentos/provar-o-sino-no-telemovel.js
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

/* A BARRA É A DE VERDADE — a que `nav-html.js` entrega às páginas e aos pacotes. Um exemplo escrito
 * à mão aqui provaria o exemplo, e não a barra: o sino ancora-se no ☰ e no grupo do `summary`
 * «Bastidores», e são esses dois que têm de existir na marcação real. */
const BARRA = require(path.join(RAIZ, 'tools/templates/nav-html.js')).navSistema({
  atual: 'estudio',
  anamnese: '/anamnese/',
  plano: '/plano-ensino/',
  po: '/plano-observacao/',
});

const pagina = (corpo, atributos) => '<!doctype html><html lang="pt-BR" data-paleta="bordo" '
  + (atributos || '') + '><head><meta charset="utf-8">'
  + '<link rel="stylesheet" href="/style.css"></head><body data-layout="painel">'
  + corpo
  + '<script src="/nav.js"></script></body></html>';

/* O CARTÃO DA ESCOLA, gerado pelo servidor — quatro nichos, com um chamado novo. É o único caso real
 * hoje; o de três nichos é o MESMO cartão sem o quarto, e é assim que a peça fica medida sem se
 * inventar marcação que ninguém emite. */
const CARTAO = (() => {
  const bastidores = require(path.join(RAIZ, 'motor/servidor/bastidores.js'));
  return bastidores.cartaoDaEscola({
    escola: 'prova',
    cadastro: { escolaNome: 'Escola da Prova', email: 'e@x.test' },
    contrato: { plano: 'avancado', valorCentavos: 23900 },
    situacao: {
      plano: 'avancado', planoNome: 'Avançado', valorCentavos: 23900, situacao: 'em-dia',
      piso: { professores: 9, alunos: 120 }, teto: { professores: 20, alunos: 500 },
      meses: [], frase: 'Em dia.',
    },
    pix: { chave: 'chave@pix.test', titular: 'Sistema Lastro' },
    chamados: [{
      quando: '2026-12-10T11:47:37.242Z', escolaSlug: 'prova', escola: 'Escola da Prova',
      tipo: 'mais-um-aparelho', mensagem: 'Liberar um app de teste', estado: 'em-atendimento',
      lidoEm: '2026-12-10T11:48:10.337Z', atualizadoEm: '2026-12-10T11:48:10.337Z',
    }],
    chamadosVisto: '',
  });
})();

/* O CARTÃO COM AS TRÊS FAIXAS — um chamado recebido, um em análise e um concluído, para que as
 * três etiquetas do filtro nasçam USÁVEIS. É o caso que mede a cor da acesa: com uma faixa vazia a
 * etiqueta nasce desabilitada e não há o que acender. */
const CARTAO_MISTO = (() => {
  const bastidores = require(path.join(RAIZ, 'motor/servidor/bastidores.js'));
  const um = {
    escolaSlug: 'prova', escola: 'Escola da Prova', email: 'e@x.test', telefone: '53999990000',
    nome: 'Ana', tipo: 'outra-coisa', oQue: 'pedido-proprio',
  };
  return bastidores.cartaoDaEscola({
    escola: 'prova',
    cadastro: { escolaNome: 'Escola da Prova', email: 'e@x.test' },
    contrato: { plano: 'avancado', valorCentavos: 23900 },
    situacao: { plano: 'avancado', planoNome: 'Avançado', situacao: 'em-dia', meses: [] },
    pix: { chave: 'chave@pix.test' },
    chamados: [
      Object.assign({}, um, { quando: '2026-12-10T11:00:00.000Z', estado: 'aberto' }),
      Object.assign({}, um, { quando: '2026-12-09T11:00:00.000Z', estado: 'em-atendimento',
        lido: true, lidoEm: '2026-12-09T12:00:00.000Z' }),
      Object.assign({}, um, { quando: '2026-12-08T11:00:00.000Z', estado: 'resolvido',
        lido: true, lidoEm: '2026-12-08T12:00:00.000Z', concluidoEm: '2026-12-08T13:00:00.000Z' }),
    ],
    chamadosVisto: '',
  });
})();

/* O CARTÃO DE TRÊS: o mesmo, sem a caixa «Pagar» e sem a classe que a quarta trouxe. A transformação
 * é declarada — tirar o `<button class="trio-item" data-balao="pagar">` inteiro, e não meia caixa —,
 * para o que se mede continuar a ser o cartão que o servidor emite. A caixa que sai é a do «Pagar» e
 * NÃO a dos «Chamados», de propósito: é a dos Chamados que traz o contador, e sem ele a prova do
 * contador não media nada. */
const CARTAO_DE_TRES = CARTAO
  .replace(/<button type="button" class="trio-item" data-balao="pagar"[\s\S]*?<\/button>/, '')
  .replace('class="trio trio-quatro"', 'class="trio"');

(async () => {
  console.log('\nA. O sino existe em dois lugares, e é a mesma peça');
  {
    const nav = fs.readFileSync(NAV, 'utf8');
    const css = fs.readFileSync(FOLHA, 'utf8');
    conferir('o `nav.js` constrói UMA peça e a usa duas vezes (`peca()`)',
      /var peca = function \(\) \{/.test(nav)
      && (nav.match(/peca\(\)/g) || []).length >= 2, null);
    conferir('…uma antes do ☰, que é a casa de fora da gaveta',
      /var hamburguer = barra\.querySelector\('\.hamburger'\)/.test(nav)
      && /barra\.insertBefore\(foraDaGaveta, hamburguer\)/.test(nav), null);
    conferir('…e outra antes do grupo do Bastidores, que é a de dentro',
      /insertBefore\(noMenu, alvo\)/.test(nav), null);
    conferir('a folha distingue as duas PELA POSIÇÃO, e não por um segundo nome de classe',
      /^\.topnav > \.sino \{ display: none; \}$/m.test(css)
      && !/sino-da-barra|sino-do-menu/.test(css), null);
    conferir('…e a de fora aparece onde a gaveta é usada: 1140 com coluna, e 768 sem ela',
      /@media \(max-width: 1140px\) \{[\s\S]{0,300}?body:has\(> \.coluna\) \.topnav > \.sino \{ display: inline-flex/.test(css)
      && /@media \(max-width: 768px\) \{\s*\.topnav > \.sino \{ display: inline-flex/.test(css), null);
  }

  console.log('\nB. Medido num navegador: em 390px o sino está na barra, à esquerda do ☰');
  {
    const executavel = process.env.CHROME_PATH ||
      ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p));
    if (!executavel) {
      console.error('provar-o-sino-no-telemovel: Chrome/Chromium não encontrado — conferência NÃO FEITA.');
      process.exit(1);
    }
    let puppeteer;
    try {
      const MARP = path.join(execSync('npm root -g').toString().trim(), '@marp-team', 'marp-cli');
      puppeteer = require(path.join(MARP, 'node_modules', 'puppeteer-core'));
    } catch (erro) {
      console.error('provar-o-sino-no-telemovel: puppeteer-core não encontrado (vem com o marp-cli global) — NÃO FEITO.');
      process.exit(1);
    }

    const css = fs.readFileSync(FOLHA, 'utf8');
    const nav = fs.readFileSync(NAV, 'utf8');
    const comSino = pagina(BARRA, 'data-escola-nome="Escola da Prova" data-chamados="2" data-raiz="/prova"');
    const comCartao = pagina('<main><div class="conteudo"><section class="secao">'
      + '<h2>A escola</h2>' + CARTAO + '</section></div></main>', 'data-escola-nome="Escola da Prova"');
    const comTres = pagina('<main><div class="conteudo"><section class="secao">'
      + '<h2>A escola</h2>' + CARTAO_DE_TRES + '</section></div></main>', 'data-escola-nome="Escola da Prova"');
    /* AS ETIQUETAS DO FILTRO, com o script que a página serve — os mesmos bytes, medidos no
     * navegador. `filtro` vai ao servidor da bancada em vez de ir no HTML porque um `<script>`
     * dentro de um `innerHTML` não corre. */
    const comFiltro = pagina('<main><div class="conteudo"><section class="secao">'
      + '<h2>A escola</h2>' + CARTAO_MISTO + '</section></div></main>', 'data-escola-nome="Escola da Prova"')
      .replace('</body>', '<script src="/filtro.js"></script></body>');

    const srv = http.createServer((req, res) => {
      if (req.url.indexOf('/style.css') === 0) {
        res.writeHead(200, { 'Content-Type': 'text/css' }); res.end(css); return;
      }
      if (req.url.indexOf('/nav.js') === 0) {
        res.writeHead(200, { 'Content-Type': 'text/javascript;charset=utf-8' }); res.end(nav); return;
      }
      if (req.url.indexOf('/filtro.js') === 0) {
        res.writeHead(200, { 'Content-Type': 'text/javascript;charset=utf-8' });
        res.end(require(path.join(RAIZ, 'motor/servidor/bastidores.js')).SCRIPT_DO_FILTRO_DOS_CHAMADOS);
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' });
      if (req.url.indexOf('/cartao') === 0) { res.end(comCartao); return; }
      if (req.url.indexOf('/tres') === 0) { res.end(comTres); return; }
      if (req.url.indexOf('/filtro') === 0) { res.end(comFiltro); return; }
      res.end(comSino);
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const base = 'http://127.0.0.1:' + srv.address().port;

    const browser = await puppeteer.launch({ executablePath: executavel, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
    try {
      const page = await browser.newPage();

      /** O sino, a barra, o ☰ — as caixas e o que está à vista, numa dada largura. */
      const medirSino = async (largura, paginaAlvo, abrirMenu) => {
        await page.setViewport({ width: largura, height: 900 });
        await page.goto(base + (paginaAlvo || '/'), { waitUntil: 'load' });
        if (abrirMenu) await page.click('.hamburger');
        return page.evaluate(() => {
          const barra = document.querySelector('.topnav');
          const fora = document.querySelector('.topnav > .sino');
          const dentro = document.querySelector('.nav-links .sino');
          const gaveta = document.querySelector('.nav-links');
          const hamburguer = document.querySelector('.hamburger');
          const cs = (el) => (el ? getComputedStyle(el) : null);
          const visivel = (el) => {
            if (!el) return false;
            const c = getComputedStyle(el);
            if (c.display === 'none' || c.visibility === 'hidden' || Number(c.opacity) === 0) return false;
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
          };
          const caixa = (el) => {
            if (!el) return null;
            const r = el.getBoundingClientRect();
            return { esq: Math.round(r.left), dir: Math.round(r.right), topo: Math.round(r.top), base: Math.round(r.bottom), alt: Math.round(r.height), larg: Math.round(r.width) };
          };
          const bastidores = [...document.querySelectorAll('.topnav details')]
            .find((d) => /^\s*Bastidores\s*$/i.test((d.querySelector('summary') || {}).textContent || ''));
          return {
            quantos: document.querySelectorAll('.topnav .sino').length,
            fora: { existe: Boolean(fora), visivel: visivel(fora), caixa: caixa(fora),
              href: fora && fora.querySelector('a') && fora.querySelector('a').getAttribute('href'),
              numero: fora && fora.querySelector('.selo.contador') && fora.querySelector('.selo.contador').textContent },
            dentro: { existe: Boolean(dentro), visivel: visivel(dentro), caixa: caixa(dentro),
              href: dentro && dentro.querySelector('a') && dentro.querySelector('a').getAttribute('href'),
              numero: dentro && dentro.querySelector('.selo.contador') && dentro.querySelector('.selo.contador').textContent,
              filhoDaGaveta: Boolean(dentro) && Boolean(gaveta) && dentro.parentElement === gaveta.parentElement },
            barra: caixa(barra),
            gaveta: { visivel: visivel(gaveta), display: cs(gaveta) && cs(gaveta).display },
            hamburguer: { visivel: visivel(hamburguer), caixa: caixa(hamburguer) },
            /* A gaveta aberta é `column` e ocupa a largura toda: é onde o sino NÃO pode estar. */
            bastidoresNaGaveta: Boolean(bastidores) && Boolean(gaveta) && gaveta.contains(bastidores),
            vizinhoDoBastidores: Boolean(dentro) && Boolean(dentro.nextElementSibling)
              && /Bastidores/.test((dentro.nextElementSibling.querySelector('summary') || {}).textContent || ''),
          };
        });
      };

      const celular = await medirSino(390, '/', false);
      conferir('em 390px há DOIS sinos no documento (um por casa)',
        celular.quantos === 2, celular.quantos);
      conferir('…e a gaveta está escondida — é ela que apagava o sino',
        celular.gaveta.display === 'none', celular.gaveta.display);
      conferir('…e o sino do menu está escondido com ela',
        celular.dentro.visivel === false, celular.dentro);
      conferir('…e o sino de FORA está à vista — o defeito era este',
        celular.fora.visivel === true, celular.fora);
      conferir('…e ele está DENTRO da barra',
        Boolean(celular.fora.caixa) && Boolean(celular.barra)
        && celular.fora.caixa.topo >= celular.barra.topo
        && celular.fora.caixa.base <= celular.barra.base,
        { sino: celular.fora.caixa, barra: celular.barra });
      conferir('…e À ESQUERDA do ☰, na mesma linha',
        Boolean(celular.fora.caixa) && Boolean(celular.hamburguer.caixa)
        && celular.fora.caixa.dir <= celular.hamburguer.caixa.esq + 1
        && celular.fora.caixa.topo < celular.hamburguer.caixa.base
        && celular.fora.caixa.base > celular.hamburguer.caixa.topo,
        { sino: celular.fora.caixa, hamburguer: celular.hamburguer.caixa });
      conferir('…e o ☰ está à vista — é a gaveta a existir',
        celular.hamburguer.visivel === true, celular.hamburguer);

      console.log('\nC. No computador o sino volta para dentro do menu, à esquerda de «Bastidores»');
      const computador = await medirSino(1280, '/', false);
      conferir('em 1280px o sino de fora está escondido',
        computador.fora.visivel === false, computador.fora);
      conferir('…e o do menu está à vista',
        computador.dentro.visivel === true, computador.dentro);
      conferir('…e continua IMEDIATAMENTE antes do grupo do Bastidores',
        computador.vizinhoDoBastidores === true, computador.dentro);

      console.log('\nD. Com a gaveta ABERTA o sino continua fora dela');
      const aberto = await medirSino(390, '/', true);
      conferir('com o ☰ aberto, o sino de fora continua à vista',
        aberto.fora.visivel === true, aberto.fora);
      conferir('…e ele NÃO passou para dentro da gaveta',
        aberto.dentro.visivel === false, aberto.dentro);

      console.log('\nE. O número é o mesmo nas duas cópias — e vem do `<html>`');
      conferir('as duas casas trazem o mesmo número',
        celular.fora.numero === '2' && computador.dentro.numero === '2',
        { fora: celular.fora.numero, dentro: computador.dentro.numero });
      conferir('…e o mesmo endereço, com o prefixo da escola',
        celular.fora.href === '/prova/bastidores/estudio?abrir=chamados#a-escola'
        && computador.dentro.href === celular.fora.href,
        { fora: celular.fora.href, dentro: computador.dentro.href });

      console.log('\nF. Os nichos: três numa fila, quatro em duas colunas');
      /** A FORMA DA FILA, medida nas caixas e não no texto do `grid`.
       *
       * O valor computado de `grid-template-columns` com `auto-fit` sai com TODAS as pistas
       * resolvidas — as vazias contam como `0px`, e a 390px a lista trazia 34 entradas para três
       * colunas. Contar pedaços dessa string mede a serialização do navegador, não o desenho. O que
       * se mede é a geometria das caixas: quantas colunas (esquerdas distintas) e quantas linhas
       * (topos distintos). */
      const medirNichos = async (largura, paginaAlvo) => {
        await page.setViewport({ width: largura, height: 1000 });
        await page.goto(base + paginaAlvo, { waitUntil: 'load' });
        return page.evaluate(() => {
          const trio = document.querySelector('.trio');
          const contador = document.querySelector('.trio .selo.contador');
          const itens = [...document.querySelectorAll('.trio > .trio-item')];
          const distintos = (valores) => new Set(valores).size;
          return {
            classes: trio.className,
            itens: itens.length,
            colunas: distintos(itens.map((el) => Math.round(el.getBoundingClientRect().left))),
            linhas: distintos(itens.map((el) => Math.round(el.getBoundingClientRect().top))),
            contadorVisivel: contador ? getComputedStyle(contador).display !== 'none' : false,
            contadorExiste: Boolean(contador),
            transborda: document.documentElement.scrollWidth > window.innerWidth + 1,
          };
        });
      };

      const quatroNoCelular = await medirNichos(390, '/cartao');
      conferir('o cartão da escola declara `trio-quatro` — quem emite a marcação sabe quantos são',
        /trio-quatro/.test(quatroNoCelular.classes), quatroNoCelular.classes);
      conferir('em 390px, quatro nichos ficam em DUAS colunas e DUAS linhas',
        quatroNoCelular.colunas === 2 && quatroNoCelular.linhas === 2
        && quatroNoCelular.itens === 4, quatroNoCelular);
      conferir('…e o contador do nicho está à vista, porque há espaço',
        quatroNoCelular.contadorExiste === true && quatroNoCelular.contadorVisivel === true,
        quatroNoCelular);

      const tresNoCelular = await medirNichos(390, '/tres');
      conferir('o cartão de três não declara `trio-quatro`',
        !/trio-quatro/.test(tresNoCelular.classes), tresNoCelular.classes);
      conferir('em 390px, três nichos ficam em TRÊS colunas, numa linha só',
        tresNoCelular.colunas === 3 && tresNoCelular.linhas === 1, tresNoCelular);
      conferir('…e o contador do nicho está ESCONDIDO, porque não há espaço',
        tresNoCelular.contadorExiste === true && tresNoCelular.contadorVisivel === false,
        tresNoCelular);

      const tresNoComputador = await medirNichos(1280, '/tres');
      conferir('no computador o contador volta: a falta de espaço era do telefone',
        tresNoComputador.contadorVisivel === true && tresNoComputador.colunas === 3,
        tresNoComputador);

      console.log('\nG. As três etiquetas do filtro — a geometria da pílula');
      {
        /* «A gente vai colocar três filtros em forma de etiqueta.» A pílula é a da casa (a mesma da
         * escolha em pílulas), e o que se mede aqui é o que só o navegador diz: se as três cabem na
         * largura de um telefone, se o alvo de toque é confortável, e se a acesa se distingue da
         * apagada — porque uma etiqueta que não muda de cor é uma etiqueta que não diz nada. */
        const medirFiltro = async (largura) => {
          await page.setViewport({ width: largura, height: 900 });
          await page.goto(base + '/filtro', { waitUntil: 'load' });
          /* O NICHO NASCE FECHADO — o filtro está dentro dele, e um clique num botão que está sob
           * um `hidden` não é um clique: é o erro «Node is either not clickable». Abrir a caixa é
           * o primeiro gesto, e é o que a pessoa faz. */
          await page.click('.trio-item[data-balao="chamados"]');
          await page.evaluate(() => {
            /* A CAIXA ABRE POR UM OUVINTE DO SCRIPT GRANDE, que esta bancada não serve (ele
             * precisa de `TOKEN`, de `fetch` e do resto da página). Aqui o estado é posto à mão —
             * `hidden = false` no painel —, e é o mesmo estado que o clique produz. O que se mede
             * depois é o filtro, e o filtro é o script de verdade. */
            const p = document.getElementById('es-painel-chamados');
            if (p) p.hidden = false;
          });
          const antes = await page.evaluate(() => {
            const barra = document.querySelector('.filtro-etiquetas');
            const tags = [...document.querySelectorAll('.filtro-etiqueta')];
            const cs = (el) => getComputedStyle(el);
            return {
              quantas: tags.length,
              quebra: cs(barra).flexWrap,
              altura: Math.round(tags[0].getBoundingClientRect().height),
              raio: cs(tags[0]).borderTopLeftRadius,
              linhas: new Set(tags.map((t) => Math.round(t.getBoundingClientRect().top))).size,
              fundoApagada: cs(tags[0]).backgroundColor,
              transborda: document.documentElement.scrollWidth > window.innerWidth + 1,
              todasUsaveis: tags.every((t) => !t.disabled),
            };
          });
          await page.click('.filtro-etiqueta[data-faixa="em-analise"]');
          /* A COR SÓ SE MEDE DEPOIS DA TRANSIÇÃO. A folha dá `transition: background-color .15s` a
           * todo o `button` (`:where(button)`, na regra da `.acao`), e medir no instante do clique
           * lê a cor que ela está a DEIXAR — a primeira versão desta prova fez isso e reprovou a
           * correção certa. 250ms é o dobro do tempo declarado. */
          await new Promise((r) => setTimeout(r, 250));
          const depois = await page.evaluate(() => {
            const acesa = document.querySelector('.filtro-etiqueta[data-faixa="em-analise"]');
            return {
              fundo: getComputedStyle(acesa).backgroundColor,
              premida: acesa.getAttribute('aria-pressed'),
              aVista: [...document.querySelectorAll('.chamado-linha')].filter((l) => !l.hidden).length,
              escondidas: [...document.querySelectorAll('.chamado-linha')].filter((l) => l.hidden).length,
            };
          });
          await page.click('.filtro-etiqueta[data-faixa="em-analise"]');
          const voltou = await page.evaluate(() => ({
            premida: document.querySelector('.filtro-etiqueta[data-faixa="em-analise"]').getAttribute('aria-pressed'),
            aVista: [...document.querySelectorAll('.chamado-linha')].filter((l) => !l.hidden).length,
          }));
          return { antes, depois, voltou };
        };

        const noCelular = await medirFiltro(390);
        conferir('há três etiquetas, e as três usáveis (há chamado nas três faixas)',
          noCelular.antes.quantas === 3 && noCelular.antes.todasUsaveis, noCelular.antes);
        conferir('elas quebram linha em vez de transbordar',
          noCelular.antes.quebra === 'wrap' && noCelular.antes.linhas <= 2,
          { quebra: noCelular.antes.quebra, linhas: noCelular.antes.linhas });
        conferir('a pílula tem o raio da casa e altura de alvo confortável (≥ 30px)',
          parseFloat(noCelular.antes.raio) > 100 || noCelular.antes.raio === '999px',
          { raio: noCelular.antes.raio, altura: noCelular.antes.altura });
        conferir('…e a altura é de alvo de toque',
          noCelular.antes.altura >= 30, noCelular.antes.altura);
        conferir('clicar acende a etiqueta, e ela muda de cor',
          noCelular.depois.premida === 'true'
          && noCelular.depois.fundo !== noCelular.antes.fundoApagada,
          { premida: noCelular.depois.premida, fundo: noCelular.depois.fundo, apagada: noCelular.antes.fundoApagada });
        conferir('…e a lista fica só com a faixa dela (1 de 3)',
          noCelular.depois.aVista === 1 && noCelular.depois.escondidas === 2, noCelular.depois);
        conferir('…e clicar outra vez devolve as três',
          noCelular.voltou.premida === 'false' && noCelular.voltou.aVista === 3, noCelular.voltou);

        const minimo = await medirFiltro(320);
        conferir('em 320px as três continuam a caber — nada transborda a tela',
          minimo.antes.transborda === false, minimo.antes);

        /* A DATA NÃO SE PARTE AO MEIO. O `nowrap` do estado saiu no telemóvel (era ele que punha a
         * página a rolar), e o que ele protegia era isto: «10/12/2026» inteiro. A quebra tem de
         * acontecer nos espaços, e nunca dentro do número. */
        const datas = await page.evaluate(() => [...document.querySelectorAll('.chamado-estado .sub')]
          .map((el) => {
            const m = (el.textContent || '').match(/\d{2}\/\d{2}\/\d{4}/);
            if (!m) return 0;
            const i = el.textContent.indexOf(m[0]);
            const r = document.createRange();
            r.setStart(el.firstChild, i); r.setEnd(el.firstChild, i + m[0].length);
            return r.getClientRects().length;
          }));
        conferir('em 320px a data do estado fica inteira, ainda que a linha quebre',
          datas.length > 0 && datas.every((n) => n === 1), datas);

        /* A DESABILITADA, no cartão de um chamado só: esbatida, e sem poder ser usada. */
        await page.setViewport({ width: 390, height: 900 });
        await page.goto(base + '/cartao', { waitUntil: 'load' });
        const vazia = await page.evaluate(() => {
          /* A VAZIA É A DE «RECEBIDO»: o cartão de um chamado só o tem em análise, e é o único que
           * o fixture põe lá. A primeira versão desta asserção olhava para «em análise» — que está
           * preenchida — e reprovava a peça por ela estar a fazer o que devia. */
          const t = document.querySelector('.filtro-etiqueta[data-faixa="recebido"]');
          return t ? {
            desabilitada: t.disabled, aria: t.getAttribute('aria-disabled'),
            opacidade: getComputedStyle(t).opacity, cursor: getComputedStyle(t).cursor,
            rotulo: t.textContent,
          } : null;
        });
        conferir('a etiqueta sem chamado nasce desabilitada e esbatida',
          Boolean(vazia) && vazia.desabilitada === true && Number(vazia.opacidade) < 1,
          vazia);
        conferir('…e o cursor diz que não se usa',
          Boolean(vazia) && vazia.cursor === 'not-allowed', vazia && vazia.cursor);
      }

      console.log('\nH. Em 320px nada transborda — e o sino continua lá');
      const minimoQuatro = await medirNichos(320, '/cartao');
      conferir('em 320px os quatro nichos caem a UMA coluna (a cedência de 360px)',
        minimoQuatro.colunas === 1, minimoQuatro);
      conferir('…e nada transborda a tela',
        minimoQuatro.transborda === false, minimoQuatro);
      const minimoSino = await medirSino(320, '/', false);
      conferir('…e o sino continua à vista, à esquerda do ☰',
        minimoSino.fora.visivel === true && minimoSino.fora.caixa.dir <= minimoSino.hamburguer.caixa.esq + 1,
        { sino: minimoSino.fora.caixa, hamburguer: minimoSino.hamburguer.caixa });
    } finally {
      await browser.close();
      srv.close();
    }
  }

  console.log('\n' + (ko ? ko + ' falha(s)' : 'tudo verde') + ` — ${ok} verde(s), ${ko} falha(s)`);
  process.exit(ko ? 1 : 0);
})();

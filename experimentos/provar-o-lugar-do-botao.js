#!/usr/bin/env node
'use strict';

/*
 * provar-o-lugar-do-botao.js — onde o «Abrir chamado» fica na linha (09/12/2026, fase 2 da L17).
 *
 * PORQUE ESTA PROVA EXISTE, E PORQUE NÃO É A MESMA COISA QUE A OUTRA. `provar-o-canal-de-chamados.js`
 * afirma que o `<a>` é filho do `<h2 class="secao-titulo">` e que existe a regra do
 * `margin-left:auto`. Isso é a MARCAÇÃO, e não é o que ela pediu: ela pediu um lugar na TELA —
 *
 *   «Pode ficar na mesma linha do título A escola do lado direito, na extremidade oposta, né, do
 *    lado direito, abrir chamado.»
 *
 * «Na mesma linha» e «na extremidade oposta» são geometria, e geometria não se lê no fonte. Um
 * `margin-left:auto` num `flex` funciona; o mesmo `margin-left:auto` num `flex-wrap` que quebrou a
 * linha deixa de funcionar sem que nada no fonte mude. É essa a diferença entre as duas provas.
 *
 * O QUE SE MEDE, na bancada local — nada toca no ar:
 *
 *   A. o botão está na MESMA linha do nome: o topo e a base coincidem com a caixa do título;
 *   B. está na EXTREMIDADE OPOSTA: a margem direita entre ele e o bordo do título é a mesma que o
 *      título tem à esquerda — e ele não encosta ao nome (há folga entre os dois);
 *   C. a 360px a armadilha: se a linha quebrar, o botão cai sozinho em baixo e reprova aqui — e é
 *      exactamente o defeito que esta prova existe para apanhar;
 *   D. a caixa não transborda: o botão cabe dentro do título, sem sair pela direita;
 *   E. e ele não fica por cima do texto: a caixa do botão não intersecta a do nome.
 *
 *   uso: node experimentos/provar-o-lugar-do-botao.js
 */

const fs = require('fs');
const http = require('http');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');

let ok = 0;
const ko = [];
function conferir(titulo, condicao, dado) {
  if (condicao) { ok += 1; console.log('  ok    ' + titulo); return; }
  ko.push(titulo + (dado === undefined ? '' : '  → ' + JSON.stringify(dado)));
  console.log('  FALHA ' + titulo + (dado === undefined ? '' : '  → ' + JSON.stringify(dado)));
}

/* A PÁGINA É A DE VERDADE. `paginaProducao` é desenho puro: dá-se-lhe os dados e ela devolve o
 * HTML que o servidor entrega. Servir um exemplo parecido mediria o exemplo. */
const bastidores = require(path.join(RAIZ, 'motor/servidor/bastidores.js'));

(async () => {
  console.log('\nA bancada: a página do Estúdio, tal como o servidor a entrega');
  if (typeof bastidores.paginaProducao !== 'function') {
    console.error('provar-o-lugar-do-botao: `paginaProducao` não é exportada — NÃO FEITO.');
    process.exit(1);
  }

  /* A ROTA, E NÃO A FUNÇÃO. `paginaProducao` tem vinte e dois parâmetros posicionais, e montá-los
   * à mão mediria a minha chamada e não a página. Pede-se o HTML à rota, com um KV vazio: sai o que
   * a escola vê quando ainda não lançou nada — e o botão está lá na mesma, porque não depende de
   * dado nenhum. */
  const kvVazio = {
    async get() { return null; },
    async put() {}, async delete() {},
    async list() { return { keys: [] }; },
  };
  const env = {
    ESCOLA_SLUG: 'breu', ESCOLA_HABILITADA: 'sim', PADD_KV: kvVazio,
    ASSETS: { async fetch() { return { ok: false, status: 404, json: async () => ({}), text: async () => '' }; } },
    SENHA_ADMIN: 'senha-de-prova', SENHA_PROFESSOR: '0000',
    PROFESSOR_SLUG: 'demi-plie', PROFESSOR_NOME: 'Demi Plié', SENHA_CRIPTO: 'chave-de-prova',
  };
  const resposta = await bastidores.fetch(
    new Request('https://breu.exemplo.com/bastidores/estudio'), env);
  if (!resposta || resposta.status !== 200) {
    console.error('provar-o-lugar-do-botao: a rota do Estúdio não devolveu a página — NÃO FEITO.');
    process.exit(1);
  }
  const html = await resposta.text();

  const css = fs.readFileSync(path.join(RAIZ, 'tools/templates/ciclo.css'), 'utf8');

  const srv = http.createServer((req, res) => {
    if (req.url.indexOf('/style.css') === 0) {
      res.writeHead(200, { 'Content-Type': 'text/css' });
      res.end(css);
      return;
    }
    /* AS LEITURAS RESPONDEM LISTA VAZIA — a geometria do botão não depende do conteúdo das
     * secções, e um stub que inventasse alunas mediria outra página. A excepção é a validação da
     * senha: é ela que abre o `#conteudo`, e sem ela a página ficava no portão e não havia
     * geometria nenhuma para medir. */
    if (req.url.indexOf('/api/bastidores/validar-producao') === 0) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, token: 'bilhete-de-prova' }));
      return;
    }
    if (req.url.indexOf('/api/') !== -1) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('[]');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' });
    res.end(html);
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;

  const executavel = process.env.CHROME_PATH
    || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p));
  if (!executavel) {
    console.error('provar-o-lugar-do-botao: Chrome/Chromium não encontrado — NÃO FEITO.');
    srv.close();
    process.exit(1);
  }
  const puppeteer = require('puppeteer-core');

  const browser = await puppeteer.launch({
    executablePath: executavel, args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    const page = await browser.newPage();

    /* A SECÇÃO É POSTA À VISTA PELO CAMINHO DELA — o `#a-escola` no endereço. A página esconde
     * todas as secções e mostra a que o `hash` pede; forçar `hidden = false` à mão mediria uma
     * página que ninguém vê. */
    await page.setViewport({ width: 1100, height: 900 });
    await page.goto(base + '/bastidores/estudio#a-escola', { waitUntil: 'networkidle2', timeout: 20000 });

    /* O CONTEÚDO É POSTO À VISTA PELA BANCADA — E O QUE ISSO QUER DIZER (09/12/2026).
     *
     * O `#conteudo` só se abre depois de a senha ser validada, e a bancada não tem sessão: sem este
     * gesto, todas as caixas medem zero e a prova não mede nada (medido: foi o que aconteceu na
     * primeira corrida — oito asserções passavam por cima de três caixas de zero).
     *
     * O que se força é a VISIBILIDADE, não o desenho: o HTML é o da rota, a folha é a de verdade e a
     * linha é a que o servidor entrega. A geometria da linha não depende de quem a mostra — e o
     * portão não é o objecto desta medida (é o de `provar-o-portao-das-leituras`).
     *
     * A asserção A1 fica a vigiar o resto: se um dia o botão deixar de ter área, a prova reprova
     * em vez de medir caixas vazias. */
    await page.evaluate(() => {
      const conteudo = document.getElementById('conteudo');
      if (conteudo) conteudo.hidden = false;
      const secao = document.getElementById('sec-a-escola');
      if (secao) secao.hidden = false;
      const gate = document.getElementById('gate');
      if (gate) gate.hidden = true;
    });

    const medida = await page.evaluate(() => {
      const botao = document.getElementById('abrir-chamado');
      const linha = botao && botao.closest('.secao-titulo');
      const nome = linha && linha.querySelector('.secao-nome');
      if (!botao || !linha || !nome) return { falta: !botao ? 'botao' : (!linha ? 'linha' : 'nome') };
      const b = botao.getBoundingClientRect();
      const l = linha.getBoundingClientRect();
      const n = nome.getBoundingClientRect();
      const estilo = getComputedStyle(botao);
      return {
        botao: { x: b.x, y: b.y, largura: b.width, altura: b.height, direita: b.right, base: b.bottom },
        linha: { x: l.x, y: l.y, largura: l.width, altura: l.height, direita: l.right, base: l.bottom },
        nome: { x: n.x, y: n.y, largura: n.width, direita: n.right, base: n.bottom },
        display: estilo.display,
        visivel: b.width > 0 && b.height > 0,
        folgaEsquerda: n.x - l.x,
        folgaDireita: l.right - b.right,
        folgaEntre: b.x - n.right,
      };
    });

    if (medida.falta) {
      conferir('o botão, o título e o nome existem na página', false, medida);
      throw new Error('sem os três elementos não há geometria para medir');
    }

    console.log('\nB. A mesma linha, e a extremidade oposta');
    conferir('o botão tem área — não está escondido nem colapsado', medida.visivel, medida.botao);
    conferir('o TOPO do botão coincide com o topo da caixa do título (mesma linha)',
      Math.abs(medida.botao.y - medida.linha.y) <= 6,
      { botaoY: medida.botao.y, linhaY: medida.linha.y });
    conferir('…e o botão não desce abaixo da linha do título (não quebrou para baixo)',
      medida.botao.base <= medida.linha.base + 2,
      { baseBotao: medida.botao.base, baseLinha: medida.linha.base });
    conferir('…e a BASE do botão cabe na altura da linha (uma linha só)',
      medida.botao.altura <= medida.linha.altura,
      { alturaBotao: medida.botao.altura, alturaLinha: medida.linha.altura });

    console.log('\nC. Na outra ponta, com folga');
    conferir('há folga entre o nome e o botão (não estão colados)',
      medida.folgaEntre > 8, { folga: medida.folgaEntre });
    /* A EXTREMIDADE: a folga à direita é a mesma que o título tem à esquerda. Tolerância de 2px
     * porque o `.secao-titulo` tem `padding` e o `getBoundingClientRect` devolve a caixa do bordo. */
    conferir('a folga à direita é a mesma que o título tem à esquerda — está na OUTRA PONTA',
      Math.abs(medida.folgaDireita - medida.folgaEsquerda) <= 2,
      { folgaDireita: medida.folgaDireita, folgaEsquerda: medida.folgaEsquerda });
    conferir('…e o botão está DEPOIS do nome na horizontal (à direita dele)',
      medida.botao.x > medida.nome.direita, { botaoX: medida.botao.x, nomeDireita: medida.nome.direita });

    console.log('\nD. Não transborda nem se sobrepõe');
    conferir('o botão cabe dentro da caixa do título (não sai pela direita)',
      medida.botao.direita <= medida.linha.direita + 0.5,
      { botaoDireita: medida.botao.direita, linhaDireita: medida.linha.direita });
    conferir('…e não fica por cima do texto do nome',
      medida.botao.x >= medida.nome.direita,
      { botaoX: medida.botao.x, nomeDireita: medida.nome.direita });

    console.log('\nE. No telemóvel a 360px a linha quebra — e o botão tem de continuar na outra ponta');
    await page.setViewport({ width: 360, height: 780 });
    await page.reload({ waitUntil: 'networkidle2', timeout: 20000 });
    await page.evaluate(() => {
      const conteudo = document.getElementById('conteudo');
      if (conteudo) conteudo.hidden = false;
      const secao = document.getElementById('sec-a-escola');
      if (secao) secao.hidden = false;
      const gate = document.getElementById('gate');
      if (gate) gate.hidden = true;
    });
    const estreito = await page.evaluate(() => {
      const botao = document.getElementById('abrir-chamado');
      const linha = botao && botao.closest('.secao-titulo');
      const nome = linha && linha.querySelector('.secao-nome');
      if (!botao || !linha || !nome) return { falta: true };
      const b = botao.getBoundingClientRect();
      const l = linha.getBoundingClientRect();
      const n = nome.getBoundingClientRect();
      return {
        botaoDireita: b.right, linhaDireita: l.right,
        botaoBase: b.bottom, linhaBase: l.bottom, largura: b.width,
        botaoY: b.y, nomeY: n.y, nomeBase: n.bottom,
        dentro: b.right <= l.right + 0.5,
      };
    });
    if (estreito.falta) {
      conferir('a 360px o botão continua a existir', false, estreito);
    } else {
      conferir('a 360px o botão não sai da caixa do título', estreito.dentro, estreito);
      conferir('…e continua a caber na altura da linha', estreito.botaoBase <= estreito.linhaBase + 2, estreito);
      /* A MESMA LINHA, TAMBÉM NO TELEMÓVEL (09/12/2026). As duas asserções acima passavam com o
       * botão na SEGUNDA linha — a linha do título cresce para o conter, e ele continua «dentro».
       * Medido: com `flex-wrap:wrap` reintroduzido, só esta asserção apanha o defeito. É a
       * diferença entre «não sai da caixa» e «está ao lado do nome», e é a segunda que ela pediu. */
      conferir('…e continua na MESMA linha do nome (o topo coincide, não quebrou para baixo)',
        Math.abs(estreito.botaoY - estreito.nomeY) <= 6,
        { botaoY: estreito.botaoY, nomeY: estreito.nomeY, nomeBase: estreito.nomeBase });
    }
  } finally {
    await browser.close();
    srv.close();
  }

  if (ko.length) {
    console.log('\nFALHAS (' + ko.length + '):\n');
    ko.forEach((f, i) => console.log('  ' + (i + 1) + '. ' + f + '\n'));
    console.log('O lugar do botão reprovou: ' + ok + ' passaram, ' + ko.length + ' falharam.\n');
    process.exit(1);
  }
  console.log('\nO lugar do botão: ' + ok + ' de ' + ok + ' asserções — medido no navegador,'
    + ' sobre a página que o servidor entrega.\n');
})();

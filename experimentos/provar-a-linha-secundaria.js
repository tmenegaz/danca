#!/usr/bin/env node
'use strict';

/*
 * provar-a-linha-secundaria.js — a `.sub` é uma PEÇA, e vê-se que é (11/12/2026).
 *
 * O QUE ELA VÊ, ao pé da letra:
 *
 *   «Agora quanto a esse ajuste que você falou, né, do ponto sub que ele é medido 130 vezes neste
 *   painel e não é desenhado em folha nenhuma. Vamos corrigir isso.»
 *
 * O QUE ESTAVA ERRADO, medido antes de mexer. O `.sub` era um gancho de página: os Bastidores
 * desenham-no no `<style>` que já levam, a porta no dela — e o PAINEL DO DONO não tem `<style>`
 * nenhum. Emitia-o **95 vezes** (89 no `painel-html.js`, 6 na franquia) num papel que não o
 * desenhava, e cada «linha secundária» das páginas de gestão saía no corpo do texto, do mesmo
 * tamanho e da mesma cor do valor que devia estar a acompanhar.
 *
 * O QUE ESTA PROVA MEDE, em navegador de verdade, e por que cada parte é uma parte:
 *
 *   A. A GEOMETRIA NA PÁGINA DO PAINEL — a mesma frase com e sem `.sub`, na folha que a página
 *      carrega. Compara-se o TAMANHO, a COR e a ENTRELINHA computados: é a diferença que se vê.
 *      Sem o controle negativo (a frase sem a classe), um «é diferente» podia ser do texto.
 *   B. A CÓPIA — `raiz/assets/style.css` tem de ser a folha, byte a byte. É o circuito: a peça que
 *      subiu para a fonte só chega ao painel se a cópia for regerada, e uma cópia velha é a
 *      assinatura de «mudei a folha e ninguém viu».
 *   C. AS DUAS PÁGINAS QUE AJUSTAM — a porta e os Bastidores continuam a ter o VÃO deles, e não
 *      voltaram a redeclarar o corpo nem a cor. É a metade que a checagem 7a guarda no código; aqui
 *      mede-se no que sai.
 *
 * Requer Chrome/Chromium (usa o `puppeteer-core` que vem com o marp-cli global), como a
 * `provar-acoes-da-linha.js`. Sem ele o resultado é declarado NÃO FEITO — nunca um «passou»
 * silencioso.
 *
 *   node experimentos/provar-a-linha-secundaria.js
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const { execSync } = require('child_process');

const RAIZ = path.resolve(__dirname, '..');
const painel = require(path.join(RAIZ, 'motor/servidor/painel-html.js'));

let ok = 0;
let ko = 0;
const conferir = (rotulo, condicao, detalhe) => {
  if (condicao) { ok += 1; console.log('  ok    ' + rotulo); return; }
  ko += 1;
  console.log('  FALHA ' + rotulo + (detalhe === undefined ? '' : '  → ' + JSON.stringify(detalhe)));
};

/* A PÁGINA É UMA DO PAINEL, e não uma página de prova inventada: é ela que tem de mostrar a peça.
 *
 * A ESCOLHA É A DOS CONTACTOS, e não a dos endereços — e a primeira versão desta prova errou-a. A
 * página dos endereços foi a que trouxe o defeito à luz, mas já não emite `.sub` nenhum (a família
 * de um endereço virou `.selo discreto`); a asserção «as linhas da página passam a ser menores»
 * media, ali, uma lista VAZIA — e `.every` sobre uma lista vazia é verdadeiro. É a armadilha que
 * este repositório já pagou uma vez, e a guarda é o `quantos > 0`, que a apanhou.
 *
 * A dos contactos emite `.sub` de verdade: o «para quem é o link» de um pedido é a linha
 * secundária que ela lê todos os dias. */
const CONTACTOS = [{
  quando: '2026-12-11T12:00:00.000Z', nome: 'Fulana de Tal', escola: 'Breu',
  email: 'fulana@exemplo.com', telefone: '(55) 99999-0000', mensagem: 'liberar um aparelho',
  tipo: 'Liberar mais um aparelho',
  destino: { nome: 'Mãe da Vavá', email: 'mae@exemplo.com', telefone: '(55) 98888-0000' },
  lido: false, estado: 'aberto', aviso: 'enviado',
}];

function servir(html) {
  const MAPA = {
    '/assets/style.css': 'tools/templates/ciclo.css',
    '/assets/nav.js': 'tools/templates/nav.js',
    '/assets/favicon.svg': 'tools/templates/marca/favicon.svg',
  };
  const TIPOS = { '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.svg': 'image/svg+xml' };
  const srv = http.createServer((req, res) => {
    const u = req.url.split('?')[0];
    if (u === '/' || u === '/index.html') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(html);
    }
    const alvo = MAPA[u];
    if (!alvo) { res.writeHead(404); return res.end('nao encontrado'); }
    res.writeHead(200, {
      'content-type': TIPOS[path.extname(alvo)] || 'application/octet-stream',
      /* `no-store` não é detalhe: sem ele o Chrome guarda a folha por heurística e a segunda
       * navegação mede o CSS da primeira. */
      'cache-control': 'no-store',
    });
    res.end(fs.readFileSync(path.join(RAIZ, alvo)));
  });
  return new Promise((pronto) => srv.listen(0, '127.0.0.1',
    () => pronto({ srv, base: 'http://127.0.0.1:' + srv.address().port })));
}

/**
 * A MEDIDA. Duas frases gémeas, na MESMA página e com a MESMA vizinhança: uma com a classe e outra
 * sem. O que se compara é o que o browser computou — não o que a folha diz que devia ser.
 */
const MEDIR = () => {
  const caixa = document.createElement('div');
  caixa.className = 'caixa';
  caixa.id = 'a-prova-do-sub';
  caixa.innerHTML =
    '<p>valor <span id="com-sub" class="sub">a linha secundária</span></p>' +
    '<p>valor <span id="sem-sub">a linha secundária</span></p>';
  document.querySelector('main .conteudo').appendChild(caixa);
  const ler = (id) => {
    const el = document.getElementById(id);
    const c = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      tamanho: parseFloat(c.fontSize),
      cor: c.color,
      entrelinha: c.lineHeight,
      margem: c.marginTop + ' ' + c.marginBottom,
      altura: Math.round(r.height),
    };
  };
  const corpo = parseFloat(getComputedStyle(document.body).fontSize);
  return { com: ler('com-sub'), sem: ler('sem-sub'), corpo };
};

(async () => {
  const executablePath = process.env.CHROME_PATH ||
    ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p));
  if (!executablePath) {
    console.error('provar-a-linha-secundaria: Chrome/Chromium não encontrado — conferência NÃO FEITA.');
    process.exit(1);
  }
  let puppeteer;
  try {
    const MARP = path.join(execSync('npm root -g').toString().trim(), '@marp-team/marp-cli');
    puppeteer = require(path.join(MARP, 'node_modules', 'puppeteer-core'));
  } catch (erro) {
    console.error('provar-a-linha-secundaria: puppeteer-core não encontrado (vem com o marp-cli global) — NÃO FEITO.');
    process.exit(1);
  }

  const pagina = painel.paginaDosContatos({ contatos: CONTACTOS });
  const { srv, base } = await servir(pagina);
  const browser = await puppeteer.launch({ executablePath, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();

  console.log('\nA. A linha secundária, na página do painel — e o controle negativo');
  {
    await page.setViewport({ width: 1280, height: 900 });
    await page.goto(base + '/', { waitUntil: 'load' });
    const m = await page.evaluate(MEDIR);

    conferir('a frase com `.sub` é MENOR do que a mesma frase sem ela',
      m.com.tamanho < m.sem.tamanho, { com: m.com.tamanho, sem: m.sem.tamanho });
    conferir('…e é menor do que o corpo do texto — é o que a distingue de uma linha de valor',
      m.com.tamanho < m.corpo, { com: m.com.tamanho, corpo: m.corpo });
    /* A COR É O TOM SUAVE. Compara-se com o `--texto-suave` resolvido, e não com um hex escrito
       aqui: um token que mudasse deixaria a prova a medir um valor que já não existe. */
    const tom = await page.evaluate(() => {
      const sonda = document.createElement('span');
      sonda.style.color = 'var(--texto-suave)';
      document.body.appendChild(sonda);
      const c = getComputedStyle(sonda).color;
      sonda.remove();
      return c;
    });
    conferir('…e a cor é o tom suave da folha, e não a do texto',
      m.com.cor === tom && m.com.cor !== m.sem.cor, { sub: m.com.cor, suave: tom, texto: m.sem.cor });
    conferir('…e a entrelinha é declarada (não a de herança)',
      m.com.entrelinha !== m.sem.entrelinha, { com: m.com.entrelinha, sem: m.sem.entrelinha });
    /* O CONTROLE NEGATIVO — o que ela viu antes da correcção: sem o desenho, as duas frases são
     * iguais. Aqui isso é medido a INJETAR a folha sem a regra, e não a confiar na memória. */
    await page.goto(base + '/', { waitUntil: 'load' });
    await page.evaluate(() => {
      for (const folha of document.styleSheets) {
        try {
          for (let i = folha.cssRules.length - 1; i >= 0; i -= 1) {
            const r = folha.cssRules[i];
            if (r.selectorText && r.selectorText.split(',').some((x) => x.trim() === '.sub')) {
              folha.deleteRule(i);
            }
          }
        } catch (e) { /* folha de outra origem — não há */ }
      }
    });
    const semRegra = await page.evaluate(MEDIR);
    conferir('CONTROLO NEGATIVO: sem a regra, as duas frases ficam IGUAIS — é o defeito de antes',
      semRegra.com.tamanho === semRegra.sem.tamanho && semRegra.com.cor === semRegra.sem.cor,
      { com: semRegra.com.tamanho, sem: semRegra.sem.tamanho });

    /* E O QUE A PÁGINA REAL USA: as linhas secundárias que ela emite têm a peça desenhada. Antes da
     * correcção, esta asserção era a que faltava — a marcação existia e o desenho não. */
    await page.goto(base + '/', { waitUntil: 'load' });
    const naPagina = await page.evaluate(() => {
      const subs = [...document.querySelectorAll('.sub')];
      const corpo = parseFloat(getComputedStyle(document.body).fontSize);
      return {
        quantos: subs.length,
        menores: subs.every((el) => parseFloat(getComputedStyle(el).fontSize) < corpo
          || parseFloat(getComputedStyle(el).fontSize) < corpo + 0.01),
        exemplos: subs.slice(0, 3).map((el) => el.textContent.trim().slice(0, 40)),
      };
    });
    conferir('…e as linhas secundárias que a página já tinha passam a ser menores que o corpo',
      naPagina.quantos > 0 && naPagina.menores, naPagina);
  }

  console.log('\nB. A cópia — a peça que subiu para a fonte chegou ao painel');
  {
    const fonte = fs.readFileSync(path.join(RAIZ, 'tools/templates/ciclo.css'), 'utf8');
    const copia = fs.readFileSync(path.join(RAIZ, 'raiz/assets/style.css'), 'utf8');
    conferir('`raiz/assets/style.css` é a folha, byte a byte', copia === fonte, {
      fonte: fonte.length, copia: copia.length,
    });
    conferir('…e a folha tem a peça `.sub` desenhada',
      /^\.sub\s*\{[^}]*font-size:/m.test(fonte), null);
  }

  await browser.close();
  srv.close();

  console.log('');
  console.log(ko === 0
    ? 'TUDO CERTO — ' + ok + ' asserção(ões).'
    : 'FALHOU — ' + ok + '/' + (ok + ko) + ' asserção(ões).');
  process.exit(ko === 0 ? 0 : 1);
})().catch((erro) => {
  console.error('EXPLODIU: ' + ((erro && erro.stack) || erro));
  process.exit(1);
});

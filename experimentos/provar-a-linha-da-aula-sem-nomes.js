#!/usr/bin/env node
'use strict';

/*
 * provar-a-linha-da-aula-sem-nomes.js — a linha de cada aula na listagem diz o valor da turma, e não
 * um rol de alunas; e a barra do ajuste não encosta no filtro (11/12/2026).
 *
 * AS DUAS COISAS SÃO DO MESMO RELATO, e por isso vivem na mesma prova:
 *
 *   «Nas aulas […] tem a linha que indica qual é a aula […] Embaixo tá escrito assim: duração
 *   executada, tempo, plano seguido, sim. […] Você vai colocar o valor, interesse, você vai colocar o
 *   valor e harmonia você vai colocar o valor. O nome das alunas não é pra aparecer. Imagina se eu
 *   tiver 50 alunas. Vai ficar Mariana, Maria, Leopoldina, Fernanda […] E aí você vai colocar a
 *   frequência […] Alunos que participaram da aula, alguma coisa assim. Frequentes, não.»
 *
 *   «Tem que ter um espaçamento ali, ó, entre a borda superior do ajustar lançamento e a borda
 *   inferior do bloco do filtro […] coladas as bordas estão misturadas.»
 *
 * O QUE SE MEDE, e a §2 é a que mais importa (é a que impede o número de ser inventado):
 *
 *   1. A LINHA DO DADO REAL — a aula 06 como ela está hoje: `Ânimo 5 · Interesse 5 · Harmonia 5`,
 *      **nenhum nome de aluna** em parte nenhuma da linha, e `Alunos que participaram: 2`.
 *   2. O VALOR QUANDO A TURMA DIVERGE — 4 e 5 viram `4–5`; uma média seria um número que ninguém
 *      deu, e a média de uma escala de 1 a 5 é a estatística que o P-06 não autoriza.
 *   3. QUEM NÃO RESPONDEU NÃO CONTA — e quem faltou continua nomeado em «Ausentes».
 *   4. UM CICLO ANTIGO CONTINUA A LER-SE — sem `por_aluna`, o valor da turma vem do
 *      `condicoes_contorno`, como sempre veio.
 *   5. A BORDA NÃO ENCOSTA — num navegador, com a página montada: o vão entre a base do
 *      `.caixa.filtrar` e o topo da barra do ajuste é o degrau declarado (`--esp-4`), e não zero.
 *
 *   node experimentos/provar-a-linha-da-aula-sem-nomes.js
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const { execSync } = require('child_process');
const { JSDOM, VirtualConsole } = require('jsdom');

const RAIZ = path.join(__dirname, '..');
const PACOTE = path.join(RAIZ, 'professores/demi-plie/ciclos/ciclo-01-breu-cortina-branca-bale-classico');
const DADOS = path.join(RAIZ, 'professores/demi-plie/ciclos/ciclo-01-breu-cortina-branca-bale-classico-dados.json');
const TEMPLATE = path.join(RAIZ, 'tools/templates/lancamento.html');
const SENHA = '2805';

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

const MIME = { '.html': 'text/html;charset=utf-8', '.json': 'application/json;charset=utf-8',
  '.css': 'text/css', '.js': 'text/javascript' };

let PORTA = 0;
const servidor = http.createServer((req, res) => {
  const caminho = decodeURIComponent(new URL(req.url, `http://127.0.0.1:${PORTA}`).pathname);
  const alvo = caminho.replace(/^\/+/, '');

  if (caminho === '/api/lancadas') {
    const d = JSON.parse(fs.readFileSync(DADOS, 'utf8'));
    const aulas = {};
    Object.keys(d.aulas || {}).forEach((k) => { aulas[k] = 'lançada'; });
    res.writeHead(200, { 'Content-Type': MIME['.json'] });
    return res.end(JSON.stringify({ ok: true, aulas }));
  }
  if (caminho === '/api/linhas-de-base') {
    res.writeHead(200, { 'Content-Type': MIME['.json'] });
    return res.end(JSON.stringify({ ok: true, escola: 'breu', linhas: [] }));
  }
  if (caminho === '/api/dados') {
    let corpo = '';
    req.on('data', (c) => { corpo += c; });
    req.on('end', () => {
      const pedido = (() => { try { return JSON.parse(corpo); } catch (e) { return {}; } })();
      res.writeHead(200, { 'Content-Type': MIME['.json'] });
      if (pedido.senha !== SENHA) {
        return res.end(JSON.stringify({ ok: false, erro: 'senha não reconhecida' }));
      }
      return res.end(JSON.stringify({ ok: true, texto: fs.readFileSync(DADOS, 'utf8') }));
    });
    return undefined;
  }

  let arquivo = path.join(PACOTE, alvo);
  if (alvo === 'lancamento.html') arquivo = TEMPLATE;
  if (!fs.existsSync(arquivo) || !fs.statSync(arquivo).isFile()) {
    arquivo = path.join(RAIZ, 'tools/templates', path.basename(alvo));
  }
  if (!fs.existsSync(arquivo)) { res.writeHead(404); return res.end('404 ' + alvo); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(arquivo)] || 'application/octet-stream' });
  return res.end(fs.readFileSync(arquivo));
});

const espera = (win, ms = 150) => new Promise((r) => win.setTimeout(r, ms));

async function abrir() {
  const problemas = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => problemas.push(String((e && e.message) || e)));
  const dom = await JSDOM.fromURL(`http://127.0.0.1:${PORTA}/lancamento.html`, {
    runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {},
        addListener() {}, removeListener() {} });
      w.fetch = (u, i) => fetch(new URL(String(u), `http://127.0.0.1:${PORTA}/lancamento.html`), i);
      w.confirm = () => true;
      w.alert = () => {};
      w.scrollTo = () => {};
    },
  });
  await espera(dom.window, 500);
  return { win: dom.window, doc: dom.window.document, problemas };
}

(async () => {
  console.log('A LINHA DA AULA SEM NOMES — e a borda do ajuste que não encosta no filtro\n');

  const real = JSON.parse(fs.readFileSync(DADOS, 'utf8'));
  const aula06 = real.aulas['06'];

  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  PORTA = servidor.address().port;
  const { win, doc, problemas } = await abrir();

  /* ── 1. A LINHA DO DADO REAL ────────────────────────────────────────────────────────────── */
  /* A mesma aula que ela abriu: entra pela senha dela, e lê a linha que a página desenhou. */
  win.eval(`(function(){
    const s = document.getElementById('senha'); s.value = ${JSON.stringify(SENHA)};
    s.dispatchEvent(new Event('change', { bubbles: true }));
    const b = document.getElementById('abrir-ciclo'); if (b) b.click();
  })()`);
  await espera(win, 1000);
  win.eval(`(function(){
    const c = document.getElementById('ciclo');
    const o = [...c.options].find((x) => x.value);
    if (o) { c.value = o.value; c.dispatchEvent(new Event('change', { bubbles: true })); }
  })()`);
  await espera(win, 700);
  win.eval(`(function(){
    const s = document.getElementById('aula'); s.value = '06';
    s.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await espera(win, 900);

  const linha = win.eval(`(function(){
    const h = [...document.querySelectorAll('#saida h3')].find((x) => /Aula 06/.test(x.textContent));
    if (!h || !h.nextElementSibling) return '(sem bloco da aula 06)';
    return h.nextElementSibling.textContent.replace(/\\s+/g, ' ').trim();
  })()`);
  console.log('  (linha) ' + linha + '\n');

  conferir('a linha da aula 06 é a que ela leu', typeof linha === 'string' && /Duração executada/.test(linha),
    linha);
  /* OS NOMES — a queixa inteira. Os dois apelidos da turma não podem estar em parte nenhuma dela. */
  conferir('…e NÃO nomeia nenhuma aluna',
    !/Mari|Vavá|mari|vava/i.test(linha), linha);
  conferir('…nem no formato «Nome 5/5/5» que tinha antes',
    !/\b[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+\s+5\/5/.test(linha), linha);

  /* O VALOR, e são os três — com o dado real, 5 em todos. */
  conferir('…e diz o ânimo da turma', /Ânimo 5(?!\d)/.test(linha), linha);
  conferir('…o interesse', /Interesse 5(?!\d)/.test(linha), linha);
  conferir('…e a harmonia', /Harmonia 5(?!\d)/.test(linha), linha);

  /* A CONTAGEM: a palavra que ela escolheu, e o número certo. */
  conferir('…e conta quantas participaram, com a palavra dela',
    /Alunos que participaram: 2\b/.test(linha), linha);
  conferir('…sem a palavra que ela recusou', !/Frequentes/i.test(linha), linha);
  conferir('…e são os dois de `presentes` do dado',
    aula06.presentes.length === 2, aula06.presentes);

  /* ── 2. O VALOR QUANDO A TURMA DIVERGE ──────────────────────────────────────────────────── */
  /* A linha é desenhada por `blocoAula`; aqui chama-se a função com dados de prova, para poder
   * medir os casos que o dado real não tem — sem inventar nada no registo. */
  const bloco = (mutacao) => win.eval(`(function(){
    const dados = JSON.parse(JSON.stringify(${JSON.stringify({ apelidos: real.apelidos })}));
    dados.aulas = { '06': Object.assign(JSON.parse(${JSON.stringify(JSON.stringify(aula06))}), ${JSON.stringify(mutacao)}) };
    const html = blocoAula({ id: '01', escola: 'breu' }, dados, '06', null);
    const t = html.replace(/<[^>]+>/g, ' ');
    const m = t.match(/Duração executada[^]*?$/);
    return (m ? m[0] : t).replace(/\\s+/g, ' ').trim().split('O que mudou')[0].trim();
  })()`);

  const divergente = bloco({ por_aluna: {
    mari: { animo: 4, interesse: 5, harmonia: 5 },
    vava: { animo: 5, interesse: 5, harmonia: 3 },
  } });
  conferir('com 4 e 5, o ânimo vira o intervalo «4–5»', /Ânimo 4–5(?!\d)/.test(divergente), divergente);
  conferir('…e a harmonia também («3–5»)', /Harmonia 3–5(?!\d)/.test(divergente), divergente);
  conferir('…e o interesse, que é o mesmo em todas, continua um valor só',
    /Interesse 5(?!\d)/.test(divergente), divergente);
  conferir('…e continua sem nome nenhum', !/Mari|Vavá/i.test(divergente), divergente);

  /* ── 3. QUEM NÃO RESPONDEU NÃO CONTA ───────────────────────────────────────────────────── */
  /* Um ciclo em que só uma respondeu, e a outra está presente: o valor é o de quem respondeu, e o
   * em branco NÃO puxa o número para baixo (não é zero). */
  const parcial = bloco({ por_aluna: {
    mari: { animo: 4, interesse: null, harmonia: null },
    vava: { animo: null, interesse: null, harmonia: null },
  } });
  conferir('só quem respondeu faz o valor — 4, e não uma média com o vazio',
    /Ânimo 4(?!\d)/.test(parcial) && !/Ínteresse|Interesse 0/.test(parcial), parcial);
  conferir('…e a dimensão que ninguém respondeu não se anuncia',
    !/Interesse 0|Interesse —|Harmonia 0|Harmonia —/.test(parcial), parcial);

  /* A AUSÊNCIA CONTINUA A SER DITA, com o nome — é informação do professor. */
  const comFalta = bloco({ ausentes: ['vava'], presentes: ['mari'] });
  conferir('quem faltou aparece nomeada em «Ausentes»', /Ausentes: Vavá/.test(comFalta), comFalta);
  conferir('…e a contagem cai para quem esteve', /Alunos que participaram: 1\b/.test(comFalta), comFalta);

  /* ── 4. UM CICLO ANTIGO CONTINUA A LER-SE ──────────────────────────────────────────────── */
  /* Sem `por_aluna` (o registo de antes de 03/12), o valor da turma vem do `condicoes_contorno`. */
  /* `por_aluna: {}` e não `undefined`: o `JSON.stringify` que atravessa a fronteira do jsdom
   * descarta as chaves com `undefined`, e a mutação não chegava a ser feita — a prova lia o dado
   * real e passava por engano. */
  const antigo = bloco({
    por_aluna: {},
    condicoes_contorno: { plano_seguido: 'sim', animo: 3, interesse: 4, harmonia: 5, mudou: '' },
  });
  conferir('um ciclo sem `por_aluna` lê as três notas da turma de onde sempre as leu',
    /Ânimo 3(?!\d)/.test(antigo) && /Interesse 4(?!\d)/.test(antigo) && /Harmonia 5(?!\d)/.test(antigo),
    antigo);

  conferir('nenhum erro de JavaScript subiu sem resposta',
    !problemas.some((p) => /is not defined|ReferenceError|SyntaxError/.test(String(p))),
    problemas.slice(0, 3));

  /* ── 5. A BORDA NÃO ENCOSTA ────────────────────────────────────────────────────────────── */
  /* Geometria mede-se num navegador: o jsdom não faz layout, e um `getBoundingClientRect` lá
   * devolveria zeros que passariam a prova por vacuidade. */
  let puppeteer = null;
  let chrome = '';
  try {
    const MARP = path.join(execSync('npm root -g').toString().trim(), '@marp-team/marp-cli');
    puppeteer = require(path.join(MARP, 'node_modules', 'puppeteer-core'));
    chrome = execSync('which google-chrome || which chromium || which chromium-browser || true')
      .toString().trim();
  } catch (e) {
    puppeteer = null;
  }
  if (!puppeteer) {
    conferir('há um navegador para medir a geometria', false, 'puppeteer não encontrado');
  } else {
    const nav = await puppeteer.launch({ executablePath: chrome || undefined, headless: 'new',
      args: ['--no-sandbox', '--disable-dev-shm-usage'] });
    try {
      const pg = await nav.newPage();
      await pg.setViewport({ width: 1280, height: 900 });
      await pg.goto(`http://127.0.0.1:${PORTA}/lancamento.html`, { waitUntil: 'networkidle0' });
      await pg.type('#senha', SENHA);
      await pg.evaluate(() => document.querySelector('#senha')
        .dispatchEvent(new Event('change', { bubbles: true })));
      await pg.evaluate(() => document.querySelector('#abrir-ciclo').click());
      await new Promise((r) => setTimeout(r, 1400));
      await pg.evaluate(() => {
        const s = document.querySelector('#aula');
        s.value = '06';
        s.dispatchEvent(new Event('change', { bubbles: true }));
      });
      await new Promise((r) => setTimeout(r, 1000));

      const m = await pg.evaluate(() => {
        const filtro = document.querySelector('.caixa.filtrar');
        const barra = document.querySelector('#acoes-ajuste');
        if (!filtro || !barra) return null;
        const degrau = parseFloat(getComputedStyle(document.documentElement)
          .getPropertyValue('--esp-4'));
        return {
          vao: Math.round(barra.getBoundingClientRect().top - filtro.getBoundingClientRect().bottom),
          degrau,
          margemDeTopo: getComputedStyle(barra).marginTop,
          visivel: barra.getBoundingClientRect().height > 0,
        };
      });
      conferir('a barra do ajuste está à vista na leitura da aula', Boolean(m) && m.visivel === true, m);
      conferir('…e o vão até a base do filtro não é zero', Boolean(m) && m.vao > 0, m);
      conferir('…e é o degrau declarado da casa (`--esp-4`), e não um número à mão',
        Boolean(m) && m.vao === Math.round(m.degrau) && m.margemDeTopo === `${m.degrau}px`, m);
    } finally {
      await nav.close();
    }
  }

  console.log('\n' + n + ' verificações, ' + falhas + ' falha(s)');
  servidor.close();
  process.exit(falhas ? 1 : 0);
})().catch((e) => {
  console.log('  FALHA a prova não correu: ' + (e && e.message));
  servidor.close();
  process.exit(1);
});

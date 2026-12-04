'use strict';

/**
 * provar-corpo-de-cada-aluna.js — CADA FICHA ABRE O SEU CORPO, E COM O RECORTE DELA (04/12/2026).
 *
 * O QUE ELA VIU, na letra: «Quando eu vou no aspecto corpo pra aluna Mari, eu tenho os elementos. Na
 * aluna Vavá não tem nada. Você não fez o filtro por aluna do que é feito na anamnese com aquelas
 * restrições que eu te pedi? Era pra ter alguma coisa aqui da Vavá, porque a Vavá e a Mari têm
 * problemas em comum que estão selecionados lá na anamnese e no elenco delas.»
 *
 * ERAM TRÊS DEFEITOS, e os três se pareciam com «não tem nada»:
 *
 *   1. **A ficha que não é a primeira nascia toda recolhida.** `ficha(p, i === 0)` abria o Corpo só
 *      da primeira aluna; as outras nasciam com todos os blocos fechados. Como só se vê uma ficha
 *      de cada vez, escolher a Vavá dava «Corpo ▸» e mais nada. O estado de uma ficha não pode
 *      depender da posição dela na turma.
 *   2. **Os nichos do corpo não tinham a chave da aluna na âncora** (`n-corpo-0` em todas as
 *      fichas), e o painel é achado por `querySelector` — o clique da Vavá abria o painel da Mari.
 *   3. **O `id` do bloco era `corpo` para todas** — e o `aria-controls` do acordeão resolvia por
 *      `getElementById`, que devolve sempre o primeiro: recolher o Corpo da Vavá escondia o da
 *      Mari e deixava o dela aberto.
 *
 * O QUE SE MEDE AQUI, numa bancada local (a folha, a CSS e o config do pacote, mais um
 * `/api/linhas-de-base` com o recorte de cada aluna — nada toca no ar):
 *
 *   A. Toda ficha nasce com o Corpo ABERTO, e não só a primeira.
 *   B. O Corpo de cada ficha mostra o recorte DAQUELA aluna — dois recortes diferentes, dois
 *      conjuntos de aspectos diferentes.
 *   C. Clicar no nicho de uma ficha abre o painel dela, com os campos DELA (o `id` que o envio lê).
 *   D. Recolher o Corpo de uma ficha não mexe no da outra.
 *   E. O que o exercício já mede não se pergunta no corpo — a regra de 04/12 continua de pé em
 *      cada aluna, e não só na primeira.
 *
 *   node experimentos/provar-corpo-de-cada-aluna.js
 */

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { execSync } = require('node:child_process');

const RAIZ = path.resolve(__dirname, '..');
const { umPacote } = require('./lib-pacote.js');

let total = 0;
let falhas = 0;
const conferir = (titulo, ok, detalhe) => {
  total += 1;
  if (!ok) falhas += 1;
  console.log(`  ${ok ? 'ok   ' : 'FALHA'} ${titulo}${detalhe === undefined ? '' : `  → ${JSON.stringify(detalhe)}`}`);
};

let puppeteer = null;
try {
  const MARP = path.join(execSync('npm root -g').toString().trim(), '@marp-team/marp-cli');
  puppeteer = require(path.join(MARP, 'node_modules', 'puppeteer-core'));
} catch (e) { puppeteer = null; }
const chrome = process.env.CHROME_PATH
  || ['/usr/bin/google-chrome-stable', '/usr/bin/google-chrome', '/usr/bin/chromium',
    '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p));

if (!puppeteer || !chrome) {
  console.log('  NÃO FEITO — sem Chrome/Chromium nesta máquina; a prova não corre.');
  process.exit(2);
}

const PACOTE = umPacote();
const ABS = path.join(RAIZ, PACOTE);
const indice = JSON.parse(fs.readFileSync(path.join(ABS, 'ciclos.json'), 'utf8'));
const ciclo = indice.ciclos[0];
const aula = (ciclo.aulas || []).find((a) => a && a.config && !a.lancada)
  || (ciclo.aulas || []).find((a) => a && a.config);
if (!aula) {
  console.log('  NÃO FEITO — o ciclo não declara aula com config; sem ela não há folha.');
  process.exit(2);
}
const CONFIG = fs.readFileSync(path.join(ABS, aula.config));

/* DOIS RECORTES DIFERENTES, um por aluna — é isso que a linha de base publica, e é o que se serve
 * aqui. Um deles traz um basilar («o tendu»), que a regra de 04/12 manda sair do corpo: a prova
 * tem de mostrar que ele sai nas DUAS, e não só na primeira. */
const RECORTES = {
  Mari: [
    { id: 'flexibilidade-dos-isquiotibiais', nome: 'Flexibilidade dos isquiotibiais',
      grupo: 'Flexibilidade e Amplitude Articular' },
    { id: 'tendu', nome: 'o tendu', grupo: 'Os elementos basilares' },
  ],
  'Vavá': [
    { id: 'mobilidade-de-quadril', nome: 'Mobilidade de quadril (en dehors de origem)',
      grupo: 'Estrutura Óssea e Alinhamento Global (Membros Inferiores)' },
    { id: 'rotacao-dos-ombros', nome: 'Rotação e amplitude dos ombros',
      grupo: 'Complexo Escapulo-Umeral e Cervical' },
    { id: 'flexibilidade-dos-isquiotibiais', nome: 'Flexibilidade dos isquiotibiais',
      grupo: 'Flexibilidade e Amplitude Articular' },
  ],
};
const LINHAS = {
  ok: true,
  escola: 'breu',
  linhas: [
    { id: 'turma', nome: 'Turma', alunas: ['Mari'], campos: [], },
    { id: 'turma-mari', nome: 'Mari', alunas: ['Mari'], campos: RECORTES.Mari },
    { id: 'turma-vava', nome: 'Vavá', alunas: ['Vavá'], campos: RECORTES['Vavá'] },
  ],
};
const DADOS = {
  ciclo: ciclo.id, escola: 'breu', professor: ciclo.professor,
  apelidos: { mari: 'Mari', vava: 'Vavá' }, elenco: ['mari', 'vava'], aulas: {},
};

const MAPA = {
  'assets/style.css': 'tools/templates/ciclo.css',
  'assets/nav.js': 'tools/templates/nav.js',
  'assets/lib-vistas.js': 'tools/lib-vistas.js',
  'assets/eixos.js': 'motor/nucleo/eixos.js',
  'assets/lib-cifra.js': 'tools/lib-cifra.js',
  'lancamento.html': 'tools/templates/lancamento.html',
};

const srv = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
  const json = (corpo) => {
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(corpo);
  };
  if (rel === 'api/linhas-de-base') return json(JSON.stringify(LINHAS));
  if (rel === (ciclo.arquivo || '')) return json(JSON.stringify(DADOS));
  if (/^captura-aula-\d+\.json$/.test(rel)) return json(CONFIG);
  const alvo = [MAPA[rel], rel, path.join(PACOTE, rel)].filter(Boolean)
    .map((x) => path.join(RAIZ, x))
    .find((x) => x.startsWith(RAIZ) && fs.existsSync(x) && !fs.statSync(x).isDirectory());
  if (!alvo) { res.writeHead(404); res.end('nao encontrado'); return; }
  res.writeHead(200, {
    'content-type': { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
      '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8' }[path.extname(alvo)]
      || 'application/octet-stream',
    'cache-control': 'no-store',
  });
  res.end(fs.readFileSync(alvo));
});

(async () => {
  console.log('O corpo de cada aluna — a ficha que abre, o recorte que é dela');

  await new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok()));
  const base = 'http://127.0.0.1:' + srv.address().port;

  /* O RECORTE DA TURMA VEM ANTES DE CADA ALUNA NO MAPA DA PÁGINA — a última linha ganha. Uma linha
   * sem `campos` não deve apagar o recorte de ninguém, e é o que se serve primeiro para o provar. */
  const navegador = await puppeteer.launch({ executablePath: chrome, headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  try {
    const pagina = await navegador.newPage();
    await pagina.setViewport({ width: 1280, height: 900 });
    const erros = [];
    pagina.on('pageerror', (e) => erros.push(e.message));
    await pagina.goto(base + '/lancamento.html', { waitUntil: 'networkidle0' });

    await pagina.type('#senha', 'a-senha-da-prova');
    await pagina.evaluate(() => document.querySelector('#senha')
      .dispatchEvent(new Event('change', { bubbles: true })));
    await pagina.waitForFunction(() => {
      const b = document.querySelector('#lancar-aula');
      return b && !b.closest('[hidden]');
    }, { timeout: 15000 });
    await pagina.click('#lancar-aula');
    await pagina.waitForFunction(() => !!document.querySelector('#captura-campos [data-aluna]'),
      { timeout: 15000 });

    const corpoDe = () => pagina.evaluate(() => {
      const out = {};
      document.querySelectorAll('#captura-campos [data-aluna]').forEach((f) => {
        const k = f.getAttribute('data-aluna');
        const sec = [...f.querySelectorAll('section.caixa')]
          .find((s) => /^(Corpo|Linha de base)$/i.test(((s.querySelector('h2') || {}).textContent || '')
            .replace(/[▾▸]/g, '').trim()));
        if (!sec) { out[k] = null; return; }
        out[k] = {
          aberto: sec.querySelector('.secao-corpo').getAttribute('data-recolhido') === 'nao',
          nichos: [...sec.querySelectorAll(':scope > .secao-corpo > .trio > .trio-item')]
            .map((x) => x.getAttribute('data-balao')),
          grupos: [...sec.querySelectorAll(':scope > .secao-corpo > .trio > .trio-item .trio-k')]
            .map((x) => x.textContent.trim()),
          aspectos: [...sec.querySelectorAll('.nome-do-exercicio')].map((x) => x.textContent.trim()),
        };
      });
      return { fichas: out };
    });

    const inicial = await corpoDe();
    conferir('a folha abriu sem erro de script', erros.length === 0, erros.slice(0, 1));
    const chaves = Object.keys(inicial.fichas);
    conferir('há uma ficha por aluna do elenco', chaves.length === 2, chaves);

    /* A. TODAS NASCEM ABERTAS — o corpo é o primeiro bloco, e é onde se começa a medir. */
    const fechadas = chaves.filter((k) => !(inicial.fichas[k] || {}).aberto);
    conferir('o Corpo nasce ABERTO em todas as fichas, e não só na primeira',
      fechadas.length === 0, fechadas);

    /* B. O RECORTE É O DE CADA UMA. */
    const mari = inicial.fichas.mari || {};
    const vava = inicial.fichas.vava || {};
    conferir('o Corpo da Mari mostra os aspectos do recorte dela',
      mari.aspectos.length === 1 && /isquiotibiais/i.test(mari.aspectos.join(' ')), mari.aspectos);
    conferir('…e o da Vavá mostra os dela — não os da Mari, e não o vazio',
      vava.aspectos.length === 3
      && /quadril/i.test(vava.aspectos.join(' '))
      && /ombros/i.test(vava.aspectos.join(' ')), vava.aspectos);
    conferir('…e as duas listas NÃO são a mesma — o recorte é por aluna, e não da turma',
      JSON.stringify(mari.aspectos) !== JSON.stringify(vava.aspectos),
      { mari: mari.aspectos, vava: vava.aspectos });
    conferir('o que o exercício já mede sai do corpo nas DUAS (o basilar «tendu»)',
      !mari.aspectos.some((a) => /tendu/i.test(a)) && !vava.aspectos.some((a) => /tendu/i.test(a)),
      { mari: mari.aspectos, vava: vava.aspectos });

    /* C. O NICHO DE UMA FICHA ABRE O PAINEL DELA, com os campos dela. */
    const cliques = await pagina.evaluate(() => {
      const res = {};
      document.querySelectorAll('#captura-campos [data-aluna]').forEach((f) => {
        const k = f.getAttribute('data-aluna');
        const sec = [...f.querySelectorAll('section.caixa')]
          .find((s) => /^(Corpo|Linha de base)$/i.test(((s.querySelector('h2') || {}).textContent || '')
            .replace(/[▾▸]/g, '').trim()));
        const item = sec && sec.querySelector('.trio-item');
        if (!item) { res[k] = null; return; }
        item.click();
        const painel = sec.querySelector(`.trio-painel[data-painel="${item.getAttribute('data-balao')}"]`);
        res[k] = {
          balao: item.getAttribute('data-balao'),
          visivel: !!painel && !painel.hidden && !painel.closest('.trio-painel[hidden]'),
          campos: painel ? [...painel.querySelectorAll('[id^="lb-"]')].map((x) => x.id) : [],
        };
      });
      return res;
    });
    conferir('o nicho do corpo abre o painel da própria ficha, e não o da outra',
      cliques.mari && cliques.vava && cliques.mari.visivel && cliques.vava.visivel, cliques);
    conferir('…e as âncoras das duas fichas são diferentes',
      cliques.mari && cliques.vava && cliques.mari.balao !== cliques.vava.balao,
      { mari: cliques.mari && cliques.mari.balao, vava: cliques.vava && cliques.vava.balao });
    conferir('…e cada painel mede os campos da sua aluna',
      cliques.vava.campos.every((i) => /^lb-vava-/.test(i))
      && cliques.mari.campos.every((i) => /^lb-mari-/.test(i)), cliques);

    /* C2. O CORPO TAMBÉM TEM O SINAL — os vistos dos grupos, e a borda verde do bloco fechado
     * quando tudo estiver medido (04/12/2026). «A mesma coisa no corpo, tá? Vai colocar o Vzinho
     * ali do que já marcou e pronto.» A regra é a mesma do eixo: um visto por aspecto dentro do
     * grupo, e o grupo verde quando todos os seus aspectos têm régua. */
    const marcasDoCorpo = await pagina.evaluate(async () => {
      const f = document.querySelector('#captura-campos [data-aluna="mari"]');
      const sec = [...f.querySelectorAll('section.caixa')]
        .find((s) => /^(Corpo|Linha de base)$/i.test(((s.querySelector('h2') || {}).textContent || '')
          .replace(/[▾▸]/g, '').trim()));
      const grupos = [...sec.querySelectorAll(':scope > .secao-corpo > .trio > .trio-item')];
      const cls = (g) => [...g.querySelectorAll(':scope > .marcas > .visto')]
        .map((v) => (v.classList.contains('feita') ? 'feita'
          : (v.classList.contains('parcial') ? 'parcial' : 'vazia')));
      const zero = grupos.map(cls);
      // medir todos os aspectos do corpo
      [...sec.querySelectorAll('[data-conta]')].forEach((c) => {
        c.value = [...c.options].map((o) => o.value).filter(Boolean).pop();
        c.dispatchEvent(new Event('change', { bubbles: true }));
      });
      await new Promise((r) => setTimeout(r, 100));
      const tudo = grupos.map(cls);
      if (sec.getAttribute('data-dobra') !== 'fechada') {
        sec.querySelector('.secao-dobra').click();
        await new Promise((r) => setTimeout(r, 80));
      }
      const preenchido = sec.classList.contains('preenchido');
      const borda = getComputedStyle(sec).borderColor;
      /* E VOLTA A ABRIR: o estado de partida da secção D é «o Corpo da Mari aberto». Uma prova que
       * deixa o ecrã como lhe apetece faz a seguinte medir outra coisa. (O acordeão é da ficha —
       * `abrirNicho`/o gesto da dobra fecham só os irmãos dela —, e é por isso que reabrir aqui não
       * toca no Corpo da Vavá.) */
      sec.querySelector('.secao-dobra').click();
      await new Promise((r) => setTimeout(r, 80));
      return { grupos: grupos.length, zero, tudo, preenchido, borda };
    });
    conferir('o grupo do corpo leva um visto por aspecto dele',
      marcasDoCorpo.grupos > 0 && marcasDoCorpo.zero.every((l) => l.length >= 1),
      marcasDoCorpo.zero);
    conferir('…cinza sem nada medido, e verde quando todos os aspectos têm régua',
      marcasDoCorpo.zero.every((l) => l.every((x) => x === 'vazia'))
      && marcasDoCorpo.tudo.every((l) => l.every((x) => x === 'feita')), marcasDoCorpo);
    conferir('…e o bloco do Corpo, fechado e completo, fica com a borda verde',
      marcasDoCorpo.preenchido === true && marcasDoCorpo.borda === 'rgb(29, 107, 47)',
      { preenchido: marcasDoCorpo.preenchido, borda: marcasDoCorpo.borda });

    /* D. RECOLHER O CORPO DE UMA NÃO MEXE NO DA OUTRA. */
    const recolher = await pagina.evaluate(() => {
      const f = document.querySelector('#captura-campos [data-aluna="vava"]');
      const sec = [...f.querySelectorAll('section.caixa')]
        .find((s) => /^(Corpo|Linha de base)$/i.test(((s.querySelector('h2') || {}).textContent || '')
          .replace(/[▾▸]/g, '').trim()));
      sec.querySelector('.secao-dobra').click();
      const estado = (aluna) => {
        const ff = document.querySelector(`#captura-campos [data-aluna="${aluna}"]`);
        const ss = [...ff.querySelectorAll('section.caixa')]
          .find((s) => /^(Corpo|Linha de base)$/i.test(((s.querySelector('h2') || {}).textContent || '')
            .replace(/[▾▸]/g, '').trim()));
        return ss.querySelector('.secao-corpo').getAttribute('data-recolhido');
      };
      return { vava: estado('vava'), mari: estado('mari') };
    });
    conferir('recolher o Corpo da Vavá recolhe o dela, e o da Mari fica como estava',
      recolher.vava === 'sim' && recolher.mari === 'nao', recolher);
  } finally {
    await navegador.close().catch(() => {});
    srv.close();
  }

  console.log(falhas
    ? `\nFALHOU — ${total - falhas} ok, ${falhas} falha(s).`
    : `\nTUDO CERTO — ${total} asserções: cada ficha abre o seu Corpo, com o recorte daquela aluna,`
      + ' com âncoras próprias; o nicho de uma não abre o painel da outra, e recolher uma não'
      + ' mexe na outra.');
  process.exit(falhas ? 1 : 0);
})();

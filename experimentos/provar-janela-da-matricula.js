'use strict';

/**
 * provar-janela-da-matricula.js — A ALUNA ENTRA A MEIO DO CICLO, E O FORMULÁRIO NÃO A COBRA ANTES
 * (04/12/2026).
 *
 * O QUE ELA DISSE, na letra: «toda hora entra e sai aluno de uma turma. Isso é um processo comum. E
 * eu não posso registrar como ausente uma aluna que fez a matrícula hoje e já ocorreu algumas
 * semanas atrás outras aulas. […] Eu tenho que calcular a frequência dessa menina a partir do dia
 * que ela começa a fazer as aulas.» E o outro lado, que é o mesmo erro ao contrário: «eu não posso
 * dizer que ela frequentou semana passada […] se ela não estava matriculada. E aí eu coloquei falta.
 * Aí eu tenho um registro de uma pessoa que nem sequer existia na escola.»
 *
 * O QUE SE MEDE AQUI. O formulário do lançamento, numa bancada local (servidor em 127.0.0.1 com a
 * folha, a CSS e o config do pacote, e um `/api/dados` de mentira — o ar não se gasta), com duas
 * aulas do ciclo de datas diferentes e um `matriculas` que diz quando cada aluna entrou:
 *
 *   A. NA AULA ANTERIOR À ENTRADA, a aluna não tem ficha nem opção no select — não há como medi-la
 *      nem como a dizer ausente naquele dia.
 *   B. NA AULA POSTERIOR, ela está: a janela é um filtro por data, não uma lista de exclusão.
 *   C. QUEM SAIU deixa de se oferecer a partir da data da saída.
 *   D. SEM `matriculas` (um ciclo anterior a esta regra), ninguém é filtrado — não se inventa
 *      janela, e o validador é que diz que ela não está declarada.
 *
 * O CONTROLADO: a data que decide é a da AULA, e ela vem do índice do ciclo quando a aula ainda não
 * tem lançamento — é o caso em que a aluna nova aparecia para ser medida numa aula em que não era
 * aluna.
 *
 *   node experimentos/provar-janela-da-matricula.js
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
  const marca = ok ? 'ok   ' : 'FALHA';
  const extra = detalhe === undefined ? '' : `  → ${JSON.stringify(detalhe)}`;
  console.log(`  ${marca} ${titulo}${extra}`);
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
const aulas = (ciclo.aulas || []).filter((a) => a && a.data).slice(0, 2);
const [ANTES, DEPOIS] = aulas;

if (!ANTES || !DEPOIS) {
  console.log('  NÃO FEITO — o ciclo não declara duas aulas com data; sem elas não há janela a medir.');
  process.exit(2);
}

const CONFIG = fs.readFileSync(path.join(ABS, ciclo.config || 'captura-aula-01.json'));

const MAPA = {
  'assets/style.css': 'tools/templates/ciclo.css',
  'assets/nav.js': 'tools/templates/nav.js',
  'assets/lib-vistas.js': 'tools/lib-vistas.js',
  'assets/eixos.js': 'motor/nucleo/eixos.js',
  'lancamento.html': 'tools/templates/lancamento.html',
};

/** Abre a folha com um `dados` e devolve as fichas e as opções do select, por aula. */
async function abrir(navegador, dados) {
  const texto = JSON.stringify(dados);
  const srv = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
    const json = (corpo) => {
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      res.end(corpo);
    };
    if (rel === (ciclo.arquivo || '')) return json(texto);
    if (rel === 'api/linhas-de-base') return json(JSON.stringify({ ok: true, linhas: [] }));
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
  const base = await new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok('http://127.0.0.1:' + srv.address().port)));
  const pagina = await navegador.newPage();
  const erros = [];
  pagina.on('pageerror', (e) => erros.push(e.message));
  await pagina.goto(base + '/lancamento.html', { waitUntil: 'networkidle0' });

  // A porta da aula (03/12/2026): a senha abre o ciclo, o clique abre a folha.
  await pagina.type('#senha', 'a-senha-da-prova');
  await pagina.evaluate(() => document.querySelector('#senha')
    .dispatchEvent(new Event('change', { bubbles: true })));
  await pagina.waitForFunction(() => {
    const b = document.querySelector('#lancar-aula');
    return b && !b.closest('[hidden]');
  }, { timeout: 15000 });

  const medir = async (n) => {
    await pagina.select('#aula', n);
    /* A FOLHA ABRE-SE UMA VEZ. Na primeira aula o botão «Lançar aula» está à espera; nas
     * seguintes o formulário já está aberto (o gesto é por sessão) e o botão não existe para
     * clicar. Espera-se um dos dois estados — e nunca os dois, que seria esperar por nada. */
    await pagina.waitForFunction(() => {
      const b = document.querySelector('#lancar-aula');
      return !!document.querySelector('#captura-campos [data-aluna]')
        || (b && !b.closest('[hidden]'));
    }, { timeout: 15000 });
    await pagina.evaluate(() => {
      const b = document.querySelector('#lancar-aula');
      if (b && !b.closest('[hidden]')) b.click();
    });
    await pagina.waitForFunction(() => !!document.querySelector('#captura-campos [data-aluna]'),
      { timeout: 15000 });
    return pagina.evaluate(() => ({
      fichas: [...document.querySelectorAll('#captura-campos [data-aluna]')]
        .map((f) => f.getAttribute('data-aluna')),
      opcoes: [...document.querySelectorAll('#captura-aluna option')]
        .map((o) => o.textContent.trim()).filter(Boolean),
    }));
  };

  const naAntes = await medir(ANTES.n);
  const noDepois = await medir(DEPOIS.n);
  await pagina.close().catch(() => {});
  srv.close();
  return { naAntes, noDepois, erros };
}

(async () => {
  console.log('A janela da matrícula — a aluna que entrou a meio do ciclo');

  const nomes = { a: 'Aluna A', b: 'Aluna B' };
  const apelidos = { aluna_a: nomes.a, aluna_b: nomes.b };
  const comJanela = {
    ciclo: ciclo.id, escola: 'breu', professor: ciclo.professor,
    apelidos, elenco: ['aluna_a', 'aluna_b'], aulas: {},
    matriculas: {
      aluna_a: { entrou_em: '2000-01-01', saiu_em: '' },
      aluna_b: { entrou_em: DEPOIS.data, saiu_em: '' },
    },
  };

  const navegador = await puppeteer.launch({ executablePath: chrome, headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  try {
    const r = await abrir(navegador, comJanela);

    conferir('a página abre sem erro de script', r.erros.length === 0, r.erros.slice(0, 2));

    /* A. A AULA DE ANTES DA ENTRADA — a aluna B não existe lá. */
    conferir('na aula ANTERIOR à entrada, só há ficha de quem já era aluna',
      JSON.stringify(r.naAntes.fichas) === JSON.stringify(['aluna_a']), r.naAntes.fichas);
    /* COM UMA FICHA SÓ O SELECT NEM EXISTE (ele nasce quando há mais do que uma aluna), e é por
     * isso que a asserção não é «o select tem uma opção»: é a pergunta que interessa — o nome dela
     * é oferecido nalgum sítio desta aula? */
    conferir('…e o nome dela não é oferecido em sítio nenhum desta aula',
      !r.naAntes.opcoes.includes(nomes.b), r.naAntes.opcoes);

    /* B. A AULA DE DEPOIS — ela está, e é por isso que a janela não é uma exclusão. */
    conferir('na aula POSTERIOR à entrada, as duas fichas existem',
      JSON.stringify(r.noDepois.fichas) === JSON.stringify(['aluna_a', 'aluna_b']), r.noDepois.fichas);
    conferir('…e o select oferece as duas', r.noDepois.opcoes.length === 2, r.noDepois.opcoes);

    /* C. QUEM SAIU — a janela fecha pelo outro lado. */
    const saiu = JSON.parse(JSON.stringify(comJanela));
    saiu.matriculas.aluna_a.saiu_em = DEPOIS.data;
    const semEla = await abrir(navegador, saiu);
    conferir('quem saiu antes da aula deixa de se oferecer',
      JSON.stringify(semEla.noDepois.fichas) === JSON.stringify(['aluna_b']), semEla.noDepois.fichas);
    conferir('…e continua a existir na aula anterior à saída',
      JSON.stringify(semEla.naAntes.fichas) === JSON.stringify(['aluna_a']), semEla.naAntes.fichas);

    /* D. SEM `matriculas` — o ciclo anterior a esta regra: ninguém é filtrado. */
    const semMapa = { ciclo: ciclo.id, escola: 'breu', professor: ciclo.professor,
      apelidos, elenco: ['aluna_a', 'aluna_b'], aulas: {} };
    const todoMundo = await abrir(navegador, semMapa);
    conferir('sem `matriculas` na raiz, o formulário não inventa janela — lista a turma toda',
      todoMundo.naAntes.fichas.length === 2 && todoMundo.noDepois.fichas.length === 2,
      { antes: todoMundo.naAntes.fichas, depois: todoMundo.noDepois.fichas });
  } finally {
    await navegador.close().catch(() => {});
  }

  console.log(falhas
    ? `\nFALHOU — ${total - falhas} ok, ${falhas} falha(s).`
    : `\nTUDO CERTO — ${total} asserções: a aluna que entrou a meio do ciclo não aparece nas aulas`
      + ' anteriores à matrícula — nem para ser medida, nem para ser dita ausente —, aparece nas'
      + ' posteriores, some a partir da saída, e um ciclo sem as datas declaradas não é filtrado.');
  process.exit(falhas ? 1 : 0);
})();

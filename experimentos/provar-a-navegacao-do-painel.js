#!/usr/bin/env node
'use strict';

/*
 * provar-a-navegacao-do-painel.js — o botão voltou para a barra, e a navegação das abas ficou no
 * topo (08/12/2026).
 *
 * O QUE ELA PEDIU, e as duas metades: «eu tenho sempre lá embaixo um botão chamado voltar ao
 * painel […] eu preciso sempre rolar a página até o fim pra poder voltar. […] Ali naquele espaço a
 * gente vai colocar esse botão.» E, sobre as abas: «na medida em que eu rolo a página, ela também
 * vai para esse espaço ali funcionando então como uma forma de navegação que fica fixa no topo.»
 *
 * E A RESTRIÇÃO QUE ELA PÔS À FORMA, e que é metade da prova: «a gente não tem menu com navegação
 * horizontal, nem aba com navegação horizontal». No telemóvel a navegação é a mesma que os
 * Bastidores já usam — a pílula que sobe a folha com as mesmas abas —, presa na mesma banda.
 *
 * O QUE SE MEDE, e são três famílias de pergunta:
 *
 *   A. A MARCAÇÃO — o botão está na barra, em todas as páginas do painel, e já não está no rodapé
 *      de nenhuma; a tira e a pílula nascem da MESMA lista de abas, e a pílula diz a aba aberta.
 *   B. OS SELECTORES — o `display` da tira e da pílula é decidido por largura, e entre 561 e 640
 *      (onde o corte da peça da pílula não chega) quem manda é a regra do painel. Foi aqui que
 *      nasceu um defeito durante a obra: a tira escondida e a pílula invisível — a página SEM
 *      nenhuma forma de mudar de aba.
 *   C. A GEOMETRIA, num navegador — a banda presa a 360/390/430/641/1280, a folha que abre e
 *      fecha, a aba que troca, e o botão com 36 px de alvo.
 *
 * SEM CHROME, a secção C diz «não executado» e não «aprovado»: uma prova que não mediu não é uma
 * prova que passou.
 *
 *   node experimentos/provar-a-navegacao-do-painel.js
 */

const fs = require('fs');
const path = require('path');
const http = require('http');

const RAIZ = path.join(__dirname, '..');
const painel = require(path.join(RAIZ, 'motor/servidor/painel-html.js'));
const comercial = require(path.join(RAIZ, 'motor/nucleo/comercial.js'));
const { navDoPainel } = require(path.join(RAIZ, 'tools/templates/nav-html.js'));

let ok = 0;
let ko = 0;
let naoExecutado = 0;
function provar(afirmacao, verdadeiro, detalhe) {
  if (verdadeiro) { ok += 1; console.log('  ok    ' + afirmacao); return; }
  ko += 1;
  console.log('  FALHA ' + afirmacao + (detalhe === undefined ? ''
    : '  → ' + JSON.stringify(detalhe).slice(0, 260)));
}
function ausente(afirmacao, motivo) {
  naoExecutado += 1;
  console.log('  NÃO EXECUTADO  ' + afirmacao + ' — ' + motivo);
}

// ------------------------------------------------------------------ o dado de ensaio
/* ZEROS E NOMES INVENTADOS. Este ficheiro é versionado e o repositório é público: um CPF, um CNPJ
 * ou uma chave Pix verdadeira aqui ficavam no histórico para sempre. O que se mede é a forma de uma
 * linha, não o documento de ninguém. */
const ESCOLAS = [
  { slug: 'breu', nome: 'Breu', professor: 'demi-plie', plano: 'basico', planoNome: 'Básico',
    estadoComercial: 'ativa', total: 32, ciclo: '01' },
];
const EXTRATO = [{
  escola: 'breu', nome: 'Breu', contratoVivo: true, valorCentavos: 6990, situacao: 'em dia',
  planoNome: 'Básico',
  meses: [{ mes: '2026-12', rotulo: 'dezembro de 2026', vencimento: '2026-12-27',
    valorCentavos: 6990, status: 'a-vencer' }],
}];

const PAGINAS = {
  '/financeiro': painel.paginaFinanceira({
    pix: { chave: '00000000-0000-0000-0000-000000000000', titular: 'Titular de Exemplo' },
    descontos: [], escolas: ESCOLAS, extrato: EXTRATO,
    catalogo: comercial.catalogoDaPagina(),
    dados: [{ escola: 'breu', nome: 'Breu', cnpj: '00.000.000/0000-00', email: 'e@exemplo.br',
      telefone: '(00) 0000-0000' }],
  }),
  '/monitoramento': painel.paginaDoMonitoramento({ retrato: {}, cambio: 5.4 }),
  '/vivas': painel.paginaDasVivas({
    escolas: ESCOLAS, ordem: ['breu'], professores: [{ slug: 'demi-plie', nome: 'Demi Plié' }],
  }),
  '/apagadas': painel.paginaDasApagadas({
    escolas: [], ordem: [], professores: [],
  }),
  '/professores': painel.paginaDosProfessores({ professores: [], escolas: [], ordem: [], contatos: [] }),
  '/contatos': painel.paginaDosContatos({ entradas: [], lidas: 0 }),
  '/consultores': painel.paginaDosConsultores({ consultores: [], livros: {} }),
};

async function principal() {
  /* ── A ── a marcação ─────────────────────────────────────────────────────────────────────── */
  console.log('A. O botão vive na barra — em todas as páginas do painel, e em nenhum rodapé');
  {
    const semBotao = navDoPainel({ atual: 'financeiro' });
    const comBotao = navDoPainel({ atual: 'financeiro', voltar: '/' });
    provar('sem `voltar`, a barra continua a ser só a marca (a raiz não ganha o botão)',
      !/nav-voltar/.test(semBotao), null);
    provar('com `voltar`, o botão aparece', /class="nav-voltar" href="\/"/.test(comBotao), null);
    /* A POSIÇÃO: depois da marca, e antes de tudo o resto. É o «ao lado da logomarca» dela. */
    const iMarca = comBotao.indexOf('class="marca"');
    const iBotao = comBotao.indexOf('class="nav-voltar"');
    const iMenu = comBotao.indexOf('nav-links');
    provar('…depois da logomarca', iMarca !== -1 && iBotao > iMarca, [iMarca, iBotao]);
    provar('…e antes do menu', iMenu === -1 || iBotao < iMenu, [iBotao, iMenu]);
    provar('…e diz o que faz, com a seta escondida do leitor de ecrã',
      /nav-voltar-seta" aria-hidden="true"/.test(comBotao) && /Voltar ao painel<\/a>/.test(comBotao), null);

    /* TODAS AS PÁGINAS DO CASCO. A lista é a das rotas que usam `pagina()` — se nascer uma nona,
     * ela entra aqui ao mesmo tempo que nasce, e é isso que impede a «Escola apagada» de ficar
     * outra vez sem botão (foi a única que nunca o teve, e ninguém deu por isso). */
    const rotas = Object.keys(PAGINAS);
    const semBarra = rotas.filter((r) => !/class="nav-voltar"/.test(PAGINAS[r]));
    provar('todas as ' + rotas.length + ' páginas do painel têm o botão na barra',
      semBarra.length === 0, semBarra);
    const comRodape = rotas.filter((r) => /<a class="acao secundario" href="\/">Voltar ao painel/.test(PAGINAS[r]));
    provar('…e nenhuma tem o botão do rodapé (dois sítios para o mesmo gesto divergem)',
      comRodape.length === 0, comRodape);
  }

  /* ── B ── a tira e a pílula, da mesma lista ────────────────────────────────────────────────── */
  console.log('\nB. A tira e a pílula nascem da MESMA lista de abas');
  {
    const fin = PAGINAS['/financeiro'];
    provar('o financeiro tem a banda que fica presa (`.tira-de-abas`)', /class="tira-de-abas"/.test(fin), null);
    provar('…com a tira das abas lá dentro', /class="tira-de-abas"><nav class="abas"/.test(fin), null);
    provar('…e a pílula, com a folha', /data-folha="fi-abas"/.test(fin)
      && /id="fi-abas-menu"/.test(fin) && /id="fi-abas-veu"/.test(fin), null);

    const abasDaTira = (fin.match(/class="aba" role="tab"/g) || []).length;
    const abasDaFolha = (fin.match(/class="menu-de-acoes-item" data-aba=/g) || []).length;
    provar('a folha tem exactamente as mesmas abas da tira (' + abasDaTira + ')',
      abasDaTira === 4 && abasDaFolha === 4, [abasDaTira, abasDaFolha]);

    provar('a pílula diz a aba aberta, e não «Seções»',
      /id="fi-abas-rotulo">Mensalidades</.test(fin), null);
    /* O MONITORAMENTO ABRE NA ABA PEDIDA — a tira e a pílula têm de dizer o mesmo. */
    const mon = PAGINAS['/monitoramento'];
    provar('o monitoramento abre na primeira aba, e a pílula diz o mesmo',
      /id="mo-abas-rotulo">O consumo</.test(mon), null);

    const semAbas = PAGINAS['/vivas'];
    provar('uma página sem abas não tem banda nem pílula',
      !/tira-de-abas/.test(semAbas) && !/acoes-do-menu/.test(semAbas), null);
  }

  /* ── C ── os selectores: a largura decide, e não há vão sem navegação ─────────────────────── */
  console.log('\nC. O corte da largura não deixa nenhum vão sem navegação');
  {
    const CSS = fs.readFileSync(path.join(RAIZ, 'tools', 'templates', 'ciclo.css'), 'utf8');
    /* O DEFEITO QUE ESTA SECÇÃO GUARDA. A pílula só se vê no `@media (max-width: 560px)` de
     * `.acoes-da-lista`; a banda do painel esconde a tira até 640. Entre 561 e 640 ficava o pior
     * dos mundos: tira escondida e pílula invisível. Mediu-se a 561 e a 640: banda de 0 px.
     * A regra do painel tem de trazer o `display: block` da pílula dentro do MESMO bloco. */
    const bloco640 = (() => {
      const i = CSS.indexOf('@media (max-width: 640px) {\n  body[data-layout="painel"] .tira-de-abas');
      if (i === -1) return null;
      let profundidade = 0;
      for (let j = CSS.indexOf('{', i); j < CSS.length; j += 1) {
        if (CSS[j] === '{') profundidade += 1;
        else if (CSS[j] === '}') {
          profundidade -= 1;
          if (profundidade === 0) return CSS.slice(i, j + 1);
        }
      }
      return null;
    })();
    provar('o corte do painel existe, e é 640', Boolean(bloco640), null);
    provar('…e nele a pílula é declarada VISÍVEL (o vão de 561 a 640 não pode ficar sem navegação)',
      Boolean(bloco640) && /\.acoes-do-menu\s*\{[^}]*display:\s*block/.test(bloco640), null);
    provar('…e a tira é escondida no mesmo bloco',
      Boolean(bloco640) && /\.abas\s*\{[^}]*display:\s*none/.test(bloco640), null);
    provar('a banda presa está declarada para o painel, e só para ele',
      /body\[data-layout="painel"\] \.tira-de-abas \{[^}]*position:\s*sticky/.test(CSS), null);
    provar('o botão da barra tem 36 px de alvo e o filete do botão da aparência',
      /\.topnav \.nav-voltar \{[^}]*min-height:\s*2\.25rem/.test(CSS)
      && /\.topnav \.nav-voltar \{[^}]*--ornamento-forte/.test(CSS), null);
  }

  /* ── D ── a geometria, num navegador ──────────────────────────────────────────────────────── */
  console.log('\nD. A geometria, medida num navegador');
  const puppeteer = (() => {
    try { return require(path.join(RAIZ, 'node_modules', 'puppeteer-core')); } catch (e) { return null; }
  })();
  const chrome = ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium',
    '/usr/bin/chromium-browser', process.env.CHROME].filter(Boolean).find((c) => fs.existsSync(c));
  if (!puppeteer || !chrome) {
    ausente('a banda presa, a folha e o alvo do botão',
      'sem Chrome ou sem puppeteer-core nesta máquina');
    return;
  }

  const TIPOS = { '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
  const servidor = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    if (PAGINAS[u.pathname]) {
      res.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' });
      return res.end(PAGINAS[u.pathname]);
    }
    if (u.pathname.startsWith('/api/')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end('{"ok":false}');
    }
    const f = path.join(RAIZ, 'raiz', u.pathname);
    if (fs.existsSync(f) && fs.statSync(f).isFile()) {
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' });
      return res.end(fs.readFileSync(f));
    }
    res.writeHead(404); res.end('não');
  });
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  const porta = servidor.address().port;
  const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--no-sandbox'] });
  const medir = async (rota, largura) => {
    const page = await browser.newPage();
    await page.setViewport({ width: largura, height: 844 });
    await page.goto('http://127.0.0.1:' + porta + rota, { waitUntil: 'networkidle2' });
    const repouso = await page.evaluate(() => {
      const q = (s) => document.querySelector(s);
      const alt = (s) => { const e = q(s); return e ? Math.round(e.getBoundingClientRect().height) : 0; };
      const visivel = (s) => {
        const e = q(s);
        if (!e) return false;
        return getComputedStyle(e).display !== 'none' && e.offsetParent !== null;
      };
      return {
        barra: alt('.topnav'), voltar: alt('.nav-voltar'),
        tira: visivel('.tira-de-abas .abas'), pilula: visivel('.tira-de-abas .acoes-do-menu'),
        estouro: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    });
    await page.evaluate(() => window.scrollTo(0, 900));
    await new Promise((r) => setTimeout(r, 350));
    const rolando = await page.evaluate(() => {
      const q = (s) => document.querySelector(s);
      const caixa = (s) => {
        const e = q(s);
        if (!e) return null;
        const b = e.getBoundingClientRect();
        return { top: Math.round(b.top), h: Math.round(b.height) };
      };
      const tira = q('.tira-de-abas .abas');
      const alvo = tira && getComputedStyle(tira).display !== 'none'
        ? '.tira-de-abas .abas' : '.tira-de-abas .acoes-do-menu';
      const t = caixa(alvo);
      return { preso: t, titulo: caixa('header.doc'), banda: t ? t.top + t.h : 0, barraAlt: caixa('.topnav') };
    });
    await page.close();
    return { repouso, rolando };
  };

  try {
    /* O COMPUTADOR: a tira presa, a pílula fora, e o título encolhido por cima. */
    const pc = await medir('/financeiro', 1280);
    provar('a 1280 a tira das abas está presa e a pílula não aparece',
      pc.repouso.tira === true && pc.repouso.pilula === false, pc.repouso);
    /* A TOLERÂNCIA É DE 2 px, e não zero: o `--titulo-preso` que o `nav.js` publica é o `ceil` da
     * altura medida (52 para um título de 51,4), e por isso a banda assenta 1 px abaixo. Zero
     * seria uma asserção a exigir que o arredondamento não existisse. */
    provar('…e ela fica encostada por baixo do título encolhido',
      Math.abs(pc.rolando.preso.top - (pc.rolando.titulo.top + pc.rolando.titulo.h)) <= 2,
      [pc.rolando.preso, pc.rolando.titulo]);
    provar('…e a banda presa não passa de 150 px a 1280', pc.rolando.banda <= 150, pc.rolando.banda);

    /* O TELEMÓVEL: a pílula no lugar da tira, presa na mesma banda. */
    const tel = await medir('/financeiro', 390);
    provar('a 390 a tira sai e a pílula fica (é o par de "Seções" dos Bastidores)',
      tel.repouso.tira === false && tel.repouso.pilula === true, tel.repouso);
    provar('…e a pílula está presa, não se vai com a rolagem', tel.rolando.preso !== null
      && tel.rolando.preso.top > 0, tel.rolando.preso);
    provar('…com a mesma banda do computador, dentro de 10 px',
      Math.abs(tel.rolando.banda - pc.rolando.banda) <= 10,
      [tel.rolando.banda, pc.rolando.banda]);

    /* O VÃO DE 561 A 640 — o defeito que esta obra criou e corrigiu. */
    for (const largura of [561, 640]) {
      const vao = await medir('/financeiro', largura);
      provar('a ' + largura + ' há navegação: a pílula aparece quando a tira sai',
        (vao.repouso.tira === true) || (vao.repouso.pilula === true), vao.repouso);
    }

    /* NENHUMA NAVEGAÇÃO HORIZONTAL — a restrição dela, medida. */
    for (const largura of [360, 390, 430, 561, 640, 641, 1280]) {
      const m = await medir('/financeiro', largura);
      provar('a ' + largura + ' a página não transborda na horizontal', m.repouso.estouro === false,
        m.repouso);
    }

    /* O BOTÃO: 36 px de alvo, e a barra a crescer 6. */
    const b = await medir('/vivas', 390);
    provar('o botão da barra tem 36 px de altura (o alvo, não o desenho)',
      b.repouso.voltar === 36, b.repouso.voltar);
    provar('…e a barra mede 55 (49 + 6, o que o alvo maior custa)',
      b.repouso.barra === 55, b.repouso.barra);
    provar('numa página sem abas não há banda presa', b.rolando.banda === 0, b.rolando.banda);

    /* A FOLHA: abre, troca a aba, fecha e o rótulo acompanha. */
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844 });
    await page.goto('http://127.0.0.1:' + porta + '/financeiro', { waitUntil: 'networkidle2' });
    const folha = await page.evaluate(async () => {
      const botao = document.querySelector('.tira-de-abas .acoes-do-menu');
      const menu = document.getElementById('fi-abas-menu');
      const veu = document.getElementById('fi-abas-veu');
      const rotulo = document.getElementById('fi-abas-rotulo');
      botao.click();
      await new Promise((r) => setTimeout(r, 150));
      const abriu = !menu.hidden && !veu.hidden;
      menu.querySelectorAll('[data-aba]')[2].click();
      await new Promise((r) => setTimeout(r, 150));
      return {
        abriu,
        fechou: menu.hidden && veu.hidden,
        rotulo: rotulo.textContent,
        painelAberto: document.querySelectorAll('.aba-painel:not([hidden])').length,
        qualPainel: (document.querySelector('.aba-painel:not([hidden])') || {}).id,
      };
    });
    await page.close();
    provar('a pílula abre a folha, com o véu', folha.abriu === true, folha);
    provar('…escolher um item troca a aba, fecha a folha e o véu', folha.fechou === true, folha);
    provar('…e só fica um painel à vista, o da aba escolhida',
      folha.painelAberto === 1 && folha.qualPainel === 'fi-painel-descontos', folha);
    provar('…e o rótulo da pílula passa a dizer a aba escolhida',
      folha.rotulo === 'Os descontos', folha.rotulo);
  } finally {
    await browser.close();
    servidor.close();
  }
}

principal().then(() => {
  console.log('');
  if (ko) {
    console.log('FALHOU — ' + ko + ' de ' + (ok + ko) + ' asserção(ões).'
      + (naoExecutado ? ' ' + naoExecutado + ' não executada(s).' : ''));
    process.exit(1);
  }
  console.log('TUDO CERTO — ' + ok + ' asserção(ões): o botão vive na barra em todas as páginas do'
    + ' painel e já não está em rodapé nenhum, a tira das abas fica presa no computador, a pílula'
    + ' com a folha toma o lugar dela no telemóvel — sem navegação horizontal em largura nenhuma —,'
    + ' e o rótulo da pílula diz em que aba se está.'
    + (naoExecutado ? ' (' + naoExecutado + ' não executada(s).)' : ''));
}).catch((e) => {
  console.error('EXPLODIU: ' + ((e && e.stack) || e));
  process.exit(1);
});

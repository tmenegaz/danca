#!/usr/bin/env node
'use strict';

/**
 * provar-formulario-da-aula.js — o formulário do lançamento, em navegador.
 *
 * O PEDIDO DELA (06/11/2026), e ele tem três partes:
 *
 *   «Nós precisamos ajustá-lo para ter a identidade visual adequada com o nosso plano de
 *    identidade […] E aí precisamos também verificar o que que deriva aqui de verdade, porque […]
 *    aqui diz que tem presentes aluno A, B e C. Não é verdade.»
 *
 *   «Essa forma como é apresentada aqui não é fácil para o professor responder, ela é complexa.
 *    Quando tem aqui três campos de texto […] a gente vai colocar isso como elementos de marcação
 *    […] a gente vai ter os mesmos objetivos, mesmos itens, né, que ele observa […] aqueles nossos
 *    três eixos que são super importantes, o que é corpo, o que é técnica e o que é poiese. E aí
 *    ele vai simplesmente marcar o que aconteceu de novo e isso, de fato, ele tem que escrever […]
 *    Agora, o que surpreendeu vai ser só marcar, surpreendeu? Sim. Precisou de ajuste? Sim. Daí
 *    ele escreve se precisou de ajuste. Precisou de ajuste tem como valor padrão não.»
 *
 * A MATRIZ (06/11/2026, a segunda volta do mesmo dia). Ela viu o formulário pronto e disse o que
 * faltava:
 *
 *   «a gente tem que elaborar um outro modelo onde a parte de cima a gente tem por linha os alunos
 *    e por coluna a gente precisa acrescentar outras colunas […] Eu não tenho essa linha de base
 *    orientada por aluno e eu preciso ter isso.»
 *
 * O QUE SE PROVA AQUI, e cada item corresponde a uma frase dela:
 *
 *   A. A MATRIZ — e, desde 20/11/2026, a RELAÇÃO: **o formulário pergunta o que a folha declara,
 *      uma vez por par (espaço, item), no eixo que a taxonomia manda**. As linhas são as alunas do
 *      elenco; as colunas são os aspectos; nenhum bloco da folha fica fora dos três eixos; todo
 *      item declarado tem a sua célula e nenhuma célula existe sem declaração; e o número de
 *      marcas por aluna sai da CONTA (corpo pelo PO + técnica + poiesis), não de um literal.
 *      É esta a secção que serve às aulas que ainda vêm: ela não sabe quantos itens a aula tem —
 *      compara os dois lados. Foi ela que revelou que cinco blocos da folha da `breu`
 *      («Técnica — Solo» … «Técnica — Expressão») caíam fora dos eixos, por a página decidir o
 *      eixo com uma segunda cópia da regra;
 *   B. «O plano foi seguido?» é UMA pergunta de três estados (sim / em parte / não) com um texto —
 *      as duas perguntas que diziam a mesma coisa deixaram de existir;
 *   C. a escrita obrigatória é uma só quando o plano é seguido — «o que aconteceu de novo»;
 *   D. o payload passa no `validar-dados-ciclo.js`, a linha de base vai por aluna (uma marca por
 *      aspecto do PO), e uma marca fora do vocabulário é recusada (inclusive ali, que até hoje
 *      passava sem ser olhado);
 *   E. a LARGURA: a coluna do formulário é a do documento mais a do roteiro — 1132px a 1280, e
 *      não os 828 que sobravam de uma coluna de índice que o formulário não tem;
 *   F. a MATRIZ QUE NÃO CABE: as colunas crescem com o dado, e cada tabela diz se cabe
 *      (`data-rolagem`) — a fileira de setas aparece só onde não cabe, as setas andam a caixa e
 *      desligam-se no fim do caminho. A asserção é a REGRA, caixa a caixa, e não «a primeira
 *      tabela a 1280»: a mesma tela tem caixas com e sem setas;
 *   G. a PRESENÇA com cinquenta alunas: uma caixa que abre (e não uma linha de cinquenta nomes),
 *      com todos/nenhum, e a matriz a seguir a marcação sem perder o que já estava escrito;
 *   H. a página não estoura na horizontal, nem a 1280 nem a 390.
 *
 * A PROVA NÃO SABE QUAL É A ESCOLA NEM A AULA. O pacote vem do `lib-pacote.js` e a aula da prova é
 * a primeira sem lançamento que o índice declara; o config é o que o índice nomeia
 * (`aulas[].config`). Trocar de escola, de ciclo ou de aula não muda uma linha — é o que a torna
 * reutilizável para as aulas que ainda vêm.
 *
 * Requer Chrome/Chromium (puppeteer-core vem com o marp-cli global). Sem ele: NÃO FEITO.
 *
 *   node experimentos/provar-formulario-da-aula.js
 */

const fs = require('fs');
const http = require('http');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

const raiz = path.resolve(__dirname, '..');

let puppeteer;
try {
  const MARP = path.join(execSync('npm root -g').toString().trim(), '@marp-team/marp-cli');
  puppeteer = require(path.join(MARP, 'node_modules', 'puppeteer-core'));
} catch {
  console.error('provar-formulario-da-aula: puppeteer-core não encontrado — NÃO FEITO.');
  process.exit(1);
}
const executavel = process.env.CHROME_PATH
  || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p));
if (!executavel) {
  console.error('provar-formulario-da-aula: Chrome/Chromium não encontrado — NÃO FEITO.');
  process.exit(1);
}

const { umPacote } = require('./lib-pacote.js');
/* A TAXONOMIA É A DO PRODUTO (20/11/2026): o mesmo módulo que a página carrega como
 * `assets/eixos.js`. A prova não reescreve a regra — se ela divergisse da página, a prova estaria
 * a medir a sua própria cópia. */
const Eixos = require(path.join(raiz, 'motor/nucleo/eixos.js'));
const Vistas = require(path.join(raiz, 'tools/lib-vistas.js'));
const { chaveDoItem } = Vistas.helpers;
const semAcentoLocal = Eixos.semAcento;
const PACOTE = umPacote();
const ABS = path.join(raiz, PACOTE);

/* AS ENTRADAS REAIS do ciclo: o PO e o plano que a página carrega ao lado do JSON de dados. */
const PO = JSON.parse(fs.readFileSync(path.join(ABS, 'po-01.json'), 'utf8'));
const indice = JSON.parse(fs.readFileSync(path.join(ABS, 'ciclos.json'), 'utf8'));
const ciclo = indice.ciclos[0];

/* O ESTADO DE UMA AULA, DERIVADO AQUI — porque o índice já não o declara (15/11/2026).
 *
 * Ele era um campo do `ciclos.json` (`estado`), e era o juízo do instante em que o índice foi
 * gerado: um ficheiro versionado que mudava sozinho quando o prazo de uma aula vencia. Saiu do
 * índice, e quem o quer calcula-o — é a mesma conta do formulário (`estadoDaAula`, em
 * `lancamento.html`), feita aqui com o relógio desta bancada. A REGRA não mudou; mudou o sítio
 * onde ela corre. */
function estadoDaAula(a, quando = new Date()) {
  const prazo = a && a.prazo ? new Date(a.prazo) : null;
  if (!prazo) return '';
  if (quando.getTime() >= prazo.getTime()) return 'nao_dada';
  const fim = a.data && a.fim ? new Date(`${a.data}T${a.fim}`) : null;
  return fim && quando.getTime() >= fim.getTime() ? 'dada' : 'planejada';
}

/* A AULA DA PROVA: a primeira que o índice declara como DADA e que ainda não tem lançamento —
 * é a única em que o painel abre (`primeiraSemDado`). Derivada do índice, não fixa em código. */
const arquivoDados = ciclo.arquivo;
const apelidos = { aluna_a: 'Aluna A', aluna_b: 'Aluna B' };
/* A ESCOLA VEM DO ÍNDICE DO PACOTE, e não de um literal: era `calango`, escola expurgada. O
 * `escola` do `ciclos.json` é o nome como se escreve («Breu»); o slug sai do caminho do pacote
 * (`ciclo-01-<slug>-<turma>`), e é ele que o JSON de dados carrega. */
const ESCOLA = (() => {
  const nome = path.basename(ABS);                       // ciclo-01-breu-rosa
  const partes = nome.replace(/^ciclo-\d+-/, '').split('-');
  return partes.length > 1 ? partes[0] : (ciclo.escola || 'escola');
})();

/* OS ITENS DO CORPO que o PO declara — a coluna da tabela da linha de base. Calculados UMA vez
 * aqui: a secção A compara a tela com eles, e a secção D conta as marcas gravadas por eles.
 *
 * A MESMA REGRA DA PÁGINA (04/12/2026). Palavras dela: «os elementos basilares […] não vão entrar
 * no aspecto corpo, porque eles já são observados, testados, aprimorados nos exercícios». Os
 * basilares e as cinco posições saem, e a prova não pode continuar a exigi-los na tela — quem
 * decide é `Vistas.helpers.noCorpoDoLancamento`, a função que a página usa, e não uma segunda
 * lista escrita aqui. É a mesma pergunta de sempre: a tela mostra o que a regra manda. */
const corpoItens = (() => {
  const itens = [];
  for (const d of PO.itensPorDimensao || []) {
    const eixo = String(d.eixo || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (eixo !== 'Corpo') continue;
    for (const bruto of String(d.itens || '').split(';')) {
      const item = bruto.trim();
      if (!item || /^sem\s+(restri|nenhum|altera)/i.test(item)) continue;
      if (!Vistas.helpers.noCorpoDoLancamento({ grupo: d.dimensao, item })) continue;
      if (itens.indexOf(item) === -1) itens.push(item);
    }
  }
  return itens;
})();

const DADOS_EM_CLARO = JSON.stringify({ ciclo: ciclo.id, escola: ESCOLA, aulas: {},
  apelidos }, null, 2) + '\n';

/* O item que o PO declara como AUSÊNCIA, e não como coisa a olhar. */
const AUSENCIA = /^sem\s+(restri|nenhum|altera)/i;

let total = 0;
let falhas = 0;
function provar(rotulo, condicao, detalhe) {
  total += 1;
  if (condicao) { console.log('  ok    ' + rotulo); return; }
  falhas += 1;
  console.log('  FALHA ' + rotulo + (detalhe === undefined ? '' : '  → ' + JSON.stringify(detalhe)));
}

function servir() {
  const MAPA = { 'assets/style.css': 'tools/templates/ciclo.css',
    'assets/nav.js': 'tools/templates/nav.js',
    'assets/lib-vistas.js': 'tools/lib-vistas.js',
    'assets/lib-cifra.js': 'tools/lib-cifra.js',
    /* A TAXONOMIA DOS EIXOS ENTROU NO PACOTE A 20/11/2026: o formulário lia-a de uma cópia sua, e
     * a cópia divergiu (cinco blocos fora dos eixos). A bancada serve o ficheiro como o gerador o
     * copia — mesmo caminho, mesmo conteúdo. */
    'assets/eixos.js': 'motor/nucleo/eixos.js',
    'lancamento.html': 'tools/templates/lancamento.html' };
  const srv = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
    // O JSON DE DADOS EM CLARO — é o caso do «arquivo baixado», e é o único em que não se pede
    // senha. O do pacote é o envelope cifrado: sem senha ele não abre, e o formulário ficaria
    // vazio por um motivo que não tem a ver com o que se mede aqui.
    if (rel === arquivoDados) {
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      res.end(DADOS_EM_CLARO);
      return;
    }
    const alvo = [MAPA[rel], rel, path.join(PACOTE, rel)].filter(Boolean)
      .map((x) => path.join(raiz, x))
      .find((x) => x.startsWith(raiz) && fs.existsSync(x) && !fs.statSync(x).isDirectory());
    if (!alvo) { res.writeHead(404); res.end('nao encontrado'); return; }
    const tipo = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
      '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
      '.svg': 'image/svg+xml' }[path.extname(alvo)] || 'application/octet-stream';
    res.writeHead(200, { 'content-type': tipo, 'cache-control': 'no-store' });
    res.end(fs.readFileSync(alvo));
  });
  return new Promise((pronto) => srv.listen(0, '127.0.0.1',
    () => pronto({ srv, base: `http://127.0.0.1:${srv.address().port}` })));
}

(async () => {
  /* Os números que o fecho imprime — medidos, não escritos. */
  const medido = {};
  /* O config da aula da prova: o que o índice do ciclo nomeia (`aulas[].config`), o MESMO arquivo
   * que a página carrega. Preenchido na secção A e usado também na D. */
  const CONFIG = {};
  const { srv, base } = await servir();
  const navegador = await puppeteer.launch({
    executablePath: executavel,
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const erros = [];
  try {
    const pagina = await navegador.newPage();
    await pagina.setViewport({ width: 1280, height: 900 });
    pagina.on('pageerror', (e) => erros.push('pageerror: ' + e.message));
    pagina.on('console', (m) => { if (m.type() === 'error') erros.push('console: ' + m.text()); });
    await pagina.goto(`${base}/lancamento.html`, { waitUntil: 'networkidle0' });

    /* A AULA DA PROVA: uma aula SEM LANÇAMENTO — é só disso que o painel precisa.
     *
     * Antes era «a primeira `dada`», e isso fazia a prova depender do RELÓGIO: `dada` é o
     * intervalo entre o fim da aula e o prazo dela (24h), e um dia sem aula nessa janela deixava
     * a prova vermelha — «o índice não declara nenhuma aula “dada”» — sem que nada tivesse
     * mudado no formulário. Medido em 06/11/2026, com o índice regenerado. A ordem de
     * preferência mantém o caso mais interessante primeiro (dada, depois planejada) e cai numa
     * pulada só quando não há outra — a pulada também não tem dado, e o painel também abre. */
    /* A AULA QUE A PÁGINA OFERECE É A QUE TEM `config` (04/12/2026). A regra é da página
     * (`aulaCriada`): o calendário tem oito linhas, e as que ainda não têm documento existem como
     * PLANO, não como aula — oferecê-las foi como o lançamento da 04 foi gravado numa aula que nunca
     * nasceu. A prova pedia «a primeira sem `lancada`», e com o ciclo da `breu` inteiro lançado até
     * à 05 ela passou a apontar para a 06, que a página (correctamente) não lista. O DADO DA PROVA é
     * vazio — ela serve um `-dados.json` sem aulas —, e por isso o que a página oferece são as
     * cinco criadas; a prova tem de escolher entre essas. */
    /* A ÚLTIMA AULA CRIADA, e não a primeira por estado (04/12/2026). Com o ciclo da `breu`
     * lançado até à 05, a «primeira planejada» passou a ser a 01 — e a folha dela declara menos
     * facetas do que a 05, o que fazia três asserções medirem outra coisa sem dizer que mediram
     * outra coisa. A aula em preparação é a mais recente criada, e é a folha dela que esta prova
     * descreve («a técnica do jéte tem dois»); escolhê-la por posição é determinista e diz porquê. */
    const criadas = (ciclo.aulas || []).filter((a) => a.config);
    const aulaDaProva = criadas[criadas.length - 1];
    await pagina.waitForFunction(() => document.querySelector('#aula')
      && document.querySelector('#aula').options.length > 1, { timeout: 15000 });
    const opcoes = await pagina.$$eval('#aula option', (os) => os.map((o) => o.value));
    provar('o filtro lista a aula sem dado (a da prova)', aulaDaProva && opcoes.includes(aulaDaProva.n),
      { esperada: aulaDaProva && aulaDaProva.n, opcoes });
    if (!aulaDaProva) throw new Error('o índice não declara nenhuma aula sem lançamento — sem ela não há painel');

    await pagina.select('#aula', aulaDaProva.n);

    /* A PORTA DA AULA (03/12/2026) — o gesto que ela ditou, medido como ela o descreveu:
     *
     *   «Primeiro preenche a senha do professor. Se a senha estiver certa, a borda tem que ficar
     *   verde e vai aparecer o botão lançar aula. Aí o professor clica em lançar aula e aí sim ele
     *   entra no formulário.»
     *
     * Sem isto a folha não abre — e é essa a garantia: nada de formulário antes do gesto. Se o
     * botão voltar a nascer sozinho, ou se o formulário voltar a abrir antes do clique, estas
     * três asserções caem. */
    const porta = await pagina.evaluate(() => {
      const c = document.querySelector('#captura');
      const titulo = document.querySelector('#captura-titulo');
      const lancar = document.querySelector('#lancar-aula');
      return {
        visivel: !!c && !c.hidden && c.open,
        tituloEscondido: !!titulo && titulo.hidden,
        botaoEscondido: !lancar || lancar.closest('[hidden]') !== null || lancar.hidden,
        temFormulario: !!document.querySelector('#captura-campos .caixa'),
        temSenha: !!document.querySelector('#senha'),
      };
    });
    provar('a porta aparece com o campo da senha e sem o botão', porta.visivel && porta.temSenha
      && porta.botaoEscondido, porta);
    provar('…e o formulário não se oferece antes do gesto', !porta.temFormulario, porta);

    await pagina.type('#senha', 'a-senha-da-prova');
    await pagina.evaluate(() => document.querySelector('#senha')
      .dispatchEvent(new Event('change', { bubbles: true })));
    await pagina.waitForFunction(() => {
      const b = document.querySelector('#lancar-aula');
      const ok = document.querySelector('#porta-da-aula .campo-senha');
      return b && !b.closest('[hidden]') && ok && ok.classList.contains('ok');
    }, { timeout: 15000 });
    provar('com a senha aceita, o filete do campo fica verde e nasce o botão «Lançar aula»',
      await pagina.evaluate(() => {
        const b = document.querySelector('#lancar-aula');
        const ok = document.querySelector('#porta-da-aula .campo-senha');
        return !!b && !b.closest('[hidden]') && !!ok && ok.classList.contains('ok');
      }), null);
    provar('…e o formulário AINDA não abriu — quem abre é o clique',
      await pagina.evaluate(() => !document.querySelector('#captura-campos .caixa')), null);

    await pagina.click('#lancar-aula');
    await pagina.waitForFunction(() => {
      const c = document.querySelector('#captura');
      return c && !c.hidden && document.querySelector('#captura-campos section.caixa');
    }, { timeout: 15000 });
    provar('o clique em «Lançar aula» é que abre a folha',
      await pagina.evaluate(() => document.querySelectorAll('#captura-campos section.caixa').length > 0),
      null);

    // ----------------------------------------------------------------------------------------
    // ----------------------------------------------------------------------------------------
    console.log('A. A ficha da aluna — o formulário pergunta o que a folha declara, uma vez');
    {
      /* O QUE ESTA SECÇÃO MEDE, E PORQUÊ (03/12/2026).
       *
       * Ela media a MATRIZ — as linhas eram as alunas e as colunas os aspectos, e a asserção era
       * «uma célula por (item, aluna)». A matriz saiu: o formulário passou a ser uma FICHA por
       * aluna, com os agrupamentos em nichos. O que se continua a exigir é o que importa e não
       * mudou — **cada coluna que a folha declara tem um campo, uma vez, para cada aluna presente,
       * e nenhum campo existe que a folha (ou o PO, no caso do corpo) não declare.** É a mesma
       * prova de dois lados, agora sobre `id` de campo em vez de célula de tabela, e é o que
       * garante que um desenho novo não custa um lançamento.
       */
      const configNome = ((ciclo.aulas || []).find((a) => String(a.n) === String(aulaDaProva.n)) || {}).config
        || ('captura-aula-' + aulaDaProva.n + '.json');
      Object.assign(CONFIG, JSON.parse(fs.readFileSync(path.join(ABS, configNome), 'utf8')));
      const doPo = corpoItens.map(chaveDoItem);
      const chavesDoElenco = Object.keys(apelidos);

      /* 1. AS FICHAS SÃO O ELENCO. */
      const fichas = await pagina.$$eval('#captura-campos [data-aluna]',
        (fs) => fs.map((f) => f.getAttribute('data-aluna')));
      provar('há uma ficha por aluna do elenco, e todas',
        JSON.stringify(fichas) === JSON.stringify(chavesDoElenco), { naTela: fichas, elenco: chavesDoElenco });

      /* 2. O QUE A FOLHA DECLARA: por bloco, as colunas (a linha de base fica de fora — ela é um
       * campo só, e os itens dela são os do corpo, que vêm do PO). */
      const declarado = [];
      for (const b of CONFIG.blocos || []) {
        if (b.tipo !== 'tabela' || !Array.isArray(b.colunas) || !b.colunas.length) continue;
        if (b.secoes) continue;
        for (const c of b.colunas) declarado.push({ bloco: b.chave, chave: c.chave, rotulo: c.rotulo });
      }
      provar('a folha declara colunas — sem elas não há o que medir', declarado.length > 0, declarado.length);

      const idsNaTela = await pagina.$$eval('#captura-campos [id^="t-"], #captura-campos [id^="lb-"]',
        (xs) => xs.map((x) => x.id));

      /* 3. UMA VEZ POR (BLOCO, ALUNA, COLUNA) — e todas. */
      const esperados = [];
      for (const d of declarado) {
        for (const k of chavesDoElenco) esperados.push(`t-${d.bloco}-${k}-${d.chave}`);
      }
      for (const k of chavesDoElenco) doPo.forEach((_, j) => esperados.push(`lb-${k}-${j}`));
      const faltam = esperados.filter((id) => idsNaTela.indexOf(id) === -1);
      provar('todo par (coluna da folha, aluna) tem o seu campo — ' + esperados.length + ' campos',
        faltam.length === 0, faltam.slice(0, 6));
      /* OS NÚMEROS DO FECHO saem da conta, e não de um literal: por aluna, quantos campos do
       * corpo (o PO) e quantos das colunas da folha. */
      medido.corpo = doPo.length;
      medido.porAluna = doPo.length + declarado.length;
      medido.tecnica = declarado.filter((d) => {
        const espaco = Eixos.blocoDaDimensao((CONFIG.blocos || []).find((b) => b.chave === d.bloco).rotulo
          || d.bloco) || d.bloco;
        return Eixos.eixoDoBloco(espaco) === 'tecnica';
      }).length;
      medido.poesia = declarado.length - medido.tecnica;
      const sobram = idsNaTela.filter((id) => esperados.indexOf(id) === -1);
      provar('…e nenhum campo existe sem a folha (ou o PO) a declarar', sobram.length === 0,
        sobram.slice(0, 6));
      provar('…e nenhum id se repete (o valor de um não escreve por cima do outro)',
        idsNaTela.length === new Set(idsNaTela).size,
        idsNaTela.filter((x, i) => idsNaTela.indexOf(x) !== i).slice(0, 4));

      /* 4. O CORPO É O DO PO — um campo por aspecto declarado, na ordem do documento. */
      const corpoDoPo = await pagina.evaluate((k) => {
        const f = document.querySelector(`#captura-campos [data-aluna="${k}"]`);
        return [...f.querySelectorAll('[id^="lb-"]')].map((x) => x.id);
      }, chavesDoElenco[0]);
      provar('o Corpo tem um campo por aspecto que o PO declara, na ordem do PO',
        corpoDoPo.length === doPo.length
          && corpoDoPo.every((id, j) => id === `lb-${chavesDoElenco[0]}-${j}`),
        { naTela: corpoDoPo.length, noPo: doPo.length });
      provar('«sem restrições declaradas» NÃO é oferecido como aspecto a marcar',
        !corpoDoPo.some((id) => AUSENCIA.test(id)), corpoDoPo);

      /* 5. O QUE AGRUPA SÃO NICHOS — a peça da listagem, e um painel por caixa. */
      const nichos = await pagina.evaluate(() => {
        const caixas = [...document.querySelectorAll('#captura-campos .trio-item')];
        const paineis = [...document.querySelectorAll('#captura-campos .trio-painel')];
        return {
          caixas: caixas.length,
          paineis: paineis.length,
          soltos: caixas.filter((b) => !document.querySelector(
            `#captura-campos .trio-painel[data-painel="${b.getAttribute('data-balao')}"]`)).length,
          fechados: paineis.filter((p) => p.hidden).length,
        };
      });
      provar('os agrupamentos são nichos: cada caixa tem o seu painel',
        nichos.caixas > 0 && nichos.caixas === nichos.paineis && nichos.soltos === 0, nichos);
      provar('…e todos nascem fechados (o que se mede abre-se a pedido)', nichos.fechados === nichos.paineis,
        nichos);

      /* 6. O GESTO: um nicho aberto de cada vez, e o mesmo toque fecha. */
      const gesto = await pagina.evaluate(async () => {
        const b = document.querySelector('#captura-campos .trio-item');
        const painel = document.querySelector(
          `#captura-campos .trio-painel[data-painel="${b.getAttribute('data-balao')}"]`);
        b.click();
        await new Promise((r) => setTimeout(r, 60));
        const aberto = { aria: b.getAttribute('aria-expanded'), escondido: painel.hidden };
        const outro = [...document.querySelectorAll('#captura-campos .trio-item')]
          .find((x) => x !== b && x.parentNode === b.parentNode);
        let trocou = null;
        if (outro) {
          outro.click();
          await new Promise((r) => setTimeout(r, 60));
          trocou = { primeiro: painel.hidden, segundo: outro.getAttribute('aria-expanded') };
        }
        b.setAttribute('aria-expanded', 'true');
        b.click();
        await new Promise((r) => setTimeout(r, 60));
        return { aberto, trocou, fechou: painel.hidden, ariaFinal: b.getAttribute('aria-expanded') };
      });
      provar('o nicho abre o que se mede', gesto.aberto.aria === 'true' && gesto.aberto.escondido === false,
        gesto.aberto);
      provar('…abre um de cada vez', !gesto.trocou || (gesto.trocou.primeiro === true
        && gesto.trocou.segundo === 'true'), gesto.trocou);
      provar('…e o mesmo toque fecha', gesto.fechou === true && gesto.ariaFinal === 'false',
        { fechou: gesto.fechou, aria: gesto.ariaFinal });

      /* 7. OS BLOCOS SÃO CAIXAS COM A SETA REDONDA — a peça da casa, e não uma `<details>`. */
      const blocos = await pagina.evaluate(() => {
        const caixas = [...document.querySelectorAll('#captura-campos section.caixa')];
        return {
          quantas: caixas.length,
          semSeta: caixas.filter((c) => !c.querySelector('h2 > .secao-dobra')).length,
          comDetails: document.querySelectorAll('#captura-campos details.eixo:not(.presenca-da-turma)').length,
          redonda: caixas[0] ? getComputedStyle(caixas[0].querySelector('.secao-dobra')).borderRadius : null,
        };
      });
      provar('cada bloco é uma caixa com a seta redonda dentro do título',
        blocos.quantas >= 3 && blocos.semSeta === 0, blocos);
      provar('…e nenhum bloco é uma `<details>` (a dobra é a peça da casa)', blocos.comDetails === 0,
        blocos.comDetails);
      provar('…a seta é redonda de verdade (990px ou mais)', parseFloat(blocos.redonda) >= 990,
        blocos.redonda);
      const dobra = await pagina.evaluate(async () => {
        const sec = document.querySelector('#captura-campos section.caixa');
        const botao = sec.querySelector('.secao-dobra');
        const corpo = sec.querySelector('.secao-corpo');
        const antes = corpo.getAttribute('data-recolhido');
        botao.click();
        await new Promise((r) => setTimeout(r, 60));
        const meio = { recolhido: corpo.getAttribute('data-recolhido'),
          altura: Math.round(corpo.getBoundingClientRect().height),
          aria: botao.getAttribute('aria-expanded') };
        botao.click();
        await new Promise((r) => setTimeout(r, 60));
        return { antes, meio, depois: corpo.getAttribute('data-recolhido') };
      });
      provar('a seta recolhe o bloco e volta a abri-lo',
        dobra.antes === 'nao' && dobra.meio.recolhido === 'sim' && dobra.meio.altura === 0
          && dobra.meio.aria === 'false' && dobra.depois === 'nao', dobra);

      /* 8. SEM CONTADORES. «Esse contador que você colocou aqui, ó, no corpo, zero de dois […] tira.»
       * Um «N de M» no título de um bloco é o que ela mandou sair. */
      const comContador = await pagina.$$eval('#captura-campos section.caixa > h2',
        (hs) => hs.map((h) => h.textContent.replace(/\s+/g, ' ').trim())
          .filter((t) => /\b\d+\s+de\s+\d+\b/.test(t)));
      provar('nenhum título de bloco tem contador', comContador.length === 0, comContador);
    }

    // ----------------------------------------------------------------------------------------
    console.log('\nB. «O plano foi seguido?» — uma pergunta, três estados, um texto');
    {
      const antes = await pagina.evaluate(() => ({
        plano: [...document.querySelectorAll('input[name="captura-plano"]')].map((r) => r.value),
        marcado: [...document.querySelectorAll('input[name="captura-plano"]')]
          .filter((r) => r.checked).map((r) => r.value),
        mudouVisivel: (() => { const l = document.querySelector('#linha-mudou');
          return !!(l && l.getBoundingClientRect().height > 0); })(),
        selectAntigo: (() => { const x = document.querySelector('#captura-plano');
          return !!(x && x.tagName === 'SELECT'); })(),
        ajusteAntigo: document.querySelectorAll('input[name="captura-ajuste"]').length,
        ajustesAntigo: !!document.querySelector('#captura-ajustes'),
        /* A SURPRESA É DA ALUNA, e uma só (03/12/2026): «é apenas um surpreendeu. E esse
         * surpreendeu é da aluna.» Um select por ficha, e nenhum na aula. */
        surpresasNaAula: document.querySelectorAll('input[name="captura-surpreendeu"]').length,
        surpresasPorAluna: [...document.querySelectorAll('#captura-campos select[id^="ela-surpreendeu-"]')]
          .map((s) => s.id),
      }));
      provar('a pergunta tem TRÊS estados: sim, em parte, não',
        JSON.stringify(antes.plano) === JSON.stringify(['sim', 'parcial', 'nao']), antes.plano);
      provar('…e nasce em «sim» (o caso comum), com o texto escondido',
        JSON.stringify(antes.marcado) === JSON.stringify(['sim']) && antes.mudouVisivel === false,
        { marcado: antes.marcado, visivel: antes.mudouVisivel });
      provar('o select do topo deixou de existir', antes.selectAntigo === false);
      provar('«Precisou de ajuste?» deixou de existir — era a mesma pergunta duas vezes',
        antes.ajusteAntigo === 0 && antes.ajustesAntigo === false,
        { radios: antes.ajusteAntigo, campo: antes.ajustesAntigo });
      provar('«surpreendeu» é UMA pergunta, e é da aluna — uma por ficha, nenhuma na aula',
        antes.surpresasNaAula === 0 && antes.surpresasPorAluna.length === 2, antes);

      await pagina.click('input[name="captura-plano"][value="parcial"]');
      await new Promise((r) => setTimeout(r, 150));
      const depois = await pagina.evaluate(() => {
        const l = document.querySelector('#linha-mudou');
        const t = document.querySelector('#captura-mudou');
        const a = t && t.previousElementSibling;
        return {
          visivel: !!(l && l.getBoundingClientRect().height > 0),
          vao: (t && a) ? Math.round(t.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null,
        };
      });
      provar('…e com «em parte» o texto do que mudou aparece', depois.visivel === true, depois);
      provar('o rótulo e a caixa do texto não estão colados',
        depois.vao !== null && depois.vao >= 4, depois.vao);

      /* A MESMA REGRA NA SURPRESA DA ALUNA: a caixa do que surpreendeu só abre com um «sim». */
      const surpresa = await pagina.evaluate(async () => {
        const s = document.querySelector('#ela-surpreendeu-aluna_a');
        const linha = document.querySelector('#linha-surpreendeu-aluna_a');
        const antesDe = linha.hidden;
        s.value = 'sim';
        s.dispatchEvent(new Event('change', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 80));
        const comSim = linha.hidden;
        s.value = 'nao';
        s.dispatchEvent(new Event('change', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 80));
        return { antesDe, comSim, comNao: linha.hidden };
      });
      provar('a caixa do que surpreendeu nasce fechada, abre com «sim» e fecha com «não»',
        surpresa.antesDe === true && surpresa.comSim === false && surpresa.comNao === true, surpresa);
    }

    // ----------------------------------------------------------------------------------------
    console.log('\nC. A escrita — o texto que se escreve por inteiro');
    {
      const escrever = await pagina.evaluate(() => {
        const t = document.querySelector('#captura-texto');
        return {
          existe: !!t,
          /* NADA DE PROSA DE AJUDA (02/12/2026): «o formulário tem campos e rótulos — e mais nada».
           * A frase que dizia «Obrigatório» saiu, e o que a substitui é a recusa: `faltando`. */
          prosa: t ? /Obrigat[óo]rio/i.test(t.closest('section').textContent) : null,
        };
      });
      provar('«o que aconteceu de novo» existe', escrever.existe === true, escrever);
      provar('…e não tem prosa de ajuda a dizer que é obrigatório', escrever.prosa === false, escrever);
    }

    // ----------------------------------------------------------------------------------------
    console.log('\nD. O que o formulário grava — as colunas da folha e o que a aluna mostrou');
    {
      await pagina.type('#captura-texto', 'A turma chegou cansada; o apoio apareceu no fim.');
      await pagina.type('#captura-mudou', 'encurtei o centro em dez minutos');
      await pagina.evaluate(() => {
        /* AS QUATRO RESPOSTAS DA ALUNA (ânimo, interesse, harmonia e surpresa) — por aluna. */
        const pôr = (id, v) => {
          const x = document.querySelector(id);
          x.value = v; x.dispatchEvent(new Event('change', { bubbles: true }));
        };
        pôr('#ela-animo-aluna_a', '4');
        pôr('#ela-interesse-aluna_a', '4');
        pôr('#ela-harmonia-aluna_a', '5');
        pôr('#ela-surpreendeu-aluna_a', 'sim');
        document.querySelector('#ela-surpreendeu-texto-aluna_a').value = 'ela sorriu ao errar.';
        /* As marcas: a primeira coluna de cada bloco da técnica e da poiesis. */
        const campos = [...document.querySelectorAll('#captura-campos select[id^="t-"]')];
        campos.slice(0, 4).forEach((s, i) => {
          s.value = i % 2 ? 'Precisa melhorar' : 'Bom';
          s.dispatchEvent(new Event('change', { bubbles: true }));
        });
        const base = [...document.querySelectorAll('#captura-campos [id^="lb-"]')];
        base[0].value = 'Bom'; base[0].dispatchEvent(new Event('change', { bubbles: true }));
        if (base[1]) { base[1].value = 'Precisa melhorar'; base[1].dispatchEvent(new Event('change', { bubbles: true })); }
      });
      const payload = await pagina.evaluate((d) => {
        const r = coletarCaptura(d);
        return { faltando: r.faltando, aula: r.aula };
      }, { ciclo: ciclo.id, escola: ESCOLA, aulas: {}, apelidos });

      provar('com o obrigatório preenchido, nada falta', payload.faltando.length === 0, payload.faltando);

      /* A LINHA DE BASE: uma marca por aspecto do PO, por aluna, com o item nomeado. */
      const base = payload.aula && payload.aula.linha_de_base;
      const aspectos = corpoItens.length;
      provar('a linha de base é gravada POR ALUNA, com os ' + aspectos + ' aspectos do PO',
        !!(base && Array.isArray(base.aluna_a) && base.aluna_a.length === aspectos
          && base.aluna_a.every((x) => x.item && typeof x.marca === 'string')),
        { naBase: base && base.aluna_a && base.aluna_a.length, noPo: aspectos });
      provar('…e as marcas que o professor deu estão lá, na ordem do PO',
        !!(base && base.aluna_a[0] && base.aluna_a[0].marca === 'Bom'
          && (!base.aluna_a[1] || base.aluna_a[1].marca === 'Precisa melhorar')),
        base && base.aluna_a && base.aluna_a.slice(0, 2));

      /* AS COLUNAS DA FOLHA: cada bloco grava as dele, por aluna. O número sai do config. */
      const blocoDaTecnica = (CONFIG.blocos || []).find((b) => !b.secoes && Array.isArray(b.colunas));
      const chave = blocoDaTecnica && blocoDaTecnica.chave;
      provar('cada bloco da folha grava uma marca por coluna, por aluna',
        !!(chave && payload.aula[chave] && payload.aula[chave].aluna_a
          && Object.keys(payload.aula[chave].aluna_a).length === blocoDaTecnica.colunas.length),
        { gravadas: chave && payload.aula[chave] && Object.keys(payload.aula[chave].aluna_a || {}),
          noConfig: blocoDaTecnica && blocoDaTecnica.colunas.length });

      provar('o bloco `observado` (sem aluna) deixou de ser escrito',
        payload.aula.observado === undefined, Object.keys(payload.aula));
      provar('o plano seguido saiu do rádio, e o texto foi para `mudou`',
        payload.aula.condicoes_contorno.plano_seguido === 'parcial'
          && /encurtei/.test(payload.aula.condicoes_contorno.mudou),
        payload.aula.condicoes_contorno);
      provar('…e `relatorio.ajustes` é o MESMO texto (o caderno imprime-o em «O que decidi»)',
        payload.aula.relatorio.ajustes === payload.aula.condicoes_contorno.mudou,
        { ajustes: payload.aula.relatorio.ajustes, mudou: payload.aula.condicoes_contorno.mudou });
      provar('o «o que aconteceu de novo» é o texto escrito',
        /cansada/.test(payload.aula.relatorio.texto), payload.aula.relatorio.texto);

      /* AS QUATRO RESPOSTAS, POR ALUNA (03/12/2026) — e NÃO na aula. */
      const pa = payload.aula.por_aluna || {};
      provar('o ânimo, o interesse e a harmonia são gravados POR ALUNA',
        !!(pa.aluna_a && pa.aluna_a.animo === 4 && pa.aluna_a.interesse === 4 && pa.aluna_a.harmonia === 5),
        pa.aluna_a);
      provar('«surpreendeu» é da aluna, com o texto dela',
        !!(pa.aluna_a && pa.aluna_a.surpreendeu === 'sim'
          && /sorriu/.test(pa.aluna_a.surpreendeu_texto)), pa.aluna_a);
      provar('…e a aula deixou de ter os três números da turma (ficam em `null`, não se apagam)',
        payload.aula.condicoes_contorno.animo === null
          && payload.aula.condicoes_contorno.interesse === null
          && payload.aula.condicoes_contorno.harmonia === null,
        payload.aula.condicoes_contorno);
      /* A PRESENÇA É DERIVADA DO QUE SE MEDIU (04/12/2026) — «se eu não avaliar a aluna, não tiver
       * nenhuma marcação da aluna, quer dizer que ela não veio». A aluna_b não recebeu marcação
       * nenhuma nesta prova: ela entra em `ausentes`, e `por_aluna` não tem entrada para ela. O que
       * NÃO se faz é escrever uma linha de vazios para quem não esteve — isso seria afirmar que
       * ela veio e não mostrou nada. */
      provar('…e a aluna sem marcação nenhuma fica AUSENTE, e não com uma linha de vazios',
        payload.aula.presentes.indexOf('aluna_a') !== -1
        && payload.aula.ausentes.indexOf('aluna_b') !== -1
        && pa.aluna_b === undefined,
        { presentes: payload.aula.presentes, ausentes: payload.aula.ausentes,
          porAluna: Object.keys(pa) });
      provar('…e presentes + ausentes continuam a ser a turma inteira, uma vez cada',
        payload.aula.presentes.length + payload.aula.ausentes.length === Object.keys(apelidos).length,
        { presentes: payload.aula.presentes, ausentes: payload.aula.ausentes });

      // O VALIDADOR DO JSON — a mesma porta por onde o arquivo passa antes do commit.
      const raizDoJson = JSON.stringify({
        ciclo: ciclo.id, escola: ESCOLA, professor: ciclo.professor,
        criado_em: '2026-11-06T10:00', apelidos,
        aulas: { [aulaDaProva.n]: payload.aula }, _nota: 'fixture da prova do formulario',
      }, null, 2) + '\n';
      const correr = (conteudo) => {
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'prova-form-'));
        const arq = path.join(tmp, 'ciclo-01-prova-dados.json');
        fs.writeFileSync(arq, conteudo);
        /* O CONFIG DA AULA VAI AO LADO, como no pacote (03/12/2026). O validador tira dali o TIPO
         * de cada coluna, e sem ele a `linha_de_base` era julgada pelo vocabulário das cinco marcas
         * — o que fazia a prova reprovar um lançamento legítimo por o ficheiro estar sozinho numa
         * pasta temporária. É o mesmo contexto do pacote, e não um arranjo da prova. */
        const pastaDoCiclo = path.join(tmp, 'ciclo-01-prova');
        fs.mkdirSync(pastaDoCiclo, { recursive: true });
        for (const nome of fs.readdirSync(ABS)) {
          if (/^(ciclos\.json|po-\d+\.json|captura-aula-\d+\.json|captura-\d+\.json)$/.test(nome)) {
            fs.copyFileSync(path.join(ABS, nome), path.join(pastaDoCiclo, nome));
          }
        }
        let saida = '', codigo = 0;
        try {
          saida = execSync(`node tools/validar-dados-ciclo.js ${JSON.stringify(arq)}`,
            { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
        } catch (e) { codigo = e.status || 1; saida = String((e.stdout || '') + (e.stderr || '')); }
        fs.rmSync(tmp, { recursive: true, force: true });
        return { codigo, saida };
      };
      const bom = correr(raizDoJson);
      provar('o JSON que o formulário monta passa no validar-dados-ciclo.js',
        bom.codigo === 0 && !/\berro\b/i.test(bom.saida),
        { codigo: bom.codigo, saida: bom.saida.trim().split('\n').slice(-5) });

      /* A JANELA DA MATRÍCULA (04/12/2026) — «toda hora entra e sai aluno de uma turma».
       *
       * O que ela recusou, com todas as letras: «eu não posso registrar como ausente uma aluna que
       * fez a matrícula hoje e já ocorreu algumas semanas atrás outras aulas […] eu tenho que
       * calcular a frequência dessa menina a partir do dia que ela começa a fazer as aulas». E o
       * outro lado: «eu não posso dizer que ela frequentou semana passada […] se ela não estava
       * matriculada. E aí eu coloquei falta. Aí eu tenho um registro de uma pessoa que nem sequer
       * existia na escola.»
       *
       * A prova mede os QUATRO cantos, porque a regra tem dois sentidos e é fácil aceitar um e
       * esquecer o outro: a falta de quem não era aluna (recusada), a presença de quem não era
       * aluna (recusada), a omissão de quem era (legítima — não medir é não ter estado) e a
       * ausência de declaração da janela (não se acusa ninguém, diz-se o que falta declarar). */
      const antes = '2020-01-01';
      const depois = '2030-01-01';

      const semJanela = JSON.parse(raizDoJson);
      const aulaSemJanela = semJanela.aulas[aulaDaProva.n];
      aulaSemJanela.presentes = aulaSemJanela.presentes.filter((p) => p !== 'aluna_b');
      aulaSemJanela.ausentes = aulaSemJanela.ausentes.filter((p) => p !== 'aluna_b');
      const comSemJanela = correr(JSON.stringify(semJanela, null, 2) + '\n');
      provar('sem a janela declarada, quem o lançamento não menciona não é acusado — e o validador'
        + ' pede as datas em vez de inventar a falta',
      comSemJanela.codigo === 0 && /não declara .matriculas/.test(comSemJanela.saida),
      { codigo: comSemJanela.codigo,
        aviso: comSemJanela.saida.split('\n').filter((l) => /matriculas/.test(l)) });

      const comJanela = (m) => {
        const d = JSON.parse(raizDoJson);
        d.matriculas = m;
        return d;
      };
      const janela = (entrouA, entrouB) => ({
        aluna_a: { entrou_em: entrouA, saiu_em: '' },
        aluna_b: { entrou_em: entrouB, saiu_em: '' },
      });

      const faltouAntes = comJanela(janela(antes, depois));
      faltouAntes.aulas[aulaDaProva.n].ausentes.push('aluna_b');
      faltouAntes.aulas[aulaDaProva.n].presentes =
        faltouAntes.aulas[aulaDaProva.n].presentes.filter((p) => p !== 'aluna_b');
      const recusaFalta = correr(JSON.stringify(faltouAntes, null, 2) + '\n');
      provar('a FALTA de quem ainda não era aluna é recusada — o falso testemunho que ela temia',
        recusaFalta.codigo !== 0 && /não estava matriculada nesta data/.test(recusaFalta.saida),
        recusaFalta.saida.split('\n').filter((l) => /matriculada/.test(l)));

      const presenteAntes = comJanela(janela(antes, depois));
      presenteAntes.aulas[aulaDaProva.n].ausentes =
        presenteAntes.aulas[aulaDaProva.n].ausentes.filter((p) => p !== 'aluna_b');
      presenteAntes.aulas[aulaDaProva.n].presentes.push('aluna_b');
      presenteAntes.aulas[aulaDaProva.n].por_aluna = presenteAntes.aulas[aulaDaProva.n].por_aluna || {};
      const recusaPresenca = correr(JSON.stringify(presenteAntes, null, 2) + '\n');
      provar('…e a PRESENÇA de quem ainda não era aluna também — a janela vale nos dois sentidos',
        recusaPresenca.codigo !== 0 && /não estava matriculada nesta data/.test(recusaPresenca.saida),
        recusaPresenca.saida.split('\n').filter((l) => /matriculada/.test(l)));

      const omitiuDepois = comJanela(janela(antes, antes));
      omitiuDepois.aulas[aulaDaProva.n].presentes =
        omitiuDepois.aulas[aulaDaProva.n].presentes.filter((p) => p !== 'aluna_b');
      omitiuDepois.aulas[aulaDaProva.n].ausentes =
        omitiuDepois.aulas[aulaDaProva.n].ausentes.filter((p) => p !== 'aluna_b');
      const comOmissao = correr(JSON.stringify(omitiuDepois, null, 2) + '\n');
      provar('…e quem estava matriculada e não foi mencionada NÃO é erro: não medir é não ter estado',
        comOmissao.codigo === 0, comOmissao.saida.split('\n').filter((l) => /matricul|ausente/.test(l)));

      const inventou = JSON.parse(raizDoJson);
      inventou.aulas[aulaDaProva.n].presentes.push('quem_nao_existe');
      const comInventado = correr(JSON.stringify(inventou, null, 2) + '\n');
      provar('…mas um nome que o PO não declara continua a ser recusado',
        comInventado.codigo !== 0 && /apelido que o PO não declara/.test(comInventado.saida),
        comInventado.saida.split('\n').filter((l) => /apelido/i.test(l)));

      /* A CONTRAPROVA: o bloco de itens também é conferido — até 06/11/2026 ele passava sem ser
       * olhado, porque o valor de cada pessoa é uma LISTA e o teste «é um bloco por pessoa» dava-o
       * por conferido. A marca aqui é `rubrica` (a folha mede-se pela régua da turma), e o que se
       * confere é a FORMA do item: a chave tem de ser slug, e a marca tem de ser texto. */
      const mau = JSON.parse(raizDoJson);
      mau.aulas[aulaDaProva.n].linha_de_base.aluna_a[0].chave = 'Vistas.helpers';
      const ruim = correr(JSON.stringify(mau, null, 2) + '\n');
      provar('…e um item da linha de base com chave que não é slug é recusado',
        ruim.codigo !== 0 && /linha_de_base\.aluna_a\[0\]\.chave/.test(ruim.saida),
        ruim.saida.trim().split('\n').filter((l) => /linha_de_base/.test(l)));

      /* E A OUTRA CONTRAPROVA, que nasceu com o `por_aluna`: uma resposta de quem faltou. */
      const faltou = JSON.parse(raizDoJson);
      faltou.aulas[aulaDaProva.n].por_aluna.quem_nao_veio = { animo: 3 };
      const recusado = correr(JSON.stringify(faltou, null, 2) + '\n');
      provar('…e uma resposta de quem não esteve é recusada',
        recusado.codigo !== 0 && /não está nos presentes/.test(recusado.saida),
        recusado.saida.trim().split('\n').filter((l) => /por_aluna/.test(l)));
    }

    // ----------------------------------------------------------------------------------------
    console.log('\nD2. As camadas do aprofundamento, o select da aluna, a nota e o acordeao');
    {
      /* O QUE ELA PEDIU A 04/12/2026, e o que aqui se mede.
       *
       * «Quando eu clicar, por exemplo, no centro, eu tenho aqui os exercícios que já estão
       * agrupados por pé, peso, perna, quadril e costas […] eu tenho a indicação aqui de quatro
       * exercícios. […] expandir os quatro exercícios, esse nicho. Aí eu vou ter nichos pra cada
       * exercício que eu tiver. Quando eu expandir cada um desses nichos, eu vou ter então o nicho
       * da musicalidade […], o nicho da direção […], e eu também tenho o nicho da expressão.»
       *
       * SÃO QUATRO CAMADAS: bloco → categoria → exercício → faceta → campos. A prova desce-as
       * todas e mede três coisas em cada uma: que o painel existe, que ele está FECHADO (o que se
       * mede abre-se a pedido) e que o cabeçalho diz o que se vai encontrar lá dentro. */
      const camadas = await pagina.evaluate(() => {
        const painelDe = (dono, qual) => dono.querySelector(`.trio-painel[data-painel="${qual}"]`);
        const caixas = (raiz) => (raiz ? [...raiz.querySelectorAll(':scope > .trio > .trio-item')] : []);
        const texto = (n) => ({
          k: (n.querySelector('.trio-k') || {}).textContent || '',
          v: (n.querySelector('.trio-v') || {}).textContent || '',
        });
        const blocos = [];
        const ficha = document.querySelector('#captura-campos [data-aluna]');
        [...ficha.querySelectorAll('section.caixa')].forEach((sec) => {
          const titulo = ((sec.querySelector('h2') || {}).textContent || '').replace(/[▾▸]/g, '').trim();
          const corpo = sec.querySelector(':scope > .secao-corpo');
          const categorias = caixas(corpo);
          if (!categorias.length) { blocos.push({ titulo, categorias: [] }); return; }
          const reg = { titulo, categorias: [] };
          categorias.forEach((cat) => {
            const pc = painelDe(corpo, cat.dataset.balao);
            const exs = caixas(pc);
            const c = Object.assign(texto(cat), { temPainel: !!pc, exercicios: [] });
            exs.forEach((ex) => {
              const pe = painelDe(pc, ex.dataset.balao);
              const facetas = caixas(pe);
              const e = Object.assign(texto(ex), {
                temPainel: !!pe,
                facetas: facetas.map((f) => {
                  const pf = painelDe(pe, f.dataset.balao);
                  return Object.assign(texto(f), {
                    temPainel: !!pf,
                    campos: pf ? [...pf.querySelectorAll('select, input')].length : 0,
                    abertos: painelDe(pf || document, '') ? 1 : 0,
                  });
                }),
              });
              c.exercicios.push(e);
            });
            reg.categorias.push(c);
          });
          blocos.push(reg);
        });
        // os painéis escondidos ao abrir
        const todosOsPaineis = [...document.querySelectorAll('#captura-campos .trio-painel')];
        return { blocos, paineis: todosOsPaineis.length,
          escondidos: todosOsPaineis.filter((p) => p.hidden).length };
      });

      const deTecnica = camadas.blocos.filter((b) => b.categorias.length);
      provar('há blocos com categorias, exercícios e facetas (as quatro camadas)',
        deTecnica.length > 0, camadas.blocos.map((b) => b.titulo));
      provar('…e todo painel nasce fechado — o que se mede abre-se a pedido',
        camadas.escondidos === camadas.paineis, camadas);

      const semPainel = [];
      deTecnica.forEach((b) => b.categorias.forEach((c) => {
        if (!c.temPainel) semPainel.push(b.titulo + ' › ' + c.k);
        c.exercicios.forEach((e) => {
          if (!e.temPainel) semPainel.push(b.titulo + ' › ' + c.k + ' › ' + e.k);
          e.facetas.forEach((f) => {
            if (!f.temPainel) semPainel.push(e.k + ' › ' + f.k);
            if (!f.campos) semPainel.push(e.k + ' › ' + f.k + ' (sem campo)');
          });
        });
      }));
      /* A FACHADA DIZ QUANDO NÃO HÁ O QUE MEDIR (04/12/2026). Uma faceta sem colunas não é um
       * painel vazio: é um painel que diz por palavras porque é que a folha desta aula não declara
       * aquilo. O que se recusa é o campo inventado — e o vazio sem explicação. */
      const lacunas = await pagina.evaluate(() => {
        const f = document.querySelector('#captura-campos [data-aluna]');
        return [...f.querySelectorAll('.trio-painel')]
        .filter((p) => p.querySelector('.fraco') && !p.querySelector('select, input'))
          .map((p) => p.textContent.replace(/\s+/g, ' ').trim().slice(0, 70));
      });
      const semNada = semPainel.filter((x) => !/sem campo/.test(x));
      const semCampo = semPainel.filter((x) => /sem campo/.test(x));
      provar('…e cada caixa tem o seu painel, com o que medir ou com a razão de não haver',
        semNada.length === 0 && semCampo.length === lacunas.length, { semNada, semCampo, lacunas });

      /* A ORDEM DAS FACETAS É A DELA: a direção primeiro, e depois o que existir. */
      const comFacetas = deTecnica.flatMap((b) => b.categorias.flatMap((c) => c.exercicios))
        .filter((e) => e.facetas.length);
      /* «Eu tenho que ter o nicho do da execução em si […] o nicho da musicalidade e […] o nicho
       * da expressão. Então são três nichos que eu tenho que ter aqui dentro.» — em TODOS os
       * exercícios, e não só naqueles que a folha declara.
       *
       * REVISTO NO DIA SEGUINTE (04/12/2026), por ela: «Expressão ainda por declarar. Se não tem
       * expressão no Batman 1D, não coloca ali. Deixa sem. Só vai aparecer por demanda […] O que
       * não tem não aparece. Pra o professor não se perder achando que tem que marcar alguma
       * coisa […] e economiza cliques.» O que era «sempre três, com a lacuna escrita» passa a ser
       * «as que a folha declara»: nenhuma faceta sem campo, e nenhuma frase a explicar o vazio —
       * porque ela já não está lá para ser explicada. */
      const comFacetaVazia = comFacetas.filter((e) => e.facetas.some((f) => !f.campos));
      provar('todo exercício abre as facetas que a folha declara, e só elas',
        comFacetas.length > 0 && comFacetaVazia.length === 0
        && comFacetas.every((e) => e.facetas.length >= 1 && e.facetas[0].k === 'Técnica'),
        comFacetas.map((e) => e.k + ': ' + e.facetas.map((f) => f.k).join(' · ')).slice(0, 4));
      const facetasDeclaradas = await pagina.evaluate(() => {
        const f = document.querySelector('#captura-campos [data-aluna]');
        return [...f.querySelectorAll('.trio-painel .fraco')]
          .map((x) => x.textContent.replace(/\s+/g, ' ').trim().slice(0, 60));
      });
      provar('…e nenhuma caixa vazia fica à espera de um clique: o que não há não aparece',
        facetasDeclaradas.length === 0, facetasDeclaradas);

      /* MUSICALIDADE E EXPRESSÃO NÃO SÃO BLOCOS IRMÃOS — «eles vão ser posicionados dentro». */
      const irmaos = camadas.blocos.map((b) => b.titulo)
        .filter((t) => /^(Musicalidade|Expressão)$/i.test(t));
      provar('…e a Musicalidade e a Expressão não são mais blocos do lado do Centro', irmaos.length === 0,
        irmaos);

      /* O EXERCÍCIO EM DESTAQUE, E A DIREÇÃO NO VALOR — «a gente vai colocar o battement jete em
       * destaque e a gente vai indicar a direção». O destaque é o nome no `.trio-k`; a direção, no
       * `.trio-v`. */
      const exercicios = comFacetas;
      provar('o exercício tem o nome no cabeçalho do nicho', exercicios.every((e) => e.k.length > 0),
        exercicios.map((e) => e.k).slice(0, 4));
      /* O EXERCÍCIO DIZ O NOME E MAIS NADA (04/12/2026). Ele dizia «3 nichos», e ela recusou o
       * contador — «não é que tá escrito três nichos, né?» — como já tinha recusado os contadores
       * do corpo. Um número que conta nichos não é informação sobre o que se mede: o nome do
       * exercício é, e o resto abre-se a pedido. */
      const comContador = exercicios.filter((e) => e.v && e.v.trim());
      provar('…e o valor dele é vazio — o exercício diz o nome, não um contador de nichos',
        comContador.length === 0, comContador.map((e) => e.k + ' = ' + e.v));
      const comDirecaoTecnica = exercicios.filter((e) => {
        const t = e.facetas.find((f) => f.k === 'Técnica');
        return t && /→|ao lado|à frente|atrás|para baixo|para cima/.test(t.v);
      });
      provar('…e é no valor da faceta «Técnica» que a direção se lê',
        comDirecaoTecnica.length === exercicios.length,
        exercicios.map((e) => e.k + ': ' + ((e.facetas.find((f) => f.k === 'Técnica') || {}).v)).slice(0, 4));

      /* OS VISTOS DE PROGRESSO (04/12/2026) — e a regra mudou no mesmo dia.
       *
       * A PRIMEIRA: «a quantidade de V que eu tenho aqui tem a ver com a quantidade de subitens» —
       * um visto por campo em todos os níveis, e o exercício repetia os cinco das suas facetas.
       *
       * A CORREÇÃO, e é ela que se mede agora: «depois que eu marquei tudo que contém batman GT,
       * aí você coloca um Vzinho no batman GT. Pronto, eu sei que batman GT eu não preciso mais
       * olhar.» UM VISTO POR FILHO, em cada nível:
       *
       *   · a faceta    → um por campo (a técnica com duas partes tem dois);
       *   · o exercício → um por faceta (três: técnica, musicalidade, expressão);
       *   · a categoria → um por exercício (a lista dos nomes, um por linha).
       *
       * E TRÊS ESTADOS: «se tiver parcial, deixa um Vzinho laranja, porque alguns estão marcados e
       * outros não. Não marquei nada, deixa cinza.» */
      const vistos = await pagina.evaluate(() => {
        const f = document.querySelector('#captura-campos [data-aluna]');
        const q = (x) => (x ? [...x.querySelectorAll(':scope > .marcas > .visto')].length : -1);
        const out = { exercicios: {}, categorias: {}, facetasPorExercicio: {} };
        /* A ÁRVORE É DESCIDA PELA CATEGORIA — o `.trio-item` que tem a FILA de exercícios por
         * dentro (`:scope > .trio-v.com-marcas > .marcas`, um grupo de vistos por exercício).
         * Descer por `.trio-painel` apanhava também os painéis das facetas, e as facetas entravam
         * como se fossem exercícios. */
        const gruposDaCategoria = (x) => [...x.querySelectorAll(':scope > .trio-v.com-marcas > .marcas')];
        [...f.querySelectorAll('.trio-item')]
          .filter((cat) => gruposDaCategoria(cat).length)
          .forEach((cat) => {
            const pc = f.querySelector(`.trio-painel[data-painel="${cat.dataset.balao}"]`);
            if (!pc) return;
            [...pc.querySelectorAll(':scope > .trio > .trio-item')].forEach((ex) => {
              const pe = pc.querySelector(`.trio-painel[data-painel="${ex.dataset.balao}"]`);
              if (!pe) return;
              const nome = (ex.querySelector('.trio-k') || {}).textContent || '';
              out.exercicios[nome] = q(ex);
              out.facetasPorExercicio[nome] = [...pe.children]
                .filter((c) => c.classList && c.classList.contains('trio'))
                .flatMap((t) => [...t.querySelectorAll(':scope > .trio-item')])
                .map((fa) => (fa.querySelector('.trio-k') || {}).textContent + '=' + q(fa));
            });
          });
        /* A LINHA DA CATEGORIA JÁ NÃO ESCREVE O NOME (04/12/2026) — «ali só vai aparecer os
         * desenhos». O nome vive no `data-exercicio`, que é o que a prova lê: a informação não
         * desapareceu, mudou de sítio. */
        [...f.querySelectorAll('.trio-v.com-marcas > .marcas[data-exercicio]')].forEach((l) => {
          out.categorias[l.dataset.exercicio || ''] = l.querySelectorAll(':scope > .visto').length;
        });
        return out;
      });
      provar('o exercício leva UM visto por faceta — não um por campo',
        Object.keys(vistos.exercicios).length > 0
        && Object.entries(vistos.exercicios).every(([nome, n]) => n === vistos.facetasPorExercicio[nome].length
          && n >= 1), { exercicios: vistos.exercicios, facetas: vistos.facetasPorExercicio });
      /* A FACETA LEVA UM VISTO POR CAMPO DELA — e a asserção deixou de nomear o exercício
       * (06/12/2026).
       *
       * O QUE ESTAVA, e o defeito que era. Exigia `vistos.facetasPorExercicio['Battement jeté']`
       * com `Técnica=2` e `Musicalidade=1`. Só que a AULA desta prova é escolhida pelo CALENDÁRIO
       * («a primeira que o índice declara como DADA e que ainda não tem lançamento»), e o
       * `Battement jeté` vive numa aula concreta. A prova ficou verde a 04/12 e **apodreceu com o
       * tempo**: a 06/12, com o mesmo código, `facetasPorExercicio['Battement jeté']` era
       * `undefined` e a prova CRASHOU — não reprovou, quebrou. Uma prova que fica vermelha com o
       * calendário é a pior espécie: ensina quem a lê a ignorá-la.
       *
       * O QUE SE AFIRMA AGORA, e é mais forte, não mais fraco: em TODOS os exercícios da aula, cada
       * faceta tem pelo menos um visto e nenhuma tem zero — que é a regra («a faceta leva um visto
       * por campo dela») — e existe pelo menos uma faceta com DOIS ou mais campos, que é o caso que
       * a asserção antiga queria apanhar (um exercício cujo campo se desdobra em dois). O nome do
       * exercício deixou de ser a prova; a REGRA passou a ser. */
      const comVariosCampos = Object.values(vistos.facetasPorExercicio)
        .some((fs) => fs.some((f) => /=[2-9]$/.test(f)));
      const algumaVazia = Object.entries(vistos.facetasPorExercicio)
        .filter(([, fs]) => fs.some((f) => /=0$/.test(f)))
        .map(([nome]) => nome);
      provar('…e a faceta leva um visto por campo dela (nenhuma fica a zero, e há facetas de dois campos)',
        comVariosCampos && algumaVazia.length === 0,
        { comVariosCampos, facetasVazias: algumaVazia.slice(0, 3),
          exemplo: Object.entries(vistos.facetasPorExercicio).find(([, fs]) => fs.some((f) => /=[2-9]$/.test(f))) });
      provar('…e a categoria, fechada, lista os exercícios com UM visto cada',
        Object.keys(vistos.categorias).length > 0
        && Object.values(vistos.categorias).every((n) => n === 1),
        { categorias: vistos.categorias });
      const sobrouNome = await pagina.evaluate(() => {
        const f = document.querySelector('#captura-campos [data-aluna]');
        return [...f.querySelectorAll('.trio-v.com-marcas > .marcas[data-exercicio]')].map((l) => ({
          nome: l.dataset.exercicio || '',
          texto: l.innerText.replace(/\s+/g, ' ').trim(),
        })).filter((x) => x.nome && x.texto !== '');
      });
      provar('…e o grupo da categoria não repete o nome — ali só aparecem os desenhos',
        sobrouNome.length === 0, sobrouNome);
      /* UMA FILEIRA, E NÃO UMA LISTA (04/12/2026, terceira passagem) — «não tem a necessidade de
       * colocar em linhas porque não tem mais o texto no nicho perna […] aparece uma ao lado do
       * outro. […] o perna você faz igual o que você fez no batman GT». Mede-se a GEOMETRIA: os
       * grupos de uma mesma categoria partilham a linha (o mesmo `top`), e não descem um por um. */
      const fileira = await pagina.evaluate(() => {
        const f = document.querySelector('#captura-campos [data-aluna]');
        const cats = [...f.querySelectorAll('.trio-item')]
          .filter((c) => c.querySelector(':scope > .trio-v.com-marcas > .marcas'));
        return cats.map((c) => {
          const g = [...c.querySelectorAll(':scope > .trio-v.com-marcas > .marcas')];
          const tops = g.map((n) => Math.round(n.getBoundingClientRect().top));
          return { categoria: (c.querySelector('.trio-k') || {}).textContent,
            grupos: g.length, linhas: new Set(tops).size, tops,
            colados: g.some((n, i) => i > 0 && n.getBoundingClientRect().left
              < g[i - 1].getBoundingClientRect().right - 1) };
        });
      });
      const emFileira = fileira.filter((x) => x.grupos > 1);
      provar('…e os grupos de uma categoria alinham na MESMA linha, lado a lado',
        emFileira.length > 0 && emFileira.every((x) => x.linhas === 1 && !x.colados), fileira);
      provar('…e o exercício tem tantos vistos quantas as facetas que a folha declara',
        vistos.exercicios['Battement jeté'] === 3 && vistos.exercicios['Battement tendu'] === 2
        && vistos.exercicios['Plié'] === 2, vistos.exercicios);

      /* O ESTADO SOBE, E SÃO TRÊS — cinza, laranja, verde. A prova força os três casos no mesmo
       * exercício: nada marcado, parte marcada, tudo marcado. */
      const estados = await pagina.evaluate(async () => {
        const f = document.querySelector('#captura-campos [data-aluna]');
        const cat = [...f.querySelectorAll('.trio-item')]
          .find((x) => x.querySelector(':scope > .trio-v.com-marcas > .marcas'));
        cat.click();
        const pc = f.querySelector(`.trio-painel[data-painel="${cat.dataset.balao}"]`);
        const ex = pc.querySelector(':scope > .trio > .trio-item');
        ex.click();
        const pe = pc.querySelector(`.trio-painel[data-painel="${ex.dataset.balao}"]`);
        const linha = [...cat.querySelectorAll(':scope > .trio-v.com-marcas > .marcas')][0];
        /* AS SECÇÕES ANTERIORES DESTA PROVA JÁ MARCARAM — o «nada marcado» tem de ser construído,
         * e não suposto: limpar os campos deste exercício (e pelos espelhos, que o `change`
         * iguala) é o que faz o zero ser zero. */
        [...pe.querySelectorAll('select, input[type="number"], input[type="text"]')].forEach((c) => {
          c.value = '';
          c.dispatchEvent(new Event('change', { bubbles: true }));
        });
        await new Promise((r) => setTimeout(r, 80));
        const cls = (x) => [...x.querySelectorAll(':scope > .visto')]
          .map((v) => (v.classList.contains('feita') ? 'feita'
            : (v.classList.contains('parcial') ? 'parcial' : 'vazia')));
        const zero = { naLinha: cls(linha), noExercicio: cls(ex.querySelector('.marcas')) };
        const campos = [...pe.querySelectorAll('.trio-painel select')];
        // 1. parte: o primeiro campo só
        campos[0].value = [...campos[0].options].map((o) => o.value).filter(Boolean).pop();
        campos[0].dispatchEvent(new Event('change', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 60));
        const parte = { naLinha: cls(linha), noExercicio: cls(ex.querySelector('.marcas')) };
        // 2. tudo: os restantes
        campos.slice(1).forEach((c) => {
          c.value = [...c.options].map((o) => o.value).filter(Boolean).pop();
          c.dispatchEvent(new Event('change', { bubbles: true }));
        });
        await new Promise((r) => setTimeout(r, 60));
        const tudo = { naLinha: cls(linha), noExercicio: cls(ex.querySelector('.marcas')),
          aria: ex.querySelector('.marcas').getAttribute('aria-label'),
          quantasFacetas: ex.querySelectorAll(':scope > .marcas > .visto').length };
        return { zero, parte, tudo };
      });
      provar('sem nada marcado, os vistos ficam cinza — no exercício e na categoria',
        estados.zero.noExercicio.every((x) => x === 'vazia')
        && estados.zero.naLinha.every((x) => x === 'vazia'), estados.zero);
      provar('…com parte marcada, ficam laranja — é o «ainda falta coisa»',
        estados.parte.noExercicio.indexOf('parcial') !== -1
        && estados.parte.naLinha[0] === 'parcial', estados.parte);
      provar('…e com tudo marcado ficam verdes, no exercício e na linha da categoria',
        estados.tudo.noExercicio.every((x) => x === 'feita') && estados.tudo.naLinha[0] === 'feita',
        estados.tudo);
      /* MEDIR A CLASSE NÃO É MEDIR A TELA (04/12/2026). Palavras dela, depois de eu ter entregado a
       * versão anterior: «continuo sem ver nenhum Vzinho — nem cinza». As classes estavam certas e as
       * cores também; o que não estava era o desenho a chegar ao ecrã. A prova passa a medir a
       * GEOMETRIA: cada visto tem de ter caixa, e nenhum antepassado pode cortá-lo (`overflow` que
       * não seja `visible` com o visto fora do retângulo dele). É a diferença entre «o JavaScript
       * marcou» e «a pessoa vê». */
      const naTela = await pagina.evaluate(() => {
        const f = document.querySelector('#captura-campos [data-aluna]');
        const cortado = (n) => {
          let p = n.parentElement;
          while (p && p !== document.body) {
            const s = getComputedStyle(p);
            if (s.overflow !== 'visible' || s.overflowX !== 'visible' || s.overflowY !== 'visible') {
              const a = n.getBoundingClientRect(), b = p.getBoundingClientRect();
              if (a.width && (a.right > b.right + 1 || a.left < b.left - 1
                || a.bottom > b.bottom + 1 || a.top < b.top - 1)) return p.className || p.tagName;
            }
            p = p.parentElement;
          }
          return null;
        };
        const oculto = (n) => {
          let p = n;
          while (p && p !== document.body) {
            if (p.hasAttribute && p.hasAttribute('hidden')) return p.className || p.tagName;
            p = p.parentElement;
          }
          return null;
        };
        const amostra = [...f.querySelectorAll('.marcas')].map((m) => ({
          rotulo: (m.parentElement.querySelector('.trio-k') || {}).textContent || '',
          oculto: oculto(m),
          fileira: (() => { const r = m.getBoundingClientRect();
            return { w: +r.width.toFixed(1), h: +r.height.toFixed(1) }; })(),
          vistos: [...m.querySelectorAll(':scope > .visto')].map((v) => {
            const r = v.getBoundingClientRect(), s = getComputedStyle(v);
            return { w: +r.width.toFixed(1), h: +r.height.toFixed(1),
              visivel: s.visibility === 'visible' && s.display !== 'none' && +s.opacity > 0,
              cortado: cortado(v) };
          }),
        }));
        return { total: f.querySelectorAll('.visto').length, amostra };
      });
      /* A FILEIRA QUE ESTÁ À VISTA É A QUE DIZ ALGUMA COISA: uma fileira dentro de um bloco
       * recolhido mede zero por estar escondida, e isso não é defeito. O que se mede é a fileira
       * que TEM caixa — se ela tem caixa e os vistos dela não têm, o desenho não chegou. */
      const visiveis = naTela.amostra.filter((m) => m.fileira && m.fileira.w > 2);
      const semCaixa = [].concat(...visiveis.map((m) => m.vistos))
        .filter((v) => !(v.w > 2 && v.h > 2 && v.visivel));
      provar('o visto chega ao ecrã: tem caixa, está visível e nada o corta',
        naTela.total > 0 && naTela.amostra.length > 0 && semCaixa.length === 0,
        { totalNaFicha: naTela.total, fileirasAVista: visiveis.length,
          semCaixa: semCaixa.slice(0, 4),
          quais: visiveis.map((m) => [m.rotulo, m.vistos.map((v) => v.w)]) });
      const cortados = [].concat(...visiveis.map((m) => m.vistos)).filter((v) => v.cortado);
      provar('…e nenhum antepassado com `overflow` o esconde (o tecto de duas linhas do `.trio-v`)',
        cortados.length === 0, cortados.slice(0, 4));

      provar('…e o rótulo diz quantos estão concluídos, para a cor não ser a única informação',
        new RegExp(`^${estados.tudo.quantasFacetas} de ${estados.tudo.quantasFacetas} concluídos$`)
          .test(estados.tudo.aria || ''), estados.tudo.aria);

      /* O BLOCO FECHADO E COMPLETO FICA COM A BORDA VERDE — «do lado de fora, quando tiver
       * colapsado […] coloca uma borda no bloco todo em verde […] não precisa abrir de novo pra
       * ver se foi marcado ou não». E o «Depois da aula» NÃO: «não precisa colocar no depois da
       * aula em verde». */
      const bloco = await pagina.evaluate(async () => {
        const f = document.querySelector('#captura-campos [data-aluna]');
        const secs = [...f.querySelectorAll('section.caixa')];
        const centro = secs.find((x) => /Centro|Solo|Barra/i.test((x.querySelector('h2') || {}).textContent || ''));
        const depois = secs.find((x) => /Depois da aula/i.test((x.querySelector('h2') || {}).textContent || ''));
        const vistos = [...f.querySelectorAll('section.caixa[data-preenche="sim"]')]
          .map((x) => (x.querySelector('h2') || {}).textContent.replace(/[▾▸]/g, '').trim());
        if (!centro) return { semCentro: true };
        // marcar tudo o que conta dentro do Centro, por todas as categorias
        [...centro.querySelectorAll('[data-conta]')].forEach((c) => {
          if (c.tagName === 'SELECT') {
            c.value = [...c.options].map((o) => o.value).filter(Boolean).pop();
            c.dispatchEvent(new Event('change', { bubbles: true }));
          } else if (c.tagName === 'INPUT' && c.type !== 'checkbox') {
            c.value = '2';
            c.dispatchEvent(new Event('change', { bubbles: true }));
          }
        });
        await new Promise((r) => setTimeout(r, 120));
        const preenchido = centro.classList.contains('preenchido');
        if (centro.getAttribute('data-dobra') !== 'fechada') {
          centro.querySelector('.secao-dobra').click();
          await new Promise((r) => setTimeout(r, 80));
        }
        const fechado = { dobra: centro.getAttribute('data-dobra'),
          borda: getComputedStyle(centro).borderColor };
        centro.querySelector('.secao-dobra').click();
        await new Promise((r) => setTimeout(r, 80));
        const aberto = { dobra: centro.getAttribute('data-dobra'),
          borda: getComputedStyle(centro).borderColor };
        return { preenchido, fechado, aberto, blocosComSinal: vistos,
          depoisTemSinal: !!depois && depois.getAttribute('data-preenche') === 'sim' };
      });
      provar('marcar tudo dentro do bloco deixa-o «preenchido»',
        !bloco.semCentro && bloco.preenchido === true, bloco.preenchido);
      provar('…e fechado ele mostra a borda verde — a mesma da senha aceite',
        !bloco.semCentro && bloco.fechado.dobra === 'fechada'
        && bloco.fechado.borda === 'rgb(29, 107, 47)', bloco.fechado);
      provar('…e aberto volta à borda normal: aberto, os campos estão à vista',
        !bloco.semCentro && bloco.aberto.dobra === 'aberta'
        && bloco.aberto.borda !== 'rgb(29, 107, 47)', bloco.aberto);
      provar('o sinal é do Corpo, dos eixos e do «O que ela mostrou» — e NÃO do «Depois da aula»',
        !bloco.semCentro && bloco.blocosComSinal.length >= 3
        && bloco.blocosComSinal.some((t) => /Corpo/i.test(t))
        && bloco.blocosComSinal.some((t) => /O que ela mostrou/i.test(t))
        && bloco.depoisTemSinal === false, bloco.blocosComSinal);

      /* AS ETIQUETAS DAS PARTES SÃO A DIREÇÃO, CURTAS E DISTINTAS — a regra de ontem, agora
       * dentro da faceta «Direção». */
      const etiquetas = await pagina.evaluate(() => {
        const out = [];
        document.querySelectorAll('#captura-campos .campos-da-faceta').forEach((fila) => {
          out.push([...fila.querySelectorAll('.leitura-da-parte')].map((x) => ({
            rotulo: x.textContent.trim(), titulo: x.getAttribute('title') || '',
          })));
        });
        return out;
      });
      const todos = etiquetas.flat();
      const longas = todos.filter((x) => x.rotulo.length > 40);
      provar('as etiquetas das partes são curtas — a direção, e não a descrição inteira',
        longas.length === 0, longas.slice(0, 3).map((x) => x.rotulo));
      provar('…e nenhuma começa pela categoria do membro («Perna, …», «Braço, …»)',
        todos.filter((x) => /^(Perna|Braço|Cabeça|Pé|Peso|Quadril|Costas)\s*,/.test(x.rotulo)).length === 0,
        todos.filter((x) => /,/.test(x.rotulo)).slice(0, 3).map((x) => x.rotulo));
      const porFila = etiquetas.filter((f) => new Set(f.map((x) => x.rotulo)).size !== f.length);
      provar('…e dentro da mesma faceta não se repetem (o desempate funciona)', porFila.length === 0,
        porFila.map((f) => f.map((x) => x.rotulo).join(' / ')).slice(0, 3));
      provar('…e a leitura completa da folha continua acessível no rótulo da parte',
        todos.some((x) => x.titulo.length > 20), todos.filter((x) => x.titulo).slice(0, 2));

      /* OS ESPELHOS — a mesma coluna de música/expressão debaixo de cada espaço em que o exercício
       * acontece (04/12/2026). O dado é UM: medi-lo no Centro tem de o medir na Barra.
       *
       * A AULA 05 NÃO OS TEM, e isso é a regra a funcionar: ela declara um só espaço de técnica
       * (Centro), e por isso a musicalidade e a expressão dos exercícios têm um sítio só. O que se
       * confere primeiro é isso — que não há campo repetido — porque um id repetido é um
       * lançamento que se perde (o `coletarCaptura` lê o último que encontra).
       *
       * O caso dos espelhos é outra aula, e é dado real: a 01 declara Battement jeté em Solo, em
       * Barra e em Centro, e a expressão desse exercício uma vez só. Três espaços, um dado. */
      const umaVezSo = await pagina.$$eval('#captura-campos [id^="t-"]',
        (xs) => ({ total: xs.length, distintos: new Set(xs.map((x) => x.id)).size }));
      provar('na aula de um espaço só, cada medida da folha é um campo — e não dois com o mesmo id',
        umaVezSo.total === umaVezSo.distintos, umaVezSo);

      /* A AULA DOS ESPELHOS. A 01 é o caso real: Battement jeté em Solo, em Barra e em Centro, e
       * a expressão dele uma vez só. A folha já está aberta (a senha continua aceite), e o que se
       * espera é o desenho da aula nova — o marcador é um campo de um bloco que só ela declara. */
      const aulaDosEspelhos = '01';
      await pagina.select('#aula', aulaDosEspelhos);
      await pagina.waitForFunction(() => !!document.querySelector('#captura-campos [id*="-solo-"]'),
        { timeout: 20000 });

      const espelhos = await pagina.evaluate(async () => {
        const grupos = {};
        [...document.querySelectorAll('#captura-campos [data-canonico]')].forEach((x) => {
          const k = x.getAttribute('data-canonico');
          if (!grupos[k]) grupos[k] = [];
          grupos[k].push(x);
        });
        const partilhados = Object.entries(grupos).filter(([, l]) => l.length > 1);
        if (!partilhados.length) return { grupos: Object.keys(grupos).length, partilhados: 0 };
        // A canónica e um espelho de outro espaço, para se ver a ligação a funcionar de facto.
        const [chave, lista] = partilhados[0];
        const alvo = lista[lista.length - 1];
        const valor = alvo.tagName === 'SELECT'
          ? [...alvo.options].map((o) => o.value).filter(Boolean).pop()
          : 'x';
        alvo.value = valor;
        alvo.dispatchEvent(new Event('change', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 120));
        return {
          grupos: Object.keys(grupos).length,
          partilhados: partilhados.length,
          chave,
          quantos: lista.length,
          ids: lista.map((x) => x.id),
          todosIguais: lista.every((x) => x.value === valor),
          canonicaNoSitio: lista.some((x) => x.id === chave),
        };
      });
      provar('a mesma coluna em três espaços são cópias ligadas, e não três campos independentes',
        espelhos.partilhados > 0 && espelhos.todosIguais === true, espelhos);
      provar('…e uma delas é a canónica, que é a que o envio lê pelo id de sempre',
        espelhos.canonicaNoSitio === true, espelhos);

      // De volta à aula da prova — o resto desta secção mede o corpo dela.
      await pagina.select('#aula', aulaDaProva.n);
      await pagina.waitForFunction(() => !!document.querySelector('#captura-campos [id*="-centro-"]')
        && !document.querySelector('#captura-campos [id*="-solo-"]'), { timeout: 20000 });

      /* A MUSICALIDADE LEVA O QUE O PLANO DECLARA — o tempo e o compasso. */
      const musicais = comFacetas.flatMap((e) => e.facetas.filter((f) => f.k === 'Musicalidade'))
        .map((f) => f.v);
      provar('a faceta da musicalidade diz o tempo que o plano declara',
        musicais.length > 0 && musicais.every((v) => /tempos/.test(v)), musicais.slice(0, 4));

      /* O CORPO PERDEU O QUE O EXERCÍCIO JÁ MEDE — «eles não vão entrar no aspecto corpo». */
      const corpoDoPainel = await pagina.evaluate(() => {
        const f = document.querySelector('#captura-campos [data-aluna]');
        const sec = [...f.querySelectorAll('section.caixa')]
          .find((s) => /^Corpo/i.test((s.querySelector('h2') || {}).textContent || ''));
        if (!sec) return { achou: false };
        return {
          achou: true,
          grupos: [...sec.querySelectorAll('.trio-k')].map((x) => x.textContent),
          itens: [...sec.querySelectorAll('.nome-do-exercicio')].map((x) => x.textContent),
        };
      });
      provar('o corpo não traz «Os elementos basilares» nem «as cinco posições»',
        !corpoDoPainel.grupos.some((g) => /basilar/i.test(g) || /cinco posi/i.test(g))
        && !corpoDoPainel.itens.some((i) => /^(o tendu|en dehors|o passé|a meia ponta|a musicalidade)/i.test(i)
          || /posição —/i.test(i)), corpoDoPainel);
      provar('…e o aspecto que fica continua em destaque na sua linha',
        corpoDoPainel.itens.length > 0, corpoDoPainel.itens);

      const escolha = await pagina.evaluate(() => {
        const s = document.querySelector('#captura-aluna');
        const fichas = document.querySelectorAll('#captura-campos [data-aluna]').length;
        return { existe: !!s, opcoes: s ? [...s.options].map((o) => o.value) : [], fichas };
      });
      provar('o select da aluna existe quando ha mais do que uma ficha',
        (escolha.fichas < 2 && !escolha.existe)
        || (escolha.fichas >= 2 && escolha.opcoes.length === escolha.fichas), escolha);

      /* A ÂNCORA DE UM NICHO É ÚNICA NO DOCUMENTO (04/12/2026) — e este é o defeito que ela viu.
       *
       * «Eu clico aqui pra abrir o Batman GT. Não abre, não tem nada ali dentro. Simplesmente fecha
       * todo o bloco.» Duas causas, as duas aqui: os nichos do CORPO tinham `data-balao` sem a
       * chave da aluna (`n-corpo-0` nas duas fichas), e o painel é achado por `querySelector` —
       * que devolve o primeiro do documento. O clique da Vavá abria o painel da Mari.
       *
       * O que se mede é a REGRA, e não a correção: nenhum `id` nem âncora de painel pode repetir
       * dentro do formulário. É a mesma família do `id` de campo repetido, e é igualmente
       * silenciosa — nada falha, e o que aparece é o sítio errado. */
      const repetidos = await pagina.evaluate(() => {
        const conta = new Map();
        const mais = (k) => conta.set(k, (conta.get(k) || 0) + 1);
        document.querySelectorAll('#captura-campos [data-balao]')
          .forEach((x) => mais('balao:' + x.getAttribute('data-balao')));
        document.querySelectorAll('#captura-campos [data-painel]')
          .forEach((x) => mais('painel:' + x.getAttribute('data-painel')));
        document.querySelectorAll('#captura-campos [id]').forEach((x) => mais('id:' + x.id));
        // e o `aria-controls` há de apontar para um id que existe UMA vez
        document.querySelectorAll('#captura-campos [aria-controls]').forEach((x) => {
          const alvo = x.getAttribute('aria-controls');
          const n = document.querySelectorAll('#' + CSS.escape(alvo)).length;
          if (n !== 1) mais('aria-controls:' + alvo + ' → ' + n);
        });
        return [...conta.entries()].filter(([, n]) => n > 1).map(([k, n]) => k + ' ×' + n);
      });
      provar('nenhum id nem âncora de nicho se repete entre as fichas das alunas',
        repetidos.length === 0, repetidos.slice(0, 6));

      /* A CADEIA ABRE — e os de cima FICAM ABERTOS (04/12/2026).
       *
       * Era o segundo lado do mesmo defeito: `abrirNicho` chamava `fecharNichos(raiz)`, que fechava
       * todos os abertos do documento — inclusive a categoria que CONTÉM o exercício clicado. O
       * painel era revelado dentro de um painel que acabara de ser escondido: na tela, «não abre,
       * não tem nada ali dentro». A regra é a de um acordeão POR NÍVEL: um aberto de cada vez entre
       * irmãos, e a cadeia de cima intacta. */
      const cadeia = await pagina.evaluate(async () => {
        const f = document.querySelector('#captura-campos [data-aluna]');
        const painelDe = (dono, q) => dono.querySelector(`.trio-painel[data-painel="${q}"]`);
        const visivel = (p) => !!p && !p.hidden && !p.closest('.trio-painel[hidden]');
        /* A CADEIA É A DE UM BLOCO DE TÉCNICA (Centro/Solo/Barra): a categoria tem exercícios
         * dentro, e só eles têm facetas. O Corpo para na categoria, e não serve para esta medida. */
        let achado = null;
        for (const sec of f.querySelectorAll('section.caixa')) {
          const corpo = sec.querySelector(':scope > .secao-corpo');
          if (!corpo) continue;
          for (const cat of corpo.querySelectorAll(':scope > .trio > .trio-item')) {
            const pc = painelDe(corpo, cat.dataset.balao);
            const ex = pc && pc.querySelector(':scope > .trio > .trio-item');
            const pe = ex && painelDe(pc, ex.dataset.balao);
            const fac = pe && pe.querySelector(':scope > .trio > .trio-item');
            if (cat && pc && ex && pe && fac) { achado = { cat, pc, ex, pe, fac }; break; }
          }
          if (achado) break;
        }
        if (!achado) return { sem: true };
        const { cat, pc, ex, pe, fac } = achado;
        cat.click();
        const depoisDaCategoria = visivel(pc);
        ex.click();
        const depoisDoExercicio = { categoria: visivel(pc), exercicio: visivel(pe) };
        fac.click();
        const depoisDaFaceta = { categoria: visivel(pc), exercicio: visivel(pe),
          faceta: visivel(painelDe(pe, fac.dataset.balao)) };
        const facetas = [...pe.querySelectorAll(':scope > .trio > .trio-item')];
        const primeira = painelDe(pe, facetas[0].dataset.balao);
        if (facetas.length > 1) facetas[1].click();
        const irmaoFechou = !!primeira && !visivel(primeira);
        return { depoisDaCategoria, depoisDoExercicio, depoisDaFaceta, irmaoFechou,
          quantasFacetas: facetas.length };
      });
      provar('clicar na categoria abre o painel dela',
        !cadeia.sem && cadeia.depoisDaCategoria === true, cadeia);
      provar('…clicar no exercício abre o dele SEM fechar a categoria (o defeito que ela viu)',
        !cadeia.sem && cadeia.depoisDoExercicio.categoria === true
        && cadeia.depoisDoExercicio.exercicio === true, cadeia.depoisDoExercicio);
      provar('…e clicar na faceta abre a régua com a cadeia inteira à vista',
        !cadeia.sem && cadeia.depoisDaFaceta.categoria === true
        && cadeia.depoisDaFaceta.exercicio === true && cadeia.depoisDaFaceta.faceta === true,
        cadeia.depoisDaFaceta);
      provar('…e dentro do mesmo nível um aberto de cada vez',
        !cadeia.sem && (cadeia.quantasFacetas < 2 || cadeia.irmaoFechou === true), cadeia);

      const notas = await pagina.evaluate(() => {
        const campos = [...document.querySelectorAll('#captura-campos input[id^="ela-"]')];
        return {
          quantos: campos.length,
          numeros: campos.filter((c) => c.type === 'number').length,
          comLista: campos.filter((c) => c.getAttribute('list') === 'notas-do-lancamento').length,
          listaExiste: !!document.getElementById('notas-do-lancamento'),
          opcoes: document.querySelectorAll('#notas-do-lancamento option').length,
        };
      });
      provar('as notas (animo, interesse, harmonia) aceitam numero escrito e escolhido na setinha',
        notas.quantos > 0 && notas.numeros === notas.quantos
        && notas.comLista === notas.quantos && notas.listaExiste && notas.opcoes === 5, notas);

      const acordeao = await pagina.evaluate(async () => {
        const abertos = () => [...document.querySelectorAll('#captura-campos section.caixa')]
          .filter((s) => s.querySelector('.secao-corpo').getAttribute('data-recolhido') === 'nao')
          .map((s) => (s.querySelector('h2') || {}).textContent || '');
        const antes = abertos();
        const eixos = [...document.querySelectorAll('#captura-campos section[data-acordeao="sim"]')];
        const segundo = eixos[1];
        if (segundo) segundo.querySelector('.secao-dobra').click();
        await new Promise((r) => setTimeout(r, 80));
        const depois = abertos();
        const aberturas = eixos.filter((s) => s.querySelector('.secao-corpo')
          .getAttribute('data-recolhido') === 'nao').length;
        /* O ACORDEÃO É DA FICHA (04/12/2026). A primeira versão fechava os eixos de TODO o painel,
         * e como só se vê uma ficha de cada vez o efeito passava despercebido: quem voltasse à
         * ficha da outra aluna encontrava-a fechada sem ter mexido nela. Mede-se, então, dentro da
         * ficha de quem recebeu o clique — e a outra ficha fica como estava. */
        const dono = segundo ? segundo.closest('[data-aluna]') : null;
        const desta = (f) => [...f.querySelectorAll('section[data-acordeao="sim"]')]
          .filter((s) => s.querySelector('.secao-corpo').getAttribute('data-recolhido') === 'nao').length;
        return { antes, depois, eixos: eixos.length,
          aberturas: dono ? desta(dono) : -1,
          fichaDoClique: dono ? dono.dataset.aluna : null,
          outros: [...document.querySelectorAll('#captura-campos [data-aluna]')]
            .filter((f) => f !== dono).map((f) => desta(f)) };
      });
      provar('os blocos de eixo da ficha sao um acordeao: abrir um fecha os outros dela',
        acordeao.aberturas === 1, acordeao);
      provar('...e o acordeao nao atravessa a ficha da outra aluna', acordeao.outros.every((n) => n === 1),
        acordeao);
      provar('...e a aula, o que ela mostrou e o depois da aula continuam abertos',
        acordeao.depois.some((t) => /^A aula/.test(t))
        && acordeao.depois.some((t) => /O que ela mostrou/.test(t))
        && acordeao.depois.some((t) => /Depois da aula/.test(t)), acordeao.depois);

      /* O TEXTO LIDO É O DO `main` E O DOS TÍTULOS — não o `textContent` do `body`, que inclui o
       * `<script>` e apanharia as frases que só existem em comentário de código. E o contador
       * procura-se nos TÍTULOS dos blocos: o «— 1 de 1» da presença é outra coisa, e essa ela
       * manteve. */
      const proibidos = await pagina.evaluate(() => {
        const corpo = document.querySelector('main').innerText;
        const titulos = [...document.querySelectorAll('#captura-campos section.caixa > h2')]
          .map((h) => h.textContent).join(' ');
        return {
          areaDoProfessor: /Area do Professor/i.test(corpo),
          vazioQuerDizer: /vazio quer dizer/i.test(corpo),
          periodo: /Periodo declarado do ciclo/i.test(corpo),
          aindaNaoTem: /ainda nao tem lancamento/i.test(corpo),
          contador: /[0-9]+ de [0-9]+/.test(titulos),
        };
      });
      provar('as frases que ela tirou nao voltaram (area do professor, vazio quer dizer, o periodo, ainda nao tem lancamento)',
        !proibidos.areaDoProfessor && !proibidos.vazioQuerDizer && !proibidos.periodo
        && !proibidos.aindaNaoTem, proibidos);
      provar('...e o formulario nao tem contador de itens medidos', !proibidos.contador, proibidos);
    }

    // ----------------------------------------------------------------------------------------
    console.log('\nE. A largura — o formulário ocupa o que o documento ocupa, mais o roteiro');
    {
      const doc = await pagina.evaluate(() => {
        const R = (n) => Math.round(n * 10) / 10;
        const c = document.querySelector('.conteudo').getBoundingClientRect();
        return { largura: R(c.width), esquerda: R(c.left) };
      });
      /* A CONTA QUE ELA FEZ: «Ele pode ocupar a mesma dimensão que os outros formulários ocupam
       * somando a essa dimensão a parte do roteiro.» A coluna da leitura tem índice à direita; o
       * formulário não tem, e ficava com a largura dele a menos. O alvo é o contentor inteiro. */
      provar('a coluna do formulário é a do documento MAIS a do roteiro (1132px a 1280)',
        doc.largura === 1132, doc);
      provar('…e a caixa continua centrada, sem sair do contentor',
        doc.esquerda === 74, doc.esquerda);
    }

    // ----------------------------------------------------------------------------------------
    console.log('\nF. Sem planilha — nenhuma tabela no formulário, e nada estoura');
    {
      const tabelas = await pagina.$$eval('#captura-campos table', (t) => t.length);
      provar('o formulário não tem nenhuma tabela (a planilha saiu)', tabelas === 0, tabelas);

      for (const largura of [1280, 390]) {
        await pagina.setViewport({ width: largura, height: 900 });
        await new Promise((r) => setTimeout(r, 250));
        const estouro = await pagina.evaluate(() => {
          const folga = document.documentElement.scrollWidth - window.innerWidth;
          const campos = [...document.querySelectorAll('#captura-campos .campos-do-ato > .campo')]
            .map((c) => c.getBoundingClientRect().right);
          return { folga, maiorDireita: Math.round(Math.max(...campos, 0)),
            janela: window.innerWidth };
        });
        provar('a ' + largura + 'px a página não estoura na horizontal',
          estouro.folga <= 0 && estouro.maiorDireita <= estouro.janela, estouro);
      }
      await pagina.setViewport({ width: 1280, height: 900 });
      await new Promise((r) => setTimeout(r, 200));
    }

    // ----------------------------------------------------------------------------------------
    console.log('\nG. A presença deixou de se marcar nos campos — ela lê-se do que se mediu');
    {
      /* O QUE ELA MANDOU TIRAR (04/12/2026): «esse bloco aqui presentes, dois de dois, marcar
       * todas, marcar todas é desnecessário. Não faz sentido nenhum ele existir. Tá? Então deixa só
       * o select.» O que fica é o `<select>` da aluna, e ele lista a turma TODA — porque é por ele
       * que se escolhe quem se vai medir, e quem não for medido é quem faltou. */
      const semBloco = await pagina.evaluate(() => ({
        caixa: !!document.querySelector('.presenca-da-turma'),
        conta: !!document.querySelector('#conta-presentes'),
        caixas: document.querySelectorAll('input[id^="pres-"]').length,
        marcarTodos: [...document.querySelectorAll('[data-presenca]')].map((b) => b.dataset.presenca),
        textoDeMarcar: /marcar todos/i.test(document.querySelector('#captura-campos').textContent),
      }));
      provar('o bloco «Presentes», o contador e os botões de marcar todos deixaram de existir',
        !semBloco.caixa && !semBloco.conta && semBloco.caixas === 0
        && semBloco.marcarTodos.length === 0 && !semBloco.textoDeMarcar, semBloco);

      const escolha = await pagina.evaluate(() => {
        const s = document.querySelector('#captura-aluna');
        return {
          existe: !!s,
          opcoes: s ? [...s.options].map((o) => o.value) : [],
          fichas: [...document.querySelectorAll('#captura-campos [data-aluna]')]
            .map((f) => f.getAttribute('data-aluna')),
          paginas: (() => { const p = document.querySelector('#captura-campos .paginas');
            return p ? p.hidden : null; })(),
        };
      });
      provar('o select da aluna é o único controlo de presença, e lista a turma toda',
        escolha.existe && JSON.stringify(escolha.opcoes) === JSON.stringify(escolha.fichas)
        && escolha.fichas.length === Object.keys(apelidos).length, escolha);

      /* AS FICHAS SÃO DE TODOS — é isso que permite medir quem veio depois de ter aberto a ficha
       * de outra. E o rodapé folheia-as como antes. */
      provar('há uma ficha por pessoa da turma, e o rodapé de páginas folheia-as',
        escolha.fichas.length === 2 && escolha.paginas === false, escolha);
    }

  } finally {
    await navegador.close();
    srv.close();
  }

  console.log('');
  if (falhas) {
    console.log('FALHOU — ' + falhas + ' de ' + total + ' asserção(ões).');
    process.exit(1);
  }
  const resumo = medido || {};
  console.log('TUDO CERTO — ' + total + ' asserções: há uma ficha por aluna do elenco, e cada coluna '
    + 'que a folha declara tem o seu campo uma vez, para cada aluna (' + (resumo.porAluna || '?')
    + ' por aluna: ' + (resumo.corpo || '?') + ' do corpo, ' + (resumo.tecnica || '?') + ' da técnica e '
    + (resumo.poesia || '?') + ' da poiesis — contados do documento, não escritos aqui); os '
    + 'agrupamentos são nichos com painel, um aberto de cada vez; os blocos são caixas com a seta '
    + 'redonda e sem contador; «o plano foi seguido?» é uma pergunta de três estados, e «surpreendeu» '
    + 'é uma só e é da aluna; o payload passa no validador com a linha de base e o `por_aluna` por '
    + 'aluna — e recusa uma marca fora do vocabulário e uma resposta de quem faltou; a presença é uma '
    + 'caixa que abre e que as fichas seguem sem perder o que já estava escrito; o formulário não tem '
    + 'nenhuma tabela; e a página não estoura a 1280 nem a 390.');
})().catch((erro) => {
  console.error('a prova quebrou: ' + (erro && erro.stack ? erro.stack : erro));
  process.exit(1);
});

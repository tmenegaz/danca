#!/usr/bin/env node
'use strict';

/*
 * provar-o-plano-que-o-formulario-esqueceu.js — o que o modal declarou, o formulário tem de mostrar
 * (03/12/2026).
 *
 * O QUE ELA VIU, e por que isto é um defeito e não uma preferência:
 *
 *   «aparece aqui no bloco 7, os blocos de cada objetivo. O objetivo da aula 4 e da aula 5. Isso está
 *    certo. Só que não apareceu marcado aqui quais foram os escolhidos à época. […] e o 4 e o 5 estão
 *    desmarcados. Isso não tá certo, isso tem que estar marcados aqui conforme eu marquei utilizando o
 *    modal lá no ciclo. […] isso impacta aqui na minha sequência de exercícios por bloco […] não tem
 *    nessa sequência de exercícios por bloco as aulas 4 e 5.»
 *
 * A CAUSA É UMA SÓ, e são três sintomas. Os objetivos 4 e 5 foram criados pelo DIÁLOGO DO CALENDÁRIO,
 * que grava `aula-N-parametro`, `aula-N-sequencia` e `aula-de-cada-objetivo`. A
 * `estrutura-de-cada-aula` — o bloco 3 do plano, «Blocos de cada objetivo» — só passou a ser escrita
 * por ele a 03/12, e as aulas 4 e 5 são anteriores. O formulário lia a estrutura em bruto:
 *
 *   · bloco 7 (Blocos de cada objetivo): os objetivos 4 e 5 sem marca nenhuma;
 *   · bloco 9 (Parâmetro de medição): as colunas 4 e 5 desmarcadas, porque a matriz do ciclo
 *     (`aula-1-parametro`) também não as tem — a delas vive em `aula-4-parametro`/`aula-5-parametro`;
 *   · bloco 10 (Sequência de exercícios por bloco): semeado a partir da estrutura, não abria linha
 *     nenhuma para as aulas 4 e 5.
 *
 * A CORREÇÃO: o formulário passa a ler a MESMA resolução que o motor já usa — a estrutura manda e,
 * quando ela não declara um objetivo, a sequência da aula que o trabalha responde
 * (`blocosDeCadaObjetivo`); e a matriz do parâmetro desce às matrizes de cada aula para os objetivos
 * que a matriz do ciclo não declara. Não se inventa nada: lê-se a mesma declaração onde ela ficou.
 *
 * E A SEGUNDA METADE DA MENSAGEM — o plano de observação:
 *
 *   «a poiese musicalidade, musicalidade e expressão […] faltou o da expressão. Porque agora eu tenho
 *    lá braços que eu coloquei dentro do GT […] se tiver, por exemplo, cabeça também, aí tem que
 *    entrar.»
 *
 * A dimensão «Expressão» não é uma caixa que se marque à parte: entra porque o professor decompôs o
 * exercício em braço ou cabeça no Estilo. A fonte é o alfabeto, na vista da escola
 * (`categoriasDosExercicios`), e a implicação é uma só (`blocosQueAsCategoriasDeclaram`). E cada
 * dimensão passa a dizer o que observa do corpo — a coluna «No corpo», com as categorias que o ciclo
 * declara.
 *
 * O QUE SE PROVA, em cinco secções e quatro controlos negativos:
 *
 *   A. a taxonomia ao contrário: braço/cabeça declaram a expressão, peso/perna não declaram nada;
 *   B. o alfabeto na vista da escola: o que cada exercício decompõe;
 *   C. o PO derivado dos envelopes VERDADEIROS da `breu`: a expressão nas dimensões, as categorias na
 *      coluna «No corpo», e os objetivos 4 e 5 nas linhas de Centro e Musicalidade;
 *   D. a página do plano em jsdom: os três blocos com as marcas e as linhas das aulas 4 e 5;
 *   E. a página do PO em jsdom: a expressão na lista das dimensões observadas.
 *
 * SEM REDE: o alfabeto vem do repositório, os envelopes vêm do acervo, e o `fetch` das páginas é de
 * mentira. Nenhum pedido sai desta máquina.
 *
 *   node experimentos/provar-o-plano-que-o-formulario-esqueceu.js
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');
const porta = require(path.join(RAIZ, 'motor/nucleo/porta.js'));
const eixos = require(path.join(RAIZ, 'motor/nucleo/eixos.js'));
const notacao = require(path.join(RAIZ, 'motor/nucleo/notacao.js'));
const { derivarPO } = require(path.join(RAIZ, 'motor/nucleo/derivar-po.js'));

const lerJSON = (p) => JSON.parse(fs.readFileSync(path.join(RAIZ, p), 'utf8'));
const PLANO = lerJSON('escola/breu/envelopes/plano-20261203-1433.json');
const PO = lerJSON('escola/breu/envelopes/po-20261203-1434.json');

let provas = 0;
let falhas = 0;
function provar(titulo, condicao, detalhe) {
  provas += 1;
  if (condicao) { console.log('  ok    ' + titulo); return; }
  falhas += 1;
  console.log('  FALHOU ' + titulo + (detalhe === undefined ? '' : ' → ' + JSON.stringify(detalhe)));
}

/** Uma cópia do envelope com uma resposta trocada (ou removida) — para os controlos negativos. */
function sem(envelope, chaves) {
  const copia = JSON.parse(JSON.stringify(envelope));
  for (const c of chaves) delete copia.respostas[c];
  return copia;
}

async function principal() {
  /* ------------------------------------------------------------------------------------
   * A. A TAXONOMIA AO CONTRÁRIO
   * ---------------------------------------------------------------------------------- */
  console.log('A. O que as categorias do exercício declaram');
  /* A FUNÇÃO EXISTE? (a primeira pergunta, para a prova não morrer num `TypeError` que não diz
   * nada sobre o defeito). */
  const declara = (cats) => (typeof eixos.blocosQueAsCategoriasDeclaram === 'function'
    ? eixos.blocosQueAsCategoriasDeclaram(cats) : null);
  provar('a taxonomia sabe responder ao contrário', typeof eixos.blocosQueAsCategoriasDeclaram === 'function');
  provar('braço declara a expressão',
    JSON.stringify(declara(['Braço'])) === JSON.stringify(['Expressão']),
    declara(['Braço']));
  provar('cabeça também', JSON.stringify(declara(['Cabeça'])) === JSON.stringify(['Expressão']),
    declara(['Cabeça']));
  provar('as duas juntas dão UMA dimensão, e não duas',
    (declara(['Braço', 'Cabeça']) || []).length === 1,
    declara(['Braço', 'Cabeça']));
  provar('a técnica NÃO declara bloco nenhum (o bloco é do plano, não do exercício)',
    (declara(['Pé', 'Peso', 'Perna']) || []).length === 0,
    declara(['Pé', 'Peso', 'Perna']));
  provar('sem categorias, nada é declarado', (declara([]) || []).length === 0);
  provar('a comparação é sem acento: «braco» é «Braço»',
    (declara(['braco']) || []).join() === 'Expressão',
    declara(['braco']));
  provar('o nome do BLOCO não é uma categoria — só as categorias do corpo contam',
    (declara(['expressao']) || []).length === 0,
    declara(['expressao']));

  /* ------------------------------------------------------------------------------------
   * B. O ALFABETO, NA VISTA DA ESCOLA
   * ---------------------------------------------------------------------------------- */
  console.log('B. O que cada exercício decompõe, na vista da breu');
  const categorias = (typeof notacao.categoriasDosExercicios === 'function'
    ? notacao.categoriasDosExercicios('breu') : new Map());
  provar('o alfabeto sabe dizer o que cada exercício decompõe',
    typeof notacao.categoriasDosExercicios === 'function');
  provar('o Battement jeté da breu declara peso e braço',
    (categorias.get('Battement jeté') || []).indexOf('Braço') !== -1
    && (categorias.get('Battement jeté') || []).indexOf('Peso') !== -1,
    categorias.get('Battement jeté'));
  provar('o Plié declara perna e não braço',
    (categorias.get('Plié') || []).indexOf('Perna') !== -1
    && (categorias.get('Plié') || []).indexOf('Braço') === -1, categorias.get('Plié'));
  provar('a ordem é a do alfabeto (Peso antes de Braço)',
    JSON.stringify(categorias.get('Battement jeté')) === JSON.stringify(['Peso', 'Braço']),
    categorias.get('Battement jeté'));
  /* CONTROLO NEGATIVO: uma escola que não é a dona do registo não vê as células dela. */
  const semDona = (typeof notacao.categoriasDosExercicios === 'function'
    ? notacao.categoriasDosExercicios('escola-que-nao-existe') : new Map());
  provar('outra escola não herda as células da breu',
    !(semDona.get('Battement jeté') || []).includes('Braço'),
    semDona.get('Battement jeté'));

  /* ------------------------------------------------------------------------------------
   * C. O PO DERIVADO DOS ENVELOPES VERDADEIROS
   * ---------------------------------------------------------------------------------- */
  console.log('C. O plano de observação: a expressão, o corpo, e as aulas 4 e 5');
  const markdown = (envelopePO, envelopePlano) => {
    const r = derivarPO(envelopePO, envelopePlano, { obrigatorios: [] });
    return r && r.markdown ? r.markdown : String(r);
  };
  const secao = (md, titulo) => {
    const i = md.indexOf('## ' + titulo);
    if (i === -1) return '';
    const resto = md.slice(i + titulo.length);
    const j = resto.indexOf('\n## ');
    return j === -1 ? resto : resto.slice(0, j);
  };
  const md = markdown(PO, PLANO);
  const dimensoes = secao(md, 'Dimensões observadas');
  const itens = secao(md, 'Itens de cada dimensão');

  provar('a expressão entra nas dimensões observadas', /^- Expressão$/m.test(dimensoes), dimensoes);
  provar('…e a musicalidade continua lá', /^- Musicalidade$/m.test(dimensoes), dimensoes);
  provar('…e a ordem é a canónica (Musicalidade antes de Expressão)',
    dimensoes.indexOf('Musicalidade') < dimensoes.indexOf('Expressão'), dimensoes);

  provar('a tabela dos itens ganha a linha da expressão', /\| \*\*Expressão\*\* \|/.test(itens), itens);
  provar('…e a linha diz o que ela observa do corpo: braço',
    /\| Poiesis \| \*\*Expressão\*\* \| Braço \|/.test(itens), itens);
  provar('a coluna «No corpo» existe no cabeçalho',
    /\| Eixo \| Dimensão \| No corpo \| Itens \|/.test(itens), itens.slice(0, 200));
  provar('as três dimensões da técnica dizem pé, peso e perna — menos o que não foi declarado',
    /\| Técnica \| \*\*Centro\*\* \| Peso · Perna \|/.test(itens), itens);
  provar('a musicalidade diz que observa a música, e não uma parte do corpo',
    /\| Poiesis \| \*\*Musicalidade\*\* \| a música \|/.test(itens), itens);
  provar('as linhas do corpo não inventam categorias',
    (itens.match(/\| Corpo \|[^\n]*\| — \|/g) || []).length >= 1, itens);

  /* OS OBJETIVOS 4 E 5 — a resolução única a chegar ao documento. */
  provar('o objetivo 4 entra na linha do Centro', /Centro\*\* \|[^\n]*dobra e estica/.test(itens), itens);
  provar('…e na da Musicalidade', /Musicalidade\*\* \|[^\n]*dobra e estica/.test(itens), itens);
  provar('o objetivo 5 também', /Centro\*\* \|[^\n]*Equilíbrio em uma perna/.test(itens), itens);
  provar('o objetivo 3 continua lá (a reserva não substituiu a estrutura)',
    /Centro\*\* \|[^\n]*sustentar a transferência/.test(itens), itens);

  /* CONTROLO NEGATIVO 1: sem as sequências das aulas, os objetivos 4 e 5 não têm onde ser lidos —
   * e o documento volta a não os ter. É o que prova que a leitura é a reserva, e não um acaso. */
  const semSequencias = sem(PLANO, ['aula-4-sequencia', 'aula-5-sequencia']);
  const itensSem = secao(markdown(PO, semSequencias), 'Itens de cada dimensão');
  provar('sem as sequências das aulas, os objetivos 4 e 5 não aparecem',
    !/dobra e estica/.test(itensSem) && !/Equilíbrio em uma perna/.test(itensSem), itensSem);

  /* CONTROLO NEGATIVO 2: um repertório que não declare braço nem cabeça não tem expressão. */
  const copiaPlano = JSON.parse(JSON.stringify(PLANO));
  copiaPlano.respostas.repertorio = { valor: ['Plié'] };
  const semBraco = markdown(PO, copiaPlano);
  provar('um repertório sem braço nem cabeça não tem dimensão «Expressão»',
    !/^- Expressão$/m.test(secao(semBraco, 'Dimensões observadas')),
    secao(semBraco, 'Dimensões observadas'));
  provar('…e não é a lista que muda o resto: as outras dimensões ficam',
    /^- Musicalidade$/m.test(secao(semBraco, 'Dimensões observadas')));

  /* ------------------------------------------------------------------------------------
   * D. A PÁGINA DO PLANO, EM JSDOM
   * ---------------------------------------------------------------------------------- */
  console.log('D. A página do plano de ensino: os três blocos com o que o modal declarou');
  const paginaDoPlano = await abrirAPagina({
    fonte: 'plano', camiho: '/plano-ensino/',
    mapa: porta.mapa(lerJSON('porta/plano/conteudo/plano.json')),
    envelope: PLANO,
  });
  if (!paginaDoPlano) {
    console.log('  NÃO MEDIDO — jsdom não está instalado; as páginas não foram exercitadas.');
    provas += 2; falhas += 2;
  } else {
    const p = paginaDoPlano;
    p.win.eval('carregarPlanoNaConducao')(PLANO);
    const estrutura = p.lerResposta('estrutura-de-cada-aula') || [];
    const parametro = p.lerResposta('aula-1-parametro') || [];
    const blocosDo = (n) => (estrutura.find((l) => l && l.marco === n) || {}).marcados || [];
    const marcadosDo = (n) => (parametro.find((l) => l && l.marco === n) || {}).marcados || [];
    provar('a estrutura passa a declarar os objetivos 4 e 5',
      estrutura.some((l) => l && l.marco === 4) && estrutura.some((l) => l && l.marco === 5),
      estrutura.map((l) => l.marco));
    provar('…com os blocos que a sequência da aula declara',
      blocosDo(4).join('/') === 'Centro/Musicalidade', blocosDo(4));
    provar('a matriz do ciclo passa a declarar os objetivos 4 e 5',
      parametro.some((l) => l && l.marco === 4) && parametro.some((l) => l && l.marco === 5),
      parametro.map((l) => l.marco));
    provar('…com o que o modal marcou para a aula 4 (Plié)',
      JSON.stringify(marcadosDo(4)) === JSON.stringify(['Plié']), marcadosDo(4));
    provar('…e para a aula 5 (os quatro exercícios)',
      marcadosDo(5).length === 4, marcadosDo(5));

    /* O BLOCO 7 — as caixas marcadas, contadas no DOM. */
    const marcas = await p.marcasDoBloco('estrutura-de-cada-aula');
    provar('no bloco 7 há marcas para os objetivos 4 e 5',
      marcas.some((m) => m.marco === 4) && marcas.some((m) => m.marco === 5), marcas);
    provar('…e são as duas do modal: Centro e Musicalidade',
      marcas.filter((m) => m.marco === 4).map((m) => m.valor).sort().join('/') === 'Centro/Musicalidade',
      marcas.filter((m) => m.marco === 4));

    /* O BLOCO 9 — a matriz do parâmetro, com o conteúdo do nível da turma. A TURMA entra pela
     * barra no uso normal (a página a semeia do cadastro); na bancada ela é posta à mão, porque o
     * `fetch` é de mentira e não há barra preenchida. */
    p.win.eval("RESPOSTAS.set('contexto-turma', 'Cortina branca');");
    const marcasParametro = await p.marcasDoBloco('aula-1-parametro');
    provar('no bloco 9 a coluna do objetivo 4 está marcada (Plié)',
      marcasParametro.some((m) => m.marco === 4 && m.valor === 'Plié'), marcasParametro);
    provar('…e a do objetivo 5 tem os quatro exercícios',
      marcasParametro.filter((m) => m.marco === 5).length === 4,
      marcasParametro.filter((m) => m.marco === 5));
    provar('…e o objetivo 1 continua com as suas quatro',
      marcasParametro.filter((m) => m.marco === 1).length === 4,
      marcasParametro.filter((m) => m.marco === 1));

    /* O BLOCO 10 — as linhas da sequência. */
    const linhas = (await p.linhasDaSecao('aula-1-sequencia')) || [];
    provar('a sequência ganha linhas para a aula 4', linhas.some((l) => /^Centro4/.test(l)), linhas);
    provar('…e para a aula 5', linhas.filter((l) => /^Centro5/.test(l)).length >= 1, linhas);
    provar('…e o exercício da aula 4 é o que o modal marcou (Plié)',
      linhas.some((l) => /^Centro4/.test(l) && /Plié/.test(l)), linhas.filter((l) => /^Centro4/.test(l)));
    p.fechar();
  }

  /* ------------------------------------------------------------------------------------
   * E. A PÁGINA DO PO, EM JSDOM
   * ---------------------------------------------------------------------------------- */
  console.log('E. A página do plano de observação: a expressão na lista das dimensões');
  const paginaDoPO = await abrirAPagina({
    fonte: 'po', caminho: '/plano-observacao/',
    mapa: porta.mapa(lerJSON('porta/po/conteudo/po.json')),
    envelope: PO, comPlano: PLANO,
  });
  if (!paginaDoPO) {
    console.log('  NÃO MEDIDO — jsdom não está instalado; a página do PO não foi exercitada.');
    provas += 2; falhas += 2;
  } else {
    const p = paginaDoPO;
    const r = await p.dimensoesDoPlano();
    const lista = r && r.lista;
    /* A LISTA TEM DE VIR DO PLANO, e não dos blocos canónicos — que já incluem a expressão. Sem
     * esta linha a prova passaria por acidente, e foi o que aconteceu à primeira: a expressão
     * aparecia numa lista que nunca tinha lido o plano. */
    provar('a lista é lida do plano, e não dos blocos canónicos', (r || {}).deOnde === 'plano', r);
    provar('a lista das dimensões inclui a expressão',
      Array.isArray(lista) && lista.indexOf('Expressão') !== -1, r);
    provar('…sem perder a musicalidade nem as três da técnica',
      Array.isArray(lista) && ['Solo', 'Barra', 'Centro', 'Musicalidade'].every((d) => lista.indexOf(d) !== -1),
      r);
    /* CONTROLO NEGATIVO: sem as categorias dos exercícios, a expressão não entra. */
    const semCategorias = await abrirAPagina({
      fonte: 'po', caminho: '/plano-observacao/',
      mapa: porta.mapa(lerJSON('porta/po/conteudo/po.json')),
      envelope: PO, comPlano: PLANO, semCategorias: true,
    });
    const semR = semCategorias ? await semCategorias.dimensoesDoPlano() : null;
    provar('sem as categorias dos exercícios, a expressão não é inventada',
      Boolean(semR) && (semR.deOnde === 'plano')
      && Array.isArray(semR.lista) && semR.lista.indexOf('Expressão') === -1, semR);
    if (semCategorias) semCategorias.fechar();
    p.fechar();
  }

  console.log('');
  console.log(falhas
    ? 'FALHOU — ' + (provas - falhas) + '/' + provas + ' provas passaram'
    : 'TUDO CERTO — ' + provas + ' provas, 0 falha(s)');
  process.exit(falhas ? 1 : 0);
}

/* ==========================================================================================
 * A BANCADA DAS PÁGINAS — um `fetch` de mentira sobre o que está em disco, e nada sai daqui
 * ======================================================================================== */

/** O que a Produção diria da turma do ciclo — o mínimo para a matriz do parâmetro desenhar. */
const TURMA = { id: 'cortina-branca', nome: 'Cortina branca', periodoInicio: '2026-11-03',
  periodoFim: '2026-12-20', frequencia: 3, duracao: 60, dias: [1, 3, 5] };
const CONTEUDOS = { 'cortina-branca': ['battement-jete', 'plie', 'battement-tendu', 'releve'] };

async function abrirAPagina({ fonte, caminho, mapa, envelope, comPlano, semCategorias }) {
  let JSDOM, VirtualConsole;
  try { ({ JSDOM, VirtualConsole } = require('jsdom')); } catch (erro) { return null; }

  /* A ROTA DEVOLVE `categorias` E `blocos`, resolvidos no servidor — a bancada faz o mesmo, com a
   * mesma função do motor, para o que a página lê ser exactamente o que o Worker serve. */
  const comBlocos = (id, termo, categorias, musicas) => {
    const c = semCategorias ? [] : categorias;
    return { id: id, termo: termo, musicas: musicas || ['8|2/4'],
      categorias: c, blocos: eixos.blocosQueAsCategoriasDeclaram(c) };
  };
  const termos = [
    comBlocos('battement-jete', 'Battement jeté', ['Peso', 'Braço']),
    comBlocos('battement-tendu', 'Battement tendu', ['Perna']),
    comBlocos('plie', 'Plié', ['Perna'], ['4|2/4']),
    comBlocos('releve', 'Relevé', ['Perna']),
  ];

  const html = fs.readFileSync(path.join(RAIZ, 'porta/index.html'), 'utf8')
    .replace(/<script src="[^"]*"><\/script>/g, '');
  const vc = new VirtualConsole();
  const problemas = [];
  vc.on('jsdomError', (e) => {
    if (!/Not implemented/.test(e.message)) problemas.push(e.message.split('\n')[0]);
  });

  const dom = new JSDOM(html, {
    runScripts: 'dangerously',
    url: 'https://breu.pessoas.dev' + caminho + '?fonte=' + fonte,
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(w) {
      w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {},
        addListener() {}, removeListener() {} });
      w.confirm = () => true;
      w.alert = () => {};
      /* O `Eixos` E O `markdown.js` SÃO SERVIDOS À PÁGINA, e a bancada faz o mesmo: são as duas
       * `<script src>` do ficheiro, lidas do sítio onde a produção as vai buscar. */
      w.Eixos = require(path.join(RAIZ, 'motor/nucleo/eixos.js'));
      w.eval(fs.readFileSync(path.join(RAIZ, 'porta/assets/markdown.js'), 'utf8'));
      w.TERMOS_DA_BANCADA = termos;
      w.fetch = (u) => {
        const url = String(u);
        let corpo = { ok: true };
        if (url.indexOf('api/mapa') !== -1) corpo = mapa;
        else if (url.indexOf('api/envelope/') !== -1) {
          corpo = (url.indexOf('plano-') !== -1 && comPlano) ? comPlano : envelope;
        } else if (url.indexOf('/api/bastidores/termos') !== -1) {
          corpo = { ok: true, termos: w.TERMOS_DA_BANCADA,
            opcoes: w.TERMOS_DA_BANCADA.map((t) => ({ valor: t.id, rotulo: t.termo })) };
        } else if (url.indexOf('/api/bastidores/turmas') !== -1) {
          corpo = { ok: true, dados: { turmas: [TURMA], opcoes: [{ valor: TURMA.nome, rotulo: TURMA.nome }] } };
        } else if (url.indexOf('/turma-conteudos') !== -1) {
          corpo = { ok: true, relacoes: CONTEUDOS };
        } else if (url.indexOf('api/planos') !== -1) {
          corpo = { ok: true, opcoes: [{ valor: 'plano-20261203-1433', rotulo: 'plano',
            carimbo: 'plano-20261203-1433', ciclo: '01' }] };
        }
        return Promise.resolve({ ok: true, status: 200,
          json: () => Promise.resolve(corpo), text: () => Promise.resolve(JSON.stringify(corpo)) });
      };
    },
  });

  const win = dom.window;
  const espera = (ms) => new Promise((r) => win.setTimeout(r, ms));
  await espera(400);
  /* A TURMA E O CONTEÚDO DO NÍVEL ENTRAM JÁ RESOLVIDOS: no ar eles chegam das rotas, e aqui as
   * rotas são um `fetch` de mentira — o que se exercita é a MATRIZ, não a leitura da produção. */
  win.eval('TURMAS_DA_ESCOLA = ' + JSON.stringify([TURMA]) + ';');
  win.eval('TURMA_CONTEUDOS = ' + JSON.stringify(CONTEUDOS) + ';');
  win.eval('TERMOS_DA_ESCOLA = ' + JSON.stringify(termos) + ';');

  const nos = JSON.parse(win.eval('JSON.stringify(MAPA.nos.map((n, i) => [i, n.id]))'));
  const irPara = async (id) => {
    const achado = nos.find(([, nome]) => nome === id);
    if (!achado) return false;
    win.eval('INDICE = ' + achado[0] + '; renderPergunta();');
    await espera(200);
    return true;
  };
  const doc = win.document;
  const raizDaPergunta = () => doc.getElementById('pergunta');

  return {
    win,
    problemas,
    lerResposta(id) {
      return JSON.parse(win.eval("JSON.stringify(RESPOSTAS.get('" + id + "') || [])"));
    },
    /** As caixas marcadas de um bloco: `[{marco, valor}]`. */
    async marcasDoBloco(id) {
      win.eval('INDICE = ' + nos.find(([, nome]) => nome === id)[0] + '; renderPergunta();');
      await espera(250);
      return JSON.parse(win.eval(
        "JSON.stringify(Array.from(document.querySelectorAll('[data-marco]'))" +
        '.filter((e) => e.checked).map((e) => ({ marco: Number(e.dataset.marco), valor: e.value })))'));
    },
    /** As linhas da tabela de um bloco, como texto. */
    async linhasDaSecao(id) {
      win.eval('INDICE = ' + nos.find(([, nome]) => nome === id)[0] + '; renderPergunta();');
      await espera(250);
      return JSON.parse(win.eval(
        "JSON.stringify(Array.from(document.querySelectorAll('#pergunta table tbody tr'))" +
        ".map((tr) => tr.textContent.replace(/\\s+/g, ' ').trim()))"));
    },
    /** A lista de dimensões do PO — desenhada pelo caminho normal (o nó força a leitura). */
    async dimensoesDoPlano() {
      win.eval('DIMENSOES_DO_PLANO = null;');
      if (!(await irPara('dimensoes-de-observacao'))) return null;
      await espera(300);
      return JSON.parse(win.eval('JSON.stringify({lista:(DIMENSOES_DO_PLANO&&DIMENSOES_DO_PLANO.lista)||null, deOnde:(DIMENSOES_DO_PLANO||{}).deOnde, carimbo:(DIMENSOES_DO_PLANO||{}).carimbo})'));
    },
    fechar() { dom.window.close(); },
  };
}

principal().catch((erro) => {
  console.error('FALHOU — a prova não correu: ' + (erro && erro.stack ? erro.stack : erro));
  process.exit(1);
});

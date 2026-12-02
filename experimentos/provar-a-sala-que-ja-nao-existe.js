#!/usr/bin/env node
'use strict';

/**
 * provar-a-sala-que-ja-nao-existe.js — o plano do retrato declara uma sala que a escola recriada
 * não tem, e a tela tem de o dizer em vez de mandar revalidar o impossível (02/12/2026).
 *
 * O QUE A PESQUISADORA VIU, na letra: «O retrato físico mais recente é de 2/12/2026 — isso aqui tá
 * como código, tá? Tá aparecendo assim, ó, 2026-12-02T08:22. Isso não pode ser assim.» E, sobre o
 * plano que a lista mostrava: «Se esse plano de ensino é do piano, agora eu tenho outra sala. […]
 * Eu não sei por que que tá aqui do piano.» E, sobre o gesto: «eu vou na opção ajustar […] ele tá
 * travado […] tem a opção 9, que ela tá vazia».
 *
 * AS TRÊS COISAS SÃO UM CASO SÓ, e ele nasce de um facto que a documentação não contava: o
 * `Recriar` devolve os **documentos** enviados (`tools/restaurar-retrato.js`) e **não** devolve o
 * cadastro das salas — que vive no KV, e o expurgo apaga. O plano restaurado continua a declarar
 * «Piano»; a escola nova tem «Cortina branca». A lista dizia «precisa de revisão — revalide ESTE
 * plano PRIMEIRO» sobre uma cadeia que já não existe, o Ajustar abria sem turma válida (o fecho
 * travado), e o parâmetro de medição ficava vazio — porque as opções dele são o conteúdo do nível
 * da sala, e não havia sala.
 *
 * O QUE SE MEDE AQUI, e em três camadas:
 *
 *   A. O NÚCLEO — a cascata (`porta.revalidacaoPendente`). Com a sala declarada fora do cadastro,
 *      o motivo nomeia a sala e NÃO manda revalidar; com a sala no cadastro, o motivo do retrato
 *      aparece com a data EM PORTUGUÊS e sem ISO nenhum.
 *   B. A LISTAGEM — a linha diz «sem sala» e a caixa da Turma diz qual era e que já não existe.
 *   C. A PORTA, em jsdom, com o envelope REAL do caso — o Ajustar abre o registo, o campo nomeia
 *      «Piano» e oferece «Cortina branca», e escolhendo a sala os parâmetros de medição enchem.
 *
 * SEM REDE: o núcleo corre sobre o armazenamento em memória, a listagem sobre um KV falso, e a
 * porta é servida por um `http.createServer` local (a regra da bancada).
 *
 *   node experimentos/provar-a-sala-que-ja-nao-existe.js
 */

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const porta = require(path.join(RAIZ, 'motor/nucleo/porta.js'));
const { criarMemoria } = require(path.join(RAIZ, 'motor/nucleo/armazenamento.js'));

let provas = 0;
let falhas = 0;
function provar(titulo, condicao, detalhe) {
  provas += 1;
  if (condicao) { console.log('  ok    ' + titulo); return; }
  falhas += 1;
  console.log('  FALHA ' + titulo + (detalhe === undefined ? '' : ' → ' + JSON.stringify(detalhe)));
}

const ISO = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

/* ── O CASO REAL, copiado dos envelopes da `breu` a 02/12/2026 ────────────────────────────────
 *
 * A cópia é de propósito: uma prova que lê `escola/breu/envelopes/` fica vermelha no dia em que a
 * escola for expurgada outra vez — e o defeito que ela mede não tem nada a ver com a escola
 * existir. Os valores são os do acervo, sem invenção: a turma «Piano», os dois marcos, o
 * parâmetro com os três exercícios marcados no objetivo 1. */
const CARIMBO = 'plano-20261126-1547';
const CARIMBO_ANTERIOR = 'plano-20261125-0627';
const PO = 'po-20261126-1548';
const MARÇOS = ['transferir o peso entre os pés sem perder o alinhamento', 'Teste criar a aula 2'];
const PARAMETRO = [{ marco: 1, marcados: ['Battement jeté', 'Battement tendu', 'Plié', 'Relevé'] }];
const SALA_QUE_SUMIU = 'Piano';
const SALA_DE_HOJE = 'Cortina branca';

const r = (valor) => ({ valor, origem: 'perguntado', respondente: 'professor', nota: null });
const planoEnvelope = (id, turma, geradoEm, ajusteDe) => ({
  id,
  envelope: '1.2.0',
  contexto: { escola: 'breu', professor: 'demi-plie', ciclo: '01', modalidade: 'Balé clássico', turma },
  gerado_em: geradoEm,
  ...(ajusteDe ? { ajuste_de: ajusteDe } : {}),
  respostas: {
    'contexto-escola': r('breu'),
    'contexto-professor': r('demi-plie'),
    'contexto-turma': r(turma),
    'objetivo-geral': r('consolidar o alinhamento e a transferência de peso'),
    'marcos-por-aula': r(MARÇOS),
    'aula-1-parametro': r(PARAMETRO),
    'estrutura-de-cada-aula': r([{ marco: 1, marcados: ['Solo', 'Barra'] }]),
    repertorio: r(['Battement tendu', 'Plié', 'Relevé', 'Battement jeté']),
  },
});
const poEnvelope = (id, planoId, geradoEm) => ({
  id,
  envelope: '1.2.0',
  contexto: { escola: 'breu', professor: 'demi-plie', ciclo: '01', turma: SALA_QUE_SUMIU },
  gerado_em: geradoEm,
  respostas: { sujeitos: r(['Vavá']), 'plano-de-ensino': r([planoId]) },
});
const anamneseEnvelope = (id, aluna, geradoEm, ajusteDe) => ({
  id,
  envelope: '1.2.0',
  contexto: { escola: 'breu', professor: 'demi-plie', aluna },
  gerado_em: geradoEm,
  ...(ajusteDe ? { ajuste_de: ajusteDe } : {}),
  respostas: { sujeitos: r([aluna]) },
});

/** O relatório mínimo que o `gravarEnvelope` exige — o mesmo formato do motor. */
const relatorioDe = (id) => ({
  id,
  estado: 'Input_anamnese_construida',
  contagem: { respondidos: 0, obrigatorios: 0 },
  elos: [], paradas: [], idsDesconhecidos: [],
  validacao: { resultado: 'aceite', contrato: 'prova' },
  errosDoDocumento: [], linhas: [],
});

/** O acervo do caso: um plano velho, o vigente, o PO que o observa e a anamnese de hoje. */
async function acervoDoCaso() {
  const arm = criarMemoria();
  const docs = [
    anamneseEnvelope('anamnese-20261123-1055', 'Vavá', '2026-11-23T10:55'),
    anamneseEnvelope('anamnese-20261202-0822', 'Vavá', '2026-12-02T08:22', 'anamnese-20261123-1055'),
    planoEnvelope(CARIMBO_ANTERIOR, SALA_QUE_SUMIU, '2026-11-25T06:27'),
    planoEnvelope(CARIMBO, SALA_QUE_SUMIU, '2026-11-26T15:47', CARIMBO_ANTERIOR),
    poEnvelope(PO, CARIMBO, '2026-11-26T15:48'),
  ];
  for (const d of docs) await porta.gravarEnvelope(arm, d, relatorioDe(d.id));
  return arm;
}

const salasDeHoje = () => [{ id: 'cortina-branca', nome: SALA_DE_HOJE, professor: 'demi-plie' }];

/* ============================================================================================
 * A. O NÚCLEO — a cascata
 * ========================================================================================== */
async function parteDoNucleo() {
  console.log('\nA · A CASCATA — o que fazer com o plano cuja sala não existe');

  {
    const arm = await acervoDoCaso();
    const r1 = await porta.revalidacaoPendente(arm, null, [], [], salasDeHoje());
    const doPlano = r1.pendentes.get(CARIMBO);
    const doPo = r1.pendentes.get(PO);

    provar('o plano continua na cascata — ele não desaparece do radar',
      Boolean(doPlano), [...r1.pendentes.keys()]);
    provar('…e o motivo NOMEIA a sala «Piano»', /Piano/.test((doPlano || {}).motivo || ''),
      (doPlano || {}).motivo);
    provar('…e NÃO manda revalidar o que não tem sala',
      !/retrato físico mais recente/i.test((doPlano || {}).motivo || ''), (doPlano || {}).motivo);
    provar('…e diz o gesto: escolher a sala que vale hoje',
      /sala que vale hoje/i.test((doPlano || {}).motivo || ''), (doPlano || {}).motivo);
    provar('o plano órfão declara `sala.sumiu` — o dado que a tela lê',
      Boolean(doPlano && doPlano.sala && doPlano.sala.sumiu), doPlano && doPlano.sala);

    provar('o PO que o observa também é marcado', Boolean(doPo), [...r1.pendentes.keys()]);
    provar('…e o motivo dele põe o PLANO primeiro, como a ordem manda',
      /plano de ensino que este Plano de Observação observa/.test((doPo || {}).motivo || ''),
      (doPo || {}).motivo);
    provar('…e não acusa a anamnese de hoje como se o PO tivesse onde ser revalidado',
      !/anamnese de Vavá/i.test((doPo || {}).motivo || ''), (doPo || {}).motivo);

    const todos = [...r1.pendentes.values()].map((p2) => p2.motivo || '').join(' ');
    provar('NENHUM motivo da cascata traz data em ISO', !ISO.test(todos), todos.slice(0, 200));
  }

  {
    /* A SALA EXISTE: aí sim o motivo do retrato, e a data tem de se ler. É o outro lado do mesmo
     * caso — e é a prova da correcção da data (02/12/2026). */
    const arm = await acervoDoCaso();
    const r2 = await porta.revalidacaoPendente(arm, null, [], [], [{ id: 'piano', nome: SALA_QUE_SUMIU }]);
    const doPlano = r2.pendentes.get(CARIMBO);
    provar('com a sala no cadastro, o plano recebe o motivo do retrato físico',
      /retrato físico mais recente/i.test((doPlano || {}).motivo || ''), (doPlano || {}).motivo);
    provar('…e a data escreve-se em português («02/12/2026 às 08:22»)',
      /02\/12\/2026 às 08:22/.test((doPlano || {}).motivo || ''), (doPlano || {}).motivo);
    provar('…e não em ISO', !ISO.test((doPlano || {}).motivo || ''), (doPlano || {}).motivo);
    provar('…e o PO nomeia a anamnese com a data em português',
      /02\/12\/2026/.test((r2.pendentes.get(PO) || {}).motivo || '')
      && !ISO.test((r2.pendentes.get(PO) || {}).motivo || ''),
      (r2.pendentes.get(PO) || {}).motivo);
  }

  {
    /* SEM SALAS LIDAS NÃO SE AFIRMA NADA — a mesma cautela do `sem vigenteDe`. */
    const arm = await acervoDoCaso();
    const r3 = await porta.revalidacaoPendente(arm, null, [], []);
    const doPlano = r3.pendentes.get(CARIMBO);
    provar('sem salas lidas, o plano cai no motivo de sempre (não se inventa «sem sala»)',
      /retrato físico mais recente/i.test((doPlano || {}).motivo || '') && !doPlano.sala,
      (doPlano || {}).motivo);
  }

  {
    /* O ESTADO DA LISTAGEM — a mesma regra, derivada uma vez para a linha. */
    const arm = await acervoDoCaso();
    const estados = await porta.estadosDosPlanos(arm, { salas: salasDeHoje() });
    provar('o estado do plano diz `semSala` e guarda o nome que ele declara',
      estados[CARIMBO] && estados[CARIMBO].semSala === true
      && estados[CARIMBO].salaDe === SALA_QUE_SUMIU, estados[CARIMBO] && {
        semSala: estados[CARIMBO].semSala, salaDe: estados[CARIMBO].salaDe });
    const semSalas = await porta.estadosDosPlanos(arm, {});
    provar('…e sem salas lidas NÃO diz — a ausência de leitura não é prova',
      !(semSalas[CARIMBO] && semSalas[CARIMBO].semSala), semSalas[CARIMBO]);
  }
}

/* ============================================================================================
 * B. A LISTAGEM — a linha do plano e a do PO
 * ========================================================================================== */
function kvDeMentira(inicial) {
  const dados = new Map(Object.entries(inicial || {}));
  return {
    async get(chave) { return dados.has(chave) ? dados.get(chave) : null; },
    async put(chave, valor) { dados.set(chave, String(valor)); },
    async delete(chave) { dados.delete(chave); },
    async list(op) {
      const prefixo = (op && op.prefix) || '';
      return { keys: [...dados.keys()].filter((k) => k.startsWith(prefixo)).map((name) => ({ name })),
        list_complete: true };
    },
    _dados: dados,
  };
}

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json',
};
function assetsDe(dir) {
  return {
    async fetch(pedido) {
      const url = pedido instanceof URL ? pedido : new URL(pedido.url);
      let p = path.join(dir, url.pathname);
      if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
      if (!fs.existsSync(p)) return new Response('nao', { status: 404 });
      return new Response(fs.readFileSync(p), { status: 200,
        headers: { 'Content-Type': TIPOS[path.extname(p)] || 'application/octet-stream' } });
    },
  };
}

/** Os cartões da listagem, e os pedaços que interessam. */
function pedacos(html) {
  const cartoes = [...html.matchAll(/<li class="trio-plano"[\s\S]*?<\/li>/g)].map((m) => m[0]);
  const selos = (c) => [...c.matchAll(/<span class="selo ([^"]*)"[^>]*>([^<]*)<\/span>/g)]
    .map((m) => m[2].trim());
  const texto = (c) => c.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ').trim();
  const titulos = (c) => [...c.matchAll(/title="([^"]*)"/g)].map((m) => m[1].replace(/&quot;/g, '"'));
  return { cartoes, selos, texto, titulos };
}

async function parteDaListagem() {
  console.log('\nB · A LISTAGEM — o que a linha diz');

  const lib = require(path.join(RAIZ, 'experimentos/lib-pacote.js'));
  const montada = lib.publicacaoDeUmaEscolaComCiclo();
  if (!montada) {
    console.log('  NÃO FEITO — nenhuma publicação para servir (gere um ciclo com tools/gerar-ciclo.sh)');
    return;
  }
  const producao = require(path.join(RAIZ, 'motor/servidor/producao.js'));
  const ESCOLA = montada.escola;
  const arm = producao.__armazenamento;
  const env = {
    ESCOLA_SLUG: ESCOLA, ESCOLA_HABILITADA: 'sim', SENHA_ADMIN: 's', SENHA_PROFESSOR: 'p',
    PROFESSOR_NOME: 'Demi Plié',
    PADD_KV: kvDeMentira({
      ['bastidores/' + ESCOLA + '/curadorias']: JSON.stringify([{
        id: 'demi-plie-bale-classico-piano', professor: 'demi-plie', modalidade: 'Balé clássico',
        tradicao: 'francesa', turmas: [SALA_QUE_SUMIU], alunas: ['Vavá'],
      }]),
      ['bastidores/' + ESCOLA + '/turmas']: JSON.stringify(salasDeHoje()),
    }),
    ASSETS: assetsDe(montada.dir),
  };
  /* OS ENVELOPES DO CASO, no MESMO armazenamento que a ponte usa. */
  const acervo = arm(env);
  const docs = [
    anamneseEnvelope('anamnese-20261123-1055', 'Vavá', '2026-11-23T10:55'),
    anamneseEnvelope('anamnese-20261202-0822', 'Vavá', '2026-12-02T08:22', 'anamnese-20261123-1055'),
    planoEnvelope(CARIMBO, SALA_QUE_SUMIU, '2026-11-26T15:47'),
    poEnvelope(PO, CARIMBO, '2026-11-26T15:48'),
  ];
  for (const d of docs) await porta.gravarEnvelope(acervo, d, relatorioDe(d.id));

  const pedir = async (caminho) => {
    const resp = await producao.fetch(new Request('https://' + ESCOLA + '.tmenegaz77.workers.dev' + caminho), env);
    return { status: resp.status, html: await resp.text() };
  };

  const dosPlanos = await pedir('/area-do-professor/plano-de-ensino/');
  provar('a lista do plano de ensino responde 200', dosPlanos.status === 200, dosPlanos.status);
  {
    const p = pedacos(dosPlanos.html);
    const linha = p.cartoes[0] || '';
    provar('a linha leva o selo «sem sala»', p.selos(linha).indexOf('sem sala') !== -1, p.selos(linha));
    provar('…e a caixa da Turma nomeia a sala e diz que já não existe',
      /Piano \(já não existe\)/.test(p.texto(linha)), p.texto(linha).slice(0, 200));
    provar('…e explica em prosa, sem inventar a causa (o cadastro já não tem a sala)',
      /o cadastro desta escola já\s+não a tem/.test(p.texto(linha))
      && /se a escola foi recriada/i.test(p.texto(linha)), p.texto(linha).slice(0, 400));
    provar('…e NÃO manda revalidar o retrato físico',
      !/retrato físico mais recente/i.test(p.texto(linha)), p.texto(linha).slice(0, 300));
    provar('o gesto «Ajustar» continua, e diz que a sala é que já não existe',
      p.titulos(linha).some((t) => /já não existe nesta escola/.test(t)), p.titulos(linha));
    provar('nenhuma data em ISO sai na página', !ISO.test(dosPlanos.html),
      (dosPlanos.html.match(ISO) || [])[0]);
  }

  const dosPos = await pedir('/area-do-professor/plano-de-observacao/');
  provar('a lista do PO responde 200', dosPos.status === 200, dosPos.status);
  {
    const p = pedacos(dosPos.html);
    const linha = p.cartoes[0] || '';
    provar('a linha do PO também leva «sem sala»', p.selos(linha).indexOf('sem sala') !== -1,
      p.selos(linha));
    provar('…e o motivo põe o plano de ensino à frente', /plano de ensino que este/.test(p.texto(linha)),
      p.texto(linha).slice(0, 300));
    provar('…e continua sem nenhuma data em ISO', !ISO.test(dosPos.html),
      (dosPos.html.match(ISO) || [])[0]);
  }
}

/* ============================================================================================
 * C. A PORTA — o Ajustar abre, e os parâmetros enchem quando a sala é escolhida
 * ========================================================================================== */
async function parteDaPorta() {
  console.log('\nC · A PORTA — o Ajustar conduzível, com o envelope do caso');

  let JSDOM;
  let VirtualConsole;
  try {
    ({ JSDOM, VirtualConsole } = require('jsdom'));
  } catch (erro) {
    console.log('  NÃO FEITO — jsdom ausente (npm install --no-save jsdom)');
    return;
  }
  const PAGINA_FONTE = path.join(RAIZ, 'porta/index.html');
  const CONTEUDO = path.join(RAIZ, 'porta/plano/conteudo/plano.json');
  const MARKDOWN = path.join(RAIZ, 'porta/assets/markdown.js');
  const NAV = path.join(RAIZ, 'tools/templates/nav.js');

  const TERMOS = [
    { id: 'battement-tendu', termo: 'Battement tendu' },
    { id: 'plie', termo: 'Plié' }, { id: 'releve', termo: 'Relevé' },
    { id: 'battement-jete', termo: 'Battement jeté' },
  ];
  const TURMAS = [{ id: 'cortina-branca', nome: SALA_DE_HOJE, professor: 'demi-plie',
    modalidade: 'bale-classico' }];
  const CURADORIA = [{ professor: 'demi-plie', modalidade: 'bale-classico', tradicao: 'francesa',
    turmas: [SALA_DE_HOJE], repertorio: ['Battement tendu', 'Plié', 'Relevé', 'Battement jeté'],
    elencos: { [SALA_DE_HOJE]: ['Vavá'] }, alunas: ['Vavá'] }];
  const RELACOES = { 'cortina-branca': ['battement-tendu', 'plie', 'releve', 'battement-jete'] };
  const PLANO = planoEnvelope(CARIMBO, SALA_QUE_SUMIU, '2026-11-26T15:47', CARIMBO_ANTERIOR);

  function apiDe(rota) {
    if (rota.startsWith('api/mapa')) {
      return { ok: true, ...porta.mapa(JSON.parse(fs.readFileSync(CONTEUDO, 'utf8'))) };
    }
    if (rota.startsWith('api/planos')) {
      return { ok: true, opcoes: [{ valor: CARIMBO, rotulo: 'consolidar o alinhamento',
        carimbo: CARIMBO, detalhe: 'api/envelope/' + CARIMBO, escola: 'breu', professor: 'demi-plie',
        ciclo: '01', turma: SALA_QUE_SUMIU }] };
    }
    if (rota === 'api/envelope/' + CARIMBO) return PLANO;
    if (rota.startsWith('api/bastidores/turma-conteudos')) return { ok: true, relacoes: RELACOES };
    if (rota.startsWith('api/bastidores/termos')) return { ok: true, termos: TERMOS };
    if (rota.startsWith('api/bastidores/turmas')) {
      return { ok: true, turmas: TURMAS, opcoes: TURMAS.map((t) => ({ valor: t.nome, rotulo: t.nome })) };
    }
    if (rota.startsWith('api/bastidores/curadoria-professor')) {
      return { ok: true, escola: 'breu', professor: 'demi-plie', curadorias: CURADORIA, rotulos: {} };
    }
    if (rota.startsWith('api/bastidores/')) return { ok: true };
    if (rota.startsWith('api/')) return { ok: true, opcoes: [], estados: {} };
    return null;
  }
  const MIME = { '.html': 'text/html;charset=utf-8', '.json': 'application/json;charset=utf-8',
    '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };
  let PORTA = 0;
  const PAGINA = () => `http://127.0.0.1:${PORTA}/plano-ensino/`;

  const servidor = http.createServer((req, res) => {
    const caminho = decodeURIComponent(new URL(req.url, PAGINA()).pathname).replace(/^\/+/, '');
    const envia = (corpo, tipo) => { res.writeHead(200, { 'Content-Type': tipo }); res.end(corpo); };
    const semPrefixo = caminho.replace(/^plano-ensino\//, '');
    if (semPrefixo.startsWith('api/')) {
      const dados = apiDe(semPrefixo);
      if (dados) return envia(JSON.stringify(dados), MIME['.json']);
    }
    if (caminho === 'plano-ensino/' || caminho === 'plano-ensino/index.html') {
      return envia(fs.readFileSync(PAGINA_FONTE), MIME['.html']);
    }
    if (caminho === 'plano-ensino/plano/conteudo/plano.json') {
      return envia(fs.readFileSync(CONTEUDO), MIME['.json']);
    }
    const nome = path.basename(caminho);
    const candidatos = [MARKDOWN, NAV].filter((c) => path.basename(c) === nome);
    if (/assets\//.test(caminho) && candidatos.length) {
      return envia(fs.readFileSync(candidatos[0]), MIME[path.extname(candidatos[0])] || 'text/plain');
    }
    /* A FOLHA E O RESTO: corpo vazio. A bancada não mede desenho, e um 404 de CSS enche o
     * console do jsdom de ruído que não diz nada sobre o produto. */
    if (/assets\//.test(caminho)) return envia('', 'text/css');
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('404 ' + caminho);
  });

  await new Promise((res) => servidor.listen(0, '127.0.0.1', res));
  PORTA = servidor.address().port;
  const espera = (win, ms = 400) => new Promise((res) => win.setTimeout(res, ms));

  try {
    const problemas = [];
    const vc = new VirtualConsole();
    vc.on('jsdomError', (e) => { if (!/Not implemented/.test(e.message)) problemas.push(e.message); });
    vc.on('error', (...a) => problemas.push(a.join(' ')));
    const query = '?fonte=plano&escola=breu&professor=demi-plie&ciclo=01&ajustar=' + CARIMBO;
    const dom = await JSDOM.fromURL(PAGINA() + query, {
      runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: vc,
      beforeParse(w) {
        w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {},
          addListener() {}, removeListener() {} });
        w.fetch = (u, i) => fetch(new URL(String(u), PAGINA()), i);
        w.confirm = () => true;
        w.alert = () => {};
      },
    });
    await new Promise((resolve) => {
      if (dom.window.document.readyState === 'complete') return resolve();
      const tecto = setTimeout(resolve, 15000);
      dom.window.addEventListener('load', () => { clearTimeout(tecto); resolve(); });
    });
    await espera(dom.window, 900);
    const win = dom.window;
    const doc = win.document;

    provar('o Ajustar abre o registo sem erro de script', problemas.length === 0, problemas.slice(0, 2));
    provar('…e é o registo pedido que está aberto (deriva do carimbo)',
      win.eval('DERIVANDO') === CARIMBO, win.eval('DERIVANDO'));
    provar('…e o formulário abre numa pergunta de verdade, e não numa moldura',
      win.eval('INDICE') >= 0 && /Objetivo/i.test((doc.querySelector('#pergunta') || {}).textContent || ''),
      win.eval('INDICE'));

    const sel = doc.querySelector('#ctx-turma');
    provar('o campo da turma existe', Boolean(sel));
    const opcoes = sel ? [...sel.options].map((o) => o.textContent.trim()) : [];
    provar('…e NOMEIA a sala que já não existe, em vez de mostrar só «— escolher —»',
      opcoes.some((t) => /^Piano — já não existe nesta escola$/.test(t)), opcoes);
    provar('…e oferece a sala que vale hoje', opcoes.indexOf(SALA_DE_HOJE) !== -1, opcoes);
    provar('…e o valor da sala que sumiu NÃO volta ao registo (não se grava o que não existe)',
      win.eval("JSON.stringify(RESPOSTAS.get('contexto-turma') || null)") === 'null',
      win.eval("JSON.stringify(RESPOSTAS.get('contexto-turma') || null)"));
    provar('…e o cabeçalho diz que falta a turma (o fecho está travado, e sabe porquê)',
      doc.getElementById('ctx-turma-campo')
      && doc.getElementById('ctx-turma-campo').classList.contains('falta'));

    /* O NÓ 9 — «parâmetro de medição». Antes de escolher a sala, não há opções, e a tela diz
     * porquê — nomeando «Piano». */
    await win.eval(`(async () => {
      const i = MAPA.nos.findIndex((n) => n.id === 'aula-1-parametro');
      if (i >= 0) irPara(i);
    })()`);
    await espera(win, 500);
    const antes = {
      caixas: doc.querySelectorAll('input[type=checkbox][data-marco]').length,
      texto: ((doc.querySelector('#pergunta') || {}).textContent || '').replace(/\s+/g, ' '),
    };
    provar('no parâmetro de medição, sem sala, não há caixas', antes.caixas === 0, antes.caixas);
    provar('…e a frase nomeia a sala «Piano» e o que fazer',
      /Piano/.test(antes.texto) && /sala que vale hoje/.test(antes.texto), antes.texto.slice(0, 200));

    /* ESCOLHER A SALA QUE VALE HOJE — o gesto que ela não conseguia dar. */
    const selo = doc.querySelector('#ctx-turma');
    selo.value = SALA_DE_HOJE;
    selo.dispatchEvent(new win.Event('change', { bubbles: true }));
    await espera(win, 800);

    provar('escolhida a sala, o registo fica com ela',
      win.eval("JSON.stringify(RESPOSTAS.get('contexto-turma'))") === JSON.stringify(SALA_DE_HOJE),
      win.eval("JSON.stringify(RESPOSTAS.get('contexto-turma'))"));
    provar('…e o aviso da sala que sumiu sai da tela',
      !/já não existe/.test((doc.querySelector('#ctx-turma-campo') || {}).textContent || ''),
      (doc.querySelector('#ctx-turma-campo') || {}).textContent);
    const depois = doc.querySelectorAll('input[type=checkbox][data-marco]').length;
    provar('…e os parâmetros de medição enchem (o conteúdo do nível da sala nova)',
      depois > 0, depois);
    provar('…e as marcas gravadas no plano aparecem nas caixas da sala nova',
      [...doc.querySelectorAll('input[type=checkbox][data-marco]')]
        .filter((c) => c.checked).map((c) => c.value).filter((v) => v === 'Battement jeté').length === 1,
      [...doc.querySelectorAll('input[type=checkbox][data-marco]')].filter((c) => c.checked)
        .map((c) => c.value));

    win.close();
  } finally {
    servidor.close();
  }
}

(async () => {
  await parteDoNucleo();
  await parteDaListagem();
  await parteDaPorta();
  console.log('\n' + (falhas === 0
    ? 'TUDO CERTO — ' + provas + ' asserções: o documento que declara uma sala que a escola recriada '
      + 'não trouxe é nomeado como tal (na cascata e na lista), a data se lê em português, e o '
      + 'Ajustar conduz até os parâmetros de medição da sala que vale hoje.'
    : 'FALHARAM ' + falhas + ' de ' + provas + ' asserções.'));
  process.exit(falhas === 0 ? 0 : 1);
})().catch((erro) => {
  console.error('\nA PROVA REBENTOU:', erro && erro.stack ? erro.stack : erro);
  process.exit(1);
});

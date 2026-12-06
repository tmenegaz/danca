#!/usr/bin/env node
'use strict';

/*
 * provar-o-fecho-que-nao-chegava-a-tela.js — a segunda passagem que ninguém pedia (03/12/2026).
 *
 * O QUE ELA FEZ, e o que a tela respondeu. «Eu fui em estilo e criei no os braços. E aí vim
 * atualizar [as turmas atribuídas]» — e recebeu:
 *
 *   «esta invocação do Worker já gastou 25 dos 50 subpedidos permitidos, e o passo seguinte precisa
 *    de 27. Este passo não foi escrito — o que veio antes dele está gravado. […] · as fontes do ciclo
 *    não ficaram prontas.»
 *
 * O QUE ESTAVA POR BAIXO, medido no log da cadeia da `breu` (`/api/bastidores/cadeia`, entrada de
 * 17:33:57Z): o elo do plano e o do PO foram derivados, o escritor recusou as fontes por orçamento,
 * o servidor **declarou** a segunda passagem — e a segunda passagem nunca partiu. Quatro defeitos
 * encadeados, cada um suficiente para matar o gesto:
 *
 *   A. A CONTA ERA UMA CONSTANTE. `fontesPrevistas = 7` foi escrita quando todo o ciclo tinha uma
 *      aula; a 21/11/2026 o ciclo passou a ter uma fonte e uma folha por aula, e um ciclo de cinco
 *      aulas tem DEZASSEIS. O escritor anunciava 18, lia o `.conf`, o perfil e o `-dados.json` —
 *      três subpedidos — e só então contava a sério: 27. Os 27 são o número real do ciclo da `breu`,
 *      e a prova mede-o contra o `DOCS` do manifesto verdadeiro.
 *   B. A GUARDA NÃO GUARDAVA. O `concluirPO` calculava `naoCabe`, escrevia a recusa em dois campos
 *      — e chamava o escritor na mesma logo abaixo. A recusa custava as mesmas leituras.
 *   C. A DECLARAÇÃO MORRIA UM NÍVEL ABAIXO. O `concluirPacote` devolve `fecharPacote`; o `executar`
 *      lê esse campo em cada alvo; no meio deles está o `porTurma`, que guardava o relatório e não
 *      copiava a declaração. O campo chegava a quem o lê como `undefined`.
 *   D. A TELA LIA «NÃO FECHOU» COMO «DEU ERRO». O `enviar` dos Bastidores só tratava a resposta
 *      dentro de `if (d.ok)`. A rota da cadeia responde `ok: false` sempre que a travessia não
 *      fecha — e é exactamente aí que o corpo traz o estado e a continuação. O `aoOk` não corria, o
 *      `pintarCadeia` (quem pede o fecho) não corria, e sobrava a frase do erro.
 *
 * O QUE SE PROVA AQUI, quatro secções e dois controlos negativos:
 *
 *   1. a conta segue o plano, e dá 27 no ciclo da `breu`;
 *   2. a recusa por orçamento NÃO chama o escritor (custa zero) e declara a segunda passagem;
 *   3. a cadeia deixou de perder a declaração no caminho até a resposta;
 *   4. a página dos Bastidores, a correr em jsdom, pede o fecho quando a resposta traz o estado da
 *      cadeia — e continua a tratar como erro a resposta que não traz nenhum.
 *
 * SEM REDE: o armazenamento é memória, o KV é um mapa, o `fetch` da página é de mentira.
 *
 *   node experimentos/provar-o-fecho-que-nao-chegava-a-tela.js
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');
const porta = require(path.join(RAIZ, 'motor/nucleo/porta.js'));
const { criarMemoria } = require(path.join(RAIZ, 'motor/nucleo/armazenamento.js'));
const { criarCadeia } = require(path.join(RAIZ, 'motor/servidor/cadeia.js'));
const bastidores = require(path.join(RAIZ, 'motor/servidor/bastidores.js'));
const { contarSubpedidos } = require(path.join(RAIZ, 'motor/servidor/subpedidos.js'));
const { criarConcluirPO } = require(path.join(RAIZ, 'motor/servidor/concluir-po.js'));
const { criarEscritorDeCiclo } = require(path.join(RAIZ, 'motor/servidor/escrever-ciclo.js'));
const { fontesDoCicloProntas } = require(path.join(RAIZ, 'motor/servidor/geracao.js'));

const ler = (p) => JSON.parse(fs.readFileSync(path.join(RAIZ, 'porta', p), 'utf8'));

let provas = 0;
let falhas = 0;
function provar(titulo, condicao, detalhe) {
  provas += 1;
  if (condicao) { console.log('  ok    ' + titulo); return; }
  falhas += 1;
  console.log('  FALHOU ' + titulo + (detalhe === undefined ? '' : ' → ' + JSON.stringify(detalhe)));
}

const ESCOLA = 'prova';
const TURMA = 'Cortina branca';
const QUANDO = '2026-12-03T14:33';
const PLANO = 'plano-20261203-1400';
const PO = 'po-20261203-1410';
const r = (valor) => ({ valor, origem: 'perguntado', respondente: 'professor', nota: null });

/* --------------------------------------------------------------------------------------
 * 1. A CONTA — o número segue o plano, e o plano da `breu` diz 27.
 * ------------------------------------------------------------------------------------ */
async function principal() {
console.log('1. A conta das fontes deixou de ser uma constante');

/** Um plano com `n` aulas declaradas — a forma que o calendário grava. */
function planoComAulas(n) {
  const respostas = {};
  for (let i = 1; i <= n; i++) {
    respostas['aula-' + i + '-sequencia'] = r([{ Bloco: 'Barra', 'Objetivo específico': String(i) }]);
  }
  return { id: PLANO, contexto: { escola: ESCOLA }, respostas };
}

{
  const escritor = criarEscritorDeCiclo({
    token: 'x', dono: 'dono', repo: 'repo', ref: 'main', senhaCripto: null,
    fetchImpl: async () => ({ ok: true, json: async () => ({}) }),
  });
  provar('o escritor publica a conta do plano', typeof escritor.previsaoDe === 'function');

  const custo = (n) => (typeof escritor.previsaoDe === 'function'
    ? escritor.previsaoDe(planoComAulas(n)) : null);
  provar('uma aula custa 18 — o número de sempre', custo(1) === 18, custo(1));
  provar('duas aulas custam 20', custo(2) === 20, custo(2));
  provar('cinco aulas custam 26', custo(5) === 26, custo(5));
  provar('…e o `-po.md`, que viaja no mesmo lote, faz 27',
    custo(5) + 1 === 27, custo(5) + 1);
  provar('o piso (sem plano nenhum) continua a ser o de uma aula',
    escritor.previsao() === 18, escritor.previsao());

  /* A PROVA NÃO-CIRCULAR: 27 é o número do CICLO DA `BREU`, e quem o diz é o manifesto dele.
   * A conta acima é contada a partir do plano; aqui conta-se a partir do `DOCS` verdadeiro. */
  const conf = fs.readFileSync(path.join(RAIZ,
    'professores/demi-plie/ciclos/ciclo-01-breu-cortina-branca-bale-classico.conf'), 'utf8');
  const docs = (/^DOCS="([^"]*)"/m.exec(conf) || [, ''])[1].trim().split(/\s+/).filter(Boolean);
  const aulas = docs.map((d) => (/^aula-(\d+)$/.exec(d) || [])[1]).filter(Boolean);
  const capturas = docs.map((d) => (/^captura-aula-(\d+)$/.exec(d) || [])[1]).filter(Boolean);
  /* AS CONTAS SÃO DERIVADAS DO MANIFESTO, e não fixas (06/12/2026).
   *
   * O QUE ESTAVA, e o defeito que era. Esta secção exigia `=== 5` aulas, `=== 5` folhas,
   * `=== 16` fontes e `=== 27` chamadas. Era o retrato do ciclo da `breu` no dia em que foi
   * escrito — com CINCO aulas. A 06/12 o manifesto declara **seis**, e a prova reprovou três
   * asserções sem que nada estivesse errado: o ciclo cresceu, que é o que um ciclo faz.
   *
   * É a mesma família de `provar-formulario-da-aula`, no mesmo dia, e a correcção é a mesma
   * ideia: medir a RELAÇÃO em vez do número. O que a prova quer dizer é «uma folha por aula», «o
   * total é o das fontes por aula mais as seis fixas», e «o escritor anuncia o que o manifesto
   * pede» — e nenhuma dessas três frases depende de o ciclo ter cinco, seis ou vinte aulas.
   *
   * O que se perde com isto: nada. Um defeito na conta (a constante `fontesPrevistas = 7`, que
   * este ficheiro existe para impedir) continua a reprovar — é isso que a §B mede, e mede-o com
   * um número que ela própria constrói. */
  const n = aulas.length;
  provar('o manifesto da `breu` declara aulas', n > 0, aulas);
  provar('…e uma folha por aula', capturas.length === n, { aulas: n, folhas: capturas.length });
  const fixas = 2 /* referências, harmonização */ + 1 /* dados */
    + 2 /* notação, glossário */ + 1 /* -po.md */;
  const contadas = n + capturas.length + fixas;
  provar('…e as fontes do ciclo são as das aulas mais as seis fixas',
    contadas === 2 * n + fixas, { contadas, esperado: 2 * n + fixas });
  provar('…e o escritor anuncia exactamente essas, mais o `-po.md`',
    custo(n) + 1 === contadas + 11, { anunciado: custo(n) + 1, derivado: contadas + 11, n });
}

/* --------------------------------------------------------------------------------------
 * 2. A GUARDA — a recusa não chama o escritor, e declara a segunda passagem.
 * ------------------------------------------------------------------------------------ */
console.log('2. A recusa por orçamento deixou de gastar as leituras que ela proíbe');

/* O PLANO EXISTE (é o que faz a conta ser a do plano, e não a do piso): o envelope do PO aponta
 * para ele, e a `porta` verdadeira lê-o da memória. Sem plano, o `concluirPO` cai no piso de uma
 * aula — e é exactamente esse o controlo negativo do fim desta secção. */
const PORTA_SEM_ENVELOPES = {
  lerEnvelope: async () => null,
  nomesDeEnvelopes: async () => [],
  lerArquivo: async () => null,
  turmaDoEnvelope: () => null,
};

/**
 * Corre o `concluirPO` com um escritor de mentira. `usados` é o que a invocação já gastou, e
 * `previsaoDe` é o que o escritor dirá que precisa — os dois números do caso real são 25 e 26
 * (mais o `-po.md`, 27).
 */
async function correrConcluirPO({ usados, previsaoDe, comPrevisaoDe = true, escritorDevolve }) {
  const visto = { escritor: 0, disparou: 0 };
  const orcamento = contarSubpedidos(async () => ({ ok: true }), 50);
  orcamento.subpedidos.usados = usados;
  const escritor = async () => { visto.escritor += 1; return escritorDevolve(); };
  escritor.orcamento = () => orcamento.subpedidos;
  if (comPrevisaoDe) escritor.previsaoDe = () => previsaoDe;
  escritor.previsao = () => 18;
  const armazenamento = criarMemoria();
  await porta.gravarEnvelope(armazenamento, planoFixture(PLANO), relatorioDe(PLANO));
  const concluir = criarConcluirPO({
    armazenamento, porta: comPrevisaoDe ? porta : PORTA_SEM_ENVELOPES,
    escreverPO: async () => ({ ok: true }),
    escreverCiclo: escritor,
    disparar: async () => { visto.disparou += 1; return { ok: true }; },
    geracao: null,
    fontesDoCicloProntas,
    linhaDeBaseDaTurma: async () => null,
    anamnesesDaTurma: async () => [],
    conteudoPO: ler('po/conteudo/po.json'),
  });
  const saida = await concluir(
    { id: PO, respostas: { 'plano-de-ensino': r(PLANO) } },
    { escola: ESCOLA, professor: 'demi-plie', ciclo: '01', turma: TURMA });
  return { saida, visto, orcamento };
}

{
  const recusa = await correrConcluirPO({
    usados: 25, previsaoDe: 26,
    escritorDevolve: () => ({ conf: { ok: true }, escritas: [{ ok: true, caminho: 'x' }], puladas: [] }),
  });
  provar('com 25 gastos e 27 precisos, o escritor NÃO é chamado',
    recusa.visto.escritor === 0, { chamou: recusa.visto.escritor });
  provar('…e o disparo também não é tentado', recusa.visto.disparou === 0, recusa.visto.disparou);
  provar('…e nenhum subpedido foi gasto pela recusa',
    recusa.orcamento.subpedidos.usados === 25, recusa.orcamento.subpedidos.usados);
  provar('…e a frase que a tela lê tem os números do caso (25 e 27)',
    /gastou 25 dos 50/.test(String(recusa.saida.ciclo.erro || ''))
    && /precisa de 27/.test(String(recusa.saida.ciclo.erro || '')), recusa.saida.ciclo.erro);
  provar('…e o servidor declara a segunda passagem', Boolean(recusa.saida.fecharPacote),
    recusa.saida.fecharPacote);
  provar('…nomeando a turma', ((recusa.saida.fecharPacote || {}).turmas || [])[0] === TURMA,
    recusa.saida.fecharPacote);

  /* CONTROLO NEGATIVO 1: com folga, o escritor é chamado — a guarda não virou um muro. */
  const cabe = await correrConcluirPO({
    usados: 5, previsaoDe: 26,
    escritorDevolve: () => ({ conf: { ok: true }, escritas: [{ ok: true, caminho: 'x' }], puladas: [] }),
  });
  provar('com folga (5 gastos, 27 precisos), o escritor corre normalmente',
    cabe.visto.escritor === 1, { chamou: cabe.visto.escritor });
  provar('…e nenhuma segunda passagem é pedida', !cabe.saida.fecharPacote, cabe.saida.fecharPacote);

  /* CONTROLO NEGATIVO 2: um escritor antigo, sem `previsaoDe`, cai no piso e é chamado — a
   * correção não pode transformar em recusa o que antes corria. */
  const antigo = await correrConcluirPO({
    usados: 5, previsaoDe: 26, comPrevisaoDe: false,
    escritorDevolve: () => ({ conf: { ok: true }, escritas: [{ ok: true, caminho: 'x' }], puladas: [] }),
  });
  provar('um escritor sem `previsaoDe` continua a correr (o piso de uma aula)',
    antigo.visto.escritor === 1, { chamou: antigo.visto.escritor });
}

/* --------------------------------------------------------------------------------------
 * 3. A CADEIA — a declaração atravessa o `porTurma` até à resposta.
 * ------------------------------------------------------------------------------------ */
console.log('3. A declaração do fecho deixou de morrer a meio da travessia');

function kvDeMentira(inicial) {
  const dados = new Map(Object.entries(inicial || {}));
  return {
    _dados: dados,
    async get(k) { return dados.has(k) ? dados.get(k) : null; },
    async put(k, v) { dados.set(k, v); return { ok: true }; },
    async delete(k) { dados.delete(k); },
    async list() { return { keys: [...dados.keys()].map((name) => ({ name })), list_complete: true }; },
  };
}

const elenco = () => ({
  id: 'elenco-a', nome: 'Elenco A', professor: 'demi-plie',
  alunas: ['Aluna A'], campos: [], carimbo: '20261203-1400',
  atualizada_em: '2026-12-03T14:00:00.000Z',
});
const curadoria = () => ({
  id: 'demi-plie-bale-classico-' + TURMA, professor: 'demi-plie', modalidade: 'Balé clássico',
  tradicao: 'RAD', turmas: [TURMA], linhaDeBase: 'elenco-a', alunas: ['Aluna A'],
});

function planoFixture(id) {
  return {
    id,
    contexto: { escola: ESCOLA, professor: 'demi-plie', ciclo: '01', turma: TURMA },
    respostas: {
      'objetivo-geral': r('consolidar o alinhamento'),
      'contexto-turma': r(TURMA),
      'contexto-duracao': r([{ numero: 60, unidade: 'minuto' }]),
      'marcos-por-aula': r(['reconhecer o apoio', 'dobrar e esticar']),
      'estrutura-de-cada-aula': r([{ marco: 1, marcados: ['Barra', 'Centro'] }]),
      'aula-1-parametro': r([{ marco: 1, marcados: ['Battement tendu'] }]),
      'aula-1-sequencia': r([{ Bloco: 'Barra', 'Objetivo específico': '1 — reconhecer o apoio',
        'Conteúdo do nível': 'Battement tendu', Tempos: '8', Compasso: '4/4' }]),
      'aula-2-sequencia': r([{ Bloco: 'Centro', 'Objetivo específico': '2 — dobrar e esticar',
        'Conteúdo do nível': 'Plié', Tempos: '8', Compasso: '4/4' }]),
      'distribuicao-de-volume': r({ unidade: 'percentual', linhas: [
        { Bloco: 'Barra', 'Proporção alvo': '50%', Justificativa: 'Apoio.' },
        { Bloco: 'Centro', 'Proporção alvo': '40%', Justificativa: 'Deslocamento.' },
        { Bloco: 'Musicalidade', 'Proporção alvo': '10%', Justificativa: 'Pulso e frase.' },
      ] }),
      'condicoes-preliminares': r('Sala com barra.'),
      'criterio-de-extensao': r('Estender em duas aulas.'),
      referencias: r('RAD (2015).'),
      'musicas-videos': r('Faixa em 4/4.'),
    },
    gerado_em: '2026-12-03T14:00',
  };
}

function poFixture(id, planoId) {
  return {
    id,
    contexto: { escola: ESCOLA, professor: 'demi-plie', ciclo: '01', turma: TURMA },
    respostas: {
      'plano-de-ensino': r(planoId),
      'sujeitos-da-observacao': r(['Aluna A']),
      'frequencia-de-registro': r('semanal'),
      'duracao-da-observacao': r([{ numero: 90, unidade: 'dia' }]),
      'recorte-do-que-se-observa': r('o apoio e a transferência de peso'),
      'condicao-de-registro': r('em vídeo'),
      'o-que-conta-como-evidencia': r('a aluna que corrige sem ser nomeada'),
      'criterio-de-parada': r('três aulas seguidas'),
      'calendario-de-observacao': r('dezembro'),
      'volume-de-observacao': r('duas aulas por semana'),
      referencias: r('RAD (2015).'),
    },
    gerado_em: '2026-12-03T14:10',
  };
}

function relatorioDe(id) {
  return {
    id, estado: 'Input_anamnese_construida',
    contagem: { respondidos: 0, obrigatorios: 0 },
    elos: [], paradas: [], idsDesconhecidos: [],
    validacao: { resultado: 'aceite', contrato: 'prova' },
    errosDoDocumento: [], linhas: [],
  };
}

async function semear(arm) {
  await porta.gravarEnvelope(arm, planoFixture(PLANO), relatorioDe(PLANO));
  await porta.gravarEnvelope(arm, poFixture(PO, PLANO), relatorioDe(PO));
}

/** A cadeia com um `concluirPO` de mentira — o que se mede é o CAMINHO, não a derivação. */
async function montarCadeia({ concluirDevolve }) {
  const kv = kvDeMentira({ ['bastidores/' + ESCOLA + '/curadorias']: JSON.stringify([curadoria()]) });
  const arm = criarMemoria();
  await semear(arm);
  const orcamento = contarSubpedidos(async () => ({ ok: true, json: async () => ({}) }), 50);
  const cadeia = criarCadeia({
    armazenamento: arm, porta,
    conteudo: ler('conteudo/anamnese.json'),
    conteudoPlano: ler('plano/conteudo/plano.json'),
    conteudoPO: ler('po/conteudo/po.json'),
    esquema: ler('envelope/elicitacao-schema.json'),
    carimbar: () => QUANDO,
    escreverPlano: async () => ({ ok: true }),
    escreverPO: async () => ({ ok: true }),
    escreverCiclo: async () => ({ ok: true }),
    disparar: async () => ({ ok: true }),
    geracao: null,
    concluirPO: async () => concluirDevolve(),
    lerCuradorias: async () => JSON.parse(kv._dados.get('bastidores/' + ESCOLA + '/curadorias')),
    lerTurmas: async () => [{ nome: TURMA }],
    lerLinhasDeBase: async () => [elenco()],
    linhaDeBaseDaTurma: async () => elenco(),
    kv, escola: ESCOLA,
    urlDaPorta: bastidores.urlDaPorta,
    orcamento: orcamento.subpedidos,
  });
  return cadeia;
}

const RECUSA_POR_ORCAMENTO = () => {
  const motivo = contarSubpedidos(async () => ({ ok: true }), 50).subpedidos.motivo(27);
  return {
    fonte: { ok: false, motivo: 'orcamento' },
    ciclo: { ok: false, motivo: 'orcamento', erro: motivo },
    disparo: { ok: false, naoDisparado: true, motivo: 'as fontes do ciclo não ficaram prontas',
      erro: motivo },
    /* É o que o `concluirPO` verdadeiro acrescenta desde 26/11/2026. */
    fecharPacote: { turmas: [TURMA], motivo },
  };
};

{
  const cadeia = await montarCadeia({
    concluirDevolve: () => Object.assign({}, RECUSA_POR_ORCAMENTO(), {
      /* Sem `fecharPacote` para a variante negativa: ver o controlo abaixo. */
    }),
  });
  const r = await cadeia.executar({ gatilho: 'atualizacao-pedida', turmas: [TURMA], forcar: true });
  provar('a travessia correu', r && r.alvos && r.alvos.length === 1, r && r.alvos && r.alvos.length);
  provar('…e o alvo carrega a declaração do fecho',
    Boolean(r.alvos[0].fecharPacote), r.alvos[0].fecharPacote);
  /* A LINHA QUE FALTAVA: o `executar` lê `alvo.fecharPacote`, e é ele que a resposta leva. */
  provar('…e a resposta leva-a no TOPO, que é onde a tela a procura',
    Boolean(r.fecharPacote), r.fecharPacote);
  provar('…com a turma certa', ((r.fecharPacote || {}).turmas || [])[0] === TURMA, r.fecharPacote);

  /* CONTROLO NEGATIVO: sem a declaração no `concluirPO`, nada é pedido — a prova não inventa
   * um campo que o servidor não escreveu. */
  const semDeclaracao = await montarCadeia({
    concluirDevolve: () => {
      const c = RECUSA_POR_ORCAMENTO();
      delete c.fecharPacote;
      return c;
    },
  });
  const r2 = await semDeclaracao.executar({ gatilho: 'atualizacao-pedida', turmas: [TURMA], forcar: true });
  provar('sem a declaração do `concluirPO`, a resposta não pede fecho nenhum',
    !r2.fecharPacote, r2.fecharPacote);
}

/* --------------------------------------------------------------------------------------
 * 4. A TELA — o estado da cadeia é um resultado, e o fecho é pedido a partir dele.
 * ------------------------------------------------------------------------------------ */
console.log('4. A página dos Bastidores pede o fecho quando a resposta traz o estado da cadeia');

const PROFESSORES = [{ slug: 'demi-plie', nome: 'Demi Plié' }];

async function correrAPagina(respostaDoGestoServidor, { comAoOk = true, recarregar = false } = {}) {
  let JSDOM, VirtualConsole;
  try { ({ JSDOM, VirtualConsole } = require('jsdom')); } catch (erro) { JSDOM = null; }
  if (!JSDOM) return null;

  const html = bastidores.paginaProducao('breu', {}, PROFESSORES, [], 'Demi Plié', 'demi-plie',
    [], [], {}, [], [], [], { professores: new Set(), turmas: new Set(), termos: new Set(), planos: 0 },
    null, null, [], new Set(), {}, [], null, [], []);

  const pedidos = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => {
    if (/Not implemented: navigation/.test(e.message)) { pedidos.push({ url: 'RECARREGOU' }); return; }
    if (!/Not implemented/.test(e.message)) pedidos.push({ erro: e.message });
  });

  const dom = new JSDOM(html.replace(/<script src="[^"]*"><\/script>/g, ''), {
    runScripts: 'dangerously', url: 'https://breu.pessoas.dev/bastidores/producao',
    pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {},
        addListener() {}, removeListener() {} });
      w.confirm = () => true;
      w.alert = () => {};
      w.fetch = (u, o) => {
        const url = String(u);
        pedidos.push({ url, metodo: (o && o.method) || 'GET', corpo: o && o.body });
        let corpo = { ok: true };
        if (url.indexOf('/atualizar-o-ciclo') !== -1) corpo = respostaDoGestoServidor();
        else if (url.indexOf('/cadeia-pacote') !== -1) corpo = { ok: true, cadeia: { executada: true, ok: true, faltam: [] } };
        return Promise.resolve({
          ok: true, status: 200,
          json: () => Promise.resolve(corpo), text: () => Promise.resolve(JSON.stringify(corpo)),
        });
      };
    },
  });
  const win = dom.window;
  const espera = (ms) => new Promise((res) => win.setTimeout(res, ms));
  await espera(300);
  /* O GESTO, chamado como o botão o chama: `enviar(rota, corpo, mensagem, recarregar, aoOk)`. */
  const aoOk = comAoOk
    ? function (d) {
      const res = win.alvoDoRecado && win.alvoDoRecado();
      if (res && d && d.cadeia) {
        win.pintarCadeia(d.cadeia, res, false, true, function () {});
      }
      return Promise.resolve();
    }
    : null;
  await win.enviar('/api/bastidores/atualizar-o-ciclo', { turma: TURMA },
    'a levar ao ciclo o que esta Turma declara hoje…', recarregar, aoOk);
  await espera(500);
  dom.window.close();
  return pedidos;
}

{
  const estado = () => ({
    executada: true, ok: false, completa: true,
    porOrcamento: true,
    recado: 'a cadeia avançou até «Plano de observação», e isso ficou gravado. Falta só Documentos gerados.',
    alvos: [{ turma: TURMA, ok: false, erro: 'orçamento', etapas: [
      { chave: 'vinculos', estado: 'feita' },
      { chave: 'plano-de-ensino', estado: 'feita' },
      { chave: 'plano-de-observacao', estado: 'feita' },
      { chave: 'pacote', estado: 'pendente' },
    ] }],
    faltam: [{ turma: TURMA, chave: 'pacote', rotulo: 'Documentos gerados',
      estado: 'pendente', falta: 'a geração não cabia neste pedido', href: null }],
  });
  const motivo = contarSubpedidos(async () => ({ ok: true }), 50).subpedidos.motivo(27);

  const pedidos = await correrAPagina(() => ({
    ok: false, cadeia: estado(), erro: motivo, fecharPacote: { turmas: [TURMA], motivo },
  }));
  if (pedidos === null) {
    console.log('  NÃO MEDIDO — jsdom não está instalado; a página não foi exercitada.');
    provas += 1; falhas += 1;
  } else {
    const pediu = pedidos.filter((p) => p.url && p.url.indexOf('/cadeia-pacote') !== -1);
    provar('a resposta com `ok:false` e estado de cadeia FAZ o pedido do fecho',
      pediu.length === 1, pedidos.map((p) => p.url));
    provar('…nomeando a turma',
      pediu.length === 1 && /Cortina branca/.test(String(pediu[0].corpo)),
      pediu[0] && pediu[0].corpo);
    provar('…e a página NÃO recarrega por cima da continuação',
      !pedidos.some((p) => p.url === 'RECARREGOU'), pedidos.map((p) => p.url));

    /* O CONTROLO NEGATIVO: uma recusa que não é da cadeia continua a ser uma recusa — nada de
     * pedir fecho sobre uma resposta que não descreve travessia nenhuma. */
    const recusa = await correrAPagina(() => ({ ok: false, erro: 'a turma «X» não existe' }));
    const pediuNaRecusa = recusa.filter((p) => p.url && p.url.indexOf('/cadeia-pacote') !== -1);
    provar('uma recusa SEM estado de cadeia não pede fecho nenhum',
      pediuNaRecusa.length === 0, recusa.map((p) => p.url));

    /* A RECARGA NÃO ATRAVESSA UMA CADEIA QUE NÃO FECHOU. Sem `aoOk` (o caso do formulário que só
     * quer gravar), o `recarregar` de antes levava a página por cima do `pintarCadeia` que ia
     * continuar a geração. */
    const semAoOk = await correrAPagina(
      () => ({ ok: false, cadeia: estado(), erro: motivo }), { comAoOk: false, recarregar: true });
    provar('com `recarregar` pedido, a página NÃO recarrega sobre uma cadeia por fechar',
      !semAoOk.some((p) => p.url === 'RECARREGOU'), semAoOk.map((p) => p.url));
  }
}

console.log('');
console.log(falhas
  ? 'FALHOU — ' + (provas - falhas) + '/' + provas + ' provas passaram'
  : 'TUDO CERTO — ' + provas + ' provas, 0 falha(s)');
process.exit(falhas ? 1 : 0);
}

principal().catch((erro) => {
  console.error('FALHOU — a prova não correu: ' + (erro && erro.stack ? erro.stack : erro));
  process.exit(1);
});

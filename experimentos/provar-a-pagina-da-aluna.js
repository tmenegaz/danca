#!/usr/bin/env node
'use strict';

/*
 * provar-a-pagina-da-aluna.js — o link abre uma PÁGINA, e só a dela (11/12/2026).
 *
 * O DEFEITO, na frase dela: «ele aparece em arquivo Markdown pra mim. Não me leva pra página. […]
 * a gente não tinha conversado sobre isso? Nós até elaboramos toda uma estrutura de acesso pra o
 * aluno chegar até essa página». O acesso existia desde 10/12; o que não existia era a página — o
 * link abria e dizia «o relatório ainda está a ser preparado».
 *
 * O QUE ESTA PROVA MEDE, e a secção C é a razão de existir do mecanismo inteiro:
 *
 *   A. AS CINCO ABAS (§4.2) — «O que trabalhei», «Como estou», «O que se espera de mim», «A minha
 *      anamnese», «As avaliações», com o conteúdo de cada uma a sair do DADO e não de texto fixo.
 *   B. O QUE ELA NÃO AFIRMA — não compara com colegas, não dá nota, e distingue «não esteve» de
 *      «não foi observado».
 *   C. A OUTRA ALUNA NÃO APARECE — o nome e o apelido da Mari não podem estar na página da Vavá.
 *      É a asserção que o `.md` do professor nunca precisou de ter, e que esta página precisa.
 *   D. O LINK NÃO ESCOLHE A ALUNA — o `alunaId` vem do registo do acesso. O pedido não tem por onde
 *      o mudar, e a prova confirma que a rota não lê nenhum parâmetro de aluna.
 *   E. DEGRADA, NÃO REBENTA — sem dados do ciclo, a página sai com o nome dela e o que falta; nunca
 *      um erro nem uma página em branco.
 *
 *   node experimentos/provar-a-pagina-da-aluna.js
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const pagina = require(path.join(RAIZ, 'motor/servidor/pagina-da-aluna.js'));
/* O CORPO NÃO TEM O NOME DELA — a casca põe-no no `<h1>`. Por isso a prova compõe a página como a
 * rota compõe. A casca mudou a 11/12/2026 (era a de estado, é a de documento), e a prova mudou com
 * ela: medir a casca antiga seria aprovar uma página que já não se serve. */

/* A FONTE, e não a cópia histórica: o `-dados.json` do ciclo é o que está publicado, e tem as seis
 * aulas. A cópia em `historico/` tem cinco — medir a página contra ela seria medir uma página que
 * ninguém vai abrir. */
const DADOS = require(path.join(RAIZ, 'professores/demi-plie/ciclos',
  'ciclo-01-breu-cortina-branca-bale-classico-dados.json'));
/* A ÁRVORE DA PROVA É UMA CÓPIA PRIVADA (11/12/2026) — pela mesma razão do
 * `provar-ficha-na-listagem`: `publicacao/` tem três provas que a REESCREVEM
 * (`provar-arvore-publicada` e `provar-publicacao-da-escola` correm o `montar-publicacao.js`), e a
 * suíte corre seis em paralelo. Ler o sítio partilhado no meio de uma reescrita dava «módulo
 * ausente: …/po-01.json» a esta prova — e o relatório chamava-lhe regressão de um commit que não lhe
 * tocou. A cópia custa milésimos e tira-lhe essa dependência. */
const { copiarPublicacao } = require('./lib-publicacao.js');
const { raiz: ARVORE_DA_PROVA, faltando: FALTA_NA_ARVORE } = copiarPublicacao({
  exigidos: [
    'breu/cortina-branca-bale-classico/po-01.json',
    'breu/cortina-branca-bale-classico/plano-01.json',
    'breu/cortina-branca-bale-classico/ciclos.json',
  ],
});
if (FALTA_NA_ARVORE.length) {
  console.log('NÃO EXECUTADO — publicacao/ está a ser montada por outra prova nesta corrida, e a '
    + 'cópia ficou sem: ' + FALTA_NA_ARVORE.join(', '));
  process.exit(2);
}
const PO = require(path.join(ARVORE_DA_PROVA, 'breu/cortina-branca-bale-classico/po-01.json'));
const PLANO = require(path.join(ARVORE_DA_PROVA, 'breu/cortina-branca-bale-classico/plano-01.json'));
const META = require(path.join(ARVORE_DA_PROVA, 'breu/cortina-branca-bale-classico/ciclos.json')).ciclos[0];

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

const anamneseVava = {
  id: 'anamnese-20261204-0757', alunaId: 'vava',
  quando: '2026-12-04T07:57:00Z', professor: 'demi-plie',
  respostas: { 'flexibilidade-dos-isquiotibiais': 'Precisa melhorar', 'o-tendu': 'Bom' },
};
const anamneseMari = {
  id: 'anamnese-20261204-1900', alunaId: 'mari',
  quando: '2026-12-04T19:00:00Z', professor: 'demi-plie',
  respostas: { 'o-tendu': 'MARCA-SO-DA-MARI' },
};

/* AS FOLHAS DE CAPTURA VÃO COM O CICLO (11/12/2026) — é delas que sai o rótulo legível de cada
 * coluna. Sem elas a página cai no formatador e diz «battement tendu perna ed 1»: o defeito que ela
 * viu, e que só uma asserção com as folhas dentro apanha. */
const CAPTURAS = {};
for (const n of Object.keys(DADOS.aulas || {}).sort()) {
  const arq = path.join(RAIZ, 'professores/demi-plie/ciclos',
    'ciclo-01-breu-cortina-branca-bale-classico', 'captura-aula-' + n + '.json');
  if (fs.existsSync(arq)) CAPTURAS[n] = JSON.parse(fs.readFileSync(arq, 'utf8'));
}

const montarMontada = (extra) => pagina.paginaDaAluna(Object.assign({
  alunaId: 'vava', apelido: 'Vavá', escola: 'breu', escolaNome: 'Breu',
  modalidade: 'Balé clássico', professorNome: 'Demi Plié',
  regua: PLANO.reguaDaRubrica,
  ciclos: [{ meta: META, dados: DADOS, po: PO, plano: PLANO, capturas: CAPTURAS }],
  anamneses: [anamneseVava, anamneseMari],
}, extra || {}));

/* A PÁGINA INTEIRA, MONTADA COMO A ROTA A MONTA (11/12/2026): a casca de `paginaEstado` saiu, e o
 * que a rota serve é o `paginaDeDocumento`. A prova monta-o pelo mesmo caminho, senão media uma
 * casca que já não existe. */
const documento = require(path.join(RAIZ, 'motor/servidor/pagina-de-documento.js'));
const inteira = (montada, extra) => documento.paginaDeDocumento({
  titulo: (extra && extra.titulo) || montada.titulo,
  subtitulo: montada.subtitulo,
  ficha: montada.ficha,
  corpo: montada.corpo,
  nav: '',
  scripts: montada.scripts || [],
  noindex: true,
});

const montar = (extra) => montarMontada(extra).corpo;

const montadaDaVava = montarMontada();
const paginaDaVava = montadaDaVava.corpo;

/* ═══ A. AS CINCO ABAS ═════════════════════════════════════════════════════════════════════════ */

console.log('\nA. As cinco abas — e o conteúdo vem do dado');

[['trabalhei', 'O que trabalhei'], ['como-estou', 'Como estou'], ['espera', 'O que se espera de mim'],
  ['anamnese', 'A minha anamnese'], ['avaliacoes', 'As avaliações']].forEach(([id, rotulo]) => {
  conferir('a aba «' + rotulo + '» existe e tem painel',
    paginaDaVava.indexOf('id="aba-' + id + '"') !== -1
    && paginaDaVava.indexOf('id="painel-' + id + '"') !== -1);
});

conferir('só a primeira aba nasce aberta (as outras levam `hidden`)',
  (paginaDaVava.match(/role="tabpanel" id=/g) || []).length === 5
  && (paginaDaVava.match(/role="tabpanel" id="[^"]*"[^>]*hidden/g) || []).length === 4,
  (paginaDaVava.match(/role="tabpanel" id=[^>]*>/g) || []));

{
  const t = inteira(montadaDaVava);
  conferir('o cabeçalho diz de quem é, e com que régua se mede',
    t.indexOf('<h1>Vavá</h1>') !== -1
    && montadaDaVava.ficha.indexOf('A régua desta turma: <b>Bom · Precisa melhorar · Recomeçar</b>') !== -1,
    montadaDaVava.ficha.slice(0, 200));
  /* A CASCA É A DE DOCUMENTO (11/12/2026): `header.doc` com a folha da casa, e — porque quem abre
   * isto é a família, num telemóvel — SEM barra. Mostrar «Bastidores» a uma aluna seria abrir-lhe a
   * planta da casa. */
  conferir('…numa casca de documento, com a folha da casa e sem barra',
    /<header class="doc">/.test(t) && /\/assets\/style\.css/.test(t)
      && !/class="topnav"/.test(t) && !/<style>/.test(t));
  conferir('…e não se indexa', /name="robots" content="noindex/.test(t));
}

/* A PÁGINA NÃO PODE VOLTAR A DIZER QUE O RELATÓRIO ESTÁ POR VIR — era a frase de 10/12, e a
 * correcção de hoje é exactamente substituí-la. Uma asserção positiva («tem as abas») não apanha
 * uma frase a mais; esta apanha. */
conferir('…e a página já não diz que o relatório está por vir',
  paginaDaVava.indexOf('ainda está a ser preparado') === -1, null);

/* DOIS DEFEITOS QUE SÓ APARECERAM NA ROTA (11/12/2026), e as duas asserções que os fixam.
 *
 *   1. **o `<h1>` duplicado** — a casca (`paginaEstado`) já escreve o título como `<h1>`, e o
 *      `<header>` desta página escrevia outro. Dois títulos de nível 1 no mesmo documento é o
 *      defeito de acessibilidade mais fácil de não ver num browser.
 *   2. **o professor a sair como SLUG** — a matrícula guarda `demi-plie`, e a página mostrava-o.
 *      É a mesma família do «nome do campo no papel»: um identificador interno a fazer de nome. */
conferir('a página não escreve um segundo `<h1>` (a casca já o faz)',
  paginaDaVava.indexOf('<h1>') === -1, null);
conferir('o nome do professor não sai como slug quando a lista o conhece',
  montadaDaVava.ficha.indexOf('professor Demi Plié') !== -1, montadaDaVava.ficha.slice(0, 200));

conferir('«O que trabalhei» lista as aulas em que ela ESTEVE, da mais recente para a mais antiga',
  paginaDaVava.indexOf('Aula 06') !== -1
  && paginaDaVava.indexOf('Aula 06') < paginaDaVava.indexOf('Aula 01'),
  { seis: paginaDaVava.indexOf('Aula 06'), um: paginaDaVava.indexOf('Aula 01') });

/* A AULA 06 TEM A MARI E A VAVÁ; a prova precisa de uma aula em que ela NÃO esteve para medir o
 * filtro. Fabrica-se uma, com o dado real como base — é o único jeito de a asserção morder sem
 * depender de o ciclo ter uma falta. */
const comFalta = JSON.parse(JSON.stringify(DADOS));
comFalta.aulas['06'] = { data: '2026-12-20', duracao_min: 45, presentes: ['mari'], ausentes: ['vava'],
  relatorio: { texto: 'ok', plano_seguido: 'sim' } };
const semEla = montar({ ciclos: [{ meta: META, dados: comFalta, po: PO, plano: PLANO }] });
/* O RECORTE É A LISTAGEM, E NÃO A PÁGINA (11/12/2026). A asserção procurava «Aula 06» no texto
 * inteiro — e passou a falhar por uma razão BOA: a aba «O que se espera de mim» lista os **marcos
 * por aula** do plano, e o marco da aula 06 tem de aparecer mesmo que ela não tenha estado lá. O
 * que se quer medir é «a aula em que ela não esteve não gera ENTRADA na listagem empilhada», e o
 * recorte é esse painel. */
const painelTrabalhei = (texto) => {
  const m = /<section role="tabpanel" id="painel-trabalhei"[^>]*>([\s\S]*?)<\/section>/.exec(texto);
  return m ? m[1] : '';
};
conferir('a aula em que ela NÃO esteve não entra na lista dela',
  painelTrabalhei(semEla).indexOf('Aula 06') === -1, painelTrabalhei(semEla).slice(0, 120));
conferir('…e a listagem continua a ter as aulas em que esteve',
  painelTrabalhei(semEla).indexOf('Aula 05') !== -1, null);

conferir('…e uma marca que ela lançou aparece com o nome legível',
  paginaDaVava.indexOf('battement jete') !== -1 && paginaDaVava.indexOf('sustentar a transferencia') !== -1);

/* ── OS NOMES SÃO OS DA CASA, E O QUE RESPONDE À PERGUNTA DELA (11/12/2026) ──────────────────── */
conferir('a expressão inventada «O que se quer alcançar» não existe',
  paginaDaVava.indexOf('O que se quer alcançar') === -1);
conferir('…e a aba diz «Objetivo geral do ciclo»',
  paginaDaVava.indexOf('Objetivo geral do ciclo') !== -1);
conferir('…e «O horizonte», que é o «pra gente dominar o quê» do PO',
  paginaDaVava.indexOf('O horizonte') !== -1
    && paginaDaVava.indexOf('sustentar o en dehors') !== -1);
conferir('…e «Os marcos por aula», uma vez só',
  (paginaDaVava.match(/Os marcos por aula/g) || []).length === 1,
  (paginaDaVava.match(/Os marcos por aula/g) || []).length);

/* O RÓTULO CRU, e o bloco: «battement tendu perna ed 1» era a chave interna a fazer de nome. */
conferir('nenhuma marca sai com a chave interna como nome',
  !/perna ed \d|quadril ed \d/i.test(paginaDaVava));
conferir('…e a listagem diz de que bloco é cada marca (Barra, Centro, Musicalidade)',
  /Barra/.test(painelTrabalhei(paginaDaVava)) && /Centro/.test(painelTrabalhei(paginaDaVava)));
/* O BLOCO COMEÇA POR MAIÚSCULA (11/12/2026). Quando a folha daquela aula não declara o bloco, o
 * rótulo cai para a chave humanizada — e saía «musicalidade», em minúscula, ao lado de «Barra» e
 * «Solo». Um bloco é um nome. O rótulo DECLARADO nunca é tocado: é do professor. */
conferir('o nome de um bloco começa por maiúscula, mesmo quando a folha não o declara',
  pagina.nomeDoBloco('musicalidade') === 'Musicalidade'
    && pagina.nomeDoBloco('linha_de_base') === 'Linha de base'
    && pagina.nomeDoBloco('barra', CAPTURAS['01']) === 'Barra',
  [pagina.nomeDoBloco('musicalidade'), pagina.nomeDoBloco('linha_de_base'),
    pagina.nomeDoBloco('barra', CAPTURAS['01'])]);

/* «Como estou» CONTRA A LINHA DE BASE — o §4.2 pede-o, e a versão anterior não o fazia. */
conferir('«Como estou» compara com a linha de base, e não só mostra a última aula',
  paginaDaVava.indexOf('Onde eu estava, e onde estou') !== -1
    && paginaDaVava.indexOf('Primeiro registo') !== -1
    && paginaDaVava.indexOf('Agora') !== -1,
  null);
/* A REGRA, e não o acidente do dado: para a Vavá o PO e a linha de base coincidem, e a secção
 * legitimamente não aparece. Acrescenta-se ao PO um aspecto que ninguém marcou — e ele tem de sair
 * nomeado. */
{
  const poComAspectoNovo = JSON.parse(JSON.stringify(PO));
  poComAspectoNovo.linhaDeBase = (poComAspectoNovo.linhaDeBase || [])
    .concat([{ grupo: 'Um grupo que o registo não tocou', aspectosObservados: 'aspecto nunca marcado' }]);
  const comAspecto = montar({ ciclos: [{ meta: META, dados: DADOS, po: poComAspectoNovo,
    plano: PLANO, capturas: CAPTURAS }] });
  conferir('…e nomeia o aspecto que o PO declara e a linha de base nunca marcou',
    comAspecto.indexOf('Declarados na linha de base') !== -1
      && comAspecto.indexOf('aspecto nunca marcado') !== -1,
    comAspecto.slice(comAspecto.indexOf('linha de base'), comAspecto.indexOf('linha de base') + 200));
  conferir('…e não o diz quando não falta nenhum',
    paginaDaVava.indexOf('Declarados na linha de base') === -1);
}

conferir('«O que se espera de mim» traz o objetivo do plano, nas palavras dele',
  paginaDaVava.indexOf(String(PLANO.objetivoGeral).slice(0, 40)) !== -1, PLANO.objetivoGeral);

conferir('…e a dimensão do PO que o professor observa',
  paginaDaVava.indexOf('Musicalidade') !== -1 || paginaDaVava.indexOf('Poiesis') !== -1);

conferir('«A minha anamnese» mostra a anamnese DESTA aluna, com a data e quem mediu',
  paginaDaVava.indexOf('flexibilidade dos isquiotibiais') !== -1
  && paginaDaVava.indexOf('04/12/2026') !== -1);
conferir('…e diz que a anamnese é dela',
  paginaDaVava.indexOf('A anamnese é sua') !== -1);

conferir('«As avaliações» declara a formativa e a somativa a partir das `entregas` do índice',
  paginaDaVava.indexOf('Avaliação formativa') !== -1
  && paginaDaVava.indexOf('Avaliação somativa') !== -1);

/* ═══ B. O QUE ELA NÃO AFIRMA ═════════════════════════════════════════════════════════════════ */

console.log('\nB. O que a página não afirma');

conferir('não dá nota', !/\bnota:\s*\d/.test(paginaDaVava) && paginaDaVava.indexOf('converte isso numa nota') !== -1);
conferir('diz que não compara com ninguém', paginaDaVava.indexOf('não compara você com ninguém') !== -1);
conferir('distingue «não observado» de «não aconteceu»',
  paginaDaVava.indexOf('«Não observado» e «não aconteceu» são coisas diferentes') !== -1);
conferir('uma aula sem marca nova di-lo, em vez de ficar em branco',
  paginaDaVava.indexOf('não tem marca nova') !== -1 || paginaDaVava.indexOf('continua como estava') !== -1);

/* ═══ C. A OUTRA ALUNA NÃO APARECE ═════════════════════════════════════════════════════════════ */

console.log('\nC. A outra aluna não aparece — a asserção que o `.md` nunca precisou de ter');

conferir('o nome da Mari não está na página da Vavá', paginaDaVava.indexOf('Mari') === -1);
conferir('nem o apelido dela', paginaDaVava.indexOf('mari') === -1);
conferir('nem a RESPOSTA da anamnese dela (a marca única que só existe na dela)',
  paginaDaVava.indexOf('MARCA-SO-DA-MARI') === -1, null);
conferir('…e a anamnese da Vavá continua lá (o controle: a página não está vazia de anamnese)',
  paginaDaVava.indexOf('anamnese-20261204-0757') === -1
  && paginaDaVava.indexOf('flexibilidade dos isquiotibiais') !== -1);

const daMari = montar({ alunaId: 'mari', apelido: 'Mari' });
conferir('e o contrário também: na página da Mari não está a Vavá',
  daMari.indexOf('Vavá') === -1 && daMari.indexOf('vava') === -1, null);
conferir('…e ela mostra a anamnese dela', daMari.indexOf('Recomeçar') !== -1);

/* ═══ D. O LINK NÃO ESCOLHE A ALUNA ═══════════════════════════════════════════════════════════ */

console.log('\nD. O `alunaId` vem do registo do acesso — o pedido não tem por onde o mudar');

const fonte = fs.readFileSync(path.join(RAIZ, 'motor/servidor/producao.js'), 'utf8');
conferir('a rota lê a aluna do DESFECHO do acesso, e não de um parâmetro',
  /desfecho\.registo\.aluna/.test(fonte));
conferir('…e não há `searchParams.get(\'aluna\')` nem `alunaId` vindo do pedido nesta rota',
  !/searchParams\.get\('aluna'\)/.test(fonte.slice(fonte.indexOf('respostaDoAcesso'),
    fonte.indexOf('async function fetch('))));
conferir('a página é montada depois de o acesso abrir, e não antes',
  fonte.indexOf('paginaDaAluna({') > fonte.indexOf('abrirLink({'));

/* ═══ E. DEGRADA, NÃO REBENTA ═════════════════════════════════════════════════════════════════ */

console.log('\nE. Sem dados, a página diz o que falta');

const semNada = pagina.paginaDaAluna({ alunaId: 'vava', apelido: 'Vavá', ciclos: [], anamneses: [] });
conferir('sem ciclo nenhum, a página ainda sai com o nome dela na casca',
  inteira(semNada).indexOf('<h1>Vavá</h1>') !== -1);
conferir('…e diz que não há aula registada, em vez de ficar em branco',
  semNada.corpo.indexOf('Ainda não há aula registada') !== -1);
conferir('…e diz que não há anamnese, sem inventar um bloco vazio',
  semNada.corpo.indexOf('Ainda não há anamnese registada') !== -1);
conferir('sem po nem plano, «O que se espera de mim» declara a falta',
  semNada.corpo.indexOf('ainda não estão publicados') !== -1);

/* ═══ F. O CARREGADOR — o pacote, o KV e a chave ══════════════════════════════════════════════ */

console.log('\nF. O carregador lê o pacote e o vínculo, e degrada quando não pode');

/* A ÁRVORE É A DO PACOTE PUBLICADO, e o `ASSETS` lê do disco: é a mesma forma que o Worker vê, sem
 * inventar um fixture. O `KV` é um `Map` — o que interessa é a leitura das três chaves do vínculo. */
const { carregarDaAluna } = pagina;
const PAC = ARVORE_DA_PROVA;
const kvFalso = (mapa) => ({
  async get(k) { return mapa.has(String(k)) ? mapa.get(String(k)) : null; },
  async put() {}, async delete() {},
  async list() { return { keys: [], list_complete: true }; },
});
const envCom = (mapa, extra) => Object.assign({
  ESCOLA_SLUG: 'breu', PACOTE_PARTILHADO: 'sim', SENHA_CRIPTO: 'x', GITHUB_TOKEN: null,
  ASSETS: {
    async fetch(p) {
      const u = p instanceof URL ? p : new URL(p.url, 'https://assets.local');
      const disco = path.join(PAC, u.pathname.replace(/^\/+/, ''));
      if (!fs.existsSync(disco) || !fs.statSync(disco).isFile()) return new Response('n', { status: 404 });
      return new Response(fs.readFileSync(disco),
        { status: 200, headers: { 'content-type': 'application/octet-stream' } });
    },
  },
  PADD_KV: kvFalso(mapa),
}, extra || {});

(async () => {
  const mapa = new Map([
    ['bastidores/breu/matriculas', JSON.stringify([
      { aluna: 'Vavá', alunaId: 'vava', modalidade: 'Balé clássico', professor: 'demi-plie' },
    ])],
    ['bastidores/breu/professores', JSON.stringify([{ slug: 'demi-plie', nome: 'Demi Plié' }])],
  ]);

  /* O PACOTE PUBLICADO ESTÁ CIFRADO com a chave da escola, que esta prova não tem. O que se mede é a
   * DEGRADAÇÃO — e ela é o que importa: uma aluna com link não pode receber um erro por a chave não
   * abrir. A chave certa é medida ao vivo, na prova da rota. */
  const semChave = await carregarDaAluna({ env: envCom(mapa), alunaId: 'vava' });
  conferir('com a chave errada, o carregador NÃO lança — devolve o que conseguiu',
    Boolean(semChave) && Array.isArray(semChave.ciclos));
  /* E DIZ QUE NÃO ABRIRAM. Um `ciclos: []` sozinho leria como «esta aluna não tem nada»; o contador
   * é o que separa «não há» de «não consegui abrir». */
  conferir('…e diz que os ciclos não abriram, em vez de fingir que não existem',
    semChave.naoAbriram > 0, semChave.naoAbriram);
  conferir('…e ACHA o pacote: o `ciclos.json` está dentro da turma, e foi lido',
    (semChave.naoAbriram || 0) > 0 || (semChave.ciclos || []).length > 0);

  conferir('o professor vem da LISTA, com o nome, e não o slug da matrícula',
    semChave.professorNome === 'Demi Plié', semChave.professorNome);
  conferir('a modalidade vem da matrícula', semChave.modalidade === 'Balé clássico');

  const semVinculo = await carregarDaAluna({ env: envCom(new Map()), alunaId: 'vava' });
  conferir('sem vínculo, os dois campos saem vazios — e não inventados',
    semVinculo.modalidade === '' && semVinculo.professorNome === '');

  const semNada = await carregarDaAluna({ env: { ESCOLA_SLUG: 'breu' }, alunaId: 'vava' });
  conferir('sem ASSETS nem KV, o carregador devolve uma lista vazia e não rebenta',
    Array.isArray(semNada.ciclos) && semNada.ciclos.length === 0);

  /* E A TELA QUE ELA VÊ NESSE ESTADO: sai na mesma, com o nome e o que falta. */
  const t = inteira(pagina.paginaDaAluna({
    alunaId: 'vava', apelido: 'Vavá', escolaNome: 'Breu',
    regua: semChave.regua, ciclos: semChave.ciclos, anamneses: [],
    modalidade: semChave.modalidade, professorNome: semChave.professorNome,
  }));
  conferir('e a página sai na mesma, com o nome dela e sem erro',
    t.indexOf('<h1>Vavá</h1>') !== -1 && t.indexOf('Ainda não há aula registada') !== -1);

  console.log('');
  if (falhas) {
    console.log(`FALHOU — ${falhas} de ${n} asserções.`);
    process.exit(1);
  }
  console.log(`OK — ${n} asserções.`);
})();

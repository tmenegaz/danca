#!/usr/bin/env node
'use strict';

/*
 * promover.js — a árvore que sobe de um ambiente para o seguinte (06/12/2026).
 *
 * O QUE ELE FAZ. Lê a leaf, escreve uma árvore NOVA por lista de INCLUSÃO, ajusta a configuração
 * ao ambiente de destino, calcula um manifesto `sha256` por ficheiro, e — só com `--empurrar` —
 * transforma-a num commit com o marcador `Promovido-de:`.
 *
 * PORQUE É QUE A LISTA É DE INCLUSÃO. Uma lista de exclusões envelhece: nasce um ficheiro e ele
 * passa por omissão. Uma de inclusão falha fechada — o que não está lá não viaja. É a diferença
 * entre «esqueci-me de excluir o REGISTRO» e «esqueci-me de incluir o motor», e só a primeira é
 * silenciosa.
 *
 * A DIREÇÃO É A DA §7, e a prod não guarda credencial. Quem empurra é a ORIGEM, com um PAT fino que
 * só escreve no repositório do destino. A prod não tem nada apontado para trás — «a prod não pode
 * ter acesso a leaf e a beta» é a decisão dela, e ler é acesso.
 *
 * A REGRA QUE DECIDE O QUE VIAJA, e ela não é «o que o CI CHAMA» — é **o que um gate LÊ**. As duas
 * perguntas parecem a mesma e não são, e a diferença custou três deploys falhados no beta a
 * 06/12/2026, todos da mesma família:
 *
 *   · o `publicar` parou em «Identidade: consumidor declarado não existe:
 *     apresentacoes/apresentacao-01-rizoma/apresentacao-ballet.md» — um gate LÊ o deck;
 *   · o `derivados` parou em «hash-ciclo.sh: Permission denied» — o bit de execução é conteúdo, e
 *     uma árvore escrita ficheiro a ficheiro perdia-o em todos os 20 executáveis da origem;
 *   · e, atrás desse, o `derivados` ainda ia bater em `.github/scripts/*.sh`, que os workflows
 *     LEVADOS chamam e que ninguém levava.
 *
 * Por isso o que aqui se leva é decidido por três perguntas, e a terceira é a nova: o que o CI
 * **chama**, o que o motor **lê em execução**, e o que um **gate lê**.
 *
 * O QUE ELE NÃO LEVA, E PORQUÊ (medido, não suposto):
 *   · `experimentos/` — 353 ficheiros de bancada; é a estante da leaf (§9);
 *   · os `PLANO-*.md`, `REGISTRO*`, `AGENTS.md`, `CONGELAMENTO.md`, `PROTOCOLO.md`, `METODO.md`,
 *     `REGRAS.md`, `IDEIA-*.md`, `ARQUITETURA-*.md` — planeamento;
 *   · `.github/skills`, `agents`, `instructions` — os agentes são da leaf;
 *
 * E O `apresentacoes/` PASSOU A VIAJAR, contra o que esta lista dizia: 9 ficheiros, 312K, e o
 * `check-identidade` recusa-se a correr sem o deck. Levar o FONTE não é servir o deck — o
 * `publicar.yml` não o monta. A alternativa era o gate ficar mais fraco no destino do que na
 * origem, e um portão mais fraco no ambiente que ensaia a produção é a pior troca possível.
 *   · **`publicacao/`** — e aqui ele corrige o `PLANO-AMBIENTES` §6, que a listava. Medido a
 *     06/12/2026: `publicacao/` **não é versionada na leaf** (0 ficheiros no `git ls-files`) e o
 *     `publicar.yml` reconstrói-a com o `montar-publicacao.js` **antes** de cada deploy. Promovê-la
 *     levaria uma cópia que o CI deitaria fora — ou, pior, uma cópia velha que só não é servida
 *     porque a montagem correu. Levar o artefacto quando o destino o sabe construir é levar a
 *     possibilidade de os dois discordarem.
 *
 * O QUE ELE LEVA ALÉM DO QUE O PLANO DIZIA, e a medição é que o disse: `porta/` (lida pelo
 * `montar-publicacao.js`), `modelo/` (lida pelo `check-schemas`), `teste/` (lida pelo motor em
 * execução, `teste-fixtures.js`), `indices/` (lida pelo `check-indices` e pelo `gerar-relacoes`) e
 * `escola/<slug>/` (o índice e os envelopes — é o dado pedagógico). Um plano que não inclua estas
 * cinco quebra o deploy no sítio onde ele é mais caro.
 *
 * A CONFIGURAÇÃO DO DESTINO NÃO É A DA LEAF, e é o ponto onde uma promoção pode fazer mais estrago
 * do que o silêncio: o `wrangler.*.jsonc` traz o NOME do Worker, o namespace de KV e os endereços
 * da casa de ORIGEM. Copiá-lo tal e qual poria o beta a escrever no KV da leaf. Os valores do
 * destino vêm do `.env` (nunca do repositório) e, quando faltam, este comando **recusa** em vez de
 * inventar — é o caso do subdomínio do beta, que a §1.1 dá como PENDENTE.
 *
 * USO
 *   node tools/promover.js --para beta --escolas breu,clablun --seco
 *   node tools/promover.js --para beta --escolas breu,clablun --destino /tmp/danca-beta
 *   node tools/promover.js --para prod --escolas du --tag prod-2026-12-10.1 --destino /tmp/danca-prod
 *
 *   · `--sem-escolas` é o estado «a produção ainda não tem escola nenhuma», e é legítimo: foi o
 *     que ficou depois do expurgo das duas escolas de teste (07/12/2026, INCIDENTE no REGISTRO).
 *     Sem ele, esse estado não se dizia — o comando exigia `--escolas` e a alternativa era
 *     inventar uma escola, que é pior. Só vale para a PROD: um beta sem escolas não é um ensaio
 *     de nada, é um engano.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const RAIZ = path.resolve(__dirname, '..');

/* ── A LISTA DE INCLUSÃO ───────────────────────────────────────────────────────────────────────
 * `{ pasta, porEscola? }` — `pasta` é relativa à raiz; `porEscola` diz que a pasta leva só as
 * escolas daquele ambiente, e existe para `professores/` e `escola/`. */
/**
 * O TOKEN DA ESCOLA NUM CAMINHO. Uma escola aparece no NOME do ficheiro, não numa pasta:
 * `professores/demi-plie/ciclos/ciclo-01-breu-cortina-branca-bale-classico-aula-01.md`. O slug vale
 * como TOKEN — entre `-`, `.`, `/` ou as pontas — e não como pedaço de palavra: sem isso, `duo`
 * apanharia `duodécimo` e `breu` apanharia qualquer coisa que o contenha.
 *
 * Medido a 06/12/2026: com o token, `breu` apanha 176 ficheiros e `clablun` 18, e os três slugs
 * que não têm escola nenhuma (batata, calango, duo) apanham zero. Sem o token, `professores/`
 * ficava todo de fora — e a árvore promovida ia sem conteúdo, com o deploy a passar.
 */
function temOEscola(rel, escolas) {
  const tokens = rel.split(/[-./]/);
  return tokens.some((t) => escolas.includes(t));
}

/**
 * OS FICHEIROS DE UM PROFESSOR QUE NÃO SÃO DE UMA ESCOLA, e são precisos na mesma.
 *
 * O `ciclo-NN.conf` é o MANIFESTO BASE do ciclo: a variante de cada escola
 * (`ciclo-NN-<escola>.conf`) sobrescreve-o, e o `gerar-ciclo.sh` junta os dois (Pré-requisito 5).
 * Sem o base, a variante não gera — e o sintoma aparece só quando alguém tenta regenerar o ciclo
 * daquela escola, que é o gesto mais caro desta casa.
 *
 * O `perfil.json` é do professor; os `*-schema.json` são os validadores do ciclo. Medido a
 * 06/12/2026: são estes cinco formatos e mais nada — 18 × 5 schemas, 17 perfis, 2 bases e o
 * `README.md`. Se aparecer um sexto, esta lista é o sítio onde o dizer.
 */
/* O QUE É DE TODOS OS PROFESSORES, E O QUE NÃO É. `perfil.json`, o `README` do professor, os
 * `.conf` e os esquemas vivem soltos em `professores/<prof>/`, e um professor novo tem de os levar
 * sem escola nenhuma. Mas o mesmo `README.md` também existe DENTRO de um pacote de ciclo, e ali ele
 * não é material do professor: é documentação daquele pacote, e leva o resto do pacote com ele —
 * ou não devia levar nada.
 *
 * O QUE ACONTECEU, medido a 08/12/2026 ao promover a produção sem escolas: a regex apanhou
 * `professores/demi-plie/ciclos/ciclo-01-breu-cortina-branca-bale-classico/README.md`, a árvore do
 * destino ficou com a PASTA do pacote e só com o README dentro — e o `check-identidade` (a
 * verificação «Circuito») percorre as pastas `ciclos/ciclo-NN-escola/` e exige `assets/style.css`,
 * `assets/nav.js`, o favicon e os quatro contratos da porta. O deploy da produção parou em sete
 * erros que nomeiam ficheiros que nunca estiveram lá. A pergunta «este ficheiro é do professor?»
 * respondia «sim» para um ficheiro de um pacote, que é outra coisa. */
const DENTRO_DE_UM_PACOTE = /\/ciclos\/ciclo-\d+-[^/]+\//;
const GENERICOS_DE_PROFESSOR = new RegExp('(^|/)(perfil\\.json|README\\.md'
  + '|ciclo-\\d+\\.conf|ciclo-\\d+(-[a-z]+)?-schema\\.json)$');

/**
 * O PROFESSOR VIAJA COM A ESCOLA DELE — E SÓ COM ELA (08/12/2026).
 *
 * O QUE ESTAVA ERRADO, e a produção mostrou-o. O filtro de `professores/` levava os ficheiros
 * genéricos (o `perfil.json` e os cinco esquemas) de **todos** os professores, sempre — e por isso
 * a produção promovida com `--sem-escolas`, que é o estado «ainda não há escola nenhuma», ficou com
 * **dezoito professores de ensaio**: 110 ficheiros de gente que não existe, numa casa que ela quer
 * imaculada. Medido: a árvore promovida com `--sem-escolas` levava 400 ficheiros, 110 deles de
 * professor.
 *
 * A JUSTIFICAÇÃO ANTIGA ERA «um professor novo tem de os levar sem escola nenhuma». Ela já não se
 * sustenta, e o próprio motor o mostra: os cinco esquemas são provisionados no DESTINO por
 * `motor/servidor/schemas-do-ciclo.js` — «só se escreve o que FALTA» —, a partir do molde
 * `modelo/ciclos/`, que viaja sempre. Um professor não precisa de os trazer; precisa de os poder
 * escrever, e pode.
 *
 * A REGRA. Sem escolas promovidas não há professor nenhum (só o `README.md`, que é a porta da
 * pasta). Com escolas, viajam os genéricos dos professores QUE SERVEM essas escolas — e quem diz
 * quem serve quem é o elo do destino-origem (`escola/<slug>/indice.json`, campo `professor.slug`),
 * que é o registo de onde a escola nasceu.
 *
 * A DESCIDA É SEGURA, e é o que impede isto de partir um deploy. Se algum elo de uma escola
 * promovida não disser o professor, `null` significa «não sei» e vale o comportamento antigo
 * (todos os genéricos viajam). Alargar a lista não parte nada; estreitá-la com uma leitura falhada
 * deixaria a escola sem o `.conf` base, e o sintoma só apareceria na geração do ciclo seguinte —
 * o gesto mais caro desta casa.
 */
let PROFESSORES_DAS_ESCOLAS = null;

function professoresDasEscolas(escolas) {
  if (!escolas.length) return new Set();
  const set = new Set();
  for (const e of escolas) {
    try {
      const elo = JSON.parse(fs.readFileSync(path.join(RAIZ, 'escola', e, 'indice.json'), 'utf8'));
      const slug = elo && elo.professor && elo.professor.slug;
      if (!slug) return null;
      set.add(String(slug));
    } catch (erro) {
      return null;
    }
  }
  return set;
}

/** O slug do professor num caminho `professores/<slug>/…`. */
function professorDoCaminho(rel) {
  return rel.split('/')[1] || '';
}

const PASTAS = [
  { pasta: 'motor' },
  { pasta: 'workers' },
  { pasta: 'tools' },
  { pasta: 'porta' },
  { pasta: 'modelo' },
  { pasta: 'teste' },
  { pasta: 'biblioteca' },
  { pasta: 'prompts' },
  { pasta: 'raiz' },
  /* `apresentacoes/`: viaja o FONTE, porque um gate o lê (`check-identidade`, que o declara
   * consumidor dos tokens e recusa correr sem ele). Ver a nota do cabeçalho. */
  { pasta: 'apresentacoes' },
  /* `professores/`: a escola está no nome do ficheiro — ver `temOEscola`. E o professor viaja com a
   * escola DELE — ver `professoresDasEscolas`. */
  { pasta: 'professores', filtro: (rel, escolas) => {
    if (rel === 'professores/README.md') return true;
    if (temOEscola(rel, escolas)) return true;
    if (DENTRO_DE_UM_PACOTE.test(rel)) return false;
    if (!GENERICOS_DE_PROFESSOR.test(rel)) return false;
    if (!escolas.length) return false;
    if (PROFESSORES_DAS_ESCOLAS === null) return true;
    return PROFESSORES_DAS_ESCOLAS.has(professorDoCaminho(rel));
  } },
  /* `escola/`: aqui a escola É a pasta (`escola/breu/envelopes/…`) — e os ficheiros SOLTOS na raiz
   * dela (sem pasta de escola) viajam sempre: `expurgar.js`, `conferir-kv.js` e `conferir-expurgo.js`
   * são do motor, não de uma escola. Medido a 06/12/2026: o `construir.js` das bancadas exige
   * `experimentos/lib-pacote.js`, que exige `escola/expurgar.js` — e o filtro antigo, ao exigir um
   * segmento de escola, deixava-o de fora em silêncio. */
  { pasta: 'escola', filtro: (rel, escolas) => rel.split('/').length === 2
    || escolas.includes(escolaDoCaminho(rel)) },
  /* `experimentos/propostas/`: viaja só esta pasta, e é a excepção que o `publicar.yml` obriga — ele
   * EXECUTA `construir.js`, `propor-linha-de-base.js` e `propor-escola.js` para montar as bancadas de
   * layout. Um job levado que chama um ficheiro ausente morre com «Cannot find module», e foi a
   * quarta omissão da mesma família. O resto do `experimentos/` continua a não viajar. */
  { pasta: 'experimentos/propostas' },

  /* `indices/`: derivados, e os que são de uma escola levam-na no nome. Os genéricos (o esquema e
   * o acervo) ficam sempre — um índice que nomeie uma escola ausente é uma mentira na árvore, mas
   * um esquema sem índices é um validador sem dados. */
  { pasta: 'indices', filtro: (rel, escolas) => rel === 'indices/acervo.json'
    || rel.startsWith('indices/esquema/') || temOEscola(rel, escolas) },
];

/** Os ficheiros soltos da raiz que são do produto e não do planeamento. */
const FICHEIROS = ['package.json', 'package-lock.json', '.gitignore', 'LICENSE.md',
  /* A CLAUSURA DAS BANCADAS QUE O `publicar.yml` EXECUTA. `propostas/construir.js` exige
   * `experimentos/lib-pacote.js`; sem ele o passo morre com «Cannot find module» — medido na árvore
   * promovida, depois de as bancadas já viajarem. É a lista FECHADA a dizer o que é preciso, e é a
   * prova (que EXERCITA a árvore) a garantir que ela está completa. */
  'experimentos/lib-pacote.js'];

/** Os workflows que o destino precisa — e só esses. */
const WORKFLOWS = ['derivados.yml', 'gerar-ciclo.yml', 'publicar.yml', 'conferir.yml'];

/** As pastas do `.github/` que os workflows LEVADOS executam. Sem elas um job morre no `bash` com
 *  «No such file or directory», que é o mesmo defeito do bit de execução por outra porta. */
const SCRIPTS = ['.github/scripts/'];

/** O `<slug>` de uma escola num caminho `professores/<slug>/…` ou `escola/<slug>/…`. */
function escolaDoCaminho(rel) {
  const resto = rel.slice(rel.indexOf('/') + 1);
  return resto.split('/')[0] || '';
}

function opcao(nome, omissao) {
  const i = process.argv.indexOf('--' + nome);
  if (i === -1) return omissao;
  const seguinte = process.argv[i + 1];
  return seguinte && !seguinte.startsWith('--') ? seguinte : true;
}

/**
 * O `.env` da raiz, lido como TEXTO e nunca impresso. Não versionado.
 *
 * O AMBIENTE EXPLÍCITO GANHA ao ficheiro, e não é comodidade: é o que permite às provas exercerem
 * os dois desfechos — com subdomínio e sem ele — sem escrever no `.env` de ninguém. Um instrumento
 * que só se pode testar editando o ficheiro de segredos é um instrumento que não se testa.
 */
function lerEnv() {
  const mapa = {};
  const f = path.join(RAIZ, '.env');
  if (fs.existsSync(f)) {
    for (const linha of fs.readFileSync(f, 'utf8').split('\n')) {
      const m = /^([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/.exec(linha.trim());
      if (m) mapa[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
    }
  }
  for (const chave of ['CLOUDFLARE_KV_ID_LEAF', 'CLOUDFLARE_KV_ID_BETA', 'CLOUDFLARE_KV_ID_PROD',
    'LASTRO_BETA_SUBDOMINIO']) {
    if (process.env[chave]) mapa[chave] = process.env[chave];
  }
  return mapa;
}

/**
 * OS TRÊS AMBIENTES, COM O QUE MUDA ENTRE ELES — e é uma tabela, não um `if` por destino.
 *
 * `kv` é o namespace; `host` são os dois endereços do painel e o do shard; `repo` é o repositório do
 * GitHub que o motor usa. Tudo o resto da configuração é igual nos três, de propósito: o nome do
 * Worker não muda (contas diferentes não colidem), e um nome trocado só acrescentaria uma variável
 * sem mudar comportamento.
 */
function tabelaDosAmbientes(factos) {
  const subBeta = factos.subdominioBeta;
  return {
    /* `hostPublico` É UMA COLUNA PRÓPRIA, E A FALTA DELA PARTIU LINKS (08/12/2026).
     *
     * `HOST_PUBLICO` é o endereço que se MOSTRA e anuncia — e é dele que saem os links com token que
     * vão por e-mail (`/consultor/<token>`, `/visita/<token>`, `/recriar/<token>`, `urlDaPaginaPublica`).
     * Na leaf e no beta não há domínio, e por isso os dois endereços coincidem. Na produção NÃO: o
     * painel é `danca.padd.com.br` (atrás de senha) e o público é `lastro.padd.com.br`.
     *
     * O QUE ACONTECEU: a troca dos endereços era um `replace` de texto do host de origem pelo de
     * destino, e como as duas `var` tinham o MESMO valor na origem, ela trocava as duas. A produção
     * ficou com `HOST_PUBLICO: "danca.padd.com.br"` — o painel. Medido: `/api/pagina` anunciava
     * `https://danca.padd.com.br` como endereço público, e `/visita/<token>` respondia **401** ali
     * (a senha do painel) enquanto respondia **200** em `lastro.padd.com.br`. Um consultor que
     * recebesse o link de acesso não o abria.
     *
     * A coluna existe para que a pergunta «qual é o endereço público DESTA casa?» seja respondida
     * por casa, e não por semelhança de texto. */
    leaf: {
      casa: 'leaf',
      kv: factos.kvLeaf,
      conta: factos.contaLeaf,
      hostDono: 'danca.lastro-leaf.workers.dev',
      hostPublico: 'danca.lastro-leaf.workers.dev',
      hostShard: 'lastro-teste.lastro-leaf.workers.dev',
      repo: 'danca',
    },
    beta: {
      casa: 'beta',
      kv: factos.kvBeta,
      conta: factos.contaBeta,
      hostDono: subBeta ? 'danca.' + subBeta + '.workers.dev' : '',
      hostPublico: subBeta ? 'danca.' + subBeta + '.workers.dev' : '',
      hostShard: subBeta ? 'lastro-teste.' + subBeta + '.workers.dev' : '',
      repo: 'danca-beta',
    },
    prod: {
      casa: 'prod',
      kv: factos.kvProd,
      conta: factos.contaProd,
      hostDono: 'danca.padd.com.br',
      /* O ENDEREÇO EM QUE UMA ESCOLA SE CADASTRA. Não é o painel: o painel tem senha, e uma escola
       * que recebe um link para ele bate numa parede. São dois endereços e duas perguntas. */
      hostPublico: 'lastro.padd.com.br',
      hostShard: 'lastro.padd.com.br',
      repo: 'danca-prod',
    },
  };
}

/**
 * DE QUE AMBIENTE É ESTA CONFIGURAÇÃO? Lê-se do namespace, que é o único valor que não se repete.
 *
 * ISTO SUBSTITUI UM PRESSUPOSTO, e o pressuposto ia partir a produção. O código anterior fazia
 * `troca(kvLeaf, kvDestino)` — ou seja, presumia que a configuração vinha SEMPRE da leaf. Isso é
 * verdade na promoção `leaf → beta`, e é FALSO na `beta → prod`, que é a única que o guarda aceita
 * para a prod (`ORIGEM_ESPERADA` no `conferir-promocao.js`). Medido a 07/12/2026, a promoção do
 * beta para a prod produzia uma configuração de produção com:
 *
 *   · o KV do BETA (`5252f15e…`) — a produção iria ao ar a mostrar o dado do beta;
 *   · `GITHUB_REPO: "danca-beta"` — a produção a escrever no repositório de ensaio;
 *   · o HOST do painel em `…lastro-beta.workers.dev` — o painel da produção a apontar-se ao beta.
 *
 * Nenhuma dessas falha alto: a produção abriria, com o dado errado, e o sintoma («as alunas não
 * estão lá») parece perda de dados. É a mesma família do namespace da leaf a viajar para o beta —
 * a troca que, se falhar em silêncio, ninguém nota até os dados de dois ambientes se misturarem.
 */
function ambienteDaConfiguracao(texto, factos) {
  const t = String(texto);
  for (const [nome, amb] of Object.entries(tabelaDosAmbientes(factos))) {
    if (amb.kv && t.includes(amb.kv)) return nome;
  }
  return '';
}

/**
 * A CONFIGURAÇÃO, AJUSTADA AO DESTINO.
 *
 * O que muda entre ambientes é pouco e é tudo o que faz estrago se ficar igual: o namespace de KV
 * (o dado de um ambiente no outro) e os endereços do painel. O nome do Worker mantém-se — `danca` e
 * `lastro-teste` em contas diferentes não colidem.
 *
 * LANÇA quando falta um facto. Um valor inventado aqui não falha na promoção: falha em produção,
 * semanas depois, como «o dado desapareceu» ou «o painel mostra outra escola».
 */
function ajustarConfiguracao(texto, para, factos) {
  let out = String(texto);
  const troca = (de, por) => { out = out.split(de).join(por); };
  const tabela = tabelaDosAmbientes(factos);

  if (para !== 'leaf') {
    if (!tabela[para].kv) {
      throw new Error('falta o namespace de ' + para + ' no `.env` (CLOUDFLARE_KV_ID_'
        + para.toUpperCase() + ')');
    }
    /* O BETA PRECISA DO SUBDOMÍNIO, e não se inventa: um endereço inventado responde 404 e parece
     * um defeito do produto. A §1.1 do PLANO-AMBIENTES dá-o como decidido (`lastro-beta`). */
    if (para === 'beta' && !tabela.beta.hostDono) {
      throw new Error('falta o subdomínio do beta. A §1.1 do PLANO-AMBIENTES dá-o como PENDENTE:'
        + ' crie-o na conta C e ponha-o no `.env` como LASTRO_BETA_SUBDOMINIO. Não se inventa um'
        + ' endereço — um endereço inventado responde 404 e parece um defeito do produto.');
    }
  }

  const de = ambienteDaConfiguracao(out, factos);
  if (!de) {
    throw new Error('não sei de que ambiente é esta configuração: o namespace de KV não é o da'
      + ' leaf, nem o do beta, nem o da prod. Sem isso, ajustar o destino seria adivinhar — e o'
      + ' engano põe o dado de um ambiente no outro.');
  }
  if (de === para) return out;

  /* O NAMESPACE PRIMEIRO, e é a troca que impede um ambiente de escrever na casa do outro. */
  troca(tabela[de].kv, tabela[para].kv);

  /* E A CONTA DO CLOUDFLARE, pela mesma razão e com o mesmo dano se falhar: a `var` que o motor lê
   * para perguntar cotas. Deixá-la na da leaf poria o painel do beta e da produção a medir a conta
   * errada — «not authorized for that account», medido a 07/12/2026 no painel da leaf. */
  if (!tabela[para].conta) {
    throw new Error('falta o id da conta de ' + para + ' no `.env` (CLOUDFLARE_ACCOUNT_ID_'
      + para.toUpperCase() + ')');
  }
  if (tabela[de].conta) troca('"CLOUDFLARE_ACCOUNT_ID": "' + tabela[de].conta + '"',
    '"CLOUDFLARE_ACCOUNT_ID": "' + tabela[para].conta + '"');

  /* E A CASA EM QUE SE ESTÁ, que o painel desenha no cabeçalho (07/12/2026). Sem esta troca, o
   * painel do beta — promovido da leaf — continuaria a dizer «Leaf», e o distintivo passaria a
   * afirmar o contrário do que serve: pior do que não existir. */
  troca('"AMBIENTE": "' + tabela[de].casa + '"', '"AMBIENTE": "' + tabela[para].casa + '"');

  /* OS ENDEREÇOS DO PAINEL. Na prod o `.workers.dev` SAI, e isso não é cosmética: a
   * `ehPaginaPublica` trata qualquer `*.workers.dev` como o lado do painel, atrás de senha; deixar
   * os endereços de origem seria deixar a prod a negar-se a si própria a página pública. */
  /* O ENDEREÇO PÚBLICO VEM PRIMEIRO, E POR NOME DA `var` (08/12/2026). A troca abaixo é um
   * `replace` de texto: se ela corresse antes desta, o `hostDono` da origem — que na leaf e no beta
   * é o MESMO texto do `hostPublico` — levaria o `HOST_PUBLICO` consigo, e a produção passaria a
   * anunciar o painel como endereço público. Foi exactamente esse o defeito. Trocar pelo par
   * `"HOST_PUBLICO": "…"` inteiro não tem como apanhar a outra `var`, porque a chave faz parte do
   * que se procura. */
  if (tabela[de].hostPublico) {
    troca('"HOST_PUBLICO": "' + tabela[de].hostPublico + '"',
      '"HOST_PUBLICO": "' + tabela[para].hostPublico + '"');
  }
  if (tabela[de].hostDono) troca(tabela[de].hostDono, tabela[para].hostDono);
  if (tabela[de].hostShard) troca(tabela[de].hostShard, tabela[para].hostShard);

  /* E O REPOSITÓRIO DO GITHUB, que é o que faz o motor escrever na casa certa. */
  troca('"GITHUB_REPO": "' + tabela[de].repo + '"', '"GITHUB_REPO": "' + tabela[para].repo + '"');

  /* A ESCOLA VEM PELO HOST NA PROD, e pelo caminho nas outras duas. A `var` sai — não fica a «sim»
   * nem a «não»: não fica. Uma `var` que não se usa é uma promessa de que alguém a lê. */
  /* NA PROD O REGIME DE TESTE SAI, e é uma REMOÇÃO e não um valor (07/12/2026).
   *
   * A `raiz.js` passou a ler `CARENCIA_DE_TESTE_MINUTOS` do `env` antes de cair na constante — é
   * isso que permite ensaiar o expurgo com um prazo de minutos sem tocar no código. Mas uma `var`
   * escrita no `wrangler.lastro-teste.jsonc` VIAJA: o promotor ajusta os valores que conhece e
   * deixa passar o resto. Escrita ali, ela chegaria à produção — e o regime de teste ficaria ligado
   * exactamente no sítio de onde acabámos de o tirar, a apagar escolas com um minuto de aviso.
   *
   * A armadilha é legítima e é nossa: quem ler «há uma var para o regime de teste» vai pô-la no
   * ficheiro versionado, que é o sítio que parece mais arrumado, e é o errado. O sítio certo é o
   * painel do Cloudflare, que o deploy seguinte apaga sozinho. Este `replace` fecha a porta.
   */
  if (para === 'prod') {
    /* DUAS PASSAGENS, e não uma: a var pode ser a PRIMEIRA do bloco ou estar no meio, e uma única
     * regex com `,?` no início deixa uma vírgula órfã no primeiro caso — o JSON parte-se e o
     * `wrangler deploy` falha com uma mensagem que não nomeia a causa. Medido: com `"vars": {
     * "CARENCIA_DE_TESTE_MINUTOS": "5", "HOST_DONO": … }`, a remoção deixava `{ , "HOST_DONO"…`.
     *
     * (a) leva a vírgula ANTERIOR quando a var está no meio; (b) leva a vírgula SEGUINTE quando a
     * var abre o bloco. Aplicadas por esta ordem, e a segunda só actua se a primeira não casar —
     * é o próprio texto que decide, e não uma condição que eu escreva à mão. */
    out = out.replace(/,\s*\n\s*"CARENCIA_DE_TESTE_MINUTOS"\s*:\s*[^,\n}]*/g, '');
    out = out.replace(/"CARENCIA_DE_TESTE_MINUTOS"\s*:\s*[^,\n}]*,\s*\n\s*/g, '');
    out = out.replace(/,?\s*\n\s*"ESCOLA_POR_CAMINHO"\s*:\s*"sim"/, '');
  }

  return out;
}

function git(args) {
  return execFileSync('git', args, { cwd: RAIZ, encoding: 'utf8' }).trim();
}
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

function main() {
  const para = String(opcao('para', '') || '').trim().toLowerCase();
  const seco = opcao('seco', false) === true;
  const empurrar = opcao('empurrar', false) === true;
  const tag = String(opcao('tag', '') || '').trim();
  const escolas = String(opcao('escolas', '') || '').split(',').map((e) => e.trim()).filter(Boolean);
  const semEscolas = opcao('sem-escolas', false) === true;
  const destinoPedido = String(opcao('destino', '') || '').trim();

  if (!['beta', 'prod'].includes(para)) {
    throw new Error('--para tem de ser beta ou prod (a leaf não é destino de promoção)');
  }
  /* A PROD EXIGE TAG. Não é cerimónia: é o que permite responder «que versão está no ar?» com um
   * nome em vez de uma sha, e é o que o rollback usa («recuar é promover a sha anterior»). */
  if (para === 'prod' && !tag) throw new Error('--para prod exige --tag (ex.: prod-2026-12-10.1)');
  if (tag && !/^prod-\d{4}-\d{2}-\d{2}\.\d+$/.test(tag)) {
    throw new Error('a tag tem a forma prod-AAAA-MM-DD.N — recebi «' + tag + '»');
  }
  /* «NENHUMA ESCOLA» É UM ESTADO, E PRECISA DE NOME. Na produção ele é o estado real desde o
   * expurgo de 07/12/2026 — e o comando, sem esta saída, obrigava a inventar uma escola para poder
   * promover o motor, o que poria uma escola de teste no ambiente que só serve clientes. Só a prod
   * o aceita: um beta sem escolas não ensaia nada. */
  if (semEscolas && escolas.length) {
    throw new Error('--sem-escolas e --escolas dizem coisas contrárias — escolha uma');
  }
  if (semEscolas && para !== 'prod') {
    throw new Error('--sem-escolas só vale para a prod: um ' + para + ' sem escolas não ensaia nada');
  }
  if (!escolas.length && !semEscolas) {
    throw new Error('informe --escolas (as escolas daquele ambiente), ou --sem-escolas quando o'
      + ' ambiente ainda não tem nenhuma (só a prod o aceita)');
  }

  const env = lerEnv();
  const factos = {
    kvLeaf: env.CLOUDFLARE_KV_ID_LEAF, kvBeta: env.CLOUDFLARE_KV_ID_BETA,
    kvProd: env.CLOUDFLARE_KV_ID_PROD, subdominioBeta: env.LASTRO_BETA_SUBDOMINIO,
    contaLeaf: env.CLOUDFLARE_ACCOUNT_ID_LEAF, contaBeta: env.CLOUDFLARE_ACCOUNT_ID_BETA,
    contaProd: env.CLOUDFLARE_ACCOUNT_ID_PROD,
  };

  const shaDaOrigem = git(['rev-parse', 'HEAD']);
  const origem = git(['config', '--get', 'remote.origin.url'])
    .replace(/^git@github\.com:/, '').replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, '');
  if (!/^[^/]+\/[^/]+$/.test(origem)) throw new Error('não consegui ler o repositório de origem');

  const destino = destinoPedido ? path.resolve(destinoPedido) : path.resolve(RAIZ, '..', 'danca-' + para);
  if (fs.existsSync(destino) && fs.readdirSync(destino).length) {
    throw new Error('o destino «' + destino + '» já existe e não está vazio');
  }

  /* ── A ÁRVORE ASSENTA EM CIMA DO DESTINO, E NÃO NUMA HISTÓRIA NOVA (07/12/2026) ────────────
   *
   * O QUE ESTAVA ERRADO, e foi medido com três pushes no `danca-beta`:
   *   · o primeiro push, para um repositório VAZIO, disparou o CI;
   *   · um force-push sobre história NÃO RELACIONADA não disparou nada;
   *   · um commit NORMAL disparou — e o `conferir-promocao.js` RECUSOU-O, porque não tinha o
   *     marcador `Promovido-de:`.
   *
   * Juntas as três: o destino só pode publicar o que chegou por force-push, e é o force-push que
   * não dispara o CI. O único caminho que o portão aceita era o único em que o portão não corria.
   * Uma promoção aterrava sem deploy e sem guarda, e o sintoma — repositório mudado, ambiente a
   * servir a versão anterior — é indistinguível de sucesso.
   *
   * A CORREÇÃO. Em vez de `git init` e história nova, a árvore do destino é reconstruída em cima
   * do `main` que lá está: fetch, reset, apagar o que estava, escrever o que viaja, commit. O push
   * passa a FAST-FORWARD, portanto o CI dispara como em qualquer commit e o marcador continua a
   * existir para o portão. Ganha-se ainda o encadeamento: passa a ver-se a sequência de promoções,
   * que se perdia a cada `git init`.
   *
   * A CREDENCIAL NÃO SE GUARDA AQUI. O URL do destino vem do ambiente (`DESTINO_REMOTO`), posto
   * por quem chama — o workflow da leaf, com o PAT que só escreve naquele repositório. Este
   * ficheiro nunca lê o `.env` para uma credencial de escrita, e o push continua a ser do chamador
   * (`git push destino main`), agora sem `--force`.
   */
  if (empurrar && !seco) {
    const remoto = String(process.env.DESTINO_REMOTO || '').trim();
    if (!remoto) {
      throw new Error('para --empurrar é preciso DESTINO_REMOTO (o URL do repositório do destino,'
        + ' com a credencial no ambiente): a árvore assenta em cima do `main` que lá está, e isso'
        + ' exige um fetch. Sem ele o push seria de história nova e o CI do destino não correria.');
    }
    fs.mkdirSync(destino, { recursive: true });
    const d = (args, tolerante) => {
      try {
        return execFileSync('git', args, { cwd: destino, encoding: 'utf8', stdio: 'pipe' }).trim();
      } catch (e) {
        if (tolerante) return '';
        throw e;
      }
    };
    d(['init', '-q', '-b', 'main']);
    d(['remote', 'add', 'destino', remoto]);
    /* UM FETCH QUE FALHA NÃO É UM DESTINO VAZIO, e o código tratava os dois como a mesma coisa.
     *
     * Medido a 07/12/2026, a promover para o beta: com o PAT da LEAF em `DESTINO_REMOTO` — que não
     * lê o repositório privado do beta —, o `fetch` respondeu 404, o `rev-parse` não achou
     * `FETCH_HEAD`, e o ramo de baixo anunciou «o destino está vazio» e criou uma RAIZ nova. O
     * sintoma foi um push recusado por non-fast-forward. Mas podia ter sido outro: um destino que
     * ninguém empurrou desde sempre teria ACEITADO, e a história encadeada que este ramo existe
     * para preservar teria sido substituída em silêncio, com o CI a disparar e tudo.
     *
     * É a mesma família do «está aqui?» contra «existe?»: a pergunta «o destino está vazio?» foi
     * respondida com «não consegui ler o destino». Os dois casos distinguem-se pela MENSAGEM, e só
     * por ela — um repositório vazio não tem a ref («couldn't find remote ref»), um inacessível não
     * se lê («not found», «403», «authentication failed»). O que não for o primeiro ABORTA. */
    try {
      execFileSync('git', ['fetch', '-q', 'destino', 'main'],
        { cwd: destino, encoding: 'utf8', stdio: 'pipe' });
    } catch (e) {
      const saida = [e.stderr, e.stdout, e.message].map((x) => String(x || '')).join('\n');
      if (!/couldn't find remote ref/i.test(saida)) {
        throw new Error('não li o `main` do destino: ' + (saida.split('\n').find((l) => l.trim()) || '')
          + '\n  Isto NÃO é um destino vazio — um repositório vazio responde «couldn\'t find remote'
          + ' ref». A credencial de `DESTINO_REMOTO` não serve para este repositório, e promover'
          + ' assim criaria um commit de RAIZ em vez de assentar em cima do que lá está.');
      }
    }
    const temAnterior = d(['rev-parse', '--verify', '-q', 'FETCH_HEAD'], true) !== '';
    if (temAnterior) {
      d(['reset', '-q', '--hard', 'FETCH_HEAD']);
      /* O QUE ESTAVA E JÁ NÃO VIAJA TEM DE SAIR. `git rm -r .` apaga do disco e do índice, e é o
       * que faz a árvore do destino ser IGUAL à promoção em vez de «a promoção por cima de
       * sobras». Sem isto, um ficheiro retirado da lista de inclusão ficaria lá para sempre. */
      d(['rm', '-r', '-q', '--ignore-unmatch', '.']);
      /* ── O ELO QUE LÁ ESTAVA NÃO SE APAGA: ELE É A MEMÓRIA DAQUELA CASA (08/12/2026) ─────────
       *
       * `git rm -r .` deixa a árvore pronta para receber a promoção — e leva consigo o que não
       * viaja. O `escola/<slug>/indice.json` não viaja (é a memória do DESTINO, não da origem: a
       * `breu` da produção tem uma história, a `breu` do beta tem outra), e foi assim que uma
       * promoção com `--sem-escolas` apagou os dois elos do `danca-prod`. Sem eles, o acervo
       * regenerou-se a dizer `expurgada: false` e o painel passou a mostrar duas escolas VIVAS que
       * já não existiam.
       *
       * A regra é a da proveniência: o que o destino já sabia de si próprio não se deita fora por
       * uma promoção. Os elos do destino voltam ao índice ANTES de a árvore nova ser escrita, e o
       * que viaja da origem só entra nos sítios onde o destino não tinha nada — ver a escrita,
       * mais abaixo. */
      const elosDoDestino = d(['ls-tree', '-r', '--name-only', 'FETCH_HEAD'], true).split('\n')
        .filter((f) => /^escola\/[^/]+\/indice\.json$/.test(f));
      if (elosDoDestino.length) {
        d(['checkout', 'FETCH_HEAD', '--'].concat(elosDoDestino));
        console.log('  preservados ' + elosDoDestino.length + ' elo(s) do destino: '
          + elosDoDestino.map((f) => f.split('/')[1]).join(', '));
      }
      console.log('  assenta em cima de ' + d(['rev-parse', '--short', 'FETCH_HEAD'])
        + ' (o `main` do destino) — o push será fast-forward, e o CI dispara');
    } else {
      console.log('  o destino está vazio: este será o primeiro commit');
    }
  }

  const todos = git(['ls-files']).split('\n').filter(Boolean);

  /* AS ESCOLAS TÊM DE EXISTIR NA ORIGEM. Promover uma escola que não está lá daria um ambiente com
   * metade de uma escola — e o `montar-publicacao` falharia só no fim, a gerar. */
  const existentes = new Set(todos.filter((f) => f.startsWith('escola/') && f.split('/').length > 2)
    .map((f) => f.split('/')[1]));
  const faltam = escolas.filter((e) => !existentes.has(e));
  if (faltam.length) {
    throw new Error('estas escolas não existem na origem: ' + faltam.join(', ')
      + ' (existem: ' + [...existentes].sort().join(', ') + ')');
  }

  /* QUEM SERVE AS ESCOLAS QUE VÃO — lido uma vez, antes da lista de inclusão (08/12/2026). `null`
   * quer dizer «não consegui saber», e nesse caso os genéricos de todos os professores viajam: é o
   * comportamento antigo, e é o lado seguro de errar. Ver `professoresDasEscolas`. */
  PROFESSORES_DAS_ESCOLAS = professoresDasEscolas(escolas);
  if (escolas.length && PROFESSORES_DAS_ESCOLAS === null) {
    console.log('  atenção: não li o professor de alguma escola — os ficheiros genéricos de TODOS os'
      + ' professores viajam (comportamento antigo, o lado seguro de errar)');
  }

  /* ── A PRODUÇÃO SÓ RECEBE ESCOLA DE CLIENTE (07/12/2026) ────────────────────────────────────
   *
   * A DECISÃO É DELA, e as palavras são dela: «as escolas de teste devem viver só na leaf e no
   * beta; nascem na leaf, passam ao beta e morrem antes da produção». A produção serve clientes que
   * pagam, e uma escola de ensaio lá dentro não é um ficheiro a mais — é dado de ensaio no sítio
   * onde alguém procura o dado de um cliente.
   *
   * PORQUE É QUE ISTO É UM PORTÃO E NÃO UMA NOTA. A promoção desta semana mostrou o caminho: o
   * beta é onde as escolas de ensaio continuam vivas, e `--escolas` é livre. Bastava escrever
   * `--para prod --escolas breu,clablun` para as duas irem. Nada no comando se opunha, e o erro
   * seria descoberto depois do deploy — a família de sempre.
   *
   * A NATUREZA MORA NO ELO (`escola/<slug>/indice.json`), e não no KV. O estado comercial
   * (`aguardando`/`ativa`/`suspensa`) vive em `bastidores/<escola>/comercial`, e o promotor não o
   * pode ler: ele é offline e determinístico de propósito, e um portão que dependesse da rede
   * deixaria de valer quando a rede falhasse. A natureza é outra pergunta — «esta escola é de um
   * cliente ou de ensaio?» — e é uma decisão, não um estado que se altera sozinho: fica no elo, que
   * viaja com a árvore.
   *
   * FALHA FECHADO. Sem `natureza` declarada, a escola NÃO vai para a produção, e a recusa nomeia-a.
   * O contrário — presumir cliente — poria uma escola de ensaio lá dentro no dia em que alguém
   * esquecesse o campo, e é exactamente o que este portão existe para impedir. */
  if (para === 'prod') {
    const naturezaDe = (escola) => {
      const f = path.join(RAIZ, 'escola', escola, 'indice.json');
      if (!fs.existsSync(f)) return { lido: false, natureza: null };
      try { return { lido: true, natureza: JSON.parse(fs.readFileSync(f, 'utf8')).natureza || null }; }
      catch (e) { return { lido: false, natureza: null }; }
    };
    const recusadas = escolas
      .map((e) => ({ escola: e, ...naturezaDe(e) }))
      .filter((x) => x.natureza !== 'cliente');
    if (recusadas.length) {
      throw new Error('a produção só recebe escola de CLIENTE, e estas não o são:\n'
        + recusadas.map((x) => '    · ' + x.escola + ' — '
          + (x.lido === false ? 'o elo `escola/' + x.escola + '/indice.json` não existe ou não é legível'
            : x.natureza === null ? 'não declara `natureza` no elo'
              : 'declara `natureza: ' + x.natureza + '`')).join('\n')
        + '\n  As escolas de ensaio vivem na leaf e no beta, e morrem antes da produção'
        + ' (decisão da proprietária, 07/12/2026). Para promover o motor sem escola nenhuma,'
        + ' use `--sem-escolas`.');
    }
  }

  const aceites = new Set();
  for (const f of todos) {
    for (const { pasta, filtro } of PASTAS) {
      if (!f.startsWith(pasta + '/')) continue;
      if (filtro && !filtro(f, escolas)) break;
      aceites.add(f);
      break;
    }
  }
  for (const f of FICHEIROS) if (todos.includes(f)) aceites.add(f);
  for (const w of WORKFLOWS) if (todos.includes('.github/workflows/' + w)) aceites.add('.github/workflows/' + w);
  for (const f of todos) if (f.startsWith('.github/actions/')) aceites.add(f);
  for (const f of todos) if (SCRIPTS.some((p) => f.startsWith(p))) aceites.add(f);

  const configuracoes = todos.filter((f) => /^wrangler\.[a-z0-9-]+\.jsonc$/.test(f));
  for (const c of configuracoes) aceites.add(c);

  const lista = [...aceites].sort();
  /* O MARCADOR NÃO PODE AFIRMAR UMA PROCEDÊNCIA FALSA, e é só com `--empurrar` que ele é escrito.
   *
   * Este comando lê o DISCO e o commit do destino diz `Promovido-de: …@<sha do HEAD>`. Com um
   * ficheiro por commitar, o destino recebe conteúdo que não está em `sha` nenhuma — e o marcador
   * passa a afirmar uma proveniência que não tem esse conteúdo, que é o pior defeito que esta casa
   * admite. Aconteceu a 07/12/2026: 20 ficheiros com alterações por commitar viajaram rotulados com
   * a sha `db880ceb`, onde não existem.
   *
   * A RECUSA VIVE AQUI E NÃO NO INÍCIO, por uma razão medida: sem `--empurrar` não há marcador
   * nenhum — a árvore é um ensaio, e as provas precisam de a construir com o worktree sujo (é o que
   * um `pre-commit` é). Recusar mais cedo tornava esta ferramenta inutilizável no sítio onde ela é
   * chamada. O que se confere é a AFIRMAÇÃO, e ela só existe com `--empurrar`.
   */
  if (empurrar) {
    const sujos = new Set(git(['status', '--porcelain', '--untracked-files=no'])
      .split('\n').filter((l) => l.trim()).map((l) => l.slice(2).trim()));
    const naoVersionados = new Set(git(['ls-files', '--others', '--exclude-standard'])
      .split('\n').filter(Boolean));
    const viajamSujos = lista.filter((f) => sujos.has(f) || naoVersionados.has(f));
    if (viajamSujos.length) {
      throw new Error('a árvore tem ' + viajamSujos.length + ' ficheiro(s) que viajam por commitar: '
        + viajamSujos.slice(0, 4).join(', ')
        + ' — o marcador afirmaria a sha do HEAD, que não tem esse conteúdo; commite primeiro');
    }
  }

  /* O MODO FAZ PARTE DA ÁRVORE. `git ls-files -s` é a única fonte que sabe o que é executável, e
   * sem ele o `writeFileSync` escreve 0644 em tudo. Medido no beta: 20 executáveis na origem, 0 no
   * destino, e o `derivados` parou em «tools/hash-ciclo.sh: Permission denied». */
  const modos = new Map();
  for (const l of git(['ls-files', '-s']).split('\n').filter(Boolean)) {
    const m = /^(\d{6}) [0-9a-f]+ \d+\t(.+)$/.exec(l);
    if (m) modos.set(m[2], m[1]);
  }
  const manifesto = { origem, sha: shaDaOrigem, para, tag: tag || null,
    escolas: escolas.slice().sort(), gerado_em: new Date().toISOString(), ficheiros: {} };

  let bytes = 0;
  for (const rel of lista) {
    /* O ELO DA ORIGEM NÃO SOBRESCREVE O DO DESTINO (08/12/2026). Cada casa tem a sua história, e o
     * elo de uma escola expurgada aqui não é o elo dela expurgada ali — a `breu` da produção nasceu
     * a 07/12 e foi expurgada a 08/12; a do beta tem outra vida. O destino já trouxe os seus para o
     * índice (ver `elosDoDestino`), e sobrescrevê-los seria trocar a memória de uma casa pela de
     * outra. O da origem só entra onde o destino não tem nenhum — uma escola nova. */
    if (/^escola\/[^/]+\/indice\.json$/.test(rel)
      && fs.existsSync(path.join(destino, rel))) continue;
    let conteudo = fs.readFileSync(path.join(RAIZ, rel));
    if (/^wrangler\.[a-z0-9-]+\.jsonc$/.test(rel)) {
      conteudo = Buffer.from(ajustarConfiguracao(conteudo.toString('utf8'), para, factos), 'utf8');
    }
    bytes += conteudo.length;
    const modo = modos.get(rel) || '100644';
    manifesto.ficheiros[rel.split(path.sep).join('/')] = { sha256: sha256(conteudo), bytes: conteudo.length, modo };
    if (seco) continue;
    const abs = path.join(destino, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, conteudo);
    if (modo === '100755') fs.chmodSync(abs, 0o755);
  }

  if (!seco) {
    fs.writeFileSync(path.join(destino, 'MANIFESTO-DA-PROMOCAO.json'),
      JSON.stringify(manifesto, null, 2) + '\n');
  }

  /* O QUE FICOU DE FORA, DITO. Uma promoção que só diga o que levou não se confere; a lista do que
   * ficou é o que permite ver, num relance, que o `experimentos/` não foi por engano. */
  const fora = {};
  for (const f of todos) {
    if (aceites.has(f)) continue;
    const topo = f.split('/')[0];
    fora[topo] = (fora[topo] || 0) + 1;
  }

  console.log('promover: ' + origem + '@' + shaDaOrigem.slice(0, 8) + ' → ' + para
    + (seco ? '  (SECO: nada escrito)' : '  → ' + destino));
  console.log('  escolas: ' + (escolas.length ? escolas.join(', ') : '(nenhuma — --sem-escolas)'));
  console.log('  ficheiros: ' + lista.length + ' · ' + (bytes / 1024 / 1024).toFixed(1) + ' MB');
  console.log('  configurações: ' + configuracoes.join(', '));
  console.log('  ficou de fora: ' + Object.entries(fora).sort((a, b) => b[1] - a[1])
    .map(([d, n]) => d + ' (' + n + ')').join(', '));

  if (seco) return;

  if (!empurrar) {
    console.log('\n  Árvore escrita. Para a transformar num commit com o marcador:');
    console.log('    node tools/promover.js --para ' + para + ' --escolas ' + escolas.join(',')
      + (tag ? ' --tag ' + tag : '') + ' --destino ' + destino + ' --empurrar');
    return;
  }

  /* ── O COMMIT E O MARCADOR ────────────────────────────────────────────────────────────────
   * `git init` numa árvore nova dá história linear de um commit por promoção, que é o que a §7
   * pede («recuar é promover a sha anterior»). O marcador `Promovido-de:` é o que o guarda do
   * destino exige, e a sha é a da ORIGEM — é ela que responde «de onde veio isto?».
   *
   * O PUSH CONTINUA A SER DO CHAMADOR — `git push destino main`, agora sem `--force`, porque o
   * commit assenta em cima do que lá estava. A credencial chegou por `DESTINO_REMOTO` e não fica
   * guardada em ficheiro nenhum deste repositório. */
  const r = (args) => execFileSync('git', args, { cwd: destino, encoding: 'utf8', stdio: 'pipe' });
  r(['add', '-A']);
  /* O `git add` só regista o bit se `core.fileMode` o deixar, e o silêncio dele é o mesmo do
   * `writeFileSync`. Confere-se no ÍNDICE, que é o que vai para o commit. */
  const esperados = lista.filter((rel) => (modos.get(rel) || '') === '100755').length;
  const noIndice = r(['ls-files', '-s']).split('\n').filter((l) => l.startsWith('100755 ')).length;
  if (esperados !== noIndice) {
    throw new Error('o índice do destino tem ' + noIndice + ' executáveis e a origem tem '
      + esperados + ' — o bit de execução perdeu-se (core.fileMode?)');
  }
  r(['-c', 'user.name=promover', '-c', 'user.email=promover@localhost', 'commit', '-q', '-m',
    'promover(' + para + '): ' + origem + '@' + shaDaOrigem.slice(0, 8) + '\n\n'
    + 'Promovido-de: ' + origem + '@' + shaDaOrigem + '\n'
    + (tag ? 'Tag: ' + tag + '\n' : '')
    + 'Escolas: ' + (escolas.length ? escolas.join(', ') : 'nenhuma') + '\n'
    + 'Ficheiros: ' + lista.length + '\n\n'
    + 'Gerado por tools/promover.js. O MANIFESTO-DA-PROMOCAO.json tem o sha256 de cada ficheiro.\n']);
  console.log('\n  commit criado em ' + destino + ', com o marcador «Promovido-de:».');
  console.log('  Para publicar:  git -C ' + destino + ' push destino main   (fast-forward, sem --force)');
}

if (require.main === module) {
  try {
    main();
  } catch (e) {
    console.error('promover: ' + e.message);
    process.exit(1);
  }
}

module.exports = { ajustarConfiguracao, escolaDoCaminho, temOEscola, professoresDasEscolas,
  professorDoCaminho, PASTAS, FICHEIROS, WORKFLOWS, SCRIPTS };

'use strict';

/**
 * raiz.js — o Worker RAIZ do sistema (`danca.padd.com.br`; o `danca.tmenegaz77.workers.dev`
 * continua a responder, mas é endereço técnico e não se mostra a ninguém).
 *
 * É a porta de entrada do sistema, NÃO uma escola: serve a apresentação «Sistema Lastro» + o
 * botão «Criar nova escola», e NADA mais. Todo acesso é atrás de senha — a `SENHA_RAIZ`
 * (secret do Worker, vinda de `tools/.senhas-locais` na hora do deploy), porque criar uma
 * escola é privilégio da pesquisadora. Aqui não há «Área do Professor»: isso é do pacote
 * de cada escola, não da raiz.
 *
 * O «Criar nova escola» chama `provisionar-escola.js`, que cria o Worker e o subdomínio
 * da escola no Cloudflare e devolve o URL. A raiz só decide; não cria conteúdo pedagógico.
 */

const { criarEscola, dispararCriacao, slugificar, desfazerPlaceholder, lerRegistoDoDono } =
  require('./provisionar-escola.js');
/* O CADASTRO DA ESCOLA E DO PROFESSOR PRINCIPAL (25/11/2026) — as regras, e as chaves do KV em que
 * os dados pessoais ficam. Fora do índice versionado, por decisão declarada: a verificação 7 do
 * `check-indices` proíbe `email` e `telefone` nos índices do acervo, e o CPF e o CNPJ não têm
 * melhor sorte — o repositório é público para quem tem o token.
 *
 * A METADE DO SERVIDOR (gravar/ler) está aqui em baixo, no `gravarCadastro`: ela precisa do KV, e
 * o núcleo não sabe o que é um KV. */
const cadastroDaEscola = require('../nucleo/cadastro-da-escola.js');
const correio = require('./correio.js');
/* A COMPOSIÇÃO COMERCIAL (25/11/2026) — os planos, a capacidade e a conta, de uma fonte só
 * (`biblioteca/comercial/planos.json`). Nenhum preço se escreve em código. */
const comercial = require('../nucleo/comercial.js');
const escolaDoConsultor = require('../nucleo/escola-do-consultor.js');
/* AS COTAS DA CONSULTORIA (25/11/2026) — ver `motor/nucleo/cotas.js`. */
const cotasDoNucleo = require('../nucleo/cotas.js');
const cobrancasDoNucleo = require('../nucleo/cobrancas.js');
/* O CONTADOR DE AULAS (25/11/2026). Dois módulos porque são duas responsabilidades: o NÚCLEO soma e
 * decide (puro), e o da escola sabe onde a cópia mora. Aqui só se lê a cópia — a raiz não reconcilia,
 * porque não vê o ASSETS de escola nenhuma. */
const contadorDeAulas = require('../nucleo/contador-de-aulas.js');
const { chaveDaContagem } = require('./contador-da-escola.js');
/* O MONITOR (17/11/2026) — as cotas dos três fornecedores, a receita e o impacto da migração.
 * Vive no núcleo porque é conta pura: a rota lê os dados (GitHub, KV, livro) e ele responde. */
const monitoramento = require('../nucleo/monitoramento.js');
/* O QUE O MONITOR LÊ DO MUNDO — GitHub, KV — separado da CONTA, para a conta se medir sem rede. */
const leituraDoMonitor = require('./leitura-do-monitor.js');
const analiticaDoCf = require('./analitica-cloudflare.js');
/* O diagnóstico do endereço próprio (`/api/dominio`) — o mesmo módulo que o provisionamento usa
 * para criar o registo e a rota. É de propósito: o diagnóstico não pode ter uma segunda opinião
 * sobre o que é «ter endereço». */
const dominioDaEscola = require('./dominio-da-escola.js');
/* QUE REPOSITÓRIO É ESTE (06/12/2026) — a criação de escola dispara o workflow, e o
 * `danca` é o da leaf: no beta tem de ser o do beta. */
const { doGitHub } = require('./ambiente-do-github.js');
/* O NOME DO SEGREDO PODE VIR COM O SUFIXO DO AMBIENTE (07/12/2026) — ver o módulo. */
const { credenciaisDoAmbiente } = require('./credenciais-do-ambiente.js');
/* O ENDEREÇO DE QUEM CRIA (11/12/2026) — a escola nasce com a rede de quem a criou, e é a 0a. A
 * leitura é a MESMA da ponte (`motor/nucleo/rede-do-pedido.js`): `CF-Connecting-IP` ganha ao
 * `X-Forwarded-For`, e da cadeia só se guarda o primeiro. Duas cópias da regra divergiriam. */
const { redeDoPedido } = require('../nucleo/rede-do-pedido.js');
/* A LISTA DE ENDEREÇOS DA ESCOLA — o mesmo módulo que a ponte consulta no portão, e de propósito:
 * quem escreve a casa e quem a lê têm de ser a mesma opinião sobre o que é uma linha `casa`. */
const acessosDaRede = require('./acessos.js');
const { excluirEscola, apagarChavesDeEscola, prefixosDaEscola } = require('./expurgar-escola.js');
const {
  listarEscolas, listarEscolasPeloIndice, listarProfessores, listarProfessoresPeloIndice,
  apagarEscolaDoRepo, lerArquivo, auditarProvenienciaDaEscola,
  pendenciaDoKv, comResolucaoDoKv, atualizarIndiceDaEscola, commitDoRetratoDaEscola,
} = require('./repo-escola.js');
const painel = require('./painel-html.js');
/* O RELÓGIO DA CASA — o mesmo que desenha as tabelas do painel (16/11/2026). */
const fuso = require('../nucleo/fuso.js');
/* O CONVITE DE RECRIAÇÃO (16/11/2026) — o token, o hash e o prazo. O núcleo é puro: quem guarda
 * no KV e quem envia o e-mail são as funções abaixo, e é de propósito — o mesmo token tem de
 * poder ser medido sem um Worker à frente. */
const convite = require('../nucleo/convite.js');
/* QUEM RESPONDE PELA ESCOLA — a leitura do elo é UMA, e é a que o painel e as duas metades do
 * expurgo já usam (16/11/2026). A recriação precisa dela para saber de quem são os arquivos que
 * vai criar: uma segunda leitura do mesmo elo seria uma segunda opinião sobre o mesmo professor. */
const { responsavelDoInventario } = require('../nucleo/indices.js');
/* O ÚLTIMO RETRATO DA ESCOLA E O QUE DELE CABE NO PLANO NOVO (16/11/2026). O núcleo decide (quem
 * fica, quem sai, e a frase do aviso); o Worker lê o commit e o índice, e o `tools/retrato` escreve
 * os ficheiros no runner. Uma segunda conta da capacidade no cliente diria outro número. */
const retrato = require('../nucleo/retrato.js');
/* AS MENSALIDADES — o livro do que foi pago, mês a mês, e a situação de cada escola (16/11/2026).
 * O núcleo é puro: quem lê o KV e quem desenha a página são as funções abaixo. */
const mensalidades = require('../nucleo/mensalidades.js');
/* QUEM QUER FALAR CONOSCO (18/11/2026) — o pedido do «Fale conosco»: a regra no núcleo, a caixa de
 * entrada no KV, e a lista no painel. O núcleo valida e carimba; aqui só se lê e se grava. */
const contato = require('../nucleo/contato.js');
/* O MANIPULADOR É O MESMO DO WORKER DAS ESCOLAS (18/11/2026). O rodapé com o «Fale conosco» existe
 * nos dois mundos, e duas cópias do mesmo POST divergiriam no primeiro dia em que uma fosse
 * corrigida — com o sintoma pior possível: funcionar numa tela e mentir na outra. O que muda entre
 * os dois é só o contador do correio, que é passado daqui. */
const contatoDoSite = require('./contato-do-site.js');
/* O CONSULTOR (25/11/2026) — quem atende as escolas, e a porta que ele abre.
 *
 * A regra é do núcleo (`nucleo/consultores.js`, puro) e o registo vive no KV
 * (`./consultores-da-casa.js`). O que fica nesta página é o que só ela tem: as rotas, e a recusa
 * de as servir no endereço público — `/consultores` não está na lista `publicoPermitido`, e é a
 * mesma parede que já fecha `/api/escolas` e o `/financeiro`. */
const consultores = require('../nucleo/consultores.js');
const consultoresDaCasa = require('./consultores-da-casa.js');

/* A CONTA E O REPOSITÓRIO SÃO DO AMBIENTE, E NÃO UMA FRASE FEITA NO CÓDIGO (07/12/2026).
 *
 * Esta constante era `2628f36f…` — a conta da PRODUÇÃO — e o valor era usado em oito sítios
 * independentemente do ambiente em que o Worker corria. O sintoma apareceu no painel da leaf e do
 * beta, medido: «o GraphQL respondeu com erro: not authorized for that account». O token instalado
 * era o da conta certa; a conta PERGUNTADA era a da produção. Nada falhava alto — o painel abria e
 * dizia que não mediu.
 *
 * O MESMO defeito, do mesmo passo (8b), ficou no `DONO`/`REPO`: vinte e nove referências literais,
 * e com elas o painel da PRODUÇÃO lia o repositório da LEAF. Funcionava porque o repositório é
 * público — ou seja, funcionava por acidente, e o acidente é exactamente o que a decisão dela
 * proíbe: «a prod não pode ter acesso a leaf e a beta», e ler é acesso.
 *
 * Os três passam a vir do `env`, com estes valores como omissão para o ambiente que não os declara.
 */
const CONTA_PADRAO = '2628f36f9f72bd539b417dcb173d1f12';

/**
 * A CASA EM QUE SE ESTÁ — `leaf`, `beta` ou `prod`, lida da `var` do Worker (07/12/2026).
 *
 * O painel é o MESMO código nos três ambientes, e até hoje era o mesmo HTML **byte a byte**: nada
 * no ecrã dizia onde se estava. Medido: os três serviam 134 537 bytes idênticos. Quem abre três
 * separadores edita naquele que acha que é a leaf e está no da produção — e não há aviso nenhum.
 *
 * O VALOR VEM DA `var`, e não de uma classe no HTML: uma etiqueta escrita à mão seria uma segunda
 * fonte de verdade, e no primeiro deploy trocado mentiria com toda a confiança. Sem a `var`, NÃO SE
 * DESENHA NADA — uma casa inventada é pior do que casa nenhuma.
 *
 * Devolve `'leaf'`, `'beta'`, `'prod'` ou `''`.
 */
function casaDoAmbiente(env) {
  const v = String((env && env.AMBIENTE) || '').trim().toLowerCase();
  return ['leaf', 'beta', 'prod'].includes(v) ? v : '';
}

/** O distintivo, para quem o quiser compor à mão. Texto vindo do `env`, e portanto escapado. */
function distintivoDaCasa(casa) {
  if (!casa) return '';
  const nome = { leaf: 'Leaf', beta: 'Beta', prod: 'Prod' }[casa] || casa;
  return '<span class="casa" data-casa="' + casa + '" title="Ambiente: ' + nome
    + '">' + nome + '</span>';
}

/** A conta do Cloudflare deste ambiente — a `var` quando existe, a omissão quando não. */
function contaDoCloudflare(env) {
  const daVar = String((env && env.CLOUDFLARE_ACCOUNT_ID) || '').trim();
  return daVar || CONTA_PADRAO;
}
const REF = 'main';

/* O PRAZO DE EXPURGO MUDOU DE CASA E DE FONTE (16/11/2026).
 *
 * Ele era uma constante de três minutos (`PRAZO_EXPURGO_MS`), e lia-se a par de um `desde` escrito À MÃO num ficheiro
 * versionado (`raiz/escolas-habilitadas.json`). Duas coisas erradas de uma vez: a data que decide
 * o apagamento de uma escola era digitada por alguém, e o ficheiro já não tinha nenhuma escola
 * dentro — a varredura passava de cinco em cinco minutos a não fazer nada, em silêncio.
 *
 * Agora o prazo vem de `carenciaAte` (três meses, contados do `desabilitadaEm` que o PRÓPRIO
 * sistema grava ao desabilitar), e o regime de teste é um só interruptor — ver
 * `CARENCIA_DE_TESTE_MINUTOS`, junto de `MESES_DE_CARENCIA`. */

/**
 * OS SCRIPTS DE CONFRANÇA — de quem pode ser uma rota que a casa criou (15/11/2026).
 *
 * O `env.SHARD_SCRIPT` é a declaração de que este sistema serve escolas por um shard. Vazio (o
 * regime de um Worker por escola), a lista fica só com o script da própria escola — como era.
 *
 * A lista é DECLARADA no `env` e nunca vem do pedido: é a diferença entre «esta rota é desta casa»
 * e «apaga a rota que o visitante disser». É a mesma disciplina da marca do registo DNS.
 */
function scriptsDeConfianca(env) {
  const shard = String((env && env.SHARD_SCRIPT) || '').trim();
  return shard ? [shard] : [];
}

/**
 * A COMPARAÇÃO DE DOIS SEGREDOS, sem devolver o tempo ao atacante (15/11/2026).
 *
 * Um `a === b` sai no primeiro byte diferente, e a diferença de tempo — nanossegundos, mas real —
 * diz a quem mede quantos caracteres já acertou. Aqui percorre-se sempre o comprimento todo, e o
 * resultado acumula-se sem curto-circuito.
 *
 * O comprimento diferente responde `false` DEPOIS de percorrer o mais curto: o tempo já não
 * distingue onde a diferença está, e só diz que os comprimentos não batem (que é informação que um
 * atacante tem de qualquer forma, ao tentar).
 */
function mesmoSegredo(a, b) {
  const x = String(a == null ? '' : a);
  const y = String(b == null ? '' : b);
  const n = Math.max(x.length, y.length);
  let diferente = x.length === y.length ? 0 : 1;
  for (let i = 0; i < n; i += 1) {
    diferente |= (x.charCodeAt(i) || 0) ^ (y.charCodeAt(i) || 0);
  }
  return diferente === 0;
}

/** O freio da raiz: sem a senha, nada se vê (nem a página, nem a rota de criar). */
function autorizado(request, env) {
  const senha = env && env.SENHA_RAIZ;
  if (!senha) return false;
  const esperado = 'Basic ' + btoa('tmenegaz:' + senha);
  return request.headers.get('Authorization') === esperado;
}

/* O ANDAIME `escolas-habilitadas.json` SAIU (16/11/2026), e não foi substituído por outro
 * ficheiro: foi substituído por uma pergunta ao SISTEMA.
 *
 * O QUE ELE ERA: um `{ escola: { habilitada, desde, pagante, worker, kv } }` versionado, que a
 * pesquisadora editava à mão e reimplantava para testar o expurgo. A decisão declarada no
 * `IDEIA-PAINEL-ESCOLA.md` §17.5 era clara — «quando a Produção nascer, este arquivo SAI e a flag
 * passa a viver no ESCOLA.conf» —, e a Produção nasceu. A `habilitada` virou o estado comercial
 * (`ativa`/`suspensa`, com `habilitadaEm`/`desabilitadaEm`), que se muda por um botão e não por
 * um commit; e o `desde` escrito à mão virou o instante em que o sistema suspendeu a escola.
 *
 * O que ele dava de bom, e não se perde: a lista de escolas e a morada de cada uma no Cloudflare.
 * A lista agora vem do `escolasConhecidas` (o mapa do KV mais o índice do acervo), e a morada do
 * `moradaDaEscola`, que já era ela que a resolvia quando o andaime dizia outra coisa.
 */

/** Resposta JSON curta — a raiz responde em JSON a tudo que é rota. */
function responderJson(objeto, status) {
  return new Response(JSON.stringify(objeto), {
    status: status || 200,
    headers: { 'Content-Type': 'application/json;charset=utf-8' },
  });
}

/**
 * AS ESCOLAS DO SISTEMA — lidas do ÍNDICE VERSIONADO, numa requisição.
 *
 * O acervo inteiro (`lerComCache`) custa uma árvore + um `contents/` por escola: doze requisições
 * para desenhar uma lista. Medido nesta página, era isso que a fazia «demorar a carregar».
 *
 * `indices/acervo.json` é DERIVADO e versionado, e o `regerar-indices.yml` refaz e commita a cada
 * push que toque as fontes (expurgo, cadastro de professor, plano, PO, âncora). Ele já traz, por
 * escola, `criada_em`, `expurgada` e `expurgada_em`. Uma requisição, e o dado é o mesmo que a
 * derivação produz — não uma segunda opinião.
 */
async function acervoDoIndice({ token, env }) {
  const texto = await lerArquivo({
    token, ...doGitHub(env), ref: REF, caminho: 'indices/acervo.json',
  });
  if (!texto) throw new Error('indices/acervo.json não existe no repositório');
  let acervo;
  try { acervo = JSON.parse(texto); } catch { throw new Error('indices/acervo.json não é JSON válido'); }
  if (!acervo || !Array.isArray(acervo.escolas)) {
    throw new Error('o índice do acervo não trouxe a lista de escolas');
  }
  return acervo;
}

/** As escolas, já normalizadas para a tela — o recorte do acervo que as listas usam. */
async function escolasDoIndice({ token, env }) {
  const acervo = await acervoDoIndice({ token, env });
  const escolas = acervo.escolas.map((e) => ({
    slug: e.slug,
    nome: e.nome || e.slug,
    professor: e.professor || null,
    // TODOS os professores que o elo do expurgo prova — não só o que ficou gravado no
    // inventário. Numa escola apagada, os ciclos já não existem: é o elo que testemunha.
    professores: Array.isArray(e.professores) ? e.professores : [],
    criada_em: e.criada_em || null,
    expurgada_em: e.expurgada_em || null,
    expurgada: e.expurgada === true,
    expurgos: e.expurgos || 0,
    /* O QUE O EXPURGO GUARDOU (08/12/2026) — ver `reconstruindo`. */
    preservado: Array.isArray(e.preservado) ? e.preservado : [],
  }));
  // A LISTA E OS NOMES SAEM DA MESMA LEITURA. Quem chama usa as duas coisas: a tabela mostra a
  // PESSOA (nome) e ordena por ela; o slug continua a ser a identidade.
  return [escolas, acervo.professores || []];
}

/**
 * A LISTA DE ESCOLAS **COM** O ESTADO COMERCIAL (25/11/2026).
 *
 * A tabela das vivas passou a ter uma coluna que não vem do índice: o estado comercial vive no KV,
 * por escola (`bastidores/<escola>/comercial`). Ler os dois numa função só evita o defeito clássico
 * desta casa — duas leituras, duas opiniões sobre o mesmo instante — e mantém a lista com UMA
 * chamada ao repositório, como antes.
 *
 * A LEITURA DO KV É POR ESCOLA, e são poucas: um `get` por linha da tabela. Não se enumera o
 * namespace (ao contrário da criação, onde a varredura é precisa), porque a lista já sabe os slugs
 * e enumerar traria as chaves de todas as escolas para responder sobre as que estão à vista.
 */
/**
 * A ESCOLA JÁ FOI RECRIADA, E O ÍNDICE AINDA NÃO SABE — «a reconstruir» (16/11/2026).
 *
 * O CASO, e é o passo seguinte do expurgo: ela apaga a `duo`, e dias depois — o professor pagou
 * outra vez — clica «Recriar» na lista das apagadas. A raiz cria a identidade no Cloudflare e
 * dispara o motor; o elo só ganha `recriacao[]` quando o CI corre o `criar-escola.sh`, que é
 * quem vê o índice e o regista. Entre o clique e o commit há a MESMA janela que a criação já
 * conhece, com a agravante de a escola continuar na lista das APAGADAS enquanto já existe.
 *
 * A REGRA É TEMPORAL, e é a de `escola/expurgar.js` (`foiRecriada`), lida ao contrário: o elo diz
 * «apagada em T1»; o registo comercial, que é escrito pela recriação, diz «escrito em T2». Se
 * T2 > T1, o expurgo é passado e a encarnação de agora é nova. **O registo comercial antigo não
 * engana**: ele foi escrito antes do expurgo, e é exactamente isso que T2 > T1 exclui.
 *
 * UMA FUNÇÃO, DOIS CHAMADORES: a lista das apagadas (que esconde a linha) e a das vivas (que a
 * mostra «a nascer»). Duas opiniões sobre o mesmo instante dariam a escola nas duas listas, ou em
 * nenhuma.
 */
function reconstruindo({ comercial, expurgada_em, preservado }) {
  if (!comercial || !expurgada_em) return false;
  /* ── O CONTRATO PRESERVADO NÃO É UMA RECRIAÇÃO (08/12/2026) ─────────────────────────────────
   *
   * O expurgo passou a PRESERVAR o contrato (`expurgoParcial`, ver a rota do expurgo): ele é o
   * plano, o valor e a franquia, e é o que a conta de uma escola apagada mostra. Mas esta função
   * decide «foi recriada» comparando a data do contrato com a data do expurgo — e um contrato
   * preservado TEM data anterior... não: ele tem a data em que o contrato foi escrito pela última
   * vez, que pode ser POSTERIOR ao expurgo de uma encarnação anterior. Foi o que aconteceu à `breu`
   * na produção, medido: expurgada a 27/11 às 09:39, o contrato dela (da vida anterior) tem
   * `atualizadoEm` de 27/11 às 22:25 — e a escola voltou a aparecer como VIVA, com um selo «viva»
   * ao lado de uma conta que não existe.
   *
   * O ELO DIZ QUEM FOI PRESERVADO, e é ele que responde: se o contrato está na lista `preservado`
   * do expurgo, ele é o documento de uma escola que morreu — não a certidão de nascimento de uma
   * que esteja a nascer. Sem esta leitura, guardar o contrato (que é o que ela mandou fazer) e
   * mostrar a escola como viva seriam a mesma coisa. */
  const chaveDoContrato = 'contrato';
  if (Array.isArray(preservado) && preservado.some((p) => String(p).endsWith('/' + chaveDoContrato)
    || String(p).endsWith('/comercial'))) return false;
  const escrito = Date.parse(comercial.atualizadoEm || '');
  const apagada = Date.parse(expurgada_em || '');
  if (!Number.isFinite(escrito) || !Number.isFinite(apagada)) return false;
  return escrito > apagada;
}

/**
 * AS ESCOLAS QUE JÁ EXISTEM E O ÍNDICE AINDA NÃO SABE — «a nascer» (16/11/2026).
 *
 * O DEFEITO, medido hoje: ela criou a escola «Abreu», a criação respondeu 201, e `Escolas vivas`
 * não mostrava nada. E não era um caso dela — eu criei uma escola para diagnosticar e ela também
 * não apareceu, vinte minutos depois.
 *
 * A CAUSA É UMA JANELA, e a janela é o desenho: a raiz cria o Worker e escreve o KV, mas a lista
 * sai de `indices/acervo.json` — DERIVADO, e regerado por um workflow que só corre depois de o
 * `criar-escola` commitar o scaffold. Entre o 201 e o fim do CI, a escola existe no Cloudflare e
 * não existe no índice. Para quem acabou de a criar, «não aparece na lista» lê-se como «não foi
 * criada» — e a nossa mensagem dizia «Escola criada», que é verdade e não serve de nada.
 *
 * O QUE SE ACRESCENTA À LISTA SÃO FACTOS QUE JÁ EXISTEM, e são dois, nesta ordem:
 *
 *   · o MAPA (`escolas/por-host`, KV) — escrito pelo provisionamento quando a escola nasce, e
 *     apagado pelo expurgo. Diz «este sistema serve esta escola»;
 *   · o registo COMERCIAL (`bastidores/<escola>/comercial`) — escrito DEPOIS de o disparo correr
 *     bem, e nunca por um ensaio que falhou a meio. É o que separa «a escola nasceu» de «a criação
 *     foi tentada e desfeita»: o rollback remove o Worker e deixa o mapa para trás.
 *
 * OS DOIS JUNTOS, e não um só, é o que torna a linha honesta: sem o segundo, uma criação abortada
 * apareceria como escola; sem o primeiro, seria preciso enumerar o KV para descobrir candidatos —
 * e a enumeração é a operação que estourou a cota em 18/10/2026.
 *
 * O CUSTO É UMA LEITURA DO MAPA, e uma por candidato. O mapa é uma chave só, e os candidatos são
 * zero em regime normal.
 */
async function escolasANascer({ kv, conhecidas }) {
  if (!kv || typeof kv.get !== 'function') return [];
  let mapa = null;
  try {
    const texto = await kv.get('escolas/por-host');
    mapa = texto ? JSON.parse(texto) : null;
  } catch { return []; }
  if (!mapa || typeof mapa !== 'object') return [];
  /* QUEM O ÍNDICE JÁ CONHECE — E O QUE ISSO QUER DIZER AGORA (16/11/2026).
   *
   * «Conhecida» era o mesmo que «não está a nascer». Deixou de ser: uma escola APAGADA é conhecida
   * do índice (é o elo que guarda a memória de que existiu) e pode estar a ser RECRIADA — a
   * recriação escreve o registo comercial e o elo só ganha `recriacao[]` quando o CI corre. Nessa
   * janela, a escola já existe, e a lista das vivas tem de a mostrar; sem isto, ela ficaria a
   * apagada e invisível ao mesmo tempo, e o clique em «Recriar» pareceria não ter feito nada.
   *
   * O que se guarda é a DATA do último expurgo de cada slug conhecido: é ela que a regra temporal
   * compara com a escrita do registo comercial (`reconstruindo`). */
  const conhecidasPorSlug = new Map((conhecidas || []).map((e) => [e.slug, e]));
  const vistas = new Set();
  const pendentes = [];
  for (const slug of Object.values(mapa)) {
    const limpo = String(slug || '').trim();
    if (!limpo || vistas.has(limpo)) continue;
    vistas.add(limpo);
    const conhecida = conhecidasPorSlug.get(limpo);
    const comercial = await lerComercial(kv, limpo);
    // Sem registo comercial NÃO é uma escola: é o resto de uma criação que falhou. `lerComercial`
    // devolve `ativa` por omissão, e é o `criadoEm` que diz se alguém o escreveu alguma vez.
    if (!comercial || !comercial.criadoEm) continue;
    if (conhecida) {
      /* CONHECIDA E VIVA: a lista do índice já a mostra, e esta função não tem nada a acrescentar.
       * CONHECIDA E APAGADA: só entra se o registo comercial for POSTERIOR ao expurgo — é a
       * recriação a caminho, e é esta a condição que impede o registo da vida anterior de
       * ressuscitar uma escola que continua apagada. */
      if (!conhecida.expurgada) continue;
      if (!reconstruindo({ comercial, expurgada_em: conhecida.expurgada_em,
        preservado: conhecida.preservado })) continue;
    }
    const cadastro = await lerCadastroDaEscola({ PADD_KV: kv }, limpo);
    pendentes.push({
      slug: limpo,
      /* O RUN DO DISPARO, quando ele foi lido de volta no momento da criação. É ele que a linha
       * «a nascer» usa para dar à pessoa um sítio onde olhar quando a fila do Actions não anda —
       * e é a diferença entre «travou» e «está na fila, e é aqui que se vê». */
      disparoRun: comercial.disparoRun || null,
      nome: (cadastro && cadastro.escolaNome) || limpo,
      /* O PROFESSOR NÃO VEM DO CADASTRO: ele é o do elo (`bastidores/<escola>/professores`), e o
       * registo comercial guarda-o quando a escola é criada. Cair no cadastro seria ler um campo
       * que ali não existe — e um nome de professor a menos numa linha é melhor do que um nome
       * errado. */
      professor: comercial.professor || null,
      professores: [],
      criada_em: comercial.criadoEm || comercial.atualizadoEm || null,
      expurgada_em: null,
      expurgada: false,
      expurgos: 0,
      aNascer: true,
    });
  }
  return pendentes;
}

/**
 * O QUE A LISTA DAS VIVAS RECEBE DE CADA ESCOLA — com o veredicto do expurgo já resolvido
 * (16/11/2026).
 *
 * O DEFEITO QUE ISTO CORRIGE, ao pé da letra: «Eu desabilitei a escola Duo, deixei o tempo correr e
 * ela ficou apta para ser apagada. Só que eu fui lá e habilitei a escola novamente e ela continua
 * com a etiqueta dizendo que pode apagar.»
 *
 * A ETIQUETA NÃO MENTIA POR CAUSA DA DATA — MENTIA PORQUE TINHA OPINIÃO PRÓPRIA. O `desabilitadaEm`
 * é um FACTO histórico e não se apaga quando a escola volta a ser habilitada (é a resposta a «já
 * esteve suspensa?»); a página, ao ver a data e o prazo vencido, escrevia «pode apagar» sem
 * perguntar ao estado de agora. Duas regras sobre a mesma pergunta: a que apaga (e que recusava) e
 * a que mostra (e que oferecia). Quem manda é a regra — `estadoDoExpurgo`, a mesma da lista de
 * apagar, da rota e da varredura —, e a página passa a ler apenas o veredicto dela.
 *
 * `expurgavel` e `restanteMs` vêm no estado comercial porque é ali que a página os procura; o
 * `carenciaAte` é o mesmo que sai do veredicto, para a etiqueta de carência não ter uma segunda
 * conta.
 */
function comercialDaLista(comercial, opcoes) {
  const c = comercial || {};
  const veredicto = estadoDoExpurgo(c, opcoes);
  return {
    estado: c.estado,
    plano: c.plano || null,
    planoNome: c.planoNome || null,
    valor: c.valor || null,
    atualizadoEm: c.atualizadoEm || null,
    /* AS DUAS DATAS QUE A LISTA MOSTRA (25/11/2026), e a carência que sai delas. A conta é feita
     * AQUI, uma vez, e não na página: o HTML não sabe que meses têm 28 dias, e uma segunda regra
     * de contagem dentro do desenho divergiria da primeira. */
    habilitadaEm: c.habilitadaEm || null,
    desabilitadaEm: c.desabilitadaEm || null,
    carenciaAte: veredicto.carenciaAte,
    expurgavel: veredicto.pode,
    restanteMs: veredicto.restanteMs,
    desconto: (opcoes && opcoes.desconto) || null,
  };
}

async function escolasDoIndiceComComercial({ token, kv, env }) {
  const [escolas, professores] = await escolasDoIndice({ token, env });
  /* A JANELA DO CI FECHA-SE AQUI: o que existe no Cloudflare e ainda não está no índice entra na
   * lista, marcado — ver `escolasANascer`. */
  const aNascer = await escolasANascer({ kv, conhecidas: escolas });
  for (const e of aNascer) escolas.push(e);
  /* OS DESCONTOS SÃO LIDOS UMA VEZ, e não uma por escola (25/11/2026). Estão numa chave só
   * (`financeiro/descontos`), precisamente para isto: a lista das vivas abre muitas vezes, e uma
   * leitura por linha seria uma leitura por escola em cada abertura — a mesma família de erro que
   * esgotou a cota diária do KV em 18/10/2026. */
  const descontos = await lerDescontos(kv);
  const porEscola = new Map();
  for (const d of descontos) porEscola.set(d.escola, d);
  /* A RÉGUA DE TESTE, uma leitura só para a página inteira. Sem ela, o veredicto da linha e o da
   * lista de apagar mediriam com prazos diferentes no mesmo minuto. */
  const minutos = reguaDoExpurgo(env);
  const regimeDesde = await regimeDeTeste(kv, undefined, minutos);
  const comEstado = [];
  for (const e of escolas) {
    const comercial = await lerComercial(kv, e.slug);
    comEstado.push(Object.assign({}, e, {
      comercial: comercialDaLista(comercial, { regimeDesde, minutos, desconto: porEscola.get(e.slug) || null }),
    }));
  }
  return [comEstado, professores];
}

/**
 * O ELO DE UMA ESCOLA — uma leitura, e só quando alguém abre o registo.
 *
 * O slug é validado ANTES de virar caminho: ele entra numa URL e num `contents/` do GitHub, e um
 * slug com `/` ou `..` leria outro arquivo. A forma vem da mesma regra dos slugs de escola em
 * todo o repositório (`[a-z0-9-]`), e o roteador já a aplica — esta é a segunda barreira.
 */
async function eloDaEscola({ token, slug, fetchImpl, env }) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(String(slug || ''))) return null;
  const texto = await lerArquivo({
    token, ...doGitHub(env), ref: REF, caminho: 'escola/' + slug + '/indice.json', fetchImpl,
  });
  if (!texto) return null;
  try { return JSON.parse(texto); } catch { return null; }
}

/** A página de recusa quando falta o `GITHUB_TOKEN` — dita, não disfarçada de lista vazia. */
function paginaSemToken() {
  return painel.pagina({
    titulo: 'Painel',
    subtitulo: 'A gestão do sistema.',
    atual: 'painel',
    corpo: '<div class="caixa falta">' +
      '<h2>O painel não consegue ler o repositório</h2>' +
      '<p>Falta o <code>GITHUB_TOKEN</code> no Worker da raiz. Sem ele não há índice do acervo — ' +
      'e uma lista vazia aqui diria «nenhuma escola apagada», que seria falso.</p>' +
      '</div>',
  });
}

/**
 * O QUE UM PEDIDO DE «CRIAR ESCOLA» PRECISA TER — e por que isto é uma FUNÇÃO.
 *
 * Aqui havia uma linha só:
 *
 *     if (!nome || !senhaAdmin || !professorNome || !senhaProfessor) → 400
 *
 * Ela estava ERRADA, e a dona do produto levou o erro em 15/10/2026. O formulário oferece DOIS
 * caminhos para o professor — criar um NOVO (nome + sobrenome) ou REUTILIZAR um que já tem
 * pasta —, e a linha exigia o nome nos DOIS. Escolher o professor que já existe e deixar o nome
 * em branco (como o próprio formulário manda, e como ele desabilita o campo) devolvia:
 *
 *     informe o nome da escola, a senha do administrador, o nome e a senha do professor
 *
 * …uma mensagem que **contradizia o formulário** e não dizia QUAL campo faltava: ela recitava os
 * quatro, e quem tinha preenchido três não sabia qual era o quarto. Agora a validação é POR
 * CAMINHO e nomeia o campo que falta, um por vez.
 *
 * A UNICIDADE DO SLUG NÃO MORA AQUI: ela precisa do repositório (`listarProfessores`) para saber
 * o que já existe. Esta função é só a FORMA do pedido — sem I/O, e por isso provável sozinha.
 */
function validarCriacaoEscola(corpo, opcoes) {
  /* `permiteReuso` ENTRA AQUI PORQUE A FRASE DEPENDE DELE (16/11/2026). No público o professor é
   * sempre novo, e uma recusa que diz «ou escolha um professor que já existe» manda a pessoa
   * procurar na tela um caminho que a tela já não tem. A mensagem é parte da regra. */
  const permiteReuso = !opcoes || opcoes.permiteReuso !== false;
  const p = corpo || {};
  const campos = {
    nome: String(p.nome || '').trim(),
    senhaAdmin: String(p.senhaAdmin || p['senha-admin'] || ''),
    professorNome: String(p.professorNome || p['professor-nome'] || '').trim(),
    professorSobrenome: String(p.professorSobrenome || p['professor-sobrenome'] || '').trim(),
    professorExistente: String(p.professorExistente || p['professor-existente'] || '').trim(),
    senhaProfessor: String(p.senhaProfessor || p['senha-professor'] || ''),
  };

  // O que vale nos DOIS caminhos.
  if (!campos.nome) return { ok: false, status: 400, erro: 'informe o nome da escola' };
  if (!campos.senhaAdmin) {
    return { ok: false, status: 400, erro: 'informe a senha do administrador (a direção da escola)' };
  }
  if (!campos.senhaProfessor) return { ok: false, status: 400, erro: 'informe a senha do professor' };

  // O REÚSO TEM PRECEDÊNCIA: se veio um professor escolhido da lista, é ele. O nome em branco
  // é o certo aqui, não um campo esquecido — e exigir o nome deste lado era o defeito.
  if (campos.professorExistente) return { ok: true, modo: 'existente', campos };
  if (!campos.professorNome) {
    return {
      ok: false,
      status: 400,
      erro: permiteReuso
        ? 'informe o nome do professor — ou escolha um professor que já existe'
        : 'informe o nome do professor principal',
    };
  }
  return { ok: true, modo: 'novo', campos };
}

/**
 * `tiago-menegaz` → `Tiago Menegaz`. O nome de exibição quando o sistema NÃO tem o nome dele.
 *
 * `listarProfessores` colhe o nome do `indice.json` das escolas do professor — e um professor
 * que ainda não tem escola nenhuma (o diretório-modelo `tiago`) não tem índice: vem `nome: null`.
 * No reúso, cair para `''` era GRAVE, por dois motivos que só aparecem quando acontecem:
 *
 *   1. `criarEscola` só grava o secret `PROFESSOR_NOME` **quando o nome vem preenchido**. Sem
 *      esse secret, o slug do dono é `slugificar('')` = `''` — a escola nasce **sem dono capaz
 *      de entrar**, e o portão da Produção não reconhece ninguém;
 *   2. o workflow `criar-escola.yml` declara `professor-nome` e `responsavel` como
 *      `required: true` — vazios, o disparo volta 422 e o motor completo não sobe.
 *
 * O nome que volta do slug é o mesmo que o gerou (o slug SAI do nome), e para `tiago` dá
 * exatamente `Tiago`. Não é invenção: é a volta de uma ida.
 */
function tituloDoSlug(slug) {
  return String(slug || '')
    .split('-')
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
}

/**
 * Lê JSON COM COMENTÁRIOS — os `wrangler.<escola>.jsonc` são jsonc, e `JSON.parse` recusa
 * `//`. O corte respeita as strings: `"https://…"` continua inteiro. Devolve `null` se,
 * mesmo limpo, o texto não for JSON — quem chama trata como «não sei ler» e não inventa.
 */
function lerJsonc(texto) {
  let saida = '';
  let dentroDeString = false;
  let escapado = false;
  for (let i = 0; i < texto.length; i += 1) {
    const c = texto[i];
    if (dentroDeString) {
      saida += c;
      if (escapado) escapado = false;
      else if (c === '\\') escapado = true;
      else if (c === '"') dentroDeString = false;
      continue;
    }
    if (c === '"') { dentroDeString = true; saida += c; continue; }
    if (c === '/' && texto[i + 1] === '/') {
      while (i < texto.length && texto[i] !== '\n') i += 1;
      saida += '\n';
      continue;
    }
    if (c === '/' && texto[i + 1] === '*') {
      i += 2;
      while (i < texto.length && !(texto[i] === '*' && texto[i + 1] === '/')) i += 1;
      i += 1;
      continue;
    }
    saida += c;
  }
  try { return JSON.parse(saida); } catch { return null; }
}

/**
 * O nome do script/subdomínio e o KV desta escola, lidos do PRÓPRIO `wrangler.<slug>.jsonc`.
 * É por isso que a raiz não precisa de uma tabela à parte: o arquivo que identifica a escola
 * diz também onde ela vive no Cloudflare e qual namespace limpar. Sem o arquivo (ou ilegível),
 * devolve `null` — e o expurgo cai no slug e não limpa KV nenhum, em vez de chutar um namespace
 * compartilhado (o KV é de todas as escolas; apagar o errado apaga o alheio).
 */
/**
 * O DESFECHO DO KV QUE VAI PARA O ELO — e o ramo que faltava (01/11/2026).
 *
 * O DEFEITO, medido no expurgo da `batata` a 01/11/2026. O elo 6 de
 * `escola/batata/indice.json` ficou **sem** o bloco `kv`, enquanto os elos 2 a 5 o têm
 * (`ok:true, restantes:0`). A rota lia o desfecho por
 * `relatorio.cloudflare.kv` — e quando `excluirEscola` LANÇA (é o que acontece quando a
 * enumeração do KV estoura a cota diária), o `catch` grava `{ erro, morada }` e o `kv`
 * nunca existe. `kvDoExpurgo` ficava `undefined`, o elo recebia `kv: null`, e
 * `pendenciaDoKv` — que só reconhece `kv.pendente === true` — respondia «nada pendente».
 *
 * O efeito é o pior dos mundos: a escola sai do ar e do repositório, as chaves podem ter
 * ficado, e **a retomada (`POST /api/expurgar-kv`) fica cega** — porque é do elo que ela lê
 * o namespace. O comentário que está no passo 4 dizia exactamente isto, e o `?:` de uma
 * linha anulava-o em silêncio.
 *
 * A REGRA: quando a escola DECLARA namespace (`morada.kvNamespaceId`), o elo regista o
 * desfecho do KV **sempre** — mesmo que a metade Cloudflare tenha explodido antes de o
 * saber. Quando não declara, não há o que limpar, e não se inventa pendência.
 *
 * Devolve `null` (escola sem KV declarado) ou o bloco `kv` do elo. `ok:false` faz
 * `comElo` marcar `pendente: true` e a retomada a encontrar.
 */
/**
 * A CACHE DO MONITOR NÃO GUARDA ESCOLA QUE JÁ NÃO EXISTE (23/11/2026).
 *
 * Medido no expurgo da `breu`: `monitor/cache` continuou com `"breu": {total:1, bytes:0}` depois de
 * a escola sair do ar, do repositório e do KV. O mapa era um `Object.assign({}, cache.chaves)` —
 * só acrescentava, nunca riscava —, e uma escola expurgada ficava ali para sempre.
 *
 * A CONTA NÃO ESTAVA ERRADA: `resumirCloudflare` soma sobre as escolas vivas, não sobre o mapa. O
 * que estava errado era o VALOR GUARDADO, que passa a descrever um parque que já não existe — e é
 * esse valor que a próxima abertura do painel lê primeiro.
 *
 * `escolas` TEM TRÊS ESTADOS, e confundi-los é o defeito que isto evita:
 *   · `null`/`undefined` — «não consegui perguntar» (sem token, listagem falhada): NADA se risca.
 *   · `[]` — «perguntei e não há nenhuma» (o parque inteiro expurgado): risca-se tudo.
 *   · com escolas — risca-se o que não está lá.
 *
 * Devolve um mapa NOVO: quem chama guarda o seu, e uma poder de fora não altera o que já foi lido.
 */
function podarChavesDeEscolasMortas(chaves, escolas) {
  const mapa = chaves && typeof chaves === 'object' ? chaves : {};
  if (!Array.isArray(escolas)) return Object.assign({}, mapa);
  const vivas = new Set(escolas
    .map((e) => String((e && e.slug) || e || '').trim())
    .filter(Boolean));
  const limpo = {};
  for (const slug of Object.keys(mapa)) {
    if (vivas.has(slug)) limpo[slug] = mapa[slug];
  }
  return limpo;
}

/**
 * O FINANCEIRO DE UMA ESCOLA EXPURGADA **NÃO SE APAGA** — é história (23/11/2026, à tarde).
 *
 * A REGRA ANTERIOR ERA O CONTRÁRIO, e também era dela: «quando você expurgar [a escola] essa vez,
 * essa parte toda de pagamento e financeiro […] tem que deixar de existir» (17/11/2026). Cumpriu-se,
 * e ela viu o resultado e corrigiu: «O que não pode sair é a parte financeira. Tem que manter que
 * ela é uma escola que tem um histórico de pagamentos e de ações. […] A parte financeira não pode
 * expurgar, ela fica para histórico. E aí a gente diz numa linha seguinte que essa escola foi
 * expurgada.»
 *
 * O ARGUMENTO QUE FALTAVA, e é de negócio: uma escola que pagou sete meses e depois saiu é RECEITA
 * QUE EXISTIU. Apagá-la do livro não limpa nada — falsifica o passado da operação, e o mês em que
 * ela deixou de pagar é justamente a informação que se procura meses depois.
 *
 * O QUE SE APAGA E O QUE FICA, e a fronteira é precisa:
 *   · SAI — o dado que identifica e serve a escola: o contrato, as senhas, as alunas, os
 *     documentos, o endereço, o Worker. É o expurgo, e é irreversível.
 *   · FICA — a linha do livro (`financeiro/mensalidades`): mês, valor, quando foi pago, por quem e
 *     em que plano. É o registo contabilístico, e o painel passa a mostrá-la com a marca de
 *     «expurgada».
 *
 * E O `apagarEscolaDoLivro` SAIU DO NÚCLEO. Ficou sem chamador, e um caminho de escrita que
 * ninguém chama é código morto que parece vivo: o próximo que o lesse acreditaria que apagar o
 * livro é um gesto do produto.
 */

function desfechoDoKvParaOElo({ cloudflare, morada, slug }) {
  const namespaceId = (morada && morada.kvNamespaceId) || null;
  const prefixos = prefixosDaEscola(slug);
  const kv = cloudflare && cloudflare.kv;
  if (kv) {
    const bloco = {
      ok: kv.ok === true,
      apagadas: kv.apagadas,
      restantes: kv.restantes,
      namespaceId,
      prefixos,
    };
    // O PORQUÊ viaja com o elo. Sem ele, a pendência diz «não deu» e deixa a próxima sessão
    // a adivinhar se foi cota, permissão ou rede.
    if (kv.erro) bloco.erro = String(kv.erro);
    return bloco;
  }
  if (!namespaceId) return null;
  const doExpurgo = cloudflare && cloudflare.erro;
  return {
    ok: false,
    apagadas: null,
    restantes: null,
    namespaceId,
    prefixos,
    erro: doExpurgo
      ? 'a metade Cloudflare falhou antes de dizer o das chaves: ' + doExpurgo
      : 'a limpeza do KV não devolveu desfecho — não se sabe o que ficou nas chaves',
  };
}

/**
 * O QUE ACONTECEU AO ENDEREÇO, PARA O ELO — e `null` onde não há endereço para acontecer nada.
 *
 * PORQUE É QUE ISTO EXISTE (08/12/2026). O `desligarDominio` já apagava o registo DNS e a rota
 * desde 13/11/2026; o que nunca existiu foi alguém que LÊSSE o resultado e o escrevesse onde
 * sobrevive. Na produção, o token não tem `Zone.DNS: Edit` nem `Workers Routes: Edit`: as duas
 * metades abortam na LEITURA, o expurgo segue, a escola sai do repositório — e os endereços
 * `breu.padd.com.br` e `clablun.padd.com.br` continuaram a existir. Ela encontrou-os à mão.
 *
 * A pergunta que este bloco responde é a que ela fez: «e o expurgo não remove? terei que fazer
 * isso todas as vezes?» — e a resposta honesta, guardada no elo, é: o expurgo TENTA, e aqui
 * ficou escrito se conseguiu e por que não.
 *
 * `null` NÃO É «CORREU BEM»: é «não se aplica». Na leaf e no beta a escola vive num segmento de
 * caminho (`…/<slug>/`) e não tem DNS nem rota; gravar pendência lá seria inventar um defeito
 * que não existe. Quem decide é a mesma pergunta que compõe a ligação da escola — a casa em que
 * se está —, e não uma segunda opinião.
 */
function desfechoDoEnderecoParaOElo({ cloudflare, env }) {
  const d = cloudflare && cloudflare.dominio;
  if (!d) return null;
  if (painel.baseDasEscolas(env) !== null) return null;
  const bloco = { host: d.host || null, ok: false };
  if (d.dns) {
    bloco.dns = { apagados: d.dns.apagados === undefined ? null : d.dns.apagados };
    if (d.dns.erro) bloco.dns.erro = String(d.dns.erro);
  }
  if (d.rota) {
    bloco.rota = { apagadas: d.rota.apagadas === undefined ? null : d.rota.apagadas };
    if (d.rota.erro) bloco.rota.erro = String(d.rota.erro);
  }
  /* O `erro` do topo é o caso em que nem se chegou às duas metades (sem zona, sem token): aí não
   * há `dns` nem `rota` para contar, e sem esta linha o bloco diria `ok:false` sem dizer porquê —
   * o mesmo defeito que o `kv` já corrigiu em 01/11/2026. */
  if (d.erro) bloco.erro = String(d.erro);
  bloco.ok = Boolean(d.dns && !d.dns.erro && d.rota && !d.rota.erro);
  return bloco;
}

async function moradaDaEscola({ token, slug, fetchImpl, env }) {
  const caminho = 'wrangler.' + slug + '.jsonc';
  const texto = await lerArquivo({ token, ...doGitHub(env), ref: REF, caminho, fetchImpl });
  /* A ESCOLA DE UM SHARD NÃO TEM CONFIG PRÓPRIA (15/11/2026) — e é o ÍNDICE que diz isso.
   *
   * Num shard, `wrangler.<escola>.jsonc` não existe: seria ela que faria o `deploy-escolas` subir
   * mais um Worker. A morada da escola passa a estar em `escola/<slug>/indice.json`, no campo
   * `shard` que o `criar-escola.sh --shard` grava.
   *
   * Porque é que isto importa ao EXPURGO: a rota de uma escola de shard aponta ao script do shard.
   * Sem esta leitura, o expurgo procuraria um script com o nome da escola, não encontraria — e
   * deixaria a rota no ar, com a escola a responder num endereço que já devia estar morto.
   *
   * O `worker` devolvido é o do SHARD, e é de propósito: o `excluirEscola` trata um `worker`
   * diferente do `slug` como «não apagues este script, ele não é uma escola». */
  if (!texto) {
    const doIndice = await lerArquivo({
      token, ...doGitHub(env), ref: REF, caminho: 'escola/' + slug + '/indice.json', fetchImpl,
    });
    let shard = '';
    try { shard = String((JSON.parse(doIndice) || {}).shard || '').trim(); } catch (erro) { shard = ''; }
    if (!shard) return null;
    /* O KV DE UMA ESCOLA DE SHARD É O DO SHARD — e o expurgo tem de o saber (16/11/2026).
     *
     * AQUI DEVOLVIA-SE `kvNamespaceId: null`, e a consequência era grave: `null` quer dizer «a
     * escola não declara namespace, não havia o que limpar» — e o elo gravava `kv: { ok: true }`.
     * Só que a escola de shard ESCREVE, e escreve no namespace do shard, com prefixos dela
     * (`<slug>/` e `bastidores/<slug>/`). O resultado medido: a `batata`, expurgada, continuava
     * com `alunas`, `curadorias`, `turmas`, `rubricas` e `linhas-de-base` no KV — o dado pessoal
     * das alunas, vivo, depois de a página dizer «expurgada» e de o e-mail dizer «removida
     * completamente do sistema». A frase da carta é que tornou isto inaceitável.
     *
     * O NAMESPACE É O QUE O SHARD DECLARA na configuração dele (`wrangler.<shard>.jsonc`) — o
     * mesmo ficheiro de onde o deploy sai. Lido daí, e não inventado: um id errado apagaria as
     * chaves de outra escola, e a limpeza é por prefixo mas a fronteira é o namespace. Sem a
     * leitura, `null` continua a ser o valor — «não sei onde vive» é pior do que «não havia o que
     * limpar», mas nenhum dos dois apaga o que não deve.
     *
     * A LIMPEZA EM SI NÃO MUDA DE REGRA: `prefixosDaEscola(slug)` só toca `<slug>/` e
     * `bastidores/<slug>/`, e o `apagarChavesDeEscola` recusa prefixo vazio — a mesma guarda que
     * protege o namespace partilhado de todas as escolas. */
    let namespaceDoShard = null;
    try {
      const doShard = await lerArquivo({
        token, ...doGitHub(env), ref: REF, caminho: 'wrangler.' + shard + '.jsonc', fetchImpl,
      });
      const cfgShard = doShard ? lerJsonc(doShard) : null;
      const bloco = cfgShard && Array.isArray(cfgShard.kv_namespaces) ? cfgShard.kv_namespaces[0] : null;
      namespaceDoShard = bloco && bloco.id ? String(bloco.id) : null;
    } catch (erro) { namespaceDoShard = null; }
    return {
      worker: shard,
      shard,
      kvNamespaceId: namespaceDoShard,
      arquivo: 'escola/' + slug + '/indice.json',
      legivel: true,
    };
  }
  const cfg = lerJsonc(texto);
  if (!cfg) return { worker: slug, kvNamespaceId: null, arquivo: caminho, legivel: false };
  const kv = (cfg.kv_namespaces && cfg.kv_namespaces[0]) || null;
  return {
    worker: cfg.name || slug,
    kvNamespaceId: kv && kv.id ? kv.id : null,
    arquivo: caminho,
    legivel: true,
  };
}

/**
 * QUAIS ESCOLAS EXISTEM — a lista que o expurgo percorre (16/11/2026).
 *
 * DUAS FONTES, e a razão de serem duas: cada uma sabe uma metade.
 *
 *   · o MAPA do KV (`escolas/por-host`) é a lista das escolas criadas desde o shard — uma leitura
 *     só, e é ela que inclui a escola que nasceu há cinco minutos e ainda não está no índice;
 *   · o ÍNDICE do acervo (`indices/acervo.json`) é a lista das escolas que têm pasta no
 *     repositório — as de antes do shard, que o mapa não conhece.
 *
 * SEM O `GITHUB_TOKEN` a lista fica só com o mapa, e o relatório diz isso: uma lista mais curta é
 * uma escola que espera mais um ciclo, não uma escola apagada por engano. É a mesma assimetria
 * que governa o resto deste ficheiro — o que falta adia, o que se inventa destrói.
 *
 * NÃO SE ENUMERA O KV. `list()` com o prefixo `bastidores/` traria todas as chaves de todas as
 * escolas (alunas, actos, curadorias) para responder «quais são as escolas?» — e a enumeração é a
 * operação que estouro a cota diária em 18/10/2026, como está escrito no `AGENTS.md`.
 */
async function escolasConhecidas(env) {
  const slugs = new Set();
  let mapa = false;
  const kv = env && env.PADD_KV;
  if (kv && typeof kv.get === 'function') {
    try {
      const texto = await kv.get('escolas/por-host');
      const lido = texto ? JSON.parse(texto) : null;
      if (lido && typeof lido === 'object') {
        mapa = true;
        for (const slug of Object.values(lido)) {
          const limpo = String(slug || '').trim();
          if (limpo) slugs.add(limpo);
        }
      }
    } catch (erro) { mapa = false; }
  }
  let indice = false;
  if (env && env.GITHUB_TOKEN) {
    try {
      const acervo = await acervoDoIndice({ token: env.GITHUB_TOKEN, env });
      for (const e of acervo.escolas || []) {
        const slug = String((e && e.slug) || '').trim();
        /* A ESCOLA EXPURGADA FICA NO ÍNDICE, E NÃO É UMA ESCOLA (16/11/2026).
         *
         * O índice é MEMÓRIA: o elo do expurgo diz que aquela escola existiu, e é isso que a lista
         * das apagadas mostra. Mas esta função responde «quem existe hoje», e memória não é
         * existência. Sem este `continue`, a varredura ia buscar o registo comercial da escola
         * apagada — que continua no KV, porque num shard o cofre é partilhado — e voltava a
         * «expurgá-la» em cada passagem, para sempre. Medido minutos depois de a `breu` ser
         * apagada: o relatório dizia «expurgadas: 1», com todos os passos a zero.
         *
         * Um expurgo que se repete não é ruído: é a diferença entre «esta escola existe» e «esta
         * escola existiu» a ser apagada, num sítio onde ela decide. */
        if (e && e.expurgada === true) continue;
        if (slug) slugs.add(slug);
      }
      indice = true;
    } catch (erro) { indice = false; }
  }
  return { slugs: [...slugs].sort(), mapa, indice };
}

/**
 * O EXPURGO — a varredura que o Cron Trigger corre (reescrito a 16/11/2026).
 *
 * A PERGUNTA MUDOU DE SÍTIO. Antes: «este ficheiro versionado diz que a escola está desabilitada
 * desde <data escrita à mão>?». Agora: «o SISTEMA diz que ela está suspensa desde <o instante em
 * que a suspensão aconteceu>, e já passou a carência?». A primeira dependia de alguém se lembrar
 * de editar um ficheiro; a segunda é a mesma conta que a lista das vivas mostra na coluna da
 * carência — e é por isso que agora não há duas opiniões sobre a data.
 *
 * A ORDEM DAS VERIFICAÇÕES, e cada uma só DESCARTA:
 *   1. existe na lista? (o resto do sistema diz que sim)
 *   2. está `suspensa`? — só quem foi desligado conta; `ativa` e `aguardando` nunca se apagam;
 *   3. há `desabilitadaEm`? sem ele não há prazo a contar, e não se apaga por omissão;
 *   4. a carência venceu?
 *   5. a proveniência da escola ainda confere?
 * Só depois destas cinco se apaga. Todas as paradas vão no relatório com o motivo — a varredura
 * que não diz por que não apagou é indistinguível de uma varredura que não correu.
 *
 * A PROVENIÊNCIA ENTRA AQUI (16/11/2026), e é a mesma guarda do botão «Apagar escola». O expurgo
 * automático não pode ser mais permissivo do que o manual: ele leva as âncoras (`.fipp`), e uma
 * âncora que já não conferia com as fontes não se recupera depois de apagada. O manual pára e
 * pede correção; o automático pára e diz o mesmo no relatório — e tenta outra vez daqui a cinco
 * minutos, que é o que uma varredura sabe fazer. `forcar` não existe aqui, e de propósito: uma
 * varredura agendada não tem quem declare um motivo.
 *
 * O `pagante` do andaime também sai: quem paga é `ativa`, e quem não paga é `suspensa`. O estado
 * comercial JÁ É a resposta, e uma segunda bandeira para a mesma pergunta divergiria dela.
 */
async function expurgar(env, deps) {
  const token = env && env.CLOUDFLARE_API_TOKEN;
  const ghToken = env && env.GITHUB_TOKEN;
  /* AS DUAS METADES QUE FALAM COM O MUNDO ENTRAM POR PARÂMETRO (16/11/2026).
   *
   * `excluirEscola` fala com a API do Cloudflare e `auditarProvenienciaDaEscola` com a do GitHub.
   * A bancada não fala com nenhuma das duas — e uma prova que só corre com rede é uma prova que
   * corre em produção. Com elas injectáveis, o que se mede aqui é a REGRA: qual escola é
   * apagada, qual é poupada, e porquê. O que cada metade faz depois é medido nas provas dela
   * (`provar-expurgo-raiz`, `provar-proveniencia-do-expurgo`), com os falsos que já existem.
   *
   * O valor por omissão é o verdadeiro: um chamador que não passe nada — o Cron — não muda. */
  const auditar = (deps && deps.auditar) || auditarProvenienciaDaEscola;
  const excluir = (deps && deps.excluir) || excluirEscola;
  const minutos = reguaDoExpurgo(env, deps);
  const agora = Date.now();
  const conhecidas = await escolasConhecidas(env);
  const relatorio = {
    agora: new Date(agora).toISOString(),
    fontes: { mapa: conhecidas.mapa, indice: conhecidas.indice },
    carencia: descricaoDaCarencia(minutos),
    expurgadas: [],
    puladas: [],
    semToken: !token,
  };
  if (!token) return relatorio;
  if (!conhecidas.slugs.length) {
    relatorio.puladas.push({ slug: null, motivo: 'nenhuma escola conhecida — sem mapa e sem índice' });
    return relatorio;
  }

  const kv = env && env.PADD_KV;
  /* O REGIME DE TESTE, lido uma vez para a varredura inteira — e gravado na primeira leitura. */
  const regimeDesde = await regimeDeTeste(kv, agora, minutos);
  if (regimeDesde) relatorio.regimeDeTesteDesde = regimeDesde;

  for (const slug of conhecidas.slugs) {
    const comercial = await lerComercial(kv, slug);
    /* A DECISÃO É DA REGRA, e não deste laço (16/11/2026) — ver `estadoDoExpurgo`. O que fica aqui
     * é o que a varredura sabe e a regra não: a proveniência e as duas metades que falam com o
     * mundo. Uma verificação a mais neste `for` seria uma segunda opinião sobre a carência. */
    const veredicto = estadoDoExpurgo(comercial, { agora, regimeDesde, minutos });
    if (!veredicto.pode) {
      /* UMA ESCOLA ATIVA NÃO ENTRA NO RELATÓRIO, e é de propósito: a varredura passa de cinco em
       * cinco minutos, e listar todas as escolas que pagam seria um relatório a crescer sozinho
       * para dizer «está tudo bem». Só o que está PERTO de ser apagado se explica. */
      if (veredicto.estado === 'suspensa') {
        relatorio.puladas.push({
          slug, motivo: veredicto.motivo, estado: veredicto.estado,
          desabilitadaEm: veredicto.desabilitadaEm,
          carenciaAte: veredicto.carenciaAte,
          restanteMs: veredicto.restanteMs,
        });
      }
      continue;
    }
    /* A PROVENIÊNCIA ANTES DE APAGAR — e sem `forcar`. Falha de rede também pára: o custo de
     * parar é mais cinco minutos; o de avançar é irreversível. */
    if (!ghToken) {
      relatorio.puladas.push({ slug, motivo: 'sem GITHUB_TOKEN — não se apaga o que não se auditou' });
      continue;
    }
    try {
      const auditoria = await auditar({
        token: ghToken, ...doGitHub(env), ref: REF, slug,
        shards: scriptsDeConfianca(env),
      });
      if (!auditoria.ok) {
        relatorio.puladas.push({
          slug, motivo: 'a proveniência não confere — corrigir primeiro',
          problemas: auditoria.problemas,
        });
        continue;
      }
    } catch (erro) {
      relatorio.puladas.push({
        slug, motivo: 'não foi possível auditar a proveniência',
        erro: (erro && erro.message) || String(erro),
      });
      continue;
    }
    /* A MORADA VEM DO REPOSITÓRIO, e não do andaime: num shard, `wrangler.<escola>.jsonc` não
     * existe e a morada está em `escola/<slug>/indice.json` (campo `shard`). Sem ela, a rota
     * ficaria no ar a apontar ao shard, e a escola continuaria a responder num endereço que devia
     * estar morto. */
    let morada = null;
    try { morada = await moradaDaEscola({ token: ghToken, slug, env }); } catch (erro) { morada = null; }
    const worker = (morada && morada.worker) || undefined;
    const kvDaEscola = morada && morada.kvNamespaceId
      ? { namespaceId: morada.kvNamespaceId, prefixos: prefixosDaEscola(slug) }
      : undefined;
    try {
      relatorio.expurgadas.push(await excluir({
        token, accountId: contaDoCloudflare(env), slug, worker, kv: kvDaEscola,
        scripts: scriptsDeConfianca(env), mapaKv: env && env.PADD_KV,
      }));
    } catch (erro) {
      relatorio.puladas.push({
        slug, motivo: 'o expurgo falhou a meio', erro: (erro && erro.message) || String(erro),
      });
    }
  }
  return relatorio;
}

/** O handler do Cron Trigger: apaga sem ninguém clicar, e loga o relatório. */
async function scheduled(event, env, ctx) {
  const relatorio = await expurgar(env);
  console.log('[expurgo] ' + JSON.stringify(relatorio));
}

/**
 * A CRIAÇÃO DA ESCOLA — UMA VEZ, PARA AS DUAS PORTAS (25/11/2026).
 *
 * O bloco estava dentro do `fetch`, atrás do portão da `SENHA_RAIZ`. Com a página pública
 * (`lastro.padd.com.br`) a criar a MESMA escola, ele passou a ter dois chamadores — e duas cópias
 * de um percurso de duzentas linhas que cria Worker, escreve no KV, dispara o workflow e desfaz
 * tudo quando o disparo falha divergiriam na primeira correcção. Uma função, duas portas.
 *
 * O QUE MUDA ENTRE AS PORTAS VAI EM `opcoes`, e nada mais:
 *   · `origem` — `'painel'` (a página do proprietário) ou `'publico'` (a página aberta). Vai para
 *     o registo da escola: quem criou é um facto que a proveniência guarda, e um dia se pergunta.
 *   · `exigirCadastro` — a página pública RECOLHE o CNPJ, o e-mail e o telefone da escola; a do
 *     proprietário continua a criar escolas de teste sem eles. O que é obrigatório numa porta não
 *     é obrigatório na outra, e isso é declarado aqui, num sítio só.
 */
/**
 * A REDE DA ESCOLA NO ACTO DA CRIAÇÃO — a 0a, e a metade que a torna segura (11/12/2026).
 *
 * «Quando a gente mandar o link, acessar o link, a gente já tem que capturar isso.» A escola **não
 * sabe o seu IP** — e é verdade —, portanto o primeiro endereço autorizado é um FACTO capturado no
 * acto que a criou, e nunca uma pergunta. É o mesmo princípio do resto do sistema: o dado vem do
 * acto que o produziu.
 *
 * **É ESTA LINHA QUE IMPEDE O MODO DE FALHA CLÁSSICO.** Se a verificação existisse antes de a
 * escola nascer com a casa, a primeira escola criada ficava fechada a si própria, sem forma de a
 * reabrir senão pelo painel da raiz. E o par que a completa é o do painel: o endereço que a criação
 * capturar errado (uma VPN, o 4G do telemóvel) apaga-se lá e escreve-se o certo.
 *
 * **NUNCA FAZ FALHAR A CRIAÇÃO.** A escola já está no ar quando esta função corre; uma lista que
 * não se escreveu é um aviso na resposta, não um rollback. E sem endereço — uma bancada, um pedido
 * sem `CF-Connecting-IP` — não se escreve nada: uma linha com `rede: ''` contaria como lista não
 * vazia e fecharia a escola, que é o contrário do que se quer.
 *
 * PORQUE É UMA FUNÇÃO E NÃO TRÊS LINHAS DENTRO DO `responderCriacao`: é assim que ela é MEDIDA. O
 * `responderCriacao` inteiro exige um Cloudflare à frente (cria Worker, rota, DNS) e não cabe numa
 * prova; a captura, isolada, cabe — e é a parte que pode partir-se em silêncio.
 */
async function capturarARedeDaCriacao({ env, escola, request, quando }) {
  const slug = String(escola || '').trim();
  if (!slug) return { ok: false, erro: 'a criação não disse de que escola é' };
  const este = redeDoPedido(request);
  if (!este.ip) {
    return { ok: false, erro: 'o pedido não trouxe endereço (CF-Connecting-IP ausente)' };
  }
  return await acessosDaRede.autorizarCasa({
    kv: env && env.PADD_KV,
    escola: slug,
    ip: este.ip,
    quando,
    origem: 'criacao',
    asn: este.asn,
    org: null,
    pais: este.pais,
  });
}

async function responderCriacao(request, env, opcoes) {
  const origem = (opcoes && opcoes.origem) || 'painel';
  const exigirCadastro = Boolean(opcoes && opcoes.exigirCadastro);
  /* A TERCEIRA PORTA (25/11/2026 — F3). Quando `origem === 'consultor'`, quem está a criar é a
   * escola, num link do consultor. O que muda, e só isto:
   *
   *   - o PLANO É O DA CONSULTORIA, e não se escolhe — é o que o link abre e o que a página declarou;
   *   - `podeDispensar` é verdadeiro porque a porta foi autorizada pelo token, e não pela senha;
   *   - o mês começa HOJE (`periodoDeConsultoria.entregueEm`), e não no «Entregar à escola».
   *
   * Todo o resto — validação, identidade única, slug, resíduo de expurgo, disparo, rollback — é o
   * mesmo código. Duplicá-lo seria a segunda cópia da regra que mais defeitos já deu nesta casa. */
  /* A DECISÃO DA PORTA FICA NO NÚCLEO (`escola-do-consultor.js`), e não aqui: o plano forçado, o
   * `podeDispensar` e o período são TRÊS regras que a prova tem de medir sem um Cloudflare à
   * frente. Uma regra que só se mede em produção descobre-se em produção — e esta é a fase que não
   * pode falhar em silêncio. */
  const preparado = escolaDoConsultor.prepararACriacao({
    corpo: null,
    origem,
    consultor: (opcoes && opcoes.consultor) || null,
    agora: new Date().toISOString(),
  });
  if (!preparado.ok) {
    return new Response(JSON.stringify({ ok: false, erro: preparado.erro }), {
      status: 400,
      headers: { 'Content-Type': 'application/json;charset=utf-8' },
    });
  }
  const responderJson = (objeto, status) => new Response(JSON.stringify(objeto), {
    status: status || 200,
    headers: { 'Content-Type': 'application/json;charset=utf-8' },
  });
  const token = env && env.CLOUDFLARE_API_TOKEN;
  if (!token) {
    return new Response(JSON.stringify({ ok: false, erro: 'CLOUDFLARE_API_TOKEN ausente no Worker' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json;charset=utf-8' },
    });
  }
  try {
    const corpo = await request.json();
    // O professor criado na página é SEMPRE o dono da escola (a direção). A marcação
    // «é o dono?» saiu do formulário: quem cria é a pesquisadora, e o professor inicial
    // é a pessoa de contato da escola — o nome pode ser ajustado nos Bastidores.
    const professorEhDono = true;
    /* NA PORTA PÚBLICA O PROFESSOR É SEMPRE NOVO (16/11/2026).
     *
     * «Para quem tá no sistema pela página que é pública [...] não precisa ter aquela seleção ali
     * de professor se é novo ou não. Já é sempre novo de cara.» E o motivo é de fundo: reutilizar
     * uma pasta é uma decisão de quem conhece o histórico das escolas — e quem chega pelo endereço
     * aberto não conhece, nem tem por onde conhecer (a lista de professores não se publica).
     *
     * A RETIRADA É FEITA AQUI, e não na página. A página já não oferece a escolha; o que se fecha
     * aqui é a PORTA — um pedido escrito à mão com `professorExistente` não atravessa. E retira-se
     * em vez de recusar: uma página em cache que ainda mande o campo tem de conseguir criar a
     * escola, e o que ela pediu a mais é simplesmente ignorado. */
    if (origem === 'publico') {
      delete corpo.professorExistente;
      delete corpo['professor-existente'];
      delete corpo['professor-existente-nome'];
    }
    const valido = validarCriacaoEscola(corpo, { permiteReuso: origem !== 'publico' });
    if (!valido.ok) return responderJson({ ok: false, erro: valido.erro }, valido.status);
    const { nome, senhaAdmin, professorNome, professorSobrenome, professorExistente, senhaProfessor } = valido.campos;

    /* O CADASTRO — CNPJ, e-mails, telefones e a HABILIDADE (25/11/2026). A regra é uma
     * (`motor/nucleo/cadastro-da-escola.js`) e as portas são duas; o que muda é `exigirCadastro`.
     *
     * A LISTA DE MODALIDADES VEM DO CATÁLOGO, e não de uma cópia: `perfil-do-professor.js` lê
     * `biblioteca/modalidades/modalidades.json`, que é o mesmo ficheiro que a tela dos Bastidores
     * mostra. Um id que não esteja ali é recusado AGORA — um perfil com uma modalidade que o
     * catálogo não conhece só dá erro meses depois, na primeira turma que a pedir.
     *
     * OS DADOS PESSOAIS NÃO ENTRAM NO ÍNDICE VERSIONADO: a verificação 7 do `check-indices.js`
     * proíbe `email`, `telefone` e afins nos índices do acervo. Vão para o KV, e é o `gravarCadastro`
     * abaixo que o faz — numa chave do TENANT para a escola e numa chave da PESSOA para o professor. */
    const catalogo = require('../nucleo/perfil-do-professor.js');
    const cadastroValidado = cadastroDaEscola.validarCadastro(corpo, {
      modalidadesValidas: (catalogo.LISTA_DE_MODALIDADES || []).map((m) => m && m.id).filter(Boolean),
      exigirDadosDaEscola: exigirCadastro,
    });
    if (!cadastroValidado.ok) {
      return responderJson({ ok: false, erro: cadastroValidado.erro, erros: cadastroValidado.erros }, 400);
    }
    const cadastro = cadastroValidado.cadastro;

    /* O PLANO E A CAPACIDADE (25/11/2026) — validados contra o catálogo, e não confiados.
     *
     * É a mesma disciplina do cadastro: a página propõe, o servidor decide. Um plano fora do
     * catálogo é recusado AGORA — e o `dispensarPagamento` só vale na porta do proprietário
     * (`origem === 'painel'`), porque obrigá-la a pagar a si mesma em cada ensaio fecharia a porta
     * a quem mais usa o sistema. */
    /* O PLANO DO CONSULTOR É SUBSTITUÍDO, e não pedido à página — pela função do núcleo. A página
     * da visita não tem `<select>` de plano, e um pedido escrito à mão com outro plano é
     * substituído: o link abre UMA coisa, que é o mês de consultoria. Aceitar outro por esta porta
     * seria a escola a conceder-se a si mesma um plano pago. */
    const corpoDaPorta = escolaDoConsultor.prepararACriacao({
      corpo, origem, consultor: (opcoes && opcoes.consultor) || null,
    });
    if (!corpoDaPorta.ok) {
      return responderJson({ ok: false, erro: corpoDaPorta.erro }, 400);
    }
    Object.assign(corpo, corpoDaPorta.corpo);
    const escolhaComercial = comercial.validarEscolha(corpo, { podeDispensar: corpoDaPorta.podeDispensar });
    if (!escolhaComercial.ok) {
      return responderJson({ ok: false, erro: escolhaComercial.erro }, 400);
    }
    const escolha = escolhaComercial.escolha;

    /* A IDENTIDADE ÚNICA — o CNPJ é uma escola, o CPF é um professor (25/11/2026).
     *
     * A recusa vem ANTES de se criar qualquer coisa, e diz o caminho de saída: para o professor, a
     * saída é boa («use o professor que já existe»); para a escola, é o nome. Recusar depois de
     * criar deixaria um Worker no ar sobre uma escola que não devia existir. */
    if (cadastro.cnpj) {
      const jaTem = await cnpjJaUsado(env, cadastro.cnpj);
      if (jaTem) {
        return responderJson({
          ok: false,
          erro: 'o CNPJ ' + cadastro.cnpj + ' já é da escola «' + jaTem + '» — um CNPJ é uma '
            + 'escola. Se é um ensaio, use outro nome; se é a mesma escola, ela já existe.',
          escolaExistente: jaTem,
        }, 409);
      }
    }
    if (cadastro.cpf) {
      const jaTem = await cpfJaUsado(env, cadastro.cpf);
      if (jaTem) {
        /* A MESMA RECUSA, DUAS SAÍDAS — e a diferença é de quem é a decisão (16/11/2026).
         *
         * No PAINEL a saída é uma acção: a lista está à frente, e escolher o professor que existe é
         * um clique. No PÚBLICO não há lista nem deve haver — «ali vai ser sempre novo» —, e
         * portanto a saída não é dele: é de quem administra o sistema. Dizer «escolha um professor
         * que já existe» a quem não tem a opção seria um erro que sabe a saída e a aponta para o
         * lado errado. */
        const contacto = enderecoDaAdministracao(env);
        return responderJson({
          ok: false,
          erro: origem === 'publico'
            ? 'o CPF ' + cadastro.cpf + ' já está registado no Sistema Lastro, como professor '
              + '«' + jaTem + '». Cada CPF é um professor, e a pasta dele já existe — o cadastro '
              + 'não pode ser refeito por aqui. Escreva para a administração do Sistema Lastro'
              + (contacto ? ' (' + contacto + ')' : '')
              + ' e peça a criação da escola com este professor: a escola nova é criada ao lado '
              + 'da que ele já tem, sem tocar no que lá está.'
            : 'o CPF ' + cadastro.cpf + ' já é do professor «' + jaTem + '» — um CPF é um '
              + 'professor, e a pasta dele já existe. Escolha «um professor que já existe» na '
              + 'etapa do professor.',
          professorExistente: jaTem,
          procuraAAdministracao: origem === 'publico' ? true : undefined,
        }, 409);
      }
    }

    // O SLUG DO PROFESSOR É A PASTA `professores/<slug>/` — e essa pasta é do SISTEMA, não
    // da escola: guarda o pacote, os cadernos, os relatórios e as âncoras. Duas pessoas com
    // o mesmo slug viram UMA no registro (o PO de uma cairia na pasta da outra). Por isso a
    // unicidade é conferida contra os diretórios que existem, e o desempate é o SOBRENOME.
    //
    // Duas saídas, e só duas:
    //   1. REUTILIZAR um professor que já existe (`professorExistente`) — a pasta fica;
    //   2. CRIAR com nome + sobrenome — a pasta nasce como `nome-sobrenome`.
    /* A MESMA LISTA QUE O FORMULÁRIO MOSTRA (24/11/2026).
     *
     * Era a varredura (`listarProfessores`), e a varredura tira as `escolas` do CONFIG — num
     * shard, de nada. Consequência: reutilizar um professor que existe dava `nome: null` e o
     * `nomeDeExibicao` caía em `tituloDoSlug`, que perde o acento («Demi Plie» em vez de
     * «Demi Plié»). O nome errado ia para o elo, para o secret `PROFESSOR_NOME` e para o
     * `responsavel` da escola — e o elo é proveniência, não se corrige depois.
     *
     * Passa a ser a lista do ÍNDICE, a mesma que serve `/api/professores`: uma pergunta, uma
     * resposta. Quando o índice não responde, a varredura responde — e aí degrada-se para o
     * slug, como antes. */
    const existentes = await listarProfessoresPeloIndice({
      token: env && env.GITHUB_TOKEN, ...doGitHub(env), ref: REF,
      kv: env && env.PADD_KV,
    }).then((r) => r.professores).catch(() => listarProfessores({ token: env && env.GITHUB_TOKEN, ...doGitHub(env), ref: REF }));
    let professor = null;
    let nomeDeExibicao = professorNome;
    if (professorExistente) {
      /* SÓ SE REUTILIZA O QUE TEM PASTA. Um professor que sobrevive apenas na memória de uma
       * escola expurgada é oferecido pelo índice, mas não tem diretório nenhum onde a escola
       * nova possa nascer ao lado dele — e o servidor diria «não existe» a seguir. */
      const achado = existentes.find((p) => p.slug === professorExistente && p.pasta !== false);
      if (!achado) {
        return new Response(JSON.stringify({ ok: false, erro: 'o professor "' + professorExistente + '" não existe — recarregue a lista' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json;charset=utf-8' },
        });
      }
      professor = achado.slug;
      // O nome de um professor que JÁ EXISTE vem do sistema — e quando ele ainda não tem
      // escola nenhuma (o diretório-modelo `tiago`), o índice não existe e sobra o slug.
      // NUNCA vazio: é este nome que vira o secret `PROFESSOR_NOME` e o `responsavel`.
      nomeDeExibicao = achado.nome || tituloDoSlug(achado.slug);
    } else {
      // O sobrenome (ou apelido) é exigido: sem ele, dois homônimos produzem o mesmo slug.
      if (!professorSobrenome) {
        return new Response(JSON.stringify({
          ok: false,
          erro: origem === 'publico'
            ? 'informe o sobrenome (ou um apelido) do professor — é ele que separa dois professores do mesmo nome, porque o nome vira a pasta `professores/<nome>-<sobrenome>/` e não pode repetir.'
            : 'informe o sobrenome (ou um apelido) do professor — o nome vira a pasta `professores/<nome>/` e não pode repetir. Se for a mesma pessoa de um professor que já existe, use «usar este professor».',
          professoresExistentes: existentes.map((p) => p.slug),
        }), {
          status: 400,
          headers: { 'Content-Type': 'application/json;charset=utf-8' },
        });
      }
      professor = slugificar(professorNome + ' ' + professorSobrenome);
      if (!professor) {
        return new Response(JSON.stringify({ ok: false, erro: 'o nome do professor não produz um slug válido' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json;charset=utf-8' },
        });
      }
      /* O NOME QUE JÁ EXISTE — E O CPF QUE DECIDE (16/11/2026).
       *
       * «Agora nós temos o CPF, né? E essa regra tem que ser validada pelo CPF, porque o professor
       * pode ter o mesmo nome, pode ser homônimo, inclusive nome e sobrenome.»
       *
       * A REGRA ANTIGA ERA DO TEMPO EM QUE O FORMULÁRIO NÃO TINHA CPF. Sem número, o único sinal
       * de identidade era o nome, e o nome vira a pasta (`professores/<slug>/`) — que é do
       * SISTEMA, guarda pacote, cadernos, relatórios e âncoras, e não pode repetir. Colidir era,
       * então, a única coisa que se sabia fazer. Estava certo para o que havia.
       *
       * COM CPF, a pergunta «é a mesma pessoa?» passa a ter RESPOSTA, e ela é dada antes, na
       * verificação de unicidade: um CPF que já existe é recusado lá, com a saída certa na frase.
       * Chegar a esta linha significa uma coisa só — **o CPF é novo**, logo é OUTRA pessoa. Dois
       * homônimos com CPFs diferentes são dois professores, e a pasta do segundo não pode ser a
       * do primeiro: ela nasce ao lado, com um sufixo que a distingue. Recusar aqui seria dizer
       * «mude o nome» a quem já provou, pelo número, que é outra pessoa.
       *
       * SEM CPF, a regra antiga continua inteira — e tem de continuar: é o único sinal que resta,
       * e a alternativa (criar uma pasta ao lado de uma que talvez seja da mesma pessoa) separaria
       * em duas a história de um professor só. */
      const colisao = existentes.find((p) => p.slug === professor);
      if (colisao && !cadastro.cpf) {
        /* O NOME QUE JÁ EXISTE — e o que se pede a quem o escreveu (16/11/2026). */
        const contacto = enderecoDaAdministracao(env);
        const quem = colisao.nome || colisao.slug;
        return new Response(JSON.stringify({
          ok: false,
          erro: origem === 'publico'
            ? 'já existe no Sistema Lastro um professor «' + quem + '», e o nome dele ocupa a '
              + 'pasta `professores/' + professor + '/` — que é do sistema, e não da escola. '
              + 'Se for OUTRA pessoa, acrescente um sobrenome ou um apelido que a distinga, e '
              + 'informe o CPF dela — é o CPF que separa dois homônimos. Se for a mesma, o '
              + 'cadastro não se refaz por aqui: escreva para a administração do '
              + 'Sistema Lastro' + (contacto ? ' (' + contacto + ')' : '')
              + ' e peça a escola nova com este professor.'
            /* O CONSELHO MUDA QUANDO O PROFESSOR É DONO DE OUTRA ESCOLA (12/12/2026). A lista de
             * «um professor que já existe» passou a mostrar só os CONTRATADOS — os donos de escola
             * («professor principal») saíram dela. Mandar «use «usar este professor»» para um
             * professor que o formulário já não oferece é o convite a uma opção que não existe, e
             * foi assim que ela ficou sem saída a 24/11.
             *
             * A SAÍDA PARA ESSE CASO É A ADMINISTRAÇÃO, e a frase diz porquê: um professor
             * principal é de uma escola, e uma segunda escola com ele é uma decisão de quem
             * administra — não um gesto do formulário. */
            : (colisao.principal
              ? 'o professor "' + quem + '" é o professor principal de uma escola, e não aparece '
                + 'na lista de professores para reutilizar — ela mostra só os contratados. Para '
                + 'uma escola nova com ele, escreva para a administração do Sistema Lastro'
                + (contacto ? ' (' + contacto + ')' : '') + '.'
              : 'já existe o professor "' + quem + '" na pasta `professores/' + professor + '/`. Se for OUTRA pessoa, informe o CPF dela — é o CPF que separa dois homônimos, e a pasta nova nasce ao lado. Se for a mesma, use «usar este professor».'),
          colisao: colisao.slug,
          procuraAAdministracao: origem === 'publico' ? true : undefined,
        }), {
          status: 409,
          headers: { 'Content-Type': 'application/json;charset=utf-8' },
        });
      }
      /* O HOMÔNIMO COM CPF NOVO: a pasta nasce ao lado. `ana-souza`, `ana-souza-2`, `ana-souza-3`.
       * O sufixo é o PRIMEIRO número livre, e não a contagem — duas criações podem correr ao mesmo
       * tempo, e uma contagem feita em paralelo daria o mesmo número às duas. */
      if (colisao) {
        let sufixo = 2;
        while (existentes.some((p) => p.slug === professor + '-' + sufixo) && sufixo < 99) sufixo += 1;
        professor = professor + '-' + sufixo;
      }
      nomeDeExibicao = professorNome + ' ' + professorSobrenome;
    }

    // O RESÍDUO DE UM EXPURGO ANTERIOR (19/10/2026). Uma escola que foi expurgada com a
    // metade do KV por terminar deixa chaves debaixo do MESMO slug. Criar a escola outra
    // vez com esse nome daria uma escola nova a ler o dado antigo — as anamneses e o plano
    // de ontem apareceriam na estante de hoje, e o teste mediria ficção. Nada aqui adivinha:
    // o elo do expurgo diz que ficou pendente, e a escola não nasce até isso se resolver.
    // A saída é a retomada (`POST /api/expurgar-kv`) — ou outro nome de escola.
    const slugPedido = slugificar(nome);
    if (slugPedido) {
      // Falha ao LER o índice não trava a criação: a trava é contra um resíduo CONHECIDO, e
      // um erro de rede no GitHub não pode impedir uma escola de nascer. A guarda é do
      // dado, não do acaso.
      let pendente = null;
      try {
        pendente = await pendenciaDoKv({
          token: env && env.GITHUB_TOKEN, ...doGitHub(env), ref: REF, slug: slugPedido,
        });
      } catch (err) { pendente = null; }
      if (pendente) {
        return new Response(JSON.stringify({
          ok: false,
          erro: 'a escola "' + slugPedido + '" já existiu, e o expurgo dela deixou chaves no KV ' +
            (pendente.em ? '(desde ' + pendente.em + ')' : '') + '. Criar outra com o mesmo ' +
            'nome faria a escola nova ler o dado antigo. Termine o expurgo' +
            ' (POST /api/expurgar-kv com a escola "' + slugPedido + '") — a limpeza volta a ' +
            'tentar quando a cota diária da enumeração do KV renovar — ou crie a escola com ' +
            'outro nome.',
          pendenciaKv: pendente,
          escola: slugPedido,
        }), {
          status: 409,
          headers: { 'Content-Type': 'application/json;charset=utf-8' },
        });
      }
    }

    const escola = await criarEscola({
      nome,
      senhaAdmin,
      token,
      accountId: contaDoCloudflare(env),
      githubToken: env && env.GITHUB_TOKEN,
      professorNome: nomeDeExibicao,
      // A PASTA vai declarada, não derivada do nome (17/10/2026): é ela que o motor usa em
      // `professores/<slug>/…`. Com o nome de exibição só, um «Tiago» curto produzia o slug
      // `tiago` e o PO ia para uma pasta fantasma.
      professorSlug: professor,
      senhaProfessor,
      professorEhDono,
      /* A ZONA DO ENDEREÇO PRÓPRIO (13/11/2026). Sem a `var`, o módulo usa o `padd.com.br`
       * desta casa — e a `var` existe para o dia em que houver mais do que uma zona. */
      zona: env && env.ZONA_ESCOLAS,
      /* O SHARD E O KV (15/11/2026). Com `SHARD_SCRIPT` no `env`, a escola nasce DENTRO do
       * shard — sem Worker próprio, com a identidade no KV dela e a rota a apontar ao script do
       * shard. Sem ele, o caminho é o de sempre (um Worker por escola), e nada muda para as
       * escolas que já existem. É a `vars` que decide, e ela é declarada no `wrangler.danca.jsonc`. */
      shardScript: String((env && env.SHARD_SCRIPT) || '').trim() || null,
      kv: env && env.PADD_KV,
      /* O ENDEREÇO QUE ABRE NESTA CASA (08/12/2026) — ver `provisionar-escola.js`. É a mesma
       * resposta que a lista das vivas e o `/api/escolas` já dão: numa casa sem zona a escola
       * abre em `…/<escola>/`, e não em `<escola>.padd.com.br`. Sem isto, a criação devolvia
       * `url: null` e o e-mail de boas-vindas saía sem link nenhum. */
      urlBase: painel.baseDasEscolas(env),
    });
    // O motor completo nasce no workflow `criar-escola.yml` — a página só cria a escola
    // «zero» + segredos; o scaffold + o deploy do motor vêm do Actions. Sem GITHUB_TOKEN
    // na raiz, a escola nasce «zero» (sem o motor), e o campo `disparo` declara isso.
    const disparo = env && env.GITHUB_TOKEN
      ? await dispararCriacao({
          token: env.GITHUB_TOKEN,
          ...doGitHub(env),
          ref: 'main',
          inputs: {
            professor,
            // O NOME DE EXIBIÇÃO, não o primeiro nome. É ele que o scaffolder grava no
            // `indice.json` (`professor.nome`), e é DO ÍNDICE que a lista de professores da
            // página tira o nome que mostra. Com o primeiro nome só, dois homônimos
            // apareceriam os dois como «Tiago» — exatamente o que o sobrenome veio separar.
            'professor-nome': nomeDeExibicao,
            escola: escola.escola,
            'escola-nome': nome,
            responsavel: nomeDeExibicao,
            ciclo: '01',
            frequencia: '2x/semana',
            dias: '2@19:00,4@19:00',
            duracao: '60',
            'data-inicio': '',
            /* O SHARD VAI NO DISPARO. O workflow sobe o motor completo — e num shard o motor é
             * UM, o do shard. Sem este campo ele procuraria `wrangler.<escola>.jsonc` e subiria
             * mais um Worker, que é exactamente o que o shard existe para não haver. */
            shard: String((env && env.SHARD_SCRIPT) || '').trim(),
            /* A HABILIDADE QUE ELE DECLAROU NO CADASTRO (25/11/2026). Até aqui era um valor fixo
             * (`bale-classico`), porque quem criava era só a proprietária e ela é professora de
             * balé clássico. Com a página pública, quem declara é QUEM ENTRA — a decisão dela:
             * «agora ele é que vai determinar nesse cadastro». Vazio quando o professor já existe:
             * nesse caso o perfil dele já está escrito, e o scaffolder não lhe toca. */
            modalidade: cadastro.modalidade || '',
          },
        })
      : { ok: false, erro: 'GITHUB_TOKEN ausente na raiz' };

    // O DISPARO FALHOU ⇒ NÃO HÁ ESCOLA. Sem o workflow não há scaffold nem motor: o que
    // ficou no ar é o placeholder, a responder 200 no subdomínio de uma escola que não
    // existe. Antes disto, a resposta era 201 «escola criada» com um aviso em letra
    // pequena — e o órfão ficava. O rollback desfaz e a resposta passa a ser um ERRO,
    // porque não se criou nada.
    if (!disparo.ok) {
      const desfeito = await desfazerPlaceholder({
        token,
        accountId: contaDoCloudflare(env),
        escola: escola.escola,
        nome,
      });
      return responderJson({
        ok: false,
        erro: 'o deploy do motor completo não foi disparado (' + (disparo.erro || ('HTTP ' + disparo.status)) + ') — nada foi criado',
        desfeito,
      }, 502);
    }

    /* O CADASTRO E A MENSAGEM, DEPOIS DE A ESCOLA EXISTIR (25/11/2026).
     *
     * A ORDEM É DELIBERADA: primeiro cria-se (e desfaz-se, se o disparo falhar), depois guarda-se o
     * cadastro, e só no fim se manda o correio. Invertida, um e-mail de boas-vindas poderia sair
     * para uma escola que o rollback desfez — e a pessoa procuraria um endereço que nunca existiu.
     *
     * NENHUMA DAS DUAS FAZ FALHAR A CRIAÇÃO. A escola está no ar; o que faltar viaja na resposta,
     * ao lado do sucesso, para a tela o poder dizer sem mentir sobre o que aconteceu. */
    const cadastroGravado = await gravarCadastro({
      env, escola: escola.escola, professor, cadastro, origem,
    });

    /* O ESTADO COMERCIAL, ESCRITO NO MESMO MOMENTO (25/11/2026).
     *
     * A escola nasce a `aguardando` — é o que a frase dela descreve: «Bateu na minha conta, eu
     * verifico e aí libero o acesso». A única excepção é o ensaio do proprietário, que já se
     * declara conciliado (`dispensarPagamento`) e nasce `ativa`: obrigá-la a habilitar à mão cada
     * escola de teste que ela cria seria transformar uma decisão comercial num obstáculo de
     * ensaio.
     *
     * NÃO FAZ FALHAR A CRIAÇÃO, e é a mesma regra do cadastro e do correio: a escola já está no
     * ar. O que faltar viaja na resposta, ao lado do sucesso. */
    /* O ESTADO AO NASCER VEM DO NÚCLEO, com o resto da decisão da porta: `aguardando` é o que a
     * frase dela descreve («bateu na minha conta, eu verifico e aí libero o acesso»), e a excepção
     * do pagamento dispensado — o ensaio dela e o link do consultor — nasce `ativa`. */
    const estadoComercial = escolaDoConsultor.estadoAoNascer(corpoDaPorta);
    /* O MÊS DA CONSULTORIA COMEÇA AGORA (25/11/2026 — a única regra que o plano declara mudar).
     *
     * Na porta do painel, o mês começa no «Entregar à escola», porque entre criar e entregar há o
     * tempo da montagem. Aqui a criação e a entrega são o MESMO gesto: o consultor está ali, com a
     * escola, e é ele que a está a entregar. Fazer o mês depender de um clique dela pararia o
     * negócio de quem cobra à hora — e a escola ficaria com um ambiente a responder «a aguardar
     * liberação» no dia em que o consultor a apresentou.
     *
     * O `terminaEm` usa o MESMO `fuso.fimDeUmMes` da rota de entrega: um segundo cálculo aqui daria
     * um vencimento a outra hora no dia em que o fuso mudasse. */
    const agoraDaCriacao = (corpoDaPorta.periodo && corpoDaPorta.periodo.entregueEm)
      || new Date().toISOString();
    const periodoDaConsultoria = (corpoDaPorta.periodo && corpoDaPorta.periodo.terminaEm)
      ? corpoDaPorta.periodo
      : undefined;
    const comercialGravado = await gravarComercial(env && env.PADD_KV, escola.escola, {
      estado: estadoComercial,
      plano: escolha.plano,
      planoNome: escolha.planoNome,
      /* O PROFESSOR JUNTO (16/11/2026): é ele que a linha «a nascer» mostra enquanto o índice não
       * sabe da escola, e é o próprio facto que a criação já tem na mão. Guardá-lo aqui evita uma
       * leitura a mais no dia em que a lista precisa dele. */
      professor,
      valorCentavos: escolha.valorCentavos,
      valor: escolha.valor,
      periodicidade: escolha.periodicidade,
      capacidade: escolha.capacidade,
      /* OS LOTES ESCOLHIDOS, além do total (16/11/2026). A `capacidade` diz quantos são; os lotes
       * dizem COMO se chegou lá — e é isso que o formulário do contrato precisa de abrir
       * preenchido, senão ela reescreve o contrato sem saber o que estava em vigor. */
      lotesProfessores: escolha.lotesProfessores,
      lotesAlunos: escolha.lotesAlunos,
      /* OS PACOTES CONTRATADOS NA CRIAÇÃO (25/11/2026). Eles eram validados (`validarEscolha`) e
       * não chegavam ao registo: uma escola que nascesse com um pacote de aulas perdia-o no instante
       * seguinte, e o extrato mostrava a franquia do plano como se nenhum extra tivesse sido
       * comprado. É o mesmo defeito que a rota do contrato já tinha pago, uma linha ao lado — ver a
       * nota em `/api/financeiro/contrato`. */
      pacotes: escolha.pacotes,
      extensoes: escolha.extensoes,
      pagamento: escolha.pagamento,
      origem,
      criadoEm: new Date().toISOString(),
      /* O RUN QUE VAI CONSTRUIR A ESCOLA (16/11/2026). Guardado no registo comercial porque é
       * ele que a lista das vivas lê para desenhar a linha «a nascer» — e é o que dá à pessoa um
       * endereço para onde olhar quando a fila do Actions não anda. `null` quando a leitura de
       * volta falhou, e a linha fica sem link em vez de com um link errado. */
      disparoRun: (disparo && disparo.run) ? disparo.run : null,
      /* A ATRIBUIÇÃO (25/11/2026). Fica no registo COMERCIAL, e não no índice: o índice é
       * versionado, e o nome do consultor é um dado de pessoa; e «quem trouxe esta escola?» é uma
       * pergunta comercial, que se responde ao lado do plano e do estado. `visitaId` é o que liga a
       * escola à visita que a abriu — e é ele que a F4 vai ler para os R$ 10. */
      ...escolaDoConsultor.camposComerciais(corpoDaPorta),
    }, origem);
    /* A REDE DA ESCOLA NASCE COM O IP DA CRIAÇÃO (11/12/2026) — a 0a, e a metade que a torna
     * segura.
     *
     * «Quando a gente mandar o link, acessar o link, a gente já tem que capturar isso.» A escola
     * **não sabe o seu IP** — e é verdade —, portanto o primeiro endereço autorizado é um FACTO
     * capturado no acto que a criou, e nunca uma pergunta. É o mesmo princípio do resto do sistema:
     * o dado vem do acto que o produziu.
     *
     * **E É ESTA LINHA QUE IMPEDE O MODO DE FALHA CLÁSSICO.** Se a lista fosse consultada antes de
     * a escola nascer com a casa, a primeira escola criada ficava fechada a si própria, sem forma
     * de a reabrir senão pelo painel. A ordem está escrita na §8 do `PLANO-DOS-RELATORIOS.md`:
     * (1) o painel escreve a lista, (2) a criação captura o IP, (3) só então a verificação fecha —
     * e aqui estão a (1) e a (2) antes de a verificação existir.
     *
     * NÃO FAZ FALHAR A CRIAÇÃO. A escola já está no ar, e o que faltar viaja na resposta ao lado do
     * sucesso, como o cadastro e o correio. Sem endereço (uma bancada, um pedido de dentro da
     * Cloudflare sem `CF-Connecting-IP`), não se escreve nada: uma linha com `rede: ''` contaria
     * como lista não vazia e fecharia a escola — o contrário do que se quer.
     */
    const casaDaEscola = await capturarARedeDaCriacao({
      env, escola: escola.escola, request, quando: agoraDaCriacao,
    });

    const correioEnviado = await mandarBoasVindas({
      env,
      escola: escola.escola,
      cadastro,
      url: escola.url,
      dominio: escola.dominio,
    });

    return responderJson(Object.assign({}, escola, {
      ok: true,
      disparo,
      cadastro: cadastroGravado,
      correio: correioEnviado,
      /* O ESTADO COMERCIAL VAI NA RESPOSTA, e com o valor: a tela que acabou de criar a escola
       * tem de dizer «aguardando conciliação, até 24 horas» — e não «escola criada» a seco, que
       * faria a pessoa tentar entrar num endereço que responde «a aguardar liberação». */
      comercial: comercialGravado.ok
        ? { estado: comercialGravado.comercial.estado, plano: escolha.plano,
            planoNome: escolha.planoNome, valor: escolha.valor }
        : { estado: null, erro: comercialGravado.erro },
      /* A REDE AUTORIZADA DA ESCOLA, dita na resposta (11/12/2026). Sem esta linha, uma criação
       * feita de uma rede que se descobre depois ser a errada (VPN, 4G do telemóvel, um hotel) não
       * teria como ser corrigida sem se abrir o painel a adivinhar — e a resposta é o único sítio
       * onde o endereço capturado aparece a quem o produziu. */
      rede: casaDaEscola && casaDaEscola.linha
        ? { autorizada: casaDaEscola.linha.rede, tipo: 'casa' }
        : { autorizada: null, erro: (casaDaEscola && casaDaEscola.erro)
            || 'não foi possível capturar o endereço desta criação' },
      // A PORTA POR ONDE A ESCOLA NASCEU. É um facto da proveniência: um dia se pergunta «esta
      // escola entrou pelo consultor ou pela página dela?», e só o registo do momento o sabe.
      origem,
      /* O MÊS, DITO NA RESPOSTA. A página da visita tem de poder dizer «a escola fica em leitura em
       * <data>» — é a promessa que ela acabou de aceitar, e uma promessa que não se lê depois de
       * aceite é uma promessa escondida. */
      ...(periodoDaConsultoria
        ? {
          consultoria: {
            entregueEm: periodoDaConsultoria.entregueEm,
            terminaEm: periodoDaConsultoria.terminaEm,
            terminaEmTexto: fuso.quandoLocal(periodoDaConsultoria.terminaEm),
          },
        }
        : {}),
    }), 201);
  } catch (err) {
    const status = (err && err.etapa === 'existe') ? 409 : (err && err.etapa === 'slug') ? 400 : 500;

    // O ROLLBACK NÃO SE REPETE AQUI. `criarEscola` já desfez o que ela própria criou e
    // deixou o resultado em `err.desfeito` — chamar outra vez seria perguntar duas vezes a
    // mesma coisa e responder «não existia» sobre um Worker que ESTE pedido acabou de apagar
    // (a segunda leitura recebe 404). Um 409 e um 400 nunca chegam aqui com `desfeito`: no
    // primeiro o Worker é uma escola a sério; no segundo não há slug.
    const desfeito = (err && err.desfeito) || null;

    return new Response(JSON.stringify(Object.assign(
      { ok: false, erro: (err && err.etapa ? err.etapa + ': ' : '') + (err && err.message) },
      desfeito ? { desfeito } : {}
    )), {
      status,
      headers: { 'Content-Type': 'application/json;charset=utf-8' },
    });
  }
}

/**
 * ONDE O CADASTRO FICA, E POR QUE NESTAS DUAS CHAVES (25/11/2026).
 *
 * A ESCOLA — `bastidores/<escola>/cadastro`. É o cofre do TENANT, e é de propósito: o expurgo
 * apaga `<escola>/` e `bastidores/<escola>/` (ver `prefixosDaEscola`), portanto o CNPJ, o e-mail e
 * o telefone da escola saem quando a escola sai. Um cadastro com dados pessoais que sobrevivesse
 * ao expurgo do cliente seria um resíduo — o pior tipo, porque ninguém o procura.
 *
 * O PROFESSOR — `professores/<slug>/contato`. É o contrário, e pela mesma razão que a habilitação
 * está em `professores/<slug>/perfil.json` (decisão de 03/11/2026): a pessoa é do SISTEMA, não do
 * tenant. Se o CPF e o telefone do professor morassem no cofre da escola, o fecho de uma escola
 * apagaria o contato da pessoa — e ela ficaria sem forma de ser encontrada para a próxima.
 *
 * NÃO SE SOBRESCREVE O QUE JÁ EXISTE PARA O PROFESSOR. Um professor que cria a SEGUNDA escola não
 * reescreve o próprio contato com o que veio digitado de novo (o reúso nem traz CPF); completar-se
 * o que falta é o que se faz, e nunca substituir o que lá está — a mesma regra do `perfil.json`.
 *
 * NADA AQUI FAZ FALHAR A CRIAÇÃO. A escola já existe quando isto corre; um erro de KV que subisse
 * faria a página responder «não foi possível criar» sobre uma escola que está no ar.
 */
async function gravarCadastro({ env, escola, professor, cadastro, origem }) {
  const kv = env && env.PADD_KV;
  const resultado = { escola: null, professor: null, erros: [] };
  if (!kv || typeof kv.put !== 'function') {
    resultado.erros.push('sem KV: o cadastro não foi guardado');
    return resultado;
  }
  const quando = new Date().toISOString();

  try {
    const chave = 'bastidores/' + escola + '/cadastro';
    const anterior = await kv.get(chave);
    let registo = {};
    try { registo = anterior ? JSON.parse(anterior) : {}; } catch (erro) { registo = {}; }
    const novo = Object.assign({}, registo, {
      escolaNome: cadastro.escolaNome || registo.escolaNome || null,
      cnpj: cadastro.cnpj || registo.cnpj || null,
      email: cadastro.escolaEmail || registo.email || null,
      telefone: cadastro.escolaTelefone || registo.telefone || null,
      origem: registo.origem || origem || null,
      criadoEm: registo.criadoEm || quando,
      atualizadoEm: quando,
    });
    /* O QUE O FORMULÁRIO NÃO TROUXE, E A ESCOLA JÁ TINHA (23/11/2026).
     *
     * «inclui, para a gente continuar fazendo os testes e facilitar as coisas, no cadastro dessas
     * escolas o CNPJ e o e-mail […] eu não quero ter que preencher de novo um formulário.»
     *
     * A ESCOLA QUE VOLTA É A MESMA ESCOLA, e ela já teve número e endereço. Quando o formulário
     * vem com os campos em branco — o caso de quem recria um `calango` ou uma `batata` para testar
     * —, o que o expurgo guardou preenche o resto. É a MESMA conta da recriação
     * (`identidadeDoExpurgo`), e não uma segunda: o que a escola declarar agora manda sempre, e o
     * CNPJ só é herdado se ainda não for de outra escola.
     *
     * NADA AQUI FAZ FALHAR NADA: se a herança não der nada, o cadastro grava-se como ia gravar. */
    const daCasa = await identidadeDoExpurgo({
      env, slug: escola, cnpj: novo.cnpj, email: novo.email, telefone: novo.telefone,
    });
    if (daCasa) {
      novo.cnpj = daCasa.cnpj;
      novo.email = daCasa.email;
      novo.telefone = daCasa.telefone;
      novo.herdadoDe = daCasa.herdadoDe;
      if (daCasa.cnpjNaoHerdado) novo.cnpjNaoHerdado = daCasa.cnpjNaoHerdado;
      resultado.herdado = { cnpj: Boolean(daCasa.cnpj), de: daCasa.herdadoDe };
    }
    await kv.put(chave, JSON.stringify(novo));
    resultado.escola = chave;
  } catch (erro) {
    resultado.erros.push('cadastro da escola: ' + ((erro && erro.message) || String(erro)));
  }

  /* O CONTATO DO PROFESSOR GRAVA-SE QUANDO HÁ QUALQUER COISA A GRAVAR (16/11/2026).
   *
   * A condição era `cadastro.professorEmail` — só o e-mail abria a porta. Nasceu quando o e-mail
   * era o que a mensagem de boas-vindas precisava; mas o `contato` passou a ser a ficha da PESSOA
   * (nome completo, CPF, telefone) e a ser lido pela Produção, para o cadastro do professor
   * mostrar o que a criação recolheu. Com um CPF e um telefone e sem e-mail, a ficha não existia
   * — e a tela não tinha o que mostrar, o que se lê como «o dado não foi guardado».
   *
   * O que continua a decidir o ENVIO da mensagem é o `destinatarios`, no núcleo, e não esta
   * linha: gravar a ficha e mandar correio são coisas diferentes. */
  if (professor && (cadastro.professorEmail || cadastro.cpf || cadastro.professorTelefone
    || cadastro.professorNomeCompleto)) {
    try {
      const chave = 'professores/' + professor + '/contato';
      const anterior = await kv.get(chave);
      let registo = {};
      try { registo = anterior ? JSON.parse(anterior) : {}; } catch (erro) { registo = {}; }
      const novo = Object.assign({}, registo, {
        nomeCompleto: cadastro.professorNomeCompleto || registo.nomeCompleto || null,
        cpf: cadastro.cpf || registo.cpf || null,
        email: cadastro.professorEmail || registo.email || null,
        telefone: cadastro.professorTelefone || registo.telefone || null,
        atualizadoEm: quando,
      });
      if (!novo.criadoEm) novo.criadoEm = quando;
      await kv.put(chave, JSON.stringify(novo));
      resultado.professor = chave;
    } catch (erro) {
      resultado.erros.push('contato do professor: ' + ((erro && erro.message) || String(erro)));
    }
  }
  return resultado;
}

/**
 * O ESTADO COMERCIAL DA ESCOLA — onde ele vive, e o que ele decide (25/11/2026).
 *
 * A DECISÃO DELA, e é a regra inteira: «a conciliação bancária é feita por mim, é feita
 * manualmente. […] Bateu na minha conta, eu verifico e aí libero o acesso. E o tempo para fazer
 * isso é de até 24 horas. Depois que eu libero, aí sim é que a pessoa vai ter acesso total […]
 * Se eu desabilitar, sai do ar a escola imediatamente e só tem acesso a ler as coisas que já
 * foram desenvolvidas […] mas fica impossível criar qualquer outro documento.»
 *
 * OS TRÊS ESTADOS, e o que cada um faz — a tradução exacta daquelas três frases:
 *
 *   `aguardando` — a escola nasceu e espera a conciliação. Ninguém entra: o endereço responde a
 *                  página de espera. É o estado de TODA escola criada por aqui, e é o que torna
 *                  «paguei» diferente de «liberaram».
 *   `ativa`      — liberada. Tudo funciona, como sempre funcionou.
 *   `suspensa`   — suspensa por falta de pagamento. As páginas abrem (o que já foi criado
 *                  continua a ler-se), e tudo o que ESCREVE é recusado.
 *
 * ONDE VIVE: `bastidores/<escola>/comercial`, no KV da casa. É o cofre do TENANT.
 *
 * O EXPURGO **PRESERVA-O** DESDE 08/12/2026 — e a frase que aqui estava («o expurgo apaga-o com o
 * resto, e uma escola que já não existe não guarda estado comercial nenhum») descrevia a regra
 * anterior. A que vale é a de 23/11, e a proprietária voltou a dizê-la: «a parte financeira não
 * pode expurgar, ela fica para histórico». O contrato é o plano, o valor e a franquia — o que a
 * conta de uma escola apagada mostra —, e apagá-lo fazia o financeiro dizer «a aguardar · Plano: —»
 * de um contrato que houve. Ver `expurgoParcial` na rota do expurgo.
 *
 * A alternativa (o andaime `escolas-habilitadas.json`) continua DESCARTADA: é um ficheiro
 * versionado que ela edita à mão, e um estado que muda por clique não se edita à mão sem se esquecer
 * de o fazer.
 *
 * A AUSÊNCIA DE REGISTO É `ativa`. É a decisão conservadora, e a única que não parte o que existe:
 * as escolas de antes desta versão não têm registo, e tratá-las como «aguardando» fechava-as todas
 * no dia do deploy. Um estado novo não se impõe ao passado — acrescenta-se.
 */
const ESTADOS_COMERCIAL = ['aguardando', 'ativa', 'suspensa'];

/** Quantos meses uma escola desabilitada espera antes de poder ser apagada. */
const MESES_DE_CARENCIA = 3;

/**
 * O REGIME DE TESTE — **DESLIGADO A 07/12/2026, NO DIA EM QUE A PRODUÇÃO PASSOU A SER PRODUÇÃO**.
 *
 * A HISTÓRIA, porque ela explica o valor: 5 minutos desde 16/11/2026, **1 minuto** desde
 * 22/11/2026, e `null` desde 07/12/2026. As três frases dela: *«para fim de teste coloca
 * desabilitadaEm + 5 minutos. depois a gente muda para 3 meses quando for produção de verdade, com
 * escolas de verdade»* (16/11), *«Vamos mudar esse prazo para um minuto apenas, tá?»* (22/11), e a
 * ordem de virar, dada a 07/12 — o mesmo dia em que o passo 9 pôs a produção a ser publicada pelo
 * repositório de produção.
 *
 * PORQUE É QUE O VALOR MUDA AGORA, e não antes. Enquanto a produção era um ensaio, um prazo curto
 * era uma conveniência: apagar uma escola de teste ao fim de um minuto é o que torna o expurgo
 * ensaiável. Com escolas a sério, o mesmo prazo transforma um gesto reversível — suspender — num
 * apagamento com um minuto de aviso. O comentário antigo já o dizia: «com uma escola de verdade no
 * sistema, `null` primeiro».
 *
 * UM INTERRUPTOR, e não uma data condicional espalhada: enquanto ele tiver minutos, a carência é
 * essa (`carenciaAte`); sendo `null`, voltam os três meses de calendário. É o MESMO número que a
 * lista das vivas mostra na coluna da carência e que a varredura do expurgo usa — de propósito,
 * porque dois prazos para a mesma pergunta é a escola a ser apagada numa data que a tela não
 * anunciou.
 *
 * O QUE MAIS MUDA QUANDO ELE É `null`, e está medido no código: `regimeDeTeste()` devolve `null`, e
 * com isso o «poupado por ser anterior ao regime» deixa de se aplicar — que é o correcto em
 * produção («uma escola desligada há dois anos tem de poder ser apagada no primeiro dia»). A chave
 * `expurgo/regime-de-teste-desde`, se existir no KV, fica como marco histórico e deixa de ser lida.
 */
const CARENCIA_DE_TESTE_MINUTOS = null;

/**
 * O RELÓGIO DA RÉGUA DE TESTE — e a razão de ele existir (16/11/2026).
 *
 * UMA RÉGUA NOVA NÃO SE APLICA AO PASSADO. Quando esta versão for implantada, há escolas que já
 * estão `suspensa` — a `breu`, que ela desabilitou hoje a testar o acesso. Com cinco minutos de
 * carência, a primeira passagem do Cron apagava-as **cinco minutos depois de o código subir**, e
 * sem ela ter pedido isso a nenhuma delas: o pedido foi «para fim de teste coloca 5 minutos», e
 * não «apaga o que já estava desligado».
 *
 * A REGRA, e é a mesma que o ficheiro já usa para o estado comercial («um estado novo não se
 * impõe ao passado; acrescenta-se»): a carência de teste conta de `desabilitadaEm` **e** de o
 * regime existir. Quem foi suspenso antes do regime é poupado, com o motivo escrito, e passa a
 * contar quando for desabilitado outra vez — que é um gesto dela, e não um efeito de um deploy.
 *
 * SÓ VALE NO REGIME DE TESTE. Em produção a carência é de três meses, e uma escola desligada há
 * dois anos tem de poder ser apagada no primeiro dia do regime novo — aí o passado não é uma
 * armadilha, é história.
 */
const CHAVE_DO_REGIME = 'expurgo/regime-de-teste-desde';

/**
 * O que a carência vale AGORA, em milissegundos — ou `null` quando são meses.
 *
 * A RÉGUA É UM PARÂMETRO, e o valor por omissão é o do `env` desta casa. Foi assim que a regra de
 * produção continuou a poder ser AFIRMADA enquanto o regime é o de teste: uma prova que só sabe
 * medir o regime ligado não sabe dizer se o desligado está certo — e o desligado é o que vai
 * apagar escolas a sério.
 */
function carenciaEmMs(minutos) {
  const escolhido = minutos === undefined ? CARENCIA_DE_TESTE_MINUTOS : minutos;
  if (escolhido === null || escolhido === false) return null;
  const n = Number(escolhido);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 60 * 1000);
}

/**
 * A RÉGUA QUE VALE AGORA — `deps.minutos`, ou a `var` do `env`, ou a constante da casa.
 *
 * PORQUE É QUE ISTO EXISTE (07/12/2026). Com a constante em `null`, quatro provas passaram a medir
 * o regime errado: duas já estavam vermelhas e duas ficaram (regressão). Elas usam o regime curto
 * como ATALHO — suspender há 6 minutos e ver a escola apagada —, e com a régua de meses todos os
 * cenários ficam «em carência». Sem uma forma de injectar a régua, essas provas só saberiam medir
 * o regime que o código tem hoje, e deixariam de saber dizer se o outro está certo.
 *
 * É o que o comentário do `carenciaEmMs` já prometia («a régua é um parâmetro»), levado até ao
 * caminho que o expurgo percorre. E é a razão de a `var` se chamar o que se chama: quem a define
 * está a dizer, por escrito, que quer o regime de teste.
 */
function reguaDoExpurgo(env, deps) {
  if (deps && deps.minutos !== undefined) return deps.minutos;
  const doEnv = env && env.CARENCIA_DE_TESTE_MINUTOS;
  if (doEnv !== undefined && doEnv !== null && String(doEnv).trim() !== '') {
    const s = String(doEnv).trim().toLowerCase();
    if (s === 'null' || s === 'off') return null;
    const n = Number(s);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return CARENCIA_DE_TESTE_MINUTOS;
}

/** A carência em texto, para o relatório do expurgo dizer com que régua mediu. */
function descricaoDaCarencia(minutos) {
  const ms = carenciaEmMs(minutos);
  if (ms === null) return MESES_DE_CARENCIA + ' meses';
  return Math.round(ms / 60000) + ' minutos (regime de teste)';
}

/**
 * A CARÊNCIA CONTA DA DESABILITAÇÃO, e não da criação (25/11/2026).
 *
 * «O apagar aquela escola só vai poder contar se do tempo em que ela foi desabilitada […] a partir
 * dessa data conta três meses e ela vai estar disponível lá no botão de apagar escola.»
 *
 * O `desde` do andaime (§17.5) era escrito à mão; este é o mesmo prazo a contar de um facto que o
 * sistema registou sozinho — `desabilitadaEm`, gravado no instante em que ela é suspensa. A
 * diferença importa: uma data escrita à mão envelhece mal, e a pergunta «há quanto tempo esta
 * escola não paga?» passa a ter uma resposta que não depende de ninguém se lembrar.
 */
/**
 * Quando é que uma escola desabilitada passa a poder ser apagada — `null` se nunca foi.
 *
 * TRÊS MESES É UM MÊS DO CALENDÁRIO, e não 91 dias. A diferença aparece no exemplo dela: uma
 * escola desabilitada a 12/01/2027 tem de ficar apagável a 12/04/2027, e 91 dias dariam 13/04 —
 * um dia a mais, todos os anos, com um em cada quatro a errar por dois. `setUTCMonth` faz a conta
 * que se faz à mão, e o prazo passa a ser o que ela disse.
 *
 * O DIA 31 TEM UMA RESPOSTA SÓ, e o JavaScript já a dá: 31/01 + um mês é 03/03 (o dia que não
 * existe transborda para o mês seguinte). É o comportamento certo para um prazo — nunca encurta a
 * carência, que seria negar o prazo que se prometeu.
 */
function carenciaAte(desabilitadaEm, opcoes) {
  const inicio = new Date(String(desabilitadaEm || ''));
  if (!Number.isFinite(inicio.getTime())) return null;
  const emMinutos = carenciaEmMs(opcoes && opcoes.minutos !== undefined ? opcoes.minutos : undefined);
  /* O REGIME DE TESTE ATALHA AQUI, e não numa segunda função: a conta dos meses e a conta dos
   * minutos respondem à MESMA pergunta, e duas funções deixariam a tela a usar uma e o expurgo a
   * outra — que é o defeito que se está a corrigir, mudado de sítio. */
  if (emMinutos !== null) return new Date(inicio.getTime() + emMinutos).toISOString();
  const fim = new Date(inicio.getTime());
  fim.setUTCMonth(fim.getUTCMonth() + MESES_DE_CARENCIA);
  return fim.toISOString();
}

/**
 * O REGIME DE TESTE, EM HORAS — desde quando esta régua vale (16/11/2026).
 *
 * Lido por QUATRO chamadores: a varredura agendada, a lista do botão «Apagar escola», a rota que
 * apaga à mão e a tabela das vivas (a etiqueta «pode apagar»). Se cada um lesse a chave à sua
 * maneira, a lista diria «pode apagar» sobre uma escola que a rota recusa — que é exactamente a
 * divergência que se está a corrigir.
 *
 * A CHAVE É ESCRITA NA PRIMEIRA LEITURA. A varredura corre de cinco em cinco minutos e seria ela
 * a escrevê-la; mas entre o deploy e a primeira passagem há uma janela, e nela a rota manual
 * contaria a carência de uma escola suspensa ANTES do regime — apagando-a por um prazo que nunca
 * lhe foi prometido. Quem lê, grava: a janela fecha-se no primeiro pedido de qualquer um dos
 * chamadores.
 *
 * SÃO QUATRO, e o quarto entrou com a etiqueta da tabela das vivas (16/11/2026): a varredura
 * agendada, a lista do botão «Apagar escola», a rota que apaga à mão e a lista das vivas — que
 * mostra a mesma resposta no mesmo minuto, e por isso tem de medir com a mesma régua.
 */
async function regimeDeTeste(kv, agora, minutos) {
  if (carenciaEmMs(minutos) === null) return null;
  if (!kv || typeof kv.get !== 'function') return null;
  try {
    const guardado = await kv.get(CHAVE_DO_REGIME);
    if (guardado) return String(guardado);
    const marco = new Date(agora || Date.now()).toISOString();
    await kv.put(CHAVE_DO_REGIME, marco);
    return marco;
  } catch (erro) { return null; }
}

/**
 * O EXPURGO QUE FICOU A MEIO — a metade que apagou o KV e não chegou ao repositório (26/11/2026).
 *
 * O QUE ACONTECEU, medido na `breu`. O expurgo tem duas metades, e a ordem é Cloudflare → repositório
 * (§5 da rota). A primeira correu inteira: a rota saiu, o mapa do shard perdeu a entrada, e as
 * chaves de `bastidores/<escola>/` foram apagadas — **o comercial entre elas**. A segunda não
 * chegou a escrever o commit, e os 83 ficheiros da escola ficaram no repositório.
 *
 * O ESTADO QUE ISSO CRIA É UM BECO SEM SAÍDA, e o sistema construiu-o sozinho: a regra do expurgo
 * lê `bastidores/<escola>/comercial` para saber se a escola está suspensa e se a carência venceu — e
 * o registo que responde a isso foi apagado pelo próprio expurgo, antes do passo que falhou. A
 * partir daí a rota recusa com «não há cadastro comercial desta escola», e nenhuma tentativa outra
 * pode passar: a evidência que a guarda exige já não existe. Ela leu exactamente essa frase:
 * «Não consigo excluir novamente a escola breu aqui pela tela.»
 *
 * PORQUE É QUE A GUARDA CONTINUA CERTA, E NÃO SE ESTÁ A BURLAR NADA. A carência protege uma escola
 * que **tem dado** — as alunas, os ciclos, o trabalho de quem paga. Numa escola neste estado não há
 * dado nenhum: o KV está vazio, ela saiu do ar e do mapa, e o que sobra é o ficheiro que a memória
 * guarda no repositório, que é precisamente o que esta retomada vem remover. O prazo **já foi
 * cumprido** — foi cumprido no pedido que autorizou o primeiro expurgo, e é o mesmo acto a acabar.
 * Recusar aqui não protege ninguém: tranca o acto que a própria regra já tinha autorizado.
 *
 * A ASSINATURA, e são três factos medidos — nenhum deles uma suposição:
 *
 *   1. a escola declara `shard` no elo. Só uma escola de shard pode chegar aqui: a limpeza do KV
 *      corre contra o namespace da MORADA, e no shard esse namespace é o partilhado — é lá que mora
 *      `bastidores/<escola>/comercial`. Uma escola com Worker próprio tem namespace próprio, e a
 *      limpeza nunca lhe toca o comercial no KV do painel;
 *   2. o prefixo `bastidores/<escola>/` está VAZIO — a limpeza passou e não deixou chave;
 *   3. a escola NÃO está no mapa do shard — sem entrada, ela já não recebe tráfego. Uma escola viva
 *      está sempre lá: é o mapa que diz quais existem.
 *
 * Com os três, a conclusão não é uma inferência sobre a intenção de ninguém: é o estado em que o
 * expurgo deixa a escola quando falha a meio. Sem os três, e sobretudo se a escola estiver no mapa,
 * a resposta é a de sempre — e é a guarda que decide, não esta função.
 *
 * Devolve `{ interrompido, motivo, porque }` — `porque` diz qual das três condições falhou, para que
 * uma recusa futura não volte a ser um silêncio.
 */
async function expurgoInterrompido({ kv, token, slug, env }) {
  const e = String(slug || '').trim();
  if (!e) return { interrompido: false, porque: 'sem escola' };
  if (!kv || typeof kv.get !== 'function' || typeof kv.list !== 'function') {
    return { interrompido: false, porque: 'sem KV onde medir' };
  }
  let shard = '';
  try {
    const doIndice = await lerArquivo({
      token, ...doGitHub(env), ref: REF, caminho: 'escola/' + e + '/indice.json',
    });
    shard = String((JSON.parse(doIndice) || {}).shard || '').trim();
  } catch (erro) { shard = ''; }
  if (!shard) return { interrompido: false, porque: 'a escola não é de um shard' };
  let chaves = null;
  try {
    const lista = await kv.list({ prefix: 'bastidores/' + e + '/' });
    chaves = (lista && Array.isArray(lista.keys)) ? lista.keys : null;
  } catch (erro) { chaves = null; }
  /* UMA LEITURA FALHADA NÃO É ZERO CHAVES (§13 do plano). Sem saber o que está lá, responde-se como
   * antes: a guarda recusa, e ninguém apaga o dado de uma escola por uma listagem que não veio. */
  if (chaves === null) return { interrompido: false, porque: 'não consegui listar as chaves' };
  if (chaves.length) {
    return { interrompido: false, porque: 'o KV ainda tem ' + chaves.length + ' chave(s)' };
  }
  let mapa = null;
  try {
    mapa = await require('./mapa-de-escolas.js').lerMapa(kv);
  } catch (erro) { mapa = null; }
  if (mapa && typeof mapa === 'object') {
    const noMapa = Object.keys(mapa).filter((h) => String(mapa[h] || '') === e);
    if (noMapa.length) {
      return { interrompido: false, porque: 'a escola ainda está no mapa do shard (' + noMapa.length + ' endereço(s))' };
    }
  }
  return {
    interrompido: true,
    shard,
    motivo: 'O expurgo desta escola ficou a meio: o endereço, o mapa e as chaves já saíram '
      + '(o prefixo ' + 'bastidores/' + e + '/ está vazio e ela não está no mapa do shard «'
      + shard + '»), e o commit que a apaga do repositório não chegou a entrar. A carência já foi '
      + 'cumprida quando o primeiro expurgo foi autorizado, e não há dado nenhum a proteger: este '
      + 'gesto completa a metade que faltou.',
  };
}

/**
 * «ESTA ESCOLA PODE SER APAGADA?» — a pergunta inteira, num lugar só (26/11/2026).
 *
 * A regra é `estadoDoExpurgo` e não muda aqui: esta função junta-lhe a única coisa que a rota
 * acrescentava — a RETOMADA de um expurgo que ficou a meio (`expurgoInterrompido`) —, e devolve o
 * mesmo veredicto de sempre. Existe por três razões, e as três são de disciplina:
 *
 *   1. a rota deixa de decidir, e passa a perguntar. Era o que o comentário dela já dizia («este
 *      `if` não é uma segunda opinião») e o que o código não cumpria desde que a retomada nasceu;
 *   2. a retomada passa a ser PROVÁVEL sem rede de verdade nem Cloudflare — o que se mede é a
 *      decisão, não o caminho até ela;
 *   3. a leitura do elo e do KV só acontece no caso raro: a regra deixou passar, não há registo
 *      comercial, e há token. Uma escola normal não paga nenhum subpedido por isto.
 *
 * Devolve o veredicto da regra acrescido de `interrompido` (booleano) e `porque` (a razão de a
 * retomada não ter valido, quando foi tentada).
 */
async function podeExpurgar({ env, slug, agora, minutos }) {
  const kv = env && env.PADD_KV;
  const comercial = await lerComercial(kv, slug);
  const regua = reguaDoExpurgo(env, minutos === undefined ? undefined : { minutos });
  const regimeDesde = await regimeDeTeste(kv, agora, regua);
  const veredicto = estadoDoExpurgo(comercial, { regimeDesde, agora, minutos: regua });
  if (veredicto.pode) return Object.assign({}, veredicto, { interrompido: false });
  /* SÓ SE PERGUNTA PELA RETOMADA QUANDO A REGRA RECUSOU POR NÃO HAVER REGISTO — e foi o próprio
   * expurgo que o apagou. Perguntar noutro caso seria uma segunda opinião sobre a carência: a
   * burla que ela recusou a 16/11. */
  if (!veredicto.semCadastro || !(env && env.GITHUB_TOKEN)) {
    return Object.assign({}, veredicto, { interrompido: false });
  }
  let medido = null;
  try {
    medido = await expurgoInterrompido({ kv, token: env.GITHUB_TOKEN, slug, env });
  } catch (erro) { medido = null; }
  if (!medido || !medido.interrompido) {
    return Object.assign({}, veredicto, {
      interrompido: false, porque: (medido && medido.porque) || null,
    });
  }
  return Object.assign({}, veredicto, {
    pode: true,
    /* O ESTADO NÃO SE INVENTA. Não há registo: dizer «suspensa» seria afirmar o que ninguém mediu.
     * O que se diz é o que se sabe — que o expurgo ficou a meio. */
    estado: null,
    estadoDoExpurgo: 'interrompido',
    motivo: medido.motivo,
    interrompido: true,
    porque: null,
  });
}

/**
 * A REGRA DO EXPURGO — UMA, E TRÊS CHAMADORES (16/11/2026).
 *
 * O QUE ELA VIU, e é o defeito inteiro: «Eu coloquei a escola em carência e aí ela ainda não tinha
 * vencido o prazo de 5 minutos […] E aí eu fui apagar e eu consegui expurgar a escola. Não é para
 * permitir expurgar a escola. […] Não pode existir uma regra e uma possibilidade de burlar a
 * regra.»
 *
 * A REGRA EXISTIA, E SÓ NUM DOS CAMINHOS. A varredura agendada (`expurgar`) cumpria a carência; a
 * rota manual (`/api/apagar-escola`) não perguntava nada — bastava escrever o slug na confirmação.
 * Duas opiniões sobre a mesma pergunta, e a que não perguntava era a que estava à mão dela. Pior:
 * o comentário da rota dizia, com todas as letras, «aqui não há prazo a esperar» — uma decisão
 * escrita que deixou de ser verdade no dia em que a carência nasceu, e ninguém a releu.
 *
 * A REGRA, agora, é esta função. E são QUATRO os chamadores, porque quatro é o número de sítios
 * onde se decide «esta escola pode ser apagada?»: a lista que se mostra (`/api/escolas`), a rota
 * que apaga, a varredura que apaga sozinha, e a tabela das vivas — que não apaga nada, mas escreve
 * a etiqueta «pode apagar» ao lado da data. Uma cópia a mais é uma cópia a divergir, e foi uma
 * delas que deixou a etiqueta na escola re-habilitada.
 *
 * O QUE SÓ SE APAGA: a escola `suspensa` cuja carência venceu.
 *
 *   · `ativa` — está a pagar. Apagá-la seria apagar o que está a ser usado, e ela disse-o: «a
 *     escola que tá habilitada também não pode nem aparecer na lista para expurgar».
 *   · `aguardando` — nunca teve o pagamento conciliado; não é «parou de pagar», é «ainda não
 *     começou». A carência é o prazo de quem trabalhou e deixou de pagar, e esta não trabalhou.
 *   · `suspensa` dentro da carência — é o caso dela, e o motivo de tudo isto. A carência é um
 *     prazo que se promete; prometê-lo e não o cumprir é a regra a poder ser burlada.
 *
 * `regimeDesde` é a terceira data: a carência de TESTE conta de `desabilitadaEm` **e** de o
 * regime existir, para uma régua nova não se aplicar ao passado (ver `CHAVE_DO_REGIME`).
 *
 * Devolve sempre a MESMA forma — a lista, a recusa e o relatório dizem a mesma coisa com ela:
 * `{ pode, estado, motivo, desabilitadaEm, carenciaAte, restanteMs }`.
 */
function estadoDoExpurgo(comercial, opcoes) {
  const agora = (opcoes && opcoes.agora) || Date.now();
  const regimeDesde = (opcoes && opcoes.regimeDesde) || null;
  const c = comercial || {};
  /* «NÃO HÁ CADASTRO» QUER DIZER NÃO HAVER EVIDÊNCIA NENHUMA (22/11/2026) — e o `semRegisto` sozinho
   * deixou de bastar.
   *
   * A GUARDA, e ela continua certa: quando nada foi lido, não se afirma «a escola está habilitada»
   * — a frase seria sobre um facto que ninguém mediu, e o motivo é o que a pessoa lê.
   *
   * O QUE ELA NÃO PODE É SOBREVIVER AO FACTO. A 22/11/2026 o `gravarComercial` persistiu o esboço da
   * leitura e o registo passou a dizer `semRegisto: true` **e** `estado: 'suspensa'` **e**
   * `desabilitadaEm: …`. Ou seja: os três campos que decidem o expurgo estavam lá, medidos, e a
   * guarda respondia «não há cadastro» — a mesma mentira, ao contrário. A escola ficou impossível de
   * apagar: «Eu já desabilitei, eu já esperei o tempo que tinha que esperar e eu não consigo apagar.»
   *
   * A REGRA, agora: o sinal de ausência só vale quando não há NADA que o desminta. Um estado
   * suspenso com data, um histórico, um plano ou uma data de criação são evidência de que houve
   * registo — e a evidência vence um booleano. */
  const temEvidencia = Boolean(
    c.plano
    || c.desabilitadaEm
    || c.habilitadaEm
    || c.criadoEm
    || (Array.isArray(c.historico) && c.historico.length)
  );
  const semCadastro = !comercial || typeof comercial !== 'object'
    || (comercial.semRegisto === true && !temEvidencia);
  const estado = String(c.estado || ESTADOS_COMERCIAL[1] || 'ativa');
  const desabilitadaEm = c.desabilitadaEm || null;
  const base = {
    pode: false, estado, desabilitadaEm, semCadastro,
    carenciaAte: carenciaAte(desabilitadaEm, { minutos: opcoes && opcoes.minutos }), restanteMs: null,
    regimeDesde,
  };
  /* SEM CADASTRO NÃO SE AFIRMA ESTADO (22/11/2026). Antes, a ausência de registo comercial caía no
   * `|| 'ativa'` e a resposta dizia «A escola está habilitada» — uma afirmação sobre um facto que
   * ninguém mediu. Aconteceu a medir com o nome que não existe: a rota recusava bem (pode: false)
   * mas pelo motivo errado, e o motivo é o que o professor lê. Um registo ausente tem a sua
   * própria frase, e a recusa continua a ser recusa. */
  if (semCadastro) {
    return Object.assign(base, {
      motivo: 'Não há cadastro comercial desta escola — e sem cadastro não há como saber que ela '
        + 'está suspensa.',
    });
  }
  if (estado !== 'suspensa') {
    return Object.assign(base, {
      motivo: estado === 'aguardando'
        ? 'A escola aguarda conciliação do pagamento: ela nunca começou a pagar, e a carência é o '
          + 'prazo de quem parou de pagar.'
        : 'A escola está habilitada: apagá-la seria apagar o que está a ser usado.',
    });
  }
  if (!desabilitadaEm) {
    return Object.assign(base, {
      motivo: 'A escola está suspensa mas não tem data de desabilitação — não há prazo a contar.',
    });
  }
  if (regimeDesde && Date.parse(desabilitadaEm) < Date.parse(regimeDesde)) {
    return Object.assign(base, {
      motivo: 'A escola foi suspensa antes de este prazo existir — desabilite-a outra vez para a '
        + 'carência começar a contar.',
    });
  }
  const venceEm = base.carenciaAte ? Date.parse(base.carenciaAte) : NaN;
  if (!Number.isFinite(venceEm)) {
    return Object.assign(base, { motivo: 'A data de desabilitação está ilegível — não há prazo.' });
  }
  if (agora < venceEm) {
    return Object.assign(base, {
      carenciaAte: base.carenciaAte,
      restanteMs: venceEm - agora,
      motivo: 'A escola está em carência: o prazo vence ' + emDataHora(base.carenciaAte) + '.',
    });
  }
  return Object.assign(base, {
    pode: true,
    motivo: 'A carência venceu em ' + emDataHora(base.carenciaAte) + '.',
  });
}

/**
 * «16/11/2026 às 09:25» — a hora LOCAL, que é a de quem lê (16/11/2026).
 *
 * Aqui escrevia-se `… + ' UTC'` a partir dos getters de UTC. Era honesto e era ilegível: ela está
 * em Passo Fundo, leu «12:25» às 09:59 e concluiu que o relógio estava errado. A frase do prazo é
 * a única coisa que este texto tem de servir — «o prazo vence 16/11/2026 às 13:02» —, e uma frase
 * dessas tem de estar na hora de quem vai decidir se já pode apagar. A conversão mora em
 * `nucleo/fuso.js`; aqui só se pede.
 */
function emDataHora(iso) {
  return fuso.quandoLocal(iso);
}

/* =====================================================================================
 * O FINANCEIRO — a chave que recebe, e quem paga menos (25/11/2026).
 *
 * «Vamos criar aqui o botão da onde eu coloco a minha chave Pix […] é onde eu faço as minhas
 * configurações financeiras […] e também um lugar onde eu possa colocar desconto. […] para qual
 * escola eu tô concedendo desconto e quanto […] e também mostra quando eu concedi o desconto.»
 *
 * DUAS CHAVES, e o número delas é a decisão:
 *
 *   · `financeiro/pix` — UMA. Há um dono e uma conta. Guardar a chave por escola seria inventar
 *     dezenas de contas que não existem.
 *   · `financeiro/descontos` — UMA, com a lista dentro. O contrário (uma chave por desconto)
 *     obrigaria a enumerar o KV para desenhar a listagem, e a enumeração é o que estoura a cota
 *     diária — a lição de 18/10/2026, escrita no `AGENTS.md`. Uma leitura responde a «que
 *     descontos estão concedidos?», e nenhuma listagem acontece.
 *
 * A CHAVE DO PIX MUDOU DE CASA. Era só o segredo `PIX_CHAVE` do Worker; agora ela pede um ecrã
 * para a trocar, e um segredo não se muda por um ecrã. O segredo passa a ser o VALOR INICIAL: o
 * KV manda quando tem valor, o `env` responde quando o KV está vazio. Assim o que já está
 * configurado não se perde, e o ecrã não precisa de ser preenchido outra vez para a página
 * continuar a funcionar.
 * ===================================================================================== */

function chavePixNoKv() { return 'financeiro/pix'; }
function chaveDosDescontos() { return 'financeiro/descontos'; }
function chaveDasCobrancas() { return 'financeiro/cobrancas'; }

/**
 * AS COBRANÇAS PIX QUE ELA COLA NO FINANCEIRO — UMA chave, UMA leitura (25/11/2026).
 *
 * A FORMA É `{ escola: { 'AAAA-MM': { texto, em, por } } }`, e a chave é GLOBAL pelo mesmo motivo
 * que o livro das mensalidades e a chave Pix são globais: o financeiro é da plataforma, não de um
 * shard. Uma chave por escola custaria uma leitura por escola em cada página que mostra cobranças —
 * e esta aparece em duas (o financeiro e a página da escola).
 *
 * NÃO LANÇA, e devolve o mapa vazio: um JSON partido no KV não pode impedir a página do financeiro
 * de abrir. Uma leitura falhada desenha os campos vazios, e um campo vazio é a verdade — não há
 * cobrança guardada que se possa mostrar. O que NÃO se faz é inventar uma.
 */
async function lerCobrancas(kv) {
  if (!kv || typeof kv.get !== 'function') return {};
  try {
    const texto = await kv.get(chaveDasCobrancas());
    if (!texto) return {};
    return cobrancasDoNucleo.mapaEstruturado(JSON.parse(texto));
  } catch (erro) {
    return {};
  }
}

/**
 * A CONTAGEM DE AULAS DE UMA ESCOLA, lida do KV (25/11/2026).
 *
 * `null` cobre os três casos que a página trata da mesma maneira — sem KV, sem a chave, e a chave
 * ilegível —, porque os três querem dizer a mesma coisa para quem olha: **não se contou**. O
 * `contadorDeAulas.lerContagem` já trata o lixo devolvendo a contagem vazia, e uma contagem vazia
 * (sem nenhum mês) também se lê como «não contado» — nunca como «zero aulas».
 *
 * Uma leitura por escola, e não uma por mês: o registo traz o histórico todo, e o extrato de doze
 * meses sai de uma ida ao KV.
 */
async function lerContagemDeAulas(kv, escola) {
  if (!kv || typeof kv.get !== 'function') return null;
  const chave = chaveDaContagem(escola);
  if (!chave) return null;
  try {
    const texto = await kv.get(chave);
    if (!texto) return null;
    const lida = contadorDeAulas.lerContagem(texto);
    return Object.keys(lida.meses || {}).length ? lida : null;
  } catch (erro) {
    return null;
  }
}

/**
 * DE ONDE VEM A CONTAGEM QUE O PAINEL MOSTRA (04/12/2026) — a regra, e não a leitura.
 *
 * Palavras dela: «a escola Breu já tem cinco aulas. Por que você tá dizendo aqui que não tem nenhuma
 * aula aí? […] conta, porque tem que olhar do dia que ela nasceu até agora.»
 *
 * A CÓPIA (`bastidores/<escola>/aulas-processadas`) é escrita pelo Worker da ESCOLA, e só quando
 * alguém abre a página dela. Entre o lançamento e a primeira visita, o painel de controle ficava sem
 * número e dizia «não é contado» — que se lê como «esta escola não deu aula nenhuma».
 *
 * O LIVRO (`aulasDaConsultoria`, no registo comercial) tem o mesmo facto, escrito no INSTANTE do
 * lançamento pela rota que grava o pacote. É a segunda testemunha, e é a que nunca falta.
 *
 * A PRECEDÊNCIA É DECLARADA e não é arbitrária: a reconciliação manda, porque é a leitura do pacote
 * publicado — a prova de que a aula entrou no ciclo. O livro é o que sobra, e a tela diz qual dos dois
 * falou. Esta função existe separada para que a regra se meça sem subir o Worker.
 */
function contagemParaOPainel({ reconciliada, contrato } = {}) {
  if (reconciliada) return { contagem: reconciliada, fonte: 'reconciliacao' };
  const doLivro = cotasDoNucleo.contagemDoLivro(contrato && contrato.aulasDaConsultoria);
  if (doLivro) return { contagem: doLivro, fonte: 'livro' };
  return { contagem: null, fonte: null };
}

/** Grava o mapa inteiro. A chave é uma só, e a escrita é idempotente por natureza: quem chama já
 *  aplicou a mudança no mapa que leu (`cobrancasDoNucleo.gravarNoMapa`). */
async function gravarCobrancas(kv, mapa) {
  if (!kv || typeof kv.put !== 'function') return { ok: false, erro: 'sem KV' };
  try {
    await kv.put(chaveDasCobrancas(), JSON.stringify(mapa || {}));
    return { ok: true };
  } catch (erro) {
    return { ok: false, erro: (erro && erro.message) || String(erro) };
  }
}

/** `[Preencher: …]` é lacuna, não valor — e uma lacuna nunca chega à tela como dado. */
function semLacuna(valor) {
  const t = String(valor == null ? '' : valor).trim();
  if (!t || /^\[Preencher/i.test(t)) return null;
  return t;
}

/**
 * O CONTADOR DO CORREIO — a leitura e a escrita, num sítio só (17/11/2026).
 *
 * PORQUE É QUE ISTO EXISTE. A caixa de saída guarda as cartas que NÃO saíram; um envio que deu
 * certo não deixava rasto nenhum. Sem rasto não há monitor, e sem monitor a cota do Resend é uma
 * surpresa — e a cota do plano gratuito é **100 por dia**, que se esgota num lote de e-mails de
 * expurgo sem ninguém dar por isso.
 *
 * A CHAVE É UMA SÓ, com um objecto por mês: o KV não se enumera, e uma chave por mês obrigaria a
 * listar para desenhar o painel — e a listagem também é cota.
 */
async function lerContadoresDoCorreio(kv) {
  if (!kv || typeof kv.get !== 'function') return monitoramento.contadoresVazios(null);
  try {
    const texto = await kv.get(monitoramento.CHAVE_DO_CORREIO);
    if (!texto) return monitoramento.contadoresVazios(null);
    const guardado = JSON.parse(texto);
    /* UM REGISTO ILEGÍVEL VALE ZERO, e não uma excepção: o painel tem de abrir mesmo com o
     * contador estragado — um mês perdido é melhor do que um monitor que não abre. */
    if (!guardado || typeof guardado !== 'object' || Array.isArray(guardado)) {
      return monitoramento.contadoresVazios(null);
    }
    return Object.assign(monitoramento.contadoresVazios(guardado.mes), guardado);
  } catch {
    return monitoramento.contadoresVazios(null);
  }
}

/**
 * ENVIA E CONTA — o caminho único para o provedor.
 *
 * Toda a chamada ao Resend passa por aqui, e é de propósito: quem enviar sem contar deixa o painel
 * a mentir, e um painel que mente é pior do que não haver painel. A contagem acontece **depois** do
 * envio e não impede a resposta — se o KV recusar a escrita, o e-mail já saiu e o desfecho é o que
 * interessa; perde-se a linha do contador, e o contador é uma aproximação declarada.
 */
/**
 * O AVISO A QUEM ABRIU O PEDIDO — o e-mail que diz «em análise» ou «concluído» (10/12/2026).
 *
 * Não lança e não bloqueia: devolve `{ enviado, motivo }`, e quem chama grava primeiro e conta
 * depois, como a matrícula e o aviso de contacto. Um pedido sem e-mail de resposta não tem para onde
 * ir, e diz-se: `{ enviado: false, motivo: 'sem e-mail de quem escreveu' }` — não se inventa um
 * destino.
 */
async function avisarQuemAbriu({ env, entrada, estado }) {
  const mensagem = contato.comporResposta(entrada, { estado });
  if (!mensagem.para.length) return { enviado: false, motivo: 'sem e-mail de quem escreveu' };
  try {
    const desfecho = await enviarEContar({ env, mensagem });
    return { enviado: Boolean(desfecho && desfecho.enviado), motivo: (desfecho && desfecho.motivo) || null };
  } catch (erro) {
    return { enviado: false, motivo: (erro && erro.message) || String(erro) };
  }
}

async function enviarEContar({ env, mensagem }) {
  const desfecho = await correio.enviar({
    mensagem,
    chave: env && env.RESEND_API_KEY,
    de: env && env.CORREIO_DE,
  });
  try {
    const kv = env && env.PADD_KV;
    if (kv && typeof kv.put === 'function') {
      const iso = new Date().toISOString();
      const p = fuso.partesLocais(iso);
      const mes = p ? p.ano + '-' + p.mes : iso.slice(0, 7);
      const dia = p ? p.ano + '-' + p.mes + '-' + p.dia : iso.slice(0, 10);
      const antes = await lerContadoresDoCorreio(kv);
      const depois = monitoramento.contarEnvio(antes, {
        mes, dia,
        quantos: Array.isArray(mensagem && mensagem.para) ? mensagem.para.length : 0,
        enviado: Boolean(desfecho && desfecho.enviado),
      });
      await kv.put(monitoramento.CHAVE_DO_CORREIO, JSON.stringify(depois));
    }
  } catch (erro) { /* o contador não derruba um envio que já aconteceu */ }
  return desfecho;
}

/** O PIX que a página mostra: o do KV quando existe, o do segredo quando ainda não há. */
async function lerPix(kv, env) {
  const doAmbiente = {
    chave: semLacuna(env && env.PIX_CHAVE),
    titular: semLacuna(env && env.PIX_TITULAR),
  };
  if (!kv || typeof kv.get !== 'function') return doAmbiente;
  try {
    const texto = await kv.get(chavePixNoKv());
    if (!texto) return doAmbiente;
    const guardado = JSON.parse(texto);
    /* O REGISTO DO KV É A VERDADE INTEIRA, e não campo a campo (25/11/2026).
     *
     * A primeira versão fazia `semLacuna(guardado.titular) || doAmbiente.titular` — e quem
     * apagasse o titular no ecrã via reaparecer o do segredo. Num ecrã de pagamento isso é uma
     * atribuição errada: uma chave NOVA com o nome de quem recebia a ANTIGA. Se há registo, é ele
     * que vale; um campo em branco no registo é uma resposta («não tem titular declarado»), não
     * uma ausência que se preenche com outra coisa. */
    return {
      chave: semLacuna(guardado.chave) || null,
      titular: semLacuna(guardado.titular) || null,
      atualizadoEm: guardado.atualizadoEm || null,
    };
  } catch {
    return doAmbiente;
  }
}

/** Grava a chave Pix. O que ela escreve passa a ser o que a página mostra. */
async function gravarPix(kv, { chave, titular }, quem) {
  if (!kv || typeof kv.put !== 'function') return { ok: false, erro: 'sem KV nesta ligação' };
  const limpa = semLacuna(chave);
  if (!limpa) return { ok: false, erro: 'informe a chave Pix que vai receber os pagamentos' };
  const registo = {
    chave: limpa,
    titular: semLacuna(titular),
    atualizadoEm: new Date().toISOString(),
    atualizadoPor: quem || null,
  };
  try {
    await kv.put(chavePixNoKv(), JSON.stringify(registo));
    return { ok: true, pix: registo };
  } catch (erro) {
    return { ok: false, erro: (erro && erro.message) || String(erro) };
  }
}

/**
 * Os descontos concedidos, do mais recente para o mais antigo.
 *
 * `escola` é o slug; `valorCentavos` é o desconto mensal. O registo guarda também `motivo`, porque
 * um valor sem razão é o que ninguém consegue rever seis meses depois — e a revisão é o ponto:
 * quem concede um desconto vai querer saber porquê.
 */
async function lerDescontos(kv) {
  if (!kv || typeof kv.get !== 'function') return [];
  try {
    const texto = await kv.get(chaveDosDescontos());
    if (!texto) return [];
    const guardado = JSON.parse(texto);
    const lista = Array.isArray(guardado.lista) ? guardado.lista : [];
    return lista.slice().sort((a, b) => String(b.em || '').localeCompare(String(a.em || '')));
  } catch {
    return [];
  }
}

/** Concede (ou substitui) o desconto de uma escola. */
async function concederDesconto(kv, { escola, valorCentavos, motivo }, quem) {
  if (!kv || typeof kv.get !== 'function' || typeof kv.put !== 'function') {
    return { ok: false, erro: 'sem KV nesta ligação' };
  }
  const slug = String(escola || '').trim();
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) return { ok: false, erro: 'escolha a escola do desconto' };
  const centavos = Math.round(Number(valorCentavos));
  if (!Number.isFinite(centavos) || centavos <= 0) {
    return { ok: false, erro: 'o desconto tem de ser um valor maior do que zero' };
  }
  const lista = await lerDescontos(kv);
  /* UM DESCONTO POR ESCOLA, e o novo substitui o anterior. Dois descontos sobrepostos na mesma
   * escola não têm uma soma que signifique alguma coisa — e duas linhas na listagem para a mesma
   * escola obrigariam quem lê a decidir qual é a que vale. */
  const semEsta = lista.filter((d) => d.escola !== slug);
  const registo = {
    id: slug + '-' + Date.now(),
    escola: slug,
    valorCentavos: centavos,
    valor: comercial.reais(centavos),
    motivo: String(motivo || '').trim() || null,
    em: new Date().toISOString(),
    por: quem || null,
  };
  semEsta.unshift(registo);
  try {
    await kv.put(chaveDosDescontos(), JSON.stringify({ lista: semEsta.slice(0, 500) }));
    return { ok: true, desconto: registo, lista: semEsta };
  } catch (erro) {
    return { ok: false, erro: (erro && erro.message) || String(erro) };
  }
}

/** Retira o desconto de uma escola. Apagar um benefício é um facto, e fica dito na listagem. */
async function retirarDesconto(kv, escola) {
  if (!kv || typeof kv.get !== 'function' || typeof kv.put !== 'function') {
    return { ok: false, erro: 'sem KV nesta ligação' };
  }
  const slug = String(escola || '').trim();
  const lista = await lerDescontos(kv);
  const ficam = lista.filter((d) => d.escola !== slug);
  if (ficam.length === lista.length) return { ok: false, erro: 'essa escola não tem desconto' };
  try {
    await kv.put(chaveDosDescontos(), JSON.stringify({ lista: ficam }));
    return { ok: true, lista: ficam };
  } catch (erro) {
    return { ok: false, erro: (erro && erro.message) || String(erro) };
  }
}


function chaveComercial(escola) {
  return 'bastidores/' + String(escola || '').trim() + '/comercial';
}

/** Lê o estado comercial. Sem registo (ou ilegível) → `ativa`, e o motivo é dito no campo. */
/**
 * A CHAVE DO ENSAIO DE UMA ESCOLA (17/11/2026) — `null` quando não há, que é o caso normal.
 *
 * Uma função e não uma linha repetida em dois sítios: o painel e a página da escola têm de ler a
 * MESMA chave e validá-la da MESMA maneira, ou volta a haver duas respostas para «esta escola está
 * em ensaio?» — que é o defeito que esta função existe para fechar.
 */
/**
 * QUANTOS ALUNOS ATIVOS TEM A ESCOLA — a entrada da cobrança por aluno (11/12/2026).
 *
 * A FATURA DEPENDE DESTE NÚMERO, e é por isso que ele se lê aqui e não se adivinha. O painel do
 * financeiro mostra o que cada escola deve, e uma mensalidade que ignorasse os alunos estaria a
 * cobrar menos do que o contratado — sem que ninguém, do lado de quem cobra, tivesse como o notar.
 *
 * DEVOLVE `null` QUANDO NÃO CONSEGUIU LER, e nunca `0`: «não tem alunos» e «não consegui contar» são
 * respostas diferentes, e a segunda tem de deixar a fatura cair para o valor gravado em vez de a
 * baixar para o do plano. A conta é a MESMA do cadastro (`comercial.contarAlunosAtivos`), e a
 * chave é a mesma que a Produção lê (`bastidores/<escola>/alunas`).
 *
 * O CUSTO é uma leitura por escola nesta página. Aceita-se, e é declarado: a alternativa era uma
 * cópia da contagem no contrato, que envelhece no dia seguinte ao primeiro cadastro. A lista do
 * financeiro é da proprietária e abre-se algumas vezes por dia; a fatura certa vale uma leitura.
 */
/**
 * O CADASTRO, E NÃO SÓ A CONTAGEM (11/12/2026) — a leitura que o pró-rata obriga.
 *
 * A contagem sabe QUANTAS alunas a escola tem; o pró-rata precisa de saber DESDE QUANDO cada uma
 * está lá, e essa data só existe no registo. As duas saem da MESMA chave e da MESMA leitura — uma
 * função a mais seria uma segunda ida ao KV para a mesma pergunta.
 *
 * `null` quando não se leu (sem KV, sem escola, chave ilegível): a disciplina de sempre, porque
 * `[]` seria a afirmação de que a escola não tem alunas — e isso baixaria a fatura por um erro de
 * rede, do lado de quem cobra, sem ninguém notar.
 */
async function lerCadastroDeAlunas(kv, escola) {
  if (!kv || typeof kv.get !== 'function' || !escola) return null;
  try {
    const texto = await kv.get('bastidores/' + escola + '/alunas');
    const lista = texto ? JSON.parse(texto) : [];
    return Array.isArray(lista) ? lista : null;
  } catch (erro) { return null; }
}

async function lerEnsaio(kv, escola) {
  if (!kv || typeof kv.get !== 'function' || !escola) return null;
  try {
    const texto = await kv.get('bastidores/' + escola + '/ensaio');
    if (!texto) return null;
    const valor = JSON.parse(texto);
    return valor && Number(valor.minutosPorPeriodo) > 0 ? valor : null;
  } catch (erro) { return null; }
}

/**
 * O QUE UM REGISTO COMERCIAL É QUANDO NÃO EXISTE — e porque é que este objecto já foi um defeito.
 *
 * `REGISTO_AUSENTE` é a FORMA DA RESPOSTA, e nunca a forma do que se grava. Ele nasceu a 22/11/2026
 * para a `estadoDoExpurgo` poder dizer «não há cadastro desta escola» em vez de «a escola está
 * habilitada» — a segunda frase afirma um estado que ninguém leu. Está certo, e é a única coisa que
 * ele serve.
 *
 * O DEFEITO QUE ELE CAUSOU, medido ao vivo a 22/11/2026: o `gravarComercial` lê o anterior por esta
 * função e faz `Object.assign`. Numa escola SEM registo gravado, o «anterior» era este esboço — e
 * ele foi GRAVADO: `{"estado":"suspensa","semRegisto":true,"plano":null,…}`. A partir daí a mesma
 * guarda que existia para não mentir passou a afirmar uma coisa FALSA (que a escola não tem
 * cadastro, quando ela tem um registo que diz «suspensa desde tal dia»), e a escola tornou-se
 * **impossível de expurgar para sempre**. Foi o que ela viu: «Eu já desabilitei, eu já esperei o
 * tempo que tinha que esperar e eu não consigo apagar a escola.»
 *
 * A LIÇÃO, e é a mesma de outras três neste ficheiro: **a forma de uma leitura não é a forma de uma
 * escrita.** Um objecto que responde «não há nada» não pode ser o que se persiste — persisti-lo
 * transforma a ausência num facto, e um facto inventado é pior do que a ausência.
 */
const REGISTO_AUSENTE = Object.freeze({
  estado: 'ativa', motivo: 'sem registo comercial', semRegisto: true, plano: null, valor: null,
});

async function lerComercial(kv, escola) {
  const vazio = Object.assign({}, REGISTO_AUSENTE);
  if (!kv || typeof kv.get !== 'function' || !escola) return vazio;
  try {
    const texto = await kv.get(chaveComercial(escola));
    if (!texto) return vazio;
    const registo = JSON.parse(texto);
    const estado = ESTADOS_COMERCIAL.indexOf(String(registo.estado || '')) !== -1
      ? String(registo.estado) : 'ativa';
    return Object.assign({}, registo, { estado, motivo: null });
  } catch (erro) {
    return vazio;
  }
}

/**
 * Grava o estado comercial. O elo anterior NÃO se reescreve: os pagamentos acumulam.
 *
 * `opcoes.substituir` começa do ZERO, e existe por um caso só (16/11/2026): a RECRIAÇÃO de uma
 * escola apagada. O registo do KV é da encarnação ANTERIOR — tem o plano e o valor de então, a
 * `habilitadaEm` de outro tempo e a `desabilitadaEm` que levou ao expurgo. Herdá-lo faria a escola
 * recriada nascer com uma data de suspensão que já não é dela, e a coluna «Desabilitada» das vivas
 * passaria a mostrar o passado de uma escola que agora está a aguardar conciliação. A MEMÓRIA não
 * se perde: ela está no elo (`expurgo[]`, e a `recriacao[]` que o CI acrescenta), que é onde a
 * proveniência se guarda — o KV é estado, não história.
 */
async function gravarComercial(kv, escola, mudanca, quem, opcoes) {
  if (!kv || typeof kv.put !== 'function') return { ok: false, erro: 'sem KV' };
  const limpar = Boolean(opcoes && opcoes.substituir);
  const lido = limpar
    ? { estado: ESTADOS_COMERCIAL[1] || 'ativa' }
    : await lerComercial(kv, escola);
  /* O SINAL DE «NÃO LI NADA» NÃO SE GRAVA (22/11/2026). `lerComercial` devolve o esboço quando a
   * chave não existe; misturá-lo no que se escreve punha o `semRegisto: true` dentro do registo e
   * a escola deixava de poder ser expurgada — ver a nota grande do `REGISTO_AUSENTE`. O `motivo`
   * também não é dado: é a frase que a leitura usa quando não há nada.
   *
   * O QUE FICA: o que a leitura leu de verdade. Numa escola sem registo, o anterior é o estado
   * por omissão e mais nada — o que é exactamente a verdade. */
  const anterior = Object.assign({}, lido);
  delete anterior.semRegisto;
  delete anterior.motivo;
  const agora = new Date().toISOString();
  /* `undefined` NÃO SOBRESCREVE O QUE ESTÁ GRAVADO (01/12/2026) — e o defeito que isto fechou
   * custou dois meses de mensalidade a mostrar zero.
   *
   * O `Object.assign` copia as chaves que existem, mesmo quando o valor é `undefined`, e o
   * `JSON.stringify` deita fora as chaves com `undefined`. Resultado: `Object.assign({}, anterior,
   * { valorCentavos: undefined })` APAGA o `valorCentavos` do registo — e o registo fica com o
   * plano, a data e a capacidade, sem o preço. Foi o que aconteceu à `breu`: o painel chamou
   * `/api/estado-comercial` para habilitar a escola sem mandar valor («Habilitar» não pergunta o
   * preço), a rota passou `valorCentavos: undefined`, e o valor contratado **desapareceu do KV**.
   * Medido a 01/12/2026 no registo real: `plano: basico`, `capacidade.aulas: 130`,
   * `historico[0].valor: 6990` — e nenhum `valorCentavos`.
   *
   * A regra passa a ser a óbvia: só entra no registo o que a mudança traz DEFINIDO. Quem quer
   * apagar um campo, apaga-o com `null` — que sobrevive ao `JSON.stringify` e é um valor. */
  const definidos = Object.fromEntries(
    Object.entries(mudanca || {}).filter(([, v]) => v !== undefined),
  );
  const registo = Object.assign({}, anterior, definidos, {
    estado: mudanca.estado || anterior.estado,
    atualizadoEm: agora,
    atualizadoPor: quem || null,
  });
  delete registo.motivo;
  delete registo.semRegisto;
  /* A DATA DA CONTRATAÇÃO, COMO FACTO PRÓPRIO (25/11/2026).
   *
   * «Coloca aqui também uma auditoria, uma linha acima do botão gravar o contrato que indica a data
   * em que foi feita a contratação do contrato para fazer melhor controle. […] E se for gravado o
   * contrato, atualiza a auditoria, a data em que foi feita a contratação desse novo contrato.»
   *
   * É DIFERENTE DO `atualizadoEm`, e é essa diferença que a torna necessária: o `atualizadoEm` anda
   * a cada escrita do registo — habilitar a escola, suspender, informar um pagamento —, e nenhuma
   * dessas coisas é contratar. A pergunta «desde quando esta escola paga isto?» não tinha resposta
   * directa.
   *
   * SÓ SE CARIMBA QUANDO ALGO MUDOU, e quem o decide é quem chama (`opcoes.contratoNovo`, calculado
   * na rota pela comparação da assinatura do contrato). Carimbar sempre faria da data a do último
   * clique em «Gravar», e a auditoria diria «contratado ontem» sobre um contrato de um ano.
   *
   * O RELÓGIO É UM SÓ: o carimbo é este `agora`, o mesmo que o `atualizadoEm` e o elo do histórico
   * levam. Duas chamadas a `new Date()` no mesmo gesto dariam duas datas para o mesmo facto. */
  if (opcoes && opcoes.contratoNovo) registo.contratadoEm = agora;
  /* A DATA DE CADA MUDANÇA DE ESTADO, guardada como facto próprio (25/11/2026).
   *
   * O histórico já tinha o «quando» de cada elo, mas ler a última transição de lá a cada linha de
   * uma tabela é varrer uma lista para responder a uma pergunta que tem uma resposta só. Dois
   * campos dizem-na diretamente:
   *
   *   · `habilitadaEm` — quando o acesso foi ABERTO pela última vez;
   *   · `desabilitadaEm` — quando foi FECHADO pela última vez. É daqui que conta a carência de
   *     três meses até a escola poder ser apagada.
   *
   * E eles NÃO se apagam um ao outro: uma escola que é suspensa hoje e habilitada amanhã tem as
   * duas datas verdadeiras, e a pergunta «já esteve suspensa?» continua a ter resposta. Só o campo
   * do estado que MUDOU é reescrito — carimbar os dois em cada mudança faria de cada um a data da
   * última coisa que aconteceu, que é o que o `atualizadoEm` já diz. */
  const estadoNovo = registo.estado;
  if (estadoNovo !== anterior.estado) {
    if (estadoNovo === 'ativa') registo.habilitadaEm = agora;
    if (estadoNovo === 'suspensa') registo.desabilitadaEm = agora;
  }
  // A PRIMEIRA VEZ numa escola nova: ela nasce `aguardando` e isso não é uma habilitação nem uma
  // suspensão. Só quando alguém ABRE o acesso é que existe uma data de abertura.
  if (estadoNovo === 'ativa' && !registo.habilitadaEm) registo.habilitadaEm = agora;
  /* O HISTÓRICO É A MEMÓRIA DO QUE ACONTECEU, e não o estado de agora. Cada mudança deixa um elo
   * — quem, quando, de que para quê, e por quanto. É a mesma disciplina da proveniência: um estado
   * que se sobrescreve não responde à pergunta «esta escola já esteve suspensa?». */
  const elo = {
    em: agora,
    para: registo.estado,
    por: quem || null,
    valor: mudanca.valorCentavos !== undefined ? mudanca.valorCentavos : null,
    nota: mudanca.nota || null,
  };
  const historico = Array.isArray(anterior.historico) ? anterior.historico.slice() : [];
  historico.push(elo);
  registo.historico = historico.slice(-60);
  if (!registo.criadoEm && mudanca.criadoEm) registo.criadoEm = mudanca.criadoEm;
  try {
    await kv.put(chaveComercial(escola), JSON.stringify(registo));
    return { ok: true, comercial: registo };
  } catch (erro) {
    return { ok: false, erro: (erro && erro.message) || String(erro) };
  }
}

/**
 * RECRIAR A ESCOLA A PARTIR DA PROVENIÊNCIA (16/11/2026).
 *
 * O QUE ELA DESCREVEU, e é o ciclo comercial inteiro: «a escola Duo agora está na lista de escolas
 * apagadas […] por causa da proveniência, temos todos os dados que a gente precisa para criar a
 * escola […] eu vou clicar então em recriar, e aí eu recrio a escola e vou mandar a chave Pix para
 * ele fazer o pagamento. Aí a escola vai estar lá nas escolas vivas, aguardando para ser
 * habilitada. Aí então, depois que eu fizer a conciliação bancária, eu vou lá e habilito a escola
 * e aí já está tudo certo.»
 *
 * O ELO TEM QUASE TUDO, e é de propósito que ele tenha: o slug, o professor (slug e nome), o
 * responsável, o ciclo e o `shard` sobrevivem ao expurgo porque são a memória de que a escola
 * existiu. O que ele **não** tem, e não pode ter, são as duas senhas: elas nunca estiveram no
 * repositório — só no Worker, como segredo, e nas chaves do KV como hash+sal.
 *
 * AS SENHAS, ENTÃO, TÊM DUAS ORIGENS, e a ordem é esta:
 *   1. as que vierem do pedido (a pessoa escolheu novas — é o caso de quem não se lembra);
 *   2. as que já estão no cofre (`bastidores/<escola>/dono`), quando o pedido vem sem senha. É o
 *      caso normal de uma escola de shard, onde o expurgo não apagou o KV: **o professor continua
 *      a entrar com a senha que já tinha**, e a recriação não inventa outra que ninguém sabe.
 *
 * Sem nenhuma das duas, a recriação RECUSA. Uma escola recriada sem senha é uma escola no ar que
 * não abre para ninguém — pior do que não ter sido recriada.
 *
 * O QUE NÃO SE FAZ AQUI: não se escreve no elo. A `recriacao[]` é escritura do `criar-escola.sh`
 * (que é quem vê o índice e regista «esta encarnação nasceu»), e escrevê-la daqui seria uma
 * segunda opinião sobre a mesma linha do tempo, a competir com o CI pelo mesmo commit.
 */
/**
 * O CONVITE — o clique «Recriar» passou a mandar um e-mail, e não a criar a escola (16/11/2026).
 *
 * O FLUXO QUE ELA DESENHOU, na letra: «quando eu clicar em recriar […] envia um e-mail para o
 * e-mail cadastrado da escola que a gente está recriando, tanto para o professor quanto para a
 * escola. Lá ele tem um link que acessa essa tela […] que ali ele escolhe o plano e ele cadastra a
 * senha. […] Aí ele envia […] Aí aguarda a conciliação.»
 *
 * PORQUE É QUE A ESCOLA CRIA A PRÓPRIA SENHA, e é a decisão que faz este desenho valer: a senha
 * antiga não serve (o expurgo levou-a, numa escola de Worker próprio), e a nova não deve passar
 * pela mão de ninguém. Quem a escreve é quem vai usá-la, no navegador de quem vai usá-la.
 *
 * O QUE ESTA FUNÇÃO NÃO FAZ, e é deliberado: não cria nada. Ela só emite o convite. A escola é
 * criada quando o professor submeter a página — e é isso que separa «eu convidei» de «a escola
 * existe», que eram a mesma coisa na versão anterior e não deviam ser.
 *
 * AS GUARDAS SÃO AS DA RECRIAÇÃO, e são as mesmas funções: sem elo não há o que convidar; sem
 * expurgo não há o que recriar; recriada depois do expurgo, a escola já está viva; e o convite
 * anterior ainda aberto não é um erro — é um segundo e-mail com um link novo, que substitui o
 * Velho (um convite por escola, e o último é o que vale).
 */
/**
 * O RETRATO DA ESCOLA — o que sobrou dela no último instante antes de o expurgo a apagar.
 *
 * O QUE ELE RESPONDE, e é o que a página do convite precisa: quantos documentos existem, quem eles
 * descrevem, e onde está o commit que os tem. Não devolve os documentos — a página não os lê, e o
 * Worker não os escreve: quem os traz de volta é o runner (`tools/restaurar-retrato.js`), com o
 * repositório inteiro à mão.
 *
 * O COMMIT VEM DO ELO QUANDO ELE O TEM, e do Git quando não tem (ver `commitDoRetratoDaEscola`).
 * A segunda via é para os expurgos de antes de 16/11/2026 — sem ela, a primeira escola que se
 * quisesse trazer de volta seria justamente a que não teria retrato.
 *
 * NUNCA LANÇA. Um retrato ilegível não pode impedir um convite: devolve `{ ok: false, motivo }`, e
 * quem o lê diz «não há dados a restaurar» em vez de «não foi possível convidar».
 */
async function lerRetratoDaEscola({ env, escola, token, elo, fetchImpl }) {
  const slug = String(escola || '').trim();
  if (!token || !slug) return { ok: false, motivo: 'sem token ou sem escola' };
  const inventario = elo || await eloDaEscola({ token, slug, fetchImpl, env });
  if (!inventario) return { ok: false, motivo: 'a escola não tem elo' };

  let commit = null;
  let origem = null;
  const expurgos = Array.isArray(inventario.expurgo) ? inventario.expurgo : [];
  for (let i = expurgos.length - 1; i >= 0; i -= 1) {
    const apontado = String((expurgos[i] && expurgos[i].commit_antes) || '').trim();
    if (apontado) { commit = apontado; origem = 'elo'; break; }
  }
  if (!commit) {
    try {
      const doGit = await commitDoRetratoDaEscola({
        token, ...doGitHub(env), ref: REF, slug, fetchImpl,
      });
      if (doGit && doGit.commit) { commit = doGit.commit; origem = 'git'; }
    } catch (erro) { commit = null; }
  }
  if (!commit) return { ok: false, motivo: 'não há como saber qual foi o último estado da escola' };

  let indice = null;
  try {
    const texto = await lerArquivo({
      token, ...doGitHub(env), ref: commit,
      caminho: 'escola/' + slug + '/envelopes/.indice.json', fetchImpl,
    });
    indice = texto ? JSON.parse(texto) : null;
  } catch (erro) { indice = null; }

  const contagem = retrato.contar(indice || {});
  return {
    ok: true,
    commit,
    origem,
    /* O QUE A PÁGINA E A ROTA PRECISAM, e nada mais: nem os resumos, nem os nomes dos ficheiros.
     * A lista de alunas viaja porque o aviso tem de PODER nomear quem sai, se ela quiser. */
    documentos: contagem.documentos,
    alunos: contagem.alunos.map((a) => a.nome),
    professores: contagem.professores.map((p) => p.nome),
  };
}

/**
 * A MESMA DECISÃO DA CAPACIDADE, A PARTIR DE NOMES — para quem só tem a contagem guardada.
 *
 * `retrato.escolher` trabalha sobre o índice do acervo (os ficheiros, com os resumos). No Worker,
 * depois de o convite ter sido emitido, o que existe é o que o convite GUARDOU: os nomes das
 * professoras e das alunas. A regra é a mesma — quantos cabem, quem fica, quem sai —, e por isso
 * ela mora aqui, uma vez, e não numa segunda versão escrita à mão na rota.
 */
function escolhaPorNomes({ professores, alunos } = {}, capacidade = {}) {
  const listaP = Array.isArray(professores) ? professores : [];
  const listaA = Array.isArray(alunos) ? alunos : [];
  const limiteP = Math.max(0, Number(capacidade.professores) || 0);
  const limiteA = Math.max(0, Number(capacidade.alunos) || 0);
  const ficamP = listaP.slice(0, limiteP);
  const saemP = listaP.slice(limiteP);
  const ficamA = listaA.slice(0, limiteA);
  const saemA = listaA.slice(limiteA);
  return {
    cabe: saemP.length === 0 && saemA.length === 0,
    professores: { total: listaP.length, mantidos: ficamP, descartados: saemP },
    alunos: { total: listaA.length, mantidos: ficamA, descartados: saemA },
    capacidade: { professores: limiteP, alunos: limiteA },
  };
}

async function criarConvite({ env, escola, por }) {
  const slug = String(escola || '').trim();
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) return { ok: false, status: 400, erro: 'slug de escola inválido' };
  const ghToken = env && env.GITHUB_TOKEN;
  if (!ghToken) return { ok: false, status: 500, erro: 'GITHUB_TOKEN ausente no Worker' };

  const elo = await eloDaEscola({ token: ghToken, slug, env });
  if (!elo) {
    return {
      ok: false, status: 404,
      erro: 'a escola «' + slug + '» não tem elo (`escola/' + slug + '/indice.json`) — sem '
        + 'proveniência não há o que recriar. Para uma escola nova, use «Criar nova escola».',
    };
  }
  const expurgos = Array.isArray(elo.expurgo) ? elo.expurgo : [];
  if (!expurgos.length) {
    return {
      ok: false, status: 409,
      erro: 'a escola «' + slug + '» nunca foi apagada — não há convite a fazer. Ela está na '
        + 'lista das vivas.',
    };
  }
  const ultimoExpurgo = expurgos
    .map((e) => Date.parse((e && e.em) || ''))
    .filter((x) => Number.isFinite(x))
    .sort((a, b) => b - a)[0];
  const expurgadaEm = Number.isFinite(ultimoExpurgo) ? new Date(ultimoExpurgo).toISOString() : null;
  const comercialDaVez = await lerComercial(env && env.PADD_KV, slug);
  if (reconstruindo({ comercial: comercialDaVez, expurgada_em: expurgadaEm })) {
    return {
      ok: false, status: 409,
      erro: 'a recriação de «' + slug + '» já está em curso: o motor está a subir (leva dois ou '
        + 'três minutos) e a escola aparece nas vivas como «a nascer».',
    };
  }
  /* A DÍVIDA TRAVA A RELAÇÃO NOVA — e o server é a porta, não o botão (27/11/2026).
   *
   * «Eu só posso começar um processo novo, reabilitar a escola, se ela não tiver dívida também. Eu
   * nem posso acionar o botão se ela tiver dívida.»
   *
   * O botão desligado em `/escolas-apagadas` é a informação; esta guarda é a trava. Uma escola que
   * encerrou devendo e volta a começar sem quitar deixa a dívida órfã: ela sai do monitor da
   * inadimplência (a lista é das vivas), deixa de ser cobrável, e o mês em que ela devia volta a
   * acontecer como se nunca tivesse existido. É a mesma família de erro que a regra de 23/11
   * persegue — o financeiro é a prova de que ela pagou, e é também a prova de que não pagou.
   *
   * A CONTA É A MESMA DA LISTA (`mensalidades.dividaDaSituacao`), sobre o mesmo livro: um sítio a
   * responder «há dívida?», e não dois a divergir no dia em que um deles mudasse. */
  const dividaDaVez = mensalidades.dividaDaSituacao(mensalidades.situacaoDaEscola({
    escola: slug, contrato: comercialDaVez, livro: await mensalidades.lerLivro(env && env.PADD_KV),
    /* A dívida para no expurgo: é a mesma conta da lista e do extrato, com o mesmo tecto. */
    ate: expurgadaEm,
  }));
  if (dividaDaVez.tem) {
    return {
      ok: false, status: 409, divida: dividaDaVez,
      erro: dividaDaVez.frase + ' Regularize no Financeiro antes de recriar a escola — a relação '
        + 'nova começa sem dívida, e a antiga continua registada.',
    };
  }

  /* O NOME E OS DESTINATÁRIOS. O nome sai do cadastro quando ele reproduz o slug (é o mesmo
   * cuidado da recriação); sem cadastro, do slug. Os contactos saem do KV — e quando não há
   * nenhum, o convite NÃO falha: ele volta com o link, e ela manda-o por WhatsApp. */
  /* O CADASTRO QUE O EXPURGO GUARDOU ENTRA AQUI TAMBÉM (23/11/2026) — e o convite é o primeiro a
   * ganhar com isso.
   *
   * O convite leva o nome da escola e os contactos que o recebem. Os dois viviam no cadastro, e o
   * cadastro de uma escola purgada foi apagado — logo o convite saía com o nome derivado do slug
   * («Breu» em vez de «Escola Breu») e só para o endereço do PROFESSOR, porque o da escola já não
   * existia. Com o registo guardado, o convite chega às duas partes, que é o que ele promete.
   *
   * A LEITURA É LIVRE E NÃO ESCREVE NADA: o convite não muda o cadastro da escola. Quem o repõe é
   * a recriação, e só depois de a escola existir. */
  const cadastro = (await lerCadastroDaEscola(env, slug)) || (await lerCadastroHistorico(env, slug));
  const nomeDoCadastro = String((cadastro && cadastro.escolaNome) || '').trim();
  const nome = (nomeDoCadastro && slugificar(nomeDoCadastro) === slug) ? nomeDoCadastro : tituloDoSlug(slug);
  const paraOMail = await cadastroParaOMail({ env, escola: slug, professor: (responsavelDoInventario(elo).slug || ''), nome, registo: cadastro });

  /* O TOKEN TEM DUAS PARTES, e cada uma resolve um problema: o SLUG à frente diz ao KV que chave
   * ler (sem enumerar o namespace); os 32 hex são o segredo, e só o hash deles fica guardado. */
  const segredo = convite.novoToken();
  const token = slug + '-' + segredo;
  const agora = new Date();
  /* O RETRATO ENTRA NO CONVITE, E É AQUI QUE ELE É LIDO (16/11/2026).
   *
   * Podia ser a página a perguntá-lo, a cada abertura. Não é, por duas razões: a página é PÚBLICA
   * (cada abertura custaria leituras ao GitHub, sem ninguém a pagar por elas) e o retrato não muda
   * — o expurgo já aconteceu, e o commit que tem os documentos é um facto do passado. Lido no
   * momento em que o convite nasce, é o mesmo número para todos os que abrirem o link. */
  let doRetrato = null;
  try {
    doRetrato = await lerRetratoDaEscola({ env, escola: slug, token: ghToken, elo });
  } catch (erro) { doRetrato = null; }
  const registo = {
    escola: slug,
    nome,
    hash: await convite.hashDoToken(segredo),
    criadoEm: agora.toISOString(),
    expiraEm: convite.validadeDe(agora),
    pedidoPor: por || null,
    retrato: doRetrato && doRetrato.ok
      ? {
        commit: doRetrato.commit, origem: doRetrato.origem,
        documentos: doRetrato.documentos,
        alunos: doRetrato.alunos, professores: doRetrato.professores,
      }
      : null,
  };
  const kv = env && env.PADD_KV;
  if (!kv || typeof kv.put !== 'function') {
    return { ok: false, status: 500, erro: 'sem KV: o convite não pode ser guardado' };
  }
  try {
    await kv.put(chaveDoConvite(slug), JSON.stringify(registo));
  } catch (erro) {
    return { ok: false, status: 500, erro: 'não consegui guardar o convite: ' + ((erro && erro.message) || String(erro)) };
  }

  const link = urlDaPaginaPublica(env) + '/recriar/' + token;
  const mensagem = correio.comporConvite({
    escola: slug, nome, url: link, expiraEm: registo.expiraEm, dias: convite.DIAS_DE_VALIDADE,
  });
  mensagem.para = cadastroDaEscola.destinatarios(paraOMail);
  const desfecho = await enviarEContar({ env, mensagem });
  if (!desfecho.enviado) {
    await correio.guardarNaCaixaDeSaida({ kv, escola: slug, mensagem, desfecho });
  }
  return {
    ok: true,
    escola: slug,
    nome,
    para: mensagem.para,
    /* O LINK SÓ VOLTA PORQUE A ROTA É DA PROPRIETÁRIA (atrás da senha da raiz). Quando o e-mail
     * não sai, é ele que ela manda à mão; quando sai, é a confirmação de para onde foi. */
    link,
    expiraEm: registo.expiraEm,
    expiraEmTexto: fuso.quandoLocal(registo.expiraEm),
    /* O QUE A ESCOLA AINDA TEM, para a proprietária o saber ANTES de a escola escolher o plano:
     * um convite para uma escola com 40 alunas e um plano de 10 é uma conversa que ela quer ter
     * com antecedência, e não uma surpresa na página. */
    retrato: registo.retrato,
    correio: { enviado: desfecho.enviado === true, motivo: desfecho.motivo || null, detalhe: desfecho.detalhe || null },
  };
}

/** A chave do convite no KV — do TENANT, para o expurgo da escola o levar com o resto. */
function chaveDoConvite(escola) {
  return 'bastidores/' + String(escola || '').trim() + '/convite';
}

/**
 * O CONVITE DE UM PEDIDO — lido do KV e conferido pelo núcleo.
 *
 * Devolve `{ ok, escola, registo }` ou `{ ok:false, motivo }`. Não distingue «não existe» de
 * «existe e não confere»: a frase é a mesma, e a diferença só ajudaria a quem está a adivinhar.
 */
async function lerConvite({ env, token }) {
  const kv = env && env.PADD_KV;
  if (!kv || typeof kv.get !== 'function') return { ok: false, motivo: 'sem KV neste Worker' };
  /* NÃO SE PROCURA POR TOKEN. O KV não sabe responder «qual é a escola deste hash» — e procurar
   * obrigaria a enumerar o namespace, que é a operação que estourou a cota em 18/10/2026. O token
   * leva o slug à frente: `<slug>-<32 hex>`. O slug não é segredo (está em tudo), o hash é — e o
   * que autentica continua a ser o hash. */
  const m = /^([a-z0-9][a-z0-9-]*)-([a-f0-9]{32})$/i.exec(String(token || ''));
  if (!m) {
    return { ok: false, motivo: 'O endereço do convite não está completo. Copie o link inteiro da mensagem.' };
  }
  const escola = m[1];
  const segredo = m[2];
  let registo = null;
  try {
    const texto = await kv.get(chaveDoConvite(escola));
    registo = texto ? JSON.parse(texto) : null;
  } catch (erro) { registo = null; }
  const estado = await convite.estadoDoConvite(registo, segredo);
  if (!estado.ok) return estado;
  return { ok: true, escola, registo, estado };
}

/**
 * O AVISO A QUEM CONCILIA — «A escola X contratou o serviço da Lastro» (16/11/2026).
 *
 * Vai para o endereço do proprietário (`CORREIO_DO_PROPRIETARIO`, com `lastro@padd.com.br` por
 * omissão), e leva o HORÁRIO DO CLIQUE e o nome da escola, que é o que permite achar o Pix no
 * extrato «por proximidade». Falhar aqui não desfaz o cadastro: a escola existe, e o desfecho é
 * dito na resposta.
 */
/**
 * AS DUAS CARTAS DO EXPURGO (16/11/2026).
 *
 * «Quando eu expurgar uma escola, tem que disparar um e-mail para mim no lastro@padd.com.br e outro
 * para o professor e para a escola, que são os e-mails cadastrados […] avisando que a escola foi
 * removida completamente do sistema […] E que, no caso da escola e do professor, reforce o convite
 * de que ele é bem-vindo para retornar ao uso do sistema quando quiser, e seja gentil.»
 *
 * DUAS MENSAGENS, DOIS TONS, E É A MESMA FUNÇÃO: a de quem administra diz o que se procura depois
 * (o quê, quando, o que ficou por apagar); a de quem perdeu a escola diz o facto e deixa a porta
 * aberta. Duas funções separadas divergiriam no dia em que uma delas aprendesse um facto novo.
 *
 * O QUE OS CONTACTOS TÊM DE SER LIDOS **ANTES** DO EXPURGO. A limpeza do KV apaga
 * `bastidores/<slug>/` inteiro — o cadastro com o e-mail da escola vai com ele. Ler depois seria
 * procurar o endereço numa gaveta que já foi para o lixo, e a carta não sairia precisamente no caso
 * em que ela é mais devida. É por isso que os contactos chegam por parâmetro, já lidos.
 *
 * NÃO FAZ FALHAR O EXPURGO, e é a regra do resto do correio: a escola já não existe. O desfecho
 * viaja no relatório, ao lado do que foi apagado.
 */
async function avisarDoExpurgo({ env, escola, nome, quando, professor, contactos, apagados,
  kv, proveniencia, motivo }) {
  const quandoTexto = fuso.quandoLocal(quando);
  const lista = Array.isArray(contactos) ? contactos : [];

  /* A DE QUEM PERDEU A ESCOLA — para o professor E para a escola, deduplicada. Vai mesmo quando
   * não há endereço nenhum: o desfecho diz «não há e-mail a quem enviar», e esse facto é o que se
   * quer ver no relatório (é a diferença entre «não mandei porque não sabia para onde» e «mandei»). */
  const despedida = correio.comporDespedidaDaEscola({
    escola, nome, quandoTexto, professor, apagados,
  });
  despedida.para = lista.slice();
  const paraAEscola = lista.length
    ? await enviarEContar({ env, mensagem: despedida })
    : { enviado: false, motivo: 'o cadastro desta escola não tinha e-mail nenhum' };
  if (!paraAEscola.enviado && lista.length) {
    await correio.guardarNaCaixaDeSaida({
      kv: env && env.PADD_KV, escola: 'sistema', mensagem: despedida, desfecho: paraAEscola,
    });
  }

  const doProprietario = await avisarOProprietarioDoExpurgo({
    env, escola, nome, quando, quandoTexto, professor, contactos: lista, apagados, kv,
    proveniencia, motivo,
  });

  return {
    paraAEscola: Object.assign({ para: lista, assunto: despedida.assunto }, paraAEscola),
    aoProprietario: doProprietario,
  };
}

/** O par do de cima, com o destinatário fixo — o mesmo endereço de `avisarOProprietario`. */
async function avisarOProprietarioDoExpurgo({ env, escola, nome, quando, quandoTexto, professor,
  contactos, apagados, kv, proveniencia, motivo }) {
  const para = String((env && env.CORREIO_DO_PROPRIETARIO) || 'lastro@padd.com.br').trim();
  const mensagem = correio.comporAvisoDeExpurgoAoProprietario({
    escola, nome, quando, quandoTexto, professor, contactos, apagados, kv, proveniencia, motivo,
  });
  mensagem.para = [para];
  const desfecho = await enviarEContar({ env, mensagem });
  if (!desfecho.enviado) {
    await correio.guardarNaCaixaDeSaida({
      kv: env && env.PADD_KV, escola: 'sistema', mensagem, desfecho,
    });
  }
  return Object.assign({ para, assunto: mensagem.assunto }, desfecho);
}

async function avisarOProprietario({ env, escola, nome, escolha, quando, professor, contactos, recriada }) {
  const para = String((env && env.CORREIO_DO_PROPRIETARIO) || 'lastro@padd.com.br').trim();
  const mensagem = correio.comporAvisoAoProprietario({
    escola,
    nome,
    plano: escolha.planoNome || escolha.plano,
    valor: escolha.valor,
    capacidade: escolha.capacidade,
    quando,
    quandoTexto: fuso.quandoLocal(quando),
    professor,
    contactos,
    recriada,
  });
  mensagem.para = [para];
  const desfecho = await enviarEContar({ env, mensagem });
  if (!desfecho.enviado) {
    await correio.guardarNaCaixaDeSaida({
      kv: env && env.PADD_KV, escola: 'sistema', mensagem, desfecho,
    });
  }
  return Object.assign({ para }, desfecho);
}

/**
 * A PÁGINA DO LINK — `GET /visita/<token>` (25/11/2026 — F3).
 *
 * A QUARTA PORTA PÚBLICA deixa de ser um 404: é aqui que a escola nasce. O que a autentica é o token
 * do link, no âmbito `visita` — e o índice (`consultores/link/<hash>`) diz de que consultor e de que
 * visita ele é, com um `get` e sem enumerar nada.
 *
 * AS RECUSAS SÃO A PÁGINA, e não um erro: o link inválido, o consultor suspenso, a visita gasta, a
 * reservada e a expirada devolvem todos **200 com a frase** — quem abre este link é a escola, e uma
 * página de erro do servidor não lhe diz o que fazer. O 404 fica para o que não é uma página: as
 * rotas que não existem.
 *
 * A ÚNICA EXCEPÇÃO É A LEITURA QUE FALHOU: aí é **503**, e a página diz que não leu. É a mesma
 * regra do painel e da área do consultor — «não consegui ler» não é «não existe».
 */
async function respostaDaVisita(request, env) {
  const token = tokenDoCaminho(new URL(request.url), '/visita/');
  const agora = new Date().toISOString();
  const situacao = await consultoresDaCasa.situacaoDoLink(env, token, agora);
  if (situacao.lido === false) {
    return painel.resposta(painel.paginaDaVisita({
      situacao: {
        ok: false,
        motivo: situacao.motivo
          || 'não consegui ler o registo do link agora — nada foi mostrado, e nada foi criado.',
      },
      token,
    }), 503);
  }
  return painel.resposta(painel.paginaDaVisita({
    situacao,
    consultor: situacao.consultor,
    token,
    /* AS MODALIDADES E OS SETE LIMITES VÊM DO CATÁLOGO — a mesma lista que os Bastidores e a
     * página pública usam. Uma cópia aqui passaria a mentir no dia em que o catálogo mudasse. */
    catalogo: Object.assign({}, comercial.catalogoDaPagina(), {
      modalidades: (require('../nucleo/perfil-do-professor.js').LISTA_DE_MODALIDADES || [])
        .map((m) => ({ id: m && m.id, nome: m && m.nome })).filter((m) => m.id),
      /* O PLANO DA CONSULTORIA ENTRA AQUI, e só aqui: o `catalogoDaPagina` serve a página PÚBLICA,
       * e pôr lá a consultoria seria oferecer um plano que ela recusa. */
      consultoria: comercial.consultoriaDaPagina(),
    }),
  }));
}

/**
 * A CRIAÇÃO PELA VISITA — `POST /api/visita/<token>` (25/11/2026 — F3).
 *
 * A ORDEM DESTA ROTA É A COISA MAIS DELICADA DA FASE, e é ela que impede duas escolas de um link só:
 *
 *   1. **valida o link** (existe? o consultor está activo? a visita está aberta?);
 *   2. **RESERVA a visita** — a escrita que faz o segundo pedido simultâneo encontrar a porta
 *      fechada. Sem ela, dois pedidos liam `usadaEm: null` ao mesmo tempo e nasciam duas escolas, e
 *      o consultor receberia por um trabalho que não fez;
 *   3. **cria a escola** pela máquina de sempre (`responderCriacao`, com `origem: 'consultor'`);
 *   4. **gasta a visita** — `usadaEm` + `escolaSlug`. É o elo que diz qual escola nasceu dela;
 *   5. **larga a reserva** se a criação falhou, para o link voltar a servir.
 *
 * O QUE ACONTECE SE O PASSO 4 FALHAR: a escola existe e a visita fica reservada — e a reserva cai
 * sozinha em `MINUTOS_DE_RESERVA`. A resposta diz que a escola foi criada e que o link não ficou
 * marcado. É o mal menor declarado: desfazer a escola seria apagar um cliente por causa de uma
 * escrita de livro.
 */
async function receberAVisita(request, env, deps) {
  const token = tokenDoCaminho(new URL(request.url), '/api/visita/');
  const agora = new Date().toISOString();
  const situacao = await consultoresDaCasa.situacaoDoLink(env, token, agora);
  if (situacao.lido === false) {
    return responderJson({ ok: false, erro: situacao.motivo || 'não consegui ler o registo do link' }, 503);
  }
  if (!situacao.ok) {
    /* A RECUSA DO LINK NÃO É 404: é 410 quando a visita existiu e já não serve (gasta ou expirada),
     * e 409 quando está a ser usada neste momento. O código importa porque a página o lê — mas a
     * FRASE é o que a escola vê, e todas dizem a saída. */
    const status = situacao.estado === 'reservada' ? 409
      : (situacao.estado === 'gasta' || situacao.estado === 'expirada') ? 410
        : 404;
    return responderJson({ ok: false, erro: situacao.motivo, link: situacao.estado || null }, status);
  }

  let corpo = {};
  try { corpo = await request.json(); } catch (erro) { corpo = {}; }

  const reservado = await consultoresDaCasa.reservar(env, situacao.consultor.id, situacao.visita.id, agora);
  if (!reservado.ok) {
    return responderJson({ ok: false, erro: reservado.erro }, reservado.estado === 'reservada' ? 409 : 400);
  }

  /* A CRIAÇÃO É A MESMA FUNÇÃO DO PAINEL E DA PÁGINA PÚBLICA. O que vai de diferente é o contexto:
   * o consultor, a visita, e a origem. Todo o resto — validação, identidade única, slug, resíduo de
   * expurgo, disparo, rollback — é o código que já existe. Duplicá-lo seria a segunda cópia da regra
   * que mais defeitos já deu nesta casa. */
  const pedido = new Request(request.url.replace('/api/visita/', '/api/criar-escola'), {
    method: 'POST',
    headers: request.headers,
    body: JSON.stringify(corpo),
  });
  let resposta;
  try {
    resposta = await deps.responderCriacao(pedido, env, {
      origem: 'consultor',
      exigirCadastro: true,
      consultor: Object.assign({}, situacao.consultor, { visitaId: situacao.visita.id }),
    });
  } catch (erro) {
    await consultoresDaCasa.libertar(env, situacao.consultor.id, situacao.visita.id, new Date().toISOString());
    throw erro;
  }

  const texto = await resposta.text();
  let resultado = {};
  try { resultado = JSON.parse(texto); } catch (erro) { resultado = { ok: false, erro: texto }; }

  if (!resultado.ok) {
    /* A CRIAÇÃO FALHOU ⇒ O LINK VOLTA A SERVIR. Sem isto, uma senha fraca ou um CNPJ repetido
     * queimavam o link — e a escola teria de pedir outro ao consultor por causa de um erro de
     * digitação. A libertação não pode falhar a resposta: se ela própria falhar, a reserva cai
     * sozinha em dez minutos. */
    await consultoresDaCasa.libertar(env, situacao.consultor.id, situacao.visita.id, new Date().toISOString());
    return responderJson(resultado, resposta.status);
  }

  const gasto = await consultoresDaCasa.gastar(
    env, situacao.consultor.id, situacao.visita.id, resultado.escola, new Date().toISOString(),
  );

  return responderJson(Object.assign({}, resultado, {
    /* A VISITA FICOU MARCADA? A resposta diz. Quando não, a escola existe e o link não ficou
     * gasto — e isso é um facto que ela tem de poder ver, e não uma surpresa no dia das contas. */
    visitaGasta: gasto.ok,
    ...(gasto.ok ? {} : { aviso: 'a escola foi criada, mas o link não ficou marcado como usado: '
      + (gasto.erro || 'motivo não declarado') }),
  }), 201);
}

/* ══════════════════════════════════════════════════════════════════════════════════════════════
 * A ÁREA DO CONSULTOR — `GET /consultor/<token>` (25/11/2026 — F2)
 *
 * É A QUARTA PORTA PÚBLICA deste Worker, e a única que não é do dono nem da escola: quem a abre é
 * o consultor, num endereço que ela lhe mandou ao activar. O que a autentica é o token — 32 hex
 * aleatórios, guardados só como hash (`nucleo/segredo.js`), no âmbito `acesso`.
 *
 * AS TRÊS RESPOSTAS, e a diferença entre elas é o desenho:
 *
 *   | o token | o que acontece |
 *   |:--|:--|
 *   | não é de ninguém | **404**, sem explicação. Um 401 ou uma frase diriam a quem tentasse que ali há uma porta |
 *   | é de um consultor inactivo | a página abre e diz que o acesso está **suspenso** — ele tem o token certo, e uma porta que se fecha em silêncio faz o consultor ligar a dizer que o sistema partiu |
 *   | é de um consultor activo | a área dele: as visitas, o botão de gerar, e nada mais |
 *
 * O QUE ESTA PÁGINA NUNCA MOSTRA: escola nenhuma do sistema, movimento nenhum, valor nenhum. Ele
 * vê as visitas que ele próprio marcou. É a parede que separa o consultor do painel.
 * ══════════════════════════════════════════════════════════════════════════════════════════════ */

/** O token que vem no caminho — sem a barra final que um link copiado às vezes traz. */
function tokenDoCaminho(url, prefixo) {
  const resto = String(url.pathname || '').startsWith(prefixo)
    ? String(url.pathname || '').slice(prefixo.length)
    : '';
  let limpo = resto;
  try { limpo = decodeURIComponent(resto); } catch (erro) { limpo = resto; }
  return limpo.replace(/\/+$/, '').trim();
}

/** O 404 desta casa: o mesmo texto para todos os caminhos que não existem, e sem cache. */
function naoEncontrado() {
  return new Response('não encontrado', {
    status: 404,
    headers: { 'Content-Type': 'text/plain;charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

async function respostaDaAreaDoConsultor(request, env) {
  const token = tokenDoCaminho(new URL(request.url), '/consultor/');
  const procurado = await consultoresDaCasa.porToken(env, token);
  /* UM KV QUE NÃO RESPONDE NÃO É «ESTE CONSULTOR NÃO EXISTE» — a distinção é a mesma do painel, e
   * aqui vale a mesma frase: nada se mostra para não o fazer decidir sobre um registo que não leu. */
  if (!procurado.ok) {
    return painel.resposta(painel.paginaDoConsultor({
      consultor: null,
      erro: 'não foi possível ler o registo de consultores: ' + (procurado.erro || 'motivo não declarado'),
    }), 503);
  }
  if (!procurado.consultor) return naoEncontrado();
  if (!consultores.estaAtivo(procurado.consultor)) {
    return painel.resposta(painel.paginaDoConsultor({ consultor: procurado.consultor, suspenso: true }));
  }
  const lidas = await consultoresDaCasa.lerVisitas(env, procurado.consultor.id);
  if (!lidas.ok) {
    return painel.resposta(painel.paginaDoConsultor({
      consultor: procurado.consultor,
      erro: 'não foi possível ler as visitas: ' + (lidas.erro || 'motivo não declarado'),
    }), 503);
  }
  return painel.resposta(painel.paginaDoConsultor({
    consultor: procurado.consultor,
    token,
    visitas: lidas.visitas,
    agora: new Date().toISOString(),
  }));
}

/**
 * OS PEDIDOS DELE — `POST /api/consultor/<token>/visita` e `…/visita/<id>/link`.
 *
 * AS DUAS COISAS QUE ELE PODE FAZER, e são as duas que produzem um link. Não há uma terceira: ele
 * não apaga uma visita (o livro é o que diz quantas foram), não muda o estado de nada, e não vê
 * escola nenhuma.
 *
 * A RESPOSTA LEVA O TOKEN DO LINK EM CLARO, uma vez. É o único momento em que ele existe fora do
 * `focalizador` — o KV guarda o hash. E o `tokenHash` nunca sai daqui: `visaoDaVisita` deixa-o de
 * fora, e é de propósito.
 */
async function responderAoPedidoDoConsultor(request, env) {
  const url = new URL(request.url);
  const partes = url.pathname.split('/').filter(Boolean);   // api / consultor / <token> / visita [/ <id> / link]
  let token = partes[2] || '';
  try { token = decodeURIComponent(token); } catch (erro) { /* fica como veio */ }
  const procurado = await consultoresDaCasa.porToken(env, token);
  if (!procurado.ok) {
    return responderJson({ ok: false, erro: procurado.erro || 'não foi possível ler o registo' }, 503);
  }
  if (!procurado.consultor) return naoEncontrado();

  const agora = new Date().toISOString();
  let corpo = {};
  try { corpo = await request.json(); } catch (erro) { corpo = {}; }

  /* O ENDEREÇO FINAL DO LINK. A página que ele abre é a `/visita/<token>`, e essa é a peça da fase
   * seguinte (F3): aqui o link nasce, é guardado como hash e entregue; quem o serve é a fase que
   * cria a escola. O endereço é o definitivo desde já — não haverá links antigos a corrigir. */
  const linkDe = (t) => urlDaPaginaPublica(env) + '/visita/' + t;

  if (partes.length === 4) {
    const criada = await consultoresDaCasa.criarVisita(env, procurado.consultor.id, corpo, agora);
    if (!criada.ok) return responderJson({ ok: false, erro: criada.erro, erros: criada.erros || undefined }, criada.status || 400);
    return responderJson({
      ok: true,
      visita: consultores.visaoDaVisita(criada.visita, agora),
      link: linkDe(criada.token),
      /* O QUE APARECE UMA VEZ DIZ QUE APARECE UMA VEZ — na resposta, e não só na página. Quem
       * tratar esta resposta num cliente sabe que não a pode pedir outra vez. */
      umaVez: true,
    }, 201);
  }

  if (partes.length === 6 && partes[5] === 'link') {
    const visitaId = partes[4] || '';
    const reemitido = await consultoresDaCasa.reemitirLink(env, procurado.consultor.id, visitaId, agora);
    if (!reemitido.ok) return responderJson({ ok: false, erro: reemitido.erro }, reemitido.status || 400);
    return responderJson({
      ok: true,
      visita: consultores.visaoDaVisita(reemitido.visita, agora),
      link: linkDe(reemitido.token),
      umaVez: true,
    });
  }

  return naoEncontrado();
}

/**
 * A PÁGINA DO CONVITE — `GET /recriar/<slug>-<segredo>` (16/11/2026).
 *
 * É pública, e é a coisa mais sensível que este Worker serve sem senha. O que a protege é o token:
 * `lerConvite` confere o hash, o prazo e o uso único antes de qualquer leitura de repositório — e
 * só com o convite válido é que se vê o nome da escola, os planos e a chave Pix.
 *
 * A PÁGINA NÃO DIZ QUANTAS SENHAS EXISTEM, nem quem é o professor, nem o valor pago antes: o que
 * ela mostra é o que o formulário precisa. Um convite que vazasse do e-mail dá a quem o tem o
 * direito de criar UMA senha nova e de pagar — não de ler o passado da escola.
 */
async function respostaDoConvite(request, env) {
  const token = decodeURIComponent(new URL(request.url).pathname.replace(/^\/recriar\//, '')).trim();
  const lido = await lerConvite({ env, token });
  if (!lido.ok) {
    return painel.resposta(painel.paginaDoConvite({
      escola: '', nome: '—', token: '', catalogo: null, pix: null, estado: lido, identidade: null,
    }), 404);
  }
  /* O NOME, do elo. Se o elo desaparecer entre o envio e a abertura, a página continua a abrir com
   * o nome que o convite guardou — o convite é do momento em que foi emitido, e não uma segunda
   * leitura de um dado que pode ter mudado. */
  const pix = await lerPix(env && env.PADD_KV, env);
  /* A IDENTIDADE QUE SOBREVIVEU (23/11/2026). A página diz «os dados ficaram guardados» — e essa
   * frase esteve aqui a ser falsa desde 16/11, porque o expurgo os apagava e ninguém os restituía.
   * Agora são verdade para as escolas expurgadas a partir de hoje, e a página só a escreve quando
   * há mesmo um registo para mostrar. */
  let identidade = null;
  try {
    const guardado = await lerCadastroHistorico(env, lido.escola);
    identidade = guardado ? { cnpj: guardado.cnpj || null, em: guardado.em || null } : null;
  } catch (erro) { identidade = null; }
  return painel.resposta(painel.paginaDoConvite({
    escola: lido.escola,
    nome: (lido.registo && lido.registo.nome) || lido.escola,
    token,
    identidade,
    catalogo: comercial.catalogoDaPagina(),
    pix,
    /* O RETRATO QUE O CONVITE GUARDOU (16/11/2026). É ele que permite avisar, na página, que o
     * plano escolhido não cobre o que a escola tinha — e é a MESMA contagem que o servidor confere
     * no fim. Um convite emitido antes desta mudança não tem o campo: aí não há aviso nem
     * restauração, e a página diz o que sempre disse. */
    retrato: (lido.registo && lido.registo.retrato) || null,
    estado: { ok: true, expiraEm: lido.registo && lido.registo.expiraEm },
  }));
}

/**
 * O CADASTRO PELO CONVITE — `POST /api/recriar/<slug>-<segredo>` (16/11/2026).
 *
 * A ORDEM É DELIBERADA, e é a mesma da criação: cria-se, e só depois se avisa. O aviso ao
 * proprietário leva o HORÁRIO DO CLIQUE — o instante em que a escola submeteu —, porque é ele que
 * se compara com o extrato.
 *
 * O CONVITE É MARCADO COMO USADO DEPOIS DE A ESCOLA EXISTIR. Ao contrário (marcar primeiro) gastaria
 * o convite num erro de rede, e a escola ficaria sem link e sem escola. Se a marcação falhar depois
 * de a escola existir, o pior caso é um convite que ainda abre — e a segunda submissão é recusada
 * pela janela (`reconstruindo`), que já sabe que há uma recriação a caminho.
 *
 * O E-MAIL DE BOAS-VINDAS SAI DAQUI TAMBÉM, mas não o da recriação: quem manda o endereço é
 * `recriarEscola` (a mesma função da criação). Este acrescenta o aviso a quem concilia.
 */
async function receberOConvite(request, env) {
  const token = decodeURIComponent(new URL(request.url).pathname.replace(/^\/api\/recriar\//, '')).trim();
  const lido = await lerConvite({ env, token });
  if (!lido.ok) return responderJson({ ok: false, erro: lido.motivo }, 410);

  let corpo = {};
  try { corpo = await request.json(); } catch { corpo = {}; }
  const senhaAdmin = String((corpo && corpo.senhaAdmin) || '');
  const senhaProfessor = String((corpo && corpo.senhaProfessor) || '');
  if (!senhaAdmin.trim()) {
    return responderJson({ ok: false, erro: 'escreva a senha da escola — é ela que abre o acesso' }, 400);
  }
  const quando = new Date().toISOString();

  const feito = await recriarEscola({
    env,
    escola: lido.escola,
    plano: corpo && corpo.plano,
    /* A CAPACIDADE QUE A ESCOLA CONTRATOU (16/11/2026) — «mais três professores ou mais cinco, mais
     * 10 alunos ou mais 30». Vai como veio: quem confere é o `comercial`, e um lote inventado é
     * recusado lá, com o número dele na frase. */
    lotesProfessores: corpo && corpo.lotesProfessores,
    lotesAlunos: corpo && corpo.lotesAlunos,
    /* OS PACOTES DE AULAS (17/11/2026) — a franquia que a escola compra além do plano, e o eixo
     * pelo qual uma escola NOVA passa a nascer. Sem esta linha, o convite mandava os pacotes e o
     * servidor descartava-os em silêncio: a página mostrava o valor com o pacote e o contrato era
     * gravado sem ele. */
    pacotes: corpo && corpo.pacotes,
    senhaAdmin,
    senhaProfessor,
    /* O RETRATO E A CONFIRMAÇÃO DA PERDA (16/11/2026). A página pergunta, ela responde, e a
     * resposta chega aqui — mas quem DECIDE se ela era necessária é o servidor, com a mesma
     * contagem. Uma confirmação que só existisse no cliente seria uma pergunta que se pode não
     * responder. */
    retrato: (lido.registo && lido.registo.retrato) || null,
    perderDados: Boolean(corpo && corpo.perderDados === true),
    origem: 'convite',
  });
  if (!feito.ok) {
    /* O QUE SE PERDE VIAJA NA RECUSA (16/11/2026). A página precisa do número para dizer com as
     * palavras certas o que está em jogo — e quem submeter o formulário à mão precisa da mesma
     * resposta. Uma recusa que só dissesse «não cabe» obrigaria o cliente a refazer a conta. */
    return responderJson({
      ok: false, erro: feito.erro, semRecriar: true,
      ...(feito.perdidos ? { perdidos: feito.perdidos } : {}),
    }, feito.status || 500);
  }

  /* O CONVITE GASTOU-SE. A marcação é um facto do convite, e não da escola — por isso fica na
   * mesma chave, com o instante: é o que permite responder a «quando é que este link foi usado?». */
  const kv = env && env.PADD_KV;
  if (kv && typeof kv.put === 'function') {
    try {
      const novo = Object.assign({}, lido.registo, { usadoEm: quando, usadoPor: 'convite' });
      await kv.put(chaveDoConvite(lido.escola), JSON.stringify(novo));
    } catch (erro) { /* a escola já existe; o convite que fique aberto é o mal menor */ }
  }

  /* O AVISO A QUEM CONCILIA — «A escola X contratou o serviço da Lastro». Vai depois de a escola
   * existir, e não faz falhar nada: `avisarOProprietario` devolve o desfecho. */
  const paraOMail = await cadastroParaOMail({
    env, escola: feito.escola, professor: (feito.professor && feito.professor.slug) || '',
    nome: feito.nome, registo: null,
  });
  const aviso = await avisarOProprietario({
    env,
    escola: feito.escola,
    nome: feito.nome,
    escolha: feito.escolha,
    quando,
    professor: (feito.professor && feito.professor.nome) || null,
    contactos: cadastroDaEscola.destinatarios(paraOMail),
    recriada: true,
  });

  return responderJson(Object.assign({}, feito, {
    ok: true,
    quando,
    quandoTexto: fuso.quandoLocal(quando),
    aviso,
  }), 201);
}

async function recriarEscola({ env, escola, plano, lotesProfessores, lotesAlunos, pacotes,
  senhaAdmin, senhaProfessor, origem, retrato: doRetrato, perderDados }) {
  const slug = String(escola || '').trim();
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) return { ok: false, status: 400, erro: 'slug de escola inválido' };
  const ghToken = env && env.GITHUB_TOKEN;
  const cfToken = env && env.CLOUDFLARE_API_TOKEN;
  if (!ghToken) return { ok: false, status: 500, erro: 'GITHUB_TOKEN ausente no Worker' };
  if (!cfToken) return { ok: false, status: 500, erro: 'CLOUDFLARE_API_TOKEN ausente no Worker' };

  /* 1. O ELO. Sem ele não há proveniência, e «recriar» seria inventar uma escola com um nome que
   * já existiu — que é o oposto do que este botão faz. */
  const elo = await eloDaEscola({ token: ghToken, slug, env });
  if (!elo) {
    return {
      ok: false, status: 404,
      erro: 'a escola «' + slug + '» não tem elo (`escola/' + slug + '/indice.json`) — sem '
        + 'proveniência não há o que recriar. Para uma escola nova, use «Criar nova escola».',
    };
  }
  const expurgos = Array.isArray(elo.expurgo) ? elo.expurgo : [];
  if (!expurgos.length) {
    return {
      ok: false, status: 409,
      erro: 'a escola «' + slug + '» nunca foi apagada — não há nada a recriar. Ela está na '
        + 'lista das vivas.',
    };
  }
  const ultimoExpurgo = expurgos
    .map((e) => Date.parse((e && e.em) || ''))
    .filter((t) => Number.isFinite(t))
    .sort((a, b) => b - a)[0];
  const ultimaRecriacao = (Array.isArray(elo.recriacao) ? elo.recriacao : [])
    .map((e) => Date.parse((e && e.em) || ''))
    .filter((t) => Number.isFinite(t))
    .sort((a, b) => b - a)[0];
  if (Number.isFinite(ultimaRecriacao) && (!Number.isFinite(ultimoExpurgo) || ultimaRecriacao > ultimoExpurgo)) {
    return {
      ok: false, status: 409,
      erro: 'a escola «' + slug + '» já foi recriada depois do último expurgo: ela está viva, na '
        + 'lista das vivas. Recriar outra vez criaria uma segunda escola sobre a primeira.',
    };
  }
  /* A JANELA DA RECRIAÇÃO JÁ ABERTA — o clique repetido. O elo ainda diz «apagada» (o CI não
   * correu), mas o registo comercial já foi reescrito pela recriação anterior. Sem esta guarda,
   * dois cliques disparariam dois `criar-escola` sobre a mesma escola, e o segundo commit
   * encontraria o trabalho do primeiro pela metade. */
  const comercialDaVez = await lerComercial(env && env.PADD_KV, slug);
  const expurgadaEm = Number.isFinite(ultimoExpurgo) ? new Date(ultimoExpurgo).toISOString() : null;
  if (reconstruindo({ comercial: comercialDaVez, expurgada_em: expurgadaEm })) {
    return {
      ok: false, status: 409,
      erro: 'a recriação de «' + slug + '» já está em curso: o motor está a subir (leva dois ou '
        + 'três minutos) e a escola aparece nas vivas como «a nascer». Espere o índice do acervo '
        + 'ser regerado antes de tentar outra vez.',
    };
  }

  /* 2. QUEM, E COM QUE RÉGUA. O responsável sai do elo, pela função que o painel e as duas metades
   * do expurgo já usam — é a MESMA pessoa a quem o expurgo atribuiu os arquivos. */
  const quem = responsavelDoInventario(elo);
  if (!quem.slug) {
    return {
      ok: false, status: 409,
      erro: 'o elo de «' + slug + '» não diz de que professor é a escola — sem isso não se sabe '
        + 'em que pasta `professores/<slug>/` recriar. Corrija o elo primeiro.',
    };
  }
  const professorNome = quem.nome || tituloDoSlug(quem.slug);
  const ciclo = quem.ciclo || elo.ciclo || '01';
  const shard = String((elo.shard || '') || ((env && env.SHARD_SCRIPT) || '')).trim();

  /* 3. O NOME. O slug nasce do nome (`slugificar(nome)`), e o nome tem de o reproduzir — senão a
   * recriação criaria OUTRA escola, ao lado do elo. A ordem é: o nome que o cadastro guardou, se
   * ele reproduz o slug; senão, o título do próprio slug (é a volta de uma ida, como na criação). */
  /* O CADASTRO QUE O EXPURGO GUARDOU ENTRA AQUI, ANTES DE O NOME SER ESCOLHIDO (23/11/2026).
   *
   * A ORDEM NÃO É INDIFERENTE. O nome da escola recriada sai do cadastro, e o cadastro da
   * encarnação anterior foi apagado pelo expurgo — sem esta linha, a escola voltava com o nome
   * derivado do slug («Breu») em vez do que ela declarou («Escola Breu»), e o e-mail de boas-vindas
   * saía só para o professor, porque o endereço da escola vivia no cadastro que já não existia.
   *
   * A LEITURA É LIVRE E NÃO ESCREVE NADA: quem grava é o passo 8-bis, e só depois de a escola
   * existir. Gravar aqui deixaria um cadastro a apontar para uma escola que uma recusa (um plano
   * inválido, um 409) ainda pode não criar — e esse cadastro faria o CNPJ parecer ocupado por uma
   * escola que não voltou. */
  const cadastro = (await lerCadastroDaEscola(env, slug)) || (await lerCadastroHistorico(env, slug));
  const nomeDoCadastro = String((cadastro && cadastro.escolaNome) || '').trim();
  const nome = (nomeDoCadastro && slugificar(nomeDoCadastro) === slug)
    ? nomeDoCadastro
    : tituloDoSlug(slug);

  /* 4. O PLANO. O que a pessoa escolheu; na falta, o da encarnação anterior (é a mesma escola, e o
   * plano raramente muda com um expurgo no meio). Sem nenhum dos dois, RECUSA: a escola nasceria
   * sem valor, e a chave Pix que se manda a seguir não teria quantia. */
  const planoPedido = String(plano || '').trim() || String(comercialDaVez.plano || '').trim();
  /* O QUE A ESCOLA CONTRATOU: o plano e a capacidade a mais (os lotes). Sem lote nenhum, a
   * mensalidade é a da assinatura — é o caso da recriação pelo painel, que só manda o plano. */
  const escolhaComercial = comercial.validarEscolha({
    plano: planoPedido,
    lotesProfessores: Array.isArray(lotesProfessores) ? lotesProfessores : [],
    lotesAlunos: Array.isArray(lotesAlunos) ? lotesAlunos : [],
    /* OS PACOTES DE AULAS (17/11/2026) — é por aqui que uma escola NOVA nasce com a franquia que
     * comprou. Sem esta linha, o convite mostrava «Básico + 1 pacote = R$ 79,90» e o contrato era
     * gravado só com o plano — o valor certo no ecrã e o valor errado no livro. */
    pacotes: Array.isArray(pacotes) ? pacotes : [],
  }, { podeDispensar: false });
  if (!escolhaComercial.ok) {
    /* A MENSAGEM É A DO CATÁLOGO, e não uma segunda opinião escrita aqui: o plano que falta e a
     * extensão que o plano não inclui dizem-se com frases diferentes, e quem as sabe é quem tem a
     * tabela. O que se acrescenta é só o nome do plano que veio — o resto é do `comercial`. */
    const generica = 'escolha o plano da escola';
    const erro = String(escolhaComercial.erro || '').trim();
    return {
      ok: false, status: 400,
      erro: !planoPedido
        ? generica + ' — a recriação precisa dele para a chave Pix dizer o valor'
        : (erro && erro !== generica ? erro
          : 'o plano «' + planoPedido + '» não está no catálogo'),
    };
  }
  const escolha = escolhaComercial.escolha;

  /* 4-bis. O QUE FICA DE FORA, E A PERGUNTA QUE O AUTORIZA (16/11/2026).
   *
   * A REGRA É DELA, e é a que a página mostra: «avisa que dados serão perdidos e pergunta se quer
   * mesmo esse; sim, então restaura com a capacidade do que está sendo contratado; não, então a
   * pessoa escolhe outro plano.» A conta é do NÚCLEO — a mesma que a página fez, e a mesma que o
   * `tools/restaurar-retrato.js` vai aplicar ao escrever os ficheiros. Três contas da mesma coisa
   * divergiriam, e a que sobra é a que decide o que se apaga.
   *
   * A RECUSA É UM 409 COM O QUE SE PERDE, e não um aviso: a página precisa do número para o dizer
   * com as palavras certas, e quem submeter o formulário à mão tem de responder à mesma pergunta.
   * Sem retrato — ou sem documentos nele —, a guarda não se aplica: não há o que perder. */
  const planoDoRetrato = doRetrato && Number(doRetrato.documentos) > 0 ? doRetrato : null;
  let escolhaDoRetrato = null;
  if (planoDoRetrato) {
    /* A CONTAGEM VEM GUARDADA NO CONVITE (os nomes de quem existe), e dela é que a escolha se faz.
     * O Worker não tem aqui os ficheiros — tê-los custaria uma leitura por documento, e a resposta
     * não muda: quem cabe e quem sai depende das PESSOAS, não do conteúdo dos ficheiros. */
    escolhaDoRetrato = escolhaPorNomes({
      professores: planoDoRetrato.professores,
      alunos: planoDoRetrato.alunos,
    }, escolha.capacidade);
    if (!escolhaDoRetrato.cabe && perderDados !== true) {
      return {
        ok: false,
        status: 409,
        perdidos: escolhaDoRetrato,
        erro: retrato.fraseDoAviso(escolhaDoRetrato)
          + ' Se quiser este plano mesmo assim, confirme que aceita perder esses registos — '
          + 'os mais antigos. Se não, escolha outro plano.',
      };
    }
  }

  /* 5. AS SENHAS. Ver o cabeçalho: as do pedido, ou as que já estão no cofre. */
  const senhaDaDirecao = String(senhaAdmin || '').trim();
  const senhaDoProfessor = String(senhaProfessor || '').trim();
  const cofre = await lerRegistoDoDono(env && env.PADD_KV, slug);
  const senhaNoCofre = Boolean(cofre && cofre.hash && cofre.sal);
  if (!senhaDaDirecao && !senhaNoCofre) {
    return {
      ok: false, status: 400,
      erro: 'informe a senha da direção: o cofre desta escola não tem nenhuma guardada (o expurgo '
        + 'levou o KV de um Worker próprio), e uma escola sem senha não abre para ninguém',
    };
  }
  /* A ESCOLA DE WORKER PRÓPRIO NÃO TEM ONDE GUARDAR «A SENHA ANTERIOR»: os segredos viviam no
   * Worker, e o Worker foi com o expurgo. Aí não há herança possível — pede-se, e diz-se por quê. */
  if (!shard && !senhaDaDirecao) {
    return {
      ok: false, status: 400,
      erro: 'esta escola não vive num shard: as senhas dela viviam no Worker, e o expurgo levou-as '
        + 'com ele. Informe a senha da direção (e a do professor) para a recriar.',
    };
  }

  /* 6. A ESCOLA. `criarEscola` recusa se já existir um Worker com o nome — é a segunda guarda
   * contra a recriação repetida, independente da janela acima. */
  let criada;
  try {
    criada = await criarEscola({
      nome,
      senhaAdmin: senhaDaDirecao || '',
      senhaProfessor: senhaDoProfessor || '',
      token: cfToken,
      accountId: contaDoCloudflare(env),
      githubToken: ghToken,
      professorNome,
      professorSlug: quem.slug,
      professorEhDono: true,
      zona: env && env.ZONA_ESCOLAS,
      shardScript: shard || null,
      kv: env && env.PADD_KV,
      urlBase: painel.baseDasEscolas(env),
    });
  } catch (err) {
    const status = (err && err.etapa === 'existe') ? 409 : 500;
    return {
      ok: false, status,
      erro: 'a recriação de «' + slug + '» não se completou: ' + ((err && err.message) || String(err)),
      desfeito: (err && err.desfeito) || null,
    };
  }

  /* 7. O MOTOR. Sem o disparo não há scaffold nem deploy — e a escola ficaria a responder num
   * endereço vazio. É a mesma regra da criação: falhando o disparo, desfaz-se e diz-se. */
  const disparo = await dispararCriacao({
    token: ghToken, ...doGitHub(env), ref: REF,
    inputs: {
      professor: quem.slug,
      'professor-nome': professorNome,
      escola: criada.escola,
      'escola-nome': nome,
      responsavel: professorNome,
      ciclo,
      /* OS PARÂMETROS DO CICLO RECRIADO SÃO OS DA CRIAÇÃO, e é declarado: o `.conf` da encarnação
       * anterior foi com o expurgo (era fonte, e a âncora o cobria), e a proveniência guarda o
       * facto de a escola ter existido — não os horários dela. O plano de ensino é reescrito pelo
       * professor, e é ele que fixa o que aqui são valores por omissão. */
      frequencia: '2x/semana',
      dias: '2@19:00,4@19:00',
      duracao: '60',
      'data-inicio': '',
      shard: shard || '',
      /* VAZIO: o professor JÁ EXISTE — a habilitação é da pessoa, e o perfil dela não foi apagado
       * com a escola (`professores/<slug>/perfil.json` sobrevive, por decisão de 03/11/2026). */
      modalidade: '',
      /* O RETRATO, PARA O RUNNER TRAZER DE VOLTA (16/11/2026), e a capacidade que manda no que
       * cabe. Vão como TEXTO, e não como número: o `workflow_dispatch` só conhece `string` nos
       * inputs, e um `0` que chegasse como `false` faria a restauração sem limite nenhum.
       *
       * `restaurar` só é «sim» quando há documentos no retrato — pedir ao runner que restaure o
       * vazio custaria o passo inteiro para escrever zero ficheiros. */
      restaurar: (planoDoRetrato && escolhaDoRetrato) ? 'sim' : '',
      'capacidade-professores': String(escolha.capacidade.professores),
      'capacidade-alunos': String(escolha.capacidade.alunos),
      /* O COMMIT, porque o clone do workflow é raso e o runner tem de o ir buscar. Quem o sabe é
       * este lado — resolvido quando o convite nasceu (ver `lerRetratoDaEscola`). */
      'retrato-commit': (planoDoRetrato && planoDoRetrato.commit) || '',
    },
  });
  if (!disparo.ok) {
    const desfeito = await desfazerPlaceholder({
      token: cfToken, accountId: contaDoCloudflare(env), escola: criada.escola, nome,
    });
    return {
      ok: false, status: 502,
      erro: 'o deploy do motor completo não foi disparado ('
        + (disparo.erro || ('HTTP ' + disparo.status)) + ') — a escola não foi recriada',
      desfeito,
    };
  }

  /* 8. O ESTADO COMERCIAL — `aguardando`, que é o que ela descreveu: a escola existe, e o acesso
   * abre quando o pagamento for conciliado. O registo começa do ZERO (`substituir`): o da
   * encarnação anterior é de outra escola, com outra data de suspensão. */
  const comercialGravado = await gravarComercial(env && env.PADD_KV, criada.escola, {
    estado: 'aguardando',
    plano: escolha.plano,
    planoNome: escolha.planoNome,
    valorCentavos: escolha.valorCentavos,
    valor: escolha.valor,
    periodicidade: escolha.periodicidade,
    capacidade: escolha.capacidade,
    lotesProfessores: escolha.lotesProfessores,
    lotesAlunos: escolha.lotesAlunos,
    pacotes: escolha.pacotes,
    extensoes: escolha.extensoes,
    pagamento: escolha.pagamento,
    /* O PROFESSOR VAI NO REGISTO, e é ele que a linha «a nascer» mostra enquanto o acervo não
     * reconhece a escola — a mesma razão da criação. */
    professor: quem.slug,
    origem: origem || 'recriacao',
    recriadaDe: ultimoExpurgo ? new Date(ultimoExpurgo).toISOString() : null,
    criadoEm: new Date().toISOString(),
    disparoRun: (disparo && disparo.run) ? disparo.run : null,
  }, 'recriacao', { substituir: true });

  /* 8-bis. O CADASTRO GUARDADO VOLTA A SER O DA ESCOLA (23/11/2026).
   *
   * DEPOIS DO ESTADO COMERCIAL, E SÓ AQUI, porque é a primeira altura em que a escola existe de
   * facto: o Worker subiu, o disparo do motor correu, o registo comercial foi escrito. Uma falha
   * antes disto desfaz o placeholder e a escola não volta — e o cadastro não pode ficar a dizer que
   * ela voltou, nem o CNPJ a parecer ocupado por uma escola que não existe.
   *
   * O QUE ELE RESTITUI: o nome, o CNPJ, o e-mail e o telefone que a escola tinha. O que ele NÃO
   * restitui: nada do que servia a escola (alunas, curadorias, documentos) — isso é o retrato, e
   * vem pelo `restaurar-retrato.js`, no runner. Ver `herdarCadastroDoExpurgo`. */
  const cadastroHerdado = await herdarCadastroDoExpurgo({ env, slug: criada.escola });

  /* 9. O CORREIO — a MESMA mensagem da criação, e pela mesma função (16/11/2026).
   *
   * «Sempre que for criado uma escola, tem que disparar um e-mail» — e uma escola recriada é uma
   * escola criada de novo: quem a recebe precisa do endereço, e não há outra altura em que o
   * receba. A mensagem não se altera: diz que a escola existe e onde se entra, e a senha é a que
   * foi escolhida (a herdada do cofre, ou a nova que ela deu). O que NÃO vai nela é a chave Pix —
   * essa é dela, e o valor vai na resposta para ela o escrever.
   *
   * O CADASTRO VOLTA A TOMAR A FORMA DA MENSAGEM. O que o KV guarda e o que a mensagem lê não têm
   * os mesmos nomes — `gravarCadastro` escreve `email` (da escola) e o contato do professor numa
   * chave à parte; `destinatarios` procura `escolaEmail` e `professorEmail`. Na criação isso não
   * aparecia porque a mensagem recebia o cadastro VALIDADO (que tem os dois nomes); aqui o que há
   * é o registo do KV. Sem esta costura, a recriação diria «não há e-mail a quem enviar» sobre uma
   * escola cujo e-mail está guardado a dois campos de distância — e ela testaria o envio e veria
   * silêncio.
   *
   * NÃO FAZ FALHAR A RECRIAÇÃO, e é a regra da criação: a escola já está no ar. O desfecho viaja
   * ao lado do sucesso — `enviado: false` com o motivo, e a mensagem guardada na caixa de saída
   * do tenant quando não saiu. Um sistema que diz «enviado» sem ter enviado gasta a confiança no
   * dia em que alguém procura a mensagem e não a encontra. */
  const correioEnviado = await mandarBoasVindas({
    env,
    escola: criada.escola,
    /* LIDO OUTRA VEZ, DEPOIS DE REPOSTO: `cadastro` acima é o que estava ANTES de a escola
     * existir. Sem esta releitura, o endereço da escola iria para a mensagem só se ele já vivesse
     * no KV — e a recriação é exactamente o caso em que ele foi reposto agora. */
    cadastro: await cadastroParaOMail({
      env, escola: criada.escola, professor: quem.slug, nome,
      registo: (await lerCadastroDaEscola(env, criada.escola)) || cadastro,
    }),
    url: criada.url,
    dominio: criada.dominio,
  });

  return {
    ok: true,
    escola: criada.escola,
    nome,
    url: criada.url,
    correio: correioEnviado,
    professor: { slug: quem.slug, nome: professorNome },
    ciclo,
    shard: shard || null,
    disparo,
    comercial: comercialGravado.ok
      ? { estado: comercialGravado.comercial.estado, plano: escolha.plano,
          planoNome: escolha.planoNome, valor: escolha.valor }
      : { estado: null, erro: comercialGravado.erro },
    /* OS DADOS DA ESCOLA, DE VOLTA (23/11/2026) — e o desfecho vai ao lado do sucesso, porque a
     * escola JÁ voltou: uma falha a repor o cadastro não a desfaz, e quem lê tem de o saber. */
    cadastro: cadastroHerdado,
    /* O QUE ELA VAI FAZER A SEGUIR, e é o passo comercial que fechou o ciclo: mandar a chave Pix.
     * O valor vem daqui para ela não ter de o procurar noutra página. */
    aPagar: { valor: escolha.valor, valorCentavos: escolha.valorCentavos, plano: escolha.planoNome },
    /* O PLANO COMPLETO, PARA QUEM VAI AVISAR O PROPRIETÁRIO. A rota do convite compõe o aviso com
     * o nome do plano e o valor — e seria uma segunda conta recalculá-los lá. */
    escolha: { plano: escolha.plano, planoNome: escolha.planoNome, valor: escolha.valor,
      valorCentavos: escolha.valorCentavos, capacidade: escolha.capacidade },
    origem: origem || 'recriacao',
  };
}


/**
 * A IDENTIDADE ÚNICA DAS ENTIDADES — pelo CNPJ e pelo CPF (25/11/2026).
 *
 * «Agora que a gente tem mais informações a respeito […] a gente pode controlar melhor essa coisa
 * de n professores e n escolas e o relacionamento entre eles. Então, a gente tem CNPJ e a gente
 * tem CPF. Isso melhora muito a identidade e a criação da identificação única dessas entidades.»
 *
 * A REGRA É UMA, e o número é a chave: **um CNPJ é uma escola; um CPF é um professor.** Não é uma
 * proibição burocrática — é o que impede duas coisas que já aconteceram neste sistema: duas pastas
 * `professores/<slug>/` para a mesma pessoa (o CPF teria dito que era a mesma), e duas escolas com
 * o mesmo CNPJ, que no mundo real são a mesma escola com dois nomes.
 *
 * O QUE ACONTECE QUANDO BATE: RECUSA, com o caminho de saída dito. Para o professor, a saída é
 * BOA — «use o professor que já existe», que é o que o formulário já oferece. Para a escola, a
 * saída é o nome: duas escolas do mesmo CNPJ no protótipo são um ensaio, e o ensaio cria-se com
 * outro nome (é o que ela já faz com `calango`/`batata`/`breu`).
 *
 * A VARREDURA É DO ÍNDICE, e não de uma lista nova: `escolasDoIndice` já lê o acervo inteiro. O
 * CPF não está no índice (é dado pessoal, e a verificação 7 proíbe-o lá) — a conferência do CPF é
 * feita sobre o CONTATO no KV, e por isso ela só vê os professores desta casa.
 */
/* A VARREDURA DE NÚMEROS MUDOU DE CASA (16/11/2026). Ela vivia aqui, ao lado de quem a chamava,
 * e isso bastou enquanto só a criação de escola perguntava «este CNPJ já é de alguém?». Com o
 * cadastro do professor a poder corrigir um CPF na Produção, os dois sítios fazem a MESMA pergunta
 * — e passou a morar em `./unicidade.js`, que os dois alcançam. Ver o cabeçalho de lá. */
const { quemTemEsteNumero, cnpjJaUsado, cpfJaUsado } = require('./unicidade.js');

/**
 * O ENDEREÇO DE QUEM ADMINISTRA — para uma recusa ter para onde apontar (16/11/2026).
 *
 * Ele vem do `CORREIO_DE`, que já é o remetente declarado do sistema
 * (`Sistema Lastro <lastro@padd.com.br>`), e não de uma segunda `var`: dois endereços do mesmo
 * sistema divergiriam no dia em que um mudasse. Sem `CORREIO_DE`, devolve `null` e as mensagens
 * dizem «a administração do Sistema Lastro» sem inventar um endereço.
 */
function enderecoDaAdministracao(env) {
  const bruto = String((env && env.CORREIO_DE) || '');
  const dentro = /<([^>\s]+@[^>\s]+)>/.exec(bruto);
  if (dentro) return dentro[1];
  const solto = /[^\s<>,;]+@[^\s<>,;]+/.exec(bruto);
  return solto ? solto[0] : null;
}

/** O cadastro da escola, do KV. Devolve `null` quando não há (escola de antes desta versão). */
async function lerCadastroDaEscola(env, escola) {
  const kv = env && env.PADD_KV;
  if (!kv || typeof kv.get !== 'function' || !escola) return null;
  try {
    const texto = await kv.get('bastidores/' + escola + '/cadastro');
    return texto ? JSON.parse(texto) : null;
  } catch (erro) { return null; }
}

/**
 * O CADASTRO QUE SOBREVIVE AO EXPURGO — a identidade fiscal da escola que já não existe
 * (23/11/2026, à noite).
 *
 * O QUE ELA PEDIU, e é a razão de isto existir: «é importante lá no financeiro se, por exemplo, eu
 * expurgar uma escola ou tiver com uma escola com pagamento atrasado, muito tempo atrasado e aí eu
 * tive que expurgar ou eu vou ter que correr atrás. […] eu preciso de uma lista dos nomes da escola,
 * do professor da escola, […] saber qual é o CNPJ dela e me mexer atrás dela.»
 *
 * O DEFEITO QUE ISTO CORRIGE, e é o mesmo do livro das mensalidades — só que mais caro. O expurgo
 * limpa o KV de dois prefixos, `<slug>/` e `bastidores/<slug>/`, e o CADASTRO da escola está no
 * segundo: **expurgar apagava o CNPJ, os telefones e os e-mails**, exactamente os dados que se
 * precisam para cobrar ou para acionar quem deve. Ela descobriu-o pelo lado pior: quis saber o
 * CNPJ da `breu` que tinha acabado de expurgar, e ele já não existia em sítio nenhum — nem no KV,
 * nem no repositório, nem no histórico do Git (o cadastro nunca esteve lá, e o `check-indices`
 * proíbe e-mail e telefone nos índices).
 *
 * O QUE SE GUARDA, E O QUE NÃO SE GUARDA. Guarda-se o registo FISCAL e de CONTACTO: o nome da
 * escola, o CNPJ, o e-mail e o telefone dela, e o nome, CPF, e-mail e telefone do professor
 * responsável. Não se guarda — porque a escola já não os tem — as alunas, as curadorias, os
 * documentos, o endereço nem o Worker: esses são o dado que SERVE a escola, e é isso que o expurgo
 * leva.
 *
 * A CHAVE FICA FORA DOS DOIS PREFIXOS (`cadastros/<slug>`), e é essa a única razão de ela
 * sobreviver: `prefixosDaEscola` devolve `<slug>/` e `bastidores/<slug>/`, e mais nada. Uma chave
 * com o nome da escola dentro de um prefixo da escola seria apagada no expurgo seguinte.
 *
 * E ELA ACRESCENTA, NÃO EDITA — a regra da proveniência. Um segundo expurgo da mesma escola
 * (recriada e expurgada outra vez) deixa o segundo elo ao lado do primeiro, com a data: o cadastro
 * de hoje não apaga o de ontem, porque o de ontem é o que se procura quando a dívida é de ontem.
 */
function chaveDoCadastroHistorico(slug) {
  const alvo = String(slug || '').trim();
  return alvo ? 'cadastros/' + alvo : null;
}

/** O cadastro histórico de uma escola expurgada — o ÚLTIMO expurgo, ou `null`. Nunca lança. */
async function lerCadastroHistorico(env, escola) {
  const kv = env && env.PADD_KV;
  const chave = chaveDoCadastroHistorico(escola);
  if (!kv || typeof kv.get !== 'function' || !chave) return null;
  try {
    const texto = await kv.get(chave);
    const registo = texto ? JSON.parse(texto) : null;
    const lista = (registo && Array.isArray(registo.expurgos)) ? registo.expurgos : [];
    return lista.length ? lista[lista.length - 1] : null;
  } catch (erro) { return null; }
}

/**
 * OS NOMES QUE AS ESCOLAS DECLARARAM — `{ slug: nome }` (26/11/2026).
 *
 * O índice do acervo não os tem: ele nasce do repositório, e o nome da escola vive no cadastro, que
 * é KV. O que o índice chama `nome` é o slug — a identidade técnica, que serve para o endereço e
 * não para ler. Durante muito tempo os ecrãs escreveram o slug onde devia estar o nome, e o
 * resultado é o parêntesis repetido («breu (breu)») e a mesma escola com dois nomes consoante a
 * página.
 *
 * A ORDEM DAS FONTES É A MESMA DE `dadosDasEscolas`, e tem de ser: o cadastro vivo manda; o registo
 * que o expurgo guardou responde por uma escola que já não existe — e é ele que impede o extrato de
 * uma apagada de voltar a chamar-se pelo slug. Sem nenhum dos dois, o nome é `null` e quem chama
 * cai no índice; **não se inventa um nome**.
 *
 * CUSTA UM `get` POR ESCOLA, em paralelo, e é o mínimo que isto pode custar. Onde o cadastro já foi
 * lido para outra coisa — o financeiro, que o lê para a tabela dos dados — não se chama esta função:
 * passa-se o mapa que já se tem. Duas leituras do mesmo dado para o mesmo ecrã é como se chega a
 * dois nomes diferentes.
 *
 * Nunca lança: uma escola ilegível fica sem nome, e não derruba a lista.
 */
async function nomesDasEscolas({ env, escolas }) {
  const nomes = {};
  const lista = Array.isArray(escolas) ? escolas : [];
  await Promise.all(lista.map(async (e) => {
    const slug = String((e && e.slug) || '').trim();
    if (!slug) return;
    const vivo = await lerCadastroDaEscola(env, slug);
    const nomeVivo = String((vivo && vivo.escolaNome) || '').trim();
    if (nomeVivo) { nomes[slug] = nomeVivo; return; }
    const guardado = await lerCadastroHistorico(env, slug);
    const nomeGuardado = String((guardado && guardado.escolaNome) || '').trim();
    if (nomeGuardado) nomes[slug] = nomeGuardado;
  }));
  return nomes;
}

/**
 * `{ slug: nome }` A PARTIR DAS FICHAS QUE JÁ FORAM LIDAS — sem tocar no KV (26/11/2026).
 *
 * É a ponte entre `dadosDasEscolas` e `extratoDasEscolas` no financeiro: as duas precisam do nome da
 * escola, o cadastro é lido UMA vez (na primeira), e esta função é o que impede a segunda de voltar
 * a ler a mesma chave por escola para o mesmo ecrã. Só entra quem tem nome — uma ficha sem nome não
 * escreve nada, e o extrato cai no índice como cai quando não há mapa nenhum.
 */
function nomesDasFichas(fichas) {
  const nomes = {};
  for (const f of Array.isArray(fichas) ? fichas : []) {
    const slug = String((f && f.escola) || '').trim();
    const nome = String((f && f.nome) || '').trim();
    if (slug && nome) nomes[slug] = nome;
  }
  return nomes;
}

/** A ficha de contacto de uma pessoa (professor) — `professores/<slug>/contato`, ou `null`. */
async function lerContatoDoProfessor(env, professor) {
  const kv = env && env.PADD_KV;
  const slug = String(professor || '').trim();
  if (!kv || typeof kv.get !== 'function' || !slug) return null;
  try {
    const texto = await kv.get('professores/' + slug + '/contato');
    return texto ? JSON.parse(texto) : null;
  } catch (erro) { return null; }
}

/**
 * AS FICHAS DE TODOS OS PROFESSORES DA LISTA (23/11/2026) — um `get` por pessoa, em paralelo.
 *
 * A PÁGINA DOS PROFESSORES passou a mostrar o documento e os contactos de cada um — «o cadastro do
 * professor vai estar sempre aqui» —, e esse dado não está no índice do acervo: o `check-indices`
 * proíbe e-mail e telefone lá, e a ficha da pessoa vive no KV, escrita pela criação da escola e
 * pelo Estúdio.
 *
 * ELE CUSTA UM `get` POR PROFESSOR, e é bom que o número esteja escrito: trinta e um professores são
 * trinta e um `get` por abertura da página. O que NÃO se faz é `kv.list` — a enumeração é a
 * operação limitada por dia, e esta página não é razão para gastar a cota (18/10/2026). Os slugs já
 * vêm do índice: não há nada a enumerar.
 *
 * Nunca lança: uma ficha que falhe deixa a coluna com um traço, e não derruba a lista inteira.
 */
async function fichasDosProfessores(env, professores) {
  const mapa = {};
  const lista = Array.isArray(professores) ? professores : [];
  await Promise.all(lista.map(async (p) => {
    const slug = String((p && p.slug) || '').trim();
    if (!slug) return;
    const ficha = await lerContatoDoProfessor(env, slug);
    if (ficha) mapa[slug] = ficha;
  }));
  return mapa;
}

/**
 * GUARDA A IDENTIDADE FISCAL ANTES DE O EXPURGO A APAGAR.
 *
 * CORRE ANTES DA LIMPEZA DO KV, e é isso que a torna possível: depois, o cadastro já não existe.
 * O ponto do código é o mesmo do cartão de despedida (passo 1-bis) e pela mesma razão que lá está
 * escrita — «procurá-lo depois seria procurá-lo numa gaveta que já foi para o lixo».
 *
 * NUNCA LANÇA e nunca faz falhar o expurgo: a escola já vai sair, e uma falha a guardar o registo
 * não pode impedir a operação que ela pediu. O desfecho vai no relatório, e é lá que se lê.
 */
async function guardarCadastroDoExpurgo({ env, slug, elo, motivo, quando }) {
  const kv = env && env.PADD_KV;
  const chave = chaveDoCadastroHistorico(slug);
  const quandoIso = quando || new Date().toISOString();
  if (!kv || typeof kv.put !== 'function' || !chave) {
    return { ok: false, erro: 'sem KV: a identidade fiscal não foi guardada' };
  }
  try {
    const cadastro = (await lerCadastroDaEscola(env, slug)) || {};
    const quem = elo ? responsavelDoInventario(elo) : { slug: '', nome: '' };
    const doProfessor = await lerContatoDoProfessor(env, quem.slug || (elo && elo.professor && elo.professor.slug));
    const elo_ = {
      em: quandoIso,
      motivo: motivo || null,
      escolaNome: cadastro.escolaNome || (elo && elo.escola) || slug,
      cnpj: cadastro.cnpj || null,
      email: cadastro.email || null,
      telefone: cadastro.telefone || null,
      professor: {
        slug: (quem && quem.slug) || (elo && elo.professor && elo.professor.slug) || null,
        nome: (quem && quem.nome) || (elo && elo.professor && elo.professor.nome) || null,
        cpf: (doProfessor && doProfessor.cpf) || null,
        email: (doProfessor && doProfessor.email) || null,
        telefone: (doProfessor && doProfessor.telefone) || null,
      },
      /* OS OUTROS PROFESSORES que passaram pela escola: o elo sabe quem foram, e o contacto de
       * cada um está na chave dele — que NÃO é apagada por este expurgo (é da pessoa, e a pessoa
       * fica). Ler aqui é o que permite dizer «fale com quem deu aula» sem varrer o KV. */
      professores: Array.isArray(elo && elo.professores) ? elo.professores : [],
    };
    const anterior = await kv.get(chave);
    let registo = null;
    try { registo = anterior ? JSON.parse(anterior) : null; } catch (erro) { registo = null; }
    const expurgos = (registo && Array.isArray(registo.expurgos)) ? registo.expurgos : [];
    expurgos.push(elo_);
    await kv.put(chave, JSON.stringify({ escola: slug, expurgos, atualizadoEm: quandoIso }));
    return { ok: true, chave, expurgos: expurgos.length, cnpj: Boolean(elo_.cnpj) };
  } catch (erro) {
    return { ok: false, erro: (erro && erro.message) || String(erro) };
  }
}

/**
 * O CAMINHO DE VOLTA — o cadastro guardado volta a ser o cadastro da escola, quando ela é RECRIADA
 * (23/11/2026, à noite).
 *
 * A PERGUNTA DELA, e é a que abriu isto: «O CNPJ a partir de então vai surgir junto? Quer dizer, os
 * dados da escola eles vão ser recriados também? Porque, afinal de contas, nunca foram apagados,
 * né? Então recriar é aquela escola que a gente já tinha antes, mas aí com os dados da escola
 * também.»
 *
 * O QUE ACONTECIA SEM ISTO, e são duas coisas. (1) `guardarCadastroDoExpurgo` passou a guardar o
 * registo — mas NADA o trazia de volta: a escola recriada ficava sem CNPJ, sem e-mail e sem
 * telefone, e a aba nova mostrava-lhe «guardado no expurgo» sobre uma escola viva. (2) O e-mail de
 * boas-vindas da recriação saía só para o PROFESSOR: o da escola vivia no cadastro, que o expurgo
 * levou — e a promessa que a página do convite já fazia («os dados de identificação dela ficaram
 * guardados») não tinha quem a cumprisse.
 *
 * O QUE NÃO SE HERDA, E PORQUÊ. **O CNPJ é um número único por escola** (25/11/2026), e depois de
 * um expurgo o número fica livre — alguém pode ter criado uma escola nova com ele. Herdá-lo sem
 * perguntar criaria dois registos com o mesmo número, que é o defeito que a regra existe para
 * impedir. Então o número é conferido: se já é de OUTRA escola, não se herda (o resto herda-se), e
 * o desfecho diz qual é a escola que o tem. O `ignorar: slug` é o que impede a escola de colidir
 * consigo mesma.
 *
 * NÃO SE SOBREPÕE UM CADASTRO QUE JÁ EXISTE com conteúdo: se a escola já declarou os dados (uma
 * criação que passou pelo formulário), o que está lá é mais recente do que o guardado.
 *
 * NUNCA LANÇA: a recriação já está feita, e uma falha a restaurar o cadastro é um facto do
 * relatório, não uma razão para dizer que a escola não voltou.
 */
/**
 * O QUE FALTA NO CADASTRO, VINDO DO REGISTO QUE O EXPURGO GUARDOU — uma conta só, dois chamadores
 * (23/11/2026).
 *
 * OS DOIS CHAMADORES SÃO AS DUAS PORTAS POR ONDE UMA ESCOLA VOLTA: a **recriação** (o convite) e a
 * **criação** com o mesmo nome (o formulário). Sem isto na criação, a escola nascia outra vez sem o
 * CNPJ que o expurgo tinha guardado — e ela teria de o escrever à mão, que é exactamente o que
 * pediu para não ter de fazer.
 *
 * O CNPJ É CONFERIDO ANTES DE SER HERDADO, e é a regra de 25/11 a mandar: **um CNPJ é uma escola**.
 * Depois de um expurgo o número fica livre, e alguém pode ter criado outra escola com ele. Herdar
 * sem perguntar criaria dois registos com o mesmo número — o defeito que a regra existe para
 * impedir. Quando isso acontece, herda-se o resto e o número fica `null`, com a escola que o tem
 * nomeada no desfecho.
 *
 * NÃO SE HERDA O QUE JÁ VEIO: o que a escola declarou agora é mais recente do que o guardado, e
 * substituí-lo seria fazer a escola mentir sobre o que declarou.
 *
 * Devolve `null` quando não há nada para herdar — sem registo, ou com todos os campos já presentes.
 * Nunca lança: o chamador está a meio de uma operação que não pode cair por isto.
 */
async function identidadeDoExpurgo({ env, slug, cnpj, email, telefone }) {
  const falta = (v) => v === null || v === undefined || String(v).trim() === '';
  if (!falta(cnpj) && !falta(email) && !falta(telefone)) return null;
  try {
    const guardado = await lerCadastroHistorico(env, slug);
    if (!guardado) return null;
    let cnpjFinal = falta(cnpj) ? (guardado.cnpj || null) : cnpj;
    let cnpjNaoHerdado = null;
    if (falta(cnpj) && cnpjFinal) {
      const dono = await cnpjJaUsado(env, cnpjFinal, slug);
      if (dono) { cnpjNaoHerdado = { cnpj: cnpjFinal, escola: dono }; cnpjFinal = null; }
    }
    const emailFinal = falta(email) ? (guardado.email || null) : email;
    const telefoneFinal = falta(telefone) ? (guardado.telefone || null) : telefone;
    /* SE NADA FOI ACRESCENTADO, NÃO HÁ HERANÇA. Sem esta guarda, um registo guardado sem dados
     * escreveria `herdadoDe` num cadastro que não herdou nada — e a aba passaria a dizer «herdado
     * do expurgo» sobre três traços. */
    const acrescentou = (falta(cnpj) && cnpjFinal) || (falta(email) && emailFinal)
      || (falta(telefone) && telefoneFinal);
    if (!acrescentou && !cnpjNaoHerdado) return null;
    return {
      cnpj: cnpjFinal,
      email: emailFinal,
      telefone: telefoneFinal,
      herdadoDe: { em: guardado.em || null, motivo: guardado.motivo || null },
      ...(cnpjNaoHerdado ? { cnpjNaoHerdado } : {}),
    };
  } catch (erro) {
    return null;
  }
}

async function herdarCadastroDoExpurgo({ env, slug, quando }) {
  const kv = env && env.PADD_KV;
  const quandoIso = quando || new Date().toISOString();
  if (!kv || typeof kv.put !== 'function') {
    return { ok: false, herdado: false, erro: 'sem KV: o cadastro guardado não foi reposto' };
  }
  try {
    const guardado = await lerCadastroHistorico(env, slug);
    if (!guardado) {
      return { ok: true, herdado: false, motivo: 'não há cadastro guardado de antes do expurgo' };
    }
    const vivo = await lerCadastroDaEscola(env, slug);
    if (vivo && (vivo.cnpj || vivo.email || vivo.telefone)) {
      return { ok: true, herdado: false, motivo: 'a escola já tem cadastro próprio — não se sobrepõe' };
    }
    /* A CONTA É A MESMA DA CRIAÇÃO (`identidadeDoExpurgo`): o que falta vem do registo guardado, e
     * o CNPJ é conferido contra as outras escolas antes de ser herdado. Uma segunda cópia da regra
     * divergiria na primeira correcção — e é ela que decide se nascem duas escolas com o mesmo
     * número. */
    const daCasa = await identidadeDoExpurgo({ env, slug, cnpj: null, email: null, telefone: null });
    const novo = {
      escolaNome: guardado.escolaNome || null,
      cnpj: daCasa ? daCasa.cnpj : (guardado.cnpj || null),
      email: daCasa ? daCasa.email : (guardado.email || null),
      telefone: daCasa ? daCasa.telefone : (guardado.telefone || null),
      origem: 'recriacao',
      /* DE QUANDO SÃO ESTES DADOS — e é o que impede a tela de dizer que a escola os declarou
       * agora. `criadoEm` é quando esta linha foi escrita; `herdadoDe` é de onde vieram. */
      herdadoDe: { em: guardado.em || null, motivo: guardado.motivo || null },
      criadoEm: quandoIso,
      atualizadoEm: quandoIso,
    };
    await kv.put('bastidores/' + slug + '/cadastro', JSON.stringify(novo));
    return {
      ok: true, herdado: true, cnpj: Boolean(novo.cnpj),
      ...(daCasa && daCasa.cnpjNaoHerdado ? { cnpjNaoHerdado: daCasa.cnpjNaoHerdado } : {}),
    };
  } catch (erro) {
    return { ok: false, herdado: false, erro: (erro && erro.message) || String(erro) };
  }
}

/**
 * O CADASTRO NA FORMA QUE A MENSAGEM LÊ (16/11/2026).
 *
 * OS DOIS NOMES DO MESMO DADO. `gravarCadastro` escreve no KV um registo com `email` (o da escola)
 * e guarda o contato do professor noutra chave, `professores/<slug>/contato`; `comporMensagem` lê
 * `escolaEmail` e `professorEmail`. Na CRIAÇÃO a diferença não se vê, porque a mensagem recebe o
 * cadastro VALIDADO — o objeto que o formulário produziu —, e é ele que tem os dois nomes. Uma
 * RECRIAÇÃO só tem o que está no KV, e sem esta costura os destinatários saíam vazios: «não há
 * e-mail a quem enviar» sobre uma escola cujo e-mail está guardado a dois campos de distância.
 *
 * A FUNÇÃO É UMA, e é de propósito — é a resposta a «quem recebe isto» quando a escola volta. Ela
 * não escreve nada e não inventa endereço: o que não existe fica `null`, e o `destinatarios` do
 * núcleo deduplica e descarta o vazio.
 */
async function cadastroParaOMail({ env, escola, professor, nome, registo }) {
  const daEscola = registo || (await lerCadastroDaEscola(env, escola)) || {};
  let contato = null;
  const kv = env && env.PADD_KV;
  if (professor && kv && typeof kv.get === 'function') {
    try {
      const texto = await kv.get('professores/' + professor + '/contato');
      contato = texto ? JSON.parse(texto) : null;
    } catch (erro) { contato = null; }
  }
  return {
    escolaNome: daEscola.escolaNome || nome || escola,
    escolaEmail: daEscola.email || daEscola.escolaEmail || null,
    professorEmail: (contato && contato.email) || daEscola.professorEmail || null,
  };
}

/**
 * A MENSAGEM DE BOAS-VINDAS, DEPOIS DE A ESCOLA EXISTIR (25/11/2026).
 *
 * «Sempre que for criado uma escola, tem que disparar um e-mail para o professor e para o e-mail
 * da escola. Mesmo que seja o mesmo e-mail cadastrado, aí dispara um só» — o `destinatarios` do
 * núcleo é quem deduplica, e é o mesmo que a composição usa.
 *
 * DEVOLVE O DESFECHO, e nunca lança: a escola está criada, e um erro de correio não pode
 * desfazer isso nem dizer que não foi criada. Sem `RESEND_API_KEY`, a mensagem é composta e
 * GUARDADA na caixa de saída do tenant, e o desfecho diz `enviado: false` com o motivo — para a
 * tela poder dizê-lo, e para não se perder o que se ia dizer a quem esperava a chave.
 */
async function mandarBoasVindas({ env, escola, cadastro, url, dominio }) {
  const mensagem = correio.comporMensagem({ cadastro, escola, url, dominio });
  if (!mensagem.para.length) {
    return { enviado: false, motivo: 'não há e-mail a quem enviar — o cadastro não trouxe nenhum' };
  }
  const desfecho = await enviarEContar({ env, mensagem });
  /* A CAIXA DE SAÍDA GUARDA O QUE NÃO SAIU, e só isso. Guardar também o que saiu seria manter uma
   * segunda cópia do e-mail de quem recebeu — dado pessoal a mais — sem ninguém que a leia. */
  let caixa = null;
  if (!desfecho.enviado) {
    caixa = await correio.guardarNaCaixaDeSaida({ kv: env && env.PADD_KV, escola, mensagem, desfecho });
  }
  return Object.assign({ assunto: mensagem.assunto, endereco: mensagem.endereco }, desfecho,
    caixa ? { caixa } : {});
}

/**
 * COMO A PÁGINA SE APRESENTA — e a resposta é do ENDEREÇO por onde se entra (25/11/2026).
 *
 * A decisão dela: «a página danca.padd.com.br ela é só minha, só do proprietário do sistema […]
 * Essa página pública […] vai se chamar lastro.padd.com.br. E e aí ele acessa, ele tem essa mesma
 * página de apresentação […] só que o único botão que existe para ela é o de criar nova escola.»
 *
 * O QUE CONTA COMO O LADO DO PROPRIETÁRIO, e são dois endereços e não um:
 *
 *   · o `HOST_DONO` (por omissão `danca.padd.com.br`), que é a porta que ela usa;
 *   · qualquer `*.workers.dev` — o endereço TÉCNICO deste mesmo Worker. Ele responde no
 *     `danca.tmenegaz77.workers.dev` desde sempre e continuou a servi-la atrás da `SENHA_RAIZ`;
 *     passá-lo ao lado público seria fechá-la fora pela porta que ela usou até ontem. Não é uma
 *     porta a mais para ninguém: é a mesma, e a senha continua a ser pedida.
 *
 * TODO O RESTO É PÚBLICO — e é a direção conservadora certa. Um host desconhecido apontado a este
 * Worker recebe a apresentação e o formulário; não recebe o painel. O erro do outro lado (tratar
 * um endereço dela como público) custa-lhe um deploy; o erro deste lado (tratar um endereço
 * público como dela) custa a lista de escolas e o botão de apagar.
 *
 * A `var` `HOST_PUBLICO` NÃO ENTRA NESTA CONTA de propósito: ela é o endereço que se MOSTRA e
 * anuncia, não o critério. Um critério que dependesse de duas `var` errava em silêncio quando uma
 * delas fosse esquecida no deploy — e o silêncio, aqui, é o painel exposto.
 */
function hostDaRequisicao(request) {
  try {
    return String(new URL(request.url).hostname || '').trim().toLowerCase();
  } catch (erro) {
    return '';
  }
}

function hostDoProprietario(env) {
  const declarado = String((env && env.HOST_DONO) || '').trim().toLowerCase();
  return declarado || 'danca.padd.com.br';
}

/* ══════════════════════════════════════════════════════════════════════════════════════════════
 * O «FALE CONOSCO» — A CAIXA DE ENTRADA (18/11/2026)
 *
 * «Quando a pessoa coloca o e-mail dela aqui e o telefone, o que que acontece? Tá salvando isso
 * aonde? […] Eu preciso ter um lugar lá no painel para poder acessar quem me procurou.»
 *
 * A REGRA E O ENVIO VIVEM EM `motor/servidor/contato-do-site.js`, e não aqui: o mesmo formulário é
 * servido pelo Worker das escolas, e duas cópias divergiriam no primeiro dia em que uma delas fosse
 * corrigida — com o sintoma pior possível, o formulário a funcionar numa tela e a mentir na outra.
 * O que fica nesta página é o que só ela tem: o CONTADOR do correio, que é o que impede a cota do
 * Resend de aparecer como surpresa.
 *
 * A ROTA É PÚBLICA, e tem de ser: quem a chama não tem senha nenhuma — está no site, a pedir para
 * falar. O que ela aceita é mínimo e o que ela recusa é explícito: nada de campos livres, nada de
 * lista de destinatários, nada que possa ser usado para escrever noutro sítio.
 *
 * O AVISO POR E-MAIL VAI PARA A CASA (`lastro@padd.com.br`) e não para a escola onde o rodapé
 * estava: o pedido é dela, não da escola. E ele SAI DAQUI — o programa de correio de quem escreve
 * deixou de estar no caminho.
 */
async function responderContato(request, env) {
  return contatoDoSite.responderContato(request, env, {
    enviar: (mensagem) => enviarEContar({ env, mensagem }),
  });
}

function ehPaginaPublica(request, env) {
  const host = hostDaRequisicao(request);
  if (!host) return false;                    // sem host legível, não se inventa um modo
  if (host === hostDoProprietario(env)) return false;
  if (/\.workers\.dev$/.test(host)) return false;
  return true;
}

/** O nome de exibição do botão, para a página saber o que dizer sem perguntar duas vezes. */
function urlDaPaginaPublica(env) {
  const host = String((env && env.HOST_PUBLICO) || '').trim() || 'lastro.padd.com.br';
  return 'https://' + host;
}

/**
 * O QUE A PÁGINA PRECISA DE SABER — e o que ela NÃO precisa (25/11/2026).
 *
 * A LISTA DE HABILIDADES vem do catálogo, uma vez, para as duas portas. Sem ela a página teria uma
 * segunda cópia das modalidades — e a segunda cópia é a que fica velha quando o catálogo cresce.
 *
 * O QUE O MODO PÚBLICO **NÃO** DIZ: nada sobre escolas. Nem a lista, nem quantas são, nem os
 * nomes. A rota responde sem senha, e o que responde sem senha não pode conter o cadastro de
 * ninguém. É a mesma razão pela qual `/api/escolas` é recusada naquele endereço.
 */
async function respostaDaPagina(env, modo) {
  const habilidades = (require('../nucleo/perfil-do-professor.js').LISTA_DE_MODALIDADES || [])
    .map((m) => ({ id: m && m.id, nome: m && m.nome, temConteudo: Boolean(m && m.temConteudo) }))
    .filter((m) => m.id);
  /* A COMPOSIÇÃO COMERCIAL VAI NA MESMA RESPOSTA (25/11/2026), e pela mesma razão que as
   * habilidades: a página desenha os cartões, mas NENHUM preço está escrito nela. O exibido, o
   * calculado e o cobrado saem do mesmo JSON — é o que a frente L8 do planejamento pede, e é o que
   * impede um cartão a dizer R$ 69,90 sobre uma tabela que já diz outra coisa. */
  const catalogo = comercial.catalogoDaPagina();
  /* A CHAVE PIX VEM DE DOIS SÍTIOS, e a ordem entre eles é a regra (25/11/2026). Ela passou a ter
   * um ecrã onde é escrita — e um segredo do Worker não se muda por um ecrã. Então o ecrã grava no
   * KV, e o segredo passa a ser o VALOR INICIAL: o KV manda quando tem valor, o `env` responde
   * quando o KV está vazio. O que já está configurado não se perde, e o ecrã não precisa de ser
   * preenchido outra vez para a página continuar a cobrar.
   *
   * SEM CHAVE NENHUMA, A PÁGINA DIZ QUE NÃO ESTÁ CONFIGURADA em vez de mostrar uma de exemplo —
   * dinheiro enviado para o lado errado é o pior defeito possível num ecrã de pagamento. */
  const pix = await lerPix(env && env.PADD_KV, env);
  return new Response(JSON.stringify({
    ok: true,
    modo,
    publica: urlDaPaginaPublica(env),
    habilidades,
    planos: catalogo,
    pix: {
      chave: pix.chave || null,
      titular: pix.titular || null,
      conciliacao: 'manual',
      prazo: 'até 24 horas',
    },
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json;charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

/**
 * TIRA DO HTML O QUE É SÓ DO PAINEL — e tira, não esconde (25/11/2026).
 *
 * A DECISÃO DELA, com a dúvida incluída: «na página lastro.padd.com.br remova o botão apagar
 * escola, […] ver só as apagadas não existe, ver só as vivas não existe e professores também não
 * existe. […] apenas oculta nesse domínio. Acho que já resolve. Não sei se dá para remover, não sei
 * de que maneira você fez.»
 *
 * DÁ PARA REMOVER, e passa a ser assim. A primeira versão escondia com
 * `[data-pagina="publica"] [data-dono] { display:none }` — o que funciona e é mais barato, mas
 * depende de a folha chegar, e uma folha em cache no navegador de quem já cá esteve mostra os
 * botões outra vez. Remover o elemento não depende de folha nenhuma: o que não vem no HTML não se
 * vê, e não se clica.
 *
 * A FOLHA GUARDA A REGRA ASSIM MESMO. Não é redundância inútil: é a segunda barreira, e é a que
 * vale enquanto o servidor antigo estiver no ar (o HTML já trazido e o CSS novo, ou o contrário).
 *
 * ISTO NÃO É PROTEÇÃO, e nunca foi: quem protege é a lista de caminhos do modo público, que
 * responde 404 a tudo o que não seja a apresentação e o criar. Um botão ausente é uma promessa que
 * não se faz, não uma porta que se fecha.
 *
 * O PARSER É MÍNIMO E ASSUME O QUE O FICHEIRO É: elementos com `data-dono` que NÃO estão uns dentro
 * dos outros (o marcador é do bloco, não da folha), e sem tags vazias do mesmo nome pelo meio. A
 * prova mede os dois lados — que saíram no público, e que ficaram no painel.
 */
const TAGS_VAZIAS = new Set(['input', 'img', 'br', 'hr', 'meta', 'link', 'source', 'area', 'base', 'col', 'embed', 'track', 'wbr']);

/**
 * TIRA DO HTML OS ELEMENTOS MARCADOS COM UM ATRIBUTO (11/12/2026).
 *
 * `data-dono` é «só do painel»: sai no endereço público. Houve uma segunda marca, a
 * `data-nao-em-producao`, que existia para uma coisa só — a nota das escolas de teste, útil na leaf
 * e na beta e ruído na produção. A nota saiu de TODAS as casas a 12/12/2026 («Mesmo no meu ambiente,
 * tira»), e a marca foi atrás dela: um mecanismo de remoção sem nada que se remova é a próxima
 * pessoa a supor que ele está a fazer serviço.
 *
 * O laço é um só porque o problema é um só — retirar um elemento inteiro, com os filhos e o fecho
 * —, e uma segunda cópia seria a que divergisse no primeiro caso de tag aninhada.
 */
function removerPor(html, marca) {
  const texto = String(html || '');
  let saida = '';
  let i = 0;
  const abertura = new RegExp('<([a-zA-Z][a-zA-Z0-9-]*)\\b[^>]*\\s' + marca + '\\b[^>]*>', 'g');
  while (i < texto.length) {
    abertura.lastIndex = i;
    const m = abertura.exec(texto);
    if (!m) { saida += texto.slice(i); break; }
    saida += texto.slice(i, m.index);
    const tag = m[1].toLowerCase();
    if (TAGS_VAZIAS.has(tag) || /\/>$/.test(m[0])) { i = m.index + m[0].length; continue; }
    // Procura o fecho desta tag, contando as aberturas e os fechos do MESMO nome.
    const re = new RegExp('<(/?)' + tag + '\\b[^>]*>', 'gi');
    re.lastIndex = m.index + m[0].length;
    let profundidade = 1;
    let fim = texto.length;
    let achado;
    while ((achado = re.exec(texto)) !== null) {
      if (achado[1] === '/') {
        profundidade -= 1;
        if (profundidade === 0) { fim = achado.index + achado[0].length; break; }
      } else if (!/\/>$/.test(achado[0])) {
        profundidade += 1;
      }
    }
    i = fim;
  }
  return saida;
}

/** O que é só do painel sai do endereço público. */
function removerDoPainel(html) {
  return removerPor(html, 'data-dono');
}

/**
 * SERVE A PÁGINA — a mesma nos dois endereços, com uma marca que diz qual é (25/11/2026).
 *
 * A APRESENTAÇÃO É UMA SÓ, e é isso que ela pediu: «ele tem essa mesma página de apresentação, o
 * que é o sistema Lastro, a logomarca, o título, a troca de cor, enfim, é exatamente como essa
 * daqui, só que o único botão que existe para ela é o de criar nova escola». Duas páginas seriam
 * duas apresentações do mesmo sistema, e a segunda ficaria para trás na primeira alteração.
 *
 * O QUE MUDA É A MARCA `<html data-pagina="…">` — E O NOME DELA NÃO É `data-modo`, e é de
 * propósito: `data-modo` já é a APARÊNCIA da casa (`clara`/`noturna`, com o `[data-modo="noturna"]`
 * da folha e o anti-flash que a escreve antes de pintar). Reusá-lo faria o botão do tema APAGAR a
 * marca da página ao primeiro clique, e a página pública passaria a mostrar o painel por causa de
 * uma troca de cor. Dois factos, dois atributos.
 *
 * A folha esconde, no modo público, as peças que só o painel tem (`[data-dono]`: «Apagar escola»,
 * «Professores», as listas, o reaproveitamento de professor). E o painel NÃO É INJETADO no modo
 * público — o bloco «Escolas do sistema» nem chega a ser composto, porque não há razão para o
 * compor e para o esconder a seguir.
 *
 * A MARCA É POSTA AQUI, e não no arquivo: o arquivo é regerado por `tools/gerar-raiz.sh` a partir
 * de `biblioteca/apresentacao.md`, e uma marca escrita lá dentro desapareceria na geração seguinte.
 */
/**
 * A MARCA DA PÁGINA, numa função — para a prova poder servir a página COMO O SERVIDOR A SERVE.
 *
 * Estava embutida no `servirAPagina`, e a prova que executava a página pública tinha de a repetir
 * de memória: escrevia o HTML do arquivo num `jsdom` sem a marca, e media o comportamento do
 * PAINEL a chamar-lhe «público». Uma prova que replica a transformação do servidor mede a
 * réplica — a marca passa a ser posta pela mesma linha que a põe em produção.
 */
function marcarPagina(html, publico) {
  return String(html || '').replace(/<html(\s[^>]*)?>/i, (achado, atributos) => {
    const limpos = String(atributos || '').replace(/\sdata-pagina="[^"]*"/i, '');
    return '<html' + limpos + ' data-pagina="' + (publico ? 'publica' : 'painel') + '">';
  });
}

async function servirAPagina(request, env, { modo }) {
  const publico = modo === 'publico';
  if (!env || !env.ASSETS || typeof env.ASSETS.fetch !== 'function') {
    return new Response('não encontrado', { status: 404 });
  }
  const respostaDoAsset = await env.ASSETS.fetch(request);
  const tipo = respostaDoAsset.headers.get('Content-Type') || '';
  if (!respostaDoAsset.ok || !/text\/html/.test(tipo)) return respostaDoAsset;
  let html = await respostaDoAsset.text();

  html = marcarPagina(html, publico);

  /* A CASA, ANTES DA LOGOMARCA — e só no painel. A página pública não é um painel: quem a abre não
   * tem de saber em que ambiente o sistema está a correr, e dizê-lo ali seria informação da casa
   * dada a quem passa. */
  if (!publico) {
    const casa = casaDoAmbiente(env);
    if (casa) {
      const marca = distintivoDaCasa(casa);
      /* O DISTINTIVO ENTRA FORA DO GRUPO DA IDENTIDADE (07/12/2026).
       *
       * A primeira versão entrava antes do `<span class="topo-marca">`, e isso punha-o como
       * TERCEIRO item do `.topo-identidade` — o grupo que já tem a marca e o título. Medido a
       * 360px: a linha do topo passava de 146 para 211px de altura. A correção seguinte (dar-lhe
       * a linha inteira) foi pior: dentro de um grupo que se encolhe, `flex-basis:100%` espremeu
       * o título a 0px e a linha a 492px.
       *
       * O que resolve é não estar no grupo: entra antes dele, como irmão. No telemóvel toma a sua
       * linha (o pai quebra), no ecrã largo fica ao lado. A ordem dos alvos é a ordem em que os
       * cascos existem: o painel da raiz tem `.topo-identidade`; as páginas de lista têm a barra
       * com `.marca`. */
      for (const alvoDaMarca of ['<div class="topo-identidade"', '<span class="topo-marca"',
        '<a class="marca"']) {
        if (html.indexOf(alvoDaMarca) !== -1) {
          html = html.replace(alvoDaMarca, marca + alvoDaMarca);
          break;
        }
      }
    }
  }

  /* NO MODO PÚBLICO O PAINEL NÃO É COMPOSTO. O bloco das escolas e o índice desta página são do
   * painel: compô-los para os esconder seria trabalho a fingir, e uma peça escondida é uma peça
   * que um dia alguém mostra sem querer. O marcador é o mesmo que o `gerar-raiz.sh` preserva. */
  if (!publico && html.indexOf(painel.MARCADOR) !== -1) {
    html = html.replace(painel.MARCADOR, painel.blocoDeEscolas());
    html = html.replace(painel.MARCADOR_INDICE, painel.indiceDaPagina(html));
  } else if (publico) {
    html = html.replace(painel.MARCADOR, '');
    html = html.replace(painel.MARCADOR_INDICE, '');
  }
  /* O QUE É DO PAINEL SAI DO HTML — ver `removerDoPainel`. Feito DEPOIS do painel, para o público
   * não compor blocos que ia deitar fora. */
  if (publico) html = removerDoPainel(html);

  /* O BOTÃO «COPIAR» DA CHAVE PIX (12/12/2026). A rotina é UMA (`motor/nucleo/copiar.js`), e ela
   * não pode ser copiada para o HTML: quatro superfícies já a usam, e a quinta cópia seria a que
   * divergiria. O que a página faz é EMITIR o botão com `data-copiar`; o que o servidor faz é
   * servir a rotina, e só quando a página tem um botão desses — uma página sem `[data-copiar]` não
   * leva script nenhum a mais.
   *
   * `includes` no HTML servido, e não a promessa de que a raiz precisa dele: quem não emite o
   * botão não recebe o ouvinte. */
  if (html.indexOf('data-copiar') !== -1 && html.indexOf('__copiarLigado') === -1) {
    const copiar = require('../nucleo/copiar.js');
    html = html.replace('</body>', '<script>' + copiar.SCRIPT_DO_COPIAR + '</script>\n</body>');
  }

  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html;charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

/**
 * O EXTRATO DE CADA ESCOLA — o que a página do financeiro desenha (16/11/2026).
 *
 * UMA LEITURA POR ESCOLA, para o registo comercial (`bastidores/<escola>/comercial`), e UMA
 * leitura do livro para todas. É o mesmo perfil de acesso dos descontos: poucas escolas, um ecrã
 * que se abre algumas vezes por mês.
 *
 * O QUE NÃO SE FAZ AQUI: contar meses no cliente, somar valores, decidir o que está vencido. Isso é
 * `mensalidades.situacaoDaEscola`, e a página limita-se a mostrar o que ela devolve — a mesma
 * função que a escola vê no painel dela. Duas contas da mesma dívida dariam duas respostas, e a que
 * ficasse a valer seria a que ela lesse primeiro.
 *
 * AS APAGADAS ENTRAM, E COM A MARCA (23/11/2026, à tarde). «A parte financeira não pode expurgar,
 * ela fica para histórico. E aí a gente diz numa linha seguinte que essa escola foi expurgada.»
 *
 * A lista que chega aqui traz vivas e apagadas, e uma apagada só entra se tiver HISTÓRICO no livro:
 * uma escola que nunca pagou nada não tem conta a mostrar, e uma linha vazia com o nome de uma
 * escola que já não existe é ruído. Cada conta leva `expurgada` e a data, e é isso que a página
 * usa para escrever a linha do estado e para NÃO oferecer as acções de cobrança — não se cobra uma
 * escola que não existe.
 *
 * O NOME É O QUE A ESCOLA DECLAROU, E NÃO O SLUG (26/11/2026).
 *
 * «O resumo do cartão diz breu (breu).» O índice do acervo guarda `nome` igual ao `slug` — o slug é
 * a identidade técnica, e o índice nasce do repositório, onde o nome declarado nunca entra (o
 * `check-indices` proíbe contacto, e o nome está no cadastro, que é KV). Ler o índice e escrevê-lo
 * como se fosse o nome dá o parêntesis repetido — e, pior, dá a mesma escola com dois nomes
 * consoante o ecrã: a tabela dos contactos já dizia «Clablun» (porque lê o cadastro) enquanto o
 * cartão do extrato dizia «clablun» (porque lia o índice). Duas respostas para a mesma pergunta.
 *
 * O NOME CHEGA PRONTO NO `nomes` (`{ slug: nome }`), e não se lê aqui: quem chama já o leu para
 * outra coisa — o financeiro o lê para a tabela «os dados da escola», e essa leitura serve às duas.
 * Uma segunda leitura da mesma chave por escola seria o dobro do custo para o mesmo dado, e o
 * momento em que as duas discordassem seria o momento em que ninguém sabe qual está certa. Sem
 * `nomes`, cai no que o índice diz — que é o slug, e é a verdade que há.
 */
async function extratoDasEscolas({ env, escolas, agora, nomes }) {
  const kv = env && env.PADD_KV;
  const livro = await mensalidades.lerLivro(kv);
  /* AS COBRANÇAS PIX, UMA LEITURA PARA TODAS AS ESCOLAS (25/11/2026). A chave é global
   * (`financeiro/cobrancas`), e por isso a leitura é feita UMA vez e não uma por escola — a lição
   * do `lerLivro` acima, aplicada à chave nova antes de ela custar. */
  const cobrancas = await lerCobrancas(kv);
  const temHistorico = new Set((Array.isArray(livro) ? livro : [])
    .map((l) => String((l && l.escola) || '').trim()).filter(Boolean));
  const lista = [];
  for (const e of Array.isArray(escolas) ? escolas : []) {
    const slug = String((e && e.slug) || '').trim();
    if (!slug) continue;
    const expurgada = Boolean(e && e.expurgada);
    let contrato = null;
    try { contrato = await lerComercial(kv, slug); } catch (erro) { contrato = null; }
    /* A ESCOLA QUE NUNCA PAGOU NADA NÃO TEM CONTA — MAS A QUE CONTRATOU TEM, E É HISTÓRIA
     * (08/12/2026).
     *
     * A regra de 23/11 era «uma apagada só entra se tiver HISTÓRICO no livro», e a razão escrita ao
     * lado dela continua boa: uma linha vazia com o nome de uma escola que já não existe é ruído.
     * Mas ela deixou de cobrir o caso que a proprietária encontrou na produção: as duas escolas
     * expurgadas nunca foram cobradas, portanto não têm linha no livro — e com o contrato preservado
     * (é o plano, o valor e a franquia, ver `expurgoParcial`) há o que mostrar, e é exactamente o
     * histórico que ela pediu: «os dados antigos do contrato, cadê?».
     *
     * A CONDIÇÃO PASSA A SER DUAS: entra a que tem linha no livro (o que ela pagou) OU a que tem
     * contrato (o que ela contratou). A que não tem nem uma coisa nem outra continua de fora — é a
     * linha vazia que a regra de 23/11 queria evitar. */
    const temContrato = Boolean(contrato && (contrato.plano || contrato.planoNome || contrato.valor));
    if (expurgada && !temHistorico.has(slug) && !temContrato) continue;
    /* O MODO DE ENSAIO TAMBÉM AQUI (17/11/2026) — E A SUA AUSÊNCIA ERA O DEFEITO.
     *
     * «Pedi para parar porque você não colocou a conciliação no financeiro do danca.padd.com.br. Por
     * isso não consegui informar o pagamento.»
     *
     * A chave `bastidores/<escola>/ensaio` era lida pela página da ESCOLA e não por este painel. Com
     * o relógio comprimido ligado, a escola via «dezembro · em aberto · R$ 169,90 · Pagar» e quem
     * conciliava continuava a ver só «novembro · pago» — o mês que a escola pedia não existia do
     * lado de lá, e por isso não havia botão nenhum para o informar.
     *
     * A pergunta «que meses há?» tem de ter UMA resposta. A função que a responde é a mesma
     * (`situacaoDaEscola`); o que faltava era dar-lhe a mesma entrada. */
    const ensaio = await lerEnsaio(kv, slug);
    /* A CONTAGEM DE AULAS DESTA ESCOLA (25/11/2026) — uma leitura, e ela é a ponte que faltava.
     *
     * O `ciclos.json` de cada turma vive no ASSETS do Worker da ESCOLA; esta raiz serve `raiz/` e não
     * o vê. O que se lê aqui é a cópia de FACTOS que a escola grava quando reconcilia
     * (`contador-da-escola.js`): quais aulas foram processadas e em que dia — nunca um total.
     * Ausente, a contagem é `null` e o cartão cala o consumo; **não se inventa um zero**. */
    const contagemReconciliada = await lerContagemDeAulas(kv, slug);
    /* QUANDO A RECONCILIAÇÃO AINDA NÃO CORREU, O LIVRO RESPONDE — a regra está em
     * `contagemParaOPainel`, e a precedência está declarada lá. */
    const { contagem, fonte: fonteDaContagem } = contagemParaOPainel({
      reconciliada: contagemReconciliada, contrato,
    });
    /* AS COBRANÇAS ENTRAM NA CONTA DO EXTRATO (25/11/2026). A linha de cada mês passa a trazer o
     * estado da cobrança Pix (`cobranca`, com `serve` e o motivo), decidido UMA vez por quem tem o
     * relógio. Antes, cada página juntava as primitivas à mão — e foi assim que o ensaio entrou num
     * sítio e não no outro: o vencimento de um lado (adiantado pelo ensaio), a data da emissão do
     * outro (real), e uma cobrança colada agora acusada de ser anterior ao vencimento. */
    const daEscola = cobrancasDoNucleo.cobrancasDaEscola(cobrancas, slug);
    /* QUANTOS ALUNOS ATIVOS — a parcela da fatura que depende do cadastro (11/12/2026). */
    const cadastroDeAlunas = await lerCadastroDeAlunas(kv, slug);
    const alunosAtivos = cadastroDeAlunas === null
      ? null : comercial.contarAlunosAtivos(cadastroDeAlunas);
    const situacao = mensalidades.situacaoDaEscola({
      escola: slug, contrato, livro, agora, ensaio, cobrancas: daEscola, contagem,
      fonteDaContagem, alunos: alunosAtivos, cadastroDeAlunas,
      /* A DÍVIDA DE UMA ESCOLA QUE SAIU PARA NO DIA EM QUE ELA SAIU (27/11/2026). Sem o tecto, o
       * contrato que o expurgo parcial preserva continuaria a gerar uma mensalidade por mês, e a
       * dívida cresceria sobre uma relação que já não existe. Ver `mensalidades.situacaoDaEscola`. */
      ate: expurgada ? ((e && e.expurgada_em) || null) : null,
    });
    lista.push(Object.assign({}, situacao, {
      nome: (nomes && nomes[slug]) || (e && e.nome) || slug,
      frase: mensalidades.fraseDaSituacao(situacao.situacao),
      /* OS LOTES, para o formulário do contrato abrir no que está em vigor. Um registo antigo não
       * os tem (nasceram hoje) — e aí as caixas abrem vazias, que é a verdade: não se sabe quais
       * foram, só o total. */
      lotesProfessores: Array.isArray(contrato && contrato.lotesProfessores)
        ? contrato.lotesProfessores : [],
      lotesAlunos: Array.isArray(contrato && contrato.lotesAlunos) ? contrato.lotesAlunos : [],
      /* AS COBRANÇAS DESTA ESCOLA, do mapa que já foi lido — `{ 'AAAA-MM': {texto, em} }`. Vão no
       * extrato para a coluna «Cobrança» abrir com o que está guardado: um campo vazio numa tabela
       * que tem uma cobrança guardada faria ela colar de novo o mesmo documento. */
      cobrancas: daEscola,
      /* O ENSAIO VAI PARA A PÁGINA, para ela poder dizer que os meses que mostra são de ensaio.
       * Sem isto, o painel passaria a ver «dezembro de 2026» em novembro de 2026 e não haveria nada
       * no ecrã a explicar de onde vem. */
      ensaio: ensaio && Number(ensaio.minutosPorPeriodo) > 0 ? ensaio : null,
      temContrato: Boolean(contrato && contrato.plano),
      /* A MARCA DO EXPURGO, com a data — a «linha seguinte» que ela pediu. Vem do índice do
       * acervo, que é onde a lista das apagadas também a lê: uma segunda fonte para «foi
       * expurgada?» responderia à mesma pergunta com outra data. */
      expurgada,
      expurgadaEm: expurgada ? ((e && e.expurgada_em) || null) : null,
    }));
  }
  return lista;
}

/**
 * AS DUAS LEITURAS DO FINANCEIRO, NA ORDEM CERTA (26/11/2026).
 *
 * O extrato e os dados da escola precisam da MESMA coisa: o nome que a escola declarou, que só o
 * cadastro tem (o índice do acervo guarda o slug, e é do repositório que ele nasce). Lidas em
 * separado, cada uma ia buscar o nome à sua maneira — e o dia em que discordassem era o dia em que
 * ninguém sabia qual estava certa. Aqui lê-se UMA vez: `dadosDasEscolas` já abre o cadastro de cada
 * escola para o CNPJ e os contactos, e o nome vem dessa mesma leitura; o extrato recebe-o pronto.
 *
 * A ORDEM É A REGRA, e é por isso que isto é uma função e não duas linhas na rota: inverter as duas
 * chamadas não quebra nada visível — devolve o slug no lugar do nome, no ecrã inteiro. Uma regra que
 * se cumpre por a ordem das linhas estar certa não se consegue medir; assim, mede-se.
 */
async function extratoComNomes({ env, escolas, agora }) {
  /* OS DADOS DA ESCOLA (23/11/2026) — a aba que responde «como falo com esta escola?». Lê o
   * cadastro vivo de cada uma e, para as expurgadas, o registo que o expurgo guardou. Corre aqui e
   * não na página porque a página não fala com o KV: ela desenha o que lhe dão. */
  const dados = await dadosDasEscolas({ env, escolas });
  const extrato = await extratoDasEscolas({
    env, escolas, agora, nomes: nomesDasFichas(dados),
  });
  return { extrato, dados };
}

/**
 * OS DADOS DE CADA ESCOLA — a lista que responde «como falo com esta escola?» (23/11/2026).
 *
 * O QUE ELA PEDIU, na letra: «Uma coisa que tá faltando aqui no nosso painel é a gente saber os
 * dados da escola criada. […] eu preciso de uma lista dos nomes da escola, do professor da escola,
 * uma tabela que mostra o nome da escola, o professor da escola, o telefone da escola, enfim, os
 * dados que a gente tem da escola. E ali eu consigo então entrar em contato com a escola, saber qual
 * é o CNPJ dela e me mexer atrás dela.»
 *
 * AS TRÊS FONTES, e cada uma responde por uma coisa:
 *
 *   · o ÍNDICE do acervo — quem a escola é hoje: o nome, o responsável, se está viva e desde quando
 *     (a mesma leitura que a lista das vivas e o extrato usam);
 *   · `bastidores/<escola>/cadastro` — o CNPJ, o e-mail e o telefone DELA, recolhidos na criação;
 *   · `professores/<slug>/contato` — o CPF, o e-mail e o telefone da PESSOA.
 *
 * E UMA QUARTA, SÓ PARA AS EXPURGADAS: `cadastros/<escola>`, o registo que o expurgo guarda antes
 * de apagar o cadastro. Sem ele, a escola que saiu deixa de ter CNPJ — e era exactamente o caso que
 * ela encontrou: «eu não salvei o CNPJ inclusive antigo».
 *
 * NÃO SE INVENTA NADA: o que não existe sai `null`, e a página escreve um traço. Uma célula vazia
 * com um número inventado seria pior do que a ausência — é o número que se usa para cobrar.
 */
async function dadosDasEscolas({ env, escolas }) {
  const lista = [];
  for (const e of Array.isArray(escolas) ? escolas : []) {
    const slug = String((e && e.slug) || '').trim();
    if (!slug) continue;
    const expurgada = Boolean(e && e.expurgada);
    /* O CADASTRO VIVO MANDA; o histórico é o que sobra de uma escola que já não existe. Ler os
     * dois e escolher é mais honesto do que perguntar «está expurgada?» à página: uma escola
     * recriada tem os dois, e o que vale é o de agora. */
    /* O CADASTRO VIVO SÓ CONTA SE TIVER O QUE MOSTRAR (23/11/2026). Uma chave com todos os campos
     * a `null` — é o que a criação pelo painel escrita sem dados produz — não é um cadastro: é a
     * ausência dele escrita num sítio. Contá-la como «vivo» faria a aba esconder o registo do
     * expurgo atrás de três traços. */
    const temConteudo = (c) => Boolean(c && (c.cnpj || c.email || c.telefone || c.escolaNome));
    const lidoVivo = await lerCadastroDaEscola(env, slug);
    const vivo = temConteudo(lidoVivo) ? lidoVivo : null;
    const doExpurgo = vivo ? null : await lerCadastroHistorico(env, slug);
    const cadastro = vivo || doExpurgo || {};
    const responsavel = String((e && e.professor) || '').trim()
      || (doExpurgo && doExpurgo.professor && doExpurgo.professor.slug) || '';
    const contato = responsavel ? await lerContatoDoProfessor(env, responsavel) : null;
    lista.push({
      escola: slug,
      nome: cadastro.escolaNome || (e && e.nome) || slug,
      professor: responsavel || null,
      professorNome: (contato && contato.nomeCompleto)
        || (doExpurgo && doExpurgo.professor && doExpurgo.professor.nome) || null,
      cnpj: cadastro.cnpj || null,
      email: cadastro.email || null,
      telefone: cadastro.telefone || null,
      /* O DOCUMENTO DO PROFESSOR SAIU DAQUI (23/11/2026). Ele existia para uma coluna só — a
       * célula do professor nesta aba —, e a coluna passou a ser uma ligação para a página dos
       * professores, onde o cadastro dele está inteiro. Deixá-lo aqui seria manter uma segunda
       * cópia do mesmo dado, e a segunda cópia é a que fica errada quando só a primeira é
       * corrigida. O e-mail e o telefone FICAM: esta aba responde «como falo com quem responde
       * pela escola», e essa pergunta é dela. */
      professorEmail: (contato && contato.email)
        || (doExpurgo && doExpurgo.professor && doExpurgo.professor.email) || null,
      professorTelefone: (contato && contato.telefone)
        || (doExpurgo && doExpurgo.professor && doExpurgo.professor.telefone) || null,
      criadaEm: (e && e.criada_em) || null,
      expurgada,
      expurgadaEm: expurgada ? ((e && e.expurgada_em) || null) : null,
      /* DE ONDE VEM O QUE ESTÁ ESCRITO — a página diz isto, e não o deduz. `vivo` = o cadastro da
       * escola que existe; `herdado` = o cadastro que a RECRIAÇÃO repôs a partir do expurgo (os
       * mesmos valores, mas não declarados hoje, e a data de onde vieram vai junto); `expurgo` = o
       * registo de uma escola que já não existe; `nenhum` = não há dados.
       *
       * A DISTINÇÃO ENTRE `vivo` E `herdado` NÃO É COSMÉTICA: um CNPJ herdado é o da encarnação
       * anterior, e quem o lê tem de o saber antes de emitir uma cobrança com ele. */
      fonte: vivo ? (vivo.herdadoDe ? 'herdado' : 'vivo') : (doExpurgo ? 'expurgo' : 'nenhum'),
      herdadoDe: (vivo && vivo.herdadoDe) ? vivo.herdadoDe : null,
    });
  }
  return lista;
}

async function fetch(request, env) {
  env = credenciaisDoAmbiente(env);
  let url = new URL(request.url);

  // A SAÚDE da raiz: identifica o Worker sem autenticação — o que revela é
  // público (o subdomínio já diz que é a raiz). Serve para conferir, com um
  // `curl`, que a ponte certa está no Worker `danca` depois de um deploy. Se a
  // ponte de escola (producao.js) tiver sido implantada na raiz por engano, é
  // o `/api/saude` DELA que responde — e a divergência aparece na hora.
  if (url.pathname === '/api/saude') {
    return new Response(JSON.stringify({ ok: true, tipo: 'raiz' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json;charset=utf-8' },
    });
  }

  /* ── A PÁGINA PÚBLICA NO `.workers.dev`: `/publica/` (08/12/2026) ──────────────────────────
   *
   * O PROBLEMA, e é dela por palavras próprias: «a beta não vai ter um domínio público onde
   * ensaiar. É tudo ensaiado no `workers.dev`. E não é público. A beta e a leaf são do
   * desenvolvimento.» Mas o separador entre painel e página pública era o HOST, e `ehPaginaPublica`
   * trata **todo** `*.workers.dev` como o lado do painel, atrás de senha. Medido antes desta
   * correção: na leaf e no beta, `/` dava 401 sem senha, `/api/pagina` dava 401, e `/visita/<token>`
   * dava 401 — **a página pública não se podia ver nem ensaiar em casa nenhuma que não fosse a
   * produção**. Corrigir um bug do `lastro.padd.com.br` exigia-o em produção, que é o contrário da
   * regra dos três ambientes.
   *
   * A SAÍDA É UM CAMINHO, e só onde a separação por host não existe: no `.workers.dev`, tudo o que
   * começa em `/publica` é a página pública, com o prefixo cortado antes de entrar no ramo público.
   * Assim valem os mesmos nomes relativos que o HTML já usa (`assets/…`, `api/…`), e as três portas
   * com token (`/publica/visita/…`, `/publica/consultor/…`, `/publica/recriar/…`) passam a ser
   * ensaiáveis — que era a outra metade do problema.
   *
   * NÃO EXISTE EM PRODUÇÃO, e é de propósito: lá o separador é o domínio verdadeiro
   * (`danca.padd.com.br` painel, `lastro.padd.com.br` público), e uma segunda porta sem senha para
   * a mesma coisa seria superfície sem razão. O prefixo vive onde não há domínio de outra forma. */
  const emWorkersDev = /\.workers\.dev$/i.test(String(url.host || ''));
  const prefixoPublico = emWorkersDev && /^\/publica(\/|$)/.test(url.pathname) ? '/publica' : null;
  if (prefixoPublico) {
    const cortado = new URL(request.url);
    cortado.pathname = url.pathname.slice(prefixoPublico.length) || '/';
    request = new Request(cortado.toString(), request);
    url = new URL(request.url);
  }

  /* ── A PÁGINA PÚBLICA (25/11/2026) ──────────────────────────────────────────────────────────
   *
   * O MESMO Worker serve os dois endereços, e o que os separa é o HOST — ver `ehPaginaPublica`.
   * Aqui, no público, só passa o que é público: a apresentação, os assets, a criação de escola e a
   * saúde. TUDO O RESTO É RECUSADO, e a recusa é a mesma para todos os caminhos que não existem —
   * um 404 e não um 401 —, porque um 401 sobre `/api/apagar-escola` diria a quem tentasse que ali
   * há uma porta, e qual é.
   *
   * ISTO É A REGRA, E NÃO O ESCONDERIJO. A página pública não desenha os botões do painel (é o
   * `data-modo` que a folha esconde), mas esconder não é proteger: quem escrever o pedido à mão não
   * passa por aqui. As duas metades existem, e esta é a que vale.
   *
   * O QUE O PÚBLICO PODE FAZER A MAIS DO QUE VER: criar escola — e só com o cadastro completo, que
   * é o que a página dele recolhe (`exigirCadastro`). */
  if (prefixoPublico || ehPaginaPublica(request, env)) {
    /* O CONVITE DE RECRIAÇÃO PASSA AQUI, e é a ÚNICA porta pública que faz mais do que criar uma
     * escola (16/11/2026). Quem a abre é o professor, num link que chegou ao e-mail dele — não tem
     * a senha da raiz, e não deve ter. O que autentica é o token: 32 hex aleatórios, guardados
     * apenas como hash, com prazo e uso único (`nucleo/convite.js`). Sem token válido, a página
     * não tem formulário e o `POST` não cria nada. */
    const ehConvite = url.pathname.startsWith('/recriar/') && request.method === 'GET';
    const ehEnvioDoConvite = url.pathname.startsWith('/api/recriar/') && request.method === 'POST';
    /* A ÁREA DO CONSULTOR (25/11/2026 — F2). A terceira porta pública que faz mais do que ver, e
     * a única cujo dono não é nem a dona do sistema nem a escola: é o consultor, num endereço
     * que ela lhe manda ao activar. O que a autentica é o token — e sem token válido nada aqui abre. */
    const ehAreaDoConsultor = /^\/consultor\/[^/]+\/?$/.test(url.pathname) && request.method === 'GET';
    const ehPedidoDoConsultor = /^\/api\/consultor\/[^/]+\/visita(\/[^/]+\/link)?\/?$/.test(url.pathname)
      && request.method === 'POST';
    /* O LINK QUE ABRE UMA ESCOLA (25/11/2026 — F3). É a porta que a F2 deixou prometida e a
     * responder 404: o endereço já era o definitivo, e agora tem a página que o serve. */
    const ehVisita = /^\/visita\/[^/]+\/?$/.test(url.pathname) && request.method === 'GET';
    const ehCriacaoPelaVisita = /^\/api\/visita\/[^/]+\/?$/.test(url.pathname) && request.method === 'POST';
    const publicoPermitido = url.pathname === '/'
      || url.pathname === '/index.html'
      || url.pathname.startsWith('/assets/')
      || (url.pathname === '/api/criar-escola' && request.method === 'POST')
      /* O «FALE CONOSCO» É PÚBLICO, e é a razão de a página existir (18/11/2026). Escreve, e por
       * isso é a segunda porta pública que escreve — o que ela aceita é mínimo e é validado em
       * `responderContato`: uma mensagem, e um dos dois contactos. */
      || (url.pathname === '/api/contato' && request.method === 'POST')
      || url.pathname === '/api/pagina'
      || ehConvite
      || ehEnvioDoConvite
      || ehAreaDoConsultor
      || ehPedidoDoConsultor
      || ehVisita
      || ehCriacaoPelaVisita;
    if (!publicoPermitido) {
      return new Response('não encontrado', {
        status: 404,
        headers: { 'Content-Type': 'text/plain;charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
    if (url.pathname === '/api/contato') return await responderContato(request, env);
    if (url.pathname === '/api/pagina') {
      return await respostaDaPagina(env, 'publico');
    }
    if (url.pathname === '/api/criar-escola' && request.method === 'POST') {
      return responderCriacao(request, env, { origem: 'publico', exigirCadastro: true });
    }
    if (ehConvite) return await respostaDoConvite(request, env);
    if (ehEnvioDoConvite) return await receberOConvite(request, env);
    if (ehAreaDoConsultor) return await respostaDaAreaDoConsultor(request, env);
    if (ehPedidoDoConsultor) return await responderAoPedidoDoConsultor(request, env);
    if (ehVisita) return await respostaDaVisita(request, env);
    if (ehCriacaoPelaVisita) return await receberAVisita(request, env, { responderCriacao });
    return servirAPagina(request, env, { modo: 'publico' });
  }

  if (!autorizado(request, env)) {
    return new Response('autenticação necessária', {
      status: 401,
      headers: {
        'WWW-Authenticate': 'Basic realm="danca", charset="UTF-8"',
        'Content-Type': 'text/plain;charset=utf-8',
      },
    });
  }

  // ── O PAINEL (22/10/2026) ─────────────────────────────────────────────────────────────────
  //
  // A raiz `danca` É o painel. Não há página-índice de secções e não há botão «Painel»: a
  // dona do produto contou os cliques — botão → índice de secções → «Abrir» → lista. A lista
  // vem na própria página `/`, abaixo dos dois botões que já existiam, e o menu tem a
  // logomarca.
  //
  // OS DADOS SÃO DO ÍNDICE VERSIONADO, numa requisição (`escolasDoIndice`). O registo é a
  // leitura do elo daquela escola — outro arquivo, outra requisição. Nada se gera por visita.
  //
  // AS ROTAS ANTIGAS CONTINUAM A RESPONDER (301). `/painel` esteve no ar por algumas horas e o
  // registo de uma escola é um endereço que se guarda e se cita — um link morto num documento
  // de proveniência é pior do que uma página a mais.
  const mApagadas = /^\/painel\/escolas-apagadas\/([a-z0-9-]+)$/.exec(url.pathname);
  if (mApagadas) {
    return new Response(null, {
      status: 301,
      headers: { Location: '/escolas-apagadas/' + mApagadas[1] },
    });
  }
  if (url.pathname === '/painel' || url.pathname === '/painel/escolas-apagadas') {
    return new Response(null, {
      status: 301,
      headers: { Location: url.pathname === '/painel' ? '/' : '/escolas-apagadas' },
    });
  }

  /* ── QUEM PROCUROU O SISTEMA (18/11/2026) ──────────────────────────────────────────────
   *
   * A CAIXA DE ENTRADA do «Fale conosco», e o painel é o único sítio onde ela se lê. O caminho
   * está FORA da lista de excepções públicas — no endereço público responde 404 —, e o que o
   * formulário público faz é `POST`, que tem porta própria (`responderContato`).
   *
   * A ESCRITA PÚBLICA CHEGA AQUI TAMBÉM, e é de propósito: a página que tem o formulário é a
   * mesma nos dois endereços. Sem esta linha, o «Fale conosco» funcionava no site e falhava no
   * painel — e o defeito apareceria exactamente a quem estivesse a experimentar o botão. */
  if (url.pathname === '/api/contato' && request.method === 'POST') {
    return await responderContato(request, env);
  }
  if (url.pathname === '/contatos') {
    const kv = env && env.PADD_KV;
    const lista = contato.lerLista(kv ? await kv.get(contato.CHAVE) : null);
    return painel.resposta(painel.paginaDosContatos({ contatos: lista }));
  }
  /* MARCAR COMO LIDO — o único gesto desta página, e é `POST` porque escreve. A marca é do
   * CARIMBO e não da posição: a lista muda a cada pedido novo, e um índice apontaria para o
   * vizinho. */
  /* MARCAR COMO LIDO — o primeiro passo do chamado, e ele AVISA QUEM O ABRIU (10/12/2026).
   *
   * Palavras dela: «quando acontece isso, vai mandar um feedback que é em análise». Portanto o gesto
   * não é só uma marca no painel: grava o estado (`em-atendimento`, que a escola lê como «Em
   * análise»), o instante da leitura, e manda o e-mail.
   *
   * A ORDEM É A MESMA DA MATRÍCULA: GRAVAR ANTES DE ENVIAR. Se o e-mail falhar, o estado fica
   * gravado e a resposta diz as duas coisas separadas (`registado` e `enviado`) — a página escolhe o
   * que dizer. Um aviso enviado sobre uma marca que não ficou faria a pessoa receber «está em
   * análise» e o painel continuar a mostrá-lo como novo.
   */
  if (url.pathname === '/api/contatos/lido' && request.method === 'POST') {
    let corpo = {};
    try { corpo = await request.json(); } catch (erro) { corpo = {}; }
    const kv = env && env.PADD_KV;
    if (!kv) {
      return new Response(JSON.stringify({ ok: false, erro: 'sem KV nesta instalação' }), {
        status: 503, headers: { 'Content-Type': 'application/json;charset=utf-8' },
      });
    }
    const lista = contato.lerLista(await kv.get(contato.CHAVE));
    const antes = lista.find((e) => e && e.quando === String(corpo.quando || '').trim());
    const marcada = contato.marcarLido(lista, corpo.quando);
    await kv.put(contato.CHAVE, JSON.stringify(marcada));
    const aviso = antes ? await avisarQuemAbriu({ env, entrada: antes, estado: 'em-atendimento' }) : null;
    return new Response(JSON.stringify({ ok: true, registado: true, enviado: Boolean(aviso && aviso.enviado), motivo: aviso && aviso.motivo }), {
      status: 200,
      headers: { 'Content-Type': 'application/json;charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  /* CONCLUIR O CHAMADO — o segundo passo, e o segundo aviso (10/12/2026).
   *
   * Só se conclui o que já foi lido: a máquina de estados (`chamados.js`) permite `aberto` →
   * `resolvido`, mas o painel não oferece esse atalho — ele lê-se «concluí o que nem cheguei a
   * olhar», e não é o que ela descreveu. Quem quiser fechar sem ler tem o caminho de sempre: ler e
   * concluir, dois cliques.
   *
   * `resolvido` é FINAL. Um chamado concluído não reabre — se o problema voltou, é um chamado novo,
   * e este fica com a história do que se fez. A recusa vem do núcleo, com a frase que diz o caminho.
   */
  if (url.pathname === '/api/contatos/concluir' && request.method === 'POST') {
    let corpo = {};
    try { corpo = await request.json(); } catch (erro) { corpo = {}; }
    const kv = env && env.PADD_KV;
    if (!kv) {
      return new Response(JSON.stringify({ ok: false, erro: 'sem KV nesta instalação' }), {
        status: 503, headers: { 'Content-Type': 'application/json;charset=utf-8' },
      });
    }
    const lista = contato.lerLista(await kv.get(contato.CHAVE));
    const antes = lista.find((e) => e && e.quando === String(corpo.quando || '').trim());
    const feito = contato.mudarEstadoDaEntrada(lista, corpo.quando, 'resolvido');
    if (!feito.ok) {
      return new Response(JSON.stringify({ ok: false, erro: feito.erro }), {
        status: 409, headers: { 'Content-Type': 'application/json;charset=utf-8' },
      });
    }
    await kv.put(contato.CHAVE, JSON.stringify(feito.lista));
    const aviso = antes ? await avisarQuemAbriu({ env, entrada: antes, estado: 'resolvido' }) : null;
    return new Response(JSON.stringify({ ok: true, registado: true, enviado: Boolean(aviso && aviso.enviado), motivo: aviso && aviso.motivo }), {
      status: 200,
      headers: { 'Content-Type': 'application/json;charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
  /* O LINK DE ACESSO, GERADO AQUI — porque quem o gera e o manda é ela (10/12/2026).
   *
   * «A escola pede pra mim. E a escola não libera nada, quem libera sou eu. […] Eu gero o link no
   * raiz com esses dados que já vieram e aí vai, dispara pra esse WhatsApp e pra esse e-mail o link
   * com o token de acesso. […] Esse link nem passa pela escola. A escola não toma nenhum
   * conhecimento disso. Quem manda sou eu.»
   *
   * PORTANTO: a rota vive na RAIZ, e não nos Bastidores da escola; o contacto que a usa é o do
   * `destino` da entrada (quem vai usar o aparelho), e não o de quem escreveu o chamado. O registo,
   * esse, fica no cofre da ESCOLA (`bastidores/<escola>/acessos`), porque é a lista de endereços
   * dela que a 0a vai consultar e é com ela que o expurgo o leva.
   *
   * O LINK E O QUE VAI NO CORPO: a rota devolve-o uma vez — o KV só guarda o hash, e depois desta
   * resposta ele não se recupera. É por isso que o painel NÃO RECARREGA a seguir: uma recarga
   * apagaria o único sítio onde o link existe.
   *
   * O E-MAIL SAI DAQUI (Resend, o mesmo dos avisos) e o WhatsApp sai como um link `wa.me` com a
   * mensagem composta — a API da Meta não existe neste repositório (é a Fase D do
   * `PLANO-DOS-RELATORIOS.md`), e um botão que fingisse enviar seria pior do que um que abre o
   * WhatsApp com a mensagem pronta a enviar.
   */
  if (url.pathname === '/api/contatos/acesso' && request.method === 'POST') {
    let corpo = {};
    try { corpo = await request.json(); } catch (erro) { corpo = {}; }
    const json = (obj, status) => new Response(JSON.stringify(obj), {
      status: status || 200,
      headers: { 'Content-Type': 'application/json;charset=utf-8', 'Cache-Control': 'no-store' },
    });
    const kv = env && env.PADD_KV;
    if (!kv) return json({ ok: false, erro: 'sem KV nesta instalação' }, 503);

    const lista = contato.lerLista(await kv.get(contato.CHAVE));
    const alvo = String(corpo.quando || '').trim();
    const entrada = lista.find((e) => e && e.quando === alvo);
    if (!entrada) return json({ ok: false, erro: 'esse pedido já não está na lista' }, 409);

    /* SÓ UM PEDIDO DE APARELHO GERA LINK. Sem esta guarda, um clique na linha errada gastaria um
     * e-mail a uma pessoa que nunca pediu acesso — e um link que abre a escola. */
    if (!contato.pedeDestino(entrada.tipo)) {
      return json({ ok: false, erro: 'este pedido não é de liberação de aparelho' }, 409);
    }
    const destino = entrada.destino || null;
    if (!destino || !destino.email) {
      return json({ ok: false, erro: 'o pedido não trouxe o e-mail de quem vai usar o aparelho' }, 409);
    }
    const escolaDoPedido = String(entrada.escolaSlug || '').trim();
    if (!escolaDoPedido) {
      return json({ ok: false, erro: 'o pedido não diz de que escola é — não há onde gravar o acesso' }, 409);
    }

    const acessos = require('./acessos.js');

    /* A ÂNCORA — a aluna do pedido (10/12/2026).
     *
     * «Não faz sentido a gente liberar pra quem chega lá e pede, né? Tem que ter a aluna.» É a
     * diferença entre um link que abre uma porta e um link que abre o relatório de alguém.
     *
     * **PELO `id`, desde as 23h do mesmo dia** — a lista do «Fale conosco» filtra pelo nome e o que
     * ela conhece é o `id`; o CPF só aparece mascarado. O CPF fica como recurso, para o pedido que o
     * trouxer escrito. Em qualquer dos casos a aluna é resolvida **contra a lista daquela escola**,
     * e nunca contra o que o pedido diz que ela é: um `id` inventado não vira link. */
    const idDaAluna = String(destino.alunaId || '').trim();
    const cpfDaAluna = String(destino.cpfDaAluna || destino.cpf || '').trim();
    if (!idDaAluna && !cpfDaAluna) {
      return json({ ok: false, erro: 'o pedido não trouxe a aluna — sem ela não se sabe de quem é o relatório' }, 409);
    }
    const achada = idDaAluna
      ? await acessos.alunaPorId({ kv, escola: escolaDoPedido, id: idDaAluna })
      : await acessos.alunaPorCpf({ kv, escola: escolaDoPedido, cpf: cpfDaAluna });
    if (!achada.ok) {
      return json({ ok: false, erro: achada.erro, falta: achada.campo ? [achada.campo] : [] }, 409);
    }

    const feito = await acessos.criarLink({
      kv, escola: escolaDoPedido,
      aluna: achada.aluna,
      corpo: {
        nome: destino.nome, email: destino.email, telefone: destino.telefone,
        motivo: 'pedido de ' + (entrada.escola || escolaDoPedido) + ' em ' + (entrada.quando || ''),
      },
      quando: new Date().toISOString(),
    });
    if (!feito.ok) {
      const primeiro = (feito.erros || [])[0] || {};
      return json({ ok: false, erro: primeiro.erro || 'não foi possível gerar o link' }, 400);
    }

    /* O ENDEREÇO DA ESCOLA VEM DA FUNÇÃO QUE JÁ O SABE — a mesma que a lista das escolas usa, com
     * as duas formas (o host da produção e o caminho do shard). Escrever aqui `slug + '.padd.com.br'`
     * ligaria a leaf ao endereço da produção, que é o defeito corrigido a 08/12. */
    const base = painel.urlDaEscola(escolaDoPedido, painel.baseDasEscolas(env));
    const link = base.replace(/\/+$/, '') + '/acesso/' + feito.token;

    /* A MENSAGEM, e ela vai para QUEM VAI USAR — não para quem escreveu. */
    const mensagem = contato.comporLinkDeAcesso(entrada, {
      link, codigo: feito.codigo, aluna: achada.aluna, quando: feito.registo.criadoEm,
    });

    let email = { enviado: false, motivo: 'não tentado' };
    try {
      const desfecho = await enviarEContar({ env, mensagem });
      email = { enviado: Boolean(desfecho && desfecho.enviado), motivo: (desfecho && desfecho.motivo) || null };
    } catch (erro) {
      email = { enviado: false, motivo: (erro && erro.message) || String(erro) };
    }

    /* O PEDIDO FICA MARCADO COM O ACESSO QUE GEROU — e SEM o link. Guardá-lo seria escrever no KV o
     * token em claro, que é exactamente o que o `hashDoToken` existe para evitar: quem lê o KV
     * poderia abrir o link, e a prova de que só o hash se guarda deixaria de valer. */
    const marcada = lista.map((e) => (e && e.quando === alvo
      ? Object.assign({}, e, { acesso: { id: feito.registo.id, em: feito.registo.criadoEm, email } })
      : e));
    await kv.put(contato.CHAVE, JSON.stringify(marcada));

    /* A MENSAGEM DO WHATSAPP, curta — o `wa.me` tem um limite prático, e o texto é para ser lido
     * antes de enviar, não arquivado. **E ela leva o CÓDIGO desde 10/12**: o link sozinho chega à
     * pessoa e a página pede um número que ninguém tem. */
    const texto = 'Olá' + (destino.nome ? ', ' + destino.nome : '') + '. A escola '
      + (entrada.escola || escolaDoPedido) + ' liberou o acesso'
      + (achada.aluna.apelido ? ' ao relatório de ' + achada.aluna.apelido : '')
      + ' no Sistema Lastro. Abra este link no aparelho que você vai usar: ' + link
      + '. O código de acesso é ' + feito.codigo + ' — digite-o na primeira vez, neste aparelho. '
      + 'O mesmo link e o mesmo código servem até quatro aparelhos.';
    return json({
      ok: true,
      id: feito.registo.id,
      /* O CÓDIGO SAI UMA VEZ, e não fica guardado em claro — o KV guarda só o hash, salgado com o do
       * token. É a mesma regra do link, e é ela que faz a prova procurar o número no que foi
       * gravado e não o encontrar. */
      codigo: feito.codigo,
      aluna: achada.aluna,
      link,
      whatsapp: 'https://wa.me/' + painel.numeroDoWhatsapp(destino.telefone)
        + '?text=' + encodeURIComponent(texto),
      email,
    }, 201);
  }

  /* O SININHO (18/11/2026) — «vale a pena colocar um sininho aqui em contatos sinalizando para mim
   * que chegou uma mensagem […], sempre sinalizando que chegou uma mensagem».
   *
   * É uma LEITURA e não um estado guardado: o número sai da mesma lista que a página mostra, e um
   * contador à parte passaria a divergir dela no dia em que uma marca de lido falhasse. Custa uma
   * leitura de KV por abertura do painel — uma chave só, e não uma enumeração.
   *
   * O QUE ELE NÃO DIZ: que houve um e-mail. Um pedido pode estar na lista e o aviso por e-mail ter
   * falhado; o selo é sobre o pedido, e o painel mostra o desfecho do aviso linha a linha. */
  if (url.pathname === '/api/contatos/quantos') {
    const kv = env && env.PADD_KV;
    const lista = contato.lerLista(kv ? await kv.get(contato.CHAVE) : null);
    return new Response(JSON.stringify({ ok: true, porLer: contato.quantosPorLer(lista) }), {
      status: 200,
      headers: { 'Content-Type': 'application/json;charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  /* ══════════════════════════════════════════════════════════════════════════════════════════
   * O CONSULTOR — O CADASTRO, A LISTA E O BOTÃO DE ACTIVAR (25/11/2026)
   *
   * «Vou adicionar lá em danca.padd.com.br um botão que leva até o cadastro e a listagem de
   * consultores. […] E aí um botão de ativar ou desativar e um status para saber se ele está ativo
   * ou não.»
   *
   * TRÊS ROTAS, E NENHUMA DELAS É PÚBLICA. Não estão na lista `publicoPermitido` — que é um
   * permitir, e não um proibir —, e por isso o endereço público responde **404** a todas. É a
   * mesma parede que fecha `/financeiro` e `/api/escolas`, e é a direcção certa: um 401 diria a
   * quem tentasse que ali há uma porta, e qual é.
   *
   * O QUE ESTAS ROTAS AINDA **NÃO** FAZEM, e é de propósito: não geram token, não abrem link, não
   * criam escola. O cadastro é F1 do plano (`PLANO-DO-CONSULTOR.md` §11), e um consultor registado
   * aqui **não tem acesso a nada** — o acesso nasce em F2, e a atribuição de uma escola em F3.
   * Separar as fases é o que permite pôr isto no ar sem abrir a porta que ainda não tem prova.
   * ══════════════════════════════════════════════════════════════════════════════════════════ */

  // A PÁGINA. Uma leitura de KV, e a lista inteira de uma vez — são poucos, e uma chave só.
  if (url.pathname === '/consultores') {
    const lido = await consultoresDaCasa.ler(env);
    /* SE A LEITURA FALHOU, A PÁGINA DIZ ISSO, e não «nenhum consultor». A diferença é a diferença
     * entre uma decisão e um acidente: quem lesse «nenhum consultor» cadastraria o primeiro outra
     * vez, e o registo ficaria com dois. É a mesma regra do `lerLista` estrito do `bastidores.js`. */
    if (!lido.ok) {
      return painel.resposta(painel.paginaSemToken(
        'não foi possível ler o registo de consultores: ' + (lido.erro || 'motivo não declarado')
        + ' — nada foi mostrado para não o fazer decidir sobre um registo que não leu'), 503);
    }
    /* O LIVRO DE CADA UM (25/11/2026 — F4). A página precisa do devido, do recebido e do saldo de
     * cada consultor, e isso são DUAS leituras por linha: as visitas e os recebimentos. São poucos
     * consultores, e a página é aberta raramente — mas se uma leitura falhar o painel NÃO diz «não
     * deve nada»: diz que não conseguiu ler, e é a diferença entre uma decisão e um acidente.
     *
     * As leituras correm em paralelo: são independentes, e uma página que espera N vezes por N
     * consultores soma latências que não se somam. */
    const livros = await Promise.all(lido.lista.map(async (c) => {
      const l = await consultoresDaCasa.livroDoConsultor(env, c.id);
      return { id: c.id, ok: l.ok, resumo: l.resumo, erro: l.erro || null };
    }));
    const porId = {};
    for (const l of livros) porId[l.id] = l;
    return painel.resposta(painel.paginaDosConsultores({
      consultores: lido.lista,
      livros: porId,
      moeda: (comercial.catalogoDaPagina() || {}).moeda_simbolo,
    }));
  }

  // CADASTRAR — valida, recusa documento repetido, e grava. O consultor nasce inactivo.
  if (url.pathname === '/api/consultores' && request.method === 'POST') {
    let corpo = {};
    try { corpo = await request.json(); } catch (erro) { corpo = {}; }
    const criado = await consultoresDaCasa.criar(env, corpo);
    if (!criado.ok) {
      return responderJson({ ok: false, erro: criado.erro, erros: criado.erros || undefined }, criado.status || 400);
    }
    /* O QUE SAI DA LISTA DIZ-SE (o tecto de duzentos). Um limite que apaga em silêncio é uma
     * mentira por omissão, e quem acabou de cadastrar o duzentos e um tem de o saber agora. */
    return responderJson({
      ok: true,
      consultor: criado.registo,
      retirados: criado.retirados || 0,
    }, 201);
  }

  // ACTIVAR / DESACTIVAR — o gesto que abre e fecha a porta.
  if (url.pathname === '/api/consultores/estado' && request.method === 'POST') {
    let corpo = {};
    try { corpo = await request.json(); } catch (erro) { corpo = {}; }
    /* O `ativo` chega como booleano do `data-para` da página; uma string `"true"` de um pedido
     * escrito à mão também é aceite — o que NÃO se aceita é a ausência dele, que activaria por
     * omissão. Activar por omissão é a pior falha possível nesta rota. */
    if (corpo.ativo === undefined || corpo.ativo === null) {
      return responderJson({ ok: false, erro: 'falta dizer se é para activar ou desactivar' }, 400);
    }
    const ativo = corpo.ativo === true || corpo.ativo === 'true' || corpo.ativo === 1;
    const mudado = await consultoresDaCasa.mudarEstado(env, { id: corpo.id, ativo, motivo: corpo.motivo });
    if (!mudado.ok) return responderJson({ ok: false, erro: mudado.erro }, mudado.status || 400);
    /* O ENDEREÇO VAI NA RESPOSTA DO «ACTIVAR», e é a única vez que ele existe: o KV guarda o hash.
     * Devolvê-lo aqui evita o gesto a mais que de outro modo seria obrigatório («activar» e logo
     * «novo endereço»), e a página mostra-o numa caixa que diz que aparece uma vez só. */
    return responderJson({
      ok: true,
      mudou: mudado.mudou,
      consultor: { id: mudado.registo.id, nome: mudado.registo.nome, ativo: mudado.registo.ativo },
      acesso: mudado.token ? { url: urlDaPaginaPublica(env) + '/consultor/' + mudado.token, umaVez: true } : undefined,
    });
  }

  /* TROCAR O ENDEREÇO DE UM CONSULTOR ACTIVO — o gesto de quem perdeu o link. O anterior deixa de
   * valer no mesmo instante: a fechadura é trocada, e não duplicada. */
  if (url.pathname === '/api/consultores/acesso' && request.method === 'POST') {
    let corpo = {};
    try { corpo = await request.json(); } catch (erro) { corpo = {}; }
    const trocado = await consultoresDaCasa.novoAcesso(env, { id: corpo.id });
    if (!trocado.ok) return responderJson({ ok: false, erro: trocado.erro }, trocado.status || 400);
    return responderJson({
      ok: true,
      consultor: { id: trocado.registo.id, nome: trocado.registo.nome, ativo: trocado.registo.ativo },
      acesso: { url: urlDaPaginaPublica(env) + '/consultor/' + trocado.token, umaVez: true },
    });
  }

  /* O LIVRO DOS R$ 10 — «Marcar recebido» (25/11/2026 — F4).
   *
   * É um LIVRO e não uma cobrança: o sistema não tem como receber. O que ele guarda é o elo do que
   * foi recebido, com data e nota, e deriva o que é devido das visitas que deram escola. Um
   * recebimento não se apaga — um engano corrige-se com um elo novo, como tudo nesta casa.
   *
   * A ROTA NÃO PERTENCE AO PÚBLICO, como as outras dos consultores: não está em `publicoPermitido`,
   * e por isso o endereço da escola responde 404. */
  if (url.pathname === '/api/consultores/receber' && request.method === 'POST') {
    let corpo = {};
    try { corpo = await request.json(); } catch (erro) { corpo = {}; }
    /* O VALOR CHEGA EM CENTAVOS, e o painel converte antes de enviar: somar `R$ 69,90` a partir de
     * uma cadeia é a conta que dá 69,90000000000001. Um valor em reais com vírgula é aceite e
     * convertido — pedir centavos a quem lê «10,00» no ecrã seria uma armadilha. */
    let centavos = corpo.centavos;
    if (centavos === undefined && corpo.valor !== undefined) {
      centavos = Math.round(Number(String(corpo.valor).replace(/\./g, '').replace(',', '.')) * 100);
    }
    const recebido = await consultoresDaCasa.marcarRecebido(env, corpo.id, centavos, corpo.nota);
    if (!recebido.ok) {
      return responderJson({
        ok: false, erro: recebido.erro,
        ...(recebido.saldoCentavos === undefined ? {} : { saldoCentavos: recebido.saldoCentavos }),
      }, recebido.status || 400);
    }
    return responderJson({
      ok: true,
      elo: recebido.elo,
      devidoCentavos: recebido.resumo.devidoCentavos,
      recebidoCentavos: recebido.resumo.recebidoCentavos,
      saldoCentavos: recebido.resumo.saldoCentavos,
    });
  }

  // A LISTA DOS PROFESSORES — a terceira, e a que atende «um professor, várias escolas».
  if (url.pathname === '/professores') {
    const token = env && env.GITHUB_TOKEN;
    if (!token) return painel.resposta(painel.paginaSemToken(), 500);
    try {
      // UMA leitura do acervo, e dele saem as duas partes: a lista de professores (que o índice
      // deriva das escolas e dos ciclos) e as escolas, para saber quais estão vivas.
      const acervo = await acervoDoIndice({ token, env });
      /* AS FICHAS DA PESSOA VÊM DO KV (23/11/2026). O índice não as pode guardar (o
       * `check-indices` proíbe e-mail e telefone lá), e é nelas que estão o documento e os
       * contactos que a página passou a mostrar. Um `get` por professor, em paralelo — nunca um
       * `list`, que é a operação limitada por dia. */
      const contatos = await fichasDosProfessores(env, acervo.professores);
      return painel.resposta(painel.paginaDosProfessores({
        professores: acervo.professores || [],
        escolas: acervo.escolas || [],
        contatos,
        // A ORDEM VEM DA URL, e a página valida-a contra a lista do que conhece. Um `?ordem=`
        // desconhecido cai na ordem padrão em vez de dar 400: a URL é um pedido de arrumação,
        // não um contrato.
        ordem: url.searchParams.get('ordem'),
        /* A MORADA DAS ESCOLAS DESTA CASA (08/12/2026) — ver `baseDasEscolas`. Sem isto a lista
         * das vivas ligava a `<escola>.padd.com.br`, que só existe na produção. */
        base: painel.baseDasEscolas(env),
      }));
    } catch (err) {
      return painel.resposta(painel.paginaSemToken(
        'não foi possível ler o índice: ' + ((err && err.message) || String(err))), 500);
    }
  }

  // AS DUAS LISTAS — «só as apagadas» e «só as vivas». A mesma leitura (uma requisição), o
  // mesmo recorte; quem filtra é a apresentação, porque o índice é a memória inteira e a lista é
  // escolha.
  /* O COFRE — a chave mestra, atrás da senha (15/11/2026).
   *
   * PORQUE É `POST`: a chave é a coisa mais sensível que este sistema tem — abre as anamneses de
   * todas as escolas. Um `GET /api/cofre?senha=…` deixaria a senha no histórico do navegador, nos
   * logs do Cloudflare e em qualquer `Referer`. No corpo, e com `Cache-Control: no-store`, a chave
   * existe uma vez, na resposta a um pedido que não se repete sozinho.
   *
   * A SENHA É A DA RAIZ (`SENHA_RAIZ`), e não um segredo novo: é a mesma pessoa que cria e expurga
   * escolas, e uma segunda senha para o mesmo privilégio seria mais uma coisa a perder.
   *
   * A COMPARAÇÃO É EM TEMPO CONSTANTE. Não porque um `===` de 20 caracteres seja atacável na
   * prática a 100.000 pedidos/dia, mas porque a diferença de custo é nenhuma e o hábito é o que
   * impede o próximo sítio de comparar segredos com `===` e achar que está bem.
   *
   * SEM MESTRA CONFIGURADA, DIZ-SE ISSO — e não se inventa uma chave. Um cofre que devolvesse uma
   * chave derivada do nada daria às escolas chaves que ninguém consegue reproduzir.
   */
  if (url.pathname === '/api/cofre' && request.method === 'POST') {
    let corpo = {};
    try { corpo = await request.json(); } catch { corpo = {}; }
    const senha = String((corpo && corpo.senha) || '');
    const esperada = String((env && env.SENHA_RAIZ) || '');
    if (!esperada) {
      return new Response(JSON.stringify({ ok: false, erro: 'a raiz não tem senha configurada' }), {
        status: 500, headers: { 'Content-Type': 'application/json;charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
    if (!senha || !mesmoSegredo(senha, esperada)) {
      /* A MESMA RESPOSTA para senha errada e senha vazia: distinguir as duas diria a quem tenta que
       * existe uma senha que quase acertou. */
      return new Response(JSON.stringify({ ok: false, erro: 'senha da raiz não reconhecida' }), {
        status: 401, headers: { 'Content-Type': 'application/json;charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
    const mestra = String((env && env.SENHA_MESTRA) || '').trim();
    if (!mestra) {
      return new Response(JSON.stringify({
        ok: false,
        erro: 'este Worker não tem a chave mestra (SENHA_MESTRA) — configure-a antes de a querer ver',
      }), {
        status: 503, headers: { 'Content-Type': 'application/json;charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
    return new Response(JSON.stringify({
      ok: true, chave: mestra,
      /* A IMPRESSÃO DIGITAL vai junto: é o que se pode comparar num relatório sem mostrar a chave. */
      impressao: mestra.slice(0, 8),
      /* E O QUE ELA ABRE, dito na resposta — a tela não é o único consumidor desta rota. */
      abre: 'todas as escolas: a chave de cada uma é derivada desta',
    }), {
      status: 200, headers: { 'Content-Type': 'application/json;charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  /* ═══ OS ENDEREÇOS AUTORIZADOS — a página que só ela vê (11/12/2026) ═══════════════════════
   *
   * «A lista de IPs é gerida no painel da raiz, com CRUD completo.» A página é estática na forma e
   * viva no dado: as escolas vêm do índice (o mesmo que a lista das vivas lê) e a lista de cada
   * uma vem do KV, uma leitura por escola — o mesmo preço que a coluna do estado comercial já
   * paga naquela outra página.
   *
   * O QUE A PÁGINA NÃO FAZ: escrever. Os dois gestos são `POST`, e estão abaixo, separados por
   * método como o resto deste ficheiro. Uma `GET` que gravasse seria uma página que muda o sistema
   * ao ser aberta.
   *
   * E ELA NÃO É DA ESCOLA: nenhum caminho aqui é servido pelo Worker de uma escola, e nenhuma
   * escola tem este endereço no menu. `data-dono` na coluna da raiz é a segunda barreira, não a
   * primeira — a primeira é a senha, que o `autorizado()` acima já exigiu.
   */
  if (url.pathname === '/enderecos' && request.method === 'GET') {
    const token = env && env.GITHUB_TOKEN;
    if (!token) return painel.resposta(painel.paginaSemToken(), 500);
    try {
      const [escolasDoAcervo] = await escolasDoIndice({ token, env });
      const kv = env && env.PADD_KV;
      const escolas = [];
      for (const e of escolasDoAcervo) {
        if (!e || e.expurgada || !e.slug) continue;
        const lido = await acessosDaRede.lerIps(kv, e.slug);
        const linhas = Array.isArray(lido.lista) ? lido.lista : [];
        escolas.push({
          slug: String(e.slug),
          nome: String(e.nome || e.slug),
          leu: lido.ok,
          /* SÓ AS `casa` ENTRAM NA TABELA. As de aparelho vão contadas, e a página diz o que
           * elas não fazem: abrem o relatório de quem recebeu o link, e não a escola. */
          casas: linhas.filter((l) => l && l.tipo === 'casa'),
          aparelhos: linhas.filter((l) => l && l.tipo !== 'casa').length,
        });
      }
      return painel.resposta(painel.paginaDosEnderecos({
        escolas,
        feito: url.searchParams.get('feito'),
        /* O ENDEREÇO DE QUEM ESTÁ A ABRIR ESTA PÁGINA (11/12/2026). É o mesmo que o portão
         * consulta, lido no mesmo sítio — e é a resposta ao caso em que a escola se fechou a si
         * própria: a página diz qual é o endereço de agora, e autoriza-o num botão. */
        meuEndereco: redeDoPedido(request).ip,
      }));
    } catch (err) {
      return painel.resposta(painel.paginaSemToken(
        'não foi possível ler o índice: ' + ((err && err.message) || String(err))), 500);
    }
  }

  /* OS DOIS GESTOS DA LISTA — acrescentar e remover. `POST` porque escrevem, e `303` de volta para
   * a página: um formulário que gravasse e ficasse no `POST` recarregava-se ao «atualizar» e
   * repetia a escrita.
   *
   * O DESFECHO VIAJA COMO CÓDIGO (`?feito=autorizada`), e nunca como texto: uma frase escrita na
   * URL é uma página que escreve o que o pedido mandar. A página traduz o código — e um código que
   * ela não conhece não diz nada. */
  if ((url.pathname === '/api/enderecos' || url.pathname === '/api/enderecos/remover')
      && request.method === 'POST') {
    let corpo = new URLSearchParams();
    try {
      const tipo = String(request.headers.get('content-type') || '');
      if (tipo.indexOf('application/json') !== -1) {
        const dados = await request.json();
        corpo = new URLSearchParams(Object.entries(dados || {}).map(([k, v]) => [k, String(v == null ? '' : v)]));
      } else {
        corpo = new URLSearchParams(await request.text());
      }
    } catch (erro) { corpo = new URLSearchParams(); }

    const slug = String(corpo.get('escola') || '').trim().toLowerCase();
    const rede = String(corpo.get('rede') || '').trim();
    const remover = url.pathname === '/api/enderecos/remover';
    let codigo;
    if (!slug) codigo = 'sem-escola';
    else if (!rede) codigo = 'sem-endereco';
    else {
      const feito = remover
        ? await acessosDaRede.removerCasa({ kv: env && env.PADD_KV, escola: slug, ip: rede })
        : await acessosDaRede.autorizarCasa({
            kv: env && env.PADD_KV, escola: slug, ip: rede, origem: 'painel',
          });
      /* OS TRÊS DESFECHOS DO «REMOVER», e os dois do «autorizar». `mudou === false` com `ok:false`
       * é o «não estava lá» — a única recusa que a pessoa resolve sozinha, e por isso a única que
       * merece uma frase diferente de «não foi possível gravar». */
      if (feito.ok) codigo = remover ? 'removida' : (feito.mudou ? 'autorizada' : 'ja-estava');
      else codigo = (remover && feito.mudou === false) ? 'nao-estava' : 'nao-gravou';
    }
    return new Response(null, {
      status: 303,
      headers: { Location: '/enderecos?feito=' + encodeURIComponent(codigo), 'Cache-Control': 'no-store' },
    });
  }

  /* «AUTORIZAR ESTE ENDEREÇO» — o endereço vem do PEDIDO, e nunca do corpo (11/12/2026).
   *
   * «Como é que eu ajusto isso?» — foi a pergunta dela, com a escola fechada para os dois
   * aparelhos. A resposta tem de ser um gesto, e não uma transcrição de IP: um campo onde se
   * escreve um endereço à mão, sem a página dizer qual é o de quem escreve, é um campo onde se
   * erra sem se saber. Aqui o formulário manda só a ESCOLA, e o endereço é lido do pedido.
   *
   * E UMA COISA QUE ESTA ROTA NÃO FAZ: aceitar um endereço do corpo. Se aceitasse, quem tivesse
   * a senha da raiz poderia autorar qualquer rede — e, pior, um corpo forjado por um cliente
   * qualquer abriria a escola a quem o pedisse. A diferença é a mesma do `redeDoPedido` no link
   * do aluno: o IP é um facto do pedido, não uma afirmação de quem o manda. */
  if (url.pathname === '/api/enderecos/este' && request.method === 'POST') {
    let corpo = new URLSearchParams();
    try {
      const tipo = String(request.headers.get('content-type') || '');
      if (tipo.indexOf('application/json') !== -1) {
        const dados = await request.json();
        corpo = new URLSearchParams(Object.entries(dados || {}).map(([k, v]) => [k, String(v == null ? '' : v)]));
      } else {
        corpo = new URLSearchParams(await request.text());
      }
    } catch (erro) { corpo = new URLSearchParams(); }

    const slug = String(corpo.get('escola') || '').trim().toLowerCase();
    const este = redeDoPedido(request);
    let codigo;
    if (!slug) codigo = 'sem-escola';
    else if (!este.ip) codigo = 'sem-endereco';
    else {
      const feito = await acessosDaRede.autorizarCasa({
        kv: env && env.PADD_KV, escola: slug, ip: este.ip, origem: 'painel',
        asn: este.asn, pais: este.pais,
      });
      codigo = feito.ok ? (feito.mudou ? 'autorizada' : 'ja-estava') : 'nao-gravou';
    }
    return new Response(null, {
      status: 303,
      headers: { Location: '/enderecos?feito=' + encodeURIComponent(codigo), 'Cache-Control': 'no-store' },
    });
  }

  if (url.pathname === '/escolas-apagadas' || url.pathname === '/escolas-vivas') {
    const token = env && env.GITHUB_TOKEN;
    if (!token) return painel.resposta(painel.paginaSemToken(), 500);
    const apagadas = url.pathname === '/escolas-apagadas';
    try {
      // UMA leitura serve às duas coisas: a lista de escolas e o mapa slug→nome que ela usa para
      // mostrar a PESSOA em vez da pasta. `escolasDoIndice` já lê o acervo inteiro — pedir os
      // professores à parte seria uma segunda requisição para um dado que veio junto.
      /* AS VIVAS LEVAM O ESTADO COMERCIAL; AS APAGADAS LEVAM-NO SÓ PARA UMA COISA (16/11/2026).
       *
       * Uma escola expurgada não tem estado comercial — mas pode estar a ser RECRIADA, e nessa
       * janela o registo comercial é o único sítio que sabe disso (o elo só ganha `recriacao[]`
       * quando o CI corre). Uma leitura por linha apagada, para responder a UMA pergunta: «esta
       * linha já deixou de ser uma escola apagada?». É o preço da janela, e é o mesmo que a lista
       * das vivas já paga por linha.
       *
       * O CATÁLOGO VAI JUNTO: a coluna «Recriar» abre uma confirmação com o plano, e a lista de
       * planos é a do catálogo — a mesma que a página da criação mostra. Uma segunda lista de
       * preços seria uma segunda lista a divergir no dia em que o preço mudasse. */
      if (apagadas) {
        /* O `env` VAI JUNTO (08/12/2026). Sem ele, `doGitHub` cai nos valores por omissão — o
         * repositório da LEAF — e a lista das apagadas lia o acervo de outra casa. Foi a mesma
         * família de erro que o `GITHUB_REPO` escrito à mão: a página abria, os números vinham, e
         * vinham do ambiente errado. */
        const [todas, professores] = await escolasDoIndice({ token, env });
        /* O LIVRO LIDO UMA VEZ, e não uma por linha (27/11/2026). A chave é global
         * (`financeiro/mensalidades`), e a dívida de cada escola sai dela — uma leitura para a
         * lista inteira, como já se faz no financeiro. Sem KV, o livro é vazio e ninguém fica
         * travado: uma trava que dispara por falta de leitura seria pior do que a dívida que ela
         * quer apanhar. */
        const livro = await mensalidades.lerLivro(env && env.PADD_KV);
        const escolas = [];
        for (const e of todas) {
          const c = await lerComercial(env && env.PADD_KV, e.slug);
          if (reconstruindo({ comercial: c, expurgada_em: e.expurgada_em })) continue;
          /* O PLANO ANTERIOR, e só ele: é o que a confirmação pré-selecciona, para a recriação
           * nascer com o mesmo plano — e o valor que a chave Pix vai pedir. O resto do registo
           * comercial (histórico, pagamentos, datas) não serve a esta lista e não viaja para o
           * HTML: a página de uma escola apagada não tem nada a habilitar. */
          escolas.push(Object.assign({}, e, {
            planoAnterior: (c && c.plano)
              ? { id: String(c.plano), nome: c.planoNome || null, valor: c.valor || null }
              : null,
            /* A DÍVIDA DE CADA UMA, para o botão «Recriar» poder recusar-se (27/11/2026). «Eu nem
             * posso acionar o botão se ela tiver dívida.» O contrato chega aqui como a lista o lê —
             * numa escola expurgada é o esboço sem `criadoEm`, e é essa a verdade: sem contrato não
             * há meses a cobrar, e as únicas linhas são as que estão no livro. */
            divida: mensalidades.dividaDaSituacao(mensalidades.situacaoDaEscola({
              escola: e.slug, contrato: c, livro, ate: e.expurgada_em || null,
            })),
          }));
        }
        const ordem = url.searchParams.get('ordem');
        return painel.resposta(painel.paginaDasApagadas({
          escolas, ordem, professores, catalogo: comercial.catalogoDaPagina(),
          base: painel.baseDasEscolas(env),
        }));
      }
      const [escolas, professores] = await escolasDoIndiceComComercial({ token, kv: env && env.PADD_KV, env });
      const ordem = url.searchParams.get('ordem');
      return painel.resposta(painel.paginaDasVivas({
        escolas, ordem, professores, base: painel.baseDasEscolas(env),
      }));
    } catch (err) {
      return painel.resposta(painel.paginaSemToken(
        'não foi possível ler o índice: ' + ((err && err.message) || String(err))), 500);
    }
  }

  const mRegistro = /^\/escolas-apagadas\/([a-z0-9-]+)$/.exec(url.pathname);
  if (mRegistro) {
    const token = env && env.GITHUB_TOKEN;
    if (!token) return painel.resposta(painel.paginaSemToken(), 500);
    const slug = mRegistro[1];
    try {
      const indice = await eloDaEscola({ token, slug, env });
      // SEM ELO, SEM REGISTO. Uma página de «registo» para uma escola que nunca existiu é pior
      // do que um 404 — e o 404 custa UMA requisição, não a construção do acervo inteiro.
      if (!indice) return painel.resposta(painel.paginaDasApagadas({ escolas: [] }), 404);
      return painel.resposta(painel.paginaDoRegistro({ slug, indice }));
    } catch (err) {
      return painel.resposta(painel.paginaSemToken(
        'não foi possível ler o registo de ' + slug + ': ' + ((err && err.message) || String(err))), 500);
    }
  }

  // O gatilho MANUAL do expurgo — a mesma função do Cron, mas chamável agora, atrás da
  // senha. Serve para testar sem esperar o Cron e para auditar: o que o Cron apagaria é
  // exatamente o que esta rota devolve.
  if (url.pathname === '/api/expurgar' && request.method === 'POST') {
    if (!env || !env.CLOUDFLARE_API_TOKEN) {
      return new Response(JSON.stringify({ ok: false, erro: 'CLOUDFLARE_API_TOKEN ausente no Worker' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json;charset=utf-8' },
      });
    }
    try {
      const relatorio = await expurgar(env);
      return new Response(JSON.stringify({ ok: true, ...relatorio }), {
        status: 200,
        headers: { 'Content-Type': 'application/json;charset=utf-8' },
      });
    } catch (err) {
      return new Response(JSON.stringify({ ok: false, erro: (err && err.message) || String(err) }), {
        status: 500,
        headers: { 'Content-Type': 'application/json;charset=utf-8' },
      });
    }
  }

  // OS PROFESSORES que já existem — o que impede duas pessoas de caírem na mesma pasta.
  // A lista sai do repositório (os diretórios `professores/<slug>/`), porque é lá que o nome
  // vira identidade: `professores/<slug>/` guarda o pacote, os cadernos e as âncoras, e é o
  // diretório que o PO e o plano usam. Duas pessoas com o mesmo slug — ou dois nomes que
  // produzem o mesmo slug — passam a ser uma só no registro.
  if (url.pathname === '/api/professores' && request.method === 'GET') {
    const token = env && env.GITHUB_TOKEN;
    if (!token) return responderJson({ ok: false, erro: 'GITHUB_TOKEN ausente no Worker' }, 500);
    try {
      // PELO ÍNDICE — a lista de professores era a varredura mais cara da raiz: a árvore inteira
      // mais uma leitura do inventário de cada escola do professor, a cada abertura da página.
      const r = await listarProfessoresPeloIndice({
        token, ...doGitHub(env), ref: REF,
        kv: env && env.PADD_KV,
        reconstruir: url.searchParams.get('reconstruir') === '1',
      });
      return responderJson({
        ok: true,
        fonte: r.doIndice ? (r.doCache ? 'indice-cache' : 'indice') : 'arvore',
        custo: r.custo,
        professores: r.professores,
      });
    } catch (err) {
      return responderJson({ ok: false, erro: (err && err.message) || String(err) }, 500);
    }
  }

  // A LISTA de escolas — what the «Apagar escola» button shows before anything is deleted.
  // Sai do repositório (os `wrangler.<slug>.jsonc`), que é o mesmo registro que o expurgo
  // edita: uma só definição de «escola», a que sobrevive ao expurgo como elo no índice.
  //
  // PELO ÍNDICE, E SÓ PELA ÁRVORE SE ELE NÃO HOUVER (20/10/2026). A página da raiz pede esta
  // lista a cada abertura; a varredura custava uma leitura da árvore do repositório por pedido.
  // O índice responde com uma leitura do KV — e é derivado, portanto perdê-lo custa uma
  // reconstrução, não um dado.
  // O DIAGNÓSTICO DO ENDEREÇO PRÓPRIO (14/11/2026) — «a próxima escola vai nascer com
  // `<escola>.padd.com.br`?», respondido ANTES de a criar. É leitura pura (dois pedidos à
  // Cloudflare, sem escrita), e existe porque o endereço falha em silêncio: o provisionamento não
  // lança por causa dele, e a resposta só diz «PENDENTE» depois de a escola existir. Sem isto,
  // descobrir que o token perdeu o `Zone → DNS → Edit` custa uma escola criada com o endereço
  // errado — foi o que aconteceu à `breu` em 13/11/2026.
  if (url.pathname === '/api/dominio' && request.method === 'GET') {
    try {
      const relatorio = await dominioDaEscola.diagnosticar({
        token: env && env.CLOUDFLARE_API_TOKEN,
        zona: env && env.ZONA_ESCOLAS,
      });
      /* NA CASA ONDE A ESCOLA NÃO TEM ENDEREÇO PRÓPRIO, A PERGUNTA NÃO SE APLICA (08/12/2026).
       *
       * Este diagnóstico pergunta «a próxima escola nasce com `<escola>.padd.com.br`?». Na leaf e
       * no beta a resposta é «não, e é assim que deve ser»: a escola vive num segmento de caminho
       * (`…/<escola>/`) e a conta não tem zona nenhuma. Sem esta ressalva a rota respondia **503**
       * com «a zona «padd.com.br» não está nesta conta» — que é verdade e lê-se como defeito, e
       * mandaria alguém procurar permissões para uma zona que ali não deve existir.
       *
       * É a MESMA distinção do `desfechoDoEnderecoParaOElo`, e pela mesma razão: «não se aplica» e
       * «falhou» não podem ter a mesma cara. Quem decide é a mesma função que compõe a ligação da
       * escola — a casa em que se está —, e não uma segunda opinião. */
      const base = painel.baseDasEscolas(env);
      if (base !== null) {
        return responderJson(Object.assign({}, relatorio, {
          ok: true,
          endereco: 'caminho',
          base,
          proxima_escola: 'Nesta casa a escola não tem endereço próprio: ela abre em '
            + base + '/<escola>/. Não há zona a gerir, e não há nada a acrescentar ao token.',
        }), 200);
      }
      return responderJson(Object.assign({}, relatorio, {
        endereco: 'proprio',
        proxima_escola: relatorio.proxima_escola
          || (relatorio.ok
            ? 'A próxima escola nasce com «<escola>.padd.com.br».'
            : 'A próxima escola nasce SEM endereço próprio — ver a dica abaixo.'),
      }), relatorio.ok ? 200 : 503);
    } catch (err) {
      return responderJson({ ok: false, erro: (err && err.message) || String(err) }, 500);
    }
  }

  /* A PÁGINA — o que ela precisa de saber para se desenhar, e nada mais (25/11/2026).
   *
   * Existe nos DOIS endereços, e de propósito: a mesma página corre nos dois, e a lista de
   * habilidades tem de lá estar nos dois. O que muda é o `modo` — e o modo do público vai na
   * resposta da rota pública (que responde sem senha, e por isso NÃO diz nada sobre escolas).
   * Aqui, do lado do painel, ela pode dizer tudo o que a página do painel usa. */
  /**
   * A HABILITAÇÃO, POR ESCOLA — o botão das «vivas» (25/11/2026).
   *
   * «Basta que eu acesse no meu ambiente […] o botão, a página das escolas vivas. E ali eu
   * habilito […] e também vai ter o botão de desabilitar.» É exactamente isso: uma rota, dois
   * sentidos, e a decisão sempre dela.
   *
   * A SENHA É A DA RAIZ, e não um segredo novo: quem chega aqui já passou pelo portão do Worker
   * `danca`, e este pedido vem da mesma sessão. É a mesma pessoa que cria e que expurga.
   *
   * O QUE GRAVA É UM ELO, e não uma sobrescrita (`gravarComercial`): o histórico diz quando a
   * escola esteve suspensa e por quanto foi habilitada. Uma escola desabilitada continua a
   * responder às leituras e recusa as escritas — a regra vive em `producao.js`, e o porquê está
   * lá escrito.
   */
  if (url.pathname === '/api/escola/comercial' && request.method === 'POST') {
    let corpo = {};
    try { corpo = await request.json(); } catch { corpo = {}; }
    /* SEM SEGUNDA SENHA, e é decisão: quem chega aqui já passou pelo portão da raiz — este
     * caminho não está na lista do público, e o `autorizado` correu no topo do `fetch`. O Cofre
     * pede a senha outra vez porque o que ele mostra é a chave de TODAS as escolas; habilitar uma
     * escola é uma decisão, não um segredo. Uma segunda pergunta por clique tornar-se-ia um
     * clique a mais que se aprende a dar sem ler. */
    const slug = String(corpo.escola || '').trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
      return responderJson({ ok: false, erro: 'informe a escola' }, 400);
    }
    const estado = String(corpo.estado || '').trim();
    if (ESTADOS_COMERCIAL.indexOf(estado) === -1) {
      return responderJson({ ok: false, erro: 'estado inválido: use ' + ESTADOS_COMERCIAL.join(', ') }, 400);
    }
    if (!(env && env.PADD_KV)) {
      return responderJson({ ok: false, erro: 'PADD_KV ausente na raiz — sem ele não há estado comercial' }, 500);
    }
    const gravado = await gravarComercial(env.PADD_KV, slug, {
      estado,
      nota: String(corpo.nota || '').trim() || null,
      // O VALOR, quando ela o declara ao habilitar. É o que fica no elo: «habilitada em tal dia,
      // por R$ 99,90». Sem ele o elo diz que houve pagamento e não quanto — e a conta do mês
      // seguinte não se fecha.
      valorCentavos: Number.isFinite(Number(corpo.valorCentavos)) ? Number(corpo.valorCentavos) : undefined,
      valor: typeof corpo.valor === 'string' ? corpo.valor : undefined,
    }, 'proprietario');
    if (!gravado.ok) return responderJson({ ok: false, erro: gravado.erro }, 500);
    return new Response(JSON.stringify({
      ok: true,
      escola: slug,
      estado: gravado.comercial.estado,
      comercial: gravado.comercial,
    }), { status: 200, headers: { 'Content-Type': 'application/json;charset=utf-8', 'Cache-Control': 'no-store' } });
  }

  /* =====================================================================================
   * A ENTREGA DA ESCOLA EM CONSULTORIA — o clique que faz o mês começar (25/11/2026).
   *
   * «Eu vou deixar para a escola esse ambiente configurado com o nome dela, disponível para ela usar
   * por um mês.» O mês começa AQUI, e não na criação: o tempo da consultoria não pode comer o prazo
   * da escola, senão a escola recebe um ambiente com dois dias de validade e não entende porquê.
   *
   * `entregueEm` É UM FACTO ÚNICO. Não se recalcula, não se reinicia ao «Habilitar», e uma segunda
   * entrega não o move — é ele que a auditoria lê para saber quando a promessa foi feita.
   * `terminaEm` é gravado UMA VEZ, e não derivado de «agora»: um valor calculado a cada leitura
   * mudaria com o relógio e faria a data mentir.
   *
   * A CONTA DO MÊS É A DO CALENDÁRIO LOCAL (`fuso.fimDeUmMes`): o último instante do dia local,
   * guardado em UTC. Cortar os dígitos do ISO — o defeito que o `fuso.js` já pagou — daria um
   * vencimento às 21:00 do dia anterior, e a escola perderia um dia sem ninguém entender.
   * ===================================================================================== */

  if (url.pathname === '/api/escola/consultoria' && request.method === 'POST') {
    let corpo = {};
    try { corpo = await request.json(); } catch { corpo = {}; }
    const slug = String(corpo.escola || '').trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
      return responderJson({ ok: false, erro: 'informe a escola' }, 400);
    }
    if (!(env && env.PADD_KV)) {
      return responderJson({ ok: false, erro: 'PADD_KV ausente na raiz' }, 500);
    }
    let contrato = null;
    try { contrato = await lerComercial(env.PADD_KV, slug); } catch (erro) { contrato = null; }
    if (!contrato || !contrato.plano) {
      return responderJson({ ok: false, erro: 'escola desconhecida: «' + slug + '» não tem contrato' }, 400);
    }
    const acao = String(corpo.acao || 'entregar').trim().toLowerCase();
    const periodo = comercial.periodoDaConsultoria(contrato);
    const agora = new Date().toISOString();

    if (acao === 'entregar') {
      /* UMA ENTREGA, UMA VEZ. Entregar de novo não reinicia o mês — reiniciá-lo seria exactamente
       * a renovação que ela proibiu. A saída para «mais um mês» é a prorrogação, abaixo, que é um
       * acto declarado e não um segundo «entregar». */
      if (periodo && periodo.entregueEm) {
        return responderJson({
          ok: false,
          erro: 'esta escola já foi entregue em ' + fuso.quandoLocal(periodo.entregueEm)
            + ' e o mês não se reinicia. Para mais tempo, use a prorrogação.',
          periodo,
        }, 409);
      }
      const terminaEm = fuso.fimDeUmMes(agora);
      if (!terminaEm) {
        return responderJson({ ok: false, erro: 'não consegui calcular o fim do mês — nada foi entregue' }, 500);
      }
      const gravado = await gravarComercial(env.PADD_KV, slug, {
        periodoDeConsultoria: {
          entregueEm: agora,
          terminaEm,
          convertidaEm: null,
          prorrogacoes: [],
        },
        nota: 'entregue à escola — o mês da demonstração começa hoje',
      }, 'proprietario');
      if (!gravado.ok) return responderJson({ ok: false, erro: gravado.erro }, 500);
      return responderJson({
        ok: true, acao: 'entregar', escola: slug,
        entregueEm: agora, terminaEm,
        entregueEmTexto: fuso.quandoLocal(agora), terminaEmTexto: fuso.quandoLocal(terminaEm),
      });
    }

    if (acao === 'prorrogar') {
      /* «Se a escola que está em teste disser para mim: me dá mais um mês de teste, eu dou mais um
       * mês.» A prorrogação EXISTE e é um acto dela — mas não é um botão de renovação: conta a
       * partir do fim que já estava marcado (não de hoje), leva motivo, e fica no histórico como elo.
       * É a terceira coisa do §7: «não se renova» continua verdadeiro, e a excepção tem dono. */
      if (!periodo || !periodo.terminaEm) {
        return responderJson({ ok: false, erro: 'esta escola ainda não foi entregue — não há mês a prorrogar' }, 409);
      }
      const base = periodo.terminaEm;
      const novoFim = fuso.fimDeUmMes(base);
      if (!novoFim) {
        return responderJson({ ok: false, erro: 'não consegui calcular o novo fim — nada foi alterado' }, 500);
      }
      const motivo = String(corpo.motivo || '').trim()
        || 'prorrogação pedida pela escola durante a consultoria';
      const prorrogacoes = periodo.prorrogacoes.concat([{
        em: agora, de: base, para: novoFim, motivo, por: 'proprietario',
      }]);
      const gravado = await gravarComercial(env.PADD_KV, slug, {
        periodoDeConsultoria: Object.assign({}, periodo, { terminaEm: novoFim, prorrogacoes }),
        nota: 'demonstração prorrogada: ' + motivo,
      }, 'proprietario');
      if (!gravado.ok) return responderJson({ ok: false, erro: gravado.erro }, 500);
      return responderJson({
        ok: true, acao: 'prorrogar', escola: slug, de: base, terminaEm: novoFim,
        terminaEmTexto: fuso.quandoLocal(novoFim), motivo,
      });
    }

    return responderJson({ ok: false, erro: 'acção desconhecida: use «entregar» ou «prorrogar»' }, 400);
  }

  /* =====================================================================================
   * O FINANCEIRO — o ecrã onde ela põe a chave e concede descontos (25/11/2026).
   *
   * AS TRÊS ROTAS SÓ EXISTEM NO PAINEL. Elas não estão na lista do público, e a lista é uma
   * permissão: o que não está lá responde 404 em `lastro.padd.com.br`. Uma chave Pix publicada
   * numa página aberta é a conta dela à vista; um desconto publicado é a negociação de um cliente
   * à vista de outro.
   * ===================================================================================== */

  if (url.pathname === '/financeiro' && request.method === 'GET') {
    const token = env && env.GITHUB_TOKEN;
    try {
      // AS ESCOLAS VIVAS, pelas mesmas fontes que a lista das vivas usa (`escolasDoIndice` é lido
      // uma vez e serve à tabela e ao `<select>` do desconto) — é o que impede o formulário de
      // oferecer uma escola que já não existe.
      /* O `env` VAI JUNTO, e a falta dele era O DEFEITO desta página (08/12/2026): sem `env`,
       * `doGitHub` cai no repositório por omissão — o da LEAF — e o financeiro da PRODUÇÃO lia o
       * acervo da leaf. Medido: `breu` aparecia VIVA no `danca.padd.com.br` porque é viva no acervo
       * da leaf (expurgada a 27/11 e recriada), enquanto no acervo da produção está expurgada desde
       * 07/12. Duas casas, duas respostas, e a página mostrava a da outra. */
      const [escolas, professores] = token
        ? await escolasDoIndice({ token, env })
        : [[], []];
      void professores;
      const pix = await lerPix(env && env.PADD_KV, env);
      const descontos = await lerDescontos(env && env.PADD_KV);
      const vivas = (escolas || []).filter((e) => !e.expurgada);
      /* O EXTRATO E O CATÁLOGO (16/11/2026). O catálogo vai junto porque o formulário do contrato
       * tem de oferecer os planos e os lotes que EXISTEM — e a fonte deles é o JSON comercial, não
       * uma lista copiada para a página.
       *
       * O EXTRATO LEVA A LISTA INTEIRA, E O `<select>` DO DESCONTO NÃO (23/11/2026, à tarde): a
       * conta de uma escola expurgada é história e tem de aparecer; um desconto para uma escola que
       * já não existe não é uma oferta, é um erro à espera de ser cometido. Duas listas porque são
       * duas perguntas: «o que entrou?» e «a quem posso conceder?». */
      const { extrato, dados } = await extratoComNomes({ env, escolas: escolas || [] });
      return painel.resposta(painel.paginaFinanceira({
        pix, descontos, escolas: vivas, extrato, dados,
        catalogo: comercial.catalogoDaPagina(),
      }));
    } catch (err) {
      return painel.resposta(painel.paginaSemToken(
        'não foi possível abrir o financeiro: ' + ((err && err.message) || String(err))), 500);
    }
  }

  /* ── O MONITORAMENTO (17/11/2026) ─────────────────────────────────────────────────────────
   *
   * «Eu preciso também de um monitor aqui no danca.padd.com.br, um botão que vai ser monitoramento,
   * e ali eu quero saber cada processo quando ele ocorre, o quanto ele gastou, quanto falta para o
   * teto, qual é a capacidade total.»
   *
   * O QUE ESTA ROTA FAZ, e a ordem importa — cada passo gasta um recurso que ela quer vigiar:
   *
   *   1. lê os runs do GitHub na janela (1 a 5 pedidos, e não um por run);
   *   2. mede os jobs dos runs que a cache ainda não tem, **com tecto**, porque cada medição é um
   *      pedido e o Worker tem 50 subpedidos por invocação no plano gratuito;
   *   3. conta as chaves do KV de cada escola, **com tecto**, porque `list()` é cota;
   *   4. lê o livro das mensalidades e os descontos — a receita do mesmo sítio que o Financeiro;
   *   5. devolve o retrato.
   *
   * A CACHE É O QUE TORNA ISTO SUSTENTÁVEL. Sem ela, abrir o painel custaria dezenas de pedidos e
   * gastaria a cota que ele mede. Com ela, a segunda abertura não custa quase nada.
   */
  if (url.pathname === '/monitoramento' || url.pathname === '/api/monitoramento') {
    const querJson = url.pathname === '/api/monitoramento';
    const token = env && env.GITHUB_TOKEN;
    try {
      const agoraIso = new Date().toISOString();
      const partes = fuso.partesLocais(agoraIso);
      const hoje = partes ? partes.ano + '-' + partes.mes + '-' + partes.dia : agoraIso.slice(0, 10);
      const mes = hoje.slice(0, 7);
      const kv = env && env.PADD_KV;

      /* A CACHE — uma chave, um objecto. `medidos` guarda a conta de cada run já fechado. */
      let cache = {
        medidos: {}, lidoEm: null, chavesEm: null, chaves: {},
        conferencia: null, conferenciaEm: null, facturado: null, facturadoEm: null,
        visibilidade: null, visibilidadeEm: null, janela: null, janelaEm: null,
        analitica: null, analiticaEm: null,
      };
      try {
        const texto = kv && typeof kv.get === 'function' ? await kv.get('monitor/cache') : null;
        if (texto) cache = Object.assign(cache, JSON.parse(texto));
      } catch (erro) { /* cache ilegível vale cache vazia: o painel abre, só mede outra vez */ }

      /* A JANELA É O CICLO, E NÃO UMA JANELA ROLANTE (17/11/2026).
       *
       * A cota do GitHub volta a zero no dia 1 do mês. Medir 30 dias rolantes e comparar com um
       * tecto mensal compara duas coisas que não se somam — foi o que fez o painel dizer 3.623 min
       * de uma cota em que a fatura dizia 1.930 (de 1 a 17 de Novembro). A janela passa a começar
       * no dia 1, que é onde a fatura começa.
       *
       * E é a JANELA INTEIRA, não uma amostra: o tecto de 5 páginas lia 500 das 2.810 execuções do
       * mês e apresentava 500 como total.
       *
       * O FILTRO PASSA A IR NO PEDIDO (25/11/2026). Antes lia-se a lista de execuções página a
       * página e deitava-se fora o que fosse de outro mês — pagando 26 páginas para guardar 11.
       * MEDIDO: 26 páginas / 2 600 execuções em 97,8 s sem filtro; 11 páginas / 1 000 em 54,7 s com
       * `created=>=2026-11-01`. O `total_count` devolve ZERO com o filtro — não se lê como «não há
       * execuções»; e a listagem filtrada tem tecto de 1 000 (10 páginas), que é o que `truncado`
       * declara. */
      const primeiroDoMes = hoje.slice(0, 8) + '01';

      /* A JANELA PASSA A TER CACHE, E É AQUI QUE ESTAVA A LENTIDÃO (25/11/2026).
       *
       * «Quando eu entro aqui em danca.padd.com.br/monitoramento, a API demora muito tempo para
       * carregar. E eu tenho a impressão que isso acontece porque a consulta está sem critério.»
       *
       * MEDIDO: sem filtro, a paginação do mês lia **26 páginas e 2 600 execuções em 97,8 s** — e
       * lia tudo outra vez a cada abertura, porque a janela não tinha cache nenhuma (a cache
       * guardava a medição de cada run, e não a LISTA). Onze pedidos por abertura, em série.
       *
       * O QUE A CACHE PODE GUARDAR SEM MENTIR: a lista dos runs do mês. Um run que já fechou não
       * muda — duração, conclusão e nome ficam. O que muda é haver runs NOVOS, e por isso o prazo
       * é curto (2 minutos) e o `lidoEm` vai junto: quem chega depois de dois minutos paga outra
       * vez, e é isso que faz o número acompanhar o dia. A abertura seguinte, essa, é grátis.
       *
       * `truncado` TAMBÉM SE GUARDA. Se a leitura anterior ficou pelo tecto de páginas, guardar a
       * lista sem essa marca faria o painel apresentar uma janela incompleta como completa — que é
       * o defeito que a janela inteira existe para evitar. */
      const CACHE_DA_JANELA_MS = 2 * 60 * 1000;
      const janelaVelha = !cache.janela || !cache.janelaEm ||
        (Date.now() - Date.parse(cache.janelaEm)) > CACHE_DA_JANELA_MS ||
        /* E se o mês virou, a janela guardada é de outro mês: não serve. */
        (cache.janela && cache.janela.desde && cache.janela.desde.slice(0, 7) !== mes);
      /* O `ok` VAI JUNTO (25/11/2026). A cache guarda a lista, e a lista só existe quando a leitura
       * deu certo — mas o painel pergunta `janela.ok` para dizer se a janela abriu, e um objecto
       * vindo do KV não traz esse campo: a resposta passaria a dizer «a janela falhou» sobre uma
       * leitura que correu bem. Um campo que falta não é um «não». */
      let janela = cache.janela && Array.isArray(cache.janela.runs)
        ? Object.assign({ ok: true, motivo: null }, cache.janela) : null;
      let janelaDaCache = Boolean(janela) && !janelaVelha;
      if (janelaVelha) {
        janela = await leituraDoMonitor.runsDoGithub({
          token, ...doGitHub(env), desdeIso: primeiroDoMes + 'T00:00:00Z',
          agora: agoraIso, paginas: 10,
        });
        janelaDaCache = false;
        /* Só se guarda o que se conseguiu ler. Uma leitura falhada não se guarda: guardá-la faria o
         * painel dizer «sem execuções» durante os dois minutos seguintes a uma falha de rede. */
        if (janela && janela.ok) {
          cache.janela = { runs: janela.runs, desde: janela.desde, truncado: Boolean(janela.truncado) };
          cache.janelaEm = agoraIso;
        }
      }

      /* MEDIR OS JOBS QUE FALTAM, com tecto. A conta dos subpedidos, CORRIGIDA a 25/11/2026 com o
       * filtro no pedido, a janela em cache e a analítica do Cloudflare:
       *
       *   abertura FRIA  — 11 páginas de runs + 12 medições + 2 de KV + 1 de listagem + 1 de
       *                    analítica = 27
       *   abertura QUENTE — 0 páginas + 12 medições + 2 de KV + 1 de listagem + 1 de analítica = 16
       *
       * (a analítica entra depois de as chaves serem lidas, e é UM pedido para as duas famílias —
       * pedidos ao Worker e operações de KV vão na mesma consulta.)
       *
       * (a facturação e a conferência somam 1 ou 2, e são de 6 em 6 horas). O comentário antigo
       * dizia «30 páginas + 12 + 2 + 1 = 45» — era verdade antes do filtro, e uma conta de orçamento
       * que envelhece é uma conta que deixa de avisar. Cada abertura acrescenta 12 execuções
       * medidas, e a calibragem por fluxo faz o resto: não é preciso medir 2.810 para saber quanto
       * 2.810 custam. */
      /* O ORÇAMENTO DE SUBPEDIDOS DO WORKER, explícito (17/11/2026).
       *
       * O plano gratuito dá **50 subpedidos por invocação**, e este painel faz três coisas caras:
       * listar as execuções (30 páginas), medir jobs (1 por execução) e listar as chaves do KV
       * (1 por escola). Com 20 escolas a soma passa dos 50 e a rota inteira caía — um monitor que
       * derruba a página que o mostra. As parcelas passam a ser atribuídas por conta e saldo:
       * facturação (1) + conferência (1) + listagens (até 8) saem primeiro, e o que sobra divide-se
       * entre páginas (tecto de 10, desde o filtro de 25/11/2026) e medições (até 12). Abaixo de 8
       * escolas sobra o máximo para as duas. */
      const ORCAMENTO = 50;
      const TECTO_DE_MEDICOES = 12;
      const TECTO_DE_ESCOLAS = 8;
      let medidosAgora = 0;
      const porMedir = janela.runs
        .filter((r) => !cache.medidos[r.id] && r.estado === 'completed')
        .slice(0, TECTO_DE_MEDICOES);
      for (const r of porMedir) {
        const jobs = await leituraDoMonitor.minutosDoRunNoGithub({
          token, ...doGitHub(env), id: r.id,
        });
        if (jobs) { cache.medidos[r.id] = jobs; medidosAgora += 1; }
      }

      /* A CONFERÊNCIA CONTRA O FORNECEDOR — UM pedido, de 6 em 6 horas.
       *
       * «O painel calcula pela regra; o fornecedor factura» são duas coisas, e no primeiro dia em
       * produção elas discordaram por completo: `billable` veio ZERO para todas as execuções
       * medidas, com jobs de 13 a 34 segundos. Perguntar isto a cada abertura custaria um subpedido
       * por abertura para ouvir a mesma resposta; perguntar de 6 em 6 horas custa quatro por dia e
       * mantém a divergência à vista, que é o que interessa.
       *
       * A execução conferida é a mais recente que já tem os jobs medidos: é a que está mais perto
       * do presente, e comparar com ela não exige medir nada de novo. */
      let conferencia = cache.conferencia || null;
      const conferenciaVelha = !cache.conferenciaEm ||
        (Date.now() - Date.parse(cache.conferenciaEm)) > 6 * 3600 * 1000;
      if (conferenciaVelha) {
        const alvo = janela.runs.find((r) => cache.medidos[r.id] && r.estado === 'completed');
        if (alvo) {
          const fact = await leituraDoMonitor.facturavelDoRunNoGithub({
            token, ...doGitHub(env), id: alvo.id,
          });
          if (fact) {
            conferencia = {
              run: alvo.id,
              workflow: alvo.workflow,
              quando: alvo.quando,
              facturavelMs: fact.ms,
              jobs: fact.jobs,
              segundos: fact.relogioSegundos,
              estimadoMinutos: monitoramento.minutosDoRun(alvo, cache.medidos[alvo.id]).minutos,
            };
            cache.conferencia = conferencia;
            cache.conferenciaEm = agoraIso;
          }
        }
      }

      /* A FACTURA DO MÊS — a fonte do número principal, lida de hora a hora.
       *
       * O ENDEREÇO ANTIGO MUDOU (17/11/2026): `/settings/billing/actions` responde **410 Gone** e
       * manda para a plataforma nova. O que se lê agora é `/settings/billing/usage?year&month`, que
       * devolve LINHAS — uma por dia e por SKU — com `quantity`, `grossAmount`, `discountAmount` e
       * `netAmount`. São quatro números, e o que decide o mês é o desconto contra a franquia.
       *
       * A permissão está no `pede` que o leitor devolve, e é a que o GitHub nomeia no 403:
       * `plan=read` (conta → «Plan → Read-only»). Quando não a há, o painel NÃO mostra a regra como
       * se fosse fatura: diz que não pôde lê-la, e porquê. */
      let facturado = cache.facturado || null;
      const facturaVelha = !cache.facturadoEm ||
        (Date.now() - Date.parse(cache.facturadoEm)) > 3600 * 1000 ||
        (cache.facturado && (cache.facturado.ano !== hoje.slice(0, 4) || cache.facturado.mes !== String(Number(hoje.slice(5, 7)))));
      if (facturaVelha) {
        facturado = await leituraDoMonitor.consumoFacturadoDoGithub({
          token, ...doGitHub(env), ano: hoje.slice(0, 4), mes: String(Number(hoje.slice(5, 7))),
        });
        cache.facturado = facturado;
        cache.facturadoEm = agoraIso;
      }

      /* A VISIBILIDADE — porque ela decide se os minutos são cobrados (17/11/2026).
       *
       * Num repositório público, «standard GitHub-hosted runners» são gratuitos e ilimitados. **A
       * política de rotação que aqui estava — público quando o crédito aperta, privado no dia 1.º —
       * foi REVOGADA a 06/12/2026:** «a decisão de tornar privado o repositório, ela é minha. Ela
       * não pode ser uma decisão automática baseada em data ou em qualquer outra medida que
       * automatize.» O painel continua a ler a visibilidade, porque precisa de saber se os minutos
       * são cobrados — mas já não há metade de ciclo nenhuma, e nada roda sozinho.
       *
       * Mesma cache da factura (1 hora): é um pedido, e não vale a pena repeti-lo a cada abertura. */
      /* A VISIBILIDADE TEM CACHE PRÓPRIA, E CURTA (17/11/2026) — cinco minutos, e não a hora da
       * factura. Medido ao vivo no primeiro minuto: o repositório foi tornado público à mão no
       * GitHub e o painel continuou a dizer «está privado», porque a cache de uma hora guardava a
       * leitura anterior. Um painel que mostra o estado ANTIGO da única coisa que ele próprio muda
       * é pior do que não mostrar estado nenhum.
       *
       * Cinco minutos não gastam subpedidos: dentro da janela não há pedido nenhum, e a leitura é
       * UM pedido. A factura fica na hora porque o dinheiro não muda de minuto a minuto; a
       * visibilidade muda com um clique, e é isso que se está a olhar. */
      let visibilidade = cache.visibilidade || null;
      const visibilidadeVelha = !cache.visibilidadeEm ||
        (Date.now() - Date.parse(cache.visibilidadeEm)) > 5 * 60 * 1000;
      if (visibilidadeVelha) {
        visibilidade = await leituraDoMonitor.visibilidadeDoRepo({ token, ...doGitHub(env) });
        cache.visibilidade = visibilidade;
        cache.visibilidadeEm = agoraIso;
      }

      const github = monitoramento.resumirGithub({
        runs: janela.runs, jobsPorRun: cache.medidos, desde: janela.desde, conferencia,
        facturado, agora: agoraIso,
        repositorioPublico: visibilidade ? visibilidade.publico : null,
      });

      /* AS CHAVES DO KV, com tecto. Cada `list()` é uma operação de LISTAGEM, e o plano gratuito dá
       * 1.000 por dia. Com 30 escolas seriam 30 listagens por abertura do painel — e o painel
       * passaria a ser o que gasta a cota. A cache de 1 hora existe para isso, e o tecto de 8
       * escolas por abertura (declarado acima, no orçamento dos subpedidos) impede que a rota caia
       * pelo limite de 50 quando o sistema tiver as escolas que se espera que venha a ter. */
      const escolas = token ? (await escolasDoIndice({ token, env }))[0].filter((e) => !e.expurgada) : [];
      const chaves = Object.assign({}, cache.chaves || {});
      let listouAgora = 0;
      const velha = !cache.chavesEm || (Date.now() - Date.parse(cache.chavesEm)) > 3600 * 1000;
      if (velha) {
        for (const e of escolas.slice(0, TECTO_DE_ESCOLAS)) {
          const r = await leituraDoMonitor.chavesDaEscola({ kv, escola: e.slug });
          if (r) { chaves[e.slug] = r; listouAgora += 1; }
        }
        cache.chavesEm = agoraIso;
      }
      /* A LISTA SÓ É «CONHECIDA» QUANDO O TOKEN A LEU (23/11/2026). Sem token, `escolas` é vazia
       * porque ninguém perguntou — e riscar a cache com base nisso transformaria «não consegui
       * perguntar» em «não há escolas». Ver `podarChavesDeEscolasMortas`: `null` é «não sei», `[]`
       * é «sei, e não há nenhuma». */
      cache.chaves = podarChavesDeEscolasMortas(chaves, token ? escolas : null);

      /* A ANALÍTICA DO CLOUDFLARE — os pedidos e as operações de KV por dia (25/11/2026).
       *
       * ERA O NÚMERO QUE FALTAVA. O painel dizia «não se mede» com uma razão que era falsa («este
       * Worker não tem a permissão») — tem-na, e a sonda de 25/11/2026 devolveu números reais. Um
       * subpedido por leitura, porque as duas famílias vão na MESMA consulta.
       *
       * A CACHE DE 15 MINUTOS não é zelo: a cota do Cloudflare é DIÁRIA, e o número muda de hora a
       * hora, não de segundo a segundo. Abrir o painel cinco vezes em dois minutos com o mesmo
       * número é o comportamento certo — e cinco subpedidos para o mesmo número não é.
       *
       * A JANELA É DE 7 DIAS e não só hoje, porque o alerta é o PICO: hoje às 0,5% não diz nada
       * sobre o risco, e o dia em que se escreveram 234 chaves diz tudo. */
      const CACHE_DA_ANALITICA_MS = 15 * 60 * 1000;
      const cfToken = env && env.CLOUDFLARE_API_TOKEN;
      let analitica = cache.analitica || null;
      if (!analitica || !cache.analiticaEm ||
          (Date.now() - Date.parse(cache.analiticaEm)) > CACHE_DA_ANALITICA_MS) {
        analitica = await analiticaDoCf.analiticaDoCloudflare({
          token: cfToken, accountId: contaDoCloudflare(env), agora: agoraIso, dias: 7,
        });
        /* SÓ SE GUARDA O QUE SE LEU. Uma falha guardada faria o painel dizer «não medido» durante
         * quinze minutos depois de uma falha de rede de dois segundos. */
        if (analitica && analitica.ok) {
          cache.analitica = analitica;
          cache.analiticaEm = agoraIso;
        }
      }

      /* A IDADE DA CONTA (08/12/2026) — a explicação honesta dos dias anteriores ao ambiente.
       *
       * A CACHE É DE UMA SEMANA: uma conta não nasce duas vezes, e este número não muda. Um pedido
       * por semana é o preço de poder dizer, no painel, que os dias de uso anteriores à criação do
       * ambiente são o passado da conta — e não uma cópia do dado de outra casa. */
      const CACHE_DA_CONTA_MS = 7 * 24 * 3600 * 1000;
      let conta = cache.conta || null;
      if (!conta || !cache.contaEm || (Date.now() - Date.parse(cache.contaEm)) > CACHE_DA_CONTA_MS) {
        const lida = await analiticaDoCf.idadeDaConta({
          token: cfToken, accountId: contaDoCloudflare(env),
        });
        if (lida && lida.ok) {
          conta = lida;
          cache.conta = lida;
          cache.contaEm = agoraIso;
        }
      }

      const cloudflare = monitoramento.resumirCloudflare({ escolas, chaves, analitica, conta });
      const contadores = await lerContadoresDoCorreio(kv);
      const correio = monitoramento.resumirCorreio({ contadores, hoje });

      const descontos = await lerDescontos(kv);
      /* O MONITOR TAMBÉM LÊ O NOME (26/11/2026). A tabela da inadimplência é onde ela decide a
       * quem ligar, e uma linha que diz «breu» quando a escola se chama «Clablun» é uma linha que
       * não serve para telefonar. CUSTA UM `get` POR ESCOLA, e o número fica declarado porque é
       * desta casa: o extrato logo abaixo já gasta três por escola (o comercial, o ensaio e a
       * contagem), e este é o quarto — a mesma ordem de grandeza, não uma nova classe de custo. */
      const nomes = await nomesDasEscolas({ env, escolas });
      const extrato = await extratoDasEscolas({ env, escolas, agora: agoraIso, nomes });
      const receita = monitoramento.receita({ extrato, descontos, mes, agora: agoraIso });
      /* QUEM DEVE, E HÁ QUANTOS MESES (17/11/2026). «Pelo monitoramento eu vou saber se a escola
       * está adimplente ou inadimplente e vou entrar em contato com a escola, ver o que que
       * aconteceu, tentar resolver e não perder o cliente.» A conta é do núcleo (`inadimplencia`),
       * e o monitor só a mostra — a mesma disciplina da receita, que vem do livro. */
      const inadimplencia = monitoramento.inadimplencia({ extrato, agora: agoraIso });

      /* O CÂMBIO É DECLARADO, e não descoberto: buscar a cotação seria uma dependência externa que
       * falha em silêncio e muda o número sem ninguém saber. Vem do `env` (`CAMBIO_USD_BRL`), e o
       * painel diz qual usou. Sem ele, a percentagem não é calculada — e isso também se diz. */
      const cambio = Number(env && env.CAMBIO_USD_BRL) > 0 ? Number(env.CAMBIO_USD_BRL) : null;

      /* A MIGRAÇÃO DAS ESCOLAS (25/11/2026) — «é ali que você vai me dizer quando vale a pena então
       * migrar. É o ponto de migração da escola. E aí que eu vou pedir para o consultor entrar em
       * contacto.» Calcula-se do MESMO `extrato` que a receita e a inadimplência já leem: uma
       * segunda leitura dos contratos daria uma segunda lista de quem contactar, e a que ficasse a
       * valer seria a que ela abrisse primeiro. */
      const migracaoDasEscolas = monitoramento.escolasParaMigrar({ extrato, agora: agoraIso });

      /* O CONSUMO DE CADA ESCOLA, DOS DOIS LADOS QUE JÁ FORAM LIDOS (04/12/2026) — o extrato (a
       * franquia e a contagem de aulas) e o mapa de chaves do Cloudflare (o espaço). Nenhuma leitura
       * nova: a página já pagou as duas para desenhar o resto, e uma terceira seria pagar duas vezes
       * pelo mesmo número. */
      const consumoDasEscolas = monitoramento.consumoPorEscola({
        extrato, porEscola: cloudflare && cloudflare.porEscola,
      });

      /* O SALDO DA DeepSeek (04/12/2026) — lido, guardado um ponto por dia, e resumido.
       *
       * «Você consegue saber também qual é o meu consumo?» A API dela NÃO tem consumo: tem saldo
       * (`GET /user/balance`, conferido na documentação a 04/12/2026). O que se guarda é um ponto
       * por dia — `{ '2026-12-04': 12.87 }` —, e o gasto do mês é a diferença entre o primeiro e o
       * último. É a única medida honesta que a API permite, e a tela diz o limite (uma recarga sobe
       * o saldo e apaga o gasto).
       *
       * A CACHE É DE UMA HORA: o saldo não muda de minuto a minuto, e cada leitura é um pedido a um
       * serviço externo. A série é podada a 62 dias — dois meses chegam para o mês corrente e o
       * anterior, e uma série infinita numa chave de KV é uma chave que cresce para sempre. */
      /* A RECARGA QUE ELA DECLARA (04/12/2026) — «eu tô contratando sempre no DeepSeek 20 dólares
       * como base. Às vezes eu contrato mais, mas 20 dólares.» É uma DECISÃO dela, e por isso mora
       * ao lado do câmbio: um valor de topo que se repõe, não uma mensalidade. Entra no custo como
       * linha variável, e entra na conta do saldo como hipótese — as duas dizem que é hipótese. */
      const RECARGA_TIPICA_USD = 20;
      let deepseek = null;
      {
        const guardado = await (async () => {
          try {
            const texto = await kv.get('monitor/deepseek');
            return texto ? JSON.parse(texto) : null;
          } catch (erro) { return null; }
        })();
        const serie = (guardado && guardado.serie && typeof guardado.serie === 'object')
          ? guardado.serie : {};
        const recente = guardado && guardado.lidoEm
          && (Date.now() - Date.parse(guardado.lidoEm)) < 3600 * 1000;
        let leitura = recente ? (guardado.ultima || null) : null;
        if (!leitura) {
          leitura = await leituraDoMonitor.saldoDoDeepSeek({ chave: env && env.DEEP_SEEK_API_KEY });
          if (leitura && leitura.ok) {
            serie[hoje] = leitura.saldo;
            for (const d of Object.keys(serie).sort()) {
              if ((Date.now() - Date.parse(d)) > 62 * 24 * 3600 * 1000) delete serie[d];
            }
            try {
              await kv.put('monitor/deepseek', JSON.stringify({
                lidoEm: agoraIso, ultima: leitura, serie,
              }));
            } catch (erro) { /* sem escrita, a leitura de hoje não se guarda — e diz-se abaixo */ }
          }
        }
        deepseek = leitura ? Object.assign({}, leitura, {
          /* A HIPÓTESE VAI JUNTO (04/12/2026): com a recarga típica, o bloco calcula o gasto desde a
           * última recarga — e diz que é uma condição, não uma medição. */
          recargaTipica: RECARGA_TIPICA_USD,
          resumo: leitura.ok
            ? monitoramento.resumirDeepSeek({ serie, mes })
            : null,
        }) : { ok: false, motivo: 'o saldo não foi lido nesta abertura' };
      }

      /* O CUSTO FIXO, UMA VEZ (04/12/2026) — o bloco da tabela e o dos cenários leem o MESMO objecto.
       * Duas chamadas seriam duas contas do mesmo número, e elas divergem no dia em que uma delas
       * ganhar um parâmetro que a outra não tem. */
      const planos = monitoramento.custoDosPlanos({
        cambio,
        pessoas: 1,
        recargaDeepSeekUsd: RECARGA_TIPICA_USD,
        /* A ESCOLA DE REFERÊNCIA é a do plano de entrada, e vem do catálogo — não se escreve 130
         * aqui. É a unidade em que ela pensa: «quantas escolas cabem». */
        franquiaDeUmaEscola: comercial.franquiaDoPlano('basico'),
      });
      const retrato = monitoramento.retrato({
        github, correio, cloudflare, receita, inadimplencia, migracaoDasEscolas,
        consumoDasEscolas,
        planos,
        /* «QUANTAS ESCOLAS PAGAM ESTE CUSTO» (04/12/2026) — o custo é o do bloco acima, em reais; as
         * assinaturas vêm do CATÁLOGO (`biblioteca/comercial/planos.json`), e não de números escritos
         * aqui. Uma tabela de cenários com preços copiados divergiria do preço que se cobra na
         * primeira vez que ele mudasse. */
        equilibrio: monitoramento.cenariosDeEquilibrio({
          custoCentavosBrl: planos.totalCentavosBrl,
          assinaturas: comercial.ASSINATURAS,
          aulasQueCabem: planos.traducao ? planos.traducao.aulasQueCabem : null,
          custoPorAulaCentavos: planos.traducao ? planos.traducao.porAulaCentavos : null,
          /* O RITMO É HIPÓTESE DECLARADA: uma escola nova por mês. A tela diz que é. */
          ritmoPorMes: 1,
        }),
        deepseek,
        /* A JANELA VEIO DA CACHE? A página diz (25/11/2026) — com dois minutos de validade, quem
         * olha tem de saber se o número é deste instante ou do anterior. */
        janelaDaCache, janelaLidaEm: cache.janelaEm || null,
        cambio,
        /* OS CUSTOS DE HOJE SÃO ZERO, e é o número certo: os três planos em uso são gratuitos.
         * Quando um deles passar a ser pago, este é o valor que entra na coluna «diferença». */
        custosAtuaisUsd: 0,
        agora: agoraIso,
      });

      /* GUARDAR A CACHE — o que se mediu, e quando se leu. Nunca o resultado de um run a correr. */
      try {
        if (kv && typeof kv.put === 'function') {
          const limpos = {};
          const ids = janela.runs.map((r) => r.id);
          for (const id of ids) if (cache.medidos[id]) limpos[id] = cache.medidos[id];
          await kv.put('monitor/cache', JSON.stringify({
            medidos: limpos, lidoEm: agoraIso, chavesEm: cache.chavesEm, chaves: cache.chaves,
            conferencia: cache.conferencia || null, conferenciaEm: cache.conferenciaEm || null,
            facturado: cache.facturado || null, facturadoEm: cache.facturadoEm || null,
            visibilidade: cache.visibilidade || null,
            visibilidadeEm: cache.visibilidadeEm || null,
            /* A JANELA (25/11/2026) — «medidos» guarda a conta de cada run; isto guarda a LISTA, que
             * é o que custa onze pedidos a cada abertura. O prazo é curto (2 min) e vem declarado no
             * `janelaEm`: o número é o do mês, e pára de o ser quando o dia avança sem ele. */
            janela: cache.janela || null,
            janelaEm: cache.janelaEm || null,
            /* A ANALÍTICA DO CLOUDFLARE (25/11/2026) — 15 minutos, e só o que se leu. */
            analitica: cache.analitica || null,
            analiticaEm: cache.analiticaEm || null,
            /* A IDADE DA CONTA (08/12/2026) — uma semana: uma conta não nasce duas vezes. */
            conta: cache.conta || null,
            contaEm: cache.contaEm || null,
          }));
        }
      } catch (erro) { /* a cache não derruba a leitura */ }

      if (querJson) {
        return new Response(JSON.stringify(Object.assign({ ok: true }, retrato, {
          medidosAgora, listouAgora, truncado: Boolean(janela.truncado),
          janelaOk: Boolean(janela.ok), janelaMotivo: janela.motivo || null,
          /* DE ONDE VEIO A JANELA, e de quando (25/11/2026). Um número sem a sua idade é um número
           * que engana: com a cache de dois minutos, quem olha o painel tem de poder saber se está a
           * ver o mês de agora ou o de dois minutos atrás. E `nanquim` nenhum — é o mesmo campo que
           * a página mostra ao lado da hora da leitura. */
          janelaDaCache, janelaLidaEm: cache.janelaEm || null,
        }), null, 2), {
          status: 200,
          headers: { 'Content-Type': 'application/json;charset=utf-8', 'Cache-Control': 'no-store' },
        });
      }
      /* A ABA E O RECADO VÊM DA URL (17/11/2026). O redireccionamento do botão de migrar volta
       * para `?aba=migracao&mudou=…` ou `&falhou=…`, e não há sessão onde guardar o recado. O
       * limite de tamanho é defesa: a página escreve-o, e um valor sem fim no URL não pode virar
       * um parágrafo na tela. */
      const aba = String(url.searchParams.get('aba') || '').trim().slice(0, 20);
      const mudou = String(url.searchParams.get('mudou') || '').trim().slice(0, 20);
      const falhou = String(url.searchParams.get('falhou') || '').trim().slice(0, 200);
      const recado = mudou ? { ok: true, mudou } : (falhou ? { ok: false, falhou } : null);
      return painel.resposta(painel.paginaDoMonitoramento({
        retrato, cambio, visibilidade, recado, aba,
      }));
    } catch (err) {
      const motivo = 'não foi possível ler o monitoramento: ' + ((err && err.message) || String(err));
      if (querJson) {
        return new Response(JSON.stringify({ ok: false, erro: motivo }), {
          status: 500,
          headers: { 'Content-Type': 'application/json;charset=utf-8', 'Cache-Control': 'no-store' },
        });
      }
      return painel.resposta(painel.paginaSemToken(motivo), 500);
    }
  }

  /* ── A MIGRAÇÃO QUE UMA API FAZ POR NÓS: PÚBLICO ⇄ PRIVADO (17/11/2026) ─────────────────────
   *
   * Serve o botão da aba «A migração» do monitoramento. É um POST de FORMULÁRIO, e não um `fetch`
   * com JSON, por uma razão concreta: assim funciona sem JavaScript, e a acção mais perigosa desta
   * casa — abrir o repositório — não depende de um script correr.
   *
   * ── A DEFESA CONTRA CSRF, e porque é que ela aqui não é teórica ──────────────────────────────
   * A autenticação é `Basic`, que o navegador reenvia sozinho. Um POST de outro sítio chegaria,
   * portanto, autenticado. A defesa é o `Origin`: quando o cabeçalho vem, tem de ser este host; um
   * navegador põe-no em todos os POST de formulário, e um pedido de outro sítio trá-lo-á errado. Um
   * pedido SEM `Origin` (curl, um script) passa — e é o correcto: quem não tem o cabeçalho também
   * não tem as credenciais do navegador de outra pessoa.
   *
   * ── O QUE SE DEVOLVE, SEMPRE ────────────────────────────────────────────────────────────────
   * Um redireccionamento de volta para a aba da migração com o resultado na URL: `mudou=publico`,
   * `mudou=privado`, ou `falhou=<motivo>`. Não há sessão onde guardar um recado, e um recado que
   * não se vê é o mesmo que não existir — mas o que não se faz é INVENTAR sucesso: se o GitHub
   * recusou, a página diz que recusou e porquê.
   */
  if (url.pathname === '/monitoramento/visibilidade' && request.method === 'POST') {
    const origem = request.headers.get('Origin');
    const aqui = url.origin;
    if (origem && origem !== aqui) {
      return new Response('origem não permitida', { status: 403 });
    }
    let corpo = {};
    try {
      const texto = await request.text();
      corpo = Object.fromEntries(new URLSearchParams(texto || ''));
    } catch (e) { corpo = {}; }
    const pedido = String(corpo.publico || '').trim();
    /* A CONFIRMAÇÃO EXPLÍCITA. Tornar público não se desfaz; o campo tem de vir preenchido, e a
     * sua falta é recusa — não um valor por omissão. */
    if (corpo.confirmado !== 'sim') {
      return Response.redirect(aqui + '/monitoramento?aba=migracao&falhou=' + encodeURIComponent('falta a confirmação'), 303);
    }
    if (pedido !== 'sim' && pedido !== 'nao') {
      return Response.redirect(aqui + '/monitoramento?aba=migracao&falhou=' + encodeURIComponent('pedido sem visibilidade'), 303);
    }
    const querPublico = pedido === 'sim';
    const feito = await leituraDoMonitor.definirVisibilidadeDoRepo({
      token: env && env.GITHUB_TOKEN, ...doGitHub(env), publico: querPublico,
    });
    if (feito.ok) {
      /* A CACHE DO MONITOR É INVALIDADA AGORA, e não daqui a uma hora: quem carrega no botão vai
       * olhar para o resultado imediatamente, e ver o estado antigo seria o painel a mentir sobre
       * a única coisa que ele acabou de mudar. */
      try {
        if (env && env.PADD_KV && typeof env.PADD_KV.delete === 'function') {
          await env.PADD_KV.delete('monitor/cache');
        }
      } catch (e) { /* a cache não derruba a mudança: o GitHub já a fez */ }
      return Response.redirect(aqui + '/monitoramento?aba=migracao&mudou=' + (feito.publico ? 'publico' : 'privado'), 303);
    }
    return Response.redirect(aqui + '/monitoramento?aba=migracao&falhou=' + encodeURIComponent(feito.motivo || 'falhou'), 303);
  }

  if (url.pathname === '/api/financeiro/pix' && request.method === 'POST') {
    let corpo = {};
    try { corpo = await request.json(); } catch { corpo = {}; }
    const gravado = await gravarPix(env && env.PADD_KV, {
      chave: corpo.chave,
      titular: corpo.titular,
    }, 'proprietario');
    if (!gravado.ok) return responderJson({ ok: false, erro: gravado.erro }, 400);
    return responderJson({ ok: true, pix: gravado.pix });
  }

  /* MARCAR UM MÊS COMO PAGO (16/11/2026). «Tem um botão que indica se foi pago.»
   *
   * O VALOR É O DO CONTRATO NO MOMENTO DO CLIQUE, e é gravado no livro: um mês pago em janeiro por
   * R$ 69,90 continua a valer R$ 69,90 depois de um upgrade, e recalculá-lo mais tarde faria o
   * extrato de um ano atrás dizer outra coisa. O plano vai junto pelo mesmo motivo.
   *
   * NÃO HÁ «DESMARCAR». Desfazer um pagamento é correcção de contabilidade, e não um botão. */
  if (url.pathname === '/api/financeiro/mensalidade' && request.method === 'POST') {
    let corpo = {};
    try { corpo = await request.json(); } catch { corpo = {}; }
    const slug = String(corpo.escola || '').trim();
    if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
      return responderJson({ ok: false, erro: 'informe a escola' }, 400);
    }
    let contrato = null;
    try { contrato = await lerComercial(env && env.PADD_KV, slug); } catch (erro) { contrato = null; }
    /* A ESCOLA TEM DE EXISTIR, E ISTO NÃO É ZELO — É UM DEFEITO QUE GRAVOU DINHEIRO (17/11/2026).
     *
     * A rota aceitava qualquer slug. Um `POST` com `escola: "zzz-nao-existe"` respondia `ok: true` e
     * escrevia no livro uma linha de R$ 0,00 — e uma linha dessas não se distingue de um pagamento a
     * sério na soma do mês seguinte. O `lerComercial` devolvia `null` e o valor saía zero, em
     * silêncio. Quem confere uma conta de escola contra o banco encontra um mês pago por ninguém.
     *
     * A EXISTÊNCIA É O REGISTO COMERCIAL: é ele que a lista das vivas usa para decidir o que é uma
     * escola, e é ele que traz o valor a cobrar. Sem ele não há o que pagar — há um pedido errado. */
    if (!contrato || !contrato.plano) {
      return responderJson({ ok: false, erro: 'escola desconhecida: «' + slug + '» não tem contrato' }, 400);
    }
    /* QUANTO SE DEVE POR ESTE MÊS, HOJE — e a conta é a do extrato (25/11/2026).
     *
     * «Eu ainda não sei uma solução para isso, para impedir que a pessoa pague o valor menor. Ela vai
     * ter que pagar o valor maior.» A solução é esta: o valor devido é CALCULADO no servidor, e não
     * vem do formulário. O que vem do formulário é quanto a escola PAGOU — e o que o servidor faz com
     * ele é comparar. Um mês pago a menos não fecha: fica `parcial`, com o que falta escrito na
     * linha, e o botão continua disponível para o resto.
     *
     * A mora entra aqui porque `devidoDoMes` lê a linha do extrato, e a linha do extrato já a tem.
     * Não há uma segunda fórmula da mora nesta rota, e é isso que impede que o número que a escola
     * vê e o número que o servidor cobra se afastem no primeiro dia de atraso. */
    let livro = [];
    try { livro = await mensalidades.lerLivro(env && env.PADD_KV); } catch (erro) { livro = []; }
    let devido = mensalidades.devidoDoMes({
      escola: slug, contrato, livro, mes: corpo.mes, ensaio: await lerEnsaio(env && env.PADD_KV, slug),
    });
    /* O MÊS QUE AINDA NÃO NASCEU TEM CAMINHO, E É O DE ANTES (25/11/2026).
     *
     * O «Informar um pagamento» do painel existe exactamente para o mês que ainda não está no
     * extrato — um pagamento adiantado, ou um mês que o relógio de ensaio abriu. Se a linha do
     * tempo não o tem, a fatura é a do contrato em vigor e não há mora a somar: não há vencimento
     * a comparar com hoje, e inventar um seria cobrar juros de uma dívida que ainda não venceu.
     *
     * O QUE NÃO SE FAZ É GRAVAR ZERO. Um contrato sem valor não é um mês grátis: é um contrato
     * incompleto, e a resposta diz isso em vez de escrever no livro uma linha de R$ 0,00 — o mesmo
     * defeito que a guarda da escola desconhecida fechou a 17/11/2026. */
    if (!devido) {
      const daFatura = Math.max(0, Number(contrato && contrato.valorCentavos) || 0);
      if (!daFatura) {
        return responderJson({
          ok: false,
          erro: 'o contrato de «' + slug + '» não tem valor de mensalidade — nada foi gravado',
        }, 400);
      }
      devido = {
        mes: String(corpo.mes || ''),
        faturaCentavos: daFatura,
        recebidoCentavos: 0,
        faltaCentavos: daFatura,
        devidoCentavos: daFatura,
        encargosCentavos: 0,
        status: 'aberto',
        quitado: false,
        venceu: false,
        foraDaLinhaDoTempo: true,
      };
    }
    /* O QUE A ESCOLA PAGOU. Ausente, é o pagamento inteiro: é o que o botão fazia antes de existir um
     * campo de valor, e continua a ser o gesto normal do painel. Presente, é um número de cêntimos
     * que se compara com o devido — e a comparação é do núcleo, não desta rota. */
    const recebido = corpo.recebidoCentavos === undefined || corpo.recebidoCentavos === null
      ? devido.devidoCentavos
      : corpo.recebidoCentavos;
    const feito = await mensalidades.registarPagamento(env && env.PADD_KV, {
      escola: slug,
      mes: corpo.mes,
      /* A QUE CONTRATO PERTENCE ESTE PAGAMENTO (01/12/2026). A identidade é o início do contrato em
       * vigor — o mesmo `criadoEm` que `situacaoDaEscola` usa para separar as relações. Sem ela, a
       * escola recriada pagava novembro do contrato novo escrevendo por cima do novembro do
       * contrato antigo, e a data em que este foi pago desaparecia. */
      relacao: contrato.criadoEm || contrato.habilitadaEm || null,
      /* A FATURA é a do mês, e não o plano em vigor: um upgrade feito ontem não reescreve o que foi
       * cobrado no mês passado. `devidoDoMes` já devolveu a fatura daquele mês. */
      valorCentavos: devido.faturaCentavos,
      recebidoCentavos: recebido,
      devidoCentavos: devido.devidoCentavos,
      plano: contrato && contrato.plano,
      planoNome: contrato && contrato.planoNome,
      por: 'proprietario',
      /* UM SEGUNDO CLIQUE NÃO REWRITE A DATA (25/11/2026). «Impedir que pague de novo» é o pedido,
       * e a parte que o servidor garante é esta: o mês já está QUITADO, o registo fica como está, e
       * a resposta diz `jaPago`. A data do pagamento é o que se confere contra o extrato do banco —
       * um duplo clique não pode movê-la.
       *
       * UM MÊS PARCIAL NÃO É UM MÊS PAGO: ele aceita o resto. A guarda é a mesma de antes e continua
       * a valer, porque ela pergunta pelo `status`, e o parcial não é `pago`. */
      manterSeJaPago: true,
    });
    if (!feito.ok) return responderJson({ ok: false, erro: feito.erro }, 400);
    return responderJson({
      ok: true,
      jaPago: Boolean(feito.jaPago),
      /* O mês que ficou a meio: a página precisa dos três números para dizer «faltam R$ X» sem os
       * recalcular, e `faltaCentavos` é o do núcleo. */
      parcial: Boolean(feito.parcial),
      faltaCentavos: Number(feito.faltaCentavos) || 0,
      devidoCentavos: devido.devidoCentavos,
      pagamento: Object.assign({}, feito.pagamento, {
        emTexto: fuso.quandoLocal(feito.pagamento.em),
      }),
    });
  }

  /* MUDAR O CONTRATO — plano e capacidade, para cima ou para baixo (16/11/2026).
   *
   * «Tem que ser possível eu mexer aqui no financeiro e mudar o plano da escola, e também mudar a
   * capacidade extra. Se ela quiser, eu posso fazer upgrade ou downgrade […] ou nenhuma capacidade
   * extra.»
   *
   * A VALIDAÇÃO É A DO CATÁLOGO (`comercial.validarEscolha`), a mesma da criação: um plano que não
   * existe, ou um lote que não está na tabela, é recusado com o nome dele na frase. Não há caminho
   * próprio para o financeiro — um segundo cálculo do preço seria um segundo preço.
   *
   * O QUE O CONTRATO NÃO FAZ: não muda o mês em curso. O livro guarda o que foi cobrado em cada
   * mês; o plano novo vale a partir da próxima mensalidade, e é o que a página diz.
   *
   * O QUE ELE NÃO TOCA: o `estado` (ativa/suspensa/aguardando). Pôr uma escola em dia por mudar de
   * plano seria dar acesso por um gesto de preço. */
  if (url.pathname === '/api/financeiro/contrato' && request.method === 'POST') {
    let corpo = {};
    try { corpo = await request.json(); } catch { corpo = {}; }
    const slug = String(corpo.escola || '').trim();
    if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
      return responderJson({ ok: false, erro: 'informe a escola' }, 400);
    }
    const escolhaComercial = comercial.validarEscolha({
      plano: corpo.plano,
      lotesProfessores: Array.isArray(corpo.lotesProfessores) ? corpo.lotesProfessores : [],
      lotesAlunos: Array.isArray(corpo.lotesAlunos) ? corpo.lotesAlunos : [],
      /* OS PACOTES DE AULAS (17/11/2026) — a franquia que a escola compra além do plano. Sem esta
       * linha, o pedido chegava ao servidor com os pacotes e eles eram DESCARTADOS em silêncio:
       * a página mostrava o contrato novo e o extrato continuava a cobrar o antigo. */
      pacotes: Array.isArray(corpo.pacotes) ? corpo.pacotes : [],
    }, { podeDispensar: false });
    if (!escolhaComercial.ok) {
      return responderJson({ ok: false, erro: escolhaComercial.erro }, 400);
    }
    const escolha = escolhaComercial.escolha;
    /* MUDOU ALGUMA COISA? (25/11/2026). A comparação é feita AQUI, e não na tela, porque é o
     * servidor que carimba a data da contratação — e um `POST` escrito à mão, sem mudança nenhuma,
     * movia a auditoria. A assinatura é a mesma regra do desenho (`assinaturaDoContrato` em
     * `painel-html.js`): `plano|ids ordenados`. A ordem não conta porque a ordem das caixas não é
     * uma escolha da escola.
     *
     * A LEITURA É UMA SÓ, e é a que o `gravarComercial` faria de qualquer forma: ele lê o anterior
     * para o `Object.assign`. Ler aqui de novo seria uma segunda leitura do mesmo registo no mesmo
     * gesto — e uma janela em que o comparado e o gravado podiam divergir. */
    const anterior = await lerComercial(env && env.PADD_KV, slug);
    const assinatura = (plano, pacotes) => String(plano || '') + '|'
      + (Array.isArray(pacotes) ? pacotes : [])
        .map((p) => (p && typeof p === 'object' ? String(p.id || '') : String(p || '')))
        .filter(Boolean).sort().join(',');
    const mudou = assinatura(anterior.plano, anterior.pacotes)
      !== assinatura(escolha.plano, escolha.pacotes);
    /* O RETRATO DA MUDANÇA (11/12/2026) — o que faz o plano novo valer só na VIRADA DO MÊS.
     *
     * A ROTA JÁ DIZIA, desde 16/11, que «o plano novo vale a partir da próxima mensalidade». O
     * número não cumpria: a fatura de todo mês em aberto saía do contrato de HOJE, e um upgrade
     * feito a 10 mudava o valor do mês a 10. Para cumprir a frase é preciso guardar DUAS coisas no
     * dia da mudança, porque o `Object.assign` com o preço novo apaga o antigo:
     *
     *   · `planoDesde` — a competência em que o plano novo passa a valer, e é a SEGUINTE. O mês em
     *     curso continua no telescópio antigo, que é o que ela decidiu («a partir da virada do mês
     *     seguinte»);
     *   · `planoAnterior` — o retrato do que estava em vigor (plano, valor acordado e pacotes).
     *     Sem ele não há como cobrar o mês corrente pelo preço velho: o registo já foi reescrito.
     *
     * A COMPETÊNCIA É A DO RELÓGIO EFETIVO (`agora`), e não a do ensaio: um ensaio comprime meses
     * para medir a passagem do tempo, e usá-lo aqui escreveria um `planoDesde` num calendário que
     * não é o do dinheiro.
     *
     * SÓ SE MUDOU, E SÓ SE HAVIA O QUE GUARDAR. Um `POST` sem alteração nenhuma não move a
     * auditoria nem reescreve o retrato — e uma escola que nunca teve plano não tem anterior. */
    const retrato = (mudou && anterior && anterior.plano
      && (Number(anterior.valorCentavos) > 0 || anterior.plano !== escolha.plano))
      ? {
        planoDesde: mensalidades.somarMeses(
          mensalidades.competencia(new Date().toISOString()), 1),
        planoAnterior: {
          plano: anterior.plano || null,
          planoNome: anterior.planoNome || null,
          valorCentavos: Number(anterior.valorCentavos) || 0,
          pacotes: Array.isArray(anterior.pacotes) ? anterior.pacotes.map((p) => (
            p && typeof p === 'object' ? String(p.id || '') : String(p || '')
          )).filter(Boolean) : [],
        },
      }
      : {};
    const gravado = await gravarComercial(env && env.PADD_KV, slug, Object.assign({
      plano: escolha.plano,
      planoNome: escolha.planoNome,
      valorCentavos: escolha.valorCentavos,
      valor: escolha.valor,
      periodicidade: escolha.periodicidade,
      capacidade: escolha.capacidade,
      lotesProfessores: escolha.lotesProfessores,
      lotesAlunos: escolha.lotesAlunos,
      pacotes: escolha.pacotes,
      extensoes: escolha.extensoes,
    }, retrato), 'proprietario', { contratoNovo: mudou });
    if (!gravado.ok) return responderJson({ ok: false, erro: gravado.erro }, 500);
    return responderJson({
      ok: true,
      /* `mudou` VAI NA RESPOSTA, para a tela poder dizer a verdade quando o pedido não alterou
       * nada — «o contrato é o mesmo, nada foi carimbado» — em vez de recarregar como se tivesse
       * havido uma contratação. */
      mudou,
      contrato: {
        plano: escolha.plano,
        planoNome: escolha.planoNome,
        valor: escolha.valor,
        valorCentavos: escolha.valorCentavos,
        capacidade: escolha.capacidade,
        contratadoEm: gravado.comercial && gravado.comercial.contratadoEm
          ? gravado.comercial.contratadoEm : null,
      },
    });
  }

  /* A COBRANÇA PIX — O QUE ELA COLA, POR ESCOLA E POR MÊS (25/11/2026).
   *
   * «Eu preciso de uma outra coluna, que é onde eu vou colar o QR code ou a chave Pix. […] E aí eu
   * colo o conteúdo que essa área Pix cobrança do meu banco me entrega.»
   *
   * O QUE ESTA ROTA NÃO FAZ, e é deliberado: não gera cobrança, não fala com o banco, não calcula
   * multa. O documento vem da ferramenta DELA — o Nubank — e o que o sistema faz é guardá-lo e
   * mostrá-lo a quem tem de pagar. Um payload de Pix copia-e-cola é assinado pelo banco emissor;
   * compô-lo aqui seria emitir um documento que não é de ninguém.
   *
   * TEXTO VAZIO É APAGAR, e é uma resposta: ela colou, viu que estava errado, limpou o campo. A
   * alternativa — recusar a limpeza — obrigava a ir ao KV para desfazer o que se fez no ecrã.
   *
   * A LEITURA E A ESCRITA SÃO A DO MESMO MAPA, e a mudança aplica-se ao que se leu. Duas escritas
   * ao mesmo tempo na mesma chave perdem uma — mas o gesto é dela, um de cada vez, e o mapa tem o
   * mês na folha: a segunda escrita de OUTRO mês não apaga a primeira porque relê antes de aplicar.
   * O que se evita é o contrário do que se teme: reler não é caro (é o mesmo `get` do ecrã) e
   * escrever às cegas apagaria as cobranças dos outros meses. */
  if (url.pathname === '/api/financeiro/cobranca' && request.method === 'POST') {
    let corpo = {};
    try { corpo = await request.json(); } catch { corpo = {}; }
    const slug = String(corpo.escola || '').trim();
    if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
      return responderJson({ ok: false, erro: 'informe a escola' }, 400);
    }
    const kv = env && env.PADD_KV;
    if (!kv) return responderJson({ ok: false, erro: 'PADD_KV ausente na raiz' }, 500);
    /* A ESCOLA TEM DE EXISTIR. Uma cobrança gravada num slug desconhecido ficaria à espera no KV, e
     * no dia em que alguém criasse essa escola ela nasceria com uma cobrança de Pix que ninguém
     * emitiu. É a mesma guarda do ensaio e do contrato, pela mesma razão. */
    let contrato = null;
    try { contrato = await lerComercial(kv, slug); } catch (erro) { contrato = null; }
    if (!contrato || !contrato.plano) {
      return responderJson({ ok: false, erro: 'escola desconhecida: «' + slug + '» não tem contrato' }, 400);
    }
    /* UM MÊS PAGO NÃO RECEBE COBRANÇA NOVA (25/11/2026). «Quando eu clicar em pagar, está pago […]
     * a coluna da cobrança pix […] fica desabilitado.» A página já desenha o campo em leitura; esta
     * guarda é o que torna a regra do MOTOR, e não da tela — um `POST` escrito à mão não a contorna.
     *
     * É a mesma disciplina do `ehEscrita` da escola suspensa: a interface evita, o servidor garante.
     * Sem ela, uma cobrança nova sobre um mês pago seria uma segunda cobrança do mesmo mês, e a
     * escola poderia pagar duas vezes o mesmo período. */
    const competenciaPedida = cobrancasDoNucleo.competenciaDe(corpo.mes);
    if (!competenciaPedida) {
      return responderJson({
        ok: false,
        erro: 'o mês da cobrança tem de vir no formato AAAA-MM (ex.: 2026-11)',
      }, 400);
    }
    const livro = await mensalidades.lerLivro(kv).catch(() => []);
    const jaPago = (Array.isArray(livro) ? livro : [])
      .some((l) => l && l.escola === slug && l.mes === competenciaPedida);
    if (jaPago) {
      return responderJson({
        ok: false,
        erro: 'o mês ' + competenciaPedida + ' já está pago — a cobrança dele fica como registo e '
          + 'não se reescreve. Um mês pago não se cobra outra vez.',
        jaPago: true,
      }, 409);
    }
    const mapa = await lerCobrancas(kv);
    const mudanca = cobrancasDoNucleo.gravarNoMapa(mapa, {
      escola: slug, mes: corpo.mes, texto: corpo.texto, agora: new Date().toISOString(), por: 'proprietario',
    });
    if (!mudanca.ok) return responderJson({ ok: false, erro: mudanca.erro }, 400);
    /* NADA MUDOU? Não se escreve. É a mesma regra da data do contrato: uma escrita que não muda o
     * que está guardado só gasta uma escrita de KV e move o carimbo de «actualizado em». */
    const antes = cobrancasDoNucleo.cobrancaDe(mapa, slug, mudanca.mes);
    const depois = cobrancasDoNucleo.cobrancaDe(mudanca.mapa, slug, mudanca.mes);
    const igual = (antes && depois && antes.texto === depois.texto) || (!antes && !depois);
    if (!igual) {
      const gravado = await gravarCobrancas(kv, mudanca.mapa);
      if (!gravado.ok) return responderJson({ ok: false, erro: gravado.erro }, 500);
    }
    return responderJson({
      ok: true,
      mudou: !igual,
      apagada: Boolean(mudanca.apagada),
      escola: slug,
      mes: mudanca.mes,
      cobranca: depois,
    });
  }

  /* O ENSAIO — LIGAR E DESLIGAR O RELÓGIO COMPRIMIDO, DO LADO DE QUEM CONCILIA (17/11/2026).
   *
   * «O botão de ativar ou desativar o ensaio deve ficar no https://danca.padd.com.br/financeiro e o
   * tempo deve ser de 10 minutos para cada mês. Eu ativo e desativo.»
   *
   * O QUE MUDA É O DONO, e não só o sítio. O ensaio nasceu com um botão de saída na página da
   * ESCOLA, e o argumento era a segurança: a saída de emergência não podia depender de ninguém se
   * lembrar de um comando. Esse argumento cai quando o comando é um botão no painel — e o que fica
   * a valer é o outro: um ensaio que a escola desliga não é um ensaio que a operação controla. O
   * botão da escola sai; o estado fica lá dito, porque quem vê «dezembro» em novembro precisa de
   * saber porquê.
   *
   * A CHAVE É A MESMA (`bastidores/<escola>/ensaio`) e o núcleo é o mesmo
   * (`mensalidades.instanteDoEnsaio`). Não há um segundo relógio para o painel: haveria duas
   * respostas a «que meses há?», que foi exactamente a avaria de hoje.
   *
   * O TEMPO PADRÃO É O DO BOTÃO (`painel.ENSAIO_PADRAO_MINUTOS`), e não um número escrito aqui: o
   * rótulo que ela lê e o valor que a rota grava têm de ser o mesmo, ou o botão promete o que a rota
   * não faz. Pedido sem minutos = ligar no padrão; zero = desligar. */
  if (url.pathname === '/api/financeiro/ensaio' && request.method === 'POST') {
    let corpo = {};
    try { corpo = await request.json(); } catch { corpo = {}; }
    const slug = String(corpo.escola || '').trim();
    if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
      return responderJson({ ok: false, erro: 'informe a escola' }, 400);
    }
    const kv = env && env.PADD_KV;
    if (!kv || typeof kv.put !== 'function') {
      return responderJson({ ok: false, erro: 'PADD_KV ausente na raiz — sem ele não há ensaio' }, 500);
    }
    /* A ESCOLA TEM DE EXISTIR. Um ensaio ligado a um slug que não existe ficaria à espera no KV, e
     * no dia em que alguém criasse essa escola ela nasceria a correr contra um relógio de minutos
     * que ninguém ligou — meses a nascer sozinhos numa conta a sério. É a mesma guarda do pagamento,
     * pela mesma razão. */
    let contrato = null;
    try { contrato = await lerComercial(kv, slug); } catch (erro) { contrato = null; }
    if (!contrato || !contrato.plano) {
      return responderJson({ ok: false, erro: 'escola desconhecida: «' + slug + '» não tem contrato' }, 400);
    }
    const chave = 'bastidores/' + slug + '/ensaio';
    const pedido = corpo.minutosPorPeriodo === undefined || corpo.minutosPorPeriodo === null
      ? painel.ENSAIO_PADRAO_MINUTOS
      : Number(corpo.minutosPorPeriodo);
    const minutos = Number.isFinite(pedido) && pedido > 0 ? Math.round(pedido) : 0;
    if (!minutos) {
      try { await kv.delete(chave); } catch (erro) {
        return responderJson({ ok: false, erro: 'não consegui desligar o ensaio' }, 500);
      }
      return responderJson({ ok: true, ensaio: null });
    }
    /* O TECTO DE 1440 MINUTOS (um dia) e o piso de 1 são os mesmos da rota da escola: acima de um
     * dia o «período» é mais longo do que aquilo que se quer testar, e um valor absurdo produz um
     * relógio parado que parece avaria. */
    if (minutos > 1440) {
      return responderJson({ ok: false, erro: 'minutosPorPeriodo tem de estar entre 1 e 1440' }, 400);
    }
    /* A BASE É O INSTANTE DE AGORA — a lição que o ensaio de ontem ensinou: com a base na adesão,
     * dezasseis horas a três minutos por período davam trinta e três anos de competências de uma
     * vez. Cada bloco de minutos acrescenta um mês a partir daqui.
     *
     * E O MÊS DE PARTIDA É O PRIMEIRO SEM PAGAMENTO (17/11/2026). «Está vindo tudo como pago já. Tem
     * que vir como aberto para eu testar.» Com a contagem a partir do mês da base, o ensaio mostrava
     * o mês corrente — que é o que já está pago — durante os primeiros dez minutos, e não havia nada
     * para conciliar. Agora o relógio nasce um mês à frente do último pago, e há o que testar no
     * primeiro segundo.
     *
     * O LIVRO É LIDO AQUI, uma vez, e não no cliente: quem sabe onde o dinheiro parou é ele. */
    let livro = [];
    try { livro = await mensalidades.lerLivro(kv); } catch (erro) { livro = []; }
    const mesInicial = mensalidades.mesInicialDoEnsaio({ escola: slug, contrato, livro });
    const valor = {
      minutosPorPeriodo: minutos,
      base: new Date().toISOString(),
      mesInicial,
    };
    try { await kv.put(chave, JSON.stringify(valor)); } catch (erro) {
      return responderJson({ ok: false, erro: 'não consegui guardar o ensaio' }, 500);
    }
    return responderJson({ ok: true, ensaio: valor });
  }

  if (url.pathname === '/api/financeiro/desconto' && request.method === 'POST') {
    let corpo = {};
    try { corpo = await request.json(); } catch { corpo = {}; }
    /* O VALOR CHEGA EM REAIS (`69,90`) OU EM CÊNTIMOS. A página escreve reais porque é o que se
     * digita; o `centavos` do motor comercial é a única forma segura de somar. A conversão passa
     * pelo mesmo `centavos()` que a tabela de preços usa — duas conversões divergiriam no dia em
     * que uma delas arredondasse de outra maneira. */
    const valorCentavos = corpo.valorCentavos !== undefined
      ? Number(corpo.valorCentavos)
      : comercial.centavos(String(corpo.valor == null ? '' : corpo.valor).replace(',', '.'));
    const feito = await concederDesconto(env && env.PADD_KV, {
      escola: corpo.escola,
      valorCentavos,
      motivo: corpo.motivo,
    }, 'proprietario');
    if (!feito.ok) return responderJson({ ok: false, erro: feito.erro }, 400);
    return responderJson({ ok: true, desconto: feito.desconto, lista: feito.lista });
  }

  if (url.pathname === '/api/financeiro/desconto' && request.method === 'DELETE') {
    let corpo = {};
    try { corpo = await request.json(); } catch { corpo = {}; }
    const feito = await retirarDesconto(env && env.PADD_KV, corpo.escola);
    if (!feito.ok) return responderJson({ ok: false, erro: feito.erro }, 400);
    return responderJson({ ok: true, lista: feito.lista });
  }

  if (url.pathname === '/api/pagina' && request.method === 'GET') {
    return await respostaDaPagina(env, 'painel');
  }

  if (url.pathname === '/api/escolas' && request.method === 'GET') {
    const token = env && env.GITHUB_TOKEN;
    if (!token) return responderJson({ ok: false, erro: 'GITHUB_TOKEN ausente no Worker' }, 500);
    try {
      const r = await listarEscolasPeloIndice({
        token, ...doGitHub(env), ref: REF,
        kv: env && env.PADD_KV,
        reconstruir: url.searchParams.get('reconstruir') === '1',
      });
      /* O ESTADO COMERCIAL VAI NESTA LISTA (25/11/2026), e não numa segunda chamada: o cartão do
       * «Apagar escola» passou a dizer se a escola pode ser apagada ou está em carência, e essa
       * resposta sai das mesmas duas datas que a lista das vivas mostra. Pedi-la à parte seria uma
       * segunda leitura do mesmo KV para desenhar a mesma linha.
       *
       * A LEITURA É POR ESCOLA, e é o preço de o estado morar no cofre de cada uma. Não é
       * enumeração: são as escolas do índice, e a lista já as tem na mão. */
      /* A JANELA DO CI, também aqui (16/11/2026): a lista do botão «Apagar escola» vem da mesma
       * fonte que a lista das vivas, e uma escola recém-criada tem de poder ser apagada sem se
       * esperar pelo workflow. Ver `escolasANascer`. */
      const aNascer = await escolasANascer({ kv: env && env.PADD_KV, conhecidas: r.escolas });
      const todas = r.escolas.concat(aNascer.map((e) => ({
        slug: e.slug, professor: e.professor, ciclo: null, total: 0,
      })));
      const escolasComComercial = [];
      for (const e of todas) {
        const c = await lerComercial(env && env.PADD_KV, e.slug);
        escolasComComercial.push({ e, c });
      }
      const nasceAgora = new Set(aNascer.map((e) => e.slug));
      /* O VEREDICTO DO EXPURGO VAI EM CADA LINHA (16/11/2026) — calculado pela MESMA função que a
       * rota de apagar usa. É esta a razão de o campo existir: a lista deixa de ter opinião
       * própria sobre quem pode ser apagado, e passa a mostrar o que o servidor faria. Quando os
       * dois eram separados, a lista oferecia a escola em carência e a rota a apagava. */
      const reguaDaLista = reguaDoExpurgo(env);
      const regimeDaLista = await regimeDeTeste(env && env.PADD_KV, undefined, reguaDaLista);
      return responderJson({
        ok: true,
        fonte: r.doIndice ? (r.doCache ? 'indice-cache' : 'indice') : 'arvore',
        custo: r.custo,
        carencia: descricaoDaCarencia(reguaDaLista),
        /* QUE HORAS SÃO NA ESCOLA (16/11/2026). A página desenha a data da carência no fuso de quem
         * a abre, a menos que lhe digam qual é o da casa. Vai no corpo da resposta, e não numa
         * segunda chamada: é uma string, e a lista já está a ser servida. */
        fuso: { id: fuso.FUSO_PADRAO, rotulo: fuso.ROTULO_DO_FUSO, etiqueta: fuso.etiquetaDoFuso(new Date()) },
        escolas: escolasComComercial.map(({ e, c }) => {
          const veredicto = estadoDoExpurgo(c, { regimeDesde: regimeDaLista, minutos: reguaDaLista });
          return {
            slug: e.slug,
            professor: e.professor,
            ciclo: e.ciclo,
            total: e.total,
            estadoComercial: c.estado,
            /* O ESTADO EFECTIVO, E A CONSULTORIA (25/11/2026). A lista passa a dizer o que a escola
             * PODE FAZER, e não só o que está gravado: uma consultoria cujo mês terminou está
             * `ativa` no registo e é `expirada` na prática. Vai o plano e o período — o prazo, e
             * quantas vezes foi prorrogado —, e a contagem de aulas do livro, que é a única das sete
             * que a raiz consegue ler sem o ASSETS da escola. */
            estadoEfetivo: comercial.estadoEfetivo({ contrato: c }),
            plano: c.plano || null,
            planoNome: c.planoNome || null,
            consultoria: comercial.periodoDaConsultoria(c),
            /* QUEM TROUXE ESTA ESCOLA (25/11/2026 — F4, §6.2 do plano). «No painel, a linha da
             * escola passa a dizer «consultoria por <nome>» ao lado do estado. É o controlo que ela
             * pediu — e ele é lido do registo, nunca deduzido do link.» Vai o nome e a praça, e não
             * o id nem a visita: a lista mostra pessoas, e o rasto fica no registo comercial. */
            consultor: (c.consultor && c.consultor.nome) ? {
              nome: c.consultor.nome,
              praca: c.consultor.praca || '',
              em: c.consultor.em || null,
            } : null,
            aulasDaConsultoria: cotasDoNucleo.aulasNoLivro(c.aulasDaConsultoria),
            tetoDeAulas: (cotasDoNucleo.limitesDoRegime(c) || {}).aulas || null,
            aNascer: nasceAgora.has(e.slug) || undefined,
            desabilitadaEm: c.desabilitadaEm || null,
            carenciaAte: veredicto.carenciaAte,
            /* «PODE SER APAGADA?» — a resposta completa, e não só um booleano: o motivo fica no
             * corpo para quem diagnosticar (e é o que a rota repete se alguém insistir), mas a
             * caixa de apagar já não o mostra escola a escola — ver `raiz/index.html`. */
            expurgavel: veredicto.pode,
            motivoDoExpurgo: veredicto.motivo,
            restanteMs: veredicto.restanteMs,
          /* O ENDEREÇO É O PRÓPRIO, E NÃO O `workers.dev` (14/11/2026). O técnico era o que
           * aparecia no cartão de apagar e nos textos da página. Uma escola tem UM endereço —
           * o que o sistema criou para ela —, e é ele que se mostra.
           *
           * E É O ENDEREÇO **DESTA CASA** (08/12/2026). A composição daqui compunha
           * `<escola>.padd.com.br` nos três ambientes, e na leaf e no beta esse endereço não
           * existe: medido, 404. A pergunta é a MESMA que a lista faz, e por isso é a MESMA
           * função que a responde — `urlDaEscola` com a base do ambiente. Duas composições
           * divergiriam no dia em que uma delas mudasse, e a que fica velha é sempre a que
           * ninguém está a olhar. */
            url: painel.urlDaEscola(e.slug, painel.baseDasEscolas(env)),
          };
        }),
      });
    } catch (err) {
      return responderJson({ ok: false, erro: (err && err.message) || String(err) }, 500);
    }
  }

  /* O EXPURGO À MÃO — o que o botão «Apagar escola» chama.
   *
   * A CARÊNCIA CONTA AQUI COMO CONTA NA VARREDURA (16/11/2026). Aqui esteve escrito, com todas as
   * letras, «não há prazo a esperar» — e era verdade enquanto a carência não existia. Deixou de
   * ser no dia em que nasceu, e ninguém releu a frase: a rota apagava qualquer escola bastando
   * escrever o slug, e foi assim que ela apagou a `breu` em carência. «Não pode existir uma regra
   * e uma possibilidade de burlar a regra.»
   *
   * A DECISÃO É DA REGRA (`estadoDoExpurgo`), a mesma que a lista usa para esconder o cartão e que
   * a varredura usa para não tocar. Este `if` não é uma segunda opinião: é a MESMA função, e é
   * por isso que a lista não pode oferecer o que a rota recusa.
   *
   * O `forcar` do expurgo NÃO CONTORNA ISTO. Ele existe para uma proveniência quebrada — «o
   * registo perdeu-se e eu preciso de limpar» —, e não para saltar um prazo que se prometeu a quem
   * pagou. Um `forcar` que também saltasse a carência seria exactamente a burla que ela recusou,
   * com um nome técnico a mais.
   *
   * A ORDEM importa: o Cloudflare PRIMEIRO. Ao contrário, a escola ficaria no ar servindo um
   * pacote que o repositório já não tem. Depois o repositório, que é onde o expurgo deixa o
   * elo — a prova de que a escola existiu. As duas metades são independentes: a falha de uma
   * vai no relatório da sua etapa e não impede a outra. */
  /* O CONVITE DE RECRIAÇÃO — o clique «Recriar» manda um e-mail, e não cria a escola (16/11/2026).
   *
   * «Quando eu clicar em recriar […] envia um e-mail para o e-mail cadastrado da escola […] Lá ele
   * tem um link […] que ali ele escolhe o plano e ele cadastra a senha.» A rota é da proprietária
   * (está atrás da senha da raiz) e é ela que devolve o link — para o caso de o cadastro não ter
   * e-mail nenhum, ou de a mensagem não ter saído. */
  if (url.pathname === '/api/recriar-convite' && request.method === 'POST') {
    let corpo = {};
    try { corpo = await request.json(); } catch { corpo = {}; }
    const feito = await criarConvite({
      env, escola: corpo && corpo.escola, por: 'proprietario',
    });
    return responderJson(
      feito.ok ? feito : { ok: false, erro: feito.erro },
      feito.status || (feito.ok ? 200 : 500));
  }

  if (url.pathname === '/api/apagar-escola' && request.method === 'POST') {
    let corpo;
    try { corpo = await request.json(); } catch { corpo = null; }
    const slug = String((corpo && corpo.escola) || '').trim();
    const confirmacao = String((corpo && corpo.confirmacao) || '').trim();
    let motivo = String((corpo && corpo.motivo) || '').trim() || 'expurgada pela raiz';
    if (!slug) return responderJson({ ok: false, erro: 'informe a escola' }, 400);
    if (confirmacao !== slug) {
      return responderJson({ ok: false, erro: 'a confirmação não é o slug da escola — nada foi apagado' }, 400);
    }

    /* A CARÊNCIA ANTES DE TUDO — antes de olhar para tokens, antes de auditar, antes de tocar no
     * Cloudflare. Uma recusa tem de custar nada e não deixar rasto: se a escola não pode ser
     * apagada, nem se começa.
     *
     * O ESTADO VEM DO MESMO SÍTIO QUE A LISTA LÊ (`bastidores/<escola>/comercial`), e o regime de
     * teste da mesma função — três leituras do mesmo KV para a mesma pergunta seriam três
     * respostas à espera de divergir. */
    const veredicto = await podeExpurgar({ env, slug });
    /* O ELO DIZ QUE FOI UMA RETOMADA. Sem isto, o registo da escola guardaria mais um expurgo
     * igual aos outros, e quem o lesse amanhã não saberia que o primeiro ficou a meio. */
    if (veredicto.interrompido === true) {
      motivo = motivo + ' — conclusão de um expurgo interrompido (o KV e o ar já tinham saído)';
    }
    if (!veredicto.pode) {
      return responderJson({
        ok: false,
        expurgavel: false,
        estadoComercial: veredicto.estado,
        carenciaAte: veredicto.carenciaAte,
        restanteMs: veredicto.restanteMs,
        /* PORQUE É QUE A RETOMADA NÃO VALEU, quando foi tentada. Sem esta linha, uma escola que não
         * é de shard e uma que ainda tem chaves davam a mesma frase, e a diferença é o que fazer. */
        ...(veredicto.porque ? { expurgoInterrompido: veredicto.porque } : {}),
        erro: 'A escola «' + slug + '» não pode ser apagada agora. ' + veredicto.motivo
          + ' O expurgo acontece só sobre uma escola suspensa cuja carência venceu — e nenhum '
          + 'pedido o contorna: nem a confirmação escrita, nem o `forcar`.',
        noRepositorio: false,
        noCloudflare: false,
      }, 409);
    }

    const cfToken = env && env.CLOUDFLARE_API_TOKEN;
    const ghToken = env && env.GITHUB_TOKEN;
    // FORÇAR EXIGE DECLARAR. O mesmo contrato do `escola/expurgar.js`: quem manda apagar sobre
    // uma proveniência quebrada diz por quê, e a razão entra no elo. Não é um interruptor.
    const forcar = corpo && corpo.forcar === true;
    const motivoDoForcar = String((corpo && corpo.motivoDoForcar) || '').trim();
    const relatorio = { escola: slug, motivo, proveniencia: null, cloudflare: null, repositorio: null };

    // 1. SEM OS DOIS TOKENS NÃO SE COMEÇA. Meio expurgo é pior que nenhum: é a escola fora do
    // ar com o dado dela no sistema.
    const faltando = [];
    if (!cfToken) faltando.push('CLOUDFLARE_API_TOKEN');
    if (!ghToken) faltando.push('GITHUB_TOKEN');
    if (faltando.length) {
      relatorio.cloudflare = cfToken ? null : { erro: 'CLOUDFLARE_API_TOKEN ausente no Worker' };
      relatorio.repositorio = ghToken ? null : { erro: 'GITHUB_TOKEN ausente no Worker' };
      return responderJson(Object.assign(relatorio, { ok: false, faltando, noRepositorio: false, noCloudflare: false }), 500);
    }

    /* 0. A PROVENIÊNCIA, ANTES DE QUALQUER APAGAMENTO (07/11/2026).
     *
     * ESTA É A PRIMEIRA COISA QUE ACONTECE — antes do Cloudflare, antes do repositório. O
     * expurgo leva as âncoras (`.fipp`), e uma âncora que já não conferia com as fontes não se
     * recupera depois de apagada: perde-se a prova de que o ciclo existiu, e o registro passa a
     * dizer «expurgada» sobre uma cadeia que já estava partida. Falhando a auditoria, NADA é
     * apagado — nem o Worker. Corrigir vem primeiro.
     *
     * O `forcar` existe porque uma guarda que nunca se pode contrariar torna o expurgo
     * impossível no estado em que ele mais é preciso (o de uma escola cujo registro se perdeu).
     * Mas ele não é um interruptor: exige `motivoDoForcar`, e o motivo e os bloqueios vão para
     * o elo. O `escola/expurgar.js` local tem o mesmo contrato, com os mesmos nomes.
     */
    try {
      const auditoria = await auditarProvenienciaDaEscola({
        token: ghToken, ...doGitHub(env), ref: REF, slug,
        /* A LISTA DE SCRIPTS DE CONFIANÇA VAI JUNTO (15/11/2026): é ela que distingue «uma escola»
         * de «o shard que serve várias» — a mesma que o `excluirEscola` usa para não apagar o
         * script do shard. A pergunta é a mesma, e a resposta não pode sair de dois sítios. */
        shards: scriptsDeConfianca(env),
      });
      relatorio.proveniencia = {
        auditada: auditoria.ok,
        em: new Date().toISOString(),
        ancoras: auditoria.ancoras.map((a) => ({ caminho: a.caminho, id: a.id, hash: a.hash, tipo: a.tipo })),
        fontes: auditoria.fontes.length,
        impressao: auditoria.impressao,
        resumo: auditoria.resumo,
        fases: auditoria.fases,
      };
      if (!auditoria.ok) {
        relatorio.proveniencia.problemas = auditoria.problemas;
        if (!forcar) {
          return responderJson(Object.assign(relatorio, {
            ok: false,
            erro: 'a proveniência da escola «' + slug + '» não está em ordem — nada foi apagado. '
              + 'Corrige primeiro (reancorar, regerar os índices) e volta a tentar.',
            noRepositorio: false,
            noCloudflare: false,
          }), 409);
        }
        if (!motivoDoForcar) {
          return responderJson(Object.assign(relatorio, {
            ok: false,
            erro: 'forçar o expurgo exige declarar o motivo (`motivoDoForcar`) — nada foi apagado.',
            noRepositorio: false,
            noCloudflare: false,
          }), 400);
        }
        relatorio.proveniencia.forcada = motivoDoForcar;
      }
    } catch (err) {
      // NÃO SE APAGA O QUE NÃO SE CONSEGUIU AUDITAR. Uma falha de rede aqui é indistinguível de
      // «a proveniência está partida» do ponto de vista de quem vai apagar — e o custo de parar
      // é uma nova tentativa, enquanto o de avançar é irreversível.
      return responderJson(Object.assign(relatorio, {
        ok: false,
        erro: 'não consegui auditar a proveniência: ' + ((err && err.message) || String(err)) + ' — nada foi apagado',
        noRepositorio: false,
        noCloudflare: false,
      }), 500);
    }

    /* 1-bis. QUEM É A ESCOLA, PARA AS CARTAS (16/11/2026).
     *
     * Os endereços que recebem a despedida são lidos AGORA, e não no fim: a limpeza do KV apaga
     * `bastidores/<slug>/` inteiro, e com ele o cadastro que guarda o e-mail da escola. Procurá-lo
     * depois seria procurá-lo numa gaveta que já foi para o lixo — e a carta não sairia exactamente
     * no caso em que é mais devida.
     *
     * NADA AQUI FAZ FALHAR NADA: um elo ilegível ou um cadastro ausente dão carta sem endereço e um
     * desfecho que o diz, e não uma escola por apagar. */
    let eloDoExpurgo = null;
    let paraAsCartas = null;
    let nomeDaEscola = null;
    try {
      eloDoExpurgo = await eloDaEscola({ token: ghToken, slug, env });
      const quem = eloDoExpurgo ? responsavelDoInventario(eloDoExpurgo) : { slug: '' };
      const cadastroDaVez = await lerCadastroDaEscola(env, slug);
      const paraOMail = await cadastroParaOMail({
        env, escola: slug, professor: quem.slug, nome: null, registo: cadastroDaVez,
      });
      paraAsCartas = {
        contatos: cadastroDaEscola.destinatarios(paraOMail),
        professor: quem.nome || quem.slug || null,
        professorSlug: quem.slug || null,
      };
      /* O NOME QUE SE ESCREVE é o do cadastro (é o que a pessoa reconhece), e o slug é o último
       * recurso — mas nunca «undefined»: uma carta que não sabe o nome da escola que despediu é
       * pior do que uma carta com o endereço dela dentro. */
      nomeDaEscola = String(
        (cadastroDaVez && cadastroDaVez.escolaNome)
        || (eloDoExpurgo && eloDoExpurgo.escola)
        || slug);
    } catch (erro) {
      paraAsCartas = { contatos: [], professor: null, professorSlug: null };
      nomeDaEscola = slug;
    }

    /* 1-ter. A IDENTIDADE FISCAL, GUARDADA ANTES DE SER APAGADA (23/11/2026, à noite).
     *
     * A MESMA LEITURA DO PASSO ACIMA, e a mesma razão — só que o que estava a perder-se não era o
     * endereço da carta: era o CNPJ. «Eu preciso de uma lista […] saber qual é o CNPJ dela e me
     * mexer atrás dela»: expurgar apagava o cadastro inteiro, e com ele a única forma de cobrar
     * quem deve ou de acionar quem deve.
     *
     * A chave fica FORA dos prefixos da escola (`cadastros/<slug>`), e é isso que a faz sobreviver
     * à limpeza que vem a seguir. Ver `guardarCadastroDoExpurgo`.
     *
     * NÃO FAZ FALHAR O EXPURGO: ela decidiu expurgar, e um erro a guardar o registo não é razão
     * para não o fazer. O desfecho vai no relatório. */
    try {
      relatorio.cadastro = await guardarCadastroDoExpurgo({
        env, slug, elo: eloDoExpurgo, motivo, quando: new Date().toISOString(),
      });
    } catch (err) {
      relatorio.cadastro = { ok: false, erro: (err && err.message) || String(err) };
    }

    /* 1-quater. O EXPURGO PARCIAL, QUANDO A ESCOLA DEVE (27/11/2026).
     *
     * «A gente precisa de um expurgo parcial para poder liberar espaço. […] o contrato, a dívida e os
     * dados da escola não podem ser expurgados, nesse caso de inadimplência.»
     *
     * A ORDEM É DELIBERADA, e ela é uma medição e não uma preferência: o expurgo apaga por prefixo,
     * e `prefixosDaEscola` alcança `bastidores/<slug>/comercial`. Sem o contrato, a rota de pagamento
     * (`/api/financeiro/mensalidade`) recusa com «escola desconhecida: não tem contrato» — o único
     * caminho de registar o pagamento fecha-se, e a dívida fica IMPOSSÍVEL DE COBRAR pelo sistema.
     * Medido a 27/11/2026: com o contrato apagado, `dividaDaSituacao` ainda vê a dívida (o registo
     * parcial vive no livro) e a recriação fica travada por ela — beco sem saída nos dois sentidos.
     *
     * A DÍVIDA É CALCULADA AQUI, ANTES DE QUALQUER APAGAMENTO, e pela mesma função que a lista das
     * apagadas usa (`mensalidades.dividaDaSituacao`): um sítio a responder «há dívida?».
     *
     * O QUE SE PRESERVA, e é só isto: o registo comercial — plano, valor, `criadoEm`. A dívida
     * (`financeiro/mensalidades`) e o cadastro (`cadastros/<slug>`) já sobrevivem por construção,
     * porque vivem FORA dos prefixos da escola. Um expurgo parcial sem dívida não existe: uma escola
     * que saiu em dia não leva o contrato para trás, e a carta do expurgo continua a ser verdade.
     *
     * SE A LEITURA FALHAR, PRESERVA-SE. A dúvida, aqui, não pode custar a cobrança: guardar uma
     * chave pequena a mais é reversível no dia seguinte; apagá-la não é. */
    let expurgoParcial = null;
    try {
      let comercialDaVez = null;
      try { comercialDaVez = await lerComercial(env && env.PADD_KV, slug); } catch (erro) { comercialDaVez = null; }
      const livroDaVez = await mensalidades.lerLivro(env && env.PADD_KV);
      const divida = mensalidades.dividaDaSituacao(mensalidades.situacaoDaEscola({
        escola: slug, contrato: comercialDaVez, livro: livroDaVez,
      }));
      /* O CONTRATO FICA SEMPRE, E NÃO SÓ QUANDO HÁ DÍVIDA (08/12/2026).
       *
       * A regra de 27/11 preservava `bastidores/<escola>/comercial` quando a escola saía devendo —
       * é ele que faz a dívida continuar cobrável. Mas o contrato é mais do que a dívida: é o
       * PLANO, o VALOR, a FRANQUIA e a data de assinatura, e é isso que a página do financeiro
       * desenha na conta de uma escola apagada («as apagadas entram, e com a marca», 23/11). Sem
       * ele, a conta de uma escola que existiu diz «a aguardar · Plano: — · Mensalidade: —», que é
       * uma linha a mentir sobre um contrato que houve.
       *
       * O QUE ISSO PARTIU, medido na produção a 08/12/2026: as duas escolas expurgadas (que não
       * deviam nada, porque nunca foram cobradas) perderam o contrato, e o financeiro do
       * `danca.padd.com.br` ficou sem plano, sem mensalidade e sem franquia — enquanto o mesmo
       * ecrã na leaf mostrava tudo. A pergunta «esta escola devia?» governava a de «o que é que ela
       * contratou?», e são duas perguntas diferentes.
       *
       * O `divida` continua a ir para o relatório e para o elo: o que muda é deixar de ser a
       * CONDIÇÃO de guardar o contrato. */
      const temContrato = Boolean(comercialDaVez && comercialDaVez.plano);
      expurgoParcial = {
        divida,
        preservar: temContrato ? [chaveComercial(slug)] : [],
      };
    } catch (erro) {
      expurgoParcial = {
        divida: null,
        preservar: [chaveComercial(slug)],
        erro: 'não consegui ler a dívida — o contrato foi preservado por precaução: '
          + ((erro && erro.message) || String(erro)),
      };
    }
    relatorio.parcial = expurgoParcial;

    // 2. ONDE A ESCOLA VIVE, antes de apagar qualquer coisa. O `wrangler.<slug>.jsonc` diz o
    // nome do script e o namespace do KV; sem ele não se limpa o KV — e apagar o Worker
    // deixando o dado é o pior dos mundos. Não se começa o que não se termina. (Se o config
    // não existir mesmo, a escola não está no registro e não há o que expurgar.)
    let morada = null;
    try {
      morada = await moradaDaEscola({ token: ghToken, slug, env });
    } catch (err) {
      return responderJson(Object.assign(relatorio, {
        ok: false,
        erro: 'não consegui ler wrangler.' + slug + '.jsonc: ' + ((err && err.message) || String(err)) + ' — nada foi apagado',
        noRepositorio: false,
        noCloudflare: false,
      }), 500);
    }
    if (!morada) {
      return responderJson(Object.assign(relatorio, {
        ok: false,
        erro: 'não há wrangler.' + slug + '.jsonc no repositório — não sei onde esta escola vive: nada foi apagado',
        noRepositorio: false,
        noCloudflare: false,
      }), 500);
    }
    if (!morada.legivel) {
      return responderJson(Object.assign(relatorio, {
        ok: false,
        erro: 'não consegui entender wrangler.' + slug + '.jsonc — não sei onde esta escola vive: nada foi apagado',
        morada,
        noRepositorio: false,
        noCloudflare: false,
      }), 500);
    }

    // 3. O CLOUDFLARE PRIMEIRO. Ao contrário, a escola ficaria no ar servindo um pacote que o
    // repositório já não tem. O KV é limpo pelos prefixos da ESCOLA (`<slug>/` e
    // `bastidores/<slug>/`) — a regra mora em `prefixosDaEscola`, para o Cron do andaime e
    // esta rota limparem a mesma coisa. `namespaceId: null` (config lido, sem bloco de KV) é
    // «não havia o que limpar»; ausência de namespace seria «não sei onde vive», e aí já não
    // se teria chegado aqui.
    try {
      relatorio.cloudflare = await excluirEscola({
        token: cfToken,
        accountId: contaDoCloudflare(env),
        slug,
        worker: morada.worker || slug,
        kv: {
          namespaceId: morada.kvNamespaceId || null,
          prefixos: prefixosDaEscola(slug),
          /* O EXPURGO PARCIAL (27/11/2026): quando a escola sai devendo, o registo comercial fica —
           * é ele que faz a dívida continuar cobrável. Ver o comentário do passo 1-quater. */
          preservar: (expurgoParcial && expurgoParcial.preservar) || [],
        },
        scripts: scriptsDeConfianca(env),
        mapaKv: env && env.PADD_KV,
      });
      relatorio.cloudflare.morada = morada;
    } catch (err) {
      relatorio.cloudflare = { erro: (err && err.message) || String(err), morada };
    }

    /* 3-bis. O LIVRO DO FINANCEIRO **NÃO SE TOCA** (23/11/2026, à tarde).
     *
     * A limpeza da escola por prefixo não alcança `financeiro/mensalidades` — é uma chave com a
     * lista de TODAS as escolas —, e é assim que deve ser: a linha do livro é o registo
     * contabilístico, e é o que sobrevive para dizer que aquela escola pagou, quanto e até quando.
     * O que se apaga é o dado que a serve; o que ela pagou é história da operação.
     *
     * Este passo existiu ao contrário durante uma tarde. Ver o cabeçalho de
     * `desfechoDoKvParaOElo` para o que a levou a corrigir, e o `REGISTRO.md` de 23/11/2026.
     */

    // 4. O REPOSITÓRIO. O desfecho do KV vai JUNTO: se a limpeza das chaves não se completou,
    // a pendência fica gravada no elo do expurgo — e é de lá que a retomada a lê, quando a
    // escola já não existe em lugar nenhum (`wrangler.<slug>.jsonc` sai neste mesmo commit).
    //
    // O DESFECHO SAI DE `desfechoDoKvParaOElo`, e não de um `?:` sobre `cloudflare.kv`
    // (01/11/2026): o `?:` devolvia `null` quando a metade Cloudflare LANÇAVA, e o elo ficava
    // sem bloco `kv` — indistinguível de «não havia o que limpar». Ver a função.
    const desfechoKv = desfechoDoKvParaOElo({ cloudflare: relatorio.cloudflare, morada, slug });
    try {
      relatorio.repositorio = await apagarEscolaDoRepo({
        token: ghToken, ...doGitHub(env), ref: REF, slug, confirmacao, motivo,
        kv: desfechoKv,
        /* O DNS E A ROTA (08/12/2026) — a pendência que antes morria com a escola. */
        endereco: desfechoDoEnderecoParaOElo({ cloudflare: relatorio.cloudflare, env }),
        // A PROVENIÊNCIA VAI PARA O ELO. É o que sobra das âncoras depois de apagadas: o que
        // existia, com que hashes, e a impressão do conjunto — ver `comElo`.
        proveniencia: relatorio.proveniencia,
        /* O ELO APRENDE QUE O EXPURGO FOI PARCIAL (27/11/2026): o que ficou de propósito vai
         * escrito ao lado do que saiu, senão «guardou porque devia» e «falhou a meio» ficam
         * indistinguíveis. */
        parcial: Boolean(expurgoParcial && expurgoParcial.preservar && expurgoParcial.preservar.length),
        preservado: (expurgoParcial && expurgoParcial.preservar) || [],
      });
    } catch (err) {
      relatorio.repositorio = { erro: (err && err.message) || String(err) };
    }

    const noRepositorio = Boolean(relatorio.repositorio && relatorio.repositorio.ok);
    const noCloudflare = Boolean(
      relatorio.cloudflare && relatorio.cloudflare.script && relatorio.cloudflare.script.ok
    );
    // O KV entra na CONTA: uma escola que sai do ar e do registro, mas deixa o dado dela no
    // sistema, NÃO foi expurgada — e a manchete da página não pode dizer que foi. Sem isto,
    // o relatório dava verde e a linha do KV, em vermelho, logo abaixo: a contradição que o
    // dono do produto acabou de encontrar.
    //
    // E a conta passa a ser a do DESFECHO (01/11/2026), não a de `cloudflare.kv`: com a
    // metade Cloudflare lançada, `cloudflare.kv` é `undefined`, `kvFalhou` era `false` e a
    // rota respondia `ok: true` sobre chaves que ninguém tinha tocado.
    const kvFalhou = Boolean(desfechoKv && desfechoKv.ok === false);
    const ok = noRepositorio && !kvFalhou;

    /* 5. AS DUAS CARTAS, DEPOIS DE A ESCOLA SAIR (16/11/2026).
     *
     * «Quando eu expurgar uma escola, tem que disparar um e-mail para mim […] e outro para o
     * professor e para a escola […] avisando que a escola foi removida completamente do sistema.»
     *
     * SÓ QUANDO O EXPURGO SE COMPLETOU (`ok`), e a razão é a frase que a carta diz: «removida
     * completamente». Um expurgo que deixou o dado no KV, ou que não tirou a escola do
     * repositório, não é isso — e mandar a despedida sobre uma remoção que não aconteceu seria
     * dizer à escola uma coisa falsa, com o agravante de a escola poder continuar a abrir.
     * A recusa (e a carência) também não manda carta: quem tenta apagar e é recusado não perdeu
     * nada, e um e-mail de despedida por cada clique recusado seria um susto por engano.
     *
     * NÃO FAZ FALHAR O EXPURGO — a escola já não existe; o que faltar viaja no relatório. */
    if (ok) {
      try {
        relatorio.cartas = await avisarDoExpurgo({
          env,
          escola: slug,
          nome: nomeDaEscola,
          quando: new Date().toISOString(),
          professor: paraAsCartas && paraAsCartas.professor,
          contactos: (paraAsCartas && paraAsCartas.contatos) || [],
          /* O NÚMERO VEM DO RELATÓRIO DO REPOSITÓRIO (`totalApagado`, e `apagados` a lista): é o
           * que dá à carta o facto «removidos N arquivos», e não uma contagem inventada aqui. */
          apagados: (relatorio.repositorio
            && (Number(relatorio.repositorio.totalApagado)
              || (Array.isArray(relatorio.repositorio.apagados) ? relatorio.repositorio.apagados.length : 0)))
            || 0,
          kv: desfechoKv,
          proveniencia: relatorio.proveniencia,
          motivo,
        });
      } catch (erro) {
        relatorio.cartas = { erro: (erro && erro.message) || String(erro) };
      }
    }

    return responderJson(
      Object.assign(relatorio, { ok, noRepositorio, noCloudflare, kvFalhou }),
      ok ? 200 : 500
    );
  }

  // ---------------------------------------------------------------------------
  // A RETOMADA DA LIMPEZA DO KV. O expurgo tem duas metades — o Cloudflare (subdomínio,
  // Worker, chaves) e o repositório — e elas podem separar-se: em 19/10/2026 a cota diária
  // do `kv.list` acabou a meio, e a escola `calango` saiu do ar e do registro deixando o
  // dado no KV. Sem esta rota, a pendência era irrecuperável: a escola já não existe em
  // lugar nenhum de onde se possa deduzir o namespace (o `wrangler.<slug>.jsonc` foi
  // apagado no mesmo commit). Com ela, a limpeza é retomada a partir do ELO — o índice da
  // escola, que o expurgo preserva de propósito, guarda o namespace, os prefixos e o
  // instante em que a metade do KV falhou.
  // ---------------------------------------------------------------------------
  if (url.pathname === '/api/expurgar-kv' && request.method === 'POST') {
    let corpo;
    try { corpo = await request.json(); } catch { corpo = null; }
    const slug = String((corpo && corpo.escola) || '').trim();
    const confirmacao = String((corpo && corpo.confirmacao) || '').trim();
    if (!slug) return responderJson({ ok: false, erro: 'informe a escola' }, 400);
    if (confirmacao !== slug) {
      return responderJson({ ok: false, erro: 'a confirmação não é o slug da escola — nada foi apagado' }, 400);
    }
    const cfToken = env && env.CLOUDFLARE_API_TOKEN;
    const ghToken = env && env.GITHUB_TOKEN;
    if (!cfToken || !ghToken) {
      return responderJson({ ok: false, erro: 'faltam tokens no Worker (CLOUDFLARE_API_TOKEN e GITHUB_TOKEN)' }, 500);
    }

    let pendencia = null;
    try {
      pendencia = await pendenciaDoKv({ token: ghToken, ...doGitHub(env), ref: REF, slug });
    } catch (err) {
      return responderJson({ ok: false, erro: 'não consegui ler o índice da escola: ' + ((err && err.message) || String(err)) }, 500);
    }
    if (!pendencia) {
      return responderJson({ ok: true, escola: slug, nadaPendente: true,
        nota: 'não há expurgo pendente no KV para esta escola' });
    }
    /* SEM NAMESPACE NO ELO, PROCURA-SE A MORADA (22/11/2026).
     *
     * O elo de uma escola expurgada antes de 16/11 pode não ter o namespace: o expurgo de então
     * gravava `null` para as escolas de shard, e `null` ali queria dizer «não havia o que limpar».
     * Recusar com «não sei onde limpar» era a resposta antiga — verdadeira e inútil, porque a
     * morada É sabível: `moradaDaEscola` lê o shard do índice e o namespace do
     * `wrangler.<shard>.jsonc`, que é a mesma leitura que o expurgo passou a fazer a 16/11.
     *
     * E A RECUSA CONTINUA A EXISTIR para o caso em que ela também não sabe: sem namespace na
     * morada, não se apaga nada — um id inventado apagaria as chaves de OUTRA escola, e o prefixo
     * protege as chaves, não a fronteira. */
    let namespaceDoKv = pendencia.namespaceId;
    if (!namespaceDoKv) {
      let morada = null;
      try { morada = await moradaDaEscola({ token: ghToken, slug, env }); } catch (err) { morada = null; }
      namespaceDoKv = (morada && morada.kvNamespaceId) || null;
    }
    if (!namespaceDoKv) {
      return responderJson({
        ok: false, escola: slug, pendencia,
        erro: 'o elo do expurgo não guardou o namespace do KV, e a morada desta escola também não o '
          + 'declara — não sei onde limpar, e não se apaga a chaves de outra escola',
      }, 500);
    }

    let kv = null;
    try {
      kv = await apagarChavesDeEscola({
        token: cfToken,
        accountId: contaDoCloudflare(env),
        namespaceId: namespaceDoKv,
        prefixos: pendencia.prefixos || prefixosDaEscola(slug),
        prefixo: null,
        slug,
      });
      /* ── E O LIVRO DO FINANCEIRO NÃO ENTRA AQUI, DE PROPÓSITO (23/11/2026, à tarde) ───────
       *
       * Ele esteve, entre 17 e 23/11: esta retomada apagava as linhas da escola no livro das
       * mensalidades. A regra mudou — «A parte financeira não pode expurgar, ela fica para
       * histórico» —, e o que a retomada termina é a limpeza das CHAVES da escola, e mais nada.
       * A linha do livro não é chave da escola: é o registo do que ela pagou. */
    } catch (err) {
      kv = { ok: false, erro: (err && err.message) || String(err) };
    }

    // Resolvido: o elo ganha a linha da retomada (o passado não se reescreve). Ainda não
    // resolvido: a pendência FICA, e a próxima tentativa parte do mesmo lugar.
    let registro = null;
    if (kv && kv.ok === true) {
      try {
        const indiceAtual = await lerArquivo({ token: ghToken, ...doGitHub(env), ref: REF, caminho: 'escola/' + slug + '/indice.json' });
        const novo = comResolucaoDoKv(indiceAtual, { resultado: kv });
        registro = await atualizarIndiceDaEscola({
          token: ghToken, ...doGitHub(env), ref: REF, slug, conteudo: novo,
        });
      } catch (err) {
        registro = { ok: false, erro: (err && err.message) || String(err) };
      }
    }

    const ok = Boolean(kv && kv.ok === true);
    return responderJson(Object.assign({ escola: slug, pendencia, kv, registro }, { ok }), ok ? 200 : 500);
  }

  if (url.pathname === '/api/criar-escola' && request.method === 'POST') {
    return responderCriacao(request, env, { origem: 'painel', exigirCadastro: false });
  }

  // O resto → o ASSETS (a apresentação «Sistema Lastro» em raiz/index.html e o assets/).
  // O `run_worker_first` fez o Worker rodar antes do estático; aqui ele devolve o
  // estático que existe — e só cai no 404 quando não há. O freio de senha já foi
  // aplicado no topo: nada do ASSETS é servido sem autorização.
  if (env.ASSETS && typeof env.ASSETS.fetch === 'function') {
    // A PÁGINA `/` É O PAINEL (22/10/2026). Ela continua a ser a apresentação versionada — com
    // as ações na coluna da esquerda —, e o bloco «Escolas do sistema» entra por um marcador que
    // `tools/gerar-raiz.sh` preserva (ele regera só o corpo de `.conteudo`, e o marcador está
    // fora dele).
    //
    // O BLOCO É ESTÁTICO DESDE 22/10/2026, e por isso esta página DEIXOU DE LER O REPOSITÓRIO.
    // Ele explica o que cada lista mostra e leva a ela; as listas vivem nas suas páginas, e os
    // atalhos na coluna das ações. Duas consequências: `/` abre sempre — mesmo com o índice
    // ilegível ou sem `GITHUB_TOKEN`, que é o que a página que cria escolas precisa; e não há
    // espera de rede nenhuma para servir a entrada do sistema.
    //
    // O ÍNDICE entra depois do bloco porque lê os títulos do HTML já montado.
    if (url.pathname === '/' || url.pathname === '/index.html') {
      // O MESMO `servirAPagina` DO MODO PÚBLICO, com a marca do painel — uma função, duas portas.
      return servirAPagina(request, env, { modo: 'dono' });
    }
    return env.ASSETS.fetch(request);
  }
  return new Response('não encontrado', { status: 404 });
}

// `moradaDaEscola` sai para fora porque é a pergunta «onde esta escola vive?» — a que o
// expurgo faz ANTES de apagar qualquer coisa, e a única que pode ser respondida sem apagar
// nada. Exportada, ela é provável no runtime real (o defeito que ela sofreu — `Buffer` num
// runtime que não o tem — passou por todos os testes em Node sem ser visto).
module.exports = {
  fetch, scheduled, expurgar, moradaDaEscola, validarCriacaoEscola, tituloDoSlug,
  desfechoDoKvParaOElo,
  desfechoDoEnderecoParaOElo,
  /* OS RESTOS DO EXPURGO (23/11/2026). As duas metades que o prefixo não alcança — o livro do
   * financeiro, que é uma chave de todas as escolas, e a cache do monitor, que só acrescentava —
   * foram corrigidas por medição: a `breu` saiu e as duas continuaram a falar dela. Exportadas
   * porque são REGRA e a prova tem de as afirmar sem subir o Worker. */
  podarChavesDeEscolasMortas,
  /* A IDENTIDADE FISCAL QUE SOBREVIVE AO EXPURGO (23/11/2026): `guardarCadastroDoExpurgo` escreve
   * antes de o KV ser limpo, `lerCadastroHistorico` lê depois, e `dadosDasEscolas` é o que a aba
   * nova do Financeiro mostra. Exportadas porque são regra — e a prova tem de as exercer sem subir
   * o Worker nem tocar no Cloudflare. */
  guardarCadastroDoExpurgo, lerCadastroHistorico, chaveDoCadastroHistorico, dadosDasEscolas,
  herdarCadastroDoExpurgo, identidadeDoExpurgo,
  /* O NOME QUE A ESCOLA DECLAROU, E NÃO O SLUG (26/11/2026). Exportada pela mesma razão das de
   * cima: é REGRA, não desenho — decide que nome um ecrã escreve, e é ela que impede o parêntesis
   * repetido («breu (breu)») e a mesma escola com dois nomes consoante a página. A prova exerce-a
   * com um KV de mentira, sem subir o Worker. */
  nomesDasEscolas, nomesDasFichas, extratoComNomes,
  lerContatoDoProfessor,
  /* A REGRA DA CONTAGEM DO PAINEL (04/12/2026) — qual testemunha fala, e em que ordem. Exportada
   * como as de cima: é REGRA, e a prova exerce-a sem subir o Worker. */
  contagemParaOPainel,
  // AS DUAS PORTAS E O QUE AS SEPARA (25/11/2026). Exportadas porque são a REGRA que a prova tem
  // de medir sem um Worker à frente: «este pedido é do público ou do proprietário?» decide o que
  // se serve e o que se recusa, e uma regra que só se testa em produção descobre-se em produção.
  responderCriacao, gravarCadastro, mandarBoasVindas, ehPaginaPublica, servirAPagina,
  /* A CAPTURA DA REDE NO ACTO DA CRIAÇÃO (11/12/2026) — exportada porque é ela que se mede: o
   * `responderCriacao` inteiro exige um Cloudflare à frente, e a parte que pode partir-se em
   * silêncio é esta. */
  capturarARedeDaCriacao,
  /* A ESCOLA QUE NASCE DE UM LINK (25/11/2026 — F3). `receberAVisita` é exportada porque recebe as
   * dependências (`deps.responderCriacao`) e é isso que permite à prova exercer a reserva, o gasto
   * e a libertação SEM um Cloudflare à frente — que é a única forma de medir o que acontece quando
   * a criação falha a meio. */
  receberAVisita, respostaDaVisita,
  removerDoPainel, marcarPagina, lerComercial, gravarComercial, chaveComercial, ESTADOS_COMERCIAL,
  hostDoProprietario, urlDaPaginaPublica,
  /* O FINANCEIRO E A CARÊNCIA (25/11/2026). Exportados pela mesma razão dos de cima: a conta dos
   * três meses e a regra «o KV manda, o segredo responde» são regras, e uma regra que só se mede
   * em produção descobre-se em produção — com o dinheiro de alguém no meio. */
  lerPix, gravarPix, lerDescontos, concederDesconto, retirarDesconto,
  carenciaAte, MESES_DE_CARENCIA,
  /* AS COBRANÇAS PIX (25/11/2026). `lerCobrancas` é exportado porque a prova tem de medir a
   * degradação — um KV com lixo não pode impedir o financeiro de abrir — sem subir o Worker. */
  lerCobrancas, gravarCobrancas, chaveDasCobrancas,
  /* O REGIME DE TESTE É DECLARADO, E NÃO ADIVINHADO (16/11/2026). A prova tem de poder dizer com
   * que régua o expurgo mediu — e um número lido de uma variável local não se afirma de fora. */
  CARENCIA_DE_TESTE_MINUTOS, descricaoDaCarencia, escolasConhecidas,
  /* A REGRA DO EXPURGO É EXPORTADA PORQUE É UMA REGRA (16/11/2026). Três chamadores — a lista, a
   * rota que apaga e a varredura —, e a prova tem de poder afirmar os três sem subir o Worker. */
  estadoDoExpurgo, regimeDeTeste, CHAVE_DO_REGIME,
  podeExpurgar, expurgoInterrompido,
  /* O VEREDICTO DA LISTA DAS VIVAS (16/11/2026). Exportado porque a etiqueta «pode apagar» é a
   * ponta visível da mesma regra: a escola re-habilitada conserva o `desabilitadaEm` (facto) e não
   * pode conservar a etiqueta. A prova tem de poder medir a linha desenhada sem subir o Worker. */
  comercialDaLista,
  /* A JANELA ENTRE A ESCOLA E O ÍNDICE (16/11/2026). Exportada porque a regra «isto é uma escola a
   * nascer, e não o resto de uma criação que falhou» é exactamente o tipo de regra que se mede na
   * bancada e não em produção — onde o sintoma é a lista vazia de quem acabou de criar a escola. */
  escolasANascer, enderecoDaAdministracao,
  /* A RECRIAÇÃO E A SUA JANELA (16/11/2026). Exportadas porque são REGRA, não tela: a janela
   * («o registo comercial é posterior ao expurgo») decide o que as duas listas mostram, e a
   * recriação é o gesto que a abre. Uma prova que só a pudesse exercer em produção descobri-la-ia
   * em produção — com a escola de alguém no meio. */
  recriarEscola, reconstruindo,
  /* O CONVITE E AS SUAS DUAS PONTAS (16/11/2026). `criarConvite` é o clique da proprietária;
   * `lerConvite` é o que a página pública confere antes de mostrar um campo. Exportados porque
   * o token é a única autenticação de uma rota pública — e uma autenticação que só se mede em
   * produção descobre-se em produção. */
  criarConvite, lerConvite, chaveDoConvite,
  /* AS DUAS CARTAS DO EXPURGO, exportadas pela mesma razão (16/11/2026): o que se quer afirmar é
   * «a escola recebe uma despedida e a administração recebe o relatório», e isso é uma pergunta
   * sobre mensagens compostas e endereços — não sobre pixels. Medir isto em produção exigiria
   * apagar uma escola a cada ensaio. */
  avisarDoExpurgo,
  /* A LEITURA DO RETRATO, exportada pela mesma razão (16/11/2026): o que se quer afirmar é «este
   * commit é o último estado da escola», e isso é uma pergunta sobre o repositório — não sobre
   * pixels. Medir isto pela página exigiria um convite a cada ensaio. */
  lerRetratoDaEscola,
  /* O EXTRATO DO PAINEL, exportado a 17/11/2026 para a prova poder compará-lo com o da ESCOLA. O
   * defeito que ela apanhou — «não consegui informar o pagamento» — vivia na diferença entre as
   * duas leituras: a mesma pergunta («que meses há?») respondida de duas maneiras. Só se mede
   * comparando as duas, e comparar exige as duas em mãos. */
  extratoDasEscolas, lerEnsaio,
};

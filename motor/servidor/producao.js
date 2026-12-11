'use strict';

/**
 * producao.js — a PONTE de PRODUÇÃO (o Worker de cada ESCOLA).
 *
 * O Worker de produção serve, na MESMA origem, três coisas:
 *   1. o pacote do ciclo (o ASSETS, asset-first);
 *   2. o lançamento da aula (POST /api/receber, na raiz — o `lancamento.html`);
 *   3. a PORTA de elicitação, sob `/plano-observacao/`.
 *
 * A porta é a MESMA do experimento — as rotas agnósticas de `rotas.js` —, mas
 * vive num SUBDIRETÓRIO do ASSETS (`plano-observacao/`): o conteúdo, o esquema,
 * o PO, o prompt, a identidade e os estáticos da porta ficam lá, e a ponte
 * `cloudflare.js` os lê com o prefixo. O PADD_KV é o MESMO (produção) — os
 * cadastros, o cartão da geração e o lançamento caem na mesma família de chaves (os
 * envelopes já não: eles vão para o acervo do repositório desde 20/10/2026).
 *
 * A fronteira: este módulo só DECIDE para onde vai o pedido (porta × lançamento
 * × pacote) e retira o prefixo da porta antes de despachar. Nenhuma lógica de
 * elicitação vive aqui.
 */

const { fetch: portaFetch } = require('./cloudflare.js');
const bastidores = require('./bastidores.js');
/* A SONDA DO NAVEGADOR (09/12/2026) — o instrumento que mede o que o navegador embutido do
 * WhatsApp guarda, e que decide se o código de seis dígitos se pede uma vez ou sempre. É
 * TEMPORÁRIA: `sonda-do-navegador.ativa()` só devolve `true` quando o `AMBIENTE` é `leaf`, e o
 * módulo explica no cabeçalho porque é que ela vive aqui e quando sai. */
const sondaDoNavegador = require('./sonda-do-navegador.js');
// A MARCA DO SISTEMA (agora um link para a raiz) e o preenchimento do slot vazio. Ver
// `comAparencia`.
const comercialDoNucleo = require('../nucleo/comercial.js');
const { MARCA, MARCA_NA_BARRA } = require('../../tools/templates/nav-html.js');
// A BARRA DE NAVEGAÇÃO — o MESMO desenho que a montagem da publicação usa (20/10/2026).
const navModulo = require('../nucleo/nav.js');
const { criarArmazenamento, carregarEstatico, passosDeGeracao, senhaDoProfessor } =
  require('./cloudflare.js');
// A CADEIA AUTOMÁTICA (09/11/2026) — a travessia que a troca/saída de aluna e a troca de
// direção de turma passam a fazer sozinhas. Monta-se só nas rotas que a pedem: carregar os
// conteúdos da porta em toda a página seria pagar quatro leituras por um gesto que não houve.
const { criarCadeia } = require('./cadeia.js');
const { criarConcluirPO } = require('./concluir-po.js');
const portaNucleo = require('../nucleo/porta.js');
// O CARIMBO É O DO MOTOR (09/11/2026): `YYYY-MM-DDTHH:MM`, no fuso da escola. O `toISOString()`
// devolve segundos e milissegundos, e o esquema do envelope recusa — o carimbo é o NOME do
// documento, e um nome com `:` e `.` não casa no padrão de id.
const { carimbarAgora } = require('../nucleo/elicitar.js');
const FUSO_PADRAO = 'America/Sao_Paulo';
const { contarSubpedidos, LIMITE_PADRAO } = require('./subpedidos.js');
// O `fontesDoCicloProntas` — a guarda que só deixa disparar com as fontes escritas.
const { fontesDoCicloProntas } = require('./geracao.js');
// AS TRÊS LISTAS DO ACERVO (24/10/2026) — a anamnese, o plano de ensino e o PO listam REGISTOS,
// e os registos vivem no KV. Ver o bloco 0.2 do `fetch`.
const listasDoAcervo = require('./listas-do-acervo.js');
/* A ESCOLA VEM DO DADO (13/11/2026) — o mapa `escolas/por-host` em KV, com cache de isolate.
 * Ver `mapa-de-escolas.js`: é o que deixa de prender a identidade da escola ao deploy. */
const mapaDeEscolas = require('./mapa-de-escolas.js');
/* QUE REPOSITÓRIO É ESTE (06/12/2026) — o beta dispararia o workflow da leaf. */
const { doGitHub } = require('./ambiente-do-github.js');
/* O NOME DO SEGREDO PODE VIR COM O SUFIXO DO AMBIENTE (07/12/2026) — ver o módulo. */
const { credenciaisDoAmbiente } = require('./credenciais-do-ambiente.js');
const { redeDoPedido } = require('../nucleo/rede-do-pedido.js');
/* UMA CHAVE POR ESCOLA, DERIVADA DE UMA MESTRA (15/11/2026) — num shard há um `env` para N
 * escolas, e a `SENHA_CRIPTO` deixou de poder viver lá com um valor por Worker. */
const chaveMestra = require('../nucleo/chave-mestra.js');
const aulasDadas = require('./aulas-dadas.js');
/* O RODAPÉ «FALE CONOSCO» TAMBÉM ESCREVE AQUI (18/11/2026). O pedido é o mesmo formulário em todas
 * as telas, e quem o serve neste Worker é o mesmo módulo que a raiz serve — não uma cópia. A caixa
 * de entrada é a MESMA chave de KV (os dois Workers partilham o namespace), e é por isso que o que
 * se escreve no site de uma escola aparece no painel dela sem sincronização nenhuma. */
const contatoDoSite = require('./contato-do-site.js');
const { respostaEstado, paginaEstado, esc } = require('./estado-html.js');
const { temProfessor, aparenciaDaEscola, IDS_DAS_PALETAS, PALETA_PADRAO } = bastidores;
// AS ESCOLAS DE TESTE — os três JSON e o preenchidor. Ver `teste-fixtures.js` e
// `teste-cliente.js`. Só a escola cujo slug termina em `teste-1/2/3` recebe isto;
// as outras não veem nem o atributo, nem o script, nem a rota.
const { numeroDoTeste, fixtureDaEscola } = require('./teste-fixtures.js');
const { SCRIPT: SCRIPT_DO_TESTE } = require('./teste-cliente.js');
// O AVISO DA GERAÇÃO — o cartão que diz o que está a ser gerado, em que passo vai e
// como terminou. Entra em TODAS as escolas (não só nas de teste): a espera é de todas.
const { SCRIPT: SCRIPT_DA_GERACAO } = require('./geracao-cliente.js');

/** Uma resposta JSON curta — a ponte não tinha uma, e a rota de teste não pede mais. */
function jsonCurto(objeto, status) {
  return new Response(JSON.stringify(objeto), {
    status: status || 200,
    headers: { 'Content-Type': 'application/json;charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

/**
 * A APARÊNCIA DA ESCOLA, APLICADA NO SERVIDOR (18/10/2026) — a decisão C15 é «a preferência
 * é da escola».
 *
 * O tema nasceu como escolha do navegador (`localStorage`) e era provisório por declaração.
 * Com a preferência na escola, ele tem de chegar **antes** de a página pintar — senão a
 * pessoa vê a pele errada e ela troca à frente dos olhos. E tem de chegar a **todos**,
 * inclusive a quem abre o documento do ciclo sem senha nenhuma.
 *
 * A injeção é cirúrgica: só o atributo no `<html>`. Nada de reescrever o HTML, nada de
 * tocar em conteúdo — e se a página não for HTML, a resposta passa intacta. O
 * `data-modo-fonte="escola"` diz de quem é a decisão: é ele que faz o `assets/nav.js` não
 * aplicar por cima a memória de um navegador usado antes.
 *
 * O `content-length` sai porque o corpo mudou de tamanho; mantê-lo truncaria a página.
 * O `content-encoding` também: o corpo já foi lido e descomprimido pelo `text()`.
 *
 * DOIS EIXOS (18/10/2026): além do modo, a **família de cores**. A ponte passa a receber o
 * par `{modo, paleta}` e a repor os dois atributos — porque o pacote do ciclo e a porta são
 * servidos por aqui, e uma família que valesse só nos Bastidores não seria «da escola».
 */
/**
 * A POLÍTICA DE CACHE DO QUE A ESCOLA SERVE (24/11/2026).
 *
 * O QUE ESTAVA, medido ao vivo em `breu.padd.com.br` antes desta mudança:
 *
 *   `cache-control: public, max-age=0, must-revalidate`  — em TUDO: na página do plano (50 KB),
 *   na aula (46 KB), na folha (16 KB) e no `style.css` (195 KB).
 *
 * `max-age=0` com `must-revalidate` quer dizer: «não uses o que tens; pergunta sempre». Com o
 * `etag` que o ASSETS manda, a resposta a essa pergunta é um 304 pequeno — barato, mas é uma
 * ida ao servidor por cada recurso em cada navegação, e são dezenas por página.
 *
 * A DISTINÇÃO QUE FALTAVA, e é a única que interessa: **uma página e uma folha de estilo não
 * mudam à mesma velocidade**. A página diz o que o professor fez na aula de ontem e muda a cada
 * geração; a folha muda quando alguém mexe na identidade visual, que é raro e é um gesto
 * deliberado.
 *
 * ── E PORQUE NÃO `immutable` ────────────────────────────────────────────────────────────────
 * `immutable` promete que a URL nunca muda de conteúdo, e é verdade só para nomes com hash
 * (`style.a1b2c3.css`). Os nossos não têm hash: `style.css` é `style.css` para sempre. Prometer
 * imutabilidade sobre um nome estável é a forma mais eficiente de servir uma folha velha durante
 * um ano.
 *
 * ── E PORQUE `stale-while-revalidate` ───────────────────────────────────────────────────────
 * Uma cache longa sem ele deixa o browser a mostrar a folha antiga **até expirar**. Com ele, o
 * browser usa a cópia que tem e vai buscar a nova **em paralelo**, para a navegação seguinte. É
 * o que faz a cache longa ser segura num sítio que muda por deploy e não por URL.
 */
const CACHE_DA_PAGINA = 'public, max-age=60, must-revalidate';
/* O CÓDIGO E A FOLHA NÃO PODEM ENVELHECER DEPOIS DA PÁGINA (04/12/2026, medido duas vezes).
 *
 * O raciocínio de 24/11 pressupunha que «a folha muda quando alguém mexe na identidade visual, que
 * é raro». Não é o que acontece neste repositório: a folha, os scripts e a marcação que eles
 * desenham mudam **no mesmo commit**. Com a página em `max-age=60` e o `style.css` a um dia, o
 * resultado medido foi um formulário novo desenhado por uma folha de ontem — `class="visto"` sem
 * regra nenhuma é um `<span>` vazio, invisível, e a borda verde do bloco também não existe.
 *
 * CINCO MINUTOS ainda era tempo a mais (ela viu o defeito outra vez dentro dos cinco). O que
 * resolve é a combinação de duas coisas: o **carimbo na URL** (ver `comAparencia`), que muda o
 * nome do recurso quando o conteúdo muda, e este `max-age=0, must-revalidate` para o que é
 * CÓDIGO — o browser guarda, mas pergunta sempre, e a resposta é um 304 pequeno quando nada mudou.
 *
 * AS FONTES E AS IMAGENS NÃO ENTRAM AQUI. Elas não desenham comportamento, não mudam com o código
 * e são as peças grandes: continuam com o cache longo, porque obrigá-las a revalidar seria pagar
 * por nada em cada navegação. */
const CACHE_DO_ASSET = 'public, max-age=0, must-revalidate';
const CACHE_DO_ASSET_ESTAVEL = 'public, max-age=31536000, stale-while-revalidate=604800';

/** O que é código (folha, script) e o que é peça estável (fonte, imagem) — a distinção que decide
 * o cache. Um `.css`/`.js` muda com a marcação; uma fonte não muda nunca. */
const EXTENSOES_DE_CODIGO = /\.(css|js|mjs)$/i;

/** As extensões que uma deploy muda de uma vez por todas — o resto é página. */
const EXTENSOES_ESTAVEIS = /\.(css|js|mjs|woff2?|ttf|otf|eot|svg|png|jpe?g|gif|webp|avif|ico)$/i;

/**
 * O CACHE DE UMA RESPOSTA, decidido pelo CAMINHO e pelo TIPO — e o único sítio que o decide.
 *
 * Só se toca no que é `200`: um 404 não se guarda (a página que não existe passa a existir no
 * deploy seguinte, e uma cache de 404 durante um dia é o pior resultado possível desta mudança),
 * e um 302 já traz `no-store` de quem o emitiu.
 *
 * `assets/` com extensão estável → longo; `.json` → curto, porque o `nav.json` e o `ciclos.json`
 * mudam por geração e são lidos por JavaScript, não por um `<link>`; tudo o resto → curto.
 */
function comCache(resposta, caminho) {
  if (!resposta || resposta.status !== 200) return resposta;
  const tipo = String(resposta.headers.get('content-type') || '').toLowerCase();
  const p = String(caminho || '');
  const emAssets = /(^|\/)assets\//.test(p);
  const estavel = EXTENSOES_ESTAVEIS.test(p);
  let politica = CACHE_DA_PAGINA;
  if (emAssets && estavel) politica = EXTENSOES_DE_CODIGO.test(p) ? CACHE_DO_ASSET : CACHE_DO_ASSET_ESTAVEL;
  // Um JSON nunca ganha cache longo, mesmo debaixo de `assets/`: é dado, e é lido por código.
  if (/\.json$/i.test(p) || tipo.indexOf('application/json') === 0) politica = CACHE_DA_PAGINA;
  const cabecalhos = new Headers(resposta.headers);
  cabecalhos.set('Cache-Control', politica);
  return new Response(resposta.body, {
    status: resposta.status, statusText: resposta.statusText, headers: cabecalhos,
  });
}

/**
 * AS RAÍZES DE CAMINHO QUE SÃO DESTA APLICAÇÃO — e a lista é FECHADA, não uma heurística.
 *
 * PORQUE É QUE NÃO BASTA «prefixar tudo o que começa por barra» (06/12/2026). Foi o que eu tentei
 * primeiro, e o que me travou foi medir: dentro do JavaScript dos Bastidores há **expressões
 * regulares** literais — `/g`, `/\s+/`, `/^f([0-9]+/`, `/[\u0300-\u036f]/`. Prefixá-las não
 * estragaria um link: estragaria o CÓDIGO, em sítios que nenhuma prova de página vê. Uma lista
 * fechada erra por omissão (um caminho novo fica por prefixar e dá 404 — visível) em vez de errar
 * por excesso (uma regex partida — silenciosa e longe da causa).
 *
 * A LISTA FOI TIRADA DO QUE EXISTE, a 06/12/2026, varrendo as páginas servidas: `api` (71),
 * `anamnese`, `area-do-professor`, `plano-ensino`, `plano-observacao`, `aulas`, `ciclos`,
 * `scripts`, `assets`, `bastidores`, `estudio`. Quem acrescentar uma rota de topo nova acrescenta-a
 * aqui — e a prova `provar-escola-por-caminho` reprova enquanto não o fizer, porque ela varre a
 * página servida à procura de literais absolutos que tenham ficado sem o prefixo.
 */
const RAIZES_DO_APP = [
  'api', 'anamnese', 'area-do-professor', 'plano-ensino', 'plano-observacao',
  'aulas', 'ciclos', 'scripts', 'assets', 'bastidores', 'estudio', 'financeiro',
];
const RAIZES_DO_APP_RE = new RegExp(
  // o que vem ANTES da barra: `=`, aspas, parêntese de `url(`, ou o início de uma string
  '([="\'`(]\\s*)/(?!\\/)(' + RAIZES_DO_APP.join('|') + ')(?=[/"\'`?\\s)]|$)',
  'g');

/**
 * OS CAMINHOS ABSOLUTOS, COM A ESCOLA À FRENTE (06/12/2026).
 *
 * Existe por causa da terceira origem da escola (`mapa-de-escolas.js`): quando a escola vem no
 * primeiro segmento do caminho, a página mora em `/breu/aulas/` e os links que a montagem escreve
 * — sempre absolutos e sempre sem a escola — apontariam para fora do prefixo ao primeiro clique.
 *
 * A PRIMEIRA REDAÇÃO DESTA FUNÇÃO ESTAVA INCOMPLETA, E O DEFEITO APARECEU NA TELA DELA. Ela
 * prefixava `href`, `src`, `action` e `url(…)` — os endereços escritos como ATRIBUTOS. Mas os
 * Bastidores falam com o servidor por `fetch("/api/bastidores/…")`, escrito **dentro do
 * JavaScript**, e são 64 chamadas numa só página. O sintoma: a página abria, o Estúdio abria, e
 * **tudo** o que ele tentava carregar dava 404 — foi o que ela reportou com «tem vários erros
 * aparecendo no Inspecionar rede». Medido: `…/api/bastidores/professores` → **404** na leaf e
 * **200** na produção; com o prefixo, **200** na leaf.
 *
 * O QUE ELA PREFIXA, agora: um caminho absoluto que comece por uma das `RAIZES_DO_APP`, venha ele
 * de um atributo, de um `url(…)` ou de um literal de string em JavaScript (aspas simples, duplas
 * ou cravo).
 *
 * NÃO PREFIXA O QUE NÃO É NOSSO: `//cdn.exemplo/x` (protocolo relativo) e `https://…` ficam como
 * estão — o primeiro pela negativa `(?!\/)`, o segundo nem chega a casar. E não prefixa duas
 * vezes: `/breu/api/…` tem `breu` como primeiro segmento, que não está na lista.
 *
 * Exportada para a prova medir a decisão, e não uma reconstrução dela.
 */
function comPrefixoDosCaminhos(texto, prefixo, pastas) {
  const p = String(prefixo || '');
  if (!p) return texto;
  /* AS PASTAS DA ESCOLA SÃO UMA RAIZ A MAIS, E É A QUE FALTAVA (08/12/2026).
   *
   * O DEFEITO QUE ELA VIU, e são três listas com o mesmo sintoma. No `…/breu/ciclos/planos/` o
   * cartão do plano abria `/cortina-branca-bale-classico/plano.html` — **404**. Em `…/breu/aulas/`
   * acontecia o mesmo com cada `aula-NN.html`, e em `…/aulas-dadas/` com cada `lancamento.html`.
   * O destino certo, com a escola à frente, responde **200**: `/breu/cortina-branca-bale-classico/
   * plano` («cortina-branca-bale-classico» é a variante do ciclo, e o primeiro segmento do caminho).
   *
   * PORQUE É QUE `RAIZES_DO_APP` NÃO BASTA. Ela é uma lista de rotas NOMEADAS e fixas (`aulas`,
   * `bastidores`, `api`…). O primeiro segmento de um documento de pacote é a PASTA DA VARIANTE, e
   * essa nasce com a escola: `cortina-branca-bale-classico`, `breu-piano`, o que o gerador
   * escrever. Uma lista fixa não a pode prever — e o que não está previsto passa intacto, que é
   * exactamente o silêncio deste defeito.
   *
   * A LISTA VEM DE FORA, e não de uma heurística daqui. `pastas` é o que a escola declara nos
   * índices dela; inventar um padrão («um segmento com dois hífens») apanharia endereços alheios
   * no dia em que alguém tivesse uma rota com essa forma. A regra da casa: o que é do sistema
   * declara-se, não se adivinha. */
  const daEscola = (Array.isArray(pastas) ? pastas : [])
    .map((x) => String(x || '').trim()).filter(Boolean);
  let out = String(texto);
  if (daEscola.length) {
    /* SEM `\s*` DEPOIS DO DELIMITADOR, e é o que separa um ATTRIBUTO de uma EXPRESSÃO REGULAR.
     *
     * Com espaço permitido, `var re = /cortina-branca-bale-classico/g` casava — o `= ` da
     * atribuição servia de delimitador — e a expressão regular saía partida
     * (`/breu/cortina-branca-bale-classico/g`), que é erro de sintaxe na página e nada na consola
     * diz porquê. Sem espaço, só casam as formas em que o caminho está mesmo encostado ao
     * delimitador: `href="/…"`, `fetch('/…')`, `url(/…)` — que é onde ele é um endereço. */
    const re = new RegExp('([="\'`(])/(?!\\/)('
      + daEscola.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
      + ')(?=[/"\'`?\\s)]|$)', 'g');
    out = out.replace(re, (tudo, antes, raiz) => antes + p + '/' + raiz);
  }
  return out
    /* A BARRA SOZINHA PRIMEIRO, E ELA NÃO PODE ENTRAR NA LISTA DE RAIZES (08/12/2026).
     *
     * O DEFEITO QUE ELA VIU NO ESTÚDIO DA LEAF: com a escola no caminho, a página mora em
     * `/breu/bastidores/estudio`, e no menu lateral o «← Sistema Lastro» e a logomarca levavam a
     * `/` — a raiz do WORKER, que no shard não é página nenhuma de escola e responde «não
     * encontrado». Palavras dela: «eu deveria me levar de volta para […]/breu, né! Mas tá me
     * levando de volta para […] e aí fica quebrado».
     *
     * A CAUSA É UM BURACO NA VARREDURA, e não um descuido de quem escreveu o link. `RAIZES_DO_APP`
     * é uma lista de rotas NOMEADAS (`api`, `aulas`, …) e casa `/(api|aulas|…)(?=…)`; a barra
     * sozinha não é nome nenhum e por isso nunca casou. O `href="/"` passava intacto.
     *
     * PORQUE NÃO SE PREFIXA `"/"` EM TODO O LADO: no JavaScript, `"/"` sozinho é o separador de
     * `x.split("/")` e de `path.replace("/", …)` — prefixá-lo partiria a página de um jeito que
     * não aparece na tela e só se vê na consola. Aqui só se toca em ATRIBUTO de endereço
     * (`href`, `src`, `action`, `formaction`), que é onde `"/"` quer dizer «o início deste site» —
     * e dentro do shard o início deste site é o início da subárvore da escola. */
    .replace(/\b(href|src|action|formaction)=(["'])\/(\2)/gi, (tudo, atributo, aspas) => atributo + '=' + aspas + p + '/' + aspas)
    .replace(RAIZES_DO_APP_RE, (tudo, antes, raiz) => antes + p + '/' + raiz);
}

async function comAparencia(resposta, aparencia, extras) {
  const menu = (extras && extras.menu) || null;
  /* O PREFIXO DA ESCOLA NO CAMINHO — o mesmo que `comPrefixoDosCaminhos` usa para os `href`, e o
   * que o «Fale conosco» escreve no `<html>` para saber para onde mandar o pedido. */
  const prefixoDaEscolaDoPedido = String((extras && extras.prefixo) || '');
  const ap = aparencia || {};
  const teste = Number((extras && extras.teste) || 0);
  const modo = ap.modo === 'noturna' ? 'noturna' : 'clara';
  // A FAMÍLIA É SEMPRE PUBLICADA, mesmo quando é a padrão. `data-paleta` ausente significaria
  // «a padrão» — e uma página que não DIZ de que família é obriga toda a prova a tolerar duas
  // formas de dizer o mesmo. Escrito, o atributo é uma afirmação: «esta página é da Verde de
  // Ensaio». Só um id que a folha não conhece é que não se escreve: seria o pior dos dois
  // mundos — o atributo a jurar uma família e a folha a não a desenhar.
  //
  // A LISTA VEM DO MÓDULO, NÃO DAQUI (18/10/2026). Ela estava escrita à mão neste arquivo —
  // `['bordo', 'cortina']` — e quando a terceira família entrou, `verde` não passou: caiu no
  // padrão em TUDO o que a escola serve por esta ponte (o pacote do ciclo, o lançamento e a
  // porta), enquanto a Produção — que lê a lista verdadeira — pintava de verde. O sintoma que
  // o dono do produto viu: «a cor só tem efeito dentro dos bastidores». Duas listas da mesma
  // coisa é uma lista a menos; o valor agora é o mesmo que o seletor oferece.
  const pedida = String(ap.paleta || '');
  const paleta = IDS_DAS_PALETAS.indexOf(pedida) === -1 ? PALETA_PADRAO : pedida;
  if (!resposta) return resposta;
  const tipo = String(resposta.headers.get('content-type') || '').toLowerCase();
  if (tipo.indexOf('text/html') === -1) return resposta;
  let texto;
  try {
    texto = await resposta.text();
  } catch (e) {
    return resposta;
  }
  // Se a página já traz o atributo (servida antes desta versão, ou uma vista dos Bastidores),
  // ele é REPOSTO, não duplicado: duas ocorrências de `data-modo` deixariam a primeira valer.
  /* O NOME DA ESCOLA PARA O RODAPÉ (09/12/2026). Lido UMA vez por resposta, e só quando a página
   * traz o rodapé — um `data-escola-nome` numa página sem `nav.js` seria um atributo a prometer o
   * que ninguém lê. */
  /* O SINO DOS CHAMADOS (10/12/2026). «Quem tá usando o sistema Lastro com o seu cadastro de escola
   * só vai conseguir ver que chegou uma mensagem se ele acessar o espaço a escola […] Pra evitar
   * esse tipo de coisa, a gente vai colocar à esquerda da palavra bastidores ali no menu um sino.»
   *
   * A CONTA É A MESMA DO NICHO — o número dos chamados que a escola ainda não viu —, e é calculada
   * AQUI, uma vez por página, e escrita no `<html>` como os outros atributos da casa. O `nav.js`, que
   * é igual em todas as casas, desenha o sino a partir dela.
   *
   * ALCANCE ALARGADO A 10/12/2026, e o alargamento é o pedido dela: «na tela do celular ele vai
   * ficar fora do hambúrguer […] Não importa onde eu esteja, vai aparecer o sino, mesmo se eu estiver
   * num endereço …/breu. […] Não é somente quando eu tô em estúdio bastidores.» Antes só as páginas
   * da PORTA levavam o número, e no telefone o sino piscava — aparecia numas páginas e desaparecia
   * noutras conforme ela andava. O critério passa a ser UM e sem lista a manter: **toda página em que
   * a barra é desenhada** (`assets/nav.js`), que é exactamente onde o sino pode aparecer.
   *
   * O PREÇO, dito: são duas leituras de KV por página com barra (a caixa de entrada e a marca de «já
   * olhei»). É o mesmo preço que a linha ao lado já paga pelo NOME da escola no rodapé, e o número é
   * uma contagem — não o conteúdo dos chamados. A alternativa era uma lista de tipos de página, e
   * uma lista dessas esquece-se do tipo seguinte em silêncio.
   *
   * A PÁGINA QUE JÁ DECLAROU MANDA (o Estúdio escreve o seu próprio número): aí não se lê nada e não
   * se escreve nada — duas ocorrências do atributo deixariam a primeira valer, e a segunda seria
   * trabalho pago para o lixo. */
  const trazRodape = texto.indexOf('assets/nav.js') !== -1;
  const jaTemChamados = /\sdata-chamados="/i.test(texto);
  const contagemDosChamados = trazRodape && !jaTemChamados
    ? await chamadosDaEscola(extras && extras.envDoPedido) : null;
  /* A PÁGINA QUE JÁ DECLAROU A ESCOLA MANDA (09/12/2026). Esta função repõe `data-modo`,
   * `data-paleta` e `data-modo-fonte` em todas as páginas — e, ao fazê-lo, LIMPAVA também os três
   * atributos do «Fale conosco» para escrever só o nome. Só que ela passa por cima de TODAS as
   * respostas HTML, incluindo a do Estúdio, que os tinha escrito com nome, e-mail e telefone: o
   * resultado era o Estúdio perder o contacto que já tinha, e o formulário abrir com dois campos
   * vazios numa escola que tem os dois.
   *
   * A REGRA CERTA é a que a privacidade pedia desde o início: esta ponte escreve o NOME nas páginas
   * que não declaram nada — as públicas —, e **não toca** no que a página já declarou. O Estúdio
   * está atrás da senha da direcção e é ele que decide o que mostra; a página pública não declara, e
   * recebe o nome e mais nada. */
  const jaDeclarou = /\sdata-escola-nome="/i.test(texto);
  const nomeDaCasa = !jaDeclarou && trazRodape
    ? await nomeDaEscolaParaOContato(extras && extras.envDoPedido) : '';
  texto = texto.replace(/<html([^>]*)>/i, (tudo, attrs) => {
    const limpos = String(attrs)
      .replace(/\sdata-modo="[^"]*"/gi, '')
      .replace(/\sdata-paleta="[^"]*"/gi, '')
      .replace(/\sdata-modo-fonte="[^"]*"/gi, '')
      .replace(/\sdata-escola-teste="[^"]*"/gi, '');
    return '<html' + limpos + ' data-modo="' + modo + '" data-paleta="' + paleta +
      '" data-modo-fonte="escola"' +
      (teste ? ' data-escola-teste="' + teste + '"' : '') +
      atributoDoHtml('chamados', contagemDosChamados) +
      /* O PREFIXO DA ESCOLA, PARA O «FALE CONOSCO» SABER PARA ONDE MANDAR (10/12/2026). No shard
       * a escola vive no primeiro segmento do caminho, e o `fetch('/api/contato')` do `nav.js` ia
       * para a raiz do Worker — sem escola, e o pedido nascia sem a marca dela. Com o prefixo
       * escrito na página, o script compõe `/breu/api/contato` e o Worker que o recebe sabe de quem
       * é. Ver `nucleo/contato.js`, `escolaSlug`. */
      atributoDoHtml('raiz', prefixoDaEscolaDoPedido) + '>';
  });
  /* E O NOME, QUANDO É ESTA PONTE QUE O ESCREVE — num segundo passo, para o `replace` acima não
   * tocar no que já lá está. */
  if (nomeDaCasa) {
    texto = texto.replace(/<html([^>]*)>/i, (tudo, attrs) => '<html' + attrs
      + atributoDoHtml('escola-nome', nomeDaCasa) + '>');
  }

  // O PREENCHEDOR DAS ESCOLAS DE TESTE (19/10/2026). Ele só entra na PORTA
  // (`data-tela="porta"`) e só quando o slug casa. A página do pacote (índice,
  // aulas, guia) não tem formulário para preencher e não recebe o script.
  if (teste && texto.indexOf('data-tela="porta"') !== -1 &&
      texto.indexOf('/scripts/teste-preenchimento.js') === -1) {
    texto = texto.replace(/<\/body>/i,
      '<script src="/scripts/teste-preenchimento.js"></script></body>');
  }

  // O AVISO DA GERAÇÃO (19/10/2026) — só na PORTA, e em todas as escolas.
  //
  // Ele NÃO vive no `porta/index.html` porque a porta é COPIADA para dentro do pacote
  // de cada escola (`plano-observacao/`) e só se refaz numa geração: escrito lá dentro,
  // o aviso só chegaria às escolas depois da próxima geração — justamente a operação
  // que ele existe para acompanhar. Injeta-o quem serve, como já faz com o preenchidor
  // das escolas de teste. A página do pacote (índice, aulas, guia) não tem o que
  // acompanhar e não o recebe.
  if (texto.indexOf('data-tela="porta"') !== -1 &&
      texto.indexOf('/scripts/geracao.js') === -1) {
    texto = texto.replace(/<\/body>/i, '<script src="/scripts/geracao.js"></script></body>');
  }

  /*
   * A BARRA, DESENHADA AO SERVIR (20/10/2026).
   *
   * ESTA É A CORREÇÃO ESTRUTURAL. A barra era escrita em QUATRO sítios — a raiz, o pacote do
   * ciclo (`gerar_nav`), a porta (`gerar_nav_zero`, congelada na criação da escola) e os
   * Bastidores (`navSistema`) — e cada um era um retrato do dia em que aquela página nasceu.
   * Indo da raiz para a anamnese, a barra VOLTAVA à antiga: sem Ciclos, sem Aulas, sem
   * Planejamento e sem os Bastidores. «Corrigir os links» seria correr atrás de quatro
   * construções para sempre — e a quinta apareceria no dia seguinte.
   *
   * Agora há UM menu (o `nav.json` que a montagem publica) e UM desenho (`motor/nucleo/nav.js`),
   * e é aqui que se aplicam: em TODA página HTML que esta ponte serve — do ASSETS, da porta ou
   * dos Bastidores. As páginas já geradas que nunca serão regeradas passam a ter a barra de
   * hoje, que é a maioria delas.
   *
   * O `href` de cada item é ABSOLUTO (`/turma/plano.html`): é o que torna a mesma barra válida
   * dentro do pacote (onde `plano.html` seria relativo à turma) e na porta (onde seria relativo
   * à porta). A relativa é a razão de ter havido barras diferentes por página.
   */
  /* A MOLDURA, E NÃO SÓ A BARRA (05/11/2026). Era `aplicar`, que SUBSTITUI uma `<nav>` que já
   * exista — e a porta não tem uma: ela traz o marcador `<!-- NAV -->`. Medido ao vivo:
   * `/anamnese/` servida com o marcador cru, sem barra e sem coluna, enquanto a listagem ao lado
   * tinha as duas. `enquadrar` cobre as três formas (barra existente, marcador, documento sem
   * moldura) e é idempotente, que é o que permite correr em TODA resposta sem risco.
   *
   * EXCEPTO NA FOLHA, E ISSO CUSTOU UMA REGRESSÃO (05/11/2026). «Toda resposta» passou a incluir a
   * ficha da anamnese — e a pesquisadora viu-a «toda quebrada»: a barra e a coluna entraram no topo
   * do documento de impressão, em mark-up cru, sem um único estilo. Não é um defeito de desenho: é
   * de CSS. A moldura veste-se com `/assets/style.css`, e a folha NÃO a carrega — ela é servida
   * sozinha e declara os seus próprios tokens, de propósito, para sair certa no papel. Inserir-lhe
   * um `<nav>` é vestir uma peça de outra folha.
   *
   * A MARCA DE QUEM É FOLHA É `data-tela="ficha"` — a mesma nas TRÊS (`paginaDaFicha`,
   * `paginaDoPlano`, `paginaDoPO`, todas pelo `folha()` do `ficha-html.js`). Por isso o plano de
   * ensino e o plano de observação estavam quebrados do mesmo modo, mesmo sem ninguém os ter aberto
   * ainda. Quem acrescentar uma folha nova diz que é folha, e não recebe moldura.
   *
   * O `data-modo`/`data-paleta` CONTINUAM a entrar: é a identidade da escola, e ela é declarada
   * inline — não depende da folha de estilos. */
  const ehFolha = /data-tela="ficha"/.test(texto);
  if (menu && !ehFolha) {
    const comMoldura = navModulo.enquadrar(texto, menu, (extras && extras.pedido) || '/');
    if (comMoldura) texto = comMoldura;
  }

  // O SLOT DA MARCA, PREENCHIDO AO SERVIR (18/10/2026).
  //
  // A barra das páginas da porta é ESCrita no pacote na geração (o marcador `<!-- NAV -->`
  // do `porta/index.html`). Isso quer dizer que uma página gerada ANTES de a marca existir
  // nunca a recebe — e foi o que aconteceu: a marca aparecia no índice, no Estúdio e na
  // Produção, e não na anamnese, no plano de ensino nem no PO, que são a mesma barra com um
  // pacote mais velho. O sintoma é silencioso: um vão no canto esquerdo da barra.
  //
  // A PONTE É O LUGAR CERTO. Ela já existe para fazer a identidade da ESCOLA chegar a tudo
  // o que ela serve (o `data-paleta`/`data-modo` acima); a marca é a outra metade da mesma
  // frase — a identidade do SISTEMA. Preencher aqui faz com que um pacote velho, ou um
  // pacote de outra professora que ninguém vai regerar, fique certo sem ser tocado.
  //
  // É CIRÚRGICO E IDEMPOTENTE: só o slot VAZIO é preenchido, e uma página que já traz a
  // marca passa intacta (o `index.html` dos pacotes já a tem no arquivo; esta linha não a
  // duplica). Sem `<span class="marca">` — a raiz não tem essa barra — nada acontece.
  /*
   * O SLOT DA MARCA PASSA A SER O LINK, e não só o desenho (20/10/2026).
   *
   * A marca virou um `<a href="/">` em `nav-html.js`. Os pacotes gerados antes de hoje trazem
   * `<span class="marca">` — **nos dois estados**, e os dois têm de ser cobertos:
   *
   *   · VAZIO (`<span class="marca" aria-hidden="true"></span>`) — pacote sem a marca, que a
   *     ponte preenchia com o SVG dentro do mesmo `<span>`;
   *   · PREENCHIDO (`<span class="marca" …><svg …></svg></span>`) — pacote que já traz o desenho.
   *
   * Em nenhum dos dois o clique fazia nada. Uma correcção que só olhasse o vazio deixaria a
   * maioria dos pacotes a servir uma logo inerte, e o sintoma é invisível: o desenho está lá.
   *
   * O CONTEÚDO é preservado quando existe (regex não-gulosa: o SVG não tem `</span>` dentro), e
   * o mark-up do link vem da MESMA constante que o gerador do nav — uma segunda cópia na ponte
   * divergiria no dia em que o `<a>` mudasse. Os atributos do `<span>` velho NÃO são
   * transportados: `aria-hidden="true"` num `<a>` deixava-o sem nome acessível, que é
   * precisamente o que o `aria-label` do `<a>` evita.
   *
   * É IDEMPOTENTE: depois da substituição já não há `<span class="marca">` nenhum — o `<a>` que
   * o gerador escreve põe o desenho num `<span aria-hidden>` sem a classe.
   */
  texto = texto.replace(
    /<span class="marca"([^>]*)>([\s\S]*?)<\/span>/g,
    (tudo, attrs, dentro) => {
      const desenho = dentro && dentro.indexOf('<svg') !== -1 ? dentro : MARCA;
      return MARCA_NA_BARRA.trim().replace('<span aria-hidden="true">' + MARCA + '</span>',
        '<span aria-hidden="true">' + desenho + '</span>');
    });

  /* A ESCOLA À FRENTE DOS CAMINHOS ABSOLUTOS (06/12/2026).
   *
   * A montagem escreve os links SEM a escola (`/aulas/`, `/anamnese/`, `/assets/…`) — é o que a
   * reescrita da árvore assume, e é o que faz a mesma página servir em qualquer sítio. Num shard
   * com HOST por escola, o browser pede `/aulas/` e o Worker reescreve para `/breu/aulas/`.
   *
   * Com a escola no CAMINHO isso deixa de fechar: a página mora em `/breu/aulas/` e o link
   * absoluto manda o browser para `/aulas/`, que já não diz de que escola é. O prefixo entra,
   * portanto, na RESPOSTA — e é a última transformação do HTML, depois da moldura (que também
   * escreve `href` absolutos) e antes do carimbo.
   *
   * O QUE **NÃO** SE TOCA: `//` (protocolo relativo ao host) e qualquer `esquema://`. Prefixar um
   * endereço de outro dono seria roubá-lo. E a passagem é idempotente — o prefixo que já lá está
   * seria prefixado outra vez, mas o `path` que chega aqui já foi despido, e uma página servida
   * por este caminho nunca traz o prefixo. */
  const prefixoDoCaminho = String((extras && extras.prefixo) || '');
  /* AS PASTAS DO PACOTE ENTRAM AQUI, E SÓ QUANDO HÁ CAMINHO DE ESCOLA (08/12/2026). Fora do shard
   * o prefixo é `''` e a função devolve o texto intacto — a produção não sente esta mudança. */
  if (prefixoDoCaminho) {
    const envDoPedido = (extras && extras.envDoPedido) || null;
    const pastas = (extras && extras.pastas) || await pastasDoPacote(envDoPedido);
    texto = comPrefixoDosCaminhos(texto, prefixoDoCaminho, pastas);
  }

  /* O CARIMBO DA FOLHA NA URL (04/12/2026) — a terceira vez que o mesmo defeito aparece, e a
   * primeira em que se corta a causa.
   *
   * O QUE ACONTECEU, medido. A folha e a marcação que ela desenha mudam no MESMO commit, mas a
   * página era servida com `max-age=60` e o `style.css` com `max-age=86400`. Bastava uma visita
   * antes do deploy para o browser guardar a folha velha por um dia — e uma página nova com a
   * folha de ontem não desenha nada do que é novo: `class="visto"` sem regra é um `<span>` vazio,
   * invisível, e não há borda verde porque a borda também vive só na folha. Foi exactamente o que
   * ela viu duas vezes («continuo sem ver nenhum Vzinho», «Não marcou»), sempre com o código novo
   * no ar — eu conferia a página, e a página estava certa.
   *
   * NENHUM `max-age` RESOLVE ISSO SOZINHO. Encurtar a validade não alcança a cópia que o browser
   * já guardou com a validade antiga: ela continua fresca até expirar. O que alcança é a URL
   * mudar, e o carimbo é isso — o mesmo recurso, com um nome diferente quando o conteúdo muda.
   *
   * O CARIMBO É O DA PRÓPRIA PÁGINA (um FNV-1a do texto que se está a servir), e não o da folha.
   * Duas razões: não obriga a ir buscar a folha ao ASSETS em cada pedido, e é o acoplamento certo
   * — quem muda a folha muda a marcação no mesmo commit, e é o par que tem de viajar junto. Uma
   * folha que mudasse sozinha continua coberta pelo `must-revalidate` de `comCache`, que faz o
   * browser perguntar em vez de confiar.
   *
   * É IDEMPOTENTE: um `?v=` que já exista é substituído, e não duplicado. E só toca em caminhos
   * relativos (`assets/…`, `./assets/…`, `/…/assets/…`): um `https://…/assets/x.css` de outro
   * domínio fica como está, que não é nosso para versionar. */
  const carimbo = (t) => {
    let h = 0x811c9dc5;
    for (let i = 0; i < t.length; i += 1) {
      h ^= t.charCodeAt(i);
      h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  };
  const versao = carimbo(texto);
  texto = texto.replace(
    /(\b(?:href|src)=["'])([^"'>]*?assets\/[^"'>?#]+\.(?:css|js))(?:\?v=[0-9a-f]*)?(["'])/g,
    (tudo, abre, url, fecha) => {
      if (/^[a-z]+:\/\//i.test(url)) return tudo;
      return abre + url + '?v=' + versao + fecha;
    });

  const cabecalhos = new Headers(resposta.headers);
  cabecalhos.delete('content-length');
  cabecalhos.delete('content-encoding');
  return new Response(texto, { status: resposta.status, statusText: resposta.statusText, headers: cabecalhos });
}

// A PORTA vive num SÓ subdiretório do ASSETS (`plano-observacao/`), mas é servida
// sob TRÊS caminhos de URL — cada fonte da elicitação tem a sua própria URL:
//   · `/anamnese/`         → a anamnese (fonte padrão);
//   · `/plano-ensino/`     → o plano de ensino (`?fonte=plano`);
//   · `/plano-observacao/` → o PO (`?fonte=po`).
// O plano de ensino deixou de entrar pelo PO: virou rota própria, no mesmo nível
// da anamnese e do PO no menu da Área do Professor.
// O prefixo do ASSETS é o mesmo nos três: a porta lê o conteúdo de
// `plano-observacao/` — o que muda é só o caminho que o professor digita.
const PREFIXO_PO = '/plano-observacao';
const PREFIXO_ANAMNESE = '/anamnese';
const PREFIXO_PLANO = '/plano-ensino';
const PREFIXO_ASSETS = 'plano-observacao/';

/**
 * O PREFIXO DA PORTA DENTRO DA ÁRVORE (14/11/2026).
 *
 * A porta (`anamnese`, `plano-ensino`, `plano-observacao`) lê o seu conteúdo de
 * `plano-observacao/…` — um prefixo RELATIVO À RAIZ DO ASSETS. Fora do shard, essa raiz é a
 * escola; dentro dele, a raiz é `publicacao/` e a escola está uma pasta abaixo. Este é o único
 * sítio que sabe compor os dois, e é por isso que ele existe em vez de a concatenação aparecer
 * quatro vezes nos ramos abaixo.
 */
function prefixoDosAssetsDaPorta(env) {
  // A CONVERSÃO DA RAIZ MUDOU DE CASA (26/11/2026): `prefixoDaRaizDoPacote` faz `breu/` — a forma
  // que o `servirEstatico` concatena. Era feita aqui à mão, e o `-dados.json` ficava sem ela.
  return prefixoDaRaizDoPacote(env) + PREFIXO_ASSETS;
}

function caminhoDaPorta(path, prefixo) {
  return path === prefixo ? '/' : path.slice(prefixo.length);
}

/**
 * O MENU DA ESCOLA, lido do ASSETS — `nav.json` (20/10/2026).
 *
 * É o contrato entre a MONTAGEM (que lê o disco: os pacotes, as aulas, os documentos) e esta
 * ponte, que não tem `fs`. O cache vive no isolate e é seguro: o ficheiro só muda num deploy, e
 * um deploy reinicia os isolates. Ausente o ficheiro, devolve `null` e cada página fica com a
 * barra que já trazia — degradar é melhor do que servir uma barra inventada.
 */
/* A CACHE DO MENU, POR ESCOLA (14/11/2026): `Map` de prefixo → menu, com `false` a marcar
 * «não há ficheiro» — a mesma convenção de antes, agora com uma entrada por escola. */
const MENU_EM_CACHE = new Map();

/* O NOME DA ESCOLA, PARA O «FALE CONOSCO» DO RODAPÉ (09/12/2026).
 *
 * O `nav.js` é igual em todas as casas — é isso que faz uma correcção chegar a todas as escolas de
 * uma vez —, e por isso não leva o nome de nenhuma dentro: lê o que a página declara. Nas páginas
 * que este Worker serve, quem declara é o `comAparencia`, e o nome vem do cadastro.
 *
 * A CACHE É POR ESCOLA, como a do menu, e pela mesma razão: no shard um isolate serve N escolas.
 * Fica uma leitura de KV por escola e por isolate — não uma por página.
 *
 * E SÓ O NOME ENTRA AQUI. O e-mail e o telefone de contacto da escola NÃO se publicam numa página
 * que qualquer um abre: o nome é um facto público, o endereço dela não é. No Estúdio, que está
 * atrás da senha da direcção, os três entram — é lá que ela os quer ver preenchidos. */
const NOME_EM_CACHE = new Map();
async function nomeDaEscolaParaOContato(env) {
  if (!env || !env.PADD_KV || typeof env.PADD_KV.get !== 'function') return String((env && env.ESCOLA_SLUG) || '');
  const escola = String(env.ESCOLA_SLUG || '').trim();
  if (!escola) return '';
  if (NOME_EM_CACHE.has(escola)) return NOME_EM_CACHE.get(escola);
  try {
    const bruto = await env.PADD_KV.get('bastidores/' + escola + '/cadastro');
    const cadastro = bruto ? JSON.parse(bruto) : null;
    const nome = String((cadastro && cadastro.escolaNome) || escola).trim();
    NOME_EM_CACHE.set(escola, nome);
    return nome;
  } catch (erro) {
    return escola;
  }
}

/**
 * QUANTOS CHAMADOS A ESCOLA TEM À ESPERA — o número do sino, lido da caixa de entrada única.
 *
 * Devolve `null` quando não há o que contar (sem KV, sem escola, sem chamados): um atributo
 * `data-chamados="0"` e um atributo ausente dariam o mesmo sino apagado, mas só um dos dois diz a
 * verdade — e é o ausente, porque «não há nada a anunciar» não é um número.
 *
 * O recorte é pelo `escolaSlug`, como no nicho: as entradas anteriores a 10/12/2026 não o têm, e
 * ficam de fora de todas as escolas — só o painel da raiz as vê.
 */
async function chamadosDaEscola(env) {
  const kv = env && env.PADD_KV;
  const escola = String((env && env.ESCOLA_SLUG) || '').trim();
  if (!kv || typeof kv.get !== 'function' || !escola) return null;
  try {
    const contato = require('../nucleo/contato.js');
    /* AS DUAS LEITURAS EM PARALELO (10/12/2026): a caixa de entrada e a marca de «já olhei». São
     * chaves diferentes e independentes — em série seria o dobro do tempo de relógio por uma
     * diferença que não existe. */
    const [bruto, marca] = await Promise.all([
      kv.get(contato.CHAVE),
      kv.get('bastidores/' + escola + '/chamados-visto'),
    ]);
    let vistoEm = '';
    try { vistoEm = String((JSON.parse(marca || '{}') || {}).em || ''); } catch (erro) { vistoEm = ''; }
    const lista = contato.daEscola(contato.lerLista(bruto), escola);
    /* O NÚMERO É O DAS NOVIDADES, e não o dos não concluídos (ver `novidadesDaEscola`). */
    const quantos = contato.novidadesDaEscola(lista, escola, vistoEm);
    return quantos > 0 ? String(quantos) : null;
  } catch (erro) {
    return null;
  }
}

/** Um atributo `data-…` com o valor escapado — o nome vem do cadastro, e uma aspa parte um atributo. */
function atributoDoHtml(nome, valor) {
  const t = String(valor == null ? '' : valor).trim();
  if (!t) return '';
  const limpo = t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  return ' data-' + nome + '="' + limpo + '"';
}
/**
 * QUE ESCOLA É O PACOTE PUBLICADO NESTE WORKER (13/11/2026).
 *
 * Sem a `vars` `ESCOLA_SLUG`, a escola resolve-se pelo HOST — e nada confere se o conteúdo servido
 * aqui é o dessa escola. É o deploy trocado de antes, com outra cara: `name` certo no wrangler e
 * `assets.directory` de outra escola. O `escola.json` na raiz do pacote (escrito por
 * `tools/montar-publicacao.js`) é a resposta a «que conteúdo é este?».
 *
 * Lê-se UMA vez por isolate: está no ASSETS (não é rede, e desde 13/11/2026 nem gasta invocação
 * do Worker), e o pacote só muda num deploy — e um deploy reinicia os isolates.
 *
 * Devolve `null` quando o ficheiro não existe, e isso NÃO é erro: um pacote montado antes desta
 * versão não o tem, e recusar servir por causa disso trocaria uma falha silenciosa por uma queda
 * certa. Quem decide o que fazer com um `null` é quem chama.
 */
/**
 * A ÁRVORE DO PACOTE: UMA ESCOLA NA RAIZ, OU N ESCOLAS SOB `/<escola>/` (14/11/2026).
 *
 * POR QUE ISTO EXISTE. Até hoje um Worker servia UMA escola, e o `assets.directory` era
 * `publicacao/<escola>` — a raiz do ASSETS era a raiz do site. O shard (N escolas num Worker,
 * `PLANO-SHARD.md`) inverte isso: o `assets.directory` passa a ser `publicacao/`, e a raiz do
 * site passa a ser uma SUBÁRVORE. Sem uma noção explícita de prefixo, cada sítio que lê do
 * ASSETS (`escola.json`, `nav.json`, o próprio ficheiro pedido) teria a sua própria ideia de
 * onde a escola começa — e a primeira a divergir seria a que ninguém está a olhar.
 *
 * A DECLARAÇÃO É UMA `var`, e não uma inferência. Poder-se-ia adivinhar («não há `/escola.json`
 * na raiz, logo é shard»), e seria adivinhação: um pacote de escola única montado sem esse
 * ficheiro passaria a ser lido como shard. A `var` diz o que é, e a config é o sítio onde isso
 * se lê. O valor por omissão é o de hoje — um Worker, uma escola —, e é por isso que nenhuma
 * das três escolas vivas muda de comportamento com este código.
 */
/* A REGRA MUDOU DE CASA (22/11/2026): mora em `motor/nucleo/arvore-de-assets.js`, para os
 * Bastidores a poderem ler sem fechar o ciclo de `require` que existe entre este módulo e
 * aquele. Continua a ser UMA definição, e continua a ser esta a porta por onde a produção entra. */
const { prefixoDaArvore, prefixoDaRaizDoPacote } = require('../nucleo/arvore-de-assets.js');

/**
 * `/assets/…` É PARTILHADO, E NÃO SE REESCREVE (14/11/2026).
 *
 * A regra vive aqui, e não só no `run_worker_first` do shard, porque são duas coisas diferentes:
 * a config evita a INVOCAÇÃO (é dinheiro — 100.000 por dia no plano gratuito), e esta função
 * evita a REESCRITA ERRADA caso o pedido chegue ao Worker na mesma (config trocada, um `HEAD`,
 * um caminho que a negativa não cobre). Uma correção que depende só da config é uma correção que
 * se desfaz com uma edição de config.
 */
function ehAssetPartilhado(path) {
  return path === '/assets' || path.indexOf('/assets/') === 0;
}

/** `/aulas/` → `/calango/aulas/`; `/` → `/calango/`. Fora do shard, o caminho fica como está. */
function caminhoNaArvore(env, path) {
  const prefixo = prefixoDaArvore(env);
  if (!prefixo) return path;
  return prefixo + (path === '/' ? '/' : path);
}

/**
 * O ENDEREÇO COM A ESCOLA COLADA — `/breu/rosa/plano` → `/rosa/plano` (20/11/2026).
 *
 * Devolve o caminho corrigido, ou `null` quando não há nada a corrigir. Três guardas, e cada
 * uma fecha um caso que não pode ser tocado:
 *
 *   · só o PRIMEIRO segmento é candidato, e tem de ser o nome DESTA escola — `/rosa/plano` fica
 *     quieto, e `/outra-escola/...` também (não é nosso, e adivinhar seria pior que o 404);
 *   · o caminho tem de ter mais de um segmento — `/<escola>` sozinho não é um endereço do pacote;
 *   · e o chamador só a invoca depois de o ASSETS dizer 404, porque a pergunta que ela responde
 *     é «o que faço com um endereço que não existe», e não «o que faço com este endereço».
 *
 * A barra final é preservada: `/breu/aulas/` → `/aulas/`, e não `/aulas` — são dois pedidos
 * diferentes para o ASSETS, e trocá-los mudaria o que a pessoa recebe.
 */
function caminhoSemAEscola(path, escola) {
  const nome = String(escola || '').trim();
  if (!nome) return null;
  const fatias = String(path || '').split('/').filter(Boolean);
  if (fatias.length < 2 || fatias[0] !== nome) return null;
  return '/' + fatias.slice(1).join('/') + (String(path).endsWith('/') ? '/' : '');
}

/* SEM VALOR INICIAL, DE PROPÓSITO: `undefined` é «ainda não lido» e `null` é «não há ficheiro».
 * Começar em `null` (como esteve na primeira redação) fazia a primeira leitura devolver «não há
 * ficheiro» sem ler nada — a conferência ficava desligada em silêncio, e o `/api/saude` dizia
 * `escola_do_pacote: null` numa escola que tinha o ficheiro no ar. Medido a 13/11/2026. */
/* POR ESCOLA, E NÃO UMA SÓ (14/11/2026). Num Worker de uma escola, «o pacote» era um. No shard,
 * o MESMO isolate serve N escolas, e uma cache de valor único responderia pela primeira a todas
 * as outras — o `escola_do_pacote` de `calango` a aparecer no `/api/saude` da `batata` é
 * exactamente o defeito que a conferência de identidade existe para apanhar, e seria ela a
 * produzi-lo. A chave é o prefixo (vazio fora do shard), e há um valor por chave. */
const PACOTE_EM_CACHE = new Map();
async function identidadeDoPacote(env) {
  const chave = prefixoDaArvore(env);
  if (PACOTE_EM_CACHE.has(chave)) return PACOTE_EM_CACHE.get(chave);
  if (!env || !env.ASSETS || typeof env.ASSETS.fetch !== 'function') return null;
  try {
    const res = await env.ASSETS.fetch(new URL(chave + '/escola.json', 'https://assets.local'));
    if (!res.ok) { PACOTE_EM_CACHE.set(chave, null); return null; }
    const corpo = await res.json();
    const slug = String((corpo && (corpo.escola || corpo.slug)) || '').trim();
    PACOTE_EM_CACHE.set(chave, slug || null);
    return PACOTE_EM_CACHE.get(chave);
  } catch (erro) {
    /* NÃO se guarda uma falha: uma leitura que estourou não prova que o ficheiro não existe, e
     * guardá-la deixaria o isolate inteiro sem a conferência até morrer. */
    return null;
  }
}

/** Esquece o pacote lido — só as provas precisam disto (o isolate real morre no deploy). */
function esquecerPacote() { PACOTE_EM_CACHE.clear(); PASTAS_EM_CACHE.clear(); }

/* AS PASTAS QUE O PACOTE PUBLICA — a lista que a reescrita dos `href` não podia adivinhar
 * (08/12/2026).
 *
 * O DEFEITO, medido na leaf: em «Ciclos · Planos» o cartão do plano abria
 * `/cortina-branca-bale-classico/plano.html` — **404**. Em «Aulas», cada `aula-NN.html`; em
 * «Aulas dadas», cada `lancamento.html`. O destino certo, com a escola à frente, responde
 * **200**. A ponte já prefixa `/aulas/`, `/assets/`, `/bastidores`…; o que lhe faltava era saber
 * que o primeiro segmento de um documento de pacote é a PASTA DA VARIANTE — que nasce com a
 * escola e não está em lista nenhuma fixa.
 *
 * A LISTA É DECLARADA PELA MONTAGEM, em `escola.json` (ver `tools/montar-publicacao.js`), e não
 * inferida aqui. Um padrão («um segmento com dois hífens») apanharia endereços alheios no dia em
 * que alguém tivesse uma rota com essa forma; a regra da casa é que o que é do sistema se declara.
 *
 * CACHE POR ESCOLA, como o `identidadeDoPacote`, e pela mesma razão: no shard um isolate serve N
 * escolas. Pacote antigo sem o campo devolve `[]`, e `[]` desliga esta passagem — o
 * comportamento de antes, que é o correcto onde não há caminho de escola.
 */
const PASTAS_EM_CACHE = new Map();
async function pastasDoPacote(env) {
  const chave = prefixoDaArvore(env);
  if (PASTAS_EM_CACHE.has(chave)) return PASTAS_EM_CACHE.get(chave);
  if (!env || !env.ASSETS || typeof env.ASSETS.fetch !== 'function') return [];
  try {
    const res = await env.ASSETS.fetch(new URL(chave + '/escola.json', 'https://assets.local'));
    if (!res.ok) { PASTAS_EM_CACHE.set(chave, []); return []; }
    const corpo = await res.json();
    const pastas = (Array.isArray(corpo && corpo.pastas) ? corpo.pastas : [])
      .map((x) => String(x || '').trim()).filter(Boolean);
    PASTAS_EM_CACHE.set(chave, pastas);
    return pastas;
  } catch (erro) {
    return [];
  }
}

async function menuDaEscola(env) {
  /* UMA CACHE POR ESCOLA (14/11/2026) — a mesma razão do `identidadeDoPacote`: no shard um
   * isolate serve N escolas, e um menu único desenharia a barra da `batata` em todas as páginas
   * da `calango`. */
  const chave = prefixoDaArvore(env);
  if (MENU_EM_CACHE.has(chave)) return MENU_EM_CACHE.get(chave) || null;
  if (!env || !env.ASSETS || typeof env.ASSETS.fetch !== 'function') return null;
  try {
    const res = await env.ASSETS.fetch(new URL(chave + '/nav.json', 'https://assets.local'));
    if (!res.ok) { MENU_EM_CACHE.set(chave, false); return null; }
    MENU_EM_CACHE.set(chave, await res.json());
    return MENU_EM_CACHE.get(chave);
  } catch (erro) {
    MENU_EM_CACHE.set(chave, false);
    return null;
  }
}

/**
 * O ÍNDICE DAS AULAS DADAS, montado por pedido.
 *
 * Ele lê o REPOSITÓRIO (a fonte de cada ciclo, escrita no acto do lançamento) e o `ciclos.json`
 * do pacote (que DECLARA o prazo de cada aula). O leitor de asset é o `ASSETS` do Worker — não é
 * rede —, e a token é a mesma que o acervo já usa.
 */
function indiceDeAulas(env) {
  /* O CAMINHO PASSA PELA ÁRVORE (14/11/2026). O `ciclos.json` de que este índice depende vive na
   * raiz do pacote da escola — fora do shard é `/ciclos.json`, dentro dele é
   * `/<escola>/ciclos.json`. Sem o prefixo, o índice das aulas dadas leria o ficheiro da escola
   * errada (ou nenhum) e as aulas apareceriam como não declaradas. */
  const raizDaArvore = prefixoDaArvore(env);
  const lerAsset = async (rel) => {
    if (!env || !env.ASSETS || typeof env.ASSETS.fetch !== 'function') return null;
    try {
      const res = await env.ASSETS.fetch(new URL(raizDaArvore + '/'
        + String(rel || '').replace(/^\/+/, ''), 'https://assets.local'));
      return res.ok ? await res.text() : null;
    } catch (erro) {
      return null;
    }
  };
  return aulasDadas.criarIndiceDeAulas({ token: (env && env.GITHUB_TOKEN) || null, lerAsset });
}

/** A aparência da escola, com o KV e o slug à mão. Sem KV (o servidor de desenvolvimento),
 *  o padrão é `clara` + a família padrão — a ausência de dado não inventa uma aparência. */
async function aparenciaDoEnv(env) {
  const kv = env && env.PADD_KV;
  const escola = String((env && env.ESCOLA_SLUG) || '');
  if (!kv || !escola) return { modo: 'clara', paleta: 'bordo' };
  return aparenciaDaEscola(kv, escola);
}

/**
 * A CADEIA, MONTADA PARA UM PEDIDO (09/11/2026).
 *
 * Ela precisa de peças que a página dos Bastidores não tem: os CONTEÚDOS da porta (o plano e o
 * PO, para o `elicitar` derivar), o armazenamento do acervo, os escritores do repositório e o
 * disparador. Tudo isso já existe neste Worker — o que faltava era a ponte.
 *
 * O ORÇAMENTO É PRÓPRIO E DECLARADO. A cadeia escreve no repositório (envelopes, fontes, um
 * dispatch), e sem contador repetiria o defeito de 08/11/2026: o teto de subpedidos estoura a
 * meio e a invocação é abortada sem erro. O contador é o `fetch` da rede embrulhado — o mesmo
 * desenho do `montarPorta` —, e os escritores perguntam-lhe antes de começar.
 *
 * Devolve `null` quando o Worker não tem o que a cadeia precisa (sem token, sem os conteúdos):
 * a rota dos Bastidores continua a funcionar, e a resposta diz que a travessia não correu —
 * em vez de a rota falhar por causa de uma automação acessória.
 */
async function montarCadeia(env, escola, fetchImpl) {
  /* O PREFIXO É O DA PORTA, E NÃO A PASTA NUA (20/11/2026).
   *
   * Estava escrito `'plano-observacao/'`, e no shard o ficheiro vive em
   * `breu/plano-observacao/…`. As quatro leituras davam 404, a função desistia em silêncio
   * (`return null`), e a consequência era total: em TODA a escola servida por um shard, a
   * cadeia automática respondia «não está montada neste Worker» — a troca de sala, a troca de
   * professor, a saída de elenco, o fecho do pacote. A porta, essa, sempre soube o prefixo
   * (`prefixoDosAssetsDaPorta`) e por isso gravava; o que não havia era quem fechasse.
   *
   * Medido em 20/11/2026 com um pedido a `/api/bastidores/cadeia-pacote` na `breu`: «a cadeia
   * automática não está montada neste Worker (sem token ou sem os conteúdos da porta)». O token
   * estava lá — o que faltava era o caminho. */
  const prefixo = prefixoDosAssetsDaPorta(env);
  let conteudoTexto, esquemaTexto, poTexto, planoTexto;
  try {
    [conteudoTexto, esquemaTexto, poTexto, planoTexto] = await Promise.all([
      carregarEstatico(env, 'conteudo/anamnese.json', prefixo),
      carregarEstatico(env, 'envelope/elicitacao-schema.json', prefixo),
      carregarEstatico(env, 'po/conteudo/po.json', prefixo),
      carregarEstatico(env, 'plano/conteudo/plano.json', prefixo),
    ]);
  } catch (erro) {
    return null;
  }
  if (!conteudoTexto || !esquemaTexto || !poTexto || !planoTexto) return null;
  let conteudo, esquema, conteudoPO, conteudoPlano;
  try {
    conteudo = JSON.parse(conteudoTexto);
    esquema = JSON.parse(esquemaTexto);
    conteudoPO = JSON.parse(poTexto);
    conteudoPlano = JSON.parse(planoTexto);
  } catch (erro) {
    return null;
  }

  // O CONTADOR É O DO PEDIDO, quando a ponte o passou (09/11/2026): a transferência que
  // dispara a cadeia gasta do MESMO teto, e é isso que evita a invocação a morrer a meio —
  // o defeito de 08/11/2026. Sem contador partilhado, um é criado aqui.
  if (!fetchImpl) {
    const rede = (url, init) => {
      if (typeof globalThis.fetch !== 'function') throw new Error('sem `fetch` de rede neste runtime');
      return globalThis.fetch(url, init);
    };
    fetchImpl = contarSubpedidos(rede, (env && env.SUBPEDIDOS) || LIMITE_PADRAO);
  }
  const { disparar, escreverPO, escreverPlano, escreverCiclo, geracao } = passosDeGeracao(env, fetchImpl);
  const armazenamento = criarArmazenamento(env, fetchImpl);
  const kv = (env && env.PADD_KV) || null;

  // OS LEITORES DOS CADASTROS — os mesmos que a página usa (chaves `bastidores/<escola>/…`).
  const lerLista = async (chave) => {
    if (!kv) return [];
    try {
      const bruto = await kv.get('bastidores/' + escola + '/' + chave);
      const lista = bruto ? JSON.parse(bruto) : [];
      return Array.isArray(lista) ? lista : [];
    } catch (erro) { return []; }
  };
  const lerCuradorias = (slug) => lerLista('curadorias');
  const lerTurmas = (slug) => lerLista('turmas');
  /* O CADASTRO DOS PROFESSORES (10/11/2026) — a cadeia precisa dele para escrever NOME no
   * documento derivado, e não slug. É a mesma lista que a página lê. */
  const lerProfessores = (slug) => lerLista('professores');
  const lerLinhasDeBase = async () => {
    // A LEITURA É A MESMA DA PÁGINA: repositório primeiro (é onde os actos vivem), KV por cima
    // (o rascunho) — e a função que faz isso é a dos Bastidores, não uma segunda. A variante
    // `linhasDeBaseDaEscola` é a que constrói o store do repositório a partir do `env`.
    try { return await bastidores.linhasDeBaseDaEscola(env, escola); } catch (erro) { return lerLista('linhas-de-base'); }
  };
  const linhaDeBaseDaTurma = async (turma) => {
    try {
      const linhas = await lerLinhasDeBase();
      const curs = await lerCuradorias(escola);
      const escolhido = portaNucleo.elencoEscolhidoPelaTurma(curs, String(turma || '').trim(), '', linhas);
      if (escolhido) return portaNucleo.linhaDeBaseDoElenco(linhas, escolhido.id);
      return portaNucleo.linhaDeBaseDaTurma(linhas, String(turma || '').trim());
    } catch (erro) { return null; }
  };
  const anamnesesDaTurma = async () => {
    const mapa = {};
    try {
      for (const o of await portaNucleo.anamneses(armazenamento, null, null)) {
        const aluna = String((o && o.valor) || '').trim();
        const carimbo = String((o && o.carimbo) || '').trim();
        /* O AUTOR E A ORIGEM METODOLÓGICA, como na ponte das rotas (22/11/2026) — os dois sítios
         * compõem o mesmo mapa, e um deles a menos é uma secção mais pobre conforme o caminho. */
        const autor = String((o && o.professorNome) || '').trim();
        const metodo = String((o && o.metodo) || '').trim();
        if (aluna && carimbo) {
          mapa[aluna] = { carimbo, vinculada: Boolean(o.vinculada), metodo: metodo || null,
            autor: autor || null };
        }
      }
    } catch (erro) { /* a §6 declara a lacuna */ }
    return mapa;
  };
  const concluirPO = criarConcluirPO({
    armazenamento, porta: portaNucleo, escreverPO, escreverCiclo, disparar, geracao,
    fontesDoCicloProntas,
    linhaDeBaseDaTurma, anamnesesDaTurma, conteudoPO,
  });

  /* A RÉGUA E A TRADIÇÃO DE HOJE, PARA A DERIVAÇÃO RELER (20/11/2026) — ver `criarCadeia`.
   *
   * AS DUAS USAM AS MESMAS FUNÇÕES QUE A PÁGINA E A VALIDAÇÃO DO BOTÃO USAM, e é isso que as
   * torna fiáveis: a régua é `bastidores.rubricaDaTurma` (a MESMA que o cartão da Sala mostra), e a
   * tradição é o perfil do professor lido pelo mesmo `lerPerfil` da rota das habilitações. Uma
   * segunda leitura da mesma coisa divergiria da primeira no dia em que o catálogo mudasse.
   *
   * `null` QUANDO NÃO SE SABE, e o `derivarPlano` trata-o como «não mexas»: um KV sem a lista das
   * rubricas, ou um perfil que não responde, deixam o elo anterior como está. */
  const reguaDaSala = async (turma) => {
    try {
      const nome = String(turma || '').trim();
      if (!nome) return null;
      const listaDeRubricas = await lerLista('rubricas');
      const listaDeProfs = await lerLista('professores');
      let registoDoDono = null;
      try {
        const bruto = kv ? await kv.get('bastidores/' + escola + '/dono') : null;
        registoDoDono = bruto ? JSON.parse(bruto) : null;
      } catch (erro) { registoDoDono = null; }
      const donoSlug = bastidores.slugDoDono(env);
      const reguasDosProfs = bastidores.rubricasDosProfessores(
        listaDeProfs, registoDoDono, donoSlug);
      const sala = (await lerTurmas(escola)).find((t) => t && !t.substituidaPor
        && String(t.nome || '') === nome) || null;
      if (!sala) return null;
      const niveis = bastidores.rubricaDaTurma(sala, listaDeRubricas, reguasDosProfs);
      return Array.isArray(niveis) && niveis.length ? niveis : null;
    } catch (erro) { return null; }
  };
  const tradicaoDoProfessor = async (slug, modalidade) => {
    try {
      const alvo = String(slug || '').trim();
      if (!alvo) return null;
      const { lerPerfil } = require('./perfil-professor.js');
      const r = await lerPerfil({ f: fetchImpl, token: (env && env.GITHUB_TOKEN) || null,
        ...doGitHub(env), ref: 'main', slug: alvo });
      const perfil = r && r.ok ? r.perfil : null;
      if (!perfil || !perfil.tradicoes) return null;
      const chave = require('../nucleo/perfil-do-professor.js').idDaModalidade(modalidade);
      /* A CHAVE TEM DE EXISTIR: o perfil distingue «não ensina nenhuma tradição» (`[]`) de «ainda
       * não foi perguntado» (a chave ausente). Só a primeira é uma declaração — e mesmo essa não
       * reescreve o método de um plano já escrito, porque apagar pedagogia do papel é decisão de
       * quem ensina, não de uma leitura. Devolver `null` deixa o elo como está. */
      if (!chave || !Object.prototype.hasOwnProperty.call(perfil.tradicoes, chave)) return null;
      const lista = Array.isArray(perfil.tradicoes[chave]) ? perfil.tradicoes[chave] : [];
      if (!lista.length) return null;
      const rotulo = require('./catalogo-seed.js').rotuloDaTradicao || ((x) => x);
      return lista.map((t) => rotulo(t) || t);
    } catch (erro) { return null; }
  };

  return criarCadeia({
    armazenamento, porta: portaNucleo, conteudo, conteudoPlano, conteudoPO, esquema,
    carimbar: () => carimbarAgora((env && env.FUSO) || FUSO_PADRAO),
    escreverPlano, escreverPO, escreverCiclo, disparar, geracao, concluirPO,
    lerCuradorias, lerTurmas, lerLinhasDeBase, linhaDeBaseDaTurma, lerProfessores,
    reguaDaSala, tradicaoDoProfessor,
    kv, escola,
    orcamento: (fetchImpl && fetchImpl.subpedidos) || null,
    urlDaPorta: bastidores.urlDaPorta,
  });
}

/**
 * O REGISTO DO DONO, LIDO DO KV DA ESCOLA — `{nome, slug, hash, sal}`.
 *
 * A chave `bastidores/<escola>/dono` já existia (guardava o nome, e o expurgo já a apaga). Ela passa
 * a guardar também o SLUG — sem ele o dono desaparece das listas, porque `slugDoDono` devolve vazio
 * e o código que monta a lista descarta quem não tem identificador — e o HASH da senha da direção,
 * que é o que deixa de haver um valor só para N escolas.
 *
 * Devolve `{}` quando não há registo. Não lança: uma escola sem sobreposição é o caso normal de uma
 * escola criada antes desta versão, e ela tem o `env` como reserva.
 */
async function identidadeDoDonoDoKv(env, escola) {
  try {
    const bruto = await env.PADD_KV.get('bastidores/' + escola + '/dono');
    if (!bruto) return {};
    const o = JSON.parse(bruto);
    if (!o || typeof o !== 'object') return {};
    return {
      nome: String(o.nome || '').trim(),
      slug: String(o.slug || '').trim(),
      hash: String(o.hash || '').trim(),
      sal: String(o.sal || '').trim(),
      escola: String(o.escola || '').trim(),
    };
  } catch (erro) {
    return {};
  }
}

/**
 * A IDENTIDADE DA ESCOLA NO `env` DO PEDIDO — a sobreposição, numa função só (15/11/2026).
 *
 * Estava embutida no `fetch`; saiu porque uma sobreposição que ninguém pode chamar de fora só se
 * mede pela página, e a página é a pior bancada que há para isto: o que se quer afirmar é «esta
 * escola recebe ESTA chave e ESTE dono», e isso é uma pergunta sobre valores, não sobre pixels.
 *
 * Devolve o MESMO `env` quando não há nada a sobrepor — não faz uma cópia por fazer, e o chamador
 * continua a distinguir os dois casos se precisar.
 */
async function comIdentidadeDaEscola(env, escola) {
  if (!env || !env.PADD_KV || !escola) return env;
  const doKv = await identidadeDoDonoDoKv(env, escola);
  const chave = await chaveMestra.chaveDaEscola(env, escola);
  const sobreposto = {};
  if (doKv.nome) sobreposto.PROFESSOR_NOME = doKv.nome;
  if (doKv.slug) sobreposto.PROFESSOR_SLUG = doKv.slug;
  /* O NOME DA ESCOLA, para a página de «a criar» (24/11/2026). Sem ele a página só tinha o slug,
   * e o slug é o endereço, não o nome. */
  if (doKv.escola) sobreposto.ESCOLA_NOME = doKv.escola;
  if (doKv.hash) { sobreposto.SENHA_DIRECAO_HASH = doKv.hash; sobreposto.SENHA_DIRECAO_SAL = doKv.sal || ''; }
  if (chave) sobreposto.SENHA_CRIPTO = chave;
  if (!Object.keys(sobreposto).length) return env;
  return Object.assign({}, env, sobreposto);
}

/**
 * O ESTADO COMERCIAL, DO KV DA ESCOLA (25/11/2026).
 *
 * A chave é a mesma que a raiz escreve (`bastidores/<escola>/comercial`, ver `raiz.js`): uma
 * chave, dois leitores, e é isso que impede a lista das vivas de dizer «ativa» sobre uma escola
 * que o endereço recusa.
 *
 * A LEITURA SAIU DAQUI (16/11/2026). Ela mora em `../nucleo/comercial.js`, e não por arrumação:
 * a rota da senha do professor vive em `bastidores.js`, que este ficheiro já carrega — pedir-lhe
 * o estado comercial daqui seria um `require` circular, e o caminho que se escolheu sem pensar
 * foi não pedir. O resultado foi a tela do professor com um veredicto que nunca podia acontecer.
 * Um facto que dois sítios perguntam mora onde os dois o alcançam.
 */
const comercialDaEscola = comercialDoNucleo.comercialDaEscola;
/**
 * ESTE PEDIDO ESCREVE? — a pergunta que separa «ler» de «editar» (25/11/2026).
 *
 * A REGRA É `GET` LÊ TUDO O RESTO ESCREVE, com as excepções declaradas: as rotas que são `POST`
 * por natureza e não escrevem nada — a porta da direção, a senha do professor, o bilhete do ato.
 * Sem elas, uma escola suspensa fechava também a ENTRADA de quem já trabalha nela, e ninguém
 * conseguiria chegar às páginas para ler o que está feito. «Só leitura» que não deixa entrar não
 * é leitura nenhuma.
 *
 * A PORTA DA DIREÇÃO FALTAVA, e o sintoma foi medido a 16/11/2026: com a escola desabilitada, a
 * professora abria a escola, escrevia a senha em Bastidores e recebia «senha não reconhecida» —
 * sobre uma senha certa. O `validar-producao` não escreve nada (emite um token assinado, sem
 * estado); recusá-lo fechava a única porta que dá acesso a TUDO o que é «só ler». Ela própria o
 * tinha dito: «só tem acesso a ler as coisas que já foram desenvolvidas». Não se lê o que não se
 * consegue abrir.
 */
const POSTS_QUE_SO_LEEM = new Set([
  '/api/bastidores/validar-producao',
  '/api/bastidores/validar-senha',
  '/api/bastidores/ato',
  /* A FICHA DO PROFESSOR É `POST` PORQUE DEVOLVE DADO PESSOAL, E NÃO PORQUE ESCREVE (16/11/2026).
   * O verbo foi escolhido para o CPF e o telefone não viajarem num endereço; a operação é uma
   * leitura, e uma escola suspensa tem de a poder fazer — «só tem acesso a ler as coisas que já
   * foram desenvolvidas». É o mesmo caso do `validar-senha`: `POST` por natureza, leitura no
   * efeito. Sem esta linha, a aba do cadastro abria vazia numa escola suspensa, e a pessoa
   * concluía que a ficha se perdera. */
  '/api/bastidores/ficha-do-professor',
]);

function ehEscrita(request, path) {
  const metodo = String((request && request.method) || 'GET').toUpperCase();
  if (metodo === 'GET' || metodo === 'HEAD' || metodo === 'OPTIONS') return false;
  if (metodo === 'POST' && POSTS_QUE_SO_LEEM.has(path)) return false;
  return true;
}

/* A REDE DO PEDIDO SAIU DAQUI, SEM MUDAR DE REGRA (11/12/2026) — ver `motor/nucleo/…`. O segundo
 * chamador é a criação da escola, no painel da raiz, e obrigar outro Worker a carregar esta ponte
 * inteira (Bastidores, cadeia, ASSET) para ler dois cabeçalhos seria pagar um módulo por uma
 * função. A regra — «o `CF-Connecting-IP` ganha ao `X-Forwarded-For`, e da cadeia só o primeiro» —
 * é uma só e vive agora no núcleo; uma segunda cópia nas duas pontes divergiria à primeira
 * correcção. Continua exportada daqui, e o `provar-o-link-de-acesso` continua a medi-la por este
 * nome. */

/**
 * O PORTÃO DA REDE — a 0a (11/12/2026): «a escola só entra pela rede autorizada».
 *
 * **A REGRA É DO NÚCLEO, A LISTA É DA ESCOLA, E O 404 É DA PONTE.** A decisão está em
 * `motor/nucleo/portao-de-rede.js` (puro, medido sem bancada); a leitura e a escrita da lista em
 * `motor/servidor/acessos.js`; aqui está a TERCEIRA coisa, e só ela: transformar «não passa» na
 * resposta que um endereço inexistente daria.
 *
 * **404, E NUNCA 403** — a regra que o projeto já aplicou três vezes, e a última está duas
 * linhas acima: «um 401 ou uma frase diriam a quem tentasse que ali há uma porta». O corpo é o
 * MESMO `'não encontrado'` do host que nenhuma escola reclama, e é de propósito: quem está fora da
 * rede não pode distinguir «esta escola existe e está fechada para mim» de «este endereço não
 * existe». Um texto diferente seria o mapa que a §10.8 recusa.
 *
 * ── AS TRÊS EXCEPÇÕES, e cada uma tem motivo escrito ────────────────────────────────────────────
 *
 *   · `/acesso/<token>` — a exigência declarada da §6 daquele plano: «a rota responde a qualquer
 *     rede, porque é ela que CRIA a autorização. Fechá-la seria pedir a chave a quem está a bater
 *     à porta.» Já foi servida antes desta linha (`respostaDoAcesso`), e a excepção fica aqui
 *     escrita por duas razões: para quem ler esta função saber que ela existe, e para o dia em que
 *     a ordem mudar.
 *   · `/api/saude` — é o diagnóstico, e as páginas de erro mandam a pessoa a ele
 *     («Diagnóstico: curl <origin>/api/saude»). Um diagnóstico que só se lê de dentro da rede não
 *     serve para o caso em que a escola NÃO abre — que é exactamente quando ele é preciso. O que
 *     ele devolve é identidade de deploy, e nenhum dado de ninguém.
 *   · `/api/contato` — o «Fale conosco» não é conteúdo da escola (é o que a nota dele, mais abaixo,
 *     já diz sobre as travas dela). Uma escola que não consegue abrir é precisamente quem precisa
 *     de falar com a casa, e fechar a caixa de correio de quem está trancado fora seria a pior
 *     altura para a fechar.
 *
 * **O QUE ISSO NÃO ABRE:** nada da escola. Nenhuma das três lê um ficheiro do pacote, e nenhuma
 * devolve apelido, turma, professor, elenco ou documento.
 *
 * ── E O QUE ACONTECE QUANDO A LEITURA FALHA ────────────────────────────────────────────────────
 *
 * **Passa, e fica dito.** A decisão é do núcleo (`decidir`, motivo `sem-leitura`), e a razão está
 * escrita lá: um soluço do KV não é um pedido fora da rede, e fechar por causa dele derrubaria uma
 * escola inteira por um problema que não é dela. É a mesma cautela do «não sei não é não» que o
 * `senhaDoProfessorDaEscolaOk` já aplica. **Não é fail-open por descuido: é fail-open declarado**,
 * e a prova mede-o para que ninguém o leia como garantia.
 */
const CAMINHOS_FORA_DO_PORTAO = new Set(['/api/saude', '/api/contato']);

async function portaoDaRedeDaEscola(request, env, path) {
  if (!path || path === '/acesso' || path.startsWith('/acesso/')) return null;
  if (CAMINHOS_FORA_DO_PORTAO.has(path)) return null;
  const escola = String((env && env.ESCOLA_SLUG) || '').trim();
  if (!escola) return null;
  const acessos = require('./acessos.js');
  const este = redeDoPedido(request);
  const decisao = await acessos.portaoDeRede({ kv: env && env.PADD_KV, escola, ip: este.ip });
  if (decisao.passa) return null;
  /* O 404 É O MESMO DE UM HOST SEM ESCOLA, corpo e tudo. A única coisa que muda é o `no-store`,
   * que aqui não é sobre cache: é para o navegador não guardar um «não encontrado» e continuar a
   * mostrá-lo depois de a rede ser autorizada. */
  return new Response('não encontrado', {
    status: 404,
    headers: { 'Content-Type': 'text/plain;charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

/**
 * A PÁGINA DO LINK — `GET /acesso/<token>` (10/12/2026).
 *
 * Três decisões que estão escritas na página e não no código:
 *
 * 1. **As recusas são a página, e não um erro.** Um link usado, expirado ou revogado devolve **200
 *    com a frase** — quem abre isto recebeu um link num WhatsApp e não sabe o que é o Sistema
 *    Lastro; uma página de erro do servidor não lhe diz o que fazer. O **404** fica para o token
 *    que não existe, e é deliberadamente seco: dizer «este token não é desta escola» a quem o
 *    inventou seria um mapa.
 * 2. **O endereço IP NÃO SE MOSTRA a quem tem o link.** O registo guarda-o (é a prova do que se
 *    autorizou), e a página diz **quando** o link foi usado — mas um link reencaminhado não deve
 *    revelar o endereço de quem o usou primeiro. É a diferença entre «a prova existe» e «a prova é
 *    pública».
 * 3. **A leitura que falhou é 503**, e a página di-lo. É a mesma regra do painel e da visita:
 *    «não consegui ler» não é «não existe».
 *
 * A escrita acontece ANTES de a página ser montada, e o desfecho dela é o que a página conta: se a
 * vaga não entrou na lista de endereços da escola, dizer «acesso liberado» seria a mentira que este
 * mecanismo existe para não contar.
 */
/** O nome do cookie que lembra o aparelho. Um só, e é este em todo o sistema. */
const COOKIE_DO_APARELHO = 'lastro_aparelho';

/** O valor de um cookie do pedido. Um leitor pequeno, e é de propósito: não se carrega uma livraria
 * para ler um cabeçalho. */
function valorDoCookie(cabecalho, nome) {
  const texto = String(cabecalho || '');
  for (const parte of texto.split(';')) {
    const corte = parte.indexOf('=');
    if (corte === -1) continue;
    if (parte.slice(0, corte).trim() !== nome) continue;
    try { return decodeURIComponent(parte.slice(corte + 1).trim()); } catch (erro) { return ''; }
  }
  return '';
}

/**
 * A PÁGINA DO LINK — e agora ela tem DUAS (10/12/2026).
 *
 * A primeira versão dizia «acesso liberado» e mandava abrir a escola. Ela testou e a resposta foi a
 * pergunta certa: **«esse link leva exatamente pra onde?»**. Levava a uma porta que ainda não está
 * fechada (o portão da 0a não existe) e a nenhum relatório — porque o relatório é a Fase C do
 * `PLANO-DOS-RELATORIOS.md`.
 *
 * O que este ficheiro passou a fazer, com as três decisões dela:
 *
 *   1. **o link ancora numa aluna** — a página diz de quem é o relatório que este aparelho abre;
 *   2. **pede o código de seis dígitos** em cada aparelho novo, e não volta a pedi-lo no mesmo
 *      aparelho: o cookie é a porta giratória, o código é o portão (a medição de 09/12);
 *   3. **e diz a verdade sobre o relatório**: ele ainda está por vir. Uma frase a prometer uma
 *      página que não existe seria pior do que a ausência dela.
 *
 * O CÓDIGO CHEGA POR `POST` — nunca pelo endereço. Um código no URL entra no histórico do navegador,
 * no `Referer` e nos registos do servidor; no corpo, não entra em nenhum dos três.
 *
 * AS RECUSAS CONTINUAM A SER A PÁGINA, e não um erro: quem abre isto recebeu um link num WhatsApp e
 * não sabe o que é o Sistema Lastro. O **404** fica para o token que não existe, e é seco.
 *
 * O `prefixo` entra na página (sem ele, o botão e o ícone apontariam para fora do shard). O
 * **formulário não tem `action`**: um `<form>` sem `action` publica no próprio endereço, e é a
 * única forma de o prefixo não ter de ser escrito outra vez aqui — a família de defeito do `/breu`
 * já custou quatro correcções.
 */
/* ═══ A ÁREA DO PROFESSOR — ETAPA 11 DO `PLANO-DOS-RELATORIOS.md` ═══════════════════════════════
 *
 * Duas respostas, e a divisão é a regra inteira:
 *
 *   · a CASCA, que se serve sem senha e não tem dado nenhum — um campo, um botão, e a frase do que
 *     é isto;
 *   · o CONTEÚDO, que só sai depois de a senha conferir, e sai montado no servidor (`pagina-do-
 *     professor.js`), a partir do pacote publicado.
 *
 * A SENHA NUNCA VAI NO ENDEREÇO. Ela viaja no corpo de um `POST` — como o código do aluno, e pela
 * mesma razão: um segredo no URL entra no histórico, no `Referer` e nos registos.
 *
 * E A RESPOSTA NÃO DIZ SE A ESCOLA TEM CICLO. Uma senha errada recebe a mesma casca com a frase da
 * recusa; não há um ramo que revele «existe, mas a senha está errada» com mais detalhe do que isso.
 */

/** A casca da área do professor: sem senha, sem dado. */
function cascaDaAreaDoProfessor(prefixo, aviso) {
  const corpo = [
    '<header><p class="olho">Sistema Lastro · área do professor</p>',
    '<p class="ficha">O ciclo inteiro num lugar: o planejamento, a execução, as alunas, o '
    + 'instrumento e o caderno.</p></header>',
    aviso ? '<p class="erro">' + esc(aviso) + '</p>' : '',
    /* `action` vazio de propósito: o formulário publica no próprio endereço, e é o servidor que
     * responde com o conteúdo. É o caminho de quem está sem JavaScript; com script, o `submit` é
     * interceptado e a senha vai por `fetch`, sem recarregar. */
    '<form id="porta" method="post">',
    '<label for="senha">Senha do professor</label>',
    '<input id="senha" name="senha" type="password" autocomplete="current-password" required '
    + 'autofocus>',
    '<button type="submit">Abrir</button>',
    '</form>',
    '<p class="nota">É a mesma senha que abre o ciclo no lançamento — não há uma segunda. '
    + 'A página não guarda a senha: cada abertura a pede outra vez.</p>',
    '<p class="acoes"><a href="' + esc(String(prefixo || '') + '/') + '">Abrir a escola</a></p>',
  ].join('');

  /* O SCRIPT É O ÚNICO DOBRAMENTO: intercepta o formulário e injeta o corpo que a rota devolve.
   * O `<script>` que vem DENTRO do corpo injetado não corre por `innerHTML` — o padrão do DOM —, e
   * por isso ele é trocado por um elemento novo (ver `ligarOsScripts`). Sem isto, as abas
   * apareciam e não trocavam: o defeito que parece «a página carregou e não funciona». */
  const script = '<script>(function(){'
    + 'var f=document.getElementById("porta");if(!f)return;'
    + 'var aviso=document.getElementById("aviso-do-professor");'
    + 'function ligarOsScripts(alvo){'
    + '[].slice.call(alvo.querySelectorAll("script")).forEach(function(s){'
    + 'var n=document.createElement("script");n.textContent=s.textContent;'
    + 's.parentNode.replaceChild(n,s);});}'
    + 'f.addEventListener("submit",function(ev){'
    + 'ev.preventDefault();'
    + 'var senha=document.getElementById("senha").value;'
    + 'if(!senha){if(aviso){aviso.textContent="Escreva a senha do professor.";}return;}'
    + 'if(aviso){aviso.textContent="A conferir…";}'
    + 'fetch("/api/area-do-professor",{method:"POST",'
    + 'headers:{"Content-Type":"application/json"},body:JSON.stringify({senha:senha})})'
    + '.then(function(r){return r.json();})'
    + '.then(function(j){'
    + 'if(!j.ok){if(aviso){aviso.textContent=j.erro||"A senha foi recusada — confira e escreva '
    + 'outra vez.";}return;}'
    + 'var caixa=document.getElementById("porta-caixa");'
    + 'if(caixa){caixa.hidden=true;}'
    + 'var alvo=document.getElementById("conteudo");'
    + 'if(!alvo){return;}'
    + 'alvo.hidden=false;alvo.innerHTML=j.html;ligarOsScripts(alvo);'
    + 'document.getElementById("senha").value="";'
    + '})'
    + '.catch(function(){if(aviso){aviso.textContent="Não consegui falar com o servidor agora — '
    + 'tente outra vez.";}});'
    + '});'
    + '})();</script>';

  return '<div id="porta-caixa">' + corpo + '</div>'
    + '<p id="aviso-do-professor" class="erro" role="status"></p>'
    + '<div id="conteudo" hidden></div>'
    + script;
}

async function respostaDaAreaDoProfessor(request, env, prefixo, menu, pedido) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Este endereço não aceita esse pedido.', { status: 405,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' } });
  }
  const html = comPrefixoDosCaminhos(paginaEstado('Relatórios do ciclo',
    cascaDaAreaDoProfessor(prefixo)), prefixo);
  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html;charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
      /* A ÁREA DO PROFESSOR NÃO SE INDEXA, pela mesma razão da página do aluno: é de alguém. */
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

async function respostaDoConteudoDoProfessor(request, env, prefixo, menu, pedido) {
  const json = (corpo, status) => new Response(JSON.stringify(corpo), {
    status: status || 200,
    headers: { 'Content-Type': 'application/json;charset=utf-8', 'Cache-Control': 'no-store' },
  });

  if (request.method !== 'POST') {
    return json({ ok: false, erro: 'esta rota recebe a senha por POST' }, 405);
  }

  const bruto = await request.text().catch(() => '');
  const tipo = String(request.headers.get('content-type') || '');
  let senha = '';
  let porFormulario = false;
  if (/application\/json/i.test(tipo)) {
    try { senha = String((JSON.parse(bruto || '{}') || {}).senha || ''); } catch (e) { senha = ''; }
  } else {
    // O caminho de quem está sem JavaScript: a resposta é a PÁGINA, e não JSON.
    porFormulario = true;
    try { senha = String(new URLSearchParams(bruto || '').get('senha') || ''); } catch (e) { senha = ''; }
  }

  /* A CONFERÊNCIA É A MESMA DO LANÇAMENTO — e não uma segunda. `senhaDoProfessor` já compõe o
   * registo da escola e o `SENHA_PROFESSOR`, na ordem que a casa decidiu (24/11/2026). */
  let confere = false;
  try { confere = await senhaDoProfessor(env)(senha); } catch (e) { confere = false; }

  if (!confere) {
    const recusa = 'A senha foi recusada — confira e escreva outra vez.';
    if (!porFormulario) return json({ ok: false, erro: recusa }, 401);
    const html = comPrefixoDosCaminhos(paginaEstado('Relatórios do ciclo',
      cascaDaAreaDoProfessor(prefixo, recusa)), prefixo);
    return new Response(html, {
      status: 401,
      headers: { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow' },
    });
  }

  const pagina = require('./pagina-do-professor.js');
  const documento = require('./pagina-de-documento.js');
  let carregado = { ciclos: [], naoAbriram: 0, professorNome: '' };
  try {
    carregado = await pagina.carregarDoProfessor({ env });
  } catch (e) { /* sem leitura: a página monta-se vazia, e diz que não abriu */ }

  const montada = pagina.paginaDoProfessor({
    escola: String((env && env.ESCOLA_SLUG) || ''),
    escolaNome: (carregado.ciclos[0] && carregado.ciclos[0].meta
      && carregado.ciclos[0].meta.escola) || String((env && env.ESCOLA_SLUG) || ''),
    professorNome: carregado.professorNome,
    ciclos: carregado.ciclos,
  });

  /* O QUE VOLTA PARA O FORMULÁRIO É O CORPO E OS SCRIPTS, e não a página (11/12/2026). O `<script>`
   * que vem por `innerHTML` não corre — o `ligarOsScripts` da casca troca-o por um elemento novo,
   * e é por isso que as abas continuam a funcionar depois de a senha abrir. */
  const pedacos = montada.corpo + (montada.scripts || [])
    .map((x) => '<script>' + x + '</script>').join('');

  if (!porFormulario) {
    return json({ ok: true, html: comPrefixoDosCaminhos(pedacos, prefixo) });
  }

  /* A PÁGINA INTEIRA É A DE DOCUMENTO (11/12/2026) — `header.doc` + `.conteudo`, com a folha da casa
   * em `/assets/style.css`. Era a `paginaEstado`: um cartão branco de 34rem, corpo em serifa, sem
   * barra e sem listagem — e é exactamente o que ela viu e recusou. A barra entra aqui (o professor
   * está dentro da Área do Professor); a página da aluna não a leva, porque quem a abre é a família. */
  const html = comPrefixoDosCaminhos(documento.paginaDeDocumento({
    titulo: montada.titulo,
    subtitulo: montada.subtitulo,
    ficha: montada.ficha,
    corpo: montada.corpo,
    nav: navModulo.desenhar(menu, pedido, { titulo: montada.titulo }) || '',
    scripts: montada.scripts || [],
    noindex: true,
  }), prefixo);
  return new Response(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store, max-age=0',
      'X-Robots-Tag': 'noindex, nofollow' },
  });
}

async function respostaDoAcesso(request, env, path, prefixo) {
  const acessos = require('./acessos.js');
  const liberacao = require('../nucleo/liberacao.js');
  const fuso = require('../nucleo/fuso.js');
  const escola = String((env && env.ESCOLA_SLUG) || '').trim();
  const token = String(path.slice('/acesso/'.length) || '').replace(/\/+$/, '').trim();
  const voltar = String(prefixo || '') + '/';

  /* `extra.paginaInteira` É O DOCUMENTO (11/12/2026). A página da aluna deixou de ser um cartão de
   * estado: ela é um documento da casa, com a folha em `/assets/style.css` e as abas. O `responder`
   * continua a ser o dono dos cabeçalhos e do cookie — o que muda é quem escreve o HTML. */
  const responder = (titulo, corpoHtml, status, extra) => {
    const html = comPrefixoDosCaminhos(
      (extra && extra.paginaInteira) ? corpoHtml : paginaEstado(titulo, corpoHtml), prefixo);
    const headers = {
      'Content-Type': 'text/html;charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
      /* A PÁGINA DO LINK NÃO SE INDEXA. 32 hex já não se adivinham; isto impede o outro caminho —
       * que alguém a cole num sítio público e um motor a arquive. */
      'X-Robots-Tag': 'noindex, nofollow',
    };
    if (extra && extra.cookie) headers['Set-Cookie'] = extra.cookie;
    return new Response(html, { status: status || 200, headers });
  };

  if (!token) {
    return responder('Acesso', '<p>Este endereço está incompleto. Confira se copiou o link inteiro.</p>', 404);
  }

  /* O COOKIE E O CÓDIGO. O código vem do corpo de um `POST`; o cookie, do cabeçalho. Os dois são
   * opcionais aqui, e é o núcleo que decide o que falta. */
  const aparelho = valorDoCookie(request.headers.get('cookie'), COOKIE_DO_APARELHO);
  let codigo = '';
  if (request.method === 'POST') {
    const corpo = await request.text().catch(() => '');
    try {
      codigo = String(new URLSearchParams(corpo).get('codigo') || '').replace(/\D/g, '').slice(0, 6);
    } catch (erro) { codigo = ''; }
  } else if (request.method !== 'GET' && request.method !== 'HEAD') {
    return responder('Acesso', '<p>Este endereço não aceita esse pedido.</p>', 405);
  }

  const rede = redeDoPedido(request);
  const desfecho = await acessos.abrirLink({
    kv: env && env.PADD_KV, escola, token, rede, codigo, aparelho,
    quando: new Date().toISOString(),
  });

  if (desfecho.estado === 'leitura-falhou' || desfecho.estado === 'lista-nao-gravada') {
    return responder('Não foi possível completar',
      '<p>Não consegui gravar a liberação agora — nada foi autorizado, e o link continua válido.</p>'
      + '<p>Abra o link outra vez daqui a pouco, pelo mesmo aparelho.</p>', 503);
  }

  if (desfecho.estado === 'inexistente') {
    return responder('Este link não existe',
      '<p>Confira se copiou o endereço inteiro, ou peça um link novo à escola.</p>', 404);
  }

  /* ── O FORMULÁRIO DO CÓDIGO ────────────────────────────────────────────────────────────────
   *
   * Aparece quando o aparelho é novo (`precisa-codigo`) e quando o código não conferiu
   * (`codigo-errado`). Nos dois casos a página é a mesma, com a frase do estado por cima — quem se
   * enganou a digitar não deve perder o formulário. */
  if (desfecho.estado === 'precisa-codigo' || desfecho.estado === 'codigo-errado') {
    const deQuem = (desfecho.registo && desfecho.registo.aluna && desfecho.registo.aluna.apelido) || '';
    return responder('Digite o código',
      (desfecho.estado === 'codigo-errado'
        ? '<p class="erro">' + esc(liberacao.fraseDoEstado('codigo-errado')) + '</p>'
        : '<p>Este é um aparelho novo. Digite o código de seis dígitos que veio junto com o link.</p>')
      + (deQuem ? '<p>O acesso é ao relatório de <strong>' + esc(deQuem) + '</strong>.</p>' : '')
      + '<form method="post">'
      + '<label for="codigo">Código de seis dígitos</label>'
      + '<input id="codigo" name="codigo" inputmode="numeric" autocomplete="one-time-code" '
      + 'maxlength="6" pattern="[0-9]{6}" required autofocus>'
      + '<button type="submit">Entrar</button>'
      + '</form>');
  }

  if (!desfecho.ok) {
    /* DAQUI PARA BAIXO NÃO HÁ O QUE FAZER: cheio, revogado, bloqueado, sem rede. A frase é a do
     * núcleo, e nenhuma delas fala em token, hash ou IP. */
    const titulo = desfecho.estado === 'cheio' ? 'Este acesso já está em quatro aparelhos'
      : desfecho.estado === 'revogado' ? 'Este acesso foi desativado'
        : 'Não foi possível completar';
    return responder(titulo, '<p>' + esc(liberacao.fraseDoEstado(desfecho.estado)) + '</p>');
  }

  /* ── ENTROU ────────────────────────────────────────────────────────────────────────────────
   *
   * O `Set-Cookie` só se põe quando o aparelho é NOVO: um aparelho que já estava na lista traz o
   * mesmo id, e reescrever o cookie em cada abertura seria uma escrita por clique para dizer o que
   * já está dito.
   *
   * O `Path` LEVA O PREFIXO, e tem de levar: no shard a página vive em `/breu/acesso/…`, e um cookie
   * com `Path=/` viajaria para dentro da escola inteira — para rotas que não têm nada a ver com
   * isto. `HttpOnly` porque nenhum script desta página precisa de o ler; `SameSite=Lax` porque o
   * link chega de fora (WhatsApp, e-mail) e um `Strict` faria o primeiro clique chegar sem ele. */
  const quando = desfecho.registo && desfecho.registo.criadoEm
    ? fuso.quandoLocal(desfecho.registo.criadoEm) : '';
  const deQuem = (desfecho.registo && desfecho.registo.aluna && desfecho.registo.aluna.apelido) || '';
  const quantos = liberacao.aparelhosDe(desfecho.registo).length;
  const restam = liberacao.vagasLivres(desfecho.registo);

  const cookie = desfecho.novo && desfecho.aparelho
    ? COOKIE_DO_APARELHO + '=' + encodeURIComponent(desfecho.aparelho)
      + '; Path=' + String(prefixo || '') + '/acesso/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax'
    : '';

  /* ── E AGORA A PÁGINA DELA (11/12/2026) ─────────────────────────────────────────────────────
   *
   * Aqui estava «o relatório ainda está a ser preparado». Era verdade a 10/12, e deixou de o ser:
   * a página do aluno é a Fase C do `PLANO-DOS-RELATORIOS.md` §4.2, e a frase dela foi a pergunta
   * certa — «esse link leva exatamente pra onde? […] não temos página». Agora tem.
   *
   * **O `alunaId` VEM DO REGISTO DO ACESSO, e não do pedido.** O token é a única coisa que viajou
   * no endereço; de quem é o relatório é o que o registo diz. Um `?aluna=` aqui seria a porta que
   * este mecanismo inteiro existe para fechar.
   *
   * A PÁGINA DEGRADA EM VEZ DE REBENTAR: sem os dados do ciclo (a chave que não abre, o pacote que
   * não está), ela mostra o que sabe — o nome dela, o ciclo, e o que falta —, e não uma página em
   * branco nem um erro. Uma aluna a quem a escola deu um link não pode receber um stack trace. */
  const alunaDoAcesso = (desfecho.registo && desfecho.registo.aluna) || null;
  if (alunaDoAcesso && String(alunaDoAcesso.id || '').trim()) {
    const alunaId = String(alunaDoAcesso.id).trim();
    const apelido = String(alunaDoAcesso.apelido || alunaId);
    const pagina = require('./pagina-da-aluna.js');
    let carregado = { ciclos: [], regua: [], naoAbriram: 0, modalidade: '', professorNome: '' };
    let anamneses = [];
    try {
      carregado = await pagina.carregarDaAluna({ env, alunaId });
    } catch (e) { /* sem dados: a página diz o que falta, abaixo */ }
    try {
      anamneses = await bastidores.anamnesesDaAluna(env, escola, alunaId);
    } catch (e) { anamneses = []; }
    const montada = pagina.paginaDaAluna({
      alunaId,
      apelido,
      escola: escola,
      escolaNome: (carregado.ciclos[0] && carregado.ciclos[0].meta
        && carregado.ciclos[0].meta.escola) || escola,
      modalidade: carregado.modalidade,
      professorNome: carregado.professorNome,
      regua: carregado.regua,
      ciclos: carregado.ciclos,
      anamneses,
    });
    /* A PÁGINA DELA É A DE DOCUMENTO — `header.doc` + `.conteudo`, com a folha da casa, e SEM BARRA
     * (11/12/2026). Quem abre isto é a família, a partir de um link no telemóvel: mostrar-lhe
     * «Bastidores» e «Área do Professor» seria abrir-lhe a planta da casa. O `nav` vazio é a
     * resposta certa, e o `nav.js` não desenha nada quando não há barra. */
    const documento = require('./pagina-de-documento.js');
    const html = documento.paginaDeDocumento({
      titulo: apelido,
      subtitulo: montada.subtitulo,
      ficha: montada.ficha,
      corpo: montada.corpo,
      nav: '',
      scripts: montada.scripts || [],
      noindex: true,
    });
    return responder(apelido, html, 200, { cookie, paginaInteira: true });
  }

  return responder('Aparelho autorizado',
    '<p>Este aparelho está autorizado'
    + (deQuem ? ' a abrir o relatório de <strong>' + esc(deQuem) + '</strong>' : '') + '.</p>'
    + '<p>O acesso está guardado, mas este registo não diz de que aluna é — peça um link novo à '
    + 'escola.</p>'
    + (quando ? '<p class="discreto">Liberado em ' + esc(quando) + '.</p>' : '')
    + '<p>Este acesso está em ' + quantos + ' de ' + liberacao.APARELHOS_POR_ALUNA + ' aparelhos'
    + (restam > 0 ? ' — ainda pode entrar em ' + restam + ' aparelho' + (restam === 1 ? '' : 's')
      + ', com o mesmo link e o mesmo código.' : '.')
    + '</p>'
    + '<p class="acoes"><a href="' + esc(voltar) + '">Abrir a escola</a></p>', 200,
    { cookie });
}

async function fetch(request, env) {
  env = credenciaisDoAmbiente(env);
  let url = new URL(request.url);
  let path = url.pathname;

  // O subdomínio do pedido — a identidade de rede do Worker. Numa escola é
  // `<escola>.tmenegaz77.workers.dev`; na raiz é `danca.tmenegaz77.workers.dev`.
  const subdominio = mapaDeEscolas.subdominioDe(url.hostname);

  /* A ESCOLA VEM DO DADO, E NÃO DO DEPLOY (13/11/2026).
   *
   * Aqui esteve a trava que exigia `ESCOLA_SLUG` nas `vars` do wrangler e a comparava com o
   * subdomínio. Ela fazia o seu trabalho — apanhava o deploy trocado —, e ao mesmo tempo
   * prendia a identidade ao deploy: mudar um slug era reeditar e reimplantar, e cada escola
   * exigia o seu próprio Worker com o seu próprio nome escrito na configuração.
   *
   * A escola passa a resolver-se por um mapa em KV (`escolas/por-host`, ver
   * `mapa-de-escolas.js`), com cache de isolate. A trava NÃO se perdeu: mudou de lugar.
   *   · mapa e `vars` a dizerem escolas diferentes → erro visível (`conflito`);
   *   · sem entrada no mapa, vale a `vars` — e aí a comparação com o subdomínio continua, como
   *     antes (`origem: 'vars'`);
   *   · sem mapa e sem `vars` → não se serve nada.
   */
  /* O `Referer` VAI JUNTO (11/12/2026): é a PÁGINA que fez o pedido, e é por ele que um `/api/…`
   * chamado de uma página estática do pacote (`/breu/…/lancamento`) encontra a escola que a rota
   * sozinha não nomeia. Ver `escolaDoReferer`, em `mapa-de-escolas.js`. */
  const resolucao = await mapaDeEscolas.resolver(env, url.hostname, path,
    request.headers.get('referer'));
  const escolaResolvida = resolucao.escola;

  /* A ESCOLA VEM NO CAMINHO, E O CAMINHO SAI DA FRENTE (06/12/2026).
   *
   * Quando a escola foi resolvida pelo primeiro segmento (`/breu/aulas/`), esse segmento é
   * ENDEREÇO e não conteúdo: tudo o que vem depois dele é o caminho de sempre. Tirá-lo aqui, uma
   * vez, é o que faz o resto do ficheiro — os ramos `/api/…`, a porta, a reescrita da árvore, o
   * 302 do endereço colado — continuar a ver os mesmos caminhos que via antes, sem uma linha
   * mudar. É a razão de a mudança ser pequena: o prefixo entra e sai na porta.
   *
   * O `request` é reconstruído (e não só o `path`), porque há ramos que voltam a fazer
   * `new URL(request.url)` — a porta e o `portaFetch`, entre outros. Corrigir só a variável
   * deixaria esses ramos a servir o caminho do browser.
   *
   * E `prefixoDaEscola` não é cosmética: é ele que `comAparencia` usa para devolver os `href` e
   * `src` ABSOLUTOS com o segmento à frente. Sem isso, a primeira página abre e o primeiro clique
   * sai do prefixo. */
  let prefixoDaEscola = '';
  if (resolucao.origem === 'caminho') {
    prefixoDaEscola = '/' + escolaResolvida;
    const semPrefixo = path.slice(prefixoDaEscola.length);
    const alvo = semPrefixo.charAt(0) === '/' ? semPrefixo : '/' + semPrefixo;
    request = new Request(new URL(alvo + url.search, request.url), request);
    url = new URL(request.url);
    path = url.pathname;
  }
  if (escolaResolvida && escolaResolvida !== env.ESCOLA_SLUG) {
    /* A CÓPIA, E NÃO A MUTAÇÃO. O `env` do Worker é partilhado pela invocação inteira; escrever
     * nele deixaria o valor resolvido para o pedido seguinte se o runtime o reutilizasse. A cópia
     * mantém o mesmo binding de KV (é a mesma referência) e o mesmo ASSETS, e todo o motor
     * continua a ler `env.ESCOLA_SLUG` sem saber que a origem mudou. */
    env = Object.assign({}, env, { ESCOLA_SLUG: escolaResolvida });
  }

  /* A IDENTIDADE DA ESCOLA, RESOLVIDA DO KV PARA O `env` DO PEDIDO (15/11/2026).
   *
   * O shard serve N escolas com UM `env`. Três coisas que a escola lia do `env` — e que são DELA,
   * não do Worker — passam a ser resolvidas aqui, a partir do KV daquela escola, e postas na cópia
   * que o pedido inteiro já usa. É o mesmo sítio e o mesmo mecanismo do `ESCOLA_SLUG` acima, e é
   * de propósito: um segundo sítio de injecção divergiria do primeiro.
   *
   *   · `SENHA_CRIPTO` — a chave da escola, DERIVADA da mestra (`chave-mestra.js`). Sem isto a
   *     anamnese responde «falta a SENHA_CRIPTO», que é o defeito que a pesquisadora viu na tela.
   *     Numa escola de antes não há mestra: `chaveDaEscola` devolve o segredo antigo, e nada muda.
   *   · `PROFESSOR_NOME` / `PROFESSOR_SLUG` — o dono. O nome já vinha do KV (`nomeDoDono`), mas o
   *     SLUG não, e era por isso que a `calango` deixou de mostrar «Pe Torto» na lista de
   *     professores: sem slug, o dono é descartado. Com ele resolvido aqui, as doze leituras de
   *     `slugDoDono(env)` continuam a funcionar sem uma linha mudar.
   *
   * A ORDEM É A REGRA: o KV manda, o `env` é reserva. Um Worker de escola (um `env` por escola)
   * continua a funcionar como sempre; um shard passa a ter a identidade certa por pedido. */
  env = await comIdentidadeDaEscola(env, escolaResolvida);

  /* A IDENTIDADE DO CONTEÚDO — o que substitui a comparação que se perdeu.
   *
   * Sem a `vars`, o mapa diz a escola pelo HOST — mas ninguém confere se o pacote publicado neste
   * Worker é o DESSA escola. É exactamente o deploy trocado de antes (a config de uma escola no
   * Worker de outra), e ele continua a poder acontecer: `name` certo, `assets.directory` errado.
   *
   * O `escola.json` do pacote (`montar-publicacao.js` escreve-o) é a resposta a «que conteúdo é
   * este?». Divergir dele é erro visível. Ausente, não se afirma nada — é o caso de um pacote
   * montado antes desta versão, e recusar servir por isso seria trocar uma falha silenciosa por
   * uma queda certa. */
  const escolaDoPacote = await identidadeDoPacote(env);

  const identidadeOk = Boolean(escolaResolvida)
    && !resolucao.conflito
    /* A comparação com o subdomínio SÓ vale no caminho da `vars`: é ali que ela é a única
     * evidência que existe. Com o mapa, um domínio próprio (`ballet.exemplo.com.br`) resolve
     * legitimamente por uma etiqueta que não é o slug. */
    && (resolucao.origem !== 'vars' || subdominio === resolucao.esperada);

  // A SAÚDE (o «OK»): responde QUEM é este Worker e se a identidade bate — para
  // verificar um deploy com `curl`, não por visita à página. Responde também
  // quando a identidade está quebrada (status 500 + o campo `erro`), para que o
  // diagnóstico não dependa de adivinhar.
  if (path === '/api/saude') {
    const corpo = {
      ok: identidadeOk && env.ESCOLA_HABILITADA !== 'nao',
      tipo: 'escola',
      slug: env.ESCOLA_SLUG || null,
      subdominio,
      /* DE ONDE VEU A ESCOLA (13/11/2026). Sem isto, um diagnóstico de «por que esta escola está
       * a servir outra coisa?» começa por adivinhar se o problema é o mapa, a var ou o pacote.
       * `origem: 'mapa'` é o regime novo; `'vars'` é o de antes, e continua válido. */
      origem: resolucao.origem,
      por: resolucao.por,
      escola_do_pacote: escolaDoPacote,
      habilitada: env.ESCOLA_HABILITADA !== 'nao',
      erro: identidadeOk
        ? null
        : (resolucao.conflito
          ? 'o mapa de escolas diz «' + String(escolaResolvida) + '» e a vars diz «'
            + String(resolucao.esperada) + '» — config × mapa trocados'
          : (resolucao.origem === 'nada'
            ? 'este host não está no mapa de escolas, e não há ESCOLA_SLUG — nenhuma escola reivindica este Worker'
            : 'ESCOLA_SLUG divergente do subdomínio — config × Worker trocados')),
    };
    return new Response(JSON.stringify(corpo), {
      status: identidadeOk ? 200 : 500,
      headers: { 'Content-Type': 'application/json;charset=utf-8' },
    });
  }

  // A trava, de fato: sem identidade, NADA serve — erro visível, não freio.
  /* O «FALE CONOSCO» NÃO É CONTEÚDO DA ESCOLA, e por isso vem ANTES das travas dela (18/11/2026).
   *
   * O rodapé com o canal para a casa está em TODAS as telas de TODAS as escolas, e o pedido que ele
   * manda não é sobre a escola: é alguém a tentar falar com quem fez o sistema. Prender esta rota
   * atrás do estado comercial ou do freio daria o pior desfecho possível — a escola suspensa fica
   * sem forma de pedir ajuda sobre a própria suspensão, e a pessoa que clica no rodapé recebe 402
   * ou 503 sem entender porquê.
   *
   * O QUE ISSO NÃO ABRE: nada da escola. A rota não lê um único ficheiro do pacote, não conhece o
   * `ESCOLA_SLUG` e não devolve nada do acervo — escreve numa chave de KV do pedido e manda um
   * e-mail para a casa. É a mesma coisa que a raiz faz, com o mesmo módulo. */
  if (path === '/api/contato') {
    return await contatoDoSite.responderContato(request, env);
  }

  /* O PACOTE DIZ OUTRA ESCOLA — e nenhuma das outras travas apanha isto, porque o host e a var
   * podem estar certos e o `assets.directory` errado. Só o conteúdo sabe que conteúdo é, e é por
   * isso que ele é conferido. */
  if (identidadeOk && escolaDoPacote && escolaDoPacote !== escolaResolvida) {
    return respostaEstado('Configuração incorreta do Worker',
      '<p>O mapa de escolas diz que este host é da escola <code>' + esc(escolaResolvida) +
      '</code>, e o pacote publicado aqui é o da escola <code>' + esc(escolaDoPacote) +
      '</code>.</p>' +
      '<p>Provável causa: <code>assets.directory</code> de outra escola no ' +
      '<code>wrangler</code> deste Worker. Reimplante com a config da escola certa.</p>' +
      '<p>Diagnóstico: <code>curl &lt;origin&gt;/api/saude</code></p>', 500);
  }

  /* UM HOST QUE NENHUMA ESCOLA RECLAMA NÃO É UM WORKER MAL CONFIGURADO (16/11/2026).
   *
   * «Quando eu acesso a página breu.padd.com.br aparece uma mensagem, configuração incorreta do
   * worker. [...] se não existe a escola não era nem para existir essa mensagem.»
   *
   * E tem razão, pela razão mais simples: quem chega a um endereço que não corresponde a escola
   * nenhuma não tem nada a consertar. A página de diagnóstico era para quem PODE consertar — e
   * quem pode é quem lê o `curl /api/saude`, não quem digita o endereço no navegador.
   *
   * A ROTA QUE SOBRA É O CASO NORMAL, e não a excepção. Um expurgo apaga o Worker e não as rotas
   * de todas as metades; uma criação que falhou a meio deixa o DNS e a rota no sítio. Enquanto a
   * rota existir, o pedido chega aqui — e a resposta certa é a de um endereço que não existe:
   * **404**, sem diagnóstico nenhum. A informação completa continua em `/api/saude`, que é onde
   * quem procura já sabe procurar.
   *
   * O QUE **NÃO** MUDA: as outras duas razões de `!identidadeOk` continuam a ser configuração
   * errada de um Worker que serve uma escola — a `vars` a dizer uma coisa e o mapa outra, ou o
   * subdomínio a não bater com o `ESCOLA_SLUG`. Aí há mesmo o que consertar, e a página diz o quê. */
  if (!identidadeOk && resolucao.origem === 'nada') {
    return new Response('não encontrado', {
      status: 404,
      headers: { 'Content-Type': 'text/plain;charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  if (!identidadeOk) {
    return respostaEstado('Configuração incorreta do Worker',
      (resolucao.conflito
        ? '<p>O mapa de escolas e a <code>vars</code> deste Worker dizem escolas diferentes.</p>' +
          '<p>Mapa: <code>' + esc(escolaResolvida) + '</code> · ESCOLA_SLUG: <code>' +
          esc(resolucao.esperada) + '</code></p>'
        : '<p>A ponte de ESCOLA está rodando num Worker cujo subdomínio não bate com o ' +
          '<code>ESCOLA_SLUG</code>.</p>' +
          '<p>Subdomínio: <code>' + esc(subdominio) + '</code> · ESCOLA_SLUG: <code>' +
          esc(env.ESCOLA_SLUG || '(ausente)') + '</code></p>') +
      (escolaDoPacote && escolaResolvida && escolaDoPacote !== escolaResolvida
        ? '<p>E o pacote publicado aqui é o da escola <code>' + esc(escolaDoPacote) +
          '</code> — o <code>assets.directory</code> desta config é de outra escola.</p>'
        : '') +
      '<p>Provável causa: <code>wrangler deploy</code> com a config de outra escola (ou da raiz) ' +
      'neste Worker. Reimplante com <code>wrangler deploy -c wrangler.&lt;escola&gt;.jsonc</code>.</p>' +
      '<p>Diagnóstico: <code>curl &lt;origin&gt;/api/saude</code></p>', 500);
  }

  /* 0.005 A PORTA DE SERVIÇO — `GET /acesso/<token>` (10/12/2026; fases 5 e 6 da L17).
   *
   * «A gente realmente não precisa capturar o IP de quem está a pedir […] Nesse link, quando ela
   * clicar […] a gente consegue pegar o dado e liberar o acesso, mas tem que ser pelo dispositivo
   * que ela vai usar.»
   *
   * ESTA ROTA VEM ANTES DE TUDO O QUE FECHA A ESCOLA, e é o desenho, não a pressa:
   *
   *   · **antes do freio da habilitação** (`ESCOLA_HABILITADA`), porque uma escola desligada para
   *     consertar problemas é exactamente quando alguém precisa de entrar num aparelho novo;
   *   · **antes do estado comercial** (`aguardando`, `suspensa`, `expirada`), pela mesma razão —
   *     um link de acesso não é trabalho de sala: é a chave da porta;
   *   · e terá de vir **antes do portão da 0a** quando ele existir, que é a exigência declarada da
   *     §6 daquele plano: *«a rota `/acesso/<token>` responde a qualquer rede, porque é ela que
   *     CRIA a autorização. Fechá-la seria pedir a chave a quem está a bater à porta.»*
   *
   * O que a autentica é o token, e mais nada: não há sessão, não há senha, não há bilhete. É a
   * única página do sistema que um estranho pode abrir — e por isso a resposta a um token que não
   * existe **não diz** se ele existe noutro sítio: é um 404 seco, como qualquer caminho inventado.
   *
   * O `prefixoDaEscola` entra na página. Sem ele, o botão «Abrir a escola» e o ícone da aba
   * apontariam para fora do shard — a família de defeito que já custou quatro correcções. */
  if (path === '/acesso' || path.startsWith('/acesso/')) {
    const lido = await respostaDoAcesso(request, env, path, prefixoDaEscola);
    if (lido) return lido;
  }

  /* 0.001 O PORTÃO DA REDE — a 0a (11/12/2026).
   *
   * A ORDEM É A GARANTIA, e não é arbitrária: o portão vem **depois** de `/acesso/` (que cria a
   * autorização) e **antes** do freio da habilitação e do estado comercial. Um pedido de fora da
   * rede não pode distinguir uma escola suspensa de uma que não existe — e se a checagem comercial
   * viesse primeiro, o 402 «demonstração terminada» diria a quem está fora que ali há uma escola,
   * que é a informação que o 404 existe para não dar.
   *
   * E vem **antes do menu** de propósito: o menu lê o disco da escola, e um pedido recusado não
   * deve pagar essa leitura. */
  const recusaDaRede = await portaoDaRedeDaEscola(request, env, path);
  if (recusaDaRede) return recusaDaRede;

  // O MENU DA ESCOLA, uma vez por pedido (o isolate guarda-o entre pedidos: só muda em deploy).
  const menu = await menuDaEscola(env);

  // 0. O FREIO da escola: a flag de habilitação. Só `"nao"` DESLIGA a escola —
  //    nenhuma rota serve conteúdo, qualquer caminho devolve esta página. É o
  //    "desliga" para resolver problemas diversos sem derrubar o Worker: o
  //    domínio continua no ar, mas não abre nada. A ausência da flag não
  //    desliga (defesa em profundidade contra a raiz). A flag é uma `vars` do
  //    wrangler (não segredo): visível e auditável. A identidade já foi
  //    conferida acima — aqui é uma escola REAL, deliberadamente desligada.
  if (env.ESCOLA_HABILITADA === 'nao') {
    return respostaEstado('Escola desabilitada',
      '<p>Esta escola está desabilitada para resolver problemas diversos.</p>' +
      '<p>Escola: <code>' + esc(env.ESCOLA_SLUG) + '</code></p>', 503);
  }

  /* 0.0-bis O ESTADO COMERCIAL DA ESCOLA (25/11/2026).
   *
   * O QUE ELA DECIDIU, e é a regra que se segue: «Bateu na minha conta, eu verifico e aí libero o
   * acesso. […] Depois que eu libero, aí sim é que a pessoa vai ter acesso total à página e poder
   * começar a usar.» E, do outro lado: «Se eu desabilitar, sai do ar a escola imediatamente e só
   * tem acesso a ler as coisas que já foram desenvolvidas […] mas fica impossível criar qualquer
   * outro documento, fazer qualquer edição.»
   *
   * DOIS ESTADOS QUE NÃO SÃO `ativa`, e duas coisas diferentes:
   *
   *   · `aguardando` — a escola existe e ainda ninguém conciliou o pagamento. NÃO HÁ O QUE LER:
   *     ninguém trabalhou ali ainda. O endereço responde a página de espera, com o prazo.
   *   · `suspensa` — a escola trabalhou e o pagamento parou. O QUE ESTÁ FEITO CONTINUA A LER-SE (é
   *     a decisão dela, e é a certa: cortar a leitura de um relatório já escrito seria apagar
   *     trabalho, não cobrar). O que fica impossível é ESCREVER.
   *
   * A AUSÊNCIA DE REGISTO É `ativa` — ver `lerComercial` no `raiz.js`. É o que mantém as escolas
   * de antes a funcionar, e um estado novo não se impõe ao passado.
   *
   * A PÁGINA DE «A CRIAR» VEM ANTES DISTO. Uma escola que acabou de nascer não tem pacote, e o
   * que ela deve mostrar é «estou a ser criada» — não «aguardo pagamento», que seria verdade e
   * fora de tempo. Por isso o estado comercial só age quando há pacote publicado. */
  if (path !== '/api/saude') {
    let comercial = null;
    try { comercial = await comercialDaEscola(env); } catch (erro) { comercial = null; }
    if (comercial && comercial.estado === 'aguardando' && escolaDoPacote) {
      return respostaEstado('Escola a aguardar liberação',
        '<p>Esta escola foi criada e está a aguardar a conciliação do pagamento.</p>' +
        '<p>A liberação é feita à mão e acontece em <strong>até 24 horas</strong> a contar do ' +
        'pagamento. Assim que estiver liberada, este mesmo endereço abre a escola.</p>' +
        '<p class="nota">Escola: <code>' + esc(env.ESCOLA_SLUG) + '</code></p>', 503);
    }
    /* O CONGELAMENTO DA CONSULTORIA (25/11/2026) — o mesmo `ehEscrita`, um estado novo.
     *
     * «Ele fica desabilitado automaticamente depois desse prazo de um mês […] Ela só pode ler as
     * coisas.» O estado é CALCULADO (`estadoEfetivo`), não gravado: o que está no KV continua
     * `ativa`, e é isso que faz o congelamento não iniciar a carência do expurgo — o fim de uma
     * demonstração não é dívida (L12), e tratá-lo pela régua da inadimplência bloquearia quem nunca
     * deveu nada.
     *
     * A RECUSA É O MESMO 402 E A MESMA FORMA, com OUTRA FRASE. Duas frases porque são dois factos:
     * a do `suspensa` manda «regularizar» e fala de pagamento em atraso; esta diz o que aconteceu —
     * a demonstração terminou — e qual é a saída. A frase vem do núcleo, para a rota da senha do
     * professor dizer a mesma. */
    const efetivo = comercial
      ? comercialDoNucleo.estadoEfetivo({ contrato: comercial }) : null;
    const suspensa = efetivo === 'suspensa';
    const expirada = efetivo === 'expirada';
    if ((suspensa || expirada) && ehEscrita(request, path)) {
      /* A RECUSA É UM 402, e não um 403: não é «não tens permissão», é «o acesso está suspenso» —
       * e a diferença importa a quem lê o erro. O corpo é JSON quando o pedido é de uma rota de
       * dados (a página mostra a mensagem), e texto quando é uma navegação. */
      /* A FRASE VEM DO NÚCLEO, e não daqui: a rota da senha do professor diz a MESMA, e duas
       * cópias de uma frase são duas frases à espera de divergir. */
      const mensagem = expirada
        ? comercialDoNucleo.MENSAGEM_DA_EXPIRADA
        : comercialDoNucleo.MENSAGEM_DA_SUSPENSAO;
      if (path.startsWith('/api/')) {
        return new Response(JSON.stringify(Object.assign(
          { ok: false, erro: mensagem }, expirada ? { expirada: true } : { suspensa: true },
        )), {
          status: 402, headers: { 'Content-Type': 'application/json;charset=utf-8', 'Cache-Control': 'no-store' },
        });
      }
      return respostaEstado(expirada ? 'Demonstração terminada' : 'Acesso suspenso',
        '<p>' + esc(mensagem) + '</p>', 402);
    }
  }

  // 0.0 AS ESCOLAS DE TESTE (19/10/2026). A rota e o script existem em TODAS as
  //     escolas, mas só respondem quando o slug termina em `teste-1/2/3`. O fixture é
  //     LEITURA PURA: o navegador o busca e preenche campos; nada é enviado, nada é
  //     gravado no KV. Escola normal recebe 404 e o script não é injetado.
  if (path === '/api/teste') {
    const fixture = fixtureDaEscola(env.ESCOLA_SLUG);
    if (!fixture) return jsonCurto({ ok: false, erro: 'esta escola não é de teste' }, 404);
    return jsonCurto({ ok: true, teste: numeroDoTeste(env.ESCOLA_SLUG), escola: env.ESCOLA_SLUG, fixture: fixture });
  }
  /* OS SCRIPTS QUE O MOTOR GERA NÃO MORAM NO `/assets/` (13/11/2026).
   *
   * O `run_worker_first` desta escola passou a mandar as duas pastas de assets (a de cada pacote e
   * a dos prefixos da porta) direto para o ASSETS — é o que faz o CSS, o `nav.js` e o favicon
   * serem servidos sem invocar o Worker, e
   * portanto sem gastar pedido (o plano gratuito conta invocações, e o ASSETS é «grátis e
   * ilimitado»). Esses dois scripts são a exceção: são GERADOS aqui, não existem no disco, e com
   * aquela regra davam 404. Mudaram para `/scripts/`, que nenhuma regra declara como asset. */
  if (path === '/scripts/teste-preenchimento.js') {
    /* O SCRIPT TAMBÉM LEVA O PREFIXO (06/12/2026). Ele é servido como `text/javascript`, e por
     * isso não passa pelo `comAparencia` (que só toca em HTML) — mas ele chama `/api/…` como
     * qualquer outro, e sem o prefixo as chamadas dele davam 404 na leaf. Um script é corpo
     * servido, e a mesma regra dos caminhos vale para ele. */
    return new Response(comPrefixoDosCaminhos(SCRIPT_DO_TESTE, prefixoDaEscola), {
      status: 200,
      headers: {
        'Content-Type': 'text/javascript;charset=utf-8',
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  }
  // O `no-store` não é preciosismo: o aviso muda com o produto, e um script em cache
  // no navegador de quem já abriu a porta mostraria o cartão da versão anterior.
  if (path === '/scripts/geracao.js') {
    return new Response(comPrefixoDosCaminhos(SCRIPT_DA_GERACAO, prefixoDaEscola), {
      status: 200,
      headers: {
        'Content-Type': 'text/javascript;charset=utf-8',
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  }

  // 0.1 O MOCK dos Bastidores (andaime): `/bastidores` e `/api/bastidores/*`
  //     vivem FORA da porta — a lista de alunas e a senha do professor que a
  //     anamnese consulta. Sem Produção real, este andaime as entrega.
  //     E VESTE A ESCOLA como qualquer outra página: os Bastidores também levam a barra.
  /* A CADEIA SÓ SE MONTA ONDE É USADA (09/11/2026): nos gestos que a percorrem, nas rotas que a
   * disparam, e na leitura do log. Em qualquer outro pedido dos Bastidores ela é `null`, e o custo
   * é zero.
   *
   * A LISTA MUDOU DE CASA (20/11/2026), e a mudança é o conserto de dois defeitos gémeos. Ela vivia
   * AQUI — longe das rotas que a usam —, e por duas vezes uma rota nova ficou fora: a
   * `turma-professor` (19/11) e a `impacto-da-inclusao` (20/11). As duas chamavam uma cadeia que a
   * ponte nunca montava, e a segunda respondeu ao vivo «não consegui ler o plano de ensino» sobre
   * uma Turma que o tinha — uma frase que mandava procurar o problema no acervo.
   *
   * Nenhuma bancada via isto: as provas INJETAM a cadeia, e a montagem é a única coisa que só
   * existe no Worker. Por isso a lista passou a ser uma constante do ficheiro onde as rotas estão
   * (`ROTAS_QUE_PRECISAM_DA_CADEIA`, em `bastidores.js`), e há uma prova que a compara com o uso no
   * código. Uma lista em dois sítios é uma lista que diverge. */
  let cadeia = null;
  let fetchDoPedido = null;
  if (path.startsWith('/api/bastidores')) {
    const gestos = bastidores.ROTAS_QUE_PRECISAM_DA_CADEIA;
    const pede = (request.method === 'GET' && path === '/api/bastidores/cadeia')
      || (request.method === 'POST' && gestos.indexOf(path) !== -1);
    if (pede) {
      /* UM CONTADOR PARA O PEDIDO INTEIRO. A rota que dispara o gesto lê e escreve no
       * repositório; a cadeia, no mesmo pedido, lê e escreve outra vez. Contadores separados
       * faziam cada um julgar-se dentro do teto enquanto o conjunto já o tinha passado — a
       * lição de 08/11/2026. O `fetchDoPedido` é o mesmo para os dois. */
      fetchDoPedido = contarSubpedidos((url, init) => {
        if (typeof globalThis.fetch !== 'function') {
          throw new Error('sem `fetch` de rede neste runtime');
        }
        return globalThis.fetch(url, init);
      }, (env && env.SUBPEDIDOS) || LIMITE_PADRAO);
      cadeia = await montarCadeia(env, env.ESCOLA_SLUG, fetchDoPedido).catch(() => null);
    }
  }
  /* O PORTÃO DAS LEITURAS (09/12/2026, a Fase 0b do plano dos relatórios).
   *
   * A POLÍTICA mora em `bastidores.js`, ao lado das rotas que governa. A APLICAÇÃO mora aqui, e a
   * separação é o que a medição ensinou: no motor, este portão fez **dezoito provas** reprovarem de
   * uma vez, porque todas chamam `bastidores.fetch` em processo para medir outra coisa e nenhuma
   * tem sessão — nem deve ter. Aqui, ele governa o PEDIDO DE REDE, que é o que existe para
   * governar: em produção o motor tem um chamador só, e é esta linha.
   *
   * E é aqui que a Fase 0a vai viver. O endereço IP do pedido (`CF-Connecting-IP`, e o `request.cf`
   * que a Cloudflare preenche) é a identidade de REDE — ela existe no pedido que chega, e não no
   * motor, que não sabe de onde veio. Um portão por IP escrito dentro do motor teria de ser
   * alimentado com um dado que o motor não tem.
   *
   * Antes desta linha, medido a 09/12/2026: `curl …/breu/api/bastidores/alunas` → **200**, com o
   * rol de apelidos da escola. */
  const recusaDaLeitura = await bastidores.portaoDasLeituras(request, env, path);
  if (recusaDaLeitura) {
    return comAparencia(recusaDaLeitura, await aparenciaDoEnv(env),
      { teste: numeroDoTeste(env.ESCOLA_SLUG), menu, pedido: path, prefixo: prefixoDaEscola, envDoPedido: env });
  }

  /* O PREFIXO VAI JUNTO (10/12/2026). No shard a escola vive no primeiro segmento do caminho, e
   * esta ponte já o tirou do `request` (ver a nota do `prefixoDaEscola`, acima). Sem o passar, os
   * Bastidores não têm como compor um endereço absoluto da própria escola — e o link de acesso
   * sairia sem o `/breu`, que é o defeito que esta casa já pagou quatro vezes. Não é o
   * `comPrefixoDosCaminhos` que resolve: ele reescreve caminhos dentro de HTML, e um
   * `https://host/acesso/…` completo não é um caminho. */
  const bast = await bastidores.fetch(request, env,
    { cadeia, fetchImpl: fetchDoPedido, prefixo: prefixoDaEscola });
  if (bast) {
    return comAparencia(bast, await aparenciaDoEnv(env),
      { teste: numeroDoTeste(env.ESCOLA_SLUG), menu, pedido: path, prefixo: prefixoDaEscola, envDoPedido: env });
  }

  /* 0.15 AS AULAS DADAS (06/11/2026) — a lista que faltava, e o índice que ela e o formulário
   * partilham.
   *
   * «Esse formulário para essa aula não tem que estar mais disponível, porque eu já fiz isso. Mas
   * ao mesmo tempo eu preciso de um lugar similar ao que eu tenho com aulas — a página aulas,
   * aonde eu listo as aulas dadas e posso abrir e ver como é que foi preenchido.»
   *
   * É SERVIDA, e não montada, pela razão de sempre: o que se lista muda a cada lançamento, e uma
   * página montada no deploy mostraria a escola do dia do deploy. O desenho é o das outras oito
   * listas (`lista-html.js`); a leitura é a da FONTE no repositório — a mesma que a geração lê —,
   * e não a do pacote publicado, que só muda dois a três minutos depois.
   */
  if (path === '/area-do-professor/aulas-dadas' || path.startsWith('/area-do-professor/aulas-dadas/')) {
    const pagina = await aulasDadas.pagina({
      escola: env.ESCOLA_SLUG,
      menu,
      pedido: '/area-do-professor/aulas-dadas/',
      indice: indiceDeAulas(env),
    });
    if (pagina) {
      const resposta = new Response(pagina.html, {
        status: 200,
        headers: { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store, max-age=0' },
      });
      return comAparencia(resposta, await aparenciaDoEnv(env),
        { teste: numeroDoTeste(env.ESCOLA_SLUG), menu, pedido: '/area-do-professor/aulas-dadas/',
          prefixo: prefixoDaEscola, envDoPedido: env });
    }
  }

  /* 0.155 A ÁREA DO PROFESSOR — OS RELATÓRIOS (11/12/2026, etapa 11 do `PLANO-DOS-RELATORIOS.md`).
   *
   * «A página do professor, cinco abas (§4.1), em endereço próprio e atrás da senha dele.» As cinco
   * são as do plano — Planejamento · Execução · Alunas · Instrumento · Caderno —, e o conteúdo é
   * lido do pacote publicado (o mesmo que o aluno vê), não de uma segunda fonte.
   *
   * A CASCA É PÚBLICA, O DADO NÃO (§5.1). O endereço é fixo e conhecido, e a página que se serve
   * sem senha não tem uma linha de dado: um campo de senha e um botão. É o mesmo regime do
   * `lancamento.html`, e é o que faz a senha ser a única chave — sem token, sem link que circule,
   * sem uma segunda senha inventada.
   *
   * DOIS CAMINHOS, UM SÓ VEREDICTO:
   *
   *   · **com JavaScript** — o formulário é interceptado, a senha vai num `POST` JSON, e a resposta
   *     é o corpo da página, que a casca injeta. Sem recarregar, sem `?senha=` no endereço, e sem o
   *     aviso de «reenviar formulário» ao atualizar;
   *   · **sem JavaScript** — o mesmo formulário faz o `POST` de verdade, e a resposta é a página
   *     inteira. Quem abre isto num tablet da escola sem script nenhum entra à mesma.
   *
   * O QUE A PÁGINA NÃO FAZ: nem uma leitura ao KV para desenhar a casca, e nenhuma promessa sobre o
   * que ela mostra antes de a senha servir. */
  if (path === '/area-do-professor/relatorios' || path.startsWith('/area-do-professor/relatorios/')) {
    /* A APARÊNCIA PASSA POR AQUI COMO EM TODAS AS OUTRAS (11/12/2026). Enquanto a página era um
     * cartão de estado, o `data-modo`/`data-paleta` não fazia falta — não havia desenho da escola
     * para colorir. Agora há: a folha é a mesma, e uma página que não declara a família apareceria
     * no bordo padrão dentro de uma escola verde. */
    const resposta = await respostaDaAreaDoProfessor(request, env, prefixoDaEscola, menu, path);
    return comAparencia(resposta, await aparenciaDoEnv(env),
      { teste: numeroDoTeste(env.ESCOLA_SLUG), menu, pedido: path, prefixo: prefixoDaEscola,
        envDoPedido: env });
  }
  if (path === '/api/area-do-professor') {
    return respostaDoConteudoDoProfessor(request, env, prefixoDaEscola, menu, request);
  }

  /* 0.16 O QUE JÁ FOI LANÇADO — `POST /api/lancadas` (06/11/2026).
   *
   * O FORMULÁRIO NÃO PODE OFERECER-SE PARA UMA AULA JÁ DADA, e o pacote não lhe pode responder
   * nessa janela: ele só muda quando a geração corre. A fonte muda no acto. Esta rota é a fonte,
   * reduzida ao mínimo — que aula, e o carimbo —, sem uma linha de conteúdo e sem senha: os
   * números das aulas lançadas já estão no `ciclos.json` do pacote, e o que se observou em cada
   * uma não vem por aqui.
   *
   * `ok:false` quando a leitura não deu: quem pergunta NÃO conclui «não há nada» de uma falha —
   * um formulário que desaparece porque o repositório não respondeu seria pior do que um a mais. */
  if (path === '/api/lancadas') {
    const corpo = await request.json().catch(() => null);
    const escola = env.ESCOLA_SLUG;
    const variante = String((corpo && corpo.variante) || '').trim();
    const ciclo = String((corpo && corpo.ciclo) || '').trim();
    try {
      const mapa = await indiceDeAulas(env).lancadas(escola, { variante, ciclo });
      if (!mapa) {
        return new Response(JSON.stringify({
          ok: false, erro: 'não consegui ler o índice de aulas desta escola',
        }), { status: 200, headers: { 'Content-Type': 'application/json;charset=utf-8' } });
      }
      return new Response(JSON.stringify({ ok: true, aulas: mapa }), {
        status: 200, headers: { 'Content-Type': 'application/json;charset=utf-8', 'Cache-Control': 'no-store' },
      });
    } catch (erro) {
      return new Response(JSON.stringify({ ok: false, erro: (erro && erro.message) || String(erro) }), {
        status: 200, headers: { 'Content-Type': 'application/json;charset=utf-8' },
      });
    }
  }

  /* 0.17 A LINHA DE BASE DAS ALUNAS — `GET /api/linhas-de-base` (03/12/2026).
   *
   * PORQUE ESTA ROTA VEM PARA AQUI. Ela nasceu no roteador da porta (`rotas.js`), que é o dos
   * Workers por escola; o shard serve as escolas de teste por `producao.js`, e ali ela não
   * existia — medido a 03/12/2026: `GET /api/linhas-de-base` respondia **404** em
   * `breu.padd.com.br` e 200 num Worker de escola. O efeito não era uma página em branco: o
   * formulário de lançamento cai no recorte do PO (o da turma) e o RECORTE DE CADA ALUNA — que é
   * o que a anamnese gravou para ela — não chegava a quem ia medir.
   *
   * A leitura é a MESMA da página da anamnese e da Produção (`linhasDeBaseDaEscola`: repositório
   * primeiro, KV por cima), e não uma segunda. A resposta é a da outra rota — `ok`, `escola` e
   * `linhas` inteiras, com os `campos` de cada uma —, para o cliente ter um formato só.
   *
   * O QUE FALHA DIZ QUE FALHOU: `ok:false` e a lista vazia. Não se responde 404 a uma escola que
   * ainda não tem linha de base (isso é um estado, não um erro) nem se inventa recorte nenhum —
   * quem lê trata a lista vazia como «vale o PO», que é o comportamento de antes. */
  if (path === '/api/linhas-de-base') {
    const escolaDaLeitura = env.ESCOLA_SLUG;
    try {
      const linhas = await bastidores.linhasDeBaseDaEscola(env, escolaDaLeitura);
      return new Response(JSON.stringify({
        ok: true, escola: escolaDaLeitura, linhas: Array.isArray(linhas) ? linhas : [],
      }), {
        status: 200,
        headers: { 'Content-Type': 'application/json;charset=utf-8', 'Cache-Control': 'no-store' },
      });
    } catch (erro) {
      return new Response(JSON.stringify({
        ok: false, escola: escolaDaLeitura, linhas: [],
        erro: (erro && erro.message) || String(erro),
      }), { status: 200, headers: { 'Content-Type': 'application/json;charset=utf-8' } });
    }
  }

  /* 0.2 AS TRÊS LISTAS DO ACERVO (24/10/2026) — servidas, não montadas.
   *
   * A anamnese, o plano de ensino e o Plano de Observação vivem no KV, e mudam a cada ato
   * registado. Uma página montada no deploy mostraria o acervo do dia do deploy: a anamnese que
   * o professor acabou de gravar não apareceria até ao deploy seguinte, e a lista mentiria por
   * omissão — que é o pior modo de mentir.
   *
   * Elas são servidas aqui, antes da porta e do ASSETS, e a página é a MESMA das outras cinco:
   * `lista-html.js`. Quem desenha a barra é o mesmo `nav.js`, e a aparência é a da escola — esta
   * rota passa pelo `comAparencia` como todas as outras.
   */
  if (path === '/area-do-professor/anamnese' || path.startsWith('/area-do-professor/anamnese/')
    || path === '/area-do-professor/plano-de-ensino' || path.startsWith('/area-do-professor/plano-de-ensino/')
    || path === '/area-do-professor/plano-de-observacao' || path.startsWith('/area-do-professor/plano-de-observacao/')) {
    /* OS RASCUNHOS DA LINHA DE BASE: UMA LEITURA PARA DOIS LEITORES (13/11/2026).
     *
     * A lista precisa deles fundidos com os actos (para dar a turma e a etiqueta de cada aluna), e
     * a cascata de revalidação precisa deles CRUS (é deles que sai o recorte do corpo). Eram duas
     * leituras da mesma chave na mesma chamada — a segunda não acrescentava nada. A promessa é
     * criada aqui, uma vez, e entregue aos dois. */
    const rascunhos = bastidores.rascunhosDeLinhasDeBase(env.PADD_KV, env.ESCOLA_SLUG);
    const doAcervo = await listasDoAcervo.pagina(path, {
      env,
      menu,
      escola: env.ESCOLA_SLUG,
      /* AS DUAS LEITURAS SEGUEM COMO PROMESSAS, E NÃO RESOLVIDAS (13/11/2026).
       *
       * As curadorias (KV) e as linhas de base (repositório) não dependem uma da outra, e a
       * página ainda vai ler o índice dos envelopes. Esperar aqui por elas — como se fazia —
       * punha as três leituras em fila: o índice dos envelopes só começava depois de a última
       * linha de base chegar. Medido a 13/11/2026: 938 ms para desenhar a lista, com 300 ms de
       * latência por viagem ao GitHub. A página sabe esperar promessas (`Promise.all` no topo do
       * `pagina`), e é isso que faz as três viagens começarem no mesmo instante.
       *
       * AS LINHAS DE BASE VÊM DO MESMO LEITOR QUE A PRODUÇÃO USA (05/11/2026): a listagem da
       * anamnese deriva delas a turma e a etiqueta de cada aluna, e uma segunda leitura da mesma
       * chave — com a sua própria forma de a interpretar — divergiria no dia em que uma das duas
       * mudasse. O sintoma seria a lista a dizer «sem turma» sobre uma turma que a Produção mostra
       * preenchida — exactamente o defeito que a leitura única corrige. */
      curadorias: bastidores.curadorias(env.PADD_KV, env.ESCOLA_SLUG),
      linhasDeBase: bastidores.linhasDeBaseDaEscola(env, env.ESCOLA_SLUG, { rascunhos }),
      linhasRascunho: rascunhos,
      /* AS SALAS DO CADASTRO, PARA A LISTA DIZER A VERDADE SOBRE AS QUE JÁ NÃO EXISTEM
       * (02/12/2026). A mesma leitura do KV que a Produção faz, e não uma segunda: é com ela que
       * a linha sabe que o plano declara uma sala que a escola recriada não trouxe. */
      salas: bastidores.turmas(env.PADD_KV, env.ESCOLA_SLUG),
    });
    if (doAcervo) {
      const resposta = new Response(doAcervo.html, {
        status: 200,
        headers: { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store, max-age=0' },
      });
      return comAparencia(resposta, await aparenciaDoEnv(env),
        { teste: numeroDoTeste(env.ESCOLA_SLUG), menu, pedido: path, prefixo: prefixoDaEscola, envDoPedido: env });
    }
  }

  /* A SONDA DO NAVEGADOR (09/12/2026).
   *
   * Fica DEPOIS das travas e ANTES dos ramos do conteúdo, e as duas metades importam: depois das
   * travas porque não faz sentido medir um navegador num Worker cuja identidade está quebrada;
   * antes dos ramos porque `/sonda-do-navegador/` não é caminho do pacote, e sem este ramo o
   * `ASSETS` devolveria o 404 de sempre — a rota existiria no código e não no ar.
   *
   * Devolve `null` quando não é dela (ou quando o ambiente não é a leaf), e é assim que a sonda
   * não custa uma linha ao resto do ficheiro. */
  const respostaDaSonda = await sondaDoNavegador.atender(request, env,
    { path, prefixo: prefixoDaEscola });
  if (respostaDaSonda) return respostaDaSonda;

  // 1. A porta de elicitação, sob os dois prefixos. Retira-se o prefixo do caminho
  //    (a rota vê `/`, `/api/…`, `/assets/…`) e a ponte lê o conteúdo do
  //    subdiretório do ASSETS.
  const prefixo =
    path === PREFIXO_PO || path.startsWith(PREFIXO_PO + '/') ? PREFIXO_PO
    : path === PREFIXO_ANAMNESE || path.startsWith(PREFIXO_ANAMNESE + '/') ? PREFIXO_ANAMNESE
    : path === PREFIXO_PLANO || path.startsWith(PREFIXO_PLANO + '/') ? PREFIXO_PLANO
    : null;
  if (prefixo) {
    // O FREIO da Área do Professor (a regra do «Produção»): enquanto não houver
    // PROFESSOR cadastrado nos Bastidores, a anamnese, o plano de ensino e o PO
    // NÃO abrem — o cadastro do professor é o que habilita a Área do Professor.
    // Os Bastidores (`/bastidores` e `/api/bastidores/*`) ficam FORA deste freio:
    // é por eles que o professor é cadastrado.
    if (!(await temProfessor(env))) {
      return respostaEstado('Área do Professor desabilitada',
        '<p>Esta escola ainda não tem um professor cadastrado — a Área do Professor ' +
        '(anamnese, plano de ensino e plano de observação) abre depois do cadastro.</p>' +
        '<p class="acoes"><a href="/bastidores/estudio">Ir aos Bastidores → cadastrar o professor</a></p>',
        200);
    }
    const rel = caminhoDaPorta(path, prefixo);
    /* A ROTA NUA DA PORTA NÃO SERVE A PORTA (26/10/2026).
     *
     * O DEFEITO, medido na tela pela pesquisadora: «eu consigo acessar a rota sem passar pela área
     * do professor… por um breve momento, e em seguida eu sou direcionado para a área do
     * professor». A porta (`/anamnese/`, `/plano-ensino/`, `/plano-observacao/`) exige o contexto
     * do ato — professor, ciclo e, na anamnese, a aluna —, e sem ele o próprio JavaScript dela
     * chama `voltarParaALista()` no arranque. Ou seja: a página era SERVIDA para logo se
     * descartar. O que a pessoa via era a pálida de um formulário que nunca ia abrir.
     *
     * A DECISÃO: o endereço sem contexto nenhum não é a porta — é a lista, e é para lá que ele
     * vai, no SERVIDOR, antes de qualquer byte de formulário. Um `302` não é uma página: não há
     * nada para piscar. E o endereço continua a existir para quem tem contexto (as listas da Área
     * do Professor montam o link do ato com `?professor=…&ciclo=…&abrir=1`, e o «Editar»/«Ajustar»
     * levam o carimbo em vez do contexto, que vem do envelope) — a prova mede os dois lados.
     *
     * O QUE **NÃO** SE REDIRECIONA: só a PÁGINA (`/` e `/index.html` debaixo do prefixo). Os
     * `api/…` e `assets/…` da porta continuam a passar — eles não são a rota do formulário, e um
     * `ficha` sem `?professor=` é uma chamada legítima da página já aberta.
     *
     * O QUE CONTA COMO CONTEXTO: qualquer um dos parâmetros que a porta sabe ler para semear o ato.
     * A lista é a de `porta/index.html` (ver `consulta()` em `listas-do-acervo.js`), e é uma lista
     * de PERMISSÃO — na dúvida, deixa passar. Servir a porta a mais é o que já acontecia; servir
     * a menos quebraria o ato. */
    /* O `novo` FALTAVA (05/11/2026), e é o terceiro da mesma família: `editar` abre um registo
     * para escrita em sítio, `ajustar` abre-o para derivar, e `novo` abre-o para duplicar — os
     * três carregam o CARIMBO, e o contexto vem do envelope. Sem ele aqui, o endereço
     * `?novo=<carimbo>` sozinho era um 302 para a lista: o «Novo registo» voltava ao ponto de
     * partida no SERVIDOR, antes de qualquer byte de formulário. A lista de hoje leva também
     * `professor` e `aluna` — e é por isso que o defeito não apareceu por aí —, mas um link que
     * leve só o carimbo tem de funcionar como os outros dois. */
    const PARAMS_DO_ATO = ['professor', 'ciclo', 'aluna', 'plano', 'editar', 'ajustar', 'novo', 'ato'];
    const ehAPaginaDaPorta = rel === '/' || rel === '/index.html';
    const temContexto = PARAMS_DO_ATO.some((chave) => (url.searchParams.get(chave) || '').trim());
    /* O MEIO-TERMO DA ANAMNESE — CONTEXTO PARCIAL E SEM SUJEITO (15/11/2026).
     *
     * A guarda acima desvia o endereço VAZIO. Faltava o caso que ela viu: `?professor=…&escola=…`
     * — o professor declarado, a aluna ausente —, que passava por ter «contexto» e servia o
     * formulário. A porta exige o ato INTEIRO (escola, professor, ALUNA) e devolvia a pessoa à
     * lista pelo JavaScript, de modo que o formulário aparecia e fugia. As palavras dela: «ele
     * está levando para dentro de uma anamnese sem seleção de professor e sem seleção de aluna.
     * […] essa rota tem que ser uma rota bloqueada».
     *
     * O `302` passa a ser dado AQUI, antes de a página existir. Assim não há pisca, e o pedido
     * não chega a montar o formulário.
     *
     * O QUE NÃO SE DESVIA, e são as três coisas que ficariam fechadas se a condição fosse mais
     * larga:
     *   · o contexto VAZIO segue a regra de cima (ele já era desviado, e continua);
     *   · os atalhos que trazem o contexto do ENVELOPE — `editar`, `ajustar`, `novo`, `ato` —,
     *     que chegam sem `aluna` porque a aluna viaja dentro do registo;
     *   · o plano e o PO, que não têm aluna nenhuma no contexto (a regra é só da anamnese). */
    const ehPaginaDaAnamnese = rel === '/' || rel === '/index.html'
      ? (path === PREFIXO_ANAMNESE || path.startsWith(PREFIXO_ANAMNESE + '/'))
      : false;
    const temAluna = (url.searchParams.get('aluna') || '').trim() !== '';
    const atalhoDoRegisto = ['editar', 'ajustar', 'novo', 'ato']
      .some((chave) => (url.searchParams.get(chave) || '').trim() !== '');
    const semSujeito = ehPaginaDaAnamnese && !temAluna && !atalhoDoRegisto;
    if (ehAPaginaDaPorta && (!temContexto || semSujeito)) {
      const lista = listasDoAcervo.listaDaPorta(path);
      if (lista) {
        return new Response(null, {
          status: 302,
          headers: { Location: lista, 'Cache-Control': 'no-store, max-age=0' },
        });
      }
    }
    const alvo = new Request(new URL(rel + url.search, request.url), request);
    /* O MENU MARCA A LISTA A QUE A PORTA PERTENCE (26/10/2026).
     *
     * O `pedido` é o caminho servido, e o menu marca o item por ele (`ehAtivo`). Aqui o caminho é
     * `/anamnese/` — que não é nenhum item do menu, porque o item é a LISTA
     * (`/area-do-professor/anamnese/`). O resultado era o menu a apagar a única marca que responde
     * a «onde estou» precisamente quando se está mais fundo: a criar, a editar ou a ajustar.
     *
     * A tradução é do módulo que já sabe a relação (`FAMILIAS` tem a porta e a chave de cada
     * família) — não uma segunda tabela. E o caminho da lista é o que se passa ao menu; o
     * caminho verdadeiro continua a ser o que se serve. */
    return comAparencia(await portaFetch(alvo, env, { prefixo: prefixoDosAssetsDaPorta(env) }),
      await aparenciaDoEnv(env),
      { teste: numeroDoTeste(env.ESCOLA_SLUG), menu,
        pedido: listasDoAcervo.listaDaPorta(path) || path, prefixo: prefixoDaEscola, envDoPedido: env });
  }

  // 2. O lançamento do pacote (o `lancamento.html` POSTa em /api/receber), na
  //    raiz. A rota vive nas rotas agnósticas (nucleo/lancamento.js).
  if (path === '/api/receber') {
    return portaFetch(request, env, { prefixo: prefixoDosAssetsDaPorta(env) });
  }

  // 2.1 A LEITURA do `-dados.json` em claro (`/api/dados`), também na raiz. O navegador não
  //     conhece a chave de cifra: ele manda a senha da pessoa e o Worker decifra com o segredo
  //     `SENHA_CRIPTO`, que fica só aqui. Ver `motor/servidor/ler-dados.js`.
  if (path === '/api/dados') {
    return portaFetch(request, env, { prefixo: prefixoDosAssetsDaPorta(env) });
  }

  // 2.2 O RESGATE do que ficou no KV (06/11/2026) — `POST /api/lancamentos/consolidar`. É um
  //     ACTO, não um serviço: lê o armazenamento antigo, decifra com a `SENHA_CRIPTO`, grava a
  //     FONTE e dispara a geração. A rota existe nas rotas agnósticas, mas este ramo é a lista
  //     de caminhos que a produção entrega ao motor — sem ele, o `fetch` do Worker devolvia o
  //     404 dos assets, e o resgate existia no código e não no ar. A lista é explícita de
  //     propósito (o resto é o pacote), e por isso um caminho novo tem de ser declarado aqui.
  if (path === '/api/lancamentos/consolidar') {
    return portaFetch(request, env, { prefixo: prefixoDosAssetsDaPorta(env) });
  }

  // 3. O resto → o pacote. O asset-first do Cloudflare já serviu o estático que
  //    existe; este ramo cobre o `run_worker_first` (default) devolvendo o
  //    mesmo 404 que o Worker antigo devolvia.
  if (env.ASSETS && typeof env.ASSETS.fetch === 'function') {
    /* A TRAVESSIA DA ÁRVORE (14/11/2026). `/aulas/` não existe no ASSETS de um shard — o que
     * existe é `/calango/aulas/`. O caminho é reescrito AQUI, e não no `_redirects` nem numa
     * regra de zona: é o único sítio que sabe QUAL é a escola (acabou de a resolver), e uma
     * regra estática teria de saber o mesmo sem a saber.
     *
     * A BARRA DO NAVEGADOR NÃO MUDA. Quem pediu `/aulas/` recebe o conteúdo de
     * `/calango/aulas/`, e os links relativos que lá estão (e os absolutos, que a montagem
     * escreve sem a escola) continuam a ser pedidos como `/aulas/…` — ou seja, voltam a passar
     * por aqui e são reescritos outra vez. É essa a propriedade que faz o shard ser invisível
     * para o conteúdo já publicado.
     *
     * O QUE NÃO SE REESCREVE: `/assets/…`. É a cópia partilhada (`publicacao/assets/`), igual em
     * todas as escolas (medido a 14/11/2026: `style.css` e `nav.js` byte a byte iguais), e é a
     * razão de ela ser partilhada — o `run_worker_first` do shard manda-a direto ao ASSETS, sem
     * invocar o Worker. Se este ramo a apanhasse, a negativa não serviria de nada. */
    const caminhoNoAsset = ehAssetPartilhado(path) ? path : caminhoNaArvore(env, path);
    const pedidoAoAsset = caminhoNoAsset === path ? request
      : new Request(new URL(caminhoNoAsset + url.search, request.url), request);
    /* A ESCOLA QUE AINDA NÃO TEM PACOTE (24/11/2026) — a tela que a pesquisadora mandou repor.
     *
     * No regime de um Worker por escola, o Worker «zero» servia sozinho a página «implantação em
     * andamento» (`scriptDaEscola` em `provisionar-escola.js`): o endereço existia antes de o
     * conteúdo existir, e quem chegasse cedo lia o que estava a acontecer. As palavras dela: «a
     * gente dava satisfação do que estava acontecendo e agora não tem mais».
     *
     * No shard essa página deixou de ter onde viver. O domínio da escola passa a responder assim
     * que o mapa é escrito (`provisionarDentroDoShard`), mas o pacote só entra na árvore partilhada
     * no deploy seguinte — e nesse intervalo o pedido caía aqui, no ASSETS, que devolvia o 404 do
     * Cloudflare. Era essa a «tela preta dizendo que não deu certo».
     *
     * O QUE NÃO SE CONFUNDE: o 404 de uma página de conteúdo — uma aula que não existe, um link
     * velho — continua a ser um 404. Só a RAIZ da escola é um estado de espera, porque a raiz
     * existe em qualquer pacote montado (`montar-publicacao.js` sempre escreve `index.html`).
     * O texto e o `200` são os do placeholder original, de propósito: é a mesma página, no mesmo
     * ponto do processo, e duas redacções para o mesmo instante divergiriam. */
    const respostaDoAsset = await env.ASSETS.fetch(pedidoAoAsset);
    /* O ENDEREÇO COM A ESCOLA COLADA — um 302 onde hoje há um 404 vazio (20/11/2026).
     *
     * O QUE ACONTECEU. Ela abriu o ciclo e a aula, e recebeu «404 not found»; o console dizia
     * `https://breu.padd.com.br/breu/rosa/plano`. O endereço certo é `/rosa/plano` — tudo o que
     * ela reportou como quebrado responde 200 ali, medido. O prefixo a mais é uma cicatriz do
     * regime antigo, em que tudo era servido em `danca.padd.com.br/<escola>/<variante>/…`, e um
     * marcador guardado desde então nunca mais abre.
     *
     * O QUE NÃO SE FAZ: explicar. O ASSETS devolve um 404 com `content-length: 0` — uma página
     * em branco, que se lê como «o sistema caiu». Quem tem o link errado não tem como saber que
     * o link é que está errado.
     *
     * O QUE SE FAZ: tirar o prefixo e repetir o pedido, uma vez. A guarda é o 404 — um caminho
     * que exista nunca é redireccionado, e é isso que impede esta correcção de mexer no que já
     * responde. A decisão do caminho vive em `caminhoSemAEscola`, e a prova mede essa função. */
    if (respostaDoAsset.status === 404) {
      const semPrefixo = caminhoSemAEscola(path, escolaResolvida);
      if (semPrefixo) {
        return new Response(null, {
          status: 302,
          headers: { Location: semPrefixo + url.search, 'Cache-Control': 'no-store, max-age=0' },
        });
      }
    }
    if (respostaDoAsset.status === 404 && escolaResolvida && (path === '/' || path === '/index.html')) {
      /* A ESPERA DIZ-SE, E RESOLVE-SE SOZINHA (16/11/2026). «Enquanto não carrega, não tem nenhuma
       * mensagem dizendo que é para aguardar, a tela fica preta.» A página já existia; o que lhe
       * faltava era voltar a perguntar — ver o `recarregar` em `estado-html.js` — e o `no-store`,
       * sem o qual o navegador guardava esta resposta e continuava a mostrá-la com a escola já no
       * ar. Cinco segundos: o tempo de um deploy terminar, e não o de alguém desistir. */
      return respostaEstado('Sistema Lastro',
        '<p>Esta é a escola <b>' + esc(env.ESCOLA_NOME || escolaResolvida) + '</b>. O motor completo '
        + '(Bastidores, anamnese, plano de ensino e plano de observação) está sendo implantado.</p>'
        + '<p>Aguarde — esta página recarrega sozinha a cada 5 segundos, e a escola aparece aqui '
        + 'assim que a implantação terminar.</p>', 200, { recarregar: 5 });
    }
    // O PACOTE também veste a escola: o índice, as aulas, o guia — todos são documentos que
    // se leem, e ler no escuro é uma decisão da casa, não de quem abriu o link.
    /* O CACHE ENTRA AQUI, no funil por onde passa TUDO o que a escola serve do pacote
     * (`comAparencia` só trata do que é HTML — ver `comCache`). */
    return comCache(await comAparencia(respostaDoAsset, await aparenciaDoEnv(env),
      { teste: numeroDoTeste(env.ESCOLA_SLUG), menu, pedido: path, prefixo: prefixoDaEscola, envDoPedido: env }), caminhoNoAsset);
  }
  return new Response(JSON.stringify({ ok: false, erro: 'nao encontrado' }), {
    status: 404,
    headers: { 'Content-Type': 'application/json;charset=utf-8' },
  });
}

/* O ARMAZENAMENTO DA PONTE, exportado para a prova (24/10/2026). A prova das listas do acervo
 * semeia envelopes com o MESMO armazenamento que a ponte usa — e não com um KV de mentira com
 * outra forma. Sem isto, ela provaria o adaptador da prova, e não o da produção. */
module.exports = {
  fetch, comAparencia, aparenciaDoEnv, menuDaEscola,
  /* A POLÍTICA DE CACHE DO PACOTE (24/11/2026) — exportada para a prova medir a DECISÃO
   * (caminho → política) sem um Worker à frente. Uma prova que reconstruísse a regra mediria a
   * prova, e esta regra é exactamente o que se está a decidir. */
  comCache, CACHE_DA_PAGINA, CACHE_DO_ASSET, CACHE_DO_ASSET_ESTAVEL,
  /* O ESTADO COMERCIAL E A FRONTEIRA «ler × escrever» (25/11/2026), exportadas porque são a REGRA
   * que a prova mede sem um Worker à frente: um estado errado aqui abre ou fecha a escola inteira. */
  comercialDaEscola, ehEscrita, POSTS_QUE_SO_LEEM,
  /* A ÁRVORE, exportada para a prova (14/11/2026). A bancada do shard mede `caminhoNaArvore` e
   * `ehAssetPartilhado` directamente — são elas que decidem se `/aulas/` vira `/calango/aulas/`
   * e se `/assets/style.css` fica quieto, e uma prova que as reconstruísse mediria a prova. */
  prefixoDaArvore, prefixoDaRaizDoPacote, caminhoNaArvore, ehAssetPartilhado, prefixoDosAssetsDaPorta,
  /* O ENDEREÇO COM A ESCOLA COLADA (20/11/2026) — exportado para a prova medir a decisão do
   * caminho, e não o `fetch` inteiro: é ela que decide se há 302 ou 404. */
  caminhoSemAEscola,
  /* OS CAMINHOS ABSOLUTOS COM A ESCOLA À FRENTE (06/12/2026) — exportada pela mesma razão que
   * `caminhoNaArvore`: a prova mede a decisão, e reconstruí-la mediria a prova. */
  comPrefixoDosCaminhos,
  /* A REDE DO PEDIDO, exportada para a prova (10/12/2026). É o único sítio do sistema que LÊ um
   * IP, e a prova mede três coisas que não se vêem na página: que o `CF-Connecting-IP` ganha ao
   * `X-Forwarded-For`, que da cadeia se guarda só o primeiro endereço, e que sem cabeçalho nenhum
   * o valor é vazio — e nunca inventado. */
  redeDoPedido,
  /* O PORTÃO DA REDE, exportado pela mesma razão (11/12/2026): o que se mede não é o `fetch`
   * inteiro — é a decisão de recusar, e ela tem de ser a mesma que a ponte usa. A lista das três
   * excepções também sai, porque uma excepção que ninguém mede é uma excepção que cresce. */
  portaoDaRedeDaEscola, CAMINHOS_FORA_DO_PORTAO,
  /* A ÁREA DO PROFESSOR (11/12/2026) — as duas respostas exportadas para a prova medir a REGRA que
   * separa a casca do conteúdo: a casca não pode ter dado nenhum, e o conteúdo não pode sair sem a
   * senha. É a fronteira mais fácil de partir sem ninguém dar por isso, e a que mais custaria. */
  respostaDaAreaDoProfessor, respostaDoConteudoDoProfessor, cascaDaAreaDoProfessor,
  /* A MONTAGEM DA CADEIA, exportada para a prova (09/11/2026). A prova mede a MESMA função que
   * a ponte usa — reconstruí-la na bancada mediria a bancada, não a ligação. */
  montarCadeia,
  /* A IDENTIDADE DO PACOTE E O ESQUECIMENTO DO CACHE — para as provas poderem exercer os dois
   * lados sem esperar que um isolate morra (13/11/2026). */
  identidadeDoPacote,
  esquecerPacote,
  /* A SOBREPOSIÇÃO DA IDENTIDADE, exportada para a prova (15/11/2026): é ela que dá à escola do
   * shard a chave derivada e o dono que estão no KV, e uma prova que a reconstruísse mediria a
   * prova. */
  comIdentidadeDaEscola,
  __armazenamento: (env) => criarArmazenamento(env),
};

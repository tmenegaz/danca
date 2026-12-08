'use strict';

/**
 * nav-html.js — o ESQUELETO da barra de navegação do sistema, em UM lugar.
 *
 * Por que existe: o markup da `.topnav` (a marca vazia, o hamburger, o contêiner
 * `.nav-links`) estava escrito à mão em dois lugares — no `gerar_nav` do
 * `tools/gerar-ciclo.sh` (pacotes gerados) e no `topnav()` do
 * `motor/servidor/bastidores.js` (páginas servidas pelo Worker). Um `<span>` novo no
 * hamburger tinha de ser lembrado nos dois, e um deles ficaria para trás em silêncio.
 *
 * O que NÃO é compartilhado, de propósito: **a lista de itens**. A do pacote é o menu
 * do ciclo (documentos, aulas, acompanhamentos) e nasce da `DOCS` — é construção; a
 * dos Bastidores é o menu do sistema (Sistema Lastro, Área do Professor, Bastidores) e
 * tem três destinos fixos. O que se compartilha é a FORMA, não o conteúdo.
 *
 * Uso:
 *   node tools/templates/nav-html.js --abertura  → as linhas de abertura (com `\n`)
 *   node tools/templates/nav-html.js --fechamento → `</div>` + botão do tema + `</nav>`
 *   node tools/templates/nav-html.js --tema       → só o botão do tema
 *   require('./nav-html.js').navSistema(...)      → a barra inteira do sistema
 */

/**
 * A MARCA NA BARRA (18/10/2026). O `<span class="marca">` existia VAZIO desde que o texto
 * «Ciclo NN · escola» saiu do menu: era um espaço reservado de 9em só para o menu não colar à
 * esquerda. Ele passa a receber a logomarca em SVG, e o `fill="currentColor"` é o que faz a
 * marca valer nas três famílias: na barra ela veste o `--sobre-marca` da família — o token que
 * significa «a cor do que fica EM CIMA da barra» — e no papel vestiria o `--marca-texto`.
 * Nenhuma família precisa de uma exportação própria da marca.
 *
 * O SVG vem como STRING de `marca-lastro.js`, e não de um arquivo lido com `fs`: este módulo é
 * usado também pelo `motor/servidor/bastidores.js`, que vai empacotado para o Worker, e lá não
 * há `fs`. E vem INLINE, e não por `<img>`, porque uma `<img>` não herda `currentColor` — a
 * marca ficaria com a cor gravada no arquivo, que é exatamente o problema que ela resolve.
 *
 * Comprimento: 3,1KB de caminhos, ~1KB comprimido no transporte. É o preço de a marca não ter
 * cor própria; a alternativa (uma cópia por família e por modo, seis arquivos de imagem)
 * pesaria mais e ficaria a envelhecer.
 */
const { SVG: MARCA } = require('./marca-lastro.js');

/**
 * A MARCA É UM LINK PARA A RAIZ DO DOMÍNIO (20/10/2026).
 *
 * Era um `<span aria-hidden="true">` — ornamento puro, com o nome do sistema dito nos links ao
 * lado. A pesquisadora pediu o que qualquer pessoa tenta por instinto: clicar na logo para voltar
 * ao início. E «início» aqui tem de ser a URL do domínio, **não** `index.html` — porque o mesmo
 * endereço relativo significa coisas diferentes conforme a página:
 *
 *   · no pacote da turma (`/aula-01`), `index.html` é o índice do ciclo;
 *   · na porta (`/plano-observacao/`), `index.html` seria a porta outra vez;
 *   · nos Bastidores (`/bastidores/estudio`), seria a pasta dos Bastidores.
 *
 * `/` é a única resposta certa nas três, e é a mesma em todas: o site da escola. O href é
 * ABSOLUTO de propósito — relativo, ele levaria a três sítios diferentes.
 *
 * O ACCESSIBLE NAME. Um `<a>` cujo conteúdo é `aria-hidden` fica sem nome — por isso o
 * `aria-label` está no `<a>`, e o SVG (que traz `role="img"` e o seu próprio `<title>`) fica
 * escondido do leitor de tela. Anunciar o desenho e o nome seria dizer «Sistema Lastro» duas
 * vezes no mesmo elemento.
 *
 * O `title` acrescenta o que o rótulo não diz: para onde o clique leva.
 */
const MARCA_NA_BARRA = '  <a class="marca" href="/" aria-label="Sistema Lastro — página inicial"'
  + ' title="Ir para o início">'
  + '<span aria-hidden="true">' + MARCA + '</span></a>';

const ABERTURA = [
  '<nav class="topnav" aria-label="Navegação do ciclo">',
  MARCA_NA_BARRA,
  '  <button class="hamburger" aria-label="Abrir menu" aria-expanded="false" aria-controls="nav-links">',
  '    <span></span><span></span><span></span>',
  '  </button>',
  '  <div class="nav-links" id="nav-links">',
].join('\n');

/**
 * O MENU DO PAINEL, E O LUGAR ONDE ELE CRESCE (22/10/2026).
 *
 * A raiz do sistema deixou de ser só a apresentação: passou a ter uma ÁREA DE GESTÃO — a lista
 * das escolas apagadas, e depois as escolas criadas, os professores, quem está em dia com os
 * pagamentos. É um painel operacional, e um painel operacional cresce por itens, não por páginas
 * novas a inventar cada uma a sua navegação.
 *
 * POR ISSO OS ITENS MORAM AQUI, num array, e não na marcação de cada página. Quem acrescentar a
 * segunda secção acrescenta uma linha a esta lista, e ela aparece em todas as páginas do painel
 * ao mesmo tempo. Uma segunda cópia da lista divergiria no dia em que alguém editasse só uma.
 *
 * O `chave` é o que marca o item ATIVO (`class="ativo"`), e é o mesmo rótulo que a página passa
 * em `atual`.
 */
const ITENS_DO_PAINEL = [
  /* VAZIO, E É A DECISÃO (14/11/2026). Aqui esteve `{ chave: 'escolas-apagadas', … }`, e ele
   * aparecia como BOTÃO no topo de TODAS as páginas do painel — inclusive naquelas a que ele
   * levava. A pesquisadora foi directa: «na página que ele me leva está escrito no topo escolas
   * apagadas como um botão. Tira isso daí. Isso não vai existir mais em nenhum lugar.»
   *
   * O motivo não é gosto. A navegação do painel já existe, e num lugar só: os botões da coluna
   * esquerda da página `danca` (`raiz/index.html`, `.rail-esq` — «Ver só as apagadas», «Ver só as
   * vivas», «Professores»). Um item na barra era um SEGUNDO dono da mesma navegação: a mesma
   * lista de destinos escrita em dois sítios, a divergir no dia em que um deles ganhasse uma
   * secção. Fica o da raiz, que é onde a pessoa está quando escolhe para onde ir.
   *
   * A lista continua a existir, e vazia de propósito: é o lugar onde o item estava, e o
   * comentário que diz por que saiu — quem procurar `class="ativo"` no gerador encontra a razão
   * aqui, em vez de a deduzir. Um item novo entra nesta linha, e não na marcação de uma página. */
];

/**
 * O BOTÃO DO TEMA **SAIU DA BARRA DAS ESCOLAS** (18/10/2026).
 *
 * Ele existia para a pessoa escolher a aparência no seu navegador. A decisão **C15** —
 * «de quem é a preferência?» — foi tomada: **é da escola**. Uma escolha que vale para
 * todos não pode ter, ao lado, um botão que a desfaça por visitante; e o controlo passou a
 * viver **na Produção**, que é onde só a escola e o professor principal entram. O modo é
 * aplicado **no servidor**, no `<html>` de cada página servida.
 *
 * A constante fica **vazia de propósito**, e não é código morto: é o lugar onde o botão
 * estava, e o comentário que diz por que saiu. Quem procurar `class="tema"` no gerador
 * encontra aqui a razão, em vez de a deduzir.
 */
const BOTAO_TEMA = '';

/** O FECHAMENTO: só o painel e a barra. O botão do tema não entra (ver acima). */
const FECHAMENTO = ['  </div>', '</nav>'].join('\n');

/** A barra do SISTEMA — os três destinos que existem em qualquer escola.
 *
 *  `extras` é markup opcional inserido logo DEPOIS do lugar da logo e ANTES do
 *  hambúrguer. Serve à S5 (o caminho «PEDAGOGIA · Turmas» sobe para a barra quando a
 *  página rola); sem `extras` o resultado é byte a byte o de antes, e é por isso que
 *  as outras páginas não mudam. O hambúrguer continua com `margin-left:auto`: o que
 *  entra antes dele ocupa o vão, e ele NÃO anda — que é a condição da S5. */
function navSistema({ atual = '', anamnese, plano, po, estudio = '/bastidores/estudio', extras = '', painel = false } = {}) {
  const classe = (nome) => (nome === atual ? ' class="ativo"' : '');
  // O GRUPO DO PAINEL SÓ EXISTE ONDE ELE É O ASSUNTO (22/10/2026). `painel: true` acrescenta o
  // grupo; sem ele o resultado é byte a byte o de antes — e é por isso que o pacote de uma
  // escola e a Produção não ganham um menu de gestão do sistema que não lhes pertence.
  const grupoDoPainel = painel
    ? ['<details class="menu">',
      '<summary>Painel</summary>',
      '<div class="submenu">',
      ...ITENS_DO_PAINEL.map((i) => '<a' + classe(i.chave) + ' href="' + i.href + '">' + i.rotulo + '</a>'),
      '</div>',
      '</details>']
    : [];
  return [
    '<nav class="topnav" aria-label="Navegação do ciclo">',
    MARCA_NA_BARRA,
    extras ? '  ' + extras : null,
    '  <button class="hamburger" aria-label="Abrir menu" aria-expanded="false" aria-controls="nav-links">',
    '    <span></span><span></span><span></span>',
    '  </button>',
    '  <div class="nav-links" id="nav-links">',
    '<a href="/index.html">Sistema Lastro</a>',
    '<details class="menu">',
    '<summary>Área do Professor</summary>',
    '<div class="submenu">',
    '<a' + classe('anamnese') + ' href="' + anamnese + '">Anamnese do aluno</a>',
    '<a' + classe('plano') + ' href="' + plano + '">Plano de ensino</a>',
    '<a' + classe('po') + ' href="' + po + '">Plano de Observação</a>',
    '</div>',
    '</details>',
    '<details class="menu">',
    '<summary>Bastidores</summary>',
    '<div class="submenu">',
    /* UM DESTINO SÓ (22/11/2026). Eram dois — «Estúdio de Dança» (a cena) e «Produção» (o
     * gabinete) —, e a decisão dela é que a cena deixa de existir e que a produção passa a
     * chamar-se estúdio: «Em bastidores a gente vai ter apenas a produção e tudo o que a gente já
     * desenvolveu dentro dela. Só que nós vamos rebatizar a produção. A produção vai se chamar
     * estúdio.» O endereço é o mesmo que o da página (`/bastidores/estudio`), e é isso que faz o
     * item ficar aceso em todas as secções dela — a coluna, o mês a mês, e o Painel inicial. */
    '<a' + classe('estudio') + ' href="' + estudio + '">Estúdio</a>',
    '</div>',
    '</details>',
    ...grupoDoPainel,
    FECHAMENTO,
  ].filter((linha) => linha !== null).join('\n');
}

/**
 * A BARRA DO PAINEL DA RAIZ — SÓ A LOGOMARCA E OS ITENS (22/10/2026).
 *
 * A raiz `danca` não é uma escola: ela não tem «Sistema Lastro», «Área do Professor» nem
 * «Bastidores». Levar quem administra o sistema para um menu de escola é entrar noutra
 * estrutura — foi o que aconteceu na primeira versão do painel, e a dona do produto contou os
 * cliques.
 *
 * Aqui fica o que a raiz É: a logomarca (que leva a `/`, o próprio painel). Sem `<details>`: com
 * um item, um menu que abre e fecha é um clique a mais para chegar ao mesmo sítio.
 *
 * E DESDE 14/11/2026, SEM ITEM NENHUM: a navegação de gestão vive nos botões da coluna esquerda
 * da própria página (`raiz/index.html`). Ver o bloco de `ITENS_DO_PAINEL`.
 *
 * `voltar` É O BOTÃO AO LADO DA MARCA (08/12/2026), e o `href` diz para onde ele leva — `/` em
 * todas as páginas de gestão. Ele NÃO é a marca a fazer o mesmo: a marca é o desenho, e ninguém
 * clica num desenho à espera de uma acção (a marca é um link desde 20/10/2026, e continua a ser,
 * mas um link não é um rótulo). O rótulo diz o que acontece.
 */
function navDoPainel({ atual = '', voltar = null } = {}) {
  /* SEM ITENS, NÃO HÁ MENU A ABRIR (14/11/2026). O hambúrguer e o `#nav-links` só existem quando
   * há para onde ir: um botão que abre uma gaveta vazia é pior do que não ter botão, e o
   * `tools/templates/nav.js` já trata a ausência do hambúrguer (`if (b)`). Com a lista vazia,
   * sobra a logomarca — que é o que a raiz é. */
  const itens = ITENS_DO_PAINEL.map((i) => '<a' + (i.chave === atual ? ' class="ativo"' : '') +
    ' href="' + i.href + '">' + i.rotulo + '</a>');
  const menu = itens.length
    ? ['  <button class="hamburger" aria-label="Abrir menu" aria-expanded="false" aria-controls="nav-links">',
      '    <span></span><span></span><span></span>',
      '  </button>',
      '  <div class="nav-links" id="nav-links">',
      ...itens,
      FECHAMENTO]
    : [];
  const botao = voltar
    ? ['  <a class="nav-voltar" href="' + String(voltar) + '">'
      + '<span class="nav-voltar-seta" aria-hidden="true">&#8592;</span>Voltar ao painel</a>']
    : [];
  return [
    '<nav class="topnav" aria-label="Navegação do painel">',
    MARCA_NA_BARRA,
    ...botao,
    ...menu,
    '</nav>',
  ].join('\n');
}

module.exports = { ABERTURA, BOTAO_TEMA, FECHAMENTO, MARCA, MARCA_NA_BARRA, ITENS_DO_PAINEL, navSistema, navDoPainel };

if (require.main === module) {
  const arg = process.argv[2];
  if (arg === '--abertura') process.stdout.write(ABERTURA + '\n');
  else if (arg === '--tema') process.stdout.write(BOTAO_TEMA + '\n');
  else if (arg === '--fechamento') process.stdout.write(FECHAMENTO + '\n');
  else {
    process.stderr.write('uso: node tools/templates/nav-html.js --abertura|--tema|--fechamento\n');
    process.exit(1);
  }
}

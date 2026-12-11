/* Barra fixa e menu mobile — comportamento COMPARTILHADO pelas páginas do pacote.
 *
 * Por que num arquivo só: o `lancamento.html` não passa pelo pandoc — ele é copiado
 * do template e recebe a navegação por substituição do marcador `<!-- NAV -->`.
 * Enquanto este código vivia inline dentro do `ciclo.html`, o formulário não o
 * recebia: a barra fixa (position: fixed, fora do fluxo) cobria o título, porque o
 * `body` nunca ganhava `--header-height`; e o botão hamburger não abria nada no
 * celular. O gerador copia este arquivo para `assets/nav.js` e as duas páginas o
 * carregam — um comportamento, um arquivo.
 *
 * 1) A barra é position: fixed, então sai do fluxo e cobriria o título. Em vez de
 *    um padding fixo no CSS (que não acompanha a altura real, e quebra quando a
 *    barra quebra em duas linhas), medimos a altura da barra e publicamos em
 *    --header-height, que o CSS usa no padding do body e no scroll-padding-top.
 *    Sem JavaScript, o CSS usa o fallback declarado em :root.
 * 2) Em tela pequena, o botão hamburger abre e fecha o painel de links. O estado
 *    vai para aria-expanded, para leitores de tela.
 */
(function () {
  var navbar = document.querySelector('.topnav');
  var botao = document.querySelector('.hamburger');

  /* A FOLHA EXISTE — DIZ-SE NO `<html>`, SEM `:has()` (04/11/2026).
   *
   * O LAYOUT DA COLUNA DEPENDE HOJE DE `body:has(> .coluna)`, e `:has()` não existe em todo o
   * lado: Firefox só a teve na 121 (Dez/2023), e o ESR 115 — que muitas instituições ainda
   * correm — não a tem. Num desses navegadores as três regras que fazem a página caber ao lado da
   * coluna NÃO se aplicam, e o resultado foi medido: a barra fica em `left: 0`, a coluna
   * (`z-index: 21`) cobre-lhe os primeiros 248px, e **o primeiro item do menu deixa de receber o
   * clique** — o `elementFromPoint` devolve a marca da coluna em vez do link. É o «os cliques não
   * respondem» que a pesquisadora descreveu, igual nas três telas de formulário.
   *
   * A correção não pode depender de `:has()` para existir. O JS já corre em todas estas páginas
   * (é ele que publica o `--header-height`, abre o ☰ e guarda o tema), e a coluna é marcação
   * estática: quando ela está no documento, escreve-se o atributo e o CSS tem um segundo caminho.
   * O `:has()` fica — para quem o tem, a regra vale antes deste script correr, e não há salto.
   */
  if (document.querySelector('aside.coluna')) {
    document.documentElement.setAttribute('data-tem-coluna', 'sim');
  }
  /* E O MESMO PARA A `lateral` DA PRODUÇÃO: onde ela existe, a coluna do sistema sai de cena e a
   * barra volta a `left: 0`. Sem `:has()`, essa regra também não valeria — e ficariam duas colunas
   * lado a lado, que é o defeito que a regra existe para evitar. */
  if (document.querySelector('.lateral')) {
    document.body.setAttribute('data-tem-lateral', 'sim');
  }

  /* ------------------------------------------------------------------
   * O TEMA. A escolha é EXPLÍCITA e fica no NAVEGADOR (`localStorage`), entre
   * sessões. Isto é PROVISÓRIO e declarado: a decisão C15 — de quem é a
   * preferência (escola, usuário ou navegador) — continua em aberto em
   * PLANEJAMENTO-LASTRO.md. O navegador é o caminho que NÃO exige identidade de
   * usuário, que o portão atual não tem.
   *
   * O valor aplicado é `data-modo="noturna"` no <html>; a ausência do atributo é
   * a variante clara. O CSS tem os dois conjuntos de papéis, então trocar o
   * atributo re-veste a página inteira sem tocar em componente nenhum.
   * ------------------------------------------------------------------ */
  var CHAVE_TEMA = 'ciclo-modo';
  var raizDoc = document.documentElement;
  /* A ESCOLA DECIDE (18/10/2026) — e quando ela decide, este bloco NÃO age. As páginas
     servidas pelo Worker chegam com `data-modo` e `data-modo-fonte="escola"` já no `<html>`;
     aplicar por cima a memória do navegador seria desfazer, em silêncio, a escolha da escola.
     É por isso que a leitura do `localStorage` fica subordinada a este atributo: ele é a
     FRONTEIRA entre «a escola escolheu» e «esta página não tem escola» (a raiz, que continua
     a poder pré-visualizar a aparência). */
  var decididoPelaEscola = raizDoc.hasAttribute('data-modo-fonte');
  function lerModo() {
    if (decididoPelaEscola) return raizDoc.getAttribute('data-modo') === 'noturna' ? 'noturna' : 'clara';
    try { return localStorage.getItem(CHAVE_TEMA) === 'noturna' ? 'noturna' : 'clara'; }
    catch (e) { return 'clara'; }
  }
  function pintarBotao(modo) {
    var b = document.querySelector('.tema');
    if (!b) return;
    var noturna = modo === 'noturna';
    b.setAttribute('aria-pressed', noturna ? 'true' : 'false');
    b.setAttribute('aria-label', noturna ? 'Ativar a aparência clara' : 'Ativar a aparência noturna');
    b.textContent = noturna ? '\u25D1' : '\u25D0';
  }
  function aplicar(modo) {
    if (modo === 'noturna') raizDoc.setAttribute('data-modo', 'noturna');
    else raizDoc.removeAttribute('data-modo');
    pintarBotao(modo);
  }
  if (!decididoPelaEscola) aplicar(lerModo());
  var botaoTema = decididoPelaEscola ? null : document.querySelector('.tema');
  if (botaoTema) {
    botaoTema.addEventListener('click', function () {
      var proximo = raizDoc.getAttribute('data-modo') === 'noturna' ? 'clara' : 'noturna';
      aplicar(proximo);
      try { localStorage.setItem(CHAVE_TEMA, proximo); } catch (e) { /* modo privado: só nesta aba */ }
    });
  }

  /* ------------------------------------------------------------------
   * A DOBRA DO ÍNDICE DA PÁGINA — «Nesta página» no pacote, «Roteiro» na porta.
   *
   * O bloco é uma COLUNA congelada à direita a partir de 1200px; abaixo disso ele é um
   * bloco no TOPO do texto, e num telefone isso é rolagem antes de se chegar ao
   * conteúdo. A dobra encolhe o bloco até o título e devolve a lista a quem a quiser.
   *
   * O CONTROLE É CRIADO AQUI, e não no HTML, por um motivo medido: o documento do
   * pacote é GERADO (pandoc + `ciclo.html`), e um documento já gerado — ou um pacote
   * que não se pode regerar porque o plano ainda não foi elicitado — ficaria sem o
   * controle até a geração seguinte. Criado no script, ele vale para todo documento
   * que carregue `assets/nav.js`, inclusive os que já estão no ar. E sem JavaScript
   * não há botão nenhum: o índice fica como sempre esteve, sem controle morto.
   *
   * O ESTADO VIVE NESTA SESSÃO (`sessionStorage`), como o do filtro das listas. Não é
   * preferência de usuário — é o que a pessoa acabou de fazer, e não deve surpreendê-la
   * amanhã. Em tela larga não há o que dobrar: a coluna É a navegação, e fica aberta.
   * ------------------------------------------------------------------ */
  var CHAVE_DOBRA = 'ciclo:indice';
  var largo = window.matchMedia('(min-width: 1200px)');

  function lembrarDobra(aberto) {
    try { sessionStorage.setItem(CHAVE_DOBRA, aberto ? 'aberto' : 'fechado'); } catch (e) { /* modo privado */ }
  }
  function dobraLembrada() {
    try { return sessionStorage.getItem(CHAVE_DOBRA); } catch (e) { return null; }
  }

  /** Cria o botão logo ABAIXO do título do bloco (e não ao lado, nem à direita). */
  function montarDobra(bloco, indice) {
    var titulo = bloco.querySelector('.toc-titulo');
    var lista = bloco.querySelector('ul, ol');
    if (!titulo || !lista) return null;
    if (!lista.id) lista.id = 'toc-corpo-' + indice;
    var botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'toc-dobra';
    botao.setAttribute('aria-controls', lista.id);
    var sinal = document.createElement('span');
    sinal.className = 'toc-dobra-sinal';
    sinal.setAttribute('aria-hidden', 'true');
    botao.appendChild(sinal);
    titulo.insertAdjacentElement('afterend', botao);
    return botao;
  }

  function pintarDobra(bloco, botao, aberto) {
    // O nome vem da `aria-label` do próprio bloco — «índice desta página» no documento,
    // «roteiro da elicitação» na porta —, e é o que o leitor de tela anuncia.
    var nome = (bloco.getAttribute('aria-label') || 'o índice').toLowerCase();
    var rotulo = (aberto ? 'Recolher ' : 'Mostrar ') + nome;
    bloco.setAttribute('data-dobra', 'sim');
    bloco.setAttribute('data-recolhido', aberto ? 'nao' : 'sim');
    botao.setAttribute('aria-expanded', aberto ? 'true' : 'false');
    botao.setAttribute('aria-label', rotulo);
    botao.title = rotulo;
    var sinal = botao.querySelector('.toc-dobra-sinal');
    if (sinal) sinal.textContent = aberto ? '\u25BE' : '\u25B8';
  }

  var dobras = [];
  document.querySelectorAll('.toc-local').forEach(function (bloco, indice) {
    var botao = montarDobra(bloco, indice);
    if (!botao) return;
    dobras.push({ bloco: bloco, botao: botao });
    botao.addEventListener('click', function () {
      var aberto = bloco.getAttribute('data-recolhido') === 'sim';
      pintarDobra(bloco, botao, aberto);
      lembrarDobra(aberto);
    });
  });

  function aplicarDobras() {
    dobras.forEach(function (d) {
      pintarDobra(d.bloco, d.botao, largo.matches ? true : dobraLembrada() === 'aberto');
    });
  }
  aplicarDobras();
  if (largo.addEventListener) largo.addEventListener('change', aplicarDobras);

  /* ------------------------------------------------------------------
   * A DOBRA DE CADA SECÇÃO DO DOCUMENTO (22/11/2026).
   *
   * Palavras dela: «Como o item cinco do plano da aula, guia de observação do professor,
   * ele vai ser mais extenso, ele vai ser longo, tem que colocar um botão de colapsar e
   * expandir nele. […] Outro campo que tem que ter isso também, na verdade todos, todos
   * eles, todos eles tem que ter isso de colapsar e expandir para ficar melhor para o
   * professor.»
   *
   * O CONTROLE É CRIADO AQUI, pela mesma razão do índice: o documento é gerado, e um
   * documento já gerado — ou um pacote que não se pode regerar — ficaria sem controle até
   * a geração seguinte. Criado no script, vale para todo documento que carregue
   * `assets/nav.js`, inclusive os que já estão no ar. Sem JavaScript, o documento fica
   * inteiro aberto, como sempre esteve: não há botão morto.
   *
   * O BOTÃO MORA DENTRO DO TÍTULO. O documento da aula tem oito secções: um botão em
   * fileira própria abria oito fileiras de ar em cima do texto — o contrário do que se
   * pediu. No fim do título ele lê-se como parte dele.
   *
   * O ESTADO VIVE NESTA SESSÃO (`sessionStorage`), como o do índice e o do filtro das
   * listas: é o que a pessoa acabou de fazer. A chave é o `id` do título, que é o mesmo
   * nas sete aulas de um ciclo — recolher o guia de observação na Aula 01 é recolhê-lo na
   * Aula 02, que é o que se espera de quem está a ler a mesma secção sete vezes.
   * ------------------------------------------------------------------ */
  /* TODOS RECOLHIDOS, EXCETO O PRIMEIRO (22/11/2026).
   *
   * Palavras dela: «começa com todos eles colapsados, exceto o primeiro, tá? E aí o professor vai
   * expandindo e lendo e vendo o que que ele precisa saber a respeito das coisas.»
   *
   * A CHAVE MUDOU DE NOME porque o SIGNIFICADO mudou: `ciclo:secoes` guardava as RECOLHIDAS
   * (abrindo por omissão tudo o resto); `ciclo:secoes-abertas` guarda as ABERTAS (fechando por
   * omissão tudo o resto). Ler a chave velha com o sentido novo abriria o documento inteiro para
   * quem tem a sessão de antes — o contrário do que se pediu —, e é por isso que a chave é nova
   * em vez de reaproveitada. Uma chave é um contrato: mudar-lhe o sentido por baixo é o defeito
   * que o `--dados` do portão também evitou.
   *
   * O PRIMEIRO NÃO É «A SECÇÃO 1»: é o primeiro `<h2>` DESTE documento. Num plano é o contexto;
   * numa aula é a validação dos objetivos; no glossário é o índice de símbolos. Quem abre o
   * documento tem sempre um pedaço de texto à frente, e não um índice de títulos fechados. */
  var CHAVE_SECOES = 'ciclo:secoes-abertas';

  /* O ÍNDICE MANDA: clicar «Guia de observação» numa secção recolhida tem de a abrir. Sem
     isto, meio índice não leva a lado nenhum — o salto pára numa âncora escondida, e nada
     acontece. Vale para o `hash` do endereço (um favorito, um link colado) e para o clique. */
  function abrirSeDoAlvo(alvo) {
    if (!alvo) return;
    /* DUAS FORMAS DE ALVO, e as duas acontecem: o link do índice aponta para o TÍTULO da
       secção (que fica FORA do corpo — o corpo é o que vem depois dele) ou para uma
       subsecção (`### Corpo`, `### Técnica`), que fica DENTRO. Procurar só o `closest`
       deixava o índice sem efeito justamente no caso que importa: a secção recolhida. */
    var corpo = alvo.tagName === 'H2'
      ? document.getElementById('secao-corpo-' + alvo.id)
      : (alvo.closest ? alvo.closest('.secao-corpo') : null);
    if (!corpo) return;
    var dono = secoesPorCorpo.get(corpo);
    if (!dono) return;
    mostrarSecao(dono, true);
    /* A MEMÓRIA ACOMPANHA O GESTO. O índice abre a secção; se ela não entrar na lista, o próximo
       recarregamento volta a fechá-la — e o `guardarSecoes` gravaria uma lista que não tem o que
       está à vista. É a mesma regra do clique na seta, escrita uma vez. */
    if (abertas.indexOf(dono.chave) === -1) abertas.push(dono.chave);
    guardarSecoes();
  }
  function abrirDoEndereco() {
    if (!location.hash || location.hash.length < 2) return;
    var alvo;
    try { alvo = document.querySelector(location.hash); } catch (e) { alvo = null; }
    abrirSeDoAlvo(alvo);
  }

  /* `null` = ninguém mexeu ainda nesta sessão, e é aí que vale a regra do primeiro aberto.
     Um `[]` guardado é uma ESCOLHA — a pessoa fechou tudo, e ela manda. A diferença entre os dois
     é a diferença entre «não há memória» e «a memória diz que não há nada aberto». */
  var abertas = null;
  try {
    var guardado = JSON.parse(sessionStorage.getItem(CHAVE_SECOES) || 'null');
    if (Array.isArray(guardado)) abertas = guardado;
  } catch (e) { abertas = null; }

  function guardarSecoes() {
    try { sessionStorage.setItem(CHAVE_SECOES, JSON.stringify(abertas || [])); } catch (e) { /* modo privado */ }
  }

  var secoes = [];
  var secoesPorCorpo = new Map();

  function mostrarSecao(s, aberto) {
    var nome = (s.h2.textContent || '').replace(/\s+/g, ' ').trim();
    var rotulo = (aberto ? 'Recolher ' : 'Mostrar ') + nome;
    s.corpo.setAttribute('data-recolhido', aberto ? 'nao' : 'sim');
    s.botao.setAttribute('aria-expanded', aberto ? 'true' : 'false');
    s.botao.setAttribute('aria-label', rotulo);
    s.botao.title = rotulo;
    var sinal = s.botao.querySelector('.secao-dobra-sinal');
    if (sinal) sinal.textContent = aberto ? '\u25BE' : '\u25B8';
  }

  /* AS TELAS QUE NÃO SÃO DOCUMENTO DE LEITURA NÃO TÊM ISTO (22/11/2026).
   *
   * Palavras dela, e são sobre o que a página É: «o sistema lastro aqui, o que está explicando aqui,
   * é como é que o sistema funciona. Ele é uma campanha de marketing, não é como uma ferramenta, não.
   * É a parte de venda. Isso também é a mesma coisa no endereço lastro.padd.com.br, não tem que ter
   * o botão de colapsar e expandir, não.»
   *
   * O DEFEITO QUE ISTO FECHA, e foi eu que o trouxe. A dobra nasce em QUALQUER `.conteudo > h2[id]`,
   * e a página da raiz — a mesma que serve `danca.padd.com.br` e `lastro.padd.com.br` — tem onze
   * títulos de secção. A peça estava certa num documento que se estuda e errada numa campanha: uma
   * página de venda que se pode fechar por partes lê-se como um formulário, e o que ela quer é que
   * se leia de cima abaixo.
   *
   * A REGRA É POR NOME, e não por «tem ou não tem `data-tela`». Uma página nova que declare o que
   * É continua a ganhar a dobra por omissão (é o caso dos documentos do pacote, que não declaram
   * nada); o que se exclui é o que se sabe NÃO ser leitura, uma linha cada, com o motivo ao lado.
   * O contrário — exigir `data-tela` para ter dobra — deixaria uma página nova sem ela em silêncio,
   * e um botão que falta não se anuncia.
   *
   *   · `porta`    — o formulário de elicitação: recolher uma secção é esconder perguntas que
   *                  faltam responder, e a barra do topo já diz o que falta;
   *   · `raiz`     — a campanha (o «como o sistema funciona»): vende-se lendo, não se navega por
   *                  partes. Vale nos DOIS endereços que a servem, porque é a mesma página;
   *   · `escola`   — o índice de uma escola (`breu.padd.com.br/`). Ele tem UM título de secção e
   *                  um parágrafo: uma seta para recolher isso é uma seta para esconder a página
   *                  inteira. Palavras dela, a 23/11/2026: «quando uma escola nasce, ela traz uma
   *                  informação dizendo que as turmas desta escola […] você colocou um botão de
   *                  expandir e colapsar. Tira esse botão daqui, ele não existe aqui»;
   *   · `sistema`  — a apresentação do sistema dentro da escola (`/sistema`). É a MESMA peça da
   *                  campanha: um texto que se lê de cima abaixo, e não um documento que se
   *                  estuda por partes. A regra não podia depender do endereço, e é por isso que a
   *                  página se declara — «no endereço breu.padd.com.br/sistema você também colocou
   *                  botão de colapsar e expandir em todos os títulos. Tira.» */
  var TELAS_SEM_DOBRA = { porta: 1, raiz: 1, escola: 1, sistema: 1 };
  var telaDaPagina = document.body ? document.body.getAttribute('data-tela') : null;
  if (document.body && !TELAS_SEM_DOBRA[telaDaPagina]) {
    Array.prototype.forEach.call(document.querySelectorAll('.conteudo > h2[id]'), function (h2) {
      var pai = h2.parentNode;
      if (!pai) return;
      /* O CORPO É TUDO O QUE VEM DEPOIS DO TÍTULO ATÉ AO TÍTULO SEGUINTE — tabelas, listas,
         parágrafos e os blocos `details` que a secção já tenha. Nada é interpretado: os nós
         são mudados de pai, e o conteúdo é o mesmo. */
      var corpo = document.createElement('div');
      corpo.className = 'secao-corpo';
      corpo.id = 'secao-corpo-' + h2.id;
      var irmao = h2.nextElementSibling;
      while (irmao && irmao.tagName !== 'H2') {
        var seguinte = irmao.nextElementSibling;
        /* A JANELA NÃO É CONTEÚDO DE SECÇÃO (22/11/2026) — e este `if` foi um defeito medido.
         *
         * O DIÁLOGO QUE CRIA A AULA é a última coisa do plano, e vem depois do último `<h2>`: sem
         * esta guarda ele era engolido pelo corpo da ÚLTIMA secção. Enquanto as secções nasciam
         * abertas isso não se via; quando passaram a nascer fechadas, `#criar-aula` ficou dentro de
         * uma caixa `display:none` — e o botão «Criar» do diálogo deixou de ser clicável. O
         * sintoma lido em voz alta é «o modal abriu e não responde», e a causa é a dobra.
         *
         * Um `.modal` não pertence a nenhuma secção: é uma janela por cima do documento, e fica
         * onde está. O corpo da secção continua a ser recolhido à volta dele — ele não é movido,
         * apenas não é apanhado. */
        if (irmao.classList && irmao.classList.contains('modal')) { irmao = seguinte; continue; }
        corpo.appendChild(irmao);
        irmao = seguinte;
      }
      pai.insertBefore(corpo, h2.nextSibling);
      var botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'secao-dobra';
      botao.setAttribute('aria-controls', corpo.id);
      var sinal = document.createElement('span');
      sinal.className = 'secao-dobra-sinal';
      sinal.setAttribute('aria-hidden', 'true');
      botao.appendChild(sinal);
      h2.appendChild(botao);
      var registro = { h2: h2, corpo: corpo, botao: botao, chave: h2.id };
      secoes.push(registro);
      secoesPorCorpo.set(corpo, registro);
      botao.addEventListener('click', function () {
        /* O NOME DIZ O QUE A COISA É (22/11/2026). Aqui esteve `var aberto = corpo.getAttribute(
           'data-recolhido') === 'sim'` — verdadeiro quando a secção estava FECHADA —, e a lista
           antiga era a das recolhidas, portanto a troca de sentido passava despercebida. Com a
           lista das abertas, o mesmo nome invertido gravava a secção errada: medido, clicar na
           segunda guardava a primeira. `eraFechada` não tem como enganar. */
        var eraFechada = corpo.getAttribute('data-recolhido') === 'sim';
        mostrarSecao(registro, eraFechada);
        var i = abertas.indexOf(registro.chave);
        if (eraFechada && i === -1) abertas.push(registro.chave);
        else if (!eraFechada && i !== -1) abertas.splice(i, 1);
        guardarSecoes();
      });
    });
    /* A REGRA DO PRIMEIRO, e ela vale uma vez por documento: sem memória, abre o primeiro e mais
       nada. Com memória, a memória manda — inclusive quando diz «nenhuma». */
    if (!abertas) abertas = secoes.length ? [secoes[0].chave] : [];
    secoes.forEach(function (s) { mostrarSecao(s, abertas.indexOf(s.chave) !== -1); });
    abrirDoEndereco();
    window.addEventListener('hashchange', abrirDoEndereco);
    document.addEventListener('click', function (ev) {
      var link = ev.target && ev.target.closest ? ev.target.closest('a[href^="#"]') : null;
      if (!link) return;
      var id;
      try { id = document.querySelector(link.getAttribute('href')); } catch (e) { id = null; }
      abrirSeDoAlvo(id);
    });
  }

  /* Página sem navegação (o arquivo é carregado pelo template, não só pelo ciclo):
     sai sem tocar em nada, em vez de estourar mais abaixo. */
  if (!navbar) return;

  /* A ALTURA DA BARRA, PUBLICADA SÓ QUANDO MUDA (21/10/2026).
     A versão anterior escrevia a custom property em toda chamada. Escrever em
     `:root` invalida o estilo do documento inteiro, e `--header-height` alimenta o
     `padding-top` do `body`: uma escrita por evento é um refluxo por evento.
     Agora só se escreve quando o número MUDOU — o que, na prática, é uma vez. */
  var alturaPublicada = null;

  function ajustarAlturaNavbar() {
    var altura = navbar.offsetHeight + 'px';
    if (altura !== alturaPublicada) {
      alturaPublicada = altura;
      document.documentElement.style.setProperty('--header-height', altura);
    }
  }

  if (botao) {
    /* A COLUNA MUDA O QUE O ☰ ABRE (23/10/2026).
       Onde há coluna (`.coluna`), a navegação é a folha que sobe de baixo — a mesma mecânica da
       Produção. O ☰ deixa de abrir o painel da barra (que nesse modo só tem o Bastidores) e passa
       a abrir a FOLHA: a lei das duas navegações manda o hambúrguer para a navegação global, e a
       global passou a ser a coluna. Onde não há coluna, nada disto corre — o ☰ é o de sempre. */
    var coluna = document.querySelector('.coluna');
    var estreita = window.matchMedia('(max-width: 1140px)');

    function abrirFolha(sim) {
      if (!coluna) return false;
      coluna.setAttribute('data-aberta', sim ? 'sim' : 'nao');
      document.body.classList.toggle('coluna-aberta', !!sim);
      botao.setAttribute('aria-expanded', sim ? 'true' : 'false');
      botao.setAttribute('aria-label', sim ? 'Fechar menu' : 'Abrir menu');
      return true;
    }

    botao.addEventListener('click', function () {
      // A folha só existe quando a coluna não está à vista — acima de 1140 ela é a coluna fixa,
      // e o ☰ não tem o que abrir. Abaixo, é a folha.
      if (coluna && estreita.matches) {
        var aberta = coluna.getAttribute('data-aberta') === 'sim';
        abrirFolha(!aberta);
        return;
      }
      var aberto = navbar.classList.toggle('aberto');
      botao.setAttribute('aria-expanded', aberto ? 'true' : 'false');
      botao.setAttribute('aria-label', aberto ? 'Fechar menu' : 'Abrir menu');
      ajustarAlturaNavbar();
    });

    /* ESCOLHER FECHA A FOLHA — deixá-la aberta taparia a página que se acabou de pedir. */
    if (coluna) {
      coluna.addEventListener('click', function (e) {
        if (e.target.closest('a') && estreita.matches) abrirFolha(false);
      });
      var veu = document.querySelector('.veu');
      if (veu) veu.addEventListener('click', function () { abrirFolha(false); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') abrirFolha(false);
      });
    }
    /* O ACORDEÃO É DA PEÇA, E NÃO DA COLUNA (26/10/2026).
     *
     * Estava preso ao `<aside class="coluna">` — e por isso os grupos do menu dos Bastidores
     * (`.lateral`), que passaram a ser os MESMOS (`coluna-grupo`/`coluna-titulo`), abriam no
     * `:hover` e não abriam ao clique nem ao teclado: o `data-aberto` nunca era escrito.
     * Escutar no documento, e aceitar os dois donos, é o que faz a peça ser uma só — quem
     * desenha é a folha, e quem abre é este ouvinte, seja qual for o menu.
     *
     * A guarda é o `closest('.coluna, .lateral')`: fora desses dois, um `.coluna-titulo` não
     * existe — mas se um dia existir noutro sítio, não é este ouvinte que o governa. */
    document.addEventListener('click', function (e) {
      var titulo = e.target.closest && e.target.closest('.coluna-titulo');
      if (!titulo) return;
      var menu = titulo.closest('.coluna, .lateral');
      if (!menu) return;
      var grupo = titulo.closest('.coluna-grupo');
      if (!grupo) return;
      var abrir = grupo.getAttribute('data-aberto') !== 'sim';
      menu.querySelectorAll('.coluna-grupo[data-aberto="sim"]').forEach(function (g) {
        if (g !== grupo) g.setAttribute('data-aberto', 'nao');
      });
      grupo.setAttribute('data-aberto', abrir ? 'sim' : 'nao');
      titulo.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    });
    document.addEventListener('focusin', function (e) {
      var grupo = e.target.closest && e.target.closest('.coluna-grupo');
      if (!grupo) return;
      if (!grupo.closest('.coluna, .lateral')) return;
      if (grupo.getAttribute('data-aberto') !== 'sim') grupo.setAttribute('data-aberto', 'sim');
    });

    /* Ao escolher um item, o painel fecha — a navegação é do navegador, mas o
       estado não pode ficar para trás. */
    navbar.addEventListener('click', function (e) {
      var link = e.target.closest('a');
      if (!link) return;
      navbar.classList.remove('aberto');
      botao.setAttribute('aria-expanded', 'false');
      botao.setAttribute('aria-label', 'Abrir menu');
      var d = link.closest('details[open]');
      if (d) d.removeAttribute('open');
    });

    /* Clicar fora fecha o dropdown aberto e, no celular, o painel. */
    document.addEventListener('click', function (e) {
      if (!navbar.contains(e.target)) {
        navbar.classList.remove('aberto');
        botao.setAttribute('aria-expanded', 'false');
        botao.setAttribute('aria-label', 'Abrir menu');
      }
      document.querySelectorAll('.topnav details.menu[open]').forEach(function (d) {
        if (!d.contains(e.target)) d.removeAttribute('open');
      });
    });

    /* No desktop o dropdown abre por hover; no celular quem manda é o toque.
       O estado de abertura é o atributo `open` do <details>, não display: um
       <details> fechado não renderiza os filhos, então CSS não abriria nada. */
    var desktop = window.matchMedia('(min-width: 769px)');
    function ligarHover() {
      document.querySelectorAll('.topnav details.menu').forEach(function (d) {
        if (desktop.matches) {
          d.addEventListener('mouseenter', abrir);
          d.addEventListener('mouseleave', fechar);
        } else {
          d.removeEventListener('mouseenter', abrir);
          d.removeEventListener('mouseleave', fechar);
          d.removeAttribute('open');
        }
      });
    }
    function abrir() { this.setAttribute('open', ''); }
    function fechar() { this.removeAttribute('open'); }
    ligarHover();
    if (desktop.addEventListener) desktop.addEventListener('change', ligarHover);
  }

  ajustarAlturaNavbar();
  window.addEventListener('load', ajustarAlturaNavbar);

  /* O `resize` DO iOS NÃO É O `resize` DO DESKTOP (21/10/2026).
     Enquanto se rola uma página, o Safari do iPhone recolhe e volta a mostrar as
     barras do sistema — e dispara `resize` a cada quadro dessa animação. Com um
     `resize` que mexe no layout, o conteúdo anda por baixo do dedo: é a «rolagem a
     tremer» que se vê no iPhone e não no Android nem no Chrome do computador.
     A largura é o que muda o que medimos; a altura que muda sozinha é a barra do
     sistema, e não nos diz nada. Só se reage a mudança de LARGURA. */
  var larguraDaVista = window.innerWidth;
  window.addEventListener('resize', function () {
    if (window.innerWidth === larguraDaVista) return;
    larguraDaVista = window.innerWidth;
    ajustarAlturaNavbar();
  });

  /* Página restaurada do cache do navegador (o "voltar" no celular) traz o DOM
     como estava — inclusive com o painel aberto e o botão marcado. Zera tudo e
     garante o botão clicável, que é o estado em que a página deve começar. */
  window.addEventListener('pageshow', function () {
    document.querySelectorAll('.topnav.aberto').forEach(function (n) {
      n.classList.remove('aberto');
    });
    document.querySelectorAll('.topnav details[open]').forEach(function (d) {
      d.removeAttribute('open');
    });
    var b = document.querySelector('.hamburger');
    if (b) {
      b.setAttribute('aria-expanded', 'false');
      b.setAttribute('aria-label', 'Abrir menu');
      b.style.pointerEvents = 'auto';
      b.style.display = '';
      b.style.visibility = '';
      b.style.opacity = '';
    }
    ajustarAlturaNavbar();
  });
})();

/* ======================================================================
 * O TÍTULO QUE FICA (21/10/2026) — «B · encolhe», a opção escolhida das
 * quatro propostas medidas em `experimentos/propostas/proposta-titulo.html`.
 *
 * Fica num segundo bloco, e NÃO lá dentro, por uma razão: o bloco de cima
 * sai cedo quando a página não tem barra (`if (!navbar) return`), e o
 * comportamento do título não depende da barra — depende de haver título.
 *
 * Por que aqui e não no HTML: o documento do pacote é GERADO (pandoc +
 * `ciclo.html`), e um pacote já gerado ficaria sem o comportamento até a
 * geração seguinte. É a MESMA excepção declarada da dobra do índice.
 *
 * O QUE ELE FAZ, e só isso:
 *   1. marca o cabeçalho como preso possível (`.titulo-fixo`) e liga o
 *      mecanismo no `<html>` (`data-titulo-fixo="sim"`);
 *   2. mede a ALTURA ENCOLHIDA e publica-a em `--titulo-preso`, que o CSS usa
 *      no `scroll-padding-top` e na coluna do índice. Medida, não estimada:
 *      no celular o título quebra em duas linhas e a altura muda;
 *   3. ao rolar, diz se está encolhido (`data-titulo-encolhido`).
 *
 * A MEDIÇÃO NÃO PISCA. Ela põe o estado encolhido, lê a altura e repõe — tudo
 * dentro do mesmo bloco de script. O navegador só pinta depois de a tarefa
 * terminar, então nada disto chega a ser visto; e o que se mede é o estado
 * real, que é o único número honesto para reservar.
 */
(function () {
  var raiz = document.documentElement;
  /* A PÁGINA PODE RECUSAR, e a recusa é explícita: `data-titulo-fixo="nao"` no `<html>`.
     Existe por um consumidor real — as bancadas de `experimentos/propostas/`, que comparam
     cinco desfechos do MESMO mecanismo e por isso trazem o seu próprio: com este bloco a
     mexer, todas as cinco ficariam presas e encolhidas, e a comparação desapareceria. */
  if (raiz.getAttribute('data-titulo-fixo') === 'nao') return;
  var cabecalho = document.querySelector('.titulo-fixo') || document.querySelector('header.doc');
  if (!cabecalho) return;
  /* A FOLHA DE CAPTURA FICA DE FORA: é folha de marcação, para usar em aula e
     imprimir. A rota é a convenção do gerador para ela (`captura-aula-NN.html`). */
  if (/\/captura-aula-[^\/]+\.html$/.test(location.pathname)) return;

  cabecalho.classList.add('titulo-fixo');
  raiz.setAttribute('data-titulo-fixo', 'sim');

  var alturaPreso = 0;

  /* A MEDIÇÃO NÃO PODE SER ANIMADA. O `h1` tem `transition: font-size`, e pôr o estado
     encolhido e ler a altura no mesmo instante devolve o tamanho A MEIO CAMINHO — 43px
     num documento onde o estado final mede 25px. O número errado não fica na tela (a
     transição segue o seu curso), mas fica em `--titulo-preso`, que é o espaço que o
     resto da folha RESERVA: daria 18px de folga a mais no celular, e o alvo da âncora
     pararia longe do topo. A transição é desligada só durante a leitura. */
  function medirEncolhido() {
    var antes = raiz.getAttribute('data-titulo-encolhido');
    var titulo = cabecalho.querySelector('h1');
    raiz.setAttribute('data-titulo-encolhido', 'sim');
    if (titulo) titulo.style.transition = 'none';
    alturaPreso = Math.ceil(cabecalho.getBoundingClientRect().height);
    if (titulo) titulo.style.transition = '';
    if (antes === null) raiz.removeAttribute('data-titulo-encolhido');
    else raiz.setAttribute('data-titulo-encolhido', antes);
    var valor = alturaPreso > 0 ? alturaPreso + 'px' : null;
    if (valor && valor !== raiz.style.getPropertyValue('--titulo-preso')) {
      raiz.style.setProperty('--titulo-preso', valor);
    }
  }

  /* O estado é da ROLAGEM, e o limiar de 8px evita que um tremor de trackpad
     faça o título piscar entre os dois tamanhos.

     NÃO SE ESCREVE O QUE JÁ LÁ ESTÁ (21/10/2026). Um `setAttribute` com o mesmo valor
     parece inofensivo, mas o atributo é lido por regras de `font-size` e de
     `display`: no Safari, marcá-lo por marcá-lo em cada quadro obriga a recalcular o
     cabeçalho em cada quadro da rolagem. Guardar o último valor escrito faz disto
     uma escrita por mudança de estado — duas por página, não duzentas. */
  var estadoPintado = null;
  function pintar() {
    var encolhido = window.scrollY > 8 ? 'sim' : 'nao';
    if (encolhido === estadoPintado) return;
    estadoPintado = encolhido;
    raiz.setAttribute('data-titulo-encolhido', encolhido);
  }

  var pedido = false;
  function aoRolar() {
    if (pedido) return;
    pedido = true;
    requestAnimationFrame(function () {
      pedido = false;
      var era = raiz.getAttribute('data-titulo-encolhido');
      pintar();
      /* Mede outra vez só quando o título ACABOU de encolher: aí ele está no estado
         que se quer medir, sem forçar nada, e o número acompanha a largura nova. */
      if (raiz.getAttribute('data-titulo-encolhido') === 'sim' && era !== 'sim') medirEncolhido();
    });
  }

  /* A MEDIÇÃO DEPENDE DA LARGURA, NÃO DA ALTURA (21/10/2026).
   *
   * `medirEncolhido` escreve um atributo, LÊ a altura do cabeçalho e escreve uma custom
   * property — é a operação mais cara desta página. Ela corria em todo `resize`, e no
   * iPhone o `resize` dispara a cada quadro enquanto as barras do sistema se recolhem
   * ao rolar. O resultado media-se: 60 eventos de `resize` com a MESMA largura davam 60
   * leituras de layout e 120 escritas em `:root` — e o conteúdo andava por baixo do
   * dedo. É a tremedeira.
   *
   * O que a medição depende é da largura: é ela que decide se o título quebra em duas
   * linhas. A altura que muda sozinha é a barra do sistema, e não muda o título. */
  var larguraMedida = 0;
  function remedeirSeALarguraMudou(comPintura) {
    if (window.innerWidth !== larguraMedida) {
      larguraMedida = window.innerWidth;
      medirEncolhido();
    }
    if (comPintura) pintar();
  }

  /* ==========================================================================
     O «VOLTAR AO TOPO» SÓ EXISTE QUANDO HÁ PARA ONDE VOLTAR (25/10/2026).
     --------------------------------------------------------------------------
     O pedido: «esse botão de voltar ao topo não pode aparecer no modo celular se
     eu não tiver o scroll de rolagem ativo… senão ele fica por cima de algumas
     coisas e não dá pra ler».

     O problema era real e é de sobreposição: o `.topo` é `position: fixed` no canto
     inferior direito, e numa página curta ele pousa EM CIMA do último cartão da
     lista. Uma página de três anamneses não tem nada para rolar, e o botão tapava
     a terceira.

     A REGRA É UMA SÓ, e não depende da largura: sem rolagem possível, sem botão. Não
     é um caso de telemóvel — uma janela curta no computador tem o mesmo defeito.

     USA-SE O `hidden`, e não uma classe nova: `[hidden]` é a única regra da folha com
     `!important` (`ciclo.css`), precisamente para ganhar de qualquer peça. Um estado
     do sistema que precisa de vencer o desenho já tem o seu atributo.

     A MARGEM DE 2px não é folga: `scrollHeight` e `innerHeight` são inteiros
     arredondados de medidas fraccionárias, e sem ela um conteúdo que cabe por 0,4px
     faria o botão piscar.
     ========================================================================== */
  function atualizarTopo() {
    var botao = document.querySelector('.topo');
    if (!botao) return;
    var doc = document.documentElement;
    var altura = Math.max(doc.scrollHeight, document.body ? document.body.scrollHeight : 0);
    var temParaOnde = altura > window.innerHeight + 2;
    /* Escrever o mesmo valor outra vez é a operação que a função `pintar` evita e
       explica: guarda-se o último estado para não tocar no DOM em cada quadro. */
    if (botao.hidden === !temParaOnde) return;
    botao.hidden = !temParaOnde;
  }
  /* Exposto porque quem muda a altura da página NÃO é só o carregamento: o filtro da
     lista esconde linhas, a paginação troca de página, e o painel do ato abre e fecha.
     Uma cópia da regra em cada um desses sítios divergiria daqui. */
  window.atualizarTopo = atualizarTopo;

  remedeirSeALarguraMudou(false);
  pintar();
  atualizarTopo();
  window.addEventListener('scroll', aoRolar, { passive: true });
  window.addEventListener('load', atualizarTopo);
  window.addEventListener('resize', atualizarTopo);
  /* A altura MUDA SEM ROLAGEM e sem `resize`: um filtro que esconde linhas, uma
     página de lista que troca de conteúdo. O `ResizeObserver` no `body` vê as duas
     — e é a única forma de o botão não ficar a tapar o que acabou de aparecer. */
  if (typeof ResizeObserver === 'function' && document.body) {
    try { new ResizeObserver(atualizarTopo).observe(document.body); } catch (e) {}
  }
  window.addEventListener('resize', function () { remedeirSeALarguraMudou(true); });
  window.addEventListener('load', function () { remedeirSeALarguraMudou(true); });
  /* Página restaurada do cache do navegador: volta já rolada, com o estado de antes. */
  window.addEventListener('pageshow', function () { pintar(); });
})();

/* ======================================================================
 * A OPERAÇÃO QUE ATRAVESSA AS ABAS (11/11/2026)
 *
 * O PEDIDO, na letra dela: «se o usuário ele tá com várias abas abertas, então em uma aba ele tem
 * aqui o ajuste que ele fez no professor, na turma atribuída, ele foi lá e derivou. Aí ele tem
 * numa outra aba aberto, por exemplo, o plano do ciclo. O plano do ciclo que tem impacto direto
 * ao que ele ajustou tem que estar inabilitado enquanto estiver processando. A mesma coisa o
 * plano de observação […] e a mesma coisa os documentos que vão ser derivados a partir do plano
 * de observação.» E ainda: «precisa colocar uma etiqueta também que indique o que que está
 * acontecendo […] precisa de um nome semântico equivalente».
 *
 * PORQUE AQUI, e não em cada página. O `nav.js` é o ÚNICO script que todas as páginas carregam: a
 * Produção (Bastidores), a porta (`/plano-ensino/`, `/plano-observacao/`, `/anamnese/`) e cada
 * documento publicado do pacote. Uma regra escrita em cada uma seria seis cópias a divergir na
 * primeira correcção — e a que ficasse para trás seria justamente a que o professor tem aberta.
 *
 * COMO AS ABAS SE FALAM. Duas vias, e as duas são precisas: o `BroadcastChannel` entrega no
 * instante (é o que faz a outra aba reagir antes de o utilizador a olhar), e o `localStorage` com
 * o evento `storage` é o que sobrevive a uma aba que abre JÁ a meio da operação — a aba que nasce
 * não recebe o que foi transmitido antes de ela existir. Nenhuma das duas entrega ao próprio
 * remetente, e é isso que impede o eco.
 *
 * O QUE FICA GRAVADO. `{ aba, etiqueta, texto, em, expira }`. A `aba` é a identidade da ABA e não
 * do documento (vive no `sessionStorage`, que sobrevive à recarga): sem ela, a página recarregada
 * lia a operação que ela própria publicara e trancava-se a si mesma por dois minutos. O `expira`
 * é a rede de segurança de sempre — um véu que tranca para sempre é o pior modo de falha deste
 * sistema.
 *
 * O VÉU É A PEÇA DA FOLHA (`.veu`) e a etiqueta é o `.selo` do catálogo. O que este bloco traz é
 * o ESTADO, o TEXTO e a travessia entre abas — não um desenho novo.
 * ====================================================================== */
(function () {
  var CHAVE = 'lastro:operacao';
  var CANAL = 'lastro:operacao';
  var VALIDADE = 120000;
  var ROTULO_DE_REPOUSO = 'a processar';
  /* A PÁGINA PODE PEDIR UMA OPERAÇÃO SÓ DELA (11/11/2026) — `data-operacao="so-esta-aba"` no
   * `<html>`. Existe por um consumidor real: a bancada que compara as formas do véu. Uma bancada
   * que publicasse a operação trancaria as abas de trabalho de quem a está a abrir — e o véu que
   * ela mostra nem sequer é o que está a ser decidido. Nesta forma, a página pinta e tranca como
   * sempre, e não avisa ninguém nem escuta ninguém. */
  var SO_ESTA_ABA = document.documentElement.getAttribute('data-operacao') === 'so-esta-aba';

  var MINHA_ABA = (function () {
    try {
      var s = sessionStorage.getItem('lastro:aba');
      if (!s) {
        s = 'aba-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
        sessionStorage.setItem('lastro:aba', s);
      }
      return s;
    } catch (e) {
      return 'aba-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    }
  })();

  var veu = null, alvoEtiqueta = null, alvoTexto = null, alvoNota = null;
  var temporizador = null;
  var meu = null;      // a operação que ESTA aba publicou
  var remota = null;   // a que veio de outra aba e ainda vale
  var canal = null;

  /**
   * O VÉU, GARANTIDO NA FORMA CERTA.
   *
   * A página da Produção já traz o seu `<div id="veu"><p class="veu-texto">`; as outras não
   * trazem nada. Em vez de duas marcações (uma por sítio, a divergir), esta função NORMALIZA o
   * que encontrar: cria o véu quando falta e envolve o que já lá está num `.veu-cartao` com a
   * etiqueta e o texto. Um só construtor — e a página que já tinha o seu não perde nada.
   *
   * E REPARENTA-O PARA O `<body>`. Na Produção o véu nasce dentro do `#conteudo`, e `trancar`
   * põe `inert` no `#conteudo`: o véu ficava inerte com ele, e o texto que ele diz — que é o
   * ofício dele — deixava de ser lido por quem usa leitor de ecrã. Como filho directo do `body`,
   * é o único que fica de fora.
   */
  function garantirVeu() {
    if (veu && document.body && document.body.contains(veu)) return veu;
    if (!document.body) return null;
    veu = document.getElementById('veu');
    if (!veu) {
      veu = document.createElement('div');
      veu.id = 'veu';
      /* O VÉU DA OPERAÇÃO TEM NOME PRÓPRIO (15/11/2026) — `.veu-de-operacao`, e não `.veu`.
       * Eram duas peças com a mesma classe: esta (`display:none`, `z-index:120`) e a da folha do
       * menu (`display:block`, `z-index:55`, acesa por `body.coluna-aberta`). A regra desta vinha
       * depois na folha e apagava a da outra: medido num Chromium a 414px, a folha do ☰ abria sem
       * escurecer a página. A busca deste módulo é por `#veu`, portanto o nome da classe não
       * afecta nada aqui — só deixa de haver duas peças a responder ao mesmo nome. */
      veu.className = 'veu-de-operacao';
      veu.setAttribute('role', 'status');
      veu.setAttribute('aria-live', 'polite');
      document.body.appendChild(veu);
    } else if (veu.parentElement !== document.body) {
      document.body.appendChild(veu);
    }
    /* A CLASSE DO VÉU QUE VEIO NO HTML TAMBÉM SE CORRIGE (15/11/2026) — e esta linha é um defeito
     * de produção, não uma limpeza.
     *
     * O véu da operação nasceu com a classe `.veu`, a mesma do véu da FOLHA. Em 15/11 ele passou a
     * `.veu-de-operacao` na folha de estilo — mas a marcação de `porta/index.html` ficou como
     * estava, e esta função só escrevia a classe quando CRIAVA o elemento. Resultado, medido no
     * navegador na porta de uma escola: `<div class="veu" id="veu">` com `data-ocupado="sim"`,
     * `display:none`, `opacity:0`, `z-index:55` — casado pela regra da COLUNA, que nasce
     * transparente. O véu estava lá, cobria a janela inteira e não se via. Foi o que ela relatou:
     * «quando eu fiz a anamnese, não teve o véu» — na porta, que é onde a anamnese, o plano de
     * ensino e o plano de observação se preenchem.
     *
     * Normalizar aqui, e não só na fonte que gera os pacotes, é o que alcança as páginas JÁ
     * PUBLICADAS: o `porta/index.html` corrigido só vale para os pacotes gerados depois, e o
     * `nav.js` é copiado para dentro de cada pacote e corre em todas as páginas. Uma linha aqui
     * conserta as nove cópias no deploy seguinte, sem regerar ciclo nenhum.
     *
     * A troca é de NOME, não de peça: a coluna continua com o `.veu` dela (sem `id`), e este
     * elemento é o da operação — o `id="veu"` é o que o distingue, e é por ele que a busca acima
     * o encontra. */
    if (veu.classList && !veu.classList.contains('veu-de-operacao')) {
      veu.classList.remove('veu');
      veu.classList.add('veu-de-operacao');
    }
    var cartao = veu.querySelector('.veu-cartao');
    if (!cartao) {
      cartao = document.createElement('div');
      cartao.className = 'veu-cartao';
      while (veu.firstChild) cartao.appendChild(veu.firstChild);
      veu.appendChild(cartao);
    }
    alvoEtiqueta = cartao.querySelector('.veu-etiqueta');
    if (!alvoEtiqueta) {
      alvoEtiqueta = document.createElement('span');
      alvoEtiqueta.className = 'selo veu-etiqueta';
      alvoEtiqueta.textContent = ROTULO_DE_REPOUSO;
      cartao.insertBefore(alvoEtiqueta, cartao.firstChild);
    }
    alvoTexto = cartao.querySelector('.veu-texto');
    if (!alvoTexto) {
      alvoTexto = document.createElement('p');
      alvoTexto.className = 'veu-texto';
      cartao.appendChild(alvoTexto);
    }
    if (!alvoTexto.id) alvoTexto.id = 'veu-texto';
    alvoNota = cartao.querySelector('.veu-nota');
    if (!alvoNota) {
      alvoNota = document.createElement('p');
      alvoNota.className = 'veu-nota';
      alvoNota.textContent = 'A operação começou noutra aba desta escola. Esta página fica travada '
        + 'até ela terminar — e volta sozinha quando terminar.';
      cartao.appendChild(alvoNota);
    }
    return veu;
  }

  function trancar(sim) {
    if (!document.body) return;
    var filhos = document.body.children;
    for (var i = 0; i < filhos.length; i++) {
      if (filhos[i].id === 'veu') continue;
      filhos[i].inert = sim;
    }
  }

  /**
   * QUEM MANDA NO VÉU, POR ORDEM: a operação desta aba; senão a que veio de outra; senão nada.
   * Uma função só decide o estado — e é isso que impede o véu de mentir quando as duas coisas
   * se cruzam (duas abas a trabalhar ao mesmo tempo, ou uma a acabar enquanto a outra começa).
   */
  function aplicar() {
    if (!veu || !document.body || !document.body.contains(veu)) {
      if (!garantirVeu()) return;
    }
    var op = meu || remota;
    if (!op) {
      veu.removeAttribute('data-ocupado');
      veu.removeAttribute('data-remota');
      trancar(false);
      return;
    }
    alvoEtiqueta.textContent = String(op.etiqueta || ROTULO_DE_REPOUSO);
    alvoTexto.textContent = String(op.texto || 'a trabalhar\u2026');
    veu.setAttribute('data-ocupado', 'sim');
    if (op === remota && !meu) veu.setAttribute('data-remota', 'sim');
    else veu.removeAttribute('data-remota');
    trancar(true);
  }

  function ler() {
    if (SO_ESTA_ABA) return null;
    try {
      var bruto = localStorage.getItem(CHAVE);
      return bruto ? JSON.parse(bruto) : null;
    } catch (e) { return null; }
  }
  function escrever(op) {
    if (SO_ESTA_ABA) return;
    try {
      if (op) localStorage.setItem(CHAVE, JSON.stringify(op));
      else localStorage.removeItem(CHAVE);
    } catch (e) { /* modo privado ou cota: a via do canal continua a valer */ }
  }
  function transmitir(mensagem) {
    if (SO_ESTA_ABA) return;
    try { if (canal) canal.postMessage(mensagem); } catch (e) {}
  }

  function reagendar() {
    if (temporizador) { clearTimeout(temporizador); temporizador = null; }
    var op = meu || remota;
    if (!op) return;
    var falta = op.expira ? Math.max(0, op.expira - Date.now()) : VALIDADE;
    /* A REDE DE SEGURANÇA: um pedido que dura mais do que a validade já não está a correr, está
       pendurado. Um véu que expira é melhor do que uma tela presa. */
    temporizador = setTimeout(function () {
      if (meu) liberar();
      else { remota = null; aplicar(); }
    }, falta);
  }

  function receber(op) {
    if (!op) return;
    if (op.fim) {
      if (op.aba === MINHA_ABA) return;
      remota = null;
      aplicar();
      reagendar();
      return;
    }
    if (op.aba === MINHA_ABA) return;                  // o eco da própria aba não conta
    if (!op.expira || op.expira <= Date.now()) return; // vencida: não tranca ninguém
    remota = op;
    aplicar();
    reagendar();
  }

  /** Ocupa ESTA aba e avisa as outras. `rotulo` é a palavra que nomeia a operação. */
  function ocupar(frase, rotulo) {
    var agora = Date.now();
    meu = {
      aba: MINHA_ABA,
      etiqueta: String(rotulo || ROTULO_DE_REPOUSO),
      texto: String(frase || 'a trabalhar\u2026'),
      em: agora,
      expira: agora + VALIDADE,
    };
    aplicar();
    escrever(meu);
    transmitir(meu);
    reagendar();
  }

  function dizer(frase) {
    if (!meu) return;
    meu.texto = String(frase || '');
    aplicar();
    escrever(meu);
    transmitir(meu);
  }

  function liberar() {
    var eraMinha = Boolean(meu);
    meu = null;
    if (eraMinha) { escrever(null); transmitir({ fim: true, aba: MINHA_ABA }); }
    /* A OUTRA ABA PODE AINDA ESTAR A TRABALHAR: terminar a minha operação não é destrancar a
       página se houver uma segunda de pé. O estado converge pela mesma função de sempre. */
    var guardada = ler();
    remota = (guardada && guardada.aba !== MINHA_ABA && guardada.expira > Date.now())
      ? guardada : null;
    aplicar();
    reagendar();
  }

  if (!SO_ESTA_ABA) window.addEventListener('storage', function (e) {
    if (e.key !== CHAVE) return;
    if (!e.newValue) { remota = null; aplicar(); reagendar(); return; }
    try { receber(JSON.parse(e.newValue)); } catch (err) {}
  });
  if (!SO_ESTA_ABA && typeof BroadcastChannel === 'function') {
    try {
      canal = new BroadcastChannel(CANAL);
      canal.onmessage = function (e) { receber(e.data); };
    } catch (e) { canal = null; }
  }

  /* A ABA QUE ABRE JÁ A MEIO DA OPERAÇÃO tem de a ver. Se a operação gravada é DESTA aba (uma
     recarga a meio do gesto), não se tranca: o documento que acabou de nascer é a autoridade, e
     volta a publicar se a cadeia continuar. Sem isto, a página recarregada lia-se a si mesma e
     ficava dois minutos a olhar para o próprio véu. */
  (function () {
    var guardada = ler();
    if (!guardada) return;
    if (guardada.aba === MINHA_ABA) { escrever(null); return; }
    if (!guardada.expira || guardada.expira <= Date.now()) { escrever(null); return; }
    receber(guardada);
  })();

  /* O VÉU FICA MONTADO DESDE O ARRANQUE, e não só quando é preciso: assim a página que já o
     trazia na marcação é normalizada ANTES de alguém o acender — e a primeira vez que se vê já
     tem a etiqueta e a nota no sítio. */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { garantirVeu(); aplicar(); });
  } else {
    garantirVeu();
    aplicar();
  }

  window.LastroDaOperacao = {
    ocupar: ocupar,
    dizer: dizer,
    liberar: liberar,
    /* Só para as provas e para o diagnóstico: diz o que está de pé, sem tocar em nada. */
    estado: function () {
      return {
        aba: MINHA_ABA,
        minha: meu ? { etiqueta: meu.etiqueta, texto: meu.texto, expira: meu.expira } : null,
        remota: remota ? { etiqueta: remota.etiqueta, texto: remota.texto } : null,
        gravada: ler(),
        visivel: Boolean(veu && veu.getAttribute('data-ocupado') === 'sim'),
        remotaNaTela: Boolean(veu && veu.getAttribute('data-remota') === 'sim'),
      };
    },
  };
})();

/* ============================================================================
 * ONDE ESTOU — O GRUPO DA COLUNA QUE ESTA PÁGINA HABITA (24/11/2026)
 *
 * O QUE ACONTECEU, dito por quem viu. A coluna tem o filete de ouro no grupo do
 * documento actual (`data-atual`, que o `ciclo.css` estiliza em dois sítios). O
 * gerador escreve-o quando um ITEM do grupo aponta para a página — e isso cobre
 * `/area-do-professor/anamnese/` e as outras listas de dentro. Não cobre o resto:
 *
 *   · `/aulas/` — a lista de aulas não é item de grupo nenhum (enumerá-la no menu
 *     voltaria a fazer do menu um índice, que é a decisão de 24/10);
 *   · `/ciclos/…` — as páginas do ciclo também não estão na coluna.
 *
 * Nessas páginas a coluna não dizia nada, e o filete de ouro existia só para as
 * três listas. A pesquisadora: «marcar "Área do Professor" em /aulas/ e nas
 * páginas do ciclo». O trabalho de sala É a Área do Professor — quem abre a lista
 * de aulas está a trabalhar, e é isso que a coluna tem de dizer.
 *
 * PORQUE É AQUI, E NÃO NO GERADOR. O gerador escreve o HTML de cada página do
 * pacote, e estas páginas JÁ ESTÃO ESCRITAS — mudá-lo obrigaria a regerar o ciclo
 * de cada escola (e o `.fipp` de cada uma) para o filete aparecer. Este ficheiro
 * é copiado para dentro de cada pacote na montagem, e corre em todas as páginas:
 * uma mudança aqui chega a todas as escolas no deploy seguinte, sem tocar em
 * fonte nenhuma.
 *
 * O SERVIDOR CONTINUA A MANDAR. O que o gerador marcou não se discute: este bloco
 * só age quando NENHUM grupo está marcado — é o intervalo, não uma segunda
 * opinião. E a família de páginas é DECLARADA (não adivinhada por prefixo comum),
 * porque é uma decisão de desenho: se amanhã outra página passar a pertencer a um
 * grupo sem ser item dele, é esta lista que cresce.
 * ========================================================================== */
(function () {
  var FAMILIAS = [
    // A chave é a do painel do grupo (`aria-controls="g-<chave>"`), escrita pelo
    // gerador a partir do rótulo: «Área do Professor» → `area-do-professor`.
    { chave: 'area-do-professor', prefixos: ['/area-do-professor/', '/aulas/', '/ciclos/'] },
  ];

  var coluna = document.querySelector('.coluna') || document.querySelector('.lateral');
  if (!coluna) return;
  // O GERADOR JÁ DISSE: não há nada a acrescentar.
  if (coluna.querySelector('.coluna-grupo[data-atual="sim"]')) return;

  var caminho = location.pathname;
  for (var i = 0; i < FAMILIAS.length; i++) {
    var familia = FAMILIAS[i];
    var pertence = familia.prefixos.some(function (p) {
      return caminho === p || caminho.indexOf(p) === 0;
    });
    if (!pertence) continue;
    var grupo = coluna.querySelector('.coluna-grupo > [aria-controls="g-' + familia.chave + '"]');
    grupo = grupo ? grupo.closest('.coluna-grupo') : null;
    if (!grupo) continue;
    grupo.setAttribute('data-atual', 'sim');
    /* E O ITEM ACESO, que é a outra metade da mesma ideia: dentro do grupo, o link
       da lista que se está a ver fica com `aria-current`. No `/aulas/` não há item
       para acender; nas páginas do ciclo também não. Marcar só o grupo é o que a
       coluna pode afirmar sem inventar. */
    return;
  }
})();

/* ============================================================================
 * O RODAPÉ É UM CANAL — «FALE CONOSCO» EM TODAS AS TELAS (18/11/2026)
 *
 * O QUE ELA PEDIU, e são três pedidos numa frase: «Coloca também essa mesma
 * solução de rodapé que a gente tem nas páginas das escolas […] se eu estiver
 * nos bastidores quanto se eu estiver no sistema lastro. […] E isso vai para o
 * motor, né? Porque aí toda a escola já nasce com isso.»
 *
 * PORQUE É AQUI, E NÃO EM CADA GERADOR. Este ficheiro é o ÚNICO script que todas
 * as telas carregam — a raiz, os Bastidores, a porta do plano e do PO, e os
 * documentos publicados de cada escola —, e é copiado para dentro de cada pacote
 * na montagem. Uma linha aqui chega a todas as escolas no deploy seguinte, sem
 * regerar ciclo nenhum e sem tocar no `.fipp` de nenhuma. É a mesma razão pela
 * qual o véu da operação e o «onde estou» já vivem aqui.
 *
 * O QUE SE ACRESCENTA, E NÃO SE SUBSTITUI. As páginas do ciclo JÁ têm um
 * `<footer class="rodape">` com a identificação do ciclo; a linha do canal entra
 * DENTRO dele, como mais um parágrafo. Um segundo rodapé na mesma página seria
 * dois rodapés a dizer coisas diferentes — e o de baixo é o que ninguém lê.
 *
 * O FORMULÁRIO ENVIA, NÃO ABRE NADA (18/11/2026, segunda passagem). «O formulário
 * é para enviar direto, não vai abrir nada, ele vai enviar, igual a gente fez a
 * solução quando a secretaria cadastra um novo aluno e escolhe o professor.» O
 * `mailto:` saiu do caminho: ele abria o programa de correio de quem escreve, e
 * dependia de a pessoa o enviar por lá. Agora o `POST /api/contato` grava e
 * manda o aviso por e-mail do servidor. O clique no endereço do rodapé continua
 * a abrir o programa de correio — isso ela quis manter, e é outra coisa: ali a
 * pessoa sabe que está a escrever de próprio punho.
 *
 * O WHATSAPP DO FORMULÁRIO SAIU, O DO RODAPÉ FICOU. «Não tem o botão abrir o
 * WhatsApp» — não há API de WhatsApp nesta casa, e um botão que abre um `wa.me`
 * sem a mensagem composta promete o que não cumpre. O número continua escrito no
 * rodapé, que é onde ele é útil: quem quiser, clica e escreve por lá.
 * ========================================================================== */
(function () {
  /* UMA VEZ POR PÁGINA. O `raiz/index.html` teve o seu próprio rodapé e o seu
   * próprio modal até 18/11/2026; se uma página trouxer o canal, não se acrescenta
   * outro. A marca é o atributo, e não o id: os ids do modal são os mesmos nos dois
   * desenhos de propósito, para as provas poderem medir o que está à vista. */
  if (document.querySelector('[data-fale-conosco]')) return;

  var EMAIL = 'lastro@padd.com.br';

  /* ── A ESCOLA, LIDA DO `<html>` (09/12/2026) ────────────────────────────────────────────────
   *
   * «Quando a gente abre o palimpsesto, ele já coloca aqui o nome da escola […] O nome da escola já
   * aparece preenchido, isso somente leitura. O e-mail é o e-mail de contato que eu vou responder. Já
   * aparece também preenchido, somente leitura. E o telefone de WhatsApp também.»
   *
   * ESTE FICHEIRO É IGUAL EM TODAS AS CASAS — é isso que faz uma correcção chegar a todas as escolas
   * de uma vez —, e por isso ele NÃO PODE LEVAR O NOME DE UMA ESCOLA DENTRO. O que ele pode é LER o
   * que a página lhe diz, e é o servidor que o diz: `data-escola-nome` (e, no Estúdio, também
   * `data-escola-email` e `data-escola-telefone`). Sem esses atributos — a raiz, a página pública do
   * lastro — não há escola, não há listas, e o formulário é o de sempre.
   *
   * PORQUE É QUE O E-MAIL E O TELEFONE SÓ ENTRAM NO ESTÚDIO: são o contacto da escola, e o Estúdio
   * está atrás da senha da direcção. Numa página que qualquer um abre, o nome da escola é um facto
   * público — o endereço de e-mail dela não é, e publicá-lo num atributo era dá-lo a quem varre.
   */
  var RAIZ_DO_DOC = document.documentElement;
  var DADO = function (nome) {
    try { return String(RAIZ_DO_DOC.getAttribute('data-' + nome) || '').trim(); } catch (e) { return ''; }
  };
  var ESCOLA = { nome: DADO('escola-nome'), email: DADO('escola-email'), telefone: DADO('escola-telefone') };
  /* O PREFIXO DA ESCOLA NO CAMINHO (10/12/2026) — e sem ele o pedido perde a escola.
   *
   * O DEFEITO, medido na leaf com os dois pedidos que ela criou: os dois ficaram com
   * `escolaSlug: null`, porque este ficheiro fazia `fetch('/api/contato')` — um caminho ABSOLUTO
   * —, e no shard a escola vive no PRIMEIRO SEGMENTO (`/breu/…`). O pedido ia para `/api/contato`
   * sem escola nenhuma, o Worker que o recebia não sabia de quem era, e o nicho da escola e o sino
   * ficavam vazios — para sempre, porque o registo já tinha nascido sem a marca.
   *
   * O PREFIXO VEM DA PÁGINA, como tudo o resto: `data-raiz`, escrito pelo servidor que já o
   * calculou (`prefixoDaEscola`, em `producao.js`). Este ficheiro continua a não levar o nome de
   * nenhuma escola dentro — leva o caminho, que é do pedido.
   *
   * Sem `data-raiz` (a raiz, o lastro) o valor é `''` e o caminho é o de sempre. */
  var RAIZ_DO_PEDIDO = DADO('raiz');
  /* «HÁ ESCOLA» É O NOME: é o único atributo que a ponte de todas as páginas de escola escreve. */
  var TEM_ESCOLA = ESCOLA.nome !== '';

  /* ── O SINO DOS CHAMADOS (10/12/2026) ──────────────────────────────────────────────────────────
   *
   * «A gente vai colocar à esquerda da palavra bastidores ali no menu um sino. Esse sino ele vai
   * ficar desabilitado em princípio e só vai ficar habilitado com um link que leva direto pra esse
   * nicho novo, onde tem as mensagens, se ali aparecer um número no contador.»
   *
   * O NÚMERO VEM NO `<html>` (`data-chamados`), escrito pelo servidor que já sabe a escola — o mesmo
   * caminho do `data-escola-nome`. Não há pedido à rede: um sino que aparece meio segundo depois de
   * a página abrir é um sino que pisca.
   *
   * SEM NÚMERO NÃO HÁ SINO: ele existe no HTML só para não haver um salto de layout quando o número
   * aparece, e nasce `disabled` — «desabilitado em princípio». Com número, é um `<a>` de verdade:
   * um link que se copia, se abre noutra aba e funciona sem JavaScript, como qualquer outro.
   *
   * A POSIÇÃO, NO COMPUTADOR, É «à esquerda da palavra bastidores»: o alvo é o `<details>` que a
   * barra desenha com esse rótulo. Se a barra não tiver um Bastidores (a raiz, o lastro), não há
   * sino de menu — e não há remendo: o sino é da escola.
   *
   * NO TELEMÓVEL O SINO NÃO PODE MORAR ALI (10/12/2026).
   *
   * «O sininho vai ficar fora desse hambúrguer, tá? Do lado de fora do hambúrguer. […] Não importa
   * onde eu esteja, vai aparecer o sino, mesmo se eu estiver num endereço …/breu.»
   *
   * O `.nav-links` É a gaveta: abaixo de 768px a folha esconde-o inteiro, e abaixo de 1140 com
   * coluna também. Um sino que seja filho dele desaparece com ele — foi o defeito medido: no
   * retrato do telefone a barra tinha marca e ☰, e mais nada.
   *
   * A CASA DO SINO PASSA A SER DUAS, E O MESMO SINO. Um elemento não pode estar dentro e fora da
   * gaveta ao mesmo tempo, e a alternativa — movê-lo por JavaScript a cada mudança de largura — seria
   * um salto de layout no telefone, que é exactamente o que a nota do `resize` do iOS, mais abaixo
   * neste ficheiro, existe para evitar. São dois `<div class="sino">` iguais, gerados pela mesma
   * função: um dentro do `.nav-links` (o do computador), outro filho directo do `.topnav`, antes do
   * ☰ (o do telefone). Quem escolhe é a folha, pela posição — `.topnav > .sino` é o de fora, e
   * `.nav-links .sino` é o de dentro. O que o leitor de ecrã vê é um só: o que estiver escondido
   * por `display:none` não entra na árvore de acessibilidade.
   */
  var SINO = (function () {
    var quantos = DADO('chamados');
    var n = parseInt(quantos, 10);
    if (!n || n < 1) return null;
    var barra = document.querySelector('.topnav');
    if (!barra) return null;

    var rotulo = n + (n === 1 ? ' chamado à espera de resposta' : ' chamados à espera de resposta');
    var peca = function () {
      var caixa = document.createElement('div');
      caixa.className = 'sino';
      caixa.innerHTML =
        /* O CAMINHO LEVA O PREFIXO DA ESCOLA — a mesma razão do `fetch` do «Fale conosco»: no shard
         * a escola vive no primeiro segmento, e um `/bastidores/…` absoluto é 404. Medido na página
         * real da leaf: o sino aparecia com o número certo e o link apontava para fora da escola. */
        '<a href="' + esc(RAIZ_DO_PEDIDO) + '/bastidores/estudio?abrir=chamados#a-escola" class="sino-ligacao"'
        + ' title="' + esc(rotulo) + '" aria-label="' + esc(rotulo) + '">'
        /* O SINO, DESENHADO. Traço de 1.6 no mesmo `stroke-linecap` dos outros ícones da casa, e
         * `currentColor` para ele herdar a tinta da barra como o resto. */
        + '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">'
        + '<path d="M12 3.2a5.4 5.4 0 0 0-5.4 5.4v3.1l-1.5 2.6h13.8l-1.5-2.6V8.6A5.4 5.4 0 0 0 12 3.2z"'
        + ' fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>'
        + '<path d="M10 17.4a2 2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="1.6"'
        + ' stroke-linecap="round"/>'
        + '</svg>'
        + '<span class="selo alerta contador">' + n + '</span>'
        + '</a>';
      return caixa;
    };

    /* A CASA DE FORA, ANTES DE TUDO — ela é a única que existe em qualquer página com barra, e é a
     * que o telefone vê. Fica antes do ☰ porque o ☰ tem `margin-left:auto`: o vão que sobra vai
     * para a margem dele, e o sino pousa encostado à esquerda do botão. */
    var hamburguer = barra.querySelector('.hamburger');
    var foraDaGaveta = peca();
    if (hamburguer) barra.insertBefore(foraDaGaveta, hamburguer);
    else barra.appendChild(foraDaGaveta);

    /* O GRUPO DO BASTIDORES, achado pelo TEXTO do `summary` — é ele que a barra escreve. Um
     * `data-…` seria mais estável, mas o `nav.json` de cada escola é versionado, e uma escola antiga
     * não o teria: o sino ficaria sem casa justamente nas escolas que já existem. */
    var grupos = barra.querySelectorAll('details');
    var alvo = null;
    for (var i = 0; i < grupos.length; i++) {
      var resumo = grupos[i].querySelector('summary');
      if (resumo && /^\s*Bastidores\s*$/i.test(resumo.textContent || '')) { alvo = grupos[i]; break; }
    }
    if (!alvo) return foraDaGaveta;
    var noMenu = peca();
    alvo.parentNode.insertBefore(noMenu, alvo);
    return noMenu;
  })();

  /* AS TRÊS LISTAS — e elas são DADO, não desenho: a mesma lista fechada que o núcleo valida
   * (`motor/nucleo/contato.js`) chega aqui copiada, e a prova confere que os `id`s são os mesmos.
   * Se um dia divergirem, o servidor recusa o chamado inteiro com a lista ao lado — e é essa recusa
   * que impede a cópia de viver em silêncio. */
  var TIPOS = [
    ['nao-consigo-acessar', 'Não consigo acessar o sistema'],
    ['erro-no-cadastro', 'Erro no cadastro'],
    ['mais-um-aparelho', 'Liberar mais um aparelho'],
    ['apoio-na-configuracao', 'Apoio na configuração do sistema'],
    ['outra-coisa', 'Outra coisa']
  ];
  var ONDE = [
    ['Na escola', [
      ['inicio-da-escola', 'A página inicial da escola'],
      ['sistema-apresentacao', 'A apresentação do sistema'],
      ['planos-de-ensino', 'Os planos de ensino dos ciclos']
    ]],
    ['Na área do professor', [
      ['senha-do-professor', 'A tela da senha'],
      ['anamnese', 'A anamnese do aluno'],
      ['plano-de-ensino', 'O plano de ensino de um aluno'],
      ['plano-de-observacao', 'O Plano de Observação'],
      ['aulas', 'A lista de aulas'],
      ['aulas-dadas', 'As aulas dadas'],
      ['conducao', 'A condução da aula']
    ]],
    ['No Estúdio', [
      ['senha-do-estudio', 'A tela da senha do Estúdio'],
      ['painel-inicial', 'O painel inicial'],
      ['aparencia', 'Aparência'],
      ['a-escola', 'A escola (cadastro, plano, pagamento)'],
      ['professores', 'Professores'],
      ['alunas', 'Alunas'],
      ['salas', 'Salas'],
      ['audicao', 'Audição'],
      ['dicionario', 'Dicionário'],
      ['estilo', 'Estilo'],
      ['turmas', 'Turmas'],
      ['financeiro', 'Financeiro']
    ]],
    ['Na página da aluna', [
      ['pagina-da-aluna', 'A página da aluna (o link que a família recebe)']
    ]],
    ['', [
      ['nao-sei', 'Não sei dizer']
    ]]
  ];
  var O_QUE = [
    ['erro-com-numero', 'Apareceu uma mensagem de erro com um número'],
    ['aviso-sem-numero', 'Apareceu um aviso, mas sem número'],
    ['cliquei-e-nada', 'Cliquei e nada aconteceu'],
    ['pagina-nao-carrega', 'A página não carrega'],
    ['pagina-nao-abre', 'A página não abre'],
    ['senha-nao-aceita', 'A senha não foi aceita'],
    ['dado-diferente', 'Aparece uma informação diferente da que eu lancei'],
    ['ciclo-errado', 'O ciclo que aparece está errado'],
    ['elenco-errado', 'O elenco que aparece está errado'],
    ['data-ou-horario-errado', 'A data ou o horário da aula está errado'],
    ['turma-errada', 'A turma que aparece está errada'],
    ['nao-achei', 'Não achei onde é'],
    ['pedido-proprio', 'É um pedido meu']
  ];


  /* O TIPO QUE NÃO TEM «ONDE» (10/12/2026) — a MESMA regra que o núcleo aplica, e é ele que manda.
   *
   * «Se for liberar mais um aparelho, onde aconteceu fica bloqueado. E o que você viu na tela
   * automaticamente muda.» Um pedido de acesso não aconteceu em página nenhuma: não há falha a
   * localizar, há um aparelho a autorizar. Perguntar «onde» é pedir uma resposta que não existe.
   *
   * Aqui a regra é a da TELA — bloquear e preencher. A do servidor está em
   * `motor/nucleo/contato.js` e é a que vale: esta pode ser contornada com a consola do navegador, e
   * por isso o núcleo descarta o «onde» e impõe o «o que» outra vez, do lado de lá. */
  var TIPO_SEM_ONDE = 'mais-um-aparelho';
  var O_QUE_DO_PEDIDO = 'pedido-proprio';

  /** Um `<select>` de uma lista fechada, com a primeira opção vazia — nada escolhido por omissão. */
  function lista(id, rotulo, itens, grupos) {
    var corpo = '<option value="">Escolha</option>';
    if (grupos) {
      for (var g = 0; g < itens.length; g++) {
        var grupo = itens[g];
        var dentro = grupo[1].map(function (par) {
          return '<option value="' + esc(par[0]) + '">' + esc(par[1]) + '</option>';
        }).join('');
        corpo += grupo[0]
          ? '<optgroup label="' + esc(grupo[0]) + '">' + dentro + '</optgroup>'
          : dentro;
      }
    } else {
      corpo = corpo + itens.map(function (par) {
        return '<option value="' + esc(par[0]) + '">' + esc(par[1]) + '</option>';
      }).join('');
    }
    return '<p class="etapa-campo largo">'
      + '<label class="campo-rotulo" for="' + id + '">' + esc(rotulo) + '</label>'
      + '<select id="' + id + '" name="' + id.replace('fale-', '') + '">' + corpo + '</select>'
      + '</p>';
  }

  /** Um campo que já vem preenchido e não se edita — `readonly`, que ainda se selecciona e copia. */
  function campoPreso(id, rotulo, valor) {
    return '<p class="etapa-campo">'
      + '<label class="campo-rotulo" for="' + id + '">' + esc(rotulo) + '</label>'
      + '<input id="' + id + '" value="' + esc(valor) + '" readonly aria-readonly="true">'
      + '</p>';
  }
  /* O `wa.me` quer os dígitos com o país: 55 (Brasil) + 54 (o DDD) + o número.
   * Escrito à mão como `+55 (54) 99175-2662` o link não abre — e é por isso que o
   * endereço legível e o endereço que funciona vivem separados. */
  var WHATSAPP = '5554991752662';
  var WHATSAPP_ESCRITO = '+55 (54) 99175-2662';

  function esc(t) {
    return String(t == null ? '' : t)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ── 1. A LINHA DO RODAPÉ ───────────────────────────────────────────────── */
  var rodape = document.querySelector('footer.rodape') || document.querySelector('.rodape');
  var propria = false;
  if (!rodape) {
    rodape = document.createElement('footer');
    rodape.className = 'rodape';
    propria = true;
    /* ONDE ELE NASCE, QUANDO A PÁGINA NÃO TEM UM (18/11/2026).
     *
     * «No bastidores produção é que não ficou […] Ele está escondido, parte dele está escondido
     * atrás do menu vertical à esquerda. Então eu só consigo ler «ponto com br», WhatsApp e o
     * número do WhatsApp.»
     *
     * A CAUSA É DE SÍTIO, e não de estilo. A página de trabalho tem a coluna do menu FIXA à
     * esquerda (248px) e o conteúdo dentro de `.corpo`, que é quem reserva esse espaço no
     * `padding-left`. Um rodapé pendurado no `body` começa em x=0 — debaixo da coluna. Na raiz do
     * Sistema Lastro não há coluna, e por isso lá ele sempre se leu bem.
     *
     * A correcção é entrar onde o conteúdo está: se a página tem `.corpo`, o rodapé é o ÚLTIMO
     * filho dele, e herda o mesmo recuo que a listagem. Não se inventa margem nem número mágico —
     * quem sabe onde o conteúdo começa é o contentor do conteúdo. Nas páginas sem `.corpo` nada
     * muda: continua a ser o último elemento do `body`, como sempre foi. */
    var corpo = document.querySelector('.corpo');
    (corpo || document.body || document.documentElement).appendChild(rodape);
  }
  var linha = document.createElement('p');
  linha.setAttribute('data-fale-conosco', 'sim');
  linha.innerHTML =
    '<button class="acao secundario pequena" id="btn-fale-conosco" type="button">Fale conosco</button>'
    + ' &middot; E-mail: <a href="mailto:' + EMAIL + '">' + EMAIL + '</a>'
    + ' &middot; WhatsApp: <a href="https://wa.me/' + WHATSAPP + '" target="_blank" rel="noopener">'
    + WHATSAPP_ESCRITO + '</a>';
  rodape.appendChild(linha);

  /* O RECADO DO ENVIO, AO LADO DO BOTÃO. O modal fecha-se depois de enviar — foi o
   * que ela pediu —, e sem esta linha o formulário desaparecia sem dizer nada a
   * quem o preencheu. `role="status"` é o que faz o leitor de ecrã anunciá-la. */
  var recado = document.createElement('p');
  recado.className = 'res ok';
  recado.setAttribute('role', 'status');
  recado.setAttribute('data-fale-recado', 'sim');
  recado.hidden = true;
  if (propria) rodape.appendChild(recado);
  else linha.parentNode.insertBefore(recado, linha.nextSibling);

  /* ── 2. A JANELA ────────────────────────────────────────────────────────── */
  var caixa = document.createElement('div');
  caixa.className = 'modal';
  caixa.id = 'modal-fale';
  caixa.hidden = true;
  /* O FORMULÁRIO — E NADA ALÉM DELE (09/12/2026).
   *
   * «Aquele texto é completamente desnecessário e proibido. É só o formulário.» A regra já estava
   * escrita, em IDENTIDADE-VISUAL §10: **um formulário não traz prosa** — dentro dele há rótulo,
   * campo e placeholder, e mais nada. O parágrafo que aqui vivia («Escreva aqui como quer falar
   * conosco.») saiu com os outros, e a prova confere-o pelo critério do documento: prosa é o
   * parágrafo sem `id`.
   *
   * AS TRÊS LISTAS SÓ EXISTEM NUMA PÁGINA DE ESCOLA. Na página pública do lastro o «Fale conosco»
   * não é um chamado — palavras dela: «Este não vai ter essa lista de chamado, porque afinal de
   * contas não é um chamado.» Ali a pessoa escreve, e é o texto que a leva até nós.
   */
  var campos = '';
  campos += '<p class="etapa-campo">'
    + '<label class="campo-rotulo" for="fale-nome">Seu nome</label>'
    + '<input id="fale-nome" autocomplete="name" placeholder="Nome e sobrenome">'
    + '</p>';
  campos += TEM_ESCOLA
    ? campoPreso('fale-escola', 'Nome da escola', ESCOLA.nome)
    : '<p class="etapa-campo">'
      + '<label class="campo-rotulo" for="fale-escola">Nome da escola</label>'
      + '<input id="fale-escola" autocomplete="organization" placeholder="A escola onde você trabalha">'
      + '</p>';
  campos += ESCOLA.email
    ? campoPreso('fale-email', 'E-mail de contato', ESCOLA.email)
    : '<p class="etapa-campo">'
      + '<label class="campo-rotulo" for="fale-email">Seu e-mail</label>'
      + '<input type="email" id="fale-email" autocomplete="email" placeholder="voce@exemplo.com.br">'
      + '</p>';
  /* O TELEFONE NÃO É `type="tel"`: a folha desenha os campos por TIPO, e `tel` nunca esteve na
   * lista — o campo saía com o desenho cru do navegador no meio de uma janela desenhada, e ela
   * viu-o e chamou-lhe «muito feio, destoante». A convenção da casa é `inputmode="tel"` num campo
   * de texto: teclado numérico no celular, campo da folha no ecrã. */
  campos += ESCOLA.telefone
    ? campoPreso('fale-telefone', 'Telefone (WhatsApp)', ESCOLA.telefone)
    : '<p class="etapa-campo">'
      + '<label class="campo-rotulo" for="fale-telefone">Seu telefone (WhatsApp)</label>'
      + '<input id="fale-telefone" autocomplete="off" inputmode="tel" placeholder="(51) 99999-0000">'
      + '</p>';
  if (TEM_ESCOLA) {
    campos += lista('fale-tipo', 'O que você quer falar conosco', TIPOS, false);
    campos += lista('fale-onde', 'Onde aconteceu', ONDE, true);
    campos += lista('fale-oque', 'O que você viu na tela', O_QUE, false);
    /* O DESTINO DO LINK — ESCONDIDO, E SÓ PARA UM TIPO (10/12/2026).
     *
     * «Quando a opção for a de gerar um link de acesso, ali a gente abre um formulário que fica
     * escondido. Só vai aparecer nesses casos. Não são os dados que já vêm que são da escola […]
     * São os de quem pediu.»
     *
     * PORQUE É QUE ESTES TRÊS CAMPOS EXISTEM, e os de cima não bastam: os de cima são de QUEM
     * ESCREVE — a direção, o professor, a secretária. Estes são de QUEM VAI USAR o aparelho, que
     * pode ser outra pessoa por completo («digamos que a dona Maria pediu»). É ela que abre o
     * «Fale conosco» e escreve o e-mail e o WhatsApp da dona Maria, porque é para lá que o link vai.
     *
     * O `hidden` é o estado de nascença, e quem o levanta é o `sincronizarComOTipo` — o mesmo
     * sítio que já bloqueia o «onde» para este tipo. Um segundo lugar a decidir o mesmo seria o
     * segundo a divergir. */
    campos += '<div id="fale-destino" hidden>'
      /* OS TRÊS SÃO DE QUEM **SOLICITA** (10/12/2026) — a correcção é dela, e é semântica:
       * «na verdade não é quem vai usar o aparelho, é quem solicita o acesso». Quem preenche é a
       * secretaria, e o nome que ela escreve é o dela — o link vai para o e-mail e o WhatsApp que
       * ela indicar, que podem ser os do solicitante ou os de quem vai abrir. O rótulo diz o que a
       * pessoa É no pedido, e não o que ela fará com o aparelho. */
      + '<p class="etapa-campo largo">'
      + '<label class="campo-rotulo" for="fale-destino-nome">Nome do solicitante</label>'
      + '<input id="fale-destino-nome" autocomplete="off" placeholder="o nome completo de quem pede o acesso">'
      + '</p>'
      + '<p class="etapa-campo">'
      + '<label class="campo-rotulo" for="fale-destino-email">E-mail do solicitante</label>'
      + '<input id="fale-destino-email" autocomplete="off" inputmode="email" placeholder="nome@exemplo.com">'
      + '</p>'
      + '<p class="etapa-campo">'
      + '<label class="campo-rotulo" for="fale-destino-telefone">WhatsApp do solicitante</label>'
      + '<input id="fale-destino-telefone" autocomplete="off" inputmode="tel" placeholder="(51) 99999-0000">'
      + '</p>'
      /* ── A ALUNA (10/12/2026) ────────────────────────────────────────────────────────────────
       *
       * «Tem que ancorar em Aluna. […] E ali o CPF da aluna você vai fazer uma lista. […] o campo
       * CPF vai funcionar como se fosse um filtro que, na medida em que se escreve o nome ou o CPF,
       * ele vai aparecendo em uma lista […] o nome, um espaço, um tracinho, um espaço e o CPF [e o
       * telefone].»
       *
       * O CAMPO É UM FILTRO, E NÃO UMA DIGITAÇÃO. Quem está na secretaria sabe o NOME da aluna — o
       * apelido com que ela é chamada — e não o CPF, que é um número interno: obrigá-la a digitá-lo
       * seria pedir-lhe a chave em vez do nome. A lista chega de
       * `GET /api/bastidores/alunas-para-o-link` quando a janela abre, com o CPF **mascarado**
       * (três dígitos de cada ponta) e o telefone, e é filtrada no navegador a cada tecla: um
       * pedido por letra seria uma leitura do KV por tecla, e a lista de uma escola cabe numa.
       *
       * UM `<datalist>` NÃO SERVIRIA. Ele mostra uma cadeia por opção e casa só pelo `value`; o que
       * se quer mostrar é «Vavá — 461.***.***-005 — (53) 99999-0000», e o que se quer guardar é o
       * `id`. Por isso é uma lista desenhada — um `<div>` com uma `<p>` por sugestão, e o botão
       * `.acao` dentro dela —, com o `<input>` a continuar a ser um campo da folha.
       *
       * SEM A LISTA NÃO SE PEDE O CPF ÀS CEGAS: quando a leitura não abre (fora do Estúdio não há
       * bilhete), a janela diz porquê e aponta a secretaria. O que NÃO se faz é mostrar um campo que
       * finge filtrar e não filtra nada. */
      + '<p class="etapa-campo largo">'
      + '<label class="campo-rotulo" for="fale-destino-aluna">Aluna</label>'
      + '<input id="fale-destino-aluna" autocomplete="off" '
      + 'placeholder="escreva o nome ou parte do CPF">'
      + '</p>'
      + '<p class="etapa-campo largo" id="fale-destino-aluna-nota" hidden></p>'
      /* UM `<div>`, E NÃO UM `<ul>`. Cada sugestão é um `<p>` com o botão da folha dentro, e um
       * `<p>` dentro de um `<ul>` é marcação inválida: o navegador TIRA-O da lista e põe-no a
       * seguir — a lista ficaria vazia e as sugestões apareceriam soltas. O `jsdom` tolera-o, o
       * navegador não, e é por isso que este `<div>` não é um detalhe de estilo. */
      + '<div id="fale-lista" hidden></div>'
      + '<input type="hidden" id="fale-destino-aluna-id">'
      + '</div>';
  }
  campos += '<p class="etapa-campo largo">'
    + '<label class="campo-rotulo" for="fale-mensagem">O que aconteceu</label>'
    + '<textarea id="fale-mensagem" rows="4"'
    + ' placeholder="Escreva com as suas palavras — o suficiente para se entender o que aconteceu."></textarea>'
    + '</p>'
    + '<p class="etapa-campo largo res" id="fale-res"></p>';

  caixa.innerHTML =
    '<div class="modal-fundo" data-fechar-fale></div>'
    + '<div class="modal-caixa modal-largo" role="dialog" aria-modal="true" aria-labelledby="fale-titulo">'
    + '  <div class="modal-cab">'
    + '    <h2 id="fale-titulo">Fale conosco</h2>'
    + '    <button class="modal-x" id="btn-fechar-fale" type="button" aria-label="Fechar">&times;</button>'
    + '  </div>'
    + '  <form class="form" id="form-fale" novalidate>'
    + '    <div class="etapa-campos">'
    + campos
    + '    </div>'
    + '    <div class="modal-acoes">'
    + '      <button class="acao" id="fale-enviar" type="submit">Enviar por e-mail</button>'
    + '    </div>'
    + '  </form>'
    + '</div>';
  (document.body || document.documentElement).appendChild(caixa);

  var res = document.getElementById('fale-res');
  var botaoEnviar = document.getElementById('fale-enviar');

  function valor(id) {
    var e = document.getElementById(id);
    return e ? String(e.value || '').trim() : '';
  }
  function dizer(estado, texto) {
    if (!res) return;
    res.className = 'etapa-campo largo res' + (estado ? ' ' + estado : '');
    res.textContent = texto;
    if (texto && res.scrollIntoView) res.scrollIntoView({ block: 'nearest' });
  }
  function abrir() {
    caixa.hidden = false;
    /* AO REABRIR, O ESTADO DO TIPO É RECALCULADO. A janela guarda o que se escreveu da vez anterior
     * (o `reset` só acontece no envio com sucesso); sem esta linha, um «liberar mais um aparelho»
     * deixaria o «onde» bloqueado na abertura seguinte, mesmo com outro tipo escolhido. */
    sincronizarComOTipo();
    dizer('', '');
    recado.hidden = true;
    var primeiro = document.getElementById('fale-nome');
    if (primeiro) primeiro.focus();
  }
  function fechar() {
    caixa.hidden = true;
  }

  /* AS CINCO RESPOSTAS SÃO OBRIGATÓRIAS — «obrigatoriamente tem que saber os nomes, o
   * e-mail e o telefone e mensagem para poder enviar». A ordem das perguntas é a
   * ordem das mensagens, e a validação de verdade é a do servidor (a mesma regra,
   * uma vez só): aqui evita-se a viagem de ida e volta e diz-se o que falta. */
  /* ── A LISTA DE ALUNAS DO PEDIDO DE APARELHO (10/12/2026) ──────────────────────────────────
   *
   * «o campo CPF vai funcionar como se fosse um filtro que, na medida em que se escreve o nome ou o
   * CPF, ele vai aparecendo em uma lista […] o nome, um espaço, um tracinho, um espaço e o CPF [e o
   * telefone].»
   *
   * A LISTA CHEGA UMA VEZ, quando o bloco abre, e é filtrada no navegador. Um pedido por tecla seria
   * uma leitura do KV por letra digitada — e a lista de uma escola cabe numa resposta só.
   *
   * O QUE VIAJA: o `id` (é ele que o pedido leva, e não o CPF), o apelido, o CPF **mascarado** e o
   * telefone. O CPF inteiro não sai do servidor, e não é o pedido que o leva.
   *
   * SEM BILHETE NÃO HÁ LISTA, e diz-se porquê. A rota pede o da direção — a resposta nomeia as
   * alunas da escola, e uma leitura que nomeia alguém não é aberta (a regra do `0b`, 10/12). Fora do
   * Estúdio a janela diz que o pedido é da secretaria, em vez de mostrar um campo que finge filtrar
   * e não filtra nada. */
  var ALUNAS_DO_LINK = null;   /* null = ainda não se tentou; [] = tentou e não há */
  var A_PEDIR_ALUNAS = false;
  /* A FRASE É DA JANELA, E NÃO DO SERVIDOR, e a razão foi medida no ar: quem recusa primeiro é o
   * portão das leituras (`0b`), com a frase genérica «entre no Estúdio». Ela está certa e não diz o
   * que a pessoa precisa de fazer. O servidor pode dizer outra coisa qualquer — um 401, um 503, um
   * erro de rede — e em todos os casos o que se lê aqui é o que resolve o problema de quem está ao
   * balcão: o pedido é da secretaria. */
  var NOTA_SEM_LISTA = 'a lista de alunas só abre dentro do Estúdio — este pedido é feito pela '
    + 'secretaria da escola.';

  /* A FORMA DE COMPARAR — sem acentos, sem maiúsculas, e sem pontuação no CPF e no telefone. É a
   * mesma ideia do `normalizar` do importador de CSV, e serve para «vava» encontrar «Vavá». */
  function achatar(t) {
    return String(t == null ? '' : t)
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/\s+/g, ' ').trim();
  }

  function rotuloDaAluna(a) {
    /* «nome, espaço, tracinho, espaço, CPF — e o telefone quando há». O traço entre o nome e o CPF é
     * dela; o segundo traço separa o que distingue, e desaparece quando não há o que distinguir:
     * uma linha com dois traços seguidos («Vavá — 461.***.***-005 — ») parece um dado em falta por
     * erro do sistema, e é só uma aluna que ainda não tem número. */
    var partes = [String(a.apelido || '').trim(), String(a.cpfMascarado || '').trim()];
    var telefone = String(a.telefone || '').trim();
    if (telefone) partes.push(telefone);
    return partes.filter(Boolean).join(' — ');
  }

  function mostrarNotaDaLista(texto) {
    var nota = document.getElementById('fale-destino-aluna-nota');
    if (!nota) return;
    nota.textContent = texto || '';
    nota.hidden = !texto;
  }

  function pedirAsAlunas() {
    if (ALUNAS_DO_LINK !== null || A_PEDIR_ALUNAS) return;
    A_PEDIR_ALUNAS = true;
    /* O BILHETE VIVE NA SESSÃO DO ESTÚDIO (`producao:token`, escrito pelo `abrirSessao`). Lido no
     * `try` porque o modo privado de alguns navegadores lança ao tocar no `sessionStorage` — e uma
     * janela que não abre por causa disso seria pior do que uma janela sem lista. */
    var bilhete = '';
    try { bilhete = String(sessionStorage.getItem('producao:token') || ''); } catch (e) { bilhete = ''; }
    var cabecalhos = {};
    if (bilhete) cabecalhos['x-lastro-token'] = bilhete;
    fetch(RAIZ_DO_PEDIDO + '/api/bastidores/alunas-para-o-link', { headers: cabecalhos })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        A_PEDIR_ALUNAS = false;
        if (!d || !d.ok) { ALUNAS_DO_LINK = []; mostrarNotaDaLista(NOTA_SEM_LISTA); return; }
        ALUNAS_DO_LINK = Array.isArray(d.alunas) ? d.alunas : [];
        filtrarAsAlunas();
      })
      .catch(function () { A_PEDIR_ALUNAS = false; ALUNAS_DO_LINK = []; mostrarNotaDaLista(NOTA_SEM_LISTA); });
  }

  /* O FILTRO. Casa pelo NOME, pelo CPF (os dígitos que se veem, e o que se escrever a mais é
   * ignorado) e pelo telefone — porque quem atende ao telefone tem o número à frente, e não o CPF. */
  function filtrarAsAlunas() {
    var campo = document.getElementById('fale-destino-aluna');
    var lista = document.getElementById('fale-lista');
    if (!campo || !lista) return;
    var consulta = achatar(campo.value);
    var digitos = String(campo.value == null ? '' : campo.value).replace(/\D/g, '');
    lista.innerHTML = '';
    if (!consulta) { lista.hidden = true; return; }
    var achadas = (ALUNAS_DO_LINK || []).filter(function (a) {
      if (achatar(a.apelido).indexOf(consulta) !== -1) return true;
      if (!digitos) return false;
      var doCpf = String(a.cpfMascarado || '').replace(/\D/g, '');
      var doFone = String(a.telefone || '').replace(/\D/g, '');
      return doCpf.indexOf(digitos) !== -1 || doFone.indexOf(digitos) !== -1;
    });
    var TECTO = 8;
    if (!achadas.length) {
      mostrarNotaDaLista(consulta && ALUNAS_DO_LINK && ALUNAS_DO_LINK.length
        ? 'nenhuma aluna desta escola com esse nome ou número.' : '');
      lista.hidden = true;
      return;
    }
    mostrarNotaDaLista(achadas.length > TECTO
      ? 'a mostrar ' + TECTO + ' de ' + achadas.length + ' — escreva mais para afinar.' : '');
    achadas.slice(0, TECTO).forEach(function (a) {
      /* UMA `<p>` POR SUGESTÃO, e o botão é o da folha. Não se inventou peça nenhuma para esta
       * lista: um botão `.acao` dentro de um bloco por linha É a lista de opções desta casa, e um
       * `<ul>` traria as marcas e o recuo do navegador que ninguém desenhou. */
      var linha = document.createElement('p');
      linha.className = 'etapa-campo largo';
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'acao secundario pequena';
      b.textContent = rotuloDaAluna(a);
      b.addEventListener('click', function () { escolherAluna(a); });
      linha.appendChild(b);
      lista.appendChild(linha);
    });
    lista.hidden = false;
  }

  function escolherAluna(a) {
    var campo = document.getElementById('fale-destino-aluna');
    var id = document.getElementById('fale-destino-aluna-id');
    var lista = document.getElementById('fale-lista');
    if (campo) campo.value = rotuloDaAluna(a);
    if (id) id.value = String(a.id || '');
    if (lista) { lista.innerHTML = ''; lista.hidden = true; }
    mostrarNotaDaLista('');
  }

  /**
   * O ESTADO QUE O TIPO IMPÕE — chamado quando o tipo muda e quando a janela abre.
   *
   * O «onde» fica BLOQUEADO e vazio (um select bloqueado não se submete, e o valor é limpo para não
   * seguir por um `form` que alguém desbloqueie a meio). O «o que» passa a «É um pedido meu» — e
   * fica escolhido, não apenas sugerido: quem escolheu «liberar mais um aparelho» já disse o que
   * quer, e deixá-lo marcar «a página não abre» seria aceitar uma contradição.
   *
   * AO VOLTAR ATRÁS, o «onde» é DESBLOQUEADO e o «o que» fica como está: apagar a escolha da pessoa
   * ao mudar de ideias seria perder o que ela já tinha dito. Se ela quiser, muda.
   */
  function sincronizarComOTipo() {
    var tipo = document.getElementById('fale-tipo');
    var onde = document.getElementById('fale-onde');
    var oQue = document.getElementById('fale-oque');
    var destino = document.getElementById('fale-destino');
    if (!tipo) return;
    var semOnde = tipo.value === TIPO_SEM_ONDE;
    /* O DESTINO DO LINK (10/12/2026) — o bloco aparece para o tipo do aparelho e desaparece para
     * os outros. OS CAMPOS SÃO LIMPOS AO SAIR: um bloco escondido com o e-mail da dona Maria lá
     * dentro seria um dado pessoal a viajar no próximo pedido sem ninguém o ter escrito de novo —
     * e, pior, a pessoa a pensar que o pedido de «erro no cadastro» levava aquele contacto. */
    if (destino) {
      destino.hidden = !semOnde;
      if (semOnde) pedirAsAlunas();
      if (!semOnde) {
        ['fale-destino-nome', 'fale-destino-email', 'fale-destino-telefone',
          'fale-destino-aluna', 'fale-destino-aluna-id'].forEach(function (id) {
          var c = document.getElementById(id);
          if (c) c.value = '';
        });
        var sobra = document.getElementById('fale-lista');
        if (sobra) { sobra.innerHTML = ''; sobra.hidden = true; }
        mostrarNotaDaLista('');
      }
    }
    if (onde) {
      onde.disabled = semOnde;
      if (semOnde) onde.value = '';
      /* O RÓTULO DIZ PORQUE ESTÁ BLOQUEADO, e não é prosa: é a etiqueta do próprio campo, que muda
       * de texto quando o campo muda de estado. Sem ela, um campo cinzento é um campo que parece
       * avariado. */
      var rotulo = document.querySelector('label[for="fale-onde"]');
      if (rotulo) rotulo.textContent = semOnde ? 'Onde aconteceu (não se aplica)' : 'Onde aconteceu';
    }
    if (oQue && semOnde) oQue.value = O_QUE_DO_PEDIDO;
  }

  function recolher() {
    var d = {
      nome: valor('fale-nome'),
      escola: valor('fale-escola'),
      email: valor('fale-email'),
      telefone: valor('fale-telefone'),
      mensagem: valor('fale-mensagem'),
    };
    /* AS TRÊS LISTAS SÓ VÃO NO CORPO QUANDO A PÁGINA AS TEM. O servidor distingue os dois mundos
     * pela PRESENÇA da chave (`'tipo' in corpo`), e não pelo valor — por isso elas têm de ser
     * enviadas mesmo vazias quando existem, e não podem ser enviadas de todo quando não existem. */
    var estruturado = TEM_ESCOLA && document.getElementById('fale-tipo');
    if (estruturado) {
      d.tipo = valor('fale-tipo');
      d.onde = valor('fale-onde');
      d.oQue = valor('fale-oque');
      /* O DESTINO SÓ VAI QUANDO O BLOCO ESTÁ À VISTA. Mandá-lo escondido seria escrever no registo
       * um contacto que ninguém confirmou; e o servidor recusa o tipo do aparelho sem ele, que é a
       * autoridade. */
      if (d.tipo === TIPO_SEM_ONDE) {
        d.destinoNome = valor('fale-destino-nome');
        d.destinoEmail = valor('fale-destino-email');
        d.destinoTelefone = valor('fale-destino-telefone');
        /* A ALUNA VAI PELO `id`, e não pelo CPF (10/12/2026). O CPF inteiro não existe no navegador
         * — a lista só traz o mascarado —, e mandá-lo de volta obrigaria a tela a tê-lo, que é
         * exactamente o que não se quer. O `id` é o que o seletor conhece, e o servidor confirma que
         * ele é de uma aluna activa desta escola. */
        d.destinoAlunaId = valor('fale-destino-aluna-id');
      }
    }

    var faltas = [
      [d.nome, 'o seu nome', 'fale-nome'],
      [d.escola, 'o nome da escola', 'fale-escola'],
      [d.email, 'o seu e-mail', 'fale-email'],
      [d.telefone, 'o seu telefone', 'fale-telefone'],
    ];
    if (estruturado) {
      /* SÓ O TIPO É OBRIGATÓRIO AQUI (10/12/2026). «Onde» e «o que» afinam a leitura do chamado, mas
       * não são a condição para ele existir — e ela topou com isso no teste: «eu não consigo enviar
       * por e-mail […] ele é desnecessário». Um chamado que não se pode mandar por falta de um dado
       * que ninguém tem é um chamado que não chega. */
      faltas.push([d.tipo, 'o tipo do chamado', 'fale-tipo']);
      /* O TEXTO É OPCIONAL — MENOS EM «OUTRA COISA». É a mesma regra do núcleo, e ela é dita aqui
       * só para a pessoa não descobrir a recusa depois de carregar em «Enviar». A autoridade
       * continua a ser o servidor: duas cópias de uma regra divergem, e a que manda é a de lá. */
      if (d.tipo === 'outra-coisa') faltas.push([d.mensagem, 'o que você precisa', 'fale-mensagem']);
      /* E OS TRÊS DO DESTINO, PELO MESMO MOTIVO: a recusa é do servidor, e diz-se aqui antes para a
       * pessoa não a descobrir depois de carregar em «Enviar». */
      if (d.tipo === TIPO_SEM_ONDE) {
        faltas.push([d.destinoNome, 'o nome de quem vai usar o aparelho', 'fale-destino-nome']);
        faltas.push([d.destinoEmail, 'o e-mail de quem vai usar o aparelho', 'fale-destino-email']);
        faltas.push([d.destinoTelefone, 'o WhatsApp de quem vai usar o aparelho', 'fale-destino-telefone']);
        faltas.push([d.destinoAlunaId, 'a aluna — escolha-a na lista', 'fale-destino-aluna']);
      }
    } else {
      faltas.push([d.mensagem, 'a sua mensagem', 'fale-mensagem']);
    }
    for (var i = 0; i < faltas.length; i++) {
      if (faltas[i][0]) continue;
      dizer('aviso', 'Falta ' + faltas[i][1] + ' — todos os campos são necessários para lhe respondermos.');
      var campo = document.getElementById(faltas[i][2]);
      if (campo) campo.focus();
      return null;
    }
    return d;
  }

  function enviar() {
    var d = recolher();
    if (!d) return;
    if (botaoEnviar) { botaoEnviar.disabled = true; botaoEnviar.textContent = 'A enviar…'; }
    dizer('', '');
    fetch(RAIZ_DO_PEDIDO + '/api/contato', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(d),
    })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (x) { return x || {}; })
      .catch(function () { return {}; })
      .then(function (x) {
        if (botaoEnviar) { botaoEnviar.disabled = false; botaoEnviar.textContent = 'Enviar por e-mail'; }
        /* OS DOIS DESFECHOS SÃO DIFERENTES, E A TELA NÃO OS CONFUNDE: o pedido ficar
         * registado do nosso lado e o aviso sair por e-mail são coisas distintas. A
         * janela só se fecha quando AS DUAS aconteceram — fechá-la sobre um aviso que
         * não saiu seria dizer «enviado» sobre uma mensagem que ninguém recebeu. */
        if (x.ok && x.enviado) {
          fechar();
          var form = document.getElementById('form-fale');
          if (form) form.reset();
          if (recado) {
            recado.className = 'res ok';
            recado.textContent = 'Mensagem enviada. Respondemos pelo e-mail ou pelo WhatsApp que você deixou.';
            recado.hidden = false;
          }
          return;
        }
        if (x.ok) {
          dizer('aviso', 'O seu pedido ficou registado, mas o aviso por e-mail não saiu'
            + (x.dica ? ' (' + x.dica + ')' : '')
            + '. Escreva para ' + EMAIL + ' — este texto está à sua frente para copiar.');
          return;
        }
        dizer('erro', (x && x.erro) ? String(x.erro) : 'Não foi possível enviar agora. Tente de novo, ou escreva para ' + EMAIL + '.');
      });
  }

  /* A LIGAÇÃO É DELEGADA NO DOCUMENTO: em algumas páginas o rodapé é escrito DEPOIS
   * deste script (a lista de escolas da raiz é injetada), e um `getElementById` no
   * momento em que isto corre ligaria o botão a nulo — o defeito que a prova de
   * 18/11/2026 apanhou, com o botão a dizer «Fale conosco» e a não abrir nada. */
  document.addEventListener('click', function (e) {
    var alvo = e.target;
    if (!alvo || !alvo.closest) return;
    if (alvo.closest('#btn-fale-conosco')) { abrir(); return; }
    if (alvo.closest('#btn-fechar-fale') || alvo.closest('[data-fechar-fale]')) fechar();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !caixa.hidden) fechar();
  });
  var form = document.getElementById('form-fale');
  if (form) form.addEventListener('submit', function (e) { e.preventDefault(); enviar(); });
  var seletorDoTipo = document.getElementById('fale-tipo');
  if (seletorDoTipo) {
    seletorDoTipo.addEventListener('change', sincronizarComOTipo);
    sincronizarComOTipo();
  }
  /* O CAMPO DA ALUNA É UM FILTRO, e o que se escreve nele MANDA NO QUE ESTÁ ESCOLHIDO: ao mexer no
   * texto, a escolha anterior deixa de valer — o `id` esvazia-se, e é o `id` que o pedido leva. Sem
   * isto, escrever por cima de «Vavá» e não escolher ninguém mandaria o pedido da Vavá com o nome de
   * outra aluna à vista, que é a pior espécie de engano: o visível e o gravado a não dizerem o
   * mesmo. */
  var campoDaAluna = document.getElementById('fale-destino-aluna');
  if (campoDaAluna) {
    campoDaAluna.addEventListener('input', function () {
      var id = document.getElementById('fale-destino-aluna-id');
      if (id) id.value = '';
      filtrarAsAlunas();
    });
    /* O `focus` volta a pedir, se a primeira tentativa falhou: a janela pode ter aberto quando a
     * sessão do Estúdio ainda estava a retomar-se, e um segundo toque no campo não deve ficar sem
     * lista para sempre. */
    campoDaAluna.addEventListener('focus', pedirAsAlunas);
  }
})();

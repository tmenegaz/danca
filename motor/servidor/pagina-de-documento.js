'use strict';

/**
 * pagina-de-documento.js — a CASCA de uma página de documento servida pelo Worker (11/12/2026).
 *
 * PORQUE EXISTE, e a frase é dela: «quando eu abro, eu tenho aqui um relatório completamente fora
 * do padrão […] Não tem as listagens, não tem os nichos.» O que faltava não era o conteúdo — era a
 * casca. As duas páginas (os relatórios do professor e a página da aluna) saíam pela
 * `paginaEstado`, que é a casca das telas de ESTADO («escola desabilitada», «configuração
 * incorrecta»): um cartão branco centrado, corpo em serifa, 34rem. Um relatório não é uma página de
 * estado — é um **documento**, e a casa tem uma forma só para isso:
 *
 *     <header class="doc">  →  <h1>, o subtítulo, a `.ficha` (as pílulas), a régua
 *     <main><div class="conteudo">  →  o corpo
 *
 * E a folha é a de verdade, por `<link>` para `/assets/style.css` — a mesma que as oito listas
 * usam. Não se declara nada aqui: uma página que redeclara o componente é o defeito que a checagem
 * «Forma» existe para apanhar, e estas duas páginas passaram a ser medidas por ela.
 *
 * O QUE NÃO ENTRA NA CASCA, de propósito:
 *
 *   · **o menu não é obrigatório.** A página do professor vive dentro da Área do Professor e leva a
 *     barra; a do aluno é um link que a família recebe, e mostrar-lhe «Bastidores» e «Área do
 *     Professor» seria abrir-lhe a planta da casa. `nav` vazio é a resposta certa — e o `nav.js`
 *     não desenha nada quando não há barra (medido: zero erros, zero pedidos).
 *   · **a casca não decide conteúdo.** O que vai dentro do `.conteudo` é de quem chama.
 */

const { esc } = require('./estado-html.js');

/* O anti-flash DO MODO, o mesmo das oito listas: aplica a noite antes de a página pintar. Sem ele,
 * quem escolheu a noite vê um flash claro em cada abertura — e numa página que a família abre do
 * telemóvel, no meio da rua, esse flash lê-se como um erro. */
const ANTI_FLASH = '/* Anti-flash: aplica o modo ANTES de a página pintar. */\n'
  + "try{if(!document.documentElement.hasAttribute('data-modo-fonte')&&localStorage.getItem("
  + "'ciclo-modo')==='noturna')document.documentElement.setAttribute('data-modo','noturna');}catch(e){}";

/**
 * O mecanismo das abas — o MESMO contrato da casa (`role="tab"` + `aria-selected` + o painel
 * `hidden`), e o mínimo de script que o cumpre.
 *
 * ELE TAMBÉM RESPONDE AO TECLADO, e isso não é enfeite: a barra de espaço num `<button>` já
 * acciona; o que faltava era **andar entre abas com as setas**, que é o que a norma pede de uma
 * `tablist`. Só a aba selecionada está no `tabindex` (o resto em -1), como manda o padrão.
 */
const SCRIPT_DAS_ABAS = `(function () {
  var tiras = [].slice.call(document.querySelectorAll('[data-abas]'));
  if (!tiras.length) return;

  function abasDe(tira) {
    return [].slice.call(tira.querySelectorAll('.aba'));
  }

  function abrir(tira, alvo) {
    abasDe(tira).forEach(function (b) {
      var dentro = b === alvo;
      b.setAttribute('aria-selected', dentro ? 'true' : 'false');
      b.setAttribute('tabindex', dentro ? '0' : '-1');
      var p = document.getElementById(b.getAttribute('aria-controls'));
      if (!p) return;
      if (dentro) { p.removeAttribute('hidden'); } else { p.setAttribute('hidden', ''); }
    });
  }

  tiras.forEach(function (tira) {
    var abas = abasDe(tira);
    if (!abas.length) return;
    abas.forEach(function (b) {
      b.addEventListener('click', function () { abrir(tira, b); });
      b.addEventListener('keydown', function (ev) {
        var i = abas.indexOf(b);
        var alvo = null;
        if (ev.key === 'ArrowRight') alvo = abas[(i + 1) % abas.length];
        if (ev.key === 'ArrowLeft') alvo = abas[(i - 1 + abas.length) % abas.length];
        if (ev.key === 'Home') alvo = abas[0];
        if (ev.key === 'End') alvo = abas[abas.length - 1];
        if (!alvo) return;
        ev.preventDefault();
        abrir(tira, alvo);
        alvo.focus();
      });
    });
  });
})();`;

/**
 * A PÁGINA INTEIRA.
 *
 *   titulo    — vai no `<h1>`, e é o do documento (não o do sistema);
 *   subtitulo — a linha do contexto: o ciclo, a escola, a turma, o período;
 *   ficha     — a fileira de pílulas do `header.doc` (HTML já escapado por quem chama);
 *   corpo     — o que vai dentro do `.conteudo`;
 *   nav       — a barra (HTML), ou vazio para as páginas que não a levam;
 *   scripts   — os scripts da página, depois do `nav.js`;
 *   noindex   — `true` nas páginas que são de alguém.
 */
function paginaDeDocumento({ titulo, subtitulo = '', ficha = '', corpo = '', nav = '',
  rodape = '', scripts = [], noindex = false }) {
  const t = esc(titulo || '');
  /* SEM BARRA, A ALTURA DA BARRA É ZERO — e isto foi MEDIDO, não suposto (11/12/2026).
   *
   * O `nav.js` publica `--header-height` a partir da altura real da barra, mas **sai antes** quando
   * a página não tem barra (`if (!navbar) return`). O valor ficava no padrão da folha, **120px**, e
   * a página que não tem barra pagava-o duas vezes: 120px de `padding-top` no `body` (espaço morto
   * no alto) e — pior — o título preso a `top: 120px`, com o conteúdo a passar VISÍVEL por baixo
   * dessa faixa vazia. Foi exactamente o que ela viu na página da aluna: «rolo, fica só Mari um
   * pouco abaixo do topo e eu consigo ver o que tá rolando por trás dela».
   *
   * Quem sabe que não há barra é esta casca — ela é que a emite. Dizer o zero aqui é a única
   * informação que o `nav.js` não tem como publicar, e é um número, não uma regra de desenho: a
   * folha continua a mandar em tudo o que se pinta. */
  const semBarra = nav ? '' : ' style="--header-height:0px"';
  return `<!DOCTYPE html>
<html lang="pt-BR"${semBarra}>
<head>
<meta charset="utf-8">
<link rel="icon" type="image/svg+xml" href="/assets/favicon.svg">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${t} · Sistema Lastro</title>
${noindex ? '<meta name="robots" content="noindex, nofollow">' : ''}
<link rel="stylesheet" href="/assets/style.css">
<script>${ANTI_FLASH}</script>
</head>
<body id="top">

${nav || ''}

<header class="doc">
  <h1>${t}</h1>
  ${subtitulo ? `<p class="subtitulo">${subtitulo}</p>` : ''}
  ${ficha || ''}
</header>

<main>
<div class="conteudo">
${corpo || ''}
</div>
${rodape ? `<div class="conteudo"><p class="aviso">${rodape}</p></div>` : ''}
</main>

<a class="topo" href="#top" title="Voltar ao topo">&#8593;</a>

<script src="/assets/nav.js"></script>
${scripts.filter(Boolean).map((s) => '<script>' + s + '</script>').join('\n')}

</body>
</html>
`;
}

module.exports = { paginaDeDocumento, SCRIPT_DAS_ABAS, ANTI_FLASH, esc };

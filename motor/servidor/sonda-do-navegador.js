'use strict';

/*
 * sonda-do-navegador.js — o instrumento que mede o que o navegador EMBUTIDO do WhatsApp guarda.
 *
 * ── A PERGUNTA, E PORQUE É QUE ELA DECIDE O DESENHO DA PÁGINA DO ALUNO ────────────────────────
 *
 * O link do aluno vai chegar por WhatsApp, e vai ser aberto pelo navegador de DENTRO do WhatsApp —
 * não pelo Safari, não pelo Chrome. A pergunta é uma só: **esse navegador guarda cookie entre uma
 * abertura e a seguinte?** Da resposta saem dois desenhos diferentes:
 *
 *   · guarda  → o dispositivo pode ser reconhecido, e o código de seis dígitos pede-se UMA vez por
 *               dispositivo (é o que a §10.7 do PLANO-DOS-RELATORIOS.md desenha);
 *   · não guarda → o código pede-se SEMPRE, e a lista dos quatro dispositivos precisa de outra
 *               âncora, porque não há onde escrever «este já foi autorizado».
 *
 * O que NÃO se faz é responder por raciocínio. «O WhatsApp usa Custom Tabs no Android e
 * SFSafariViewController no iOS» é uma frase de documentação de terceiros, envelhece sem avisar, e
 * as duas plataformas mudaram de comportamento mais de uma vez. A regra da casa é a de sempre: o
 * que se afirma tem de ter sido medido, e o sítio de medir é o telemóvel dela, não um blogue.
 *
 * ── COMO SE MEDE, E PORQUE É QUE SÃO TRÊS PASSAGENS ──────────────────────────────────────────
 *
 * Uma passagem não distingue «guardou» de «guardou porque a página nunca saiu da memória». São
 * precisas três, e cada uma responde a uma coisa diferente:
 *
 *   1. **abrir pelo chat do WhatsApp** — estabelece. A página lê os três armazéns (vazios, na
 *      primeira vez), gera um identificador e escreve-o nos três.
 *   2. **tocar no link outra vez, sem fechar o WhatsApp** — mede o que sobrevive a uma navegação.
 *      Aqui o `sessionStorage` também responde, e é por isso que esta passagem existe: sem ela, um
 *      `sessionStorage` que funciona passaria por «nada persiste».
 *   3. **fechar o WhatsApp de vez (deslizar para fora), reabrir, tocar no link** — é a única que
 *      responde à pergunta que interessa. O que aparecer aqui é o que sobrevive ao app ser morto.
 *
 * O instrumento não pede a ela que interprete nada: ele mostra o que encontrou, diz qual é o passo
 * seguinte, e manda cada passagem para o servidor. Quem lê é quem escreveu isto, e lê do KV.
 *
 * ── O QUE ELE NÃO GUARDA, E É DE PROPÓSITO ──────────────────────────────────────────────────
 *
 * · o **valor** dos cookies que não são os da sonda — só os NOMES, para se saber se o pedido os
 *   levou (um cookie que o JavaScript vê e o pedido não leva é um cookie inútil para o servidor);
 * · o **endereço IP** — guarda-se o país, o `colo` e o ASN da Cloudflare, que distinguem «mesma
 *   rede» de «outra rede» sem escrever em sítio nenhum um endereço de pessoa;
 * · nada de conteúdo pedagógico: esta rota não toca no acervo, nem no KV da escola.
 *
 * ── PORQUE É QUE ISTO VIVE NO WORKER DO PRODUTO E É TEMPORÁRIO ──────────────────────────────
 *
 * Podia ser uma página em qualquer sítio. É aqui por duas razões: é o HOST onde a página do aluno
 * vai viver (medir noutro domínio mediria outro domínio, e o que se quer saber é o comportamento
 * neste), e a folha de estilo que ela já conhece chega por `/assets/style.css` sem se copiar nada.
 *
 * Em troca, paga-se um preço declarado: **uma rota a mais num Worker de produção**. Por isso ela é
 * fechada duas vezes — só responde quando `AMBIENTE` é `leaf` (e o promotor reescreve o `AMBIENTE`
 * em cada casa, portanto a rota não viaja), e há-de ser APAGADA quando a medição fechar. A data e
 * o motivo ficam no `REGISTRO-2026.md`; a rota não fica a viver para sempre por inércia.
 */

const CHAVE = 'sonda-do-navegador/registos';

/** O tecto da lista. Uma sonda esquecida não pode crescer sem fim num KV que é do produto. */
const LIMITE = 80;

/**
 * A SONDA SÓ EXISTE NA LEAF.
 *
 * `AMBIENTE` é reescrito pelo promotor em cada casa (`leaf` → `beta` → `prod`), e é por isso que
 * esta linha é a trava inteira: a rota nasce fechada em todo o lado menos onde se mede.
 */
function ativa(env) {
  return String((env && env.AMBIENTE) || '').trim().toLowerCase() === 'leaf';
}

/** Um texto curto e limpo, ou `null`. O corte existe para o KV não receber o que não se lê. */
function texto(valor, limite) {
  if (valor == null) return null;
  const t = String(valor).trim();
  if (!t) return null;
  return t.length > limite ? t.slice(0, limite) : t;
}

/**
 * Os NOMES dos cookies do pedido — nunca os valores.
 *
 * Esta é a metade que o JavaScript não consegue responder: `document.cookie` mostra o que a página
 * vê, e é possível um cookie existir para o script e não viajar no pedido (`SameSite`, `Path`,
 * `Secure`). Quem diz se o servidor pode reconhecer o dispositivo é este cabeçalho.
 */
function nomesDeCookie(cabecalho) {
  if (!cabecalho) return [];
  return String(cabecalho)
    .split(';')
    .map((par) => par.split('=')[0].trim())
    .filter(Boolean)
    .slice(0, 40);
}

/** A rede sem o endereço: país, `colo` e ASN distinguem «mesma rede» de «outra rede». */
function redeDe(request) {
  const cf = request && request.cf;
  if (!cf) return null;
  return {
    pais: texto(cf.country, 8),
    colo: texto(cf.colo, 8),
    asn: cf.asn == null ? null : Number(cf.asn),
  };
}

function json(corpo, status) {
  return new Response(JSON.stringify(corpo), {
    status: status || 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store, max-age=0',
    },
  });
}

/**
 * A PÁGINA.
 *
 * `prefixo` é o segmento da escola (`/breu`) quando ela vem no caminho. O `fetch` da sonda é
 * escrito com ele à frente porque esta rota responde ANTES de a reescrita da árvore correr — um
 * caminho absoluto sem o prefixo sairia do shard ao primeiro pedido, que é a família de defeito
 * que o `comPrefixoDosCaminhos` já pagou uma vez (ver `producao.js`).
 */
function paginaDaSonda(prefixo) {
  const url = String(prefixo || '') + '/api/sonda-do-navegador';
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Sonda do navegador — Sistema Lastro</title>
<link rel="stylesheet" href="/assets/style.css">
<style>
  /* Só geometria: nada aqui declara cor nem componente. A folha é a de sempre. */
  main { max-width: 34rem; margin: 0 auto; padding: 0 1rem 2rem; }
  th, td { text-align: left; }
</style>
</head>
<body>
<main>
  <h1 class="etapa-titulo">Sonda do navegador</h1>

  <p class="aviso">Esta página mede o que este navegador guarda. Ela não pede, não mostra e não
  guarda dado de ninguém — e é temporária: sai do ar quando a medição fechar.</p>

  <p id="estado">a medir…</p>

  <div id="resultado"></div>

  <p id="proximo" class="aviso"></p>

  <button class="acao" id="limpar" type="button">Recomeçar a sonda</button>
</main>

<script>
(function () {
  /* O NOME CURTO É DE PROPÓSITO: é o que ela vai ver na lista de cookies, se um dia lá for. */
  var NOME_COOKIE = 'lastro_sonda';
  var NOME_CHAVE = 'lastro-sonda';
  var CHAVE_ABERTURAS = 'lastro-sonda-aberturas';

  function tentar(fn) { try { return fn(); } catch (e) { return null; } }

  /* SEM EXPRESSÃO REGULAR, e é de propósito: dentro do modelo da página uma regex escrita como
     texto custa uma dúzia de barras invertidas, e uma barra a menos não falha alto — falha a
     encontrar o cookie, que é exactamente o que a sonda está a medir. Partir por ';' não tem
     como enganar-se. */
  function doCookie() {
    var pares = document.cookie ? document.cookie.split(';') : [];
    for (var i = 0; i < pares.length; i++) {
      var par = pares[i].replace(/^\s+/, '');
      if (par.indexOf(NOME_COOKIE + '=') === 0) {
        return decodeURIComponent(par.slice(NOME_COOKIE.length + 1));
      }
    }
    return null;
  }

  /* A ABERTURA CONTA-SE, NÃO SE ADIVINHA — e conta-se ANTES das escritas, senão o contador lê o
     valor que a própria abertura acabou de escrever e diz sempre 1. O contador vive no
     'localStorage'; se ele próprio não sobreviver, a abertura é a 1, que é a verdade — nada mais
     sobreviveu. */
  var aberturas = 1;
  tentar(function () {
    var n = parseInt(localStorage.getItem(CHAVE_ABERTURAS) || '0', 10);
    aberturas = (isFinite(n) && n > 0 ? n : 0) + 1;
  });

  /* LÊ-SE ANTES DE ESCREVER. É a leitura que mede; a escrita só prepara a passagem seguinte. */
  var achado = {
    cookie: tentar(doCookie),
    local: tentar(function () { return localStorage.getItem(NOME_CHAVE); }),
    session: tentar(function () { return sessionStorage.getItem(NOME_CHAVE); })
  };

  var id;
  try {
    id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
      : 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  } catch (e) {
    id = 'id-' + Date.now().toString(36);
  }

  /* UM ANO, com o caminho na raiz: se a política do navegador recusar a escrita, 'document.cookie'
     continua vazio a seguir — e é isso que a abertura seguinte vai mostrar. Não se força nada. */
  tentar(function () {
    document.cookie = NOME_COOKIE + '=' + id + '; Path=/; Max-Age=31536000; SameSite=Lax';
  });
  tentar(function () { localStorage.setItem(NOME_CHAVE, id); });
  tentar(function () { sessionStorage.setItem(NOME_CHAVE, id); });
  tentar(function () { localStorage.setItem(CHAVE_ABERTURAS, String(aberturas)); });

  /* O COOKIE FOI ACEITE? Reler é a única resposta honesta: a escrita não devolve erro. */
  var gravado = { cookie: tentar(doCookie), local: tentar(function () { return localStorage.getItem(NOME_CHAVE); }),
                  session: tentar(function () { return sessionStorage.getItem(NOME_CHAVE); }) };

  /* ══════════════════════════════════════════════════════════════════════════════════════════════
   * O VEREDICTO, EM DUAS PALAVRAS — e esta metade do ficheiro foi REESCRITA a 09/12/2026, depois
   * de a primeira versão a ter feito ler o contrário do que se mediu.
   *
   * O QUE ACONTECEU, porque é a lição toda. A primeira versão mostrava uma tabela com «encontrado»
   * e «vazio», e classificava a abertura por CONTAGEM (0 achados → passagem 1; 3 → passagem 2;
   * qualquer outro → passagem 3). No WhatsApp do Android o 'sessionStorage' morre a cada abertura,
   * portanto a segunda abertura trazia 2 achados e a página ANUNCIAVA «Passagem 3». Ela leu
   * «vazio» na coluna do sessionStorage e concluiu «deu tudo vazio» — quando a linha que importa
   * dizia que o cookie e o 'localStorage' tinham sobrevivido. O instrumento mediu bem e
   * comunicou mal, e um instrumento que se lê ao contrário é pior do que nenhum.
   *
   * As três correcções, e cada uma fecha uma das formas de errar a leitura:
   *   1. o veredicto é uma PALAVRA — «GUARDOU» ou «NÃO GUARDOU» —, e não uma tabela a interpretar;
   *   2. o que não é preciso para a resposta (o 'sessionStorage') fica em segundo plano;
   *   3. não se fala em «passagem 2» nem em «passagem 3»: conta-se a ABERTURA, e diz-se que o que
   *      interessa é ela continuar a dizer «GUARDOU» depois de o WhatsApp ser fechado.
   * ══════════════════════════════════════════════════════════════════════════════════════════════ */

  /* O QUE GUARDOU. O cookie e o 'localStorage' respondem à pergunta; o 'sessionStorage' não, porque
     morre a cada abertura — e é por isso que ele deixou de mandar no veredicto. */
  var guardou = Boolean(achado.cookie || achado.local);

  var linhas = [
    ['Cookie', achado.cookie],
    ['localStorage', achado.local],
    ['sessionStorage', achado.session]
  ];

  var html = '<p class="fatos"><span>' + (guardou ? 'GUARDOU' : 'NÃO GUARDOU') + '</span></p>';
  html += '<table><tbody>';
  for (var i = 0; i < linhas.length; i++) {
    html += '<tr><th>' + linhas[i][0] + '</th><td>' +
      (linhas[i][1] ? 'guardado' : 'não guardado') + '</td></tr>';
  }
  html += '</tbody></table>';

  var estado = document.getElementById('estado');
  var resultado = document.getElementById('resultado');
  var proximo = document.getElementById('proximo');
  if (estado) estado.textContent = 'Abertura nº ' + aberturas + '.';
  if (resultado) resultado.innerHTML = html;

  /* A INSTRUÇÃO DIZ O QUE FAZER A SEGUIR, e o critério é observável: continuar a dizer GUARDOU. */
  var instrucao = guardou
    ? 'Este navegador guardou. Agora FECHE o WhatsApp de vez (deslize-o para fora da lista de apps), abra-o outra vez e toque neste link de novo. Se continuar a dizer «GUARDOU», o aparelho é reconhecido e não precisa de código a cada vez.'
    : 'Este navegador não guardou nada — é a primeira abertura, ou alguém tocou em «Recomeçar». Feche o WhatsApp de vez, abra-o e toque no link outra vez: se passar a dizer «GUARDOU», é porque a primeira abertura só prepara a memória.';
  if (proximo) proximo.textContent = instrucao;

  var botao = document.getElementById('limpar');
  if (botao) botao.addEventListener('click', function () {
    tentar(function () { document.cookie = NOME_COOKIE + '=; Path=/; Max-Age=0; SameSite=Lax'; });
    tentar(function () { localStorage.removeItem(NOME_CHAVE); });
    tentar(function () { sessionStorage.removeItem(NOME_CHAVE); });
    tentar(function () { localStorage.removeItem(CHAVE_ABERTURAS); });
    location.reload();
  });

  var corpo = {
    abertura: aberturas,
    guardou: guardou,
    ua: navigator.userAgent,
    plataforma: (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || null,
    cookieAtivo: navigator.cookieEnabled,
    achado: achado,
    gravado: gravado,
    href: location.href,
    ref: document.referrer || null,
    visivel: document.visibilityState
  };

  fetch(${JSON.stringify(url)}, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
    credentials: 'same-origin',
    cache: 'no-store'
  }).catch(function () { /* a página já mostrou o que mediu; a rede não muda isso */ });
})();
</script>
</body>
</html>`;
}

/**
 * O POST — uma passagem, uma linha no KV.
 *
 * A lista é lida-e-reescrita inteira porque são poucas dezenas de linhas e uma só pessoa a medir;
 * um contador atómico seria um mecanismo a mais para um problema que não existe. O que existe é o
 * risco contrário — a sonda esquecida —, e contra esse vale o `LIMITE`.
 */
async function registar(env, request) {
  let corpo = {};
  try {
    corpo = await request.json();
  } catch (e) {
    corpo = {};
  }
  const achado = corpo && typeof corpo.achado === 'object' && corpo.achado ? corpo.achado : {};
  const gravado = corpo && typeof corpo.gravado === 'object' && corpo.gravado ? corpo.gravado : {};

  const registo = {
    recebidoEm: new Date().toISOString(),
    escola: texto(env.ESCOLA_SLUG, 40),
    ambiente: texto(env.AMBIENTE, 12),
    abertura: Number.isFinite(corpo.abertura) ? corpo.abertura : null,
    guardou: corpo.guardou === true,
    ua: texto(corpo.ua, 400),
    plataforma: texto(corpo.plataforma, 80),
    cookieAtivo: corpo.cookieAtivo === true,
    achado: {
      cookie: texto(achado.cookie, 64),
      local: texto(achado.local, 64),
      session: texto(achado.session, 64),
    },
    gravado: {
      cookie: texto(gravado.cookie, 64),
      local: texto(gravado.local, 64),
      session: texto(gravado.session, 64),
    },
    cookiesDoPedido: nomesDeCookie(request.headers.get('cookie')),
    rede: redeDe(request),
    href: texto(corpo.href, 300),
    ref: texto(corpo.ref, 300),
    visivel: texto(corpo.visivel, 20),
  };

  let lista = [];
  try {
    const anterior = await env.PADD_KV.get(CHAVE, 'json');
    if (Array.isArray(anterior)) lista = anterior;
  } catch (e) {
    lista = [];
  }
  lista.push(registo);
  await env.PADD_KV.put(CHAVE, JSON.stringify(lista.slice(-LIMITE)));

  return json({ ok: true, visita: lista.length, registo });
}

/**
 * O despacho. `path` já vem sem o segmento da escola — quem o tira é o `producao.js`, uma vez.
 */
async function atender(request, env, { path, prefixo } = {}) {
  if (!ativa(env)) return null;

  const semBarra = String(path || '').replace(/\/+$/, '') || '/';

  if (request.method === 'GET' && (semBarra === '/sonda-do-navegador' || semBarra === '/sonda-do-navegador/index.html')) {
    return new Response(paginaDaSonda(prefixo), {
      status: 200,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store, max-age=0',
        'x-robots-tag': 'noindex',
      },
    });
  }

  if (semBarra === '/api/sonda-do-navegador') {
    if (request.method !== 'POST') return json({ ok: false, erro: 'use POST' }, 405);
    return registar(env, request);
  }

  return null;
}

module.exports = { atender, ativa, paginaDaSonda, CHAVE, LIMITE };

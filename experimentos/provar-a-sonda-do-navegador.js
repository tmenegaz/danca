#!/usr/bin/env node
'use strict';

/*
 * provar-a-sonda-do-navegador.js — a prova do instrumento que mede o navegador do WhatsApp.
 *
 * PORQUE ESTA PROVA EXISTE. A sonda é um instrumento de MEDIÇÃO, e um instrumento de medição que
 * mente é pior do que nenhum: ele produz um número que se leva a sério. Há três formas de esta
 * sonda mentir sem dar erro, e nenhuma aparece num `node --check`:
 *
 *   1. ler os armazéns DEPOIS de escrever — e então todas as passagens dizem «encontrado», e a
 *      conclusão é «o WhatsApp guarda tudo», que é o contrário do que se mediu;
 *   2. não distinguir a passagem 2 da passagem 3 — e então um `sessionStorage` que funciona passa
 *      por «o cookie persiste», e o desenho do código de seis dígitos assenta num facto falso;
 *   3. guardar o VALOR dos cookies que não são dela — e o instrumento que ia medir privacidade
 *      passa a ser o sítio onde ela se perde.
 *
 * O QUE SE MEDE:
 *
 *   A. a leitura vem ANTES da escrita, nas três passagens e em três cenários de navegador;
 *   B. a passagem classificada — 1 (nada), 2 (tudo, mesma sessão), 3 (o que sobreviveu ao app
 *      ser fechado) — com o cenário «nada persiste» a devolver SEMPRE 1, que é o desenho do
 *      código pedido a cada abertura;
 *   C. o servidor: a sonda só existe na leaf, a página sai com `no-store`, o POST escreve uma
 *      linha, o tecto segura, e do cabeçalho `Cookie` saem NOMES e nunca valores;
 *   D. o `null` nos sítios por onde o `producao.js` pergunta — sem ele a sonda apanharia rotas
 *      que não são dela.
 *
 * A página é a VERDADEIRA: o script é extraído de `paginaDaSonda()` e corrido num contexto que
 * simula o navegador. Não há aqui uma segunda cópia da lógica — se houver, a prova mede a cópia.
 *
 *   uso: node experimentos/provar-a-sonda-do-navegador.js
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = path.resolve(__dirname, '..');
const sonda = require(path.join(raiz, 'motor/servidor/sonda-do-navegador.js'));

let passou = 0;
const falhas = [];
function ok(nome) { passou += 1; }
function igual(obtido, esperado, nome) {
  const a = JSON.stringify(obtido);
  const b = JSON.stringify(esperado);
  if (a === b) { passou += 1; return; }
  falhas.push(nome + '\n      esperado: ' + b + '\n      obtido:   ' + a);
}
function verdade(cond, nome) {
  if (cond) { passou += 1; return; }
  falhas.push(nome);
}

// ------------------------------------------------------------------ o script da página, o real

const HTML = sonda.paginaDaSonda('/breu');
const achadoScript = HTML.match(/<script>([\s\S]*?)<\/script>/);
if (!achadoScript) {
  console.error('A página da sonda não tem <script> — a prova não tem o que medir.');
  process.exit(1);
}
const SCRIPT = achadoScript[1];

/**
 * UM NAVEGADOR DE MENTIRA, MAS HONESTO.
 *
 * `politica` diz o que este navegador faz, e é o que se varia entre cenários:
 *   · `cookie`   — aceita escrever o cookie?
 *   · `local`    — aceita escrever no localStorage?
 *   · `session`  — aceita escrever no sessionStorage?
 *
 * `dispositivo` é o que SOBREVIVE entre passagens. Ele é do teste, não do navegador: entre a
 * passagem 1 e a 2 nada se perde; entre a 2 e a 3 o `sessionStorage` perde-se sempre (é o que o
 * fecho do app faz), e o resto depende da política.
 */
const contaIds = { n: 0 };

function novaPassagem(dispositivo, politica) {
  const escrito = { cookie: null, local: null, session: null };
  const corpo = {};

  const doc = {
    cookie: dispositivo.cookie || '',
    visibilityState: 'visible',
    referrer: 'https://web.whatsapp.com/',
  };

  const elementos = {};
  function elemento(id) {
    if (!elementos[id]) {
      elementos[id] = {
        textContent: '', innerHTML: '',
        addEventListener(tipo, fn) { this._fn = fn; },
      };
    }
    return elementos[id];
  }

  const janela = {
    crypto: { randomUUID: () => 'id-' + (++contaIds.n) },
    location: { href: 'https://lastro-teste.lastro-leaf.workers.dev/breu/sonda-do-navegador/', reload() {} },
    navigator: {
      userAgent: 'Mozilla/5.0 (Linux; Android 14) WhatsApp/2.24.1',
      platform: 'Linux armv8l',
      cookieEnabled: true,
      userAgentData: { platform: 'Android' },
    },
    fetch(url, opcoes) {
      corpo.url = String(url);
      corpo.corpo = JSON.parse(opcoes.body);
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true }) });
    },
    document: {
      get cookie() { return doc.cookie; },
      set cookie(v) {
        if (!politica.cookie) return;            // o navegador recusa, e não avisa
        const par = String(v).split(';')[0];
        const nome = par.split('=')[0];
        const valor = par.slice(nome.length + 1);
        const outros = doc.cookie ? doc.cookie.split('; ').filter((p) => p.indexOf(nome + '=') !== 0) : [];
        if (/Max-Age=0\b/.test(String(v)) || valor === '') {
          doc.cookie = outros.join('; ');
        } else {
          doc.cookie = outros.concat([nome + '=' + valor]).join('; ');
        }
        escrito.cookie = valor;
        dispositivo.cookie = doc.cookie;
      },
      getElementById: elemento,
      visibilityState: 'visible',
      referrer: 'https://web.whatsapp.com/',
    },
  };
  janela.window = janela;

  const armazem = (nome, campo) => {
    const dados = dispositivo[campo] || {};
    return {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(dados, k) ? dados[k] : null),
      setItem(k, v) { if (politica[nome]) { dados[k] = String(v); dispositivo[campo] = dados; escrito[nome === 'local' ? 'local' : 'session'] = String(v); } },
      removeItem(k) { if (politica[nome]) { delete dados[k]; dispositivo[campo] = dados; } },
    };
  };
  janela.localStorage = armazem('local', 'local');
  janela.sessionStorage = armazem('session', 'session');

  const contexto = vm.createContext(janela);
  vm.runInContext(SCRIPT, contexto, { filename: 'sonda.js' });

  return { corpo, elementos, dispositivo, escrito };
}

// ------------------------------------------------------------------ A + B: as três passagens

/* O CENÁRIO BOM: o navegador aceita tudo. É o que se espera de um Chrome Custom Tab. */
{
  contaIds.n = 0;   /* cada cenário começa a contar do 1: os ids são do teste, não do mundo */
  const dispositivo = {};
  const politica = { cookie: true, local: true, session: true };

  const p1 = novaPassagem(dispositivo, politica);
  igual(p1.corpo.corpo.passagem, 1, 'A1 · a primeira abertura é a passagem 1');
  igual(p1.corpo.corpo.achado, { cookie: null, local: null, session: null },
    'A2 · na primeira abertura não há nada para encontrar — a leitura é honesta');
  igual(p1.corpo.corpo.gravado.cookie, 'id-1', 'A3 · o cookie foi escrito e relido');
  igual(p1.corpo.url, '/breu/api/sonda-do-navegador',
    'A4 · o POST leva a escola à frente — sem o prefixo saía do shard');

  /* A PASSAGEM 2 — sem fechar o app. Aqui o que se lê tem de ser o que a 1 escreveu. */
  const p2 = novaPassagem(dispositivo, politica);
  igual(p2.corpo.corpo.passagem, 2,
    'B1 · com os três armazéns preenchidos, a passagem é a 2 (mesma sessão do app)');
  igual(p2.corpo.corpo.achado, { cookie: 'id-1', local: 'id-1', session: 'id-1' },
    'B2 · a passagem 2 encontra o que a 1 gravou — a prova de que a leitura não vem depois da escrita');
  igual(p2.corpo.corpo.gravado.cookie, 'id-2', 'B3 · a passagem 2 grava um id NOVO, para a 3 poder medir');

  /* A PASSAGEM 3 — o app é fechado. O `sessionStorage` perde-se SEMPRE; é o que o fecho faz. */
  dispositivo.session = {};
  const p3 = novaPassagem(dispositivo, politica);
  igual(p3.corpo.corpo.passagem, 3, 'B4 · com o sessionStorage perdido e o resto vivo, a passagem é a 3');
  igual(p3.corpo.corpo.achado, { cookie: 'id-2', local: 'id-2', session: null },
    'B5 · a passagem 3 diz o que sobreviveu ao fecho do WhatsApp — e é esta a resposta que interessa');
}

/* O CENÁRIO «SÓ O LOCALSTORAGE»: o navegador recusa o cookie e aceita o resto. É a alternativa que
 * sobra se o cookie não viajar, e é por isso que ela tem de ser distinguível nas três passagens. */
{
  contaIds.n = 0;   /* cada cenário começa a contar do 1: os ids são do teste, não do mundo */
  const dispositivo = {};
  const politica = { cookie: false, local: true, session: true };
  const p1 = novaPassagem(dispositivo, politica);
  igual(p1.corpo.corpo.gravado.cookie, null,
    'B6 · com o cookie recusado, a releitura diz `null` — a escrita não devolve erro, e a sonda relê');
  const p2 = novaPassagem(dispositivo, politica);
  igual(p2.corpo.corpo.achado.cookie, null, 'B7 · o cookie continua vazio na passagem 2');
  igual(p2.corpo.corpo.achado.local, 'id-1', 'B8 · e o localStorage continua vivo — os dois não se confundem');
  dispositivo.session = {};
  const p3 = novaPassagem(dispositivo, politica);
  igual(p3.corpo.corpo.passagem, 3, 'B9 · e a passagem 3 volta a ser a 3');
  igual(p3.corpo.corpo.achado, { cookie: null, local: 'id-2', session: null },
    'B10 · o resultado «só o localStorage» é legível sem interpretação');
}

/* O CENÁRIO «NADA PERSISTE»: é o pior, e é o que decide o desenho do código. */
{
  contaIds.n = 0;   /* cada cenário começa a contar do 1: os ids são do teste, não do mundo */
  const dispositivo = {};
  const politica = { cookie: false, local: false, session: false };
  const p1 = novaPassagem(dispositivo, politica);
  igual(p1.corpo.corpo.passagem, 1, 'B11 · sem nada gravado, a abertura é a 1');
  const p2 = novaPassagem(dispositivo, politica);
  igual(p2.corpo.corpo.passagem, 1,
    'B12 · e continua a ser a 1 — é este o sinal de «o código pede-se sempre»');
  const p3 = novaPassagem(dispositivo, politica);
  igual(p3.corpo.corpo.passagem, 1,
    'B13 · e a passagem 3 também é 1 — nada persiste, e a sonda não inventa persistência');
}

/* A PÁGINA DIZ O QUE FAZER. Sem isto, ela abre a página, vê uma tabela e não sabe se acabou. */
{
  contaIds.n = 0;   /* cada cenário começa a contar do 1: os ids são do teste, não do mundo */
  const dispositivo = {};
  const politica = { cookie: true, local: true, session: true };
  const p1 = novaPassagem(dispositivo, politica);
  verdade(/SEM fechar o WhatsApp/.test(p1.elementos.proximo.textContent),
    'B14 · a passagem 1 manda fazer a 2 (tocar no link sem fechar o app)');
  const p2 = novaPassagem(dispositivo, politica);
  verdade(/FECHE o WhatsApp/.test(p2.elementos.proximo.textContent),
    'B15 · a passagem 2 manda fazer a 3 (fechar o app de vez) — é ela que responde à pergunta');
  verdade(/encontrado/.test(p2.elementos.resultado.innerHTML),
    'B16 · o resultado mostra o que encontrou, e não um resumo que ela teria de interpretar');
}

// ------------------------------------------------------------------ C: o servidor

const ambiente = (extra) => Object.assign({ PADD_KV: kvFalso(), ESCOLA_SLUG: 'breu', AMBIENTE: 'leaf' }, extra);

function kvFalso(inicial) {
  let valor = inicial === undefined ? null : inicial;
  const escritas = [];
  return {
    /* O `get(chave, 'json')` do KV DEVOLVE OBJECTO, e o falso tem de fazer o mesmo: um falso que
       devolvesse a string faria a sonda achar que não havia lista nenhuma — e o tecto parecia
       funcionar por acaso, com uma linha só. */
    async get(chave, tipo) {
      if (tipo === 'json') return valor ? JSON.parse(valor) : null;
      return valor;
    },
    async put(k, v) { valor = v; escritas.push(JSON.parse(v)); },
    get valor() { return valor ? JSON.parse(valor) : null; },
    get escritas() { return escritas; },
  };
}

(async () => {
  igual(sonda.ativa({ AMBIENTE: 'leaf' }), true, 'C1 · a sonda vive na leaf');
  igual(sonda.ativa({ AMBIENTE: 'beta' }), false, 'C2 · não vive no beta');
  igual(sonda.ativa({ AMBIENTE: 'prod' }), false, 'C3 · não vive na produção — a rota não viaja');
  igual(sonda.ativa({}), false, 'C4 · e sem ambiente declarado não vive em lado nenhum');

  /* D — o `null`, que é o contrato com o `producao.js`. */
  const envProd = ambiente({ AMBIENTE: 'prod' });
  igual(await sonda.atender(new Request('https://x/breu/sonda-do-navegador/'), envProd,
    { path: '/sonda-do-navegador/', prefixo: '/breu' }), null,
    'D1 · na produção o `atender` devolve `null` — e o `producao.js` segue o seu caminho');
  igual(await sonda.atender(new Request('https://x/breu/aulas/'), ambiente(),
    { path: '/aulas/', prefixo: '/breu' }), null,
    'D2 · um caminho que não é dela devolve `null` — a sonda não apanha rotas alheias');

  /* A página servida. */
  const env = ambiente();
  const resposta = await sonda.atender(new Request('https://x/breu/sonda-do-navegador/'), env,
    { path: '/sonda-do-navegador/', prefixo: '/breu' });
  verdade(resposta && resposta.status === 200, 'C5 · a página responde 200');
  const cabecalhos = resposta.headers;
  verdade(/no-store/.test(cabecalhos.get('cache-control') || ''),
    'C6 · a página sai com `no-store` — um navegador que guarda a sonda mediria a cache, não o cookie');
  igual(cabecalhos.get('x-robots-tag'), 'noindex', 'C7 · e não se indexa');
  verdade((await resposta.text()).indexOf('/breu/api/sonda-do-navegador') !== -1,
    'C8 · a página servida leva o prefixo da escola no `fetch`');

  /* O POST, e o que fica no KV. */
  const kv = kvFalso();
  const envPost = Object.assign({}, env, { PADD_KV: kv });
  const corpo = {
    passagem: 3, ua: 'Mozilla/5.0 WhatsApp', plataforma: 'Android', cookieAtivo: true,
    achado: { cookie: 'id-2', local: 'id-2', session: null },
    gravado: { cookie: 'id-3', local: 'id-3', session: 'id-3' },
    href: 'https://x/breu/sonda-do-navegador/', ref: 'https://web.whatsapp.com/', visivel: 'visible',
  };
  const pedido = new Request('https://x/breu/api/sonda-do-navegador', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      cookie: 'lastro_sonda=SEGREDO123; sessao=NAOINTERESSA',
    },
    body: JSON.stringify(corpo),
  });
  const r1 = await sonda.atender(pedido, envPost, { path: '/api/sonda-do-navegador', prefixo: '/breu' });
  igual(r1.status, 200, 'C9 · o POST responde 200');
  const guardado = kv.valor;
  verdade(Array.isArray(guardado) && guardado.length === 1, 'C10 · e escreve uma linha');
  igual(guardado[0].passagem, 3, 'C11 · a linha guarda a passagem tal como foi medida');
  igual(guardado[0].achado, { cookie: 'id-2', local: 'id-2', session: null },
    'C12 · e guarda o que foi ENCONTRADO, não o que foi gravado — é a diferença toda');

  /* A PRIVACIDADE DO INSTRUMENTO — a asserção que faz esta prova valer a pena. */
  const texto = JSON.stringify(guardado[0]);
  verdade(guardado[0].cookiesDoPedido.indexOf('lastro_sonda') !== -1,
    'C13 · do cabeçalho `Cookie` saem os NOMES');
  verdade(guardado[0].cookiesDoPedido.indexOf('sessao') !== -1,
    'C14 · e todos os nomes, não só o da sonda');
  verdade(texto.indexOf('SEGREDO123') === -1,
    'C15 · e NUNCA os valores — um instrumento de privacidade não pode ser o sítio onde ela se perde');
  verdade(texto.indexOf('NAOINTERESSA') === -1, 'C16 · nem de outro cookie qualquer');

  /* O IP não entra: a rede é país, `colo` e ASN. */
  verdade(!/\"ip\"/.test(texto), 'C17 · a linha não tem campo `ip` — a rede mede-se sem o endereço');

  /* O TECTO — uma sonda esquecida não pode crescer sem fim num KV que é do produto. */
  const cheio = [];
  for (let i = 0; i < sonda.LIMITE + 5; i += 1) cheio.push({ passagem: 1, achado: {} });
  const kvCheio = kvFalso(JSON.stringify(cheio));
  const envCheio = Object.assign({}, env, { PADD_KV: kvCheio });
  await sonda.atender(new Request('https://x/breu/api/sonda-do-navegador', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ passagem: 1, achado: {} }),
  }), envCheio, { path: '/api/sonda-do-navegador', prefixo: '/breu' });
  igual(kvCheio.valor.length, sonda.LIMITE,
    'C18 · a lista para no tecto, e o que sai é o mais antigo');

  /* O método — um GET no endpoint de escrita não pode inventar uma passagem. */
  const r2 = await sonda.atender(new Request('https://x/breu/api/sonda-do-navegador'), env,
    { path: '/api/sonda-do-navegador', prefixo: '/breu' });
  igual(r2.status, 405, 'C19 · GET no endpoint de escrita devolve 405, e não uma passagem vazia');

  // ------------------------------------------------------------------ o veredicto

  if (falhas.length) {
    console.log('\nFALHAS (' + falhas.length + '):\n');
    falhas.forEach((f, i) => console.log('  ' + (i + 1) + '. ' + f + '\n'));
    console.log('A sonda do navegador reprovou: ' + passou + ' passaram, ' + falhas.length + ' falharam.\n');
    process.exit(1);
  }
  console.log('\nA sonda do navegador: ' + passou + ' de ' + passou + ' asserções.\n');
  console.log('  A. a leitura vem antes da escrita — nas três passagens e nos três cenários');
  console.log('  B. a passagem é classificada, e «nada persiste» devolve sempre 1');
  console.log('  C. o servidor: só na leaf, `no-store`, tecto, e nomes de cookie sem valores');
  console.log('  D. `null` nas rotas que não são dela\n');
})();

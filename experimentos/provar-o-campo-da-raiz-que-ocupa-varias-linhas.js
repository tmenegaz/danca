#!/usr/bin/env node
'use strict';

/*
 * provar-o-campo-da-raiz-que-ocupa-varias-linhas.js — o ajuste do lançamento grava um JSON
 * válido mesmo quando um campo da raiz já ocupa várias linhas (11/12/2026).
 *
 * O QUE ELA DISSE: «Tentei editar o formulário de lançamento da Mari e deu erro: não enviei: o
 * arquivo sairia inválido (Expected ',' or '}' after property value in JSON at position 13853
 * (line 503 column 5)).» O erro é do guard da própria página (`JSON.parse` antes de enviar), e
 * ele estava certo: o texto que a página montava era mesmo inválido.
 *
 * O DEFEITO. `camposNaRaiz` troca os campos da raiz cirurgicamente, para o commit ser um diff e
 * não um arquivo reformatado. A troca ancorava na indentação da raiz e reescrevia **uma linha**
 * (`[^\n]*?(,?)\s*$`). O campo `ajustes` é uma lista, e a partir de três itens o JSON.stringify
 * escreve-a em várias linhas — o `[^\n]*` apanhava só o `[` e o resto da lista ficava órfão:
 *
 *     "ajustes": ["o item de hoje"]
 *       "o item de ontem",              ← sem lugar, e o parser morre no fecho de `aulas`
 *
 * Ou seja: **o primeiro ajuste funcionava e o segundo não**. O primeiro escrevia a lista numa
 * linha (um item só); o segundo lia-a já com várias linhas e partia-a. É por isso que ela viu
 * isto agora e nunca antes.
 *
 * O QUE ESTA PROVA MEDE, e a §1 é a que falhava:
 *
 *   1. O CASO DELA, ATÉ AO FIM — com o dado real (a raiz `ajustes` já com três itens), o ajuste
 *      da aula 06 pelo painel: o pedido SAI (antes não saía), o ficheiro que sai é JSON válido,
 *      a lista da raiz passa a ter as mudanças de hoje, e `relatorio.ajustes` — a chave de mesmo
 *      nome dentro da aula, que o ARQUITETURA-CAPTURA §5 avisa que não se pode colidir — continua
 *      a ser texto.
 *   2. O FIM DO VALOR, POR FORMA — string com chaves e vírgulas dentro, array, objecto, escalar.
 *      É a função nova, e ela é o que impede a próxima forma de escapar.
 *   3. A INSERÇÃO DE UM CAMPO QUE AINDA NÃO EXISTE — com a vírgula certa nos quatro sítios: no
 *      meio, no fim, num objecto vazio, e num texto sem `criado_em`.
 *
 *   node experimentos/provar-o-campo-da-raiz-que-ocupa-varias-linhas.js
 */

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const RAIZ = path.join(__dirname, '..');
const PACOTE = path.join(RAIZ, 'professores/demi-plie/ciclos/ciclo-01-breu-cortina-branca-bale-classico');
const DADOS = path.join(RAIZ, 'professores/demi-plie/ciclos/ciclo-01-breu-cortina-branca-bale-classico-dados.json');
/* A LISTA DA RAIZ É SEMEADA, e não lida do disco (11/12/2026). A prova media o dado VIVO, e o
 * dado vivo mudou: a fonte do ciclo foi regerada às 15:13 com a raiz `ajustes` vazia, e a
 * precondição («com mais de um item») passou a falhar sem que houvesse defeito nenhum — a prova
 * ficou a medir o estado do ficheiro em vez de medir o comportamento.
 *
 * Uma prova não pode depender de o dado estar numa forma que só acontece depois de alguém lançar
 * dois ajustes. A condição que interessa — a lista escrita em VÁRIAS LINHAS na raiz — é criada
 * aqui, com o mesmo `JSON.stringify(…, 2)` que a página usa, e o resto do ficheiro é o real. */
const CEMITERIO = ['um item de ontem, que já não é de hoje', 'um item de anteontem',
  'e um terceiro, para a lista passar a ocupar várias linhas'];
const DADOS_DA_PROVA = (() => {
  const d = JSON.parse(fs.readFileSync(DADOS, 'utf8'));
  d.ajustes = CEMITERIO.slice();
  return JSON.stringify(d, null, 2) + '\n';
})();
const TEMPLATE = path.join(RAIZ, 'tools/templates/lancamento.html');
const SENHA = '2805';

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

const MIME = { '.html': 'text/html;charset=utf-8', '.json': 'application/json;charset=utf-8',
  '.css': 'text/css', '.js': 'text/javascript' };

let PORTA = 0;
const pedidos = [];

const servidor = http.createServer((req, res) => {
  const caminho = decodeURIComponent(new URL(req.url, `http://127.0.0.1:${PORTA}`).pathname);
  const alvo = caminho.replace(/^\/+/, '');

  if (caminho === '/api/lancadas') {
    const d = JSON.parse(DADOS_DA_PROVA);
    const aulas = {};
    Object.keys(d.aulas || {}).forEach((k) => { aulas[k] = 'lançada'; });
    res.writeHead(200, { 'Content-Type': MIME['.json'] });
    return res.end(JSON.stringify({ ok: true, aulas }));
  }
  if (caminho === '/api/linhas-de-base') {
    res.writeHead(200, { 'Content-Type': MIME['.json'] });
    return res.end(JSON.stringify({ ok: true, escola: 'breu', linhas: [] }));
  }
  if (caminho === '/api/dados') {
    let corpo = '';
    req.on('data', (c) => { corpo += c; });
    req.on('end', () => {
      const pedido = (() => { try { return JSON.parse(corpo); } catch (e) { return {}; } })();
      res.writeHead(200, { 'Content-Type': MIME['.json'] });
      if (pedido.senha !== SENHA) {
        return res.end(JSON.stringify({ ok: false, erro: 'senha não reconhecida' }));
      }
      return res.end(JSON.stringify({ ok: true, texto: DADOS_DA_PROVA }));
    });
    return undefined;
  }
  if (caminho === '/api/receber') {
    let corpo = '';
    req.on('data', (c) => { corpo += c; });
    req.on('end', () => {
      pedidos.push(JSON.parse(corpo || '{}'));
      res.writeHead(200, { 'Content-Type': MIME['.json'] });
      res.end(JSON.stringify({ ok: true, escritos: [] }));
    });
    return undefined;
  }

  let arquivo = path.join(PACOTE, alvo);
  if (alvo === 'lancamento.html') arquivo = TEMPLATE;
  if (!fs.existsSync(arquivo) || !fs.statSync(arquivo).isFile()) {
    arquivo = path.join(RAIZ, 'tools/templates', path.basename(alvo));
  }
  if (!fs.existsSync(arquivo)) { res.writeHead(404); return res.end('404 ' + alvo); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(arquivo)] || 'application/octet-stream' });
  return res.end(fs.readFileSync(arquivo));
});

const espera = (win, ms = 100) => new Promise((r) => win.setTimeout(r, ms));

async function abrir() {
  const problemas = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => problemas.push(String((e && e.message) || e)));
  const dom = await JSDOM.fromURL(`http://127.0.0.1:${PORTA}/lancamento.html`, {
    runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {},
        addListener() {}, removeListener() {} });
      w.fetch = (u, i) => fetch(new URL(String(u), `http://127.0.0.1:${PORTA}/lancamento.html`), i);
      w.confirm = () => true;
      w.alert = () => {};
      w.scrollTo = () => {};
    },
  });
  await espera(dom.window, 500);
  return { win: dom.window, doc: dom.window.document, problemas };
}

(async () => {
  console.log('O CAMPO DA RAIZ QUE OCUPA VÁRIAS LINHAS — o ajuste grava um JSON válido\n');

  /* ── 0. A PRECONDIÇÃO: a raiz JÁ tem a lista em várias linhas ──────────────────────────── */
  const bruto = DADOS_DA_PROVA;
  const noDisco = JSON.parse(bruto);
  conferir('o ficheiro de dados tem a lista `ajustes` na raiz',
    Array.isArray(noDisco.ajustes), noDisco.ajustes);
  conferir('…com mais de um item — é isso que a faz ocupar várias linhas',
    Array.isArray(noDisco.ajustes) && noDisco.ajustes.length > 1,
    Array.isArray(noDisco.ajustes) && noDisco.ajustes.length);
  conferir('…e ela está mesmo escrita em linhas separadas no texto',
    /"ajustes": \[\n\s+"/.test(bruto), bruto.slice(bruto.indexOf('"ajustes": ['), 60));

  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  PORTA = servidor.address().port;

  /* ── 1. O CASO DELA, ATÉ AO FIM ────────────────────────────────────────────────────────── */
  const { win, doc, problemas } = await abrir();
  win.eval(`(function(){
    const s = document.getElementById('senha'); s.value = ${JSON.stringify(SENHA)};
    s.dispatchEvent(new Event('change', { bubbles: true }));
    const b = document.getElementById('abrir-ciclo'); if (b) b.click();
  })()`);
  await espera(win, 1000);
  win.eval(`(function(){
    const c = document.getElementById('ciclo');
    const o = [...c.options].find((x) => x.value);
    if (o) { c.value = o.value; c.dispatchEvent(new Event('change', { bubbles: true })); }
  })()`);
  await espera(win, 600);
  win.eval(`(function(){
    const s = document.getElementById('aula'); s.value = '06';
    s.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await espera(win, 800);
  win.eval(`(function(){ const b = document.getElementById('ajustar'); if (b) b.click(); })()`);
  await espera(win, 800);

  conferir('o painel do ajuste da aula 06 desenhou a Mari',
    Boolean(doc.getElementById('ela-surpreendeu-mari')), null);

  win.eval(`(function(){
    const s = document.getElementById('ela-surpreendeu-mari');
    s.value = 'sim';
    s.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await espera(win, 250);
  win.eval(`(function(){
    const t = document.getElementById('ela-surpreendeu-texto-mari');
    if (t) { t.value = 'fez melhor e por isso a surpresa';
      t.dispatchEvent(new Event('input', { bubbles: true })); }
    const m = document.getElementById('captura-motivo');
    if (m) { m.value = 'ajuste de prova'; m.dispatchEvent(new Event('input', { bubbles: true })); }
    const a = document.getElementById('captura-autor');
    if (a) { a.value = 'a professora'; a.dispatchEvent(new Event('input', { bubbles: true })); }
  })()`);
  await espera(win, 250);

  pedidos.length = 0;
  win.eval(`(function(){ const b = document.getElementById('gerar-json'); if (b) b.click(); })()`);
  await espera(win, 1200);

  const aviso = doc.getElementById('aviso-json');
  conferir('o clique em «Enviar» produz o pedido — antes era recusado com «sairia inválido»',
    pedidos.length === 1, aviso && String(aviso.textContent).slice(0, 160));
  const corpo = pedidos.length ? pedidos[0] : {};
  const enviado = (corpo.arquivos || []).find((a) => /-dados-.*\.json$/.test(a.nome || ''));
  conferir('…e ele leva o ficheiro de dados do ciclo', Boolean(enviado),
    (corpo.arquivos || []).map((a) => a.nome));

  let gravado = null;
  try { gravado = enviado ? JSON.parse(enviado.texto) : null; } catch (e) { gravado = null; }
  conferir('…e o ficheiro que sai é JSON válido', gravado !== null, null);
  conferir('…com as seis aulas lá dentro, e não um pedaço',
    Boolean(gravado && gravado.aulas) && Object.keys(gravado.aulas).length === 6,
    gravado && Object.keys(gravado.aulas || {}));

  /* A LISTA DA RAIZ: as mudanças de hoje, sem sobras de ontem. */
  const ajustes = gravado && gravado.ajustes;
  conferir('a lista `ajustes` da raiz é um array', Array.isArray(ajustes), ajustes);
  /* Duas entradas, e não uma: o ajuste mudou a marca e o texto dela — cada mudança é uma linha.
   * O que se afirma é o que importa: todas as linhas são de hoje e são da Mari. */
  conferir('…com as mudanças de hoje, uma linha por mudança',
    Array.isArray(ajustes) && ajustes.length >= 1, ajustes);
  conferir('…e todas são da Mari', Array.isArray(ajustes) && ajustes.every((x) => /mari/.test(String(x))),
    ajustes);
  /* OS ITENS DE ONTEM SAEM. A lista da raiz é REESCRITA com as mudanças de hoje — o que se
   * afirma é que nenhum dos que lá estavam atravessa: um item colado de ontem seria um ajuste
   * inventado, atribuído a quem não o fez. */
  conferir('…e nenhum item de ontem ficou colado na lista',
    Array.isArray(ajustes) && !ajustes.some((x) => CEMITERIO.some((c) => String(x).indexOf(c) !== -1)),
    ajustes);

  /* A COLISÃO QUE O ARQUITETURA-CAPTURA §5 AVISA QUE NÃO SE PODE DAR: a chave de mesmo nome
   * dentro da aula CONTINUA a ser texto. */
  const r06 = gravado && gravado.aulas && gravado.aulas['06'] && gravado.aulas['06'].relatorio;
  conferir('`relatorio.ajustes` dentro da aula continua a ser texto, e não herdou a lista',
    Boolean(r06) && typeof r06.ajustes === 'string', r06 && r06.ajustes);
  conferir('…e o ajuste da Mari chegou à aula',
    Boolean(gravado && gravado.aulas['06'].por_aluna.mari)
      && gravado.aulas['06'].por_aluna.mari.surpreendeu === 'sim',
    gravado && gravado.aulas['06'].por_aluna.mari);

  conferir('os campos de autoria da raiz são os de hoje',
    gravado && gravado.motivo === 'ajuste de prova' && gravado.ajustado_por === 'a professora',
    gravado && { motivo: gravado.motivo, por: gravado.ajustado_por });
  conferir('nenhum erro de JavaScript subiu sem resposta',
    !problemas.some((p) => /is not defined|ReferenceError|SyntaxError/.test(String(p))),
    problemas.slice(0, 3));

  /* ── 2. O FIM DO VALOR, POR FORMA ──────────────────────────────────────────────────────── */
  const temFim = win.eval(`typeof fimDoValor === 'function'`);
  conferir('a leitura do fim do valor está no alcance da página', temFim === true, temFim);
  if (temFim === true) {
    const fim = (texto) => win.eval(
      `(function(){ const t = ${JSON.stringify(texto)}; const i = t.indexOf(':') + 1;
        return t.slice(i, fimDoValor(t, i) + 1).trim(); })()`);
    conferir('uma string acaba na aspa que a fecha', fim('{"a": "x"') === '"x"', fim('{"a": "x"'));
    conferir('…mesmo com aspas escapadas lá dentro',
      fim('{"a": "ele disse \\"oi\\""') === '"ele disse \\"oi\\""',
      fim('{"a": "ele disse \\"oi\\""'));
    conferir('um array de várias linhas acaba no `]` que o fecha',
      fim('{"a": [\n  1,\n  2\n ]') === '[\n  1,\n  2\n ]', fim('{"a": [\n  1,\n  2\n ]'));
    conferir('…e um `]` dentro de uma string não o fecha antes do tempo',
      fim('{"a": ["x]y", "z"]') === '["x]y", "z"]', fim('{"a": ["x]y", "z"]'));
    conferir('um objecto acaba no `}` que o fecha',
      fim('{"a": {"b": [1, 2]}}') === '{"b": [1, 2]}', fim('{"a": {"b": [1, 2]}}'));
    conferir('um escalar acaba antes da vírgula', fim('{"a": 12, "b": 1}') === '12',
      fim('{"a": 12, "b": 1}'));
    conferir('…e antes do fim da linha', fim('{"a": null\n}') === 'null', fim('{"a": null\n}'));
  }

  /* ── 3. A INSERÇÃO DE UM CAMPO QUE AINDA NÃO EXISTE ────────────────────────────────────── */
  /* Duas voltas de `JSON.parse` de propósito: a primeira desfaz o `JSON.stringify` que atravessa
   * a fronteira do jsdom, a segunda lê o JSON que a função devolve. Uma só dava uma string. */
  const textoDe = (texto, campos) => win.eval(
    `JSON.stringify(camposNaRaiz(${JSON.stringify(texto)}, ${JSON.stringify(campos)}))`);
  const tenta = (rotulo, texto, campos) => {
    let obj = null;
    try { obj = JSON.parse(JSON.parse(textoDe(texto, campos))); } catch (e) { obj = null; }
    conferir(rotulo, obj !== null, textoDe(texto, campos));
    return obj;
  };

  const meio = tenta('um campo novo entra no meio sem partir o JSON',
    '{\n  "criado_em": "2026-12-01",\n  "b": 2\n}', { novo: 'x' });
  conferir('…e é ele que lá está', Boolean(meio) && meio.novo === 'x', meio);
  conferir('…sem tocar no que veio depois', Boolean(meio) && meio.b === 2, meio);

  const ultimo = tenta('um campo novo entra depois do ÚLTIMO, sem vírgula a sobrar',
    '{\n  "criado_em": "2026-12-01"\n}', { novo: 'x' });
  conferir('…e é ele que lá está', Boolean(ultimo) && ultimo.novo === 'x', ultimo);
  conferir('…e `criado_em` continua legível',
    Boolean(ultimo) && ultimo.criado_em === '2026-12-01', ultimo);

  const vazio = tenta('um objecto vazio aceita o primeiro campo', '{}', { novo: 'x' });
  conferir('…e é ele que lá está', Boolean(vazio) && vazio.novo === 'x', vazio);

  const semCriado = tenta('sem `criado_em`, o campo entra logo depois da chave de abertura',
    '{\n  "a": 1\n}', { novo: 'x' });
  conferir('…e é ele que lá está', Boolean(semCriado) && semCriado.novo === 'x', semCriado);
  conferir('…e o que já estava continua', Boolean(semCriado) && semCriado.a === 1, semCriado);

  /* A COLISÃO, PELO LADO DA ÂNCORA: uma chave de mesmo nome, mais fundo, não é tocada. */
  const colisao = tenta('`ajustes` na raiz é trocado',
    '{\n  "ajustes": ["ontem"],\n  "aulas": {\n    "06": {\n      "relatorio": {\n'
    + '        "ajustes": "texto da aula"\n      }\n    }\n  }\n}', { ajustes: ['hoje'] });
  conferir('…e a de dentro da aula continua texto',
    Boolean(colisao && colisao.aulas && colisao.aulas['06']
      && colisao.aulas['06'].relatorio.ajustes === 'texto da aula'),
    colisao && colisao.aulas && colisao.aulas['06']);
  conferir('…e a da raiz é a de hoje',
    Boolean(colisao) && Array.isArray(colisao.ajustes) && colisao.ajustes[0] === 'hoje',
    colisao && colisao.ajustes);

  console.log('\n' + n + ' verificações, ' + falhas + ' falha(s)');
  servidor.close();
  process.exit(falhas ? 1 : 0);
})().catch((e) => {
  console.log('  FALHA a prova não correu: ' + (e && e.message));
  servidor.close();
  process.exit(1);
});

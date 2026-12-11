#!/usr/bin/env node
'use strict';

/*
 * provar-o-ajuste-da-aluna-nao-se-perde.js — o ajuste de uma aluna sobrevive ao «Enviar»
 * (11/12/2026).
 *
 * O QUE ELA DISSE, e é o pedido inteiro: «a aula já tinha sido lançada. Como eu tenho prazo, eu vim
 * pra fazer um ajuste […] eu mudei pra sim e escrevi que fez melhor e por isso a surpresa. E salvei.
 * E aí voltei de novo pra ver o resultado e não apareceu para a aluna Vavá. Continua como não.»
 *
 * O DEFEITO, medido na bancada com o dado real: o `por_aluna` que o formulário montava estava certo
 * (a sonda lia `sim` no campo `ela-surpreendeu-vava`); quem o apagava era o `fundirComOJaLancado`,
 * chamado três linhas abaixo no mesmo `return`.
 *
 * A CAUSA, e é de uma linha. A fusão existe para o bloco da aula não perder o que já estava gravado
 * quando a folha muda — mas ela trata como «bloco da captura» qualquer objecto de objectos, e
 * `por_aluna` (`{vava: {animo: 5, …}}`) tem exactamente essa forma. Como `por_aluna: porAluna`
 * vinha ANTES do espalhamento, e a fusão só escreve a chave que **não** está em `novos`, o objecto
 * antigo entrava por cima do novo. O ajuste do professor era descartado em silêncio, e a tela dizia
 * «gravado».
 *
 * O QUE ESTA PROVA MEDE, e a §2 é a que falhava:
 *
 *   1. A PRECONDIÇÃO — o dado do ciclo, como ela o deixou, diz «nao» para a Vavá na aula 06. Sem
 *      isto a prova estaria a medir um caso que não aconteceu.
 *   2. O GESTO — mudar para «sim», escrever o texto, carregar em «Enviar», e ler o FICHEIRO que
 *      saiu no pedido: `por_aluna.vava.surpreendeu` tem de ser `sim`, e o texto tem de lá estar.
 *      Antes da correcção este passo lia `nao`, que é o que ela viu no ecrã.
 *   3. A FUSÃO NÃO SE PERDEU — o que ela existe para guardar continua a guardar-se: uma marca
 *      debaixo de um bloco que a folha de hoje já não pede sobrevive à gravação.
 *   4. O QUE A FUSÃO NÃO É — o predicado recusa um mapa de escalares e uma lista (é ele que deixa
 *      `condicoes_contorno` e `presentes` em paz), e a fusão preenche o que falta em vez de
 *      restaurar o que veio. Sem esta secção, «corrigir» a fusão para restaurar tudo passaria a
 *      prova e partiria a data da aula.
 *
 *   node experimentos/provar-o-ajuste-da-aluna-nao-se-perde.js
 */

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const RAIZ = path.join(__dirname, '..');
const PACOTE = path.join(RAIZ, 'professores/demi-plie/ciclos/ciclo-01-breu-cortina-branca-bale-classico');
const DADOS = path.join(RAIZ, 'professores/demi-plie/ciclos/ciclo-01-breu-cortina-branca-bale-classico-dados.json');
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
const faltandoNaBancada = [];

const servidor = http.createServer((req, res) => {
  const caminho = decodeURIComponent(new URL(req.url, `http://127.0.0.1:${PORTA}`).pathname);
  const alvo = caminho.replace(/^\/+/, '');

  if (caminho === '/api/lancadas') {
    const d = JSON.parse(fs.readFileSync(DADOS, 'utf8'));
    const aulas = {};
    Object.keys(d.aulas || {}).forEach((k) => { aulas[k] = 'lançada'; });
    res.writeHead(200, { 'Content-Type': MIME['.json'] });
    return res.end(JSON.stringify({ ok: true, aulas }));
  }
  if (caminho === '/api/linhas-de-base') {
    res.writeHead(200, { 'Content-Type': MIME['.json'] });
    return res.end(JSON.stringify({ ok: true, escola: 'breu', linhas: [] }));
  }
  /* O `/api/dados` faz o que o Worker faz: confere a senha e devolve o texto em claro. A senha
   * desta prova é a dela — 2805 — e não uma inventada: a página foi acusada de recusar a senha
   * certa, e uma bancada que aceitasse tudo esconderia esse ramo. */
  if (caminho === '/api/dados') {
    let corpo = '';
    req.on('data', (c) => { corpo += c; });
    req.on('end', () => {
      const pedido = (() => { try { return JSON.parse(corpo); } catch (e) { return {}; } })();
      res.writeHead(200, { 'Content-Type': MIME['.json'] });
      if (pedido.senha !== SENHA) {
        return res.end(JSON.stringify({ ok: false, erro: 'senha não reconhecida' }));
      }
      return res.end(JSON.stringify({ ok: true, texto: fs.readFileSync(DADOS, 'utf8') }));
    });
    return undefined;
  }
  if (caminho === '/api/receber') {
    let corpo = '';
    req.on('data', (c) => { corpo += c; });
    req.on('end', () => {
      pedidos.push({ caminho, corpo });
      res.writeHead(200, { 'Content-Type': MIME['.json'] });
      res.end(JSON.stringify({ ok: true, escritos: [] }));
    });
    return undefined;
  }

  /* A PÁGINA SERVIDA É O TEMPLATE (a fonte), e não a cópia do pacote: o que se corrige é a fonte,
   * e medir o artefacto de ontem provaria o artefacto de ontem. As folhas e os scripts vêm de
   * `tools/templates/`, os dados do pacote. */
  let arquivo = path.join(PACOTE, alvo);
  if (!fs.existsSync(arquivo) || !fs.statSync(arquivo).isFile()) {
    arquivo = path.join(RAIZ, 'tools/templates', path.basename(alvo));
  }
  if (alvo === 'lancamento.html') arquivo = TEMPLATE;
  if (!fs.existsSync(arquivo) || !fs.statSync(arquivo).isFile()) {
    faltandoNaBancada.push(alvo);
    res.writeHead(404);
    return res.end('404 ' + alvo);
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(arquivo)] || 'application/octet-stream' });
  return res.end(fs.readFileSync(arquivo));
});

const espera = (win, ms = 80) => new Promise((r) => win.setTimeout(r, ms));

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

/** Abre o ciclo com a senha dela e põe o filtro na aula 06 — o caminho que ela percorreu. */
async function abrirOCicloNaAula06(win) {
  win.eval(`(function(){
    const s = document.getElementById('senha');
    s.value = ${JSON.stringify(SENHA)};
    s.dispatchEvent(new Event('change', { bubbles: true }));
    const b = document.getElementById('abrir-ciclo');
    if (b) b.click();
  })()`);
  await espera(win, 900);
  win.eval(`(function(){
    const c = document.getElementById('ciclo');
    const op = [...c.options].find((o) => o.value);
    if (op) { c.value = op.value; c.dispatchEvent(new Event('change', { bubbles: true })); }
  })()`);
  await espera(win, 500);
  win.eval(`(function(){
    const s = document.getElementById('aula');
    s.value = '06';
    s.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await espera(win, 700);
}

(async () => {
  console.log('O AJUSTE DA ALUNA — o que o professor muda chega ao ficheiro\n');

  /* ── 1. A PRECONDIÇÃO ──────────────────────────────────────────────────────────────────── */
  const antes = JSON.parse(fs.readFileSync(DADOS, 'utf8'));
  const aula06 = antes.aulas && antes.aulas['06'];
  conferir('o dado do ciclo tem a aula 06 lançada', Boolean(aula06), antes.aulas && Object.keys(antes.aulas));
  conferir('…e nela a Vavá está marcada «nao surpreendeu» — o ponto de partida do relato',
    Boolean(aula06 && aula06.por_aluna && aula06.por_aluna.vava)
      && aula06.por_aluna.vava.surpreendeu === 'nao',
    aula06 && aula06.por_aluna && aula06.por_aluna.vava);

  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  PORTA = servidor.address().port;

  /* ── 2. O GESTO ─────────────────────────────────────────────────────────────────────────── */
  const { win, doc, problemas } = await abrir();
  await abrirOCicloNaAula06(win);

  conferir('a porteira abriu o ciclo 01 com a senha dela',
    win.eval(`(document.getElementById('aula') || {}).options ? [...document.getElementById('aula').options]
      .map((o) => o.value).filter(Boolean).join(',') : ''`) === '01,02,03,04,05,06',
    win.eval(`[...((document.getElementById('aula') || {}).options || [])].map((o) => o.value)`));

  win.eval(`(function(){ const b = document.getElementById('ajustar'); if (b) b.click(); })()`);
  await espera(win, 700);

  const campoDaVava = win.eval(
    `(document.getElementById('ela-surpreendeu-vava') || {}).value || '(sem campo)'`);
  conferir('…e o painel do ajuste desenhou o «surpreendeu» da Vavá, em «nao»',
    campoDaVava === 'nao', campoDaVava);

  win.eval(`(function(){
    const s = document.getElementById('ela-surpreendeu-vava');
    s.value = 'sim';
    s.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await espera(win, 250);
  win.eval(`(function(){
    const t = document.getElementById('ela-surpreendeu-texto-vava');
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

  conferir('o clique em «Enviar» produz o pedido de gravação', pedidos.length === 1,
    pedidos.map((p) => p.caminho));
  const corpo = pedidos.length ? JSON.parse(pedidos[0].corpo) : {};
  const enviado = (corpo.arquivos || []).find((a) => /-dados-.*\.json$/.test(a.nome || ''));
  conferir('…e ele leva o ficheiro de dados do ciclo', Boolean(enviado),
    (corpo.arquivos || []).map((a) => a.nome));

  let gravado = null;
  try { gravado = enviado ? JSON.parse(enviado.texto) : null; } catch (e) { gravado = null; }
  const gravada06 = gravado && gravado.aulas && gravado.aulas['06'];
  const vava = (gravada06 && gravada06.por_aluna && gravada06.por_aluna.vava) || null;
  conferir('a Vavá sai do formulário com «sim»', Boolean(vava) && vava.surpreendeu === 'sim', vava);
  conferir('…e com o que ela escreveu, palavra por palavra',
    Boolean(vava) && vava.surpreendeu_texto === 'fez melhor e por isso a surpresa', vava);
  /* A OUTRA ALUNA NÃO SE TOCA: o que ela não mudou continua como estava. */
  const mari = (gravada06 && gravada06.por_aluna && gravada06.por_aluna.mari) || null;
  conferir('a outra aluna fica como estava — «nao», e sem texto',
    Boolean(mari) && mari.surpreendeu === 'nao' && mari.surpreendeu_texto === '', mari);
  conferir('…e as três notas da Vavá não se perderam no caminho',
    Boolean(vava) && vava.animo === 5 && vava.interesse === 5 && vava.harmonia === 5, vava);
  conferir('nenhum erro de JavaScript subiu sem resposta',
    !problemas.some((p) => /is not defined|ReferenceError|SyntaxError/.test(String(p))),
    problemas.slice(0, 3));

  /* ── 3. A FUSÃO CONTINUA A FAZER O QUE EXISTE PARA FAZER ───────────────────────────────── */
  /* O motivo de `fundirComOJaLancado` ser chamado aqui: a folha muda, uma coluna sai do config, e
   * o primeiro «Guardar» depois disso apagava as marcas que já estavam no registo (03/12/2026). O
   * que se afirma é isso, e mais nada: o que a folha de hoje não pede continua a ir. */
  const FUNDIR = 'fundirComOJaLancado';
  const temAFusao = win.eval(`typeof ${FUNDIR} === 'function'`);
  conferir('a fusão com o já lançado está no alcance da página', temAFusao === true, temAFusao);

  if (temAFusao === true) {
    /* A. UM BLOCO QUE SAIU DA FOLHA INTEIRA — o formulário não o produz, e ele não se perde. */
    const saiu = JSON.parse(win.eval(`JSON.stringify(${FUNDIR}(
      { bloco_que_saiu: { vava: { marca: 'x' } } },
      { outro_bloco: { vava: { marca: 'y' } } },
      []))`));
    conferir('o bloco que a folha de hoje não pede não se perde',
      Boolean(saiu.bloco_que_saiu && saiu.bloco_que_saiu.vava && saiu.bloco_que_saiu.vava.marca === 'x'),
      saiu);

    /* B. UMA COLUNA QUE SAIU DO BLOCO — a marca antiga dessa coluna fica, e as colunas de hoje
     * ficam com o que o formulário leu. Aqui as duas metades da fusão estão em jogo na mesma
     * chamada, e é a ordem delas (`antigas` por baixo, o novo por cima) que se mede. */
    const misto = JSON.parse(win.eval(`JSON.stringify(${FUNDIR}(
      { bloco: { vava: { coluna_de_ontem: 'fica', coluna_de_hoje: 'ontem' } } },
      { bloco: { vava: { coluna_de_hoje: 'hoje' } } },
      [{ chave: 'bloco', colunas: [{ chave: 'coluna_de_hoje' }] }]))`));
    const v = misto && misto.bloco && misto.bloco.vava;
    conferir('a marca de uma coluna que a folha já não pede fica no registo',
      Boolean(v) && v.coluna_de_ontem === 'fica', v);
    conferir('…e a coluna que a folha pede hoje fica com o que o formulário leu',
      Boolean(v) && v.coluna_de_hoje === 'hoje', v);

    /* ── 4. O QUE A FUSÃO NÃO É ────────────────────────────────────────────────────────── */
    /* O PREDICADO É A TRAVA. `condicoes_contorno` é um mapa de escalares, e `presentes` é uma
     * lista: nenhum dos dois tem forma de bloco, e é por isso que a fusão os deixa em paz. Se o
     * predicado passasse a dizer «sim» a qualquer objecto, o mapa da aula entrava na fusão. */
    const ehBloco = win.eval(`typeof ehBlocoDaCaptura === 'function'`);
    conferir('o predicado do bloco está no alcance da página', ehBloco === true, ehBloco);
    if (ehBloco === true) {
      conferir('um mapa de escalares da aula NÃO tem forma de bloco',
        win.eval(`ehBlocoDaCaptura({ plano_seguido: 'nao', animo: null })`) === false, null);
      conferir('…nem a lista de presentes',
        win.eval(`ehBlocoDaCaptura(['mari', 'vava'])`) === false, null);
      conferir('…e um objecto de objectos tem',
        win.eval(`ehBlocoDaCaptura({ vava: { animo: 5 } })`) === true, null);
    }

    /* E ELA PREENCHE O QUE FALTA, NÃO RESTAURA O QUE VEIO: quando o formulário até produziu o
     * bloco (mas a folha de hoje já não o declara), o que vale é o do formulário. Sem o
     * `if (saida[chave] === undefined)`, o antigo entrava por cima — e é esse o mecanismo que
     * apagou o ajuste da Vavá. */
    const foraDaFolha = JSON.parse(win.eval(`JSON.stringify(${FUNDIR}(
      { bloco: { vava: { marca: 'antiga' } } },
      { bloco: { vava: { marca: 'nova' } } },
      []))`));
    conferir('um bloco que a folha já não declara não é restaurado por cima do que o formulário leu',
      Boolean(foraDaFolha.bloco && foraDaFolha.bloco.vava) && foraDaFolha.bloco.vava.marca === 'nova',
      foraDaFolha);

    /* O CASO CONCRETO, e é o que a docstring dela nomeia: a data e o plano seguido da aula de hoje
     * não voltam a ser os de ontem. Passa porque o predicado os recusa (alínea acima). */
    const escalares = JSON.parse(win.eval(`JSON.stringify(${FUNDIR}(
      { data: '2020-01-01', condicoes_contorno: { plano_seguido: 'nao' } },
      { data: '2026-12-21', condicoes_contorno: { plano_seguido: 'sim' } },
      []))`));
    conferir('a data da aula é a de hoje', escalares.data === '2026-12-21', escalares.data);
    conferir('…e o plano seguido também',
      Boolean(escalares.condicoes_contorno) && escalares.condicoes_contorno.plano_seguido === 'sim',
      escalares.condicoes_contorno);
  }

  if (faltandoNaBancada.length) {
    console.log('  nota  pedidos sem resposta na bancada: ' + faltandoNaBancada.join(', '));
  }
  console.log('\n' + n + ' verificações, ' + falhas + ' falha(s)');
  servidor.close();
  process.exit(falhas ? 1 : 0);
})().catch((e) => {
  console.log('  FALHA a prova não correu: ' + (e && e.message));
  servidor.close();
  process.exit(1);
});

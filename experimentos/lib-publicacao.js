#!/usr/bin/env node
'use strict';

/*
 * lib-publicacao.js — a cópia privada da árvore publicada, para uma prova não medir a corrida das
 * outras (11/12/2026).
 *
 * O DEFEITO QUE ISTO CORRIGE, e ele apareceu duas vezes seguidas no `pre-commit`: `publicacao/` tem
 * provas que a **reescrevem** (`provar-arvore-publicada` e `provar-publicacao-da-escola` correm o
 * `tools/montar-publicacao.js`), e a suíte corre seis provas em paralelo. Uma prova que LÊ o sítio
 * partilhado no meio de uma reescrita falha com «módulo ausente: …/po-01.json» — e o relatório
 * chama-lhe **regressão** de um commit que não lhe tocou. Uma prova que mede a ordem em que as
 * provas calharam de correr não mede o produto.
 *
 * DUAS COISAS, e as duas são precisas:
 *
 *   1. **A CÓPIA** — a prova lê a sua, e ninguém lha muda debaixo dos pés;
 *   2. **A ESPERA** — a cópia sozinha não bastava: o `montar-publicacao.js` APAGA a árvore antes de
 *      a reescrever, e copiar nesse instante copia um esqueleto. Medido a 11/12/2026: a prova
 *      falhou com a cópia feita, porque o `po-01.json` ainda não tinha voltado. Por isso a cópia é
 *      repetida até os ficheiros que a prova DECLARA precisar estarem lá — e quem os declara é a
 *      prova, que sabe o que vai ler.
 *
 * O QUE ELA NÃO FAZ: não monta a árvore. Uma prova que a montasse estaria a medir a montagem, e a
 * montagem tem as provas dela. Aqui só se espera que ela exista, inteira.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const ORIGEM = path.join(RAIZ, 'publicacao');

/**
 * Copia `publicacao/` para um diretório temporário e devolve o caminho da cópia.
 *
 *   exigidos — caminhos RELATIVOS a `publicacao/` que têm de estar na cópia (o que a prova lê).
 *   limite   — quantos segundos esperar por eles (padrão: 20).
 *
 * Devolve `{ raiz, faltando }`: `faltando` são os exigidos que não apareceram no fim da espera. Quem
 * chama decide o que fazer com isso — e «não apareceram» é uma resposta, não uma excepção: a prova
 * diz «não executado» em vez de fingir uma falha do produto.
 */
function copiarPublicacao({ exigidos = [], limite = 20 } = {}) {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'publicacao-'));
  process.on('exit', () => {
    try { fs.rmSync(raiz, { recursive: true, force: true }); } catch (e) { /* já foi */ }
  });

  const faltam = () => exigidos.filter((rel) => {
    const alvo = path.join(raiz, rel);
    return !fs.existsSync(alvo) || !fs.statSync(alvo).isFile();
  });

  const espera = (ms) => { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch (e) { /* sem Atomics: segue */ } };
  const fim = Date.now() + limite * 1000;
  for (;;) {
    // A CÓPIA É REFEITA A CADA VOLTA, e não só na primeira: a árvore de origem pode estar a
    // meio de uma reescrita, e uma cópia parcial não serve.
    try { fs.rmSync(raiz, { recursive: true, force: true }); } catch (e) { /* não existia */ }
    try { fs.cpSync(ORIGEM, raiz, { recursive: true }); } catch (e) { /* a origem pode estar a ser trocada */ }
    if (!faltam().length || Date.now() >= fim) break;
    espera(300);
  }

  return { raiz, faltando: faltam() };
}

module.exports = { copiarPublicacao, ORIGEM };

if (require.main === module) {
  const r = copiarPublicacao({ exigidos: process.argv.slice(2) });
  console.log('cópia em ' + r.raiz + (r.faltando.length ? ' — FALTAM: ' + r.faltando.join(', ') : ' — completa'));
  process.exit(r.faltando.length ? 2 : 0);
}

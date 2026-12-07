#!/usr/bin/env node
'use strict';

/*
 * provar-o-molho-do-estado.js — um estado deliberado não se anuncia como avaria.
 *
 * O DEFEITO, medido por ela a 07/12/2026. Com a escola **suspensa** — um estado que a casa pôs de
 * propósito —, mudar a paleta no Estúdio respondeu:
 *
 *     Erro: O acesso desta conta está suspenso: é possível ler o que já foi criado…
 *
 * A FRASE ESTAVA CERTA E O MOLHO ESTAVA ERRADO. Pintada de vermelho e prefixada com «Erro:», diz
 * «algo se partiu»; quem lê procura o defeito em vez de ler o que lhe é dito, e uma decisão de
 * negócio passa a parecer uma falha de software. As palavras dela: «na verdade não é uma mensagem
 * de erro. É uma mensagem de alerta. Isso eu acho que tem que mudar».
 *
 * O QUE SE MEDE, e é o que a torna durável:
 *   1. o ramo do `!d.ok` no `enviar` olha para o SINAL (`d.suspensa` / `d.expirada`) e usa o molho
 *      de aviso — não a frase, que é texto e muda;
 *   2. o molho `aviso` existe na folha, e com os papéis de alerta (não de falha);
 *   3. o servidor declara o sinal: o 402 do estado traz `suspensa: true` ou `expirada: true`.
 * Sem (3), (1) seria um ramo que nunca acontece.
 *
 *   node experimentos/provar-o-molho-do-estado.js
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const BASTIDORES = path.join(RAIZ, 'motor/servidor/bastidores.js');
const PRODUCAO = path.join(RAIZ, 'motor/servidor/producao.js');
const FOLHA = path.join(RAIZ, 'tools/templates/ciclo.css');

let ok = 0;
let ko = 0;
const provar = (rotulo, condicao, detalhe) => {
  if (condicao) { ok += 1; console.log('  ok    ' + rotulo); }
  else {
    ko += 1;
    console.log('  FALHA ' + rotulo + (detalhe === undefined ? '' : '  → '
      + JSON.stringify(detalhe).slice(0, 240)));
  }
};

const bastidores = fs.readFileSync(BASTIDORES, 'utf8');
const producao = fs.readFileSync(PRODUCAO, 'utf8');
const folha = fs.readFileSync(FOLHA, 'utf8');

console.log('\n1 · o `enviar` distingue estado de avaria');
/* A LINHA É ESTREITA DE PROPÓSITO: procura-se o ramo, e não «a palavra aviso no ficheiro» — que
 * passaria a verde com um comentário. */
const ramoAviso = /if\s*\(d\.suspensa\s*\|\|\s*d\.expirada\)\s*\{\s*recado\("aviso"/.exec(bastidores);
provar('o ramo do `!d.ok` manda o estado para `recado("aviso", …)`', Boolean(ramoAviso),
  ramoAviso ? ramoAviso[0].slice(0, 90) : '(não encontrado)');
provar('e o mesmo ramo olha para o SINAL, e não para o texto da frase',
  /if\s*\(d\.suspensa\s*\|\|\s*d\.expirada\)/.test(bastidores));
provar('e o erro genérico continua a ser erro (não se pintou tudo de aviso)',
  /recado\("erro",\s*"Erro: "\s*\+\s*\(d\.erro/.test(bastidores));

console.log('\n2 · o servidor declara o sinal do 402');
provar('o estado comercial devolve `suspensa: true`', /suspensa:\s*true/.test(producao));
provar('e a expiração devolve `expirada: true`', /expirada:\s*true/.test(producao));
provar('os dois são 402, e não 403 (não é «não tens permissão»)',
  /status:\s*402/.test(producao));

console.log('\n3 · o molho de aviso existe na folha, e é de alerta');
provar('a folha desenha `.res.aviso`', /^\.res\.aviso \{/m.test(folha));
const linhaAviso = (folha.match(/^\.res\.aviso \{[^}]*\}/m) || [''])[0];
provar('e usa os papéis de ALERTA, não os de falha',
  /--alerta/.test(linhaAviso) && !/--falha/.test(linhaAviso), linhaAviso.slice(0, 100));

console.log('\n' + ok + ' ok, ' + ko + ' falha(s)');
process.exit(ko ? 1 : 0);

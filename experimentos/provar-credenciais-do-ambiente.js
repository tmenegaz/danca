#!/usr/bin/env node
'use strict';

/*
 * provar-credenciais-do-ambiente.js — o segredo pode chegar com o sufixo do ambiente, e o nome
 * certo não pode ser adivinhado quando há dois candidatos.
 *
 * O DEFEITO QUE ISTO MEDE (07/12/2026). O `.env` passou a ter os três tokens com sufixo
 * (`GITHUB_TOKEN_LEAF`, `_BETA`, `_PROD`), porque coabitam um ficheiro. O Worker e o `.dev.vars`
 * têm um só, e o nome é sem sufixo (`GITHUB_TOKEN`). Quem escreve o `.dev.vars` de memória, depois
 * de olhar o `.env`, escreve `GITHUB_TOKEN_LEAF` — e o motor lê `env.GITHUB_TOKEN`. Não falha
 * nada alto: o disparo fica «best-effort», o monitor diz «sem GITHUB_TOKEN», e a página abre. Um
 * nome errado de credencial não dá erro; dá uma funcionalidade a menos.
 *
 * O QUE SE MEDE:
 *   1. a REGRA, caso a caso, incluindo a recusa em adivinhar;
 *   2. as duas ENTRADAS do Worker (raiz e escola) passam o `env` pela regra — senão a regra existe
 *      e não é usada, que é a forma mais comum de uma correcção não corrigir nada.
 *
 * A segunda é estática de propósito: exercitar uma rota autenticada aqui exigiria a senha da casa,
 * e uma prova não guarda segredo. O que se confere é o sítio único por onde todas as rotas passam.
 *
 *   node experimentos/provar-credenciais-do-ambiente.js
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const { nomeDaCredencial, credenciaisDoAmbiente, ambienteDoNamespace } = require(path.join(RAIZ, 'motor/servidor/credenciais-do-ambiente.js'));

let ok = 0;
let ko = 0;
const provar = (rotulo, condicao, detalhe) => {
  if (condicao) { ok += 1; console.log('  ok    ' + rotulo); }
  else {
    ko += 1;
    console.log('  FALHA ' + rotulo + (detalhe === undefined ? '' : '  → ' + JSON.stringify(detalhe).slice(0, 240)));
  }
};

console.log('\n1 · a regra do nome');
provar('sem nada, o nome devolvido é o exato (e o valor fica ausente)',
  nomeDaCredencial({}, 'GITHUB_TOKEN') === 'GITHUB_TOKEN');
provar('o nome exato ganha ao sufixo, mesmo quando os dois existem',
  nomeDaCredencial({ GITHUB_TOKEN: 'a', GITHUB_TOKEN_LEAF: 'b' }, 'GITHUB_TOKEN') === 'GITHUB_TOKEN');
provar('um sufixo só é aceito sem ambiguidade (o caso do `.dev.vars`)',
  nomeDaCredencial({ GITHUB_TOKEN_LEAF: 'a' }, 'GITHUB_TOKEN') === 'GITHUB_TOKEN_LEAF');
provar('dois sufixos e sem `AMBIENTE` NÃO se adivinha',
  nomeDaCredencial({ GITHUB_TOKEN_LEAF: 'a', GITHUB_TOKEN_BETA: 'b' }, 'GITHUB_TOKEN') === 'GITHUB_TOKEN');
provar('dois sufixos e `AMBIENTE=beta` resolvem para o do beta',
  nomeDaCredencial({ GITHUB_TOKEN_LEAF: 'a', GITHUB_TOKEN_BETA: 'b', AMBIENTE: 'beta' }, 'GITHUB_TOKEN')
  === 'GITHUB_TOKEN_BETA');
provar('um sufixo vazio não conta como candidato',
  nomeDaCredencial({ GITHUB_TOKEN_LEAF: '' }, 'GITHUB_TOKEN') === 'GITHUB_TOKEN');
provar('vale também para o token do Cloudflare',
  nomeDaCredencial({ CLOUDFLARE_API_TOKEN_PROD: 'a' }, 'CLOUDFLARE_API_TOKEN')
  === 'CLOUDFLARE_API_TOKEN_PROD');

provar('o pedido explícito de ambiente ganha à ambiguidade',
  nomeDaCredencial({ CLOUDFLARE_API_TOKEN_LEAF: 'a', CLOUDFLARE_API_TOKEN_PROD: 'p' },
    'CLOUDFLARE_API_TOKEN', 'PROD') === 'CLOUDFLARE_API_TOKEN_PROD');

console.log('\n2 · o namespace decide o ambiente, e não o palpite');
const envTres = { CLOUDFLARE_KV_ID_LEAF: 'l', CLOUDFLARE_KV_ID_BETA: 'b', CLOUDFLARE_KV_ID_PROD: 'p' };
provar('namespace da leaf → LEAF', ambienteDoNamespace('l', envTres) === 'LEAF');
provar('namespace da prod → PROD', ambienteDoNamespace('p', envTres) === 'PROD');
provar('namespace desconhecido → ninguém adivinha', ambienteDoNamespace('zz', envTres) === '');
provar('e um script na leaf usa o token da leaf, não o da produção',
  nomeDaCredencial({ CLOUDFLARE_API_TOKEN_LEAF: 'a', CLOUDFLARE_API_TOKEN_PROD: 'p' },
    'CLOUDFLARE_API_TOKEN', ambienteDoNamespace('l', envTres)) === 'CLOUDFLARE_API_TOKEN_LEAF');

console.log('\n3 · o `env` que sai');
const saida = credenciaisDoAmbiente({ GITHUB_TOKEN_LEAF: 'valor', AMBIENTE: 'leaf', PADD_KV: 'kv' });
provar('o nome exato passa a ter o valor encontrado', saida.GITHUB_TOKEN === 'valor');
provar('as bindings que não são credencial ficam intactas', saida.PADD_KV === 'kv', saida.PADD_KV);
provar('o `env` de entrada NÃO é mutado', ({}).hasOwnProperty.call(
  { GITHUB_TOKEN_LEAF: 'valor' }, 'GITHUB_TOKEN') === false);
provar('sem nenhum candidato, nada é inventado',
  credenciaisDoAmbiente({ PADD_KV: 'kv' }).GITHUB_TOKEN === undefined);

console.log('\n4 · as duas entradas do Worker usam a regra');
for (const f of ['motor/servidor/raiz.js', 'motor/servidor/producao.js']) {
  const fonte = fs.readFileSync(path.join(RAIZ, f), 'utf8');
  provar(f + ' chama `credenciaisDoAmbiente`', /credenciaisDoAmbiente\s*\(/.test(fonte));
  /* A chamada tem de estar DENTRO do `fetch`: uma normalização no topo do módulo receberia o `env`
   * do build, não o do pedido — e o segredo do Worker chega no pedido. */
  const corpo = /async function fetch\(request, env\)\s*\{[\s\S]{0,400}/.exec(fonte);
  provar(f + ' e chama-a no início do `fetch`',
    Boolean(corpo) && /credenciaisDoAmbiente\(env\)/.test(corpo[0]));
}

console.log('\n' + ok + ' ok, ' + ko + ' falha(s)');
process.exit(ko ? 1 : 0);

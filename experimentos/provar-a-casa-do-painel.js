#!/usr/bin/env node
'use strict';

/*
 * provar-a-casa-do-painel.js — o painel diz em que ambiente está, e não inventa nenhum.
 *
 * O DEFEITO QUE ISTO PRENDE (07/12/2026). O painel é o MESMO código nos três ambientes, e era o
 * mesmo HTML **byte a byte** — medido: 134 537 bytes idênticos na leaf, no beta e na produção.
 * Nada no ecrã dizia onde se estava. Quem abre três separadores edita naquele que acha que é a
 * leaf e está no da produção, e não há aviso nenhum: é a mesma classe de engano que o
 * `por: "host"` resolveu para as escolas.
 *
 * AS TRÊS COISAS QUE SE MEDEM, e cada uma falha de uma maneira diferente:
 *
 *   1. O DISTINTIVO SAI, e diz a casa certa. Vem da `var` do Worker.
 *   2. SEM A `var`, NÃO SAI NADA. Uma casa inventada é pior do que casa nenhuma: um distintivo a
 *      dizer «Leaf» num Worker de produção mente com toda a confiança. E um valor desconhecido
 *      (`staging`) também não é aceito.
 *   3. A PÁGINA PÚBLICA NÃO O LEVA. Quem a abre não tem de saber em que ambiente o sistema corre;
 *      dizê-lo ali é informação da casa dada a quem passa.
 *
 * E a peça é da folha: `.casa` está em `tools/templates/ciclo.css`, com as três cores em papéis
 * (`--casa-leaf`, `--casa-beta`, `--casa-prod`) — nenhum consumidor declara um hex.
 *
 *   node experimentos/provar-a-casa-do-painel.js
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const raiz = require(path.join(RAIZ, 'motor/servidor/raiz.js'));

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

/* O `ASSETS` falso devolve a página do painel, como o verdadeiro. O HTML é mínimo de propósito: o
 * que se mede é onde o distintivo entra, não a página inteira. */
const PAGINA = '<!doctype html><html><body>'
  + '<span class="topo-marca">logomarca</span><h1>Sistema Lastro</h1>'
  + '</body></html>';

function envCom(extra) {
  return Object.assign({
    SENHA_RAIZ: 'segredo',
    ASSETS: {
      fetch: async () => new Response(PAGINA, {
        status: 200, headers: { 'Content-Type': 'text/html;charset=utf-8' },
      }),
    },
  }, extra || {});
}

const autorizacao = {
  Authorization: 'Basic ' + Buffer.from('tmenegaz:segredo').toString('base64'),
};

async function pedirPagina(env, host) {
  const r = await raiz.fetch(new Request('https://' + (host || 'danca.lastro-leaf.workers.dev') + '/',
    { headers: autorizacao }), env);
  return r.text();
}

(async () => {
  console.log('\n1 · o distintivo sai, com a casa certa');
  for (const casa of ['leaf', 'beta', 'prod']) {
    const html = await pedirPagina(envCom({ AMBIENTE: casa }));
    provar('AMBIENTE=' + casa + ' → distintivo data-casa="' + casa + '"',
      html.indexOf('data-casa="' + casa + '"') !== -1,
      (html.match(/<span class="casa"[^>]*>/) || [])[0]);
  }

  console.log('\n2 · o distintivo vem ANTES da logomarca');
  {
    const html = await pedirPagina(envCom({ AMBIENTE: 'beta' }));
    const iCasa = html.indexOf('class="casa"');
    const iMarca = html.indexOf('class="topo-marca"');
    provar('a casa está antes da marca', iCasa !== -1 && iMarca !== -1 && iCasa < iMarca,
      { iCasa, iMarca });
  }

  console.log('\n3 · sem a `var`, ou com um valor que não é casa, NÃO SE INVENTA NADA');
  for (const [rotulo, env] of [
    ['sem AMBIENTE', envCom({})],
    ['AMBIENTE vazio', envCom({ AMBIENTE: '' })],
    ['AMBIENTE desconhecido (staging)', envCom({ AMBIENTE: 'staging' })],
  ]) {
    const html = await pedirPagina(env);
    provar(rotulo + ' → nenhuma casa desenhada', html.indexOf('class="casa"') === -1,
      (html.match(/<span class="casa"[^>]*>/) || [])[0] || '(nenhuma)');
  }

  console.log('\n4 · a página pública não leva o distintivo');
  {
    /* O modo público é o mesmo `servirAPagina` com outro `modo`. O host público é o que o decide —
     * e a asserção é que a casa lá não aparece, mesmo com a `var` certa. */
    const html = await pedirPagina(envCom({ AMBIENTE: 'prod' }), 'lastro.padd.com.br');
    provar('no endereço público a casa não aparece', html.indexOf('class="casa"') === -1,
      (html.match(/<span class="casa"[^>]*>/) || [])[0] || '(nenhuma)');
  }

  console.log('\n5 · a peça é da folha, e fala por papel');
  {
    const folha = fs.readFileSync(path.join(RAIZ, 'tools/templates/ciclo.css'), 'utf8');
    provar('a folha desenha `.casa`', /^\.casa \{/m.test(folha));
    for (const casa of ['leaf', 'beta', 'prod']) {
      provar('e tem o seletor da casa ' + casa,
        new RegExp('\\.casa\\[data-casa="' + casa + '"\\]').test(folha));
    }
    provar('as três cores são papéis, não hex soltos no componente',
      /--casa-leaf:|--casa-beta:|--casa-prod:/.test(folha));
  }

  console.log('\n6 · os três configs declaram a casa, e o promotor troca-a');
  {
    const conf = fs.readFileSync(path.join(RAIZ, 'wrangler.danca.jsonc'), 'utf8');
    provar('o `wrangler.danca.jsonc` declara `AMBIENTE`', /"AMBIENTE":\s*"[a-z]+"/.test(conf));
    const { ajustarConfiguracao } = require(path.join(RAIZ, 'tools/promover.js'));
    const base = conf.replace(/"CLOUDFLARE_ACCOUNT_ID":\s*"[0-9a-f]{32}"/,
      '"CLOUDFLARE_ACCOUNT_ID": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"');
    const factos = {
      kvLeaf: (/"id":\s*"([0-9a-f]{32})"/.exec(conf) || [])[1],
      kvBeta: 'b'.repeat(32), kvProd: 'c'.repeat(32), subdominioBeta: 'lastro-beta',
      contaLeaf: 'a'.repeat(32), contaBeta: 'b'.repeat(32), contaProd: 'c'.repeat(32),
    };
    for (const alvo of ['beta', 'prod']) {
      const out = ajustarConfiguracao(base, alvo, factos);
      const casa = (/"AMBIENTE":\s*"([a-z]+)"/.exec(out) || [])[1];
      provar('promovido para ' + alvo + ' → AMBIENTE=' + alvo, casa === alvo, casa);
    }
  }

  console.log('\n' + ok + ' ok, ' + ko + ' falha(s)');
  process.exit(ko ? 1 : 0);
})().catch((e) => {
  console.error('provar-a-casa-do-painel: ' + (e && e.message ? e.message : e));
  process.exit(1);
});

#!/usr/bin/env node
'use strict';

/*
 * provar-repo-por-ambiente.js — cada ambiente fala com o repositório DELE (06/12/2026).
 *
 * O QUE ESTAVA ERRADO, e não era hipótese. O repositório do GitHub vivia escrito à mão em **41
 * sítios** do `motor/` — `dono: 'tmenegaz', repo: 'danca'`. Enquanto houve um ambiente só, era
 * verdade por acidente. Com o beta, é falso: um professor que gerasse um ciclo lá dispararia os
 * workflows **no repositório da leaf**, com o token da leaf, e o PO e o lançamento de um ensaio
 * seriam escritos na casa de desenvolvimento. Medido sem tocar no GitHub, trocando o parâmetro:
 * `repo: 'danca'` e `repo: 'danca-beta'` produzem URLs diferentes, e o mecanismo sempre esteve
 * certo — o valor passado é que não.
 *
 * O QUE ESTA PROVA AFIRMA, e a ordem importa porque a terceira é a que impede um falso verde:
 *
 *   1. NENHUM LITERAL VOLTOU. Varre o `motor/` **fora de comentários** à procura de
 *      `dono: 'tmenegaz'` / `repo: 'danca'` em código. É a afirmação que envelhece melhor: se
 *      alguém acrescentar um chamador novo à maneira antiga, ela reprova.
 *
 *   2. CADA AMBIENTE TEM A SUA CONFIGURAÇÃO. Todo `wrangler.*.jsonc` deste repositório declara
 *      `GITHUB_DONO` e `GITHUB_REPO` — porque é a omissão que faz a leaf funcionar sem config, e é
 *      a config que impede a omissão de mentir no beta.
 *
 *   3. O CAMINHO INTEIRO, EXERCITADO. Não basta a função devolver o nome certo: o que se mede é a
 *      **URL que sai**. A prova substitui o `fetch` global, corre o `criarDisparador` com o `env`
 *      do beta e com o da leaf, e exige `/repos/tmenegaz/danca-beta/` e `/repos/tmenegaz/danca/`.
 *
 *   4. E O PROMOTOR TROCA-O. Uma config do beta que chegasse lá a dizer `danca` anulava tudo o
 *      resto. Mede-se o `ajustarConfiguracao` do `tools/promover.js` nos dois destinos.
 *
 *   5. A SONDA QUE SE VÊ FALHAR. A varredura da §1 é exercitada contra um texto COM o literal, e
 *      tem de o encontrar. Uma varredura que só se viu passar não é uma varredura — é uma linha com
 *      boas intenções, e esta casa já pagou três vezes por isso.
 *
 *   node experimentos/provar-repo-por-ambiente.js
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const MOTOR = path.join(RAIZ, 'motor');

let ok = 0;
let ko = 0;
const provar = (rotulo, condicao, detalhe) => {
  if (condicao) { ok += 1; console.log('  ok    ' + rotulo); }
  else {
    ko += 1;
    console.log('  FALHA ' + rotulo + (detalhe === undefined ? '' : '  → '
      + JSON.stringify(detalhe).slice(0, 300)));
  }
};

/** Os `.js` do motor, recursivo. */
function jsDoMotor(dir = MOTOR) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...jsDoMotor(abs));
    else if (e.name.endsWith('.js')) out.push(abs);
  }
  return out;
}

/**
 * O CÓDIGO SEM OS COMENTÁRIOS — e a distinção é o ponto todo.
 *
 * O módulo `ambiente-do-github.js` **tem** de poder escrever o literal: é ele que documenta o
 * defeito que veio corrigir, e um docblock que não possa nomear o que critica é um docblock inútil.
 * O que não pode é o literal voltar a ser CÓDIGO. Por isso a varredura tira os comentários de bloco
 * e de linha antes de procurar — e não exclui ficheiros por nome, que seria a prova a proteger-se a
 * si mesma.
 */
function semComentarios(texto) {
  const linhas = String(texto).split('\n');
  const saida = [];
  let dentroDeBloco = false;
  for (const linha of linhas) {
    let l = linha;
    if (dentroDeBloco) {
      const fim = l.indexOf('*/');
      if (fim === -1) { saida.push(''); continue; }
      l = l.slice(fim + 2);
      dentroDeBloco = false;
    }
    /* Um bloco que abre nesta linha: o que vem depois do `/*` não é código. Não se trata o caso do
     * `/*` dentro de uma string — não existe neste repositório, e fingir que se resolve seria pior
     * do que dizer que não se resolve. */
    const abre = l.indexOf('/*');
    if (abre !== -1) {
      const fecha = l.indexOf('*/', abre + 2);
      if (fecha === -1) { dentroDeBloco = true; l = l.slice(0, abre); }
      else l = l.slice(0, abre) + l.slice(fecha + 2);
    }
    const duasBarras = l.indexOf('//');
    if (duasBarras !== -1) l = l.slice(0, duasBarras);
    saida.push(l);
  }
  return saida.join('\n');
}

/** A varredura, numa função — é ela que a §5 exercita contra um texto que TEM o defeito. */
/* A VARRE DURA TRÊS COISAS, e a terceira entrou a 07/12/2026: a CONTA do Cloudflare. Ela estava
 * escrita à mão em `raiz.js` — a da produção — e por isso o painel da leaf respondia «not
 * authorized for that account», com o token certo nas mãos. Mesma família, mesma cura. */
const LITERAL = /dono:\s*'tmenegaz'|repo:\s*'danca'|accountId:\s*'[0-9a-f]{32}'/;
function varrer(texto) {
  return semComentarios(texto).split('\n')
    .map((l, i) => ({ linha: i + 1, texto: l.trim() }))
    .filter((l) => LITERAL.test(l.texto));
}

(function main() {
  console.log('\n1 · nenhum literal do repositório voltou ao código do motor');
  const achados = [];
  for (const f of jsDoMotor()) {
    for (const l of varrer(fs.readFileSync(f, 'utf8'))) {
      achados.push(path.relative(RAIZ, f) + ':' + l.linha + '  ' + l.texto.slice(0, 70));
    }
  }
  provar('nenhum `dono: \'tmenegaz\'` nem `repo: \'danca\'` em código', achados.length === 0,
    achados.slice(0, 6));

  console.log('\n2 · cada ambiente declara o seu repositório na configuração');
  const configs = execFileSync('git', ['ls-files', '*.jsonc'], { cwd: RAIZ, encoding: 'utf8' })
    .split('\n').filter(Boolean);
  provar('há configurações para conferir', configs.length > 0, configs);
  const semVar = [];
  for (const c of configs) {
    const t = fs.readFileSync(path.join(RAIZ, c), 'utf8');
    if (!/"GITHUB_DONO"\s*:\s*"/.test(t) || !/"GITHUB_REPO"\s*:\s*"/.test(t)) semVar.push(c);
  }
  provar('todas declaram `GITHUB_DONO` e `GITHUB_REPO`', semVar.length === 0, semVar);

  console.log('\n3 · a URL que sai é a do ambiente — exercitada, não deduzida');
  const { doGitHub } = require(path.join(MOTOR, 'servidor/ambiente-do-github.js'));
  const { criarDisparador } = require(path.join(MOTOR, 'servidor/disparar.js'));
  const envDaLeaf = { GITHUB_DONO: 'tmenegaz', GITHUB_REPO: 'danca' };
  const envDoBeta = { GITHUB_DONO: 'tmenegaz', GITHUB_REPO: 'danca-beta' };

  provar('sem configuração, usa o repositório da LEAF (a origem)',
    doGitHub({}).repo === 'danca' && doGitHub({}).dono === 'tmenegaz', doGitHub({}));
  provar('com a config do beta, usa o do BETA',
    doGitHub(envDoBeta).repo === 'danca-beta', doGitHub(envDoBeta));

  const fetchOriginal = globalThis.fetch;
  const urls = [];
  globalThis.fetch = async (u) => { urls.push(String(u)); return new Response('', { status: 204 }); };
  (async () => {
    for (const [nome, env, esperado] of [
      ['leaf', envDaLeaf, '/repos/tmenegaz/danca/'],
      ['beta', envDoBeta, '/repos/tmenegaz/danca-beta/'],
    ]) {
      urls.length = 0;
      const { dono, repo } = doGitHub(env);
      const disparar = criarDisparador({ token: 'x', dono, repo, workflow: 'gerar-ciclo.yml' });
      try { await disparar({ professor: 'p', ciclo: '01', escola: 'breu' }); } catch (e) { /* a URL já saiu */ }
      const chamada = urls[0] || '';
      provar('o disparo do ' + nome + ' chama ' + esperado, chamada.indexOf(esperado) !== -1, chamada);
    }
    globalThis.fetch = fetchOriginal;

    console.log('\n4 · o promotor troca o repositório ao promover');
    const { ajustarConfiguracao } = require(path.join(RAIZ, 'tools/promover.js'));
    /* A FIXTURE TEM DE SER COERENTE (07/12/2026). O promotor passou a LER de que ambiente é a
     * configuração, pelo namespace que lá está — e com a config real e ids inventados ele recusa,
     * com razão («não sei de que ambiente é esta configuração»). Aqui o id real é trocado pelo
     * inventado, para a prova continuar hermética (não depende do `.env`) e coerente. O id real
     * lê-se do próprio ficheiro; escrevê-lo à mão seria a mesma armadilha por outra porta. */
    const bruto = fs.readFileSync(path.join(RAIZ, 'wrangler.danca.jsonc'), 'utf8');
    /* Sem tecto de distância: o bloco do `PADD_KV` tem onze linhas de comentário pelo meio, e um
     * `{0,400}` media o comentário em vez do id. O `*?` preguiçoso pára no primeiro `id` depois da
     * chave — que é o do namespace. */
    const idReal = (/"kv_namespaces"[\s\S]*?"id":\s*"([0-9a-f]{32})"/.exec(bruto) || [])[1];
    provar('o id do KV da leaf lê-se do `wrangler.danca.jsonc`', Boolean(idReal), idReal);
    /* E A CONTA REAL TAMBÉM, pelo mesmo motivo: a fixture tem de ser coerente com ela própria. O
     * id da conta lê-se do ficheiro (escrevê-lo à mão seria a mesma armadilha por outra porta). */
    const contaReal = (/"CLOUDFLARE_ACCOUNT_ID":\s*"([0-9a-f]{32})"/.exec(bruto) || [])[1];
    provar('o id da conta lê-se do `wrangler.danca.jsonc`', Boolean(contaReal), contaReal);
    const base = bruto.split(idReal).join('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')
      .split(contaReal).join('dddddddddddddddddddddddddddddddd');
    /* AS CONTAS TAMBÉM, e inventadas como os namespaces: o promotor recusa quando faltam, e é o
     * comportamento certo — a asserção da §4 é sobre o REPOSITÓRIO, e as contas existem só para a
     * configuração poder ser ajustada. */
    const factos = { kvLeaf: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', kvBeta: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
      kvProd: 'cccccccccccccccccccccccccccccccc', subdominioBeta: 'lastro-beta',
      contaLeaf: 'dddddddddddddddddddddddddddddddd', contaBeta: 'eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee',
      contaProd: 'ffffffffffffffffffffffffffffffff' };
    const doBeta = ajustarConfiguracao(base, 'beta', factos);
    const daProd = ajustarConfiguracao(base, 'prod', factos);
    const repoDe = (t) => (t.match(/"GITHUB_REPO"\s*:\s*"([a-z-]+)"/) || [])[1];
    provar('a config do beta diz `danca-beta`', repoDe(doBeta) === 'danca-beta', repoDe(doBeta));
    provar('a config da prod diz `danca-prod`', repoDe(daProd) === 'danca-prod', repoDe(daProd));

    /* ── 4b. A CONTA DO CLOUDFLARE TAMBÉM É DO AMBIENTE ─────────────────────────────────────
     * Medido a 07/12/2026, e o sintoma foi «o GraphQL respondeu com erro: not authorized for that
     * account» no painel da leaf — com o token certo instalado no Worker. A conta PERGUNTADA era a
     * da produção, escrita à mão em `raiz.js`. Nada falhava alto: o painel abria e dizia que não
     * mediu. */
    console.log('\n4b · a conta do Cloudflare é do ambiente, e o promotor troca-a');
    const fonte = fs.readFileSync(path.join(RAIZ, 'motor/servidor/raiz.js'), 'utf8');
    provar('o `raiz.js` lê a conta do `env`',
      /contaDoCloudflare\s*\(env\)/.test(fonte));
    const daConta = (t) => (t.match(/"CLOUDFLARE_ACCOUNT_ID":\s*"([0-9a-f]{32})"/) || [])[1];
    const contaDoBeta = daConta(ajustarConfiguracao(base, 'beta', factos));
    const contaDaProd = daConta(ajustarConfiguracao(base, 'prod', factos));
    provar('o beta leva a conta do beta', contaDoBeta === factos.contaBeta, contaDoBeta);
    provar('a prod leva a conta da prod', contaDaProd === factos.contaProd, contaDaProd);
    provar('e as duas são diferentes (a troca não é cosmética)', contaDoBeta !== contaDaProd);
    let recusaConta = false;
    try {
      ajustarConfiguracao(base, 'prod', Object.assign({}, factos, { contaProd: '' }));
    } catch (e) { recusaConta = /falta o id da conta/.test(e.message); }
    provar('sem o id da conta no `.env` o promotor RECUSA, em vez de adivinhar', recusaConta);

    console.log('\n5 · a sonda vê o defeito quando ele lá está (senão a §1 não mede nada)');
    const comDefeito = 'function f(env) {\n'
      + "  return criarEscritorDePO({ dono: 'tmenegaz', repo: 'danca', ref: 'main' });\n"
      + '}\n';
    const emComentario = '/* era dono: \'tmenegaz\', repo: \'danca\' — corrigido */\n'
      + "const x = doGitHub(env);\n";
    provar('a varredura ENCONTRA o literal em código', varrer(comDefeito).length > 0,
      varrer(comDefeito));
    provar('e NÃO o encontra dentro de um comentário (é a diferença que permite documentar o defeito)',
      varrer(emComentario).length === 0, varrer(emComentario));
    provar('e o literal partido por linhas também é apanhado',
      varrer("const o = {\n  dono: 'tmenegaz',\n  repo: 'danca',\n};\n").length > 0,
      varrer("const o = {\n  dono: 'tmenegaz',\n  repo: 'danca',\n};\n").length);

    console.log('\n' + ok + ' ok, ' + ko + ' falha(s)');
    process.exit(ko === 0 ? 0 : 1);
  })();
})();

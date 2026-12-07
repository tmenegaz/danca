#!/usr/bin/env node
'use strict';

/*
 * provar-a-cota-do-dono.js — o «usado no mês» é do DONO, e o painel diz de que âmbito é o número.
 *
 * O DEFEITO QUE ISTO PRENDE (07/12/2026). A fatura do GitHub é do DONO e cobre os três
 * repositórios numa conta só — medido: 196 no `danca`, 8 no `danca-beta`, 6 no `danca-prod`, todos
 * na mesma resposta. O painel mostra **um** número, portanto o número do mês é a soma dos três.
 *
 * O QUE FALTAVA, e são duas coisas diferentes:
 *
 *   1. O DISCRIMINADO. A fatura traz `repositoryName` em cada linha, e o painel não o usava: quem
 *      olhasse o painel da leaf via 196 e não tinha como saber que o mês era 210.
 *   2. O ÂMBITO. Quando a fatura não se pode ler, o número cai na REGRA — que conta os `runs` de
 *      **um** repositório. Um 196 certo com o âmbito errado é a mesma família do «sem apelido em
 *      todas as fichas»: um número que parece medido e não é o que se pergunta.
 *
 * A ASSERÇÃO CENTRAL é a igualdade que impede um painel de mostrar um total que não é a soma das
 * partes que ele próprio desenha: `soma(porRepositorio) === minutos`.
 *
 *   node experimentos/provar-a-cota-do-dono.js
 */

const path = require('path');

const RAIZ = path.join(__dirname, '..');
const monitoramento = require(path.join(RAIZ, 'motor/nucleo/monitoramento.js'));

let ok = 0;
let ko = 0;
const provar = (rotulo, condicao, detalhe) => {
  if (condicao) { ok += 1; console.log('  ok    ' + rotulo); }
  else {
    ko += 1;
    console.log('  FALHA ' + rotulo + (detalhe === undefined ? '' : '  → '
      + JSON.stringify(detalhe).slice(0, 260)));
  }
};

const AGORA = '2026-12-07T12:00:00Z';
const linha = (repo, minutos, preco = 0.006) => ({
  quando: '2026-12-01', produto: 'Actions', sku: 'Actions Linux', unidade: 'minutes',
  quantidade: minutos, precoUnitario: preco,
  bruto: minutos * preco, desconto: minutos * preco, liquido: 0, repositorio: repo,
});
/* Os números da fatura real de dezembro, medidos hoje. */
const DA_FATURA = [linha('danca', 196), linha('danca-beta', 8), linha('danca-prod', 6)];
const umRun = [{ id: 1, name: 'Publicar o sistema', created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-01T10:01:00Z', status: 'completed', conclusion: 'success' }];

const comFatura = (extra) => monitoramento.resumirGithub(Object.assign({
  runs: umRun, jobsPorRun: {}, desde: '2026-12-01', agora: AGORA, repositorioPublico: false,
  facturado: { ok: true, linhas: DA_FATURA },
}, extra || {}));

const semFatura = (extra) => monitoramento.resumirGithub(Object.assign({
  runs: umRun, jobsPorRun: {}, desde: '2026-12-01', agora: AGORA, repositorioPublico: false,
  facturado: { ok: false, motivo: 'o token não pode ler a facturação' },
}, extra || {}));

console.log('\n1 · com a fatura, o mês é do dono e o discriminado soma o total');
{
  const g = comFatura();
  provar('a fonte é a fatura', g.fonteDoGasto === 'factura', g.fonteDoGasto);
  provar('o âmbito é `dono` (a fatura cobre os repositórios todos)', g.escopo === 'dono', g.escopo);
  provar('o total é a soma dos três repositórios, e não o de um deles',
    g.gastos === 210, g.gastos);
  provar('o discriminado tem os três', g.porRepositorio.length === 3,
    g.porRepositorio.map((r) => r.repositorio));
  /* A ASSERÇÃO QUE IMPEDE UM PAINEL INCOERENTE CONSIGO PRÓPRIO. */
  const soma = g.porRepositorio.reduce((a, r) => a + r.minutos, 0);
  provar('e a soma do discriminado é exactamente o «usado no mês»', soma === g.gastos,
    { soma, gastos: g.gastos });
  provar('a ordem é do que mais gasta para o que menos',
    g.porRepositorio[0].repositorio === 'danca'
    && g.porRepositorio[2].repositorio === 'danca-prod',
    g.porRepositorio.map((r) => r.repositorio));
  provar('cada linha traz os minutos e o valor, e não só o nome',
    g.porRepositorio.every((r) => Number.isFinite(r.minutos) && Number.isFinite(r.brutoUsd)));
}

console.log('\n2 · sem a fatura, o âmbito é UM repositório — e o painel di-lo');
{
  const g = semFatura();
  provar('a fonte é a regra', g.fonteDoGasto === 'regra', g.fonteDoGasto);
  provar('e o âmbito é `repositorio`, não `dono`', g.escopo === 'repositorio', g.escopo);
  provar('o discriminado vem vazio — não há o que discriminar num repositório só',
    Array.isArray(g.porRepositorio) && g.porRepositorio.length === 0, g.porRepositorio);
  /* O NÚMERO CONTINUA A SER O QUE É; o que muda é o âmbito declarado ao lado dele. */
  provar('e o número da regra continua a existir (não desaparece por não haver fatura)',
    Number.isFinite(g.gastos), g.gastos);
}

console.log('\n3 · a fatura de um repositório só não se confunde com a do dono');
{
  /* O CASO QUE APANHA UM `porRepositorio` CONSTRUÍDO A PARTIR DE UMA LISTA ERRADA: com um só
   * repositório na fatura, o total tem de ser o desse repositório — não 210 de uma constante. */
  const g = comFatura({ facturado: { ok: true, linhas: [linha('danca', 42)] } });
  provar('um repositório na fatura → o mês é 42', g.gastos === 42, g.gastos);
  provar('e o discriminado tem uma linha', g.porRepositorio.length === 1, g.porRepositorio);
  provar('e a soma bate na mesma', g.porRepositorio[0].minutos === g.gastos);
}

console.log('\n4 · o painel desenha o âmbito e o discriminado');
{
  const fs = require('fs');
  const html = fs.readFileSync(path.join(RAIZ, 'motor/servidor/painel-html.js'), 'utf8');
  provar('o painel lê `g.escopo`', /g\.escopo\s*===\s*'dono'/.test(html));
  provar('o painel lê `g.porRepositorio`', /g\.porRepositorio/.test(html));
  /* E DIZ O QUE É, em vez de deixar o número solto. */
  provar('e diz que o mês é do dono', /dono<\/strong> e cobre os repositórios todos|mês é <strong>do dono/.test(html));
  provar('e diz que, sem fatura, o número é de um repositório só',
    /só <strong>este repositório|este repositório<\/strong>/.test(html));
}

console.log('\n' + ok + ' ok, ' + ko + ' falha(s)');
process.exit(ko ? 1 : 0);

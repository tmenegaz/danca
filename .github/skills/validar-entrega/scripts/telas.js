'use strict';

/**
 * telas.js — os cenários de interface, medidos no navegador (01/12/2026, Fase 3).
 *
 * O QUE ELE ACRESCENTA AO `validar.js`. As provas medem o que o núcleo devolve e o que a marcação
 * contém; o `jsdom` mede o que o script faz sobre o DOM. Nenhum dos dois mede o que **aparece**:
 * a folha aplicada, a coluna que não cabe, o botão que fica debaixo do rodapé, o `404` que deixa o
 * script sem a função que ele chama. Esta camada mede isso, e guarda a prova visual em disco.
 *
 * O QUE ELE NÃO FAZ. Não decide se a tela está bonita — isso é decisão de quem lê. Ele mede a
 * geometria, colhe as três falhas que uma página deixa (`pageerror`, erro de consola, HTTP ≥ 400),
 * grava a tela, e diz o que mediu.
 *
 * UM CENÁRIO É UM MÓDULO, e o contrato é pequeno de propósito:
 *
 *   { nome, descricao, larguras, montar(), verificar(page) }
 *
 *   · `montar()` devolve `{ html, rotas }` — a marcação que o motor produz AGORA (nunca uma cópia
 *     em ficheiro, que envelhece em silêncio) e as respostas de `/api/*` que o cenário declara;
 *   · `verificar(page)` devolve uma lista de `{ rotulo, ok, detalhe }`, medida na página já
 *     carregada. A verificação vê a página REAL — com folha, com script, com viewport.
 *
 * UM CENÁRIO SEM CHROME É **NÃO EXECUTADO**, e não reprovado: a biblioteca lança um erro marcado
 * com `naoExecutado`, e este runner traduz. É a mesma doutrina da skill (`references/estados.md`).
 *
 *   node .github/skills/validar-entrega/scripts/telas.js
 *   node .github/skills/validar-entrega/scripts/telas.js --cenario=financeiro --saida=/tmp/telas
 *   node .github/skills/validar-entrega/scripts/telas.js --json
 */

const fs = require('node:fs');
const path = require('node:path');

const bancada = require('./lib-bancada.js');

const PASTA_DE_CENARIOS = path.join(__dirname, 'cenarios');
const RAIZ = bancada.RAIZ;

function opcao(nome) {
  const arg = process.argv.find((a) => a === '--' + nome || a.startsWith('--' + nome + '='));
  if (arg === undefined) return undefined;
  if (arg !== '--' + nome) return arg.slice(nome.length + 3);
  const seguinte = process.argv[process.argv.indexOf(arg) + 1];
  return seguinte !== undefined && !seguinte.startsWith('--') ? seguinte : true;
}

const SO = opcao('cenario');
const JSON_SAIDA = opcao('json') === true;
const SAIDA = typeof opcao('saida') === 'string'
  ? path.resolve(RAIZ, opcao('saida'))
  : path.join(RAIZ, '.validacao', 'telas');

/** Os cenários declarados, por nome. O ficheiro é o nome: `financeiro.js` → `financeiro`. */
function cenarios() {
  if (!fs.existsSync(PASTA_DE_CENARIOS)) return [];
  return fs.readdirSync(PASTA_DE_CENARIOS)
    .filter((f) => f.endsWith('.js'))
    .map((f) => ({ nome: path.basename(f, '.js'), caminho: path.join(PASTA_DE_CENARIOS, f) }))
    .filter((c) => !SO || c.nome === SO)
    .sort((a, b) => a.nome.localeCompare(b.nome));
}

/** A primeira falha de uma lista de verificações, para a linha do resumo. */
function primeiraFalha(verificacoes) {
  const f = verificacoes.find((v) => !v.ok);
  return f ? f.rotulo + (f.detalhe === undefined ? '' : ' → ' + JSON.stringify(f.detalhe).slice(0, 160)) : null;
}

async function correrCenario(def) {
  const cenario = require(def.caminho);
  const larguras = Array.isArray(cenario.larguras) && cenario.larguras.length
    ? cenario.larguras : [1440, 1024, 390];
  const resultado = {
    nome: cenario.nome || def.nome,
    descricao: cenario.descricao || '',
    estado: 'aprovado',
    motivo: null,
    larguras,
    telas: [],
    verificacoes: [],
    falhasDeRede: [],
  };

  const montado = await cenario.montar();
  const servida = await bancada.servir({ html: montado.html, rotas: montado.rotas });
  let aberta = null;

  try {
    aberta = await bancada.abrir({ largura: larguras[0] });
    const colheita = bancada.recolher(aberta.page);
    try {
      for (const largura of larguras) {
        await aberta.page.setViewport({ width: largura, height: 900 });
        colheita.limpar();
        await aberta.page.goto(servida.base + '/', { waitUntil: 'load' });
        /* O QUE A PÁGINA FEZ DE ERRADO entra na verificação com a largura no rótulo: um defeito
         * que só aparece a 390px não é o mesmo defeito a 1440px, e a evidência tem de o dizer. */
        resultado.telas.push(await bancada.capturar(aberta.page, path.join(SAIDA, resultado.nome),
          resultado.nome, largura));
        resultado.verificacoes.push({
          rotulo: largura + 'px: a página carrega sem exceção',
          ok: colheita.excecoes.length === 0,
          detalhe: colheita.excecoes.slice(0, 3),
        });
        resultado.verificacoes.push({
          rotulo: largura + 'px: a consola não tem erros',
          ok: colheita.consola.length === 0,
          detalhe: colheita.consola.slice(0, 3),
        });
        resultado.verificacoes.push({
          rotulo: largura + 'px: nenhuma resposta HTTP ≥ 400',
          ok: colheita.http.length === 0,
          detalhe: colheita.http.slice(0, 5),
        });
        resultado.falhasDeRede.push(...colheita.http);

        if (typeof cenario.verificar === 'function') {
          // eslint-disable-next-line no-await-in-loop
          const doCenario = await cenario.verificar(aberta.page, { largura, base: servida.base });
          for (const v of Array.isArray(doCenario) ? doCenario : []) {
            resultado.verificacoes.push(Object.assign({}, v, {
              rotulo: largura + 'px: ' + v.rotulo,
            }));
          }
        }
      }
    } finally {
      colheita.soltar();
    }
  } catch (erro) {
    if (erro && erro.naoExecutado) {
      resultado.estado = 'nao-executado';
      resultado.motivo = erro.message;
    } else {
      resultado.estado = 'reprovado';
      resultado.motivo = 'o cenário não completou: ' + ((erro && erro.message) || String(erro));
    }
  } finally {
    if (aberta) await aberta.fechar();
    await servida.fechar();
  }

  if (resultado.estado === 'aprovado') {
    const falhou = resultado.verificacoes.filter((v) => !v.ok);
    if (falhou.length) {
      resultado.estado = 'reprovado';
      resultado.motivo = primeiraFalha(falhou);
    }
  }
  return resultado;
}

(async () => {
  const alvos = cenarios();
  if (!alvos.length) {
    console.log('telas: nenhum cenário' + (SO ? ' com o nome «' + SO + '»' : '') + ' — nada foi medido.');
    process.exit(0);
  }

  const resultados = [];
  for (const def of alvos) {
    // eslint-disable-next-line no-await-in-loop
    resultados.push(await correrCenario(def));
  }

  /* O LOG EM DISCO — a lista inteira, com cada verificação. É o que permite reproduzir sem correr
   * outra vez, e o que fica quando o resumo de três linhas já não chega. */
  fs.mkdirSync(SAIDA, { recursive: true });
  fs.writeFileSync(path.join(SAIDA, 'telas.json'), JSON.stringify({
    quando: new Date().toISOString(),
    navegador: (await Promise.resolve(bancada.executavelDoChrome())) || null,
    resultados,
  }, null, 2) + '\n', 'utf8');

  const conta = (e) => resultados.filter((r) => r.estado === e).length;
  if (JSON_SAIDA) {
    console.log(JSON.stringify({
      aprovado: conta('aprovado'),
      reprovado: conta('reprovado'),
      naoExecutado: conta('nao-executado'),
      telas: resultados.reduce((s, r) => s + r.telas.length, 0),
      pasta: path.relative(RAIZ, SAIDA),
      cenarios: resultados.map((r) => ({ nome: r.nome, estado: r.estado, motivo: r.motivo })),
    }, null, 2));
  } else {
    for (const r of resultados) {
      console.log('  ' + (r.estado === 'aprovado' ? 'ok      ' : (r.estado === 'nao-executado' ? 'NAO MEDIU' : 'FALHOU  '))
        + ' ' + r.nome + ' — ' + r.telas.length + ' tela(s)'
        + (r.estado === 'aprovado' ? '' : ' · ' + r.motivo));
    }
    console.log('');
    console.log('telas: ' + conta('aprovado') + ' aprovado(s), ' + conta('reprovado') + ' reprovado(s), '
      + conta('nao-executado') + ' não executado(s) · '
      + resultados.reduce((s, r) => s + r.telas.length, 0) + ' tela(s) em '
      + path.relative(RAIZ, SAIDA));
  }

  if (conta('reprovado')) process.exit(1);
  if (conta('nao-executado')) process.exit(2);
  process.exit(0);
})().catch((erro) => {
  console.error('telas: falha inesperada — ' + ((erro && erro.stack) || erro));
  process.exit(3);
});

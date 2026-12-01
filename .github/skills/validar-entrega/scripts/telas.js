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
    trafego: [],
  };

  const montado = await cenario.montar();
  const servida = await bancada.servir({
    html: montado.html, rotas: montado.rotas, segredos: montado.segredos || [],
  });
  let aberta = null;

  try {
    aberta = await bancada.abrir({ largura: larguras[0] });
    const colheita = bancada.recolher(aberta.page);
    /* O TRÁFEGO GUARDA O PAYLOAD E A RESPOSTA — é o que a colheita não faz (ela só vê o que deu
     * errado). Os segredos vêm do cenário (`montado.segredos`), e são trocados antes de tocar no
     * disco: uma senha da direção não pode ficar em `.validacao/`. */
    const trafego = bancada.trafico(aberta.page, { segredos: montado.segredos || [] });
    try {
      for (const largura of larguras) {
        await aberta.page.setViewport({ width: largura, height: 900 });
        colheita.limpar();
        trafego.limpar();
        servida.limparRegistos();
        /* UM CENÁRIO QUE GRAVA PRECISA DE RECOMEÇAR A CADA LARGURA (01/12/2026). O estúdio
         * cadastra uma aluna; à segunda largura a mesma aluna já existiria e o motor responderia
         * 409 — a segunda tela mediria a trava da unicidade, e não o cadastro. O cenário declara
         * `reiniciar()`, e ele corre antes de cada navegação. */
        if (typeof cenario.reiniciar === 'function') await cenario.reiniciar();
        await aberta.page.goto(servida.base + '/', { waitUntil: 'load' });
        resultado.telas.push(await bancada.capturar(aberta.page, path.join(SAIDA, resultado.nome),
          resultado.nome + '-inicial', largura));

        /* A INTERACÇÃO, QUANDO O CENÁRIO A DECLARA. É o gesto que se quer medir — preencher o
         * formulário, clicar, e ver o que a tela enviou. Sem ela, o cenário mede a página em
         * repouso, que é o que o `financeiro` faz. */
        if (typeof cenario.interagir === 'function') {
          await cenario.interagir(aberta.page, { largura, base: servida.base });
        }
        await trafego.assentar();

        resultado.telas.push(await bancada.capturar(aberta.page, path.join(SAIDA, resultado.nome),
          resultado.nome, largura));
        /* O REGISTO DO SERVIDOR MANDA (01/12/2026). O do browser serve de reserva quando o corpo
         * não chegou — e a diferença fica dita em cada registo, para ninguém confundir uma captura
         * falhada com uma resposta vazia. */
        const doServidor = servida.registos.map((r) => Object.assign({ tipo: 'api' }, r));
        const doBrowser = trafego.registos.filter((r) => !String(r.caminho).startsWith('/api/'));
        const juntos = JSON.parse(JSON.stringify(doServidor.concat(doBrowser)));
        resultado.trafego.push({ largura, registos: juntos });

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
          const doCenario = await cenario.verificar(aberta.page, {
            largura, base: servida.base, trafego: juntos,
          });
          for (const v of Array.isArray(doCenario) ? doCenario : []) {
            resultado.verificacoes.push(Object.assign({}, v, {
              rotulo: largura + 'px: ' + v.rotulo,
            }));
          }
        }
      }
    } finally {
      colheita.soltar();
      trafego.soltar();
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
  /* O TRÁFEGO VAI PARA O DISCO, UM FICHEIRO POR CENÁRIO — é o registo do payload e da resposta, e
   * é o que se abre quando o relatório diz que uma verificação falhou. `telas.json` fica com o
   * resumo (sem os corpos, para não inchar); o detalhe fica ao lado. */
  for (const r of resultados) {
    if (!r.trafego || !r.trafego.length) continue;
    const pasta = path.join(SAIDA, r.nome);
    fs.mkdirSync(pasta, { recursive: true });
    fs.writeFileSync(path.join(pasta, 'trafego.json'), JSON.stringify({
      quando: new Date().toISOString(),
      cenario: r.nome,
      larguras: r.larguras,
      passos: r.trafego,
    }, null, 2) + '\n', 'utf8');
    const comCorpo = r.trafego.reduce((s, t) => s + t.registos.filter((x) => x.pedido.corpo
      || (x.resposta && x.resposta.corpo)).length, 0);
    r.registosComCorpo = comCorpo;
  }

  fs.mkdirSync(SAIDA, { recursive: true });
  fs.writeFileSync(path.join(SAIDA, 'telas.json'), JSON.stringify({
    quando: new Date().toISOString(),
    navegador: bancada.executavelDoChrome() || null,
    resultados: resultados.map((r) => Object.assign({}, r, {
      /* O resumo sem os corpos: quem quiser o payload abre `trafego.json`. */
      trafego: (r.trafego || []).map((t) => ({
        largura: t.largura,
        registos: t.registos.map((x) => ({
          metodo: x.metodo, caminho: x.caminho, tipo: x.tipo,
          pedidoTemCorpo: x.pedido.corpo !== null,
          status: x.resposta ? x.resposta.status : null,
          respostaTemCorpo: Boolean(x.resposta && x.resposta.corpo),
        })),
      })),
    })),
  }, null, 2) + '\n', 'utf8');

  const conta = (e) => resultados.filter((r) => r.estado === e).length;
  if (JSON_SAIDA) {
    console.log(JSON.stringify({
      aprovado: conta('aprovado'),
      reprovado: conta('reprovado'),
      naoExecutado: conta('nao-executado'),
      telas: resultados.reduce((s, r) => s + r.telas.length, 0),
      pasta: path.relative(RAIZ, SAIDA),
      cenarios: resultados.map((r) => ({
        nome: r.nome, estado: r.estado, motivo: r.motivo,
        registosComCorpo: r.registosComCorpo != null ? r.registosComCorpo : null,
      })),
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

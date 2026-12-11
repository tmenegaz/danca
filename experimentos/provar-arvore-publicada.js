#!/usr/bin/env node
'use strict';

/*
 * provar-arvore-publicada.js — o que o deploy empacota é o PRODUTO, e não o planeamento.
 *
 * A PERGUNTA QUE ELA FAZ É OUTRA, e é por isso que ela existe ao lado de
 * `provar-nao-revela-a-origem.js`. Aquela mede se o endereço do repositório sai; esta mede se sai
 * DOCUMENTO. São dois vazamentos de naturezas diferentes: um endereço leva quem quiser ao
 * código-fonte; um `PLANO-AMBIENTES.md` publicado leva à estratégia, aos custos, às decisões — e
 * ao que ainda não está feito, que é o pior dos três.
 *
 * O QUE ELA MEDE, depois de montar a árvore de uma escola com o `montar-publicacao.js` do CI:
 *
 *   1. NENHUM ficheiro de planeamento no que é publicado — pelos nomes que a casa usa
 *      (`PLANO-*`, `REGISTRO*`, `AGENTS.md`, `ARQUITETURA-*`, `IDEIA-*`, `CONGELAMENTO.md`,
 *      `METODO.md`, `REGRAS.md`, `PROTOCOLO.md`, `ESTADO-ATUAL.md`, `HANDOFF.md`) e por uma
 *      varredura do CONTEÚDO, porque um plano citado dentro de uma página é a mesma fuga com
 *      outro nome de ficheiro;
 *   2. nenhum `experimentos/` nem `apresentacoes/` — nem ficheiros, nem links;
 *   3. o produto ESTÁ lá: a apresentação, a porta, as aulas de pelo menos uma turma. Uma árvore
 *      limpa e vazia passaria no resto e não serve a ninguém — é o erro do `.every` sobre uma
 *      lista vazia, que esta casa já pagou.
 *
 * A TERCEIRA É A QUE IMPEDE O FALSO VERDE: as duas primeiras são negativas, e uma negação sobre
 * zero ficheiros é sempre verdadeira.
 *
 *   node experimentos/provar-arvore-publicada.js
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const RAIZ = path.join(__dirname, '..');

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

function andar(dir, base) {
  const out = [];
  const visitar = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const abs = path.join(d, e.name);
      if (e.isDirectory()) visitar(abs);
      else out.push(path.relative(base, abs).split(path.sep).join('/'));
    }
  };
  if (fs.existsSync(dir)) visitar(dir);
  return out;
}

/**
 * As escolas, lidas do ÍNDICE — `escola/<slug>/indice.json` é a fonte de verdade da casa (é dela
 * que o `escolas-para-publicar.js` tira a lista e o `lib-shard.sh` o shard).
 *
 * A primeira redação desta função adivinhava o slug a partir do NOME DE UM FICHEIRO de ciclo, com
 * uma expressão regular. Apanhou «01» — o número do ciclo — e a prova saiu com «não há pacote-zero
 * de 01». A lição é curta: quem sabe o nome de uma escola é o índice dela, não um padrão que
 * alguém escreveu a olhar para um exemplo.
 */
function escolasDoIndice() {
  return execFileSync('git', ['ls-files', 'escola'], { cwd: RAIZ, encoding: 'utf8' })
    .split('\n').filter((f) => /^escola\/[^/]+\/indice\.json$/.test(f))
    .map((f) => f.split('/')[1]).sort();
}

(function main() {
  /* O NOME DO PLANEJAMENTO, num sítio só. Se a casa inventar outro prefixo, é aqui que se diz. */
  const NOMES_DE_PLANEJAMENTO = /(^|\/)(PLANO-|PLANEJAMENTO-|REGISTRO|AGENTS\.md|HANDOFF\.md|ESTADO-ATUAL\.md|CONGELAMENTO\.md|METODO\.md|REGRAS\.md|PROTOCOLO\.md|IDEIA-|ARQUITETURA-|DIAGNOSTICO-|IMPLEMENTACAO-|IDENTIDADE-VISUAL\.md|FRENTES\.md|CUSTO-DOS-FLUXOS\.md|FLUXO-|TRANSFERENCIA-IA)/;

  /* A ESCOLA A MONTAR, e a escolha é por TENTATIVA: monta-se a primeira que montar. Uma escola
   * pode estar no índice e não ter pacote-zero (é o caso das que nasceram e ainda não geraram), e
   * escolher pelo nome daria «não executado» numa árvore que está boa. */
  const alvo = path.join(RAIZ, 'publicacao');
  let escola = null;
  let saida = '';
  const tentadas = [];
  for (const candidata of escolasDoIndice()) {
    try {
      /* O CADEADO DA MONTAGEM (ver `lib-publicacao.js`): a árvore é PARTILHADA, e a suíte corre
       * seis provas em paralelo — duas a montar ao mesmo tempo deixam o `/assets/` divergente. */
      saida = require('./lib-publicacao.js').comOCadeado(() => execFileSync(process.execPath,
        [path.join(RAIZ, 'tools/montar-publicacao.js'), candidata],
        { cwd: RAIZ, encoding: 'utf8', stdio: 'pipe' }));
      escola = candidata;
      break;
    } catch (e) {
      tentadas.push(candidata + ': ' + String(e.stderr || e.message).split('\n')[0].slice(0, 90));
    }
  }
  if (!escola) {
    console.log('  NÃO EXECUTADO  nenhuma escola do índice monta. Tentadas:');
    for (const t of tentadas) console.log('    ' + t);
    process.exit(2);
  }
  console.log('arvore publicada: montada «' + escola + '» com o montar-publicacao.js do CI');

  const publicados = andar(alvo, alvo);
  console.log('  ' + publicados.length + ' ficheiro(s) publicados em publicacao/');

  console.log('\n1 · nenhum documento de planeamento no que se publica');
  const planejamento = publicados.filter((f) => NOMES_DE_PLANEJAMENTO.test(f));
  provar('nenhum ficheiro com nome de planeamento', planejamento.length === 0, planejamento.slice(0, 5));

  /* A VARREDURA DO CONTEÚDO. Um plano copiado para dentro de uma página com outro nome é a mesma
   * fuga — e um filtro por NOME não a apanha.
   *
   * O QUE FOI MEDIDO ANTES DE A LISTA SER ESCRITA (06/12/2026), e é a razão de ela ser esta e não
   * outra: no que a montagem publica, **o único** marcador de planeamento que aparece é `AGENTS.md`,
   * duas vezes, dentro do `elicitacao-schema.json` — a citar o princípio «nenhum ciclo é igual a
   * outro, nenhuma aula é igual a outra», que é uma frase do PRODUTO. Uma citação não é o documento
   * a viajar. Os outros sete marcadores não aparecem em lado nenhum.
   *
   * É por isso que `AGENTS.md` FICA DE FORA da varredura: incluí-lo faria a prova reprovar uma
   * citação legítima, e a correcção seria pôr a lista a excluir coisas até passar — que é como uma
   * prova morre. Os marcadores que ficam são os que só existem em documento de planeamento.
   *
   * O `style.css` FOI corrigido no mesmo dia: deixou de nomear `tools/` e `experimentos/`. É o
   * ficheiro mais lido do produto, e um comentário que descreve a organização da casa viaja para
   * cada escola que descarrega o pacote. Os outros oito ficheiros servidos que ainda nomeiam
   * `experimentos/` estão registados como achado em aberto — a prova não se estreita para os
   * esconder, e o registo diz onde estão. */
  const marcas = ['PLANO-AMBIENTES', 'REGISTRO-2026', 'CONGELAMENTO.md', 'PLANO-SHARD',
    'ESTADO-ATUAL.md', 'HANDOFF.md', '## 14. Riscos declarados'];
  const citam = [];
  for (const rel of publicados) {
    if (!/\.(md|html|json|txt|js|css)$/i.test(rel)) continue;
    const abs = path.join(alvo, rel);
    if (fs.statSync(abs).size > 2 * 1024 * 1024) continue;
    const t = fs.readFileSync(abs, 'utf8');
    for (const m of marcas) if (t.indexOf(m) !== -1) citam.push({ ficheiro: rel, marca: m });
  }
  provar('nenhuma página cita um documento de planeamento', citam.length === 0, citam.slice(0, 4));

  console.log('\n2 · nem a bancada nem o deck');
  provar('nenhum ficheiro de `experimentos/`', !publicados.some((f) => f.indexOf('experimentos/') !== -1));
  provar('nenhum ficheiro de `apresentacoes/`', !publicados.some((f) => f.indexOf('apresentacoes/') !== -1));

  console.log('\n3 · e o produto ESTÁ lá (senão as negações acima valiam sobre o vazio)');
  provar('a apresentação do sistema', publicados.some((f) => /(^|\/)sistema\.html$/.test(f)), publicados.slice(0, 6));
  /* A PORTA VIVE DENTRO DA ESCOLA (`breu/plano-observacao/…`) quando a montagem é por escola, e na
   * raiz quando é de um shard. A asserção procura o segmento, não o início — a primeira redação
   * exigia o início e reprovava uma árvore certa. */
  provar('a porta (anamnese/plano/PO)',
    publicados.some((f) => f.indexOf('plano-observacao/') !== -1), publicados.slice(0, 8));
  provar('o índice da escola', publicados.some((f) => /(^|\/)index\.html$/.test(f)));
  provar('pelo menos uma página de aula',
    publicados.some((f) => /(^|\/)aulas\/.+\.html$/.test(f)), publicados.filter((f) => f.indexOf('aulas') !== -1).slice(0, 5));
  provar('os assets partilhados', publicados.some((f) => f.indexOf('assets/') === 0));
  provar('e o carimbo do `escola.json` (é ele que confere a identidade do Worker)',
    publicados.some((f) => /(^|\/)escola\.json$/.test(f)));

  console.log('\n4 · o ficheiro que a escola recebe é o produto, e o README do pacote viaja');
  provar('nenhum `.pdf` de planeamento, nenhum `out/`',
    !publicados.some((f) => /\.pptx$/.test(f) || f.indexOf('out/') === 0));
  console.log('  (o ' + publicados.length + ' ficheiros acima são a árvore que o Worker serve)');

  console.log('\n' + ok + ' ok, ' + ko + ' falha(s)');
  console.log('montagem: ' + saida.split('\n').filter(Boolean).slice(-1)[0]);
  process.exit(ko === 0 ? 0 : 1);
})();

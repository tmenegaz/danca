'use strict';

/**
 * provar-o-que-cada-bloco-observa.js — duas tabelas com as mesmas colunas, e o que as distingue
 * (03/12/2026).
 *
 * O DEFEITO, medido na folha da aula 05 do ciclo da `breu`: o bloco **Centro** e o bloco
 * **Musicalidade** tinham exactamente as mesmas quatro colunas — «Battement jeté · Battement tendu ·
 * Plié · Relevé» —, o mesmo componente, e a mesma régua «Bom · Precisa melhorar · Recomeçar». Quem
 * preenche marca o MESMO exercício duas vezes, e a coluna pede a régua sem dizer de quê.
 *
 * O que já existia era o critério em prosa, e ele está medido aqui também: «Centro — Transferência e
 * sequência.» e «Musicalidade — Pulso e frase.», lidos do plano. O que faltava era a outra metade da
 * resposta — **que partes do corpo** cada bloco observa do exercício.
 *
 * A DECISÃO DELA, na letra: «pé também pertence a técnica e para expressão as categorias são braço
 * e cabeça». E antes: «a parte braço e cabeça diz respeito [à expressão], e a contagem diz respeito
 * à musicalidade».
 *
 * AS CINCO CATEGORIAS DO ALFABETO PARTEM-SE EM TRÊS E DOIS, e não é coincidência: o alfabeto da
 * notação já declarava **Pé · Peso · Perna · Braço · Cabeça**. A prova mede essa partição contra o
 * alfabeto publicado — nenhuma categoria inventada, nenhuma sem eixo, nenhuma em dois eixos.
 *
 * O QUE SE MEDE AQUI, em três camadas:
 *
 *   A. A TAXONOMIA — `eixos.categoriasDoBloco` e `eixoDaCategoria`, contra o alfabeto.
 *   B. A PÁGINA, RENDERIZADA — a folha da aula 05 num jsdom: «Observa: Pé · Peso · Perna» debaixo do
 *      Centro, e nenhum «Observa» debaixo da Musicalidade (ela observa a música, e o critério dela
 *      é o «Pulso e frase» que o plano escreve).
 *   C. O FIO, E NÃO A CONSTANTE — com a taxonomia trocada por um stub na janela, a página passa a
 *      imprimir o que o stub devolve. É o que prova que ela PERGUNTA pelo bloco, e não que tem uma
 *      frase escrita ao lado.
 *
 * A renderização usa as libs do próprio pacote (`assets/lib-vistas.js`, `assets/eixos.js`) e o
 * `fetch` apontado ao disco: nenhuma rede, nenhum KV.
 *
 *   node experimentos/provar-o-que-cada-bloco-observa.js
 */

const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const eixos = require(path.join(RAIZ, 'motor/nucleo/eixos.js'));

let ok = 0; let falhas = 0;
const conferir = (rotulo, condicao, detalhe) => {
  if (condicao) { ok += 1; console.log('  ok    ' + rotulo); return; }
  falhas += 1;
  console.log('  FALHA ' + rotulo + (detalhe ? '  → ' + detalhe : ''));
};
const ler = (rel) => JSON.parse(fs.readFileSync(path.join(RAIZ, rel), 'utf8'));

const PACOTE = 'professores/demi-plie/ciclos/ciclo-01-breu-cortina-branca-bale-classico';
const pasta = path.join(RAIZ, PACOTE);

console.log('A. A taxonomia, contra o alfabeto da notação');
{
  /* O ALFABETO É A FONTE, e não uma lista escrita aqui: são as categorias que os verbetes compõem.
   * Se um dia o alfabeto ganhar uma sexta, esta prova cai — e é isso que se quer, porque uma
   * categoria sem eixo seria observação sem lugar. */
  const alfabeto = ler('biblioteca/modalidades/bale-classico/notacao.json');
  const doAlfabeto = (alfabeto.categorias || []).map((c) => String(c).trim());
  conferir('o alfabeto declara as cinco categorias',
    doAlfabeto.length === 5, doAlfabeto.join(' · '));

  const daTecnica = eixos.CATEGORIAS_DO_BLOCO.tecnica;
  const daExpressao = eixos.CATEGORIAS_DO_BLOCO.expressao;
  conferir('técnica = Pé · Peso · Perna',
    JSON.stringify(daTecnica) === JSON.stringify(['Pé', 'Peso', 'Perna']), JSON.stringify(daTecnica));
  conferir('expressão = Braço · Cabeça',
    JSON.stringify(daExpressao) === JSON.stringify(['Braço', 'Cabeça']), JSON.stringify(daExpressao));
  /* A PARTIÇÃO FECHA: as duas listas juntas são o alfabeto, cada categoria uma vez. */
  const juntas = daTecnica.concat(daExpressao).map((c) => eixos.semAcento(c)).sort();
  const esperado = doAlfabeto.map((c) => eixos.semAcento(c)).sort();
  conferir('…e as duas juntas são o alfabeto inteiro, sem resto nem repetição',
    JSON.stringify(juntas) === JSON.stringify(esperado), juntas.join(' · '));
  conferir('…e nenhuma categoria cai em dois eixos',
    daTecnica.every((c) => eixos.eixoDaCategoria(c) === 'tecnica')
    && daExpressao.every((c) => eixos.eixoDaCategoria(c) === 'expressao'));

  /* O BLOCO É O QUE A FOLHA TEM, e é por ele que se pergunta. */
  conferir('Solo, Barra e Centro observam Pé · Peso · Perna',
    ['Solo', 'Barra', 'Centro'].every((b) => JSON.stringify(eixos.categoriasDoBloco(b))
      === JSON.stringify(daTecnica)));
  conferir('Expressão observa Braço · Cabeça',
    JSON.stringify(eixos.categoriasDoBloco('Expressão')) === JSON.stringify(daExpressao));
  /* A MUSICALIDADE NÃO OBSERVA UMA PARTE DO CORPO — e `[]` é a resposta certa, não uma falta: o
   * critério dela é a música, e quem o escreve é o professor na justificativa do plano. */
  conferir('Musicalidade devolve vazio — ela observa a música, não o corpo',
    eixos.categoriasDoBloco('Musicalidade').length === 0);
  /* O RÓTULO GRAVADO («Técnica — Barra») também resolve: a forma antiga está em POs por aí. */
  conferir('o rótulo com prefixo de eixo resolve («Técnica — Barra»)',
    JSON.stringify(eixos.categoriasDoBloco('Técnica — Barra')) === JSON.stringify(daTecnica));
}

/* ==========================================================================================
 * A PÁGINA, RENDERIZADA. A bancada é a mesma dos outros: as libs do pacote, o `fetch` no disco.
 * ========================================================================================== */
function abrirFolha() {
  const { JSDOM, VirtualConsole } = require(path.join(RAIZ, 'node_modules/jsdom'));
  const html = fs.readFileSync(path.join(pasta, 'lancamento.html'), 'utf8');
  const dom = new JSDOM(html, { runScripts: 'outside-only', virtualConsole: new VirtualConsole(), url: 'https://exemplo/' });
  const w = dom.window;
  const doDisco = (n) => {
    const p = path.join(pasta, n);
    return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
  };
  w.fetch = async (u, init) => {
    const nome = String(u).split('/').pop().split('?')[0];
    if (String(u).includes('/api/dados')) {
      const corpo = JSON.parse((init && init.body) || '{}');
      return { ok: true, status: 200, json: async () => ({ ok: true, texto: doDisco(path.basename(corpo.arquivo)) }) };
    }
    const t = doDisco(nome);
    if (t !== null) return { ok: true, status: 200, text: async () => t, json: async () => JSON.parse(t) };
    return { ok: false, status: 404, text: async () => '', json: async () => null };
  };
  for (const lib of ['lib-vistas.js', 'eixos.js']) {
    const fonte = doDisco('assets/' + lib);
    if (fonte) { try { w.eval(fonte); } catch (e) { /* a lib falhar é medido abaixo, pelo efeito */ } }
  }
  [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)]
    .forEach((m) => { try { w.eval(m[1]); } catch (e) { /* idem */ } });
  const senha = w.document.getElementById('senha');
  if (senha) senha.value = 'senha-de-bancada';
  return w;
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** Os cabeçalhos e as «Observa» que a folha desenhou para a aula pedida. */
async function oQueAFolhaDiz(w, aula) {
  const d = w.document;
  const sel = d.getElementById('aula');
  if (!sel) return null;
  sel.value = aula;
  sel.dispatchEvent(new w.Event('change'));
  await esperar(1200);
  const alvo = d.getElementById('captura-campos');
  if (!alvo) return null;
  /* Os `<p>` do cabeçalho de cada matriz — e não o texto do corpo inteiro, que traz também os
   * `<script>` e as marcas das células. */
  const cabecalhos = [...alvo.querySelectorAll('p')]
    .map((p) => p.textContent.replace(/\s+/g, ' ').trim())
    .filter((t) => t && t.length < 160);
  return { cabecalhos, texto: cabecalhos.join(' | ') };
}

(async () => {
  console.log('B. A folha da aula 05, renderizada');
  {
    const w = abrirFolha();
    await esperar(3500);
    const saida = await oQueAFolhaDiz(w, '05');
    conferir('a folha abriu a aula 05', !!saida, saida ? '' : 'o painel não desenhou');
    if (saida) {
      /* O CRITÉRIO EM PROSA já existia, e continua — o que muda é que agora vem acompanhado. */
      conferir('o bloco Centro diz de que trata («Transferência e sequência»)',
        /Centro — Transferência e sequência/.test(saida.texto), saida.texto);
      conferir('…e diz o que observa («Observa: Pé · Peso · Perna»)',
        /Observa: Pé · Peso · Perna\./.test(saida.texto), saida.texto);
      /* A MUSICALIDADE NÃO TEM «Observa»: ela observa a música, e o critério dela é a frase do
       * plano. A asserção é sobre o par — a frase está lá, a lista não. */
      conferir('o bloco Musicalidade diz de que trata («Pulso e frase»)',
        /Musicalidade — Pulso e frase/.test(saida.texto), saida.texto);
      conferir('…e NÃO leva uma lista de partes do corpo', !/Musicalidade — Pulso e frase\. ?Observa:/.test(saida.texto));
      /* E A PERGUNTA QUE ORIGINOU TUDO: as duas tabelas continuam com as mesmas colunas. Não é
       * defeito — é por isso que o cabeçalho tem de dizer o que muda. */
      /* As duas ÚLTIMAS matrizes são a do Centro e a da Musicalidade — a primeira é a da linha de
       * base, que tem outras colunas. Lê-se o fim da lista, e não o princípio. */
      const colunas = [...w.document.querySelectorAll('#captura-campos table.matriz th')]
        .map((x) => x.textContent.trim()).filter((t) => t && t !== 'Aluna' && !/^Vavá$/.test(t))
        .slice(-8);
      conferir('as duas tabelas têm as MESMAS colunas — e é por isso que o cabeçalho decide',
        colunas.length === 8 && colunas.slice(0, 4).join('·') === colunas.slice(4, 8).join('·'),
        colunas.join(' · '));
    }
  }

  console.log('C. O fio: a página pergunta à taxonomia, e não tem a frase ao lado');
  {
    const w = abrirFolha();
    await esperar(3500);
    /* O STUB troca a resposta da taxonomia antes de pintar: se a página imprimir «Braço · Cabeça»
     * debaixo do Centro, é porque perguntou — e não porque trazia a frase escrita. */
    w.eval('Eixos.categoriasDoBloco = function (b) { return ["Braço", "Cabeça"]; };');
    const saida = await oQueAFolhaDiz(w, '05');
    conferir('com a taxonomia trocada, o Centro passa a dizer «Braço · Cabeça»',
      saida && /Observa: Braço · Cabeça\./.test(saida.texto), saida && saida.texto);
    conferir('…e «Pé · Peso · Perna» já não aparece em lado nenhum',
      saida && !/Pé · Peso · Perna/.test(saida.texto), saida && saida.texto);
  }

  console.log('D. A fonte da taxonomia é uma só');
  {
    const fonte = fs.readFileSync(path.join(RAIZ, 'tools/templates/lancamento.html'), 'utf8');
    conferir('a página lê `Eixos.categoriasDoBloco`', /Eixos\.categoriasDoBloco/.test(fonte));
    conferir('…e não tem a lista escrita à mão',
      !/'Pé', 'Peso', 'Perna'/.test(fonte) && !/"Pé", "Peso", "Perna"/.test(fonte));
    /* O `eixos.js` servido no pacote é o MESMO que o gerador lê — a cópia é o que o browser corre. */
    conferir('o pacote publica o `eixos.js` com a taxonomia',
      fs.readFileSync(path.join(pasta, 'assets/eixos.js'), 'utf8').includes('CATEGORIAS_DO_BLOCO'));
  }

  console.log('');
  console.log(falhas ? `FALHOU — ${ok} ok, ${falhas} falha(s).` : `TUDO CERTO — ${ok} asserções, 0 falha(s).`);
  process.exit(falhas ? 1 : 0);
})();

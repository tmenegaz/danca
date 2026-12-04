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
  /* O NÚMERO NÃO SE ESCREVE AQUI (03/12/2026). Era «as cinco categorias» e
   * `técnica = Pé · Peso · Perna`, e o alfabeto ganhou `Quadril` e `Costas` a pedido dela — «tem
   * que acrescentar aqui em categoria quadril, diz respeito à técnica […] e também categoria
   * Costas». Uma prova que conta categorias mede o dia em que foi escrita; o que ela tem de
   * medir é a RELAÇÃO, que é a mesma com cinco ou com sete. */
  conferir('o alfabeto declara categorias — sem elas não há o que partir',
    doAlfabeto.length > 0, doAlfabeto.join(' · '));

  const daTecnica = eixos.CATEGORIAS_DO_BLOCO.tecnica;
  const daExpressao = eixos.CATEGORIAS_DO_BLOCO.expressao;
  conferir('técnica e expressão juntas cobrem o alfabeto (a conta está na asserção da partição)',
    daTecnica.length + daExpressao.length === doAlfabeto.length,
    { tecnica: daTecnica, expressao: daExpressao });
  conferir('«Quadril» e «Costas» são da TÉCNICA — o pedido de 03/12/2026',
    daTecnica.some((c) => eixos.semAcento(c) === 'quadril')
    && daTecnica.some((c) => eixos.semAcento(c) === 'costas'), daTecnica);
  /* A PARTIÇÃO FECHA: as duas listas juntas são o alfabeto, cada categoria uma vez. */
  const juntas = daTecnica.concat(daExpressao).map((c) => eixos.semAcento(c)).sort();
  const esperado = doAlfabeto.map((c) => eixos.semAcento(c)).sort();
  conferir('…e as duas juntas são o alfabeto inteiro, sem resto nem repetição',
    JSON.stringify(juntas) === JSON.stringify(esperado), juntas.join(' · '));
  conferir('…e nenhuma categoria cai em dois eixos',
    daTecnica.every((c) => eixos.eixoDaCategoria(c) === 'tecnica')
    && daExpressao.every((c) => eixos.eixoDaCategoria(c) === 'expressao'));

  /* O BLOCO É O QUE A FOLHA TEM, e é por ele que se pergunta. */
  conferir('Solo, Barra e Centro observam as categorias da técnica',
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

/**
 * A PORTA DA AULA (03/12/2026) — a folha só se abre depois do gesto dela.
 *
 * «Primeiro preenche a senha do professor […] e vai aparecer o botão lançar aula. Aí o professor
 * clica em lançar aula e aí sim ele entra no formulário.» Até aqui a bancada escrevia a senha e a
 * folha desenhava-se sozinha; agora há dois gestos, e a bancada tem de os fazer — senão mede um
 * painel que a página (bem) não abriu.
 */
async function passarPelaPorta(w) {
  const d = w.document;
  const senha = d.getElementById('senha');
  if (senha) {
    senha.value = 'senha-de-bancada';
    senha.dispatchEvent(new w.Event('change', { bubbles: true }));
    await esperar(900);
  }
  const botao = d.getElementById('lancar-aula');
  if (botao && !botao.closest('[hidden]')) { botao.click(); await esperar(400); }
  return d.querySelector('#captura-campos section.caixa') !== null;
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
  /* O QUE MUDOU A 03/12/2026, E PORQUE A PROVA MUDA COM ISSO.
   *
   * Ela media duas linhas de PROSA que a página imprimia acima de cada matriz — «Centro —
   * Transferência e sequência.» (do plano) e «Observa: Pé · Peso · Perna.» (da taxonomia). Com o
   * formulário em nichos, essa resposta passou a ser ESTRUTURA: os nichos de um bloco são as
   * categorias que ele observa. O Centro abre em Peso e Perna; a Expressão, em Braço; a
   * Musicalidade, nos TEMPOS (ela observa a música, não uma parte do corpo).
   *
   * A pergunta da prova é a mesma — «o que distingue dois blocos com as mesmas colunas?» —, e
   * agora mede-se no que se vê e no que se clica. */
  const config = JSON.parse(fs.readFileSync(path.join(pasta, 'captura-aula-05.json'), 'utf8'));

  /** Os rótulos dos nichos de cada bloco da ficha de uma aluna. */
  async function nichosDaFicha(w, aula, aluna) {
    const d = w.document;
    const sel = d.getElementById('aula');
    if (!sel) return null;
    sel.value = aula;
    sel.dispatchEvent(new w.Event('change'));
    await esperar(1200);
    const ficha = d.querySelector(`#captura-campos [data-aluna="${aluna}"]`);
    if (!ficha) return null;
    /* AS CAMADAS CONTAM-SE SEPARADAS (04/12/2026). Era `querySelectorAll('.trio-item')` sobre a
     * secção inteira, e com o aprofundamento em camadas isso misturaria três níveis no mesmo
     * saco — categoria, exercício e faceta. O que se lê aqui é o NÍVEL 1 (o que o bloco observa) e,
     * dentro dele, o nome do exercício e as facetas que ele abre. */
    const porBloco = {};
    ficha.querySelectorAll('section.caixa').forEach((sec) => {
      const titulo = (sec.querySelector('h2') || {}).textContent || '';
      const nome = titulo.replace(/\s*[\u25BE\u25B8]\s*$/, '').replace(/\s+/g, ' ').trim();
      const corpo = sec.querySelector(':scope > .secao-corpo');
      const nivel1 = corpo ? [...corpo.querySelectorAll(':scope > .trio > .trio-item')] : [];
      porBloco[nome] = {
        nivel1: nivel1.map((n) => (n.querySelector('.trio-k') || {}).textContent.trim()),
        // o exercício, e as facetas que ele abre — `{ exercicio: ['Direção', ...] }`
        exercicios: (() => {
          const saida = {};
          nivel1.forEach((cat) => {
            const pc = corpo.querySelector(`.trio-painel[data-painel="${cat.dataset.balao}"]`);
            if (!pc) return;
            [...pc.querySelectorAll(':scope > .trio > .trio-item')].forEach((ex) => {
              const pe = pc.querySelector(`.trio-painel[data-painel="${ex.dataset.balao}"]`);
              saida[(ex.querySelector('.trio-k') || {}).textContent.trim()] = pe
                ? [...pe.querySelectorAll(':scope > .trio > .trio-item')]
                  .map((f) => (f.querySelector('.trio-k') || {}).textContent.trim())
                : [];
            });
          });
          return saida;
        })(),
      };
    });
    return porBloco;
  }

  /** As categorias que a FOLHA declara, bloco a bloco — lidas das colunas, como a página as lê. */
  function categoriasDaFolha() {
    const porBloco = {};
    for (const b of config.blocos || []) {
      if (b.tipo !== 'tabela' || !Array.isArray(b.colunas) || b.secoes) continue;
      const nome = String(b.rotulo || b.titulo || b.chave);
      const cats = [];
      for (const c of b.colunas) {
        const m = /·\s*\[([^\]:]+)\s*:/.exec(String(c.rotulo || ''));
        const cat = m ? m[1].trim() : '';
        if (cat && cats.indexOf(cat) === -1) cats.push(cat);
      }
      porBloco[nome] = cats;
    }
    return porBloco;
  }

  console.log('B. A ficha da aula 05, renderizada — o que cada bloco observa está nos nichos');
  {
    const w = abrirFolha();
    await esperar(3500);
    await passarPelaPorta(w);
    const primeira = w.document.querySelector('#captura-campos [data-aluna]');
    const chave = primeira && primeira.getAttribute('data-aluna');
    const nichos = await nichosDaFicha(w, '05', chave);
    conferir('a ficha da aula 05 abriu', !!nichos, nichos ? '' : 'o painel não desenhou');
    if (nichos) {
      const daFolha = categoriasDaFolha();
      const centro = ((nichos.Centro || {}).nivel1 || []).slice().sort();
      conferir('o bloco Centro abre nos nichos das categorias que ele observa',
        centro.length > 0
          && JSON.stringify(centro) === JSON.stringify((daFolha.Centro || []).slice().sort()),
        { naTela: centro, naFolha: daFolha.Centro });
      /* A MUSICALIDADE E A EXPRESSÃO SAÍRAM DE IRMÃS (04/12/2026) — «eles vão ser posicionados
       * dentro». O que a prova guarda passa a ser a pergunta nova: elas estão DENTRO do exercício,
       * e com que nome. */
      const nomesDosBlocos = Object.keys(nichos);
      conferir('a Musicalidade e a Expressão não são mais blocos irmãos do Centro',
        !nomesDosBlocos.some((n) => /^(Musicalidade|Express[aã]o)$/i.test(n)), nomesDosBlocos);
      const exerciciosDoCentro = (nichos.Centro || {}).exercicios || {};
      const nomesDeExercicio = Object.keys(exerciciosDoCentro);
      conferir('o Centro abre exercícios dentro das categorias', nomesDeExercicio.length > 0,
        nomesDeExercicio);
      const semFaceta = nomesDeExercicio.filter((e) => !(exerciciosDoCentro[e] || []).length);
      conferir('…e cada exercício abre as facetas que o medem', semFaceta.length === 0, semFaceta);
      const facetas = [...new Set(nomesDeExercicio.flatMap((e) => exerciciosDoCentro[e]))].sort();
      /* AS FACETAS SÃO AS QUE A FOLHA DECLARA — e só elas (04/12/2026, dia seguinte ao «são
       * sempre três»). Palavras dela: «Expressão ainda por declarar. Se não tem expressão no Batman
       * 1D, não coloca ali. Deixa sem. Só vai aparecer por demanda […] O que não tem não aparece.
       * Pra o professor não se perder achando que tem que marcar alguma coisa […] e economiza
       * cliques do professor.»
       *
       * O que se mede não é o número, é a REGRA: a Técnica abre sempre e é a primeira; nenhuma
       * faceta aparece sem campo; e a Expressão aparece exactamente nos exercícios para os quais a
       * folha declara expressão — nem num a mais, nem num a menos. */
      conferir('…e as facetas de cada exercício são as que a folha declara, com a Técnica à frente',
        facetas.length > 0
          && nomesDeExercicio.every((e) => (exerciciosDoCentro[e] || [])[0] === 'Técnica')
          && nomesDeExercicio.every((e) => (exerciciosDoCentro[e] || []).every(
            (f) => ['Técnica', 'Musicalidade', 'Expressão'].indexOf(f) !== -1)),
        { exercicios: exerciciosDoCentro });
      const exerciciosDaExpressao = (config.blocos || [])
        .filter((b) => /^express/i.test(String(b.chave || '')))
        .flatMap((b) => (b.colunas || []).map((c) => String(c.rotulo || '').split(' · ')[0].trim()));
      const comExpressaoNaTela = nomesDeExercicio
        .filter((e) => (exerciciosDoCentro[e] || []).indexOf('Expressão') !== -1);
      conferir('…e a Expressão aparece exactamente nos exercícios que a folha declara',
        JSON.stringify(comExpressaoNaTela.slice().sort())
          === JSON.stringify([...new Set(exerciciosDaExpressao)].sort()),
        { naTela: comExpressaoNaTela, naFolha: exerciciosDaExpressao });
      const corpo = (nichos.Corpo || {}).nivel1 || [];
      conferir('o Corpo abre nos grupos do recorte da aluna',
        corpo.length > 0 && corpo.every((n) => !/^(Peso|Perna|Bra[çc]o|Cabe[çc]a)$/.test(n)), corpo);
      conferir('…e não traz o que o exercício já mede («Os elementos basilares»)',
        !corpo.some((n) => /basilar|cinco posi/i.test(n)), corpo);
    }
  }

  console.log('C. Centro e Expressão observam coisas diferentes — e é o que os nichos dizem');
  {
    const daFolha = categoriasDaFolha();
    const centro = (daFolha.Centro || []).slice().sort();
    const expressao = (daFolha.Expressão || daFolha.Expressao || []).slice().sort();
    conferir('Centro e Expressão observam categorias DIFERENTES',
      centro.length > 0 && expressao.length > 0 && JSON.stringify(centro) !== JSON.stringify(expressao),
      { Centro: centro, Expressão: expressao });
    conferir('…e a Musicalidade não declara categoria nenhuma nas colunas dela',
      (daFolha.Musicalidade || []).length === 0, daFolha.Musicalidade);
    /* A PERGUNTA DELA, DESDE 04/12/2026: «Centro e Expressão observam coisas diferentes» continua
     * verdade, e agora vê-se na camada — as categorias do Centro não são as do bloco da Expressão,
     * e a Expressão é uma FACETA dentro do exercício, não um bloco ao lado. */
  }

  console.log('D. A fonte das categorias é uma só: a folha da aula');
  {
    const fonte = fs.readFileSync(path.join(RAIZ, 'tools/templates/lancamento.html'), 'utf8');
    /* A categoria de uma coluna sai do PRÓPRIO rótulo que a folha imprime (`[Peso: …]`), e não de
     * uma lista de categorias escrita na página. */
    conferir('a página lê a categoria do rótulo da coluna (`parteDaColuna`)',
      /parteDaColuna\(c\.rotulo\)/.test(fonte));
    conferir('…e não tem a lista das categorias escrita à mão',
      !/'Pé', 'Peso', 'Perna'/.test(fonte) && !/"Pé", "Peso", "Perna"/.test(fonte));
    conferir('o pacote publica o `eixos.js` com a taxonomia',
      fs.readFileSync(path.join(pasta, 'assets/eixos.js'), 'utf8').includes('CATEGORIAS_DO_BLOCO'));
    /* O PACOTE SERVE O MESMO `eixos.js` que o gerador lê, e o que se confere é que ele CONCORDA
     * com o módulo — e não uma lista escrita aqui, que envelheceria à primeira categoria nova. */
    const eixosDoPacote = require(path.join(pasta, 'assets/eixos.js'));
    conferir('a taxonomia do pacote diz o mesmo que o módulo, bloco a bloco',
      ['Solo', 'Barra', 'Centro', 'Expressão', 'Musicalidade'].every((b) => JSON.stringify(
        eixosDoPacote.categoriasDoBloco(b)) === JSON.stringify(eixos.categoriasDoBloco(b))),
      eixosDoPacote.categoriasDoBloco('Centro'));
  }

console.log('');
  console.log(falhas ? `FALHOU — ${ok} ok, ${falhas} falha(s).` : `TUDO CERTO — ${ok} asserções, 0 falha(s).`);
  process.exit(falhas ? 1 : 0);
})();

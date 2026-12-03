#!/usr/bin/env node
'use strict';

/**
 * tabela-objetivos.js — o APANHADO «Objetivos por bloco e por aula» do plano do ciclo.
 *
 * O QUE ELE SUBSTITUI (26/10/2026). O plano trazia a tabela INTEIRA da sequência — bloco,
 * objetivo, conteúdo do nível, tempos e compasso — e ela duplicava, linha a linha, o que já
 * está na `aula-01.md`: as duas nascem da MESMA resposta da elicitação (`aula-1-sequencia`).
 * Medido na `batata`: «Solo» 4×, «Barra» 4×, «Centro» 4× — o bloco repetido uma vez por
 * exercício. A pesquisadora: «eu não preciso desse detalhamento aqui. Eu preciso apenas de um
 * apanhado geral… faz com que eu duplique».
 *
 * O MODELO (26/10/2026). O objetivo específico é uma entidade do CICLO — não a linha do marco
 * de uma aula —, e é ele que declara em que blocos é trabalhado. Duas tabelas do plano dizem
 * isso, e esta é o cruzamento delas:
 *
 *     `objetivosEspecificos`  N · objetivo · blocos      ← o objetivo e onde ele é trabalhado
 *     `marcosPorAula`         aula · objetivo(s) · marco ← que aula persegue que objetivo
 *
 *     bloco × objetivo → a(s) aula(s) que o perseguem
 *
 * É por isso que a tabela cresce sozinha: não é escrita em sítio nenhum, e não pode divergir
 * do que o plano declara. E é por isso que ela aceita o que a versão anterior não aceitava —
 * um objetivo em mais de uma aula, e mais de um objetivo na mesma aula: a célula «Aula»
 * concatena, e a coluna `objetivos` dos marcos aceita vários números.
 *
 * O QUE ELA **NÃO** DIZ. Que a aula tem só os blocos em que o objetivo é trabalhado. A
 * estrutura da aula é o quadro «Blocos da aula e distribuição do volume» — esta tabela diz
 * ONDE cada objetivo é trabalhado, e nada sobre quais blocos a aula tem. Era exactamente essa
 * confusão que a secção «Estrutura de cada aula» fazia.
 *
 * A CÉLULA NOMEIA O EXERCÍCIO, E O LINK VAI PARA ELE (21/11/2026) — `aula-NN.html#<âncora>`,
 * onde a âncora é DECLARADA no título do exercício e lida da fonte. A coluna chamava-se «Aula» e
 * a célula dizia «Aula NN»; as duas linhas do mesmo objetivo — Solo e Barra — levavam ao MESMO
 * endereço (a secção dos exercícios da aula), e o professor que queria o de Barra procurava
 * sozinho. Onde não há o que nomear, diz-se o que se sabe: a aula que não nasceu sai «a criar na
 * Aula NN», e o documento sem índice de exercícios sai «—». Link para página inexistente é
 * âncora morta; nome inventado é pior.
 *
 *   uso: node tools/tabela-objetivos.js <plano-XX.json> [aula-01 aula-02 …]
 *                                     [--exercicios aula-01=<fonte da notação>]
 *
 * A lista de aulas é a dos documentos que o pacote VAI ter (`$DOCS` do gerador) — e não a dos
 * `.html` que já estão no disco, que depende da ordem em que o laço de geração os escreve.
 */

/**
 * O âncora do DETALHE dentro da aula (medido em `aula-01.html`).
 *
 * Era `#sequencia-declarada`, a lista de exercícios por bloco e objetivo. Essa lista saiu em
 * 28/10/2026 — repetia, mais pobre, o que «Exercícios da Aula NN» diz com compasso, contagem,
 * notação e descrição. O link que «Aula NN» abre passa a apontar para a secção dos exercícios,
 * que é hoje o detalhe da aula. O âncora leva o número porque a secção nasce numerada
 * (`exercicios-da-aula-01`).
 */
const ancoraDaSequencia = (aula) => 'exercicios-da-aula-' + dois(aula);

/** O número com dois dígitos — a forma do nome do arquivo (`aula-01`). */
const dois = (n) => (Number(n) < 10 ? '0' : '') + String(Number(n));

/** Os números que uma célula declara: «01» → [1]; «01, 03» → [1, 3]. */
const numeros = (celula) => String(celula == null ? '' : celula)
  .split(/[^0-9]+/).filter(Boolean).map(Number);

/**
 * A LACUNA NÃO É UM BLOCO (03/12/2026).
 *
 * A coluna «Blocos onde é trabalhado» do plano escreve `[a decidir]` quando um objetivo não tem
 * blocos declarados — e este leitor acreditava nela. Medido no ciclo da `breu`: o objetivo 05 saía
 * com uma linha `| [a decidir] | 05 — Equilíbrio… | — |` na tabela «Objetivos por bloco e por
 * aula», como se `[a decidir]` fosse um bloco da aula.
 *
 * Uma lacuna declarada é informação para quem lê a página; para quem LÊ A PÁGINA DE VOLTA é texto,
 * e texto vira dado se ninguém o separar. O filtro é o formato da lacuna — `[...]` —, que é a
 * convenção do projeto inteiro (`[Preencher: …]`, `[conferir]`, `[a decidir]`).
 */
const ehLacuna = (texto) => /^\s*\[[^\]]*\]\s*$/.test(String(texto == null ? '' : texto));

/** A lista de blocos de um objetivo: «Solo · Barra» → ['Solo', 'Barra']. */
const blocos = (celula) => String(celula == null ? '' : celula)
  .split(/[·;,]/).map((b) => b.trim()).filter((b) => b && !ehLacuna(b));

/** A leitura do documento ANTERIOR: a relação objetivo × bloco escrita como linhas de prosa. */
function objetivosDaEstruturaLegada(plano) {
  const crus = Array.isArray(plano && plano.estruturaDeCadaAula) ? plano.estruturaDeCadaAula : [];
  const porObjetivo = new Map();
  for (const linha of crus) {
    const texto = String(linha == null ? '' : linha).replace(/^-\s*/, '').trim();
    const m = /^\*\*(.+?)\*\*\s*—\s*objetivos específicos:\s*(.*)$/.exec(texto);
    if (!m) continue;
    const bloco = m[1].trim();
    const resto = m[2].trim();
    if (!resto || /^\[a decidir/.test(resto)) continue;
    for (const pedaco of resto.split(';')) {
      const o = /^\*\*(\d+)\*\*\s*(.*)$/.exec(pedaco.trim());
      if (!o) continue;
      const n = dois(o[1]);
      if (!porObjetivo.has(n)) porObjetivo.set(n, { n: n, objetivo: '', blocos: [] });
      const alvo = porObjetivo.get(n);
      if (alvo.blocos.indexOf(bloco) === -1) alvo.blocos.push(bloco);
      if (!alvo.objetivo) alvo.objetivo = o[2].trim();
    }
  }
  return [...porObjetivo.values()].sort((a, b) => Number(a.n) - Number(b.n));
}

/**
 * A LISTA DOS OBJETIVOS, das duas formas que o documento já teve.
 *
 * 1. `objetivosEspecificos` — a tabela nova (`| N | Objetivo específico | Bloco(s) |`), que é a
 *    forma correcta e a única que suporta mais de um objetivo por aula;
 * 2. `estruturaDeCadaAula` — as linhas `**Solo** — objetivos específicos: **1** texto; …` do
 *    documento anterior. Continuam a ser lidas porque há plano no repositório escrito assim,
 *    e um plano antigo não deixa de se ler só porque o formato mudou.
 */
function objetivosDoPlano(plano) {
  const lista = Array.isArray(plano && plano.objetivosEspecificos) ? plano.objetivosEspecificos : [];
  const objetos = lista.filter((o) => o && typeof o === 'object' && !Array.isArray(o));
  if (objetos.length) {
    return objetos.map((o) => ({
      n: dois(String(o.n == null ? '' : o.n).replace(/\D/g, '')),
      objetivo: String(o.objetivo == null ? '' : o.objetivo).trim(),
      blocos: blocos(o.blocos),
    })).filter((o) => o.n && o.n !== 'NaN');
  }
  return objetivosDaEstruturaLegada(plano);
}

/**
 * AS AULAS DE CADA OBJETIVO. A coluna `objetivos` dos marcos é a autoridade; quando ela não
 * existe (documento anterior), a reserva é a posição — que é a conta que o derivador fazia.
 */
function aulasPorObjetivo(plano) {
  const mapa = new Map();
  const linhas = Array.isArray(plano && plano.marcosPorAula) ? plano.marcosPorAula : [];
  linhas.forEach((m, i) => {
    if (!m || typeof m !== 'object') return;
    const aula = String(m.n == null ? '' : m.n).replace(/\D/g, '');
    if (!aula) return;
    const citados = String(m.objetivos == null ? '' : m.objetivos).trim();
    const alvos = citados ? numeros(citados) : [i + 1];
    for (const n of alvos) {
      if (!mapa.has(n)) mapa.set(n, []);
      const lista = mapa.get(n);
      if (lista.indexOf(Number(aula)) === -1) lista.push(Number(aula));
    }
  });
  return mapa;
}

/**
 * A TABELA. Devolve as linhas Markdown — SEM o título da secção, que é escrito pela fonte do
 * plano; o gerador troca o marcador `<!-- OBJETIVOS -->` por isto.
 *
 * `aulasComDocumento` é a lista de documentos que o pacote terá (`aula-01`, `aula-02`, …).
 */
function tabela(plano, aulasComDocumento, indiceDeExercicios) {
  const comDocumento = new Set((aulasComDocumento || [])
    .filter((a) => /^aula-\d+$/.test(String(a)))
    .map((a) => dois(String(a).replace(/\D/g, ''))));
  const objetivos = objetivosDoPlano(plano);
  const aulasDoObjetivo = aulasPorObjetivo(plano);
  const exercicios = indiceDeExercicios || new Map();

  /* A CÉLULA NOMEIA O EXERCÍCIO, E NÃO A AULA (21/11/2026).
   *
   * Palavras dela: «Esse link aqui ele não é o link para a aula, ele é o link para o exercício. Então
   * o nome da coluna não é aula, é exercício. […] O link que agora se chama aula um, ele vai levar
   * para o exercício de solo. […] O outro link que também se chama aula 01, ele tem que levar lá
   * para a aula no exercício de barra.» Está certo, e o defeito era de LEITURA: duas linhas da
   * tabela — Solo e Barra, o mesmo objetivo 01 — levavam ao MESMO endereço, o da secção dos
   * exercícios da aula, e o professor que queria ver o de Barra tinha de o procurar sozinho.
   *
   * O endereço passa a ser o do exercício: `aula-01.html#solo-plie`. A âncora é DECLARADA no título
   * do exercício (`derivarNotacao` → `idDoExercicio`) e lida daqui da FONTE — não é adivinhada por
   * uma segunda cópia da regra do slug.
   *
   * SEM ÍNDICE, DIZ-SE O QUE SE SABE. A aula que ainda não foi criada não tem exercício nenhum, e a
   * célula diz «a criar na Aula NN» — a informação de que aquilo nasce naquela aula não se perde
   * com a mudança do nome da coluna. A aula que existe e não tem exercício daquele bloco para
   * aquele objetivo fica com «—», que é a verdade: o cruzamento não tem par. */
  const celulaDoExercicio = (objetivo, bloco) => {
    const aulas = aulasDoObjetivo.get(Number(objetivo)) || [];
    if (!aulas.length) return '—';
    const partes = [];
    for (const aula of aulas) {
      const nn = dois(aula);
      if (!comDocumento.has(nn)) { partes.push('a criar na Aula ' + nn); continue; }
      const daAula = exercicios.get(nn) || [];
      /* O EXERCÍCIO SERVE O BLOCO DE DUAS MANEIRAS (03/12/2026): pelo LUGAR onde acontece
       * (`e.bloco` — Solo, Barra, Centro) ou por ser um EIXO que ele observa (Musicalidade,
       * Expressão). A segunda é a que permite apagar as entradas que só repetiam a tabela: o
       * exercício é um só, e a musicalidade dele está no compasso e na contagem. */
      const alvo = String(bloco).toLowerCase();
      const deste = daAula.filter((e) => e.objetivo === Number(objetivo)
        && (String(e.bloco).toLowerCase() === alvo
          || (e.eixos || []).some((x) => String(x).toLowerCase() === alvo)));
      if (!deste.length) { partes.push('—'); continue; }
      for (const e of deste) {
        partes.push('[' + e.exercicio + '](aula-' + nn + '.html#' + e.id + ')');
      }
    }
    return partes.join(' · ');
  };

  /* O BLOCO ONDE A AULA O TRABALHOU TAMBÉM É UMA LINHA (03/12/2026).
   *
   * Palavras dela: «Os objetivos 3 também eu já fiz isso, e também não está atualizado aqui.»
   * Medido no `breu`: o objetivo 3 está declarado em **Solo · Centro · Musicalidade**
   * (`estrutura-de-cada-aula`), e a aula 3 — criada por ela no modal — foi dada em **Barra**
   * com o `Plié` (`aula-3-sequencia`). As três linhas do objetivo 3 não têm par nenhum em
   * Barra, e por isso saíam «—»; a âncora do exercício existia, e a tabela não tinha linha
   * onde a citar.
   *
   * A LINHA NÃO SE INVENTA: ela vem de uma resposta do plano — a sequência da aula —, e é o par
   * (bloco, objetivo) que a aula de facto trabalhou. O que a tabela NÃO faz é deixar de mostrar
   * a declaração: os blocos declarados continuam a sair primeiro, e os que só a aula declara
   * entram depois. Quando as duas fontes coincidem, nada muda. */
  const blocosDoObjetivo = (o) => {
    const lista = o.blocos.slice();
    const chave = (b) => String(b).toLowerCase();
    const vistos2 = new Set(lista.map(chave));
    for (const aula of (aulasDoObjetivo.get(Number(o.n)) || [])) {
      for (const e of (exercicios.get(dois(aula)) || [])) {
        if (e.objetivo !== Number(o.n)) continue;
        if (vistos2.has(chave(e.bloco))) continue;
        vistos2.add(chave(e.bloco));
        lista.push(e.bloco);
      }
    }
    return lista;
  };

  const linhas = ['| Bloco | Objetivo específico | Exercício |', '|:--|:--|:--|'];
  const vistos = new Set();
  for (const o of objetivos) {
    for (const bloco of blocosDoObjetivo(o)) {
      const chave = bloco + '\u0000' + o.n;
      if (vistos.has(chave)) continue;   // o mesmo par bloco x objetivo, uma vez só
      vistos.add(chave);
      linhas.push('| **' + bloco + '** | **' + o.n + '**' + (o.objetivo ? ' — ' + o.objetivo : '')
        + ' | ' + celulaDoExercicio(o.n, bloco) + ' |');
    }
  }
  if (linhas.length === 2) return ['- [a decidir — marque em que bloco cada objetivo é trabalhado]'];
  return linhas;
}

/**
 * O ÍNDICE DOS EXERCÍCIOS DE UMA AULA, lido da FONTE da notação.
 *
 * O QUE ELE LÊ. Cada exercício é um `### N. Bloco — Exercício {#ancora}` seguido, nas linhas
 * seguintes, da legenda em itálico com «objetivo N» (ou «objetivo N — texto»). As duas coisas são
 * escritas por `derivarNotacao`, e é por isso que se leem em vez de se reconstruírem: uma tabela
 * que adivinhasse o par (bloco, exercício) teria de replicar a composição da notação inteira.
 *
 * O `{#…}` é o que torna isto possível sem uma segunda regra de slug — ver `idDoExercicio`. Um
 * título sem âncora declarada é ignorado, e não inventado: um link para uma âncora que talvez não
 * exista é pior do que nenhum link.
 */
function exerciciosDaFonte(texto) {
  const saida = [];
  const linhas = String(texto || '').split('\n');
  for (let i = 0; i < linhas.length; i += 1) {
    const m = /^###\s+(\d+)\.\s+(.+?)\s+\{#([^}]+)\}\s*$/.exec(linhas[i]);
    if (!m) continue;
    const rotulo = m[2];
    const partes = rotulo.split(/\s+[—–]\s+/);
    /* DUAS FORMAS DE TÍTULO, E AS DUAS SE LEEM (03/12/2026).
     *
     * A antiga — `### 1. Centro — Battement jeté` — traz o bloco no título. A nova — `### 1.
     * Battement jeté` — traz só o exercício: o lugar passou a ser COLUNA da tabela (`Onde`),
     * porque Musicalidade e Expressão não são lugares, são eixos, e por isso deixaram de ter
     * entrada própria. A leitura aceita as duas, e não é tolerância: há ciclos publicados com a
     * forma antiga, e um documento antigo não deixa de se ler só porque a forma mudou. */
    let bloco = partes.length > 1 ? partes[0].trim() : '';
    const exercicio = partes.length > 1 ? partes.slice(1).join(' — ').trim() : rotulo.trim();
    let objetivo = null;
    for (let j = i + 1; j < Math.min(i + 4, linhas.length); j += 1) {
      const o = /\bobjetivo\s+(\d+)/i.exec(linhas[j]);
      if (o) { objetivo = Number(o[1]); break; }
    }
    /* A SECÇÃO DA TABELA VAI ATÉ AO PRÓXIMO TÍTULO — é dela que saem o lugar e os eixos. */
    let fim = linhas.length;
    for (let j = i + 1; j < linhas.length; j += 1) {
      if (/^#{2,3}\s/.test(linhas[j])) { fim = j; break; }
    }
    const corpo = linhas.slice(i + 1, fim).join('\n');
    if (!bloco) {
      /* O `Onde` É A PRIMEIRA CÉLULA DO CORPO, e a tabela chega aqui em DUAS FORMAS: a da notação
       * (HTML, com `rowspan`) e a da PROSA da aula (tabela de barras sem a coluna dos sinais) —
       * é a da prosa que o `gerar-ciclo.sh` passa para as aulas, porque é dela que a página as
       * cita. Ler só o HTML deixava a coluna «Exercício» inteira em «—». */
      const onde = /<tbody>\s*<tr>\s*<td[^>]*>([^<]+)<\/td>/.exec(corpo);
      if (onde) {
        bloco = onde[1].trim();
      } else {
        const linhas2 = corpo.split('\n');
        const cabecalho2 = linhas2.findIndex((l) => /^\|\s*Onde\s*\|/.test(l.trim()));
        const primeira = cabecalho2 >= 0 ? (linhas2[cabecalho2 + 2] || '') : '';
        const celula = /^\|\s*([^|]+?)\s*\|/.exec(primeira.trim());
        bloco = celula ? celula[1].trim() : '';
      }
    }
    /* OS EIXOS QUE A TABELA DECLARA. Musicalidade é o grupo de duas colunas que toda a tabela com
     * música tem (compasso e contagem são a estrutura musical do exercício); Expressão é o grupo
     * de linhas, e só existe quando o exercício decompõe braço ou cabeça. Uma tabela de lacuna não
     * declara nenhum dos dois: não há música nem sinal. */
    const eixos = [];
    if (/<td>\s*\d+\s*<\/td>\s*<td>/.test(corpo)
      || (/^\|\s*Onde\s*\|/m.test(corpo) && /\|\s*\d+\s*\|\s*[\d–\-]+\s*\|/.test(corpo))) {
      eixos.push('Musicalidade');
    }
    if (/>Expressão<\/td>/.test(corpo) || /\|\s*Expressão\s*\|/.test(corpo)) eixos.push('Expressão');
    if (!bloco || !objetivo) continue;
    saida.push({ bloco, exercicio, objetivo, id: m[3].trim(), eixos });
  }
  return saida;
}

/* A LINHA DE NOTA SAIU (03/12/2026) — «tem textos no outro bloco, que é ativos por bloco e por
 * aula, pode tirar isso». Ela explicava a tabela a quem a lê; a tabela diz-se a si mesma pelo
 * cabeçalho («Bloco · Objetivo específico · Exercício») e pelas linhas. Fica declarado aqui, e
 * não apagado em silêncio: se um dia a tabela precisar de uma nota, este é o sítio dela.
 * `NOTA` continua exportada (vazia) porque a exportação é contrato com quem a importa. */
const NOTA = [];

function principal() {
  const argv = process.argv.slice(2);
  /* O ÍNDICE DOS EXERCÍCIOS — `--exercicios aula-01=<caminho da notação>` (21/11/2026).
   * Sem ele, a coluna «Exercício» não tem o que nomear e degrada para o que sabia antes
   * («a criar» / «—»). Opcional de propósito: a tabela continua a montar-se sem ele. */
  const indice = new Map();
  const resto = [];
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] !== '--exercicios') { resto.push(argv[i]); continue; }
    const par = String(argv[i + 1] || '');
    i += 1;
    const igual = par.indexOf('=');
    if (igual < 0) continue;
    const nn = par.slice(0, igual).replace(/[^0-9]/g, '').padStart(2, '0');
    const caminho = par.slice(igual + 1);
    try {
      indice.set(nn, exerciciosDaFonte(require('fs').readFileSync(caminho, 'utf8')));
    } catch (e) {
      console.error('aviso: não consegui ler os exercícios de ' + caminho + ' (' + e.message + ')');
    }
  }
  const [caminhoPlano, ...aulas] = resto;
  if (!caminhoPlano) {
    console.error('uso: node tools/tabela-objetivos.js <plano-XX.json> [aula-01 aula-02 …] '
      + '[--exercicios aula-01=<fonte da notação>]');
    return 2;
  }
  let plano;
  try {
    plano = JSON.parse(require('fs').readFileSync(caminhoPlano, 'utf8'));
  } catch (e) {
    console.error('erro: não consegui ler ' + caminhoPlano + ' (' + e.message + ')');
    return 1;
  }
  process.stdout.write(tabela(plano, aulas, indice).concat(NOTA).join('\n') + '\n');
  return 0;
}

if (require.main === module) process.exit(principal());

module.exports = {
  tabela, nota: NOTA, objetivosDoPlano, aulasPorObjetivo, ancoraDaSequencia,
  exerciciosDaFonte,
};

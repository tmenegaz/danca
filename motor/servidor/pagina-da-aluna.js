'use strict';

/**
 * pagina-da-aluna.js — A PÁGINA DO ALUNO, e não um ficheiro `.md` para descarregar (11/12/2026).
 *
 * PORQUE EXISTE, e a frase é dela: «ele aparece em arquivo Markdown pra mim. Não me leva pra página.
 * […] a gente não tinha conversado sobre isso? Nós até elaboramos toda uma estrutura de acesso pra o
 * aluno chegar até essa página». Está no `PLANO-DOS-RELATORIOS.md` §4.2 desde 09/12, e o acesso por
 * link já existia — o que não existia era a PÁGINA. Este ficheiro é ela.
 *
 * A PÁGINA É DO ALUNO, E SÓ DELE. O link ancora numa aluna (`liberacao.criar` recusa sem ela), o
 * token chega ao `/acesso/<token>` e o registo diz de quem é. **Nenhuma linha daqui aceita um id de
 * aluna vindo do pedido**: quem chama passa o que o REGISTO diz, e não o que a URL diz.
 *
 * AS CINCO ABAS SÃO AS QUE ELA DESENHOU (§4.2), e a ordem é a do trabalho:
 *
 *   · **O que trabalhei** — a listagem empilhada, da aula mais recente para a mais antiga, sem
 *     repetir o que não mudou («uma vez que ele já sabe qual é a turma […] não precisa ficar
 *     repetindo toda vez»);
 *   · **Como estou** — as marcas da última aula com registo, na régua da turma, contra a linha de
 *     base;
 *   · **O que se espera de mim** — o objetivo geral, os específicos, e o que o professor declarou
 *     que observa (o PO), nas palavras dele;
 *   · **A minha anamnese** — o que foi medido no corpo dela, quando, e quem mediu («é uma
 *     informação do aluno, é dele»);
 *   · **As avaliações** — a formativa e a somativa, com o que foi medido em cada uma.
 *
 * O QUE ELA NÃO AFIRMA, e é a regra de sempre:
 *
 *   · **não compara com colegas** — a página não sabe que existe outra aluna, e não há aqui uma
 *     linha que a mencione;
 *   · **não conclui aprendizagem** — mostra o que foi observado e a régua com que se mediu, e o
 *     juízo é de quem lê (P-06);
 *   · **«não observado» ≠ «não aconteceu»** — uma aula em que ela faltou diz «não esteve»; uma
 *     aula observada e sem marca diz «não foi observado»; e uma aula sem registo não gera linha.
 */

const { esc } = require('./estado-html.js');
/* `dataBr` vem dos helpers da lib das vistas — a MESMA formatação de data da casa (dd/mm/aaaa).
 * Uma segunda função de data aqui seria uma segunda forma de escrever a mesma coisa. */
const { dataBr } = require('../../tools/lib-vistas.js').helpers;

/* ═══ AS PEÇAS DA PÁGINA ═════════════════════════════════════════════════════════════════════════
 *
 * Duas regras que vêm do `IDENTIDADE-VISUAL.md` e que aqui se cumprem de propósito:
 *
 *   1. **as cinco abas são o MESMO controle** do resto da casa (`role="tab"`, `aria-selected`), e
 *      não um segundo desenho de abas;
 *   2. **as medidas são as da folha** — 15px/1.5 na `--ui`, raio 2, filete na `--gold-borda`. Esta
 *      página é servida sozinha (o CSS pode ser exactamente o que falhou), e por isso DECLARA o que
 *      usa em vez de referenciar. É o mesmo regime da `estado-html.js`, e o `check-identidade`
 *      confere os valores. */
const CSS_DA_PAGINA = [
  'main{max-width:44rem}',
  'h1{margin:0 0 .2rem}',
  '.olho{margin:0;font:500 12px/1.4 var(--ui);letter-spacing:.09em;text-transform:uppercase;' +
    'color:var(--gold-texto)}',
  '.ficha{margin:.15rem 0;font:500 13px/1.5 var(--ui);color:var(--gold-texto)}',
  '.regua{margin:.6rem 0 0;font:500 13px/1.5 var(--ui);color:var(--soft)}',
  '.regua b{color:var(--burgundy);font-weight:600}',
  // As abas: a mesma marca do `ciclo.css` (`.abas`/`.aba`), declarada porque esta página viaja só.
  '.abas{display:flex;flex-wrap:wrap;gap:.3rem;margin:1.2rem 0 0;padding:0 0 .5rem;' +
    'border-bottom:1px solid var(--gold-borda)}',
  '.aba{font:500 13px/1.4 var(--ui);padding:7px 11px;border:1px solid transparent;' +
    'border-radius:var(--raio-2);background:none;color:var(--soft);cursor:pointer;margin:0}',
  '.aba[aria-selected="true"]{color:var(--burgundy);border-color:var(--gold-borda);' +
    'background:var(--creme-5);font-weight:600}',
  '.aba:focus-visible{outline:2px solid var(--burgundy);outline-offset:2px}',
  '[role="tabpanel"]{padding-top:1rem}',
  '[role="tabpanel"][hidden]{display:none}',
  // A entrada de uma aula na listagem empilhada — uma caixa por aula, com a data à frente.
  '.aula{margin:0 0 1rem;padding:.7rem .9rem;border:1px solid var(--gold-borda);' +
    'border-radius:var(--raio-2);background:var(--branco)}',
  '.aula h3{margin:0 0 .35rem;font:600 15px/1.3 var(--ui);color:var(--burgundy)}',
  '.aula p{margin:.25rem 0;font-size:15px}',
  '.marca{font:500 14px/1.5 var(--ui)}',
  'ul{margin:.3rem 0;padding-left:1.1rem}',
  'li{margin:.2rem 0;font-size:15px}',
  '.vazio{margin:.4rem 0;font:500 14px/1.5 var(--ui);color:var(--gold-texto)}',
  '.nota{margin:.8rem 0 0;font:500 12px/1.5 var(--ui);color:var(--gold-texto)}',
  'dialog{max-width:22rem;border:1px solid var(--gold-borda);border-radius:var(--raio-3);' +
    'padding:1.2rem}',
].join('');

const ABA = (id, rotulo, selecionada) => '<button class="aba" role="tab" type="button"'
  + ' id="aba-' + id + '" aria-controls="painel-' + id + '"'
  + ' aria-selected="' + (selecionada ? 'true' : 'false') + '">' + rotulo + '</button>';

const PAINEL = (id, visivel, corpo) => '<section role="tabpanel" id="painel-' + id + '"'
  + ' aria-labelledby="aba-' + id + '"' + (visivel ? '' : ' hidden') + '>' + corpo + '</section>';

/* ═══ A LEITURA DO DADO ═════════════════════════════════════════════════════════════════════════
 *
 * Sem biblioteca de vistas: a página do aluno NÃO é o relatório do professor. O relatório é
 * descritivo e exaustivo — imprime as colunas do ciclo, os blocos, as heranças. Aqui o leitor é
 * outro: quem abre isto quer saber o que trabalhou e como está, e uma tabela de sete colunas com
 * notação de perna não lhe diz nada. O que se lê é o RÓTULO da coluna e a MARCA, e mais nada.
 *
 * `marcasDaAula` devolve `[rótulo, valor]`, e é deliberadamente pobre: só o que se pode dizer sem
 * traduzir. Um valor técnico que o professor lançou sai como ele o escreveu — não se reescreve a
 * observação de ninguém. */
function blocosDaAula(dados, aula, alunaId, captura) {
  const saida = [];
  const conhece = new Set([
    'data', 'duracao_min', 'presentes', 'ausentes', 'relatorio', 'config', 'ultimo_lancamento',
    'condicoes_contorno', 'por_aluna', 'plano_seguido',
  ]);
  Object.keys(aula || {}).forEach((chave) => {
    const bloco = aula[chave];
    if (conhece.has(chave)) return;
    if (!bloco || typeof bloco !== 'object' || Array.isArray(bloco)) return;
    const daPessoa = bloco[alunaId];
    if (!daPessoa) return;
    const marcas = [];
    if (Array.isArray(daPessoa)) {
      // a linha de base revisitada: uma lista de `{item, marca}`
      daPessoa.forEach((x) => { if (x && x.item && x.marca) marcas.push([x.item, x.marca]); });
    } else if (typeof daPessoa === 'object') {
      Object.keys(daPessoa).forEach((k) => {
        const v = daPessoa[k];
        if (v === undefined || v === null || v === '') return;
        marcas.push([rotuloDaColuna(chave, k, captura), v]);
      });
    }
    if (marcas.length) saida.push({ chave, marcas });
  });
  return saida;
}

/* O RÓTULO DA COLUNA, O DA FOLHA DE CAPTURA (11/12/2026).
 *
 * O DEFEITO, visto por ela na aba «Como estou»: «battement tendu perna ed 1: Bom». A chave interna
 * passada por um formatador — o mesmo defeito do `demi-plie` a sair no lugar do nome, e o que ela
 * chamou «isola [o rótulo] do que a gente tem».
 *
 * A folha de captura DECLARA o rótulo legível de cada coluna (`Battement tendu · [Perna: ED 1ª]`).
 * A ordem de leitura é a mesma da página do professor: a chave exata, depois o exercício de que a
 * chave é prefixo (a convenção antiga do §2.1), e só no fim o formatador — que é honesto para uma
 * chave que ninguém declarou, e nunca para uma que a folha declara. */
function rotuloDaColuna(bloco, chave, captura) {
  const colunas = [];
  (((captura && captura.blocos) || [])).forEach((b) => {
    if (!b || b.chave !== bloco) return;
    ((b.colunas) || []).forEach((c) => { if (c && c.chave) colunas.push(c); });
  });
  const exata = colunas.find((c) => c.chave === chave);
  if (exata) return exata.rotulo || rotuloHumano(exata.chave);
  let casou = null;
  colunas.forEach((c) => {
    if (c.chave.indexOf(String(chave) + '_') !== 0) return;
    if (!casou || c.chave.length < casou.chave.length) casou = c;
  });
  if (casou) return casou.rotulo || rotuloHumano(casou.chave);
  return rotuloHumano(chave);
}

/** O nome do BLOCO da aula — «Barra», «Centro» — como a folha o declara. */
function nomeDoBloco(chave, captura) {
  const bloco = (((captura && captura.blocos) || [])).find((b) => b && b.chave === chave);
  return (bloco && bloco.rotulo) || rotuloHumano(chave);
}

/** A chave de um campo escrita para ser lida — `sustentar_a_transferencia` não é português. */
function rotuloHumano(chave) {
  const cru = String(chave == null ? '' : chave).trim();
  if (!cru) return '';
  return cru.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/** As aulas em que ela ESTEVE, da mais recente para a mais antiga. */
function aulasDaAluna(dados, alunaId) {
  const aulas = (dados && dados.aulas) || {};
  return Object.keys(aulas)
    .filter((k) => {
      const a = aulas[k];
      if (!a) return false;
      const presentes = Array.isArray(a.presentes) ? a.presentes : [];
      return presentes.indexOf(alunaId) !== -1;
    })
    .sort()
    .reverse()
    .map((k) => ({ n: k, aula: aulas[k] }));
}

/* ═══ A ABA «O QUE TRABALHEI» — a listagem empilhada ═════════════════════════════════════════════
 *
 * A REGRA DE NÃO REPETIR, e ela é palavra dela: «uma vez que ele já sabe qual é a turma, qual é o
 * elenco, qual é o objetivo, qual é o plano de ensino, não precisa ficar repetindo toda vez no
 * relatório. A gente só vai atualizando as informações que o professor lança no formulário.»
 *
 * A implementação é a mais honesta que há: compara com a aula ANTERIOR (a seguinte na ordem do
 * tempo) e mostra só o que mudou. Uma marca que continua igual não se repete; uma que mudou aparece
 * com o valor novo. E o que aparece pela primeira vez aparece — senão a primeira aula não teria
 * nada.
 *
 * **O QUE ISSO CUSTA, e fica dito:** quem lê a segunda aula e vê uma linha só pode pensar que só se
 * observou aquilo. Por isso a entrada diz, no fim, quantas marcas ficaram iguais — «mais 5 que
 * continuam como estavam». Sem essa frase, «não mudou» e «não foi observado» ler-se-iam igual. */
function abaOQueTrabalhei(dados, alunaId, capturas) {
  const lista = aulasDaAluna(dados, alunaId);
  if (!lista.length) {
    return '<p class="vazio">Ainda não há aula registada com a sua presença.</p>';
  }
  const partes = [];
  lista.forEach(({ n, aula }, i) => {
    const anterior = lista[i + 1] ? lista[i + 1].aula : null;
    /* A COMPARAÇÃO USA A MESMA FOLHA DA LEITURA (11/12/2026). A chave do mapa é
     * `bloco + rótulo`, e o rótulo passou a vir da folha de captura — se um dos lados a tivesse e o
     * outro não, nenhuma marca voltaria a casar e TODA a aula pareceria nova. O defeito apareceu na
     * prova («uma aula sem marca nova di-lo»), e é a razão de a folha viajar para os dois lados. */
    const antes = anterior
      ? mapaDeMarcas(anterior, alunaId, (capturas || {})[lista[i + 1].n]) : new Map();
    const blocos = blocosDaAula(dados, aula, alunaId, (capturas || {})[n]);
    const mudaram = [];
    let iguais = 0;
    blocos.forEach(({ chave, marcas }) => {
      marcas.forEach(([rotulo, valor]) => {
        const id = chave + '\u0000' + rotulo;
        if (antes.has(id) && String(antes.get(id)) === String(valor)) { iguais += 1; return; }
        mudaram.push([chave, rotulo, valor]);
      });
    });
    const duracao = aula.duracao_min ? Math.round(Number(aula.duracao_min)) + ' min' : '';
    /* O BLOCO É DITO (11/12/2026). Sem ele, a mesma marca aparece duas vezes com valores
     * diferentes — «Battement tendu …: Bom» e, três linhas abaixo, «Battement tendu …: Precisa
     * melhorar» —, porque são a BARRA e o CENTRO. Duas linhas iguais com valores opostos não se
     * leem: o bloco é a primeira metade do nome do que se observou. */
    const porBloco = new Map();
    mudaram.forEach(([chave, rotulo, valor]) => {
      if (!porBloco.has(chave)) porBloco.set(chave, []);
      porBloco.get(chave).push([rotulo, valor]);
    });
    const linhas = [];
    porBloco.forEach((itens, chave) => {
      linhas.push('<li><span class="marca">' + esc(nomeDoBloco(chave, (capturas || {})[n]))
        + '</span><ul>'
        + itens.map(([rotulo, valor]) => '<li><span class="marca">' + esc(rotulo) + ':</span> '
          + esc(valor) + '</li>').join('') + '</ul></li>');
    });
    partes.push('<div class="aula">'
      + '<h3>Aula ' + esc(n) + ' — ' + esc(dataBr(aula.data) || 'sem data') + '</h3>'
      + (duracao ? '<p class="ficha">Duração executada: ' + esc(duracao) + '</p>' : '')
      + (linhas.length
        ? '<ul>' + linhas.join('') + '</ul>'
        : '<p class="vazio">Esta aula não tem marca nova: tudo o que se observou continua como na '
          + 'aula anterior.</p>')
      + (iguais ? '<p class="nota">Mais ' + iguais + ' marca' + (iguais === 1 ? '' : 's')
        + ' que continua' + (iguais === 1 ? '' : 'm') + ' como estava' + (iguais === 1 ? '' : 'm')
        + ' na aula anterior.</p>' : '')
      + '</div>');
  });
  return partes.join('');
}

function mapaDeMarcas(aula, alunaId, captura) {
  const mapa = new Map();
  // Os blocos vêm com a chave; o mapa precisa do mesmo par que a comparação usa. A comparação é
  // por CHAVE e por RÓTULO — e os dois continuam estáveis sem a folha de captura (é a chave que
  // identifica o aspecto; o rótulo só o nomeia).
  const faux = { aulas: { x: aula } };
  blocosDaAula(faux, aula, alunaId, captura).forEach(({ chave, marcas }) => {
    marcas.forEach(([rotulo, valor]) => mapa.set(chave + '\u0000' + rotulo, valor));
  });
  return mapa;
}

/* ═══ A ABA «COMO ESTOU» ═════════════════════════════════════════════════════════════════════════ */

/* OS ASPECTOS DA LINHA DE BASE, por item — a chave e o texto que o professor leu.
 *
 * O BLOCO `linha_de_base` do lançamento é a LINHA DE BASE REVISITADA: uma marca por item do PO, em
 * cada aula. É dele que sai o «onde eu estava → onde estou», e é a única forma de o dizer sem
 * inventar: a PRIMEIRA marca registada é a base do registo, a ÚLTIMA é o agora. */
function linhaDeBaseDaAluna(dados, alunaId) {
  const aulas = (dados && dados.aulas) || {};
  const porItem = new Map();
  Object.keys(aulas).sort().forEach((n) => {
    const bloco = aulas[n] && aulas[n].linha_de_base;
    const dela = bloco && bloco[alunaId];
    if (!Array.isArray(dela)) return;
    dela.forEach((x) => {
      if (!x || !x.chave || !x.marca) return;
      if (!porItem.has(x.chave)) porItem.set(x.chave, { chave: x.chave, item: x.item || x.chave, marcas: [] });
      porItem.get(x.chave).marcas.push({ n, marca: x.marca });
    });
  });
  return [...porItem.values()];
}

function abaComoEstou(dados, alunaId, regua, po, capturas) {
  const lista = aulasDaAluna(dados, alunaId);
  if (!lista.length) {
    return '<p class="vazio">Ainda não há aula registada com a sua presença.</p>';
  }
  const ultima = lista[0];
  const blocos = blocosDaAula(dados, ultima.aula, alunaId, (capturas || {})[ultima.n]);
  const total = blocos.reduce((s, b) => s + b.marcas.length, 0);
  if (!total) {
    return '<p class="vazio">A última aula com registo (aula ' + esc(ultima.n)
      + ') não tem marca nenhuma para você — o professor não observou.</p>';
  }

  /* A LINHA DE BASE, E O QUE MUDOU DESDE ELA (11/12/2026).
   *
   * O `PLANO-DOS-RELATORIOS.md` §4.2 pede esta aba «na régua da turma, **contra a linha de base**». A
   * versão anterior mostrava só as marcas da última aula — um retrato sem termo de comparação, e ela
   * perguntou, com razão, para que servia. Agora são duas colunas: **a base** (a primeira marca
   * registada, com a aula em que apareceu) e **agora** (a da última aula com registo).
   *
   * O QUE NÃO SE DIZ: não se calcula nota, variação, percentagem nem seta de «melhorou/piorou». A
   * ordem da régua é do plano, e mesmo ela não é uma escala numérica — «Precisa melhorar → Recomeçar»
   * é um movimento no vocabulário da escola, e quem o interpreta é o professor. */
  const base = linhaDeBaseDaAluna(dados, alunaId);
  const comBase = base.map((x) => ({
    item: x.item,
    primeira: x.marcas[0],
    ultima: x.marcas[x.marcas.length - 1],
    mudou: String(x.marcas[0].marca) !== String(x.marcas[x.marcas.length - 1].marca),
  }));

  const partes = ['<p class="ficha">Aula ' + esc(ultima.n) + ' — '
    + esc(dataBr(ultima.aula.data) || 'sem data') + ' (a mais recente com registo)</p>'];

  if (comBase.length) {
    const corpo = comBase.map((x) => '<tr><td>' + esc(x.item) + '</td>'
      + '<td>' + esc(x.primeira.marca) + ' <span class="discreto">(aula ' + esc(x.primeira.n)
      + ')</span></td><td>' + esc(x.ultima.marca) + ' <span class="discreto">(aula '
      + esc(x.ultima.n) + ')</span></td></tr>').join('');
    partes.push('<h3>Onde eu estava, e onde estou</h3>'
      + '<table class="tabela"><thead><tr><th>O que se observa</th><th>Primeiro registo</th>'
      + '<th>Agora</th></tr></thead><tbody>' + corpo + '</tbody></table>'
      + '<p class="nota">O «primeiro registo» é a primeira vez que o professor marcou esse aspecto '
      + 'em você — é a base do registo, e não um ponto de partida ideal. «Agora» é a última aula '
      + 'com marca.</p>');
    const mudaram = comBase.filter((x) => x.mudou);
    partes.push(mudaram.length
      ? '<p class="nota">' + mudaram.length + ' aspecto(s) mudaram de marca desde o primeiro '
        + 'registo; ' + (comBase.length - mudaram.length) + ' continua' 
        + (comBase.length - mudaram.length === 1 ? '' : 'm') + ' como estava' + (comBase.length - mudaram.length === 1 ? '' : 'm') + '.</p>'
      : '<p class="nota">Nenhum aspecto mudou de marca desde o primeiro registo.</p>');
  }

  /* O RESTO DO QUE A ÚLTIMA AULA OBSERVOU — os blocos que não são a linha de base. */
  const outros = blocos.filter((b) => b.chave !== 'linha_de_base');
  const linhas = [];
  outros.forEach(({ chave, marcas }) => {
    linhas.push('<li><span class="marca">' + esc(nomeDoBloco(chave, (capturas || {})[ultima.n]))
      + '</span><ul>' + marcas.map(([rotulo, valor]) => '<li><span class="marca">'
        + esc(rotulo) + ':</span> ' + esc(valor) + '</li>').join('') + '</ul></li>');
  });
  if (linhas.length) {
    partes.push('<h3>O que a aula ' + esc(ultima.n) + ' observou</h3><ul>' + linhas.join('') + '</ul>');
  }

  /* OS ASPECTOS QUE O PROFESSOR DECLAROU PARA A LINHA DE BASE E NÃO VOLTOU A MARCAR.
   *
   * O NOME É PRECISO, e a primeira versão não era: ela dizia «Ainda sem observação», comparando o
   * texto do PO (`o tendu`) com os itens marcados na linha de base — e o `o tendu` aparecia como
   * «sem observação» apesar de estar marcado no bloco da barra. Duas coisas com vocabulários
   * diferentes não se comparam por texto sem inventar o mapa entre elas, e inventá-lo é o que não
   * se faz. O que se diz, e é verdade: **os aspectos que o PO declara para a linha de base e que a
   * linha de base nunca marcou**. */
  const doPo = [];
  ((po && po.linhaDeBase) || []).forEach((g) => {
    const aspecto = String((g && g.aspectosObservados) || '').trim();
    if (aspecto) doPo.push(aspecto);
  });
  const naBase = new Set(comBase.map((x) => String(x.item).trim().toLowerCase()));
  const semMarca = doPo.filter((a) => !naBase.has(a.toLowerCase()));
  if (semMarca.length) {
    partes.push('<h3>Declarados na linha de base, e ainda sem marca nela</h3><ul>'
      + semMarca.map((a) => '<li>' + esc(a) + '</li>').join('') + '</ul>'
      + '<p class="nota">O professor declarou estes aspectos para a linha de base, e a linha de '
      + 'base ainda não os marcou. Não é uma falta sua, e não quer dizer que não foram observados '
      + 'noutro bloco da aula.</p>');
  }

  if (regua.length) {
    partes.push('<p class="nota">As palavras são as da régua desta turma: <b>'
      + esc(regua.join(' · ')) + '</b>. A régua diz a escala; o que está marcado é o que o '
      + 'professor observou.</p>');
  }
  partes.push('<p class="nota">«Não observado» e «não aconteceu» são coisas diferentes. O que não '
    + 'está aqui não foi registado — não quer dizer que não tenha acontecido.</p>');
  return partes.join('');
}

/* ═══ A ABA «O QUE SE ESPERA DE MIM» ═════════════════════════════════════════════════════════════ */

function abaOQueSeEspera(po, plano) {
  const partes = [];

  /* OS NOMES SÃO OS DA CASA (11/12/2026). Aqui estava «O que se quer alcançar» — uma expressão que
   * não existe em documento nenhum deste repositório, e que eu escrevi. O que existe:
   *
   *   · **objetivo geral do ciclo** — o pré-requisito 1 do `REGRAS.md`, e o campo `objetivoGeral`
   *     do plano;
   *   · **os marcos por aula** — o `marcosPorAula` do plano, que é *literalmente* a mesma coisa que
   *     os `objetivosEspecificos` (as mesmas seis frases neste ciclo) e por isso se lê UMA vez, com
   *     um nome só;
   *   · **o horizonte** — «objetivo geral de conjunto» no formulário do PO: o que se constrói ao
   *     longo de vários ciclos. É o que responde à pergunta dela — «naquele ciclo a gente vai chegar
   *     aonde? […] é pra gente aprender a fazer o quê?». */
  const geral = String((plano && plano.objetivoGeral) || '').trim();
  if (geral) partes.push('<h3>Objetivo geral do ciclo</h3><p>' + esc(geral) + '</p>');

  const horizonte = String((po && po.horizonte) || '').trim();
  if (horizonte) {
    partes.push('<h3>O horizonte</h3><p>' + esc(horizonte) + '</p>'
      + '<p class="nota">É o objetivo de conjunto, ao longo de vários ciclos: onde a turma deve '
      + 'estar no fim do ano.</p>');
  }

  const marcos = ((plano && Array.isArray(plano.marcosPorAula)) ? plano.marcosPorAula : [])
    .filter((m) => m && (m.marco || m.n));
  if (marcos.length) {
    partes.push('<h3>Os marcos por aula</h3><ul>'
      + marcos.map((m) => '<li><span class="marca">Aula ' + esc(m.n) + ':</span> '
        + esc(m.marco) + '</li>').join('') + '</ul>'
      + '<p class="nota">É onde cada aula quer chegar — o objetivo específico daquela aula.</p>');
  }

  const itens = Array.isArray(po && po.itensPorDimensao) ? po.itensPorDimensao : [];
  if (itens.length) {
    const porEixo = new Map();
    itens.forEach((r) => {
      if (!r || typeof r !== 'object') return;
      const eixo = String(r.eixo || 'Observação').trim();
      const dimensao = String(r.dimensao || '').trim();
      const lista = String(r.itens || '').split(/[;\n]+/).map((x) => x.trim())
        .filter((x) => x && !/^sem\s+(restri|nenhum|altera)/i.test(x));
      if (!lista.length) return;
      if (!porEixo.has(eixo)) porEixo.set(eixo, []);
      porEixo.get(eixo).push({ dimensao, lista });
    });
    const blocos = [];
    porEixo.forEach((dims, eixo) => {
      const linhas = [];
      dims.forEach((d) => {
        linhas.push('<li><b>' + esc(d.dimensao || eixo) + '</b><ul>'
          + d.lista.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></li>');
      });
      blocos.push('<h3>' + esc(eixo) + '</h3><ul>' + linhas.join('') + '</ul>');
    });
    partes.push('<h3>O que o professor observa em você</h3>' + blocos.join(''));
  }
  if (!partes.length) {
    return '<p class="vazio">O plano e o instrumento deste ciclo ainda não estão publicados.</p>';
  }
  return partes.join('')
    + '<p class="nota">Estas são as palavras do professor, no plano e no instrumento do ciclo. '
    + 'Não são uma nota nem uma promessa: são o que ele se propôs observar.</p>';
}

/* ═══ A ABA «A MINHA ANAMNESE» ═══════════════════════════════════════════════════════════════════ */

function abaAnamnese(anamneses, alunaId, professorNome) {
  const minhas = (Array.isArray(anamneses) ? anamneses : [])
    .filter((x) => x && String(x.alunaId || '') === String(alunaId));
  if (!minhas.length) {
    return '<p class="vazio">Ainda não há anamnese registada para você.</p>';
  }
  const partes = [];
  minhas.sort((a, b) => String(a.quando || '').localeCompare(String(b.quando || '')));
  minhas.forEach((x) => {
    const respostas = x.respostas && typeof x.respostas === 'object' ? x.respostas : {};
    const linhas = [];
    Object.keys(respostas).forEach((k) => {
      const v = respostas[k];
      if (v === undefined || v === null || v === '') return;
      if (typeof v === 'object' && !Array.isArray(v)) {
        const dentro = Object.keys(v).filter((kk) => v[kk] !== undefined && v[kk] !== null && v[kk] !== '')
          .map((kk) => rotuloHumano(kk) + ': ' + v[kk]);
        if (dentro.length) linhas.push('<li><b>' + esc(rotuloHumano(k)) + '</b><ul>'
          + dentro.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul></li>');
        return;
      }
      linhas.push('<li><b>' + esc(rotuloHumano(k)) + ':</b> ' + esc(v) + '</li>');
    });
    partes.push('<div class="aula"><h3>' + esc(dataBr(x.quando) || 'sem data') + '</h3>'
      + (linhas.length ? '<ul>' + linhas.join('') + '</ul>'
        : '<p class="vazio">O registo existe e não traz respostas legíveis.</p>')
      + '<p class="nota">Quem mediu: ' + esc(x.professor || professorNome || 'o professor')
      + '.</p></div>');
  });
  return partes.join('')
    + '<p class="nota">A anamnese é sua: é o que foi medido no seu corpo, quando foi medido e por '
    + 'quem. Ela não muda — um registo novo acrescenta-se ao lado, e os dois ficam.</p>';
}

/* ═══ A ABA «AS AVALIAÇÕES» ═════════════════════════════════════════════════════════════════════ */

function abaAvaliacoes(meta, dados, alunaId) {
  const aulas = Array.isArray(meta && meta.aulas) ? meta.aulas : [];
  const comEntrega = aulas.filter((a) => a && Array.isArray(a.entregas) && a.entregas.length);
  if (!comEntrega.length) {
    return '<p class="vazio">Este ciclo ainda não declara as duas avaliações.</p>';
  }
  const partes = [];
  comEntrega.forEach((a) => {
    const nome = a.entregas.indexOf('somativa') !== -1 ? 'Avaliação somativa' : 'Avaliação formativa';
    const aula = (dados.aulas || {})[a.n];
    const esteve = aula && Array.isArray(aula.presentes) && aula.presentes.indexOf(alunaId) !== -1;
    const blocos = aula ? blocosDaAula(dados, aula, alunaId) : [];
    const linhas = [];
    blocos.forEach(({ marcas }) => marcas.forEach(([r, v]) =>
      linhas.push('<li><span class="marca">' + esc(r) + ':</span> ' + esc(v) + '</li>')));
    partes.push('<div class="aula"><h3>' + esc(nome) + ' — aula ' + esc(a.n)
      + (a.data ? ' · ' + esc(dataBr(a.data)) : '') + '</h3>'
      + (!aula
        ? '<p class="vazio">Esta aula ainda não tem registo.</p>'
        : (esteve ? '' : '<p class="vazio">Você não esteve nesta aula.</p>')
          + (linhas.length ? '<ul>' + linhas.join('') + '</ul>'
            : '<p class="vazio">' + (esteve
              ? 'Não há marca registada nesta aula para você.'
              : '') + '</p>'))
      + '</div>');
  });
  return partes.join('')
    + '<p class="nota">A formativa é a aula do meio do ciclo; a somativa é a última. O que está '
    + 'aqui é o que foi observado nelas — a página não converte isso numa nota.</p>';
}

/* ═══ A PÁGINA ═══════════════════════════════════════════════════════════════════════════════════ */

/**
 * Monta a página da aluna. Recebe o que já foi lido e decidido por quem chama — **e o `alunaId` é
 * do REGISTO do acesso, nunca do pedido.**
 *
 *   { apelido, alunaId, escolaNome, modalidade, turma, elenco, professorNome,
 *     ciclos: [{ meta, dados, po, plano }], anamneses: [{ id, quando, professor, respostas }],
 *     regua: ['Bom', ...], quando: '2026-12-11T…' }
 */
function paginaDaAluna(dados) {
  const d = dados && typeof dados === 'object' ? dados : {};
  const alunaId = String(d.alunaId || '').trim();
  const apelido = String(d.apelido || alunaId || 'aluna');
  const ciclos = Array.isArray(d.ciclos) ? d.ciclos.filter((c) => c && c.dados) : [];
  const regua = Array.isArray(d.regua) ? d.regua : [];

  /* AS ABAS SÃO DE TODOS OS CICLOS DELA, e não de um: uma aluna pode ter mais de uma modalidade, e
   * cada ciclo é um contrato. A página mostra os ciclos em sequência, do mais recente para o mais
   * antigo, cada um com o seu cabeçalho — é a mesma regra do nicho da aluna nos Bastidores. */
  const porCiclo = ciclos.map((c) => {
    const meta = c.meta || {};
    const aulasDoCiclo = aulasDaAluna(c.dados, alunaId);
    return {
      meta,
      dados: c.dados,
      po: c.po,
      plano: c.plano,
      /* AS FOLHAS VIAJAM COM O CICLO (11/12/2026) — sem elas o rótulo da coluna cai no formatador e
       * a página diz «battement tendu perna ed 1». O campo estava no objeto carregado e era perdido
       * AQUI, neste mapa que lista os campos à mão. */
      capturas: c.capturas || {},
      temAula: aulasDoCiclo.length > 0,
    };
  });
  const comAula = porCiclo.filter((c) => c.temAula);
  const referencia = comAula.length ? comAula : porCiclo;

  const ficha = [];
  if (d.modalidade) ficha.push(esc(d.modalidade));
  if (d.turma) ficha.push(esc(d.turma));
  if (d.elenco) ficha.push('elenco ' + esc(d.elenco));
  if (d.professorNome) ficha.push('professor ' + esc(d.professorNome));
  referencia.forEach((c) => {
    const periodo = [c.meta.inicio, c.meta.fim].filter(Boolean).map(dataBr).filter(Boolean).join(' a ');
    ficha.push('ciclo ' + esc(c.meta.id || '—') + (periodo ? ' · ' + esc(periodo) : ''));
  });

  const primeiro = referencia[0] || { dados: { aulas: {} }, po: null, plano: null, meta: {}, capturas: {} };
  const corpo = [
    /* SEM `<h1>` AQUI. A casca (`paginaEstado`) já escreve o título da página como `<h1>`, e um
     * segundo daria dois títulos de nível 1 no mesmo documento — que é o defeito de acessibilidade
     * mais fácil de não ver num browser e o mais óbvio num leitor de ecrã. O nome dela vai no
     * `<h1>` da casca, e o `<header>` daqui diz o resto. */
    '<header>',
    '<p class="olho">Sistema Lastro · ' + esc(d.escolaNome || d.escola || 'escola') + '</p>',
    ficha.length ? '<p class="ficha">' + ficha.join(' · ') + '</p>' : '',
    regua.length ? '<p class="regua">A régua desta turma: <b>' + esc(regua.join(' · ')) + '</b></p>' : '',
    '</header>',
    '<div class="abas" role="tablist">',
    ABA('trabalhei', 'O que trabalhei', true),
    ABA('como-estou', 'Como estou', false),
    ABA('espera', 'O que se espera de mim', false),
    ABA('anamnese', 'A minha anamnese', false),
    ABA('avaliacoes', 'As avaliações', false),
    '</div>',
    PAINEL('trabalhei', true, abaOQueTrabalhei(primeiro.dados, alunaId, primeiro.capturas)),
    PAINEL('como-estou', false, abaComoEstou(primeiro.dados, alunaId, regua, primeiro.po,
      primeiro.capturas)),
    PAINEL('espera', false, abaOQueSeEspera(primeiro.po, primeiro.plano)),
    PAINEL('anamnese', false, abaAnamnese(d.anamneses, alunaId, d.professorNome)),
    PAINEL('avaliacoes', false, abaAvaliacoes(primeiro.meta, primeiro.dados, alunaId)),
    '<p class="nota">Esta página é só sua. Ela não compara você com ninguém, não dá nota e não '
    + 'conclui nada sobre o que você aprendeu — mostra o que foi registado e com que régua se mediu.'
    + '</p>',
  ].join('');

  /* O SCRIPT DAS ABAS É O MÍNIMO, e sem ele a página continua a funcionar: todos os painéis estão
   * no HTML, e o `hidden` do primeiro é o único que esconde. Um navegador sem JavaScript vê o
   * primeiro e não troca — que é pior do que ter abas, e melhor do que uma página em branco. */
  const script = '<script>(function(){'
    + 'var abas=[].slice.call(document.querySelectorAll(\'.aba\'));'
    + 'function abrir(id){abas.forEach(function(b){'
    + 'var dentro=b.getAttribute(\'aria-controls\')===\'painel-\'+id;'
    + 'b.setAttribute(\'aria-selected\',dentro?\'true\':\'false\');'
    + 'var p=document.getElementById(\'painel-\'+b.id.replace(/^aba-/,\'\'));'
    + 'if(p){if(dentro){p.removeAttribute(\'hidden\');}else{p.setAttribute(\'hidden\',\'\');}}'
    + '});}'
    + 'abas.forEach(function(b){b.addEventListener(\'click\',function(){'
    + 'abrir(b.id.replace(/^aba-/,\'\'));});});'
    + '})();</script>';

  /* O `<style>` VAI NO CORPO, e não no `<head>`: a página é montada por quem já embrulhou o corpo
   * numa casca (`paginaEstado`), e um segundo `<head>` seria inválido. Um `<style>` no corpo é
   * válido em HTML5, e é aplicado — é a forma de esta página declarar o que usa sem tocar na casca
   * de todas as páginas de estado. */
  return { corpo: '<style>' + CSS_DA_PAGINA + '</style>' + corpo + script };
}

/* ═══ A CARGA — o pacote publicado, decifrado com a chave do Worker ═════════════════════════════
 *
 * O QUE SE LÊ, e de onde:
 *
 *   · `ciclos.json` — o índice do pacote: quais são os ciclos, as datas, o `arquivo` de cada um, e
 *     as `entregas` (a formativa e a somativa, declaradas na etapa 2 da Fase A);
 *   · `<arquivo>` — o `-dados.json`, CIFRADO no pacote. Quem abre é o Worker, com a `SENHA_CRIPTO`
 *     dele — a mesma que cifra no «Guardar». **A senha da pessoa não abre isto**: ela autentica, e
 *     a chave é outra. É o desenho de 15/10/2026, e é o que permite o link do aluno não ter senha
 *     nenhuma;
 *   · `po-NN.json` e `plano-NN.json` — o que o professor declarou observar e o que se propôs.
 *
 * O QUE NÃO SE LÊ: nenhum dado vem do pedido. O `alunaId` é do registo do acesso, e o caminho é
 * montado AQUI a partir do prefixo da árvore — não há um parâmetro que escolha a escola.
 *
 * UMA FALHA NÃO DERRUBA A PÁGINA: cada ciclo que não abrir é omitido, e a página diz quantos são.
 * O contrário — uma lista vazia a passar por «não há nada» — é a mentira que este repositório já
 * pagou caro noutros sítios.
 */
async function carregarDaAluna({ env, alunaId, anamneses }) {
  const Cifra = require('../../tools/lib-cifra.js');
  const { prefixoDaArvore } = require('../nucleo/arvore-de-assets.js');
  const escola = String((env && env.ESCOLA_SLUG) || '').trim();
  const raiz = prefixoDaArvore(env);
  const senhaCripto = (env && env.SENHA_CRIPTO) || null;

  const ler = async (rel) => {
    if (!env || !env.ASSETS || typeof env.ASSETS.fetch !== 'function') return null;
    try {
      const r = await env.ASSETS.fetch(new URL(raiz + '/' + String(rel || '').replace(/^\/+/, ''),
        'https://assets.local'));
      return r && r.ok ? await r.text() : null;
    } catch (e) { return null; }
  };
  const lerJson = async (rel) => {
    const t = await ler(rel);
    if (!t) return null;
    try { return JSON.parse(t); } catch (e) { return null; }
  };

  /* O PACOTE NÃO ESTÁ NA RAIZ DA ESCOLA — ESTÁ DENTRO DA TURMA (11/12/2026).
   *
   * A árvore é `publicacao/<escola>/<variante>/`, e o `ciclos.json` vive lá dentro, ao lado do
   * `-dados.json` — é o caminho que o próprio formulário de lançamento usa (`./ciclos.json`, relativo
   * à página). Procurá-lo em `<escola>/ciclos.json` devolvia 404, e o defeito seria o pior desta
   * página: uma lista vazia a passar por «esta aluna não tem nada».
   *
   * QUEM DIZ QUAL É A PASTA É O `escola.json`, escrito pela montagem da publicação (`pastas`). É a
   * mesma fonte que o resto do motor usa para saber que turmas esta escola serve — e não uma
   * convenção copiada do nome do ficheiro de dados, que divergiria no dia em que houvesse duas.
   *
   * FALLBACK DECLARADO: sem `escola.json` (um pacote montado antes desta versão), a pasta única é
   * lida do próprio caminho do `-dados.json` — mas isso é o segundo degrau, e não a regra. */
  const identidade = await lerJson('escola.json');
  const pastas = (identidade && Array.isArray(identidade.pastas)) ? identidade.pastas.filter(Boolean) : [];
  const pasta = pastas.length === 1 ? String(pastas[0]) : '';
  const raizDoPacote = pasta ? pasta + '/' : '';

  const indice = await lerJson(raizDoPacote + 'ciclos.json');
  const lista = (indice && Array.isArray(indice.ciclos)) ? indice.ciclos : [];

  const ciclos = [];
  let naoAbriram = 0;
  for (const meta of lista) {
    if (!meta || !meta.arquivo) { naoAbriram += 1; continue; }
    const bruto = await lerJson(raizDoPacote + meta.arquivo);
    if (!bruto) { naoAbriram += 1; continue; }
    let dados = bruto;
    if (bruto._cifrado) {
      if (!senhaCripto) { naoAbriram += 1; continue; }
      try {
        const claro = await Cifra.decifrar(bruto._cifrado, senhaCripto,
          bruto._cifrado.iteracoes || 0);
        dados = JSON.parse(claro);
        // o envelope publica `apelidos` em claro; o claro é que manda quando os tem
        if (!dados.apelidos && bruto.apelidos) dados.apelidos = bruto.apelidos;
      } catch (e) { naoAbriram += 1; continue; }
    }
    const id = String(meta.id || '');
    const [po, plano] = await Promise.all([
      lerJson(raizDoPacote + 'po-' + id + '.json'),
      lerJson(raizDoPacote + 'plano-' + id + '.json'),
    ]);
    /* AS FOLHAS DE CAPTURA TAMBÉM (11/12/2026) — a página do aluno precisa do RÓTULO de cada
     * coluna, e ele só existe na folha («Battement tendu · [Perna: ED 1ª]»). Sem elas, a lista da
     * aula saía com a chave interna passada por um formatador («battement tendu perna ed 1»), que
     * é o defeito de sempre: um identificador a fazer de nome. Lidas só das aulas que existem. */
    const capturas = {};
    for (const n of Object.keys(dados.aulas || {}).sort()) {
      const c = await lerJson(raizDoPacote + 'captura-aula-' + n + '.json');
      if (c) capturas[n] = c;
    }
    ciclos.push({ meta, dados, po, plano, capturas });
  }

  /* A RÉGUA VEM DO PLANO — a mesma que o documento do professor imprime desde a etapa 1 da Fase A.
   * Sem plano, a lista sai vazia e a página não afirma escala nenhuma. */
  const regua = (() => {
    for (const c of ciclos) {
      const lista = (c.plano && c.plano.reguaDaRubrica) || [];
      const limpa = lista.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim());
      if (limpa.length) return limpa;
    }
    return [];
  })();

  /* O VÍNCULO DELA — a modalidade e o professor vêm da matrícula, que é onde a escola os declara.
   * Sem ela (uma aluna que já saiu, ou um KV que não respondeu), a página não os mostra: o
   * cabeçalho fica com o que é verdade — o ciclo e as datas —, em vez de inventar um nome. */
  let modalidade = '';
  let professorNome = '';
  try {
    const kv = env && env.PADD_KV;
    if (kv && escola) {
      const brutoM = await kv.get('bastidores/' + escola + '/matriculas');
      const listaM = brutoM ? JSON.parse(brutoM) : [];
      const meu = (Array.isArray(listaM) ? listaM : [])
        .find((m) => m && String(m.alunaId || '') === String(alunaId));
      const pareceSlug = (v) => /^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(String(v || ''));
      if (meu) {
        modalidade = String(meu.modalidade || '').trim();
        const bruto = String(meu.professorNome || meu.professor || '').trim();
        /* O NOME, E NÃO O SLUG. A matrícula guarda `professor` como slug (`demi-plie`), e o
         * `professorNome` só existe nas cargas que o trazem. Mostrar `demi-plie` a uma aluna é o
         * mesmo defeito do «nome do campo no papel»: um identificador interno a fazer de nome. Quando
         * o que veio parece slug, procura-se o nome na lista; se não estiver lá, fica o slug — que é
         * feio e é verdade, ao contrário de um nome inventado a partir dele. */
        professorNome = pareceSlug(bruto) ? '' : bruto;
      }
      if (!professorNome) {
        const brutoP = await kv.get('bastidores/' + escola + '/professores');
        const listaP = brutoP ? JSON.parse(brutoP) : [];
        const slug = String((meu && meu.professor) || (ciclos[0] && ciclos[0].dados
          && ciclos[0].dados.professor) || '').trim();
        const p = (Array.isArray(listaP) ? listaP : []).find((x) => x && String(x.slug || '') === slug);
        if (p && p.nome) professorNome = String(p.nome).trim();
      }
    }
  } catch (e) { /* sem vínculo, sem esses dois campos — e a página diz o que sabe */ }

  return { ciclos, regua, naoAbriram, escola, modalidade, professorNome };
}

module.exports = { paginaDaAluna, carregarDaAluna, rotuloHumano, blocosDaAula, aulasDaAluna };

'use strict';

/*
 * relatorios.js — AS DUAS PÁGINAS QUE FALTAVAM NA BANCADA (11/12/2026).
 *
 * O PEDIDO DELA, e é preciso: «Quando eu entro nos relatórios, você me pede a senha […] Quando eu
 * abro, eu tenho aqui um relatório completamente fora do padrão. E é isso que eu quero que você
 * faça lá no experimento: propostas para esse relatório com essas abas planejamento, execução,
 * alunas, instrumento e caderno dentro do nosso plano, nosso projeto de identidade visual, para
 * padronizar isso, porque tá completamente fora do padrão antigo. Não tem as listagens, não tem os
 * nichos. […] E a mesma coisa na página da aluna.»
 *
 * O QUE ESTAS DUAS BANCADAS SÃO. Não são o produto: são as duas páginas montadas com a **folha
 * verdadeira** (`ciclo.css`, embutido pelo construtor), a **casca de documento** da casa
 * (`header.doc` + `.conteudo`, com a barra e a coluna do menu) e as **peças do catálogo** — a
 * `.caixa`, o `.selo`, a `.trio` com as três caixinhas, a `.abas` da folha, as tabelas da folha.
 *
 * O QUE ELAS NÃO SÃO: não usam a casca de ESTADO (`paginaEstado`), que é a que as duas páginas
 * reais usam hoje — um cartão branco centrado, corpo em serifa. É exactamente esse o defeito que
 * ela viu, e é ele que estas bancadas existem para corrigir.
 *
 * AS OPÇÕES SÃO ESCOLHAS VERDADEIRAS, e não três desenhos:
 *   · **as abas** — a tira `.abas` da folha (a forma adoptada a 16/11/2026) ou o índice da própria
 *     página (`.toc-local`), com as secções seguidas;
 *   · **a aula** — uma linha de listagem com as três caixinhas (o padrão das oito listas) ou um
 *     cartão com tudo dentro.
 *
 * OS DADOS SÃO OS DO CICLO REAL — a `breu`, ciclo 01, as seis aulas lançadas, a Mari e a Vavá, a
 * régua `Bom · Precisa melhorar · Recomeçar`. Uma bancada com dados inventados mede uma tela que
 * ninguém vai ver, e o defeito que ela apontou (o rótulo cru, a marca repetida sem o bloco) só
 * aparece com o dado de verdade.
 */

/* ═══ O DADO ═════════════════════════════════════════════════════════════════════════════════════ */

const TURMA = {
  escola: 'Breu',
  modalidade: 'Balé clássico',
  variante: 'Cortina branca',
  professor: 'Demi Plié',
  ciclo: '01',
  periodo: '09/12/2026 → 25/12/2026',
  aulas: 8,
  regua: ['Bom', 'Precisa melhorar', 'Recomeçar'],
};

const OBJETIVO_GERAL = 'consolidar o alinhamento e a transferência de peso na turma Balé Nível 1, '
  + 'com musicalidade e controle do movimento';

const HORIZONTE = 'Ao fim do ano, a turma do Nível 1 deve sustentar o en dehors a partir do quadril e '
  + 'responder ao pulso sem contar a música em voz alta.';

/* OS MARCOS POR AULA — o `marcosPorAula` do plano, que é a **mesma coisa** que os
 * `objetivosEspecificos` (as seis frases são literalmente iguais). Uma lista, um nome. */
const MARCOS = [
  { n: '01', marco: 'reconhecer o apoio e alinhar o eixo vertical', blocos: 'Solo · Barra' },
  { n: '02', marco: 'transferir o peso entre os pés sem perder o alinhamento', blocos: 'Barra · Centro' },
  { n: '03', marco: 'sustentar a transferência com musicalidade e controle do movimento',
    blocos: 'Solo · Centro · Musicalidade' },
  { n: '04', marco: 'dobra e estica', blocos: 'Centro · Musicalidade' },
  { n: '05', marco: 'Equilíbrio em uma perna com o pé no chão e equilíbrio em duas pernas na meia-ponta',
    blocos: 'Centro · Musicalidade · Expressão' },
  { n: '06', marco: 'Paços largos consecutivos', blocos: 'Barra · Centro · Musicalidade' },
];

const VOLUME = [
  { bloco: 'Solo', proporcao: '30%', porque: 'Aquecimento e consciência corporal.' },
  { bloco: 'Barra', proporcao: '30%', porque: 'Apoio e alinhamento com a barra.' },
  { bloco: 'Centro', proporcao: '20%', porque: 'Transferência de peso sem apoio.' },
  { bloco: 'Musicalidade', proporcao: '10%', porque: 'Responder ao pulso.' },
  { bloco: 'Expressão', proporcao: '10%', porque: 'O braço e a cabeça.' },
];

/* AS SEIS AULAS LANÇADAS — `presentes`, `duracao_min`, `plano_seguido` e o que mudou, do JSON. */
const AULAS = [
  { n: '01', data: '09/12/2026', duracao: 40, presentes: 1, ausentes: 0, seguido: 'parcial',
    mudou: 'teste em partes teste', estado: 'com observação', marcas: 21 },
  { n: '02', data: '11/12/2026', duracao: 45, presentes: 1, ausentes: 0, seguido: 'sim',
    mudou: '', estado: 'com observação', marcas: 13 },
  { n: '03', data: '14/12/2026', duracao: 60, presentes: 1, ausentes: 0, seguido: 'nao',
    mudou: 'teste', estado: 'com observação', marcas: 10 },
  { n: '04', data: '16/12/2026', duracao: 45, presentes: 1, ausentes: 0, seguido: 'sim',
    mudou: '', estado: 'com observação', marcas: 12 },
  { n: '05', data: '18/12/2026', duracao: 45, presentes: 2, ausentes: 0, seguido: 'parcial',
    mudou: 'Em prate oexercíco com braços', estado: 'com observação', marcas: 18 },
  { n: '06', data: '21/12/2026', duracao: 45, presentes: 2, ausentes: 0, seguido: 'sim',
    mudou: '', estado: 'com observação', marcas: 21 },
];

const TURMA_DE_ALUNAS = [
  { nome: 'Mari', aulas: 2, de: 6, marcas: 27 },
  { nome: 'Vavá', aulas: 6, de: 6, marcas: 86 },
];

/* O PERCURSO DA MARI — «o mesmo aspecto a mudar de marca», que é o que a página tem de mostrar em
 * vez de dois números. Sai da `linha_de_base` das aulas 05 e 06 (a Mari entrou na 05). */
const PERCURSO = [
  { aspecto: 'Mobilidade de quadril (en dehors de origem)', de: 'Bom', em: '05', para: 'Precisa melhorar', em2: '06' },
  { aspecto: 'Flexibilidade dos isquiotibiais', de: 'Bom', em: '05', para: 'Precisa melhorar', em2: '06' },
  { aspecto: 'Rotação e amplitude dos ombros', de: 'Bom', em: '05', para: 'Precisa melhorar', em2: '06' },
  { aspecto: 'Battement tendu · [Perna: ED 1ª ○ - ●]', de: 'Bom', em: '05', para: 'Precisa melhorar', em2: '06' },
  { aspecto: 'Plié · [Quadril: ED 1ª ↓ ↑ ED]', de: 'Bom', em: '05', para: 'Recomeçar', em2: '06' },
  { aspecto: 'Battement tendu · [Perna: ED 1ª ○ - ● 1ª]', de: 'Bom', em: '05', para: 'Recomeçar', em2: '06' },
];

const INSTRUMENTO = [
  { bloco: 'Barra', coluna: 'Battement tendu · [Perna: ED 1ª ○ - ●]', total: 5,
    quebra: 'Bom 2 · Precisa melhorar 2 · Recomeçar 1', naoVi: 0, vazio: 0 },
  { bloco: 'Barra', coluna: 'Battement tendu · [Perna: ED 1ª ○ - ● 1ª]', total: 5,
    quebra: 'Bom 2 · Precisa melhorar 2 · Recomeçar 1', naoVi: 0, vazio: 0 },
  { bloco: 'Barra', coluna: 'Plié · [Quadril: ED 1ª ↓ ↑ ED]', total: 5,
    quebra: 'Bom 3 · Recomeçar 2', naoVi: 0, vazio: 0 },
  { bloco: 'Centro', coluna: 'Battement jeté · [Perna: 5ª → - ● × 5ª]', total: 3,
    quebra: 'Bom 2 · Recomeçar 1', naoVi: 0, vazio: 0 },
  { bloco: 'Musicalidade', coluna: 'Plié', total: 3, quebra: 'Bom 2 · Recomeçar 1', naoVi: 0, vazio: 0 },
  { bloco: 'Musicalidade', coluna: 'Relevé · [Perna: ED → ↓ 5ª]', total: 2, quebra: 'Bom 2', naoVi: 0, vazio: 0 },
];

/* AS COLUNAS QUE A FOLHA DECLARA E NINGUÉM MARCOU — a régua a afinar (OB03). */
const INSTRUMENTO_SEM_MARCA = [
  { bloco: 'Expressão', coluna: 'Braço · [cotovelo, pulso, olhar]' },
  { bloco: 'Expressão', coluna: 'Cabeça · [eixo, inclinação]' },
  { bloco: 'Centro', coluna: 'Relevé · [Perna: 5ª]' },
];

/* O QUE A MARI TEM DECLARADO NO PO E A LINHA DE BASE AINDA NÃO MARCOU. */
const BASE_DA_MARI = [
  { aspecto: 'Mobilidade de quadril (en dehors de origem)', primeiro: 'Bom', aula: '05',
    agora: 'Precisa melhorar', aulaAgora: '06' },
  { aspecto: 'Flexibilidade dos isquiotibiais', primeiro: 'Bom', aula: '05',
    agora: 'Precisa melhorar', aulaAgora: '06' },
  { aspecto: 'Rotação e amplitude dos ombros', primeiro: 'Bom', aula: '05',
    agora: 'Precisa melhorar', aulaAgora: '06' },
];

const SEM_MARCA_NA_BASE = ['O tendu'];

/* A ANÁMNESE DELA — o que foi medido, quando e por quem. */
const ANAMNESE = [
  { quando: '10/12/2026', por: 'Demi Plié', o_que: 'a anamnese inicial', itens: 4 },
];

/* AS DUAS ENTREGAS DO CICLO (§4.2, «As avaliações»). */
const ENTREGAS = [
  { nome: 'Avaliação formativa', aula: '04', data: '16/12/2026', estado: 'não fez',
    porque: 'entrou no ciclo a 18/12 — a aula 04 é anterior à sua primeira presença' },
  { nome: 'Avaliação somativa', aula: '08', data: '25/12/2026', estado: 'ainda não aconteceu',
    porque: 'a aula 08 é a última do ciclo, e não tem registo' },
];

/* ═══ AS PEÇAS ═══════════════════════════════════════════════════════════════════════════════════ */

const ESC = (v) => String(v == null ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** O selo de um estado — a peça da folha, com a classe que o estado pede. */
const SELO = (texto, classe) => '<span class="selo ' + classe + '">' + ESC(texto) + '</span>';

/* A RÉGUA, NUMA PÍLULA COM O RÓTULO DENTRO. Três palavras soltas sob o título — «Bom · Precisa
 * melhorar · Recomeçar» — leem-se como três estados da PÁGINA, e não como a escala da turma. O
 * rótulo vai na mesma pílula porque a `.ficha` é uma fileira de pílulas e um rótulo solto ao lado
 * quebraria a peça; e a palavra «régua» é a do plano (`reguaDaRubrica`). */
const REGUA = () => '<p class="ficha"><span><b>A régua desta turma:</b> '
  + TURMA.regua.map((n) => ESC(n)).join(' · ') + '</span></p>';

/** UMA CAIXINHA DA `.trio` — a peça que a listagem usa em todas as oito listas. */
const CAIXINHA = (rotulo, valor) => '<button type="button" class="trio-item">'
  + '<span class="trio-k">' + ESC(rotulo) + '</span>'
  + '<span class="trio-v">' + ESC(valor) + '</span>'
  + '<span class="trio-q" aria-hidden="true"></span></button>';

/** A linha de uma aula no padrão da listagem: o nome, e as três caixinhas por baixo. */
const LINHA_DA_AULA = (a) => '<li class="trio-plano">'
  + '<div class="trio-linha">'
  + '<span class="trio-nome"><b>Aula ' + ESC(a.n) + '</b> — ' + ESC(a.data) + '</span>'
  + '<span class="trio-acoes">' + SELO(a.seguido === 'sim' ? 'plano seguido' : (
    a.seguido === 'parcial' ? 'plano em parte' : 'plano não seguido'),
  a.seguido === 'sim' ? 'ok' : (a.seguido === 'parcial' ? 'alerta' : 'falha')) + '</span>'
  + '</div>'
  + '<div class="trio">'
  + CAIXINHA('Duração', a.duracao + ' min')
  + CAIXINHA('Participaram', a.presentes + (a.presentes === 1 ? ' aluna' : ' alunas'))
  + CAIXINHA('Marcas', String(a.marcas))
  + '</div>'
  + (a.mudou ? '<p class="trio-dono">O que mudou em relação ao plano: ' + ESC(a.mudou) + '</p>' : '')
  + '</li>';

/** Uma tabela da folha — sem classe: `table`, `th` e `td` já estão desenhados nela. */
const TABELA = (cabecalho, linhas) => '<table><thead><tr>'
  + cabecalho.map((c) => '<th>' + ESC(c) + '</th>').join('')
  + '</tr></thead><tbody>'
  + linhas.map((l) => '<tr>' + l.map((c, i) => (i === 0 ? '<td>' + c + '</td>'
    : '<td>' + ESC(c) + '</td>')).join('') + '</tr>').join('')
  + '</tbody></table>';

/* ═══ AS CINCO ABAS DO PROFESSOR ════════════════════════════════════════════════════════════════ */

function abaPlanejamento() {
  return '<h2>Objetivo geral do ciclo</h2>'
    + '<p>' + ESC(OBJETIVO_GERAL) + '</p>'
    + '<h2>O horizonte</h2>'
    + '<p>' + ESC(HORIZONTE) + '</p>'
    + '<p class="fraco">É o objetivo de conjunto, ao longo de vários ciclos: onde a turma deve '
    + 'estar no fim do ano. Vem do plano de observação.</p>'
    + '<h2>Os marcos por aula</h2>'
    + '<p class="fraco">É o objetivo específico de cada aula — «onde eu quero chegar nesta aula». '
    + 'Um marco pode repetir-se de uma aula para a outra; o que não pode é ficar em silêncio.</p>'
    + TABELA(['Aula', 'O marco', 'Blocos onde é trabalhado'],
      MARCOS.map((m) => [ESC(m.n), m.marco, m.blocos]))
    + '<h2>Volume por bloco</h2>'
    + TABELA(['Bloco', 'Proporção', 'Porquê'],
      VOLUME.map((v) => [ESC(v.bloco), ESC(v.proporcao), v.porque]))
    + '<h2>A régua desta turma</h2>'
    + REGUA()
    + '<p class="fraco">É a escala com que o lançamento marca cada aluna. A régua é do plano, e a '
    + 'página lê-a de lá — não tem uma de reserva.</p>';
}

function abaExecucao() {
  const linhas = MARCOS.map((m) => [ESC(m.n), m.marco,
    SELO('com observação', 'ok')]);
  return '<h2>Os objetivos e a observação</h2>'
    + '<p class="fraco">6 com observação · 0 sem observação · 0 sem aula lançada — de 6 marcos do '
    + 'plano. «Sem observação» é a célula vazia, e «sem aula lançada» é a aula que ainda não tem '
    + 'registo. Nenhum dos dois quer dizer que o objetivo não foi alcançado.</p>'
    + TABELA(['Aula', 'O marco', 'Estado'], linhas)
    + '<h2>As aulas, uma linha cada</h2>'
    + '<p class="fraco">A mesma forma das oito listas da casa: o nome na linha de cima, e as três '
    + 'caixinhas do que se quer saber por baixo.</p>'
    + '<ul class="trio-lista">' + AULAS.map(LINHA_DA_AULA).join('') + '</ul>';
}

function abaAlunas() {
  return '<h2>Quem está na turma</h2>'
    + TABELA(['Aluna', 'Aulas em que esteve', 'Marcas registadas'],
      TURMA_DE_ALUNAS.map((t) => [ESC(t.nome), ESC(t.aulas + ' de ' + t.de), ESC(String(t.marcas))]))
    + '<h2>O percurso de cada uma</h2>'
    + '<p class="fraco">O aspecto que <b>mudou de marca</b> entre a primeira e a última aula com '
    + 'registo. É o que se lê para saber onde insistir.</p>'
    + '<h3>Mari</h3>'
    + '<ul>' + PERCURSO.map((p) => '<li><b>' + ESC(p.aspecto) + '</b>: ' + ESC(p.de)
      + ' <span class="fraco">(aula ' + ESC(p.em) + ')</span> → ' + ESC(p.para)
      + ' <span class="fraco">(aula ' + ESC(p.em2) + ')</span></li>').join('') + '</ul>'
    + '<p class="fraco">Mais 2 aspectos mudaram e não caberiam aqui.</p>'
    + '<h2>Onde a dificuldade se repete</h2>'
    + '<ul>'
    + '<li><b>Vavá</b> — Flexibilidade dos isquiotibiais (linha de base): Recomeçar nas aulas 02, '
    + '04, 06</li>'
    + '<li><b>Vavá</b> — O tendu (linha de base): Recomeçar nas aulas 02, 04</li>'
    + '</ul>'
    + '<h2>Onde o êxito se repete</h2>'
    + '<ul>'
    + '<li><b>Vavá</b> — Plie (musicalidade): Bom nas aulas 04, 05, 06</li>'
    + '<li><b>Vavá</b> — Battement tendu · [Perna: ED 1ª] (centro): Bom nas aulas 05, 06</li>'
    + '</ul>'
    + '<p class="fraco">Mais 4 aspectos na mesma situação. «Repete» quer dizer o MESMO aspecto '
    + 'com a MESMA marca em duas ou mais aulas. A régua e a ordem dela são as do plano.</p>';
}

function abaInstrumento() {
  return '<h2>O que o instrumento alcançou</h2>'
    + '<p class="fraco">29 colunas declaradas na folha de captura deste ciclo, contadas em 6 aulas '
    + 'com folha.</p>'
    + '<h3>Colunas com marca</h3>'
    + TABELA(['Bloco', 'Coluna', 'Marcas', 'Como foram marcadas'],
      INSTRUMENTO.map((l) => [ESC(l.bloco), l.coluna, ESC(String(l.total)), l.quebra]))
    + '<h3>Colunas que nunca foram marcadas</h3>'
    + TABELA(['Bloco', 'Coluna'],
      INSTRUMENTO_SEM_MARCA.map((l) => [ESC(l.bloco), l.coluna]))
    + '<h3>Onde o professor disse «não vi»</h3>'
    + '<p class="fraco">Em nenhuma coluna o professor marcou «não vi» neste ciclo.</p>'
    + '<p class="fraco">Esta é a régua a afinar: uma coluna que nunca recebe marca não está a '
    + 'medir nada, e uma coluna onde o «não vi» se acumula está a pedir outro instrumento ou outro '
    + 'momento de observação.</p>';
}

function abaCaderno() {
  return AULAS.slice().reverse().map((a) => '<h2>Aula ' + ESC(a.n) + ' — ' + ESC(a.data) + '</h2>'
    + (a.mudou
      ? '<p><b>O que decidi:</b> ' + ESC(a.mudou) + '</p>'
      : '<p class="fraco">Esta aula não tem anotação sua além do que foi marcado.</p>')).join('')
    + '<p class="fraco">«A pergunta que ficou» não tem campo no registo — o lançamento não a pede, '
    + 'e esta página não a inventa.</p>';
}

/* ═══ AS CINCO ABAS DA ALUNA ═════════════════════════════════════════════════════════════════════ */

function alunaTrabalhei() {
  return '<h2>Aula 06 — 21/12/2026</h2>'
    + '<p class="fraco">Duração executada: 45 min</p>'
    + '<h3>Barra</h3><ul>'
    + '<li>Battement tendu · [Perna: ED 1ª ○ - ●]: Bom</li>'
    + '<li>Battement tendu · [Perna: ED 1ª ○ - ● 1ª]: Precisa melhorar</li>'
    + '<li>Plié · [Quadril: ED 1ª ↓ ↑ ED]: Recomeçar</li></ul>'
    + '<h3>Centro</h3><ul>'
    + '<li>Battement tendu · [Perna: ED 1ª ○ - ●]: Precisa melhorar</li>'
    + '<li>Plié · [Quadril: ED 1ª ↓ ↑ ED]: Precisa melhorar</li></ul>'
    + '<h3>Musicalidade</h3><ul>'
    + '<li>Battement tendu: Precisa melhorar</li><li>Plié: Recomeçar</li></ul>'
    + '<p class="fraco">Mais 4 marcas que continuam como estavam na aula anterior.</p>'
    + '<h2>Aula 05 — 18/12/2026</h2>'
    + '<p class="fraco">Duração executada: 45 min — a primeira aula da Mari neste ciclo.</p>'
    + '<p class="fraco">Esta aula não tem marca anterior com que comparar: é a primeira.</p>';
}

function alunaComoEstou() {
  return '<h2>Onde eu estava, e onde estou</h2>'
    + '<p class="fraco">Aula 06 — 21/12/2026 (a mais recente com registo)</p>'
    + TABELA(['O que se observa', 'Primeiro registo', 'Agora'],
      BASE_DA_MARI.map((b) => [b.aspecto,
        b.primeiro + ' (aula ' + b.aula + ')', b.agora + ' (aula ' + b.aulaAgora + ')']))
    + '<p class="fraco">O «primeiro registo» é a primeira vez que o professor marcou esse aspecto '
    + 'em você — é a base do registo, e não um ponto de partida ideal. «Agora» é a última aula com '
    + 'marca.</p>'
    + '<h2>O que a aula 06 observou</h2>'
    + '<h3>Barra</h3><ul>'
    + '<li>Battement tendu · [Perna: ED 1ª ○ - ●]: Bom</li>'
    + '<li>Plié · [Quadril: ED 1ª ↓ ↑ ED]: Recomeçar</li></ul>'
    + '<h2>Declarados na linha de base, e ainda sem marca nela</h2>'
    + '<ul>' + SEM_MARCA_NA_BASE.map((x) => '<li>' + ESC(x) + '</li>').join('') + '</ul>'
    + '<p class="fraco">O professor declarou estes aspectos para a linha de base, e a linha de base '
    + 'ainda não os marcou. Não é uma falta sua, e não quer dizer que não foram observados noutro '
    + 'bloco da aula.</p>'
    + '<p class="fraco">«Não observado» e «não aconteceu» são coisas diferentes.</p>';
}

function alunaEspera() {
  return '<h2>Objetivo geral do ciclo</h2><p>' + ESC(OBJETIVO_GERAL) + '</p>'
    + '<h2>O horizonte</h2><p>' + ESC(HORIZONTE) + '</p>'
    + '<p class="fraco">É o objetivo de conjunto, ao longo de vários ciclos: onde a turma deve '
    + 'estar no fim do ano.</p>'
    + '<h2>Os marcos por aula</h2><ul>'
    + MARCOS.map((m) => '<li><b>Aula ' + ESC(m.n) + ':</b> ' + ESC(m.marco) + '</li>').join('')
    + '</ul>'
    + '<h2>O que o professor observa em você</h2>'
    + '<h3>Corpo</h3><ul>'
    + '<li><b>Os elementos basilares</b><ul><li>o tendu</li></ul></li>'
    + '<li><b>Estrutura óssea e alinhamento global</b><ul>'
    + '<li>Mobilidade de quadril (en dehors de origem)</li></ul></li>'
    + '<li><b>Flexibilidade e amplitude articular</b><ul>'
    + '<li>Flexibilidade dos isquiotibiais</li></ul></li></ul>'
    + '<h3>Técnica</h3><ul><li><b>Barra</b><ul><li>o battement tendu</li><li>o plié</li>'
    + '</ul></li></ul>'
    + '<h3>Poiesis</h3><ul><li><b>Musicalidade</b><ul><li>responder ao pulso</li></ul></li></ul>'
    + '<p class="fraco">Estas são as palavras do professor, no plano e no instrumento do ciclo. '
    + 'Não são uma nota nem uma promessa: são o que ele se propôs observar.</p>';
}

function alunaAnamnese() {
  return '<h2>A minha anamnese</h2>'
    + ANAMNESE.map((a) => '<p><b>' + ESC(a.quando) + '</b> · medido por ' + ESC(a.por) + '</p>'
      + '<p class="fraco">' + ESC(a.o_que) + ' — ' + a.itens + ' itens registados. '
      + 'A ficha completa mostra os blocos, os itens e as marcas.</p>').join('')
    + '<p class="fraco">Esta informação é sua. Ela diz o que foi medido, quando, e quem mediu.</p>';
}

function alunaAvaliacoes() {
  return '<h2>As avaliações do ciclo</h2>'
    + ENTREGAS.map((e) => '<h3>' + ESC(e.nome) + ' — aula ' + ESC(e.aula)
      + ' <span class="fraco">(' + ESC(e.data) + ')</span></h3>'
      + '<p>' + SELO(e.estado, e.estado === 'não fez' ? 'alerta' : 'discreto') + '</p>'
      + '<p class="fraco">' + ESC(e.porque) + '.</p>').join('')
    + '<p class="fraco">Uma avaliação que ainda não aconteceu não é uma falta: é uma data que '
    + 'ainda não chegou.</p>';
}

/* ═══ A CASCA ════════════════════════════════════════════════════════════════════════════════════ */

/** As abas na tira da folha (`nav.abas` + `button.aba`), com os painéis `.aba-painel`. */
function comAbas(prefixo, titulos, corpos) {
  const tira = '<nav class="abas" role="tablist" aria-label="' + ESC(prefixo) + ' — seções">'
    + titulos.map((t, i) => '<button type="button" class="aba" role="tab" id="' + prefixo
      + '-aba-' + i + '" aria-controls="' + prefixo + '-painel-' + i + '" aria-selected="'
      + (i === 0 ? 'true' : 'false') + '" tabindex="' + (i === 0 ? '0' : '-1') + '">'
      + ESC(t) + '</button>').join('')
    + '</nav>';
  const paineis = titulos.map((t, i) => '<div class="aba-painel" id="' + prefixo + '-painel-' + i
    + '" role="tabpanel" aria-labelledby="' + prefixo + '-aba-' + i + '" tabindex="0"'
    + (i === 0 ? '' : ' hidden') + '>' + corpos[i] + '</div>').join('');
  return tira + paineis;
}

/** As mesmas cinco secções, sem abas: o índice da própria página e o conteúdo seguido. */
function comIndice(titulos, corpos) {
  const indice = '<div class="toc-local"><p class="toc-titulo">Nesta página</p><ul>'
    + titulos.map((t, i) => '<li><a href="#sec-' + i + '">' + ESC(t) + '</a></li>').join('')
    + '</ul></div>';
  return indice + corpos.map((c, i) => '<section class="caixa" id="sec-' + i + '"><h2>'
    + ESC(titulos[i]) + '</h2>' + c + '</section>').join('');
}

/** Cada aula num cartão da casa (`.caixa`), com os três nichos dentro. */
function comCartoes(corpos) {
  return corpos;
}

/* ═══ A MONTAGEM DAS DUAS PÁGINAS ════════════════════════════════════════════════════════════════ */

const TITULOS_DO_PROFESSOR = ['Planejamento', 'Execução', 'Alunas', 'Instrumento', 'Caderno'];
const TITULOS_DA_ALUNA = ['O que trabalhei', 'Como estou', 'O que se espera de mim',
  'A minha anamnese', 'As avaliações'];

const CORPOS_DO_PROFESSOR = () => [abaPlanejamento(), abaExecucao(), abaAlunas(), abaInstrumento(),
  abaCaderno()];
const CORPOS_DA_ALUNA = () => [alunaTrabalhei(), alunaComoEstou(), alunaEspera(), alunaAnamnese(),
  alunaAvaliacoes()];

/**
 * O corpo da página do professor, por opção.
 *
 *   A — as abas da folha, e a aula como linha de listagem com as três caixinhas (ESCOLHIDA);
 *   B — as mesmas cinco secções sem abas, com o índice da própria página;
 *   C — as abas em pílula (a peça do telemóvel) também no computador, e cada aula num cartão.
 */
function corpoDoProfessor(opcao) {
  const corpos = CORPOS_DO_PROFESSOR();
  if (opcao === 'B') {
    return '<header class="doc">'
      + '<h1>Relatórios do ciclo</h1>'
      + '<p class="subtitulo">' + ESC(TURMA.ciclo) + ' · ' + ESC(TURMA.escola) + ' · '
      + ESC(TURMA.variante) + ' · ' + ESC(TURMA.periodo) + '</p>'
      + '<p class="ficha"><span>' + ESC(TURMA.modalidade) + '</span><span>professor '
      + ESC(TURMA.professor) + '</span><span>' + TURMA.aulas + ' aulas</span></p>'
      + '</header>'
      + '<main><div class="conteudo"><div class="nota-do-teste"><p><b>Opção B</b> — as mesmas '
      + 'cinco secções, sem abas: o índice da própria página no alto, e o conteúdo seguido. É a '
      + 'leitura de quem quer imprimir ou rolar, e o custo é a página longa.</p></div>'
      + comIndice(TITULOS_DO_PROFESSOR, corpos) + '</div></main>';
  }
  if (opcao === 'C') {
    const cartoes = AULAS.map((a) => '<section class="caixa"><h3>Aula ' + ESC(a.n) + ' — '
      + ESC(a.data) + '</h3>' + '<p class="fraco">Duração executada: ' + a.duracao + ' min · '
      + 'Alunos que participaram: ' + a.presentes + '</p>' + '<div class="trio">'
      + CAIXINHA('Plano seguido', a.seguido) + CAIXINHA('Marcas', String(a.marcas))
      + CAIXINHA('Blocos', 'Barra · Centro') + '</div></section>').join('');
    const c = [corpos[0],
      corpos[1].replace(/<ul class="trio-lista">[\s\S]*<\/ul>/, cartoes), corpos[2], corpos[3],
      corpos[4]];
    return '<header class="doc">'
      + '<h1>Relatórios do ciclo</h1>'
      + '<p class="subtitulo">' + ESC(TURMA.ciclo) + ' · ' + ESC(TURMA.escola) + ' · '
      + ESC(TURMA.variante) + ' · ' + ESC(TURMA.periodo) + '</p>'
      + REGUA()
      + '</header>'
      + '<main><div class="conteudo"><div class="nota-do-teste"><p><b>Opção C</b> — as abas em '
      + 'pílula («Seções»), a peça que a casa usa no telemóvel, também no computador; e cada aula '
      + 'num cartão fechado. Custa um toque por aula e devolve a altura da página.</p></div>'
      + '<div class="pílula-da-bancada">'
      + '<nav class="abas" role="tablist" aria-label="Relatórios — seções">'
      + TITULOS_DO_PROFESSOR.map((t, i) => '<button type="button" class="aba" role="tab" id="c-aba-'
        + i + '" aria-controls="c-painel-' + i + '" aria-selected="' + (i === 0 ? 'true' : 'false')
        + '" tabindex="' + (i === 0 ? '0' : '-1') + '">' + ESC(t) + '</button>').join('')
      + '</nav>'
      + TITULOS_DO_PROFESSOR.map((t, i) => '<div class="aba-painel" id="c-painel-' + i
        + '" role="tabpanel" aria-labelledby="c-aba-' + i + '" tabindex="0"'
        + (i === 0 ? '' : ' hidden') + '>' + c[i] + '</div>').join('')
      + '</div></div></main>';
  }
  return '<header class="doc">'
    + '<h1>Relatórios do ciclo</h1>'
    + '<p class="subtitulo">' + ESC(TURMA.ciclo) + ' · ' + ESC(TURMA.escola) + ' · '
    + ESC(TURMA.variante) + ' · ' + ESC(TURMA.periodo) + '</p>'
    + '<p class="ficha"><span>' + ESC(TURMA.modalidade) + '</span><span>professor '
    + ESC(TURMA.professor) + '</span><span>' + TURMA.aulas + ' aulas</span></p>'
    + REGUA()
    + '</header>'
    + '<main><div class="conteudo"><div class="nota-do-teste"><p><b>Opção A, a proposta</b> — a '
    + 'casca do documento da casa (a barra, a coluna, o título com a ficha e a régua), as abas da '
    + 'folha, e a aula como <b>linha de listagem</b> com as três caixinhas — o mesmo padrão das oito '
    + 'listas. É a que fecha as três faltas que ela apontou: as listagens, os nichos e os termos '
    + 'da casa.</p></div>'
    + comAbas('p', TITULOS_DO_PROFESSOR, corpos) + '</div></main>';
}

function corpoDaAluna(opcao) {
  const corpos = CORPOS_DA_ALUNA();
  const cabecalho = '<header class="doc">'
    + '<h1>Mari</h1>'
    + '<p class="subtitulo">' + ESC(TURMA.modalidade) + ' · ' + ESC(TURMA.variante) + ' · '
    + ESC(TURMA.ciclo) + ' · ' + ESC(TURMA.periodo) + '</p>'
    + '<p class="ficha"><span>professor ' + ESC(TURMA.professor) + '</span>'
    + '<span>2 de 6 aulas</span></p>'
    + REGUA()
    + '</header>';
  if (opcao === 'B') {
    return cabecalho.replace('</header>', '</header>')
      + '<main><div class="conteudo"><div class="nota-do-teste"><p><b>Opção B</b> — as cinco '
      + 'secções seguidas, com o índice «Nesta página». A aluna rola em vez de escolher, e nada se '
      + 'esconde — ao preço de uma página longa num telemóvel.</p></div>'
      + comIndice(TITULOS_DA_ALUNA, corpos) + '</div></main>';
  }
  if (opcao === 'C') {
    return cabecalho + '<main><div class="conteudo"><div class="nota-do-teste"><p><b>Opção C</b> — '
      + 'as abas em pílula e as marcas nas caixinhas: cada aula é um cartão, e dentro dele as '
      + 'marcas são as três caixinhas da casa. Mais denso de olhar, menos linhas de prosa.</p></div>'
      + '<div class="pílula-da-bancada">'
      + '<nav class="abas" role="tablist" aria-label="A aluna — seções">'
      + TITULOS_DA_ALUNA.map((t, i) => '<button type="button" class="aba" role="tab" id="a-aba-' + i
        + '" aria-controls="a-painel-' + i + '" aria-selected="' + (i === 0 ? 'true' : 'false')
        + '" tabindex="' + (i === 0 ? '0' : '-1') + '">' + ESC(t) + '</button>').join('')
      + '</nav>'
      + TITULOS_DA_ALUNA.map((t, i) => '<div class="aba-painel" id="a-painel-' + i
        + '" role="tabpanel" aria-labelledby="a-aba-' + i + '" tabindex="0"'
        + (i === 0 ? '' : ' hidden') + '>' + corpos[i] + '</div>').join('')
      + '</div></div></main>';
  }
  return cabecalho + '<main><div class="conteudo"><div class="nota-do-teste"><p><b>Opção A, a '
    + 'proposta</b> — a mesma casca do documento, as abas da folha, e a listagem empilhada com o '
    + 'bloco dito. O que era um parágrafo solto passa a ter a forma que a aluna já reconhece nas '
    + 'outras páginas da escola.</p></div>'
    + comAbas('a', TITULOS_DA_ALUNA, corpos) + '</div></main>';
}

/* ═══ O SCRIPT DAS ABAS ══════════════════════════════════════════════════════════════════════════ */

const SCRIPT_DAS_ABAS = `function ligarAbas(raiz) {
  var tira = raiz.querySelector('.abas');
  if (!tira) return;
  var abas = [].slice.call(tira.querySelectorAll('.aba'));
  abas.forEach(function (b) {
    b.addEventListener('click', function () {
      abas.forEach(function (o) {
        var dentro = o === b;
        o.setAttribute('aria-selected', dentro ? 'true' : 'false');
        o.setAttribute('tabindex', dentro ? '0' : '-1');
        var p = raiz.querySelector('#' + o.getAttribute('aria-controls'));
        if (p) { if (dentro) { p.removeAttribute('hidden'); } else { p.setAttribute('hidden', ''); } }
      });
    });
  });
}`;

module.exports = {
  TURMA, TITULOS_DO_PROFESSOR, TITULOS_DA_ALUNA, CORPOS_DO_PROFESSOR, CORPOS_DA_ALUNA,
  corpoDoProfessor, corpoDaAluna, SCRIPT_DAS_ABAS,
};

'use strict';

/**
 * provar-o-painel-das-salas.js — A OCUPAÇÃO QUE NÃO LIA, E A DISPONIBILIDADE QUE NÃO EXISTIA
 * (04/12/2026).
 *
 * O QUE ELA VIU, na letra: «em bastidores estúdio painel tem as salas […] Ele tá dizendo que a
 * ocupação tá sem leitura das aulas lançadas. Já tem aulas lançadas. E não tá atualizando aqui a
 * sala de aula. […] E aí tem que colocar aqui dentro […] que essa sala, a cortina branca, ela ainda
 * tem horários disponíveis […] Então, nesse horário que tá ocupado, a gente tem uma parte que é
 * ocupação e uma outra que é disponibilidade.»
 *
 * O DEFEITO ERA DE CAMINHO, e não de conta. O painel pedia `/breu/cortina-branca/ciclos.json` e a
 * pasta publicada é `cortina-branca-bale-classico`: desde o §9.6 do PLANO-DE-OCUPACAO, uma Sala com
 * mais de uma faixa compõe a variante com a MODALIDADE ao fim, e o id da Turma continua a ser só a
 * sala. Nenhuma conta a partir do id chega lá — e o painel concluía «o pacote não está no ar»
 * sobre um pacote que está. A lição é a de sempre: procurar onde os ESCRITORES escrevem, e não onde
 * o id sugere.
 *
 * O QUE SE MEDE AQUI, com um ASSETS que lê a árvore publicada do repositório (nada toca no ar):
 *
 *   A. A pasta da sala é encontrada pela regra que a gera — e a leitura sai certa (dadas de
 *      previstas).
 *   B. A ocupação é POR FAIXA: cada faixa com o seu horário e o seu professor.
 *   C. A disponibilidade é o que sobra ENTRE as faixas, no mesmo dia — e diz-se quando não sobra
 *      nada, em vez de inventar uma sala aberta fora do que ela declara.
 *   D. A nota do período que ainda não começou só se escreve quando não há nenhuma aula dada — ela
 *      dizia «zero de 8 é o número certo» com quatro aulas lançadas.
 *
 *   node experimentos/provar-o-painel-das-salas.js
 */

const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const b = require(path.join(RAIZ, 'motor/servidor/bastidores.js'));

let total = 0;
let falhas = 0;
const conferir = (titulo, ok, detalhe) => {
  total += 1;
  if (!ok) falhas += 1;
  console.log(`  ${ok ? 'ok   ' : 'FALHA'} ${titulo}${detalhe === undefined ? '' : `  → ${JSON.stringify(detalhe)}`}`);
};

/* A ÁRVORE PUBLICADA, se estiver montada. Sem ela a prova não mede a leitura — e diz que não
 * mediu, em vez de passar por vacuidade (`.every` sobre uma lista vazia passa). */
const PUB = path.join(RAIZ, 'publicacao');
const temArvore = fs.existsSync(path.join(PUB, 'breu'));
if (!temArvore) {
  console.log('  NÃO FEITO — `publicacao/breu` não está montada (rode `tools/montar-publicacao.js breu`).');
  process.exit(2);
}

/** O ASSETS falso: lê a árvore publicada, e é o mesmo caminho que o Worker percorre. */
const ASSETS = {
  fetch: async (url) => {
    const u = new URL(url);
    const alvo = path.join(PUB, decodeURIComponent(u.pathname));
    if (!alvo.startsWith(PUB) || !fs.existsSync(alvo)) {
      return { ok: false, status: 404, json: async () => ({}) };
    }
    return { ok: true, status: 200, json: async () => JSON.parse(fs.readFileSync(alvo, 'utf8')) };
  },
};
const env = { PACOTE_PARTILHADO: 'sim', ESCOLA_SLUG: 'breu', ASSETS };

/* A SALA COMO O PAINEL A RECEBE — o formato é o da curadoria (`/api/bastidores/turmas`): duas
 * faixas, com professores e modalidades diferentes, e períodos declarados. */
const SALA = {
  id: 'cortina-branca',
  nome: 'Cortina branca',
  modalidade: 'Balé clássico',
  dias: ['seg', 'qua', 'sex'],
  horarios: { seg: '10:00', qua: '10:00', sex: '10:00' },
  duracaoMin: 45,
  periodoInicio: '2026-12-09',
  periodoFim: '2026-12-25',
  faixas: [
    { id: 'f1', dias: ['seg', 'qua', 'sex'], horarios: { seg: '10:00', qua: '10:00', sex: '10:00' },
      duracaoMin: 45, periodoInicio: '2026-12-09', periodoFim: '2026-12-25',
      modalidade: 'Balé clássico', professor: 'demi-plie' },
    { id: 'f2', dias: ['seg', 'qua', 'sex'], horarios: { seg: '10:45', qua: '10:45', sex: '10:45' },
      duracaoMin: 75, periodoInicio: '2026-12-09', periodoFim: '2026-12-25',
      modalidade: 'Balé clássico', professor: 'cupe-bom' },
  ],
};

const painelDe = (sala) => b.painelDoEstudio({
  env, escola: 'breu', aluns: [], profs: [], dono: '',
  trms: [sala], linhas: [], matriculasDaEscola: [], dadosDaEscola: {},
});

(async () => {
  console.log('O painel das salas — a ocupação que lê, e a disponibilidade que se pode afirmar');

  /* A. A LEITURA */
  const p = await painelDe(SALA);
  const s = p.salas[0];
  conferir('a sala é uma só, e é a que se passou', p.salas.length === 1 && s.nome === 'Cortina branca',
    p.salas.map((x) => x.nome));
  conferir('a pasta do pacote é a que os escritores compõem — com a modalidade ao fim',
    s.pasta === 'cortina-branca-bale-classico', s.pasta);
  conferir('…e por isso a leitura das aulas lançadas existe, em vez de «sem leitura»',
    typeof s.dadas === 'number' && s.dadas > 0 && s.previstas > 0, { dadas: s.dadas, previstas: s.previstas });

  /* B. A OCUPAÇÃO, POR FAIXA */
  conferir('a ocupação épor faixa: as duas faixas da sala aparecem, com o seu horário',
    Array.isArray(s.faixas) && s.faixas.length === 2
    && s.faixas[0].inicio === '10:00' && s.faixas[1].inicio === '10:45',
    s.faixas.map((f) => f.rotulo));
  conferir('…e cada faixa diz quem a ocupa',
    s.faixas[0].professor === 'demi-plie' && s.faixas[1].professor === 'cupe-bom',
    s.faixas.map((f) => f.professor));

  /* C. A DISPONIBILIDADE — o que sobra entre as faixas */
  const html = b.painelInicial(p);
  conferir('sem intervalo entre as faixas, a tela DIZ que não há — e não inventa um horário',
    /Disponibilidade — sem intervalo livre/.test(html)
    && /Fora das faixas a sala não declara horário/.test(html), null);

  const comFolga = JSON.parse(JSON.stringify(SALA));
  comFolga.faixas[1].horarios = { seg: '14:00', qua: '14:00', sex: '14:00' };
  comFolga.faixas[1].duracaoMin = 60;
  const p2 = await painelDe(comFolga);
  const s2 = p2.salas[0];
  conferir('com uma faixa às 14:00, o intervalo das 10:45 às 14:00 é o que fica livre',
    s2.livres.length === 1 && s2.livres[0].inicio === '10:45' && s2.livres[0].fim === '14:00',
    s2.livres);
  conferir('…e os três dias do mesmo intervalo contam-se numa linha, e não em três',
    s2.livres[0].dias.length === 3 && s2.livres[0].rotulo === 'seg, qua, sex · 10:45–14:00',
    s2.livres[0].rotulo);
  const html2 = b.painelInicial(p2);
  conferir('…e a tela mostra o intervalo com a palavra «livre»',
    /seg, qua, sex · 10:45–14:00<\/strong> <span class="selo livre">livre/.test(html2), null);

  /* D. A NOTA DO PERÍODO — só quando é verdade */
  conferir('com aulas dadas de um período que ainda não começou, a nota do «zero» NÃO se escreve',
    !/zero de \d+ é o número certo/.test(html), null);
  /* A NOTA É REGRA DE DESENHO, e por isso mede-se no desenho: um pacote com oito aulas previstas,
   * nenhuma lançada e um período no futuro. (Pela árvore publicada não há esse caso — o único
   * pacote montado tem quatro lançadas —, e um caso que não existe não se inventa no disco.) */
  const semDadas = { escola: 'breu', nome: 'Breu', responsavel: null, alunas: 0, professores: 0,
    salas: [{ nome: 'Sala futura', modalidade: 'Balé clássico', dias: [], horarios: {},
      duracaoMin: 45, periodoInicio: '2030-01-01', periodoFim: '2030-02-01',
      previstas: 8, dadas: 0, pasta: 'sala-futura', faixas: [], livres: [] }],
    elencos: [], modalidades: [] };
  const html3 = b.painelInicial(semDadas);
  conferir('…e escreve-se quando não há nenhuma: é aí que o zero precisa de explicação',
    /zero de 8 é o número certo/.test(html3), null);

  console.log(falhas
    ? `\nFALHOU — ${total - falhas} ok, ${falhas} falha(s).`
    : `\nTUDO CERTO — ${total} asserções: a sala encontra o seu pacote pela pasta que os escritores `
      + 'compõem, a ocupação é por faixa com quem a ocupa, a disponibilidade é o intervalo que sobra '
      + 'entre as faixas — e, quando não sobra nenhum, a tela di-lo em vez de inventar.');
  process.exit(falhas ? 1 : 0);
})();

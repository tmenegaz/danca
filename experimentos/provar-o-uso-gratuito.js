#!/usr/bin/env node
'use strict';

/*
 * provar-o-uso-gratuito.js — a escola que não aderiu a um plano pago não é devedora (08/12/2026).
 *
 * O QUE A PROPRIETÁRIA VIU, e estava certo: a escola criada pelo consultor aparecia no painel do
 * beta como ATRASADA desde 25/11. «Ela não vai virar automaticamente uma escola devedora porque não
 * aderiu ao plano. No primeiro momento ela é uma escola gratuita, de uso gratuito, mas limitado.
 * […] Ela não tá atrasada.»
 *
 * O DEFEITO, medido em `situacaoDaEscola` com o contrato real da `clablun`:
 *
 *     situacao = em-aberto · proximoVencimento = 2026-11-25 · «venceu há 13 dias»
 *     meses: 2026-11 · status=aberto · venceu=true · valor = 0 (e mora = 0)
 *
 * O mês nasce da adesão (`mesesEntre`), e `venceu` só perguntava ao calendário — nunca se havia o
 * que cobrar. Uma fatura de zero não vence: ela não existe. É a diferença entre «não pagou» e «não
 * havia nada para pagar», e o ecrã dizia a primeira quando era a segunda.
 *
 * O QUE ESTA PROVA AFIRMA, e a segunda secção é a que impede o verde fácil:
 *
 *   A. SEM NADA A COBRAR — mês sem vencimento, situação que não é «em aberto», sem dívida, sem mora.
 *   B. O CONTROLE — um plano PAGO com o mesmo calendário vencido CONTINUA «em aberto», com a dívida
 *      e a mora. Sem esta metade, uma correção que dissesse «nada vence nunca» passaria verde.
 *   C. A EXCEPÇÃO QUE MANTÉM A REGRA HONESTA — uma fatura de zero COM excedente de aulas a cobrar
 *      (o contrato perdeu o valor, mas a escola passou a franquia) continua a vencer. «Nada a
 *      cobrar» é a soma, não a fatura.
 *   D. O NADA-A-COBRAR NÃO É O NÃO-PAGO — a escola sem contrato nenhum, com um registo parcial no
 *      livro, continua a ser dívida: é dinheiro que entrou a menos, e a regra de 27/11 depende
 *      disso para travar a recriação.
 *
 *   node experimentos/provar-o-uso-gratuito.js
 */

const path = require('path');
const RAIZ = path.join(__dirname, '..');
const mensalidades = require(path.join(RAIZ, 'motor/nucleo/mensalidades.js'));

let ok = 0;
let ko = 0;
function provar(afirmacao, verdadeiro, detalhe) {
  if (verdadeiro) { ok += 1; console.log('  ok    ' + afirmacao); return; }
  ko += 1;
  console.log('  FALHA ' + afirmacao + (detalhe === undefined ? ''
    : '  → ' + JSON.stringify(detalhe).slice(0, 220)));
}

/* O CONTRATO REAL DA `CLABLUN`, copiado do KV do beta a 08/12/2026 — não inventado. É o que torna
 * esta prova uma medição do que aconteceu, e não de um caso que eu imaginei. */
const CONSULTORIA = {
  estado: 'ativa',
  plano: 'consultoria',
  valor: '0,00',
  planoNome: 'Plano consultoria',
  professor: 'ramona-pires',
  valorCentavos: 0,
  periodicidade: '1 mês',
  capacidade: { professores: 2, alunos: 5 },
  lotesProfessores: [], lotesAlunos: [], pacotes: [], extensoes: [],
  pagamento: 'dispensado-pelo-proprietario',
  origem: 'consultor',
  criadoEm: '2026-11-26T01:29:06.016Z',
  periodoDeConsultoria: {
    entregueEm: '2026-11-26T01:28:50.165Z',
    terminaEm: '2026-12-26T02:59:59.999Z',
    convertidaEm: null,
    prorrogacoes: [],
  },
  habilitadaEm: '2026-11-26T01:29:06.247Z',
};

/* Um plano PAGO no mesmo calendário: nasceu a 26/11, mês de novembro vencido a 25/12? Não — vence a
 * 25 do mês seguinte à adesão, portanto 25/12. Para o controlo interessar, a adesão é de OUTUBRO. */
const PAGO = {
  estado: 'ativa',
  plano: 'basico',
  planoNome: 'Básico',
  valorCentavos: 6990,
  capacidade: { professores: 1, alunos: 10, aulas: 130 },
  lotesProfessores: [], lotesAlunos: [], pacotes: [], extensoes: [],
  pagamento: 'pix-a-conciliar',
  origem: 'convite',
  criadoEm: '2026-10-26T10:00:00.000Z',
  habilitadaEm: '2026-10-26T10:00:00.000Z',
};

const AGORA = '2026-12-08T13:00:00.000Z';
const situacaoDe = (contrato, extra) => mensalidades.situacaoDaEscola(Object.assign({
  escola: 'clablun', contrato, livro: [], agora: AGORA,
}, extra || {}));

console.log('A. a escola do consultor não deve nada — e o ecrã não pode dizer que deve');
{
  const s = situacaoDe(CONSULTORIA);
  const deNovembro = s.meses.find((m) => m.mes === '2026-11');
  provar('A1. o mês anterior ao vencimento NÃO está vencido (não há fatura a vencer)',
    Boolean(deNovembro) && deNovembro.venceu === false,
    deNovembro && { mes: deNovembro.mes, venceu: deNovembro.venceu, valor: deNovembro.valorCentavos });
  provar('A2. e o mês diz que não há cobrança, em vez de dizer «aberto»',
    Boolean(deNovembro) && deNovembro.status === 'sem-cobranca',
    deNovembro && deNovembro.status);
  provar('A3. a situação da escola NÃO é «em aberto»', s.situacao !== 'em-aberto', s.situacao);
  provar('A4. e não há próximo vencimento a anunciar', s.proximoVencimento === null, s.proximoVencimento);
  const divida = mensalidades.dividaDaSituacao(s);
  provar('A5. a dívida é nenhuma — é ela que trava a recriação da escola',
    divida.tem === false, divida);
  provar('A6. e não há mora: multa e juros sobre zero não são uma cobrança',
    s.totalEmMoraCentavos === 0, s.totalEmMoraCentavos);
  provar('A7. o valor do contrato é zero, e é isso que a página mostra',
    s.valorCentavos === 0, s.valorCentavos);
  /* A PALAVRA, e não só a ausência da errada. «Em dia» é verdade e lê-se como «está tudo tratado»;
   * a condição dela é outra — a escola é gratuita e limitada, e isso tem nome. */
  provar('A8. a situação tem nome próprio: «sem-cobranca», e não «em-dia»',
    s.situacao === 'sem-cobranca', s.situacao);
  provar('A9. e a frase diz as duas coisas: que é gratuita e limitada, e quando a cobrança começa',
    /gratuito e limitado/.test(mensalidades.fraseDaSituacao(s.situacao))
      && /quando ela contratar/.test(mensalidades.fraseDaSituacao(s.situacao)),
    mensalidades.fraseDaSituacao(s.situacao));
}

console.log('\nB. o controle: um plano PAGO no mesmo calendário continua a dever');
{
  const s = situacaoDe(PAGO, { escola: 'breu' });
  const vencidos = s.meses.filter((m) => m.venceu);
  provar('B1. há pelo menos um mês vencido', vencidos.length > 0, s.meses.map((m) => [m.mes, m.venceu]));
  provar('B2. e a situação é «em aberto» — a correção não pode fazer tudo passar',
    s.situacao === 'em-aberto', s.situacao);
  provar('B3. com dívida e mora', mensalidades.dividaDaSituacao(s).tem === true
    && s.totalEmMoraCentavos > 0, { divida: mensalidades.dividaDaSituacao(s).tem, mora: s.totalEmMoraCentavos });
  provar('B4. e o mês diz «aberto», que é a palavra de quem não pagou',
    vencidos[0] && vencidos[0].status === 'aberto', vencidos[0] && vencidos[0].status);
  provar('B5. e a situação NÃO é «sem-cobranca» (a correção não alarga a isenção a quem paga)',
    s.situacao === 'em-aberto', s.situacao);
}

console.log('\nC. a excepção que mantém a regra honesta: zero de fatura COM excedente a cobrar');
{
  /* O contrato perdeu o `valorCentavos` (aconteceu à `breu` a 01/12) e a escola passou a franquia:
   * a fatura é zero, mas há aulas a mais para cobrar. «Nada a cobrar» é a SOMA, e não a fatura. */
  const semValor = Object.assign({}, PAGO, { valorCentavos: undefined, valor: undefined });
  delete semValor.valorCentavos;
  delete semValor.valor;
  /* A FORMA DA CONTAGEM, lida de `lerContagem` e não inventada: `meses[<competência>]` é um mapa de
   * `<ciclo>/<número da aula>` → data. Um fixture com outra forma seria lido como «não contado», e a
   * asserção mediria o fixture em vez do código. */
  const aulas = {};
  for (let i = 1; i <= 200; i += 1) aulas['ciclo-01/' + String(i).padStart(2, '0')] = '2026-10-15';
  const contagem = { escola: 'breu', meses: { '2026-10': aulas } };
  /* A contagem é do mês fechado e o excedente cobra-se no mês aberto: aulas de outubro contam no
   * excedente de novembro. O que se mede é a existência do excedente na linha. */
  const s = situacaoDe(semValor, { escola: 'breu', contagem });
  const comExcedente = s.meses.filter((m) => m.excedente && m.excedente.centavos > 0);
  provar('C1. a contagem produz um excedente a cobrar', comExcedente.length > 0,
    s.meses.map((m) => [m.mes, m.excedente && m.excedente.centavos]));
  provar('C2. e esse mês CONTINUA a vencer — a fatura é zero e há dinheiro a receber',
    comExcedente.some((m) => m.venceu === true),
    comExcedente.map((m) => [m.mes, m.venceu, m.aPagarCentavos]));
}

console.log('\nD. «nada a cobrar» não é «não pagou» — o registo parcial continua a ser dívida');
{
  /* Escola sem contrato (expurgada) com um pagamento parcial no livro: é dinheiro que entrou a
   * menos. A regra de 27/11 depende disto para travar a recriação de uma escola que deve. */
  const livro = [{ escola: 'clablun', mes: '2026-11', status: 'parcial', valorCentavos: 6990,
    recebidoCentavos: 3000, em: '2026-11-20T10:00:00.000Z' }];
  const s = mensalidades.situacaoDaEscola({ escola: 'clablun', contrato: null, livro, agora: AGORA });
  const divida = mensalidades.dividaDaSituacao(s);
  provar('D1. o mês parcial conta como dívida', divida.tem === true, divida);
  provar('D2. e a linha não é «sem-cobrança»', s.meses.every((m) => m.status !== 'sem-cobranca'),
    s.meses.map((m) => [m.mes, m.status]));
}

console.log('\n' + (ko ? 'FALHOU — ' + ko + ' de ' + (ok + ko) + ' asserção(ões).'
  : 'TUDO CERTO — ' + ok + ' asserções: a escola que não aderiu a um plano pago não é devedora, o '
    + 'plano pago continua a dever, e um mês com excedente ou com pagamento parcial continua a '
    + 'contar — porque «nada a cobrar» é uma conta, e não uma desculpa.'));
process.exit(ko ? 1 : 0);

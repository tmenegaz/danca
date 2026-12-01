#!/usr/bin/env node
'use strict';

/*
 * provar-os-contratos.js — o contrato 1, o contrato 2 e o contrato em vigor (01/12/2026).
 *
 * O QUE ELA PEDIU, e é o defeito inteiro:
 *
 *   «Eu preciso que seja classificado em contrato 1, contrato 2, enfim, o contrato vigente da
 *   escola. Aquele contrato que ela já pagou continua lá no histórico, e eu tenho acesso. […] tem
 *   2 meses de inadimplência da escola que não estão aparecendo no meu painel para eu fazer essa
 *   cobrança. […] Eu não posso dizer que a escola é inadimplente se eu não conseguir atualizar no
 *   meu próprio painel o pagamento da escola.»
 *
 * O CASO, com os números da `breu`: ela pagou sete meses (2026-11 a 2027-05) na encarnação
 * anterior, foi expurgada, e voltou a 27/11/2026 com um contrato novo. O livro é indexado por MÊS,
 * e os dois primeiros meses do contrato novo tinham o mesmo nome dos primeiros dois meses pagos
 * pela relação encerrada. O extrato de quem cobra lia «novembro · pago» com o dinheiro do contrato
 * velho, e a dívida de novembro e dezembro ficava invisível no único ecrã onde se concilia.
 *
 * O QUE SE MEDE, em quatro camadas:
 *
 *   A. O NÚCLEO — a relação em vigor cobra os meses dela e não aceita o pagamento da anterior;
 *      a encerrada continua à vista, num grupo próprio, com o que foi pago.
 *   B. A ESCRITA — pagar novembro do contrato novo NÃO reescreve o novembro do contrato antigo:
 *      o livro fica com as duas linhas, cada uma com a sua data.
 *   C. A ROTA — o `POST` do painel leva a relação, e o clique dela grava no contrato certo.
 *   D. A PÁGINA — um grupo por contrato: o em vigor com o botão «Marcar pago», o encerrado sem
 *      acção nenhuma e com as datas em que o dinheiro entrou.
 *
 * CONTROLE: a mesma escola SEM contrato (a expurgada) continua a ler o livro, e a escola viva
 * (uma relação só) continua a ter um grupo — a correcção não inventa contratos onde não há.
 *
 *   node experimentos/provar-os-contratos.js
 */

const path = require('path');

const RAIZ = path.resolve(__dirname, '..');
const mensalidades = require(path.join(RAIZ, 'motor/nucleo/mensalidades.js'));
const painel = require(path.join(RAIZ, 'motor/servidor/painel-html.js'));
const raiz = require(path.join(RAIZ, 'motor/servidor/raiz.js'));
const comercial = require(path.join(RAIZ, 'motor/nucleo/comercial.js'));

let provas = 0;
let falhas = 0;
function provar(titulo, condicao, detalhe) {
  provas += 1;
  if (condicao) { console.log('  ok    ' + titulo); return; }
  falhas += 1;
  console.log('  FALHOU ' + titulo + (detalhe === undefined ? '' : ' → ' + JSON.stringify(detalhe)));
}

function kvDeBolso(inicial) {
  const dados = new Map(Object.entries(inicial || {}));
  return {
    dados,
    async get(k) { return dados.has(k) ? dados.get(k) : null; },
    async put(k, v) { dados.set(k, String(v)); },
    async delete(k) { dados.delete(k); },
    async list({ prefix = '' } = {}) {
      return { keys: [...dados.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true };
    },
    async chaves() { return [...dados.keys()].sort(); },
  };
}

const criadoEm = '2026-11-27T10:03:38.469Z';
const CONTRATO = {
  escola: 'breu', estado: 'ativa', plano: 'avancado', planoNome: 'Avançado',
  valorCentavos: 13990, criadoEm,
};
/* Os sete meses pagos pela relação encerrada — todos GRAVADOS a 23/11, antes de o contrato novo
 * nascer. É essa data que os separa; o mês não os distingue, e era o defeito. */
const HISTORICO = ['2026-11', '2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05']
  .map((mes) => ({
    escola: 'breu', mes, status: 'pago', valorCentavos: 23990, recebidoCentavos: 23990,
    plano: 'avancado', planoNome: 'Avançado', em: '2026-11-23T10:30:00.000Z', por: 'proprietario',
  }));
const AGORA = '2026-12-01T12:00:00.000Z';
const CATALOGO = comercial.catalogoDaPagina();

(async () => {
  /* ── A. O NÚCLEO ───────────────────────────────────────────────────────────────────────── */
  console.log('\nA. O NÚCLEO — cada contrato cobra os seus meses, e a história fica à vista');
  {
    const s = mensalidades.situacaoDaEscola({
      escola: 'breu', contrato: CONTRATO, livro: HISTORICO, agora: AGORA,
    });
    provar('o contrato novo está EM ABERTO — novembro venceu e ninguém o pagou',
      s.situacao === 'em-aberto', s.situacao);
    provar('os dois meses do contrato novo aparecem, e ambos SEM pagamento',
      s.meses.length === 2 && s.meses.every((m) => m.status === 'aberto' && !m.valorPagoCentavos),
      s.meses.map((m) => [m.mes, m.status, m.valorPagoCentavos]));
    provar('…e são novembro e dezembro, na ordem do extrato',
      s.meses.map((m) => m.mes).join(',') === '2026-12,2026-11', s.meses.map((m) => m.mes));
    provar('a dívida do contrato em vigor é contada (dois meses, um vencido)',
      mensalidades.dividaDaSituacao(s).n === 1 && s.vencidos[0] === '2026-11',
      { n: mensalidades.dividaDaSituacao(s).n, vencidos: s.vencidos });

    provar('as relações vêm classificadas, da em vigor para trás', s.relacoes.length === 2,
      s.relacoes.map((r) => r.rotulo));
    provar('…a primeira é «Contrato 2 · em vigor»',
      s.relacoes[0].emVigor === true && s.relacoes[0].rotulo === 'Contrato 2 · em vigor',
      s.relacoes[0].rotulo);
    provar('…a segunda é «Contrato 1 · encerrado»',
      s.relacoes[1].emVigor === false && s.relacoes[1].rotulo === 'Contrato 1 · encerrado',
      s.relacoes[1].rotulo);
    provar('…e o contrato 1 tem os SETE meses pagos, com o valor pago em cada um',
      s.relacoes[1].meses.length === 7
        && s.relacoes[1].meses.every((m) => m.status === 'pago' && m.valorPagoCentavos === 23990),
      s.relacoes[1].meses.map((m) => [m.mes, m.valorPagoCentavos]));
    provar('…e a data em que cada um foi pago, que o histórico não perde',
      s.relacoes[1].meses.every((m) => Boolean(m.emTexto)), s.relacoes[1].meses[0]);
    provar('…e nenhum vencimento inventado para uma relação que já não existe',
      s.relacoes[1].meses.every((m) => m.vencimento === null && m.aPagarCentavos === 0));

    /* O CONTROLE SEM CONTRATO — a expurgada. A regra de 23/11 inteira: os meses são os que pagou. */
    const semContrato = mensalidades.situacaoDaEscola({
      escola: 'breu', contrato: null, livro: HISTORICO, agora: AGORA,
    });
    provar('CONTROLE: sem contrato, o extrato continua a ser o livro (sete meses pagos)',
      semContrato.meses.length === 7 && semContrato.relacoes.length === 0,
      semContrato.meses.map((m) => m.mes));
    /* O CONTROLE DA ESCOLA VIVA — uma relação só não inventa grupos. */
    const viva = mensalidades.situacaoDaEscola({
      escola: 'calango',
      contrato: { plano: 'basico', valorCentavos: 7990, criadoEm: '2026-11-20T00:00:00.000Z' },
      livro: [], agora: AGORA,
    });
    provar('CONTROLE: uma escola viva tem UM grupo, «Contrato em vigor»',
      viva.relacoes.length === 1 && viva.relacoes[0].rotulo === 'Contrato em vigor',
      viva.relacoes.map((r) => r.rotulo));

    /* A ESCOLA NÃO VÊ O CONTRATO ANTERIOR — a regra de 27/11 continua. */
    const daEscola = mensalidades.situacaoDaEscola({
      escola: 'breu', contrato: CONTRATO, livro: HISTORICO, agora: AGORA,
      incluirRelacoesAnteriores: false,
    });
    provar('o extrato da ESCOLA não recebe as relações anteriores',
      daEscola.relacoes.length === 1 && daEscola.relacoes[0].emVigor === true
        && daEscola.meses.every((m) => m.status !== 'pago'),
      daEscola.relacoes.map((r) => r.rotulo));
  }

  /* ── B. A ESCRITA ──────────────────────────────────────────────────────────────────────── */
  console.log('\nB. A ESCRITA — pagar o contrato novo não reescreve o antigo');
  {
    const kv = kvDeBolso({ 'financeiro/mensalidades': JSON.stringify({ lista: HISTORICO, atualizadoEm: 'x' }) });
    const feito = await mensalidades.registarPagamento(kv, {
      escola: 'breu', mes: '2026-11', valorCentavos: 13990, recebidoCentavos: 13990,
      devidoCentavos: 13990, plano: 'avancado', planoNome: 'Avançado',
      por: 'proprietario', quando: '2026-12-01T12:00:00.000Z', relacao: criadoEm, manterSeJaPago: true,
    });
    provar('o pagamento é aceite', feito.ok === true && feito.jaPago !== true, feito);
    const livro = await mensalidades.lerLivro(kv);
    const deNovembro = livro.filter((l) => l.escola === 'breu' && l.mes === '2026-11');
    provar('o livro fica com DUAS linhas de novembro, uma por contrato',
      deNovembro.length === 2, deNovembro.map((l) => l.relacao || null));
    provar('…a nova diz de que contrato é', deNovembro.some((l) => l.relacao === criadoEm),
      deNovembro.map((l) => l.relacao || null));
    provar('…a antiga continua intacta, com a data em que foi paga',
      deNovembro.some((l) => !l.relacao && l.em === '2026-11-23T10:30:00.000Z'),
      deNovembro.map((l) => l.em));
    provar('o livro inteiro não perdeu uma linha: sete antigas + uma nova',
      livro.filter((l) => l.escola === 'breu').length === 8,
      livro.filter((l) => l.escola === 'breu').length);

    const depois = mensalidades.situacaoDaEscola({
      escola: 'breu', contrato: CONTRATO, livro, agora: AGORA,
    });
    const novembroNovo = depois.meses.find((m) => m.mes === '2026-11');
    provar('o mês do contrato novo passa a PAGO, com a data do clique',
      novembroNovo.status === 'pago' && novembroNovo.em === '2026-12-01T12:00:00.000Z',
      [novembroNovo.status, novembroNovo.em]);
    const novembroAntigo = depois.relacoes[1].meses.find((m) => m.mes === '2026-11');
    provar('…e o novembro do contrato antigo continua com a data DELE',
      novembroAntigo.status === 'pago' && novembroAntigo.em === '2026-11-23T10:30:00.000Z',
      novembroAntigo.em);
    provar('…e dezembro do contrato novo continua em aberto',
      depois.meses.find((m) => m.mes === '2026-12').status === 'aberto');

    /* O SEGUNDO CLIQUE continuа a não reescrever a data — e encontra a linha CERTA. */
    const outra = await mensalidades.registarPagamento(kv, {
      escola: 'breu', mes: '2026-11', valorCentavos: 13990, recebidoCentavos: 13990,
      devidoCentavos: 13990, quando: '2026-12-02T09:00:00.000Z', relacao: criadoEm, manterSeJaPago: true,
    });
    provar('um segundo clique diz «já pago» e não move a data',
      outra.ok === true && outra.jaPago === true
        && outra.pagamento.em === '2026-12-01T12:00:00.000Z', outra);
  }

  /* ── C. A ROTA ─────────────────────────────────────────────────────────────────────────── */
  console.log('\nC. A ROTA — o clique dela grava no contrato em vigor');
  {
    const kv = kvDeBolso({
      'financeiro/mensalidades': JSON.stringify({ lista: HISTORICO, atualizadoEm: 'x' }),
      'bastidores/breu/comercial': JSON.stringify(CONTRATO),
    });
    const env = { PADD_KV: kv, HOST_DONO: 'danca.padd.com.br', SENHA_RAIZ: 'x' };
    const autorizacao = 'Basic ' + Buffer.from('tmenegaz:x').toString('base64');
    const r = await raiz.fetch(new Request('https://danca.padd.com.br/api/financeiro/mensalidade', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: autorizacao },
      body: JSON.stringify({ escola: 'breu', mes: '2026-11' }),
    }), env);
    let json = null;
    try { json = await r.json(); } catch (e) { json = null; }
    provar('a rota aceita o pagamento do mês do contrato em vigor', r.status === 200 && json && json.ok === true,
      { status: r.status, json });
    const linhas = JSON.parse(kv.dados.get('financeiro/mensalidades')).lista
      .filter((l) => l.escola === 'breu' && l.mes === '2026-11');
    provar('…e grava a linha NOVA, com a relação do contrato em vigor',
      linhas.length === 2 && linhas.some((l) => l.relacao === criadoEm),
      linhas.map((l) => l.relacao || null));
    provar('…sem tocar na linha do contrato antigo',
      linhas.some((l) => !l.relacao && l.em === '2026-11-23T10:30:00.000Z'),
      linhas.map((l) => l.em));
  }

  /* ── D. A PÁGINA ───────────────────────────────────────────────────────────────────────── */
  console.log('\nD. A PÁGINA — um grupo por contrato, e só o em vigor se cobra');
  {
    const comContrato = mensalidades.situacaoDaEscola({
      escola: 'breu', contrato: CONTRATO, livro: HISTORICO, agora: AGORA,
    });
    const html = painel.paginaFinanceira({
      pix: {}, descontos: [], escolas: [], catalogo: CATALOGO,
      extrato: [Object.assign({}, comContrato, { nome: 'Breu', temContrato: true })],
    });
    provar('o cartão diz que a escola está em aberto', /em aberto/.test(html));
    provar('o grupo do contrato em vigor está à vista', /Contrato 2 · em vigor/.test(html));
    provar('…e o encerrado também, com a sua natureza', /Contrato 1 · encerrado/.test(html)
      && /histórico: esta relação foi encerrada/.test(html));
    provar('o grupo em vigor tem «Marcar pago» nos dois meses',
      (html.match(/data-pagar="breu"/g) || []).length === 2,
      (html.match(/data-pagar="breu"/g) || []).length);
    const i = html.indexOf('data-relacao="anterior:');
    const trechoHistorico = i === -1 ? '' : html.slice(i);
    provar('o grupo encerrado NÃO tem botão de pagamento', trechoHistorico.indexOf('data-pagar="') === -1);
    provar('…e mostra a data em que o dinheiro entrou', /\d{2}\/\d{2}\/\d{4} às \d{2}:\d{2}/.test(trechoHistorico),
      (trechoHistorico.match(/\d{2}\/\d{2}\/\d{4} às \d{2}:\d{2}/) || [null])[0]);
    /* A ORDEM: o grupo em vigor vem primeiro — quem abre o cartão procura o mês que se cobra. */
    provar('…e o em vigor vem ANTES do encerrado',
      html.indexOf('Contrato 2 · em vigor') !== -1
        && html.indexOf('Contrato 2 · em vigor') < html.indexOf('Contrato 1 · encerrado'),
      [html.indexOf('Contrato 2'), html.indexOf('Contrato 1')]);
  }

  console.log('\n' + (falhas === 0
    ? 'TUDO CERTO — ' + provas + ' asserções: o contrato em vigor cobra os meses dele, a história '
      + 'fica num grupo próprio com as datas em que foi paga, o clique grava na relação certa — e '
      + 'o pagamento antigo não é reescrito.'
    : 'FALHARAM ' + falhas + ' de ' + provas + ' asserções.'));
  process.exit(falhas === 0 ? 0 : 1);
})();

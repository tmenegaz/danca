#!/usr/bin/env node
'use strict';

/*
 * provar-o-valor-que-nao-se-apaga.js — o preço da escola não pode desaparecer do contrato
 * (01/12/2026).
 *
 * O QUE ELA VIU. «os valores estão com 0 e não há a indicação de qual é o valor que tem que pagar,
 * tanto para mim, que sou administrador, quanto para a escola. O valor que está lá, que ela está
 * devendo, está 0. […] Se deve alguma coisa, zero é nada.»
 *
 * O QUE ESTAVA GRAVADO, medido no KV a 01/12/2026 (`bastidores/breu/comercial`):
 *
 *   plano: "basico" · planoNome: "Básico" · capacidade.aulas: 130 · estado: "ativa"
 *   historico[0]: { para: "aguardando", valor: 6990 }
 *   …e NENHUM `valorCentavos`, NENHUM `valor`.
 *
 * A CAUSA, e é uma perda de dado silenciosa: `gravarComercial` fazia
 * `Object.assign({}, anterior, mudanca)` — e o `Object.assign` copia a chave mesmo quando o valor é
 * `undefined`, enquanto o `JSON.stringify` a deita fora. A rota `/api/estado-comercial` (o botão
 * «Habilitar») manda `valorCentavos: undefined` quando ninguém declara o preço, que é o caso
 * normal: habilitar não é contratar. O valor contratado foi apagado, e ninguém notou — o registo
 * continuou a abrir, com plano e data e franquia, e só o dinheiro virou zero.
 *
 * O QUE ESTA PROVA MEDE, em três camadas:
 *
 *   A. A ESCRITA — `undefined` não sobrescreve; `null` apaga de propósito. É a causa raiz.
 *   B. A LEITURA — um registo já danificado volta a dizer o preço, pela ordem declarada de
 *      reservas, e cada reserva diz de onde veio (`valorOrigem`).
 *   C. A PÁGINA — o painel mostra o valor, e diz que foi reconstruído quando o campo faltou; e o
 *      mês em aberto passa a ter um «a pagar» que não é zero.
 *
 * CONTROLES, e são eles que impedem a correcção de inventar: um registo sem preço nenhum continua a
 * dizer «—» (não se inventa um zero, nem um preço de catálogo que o plano não tenha); e um registo
 * com `valorCentavos` **não** é reescrito pela reserva.
 *
 *   node experimentos/provar-o-valor-que-nao-se-apaga.js
 */

const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const raiz = require(path.join(RAIZ, 'motor/servidor/raiz.js'));
const comercial = require(path.join(RAIZ, 'motor/nucleo/comercial.js'));
const mensalidades = require(path.join(RAIZ, 'motor/nucleo/mensalidades.js'));
const painel = require(path.join(RAIZ, 'motor/servidor/painel-html.js'));

let provas = 0;
let falhas = 0;
function provar(titulo, condicao, detalhe) {
  provas += 1;
  if (condicao) { console.log('  ok    ' + titulo); return; }
  falhas += 1;
  console.log('  FALHOU ' + titulo + (detalhe === undefined ? '' : ' → ' + JSON.stringify(detalhe).slice(0, 320)));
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
  };
}

/* O REGISTO REAL DA `breu`, copiado do KV a 01/12/2026 — sem o preço, e com o preço só no elo. */
const REGISTO_DANIFICADO = {
  plano: 'basico', planoNome: 'Básico', estado: 'ativa',
  capacidade: { professores: 1, alunos: 10, aulas: 130 },
  pacotes: [], extensoes: ['turma-pronta-configuracao'], lotesProfessores: [], lotesAlunos: [],
  criadoEm: '2026-11-27T10:03:29.634Z',
  habilitadaEm: '2026-11-27T22:25:15.709Z',
  atualizadoEm: '2026-11-27T22:25:15.709Z',
  atualizadoPor: 'proprietario',
  historico: [
    { em: '2026-11-27T10:03:29.634Z', para: 'aguardando', por: 'recriacao', valor: 6990, nota: null },
    { em: '2026-11-27T22:25:15.709Z', para: 'ativa', por: 'proprietario', valor: null, nota: null },
  ],
};
const CATALOGO = comercial.catalogoDaPagina();

(async () => {
  /* ── A. A ESCRITA ──────────────────────────────────────────────────────────────────────── */
  console.log('\nA. A ESCRITA — `undefined` não apaga o que está gravado');
  {
    const kv = kvDeBolso({
      'bastidores/breu/comercial': JSON.stringify({
        plano: 'basico', planoNome: 'Básico', valorCentavos: 6990, valor: '69,90',
        estado: 'aguardando', criadoEm: '2026-11-27T10:03:29.634Z',
      }),
    });

    /* O GESTO QUE PARTIU: habilitar sem mandar o preço, que é o que o botão faz. */
    await raiz.gravarComercial(kv, 'breu', {
      estado: 'ativa',
      nota: null,
      valorCentavos: Number.isFinite(Number(undefined)) ? Number(undefined) : undefined,
      valor: typeof undefined === 'string' ? undefined : undefined,
    }, 'proprietario');

    const depois = JSON.parse(kv.dados.get('bastidores/breu/comercial'));
    provar('habilitar SEM preço não apaga o `valorCentavos`', depois.valorCentavos === 6990,
      depois.valorCentavos);
    provar('…nem o `valor` em texto', depois.valor === '69,90', depois.valor);
    provar('…e o estado mudou, que era o que se pedia', depois.estado === 'ativa', depois.estado);
    provar('…e o elo do histórico diz o que aconteceu',
      Array.isArray(depois.historico) && depois.historico.length === 1,
      depois.historico);

    /* O CONTROLE da outra direção: `null` é um valor, e apaga de propósito. Sem isto, a correcção
     * seria «ignorar tudo o que é falsy» — e um `null` deliberado (limpar uma nota) deixaria de
     * funcionar. */
    await raiz.gravarComercial(kv, 'breu', { nota: 'primeira', valorCentavos: 6990 }, 'proprietario');
    await raiz.gravarComercial(kv, 'breu', { nota: null }, 'proprietario');
    const comNull = JSON.parse(kv.dados.get('bastidores/breu/comercial'));
    provar('CONTROLE: `null` continua a apagar — é um valor, e é assim que se limpa um campo',
      comNull.nota === null, comNull.nota);
    provar('…e o preço continua lá', comNull.valorCentavos === 6990, comNull.valorCentavos);

    /* E o zero explícito é um valor: um plano de consultoria custa 0 e tem de o poder dizer. */
    await raiz.gravarComercial(kv, 'breu', { valorCentavos: 0, valor: '0,00' }, 'proprietario');
    const comZero = JSON.parse(kv.dados.get('bastidores/breu/comercial'));
    provar('CONTROLE: o zero explícito sobrevive (é o preço de um plano de consultoria)',
      comZero.valorCentavos === 0, comZero.valorCentavos);
  }

  /* ── B. A LEITURA ─────────────────────────────────────────────────────────────────────── */
  console.log('\nB. A LEITURA — o registo danificado volta a dizer o preço, e diz de onde veio');
  {
    const doReal = comercial.valorDoContrato(REGISTO_DANIFICADO);
    provar('o registo real da breu recupera R$ 69,90', doReal && doReal.centavos === 6990, doReal);
    provar('…e a origem é o HISTÓRICO — o preço que estava em vigor, não um preço de tabela',
      doReal && doReal.origem === 'historico', doReal && doReal.origem);

    provar('o campo próprio manda, quando existe',
      comercial.valorDoContrato({ valorCentavos: 13990, plano: 'avancado' }).origem === 'contrato');
    provar('o texto serve de segunda reserva',
      comercial.valorDoContrato({ valor: '99,90' }).centavos === 9990);
    provar('…e o texto com separador de milhar não vira NaN',
      comercial.valorDoContrato({ valor: '1.234,50' }).centavos === 123450,
      comercial.valorDoContrato({ valor: '1.234,50' }));
    provar('o catálogo é a ÚLTIMA reserva, e vai marcada como tal',
      comercial.valorDoContrato({ plano: 'avancado' }).origem === 'catalogo');

    /* OS CONTROLES DA LEITURA. */
    provar('CONTROLE: sem preço nenhum, devolve `null` — e não zero',
      comercial.valorDoContrato({ plano: 'nao-existe' }) === null);
    provar('CONTROLE: um registo com valorCentavos NÃO é reescrito pela reserva',
      comercial.valorDoContrato({ valorCentavos: 6990, historico: [{ valor: 99999 }] })
        .centavos === 6990);
    provar('CONTROLE: um histórico com zeros não inventa preço',
      comercial.valorDoContrato({ historico: [{ valor: 0 }, { valor: null }], plano: 'nao-existe' }) === null);

    /* O NÚCLEO. */
    const s = mensalidades.situacaoDaEscola({
      escola: 'breu', contrato: REGISTO_DANIFICADO, livro: [], agora: '2026-12-01T12:00:00.000Z',
    });
    provar('o extrato passa a dizer o preço do contrato', s.valorCentavos === 6990, s.valorCentavos);
    provar('…e diz que o preço foi reconstruído', s.valorOrigem === 'historico', s.valorOrigem);
    provar('o mês em aberto tem um «a pagar» que não é zero',
      s.meses.length > 0 && s.meses.every((m) => m.aPagarCentavos > 0),
      s.meses.map((m) => [m.mes, m.aPagarCentavos]));
    const divida = mensalidades.dividaDaSituacao(s);
    provar('a dívida deixa de ser zero', divida.tem === true && divida.centavos > 0, divida);
  }

  /* ── C. A PÁGINA ──────────────────────────────────────────────────────────────────────── */
  console.log('\nC. A PÁGINA — o valor aparece, e a reconstrução é dita ao lado');
  {
    const s = mensalidades.situacaoDaEscola({
      escola: 'breu', contrato: REGISTO_DANIFICADO, livro: [], agora: '2026-12-01T12:00:00.000Z',
    });
    const html = painel.paginaFinanceira({
      pix: {}, descontos: [], escolas: [], catalogo: CATALOGO,
      extrato: [Object.assign({}, s, { nome: 'Breu', temContrato: true })],
    });
    provar('o painel mostra R$ 69,90', /R\$ 69,90/.test(html),
      (html.match(/Mensalidade[^<]*<strong>[^<]*/) || [null])[0]);
    provar('…e diz que o valor foi reconstruído do registo',
      /reconstruído do registo/.test(html));
    /* A ASSERÇÃO MEDE A TABELA, e não a página inteira: o script que acompanha a página tem
     * `alert("um pagamento de R$ 0,00 não fecha um mês")`, e essa frase É o comportamento certo —
     * procurá-la com um `indexOf` na página inteira daria uma reprovação sobre o texto de um aviso.
     * O que se afirma é o que o leitor vê na tabela. */
    const semScript = html.replace(/<script[\s\S]*?<\/script>/g, '');
    provar('NÃO mostra R$ 0,00 na tabela do cartão', !/R\$ 0,00/.test(semScript),
      (semScript.match(/R\$ 0,00/) || [null])[0]);
    provar('o campo do «Marcar pago» propõe o valor devido, e não zero',
      /data-pagar-valor="breu"[^>]*value="(?!0,00)/.test(html),
      (html.match(/data-pagar-valor="breu"[^>]*value="[^"]*"/) || [null])[0]);

    /* O CONTROLE: um contrato saudável não ganha a nota de reconstrução. */
    const saudavel = mensalidades.situacaoDaEscola({
      escola: 'breu',
      contrato: { plano: 'avancado', planoNome: 'Avançado', valorCentavos: 13990,
        criadoEm: '2026-11-27T10:03:29.634Z', estado: 'ativa' },
      livro: [], agora: '2026-12-01T12:00:00.000Z',
    });
    const htmlSaudavel = painel.paginaFinanceira({
      pix: {}, descontos: [], escolas: [], catalogo: CATALOGO,
      extrato: [Object.assign({}, saudavel, { nome: 'Breu', temContrato: true })],
    });
    provar('CONTROLE: um contrato com o valor próprio não leva a nota de reconstrução',
      !/reconstruído/.test(htmlSaudavel) && /R\$ 139,90/.test(htmlSaudavel));
  }

  console.log('\n' + (falhas === 0
    ? 'TUDO CERTO — ' + provas + ' asserções: o `undefined` deixou de apagar o preço do contrato, o '
      + 'registo danificado volta a dizer R$ 69,90 pela ordem declarada de reservas, a página diz '
      + 'que o valor foi reconstruído — e sem preço nenhum continua a dizer «—», em vez de zero.'
    : 'FALHARAM ' + falhas + ' de ' + provas + ' asserções.'));
  process.exit(falhas === 0 ? 0 : 1);
})().catch((erro) => {
  console.error('provar-o-valor-que-nao-se-apaga: falha inesperada — ' + ((erro && erro.stack) || erro));
  process.exit(3);
});

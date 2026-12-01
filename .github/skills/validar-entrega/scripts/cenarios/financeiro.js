'use strict';

/**
 * cenarios/financeiro.js — a entrega do financeiro, medida no navegador (01/12/2026).
 *
 * O QUE ESTE CENÁRIO GUARDA. A entrega de 01/12 corrigiu a dívida da `breu` escondida atrás do
 * dinheiro do contrato anterior. As provas de núcleo já medem o cálculo; este cenário mede **o que
 * se vê**: que os dois contratos aparecem separados, que o «Marcar pago» só existe no que está em
 * vigor, e que a tabela com dois grupos não estoura a largura em nenhum dos três tamanhos.
 *
 * A MARCAÇÃO É MONTADA DO MOTOR, a cada corrida — `painel.paginaFinanceira`, com a folha e o script
 * que ela produz. Nunca uma cópia em ficheiro: uma cópia envelhece em silêncio, e o cenário
 * continuaria verde sobre uma página que já não é a que se entrega.
 *
 * O CASO É O REAL: os sete meses pagos pela encarnação anterior (2026-11 a 2027-05) e o contrato
 * novo de 27/11, com novembro e dezembro em aberto. É o que a proprietária viu e não conseguia
 * cobrar.
 */

const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..', '..', '..', '..', '..');
const painel = require(path.join(RAIZ, 'motor/servidor/painel-html.js'));
const comercial = require(path.join(RAIZ, 'motor/nucleo/comercial.js'));
const mensalidades = require(path.join(RAIZ, 'motor/nucleo/mensalidades.js'));

const CRIADO_EM = '2026-11-27T10:03:38.469Z';
const CONTRATO = {
  escola: 'breu', estado: 'ativa', plano: 'avancado', planoNome: 'Avançado',
  valorCentavos: 13990, criadoEm: CRIADO_EM,
};
const HISTORICO = ['2026-11', '2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05']
  .map((mes) => ({
    escola: 'breu', mes, status: 'pago', valorCentavos: 23990, recebidoCentavos: 23990,
    plano: 'avancado', planoNome: 'Avançado', em: '2026-11-23T10:30:00.000Z', por: 'proprietario',
  }));

module.exports = {
  nome: 'financeiro',
  descricao: 'O extrato de uma escola com dois contratos: um em vigor, um encerrado.',
  larguras: [1440, 1024, 390],

  montar() {
    const situacao = mensalidades.situacaoDaEscola({
      escola: 'breu', contrato: CONTRATO, livro: HISTORICO, agora: '2026-12-01T12:00:00.000Z',
    });
    const html = painel.paginaFinanceira({
      pix: {}, descontos: [], escolas: [], catalogo: comercial.catalogoDaPagina(),
      extrato: [Object.assign({}, situacao, { nome: 'Breu', temContrato: true })],
    });
    return { html, rotas: {} };
  },

  async verificar(page) {
    const v = [];
    const conta = (rotulo, ok, detalhe) => v.push({ rotulo, ok, detalhe });

    const dados = await page.evaluate(() => {
      const cartao = document.querySelector('[data-conta="breu"]');
      const texto = cartao ? cartao.textContent : '';
      const grupoEmVigor = cartao
        ? cartao.querySelector('[data-relacao]:not([data-relacao^="anterior:"])') : null;
      const emitir = (raiz) => (raiz
        ? [...raiz.querySelectorAll('[data-pagar]')].map((b) => b.getAttribute('data-mes')) : []);
      const antigos = cartao ? [...cartao.querySelectorAll('p[data-relacao^="anterior:"]')] : [];
      /* O TÍTULO DO GRUPO É UM `<p>`, E AS LINHAS TAMBÉM LEVAM `data-relacao` (01/12/2026). A
       * primeira versão filtrava só por `[data-relacao^="anterior:"]`, apanhava a ÚLTIMA LINHA da
       * tabela histórica, e `nextElementSibling` dessa linha é `null` — o cenário reprovava uma
       * página correta. Um seletor que não distingue o título da linha mede a coisa errada. */
      const tituloAntigo = antigos.length ? antigos[antigos.length - 1] : null;
      const caixaAntiga = tituloAntigo ? tituloAntigo.nextElementSibling : null;
      const tabelaAntiga = caixaAntiga ? caixaAntiga.querySelector('table') : null;
      /* O «em vigor» é a tabela que vem logo depois do título do grupo em vigor. */
      const tabelaEmVigor = grupoEmVigor ? grupoEmVigor.nextElementSibling : null;
      return {
        temCartao: Boolean(cartao),
        temDoisContratos: /Contrato 2 · em vigor/.test(texto) && /Contrato 1 · encerrado/.test(texto),
        emVigor: emitir(tabelaEmVigor),
        nosAntigos: tabelaAntiga ? tabelaAntiga.querySelectorAll('[data-pagar]').length : -1,
        cabecalhoAntigo: tabelaAntiga && tabelaAntiga.querySelector('thead')
          ? tabelaAntiga.querySelector('thead').textContent : null,
        mesesAntigos: tabelaAntiga ? tabelaAntiga.querySelectorAll('tbody tr').length : -1,
        estoura: Math.round(document.documentElement.scrollWidth) > Math.round(window.innerWidth) + 1,
        largura: Math.round(document.documentElement.scrollWidth),
        vista: Math.round(window.innerWidth),
        fonteDaFolha: getComputedStyle(document.body).fontFamily || '',
      };
    });

    conta('o cartão da escola está na página', dados.temCartao);
    conta('os dois contratos aparecem, separados', dados.temDoisContratos, dados);
    conta('o contrato em vigor tem «Marcar pago» nos dois meses',
      dados.emVigor.length === 2, dados.emVigor);
    conta('o contrato encerrado NÃO tem botão de pagamento', dados.nosAntigos === 0, dados.nosAntigos);
    conta('…e mostra a data e o valor pagos, e não um vencimento',
      /Pago em/.test(dados.cabecalhoAntigo || '') && /Valor pago/.test(dados.cabecalhoAntigo || ''),
      dados.cabecalhoAntigo);
    conta('…com os sete meses pagos da encarnação anterior', dados.mesesAntigos === 7, dados.mesesAntigos);
    conta('a folha da casa está aplicada (não é a página sem CSS)',
      dados.fonteDaFolha.length > 0 && !/^(Times|serif)$/.test(dados.fonteDaFolha.trim()),
      dados.fonteDaFolha);
    conta('a página não estoura a largura', !dados.estoura,
      { conteudo: dados.largura, vista: dados.vista });

    return v;
  },
};

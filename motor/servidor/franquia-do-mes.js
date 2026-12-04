/**
 * franquia-do-mes.js — A EVOLUÇÃO DA FRANQUIA DO MÊS, NUMA PEÇA SÓ (04/12/2026).
 *
 * PORQUE ESTE FICHEIRO EXISTE. A mesma barra aparece em DOIS ecrãs, e ela pediu os dois com as
 * mesmas palavras: no Estúdio, dentro do contrato da escola («abaixo das duas colunas»), e no
 * financeiro da raiz, em cada escola («essa mesma barra de medição que é medido por aula»). Duas
 * cópias do mesmo desenho divergem no dia em que uma delas for tocada — e a que ficasse a valer
 * seria a que ela abrisse primeiro. O desenho mora aqui; os números vêm do núcleo
 * (`contador-de-aulas.resumo`), e nenhum dos dois lados os recalcula.
 *
 * O QUE NÃO ENTRA AQUI: a conta. `percentagem`, `fraccao`, `renovaEm` e `acumula` saem do contador,
 * que é quem sabe o que é uma aula processada e qual é o mês dela.
 */
'use strict';

const mensalidades = require('../nucleo/mensalidades.js');

/** O `esc` da casa, mínimo e local: o módulo é de servidor e não importa o de outra página. */
function esc(v) {
  return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/**
 * A EVOLUÇÃO DA FRANQUIA NO MÊS — a barra, e o que ela mede (04/12/2026).
 *
 * Palavras dela, com o ecrã à frente: «eu tenho um nicho que se chama contrato, plano base […] a
 * franquia de aulas são 130 aulas por mês. Você precisa colocar aqui abaixo disso, abaixo das duas
 * colunas, uma linha que mostre a evolução do uso da franquia. […] você vai botar a barra ali, o
 * crescimento dessa barra. E aí quantos por cento da franquia já foi usado […] E aí você vai dizer o
 * prazo e quanto tempo se renova, né? Porque isso é mês. Então ela se renova, mas não acumula.»
 *
 * AS TRÊS COISAS QUE A LINHA DIZ, e nenhuma a mais: quantas aulas de quantas, a percentagem, e
 * quando renova. O MÊS É O DA COMPETÊNCIA, e não o do relógio — uma página aberta no dia 1.º tem de
 * dizer o mês que está a medir, e é isso que a `competencia` do contador carrega.
 *
 * A BARRA É A `.cota` DA FOLHA, a mesma peça do Monitoramento e da Occupação da sala: `value` em
 * milésimos, `data-nivel` com os mesmos três cortes (80% atenção, 95% agora). E ela CORTA em 100%
 * — uma barra não cresce para fora da caixa —, enquanto o número ao lado não corta: passar da
 * franquia é um facto, e o excedente é o que se paga.
 *
 * SEM CONTAGEM NÃO SE DESENHA A BARRA. `processadas: null` quer dizer «não se contou», e uma barra
 * a zero diria «esta escola não deu aula nenhuma» — a mesma disciplina do `usadas: null` da
 * franquia. Nesse caso a linha mostra a franquia e diz que o consumo não é contado.
 */
function blocoDaFranquiaDoMes(s, opcoes) {
  const c = s && s.contadorDoMes;
  if (!c || typeof c !== 'object') return '';
  const o = opcoes && typeof opcoes === 'object' ? opcoes : {};
  const franquia = Math.max(0, Number(c.franquia) || 0);
  if (!franquia) return '';
  const mes = String(c.competencia || '');
  const nome = mensalidades.nomeDoMes(mes) || '';
  const contado = c.processadas != null && c.estado != null;
  const renovacao = (() => {
    const iso = String(c.renovaEm || '');
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    return m ? m[3] + '/' + m[2] + '/' + m[1] : '';
  })();
  /* O QUE NÃO ACUMULA, DITO UMA VEZ. A frase é a regra comercial e não um aviso de rodapé: uma
   * franquia que «renova» sem esta metade lê-se como um saldo que cresce. */
  const naoAcumula = 'A franquia renova' + (renovacao ? ' a ' + renovacao : ' no mês seguinte')
    + ' e <strong>não acumula</strong>: o que não for usado neste mês não passa para o seguinte.';
  const nivel = () => {
    const f = Number(c.fraccao) || 0;
    if (f >= 0.95) return 'agora';
    if (f >= 0.8) return 'atencao';
    return 'folga';
  };
  if (!contado) {
    return '<div class="franquia-do-mes">'
      + '<p class="painel-rotulo">Uso da franquia' + (nome ? ' — ' + esc(nome) : '') + '</p>'
      + '<p class="sub">A franquia é de <strong>' + franquia + ' aula(s) por mês</strong>. O consumo '
      + 'deste mês ainda não é contado por este ecrã.</p>'
      + '<p class="sub">' + naoAcumula + '</p>'
      + '</div>';
  }
  const processadas = Math.max(0, Number(c.processadas) || 0);
  const fraccao = Math.max(0, Math.min(1, Number(c.fraccao) || 0));
  const mil = Math.round(fraccao * 1000);
  const percentagem = Math.round((Number(c.fraccao) || 0) * 100);
  const restantes = Math.max(0, franquia - processadas);
  const excedente = Math.max(0, Number(c.excedenteAulas) || 0);
  return '<div class="franquia-do-mes">'
    + '<p class="painel-rotulo">Uso da franquia' + (nome ? ' — ' + esc(nome) : '') + '</p>'
    + '<progress class="cota" data-nivel="' + nivel() + '" value="' + mil + '" max="1000">'
    + percentagem + '%</progress>'
    + '<p class="painel-linha"><strong>' + processadas + ' de ' + franquia
    + ' aulas</strong><span class="sub">' + percentagem + '% usado · '
    + (excedente > 0
      ? excedente + ' além da franquia'
      : restantes + (restantes === 1 ? ' aula disponível' : ' aulas disponíveis'))
    + '</span></p>'
    /* A VIDA DA ESCOLA, E NÃO SÓ O MÊS (04/12/2026) — «conta, porque tem que olhar do dia que ela
     * nasceu até agora. Quantas aulas já foram dadas?» O número do mês é o da franquia; este é o da
     * história. Os dois saem da MESMA contagem, e por isso não podem discordar.
     *
     * A primeira data é a da primeira aula processada — não a da criação da escola, que é outro
     * facto (e que pode ser anterior a qualquer aula). Quando as duas existem, dizem-se as duas. */
    + linhaDaVida(c, o)
    + '<p class="sub">' + naoAcumula + '</p>'
    + (c.fonte === 'livro'
      ? '<p class="sub">Contagem do <strong>livro de aulas</strong> do registo comercial: o painel '
        + 'da escola ainda não releu o pacote publicado depois do último lançamento. É o mesmo '
        + 'número, contado pelo escritor do lançamento.</p>'
      : '')
    + '</div>';
}

/**
 * A LINHA DA VIDA — quantas aulas desde o início, e desde quando.
 *
 * Escreve-se só quando há contagem: `c.vida` é `null` quando nunca se contou, e nesse caso a barra
 * acima já disse que não se conta. Um «0 aulas desde sempre» seria uma afirmação sobre uma contagem
 * que não se fez.
 */
function linhaDaVida(c, o) {
  const v = c && c.vida;
  if (!v || !v.aulas) return '';
  /* O DIA, DO CARIMBO OU DO CALENDÁRIO (04/12/2026). O `contratadoEm` é um INSTANTE
   * (`2026-11-27T10:03:29.634Z`) e o dia de uma aula é um calendário (`2026-12-09`): os dois
   * escrevem-se `dd/mm/aaaa`, e a expressão aceita os dois — com o `$` que aqui estava, a data de
   * criação nunca aparecia e a linha dizia só a 1.ª aula. */
  const dia = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    return m ? m[3] + '/' + m[2] + '/' + m[1] : '';
  };
  const nascimento = dia(o.nascimentoEm);
  const primeira = dia(v.primeiraEm);
  const partes = [];
  if (nascimento) partes.push('escola criada a ' + nascimento);
  if (primeira) partes.push('1.ª aula a ' + primeira);
  const quantas = v.meses && v.meses.length > 1
    ? 'em ' + v.meses.length + ' meses'
    : '';
  return '<p class="sub">Desde o início: <strong>' + v.aulas
    + (v.aulas === 1 ? ' aula dada' : ' aulas dadas') + '</strong>'
    + (quantas ? ' ' + quantas : '')
    + (partes.length ? ' — ' + partes.join(', ') : '') + '.</p>';
}

module.exports = { blocoDaFranquiaDoMes };

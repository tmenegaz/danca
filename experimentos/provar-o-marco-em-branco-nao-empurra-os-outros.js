'use strict';

/**
 * provar-o-marco-em-branco-nao-empurra-os-outros.js — um objetivo por escrever não renumera os
 * que vêm depois (03/12/2026).
 *
 * O QUE ELA VIU, e não era o que parecia. «Tô criando o formulário pra aula 5» — e a aula 5 saía
 * com o objetivo em lacuna (`[Preencher: marco da Aula 05]`), sem os oito exercícios na notação, e
 * o gerador parava com «Nenhuma tabela de exercícios reconhecida na seção da Aula 05». O plano
 * tinha os cinco marcos; o QUARTO estava em branco.
 *
 * A CAUSA É UMA SÓ, e é a mesma em três sítios: a lista de marcos era lida DENSAMENTE
 * (`emLista` corta as linhas vazias) e a POSIÇÃO é a chave — Regra 2, «o marco N é o objetivo da
 * Aula N». Com o buraco cortado, o quinto marco passou a quarto:
 *
 *   · `objetivoDaAula(plano, '05')` lia `marcos[4]`, que já não existia → a lacuna;
 *   · `parametroEmLinhas` lia `marcos[n - 1]` com o mesmo desalinhamento;
 *   · e `linhaOrfa` compara o número do objetivo com o TAMANHO da lista (5 > 4), dava os oito
 *     exercícios da aula 05 por órfãos, e a secção da notação saía sem tabela.
 *
 * `marcosPorAula` passa a devolver a lista COM os buracos, e é ela que quem depende da posição lê;
 * `marcosEmTexto` (a lista sem buracos, que é o que se mostra e se conta) continua a ser este
 * menos os vazios — a mesma resposta de antes, agora derivada.
 *
 * O CONTROLO NEGATIVO é o coração desta prova: com o buraco preenchido, tudo tem de dar o MESMO.
 * Se a correção dependesse do buraco — e não da regra —, seria um caso especial, e o próximo
 * plano com dois buracos voltaria a partir.
 *
 *   node experimentos/provar-o-marco-em-branco-nao-empurra-os-outros.js
 */

const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const ciclo = require(path.join(RAIZ, 'motor/nucleo/derivar-ciclo.js'));
const planoMod = require(path.join(RAIZ, 'motor/nucleo/derivar-plano-ciclo.js'));
const sequencia = require(path.join(RAIZ, 'motor/nucleo/sequencia.js'));

let ok = 0; let falhas = 0;
const conferir = (rotulo, condicao, detalhe) => {
  if (condicao) { ok += 1; console.log('  ok    ' + rotulo); return; }
  falhas += 1;
  console.log('  FALHA ' + rotulo + (detalhe ? '  → ' + detalhe : ''));
};
const ler = (rel) => JSON.parse(fs.readFileSync(path.join(RAIZ, rel), 'utf8'));
const texto = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');

const PACOTE = 'professores/demi-plie/ciclos/ciclo-01-breu-cortina-branca-bale-classico';
const plano = ler('escola/breu/envelopes/plano-20261203-1228.json');
const contexto = { ciclo: '01', escola: 'Breu', escolaNome: 'Breu' };

/* A MESMA FONTE, SEM O BURACO — o controlo positivo. Preenche-se o 4.º marco com um texto
 * qualquer e todas as medições abaixo têm de continuar a valer para a aula 05. */
const semBuraco = JSON.parse(JSON.stringify(plano));
semBuraco.respostas['marcos-por-aula'].valor[3] = 'objetivo de teste do controlo';

const marcos = plano.respostas['marcos-por-aula'].valor;
const ancoras = (md) => [...String(md || '').matchAll(/\{#([a-z0-9-]+)\}/g)].map((m) => m[1]);

console.log('A. A lista posicional, e a densa que continua a existir');
{
  const posicional = planoMod.marcosPorAula(marcos);
  const densa = planoMod.marcosEmTexto(marcos);
  conferir('a posicional guarda o buraco', posicional.length === 5 && posicional[3] === '',
    JSON.stringify(posicional.map((t) => t.slice(0, 14))));
  conferir('…e o quinto marco está na quinta casa',
    /^Equil[íi]brio/.test(posicional[4] || ''), posicional[4] && posicional[4].slice(0, 30));
  conferir('a densa é a posicional sem os vazios', densa.length === 4
    && densa.every((t) => t), densa.length + ' itens');
  /* CONTROLO: a densa continua a dar exactamente o que dava — é ela que a tabela e o diálogo
   * mostram, e uma correção que a tivesse mudado teria mudado a página do plano toda. */
  conferir('CONTROLO: a densa é a de antes, item por item',
    JSON.stringify(densa) === JSON.stringify(posicional.filter(Boolean)),
    densa.map((t) => t.slice(0, 12)).join(' · '));
  conferir('sem resposta, as duas listas são vazias', planoMod.marcosPorAula(null).length === 0);
}

console.log('B. O objetivo da aula 05 é o quinto, e não uma lacuna');
{
  conferir('objetivoDaAula(05) devolve o texto do quinto marco',
    /^Equil[íi]brio em uma perna/.test(planoMod.objetivoDaAula(plano, '05') || ''),
    planoMod.objetivoDaAula(plano, '05'));
  /* E A AULA 04 NÃO HERDA NADA: ela é o buraco, e uma lacuna declarada é a resposta certa. */
  conferir('objetivoDaAula(04) é nulo — a aula 4 não tem objetivo, e não se inventa',
    planoMod.objetivoDaAula(plano, '04') === null,
    String(planoMod.objetivoDaAula(plano, '04')));
  const declarados = planoMod.objetivosDoEnvelope(plano);
  conferir('os objetivos do envelope são numerados pela posição',
    declarados.length === 4 && declarados[3].n === '05',
    declarados.map((o) => o.n).join(' · '));
  conferir('…e o objetivo 05 é o da aula 05, pelo mapa declarado',
    (declarados.find((o) => o.n === '05') || {}).aulas.join(',') === '05',
    JSON.stringify((declarados.find((o) => o.n === '05') || {}).aulas));
  conferir('marcosDaAula(05) devolve [5]', JSON.stringify(planoMod.marcosDaAula(plano, '05')) === '[5]',
    JSON.stringify(planoMod.marcosDaAula(plano, '05')));
}

console.log('C. A notação da aula 05 tem os oito exercícios');
{
  const seq = plano.respostas['aula-5-sequencia'].valor;
  const vivas = sequencia.linhasVivas(seq, planoMod.marcosPorAula(marcos));
  conferir('as oito linhas da sequência continuam vivas', vivas.length === 8, String(vivas.length));
  /* O CONTROLO NEGATIVO, e é o que prova que esta prova mede: com a lista DENSA — a de antes —
   * as mesmas oito linhas são dadas por órfãs, e a aula 05 perde a notação inteira. */
  const comDensa = sequencia.linhasVivas(seq, planoMod.marcosEmTexto(marcos));
  conferir('CONTROLO: com a lista densa, as oito linhas caem — era o defeito',
    comDensa.length === 0, String(comDensa.length));

  const notacao = ciclo.derivarNotacao({ plano, contexto });
  const daAula = (md, nn) => {
    const sec = String(md || '').split('## Exercícios da Aula ' + nn)[1] || '';
    return ancoras(sec.split(/\n## /)[0]).filter((a) => /-ob\d/.test(a));
  };
  /* QUATRO, E NÃO OITO (03/12/2026) — e a diferença é a correcção, não uma perda. Musicalidade e
   * Expressão deixaram de ser ENTRADAS: são eixos que se leem DENTRO do exercício (o compasso e a
   * contagem de um lado, as linhas de braço do outro). Palavras dela: «a gente trabalha exercícios
   * […] não tem sentido [na parte de] exercício a gente colocar exercício que não é específico para
   * a questão». Os quatro exercícios da aula 05 continuam todos lá, um por âncora. */
  conferir('a notação tem os quatro exercícios da Aula 05', daAula(notacao, '05').length === 4,
    String(daAula(notacao, '05').length));
  conferir('…e nenhuma âncora da aula 05 se repete',
    new Set(daAula(notacao, '05')).size === daAula(notacao, '05').length);
  /* AS OUTRAS AULAS NÃO MUDARAM DE TAMANHO: o buraco não podia mexer no que já estava certo. */
  conferir('as aulas 01, 02 e 03 continuam com 22, 4 e 1 exercícios',
    daAula(notacao, '01').length === 22 && daAula(notacao, '02').length === 4
    && daAula(notacao, '03').length === 1,
    [daAula(notacao, '01').length, daAula(notacao, '02').length, daAula(notacao, '03').length].join(' · '));

  const doControlo = ciclo.derivarNotacao({ plano: semBuraco, contexto });
  conferir('CONTROLO: com o buraco preenchido, a Aula 05 tem os mesmos quatro',
    daAula(doControlo, '05').length === 4, String(daAula(doControlo, '05').length));
}

console.log('D. O documento e o pacote');
{
  const md = texto(path.join(PACOTE, '..', 'ciclo-01-breu-cortina-branca-bale-classico-aula-05.md'));
  conferir('a fonte da aula 05 declara o objetivo, e não a lacuna',
    /^objetivo-especifico: "Equil[íi]brio/m.test(md),
    (md.match(/^objetivo-especifico:.*$/m) || [''])[0]);
  const html = texto(path.join(PACOTE, 'aula-05.html'));
  /* O ÍNDICE DA PÁGINA repete cada âncora com o prefixo `toc-`: contam-se as do documento, e não
   * as duas cópias. */
  const ancorasDaPagina = new Set([...html.matchAll(/<h3 id="([^"]*ob\d-a05)"/g)].map((m) => m[1]));
  /* QUATRO OUTRA VEZ, E A EXPRESSÃO NÃO SE PERDEU (03/12/2026): ela deixou de ter âncora própria
   * porque deixou de ser uma entrada — passou a ser o grupo de linhas dentro da tabela do
   * Battement jeté. O que a asserção mede é que a página traz os exercícios da aula, um por âncora;
   * o que a expressão é agora mede-se no sítio dela (o `provar-a-expressao-que-a-aula-nao-mostrava`
   * e a tabela da notação). */
  conferir('a página publicada traz os exercícios da aula 05, um por âncora',
    ancorasDaPagina.size === 4
    && ![...ancorasDaPagina].some((id) => id.indexOf('expressao-') === 0),
    [...ancorasDaPagina].join(' · '));
  /* O §1 DA AULA 05 NOMEIA O OBJETIVO DELA — o desalinhamento tinha chegado até aqui. */
  conferir('…e o §1 dela diz o parâmetro do objetivo 5',
    /Parâmetro de medição[\s\S]{0,400}?(Battement|Plié|Relevé)/.test(html));
}

console.log('');
console.log(falhas ? `FALHOU — ${ok} ok, ${falhas} falha(s).` : `TUDO CERTO — ${ok} asserções, 0 falha(s).`);
process.exit(falhas ? 1 : 0);

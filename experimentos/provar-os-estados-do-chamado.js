#!/usr/bin/env node
'use strict';

/*
 * provar-os-estados-do-chamado.js — a fase 1 do canal de chamados (09/12/2026).
 *
 * PORQUE ESTA PROVA EXISTE. A regra dos estados é a única peça desta frente que decide sem rede,
 * sem KV e sem página — e é a que pode estar errada durante meses sem dar sinal. Há quatro formas de
 * ela falhar em silêncio, e nenhuma aparece num `node --check`:
 *
 *   1. **`resolvido` reabrir** — e o chamado antigo perde a única coisa que tem de valioso: o
 *      registo de que alguém o fechou. «O problema voltou» passa a apagar «o problema foi
 *      resolvido», e um ano depois ninguém sabe o que se fez;
 *   2. **`virou-tarefa` voltar a `em-atendimento`** — e o pedido passa a viver nas duas filas ao
 *      mesmo tempo, que é o mesmo que não viver em nenhuma;
 *   3. **a fila ordenar pelo mais recente** — e o pedido mais antigo envelhece no fim da lista, em
 *      silêncio, que é a definição de um chamado esquecido;
 *   4. **o corpo do pedido trazer `ip`/`rede`/`asn` e o registo guardá-los** — e a decisão de
 *      privacidade de 09/12/2026 morre sem que ninguém dê por isso. **A asserção é a NEGATIVA, e é
 *      a mais importante do ficheiro.**
 *
 * O QUE SE MEDE:
 *
 *   A. a criação — o que é obrigatório, o que é limpo, e o que é DESCARTADO;
 *   B. as transições — as que existem, as que não existem, e a frase que diz o que fazer;
 *   C. o `igual` não grava, e diz que não gravou;
 *   D. o histórico — cada passo deixa um elo, e o elo guarda a nota quando ela existe;
 *   E. a fila — a ordem que não deixa ninguém a envelhecer, e o resumo;
 *   F. a privacidade — o que NUNCA entra, medido campo a campo.
 *
 *   uso: node experimentos/provar-os-estados-do-chamado.js
 */

const path = require('path');

const raiz = path.resolve(__dirname, '..');
const chamados = require(path.join(raiz, 'motor/nucleo/chamados.js'));

let passou = 0;
const falhas = [];
function igual(obtido, esperado, nome) {
  const a = JSON.stringify(obtido);
  const b = JSON.stringify(esperado);
  if (a === b) { passou += 1; return; }
  falhas.push(nome + '\n      esperado: ' + b + '\n      obtido:   ' + a);
}
function verdade(cond, nome, detalhe) {
  if (cond) { passou += 1; return; }
  falhas.push(nome + (detalhe === undefined ? '' : '\n      obtido:   ' + JSON.stringify(detalhe)));
}

const CTX = { escola: 'breu', quando: '2026-12-09T21:40:00.000Z' };
/* OS `id` DOS TIPOS MUDARAM DUAS VEZES A 09/12/2026, e a prova anda com eles porque a lista vive
 * numa casa só (`motor/nucleo/contato.js`) — este módulo lê-a de lá. `falha` → `alguma-coisa-quebrou`
 * → e, quando ela leu as frases e cortou duas, `nao-consigo-acessar` («Não consigo acessar o
 * sistema», que é como se diz no Brasil). A frase é dela; o `id` é o que o registo guarda. */
const BOM = { tipo: 'nao-consigo-acessar', mensagem: 'A lista das alunas não abriu hoje de manhã.' };

// ------------------------------------------------------------------ A: a criação

{
  const r = chamados.criar(BOM, CTX);
  verdade(r.ok, 'A1 · um corpo completo cria o chamado', r);
  igual(r.chamado.escola, 'breu', 'A2 · o chamado sabe de que escola é');
  igual(r.chamado.estado, 'aberto', 'A3 · e nasce «aberto»');
  igual(r.chamado.id, 'chamado-2026-12-09T21-40-00-000Z', 'A4 · o id carrega o instante, e ordena-se por ele');
  igual(r.chamado.historico.length, 1, 'A5 · e o histórico começa com um elo, não vazio');
  igual(r.chamado.historico[0].o, 'aberto', 'A6 · o elo diz o estado de onde veio');

  /* O TIPO É FECHADO. Um tipo inventado é recusado com a lista ao lado — não com «inválido». */
  const mau = chamados.criar(Object.assign({}, BOM, { tipo: 'inventado' }), CTX);
  verdade(mau.ok === false, 'A7 · um tipo que não existe é recusado');
  verdade(/os que existem são: nao-consigo-acessar/.test(mau.erros[0].erro),
    'A8 · …e a recusa NOMEIA os que existem', mau.erros[0].erro);

  /* OS ERROS DE UMA VEZ, e não o primeiro. Quem preenche um formulário quer vê-los todos.
   *
   * O QUE MUDOU A 09/12/2026, e a asserção com ele: a mensagem deixou de ser obrigatória, portanto um
   * corpo vazio já não dá dois erros por essa via. O que continua a somar são o TIPO e a ESCOLA — e
   * é com esses dois que se mede «não devolve só o primeiro». */
  const vazio = chamados.criar({}, { quando: CTX.quando });
  verdade(vazio.ok === false && vazio.erros.length >= 2,
    'A9 · sem tipo e sem escola, a recusa traz os dois problemas de uma vez',
    vazio.erros.map((e) => e.campo));

  /* SEM ESCOLA NÃO HÁ CHAMADO — e é o erro que apanharia um `env` mal montado. */
  const semEscola = chamados.criar(BOM, { quando: CTX.quando });
  verdade(semEscola.ok === false && semEscola.erros.some((e) => e.campo === 'escola'),
    'A10 · sem `ESCOLA_SLUG` o chamado não é criado', semEscola.erros);

  /* O TEXTO É OPCIONAL DESDE 09/12/2026 — AS TRÊS LISTAS É QUE DIZEM O QUE É PRECISO. «Às vezes as
   * pessoas não se comunicam muito bem escrevendo o texto», e é por isso que a classificação passou
   * a carregar o sentido. Uma mensagem de quatro caracteres num tipo que tem formulário é aceite.
   *
   * A EXCEPÇÃO É «OUTRA COISA», e é ela que a asserção seguinte mede: ali não há formulário nenhum,
   * e sem palavras o chamado não diz nada. */
  const curta = chamados.criar({ tipo: 'nao-consigo-acessar', mensagem: 'erro' }, CTX);
  verdade(curta.ok === true, 'A11 · quatro caracteres bastam quando há formulário a classificar');
  const semTexto = chamados.criar({ tipo: 'nao-consigo-acessar', mensagem: '' }, CTX);
  verdade(semTexto.ok === true, 'A11b · e nem uma palavra é precisa nesse caso');
  const outraCurta = chamados.criar({ tipo: 'outra-coisa', mensagem: 'erro' }, CTX);
  verdade(outraCurta.ok === false, 'A12 · mas em «outra coisa» o texto é obrigatório');
  verdade(new RegExp('pelo menos ' + chamados.MINIMO_DA_MENSAGEM).test(outraCurta.erros[0].erro),
    'A12b · …e a recusa diz o mínimo', outraCurta.erros[0].erro);

  /* AS QUEBRAS DE LINHA FICAM (é texto de gente), e o resto é aparado. */
  const multi = chamados.criar({ tipo: 'outra-coisa', mensagem: '  linha um\n\nlinha dois   ' }, CTX);
  igual(multi.chamado.mensagem, 'linha um\n\nlinha dois', 'A13 · a mensagem guarda as quebras de linha e é aparada');
}

// ------------------------------------------------------------------ B: as transições

{
  const base = chamados.criar(BOM, CTX).chamado;

  const atendendo = chamados.mudarEstado(base, 'em-atendimento', '2026-12-09T22:00:00.000Z');
  verdade(atendendo.ok, 'B1 · «aberto» vai a «em-atendimento»', atendendo);
  igual(atendendo.chamado.estado, 'em-atendimento', 'B2 · …e o estado mudou');

  /* A FRASE DA RECUSA DIZ O QUE SE PODE FAZER. */
  const resolvido = chamados.mudarEstado(atendendo.chamado, 'resolvido', '2026-12-09T23:00:00.000Z');
  verdade(resolvido.ok, 'B3 · «em-atendimento» vai a «resolvido»', resolvido);

  const reabrir = chamados.mudarEstado(resolvido.chamado, 'aberto', '2026-12-10T09:00:00.000Z');
  verdade(reabrir.ok === false, 'B4 · «resolvido» NÃO reabre — é o estado final');
  igual(reabrir.motivo, 'proibida', 'B5 · …e o motivo é «proibida», não «desconhecida»');
  verdade(/abra um chamado novo/.test(reabrir.erro),
    'B6 · …e a frase diz o CAMINHO, e não só a recusa', reabrir.erro);

  /* «VIRAR TAREFA» SAI DA FILA DE ATENDIMENTO E NÃO VOLTA PARA ELA. */
  const tarefa = chamados.mudarEstado(base, 'virou-tarefa', '2026-12-09T22:10:00.000Z');
  verdade(tarefa.ok, 'B7 · «aberto» vai a «virou-tarefa»', tarefa);
  const voltar = chamados.mudarEstado(tarefa.chamado, 'em-atendimento', '2026-12-09T23:00:00.000Z');
  verdade(voltar.ok === false, 'B8 · «virou-tarefa» NÃO volta a «em-atendimento»');
  verdade(/só se vai para: Resolvido/.test(voltar.erro),
    'B9 · …e a recusa diz para onde se pode ir', voltar.erro);
  const fechar = chamados.mudarEstado(tarefa.chamado, 'resolvido', '2026-12-20T10:00:00.000Z');
  verdade(fechar.ok, 'B10 · …mas vai a «resolvido», que é o que a obra entrega', fechar);

  /* «AGUARDANDO» VAI A TODOS OS LADOS MENOS A SI MESMO. */
  const espera = chamados.mudarEstado(atendendo.chamado, 'aguardando', '2026-12-09T22:30:00.000Z');
  verdade(espera.ok, 'B11 · «em-atendimento» vai a «aguardando»', espera);
  const voltou = chamados.mudarEstado(espera.chamado, 'em-atendimento', '2026-12-11T09:00:00.000Z');
  verdade(voltou.ok, 'B12 · …e volta, porque quem estava à espera voltou', voltou);

  /* UM ESTADO QUE NÃO EXISTE, e a distinção importa: `desconhecido` ≠ `proibida`. */
  const inventado = chamados.mudarEstado(base, 'arquivado', CTX.quando);
  igual(inventado.motivo, 'desconhecido', 'B13 · um estado inventado é «desconhecido», não «proibido»');

  /* TODOS OS ESTADOS TÊM UMA ENTRADA NA TABELA — senão um deles fica ilha. */
  for (const e of chamados.ESTADOS) {
    verdade(Object.prototype.hasOwnProperty.call(chamados.TRANSICOES, e),
      'B14 · o estado «' + e + '» tem transições declaradas');
  }
  /* E O CONTRÁRIO: nenhuma transição aponta para um estado que não existe. */
  const destinos = new Set();
  for (const de of Object.keys(chamados.TRANSICOES)) {
    for (const para of chamados.TRANSICOES[de]) destinos.add(para);
  }
  const orfaos = [...destinos].filter((d) => !chamados.ESTADOS.includes(d));
  igual(orfaos, [], 'B15 · nenhuma transição leva a um estado que não existe');
}

// ------------------------------------------------------------------ C: o `igual` não grava

{
  const base = chamados.criar(BOM, CTX).chamado;
  const mesmo = chamados.mudarEstado(base, 'aberto', '2026-12-09T23:00:00.000Z');
  verdade(mesmo.ok === false, 'C1 · mudar para o estado em que já está não é uma mudança');
  igual(mesmo.motivo, 'igual', 'C2 · …e o motivo é «igual», para quem chama saber que não há nada a gravar');
  /* E NÃO DEVOLVE CHAMADO NENHUM: quem gravasse o `resultado.chamado` gravaria `undefined`. */
  verdade(mesmo.chamado === undefined, 'C3 · …e não devolve um chamado para ser gravado por engano');
}

// ------------------------------------------------------------------ D: o histórico

{
  let c = chamados.criar(BOM, CTX).chamado;
  c = chamados.mudarEstado(c, 'em-atendimento', '2026-12-09T22:00:00.000Z', 'peguei este').chamado;
  c = chamados.mudarEstado(c, 'resolvido', '2026-12-09T23:00:00.000Z', 'era a lista a falhar').chamado;

  igual(c.historico.length, 3, 'D1 · cada passo deixa um elo — três passos, três elos');
  igual(c.historico.map((e) => e.o), ['aberto', 'em-atendimento', 'resolvido'],
    'D2 · e os elos contam a história na ordem em que aconteceu');
  igual(c.historico[1].nota, 'peguei este', 'D3 · a nota fica no elo, quando existe');
  verdade(!('nota' in c.historico[0]), 'D4 · e um elo sem nota não ganha uma nota vazia');
  igual(c.atualizadoEm, '2026-12-09T23:00:00.000Z', 'D5 · o «atualizadoEm» acompanha o último elo');
  igual(c.criadoEm, CTX.quando, 'D6 · …e o «criadoEm» NÃO muda — é a data em que o pedido chegou');

  /* O HISTÓRICO NÃO É PARTILHADO: mudar o derivado não pode mexer no original. */
  const antes = c.historico.length;
  chamados.mudarEstado(chamados.criar(BOM, CTX).chamado, 'resolvido', '2026-12-10T00:00:00.000Z');
  igual(c.historico.length, antes, 'D7 · mudar um chamado não mexe no histórico de outro');
}

// ------------------------------------------------------------------ E: a fila

{
  /* QUATRO CHAMADOS, EM QUATRO ESTADOS, E UM DELES MAIS ANTIGO QUE OS OUTROS. */
  const fazer = (estado, criadoEm) => ({ id: 'c-' + criadoEm, estado, criadoEm, escola: 'breu' });
  const lista = [
    fazer('resolvido', '2026-12-01T09:00:00.000Z'),
    fazer('aberto', '2026-12-09T08:00:00.000Z'),
    fazer('aberto', '2026-12-08T08:00:00.000Z'),
    fazer('virou-tarefa', '2026-12-05T09:00:00.000Z'),
    fazer('em-atendimento', '2026-12-07T09:00:00.000Z'),
  ];
  const ord = chamados.ordenar(lista);
  igual(ord.map((c) => c.estado), ['aberto', 'aberto', 'em-atendimento', 'virou-tarefa', 'resolvido'],
    'E1 · a fila põe o aberto à frente, e o que já não espera nada no fim');
  igual(ord[0].criadoEm, '2026-12-08T08:00:00.000Z',
    'E2 · e dentro do mesmo estado, o MAIS ANTIGO primeiro — é o que impede o pedido de envelhecer');
  igual(lista[0].estado, 'resolvido',
    'E3 · o `ordenar` não muda a lista original — devolve uma nova');

  const r = chamados.resumo(lista);
  igual(r, { abertos: 2, emAtendimento: 1, aguardando: 0, tarefas: 1 },
    'E4 · o resumo conta o que espera por ela, e não o que já fechou');
  verdade(!('resolvidos' in r), 'E5 · «resolvidos» não entra no resumo — um número que só cresce não muda decisão');
}

// ------------------------------------------------------------------ F: a privacidade

{
  /* ══════════════════════════════════════════════════════════════════════════════════════════════
   * A ASSERÇÃO MAIS IMPORTANTE DESTE FICHEIRO.
   *
   * Um corpo que traz `ip`, `rede`, `asn`, `colo`, `ua` e `userAgent` — como o faria um cliente que
   * ainda acreditasse na primeira versão do plano — **não os guarda**. Não se recusa o pedido (quem
   * os manda pode ser uma sonda ou um cliente antigo); **descarta-se em silêncio**, e o registo fica
   * limpo. É a decisão de 09/12/2026: o IP vive na liberação, e só lá.
   * ══════════════════════════════════════════════════════════════════════════════════════════════ */
  const comTudo = chamados.criar(Object.assign({}, BOM, {
    ip: '189.45.12.7', rede: { asn: 28573, colo: 'GRU', pais: 'BR' },
    asn: 28573, colo: 'GRU', ua: 'Mozilla/5.0', userAgent: 'Mozilla/5.0',
    /* E O NOME/EMAIL/TELEFONE também não são do chamado — eles são da LIBERAÇÃO. */
    nome: 'Fulana', email: 'fulana@exemplo.com', telefone: '+55 54 99999-0000',
  }), CTX);
  verdade(comTudo.ok, 'F1 · um corpo com campos a mais é aceite — não se recusa por isso', comTudo.erros);

  const texto = JSON.stringify(comTudo.chamado);
  const proibidos = ['189.45.12.7', '28573', 'GRU', 'Mozilla', 'fulana@exemplo.com', '99999-0000', 'Fulana'];
  for (const p of proibidos) {
    verdade(texto.indexOf(p) === -1,
      'F2 · o registo NÃO guarda «' + p + '»',
      texto);
  }
  const campos = Object.keys(comTudo.chamado).sort();
  igual(campos, ['atualizadoEm', 'criadoEm', 'escola', 'estado', 'historico', 'id', 'mensagem', 'pagina', 'tipo'],
    'F3 · e os campos do registo são exactamente os nove que ele deve ter');

  /* O QUE ELE **GUARDA** DE CONTEXTO, e é o único: a página do próprio sistema — onde doeu. */
  const comPagina = chamados.criar(Object.assign({}, BOM, { pagina: '/breu/bastidores/estudio#alunas' }), CTX);
  igual(comPagina.chamado.pagina, '/breu/bastidores/estudio#alunas',
    'F4 · a página de onde se abriu o botão FICA — é do sistema, e não da pessoa');
}

// ------------------------------------------------------------------ veredicto

if (falhas.length) {
  console.log('\nFALHAS (' + falhas.length + '):\n');
  falhas.forEach((f, i) => console.log('  ' + (i + 1) + '. ' + f + '\n'));
  console.log('Os estados do chamado reprovaram: ' + passou + ' passaram, ' + falhas.length + ' falharam.\n');
  process.exit(1);
}
console.log('\nOs estados do chamado: ' + passou + ' de ' + passou + ' asserções.\n');
console.log('  A. a criação — o obrigatório, o limpo, e o que é descartado');
console.log('  B. as transições — as que existem, as que não, e a frase que diz o caminho');
console.log('  C. o «igual» não grava, e di-lo');
console.log('  D. o histórico — um elo por passo, e o «criadoEm» não se mexe');
console.log('  E. a fila — o mais antigo à frente dentro do estado, e o resumo sem «resolvidos»');
console.log('  F. a privacidade — o que NUNCA entra, medido campo a campo\n');

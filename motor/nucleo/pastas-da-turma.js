/**
 * pastas-da-turma.js — ONDE É QUE O PACOTE DE UMA TURMA FOI PUBLICADO (04/12/2026).
 *
 * UMA PERGUNTA, UM MÓDULO. Havia DUAS cópias de `pastaDaTurma` — uma no painel do Estúdio, outra no
 * contador de aulas — e as duas respondiam à mesma pergunta com a mesma regra, até ao dia em que uma
 * ganhasse a variante com a modalidade e a outra não. Foi o que aconteceu: o painel das salas lia
 * «5 de 8 aulas» e o contador da franquia dizia «o consumo deste mês ainda não é contado», sobre o
 * MESMO pacote, no MESMO instante.
 *
 * A REGRA: o id da Turma é `<escola>-<sala>` (opcionalmente com o carimbo do elo), e a variante
 * publicada é `<sala>[-<modalidade>]`. Desde o §9.6 do PLANO-DE-OCUPACAO, uma Sala com mais de uma
 * faixa compõe a variante COM a modalidade ao fim — e nenhuma conta a partir do id chega lá.
 *
 * `pastasPossiveisDaTurma` devolve os CANDIDATOS, do mais provável ao menos, e quem lê tenta um a
 * um: um pacote que não está na primeira pasta pode estar na segunda, e a alternativa — desistir
 * depois da primeira — é a diferença entre «não li» e «não existe».
 */
'use strict';

/** O id da Turma sem o prefixo da escola e sem o carimbo do elo. */
function pastaDaTurma(idDaTurma, escola) {
  const base = String(idDaTurma || '').trim().replace(/-\d{4}-\d{2}-\d{2}(-\d{1,2})?$/, '');
  const slug = String(escola || '').trim();
  return slug && base.indexOf(slug + '-') === 0 ? base.slice(slug.length + 1) : base;
}

/**
 * AS PASTAS QUE A PUBLICAÇÃO PODE TER DADO A ESTA SALA (04/12/2026) — e são mais do que uma.
 *
 * O DEFEITO, medido no painel da `breu`: a sala «Cortina branca» mostrava «Ocupação — sem leitura
 * das aulas lançadas» com quatro aulas lançadas no pacote. O painel pedia
 * `/breu/cortina-branca/ciclos.json` e a pasta publicada é `cortina-branca-bale-classico`.
 *
 * `pastaDaTurma` sabe o caso ANTIGO (a variante era `escola-turma` e a pasta, o que vinha depois do
 * nome da escola). O caso de hoje é outro: desde o §9.6 do PLANO-DE-OCUPACAO, uma Sala com mais de
 * uma faixa compõe a variante com a MODALIDADE ao fim — `escola-sala-modalidade` —, e o id da Turma
 * continua a ser só a sala (`cortina-branca`). Nenhuma conta a partir do id chega lá.
 *
 * Por isso não se adivinha: COMPÕEM-SE os candidatos pela regra que os escritores usam
 * (`varianteDaTurma`, uma só) e pergunta-se ao ASSETS por cada um, pela ordem em que o produto os
 * produz. O primeiro que responder 200 é a pasta da sala. Se nenhum responder, a sala continua a
 * dizer que não tem leitura — mas agora depois de ter procurado nos sítios certos. */
function pastasPossiveisDaTurma(turma, escola) {
  const t = turma || {};
  const vistas = new Set();
  const saida = [];
  const juntar = (v) => {
    const s = String(v || '').trim();
    if (!s || vistas.has(s)) return;
    vistas.add(s);
    saida.push(s);
  };
  const nome = String(t.nome || t.id || '').trim();
  const faixas = Array.isArray(t.faixas) ? t.faixas : [];
  /* 1. a variante que os escritores compõem — `<escola>-<sala>[-<modalidade>]`, sem a escola */
  try {
    const { varianteDaTurma } = require('./escrever-po.js');
    const v = varianteDaTurma({ escola, turma: nome, faixas, modalidade: t.modalidade });
    const semEscola = String(v || '').replace(new RegExp('^' + String(escola || '') + '-'), '');
    juntar(semEscola);
  } catch (erro) { /* sem a regra, ficam os candidatos seguintes */ }
  /* 2. a regra antiga — o que vem depois do nome da escola no ID */
  juntar(pastaDaTurma(t.id, escola));
  /* 3. a sala com a modalidade, mesmo quando uma faixa só (o caso de uma sala que já foi de duas) */
  const slug = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (slug(t.modalidade)) juntar(pastaDaTurma(t.id, escola) + '-' + slug(t.modalidade));
  return saida;
}

module.exports = { pastaDaTurma, pastasPossiveisDaTurma };

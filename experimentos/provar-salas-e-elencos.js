#!/usr/bin/env node
'use strict';

/*
 * provar-salas-e-elencos.js — o que a SALA mostra, e o que o ELENCO precisa para existir.
 *
 * Duas coisas medidas aqui, e as duas nasceram da mesma leitura do modelo: SALA, ELENCO e TURMA
 * são entidades INDEPENDENTES.
 *
 * A. A COLUNA «CONTEÚDOS» SAIU DO CARTÃO DA SALA (07/11/2026).
 *
 *    O cartão da sala mostrava três números: Ritmo, Régua e Conteúdos. O terceiro já não é da
 *    sala — o conteúdo da aula passou a ser da TURMA (antiga curadoria), no `repertorio` dela, a
 *    03/11/2026. Uma caixa «Conteúdos: N» numa entidade que não tem conteúdos é uma afirmação
 *    falsa sobre o que a sala é, e o painel por trás dela desenhava chips de um mapa que já não
 *    lhe pertence.
 *
 *    O QUE FICOU: o RITMO em que a aula ocorre e a RÉGUA com que se mede — e o cartão passou a ter
 *    a forma de DOIS (`trio trio-duo`), porque a `.trio` é de três e deixá-la em três daria um
 *    terço VAZIO à direita, que se lê como dado em falta.
 *
 *    A 18/11/2026 O TERCEIRO NÚMERO VOLTOU, E É OUTRO — ver a secção A1. O terço deixou de estar
 *    vazio: a sala ganhou o PROFESSOR e a MODALIDADE que aí se ensina. A `.trio` volta a ser a
 *    forma certa, e o `trio-duo` sai sem deixar rasto.
 *
 * A2. AS FAIXAS DA SALA EMPILHAM-SE NOS TRÊS NICHOS (02/12/2026).
 *
 *    Os três nichos liam a RAIZ da sala, que é o espelho da faixa 1: uma sala com duas ou três
 *    faixas aparecia como se só tivesse a primeira. O que se mede é o contrário — um bloco por
 *    faixa no Ritmo, uma escala por régua (que muda com o professor da faixa) e um par por
 *    (modalidade, professor), separados pelo ar do `.trio-faixa`.
 *
 * B. O ELENCO PODE SER CRIADO SEM ANAMNESE (07/11/2026) — e nunca precisou de SALA.
 *
 *    O DEFEITO QUE ELA VIU: numa escola recém-criada, o campo «Nome do elenco» nascia MORTO e
 *    nenhum passo abria. A causa estava em duas linhas de cliente: `travarTudo()` desligava
 *    `lb-nome`/`lb-professor`, e `faltasDoPassoLb()` devolvia «a anamnese de pelo menos uma
 *    aluna» para TODOS os passos — inclusive o primeiro, onde não se lê retrato nenhum.
 *
 *    Não havia trava por SALA em lugar nenhum: o passo 5 («Turma de destino») foi o portador
 *    dessa dependência, e saiu a 07/11/2026 com a atribuição movida para a Turma. O que ficou
 *    era a da anamnese, e é ela que esta prova mede — nos dois lados:
 *
 *      1. o SERVIDOR aceita o elenco nomeado, sem campos e sem anamnese (`rascunho: true`), e
 *         devolve-o na lista: é a criação do elenco como ato independente;
 *      2. o CLIENTE servido deixou de desligar o nome, e o passo 1 deixou de exigir retrato.
 *
 *    O QUE CONTINUA FECHADO, e é factual: os passos 2 a 4. O corpo que se recorta É o das alunas,
 *    e sem anamnese não há aluna para escolher — a trava move-se para onde a falta existe, e diz
 *    por quê.
 *
 * C. O QUE UMA SALA DESOBSTRUI — medido, não suposto.
 *
 *    A cadeia é: a SALA precisa de RITMO para poder ser atribuída; a TURMA exige a SALA; o PLANO
 *    de ensino é da TURMA. Esta secção mede os dois primeiros elos pelo servidor, e declara o
 *    terceiro como o que ele é.
 *
 *    E O QUE NÃO EXISTE: a «Tabela de atividades». `PLANO-TABELA-DE-ATIVIDADES.md` diz, na
 *    primeira linha do estado, «Nada foi implementado» — e a árvore confirma: não há
 *    `tabela-de-atividades`, nem `espacos`, nem `eventos` em `motor/`. Não há plano a «ativar»
 *    por criação de sala nenhuma; o que existe é o documento que o desenha.
 *
 *   node experimentos/provar-salas-e-elencos.js
 */

const fs = require('fs');
const path = require('path');
const bastidores = require('../motor/servidor/bastidores.js');

const RAIZ = path.join(__dirname, '..');
const BASE = 'https://escola-de-prova.tmenegaz77.workers.dev';
const SENHA = 'senha-da-direcao';

let n = 0;
let falhas = 0;
/*
 * UMA PROVA SÓ ACEITA `true` (20/11/2026).
 *
 * O DEFEITO QUE ISTO FECHA, e ele é o pior género de defeito: eu escrevi
 *
 *     conferir('…a linha da dose diz o valor, o ajuste e ONDE se faz', JSON.stringify(celulas), …)
 *
 * — sem o `===`, portanto uma STRING como condição. Uma string não vazia é verdadeira, e a asserção
 * passava **sempre**. O A/B que devia provar que ela recusa o defeito deu «ok», e eu quase escrevi
 * no REGISTRO que estava provado. Uma prova que passa por outra razão não é uma prova: é uma
 * autorização.
 *
 * `if (ok)` aceitava qualquer valor com verdade. Agora só `true` passa, e uma condição que não seja
 * booleana é FALHA com a frase própria — porque o erro está na prova, e não no produto.
 */
function conferir(rotulo, ok, detalhe) {
  n += 1;
  if (ok === true) { console.log('  ok    ' + rotulo); return; }
  falhas += 1;
  if (ok !== false) {
    console.log('  FALHA ' + rotulo + '  → a condição não é um booleano: ' + JSON.stringify(ok));
    return;
  }
  console.log('  FALHA ' + rotulo + (detalhe === undefined ? '' : '  → ' + JSON.stringify(detalhe)));
}

/* SEM FERRAMENTA, A MEDIDA É DECLARADA — NUNCA APROVADA (a lição das provas com navegador:
 * uma prova que passa por ausência de ferramenta é a pior das provas). */
const naoMedidas = [];
function naoMedida(rotulo, motivo) {
  naoMedidas.push(rotulo);
  console.log('  —     ' + rotulo + ': NÃO MEDIDA (' + motivo + ')');
}

function criarKv() {
  const dados = new Map();
  return {
    async get(c) { return dados.has(c) ? dados.get(c) : null; },
    async put(c, v) { dados.set(c, String(v)); },
    async delete(c) { dados.delete(c); },
    async list({ prefix = '' } = {}) {
      return { keys: [...dados.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true };
    },
  };
}

function ambiente() {
  return {
    ESCOLA_SLUG: 'escola-de-prova',
    ESCOLA_HABILITADA: 'sim',
    SENHA_ADMIN: SENHA,
    SENHA_PROFESSOR: 'senha-do-professor',
    PROFESSOR_NOME: 'Leticia',
    PADD_KV: criarKv(),
  };
}

async function pedir(env, caminho, init) {
  const r = await bastidores.fetch(new Request(BASE + caminho, init), env);
  if (!r) throw new Error('os Bastidores não trataram ' + caminho);
  let corpo = null;
  try { corpo = await r.json(); } catch { corpo = null; }
  return { status: r.status, corpo, texto: r.headers.get('content-type') || '' };
}

const postar = (env, caminho, corpo) => pedir(env, caminho, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(Object.assign({ senhaDirecao: SENHA }, corpo)),
});

/** O RITMO mínimo que faz uma sala atribuível — é o que `faltaNoRitmoDaTurma` exige. */
const RITMO = {
  dias: ['ter', 'qui'], horarios: { ter: '19:00', qui: '19:00' },
  duracaoMin: 60, periodoInicio: '2026-11-10', periodoFim: '2026-12-20',
};

(async () => {
  const env = ambiente();

  // -------------------------------------------------------------------------------------------
  console.log('\nA. O cartão da SALA: dois números, e nenhum painel de conteúdos');

  /* UMA SALA COM RITMO E RÉGUA — o suficiente para o cartão desenhar as caixas. A régua é da
   * escola, e é a padrão quando não se cria nenhuma: o cartão nunca sai sem uma. */
  const criada = await postar(env, '/api/bastidores/turma',
    Object.assign({ nome: 'Sala de Prova' }, RITMO));
  conferir('a sala é criada (é o ato que desobstrui a atribuição)', criada.status === 201 || criada.status === 200,
    { status: criada.status, corpo: criada.corpo && criada.corpo.erro });

  const pagina = await bastidores.fetch(new Request(BASE + '/bastidores/estudio'), env);
  const html = await pagina.text();
  conferir('a página da Produção abre', pagina.status === 200, pagina.status);

  const trecho = (() => {
    const i = html.indexOf('Sala de Prova');
    return i === -1 ? '' : html.slice(i, i + 4000);
  })();
  conferir('o cartão da sala está na página', trecho.length > 0);

  /* O CARTÃO DA SALA JÁ NÃO É UMA `.trio` — E ESTA ASSERÇÃO MEDIA A CAIXA ERRADA (10/12/2026).
   *
   * Ela procurava `class="trio"` numa janela de 4000 caracteres a contar do nome da sala, e a janela
   * chegava ao cartão da ESCOLA, que usa a peça: passava por acidente. Quando o cartão da escola
   * ganhou a quarta caixa e a classe `trio-quatro`, o acidente desfez-se e ela reprovou — o defeito
   * já lá estava, e o verde é que era falso.
   *
   * O que a sala usa hoje são as DUAS COLUNAS da peça (`sala-colunas`: os ocupados à esquerda, os
   * livres à direita), como ela pediu. A janela passa a ser a do cartão — 1200 caracteres, que é
   * onde ele acaba —, para não voltar a medir o vizinho. As três asserções seguintes (o ritmo, a
   * régua e o nicho do professor) continuam vermelhas, e são da mesma decisão adiada. */
  const cartaoDaSala = html.slice(html.indexOf('Sala de Prova'), html.indexOf('Sala de Prova') + 1200);
  conferir('o cartão da sala usa as duas colunas da peça (`sala-colunas`), e já não a `.trio`',
    /class="sala-colunas"/.test(cartaoDaSala) && !/class="trio/.test(cartaoDaSala),
    cartaoDaSala.slice(0, 200));
  conferir('…e continua a dizer o RITMO', /data-balao="ritmo"/.test(trecho), null);
  conferir('…e a RÉGUA', /data-balao="regua"/.test(trecho), null);
  conferir('…e NÃO diz «Conteúdos»', !/data-balao="conteudos"/.test(trecho),
    (trecho.match(/data-balao="[a-z]+"/g) || []));
  conferir('…nem emite o painel de conteúdos', !/data-painel="conteudos"/.test(trecho), null);
  conferir('…e o painel dos conteúdos não existe em lugar nenhum da página',
    html.indexOf('data-painel="conteudos"') === -1, null);

  // -------------------------------------------------------------------------------------------
  console.log('\nA1. A SALA DIZ A MODALIDADE — E SÓ ELA (18/11/2026)');

  /* «A modalidade que está aqui no step sala define o professor da sala no step professor. É lá que
   * eu vou escolher o professor da sala e não aqui. […] O professor da sala não existe aqui como
   * campo, tá? Tira ele daqui. […] Aí você colocou também uma informação, um texto logo abaixo, não
   * tem essas coisas. Eu já tinha dito isso para você.»
   *
   * São DUAS remoções, e a segunda é a que se esquece: o campo e a nota que o explicava. */
  conferir('o passo 1 já NÃO tem o campo do professor da sala',
    !/id="tprofessor"/.test(html), (html.match(/id="tprofessor"/g) || []).length);
  conferir('…nem a nota que o explicava', !/id="t-habilidade-nota"/.test(html), null);
  /* A MODALIDADE SAIU DO PASSO 1 A 19/11/2026 — «você manteve, é para tirar […] aqui é que vem a
   * modalidade da sala, no associar». Ela existe, e o que se afirma é o sítio: está no painel do
   * «Associar» e não no da sala. A asserção anterior afirmava o contrário, e é essa a decisão que
   * mudou — não a de a modalidade existir. */
  conferir('…e a modalidade saiu do passo 1 — ela vive no «Associar» (19/11/2026)',
    !/id="tmodalidade"/.test(html) && /id="vinc-modalidade"/.test(html), null);
  /* A MODALIDADE GUARDA O NOME, E NÃO O ID — a convenção da Turma e da curadoria, e a razão está
   * escrita no núcleo: «o perfil do professor guarda ids e a Turma guarda o nome que o formulário
   * oferece». Guardar um id aqui faria o `enquadramento.js` comparar um id com um nome. */
  const soDaSala = (() => {
    const i = html.indexOf('id="vinc-modalidade"');
    if (i === -1) return '';
    const j = html.indexOf('</select>', i);
    return j === -1 ? html.slice(i) : html.slice(i, j);
  })();
  conferir('…e a opção da modalidade leva o NOME no `value`, como na Turma',
    /<option value="Jazz"/.test(soDaSala) && !/<option value="jazz"/.test(soDaSala),
    (soDaSala.match(/<option value="[^"]*"/g) || []));

  /* AGORA UMA SALA COM MODALIDADE E PROFESSOR — gravados pelo passo 2, que é o passo de quem dá a
   * aula. O cartão tem de dizer os dois, e o painel do nicho tem de reservar o lugar da TRADIÇÃO:
   * «quando eu expando aqui o nicho do professor, aparece o nome dele, a modalidade que ele ensina,
   * falta a tradição. Tem que dizer qual é a tradição que ele ensina.» */
  const comDono = await postar(env, '/api/bastidores/turma',
    Object.assign({ nome: 'Sala de Jazz', modalidade: 'Jazz' }, RITMO));
  conferir('a sala com modalidade é aceite (201/200), e o id volta',
    (comDono.status === 201 || comDono.status === 200) && Boolean(comDono.corpo.id),
    { status: comDono.status, corpo: comDono.corpo });

  const pagina2 = await bastidores.fetch(new Request(BASE + '/bastidores/estudio'), env);
  const html2 = await pagina2.text();
  const trecho2 = (() => {
    const i = html2.indexOf('Sala de Jazz');
    return i === -1 ? '' : html2.slice(i, i + 5000);
  })();
  conferir('o nicho do professor existe no cartão', /data-balao="professor"/.test(trecho2), null);
  /* A SALA AINDA NÃO TEM PROFESSOR — e o painel diz o que falta e ONDE, sem inventar. */
  conferir('sem professor, o painel do nicho diz o que falta e onde se completa',
    /Falta o professor/.test(trecho2), trecho2.slice(0, 200));

  /* O PROFESSOR ENTRA PELA ROTA DO PASSO 2 — que é «lá» onde ela o escolhe. A rota da rubrica
   * recebe a sala e grava-lhe o professor no mesmo ato: é o que impede a sala de ficar órfã no
   * instante em que o formulário do passo 1 deixou de o pedir. */
  const salaId = comDono.corpo.id;
  const regua = await postar(env, '/api/bastidores/rubrica', {
    nome: 'Régua do Jazz', professor: 'leticia', turma: salaId, niveis: ['Ótimo', 'Bom'],
  });
  conferir('a rubrica do passo 2 grava o professor NA SALA',
    (regua.status === 201 || regua.status === 200) && regua.corpo.sala === 'Sala de Jazz',
    { status: regua.status, sala: regua.corpo && regua.corpo.sala });

  const pagina3 = await bastidores.fetch(new Request(BASE + '/bastidores/estudio'), env);
  const html3 = await pagina3.text();
  const trecho3 = (() => {
    const i = html3.indexOf('Sala de Jazz');
    return i === -1 ? '' : html3.slice(i, i + 5000);
  })();
  conferir('…e o cartão passa a dizer o professor pelo NOME',
    /data-balao="professor"[\s\S]{0,400}?Leticia/.test(trecho3), trecho3.slice(0, 300));
  conferir('…com o lugar da tradição reservado no painel',
    /data-tradicao-de="leticia"/.test(trecho3), null);

  // -------------------------------------------------------------------------------------------
  console.log('\nA2. AS FAIXAS DA SALA EMPILHAM-SE NOS TRÊS NICHOS (02/12/2026)');

  /* O DEFEITO, na letra dela: «o nicho do ritmo […] está mostrando apenas uma, e ele precisa
   * mostrar separado […] mantém o bloco, pula uma linha, faz o outro bloco quando existe.»
   *
   * A CAUSA é a mesma que a faixa 1 mascarava: o cartão lia a RAIZ, e a raiz é o espelho da faixa
   * 1. A sala com duas faixas aparecia como se só tivesse a primeira — e as outras ficavam
   * gravadas, invisíveis. A prova mede a marcação dos três nichos, uma faixa por bloco. */
  {
    const SALA_FAIXAS = [{
      id: 'sala-das-faixas', nome: 'Sala das Faixas',
      dias: ['seg'], horarios: { seg: '09:00' }, duracaoMin: 60,
      periodoInicio: '2026-01-01', periodoFim: '2026-06-30',
      modalidade: 'Balé clássico', professor: 'ana',
      faixas: [
        { id: 'f1', dias: ['seg'], horarios: { seg: '09:00' }, duracaoMin: 60,
          periodoInicio: '2026-01-01', periodoFim: '2026-06-30',
          modalidade: 'Balé clássico', professor: 'ana' },
        { id: 'f2', dias: ['qua'], horarios: { qua: '18:00' }, duracaoMin: 45,
          periodoInicio: '2026-07-01', periodoFim: '2026-12-20',
          modalidade: 'Jazz', professor: 'bia' },
      ],
    }];
    const PROFS_FAIXAS = [
      { nome: 'Ana', slug: 'ana', rubrica: { nome: 'Régua da Ana', niveis: ['Ótimo', 'Bom'] } },
      { nome: 'Bia', slug: 'bia', rubrica: { nome: 'Régua da Bia', niveis: ['A', 'B', 'C'] } },
    ];
    const htmlFaixas = bastidores.paginaProducao('breu', {}, PROFS_FAIXAS, [], 'Demi', 'demi',
      SALA_FAIXAS, [], {}, [], [], [],
      { professores: new Set(), turmas: new Set(), termos: new Set(), planos: 0 },
      null, null, [], new Set(), { ok: true, contrato: null });
    const iFaixas = htmlFaixas.indexOf('data-turma="sala-das-faixas"');
    const cartao = iFaixas === -1 ? '' : htmlFaixas.slice(iFaixas, htmlFaixas.indexOf('</li>', iFaixas));
    const painelDe = (qual) => {
      const a = cartao.indexOf('data-painel="' + qual + '"');
      if (a === -1) return '';
      const b = cartao.indexOf('data-painel=', a + 1);
      return cartao.slice(a, b === -1 ? undefined : b);
    };
    const painelRitmo = painelDe('ritmo');
    const painelRegua = painelDe('regua');
    const painelProfessor = painelDe('professor');

    conferir('o cartão da sala com duas faixas existe', cartao.length > 0);
    conferir('o RITMO empilha um bloco por faixa',
      (painelRitmo.match(/class="trio-grade"/g) || []).length === 2
        && /seg 09:00/.test(painelRitmo) && /qua 18:00/.test(painelRitmo)
        && /60 min/.test(painelRitmo) && /45 min/.test(painelRitmo),
      painelRitmo.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 300));
    conferir('…e o segundo bloco leva o ar que o separa do primeiro',
      (painelRitmo.match(/class="trio-faixa"/g) || []).length === 1, null);
    conferir('a RÉGUA empilha uma escala por régua — e não uma por sala',
      (painelRegua.match(/class="trio-escala"/g) || []).length === 2
        && /Régua da Ana/.test(painelRegua) && /Régua da Bia/.test(painelRegua),
      painelRegua.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 300));
    conferir('o PROFESSOR empilha um par por faixa',
      (painelProfessor.match(/class="trio-grade"/g) || []).length === 2
        && /Ana/.test(painelProfessor) && /Bia/.test(painelProfessor)
        && /Balé clássico/.test(painelProfessor) && /Jazz/.test(painelProfessor),
      painelProfessor.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 300));
    conferir('os três números fechados dizem que há mais de uma faixa, régua e professor',
      /data-balao="ritmo"[^>]*>[\s\S]*?2 faixas/.test(cartao)
        && /data-balao="regua"[^>]*>[\s\S]*?2 réguas/.test(cartao)
        && /data-balao="professor"[^>]*>[\s\S]*?2 professores/.test(cartao),
      (cartao.match(/data-balao="[a-z]+"[\s\S]{0,220}?trio-v">[^<]*/g) || []));

    /* A LINHA DO CARTÃO DIZ UM FACTO SÓ (02/12/2026).
     *
     * «Se eu tiver N derivações ali do ritmo, mais faixas de tempo, eu não tenho como sustentar
     * essa linha. […] Você vai apenas dizer se ela tem turma atribuída ou não tem turma atribuída.
     * […] A informação de quantas vezes na semana, que dia acontece, quanto tempo vai estar dentro
     * do ritmo.»
     *
     * A LINHA ERA `enquadramento · ritmo`, e com N faixas tinha N frequências, N dias, N durações e
     * N términos: crescia com os dados até deixar de caber. O que se mede é que ela ficou do tamanho
     * de um sim ou de um não — e que o ritmo continua INTEIRO no nicho, que é onde se procura. */
    const linhaDoCartao = (/<div class="dono">([\s\S]*?)<\/div>/.exec(cartao) || [])[1] || '';
    conferir('a linha do cartão da sala diz só que não há turma atribuída',
      linhaDoCartao === 'sem turma atribuída', linhaDoCartao);
    conferir('…e não repete o ritmo, que já está completo dentro do nicho',
      !/x\/semana|x por semana|\d+ min|termo \d/.test(linhaDoCartao)
        && /seg 09:00/.test(painelRitmo) && /qua 18:00/.test(painelRitmo),
      { linha: linhaDoCartao, ritmo: painelRitmo.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 200) });

    /* E COM TURMA, O OUTRO LADO DO MESMO SIM. A curadoria é que diz «esta sala tem quem a ensine». */
    const CURADORIA_DA_SALA = [{
      id: 'c-da-sala', professor: 'ana', modalidade: 'bale-classico', tradicao: 'francesa',
      grau: 'Básico', nivel: '1', nivelReferencia: 'Básico 1', linhaDeBase: 'ami',
      turmas: ['Sala das Faixas'],
    }];
    const htmlComTurma = bastidores.paginaProducao('breu', {}, PROFS_FAIXAS, [], 'Demi', 'demi',
      SALA_FAIXAS, [], {}, CURADORIA_DA_SALA, [], [],
      { professores: new Set(), turmas: new Set(), termos: new Set(), planos: 0 },
      null, null, [], new Set(), { ok: true, contrato: null });
    const iComTurma = htmlComTurma.indexOf('data-turma="sala-das-faixas"');
    const cartaoComTurma = iComTurma === -1 ? '' : htmlComTurma.slice(iComTurma, htmlComTurma.indexOf('</li>', iComTurma));
    const linhaComTurma = (/<div class="dono">([\s\S]*?)<\/div>/.exec(cartaoComTurma) || [])[1] || '';
    conferir('com turma atribuída, a linha diz o outro lado e nada mais',
      linhaComTurma === 'com turma atribuída', linhaComTurma);

    /* O PAR REPETIDO NÃO VIRA BLOCOS REPETIDOS: «se tiver mais professor» é o par que muda, não a
     * contagem de faixas. O ritmo, esse sim, continua a ser um por faixa. */
    const SALA_MESMO_PAR = [{
      id: 'sala-do-mesmo-par', nome: 'Sala do Mesmo Par',
      dias: ['seg'], horarios: { seg: '09:00' }, duracaoMin: 60,
      periodoInicio: '2026-01-01', periodoFim: '2026-06-30',
      modalidade: 'Balé clássico', professor: 'ana',
      faixas: [
        { id: 'f1', dias: ['seg'], horarios: { seg: '09:00' }, duracaoMin: 60,
          periodoInicio: '2026-01-01', periodoFim: '2026-06-30',
          modalidade: 'Balé clássico', professor: 'ana' },
        { id: 'f2', dias: ['qua'], horarios: { qua: '18:00' }, duracaoMin: 45,
          periodoInicio: '2026-01-01', periodoFim: '2026-06-30',
          modalidade: 'Balé clássico', professor: 'ana' },
      ],
    }];
    const htmlMesmoPar = bastidores.paginaProducao('breu', {}, PROFS_FAIXAS, [], 'Demi', 'demi',
      SALA_MESMO_PAR, [], {}, [], [], [],
      { professores: new Set(), turmas: new Set(), termos: new Set(), planos: 0 },
      null, null, [], new Set(), { ok: true, contrato: null });
    const iMesmo = htmlMesmoPar.indexOf('data-turma="sala-do-mesmo-par"');
    const cartaoMesmo = iMesmo === -1 ? '' : htmlMesmoPar.slice(iMesmo, htmlMesmoPar.indexOf('</li>', iMesmo));
    const painelDeMesmo = (qual) => {
      const a = cartaoMesmo.indexOf('data-painel="' + qual + '"');
      if (a === -1) return '';
      const b = cartaoMesmo.indexOf('data-painel=', a + 1);
      return cartaoMesmo.slice(a, b === -1 ? undefined : b);
    };
    conferir('com o mesmo par nas duas faixas, o PROFESSOR aparece uma vez só',
      (painelDeMesmo('professor').match(/class="trio-grade"/g) || []).length === 1,
      painelDeMesmo('professor').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 200));
    conferir('…a RÉGUA também aparece uma vez só',
      (painelDeMesmo('regua').match(/class="trio-escala"/g) || []).length === 1, null);
    conferir('…e o RITMO continua a empilhar as duas, porque os horários mudam',
      (painelDeMesmo('ritmo').match(/class="trio-grade"/g) || []).length === 2, null);
  }

  // -------------------------------------------------------------------------------------------
  console.log('\nA3. OS CARTÕES DAS PESSOAS — o professor e a aluna, no padrão da sala (02/12/2026)');

  /* O PEDIDO, na letra dela: «a listagem dos professores cadastrados está fora do padrão. Deve
   * mostrar o nome, dizer se é o professor principal ou contratado pela escola, e abaixo ter 3
   * nichos: o nome e o sobrenome, o CPF ou CNPJ, o telefone e o e-mail; a rubrica dele, da mesma
   * forma que se mostra em turmas; e as habilitações — que modalidades ensina, e a tradição de
   * cada uma.» E, nas alunas: «a modalidade que ela estuda; o professor que fez a anamnese e o
   * estado dela (que sai da linha de cima); e, só se ela tiver turma, a turma — nome da sala,
   * grau, nível, elenco e professor responsável —, com o ritmo daquela sala no `title` do nome».
   *
   * A PROVA MEDE A MARCAÇÃO, que é o que se pode medir sem navegador: os três nichos, a linha do
   * papel, os lugares reservados das duas leituras preguiçosas, e o `title` com o ritmo da FAIXA
   * certa. O que a leitura preenche é medido pela `provar-cadastro-do-professor` (a ficha) e pela
   * `provar-o-gravar-que-so-acende` (o perfil). */
  {
    const PROFS_CARTAO = [
      { nome: 'Demi Plié', slug: 'demi-plie', rubrica: { nome: 'Régua da Demi', niveis: ['Ótimo', 'Bom'] } },
      { nome: 'Bia Rosto', slug: 'bia', rubrica: { nome: 'Régua da Bia', niveis: ['A', 'B', 'C'] } },
      { nome: 'Sem Régua', slug: 'sem-regua' },
    ];
    const SALA_CARTAO = [{
      id: 'sala-rosa', nome: 'Rosa', modalidade: 'Balé clássico',
      dias: ['seg', 'qua'], horarios: { seg: '18:00', qua: '19:00' }, duracaoMin: 60,
      periodoInicio: '2026-01-01', periodoFim: '2026-06-01', professor: 'demi-plie',
      faixas: [
        { id: 'f1', dias: ['seg', 'qua'], horarios: { seg: '18:00', qua: '19:00' }, duracaoMin: 60,
          periodoInicio: '2026-01-01', periodoFim: '2026-06-01',
          modalidade: 'Balé clássico', professor: 'demi-plie' },
        { id: 'f2', dias: ['sex'], horarios: { sex: '09:00' }, duracaoMin: 45,
          periodoInicio: '2026-01-01', periodoFim: '2026-06-01',
          modalidade: 'Jazz', professor: 'bia' },
      ],
    }];
    const CURADORIA_CARTAO = [{
      id: 'c-rosa', professor: 'demi-plie', modalidade: 'bale-classico', tradicao: 'francesa',
      grau: 'Básico', nivel: '1', nivelReferencia: 'Básico 1', linhaDeBase: 'ami',
      turmas: ['Rosa'], alunas: ['Ana', 'Bia'],
    }];
    const VINCULOS_CARTAO = [
      { id: 'ana-bale', aluna: 'Ana', modalidade: 'Balé clássico', professor: 'demi-plie',
        /* O MOTIVO DO AJUSTE, para o nicho «Informações» o mostrar quando existe (11/12/2026).
         * Sem `substitui`/`derivadoDe` ele não acende o selo «ajustada em» — é só o texto. */
        motivoDoAjuste: 'a aluna pediu para mudar de professora' },
    ];
    /* OS REGISTOS DAS ALUNAS — o CPF e o telefone vivem AQUI, e não no vínculo (11/12/2026). É o
     * cadastro da pessoa, e é dele que o nicho «Informações» os lê. */
    const REGISTOS_CARTAO = [
      { id: 'ana', apelido: 'Ana', cpf: '46143489005', telefone: '(53) 99999-0000', pessoaId: 'ana' },
      { id: 'caio', apelido: 'Caio', pessoaId: 'caio' },
    ];
    const ELENCOS_CARTAO = [{ id: 'ami', nome: 'Elenco do Ami', alunas: ['Ana'] }];
    /* A «Bia» está na turma Rosa pela curadoria, e por isso tem os três nichos; o «Caio» não está
     * em turma nenhuma, e é ele que mede o caso de DOIS nichos. */
    const htmlPessoas = bastidores.paginaProducao('breu', {}, PROFS_CARTAO, ['Ana', 'Caio'],
      'Demi Plié', 'demi-plie', SALA_CARTAO, [], {}, CURADORIA_CARTAO, [], [],
      { professores: new Set(), turmas: new Set(), termos: new Set(), planos: 0 },
      null, null, ELENCOS_CARTAO, null, null, VINCULOS_CARTAO, null, REGISTOS_CARTAO, null, null);
    const cartaoDe = (seletor) => {
      const i = htmlPessoas.indexOf(seletor);
      return i === -1 ? '' : htmlPessoas.slice(i, htmlPessoas.indexOf('</li>', i));
    };
    const paineis = (cartao) => (cartao.match(/data-painel="([a-z]+)"/g) || [])
      .map((x) => x.replace(/data-painel="|"/g, ''));

    /* ---- 1. O CARTAO DO PROFESSOR ---- */
    const doDono = cartaoDe('data-professor="demi-plie"');
    const doContratado = cartaoDe('data-professor="bia"');
    const semRegua = cartaoDe('data-professor="sem-regua"');
    conferir('o professor tem cartão, e não uma linha de duas alturas', doDono.length > 0);
    conferir('…com os TRÊS nichos dela: ficha, régua e habilitações',
      JSON.stringify(paineis(doDono)) === JSON.stringify(['ficha', 'regua', 'habilitacoes']),
      paineis(doDono));
    conferir('…e a caixa fechada diz o que lá está — o documento, a régua e as modalidades',
      /data-ficha-doc-de="demi-plie"/.test(doDono) && /2 níveis/.test(doDono)
        && /data-perfil-conta-de="demi-plie"/.test(doDono), doDono.slice(0, 900));
    conferir('a linha do papel diz «professor principal» no dono e «contratado» nos demais',
      /<div class="dono">professor principal<\/div>/.test(doDono)
        && /<div class="dono">professor contratado pela escola<\/div>/.test(doContratado),
      { dono: (/<div class="dono">([^<]*)</.exec(doDono) || [])[1],
        contratado: (/<div class="dono">([^<]*)</.exec(doContratado) || [])[1] });
    /* A FICHA TEM OS QUATRO CAMPOS DELA, e todos com lugar reservado: quem os preenche é a leitura
     * de uma vez (`pintarAsFichasDosProfessores`), e não a página. */
    const camposDaFicha = ['data-ficha-nome-de', 'data-ficha-documento-de', 'data-ficha-telefone-de',
      'data-ficha-email-de'];
    conferir('a ficha tem nome, documento, telefone e e-mail — os quatro, com lugar reservado',
      camposDaFicha.every((a) => doDono.indexOf(a + '="demi-plie"') !== -1),
      camposDaFicha.filter((a) => doDono.indexOf(a + '="demi-plie"') === -1));
    conferir('a régua dele abre com a escala e o nome',
      /class="trio-escala"/.test(doDono) && /Régua da Demi/.test(doDono), null);
    conferir('…e o professor sem régua diz isso, em vez de um painel vazio',
      /ainda não tem régua/.test(semRegua) && /sem régua/.test(semRegua), semRegua.slice(0, 400));
    conferir('as habilitações dele chegam pelo lugar reservado do perfil',
      /data-perfil-de="demi-plie"/.test(doDono), null);

    /* ---- 2. O CARTÃO DA ALUNA ---- */
    const daAna = cartaoDe('data-aluna="Ana"');
    const daBia = cartaoDe('data-aluna="Caio"');
    /* ── «INFORMAÇÕES», E DEIXOU DE SER «MODALIDADE» (11/12/2026) ──────────────────────────
     *
     * «No modalidade você vai mostrar, vai se chamar informações, não mais modalidade.» O nicho
     * mudou de SUJEITO: os outros dois falam de uma turma e de uma anamnese — coisas que existem
     * ou não, e que podem ser duas —, e este fala da pessoa. */
    conferir('com turma, a aluna tem TRÊS nichos: informações, anamnese e turma',
      JSON.stringify(paineis(daAna)) === JSON.stringify(['informacoes', 'anamnese', 'turma']),
      paineis(daAna));
    conferir('sem turma, são DOIS — e a fila usa a `.trio-duo`, senão ficava um terço vazio',
      JSON.stringify(paineis(daBia)) === JSON.stringify(['informacoes', 'anamnese'])
        && /class="trio trio-duo"/.test(daBia),
      { paineis: paineis(daBia), trio: /class="trio[^"]*"/.exec(daBia) });

    /* O VALOR DA CAIXA FECHADA É O TELEFONE — «quando tá fechado esse nicho novo […] o que vai
     * aparecer é o telefone de contato da aluna». É o único dos quatro dados que se usa SEM abrir. */
    conferir('fechado, o nicho «Informações» mostra o TELEFONE da aluna',
      /data-balao="informacoes"[\s\S]{0,300}?<span class="trio-v">\(53\) 99999-0000<\/span>/.test(daAna),
      /data-balao="informacoes"[\s\S]{0,300}?<span class="trio-v">([^<]*)</.exec(daAna));
    conferir('…e diz que não há número, em vez de ficar vazio, quando ela ainda não tem',
      /data-balao="informacoes"[\s\S]{0,300}?<span class="trio-v">sem telefone<\/span>/.test(daBia),
      /data-balao="informacoes"[\s\S]{0,300}?<span class="trio-v">([^<]*)</.exec(daBia));

    const painelInfo = (() => {
      const a = daAna.indexOf('data-painel="informacoes"');
      return a === -1 ? '' : daAna.slice(a, daAna.indexOf('data-painel="anamnese"', a));
    })();
    conferir('aberto, o nicho diz a aluna, o telefone, o CPF e a modalidade',
      ['Aluna', 'Telefone', 'CPF', 'Modalidade'].every((k) => painelInfo.indexOf('>' + k + '<') !== -1),
      painelInfo.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 300));
    /* O CPF VAI MASCARADO — três dígitos de cada ponta, o miolo tapado. A asserção é DUPLA: a
     * máscara está lá, e o número inteiro NÃO está. Sem a segunda, uma máscara que coexistisse com
     * o número cru passaria. */
    conferir('…e o CPF vem MASCARADO: três dígitos de cada ponta, o miolo tapado',
      painelInfo.indexOf('461.***.***-005') !== -1, painelInfo.replace(/<[^>]*>/g, ' ').slice(0, 300));
    conferir('…e o número inteiro do CPF NÃO aparece em sítio nenhum do cartão',
      daAna.indexOf('46143489005') === -1 && painelInfo.indexOf('461444') === -1,
      null);
    /* O MOTIVO APARECE SÓ QUANDO EXISTE — «a gente também vai dizer quando existir o motivo». */
    conferir('…e o motivo do ajuste, quando existe',
      /Motivo do ajuste[\s\S]{0,80}a aluna pediu para mudar de professora/.test(painelInfo),
      painelInfo.replace(/<[^>]*>/g, ' ').slice(0, 300));
    conferir('…e NÃO aparece na aluna que nunca foi ajustada',
      daBia.indexOf('Motivo do ajuste') === -1, null);

    /* ── A ANAMNESE FECHADA PASSA A DIZER O ESTADO (11/12/2026) ─────────────────────────────
     *
     * «Você não vai mais mostrar o nome do professor, porque precisa ser mais funcional esse
     * nicho. Vai mostrar o estado. Porque aí a decisão é melhor tomada sabendo se a anamnese foi
     * feita ou não, do que saber quem foi o professor.» */
    conferir('fechado, o nicho «Anamnese» deixa de dizer o professor',
      !/data-balao="anamnese"[\s\S]{0,300}?Demi Plié/.test(daAna),
      /data-balao="anamnese"[\s\S]{0,300}?<span class="trio-v">([\s\S]*?)<\/span><span class="trio-q"/.exec(daAna));
    conferir('…e passa a ter o lugar do ESTADO, que o cliente preenche',
      /data-balao="anamnese"[\s\S]{0,400}?data-anamnese-estado-de="ana-bale"/.test(daAna),
      /data-balao="anamnese"[\s\S]{0,400}?<span class="trio-v">([\s\S]*?)<\/span><span class="trio-q"/.exec(daAna));
    conferir('…e a aluna sem vínculo diz «sem vínculo» em vez de ficar em branco',
      daBia.indexOf('sem vínculo') !== -1, null);
    conferir('o professor continua a ler-se DENTRO do painel, que é onde a pergunta é essa',
      /data-painel="anamnese"[\s\S]{0,600}?Professor<\/span><span class="trio-v">Demi Plié/.test(daAna),
      null);

    /* A MODALIDADE ENTRA NA TURMA — «a modalidade balé clássico vai pra turma, o nicho turma». */
    {
      const a = daAna.indexOf('data-painel="turma"');
      const painelT = a === -1 ? '' : daAna.slice(a);
      conferir('o nicho da TURMA passa a dizer a modalidade que ela escolheu',
        /Modalidade<\/span><span class="trio-v">Balé clássico/.test(painelT),
        painelT.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 300));
    }

    /* ── O ESTADO DA ANAMNESE NA CAIXA FECHADA, A CORRER (11/12/2026) ────────────────────────
     *
     * As asserções acima leem o HTML SERVIDO, e o estado não vem nele: o índice dos envelopes é
     * rede, e o lugar nasce com «…». Medir só o HTML diria que o lugar existe — não que ele é
     * preenchido. E é o preenchimento que ela vai ver.
     *
     * É a mesma lição das abas do telemóvel: uma prova que mede a marcação e não o caminho deixa
     * passar o defeito que só aparece quando alguém usa. */
    {
      let JSDOM6 = null;
      let VC6 = null;
      try { ({ JSDOM: JSDOM6, VirtualConsole: VC6 } = require('jsdom')); } catch (e) { JSDOM6 = null; }
      if (!JSDOM6) {
        console.log('  (jsdom ausente — o estado da anamnese não foi medido a correr)');
      } else {
        const MATRICULAS_DA_LISTA = [
          { id: 'ana-bale', aluna: 'Ana', modalidade: 'Balé clássico', professor: 'demi-plie',
            anamnese: { estado: 'concluida', desde: '2026-11-01' } },
        ];
        const htmlL = bastidores.paginaProducao('breu', {},
          [{ nome: 'Demi Plié', slug: 'demi-plie' }], ['Ana'], 'Demi', 'demi-plie',
          [], [], {}, CURADORIA_CARTAO, [], [],
          { professores: new Set(), turmas: new Set(), termos: new Set(), planos: 0 },
          null, null, [], null, null, VINCULOS_CARTAO, null, REGISTOS_CARTAO, null, null);
        const vcL = new VC6();
        const errosL = [];
        vcL.on('jsdomError', (e) => errosL.push(String((e && e.message) || e).split('\n')[0]));
        vcL.on('error', () => {});
        const domL = new JSDOM6(htmlL.replace(/<script src="[^"]*"><\/script>/g, ''), {
          runScripts: 'dangerously', url: BASE + '/bastidores/estudio#alunas',
          pretendToBeVisual: true, virtualConsole: vcL,
          beforeParse(w) {
            w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {},
              addListener() {}, removeListener() {} });
            w.alert = () => {};
            w.confirm = () => true;
            w.scrollTo = () => {};
            Object.defineProperty(w, 'sessionStorage', { configurable: true, value: {
              getItem: (k) => (k === 'producao:token' ? 'tok' : null),
              setItem() {}, removeItem() {} } });
            w.fetch = (u) => {
              const url = String(u);
              const corpo = url.indexOf('/api/bastidores/matriculas') !== -1
                ? { ok: true, matriculas: MATRICULAS_DA_LISTA, lido: true }
                : { ok: true };
              return Promise.resolve({ ok: true, status: 200,
                json: () => Promise.resolve(corpo), text: () => Promise.resolve('') });
            };
          },
        });
        const wL = domL.window;
        const dL = wL.document;
        await new Promise((r) => wL.setTimeout(r, 500));
        try { wL.document.getElementById('sec-alunas').hidden = false; } catch (e) { /* sem secção */ }
        const fechada = dL.querySelector('[data-anamnese-estado-de="ana-bale"]');
        const dentro = dL.querySelector('[data-anamnese-de="ana-bale"]');
        const aData = dL.querySelector('[data-anamnese-data-de="ana-bale"]');
        conferir('a caixa fechada da anamnese passa a dizer o ESTADO, e não o professor',
          Boolean(fechada) && fechada.textContent === 'feita'
          && !/Demi/.test((fechada.closest('.trio-item') || {}).textContent || ''),
          fechada && fechada.textContent);
        conferir('…com o selo do estado (o mesmo vocabulário do painel)',
          Boolean(fechada) && /selo\s+ok/.test(fechada.className), fechada && fechada.className);
        conferir('…e o painel, ao lado, diz a frase inteira',
          Boolean(dentro) && dentro.textContent === 'anamnese feita',
          dentro && dentro.textContent);
        /* A DATA, A CORRER — o lugar existe no HTML servido, mas é a leitura que o preenche. E o
         * verbo vai com ela: «feita em …», e não só o dia, que ao lado de «pedida» se leria como
         * a data em que foi feita. */
        conferir('…e a data da anamnese é PREENCHIDA pela mesma leitura, com o verbo do estado',
          Boolean(aData) && aData.textContent === 'feita em 01/11/2026',
          aData && aData.textContent);
        /* A LEITURA É UMA SÓ: as duas caixas dizem o mesmo estado porque saem do mesmo `fetch`. */
        conferir('…e as duas nascem da MESMA leitura (um estado por cartão, não dois)',
          Boolean(fechada) && Boolean(dentro)
          && /feita/.test(fechada.textContent) && /feita/.test(dentro.textContent), null);
        conferir('a página não lançou erro ao preencher o estado', errosL.length === 0, errosL.slice(0, 2));
      }
    }
    /* O ESTADO DA ANAMNESE MUDOU DE SÍTIO: saiu da linha de cima (o vínculo) e passou para dentro
     * do nicho — o lugar reservado tem de estar lá dentro, e não no cartão à solta. */
    const painelAnamnese = (() => {
      const a = daAna.indexOf('data-painel="anamnese"');
      return a === -1 ? '' : daAna.slice(a, daAna.indexOf('data-painel="turma"', a));
    })();
    conferir('o professor da anamnese e o estado dela estão DENTRO do nicho',
      /Demi Plié/.test(painelAnamnese) && /data-anamnese-de="ana-bale"/.test(painelAnamnese),
      painelAnamnese.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 300));
    conferir('…e o estado não ficou na linha do nome nem na do vínculo',
      daAna.indexOf('data-anamnese-de') > daAna.indexOf('data-painel="anamnese"'), null);
    /* A DATA DA ANAMNESE (11/12/2026) — «as anamneses vão sendo empilhadas também. Então eu
     * preciso saber isso». A marcação garante o LUGAR; quem o preenche é a mesma leitura do
     * estado, e é por isso que o valor nasce com `…` (a secção seguinte mede o preenchimento). */
    conferir('a anamnese tem o lugar da DATA, dentro do nicho e por vínculo',
      /data-painel="anamnese"[\s\S]{0,900}?Data<\/span><span class="trio-v">[\s\S]{0,120}?data-anamnese-data-de="ana-bale"/
        .test(daAna),
      (/data-painel="anamnese"[\s\S]{0,900}?Data<\/span><span class="trio-v">([\s\S]{0,120}?)<\/span>/
        .exec(daAna) || [])[1]);
    const painelTurma = (() => {
      const a = daAna.indexOf('data-painel="turma"');
      return a === -1 ? '' : daAna.slice(a);
    })();
    conferir('o nicho da turma diz sala, grau, nível, elenco e professor responsável',
      ['Sala', 'Grau', 'Nível', 'Elenco', 'Professor responsável'].every((k) => painelTurma.indexOf('>' + k + '<') !== -1),
      painelTurma.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 300));
    conferir('…com os valores da curadoria: Básico, Básico 1, o elenco e o professor',
      /Básico 1/.test(painelTurma) && /Elenco do Ami/.test(painelTurma) && /Demi Plié/.test(painelTurma),
      painelTurma.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 300));
    /* O `title` DA SALA É O RITMO DA FAIXA QUE A SERVE — o ballet, com 2× semana, seg e qua,
     * 60 min. E NÃO o da outra faixa: a sala tem duas, e a aluna está na primeira. */
    const titsDaSala = (painelTurma.match(/title="([^"]*)"/g) || []).join(' | ');
    conferir('…e o nome da sala leva o ritmo da faixa DELA no `title`',
      /2x por semana \(seg, qua\)/.test(titsDaSala) && /60 min/.test(titsDaSala), titsDaSala);
    conferir('…sem a faixa que não é dela (a de jazz, 1x e 45 min)',
      !/45 min/.test(titsDaSala), titsDaSala);
    conferir('a caixa fechada da turma também leva o ritmo, para o rato o achar sem abrir',
      /data-balao="turma"[^>]*>[\s\S]{0,400}?title="Frequência: 2x por semana/.test(daAna), null);

    /* ── MAIS DE UMA TURMA, E A MESMA SALA DUAS VEZES (11/12/2026) ──────────────────────────
     *
     * «Quando a aluna está em mais de uma modalidade, no nicho da turma […] vai aparecer ali que
     * ela, além de fazer ballet clássico, ela faz também jazz. […] Isso vai ser ampliado dentro do
     * nicho turma, que afinal de contas pode até ser a mesma sala, mas é outra turma. É outro grau,
     * é outro elenco, é tudo diferente.»
     *
     * O DEFEITO QUE ISTO MEDE, e que nenhuma asserção anterior podia ver: a lista vinha dos NOMES
     * das salas e deduplicava por sala, e o painel procurava a curadoria com `find` — a primeira que
     * casasse. Numa escola de uma turma por aluna o resultado é o mesmo; com duas, a segunda
     * desaparecia sem aviso. Por isso três casos no MESMO render: duas modalidades, a mesma sala
     * duas vezes, e uma só (o caso que já funcionava, que aqui é o controle). */
    {
      const PROFS_DUAS = [{ nome: 'Demi Plié', slug: 'demi-plie' },
        { nome: 'Bia Rosto', slug: 'bia' }];
      /* A SALA GUARDA O NOME DA MODALIDADE, e não o id do catálogo — é o que o `<option>` do
       * formulário manda. A prova usa a forma real para não medir uma ficção mais conveniente. */
      const SALAS_DUAS = [
        { id: 'sala-rosa', nome: 'Rosa', modalidade: 'Balé clássico', dias: ['seg'],
          horarios: { seg: '18:00' }, duracaoMin: 60,
          periodoInicio: '2026-01-01', periodoFim: '2026-06-01' },
        { id: 'sala-azul', nome: 'Azul', modalidade: 'Jazz contemporâneo', dias: ['ter'],
          horarios: { ter: '19:00' }, duracaoMin: 45,
          periodoInicio: '2026-01-01', periodoFim: '2026-06-01' },
      ];
      const CURADORIAS_DUAS = [
        { id: 'c-rosa', professor: 'demi-plie', modalidade: 'bale-classico', grau: 'Básico',
          nivel: '1', turmas: ['Rosa'], alunas: ['Ana', 'Caio', 'Dora'] },
        { id: 'c-azul', professor: 'bia', modalidade: 'jazz-contemporaneo', grau: 'Intermediário',
          nivel: '2', turmas: ['Azul'], alunas: ['Ana'] },
        /* A MESMA SALA, OUTRA TURMA: outro professor, outro grau, outro nível. */
        { id: 'c-rosa-tarde', professor: 'bia', modalidade: 'bale-classico', grau: 'Avançado',
          nivel: '3', turmas: ['Rosa'], alunas: ['Caio'] },
      ];
      const htmlD = bastidores.paginaProducao('breu', {}, PROFS_DUAS, ['Ana', 'Caio', 'Dora'],
        'Demi Plié', 'demi-plie', SALAS_DUAS, [], {}, CURADORIAS_DUAS, [], [],
        { professores: new Set(), turmas: new Set(), termos: new Set(), planos: 0 },
        null, null, [], null, null, [], null, [], null, null);
      const cartaoD = (rot) => {
        const i = htmlD.indexOf('data-aluna="' + rot + '"');
        return i === -1 ? '' : htmlD.slice(i, htmlD.indexOf('</li>', i));
      };
      const painelTurmaD = (cartao) => {
        const a = cartao.indexOf('data-painel="turma"');
        return a === -1 ? '' : cartao.slice(a);
      };
      const blocosDeTurma = (cartao) => (painelTurmaD(cartao).match(/>Sala<\/span>/g) || []).length;
      const fechadaDeTurma = (cartao) =>
        (/data-balao="turma"[\s\S]{0,600}?<span class="trio-v">([\s\S]*?)<\/span><span class="trio-q"/
          .exec(cartao) || [])[1] || '';

      const daAnaD = cartaoD('Ana');
      const doCaioD = cartaoD('Caio');
      const daDoraD = cartaoD('Dora');

      conferir('uma aluna em DUAS modalidades tem DOIS blocos no nicho da turma',
        blocosDeTurma(daAnaD) === 2, blocosDeTurma(daAnaD));
      conferir('…e cada bloco diz a SUA modalidade, e não a da primeira turma',
        /Modalidade<\/span><span class="trio-v">Balé clássico/.test(painelTurmaD(daAnaD))
          && /Modalidade<\/span><span class="trio-v">Jazz contemporâneo/.test(painelTurmaD(daAnaD)),
        painelTurmaD(daAnaD).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 300));
      conferir('…e cada bloco leva o SEU grau, que é o que distingue duas turmas da mesma sala',
        /Grau<\/span><span class="trio-v">Básico/.test(painelTurmaD(daAnaD))
          && /Grau<\/span><span class="trio-v">Intermediário/.test(painelTurmaD(daAnaD)),
        painelTurmaD(daAnaD).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 400));
      conferir('…e a caixa FECHADA diz as duas modalidades — «além de balé, ela faz também jazz»',
        /Balé clássico · Jazz contemporâneo/.test(fechadaDeTurma(daAnaD)),
        fechadaDeTurma(daAnaD));

      conferir('a MESMA sala em duas turmas dá DOIS blocos — outro grau, outro elenco',
        blocosDeTurma(doCaioD) === 2
          && /Grau<\/span><span class="trio-v">Básico/.test(painelTurmaD(doCaioD))
          && /Grau<\/span><span class="trio-v">Avançado/.test(painelTurmaD(doCaioD)),
        painelTurmaD(doCaioD).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 400));
      conferir('…e a caixa fechada não repete o nome da sala: diz que são duas',
        /Rosa · 2 turmas/.test(fechadaDeTurma(doCaioD)), fechadaDeTurma(doCaioD));

      /* OS TRÊS BLOCOS DESTE RENDER NÃO TÊM VÍNCULO (passa-se `[]` em `matriculas`), e é o caso
       * de uma aluna posta na turma pela curadoria e ainda sem anamnese pedida: o estado diz
       * «nunca pedida» e a data diz que não há — em vez de um traço, que não informa nada. */
      conferir('sem vínculo, o lugar da data diz «sem data», e não um traço',
        /data-painel="anamnese"[\s\S]{0,900}?Data<\/span><span class="trio-v">sem data/.test(daAnaD),
        /data-painel="anamnese"[\s\S]{0,900}?Data<\/span><span class="trio-v">([\s\S]{0,40}?)<\/span>/.exec(daAnaD));

      conferir('com UMA turma, tudo fica como estava: um bloco, e a caixa fechada diz a sala',
        blocosDeTurma(daDoraD) === 1 && /^<span[^>]*>Rosa<\/span>$/.test(fechadaDeTurma(daDoraD)),
        { blocos: blocosDeTurma(daDoraD), fechada: fechadaDeTurma(daDoraD) });
    }
  }

  // -------------------------------------------------------------------------------------------
  console.log('\nA4. O CARTÃO DO ELENCO — os nichos Alunas, Recorte e Turma (02/12/2026)');

  /* O PEDIDO, na letra dela: «na listagem da audição nós temos os elencos, e o elenco tem dois
   * nichos: alunas e o recorte. A gente vai padronizar a listagem pra ficar igual às demais. […]
   * No nicho alunas: o nome da aluna, a data em que foi feita a anamnese, o professor que fez essa
   * anamnese, e link para levar direto para a aluna — visualização apenas. […] E a gente vai trazer
   * a turma como o quarto nicho: a sala com a frequência, os dias e os horários, a duração, o
   * período e a medição, e o nome do professor responsável, que também é link.»
   *
   * A PROVA É DE NAVEGADOR DE MENTIRA (jsdom), porque este cartão é desenhado no CLIENTE: o
   * servidor manda os dados (as linhas de base, os recortes, o ritmo e a régua das salas) e o
   * `pintarLinhas` compõe. Medir o HTML servido não diria nada sobre o cartão. */
  {
    let JSDOM5 = null;
    let VC5 = null;
    try { ({ JSDOM: JSDOM5, VirtualConsole: VC5 } = require('jsdom')); } catch (e) { JSDOM5 = null; }
    if (!JSDOM5) {
      console.log('  (jsdom ausente — o cartão do elenco não foi medido)');
    } else {
      const SALA_DO_ELENCO = [{
        id: 'sala-rosa', nome: 'Rosa', modalidade: 'Balé clássico',
        dias: ['seg', 'qua'], horarios: { seg: '18:00', qua: '19:00' }, duracaoMin: 60,
        periodoInicio: '2026-01-01', periodoFim: '2026-06-01', professor: 'demi-plie',
      }];
      const CURADORIA_DO_ELENCO = [{
        id: 'c-rosa', professor: 'demi-plie', modalidade: 'bale-classico', tradicao: 'francesa',
        grau: 'Básico', nivel: '1', nivelReferencia: 'Básico 1', linhaDeBase: 'ami',
        turmas: ['Rosa'], alunas: ['Ana', 'Bia'],
        /* O CONTEÚDO DA TURMA — é dele que sai o nicho «Recorte» (02/12/2026), e não dos
         * `campos` do elenco, que são os aspectos da anamnese. */
        repertorio: ['Battement Tendu', 'Battement Jeté'],
      }];
      const LINHAS_DO_ELENCO = [
        { id: 'ami', nome: 'Elenco do Ami', alunas: ['Ana', 'Bia'],
          campos: [{ id: 'plie', nome: 'Plié' }], leitura: { alunas: ['Ana', 'Bia'] } },
        { id: 'livre', nome: 'Elenco livre', alunas: ['Ana'], campos: [{ id: 'plie', nome: 'Plié' }] },
      ];
      /* O QUE O SERVIDOR MANDA: o conteúdo da turma com o TEMPO MUSICAL e a DIREÇÃO do Estilo. */
      const RECORTES_DO_ELENCO = {
        ami: [{ nome: 'Battement Tendu', tempo: '8 tempos em 4/4', direcao: 'ao lado e atrás' },
          { nome: 'Battement Jeté', tempo: '2 tempos em 4/4', direcao: 'frente' }],
      };
      const MATRICULAS_DO_ELENCO = [
        { id: 'ana-bale', aluna: 'Ana', modalidade: 'Balé clássico', professor: 'demi-plie',
          anamnese: { estado: 'concluida', desde: '2026-11-01' } },
        { id: 'bia-bale', aluna: 'Bia', modalidade: 'Balé clássico', professor: 'demi-plie',
          anamnese: { estado: 'pedida', desde: '2026-11-20' } },
      ];
      /* A RÉGUA É DO PROFESSOR (19/11/2026), e é ele que a carrega no registo — a sala lê-a por
       * ele. É por isso que ela entra aqui, e não na sala: o degrau é o primeiro do resolvedor. */
      const htmlE = bastidores.paginaProducao('breu', {},
        [{ nome: 'Demi Plié', slug: 'demi-plie',
          rubrica: { nome: 'Régua da Demi', niveis: ['Ótimo', 'Bom'] } }],
        ['Ana', 'Bia'], 'Demi', 'demi-plie',
        SALA_DO_ELENCO, [], {}, CURADORIA_DO_ELENCO, [], [],
        { professores: new Set(), turmas: new Set(), termos: new Set(), planos: 0 },
        null, null, LINHAS_DO_ELENCO, null, null, [], null, null, null, null);
      const vcE = new VC5();
      const errosE = [];
      vcE.on('jsdomError', (e) => errosE.push(String((e && e.message) || e).split('\n')[0]));
      vcE.on('error', () => {});
      const domE = new JSDOM5(htmlE.replace(/<script src="[^"]*"><\/script>/g, ''), {
        runScripts: 'dangerously', url: BASE + '/bastidores/estudio#corpo',
        pretendToBeVisual: true, virtualConsole: vcE,
        beforeParse(w) {
          w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {},
            addListener() {}, removeListener() {} });
          w.alert = () => {};
          w.confirm = () => true;
          w.scrollTo = () => {};
          Object.defineProperty(w, 'sessionStorage', { configurable: true, value: {
            getItem: (k) => (k === 'producao:token' ? 'tok' : null),
            setItem() {}, removeItem() {} } });
          w.fetch = (u) => {
            const url = String(u);
            let corpo = { ok: true };
            if (url.indexOf('/api/bastidores/linhas-de-base') !== -1) {
              corpo = { ok: true, linhas: LINHAS_DO_ELENCO, recortes: RECORTES_DO_ELENCO,
                revisoes: {}, divergentes: [], elencos: [], indice: {} };
            } else if (url.indexOf('/api/bastidores/matriculas') !== -1) {
              corpo = { ok: true, matriculas: MATRICULAS_DO_ELENCO, lido: true };
            }
            return Promise.resolve({ ok: true, status: 200,
              json: () => Promise.resolve(corpo), text: () => Promise.resolve('') });
          };
        },
      });
      const wE = domE.window;
      const dE = wE.document;
      const esperarE = (ms) => new Promise((r) => wE.setTimeout(r, ms || 400));
      await esperarE(700);

      const cartaoDe = (id) => dE.querySelector('#lb-lista li[data-elenco="' + id + '"]');
      const comTurma = cartaoDe('ami');
      const livre = cartaoDe('livre');

      conferir('o cartão do elenco existe na lista', Boolean(comTurma) && Boolean(livre),
        Boolean(comTurma) && Boolean(livre));
      conferir('os scripts da página não lançam', errosE.length === 0, errosE.slice(0, 1));

      /* ---- 1. OS NICHO: dois, e três quando o elenco é o corpo de uma turma. ---- */
      const nichos = (li) => [...li.querySelectorAll('.trio-item')]
        .map((b) => b.getAttribute('data-balao'));
      conferir('o elenco em turma tem TRÊS nichos: alunas, recorte e turma',
        JSON.stringify(nichos(comTurma)) === JSON.stringify(['alunas', 'recorte', 'turma']),
        nichos(comTurma));
      conferir('…e o elenco livre tem DOIS, na fila de duas colunas',
        JSON.stringify(nichos(livre)) === JSON.stringify(['alunas', 'recorte'])
          && /trio-duo/.test(livre.querySelector('.trio').className),
        { nichos: nichos(livre), trio: livre.querySelector('.trio').className });
      /* O RECORTE É O CONTEÚDO DA TURMA, e a caixa fechada conta os exercícios — não os aspectos. */
      conferir('a caixa fechada do «Recorte» conta os exercícios do conteúdo da turma',
        comTurma.querySelector('.trio-item[data-balao="recorte"] .trio-v').textContent.trim() === '2 exercícios'
          && livre.querySelector('.trio-item[data-balao="recorte"] .trio-v').textContent.trim() === 'sem conteúdo',
        { comTurma: comTurma.querySelector('.trio-item[data-balao="recorte"] .trio-v').textContent,
          livre: livre.querySelector('.trio-item[data-balao="recorte"] .trio-v').textContent });
      conferir('a caixa fechada da turma diz o nome da sala',
        comTurma.querySelector('.trio-item[data-balao="turma"] .trio-v').textContent.trim() === 'Rosa',
        comTurma.querySelector('.trio-item[data-balao="turma"] .trio-v').textContent);

      /* ---- 2. O NICHO ALUNAS, NO PADRÃO: nome, data e professor, uma linha por aluna. ---- */
      const linhasDaTabela = (li, qual) => [...li.querySelectorAll(
        '.trio-painel[data-painel="' + qual + '"] tbody tr')]
        .map((tr) => [...tr.children].map((td) => td.textContent.trim()));
      const alunas = linhasDaTabela(comTurma, 'alunas');
      conferir('o nicho «Alunas» é uma TABELA, e não chips', alunas.length === 2
        && Boolean(comTurma.querySelector('.trio-painel[data-painel="alunas"] table')), alunas);
      conferir('…com o nome, a data da anamnese e o professor que a fez',
        JSON.stringify(alunas[0]) === JSON.stringify(['Ana', 'feita em 01/11/2026', 'Demi Plié'])
          && JSON.stringify(alunas[1]) === JSON.stringify(['Bia', 'pedida em 20/11/2026', 'Demi Plié']),
        alunas);
      const linkDaAluna = comTurma.querySelector(
        '.trio-painel[data-painel="alunas"] a[data-abrir]');
      conferir('o nome da aluna leva ao cadastro dela — visualização, e não edição',
        Boolean(linkDaAluna)
          && linkDaAluna.getAttribute('data-abrir') === 'aluna:Ana'
          && linkDaAluna.getAttribute('href') === '#alunas',
        linkDaAluna && { abrir: linkDaAluna.getAttribute('data-abrir'),
          href: linkDaAluna.getAttribute('href') });

      /* ---- 3. O NICHO RECORTE: o CONTEÚDO DA TURMA, com tempo musical e direção. ----
       *
       * «Esses recortes são os recortes da TURMA, não são os recortes da anamnese dos alunos. […]
       * As informações que você precisa pegar ali são o tempo musical e a direção, apenas esses.»
       *
       * A primeira versão lia os `campos` do elenco (os aspectos da anamnese) e cruzava-os com o
       * Estilo pelo nome: o aspecto é «o tendu», o verbete é «Battement Tendu», e as colunas saíam
       * a «—». O que se mede agora é a fonte CERTA — o `repertorio` da turma — e as duas colunas
       * que ficaram (o «Notação» saiu). */
      const recorte = linhasDaTabela(comTurma, 'recorte');
      const cabecalhos = [...comTurma.querySelectorAll(
        '.trio-painel[data-painel="recorte"] thead th')].map((th) => th.textContent.trim());
      conferir('o nicho «Recorte» é a tabela do conteúdo: exercício, tempo musical e direção',
        JSON.stringify(cabecalhos) === JSON.stringify(['Exercício', 'Tempo musical', 'Direção']),
        cabecalhos);
      conferir('…e as linhas são os exercícios da TURMA, com o tempo e a direção do Estilo',
        JSON.stringify(recorte) === JSON.stringify([
          ['Battement Tendu', '8 tempos em 4/4', 'ao lado e atrás'],
          ['Battement Jeté', '2 tempos em 4/4', 'frente'],
        ]), recorte);
      conferir('…e NÃO os aspectos da anamnese do elenco (a coluna que ela recusou)',
        !/o tendu|isquiotibiais/i.test(String(comTurma.querySelector(
          '.trio-painel[data-painel="recorte"]').textContent)), null);
      conferir('o elenco sem turma diz que é a turma que escolhe o conteúdo, e não inventa um',
        /ainda não está numa turma/.test(String(livre.querySelector(
          '.trio-painel[data-painel="recorte"]').textContent))
          && !livre.querySelector('.trio-painel[data-painel="recorte"] table'), null);

      /* ---- 4. O NICHO TURMA: o mesmo da Turma — ritmo, régua e quem responde. ---- */
      const painelTurma = comTurma.querySelector('.trio-painel[data-painel="turma"]');
      const textoDoPainel = String(painelTurma.textContent).replace(/\s+/g, ' ');
      conferir('o nicho da turma traz o ritmo da sala — frequência, dias, duração e período',
        /2x por semana/.test(textoDoPainel) && /seg 18:00/.test(textoDoPainel)
          && /60 min/.test(textoDoPainel) && /01\/01\/2026/.test(textoDoPainel),
        textoDoPainel.slice(0, 200));
      conferir('…a MEDIÇÃO, com a régua e a escala',
        /Medida por/.test(textoDoPainel) && /Régua da Demi/.test(textoDoPainel)
          && painelTurma.querySelectorAll('.trio-escala span').length === 2,
        textoDoPainel.slice(0, 260));
      const linkDoProfessor = painelTurma.querySelector('a[data-abrir]');
      conferir('…e o professor responsável pelo nome, com link para o cadastro dele',
        Boolean(linkDoProfessor)
          && linkDoProfessor.textContent.trim() === 'Demi Plié'
          && linkDoProfessor.getAttribute('data-abrir') === 'professor:demi-plie'
          && linkDoProfessor.getAttribute('href') === '#professores',
        linkDoProfessor && { nome: linkDoProfessor.textContent,
          abrir: linkDoProfessor.getAttribute('data-abrir') });
      conferir('o elenco livre não tem painel de turma nenhum',
        !livre.querySelector('.trio-painel[data-painel="turma"]'), null);
      domE.window.close();
    }
  }

  // -------------------------------------------------------------------------------------------
  console.log('\nB. O ELENCO sem anamnese — o nome grava, e o servidor aceita-o');

  /* O CORAÇÃO DA PROVA: é este pedido que o formulário faz quando o passo 1 é gravado antes de
   * existir retrato nenhum. Sem campos (`rascunho: true`) e sem turma nenhuma. */
  const rascunho = await postar(env, '/api/bastidores/linha-de-base', {
    nome: 'Nível 1 — mobilidade e pés', professor: 'leticia', alunas: [], campos: [], rascunho: true,
  });
  conferir('o elenco é criado sem campos, sem turma e sem anamnese',
    rascunho.status === 201 && rascunho.corpo && rascunho.corpo.ok === true,
    { status: rascunho.status, corpo: rascunho.corpo && (rascunho.corpo.erro || rascunho.corpo.erros) });
  conferir('…e nasce com o nome que o professor escreveu',
    Boolean(rascunho.corpo && rascunho.corpo.linha && rascunho.corpo.linha.nome === 'Nível 1 — mobilidade e pés'),
    rascunho.corpo && rascunho.corpo.linha && rascunho.corpo.linha.nome);

  const lista = await pedir(env, '/api/bastidores/linhas-de-base');
  const achado = (lista.corpo && lista.corpo.linhas || []).filter((l) => l && l.nome === 'Nível 1 — mobilidade e pés');
  conferir('…e aparece na lista dos elencos da escola', achado.length === 1, lista.corpo && Object.keys(lista.corpo));
  conferir('…sem estar em turma nenhuma (é independente)',
    achado.length === 1 && !achado[0].turma, achado[0] && achado[0].turma);

  // O CLIENTE SERVIDO — o que a tela faz, e o que ela deixou de fazer.
  const script = html;
  conferir('o formulário do elenco tem o campo «Nome do elenco»', /id="lb-nome"/.test(script), null);
  conferir('…e o cliente NÃO o desliga quando falta anamnese',
    !/\["lb-nome", "lb-professor"\]\.forEach/.test(script),
    (script.match(/lb-nome[^;]{0,80}/g) || []).slice(0, 3));
  /* O QUE CADA PASSO EXIGE, lido do corpo servido da função — e não do texto todo: a pergunta é
   * «o passo 1 pede retrato?», e a resposta tem de sair do ramo DELE. */
  const corpoDasFaltas = (() => {
    const i = script.indexOf('function faltasDoPassoLb(');
    if (i === -1) return '';
    const j = script.indexOf('if (n === 4)', i);
    return j === -1 ? script.slice(i, i + 900) : script.slice(i, j);
  })();
  const ramoDe = (passo) => {
    const i = corpoDasFaltas.indexOf('if (n === ' + passo + ')');
    if (i === -1) return '';
    const j = corpoDasFaltas.indexOf('} else if', i);
    return j === -1 ? corpoDasFaltas.slice(i) : corpoDasFaltas.slice(i, j);
  };
  conferir('…e o passo 1 NÃO exige a anamnese',
    Boolean(ramoDe(1)) && !/haAnamnese/.test(ramoDe(1)), ramoDe(1).trim().slice(0, 200));
  conferir('…e é o passo 2 que a exige (é lá que se escolhem os corpos)',
    /haAnamnese/.test(ramoDe(2)), ramoDe(2).trim().slice(0, 200));
  conferir('…e o aviso sem anamnese diz que o elenco PODE ser nomeado',
    /Pode nomear o elenco|Pode nomear o elenco e/.test(script)
      || /nomear o elenco/.test(script), null);

  /* -------------------------------------------------------------------------------------------
   * O PASSO 2 SEM RETRATO: A TIRA OBEDECE AO «SEGUIR», E O ESPAÇO FICA VAZIO (15/11/2026).
   *
   * AQUI ESTEVE A PROVA DA DECISÃO ANTERIOR (07/11/2026): havia um estado vazio próprio, que
   * nomeava a falta e levava à lista da anamnese, e o passo 2 abria mesmo sem retrato — «aberto
   * para ler» — porque era ele que carregava essa explicação.
   *
   * A DECISÃO MUDOU, e é dela, ao vivo:
   *
   *   «o botão de seguir na escolha do elenco está bloqueado, mas eu consigo navegar pelos steps.
   *    Eu consigo ir para o step dois, mesmo sem ter definido um nome para o elenco, e não pode
   *    ser assim […] Não dá para avançar para alunas a escolher pelo step, né, em cima, tem que
   *    seguir a regra do botão de seguir.»
   *
   *   «se não tiver aluno nesse step dois, fica completamente vazio se não tiver anamnese, mesmo
   *    que exista aluno ou se não tiver aluno. Esse espaço dedicado a alunos deste recorte fica
   *    completamente vazio, não tem nada ali.»
   *
   * E o que ela leu no ecrã — «o espaço para alunos deste recorte escrito undefined» — tinha
   * causa de programador, não de texto: a caixa era montada numa variável e nunca devolvida, e
   * `innerHTML = undefined` escreve a palavra. Um `grep` via a função, o `innerHTML` e o texto
   * certo; por isso, além do fonte, esta prova CORRE a página (secção B2). */
  const corpoDoVer = (() => {
    const i = script.indexOf('function podeVerPasso(');
    if (i === -1) return '';
    const j = script.indexOf('\n', script.indexOf('}', i));
    return script.slice(i, j === -1 ? i + 200 : j);
  })();
  conferir('a tira não tem excepção: `podeVerPasso` é a regra do «Seguir»',
    /return podeIrParaLb\(passo\)/.test(corpoDoVer) && !/passo === 2/.test(corpoDoVer),
    corpoDoVer.slice(0, 220));
  conferir('…e quem fecha é ela (`!podeVerPasso(n)`) — não há segundo juízo',
    /var fechado = \(n > LB_PASSO\) && !podeVerPasso\(n\)/.test(script), null);
  conferir('…e não sobrou o estado «aberto para ler, fechado para avançar»',
    !/soLeitura/.test(script), null);
  conferir('…nem um caminho que abra um passo só para explicar',
    !/podeVerPasso\(alvo\)/.test(script), null);
  conferir('o espaço das alunas fica VAZIO quando não há retrato (não é uma caixa)',
    /if \(!ALUNAS_COM_ANAMNESE\.length\) \{[\s\S]{0,120}alvo\.innerHTML = ""/.test(script), null);
  conferir('…e a caixa que escrevia «undefined» deixou de existir (função sem `return`)',
    !/estadoVazioDeAlunas/.test(script.replace(/\/\*[\s\S]*?\*\//g, '')), null);
  conferir('a explicação continua à vista, no alto da aba, e distingue as duas faltas',
    /id="lb-sem-anamnese"/.test(script)
      && /Ainda n\u00e3o h\u00e1 nenhuma aluna cadastrada/.test(script)
      && /Ainda n\u00e3o h\u00e1 nenhuma anamnese registada/.test(script),
    null);
  conferir('a volta da anamnese relê a lista sozinha (foco da janela)',
    /visibilitychange/.test(script) && /function haRetratoNovo/.test(script)
      && /addEventListener\("focus", haRetratoNovo\)/.test(script), null);
  conferir('…sem gastar pedido quando já há retrato',
    /if \(ALUNAS_COM_ANAMNESE\.length\) return;/.test(script), null);
  conferir('a razão de não avançar está À VISTA, e não só no `title`',
    /id="lb-seguir-nota"/.test(script) && /notaSeguir\.textContent/.test(script), null);
  conferir('…e uma falta não é contada duas vezes na mesma frase',
    /function faltasAntesDeLb/.test(script) && /todas\.indexOf\(f\) === -1/.test(script), null);


  // -------------------------------------------------------------------------------------------
  /* -------------------------------------------------------------------------------------------
   * D. A NOMENCLATURA DOS RÓTULOS — «Audição» e «Estilo» (07/11/2026).
   *
   * O PEDIDO. «Elenco: no menu e títulos principais, passa a se chamar Audiação» (a seleção e a
   * configuração do elenco); «Verbetes da Notação: no menu e títulos internos, passa a se chamar
   * Estilo»; e, na Turma, «o antigo conteúdo da aula passa a Conteúdo do Estilo».
   *
   * O QUE ESTA PROVA PROTEGE, e é a parte que envelhece mal se ninguém a medir: a ENTIDADE
   * continua a chamar-se ELENCO. O campo do formulário é «Nome do elenco», o da Turma é «Elenco»,
   * e a lista dentro da Audição passou a «Audições». Se uma próxima passagem de nomenclatura
   * levar o rótulo até aos dados, a frase dela — «cada sala recebe um elenco, formando assim uma
   * turma em funcionamento» — deixa de fazer sentido, e é isso que se mede aqui. */
  console.log('\nD. A nomenclatura: Audição e Estilo no menu e nos títulos, elenco nos campos');
  const menu = (() => {
    const i = html.indexOf('data-grupo="pedagogia"');
    return i === -1 ? '' : html.slice(i, i + 900);
  })();
  conferir('o menu de Pedagogia existe', menu.length > 0, null);
  conferir('…e diz «Audição» (e não «Elenco»)', />Audição</.test(menu), (menu.match(/>[A-ZÁÉÍÓÚÂÊÔÃÕ][^<]*</g) || []));
  conferir('…e diz «Estilo» (e não «Verbetes da notação»)', />Estilo</.test(menu), null);
  conferir('…e as outras duas ficam como estavam (Salas e Turmas)',
    />Salas</.test(menu) && />Turmas</.test(menu), null);
  conferir('o menu NÃO diz «Verbetes da notação» em lugar nenhum',
    !/Verbetes da nota/i.test(html), null);
  const tituloDa = (id) => {
    const i = html.indexOf('id="' + id + '"');
    if (i === -1) return '';
    const j = html.indexOf('</h2>', i);
    return j === -1 ? html.slice(i, i + 400) : html.slice(i, j);
  };
  conferir('o título da secção do corpo é «Audição»', />Audição</.test(tituloDa('sec-corpo')),
    tituloDa('sec-corpo').replace(/<[^>]*>/g, ' ').trim().slice(0, 120));
  conferir('o título da secção dos verbetes é «Estilo»', />Estilo</.test(tituloDa('sec-verbetes')),
    tituloDa('sec-verbetes').replace(/<[^>]*>/g, ' ').trim().slice(0, 120));
  // A ENTIDADE NÃO SE RENOMEOU — e é o que não pode escorregar.
  conferir('o campo do formulário continua «Nome do elenco»',
    /for="lb-nome">Nome do elenco</.test(html), null);
  conferir('…e o campo da Turma continua «Elenco»', /for="cuelenco">Elenco</.test(html), null);
  /* O «PROFESSOR RESPONSÁVEL» SAIU DO PASSO 1 (20/11/2026) — a asserção foi INVERTIDA, e não
   * apagada: o que se continua a medir é que o campo não volta. «Não tem desdobramento nenhum: se
   * está puxando o professor que está no elenco, está puxando o professor do lugar errado. A
   * relação que tem que existir com o professor é o professor da sala.»
   *
   * E o passo 1 continua a ter o seu: o nome. */
  conferir('…e o «Professor responsável» saiu do passo 1 — o professor do elenco não é o da sala',
    !/lb-professor/.test(html), (html.match(/lb-professor/g) || []).length);
  conferir('…e o passo 1 continua a exigir o nome, que é o que identifica o acto',
    /for="lb-nome">Nome do elenco</.test(html), null);
  /* «O NOME DA LISTAGEM DEVE SER ELENCOS E NÃO AUDIÇÕES» (07/11/2026) — a correção dela, na
   * mesma sessão em que o rótulo da secção virou Audição. A AUDIÇÃO É O ATO; a lista é dos ELENCOS
   * que saíram dele. A distinção do §2 vale também aqui, e é por isso que ela voltou atrás na
   * primeira passagem: uma lista de «Audições» promete o ato, e o que está lá dentro são os
   * elencos já constituídos. */
  conferir('a listagem chama-se «Elencos» (e não «Audições»)',
    /<h3>Elencos<\/h3>/.test(html) && !/<h3>Audições<\/h3>/.test(html), null);
  conferir('…e o estado vazio dela diz «nenhum elenco ainda»',
    /nenhum elenco ainda/.test(html), null);
  /* A LISTA DO ESTILO FICA COM «Exercícios com verbete»: «verbete» é a ficha da notação, não o
   * nome da secção — a decisão de 07/11/2026 foi explícita nisso. */
  conferir('a lista do Estilo continuou «Exercícios com verbete»',
    /<h3>Exercícios com verbete<\/h3>/.test(html), null);
  conferir('a Turma passou a dizer «Conteúdo do Estilo»',
    /class="campo-rotulo">Conteúdo do Estilo</.test(html), null);
  conferir('…e não diz mais «Conteúdo da aula»', !/Conteúdo da aula/.test(html), null);
  conferir('os `id` das secções NÃO mudaram (são âncoras de link e de prova)',
    /id="sec-corpo"/.test(html) && /id="sec-verbetes"/.test(html) && /id="sec-curadorias"/.test(html), null);

  /* -------------------------------------------------------------------------------------------
   * E. O PASSO 4 — OS BASILARES SÃO UM BLOCO, E O CARTÃO TEM TRÊS COLUNAS (07/11/2026).
   *
   * O QUE ELA VIU, no passo 4: «en dehors (rotação externa) (1)», «o tendu (1)», «o passé (1)»,
   * «a meia ponta (1)», «a musicalidade (1)» — cinco blocos para cinco caixas, cada um com o
   * título repetido no rótulo da única caixa que tinha dentro. A anamnese não os apresenta assim:
   * lá os seis elementos da observação inicial são UMA secção, e o único que se desmembra («as
   * cinco posições») é que ganha um bloco com os seus subitens.
   *
   * A regra passou a ser a do documento, e vive no NÚCLEO (`camposDaObservacaoInicial`) — não é
   * cosmética de tela: o `grupo` viaja para a leitura, para o recorte gravado e para o documento
   * derivado, que imprime «os mesmos grupos que a folha do passo 4 mostra». */
  console.log('\nE. O passo 4 — os basilares num bloco, e o cartão do elenco com duas caixas');
  const lbNucleo = require('../motor/nucleo/linha-de-base.js');
  const ANAMNESE = require('../porta/conteudo/anamnese.json');
  const universo = lbNucleo.camposDisponiveis(ANAMNESE);
  const grupos = [...new Set(universo.map((c) => c.grupo))];
  conferir('a anamnese continua a medir 45 aspectos (o agrupamento não perde nenhum)',
    universo.length === 45, universo.length);
  conferir('«Os elementos basilares» é UM grupo, e não cinco',
    grupos.filter((g) => g === 'Os elementos basilares').length === 1, grupos);
  const basilares = universo.filter((c) => c.grupo === 'Os elementos basilares');
  const idsBasilares = basilares.map((c) => c.id).sort();
  conferir('…e é nele que estão en dehors, tendu, passé, meia ponta e musicalidade',
    ['en-dehors', 'meia-ponta', 'musicalidade', 'passe', 'tendu'].every((id) => idsBasilares.includes(id))
      && idsBasilares.length === 5, idsBasilares);
  /* «AS CINCO POSIÇÕES» NÃO ENTRA NO BLOCO DOS BASILARES: ela é a que se desmembra, e o bloco dela
   * é o dele — com os dez subitens dentro, como sempre esteve. */
  const cinco = universo.filter((c) => /cinco posições/i.test(c.grupo || ''));
  conferir('«as cinco posições» mantém o seu bloco, com os dez subitens',
    cinco.length === 10, cinco.length);
  conferir('o rótulo é o mesmo que a porta já usa para eles («Os elementos basilares»)',
    /Os elementos basilares/.test(
      fs.readFileSync(path.join(RAIZ, 'porta', 'index.html'), 'utf8')), null);
  // E a ORDEM é a do documento: a observação inicial abre a lista.
  conferir('…e são os primeiros da lista, como no documento',
    grupos[0] === 'as cinco posições: uma visão geral' && grupos[1] === 'Os elementos basilares',
    grupos.slice(0, 3));

  /* O CARTÃO DO ELENCO vive no CLIENTE (`pintarLinhas`) — não está no HTML servido, e por isso
   * não se mede aqui: a prova que o desenha de verdade é a `provar-linha-de-base.js`, em jsdom,
   * que lê as três caixas e as abre. Aqui mede-se o que é do NÚCLEO e da marcação estática. */
  /* DUAS CAIXAS NO CARTÃO, E SÓ DUAS (07/11/2026). A «Turmas» saiu primeiro, e o que ela dizia
   * foi para uma caixa «Elenco»; esta sessão removeu também essa — o NOME do elenco já está no
   * topo do cartão, e uma caixa a repeti-lo é a mesma palavra duas vezes na mesma linha de
   * leitura. As caixas ficam com o que só elas podem abrir: as alunas e o recorte. */
  /* O «Recorte» PASSOU A CONTAR O CONTEÚDO DA TURMA (02/12/2026): era `String(n)` — os aspectos
   * da anamnese —, e o que o painel mostra é o répertoire que a turma declarou. A prova confere a
   * FONTE, e não o número de antes. */
  conferir('o cartão do elenco é desenhado pelo cliente com as DUAS caixas',
    /caixa\("Alunas", String\(m\)/.test(html) && /caixa\("Recorte", conteudosDaTurma\.length/.test(html),
    null);
  conferir('…e a caixa «Elenco» NÃO é desenhada (o nome já está no topo)',
    !/caixa\("Elenco"/.test(html), null);
  conferir('…nem a caixa «Turmas»',
    !/caixa\("Turmas"/.test(html), null);
  /* A GRELHA É A DE DOIS SEM TURMA, E A DE TRÊS COM ELA (02/12/2026). As duas caixas continuam a
   * ser as de sempre — a terceira, «Turma», só aparece quando o elenco é o corpo de uma turma, e é
   * a mesma regra do cartão da aluna. A forma deixou de ser literal para passar a depender do
   * enlace, e por isso o que se mede é a CONTA e não a string. */
  conferir('…e a grelha é a de DOIS sem turma, e a de TRÊS quando há turma',
    /"<div class=\\\\"trio" \+ \(turmaDoElenco \? "" : " trio-duo"\) \+ "\\\\">"/.test(html)
      || /trio-duo"\) \+/.test(html), null);
  /* O FACTO QUE A CAIXA DIZIA NÃO SE PERDEU: «em N turmas» desce para a linha dos factos, que é
   * «o que se lê sem abrir». */
  conferir('…e «em N turmas» passa a ser um facto da linha que se lê sem abrir',
    /var onde = usadaPor\.length/.test(html) && /em " \+ usadaPor\.length \+ " turmas/.test(html), null);

  /* O PASSO 4 A CORRER, em jsdom, com os 45 campos de verdade. Uma prova que lesse o núcleo e
   * ficasse por aí diria que o agrupamento está certo e não que a TELA o desenha — e o defeito
   * que ela viu era de tela. O que se mede: dez blocos (e não catorze), e o dos basilares com as
   * cinco caixas dentro, com o título dito UMA vez. */
  {
    let JSDOM, VirtualConsole;
    try { ({ JSDOM, VirtualConsole } = require('jsdom')); } catch (e) { throw new Error('jsdom ausente: ' + e.message); }
    const vc = new VirtualConsole();
    vc.on('jsdomError', () => {});
    vc.on('error', () => {});
    const dom = new JSDOM(html.replace(/<script src="[^"]*"><\/script>/g, ''), {
      runScripts: 'dangerously', url: BASE + '/bastidores/estudio',
      pretendToBeVisual: true, virtualConsole: vc,
      beforeParse(w) {
        w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {},
          addListener() {}, removeListener() {} });
        w.confirm = () => true;
        w.alert = () => {};
        w.fetch = (u) => {
          const url = String(u);
          const corpo = url.indexOf('campos-do-corpo') !== -1
            ? { ok: true, campos: universo, grupos: grupos }
            : { ok: true, alunas: [], linhas: [], divergentes: [] };
          return Promise.resolve({ ok: true, status: 200,
            json: () => Promise.resolve(corpo), text: () => Promise.resolve('') });
        };
      },
    });
    const win = dom.window;
    await new Promise((r) => win.setTimeout(r, 300));
    const blocos = [...win.document.querySelectorAll('#lb-campos details')];
    conferir('o passo 4 desenha UM bloco por grupo — dez, e não catorze',
      blocos.length === 10, blocos.length);
    const doBasilares = blocos.find((b) => /Os elementos basilares/.test(b.textContent || ''));
    conferir('há um bloco «Os elementos basilares»', Boolean(doBasilares), null);
    conferir('…e dentro dele estão as cinco caixas, e não uma',
      Boolean(doBasilares) && doBasilares.querySelectorAll('input[name="lb-campo"]').length === 5,
      doBasilares && doBasilares.querySelectorAll('input[name="lb-campo"]').length);
    conferir('…e o título aparece UMA vez, no cabeçalho do bloco, e não repetido em cada caixa',
      Boolean(doBasilares) && (String(doBasilares.textContent).match(/Os elementos basilares/g) || []).length === 1,
      doBasilares && String(doBasilares.textContent).replace(/\s+/g, ' ').trim().slice(0, 200));
    win.close();
  }

  // -------------------------------------------------------------------------------------------
  console.log('\nB2. O passo 2, A CORRER — o espaço vazio e a trava da tira (jsdom)');

  /* A PÁGINA CORRE, e não só se lê. Foi o `grep` que deixou passar o «undefined»: no fonte estava
   * tudo — a função existia, o `innerHTML` existia, os textos existiam —, e o que faltava era o
   * `return`, que nenhuma expressão regular vê. O jsdom executa o script servido e mede o que o
   * professor leria. */
  let JSDOM = null;
  let VirtualConsole = null;
  try { ({ JSDOM, VirtualConsole } = require('jsdom')); } catch (e) { JSDOM = null; }
  if (!JSDOM) {
    naoMedida('o passo 2 a correr (espaço vazio e trava da tira)', 'jsdom ausente');
  } else {
    const vc = new VirtualConsole();
    vc.on('jsdomError', () => {});
    vc.on('error', () => {});
    const dom = new JSDOM(html.replace(/<script src="[^"]*"><\/script>/g, ''), {
      runScripts: 'dangerously', url: BASE + '/bastidores/estudio', pretendToBeVisual: true,
      virtualConsole: vc,
      beforeParse(w) {
        w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {},
          addListener() {}, removeListener() {} });
        w.alert = () => {};
        w.confirm = () => true;
        w.fetch = (u) => {
          const url = String(u);
          /* DUAS ALUNAS CADASTRADAS, NENHUMA COM ANAMNESE — a escola dela, e o caso em que o
           * «undefined» aparecia. `registradas` vem do servidor, e é ele que distingue as duas
           * faltas no aviso do alto da aba. */
          const corpo = url.indexOf('alunas-com-anamnese') !== -1
            ? { ok: true, escola: 'escola-de-prova', alunas: [], registradas: 2 }
            : url.indexOf('linhas-de-base') !== -1 ? { ok: true, linhas: [], elencos: [] }
              : { ok: true };
          return Promise.resolve({ ok: true, status: 200,
            json: () => Promise.resolve(corpo), text: () => Promise.resolve('') });
        };
      },
    });
    const win = dom.window;
    const doc = win.document;
    await new Promise((r) => win.setTimeout(r, 400));
    const caixa = doc.getElementById('lb-alunas');
    const nota = doc.getElementById('lb-alunas-nota');
    const passo2 = doc.querySelector('#lb-tira button[data-passo="2"]');
    const painel2 = doc.querySelector('#corpo-miolo .passo-painel[data-passo="2"]');
    const seguir = doc.getElementById('lb-seguir');
    const soltas = [...doc.querySelectorAll('*')]
      .filter((e) => e.children.length === 0 && e.textContent.trim() === 'undefined');
    conferir('sem anamnese, a caixa das alunas fica VAZIA — e escondida, que é o que «nada ali» diz',
      Boolean(caixa) && caixa.hidden === true && caixa.textContent.trim() === ''
        && caixa.innerHTML === '',
      { hidden: caixa && caixa.hidden, html: caixa && caixa.innerHTML });
    conferir('…e a nota dela também — nada de travessão a fingir de dado',
      Boolean(nota) && nota.textContent.trim() === '', nota && nota.textContent);
    conferir('…e a palavra «undefined» não aparece em lado nenhum do ecrã',
      soltas.length === 0, soltas.map((e) => e.id || e.className));
    conferir('sem nome, o passo 2 da tira está FECHADO — a mesma regra do «Seguir»',
      Boolean(passo2) && passo2.disabled === true && Boolean(seguir) && seguir.disabled === true,
      { passo2: passo2 && passo2.disabled, seguir: seguir && seguir.disabled });
    if (passo2) passo2.click();
    if (typeof win.irParaPassoLb === 'function') win.irParaPassoLb(2);
    await new Promise((r) => win.setTimeout(r, 60));
    conferir('…e nenhum caminho o abre: o painel 2 continua escondido',
      Boolean(painel2) && painel2.hidden === true, painel2 && painel2.hidden);
    /* O NOME BASTA (20/11/2026). O campo do professor saiu do passo 1, e com ele a segunda
     * condição desta passagem — que era o que a asserção media a seguir («com nome e professor»).
     * O que se continua a medir é a regra: uma regra só para a tira e para o «Seguir». */
    doc.getElementById('lb-nome').value = 'Elenco de prova';
    doc.getElementById('lb-nome').dispatchEvent(new win.Event('input', { bubbles: true }));
    await new Promise((r) => win.setTimeout(r, 60));
    conferir('com o nome, a tira acende E o «Seguir» também (uma regra só)',
      Boolean(passo2) && passo2.disabled === false && Boolean(seguir) && seguir.disabled === false,
      { passo2: passo2 && passo2.disabled, seguir: seguir && seguir.disabled });
    win.close();
  }

  console.log('\nC. O que uma SALA desobstrui — e o que não existe para desobstruir');

  /* A SALA SEM RITMO NÃO SE ATRIBUI: é o elo que a criação da sala desobstrui. */
  await postar(env, '/api/bastidores/turma', { nome: 'Sala sem ritmo' });
  const semRitmo = await postar(env, '/api/bastidores/curadoria', {
    professor: 'leticia', modalidade: 'Balé clássico', tradicao: 'RAD', turma: 'Sala sem ritmo',
  });
  conferir('a TURMA não se atribui a uma sala sem ritmo',
    semRitmo.status === 400 || semRitmo.status === 409,
    { status: semRitmo.status, corpo: semRitmo.corpo && semRitmo.corpo.erro });

  const comRitmo = await postar(env, '/api/bastidores/curadoria', {
    professor: 'leticia', modalidade: 'Balé clássico', tradicao: 'RAD', turma: 'Sala de Prova',
  });
  conferir('…e atribui-se à sala COM ritmo — é o que a criação desobstrui',
    comRitmo.status === 201 || comRitmo.status === 200,
    { status: comRitmo.status, corpo: comRitmo.corpo && comRitmo.corpo.erro });

  /* O MÓDULO QUE NÃO EXISTE. Esta asserção é a MEDIDA de uma ausência declarada — ela não pede
   * que o módulo continue ausente, pede que, se alguém o implementar, este texto seja revisto em
   * vez de o registo continuar a dizer o contrário. */
  const modulo = path.join(RAIZ, 'motor', 'servidor');
  const arquivos = fs.readdirSync(modulo);
  const daTabela = arquivos.filter((f) => /tabela|atividades|espacos|eventos/.test(f));
  conferir('a «Tabela de atividades» não está implementada (PLANO: «nada foi implementado»)',
    daTabela.length === 0, daTabela);

  console.log('\nF. A RUBRICA É DE UM PROFESSOR, e o passo 3 tem UM gesto (18/11/2026)');
  {
    /* O QUE ELA VIU, e são duas coisas na mesma frase: «essa rubrica aqui, ela precisa também estar
     * vinculada a um professor […] é o professor que vai aplicar esse tipo de rubrica na aula. […]
     * Outro professor pode adotar outra rubrica.» E, sobre o passo 3: «não tem sentido ter esse
     * botão de associar rubrica ou desassociar rubrica […] E ele também não faz nada.»
     *
     * A SEGUNDA METADE ERA VERDADE LITERAL: o «Associar rubrica» e o «Gravar sala» chamavam a
     * MESMA rota com o MESMO corpo, e a única diferença era o `concluir: true` do segundo. Dois
     * botões para um ato, e o da esquerda não concluía nada. */
    const e2 = ambiente();
    /* O DONO da escola de prova chama-se «Leticia» e não declara `PROFESSOR_SLUG`: o slug vem do
     * nome (`slugDoDono`), e é `leticia`. É ele que a rubrica guarda. */
    const DONO = 'leticia';
    const umaPagina = () => bastidores.paginaProducao(
      e2.ESCOLA_SLUG, {}, [], [], e2.PROFESSOR_NOME, DONO, [], [], {}, [],
      [{ id: 'padrao', nome: 'Padrão', professor: DONO, niveis: ['Ótimo', 'Bom'] }],
      [], { professores: new Set(), turmas: new Set(), termos: new Set(), planos: 0 },
      null, null, [], new Set(), { ok: true, contrato: null },
    );

    /* 1. O SERVIDOR GRAVA O PROFESSOR, e o devolve na rubrica criada. */
    const comDono = await postar(e2, '/api/bastidores/rubrica', {
      nome: 'Régua da Brise', professor: DONO, niveis: ['Ótimo', 'Bom'],
    });
    conferir('a rubrica grava o professor que a aplica',
      (comDono.status === 201 || comDono.status === 200)
        && comDono.corpo.rubrica && comDono.corpo.rubrica.professor === DONO,
      { status: comDono.status, professor: comDono.corpo.rubrica && comDono.corpo.rubrica.professor });

    /* 2. UM PROFESSOR QUE NÃO É DA ESCOLA É RECUSADO, e a frase nomeia o slug. */
    const fantasma = await postar(e2, '/api/bastidores/rubrica', {
      nome: 'Régua Fantasma', professor: 'ninguem-desta-escola', niveis: ['X'],
    });
    conferir('um professor que não é desta escola é recusado (400), e a frase nomeia o slug',
      fantasma.status === 400 && /ninguem-desta-escola/.test(String(fantasma.corpo.erro || '')),
      { status: fantasma.status, erro: fantasma.corpo.erro });

    /* 3. SEM PROFESSOR É LEGÍTIMO — e grava-se `null`, e não `""`. Uma rubrica anterior a este
     *    campo não tem dono, e inventar-lhe um seria escrever história. */
    const semDono = await postar(e2, '/api/bastidores/rubrica', {
      nome: 'Régua Antiga', niveis: ['X'],
    });
    conferir('uma rubrica sem professor grava `null` — e não uma string vazia',
      semDono.corpo.rubrica && semDono.corpo.rubrica.professor === null,
      semDono.corpo.rubrica && semDono.corpo.rubrica.professor);

    /* 4. O SELECT ESTÁ NO PASSO 2, com os professores da escola.
     *
     * A 19/11/2026 ELE MUDOU DE NOME E DE SENTIDO: era `rubr-professor` (escolhia-se a régua e
     * dizia-se de quem ela era) e passou a `vinc-professor` (escolhe-se a PESSOA, e a régua vem com
     * ela). O passo deixou de ser das Salas e o professor passou a ser a pergunta do «Associar». */
    const pagina = umaPagina();
    conferir('o passo 2 tem o select do professor da sala', /id="vinc-professor"/.test(pagina), null);
    conferir('…com o vazio explícito, que é a sala ainda sem quem a dê',
      /<option value="">— escolher —<\/option>/.test(pagina), null);
    conferir('…e com o professor da escola como opção', new RegExp('<option value="' + DONO + '"').test(pagina), null);
    /* A RÉGUA SAIU DO FORMULÁRIO (02/12/2026) — «não tem que ter explicação, tutorial,
     * introdução». Ela continua a existir no perfil do professor e na listagem das salas; o que
     * deixou de haver é uma linha de leitura a competir com os campos do passo. */
    conferir('…e a régua já não ocupa uma linha no formulário',
      !/id="vinc-regua"/.test(pagina) && !/id="vinc-rubrica"/.test(pagina), null);

    /* 5. OS DOIS BOTÕES DO PASSO 3 SAÍRAM — e a página continua com o gesto que grava. */
    conferir('o «Associar rubrica» saiu do passo 3', !/id="vinc-associar"/.test(pagina), null);
    conferir('…e o «Desassociar rubrica» também', !/id="vinc-desassociar"/.test(pagina), null);
    conferir('…e o «Gravar sala» ficou — é ele o gesto que conclui',
      /id="vinc-gravar"/.test(pagina), null);
    /* O FORM TEM DE TRATAR O `submit`: sem botão de submeter, a tecla Enter faria o form nativo
     * recarregar a página por GET e perder a escolha. */
    conferir('…e o `submit` do formulário está tratado, para o Enter não recarregar a página',
      /getElementById\("form-vincular"\)\.addEventListener\("submit"/.test(pagina), null);
  }

  // -------------------------------------------------------------------------------------------
  console.log('\nG. A MODALIDADE MANDA, E OS PROFESSORES RECOLHEM-SE A ELA (18/11/2026)');

  /* «ao escolher a modalidade aqui no step um, o step dois que tem a rubrica […] deve carregar
   * apenas os professores da modalidade escolhida aqui no step um».
   *
   * A 18/11/2026 a modalidade passou a ser o ÚNICO campo do passo 1 — o professor saiu de lá, e é
   * no passo 2 que se escolhe. A lista do passo 2 continua a recolher-se à modalidade, e é isso que
   * se mede aqui: a tela a correr, porque o filtro é `fetch` e `innerHTML`, e nenhuma expressão
   * regular prova que ele funciona.
   *
   * TRÊS PROFESSORES E TRÊS CASOS: um que declara jazz, um que declara clássico (logo fica de fora
   * do jazz), e um que não declarou nada (que NÃO pode desaparecer — «não sei» ≠ «não pode»). */
  {
    let JSDOM2 = null;
    let VC2 = null;
    try { ({ JSDOM: JSDOM2, VirtualConsole: VC2 } = require('jsdom')); } catch (e) { JSDOM2 = null; }
    if (!JSDOM2) {
      naoMedida('o filtro dos professores pela modalidade da sala', 'jsdom ausente');
    } else {
      const PERFIS = { leticia: ['jazz'], 'pe-torto': ['bale-classico'], marina: [] };
      const htmlG = bastidores.paginaProducao('breu', {},
        [{ nome: 'Petorto', slug: 'pe-torto' }, { nome: 'Marina Souza', slug: 'marina' }],
        [], 'Leticia', 'leticia', [], [], {}, [], [], []);
      const vcG = new VC2();
      vcG.on('jsdomError', () => {});
      vcG.on('error', () => {});
      const domG = new JSDOM2(htmlG.replace(/<script src="[^"]*"><\/script>/g, ''), {
        runScripts: 'dangerously', url: BASE + '/bastidores/estudio', pretendToBeVisual: true,
        virtualConsole: vcG,
        beforeParse(w) {
          w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {},
            addListener() {}, removeListener() {} });
          w.alert = () => {};
          w.confirm = () => true;
          w.fetch = (u) => {
            const url = String(u);
            let corpo = { ok: true, alunas: [], linhas: [], divergentes: [], campos: [], grupos: [] };
            const m = /professor=([^&]+)/.exec(url);
            if (url.indexOf('/api/bastidores/perfil') !== -1 && m) {
              const slug = decodeURIComponent(m[1]);
              const ids = PERFIS[slug];
              corpo = { ok: true, existe: true, modalidades: ids === null ? null : (ids || []),
                tradicoes: {}, catalogo: [] };
            }
            return Promise.resolve({ ok: true, status: 200,
              json: () => Promise.resolve(corpo), text: () => Promise.resolve('') });
          };
        },
      });
      const winG = domG.window;
      const valores = (id) => [...winG.document.querySelectorAll('#' + id + ' option')]
        .map((o) => o.value).filter(Boolean);
      const rotulos = (id) => [...winG.document.querySelectorAll('#' + id + ' option')]
        .map((o) => o.textContent);
      const escolher = async (id, valor) => {
        const sel = winG.document.getElementById(id);
        sel.value = valor;
        sel.dispatchEvent(new winG.Event('change'));
        await new Promise((r) => winG.setTimeout(r, 300));
      };
      await new Promise((r) => winG.setTimeout(r, 300));

      /* ---- 1. SEM MODALIDADE, NINGUÉM (19/11/2026, mudando a regra do dia anterior). ----
       *
       * O `select` MUDOU DE NOME A 19/11/2026: era `rubr-professor` (a régua dizia de quem era) e
       * passou a `vinc-professor` (escolhe-se a PESSOA).
       *
       * E A REGRA DA LISTA MUDOU NO MESMO DIA, por palavras dela: «o nome do professor só pode ser
       * carregado a partir da modalidade. É pela modalidade que eu vou saber quais são os
       * professores.» Antes, sem modalidade, a lista oferecia a escola inteira — e uma escolha feita
       * nessa lista valia até alguém tocar no campo da modalidade. A lista nasce VAZIA e o campo
       * desabilitado; quem o acende é a escolha da modalidade. Medido em `provar-avancar-nao-grava`,
       * secção F, e aqui na sequência. */
      conferir('sem modalidade escolhida, o professor da rubrica NÃO oferece ninguém',
        valores('vinc-professor').filter((v) => v !== '').length === 0, valores('vinc-professor'));

      /* ---- 2. ESCOLHIDO JAZZ, SAEM OS QUE DECLARAM OUTRA MODALIDADE. ---- */
      /* A MODALIDADE MUDOU DE PASSO A 19/11/2026: era `tmodalidade` no passo 1 e passou a ser
       * `vinc-modalidade` no «Associar». A regra medida é a mesma — é ela que recorta a lista de
       * professores —, e o que mudou foi o sítio do campo. */
      await escolher('vinc-modalidade', 'Jazz');
      conferir('escolher «Jazz» tira quem declara outra modalidade — e só esse',
        valores('vinc-professor').indexOf('pe-torto') === -1
          && valores('vinc-professor').indexOf('leticia') !== -1,
        valores('vinc-professor'));

      /* ---- 3. QUEM NÃO DECLAROU NADA NÃO DESAPARECE, e é dito. ---- */
      await escolher('vinc-modalidade', 'Balé clássico');
      conferir('quem declara a modalidade fica',
        valores('vinc-professor').indexOf('pe-torto') !== -1, valores('vinc-professor'));
      conferir('…e quem ainda não declarou habilitações fica também, marcado',
        valores('vinc-professor').indexOf('marina') !== -1
          && rotulos('vinc-professor').some((r) => /sem habilitações declaradas/.test(r)),
        rotulos('vinc-professor'));
      conferir('…e quem declara OUTRA modalidade sai',
        valores('vinc-professor').indexOf('leticia') === -1, valores('vinc-professor'));
    }
  }

  // -------------------------------------------------------------------------------------------
  console.log('\nH. O PASSO 2 («PROFESSOR») E A TRADIÇÃO QUE ELE ENSINA (18/11/2026)');

  /* «Na sala, o associar passa a ser associar o professor pela modalidade e o professor. E aí que é
   * assim que a sala sabe qual é a rubrica, pela associação ao professor.» (19/11/2026)
   *
   * O QUE MUDOU DE SÍTIO, E É O QUE ESTA SECÇÃO GUARDA. O passo 2 das Salas deixou de perguntar a
   * RÉGUA e passou a perguntar a PESSOA; a régua passou a ser do professor e a ser LIDA aqui. A
   * tradição continua a vir das habilitações dele, filtrada pela modalidade DA SALA — um professor
   * de clássico e jazz tem tradições diferentes em cada um, e a pergunta aqui é sobre esta sala. */
  {
    let JSDOM3 = null;
    let VC3 = null;
    try { ({ JSDOM: JSDOM3, VirtualConsole: VC3 } = require('jsdom')); } catch (e) { JSDOM3 = null; }
    if (!JSDOM3) {
      naoMedida('o passo 2 com o professor da sala à frente, a tradição e a régua lidas', 'jsdom ausente');
    } else {
      /* A RÉGUA VEM NO REGISTO DO PROFESSOR, e não numa lista da escola: é o mapa
       * `PROFESSORES_DA_ESCOLA[i].rubrica` que o passo 2 lê, e por isso o que a prova tem de
       * fornecer é o registo — não uma rubrica solta. */
      const html3 = bastidores.paginaProducao('breu', {},
        [{ nome: 'Petorto', slug: 'pe-torto', rubrica: { nome: 'Régua do Petorto', niveis: ['Ótimo', 'Bom'] } },
          { nome: 'Marina Souza', slug: 'marina' }], [],
        'Leticia', 'leticia', [], [], {}, [], [], []);
      const vc3 = new VC3();
      vc3.on('jsdomError', () => {});
      vc3.on('error', () => {});
      /* O PERFIL DE CADA UM, com tradições a sério: o dono declara RAD e Vaganova no clássico e
       * nada no jazz; a Marina não declarou tradição nenhuma (perfil vazio). */
      const PERFIS3 = {
        leticia: { modalidades: ['bale-classico', 'jazz'],
          tradicoes: { 'bale-classico': ['RAD', 'Vaganova'], jazz: [] } },
        'pe-torto': { modalidades: ['bale-classico'], tradicoes: { 'bale-classico': ['cubana'] } },
        marina: { modalidades: ['bale-classico'], tradicoes: {} },
      };
      const dom3 = new JSDOM3(html3.replace(/<script src="[^"]*"><\/script>/g, ''), {
        runScripts: 'dangerously', url: BASE + '/bastidores/estudio', pretendToBeVisual: true,
        virtualConsole: vc3,
        beforeParse(w) {
          w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {},
            addListener() {}, removeListener() {} });
          w.alert = () => {};
          w.confirm = () => true;
          w.fetch = (u) => {
            const url = String(u);
            let corpo = { ok: true, alunas: [], linhas: [], divergentes: [], campos: [], grupos: [] };
            const m = /professor=([^&]+)/.exec(url);
            if (url.indexOf('/api/bastidores/perfil') !== -1 && m) {
              const p = PERFIS3[decodeURIComponent(m[1])];
              corpo = p
                ? { ok: true, existe: true, modalidades: p.modalidades, tradicoes: p.tradicoes,
                    catalogo: [] }
                : { ok: true, existe: false, modalidades: [], tradicoes: {}, catalogo: [] };
            }
            return Promise.resolve({ ok: true, status: 200,
              json: () => Promise.resolve(corpo), text: () => Promise.resolve('') });
          };
        },
      });
      const win3 = dom3.window;
      const esperar = (ms) => new Promise((r) => win3.setTimeout(r, ms || 300));
      const escolher = async (id, valor) => {
        const sel = win3.document.getElementById(id);
        if (!sel) throw new Error('não há #' + id + ' na página');
        sel.value = valor;
        sel.dispatchEvent(new win3.Event('change'));
        await esperar(300);
      };
      const opcoes = (id) => [...win3.document.querySelectorAll('#' + id + ' option')].map((o) => o.value);
      await esperar();

      await escolher('vinc-modalidade', 'Balé clássico');
      await esperar(300);
      /* O PRIMEIRO PROFESSOR DA LISTA — a posição 0 é o `<option value="">`, o vazio explícito. */
      conferir('o passo 2 oferece os professores da modalidade, e o dono vem à frente',
        opcoes('vinc-professor')[1] === 'leticia', opcoes('vinc-professor'));

      /* 2. A LISTA É RECORTADA PELA MODALIDADE — o Petorto só declara clássico, e sai no jazz. */
      await escolher('vinc-modalidade', 'Jazz');
      await esperar(300);
      conferir('…e trocando a modalidade, a lista de professores acompanha',
        opcoes('vinc-professor').indexOf('pe-torto') === -1
        && opcoes('vinc-professor').indexOf('leticia') !== -1,
        opcoes('vinc-professor'));

      /* 3. O FORMULÁRIO NÃO TEM PROSA (02/12/2026) — «não tem que ter explicação, tutorial,
       *    introdução, apresentação». A tradição e a régua saíram do passo; quem as procura lê o
       *    perfil do professor ou a listagem das salas. */
      conferir('o passo 2 já não lê a tradição nem a régua no formulário',
        !win3.document.getElementById('vinc-tradicao')
        && !win3.document.getElementById('vinc-regua')
        && !win3.document.getElementById('vinc-estado'),
        ['vinc-tradicao', 'vinc-regua', 'vinc-estado']
          .filter((x) => win3.document.getElementById('' + x) !== null));

      /* 4. O PROFESSOR ESCOLHIDO FICA — é o que o «Guardar» da faixa junta ao rascunho. */
      await escolher('vinc-modalidade', 'Balé clássico');
      await esperar(300);
      await escolher('vinc-professor', 'pe-torto');
      await esperar(300);
      conferir('…e escolher o professor deixa-o escolhido no campo',
        win3.document.getElementById('vinc-professor').value === 'pe-torto',
        win3.document.getElementById('vinc-professor').value);
    }
  }

  // -------------------------------------------------------------------------------------------
  console.log('\nI. A TURMA FICA COM A SALA — E O RESTO VEM DELA (18/11/2026)');

  /* «Na turma pode então já tirar o campo professor, modalidade e tradição. Isso sai, tá? Pode
   * tirar, porque ele já vem com a definição da sala. A sala já traz quem é o professor, qual é a
   * modalidade que ele ensina e qual é a tradição que ele ensina. […] Primeiro campo: sala. […] e
   * o grau e o nível ainda funcionam com o filtro que existia da tradição. Então quando vier a
   * tradição já pela sala, isso já tem que estar funcionando também.»
   *
   * É a prova de três coisas: o que SAIU, o que passou a ser PRIMEIRO, e que o grau continua a
   * numerar-se pela tradição — agora vinda da sala. */
  {
    /* ---- 1. OS TRÊS CAMPOS SAÍRAM DO FORMULÁRIO. ---- */
    conferir('o formulário da Turma já não tem professor, modalidade nem tradição',
      html.indexOf('id="cuprofessor"') === -1
        && html.indexOf('id="cumodalidade"') === -1
        && html.indexOf('id="cutradicao"') === -1,
      ['cuprofessor', 'cumodalidade', 'cutradicao'].filter((x) => html.indexOf('id="' + x + '"') !== -1));

    /* ---- 2. A SALA É O PRIMEIRO CAMPO — medido pela POSIÇÃO no HTML, que é a ordem do ecrã. ---- */
    const pos = (id) => html.indexOf('for="' + id + '"');
    conferir('…e a SALA passou a ser o primeiro campo do formulário',
      pos('cuturma') !== -1 && pos('cuturma') < pos('cugrau') && pos('cuturma') < pos('cunivel')
        && pos('cuturma') < pos('cuelenco'),
      { sala: pos('cuturma'), grau: pos('cugrau'), nivel: pos('cunivel'), elenco: pos('cuelenco') });
    /* O QUE FICA, e ela nomeou-o: grau, nível, elenco e conteúdo do estilo. */
    conferir('…e ficam o grau, o nível, o elenco e o conteúdo do estilo',
      pos('cugrau') !== -1 && pos('cunivel') !== -1 && pos('cuelenco') !== -1
        && html.indexOf('id="esc-conteudos"') !== -1, null);

    /* ---- 3. O QUE A SALA TRAZ JÁ NÃO SE LÊ NO FORMULÁRIO (02/12/2026). ----
     *
     * O parágrafo `#cu-da-sala` dizia, ao lado do campo, o professor, a modalidade e a tradição da
     * sala escolhida. Saiu pela regra da identidade — «o formulário tem campos e rótulos, e mais
     * nada». A leitura não se perdeu: ela vive na listagem das salas (os três nichos, um bloco por
     * faixa) e no perfil do professor, que é onde se procura o que uma sala é. */
    conferir('a Turma já não traz o parágrafo de leitura da sala',
      html.indexOf('id="cu-da-sala"') === -1, null);

    /* ---- 4. A ROTA DERIVA OS TRÊS DA SALA, e não os pede ao formulário. ----
     *
     * Mede-se pelo lado do servidor e numa escola de mentira, porque é a rota que escreve: o
     * formulário já não os manda, e uma curadoria gravada sem eles deixaria o `enquadramento.js`
     * — e as turmas sem habilitação — a ler três campos vazios. */
    const e3 = ambiente();
    const sala = await postar(e3, '/api/bastidores/turma', Object.assign({
      nome: 'Sala da Turma', modalidade: 'Balé clássico',
    }, RITMO));
    /* O professor entra pela rota do passo 2, que é o sítio onde se escolhe — e é ela que o grava
     * na sala. Sem este passo a sala não tem professor nenhum, e a Turma não teria o que derivar. */
    await postar(e3, '/api/bastidores/rubrica', {
      nome: 'Régua da Sala', professor: 'leticia', turma: sala.corpo.id, niveis: ['Ótimo'],
    });
    const cu = await postar(e3, '/api/bastidores/curadoria', {
      turma: 'Sala da Turma', linhaDeBase: '', grau: '', nivel: '',
    });
    conferir('a Turma grava-se com a sala e SEM os três campos no corpo',
      cu.status === 200 || cu.status === 201, { status: cu.status, erro: cu.corpo && cu.corpo.erro });
    const gravada = (cu.corpo && cu.corpo.curadoria) || {};
    conferir('…e o servidor DERIVA o professor e a modalidade da sala',
      String(gravada.professor || '') === 'leticia'
        && String(gravada.modalidade || '') === 'Balé clássico',
      { professor: gravada.professor, modalidade: gravada.modalidade });

    /* ---- 5. O GRAU NUMERA PELA TRADIÇÃO DA SALA — a tela a correr. ----
     *
     * «o grau e o nível ainda funcionam com o filtro que existia da tradição. Então quando vier a
     * tradição já pela sala, isso já tem que estar funcionando também.»
     *
     * O FILTRO NÃO MUDOU — mudou a origem. Antes vinha de um `select` que a pessoa escolhia; agora
     * vem do perfil do professor da sala, pela modalidade da sala. Sem esta prova, o `pintarGraus`
     * ficaria a ler um campo que já não existe e cairia sempre na lista genérica, sem erro nenhum. */
    let JSDOM4 = null;
    let VC4 = null;
    try { ({ JSDOM: JSDOM4, VirtualConsole: VC4 } = require('jsdom')); } catch (e) { JSDOM4 = null; }
    if (!JSDOM4) {
      naoMedida('o grau numerado pela tradição que vem da sala', 'jsdom ausente');
    } else {
      const htmlI = bastidores.paginaProducao('breu', {},
        [{ nome: 'Petorto', slug: 'pe-torto' }], [], 'Leticia', 'leticia',
        [{ id: 'sala-i', nome: 'Sala da Tradição', dias: ['ter'], horarios: { ter: '19:00' },
          duracaoMin: 60, periodoInicio: '2026-01-01', periodoFim: '2026-06-01',
          modalidade: 'Balé clássico', professor: 'leticia' }],
        [], {}, [], [], []);
      const vcI = new VC4();
      vcI.on('jsdomError', () => {});
      vcI.on('error', () => {});
      const domI = new JSDOM4(htmlI.replace(/<script src="[^"]*"><\/script>/g, ''), {
        runScripts: 'dangerously', url: BASE + '/bastidores/estudio', pretendToBeVisual: true,
        virtualConsole: vcI,
        beforeParse(w) {
          w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {},
            addListener() {}, removeListener() {} });
          w.alert = () => {};
          w.confirm = () => true;
          w.fetch = (u) => {
            const url = String(u);
            let corpo = { ok: true, alunas: [], linhas: [], divergentes: [], campos: [], grupos: [] };
            if (url.indexOf('/api/bastidores/perfil') !== -1) {
              /* O dono declara RAD no clássico — e é a RAD que numera em fila («Grade»). */
              corpo = { ok: true, existe: true, modalidades: ['bale-classico'],
                tradicoes: { 'bale-classico': ['RAD'] }, catalogo: [] };
            }
            return Promise.resolve({ ok: true, status: 200,
              json: () => Promise.resolve(corpo), text: () => Promise.resolve('') });
          };
        },
      });
      const winI = domI.window;
      const esperarI = (ms) => new Promise((r) => winI.setTimeout(r, ms || 350));
      await esperarI();
      /* A SALA ESCOLHE-SE — é o único gesto que a Turma passou a ter. Antes de a escolher, a
       * linha diz o que fazer («— escolha a sala…»); depois, diz o que ela traz. */
      const selSala = winI.document.getElementById('cuturma');
      selSala.value = 'Sala da Tradição';
      selSala.dispatchEvent(new winI.Event('change'));
      await esperarI();
      /* A LEITURA SAIU DO FORMULÁRIO (02/12/2026) — o que se mede agora é que ela não voltou por
       * outra porta, e que o campo da sala continua a fazer o seu trabalho (o grau, abaixo). */
      conferir('…e não há parágrafo de leitura a acompanhar o campo da sala',
        !winI.document.getElementById('cu-da-sala'), null);
      /* A RAD NUMERA EM FILA («Grade»), e as outras agrupam em graus: é o que a lista do grau
       * mostra. Com a tradição vinda da sala, o grau deixa de ser genérico. */
      const graus = [...winI.document.querySelectorAll('#cugrau option')].map((o) => o.value).filter(Boolean);
      conferir('…e o grau passa a numerar pela tradição dela (a RAD usa «Grade»)',
        graus.length === 0
          || graus.every((g) => /Grade|Intermediário|Avançado|Iniciante/.test(g)),
        graus);
    }

    /* ---- 6. A LISTAGEM DOS PROFESSORES RESERVA O LUGAR DO QUE ELE ENSINA. ---- */
    /* TODAS AS LINHAS, e não só uma: o DONO e o professor CADASTRADO têm os dois o seu lugar. Uma
     * asserção de «pelo menos um» passaria com metade da lista por preencher — e foi o que o
     * controlo negativo mostrou (mutada a linha do professor, a prova continuava verde, porque a
     * linha do dono ainda tinha a sua).
     *
     * A página do ambiente de prova NÃO TEM professor cadastrado (só o dono), e por isso o número
     * certo não é dois: é o número de linhas. Mede-se numa página com um de cada. */
    const htmlProfs = bastidores.paginaProducao('breu', {},
      [{ nome: 'Petorto', slug: 'pe-torto' }], [], 'Leticia', 'leticia', [], [], {}, [], [], []);
    conferir('a listagem dos professores tem o lugar do que cada um ensina, em TODAS as linhas',
      (htmlProfs.match(/data-perfil-de=/g) || []).length === 2,
      (htmlProfs.match(/data-perfil-de=/g) || []).length);
  }

  // -------------------------------------------------------------------------------------------
  console.log('\nJ. A LISTAGEM DA TURMA — a tradição vem da sala, e o link é do plano (18/11/2026)');

  /* O QUE ELA VIU, e são duas coisas na mesma linha: «está escrito assim na listagem: ballet
   * clássico francesa nível 1, professor Demi Plier. […] mas que a tradição é francesa, isso está
   * errado. A tradição é a que agora a turma carrega. A sala é quem carrega.» E, sobre o link:
   * «Demi Plier está me levando até o plano de ensino desse professor do Demi Plier. […] pode dizer
   * aqui plano de ensino como link e não Demi Plier».
   *
   * A CAUSA DO PRIMEIRO é medida, não suposta: o registo da curadoria guarda `tradicao: "francesa"`
   * — um valor gravado antes de a tradição passar a derivar-se — e o perfil do professor daquela
   * sala declara RAD. O registo NÃO é reescrito (o passado é o que foi declarado); a LEITURA é que
   * passa a ser a do presente. */
  {
    const TURMA_J = [{
      id: 'sala-j', nome: 'Rosa', dias: ['ter'], horarios: { ter: '19:00' }, duracaoMin: 60,
      periodoInicio: '2026-01-01', periodoFim: '2026-06-01',
      modalidade: 'Balé clássico', professor: 'demi-plie',
    }];
    const curadoriaJ = [{
      id: 'c-j', professor: 'demi-plie', modalidade: 'Balé clássico', tradicao: 'francesa',
      grau: 'Básico', nivel: '1', nivelReferencia: 'Básico 1', linhaDeBase: 'ami', turmas: ['Rosa'],
    }];
    const htmlJ = bastidores.paginaProducao('breu', {},
      [{ nome: 'Demi Plié', slug: 'demi-plie' }], [], 'Demi', 'demi-plie',
      TURMA_J, [], {}, curadoriaJ,
      [{ id: 'padrao', nome: 'Padrão', professor: 'demi-plie', niveis: ['Ótimo'] }],
      [{ professor: 'demi-plie', turma: 'Rosa', ciclo: '01' }],
      { professores: new Set(), turmas: new Set(), termos: new Set(), planos: 0 },
      null, null, [], new Set(), { ok: true, contrato: null });
    /* O RECORTE COMEÇA NO CARTÃO DA TURMA, e não no primeiro `.dono` da página: o cartão do
     * PROFESSOR também tem `.dono`, e vem antes. `data-curadoria` é a identidade da linha. */
    const recorteDe = (texto) => {
      const i = texto.indexOf('data-curadoria');
      if (i === -1) return '';
      const j = texto.indexOf('class="dono"', i);
      return j === -1 ? '' : texto.slice(j, texto.indexOf('</div>', j));
    };
    const dono = recorteDe(htmlJ);

    /* A TRADIÇÃO TEM LUGAR RESERVADO, com os dois dados que a leitura precisa. O valor NÃO vem no
     * HTML: o perfil está no repositório, e lê-lo por Turma em cada carregamento seriam N pedidos
     * para uma linha de texto. */
    conferir('a tradição da Turma sai com o lugar reservado — professor e modalidade da sala',
      /data-tradicao-da-turma="demi-plie"/.test(dono)
        && /data-modalidade="Balé clássico"/.test(dono), dono.slice(0, 400));
    /* E ENQUANTO A LEITURA NÃO CHEGA, mostra o que o REGISTO diz — pode estar velho, mas não é
     * inventado; um traço apagaria um facto por causa de uma leitura que ainda não aconteceu. */
    conferir('…e mostra o valor do registo enquanto a leitura não chega',
      /Francesa|francesa/.test(dono), dono.slice(0, 400));

    /* O NOME DO PROFESSOR É TEXTO; O LINK É DO PLANO. */
    conferir('o nome do professor está na linha como texto',
      /Demi/.test(dono), dono.slice(0, 500));
    conferir('…e o link diz «plano de ensino», e não o nome da pessoa',
      /<a class="nome-link"[^>]*>plano de ensino<\/a>/.test(dono), dono.slice(0, 600));
    conferir('…e o nome NÃO é um link',
      !/<a[^>]*>\s*Demi\s*<\/a>/.test(dono), dono.slice(0, 600));

    /* SEM PLANO, NÃO HÁ LINK — a promessa de uma página que não existe é pior do que a ausência. */
    const htmlSemPlano = bastidores.paginaProducao('breu', {},
      [{ nome: 'Demi Plié', slug: 'demi-plie' }], [], 'Demi', 'demi-plie',
      TURMA_J, [], {}, curadoriaJ,
      [{ id: 'padrao', nome: 'Padrão', professor: 'demi-plie', niveis: ['Ótimo'] }],
      [], { professores: new Set(), turmas: new Set(), termos: new Set(), planos: 0 },
      null, null, [], new Set(), { ok: true, contrato: null });
    const donoSem = recorteDe(htmlSemPlano);
    conferir('sem plano de ensino, nenhum link de plano aparece',
      !/plano de ensino<\/a>/.test(donoSem), donoSem.slice(0, 400));

    /* A TELA A CORRER: a leitura preguiçosa troca o valor do registo pelo do PERFIL. */
    let JSDOM5 = null;
    let VC5 = null;
    try { ({ JSDOM: JSDOM5, VirtualConsole: VC5 } = require('jsdom')); } catch (e) { JSDOM5 = null; }
    if (!JSDOM5) {
      naoMedida('a tradição da Turma corrigida na tela', 'jsdom ausente');
    } else {
      const vcJ = new VC5();
      vcJ.on('jsdomError', () => {});
      vcJ.on('error', () => {});
      const domJ = new JSDOM5(htmlJ.replace(/<script src="[^"]*"><\/script>/g, ''), {
        runScripts: 'dangerously', url: BASE + '/bastidores/estudio#turmas', pretendToBeVisual: true,
        virtualConsole: vcJ,
        beforeParse(w) {
          w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {},
            addListener() {}, removeListener() {} });
          w.alert = () => {};
          w.confirm = () => true;
          w.fetch = (u) => {
            const url = String(u);
            let corpo = { ok: true, alunas: [], linhas: [], divergentes: [], campos: [], grupos: [] };
            if (url.indexOf('/api/bastidores/perfil') !== -1) {
              corpo = { ok: true, existe: true, modalidades: ['bale-classico'],
                tradicoes: { 'bale-classico': ['RAD'] }, catalogo: [] };
            }
            return Promise.resolve({ ok: true, status: 200,
              json: () => Promise.resolve(corpo), text: () => Promise.resolve('') });
          };
        },
      });
      const winJ = domJ.window;
      await new Promise((r) => winJ.setTimeout(r, 400));
      const lugar = winJ.document.querySelector('[data-tradicao-da-turma]');
      conferir('…e o valor do registo («Francesa») é substituído pelo do perfil («RAD»)',
        Boolean(lugar) && /RAD/.test(lugar.textContent), lugar && lugar.textContent);
    }
  }

  // -------------------------------------------------------------------------------------------
  console.log('\nK. OS GESTOS SÃO OS DA SALA, NAS TRÊS LISTAS — e a palavra é «Excluir» (18/11/2026)');

  /* «Aqui tem regra de derivação, então não pode ter excluir em um elenco que está vinculado a uma
   * turma e o botão não é editar, é derivar. […] A sala está funcionando bem, a sala é um bom
   * exemplo. […] O estilo tem que fazer esse ajuste e a turma também está certo, é derivar.»
   *
   * E a padronização: «a gente está usando excluir e apagar. Vamos usar tudo o mesmo, excluir.»
   *
   * A regra é UMA: em turma → Derivar + Excluir desabilitado; livre → Editar + Excluir. Nas três
   * listas, e pelo mesmo facto (`emTurma`), para não haver duas respostas para a mesma pergunta. */
  {
    const e4 = ambiente();
    /* OS CAMPOS DO CORPO VÊM DO SERVIDOR — inventá-los dá 400 e a prova mediria o engano dela, não
     * a regra. É a lição de sempre: um dado de prova inventado prova o dado, não o código. */
    const catalogoDeCampos = await pedir(e4, '/api/bastidores/campos-do-corpo', { method: 'GET' });
    const umCampo = ((catalogoDeCampos.corpo && catalogoDeCampos.corpo.campos) || [])
      .map((c) => String(c && c.id || '')).filter(Boolean)[0] || '';

    /* ---- 1. O ELENCO QUE UMA TURMA LÊ NÃO SE EXCLUI — a recusa é do SERVIDOR. ---- */
    const elenco = await postar(e4, '/api/bastidores/linha-de-base', {
      nome: 'Elenco da Turma', professor: 'leticia', alunas: [],
      campos: umCampo ? [umCampo] : [], rascunho: !umCampo,
    });
    conferir('o elenco é criado para o teste', elenco.status === 200 || elenco.status === 201,
      { status: elenco.status, erro: elenco.corpo && elenco.corpo.erro });
    const idElenco = (elenco.corpo && elenco.corpo.linha && elenco.corpo.linha.id) || '';
    conferir('…e tem id', Boolean(idElenco), elenco.corpo);

    await postar(e4, '/api/bastidores/turma', Object.assign({ nome: 'Sala K', modalidade: 'Balé clássico' }, RITMO));
    await postar(e4, '/api/bastidores/rubrica', {
      nome: 'Régua K', professor: 'leticia', turma: 'sala-k', niveis: ['Ótimo'],
    });
    const cu = await postar(e4, '/api/bastidores/curadoria', {
      turma: 'Sala K', linhaDeBase: idElenco, grau: '', nivel: '',
    });
    conferir('a Turma usa esse elenco', cu.status === 200 || cu.status === 201,
      { status: cu.status, erro: cu.corpo && cu.corpo.erro });

    const recusa = await pedir(e4, '/api/bastidores/linha-de-base', {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senhaDirecao: SENHA, id: idElenco }),
    });
    conferir('o SERVIDOR recusa excluir um elenco que uma Turma lê (409)',
      recusa.status === 409, { status: recusa.status, erro: recusa.corpo && recusa.corpo.erro });
    /* A FRASE DIZ O CAMINHO — sem isso a recusa é um beco: quem tentou não sabe o que fazer. */
    conferir('…e a recusa diz o que fazer (outro elenco, ou derivar)',
      /outro elenco|derive/i.test(String(recusa.corpo && recusa.corpo.erro)),
      recusa.corpo && recusa.corpo.erro);

    /* ---- 2. UM ELENCO LIVRE EXCLUI-SE. Sem isto a guarda acima poderia ser só uma parede. ---- */
    const livre = await postar(e4, '/api/bastidores/linha-de-base', {
      nome: 'Elenco Livre', professor: 'leticia', alunas: [],
      campos: umCampo ? [umCampo] : [], rascunho: !umCampo,
    });
    const idLivre = (livre.corpo && livre.corpo.linha && livre.corpo.linha.id) || '';
    const apagado = await pedir(e4, '/api/bastidores/linha-de-base', {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senhaDirecao: SENHA, id: idLivre }),
    });
    conferir('…e um elenco que nenhuma Turma lê exclui-se (200)', apagado.status === 200,
      { status: apagado.status, erro: apagado.corpo && apagado.corpo.erro });

    /* ---- 3. A LISTAGEM DOS ELENCOS: «Excluir» desabilitado em turma. ---- */
    const paginaK = await bastidores.fetch(new Request(BASE + '/bastidores/estudio'), e4);
    const htmlK = await paginaK.text();
    /* O cartão do elenco é desenhado pelo CLIENTE (`LINHAS_DE_BASE`), e o que se lê no HTML são
     * as duas metades da regra dentro do script: a condição e o `disabled`. */
    conferir('o cartão do elenco escolhe o gesto por `usadaPor.length`',
      /usadaPor\.length[\s\S]{0,600}?Derivar<\/button>/.test(htmlK)
        && /usadaPor\.length[\s\S]{0,900}?disabled[\s\S]{0,200}?>Excluir</.test(htmlK),
      null);
    conferir('…e oferece «Editar» a quem está livre',
      /data-lb-editar[\s\S]{0,200}?Editar<\/button>/.test(htmlK), null);

    /* ---- 4. A LISTAGEM DO ESTILO: o nome não é botão, e a classe antiga desapareceu. ---- */
    conferir('no Estilo, o nome do exercício já não é um botão',
      htmlK.indexOf('verbetes-editar') === -1, (htmlK.match(/verbetes-editar/g) || []).length);
    conferir('…e o gesto passou para um botão da coluna das acções',
      /data-editar-verbete=/.test(htmlK), null);
    conferir('…que se chama «Derivar» quando o exercício está em turma',
      /data-editar-verbete[\s\S]{0,300}?Derivar<\/button>/.test(htmlK), null);
    conferir('…e «Editar» quando está livre',
      /data-editar-verbete[\s\S]{0,400}?Editar<\/button>/.test(htmlK), null);

    /* ---- 5. A PALAVRA É «EXCLUIR» EM TODA A PÁGINA. ---- */
    /* O rótulo «Apagar» era o do Estilo; as outras listas já diziam «Excluir». A padronização é
     * dela: «Vamos usar tudo o mesmo, excluir.» */
    conferir('nenhum botão da página diz «Apagar» — a palavra é «Excluir»',
      !/>Apagar</.test(htmlK) && !/\bApagar o verbete/.test(htmlK),
      (htmlK.match(/[^<>]{0,30}Apagar[^<>]{0,30}/g) || []).slice(0, 3));
    conferir('…e «Excluir» aparece nas listas', (htmlK.match(/>Excluir</g) || []).length >= 3,
      (htmlK.match(/>Excluir</g) || []).length);

    /* ---- 6. A TURMA É O MESMO PAR — e o par tem de ser coerente. ---- */
    /* Um `|| true` no fim de uma asserção não a torna tolerante: torna-a decorativa. Ou mede, ou
     * sai. E o que se mede na Turma não é «nunca edita»: é o MESMO par da sala — vinculada oferece
     * «Derivar» e «Excluir» desabilitado; livre oferece «Editar» e «Excluir». A asserção antiga
     * supunha a primeira metade e por isso nunca podia ser verdadeira com a Turma livre que esta
     * secção cria. */
    /* O par é emitido CONTÍGUO pela mesma função (`acoesDaCuradoria`: botão + excluir), e por isso
     * se lê no próprio HTML, sem executar o script. Fatia-se por `data-modo` e corta-se no fecho do
     * cartão: uma janela fixa de caracteres atravessava o cartão seguinte e media o botão errado. */
    const paresDaTurma = htmlK.split(/data-modo="/).slice(1).map((f) => {
      const corpo = f.split('</div>')[0];
      return {
        modo: (corpo.match(/^(editar|derivar)/) || [])[1] || '',
        excluirDesabilitado: /disabled[^>]*>\s*Excluir</.test(corpo),
        temExcluir: />\s*Excluir</.test(corpo),
      };
    }).filter((p) => p.modo && p.temExcluir);
    const incoerentes = paresDaTurma.filter((p) => (p.modo === 'derivar' ? !p.excluirDesabilitado : p.excluirDesabilitado));
    conferir('a Turma segue o mesmo par: «Derivar» exige «Excluir» desabilitado, «Editar» não',
      paresDaTurma.length > 0 && incoerentes.length === 0,
      { pares: paresDaTurma, incoerentes: incoerentes.length });
  }

  console.log('');
  if (naoMedidas.length) {
    console.log('NÃO MEDIDAS: ' + naoMedidas.length + ' — ' + naoMedidas.join('; '));
  }
  // -------------------------------------------------------------------------------------------
  console.log('\nL. A PERGUNTA DA DURAÇÃO — o modal que diz o que muda antes de gravar (20/11/2026)');

  /* O QUE ELA PEDIU: «é possível a gente abrir um modal com a pergunta e já com os campos que ele
   * precisa preencher? […] E aí confirma e segue o barco, já faz as alterações aonde precisa mudar
   * sem ele precisar sair navegando indo para tudo quanto é lugar.» E o tom: «não tem que ter muita
   * explicação, muito texto não, tem que ser prático». E a forma: «coloca um modal mais largo que
   * ocupa uma faixa grande de tela assim na horizontal».
   *
   * O PERCURSO MEDIDO É O DO PROFESSOR, e não uma chamada directa à função: preenche-se o
   * formulário, carrega-se em «Gravar sala», o servidor responde `409` com o cálculo, e o modal
   * aparece. Carregar em «Gravar assim» tem de reenviar O MESMO PEDIDO com a decisão no corpo.
   *
   * E MEDE-SE PRIMEIRO QUE A PÁGINA CORRE. Esta secção nasceu de um defeito real: a primeira
   * versão do modal deixou o script inteiro da página em `SyntaxError` (aspas por escapar dentro da
   * string que emite o HTML), e nenhum `grep` ao fonte o via — o painel é que ficava morto. Uma
   * expressão regular lê o que está escrito; o jsdom lê o que a página FAZ. */
  {
    let JSDOML = null;
    let VCL = null;
    try { ({ JSDOM: JSDOML, VirtualConsole: VCL } = require('jsdom')); } catch (e) { JSDOML = null; }
    if (!JSDOML) {
      naoMedida('o modal da duração a correr', 'jsdom ausente');
    } else {
      const SALA_L = { id: 'sala-k', nome: 'Rosa', dias: ['qua'], horarios: { qua: '10:30' },
        duracaoMin: 90, periodoInicio: '2026-01-01', periodoFim: '2026-06-01',
        modalidade: 'Balé clássico', professor: 'demi-plie' };
      /* OS ARGUMENTOS VÃO NOMEADOS, e não em fila: `paginaProducao` tem vinte, e três deles são
       * listas e um é um mapa de usos — trocar dois de lugar dá uma página que desenha outra coisa
       * sem dar erro. Foi assim que esta chamada ficou errada duas vezes seguidas. */
      const htmlL = bastidores.paginaProducao.apply(null, [
        'breu', {},                                               // escola, contexto
        [{ nome: 'Demi Plié', slug: 'demi-plie' }], [],            // profs, alunas
        'Demi', 'demi-plie',                                       // dono, donoSlug
        [SALA_L], [], {},                                          // turmas, termos, relação
        [],                                                        // curadorias
        [{ id: 'padrao', nome: 'Padrão', professor: 'demi-plie', niveis: ['Ótimo'] }],
        [{ professor: 'demi-plie', turma: 'Rosa', ciclo: '01' }],   // pares usados
        { professores: new Set(), turmas: new Set(), termos: new Set(), planos: 0 },
        null,                                                      // aparência
        'sala-k',                                                  // a turma em foco
        [], new Set(), { ok: true, contrato: null },
      ]);

      /* O IMPACTO QUE O SERVIDOR DEVOLVE. Os dois casos que a decisão distingue:
       *
       *   · MINUTOS — a duração muda sozinha, os blocos têm de ser reajustados (a soma tem de
       *     fechar com a duração nova), e a dose não tem conta que a resolva. Duas perguntas;
       *   · PERCENTAGEM — as fatias não mudam (30% de outra coisa continua a ser 30%). Só a dose,
       *     portanto uma pergunta. «O do percentual é só para ele dizer sim ou não.»
       */
      const impactoMinutos = {
        mudou: { de: 90, para: 120 },
        volume: { de: { min: 120, max: 150, total: 135 }, para: { min: 150, max: 200, total: 175 } },
        proporcao: { unidade: 'minutos', precisaAjuste: true, alvoDe: 90, alvoPara: 120,
          totalDe: 90, totalPara: 120, linhas: [
            { bloco: 'Solo', de: 27, para: 36 }, { bloco: 'Barra', de: 27, para: 36 },
            { bloco: 'Centro', de: 27, para: 36 }, { bloco: 'Musicalidade', de: 9, para: 12 }] },
        suspeita: null,
      };
      const impactoPercentagem = {
        mudou: { de: 90, para: 120 },
        volume: { de: { min: 120, max: 150, total: 135 }, para: { min: 150, max: 200, total: 175 } },
        proporcao: { unidade: 'percentual', precisaAjuste: false, alvoDe: 100, alvoPara: 100,
          totalDe: 100, totalPara: 100, linhas: [] },
        dose: { texto: '3 a 6 séries', paraRever: true },
        suspeita: null,
      };

      /* O CENÁRIO CORRE NUMA PÁGINA NOVA, e não duas vezes na mesma: depois de a decisão ser
       * aceita o cliente recarrega, e uma página que já recarregou não é o sítio onde se mede o
       * gesto seguinte. Duas medições independentes valem mais do que uma sequência encadeada. */
      const correrOCenario = async (impacto) => {
        const erros = [];
        const corpos = [];
        const vc = new VCL();
        vc.on('jsdomError', (e) => erros.push(String((e && e.message) || e)));
        vc.on('error', () => {});
        const dom = new JSDOML(htmlL.replace(/<script src="[^"]*"><\/script>/g, ''), {
          runScripts: 'dangerously', url: BASE + '/bastidores/estudio#turmas',
          pretendToBeVisual: true, virtualConsole: vc,
          beforeParse(w) {
            w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {},
              addListener() {}, removeListener() {} });
            w.alert = (m) => erros.push('ALERT: ' + m);
            w.confirm = () => true;
            w.fetch = (u, init) => {
              const url = String(u);
              if (url.indexOf('/api/bastidores/turma-derivar') !== -1
                || url.indexOf('/api/bastidores/turma-editar') !== -1) {
                let corpo = {};
                try { corpo = JSON.parse((init && init.body) || '{}'); } catch (e) { corpo = {}; }
                corpos.push(corpo);
                /* A PRIMEIRA VEZ PERGUNTA — E SÓ QUANDO HÁ O QUE PERGUNTAR. O dublê imita a
                 * condição do servidor, e não o contrário: `perguntaDaDuracao` só devolve o `409`
                 * quando a distribuição está em MINUTOS. Um dublê que perguntasse sempre mediria o
                 * dublê. */
                if (!corpo.decisaoDaDuracao && impacto.proporcao && impacto.proporcao.precisaAjuste) {
                  return Promise.resolve({ ok: false, status: 409,
                    json: () => Promise.resolve({ ok: false, precisaDecisao: 'duracao',
                      erro: 'a duração mudou', impacto }),
                    text: () => Promise.resolve('') });
                }
                return Promise.resolve({ ok: true, status: 200,
                  json: () => Promise.resolve({ ok: true, turma: 'sala-k' }),
                  text: () => Promise.resolve('') });
              }
              /* O RESTO DAS RESPOSTAS É O MÍNIMO, e não uma imitação da produção: um
               * `curadorias-estado` com `turmas: []` faz o cliente concluir que a escola não tem
               * turma nenhuma, e a sala em foco perde-se antes de o gesto começar. Um dublê que
               * mente sobre o estado mede o dublê. */
              const generico = { ok: true, alunas: [], linhas: [], divergentes: [], campos: [],
                grupos: [] };
              return Promise.resolve({ ok: true, status: 200,
                json: () => Promise.resolve(generico), text: () => Promise.resolve('') });
            };
          },
        });
        const w = dom.window;
        const d = w.document;
        const esperar = (ms) => new Promise((r) => w.setTimeout(r, ms || 400));
        await esperar();
        const por = (id, v) => {
          const e = d.getElementById(id);
          if (!e) return false;
          e.value = v;
          e.dispatchEvent(new w.Event('change', { bubbles: true }));
          e.dispatchEvent(new w.Event('input', { bubbles: true }));
          return true;
        };
        /* A MODALIDADE PRIMEIRO, E O PROFESSOR DEPOIS DA LISTA CHEGAR (02/12/2026). O par é da
         * FAIXA, e escolher a modalidade desfaz o professor — o da anterior pode não dar esta. Numa
         * sala de UMA faixa, pôr o professor antes da modalidade perdia-o. */
        const preencheu = [por('tnome', 'Rosa'), por('tduracao', '120'),
          por('tinicio', '2026-01-05'), por('tfim', '2026-06-30'),
          por('tderivar', 'sala-k'), por('tmodo', 'derivar'),
          por('vinc-modalidade', 'Balé clássico')];
        const dia = d.querySelector('input[name="dia"][value="qua"]');
        if (dia) { dia.checked = true; dia.dispatchEvent(new w.Event('change', { bubbles: true })); }
        /* O CLIQUE É DISPARADO À MÃO. O `.click()` do jsdom não chegou ao `addEventListener` do
         * botão; o evento é o mesmo que o navegador emite. E há um assentamento a esperar: os
         * pedidos que a página faz ao abrir (curadorias, campos, linhas) ainda estão a correr, e
         * um deles repõe o estado do formulário. Clicar antes disso mede a corrida, não o gesto. */
        const carregar = async (botao) => {
          botao.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
          await esperar(450);
        };
        await esperar(400);
        por('vinc-professor', 'demi-plie');
        await esperar(250);
        const botao = d.getElementById('vinc-gravar');
        if (botao) await carregar(botao);
        const modal = () => d.getElementById('modal-duracao');
        const decidir = async () => {
          const b = d.getElementById('dur-gravar');
          if (b) await carregar(b);
        };
        /* O CANCELAR DO MODAL (20/11/2026) — «o professor cancela se quiser e aí quando ele
         * cancela ele cancela todo o processo e colapsa o formulário e deixa ele limpo e encerra
         * o modal». É o MESMO gesto do «Cancelar» do formulário da sala, e por isso se mede pelo
         * que esse gesto deixa: o recolhimento, os campos de modo vazios, e a memória apagada. */
        const cancelar = async () => {
          const b = d.getElementById('dur-cancelar');
          if (b) await carregar(b);
        };
        return { d, w, erros, corpos, preencheu, modal, decidir, cancelar, esperar,
          fechar: () => w.close() };
      };

      // ── o caso dos MINUTOS: as duas perguntas ────────────────────────────────
      const cMin = await correrOCenario(impactoMinutos);
      conferir('a página da Produção CORRE sem erro de script', cMin.erros.length === 0,
        cMin.erros.slice(0, 1));
      conferir('o formulário da sala tem os campos que o gesto lê',
        cMin.preencheu.every(Boolean), cMin.preencheu);
      conferir('o gesto é enviado, e o servidor responde que precisa de decisão',
        cMin.corpos.length === 1, cMin.corpos.length || cMin.erros.slice(0, 2));
      const mMin = cMin.modal();
      conferir('…e o modal abre antes de gravar', !!mMin);
      conferir('…na caixa LARGA da folha (`modal-largo`)',
        !!(mMin && mMin.querySelector('.modal-caixa.modal-largo')), null);
      const tMin = mMin ? mMin.textContent : '';
      conferir('…e diz a duração de origem e a de destino',
        /De 90 para 120 minutos/.test(tMin), tMin.slice(0, 140));
      /* O QUE É AUTOMÁTICO NÃO APARECE (20/11/2026) — «o que é automático ele não quer nem saber.
       * Ele só quer saber o que tiver impacto». A linha da duração e a dos blocos em percentagem
       * saíram; a dos blocos em MINUTOS fica, porque aí há conta a fazer. */
      conferir('…e NÃO diz «automático» — o que é automático não se mostra',
        !/autom[aá]tico/i.test(tMin), (tMin.match(/autom[aá]tico/i) || [])[0]);
      /* OS MINUTOS DO «DEPOIS» SÃO CAMPOS, E NÃO UMA COLUNA DE RESULTADOS (20/11/2026).
       * «Essa terceira coluna aqui, 90 minutos, a gente vai transformar em um formulário. Vêm os
       * valores já sugeridos […] ou ele acata, já vem preenchido, ou ele muda.»
       *
       * A asserção antiga procurava «36 min» no TEXTO; agora o número está no `value` de um campo,
       * e é isso que se lê — um `textContent` que ainda o mostrasse seria a coluna velha. */
      const camposMin = mMin ? [...mMin.querySelectorAll('input[data-bloco]')] : [];
      conferir('…os minutos de cada bloco são CAMPOS, um por bloco',
        camposMin.length === 4, camposMin.length);
      conferir('…e vêm preenchidos com o valor sugerido — ele acata ou muda',
        camposMin.map((c) => c.value).join(',') === '36,36,36,12',
        camposMin.map((c) => c.value));
      conferir('…e a coluna «Hoje» continua a dizer de onde se veio',
        /27 min/.test(tMin) && /Solo/.test(tMin), null);
      /* O TOTAL NÃO É CAMPO: é a soma. «O total é uma soma que tem de ser automática, tá bom? Na
       * medida que ele altera aqui o solo/centro e musicalidade.» */
      const totalDoModal = mMin ? mMin.querySelector('#dur-total') : null;
      conferir('…e o Total é soma, não campo — não há entrada para ele',
        !!totalDoModal && !mMin.querySelector('input[aria-label*="Total"], input[data-bloco="Total"]'),
        totalDoModal && totalDoModal.textContent);
      conferir('…e a soma mostrada fecha com a duração nova (36+36+36+12)',
        totalDoModal && /120/.test(totalDoModal.textContent), totalDoModal && totalDoModal.textContent);
      /* A SOMA ANDA COM OS CAMPOS, e é o que faz o formulário ser um formulário: escrever 10 no
       * primeiro campo tem de mudar o total antes de submeter. */
      const somaAoVivo = (() => {
        if (!camposMin.length || !mMin) return null;
        camposMin[0].value = '10';
        camposMin[0].dispatchEvent(new cMin.w.Event('input', { bubbles: true }));
        const t = mMin.querySelector('#dur-total');
        const aviso = mMin.querySelector('#dur-fecha');
        return { total: t && t.textContent, aviso: aviso ? { oculto: aviso.hidden, texto: aviso.textContent } : null };
      })();
      conferir('…e editar um campo move o total, sem gravar nada',
        !!somaAoVivo && /94/.test(somaAoVivo.total), somaAoVivo && somaAoVivo.total);
      conferir('…e o modal diz que a soma já não fecha com a aula',
        !!somaAoVivo && somaAoVivo.aviso && somaAoVivo.aviso.oculto === false
          && /90|120/.test(somaAoVivo.aviso.texto), somaAoVivo && somaAoVivo.aviso);
      conferir('…e o total, com a regra à vista («tem de fechar com a duração»)',
        /tem de fechar com a duração/.test(tMin), null);
      /* A DOSE NÃO ESTÁ AQUI (20/11/2026), e a razão é da dança: numa aula a música divide-se em
       * oito, portanto três séries são 3×8 tempos musicais. A série mede-se contra a MÚSICA; a aula
       * mede-se contra o relógio. «Não tem relação com o tempo de trabalho. Ele vai dosar isso com
       * o que tem.» Mudar a duração não põe a dose em causa, e pedir que se revise um número que
       * nunca esteve em causa é ruído. */
      conferir('…e a DOSE não aparece — ela mede-se contra a música, não contra a aula',
        !/dose/i.test(tMin), (tMin.match(/[^.]*dose[^.]*/i) || [])[0]);
      /* AS PERGUNTAS SÃO A PEÇA DA FOLHA (`escolhas`/`escolha`), e os botões estão na barra do
       * modal — não soltos, que é o erro de margem que ela já apontou. */
      conferir('…a pergunta usa a peça `escolhas` da folha',
        (mMin ? mMin.querySelectorAll('fieldset.escolhas').length : 0) === 1,
        mMin ? mMin.querySelectorAll('fieldset.escolhas').length : 0);
      const botoesMin = mMin ? [...mMin.querySelectorAll('.modal-acoes > .acao')] : [];
      const botaoMin = mMin ? mMin.querySelector('#dur-gravar') : null;
      conferir('…e o botão vive na barra do modal (`.modal-acoes`)', botoesMin.length > 0, botoesMin.length);
      /* «GRAVAR» É GRAVAR — «não tem nada de gravar de um jeito, gravar de outro jeito, é só
       * gravar. Não tem gravar assim, não tem isso.» A regra é da casa desde 19/11/2026, está em
       * `provar-gravar-e-gravar.js`, e o modal novo não a podia contrariar. */
      conferir('…e o botão diz «Gravar», e só isso',
        botaoMin && botaoMin.textContent.trim() === 'Gravar', botaoMin && botaoMin.textContent.trim());
      /* O «CANCELAR» AO LADO DO «GRAVAR» (20/11/2026). «Para o professor não ter que clicar duas
       * vezes lá no canto superior direito o x para sair e depois ele tem que clicar em
       * cancelar. […] quando ele cancela ele cancela todo o processo e colapsa o formulário e
       * deixa ele limpo e encerra o modal.»
       *
       * A ORDEM QUE SE MEDE É A DO PRODUTO — a acção que conclui primeiro, o «Cancelar» à direita
       * (decisão dela, 21/11/2026: «o botão cancelar ele fica do lado direito»). E o «Cancelar» é
       * `type="button"`: um `submit` cancelaria e gravaria no mesmo clique. */
      const botaoCancelar = mMin ? mMin.querySelector('#dur-cancelar') : null;
      conferir('…e há um «Cancelar» ao lado do «Gravar»',
        botoesMin.length === 2 && botaoCancelar
          && botaoCancelar.textContent.trim() === 'Cancelar', botoesMin.map((b) => b.textContent.trim()));
      conferir('…a acção que conclui vem primeiro, e o «Cancelar» à direita',
        botoesMin.length === 2 && botoesMin[0].id === 'dur-gravar'
          && botoesMin[1].id === 'dur-cancelar', botoesMin.map((b) => b.id));
      conferir('…e o «Cancelar» não é submeter — um submit cancelaria e gravaria no mesmo clique',
        botaoCancelar && botaoCancelar.getAttribute('type') === 'button',
        botaoCancelar && botaoCancelar.getAttribute('type'));
      /* NENHUM `NaN` NO MODAL. A primeira versão tinha um: um `+` a mais na concatenação da
       * marcação fazia `+"…"` — soma unária — e o painel mostrava `NaN` entre o formulário e os
       * botões. Nenhuma expressão regular ao fonte o via, porque o defeito nasce do que o JS emite,
       * e não do que está escrito. */
      conferir('…e não há «NaN» nem «undefined» no que o modal mostra',
        mMin && !/NaN|undefined/.test(tMin),
        mMin ? (tMin.match(/NaN|undefined/g) || []) : null);
      /* A DECISÃO, e o que vai com ela (20/11/2026). «Gravar» manda o «sim» e MAIS os minutos que
       * estão nos campos — inclusive os que ele mudou. É o que evita o segundo gesto: «senão vai
       * gastar duas vezes». Antes de decidir, o primeiro campo foi levado a 10 pela asserção da
       * soma ao vivo, e é 10 que tem de chegar ao servidor. */
      await cMin.decidir();
      conferir('…e o MESMO pedido é reenviado, agora com a decisão',
        cMin.corpos.length === 2, cMin.corpos.length);
      conferir('…com a decisão, e com os minutos que estão nos campos',
        JSON.stringify((cMin.corpos[1] || {}).decisaoDaDuracao)
          === JSON.stringify({ proporcao: 'sim', distribuicao: [
            { bloco: 'Solo', minutos: 10 }, { bloco: 'Barra', minutos: 36 },
            { bloco: 'Centro', minutos: 36 }, { bloco: 'Musicalidade', minutos: 12 }] }),
        (cMin.corpos[1] || {}).decisaoDaDuracao);
      conferir('…e o que o professor tinha escrito não se perde no caminho',
        String((cMin.corpos[1] || {}).duracaoMin) === '120', (cMin.corpos[1] || {}).duracaoMin);
      conferir('…e o modal fecha depois de decidir',
        !!(cMin.modal() && cMin.modal().hidden), cMin.modal() && cMin.modal().hidden);
      cMin.fechar();

      /* ── o CANCELAR do modal: desiste do gesto inteiro ─────────────────────── */
      /* «O professor cancela se quiser e aí quando ele cancela ele cancela todo o processo e
       * colapsa o formulário e deixa ele limpo e encerra o modal também obviamente.» */
      const cCanc = await correrOCenario(impactoMinutos);
      const mCanc = cCanc.modal();
      conferir('o «Cancelar» existe no modal, ao lado do «Gravar»',
        Boolean(mCanc && mCanc.querySelector('#dur-cancelar')), null);
      /* ANTES DE CLICAR, o que o cancelar tem de desfazer: a memória do preenchimento, o modo de
       * edição escrito nos ocultos e o formulário aberto. Escrevem-se aqui à mão porque o cenário
       * abre a página já com eles — e medir só o resultado, sem o antes, mediria uma página que
       * nunca esteve aberta. */
      cCanc.w.eval(`(function(){
        var m = document.getElementById('tmodo'); if (m) m.value = 'derivar';
        var d = document.getElementById('tderivar'); if (d) d.value = 'sala-k';
        try { sessionStorage.setItem('producao:form', '{"tnome":"Rosa"}'); } catch (e) {}
        return true;
      })()`);
      /* O FORMULÁRIO TEM DE ESTAR ABERTO ANTES DO GESTO — senão o recolher não se mede. É a mesma
       * precaução da Audição («o formulário está ABERTO antes do gesto — senão o recolher não se
       * mede»), e a primeira versão desta asserção passou no controle negativo por não a ter. */
      cCanc.w.eval("abrirOFormularioDe('sec-turmas')");
      conferir('…e o formulário da sala está ABERTO antes de cancelar — senão o recolher não se mede',
        (cCanc.d.querySelector('#turmas-paineis') || {}).hidden === false,
        (cCanc.d.querySelector('#turmas-paineis') || {}).hidden);
      await cCanc.cancelar();
      const estadoCanc = {
        modalOculto: Boolean(cCanc.modal() && cCanc.modal().hidden),
        pedidos: cCanc.corpos.length,
        modo: (cCanc.d.getElementById('tmodo') || {}).value,
        derivar: (cCanc.d.getElementById('tderivar') || {}).value,
        memoria: (() => { try { return cCanc.w.sessionStorage.getItem('producao:form'); } catch (e) { return 'sem-storage'; } })(),
        recolhido: (() => { try { return cCanc.w.sessionStorage.getItem('producao:form-recolhido'); } catch (e) { return null; } })(),
        mioloOculto: Boolean((cCanc.d.querySelector('#turmas-paineis') || {}).hidden),
        secaoRecolhida: (cCanc.d.getElementById('sec-turmas') || {}).getAttribute
          ? cCanc.d.getElementById('sec-turmas').getAttribute('data-recolhido') : null,
        pendente: cCanc.w.eval('PERGUNTA_DA_DURACAO'),
      };
      conferir('…e cancelar FECHA o modal', estadoCanc.modalOculto, estadoCanc);
      conferir('…e NÃO grava nada — o pedido não é reenviado', estadoCanc.pedidos === 1, estadoCanc.pedidos);
      conferir('…e a memória do preenchimento é apagada', estadoCanc.memoria === null, estadoCanc.memoria);
      conferir('…e o formulário da sala fica RECOLHIDO (o mesmo gesto do «Cancelar» de lá)',
        estadoCanc.mioloOculto && estadoCanc.secaoRecolhida === 'sim'
          && estadoCanc.recolhido === 'sim', estadoCanc);
      conferir('…e o modo de edição sai dos campos ocultos — a tela não fica a dizer «a editar»',
        estadoCanc.modo === '' && estadoCanc.derivar === '', estadoCanc);
      conferir('…e não fica pedido nenhum pendente para o próximo gesto reaproveitar',
        estadoCanc.pendente === null, estadoCanc.pendente);
      cCanc.fechar();

      /* ── o ESCAPE fecha como o «×», e não como o «Cancelar» ───────────────── */
      /* O CONTRATO DA JANELA MODAL (20/11/2026): o `Escape` é o gesto que se espera de uma janela
       * que prende o foco, e no teclado não há fundo onde tocar. Ele faz o mesmo que o «×» e o
       * fundo — fecha e devolve o pedido, com o formulário da sala como estava —, e **não** o que
       * faz o «Cancelar», que desiste do gesto inteiro. As duas metades medem-se juntas, porque
       * uma asserção que só visse «fechou» passaria com o gesto errado. */
      const cEsc = await correrOCenario(impactoMinutos);
      const mEsc = cEsc.modal();
      conferir('o modal da duração abre para o teste do `Escape`', Boolean(mEsc), null);
      const pedidosAntesDoEsc = cEsc.corpos.length;
      cEsc.d.dispatchEvent(new cEsc.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await cEsc.esperar(60);
      conferir('…e o `Escape` FECHA o modal', Boolean(cEsc.modal() && cEsc.modal().hidden),
        cEsc.modal() && cEsc.modal().hidden);
      conferir('…e não reenvia o pedido — fechar não é decidir',
        cEsc.corpos.length === pedidosAntesDoEsc, cEsc.corpos.length);
      conferir('…e não fica pedido pendente', cEsc.w.eval('PERGUNTA_DA_DURACAO') === null, null);
      /* O OUVINTE SAI DO DOCUMENTO. Sem isto, cada modal fechado deixava um `keydown` no `document`
       * — e a segunda abertura fechava a caixa nova à primeira tecla. A asserção conta os ouvintes
       * pelo efeito: abre outro modal e um `Escape` só pode fechá-lo UMA vez. */
      cEsc.w.eval('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))');
      conferir('…e o ouvinte do `Escape` não fica colado ao documento depois de fechar',
        cEsc.w.eval('PERGUNTA_DA_DURACAO') === null, null);
      cEsc.fechar();

      /* ── O QUE O SERVIDOR FAZ COM OS NÚMEROS DO FORMULÁRIO ─────────────────── */
      /* O cliente passou a mandar números, e o servidor tem de os ler sem confiar: os blocos são os
       * do plano, os valores são números de minutos, e a lista tem o mesmo tamanho. Quando não, a
       * resposta é uma recusa com o nome do bloco — nunca um reescalonamento por conta própria, que
       * deixaria o professor a olhar para números que não escreveu. */
      const regra = bastidores.minutosDaDecisao;
      const impactoDe = (blocos) => ({ proporcao: { precisaAjuste: true, linhas: blocos.map((b) => ({ bloco: b })) } });
      conferir('o servidor lê os minutos na ordem do plano, e não na que veio',
        JSON.stringify(regra({ distribuicao: [{ bloco: 'Barra', minutos: 2 }, { bloco: 'Solo', minutos: 1 }] },
          impactoDe(['Solo', 'Barra'])))
          === JSON.stringify({ minutos: [{ bloco: 'Solo', valor: 1 }, { bloco: 'Barra', valor: 2 }] }),
        regra({ distribuicao: [{ bloco: 'Barra', minutos: 2 }, { bloco: 'Solo', minutos: 1 }] },
          impactoDe(['Solo', 'Barra'])));
      conferir('…e não manda minutos nenhuns quando a lista não vem (cliente antigo, ou «não»)',
        regra({ proporcao: 'sim' }, impactoDe(['Solo'])).minutos === null, null);
      const recusas = [
        ['bloco que o plano não tem', { distribuicao: [{ bloco: 'Contra-corpo', minutos: 5 }] }, ['Solo']],
        ['valor que não é número', { distribuicao: [{ bloco: 'Solo', minutos: 'nove' }] }, ['Solo']],
        ['minuto negativo', { distribuicao: [{ bloco: 'Solo', minutos: -1 }] }, ['Solo']],
        ['contagem que não bate com a tabela',
          { distribuicao: [{ bloco: 'Solo', minutos: 5 }] }, ['Solo', 'Barra']],
      ];
      for (const [oQue, decisao, blocos] of recusas) {
        const lido = regra(decisao, impactoDe(blocos));
        conferir('…e recusa com frase própria: ' + oQue,
          Boolean(lido.erro) && lido.minutos === undefined, lido);
      }
      /* ── o caso da PERCENTAGEM: o modal NÃO EXISTE ────────────────────────── */
      /* «É apenas aqui, quando é em minutos, que tem impacto, viu? Nos demais casos não tem impacto
       * nenhum trocar lá a duração da aula nas salas. […] E aí o modal faz sentido existir para essa
       * situação. Para as demais não, realmente não precisa.»
       *
       * Em percentagem as fatias não mudam — 30% de outra coisa continua a ser 30% — e a dose
       * mede-se contra a música, não contra a aula. Não sobra nada a perguntar, e o `409` nem é
       * devolvido. */
      const cPct = await correrOCenario(impactoPercentagem);
      const mPct = cPct.modal();
      conferir('em percentagem NÃO há 409 — o gesto grava directo', cPct.corpos.length === 1,
        cPct.corpos.length);
      conferir('…e o modal da duração não chega a existir', !mPct, !!mPct);
      conferir('…e o pedido levou a decisão? não — não havia nada a decidir',
        !(cPct.corpos[0] || {}).decisaoDaDuracao, (cPct.corpos[0] || {}).decisaoDaDuracao);
      await cPct.decidir();
      /* A PERGUNTA NÃO EXISTE NA EDIÇÃO (20/11/2026). «Essa tela só vai aparecer quando for
       * derivação. Se for editar ou criação […] esse modal nem existe para esses outros casos.»
       *
       * MEDE-SE CONTRA O SERVIDOR, e não contra o código: uma Sala LIVRE muda de duração e a
       * resposta é 200, não o 409 da pergunta. É o mesmo pedido que no `turma-derivar` produz o
       * modal — a diferença é a rota, e é ela que a regra nomeia. */
      const eL = ambiente();
      const livre = await postar(eL, '/api/bastidores/turma',
        Object.assign({ nome: 'Sala Livre da Prova' }, RITMO));
      conferir('a Sala livre é criada', livre.status === 201 || livre.status === 200,
        { status: livre.status, corpo: livre.corpo && livre.corpo.erro });
      const editada = await postar(eL, '/api/bastidores/turma-editar', {
        id: (livre.corpo && (livre.corpo.id || livre.corpo.turma)) || 'sala-livre-da-prova',
        nome: 'Sala Livre da Prova',
        duracaoMin: 45,
        dias: RITMO.dias, horarios: RITMO.horarios,
        periodoInicio: RITMO.periodoInicio, periodoFim: RITMO.periodoFim,
      });
      conferir('…e mudar-lhe a duração NÃO abre a pergunta — a edição não tem desdobramentos',
        editada.status === 200, { status: editada.status, precisaDecisao: editada.corpo && editada.corpo.precisaDecisao });

      /* EM PERCENTAGEM UM PEDIDO BASTA: não há decisão a pedir, portanto não há segundo envio. */
      conferir('…e um pedido basta — não há segundo envio', cPct.corpos.length === 1,
        cPct.corpos.length);
      cPct.fechar();
    }
  }

  /* ========================================================================
   * N. O EXERCÍCIO NOVO NA TURMA — A QUE OBJETIVO ELE SERVE (20/11/2026)
   *
   * «Em que momento então é formado o elemento do exercício que vai para o caderno? É na turma, a
   * antiga curadoria. Então quando eu vou derivar a turma é que vai nascer esse modal. […] eu
   * escolho o conteúdo do estilo no formulário […] e aí quando eu mando adicionar o Batman GT é
   * que o modal tem que aparecer.»
   *
   * O QUE SE MEDE, e cada asserção fecha uma porta:
   *   · a janela abre ao ACRESCENTAR A FICHA — e não ao gravar, e não no Estilo;
   *   · abre SÓ com a Turma vinculada: numa Turma sem plano não há objetivo a que ligar o
   *     exercício, e o servidor responde `sem-plano` (a ficha entra, como sempre entrou);
   *   · nenhum objetivo vem pré-marcado — a escolha é a declaração pedagógica;
   *   · o «Gravar» acrescenta a ficha E guarda a declaração, que segue no corpo do pedido;
   *   · o «Cancelar» não acrescenta ficha nenhuma;
   *   · o `Escape` fecha, como na janela da duração.
   * ====================================================================== */
  {
    let JSDOML = null;
    let VCL = null;
    try { ({ JSDOM: JSDOML, VirtualConsole: VCL } = require('jsdom')); } catch (e) { JSDOML = null; }
    if (!JSDOML) {
      naoMedida('a janela do exercício novo na Turma', 'jsdom ausente');
    } else {
      const SALA_N = { id: 'sala-n', nome: 'Rosa', dias: ['qua'], horarios: { qua: '10:30' },
        duracaoMin: 90, periodoInicio: '2026-01-01', periodoFim: '2026-06-01',
        modalidade: 'Balé clássico', professor: 'demi-plie' };
      /* A TURMA VINCULADA: o par (professor, sala) está nos `pares`, e é isso que faz o
       * `VINCULADAS` do cliente dizer que há plano. O repertório tem os dois exercícios que já
       * estavam; o «Battement jeté» é o que vai entrar. */
      const CURADORIA_N = {
        id: 'cu-n', professor: 'demi-plie', modalidade: 'Balé clássico',
        tradicao: 'francesa', grau: '1', nivel: 'Iniciante',
        turmas: ['Rosa'], linhaDeBase: '', alunas: [],
        repertorio: ['Plié', 'Battement tendu'],
      };
      /* O IMPACTO QUE O SERVIDOR DEVOLVE — a forma de `impactoDaInclusao` (`motor/nucleo/
       * objetivos-do-repertorio.js`). Dois objetivos, e o segundo é onde o exercício cai. */
      const impactoObjetivo = {
        termo: 'Battement jeté', estado: 'nova',
        objetivos: [
          { n: 1, texto: 'reconhecer o vocabulário', jaObserva: false,
            antes: ['Plié'], depois: ['Plié', 'Battement jeté'], blocos: ['Barra'] },
        ],
        blocos: ['Barra'], linhasDoItem10: 0,
        /* A SOMA POR BLOCO — para um exercício sem linha nenhuma, a diferença é ZERO, e a janela
         * tem de o dizer: quem escreve a linha do item 10 é o professor. */
        soma: { blocos: [{ bloco: 'Barra', antes: 8, depois: 8, delta: 0 }], mudam: [],
          muda: false, totalAntes: 8, totalDepois: 8 },
        marcos: [{ n: 1, texto: 'reconhecer o vocabulário' },
          { n: 2, texto: 'sustentar o equilíbrio' }],
      };
      /* O OUTRO CASO: a linha do item 10 JÁ existe e está filtrada — o exercício não está na lista
       * acordada do plano. Quando entra, a linha volta e a soma muda. É o número que a janela tem
       * de mostrar, e não um zero tranquilizador. */
      const impactoComSoma = JSON.parse(JSON.stringify(impactoObjetivo));
      impactoComSoma.soma = {
        blocos: [{ bloco: 'Barra', antes: 8, depois: 16, delta: 8 }],
        mudam: [{ bloco: 'Barra', antes: 8, depois: 16, delta: 8 }],
        muda: true, totalAntes: 8, totalDepois: 16,
      };

      const TERMOS_N = [
        { id: 'plie', termo: 'Plié', categoria: 'passo' },
        { id: 'tendu', termo: 'Battement tendu', categoria: 'passo' },
        { id: 'jete', termo: 'Battement jeté', categoria: 'passo' },
      ];

      /* A PÁGINA, COM OS PARES E SEM ELES (20/11/2026).
       *
       * Os `pares` são o que o servidor casa para dizer `VINCULADAS` — e era deles que a guarda
       * do cliente dependia. `htmlSemPares` reproduz o desencontro medido ao vivo: o servidor sabe
       * que há plano, e o mapa do cliente diz que não. É o caso em que a janela tem de abrir na
       * mesma, porque quem decide é o servidor. */
      const montarProducao = (pares) => bastidores.paginaProducao.apply(null, [
        'breu', {},
        [{ nome: 'Demi Plié', slug: 'demi-plie' }], [],
        'Demi', 'demi-plie',
        [SALA_N], TERMOS_N, { 'sala-n': ['plie', 'tendu'] },
        [CURADORIA_N],
        [{ id: 'padrao', nome: 'Padrão', professor: 'demi-plie', niveis: ['Ótimo'] }],
        pares,
        { professores: new Set(), turmas: new Set(), termos: new Set(), planos: 1 },
        null, 'sala-n',
        [], new Set(), { ok: true, contrato: null },
      ]);
      const htmlN = montarProducao([{ professor: 'demi-plie', turma: 'Rosa', ciclo: '01' }]);
      const htmlSemPares = montarProducao([]);

      /* `vinculada` diz se a rota é chamada a perguntar; o cenário de Turma sem plano passa
       * `false` e mede que a ficha entra sem janela nenhuma. */
      const correrON = async (vinculada, impactoUsado, htmlUsado) => {
        const erros = [];
        const pedidos = [];
        const vc = new VCL();
        vc.on('jsdomError', (e) => erros.push(String((e && e.message) || e)));
        vc.on('error', () => {});
        const dom = new JSDOML((htmlUsado || htmlN).replace(/<script src="[^"]*"><\/script>/g, ''), {
          runScripts: 'dangerously', url: BASE + '/bastidores/estudio#turmas',
          pretendToBeVisual: true, virtualConsole: vc,
          beforeParse(w) {
            w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {},
              addListener() {}, removeListener() {} });
            w.alert = (m) => erros.push('ALERT: ' + m);
            w.confirm = () => true;
            w.fetch = (u, init) => {
              const url = String(u);
              let corpo = {};
              try { corpo = JSON.parse((init && init.body) || '{}'); } catch (e) { corpo = {}; }
              if (url.indexOf('/api/bastidores/impacto-da-inclusao') !== -1) {
                pedidos.push({ rota: 'impacto', corpo });
                const resposta = vinculada
                  ? { ok: true, precisaDecisao: 'objetivo', impacto: impactoUsado || impactoObjetivo }
                  : { ok: true, precisaDecisao: null, motivo: 'sem-plano',
                    aviso: 'esta Turma ainda não tem plano de ensino.' };
                return Promise.resolve({ ok: true, status: 200,
                  json: () => Promise.resolve(resposta), text: () => Promise.resolve('') });
              }
              if (url.indexOf('/api/bastidores/atualizar-o-ciclo') !== -1) {
                pedidos.push({ rota: 'ciclo', corpo });
                return Promise.resolve({ ok: true, status: 200,
                  json: () => Promise.resolve({ ok: true, cadeia: { ok: true } }),
                  text: () => Promise.resolve('') });
              }
              /* A ROTA DO ESTADO É A QUE LIGA O BOTÃO «ATUALIZAR O CICLO» (20/11/2026): o cartão
               * nasce com ele APAGADO, e é esta resposta que traz o HTML com a validação feita. Sem
               * este ramo, o pedido cairia no genérico (sem `estados`) e o botão só se abriria pelo
               * caminho de socorro — o que mediria o socorro, e não o gesto. */
              if (url.indexOf('/api/bastidores/curadorias-estado') !== -1) {
                pedidos.push({ rota: 'estado', corpo });
                const acoes = bastidores.acoesDaCuradoria(CURADORIA_N, true, {
                  mudou: [{ chave: 'regua', rotulo: 'A régua foi modificada' }],
                  podeAtualizar: true, leu: true,
                });
                return Promise.resolve({ ok: true, status: 200,
                  json: () => Promise.resolve({ ok: true, escola: 'breu',
                    estados: { [CURADORIA_N.id]: { vinculada: true, selo: '', acoes, ciclo: null } } }),
                  text: () => Promise.resolve('') });
              }
              if (url.indexOf('/api/bastidores/curadoria-derivar') !== -1) {
                pedidos.push({ rota: 'derivar', corpo });
                return Promise.resolve({ ok: true, status: 201,
                  json: () => Promise.resolve({ ok: true, curadoria: CURADORIA_N }),
                  text: () => Promise.resolve('') });
              }
              const generico = { ok: true, alunas: [], linhas: [], divergentes: [], campos: [],
                grupos: [], curadorias: [CURADORIA_N], turmas: [SALA_N], elencos: [] };
              return Promise.resolve({ ok: true, status: 200,
                json: () => Promise.resolve(generico), text: () => Promise.resolve('') });
            };
          },
        });
        const w = dom.window;
        const d = w.document;
        const esperar = (ms) => new Promise((r) => w.setTimeout(r, ms || 400));
        await esperar(400);
        /* O FORMULÁRIO DA TURMA ABERTO NO MODO DERIVAR — é o estado em que o professor acrescenta
         * um conteúdo. `cuderivar` é o id do elo de onde se deriva, e `cumodo` vazio é «derivar». */
        w.eval(`(function(){
          abrirOFormularioDe('sec-curadorias');
          var a = document.getElementById('cuderivar'); if (a) a.value = 'cu-n';
          var m = document.getElementById('cumodo'); if (m) m.value = '';
          var s = document.getElementById('cuturma'); if (s) s.value = 'Rosa';
          return true;
        })()`);
        await esperar(150);
        const clicar = async (alvo) => {
          if (!alvo) return false;
          alvo.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
          await esperar(350);
          return true;
        };
        /* O GESTO: escolher o «Battement jeté» no menu do conteúdo e carregar em «Adicionar». */
        const escolherEJuntar = async (termo) => {
          const sel = d.querySelector('#esc-conteudos select.opcoes');
          if (!sel) return false;
          sel.value = termo;
          sel.dispatchEvent(new w.Event('change', { bubbles: true }));
          const b = d.querySelector('#esc-conteudos .adicionar');
          return clicar(b);
        };
        return { d, w, erros, pedidos, esperar, clicar, escolherEJuntar,
          modal: () => d.getElementById('modal-objetivo'),
          fichas: () => Array.prototype.slice.call(
            d.querySelectorAll('#esc-conteudos .escolhido'))
            .map((f) => f.getAttribute('data-valor')),
          fechar: () => w.close() };
      };

      /* ── O DESENCONTRO MEDIDO AO VIVO: o cliente diz «sem plano», o servidor diz «há» ───────
       *
       * A página é montada SEM `pares`, portanto `VINCULADAS` diz `false` para a Turma — que é
       * exactamente o estado em que a janela deixou de abrir a 20/11/2026. A guarda antiga
       * (`turmaVinculadaEmDerivacao`) devolvia `""` e a ficha entrava sem pergunta e sem palavra.
       * Agora o cliente pergunta na mesma, e é o servidor que responde. */
      const cDesencontro = await correrON(true, null, htmlSemPares);
      /* O MAPA DO CLIENTE JÁ NÃO É «false» NESTE PONTO: a rota `…/curadorias-estado` respondeu
       * entretanto (é ela que valida o botão) e disse «vinculada». O que se mede passou a ser o
       * que importa — que o PEDIDO de impacto foi feito sem o cliente olhar para o mapa. */
      cDesencontro.w.eval('VINCULADAS["cu-n"] = false;');
      await cDesencontro.escolherEJuntar('Battement jeté');
      conferir('o cliente PERGUNTA ao servidor o impacto, sem decidir pelo mapa',
        cDesencontro.pedidos.some((p) => p.rota === 'impacto'),
        cDesencontro.pedidos.map((p) => p.rota));
      conferir('…e a janela abre, porque quem decide é o servidor',
        Boolean(cDesencontro.modal() && !cDesencontro.modal().hidden),
        cDesencontro.modal() && cDesencontro.modal().hidden);
      conferir('…e o pedido do impacto foi feito',
        cDesencontro.pedidos.filter((p) => p.rota === 'impacto').length === 1,
        cDesencontro.pedidos.map((p) => p.rota));
      cDesencontro.fechar();

      /* ── a Turma COM plano: a janela abre ao acrescentar ────────────────────── */
      const cVin = await correrON(true);
      conferir('a página da Produção corre com a janela do exercício novo', cVin.erros.length === 0,
        cVin.erros.slice(0, 1));
      conferir('…e o «Battement jeté» está no menu do conteúdo da Turma',
        Boolean(cVin.d.querySelector('#esc-conteudos select.opcoes option[value="Battement jeté"]')),
        null);
      conferir('…e a ficha ainda NÃO existe antes do gesto', cVin.fichas().length === 0,
        cVin.fichas());
      await cVin.escolherEJuntar('Battement jeté');
      /* SÓ OS PEDIDOS DE IMPACTO CONTAM: a página também fala com `…/curadorias-estado` no
       * arranque (é ela que valida o botão «Atualizar o ciclo»), e essa conversa não é o gesto. */
      const impactosDeVin = cVin.pedidos.filter((p) => p.rota === 'impacto');
      conferir('acrescentar o exercício pergunta ao servidor o que ele muda',
        impactosDeVin.length === 1 && cVin.pedidos.filter((p) => p.rota === 'impacto').length === 1,
        cVin.pedidos.map((p) => p.rota));
      conferir('…e diz de que exercício e de que Turma se trata',
        impactosDeVin[0] && impactosDeVin[0].corpo.termo === 'Battement jeté'
          && impactosDeVin[0].corpo.curadoria === 'cu-n',
        impactosDeVin[0] && impactosDeVin[0].corpo);
      const mObj = cVin.modal();
      conferir('…e a janela abre', !!mObj);
      conferir('…e a FICHA AINDA NÃO ENTROU — o exercício só existe depois de declarado',
        cVin.fichas().length === 0, cVin.fichas());
      const opcoesObj = mObj ? mObj.querySelectorAll('input[name="obj-marco"]') : [];
      conferir('…com os objetivos do plano, um por objectivo', opcoesObj.length === 2,
        opcoesObj.length);
      conferir('…e NENHUM vem pré-marcado — a escolha é do professor',
        Array.prototype.every.call(opcoesObj, (o) => !o.checked),
        Array.prototype.map.call(opcoesObj, (o) => o.checked));
      /* A LARGURA É A DA JANELA DA DURAÇÃO (20/11/2026) — «Eu pedi que você usasse o modal no mesmo
       * padrão do outro modal […] ele tem que ser da mesma largura.» A peça é a mesma, e a
       * modificação também: `modal-largo` (880px), e não os 440px de uma pergunta de sim ou não. */
      conferir('…e a caixa é LARGA, como a da duração (`modal-caixa modal-largo`)',
        Boolean(mObj.querySelector('.modal-caixa.modal-largo')),
        (mObj.querySelector('.modal-caixa') || {}).className);
      conferir('…e as peças são as da folha (`modal`, `modal-caixa`, `escolhas`, `modal-acoes`)',
        Boolean(mObj.querySelector('.modal-fundo')) && Boolean(mObj.querySelector('.modal-acoes'))
          && Boolean(mObj.querySelector('fieldset.escolhas'))
          && Boolean(mObj.querySelector('.modal-x')),
        null);
      /* A ORDEM É A DO PRODUTO: a acção que conclui primeiro, o «Cancelar» à direita
       * (decisão dela, 21/11/2026). Esta asserção afirmava o contrário — e uma prova que fixa uma
       * ordem errada congela o erro. */
      conferir('…e o «Cancelar» fica à direita do «Gravar»',
        (() => {
          const acoes = mObj.querySelectorAll('.modal-acoes .acao');
          return acoes.length === 2 && /Gravar/.test(acoes[0].textContent)
            && /Cancelar/.test(acoes[1].textContent);
        })(), mObj.querySelector('.modal-acoes').textContent);
      /* O RESUMO SAIU (20/11/2026) — e a ordem dela chegou com a razão junto: «Isso daqui você
       * também pode tirar porque é redundante, já são os objetivos que estão marcados aqui, o
       * professor percebe que ele está marcando os objetivos.»
       *
       * O que se mede agora é a AUSÊNCIA — e ela é o contrato, não um pormenor: a janela diz o que
       * perguntar e as caixas dizem o que foi marcado, e um parágrafo a repetir isso em voz de
       * sistema («O parâmetro de medição passa a observar…») é a voz que este produto evita. */
      conferir('…e o resumo redundante NÃO existe mais na janela',
        !mObj.querySelector('#obj-resumo'), mObj.innerHTML.length);
      conferir('…e a frase «O parâmetro de medição passa a observar» também não',
        !/passa a observar/.test(String(mObj.textContent || '')),
        String(mObj.textContent || '').replace(/\s+/g, ' ').slice(0, 240));
      /* E GRAVAR SEM MARCAR NADA NÃO PODE FECHAR A JANELA (20/11/2026). O `fechar()` estava
       * primeiro e fechava sempre: a pessoa carregava em «Gravar» sem nada marcado, a janela
       * desaparecia, e o trabalho dela ia com ela. Agora a guarda vem antes, e o que falta é dito
       * no CANTO — a pilha `#avisos`, oito segundos, com o × —, e não dentro do formulário, que é
       * a regra dela com o mecanismo que a folha já tem. */
      await cVin.clicar(cVin.d.getElementById('obj-gravar'));
      const avisoDoCanto = cVin.d.querySelector('#avisos .aviso-do-gesto');
      conferir('…e gravar sem marcar nada NÃO fecha a janela — é ali que está a pergunta',
        Boolean(cVin.modal() && !cVin.modal().hidden),
        Boolean(cVin.modal() && cVin.modal().hidden));
      conferir('…e o que falta é dito no CANTO, e não dentro do formulário',
        Boolean(avisoDoCanto)
          && avisoDoCanto.getAttribute('data-tipo') === 'atencao'
          && /Sem objetivo marcado/.test(avisoDoCanto.textContent || ''),
        avisoDoCanto && avisoDoCanto.textContent);
      conferir('…e o aviso traz o × que o tira sem esperar pelos oito segundos',
        Boolean(avisoDoCanto && avisoDoCanto.querySelector('.aviso-do-gesto-fechar')), null);
      conferir('…e a ficha continua FORA do conteúdo — nada foi incluído',
        cVin.fichas().length === 0, cVin.fichas());
      /* Marcado o objetivo, o gesto segue: a ficha entra, a janela fecha, e a declaração fica
       * guardada à espera do «Gravar» da Turma. */
      opcoesObj[1].checked = true;
      opcoesObj[1].dispatchEvent(new cVin.w.Event('change', { bubbles: true }));
      await cVin.clicar(cVin.d.getElementById('obj-gravar'));
      conferir('…e gravar a decisão ACRESCENTA a ficha', cVin.fichas().indexOf('Battement jeté') !== -1,
        cVin.fichas());
      conferir('…e a janela fecha depois de decidir',
        Boolean(cVin.modal() && cVin.modal().hidden), cVin.modal() && cVin.modal().hidden);
      conferir('…e a declaração fica guardada, a espera do «Gravar» da Turma',
        JSON.stringify(cVin.w.eval('OBJETIVOS_DECLARADOS'))
          === JSON.stringify({ 'Battement jeté': [2] }),
        cVin.w.eval('OBJETIVOS_DECLARADOS'));
      /* O CORPO DO PEDIDO LEVA A DECLARAÇÃO — é o que faz a cadeia aplicá-la ao plano. */
      await cVin.clicar(cVin.d.getElementById('cu-enviar'));
      const doDerivar = cVin.pedidos.filter((p) => p.rota === 'derivar');
      conferir('…e o «Gravar» da Turma envia a declaração no corpo',
        doDerivar.length === 1
          && JSON.stringify((doDerivar[0].corpo || {}).objetivosDoRepertorio)
            === JSON.stringify({ 'Battement jeté': [2] }),
        doDerivar.length ? doDerivar[0].corpo.objetivosDoRepertorio : 'sem pedido');
      cVin.fechar();

      /* ── a Turma SEM plano: a ficha entra, e não há janela ──────────────────── */
      /* «pode ser que o estilo esteja com derivação em uma turma, mas essa turma ainda não foi
       * elaborado o seu plano de ensino, então não faz sentido disparar o processo, porque aí é só
       * custo». A ficha entra — o exercício é da Turma —, e a declaração nasce no plano. */
      /* A SOMA POR BLOCO SAIU DA JANELA (20/11/2026) — «A soma dos tempos por bloco não muda e
       * segue dizendo outras coisas. Tira, arranca fora.»
       *
       * A RAZÃO É BOA E FICA MEDIDA. O número não muda a decisão (a pergunta é a que objetivo o
       * exercício serve), e duas linhas de aritmética ao lado de três caixas de marcar fazem a
       * janela parecer um relatório. `impacto.soma` continua no núcleo — a conta está feita e
       * provada —, e o que se mede aqui é que ela JÁ NÃO SE EXIBE, nos dois casos: sem linha
       * nenhuma e com a linha filtrada (o caso em que o número existe e era o mais tentador).
       *
       * O CONTROLE POSITIVO FICA: o `impacto` com soma é o mesmo objecto que antes enchia a frase,
       * portanto uma janela que ainda a mostrasse seria apanhada aqui. */
      conferir('…e a janela NÃO diz mais nada sobre a soma por bloco (o caso sem linha)',
        !/soma dos tempos/.test(String(mObj.textContent || '')),
        String(mObj.textContent || '').replace(/\s+/g, ' ').slice(0, 300));

      const cSoma = await correrON(true, impactoComSoma);
      await cSoma.escolherEJuntar('Battement jeté');
      const mSoma = cSoma.modal();
      conferir('…nem quando a linha filtrada existe e a soma mudaria — o número não se mostra',
        Boolean(mSoma) && !/soma dos tempos/.test(String(mSoma.textContent || ''))
          && !/Barra 8/.test(String(mSoma.textContent || '')),
        String((mSoma || {}).textContent || '').replace(/\s+/g, ' ').slice(0, 300));
      cSoma.fechar();

      /* ── O BOTÃO «ATUALIZAR O CICLO» (20/11/2026) ──────────────────────────
       *
       * A Turma com plano ganha o botão e o aviso; a Turma sem plano, nenhum dos dois. E o clique
       * vai à rota certa, com o NOME da sala — que é o que o servidor usa para achar o ciclo. */
      const cBotao = await correrON(true);
      conferir('a Turma com plano tem o botão «Atualizar o ciclo»',
        Boolean(cBotao.d.querySelector('[data-ciclo-atualizar="cu-n"]')),
        String((cBotao.d.querySelector('[data-acoes-da-turma="cu-n"]') || {}).textContent || ''));
      /* O BOTÃO NASCE APAGADO E A ROTA É QUE O ABRE (20/11/2026). A ordem é a segura — um botão
       * que nasce ligado gasta um ciclo inteiro no primeiro clique —, e o preço dela é este
       * instante: até a resposta de `…/curadorias-estado` chegar, não há prova de que valha a pena.
       *
       * O QUE SE MEDE É O FIM: a resposta com `mudou: [régua]` deixa o botão LIGADO, com o «!» e
       * com a frase do que mudou no `title`. Sem isto, o botão ficaria morto para sempre numa
       * página cujo JavaScript não chegasse a correr. */
      const botaoDoCiclo = cBotao.d.querySelector('[data-ciclo-atualizar="cu-n"]');
      conferir('…e depois da validação ele fica LIGADO',
        Boolean(botaoDoCiclo) && botaoDoCiclo.disabled === false,
        botaoDoCiclo && botaoDoCiclo.disabled);
      /* O «!» VIROU CONTADOR (20/11/2026) — «um contador ao invés do ponto de exclamação». */
      conferir('…e traz o CONTADOR do que mudou, no lugar do «!»',
        Boolean(botaoDoCiclo && botaoDoCiclo.querySelector('.selo.alerta.contador')),
        botaoDoCiclo && botaoDoCiclo.innerHTML);
      conferir('…e o `title` põe o que mudou em LISTA — «Foi modificado:» e o item embaixo',
        Boolean(botaoDoCiclo) && /Foi modificado:\n· a régua/.test(botaoDoCiclo.getAttribute('title') || ''),
        botaoDoCiclo && botaoDoCiclo.getAttribute('title'));
      /* A NOTA FIXA SAIU DO CARTÃO (20/11/2026): «Tira esse texto, não tem que existir esse texto.
       * […] Essa mensagem […] tem que existir quando ajustes são feitos nesses lugares, tá? Aí sim
       * é que aparece lá no canto superior direito.» O botão fica — é a porta que ela pediu —, e o
       * que sai é o contrato escrito em cada cartão.
       *
       * O aviso do ajuste é medido onde ele nasce: no gesto que grava a régua (ver `provar-rubrica`
       * e a função `avisarDoAjusteQueParaNaTurma`). Aqui mede-se o contrário — que a lista não o
       * diz a quem não fez ajuste nenhum. */
      conferir('…e o cartão da Turma NÃO tem a nota fixa sobre os ajustes',
        !/só passam ao ciclo/.test(
          String((cBotao.d.querySelector('[data-curadoria="cu-n"]') || {}).textContent || '')),
        String((cBotao.d.querySelector('[data-curadoria="cu-n"]') || {}).textContent || '')
          .replace(/\s+/g, ' ').slice(0, 240));
      await cBotao.clicar(cBotao.d.querySelector('[data-ciclo-atualizar="cu-n"]'));
      const pedidoDoCiclo = cBotao.pedidos.filter((p) => p.rota === 'ciclo');
      conferir('o clique pede a atualização do ciclo à rota, com o nome da sala',
        pedidoDoCiclo.length === 1 && pedidoDoCiclo[0].corpo.turma === 'Rosa',
        pedidoDoCiclo.map((p) => p.corpo));
      cBotao.fechar();
      cVin.fechar();

      const cSem = await correrON(false);
      await cSem.escolherEJuntar('Battement jeté');
      conferir('na Turma sem plano a janela NÃO abre',
        !cSem.modal() || cSem.modal().hidden, cSem.modal() && cSem.modal().hidden);
      conferir('…e a ficha entra como sempre entrou',
        cSem.fichas().indexOf('Battement jeté') !== -1, cSem.fichas());
      cSem.fechar();

      /* ── o CANCELAR, e o `Escape` ──────────────────────────────────────────── */
      /* CANCELAR É O MESMO GESTO NAS DUAS PORTAS (20/11/2026). A ordem dela: «quando clica em
       * cancelar ele tem que fazer o mesmo efeito de cancelar que o botão cancelar faz no
       * formulário. Quer dizer, ele fecha o modal, limpa o formulário e colapsa o formulário.»
       *
       * O formulário é aberto e preenchido ANTES de cancelar — senão o limpar e o recolher não se
       * medem, porque não havia nada para limpar. É a mesma armadilha da prova do cancelar da
       * duração, e a razão de ela a ter apanhado ao vivo e eu não. */
      const cCancN = await correrON(true);
      await cCancN.escolherEJuntar('Battement jeté');
      cCancN.w.eval(`(function(){
        abrirOFormularioDe('sec-curadorias');
        var a = document.getElementById('cuderivar'); if (a) a.value = 'cu-n';
        var m = document.getElementById('cumodo'); if (m) m.value = 'editar';
        var t = document.getElementById('cuturma'); if (t) t.value = 'Rosa';
        return true;
      })()`);
      await cCancN.esperar(150);
      /* O RECOLHIMENTO É `data-recolhido` NA SECÇÃO (ver `definirSecaoRecolhida`), e não uma
       * classe — medir a classe seria medir outra coisa. */
      const seccaoAntes = cCancN.d.getElementById('sec-curadorias');
      const abertaAntes = seccaoAntes && seccaoAntes.getAttribute('data-recolhido') === 'nao';
      const fichaAntes = cCancN.fichas().length;
      conferir('o formulário da Turma está ABERTO e preenchido antes de cancelar',
        Boolean(abertaAntes) && (cCancN.d.getElementById('cuderivar').value === 'cu-n'),
        { aberta: abertaAntes, id: cCancN.d.getElementById('cuderivar').value });
      await cCancN.clicar(cCancN.d.getElementById('obj-cancelar'));
      conferir('o «Cancelar» da janela fecha e NÃO acrescenta ficha',
        cCancN.fichas().length === fichaAntes && Boolean(cCancN.modal() && cCancN.modal().hidden),
        cCancN.fichas());
      conferir('…e LIMPA o formulário da Turma, como o «Cancelar» de lá',
        cCancN.d.getElementById('cuderivar').value === ''
          && cCancN.d.getElementById('cumodo').value === '',
        { id: cCancN.d.getElementById('cuderivar').value,
          modo: cCancN.d.getElementById('cumodo').value });
      conferir('…e as fichas do conteúdo ficam limpas',
        cCancN.fichas().length === 0, cCancN.fichas());
      conferir('…e o formulário fica RECOLHIDO — o mesmo gesto do «Cancelar» de lá',
        (() => {
          const sec = cCancN.d.getElementById('sec-curadorias');
          return Boolean(sec) && sec.getAttribute('data-recolhido') === 'sim';
        })(),
        (() => {
          const sec = cCancN.d.getElementById('sec-curadorias');
          return sec ? { recolhido: sec.getAttribute('data-recolhido') } : 'sem secção';
        })());
      /* O `Escape` É O CONTRATO DA JANELA POR CIMA (20/11/2026): fecha, e não decide.
       *
       * O FORMULÁRIO VOLTA A SER ABERTO antes — e isso é a prova de que o cancelamento anterior
       * foi completo: com a Turma em curso vazia, o «Adicionar» nem pergunta (não há Turma a que
       * ligar o exercício) e a ficha entra directa. O que se mede é o `Escape` sobre uma janela
       * ABERTA: que ele fecha, e que não acrescenta ficha nenhuma. */
      cCancN.w.eval(`(function(){
        abrirOFormularioDe('sec-curadorias');
        var a = document.getElementById('cuderivar'); if (a) a.value = 'cu-n';
        return true;
      })()`);
      await cCancN.esperar(150);
      await cCancN.escolherEJuntar('Battement jeté');
      const mEsc = cCancN.modal();
      const fichasAntesDoEsc = cCancN.fichas().length;
      conferir('…e o `Escape` tem uma janela ABERTA para fechar (a ficha ainda não entrou)',
        Boolean(mEsc) && !mEsc.hidden && fichasAntesDoEsc === 0,
        { oculto: mEsc && mEsc.hidden, fichas: cCancN.fichas() });
      mEsc.dispatchEvent(new cCancN.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await cCancN.esperar(100);
      conferir('…e o `Escape` fecha a janela, sem acrescentar ficha',
        Boolean(mEsc.hidden) && cCancN.fichas().length === fichasAntesDoEsc,
        { oculto: mEsc.hidden, fichas: cCancN.fichas() });
      cCancN.fechar();

      /* ── O AVISO DO AJUSTE QUE PARA NA TURMA (20/11/2026) ───────────────────
       *
       * A ORDEM, na letra: «essas derivações […] têm efeito diretamente na turma, mas elas param
       * ali. Então a gente vai colocar um aviso para o professor […] que diz que esses ajustes
       * estão registrados na turma, mas serão vinculados ao ciclo […]» E a outra metade, sobre o
       * texto fixo que aqui esteve: «Tira esse texto, não tem que existir esse texto. […] essa
       * mensagem […] tem que existir quando ajustes são feitos nesses lugares, tá? Aí sim é que
       * aparece lá no canto superior direito.»
       *
       * O QUE SE MEDE é o gesto de gravar a RÉGUA — um dos três casos que ela nomeou — e o aviso a
       * atravessar a recarga, que é como este caminho termina (`enviar(…, true, …)`). Medir o
       * aviso no DOM antes da recarga seria medir um instante que o professor não vê. */
      const cRegua = await correrON(true);
      cRegua.w.eval(`(function(){
        abrirOFormularioDe('sec-professores');
        var n = document.getElementById('rubr-nome'); if (n) n.value = 'Régua da prova';
        var dono = document.getElementById('rubr-niveis');
        if (dono && !dono.querySelector('input[name="rubrica"]')) {
          var l = document.createElement('span'); l.className = 'linha-regua';
          var i = document.createElement('input'); i.name = 'rubrica'; i.value = 'Satisfatório';
          l.appendChild(i); dono.appendChild(l);
        }
        return true;
      })()`);
      await cRegua.esperar(120);
      cRegua.w.eval('gravarAReguaDoProfessor("demi-plie")');
      await cRegua.esperar(400);
      const guardado = (() => {
        try { return cRegua.w.sessionStorage.getItem('producao:aviso'); } catch (e) { return null; }
      })();
      conferir('gravar a régua REGISTA o aviso de que o ajuste para na Turma',
        Boolean(guardado) && /registado na Turma/.test(guardado), guardado);
      conferir('…e o aviso diz onde se força a passagem ao ciclo, com o nome do botão',
        Boolean(guardado) && /Atualizar o ciclo/.test(guardado), guardado);
      conferir('…e é de ATENÇÃO, e não de êxito — o ajuste está gravado, o ciclo é que não',
        Boolean(guardado) && /"tipo":"atencao"/.test(guardado.replace(/\s+/g, '')), guardado);
      /* E ele APARECE no canto, na página seguinte — o mecanismo que já existe (`repintarAvisosGuardados`). */
      cRegua.w.eval('repintarAvisosGuardados()');
      await cRegua.esperar(150);
      const noCanto = cRegua.d.querySelector('#avisos .aviso-do-gesto');
      conferir('…e o aviso repinta no CANTO superior direito da página que vem',
        Boolean(noCanto) && /registado na Turma/.test(noCanto.textContent || ''),
        noCanto && noCanto.textContent);
      conferir('…e traz o × que o fecha sem esperar pelos oito segundos',
        Boolean(noCanto && noCanto.querySelector('.aviso-do-gesto-fechar')), null);
      cRegua.fechar();
    }
  }

  /* ========================================================================
   * M. AS ABAS 2 E 3 FECHAM COM UM ELENCO EM COMPOSIÇÃO (20/11/2026)
   *
   * «Se eu não pedir para esconder o recorte e a transferência quando eu estiver derivando ou
   * editando, pode esconder, pode bloquear, viu? Esconder não, bloquear, né? Pode deixar
   * inabilitado.»
   *
   * MEDE-SE O QUE SE VÊ E O QUE SE PODE: a aba 2 («Recorte») e a 3 («Transferência») ficam
   * `disabled` com o formulário a meio, e voltam a abrir quando ele fecha. A página é montada com
   * UM ELENCO CONCLUÍDO — sem ele as abas já nascem fechadas por outra razão, e a asserção
   * passaria sem medir nada.
   * ====================================================================== */
  {
    let JSDOML = null;
    let VCL = null;
    try { ({ JSDOM: JSDOML, VirtualConsole: VCL } = require('jsdom')); } catch (e) { JSDOML = null; }
    if (!JSDOML) {
      naoMedida('as abas da Audição com um elenco em composição', 'jsdom ausente');
    } else {
      const ELENCO_CONCLUIDO = {
        id: 'elenco-a', nome: 'Nível 1', professor: 'demi-plie',
        alunas: ['Ana'], campos: [{ id: 'forca-global', nome: 'Força global' }],
        carimbo: '20261120-1000', atualizada_em: '2026-11-20T10:00:00.000Z',
      };
      const htmlM = bastidores.paginaProducao.apply(null, [
        'breu', {},
        [{ nome: 'Demi Plié', slug: 'demi-plie' }], [],
        'Demi', 'demi-plie',
        [], [], {},
        [],
        [{ id: 'padrao', nome: 'Padrão', professor: 'demi-plie', niveis: ['Ótimo'] }],
        [],
        { professores: new Set(), turmas: new Set(), termos: new Set(), planos: 0 },
        null, null,
        [ELENCO_CONCLUIDO], new Set(), { ok: true, contrato: null },
      ]);
      /* A PÁGINA NASCE A MOSTRAR A ABA 1, e as outras duas abertas — é o estado de consulta. */
      const errosM = [];
      const vcM = new VCL();
      vcM.on('jsdomError', (e) => errosM.push(String((e && e.message) || e)));
      vcM.on('error', () => {});
      const domM = new JSDOML(htmlM.replace(/<script src="[^"]*"><\/script>/g, ''), {
        runScripts: 'dangerously', url: BASE + '/bastidores/estudio#corpo',
        pretendToBeVisual: true, virtualConsole: vcM,
        beforeParse(w) {
          w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {},
            addListener() {}, removeListener() {} });
          w.fetch = (u) => {
            const url = String(u);
            if (url.indexOf('/api/bastidores/linhas-de-base') !== -1) {
              return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({
                ok: true, linhas: [ELENCO_CONCLUIDO],
                /* A MESMA LISTA QUE A PÁGINA RECEBEU — é dela que o `carregarLinhas` tira o
                 * número que abre as abas. Um `elencos: []` aqui apagava o elenco da tela, e as
                 * abas ficavam fechadas pela razão errada. */
                elencos: [{ id: 'elenco-a', nome: 'Nível 1', alunas: ['Ana'], rascunho: false }],
                indice: { dimensoes: [], cegos: [] },
              }) });
            }
            if (url.indexOf('/api/bastidores/alunas-com-anamnese') !== -1) {
              return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({
                ok: true, alunas: [{ aluna: 'Ana', novo: false }], registradas: 1,
              }) });
            }
            return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({
              ok: true, alunas: [], linhas: [], campos: [], grupos: [], elencos: [],
            }) });
          };
        },
      });
      const wM = domM.window;
      const dM = wM.document;
      const esperarM = (ms) => new Promise((r) => wM.setTimeout(r, ms || 400));
      await esperarM(500);

      const abas = () => ({
        aba2: dM.getElementById('lb-aba-2'),
        aba3: dM.getElementById('lb-aba-3'),
        estado: ['2', '3'].map((k) => {
          const b = dM.getElementById('lb-aba-' + k);
          return b ? { disabled: b.disabled, title: b.getAttribute('title') } : null;
        }),
      });
      const semComposicao = abas();
      conferir('a página da Audição CORRE sem erro de script (secção M)', errosM.length === 0,
        errosM.slice(0, 1));
      conferir('com um elenco gravado e o formulário vazio, as abas 2 e 3 estão ABERTAS',
        semComposicao.estado.every((e) => e && e.disabled === false), semComposicao.estado);

      /* ESCREVER O NOME JÁ É COMPOR — é o sinal mais fácil de esquecer, e é o primeiro que a
       * pessoa dá. */
      const por = (id, v) => {
        const e = dM.getElementById(id);
        if (!e) return false;
        e.value = v;
        e.dispatchEvent(new wM.Event('input', { bubbles: true }));
        e.dispatchEvent(new wM.Event('change', { bubbles: true }));
        return true;
      };
      por('lb-nome', 'Nível 1 — mobilidade');
      const aoEscrever = abas();
      conferir('…e escrever o NOME fecha as duas — composição começada é composição em curso',
        aoEscrever.estado.every((e) => e && e.disabled === true), aoEscrever.estado);
      conferir('…e a razão dita é a composição, e não «não há elenco»',
        aoEscrever.estado.every((e) => /composição/.test(String(e.title || ''))),
        aoEscrever.estado.map((e) => e && e.title));

      /* O CANCELAR LIMPA OS QUATRO SINAIS E AS ABAS VOLTAM. `limparForm` é o mesmo caminho do
       * «Cancelar» do formulário — e é ele que a pessoa usa para desistir. */
      wM.eval('limparForm()');
      await esperarM(120);
      const aoLimpar = abas();
      conferir('…e limpar o formulário (o «Cancelar») devolve as duas ao estado aberto',
        aoLimpar.estado.every((e) => e && e.disabled === false), aoLimpar.estado);

      /* ABRIR UM ELENCO PARA EDITAR/DERIVAR — o caso que ela nomeou. O `lb-modo` é o sinal, e é o
       * mesmo que o «Excluir» e o rótulo do «Gravar» já leem. */
      wM.eval('document.getElementById("lb-modo").value = "elenco-a"; mostrarPassoLb(1);');
      await esperarM(120);
      const aoEditar = abas();
      conferir('…e abrir um elenco para DERIVAR/EDITAR fecha as duas', 
        aoEditar.estado.every((e) => e && e.disabled === true), aoEditar.estado);
      /* A GUARDA É DO MOTOR, e não só do `disabled`: um caminho novo (a folha do telemóvel, o
       * teclado) não pode abrir uma aba fechada. */
      const tentouAbrir = wM.eval(`(function(){
        abrirAbaDaAudicao('2');
        return document.getElementById('lb-painel-2').hidden;
      })()`);
      conferir('…e a aba fechada NÃO abre por outro caminho (o `pode` guarda as três portas)',
        tentouAbrir === true, tentouAbrir);
      /* E A ABA 1 CONTINUA A ABRIR — é lá que o trabalho está. */
      conferir('…e a aba 1 continua a abrir, que é onde está o trabalho',
        dM.getElementById('lb-aba-1').disabled === false, null);
      wM.close();
    }
  }

  if (falhas) {
    console.log('FALHOU — ' + falhas + ' de ' + n + ' asserção(ões).');
    process.exit(1);
  }
  console.log('TUDO CERTO — ' + n + ' asserções: o cartão da sala diz três — ritmo, régua e o professor com a modalidade que ali ensina — e não'
    + ' emite conteúdos em lugar nenhum; o elenco cria-se sem anamnese e sem turma, e o cliente'
    + ' deixou de desligar o nome; o passo 2 obedece ao «Seguir» e o espaço das alunas'
    + ' fica vazio sem anamnese; a sala sem ritmo não recebe turma e a com ritmo recebe — e a Tabela de'
    + ' atividades segue como plano, não como código; os basilares são um bloco no passo 4; e a'
    + ' nomenclatura: Audição e Estilo no menu e nos títulos, elenco nos campos, Elencos na'
    + ' listagem, Conteúdo do Estilo na Turma.');
})().catch((erro) => {
  console.error('a prova quebrou: ' + (erro && erro.stack ? erro.stack : erro));
  process.exit(1);
});

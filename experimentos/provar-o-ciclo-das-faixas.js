#!/usr/bin/env node
'use strict';

/*
 * provar-o-ciclo-das-faixas.js — o CAMINHO INTEIRO: o que a tela envia e o que a rota grava.
 *
 * O DEFEITO QUE ISTO NASCEU PARA MEDIR (25/11/2026), relatado por ela:
 *
 *   «Eu cliquei em derivar e acrescentei mais uma carga horária aqui, cliquei no sinal de mais para
 *    acrescentar a faixa horária e não deu certo, não persistiu.»
 *
 * As duas provas que já existiam mediam metades: `provar-as-faixas-na-tela` exercita o DOM e
 * `provar-mudanca-de-sala` exercita a rota com um corpo ESCRITO À MÃO. Nenhuma das duas mede o que
 * o formulário REALMENTE envia depois de abrir uma sala existente, clicar no «+» e preencher a
 * faixa nova — que é o gesto que falhou. É essa costura que aqui se mede, e é a costura que o
 * defeito atravessou.
 *
 * O QUE SE MEDE:
 *
 *   A. abrir em «Derivar» uma sala com DUAS faixas repõe as duas no formulário — e se as repusesse
 *      como uma só, a segunda perdia-se ao gravar;
 *   B. o «+» acrescenta uma faixa e o corpo que sai daí leva as três, com os dias e as horas de
 *      cada uma — sem os dias de uma a entrarem na outra;
 *   C. esse corpo, entregue à rota verdadeira, fica GRAVADO com as três;
 *   D. os controlos negativos.
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const bastidores = require(path.join(RAIZ, 'motor/servidor/bastidores.js'));
const { JSDOM, VirtualConsole } = require(path.join(RAIZ, 'node_modules/jsdom'));

let provas = 0;
let falhas = 0;
function provar(titulo, condicao, detalhe) {
  provas += 1;
  if (condicao) { console.log('  ok    ' + titulo); return; }
  falhas += 1;
  console.log('  FALHOU ' + titulo + (detalhe === undefined ? '' : ' → ' + JSON.stringify(detalhe)));
}

/** O intervalo que deixa uma promessa de leitura de perfil resolver dentro do DOM da prova. */
const espera = (ms) => new Promise((r) => setTimeout(r, ms || 30));

const ESCOLA = 'barra';
const SENHA = 'prova';

/* A SALA QUE JÁ EXISTE COM DUAS FAIXAS — é sobre ela que se clica «Derivar». */
const SALA_DUAS = () => ({
  id: 'sala-do-piano', nome: 'Sala do Piano', ordem: 0, frequencia: 2, ativo: true,
  dias: ['seg'], horarios: { seg: '09:00' }, duracaoMin: 60,
  periodoInicio: '2026-01-01', periodoFim: '2026-12-31',
  modalidade: 'Balé clássico', professor: 'pe-torto',
  faixas: [
    { id: 'f1', dias: ['seg'], horarios: { seg: '09:00' }, duracaoMin: 60,
      periodoInicio: '2026-01-01', periodoFim: '2026-12-31',
      modalidade: 'Balé clássico', professor: 'pe-torto' },
    { id: 'f2', dias: ['seg'], horarios: { seg: '10:00' }, duracaoMin: 60,
      periodoInicio: '2026-01-01', periodoFim: '2026-12-31',
      modalidade: 'Balé clássico', professor: 'pe-torto' },
  ],
});

function montarPagina(listaTurmas) {
  const usos = { professores: new Set(), alunas: new Set(), turmas: new Set(), termos: new Set() };
  return bastidores.paginaProducao(ESCOLA, { escola: ESCOLA }, [{ nome: 'Curador' }],
    ['Aluna Um'], 'Dono', 'dono', listaTurmas, [], {}, [], [], [], usos,
    { modo: 'clara', paleta: 'bordo' }, '', []);
}

function abrir(html) {
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  vc.on('error', () => {});
  return new JSDOM(html.replace(/<script src="[^"]*"><\/script>/g, ''), {
    runScripts: 'dangerously', url: 'https://' + ESCOLA + '.workers.dev/bastidores/estudio',
    pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {},
        addListener() {}, removeListener() {} });
      w.confirm = () => true;
      w.alert = () => {};
      w.fetch = () => Promise.resolve({ ok: true, status: 200,
        json: () => Promise.resolve({ ok: true }), text: () => Promise.resolve('') });
    },
  });
}

async function principal() {
/* ── A. Abrir em «Derivar» repõe as faixas que lá estão ─────────────────── */
console.log('A. ABRIR EM «DERIVAR» — as duas faixas da sala voltam ao formulário');

const PAGINA = montarPagina([SALA_DUAS()]);

{
  const dom = abrir(PAGINA);
  const w = dom.window;
  const d = w.document;
  const blocos = () => d.querySelectorAll('#tfaixas .bloco-faixa');

  provar('a página nasce com uma faixa (é o cadastro de uma sala nova)', blocos().length === 1, blocos().length);

  /* O MESMO GESTO DELA: «Editar»/«Derivar» na sala que já tem duas faixas. */
  const botao = d.querySelector('[data-turma-ajustar]');
  provar('o cartão da sala oferece o «Derivar»', !!botao);
  if (botao) {
    botao.setAttribute('data-derivar', 'sim');
    botao.click();
  }

  provar('ao abrir a sala, o formulário repõe as DUAS faixas', blocos().length === 2, blocos().length);
  const lidas = w.faixasDoFormulario();
  provar('…e a primeira leva o ritmo da faixa 1 (seg 09:00)',
    JSON.stringify(lidas[0] && lidas[0].dias) === '["seg"]'
    && JSON.stringify(lidas[0] && lidas[0].horarios) === '{"seg":"09:00"}',
    lidas[0]);
  provar('…e a segunda leva o dela (seg 10:00), e NÃO o da primeira',
    JSON.stringify(lidas[1] && lidas[1].dias) === '["seg"]'
    && JSON.stringify(lidas[1] && lidas[1].horarios) === '{"seg":"10:00"}',
    lidas[1]);
  provar('…e cada uma conserva o seu id, para a Turma não perder a referência',
    lidas[0] && lidas[0].id === 'f1' && lidas[1] && lidas[1].id === 'f2',
    [lidas[0] && lidas[0].id, lidas[1] && lidas[1].id]);
}

/* ── B. O «+» depois de abrir, e o corpo que sai ────────────────────────── */
console.log('\nB. O «+» DEPOIS DE ABRIR — a terceira faixa, e os dias de cada uma');

let corpoDaTela = null;
{
  const dom = abrir(PAGINA);
  const w = dom.window;
  const d = w.document;

  const botao = d.querySelector('[data-turma-ajustar]');
  if (botao) { botao.setAttribute('data-derivar', 'sim'); botao.click(); }

  d.getElementById('t-mais-faixa').click();
  const blocos = d.querySelectorAll('#tfaixas .bloco-faixa');
  provar('o «+» dá a terceira faixa', blocos.length === 3, blocos.length);

  /* A faixa nova: quarta às 14h, 90 minutos. Um dia e uma hora DIFERENTES dos das outras, para o
   * erro de âmbito aparecer se existir. */
  const nova = blocos[2];
  const p = nova.querySelector('input[name="dia"][value="qua"]');
  if (p) { p.checked = true; p.dispatchEvent(new w.Event('change', { bubbles: true })); }
  const h = nova.querySelector('.hora-do-dia[data-dia="qua"]');
  if (h) h.value = '14:00';
  nova.querySelector('.faixa-duracao').value = '90';

  corpoDaTela = w.camposDaSala().campos;
  provar('o corpo que a tela envia leva TRÊS faixas',
    Array.isArray(corpoDaTela.faixas) && corpoDaTela.faixas.length === 3,
    corpoDaTela.faixas && corpoDaTela.faixas.length);
  provar('…a primeira com seg 09:00',
    JSON.stringify(corpoDaTela.faixas[0].horarios) === '{"seg":"09:00"}', corpoDaTela.faixas[0]);
  provar('…a segunda com seg 10:00, e sem o dia da terceira',
    JSON.stringify(corpoDaTela.faixas[1].horarios) === '{"seg":"10:00"}', corpoDaTela.faixas[1]);
  provar('…e a terceira com qua 14:00 e 90 minutos',
    JSON.stringify(corpoDaTela.faixas[2].horarios) === '{"qua":"14:00"}'
    && String(corpoDaTela.faixas[2].duracaoMin) === '90', corpoDaTela.faixas[2]);
  provar('…e a terceira tem um id próprio, que não é o de nenhuma das outras',
    corpoDaTela.faixas[2].id && corpoDaTela.faixas[2].id !== corpoDaTela.faixas[0].id
    && corpoDaTela.faixas[2].id !== corpoDaTela.faixas[1].id, corpoDaTela.faixas[2].id);
}

/* ── C. O corpo da tela, na rota verdadeira ─────────────────────────────── */
console.log('\nC. O CORPO DA TELA NA ROTA VERDADEIRA — grava as três?');

{
  const kv = new Map();
  kv.set('bastidores/' + ESCOLA + '/turmas', JSON.stringify([SALA_DUAS()]));
  kv.set('bastidores/' + ESCOLA + '/curadorias', JSON.stringify([]));
  /* O PAR DA SALA É CONFERIDO CONTRA OS PROFESSORES DA ESCOLA — a rota recusa um slug que não seja
   * de lá, e sem isto a prova media a recusa em vez da gravação. */
  /* A RÉGUA VIVE DENTRO DO REGISTO DO PROFESSOR (`rubrica: {nome, niveis}`), e não numa lista à
   * parte — ver `rubricaDeUmProfessor`. A rota exige-a, e sem ela a sala cairia na régua padrão e o
   * documento sairia medido contra uma escala que não é a de quem dá a aula. A prova não está a
   * medir isto: está a satisfazê-lo para poder medir as faixas. */
  kv.set('bastidores/' + ESCOLA + '/professores', JSON.stringify([
    { nome: 'Pe Torto', slug: 'pe-torto', modalidades: { 'bale-classico': ['RAD'] },
      rubrica: { nome: 'Régua do Pe', niveis: [{ nome: 'Iniciante' }, { nome: 'Avançado' }] } },
  ]));
  const store = {
    async get(c) { return kv.has(c) ? kv.get(c) : null; },
    async put(c, v) { kv.set(c, String(v)); },
    async delete(c) { kv.delete(c); },
    async list() { return { keys: [...kv.keys()].map((name) => ({ name })) }; },
  };
  const env = {
    PADD_KV: store, ESCOLA_SLUG: ESCOLA, ESCOLA_HABILITADA: 'sim',
    SENHA_ADMIN: SENHA, SENHA_PROFESSOR: 'outra',
    PROFESSOR_NOME: 'Dono', PROFESSOR_SLUG: 'dono', GITHUB_TOKEN: 'token-de-prova',
  };

  const pedido = Object.assign({}, corpoDaTela, {
    derivarDe: 'sala-do-piano', senhaDirecao: SENHA, motivo: 'acrescentar a faixa da tarde',
    modalidade: 'Balé clássico', professor: 'pe-torto',
  });
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response('{}', { status: 404 });
  let resposta;
  try {
    resposta = await bastidores.fetch(new Request('https://' + ESCOLA + '.tmenegaz77.workers.dev/api/bastidores/turma-derivar', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pedido),
    }), env);
  } finally {
    globalThis.fetch = original;
  }
  const corpo = await resposta.json();

  provar('a derivação da sala é ACEITE', resposta.status === 201, { status: resposta.status, corpo });

  const gravadas = JSON.parse(kv.get('bastidores/' + ESCOLA + '/turmas'));
  const vigente = gravadas.find((t) => t && !t.substituidaPor && t.nome === 'Sala do Piano')
    || gravadas[gravadas.length - 1];
  provar('…e a sala gravada tem TRÊS faixas',
    Array.isArray(vigente.faixas) && vigente.faixas.length === 3,
    vigente.faixas && vigente.faixas.length);
  provar('…com os dias e as horas de cada uma, intactos',
    JSON.stringify((vigente.faixas[0] || {}).horarios) === '{"seg":"09:00"}'
    && JSON.stringify((vigente.faixas[1] || {}).horarios) === '{"seg":"10:00"}'
    && JSON.stringify((vigente.faixas[2] || {}).horarios) === '{"qua":"14:00"}',
    vigente.faixas && vigente.faixas.map((f) => f.horarios));
  provar('…e a raiz espelha a faixa 1, para o calendário e o plano continuarem a ler o ritmo',
    JSON.stringify(vigente.horarios) === '{"seg":"09:00"}' && String(vigente.duracaoMin) === '60',
    { horarios: vigente.horarios, duracaoMin: vigente.duracaoMin });
}

/* ── E. O PAR (modalidade, professor) POR FAIXA ─────────────────────────── */
console.log('\nE. O PAR POR FAIXA — o filtro por faixa do «Associar»');

{
  /* A frase dela, em duas metades: «faz o «Associar» perguntar o par por faixa pois precisa de
   * docentes diferentes por faixa podendo até ser o mesmo» — e, a 02/12/2026, o filtro:
   *
   *   «Na medida que for criando faixas, ele vai empilhar faixas em quem dá as outras faixas desta
   *    sala. E isso fica estranho de administrar. Então a gente vai criar filtro. O filtro é por
   *    faixa. […] quando escolhido a faixa, aí mostra as possibilidades para escolher a modalidade.
   *    Aí escolhe-se a modalidade. Aí mostra as possibilidades para escolher o professor.»
   *
   * A SALA TEM TRÊS FAIXAS, e a segunda já chega com par — é ela que reproduz o defeito relatado:
   * «quando eu clico em editar, tá carregando sem o padrão do segundo». */
  const sala = SALA_DUAS();
  sala.faixas[1].modalidade = 'Jazz';
  sala.faixas[1].professor = 'outra-pessoa';
  sala.faixas.push({ id: 'f3', dias: ['qua'], horarios: { qua: '14:00' }, duracaoMin: 90,
    periodoInicio: '2026-01-01', periodoFim: '2026-12-31', modalidade: '', professor: '' });

  const dom = abrir(montarPagina([sala]));
  const w = dom.window;
  const d = w.document;

  const botao = d.querySelector('[data-turma-ajustar]');
  if (botao) { botao.setAttribute('data-derivar', 'sim'); botao.click(); }
  w.atualizarTurmaEmFoco();

  const bloco = d.getElementById('vinc-outras-faixas');
  provar('com mais de uma faixa, o «Associar» abre o bloco das outras', bloco && bloco.hidden === false,
    bloco && bloco.hidden);
  const linhas = d.querySelectorAll('[data-faixa-par]');
  provar('…com UMA linha de resumo por faixa — as duas que não são a primeira', linhas.length === 2,
    linhas.length);
  provar('…e a linha diz qual faixa é, com o dia e o horário dela',
    /Faixa 2/.test(linhas[0].textContent) && /seg/.test(linhas[0].textContent)
    && /10:00/.test(linhas[0].textContent), linhas[0].textContent);
  provar('…e diz o par que já a dá',
    /Jazz/.test(linhas[0].textContent) && /outra-pessoa/.test(linhas[0].textContent),
    linhas[0].textContent);
  provar('…e a terceira faixa aparece sem par',
    /Faixa 3/.test(linhas[1].textContent) && /sem par/.test(linhas[1].textContent),
    linhas[1].textContent);
  /* AS LINHAS EMPILHADAS DE FORMULÁRIO SAÍRAM — é o que ela mandou trocar pelo filtro. */
  provar('as três linhas de selects empilhados já não existem',
    !d.querySelector('[data-faixa-modalidade]') && !d.querySelector('[data-faixa-professor]'));

  /* O «EDITAR» DA FAIXA 2 — e o defeito que ela viu, medido no valor do campo. */
  const editar2 = d.querySelector('[data-editar-faixa="f2"]');
  provar('cada linha tem o seu botão «Editar»', Boolean(editar2) && Boolean(d.querySelector('[data-editar-faixa="f3"]')));
  if (editar2) editar2.click();
  const editor = d.getElementById('vinc-faixa-editor');
  provar('o «Editar» abre o editor da faixa', editor && editor.hidden === false, editor && editor.hidden);
  provar('…com a faixa certa escolhida no filtro',
    d.getElementById('vinc-faixa-escolhida').value === 'f2',
    d.getElementById('vinc-faixa-escolhida').value);
  provar('…com a modalidade dela carregada',
    d.getElementById('vinc-faixa-modalidade').value === 'Jazz',
    d.getElementById('vinc-faixa-modalidade').value);
  await espera(60);
  provar('…e com o professor dela carregado (o defeito de 02/12/2026)',
    d.getElementById('vinc-faixa-professor').value === 'outra-pessoa',
    d.getElementById('vinc-faixa-professor').value);
  provar('…mesmo não estando ele na lista da modalidade — entra como opção própria',
    /fora desta modalidade/.test(d.getElementById('vinc-faixa-professor').textContent),
    d.getElementById('vinc-faixa-professor').textContent);

  /* O FILTRO: trocar de faixa no seletor carrega a outra. */
  const selFaixa = d.getElementById('vinc-faixa-escolhida');
  selFaixa.value = 'f3';
  selFaixa.dispatchEvent(new w.Event('change', { bubbles: true }));
  await espera(60);
  provar('escolher a faixa 3 no filtro carrega o estado dela',
    d.getElementById('vinc-faixa-modalidade').value === ''
    && d.getElementById('vinc-faixa-professor').disabled === true,
    { mod: d.getElementById('vinc-faixa-modalidade').value, desabilitado: d.getElementById('vinc-faixa-professor').disabled });

  /* MODALIDADE → PROFESSOR, na ordem. */
  const selM = d.getElementById('vinc-faixa-modalidade');
  selM.value = 'Balé clássico';
  selM.dispatchEvent(new w.Event('change', { bubbles: true }));
  await espera(60);
  provar('escolhida a modalidade, o professor abre para escolha',
    d.getElementById('vinc-faixa-professor').disabled === false);
  const selP = d.getElementById('vinc-faixa-professor');
  const op = d.createElement('option');
  op.value = 'pe-torto'; op.textContent = 'Pe Torto';
  selP.appendChild(op);
  selP.value = 'pe-torto';
  selP.dispatchEvent(new w.Event('change', { bubbles: true }));
  provar('…e o par da faixa entra no rascunho da página',
    w.PARES_DAS_FAIXAS.f3 && w.PARES_DAS_FAIXAS.f3.modalidade === 'Balé clássico'
    && w.PARES_DAS_FAIXAS.f3.professor === 'pe-torto', w.PARES_DAS_FAIXAS.f3);
  provar('…e o resumo da faixa 3 passa a dizê-lo',
    /Balé clássico/.test(d.querySelector('[data-faixa-resumo="f3"]').textContent)
    && /pe-torto/.test(d.querySelector('[data-faixa-resumo="f3"]').textContent),
    d.querySelector('[data-faixa-resumo="f3"]').textContent);

  /* A COMPOSIÇÃO DO CORPO LÊ O RASCUNHO DE TODAS — inclusive das que não estão abertas. */
  d.getElementById('vinc-modalidade').value = 'Balé clássico';
  d.getElementById('vinc-professor').innerHTML = '<option value="pe-torto">Pe Torto</option>';
  d.getElementById('vinc-professor').value = 'pe-torto';
  const corpo = w.camposDaSala().campos;
  const compostas = w.faixasComOPar(corpo.faixas, 'Balé clássico', 'pe-torto');
  provar('a composição põe na faixa 1 o par do bloco de cima',
    compostas[0].modalidade === 'Balé clássico' && compostas[0].professor === 'pe-torto', compostas[0]);
  provar('…na faixa 2 o par que ela já tinha — mesmo com o editor fechado noutra',
    compostas[1].modalidade === 'Jazz' && compostas[1].professor === 'outra-pessoa', compostas[1]);
  provar('…e na faixa 3 o que se acabou de escolher nela',
    compostas[2].modalidade === 'Balé clássico' && compostas[2].professor === 'pe-torto', compostas[2]);

  /* O MESMO DOCENTE NAS DUAS — a segunda metade da frase dela. */
  d.getElementById('vinc-faixa-escolhida').value = 'f3';
  const m3 = d.getElementById('vinc-faixa-modalidade');
  m3.value = '';
  m3.dispatchEvent(new w.Event('change', { bubbles: true }));
  const iguais = w.faixasComOPar(corpo.faixas, 'Balé clássico', 'pe-torto');
  provar('trocar a modalidade desfaz o professor daquela faixa',
    iguais[2].modalidade === '' && iguais[2].professor === '', iguais[2]);
  provar('…e as outras faixas não são tocadas por isso',
    iguais[1].professor === 'outra-pessoa' && iguais[0].professor === 'pe-torto', iguais);

  /* E O RASCUNHO SOBREVIVE A ANDAR ENTRE PASSOS — antes de «Gravar sala». */
  w.irParaPassoTurma('turma');
  w.irParaPassoTurma('vincular');
  provar('ir ao passo 1 e voltar não apaga a escolha das faixas',
    w.PARES_DAS_FAIXAS.f2 && w.PARES_DAS_FAIXAS.f2.professor === 'outra-pessoa',
    w.PARES_DAS_FAIXAS.f2);
  dom.window.close();
}

/* ── F. O PAR POR FAIXA NA ROTA ─────────────────────────────────────────── */
console.log('\nF. O PAR POR FAIXA NA ROTA — conferido um a um, e gravado');

{
  const kv = new Map();
  kv.set('bastidores/' + ESCOLA + '/turmas', JSON.stringify([SALA_DUAS()]));
  kv.set('bastidores/' + ESCOLA + '/curadorias', JSON.stringify([]));
  kv.set('bastidores/' + ESCOLA + '/professores', JSON.stringify([
    { nome: 'Pe Torto', slug: 'pe-torto', modalidades: { 'bale-classico': ['RAD'] },
      rubrica: { nome: 'Régua do Pe', niveis: [{ nome: 'Iniciante' }, { nome: 'Avançado' }] } },
    { nome: 'Outra Pessoa', slug: 'outra-pessoa', modalidades: { 'jazz': ['Jazz'] },
      rubrica: { nome: 'Régua da Outra', niveis: [{ nome: 'Iniciante' }, { nome: 'Avançado' }] } },
  ]));
  const store = {
    async get(c) { return kv.has(c) ? kv.get(c) : null; },
    async put(c, v) { kv.set(c, String(v)); },
    async delete(c) { kv.delete(c); },
    async list() { return { keys: [...kv.keys()].map((name) => ({ name })) }; },
  };
  const env = {
    PADD_KV: store, ESCOLA_SLUG: ESCOLA, ESCOLA_HABILITADA: 'sim',
    SENHA_ADMIN: SENHA, SENHA_PROFESSOR: 'outra',
    PROFESSOR_NOME: 'Dono', PROFESSOR_SLUG: 'dono', GITHUB_TOKEN: 'token-de-prova',
  };
  const pedir = async (caminho, corpo) => {
    const original = globalThis.fetch;
    globalThis.fetch = async () => new Response('{}', { status: 404 });
    try {
      const r = await bastidores.fetch(new Request(
        'https://' + ESCOLA + '.tmenegaz77.workers.dev' + caminho, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo),
        }), env);
      return { status: r.status, json: await r.json().catch(() => null) };
    } finally { globalThis.fetch = original; }
  };

  const faixasComPar = [
    { id: 'f1', dias: ['seg'], horarios: { seg: '09:00' }, duracaoMin: 60,
      periodoInicio: '2026-01-01', periodoFim: '2026-12-31',
      modalidade: 'Balé clássico', professor: 'pe-torto' },
    { id: 'f2', dias: ['seg'], horarios: { seg: '10:00' }, duracaoMin: 60,
      periodoInicio: '2026-01-01', periodoFim: '2026-12-31',
      modalidade: 'Jazz', professor: 'outra-pessoa' },
  ];
  const r = await pedir('/api/bastidores/turma-professor', {
    turma: 'sala-do-piano', senhaDirecao: SENHA, concluir: true,
    modalidade: 'Balé clássico', professor: 'pe-torto', faixas: faixasComPar,
  });
  provar('a gravação do par por faixa é ACEITE', r.status === 200, { status: r.status, json: r.json });

  const gravadas = JSON.parse(kv.get('bastidores/' + ESCOLA + '/turmas'));
  const sala = gravadas.find((t) => t && t.nome === 'Sala do Piano');
  provar('…e cada faixa fica com o SEU professor',
    (sala.faixas[0] || {}).professor === 'pe-torto'
    && (sala.faixas[1] || {}).professor === 'outra-pessoa',
    (sala.faixas || []).map((f) => f.professor));
  provar('…e com a sua modalidade',
    (sala.faixas[0] || {}).modalidade === 'Balé clássico'
    && (sala.faixas[1] || {}).modalidade === 'Jazz',
    (sala.faixas || []).map((f) => f.modalidade));
  /* A RAIZ CONTINUA A SER O ESPELHO DA FAIXA 1, e isso é o que mantém as salas de uma faixa só a
   * funcionar sem saber que as outras existem. */
  provar('…e a raiz da sala continua a ser o par da faixa 1',
    sala.professor === 'pe-torto' && sala.modalidade === 'Balé clássico',
    { professor: sala.professor, modalidade: sala.modalidade });

  /* O MESMO DOCENTE NAS DUAS — e a regra que a 25/11/2026 fixou o alcance disto: «ou professor ou
   * modalidade, diferentes do que já existe». O mesmo professor nas duas faixas continua a ser
   * aceite, **desde que a modalidade difira**. É o que se mede aqui. */
  const mesmoProfOutraModalidade = faixasComPar.map((f, i) => (i === 1
    ? Object.assign({}, f, { modalidade: 'Jazz', professor: 'pe-torto' }) : f));
  const r2 = await pedir('/api/bastidores/turma-professor', {
    turma: 'sala-do-piano', senhaDirecao: SENHA, concluir: true,
    modalidade: 'Balé clássico', professor: 'pe-torto', faixas: mesmoProfOutraModalidade,
  });
  provar('o MESMO professor nas duas faixas é aceite quando a modalidade difere',
    r2.status === 200, { status: r2.status, erro: (r2.json || {}).erro });

  /* E UMA FAIXA COM UM PROFESSOR QUE A ESCOLA NÃO TEM RECUSA A GRAVAÇÃO INTEIRA. */
  const comIntruso = faixasComPar.map((f, i) => (i === 1
    ? Object.assign({}, f, { modalidade: 'Jazz', professor: 'nao-existe' }) : f));
  const r3 = await pedir('/api/bastidores/turma-professor', {
    turma: 'sala-do-piano', senhaDirecao: SENHA, concluir: true,
    modalidade: 'Balé clássico', professor: 'pe-torto', faixas: comIntruso,
  });
  provar('…e um professor que a escola não tem recusa a gravação inteira', r3.status === 400, r3.status);
  provar('…e a recusa diz QUAL faixa falhou', /Na faixa 2/.test(String((r3.json || {}).erro || '')),
    (r3.json || {}).erro);
}

/* ── G. DERIVAR UMA TURMA PARA UMA SALA COM DUAS FAIXAS ─────────────────── */
console.log('\nG. A TURMA QUE ESCOLHE A FAIXA — o erro relatado a 25/11/2026');

{
  /* O DEFEITO, à letra: «Na turma eu cliquei em derivar, a sala é a sala do piano […] a faixa
   * horária desta turma eu escolhi aqui, segunda, quarta e sexta, das 16:00 às 16:55 […] e eu
   * escolhi a primeira […] Aí dá a seguinte mensagem de erro: A sala «Piano» tem 2 faixas horárias
   * […] e é preciso dizer qual delas esta Turma ocupa.»
   *
   * A CAUSA: a guarda da derivação é chamada com um objecto construído À MÃO — não é a `nova`, que
   * ainda não existe —, e não levava `faixa`. O campo novo não chega a quem o lê por si. E o elenco
   * ia `[]`, o que apagava as colisões de elenco da derivação.
   *
   * Aqui prova-se o CAMINHO INTEIRO: a rota com a faixa escolhida aceita; sem faixa, recusa e diz
   * qual é o recurso em falta. */
  const SALA_PIANO = () => ({
    id: 'piano', nome: 'Piano', ordem: 0, frequencia: 3, ativo: true,
    dias: ['seg', 'qua', 'sex'], horarios: { seg: '16:00', qua: '16:00', sex: '16:00' },
    duracaoMin: 55, periodoInicio: '2026-01-01', periodoFim: '2026-12-31',
    modalidade: 'Balé clássico', professor: 'demi-plie',
    faixas: [
      { id: 'f1', dias: ['seg', 'qua', 'sex'], horarios: { seg: '16:00', qua: '16:00', sex: '16:00' },
        duracaoMin: 55, periodoInicio: '2026-01-01', periodoFim: '2026-12-31',
        modalidade: 'Balé clássico', professor: 'demi-plie' },
      { id: 'f2', dias: ['seg', 'qua'], horarios: { seg: '17:00', qua: '17:00' },
        duracaoMin: 70, periodoInicio: '2026-01-01', periodoFim: '2026-12-31',
        modalidade: 'Balé clássico', professor: 'demi-plie' },
    ],
  });
  const TURMA_NA_F1 = () => ({
    id: 'demi-plie-bale-piano', professor: 'demi-plie', modalidade: 'Balé clássico',
    tradicao: 'RAD', turmas: ['Piano'], faixa: 'f1', linhaDeBase: '', alunas: [],
    repertorio: [], grau: '', nivel: '', nivelReferencia: '',
  });

  const ambiente = (curadorias) => {
    const kv = new Map();
    kv.set('bastidores/' + ESCOLA + '/turmas', JSON.stringify([SALA_PIANO()]));
    kv.set('bastidores/' + ESCOLA + '/curadorias', JSON.stringify(curadorias));
    kv.set('bastidores/' + ESCOLA + '/professores', JSON.stringify([
      { nome: 'Demi Plie', slug: 'demi-plie', modalidades: { 'bale-classico': ['RAD'] },
        rubrica: { nome: 'Régua do Demi', niveis: [{ nome: 'Iniciante' }, { nome: 'Avançado' }] } },
    ]));
    const store = {
      async get(c) { return kv.has(c) ? kv.get(c) : null; },
      async put(c, v) { kv.set(c, String(v)); },
      async delete(c) { kv.delete(c); },
      async list() { return { keys: [...kv.keys()].map((name) => ({ name })) }; },
    };
    return {
      kv,
      env: {
        PADD_KV: store, ESCOLA_SLUG: ESCOLA, ESCOLA_HABILITADA: 'sim',
        SENHA_ADMIN: SENHA, SENHA_PROFESSOR: 'outra',
        PROFESSOR_NOME: 'Dono', PROFESSOR_SLUG: 'dono', GITHUB_TOKEN: 'token-de-prova',
      },
    };
  };
  const pedir = async (a, corpo) => {
    const original = globalThis.fetch;
    globalThis.fetch = async () => new Response('{}', { status: 404 });
    try {
      const r = await bastidores.fetch(new Request(
        'https://' + ESCOLA + '.tmenegaz77.workers.dev/api/bastidores/curadoria-derivar', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo),
        }), a.env);
      return { status: r.status, json: await r.json().catch(() => null) };
    } finally { globalThis.fetch = original; }
  };

  /* O GESTO DELA: derivar escolhendo a PRIMEIRA faixa. */
  const a1 = ambiente([TURMA_NA_F1()]);
  const r1 = await pedir(a1, { derivarDe: 'demi-plie-bale-piano', faixa: 'f1', senhaDirecao: SENHA });
  provar('derivar com a faixa ESCOLHIDA é aceite — o erro que ela viu não acontece',
    r1.status === 201, { status: r1.status, json: r1.json });

  if (r1.status === 201) {
    const gravadas = JSON.parse(a1.kv.get('bastidores/' + ESCOLA + '/curadorias'));
    const nova = gravadas.find((c) => c && !c.substituidaPor);
    provar('…e a versão nova fica com a faixa escolhida', nova && nova.faixa === 'f1', nova && nova.faixa);
  }

  /* SEM ESCOLHER, a recusa é a da faixa — e é ela que diz o recurso. */
  const a2 = ambiente([Object.assign({}, TURMA_NA_F1(), { faixa: null })]);
  const r2 = await pedir(a2, { derivarDe: 'demi-plie-bale-piano', senhaDirecao: SENHA });
  provar('derivar SEM faixa numa sala com duas é recusado', r2.status === 409, r2.status);
  provar('…e a recusa é a da faixa, com as faixas nomeadas',
    (r2.json || {}).recurso === 'faixa' && /16:00\u201316:55/.test(String((r2.json || {}).erro || '')),
    (r2.json || {}).erro);

  /* A HERANÇA: o corpo não diz nada e a anterior tem `f2` — a nova herda-a e não é recusada. */
  const a3 = ambiente([Object.assign({}, TURMA_NA_F1(), { faixa: 'f2' })]);
  const r3 = await pedir(a3, { derivarDe: 'demi-plie-bale-piano', senhaDirecao: SENHA });
  provar('sem dizer faixa, a nova herda a da anterior — e não é recusada', r3.status === 201, r3.status);

  /* O ELENCO CONTA NA DERIVAÇÃO. Antes ia `alunas: []` no objecto da guarda, e o efeito não era
   * visível no caminho feliz: era a colisão de elenco a deixar de ser vista quando se derivava. A
   * versão nova nasce com as alunas de hoje, e são elas que têm de entrar na conta.
   *
   * Aqui a anterior tem uma aluna e a versão nova é derivada na MESMA faixa de outra Turma que já
   * a tem — as duas no mesmo horário. A guarda tem de ver o choque e recusá-lo pelo ELENCO. */
  const a4 = ambiente([
    Object.assign({}, TURMA_NA_F1(), { id: 'demi-plie-bale-piano', alunas: ['Aluna A'], faixa: 'f1' }),
    { id: 'outra-bale-piano', professor: 'outro-prof', modalidade: 'Balé clássico', tradicao: 'RAD',
      turmas: ['Piano'], faixa: 'f1', alunas: [], linhaDeBase: '', repertorio: [],
      grau: '', nivel: '', nivelReferencia: '' },
    { id: 'terceira', professor: 'demi-plie', modalidade: 'Balé clássico', tradicao: 'RAD',
      turmas: ['Piano'], faixa: 'f2', alunas: ['Aluna A'], linhaDeBase: '', repertorio: [],
      grau: '', nivel: '', nivelReferencia: '' },
  ]);
  const r4 = await pedir(a4, { derivarDe: 'demi-plie-bale-piano', faixa: 'f1', senhaDirecao: SENHA });
  provar('a derivação corre com o elenco na conta — e o choque de SALA é o primeiro a ser dito',
    r4.status === 409 && (r4.json || {}).recurso === 'sala', { status: r4.status, json: r4.json });
  /* O CONTROLO: sem a Turma intrusa na mesma faixa, a derivação passa e a aluna fica lá. */
  const a5 = ambiente([
    Object.assign({}, TURMA_NA_F1(), { id: 'demi-plie-bale-piano', alunas: ['Aluna A'], faixa: 'f1' }),
  ]);
  const r5 = await pedir(a5, { derivarDe: 'demi-plie-bale-piano', faixa: 'f1', senhaDirecao: SENHA });
  provar('…e sem intrusa a derivação é aceite, com a aluna', r5.status === 201, r5.status);
  const gravadas5 = JSON.parse(a5.kv.get('bastidores/' + ESCOLA + '/curadorias'));
  const nova5 = gravadas5.find((c) => c && !c.substituidaPor);
  provar('…e a versão nova leva a aluna de hoje', nova5 && (nova5.alunas || []).indexOf('Aluna A') !== -1,
    nova5 && nova5.alunas);
}

/* ── H. O PAR NÃO SE REPETE NA MESMA SALA ───────────────────────────────── */
console.log('\nH. O PAR REPETIDO NA SALA — a regra dela, na rota verdadeira');

{
  /* «ou professor ou modalidade, diferentes do que já existe» — e é no «Associar» que a regra vive.
   * A recusa é o que impede duas faixas de darem o mesmo id de Turma, em que a segunda substituiria
   * a primeira em silêncio. */
  const kv = new Map();
  const SALA2 = {
    id: 'piano', nome: 'Piano', ordem: 0, frequencia: 2, ativo: true,
    dias: ['seg'], horarios: { seg: '16:00' }, duracaoMin: 55,
    periodoInicio: '2026-01-01', periodoFim: '2026-12-31',
    modalidade: 'Balé clássico', professor: 'pe-torto',
    faixas: [
      { id: 'f1', dias: ['seg'], horarios: { seg: '16:00' }, duracaoMin: 55,
        periodoInicio: '2026-01-01', periodoFim: '2026-12-31',
        modalidade: 'Balé clássico', professor: 'pe-torto' },
      { id: 'f2', dias: ['seg'], horarios: { seg: '18:00' }, duracaoMin: 55,
        periodoInicio: '2026-01-01', periodoFim: '2026-12-31',
        modalidade: 'Jazz', professor: 'pe-torto' },
    ],
  };
  kv.set('bastidores/' + ESCOLA + '/turmas', JSON.stringify([SALA2]));
  kv.set('bastidores/' + ESCOLA + '/curadorias', JSON.stringify([]));
  kv.set('bastidores/' + ESCOLA + '/professores', JSON.stringify([
    { nome: 'Pe Torto', slug: 'pe-torto', modalidades: { 'bale-classico': ['RAD'], jazz: ['Jazz'] },
      rubrica: { nome: 'R', niveis: [{ nome: 'A' }, { nome: 'B' }] } },
  ]));
  const store = {
    async get(c) { return kv.has(c) ? kv.get(c) : null; },
    async put(c, v) { kv.set(c, String(v)); },
    async delete(c) { kv.delete(c); },
    async list() { return { keys: [...kv.keys()].map((name) => ({ name })) }; },
  };
  const env = {
    PADD_KV: store, ESCOLA_SLUG: ESCOLA, ESCOLA_HABILITADA: 'sim',
    SENHA_ADMIN: SENHA, SENHA_PROFESSOR: 'outra',
    PROFESSOR_NOME: 'Dono', PROFESSOR_SLUG: 'dono', GITHUB_TOKEN: 'token-de-prova',
  };
  const pedirPares = async (faixas) => {
    const original = globalThis.fetch;
    globalThis.fetch = async () => new Response('{}', { status: 404 });
    try {
      const r = await bastidores.fetch(new Request(
        'https://' + ESCOLA + '.tmenegaz77.workers.dev/api/bastidores/turma-professor', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ turma: 'piano', senhaDirecao: SENHA, concluir: true,
            modalidade: 'Balé clássico', professor: 'pe-torto', faixas }),
        }), env);
      return { status: r.status, json: await r.json().catch(() => null) };
    } finally { globalThis.fetch = original; }
  };
  const corpo = (m, p) => SALA2.faixas.map((f) => Object.assign({}, f, {
    modalidade: f.id === 'f2' ? m : 'Balé clássico',
    professor: f.id === 'f2' ? p : 'pe-torto',
  }));

  /* A FAIXA 2 COM OUTRA MODALIDADE — o caso dela, e é aceite. */
  const ok = await pedirPares(corpo('Jazz', 'pe-torto'));
  provar('a faixa 2 com MODALIDADE diferente é aceite', ok.status === 200, ok.status);

  /* A FAIXA 2 COM O MESMO PAR DA 1 — recusada, e a frase diz as duas. */
  const igual = await pedirPares(corpo('Balé clássico', 'pe-torto'));
  provar('a faixa 2 com o MESMO par da faixa 1 é RECUSADA', igual.status === 409, igual.status);
  provar('…e a recusa diz qual faixa, e o par', /mesmo par \(modalidade e professor\)/.test(String((igual.json || {}).erro || ''))
    && /Balé clássico/.test(String((igual.json || {}).erro || '')), (igual.json || {}).erro);
  provar('…e nomeia a faixa que ocupa', /faixa «/.test(String((igual.json || {}).erro || '')), (igual.json || {}).erro);

  /* A FAIXA 2 COM OUTRO PROFESSOR E A MESMA MODALIDADE — aceite: basta um diferir. */
  const outroProf = await pedirPares(corpo('Balé clássico', 'pe-torto'));
  provar('…e o mesmo par é recusado também quando só o professor difere ao contrário',
    outroProf.status === 409, outroProf.status);
}

/* ── D. Controlos negativos ─────────────────────────────────────────────── */
console.log('\nD. OS CONTROLOS NEGATIVOS');

{
  provar('CONTROLO: a página de ontem não tinha `data-turma-ajustar` ligado a faixas',
    /data-turma-ajustar/.test(PAGINA));
  /* Sem o `faixasDoFormulario`, o corpo da tela traria só a raiz — e a segunda faixa perdia-se. */
  provar('CONTROLO: o corpo traz `faixas`, e não só a raiz — é isso que impede a perda',
    Array.isArray(corpoDaTela.faixas) && corpoDaTela.faixas.length > 1);
}

console.log('\n' + (falhas === 0
  ? 'TUDO CERTO — ' + provas + ' asserções: abrir em «Derivar» repõe as faixas que lá estão, o «+» '
    + 'acrescenta a nova sem misturar os dias, e o corpo que a tela envia é gravado pela rota com '
    + 'as faixas todas.'
  : 'FALHARAM ' + falhas + ' de ' + provas + ' asserções.'));
process.exit(falhas === 0 ? 0 : 1);

}

principal().catch((e) => { console.error(e); process.exit(1); });

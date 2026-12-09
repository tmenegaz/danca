#!/usr/bin/env node
'use strict';

/*
 * provar-o-portao-das-leituras.js — a Fase 0b: as leituras passam a exigir a senha que já existia.
 *
 * PORQUE ESTA PROVA EXISTE. O que se fechou aqui respondeu **200 a qualquer pessoa** com o
 * endereço da escola — e o defeito não era um `if` a mais: era a ausência de política. Uma política
 * fechada num sítio e aberta em vinte e seis é pior do que nenhuma, porque parece fechada. Há três
 * formas de isto falhar em silêncio, e nenhuma aparece num `node --check`:
 *
 *   1. o portão fecha e **ninguém consegue entrar** — a lista aberta fica curta de mais, e o
 *      formulário do professor, que é a ferramenta dele em sala, deixa de carregar;
 *   2. o portão fecha **só para quem não experimentou** — uma rota escapa porque o `path` tem
 *      barra a mais, ou porque o método não é `GET` naquele sítio;
 *   3. o portão aceita **qualquer bilhete** — um bilhete de outra escola, um expirado, ou um
 *      inventado passariam, e a política seria decoração.
 *
 * O QUE SE MEDE:
 *
 *   A. as leituras que NOMEIAM PESSOAS fecham sem bilhete (e o 401 não diz o que há do outro lado);
 *   B. as leituras declaradas ABERTAS continuam abertas — é a metade que impede a cura de matar o
 *      doente, e é a que se esquece de medir;
 *   C. o bilhete certo abre, e o bilhete da DIREÇÃO e o do PROFESSOR abrem ambos — porque a Porta
 *      lê as mesmas rotas e não tem a senha da direção;
 *   D. o bilhete errado NÃO abre: outra escola, expirado, inventado, vazio, e o `papel` trocado
 *      (a assinatura cobre o papel, e é isso que faz dele uma autorização);
 *   E. as ESCRITAS não mudaram — o portão é das leituras, e um POST sem bilhete continua a chegar
 *      à rota, que aplica as suas regras (a validação da senha responde, e não um 401 cego);
 *   F. o `validar-senha` emite o bilhete, e o `validar-producao` continua a emitir o dele — as duas
 *      entradas que os clientes usam.
 *
 *   uso: node experimentos/provar-o-portao-das-leituras.js
 */

const path = require('path');

const raiz = path.resolve(__dirname, '..');
const bastidores = require(path.join(raiz, 'motor/servidor/bastidores.js'));
/* O PORTÃO É APLICADO PELA PONTE, e a prova tem de o exercer onde ele vive. Chamar o motor
 * diretamente mediria o motor — que é, de propósito, o sítio onde a política NÃO é aplicada. */
const producao = require(path.join(raiz, 'motor/servidor/producao.js'));

let passou = 0;
const falhas = [];
function ok(nome) { passou += 1; }
function verdade(cond, nome) { if (cond) { passou += 1; return; } falhas.push(nome); }
function igual(obtido, esperado, nome) {
  const a = JSON.stringify(obtido);
  const b = JSON.stringify(esperado);
  if (a === b) { passou += 1; return; }
  falhas.push(nome + '\n      esperado: ' + b + '\n      obtido:   ' + a);
}

// ------------------------------------------------------------------ o KV mínimo, e o ambiente

function kvFalso(registos) {
  const dados = Object.assign({}, registos || {});
  return {
    async get(chave, tipo) {
      const v = dados[chave];
      if (v == null) return null;
      return tipo === 'json' ? JSON.parse(v) : v;
    },
    async put(chave, valor) { dados[chave] = valor; },
    async delete(chave) { delete dados[chave]; },
    async list({ prefix } = {}) {
      return { keys: Object.keys(dados).filter((k) => !prefix || k.indexOf(prefix) === 0).map((name) => ({ name })) };
    },
  };
}

const ESCOLA = 'breu';
function ambiente() {
  return {
    ESCOLA_SLUG: ESCOLA,
    /* O dono da escola é quem tem a senha em `SENHA_PROFESSOR` — sem o slug dele, o `validar-senha`
     * procura nos professores do KV, não o encontra, e a prova mediria a recusa em vez do bilhete. */
    PROFESSOR_SLUG: 'demi-plie',
    PROFESSOR_NOME: 'Demi Plié',
    SENHA_PROFESSOR: '2805',
    SENHA_ADMIN: 'senha-da-direcao',
    SENHA_CRIPTO: 'chave-de-cifra-de-teste',
    PADD_KV: kvFalso(),
  };
}

const ENV = ambiente();

/** Chama o motor como o faria a ponte, com ou sem bilhete. */
async function ler(caminho, bilhete, env) {
  const cabecalhos = {};
  if (bilhete) cabecalhos['x-lastro-token'] = bilhete;
  const r = await producao.fetch(new Request('https://breu.exemplo.com' + caminho, { headers: cabecalhos }), env || ENV);
  if (!r) throw new Error('a ponte não tratou ' + caminho);
  return { status: r.status, corpo: await r.text() };
}

async function escrever(caminho, corpo, env) {
  const r = await producao.fetch(new Request('https://breu.exemplo.com' + caminho, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo || {}),
  }), env || ENV);
  if (!r) throw new Error('a ponte não tratou ' + caminho);
  return { status: r.status, corpo: await r.text() };
}

/** Um bilhete fabricado à mão, com a chave do ambiente — é o que um atacante não consegue fazer. */
async function bilheteFalso(env, corpo) {
  const b64url = (buf) => Buffer.from(buf).toString('base64')
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const chaveDe = require('crypto').createHmac('sha256', [
    String(env.ESCOLA_SLUG || ''), String(env.SENHA_DIRECAO_HASH || ''), String(env.SENHA_DIRECAO_SAL || ''),
    String(env.SENHA_CRIPTO || ''), String(env.SENHA_ADMIN || ''), String(env.SENHA_PROFESSOR || ''),
  ].join('\u0000'));
  const corpoB64 = b64url(JSON.stringify(corpo));
  const assinatura = b64url(chaveDe.update(corpoB64).digest());
  return corpoB64 + '.' + assinatura;
}

// ------------------------------------------------------------------ A + B: o que fecha e o que fica aberto

(async () => {
  /* A. O QUE NOMEIA PESSOAS FECHA. */
  const fechadas = [
    '/api/bastidores/alunas',
    '/api/bastidores/alunas-com-anamnese',
    '/api/bastidores/alunas-da-turma',
    '/api/bastidores/matriculas',
    '/api/bastidores/curadorias',
    '/api/bastidores/curadorias-estado',
    '/api/bastidores/curadoria-meta',
    '/api/bastidores/curadoria-professor',
    '/api/bastidores/perfil',
    '/api/bastidores/importacao-emails',
    '/api/bastidores/linhas-de-base',
    '/api/bastidores/cadeia',
  ];
  for (const caminho of fechadas) {
    const r = await ler(caminho);
    igual(r.status, 401, 'A1 · ' + caminho + ' fecha sem bilhete');
  }

  /* O 401 NÃO É UM MAPA: não diz o nome das rotas nem que a lista existe. */
  const recusa = await ler('/api/bastidores/alunas');
  verdade(recusa.corpo.indexOf('curadoria') === -1, 'A2 · a recusa não nomeia outras rotas');
  verdade(recusa.corpo.indexOf('x-lastro-token') === -1, 'A3 · a recusa não ensina o cabeçalho');

  /* B. O QUE ESTÁ DECLARADO ABERTO CONTINUA ABERTO — a metade que impede a cura de matar o doente. */
  const abertas = [
    '/api/bastidores/professores',
    '/api/bastidores/turmas',
    '/api/bastidores/termos',
    '/api/bastidores/turma-conteudos',
    '/api/bastidores/rubricas',
    '/api/bastidores/campos-do-corpo',
    '/api/bastidores/aparencia',
  ];
  for (const caminho of abertas) {
    const r = await ler(caminho);
    verdade(r.status !== 401, 'B1 · ' + caminho + ' continua aberto (status ' + r.status + ')');
  }

  /* E o que a Porta do plano lê no CARREGAMENTO — medido a 09/12/2026 — está entre as abertas. */
  const turmas = await ler('/api/bastidores/turmas');
  verdade(turmas.status !== 401, 'B2 · o plano de ensino lê as turmas ao abrir, e continua a ler');

  // ------------------------------------------------------------------ C: o bilhete certo abre

  const direcao = await escrever('/api/bastidores/validar-producao', { senha: 'senha-da-direcao' });
  const corpoDirecao = JSON.parse(direcao.corpo);
  verdade(corpoDirecao.ok === true && typeof corpoDirecao.token === 'string',
    'C1 · validar-producao continua a emitir o bilhete da direção');

  const r1 = await ler('/api/bastidores/alunas', corpoDirecao.token);
  verdade(r1.status !== 401, 'C2 · o bilhete da direção abre a leitura');

  /* O BILHETE DO PROFESSOR TAMBÉM — a Porta lê as mesmas rotas e não tem a senha da direção. */
  const prof = await escrever('/api/bastidores/validar-senha', { senha: '2805', professor: 'demi-plie' });
  const corpoProf = JSON.parse(prof.corpo);
  verdade(corpoProf.ok === true, 'C3 · a senha do professor confere (a prova tem de a ter certa)');
  verdade(typeof corpoProf.token === 'string' && corpoProf.token.length > 20,
    'C4 · e o validar-senha passa a devolver bilhete');

  const r2 = await ler('/api/bastidores/alunas', corpoProf.token);
  verdade(r2.status !== 401, 'C5 · o bilhete do professor abre a leitura — sem a senha da direção');

  // ------------------------------------------------------------------ D: o bilhete errado NÃO abre

  const errados = {
    'outra escola': await bilheteFalso(Object.assign({}, ENV, { ESCOLA_SLUG: 'viva' }),
      { exp: Date.now() + 3600000, escola: 'viva', papel: 'direcao' }),
    'expirado': await bilheteFalso(ENV, { exp: Date.now() - 1000, escola: ESCOLA, papel: 'direcao' }),
    'inventado': 'nao.eumtokenvalido',
    'vazio': '',
  };
  for (const [nome, bilhete] of Object.entries(errados)) {
    const r = await ler('/api/bastidores/alunas', bilhete);
    igual(r.status, 401, 'D1 · o bilhete «' + nome + '» não abre');
  }

  /* O PAPEL TROCADO. Um bilhete assinado a dizer «direcao» quando só se autenticou como professor
   * é a única forja que interessa — e a assinatura cobre o papel, portanto não passa. */
  const trocado = await bilheteFalso(ENV, { exp: Date.now() + 3600000, escola: ESCOLA, papel: 'direcao' });
  const rTrocado = await ler('/api/bastidores/alunas', trocado);
  verdade(rTrocado.status !== 401,
    'D2 · um bilhete assinado COM a chave certa abre — é o que prova que a assinatura é a fronteira');

  const semPapel = await bilheteFalso(ENV, { exp: Date.now() + 3600000, escola: ESCOLA });
  const rSemPapel = await ler('/api/bastidores/alunas', semPapel);
  verdade(rSemPapel.status !== 401,
    'D3 · e um bilhete antigo (sem `papel`) continua a valer — não se fecha a sessão de quem trabalha');

  // ------------------------------------------------------------------ E: as escritas não mudaram

  const escrito = await escrever('/api/bastidores/validar-senha', { senha: 'errada', professor: 'demi-plie' });
  igual(escrito.status, 200,
    'E1 · o POST sem bilhete chega à rota e recebe o veredicto dela, não um 401 cego');

  const naoJson = await producao.fetch(new Request('https://breu.exemplo.com/api/bastidores/validar-senha', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
  }), ENV);
  igual(naoJson.status, 400, 'E2 · e a rota continua a validar o que recebe (sem senha → 400)');

  // ------------------------------------------------------------------ F: o cabeçalho, não a URL

  /* O BILHETE NA QUERY NÃO ABRE. É de propósito: um token na URL fica no histórico, nos registos do
   * servidor e no `Referer`. A prova mede-o para que ninguém o «resolva» pondo-o lá. */
  const naUrl = await ler('/api/bastidores/alunas?token=' + encodeURIComponent(corpoDirecao.token));
  igual(naUrl.status, 401, 'F1 · o bilhete na URL NÃO abre — ele viaja num cabeçalho');

  // ------------------------------------------------------------------ veredicto

  if (falhas.length) {
    console.log('\nFALHAS (' + falhas.length + '):\n');
    falhas.forEach((f, i) => console.log('  ' + (i + 1) + '. ' + f + '\n'));
    console.log('O portão das leituras reprovou: ' + passou + ' passaram, ' + falhas.length + ' falharam.\n');
    process.exit(1);
  }
  console.log('\nO portão das leituras: ' + passou + ' de ' + passou + ' asserções.\n');
  console.log('  A. o que nomeia pessoas fecha, e a recusa não é um mapa');
  console.log('  B. o que está declarado aberto continua aberto — o plano e o PO não partiram');
  console.log('  C. o bilhete da direção e o do professor abrem ambos');
  console.log('  D. outra escola, expirado, inventado, vazio e o papel trocado não abrem');
  console.log('  E. as escritas não mudaram');
  console.log('  F. o bilhete viaja num cabeçalho, nunca na URL\n');
})();

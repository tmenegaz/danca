#!/usr/bin/env node
'use strict';

/*
 * provar-a-liberacao-de-acesso.js — a fase 4 e 5 do canal de chamados (09/12/2026).
 *
 * PORQUE ESTA PROVA EXISTE. Este mecanismo é o **único sítio do sistema onde um IP de pessoa é
 * escrito**, e é ele que vai decidir se um aparelho entra ou não. Há cinco formas de falhar em
 * silêncio, e nenhuma aparece num `node --check`:
 *
 *   1. **um token de `visita` abrir uma liberação** — a separação dos âmbitos seria uma convenção
 *      de nomes em vez de aritmética, e o link do consultor abriria a escola;
 *   2. **o link servir duas vezes** — e um telefone emprestado autoriza uma rede inteira;
 *   3. **um acesso revogado continuar a abrir** — e a revogação seria decorativa;
 *   4. **o registo ficar sem o IP** — e a autorização não teria o que autorizar; ou pior,
 *      **guardá-lo quando não deve** (num chamado);
 *   5. **o token ficar no registo** — e quem ler o KV abre a escola. O que se guarda é o **hash**.
 *
 * O QUE SE MEDE:
 *
 *   A. a criação — os três dados obrigatórios, o e-mail e o telefone, e o hash que não pode faltar;
 *   B. o âmbito — `liberacao` ≠ `visita`, medido no hash, que é onde a separação é real;
 *   C. o estado — os cinco, e a ORDEM em que são verificados (revogado > usado > expirado > válido);
 *   D. o abrir — o IP entra, e sem IP não se abre; o seu segundo uso é recusado;
 *   E. a revogação — desfaz o acesso e NÃO apaga a prova do que aconteceu;
 *   F. o registo — sem token, sem surpresas: os campos são os declarados;
 *   G. as vagas — um link criado e nunca usado não ocupa vaga.
 *
 *   uso: node experimentos/provar-a-liberacao-de-acesso.js
 */

const path = require('path');

const raiz = path.resolve(__dirname, '..');
const liberacao = require(path.join(raiz, 'motor/nucleo/liberacao.js'));
const segredo = require(path.join(raiz, 'motor/nucleo/segredo.js'));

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

const AGORA = '2026-12-09T22:00:00.000Z';
const PESSOA = { nome: 'Maria Aparecida Souza', email: 'maria@exemplo.com', telefone: '(54) 99999-0000' };
const HASH = 'a'.repeat(64);

(async () => {
  // ---------------------------------------------------------------- A: a criação

  {
    const r = liberacao.criar(PESSOA, { escola: 'breu', hash: HASH, quando: AGORA });
    verdade(r.ok, 'A1 · os três dados e o hash criam o registo', r.erros);
    igual(r.registo.escola, 'breu', 'A2 · o registo sabe de que escola é');
    igual(r.registo.pessoa.email, 'maria@exemplo.com', 'A3 · o e-mail fica — é por ele que o link vai');
    igual(r.registo.estado, undefined, 'A4 · o estado NÃO é guardado — ele deriva dos factos (abertoEm, expiraEm, revogadoEm)');
    igual(r.registo.abertoEm, null, 'A5 · e nasce por abrir');
    verdade(!('token' in r.registo), 'A6 · o registo NÃO tem o token');

    /* O PRAZO É SETE DIAS — a decisão D4, e o cálculo é o do `segredo.validadeDe`. */
    const seteDias = (new Date(r.registo.expiraEm) - new Date(AGORA)) / 86400000;
    igual(Math.round(seteDias), 7, 'A7 · o link vale sete dias, e não os trinta da visita');
    igual(liberacao.DIAS_DE_VALIDADE, 7, 'A8 · …e o prazo está declarado no módulo, não escondido na conta');

    /* OS TRÊS SÃO OBRIGATÓRIOS, e a recusa é por campo. */
    const vazio = liberacao.criar({}, { escola: 'breu', hash: HASH, quando: AGORA });
    verdade(vazio.ok === false, 'A9 · sem os três dados não há registo');
    igual(vazio.erros.map((e) => e.campo).sort(), ['email', 'nome', 'telefone'],
      'A10 · …e a recusa nomeia os três campos que faltam');

    const semHash = liberacao.criar(PESSOA, { escola: 'breu', quando: AGORA });
    verdade(semHash.ok === false && semHash.erros.some((e) => e.campo === 'hash'),
      'A11 · sem hash não há registo — um acesso que não se confere não existe', semHash.erros);

    const semEscola = liberacao.criar(PESSOA, { hash: HASH, quando: AGORA });
    verdade(semEscola.ok === false && semEscola.erros.some((e) => e.campo === 'escola'),
      'A12 · sem escola não há registo', semEscola.erros);

    /* O E-MAIL E O TELEFONE TÊM FORMA — e o telefone NÃO é normalizado (não se adivinha o país). */
    const mauEmail = liberacao.criar(Object.assign({}, PESSOA, { email: 'maria.exemplo.com' }), { escola: 'breu', hash: HASH, quando: AGORA });
    verdade(mauEmail.ok === false && mauEmail.erros.some((e) => e.campo === 'email'), 'A13 · um e-mail sem arroba é recusado');
    const mauTel = liberacao.criar(Object.assign({}, PESSOA, { telefone: '1234' }), { escola: 'breu', hash: HASH, quando: AGORA });
    verdade(mauTel.ok === false && mauTel.erros.some((e) => e.campo === 'telefone'), 'A14 · um telefone de quatro dígitos é recusado');
    igual(r.registo.pessoa.telefone, '(54) 99999-0000',
      'A15 · …e o telefone guarda-se COMO VEIO — normalizar exigiria adivinhar o país');
  }

  // ---------------------------------------------------------------- B: o âmbito

  {
    const token = segredo.novoToken();
    const hLib = await segredo.hashDoToken('liberacao', token);
    const hVis = await segredo.hashDoToken('visita', token);
    const hAce = await segredo.hashDoToken('acesso', token);

    verdade(hLib !== hVis, 'B1 · o mesmo token tem hashes diferentes em «liberacao» e «visita»');
    verdade(hLib !== hAce, 'B2 · …e em «liberacao» e «acesso»');
    verdade(hVis !== hAce, 'B3 · …e os três são distintos entre si');
    verdade(segredo.AMBITOS.includes('liberacao'), 'B4 · o âmbito novo está DECLARADO no segredo');

    /* A CONSEQUÊNCIA PRÁTICA: um registo de liberação criado com o hash de um token de VISITA não
     * confere quando o token de visita é apresentado — porque o hash calculado no `liberacao` é
     * outro. É a asserção que faz a separação valer. */
    const reg = liberacao.criar(PESSOA, { escola: 'breu', hash: hVis, quando: AGORA }).registo;
    const hDoToken = await segredo.hashDoToken('liberacao', token);
    verdade(reg.tokenHash !== hDoToken,
      'B5 · um registo feito com o hash de «visita» NÃO confere com o hash de «liberacao» do mesmo token');
    verdade(reg.tokenHash === hVis,
      'B6 · …e o que está guardado é o hash tal como foi dado — o módulo não recalcula (não conhece o token)');
    igual(token.length, 32, 'B7 · o token tem 32 hex — o CSPRNG do runtime');
  }

  // ---------------------------------------------------------------- C: o estado, e a ordem

  {
    const base = liberacao.criar(PESSOA, { escola: 'breu', hash: HASH, quando: AGORA }).registo;

    igual(liberacao.estadoDoRegisto(base, AGORA).estado, 'valido', 'C1 · um registo novo e sem uso está «valido»');
    igual(liberacao.estadoDoRegisto(null, AGORA).estado, 'inexistente', 'C2 · sem registo, «inexistente»');

    /* EXPIRADO — um segundo depois do prazo. */
    const depois = new Date(new Date(base.expiraEm).getTime() + 1000).toISOString();
    igual(liberacao.estadoDoRegisto(base, depois).estado, 'expirado', 'C3 · passado o prazo, «expirado»');
    const antes = new Date(new Date(base.expiraEm).getTime() - 1000).toISOString();
    igual(liberacao.estadoDoRegisto(base, antes).estado, 'valido', 'C4 · …e um segundo antes, ainda «valido»');

    /* USADO — e a A ORDEM importa: usado vence expirado, porque o que aconteceu informa mais. */
    const usado = Object.assign({}, base, { abertoEm: AGORA, redeDoAcesso: { ip: '189.45.12.7', asn: 1, colo: 'GRU', pais: 'BR' } });
    igual(liberacao.estadoDoRegisto(usado, AGORA).estado, 'usado', 'C5 · aberto, «usado»');
    igual(liberacao.estadoDoRegisto(usado, depois).estado, 'usado',
      'C6 · e «usado» vence «expirado» — o que aconteceu diz mais do que o prazo que passou');

    /* REVOGADO — e revogado vence tudo, porque foi ela que o fez. */
    const revogado = Object.assign({}, usado, { revogadoEm: AGORA });
    igual(liberacao.estadoDoRegisto(revogado, depois).estado, 'revogado',
      'C7 · «revogado» vence «usado» e «expirado» — é a decisão dela, e é a que manda');
  }

  // ---------------------------------------------------------------- D: o abrir

  {
    const base = liberacao.criar(PESSOA, { escola: 'breu', hash: HASH, quando: AGORA }).registo;
    const REDE = { ip: '189.45.12.7', asn: 28573, colo: 'GRU', pais: 'BR' };

    const r = liberacao.abrir(base, REDE, AGORA);
    verdade(r.ok, 'D1 · com rede, o link abre', r);
    igual(r.registo.redeDoAcesso.ip, '189.45.12.7', 'D2 · e o IP fica guardado — é a prova do que foi autorizado');
    igual(r.registo.redeDoAcesso.asn, 28573, 'D3 · com o ASN, que distingue «mesma rede» de «outra rede»');
    verdade(r.registo.abertoEm === AGORA, 'D4 · e o instante do clique');

    /* SEM IP NÃO SE ABRE — e é a regra que impede um «aberto» sem se saber de onde. */
    const semIp = liberacao.abrir(base, { asn: 28573 }, AGORA);
    verdade(semIp.ok === false, 'D5 · sem IP o link NÃO abre');
    igual(semIp.estado, 'sem-rede', 'D6 · …e o motivo é «sem-rede», que a interface sabe dizer');
    const semRede = liberacao.abrir(base, null, AGORA);
    verdade(semRede.ok === false && semRede.estado === 'sem-rede', 'D7 · …e sem objecto de rede, o mesmo');

    /* O SEGUNDO USO É RECUSADO — D3, «uma vez». */
    const segundo = liberacao.abrir(r.registo, { ip: '200.1.2.3' }, '2026-12-10T10:00:00.000Z');
    verdade(segundo.ok === false, 'D8 · o link NÃO abre uma segunda vez');
    igual(segundo.estado, 'usado', 'D9 · …e o motivo é «usado»');
    igual(r.registo.redeDoAcesso.ip, '189.45.12.7',
      'D10 · …e o IP guardado continua a ser o do PRIMEIRO aparelho — o segundo não o substitui');

    /* E O HISTÓRICO CONTA-O. */
    igual(r.registo.historico.map((e) => e.o), ['criado', 'aberto'], 'D11 · o histórico tem «criado» e «aberto»');
  }

  // ---------------------------------------------------------------- E: a revogação

  {
    const base = liberacao.criar(PESSOA, { escola: 'breu', hash: HASH, quando: AGORA }).registo;
    const aberto = liberacao.abrir(base, { ip: '189.45.12.7' }, AGORA).registo;

    const rev = liberacao.revogar(aberto, '2026-12-11T09:00:00.000Z', 'a pessoa trocou de telemóvel');
    verdade(rev.ok && rev.mudou, 'E1 · revogar um acesso usado funciona');
    igual(rev.registo.revogadoEm, '2026-12-11T09:00:00.000Z', 'E2 · e o instante fica');

    /* A PROVA NÃO SE APAGA: o que aconteceu continua lá. */
    igual(rev.registo.abertoEm, AGORA, 'E3 · o «abertoEm» NÃO se apaga — o que aconteceu continua a ser verdade');
    igual(rev.registo.redeDoAcesso.ip, '189.45.12.7', 'E4 · e o IP também não — é o que foi autorizado');
    igual(liberacao.estadoDoRegisto(rev.registo, AGORA).estado, 'revogado', 'E5 · e o estado passa a «revogado»');

    const outra = liberacao.revogar(rev.registo, '2026-12-12T09:00:00.000Z');
    verdade(outra.ok && outra.mudou === false, 'E6 · revogar duas vezes não é mudança');
    igual(outra.registo.revogadoEm, '2026-12-11T09:00:00.000Z', 'E7 · …e não reescreve a data da primeira');

    /* UM ACESSO REVOGADO NÃO ABRE — e a frase diz que foi a escola. */
    const tentar = liberacao.abrir(rev.registo, { ip: '1.2.3.4' }, AGORA);
    verdade(tentar.ok === false && tentar.estado === 'revogado', 'E8 · um acesso revogado não abre');

    igual(liberacao.revogar(null, AGORA).ok, false, 'E9 · revogar o que não existe é `ok:false`, e não uma excepção');
  }

  // ---------------------------------------------------------------- F: o registo não tem segredo

  {
    const reg = liberacao.criar(PESSOA, { escola: 'breu', hash: HASH, quando: AGORA }).registo;
    const campos = Object.keys(reg).sort();
    igual(campos, ['abertoEm', 'criadoEm', 'escola', 'expiraEm', 'historico', 'id', 'motivo',
      'pessoa', 'redeDoAcesso', 'revogadoEm', 'tokenHash'],
    'F1 · os campos do registo são exactamente os declarados');

    const texto = JSON.stringify(reg);
    verdade(texto.indexOf('token') === -1 || texto.indexOf('tokenHash') !== -1,
      'F2 · a única coisa que se chama «token» é o HASH');
    verdade(!/\b[0-9a-f]{32}\b/.test(texto.replace(HASH, '')),
      'F3 · não há nenhum valor de 32 hex no registo — um token tem 32, um hash tem 64');
    /* E O HASH TEM 64 HEX, que é o SHA-256 — não 32, que é o token. */
    igual(reg.tokenHash.length, 64, 'F4 · o hash guardado tem 64 hex (SHA-256), e não 32 (o token)');
  }

  // ---------------------------------------------------------------- G: as vagas

  {
    const novo = liberacao.criar(PESSOA, { escola: 'breu', hash: HASH, quando: AGORA }).registo;
    const usado = liberacao.abrir(novo, { ip: '189.45.12.7' }, AGORA).registo;
    const revogado = liberacao.revogar(usado, AGORA).registo;

    igual(liberacao.vagasOcupadas([novo]), 0,
      'G1 · um link criado e nunca usado NÃO ocupa vaga — não autorizou aparelho nenhum');
    igual(liberacao.vagasOcupadas([usado]), 1, 'G2 · um link usado ocupa uma vaga');
    igual(liberacao.vagasOcupadas([revogado]), 0, 'G3 · e revogado liberta-a');
    igual(liberacao.vagasOcupadas([novo, usado, revogado]), 1, 'G4 · a conta soma o que interessa, e só');
    igual(liberacao.vagasOcupadas([]), 0, 'G5 · sem acessos, zero');
    igual(liberacao.vagasOcupadas(null), 0, 'G6 · e sem lista também — o `.filter` sobre uma leitura vazia não rebenta');
  }

  // ---------------------------------------------------------------- as frases

  {
    for (const e of ['valido', 'usado', 'expirado', 'revogado', 'inexistente', 'sem-rede']) {
      const f = liberacao.fraseDoEstado(e);
      verdade(Boolean(f) && f.length > 10, 'F5 · a frase de «' + e + '» existe');
      verdade(!/token|hash|IP\b|404/i.test(f), 'F6 · …e a frase de «' + e + '» não é técnica', f);
    }
    igual(liberacao.fraseDoEstado('inventado'), liberacao.FRASES.inexistente,
      'F7 · um estado inventado cai na frase mais segura, que não revela nada');
  }

  // ---------------------------------------------------------------- veredicto

  if (falhas.length) {
    console.log('\nFALHAS (' + falhas.length + '):\n');
    falhas.forEach((f, i) => console.log('  ' + (i + 1) + '. ' + f + '\n'));
    console.log('A liberação de acesso reprovou: ' + passou + ' passaram, ' + falhas.length + ' falharam.\n');
    process.exit(1);
  }
  console.log('\nA liberação de acesso: ' + passou + ' de ' + passou + ' asserções.\n');
  console.log('  A. a criação — os três dados, o prazo de sete dias e o hash que não pode faltar');
  console.log('  B. o âmbito — «liberacao» ≠ «visita», medido no hash');
  console.log('  C. o estado — os cinco, e a ordem (revogado > usado > expirado > válido)');
  console.log('  D. o abrir — o IP entra, sem IP não abre, e o segundo uso é recusado');
  console.log('  E. a revogação — desfaz o acesso e não apaga a prova');
  console.log('  F. o registo — o único «token» é o hash, e o hash tem 64 hex');
  console.log('  G. as vagas — um link nunca usado não ocupa vaga\n');
})();

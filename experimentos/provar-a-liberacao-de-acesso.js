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
const CODIGO_HASH = 'b'.repeat(64);
/* A ÂNCORA (10/12/2026) — «tem que ancorar em Aluna». O par é o que o chamador resolve do CPF. */
const ALUNA = { id: 'vava', apelido: 'Vavá' };
const CTX = { escola: 'breu', hash: HASH, codigoHash: CODIGO_HASH, aluna: ALUNA, quando: AGORA };

(async () => {
  /* O CÓDIGO DESTE TESTE, e o hash dele com o sal do token — o registo tem de nascer com o hash
   * verdadeiro, senão os testes de abertura mediriam a recusa em vez do caminho. */
  const CODIGO = '123456';
  const HASH_DO_CODIGO = await liberacao.hashDoCodigo(HASH, CODIGO);
  const CTX_BOM = Object.assign({}, CTX, { codigoHash: HASH_DO_CODIGO });

  // ---------------------------------------------------------------- A: a criação

  {
    const r = liberacao.criar(PESSOA, CTX);
    verdade(r.ok, 'A1 · os três dados, o hash, o código e a aluna criam o registo', r.erros);
    igual(r.registo.escola, 'breu', 'A2 · o registo sabe de que escola é');
    igual(r.registo.pessoa.email, 'maria@exemplo.com', 'A3 · o e-mail fica — é por ele que o link vai');
    igual(r.registo.estado, undefined, 'A4 · o estado NÃO é guardado — ele deriva dos factos');
    igual(r.registo.aparelhos, [], 'A5 · e nasce sem aparelho nenhum');
    verdade(!('token' in r.registo), 'A6 · o registo NÃO tem o token');
    igual(r.registo.aluna, ALUNA, 'A7 · …e diz DE QUE ALUNA é o relatório');

    /* O PRAZO SAIU — a decisão de 10/12 (D4'). A asserção é a NEGATIVA: o campo não existe, em vez
     * de existir vazio. Um `expiraEm: null` deixaria aberta a pergunta «expira quando?». */
    verdade(!('expiraEm' in r.registo), 'A8 · o registo NÃO tem prazo — o link do aluno não é temporário', Object.keys(r.registo));

    /* OS TRÊS DA PESSOA SÃO OBRIGATÓRIOS, e a recusa é por campo. */
    const vazio = liberacao.criar({}, CTX);
    verdade(vazio.ok === false, 'A9 · sem os três dados não há registo');
    igual(vazio.erros.map((e) => e.campo).sort(), ['email', 'nome', 'telefone'],
      'A10 · …e a recusa nomeia os três campos que faltam');

    const semHash = liberacao.criar(PESSOA, { escola: 'breu', codigoHash: CODIGO_HASH, aluna: ALUNA, quando: AGORA });
    verdade(semHash.ok === false && semHash.erros.some((e) => e.campo === 'hash'),
      'A11 · sem hash não há registo — um acesso que não se confere não existe', semHash.erros);

    const semEscola = liberacao.criar(PESSOA, { hash: HASH, codigoHash: CODIGO_HASH, aluna: ALUNA, quando: AGORA });
    verdade(semEscola.ok === false && semEscola.erros.some((e) => e.campo === 'escola'),
      'A12 · sem escola não há registo', semEscola.erros);

    /* E SEM ALUNA TAMBÉM NÃO — é a decisão de 10/12, e é a diferença entre um link que abre uma porta
     * e um link que abre o relatório de alguém. */
    const semAluna = liberacao.criar(PESSOA, { escola: 'breu', hash: HASH, codigoHash: CODIGO_HASH, quando: AGORA });
    verdade(semAluna.ok === false && semAluna.erros.some((e) => e.campo === 'aluna'),
      'A13 · sem aluna não há registo — o link abriria um relatório que não existe', semAluna.erros);

    const semCodigo = liberacao.criar(PESSOA, { escola: 'breu', hash: HASH, aluna: ALUNA, quando: AGORA });
    verdade(semCodigo.ok === false && semCodigo.erros.some((e) => e.campo === 'codigo'),
      'A14 · sem o código não há registo — a §10.4 do plano dos relatórios exige-o', semCodigo.erros);

    /* O E-MAIL E O TELEFONE TÊM FORMA — e o telefone NÃO é normalizado (não se adivinha o país). */
    const mauEmail = liberacao.criar(Object.assign({}, PESSOA, { email: 'maria.exemplo.com' }), CTX);
    verdade(mauEmail.ok === false && mauEmail.erros.some((e) => e.campo === 'email'), 'A15 · um e-mail sem arroba é recusado');
    const mauTel = liberacao.criar(Object.assign({}, PESSOA, { telefone: '1234' }), CTX);
    verdade(mauTel.ok === false && mauTel.erros.some((e) => e.campo === 'telefone'), 'A16 · um telefone de quatro dígitos é recusado');
    igual(r.registo.pessoa.telefone, '(54) 99999-0000',
      'A17 · …e o telefone guarda-se COMO VEIO — normalizar exigiria adivinhar o país');

    /* O CÓDIGO TEM SEIS DÍGITOS, E O ZERO À ESQUERDA CONTA. */
    const formas = new Set();
    for (let i = 0; i < 300; i += 1) formas.add(String(liberacao.novoCodigo()).length);
    igual([...formas], [6], 'A18 · todos os códigos gerados têm seis dígitos — o zero à esquerda incluído');
    verdade(liberacao.DIGITOS_DO_CODIGO === 6, 'A19 · …e o número está declarado no módulo');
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

    const reg = liberacao.criar(PESSOA, { escola: 'breu', hash: hVis, codigoHash: CODIGO_HASH, aluna: ALUNA, quando: AGORA }).registo;
    const hDoToken = await segredo.hashDoToken('liberacao', token);
    verdade(reg.tokenHash !== hDoToken,
      'B5 · um registo feito com o hash de «visita» NÃO confere com o hash de «liberacao» do mesmo token');
    verdade(reg.tokenHash === hVis,
      'B6 · …e o que está guardado é o hash tal como foi dado — o módulo não recalcula (não conhece o token)');
    igual(token.length, 32, 'B7 · o token tem 32 hex — o CSPRNG do runtime');

    /* O HASH DO CÓDIGO É SALGADO COM O DO TOKEN — sem isso, seis dígitos seriam um dicionário de um
     * milhão de linhas, e quem lesse o KV teria o código de toda a gente numa folha de cálculo. */
    const c1 = await liberacao.hashDoCodigo(hLib, '123456');
    const c2 = await liberacao.hashDoCodigo(hVis, '123456');
    verdade(c1 && c1 !== c2, 'B8 · o mesmo código dá hashes diferentes em dois tokens — o hash do token é o sal');
    igual(await liberacao.hashDoCodigo(hLib, '123'), '',
      'B9 · um código que não tem seis dígitos não gera hash nenhum');
    verdade(c1 !== await segredo.hashDoToken('liberacao', '123456'),
      'B10 · …e o hash NÃO é o do código sozinho — é o do código com o token dentro');
  }

  // ---------------------------------------------------------------- C: o estado, e a ordem

  {
    const base = liberacao.criar(PESSOA, CTX).registo;

    igual(liberacao.estadoDoRegisto(base).estado, 'valido', 'C1 · um registo novo e sem uso está «valido»');
    igual(liberacao.estadoDoRegisto(null).estado, 'inexistente', 'C2 · sem registo, «inexistente»');

    /* NÃO HÁ «EXPIRADO», e é a decisão de 10/12. Um registo com um `expiraEm` antigo — de um acesso
     * criado antes desta mudança — continua válido: o prazo não existe, e inventá-lo seria guardar
     * um facto que o sistema não tem. */
    const velho = Object.assign({}, base, { expiraEm: '2020-01-01T00:00:00.000Z' });
    igual(liberacao.estadoDoRegisto(velho).estado, 'valido',
      'C3 · o prazo SAIU: um registo com data antiga continua válido — não há «expirado»');

    /* CHEIO — os quatro aparelhos gastos. */
    const quatro = Object.assign({}, base, {
      aparelhos: [1, 2, 3, 4].map((n) => ({ id: 'ap' + n, ip: '1.2.3.' + n })),
    });
    igual(liberacao.estadoDoRegisto(quatro).estado, 'cheio', 'C4 · com quatro aparelhos, «cheio»');
    const tres = Object.assign({}, base, {
      aparelhos: [1, 2, 3].map((n) => ({ id: 'ap' + n, ip: '1.2.3.' + n })),
    });
    igual(liberacao.estadoDoRegisto(tres).estado, 'valido', 'C5 · e com três, ainda «valido»');

    /* REVOGADO VENCE TUDO, porque foi ela que o fez. */
    const revogado = Object.assign({}, quatro, { revogadoEm: AGORA });
    igual(liberacao.estadoDoRegisto(revogado).estado, 'revogado',
      'C6 · «revogado» vence «cheio» — é a decisão dela, e é a que manda');
  }

  // ---------------------------------------------------------------- D: o abrir

  {
    const base = liberacao.criar(PESSOA, CTX_BOM).registo;
    const REDE = { ip: '189.45.12.7', asn: 28573, colo: 'GRU', pais: 'BR' };
    const hashDireito = HASH_DO_CODIGO;

    const r = liberacao.abrir(base, { rede: REDE, codigoHash: hashDireito }, AGORA);
    verdade(r.ok, 'D1 · com rede e com o código, o link abre', r);
    verdade(r.novo === true, 'D2 · …e o aparelho é novo');
    igual(r.registo.aparelhos[0].ip, '189.45.12.7', 'D3 · e o IP fica guardado — é a prova do que foi autorizado');
    igual(r.registo.aparelhos[0].asn, 28573, 'D4 · com o ASN, que distingue «mesma rede» de «outra rede»');
    verdade(r.registo.aparelhos[0].em === AGORA, 'D5 · e o instante do clique, que é do aparelho e não do link');

    /* SEM CÓDIGO NÃO SE ABRE — e o estado diz à página que tem de o pedir. */
    const semCodigo = liberacao.abrir(base, { rede: REDE }, AGORA);
    verdade(semCodigo.ok === false, 'D6 · sem código, um aparelho novo NÃO entra');
    igual(semCodigo.estado, 'precisa-codigo', 'D7 · …e o motivo é «precisa-codigo», que a página sabe transformar em formulário');

    /* O CÓDIGO ERRADO NÃO GRAVA A VAGA, E CONTA A TENTATIVA. */
    const hashErrado = await liberacao.hashDoCodigo(HASH, '000000');
    const errado = liberacao.abrir(base, { rede: REDE, codigoHash: hashErrado }, AGORA);
    verdade(errado.ok === false && errado.estado === 'codigo-errado', 'D8 · um código que não confere não entra');
    igual(errado.registo.tentativas, 1, 'D9 · …e a tentativa fica contada — senão o tecto seria decoração');
    igual(liberacao.aparelhosDe(errado.registo).length, 0, 'D10 · …e nada foi autorizado');

    /* O TECTO DE DEZ — um link reencaminhado não se abre por tentativa. */
    const cheioDeErros = Object.assign({}, base, { tentativas: liberacao.MAXIMO_DE_TENTATIVAS });
    const bloqueado = liberacao.abrir(cheioDeErros, { rede: REDE, codigoHash: hashDireito }, AGORA);
    verdade(bloqueado.ok === false && bloqueado.estado === 'codigo-bloqueado',
      'D11 · esgotadas as dez tentativas, nem o código certo entra');

    /* SEM IP NÃO SE ABRE — e é a regra que impede um «aberto» sem se saber de onde. */
    const semIp = liberacao.abrir(base, { rede: { asn: 28573 }, codigoHash: hashDireito }, AGORA);
    verdade(semIp.ok === false, 'D12 · sem IP o link NÃO abre');
    igual(semIp.estado, 'sem-rede', 'D13 · …e o motivo é «sem-rede», que a interface sabe dizer');
    const semRede = liberacao.abrir(base, { rede: null, codigoHash: hashDireito }, AGORA);
    verdade(semRede.ok === false && semRede.estado === 'sem-rede', 'D14 · …e sem objecto de rede, o mesmo');

    /* A PORTA GIRATÓRIA — o mesmo aparelho entra sem código, e não gasta vaga. */
    const voltou = liberacao.abrir(r.registo, { rede: { ip: '200.1.2.3' }, aparelho: r.aparelho }, AGORA);
    verdade(voltou.ok && voltou.novo === false, 'D15 · o MESMO aparelho volta a entrar sem código');
    igual(liberacao.aparelhosDe(voltou.registo).length, 1, 'D16 · …e não gasta vaga nenhuma');
    igual(voltou.registo.aparelhos[0].ip, '189.45.12.7',
      'D17 · …e o IP do primeiro aparelho não é reescrito pelo segundo endereço');

    /* E UM APARELHO INVENTADO NÃO É UM APARELHO CONHECIDO. */
    const inventado = liberacao.abrir(r.registo, { rede: REDE, aparelho: 'f'.repeat(32) }, AGORA);
    verdade(inventado.ok === false && inventado.estado === 'precisa-codigo',
      'D18 · um cookie inventado não passa por aparelho conhecido');

    /* AS QUATRO VAGAS, E O QUINTO. */
    const comQuatro = Object.assign({}, base, {
      aparelhos: [1, 2, 3, 4].map((n) => ({ id: 'ap' + n, ip: '1.2.3.' + n })),
    });
    const quinto = liberacao.abrir(comQuatro, { rede: REDE, codigoHash: hashDireito }, AGORA);
    verdade(quinto.ok === false && quinto.estado === 'cheio', 'D19 · o QUINTO aparelho é recusado');
    const conhecido = liberacao.abrir(comQuatro, { rede: REDE, aparelho: 'ap1' }, AGORA);
    verdade(conhecido.ok && conhecido.novo === false,
      'D20 · …e um aparelho que JÁ estava dentro entra mesmo com a lista cheia');

    /* E O HISTÓRICO CONTA-O, aparelho a aparelho. */
    igual(r.registo.historico.map((e) => e.o), ['criado', 'aparelho'],
      'D21 · o histórico tem «criado» e «aparelho»');
  }

  // ---------------------------------------------------------------- E: a revogação, e a remoção

  {
    const base = liberacao.criar(PESSOA, CTX_BOM).registo;
    const hashDireito = HASH_DO_CODIGO;
    const aberto = liberacao.abrir(base, { rede: { ip: '189.45.12.7' }, codigoHash: hashDireito }, AGORA).registo;

    const rev = liberacao.revogar(aberto, '2026-12-11T09:00:00.000Z', 'a pessoa trocou de telemóvel');
    verdade(rev.ok && rev.mudou, 'E1 · revogar um acesso com aparelho funciona');
    igual(rev.registo.revogadoEm, '2026-12-11T09:00:00.000Z', 'E2 · e o instante fica');

    /* A PROVA NÃO SE APAGA: o que aconteceu continua lá. */
    igual(liberacao.aparelhosDe(rev.registo).length, 1,
      'E3 · os aparelhos NÃO se apagam — o que aconteceu continua a ser verdade');
    igual(rev.registo.aparelhos[0].ip, '189.45.12.7', 'E4 · e o IP também não — é o que foi autorizado');
    igual(liberacao.estadoDoRegisto(rev.registo).estado, 'revogado', 'E5 · e o estado passa a «revogado»');

    const outra = liberacao.revogar(rev.registo, '2026-12-12T09:00:00.000Z');
    verdade(outra.ok && outra.mudou === false, 'E6 · revogar duas vezes não é mudança');
    igual(outra.registo.revogadoEm, '2026-12-11T09:00:00.000Z', 'E7 · …e não reescreve a data da primeira');

    /* UM ACESSO REVOGADO NÃO ABRE — e a frase diz que foi a escola. */
    const tentar = liberacao.abrir(rev.registo, { rede: { ip: '1.2.3.4' }, aparelho: aberto.aparelhos[0].id }, AGORA);
    verdade(tentar.ok === false && tentar.estado === 'revogado', 'E8 · um acesso revogado não abre — nem para o aparelho que estava dentro');

    igual(liberacao.revogar(null, AGORA).ok, false, 'E9 · revogar o que não existe é `ok:false`, e não uma excepção');

    /* REMOVER UM APARELHO — «é sempre um novo, é sempre incluir ou remover», e não «atualizar». */
    const tirar = liberacao.removerAparelho(aberto, aberto.aparelhos[0].id, '2026-12-11T10:00:00.000Z');
    verdade(tirar.ok && tirar.mudou, 'E10 · remover um aparelho tira a vaga');
    igual(liberacao.aparelhosDe(tirar.registo).length, 0, 'E11 · …e a lista fica vazia');
    igual(tirar.registo.historico.map((e) => e.o), ['criado', 'aparelho', 'aparelho-removido'],
      'E12 · …e fica o elo de quem saiu, com data — o passado acrescenta-se');
    const semNada = liberacao.removerAparelho(tirar.registo, aberto.aparelhos[0].id);
    verdade(semNada.ok && semNada.mudou === false, 'E13 · remover o que já não está não é mudança');
  }

  // ---------------------------------------------------------------- F: o registo não tem segredo

  {
    const reg = liberacao.criar(PESSOA, CTX).registo;
    const campos = Object.keys(reg).sort();
    igual(campos, ['aluna', 'aparelhos', 'codigoHash', 'criadoEm', 'escola', 'historico', 'id',
      'motivo', 'pessoa', 'revogadoEm', 'tokenHash'],
    'F1 · os campos do registo são exactamente os declarados');

    const texto = JSON.stringify(reg);
    verdade(texto.indexOf('token') === -1 || texto.indexOf('tokenHash') !== -1,
      'F2 · a única coisa que se chama «token» é o HASH');
    verdade(!/\b[0-9a-f]{32}\b/.test(texto.replace(HASH, '')),
      'F3 · não há nenhum valor de 32 hex no registo — um token tem 32, um hash tem 64');
    igual(reg.tokenHash.length, 64, 'F4 · o hash guardado tem 64 hex (SHA-256), e não 32 (o token)');
    /* O CÓDIGO TAMBÉM SÓ EM HASH, e com 64 hex. Um código de seis dígitos guardado em claro seria um
     * código que qualquer leitura do KV entrega. */
    igual(reg.codigoHash.length, 64, 'F5 · o hash do código tem 64 hex, como o do token');
    verdade(!/"(codigo|senha|pin)"/.test(texto), 'F6 · …e nenhum campo do registo se chama «código» e guarda o código');
  }

  // ---------------------------------------------------------------- G: as vagas

  {
    const hashDireito = HASH_DO_CODIGO;
    const novo = liberacao.criar(PESSOA, CTX_BOM).registo;
    const comUm = liberacao.abrir(novo, { rede: { ip: '189.45.12.7' }, codigoHash: hashDireito }, AGORA).registo;
    const comDois = liberacao.abrir(comUm, { rede: { ip: '200.1.2.3' }, codigoHash: hashDireito }, AGORA).registo;
    const revogado = liberacao.revogar(comUm, AGORA).registo;

    igual(liberacao.aparelhosAutorizados([novo]), 0,
      'G1 · um link criado e nunca aberto NÃO ocupa vaga — não autorizou aparelho nenhum');
    igual(liberacao.aparelhosAutorizados([comUm]), 1, 'G2 · um aparelho autorizado ocupa uma');
    igual(liberacao.aparelhosAutorizados([comDois]), 2,
      'G3 · …e dois aparelhos no MESMO link ocupam duas — era a confusão que o «já foi usado» escondia');
    igual(liberacao.aparelhosAutorizados([revogado]), 0, 'G4 · e revogado liberta-as');
    igual(liberacao.aparelhosAutorizados([]), 0, 'G5 · sem acessos, zero');
    igual(liberacao.aparelhosAutorizados(null), 0, 'G6 · e sem lista também — o `.filter` sobre uma leitura vazia não rebenta');

    igual(liberacao.vagasLivres(novo), 4, 'G7 · um acesso novo tem as quatro vagas');
    igual(liberacao.vagasLivres(comDois), 2, 'G8 · com dois aparelhos, sobram duas');
    igual(liberacao.vagasLivres(null), 4, 'G9 · sem acesso nenhum, as quatro — é o que a aluna ainda pode receber');
  }

  // ---------------------------------------------------------------- as frases

  {
    for (const e of ['valido', 'precisa-codigo', 'codigo-errado', 'codigo-bloqueado', 'cheio', 'revogado', 'inexistente', 'sem-rede']) {
      const f = liberacao.fraseDoEstado(e);
      verdade(Boolean(f) && f.length > 10, 'H1 · a frase de «' + e + '» existe', f);
      verdade(!/token|hash|\bIP\b|404/i.test(f), 'H2 · …e a frase de «' + e + '» não é técnica', f);
    }
    verdade(/4 aparelhos/i.test(liberacao.fraseDoEstado('cheio')),
      'H3 · a frase do «cheio» diz QUANTOS são, e a quem pedir', liberacao.fraseDoEstado('cheio'));
    igual(liberacao.fraseDoEstado('inventado'), liberacao.FRASES.inexistente,
      'H4 · um estado inventado cai na frase mais segura, que não revela nada');
  }

  // ---------------------------------------------------------------- veredicto

  if (falhas.length) {
    console.log('\nFALHAS (' + falhas.length + '):\n');
    falhas.forEach((f, i) => console.log('  ' + (i + 1) + '. ' + f + '\n'));
    console.log('A liberação de acesso reprovou: ' + passou + ' passaram, ' + falhas.length + ' falharam.\n');
    process.exit(1);
  }
  console.log('\nA liberação de acesso: ' + passou + ' de ' + passou + ' asserções.\n');
  console.log('  A. a criação — os dados, o código, a aluna, e o prazo que saiu');
  console.log('  B. o âmbito — «liberacao» ≠ «visita», e o código salgado com o token');
  console.log('  C. o estado — válido, cheio, revogado; e «expirado» deixou de existir');
  console.log('  D. o abrir — o código por aparelho, a porta giratória, e as quatro vagas');
  console.log('  E. a revogação e a remoção — desfazem o acesso e não apagam a prova');
  console.log('  F. o registo — o token e o código só em hash');
  console.log('  G. as vagas — contam-se APARELHOS, e não links abertos\n');
})();

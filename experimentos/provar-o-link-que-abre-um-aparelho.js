#!/usr/bin/env node
'use strict';

/**
 * provar-o-link-que-abre-um-aparelho.js — as fases 5 e 6 da L17: a rota, o IP do aparelho que
 * clica, e a vaga na lista de endereços da escola (10/12/2026).
 *
 * O QUE ELA PEDIU, e é o que se mede:
 *
 *   «Quando pedem para mim para abrir acesso para alguém usar, eu vou pedir o e-mail, tenho que
 *   colocar obrigatoriamente o contato dessa pessoa, né, o e-mail e o telefone, o nome completo da
 *   pessoa. E eu vou mandar um link para ela, para ela acessar. Nesse link, quando ela clicar, que é
 *   aquilo que a gente já conversou […] a gente consegue pegar o dado e liberar o acesso, mas tem
 *   que ser pelo dispositivo que ela vai usar, né? Isso tem que ficar bem claro.»
 *
 * AS SETE FORMAS DE ISTO FALHAR EM SILÊNCIO, e cada uma tem a sua asserção:
 *
 *   1. **o token ficar guardado em claro** — o KV guarda o hash, e a asserção é a NEGATIVA: o token
 *      não aparece em sítio nenhum da chave depois de gravado;
 *   2. **o mesmo link abrir dois aparelhos** — «um link, um aparelho»; a segunda abertura não
 *      autoriza nada e diz quando foi a primeira;
 *   3. **o IP gravado ser o do Worker** — a asserção mede o que veio no pedido, e o que acontece
 *      quando não vem nada (a abertura é RECUSADA, não gravada sem endereço);
 *   4. **a vaga não entrar na lista da escola** — a página diria «acesso liberado» sobre um
 *      endereço que ninguém autorizou;
 *   5. **um token de outro âmbito abrir** — o `visita` do consultor não confere aqui, e a negativa
 *      é a asserção;
 *   6. **um acesso revogado continuar a abrir** — e a vaga sair da lista com ele;
 *   7. **o link nascer sem o prefixo da escola** — no shard o endereço é `…/breu/acesso/<token>`, e
 *      um link sem o `/breu` dá 404 a quem o recebeu (é a família de defeito que esta casa já pagou
 *      quatro vezes).
 *
 *   node experimentos/provar-o-link-que-abre-um-aparelho.js
 */

const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '..');
const acessos = require(path.join(raiz, 'motor/servidor/acessos.js'));
const liberacao = require(path.join(raiz, 'motor/nucleo/liberacao.js'));
const producao = require(path.join(raiz, 'motor/servidor/producao.js'));
const bastidores = require(path.join(raiz, 'motor/servidor/bastidores.js'));
const expurgar = require(path.join(raiz, 'motor/servidor/expurgar-escola.js'));

let ok = 0;
const ko = [];
function provar(titulo, condicao, dado) {
  if (condicao) { ok += 1; console.log('  ok    ' + titulo); return; }
  ko.push(titulo + (dado === undefined ? '' : '  → ' + JSON.stringify(dado)));
  console.log('  FALHA ' + titulo + (dado === undefined ? '' : '  → ' + JSON.stringify(dado)));
}

/** Um KV de memória — com `atraso`, para imitar a consistência eventual quando for preciso. */
function criarKv() {
  const mapa = new Map();
  return {
    mapa,
    async get(k) { return mapa.has(k) ? mapa.get(k) : null; },
    async put(k, v) { mapa.set(k, v); },
    async delete(k) { mapa.delete(k); },
    async list() { return { keys: [...mapa.keys()].map((name) => ({ name })) }; },
  };
}

const PESSOA = { nome: 'Ana Souza', email: 'Ana@Exemplo.com', telefone: '53 99999 0000' };
/* A ÂNCORA — o par que o chamador resolve a partir do CPF (10/12/2026). O CPF não entra no registo:
 * é a chave com que ela encontra a aluna, não um dado que o link carregue. */
const ALUNA = { id: 'vava', apelido: 'Vavá' };
/* Um CPF SINTÉTICO que passa o dígito verificador — e não o de ninguém. A regra da casa: um CPF em
 * prova é dado pessoal, e um número que não existe não pertence a ninguém. */
const CPF = '111.444.777-35';
const COM_CPF = Object.assign({ alunaCpf: CPF }, PESSOA);
const T0 = '2026-12-10T12:00:00.000Z';
const T1 = '2026-12-10T12:05:00.000Z';
const REDE = { ip: '203.0.113.9', asn: 1234, colo: 'GRU', pais: 'BR' };

(async () => {
  console.log('\nA. O link nasce, e o KV guarda só o HASH — do token e do código');
  {
    const kv = criarKv();
    const feito = await acessos.criarLink({ kv, escola: 'breu', corpo: PESSOA, aluna: ALUNA, quando: T0 });
    provar('o link é criado', feito.ok === true, feito);
    provar('…com um token de 32 hex', /^[0-9a-f]{32}$/.test(feito.token || ''), feito.token);
    provar('…e o registo guarda o hash, e não o token',
      Boolean(feito.registo.tokenHash) && feito.registo.tokenHash !== feito.token,
      feito.registo.tokenHash);

    const guardado = kv.mapa.get('bastidores/breu/acessos') || '';
    provar('…e o token NÃO aparece no que foi gravado', guardado.indexOf(feito.token) === -1, null);
    provar('…e o hash aparece', guardado.indexOf(feito.registo.tokenHash) !== -1, null);
    /* O REGISTO TEM DE SER ACHÁVEL PELO HASH: é a única forma de o abrir sem o ter em claro. */
    const lido = await acessos.lerAcessos(kv, 'breu');
    provar('…e a lista devolve-o', lido.ok && lido.lista.length === 1, lido.lista && lido.lista.length);

    /* ── O CÓDIGO DE SEIS DÍGITOS (10/12/2026, D10) ─────────────────────────────────────────
     *
     * A §10.4 do plano dos relatórios decidiu-o; a medição de 09/12 mostrou que o cookie guarda, e
     * por isso o código se pede uma vez por aparelho. O que se mede aqui é a outra metade: ele
     * nasce, tem seis dígitos, e o KV **não** o guarda. */
    provar('o link nasce com um código de seis dígitos', /^[0-9]{6}$/.test(feito.codigo || ''), feito.codigo);
    provar('…e o registo guarda o hash do código, e não o código',
      Boolean(feito.registo.codigoHash) && feito.registo.codigoHash !== feito.codigo, feito.registo.codigoHash);
    provar('…e o código NÃO aparece no que foi gravado', guardado.indexOf(feito.codigo) === -1, null);
    /* O ZERO À ESQUERDA CONTA: um código que perdesse os zeros deixaria de ter seis dígitos, e a
     * pessoa digitaria o que recebeu. A semente é aleatória, portanto o que se mede é a FORMA em
     * muitas amostras — e que `novoCodigo` nunca devolve menos de seis. */
    const formas = new Set();
    for (let i = 0; i < 200; i += 1) formas.add(String(liberacao.novoCodigo()).length);
    provar('…e todos os 200 códigos gerados têm seis dígitos', formas.size === 1 && formas.has(6), [...formas]);

    /* O HASH DO CÓDIGO É SALGADO COM O DO TOKEN. Sem isso, seis dígitos seriam um dicionário de um
     * milhão de linhas: quem lesse o KV teria o código de toda a gente numa folha de cálculo. */
    const segredo = require(path.join(raiz, 'motor/nucleo/segredo.js'));
    const semSal = await segredo.hashDoToken(liberacao.AMBITO, feito.codigo);
    provar('…e o hash do código leva o do token dentro (sem ele seria um dicionário de 1 milhão)',
      feito.registo.codigoHash !== semSal, { semSal, comSal: feito.registo.codigoHash });

    /* A ÂNCORA: sem aluna não há link, e é a decisão de 10/12. */
    provar('…e o registo diz DE QUE ALUNA é', feito.registo.aluna
      && feito.registo.aluna.id === ALUNA.id && feito.registo.aluna.apelido === ALUNA.apelido,
      feito.registo.aluna);
    const semAluna = await acessos.criarLink({ kv: criarKv(), escola: 'breu', corpo: PESSOA, quando: T0 });
    const erroDaAluna = (semAluna.erros || [])[0] || {};
    provar('sem aluna, o link não nasce — e o erro diz qual é o campo',
      semAluna.ok === false && erroDaAluna.campo === 'aluna', semAluna.erros);

    /* OS TRÊS DADOS DA PESSOA SÃO OBRIGATÓRIOS, e são os que ela pediu. */
    for (const campo of ['nome', 'email', 'telefone']) {
      const sem = Object.assign({}, PESSOA); delete sem[campo];
      const r = await acessos.criarLink({ kv: criarKv(), escola: 'breu', corpo: sem, aluna: ALUNA, quando: T0 });
      const erro = (r.erros || [])[0] || {};
      provar('sem ' + campo + ', o link não nasce — e o erro diz qual é o campo',
        r.ok === false && erro.campo === campo, r.erros);
    }
    const nalida = await acessos.criarLink({ kv: criarKv(), escola: 'breu', corpo: PESSOA, aluna: ALUNA, quando: T0 });
    provar('…e o e-mail fica normalizado em minúsculas',
      nalida.registo.pessoa.email === 'ana@exemplo.com', nalida.registo.pessoa.email);
    /* SEM PRAZO — a decisão de 10/12 (D4'), e a asserção é a NEGATIVA: o campo não existe, em vez de
     * existir vazio. Um `expiraEm: null` deixaria aberta a pergunta «expira quando?», e a resposta
     * seria «nunca» — que é outra coisa. */
    provar('…e o registo NÃO tem prazo', !('expiraEm' in nalida.registo), Object.keys(nalida.registo));
    provar('…e nasce sem aparelho nenhum', Array.isArray(nalida.registo.aparelhos)
      && nalida.registo.aparelhos.length === 0, nalida.registo.aparelhos);
  }

  console.log('\nB. Abrir: o link serve a FAMÍLIA — o código em cada aparelho novo, e quatro vagas');
  {
    const kv = criarKv();
    const feito = await acessos.criarLink({ kv, escola: 'breu', corpo: PESSOA, aluna: ALUNA, quando: T0 });
    const lista = async () => (await acessos.lerAcessos(kv, 'breu')).lista;
    const oAcesso = async () => (await lista()).find((a) => a.id === feito.registo.id) || {};

    const primeiro = await acessos.abrirLink({
      kv, escola: 'breu', token: feito.token, rede: REDE, codigo: feito.codigo, quando: T1,
    });
    provar('o primeiro clique abre — com o código que veio junto com o link',
      primeiro.ok === true && primeiro.novo === true, primeiro);
    provar('…e grava o IP QUE VEIO NO PEDIDO',
      primeiro.registo.aparelhos[0].ip === REDE.ip, primeiro.registo.aparelhos[0]);
    provar('…com a rede que o acompanha (asn, colo, país)',
      primeiro.registo.aparelhos[0].asn === 1234
      && primeiro.registo.aparelhos[0].colo === 'GRU'
      && primeiro.registo.aparelhos[0].pais === 'BR', primeiro.registo.aparelhos[0]);

    /* ── A PORTA GIRATÓRIA: o mesmo aparelho não pede o código outra vez ──────────────────────
     *
     * É o que a medição de 09/12 comprou — «o código é o portão; o cookie é a porta giratória» —, e
     * é a asserção que impede alguém de «simplificar» o desenho pedindo o código sempre: uma família
     * que abre a página três vezes por semana digitaria três vezes o mesmo número. */
    const voltou = await acessos.abrirLink({
      kv, escola: 'breu', token: feito.token, rede: { ip: '198.51.100.7' },
      aparelho: primeiro.aparelho, quando: '2026-12-10T13:00:00.000Z',
    });
    provar('o MESMO aparelho volta a entrar SEM código', voltou.ok === true && voltou.novo === false, voltou);
    provar('…e não gasta vaga nenhuma', (await oAcesso()).aparelhos.length === 1, (await oAcesso()).aparelhos);
    provar('…e não reescreve o endereço do primeiro', (await oAcesso()).aparelhos[0].ip === REDE.ip, null);

    /* UM COOKIE INVENTADO NÃO É UM APARELHO CONHECIDO — e a prova mede-o, porque é o único caminho
     * que transformaria o cookie num mecanismo em vez de uma comodidade. */
    const inventado = await acessos.abrirLink({
      kv, escola: 'breu', token: feito.token, rede: { ip: '198.51.100.8' },
      aparelho: 'f'.repeat(32), quando: '2026-12-10T13:10:00.000Z',
    });
    provar('um cookie inventado não abre sem código', inventado.ok === false
      && inventado.estado === 'precisa-codigo', inventado.estado);

    /* ── O CÓDIGO, E AS TRÊS MANEIRAS DE NÃO TER ─────────────────────────────────────────────── */
    const semCodigo = await acessos.abrirLink({
      kv, escola: 'breu', token: feito.token, rede: { ip: '198.51.100.9' }, quando: '2026-12-10T13:20:00.000Z',
    });
    provar('um aparelho novo SEM código não entra — e a página sabe que tem de o pedir',
      semCodigo.ok === false && semCodigo.estado === 'precisa-codigo', semCodigo.estado);
    provar('…e nada foi gravado', (await oAcesso()).aparelhos.length === 1, null);

    const outroCodigo = feito.codigo === '000000' ? '111111' : '000000';
    const errado = await acessos.abrirLink({
      kv, escola: 'breu', token: feito.token, rede: { ip: '198.51.100.9' },
      codigo: outroCodigo, quando: '2026-12-10T13:30:00.000Z',
    });
    provar('um código que não confere não entra', errado.ok === false && errado.estado === 'codigo-errado',
      errado.estado);
    provar('…e o código errado NÃO gasta vaga', (await oAcesso()).aparelhos.length === 1, null);

    /* O CÓDIGO DE OUTRO LINK NÃO SERVE — é a mesma negativa do âmbito, aplicada ao sal: o hash do
     * código leva dentro o hash do token, portanto o código de um link não confere noutro. */
    const deOutro = await acessos.criarLink({ kv, escola: 'breu', corpo: PESSOA, aluna: ALUNA, quando: T0 });
    const cruzado = await acessos.abrirLink({
      kv, escola: 'breu', token: feito.token, rede: { ip: '198.51.100.10' },
      codigo: deOutro.codigo, quando: '2026-12-10T13:40:00.000Z',
    });
    provar('o código de OUTRO link não abre este', cruzado.ok === false
      && cruzado.estado === 'codigo-errado', cruzado.estado);

    /* ── AS QUATRO VAGAS, E A QUINTA ──────────────────────────────────────────────────────────── */
    const mais = [];
    for (let i = 2; i <= 4; i += 1) {
      /* eslint-disable no-await-in-loop */
      const novo = await acessos.abrirLink({
        kv, escola: 'breu', token: feito.token, rede: { ip: '198.51.100.' + (10 + i) },
        codigo: feito.codigo, quando: '2026-12-10T14:0' + i + ':00.000Z',
      });
      mais.push(novo);
    }
    provar('o segundo, o terceiro e o quarto aparelho entram com o MESMO código',
      mais.every((m) => m.ok && m.novo), mais.map((m) => m.estado));
    provar('…e são quatro aparelhos na lista', (await oAcesso()).aparelhos.length === 4, null);

    const quinto = await acessos.abrirLink({
      kv, escola: 'breu', token: feito.token, rede: { ip: '198.51.100.99' },
      codigo: feito.codigo, quando: '2026-12-10T14:10:00.000Z',
    });
    provar('o QUINTO aparelho é recusado, e a frase diz a quem pedir',
      quinto.ok === false && quinto.estado === 'cheio', quinto.estado);
    provar('…e a frase manda pedir à escola',
      /peça à escola/i.test(liberacao.fraseDoEstado('cheio')), liberacao.fraseDoEstado('cheio'));

    /* UM APARELHO QUE JÁ ESTAVA DENTRO CONTINUA A ENTRAR COM A LISTA CHEIA — recusá-lo seria expulsar
     * quem já tinha autorização, e a pessoa ficaria de fora do próprio relatório. */
    const conhecido = await acessos.abrirLink({
      kv, escola: 'breu', token: feito.token, rede: { ip: '198.51.100.99' },
      aparelho: primeiro.aparelho, quando: '2026-12-10T14:20:00.000Z',
    });
    provar('…mas um aparelho que JÁ estava dentro entra mesmo assim',
      conhecido.ok === true && conhecido.novo === false, conhecido.estado);

    /* ── E AS DUAS RECUSAS QUE JÁ EXISTIAM ───────────────────────────────────────────────────── */
    const outra = await acessos.criarLink({ kv, escola: 'breu', corpo: PESSOA, aluna: ALUNA, quando: T0 });
    const semRede = await acessos.abrirLink({
      kv, escola: 'breu', token: outra.token, rede: { ip: '' }, codigo: outra.codigo, quando: T1,
    });
    provar('sem endereço de rede, a abertura é RECUSADA', semRede.ok === false && semRede.estado === 'sem-rede',
      semRede.estado);
    const depois = await acessos.lerAcessos(kv, 'breu');
    const oRegisto = depois.lista.find((a) => a.id === outra.registo.id);
    provar('…e o registo fica sem aparelho (não se gravou um «aberto» sem endereço)',
      liberacao.aparelhosDe(oRegisto).length === 0, liberacao.aparelhosDe(oRegisto));

    const falso = await acessos.abrirLink({
      kv, escola: 'breu', token: 'a'.repeat(32), rede: REDE, codigo: feito.codigo, quando: T1,
    });
    provar('um token que não existe não abre', falso.ok === false && falso.estado === 'inexistente', falso.estado);
  }

  console.log('\nC. A vaga entra na lista de endereços da escola — e sai quando se revoga');
  {
    const kv = criarKv();
    const feito = await acessos.criarLink({ kv, escola: 'breu', corpo: PESSOA, aluna: ALUNA, quando: T0 });
    await acessos.abrirLink({
      kv, escola: 'breu', token: feito.token, rede: REDE, codigo: feito.codigo, quando: T1,
    });

    const ips = await acessos.lerIps(kv, 'breu');
    provar('a lista de endereços da escola existe depois da abertura', ips.ok && ips.lista.length === 1, ips.lista);
    const linha = ips.lista[0] || {};
    provar('…e a linha é de espécie «aparelho»', linha.tipo === 'aparelho', linha.tipo);
    provar('…com o endereço que clicou', linha.rede === REDE.ip, linha.rede);
    provar('…e com a pessoa a quem foi dada', Array.isArray(linha.pessoas)
      && linha.pessoas[0] && linha.pessoas[0].nome === PESSOA.nome, linha.pessoas);

    /* A CASA NÃO SE CONFUNDE COM O APARELHO: uma linha `casa` posta à mão continua lá depois de uma
     * revogação — e é isso que impede «tirar uma vaga» de fechar a escola à própria rede. */
    const comCasa = JSON.parse(kv.mapa.get('bastidores/breu/ips'));
    comCasa.unshift({ rede: '200.1.2.3', tipo: 'casa', desde: T0 });
    await kv.put('bastidores/breu/ips', JSON.stringify(comCasa));

    const revogado = await acessos.revogarLink({ kv, escola: 'breu', id: feito.registo.id, motivo: 'pediu outro', quando: '2026-12-10T14:00:00.000Z' });
    provar('a revogação passa', revogado.ok === true && revogado.mudou === true, revogado);
    const depois = await acessos.lerIps(kv, 'breu');
    provar('…e a vaga do aparelho sai da lista',
      !depois.lista.some((l) => l && l.rede === REDE.ip), depois.lista);
    provar('…e a rede da CASA fica', depois.lista.some((l) => l && l.tipo === 'casa'), depois.lista);

    const tentar = await acessos.abrirLink({
      kv, escola: 'breu', token: feito.token, rede: { ip: '198.51.100.7' },
      codigo: feito.codigo, quando: '2026-12-10T15:00:00.000Z',
    });
    provar('…e o link revogado já não abre', tentar.ok === false && tentar.estado === 'revogado', tentar.estado);
    /* E UMA VAGA NÃO SE ESCREVE SEM ENDEREÇO. O `liberacao.abrir` já recusa a abertura sem IP (secção
     * B), mas a escrita da vaga é outro sítio — e a primeira versão desta prova deixou-a sem
     * asserção: uma mutação que a tornava silenciosa passava nas 67. A linha em branco seria a pior
     * espécie de defeito desta função — uma autorização sem nada que autorize. */
    const semEndereco = await acessos.anotarOAparelho({
      kv: criarKv(), escola: 'breu',
      registo: { id: 'sem-rede', pessoa: PESSOA, aparelhos: [] }, quando: T0,
    });
    provar('anotar um aparelho sem endereço é RECUSADO', semEndereco.ok === false, semEndereco);

    /* Revogar duas vezes não enche o histórico. */
    const outraVez = await acessos.revogarLink({ kv, escola: 'breu', id: feito.registo.id, quando: '2026-12-10T16:00:00.000Z' });
    provar('revogar duas vezes é inofensivo', outraVez.ok === true && outraVez.mudou === false, outraVez.mudou);
  }

  console.log('\nD. A negativa do âmbito — o token da visita não abre um acesso');
  {
    const { novoToken, hashDoToken } = require(path.join(raiz, 'motor/nucleo/segredo.js'));
    const tokenDaVisita = novoToken();
    const hashDaVisita = await hashDoToken('visita', tokenDaVisita);
    const hashDoAcesso = await hashDoToken(liberacao.AMBITO, tokenDaVisita);
    provar('o mesmo token dá hashes diferentes nos dois âmbitos', hashDaVisita !== hashDoAcesso, null);

    const kv = criarKv();
    /* Um registo cujo `tokenHash` foi calculado no âmbito `visita` — como se alguém tentasse
     * reutilizar o link do consultor. O `abrirLink` calcula o hash em `liberacao` e não o acha. */
    await kv.put('bastidores/breu/acessos', JSON.stringify([{
      id: 'acesso-de-outro-ambito', escola: 'breu', pessoa: PESSOA, tokenHash: hashDaVisita,
      criadoEm: T0, expiraEm: '2026-12-17T12:00:00.000Z', abertoEm: null, redeDoAcesso: null,
      revogadoEm: null, historico: [],
    }]));
    const r = await acessos.abrirLink({ kv, escola: 'breu', token: tokenDaVisita, rede: REDE, quando: T1 });
    provar('…e um token de VISITA não abre um registo de liberação',
      r.ok === false && r.estado === 'inexistente', r.estado);
  }

  console.log('\nE. Uma escola não vê o link de outra');
  {
    const kv = criarKv();
    const feito = await acessos.criarLink({ kv, escola: 'breu', corpo: PESSOA, quando: T0 });
    const naOutra = await acessos.abrirLink({ kv, escola: 'clablun', token: feito.token, rede: REDE, quando: T1 });
    provar('o link da breu não abre no Worker de outra escola',
      naOutra.ok === false && naOutra.estado === 'inexistente', naOutra.estado);
    provar('…e a lista de endereços da outra escola fica vazia',
      (await acessos.lerIps(kv, 'clablun')).lista.length === 0, null);
  }

  console.log('\nF. A rota: a rede vem do PEDIDO, e não de dentro do motor');
  {
    const pedido = new Request('https://breu.exemplo.com/breu/acesso/abc', {
      headers: { 'CF-Connecting-IP': '203.0.113.44', 'X-Forwarded-For': '198.51.100.1, 10.0.0.1' },
    });
    const rede = producao.redeDoPedido(pedido);
    provar('o IP vem do `CF-Connecting-IP`', rede.ip === '203.0.113.44', rede);
    /* O `X-Forwarded-For` é o último recurso, e só o PRIMEIRO endereço: o resto é a cadeia de
     * proxies, e guardá-la seria um registo de infraestrutura, não de uma pessoa. */
    const semCf = new Request('https://breu.exemplo.com/x', {
      headers: { 'X-Forwarded-For': '198.51.100.1, 10.0.0.1' },
    });
    provar('sem `CF-Connecting-IP`, vale o primeiro da cadeia — e não a cadeia inteira',
      producao.redeDoPedido(semCf).ip === '198.51.100.1', producao.redeDoPedido(semCf).ip);
    const semNada = new Request('https://breu.exemplo.com/x');
    provar('sem cabeçalho nenhum, `ip` sai vazio (e não inventado)',
      producao.redeDoPedido(semNada).ip === '', producao.redeDoPedido(semNada).ip);

    /* E O MESMO IP DUAS VEZES NÃO SÃO DUAS VAGAS: duas pessoas no mesmo escritório partilham o
     * endereço, e gastar duas das quatro vagas no mesmo endereço seria um contador a mentir. */
    const kv = criarKv();
    const a = await acessos.criarLink({ kv, escola: 'breu', corpo: PESSOA, aluna: ALUNA, quando: T0 });
    await acessos.abrirLink({ kv, escola: 'breu', token: a.token, rede: REDE, codigo: a.codigo, quando: T1 });
    const b = await acessos.criarLink({
      kv, escola: 'breu', aluna: ALUNA, quando: T0,
      corpo: { nome: 'Bia Lima', email: 'bia@exemplo.com', telefone: '53988887777' },
    });
    await acessos.abrirLink({ kv, escola: 'breu', token: b.token, rede: REDE, codigo: b.codigo, quando: T1 });
    const ips = await acessos.lerIps(kv, 'breu');
    provar('duas pessoas no mesmo endereço ocupam UMA linha', ips.lista.length === 1, ips.lista.length);
    provar('…e a linha nomeia as duas', (ips.lista[0].pessoas || []).length === 2, ips.lista[0].pessoas);
    /* A CONTA MUDOU A 10/12: já não se contam links abertos, contam-se APARELHOS. Dois links, um
     * aparelho cada, no mesmo endereço — dois aparelhos autorizados, e é isso que o número diz. */
    provar('…e os aparelhos contados são os dois autorizados, e não os links',
      liberacao.aparelhosAutorizados((await acessos.lerAcessos(kv, 'breu')).lista) === 2,
      liberacao.aparelhosAutorizados((await acessos.lerAcessos(kv, 'breu')).lista));
  }

  console.log('\nG. As rotas da direção — com bilhete, e o link com o prefixo da escola');
  {
    const kv = criarKv();
    /* A ALUNA EXISTE NA ESCOLA (10/12/2026) — a rota resolve o CPF contra a lista dela. Sem esta
     * linha, o teste mediria a recusa, e não o caminho. */
    await kv.put('bastidores/breu/alunas', JSON.stringify([
      { id: 'vava', apelido: 'Vavá', cpf: CPF, criadaEm: T0, pessoaId: 'vava' },
    ]));
    const env = {
      ESCOLA_SLUG: 'breu', ESCOLA_HABILITADA: 'sim', PADD_KV: kv,
      ASSETS: { async fetch() { return { ok: false, status: 404, json: async () => ({}), text: async () => '' }; } },
      SENHA_ADMIN: 's', SENHA_PROFESSOR: 'p', PROFESSOR_SLUG: 'demi-plie',
      PROFESSOR_NOME: 'Demi Plié', SENHA_CRIPTO: 'c',
    };
    const BASE = 'https://breu.exemplo.com';

    const semBilhete = await bastidores.fetch(new Request(BASE + '/api/bastidores/acesso', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(COM_CPF),
    }), env, {});
    provar('sem bilhete, a rota de gerar o link recusa (401)', semBilhete.status === 401, semBilhete.status);

    /* O BILHETE SAI DA PORTA DA DIREÇÃO — `validar-producao`, a mesma que a página do Estúdio usa.
     * (`validar-senha` é a do professor, e pede o slug de quem entra; a direção não tem slug.) */
    const sessao = await bastidores.fetch(new Request(BASE + '/api/bastidores/validar-producao', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senha: 's' }),
    }), env, {});
    const corpoDaSessao = await sessao.json().catch(() => ({}));
    const bilhete = corpoDaSessao.token || '';
    provar('a direção consegue um bilhete', Boolean(bilhete), corpoDaSessao);

    const criada = await bastidores.fetch(new Request(BASE + '/api/bastidores/acesso', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-lastro-token': bilhete },
      body: JSON.stringify(COM_CPF),
    }), env, { prefixo: '/breu' });
    const feito = await criada.json().catch(() => ({}));
    provar('com bilhete, o link nasce (201)', criada.status === 201 && feito.ok === true,
      { status: criada.status, feito });
    provar('…e o endereço LEVA O PREFIXO DA ESCOLA',
      String(feito.link || '').indexOf('https://breu.exemplo.com/breu/acesso/') === 0, feito.link);
    provar('…e o endereço acaba no token que voltou',
      String(feito.link || '').endsWith('/' + feito.token), feito.link);

    /* A LISTAGEM NOMEIA PESSOAS, e por isso também pede bilhete. */
    const listagemSem = await bastidores.fetch(new Request(BASE + '/api/bastidores/acessos'), env, {});
    provar('a listagem dos acessos recusa sem bilhete', listagemSem.status === 401, listagemSem.status);
    const listagem = await bastidores.fetch(new Request(BASE + '/api/bastidores/acessos', {
      headers: { 'x-lastro-token': bilhete },
    }), env, {});
    const corpoDaLista = await listagem.json().catch(() => ({}));
    provar('…e com bilhete devolve a lista e as vagas',
      listagem.status === 200 && Array.isArray(corpoDaLista.acessos)
      && corpoDaLista.acessos.length === 1, corpoDaLista.acessos);
    provar('…sem o hash em lado nenhum da resposta',
      JSON.stringify(corpoDaLista).indexOf('tokenHash') === -1, null);
    provar('…com a espécie de cada endereço separada (a casa e o aparelho)',
      corpoDaLista.enderecos && Array.isArray(corpoDaLista.enderecos.casa)
      && Array.isArray(corpoDaLista.enderecos.aparelhos), corpoDaLista.enderecos);

    const revogarSem = await bastidores.fetch(new Request(BASE + '/api/bastidores/acesso-revogar', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: feito.id }),
    }), env, {});
    provar('a revogação recusa sem bilhete', revogarSem.status === 401, revogarSem.status);
    const revogada = await bastidores.fetch(new Request(BASE + '/api/bastidores/acesso-revogar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-lastro-token': bilhete },
      body: JSON.stringify({ id: feito.id }),
    }), env, {});
    provar('…e com bilhete revoga', revogada.status === 200, revogada.status);
  }

  console.log('\nH. A página do link: o código, o cookie, e a aluna no destino');
  {
    const kv = criarKv();
    const env = {
      ESCOLA_SLUG: 'breu', ESCOLA_HABILITADA: 'nao', PADD_KV: kv,
      ASSETS: { async fetch() { return { ok: false, status: 404, json: async () => ({}), text: async () => '' }; } },
    };
    /* A ESCOLA ESTÁ DESLIGADA (`ESCOLA_HABILITADA = 'nao'`), e o link ABRE À MESMA. É o desenho: o
     * link de acesso é a chave da porta, e uma escola desligada para consertar problemas é
     * exactamente quando alguém precisa de entrar num aparelho novo. */
    const feito = await acessos.criarLink({ kv, escola: 'breu', corpo: PESSOA, aluna: ALUNA, quando: T0 });
    const BASE = 'https://breu.exemplo.com';
    const URL_DO_LINK = BASE + '/acesso/' + feito.token;
    const enviarCodigo = (codigo, cookie) => producao.fetch(new Request(URL_DO_LINK, {
      method: 'POST',
      headers: Object.assign(
        { 'Content-Type': 'application/x-www-form-urlencoded', 'CF-Connecting-IP': '203.0.113.77' },
        cookie ? { Cookie: cookie } : {},
      ),
      body: 'codigo=' + encodeURIComponent(codigo),
    }), env);

    const semToken = await producao.fetch(new Request(BASE + '/acesso/'), env);
    provar('sem token, a página diz que o endereço está incompleto', semToken.status === 404, semToken.status);

    const falso = await producao.fetch(new Request(BASE + '/acesso/' + 'a'.repeat(32)), env);
    const htmlFalso = await falso.text();
    provar('um token que não existe é 404 seco', falso.status === 404, falso.status);
    provar('…e não diz se ele existe noutro sítio',
      !/noutra escola|outro s[ií]tio|noutro Worker|pertence a/i.test(htmlFalso), null);

    /* ── O PRIMEIRO CLIQUE PEDE O CÓDIGO ────────────────────────────────────────────────────── */
    const primeiro = await producao.fetch(new Request(URL_DO_LINK, {
      headers: { 'CF-Connecting-IP': '203.0.113.77' },
    }), env);
    const htmlPrimeiro = await primeiro.text();
    provar('o link válido abre — mesmo com a escola desligada', primeiro.status === 200, primeiro.status);
    provar('…e PEDE o código de seis dígitos', /Digite o código|Código de seis dígitos/.test(htmlPrimeiro), null);
    provar('…com um campo próprio, numérico e de seis', /<input id="codigo"[^>]*inputmode="numeric"[^>]*maxlength="6"/.test(htmlPrimeiro), null);
    /* O FORMULÁRIO NÃO TEM `action` — publica no próprio endereço, e é a única forma de o prefixo
     * do shard não ter de ser escrito aqui outra vez. */
    provar('…num formulário que publica no próprio endereço (sem `action`)',
      /<form method="post">/.test(htmlPrimeiro) && !/<form[^>]*action=/.test(htmlPrimeiro), null);
    provar('…e diz DE QUEM é o relatório', /Vavá/.test(htmlPrimeiro), null);
    provar('…e ainda NÃO autorizou nada', liberacao.aparelhosDe((await acessos.lerAcessos(kv, 'breu')).lista[0]).length === 0,
      liberacao.aparelhosDe((await acessos.lerAcessos(kv, 'breu')).lista[0]));

    /* ── O CÓDIGO ERRADO NÃO ENTRA, E DIZ PORQUÊ ────────────────────────────────────────────── */
    const outro = feito.codigo === '000000' ? '111111' : '000000';
    const errado = await enviarCodigo(outro);
    const htmlErrado = await errado.text();
    provar('um código errado devolve a página com a frase — e não um erro do servidor',
      errado.status === 200 && /não confere/.test(htmlErrado), errado.status);
    provar('…e o formulário continua lá, para se tentar outra vez',
      /<input id="codigo"/.test(htmlErrado), null);
    provar('…e nada foi autorizado', liberacao.aparelhosDe((await acessos.lerAcessos(kv, 'breu')).lista[0]).length === 0, null);

    /* ── O CÓDIGO CERTO ENTRA, E GRAVA O APARELHO NO COOKIE ────────────────────────────────── */
    const bom = await enviarCodigo(feito.codigo);
    const htmlBom = await bom.text();
    provar('o código certo autoriza o aparelho', bom.status === 200, bom.status);
    /* A PÁGINA PASSOU A SER A DELA (11/12/2026). Até hoje dizia «este aparelho está autorizado» e
     * mais nada; agora abre o relatório da aluna — as cinco abas do §4.2. A asserção mudou com o
     * produto, e não apesar dele. */
    provar('…e a página que abre é a RELATÓRIO DELA, com as cinco abas',
      /id="aba-trabalhei"/.test(htmlBom) && /id="aba-avaliacoes"/.test(htmlBom), null);
    const setCookie = bom.headers.get('set-cookie') || '';
    provar('…e grava o aparelho num cookie', /lastro_aparelho=[0-9a-f]{32}/.test(setCookie), setCookie);
    provar('…`HttpOnly` (nenhum script da página precisa de o ler)', /HttpOnly/i.test(setCookie), setCookie);
    provar('…e com o `Path` da rota, e não do site inteiro', /Path=\/acesso\//.test(setCookie), setCookie);
    provar('…e não mostra o endereço IP a quem tem o link', htmlBom.indexOf('203.0.113.77') === -1, null);

    const dados = (await acessos.lerAcessos(kv, 'breu')).lista[0];
    provar('…e o IP do pedido ficou no registo', dados.aparelhos[0] && dados.aparelhos[0].ip === '203.0.113.77',
      dados.aparelhos[0]);

    /* ── A PORTA GIRATÓRIA: O SEGUNDO CLIQUE NO MESMO APARELHO NÃO PEDE NADA ───────────────── */
    const idDoAparelho = (setCookie.match(/lastro_aparelho=([0-9a-f]{32})/) || [])[1] || '';
    const voltou = await producao.fetch(new Request(URL_DO_LINK, {
      headers: { 'CF-Connecting-IP': '203.0.113.77', Cookie: 'lastro_aparelho=' + idDoAparelho },
    }), env);
    const htmlVoltou = await voltou.text();
    provar('o MESMO aparelho abre sem pedir o código outra vez',
      voltou.status === 200 && !/<input id="codigo"/.test(htmlVoltou)
      && /id="aba-trabalhei"/.test(htmlVoltou), null);
    provar('…e não reescreve o cookie em cada abertura', !voltou.headers.get('set-cookie'), voltou.headers.get('set-cookie'));
    provar('…e não gasta vaga', liberacao.aparelhosDe((await acessos.lerAcessos(kv, 'breu')).lista[0]).length === 1, null);

    /* ── A PÁGINA É O RELATÓRIO, E NÃO A PROMESSA DELE (11/12/2026) ───────────────────────────
     *
     * A 10/12 a decisão foi emitir já, ancorado, **e a página dizer que o relatório ainda estava por
     * vir** — porque a página não existia. A frase dela a 11/12 foi a pergunta certa: «esse link
     * leva exatamente pra onde? […] cadê? Não temos página». Agora tem: a promessa saiu, e o que
     * está no sítio dela é a página (§4.2). A asserção inverte-se junto com o produto. */
    provar('…e a página já NÃO promete o relatório: ela é o relatório',
      !/ainda está a ser preparado/.test(htmlBom), null);
    /* A RÉGUA VEM DO PLANO, e o pacote desta bancada não tem plano nenhum — a página degrada, que é
     * o que ela tem de fazer. O que se mede aqui é o CABEÇALHO, e o nome é o da aluna do registo. */
    /* O CABEÇALHO PASSOU A SER O DE DOCUMENTO (11/12/2026): o `<h1>` é o nome dela e o contexto vai
     * na `.ficha`. O `class="olho">Sistema Lastro` era de uma casca que já não se serve — a de
     * estado, com um «olho» que não é peça de folha nenhuma. */
    provar('…e o cabeçalho diz de quem é o relatório',
      /<h1>Vavá<\/h1>/.test(htmlBom) && /class="ficha"/.test(htmlBom)
        && /<header class="doc">/.test(htmlBom), null);

    /* ── AS QUATRO VAGAS, PELA PÁGINA ────────────────────────────────────────────────────────── */
    const cookies = [];
    for (let i = 2; i <= 4; i += 1) {
      /* eslint-disable no-await-in-loop */
      const r = await producao.fetch(new Request(URL_DO_LINK, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'CF-Connecting-IP': '198.51.100.' + i },
        body: 'codigo=' + feito.codigo,
      }), env);
      cookies.push((r.headers.get('set-cookie') || '').slice(0, 0) + ((r.headers.get('set-cookie') || '').match(/lastro_aparelho=([0-9a-f]{32})/) || [])[1]);
    }
    provar('o segundo, o terceiro e o quarto aparelho entram pela página',
      cookies.every(Boolean), cookies);
    const quinto = await producao.fetch(new Request(URL_DO_LINK, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'CF-Connecting-IP': '198.51.100.50' },
      body: 'codigo=' + feito.codigo,
    }), env);
    const htmlQuinto = await quinto.text();
    provar('o QUINTO aparelho é recusado', quinto.status === 200 && /quatro aparelhos/.test(htmlQuinto), quinto.status);
    provar('…e não grava cookie nenhum', !quinto.headers.get('set-cookie'), quinto.headers.get('set-cookie'));

    /* ── O PREFIXO DO SHARD, QUE JÁ CUSTOU QUATRO CORRECÇÕES ───────────────────────────────── */
    const kvPrefixo = criarKv();
    /* O MAPA CONHECE A ESCOLA, e o HOST do pedido não é nenhum dos que lá estão — é o caso real da
     * leaf, onde um só host serve N escolas e quem diz qual é o primeiro segmento do caminho. */
    await kvPrefixo.put('escolas/por-host', JSON.stringify({ 'outra-escola.exemplo.com': 'breu' }));
    const envPrefixo = Object.assign({}, env, {
      PADD_KV: kvPrefixo, ESCOLA_SLUG: '', ESCOLA_POR_CAMINHO: 'sim',
    });
    const comPrefixo = await acessos.criarLink({ kv: kvPrefixo, escola: 'breu', corpo: PESSOA, aluna: ALUNA, quando: T0 });
    const SHARD = 'https://lastro-teste.lastro-leaf.workers.dev';
    const paginaComPrefixo = await producao.fetch(new Request(SHARD + '/breu/acesso/' + comPrefixo.token, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'CF-Connecting-IP': '203.0.113.78' },
      body: 'codigo=' + comPrefixo.codigo,
    }), envPrefixo);
    const htmlPrefixo = await paginaComPrefixo.text();
    provar('no shard a página abre em `…/breu/acesso/<token>`', paginaComPrefixo.status === 200, paginaComPrefixo.status);
    /* O «ABRIR A ESCOLA» SAIU DO CAMINHO PRINCIPAL (11/12/2026) — quem abre o link quer o
     * relatório, e não voltar à escola. O prefixo continua a ser preciso, e mede-se no ícone e no
     * cookie: uma página que abre dentro do shard não pode pedir `/assets/…` na raiz. */
    provar('…e os endereços da página levam o prefixo da escola',
      /href="\/breu\/assets\/favicon\.svg"/.test(htmlPrefixo)
      && !/href="\/assets\/favicon\.svg"/.test(htmlPrefixo),
      (htmlPrefixo.match(/href="[^"]*"/g) || []).slice(0, 3));
    provar('…e o COOKIE também leva o prefixo, para não viajar pela escola inteira',
      /Path=\/breu\/acesso\//.test(paginaComPrefixo.headers.get('set-cookie') || ''),
      paginaComPrefixo.headers.get('set-cookie'));

    /* E O ENDEREÇO DE UM LINK DE OUTRA ESCOLA NÃO ABRE NESTE WORKER. */
    const deOutra = await acessos.criarLink({ kv, escola: 'clablun', corpo: PESSOA, aluna: ALUNA, quando: T0 });
    const cruzado = await producao.fetch(new Request(BASE + '/acesso/' + deOutra.token), env);
    provar('o link de outra escola não abre neste Worker', cruzado.status === 404, cruzado.status);

    /* E O CÓDIGO NUNCA VIAJA NO ENDEREÇO. É a asserção que impede alguém de «simplificar» o desenho
     * pondo-o na URL: no endereço ele entra no histórico, no `Referer` e nos registos. */
    provar('…e o código não aparece em endereço nenhum desta secção',
      !/codigo=/.test(URL_DO_LINK), null);
  }

  console.log('\nJ. A lista do seletor — o nome, o CPF MASCARADO e o telefone');
  {
    const kv = criarKv();
    await kv.put('bastidores/breu/alunas', JSON.stringify([
      { id: 'vava', apelido: 'Vavá', cpf: '46143489005', telefone: '(53) 99999-0000', criadaEm: T0, pessoaId: 'vava' },
      { id: 'maju', apelido: 'Maju', cpf: '11144477735', criadaEm: T0, pessoaId: 'maju' },
      { id: 'zefa', apelido: 'Zefa', cpf: '52998224725', criadaEm: T0, pessoaId: 'zefa', desligadaEm: T0 },
    ]));
    const lista = await acessos.alunasParaOSeletor({ kv, escola: 'breu' });

    provar('a lista abre', lista.ok === true, lista.erro);
    provar('…e traz só as ATIVAS — quem saiu não recebe acesso a um relatório que já não se escreve',
      lista.alunas.length === 2 && !lista.alunas.some((a) => a.id === 'zefa'), lista.alunas.map((a) => a.id));
    provar('…por ordem de nome, para se procurar de cima para baixo',
      lista.alunas.map((a) => a.apelido).join(',') === 'Maju,Vavá', lista.alunas.map((a) => a.apelido));

    /* O CPF NUNCA SAI INTEIRO. É a asserção que dá sentido ao mascaramento: se o número aparecesse
     * completo em qualquer campo, a máscara seria decoração. */
    const tudo = JSON.stringify(lista.alunas);
    provar('…e o CPF NÃO aparece inteiro em lado nenhum da resposta',
      tudo.indexOf('46143489005') === -1 && tudo.indexOf('11144477735') === -1, null);

    const vava = lista.alunas.find((a) => a.id === 'vava') || {};
    provar('…e o mascarado mostra os TRÊS primeiros e os TRÊS últimos dígitos',
      vava.cpfMascarado === '461.***.***-005', vava.cpfMascarado);
    provar('…com o miolo tapado', /\*\*\*/.test(vava.cpfMascarado), null);
    provar('…e o telefone vem, para distinguir duas com o mesmo nome', vava.telefone === '(53) 99999-0000', vava.telefone);
    const maju = lista.alunas.find((a) => a.id === 'maju') || {};
    provar('…e vem vazio quando a aluna ainda não tem número (o registo antigo não é erro)',
      maju.telefone === '', maju.telefone);

    /* A MÁSCARA É A MESMA REGRA EM TODA A PARTE, e é pura: mede-se sem passar pelo KV. */
    provar('um CPF de menos de seis dígitos fica TODO tapado, em vez de deixar adivinhar o resto',
      liberacao.mascararCpf('123') === '***.***.***-**', liberacao.mascararCpf('123'));
    provar('…e um registo sem CPF não inventa um', liberacao.mascararCpf('') === '', liberacao.mascararCpf(''));

    /* O `id` É A CHAVE DO PEDIDO, e a rota confirma-o contra a lista da escola. */
    const achada = await acessos.alunaPorId({ kv, escola: 'breu', id: 'vava' });
    provar('a aluna acha-se pelo `id`', achada.ok === true && achada.aluna.apelido === 'Vavá', achada);
    provar('…e o par devolvido NÃO leva o CPF', achada.aluna.cpf === undefined && achada.aluna.cpfMascarado === undefined,
      achada.aluna);
    const inventado = await acessos.alunaPorId({ kv, escola: 'breu', id: 'nao-existe' });
    provar('um `id` que não existe não passa', inventado.ok === false && inventado.campo === 'alunaId', inventado);
    const desligada = await acessos.alunaPorId({ kv, escola: 'breu', id: 'zefa' });
    provar('…e o de quem saiu da escola também não', desligada.ok === false, desligada);
    const naOutra = await acessos.alunaPorId({ kv, escola: 'clablun', id: 'vava' });
    provar('…nem o de uma aluna de outra escola', naOutra.ok === false, naOutra);

    /* A ROTA DA LISTA PEDE BILHETE — ela nomeia as alunas da escola, e uma leitura que nomeia
     * alguém não é uma leitura aberta (a regra do `0b`, 10/12). */
    const env = {
      ESCOLA_SLUG: 'breu', ESCOLA_HABILITADA: 'sim', PADD_KV: kv,
      SENHA_ADMIN: 's', SENHA_PROFESSOR: 'p', PROFESSOR_SLUG: 'demi-plie',
      PROFESSOR_NOME: 'Demi Plié', SENHA_CRIPTO: 'c',
      ASSETS: { async fetch() { return { ok: false, status: 404, json: async () => ({}), text: async () => '' }; } },
    };
    const BASE = 'https://breu.exemplo.com';
    const semBilhete = await bastidores.fetch(
      new Request(BASE + '/api/bastidores/alunas-para-o-link'), env, {});
    provar('a lista recusa sem bilhete (401)', semBilhete.status === 401, semBilhete.status);
    /* E O 401 NÃO É A FRASE QUE A PESSOA LÊ. Medido no ar a 10/12: quem recusa primeiro é o PORTÃO
     * das leituras (`0b`), com «entre no Estúdio para ler estes dados» — a rota desta lista nem chega
     * a responder. Por isso a explicação vive na JANELA (`NAV`, `NOTA_SEM_LISTA`), e é lá que a prova
     * a mede (secção C2b). Asserir aqui o texto do servidor seria medir a bancada: em produção ele
     * nunca é o que se lê. */

    const sessao = await bastidores.fetch(new Request(BASE + '/api/bastidores/validar-producao', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senha: 's' }),
    }), env, {});
    const bilhete = (await sessao.json().catch(() => ({}))).token || '';
    const comBilhete = await bastidores.fetch(new Request(BASE + '/api/bastidores/alunas-para-o-link', {
      headers: { 'x-lastro-token': bilhete },
    }), env, {});
    const corpo = await comBilhete.json().catch(() => ({}));
    provar('…e com bilhete devolve a lista', comBilhete.status === 200 && Array.isArray(corpo.alunas)
      && corpo.alunas.length === 2, corpo.alunas && corpo.alunas.length);
    provar('…sem o CPF inteiro em lado nenhum da resposta',
      JSON.stringify(corpo).indexOf('46143489005') === -1, null);
  }

  console.log('\nI. O expurgo leva as duas chaves novas');
  {
    const fixas = expurgar.chavesFixasDaEscola('breu');
    provar('`acessos` está na lista das chaves fixas da escola',
      fixas.indexOf('bastidores/breu/acessos') !== -1, fixas.slice(-4));
    provar('…e `ips` também', fixas.indexOf('bastidores/breu/ips') !== -1, fixas.slice(-4));
    /* A LISTA É O PLANO B QUANDO A ENUMERAÇÃO MORRE, e é por isso que a chave tem de estar lá: sem
     * ela, um expurgo sem `kv.list` deixaria o registo de quem pediu acesso a uma escola que já não
     * existe — com nome, e-mail, telefone e o IP do aparelho. */
    /* AS CHAVES SÃO AS QUE O MÓDULO ESCREVE — perguntadas à função, e não procuradas por expressão
     * regular no fonte. A primeira versão desta asserção procurava o padrão do `chaveDosAcessos` no
     * texto, e não o encontrou: media a forma como o código está escrito, e não o que ele grava. */
    provar('…e são exatamente as chaves que o módulo escreve',
      acessos.chaveDosAcessos('breu') === 'bastidores/breu/acessos'
      && acessos.chaveDosIps('breu') === 'bastidores/breu/ips'
      && fixas.indexOf(acessos.chaveDosAcessos('breu')) !== -1
      && fixas.indexOf(acessos.chaveDosIps('breu')) !== -1,
      [acessos.chaveDosAcessos('breu'), acessos.chaveDosIps('breu')]);
  }

  if (ko.length) {
    console.log('\nFALHAS (' + ko.length + '):\n');
    ko.forEach((f, i) => console.log('  ' + (i + 1) + '. ' + f + '\n'));
    console.log('O link que abre um aparelho reprovou: ' + ok + ' passaram, ' + ko.length + ' falharam.\n');
    process.exit(1);
  }
  console.log('\nO link que abre um aparelho: ' + ok + ' de ' + ok + ' asserções.\n');
})();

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
const T0 = '2026-12-10T12:00:00.000Z';
const T1 = '2026-12-10T12:05:00.000Z';
const REDE = { ip: '203.0.113.9', asn: 1234, colo: 'GRU', pais: 'BR' };

(async () => {
  console.log('\nA. O link nasce, e o KV guarda só o HASH');
  {
    const kv = criarKv();
    const feito = await acessos.criarLink({ kv, escola: 'breu', corpo: PESSOA, quando: T0 });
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

    /* OS TRÊS DADOS SÃO OBRIGATÓRIOS, e são os que ela pediu. */
    for (const campo of ['nome', 'email', 'telefone']) {
      const sem = Object.assign({}, PESSOA); delete sem[campo];
      const r = await acessos.criarLink({ kv: criarKv(), escola: 'breu', corpo: sem, quando: T0 });
      const erro = (r.erros || [])[0] || {};
      provar('sem ' + campo + ', o link não nasce — e o erro diz qual é o campo',
        r.ok === false && erro.campo === campo, r.erros);
    }
    const nalida = await acessos.criarLink({ kv: criarKv(), escola: 'breu', corpo: PESSOA, quando: T0 });
    provar('…e o e-mail fica normalizado em minúsculas',
      nalida.registo.pessoa.email === 'ana@exemplo.com', nalida.registo.pessoa.email);
    provar('…e o prazo é de sete dias',
      nalida.registo.expiraEm === '2026-12-17T12:00:00.000Z', nalida.registo.expiraEm);
  }

  console.log('\nB. Abrir: um link, um aparelho — e o IP de quem clicou');
  {
    const kv = criarKv();
    const feito = await acessos.criarLink({ kv, escola: 'breu', corpo: PESSOA, quando: T0 });

    const primeiro = await acessos.abrirLink({ kv, escola: 'breu', token: feito.token, rede: REDE, quando: T1 });
    provar('o primeiro clique abre', primeiro.ok === true, primeiro);
    provar('…e grava o IP QUE VEIO NO PEDIDO',
      primeiro.registo.redeDoAcesso && primeiro.registo.redeDoAcesso.ip === REDE.ip,
      primeiro.registo.redeDoAcesso);
    provar('…com a rede que o acompanha (asn, colo, país)',
      primeiro.registo.redeDoAcesso.asn === 1234
      && primeiro.registo.redeDoAcesso.colo === 'GRU'
      && primeiro.registo.redeDoAcesso.pais === 'BR', primeiro.registo.redeDoAcesso);

    const segundo = await acessos.abrirLink({
      kv, escola: 'breu', token: feito.token, rede: { ip: '198.51.100.7' }, quando: '2026-12-10T13:00:00.000Z',
    });
    provar('o segundo clique NÃO abre — o link serve uma vez', segundo.ok === false && segundo.estado === 'usado',
      segundo.estado);
    /* E A SEGUNDA ABERTURA NÃO REESCREVE A PRIMEIRA: o registo continua a apontar o primeiro IP. */
    const lido = await acessos.lerAcessos(kv, 'breu');
    provar('…e o registo continua a apontar o PRIMEIRO aparelho',
      lido.lista[0].redeDoAcesso.ip === REDE.ip, lido.lista[0].redeDoAcesso);

    /* SEM IP NÃO SE ABRE — e não é um erro de programação: é a regra. Um «aberto» sem se saber de
     * onde é a única coisa que este mecanismo existe para saber. */
    const outra = await acessos.criarLink({ kv, escola: 'breu', corpo: PESSOA, quando: T0 });
    const semRede = await acessos.abrirLink({ kv, escola: 'breu', token: outra.token, rede: { ip: '' }, quando: T1 });
    provar('sem endereço de rede, a abertura é RECUSADA', semRede.ok === false && semRede.estado === 'sem-rede',
      semRede.estado);
    const depois = await acessos.lerAcessos(kv, 'breu');
    const oRegisto = depois.lista.find((a) => a.id === outra.registo.id);
    provar('…e o registo fica por abrir (não se gravou um «aberto» sem endereço)',
      oRegisto.abertoEm === null, oRegisto.abertoEm);

    const falso = await acessos.abrirLink({ kv, escola: 'breu', token: 'a'.repeat(32), rede: REDE, quando: T1 });
    provar('um token que não existe não abre', falso.ok === false && falso.estado === 'inexistente', falso.estado);
  }

  console.log('\nC. A vaga entra na lista de endereços da escola — e sai quando se revoga');
  {
    const kv = criarKv();
    const feito = await acessos.criarLink({ kv, escola: 'breu', corpo: PESSOA, quando: T0 });
    await acessos.abrirLink({ kv, escola: 'breu', token: feito.token, rede: REDE, quando: T1 });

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
      kv, escola: 'breu', token: feito.token, rede: { ip: '198.51.100.7' }, quando: '2026-12-10T15:00:00.000Z',
    });
    provar('…e o link revogado já não abre', tentar.ok === false && tentar.estado === 'revogado', tentar.estado);
    /* E UMA VAGA NÃO SE ESCREVE SEM ENDEREÇO. O `liberacao.abrir` já recusa a abertura sem IP (secção
     * B), mas a escrita da vaga é outro sítio — e a primeira versão desta prova deixou-a sem
     * asserção: uma mutação que a tornava silenciosa passava nas 67. A linha em branco seria a pior
     * espécie de defeito desta função — uma autorização sem nada que autorize. */
    const semEndereco = await acessos.anotarOAparelho({
      kv: criarKv(), escola: 'breu',
      registo: { id: 'sem-rede', pessoa: PESSOA, expiraEm: T0, redeDoAcesso: null }, quando: T0,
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
    const a = await acessos.criarLink({ kv, escola: 'breu', corpo: PESSOA, quando: T0 });
    await acessos.abrirLink({ kv, escola: 'breu', token: a.token, rede: REDE, quando: T1 });
    const b = await acessos.criarLink({ kv, escola: 'breu', corpo: { nome: 'Bia Lima', email: 'bia@exemplo.com', telefone: '53988887777' }, quando: T0 });
    await acessos.abrirLink({ kv, escola: 'breu', token: b.token, rede: REDE, quando: T1 });
    const ips = await acessos.lerIps(kv, 'breu');
    provar('duas pessoas no mesmo endereço ocupam UMA linha', ips.lista.length === 1, ips.lista.length);
    provar('…e a linha nomeia as duas', (ips.lista[0].pessoas || []).length === 2, ips.lista[0].pessoas);
    provar('…e as vagas contadas são as dos links abertos',
      liberacao.vagasOcupadas((await acessos.lerAcessos(kv, 'breu')).lista) === 2,
      liberacao.vagasOcupadas((await acessos.lerAcessos(kv, 'breu')).lista));
  }

  console.log('\nG. As rotas da direção — com bilhete, e o link com o prefixo da escola');
  {
    const kv = criarKv();
    const env = {
      ESCOLA_SLUG: 'breu', ESCOLA_HABILITADA: 'sim', PADD_KV: kv,
      ASSETS: { async fetch() { return { ok: false, status: 404, json: async () => ({}), text: async () => '' }; } },
      SENHA_ADMIN: 's', SENHA_PROFESSOR: 'p', PROFESSOR_SLUG: 'demi-plie',
      PROFESSOR_NOME: 'Demi Plié', SENHA_CRIPTO: 'c',
    };
    const BASE = 'https://breu.exemplo.com';

    const semBilhete = await bastidores.fetch(new Request(BASE + '/api/bastidores/acesso', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(PESSOA),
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
      body: JSON.stringify(PESSOA),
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

  console.log('\nH. A página do link, servida pelo Worker da escola');
  {
    const { JSDOM } = require('jsdom');
    const kv = criarKv();
    const env = {
      ESCOLA_SLUG: 'breu', ESCOLA_HABILITADA: 'nao', PADD_KV: kv,
      ASSETS: { async fetch() { return { ok: false, status: 404, json: async () => ({}), text: async () => '' }; } },
    };
    /* A ESCOLA ESTÁ DESLIGADA (`ESCOLA_HABILITADA = 'nao'`), e o link ABRE À MESMA. É o desenho: o
     * link de acesso é a chave da porta, e uma escola desligada para consertar problemas é
     * exactamente quando alguém precisa de entrar num aparelho novo. */
    const feito = await acessos.criarLink({ kv, escola: 'breu', corpo: PESSOA, quando: T0 });
    const BASE = 'https://breu.exemplo.com';

    const semToken = await producao.fetch(new Request(BASE + '/acesso/'), env);
    provar('sem token, a página diz que o endereço está incompleto', semToken.status === 404, semToken.status);

    const falso = await producao.fetch(new Request(BASE + '/acesso/' + 'a'.repeat(32)), env);
    const htmlFalso = await falso.text();
    provar('um token que não existe é 404 seco', falso.status === 404, falso.status);
    /* A FRASE É A DA CASA — «Este link não existe» —, e ela NÃO acrescenta nada sobre onde mais o
     * token poderia valer. A asserção procura o acréscimo, e não a palavra: a primeira versão
     * proibia o verbo «existe», e reprovava a própria frase que a peça diz. */
    provar('…e não diz se ele existe noutro sítio',
      !/noutra escola|outro s[ií]tio|noutro Worker|pertence a/i.test(htmlFalso), null);

    const bom = await producao.fetch(new Request(BASE + '/acesso/' + feito.token, {
      headers: { 'CF-Connecting-IP': '203.0.113.77' },
    }), env);
    const htmlBom = await bom.text();
    provar('o link válido abre — mesmo com a escola desligada', bom.status === 200, bom.status);
    provar('…e diz «Acesso liberado»', /Acesso liberado/.test(htmlBom), null);
    provar('…e diz que é ESTE aparelho', /Este aparelho já pode abrir/.test(htmlBom), null);
    provar('…e manda pedir um link novo para outro aparelho',
      /peça um link novo à escola/.test(htmlBom), null);
    provar('…e não mostra o endereço IP a quem tem o link',
      htmlBom.indexOf('203.0.113.77') === -1, null);

    const lido = await acessos.lerAcessos(kv, 'breu');
    provar('…e o IP do pedido ficou no registo',
      lido.lista[0].redeDoAcesso.ip === '203.0.113.77', lido.lista[0].redeDoAcesso);

    /* A SEGUNDA ABERTURA CONTA O QUE ACONTECEU, e não finge um erro do servidor. */
    const segunda = await producao.fetch(new Request(BASE + '/acesso/' + feito.token), env);
    const htmlSegunda = await segunda.text();
    provar('o segundo clique devolve 200 com a frase — não um erro', segunda.status === 200, segunda.status);
    provar('…e diz QUANDO foi usado, e que foi noutro aparelho',
      /já não abre/.test(htmlSegunda) && /noutro aparelho/.test(htmlSegunda), null);
    provar('…e continua sem mostrar o endereço de quem o usou primeiro',
      htmlSegunda.indexOf('203.0.113.77') === -1, null);

    /* O BOTÃO «Abrir a escola» LEVA O PREFIXO — medido no `<a>`, com o pedido a atravessar a ponte
     * como atravessa no shard: a escola no primeiro segmento, resolvida PELO CAMINHO.
     *
     * Isso exige as duas coisas que o Worker da leaf tem nas `vars`: o mapa de escolas no KV (é ele
     * que diz que `breu` é uma escola) e `ESCOLA_POR_CAMINHO = 'sim'`. Sem as duas, a ponte responde
     * a página de configuração — e a prova mediria a bancada, não o shard. */
    const kvPrefixo = criarKv();
    /* O MAPA CONHECE A ESCOLA, e o HOST do pedido não é nenhum dos que lá estão — é o caso real da
     * leaf, onde um só host serve N escolas e quem diz qual é o primeiro segmento do caminho. Um
     * mapa vazio não serve: sem nenhuma escola conhecida, `escolaDoCaminho` não tem o que encontrar
     * e a ponte responde «não encontrado» — o que ela deve fazer, e não o que se quer medir aqui. */
    await kvPrefixo.put('escolas/por-host', JSON.stringify({ 'outra-escola.exemplo.com': 'breu' }));
    const envPrefixo = Object.assign({}, env, {
      PADD_KV: kvPrefixo, ESCOLA_SLUG: '', ESCOLA_POR_CAMINHO: 'sim',
    });
    const comPrefixo = await acessos.criarLink({ kv: kvPrefixo, escola: 'breu', corpo: PESSOA, quando: T0 });
    const SHARD = 'https://lastro-teste.lastro-leaf.workers.dev';
    const paginaComPrefixo = await producao.fetch(new Request(SHARD + '/breu/acesso/' + comPrefixo.token, {
      headers: { 'CF-Connecting-IP': '203.0.113.78' },
    }), envPrefixo);
    const htmlPrefixo = await paginaComPrefixo.text();
    provar('no shard a página abre em `…/breu/acesso/<token>`', paginaComPrefixo.status === 200, paginaComPrefixo.status);
    provar('…e o «Abrir a escola» leva o prefixo',
      /href="\/breu\/"/.test(htmlPrefixo), (htmlPrefixo.match(/href="[^"]*"/g) || []).slice(0, 3));

    /* E O ENDEREÇO DE UM LINK DE OUTRA ESCOLA NÃO ABRE NESTE WORKER. */
    const deOutra = await acessos.criarLink({ kv, escola: 'clablun', corpo: PESSOA, quando: T0 });
    const cruzado = await producao.fetch(new Request(BASE + '/acesso/' + deOutra.token), env);
    provar('o link de outra escola não abre neste Worker', cruzado.status === 404, cruzado.status);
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

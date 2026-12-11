#!/usr/bin/env node
'use strict';

/*
 * provar-o-portao-da-rede.js — a 0a: a escola abre só da rede dela (11/12/2026).
 *
 * O PEDIDO, na letra: «a escola só entra pela rede autorizada, e a lista é mudada só por ela». É a
 * Fase 0a do `PLANO-DOS-RELATORIOS.md` e a fase 8 do `PLANO-DO-CANAL-DE-CHAMADOS.md` — os dois
 * planos encontram-se exactamente aqui.
 *
 * O QUE ESTA PROVA MEDE, e porque cada parte é uma parte:
 *
 *   A. O NÚCLEO — a normalização e a tabela de decisão. Sem ela, dois endereços iguais escritos de
 *      duas maneiras deixariam a escola fora do próprio portão.
 *   B. A PONTE — o 404, e a ORDEM: `/acesso/` abre de qualquer rede, o diagnóstico e o «Fale
 *      conosco» também, e uma escola suspensa responde 404 a quem está fora (e não 402, que diria
 *      que ali há uma porta).
 *   C. O MODO DE FALHA — lista vazia deixa passar, leitura falhada deixa passar, e tirar a última
 *      casa REABRE a escola. É a metade que impede a escola de se trancar a si própria, e sem ela
 *      o resto seria uma fechadura a que ninguém tem a chave.
 *   D. O PAINEL — a página que só ela vê, e as três frases de estado que ela tem de saber ler.
 *
 * A PROVA MORDE. As mutações estão no `REGISTRO-2026.md` do dia: a lista de excepções a fechar o
 * `/acesso/`, o `casa` a aceitar as linhas de `aparelho`, a leitura falhada a fechar, e o painel a
 * escrever «aberta» numa escola fechada.
 *
 *   uso: node experimentos/provar-o-portao-da-rede.js
 */

const producao = require('../motor/servidor/producao.js');
const acessos = require('../motor/servidor/acessos.js');
const portao = require('../motor/nucleo/portao-de-rede.js');
const painel = require('../motor/servidor/painel-html.js');
const raiz = require('../motor/servidor/raiz.js');

const BASE = 'https://barra.tmenegaz77.workers.dev';
const FORA = '200.1.2.3';
const CASA = '187.10.5.9';
/* O endereço de quem administra — o do painel, e não o da escola: são redes diferentes. */
const MEU = '86.223.243.100';

let n = 0;
let falhas = 0;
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

function ambiente(extra) {
  return Object.assign({
    ESCOLA_SLUG: 'barra',
    ESCOLA_HABILITADA: 'sim',
    SENHA_ADMIN: 'senha-da-direcao',
    SENHA_PROFESSOR: 'senha-do-professor',
    PROFESSOR_NOME: 'Leticia',
    PADD_KV: criarKv(),
  }, extra || {});
}

/** O pedido que a ponte recebe: um `Request` com o cabeçalho que a Cloudflare põe. */
function pedido(caminho, ip, init) {
  const cabecalhos = Object.assign({}, (init && init.headers) || {});
  if (ip) cabecalhos['cf-connecting-ip'] = ip;
  return new Request(BASE + caminho, Object.assign({}, init || {}, { headers: cabecalhos }));
}

async function principal() {
  console.log('\nA. O NÚCLEO — o endereço normalizado e a tabela de decisão');
  {
    /* A MESMA REDE ESCRITA DE DUAS MANEIRAS. O `CF-Connecting-IP` pode chegar na forma curta e a
     * lista ter sido escrita na longa; as duas são o mesmo endereço. */
    conferir('o IPv6 longo e o curto são o MESMO endereço',
      portao.normalizarRede('2001:0db8:0000:0000:0000:0000:0000:0001')
        === portao.normalizarRede('2001:DB8::1')
        && portao.normalizarRede('2001:db8::1') === '2001:db8:0:0:0:0:0:1',
      portao.normalizarRede('2001:db8::1'));
    conferir('…e o `::1` também',
      portao.normalizarRede('::1') === portao.normalizarRede('0:0:0:0:0:0:0:1'), null);
    conferir('o IPv4 vem sem espaços, sem colchetes e sem zeros à frente',
      portao.normalizarRede(' 187.10.5.9 ') === '187.10.5.9'
        && portao.normalizarRede('[187.10.5.9]') === '187.10.5.9'
        && portao.normalizarRede('187.010.005.009') === '187.10.5.9',
      portao.normalizarRede('187.010.005.009'));
    conferir('…e o IPv4 escrito dentro de IPv6 reduz-se ao IPv4',
      portao.normalizarRede('::ffff:187.10.5.9') === '187.10.5.9', null);
    conferir('um valor que não é endereço nenhum não vira endereço',
      portao.normalizarRede('não sei') === 'não sei' && portao.normalizarRede('') === ''
        && portao.normalizarRede(null) === '', portao.normalizarRede('não sei'));

    const casa = [{ rede: CASA, tipo: 'casa' }];
    conferir('lista vazia → passa (é a escola que ainda não autorizou nada)',
      portao.decidir({ lista: [], leu: true, ip: FORA }).passa === true
        && portao.decidir({ lista: [], leu: true, ip: FORA }).motivo === 'sem-lista', null);
    conferir('leitura falhada → passa, e o motivo di-lo',
      portao.decidir({ lista: [], leu: false, ip: FORA }).passa === true
        && portao.decidir({ lista: [], leu: false, ip: FORA }).motivo === 'sem-leitura', null);
    conferir('com lista, o endereço da casa passa',
      portao.decidir({ lista: casa, leu: true, ip: CASA }).passa === true, null);
    conferir('…e o de fora NÃO passa',
      portao.decidir({ lista: casa, leu: true, ip: FORA }).passa === false, null);
    conferir('sem endereço no pedido, e com lista, NÃO passa',
      portao.decidir({ lista: casa, leu: true, ip: '' }).passa === false
        && portao.decidir({ lista: casa, leu: true, ip: '' }).motivo === 'sem-endereco', null);
    /* A LINHA DE APARELHO NÃO ABRE A ESCOLA. Ela existe na mesma lista (é a mesma chave, e o
     * expurgo é uma só), mas autoriza o relatório de quem recebeu o link — e não o Estúdio. Se
     * autorizasse, abrir um link em casa do pai abriria a escola a partir daquela casa. */
    /* A LINHA DE APARELHO NÃO É UMA AUTORIZAÇÃO, e a consequência é a que se quer: uma escola que
     * só tenha aparelhos fica no estado «sem lista» — ABERTA. Fechá-la seria pior do que não a
     * proteger: o primeiro aluno que abrisse um link trancava a escola a todos, porque a linha que
     * esse link escreve não autoriza ninguém. */
    conferir('a linha de APARELHO, sozinha, não autoriza ninguém — e a escola fica «sem lista»',
      portao.decidir({ lista: [{ rede: CASA, tipo: 'aparelho' }], leu: true, ip: CASA }).motivo === 'sem-lista'
        && portao.decidir({ lista: [{ rede: CASA, tipo: 'aparelho' }], leu: true, ip: CASA }).casas === 0,
      portao.decidir({ lista: [{ rede: CASA, tipo: 'aparelho' }], leu: true, ip: CASA }));
    conferir('…e a casa ao lado de um aparelho autoriza, sem apagar a linha do aparelho',
      portao.decidir({ lista: [{ rede: CASA, tipo: 'aparelho' }, { rede: CASA, tipo: 'casa' }],
        leu: true, ip: CASA }).passa === true, null);
    conferir('uma linha estragada (sem `rede`) não é uma autorização',
      portao.decidir({ lista: [{ tipo: 'casa' }], leu: true, ip: FORA }).motivo === 'sem-lista', null);

    /* ── O IPv6 VALE PELA REDE, E É ISSO QUE FAZ A AUTORIZAÇÃO DURAR (11/12/2026) ────────────
     *
     * «Autorizou com o IPv6 `2804:14d:3e89:8136:2222:3ef3:d1ba:c814`.» Duas coisas a medir, e são
     * duas: (1) o MESMO aparelho com a interface rodada pelo RFC 4941 continua a entrar — senão a
     * autorização desfaz-se sozinha de um dia para o outro; (2) uma casa VIZINHA, noutro /64 da
     * mesma operadora, NÃO entra — senão o portão autorizava o bairro. */
    const casaV6 = [{ rede: '2804:14d:3e89:8136:2222:3ef3:d1ba:c814', tipo: 'casa' }];
    conferir('o mesmo telemóvel, com a interface rodada, continua a entrar (a rede é o /64)',
      portao.decidir({ lista: casaV6, leu: true,
        ip: '2804:14d:3e89:8136:a1b2:c3d4:e5f6:7788' }).passa === true, null);
    conferir('…e outra casa da mesma operadora, noutro /64, NÃO entra',
      portao.decidir({ lista: casaV6, leu: true,
        ip: '2804:14d:3e89:9999:2222:3ef3:d1ba:c814' }).passa === false, null);
    /* O IPv4 CONTINUA EXACTO — o vizinho do lado não é «a rede da escola». A assimetria com o IPv6
     * é de topologia, e está escrita no núcleo: um /64 é de um assinante, um /24 de IPv4 é de
     * centenas. */
    conferir('o IPv4 continua a comparar EXATO: o vizinho do lado não entra',
      portao.decidir({ lista: [{ rede: '86.223.243.1', tipo: 'casa' }], leu: true,
        ip: '86.223.243.2' }).passa === false, null);
    conferir('…e a família de cada endereço é dita, para a página a poder mostrar',
      portao.familiaDaRede('86.223.243.1') === 'ipv4'
        && portao.familiaDaRede('2804:14d::1') === 'ipv6'
        && portao.familiaDaRede('') === '', null);
  }

  console.log('\nB. A PONTE — o 404, as três excepções, e a ordem');

  const env = ambiente();
  await acessos.autorizarCasa({ kv: env.PADD_KV, escola: 'barra', ip: CASA, origem: 'criacao' });

  const rFora = await producao.fetch(pedido('/api/bastidores/alunas', FORA), env);
  const corpoFora = await rFora.text();
  conferir('de fora, a leitura da escola responde 404',
    rFora.status === 404, rFora.status);
  conferir('…e o corpo é o MESMO «não encontrado» de um endereço inexistente, sem dizer que há porta',
    corpoFora.trim() === 'não encontrado', corpoFora.slice(0, 80));
  conferir('…sem `no-store`? tem: um «não encontrado» em cache sobreviveria à autorização',
    String(rFora.headers.get('cache-control') || '').indexOf('no-store') !== -1,
    rFora.headers.get('cache-control'));

  const rDentro = await producao.fetch(pedido('/api/bastidores/alunas', CASA), env);
  conferir('de dentro, a mesma leitura chega à rota (401 do portão das leituras, não 404)',
    rDentro.status !== 404, rDentro.status);

  /* O LINK DE VERDADE, de fora da rede: é a autorização a nascer, e fechá-la seria pedir a chave a
   * quem está a bater à porta. Um token inventado não serve para esta asserção — ele responde 404
   * por outra razão (o token não existe), e a prova mediria a mensagem errada. */
  {
    const link = await acessos.criarLink({
      kv: env.PADD_KV, escola: 'barra', quando: '2026-12-11T12:00:00Z',
      corpo: { nome: 'Mãe da Vavá', email: 'mae@exemplo.com', telefone: '54999990000' },
      aluna: { id: 'vava', apelido: 'Vavá' },
    });
    conferir('a prova conseguiu criar um link (senão o resto desta secção não mede nada)',
      link.ok === true && Boolean(link.token), link.erros);
    const rAcesso = await producao.fetch(pedido('/acesso/' + link.token, FORA), env);
    const corpoAcesso = await rAcesso.text();
    conferir('o link de acesso abre de QUALQUER rede — a página dele responde 200',
      rAcesso.status === 200, rAcesso.status);
    conferir('…e é a página do acesso, e não o «não encontrado» do portão',
      corpoAcesso.trim() !== 'não encontrado' && /c[óo]digo/i.test(corpoAcesso),
      corpoAcesso.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 120));
    /* E O MESMO PEDIDO, NESTA ESCOLA, POR OUTRO CAMINHO — a prova de que é a excepção da rota, e
     * não o portão a deixar tudo passar. Sem esta, o `200` acima passaria com o portão desligado. */
    const rOutro = await producao.fetch(pedido('/api/bastidores/alunas', FORA), env);
    conferir('…e a mesma escola, da mesma rede de fora, continua fechada em todo o resto',
      rOutro.status === 404, rOutro.status);
    /* A EXCEPÇÃO, MEDIDA NA FUNÇÃO E NÃO SÓ NO PERCURSO. Hoje a rota do link é servida antes do
     * portão, e esta linha nunca é a que decide — mas é ela que guarda a ORDEM se alguém a trocar,
     * e uma guarda que nunca se viu recusar não é uma guarda. Aqui chama-se a função com o caminho
     * do link, e ela tem de deixar passar mesmo com a escola fechada para todo o resto. */
    const soAExcepcao = await producao.portaoDaRedeDaEscola(
      pedido('/acesso/xyz', FORA), env, '/acesso/xyz');
    conferir('…e a função do portão, chamada com um caminho de /acesso, deixa passar',
      soAExcepcao === null, soAExcepcao && soAExcepcao.status);
  }

  const rSaude = await producao.fetch(pedido('/api/saude', FORA), env);
  conferir('o diagnóstico responde de fora — é nele que se lê por que a escola não abre',
    rSaude.status === 200, rSaude.status);
  conferir('…e é o mesmo `portaoDaRedeDaEscola` que decide, com a excepção declarada',
    producao.CAMINHOS_FORA_DO_PORTAO.has('/api/saude')
      && producao.CAMINHOS_FORA_DO_PORTAO.has('/api/contato'), null);

  const rContato = await producao.fetch(pedido('/api/contato', FORA, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({}),
  }), env);
  conferir('o «Fale conosco» de fora NÃO recebe o 404 do portão (a caixa de correio não se fecha)',
    rContato.status !== 404, rContato.status);

  /* A ORDEM: uma escola suspensa responde 402 a quem está DENTRO da rede, e 404 a quem está fora.
   * O contrário diria a quem está fora que ali há uma escola — a informação que o 404 não dá. */
  const envSuspensa = ambiente();
  await acessos.autorizarCasa({ kv: envSuspensa.PADD_KV, escola: 'barra', ip: CASA, origem: 'criacao' });
  await envSuspensa.PADD_KV.put('bastidores/barra/comercial', JSON.stringify({
    estado: 'suspensa', plano: 'essencial', planoNome: 'Essencial', criadoEm: '2026-12-01T00:00:00Z',
  }));
  /* A ESCRITA, e não a leitura: uma escola suspensa continua a LER (é o que a suspensão quer
   * dizer — «regularize, e a leitura não se perde»), e o que ela recusa é gravar. É por isso que a
   * asserção usa um `POST`: com um `GET` ela mediria o portão das leituras, e não a ordem. */
  const escrever = (ip) => pedido('/api/bastidores/matricula', ip, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}),
  });
  const rSuspensaDentro = await producao.fetch(escrever(CASA), envSuspensa);
  const rSuspensaFora = await producao.fetch(escrever(FORA), envSuspensa);
  conferir('escola suspensa: de dentro, a ponte chega ao estado comercial (não é 404 do portão)',
    rSuspensaDentro.status === 402, rSuspensaDentro.status);
  conferir('…e de fora o 404 vem ANTES do estado comercial — quem está fora não sabe que há escola',
    rSuspensaFora.status === 404, rSuspensaFora.status);

  const envSemLista = ambiente();
  const rSemLista = await producao.fetch(pedido('/api/bastidores/alunas', FORA), envSemLista);
  conferir('escola sem lista nenhuma abre de qualquer rede — as escolas de hoje não caem no deploy',
    rSemLista.status !== 404, rSemLista.status);

  console.log('\nC. O MODO DE FALHA — a escola não se tranca a si própria');
  {
    const env2 = ambiente();
    const posto = await acessos.autorizarCasa({ kv: env2.PADD_KV, escola: 'barra', ip: CASA, origem: 'criacao' });
    conferir('a criação grava a linha da casa, com a data e a origem',
      posto.ok === true && posto.mudou === true && posto.linha.tipo === 'casa'
        && Boolean(posto.linha.desde) && posto.linha.origem === 'criacao', posto.linha);
    const outra = await acessos.autorizarCasa({ kv: env2.PADD_KV, escola: 'barra', ip: CASA, origem: 'painel' });
    conferir('…e o mesmo endereço duas vezes NÃO são duas linhas',
      outra.ok === true && outra.mudou === false && outra.lista.length === 1, outra.lista.length);

    /* A MESMA REDE IPv6, COM A INTERFACE RODADA: uma linha, e não duas. É o caso real — ela
     * autoriza hoje, e amanhã o aparelho aparece com outro sufixo. */
    const env6 = ambiente();
    await acessos.autorizarCasa({ kv: env6.PADD_KV, escola: 'barra',
      ip: '2804:14d:3e89:8136:2222:3ef3:d1ba:c814', origem: 'painel' });
    const rodada = await acessos.autorizarCasa({ kv: env6.PADD_KV, escola: 'barra',
      ip: '2804:14d:3e89:8136:a1b2:c3d4:e5f6:7788', origem: 'painel' });
    conferir('…e o mesmo IPv6 com a interface rodada também é uma linha só',
      rodada.mudou === false && rodada.lista.filter((l) => l.tipo === 'casa').length === 1,
      rodada.lista);
    const lida = await acessos.lerIps(env2.PADD_KV, 'barra');
    conferir('…a lista lida é a mesma que o portão consulta, e tem uma linha',
      lida.ok === true && lida.lista.length === 1, lida.lista);

    const tirada = await acessos.removerCasa({ kv: env2.PADD_KV, escola: 'barra', ip: CASA });
    conferir('remover a casa tira-a da lista', tirada.ok === true && tirada.mudou === true, null);
    const decisaoDepois = await acessos.portaoDeRede({ kv: env2.PADD_KV, escola: 'barra', ip: FORA });
    conferir('…e sem nenhuma casa a escola REABRE — tirar o último endereço não fecha nada',
      decisaoDepois.passa === true && decisaoDepois.motivo === 'sem-lista', decisaoDepois);
    /* A CAPTURA NO ACTO DA CRIAÇÃO — a outra metade, e aquela em que a escola nasce já com a
     * casa. É a função que o `responderCriacao` chama, e é aqui que se vê se ela escreve a linha,
     * se não inventa nada quando não há endereço, e se não rebenta quando não há escola. */
    const envC = ambiente();
    const daCriacao = await raiz.capturarARedeDaCriacao({
      env: envC, escola: 'barra', request: pedido('/', CASA), quando: '2026-12-11T12:00:00Z',
    });
    conferir('a criação da escola grava a rede de quem a criou',
      daCriacao.ok === true && daCriacao.linha && daCriacao.linha.rede === CASA
        && daCriacao.linha.origem === 'criacao', daCriacao.linha || daCriacao.erro);
    const guardadaNaCriacao = await acessos.lerIps(envC.PADD_KV, 'barra');
    conferir('…e ela é a casa que o portão consulta — não uma linha à parte',
      guardadaNaCriacao.ok === true && guardadaNaCriacao.lista.length === 1
        && guardadaNaCriacao.lista[0].tipo === 'casa', guardadaNaCriacao.lista);
    const semEndereco = await raiz.capturarARedeDaCriacao({
      env: ambiente(), escola: 'barra', request: pedido('/', ''), quando: '2026-12-11T12:00:00Z',
    });
    /* A GUARDA DIZ A CAUSA, e não só recusa. `autorizarCasa` também recusaria um IP vazio — mas a
     * mensagem dela fala em «endereço a autorizar», e quem lê a resposta de uma criação precisa de
     * saber que o que faltou foi o CABEÇALHO, e não o que ele pediu. */
    conferir('sem endereço no pedido não se escreve nada — e a resposta nomeia a causa',
      semEndereco.ok === false && /CF-Connecting-IP/.test(String(semEndereco.erro || '')),
      semEndereco.erro);
    const semSlug = await raiz.capturarARedeDaCriacao({
      env: ambiente(), escola: '', request: pedido('/', CASA), quando: '2026-12-11T12:00:00Z',
    });
    conferir('…e sem escola também não, em vez de escrever numa chave vazia',
      semSlug.ok === false, semSlug.erro);

    const removidaOutra = await acessos.removerCasa({ kv: env2.PADD_KV, escola: 'barra', ip: CASA });
    conferir('…e remover o que já não está diz que não estava, em vez de fingir que removeu',
      removidaOutra.ok === false && removidaOutra.mudou === false, removidaOutra.erro);

    /* A LEITURA QUE FALHA. Um KV que estoura não é um pedido de fora da rede — e fechar por causa
     * dele derrubaria a escola por um soluço do armazenamento. É fail-open DECLARADO. */
    const kvQuebrado = {
      async get() { throw new Error('KV indisponível'); },
      async put() { throw new Error('KV indisponível'); },
    };
    const comDefeito = await acessos.portaoDeRede({ kv: kvQuebrado, escola: 'barra', ip: FORA });
    conferir('com a leitura da lista a falhar, o portão PASSA — e o motivo di-lo',
      comDefeito.passa === true && comDefeito.motivo === 'sem-leitura', comDefeito);
  }

  console.log('\nD. O PAINEL — a página que só ela vê');
  {
    const html = painel.paginaDosEnderecos({
      escolas: [
        { slug: 'breu', nome: 'Breu', leu: true, aparelhos: 2,
          casas: [{ rede: CASA, desde: '2026-12-11T10:00:00Z', asn: 18881, org: 'Vivo' }] },
        { slug: 'batata', nome: 'Batata', leu: true, casas: [], aparelhos: 0 },
        { slug: 'calango', nome: 'Calango', leu: false, casas: [], aparelhos: 0 },
      ],
    });
    conferir('a escola com casa diz quantas redes autorizadas tem',
      /1 rede autorizada/.test(html) && /187\.10\.5\.9/.test(html), null);
    conferir('…e mostra a operadora, quando o acto da criação a trouxe',
      /ASN 18881 · Vivo/.test(html), null);
    conferir('a escola SEM casa diz que abre a qualquer rede — a consequência que ninguém adivinha',
      /aberta a qualquer rede/.test(html) && /esta escola abre de qualquer/.test(html), null);
    conferir('a que não se conseguiu ler diz «não lido», e não «nenhuma»',
      /não lido/.test(html) && /não quer dizer que ela não tenha nenhuma/.test(html), null);
    conferir('as linhas de aparelho são contadas e ditas como o que são: não abrem a escola',
      /2 endereços de <strong>aparelho<\/strong>/.test(html) && /Não abrem a escola/.test(html), null);
    conferir('cada casa tem o «Remover», e o formulário leva a escola e a rede',
      /action="\/api\/enderecos\/remover"/.test(html)
        && /name="escola" value="breu"/.test(html) && /name="rede" value="187\.10\.5\.9"/.test(html), null);
    conferir('…e cada escola tem o campo de acrescentar, com o rótulo dele',
      /for="endereco-breu"/.test(html) && /action="\/api\/enderecos"/.test(html), null);
    /* O DESFECHO VEM DE UM CÓDIGO. Texto livre na URL seria a página a escrever o que o pedido
     * mandar — e a prova mede as duas metades: o código conhecido vira frase, o inventado não
     * escreve nada. */
    const comFeito = painel.paginaDosEnderecos({ escolas: [], feito: 'autorizada' });
    conferir('o desfecho conhecido vira a frase dele',
      /Endereço autorizado/.test(comFeito), null);
    const comLixo = painel.paginaDosEnderecos({
      escolas: [{ slug: 'breu', nome: 'Breu', leu: true, casas: [], aparelhos: 0 }],
      feito: '<script>alert(1)</script>',
    });
    conferir('…e um desfecho inventado não escreve nada, nem escapa como marcação',
      comLixo.indexOf('alert(1)') === -1 && comLixo.indexOf('&lt;script&gt;') === -1, null);
    conferir('a página não tem `style=""` nem classe inventada — as peças são as da folha',
      !/style="/.test(html) && !/class="[^"]*\b(fileira|cartao-rede)\b/.test(html), null);

    /* ── A FAMÍLIA NA LINHA, E O AVISO DA REDE QUE SÓ TEM UMA (11/12/2026) ──────────────── */
    const soV6 = painel.paginaDosEnderecos({
      escolas: [{ slug: 'breu', nome: 'Breu', leu: true, aparelhos: 0,
        casas: [{ rede: '2804:14d:3e89:8136:2222:3ef3:d1ba:c814', desde: '2026-12-11T13:00:00Z' }] }],
    });
    conferir('cada linha diz de que família é, e que o IPv6 vale pela rede /64',
      /IPv6 · rede \/64/.test(soV6), null);
    conferir('…e a escola que só tem uma família é avisada de que a outra pode ser a que falta',
      /só tem IPv6 autorizado/.test(soV6)
        && /<strong>as duas<\/strong> famílias/.test(soV6), null);
    const asDuas = painel.paginaDosEnderecos({
      escolas: [{ slug: 'breu', nome: 'Breu', leu: true, aparelhos: 0,
        casas: [{ rede: '86.223.243.1', desde: '2026-12-11T13:00:00Z' },
          { rede: '2804:14d:3e89::1', desde: '2026-12-11T13:00:00Z' }] }],
    });
    conferir('…e com as duas famílias o aviso não aparece',
      !/só tem IPv/.test(asDuas) && /IPv4/.test(asDuas) && /IPv6/.test(asDuas), null);
  }

  console.log('\nE. O PAINEL DIZ DE ONDE VOCÊ ESTÁ — e o gesto autoriza o endereço do PEDIDO');
  {
    const html = painel.paginaDosEnderecos({
      escolas: [{ slug: 'breu', nome: 'Breu', leu: true, aparelhos: 0, casas: [] }],
      meuEndereco: MEU,
    });
    conferir('a página diz o endereço de quem a está a abrir, e é o do PEDIDO',
      new RegExp('id="enderecos-meu-ip">' + MEU.replace(/\./g, '\\.') + '<').test(html),
      /id="enderecos-meu-ip">([^<]*)</.exec(html) && /id="enderecos-meu-ip">([^<]*)</.exec(html)[1]);
    conferir('…e o gesto de o autorizar é um botão, com a escola à escolha',
      /action="\/api\/enderecos\/este"/.test(html)
        && /id="enderecos-este-escola"/.test(html) && /<option value="breu">/.test(html), null);
    /* O ENDEREÇO NÃO VIAJA NO CORPO. É a diferença entre «autorizar a rede de quem está aqui» e
     * «autorizar a rede que o cliente disser» — e a segunda abriria a porta a quem a batesse. */
    const form = (/<form method="post" action="\/api\/enderecos\/este">([\s\S]*?)<\/form>/
      .exec(html) || [])[1] || '';
    conferir('…e o formulário NÃO leva o endereço: leva a escola, e o servidor lê o IP do pedido',
      form.length > 0 && !/name="rede"/.test(form) && /name="escola"/.test(form), null);
    conferir('a frase que evita o susto seguinte: a escola fechada reabre-se AQUI',
      /é aqui que se volta/.test(html) && /aberta a qualquer rede/.test(html), null);

    /* E A ROTA DE VERDADE. `raiz.fetch` com a senha da raiz e o KV de bancada: o endereço que fica
     * gravado é o do CABEÇALHO, e um `rede` no corpo é ignorado — a asserção é a negativa, e é a
     * que importa. */
    /* O HOST É O DA RAIZ, e não um nome inventado: `ehPaginaPublica` decide pelo HOST, e um
     * endereço qualquer cairia no modo público — a asserção mediria o 404 do modo errado. O
     * próprio Worker é o `*.workers.dev`, que a função declara explicitamente como privado. */
    const envR = ambiente({ SENHA_RAIZ: 'a-senha-da-raiz' });
    const cabecalhos = { authorization: 'Basic ' + Buffer.from('tmenegaz:a-senha-da-raiz').toString('base64') };
    const pedidoRaiz = (caminho, init) => new Request(
      'https://danca.lastro-leaf.workers.dev' + caminho, init);
    const r = await raiz.fetch(pedidoRaiz('/enderecos', {
      headers: Object.assign({ 'cf-connecting-ip': MEU }, cabecalhos),
    }), envR);
    const corpoPainel = await r.text();
    /* SEM O ÍNDICE NÃO HÁ LISTA DE ESCOLAS — e a página diz isso (500 + `paginaSemToken`), em vez
     * de mostrar uma lista vazia. As duas asserções abaixo são as que importam aqui: a PÁGINA DO
     * PORTÃO NÃO ESTÁ ATRÁS DO PORTÃO (é ela que o abre), e a senha da raiz é a primeira barreira. */
    conferir('a página /enderecos responde atrás da senha da raiz, e sem o índice diz porquê',
      r.status === 500 && /token/i.test(corpoPainel), r.status);
    const semSenha = await raiz.fetch(pedidoRaiz('/enderecos', {
      headers: { 'cf-connecting-ip': MEU },
    }), envR);
    conferir('…e sem a senha da raiz não abre — o painel que reabre a escola é protegido',
      semSenha.status === 401, semSenha.status);

    const rPost = await raiz.fetch(pedidoRaiz('/api/enderecos/este', {
      method: 'POST',
      headers: Object.assign({ 'content-type': 'application/x-www-form-urlencoded',
        'cf-connecting-ip': MEU }, cabecalhos),
      /* O `rede` vai de propósito: tem de ser IGNORADO. */
      body: 'escola=breu&rede=9.9.9.9',
    }), envR);
    const gravadas = await acessos.lerIps(envR.PADD_KV, 'breu');
    const casasGravadas = (gravadas.lista || []).filter((l) => l && l.tipo === 'casa').map((l) => l.rede);
    conferir('…e o «Autorizar este endereço» grava o endereço do PEDIDO, e volta para a página',
      rPost.status === 303 && String(rPost.headers.get('location') || '').indexOf('feito=autorizada') !== -1,
      { status: rPost.status, loc: rPost.headers.get('location') });
    conferir('…e o `rede` que o corpo mandou é IGNORADO — o cliente não autoriza a rede que quiser',
      casasGravadas.length === 1 && casasGravadas[0] === MEU, casasGravadas);
  }

  console.log('');
  if (falhas === 0) {
    console.log('TUDO CERTO — ' + n + ' asserções, 0 falha(s).');
    return;
  }
  console.log('FALHOU — ' + falhas + ' de ' + n + ' asserção(ões).');
  process.exitCode = 1;
}

principal().catch((erro) => {
  console.error('a prova interrompeu-se: ' + (erro && erro.stack ? erro.stack : erro));
  process.exitCode = 1;
});

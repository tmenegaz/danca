#!/usr/bin/env node
'use strict';

/**
 * provar-o-pedido-que-vira-link.js — o caminho inteiro, do «Fale conosco» ao aparelho autorizado
 * (10/12/2026).
 *
 * O QUE ELA DESCREVEU, e é o que se mede ponta a ponta:
 *
 *   «Ele ficou muito bom pra mexer nele seria só acrescentar. Se no fale conosco, quando a opção for
 *   a de gerar um link de acesso, ali a gente abre um formulário que fica escondido. […] Não são os
 *   dados que já vêm que são da escola. São os de quem pediu, né? Então digamos que a dona Maria
 *   pediu. […] E aí lá nos contatos, na mensagem, quando chega pra mim, chega esse pedido e dizendo
 *   pra quem é. E aí eu gero o link no raiz com esses dados que já vieram e aí vai, dispara pra esse
 *   WhatsApp e pra esse e-mail o link com o token de acesso. […] Esse link nem passa pela escola.»
 *
 * OS CINCO ELOOS, e cada um tem a sua asserção:
 *
 *   1. **o pedido** chega com o contacto de QUEM VAI USAR, e não com o de quem escreveu;
 *   2. **o painel da raiz** mostra «para quem é», e só oferece o botão ao pedido que o justifica;
 *   3. **o link** é gerado na raiz, e o token NÃO fica guardado em sítio nenhum;
 *   4. **a escola não participa**: o pedido já tem o `escolaSlug` carimbado pela rota, e o link vai
 *      para a pessoa — não há passo nenhum em que a escola o veja ou o aprove;
 *   5. **o clique** autoriza aquele aparelho, e a vaga entra na lista de endereços da escola.
 *
 *   node experimentos/provar-o-pedido-que-vira-link.js
 */

const path = require('path');

const raiz = path.resolve(__dirname, '..');
const contato = require(path.join(raiz, 'motor/nucleo/contato.js'));
const contatoDoSite = require(path.join(raiz, 'motor/servidor/contato-do-site.js'));
const painel = require(path.join(raiz, 'motor/servidor/painel-html.js'));
const raizMod = require(path.join(raiz, 'motor/servidor/raiz.js'));
const producao = require(path.join(raiz, 'motor/servidor/producao.js'));
const acessos = require(path.join(raiz, 'motor/servidor/acessos.js'));

let ok = 0;
const ko = [];
function provar(titulo, condicao, dado) {
  if (condicao) { ok += 1; console.log('  ok    ' + titulo); return; }
  ko.push(titulo + (dado === undefined ? '' : '  → ' + JSON.stringify(dado)));
  console.log('  FALHA ' + titulo + (dado === undefined ? '' : '  → ' + JSON.stringify(dado)));
}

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

/* O HOST DO PAINEL É O DA PROPRIETÁRIA: `ehPaginaPublica` recusa tudo o que não é ele nem um
 * `*.workers.dev` — e um host inventado cairia na página pública, onde estas rotas respondem 404
 * de propósito. Um `danca.exemplo.com` na bancada media a parede, não a rota. */
const BASE_RAIZ = 'https://danca.padd.com.br';
/* O PAINEL É FECHADO COM A SENHA DA RAIZ — a mesma `Basic` que ela usa no navegador. Sem ela a
 * resposta é 401 antes de a rota existir, e a prova mediria a parede. */
const SENHA_RAIZ = 'senha-da-prova';
const CABECALHO = { Authorization: 'Basic ' + Buffer.from('tmenegaz:' + SENHA_RAIZ).toString('base64') };
const BASE_ESCOLA = 'https://breu.exemplo.com';
const DESTINO = { nome: 'Ana Souza', email: 'ana@exemplo.com', telefone: '(53) 98888-7777' };
/* O CPF DA ALUNA — sintético, e passa o dígito verificador. A âncora do link (10/12/2026): sem ela o
 * aparelho abria e não se sabia de que relatório. */
const CPF = '111.444.777-35';
const T0 = '2026-12-10T12:00:00.000Z';

/** O pedido, como a janela do «Fale conosco» o manda hoje. */
const PEDIDO = {
  nome: 'Direção do Breu', escola: 'Breu', email: 'direcao@breu.test', telefone: '53999990000',
  tipo: 'mais-um-aparelho', onde: '', oQue: '', mensagem: '',
  destinoNome: DESTINO.nome, destinoEmail: DESTINO.email, destinoTelefone: DESTINO.telefone,
  destinoCpf: CPF,
};

(async () => {
  console.log('\nA. O pedido — o contacto é o de QUEM VAI USAR, e não o de quem escreve');
  {
    const lida = contato.lerEntrada(PEDIDO);
    provar('o pedido é aceite', lida.ok === true, lida.erro);
    provar('…e guarda o destino, separado de quem escreveu',
      lida.entrada.destino && lida.entrada.destino.email === DESTINO.email
      && lida.entrada.email === PEDIDO.email,
      { destino: lida.entrada.destino, quemEscreveu: lida.entrada.email });
    /* O TELEFONE GUARDA-SE COMO A PESSOA O ESCREVEU — `normalizarTelefone` VALIDA os dígitos e não
     * reformata (a forma legível é a que ela quer ver na linha do painel). Quem converte para o
     * formato do `wa.me` é o `numeroDoWhatsapp`, e é isso que se mede na secção D. */
    provar('…e o telefone do destino é aceite e guardado como foi escrito',
      String(lida.entrada.destino.telefone || '').replace(/\D/g, '').length >= 10
      && lida.entrada.destino.telefone === DESTINO.telefone, lida.entrada.destino.telefone);
    provar('…e o pedido de um aparelho continua a não pedir texto',
      lida.entrada.mensagem === '', lida.entrada.mensagem);
  }

  console.log('\nB. O elo da escola — o pedido nasce com o `escolaSlug` carimbado pela ROTA');
  {
    /* A ESCOLA NÃO PARTICIPA DO LINK, e para isso o pedido tem de saber de que escola é sem
     * ninguém o escrever: o carimbo vem de `env.ESCOLA_SLUG`, na rota, como já acontece desde
     * 10/12. Sem ele a raiz não tem onde gravar o acesso — e a asserção negativa está na secção E. */
    const kv = criarKv();
    await contatoDoSite.responderContato(new Request(BASE_ESCOLA + '/api/contato', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(PEDIDO),
    }), { PADD_KV: kv, ESCOLA_SLUG: 'breu' }, { enviar: async () => ({ enviado: true }) });

    const lista = contato.lerLista(kv.mapa.get(contato.CHAVE));
    provar('o pedido foi gravado', lista.length === 1, lista.length);
    provar('…com a escola carimbada pela rota', lista[0].escolaSlug === 'breu', lista[0].escolaSlug);
    provar('…e com o destino intacto', lista[0].destino && lista[0].destino.email === DESTINO.email,
      lista[0].destino);
  }

  console.log('\nC. O painel — «para quem é», e o botão só onde ele serve');
  {
    const comDestino = {
      quando: '2026-12-10T11:00:00.000Z', nome: 'Direção', escola: 'Breu', escolaSlug: 'breu',
      email: 'direcao@breu.test', telefone: '53999990000', tipo: 'mais-um-aparelho', estado: 'aberto',
      lido: false, destino: DESTINO, mensagem: '',
    };
    const h = painel.paginaDosContatos({ contatos: [comDestino] });
    provar('o painel diz PARA QUEM é o link', /para <strong>Ana Souza<\/strong>/.test(h), null);
    provar('…e mostra o e-mail do destino', h.indexOf(DESTINO.email) !== -1, null);
    provar('…e oferece o botão de gerar o link',
      new RegExp('data-acesso="' + comDestino.quando + '"').test(h), null);

    /* SEM O CONTACTO DO DESTINO, O BOTÃO NÃO EXISTE — e diz porquê. Um botão que só sabe falhar é
     * pior do que a ausência dele. */
    const semDestino = Object.assign({}, comDestino, { destino: null });
    const h2 = painel.paginaDosContatos({ contatos: [semDestino] });
    provar('…e sem o contacto do destino não há botão — há um aviso',
      !/data-acesso=/.test(h2) && /sem contacto/.test(h2), null);

    /* E NOS OUTROS TIPOS TAMBÉM NÃO: um link de acesso gerado a partir de um «erro no cadastro»
     * seria um e-mail a alguém que nunca pediu para entrar. */
    const outroTipo = Object.assign({}, comDestino, { tipo: 'erro-no-cadastro', destino: null });
    const h3 = painel.paginaDosContatos({ contatos: [outroTipo] });
    provar('…e num pedido que não é de aparelho também não', !/data-acesso=/.test(h3), null);

    /* JÁ GERADO: o link não se volta a mostrar, e o painel di-lo. */
    const jaGerado = Object.assign({}, comDestino, { acesso: { id: 'acesso-x', em: '2026-12-10T12:00:00.000Z' } });
    const h4 = painel.paginaDosContatos({ contatos: [jaGerado] });
    provar('…e o que já gerou um link diz «link gerado», e oferece outro',
      /link gerado/.test(h4) && /Gerar outro link/.test(h4), null);
  }

  console.log('\nD. O link gerado na RAIZ — e o token não fica guardado');
  {
    const kv = criarKv();
    /* A ALUNA EXISTE NA ESCOLA (10/12/2026): o CPF do pedido é resolvido contra a lista dela. */
    await kv.put('bastidores/breu/alunas', JSON.stringify([
      { id: 'vava', apelido: 'Vavá', cpf: '11144477735', criadaEm: T0, pessoaId: 'vava' },
    ]));
    await contatoDoSite.responderContato(new Request(BASE_ESCOLA + '/api/contato', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(PEDIDO),
    }), { PADD_KV: kv, ESCOLA_SLUG: 'breu' }, { enviar: async () => ({ enviado: true }) });
    const quando = contato.lerLista(kv.mapa.get(contato.CHAVE))[0].quando;

    /* A RAIZ, NA PRODUÇÃO: `baseDasEscolas` devolve `null`, e o endereço da escola vem do
     * `dominio.hostname` — `https://breu.padd.com.br/`. É o regime em que a escola tem host
     * próprio, e o link tem de o usar. */
    const env = {
      PADD_KV: kv, AMBIENTE: 'prod', SENHA_RAIZ: SENHA_RAIZ,
      /* Sem chave do Resend: o e-mail NÃO sai, e é isso que se mede a seguir — uma rota que dissesse
       * «enviado» sem chave seria o defeito que a coluna «Aviso» existe para impedir. */
      RESEND_API_KEY: '',
    };
    const r = await raizMod.fetch(new Request(BASE_RAIZ + '/api/contatos/acesso', {
      method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, CABECALHO),
      body: JSON.stringify({ quando }),
    }), env);
    const d = await r.json().catch(() => ({}));
    provar('a rota da raiz gera o link (201)', r.status === 201 && d.ok === true, { status: r.status, d });
    provar('…e o link é o da ESCOLA, no host dela',
      String(d.link || '').indexOf('https://breu.padd.com.br/acesso/') === 0, d.link);
    provar('…e acaba no token', /\/acesso\/[0-9a-f]{32}$/.test(String(d.link || '')), d.link);
    provar('…e vem o endereço do WhatsApp com a mensagem pronta',
      String(d.whatsapp || '').indexOf('https://wa.me/5553988887777?text=') === 0, d.whatsapp);
    provar('…e a mensagem do WhatsApp leva o link',
      decodeURIComponent(String(d.whatsapp || '')).indexOf(d.link) !== -1, null);
    provar('…e diz que o e-mail NÃO saiu, em vez de fingir que sim',
      d.email && d.email.enviado === false, d.email);
    /* O CÓDIGO (10/12/2026) — sai UMA vez, ao lado do link, e não fica guardado. É a segunda metade
     * do que ela manda: sem ele a página pede um número que ninguém tem. */
    provar('…e o código de seis dígitos vem na resposta, uma vez',
      /^[0-9]{6}$/.test(String(d.codigo || '')), d.codigo);
    provar('…e não fica guardado em claro no KV',
      String(d.codigo || '') && ![...kv.mapa.values()].join('\n').includes('"' + d.codigo + '"'), null);
    provar('…e a resposta diz de que ALUNA é o link', d.aluna && d.aluna.apelido === 'Vavá', d.aluna);

    /* O TOKEN NÃO FICA NO KV — nem no registo do acesso (que guarda o hash), nem no pedido. */
    const token = String(d.link || '').split('/acesso/')[1];
    const tudo = [...kv.mapa.values()].join('\n');
    provar('o token NÃO aparece em sítio nenhum do que foi gravado',
      token && tudo.indexOf(token) === -1, null);
    provar('…e o pedido ficou marcado com o acesso que gerou',
      /"acesso":\{[" ]*"id"/.test(kv.mapa.get(contato.CHAVE) || ''), null);

    /* O MESMO PEDIDO NÃO GERA DOIS LINKS SEM QUERER: a rota aceita, mas o painel é que decide —
     * e é a marca no pedido que o diz. O que se mede aqui é que o segundo clique TAMBÉM funciona
     * (ela pode querer outro), e que cada um nasce com o seu token. */
    const r2 = await raizMod.fetch(new Request(BASE_RAIZ + '/api/contatos/acesso', {
      method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, CABECALHO),
      body: JSON.stringify({ quando }),
    }), env);
    const d2 = await r2.json().catch(() => ({}));
    provar('um segundo link nasce com outro token', d2.ok && d2.link !== d.link, null);

    console.log('\nD2. O clique — e a vaga na lista de endereços da escola');
    const clique = await producao.fetch(new Request(BASE_ESCOLA + '/acesso/' + token, {
      headers: { 'CF-Connecting-IP': '203.0.113.99' },
    }), { ESCOLA_SLUG: 'breu', PADD_KV: kv, ESCOLA_HABILITADA: 'nao' });
    const h = await clique.text();
    provar('o link abre, e a escola pode estar desligada', clique.status === 200, clique.status);
    /* O PRIMEIRO CLIQUE PEDE O CÓDIGO — a página mudou a 10/12, e a asserção mudou com ela. */
    provar('…e pede o código, e diz de quem é o relatório',
      /<input id="codigo"/.test(h) && /Vavá/.test(h), null);
    const comCodigo = await producao.fetch(new Request(BASE_ESCOLA + '/acesso/' + token, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'CF-Connecting-IP': '203.0.113.99' },
      body: 'codigo=' + d.codigo,
    }), { ESCOLA_SLUG: 'breu', PADD_KV: kv, ESCOLA_HABILITADA: 'nao' });
    const h2 = await comCodigo.text();
    /* A PÁGINA QUE ABRE É A DO ALUNO (11/12/2026) — até hoje dizia «autorizado» e mais nada. A
     * asserção mudou com o produto: o que se mede é que a porta abriu, e que o que está lá dentro é
     * o relatório dela, e não uma promessa. */
    provar('…e com o código certo o aparelho entra, e o que abre é a página dela',
      comCodigo.status === 200 && /id="aba-trabalhei"/.test(h2), comCodigo.status);
    const ips = await acessos.lerIps(kv, 'breu');
    provar('…e a vaga entrou na lista da escola, com o IP de quem clicou',
      ips.lista.length === 1 && ips.lista[0].rede === '203.0.113.99', ips.lista);
    provar('…e a vaga nomeia a dona Maria — quem recebeu o link, não quem escreveu',
      ips.lista[0].pessoas[0].nome === DESTINO.nome, ips.lista[0].pessoas);

    /* O SEGUNDO CLIQUE NUM APARELHO NOVO PEDE O CÓDIGO OUTRA VEZ — e NÃO diz «já foi usado». É a
     * mudança de 10/12: o link deixou de ser de uso único, e o que o fecha é o código, não o
     * primeiro clique. A asserção antiga media o desenho antigo. */
    const segunda = await producao.fetch(new Request(BASE_ESCOLA + '/acesso/' + token), {
      ESCOLA_SLUG: 'breu', PADD_KV: kv,
    });
    const hSegunda = await segunda.text();
    provar('o segundo clique, noutro aparelho, pede o código outra vez — e não diz «já foi usado»',
      segunda.status === 200 && /<input id="codigo"/.test(hSegunda) && !/já foi usado/i.test(hSegunda),
      segunda.status);
  }

  console.log('\nE. As recusas — cada uma por uma razão diferente');
  {
    const kv = criarKv();
    const env = { PADD_KV: kv, AMBIENTE: 'prod', SENHA_RAIZ: SENHA_RAIZ };

    const pedir = (quando) => raizMod.fetch(new Request(BASE_RAIZ + '/api/contatos/acesso', {
      method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, CABECALHO),
      body: JSON.stringify({ quando }),
    }), env).then(async (r) => ({ status: r.status, corpo: await r.json().catch(() => ({})) }));

    provar('um pedido que não existe é recusado', (await pedir('nao-existe')).status === 409, null);

    /* O PEDIDO DA PÁGINA PÚBLICA NÃO TEM ESCOLA, e não há onde gravar o acesso — a recusa di-lo. */
    /* A ENTRADA DA PÁGINA PÚBLICA — um pedido de aparelho COM destino e SEM escola. É o caso real:
     * a página pública não sabe de que escola é, e o `escolaSlug` nasce `null`. Sem escola não há
     * onde gravar o acesso, e a recusa tem de o dizer em vez de falhar por outra razão. */
    const semEscola = contato.lerEntrada(PEDIDO);
    const lista = [Object.assign({}, semEscola.entrada, { escolaSlug: null })];
    await kv.put(contato.CHAVE, JSON.stringify(lista));
    const r1 = await pedir(lista[0].quando);
    provar('…e um pedido sem escola é recusado com a razão', r1.status === 409
      && /de que escola/.test(r1.corpo.erro || ''), r1.corpo);

    /* SEM O E-MAIL DO DESTINO, NÃO HÁ PARA ONDE MANDAR. */
    const lista2 = [Object.assign({}, lista[0], { escolaSlug: 'breu', tipo: 'mais-um-aparelho', destino: null })];
    await kv.put(contato.CHAVE, JSON.stringify(lista2));
    const r2 = await pedir(lista2[0].quando);
    provar('…e um pedido sem o contacto do destino também', r2.status === 409
      && /e-mail de quem vai usar/.test(r2.corpo.erro || ''), r2.corpo);

    /* E UM PEDIDO QUE NÃO É DE APARELHO NÃO GERA LINK — a guarda do servidor, e não só a da tela. */
    const lista3 = [Object.assign({}, lista[0], { escolaSlug: 'breu', tipo: 'erro-no-cadastro' })];
    await kv.put(contato.CHAVE, JSON.stringify(lista3));
    const r3 = await pedir(lista3[0].quando);
    provar('…e um pedido de outro tipo não gera link nenhum', r3.status === 409
      && /não é de liberação/.test(r3.corpo.erro || ''), r3.corpo);
  }

  console.log('\nF. No shard o link leva o caminho da escola');
  {
    /* A LEAF, e é o regime em que a escola NÃO tem host próprio: `baseDasEscolas` devolve o shard, e
     * o endereço da escola é `…/<escola>/`. Um link sem esse segmento daria 404 a quem o recebesse —
     * e é a família de defeito que esta casa já pagou quatro vezes. */
    const kv = criarKv();
    /* A ALUNA EXISTE NA ESCOLA (10/12/2026): o CPF do pedido é resolvido contra a lista dela. */
    await kv.put('bastidores/breu/alunas', JSON.stringify([
      { id: 'vava', apelido: 'Vavá', cpf: '11144477735', criadaEm: T0, pessoaId: 'vava' },
    ]));
    await contatoDoSite.responderContato(new Request(BASE_ESCOLA + '/api/contato', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(PEDIDO),
    }), { PADD_KV: kv, ESCOLA_SLUG: 'breu' }, { enviar: async () => ({ enviado: true }) });
    const quando = contato.lerLista(kv.mapa.get(contato.CHAVE))[0].quando;

    const env = {
      PADD_KV: kv, AMBIENTE: 'leaf', HOST_SHARD: 'lastro-teste.lastro-leaf.workers.dev',
      RESEND_API_KEY: '', SENHA_RAIZ: SENHA_RAIZ,
    };
    const r = await raizMod.fetch(new Request(BASE_RAIZ + '/api/contatos/acesso', {
      method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, CABECALHO),
      body: JSON.stringify({ quando }),
    }), env);
    const d = await r.json().catch(() => ({}));
    provar('na leaf o link é o do shard, com o segmento da escola',
      String(d.link || '').indexOf('https://lastro-teste.lastro-leaf.workers.dev/breu/acesso/') === 0,
      d.link);

    /* E O ENDEREÇO DO LINK ABRE DE FACTO NESSE REGIME — medido na ponte da escola, com o prefixo
     * que o shard usa. É a prova de que o link que ela manda é o link que funciona. */
    const token = String(d.link || '').split('/acesso/')[1];
    const kvShard = criarKv();
    await kvShard.put('escolas/por-host', JSON.stringify({ 'outra.exemplo': 'breu' }));
    /* O REGISTO TEM DE ESTAR NO KV DO SHARD — é o mesmo KV, mas a ponte da escola precisa do mapa
     * para resolver a escola pelo caminho. Reaproveita-se o registo criado acima. */
    await kvShard.put(acessos.chaveDosAcessos('breu'), kv.mapa.get(acessos.chaveDosAcessos('breu')));
    const aberto = await producao.fetch(
      new Request('https://lastro-teste.lastro-leaf.workers.dev/breu/acesso/' + token, {
        headers: { 'CF-Connecting-IP': '198.51.100.5' },
      }),
      { ESCOLA_SLUG: '', ESCOLA_POR_CAMINHO: 'sim', PADD_KV: kvShard });
    /* O PRIMEIRO CLIQUE NO SHARD PEDE O CÓDIGO (10/12) — e é isso que se mede: o endereço está
     * certo (200 e não 404), e a página é a do link, não a de configuração. */
    const hAberto = await aberto.text();
    provar('…e o endereço que ela manda é o que abre (200 no shard, e é a página do link)',
      aberto.status === 200 && /<input id="codigo"/.test(hAberto), aberto.status);
  }

  if (ko.length) {
    console.log('\nFALHAS (' + ko.length + '):\n');
    ko.forEach((f, i) => console.log('  ' + (i + 1) + '. ' + f + '\n'));
    console.log('O pedido que vira link reprovou: ' + ok + ' passaram, ' + ko.length + ' falharam.\n');
    process.exit(1);
  }
  console.log('\nO pedido que vira link: ' + ok + ' de ' + ok + ' asserções.\n');
})();

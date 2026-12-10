#!/usr/bin/env node
'use strict';

/*
 * provar-o-canal-de-chamados.js — a fase 2 da L17 (09/12/2026): o botão, a rota e a chave.
 *
 * PORQUE ESTA PROVA EXISTE. As regras já estavam provadas (57 asserções), e uma regra provada que
 * não está ligada não governa nada — foi ela que o perguntou. Esta prova mede a LIGAÇÃO, e há cinco
 * formas de ela falhar em silêncio:
 *
 *   1. **o botão existe e não navega** — ou navega para um 404, que é a mesma coisa com um passo a
 *      mais;
 *   2. **a rota grava, e a página não abre** — o formulário nunca é visto, e o chamado nunca existe;
 *   3. **qualquer pessoa abre um chamado** — a fila da administração enche-se de ruído que ninguém
 *      pediu, e o canal perde a autoridade no primeiro dia;
 *   4. **um chamado de uma escola aparece na outra** — a chave tem o prefixo da escola, e é isso
 *      que se mede;
 *   5. **o chamado guarda o IP** — a decisão de 09/12 morre no primeiro `POST` real.
 *
 * O QUE SE MEDE:
 *
 *   A. o botão — está na linha do título, na outra ponta, e leva ao caminho do formulário;
 *   B. a página — os cinco tipos, o campo da mensagem, e a ausência do campo de imagem;
 *   C. a rota — sem bilhete devolve 401; com bilhete grava; a recusa do núcleo chega à tela;
 *   D. a chave — `padd/<escola>/chamados`, e o isolamento entre escolas;
 *   E. a privacidade — o `POST` que traz `ip` não o guarda.
 *
 *   uso: node experimentos/provar-o-canal-de-chamados.js
 */

const path = require('path');

const raiz = path.resolve(__dirname, '..');
const bastidores = require(path.join(raiz, 'motor/servidor/bastidores.js'));
const chamadosDoNucleo = require(path.join(raiz, 'motor/nucleo/chamados.js'));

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

// ------------------------------------------------------------------ o KV e o ambiente

function kvFalso(inicial) {
  const dados = Object.assign({}, inicial || {});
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
    get dados() { return dados; },
  };
}

const ASSETS = {
  async fetch() {
    return { ok: false, status: 404, json: async () => ({}), text: async () => '' };
  },
};

function ambiente(kv) {
  return {
    ESCOLA_SLUG: 'breu',
    ESCOLA_HABILITADA: 'sim',
    PADD_KV: kv,
    ASSETS,
    SENHA_ADMIN: 'senha-da-direcao',
    SENHA_PROFESSOR: '2805',
    PROFESSOR_SLUG: 'demi-plie',
    PROFESSOR_NOME: 'Demi Plié',
    SENHA_CRIPTO: 'chave-de-cifra-de-teste',
  };
}

function pedido(caminho, opcoes) {
  return new bastidoresFetch(caminho, opcoes);
}
/* O host tem de bater com o `ESCOLA_SLUG` — a ponte confere a identidade do Worker, e um host
 * inventado devolveria a página de «Configuração incorreta» sem chegar à rota. */
const base = 'https://breu.exemplo.com';
function bastidoresFetch(caminho, opcoes) {
  const o = Object.assign({}, opcoes);
  return new Request(base + caminho, o);
}

async function chamar(req, env) {
  const r = await bastidores.fetch(req, env);
  if (!r) throw new Error('os Bastidores não trataram ' + req.url);
  return r;
}

async function texto(r) { return r.text(); }

/* LER A LISTA SEM DERRUBAR A PROVA (09/12/2026). Um `JSON.parse(undefined)` lança, e uma prova
 * que rebenta não diz QUAL asserção falhou — quem a lê fica sem saber o que corrigir. Com esta,
 * a chave que falta volta como lista vazia e a asserção ao lado falha com o nome dela. */
function listaDe(kv, chave) {
  const bruto = kv.dados[chave];
  if (typeof bruto !== 'string') return [];
  try { return JSON.parse(bruto) || []; } catch (erro) { return []; }
}

// ------------------------------------------------------------------ A: a página do Estúdio

(async () => {
  const KV = kvFalso();
  const env = ambiente(KV);

  {
    const r = await chamar(pedido('/bastidores/estudio'), env);
    igual(r.status, 200, 'A1 · o Estúdio responde 200');
    const h = await texto(r);

    verdade(/id="abrir-chamado"/.test(h), 'A2 · o botão «Abrir chamado» existe na página');
    verdade(/href="\/bastidores\/estudio\/chamados\/novo"/.test(h),
      'A3 · …e leva ao CAMINHO do formulário, e não a uma gaveta', null);
    verdade(/data-origem="\/bastidores\/estudio#a-escola"/.test(h),
      'A4 · …e carrega a origem, para o chamado dizer de onde veio');

    /* NA MESMA LINHA DO TÍTULO, E NA OUTRA PONTA. Mede-se a marcação: o `<a>` é filho do
     * `<h2 class="secao-titulo">` que contém «A escola», e vem depois do nome. */
    const m = /<h2 class="secao-titulo"><span class="secao-nome">A escola<\/span><a[^>]*id="abrir-chamado"/.exec(h);
    verdade(Boolean(m), 'A5 · o botão está DENTRO da linha do título «A escola», e depois do nome');
    verdade(/\.secao-titulo>\.acao\{margin-left:auto/.test(h),
      'A6 · …e o estilo empurra-o para a extremidade oposta');
  }

  // ---------------------------------------------------------------- B: a página do formulário

  {
    const r = await chamar(pedido('/bastidores/estudio/chamados/novo'), env);
    igual(r.status, 200, 'B1 · a página do formulário responde 200 e não 404');
    const h = await texto(r);

    for (const t of chamadosDoNucleo.TIPOS) {
      verdade(h.indexOf('id="tipo-' + t.id + '"') !== -1,
        'B2 · o tipo «' + t.id + '» está na página, como opção');
      verdade(h.indexOf(t.rotulo) !== -1, 'B3 · …e com o rótulo que a escola lê: «' + t.rotulo + '»');
    }
    verdade(/id="chamado-mensagem"/.test(h), 'B4 · há o campo da mensagem');
    verdade(h.indexOf('maxlength="' + chamadosDoNucleo.MAXIMO_DA_MENSAGEM + '"') !== -1,
      'B6 · …e ele tem o tecto do núcleo, e não um número solto');
    verdade(/id="chamado-pagina"/.test(h), 'B7 · há o campo escondido da origem');

    /* A IMAGEM NÃO ENTRA — e a página diz onde ela vai. */
    verdade(!/type="file"/.test(h), 'B8 · NÃO há campo de ficheiro — o sistema não recebe imagens');
    verdade(!/<input[^>]*accept="image/.test(h), 'B9 · …e nenhum campo a fingir que aceita imagens');
    verdade(/por e-mail ou por WhatsApp/i.test(h) || /por esses canais/i.test(h),
      'B10 · …e a página DIZ onde a imagem vai, em vez de a prometer aqui');

    /* O VOLTAR LEVA AO SÍTIO DE ONDE SE VEIO, e não ao topo do Estúdio. */
    verdade(/href="\/bastidores\/estudio#a-escola"/.test(h), 'B11 · o «voltar» leva à secção «A escola»');

    /* O SCRIPT NÃO PEDE NADA PARA DESENHAR O FORMULÁRIO: um `fetch` a mais seria o formulário a
     * abrir vazio numa rede lenta. O único `fetch` é o do envio. */
    const script = (h.match(/<script>([\s\S]*?)<\/script>/g) || []).join('\n');
    const quantos = (script.match(/fetch\(/g) || []).length;
    igual(quantos, 1, 'B12 · a página faz UM só `fetch` — o do envio — e desenha-se sem rede');
  }

  // ---------------------------------------------------------------- C: a rota

  {
    /* SEM BILHETE NÃO HÁ CHAMADO. É a metade que impede a fila de encher de ruído. */
    const semNada = await chamar(new Request(base + '/api/bastidores/chamados', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tipo: 'falha', mensagem: 'A lista das alunas não abriu hoje.' }),
    }), env);
    igual(semNada.status, 401, 'C1 · sem bilhete e sem senha, a rota recusa com 401');

    /* O BILHETE DA DIREÇÃO — o caminho normal do Estúdio. */
    const entrada = await chamar(new Request(base + '/api/bastidores/validar-producao', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senha: 'senha-da-direcao' }),
    }), env);
    const bilhete = (await entrada.json()).token;
    verdade(Boolean(bilhete), 'C2 · o Estúdio emite o bilhete (a prova tem de o ter certo)');

    const bom = await chamar(new Request(base + '/api/bastidores/chamados', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-lastro-token': bilhete },
      body: JSON.stringify({ tipo: 'falha', mensagem: 'A lista das alunas não abriu hoje de manhã.', pagina: '/bastidores/estudio#alunas' }),
    }), env);
    igual(bom.status, 200, 'C3 · com bilhete, o chamado é aceite');
    const corpo = await bom.json();
    verdade(corpo.ok === true && corpo.chamado && corpo.chamado.id,
      'C4 · …e a resposta traz o chamado com o seu número', corpo);
    igual(corpo.chamado.escola, 'breu', 'C5 · o chamado sabe de que escola é');

    /* A RECUSA DO NÚCLEO CHEGA À TELA COM A FRASE DELE. Sem tipo, a frase nomeia os que existem. */
    const semTipo = await chamar(new Request(base + '/api/bastidores/chamados', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-lastro-token': bilhete },
      body: JSON.stringify({ mensagem: 'Uma mensagem suficientemente longa para passar.' }),
    }), env);
    igual(semTipo.status, 400, 'C6 · sem tipo, a rota responde 400');
    const corpoSemTipo = await semTipo.json();
    verdade(/escolha o tipo/.test(corpoSemTipo.erro), 'C7 · …e a frase é a do núcleo', corpoSemTipo.erro);
    verdade(Array.isArray(corpoSemTipo.erros) && corpoSemTipo.erros.length,
      'C8 · …e os erros por campo também viajam, para a tela os poder marcar');

    /* A CHAVE, e o que foi gravado. */
    verdade(typeof KV.dados['padd/breu/chamados'] === 'string',
      'C9 · o chamado foi escrito em `padd/breu/chamados`');
    const lista = listaDe(KV, 'padd/breu/chamados');
    igual(lista.length, 1, 'C10 · e a lista tem o chamado que acabou de entrar');
    const primeiro = lista[0] || {};
    igual(primeiro.pagina, '/bastidores/estudio#alunas', 'C11 · …com a página de onde veio');
    igual(primeiro.estado, 'aberto', 'C12 · …e no estado «aberto»');
  }

  // ---------------------------------------------------------------- D: o isolamento entre escolas

  {
    /* A MESMA ROTA, OUTRA ESCOLA. A chave tem o prefixo, portanto o chamado da `viva` não pode
     * cair na lista da `breu` — e é isso que se mede, com um segundo ambiente. */
    const kvViva = kvFalso();
    const envViva = Object.assign({}, ambiente(kvViva), { ESCOLA_SLUG: 'viva' });
    const entrada = await chamar(new Request('https://viva.exemplo.com/api/bastidores/validar-producao', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senha: 'senha-da-direcao' }),
    }), envViva);
    const bilheteViva = (await entrada.json()).token;

    const r = await chamar(new Request('https://viva.exemplo.com/api/bastidores/chamados', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-lastro-token': bilheteViva },
      body: JSON.stringify({ tipo: 'duvida', mensagem: 'Como é que se cria uma turma nova?' }),
    }), envViva);
    igual(r.status, 200, 'D1 · a outra escola também abre chamados');

    verdade(typeof kvViva.dados['padd/viva/chamados'] === 'string',
      'D2 · o chamado dela vive em `padd/viva/chamados`');
    verdade(kvViva.dados['padd/breu/chamados'] === undefined,
      'D3 · …e NADA foi escrito na chave da breu');

    const daBreu = listaDe(KV, 'padd/breu/chamados');
    igual(daBreu.length, 1, 'D4 · e a lista da breu continua com um só chamado — o dela');
    verdade(daBreu.every((c) => c.escola === 'breu'), 'D5 · …e todos os dela dizem «breu»');
  }

  // ---------------------------------------------------------------- E: a privacidade na rota

  {
    const entrada = await chamar(new Request(base + '/api/bastidores/validar-producao', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senha: 'senha-da-direcao' }),
    }), env);
    const bilhete = (await entrada.json()).token;

    /* UM POST QUE TRAZ TUDO O QUE A PRIMEIRA VERSÃO DO PLANO QUERIA GUARDAR. A rota aceita-o — não
     * se recusa um pedido por trazer campos a mais — e o registo fica LIMPO. */
    await chamar(new Request(base + '/api/bastidores/chamados', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-lastro-token': bilhete },
      body: JSON.stringify({
        tipo: 'mais-um-aparelho',
        mensagem: 'A professora nova precisa de entrar do telemóvel dela.',
        ip: '189.45.12.7', rede: { asn: 28573, colo: 'GRU' }, asn: 28573, ua: 'Mozilla/5.0',
        nome: 'Fulana', email: 'fulana@exemplo.com', telefone: '+55 54 99999-0000',
      }),
    }), env);

    const lista = listaDe(KV, 'padd/breu/chamados');
    const ultimo = lista[lista.length - 1] || {};
    const t = JSON.stringify(ultimo);
    for (const proibido of ['189.45.12.7', '28573', 'GRU', 'Mozilla', 'fulana@exemplo.com', '99999-0000', 'Fulana']) {
      verdade(t.indexOf(proibido) === -1,
        'E1 · a rota NÃO guarda «' + proibido + '» no chamado', t);
    }
    igual(Object.keys(ultimo).sort(),
      ['atualizadoEm', 'criadoEm', 'escola', 'estado', 'historico', 'id', 'mensagem', 'pagina', 'tipo'],
      'E2 · e os campos continuam a ser os nove do núcleo — a rota não acrescenta nenhum');
  }

  // ---------------------------------------------------------------- veredicto

  if (falhas.length) {
    console.log('\nFALHAS (' + falhas.length + '):\n');
    falhas.forEach((f, i) => console.log('  ' + (i + 1) + '. ' + f + '\n'));
    console.log('O canal de chamados reprovou: ' + passou + ' passaram, ' + falhas.length + ' falharam.\n');
    process.exit(1);
  }
  console.log('\nO canal de chamados: ' + passou + ' de ' + passou + ' asserções.\n');
  console.log('  A. o botão — na linha do título, na outra ponta, e leva ao caminho do formulário');
  console.log('  B. a página — os cinco tipos, a mensagem, e NENHUM campo de imagem');
  console.log('  C. a rota — 401 sem bilhete, 200 com ele, e a recusa do núcleo chega à tela');
  console.log('  D. a chave — `padd/<escola>/chamados`, com o isolamento entre escolas');
  console.log('  E. a privacidade — o POST que traz IP não o guarda\n');
})();

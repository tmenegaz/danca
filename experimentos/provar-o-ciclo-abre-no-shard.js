#!/usr/bin/env node
'use strict';

/*
 * provar-o-ciclo-abre-no-shard.js — o «Abrir» do lançamento acha o ficheiro de dados onde ele
 * está publicado (11/12/2026).
 *
 * O DEFEITO, medido no ar. No shard `lastro-teste` a árvore publicada é
 * `publicacao/<escola>/<turma>/` servida na raiz (`wrangler.lastro-teste.jsonc`), e a página manda
 * o caminho que ela própria usa para ler o ficheiro:
 *
 *     breu/cortina-branca-bale-classico/ciclo-01-breu-cortina-branca-bale-classico-dados.json
 *
 * **duas** pastas. A regra de 06/11/2026 aceitava **uma** — «`../x/<nome>` e `a/b/<nome>` são
 * recusados aqui», dizia o comentário, e o `a/b/<nome>` era o caminho legítimo do shard. O
 * `POST /api/dados` respondia `arquivo de dados inválido`, a página dizia «não abri …: arquivo de
 * dados inválido» e **nada** se gerava: sem os dados não há documento. A pesquisadora leu isso como
 * «a senha não funciona» e limpou cache, cookies e armazenamento — três vezes.
 *
 * A TRAVA CERTA NÃO É CONTAR AS PASTAS, e é o que esta prova fixa: o que torna `../x` perigoso é
 * poder SAIR da árvore, e um segmento que só admite `[a-z0-9-]` não tem `.`, não tem `/` e não pode
 * ser vazio. Com essa regra em cada segmento, o caminho chega ao mesmo lugar — a um subdirectório
 * legítimo da publicação — e o número de pastas deixa de ser uma pergunta de segurança.
 *
 * O QUE ESTA PROVA MEDE, e a última secção é a que impede o conserto de virar porta aberta:
 *
 *   A. O CAMINHO DO SHARD — a forma real (`<escola>/<turma>/<nome>`) é aceite, e o leitor do Worker
 *      ACHA o ficheiro nessa árvore. É a asserção que hoje falha em produção.
 *   B. AS OUTRAS FORMAS QUE EXISTEM — o nome sozinho (pacote servido na raiz) e uma pasta
 *      (`<pacote>/<nome>`, o modelo de um Worker por escola).
 *   C. O QUE CONTINUA RECUSADO — `..`, maiúsculas, segmento vazio, nome fora do alfabeto, caminho
 *      que acaba em `/`, e um caminho absurdamente fundo. A porta aberta seria pior que o defeito.
 *   D. O LEITOR NÃO INVENTA — caminho inválido dá erro declarado, e um ficheiro que não está na
 *      árvore dá «o pacote não tem», e não um «ok» silencioso com texto vazio.
 *
 *   node experimentos/provar-o-ciclo-abre-no-shard.js
 */

const fs = require('fs');
const path = require('path');
const { partesDoCaminhoDeDados } = require(path.join(__dirname, '..', 'motor/nucleo/lancamento.js'));
const { criarLeitorDeDados } = require(path.join(__dirname, '..', 'motor/servidor/ler-dados.js'));

const NOME = 'ciclo-01-breu-cortina-branca-bale-classico-dados.json';
const RAIZ = path.join(__dirname, '..');

/* A ÁRVORE É COPIADA — a mesma razão da `provar-a-api-do-shard`: outras provas correm o
 * `montar-publicacao.js` e reescrevem `publicacao/`. Lida a meio de uma reescrita, um ficheiro
 * responde 404 e a prova falha por ordem de execução, não por defeito. */
const ARVORE_PRIVADA = fs.mkdtempSync(path.join(require('os').tmpdir(), 'prova-ciclo-'));
fs.cpSync(path.join(RAIZ, 'publicacao', 'breu'), path.join(ARVORE_PRIVADA, 'breu'), { recursive: true });
process.on('exit', () => { try { fs.rmSync(ARVORE_PRIVADA, { recursive: true, force: true }); } catch (e) { /* já foi */ } });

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

/* ─── A ÁRVORE DO SHARD, como o `montar-publicacao.js` a escreve ────────────────────────────────
 * Um mapa `caminho → texto`. O leitor do Worker recebe `lerAsset` e não sabe de sistema de
 * ficheiros: é isso que permite medir a resolução sem tocar em disco nenhum. */
function arvoreDeShard(caminhoDoDado) {
  const conteudo = JSON.stringify({ ciclo: '01', escola: 'Breu', aulas: {} });
  const mapa = new Map([[caminhoDoDado, conteudo]]);
  return {
    conteudo,
    lerAsset: async (c) => (mapa.has(c) ? { corpo: new TextEncoder().encode(mapa.get(c)) } : null),
    pedidos: [],
  };
}

const leitorDe = (arvore, senhaOk) => criarLeitorDeDados({
  senhaCripto: 'chave-de-teste',
  lerAsset: async (c) => { arvore.pedidos.push(c); return arvore.lerAsset(c); },
  senhaOk: senhaOk || (async (s) => s === 'A2805'),
});

/* ═══ A. O CAMINHO DO SHARD ════════════════════════════════════════════════════════════════════ */

console.log('\nA. O caminho do shard — duas pastas, e é o caminho legítimo');

const CAMINHO_SHARD = 'breu/cortina-branca-bale-classico/' + NOME;

conferir('a forma do shard é aceite pela regra',
  partesDoCaminhoDeDados(CAMINHO_SHARD) !== null, partesDoCaminhoDeDados(CAMINHO_SHARD));
conferir('…e a pasta sai com os DOIS segmentos, que é o que o leitor usa',
  (partesDoCaminhoDeDados(CAMINHO_SHARD) || {}).pasta === 'breu/cortina-branca-bale-classico',
  (partesDoCaminhoDeDados(CAMINHO_SHARD) || {}).pasta);

(async () => {
  const arvore = arvoreDeShard(CAMINHO_SHARD);
  const r = await leitorDe(arvore)({ arquivo: CAMINHO_SHARD, senha: 'A2805' });
  conferir('o leitor ACHA o ficheiro onde o shard o publica', r.ok === true, r);
  conferir('…e devolve o texto que lá está, sem o alterar', r.texto === arvore.conteudo);
  conferir('…e procurou no caminho declarado, não no nome solto',
    arvore.pedidos[0] === CAMINHO_SHARD, arvore.pedidos);

  /* ═══ B. AS OUTRAS FORMAS QUE EXISTEM ════════════════════════════════════════════════════════ */

  console.log('\nB. As formas que a publicação também usa');

  const raiz = arvoreDeShard(NOME);
  const rRaiz = await leitorDe(raiz)({ arquivo: NOME, senha: 'A2805' });
  conferir('o nome sozinho continua a abrir (pacote servido na raiz)', rRaiz.ok === true, rRaiz);

  const CAMINHO_UMA = 'cortina-branca-bale-classico/' + NOME;
  const uma = arvoreDeShard(CAMINHO_UMA);
  const rUma = await leitorDe(uma)({ arquivo: CAMINHO_UMA, senha: 'A2805' });
  conferir('uma pasta continua a abrir (um Worker por escola)', rUma.ok === true, rUma);

  const fundo = 'a/b/' + NOME;
  conferir('duas pastas quaisquer também — o número não é a pergunta',
    (await leitorDe(arvoreDeShard(fundo))({ arquivo: fundo, senha: 'A2805' })).ok === true);

  /* ═══ C. O QUE CONTINUA RECUSADO ═════════════════════════════════════════════════════════════ */

  console.log('\nC. O que continua recusado — a porta aberta seria pior que o defeito');

  [
    ['travessia com `..`', '../x/' + NOME],
    ['travessia a meio do caminho', 'breu/../' + NOME],
    ['travessia disfarçada de pasta', 'a/./b/' + NOME],
    ['maiúscula numa pasta', 'Breu/' + NOME],
    ['segmento vazio', 'breu//' + NOME],
    ['pasta com ponto', 'a.b/' + NOME],
    ['pasta com sublinhado', 'a_b/' + NOME],
    ['caminho que acaba em barra', 'breu/cortina-branca-bale-classico/'],
    ['só barras', '///'],
    ['vazio', ''],
    ['fundo demais', 'a/b/c/d/e/' + NOME],
    ['nome que não é de dados', 'breu/cortina-branca-bale-classico/po-01.json'],
    ['nome com travessia', 'breu/dados.json'],
  ].forEach(([rotulo, entrada]) => {
    conferir(`recusa ${rotulo}`, partesDoCaminhoDeDados(entrada) === null, entrada);
  });

  conferir('e o leitor recusa-os antes de tocar no armazenamento', await (async () => {
    for (const entrada of ['../x/' + NOME, 'Breu/' + NOME, 'a/b/c/d/e/' + NOME]) {
      const arvoreProva = arvoreDeShard(CAMINHO_SHARD);
      const r2 = await leitorDe(arvoreProva)({ arquivo: entrada, senha: 'A2805' });
      if (r2.ok !== false || arvoreProva.pedidos.length !== 0) return false;
    }
    return true;
  })());

  /* ═══ C2. O PREFIXO DA ESCOLA NÃO SE APLICA OUTRA VEZ ══════════════════════════════════════
   *
   * O SEGUNDO SÍTIO DA MESMA FORMA DE ERRO, medido no ar a 11/12/2026 com a senha já aceita: o
   * leitor recebia `breu/<turma>/…-dados.json` (o caminho do SÍTIO, composto pela página) e
   * acrescentava-lhe o prefixo da escola — `breu/breu/<turma>/…`. Respondia «o pacote não tem …»
   * sobre um ficheiro que responde 200 a quem o pede pelo caminho certo.
   *
   * Esta secção mede a REGRA, e não o `cloudflare.js` (que precisa do ASSETS do Worker): com o
   * prefixo aplicado, o ficheiro não é encontrado; sem ele, é. Se alguém voltar a passar o prefixo
   * ao leitor, a primeira destas duas asserções deixa de bater com a segunda. */

  console.log('\nC2. O caminho que vem do sítio não se prefixa outra vez');

  const comPrefixoDaEscola = (c) => 'breu/' + c;
  const semPrefixo = (c) => c;

  const leitorCom = (transformar) => criarLeitorDeDados({
    senhaCripto: 'chave-de-teste',
    lerAsset: async (c) => {
      const rel = transformar(c);
      const disco = path.join(ARVORE_PRIVADA, rel);
      if (!fs.existsSync(disco)) return null;
      return { corpo: fs.readFileSync(disco) };
    },
    senhaOk: async () => true,
  });

  const caminhoDoCliente = 'breu/cortina-branca-bale-classico/'
    + 'ciclo-01-breu-cortina-branca-bale-classico-dados.json';
  const rCom = await leitorCom(comPrefixoDaEscola)({ arquivo: caminhoDoCliente, senha: '2805' });
  const rSem = await leitorCom(semPrefixo)({ arquivo: caminhoDoCliente, senha: '2805' });

  conferir('o ficheiro EXISTE no sítio, no caminho que a página manda',
    fs.existsSync(path.join(ARVORE_PRIVADA, caminhoDoCliente)));
  conferir('com o prefixo aplicado, o leitor diz «o pacote não tem» (o defeito)',
    rCom.ok === false && /o pacote não tem/.test(rCom.erro || ''), rCom.erro);
  conferir('SEM o prefixo, o leitor ACHA o ficheiro e só falha na cifra (é o certo)',
    /não consegui abrir/.test(String(rSem.erro || '')), rSem.erro);

  /* E A LIGAÇÃO DE VERDADE — o `criarLeitor` do Worker, com um ASSETS que serve a árvore. Aqui
   * mede-se o que a regra acima não vê: QUAL prefixo o Worker passa. Um prefixo errado responde
   * «o pacote não tem …» com a senha certa, e não se vê de fora. */
  const worker = require(path.join(RAIZ, 'motor/servidor/cloudflare.js'));
  conferir('o Worker expõe o `criarLeitor` que esta prova liga', typeof worker.criarLeitor === 'function');
  if (typeof worker.criarLeitor === 'function') {
    const envDoWorker = {
      ESCOLA_SLUG: 'breu', PACOTE_PARTILHADO: 'sim', SENHA_CRIPTO: 'chave-de-teste',
      SENHA_PROFESSOR: '2805',
      ASSETS: {
        async fetch(p) {
          const u = p instanceof URL ? p : new URL(p.url, 'https://assets.local');
          const disco = path.join(RAIZ, 'publicacao', u.pathname.replace(/^\/+/, ''));
          if (!fs.existsSync(disco)) return new Response('nao', { status: 404 });
          return new Response(fs.readFileSync(disco),
            { status: 200, headers: { 'content-type': 'application/octet-stream' } });
        },
      },
    };
    const peloWorker = await worker.criarLeitor(envDoWorker)({
      arquivo: caminhoDoCliente, senha: '2805',
    });
    conferir('o Worker, ligado como está, NÃO responde «o pacote não tem»',
      !/o pacote não tem/.test(String(peloWorker.erro || '')), peloWorker.erro);
    conferir('…e chega à cifra: encontrou o ficheiro',
      /não consegui abrir/.test(String(peloWorker.erro || '')), peloWorker.erro);
  }

  /* ═══ D. O LEITOR NÃO INVENTA ════════════════════════════════════════════════════════════════ */

  console.log('\nD. Quando não há nada, o leitor diz — não devolve vazio');

  const vazia = { lerAsset: async () => null, pedidos: [] };
  const rNada = await leitorDe(vazia)({ arquivo: CAMINHO_SHARD, senha: 'A2805' });
  conferir('um ficheiro que não está na árvore dá erro, e não um «ok» sem texto',
    rNada.ok === false && /o pacote não tem/.test(rNada.erro || ''), rNada);

  const caminhoInvalido = await leitorDe(arvoreDeShard(CAMINHO_SHARD))({
    arquivo: 'a/b/c/d/e/' + NOME, senha: 'A2805',
  });
  conferir('caminho inválido diz que o ARQUIVO é inválido (e não culpa a senha)',
    caminhoInvalido.ok === false
    && /arquivo de dados inválido/.test(caminhoInvalido.erro || '')
    && !/senha/i.test(caminhoInvalido.erro || ''), caminhoInvalido);

  const senhaErrada = await leitorDe(arvoreDeShard(CAMINHO_SHARD))({
    arquivo: CAMINHO_SHARD, senha: 'outra',
  });
  conferir('senha errada continua a ser senha errada, com a sua própria frase',
    senhaErrada.ok === false && /senha não reconhecida/.test(senhaErrada.erro || ''), senhaErrada);

  console.log('');
  if (falhas) {
    console.log(`FALHOU — ${falhas} de ${n} asserções.`);
    process.exit(1);
  }
  console.log(`OK — ${n} asserções.`);
})();

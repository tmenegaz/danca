#!/usr/bin/env node
'use strict';

/*
 * provar-nao-revela-a-origem.js — o que a escola descarrega não nomeia a casa
 * (04/12/2026).
 *
 * O QUE ELA DISSE, e é o medo que trouxe o assunto: «Eu vou ter que ir pro pago, não tem jeito.
 * Senão eu vou perder o meu código.» E a razão, com o ecrã à frente: «pra o de produção, que é aí
 * que vão começar a investigar, olhar, abrir no navegador, inspecionar elemento e olhar lá na rede
 * e tudo mais, enfim, achar de onde vem isso e vão caçar o repositório no GitHub.»
 *
 * O QUE SE MEDIU, e não era preciso caçar nada. A página que o navegador da escola descarrega
 * trazia o endereço do repositório em TEXTO LIMPO, em três sítios:
 *
 *   1. `motor/servidor/geracao-cliente.js` — uma constante com o endereço do workflow, servida a
 *      cada visita em `/scripts/geracao.js`;
 *   2. `motor/servidor/geracao.js` — o `run.html_url`, com dono e repositório, servido por
 *      `/api/geracao` (que é o que a aba REDE mostra);
 *   3. `porta/index.html` — a mensagem «no repositório:» com um link `blob/main/…`, depois de
 *      gravar uma anamnese.
 *
 * PORQUE É QUE ISTO É UMA PROVA E NÃO UMA CONVENÇÃO. Um repositório privado não esconde o que já
 * foi publicado: o bundle que a escola recebe é o mesmo que o beta aprovou, e o link viaja com
 * ele. E o defeito é invisível de todos os lados — a página funciona, o link abre para quem tem
 * acesso, e o nome da casa não aparece em ecrã nenhum. Só uma varredura do que SAI o apanha.
 *
 * O QUE SE MEDE AQUI, e em três sítios diferentes, porque o defeito tem três portas:
 *
 *   A. A ÁRVORE PUBLICADA — os pacotes versionados (`professores/**`), que são a fonte do que vai
 *      para `publicacao/`, e a própria `publicacao/` quando está montada. É o que o navegador
 *      descarrega em cada página.
 *   B. OS SCRIPTS EMITIDOS — o corpo literal que o Worker devolve em `/scripts/*.js`. Um
 *      comentário no ficheiro-fonte não chega ao navegador; uma constante sim, e é essa que se lê.
 *   C. A RESPOSTA DA API — o `/api/geracao`, com um GitHub falso que devolve o `html_url` de
 *      propósito. A resposta tem de o descartar.
 *
 * AS MARCAS QUE SE PROCURAM, e o porquê de cada uma:
 *
 *   · `tmenegaz` — o dono. Apanha `tmenegaz77` (os endereços `workers.dev`) e
 *     `github.com/tmenegaz/…`.
 *   · `github.com/<qualquer>/danca` — o repositório, com qualquer dono. Um dia a conta muda e o
 *     dono com ela; o nome do repositório é o que fica.
 *   · `<algo>.workers.dev` — o endereço técnico de um ambiente. A palavra solta `workers.dev`
 *     NÃO é proibida: ela aparece em comentários como nome do conceito («o endereço técnico que a
 *     Cloudflare dá»), e proibi-la seria proibir a palavra, não o endereço. O que se procura é um
 *     HOST — uma etiqueta, um ponto, `workers.dev`.
 *
 * O QUE NÃO SE PROCURA, e é deliberado: a palavra «dança» (é o produto, e aparece em cada frase),
 * «danca» em caminho de acervo (`professores/…` não a contém), e `github.com` sem repositório
 * (a licença da Open Sans cita `github.com/googlefonts/opensans`, e essa é legítima).
 *
 *   uso: node experimentos/provar-nao-revela-a-origem.js
 */

const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');

let total = 0;
let falhas = 0;
const conferir = (titulo, ok, detalhe) => {
  total += 1;
  if (!ok) falhas += 1;
  console.log(`  ${ok ? 'ok   ' : 'FALHA'} ${titulo}${detalhe === undefined ? '' : `  → ${JSON.stringify(detalhe)}`}`);
};

/* AS TRÊS MARCAS. Cada uma é uma forma de o nome da casa chegar a quem abre a página. */
const MARCAS = [
  { nome: 'o dono (tmenegaz)', re: /tmenegaz/i },
  { nome: 'o repositório (github.com/<dono>/danca)', re: /github\.com\/[^\s"'<>)]*\/danca\b/i },
  { nome: 'um endereço workers.dev', re: /[a-z0-9][a-z0-9-]*\.workers\.dev/i },
];

/** Procura as três marcas num texto. Devolve a lista do que achou, com a linha. */
function varredura(texto) {
  const achados = [];
  if (typeof texto !== 'string' || !texto) return achados;
  for (const marca of MARCAS) {
    const re = new RegExp(marca.re.source, 'gi');
    let m;
    while ((m = re.exec(texto)) !== null) {
      const ate = texto.slice(0, m.index);
      const linha = ate.split('\n').length;
      achados.push({ marca: marca.nome, achado: m[0], linha });
      if (achados.length > 40) return achados;
    }
  }
  return achados;
}

/* OS FICHEIROS QUE O NAVEGADOR DESCARREGA. Só texto: um PNG ou um `.woff2` não tem nome de
 * repositório, e lê-lo como UTF-8 daria lixo e falsos positivos. */
const DE_TEXTO = /\.(html?|js|css|json|svg|txt|webmanifest|xml|map)$/i;

function ficheirosDe(dir, acc) {
  const saida = acc || [];
  if (!fs.existsSync(dir)) return saida;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      /* A PASTA `fontes/` GUARDA OS `.woff2` — e o `OFL.txt`, que é a licença da Open Sans e cita
       * `github.com/googlefonts/opensans`. É conteúdo de terceiro, não nome da casa: a marca do
       * repositório não casa lá (o regex exige `/danca` no fim), mas o ficheiro é grande e não
       * acrescenta nada à varredura. Salta-se, e diz-se. */
      if (e.name === 'fontes') continue;
      ficheirosDe(p, saida);
    } else if (DE_TEXTO.test(e.name)) {
      saida.push(p);
    }
  }
  return saida;
}

(async () => {
  console.log('O que a escola descarrega não nomeia a casa');

  /* ------------------------------------------------------------------------------ A */
  console.log('\nA. A árvore publicada — os pacotes versionados');
  {
    const dirProf = path.join(RAIZ, 'professores');
    const pacotes = [];
    if (fs.existsSync(dirProf)) {
      for (const prof of fs.readdirSync(dirProf)) {
        const dc = path.join(dirProf, prof, 'ciclos');
        if (!fs.existsSync(dc)) continue;
        for (const e of fs.readdirSync(dc, { withFileTypes: true })) {
          if (!e.isDirectory() || !e.name.startsWith('ciclo-')) continue;
          pacotes.push(path.join(dc, e.name));
        }
      }
    }
    conferir('há pacotes para varrer (a prova não passa por vacuidade)',
      pacotes.length > 0, pacotes.length);
    let lidos = 0;
    for (const p of pacotes) {
      const rel = path.relative(RAIZ, p);
      const achados = [];
      for (const f of ficheirosDe(p)) {
        lidos += 1;
        for (const a of varredura(fs.readFileSync(f, 'utf8'))) {
          achados.push(Object.assign({ ficheiro: path.relative(RAIZ, f) }, a));
        }
      }
      conferir(`o pacote ${rel} não nomeia a casa`, achados.length === 0, achados.slice(0, 5));
    }
    conferir('…e a varredura leu ficheiros a sério', lidos > 20, lidos);
  }

  /* A PORTA COMPARTILHADA, e esta é a varredura que chega mais cedo. `porta/` é a FONTE do
   * `plano-observacao/` de todos os pacotes (o `gerar-ciclo.sh` e o `criar-escola.sh` copiam-na
   * inteira e injetam a barra). É o mesmo defeito de que os três pacotes sofreram a 04/12/2026:
   * o link `blob/main/` morava aqui e viajava para todos eles. Medir aqui é medir antes de o
   * pacote nascer — quem editar a porta e esquecer o resto reprova nesta linha, e não três
   * pacotes depois. */
  {
    const porta = path.join(RAIZ, 'porta');
    const achados = [];
    for (const f of ficheirosDe(porta)) {
      for (const a of varredura(fs.readFileSync(f, 'utf8'))) {
        achados.push(Object.assign({ ficheiro: path.relative(RAIZ, f) }, a));
      }
    }
    conferir('a porta compartilhada (`porta/`) não nomeia a casa', achados.length === 0,
      achados.slice(0, 5));
  }

  /* A ÁRVORE MONTADA, quando existe. É o que o Worker serve de facto (`assets.directory`), e por
   * isso é o sítio mais próximo do defeito. Não é versionada (P-04), e por isso pode não estar. */
  {
    const pub = path.join(RAIZ, 'publicacao');
    if (!fs.existsSync(pub)) {
      console.log('  NÃO EXECUTADO  `publicacao/` não está montada (rode `tools/montar-publicacao.js <escola>`)');
    } else {
      const achados = [];
      let lidos = 0;
      for (const f of ficheirosDe(pub)) {
        lidos += 1;
        for (const a of varredura(fs.readFileSync(f, 'utf8'))) {
          achados.push(Object.assign({ ficheiro: path.relative(RAIZ, f) }, a));
        }
      }
      conferir('a árvore montada em `publicacao/` não nomeia a casa', achados.length === 0,
        achados.slice(0, 5));
      conferir('…e ela foi lida a sério', lidos > 5, lidos);
    }
  }

  /* ------------------------------------------------------------------------------ B */
  console.log('\nB. O que o Worker devolve em `/scripts/*.js`');
  {
    /* O CORPO LITERAL, e não o ficheiro: um comentário no módulo não chega ao navegador, mas o
     * `SCRIPT` é o que o Worker devolve com `text/javascript`. É a diferença entre ler a fonte e
     * ler o que sai — e é a segunda que a escola recebe. */
    const modulos = ['geracao-cliente.js', 'teste-cliente.js'];
    for (const nome of modulos) {
      const m = require(path.join(RAIZ, 'motor/servidor', nome));
      conferir(`${nome} exporta um SCRIPT`, typeof m.SCRIPT === 'string' && m.SCRIPT.length > 100,
        m.SCRIPT && m.SCRIPT.length);
      const achados = varredura(m.SCRIPT);
      conferir(`…e o SCRIPT de ${nome} não nomeia a casa`, achados.length === 0, achados.slice(0, 5));
    }
  }

  /* ------------------------------------------------------------------------------ C */
  console.log('\nC. A resposta de `/api/geracao`');
  {
    const { criarGeracao } = require(path.join(RAIZ, 'motor/servidor/geracao.js'));
    const { chaveDoRegistro } = require(path.join(RAIZ, 'motor/servidor/geracao.js'));

    /* O GITHUB FALSO DEVOLVE O ENDEREÇO DE PROPÓSITO. É a única forma de medir o descarte: se o
     * fixture não trouxesse `html_url`, a prova passaria mesmo que o motor o repassasse. */
    const execucao = {
      id: 9, status: 'completed', conclusion: 'success',
      html_url: 'https://github.com/tmenegaz/danca/actions/runs/9',
      created_at: '2026-12-04T10:00:00Z', updated_at: '2026-12-04T10:02:00Z',
      display_title: 'Gerar o ciclo',
    };
    const respostaFalsa = (url) => Promise.resolve({
      ok: true, status: 200,
      json: async () => (String(url).includes('/runs?')
        ? { workflow_runs: [execucao] }
        : { jobs: [] }),
    });
    const kv = {
      mapa: new Map(),
      get: async (k) => (kv.mapa.has(k) ? kv.mapa.get(k) : null),
      put: async (k, v) => { kv.mapa.set(k, v); },
    };
    const CONTEXTO = { professor: 'demi-plie', ciclo: '01', turma: 'cortina-branca' };
    const ESCOLA = 'breu';
    await kv.put(chaveDoRegistro(ESCOLA, CONTEXTO), JSON.stringify({
      em: new Date(Date.now() - 60 * 1000).toISOString(),
      professor: 'demi-plie', ciclo: '01', turma: 'cortina-branca',
      rotulo: 'Gerar o ciclo', documentos: [{ id: 'plano' }],
    }));
    const g = criarGeracao({
      kv, escola: ESCOLA, token: 'token-falso', fetchImpl: respostaFalsa,
      agora: () => new Date(),
    });
    const estado = await g.estado(CONTEXTO);
    conferir('o estado foi lido (a prova não passa por vacuidade)', estado && estado.ok === true,
      estado && estado.fase);
    const achados = varredura(JSON.stringify(estado));
    conferir('…e a resposta não nomeia a casa', achados.length === 0, achados.slice(0, 5));
    conferir('…e o `html_url` do fixture não passou por ela',
      !estado.run || estado.run.html_url === undefined, estado.run);
  }

  /* ------------------------------------------------------------------------------ D */
  console.log('\nD. A marca sabe reconhecer o que deve reconhecer');
  {
    /* UMA PROVA QUE NUNCA SE VIU VERMELHA NÃO É UMA PROVA. Aqui a própria varredura é exercida
     * contra textos que TÊM as marcas — se o regex deixar de as apanhar, esta secção reprova e a
     * prova deixa de poder passar por vacuidade. */
    const deveAchar = [
      'var ACOES = \'https://github.com/tmenegaz/danca/actions/workflows/gerar-ciclo.yml\';',
      '<a href="https://github.com/tmenegaz/danca/blob/main/x.md">x</a>',
      'outro dono: https://github.com/alguem/danca/blob/main/y.md',
      'a escola em https://breu.lastro-leaf.workers.dev/',
      'e em danca.tmenegaz77.workers.dev',
    ];
    for (const texto of deveAchar) {
      conferir('a marca apanha: ' + texto.slice(0, 52), varredura(texto).length > 0, varredura(texto));
    }
    const naoPodeAchar = [
      '// e num domínio próprio, sem CORS e sem endereço absoluto (o técnico do workers.dev)',
      'Copyright 2020 The Open Sans Project Authors (https://github.com/googlefonts/opensans)',
      'a dança contemporânea e o balé clássico',
      'professores/demi-plie/ciclos/ciclo-01-breu/anamnese/anamnese-20261019-2053.md',
    ];
    for (const texto of naoPodeAchar) {
      conferir('…e NÃO apanha: ' + texto.slice(0, 52), varredura(texto).length === 0, varredura(texto));
    }
  }

  console.log(falhas
    ? `\nFALHOU — ${total - falhas} ok, ${falhas} falha(s).`
    : `\nTUDO CERTO — ${total} asserções: nenhuma página publicada, nenhum script servido e nenhuma `
      + 'resposta de estado nomeia o dono, o repositório ou um endereço técnico da casa — e a '
      + 'marca sabe reconhecer as três formas, por isso a prova não passa por vacuidade.');
  process.exit(falhas ? 1 : 0);
})().catch((e) => {
  console.error('provar-nao-revela-a-origem quebrou: ' + (e && e.stack ? e.stack : e));
  process.exit(1);
});

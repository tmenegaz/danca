#!/usr/bin/env node
'use strict';

/*
 * mover-o-consultor-de-teste.js — põe o consultor onde ele nasceu (08/12/2026).
 *
 * O QUE ELA VIU, e está certo: «no ambiente da produção eu vou em consultores. Aqui em consultores
 * tem uma escola cadastrada para o consultor. Acontece que isso é originalmente do nosso ambiente
 * de desenvolvimento. Não faz sentido existir aqui na produção. […] E não está nas demais. Isso
 * também não faz sentido. É outro problema de migração que precisa ser resolvido.»
 *
 * O QUE FOI MEDIDO, e confirma as duas metades da frase dela:
 *
 *   LEAF  `consultores/registos` →  0 registos
 *   BETA  `consultores/registos` →  0 registos
 *   PROD  `consultores/registos` →  1 registo, `c-20261126001215-giabu-2ae1`
 *
 * E o registo é, sem margem para dúvida, dado de ENSAIO: `giabu@mail.com`, telefone `11111111111`,
 * criado a 26/11/2026 — antes de os três ambientes existirem, no ambiente único que hoje se chama
 * produção. Nasceu lá porque naquele dia não havia outro sítio onde nascer.
 *
 * PORQUE É QUE ELE PERTENCE À LEAF (e ao BETA), e não à produção. É a mesma regra que a `clablun`
 * pagou: o ambiente único de desenvolvimento passou a ser a produção, e tudo o que era dessa época
 * migra para a leaf — com a sujidade toda, que é justamente o que se quer poder estragar. A
 * produção recebe escolas de cliente, e mais nada.
 *
 * O QUE ESTE INSTRUMENTO FAZ, na ordem — e a ordem é a garantia:
 *
 *   1. escreve em LEAF e BETA os registos que lá faltam (por `id`), e **re-lê para confirmar**;
 *   2. só depois de as duas casas concordarem é que a produção fica sem eles;
 *   3. re-lê a produção e diz o que ficou.
 *
 * Se o passo 1 falhar numa das casas, o passo 2 **não acontece**: nada se retira antes de existir
 * duas vezes. É a diferença entre mover e perder, e a produção já pagou essa diferença uma vez.
 *
 * O QUE ELE **NÃO** FAZ: não apaga chave nenhuma (escreve a lista sem o registo, que é o mesmo
 * formato que o painel grava), não toca em `financeiro/*`, não gera acesso, não mexe em `clablun`.
 *
 * A CONFERÊNCIA, para correr a qualquer momento sem escrever nada:
 *
 *   node experimentos/mover-o-consultor-de-teste.js --conferir
 *
 *   node experimentos/mover-o-consultor-de-teste.js                # ensaio
 *   node experimentos/mover-o-consultor-de-teste.js --executar --motivo "…"
 *
 * `--espera <segundos>` (60 por omissão) é o prazo da confirmação. Ele existe porque um `PUT`
 * aceite não é um `GET` que o devolve: o KV guarda a leitura em cache, e uma leitura feita ANTES
 * da escrita deixa lá o 404. Foi medido neste próprio instrumento, na primeira execução: a chave
 * aparecia na enumeração e o valor respondia `10009 key not found`. Confundir «ainda não chegou»
 * com «não foi escrito» fazia-o recusar o que estava certo.
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const CHAVE = 'consultores/registos';
/* A FRONTEIRA. 08/12/2026 é o dia em que os três ambientes passaram a existir de facto (o
 * `PROMOCAO.md` e o `PLANO-AMBIENTES.md` registam-no). Um consultor cadastrado ANTES disso nasceu
 * no ambiente único, e o ambiente único é a leaf por origem. */
const FRONTEIRA = Date.parse('2026-12-08T00:00:00Z');

function opcao(nome, omissao) {
  const i = process.argv.indexOf('--' + nome);
  if (i === -1) return omissao;
  return process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true;
}

function lerEnv() {
  const mapa = {};
  for (const nome of ['.env', '.dev.vars']) {
    const p = path.join(RAIZ, nome);
    if (!fs.existsSync(p)) continue;
    for (const l of fs.readFileSync(p, 'utf8').split('\n')) {
      const m = /^([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/.exec(l.trim());
      if (m) mapa[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
    }
  }
  return mapa;
}

const AMBIENTES = [
  { nome: 'LEAF', casa: 'leaf' },
  { nome: 'BETA', casa: 'beta' },
  { nome: 'PROD', casa: 'produção' },
];

function cliente(env, nome) {
  const ACC = env['CLOUDFLARE_ACCOUNT_ID_' + nome];
  const NS = env['CLOUDFLARE_KV_ID_' + nome];
  const TOK = env['CLOUDFLARE_API_TOKEN_' + nome];
  if (!ACC || !NS || !TOK) return null;
  const kv = (url, init) => fetch('https://api.cloudflare.com/client/v4/accounts/' + ACC
    + '/storage/kv/namespaces/' + NS + url, Object.assign({
    headers: { Authorization: 'Bearer ' + TOK },
  }, init || {}));
  return {
    async ler(chave) {
      const r = await kv('/values/' + encodeURIComponent(chave));
      if (r.status === 404) return { ok: true, bruto: null };
      if (!r.ok) return { ok: false, erro: 'HTTP ' + r.status };
      return { ok: true, bruto: await r.text() };
    },
    /* A ENUMERAÇÃO NÃO TEM CACHE NEGATIVA, a leitura de valor tem. É a diferença que faz este
     * instrumento confiar numa coisa e não na outra, e é medida: depois de um `PUT` aceite, o
     * `GET /values/<chave>` continuou a responder `10009 key not found` durante segundos — porque
     * o ensaio tinha lido a chave ANTES de ela existir, e essa resposta ficou em cache. A chave
     * aparecia em `/keys` no mesmo instante. Por isso a confirmação pergunta às duas. */
    async existe(chave) {
      const r = await kv('/keys?limit=1000');
      if (!r.ok) return null;
      const j = await r.json();
      return ((j && j.result) || []).some((k) => k.name === chave);
    },
    async gravar(chave, valor) {
      const r = await kv('/values/' + encodeURIComponent(chave), {
        method: 'PUT',
        headers: { Authorization: 'Bearer ' + TOK, 'Content-Type': 'text/plain' },
        body: valor,
      });
      return { ok: r.ok, status: r.status };
    },
  };
}

/** A lista, ou uma falha declarada — nunca uma lista vazia a fingir de resposta. */
function listaDe(bruto) {
  if (bruto === null || bruto === undefined) return [];
  let v;
  try { v = JSON.parse(bruto); } catch (erro) { return null; }
  return Array.isArray(v) ? v : null;
}

const ehDeEnsaio = (r) => {
  const quando = Date.parse(r && (r.criadoEm || (r.historico && r.historico[0] && r.historico[0].em)) || '');
  return Number.isFinite(quando) && quando < FRONTEIRA;
};

/**
 * ESPERA QUE A CHAVE APAREÇA COM O CONTEÚDO NOVO.
 *
 * Um `PUT` aceite não é um `GET` que o devolve: o KV guarda a leitura em cache, e uma leitura
 * anterior à escrita deixa lá o 404. A confirmação pergunta à lista de chaves (que não tem essa
 * cache) e ao valor, e desiste — dizendo que desistiu — ao fim do prazo. Um instrumento que
 * confunde «ainda não chegou» com «não foi escrito» recusa o que está certo; um que confunde
 * «não foi escrito» com «ainda não chegou» perde o que estava errado. Nenhum dos dois serve, e
 * por isso se declara o que se mediu.
 */
async function esperarPor(cliente, chave, esperado, segundos) {
  const limite = Date.now() + segundos * 1000;
  let ultima = null;
  for (;;) {
    const tem = await cliente.existe(chave);
    const lido = await cliente.ler(chave);
    const lista = lido.ok ? listaDe(lido.bruto) : null;
    ultima = { tem, lido: lista };
    if (tem && lista && esperado.every((r) => lista.some((x) => x.id === r.id))
      && (esperado.length || lista.length === 0)) {
      return { ok: true, lista, esperouMs: segundos * 1000 - Math.max(0, limite - Date.now()) };
    }
    if (Date.now() >= limite) return { ok: false, lista, tem, esperouMs: segundos * 1000 };
    await new Promise((r) => setTimeout(r, 2000));
  }
}

(async () => {
  const env = lerEnv();
  const executar = Boolean(opcao('executar', false));
  const conferir = Boolean(opcao('conferir', false));
  const motivo = opcao('motivo', '');
  const espera = Number(opcao('espera', 60)) || 60;

  if (executar && (!motivo || motivo === true)) {
    console.error('--executar exige --motivo: uma escrita sem razão escrita é uma escrita sem recibo');
    process.exit(2);
  }

  const clientes = {};
  for (const a of AMBIENTES) {
    const c = cliente(env, a.nome);
    if (!c) {
      console.error('faltam credenciais de ' + a.nome + ' no `.env` (CLOUDFLARE_{ACCOUNT_ID,KV_ID,API_TOKEN}_' + a.nome + ')');
      process.exit(2);
    }
    clientes[a.nome] = c;
  }

  /* ── 1. O QUE CADA CASA TEM ─────────────────────────────────────────────────────────────── */
  const casas = {};
  for (const a of AMBIENTES) {
    const lido = await clientes[a.nome].ler(CHAVE);
    if (!lido.ok) {
      console.error(a.nome + ': não consegui ler `' + CHAVE + '` (' + lido.erro + ') — nada será escrito');
      process.exit(1);
    }
    const lista = listaDe(lido.bruto);
    if (lista === null) {
      console.error(a.nome + ': `' + CHAVE + '` existe e não é uma lista — nada será escrito');
      process.exit(1);
    }
    casas[a.nome] = { lista, vazio: lido.bruto === null };
  }

  console.log('\n' + (conferir ? 'conferência' : executar ? 'EXECUTANDO' : 'ENSAIO (nada será escrito)'));
  for (const a of AMBIENTES) {
    const c = casas[a.nome];
    console.log('  ' + a.nome.padEnd(5) + ' ' + c.lista.length + ' registo(s)'
      + (c.vazio ? '  (chave ausente)' : '') + (c.lista.length ? '  ' + c.lista.map((r) => r.id).join(', ') : ''));
  }

  /* ── 2. O QUE ESTÁ EM PRODUÇÃO E NÃO DEVERIA ────────────────────────────────────────────── */
  const naProducao = casas.PROD.lista.map((r) => r).filter(ehDeEnsaio);
  const queFicam = casas.PROD.lista.filter((r) => !ehDeEnsaio(r));

  if (!naProducao.length) {
    console.log('\na produção não tem nenhum consultor anterior a ' + new Date(FRONTEIRA).toISOString().slice(0, 10)
      + ' — nada a mover.');
    process.exit(0);
  }

  console.log('\n  na produção, e anteriores à fronteira de ' + new Date(FRONTEIRA).toISOString().slice(0, 10) + ':');
  for (const r of naProducao) {
    console.log('    · ' + r.id + '  (' + r.nome + ', criado a ' + String(r.criadoEm).slice(0, 10)
      + ', ' + (r.ativo ? 'activo' : 'inactivo') + ')');
  }
  if (queFicam.length) {
    console.log('  ficam na produção: ' + queFicam.map((r) => r.id).join(', '));
  }

  if (conferir) {
    console.log('\nCONFERÊNCIA: REPROVADO — a produção tem dado de ensaio. Corra sem `--conferir` para ver o plano.');
    process.exit(1);
  }

  /* ── 3. O PLANO ─────────────────────────────────────────────────────────────────────────── */
  const destinos = ['LEAF', 'BETA'];
  const plano = destinos.map((nome) => {
    const jaTem = new Set(casas[nome].lista.map((r) => r.id));
    const falta = naProducao.filter((r) => !jaTem.has(r.id));
    return { nome, falta, total: casas[nome].lista.length + falta.length };
  });

  console.log('\n  plano:');
  for (const p of plano) {
    console.log('    ' + p.nome.padEnd(5) + ' +' + p.falta.length + ' registo(s) → ' + p.total
      + (p.falta.length ? '  (' + p.falta.map((r) => r.id).join(', ') + ')' : '  (já lá estão)'));
  }
  console.log('    PROD  −' + naProducao.length + ' registo(s) → ' + queFicam.length + '  (só depois de as duas casas confirmarem)');

  if (!executar) {
    console.log('\nENSAIO — nada foi escrito. Para executar: --executar --motivo "…"');
    process.exit(0);
  }

  /* ── 4. AS DUAS CASAS PRIMEIRO, E CONFIRMADAS ───────────────────────────────────────────── */
  for (const p of plano) {
    if (!p.falta.length) {
      console.log('\n  ' + p.nome + ': já tem os registos — nada a escrever');
      continue;
    }
    const lista = casas[p.nome].lista.concat(p.falta.map((r) => Object.assign({}, r, {
      migradoDe: 'producao',
      migradoEm: new Date().toISOString(),
      migradoPorque: motivo,
    })));
    const g = await clientes[p.nome].gravar(CHAVE, JSON.stringify(lista));
    if (!g.ok) {
      console.error('\n' + p.nome + ': a gravação falhou (HTTP ' + g.status + ') — a produção NÃO foi tocada');
      process.exit(1);
    }
    const conf = await esperarPor(clientes[p.nome], CHAVE, naProducao, espera);
    console.log('\n  ' + p.nome + ': gravado (' + lista.length + ') · confirmado='
      + (conf.ok ? 'sim' : 'NÃO') + ' · esperei ' + Math.round(conf.esperouMs / 1000) + 's'
      + (conf.ok ? '' : ' · a chave ' + (conf.tem ? 'está listada' : 'NÃO está listada')
        + ' e a leitura devolveu ' + (conf.lista ? conf.lista.length + ' registo(s)' : 'falha')));
    if (!conf.ok) {
      console.error('  ' + p.nome + ' não confirma os registos — a produção NÃO será tocada');
      process.exit(1);
    }
  }

  /* ── 5. SÓ AGORA A PRODUÇÃO ─────────────────────────────────────────────────────────────── */
  const g = await clientes.PROD.gravar(CHAVE, JSON.stringify(queFicam));
  if (!g.ok) {
    console.error('\nPROD: a gravação falhou (HTTP ' + g.status + ') — o registo continua lá e não se perdeu nada');
    process.exit(1);
  }
  /* AQUI O ESPERADO É A AUSÊNCIA, e é o caso em que a cache negativa joga a favor — mas não se
   * confia nela: pergunta-se à lista de chaves, que é a que não tem cache. */
  const conf = await esperarPor(clientes.PROD, CHAVE, [], espera);
  console.log('\n  PROD: gravado (' + queFicam.length + ') · confirmado=' + (conf.ok ? 'sim' : 'NÃO')
    + ' · esperei ' + Math.round(conf.esperouMs / 1000) + 's');
  if (!conf.ok) {
    console.error('  a produção não confirma a remoção — mas as duas casas já têm os registos, nada se perdeu');
    process.exit(1);
  }

  console.log('\nfeito. motivo: ' + motivo);
})();

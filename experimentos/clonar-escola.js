#!/usr/bin/env node
'use strict';

/*
 * clonar-escola.js — o DADO de uma escola passa de um ambiente para outro (06/12/2026).
 *
 * PORQUE É QUE ISTO EXISTE. A leaf e o beta têm KV próprio — é essa a razão de existirem (cada
 * ambiente com o seu consumo, o seu custo e o seu dado). Mas um ambiente vazio não deixa ver nada:
 * a árvore publicada vem do repositório, e o que faz uma escola ser AQUELA escola — o dono, as
 * alunas, as turmas, o plano, a chave PIX — vive no KV, que nasce vazio.
 *
 * O sintoma que o fez nascer, e é exactamente o que ela viu: em `…/breu/bastidores/estudio` o
 * seletor de professor vinha VAZIO, e a senha `123` «não funcionava». Não era a senha: não havia
 * professor nenhum naquela casa, porque o KV da leaf só tinha o mapa de escolas.
 *
 * O QUE ELE NÃO FAZ, E É DE PROPÓSITO.
 *   · não copia a árvore do repositório (`arvore-do-repo/*`, 73 chaves) — é cache do git, e o
 *     ambiente novo constrói a dele;
 *   · não copia `escolas/por-host` — o mapa de cada casa aponta para os ENDEREÇOS daquela casa, e
 *     copiá-lo faria a leaf acreditar que serve `breu.padd.com.br` (que é da produção);
 *   · não escreve na PRODUÇÃO sem `--forcar`, e nem então copia o estado comercial para lá;
 *   · não inventa: o que não existir na origem não é criado no destino.
 *
 * O QUE ELE AVISA. Se o estado comercial da escola copiada não for `ativa`, diz — porque o cron do
 * painel expurga por carência, e a carência em teste é de 5 minutos (ver `raiz.js`).
 *
 *   node experimentos/clonar-escola.js --escola breu --de prod --para leaf --seco
 *   node experimentos/clonar-escola.js --escola breu --de prod --para leaf
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');

function opcao(nome, omissao) {
  const i = process.argv.indexOf('--' + nome);
  if (i === -1) return omissao;
  const seguinte = process.argv[i + 1];
  return seguinte && !seguinte.startsWith('--') ? seguinte : true;
}

/** O `.env` da raiz, lido como TEXTO e sem nunca imprimir valores. Não versionado. */
function lerEnv() {
  const f = path.join(RAIZ, '.env');
  if (!fs.existsSync(f)) return null;
  const mapa = {};
  for (const linha of fs.readFileSync(f, 'utf8').split('\n')) {
    const m = /^([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/.exec(linha.trim());
    if (m) mapa[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
  }
  return mapa;
}

const env = lerEnv();
if (!env) {
  console.error('clonar-escola: não há `.env` na raiz — os tokens das contas vivem lá.');
  process.exit(2);
}

/* O NAMESPACE DA PRODUÇÃO NÃO É O DO `.env`, e é preciso dizê-lo. `CLOUDFLARE_KV_ID_PROD`
 * (`b81d2a66…`) é o namespace NOVO, criado para a produção que ainda não nasceu, e está vazio. O
 * dado das escolas que existem hoje vive no `ciclos-escolas` da conta A (`2ee331c7…`). A prova do
 * isolamento usa o primeiro (mede contas, não dado); este instrumento precisa do segundo. */
const NS_DA_PROD = env.CLOUDFLARE_KV_ID_PROD || '';
const NS_DA_PROD_DE_VERDADE = '2ee331c7a5bc446ca86c8f2cb039ec16';

const AMBIENTES = {
  leaf: { token: env.CLOUDFLARE_API_TOKEN_LEAF, conta: env.CLOUDFLARE_ACCOUNT_ID_LEAF,
    ns: env.CLOUDFLARE_KV_ID_LEAF },
  beta: { token: env.CLOUDFLARE_API_TOKEN_BETA, conta: env.CLOUDFLARE_ACCOUNT_ID_BETA,
    ns: env.CLOUDFLARE_KV_ID_BETA },
  prod: { token: env.CLOUDFLARE_API_TOKEN_PROD, conta: env.CLOUDFLARE_ACCOUNT_ID_PROD,
    ns: NS_DA_PROD_DE_VERDADE },
};

const escola = String(opcao('escola', '') || '').trim().toLowerCase();
const de = String(opcao('de', '') || '').trim().toLowerCase();
const para = String(opcao('para', '') || '').trim().toLowerCase();
const seco = opcao('seco', false) === true;
const forcar = opcao('forcar', false) === true;

if (!escola || !/^[a-z0-9][a-z0-9-]*$/.test(escola)) {
  console.error('clonar-escola: informe --escola <slug> (minúsculas, dígitos e hífen)');
  process.exit(1);
}
for (const [nome, valor] of [['de', de], ['para', para]]) {
  if (!AMBIENTES[valor]) {
    console.error('clonar-escola: --' + nome + ' tem de ser ' + Object.keys(AMBIENTES).join(' | '));
    process.exit(1);
  }
}
if (de === para) {
  console.error('clonar-escola: --de e --para são o mesmo ambiente');
  process.exit(1);
}
if (para === 'prod' && !forcar) {
  console.error('clonar-escola: escrever na PRODUÇÃO exige --forcar. Recusado, e não é um aviso.');
  process.exit(1);
}

const origem = AMBIENTES[de];
const destino = AMBIENTES[para];
for (const [nome, a] of [['de', origem], ['para', destino]]) {
  if (!a.token || !a.conta || !a.ns) {
    console.error('clonar-escola: faltam no `.env` o token, a conta ou o namespace de «' + nome + '»');
    process.exit(2);
  }
}

const base = (a) => 'https://api.cloudflare.com/client/v4/accounts/' + a.conta
  + '/storage/kv/namespaces/' + a.ns;
const cab = (a) => ({ Authorization: 'Bearer ' + a.token });

async function lerChaves(a, prefixo) {
  const chaves = [];
  let cursor = '';
  for (;;) {
    const url = base(a) + '/keys?limit=1000' + (cursor ? '&cursor=' + encodeURIComponent(cursor) : '');
    const r = await fetch(url, { headers: cab(a) });
    const d = await r.json();
    if (!d.success) throw new Error('listar chaves: ' + JSON.stringify(d.errors));
    for (const k of d.result || []) if (k.name.startsWith(prefixo)) chaves.push(k.name);
    if (d.result_info && d.result_info.cursor) { cursor = d.result_info.cursor; continue; }
    break;
  }
  return chaves;
}

async function lerValor(a, chave) {
  const r = await fetch(base(a) + '/values/' + encodeURIComponent(chave), { headers: cab(a) });
  if (!r.ok) throw new Error('ler «' + chave + '»: HTTP ' + r.status);
  return Buffer.from(await r.arrayBuffer());
}

async function gravar(a, chave, valor) {
  const r = await fetch(base(a) + '/values/' + encodeURIComponent(chave), {
    method: 'PUT', headers: cab(a), body: valor,
  });
  if (!r.ok) throw new Error('gravar «' + chave + '»: HTTP ' + r.status + ' ' + (await r.text()).slice(0, 120));
}

(async () => {
  /* OS PREFIXOS QUE FAZEM UMA ESCOLA SER ELA. O `cadastros/<escola>` é o registo do site; o
   * `professores/<dono>/contato` é o do professor que a atende. Nada de `escolas/por-host` — ver
   * o cabeçalho. */
  /* AS CÓPIAS DE PAGAMENTO VÃO JUNTO (08/12/2026). O livro é uma chave GLOBAL
   * (`financeiro/mensalidades`) com a lista de todas as escolas, e por isso não cabe num prefixo de
   * escola — era essa a razão de ele não viajar, e era essa a perda: migrar uma escola para outro
   * ambiente levava o cadastro, as alunas e as turmas, e deixava para trás **o que ela pagou**. A
   * proprietária perguntou-o directamente: «se tiver que migrar […] a gente não tá perdendo os
   * dados?» Estava.
   *
   * Copia-se o que é DESTA escola (`financeiro/pagamentos/<escola>/…`), e no fim o livro do destino
   * recebe as linhas que faltam — pelo mesmo `juntar` da ferramenta de reconstituição, para não
   * haver duas contas de «o que entra no livro». */
  const prefixos = ['bastidores/' + escola + '/', 'cadastros/' + escola,
    'financeiro/pagamentos/' + escola + '/'];
  let chaves = [];
  for (const p of prefixos) chaves = chaves.concat(await lerChaves(origem, p));

  /* O CONTACTO DO PROFESSOR DONO vem do estado comercial, e só se existir na origem. */
  const comercialBruto = chaves.indexOf('bastidores/' + escola + '/comercial') !== -1
    ? await lerValor(origem, 'bastidores/' + escola + '/comercial') : null;
  let dono = null;
  if (comercialBruto) {
    try { dono = JSON.parse(comercialBruto.toString('utf8')).professor || null; } catch { dono = null; }
  }
  if (dono) {
    const doContato = 'professores/' + dono + '/contato';
    if ((await lerChaves(origem, doContato)).indexOf(doContato) !== -1) chaves.push(doContato);
  }

  chaves = [...new Set(chaves)].sort();
  console.log('clonar-escola: ' + escola + ' · ' + de + ' → ' + para
    + (seco ? '  (SECO: nada é escrito)' : ''));
  console.log('  chaves encontradas na origem: ' + chaves.length
    + (dono ? ' · dono: ' + dono : ' · sem estado comercial'));

  if (!chaves.length) {
    console.error('  nada a copiar — a escola «' + escola + '» não existe em «' + de + '»');
    process.exit(2);
  }

  /* O AVISO DO EXPURGO, ANTES de escrever: o painel apaga por carência, e na leaf a carência de
   * teste é de 5 minutos. Copiar uma escola «suspensa» para lá é apagá-la cinco minutos depois. */
  const comercial = chaves.indexOf('bastidores/' + escola + '/comercial') !== -1
    ? await lerValor(origem, 'bastidores/' + escola + '/comercial') : null;
  if (comercial) {
    let estado = null;
    try { estado = JSON.parse(comercial.toString('utf8')).estado || null; } catch { estado = null; }
    console.log('  estado comercial na origem: ' + (estado || '(sem estado)'));
    if (estado && estado !== 'ativa' && estado !== 'aguardando') {
      console.error('  ATENÇÃO: «' + estado + '» — o cron do painel no destino pode expurgar esta'
        + ' escola pela carência. Copie só se souber o que quer.');
    }
  }

  let escritas = 0;
  for (const chave of chaves) {
    if (seco) { console.log('   · ' + chave); continue; }
    const valor = await lerValor(origem, chave);
    await gravar(destino, chave, valor);
    escritas += 1;
    console.log('   ✓ ' + chave + ' (' + valor.length + ' B)');
  }

  if (seco) {
    console.log('  SECO: ' + chaves.length + ' chaves seriam escritas em ' + para + '.');
    const doPagamento = chaves.filter((k) => k.startsWith('financeiro/pagamentos/'));
    if (doPagamento.length) {
      console.log('  …e o livro de ' + para + ' receberia as linhas de ' + doPagamento.length
        + ' mês(es) pago(s) desta escola');
    }
  } else {
    console.log('  ' + escritas + ' chave(s) escritas em ' + para + '.');

    /* ── E O LIVRO DO DESTINO RECEBE O QUE ESTA ESCOLA PAGOU ────────────────────────────────────
     *
     * Uma leitura do livro do destino, as linhas das cópias que acabaram de ser copiadas, e um
     * `put` com as que faltam. A junção é a MESMA função da ferramenta de reconstituição: duas
     * contas de «o que entra no livro» divergiriam no dia em que uma delas mudasse.
     *
     * Não se apaga nada do livro do destino — só se acrescenta. O que lá está é de outra escola, ou
     * de outra encarnação desta, e nenhuma das duas é deste comando. */
    const dasCopias = [];
    for (const chave of chaves) {
      if (!chave.startsWith('financeiro/pagamentos/' + escola + '/')) continue;
      try {
        const guardado = JSON.parse((await lerValor(destino, chave)).toString('utf8'));
        for (const registo of guardado.registos || []) dasCopias.push(registo);
      } catch (erro) { /* uma cópia ilegível não inventa linha nenhuma */ }
    }
    if (dasCopias.length) {
      const { juntar } = require(path.join(RAIZ, 'tools/reconstituir-o-livro.js'));
      let livro = { lista: [] };
      try {
        const bruto = await lerValor(destino, 'financeiro/mensalidades');
        livro = JSON.parse(bruto.toString('utf8')) || { lista: [] };
      } catch (erro) { livro = { lista: [] }; }
      const j = juntar({ livro: Array.isArray(livro.lista) ? livro.lista : [], copias: dasCopias });
      if (j.aRepor.length) {
        await gravar(destino, 'financeiro/mensalidades', Buffer.from(JSON.stringify({
          lista: j.nova, atualizadoEm: new Date().toISOString(),
        }), 'utf8'));
        console.log('  LIVRO: ' + j.aRepor.length + ' linha(s) de pagamento acrescentadas em '
          + para + ' (' + j.nova.length + ' no total)');
      } else {
        console.log('  LIVRO: o ' + para + ' já tinha as ' + dasCopias.length
          + ' linha(s) de pagamento desta escola');
      }
    }
    /* O KV REPLICA ENTRE BORDAS E NÃO PROMETE QUANDO (a lição de 05/12). Dizer isso aqui evita
     * que a primeira leitura a seguir a este comando seja lida como «não gravou». */
    console.log('  O KV pode levar até ~15 s a servir o valor novo noutra borda — medido nesta casa.');
  }
})().catch((e) => { console.error('clonar-escola: ' + e.message); process.exit(1); });

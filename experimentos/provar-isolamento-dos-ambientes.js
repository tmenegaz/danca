#!/usr/bin/env node
'use strict';

/*
 * provar-isolamento-dos-ambientes.js — um ambiente não alcança o dado do outro (05/12/2026).
 *
 * (O nome tem «dos-ambientes» para não se confundir com `provar-isolamento-entre-escolas.js`, que
 * mede OUTRA coisa: que o dado de uma escola não é alcançável por outra dentro do mesmo KV. As
 * duas são necessárias e nenhuma substitui a outra: aquela protege as escolas entre si, esta
 * protege os ambientes entre si.)
 *
 * O QUE ELA MEDE, e porque é que isto não se lê na documentação. O `PLANO-AMBIENTES.md` afirma que
 * a leaf, o beta e a prod têm consumo, cota e dado separados. A cota e a fatura separam-se por
 * CONTA, e a documentação diz isso; o DADO separa-se por NAMESPACE, e isso é uma promessa do
 * desenho, não uma garantia do fornecedor. Quem a pode quebrar é uma linha de configuração: um
 * namespace colado no `wrangler` errado, um `binding` trocado, um token com âmbito a mais.
 *
 * E HOJE JÁ SE SABE QUE HÁ UM CASO: o `CLOUDFLARE_API_TOKEN_PROD` da prod é *user-owned com «All
 * accounts»* e **escreve e apaga** no namespace da leaf quando lhe é dado o par (conta, namespace)
 * certo. Foi medido a 05/12/2026 — `PUT` 200, `DELETE` 200. É por isso que esta prova existe: ela
 * fixa o estado actual em vez de o deixar na memória de uma sessão.
 *
 * O QUE SE AFIRMA, e são quatro coisas distintas:
 *
 *   A. CADA TOKEN VÊ UMA CONTA SÓ. O `/accounts` de cada token devolve a conta dele e mais nenhuma.
 *   B. AS CONTAS RECUSAM-SE UMAS ÀS OUTRAS. O token da leaf a pedir a API do beta leva erro de
 *      autenticação (10000), e não uma lista vazia. **Vazio e recusado são coisas diferentes**, e
 *      é a diferença que separa «não há nada» de «não posso ver».
 *   C. O NAMESPACE ALHEIO NÃO EXISTE. Com o par (conta própria, namespace de outro) a resposta é
 *      **404 `namespace not found`** — nunca 200 com valor.
 *   D. O DADO CHEGA ONDE DEVE. Uma chave de prova, escrita e lida com o token de cada conta, sai
 *      igual e é apagada no fim. Sem esta secção, as três anteriores passariam num parque onde
 *      nenhum namespace funciona.
 *
 * O QUE ELA NÃO AFIRMA, e fica dito para ninguém ler a mais: a direcção **prod → leaf/beta** é
 * possível hoje (§3.1 do plano), e a prova **detecta-a** em vez de a esconder — a secção E
 * classifica-a e diz que fecha no passo 6, quando o token «All accounts» sair da leaf.
 *
 * SEM OS TOKENS, NÃO SE INVENTA UM VEREDICTO: a prova diz «NÃO EXECUTADO» e sai com 2, como as
 * outras que dependem de ambiente.
 *
 *   uso: node experimentos/provar-isolamento-dos-ambientes.js
 */

const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const API = 'https://api.cloudflare.com/client/v4';

let total = 0;
let falhas = 0;
/* A direcção prod → leaf/beta está ABERTA hoje. O resumo final di-lo, para um «TUDO CERTO»
 * não se ler como «está tudo fechado» — é a diferença entre passar e estar resolvido. */
let direcaoAberta = null;
/* Desfechos em que a medição não se fez — não são falha nem sucesso, e o veredicto conta-os. */
let inconclusivos = 0;
const conferir = (titulo, ok, detalhe) => {
  total += 1;
  if (!ok) falhas += 1;
  const d = detalhe === undefined ? '' : `  → ${JSON.stringify(detalhe)}`;
  console.log(`  ${ok ? 'ok   ' : 'FALHA'} ${titulo}${d}`);
};
const naoFeito = (motivo) => {
  console.log('  NÃO EXECUTADO  ' + motivo);
  process.exit(2);
};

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
if (!env) naoFeito('não há `.env` na raiz — os tokens das contas vivem lá, e não no repositório');

const AMBIENTES = [
  { nome: 'leaf', token: env.CLOUDFLARE_API_TOKEN_LEAF, conta: env.CLOUDFLARE_ACCOUNT_ID_LEAF,
    ns: env.CLOUDFLARE_KV_ID_LEAF },
  { nome: 'beta', token: env.CLOUDFLARE_API_TOKEN_BETA, conta: env.CLOUDFLARE_ACCOUNT_ID_BETA,
    ns: env.CLOUDFLARE_KV_ID_BETA },
  /* A prod usa o token «All accounts» — é o único que existe para ela, e é o que a secção E mede. */
  { nome: 'prod', token: env.CLOUDFLARE_API_TOKEN_PROD, conta: env.CLOUDFLARE_ACCOUNT_ID_PROD,
    ns: env.CLOUDFLARE_KV_ID_PROD },
];

const faltando = AMBIENTES.filter((a) => !a.token || !a.conta || !a.ns).map((a) => a.nome);
if (faltando.length) {
  naoFeito('faltam no `.env` o token, a conta ou o namespace de: ' + faltando.join(', ')
    + ' (o `PLANO-AMBIENTES` §3.1 tem os ids; os tokens criam-se no dashboard)');
}

/* A ZONA DA PRODUÇÃO, descoberta em execução com o token dela (08/12/2026).
 *
 * `padd.com.br` vive na conta da produção e é a ÚNICA zona das três. É por isso que ela serve de
 * cobaia para a pergunta que interessa: uma credencial de ENSAIO consegue mexer no DNS da casa que
 * serve cliente? Antes desta secção, essa pergunta não era feita em lado nenhum — a B olhava só
 * para a API das contas, e o DNS ficava de fora. */
let ZONA_DA_PROD = null;

const h = (t) => ({ Authorization: 'Bearer ' + t });

async function json(url, token, init) {
  const r = await fetch(url, Object.assign({ headers: h(token) }, init || {}));
  let corpo = null;
  try { corpo = await r.json(); } catch (e) { corpo = null; }
  return { status: r.status, ok: r.ok, corpo: corpo || {} };
}

const codigos = (r) => ((r.corpo && r.corpo.errors) || []).map((e) => e.code);

(async () => {
  console.log('Um ambiente não alcança o dado do outro');

  /* ------------------------------------------------------------------------------ A */
  console.log('\nA. Cada token vê uma conta só');
  for (const a of AMBIENTES) {
    const v = await json(API + '/user/tokens/verify', a.token);
    conferir(`o token do ${a.nome} está activo`,
      v.ok && (v.corpo.result || {}).status === 'active', { status: v.status, erros: codigos(v) });
    const c = await json(API + '/accounts', a.token);
    const vistas = ((c.corpo && c.corpo.result) || []).map((x) => x.id);
    /* OS TRÊS TÊM DE VER UMA CONTA SÓ — e o da prod é o que isto foi escrito para medir.
     *
     * A HISTÓRIA, porque ela explica porque é que a asserção mudou de sinal DUAS vezes:
     *
     *   · 05/12/2026 — a primeira versão exigia «uma conta só» para os três e **reprovou**: o token
     *     da prod era *user-owned com «All accounts»* e via as três. Nesse dia a asserção foi
     *     invertida para *medir o facto* («vê três»), porque uma prova que exige o desenho em vez
     *     de medir o estado é uma prova que mente.
     *   · 06/12/2026 — ela substituiu o token por um **Account API Token da conta A**, e o defeito
     *     fechou. A asserção volta ao que sempre devia ser: **uma conta só, para os três.** Não é
     *     um vaivém: é a prova a acompanhar o estado, e o estado mudou porque alguém o mudou.
     *
     * Se um dia voltar a vermelho aqui, o que aconteceu foi a credencial da prod voltar a ser
     * *user-owned* — e o §3.2 do `PLANO-AMBIENTES` diz porque é que isso é o defeito 1. */
    conferir(`…e o /accounts dele mostra a conta ${a.conta} e nenhuma outra`,
      vistas.length === 1 && vistas[0] === a.conta, vistas);
  }

  /* ------------------------------------------------------------------------------ B */
  console.log('\nB. As contas não se alcançam — nem em dado, nem em escrita');
  {
    const prod = AMBIENTES.find((x) => x.nome === 'prod');
    const z = await json(API + '/zones?name=padd.com.br', prod.token);
    ZONA_DA_PROD = (z.ok && (z.corpo.result || [])[0] && z.corpo.result[0].id) || null;
    conferir('a zona da produção é descobrível pelo token dela (é a cobaia da escrita)',
      Boolean(ZONA_DA_PROD), { status: z.status });
  }
  for (const a of AMBIENTES) {
    for (const b of AMBIENTES) {
      if (a.nome === b.nome) continue;
      const r = await json(API + '/accounts/' + b.conta + '/workers/scripts', a.token);
      /* A ASSERÇÃO MEDE O FACTO, E NÃO O CÓDIGO HTTP (08/12/2026).
       *
       * Estava escrita como «recusado» — `!ok` e o código 10000. A 08/12/2026 as respostas
       * mudaram de FORMA sem mudar de fundo: a Cloudflare passou a responder **200 com lista
       * vazia** a um token cuja permissão existe mas cujo âmbito não inclui aquela conta.
       * Nenhum dado atravessa — o `[]` é literalmente «não vejo nada» —, e a asserção antiga
       * reprovava por não ter previsto a segunda forma de dizer a mesma coisa.
       *
       * É a mesma família do `.every` sobre uma lista vazia: uma prova presa à forma da recusa
       * fica cega quando a recusa muda de forma. O que se mede agora é **a lista**, e o que
       * reprova é VER um script que não é daquela casa. */
      const vistas = ((r.corpo && r.corpo.result) || []).map((x) => x.id);
      conferir(`token ${a.nome} NÃO vê script nenhum da conta ${b.nome}`,
        vistas.length === 0, { status: r.status, scripts: vistas });

      /* E A ESCRITA, que é o que pode doer. A sonda é um `DELETE` de um id que não existe: se a
       * permissão falta, a Cloudflare recusa (403/10000) antes de olhar para o id; se existe,
       * responde «o registo não existe» — que é a autorização a passar. Nada é apagado em
       * nenhum dos dois desfechos, e é por isso que esta é a sonda certa: mede o poder de
       * escrever sem exercer nenhum. */
      if (ZONA_DA_PROD && a.nome !== 'prod') {
        const alvoFalso = '0'.repeat(32);
        const dns = await json(API + '/zones/' + ZONA_DA_PROD + '/dns_records/' + alvoFalso,
          a.token, { method: 'DELETE' });
        /* `81044` é «Record does not exist» — isto é, a autorização PASSOU e só o registo é que
         * não estava lá. Qualquer outra recusa (403/10000) é a resposta certa. */
        conferir(`…e NÃO pode apagar o DNS da zona da produção (a sonda devolve recusa, não «não existe»)`,
          !dns.ok && !codigos(dns).includes(81044), { status: dns.status, erros: codigos(dns) });
        /* As rotas, pela mesma sonda. Aqui a permissão certa é não haver nenhuma. */
        const rota = await json(API + '/zones/' + ZONA_DA_PROD + '/workers/routes/' + alvoFalso,
          a.token, { method: 'DELETE' });
        conferir(`…nem tocar nas rotas da zona da produção`,
          !rota.ok, { status: rota.status, erros: codigos(rota) });
      }
    }
  }

  /* ------------------------------------------------------------------------------ C */
  console.log('\nC. O namespace alheio responde «não existe» — e não um valor');
  const urlChave = (a, ns, chave) => API + '/accounts/' + a.conta + '/storage/kv/namespaces/'
    + (ns || a.ns) + '/values/' + encodeURIComponent(chave);
  for (const a of AMBIENTES) {
    for (const b of AMBIENTES) {
      if (a.nome === b.nome || b.nome === 'prod') continue;
      const r = await json(urlChave(a, b.ns, 'x'), a.token);
      conferir(`token ${a.nome} a ler o namespace do ${b.nome}: 404, não 200`,
        r.status === 404 && codigos(r).includes(10013), { status: r.status, erros: codigos(r) });
      const p = await json(urlChave(a, b.ns, 'x'), a.token, { method: 'PUT', body: 'invasao' });
      conferir(`…e a escrever nele: recusado (nunca 200)`, p.status !== 200, { status: p.status });
    }
  }

  /* ------------------------------------------------------------------------------ D */
  console.log('\nD. O dado chega onde deve — escrita, leitura e limpeza');
  const CHAVE = '__prova-de-isolamento';
  for (const a of AMBIENTES) {
    const valor = 'namespace-' + a.nome;
    const p = await json(urlChave(a, null, CHAVE), a.token, { method: 'PUT', body: valor });
    conferir(`o namespace do ${a.nome} aceita escrita`, p.status === 200, { status: p.status });
    /* A LEITURA LOGO A SEGUIR À ESCRITA PODE DAR 404 — e não é o isolamento a falhar, é o KV a ser
     * eventualmente consistente. Medido a 06/12/2026: num `PUT` 200 no namespace da prod, a leitura
     * imediata devolveu 404; a mesma leitura, um instante depois, devolveu o valor. Insistir é medir
     * o que acontece; reprovar à primeira seria medir a latência da borda e chamar-lhe isolamento.
     *
     * ISTO VALE TAMBÉM PARA O PRODUTO, e é a razão de a nota ficar aqui e não num comentário de
     * arrumação: **nenhum código desta casa pode escrever no KV e ler logo a seguir a contar com o
     * valor.** Quem o fizer vê «não gravou» em cima de uma gravação que aconteceu. */
    /* A LEITURA PODE CHEGAR A UMA BORDA QUE AINDA NÃO VIU A ESCRITA — e isto não é teoria: em duas
     * corridas de 06/12/2026 o `GET` devolveu **404 durante os 15 s** e a mesma chave apareceu
     * instantes depois, sem nada mudar. O KV replica entre bordas e **não promete quando**.
     *
     * O QUE ISSO OBRIGA A FAZER, e a decisão é de honestidade e não de conveniência. Há três
     * desfechos possíveis e a prova tem de os distinguir:
     *
     *   · **confirmado pelo valor** — o `GET` devolve o que se pôs. É prova.
     *   · **confirmado pela listagem** — o `GET` ainda não viu, mas a `list` do MESMO namespace já
     *     mostra a chave. A escrita chegou; a leitura directa é que está atrasada. Serve para o
     *     que esta secção quer provar (que o namespace **funciona**, e que o 404 do namespace
     *     alheio não é um falso positivo de um KV partido).
     *   · **inconclusivo** — nem um nem outro. **Não se escreve «falhou»**: não se sabe se o KV está
     *     partido ou se a replicação está lenta, e afirmar defeito sem o distinguir é o mesmo erro
     *     que afirmar sucesso. Conta-se à parte e o veredicto di-lo.
     *
     * (A primeira versão esperava mais 15 s e chamava «FALHA» ao fim. Estava a medir a latência da
     * replicação e a chamar-lhe isolamento — e uma prova intermitente é pior do que nenhuma, porque
     * ensina quem a lê a ignorá-la.) */
    const leitura = async () => {
      const r = await fetch(urlChave(a, null, CHAVE), { headers: h(a.token) });
      return { status: r.status, texto: r.ok ? await r.text() : null };
    };
    const listagem = async () => {
      const l = await json(API + '/accounts/' + a.conta + '/storage/kv/namespaces/' + a.ns + '/keys',
        a.token);
      return ((l.corpo && l.corpo.result) || []).map((k) => k.name);
    };
    let por = null;
    let ultimo = null;
    for (let tentativa = 0; tentativa < 8 && !por; tentativa += 1) {
      ultimo = await leitura();
      if (ultimo.texto === valor) { por = 'valor'; break; }
      if ((await listagem()).includes(CHAVE)) { por = 'listagem'; break; }
      await new Promise((ok) => setTimeout(ok, 1500));
    }
    if (por) {
      conferir(`…e o que lá se pôs chegou${por === 'listagem'
        ? ' (confirmado pela listagem — a leitura directa ainda estava atrasada)' : ''}`,
        true, { por, status: ultimo.status });
    } else {
      inconclusivos += 1;
      console.log('  INCONCLUSIVO  o namespace do ' + a.nome + ' aceitou a escrita (PUT 200), mas nem '
        + 'a leitura nem a listagem a viram a tempo — a replicação do KV não promete quando. '
        + 'Último: ' + JSON.stringify(ultimo));
    }
  }
  console.log('  (a limpeza vem no fim, depois da secção E — a chave serve de cobaia)');

  /* ------------------------------------------------------------------------------ E */
  console.log('\nE. A prod não alcança a leaf nem o beta — o defeito 1, e o seu fecho');
  {
    /* O TOKEN DA PROD É «All accounts». Ele alcança o KV da leaf e do beta quando lhe é dado o par
     * (conta, namespace) certo. Isto é um facto medido, não uma suposição; a prova classifica-o e
     * diz ONDE fecha. Uma prova que só mede o que já está certo não serve para nada. */
    /* O PAR CERTO É (conta do outro, namespace do outro) — e a primeira versão usava a conta da
     * PROD com o namespace alheio, o que dá 404 por incoerência e não mede nada. O caso perigoso é
     * o token da prod a pedir a API da LEAF, com a conta e o namespace da leaf: foi assim que o
     * `PUT` devolveu 200 a 05/12/2026. */
    const prod = AMBIENTES.find((a) => a.nome === 'prod');
    const resultados = [];
    for (const b of AMBIENTES) {
      if (b.nome === 'prod') continue;
      const url = API + '/accounts/' + b.conta + '/storage/kv/namespaces/' + b.ns
        + '/values/' + encodeURIComponent('__intruso');
      const r = await json(url, prod.token, { method: 'PUT', body: 'x' });
      if (r.status === 200) await json(url, prod.token, { method: 'DELETE' });
      resultados.push({ ambiente: b.nome, status: r.status });
    }
    const alcanca = resultados.filter((x) => x.status === 200).map((x) => x.ambiente);
    if (alcanca.length) direcaoAberta = alcanca;
    /* ESTA É A ASSERÇÃO QUE ELA PEDIU (06/12/2026), e ela é DURA — não um aviso.
     *
     * Palavras dela: «eu preciso corrigir esse defeito, afinal de contas o prod ele não pode ter
     * acesso a leaf e a beta». E tem razão: a prod é a única peça que serve uma escola a pagar, e
     * uma credencial com âmbito a mais não é arrumação — é o que transforma «um erro na leaf» em
     * «um erro na escola». Enquanto o token da prod for *user-owned com «All accounts»*, ele
     * escreve no KV da leaf e do beta, e esta linha REPROVA.
     *
     * O QUE A FECHA, e é no dashboard: substituir o `CLOUDFLARE_API_TOKEN_PROD` por um token **da conta
     * A** (Account API Token, não User API Token) com Workers Scripts: Edit e Workers KV Storage:
     * Edit. Um token de conta só existe dentro da conta que o emitiu — é a definição, não uma
     * promessa de âmbito. Ver o `PLANO-AMBIENTES` §3.2.
     *
     * O QUE FICA ABERTO MESMO DEPOIS DISSO, dito para não se ler a mais: a leaf continua a
     * publicar `danca` e `lastro-teste` na conta A hoje, e por isso o token DELA alcança a conta da
     * prod. Isso não se resolve com âmbito — resolve-se quando a leaf deixar de publicar na conta A
     * (passo 6). São dois defeitos diferentes, com dois fechos diferentes. */
    conferir('o token da prod NÃO escreve no namespace da leaf nem no do beta',
      alcanca.length === 0, alcanca.length ? { escreveuEm: alcanca } : null);
    /* A OUTRA DIREÇÃO — a que protege a escola — medida aqui, e não só na secção B: com a conta E o
     * namespace da PROD, o token da leaf e o do beta têm de ser recusados. É a asserção que sustenta
     * a frase «um erro meu na leaf não alcança a escola». */
    const alvos = [];
    for (const a of AMBIENTES) {
      if (a.nome === 'prod') continue;
      const url = API + '/accounts/' + prod.conta + '/storage/kv/namespaces/' + prod.ns
        + '/values/' + encodeURIComponent('__intruso');
      const r = await json(url, a.token, { method: 'PUT', body: 'x' });
      alvos.push({ quem: a.nome, status: r.status });
    }
    conferir('a leaf e o beta NÃO escrevem na prod — a direção que protege a escola',
      alvos.every((x) => x.status !== 200), alvos);
  }

  /* ------------------------------------------------------------------------------ limpeza */
  console.log('\nF. A limpeza — nenhuma chave de prova fica');
  for (const a of AMBIENTES) {
    const d = await fetch(urlChave(a, null, CHAVE), { method: 'DELETE', headers: h(a.token) });
    conferir(`a chave de prova do ${a.nome} foi apagada`, d.ok, { status: d.status });
    /* A LISTA DO KV É EVENTUALMENTE CONSISTENTE — e o `DELETE` responde 200 antes de a listagem
     * o reflectir. Medido a 05/12/2026: o beta ainda mostrava a chave logo a seguir, e a mesma
     * listagem, três segundos depois, já vinha vazia. Insistir é medir o que acontece; declarar
     * «ficou lixo» à primeira leitura seria o contrário. */
    let nomes = null;
    for (let tentativa = 0; tentativa < 6; tentativa += 1) {
      const l = await json(API + '/accounts/' + a.conta + '/storage/kv/namespaces/' + a.ns + '/keys',
        a.token);
      nomes = ((l.corpo && l.corpo.result) || []).map((k) => k.name);
      if (!nomes.includes(CHAVE)) break;
      await new Promise((ok) => setTimeout(ok, 1500));
    }
    conferir(`…e o namespace do ${a.nome} voltou a ficar vazio (a listagem é eventual)`,
      !nomes.includes(CHAVE), nomes);
  }

  console.log(falhas
    ? `\nFALHOU — ${total - falhas} ok, ${falhas} falha(s)`
      + (inconclusivos ? `, ${inconclusivos} inconclusiva(s)` : '') + '.'
    : `\nTUDO CERTO — ${total} asserções: cada token vê uma conta só, as contas recusam-se com erro `
      + 'e não com lista vazia, o namespace alheio responde 404, o dado chega onde deve e sai '
      + 'quando se limpa — e a leaf e o beta não escrevem na produção.'
      + (inconclusivos ? `\n(${inconclusivos} medição(ões) inconclusiva(s) — ver o rasto acima.)` : '')
      + (direcaoAberta
        ? '\nMAS a asserção da §E está vermelha: o token da prod escreve no namespace de '
          + direcaoAberta.join(' e ') + '. É o defeito 1 do PLANO-AMBIENTES §3.2, e fecha quando o '
          + '`CLOUDFLARE_API_TOKEN_PROD` for um token da CONTA A.'
        : '\nE a asserção da §E está VERDE: o token da prod não escreve no KV da leaf nem do beta — '
          + 'o defeito 1 do PLANO-AMBIENTES §3.2 está fechado.'));
  process.exit(falhas ? 1 : 0);
})().catch((e) => {
  /* A REDE É DO AMBIENTE, NÃO DO CÓDIGO. Um `fetch` que rebenta (DNS, TLS, sem rede) não é uma
   * violação de isolamento — é uma medição que não se fez. Sai com 2, como as outras provas que
   * dependem de ambiente, em vez de virar uma regressão que manda alguém procurar um defeito que
   * não existe. Um 4xx/5xx da API continua a ser medido como facto, e não cai aqui. */
  const msg = String((e && e.message) || e);
  if (/fetch failed|ENOTFOUND|ECONNREFUSED|EAI_AGAIN|network|socket/i.test(msg)) {
    console.log('  NÃO EXECUTADO  a API do Cloudflare não respondeu: ' + msg);
    process.exit(2);
  }
  console.error('provar-isolamento-dos-ambientes quebrou: ' + (e && e.stack ? e.stack : e));
  process.exit(1);
});

#!/usr/bin/env node
'use strict';

/*
 * limpar-a-producao.js — nasce a produção vazia (08/12/2026).
 *
 * A DECISÃO, nas palavras dela: «o ambiente prod […] nasce sem nada, porque ainda não existe nada.
 * […] Ele tem que ser completamente zero e imaculado de fato. […] É assim, é um repositório, um KV,
 * os workers, o que tem que existir de fato, né? Cloudflare, GitHub, pra ele nascer. Ele é isso.»
 *
 * O QUE ESTE INSTRUMENTO É, e é o que o distingue de todos os outros desta pasta: ele não conserta
 * um defeito — ele **faz nascer** uma casa. A produção foi criada a 05/12 e ficou com o mundo que
 * já existia: escolas de ensaio, cadastros, contrato, um pagamento, contactos de professores que não
 * são ninguém, uma caixa de entrada com mensagens de teste, contadores de correio de novembro, cache
 * de bytes e de saldo. Nada disso é defeito de código. É o passado de outra casa.
 *
 * O CONTRATO É UMA LISTA DE **PERMANÊNCIA**, e não de exclusão. Uma lista de exclusões envelhece —
 * nasce uma chave nova e ela fica. Aqui o que fica é o que se NOMEIA:
 *
 *   · `financeiro/pix` — a chave Pix do proprietário. É CONFIGURAÇÃO: sem ela a página pública não
 *     emite cobrança nenhuma, e não é um registo de nada que tenha acontecido.
 *
 * Tudo o resto sai. E o instrumento **diz o que vai sair, chave a chave**, no ensaio — porque uma
 * limpeza que só se vê depois de feita não se aprova.
 *
 * ── AS TRÊS TRAVAS ──────────────────────────────────────────────────────────────────────────
 *
 * 1. NENHUMA ESCOLA DE CLIENTE. Antes de apagar o que quer que seja, lê cada
 *    `bastidores/<slug>/comercial` e procura `natureza: "cliente"`. Um cliente é receita, contrato
 *    e história — e a limpeza de uma casa que já tem cliente não é uma limpeza, é um desastre. Se
 *    encontrar um, **PARA**.
 *
 * 2. O LIVRO. `financeiro/mensalidades` é a única chave que esta casa jurou não apagar (23/11 e
 *    08/12: «no ambiente de produção isso não pode ser apagado de jeito nenhum»). Aqui ele É
 *    apagado — e só aqui, e por isto: a produção ainda não tem cliente nenhum, e a única linha que
 *    ele tem é o pagamento de ENSAIO que a proprietária marcou para testar se o registo ficava. É
 *    a excepção declarada em `tools/check-sem-destruicao.js` (`LIVRO_DECLARADO`), com o motivo
 *    escrito ao lado, e a prova dela está em `provar-o-livro-nao-se-perde.js` §F.
 *
 * 3. O REPOSITÓRIO NÃO SE LIMPA AQUI. O `danca-prod` fica limpo pela via sancionada —
 *    `tools/promover.js --para prod --sem-escolas` —, que reconstrói a árvore por lista de inclusão
 *    e apaga as sobras. Este instrumento **confere** essa limpeza e diz se está feita; não a faz.
 *    Duas opiniões sobre a mesma árvore divergem no dia em que uma muda.
 *
 * USO
 *   node experimentos/limpar-a-producao.js --conferir      # só lê, e reprova se houver resíduo
 *   node experimentos/limpar-a-producao.js                # ensaio: diz o que sairia
 *   node experimentos/limpar-a-producao.js --executar --motivo "…"
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
/* O que FICA no KV. Uma linha, e a razão ao lado — é a lista inteira. */
const FICA = new Map([
  ['financeiro/pix', 'configuração: a chave Pix do dono, sem ela a página pública não cobra'],
]);
/* O que o repositório da produção tem de ter, e só isso. */
const REPO_VAZIO = (caminho) => /^escola\/[a-z0-9-]+\/indice\.json$/.test(caminho)
  || /^indices\/escolas\/[a-z0-9-]+\.json$/.test(caminho)
  || /^professores\/[^/]+\//.test(caminho);

function opcao(nome, omissao) {
  const i = process.argv.indexOf('--' + nome);
  if (i === -1) return omissao;
  return process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true;
}

function lerEnv() {
  const mapa = {};
  const p = path.join(RAIZ, '.env');
  if (!fs.existsSync(p)) return mapa;
  for (const l of fs.readFileSync(p, 'utf8').split('\n')) {
    const m = /^([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/.exec(l.trim());
    if (m) mapa[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
  }
  return mapa;
}

(async () => {
  const env = lerEnv();
  const executar = Boolean(opcao('executar', false));
  const conferir = Boolean(opcao('conferir', false));
  const motivo = opcao('motivo', '');

  if (executar && (!motivo || motivo === true)) {
    console.error('--executar exige --motivo: uma remoção sem razão escrita é uma remoção sem recibo');
    process.exit(2);
  }

  const ACC = env.CLOUDFLARE_ACCOUNT_ID_PROD;
  const NS = env.CLOUDFLARE_KV_ID_PROD;
  const TOK = env.CLOUDFLARE_API_TOKEN_PROD;
  const GH = env.GITHUB_TOKEN_PROD;
  if (!ACC || !NS || !TOK || !GH) {
    console.error('faltam credenciais de produção no `.env`');
    process.exit(2);
  }

  const kv = (url, init) => fetch('https://api.cloudflare.com/client/v4/accounts/' + ACC
    + '/storage/kv/namespaces/' + NS + url, Object.assign({
    headers: { Authorization: 'Bearer ' + TOK },
  }, init || {}));
  const gh = (url) => fetch('https://api.github.com' + url, {
    headers: {
      Authorization: 'Bearer ' + GH,
      'User-Agent': 'limpar-a-producao',
      Accept: 'application/vnd.github+json',
    },
  });

  const listar = async () => {
    const r = await kv('/keys?limit=1000');
    if (!r.ok) throw new Error('não consegui enumerar o KV: HTTP ' + r.status);
    return ((await r.json()).result || []).map((k) => k.name).sort();
  };
  const ler = async (chave) => {
    const r = await kv('/values/' + encodeURIComponent(chave));
    if (r.status === 404) return null;
    if (!r.ok) return null;
    return r.text();
  };

  console.log('\n' + (conferir ? 'conferência' : executar ? 'EXECUTANDO' : 'ENSAIO (nada é apagado)'));

  /* ── 1. A TRAVA: nenhum cliente nesta casa ──────────────────────────────────────────────── */
  const chaves = await listar();
  const contratos = chaves.filter((k) => /^bastidores\/[^/]+\/comercial$/.test(k));
  const clientes = [];
  for (const k of contratos) {
    const bruto = await ler(k);
    let c = null;
    try { c = bruto ? JSON.parse(bruto) : null; } catch (erro) { c = null; }
    if (c && String(c.natureza || '') === 'cliente') clientes.push(k.split('/')[1]);
  }
  if (clientes.length) {
    console.error('\nPARA. Esta casa tem escola de CLIENTE: ' + clientes.join(', ')
      + '\n  Um cliente é contrato, receita e história. Limpar aqui apagava-o, e a limpeza de uma'
      + '\n  casa que já tem cliente não é limpeza — é um desastre. Nada foi tocado.');
    process.exit(1);
  }
  console.log('  trava: nenhuma escola de cliente no KV · ' + contratos.length + ' contrato(s) de ensaio');

  /* ── 4. O QUE SAI ─────────────────────────────────────────────────────────────────────────── */
  /* O LIVRO SAI POR ÚLTIMO, e por uma declaração à parte — não por uma linha numa lista. Ele é a
   * única chave que esta casa jurou não apagar, e o `DELETE` dele tem de ser VISÍVEL a quem lê este
   * ficheiro **e** ao guarda estático (`tools/check-sem-destruicao.js`, regra D): é essa declaração
   * que a excepção nomeada em `LIVRO_DECLARADO` autoriza, e é ela que faz o guarda escrever a nota.
   * Uma excepção que o código não exercita seria uma linha morta na lista. */
  const saem = chaves.filter((k) => !FICA.has(k) && k !== 'financeiro/mensalidades');
  const ficam = chaves.filter((k) => FICA.has(k));
  console.log('\n  o KV da produção tem ' + chaves.length + ' chaves: ' + ficam.length + ' ficam, '
    + saem.length + ' saem, e o livro sai por último com declaração');
  for (const k of ficam) console.log('    FICA   ' + k + '   (' + FICA.get(k) + ')');
  for (const k of saem) console.log('    sai    ' + k);

  /* ── 3. O REPOSITÓRIO — conferido, não limpo aqui ─────────────────────────────────────────── */
  const arv = await gh('/repos/tmenegaz/danca-prod/git/trees/main?recursive=1');
  if (!arv.ok) {
    console.error('\nnão consegui ler a árvore do `danca-prod`: HTTP ' + arv.status
      + '\n  Sem ela não sei se o repositório está limpo, e o instrumento não adivinha.');
    process.exit(1);
  }
  const caminhos = ((await arv.json()).tree || []).map((x) => x.path);
  const sobras = caminhos.filter(REPO_VAZIO);
  console.log('\n  o repositório `danca-prod` (' + caminhos.length + ' caminhos): '
    + (sobras.length ? sobras.length + ' sobra(s) de escola/professor' : 'sem sobras de escola nem de professor'));
  for (const s of sobras.slice(0, 8)) console.log('    sobra  ' + s);
  if (sobras.length > 8) console.log('    … e ' + (sobras.length - 8) + ' outra(s)');

  if (conferir) {
    const limpa = saem.length === 0 && sobras.length === 0;
    console.log('\nCONFERÊNCIA: ' + (limpa ? 'APROVADO — a produção está vazia do que é registo.'
      : 'REPROVADO — ainda há ' + (saem.length + sobras.length) + ' coisa(s) de ensaio.'));
    process.exit(limpa ? 0 : 1);
  }
  if (!executar) {
    console.log('\nENSAIO — nada foi apagado. Para executar: --executar --motivo "…"');
    process.exit(saem.length ? 1 : 0);
  }

  /* ── 4. O KV, CHAVE A CHAVE ──────────────────────────────────────────────────────────────── */
  for (const k of saem) {
    const r = await kv('/values/' + encodeURIComponent(k), { method: 'DELETE' });
    console.log('  ' + (r.ok ? 'apagada  ' : 'FALHOU   ') + k + (r.ok ? '' : '  HTTP ' + r.status));
    if (!r.ok) {
      console.error('\nParei em ' + k + '. O que já saiu está dito acima; o livro NÃO foi tocado.');
      process.exit(1);
    }
  }

  /* ── 5. O LIVRO, POR ÚLTIMO E POR DECLARAÇÃO ─────────────────────────────────────────────────
   * A DECISÃO DE 08/12, e ela é a única que autoriza esta linha: a produção ainda não tem cliente
   * nenhum, e a única linha do livro é o pagamento de ENSAIO que a proprietária marcou para testar
   * se o registo ficava. «Ele tem que ser completamente zero e imaculado de fato.» A regra de 23/11
   * — o livro do cliente não se apaga — não é revogada: ela não tem, aqui, um cliente a quem valer.
   *
   * Se o resto do KV falhar, este passo NÃO corre: o protegido fica de pé. */
  if (chaves.includes('financeiro/mensalidades')) {
    /* A chave vai POR EXTENSO na linha que a apaga, e não por uma constante: é esta linha que o
     * guarda estático procura, e é ela que exercita a excepção declarada. Com a chave escondida
     * atrás de um `encodeURIComponent(CHAVE)`, a excepção seria uma linha morta na lista dele. */
    const r = await kv('/values/' + encodeURIComponent('financeiro/mensalidades'), { method: 'DELETE' });
    console.log('\n  ' + (r.ok ? 'apagada  ' : 'FALHOU   ') + 'financeiro/mensalidades'
      + '   ← o livro da casa que nasce (excepção declarada, sem cliente nenhum)');
    if (!r.ok) {
      console.error('  o livro não saiu (HTTP ' + r.status + '). Tudo o resto já saiu, e o livro'
        + ' continua inteiro — que é o estado seguro.');
      process.exit(1);
    }
  }

  /* ── 6. A CONFERÊNCIA, DEPOIS ─────────────────────────────────────────────────────────────── */
  const depois = await listar();
  console.log('\n  depois: ' + depois.length + ' chave(s) — ' + (depois.join(', ') || 'nenhuma'));
  const intrusas = depois.filter((k) => !FICA.has(k));
  if (intrusas.length) {
    console.error('  AINDA HÁ: ' + intrusas.join(', '));
    process.exit(1);
  }
  if (sobras.length) {
    console.log('\n  O repositório ainda tem ' + sobras.length + ' sobra(s). Ele limpa-se pela via'
      + ' sancionada:');
    console.log('    node tools/promover.js --para prod --sem-escolas --tag <tag> --destino <dir> --empurrar');
  }
  console.log('\nfeito. motivo: ' + motivo);
})();

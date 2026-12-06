'use strict';

/**
 * ambiente-do-github.js — QUE REPOSITÓRIO é este (06/12/2026).
 *
 * O QUE ESTAVA ERRADO, e foi medido. O repositório do GitHub vivia **escrito à mão em 41 sítios** do
 * `motor/` — `dono: 'tmenegaz', repo: 'danca'` — em sete ficheiros. Enquanto houve um ambiente só,
 * isso era verdade por acidente. Com três, é falso em dois deles: o **beta** dispararia o workflow
 * no repositório da **leaf**, com o token da leaf, e escreveria lá o PO e o lançamento de um
 * professor que estava a ensaiar. Medido sem tocar no GitHub, trocando o parâmetro:
 *
 *     repo 'danca'      → o disparo vai para   /repos/tmenegaz/danca/actions/…
 *     repo 'danca-beta' → o disparo vai para   /repos/tmenegaz/danca-beta/actions/…
 *
 * O mecanismo sempre esteve certo. O valor passado é que não.
 *
 * ESTE MÓDULO NÃO FALA COM O GITHUB, e o `check-github-headers` tem de o saber. Ele não monta um
 * pedido, não lê um cabeçalho e não tem token: devolve DOIS NOMES. Por isso o endereço da API não
 * se escreve aqui, nem em comentário — o verificador procura aquele endereço no TEXTO do ficheiro
 * para decidir quem é que faz pedidos, e um docblock a citá-lo faria dele um falso positivo. Um
 * guarda que se engana ensina a ignorá-lo, e este já custou três defeitos.
 *
 * O PADRÃO JÁ EXISTIA, em dois sítios de quarenta e um: `env.GITHUB_DONO || 'tmenegaz'` e
 * `env.GITHUB_REPO || 'danca'` (`bastidores.js`, `linhas-de-base-repo.js`). Este módulo é esse
 * padrão, num sítio só, para os outros trinta e nove o poderem usar — e para uma prova poder
 * afirmar que nenhum literal voltou.
 *
 * PORQUE É QUE A OMISSÃO AINDA É `tmenegaz/danca`, e não uma falha. Uma omissão que lançasse
 * partiria a leaf — que é onde o trabalho acontece — a cada `env` sem as duas `var`. A omissão é o
 * repositório da leaf porque **a leaf é a origem**: um `env` sem configuração é, por definição, o
 * ambiente onde nada foi configurado ainda. O que impede a omissão de mentir é a prova: ela exige
 * que o `wrangler` de cada ambiente declare as duas `var`, e falha se um deles não declarar.
 *
 * A PORTA PARA O NODE LOCAL. `node.js` e `produtos.js` correm em Node, não num Worker: não têm
 * `env`, têm `process.env`. É a mesma pergunta com outro sítio onde a resposta vive, e por isso
 * `donoDoProcesso`/`repoDoProcesso` existem aqui e não numa segunda cópia da regra.
 */

/** O dono por omissão. É o dono da leaf, e é a origem de todas as promoções. */
const DONO_PADRAO = 'tmenegaz';

/** O repositório por omissão. É o da leaf — ver o cabeçalho: a omissão é a ORIGEM. */
const REPO_PADRAO = 'danca';

/** Uma `var` de ambiente, limpa. Vazio, `undefined`, `null` e espaços contam como ausentes. */
function limpo(valor) {
  const t = String(valor === undefined || valor === null ? '' : valor).trim();
  return t || null;
}

/**
 * O dono do GitHub para este `env` de Worker.
 * Lê `env.GITHUB_DONO`, e cai no padrão quando ela não existe.
 */
function donoDoGitHub(env) {
  return limpo(env && env.GITHUB_DONO) || DONO_PADRAO;
}

/** O repositório do GitHub para este `env` de Worker. Lê `env.GITHUB_REPO`. */
function repoDoGitHub(env) {
  return limpo(env && env.GITHUB_REPO) || REPO_PADRAO;
}

/**
 * O par, numa chamada — é o que 39 dos 41 sítios querem, e escrever as duas linhas em cada um
 * convidava a que um deles ficasse com metade.
 *
 *     const { dono, repo } = doGitHub(env);
 *     criarEscritorDePO({ token, dono, repo, ref: 'main' });
 */
function doGitHub(env) {
  return { dono: donoDoGitHub(env), repo: repoDoGitHub(env) };
}

/* ── A PONTE DE NODE (desenvolvimento) ─────────────────────────────────────────────────────────── */

function donoDoProcesso(ambiente) {
  return limpo((ambiente || process.env).GITHUB_DONO) || DONO_PADRAO;
}

function repoDoProcesso(ambiente) {
  return limpo((ambiente || process.env).GITHUB_REPO) || REPO_PADRAO;
}

function doProcesso(ambiente) {
  return { dono: donoDoProcesso(ambiente), repo: repoDoProcesso(ambiente) };
}

module.exports = {
  DONO_PADRAO, REPO_PADRAO,
  donoDoGitHub, repoDoGitHub, doGitHub,
  donoDoProcesso, repoDoProcesso, doProcesso,
};

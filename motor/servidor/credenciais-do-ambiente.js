'use strict';

/*
 * credenciais-do-ambiente.js — o nome do segredo, quando o ambiente lhe põe sufixo.
 *
 * O PROBLEMA, e é de nomes e não de permissões. Há duas convenções vivas neste projecto, e as duas
 * estão certas no seu sítio:
 *
 *   · no `.env` (scripts e deploy) o sufixo é OBRIGATÓRIO, porque os três tokens coabitam o mesmo
 *     ficheiro: `GITHUB_TOKEN_LEAF`, `_BETA`, `_PROD`;
 *   · no Worker e no `.dev.vars` o nome NÃO leva sufixo — `GITHUB_TOKEN` —, porque há um só token
 *     por Worker e o sufixo não serviria a ninguém.
 *
 * Medido a 07/12/2026: quem escreve `.dev.vars` de memória, depois de olhar o `.env`, escreve
 * `GITHUB_TOKEN_LEAF`, e o código lê `env.GITHUB_TOKEN`. O sintoma é o pior desta família — nada
 * falha alto: o `disparar` fica «best-effort», a leitura do monitor diz «sem GITHUB_TOKEN», e a
 * página continua a abrir. Um nome errado de credencial não dá erro; dá uma funcionalidade a menos.
 *
 * A REGRA, e ela é determinística (nunca «escolhe o primeiro que encontrar», que com dois segredos
 * escolheria por ordem de propriedade): vale o nome exato; se não existir, vale o sufixo do
 * `AMBIENTE` declarado; e só quando há UM sufixo possível é que ele é aceito sem ambiguidade.
 * Com dois sufixos e sem `AMBIENTE`, não se adivinha — e o valor fica ausente, que é como o código
 * já sabe dizer «não medi».
 */

/** As credenciais que podem chegar com o sufixo do ambiente. */
const NOMES = ['GITHUB_TOKEN', 'CLOUDFLARE_API_TOKEN'];

/** O `AMBIENTE` normalizado (`beta`), ou `''` quando não está declarado. */
function ambienteDeclarado(env) {
  return String((env && env.AMBIENTE) || '').trim().toLowerCase();
}

/**
 * Resolve um nome de credencial no `env`, tolerando o sufixo do ambiente.
 * @param {object} env
 * @param {string} nome      o nome exato (`GITHUB_TOKEN`)
 * @param {string} [sufixo]  o ambiente que se quer, quando há vários tokens no mesmo `env`
 *                           (`'PROD'`). Sem ele, dois candidatos são ambiguidade e não se adivinha.
 * @returns {string} o nome encontrado, ou o nome exato quando não há nenhum.
 */
function nomeDaCredencial(env, nome, sufixo) {
  if (!env) return nome;
  if (typeof env[nome] === 'string' && env[nome]) return nome;

  const sufixos = Object.keys(env)
    .filter((k) => new RegExp('^' + nome + '_[A-Z]+$').test(k))
    .filter((k) => typeof env[k] === 'string' && env[k]);
  if (!sufixos.length) return nome;

  /* O PEDIDO EXPLÍCITO GANHA. Um script que opera a produção sabe que é a produção — não tem de
   * esperar que exista um só candidato. É o caso de `escola/conferir-kv.js`, onde o `.env` tem os
   * três tokens e a escola vive na conta de produção. */
  const pedido = sufixo
    ? nome + '_' + String(sufixo).trim().toUpperCase()
    : (ambienteDeclarado(env) ? nome + '_' + ambienteDeclarado(env).toUpperCase() : '');
  if (pedido && sufixos.includes(pedido)) return pedido;

  /* Sem pedido e com um só candidato, ele é a resposta. Com dois, NÃO se adivinha: escolher por
   * ordem de propriedade daria o token da leaf à produção em metade das execuções. */
  return sufixos.length === 1 ? sufixos[0] : nome;
}

/**
 * Devolve um `env` em que os nomes exatos apontam para o valor encontrado.
 * Não muda o `env` recebido — o `workerd` entrega um objecto com bindings e não se lhe mexe. O que
 * sai daqui é um objecto novo, e o valor é a string (não é uma binding: nenhuma destas credenciais
 * é `KVNamespace` nem `Fetcher`).
 *
 * @param {object} env
 * @returns {object}
 */
function credenciaisDoAmbiente(env) {
  if (!env) return env;
  const resolvido = Object.assign({}, env);
  for (const nome of NOMES) {
    const encontrado = nomeDaCredencial(env, nome);
    if (encontrado !== nome && !resolvido[nome]) resolvido[nome] = env[encontrado];
  }
  return resolvido;
}


/**
 * O ambiente a que um namespace de KV pertence, lido do `.env` (`CLOUDFLARE_KV_ID_<AMB>`).
 *
 * É o que evita o pior par possível: um script a ler a configuração do disco (que descreve ESTE
 * ambiente) com a credencial de OUTRO. O sintoma não é um erro claro — é «namespace not found», que
 * se lê como «a escola não tem dados». Medido a 07/12/2026, na primeira versão desta correcção.
 *
 * @param {string} namespaceId
 * @param {object} env
 * @returns {string} `'LEAF'`, `'BETA'`, `'PROD'` ou `''` quando não se sabe.
 */
function ambienteDoNamespace(namespaceId, env) {
  const id = String(namespaceId || '').trim();
  if (!id || !env) return '';
  for (const chave of Object.keys(env)) {
    const m = /^CLOUDFLARE_KV_ID_([A-Z]+)$/.exec(chave);
    if (m && String(env[chave] || '').trim() === id) return m[1];
  }
  return '';
}

module.exports = { credenciaisDoAmbiente, nomeDaCredencial, ambienteDoNamespace, NOMES };

'use strict';

/**
 * acessos.js — O LINK QUE ABRE UM APARELHO, ligado ao KV (10/12/2026).
 *
 * ── O QUE ESTE FICHEIRO ACRESCENTA AO `liberacao.js` ───────────────────────────────────────────
 *
 * Nada de regra. O `motor/nucleo/liberacao.js` já sabe criar o registo, dizer o estado, abrir e
 * revogar — e está provado em 72 asserções. O que faltava era o **fio**: alguém que gerasse o
 * token, calculasse o hash, lesse e escrevesse a lista, e carimbasse a hora. É isso que está aqui,
 * e é só isso.
 *
 * A separação é a mesma do resto da casa: o núcleo decide (puro, provado sem bancada), o servidor
 * liga. Uma regra que morasse aqui não seria medida pelo `provar-a-liberacao-de-acesso`, e uma
 * segunda cópia da regra divergiria no dia em que a primeira mudasse.
 *
 * ── PORQUE É QUE A LISTA VIVE DEBAIXO DOS PREFIXOS DA ESCOLA ──────────────────────────────────
 *
 * `bastidores/<escola>/acessos`. É o mesmo sítio das outras chaves da escola, e a razão é do
 * expurgo: `prefixosDaEscola()` devolve `[escola + '/', 'bastidores/' + escola + '/']`, e o expurgo
 * enumera esses dois. Uma lista de acessos guardada fora deles **sobreviveria à escola** — ficaria
 * um registo com nome, e-mail e telefone de uma pessoa que pediu acesso a uma escola que já não
 * existe, e o IP do aparelho dela.
 *
 * ── O ÚNICO SÍTIO DO SISTEMA ONDE UM IP É ESCRITO ────────────────────────────────────────────
 *
 * `abrirLink` recebe a rede do pedido e grava-a em dois lugares, e são os dois necessários:
 *
 *   1. **no registo** (`redeDoAcesso`) — é a prova do que se autorizou: «este aparelho, neste
 *      endereço, a partir de hoje». Sem ela o registo diria que alguém entrou e não diria de onde,
 *      e a autorização não teria o que autorizar;
 *   2. **na lista de endereços da escola** (`bastidores/<escola>/ips`) — é ela que a 0a consulta.
 *      Esta lista tem **duas espécies de linha**, e a distinção é a do §5 do plano: a **casa** (a
 *      rede da escola, sem prazo) e o **aparelho** (uma vaga, com prazo e com a pessoa a quem foi
 *      dada). Sem as duas, revogar uma vaga apagaria a rede da escola.
 *
 * **Nenhum registo de acessos é feito.** Não há histórico de quem andou onde: há um link que alguém
 * abriu, e o endereço de onde o abriu — como prova do que foi autorizado.
 */

const segredo = require('../nucleo/segredo.js');
const liberacao = require('../nucleo/liberacao.js');

/** O prefixo das chaves da escola — o mesmo do resto dos Bastidores, e o que o expurgo enumera. */
const RAIZ = 'bastidores';

const chaveDosAcessos = (escola) => RAIZ + '/' + String(escola || '').trim() + '/acessos';
const chaveDosIps = (escola) => RAIZ + '/' + String(escola || '').trim() + '/ips';

/** A leitura tolerante: um valor estragado é uma lista vazia, e não uma excepção. */
function lerLista(bruto) {
  if (!bruto) return [];
  try {
    const dados = typeof bruto === 'string' ? JSON.parse(bruto) : bruto;
    return Array.isArray(dados) ? dados.filter((x) => x && typeof x === 'object') : [];
  } catch (erro) {
    return [];
  }
}

async function lerBruto(kv, chave) {
  if (!kv || typeof kv.get !== 'function') return { ok: false, erro: 'não há armazenamento neste ambiente' };
  try {
    return { ok: true, valor: await kv.get(chave) };
  } catch (erro) {
    return { ok: false, erro: 'não foi possível ler agora' };
  }
}

async function gravar(kv, chave, lista) {
  if (!kv || typeof kv.put !== 'function') return { ok: false, erro: 'não há armazenamento neste ambiente' };
  try {
    await kv.put(chave, JSON.stringify(lista));
    return { ok: true };
  } catch (erro) {
    return { ok: false, erro: 'não foi possível gravar agora' };
  }
}

/** Os registos de acesso de uma escola. `ok: false` quando a leitura falhou — e isso não é «vazio». */
async function lerAcessos(kv, escola) {
  const lido = await lerBruto(kv, chaveDosAcessos(escola));
  if (!lido.ok) return { ok: false, erro: lido.erro, lista: [] };
  return { ok: true, lista: lerLista(lido.valor) };
}

/** Os endereços autorizados de uma escola — as duas espécies de linha do §5 do plano. */
async function lerIps(kv, escola) {
  const lido = await lerBruto(kv, chaveDosIps(escola));
  if (!lido.ok) return { ok: false, erro: lido.erro, lista: [] };
  return { ok: true, lista: lerLista(lido.valor) };
}

/**
 * CRIA UM LINK. O token nasce AQUI, aparece uma vez, e o KV guarda só o hash.
 *
 * A ORDEM NÃO É NEGOCIÁVEL: o token nasce, o hash calcula-se, o registo valida-se com o hash na
 * mão, e só depois se acrescenta à lista. Um registo criado sem hash seria uma linha que nunca abre
 * nada — e o plano é explícito: sem hash, não se guarda.
 */
async function criarLink({ kv, escola, corpo, quando }) {
  const e = String(escola || '').trim();
  if (!e) return { ok: false, erros: [{ campo: 'escola', erro: 'não se sabe de que escola é este acesso' }] };
  const agora = String(quando || new Date().toISOString());
  const token = segredo.novoToken();
  const hash = await segredo.hashDoToken(liberacao.AMBITO, token);

  const criado = liberacao.criar(corpo || {}, { escola: e, hash, quando: agora });
  if (!criado.ok) return criado;

  const lido = await lerAcessos(kv, e);
  if (!lido.ok) return { ok: false, erros: [{ campo: 'armazenamento', erro: lido.erro }] };

  /* O TECTO DE REGISTOS, e o que ele faz: corta os mais ANTIGOS. Um tecto que recusasse o link novo
   * fecharia a porta a quem precisa dela hoje por causa de um link de há um ano. */
  const lista = [criado.registo].concat(lido.lista).slice(0, liberacao.MAXIMO_DE_REGISTOS);
  const gravado = await gravar(kv, chaveDosAcessos(e), lista);
  if (!gravado.ok) return { ok: false, erros: [{ campo: 'armazenamento', erro: gravado.erro }] };

  return { ok: true, token, registo: criado.registo };
}

/**
 * ABRE O LINK — e é o único sítio do sistema onde um IP é escrito.
 *
 * O `token` chega do caminho; o registo é achado pelo **hash** (o token em claro nunca é comparado
 * nem guardado). Não achado → `inexistente`, e a resposta não diz se ele existe noutro sítio.
 *
 * `rede` vem de quem mediu o pedido (`{ ip, asn, colo, pais }`), e vem de FORA deste ficheiro: o
 * motor não sabe de onde veio um pedido, e é a fronteira de rede que sabe.
 */
async function abrirLink({ kv, escola, token, rede, quando }) {
  const e = String(escola || '').trim();
  const t = String(token || '').trim();
  if (!e || !t) return { ok: false, estado: 'inexistente' };

  const lido = await lerAcessos(kv, e);
  if (!lido.ok) return { ok: false, estado: 'leitura-falhou', erro: lido.erro };

  const hash = await segredo.hashDoToken(liberacao.AMBITO, t);
  const i = lido.lista.findIndex((a) => a && a.tokenHash === hash);
  if (i === -1) return { ok: false, estado: 'inexistente' };

  const atual = lido.lista[i];
  const agora = String(quando || new Date().toISOString());
  const aberto = liberacao.abrir(atual, rede, agora);
  if (!aberto.ok) {
    /* O QUE JÁ NÃO ABRE NÃO SE REESCREVE. Um link usado, expirado ou revogado devolve o seu estado e
     * a lista fica como está — escrevê-la outra vez abriria a janela de consistência do KV (uma
     * escrita a reescrever o que outra acabou de gravar) sem mudar nada. */
    return { ok: false, estado: aberto.estado, registo: atual };
  }

  const lista = lido.lista.slice();
  lista[i] = aberto.registo;
  const gravado = await gravar(kv, chaveDosAcessos(e), lista);
  if (!gravado.ok) return { ok: false, estado: 'leitura-falhou', erro: gravado.erro };

  /* A VAGA ENTRA NA LISTA DE ENDEREÇOS DA ESCOLA. Se esta escrita falhar, o link fica aberto e o
   * registo guarda a rede — mas a 0a não veria o aparelho, e a pessoa continuaria sem entrar. É por
   * isso que a falha é DITA (`ok: false`), e não engolida: uma página a dizer «acesso liberado»
   * sobre um endereço que ninguém autorizou seria a mentira que este mecanismo existe para não
   * contar. */
  const posto = await anotarOAparelho({ kv, escola: e, registo: aberto.registo, quando: agora });
  if (!posto.ok) return { ok: false, estado: 'lista-nao-gravada', erro: posto.erro, registo: aberto.registo };

  return { ok: true, registo: aberto.registo };
}

/**
 * A VAGA NA LISTA DE ENDEREÇOS — uma linha de espécie `aparelho`.
 *
 * A LINHA DIZ DE QUEM É, e não é zelo: é o que responde, seis meses depois, «porque é que este
 * endereço estava autorizado?». Guarda o nome da pessoa e o id do acesso, e não a lista inteira dos
 * dados dela (o e-mail e o telefone vivem no registo, que é o sítio próprio).
 *
 * **O MESMO IP DUAS VEZES NÃO SÃO DUAS VAGAS.** Um segundo link aberto da mesma rede acrescenta
 * informação à linha que existe (a pessoa nova, o acesso novo) em vez de criar uma vaga a mais —
 * caso contrário duas pessoas no mesmo escritório gastariam duas das quatro vagas do mesmo
 * endereço.
 */
async function anotarOAparelho({ kv, escola, registo, quando }) {
  const lido = await lerIps(kv, escola);
  if (!lido.ok) return { ok: false, erro: lido.erro };
  const rede = (registo && registo.redeDoAcesso) || {};
  const ip = String(rede.ip || '').trim();
  if (!ip) return { ok: false, erro: 'o registo ficou sem endereço' };

  const em = String(quando || new Date().toISOString());
  const pessoa = (registo && registo.pessoa) || {};
  const lista = lido.lista.slice();
  const i = lista.findIndex((l) => l && String(l.rede || '') === ip);

  if (i === -1) {
    lista.push({
      rede: ip,
      tipo: 'aparelho',
      desde: em,
      expiraEm: (registo && registo.expiraEm) || null,
      acesso: (registo && registo.id) || null,
      pessoas: [{ nome: String(pessoa.nome || ''), em }],
    });
  } else {
    const linha = lista[i];
    const pessoas = Array.isArray(linha.pessoas) ? linha.pessoas.slice() : [];
    if (!pessoas.some((p) => p && String(p.nome || '') === String(pessoa.nome || ''))) {
      pessoas.push({ nome: String(pessoa.nome || ''), em });
    }
    lista[i] = Object.assign({}, linha, {
      /* A ESPÉCIE NÃO SE PROMOVE A `casa`: uma rede que já era da escola continua a ser da escola,
       * e uma que foi autorizada por link continua a ser um aparelho — mesmo que o mesmo IP apareça
       * outra vez por outra via. */
      expiraEm: (registo && registo.expiraEm) || linha.expiraEm || null,
      acesso: (registo && registo.id) || linha.acesso || null,
      pessoas,
    });
  }

  /* A LISTA TEM UM TECTO, e o mesmo critério dos registos: cortam-se os aparelhos mais antigos.
   * A CASA NÃO SE CORTA — a rede da escola não expira, e tirá-la fecharia a porta a quem está
   * dentro. */
  const casa = lista.filter((l) => l && l.tipo === 'casa');
  const aparelhos = lista.filter((l) => !l || l.tipo !== 'casa')
    .sort((a, b) => String(b && b.desde || '').localeCompare(String(a && a.desde || '')))
    .slice(0, liberacao.MAXIMO_DE_ACESSOS);
  const final = casa.concat(aparelhos);

  const gravado = await gravar(kv, chaveDosIps(escola), final);
  return gravado.ok ? { ok: true, lista: final } : { ok: false, erro: gravado.erro };
}

/** REVOGA — e a revogação tira também a vaga da lista de endereços. */
async function revogarLink({ kv, escola, id, motivo, quando }) {
  const e = String(escola || '').trim();
  const alvo = String(id || '').trim();
  if (!e || !alvo) return { ok: false, erro: 'não há acesso com este id' };

  const lido = await lerAcessos(kv, e);
  if (!lido.ok) return { ok: false, erro: lido.erro };
  const i = lido.lista.findIndex((a) => a && a.id === alvo);
  if (i === -1) return { ok: false, erro: 'esse acesso já não está na lista' };

  const feito = liberacao.revogar(lido.lista[i], quando, motivo);
  if (!feito.ok) return feito;
  if (!feito.mudou) return { ok: true, mudou: false, registo: feito.registo };

  const lista = lido.lista.slice();
  lista[i] = feito.registo;
  const gravado = await gravar(kv, chaveDosAcessos(e), lista);
  if (!gravado.ok) return { ok: false, erro: gravado.erro };

  /* A VAGA SAI. E sai só a vaga: o mesmo endereço pode ter outra pessoa autorizada por outro link,
   * e a rede da escola nunca depende disto (a linha de espécie `casa` não é tocada). */
  const ip = String((feito.registo.redeDoAcesso || {}).ip || '').trim();
  if (ip) {
    const ips = await lerIps(kv, e);
    if (ips.ok) {
      const outra = ips.lista.filter((l) => !(l && l.tipo === 'aparelho'
        && String(l.acesso || '') === alvo));
      if (outra.length !== ips.lista.length) await gravar(kv, chaveDosIps(e), outra);
    }
  }

  return { ok: true, mudou: true, registo: feito.registo };
}

/** A lista pronta para a tela: sem o hash, sem o token, e com o estado já resolvido. */
function paraATela(lista, agora) {
  const arr = Array.isArray(lista) ? lista : [];
  return arr.map((a) => {
    const visto = liberacao.estadoDoRegisto(a, agora);
    return {
      id: a.id,
      pessoa: a.pessoa || {},
      motivo: a.motivo || null,
      criadoEm: a.criadoEm || null,
      expiraEm: a.expiraEm || null,
      abertoEm: a.abertoEm || null,
      redeDoAcesso: a.redeDoAcesso || null,
      revogadoEm: a.revogadoEm || null,
      estado: visto.estado,
      frase: liberacao.fraseDoEstado(visto.estado),
    };
  });
}

module.exports = {
  RAIZ,
  chaveDosAcessos,
  chaveDosIps,
  lerLista,
  lerAcessos,
  lerIps,
  criarLink,
  abrirLink,
  revogarLink,
  anotarOAparelho,
  paraATela,
};

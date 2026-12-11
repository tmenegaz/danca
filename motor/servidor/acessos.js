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
const portaoDeRedeNucleo = require('../nucleo/portao-de-rede.js');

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

/* ═══════════════ O PORTÃO DA REDE — a 0a (11/12/2026) ═══════════════
 *
 * A REGRA é do núcleo (`motor/nucleo/portao-de-rede.js`): normalizar, escolher as linhas que
 * autorizam, decidir. Aqui está só o fio: ler a lista da escola e entregar a decisão pronta.
 *
 * O MOTIVO VAI JUNTO (`motivo`, `casas`), e não é enfeite de diagnóstico: é ele que a página do
 * painel mostra e que a prova mede. Uma decisão sem motivo obriga a adivinhar se a escola está
 * aberta porque não tem lista, porque a leitura falhou, ou porque está fechada — três estados
 * diferentes com a mesma cara.
 *
 * `escola` vazia devolve `passa: true, motivo: 'sem-escola'`: um pedido a que nenhuma escola
 * reclamou não tem lista para consultar, e quem o trata é a ponte (que já responde 404 antes de
 * aqui chegar). Inventar uma decisão para esse caso seria decidir sobre nada.
 */
async function portaoDeRede({ kv, escola, ip }) {
  const e = String(escola || '').trim();
  if (!e) return { passa: true, motivo: 'sem-escola', casas: 0 };
  const lido = await lerIps(kv, e);
  const decisao = portaoDeRedeNucleo.decidir({ lista: lido.lista, leu: lido.ok, ip });
  if (!lido.ok) decisao.erro = lido.erro;
  return decisao;
}

/**
 * AUTORIZAR A REDE DA ESCOLA — a linha de espécie `casa`, escrita em dois actos: a criação da
 * escola (automática, com o endereço de quem a criou) e o painel da raiz (à mão, com o que ela
 * escrever).
 *
 * **O MESMO ENDEREÇO DUAS VEZES NÃO SÃO DUAS LINHAS.** Acrescentar uma casa que já lá está
 * devolve a lista como está, com `mudou: false` — sem isso, criar a escola duas vezes na mesma
 * rede, ou carregar duas vezes no botão do painel, encheria a lista com cópias da mesma rede, e
 * apagar uma não a apagaria.
 *
 * O QUE ACONTECE ÀS LINHAS DE APARELHO DO MESMO ENDEREÇO: **ficam**, e a casa passa a estar ao
 * lado delas. As duas dizem coisas diferentes («esta rede é da escola» / «deste sítio alguém abriu
 * um link»), e a segunda não é apagada por a primeira existir. Quem manda no portão é a casa.
 */
async function autorizarCasa({ kv, escola, ip, quando, origem, asn, org, pais, nota }) {
  const e = String(escola || '').trim();
  if (!e) return { ok: false, erro: 'não se sabe de que escola é esta rede' };
  const linha = portaoDeRedeNucleo.linhaDaCasa({ ip, quando, origem, asn, org, pais, nota });
  if (!linha) return { ok: false, erro: 'não há endereço a autorizar' };

  const lido = await lerIps(kv, e);
  if (!lido.ok) return { ok: false, erro: lido.erro, lista: [] };

  /* A COMPARAÇÃO É PELA CHAVE, e não pelo texto (11/12/2026): um IPv6 autorizado pela interface de
   * hoje e outra vez pela de amanhã — depois de as *privacy extensions* rodarem — é a MESMA rede, e
   * duas linhas para ela seriam duas linhas a manter. Só o IPv6 tem chave alargada; o IPv4 compara
   * exato, e a razão está em `portao-de-rede.chaveDaRede`. */
  const chaveNova = portaoDeRedeNucleo.chaveDaRede(linha.rede);
  const lista = lido.lista.slice();
  const i = lista.findIndex((l) => l && l.tipo === 'casa'
    && portaoDeRedeNucleo.chaveDaRede(l.rede) === chaveNova);
  if (i !== -1) return { ok: true, mudou: false, linha: lista[i], lista };

  lista.push(linha);
  const gravado = await gravar(kv, chaveDosIps(e), lista);
  if (!gravado.ok) return { ok: false, erro: gravado.erro, lista: lido.lista };
  return { ok: true, mudou: true, linha, lista };
}

/**
 * TIRAR A REDE DA ESCOLA — e **só a casa**. Um endereço que seja, ao mesmo tempo, a rede da
 * escola e o sítio de onde se abriu um link de aluno perde a primeira linha e mantém a segunda: a
 * vaga do aparelho é outra coisa, e apagá-la junto tiraria o acesso de quem não pediu nada.
 *
 * Tirar a ÚLTIMA casa deixa a lista **sem casas** — e uma lista sem casas é uma escola ABERTA, como
 * uma que nunca teve nenhuma. É a decisão da `decidir` (ver o núcleo), e é a razão de o painel ter
 * de dizer isso por palavras em vez de deixar a pessoa descobrir.
 */
async function removerCasa({ kv, escola, ip }) {
  const e = String(escola || '').trim();
  if (!e) return { ok: false, erro: 'não se sabe de que escola é esta rede' };
  const alvo = portaoDeRedeNucleo.chaveDaRede(ip);
  if (!alvo) return { ok: false, erro: 'não há endereço a remover' };

  const lido = await lerIps(kv, e);
  if (!lido.ok) return { ok: false, erro: lido.erro, lista: [] };

  const lista = lido.lista.filter((l) => !(l && l.tipo === 'casa'
    && portaoDeRedeNucleo.chaveDaRede(l.rede) === alvo));
  if (lista.length === lido.lista.length) {
    return { ok: false, mudou: false, erro: 'esse endereço não está na lista da escola', lista: lido.lista };
  }
  const gravado = await gravar(kv, chaveDosIps(e), lista);
  if (!gravado.ok) return { ok: false, erro: gravado.erro, lista: lido.lista };
  return { ok: true, mudou: true, lista };
}

/**
 * A LISTA DE ALUNAS PARA O SELETOR — «vai aparecendo em uma lista o nome da pessoa, traço e o CPF».
 *
 * A razão de existir é a que ela deu, e é operacional: *«vai ser muito difícil saber o CPF da aluna e
 * ter que digitar o CPF da aluna»*. A secretaria conhece o **nome** (que no sistema é o apelido) e
 * não o CPF; obrigá-la a digitar o número para pedir um acesso seria transformar uma chave interna
 * numa pergunta ao balcão.
 *
 * **O CPF SAI MASCARADO, e é a única forma de ele sair.** Três primeiros e três últimos dígitos, o
 * meio tapado — chega para distinguir quatro «Maria Júlia» e não chega para ser um CPF. E o número
 * completo **não sai daqui**: quem cria o link resolve a aluna pelo `id`, e o registo do pedido
 * guarda o `id` e o apelido, nunca o CPF.
 *
 * SÓ AS ATIVAS — quem saiu da escola não recebe acesso a um relatório que deixou de ser escrito.
 */
async function alunasParaOSeletor({ kv, escola }) {
  const e = String(escola || '').trim();
  if (!e) return { ok: false, erro: 'não se sabe de que escola é esta lista', alunas: [] };

  const lido = await lerBruto(kv, RAIZ + '/' + e + '/alunas');
  if (!lido.ok) return { ok: false, erro: lido.erro, alunas: [] };

  const registos = lerLista(lido.valor);
  const alunas = registos
    .filter((r) => r && !r.desligadaEm)
    .map((r) => ({
      id: String(r.id || '').trim(),
      apelido: String(r.apelido || '').trim(),
      cpfMascarado: liberacao.mascararCpf(r.cpf),
      telefone: String(r.telefone || '').trim(),
    }))
    .filter((a) => a.id && a.apelido)
    /* POR NOME, e o desempate é o id: a lista é para ser lida de cima para baixo à procura de um
     * nome conhecido, e uma ordem que muda entre pedidos faria a pessoa procurar duas vezes. */
    .sort((a, b) => a.apelido.localeCompare(b.apelido, 'pt-BR') || a.id.localeCompare(b.id));

  return { ok: true, alunas };
}

/**
 * A ALUNA, ACHADA PELO `id` — o caminho que o seletor usa.
 *
 * **O `id` E NÃO O CPF, e é a decisão de 10/12.** O seletor conhece o `id` de cada linha e o CPF só
 * mascarado; mandar o CPF de volta obrigaria a tela a ter o número, que é exactamente o que não se
 * quer. E o `id` é melhor chave do que o CPF para este uso: não muda quando o CPF é corrigido, e não
 * é um dado sensível que viaje num pedido.
 *
 * O que a rota confirma é que o `id` é de uma aluna **desta** escola e **activa**: um pedido com um
 * id inventado não vira link.
 */
async function alunaPorId({ kv, escola, id }) {
  const e = String(escola || '').trim();
  if (!e) return { ok: false, erro: 'não se sabe de que escola é esta aluna' };

  const alvo = String(id == null ? '' : id).trim();
  if (!alvo) return { ok: false, campo: 'alunaId', erro: 'escolha a aluna na lista — é ela que diz de quem é o relatório' };

  const lido = await lerBruto(kv, RAIZ + '/' + e + '/alunas');
  if (!lido.ok) return { ok: false, erro: lido.erro };

  const achada = lerLista(lido.valor).find((r) => r && !r.desligadaEm && String(r.id || '').trim() === alvo);
  if (!achada) {
    return {
      ok: false, campo: 'alunaId',
      erro: 'essa aluna já não está nesta escola — escolha outra na lista',
    };
  }

  return { ok: true, aluna: { id: alvo, apelido: String(achada.apelido || '').trim() } };
}

/**
 * A ALUNA, ACHADA PELO CPF — o caminho de RECURSO, e ainda é preciso.
 *
 * O seletor é o caminho normal, mas há dois casos em que ele não serve: a lista não abriu (fora do
 * Estúdio, onde o bilhete não existe) e a aluna é nova, cadastrada depois de a página abrir. Nesses
 * dois, quem sabe o CPF escreve-o. A regra é a de sempre, e vale a pena dizê-la: **é a mesma função
 * que decide**, e não uma segunda cópia dela.
 *
 * «Tem que ancorar em Aluna, porque a aluna ela pode estar em mais de uma turma, mais de um
 * professor, mais de uma modalidade. […] Eu acho que é o CPF. Eu acho que é assim que a gente
 * consegue saber como é que vai liberar, pelo CPF que tá cadastrado da aluna.»
 *
 * E é: o CPF é **obrigatório** no cadastro desde 18/11/2026 (`bastidores.js`, as duas portas), é
 * **único entre as alunas ativas** (a rota recusa o repetido com o nome da dona), e é a chave que
 * liga as passagens da mesma pessoa. O `id`, esse, é derivado do apelido e nasce um por passagem —
 * serve para o registo, não para encontrar a pessoa.
 *
 * **O QUE AQUI SE DEVOLVE É O PAR `{ id, apelido }`, E NUNCA O CPF.** O CPF é a chave com que ela
 * encontra a aluna; o link não o carrega, pela mesma razão que a §5.2 dá para o `alunaId`: um dado
 * no endereço é um dado que se forja. Quem chama pode mostrá-lo na tela; o registo do acesso não o
 * guarda.
 *
 * **SÓ AS ATIVAS.** Quem saiu da escola (`desligadaEm`) não recebe link: o relatório dela deixou de
 * estar a ser escrito, e um link novo para quem já saiu abriria uma página que não muda.
 */
async function alunaPorCpf({ kv, escola, cpf }) {
  const e = String(escola || '').trim();
  if (!e) return { ok: false, erro: 'não se sabe de que escola é esta aluna' };

  const escrito = String(cpf == null ? '' : cpf).trim();
  if (!escrito) return { ok: false, campo: 'alunaCpf', erro: 'informe o CPF da aluna — é por ele que se sabe de quem é o relatório' };

  const cadastro = require('../nucleo/cadastro-da-escola.js');
  const normalizado = cadastro.normalizarCpf(escrito, { de: 'CPF da aluna' });
  if (!normalizado.ok) return { ok: false, campo: 'alunaCpf', erro: normalizado.erro };

  const lido = await lerBruto(kv, RAIZ + '/' + e + '/alunas');
  if (!lido.ok) return { ok: false, erro: lido.erro };

  const registos = lerLista(lido.valor);
  /* A COMPARAÇÃO É PELOS DÍGITOS. O cadastro grava o CPF normalizado, mas há registos antigos com a
   * pontuação que a pessoa escreveu — e um CPF formatado contra um normalizado é uma diferença de
   * três caracteres que faria a direção ler «não há aluna com este CPF» sobre uma aluna que está
   * ali à frente. */
  const digitos = (v) => String(v == null ? '' : v).replace(/\D/g, '');
  const achada = registos.find((r) => r && !r.desligadaEm && r.cpf
    && digitos(r.cpf) === normalizado.valor);
  if (!achada) {
    return {
      ok: false, campo: 'alunaCpf',
      erro: 'não há aluna nesta escola com o CPF ' + normalizado.valor + ' — confira o número, ou cadastre a aluna primeiro',
    };
  }

  /* UM REGISTO SEM `id` É ANTERIOR AO CPF OBRIGATÓRIO (18/11/2026), portanto não devia ter chegado
   * aqui. Se chegar, é uma inconsistência e diz-se — inventar um id derivado do apelido seria
   * duplicar aqui a regra que o `bastidores.js` aplica lá. */
  const id = String(achada.id || '').trim();
  if (!id) {
    return { ok: false, erro: 'o registo desta aluna é antigo e não tem identificador — abra a ficha dela no Estúdio e grave-a outra vez' };
  }

  return { ok: true, aluna: { id, apelido: String(achada.apelido || '').trim() }, cpf: normalizado.valor };
}

/**
 * CRIA UM LINK. O token nasce AQUI, aparece uma vez, e o KV guarda só o hash.
 *
 * **E O CÓDIGO NASCE AQUI TAMBÉM, pela mesma razão** (10/12/2026): aparece uma vez, ao lado do link,
 * para ela poder mandar os dois; o KV guarda só o hash, salgado com o hash do token
 * (`liberacao.hashDoCodigo`). Um código guardado em claro seria um código que qualquer leitura do
 * KV entrega.
 *
 * A ORDEM NÃO É NEGOCIÁVEL: o token nasce, os dois hashes calculam-se, o registo valida-se com eles
 * na mão, e só depois se acrescenta à lista. Um registo criado sem hash seria uma linha que nunca
 * abre nada — e o plano é explícito: sem hash, não se guarda.
 */
async function criarLink({ kv, escola, corpo, aluna, quando }) {
  const e = String(escola || '').trim();
  if (!e) return { ok: false, erros: [{ campo: 'escola', erro: 'não se sabe de que escola é este acesso' }] };
  const agora = String(quando || new Date().toISOString());
  const token = segredo.novoToken();
  const hash = await segredo.hashDoToken(liberacao.AMBITO, token);
  const codigo = liberacao.novoCodigo();
  const codigoHash = await liberacao.hashDoCodigo(hash, codigo);

  const criado = liberacao.criar(corpo || {}, { escola: e, hash, codigoHash, aluna, quando: agora });
  if (!criado.ok) return criado;

  const lido = await lerAcessos(kv, e);
  if (!lido.ok) return { ok: false, erros: [{ campo: 'armazenamento', erro: lido.erro }] };

  /* O TECTO DE REGISTOS, e o que ele faz: corta os mais ANTIGOS. Um tecto que recusasse o link novo
   * fecharia a porta a quem precisa dela hoje por causa de um link de há um ano. */
  const lista = [criado.registo].concat(lido.lista).slice(0, liberacao.MAXIMO_DE_REGISTOS);
  const gravado = await gravar(kv, chaveDosAcessos(e), lista);
  if (!gravado.ok) return { ok: false, erros: [{ campo: 'armazenamento', erro: gravado.erro }] };

  return { ok: true, token, codigo, registo: criado.registo };
}

/**
 * ABRE O LINK — e é o único sítio do sistema onde um IP é escrito.
 *
 * O `token` chega do caminho; o registo é achado pelo **hash** (o token em claro nunca é comparado
 * nem guardado). Não achado → `inexistente`, e a resposta não diz se ele existe noutro sítio.
 *
 * `rede` vem de quem mediu o pedido (`{ ip, asn, colo, pais }`), e vem de FORA deste ficheiro: o
 * motor não sabe de onde veio um pedido, e é a fronteira de rede que sabe.
 *
 * `codigo` é o que a pessoa digitou, e `aparelho` é o id que veio no cookie. Os dois são opcionais
 * aqui e é o núcleo que decide: com o aparelho na lista, entra sem código; sem aparelho, o código é
 * obrigatório — e o hash dele é calculado **aqui**, porque o núcleo não calcula, compara.
 */
async function abrirLink({ kv, escola, token, rede, codigo, aparelho, quando }) {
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
  const calculado = codigo ? await liberacao.hashDoCodigo(hash, codigo) : '';
  const aberto = liberacao.abrir(atual, {
    rede, aparelho, codigoHash: calculado,
  }, agora);

  if (!aberto.ok) {
    /* O QUE JÁ NÃO ABRE NÃO SE REESCREVE — COM UMA EXCEPÇÃO, e ela é o contador.
     *
     * Um link revogado ou cheio devolve o seu estado e a lista fica como está: escrevê-la outra vez
     * abriria a janela de consistência do KV (uma escrita a reescrever o que outra acabou de gravar)
     * sem mudar nada. **Mas o código errado tem de ser contado**, senão o tecto de dez tentativas
     * seria decoração — e é ele que impede um link reencaminhado de ser aberto por tentativa. */
    if (aberto.estado === 'codigo-errado' && aberto.registo) {
      const contada = lido.lista.slice();
      contada[i] = aberto.registo;
      await gravar(kv, chaveDosAcessos(e), contada);
    }
    return {
      ok: false, estado: aberto.estado, registo: aberto.registo || atual, quantos: aberto.quantos,
    };
  }

  /* UM APARELHO CONHECIDO NÃO GASTA VAGA NEM ESCREVE NADA. O `aberto.registo` é o mesmo objecto que
   * veio da lista; gravar aqui seria uma escrita por cada abertura, e o KV é eventualmente
   * consistente — duas escritas seguidas podem apagar-se uma à outra. */
  if (!aberto.novo) {
    return { ok: true, novo: false, aparelho: aberto.aparelho, registo: atual };
  }

  const lista = lido.lista.slice();
  lista[i] = aberto.registo;
  const gravado = await gravar(kv, chaveDosAcessos(e), lista);
  if (!gravado.ok) return { ok: false, estado: 'leitura-falhou', erro: gravado.erro };

  const novos = liberacao.aparelhosDe(aberto.registo);
  const este = novos.find((a) => a.id === aberto.aparelho) || {};

  /* A VAGA ENTRA NA LISTA DE ENDEREÇOS DA ESCOLA. Se esta escrita falhar, o link fica autorizado e o
   * registo guarda a rede — mas a 0a não veria o aparelho, e a pessoa continuaria sem entrar. É por
   * isso que a falha é DITA (`ok: false`), e não engolida: uma página a dizer «acesso liberado» sobre
   * um endereço que ninguém autorizou seria a mentira que este mecanismo existe para não contar. */
  const posto = await anotarOAparelho({
    kv, escola: e, registo: aberto.registo, ip: este.ip, quando: agora,
  });
  if (!posto.ok) return { ok: false, estado: 'lista-nao-gravada', erro: posto.erro, registo: aberto.registo };

  return { ok: true, novo: true, aparelho: aberto.aparelho, registo: aberto.registo };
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
async function anotarOAparelho({ kv, escola, registo, ip, quando }) {
  const lido = await lerIps(kv, escola);
  if (!lido.ok) return { ok: false, erro: lido.erro };
  const ende = String((ip || (registo && registo.redeDoAcesso && registo.redeDoAcesso.ip) || '')).trim();
  if (!ende) return { ok: false, erro: 'o registo ficou sem endereço' };

  const em = String(quando || new Date().toISOString());
  const pessoa = (registo && registo.pessoa) || {};
  const lista = lido.lista.slice();
  const i = lista.findIndex((l) => l && String(l.rede || '') === ende);

  if (i === -1) {
    lista.push({
      rede: ende,
      tipo: 'aparelho',
      desde: em,
      /* SEM PRAZO DESDE 10/12 (D4'): a linha deixou de expirar porque o link deixou de expirar. O
       * campo fica com `null` e não desaparece — quem lê a lista precisa de saber que a ausência de
       * prazo é uma decisão, e não um dado que se perdeu. */
      expiraEm: null,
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
      expiraEm: linha.expiraEm || null,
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
  const ips = await lerIps(kv, e);
  if (ips.ok) {
    const outra = ips.lista.filter((l) => !(l && l.tipo === 'aparelho'
      && String(l.acesso || '') === alvo));
    if (outra.length !== ips.lista.length) await gravar(kv, chaveDosIps(e), outra);
  }

  return { ok: true, mudou: true, registo: feito.registo };
}

/**
 * TIRA UM APARELHO — a operação «remover» da §10.4, e não «atualizar», que não existe.
 *
 * `aparelho` é o id que vai no cookie. Remover apaga a vaga e **acrescenta um elo** ao histórico, com
 * data: o passado acrescenta-se, não se reescreve.
 *
 * O endereço **não sai da lista de IPs** por esta via, e é deliberado: essa lista guarda *de onde* se
 * entra, e o mesmo telemóvel pode ter dois acessos de duas pessoas. Só a revogação do acesso inteiro
 * tira a linha.
 */
async function removerAparelhoDoLink({ kv, escola, id, aparelho, quando }) {
  const e = String(escola || '').trim();
  const alvo = String(id || '').trim();
  if (!e || !alvo) return { ok: false, erro: 'não há acesso com este id' };

  const lido = await lerAcessos(kv, e);
  if (!lido.ok) return { ok: false, erro: lido.erro };
  const i = lido.lista.findIndex((a) => a && a.id === alvo);
  if (i === -1) return { ok: false, erro: 'esse acesso já não está na lista' };

  const feito = liberacao.removerAparelho(lido.lista[i], aparelho, quando);
  if (!feito.ok) return feito;
  if (!feito.mudou) return { ok: true, mudou: false, registo: feito.registo };

  const lista = lido.lista.slice();
  lista[i] = feito.registo;
  const gravado = await gravar(kv, chaveDosAcessos(e), lista);
  if (!gravado.ok) return { ok: false, erro: gravado.erro };
  return { ok: true, mudou: true, registo: feito.registo };
}

/** A lista pronta para a tela: sem o hash, sem o token, sem o código — e com o estado já resolvido. */
function paraATela(lista) {
  const arr = Array.isArray(lista) ? lista : [];
  return arr.map((a) => {
    const aparelhos = liberacao.aparelhosDe(a).map((x) => ({
      id: x.id,
      em: x.em || null,
      ip: x.ip || null,
      pais: x.pais || null,
    }));
    const visto = liberacao.estadoDoRegisto(a);
    return {
      id: a.id,
      aluna: a.aluna || null,
      pessoa: a.pessoa || {},
      motivo: a.motivo || null,
      criadoEm: a.criadoEm || null,
      aparelhos,
      quantosAparelhos: aparelhos.length,
      vagasLivres: liberacao.vagasLivres(a),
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
  alunasParaOSeletor,
  alunaPorId,
  alunaPorCpf,
  criarLink,
  abrirLink,
  revogarLink,
  removerAparelhoDoLink,
  anotarOAparelho,
  paraATela,
  portaoDeRede,
  autorizarCasa,
  removerCasa,
};

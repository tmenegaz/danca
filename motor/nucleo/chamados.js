'use strict';

/**
 * chamados.js — O PEDIDO DA ESCOLA, E OS CINCO ESTADOS POR ONDE ELE PASSA (09/12/2026).
 *
 * ── O QUE ELA DESENHOU, na letra ───────────────────────────────────────────────────────────────
 *
 * «Tem que ter um canal de comunicação no bastidores estúdio, na parte da escola. Ali tem que ter
 * uma forma de comunicação, abrir um chamado. E aí uma lista de tipos de chamado […] a mensagem vai
 * chegar lá no meu painel raiz. […] E também vai para o meu WhatsApp […] e vai ter uma fila, se
 * tiver muito chamado para atender, aí entra numa fila.»
 *
 * E os estados, com as palavras dela: «eu tenho o chamado aberto e o chamado resolvido […]. E
 * também tem um chamado que de repente depende de uma outra solução. […] E chamado também pode virar
 * tarefa de desenvolvimento.»
 *
 * ── «VIRAR TAREFA» É UM ESTADO, E NÃO UMA NOTA ─────────────────────────────────────────────────
 *
 * A diferença não é de vocabulário. Um chamado que vira tarefa **sai da fila de atendimento e entra
 * na fila de obra** — e continua a ser o mesmo registo, com a mesma história, para que «de onde é
 * que isto veio?» tenha resposta um ano depois. Se fosse uma nota, a fila de atendimento continuaria
 * a mostrá-lo como pendente, e a obra não o veria de todo: o pedido cairia entre as duas.
 *
 * ── ESTE MÓDULO É PURO ────────────────────────────────────────────────────────────────────────
 *
 * Não lê KV, não fala com o GitHub, não conhece página nenhuma. Recebe um corpo e devolve «cabe» ou
 * «não cabe, e porquê»; recebe um registo e um estado novo e devolve o registo com o elo escrito.
 * Quem guarda é o chamador, e quem mostra é o painel. É a mesma divisão do `consultores.js` e do
 * `cotas.js`, e pela mesma razão: uma regra em dois sítios é uma regra com duas respostas, e a que
 * responde mal é sempre a que ninguém olha.
 *
 * ── O QUE ELE NÃO GUARDA, E É A DECISÃO QUE O FAZ EXISTIR ──────────────────────────────────────
 *
 * **Nenhum dado de rede.** Não há IP, não há `ASN`, não há `colo`, não há `User-Agent` neste
 * registo — e não é omissão, é a correcção de 09/12/2026: a primeira versão desta frente punha o
 * chamado a transportar o IP de quem o abria, e com o portão da Fase 0a fechado **quem precisa do
 * chamado não consegue abri-lo**. O IP vive na LIBERAÇÃO (`liberacao.js`), e só lá — no instante em
 * que alguém abre um link para pedir que aquele aparelho entre.
 *
 * A asserção negativa está na prova: um chamado criado a partir de um corpo que traz `ip` não o
 * guarda. Uma decisão de privacidade que ninguém mede é uma intenção.
 */

/**
 * OS CINCO ESTADOS. A ordem é a do caminho normal, e é ela que a fila usa para ordenar.
 *
 * `aguardando` é o nome curto de «aguardando terceiros»: depende de quem não é desta casa — a
 * escola, um fornecedor, a Meta. O nome vai para o KV e para a URL, e por isso é curto.
 */
const ESTADOS = ['aberto', 'em-atendimento', 'aguardando', 'virou-tarefa', 'resolvido'];

/** O rótulo de cada estado, na língua de quem lê o painel. */
const ROTULOS = {
  'aberto': 'Aberto',
  'em-atendimento': 'Em atendimento',
  'aguardando': 'Aguardando terceiros',
  'virou-tarefa': 'Virou tarefa',
  'resolvido': 'Resolvido',
};

/**
 * O MESMO ESTADO, DITO À ESCOLA (10/12/2026) — e são duas línguas de propósito.
 *
 * A `ROTULOS` acima fala com QUEM ATENDE: «Em atendimento», «Aguardando terceiros», «Virou tarefa».
 * Estas falam com QUEM ABRIU o pedido, e dizem só o que ele precisa de saber: que chegou, que está a
 * ser olhado, que está fechado. «Em atendimento» para a escola soaria a «alguém está a falar comigo»
 * — e é «Em análise», que é a palavra dela: «vai mandar um feedback que é em análise».
 *
 * SÓ TRÊS ESTÃO ESCRITOS, e é o que o fluxo da escola usa hoje. Os outros caem na `ROTULOS` por
 * omissão: um dia em que a escola veja um chamado «aguardando», ela lê «Aguardando terceiros» — que
 * é verdade, ainda que seja a língua de dentro. Inventar aqui palavras para estados que ninguém vê
 * seria escrever ficção.
 */
const ROTULOS_DO_PEDIDO = {
  'aberto': 'Recebido',
  'em-atendimento': 'Em análise',
  'resolvido': 'Concluído',
};

/** O rótulo de um estado, na língua de quem abriu o pedido. */
function rotuloDoPedido(estado) {
  const alvo = String(estado == null ? '' : estado).trim();
  return ROTULOS_DO_PEDIDO[alvo] || ROTULOS[alvo] || alvo;
}

/**
 * AS TRANSIÇÕES QUE EXISTEM — e, mais importante, as que não existem.
 *
 * Dois estados são de ENTRADA e dois são de SAÍDA, e é isso que impede a fila de mentir:
 *
 *   · **`resolvido` é final.** Um chamado resolvido não volta a «aberto» — se o problema voltou, é
 *     um chamado novo, e o antigo fica com a história do que se fez. Reabrir apagaria a única coisa
 *     que um chamado antigo tem de valioso: o registo de que alguém o fechou.
 *   · **`virou-tarefa` não volta a `em-atendimento`.** A obra não é atendimento; se a obra fechar, o
 *     chamado vai a `resolvido`, e é aí que diz o que a obra entregou.
 *   · **`aguardando` vai a qualquer sítio menos a si mesmo**, porque quem estava à espera voltou.
 *   · **`aberto` vai a `em-atendimento`** — e também directamente a `aguardando` e `virou-tarefa`,
 *     porque há pedidos que se percebe em dois minutos que não são para atender.
 *
 * `resolvido` NÃO está em nenhuma lista de partida. É deliberado, e a prova mede-o.
 */
const TRANSICOES = {
  'aberto': ['em-atendimento', 'aguardando', 'virou-tarefa', 'resolvido'],
  'em-atendimento': ['aguardando', 'virou-tarefa', 'resolvido'],
  'aguardando': ['em-atendimento', 'virou-tarefa', 'resolvido'],
  'virou-tarefa': ['resolvido'],
  'resolvido': [],
};

/**
 * OS TIPOS DE CHAMADO — decisão D1, «nasce com cinco».
 *
 * Cada um tem o rótulo que a escola lê e uma frase de ajuda. A lista é FECHADA no núcleo, e um tipo
 * que não está aqui é recusado com a lista ao lado — porque uma lista que cresce sem disciplina
 * deixa de ser uma lista, e um tipo inventado no corpo de um pedido seria uma categoria que ninguém
 * sabe filtrar.
 *
 * O `id` é o que vai para o KV e para a URL; o `rotulo` é o que a escola lê. Os dois são separados
 * para que mudar a palavra não obrigue a migrar registos.
 */
/* A LISTA DE TIPOS NÃO MORA AQUI (09/12/2026). Ela nasceu neste ficheiro a 09/12 e mudou de casa no
 * mesmo dia, quando o chamado passou a ser o «Fale conosco» do rodapé: quem valida o formulário é
 * `contato.js`, e **duas listas fechadas da mesma coisa divergem na primeira correcção** — a de lá
 * cresceu para seis tipos («uma informação está errada») e a daqui ficaria com cinco a jurar que
 * era a verdade. Um chamado sem tipo válido é recusado por quem o recebe, e é lá que a lista vive.
 *
 * O que fica aqui é o que este módulo é: **os cinco estados, as transições e a fila.** */
const contato = require('./contato.js');
const TIPOS = contato.TIPOS;

/** Os limites do texto. Uma mensagem de dez mil caracteres não é um chamado, é um anexo. */
const MINIMO_DA_MENSAGEM = 10;
const MAXIMO_DA_MENSAGEM = 4000;
const MAXIMO_DO_NOME = 120;
const MAXIMO_DO_EMAIL = 160;
const MAXIMO_DO_TELEFONE = 40;

/** O tipo pelo id, ou `null`. */
function tipoPorId(id) {
  const alvo = String(id == null ? '' : id).trim();
  return TIPOS.find((t) => t.id === alvo) || null;
}

/** O rótulo de um tipo, ou o próprio id quando é desconhecido (um registo antigo, por exemplo). */
function rotuloDoTipo(id) {
  const t = tipoPorId(id);
  return t ? t.rotulo : String(id == null ? '' : id);
}

/** Um texto aparado, com o tecto aplicado. Devolve `''` para tudo o que não seja texto. */
function limpar(valor, tecto) {
  const t = String(valor == null ? '' : valor).replace(/\s+/g, ' ').trim();
  return t.length > tecto ? t.slice(0, tecto) : t;
}

/** A mensagem MANTÉM as quebras de linha — é texto de gente, e um parágrafo é informação. */
function limparMensagem(valor) {
  const t = String(valor == null ? '' : valor).replace(/\r\n?/g, '\n').trim();
  return t.length > MAXIMO_DA_MENSAGEM ? t.slice(0, MAXIMO_DA_MENSAGEM) : t;
}

/**
 * O ID DE UM CHAMADO — `chamado-<instante>`, e o instante é o que o ordena.
 *
 * Não é um contador: um contador exigiria uma leitura antes de cada escrita, e duas escolas a abrir
 * chamados ao mesmo tempo colidiriam no mesmo número. O instante ISO com os dois-pontos trocados por
 * hífen ordena-se como texto, e — ao contrário de um número — diz **quando** sem ir ao registo.
 */
function novoId(quando) {
  const iso = String(quando || new Date().toISOString());
  return 'chamado-' + iso.replace(/[:.]/g, '-');
}

/**
 * O CORPO DE UM PEDIDO, VALIDADO E LIMPO.
 *
 * Devolve `{ ok, chamado }` ou `{ ok: false, erros: [{ campo, erro }] }`. Os erros são uma LISTA e
 * não o primeiro que falha: quem preenche um formulário de três campos quer ver os três problemas de
 * uma vez, e não descobri-los por ordem.
 *
 * O QUE ELE **NÃO** ACEITA, e é a asserção negativa que a prova mede: `ip`, `rede`, `asn`, `colo`,
 * `userAgent`, `ua`. Esses campos são descartados em silêncio — não se recusa o pedido por os trazer,
 * porque quem os manda pode ser um cliente antigo ou uma sonda, e recusar seria transformar uma
 * decisão de privacidade num erro de utilização. **O que não se faz é guardá-los.**
 */
function criar(corpo, contexto) {
  const p = corpo && typeof corpo === 'object' ? corpo : {};
  const ctx = contexto && typeof contexto === 'object' ? contexto : {};
  const erros = [];

  const tipo = tipoPorId(p.tipo);
  if (!tipo) {
    erros.push({
      campo: 'tipo',
      erro: p.tipo
        ? 'o tipo «' + limpar(p.tipo, 40) + '» não existe — os que existem são: '
          + TIPOS.map((t) => t.id).join(', ')
        : 'escolha o tipo do chamado',
    });
  }

  /* O TEXTO DEIXOU DE SER OBRIGATÓRIO A 09/12/2026, e esta regra andou atrás da decisão dela:
   * «o texto passa a ser opcional, porque às vezes as pessoas não se comunicam muito bem escrevendo
   * o texto». As três listas passaram a dizer o que é preciso saber, e o texto ficou para quem
   * quiser explicar melhor. A EXCEPÇÃO É «OUTRA COISA» — o único tipo em que não há formulário que
   * o explique, e onde um chamado sem palavras não diz nada.
   *
   * A regra é a MESMA de `contato.lerEntrada`, e a cópia é declarada: quem válida o formulário é o
   * `contato`; este `criar` é o daqui, e existe para o registo poder ser criado sem passar pelo
   * formulário (uma importação, uma prova). Duas cópias divergem — por isso a condição é curta e
   * está aqui à vista, em vez de espalhada. */
  const mensagem = limparMensagem(p.mensagem);
  const minimo = tipo && tipo.id === 'outra-coisa' ? MINIMO_DA_MENSAGEM : 0;
  if (mensagem.length < minimo) {
    erros.push({
      campo: 'mensagem',
      erro: 'em «outra coisa» escreva pelo menos ' + MINIMO_DA_MENSAGEM + ' caracteres — o '
        + 'suficiente para se entender o que aconteceu',
    });
  }

  const escola = limpar(ctx.escola, 60);
  if (!escola) {
    erros.push({ campo: 'escola', erro: 'o chamado não sabe de que escola é — falta o `env.ESCOLA_SLUG`' });
  }

  if (erros.length) return { ok: false, erros };

  const em = String(ctx.quando || new Date().toISOString());
  return {
    ok: true,
    chamado: {
      id: novoId(em),
      escola,
      tipo: tipo.id,
      mensagem,
      /* O ENDEREÇO DE ONDE SE ABRIU O BOTÃO — é a única coisa de «contexto técnico» que fica, e não
       * é dado de rede: é a página do próprio sistema. Diz onde doeu, e não quem é a pessoa. */
      pagina: limpar(p.pagina, 300) || null,
      estado: 'aberto',
      criadoEm: em,
      atualizadoEm: em,
      historico: [{ em, o: 'aberto' }],
    },
  };
}

/**
 * MUDAR O ESTADO DE UM CHAMADO.
 *
 * Devolve `{ ok, chamado }` ou `{ ok: false, erro, motivo }`, com o `motivo` a ser um dos três
 * casos que a interface precisa de distinguir: `desconhecido` (o estado não existe), `proibida`
 * (existe, mas não se vem daqui para ali), `igual` (já está assim).
 *
 * `{ ok: true, mudou: false }` para o `igual` seria mais cómodo e menos honesto: um clique duplo não
 * é uma mudança, e quem chama tem de saber que não houve nada para gravar — é a mesma regra do
 * `mudarEstado` dos consultores, que já a pagou.
 */
function mudarEstado(chamado, novo, quando, nota) {
  const alvo = String(novo == null ? '' : novo).trim();
  if (!ESTADOS.includes(alvo)) {
    return { ok: false, motivo: 'desconhecido', erro: 'o estado «' + alvo + '» não existe — os que existem são: ' + ESTADOS.join(', ') };
  }
  const atual = String((chamado && chamado.estado) || '').trim();
  if (atual === alvo) return { ok: false, motivo: 'igual', erro: 'o chamado já está em «' + ROTULOS[alvo] + '»' };
  const permitidas = TRANSICOES[atual];
  if (!permitidas) {
    return { ok: false, motivo: 'desconhecido', erro: 'o chamado está num estado que não existe: «' + atual + '»' };
  }
  if (permitidas.indexOf(alvo) === -1) {
    /* A FRASE DIZ O QUE SE PODE FAZER, e não só que não se pode. «Transição inválida» é a resposta
     * que faz a pessoa desistir; «um chamado resolvido não volta atrás — abra um novo» é a que a
     * faz seguir. */
    const daqui = permitidas.length
      ? 'daqui só se vai para: ' + permitidas.map((e) => ROTULOS[e]).join(', ')
      : 'este estado é final — se o problema voltou, abra um chamado novo, e este fica com a '
        + 'história do que se fez';
    return { ok: false, motivo: 'proibida', erro: 'de «' + ROTULOS[atual] + '» não se vai para «' + ROTULOS[alvo] + '»: ' + daqui };
  }

  const em = String(quando || new Date().toISOString());
  const elo = { em, o: alvo };
  const limpa = limpar(nota, MAXIMO_DA_MENSAGEM);
  if (limpa) elo.nota = limpa;

  return {
    ok: true,
    chamado: Object.assign({}, chamado, {
      estado: alvo,
      atualizadoEm: em,
      historico: (Array.isArray(chamado.historico) ? chamado.historico.slice() : []).concat([elo]),
    }),
  };
}

/**
 * A ORDEM DA FILA — e é o que faz «fila» querer dizer alguma coisa.
 *
 * **O que está aberto vem primeiro**, e dentro de cada estado o **mais antigo primeiro**. É a única
 * ordenação que não deixa um pedido a envelhecer em silêncio no fim da lista: quem chegou há três
 * dias está à frente de quem chegou há três minutos, se os dois estiverem abertos.
 *
 * `resolvido` e `virou-tarefa` vão para o fim, e é deliberado: são os dois estados em que o chamado
 * **já não espera nada dela**. A fila de atendimento é o que sobra.
 */
const PESO = { 'aberto': 0, 'em-atendimento': 1, 'aguardando': 2, 'virou-tarefa': 8, 'resolvido': 9 };

function ordenar(lista) {
  const arr = Array.isArray(lista) ? lista.slice() : [];
  return arr.sort((a, b) => {
    const pa = PESO[String((a && a.estado) || '')];
    const pb = PESO[String((b && b.estado) || '')];
    const na = Number.isFinite(pa) ? pa : 7;
    const nb = Number.isFinite(pb) ? pb : 7;
    if (na !== nb) return na - nb;
    return String((a && a.criadoEm) || '').localeCompare(String((b && b.criadoEm) || ''));
  });
}

/**
 * O RESUMO DA FILA — quatro números, e cada um responde a uma pergunta que ela faz.
 *
 * `abertos` é «quantos esperam por mim»; `emAtendimento` é «em quantos estou a trabalhar»;
 * `aguardando` é «quantos estão à espera de outros» — e é o número que se esquece; `tarefas` é «o
 * que isto já deu de obra». **`resolvidos` não entra no resumo**: um número que só cresce não muda
 * decisão nenhuma, e a fila não é um quadro de estatística.
 */
function resumo(lista) {
  const arr = Array.isArray(lista) ? lista : [];
  const contar = (e) => arr.filter((c) => c && c.estado === e).length;
  return {
    abertos: contar('aberto'),
    emAtendimento: contar('em-atendimento'),
    aguardando: contar('aguardando'),
    tarefas: contar('virou-tarefa'),
  };
}

module.exports = {
  ESTADOS,
  ROTULOS,
  ROTULOS_DO_PEDIDO,
  rotuloDoPedido,
  TRANSICOES,
  TIPOS,
  MINIMO_DA_MENSAGEM,
  MAXIMO_DA_MENSAGEM,
  MAXIMO_DO_NOME,
  MAXIMO_DO_EMAIL,
  MAXIMO_DO_TELEFONE,
  tipoPorId,
  rotuloDoTipo,
  novoId,
  criar,
  mudarEstado,
  ordenar,
  resumo,
};

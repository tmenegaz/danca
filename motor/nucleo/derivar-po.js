'use strict';

/* A DECLARAÇÃO DOS EIXOS — uma só, partilhada com o gerador e com o cartão (04/11/2026). */
const { EIXOS, CATEGORIAS_DO_BLOCO, blocoDaDimensao, eixoDoBloco,
  blocosQueAsCategoriasDeclaram } = require('./eixos.js');
/* A ORDEM CANÓNICA DOS BLOCOS DA AULA — a mesma do plano e da folha. Uma ordem própria aqui
 * arrumaria a lista de dimensões de outra maneira, e os três documentos discordariam. */
const BLOCOS_DA_AULA = ['Solo', 'Barra', 'Centro', 'Musicalidade', 'Expressão'];
const ORDEM_DAS_CATEGORIAS = CATEGORIAS_DO_BLOCO.tecnica.concat(CATEGORIAS_DO_BLOCO.expressao);
/* OS BLOCOS DE CADA OBJETIVO TÊM UMA RESOLUÇÃO SÓ (03/12/2026): a estrutura do plano é a
 * autoridade; quando ela não declara um objetivo, a sequência da aula que o trabalha responde.
 * Quem a implementa é `derivar-plano-ciclo.js` — que REQUER este ficheiro, e por isso o pedido é
 * feito dentro da função e não no topo: um `require` cruzado no arranque deixaria um dos dois com
 * as exportações a meio (`respostaDo`, `emLista` e mais cinco chegavam a `undefined`).
 */
let blocosDeCadaObjetivoMemo = null;
function blocosDeCadaObjetivoDoPlano(plano) {
  if (!blocosDeCadaObjetivoMemo) {
    blocosDeCadaObjetivoMemo = require('./derivar-plano-ciclo.js').blocosDeCadaObjetivo;
  }
  return blocosDeCadaObjetivoMemo(plano);
}
/* O QUE OS EXERCÍCIOS DECLARAM NO ESTILO (03/12/2026) — as categorias do corpo de cada verbete,
 * na vista da escola. É de aqui que sai a dimensão «Expressão» quando o professor decompõe um
 * exercício em braços ou cabeça, sem ter de marcar um bloco no plano. */
const { categoriasDosExercicios } = require('./notacao.js');
/* O CONJUNTO DE PERGUNTAS VEM DO MOTOR (15/11/2026) — é ele que define o que se pergunta e o que
 * é obrigatório. Ler o conteúdo por conta própria dava mais um obrigatório do que os do mapa. */
const motor = require('./elicitar.js');

/**
 * derivar-po.js — o envelope elicitado vira a FONTE do PO (`ciclo-XX-<escola>-po.md`).
 *
 * A geração não lê o envelope: lê a FONTE — o Markdown `## Seção`/`### Subcampo` que
 * `tools/validar-po-ciclo.js` extrai para o `po-XX.json` do pacote (e que
 * `tools/hash-ciclo.sh` ancora). Este módulo é a PONTE entre os dois: pega as respostas do
 * envelope do PO e emite o Markdown da fonte.
 *
 * Nada aqui inventa dado: o que o formulário não perguntou sai como lacuna declarada
 * (`[Preencher: …]`), a mesma notação da fonte atual. A ordem das seções, os títulos e os
 * nomes dos subcampos são os do contrato de extração (`tools/lib-extracao-md.js`), lidos do
 * mapa de `tools/validar-po-ciclo.js` — não de uma cópia.
 *
 * Fronteira: puro (sem `fs`/`path`/`http`/`process`). Recebe o envelope e devolve o Markdown.
 * É o irmão do `derivar-plano.js` (que deriva o PLANO da ramificação) — mas este deriva a
 * FONTE do recorte, no sentido inverso da elicitação.
 */

// A resposta do envelope pode vir crua ou como registro `{valor, origem, respondente, nota}`.
function valorDe(resposta) {
  if (resposta === null || resposta === undefined) return null;
  if (typeof resposta === 'object' && !Array.isArray(resposta) && 'valor' in resposta) {
    return resposta.valor;
  }
  return resposta;
}

// A resposta de um id no envelope, desembrulhada; `null` se ausente.
function respostaDo(envelope, id) {
  const respostas = (envelope && envelope.respostas) || {};
  const cru = respostas[id];
  if (cru === undefined) return null;
  return valorDe(cru);
}

// Um valor que o formulário guarda como texto corrido vira lista, uma linha por item.
// A regra vem do prompt (congelado): «as listas saem como listas — uma linha por item».
function emLista(valor) {
  if (valor === null || valor === undefined || valor === '') return [];
  if (Array.isArray(valor)) return valor.map(String).filter((v) => v.trim() !== '');
  return String(valor)
    .split(/\n+/)
    .map((v) => v.replace(/^[-*]\s+/, '').replace(/;\s*$/, '').trim())
    .filter((v) => v !== '');
}

/**
 * A TURMA DE UM DOCUMENTO, por extenso — para o cabeçalho (06/11/2026).
 *
 * PORQUE É UMA FUNÇÃO PARTILHADA. O plano de ensino, o PO e a aula são documentos da MESMA turma,
 * e cada um deles passou a dizê-la no alto. Escrita três vezes, a regra de «quais turmas» e de
 * «como se escrevem juntas» divergiria à primeira correção — e o que se lia seria três documentos
 * a discordar sobre de quem são.
 *
 * A ORDEM DAS FONTES: o campo `contexto-turma` manda (é a resposta do professor); o
 * `contexto.turma` do envelope é a reserva, e existe porque uma anamnese e um envelope antigo
 * podem trazê-lo só ali. Várias turmas somam-se com ` · `, e não se escolhe uma: um plano que vale
 * para duas turmas não é um plano de uma delas.
 *
 * Devolve `''` quando não há turma — e quem chama não escreve a linha. Um cabeçalho que diz
 * «Turma: —» é pior do que um cabeçalho sem a linha: promete um dado que não existe.
 */
function turmaDoDocumento(envelope) {
  const nomear = (valor) => String(valor == null ? '' : valor)
    .replace(/\s+/g, ' ').replace(/"/g, '').trim();
  const doCampo = emLista(respostaDo(envelope, 'contexto-turma')).map(nomear).filter(Boolean);
  if (doCampo.length) return doCampo.join(' · ');
  const doContexto = nomear(((envelope && envelope.contexto) || {}).turma);
  return doContexto;
}

/**
 * OS ITENS DE UMA DIMENSÃO — o `;` TAMBÉM SEPARA (01/11/2026).
 *
 * DEFEITO MEDIDO, e é o que faz a folha mentir. O `emLista` corta por LINHA e trata o `;` como
 * pontuação final — o que está certo para uma lista de prosa. Mas o campo «Itens observados» é
 * preenchido em linha corrida («alinhamento do pé de apoio; eixo do corpo na preparação»), e a
 * resposta da `batata` está exactamente assim. O efeito, medido na folha publicada:
 *
 *   o PO declara 4 dimensões × 2 itens = 8 itens
 *   a folha de captura sai com 4 COLUNAS, cada uma com dois critérios no cabeçalho
 *     «alinhamento do pé de apoio; eixo do corpo na preparação»
 *
 * O professor dá UM nível de rubrica a DOIS critérios que ele declarou separados, e nunca
 * consegue dizer «o eixo está bem, o pé não» — que é precisamente a distinção que ele escreveu.
 * E a unidade de tudo o resto depende disto: uma janela de itens sobre colunas que já agregam
 * dois itens é uma janela de gavetas.
 *
 * A CORRECÇÃO É AQUI, E NÃO NO `emLista`: o `;` é pontuação legítima numa frase de lista (o
 * `referencias`, por exemplo), e alargar a regra geral para todos os campos mudaria o sentido
 * de respostas que estão certas. O que separa itens é uma pergunta do CAMPO, não do formato.
 */
function itensDaDimensao(valor) {
  if (valor === null || valor === undefined || valor === '') return [];
  if (Array.isArray(valor)) {
    return valor.map(String).map((v) => v.trim()).filter((v) => v !== '')
      .reduce((todos, v) => todos.concat(itensDaDimensao(v)), []);
  }
  return String(valor)
    .split(/[\n;]+/)
    .map((v) => v.replace(/^[-*]\s+/, '').trim())
    .filter((v) => v !== '');
}

// A COMPOSIÇÃO DOS VALORES ESTRUTURADOS — o formulário grava o NÚMERO + a UNIDADE como
// objeto (`{vezes, por, dias}`, `{min, max, unidade}`, `{numero, unidade}` ou `{inicio, fim}`),
// e quem lê o envelope compõe o texto. Nada aqui inventa: o que veio vazio sai como `null`.
// Ficam AQUI (e não no derivar-plano) porque o PO também precisa compor os valores que lê do
// plano referenciado — e este módulo é a base sem dependências.
function comporPeriodicidade(v) {
  if (!v || typeof v !== 'object') return null;
  const partes = [];
  if (v.vezes !== null && v.vezes !== undefined) partes.push(String(v.vezes) + 'x');
  if (v.por) partes.push(v.por);
  if (Array.isArray(v.dias) && v.dias.length) partes.push('— ' + v.dias.join(' e '));
  return partes.length ? partes.join(' ') : null;
}

function comporMedida(v) {
  if (!v) return null;
  if (Array.isArray(v)) {
    /* A UNIDADE É UM IDENTIFICADOR, E AO LADO DE UM NÚMERO ELA CONCORDA COM ELE.
     * O conteúdo declara `hora` e `minuto` (os valores do widget), e o documento escrevia
     * «50 minuto». Pluraliza-se ao escrever, que é onde a palavra vira português. */
    const palavra = (n, u) => (Number(n) === 1 ? u : u + 's');
    const partes = v.map((p) => {
      const n = p && p.numero !== null && p.numero !== undefined ? String(p.numero) : '';
      return n + (p && p.unidade ? ' ' + palavra(n, p.unidade) : '');
    });
    return partes.length ? partes.join(' ') : null;
  }
  if (typeof v !== 'object') return String(v) || null;
  if (v.min !== null && v.min !== undefined && v.max !== null && v.max !== undefined) {
    return String(v.min) + '–' + String(v.max) + (v.unidade ? ' ' + v.unidade : '');
  }
  if (v.min !== null && v.min !== undefined) {
    return String(v.min) + (v.unidade ? ' ' + v.unidade : '');
  }
  if (v.numero !== null && v.numero !== undefined) {
    return String(v.numero) + (v.unidade ? ' ' + v.unidade : '');
  }
  return null;
}

function comporData(v) {
  if (!v || typeof v !== 'object') return null;
  const partes = [v.inicio, v.fim].filter((p) => p);
  return partes.length ? partes.join(' → ') : null;
}

// Uma lacuna declarada — o formulário não perguntou, e não se inventa a resposta.
const LACUNA_NORMA =
  '[Preencher: padrão — descreva o padrão de referência contra o qual a execução deste ciclo será confrontada]';

// O título do documento, no mesmo formato da fonte atual.
function tituloDoPO(contexto) {
  const escola = (contexto && contexto.escola) || 'Escola';
  const ciclo = (contexto && contexto.ciclo) || 'NN';
  return 'Plano de Observação do Ciclo ' + ciclo + ' — ' + escola;
}

/**
 * O ESTADO DO PO MEDE UMA COISA: falta responder alguma pergunta OBRIGATÓRIA? (15/11/2026)
 *
 * O QUE ELE MEDIA, E PORQUE ESTAVA ERRADO. Media o checklist de validação — as seis folhas que o
 * professor marca *sim/não* ao fechar o documento — e exigia as seis em `true`. Duas coisas se
 * confundiam nessa conta, e a pesquisadora apanhou-as juntas:
 *
 *   «O professor escolheu marcar não, então tem que ser considerado o que o professor marcou. […]
 *    É a marcação do professor que vale. […] A regra do que é opcional é opcional e está valendo
 *    também.»
 *
 *   1. **Um «não» NÃO É UMA RESPOSTA EM FALTA.** «Critérios mutuamente exclusivos» é uma leitura
 *      que o professor faz do próprio recorte; dizer «não» é dizer «os critérios não são
 *      mutuamente exclusivos» — um achado DECLARADO, não uma pergunta por responder. Tratá-lo como
 *      pendência é pedir-lhe que minta para o documento fechar.
 *   2. **AS SEIS FOLHAS SÃO OPCIONAIS.** O conteúdo do PO declara `obrigatorio: false` nas seis —
 *      quem as responde está a fazer uma revisão, e quem as deixa em branco não fica em falta com
 *      nada. Um campo opcional não pode governar o estado: isso é a regra do opcional a valer para
 *      uns e não para outros.
 *
 * O QUE PASSA A VALER. O estado responde à única pergunta que um estado de documento pode
 * responder sem julgar o conteúdo: **as perguntas obrigatórias têm resposta?** Nada mais. A
 * qualidade da resposta — «não», um texto curto, «teste» — não é do sistema: é a vontade de quem
 * respondeu, e o registo guarda-a como está.
 *
 * As duas entradas, e a razão de cada uma:
 *
 *   · `obrigatorios` — os ids que o CONTEÚDO declara obrigatórios (`obrigatoriosDoPO`). Quem chama
 *     passa-os; sem eles não há pergunta a fazer, e o estado não inventa uma pendência.
 *   · `[Preencher: …]` CONTA COMO SEM RESPOSTA. É a lacuna que o próprio documento declara — «não
 *     se omitiu em silêncio nem se completou por conta própria» —, e o validador di-lo pelos
 *     mesmos termos («aceitos, mas o PO não está aprovado»). Não é juízo de qualidade: é o
 *     sistema a ler a marca que ele mesmo manda escrever.
 */
function estadoDoPO(envelope, obrigatorios) {
  const lista = (Array.isArray(obrigatorios) ? obrigatorios : []).filter(Boolean);
  // Sem a lista, não se afirma pendência nenhuma: um estado que acusa «falta» sem saber o que
  // falta é pior do que um estado que não acusa.
  if (!lista.length) return 'Input_PO_Validado';
  const emFalta = lista.filter((id) => !temConteudo(respostaDo(envelope, id)));
  return emFalta.length ? 'Input_PO_Aguardando' : 'Input_PO_Validado';
}

/** Há resposta com conteúdo? Vazio, só espaços e a lacuna declarada `[Preencher: …]` não são. */
function temConteudo(valor) {
  if (valor === null || valor === undefined) return false;
  if (Array.isArray(valor)) return valor.some(temConteudo);
  if (typeof valor === 'object') return Object.keys(valor).some((k) => temConteudo(valor[k]));
  const texto = String(valor).trim();
  return texto !== '' && !/^\[Preencher/i.test(texto);
}

/**
 * AS PERGUNTAS OBRIGATÓRIAS DO PO, lidas do CONTEÚDO — e não escritas aqui.
 *
 * A lista é do conteúdo porque é ele que sabe o que o formulário exige: são os nós com
 * `obrigatorio: true` no `porta/po/conteudo/po.json`, os mesmos que a barra do formulário conta e o
 * servidor recusa a gravação sem eles. Uma lista escrita neste módulo seria uma segunda verdade
 * sobre a mesma pergunta, e divergiria na primeira pergunta que mudasse de obrigatória a opcional.
 *
 * O CONJUNTO DE NÓS É O DO MOTOR (`nosRespondiveis`) — e não um passeio sobre o JSON. A primeira
 * versão disto varria o conteúdo inteiro à procura de `obrigatorio: true` e encontrava `where`,
 * que é um ELEMENTO da observação inicial («Onde se observa») e não uma pergunta do formulário:
 * deu mais um obrigatório do que os catorze do mapa, e nenhum PO do repositório passaria a
 * validado. O que se pergunta é uma coisa só, e quem a define é o motor.
 */
function obrigatoriosDoPO(conteudo) {
  if (!conteudo || typeof conteudo !== 'object') return [];
  let nos = [];
  try { nos = motor.nosRespondiveis(conteudo) || []; } catch { nos = []; }
  const ids = nos.filter((no) => no && no.id && no.obrigatorio === true).map((no) => String(no.id));
  return [...new Set(ids)].sort();
}

/**
 * A LINHA DE BASE DO PO VEM DO ACTO DA TURMA — e não de uma cópia no envelope (06/11/2026).
 *
 * O QUE MUDOU, e porquê. Até hoje o PO perguntava, por aluna, «o que traz / o que precisa
 * desenvolver» — e isso passou a ser o passo 3 e o passo 4 do Corpo da linha de base: a leitura
 * cruza a anamnese e o recorte escolhe os aspectos. Perguntá-lo outra vez no PO era pedir ao
 * professor que reescrevesse, à mão, o que ele acabou de decidir em quatro passos — e as duas
 * versões podiam discordar sem que nada falhasse. Palavras dela: «a linha de base que a gente
 * construiu já atende a esses itens… o motivo da remoção é redundância».
 *
 * O QUE O DOCUMENTO IMPRIME: o RECORTE, agrupado como o professor o viu no passo 4 — um grupo por
 * linha, e só os grupos que têm aspectos escolhidos. É a mesma arrumação da tabela dos outros
 * eixos (a dimensão e o que nela se observa), e é o que o validador lê como `linhaDeBase`.
 *
 * `recorte` é `[{ id, nome, grupo }]` — os campos do acto (`campos` no ficheiro da versão).
 */
function tabelaDoRecorte(recorte) {
  const cabecalho = ['| Grupo | Aspectos observados |', '|:--|:--|'];
  const grupos = agruparRecorte(recorte);
  if (!grupos.length) return cabecalho.concat(['| — | [a decidir: a linha de base da turma não '
    + 'tem recorte do corpo] |']);
  for (const g of grupos) cabecalho.push('| **' + g.grupo + '** | ' + g.aspectos.join('; ') + ' |');
  return cabecalho;
}

/**
 * O RECORTE AGRUPADO — só os grupos que têm aspectos, na ordem em que o acto os guarda.
 *
 * A ORDEM É A DO ACTO, e não alfabética: o professor escolheu os aspectos percorrendo a anamnese,
 * e a lista que ele revê tem de aparecer como ele a construiu. Ordenar aqui seria uma segunda
 * opinião sobre a mesma lista.
 */
function agruparRecorte(recorte) {
  const por = new Map();
  for (const c of (Array.isArray(recorte) ? recorte : [])) {
    if (!c || typeof c !== 'object') continue;
    const nome = String(c.nome || c.id || '').trim();
    if (!nome) continue;
    const grupo = String(c.grupo || '').trim() || 'Corpo';
    if (!por.has(grupo)) por.set(grupo, []);
    por.get(grupo).push(nome);
  }
  return [...por.entries()].map(([grupo, aspectos]) => ({ grupo, aspectos }));
}

/** A linha de base que a derivação recebeu: `{ nome, em, turma, alunas, recorte }`. */
function linhaDeBaseDoActo(opcoes) {
  const lb = (opcoes && opcoes.linhaDeBase) || null;
  if (!lb || typeof lb !== 'object') return null;
  return {
    nome: String(lb.nome || lb.id || '').trim(),
    em: lb.em || null,
    turma: String(lb.turma || '').trim(),
    alunas: Array.isArray(lb.alunas) ? lb.alunas.map((a) => String(a)).filter(Boolean) : [],
    recorte: Array.isArray(lb.recorte) ? lb.recorte : [],
  };
}

// As seis folhas do checklist, na ordem do conteúdo (e do schema): id → chave do objeto.
const CHECKLIST = [
  ['checklist-fenomeno-definido', 'phenomenonOperationallyDefined'],
  ['checklist-fronteiras-claras', 'scopeBoundariesClear'],
  ['checklist-norma-estabelecida', 'normClearlyEstablished'],
  ['checklist-criterios-exclusivos', 'criteriaMutuallyExclusive'],
  ['checklist-justificativa-fundada', 'justificationGrounded'],
  ['checklist-recorte-viavel', 'cutFeasible'],
];

// A resposta EXPLÍCITA de uma folha do checklist: `sim` | `não` | `null` (não marcada).
// O professor declara «não» de propósito (é um achado); a ausência é outra coisa.
function respostaExplicitaDaFolha(valor) {
  const cru = String(valor || '').trim().toLowerCase();
  if (cru === 'sim') return 'sim';
  if (cru === 'não' || cru === 'nao') return 'não';
  return null;
}

// Um valor está «presente» quando traz conteúdo legível (lista não vazia ou texto).
function presente(valor) {
  if (valor === null || valor === undefined) return false;
  if (Array.isArray(valor)) return valor.some((v) => String(v || '').trim() !== '');
  return String(valor).trim() !== '';
}

// A INFERÊNCIA de uma folha — o «pré-preenchido» do checklist (Bloco 4 do pedido): quando o
// professor não marcou, o que ele JÁ respondeu decide.
//
// A REGRA É DO CONTEÚDO (19/10/2026). Ela vivia aqui, num `switch` que ninguém via do lado do
// formulário — e por isso a folha dizia «pré-preenchido» na tela e chegava ao documento em
// branco: eram dois juízos sobre o mesmo dado, e só um deles corria no formulário. Agora o
// conteúdo declara, em `derivadoDe`, de que campos cada folha se lê (`qualquer`: basta um com
// conteúdo; `doPlano`: lê no plano referenciado, não no envelope; `sempre`: o valor por
// omissão, quando nenhum campo decide), e as duas pontas aplicam a MESMA declaração.
const SEM_DECLARACAO = {
  phenomenonOperationallyDefined: ['fenomeno'],
  scopeBoundariesClear: ['contexto', 'explicacao-do-recorte'],
  normClearlyEstablished: ['contexto-metodologia'],
  criteriaMutuallyExclusive: [],
  justificationGrounded: ['referencia-ao-problema', 'base-teorica'],
  cutFeasible: ['o-que-fica-de-fora', 'explicacao-do-recorte'],
};

function inferirFolha(chave, envelope, plano, declaracao) {
  const noEnvelope = (id) => presente(respostaDo(envelope, id));
  const noPlano = (id) => presente(respostaDo(plano, id));

  const regra = declaracao || { qualquer: SEM_DECLARACAO[chave] || [] };
  if (regra.sempre !== undefined) {
    const cru = String(regra.sempre || '').trim().toLowerCase();
    return cru === 'sim';
  }
  const fonte = regra.doPlano ? noPlano : noEnvelope;
  return (regra.qualquer || []).some((id) => fonte(id));
}

// A folha resolvida: a resposta explícita vence; sem ela, a inferência preenche.
function folhaDoChecklist(chave, valor, envelope, plano, declaracao) {
  const explicita = respostaExplicitaDaFolha(valor);
  if (explicita === 'sim') return true;
  if (explicita === 'não') return false;
  return inferirFolha(chave, envelope, plano, declaracao);
}

// O nome humano de cada folha do checklist — o professor lê o nome, o extrator lê a chave.
//
// ESTES RÓTULOS SÃO OS DO CONTEÚDO, e aqui são só a RESERVA: quem gera o PO passa os rótulos do
// conteúdo (`opcoes.rotulos`, vindo de `porta/po/conteudo/po.json`). Quatro deles já tinham
// derivado do campo que o formulário mostra («Fronteiras do escopo claras» → «Fronteiras claras»,
// «Norma claramente estabelecida» → «Padrão estabelecido», «Critérios mutuamente exclusivos» →
// «Critérios que não se sobrepõem», «Justificativa fundamentada» → «Justificação com base»): o
// professor marcava um item e o documento assinava outro. A prova
// (`experimentos/provar-po-completo.js`) confere este mapa contra o conteúdo, para a reserva não
// voltar a derivar em silêncio.
const ROTULO_DO_CHECKLIST = {
  phenomenonOperationallyDefined: 'Fenómeno definido de forma observável',
  scopeBoundariesClear: 'Fronteiras do escopo claras',
  normClearlyEstablished: 'Norma claramente estabelecida',
  criteriaMutuallyExclusive: 'Critérios mutuamente exclusivos',
  justificationGrounded: 'Justificativa fundamentada',
  cutFeasible: 'Âmbito viável',
};

/** Os rótulos do checklist, por id do nó — o que o conteúdo declara (para quem os tem à mão). */
function rotulosDoChecklist(conteudoPO) {
  const mapa = {};
  const blocos = (conteudoPO && conteudoPO.blocos) || [];
  for (const bloco of blocos) {
    for (const campo of bloco.campos || []) {
      if (campo && campo.id && campo.campo) mapa[campo.id] = campo.campo;
    }
  }
  return mapa;
}

/**
 * A DECLARAÇÃO da inferência, por id do nó — o `derivadoDe` que o conteúdo escreve em cada
 * folha do checklist. O formulário e o documento têm de ler a MESMA regra: quando cada um tinha
 * a sua, a tela mostrava «pré-preenchido» e o documento saía em branco.
 */
function derivadosDoChecklist(conteudoPO) {
  const mapa = {};
  const blocos = (conteudoPO && conteudoPO.blocos) || [];
  for (const bloco of blocos) {
    for (const campo of bloco.campos || []) {
      if (campo && campo.id && campo.derivadoDe) mapa[campo.id] = campo.derivadoDe;
    }
  }
  return mapa;
}

/**
 * A derivação: o envelope elicitado vira o Markdown da fonte do PO.
 *
 * `envelope` — o documento que o motor gravou (`{respostas, contexto, id, …}`).
 * Devolve `{ markdown, meta, checklist, estado }`, onde `meta` é o cabeçalho YAML e
 * `checklist` é o objeto das seis folhas (para o relatório e o `state`).
 *
 * `plano` (opcional) — o envelope do PLANO DE ENSINO referenciado. O PO não duplica o
 * contexto (escola/turma/frequência/duração/calendário/volume/registro): ele o LÊ do plano
 * na geração. Sem `plano`, essas partes saem como lacuna declarada — nunca se inventa dado.
 */

// A CONDIÇÃO DE REGISTRO em texto — quem está na sala e quem observa. Ela deixou de ser prosa:
// o professor MARCA (o professor e as alunas já vêm marcados; o observador, ele escolhe). Aqui
// ela volta a ser a frase que o documento lê — a mesma no PO e no plano. Um valor em texto
// (plano antigo) passa como veio: proveniência não reescreve.
function condicaoDeRegistroEmTexto(valor) {
  if (valor === null || valor === undefined) return null;
  if (typeof valor !== 'object' || Array.isArray(valor)) {
    const texto = String(valor).trim();
    return texto || null;
  }
  const lista = (v) => (Array.isArray(v)
    ? v.map((x) => String(x == null ? '' : x).trim()).filter(Boolean)
    : []);
  const presentes = lista(valor.presentes);
  const observa = lista(valor.observa);
  const partes = [];
  if (presentes.length) partes.push('na sala: ' + presentes.join(', '));
  if (observa.length) partes.push('observa: ' + observa.join(', '));
  const outro = String(valor.outro == null ? '' : valor.outro).trim();
  if (outro) partes.push('outra condição: ' + outro);
  if (!partes.length) return null;
  const frase = partes.join(' · ');
  return frase.charAt(0).toUpperCase() + frase.slice(1) + '.';
}

// ---------------------------------------------------------------------------
// OS RÓTULOS DO CONTEXTO — a FONTE ÚNICA dos pares que o PO compõe lendo o PLANO.
//
// Eles estavam escritos à mão em DOIS derivadores (`derivar-po.js` e `derivar-plano-ciclo.js`,
// que derivam o PO e o plano), e três já tinham derivado do rótulo que o formulário mostra
// (`Turmas` onde o campo é «Turma observada», `Escola` onde é «Escola / espaço»): o professor
// lia um nome no formulário e outro no documento. Aqui eles são declarados UMA vez, e a prova
// (`experimentos/provar-po-completo.js`) confere cada um contra o `campo` declarado no conteúdo
// do plano (`porta/plano/conteudo/plano.json`) — que é onde o formulário os lê.
const ROTULOS_DO_CONTEXTO = {
  'contexto-escola': 'Escola / espaço',
  'contexto-professor': 'Professor responsável',
  'contexto-turma': 'Turma observada',
  'contexto-frequencia': 'Frequência semanal',
  'contexto-duracao': 'Duração por aula',
  'contexto-calendario': 'Calendário',
  'contexto-total-aulas': 'Número total de aulas',
  'contexto-volume': 'Volume de trabalho',
  'contexto-registro': 'Condição de registro',
  'contexto-metodologia': 'Metodologia de referência',
  /* «NOTAÇÃO DOMINADA» VIROU «NOTAÇÃO DE DANÇA» (18/11/2026). O nome antigo descrevia uma
   * PERGUNTA — que sistema o professor domina —, e a pergunta deixou de existir: o código é um só,
   * é nosso, e vem pronto. O rótulo passou a descrever o facto. */
  'contexto-notacao': 'Notação de dança',
};

// Os COMPOSITORES: o valor CRU do envelope do plano vira o texto que o documento lê. O plano
// guarda o número e a unidade como OBJETO (`{vezes, por, dias}`, `{min, unidade}`), a turma como
// LISTA e o registro como marcação — e cada um tem a sua composição. Sem esta tabela, o
// `comporLinhasDePlano` genérico escreveria `[object Object]` no documento.
const COMPOR_DO_CONTEXTO = {
  'contexto-turma': (v) => {
    const turmas = emLista(v);
    return turmas.length ? turmas.join(' · ') : null;
  },
  'contexto-frequencia': comporPeriodicidade,
  'contexto-duracao': comporMedida,
  'contexto-calendario': comporData,
  'contexto-volume': comporMedida,
  'contexto-registro': condicaoDeRegistroEmTexto,
  /* A NOTAÇÃO NÃO SE LÊ DA RESPOSTA (18/11/2026) — ela é declarada pelo sistema.
   *
   * O envelope de um plano antigo traz `contexto-notacao: 'Benesh'`. Deixá-lo passar punha a marca
   * de terceiros no documento novo, que é exactamente o que ela mandou tirar. E deixá-lo VAZIO
   * punha «[a decidir]» numa linha que já não se decide.
   *
   * A constante é a mesma do derivador do ciclo (`NOTACAO_DO_CICLO`), e não uma segunda cópia: o
   * documento da aula e o do plano dizem o mesmo nome porque leem a mesma coisa. */
  'contexto-notacao': () => 'Código de dança',
};

// Uma linha `Rótulo: valor` composta, pulando o que não veio; `[a decidir]` quando nada veio.
// Os pares chegam por ID do plano (`contexto-*`) e o rótulo vem do mapa acima: quem chama não
// repete o nome do campo, e não há como o documento divergir do formulário em silêncio.
// `substituicoes` troca o valor de um id (o PO lê a ESCOLA dele, não a do plano).
function comporLinhasDePlano(plano, ids, substituicoes) {
  const troca = substituicoes || {};
  const linhas = [];
  for (const id of ids) {
    const cru = Object.prototype.hasOwnProperty.call(troca, id)
      ? troca[id] : respostaDo(plano, id);
    const compor = COMPOR_DO_CONTEXTO[id];
    const composto = (compor ? compor(cru) : cru);
    const rotulo = ROTULOS_DO_CONTEXTO[id] || id;
    const vazio = composto === null || composto === undefined || composto === '';
    linhas.push(rotulo + ': ' + (vazio ? '[a decidir]' : String(composto)));
  }
  return linhas.join(' · ');
}

// O CAMPO EMPÍRICO do PO (escola, turma, frequência, duração por aula). A escola é do PO
// (a declaração própria do âmbito); turma, frequência e duração vêm do plano referenciado.
function comporCampoEmpirico(envelope, plano) {
  const escola = respostaDo(envelope, 'campo-escola') || respostaDo(plano, 'contexto-escola');
  /* O «OUTRO DADO DO CAMPO» SAIU (06/11/2026). Era uma caixa livre para o que o plano não previa —
   * e o que o plano prevê passou a ser a linha de base da turma: a escola, o elenco e o recorte do
   * corpo. Uma caixa de «o resto» ao lado de um dado que já existe é onde se escreve a segunda
   * versão do mesmo facto. Palavras dela: «a gente já atendeu esses dois quando fizemos as
   * separações… então isso aqui está redundante». */
  return comporLinhasDePlano(plano, ['contexto-escola', 'contexto-turma',
    'contexto-frequencia', 'contexto-duracao'], { 'contexto-escola': escola });
}

// O CONTEXTO do PO (calendário, volume de trabalho, condição de registro) — tudo lido do plano
// referenciado. O `contexto-outro` saiu pela mesma razão do `campo-outro` (06/11/2026).
function comporContexto(envelope, plano) {
  return comporLinhasDePlano(plano,
    ['contexto-calendario', 'contexto-volume', 'contexto-registro']);
}

// A METODOLOGIA E A NOTAÇÃO — declaradas, nunca deduzidas (P-16). Vivem no PLANO referenciado
// (o PO não as re-coleta: ele as lê na geração, como o campo empírico e o contexto). É o
// «ligar» do laudo L5: hoje ficavam presas no plano e não chegavam ao PO. Sem plano (ou sem
// valor), a lacuna sai declarada — nunca se preenche por inferência.
function comporMetodologiaENotacao(plano) {
  // «QUEM ESCOLHE A METODOLOGIA» SAIU (03/11/2026). Era um item do Bloco 1 do plano («Eu escolho ·
  // A escola impõe»), e a resposta deixou de ser perguntável: a premissa é do domínio e é
  // permanente — «o professor escolhe, a metodologia pertence ao professor». Um facto que não
  // varia com o ciclo não se pergunta ciclo a ciclo; perguntá-lo sugeria que podia variar.
  return comporLinhasDePlano(plano, ['contexto-metodologia', 'contexto-notacao']);
}

// O VALOR de um campo de PROSA, ou a lacuna declarada. O `null` do envelope é «não
// respondeu» — e a lacuna é declarada, nunca escrita como `null` no documento.
function textoOuLacuna(valor) {
  return valor === null || valor === undefined || valor === '' ? '[a decidir]' : String(valor);
}

// OS ITENS DE CADA DIMENSÃO, na forma do documento (`| Dimensão | Itens |`). O formulário grava
// `{ sujeito: <dimensão>, itens: "item\nitem" }` (é o `repetirPor` da dimensão); a forma antiga
// (texto corrido, `Dimensão — item`) também é aceita. As dimensões SEM itens entram com o vazio:
// a dimensão marcada e não preenchida é uma lacuna declarada, não um silêncio.
function itensPorDimensao(valor, dimensoes) {
  const porDimensao = new Map();
  for (const r of (Array.isArray(valor) ? valor : [])) {
    if (!r || typeof r !== 'object') continue;
    const dim = String(r.sujeito || r.dimensao || '').trim();
    // `itensDaDimensao` e não `emLista`: é ele que aceita o `;` (ver o comentário da função).
    if (dim) porDimensao.set(dim, itensDaDimensao(r.itens));
  }
  if (!porDimensao.size && typeof valor === 'string') {
    for (const linha of String(valor).split(/\n+/)) {
      const m = /^(.+?)\s*[—–:|]\s*(.+)$/.exec(linha.trim());
      if (m && !porDimensao.has(m[1].trim())) porDimensao.set(m[1].trim(), [m[2].trim()]);
    }
  }
  const nomes = dimensoes.length ? dimensoes : [...porDimensao.keys()];
  return nomes.map((d) => ({ dimensao: d, itens: porDimensao.get(d) || [] }));
}

/**
 * OS OBJETIVOS ESPECÍFICOS DO PLANO, AGRUPADOS PELO BLOCO EM QUE SE TRABALHAM (06/11/2026).
 *
 * PORQUE ISTO EXISTE. A auditoria reversa da §5.15 de ARQUITETURA-GERAL mediu o que o PO pedia à
 * mão e o plano já tinha: a **dimensão** (o bloco) já era derivada, e o **objetivo por bloco**
 * também é — `marcos-por-aula` diz quais são, `estrutura-de-cada-aula` diz em que blocos cada um
 * é trabalhado, e cruzando os dois sai, para cada bloco, a lista de objetivos que ali se
 * perseguem. A decisão dela foi o HÍBRIDO: os objetivos entram **derivados** como critérios, e o
 * campo do professor fica só com o que é dele — o critério que o objetivo não nomeia.
 *
 * O QUE ESTA FUNÇÃO **NÃO** LÊ: `aula-1-parametro`. Os parâmetros são os EXERCÍCIOS do nível da
 * turma (plié, battement tendu, port de bras), e um exercício não é um critério de observação —
 * «plié» não diz o que se vê. Lê-los aqui encheria a folha de colunas que ninguém sabe marcar.
 *
 * A FORMA LEGADA É LIDA: uma lista de marcos com o número escrito à frente («01: reconhecer o
 * apoio») é o mesmo que a lista sem número, e o `estrutura-de-cada-aula` de um envelope antigo
 * pode ser uma lista de blocos e não de `{marco, marcados}` — nesse caso não há cruzamento, e o
 * resultado é vazio em vez de errado.
 */
function objetivosPorBlocoDoPlano(plano) {
  const porBloco = new Map();
  if (!plano) return porBloco;
  const textos = emLista(respostaDo(plano, 'marcos-por-aula')).map((linha) => {
    const t = String(linha == null ? '' : linha);
    const i = t.indexOf(':');
    const prefixo = i > 0 ? t.slice(0, i).trim() : '';
    return (/^\d{1,3}$/.test(prefixo) ? t.slice(i + 1) : t).trim();
  }).filter(Boolean);
  /* A LEITURA PASSA PELA RESOLUÇÃO ÚNICA (03/12/2026). Aqui lia-se a `estrutura-de-cada-aula` em
   * bruto, e por isso os objetivos cujos blocos ficaram declarados na SEQUÊNCIA da aula — os que o
   * diálogo do calendário criou antes de ele passar a escrever a estrutura — não apareciam em
   * bloco nenhum desta tabela. Medido no ciclo da `breu`: os objetivos 4 e 5 (aulas 4 e 5, criadas
   * pelo calendário) não entravam em «Itens de cada dimensão» do PO, e o PO é o documento que diz
   * o que se observa. A resolução única é `blocosDeCadaObjetivo`, e é a mesma que o plano e a aula
   * já usavam. */
  const porObjetivo = blocosDeCadaObjetivoDoPlano(plano);
  for (const [n, blocos] of porObjetivo) {
    const texto = textos[n - 1];
    if (!texto) continue;
    for (const b of (Array.isArray(blocos) ? blocos : [])) {
      const bloco = String(b).trim();
      if (!bloco) continue;
      if (!porBloco.has(bloco)) porBloco.set(bloco, []);
      if (porBloco.get(bloco).indexOf(texto) === -1) porBloco.get(bloco).push(texto);
    }
  }
  return porBloco;
}

/**
 * AS CATEGORIAS DO CORPO QUE O CICLO DECLARA — a união, sobre o repertório do plano, do que cada
 * verbete decompõe (03/12/2026).
 *
 * Palavras dela: «os elementos da técnica aqui que eu vou trabalhar? […] é pé, peso e perna. Daí tem
 * que se referir aos elementos no corpo, né? Que estão marcados também, que foi o professor que
 * escolheu.» E, para a poiese: «faltou o da expressão. Porque agora eu tenho lá braços que eu
 * coloquei dentro do GT […] se tiver, por exemplo, cabeça também, aí tem que entrar.»
 *
 * A FONTE É O ESTILO, NÃO UMA LISTA AQUI. `categoriasDosExercicios` lê as células dos verbetes na
 * vista da escola — é o professor que as declarou ao decompor os exercícios, e é isso que entra. Um
 * ciclo cujos exercícios não tenham braço nenhum não vê «Braço» em lado nenhum; um que os tenha vê.
 *
 * A ORDEM É A DO ALFABETO (Pé · Peso · Perna · Quadril · Costas · Braço · Cabeça) e não a de
 * descoberta: o mesmo conjunto tem de aparecer pela mesma ordem em todos os documentos.
 */
function categoriasDoCorpoDoCiclo(plano, escola) {
  const declaradas = new Set();
  if (plano) {
    const porExercicio = categoriasDosExercicios(escola);
    const normal = (t) => String(t == null ? '' : t).normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
    for (const nome of emLista(respostaDo(plano, 'repertorio'))) {
      const exato = porExercicio.get(nome);
      if (exato) { for (const c of exato) declaradas.add(c); continue; }
      for (const [chave, lista] of porExercicio) {
        if (normal(chave) !== normal(nome)) continue;
        for (const c of lista) declaradas.add(c);
      }
    }
  }
  return ORDEM_DAS_CATEGORIAS.filter((c) => declaradas.has(c));
}

/**
 * OS ITENS DE CADA DIMENSÃO, COM OS OBJETIVOS DO PLANO À FRENTE (06/11/2026).
 *
 * A ORDEM É A DA AUTORIDADE: primeiro o que o PLANO decide (os objetivos que aquele bloco
 * persegue), depois o que o professor escreveu para ver além deles. Inverter seria apresentar a
 * escrita como se fosse a norma.
 *
 * A DIMENSÃO PODE VIR COM O PREFIXO DO EIXO («Técnica — Barra»): é a forma gravada nos POs antes
 * de 04/11, e `blocoDaDimensao` é quem a lê. Comparar o rótulo cru contra os blocos do plano
 * perderia todos os POs antigos — e o sintoma seria uma folha sem os objetivos, em silêncio.
 *
 * NÃO SE DUPLICA: se o professor já escreveu o objetivo com as mesmas palavras (é o que a tela
 * lhe diz para fazer quando o objetivo já se vê), ele entra uma vez só.
 */
function itensComObjetivos(itens, plano) {
  const porBloco = objetivosPorBlocoDoPlano(plano);
  if (!porBloco.size) return itens;
  const chave = (t) => String(t || '').toLowerCase().replace(/\s+/g, ' ').trim();
  return itens.map((d) => {
    const objetivos = porBloco.get(blocoDaDimensao(d.dimensao)) || [];
    const escritos = d.itens || [];
    const vistos = new Set(objetivos.map(chave));
    const restantes = escritos.filter((i) => !vistos.has(chave(i)));
    return { dimensao: d.dimensao, itens: objetivos.concat(restantes) };
  });
}

function derivarPO(envelope, plano, opcoes) {
  const contexto = (envelope && envelope.contexto) || {};
  const saida = [];
  // OS RÓTULOS do checklist: os do CONTEÚDO, quando quem chama os traz (é o que a rota faz —
  // `conteudoPO` está em escopo lá). O mapa declarado aqui é a RESERVA, e a prova o confere
  // contra o conteúdo: sem esta porta, o documento chamava «Fronteiras claras» o item que o
  // professor marcou como «Fronteiras do escopo claras», e nada denunciava.
  const rotulos = (opcoes && opcoes.rotulos) || {};
  const rotuloDaFolha = (id, chave) => rotulos[id] || ROTULO_DO_CHECKLIST[chave] || chave;

  const justificativa = {
    referenceToProblem: respostaDo(envelope, 'referencia-ao-problema'),
    explanationOfCut: respostaDo(envelope, 'explicacao-do-recorte'),
    whatIsLeftOut: respostaDo(envelope, 'o-que-fica-de-fora'),
    theoreticalBasis: respostaDo(envelope, 'base-teorica'),
  };

  const derivados = (opcoes && opcoes.derivados) || {};
  const checklist = {};
  for (const [id, chave] of CHECKLIST) {
    checklist[chave] = folhaDoChecklist(
      chave, respostaDo(envelope, id), envelope, plano, derivados[id],
    );
  }

  /* O ESTADO NÃO SE LÊ DO CHECKLIST (15/11/2026) — lê-se das perguntas OBRIGATÓRIAS. O checklist
   * continua a imprimir-se (é o que o professor marcou, e um «não» é um achado que fica escrito),
   * mas não governa o estado: as seis folhas são opcionais no conteúdo, e um «não» é uma resposta,
   * não uma falta. Ver `estadoDoPO`. */
  const estado = estadoDoPO(envelope, opcoes && opcoes.obrigatorios);

  // A IDENTIDADE do documento: a RESPOSTA manda, e o contexto é a reserva. O formulário semeia
  // `professor`/`escola` do contexto e diz «corrija se necessário» — quem corrige o próprio nome
  // não pode ver o slug (`leticia`) reproduzido no documento.
  const doCabecalho = (id, doContexto) => respostaDo(envelope, id) || contexto[doContexto] || null;
  // A identidade sai UMA vez: o YAML e o `meta` são a mesma coisa, e escrevê-la em dois lugares
  // era como se deixava um deles para trás.
  const identidade = {
    escola: doCabecalho('escola', 'escolaNome') || doCabecalho('escola', 'escola') || 'Escola',
    professor: doCabecalho('professor', 'professorNome')
      || doCabecalho('professor', 'professor') || 'Professor',
  };

  saida.push('---');
  saida.push('projeto: Formação em Balé Clássico');
  saida.push('frente: PO');
  saida.push('ciclo: "' + (contexto.ciclo || 'NN') + '"');
  saida.push('escola: ' + identidade.escola);
  saida.push('responsavel: ' + identidade.professor);
  saida.push('professor: ' + identidade.professor);
  saida.push('title: "' + tituloDoPO(contexto) + '"');
  saida.push('state: ' + estado);
  /*
   * DE QUE ENVELOPE ESTA FONTE NASCEU (22/10/2026).
   *
   * Sem esta linha, a fonte não sabia dizer qual dos POs gravados é o dela — e quando dois
   * enchiam o mesmo ciclo, a única forma de saber qual deles a `-aula-01.md` descrevia era
   * comparar textos à mão. O carimbo é a identidade do elo: é o `id` do envelope no acervo,
   * o mesmo que o índice da estante mostra e o mesmo que a recusa 409 nomeia.
   *
   * É `envelope`, e não `id`, de propósito: o `id` do envelope é o documento; a fonte é uma
   * VISTA dele, e o nome diz de onde veio. O `tools/check-pacote.js` compara este campo com o
   * `po` que o `-dados.json` declarou — se não bater, o pacote mistura dois POs.
   */
  if (envelope && envelope.id) saida.push('envelope: ' + String(envelope.id));
  saida.push('---');
  saida.push('');

  /* A LINHA DO TÍTULO É O FENÓMENO (04/11/2026).
   *
   * A pesquisadora: «na linha logo abaixo do título principal do plano de observação (seguindo a
   * mesma lógica que estamos a estruturar para as aulas), o elemento a ser exibido não deve ser
   * tratado como horizonte ou pergunta, mas sim denominado formalmente como Fenómeno».
   *
   * É a MESMA POSIÇÃO que a Aula 01 já usa para «O que esta aula deixa de fora»: um parágrafo em
   * negrito, imediatamente sob o título, que diz o recorte de uma frase. No PO o recorte é o
   * FENÓMENO — o que se vai OLHAR —, e não o horizonte (a intenção de fim de ano) nem a pergunta
   * (o que se quer entender). São três coisas diferentes, e a que encabeça o documento é a
   * observável.
   *
   * UMA LINHA, e não uma lista: a lista do fenómeno continua na secção dela («## Fenómeno»), que
   * é o que o contrato extrai. Aqui é o resumo de leitura — com a lacuna dita quando não há
   * fenómeno declarado, porque um Plano de Observação sem ele não tem o que observar. */
  {
    /* Sem filtro de «gabarito vazado»: este ficheiro não o tem, e a secção «## Fenómeno» também
     * não — a coerência entre a linha e a secção vale mais do que uma limpeza que só metade do
     * documento faria. */
    const fenomeno = emLista(respostaDo(envelope, 'fenomeno')).map((v) => String(v).trim()).filter(Boolean);
    saida.push(fenomeno.length
      ? '**Fenómeno.** ' + fenomeno.join(' · ')
      : '**Fenómeno.** [Preencher: o que se vai olhar — comportamentos observáveis, não impressões.]');
    saida.push('');
  }

  const secao = (titulo, corpo) => {
    saida.push('## ' + titulo);
    saida.push('');
    for (const linha of corpo) saida.push(linha);
    saida.push('');
  };
  const lista = (titulo, valor) => {
    const itens = emLista(valor);
    secao(titulo, itens.length ? itens.map((v) => '- ' + v) : ['- [a decidir]']);
  };
  const prosa = (titulo, valor) => {
    secao(titulo, [valor === null || valor === '' ? '[a decidir]' : String(valor)]);
  };

  // O ÂMBITO que o cabeçalho fixa: QUAL plano esta observação observa, e o horizonte de fundo.
  // Os dois são nós respondíveis e não tinham destino nenhum — o documento lia o plano e não
  // dizia qual era, e o horizonte declarado sumia.
  prosa('Plano de ensino', respostaDo(envelope, 'plano-de-ensino'));
  prosa('Horizonte', respostaDo(envelope, 'horizonte'));

  prosa('Pergunta', respostaDo(envelope, 'question'));
  lista('Fenômeno', respostaDo(envelope, 'fenomeno'));
  // Campo empírico e Contexto agora vêm do PLANO referenciado (não do PO): o PO não duplica
  // a dose, o calendário, o volume nem a condição de registro — ele os lê na geração.
  prosa('Campo empírico', comporCampoEmpirico(envelope, plano));
  prosa('Contexto', comporContexto(envelope, plano));
  // O ESCOPO OBSERVADO (Bloco 2): as dimensões e os itens de cada uma. O conteúdo declara que a
  // dimensão «organiza a folha de captura: cada dimensão vira um bloco, e os itens dela viram as
  // colunas» — e o PO é a NORMA do que se observa: sem esta seção, o escopo existia só na folha
  // derivada e o documento que o professor assina não dizia o que observa. Os ITENS saem em
  // TABELA (dimensão ↔ itens), que é a forma chave-valor do par.
  /* AS DIMENSÕES SÃO TRÊS EIXOS, E NÃO UMA LISTA SOB «TÉCNICA» (04/11/2026).
   *
   * O QUE ESTAVA ERRADO, e era de leitura. As dimensões nascem do plano como `<eixo> — <bloco>`,
   * com o eixo ESCRITO no conteúdo (`doPlano.eixo: "Técnica"`) — de modo que o documento listava
   * «Técnica — Musicalidade» e «Técnica — Expressão». O conteúdo delas («resposta ao pulso na
   * marcação», «olhar acompanha o braço») é **poiésis**, e o rótulo era uma afirmação falsa sobre
   * o que se mede. A pesquisadora: «elementos como musicalidade e expressão pertencem estritamente
   * ao eixo da poiesis e jamais devem ser rotulados ou agrupados sob o eixo técnico».
   *
   * NADA É RENOMEADO NO DADO (P-03). Os rótulos gravados nos POs continuam a ser os que lá estão,
   * e os `itens-por-dimensao` referenciam-nos pelo nome. O que muda é a LEITURA — a mesma regra da
   * §5 da aula, e a mesma declaração (`motor/nucleo/eixos.js`): o prefixo sai, e o bloco fica.
   *
   * O CORPO É UM EIXO E NÃO TEM DIMENSÕES NO PO: o que ele leva é o PONTO DE PARTIDA de cada
   * sujeito e as RESTRIÇÕES declaradas — que é o que o professor consolidou da anamnese, e é o
   * mesmo par que a §5 da aula publica. Sem sujeito escolhido, o eixo DIZ que falta. */
  const baseDoPO = linhaDeBaseDoActo(opcoes) || { nome: '', em: null, turma: '', alunas: [], recorte: [] };
  /* O QUE OS EXERCÍCIOS DECLARAM NO CORPO (03/12/2026) — ver `categoriasDoCorpoDoCiclo`. Lido uma
   * vez: serve às dimensões (para a expressão entrar), aos itens (para ela ter o que observar) e à
   * coluna «No corpo» de todas as linhas. */
  const categoriasDoCiclo = categoriasDoCorpoDoCiclo(plano, contexto.escola);
  const dimensoesDoPo = emLista(respostaDo(envelope, 'dimensoes-de-observacao'));
  const porEixo = new Map();
  for (const d of dimensoesDoPo) {
    const bloco = blocoDaDimensao(d);
    const eixo = eixoDoBloco(bloco);
    if (!porEixo.has(eixo)) porEixo.set(eixo, []);
    porEixo.get(eixo).push(bloco);
  }
  /* A LISTA continua a ser a declaração do professor — mas lida pelo BLOCO, e não pelo rótulo com
   * o eixo errado à frente. É ela que a listagem e o cartão leem. */
  const declaradas = [];
  for (const d of dimensoesDoPo) {
    const bloco = blocoDaDimensao(d);
    if (bloco && declaradas.indexOf(bloco) === -1) declaradas.push(bloco);
  }
  /* A EXPRESSÃO ENTRA PELO EXERCÍCIO (03/12/2026).
   *
   * Palavras dela: «faltou o da expressão. Porque agora eu tenho lá braços que eu coloquei dentro
   * do GT». A lista de dimensões vinha só dos blocos que o plano marca — e não há bloco «Expressão»
   * com volume próprio na aula dela: os braços estão DENTRO do exercício, no Estilo. A regra que
   * ela ditou é a implicação: se o exercício declara braço (ou cabeça), a expressão trabalha-se
   * ali, e por isso observa-se.
   *
   * A ORDEM É A CANÓNICA, e por isso a lista é reordenada depois de a expressão entrar: a mesma
   * lista de blocos, na ordem em que a aula os tem. */
  for (const bloco of blocosQueAsCategoriasDeclaram(categoriasDoCiclo)) {
    if (declaradas.indexOf(bloco) === -1) declaradas.push(bloco);
  }
  declaradas.sort((a, b) => {
    const ia = BLOCOS_DA_AULA.indexOf(blocoDaDimensao(a));
    const ib = BLOCOS_DA_AULA.indexOf(blocoDaDimensao(b));
    return (ia === -1 ? BLOCOS_DA_AULA.length : ia) - (ib === -1 ? BLOCOS_DA_AULA.length : ib);
  });
  lista('Dimensões observadas', declaradas);
  {
    /* OS OBJETIVOS DO PLANO ENTRAM COMO CRITÉRIOS (06/11/2026) — o híbrido decidido por ela na
     * §5.15: o que o plano decide não se reescreve, e o campo do professor fica com o critério.
     * Sem plano legível, a lista é a que o PO tem — e o documento não inventa nada. */
    /* AS LINHAS SÃO AS DIMENSÕES RESOLVIDAS (03/12/2026) — e não só as que o envelope declarou.
     * Era `emLista(respostaDo(envelope,'dimensoes-de-observacao'))`, e com isso a expressão — que
     * entra pela decomposição dos exercícios — ficava fora da tabela mesmo depois de entrar na
     * lista de cima: as duas secções do MESMO documento diriam coisas diferentes. */
    const itens = itensComObjetivos(
      itensPorDimensao(respostaDo(envelope, 'itens-por-dimensao'), declaradas), plano);
    /* AS CATEGORIAS DO CORPO QUE CADA DIMENSÃO OBSERVA (03/12/2026) — a coluna «No corpo».
     *
     * Palavras dela: «o que é que tá dentro da musicalidade e da expressão? […] o da categoria
     * braço e cabeça. E o que que são os elementos da técnica aqui? […] então é pé, peso e perna.
     * Daí tem que se referir aos elementos no corpo, né? Que estão marcados também, que foi o
     * professor que escolheu.»
     *
     * A REGRA É A DE `eixos.js` (`CATEGORIAS_DO_BLOCO`), filtrada pelo que o ciclo DECLARA: um
     * ciclo sem braço nos exercícios não imprime «Braço». A musicalidade não tem categorias — o que
     * ela observa é a música, e o critério é a frase que o professor escreve no plano. */
    const noCorpo = (bloco) => {
      const doBloco = (bloco === 'Musicalidade'
        ? [] : eixoDoBloco(bloco) === 'poiesis'
          ? CATEGORIAS_DO_BLOCO.expressao : CATEGORIAS_DO_BLOCO.tecnica);
      return categoriasDoCiclo.filter((c) => doBloco.indexOf(c) !== -1);
    };
    /* A COLUNA DO EIXO É DECLARADA, e não deduzida por quem lê o documento. É o que impede a
     * reincidência: o eixo deixa de ser um prefixo dentro do nome e passa a ser um campo. */
    const linhasPorEixo = { corpo: [], tecnica: [], poiesis: [] };
    for (const i of itens) {
      const bloco = blocoDaDimensao(i.dimensao);
      const eixo = eixoDoBloco(bloco);
      const categorias = noCorpo(bloco);
      const itensDaVez = i.itens.length
        ? i.itens
        /* A EXPRESSÃO OBSERVA O CORPO E SÓ ELE: não há objetivo marcado para ela no plano, e as
         * categorias do exercício são exactamente o que ali se olha. Sem isto a linha saía
         * `[a decidir]` sobre um dado que o professor já declarou no Estilo. */
        : (bloco === 'Expressão' ? categorias : []);
      if (linhasPorEixo[eixo]) {
        linhasPorEixo[eixo].push([
          '**' + bloco + '**',
          categorias.length ? categorias.join(' · ') : (bloco === 'Musicalidade' ? 'a música' : '—'),
          itensDaVez.join('; ') || '[a decidir]',
        ]);
      }
    }
    /* O CORPO: APONTA, NÃO COPIA. O ponto de partida de cada sujeito já está na secção «Linha de
     * base», e repeti-lo aqui punha a mesma afirmação duas vezes no mesmo documento — a segunda
     * cópia é a que fica para trás quando a primeira é corrigida. O eixo diz ONDE o corpo se
     * observa e QUANTOS sujeitos estão declarados; o registo fica no sítio dele. É a mesma
     * disciplina da §5 da aula, onde o corpo aponta para o plano e para o PO em vez de os repetir. */
    /* O EIXO DO CORPO: UM GRUPO POR LINHA, E SÓ OS QUE TÊM ASPECTOS ESCOLHIDOS (06/11/2026).
     *
     * Era «Ponto de partida» (quantos sujeitos) e «Restrições». As duas linhas deixaram de existir
     * como campos: o ponto de partida é o recorte do passo 4, e as restrições físicas passaram a
     * ser declaradas na linha de base (a anamnese por sujeito). O que se imprime aqui é o recorte
     * — os mesmos grupos que a folha do passo 4 mostra, na mesma ordem, e nada mais. É a mesma
     * arrumação das dimensões: o eixo, o grupo, o que nele se observa. */
    /* AS TRÊS COLUNAS VALEM PARA OS TRÊS EIXOS. O corpo já É o recorte do corpo — a coluna «No
     * corpo» não tem o que dizer dele, e imprime «—». Uma linha com menos células do que o
     * cabeçalho parte a tabela no Markdown, e o extrator lê a metade. */
    const gruposDoCorpo = agruparRecorte(baseDoPO.recorte);
    if (gruposDoCorpo.length) {
      for (const g of gruposDoCorpo) {
        linhasPorEixo.corpo.push(['**' + g.grupo + '**', '—', g.aspectos.join('; ')]);
      }
    } else {
      linhasPorEixo.corpo.push(['**Recorte do corpo**', '—',
        '[a decidir: a linha de base da turma ainda não tem recorte — ele é o passo 4 do Corpo]']);
    }
    /* AS RESTRIÇÕES FICAM (06/11/2026) — e é a única linha desta tabela que continua a ser
     * escrita à mão no PO. A razão é factual, e foi verificada no conteúdo da anamnese: ela regista
     * «Dor/desconforto» como um estado da mobilidade do cambré (uma observação), e não tem campo
     * para lesão, cirurgia ou limitação médica. O recorte escolhe o que se observa sem perguntar o
     * que não se pode pedir. Este é o único sítio do sistema onde «lesão, dor, limitação médica» se
     * DECLARA (P-22) — tirá-lo apagaria a informação, e não a tornaria redundante. */
    const restricoes = String(respostaDo(envelope, 'restricoes') || '').trim();
    linhasPorEixo.corpo.push(['**Restrições**', '—', restricoes || 'sem restrições declaradas']);

    const corpo = ['| Eixo | Dimensão | No corpo | Itens |', '|:--|:--|:--|:--|'];
    for (const e of EIXOS) {
      for (const [rotulo, noCorpoDaVez, valor] of linhasPorEixo[e.id] || []) {
        corpo.push('| ' + e.rotulo + ' | ' + rotulo + ' | ' + noCorpoDaVez + ' | ' + valor + ' |');
      }
    }
    /* Nenhuma dimensão caiu em eixo nenhum — e isso não se cala: a tabela diz que o PO declarou
     * dimensões e nenhuma foi classificada. */
    if (corpo.length === 2 && itens.length) {
      for (const i of itens) {
        corpo.push('| — | **' + i.dimensao + '** | — | ' + (i.itens.join('; ') || '[a decidir]') + ' |');
      }
    }
    secao('Itens de cada dimensão', corpo);
  }
  // A metodologia e a notação vêm do PLANO referenciado (declaradas, nunca deduzidas — P-16).
  // Sem plano, a lacuna sai declarada; o PO não as re-coleta.
  prosa('Metodologia e notação', comporMetodologiaENotacao(plano));
  // Sujeitos: os apelidos (um por linha). AS FLUTUANTES SAÍRAM (06/11/2026): quem entra e sai do
  // grupo passou a ser o elenco que a linha de base da turma fixa — uma lista à parte no PO seria
  // a segunda declaração do mesmo facto, e a que ficasse para trás seria a que o documento lê.
  lista('Sujeitos', baseDoPO.alunas.length ? baseDoPO.alunas : respostaDo(envelope, 'sujeitos'));

  // A «Norma estabelecida» NÃO é perguntada pelo formulário: a norma que o cabecalho pede é a
  // METODOLOGIA (RAD/Vaganova/…), um conceito distinto do padrão de referência do PO. A lacuna
  // sai declarada — nunca preenchida por inferência da metodologia.
  secao('Norma estabelecida', ['- ' + LACUNA_NORMA]);

  // O ponto de partida sai como tabela; sem aluna, a tabela sai vazia (o validador acusa o
  // provisório, não o silêncio). As RESTRIÇÕES FÍSICAS (P-22) são o nó seguinte e saem na sua
  // própria seção: quando vinham aqui, o título `###` e o valor entravam como LINHAS da tabela
  // (`linhaDeBase: [ {…}, "### Restrições físicas declaradas (P-22)", "Nenhuma" ]`), e a leitura
  // as imprimia como se fossem dimensões da linha de base.
  secao('Linha de base', tabelaDoRecorte(baseDoPO.recorte));
  lista('Restrições físicas declaradas', respostaDo(envelope, 'restricoes'));

  /* OS CRITÉRIOS DE INCLUSÃO E DE EXCLUSÃO DEIXARAM DE SE PERGUNTAR (06/11/2026) — e continuam a
   * existir no documento, porque um recorte sem borda não é um recorte. O que os define passou a
   * ser o que o professor JÁ decidiu no passo 4: o que ele escolheu é o que entra; o resto da
   * anamnese é o que fica de fora, e a ausência declara-se em vez de se omitir. É a diferença
   * entre «não olhei» e «não olho» — e é ela que dá valor à evidência. */
  const gruposDaInclusao = agruparRecorte(baseDoPO.recorte);
  lista('Critérios de inclusão', gruposDaInclusao.length
    ? gruposDaInclusao.map((g) => g.grupo + ': ' + g.aspectos.join('; '))
    : null);
  const quantosDoRecorte = gruposDaInclusao.reduce((soma, g) => soma + g.aspectos.length, 0);
  const totalDaAnamnese = Number(opcoes && opcoes.universoDoCorpo) || null;
  lista('Critérios de exclusão', gruposDaInclusao.length
    ? ['Os aspectos do corpo que o recorte do passo 4 não selecionou'
      + (totalDaAnamnese ? ' (' + quantosDoRecorte + ' de ' + totalDaAnamnese + ')' : '')
      + ' — a ausência é declarada, e não é esquecimento: o que fica de fora está nomeado no índice '
      + 'do recorte']
    : null);

  saida.push('## Justificativa');
  saida.push('');
  const subcampo = (nome, valor) => {
    saida.push('### ' + nome);
    saida.push('');
    saida.push(valor === null || valor === '' ? '[a decidir]' : String(valor));
    saida.push('');
  };
  subcampo('referenceToProblem', justificativa.referenceToProblem);
  subcampo('explanationOfCut', justificativa.explanationOfCut);
  subcampo('whatIsLeftOut', justificativa.whatIsLeftOut);
  subcampo('theoreticalBasis', justificativa.theoreticalBasis);

  prosa('Condições de contorno da execução', respostaDo(envelope, 'condicoes-de-contorno'));
  lista('Limitações', respostaDo(envelope, 'limitacoes'));

  // OS MÓDULOS CONDICIONAIS (o horizonte de conjunto e o compromisso de reavaliação): quatro nós
  // respondíveis que não chegavam a documento nenhum. Cada módulo é UMA seção com dois
  // SUBCAMPOS, na forma do `###` (a mesma da Justificativa) — e o título do `###` é a chave do
  // schema, que é o que o validador casa.
  secao('Horizonte do conjunto', [
    '### objetivoGeralDeConjunto', '',
    textoOuLacuna(respostaDo(envelope, 'objetivo-geral-de-conjunto')), '',
    '### numeroEstimadoDeCiclos', '',
    textoOuLacuna(respostaDo(envelope, 'numero-estimado-de-ciclos')),
  ]);
  secao('Compromisso de reavaliação', [
    '### marcosDecididosAte', '',
    textoOuLacuna(respostaDo(envelope, 'marcos-decididos-ate')), '',
    '### criterioDeExtensao', '',
    textoOuLacuna(respostaDo(envelope, 'criterio-de-extensao')),
  ]);

  saida.push('## Checklist de validação');
  saida.push('');
  for (const [id, chave] of CHECKLIST) {
    const marcado = checklist[chave];
    const rotulo = rotuloDaFolha(id, chave);
    // O título do `###` é a CHAVE do schema (é ela que o validador casa); o texto do
    // item é o rótulo humano — o professor lê o nome, o extrator lê a chave.
    saida.push('### ' + chave);
    saida.push('');
    saida.push('- [' + (marcado ? 'x' : ' ') + '] ' + rotulo);
    saida.push('');
  }

  return {
    markdown: saida.join('\n') + '\n',
    meta: {
      frente: 'PO',
      ciclo: contexto.ciclo || 'NN',
      escola: identidade.escola,
      responsavel: identidade.professor,
      professor: identidade.professor,
      title: tituloDoPO(contexto),
      state: estado,
    },
    checklist,
    estado,
  };
}

module.exports = {
  valorDe,
  condicaoDeRegistroEmTexto,
  respostaDo,
  emLista,
  turmaDoDocumento,
  itensDaDimensao,
  itensPorDimensao,
  objetivosPorBlocoDoPlano,
  itensComObjetivos,
  textoOuLacuna,
  rotulosDoChecklist,
  derivadosDoChecklist,
  ROTULOS_DO_CONTEXTO,
  COMPOR_DO_CONTEXTO,
  ROTULO_DO_CHECKLIST,
  comporPeriodicidade,
  comporMedida,
  comporData,
  comporCampoEmpirico,
  comporContexto,
  agruparRecorte,
  tabelaDoRecorte,
  linhaDeBaseDoActo,
  derivarPO,
  estadoDoPO,
  obrigatoriosDoPO,
  LACUNA_NORMA,
  CHECKLIST,
};

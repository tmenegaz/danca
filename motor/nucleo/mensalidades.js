/**
 * mensalidades.js — O EXTRATO MENSAL DE CADA ESCOLA (16/11/2026).
 *
 * O QUE ELA PEDIU: «eu preciso ter também uma forma de acompanhar mês a mês o pagamento de cada
 * escola, como se fosse um extrato, e com um botão que indica se foi pago. Quando eu clicar ali que
 * foi pago aquele mês, então vai ter ali também a data do pagamento, o plano que a escola
 * contratou.» E, do lado da escola: «se ela estiver inadimplente ou se chegar a data do vencimento
 * e ela quiser pagar, ela pode clicar […] ali vai aparecer então a chave Pix.»
 *
 * O QUE ESTE MÓDULO É, e o que ele NÃO é. É o LIVRO: uma lista de competências pagas, uma por
 * escola e por mês, com o valor que foi cobrado naquele mês e o plano que estava em vigor. Não é
 * um sistema de cobrança — não emite boleto, não fala com banco, não lembra ninguém. A conciliação
 * é manual, por decisão dela, e é por isso que o único gesto aqui é «isto foi pago».
 *
 * A COMPETÊNCIA É UM MÊS DE CALENDÁRIO, no fuso da escola. «Janeiro» é o que aconteceu entre 1 de
 * janeiro e 31 de janeiro — não trinta dias a contar da adesão. É a forma que se confere contra um
 * extrato bancário, e é a única que ela pode comparar com o que vê no banco.
 *
 * O VENCIMENTO É O DIA DA ADESÃO. Uma escola que começou a 16/11 vence a 16 de cada mês — é a
 * prática, e é o que torna «o próximo vencimento» uma data que se sabe sem perguntar a ninguém. Um
 * dia 31 num mês de 30 vence no último dia do mês: uma data que não existe é pior do que uma data
 * deslocada, porque não se pode pagar.
 *
 * O QUE NÃO ESTÁ PAGO FICA «EM ABERTO», e não «atrasado»: a distinção entre as duas é uma decisão
 * dela (a partir de quando é que se cobra juros? avisa-se?), e não está tomada. O módulo diz o que
 * sabe — a data passou ou não passou —, e a frase que se lê é derivada disso, num sítio só.
 */

const fuso = require('./fuso.js');
/* O CATÁLOGO — para dizer o que o plano inclui, que é metade da conta da capacidade a mais. A outra
 * metade é o registo comercial, que chega por parâmetro. Duas fontes, nenhuma copiada para o ecrã. */
const comercial = require('./comercial.js');
/* O ESTADO DA COBRANÇA PIX DE CADA MÊS é decidido AQUI, e não em cada página (25/11/2026).
 * A direcção da dependência é esta e não a inversa: `cobrancas.js` não sabe de contratos, de
 * ensaios nem de calendários — sabe ler um documento Pix. Quem tem o relógio é este módulo, e por
 * isso é ele que pergunta. */
const cobrancasDoNucleo = require('./cobrancas.js');
/* O CONTADOR DE AULAS (25/11/2026). Entra aqui pela mesma razão que as cobranças: é esta função que
 * tem o contrato (e portanto a franquia), e é ela que produz a linha do mês. O excedente de um mês
 * tem de aparecer na conta do mês seguinte, discriminado — e essa linha é desta função. */
const contadorDeAulas = require('./contador-de-aulas.js');

/** UMA chave com a lista dentro — a mesma forma dos descontos, e pelo mesmo motivo: o KV não se
 *  enumera, e uma chave por mês obrigaria a listar para desenhar o extrato. */
const CHAVE = 'financeiro/mensalidades';

/**
 * O DIA LOCAL, no formato `AAAA-MM-DD`.
 *
 * A conversão é do `fuso.js`, e não de `toISOString().slice(0,10)`: um pagamento às 22h de 31 de
 * janeiro em Passo Fundo é 01h de 1 de fevereiro em UTC, e cortar o ISO punha-o no mês seguinte —
 * a competência errada, no livro, para sempre. É o mesmo defeito do «habilitada ao meio-dia e 25»,
 * agora com uma consequência contabilística.
 */
function diaDoInstante(iso) {
  const p = fuso.partesLocais(iso);
  return p ? p.ano + '-' + p.mes + '-' + p.dia : '';
}

/** O mês de calendário de um instante: `2026-11`. */
function competencia(iso) {
  return diaDoInstante(iso).slice(0, 7);
}

/** `2026-11` → `{ ano: 2026, mes: 11 }`. Um valor que não seja mês devolve `null`. */
function partesDaCompetencia(mes) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(mes || ''));
  if (!m) return null;
  const ano = Number(m[1]);
  const numero = Number(m[2]);
  if (!ano || numero < 1 || numero > 12) return null;
  return { ano, mes: numero };
}

/** O último dia de um mês. `new Date(ano, mes, 0)` é o dia 0 do mês seguinte — o último deste. */
function ultimoDia(ano, mes) {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

/** O dia do mês em que o contrato começou. Sem contrato datado, o dia 1. */
function diaDaAdesao(iso) {
  const texto = diaDoInstante(iso);
  const dia = texto ? Number(texto.slice(8, 10)) : 0;
  return dia >= 1 && dia <= 31 ? dia : 1;
}

/** O vencimento de uma competência: `2026-11` + adesão a 16 → `2026-11-16`. */
function vencimentoDe(mes, dia) {
  const p = partesDaCompetencia(mes);
  if (!p) return null;
  const d = Math.min(Math.max(1, Number(dia) || 1), ultimoDia(p.ano, p.mes));
  return String(p.ano) + '-' + String(p.mes).padStart(2, '0') + '-' + String(d).padStart(2, '0');
}

/** A competência seguinte (e a anterior) — a aritmética do calendário, sem `Date` a atravessar
 *  fusos: `2026-12` + 1 → `2027-01`. */
function somarMeses(mes, quantos) {
  const p = partesDaCompetencia(mes);
  if (!p) return '';
  const total = (p.ano * 12) + (p.mes - 1) + Number(quantos || 0);
  const ano = Math.floor(total / 12);
  const numero = (total % 12) + 1;
  return String(ano) + '-' + String(numero).padStart(2, '0');
}

/** As competências entre duas datas, inclusive. Vazio quando o fim é antes do princípio. */
function mesesEntre(de, ate) {
  const inicio = competencia(de);
  const fim = competencia(ate);
  if (!inicio || !fim) return [];
  const lista = [];
  let atual = inicio;
  /* O TECTO É UMA REDE, não uma regra: um contrato com data no futuro distante produziria uma
   * lista sem fim, e uma página que não abre. Cem meses são oito anos — mais do que qualquer
   * escola deste sistema tem, e o suficiente para a lista continuar a ser uma lista. */
  for (let i = 0; i < 100 && atual && atual <= fim; i += 1) {
    lista.push(atual);
    atual = somarMeses(atual, 1);
  }
  return lista;
}

/** `2026-11` → `novembro de 2026`. O rótulo é o que ela lê no extrato, e não um número. */
const NOMES_DOS_MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho',
  'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

function nomeDoMes(mes) {
  const p = partesDaCompetencia(mes);
  if (!p) return '';
  return NOMES_DOS_MESES[p.mes - 1] + ' de ' + p.ano;
}

/** `6990` → `69,90`. Uma formatação de dinheiro por módulo — a do painel é para o HTML, esta é
 *  para as FRASES que o núcleo escreve (a recusa do valor recebido). Duas cópias de `toFixed(2)`
 *  não divergem em número, mas divergem em arredondamento no dia em que uma for tocada. */
function reaisDe(emCentavos) {
  const c = Math.max(0, Math.round(Number(emCentavos) || 0));
  return (c / 100).toFixed(2).replace('.', ',');
}

/** O livro inteiro, como lista. Ausente ou ilegível → lista vazia («ainda não há pagamentos»). */
async function lerLivro(kv) {
  return (await lerLivroEstrito(kv)).lista;
}

/**
 * O LIVRO LIDO COM O ERRO DITO — e a diferença custa DINHEIRO (08/12/2026).
 *
 * `lerLivro` devolve `[]` quando a leitura falha, e para uma PÁGINA isso é o certo: sem o livro, o
 * extrato mostra os meses por cobrar em vez de rebentar. Para uma ESCRITA é o contrário: o
 * `registarPagamento` faz `ler-modificar-gravar`, e com uma lista vazia o «gravar» escrevia **um
 * único registo** por cima do livro inteiro. Uma leitura que falhou por um instante — cota, blip de
 * borde, KV a replicar — apagava o histórico de pagamentos de TODAS as escolas, e a página seguinte
 * mostrava tudo em aberto como se ninguém tivesse pago nada.
 *
 * `[]` e «não consegui ler» são respostas diferentes, e a diferença é a que separa «este mês não
 * tem pagamento» de «não sei se tem». Quem VAI ESCREVER usa esta função e recusa-se a gravar
 * quando ela diz que não leu. */
async function lerLivroEstrito(kv) {
  if (!kv || typeof kv.get !== 'function') {
    return { ok: false, lista: [], erro: 'sem KV nesta ligação' };
  }
  let texto;
  try {
    texto = await kv.get(CHAVE);
  } catch (erro) {
    return { ok: false, lista: [], erro: 'não li o livro: ' + ((erro && erro.message) || String(erro)) };
  }
  /* A CHAVE AUSENTE É UM LIVRO VAZIO, e é o único caso em que «vazio» é uma afirmação: o KV
   * respondeu `null` porque não há nada lá, não porque não se conseguiu perguntar. */
  if (texto === null || texto === undefined || texto === '') return { ok: true, lista: [] };
  let guardado;
  try {
    guardado = JSON.parse(texto);
  } catch (erro) {
    return { ok: false, lista: [], erro: 'o livro não é JSON legível — não escrevo por cima dele' };
  }
  const lista = Array.isArray(guardado && guardado.lista) ? guardado.lista : [];
  return { ok: true, lista: lista.filter((l) => l && l.escola && partesDaCompetencia(l.mes)) };
}

/**
 * O LIVRO SÓ CRESCE. A TRAVA, E É ESTRUTURAL (08/12/2026).
 *
 * O QUE ELA IMPEDE, e aconteceu. Em 07/12 o livro da produção passou de 7 linhas a 0 por um `put`
 * que o esvaziou — o meu guião das bancadas, que podava o livro por nome. O dado não voltou: o KV
 * não guarda versões. Uma regra de conduta («não apagues o livro») não teria travado nada, porque o
 * guião não sabia que estava a apagar o livro: ele sabia que estava a podar uma lista, e a lista era
 * o livro.
 *
 * A TRAVA É ARITMÉTICA, e vive onde se escreve. Toda a escrita do livro passa por aqui, e aqui
 * compara-se o que vai ser gravado com o que está gravado: **se o novo tiver menos linhas do que o
 * antigo, não se grava.** Apagar um pagamento deixa de ser um efeito possível de um `put` — passa a
 * ser uma operação que o código recusa, com o número das duas listas à frente.
 *
 * PORQUE É QUE ISTO NÃO BLOQUEIA NADA LEGÍTIMO. Um pagamento novo acrescenta uma linha; corrigir o
 * mesmo mês e a mesma relação substitui uma (mesma contagem); acrescentar um mês de outra relação
 * soma. Nenhum gesto normal do produto encurta o livro. Quem precisar mesmo de tirar uma linha fá-lo
 * à mão, no painel da Cloudflare, e assina-o — que é o que se quer de uma operação irreversível.
 *
 * A LEITURA É ESTRITA, e a recusa a gravar sem ela vale aqui outra vez: sem saber o que está
 * gravado não se sabe se o novo é menor, e «não sei» não autoriza escrever.
 */
async function gravarLivro(kv, lista, em) {
  if (!kv || typeof kv.put !== 'function') return { ok: false, erro: 'sem KV nesta ligação' };
  const nova = Array.isArray(lista) ? lista : [];
  const lido = await lerLivroEstrito(kv);
  if (!lido.ok) return { ok: false, erro: lido.erro + ' — nada foi gravado no livro' };
  if (nova.length < lido.lista.length) {
    return {
      ok: false,
      erro: 'o livro não encolhe: iam gravar-se ' + nova.length + ' linha(s) sobre '
        + lido.lista.length + ' que já existem. O registo de pagamento não se apaga por um `put`'
        + ' — se for mesmo preciso, faça-o à mão e assine-o. Nada foi gravado.',
      antes: lido.lista.length, depois: nova.length,
    };
  }
  try {
    await kv.put(CHAVE, JSON.stringify({ lista: nova, atualizadoEm: em }));
    return { ok: true, antes: lido.lista.length, depois: nova.length };
  } catch (erro) {
    return { ok: false, erro: (erro && erro.message) || String(erro) };
  }
}

/**
 * REGISTA UM MÊS COMO PAGO — e a operação é do livro inteiro, não de uma chave.
 *
 * O `ler-modificar-gravar` tem a janela que todo o KV desta casa tem. Aqui ela é pequena e
 * conhecida: um pagamento é um clique dela, e dois cliques simultâneos sobre o MESMO mês escrevem
 * o mesmo facto. O que não se pode perder é o valor: ele é gravado no momento do clique, e não
 * recalculado depois — um mês pago em janeiro por R$ 69,90 continua a ser R$ 69,90 em dezembro,
 * mesmo que o plano da escola tenha mudado.
 *
 * `pago: false` NÃO É OFERECIDO, e é de propósito: ela foi directa — «não tem como eu clicar e
 * dizer não pago, isso não existe». Desfazer um pagamento registado é uma correção de contabilidade
 * manual, e não um botão ao lado do botão que paga.
 */
/**
 * A CÓPIA DE CADA PAGAMENTO — e porque é que o livro deixou de ser a única memória (08/12/2026).
 *
 * O QUE ACONTECEU, e é o pior dano que este sistema sofreu. O livro é UMA chave
 * (`financeiro/mensalidades`) com a lista de todas as escolas, reescrita inteira a cada pagamento.
 * Em 07/12 o expurgo das escolas de teste da produção **podou-a** — levou as sete linhas pagas da
 * `breu` (2026-11 a 2027-05) — e o KV não guarda versões. A proprietária perguntou, dias depois:
 * «a gente persiste o registro do pagamento? A gente não tá perdendo esses dados?» Estava a perder.
 *
 * A FORMA É O DEFEITO: uma chave só, mutável, reescrita por inteiro, alcançável por qualquer
 * ferramenta que saiba o nome dela. Nenhuma correção de leitura conserta isso.
 *
 * A CÓPIA POR PAGAMENTO é append-only e vive FORA de todos os prefixos de expurgo
 * (`bastidores/<escola>/` e `<escola>/`): `financeiro/pagamentos/<escola>/<mês>`. Uma chave por
 * escola e mês, com a lista de registos daquele mês (um por relação). O expurgo de uma escola não a
 * alcança, um `put` errado noutro sítio não a alcança, e uma leitura falhada do livro não a apaga.
 *
 * O QUE ELA NÃO É: não é o caminho de leitura. O extrato continua a ler o livro numa só `get` — a
 * cota do `kv.list` já estourou duas vezes nesta casa, e uma leitura por escola seriam vinte. A
 * cópia é a memória de recurso, e a reconstituição é uma ferramenta (`tools/reconstituir-o-livro.js`),
 * não um caminho quente.
 */
function chaveDaCopiaDoPagamento(escola, mes) {
  return 'financeiro/pagamentos/' + String(escola || '').trim() + '/' + String(mes || '').trim();
}

/** Grava o registo na cópia append-only. Substitui o registo da MESMA relação, e não acrescenta. */
async function copiarPagamento(kv, registo) {
  if (!kv || typeof kv.get !== 'function' || typeof kv.put !== 'function') {
    return { ok: false, erro: 'sem KV nesta ligação' };
  }
  const chave = chaveDaCopiaDoPagamento(registo.escola, registo.mes);
  let anteriores = [];
  try {
    const texto = await kv.get(chave);
    if (texto) {
      const d = JSON.parse(texto);
      anteriores = Array.isArray(d && d.registos) ? d.registos : [];
    }
  } catch (erro) {
    /* A CÓPIA NÃO SE GRAVA SOBRE UMA LEITURA FALHADA, pela mesma razão do livro: sobrescrever aqui
     * seria apagar o registo de um mês em vez de lhe acrescentar o de hoje. */
    return { ok: false, erro: 'não li a cópia de ' + chave + ': ' + ((erro && erro.message) || String(erro)) };
  }
  const daMesmaRelacao = (r) => String((r && r.relacao) || '') === String(registo.relacao || '');
  const lista = anteriores.filter((r) => !daMesmaRelacao(r)).concat([registo]);
  try {
    await kv.put(chave, JSON.stringify({ escola: registo.escola, mes: registo.mes, registos: lista }));
    return { ok: true, chave, registos: lista.length };
  } catch (erro) {
    return { ok: false, erro: 'não gravei a cópia em ' + chave + ': ' + ((erro && erro.message) || String(erro)) };
  }
}

/**
 * REGISTAR O PAGAMENTO DE UM MÊS — o acto da conciliação.
 *
 * `manterSeJaPago` (25/11/2026) é o que impede um segundo clique de REESCREVER A DATA. O botão da
 * linha diz «Marcar pago» e a página recarrega depois; um duplo clique, ou um clique numa aba que
 * ficou aberta da véspera, movia o `em` para «agora» — e a data do pagamento é o que se confere
 * contra o extrato do banco. Com a opção, um mês já pago devolve o registo que existe, com
 * `jaPago: true`, e NÃO escreve no KV.
 *
 * A opção é do CHAMADOR, e não o comportamento por omissão: a função continua a ser a primitiva que
 * grava o que lhe pedem, e é a rota do botão que diz «este gesto não reescreve o passado». Uma
 * primitiva que se recusasse a gravar por conta própria esconderia a regra de quem a lê.
 *
 * `relacao` (01/12/2026) é a identidade do contrato a que este pagamento pertence — o instante em
 * que ele começou. Sem ela, o livro tinha UMA linha por escola e mês, e a escola recriada pagava
 * novembro do contrato novo escrevendo por cima do novembro do contrato antigo: o histórico
 * passava a dizer que o dinheiro de hoje era de ontem, e o mês antigo perdia a data em que foi
 * pago. Com ela, o registo é casado e gravado dentro da sua relação; um registo antigo (sem o
 * campo) pertence à relação que já existia quando foi gravado, e a comparação com o início faz
 * essa conta. Ver `situacaoDaEscola`, que usa a mesma discriminação para desenhar os dois lados.
 */
async function registarPagamento(kv, { escola, mes, valorCentavos, recebidoCentavos,
  devidoCentavos, plano, planoNome, quando, por, manterSeJaPago, relacao } = {}) {
  if (!kv || typeof kv.put !== 'function') return { ok: false, erro: 'sem KV nesta ligação' };
  const slug = String(escola || '').trim();
  if (!slug) return { ok: false, erro: 'informe a escola' };
  if (!partesDaCompetencia(mes)) return { ok: false, erro: 'informe o mês, no formato AAAA-MM' };
  const em = String(quando || new Date().toISOString());
  /* OS TRÊS NÚMEROS DA LINHA, e cada um responde a uma pergunta diferente (25/11/2026):
   *
   *   · `valorCentavos` é a FATURA do mês — o que foi cobrado. É o que a mudança de plano compara,
   *     e é por isso que ele não leva a mora: uma conta paga com atraso não é um plano novo;
   *   · `recebidoCentavos` é o ACUMULADO que entrou naquele mês. Somam-se os pagamentos, porque
   *     uma escola pode pagar em duas vezes;
   *   · `devidoCentavos` é o que se cobrava no momento do clique, já com a mora — é ele que decide
   *     se o mês ficou QUITADO ou só PARCIAL.
   *
   * A FATURA CONTINUA A NÃO SE RECALCULAR: o valor é gravado no clique e não se reescreve depois.
   */
  const fatura = Math.max(0, Math.round(Number(valorCentavos) || 0));
  const devido = Math.max(0, Math.round(Number(devidoCentavos) || 0)) || fatura;
  /* O QUE ENTROU NESTE GESTO. Ausente, é o pagamento inteiro — o comportamento de sempre, e o que
   * o botão do painel fazia antes de existir um campo de valor. */
  const entrou = recebidoCentavos === undefined || recebidoCentavos === null
    ? devido
    : Math.round(Number(recebidoCentavos) || 0);
  if (!Number.isFinite(entrou) || entrou < 0) {
    return { ok: false, erro: 'o valor recebido tem de ser um número de cêntimos, e não negativo' };
  }
  /* O TETO ANTI-ERRO-DE-DIGITAÇÃO. Um valor mais do que o DOBRO do devido não é um acerto: é um
   * `69,90` que virou `6990`. Recusar é mais barato do que gravar R$ 6.990,00 no livro e descobrir
   * na conciliação seguinte. É uma guarda DECLARADA, e não uma regra de negócio — quem precisar de
   * registar um valor maior corrige-o à mão no livro. */
  if (devido > 0 && entrou > devido * 2) {
    return {
      ok: false,
      erro: 'o valor recebido (' + reaisDe(entrou) + ') é mais do que o dobro do devido ('
        + reaisDe(devido) + ') — confira; nada foi gravado',
    };
  }
  /* A LEITURA ESTRITA, E A RECUSA A GRAVAR SEM ELA (08/12/2026). Ver `lerLivroEstrito`: com a
   * lista vazia de uma leitura falhada, o `put` abaixo escrevia um registo por cima do livro de
   * todas as escolas. Um pagamento não se grava sobre um livro que não se leu. */
  const lido = await lerLivroEstrito(kv);
  if (!lido.ok) {
    return { ok: false, erro: lido.erro + ' — nada foi gravado' };
  }
  const lista = lido.lista;
  /* A RELAÇÃO DE UM REGISTO DO LIVRO — a mesma regra de `situacaoDaEscola`, aqui em função do
   * inicio da relação pedida: um registo que a declara pertence-lhe se a declaração for a mesma, e
   * um registo antigo (sem o campo) pertence-lhe se foi gravado depois de ela começar. Sem
   * `relacao`, a função fica com o comportamento de sempre — um mês, um registo. */
  const daRelacao = (registo) => {
    if (!registo || registo.escola !== slug || registo.mes !== String(mes)) return false;
    if (!relacao) return true;
    if (registo.relacao) return String(registo.relacao) === String(relacao);
    const marco = Date.parse(relacao);
    const quandoDoRegisto = registo.em ? Date.parse(registo.em) : NaN;
    if (Number.isFinite(quandoDoRegisto) && Number.isFinite(marco)) return quandoDoRegisto >= marco;
    return String(registo.mes) >= competencia(relacao);
  };
  const anterior = lista.find(daRelacao) || null;
  if (manterSeJaPago && anterior && (anterior.status || 'pago') === 'pago') {
    return { ok: true, jaPago: true, pagamento: anterior };
  }
  /* ZERO NÃO É UM PAGAMENTO. Gravar `recebidoCentavos: 0` num mês escreveria no livro uma linha que
   * diz «entrou nada» — e a linha seguinte, ao ler o acumulado, não a distinguiria de um mês que
   * ninguém tocou. Um mês sem pagamento fica sem linha: é assim que o extrato o mostra.
   *
   * A GUARDA VEM DEPOIS DA DE CIMA, e a ordem é o que a torna inofensiva para o mês já pago. Um mês
   * quitado tem `devidoCentavos: 0`, e o segundo clique de quem concilia traz esse zero: recusá-lo
   * aqui responderia «um pagamento de R$ 0,00 não regista nada» a quem só carregou duas vezes no
   * mesmo botão. O que ele precisa de ouvir é «já estava pago», e é o que a guarda anterior diz. */
  if (entrou === 0) {
    return { ok: false, erro: 'um pagamento de R$ 0,00 não regista nada — o mês fica em aberto' };
  }
  /* O ACUMULADO. Um registo anterior sem `recebidoCentavos` é um pagamento inteiro do tempo em que
   * só havia um — o `valorCentavos` dele é o que entrou. */
  const jaEntrou = anterior
    ? Math.max(0, Number(anterior.recebidoCentavos != null
      ? anterior.recebidoCentavos : anterior.valorCentavos) || 0)
    : 0;
  const total = jaEntrou + entrou;
  const quitado = total >= devido;
  const historico = Array.isArray(anterior && anterior.pagamentos) ? anterior.pagamentos.slice() : [];
  historico.push({ em, valorCentavos: entrou, por: por || null });
  const registo = {
    escola: slug,
    mes: String(mes),
    /* A RELAÇÃO ENTRA NO REGISTO (01/12/2026): sem ela, um mês do contrato novo e um mês do
     * contrato antigo são a mesma linha, e o segundo pagamento reescreveria o primeiro. */
    relacao: relacao ? String(relacao) : (anterior && anterior.relacao) || null,
    status: quitado ? 'pago' : 'parcial',
    valorCentavos: fatura || (anterior && Number(anterior.valorCentavos)) || 0,
    recebidoCentavos: total,
    devidoCentavos: devido,
    faltaCentavos: Math.max(0, devido - total),
    plano: plano || null,
    planoNome: planoNome || null,
    em,
    por: por || null,
    pagamentos: historico,
  };
  const semEste = lista.filter((l) => !daRelacao(l));
  semEste.push(registo);
  semEste.sort((a, b) => (a.escola === b.escola
    ? (String(a.mes) === String(b.mes)
      ? String(a.relacao || '').localeCompare(String(b.relacao || ''))
      : String(a.mes).localeCompare(String(b.mes)))
    : String(a.escola).localeCompare(String(b.escola))));
  /* A CÓPIA PRIMEIRO, e a ordem é a correção (08/12/2026). Se o livro falhar depois, o pagamento
   * já está na memória de recurso e a reconstituição fá-lo voltar. Ao contrário — livro primeiro,
   * cópia depois —, uma falha a meio deixava o registo num sítio só, que é a forma do defeito que
   * apagou as sete linhas da `breu`. */
  const copia = await copiarPagamento(kv, registo);
  if (!copia.ok) {
    return { ok: false, erro: copia.erro + ' — nada foi gravado no livro' };
  }
  /* A GRAVAÇÃO PASSA PELA TRAVA (08/12/2026): `gravarLivro` recusa um livro que encolha. Aqui ele
   * nunca encolhe — a linha do mês substitui-se a si mesma —, e é por isso que a trava ser
   * transversal não custa nada a este caminho. */
  const gravado = await gravarLivro(kv, semEste, em);
  try {
    if (!gravado.ok) throw new Error(gravado.erro);
    return { ok: true, pagamento: registo, parcial: !quitado, faltaCentavos: registo.faltaCentavos,
      copia: copia.chave };
  } catch (erro) {
    /* O LIVRO FALHOU E A CÓPIA NÃO. Diz-se as duas coisas: o pagamento está seguro, o extrato ainda
     * não o mostra, e é a reconstituição que os põe de acordo. Fingir `ok: false` faria repetir o
     * gesto e duplicar a linha. */
    return { ok: false, erro: (erro && erro.message) || String(erro), copia: copia.chave,
      registoNaCopia: true };
  }
}

/**
 * O LIVRO NÃO SE APAGA QUANDO A ESCOLA É EXPURGADA (23/11/2026, à tarde).
 *
 * Houve aqui uma `apagarEscolaDoLivro`, escrita a 17/11 com as palavras dela — «essa parte toda de
 * pagamento e financeiro […] tem que deixar de existir» —, e foi usada até ela ver o resultado:
 *
 *   «O que não pode sair é a parte financeira. Tem que manter que ela é uma escola que tem um
 *   histórico de pagamentos e de ações. […] A parte financeira não pode expurgar, ela fica para
 *   histórico. E aí a gente diz numa linha seguinte que essa escola foi expurgada.»
 *
 * A função saiu em vez de ficar sem chamador: um caminho de escrita que ninguém usa é código morto
 * que parece vivo, e o próximo que o lesse acreditaria que apagar o livro é um gesto do produto.
 *
 * O QUE ESTE MÓDULO PASSA A GARANTIR, e é a metade que faltava: uma escola **sem contrato** — é o
 * que sobra de uma escola expurgada no KV — continua a ter as suas linhas no extrato, tiradas do
 * livro. Ver `situacaoDaEscola`: os meses sem contrato são os meses que ela PAGOU, e não uma
 * contagem de meses a cobrar a partir de uma adesão que já não existe.
 */

/**
 * O RELÓGIO COMPRIMIDO — um período de mensalidade que dura minutos (17/11/2026).
 *
 * O QUE ELA PEDIU, e porquê: «Para poder testar isso, vamos colocar que um plano, ao invés de ser
 * mensal, ele dura apenas 3 minutos, que daí eu vou poder criar uma listagem e ver como é que está
 * acontecendo. Então passado o tempo de 3 minutos, já tem que pagar de novo e fazer todo o processo
 * e assim a gente tem uma listagem.»
 *
 * O QUE ISTO É, E O QUE NÃO É. Não é um segundo modelo de cobrança: é o MESMO, com o relógio
 * adiantado. Cada bloco de N minutos vale um mês de calendário — a primeira competência é a da
 * adesão, a segunda é a do mês seguinte, e por aí fora. Nada mais muda: as competências continuam a
 * ser `AAAA-MM`, o livro continua a guardar o mês, os rótulos continuam a ser «novembro de 2026». É
 * por isso que o que se vê no ensaio é o que se verá depois: o ensaio não desenha uma maquete, corre
 * o mesmo código com outra hora.
 *
 * A BASE É A ADESÃO, e não o instante em que o ensaio foi ligado: uma escola que aderiu a 17/11 tem
 * a primeira competência em novembro, e é a partir dela que os blocos contam. Sem base no passado
 * não há o que comprimir — e aí devolve-se a hora real, em vez de inventar um passado.
 *
 * O INSTANTE CAI AO MEIO-DIA UTC do vencimento da competência. É a hora que, no fuso da escola
 * (UTC−3), ainda é o MESMO dia — 12:00Z são 09:00 em Passo Fundo —, e é isso que impede a data de
 * andar um dia para trás ao ser lida.
 *
 * DESLIGADO POR OMISSÃO, e o ensaio tem de ser LIGADO por escola: sem o objecto `ensaio` (ou com
 * `minutosPorPeriodo` que não seja um número positivo) esta função devolve a hora real, e a
 * cobrança é mensal como sempre foi. É a única forma de isto não poder tocar numa escola a sério.
 */
/**
 * O MÊS EM QUE O ENSAIO COMEÇA — o primeiro que NÃO está pago (17/11/2026).
 *
 * «AGORA ESTÁ VINDO TUDO COMO PAGO JÁ. Tem que vir como aberto para eu testar a funcionalidade, se
 * está pagando, se não está pagando. […] Se chegar tudo pago, não tem como eu fazer o teste.»
 *
 * A CAUSA ERA ARITMÉTICA, e não de desenho: a base do relógio era o instante em que se ligava, e
 * nos primeiros minutos o «hoje» comprimido dá o MÊS DA BASE — o mês corrente, precisamente o que
 * já está pago. Durante dez minutos o ensaio mostrava exactamente o que o relógio real mostrava, e
 * ela não tinha um mês em aberto para conciliar. O ensaio existia e não servia para o que foi
 * pedido.
 *
 * A REGRA: o ensaio começa no mês SEGUINTE AO ÚLTIMO PAGO. Assim, no instante em que se liga há um
 * mês em aberto para pagar — o que torna o ensaio utilizável a partir do primeiro segundo —, e cada
 * período que passa acrescenta outro, que é a listagem que ela quer ver crescer.
 *
 * PORQUE O SEGUINTE AO ÚLTIMO PAGO, e não «hoje»: uma escola que pagou até janeiro tem de começar o
 * ensaio em fevereiro, e não em novembro. O que interessa não é a data de hoje, é onde o DINHEIRO
 * parou — e é isso que o livro diz.
 *
 * Sem nada pago, o mês inicial é o da adesão: é o primeiro mês que existe, e já nasce em aberto como
 * nasceria a sério. Sem adesão datada, o mês corrente.
 */
function mesInicialDoEnsaio({ escola, contrato, livro } = {}) {
  const slug = String(escola || '').trim();
  const c = contrato || {};
  const inicio = c.criadoEm || c.habilitadaEm || null;
  const pagos = (Array.isArray(livro) ? livro : [])
    .filter((l) => l && l.escola === slug && l.mes && l.status === 'pago'
      && partesDaCompetencia(l.mes))
    .map((l) => String(l.mes))
    .sort();
  if (!pagos.length) {
    return inicio ? competencia(inicio) : competencia(new Date().toISOString());
  }
  return somarMeses(pagos[pagos.length - 1], 1);
}

function instanteDoEnsaio({ contrato, ensaio, agora } = {}) {
  const real = agora instanceof Date ? agora : new Date(agora || Date.now());
  const minutos = Number(ensaio && ensaio.minutosPorPeriodo);
  if (!(minutos > 0)) return real;

  const c = contrato || {};
  const baseTexto = (ensaio && ensaio.base) || c.criadoEm || c.habilitadaEm || null;
  if (!baseTexto) return real;
  const base = new Date(baseTexto);
  if (Number.isNaN(base.getTime()) || base.getTime() > real.getTime()) return real;

  const baseIso = base.toISOString();
  const periodos = Math.floor((real.getTime() - base.getTime()) / (minutos * 60000));
  /* DE QUE MÊS PARTE A CONTAGEM (17/11/2026). Com `mesInicial` — o que a rota grava hoje —, conta-se
   * a partir do primeiro mês SEM PAGAMENTO, e o relógio nasce com um mês em aberto à frente. Sem ele
   * (um registo gravado antes desta regra), conta-se do mês da base, que era o comportamento antigo.
   * Um registo antigo não pode passar a dar erro por lhe faltar um campo novo. */
  const partida = (ensaio && partesDaCompetencia(ensaio.mesInicial))
    ? String(ensaio.mesInicial) : competencia(baseIso);
  const mes = somarMeses(partida, periodos);
  const vencimento = vencimentoDe(mes, diaDaAdesao(baseIso));
  if (!vencimento) return real;
  const deslocado = new Date(vencimento + 'T12:00:00Z');
  return Number.isNaN(deslocado.getTime()) ? real : deslocado;
}

/**
 * A SITUAÇÃO DE UMA ESCOLA — o extrato pronto a desenhar.
 *
 * `contrato` é o registo comercial (`bastidores/<escola>/comercial`, lido por `comercial.js`):
 * traz `plano`, `valorCentavos`, `capacidade` e `criadoEm`. `livro` é o que `lerLivro` devolveu.
 *
 * O QUE SAI, e o que cada campo responde:
 *   · `situacao` — `em-dia` (nada vencido em aberto), `em-aberto` (há mês vencido sem pagamento) ou
 *     `aguardando` (a escola ainda não foi habilitada: não há cobrança a correr);
 *   · `proximoVencimento` — a data do próximo mês que falta pagar, e `dias` até ela (negativo
 *     quando já passou);
 *   · `meses` — a lista do extrato, do mais recente para o mais antigo, com `status`, `vencimento`,
 *     `valorCentavos` e o `em` do pagamento quando há.
 *
 * `incluirRelacoesAnteriores` — QUEM LÊ O EXTRATO, e o que cada um vê (27/11/2026).
 *
 * Uma escola expurgada e recriada tem DUAS relações no mesmo slug: a que morreu no expurgo e a que
 * nasceu depois. O livro (`financeiro/mensalidades`) é uma chave global e guarda as duas, porque o
 * expurgo apaga por prefixo (`bastidores/<escola>/*`) e nunca o alcançou. A discriminação não é
 * possível pelo slug — é a DATA que separa: um pagamento gravado ANTES do `criadoEm` do contrato
 * em vigor não pode ser deste contrato, porque este contrato ainda não existia.
 *
 *   · `true` (o DEFAULT) — o extrato de CONTROLE, o dela, em `danca.padd.com.br`. A linha do tempo
 *     é a união: os meses do contrato em vigor mais tudo o que foi pago, de qualquer relação. A
 *     regra é a de 23/11/2026 — «a parte financeira não pode expurgar, ela fica para histórico» —,
 *     e é aqui que ela a lê. Uma recriação não apaga o que a escola pagou: essa receita existiu, e
 *     é ela que diz se há dívida antes de reabilitar.
 *   · `false` — o extrato da ESCOLA, o `/bastidores/estudio`. A relação anterior NÃO aparece: ela
 *     foi encerrada, a escola quitou, e a relação nova começa na adesão. Mostrar-lhe meses de um
 *     contrato que ela encerrou seria apresentar-lhe a contabilidade de outra pessoa — e a decisão
 *     é dela: «É meu, é para o meu controle, não para o da escola.»
 *
 * `ate` — ATÉ QUANDO A RELAÇÃO COBRA (27/11/2026). Uma escola expurgada que devia sai do ar, e a
 * dívida dela PARA no dia em que ela saiu: sem este tecto, o contrato preservado continuaria a
 * gerar uma mensalidade nova a cada mês, e a dívida cresceria para sempre sobre uma relação que já
 * não existe. O tecto é a data do expurgo (`expurgada_em`, no elo), e ele corta a LINHA DO TEMPO —
 * não o «hoje»: os meses que já venceram antes da saída continuam vencidos, e é isso que se cobra.
 *
 * O DADO NÃO SE PERDE em nenhum dos dois: o livro é o mesmo, e o que muda é o recorte de quem lê.
 */
function situacaoDaEscola({ escola, contrato, livro, agora, ensaio, aulasUsadas,
  cobrancas, contagem, fonteDaContagem, ciclos, incluirRelacoesAnteriores, ate, alunos,
  cadastroDeAlunas } = {}) {
  /* `aulasUsadas` chega de FORA, e é opcional de propósito: quem conta as aulas tem o plano
   * próprio (PLANO-CONTADOR-DE-AULAS.md) e ainda não existe. Sem ele, a franquia é mostrada e
   * o consumo é omitido — ver o comentário no `franquia` do objecto devolvido. */
  const slug = String(escola || '').trim();
  const c = contrato || {};
  /* O ENSAIO DE MINUTOS (17/11/2026). Presente e válido, o «hoje» é o do relógio comprimido; ausente,
   * é a hora real. A segunda coisa que ele muda é uma linha mais abaixo: no ensaio o período está
   * vencido desde o primeiro instante — «passado o tempo de 3 minutos, já tem que pagar de novo» —,
   * e por isso a comparação é `<=` e não `<`. Fora do ensaio nada disto corre. */
  const ensaioValido = Boolean(ensaio) && Number(ensaio.minutosPorPeriodo) > 0;
  const hoje = ensaioValido
    ? instanteDoEnsaio({ contrato: c, ensaio, agora })
    : (agora ? new Date(agora) : new Date());
  const hojeIso = hoje.toISOString();
  const mesDeHoje = competencia(hojeIso);
  const hojeDia = diaDoInstante(hojeIso);

  /* A COMPETÊNCIA DA CONTAGEM É A DO MÊS CIVIL REAL, e não a do ensaio (25/11/2026).
   *
   * O relógio comprimido move os meses das MENSALIDADES — é o que ele existe para testar. A franquia
   * é do mês civil, e uma franquia que muda de tamanho enquanto se testa não se pode comparar com
   * nada: as aulas acontecem em dias reais, e é o mês real que as agrupa. A regra está declarada no
   * PLANO-CONTADOR-DE-AULAS §7.4, e é aqui que ela se cumpre. */
  const competenciaReal = competencia((agora ? new Date(agora) : new Date()).toISOString());
  /* O NÚMERO DE AULAS DO MÊS, de uma vez: da contagem quando ela existe, e do argumento antigo
   * (`aulasUsadas`) quando é ele que vem — as provas e o código anterior a hoje usam essa porta. */
  const usadasNoMes = (contagem !== undefined && contagem !== null)
    ? contadorDeAulas.contarAulasDoMes({ contagem, competencia: competenciaReal })
    : (aulasUsadas == null ? null : aulasUsadas);

  const limites = comercial.limitesDoContrato(c);
  /* O VALOR DA MENSALIDADE, COM AS RESERVAS DECLARADAS (01/12/2026). Lido UMA vez e usado em três
   * sítios — a fatura de cada mês em aberto, o cartão, e o que se cobra hoje. Três leituras do mesmo
   * campo dariam três respostas no dia em que uma delas ganhasse uma reserva. Ver
   * `comercial.valorDoContrato`: o defeito que o motivou foi o registo da `breu` perder o
   * `valorCentavos` e o painel passar a dizer R$ 0,00. */
  /* A FATURA DO MÊS — e ela passou a depender de QUANTOS ALUNOS a escola tem (11/12/2026). O
   * `valorDoContrato` lê o número gravado na criação, quando a escola não tinha aluno nenhum;
   * `valorDoMes` recalcula plano + pacotes + alunos ativos × preço por aluno. Quando a contagem de
   * alunos não vem (quem chama não a leu), `valorDoMes` devolve o valor gravado — e diz isso na
   * `origem`, em vez de fingir que contou. */
  /* A COMPETÊNCIA DESTE EXTRATO, para o plano em vigor ser o do MÊS e não o de hoje (11/12/2026).
   * `competencia(hojeIso)` é o mês em curso no calendário efetivo — o mesmo que a última linha do
   * extrato tem. */
  const competenciaDaVez = competencia(hojeIso);
  const valorDaVez = comercial.valorDoMes({
    contrato: c, alunos, registos: cadastroDeAlunas, competencia: competenciaDaVez,
  });
  /* A PARCELA DOS ALUNOS, para o cartão e a fatura a poderem mostrar decomposta. `null` quando o
   * plano não tem valor por aluno ou quando não se contou — nunca um zero inventado. */
  const parcelaDosAlunos = (valorDaVez && valorDaVez.decomposicao)
    ? valorDaVez.decomposicao.alunos : null;

  /* ── AS RELAÇÕES: OS CONTRATOS QUE A ESCOLA JÁ TEVE *(01/12/2026)* ─────────────────────────
   *
   * «Eu preciso que seja classificado em contrato 1, contrato 2, enfim, o contrato vigente da
   * escola. Aquele contrato que ela já pagou continua lá no histórico, e eu tenho acesso. Agora, os
   * contratos novos são do contrato novo […] tem 2 meses de inadimplência da escola que não estão
   * aparecendo no meu painel para eu fazer essa cobrança.»
   *
   * O DEFEITO, e ele era de soma: o livro é indexado por MÊS, e o mês não diz de que contrato é. A
   * `breu` foi expurgada e recriada; o contrato novo começou a 27/11 e os sete meses pagos pela
   * encarnação anterior (2026-11 a 2027-05) continuavam a responder pelo mesmo `2026-11` e
   * `2026-12`. O extrato de CONTROLE mostrava os dois meses do contrato novo como PAGOS com o
   * dinheiro do contrato velho — e a dívida de novembro e dezembro ficava invisível justamente no
   * ecrã onde ela é cobrada. O extrato da ESCOLA já estava certo, porque já recortava a relação;
   * o de quem cobra é que não.
   *
   * A REGRA, agora nos dois lados: um registo do livro pertence ao contrato em vigor quando diz
   * isso (`relacao`, campo que `registarPagamento` passa a gravar) ou, não o dizendo — os registos
   * anteriores a hoje —, quando foi gravado DEPOIS de o contrato em vigor nascer. O resto é
   * história, e a história não se mistura com a cobrança: ela ganha o seu próprio grupo.
   *
   * A FRONTEIRA ENTRE RELAÇÕES ANTIGAS é derivada do livro, porque é a única fonte que existe:
   * meses consecutivos são a mesma relação, e um mês em falta no meio abre a seguinte. É uma
   * aproximação DECLARADA — o livro nunca guardou o número do contrato —, e ela erra apenas se uma
   * relação antiga tiver um mês pulado no meio, que é exactamente o que se deve investigar.
   */
  const registos = (Array.isArray(livro) ? livro : [])
    .filter((l) => l && l.escola === slug && partesDaCompetencia(l.mes));

  /* DE ONDE COMEÇA A COBRANÇA. Do dia em que o contrato nasceu (`criadoEm`); sem ele, do instante
   * em que a escola foi habilitada. Sem nenhum dos dois, não há o que cobrar — e a lista fica
   * vazia em vez de inventar um princípio. */
  const inicio = c.criadoEm || c.habilitadaEm || null;
  const dia = diaDaAdesao(inicio);
  /* A IDENTIDADE DA RELAÇÃO EM VIGOR é o instante em que ela começou. `criadoEm` é gravado uma vez
   * e nunca se reescreve (`gravarComercial` só o preenche quando falta), e por isso um contrato novo
   * — numa escola recriada, ou depois de um expurgo parcial — recebe uma identidade que a anterior
   * não tem. Sem contrato não há identidade: a escola sem registo comercial tem um só grupo, o do
   * livro. */
  const relacaoDaVez = inicio ? String(inicio) : null;
  const corteDaRelacao = inicio ? Date.parse(inicio) : NaN;
  const mesDaAdesao = inicio ? competencia(inicio) : null;
  /* Um registo é de uma relação ANTERIOR quando o diz (`relacao` diferente da de agora) ou, num
   * registo antigo sem o campo, quando foi gravado antes de a relação de agora nascer. O `em`
   * ausente não decide por si: usa-se o mês. */
  const ehDaRelacaoAnterior = (registo) => {
    if (!registo || !inicio) return false;
    if (registo.relacao) return String(registo.relacao) !== relacaoDaVez;
    const quando = registo.em ? Date.parse(registo.em) : NaN;
    if (Number.isFinite(quando)) return quando < corteDaRelacao;
    return String(registo.mes) < mesDaAdesao;
  };
  /* SEM CONTRATO, A LINHA DO TEMPO É O LIVRO (23/11/2026, à tarde).
   *
   * Uma escola expurgada perde o registo comercial — é o expurgo —, e o que sobra dela é a
   * `financeiro/mensalidades`: os meses que ela pagou. Contar os meses a partir da adesão deixaria
   * o extrato dela VAZIO (não há adesão que contar), e ela veria desaparecer exactamente o
   * histórico que a decisão de hoje manda guardar.
   *
   * A REGRA, e ela não inventa nada: sem contrato não há o que cobrar, portanto as únicas linhas
   * que existem são as que foram PAGAS. Elas vêm do livro, em ordem crescente — a mesma ordem que
   * a aritmética usa —, e o `valorCentavos` de cada uma já está no registo do pagamento.
   *
   * Com contrato nada disto corre: a linha do tempo continua a nascer da adesão, e é ela que
   * produz os meses em aberto. */
  /* UM MÊS QUE FOI PAGO NUNCA SE ESCONDE (23/11/2026, à tarde) — a linha do tempo é a UNIÃO.
   *
   * `mesesEntre` vai da adesão até hoje, e isso basta para a cobrança: não se cobra o futuro. Mas
   * uma página do livro pode estar FORA dessa janela, e ela é um pagamento que existiu:
   *
   *   · para a frente — um pagamento adiantado, e é o caso que a `breu` tem: sete meses pagos de
   *     2026-11 a 2027-05, com «hoje» em novembro de 2026. Ao recriar a escola, a adesão nova é de
   *     novembro, `mesesEntre` devolveria UM mês, e os outros seis desapareceriam do extrato.
   *
   * A regra é a mesma dos dois lados: o que se cobra vem da adesão; o que foi pago vem do livro; a
   * vista é a soma dos dois.
   *
   * O RECORTE DE QUEM LÊ (27/11/2026, revisto a 01/12/2026) — a união é entre a linha do tempo do
   * contrato em vigor e os pagamentos DESSE contrato, e não de qualquer encarnação. É a regra dos
   * dois lados: o extrato de CONTROLE mostra também as relações anteriores, em grupos próprios
   * (`relacoes`), e o extrato da ESCOLA não as mostra (`incluirRelacoesAnteriores: false`). O
   * corte é a data do pagamento contra o `criadoEm`: gravado antes de o contrato existir, o
   * pagamento não é deste contrato. Sem data no registo, cai-se no mês (anterior ao mês da
   * adesão).
   *
   * A SUBSTITUIÇÃO DO PONTO «para trás» ACIMA: ele dizia «um acerto, uma migração de contrato», e
   * é verdade — mas um pagamento anterior à adesão só é desta relação se tiver sido GRAVADO
   * depois de ela começar (um acerto feito já com o contrato em vigor). Gravado antes, é passado —
   * e no extrato da escola o passado não entra. Ordenada, porque a aritmética acima conta com a
   * ordem crescente. */
  const daAdesao = inicio ? mesesEntre(inicio, (function () {
    /* O TECTO DA RELAÇÃO (27/11/2026): a linha do tempo de uma escola que saiu para no dia em que
     * ela saiu. `ate` não mexe no «hoje» — quem diz «venceu» continua a ser o relógio de agora —, e
     * é essa separação que faz os meses anteriores à saída continuarem cobráveis. */
    const fimDaRelacao = ate ? Date.parse(ate) : NaN;
    if (!Number.isFinite(fimDaRelacao)) return hojeIso;
    return fimDaRelacao < Date.parse(hojeIso) ? new Date(fimDaRelacao).toISOString() : hojeIso;
  })()) : [];
  /* O RECORTE VALE TAMBÉM PARA O REGISTO DO MÊS, e não só para a lista (27/11/2026).
   *
   * Um corte que filtre só as CHAVES do livro deixa `pagamentos` intacto para desenhar as linhas —
   * e o mês da adesão, que pertence à relação nova, vai buscar o PAGAMENTO ANTIGO. A escola recriada
   * veria «novembro · pago» com o dinheiro da encarnação anterior: metade do defeito corrigida, e a
   * outra metade a mentir no sítio mais visível. Um mês só existe com o registo que é dele — se o
   * pagamento é de outra relação, o mês desta fica em aberto.
   *
   * A partir de 01/12/2026 isto vale para os DOIS extratos, e não só para o da escola: era o
   * painel de quem cobra que estava a mentir, e é ele que a correcção tinha de alcançar. */
  const pagamentosDoEscopo = {};
  for (const registo of registos) {
    if (ehDaRelacaoAnterior(registo)) continue;
    pagamentosDoEscopo[registo.mes] = registo;
  }
  const doLivro = Object.keys(pagamentosDoEscopo);
  const meses = daAdesao.concat(doLivro.filter((m) => daAdesao.indexOf(m) === -1)).sort();

  const linhas = meses.map((mes) => {
    /* O REGISTO DO MÊS, e ele pode estar em dois estados (25/11/2026): `pago` (quitado) ou
     * `parcial` (entrou parte, e ainda falta). Um registo antigo não tem `status` — é um pagamento
     * inteiro do tempo em que só havia um, e lê-se como `pago`. */
    const registo = pagamentosDoEscopo[mes] || null;
    const statusDoRegisto = registo ? String(registo.status || 'pago') : null;
    const quitado = statusDoRegisto === 'pago';
    /* O QUE ENTROU. `recebidoCentavos` é o acumulado; um registo antigo só tem `valorCentavos`, e
     * nesse caso ele É o que entrou. */
    const recebido = registo
      ? Math.max(0, Number(registo.recebidoCentavos != null
        ? registo.recebidoCentavos : registo.valorCentavos) || 0)
      : 0;
    /* A FATURA DO MÊS — o que foi cobrado, sem a mora. É este número que a mudança de plano compara,
     * e é por isso que ele não inclui encargos: uma conta paga com atraso não é um plano novo. */
    /* CADA MÊS TEM O PLANO QUE VALIA NESSE MÊS (11/12/2026). Era `valorDaVez` para todos, e por
     * isso um upgrade feito a 10 mudava o valor do mês em curso — contra o que a rota do contrato
     * já prometia («o plano novo vale a partir da próxima mensalidade»). Agora o valor é pedido
     * COM A COMPETÊNCIA: uma competência anterior a `planoDesde` é cobrada pelo retrato antigo.
     * Nos meses pagos nada disto corre: a fatura é a que o livro guardou. */
    const doMes = (registo && Number(registo.valorCentavos) > 0)
      ? null : comercial.valorDoMes({
        contrato: c, alunos, registos: cadastroDeAlunas, competencia: mes,
      });
    const fatura = registo && Number(registo.valorCentavos) > 0
      ? Number(registo.valorCentavos) : (doMes ? doMes.centavos : 0);
    /* O SALDO — o que ainda se deve da fatura. Num mês quitado é zero; num parcial é o que sobrou
     * depois do que já entrou. */
    const saldo = quitado ? 0 : Math.max(0, fatura - recebido);
    const vencimento = vencimentoDe(mes, dia);
    /* O PRIMEIRO DIA EM QUE O MÊS CONTA COMO VENCIDO (25/11/2026) — e é um só, para as duas coisas
     * que dele dependem: o selo «atrasado» desta linha e a prova da data da cobrança Pix.
     *
     * São dois calendários possíveis e uma regra em cada:
     *   · SEM ensaio, o próprio dia do vencimento ainda está no prazo — quem paga no dia, paga a
     *     tempo —, e o atraso começa no dia seguinte;
     *   · COM ensaio, o mês está vencido no próprio dia do vencimento: é a regra do relógio
     *     comprimido, que faz «passado o tempo, já tem que pagar de novo».
     *
     * Antes isto eram duas expressões separadas — uma para `venceu`, outra dentro da cobrança —, e
     * foi exactamente por isso que o ensaio ficou coerente de um lado e incoerente do outro: a
     * cobrança que ela acabara de colar dizia «emitida antes do vencimento» de um mês que a mesma
     * página já mostrava como atrasado, com o vencimento em 23/06/2027 e a emissão em 25/11/2026.
     * Duas datas verdadeiras em calendários diferentes não medem nada. */
    const atrasoEm = vencimento
      ? (ensaioValido ? vencimento : fuso.diaSeguinte(vencimento)) : null;
    /* O `venceu` DESCEU (08/12/2026): ele deixou de ser só uma pergunta ao calendário e passou a
     * depender de haver o que cobrar — ver o bloco do «nada a cobrar», depois do excedente. */
    /* A MORA DO MÊS, calculada UMA vez (25/11/2026). Ela é usada em três sítios — o número que a
     * linha mostra, o total em mora da escola, e o valor que a cobrança Pix tem de cobrir —, e três
     * chamadas a `encargos` com os mesmos argumentos é três oportunidades de uma delas ficar para
     * trás. A base é o SALDO: num mês parcial, a dívida já não é a fatura inteira.
     *
     * Um mês quitado não tem encargos — o atraso já foi resolvido, e cobrá-lo outra vez seria cobrar
     * duas vezes a mesma mora. */
    const mora = (quitado || saldo === 0) ? null : encargos({
      valorCentavos: saldo, vencimento, hoje: hojeIso,
    });
    /* O EXCEDENTE DO MÊS ANTERIOR ENTRA NESTA CONTA (25/11/2026).
     *
     * «Isso a gente tem que calcular para fazer a cobrança no próximo mês […] e incluir no cálculo
     * do valor do próximo mês automaticamente, mas isso precisa estar discriminado.»
     *
     * O excedente é do mês FECHADO e cobra-se no mês ABERTO — é o único arranjo em que a conta é
     * verificável: as aulas de novembro só se sabem em dezembro. Fica na linha como um número
     * próprio (`excedente`), com as aulas e o preço, e não diluído no total: ela tem de o poder
     * discriminar ao cliente, e a escola tem de o poder ler.
     *
     * SEM CONTAGEM NÃO HÁ LINHA. `contagem` ausente devolve `null`, e o mês fica com a conta de
     * sempre — não se inventa um excedente de R$ 0,00, que é uma afirmação sobre uma contagem que
     * não se fez.
     *
     * E SÓ NUMA CONTA EM ABERTO: um mês já quitado não ganha um excedente novo por cima, senão o
     * valor pago deixava de fechar a conta que ele fechou. */
    const excedente = (contagem && !quitado)
      ? contadorDeAulas.excedenteDoMes({
        contagem,
        competencia: somarMeses(mes, -1),
        franquia: comercial.franquiaDoContrato(c)
          ? comercial.franquiaDoContrato(c).franquia : 0,
      })
      : null;

    /* ── UMA FATURA DE ZERO NÃO VENCE (08/12/2026) ─────────────────────────────────────────────
     *
     * O QUE ACONTECEU, medido a 08/12/2026 com o contrato real da `clablun`: uma escola criada pelo
     * consultor — plano `consultoria`, `valorCentavos: 0`, pagamento dispensado — aparecia no painel
     * como ATRASADA desde 25/11, com a frase «a escola tem 1 mensalidade vencida […] R$ 0,00».
     *
     * A CAUSA: o mês nasce da adesão (`mesesEntre`), e `venceu` só perguntava ao calendário. Nunca
     * se perguntava se havia o que cobrar. Uma escola que não aderiu a um plano pago não é
     * devedora — as palavras dela: «ela não vai virar automaticamente uma escola devedora porque
     * não aderiu ao plano. No primeiro momento ela é uma escola gratuita, de uso gratuito, mas
     * limitado. […] Ela não tá atrasada.»
     *
     * O QUE «NADA A COBRAR» É, e é a soma e não a fatura: saldo zero **e** sem excedente de aulas.
     * As duas metades importam. Um contrato que perdeu o `valorCentavos` (aconteceu à `breu` a
     * 01/12) tem fatura zero e pode ter aulas a mais para cobrar — e aí há dinheiro a receber, e o
     * mês vence como qualquer outro. Ficar pela fatura seria transformar um campo perdido numa
     * borla.
     *
     * E NÃO É «NÃO PAGOU»: um mês com registo parcial tem saldo — o que entrou a menos —, e
     * `nadaACobrar` é falso. A regra de 27/11, que trava a recriação de uma escola que deve,
     * continua a valer exactamente como estava. */
    const excedenteCentavos = (excedente && excedente.centavos) || 0;
    const nadaACobrar = saldo === 0 && excedenteCentavos === 0;
    const venceu = !nadaACobrar && Boolean(atrasoEm) && hojeDia >= atrasoEm;

    /* A COBRANÇA PIX DO MÊS, decidida aqui (25/11/2026) — ver `cobrancas.situacaoDaCobranca`.
     *
     * A EMISSÃO É TRADUZIDA PARA O CALENDÁRIO DO VENCIMENTO, e é esta a linha que faltava: `em` é
     * um instante real, gravado no clique, e o vencimento é um dia do calendário efetivo. Com o
     * ensaio ligado, o mesmo `instanteDoEnsaio` que adianta o «hoje» adianta também a emissão — e
     * as duas datas passam a falar do mesmo calendário. Sem ensaio, a tradução é a identidade.
     *
     * Sem `em` (um registo que não o traga) a emissão fica DESCONHECIDA e não se inventa: a
     * cobrança sem valor legível não serve, e a mensagem diz porquê. */
    const guardada = (cobrancas && typeof cobrancas === 'object') ? cobrancas[mes] : null;
    const textoDaCobranca = guardada && typeof guardada.texto === 'string'
      ? guardada.texto.trim() : '';
    let cobranca = null;
    if (textoDaCobranca) {
      const emissaoDia = guardada.em
        ? (ensaioValido
          ? diaDoInstante(instanteDoEnsaio({ contrato: c, ensaio, agora: guardada.em }).toISOString())
          : String(guardada.em).slice(0, 10))
        : null;
      cobranca = Object.assign(cobrancasDoNucleo.situacaoDaCobranca({
        texto: textoDaCobranca,
        valorBaseCentavos: quitado ? recebido : fatura,
        devidoCentavos: quitado ? null : ((mora && mora.totalCentavos) || fatura),
        pago: quitado,
        venceu: venceu && !quitado,
        emissaoDia,
        atrasoEm,
      }), {
        texto: textoDaCobranca,
        em: guardada.em || null,
        por: guardada.por || null,
        url: cobrancasDoNucleo.urlDaCobranca(textoDaCobranca),
      });
    }
    /* QUANTAS ALUNAS NESTE MÊS, E QUANTO É QUE ELAS SÃO DESTE MÊS (11/12/2026) — a mesma conta que
     * produziu a fatura (`parcelaDosAlunosNoMes`, com o cadastro), e vai na linha para a tabela do
     * financeiro a poder mostrar ao lado do valor, mês a mês. Num mês pago ela não muda a fatura —
     * o livro já a fechou —, e é a leitura de hoje sobre o cadastro de então.
     *
     * `null` quando não há o que contar: o plano daquele mês não cobra por aluno (a consultoria) ou
     * não se leu o cadastro. A coluna fica vazia, e não escreve «0 ×» sobre uma conta que ninguém
     * fez. */
    const planodoMes = comercial.valorEmVigor(c, mes).plano;
    const alunosDoMes = (cadastroDeAlunas && comercial.precoPorAluno(planodoMes) > 0)
      ? comercial.parcelaDosAlunosNoMes(planodoMes, cadastroDeAlunas, { competencia: mes })
      : null;
    return {
      mes,
      nome: nomeDoMes(mes),
      vencimento,
      atrasoEm,
      venceu: venceu && !quitado,
      /* `sem-cobranca` é um estado próprio, e não um `aberto` com valor zero (08/12/2026): um mês
       * «aberto» é o mês de quem não pagou, e escrevê-lo sobre uma fatura de zero é a mentira que
       * esta correção veio desfazer. Quem lê `sem-cobranca` sabe que não há nada a receber. */
      status: quitado ? 'pago' : (nadaACobrar ? 'sem-cobranca' : (registo ? 'parcial' : 'aberto')),
      valorCentavos: fatura,
      /* `valorPagoCentavos` é o que ENTROU — no mês quitado é a fatura (mais a mora, quando a
       * houve), no parcial é a parte. `valorCentavos` continua a ser a fatura, para as contas que
       * comparam planos. */
      valorPagoCentavos: registo ? recebido : null,
      recebidoCentavos: registo ? recebido : 0,
      faltaCentavos: saldo,
      planoNome: registo ? (registo.planoNome || null) : (c.planoNome || null),
      /* QUANTAS ALUNAS NESTE MÊS, E QUANTO É QUE ELAS SÃO DESTE MÊS (11/12/2026). A conta é a
       * mesma que produziu a fatura — `parcelaDosAlunosNoMes` com o cadastro —, e vai na linha
       * para a tabela do financeiro a poder mostrá-la ao lado do valor, mês a mês. Num mês pago
       * ela não muda a fatura: o livro já a fechou, e este número é a leitura de hoje sobre o
       * cadastro de então. Quando o plano não cobra por aluno (a consultoria) vem `null`, e a
       * coluna fica vazia em vez de escrever «0 ×». */
      alunosNoMes: alunosDoMes,
      em: registo ? registo.em : null,
      emTexto: registo ? fuso.quandoLocal(registo.em) : null,
      por: registo ? registo.por : null,
      /* OS ENCARGOS DE MORA, por mês (25/11/2026). Ficam NA LINHA e não numa soma à parte: a escola
       * que pergunta «quanto devo?» pergunta por um mês, e a resposta que serve é a daquele mês.
       * A conta é a de `mora`, feita acima — uma só. */
      encargos: mora,
      /* O EXCEDENTE DE AULAS DO MÊS ANTERIOR, discriminado — ver acima. */
      excedente,
      /* O QUE SE PAGA POR ESTE MÊS, hoje: o saldo da fatura, mais a mora, mais o excedente do mês
       * anterior. É ESTE o número que o botão do painel propõe e que a conciliação compara — e é
       * por isso que ele é um campo da linha, e não uma soma feita em cada página. */
      aPagarCentavos: quitado ? 0
        : ((mora && mora.totalCentavos) || saldo) + ((excedente && excedente.centavos) || 0),
      /* A COBRANÇA PIX DO MÊS, com o estado já decidido (`serve`, `estado`, `motivo`, e o valor que
       * o documento pede quando ele o diz). `null` quando nunca se colou nada. As três páginas
       * mostram isto e não voltam a decidir — ver `cobrancas.situacaoDaCobranca`. */
      cobranca,
    };
  });

  /* UM MÊS PARCIAL ESTÁ EM ABERTO (25/11/2026) — entrou parte e falta o resto, e o extrato, o
   * alarme e a dívida têm de o contar. Tratá-lo como quitado esconderia dinheiro em falta; tratá-lo
   * como inexistente faria a lista dizer que o mês nunca foi tocado. */
  /* O QUE ESTÁ EM ABERTO EXCLUI O QUE NÃO TEM COBRANÇA (08/12/2026). Um mês sem fatura não é uma
   * conta por pagar: incluí-lo faria o «próximo vencimento» anunciar uma data que não cobra nada —
   * era o «2026-11-25 · venceu há 13 dias» que ela viu sobre uma escola que não deve. */
  const emAberto = linhas.filter((l) => l.status !== 'pago' && l.status !== 'sem-cobranca');
  const vencidos = emAberto.filter((l) => l.venceu);
  /* O «PRÓXIMO VENCIMENTO» É O MAIS ANTIGO EM ABERTO, e não o mais recente.
   *
   * Com dois meses por pagar, os dois já venceram e a pergunta «quando vence?» tem uma resposta
   * útil: a data do primeiro que se deixou passar. Escolher o mais recente daria uma data que
   * ainda pode estar no futuro sobre uma dívida que já é antiga — e o número ao lado («venceu há
   * N dias») diria menos do que devia. */
  const proximo = emAberto.length ? emAberto[0] : null;
  const dias = proximo && proximo.vencimento
    ? Math.round((Date.parse(proximo.vencimento + 'T12:00:00Z') - Date.parse(hojeIso.slice(0, 10) + 'T12:00:00Z')) / 86400000)
    : null;

  /* ── A SITUAÇÃO DA ESCOLA, E A QUARTA PALAVRA (08/12/2026) ─────────────────────────────────
   *
   * «Em dia» diz que não há dívida, e é verdade — mas lê-se como «está tudo tratado», e não era o
   * caso da escola do consultor: ela não paga porque NÃO ADERIU a um plano pago, e isso é uma
   * condição, não um pagamento em ordem. A palavra própria é «sem cobrança», e ela é o que a
   * proprietária descreveu: «no primeiro momento ela é uma escola gratuita, de uso gratuito, mas
   * limitado».
   *
   * A CONDIÇÃO É A LISTA INTEIRA: nenhum mês da relação em vigor tem o que cobrar. Basta um mês
   * com fatura — ou com excedente — para a escola voltar a ser «em dia» ou «em aberto», que são as
   * palavras de quem tem conta. */
  const temCobranca = linhas.some((l) => l.status !== 'sem-cobranca');
  let situacao;
  if (!inicio) situacao = 'aguardando';
  else if (vencidos.length) situacao = 'em-aberto';
  else if (!temCobranca) situacao = 'sem-cobranca';
  else situacao = 'em-dia';

  /* A PÁGINA MOSTRA DO MAIS RECENTE PARA O MAIS ANTIGO — é como se lê um extrato, e o mês que
   * interessa é o de cima. A ordem de `linhas` (crescente) é a que a aritmética usa, e é por isso
   * que ela não se inverte na origem. */
  const doMaisRecente = linhas.slice().sort((a, b) => b.mes.localeCompare(a.mes));

  /* ── AS RELAÇÕES ANTERIORES, COM NOME E ORDEM *(01/12/2026)* ──────────────────────────────
   *
   * Uma linha do HISTÓRICO não é uma linha do extrato: o vencimento dela pertence a um contrato que
   * já não existe, a mora não se calcula sobre ela e não se cobra por ela — o passado está pago, ou
   * já foi resolvido antes de a relação seguinte começar. Por isso ela tem a sua própria forma, com
   * o que ficou no livro e nada inventado: o valor da fatura, o que entrou, quando e por quem.
   *
   * `relacoes` é a lista que as páginas desenham, da relação em vigor para trás — a ordem de
   * leitura de um extrato. `meses` continua a ser só a relação em vigor (é dela que saem a
   * situação, a dívida e a cobrança), e é por isso que as duas coisas não se confundem.
   */
  const linhaDoHistorico = (registo) => {
    const quitado = String(registo.status || 'pago') === 'pago';
    const recebido = Math.max(0, Number(registo.recebidoCentavos != null
      ? registo.recebidoCentavos : registo.valorCentavos) || 0);
    const fatura = Math.max(0, Number(registo.valorCentavos) || recebido);
    return {
      mes: String(registo.mes),
      nome: nomeDoMes(registo.mes),
      /* O VENCIMENTO NÃO SE INVENTA: ele era do contrato que já não existe, e uma data derivada da
       * adesão de hoje estaria a prometer um calendário que ninguém contratou. */
      vencimento: null,
      atrasoEm: null,
      venceu: false,
      status: quitado ? 'pago' : 'parcial',
      valorCentavos: fatura,
      valorPagoCentavos: recebido,
      recebidoCentavos: recebido,
      faltaCentavos: quitado ? 0 : Math.max(0, fatura - recebido),
      planoNome: registo.planoNome || null,
      em: registo.em || null,
      emTexto: registo.em ? fuso.quandoLocal(registo.em) : null,
      por: registo.por || null,
      encargos: null,
      excedente: null,
      aPagarCentavos: 0,
      cobranca: null,
      historico: true,
    };
  };
  const antigos = (incluirRelacoesAnteriores === false || !inicio)
    ? []
    : registos.filter(ehDaRelacaoAnterior)
      .slice()
      .sort((a, b) => String(a.mes).localeCompare(String(b.mes)));
  /* A FRONTEIRA ENTRE RELAÇÕES ANTIGAS É A DESCONTINUIDADE DOS MESES — ver a nota das relações no
   * princípio da função. Meses consecutivos são a mesma relação; um mês em falta abre a seguinte. */
  const gruposAnteriores = [];
  for (const registo of antigos) {
    const ultimo = gruposAnteriores[gruposAnteriores.length - 1];
    if (ultimo && somarMeses(ultimo.ultimoMes, 1) === registo.mes) {
      ultimo.registos.push(registo);
      ultimo.ultimoMes = registo.mes;
    } else {
      gruposAnteriores.push({ registos: [registo], ultimoMes: registo.mes });
    }
  }
  const relacoes = [];
  if (inicio) {
    relacoes.push({
      id: relacaoDaVez,
      rotulo: gruposAnteriores.length ? 'Contrato ' + (gruposAnteriores.length + 1) + ' · em vigor'
        : 'Contrato em vigor',
      emVigor: true,
      inicio,
      meses: doMaisRecente,
    });
  }
  gruposAnteriores.slice().reverse().forEach((grupo, i) => {
    relacoes.push({
      id: 'anterior:' + grupo.registos[0].mes,
      rotulo: 'Contrato ' + (gruposAnteriores.length - i) + ' · encerrado',
      emVigor: false,
      inicio: null,
      meses: grupo.registos.map(linhaDoHistorico)
        .sort((a, b) => b.mes.localeCompare(a.mes)),
    });
  });

  /* O TOTAL EM MORA — a soma do que está vencido e não pago, com multa e juros. É o número que a
   * conversa com a escola usa, e o que o monitor soma como dívida. Só conta mês VENCIDO: o mês em
   * curso ainda não é atraso. */
  const totalEmMoraCentavos = vencidos.reduce((s, l) => s
    + ((l.encargos && l.encargos.totalCentavos) || 0), 0);
  const encargosEmMoraCentavos = vencidos.reduce((s, l) => s
    + ((l.encargos && l.encargos.encargosCentavos) || 0), 0);

  return {
    escola: slug,
    situacao,
    diaDoVencimento: dia,
    inicio,
    mesDeHoje,
    meses: doMaisRecente,
    /* OS CONTRATOS, DO EM VIGOR PARA TRÁS — ver a nota das relações, no princípio da função. A
     * página de quem cobra desenha um grupo por relação; o extrato da escola recebe só o primeiro
     * (`incluirRelacoesAnteriores: false`), e é essa a diferença entre os dois ecrãs. */
    relacoes,
    emAberto: emAberto.map((l) => l.mes),
    vencidos: vencidos.map((l) => l.mes),
    proximoVencimento: proximo ? proximo.vencimento : null,
    proximoMes: proximo ? proximo.mes : null,
    diasParaVencer: dias,
    /* O QUE SE COBRA HOJE, com a mora. `totalEmMora` já inclui multa e juros; `encargosEmMora` é a
     * parte que não é mensalidade. Sem dívida vencida, os dois são zero — e não `null`, porque aí o
     * zero é uma afirmação verdadeira: não há nada em atraso. */
    totalEmMoraCentavos,
    encargosEmMoraCentavos,
    politicaDeMora: {
      multa: MULTA_DE_MORA, jurosAoMes: JUROS_AO_MES,
      correcaoAplicada: false,
      norma: 'REN ANEEL 1.000/2021, art. 343 · CDC art. 52, §1º',
    },
    /* O VALOR QUE SE COBRA HOJE é o do contrato em vigor — e não o da última mensalidade. Um
     * upgrade feito ontem tem de aparecer na cobrança de amanhã. */
    valorCentavos: valorDaVez ? valorDaVez.centavos : 0,
    valor: valorDaVez ? valorDaVez.texto : (c.valor || null),
    /* DE ONDE VEIO O NÚMERO (01/12/2026). `contrato` é o normal. Qualquer outro valor diz que o
     * campo próprio faltou e que o preço foi reconstruído — e a página escreve-o ao lado, para
     * ninguém confundir uma reserva com o preço contratado. */
    valorOrigem: valorDaVez ? valorDaVez.origem : null,
    /* A PARCELA DOS ALUNOS (11/12/2026) — o que a fatura tem a mais por causa do cadastro, com o
     * unitário e a quantidade. `null` quando não se contou; o cartão não escreve «0 alunos» sobre
     * uma contagem que não foi feita. */
    porAluno: parcelaDosAlunos,
    /* A DECOMPOSIÇÃO INTEIRA, para o cartão poder explicar o total em vez de o afirmar. */
    decomposicaoDoValor: (valorDaVez && valorDaVez.decomposicao) || null,
    plano: c.plano || null,
    planoNome: c.planoNome || null,
    capacidade: c.capacidade || null,
    /* A DATA DA CONTRATAÇÃO, e as duas reservas dela (25/11/2026). O `contratadoEm` é o campo
     * próprio, carimbado quando um contrato NOVO é gravado. Nos registos anteriores a hoje ele não
     * existe, e a reserva é o `criadoEm` — o instante em que a escola nasceu já com este plano, que
     * é a mesma data dita pela fonte que a tem. `habilitadaEm` vem por último porque uma escola
     * pode ter sido habilitada mais tarde do que contratada. Sem nenhuma das três, sai `null`: a
     * página diz que não há data em vez de inventar uma. */
    contratadoEm: c.contratadoEm || c.criadoEm || c.habilitadaEm || null,
    /* O PISO E O TETO DO CONTRATO (16/11/2026) — «a partir de» e «até». A `capacidade` acima é o
     * mesmo número que o piso, e continua a sair porque é o nome que o registo comercial usa; o que
     * a tela lê é este par, que é o que a escola entende: ela contratou a partir de 9 professores, e
     * o plano dela vai até 20. O teto dos degraus de baixo é derivado do degrau de cima
     * (`comercial.tetoDoPlano`), e não guardado — a regra é uma, e não uma por plano. */
    piso: limites ? limites.piso : null,
    teto: limites ? limites.teto : null,
    /* O QUE FOI CONTRATADO ALÉM DO PLANO — e a conta de onde vem o valor (16/11/2026).
     *
     * «Aqui diz que a capacidade incluída foi nove professores e 120 alunos […] a mensalidade é
     * R$ 239. Isso quer dizer então que foi contratado o plano avançado de R$ 139,90 mais a
     * capacidade de mais três professores e mais 30 alunos. Aqui no espaço da dança, no financeiro,
     * não está dizendo isso.»
     *
     * E não dizia porque o extrato só mostrava o total. A conta faz-se AQUI, uma vez, e não na
     * página: `capacidade` menos o que o plano inclui. As duas fontes são as de sempre — o registo
     * comercial e o catálogo —, e nenhuma das duas se copia para o ecrã.
     *
     * OS LOTES GUARDADOS MANDAM, quando existem: são o que ela escolheu, e o total pode ter sido
     * calculado a partir deles. Um registo antigo não os tem (nasceram hoje), e aí a diferença
     * responde — é o caso da `duo`, com 9/120 no plano `avancado`, que inclui 6/90. */
    extra: extraDoContrato(c),
    extensoes: Array.isArray(c.extensoes) ? c.extensoes : [],
    estadoComercial: c.estado || null,
    /* A FRANQUIA DE AULAS (17/11/2026) — o eixo comercial de hoje, derivado do catálogo e dos
     * pacotes que a escola comprou. Vai para o cartão junto do resto porque é o PRIMEIRO número
     * que a escola procura: quanto ela tem, e quanto usou.
     *
     * `aulasUsadas` NÃO SE INVENTA AQUI. Quem conta as aulas é a fonte do ciclo (o `-dados.json`
     * → `aulas`), e essa contagem tem um plano próprio (PLANO-CONTADOR-DE-AULAS.md). Enquanto ela
     * não estiver montada, este campo sai a `null` e o cartão CALA o consumo — mostrar «0 de 100»
     * sobre uma contagem que não se fez seria dizer que a escola não trabalhou.
     *
     * O `ensaio` não mexe na franquia: ele comprime o RELÓGIO das mensalidades, e a franquia é do
     * mês civil. Misturar os dois daria uma franquia que muda de tamanho enquanto se testa. */
    franquia: comercial.situacaoDaFranquia({
      contrato: c,
      aulasUsadas: usadasNoMes,
    }),
    /* O CONTADOR DE AULAS DO MÊS, com o excedente em reais (25/11/2026).
     *
     * O `franquia` acima é a MESMA comparação — os dois leem a mesma franquia e o mesmo número — e
     * este traz o que faltava: as previstas (o alerta ANTES de passar) e o excedente já com o preço
     * da aula. A duplicação é de leitura, não de conta: `situacaoDaFranquia` é a regra comercial dos
     * quatro estados, e este é o do contador; se um dia divergirem, a prova do contador reprova. */
    contadorDoMes: contadorDeAulas.resumo({
      contagem,
      ciclos,
      competencia: competenciaReal,
      franquia: comercial.franquiaDoContrato(c) ? comercial.franquiaDoContrato(c).franquia : 0,
      /* DE ONDE VEIO A CONTAGEM (04/12/2026) — o pacote publicado (`reconciliacao`) ou o livro do
       * registo comercial (`livro`), quando a reconciliação ainda não correu. A tela nomeia-a. */
      fonte: fonteDaContagem,
    }),
    pacotes: (comercial.franquiaDoContrato(c) || { pacotes: [] }).pacotes || [],
  };
}

/**
 * QUANTO SE DEVE POR UM MÊS, HOJE (25/11/2026) — a única resposta a essa pergunta.
 *
 * A rota que grava o pagamento precisa deste número ANTES de gravar, porque é ele que decide se o
 * mês ficou quitado ou apenas parcial. E ele não pode ser calculado outra vez na rota: uma segunda
 * conta da mora é uma segunda mora, e as duas divergem no primeiro dia que alguém tocar numa das
 * taxas.
 *
 * Por isso esta função não faz contas próprias — chama `situacaoDaEscola` e LÊ a linha do mês, que
 * é exactamente o número que a página mostra. Se o extrato diz R$ 92,42, é 92,42 que a rota espera.
 *
 * Devolve `null` quando o mês não está na linha do tempo da escola: aí não há nada a cobrar, e quem
 * chamou tem de decidir o que dizer — não se inventa um valor.
 */
function devidoDoMes({ escola, contrato, livro, mes, agora, ensaio } = {}) {
  const competenciaPedida = String(mes || '').trim();
  if (!partesDaCompetencia(competenciaPedida)) return null;
  /* O ENSAIO ENTRA AQUI (25/11/2026), e a sua ausência era um segundo relógio: a página mostrava o
   * mês comprimido e a mora dele, e a rota que grava o pagamento calculava o devido no calendário
   * real — onde esse mês ainda não existe. O resultado era gravar como quitado um mês que a página
   * dizia faltar. O «quanto se deve» é UMA pergunta, e tem de ter um relógio só. */
  const situacao = situacaoDaEscola({ escola, contrato, livro, agora, ensaio });
  const linha = (situacao.meses || []).find((l) => l.mes === competenciaPedida);
  if (!linha) return null;
  return {
    mes: competenciaPedida,
    /* A FATURA — o que foi cobrado, sem mora. É o que a mudança de plano compara. */
    faturaCentavos: linha.valorCentavos,
    /* O QUE JÁ ENTROU, e o que ainda falta da fatura. */
    recebidoCentavos: linha.recebidoCentavos || 0,
    faltaCentavos: linha.faltaCentavos || 0,
    /* O QUE SE COBRA HOJE — uma só resposta, e ela vem da linha: o saldo da fatura, a mora e o
     * excedente de aulas do mês anterior. Antes esta conta era refeita aqui a partir de `encargos`,
     * e uma segunda conta do mesmo valor divergiria no dia em que uma das duas ganhasse um termo. */
    devidoCentavos: Number(linha.aPagarCentavos) || 0,
    encargosCentavos: (linha.encargos && linha.encargos.encargosCentavos) || 0,
    excedenteCentavos: (linha.excedente && linha.excedente.centavos) || 0,
    excedenteAulas: (linha.excedente && linha.excedente.aulas) || 0,
    status: linha.status,
    quitado: linha.status === 'pago',
    venceu: Boolean(linha.venceu),
  };
}

/**
 * A CAPACIDADE A MAIS QUE FOI CONTRATADA, com o preço de cada lote.
 *
 * `{ professores: {qtd, lotes:[...]}, alunos: {...}, totalCentavos }` — ou `null` quando não há
 * nada a mais. Os lotes trazem o preço do catálogo, e não do registo: o preço de um lote é a tabela
 * em vigor, e o que se guardou foi a quantidade.
 *
 * Devolve `null` quando a conta não fecha — sem plano no catálogo não se sabe o que está incluído,
 * e inventar uma diferença seria dizer que ela contratou o que não se sabe.
 */
function extraDoContrato(contrato) {
  const c = contrato || {};
  const capacidade = c.capacidade || {};
  if (capacidade.professores == null && capacidade.alunos == null) return null;

  const guardados = {
    professores: Array.isArray(c.lotesProfessores) ? c.lotesProfessores.map(Number) : null,
    alunos: Array.isArray(c.lotesAlunos) ? c.lotesAlunos.map(Number) : null,
  };
  const temLotes = Boolean((guardados.professores && guardados.professores.length)
    || (guardados.alunos && guardados.alunos.length));

  let incluido = { professores: 0, alunos: 0 };
  let tabela = { professores: [], alunos: [] };
  try {
    const plano = comercial.assinaturaPorId(c.plano);
    if (!plano && !temLotes) return null;
    if (plano) {
      incluido = { professores: Number(plano.professores) || 0, alunos: Number(plano.alunos) || 0 };
      tabela = { professores: comercial.lotesDe('professores'), alunos: comercial.lotesDe('alunos') };
    }
  } catch (erro) { return null; }

  const umEixo = (eixo) => {
    const total = Number(capacidade[eixo]) || 0;
    const quantidades = temLotes && guardados[eixo]
      ? guardados[eixo]
      : null;
    const aMais = quantidades
      ? quantidades.reduce((s, q) => s + q, 0)
      : Math.max(0, total - incluido[eixo]);
    if (!aMais) return null;
    /* SEM OS LOTES GUARDADOS, a diferença DECOMPÕE-SE PELA TABELA — é o caso da `duo`, com 9
     * professores num plano que inclui 6: a mais são 3, e 3 é um lote de R$ 50. Sem esta
     * decomposição o valor extra sairia zero, e a página diria «contratou 3 professores a mais» sem
     * conseguir dizer quanto por isso — que é metade da pergunta dela. */
    const decompor = (falta, lotes) => {
      const partes = [];
      let resta = falta;
      const ordenados = lotes.slice().sort((a, b) => Number(b.qtd) - Number(a.qtd));
      for (const l of ordenados) {
        while (resta >= Number(l.qtd) && Number(l.qtd) > 0) {
          partes.push({ qtd: Number(l.qtd), preco: l.preco });
          resta -= Number(l.qtd);
        }
      }
      return resta === 0 ? partes : [];
    };
    const lotes = quantidades
      ? quantidades.map((q) => {
        const daTabela = tabela[eixo].find((l) => Number(l.qtd) === q) || null;
        return { qtd: q, preco: daTabela ? daTabela.preco : null };
      })
      : decompor(aMais, tabela[eixo]);
    return { qtd: aMais, lotes };
  };

  const professores = umEixo('professores');
  const alunos = umEixo('alunos');
  if (!professores && !alunos) return null;

  const totalCentavos = (professores ? professores.lotes.reduce((s, l) => s + (comercial.centavos(l.preco || 0)), 0) : 0)
    + (alunos ? alunos.lotes.reduce((s, l) => s + (comercial.centavos(l.preco || 0)), 0) : 0);
  return {
    professores, alunos, incluido, totalCentavos,
    total: totalCentavos ? comercial.precoEmTexto(totalCentavos / 100) : null,
  };
}

/**
 * A MUDANÇA DE PLANO QUE AINDA NÃO COBROU — «isto é para o próximo mês» (17/11/2026).
 *
 * O QUE ELA VIU, e o que faltava dizer: «A escola Breu contratou o plano que no total dá R$ 239,90.
 * Ela já pagou. Aí ela quer mudar o plano, vai para o básico […] o total ficou R$ 169,90, só que
 * isso é para o próximo mês. […] Precisa indicar aqui que o plano contratado é básico, R$ 169,90 por
 * mês. E aí a mudança vai passar a valer no mês seguinte.»
 *
 * O extrato já estava certo e a página não o dizia: o mês PAGO guarda o plano com que foi pago
 * (`livro`), e o mês EM ABERTO é cobrado pelo contrato de hoje (`situacaoDaEscola`). O que faltava
 * era a FRASE que liga as duas coisas — sem ela, ler «plano contratado 169,90» por cima de uma
 * linha «novembro · 239,90 · pago» parece erro de conta.
 *
 * A REGRA, e é a única que não inventa nada: compara-se o último mês PAGO com o contrato em vigor.
 * Se o plano ou o valor mudaram, a mudança vale a partir do mês seguinte ao último pago — e o
 * primeiro vencimento no plano novo é o dia da adesão, nesse mês.
 *
 * PORQUE O MÊS SEGUINTE AO ÚLTIMO PAGO, e não «o primeiro em aberto»: em 17/11 não há mês em aberto
 * nenhum (novembro está pago e dezembro ainda não começou a existir no extrato). «O primeiro em
 * aberto» responderia «nada» a quem está exactamente a fazer a pergunta. O mês seguinte ao último
 * pago existe sempre, e é a resposta certa nos dois casos.
 *
 * Devolve `null` quando não há nada a dizer: sem mês pago, ou com o plano do último pago igual ao
 * de hoje. Um aviso que aparece sempre deixa de ser aviso.
 */
function mudancaDePlano(situacao) {
  const s = situacao || {};
  const meses = Array.isArray(s.meses) ? s.meses : [];
  const pagos = meses.filter((m) => m && m.status === 'pago' && m.mes);
  if (!pagos.length) return null;
  /* `situacaoDaEscola` devolve do mais recente para o mais antigo — a ordem do extrato, e é dela
   * que sai «o último pago». */
  const ultimo = pagos[0];
  const mesmoPlano = String(ultimo.planoNome || '') === String(s.planoNome || '')
    && Number(ultimo.valorCentavos) === Number(s.valorCentavos);
  if (mesmoPlano) return null;
  const seguinte = somarMeses(ultimo.mes, 1);
  /* O MÊS NOVO JÁ EXISTE NO EXTRATO? (17/11/2026.) Em 17/11 não existe — dezembro ainda não
   * começou —, e a frase é futuro: «a mudança passa a valer em dezembro». A partir de dezembro
   * (ou a qualquer momento com o relógio de ensaio a correr), o mês já está lá e em aberto, e o
   * futuro passa a ser falso: a mudança JÁ está em vigor, e o que há é uma cobrança por pagar.
   *
   * São duas frases porque são duas realidades, e a diferença não é de estilo: dizer «passa a
   * valer» sobre um mês que já está na lista faria o leitor procurar o que ainda falta acontecer. */
  const emVigor = meses.some((m) => m && m.mes === seguinte);
  return {
    de: {
      mes: ultimo.mes,
      nome: ultimo.nome,
      planoNome: ultimo.planoNome || null,
      valorCentavos: Number(ultimo.valorCentavos) || 0,
    },
    mes: seguinte,
    nome: nomeDoMes(seguinte),
    vencimento: vencimentoDe(seguinte, s.diaDoVencimento),
    emVigor,
  };
}

/** A FRASE DA SITUAÇÃO. Uma, escrita uma vez, para a página dela e a da escola dizerem o mesmo. */
function fraseDaSituacao(situacao) {
  if (situacao === 'em-dia') return 'Em dia: não há mensalidade vencida em aberto.';
  if (situacao === 'em-aberto') return 'Em aberto: há mensalidade vencida sem pagamento registado.';
  /* A ESCOLA QUE NÃO ADERIU A UM PLANO PAGO (08/12/2026). Não é devedora nem «em dia»: é gratuita
   * e limitada, e a frase diz as duas coisas — o que ela é, e quando a cobrança começa. */
  if (situacao === 'sem-cobranca') {
    return 'Sem cobrança: esta escola não aderiu a um plano pago — o uso é gratuito e limitado, e a'
      + ' cobrança começa quando ela contratar.';
  }
  return 'Aguardando a liberação: a cobrança começa quando a escola é habilitada.';
}

/* ── A DÍVIDA, E O QUE ELA IMPEDE *(27/11/2026)* ───────────────────────────────────────────────
 *
 * «Eu só posso começar um processo novo, reabilitar a escola, se ela não tiver dívida também. Eu
 * nem posso acionar o botão se ela tiver dívida. É por isso que o extrato fica para mim.»
 *
 * A REGRA QUE CONTA, e é a mesma da inadimplência (`monitoramento.inadimplencia`): um mês é dívida
 * quando **venceu e não está quitado**. Um mês que ainda não venceu é o mês em curso, e cobrá-lo
 * como dívida seria contar o futuro; um mês pago não conta, mesmo pago com atraso — o atraso já foi
 * resolvido, e o que interessa à conversa é o que falta.
 *
 * O CASO DA ESCOLA SEM CONTRATO — e ele é o que este guarda existe para apanhar. O expurgo leva o
 * contrato, e sem contrato não há calendário: `vencimento` é nulo, e o mês nunca «vence» por
 * cálculo. Mas um registo de pagamento NÃO QUITADO (`parcial`) é dinheiro em falta por definição —
 * entrou parte e a fatura não fechou. Nesse caso o mês conta, mesmo sem data de vencimento.
 *
 * O QUE ESTA FUNÇÃO NÃO FAZ: não decide nada. Ela devolve o facto — quais meses, quanto, desde
 * quando — e é quem lê que escolhe o que fazer com ele. A recriação é o primeiro consumidor, e não
 * é o único possível.
 */
function dividaDaSituacao(situacao) {
  const linhas = Array.isArray(situacao && situacao.meses) ? situacao.meses : [];
  const devedores = linhas.filter((m) => {
    if (!m || m.status === 'pago') return false;
    /* SEM COBRANÇA NÃO É DÍVIDA (08/12/2026), e a exclusão é explícita de propósito: a regra de
     * baixo («sem calendário, um registo não quitado é dinheiro em falta») depende de o mês NÃO ter
     * vencimento, e um dia alguém pode dar vencimento a estes meses sem reparar aqui. */
    if (m.status === 'sem-cobranca') return false;
    if (m.venceu) return true;
    /* Sem calendário (escola sem contrato), o vencimento não existe: um registo não quitado é o
     * único sinal que resta de que falta dinheiro, e ignorá-lo deixaria passar exatamente o caso
     * que a regra dela quer travar. */
    return !m.vencimento;
  });
  /* O VALOR DE CADA MÊS é o que se deve dele — o **saldo**, e não a fatura nem a mora. Num mês
   * parcial, a dívida já não é o valor inteiro.
   *
   * PORQUE NÃO SE USA A MORA NO TOTAL, ao contrário da inadimplência: o extrato de uma escola SEM
   * CONTRATO não tem calendário, e `diaDaAdesao(null)` devolve 1 — o mês ganha um vencimento no
   * dia 1 que ninguém contratou, e a mora calculada sobre ele seria um número inventado com
   * aparência de cobrança. O saldo é facto em qualquer dos casos; a mora fica **separada**, e quem
   * for cobrar usa-a com o contrato à frente. */
  const valorDe = (m) => {
    if (m.faltaCentavos != null) return Math.max(0, Number(m.faltaCentavos) || 0);
    return Math.max(0, Number(m.valorCentavos) || 0);
  };
  const meses = devedores.map((m) => String(m.mes || ''));
  const centavos = devedores.reduce((s, m) => s + valorDe(m), 0);
  const moraCentavos = devedores.reduce((s, m) => s
    + Math.max(0, (m.encargos && m.encargos.encargosCentavos) || 0), 0);
  /* `desde` é o mês mais antigo — o que ancora a conversa, como na inadimplência. */
  const desde = meses.length ? meses.slice().sort()[0] : null;
  const tem = devedores.length > 0;
  const emReais = (c) => (c / 100).toFixed(2).replace('.', ',');
  return {
    tem,
    meses: meses.slice().sort(),
    n: devedores.length,
    desde,
    centavos,
    moraCentavos,
    /* A FRASE diz o que trava, quanto, e desde quando — as três coisas que uma recusa precisa de
     * dizer para não parecer avaria. */
    frase: !tem ? null
      : 'A escola tem ' + devedores.length + ' mensalidade(s) vencida(s) sem pagamento'
        + (desde ? ', desde ' + nomeDoMes(desde) : '')
        + ': R$ ' + emReais(centavos) + '. Uma relação nova só começa quando não há dívida.',
  };
}

/* ── MULTA E JUROS DE MORA — a política das contas de consumo *(25/11/2026)* ─────────────────
 *
 * «A gente vai adotar a mesma política de multa e juros que tem em um serviço como, por exemplo,
 * conta de água, conta de luz, que eu acho que são os mais básicos, os mais baixos também que tem no
 * mercado.»
 *
 * A POLÍTICA QUE ELA ESCOLHEU, e a norma que a sustenta — pesquisada e verificada:
 *   · **Multa de mora: 2% sobre o valor da fatura**, cobrada UMA vez. O teto de 2% não é uma
 *     escolha comercial: é o **art. 52, §1º do CDC** («não poderão ser superiores a dois por cento
 *     do valor da prestação»), e a **REN ANEEL nº 1.000/2021, art. 343, §1º** («a cobrança de multa
 *     pode ser realizada no percentual de até 2%»).
 *   · **Juros de mora: 1% ao mês, pro rata die** — art. 343, *caput*, da mesma REN. É a norma que
 *     fixa o 1%: o Código Civil de 2002 abandonou a taxa de 1% (art. 406 remete à Selic), pelo que
 *     quem sustenta o número é a regulação, não o código.
 *   · **Sem carência.** Nem a REN nem o CDC dão dias de graça. A ÚNICA tolerância é a do art. 343,
 *     §3º, e ela está implementada: vencimento em sábado, domingo ou feriado **não é atraso** se o
 *     pagamento cair no primeiro dia útil seguinte.
 *   · **Base de cálculo:** o **valor da fatura**, e não o saldo devedor; e multa e juros de períodos
 *     anteriores NÃO recebem multa outra vez (o §2º, III, veda o anatocismo).
 *
 * O QUE NÃO SE APLICA, E PORQUÊ. A REN manda atualizar pelo **IPCA**; aqui **não se aplica**. Buscar
 * um índice oficial seria uma dependência externa que falha em silêncio e muda o valor da dívida sem
 * ninguém saber — o mesmo raciocínio que fez o câmbio do painel ser **declarado** (`CAMBIO_USD_BRL`)
 * em vez de descoberto. A correção monetária fica **declarada como não aplicada**, e o campo existe
 * para o dia em que houver um índice lido de fonte confiável e datado. Inventar uma taxa seria pior
 * do que não a cobrar: um valor inventado numa cobrança é uma dívida que ninguém sabe de onde veio.
 *
 * E O QUE ISTO **NÃO** FAZ: não bloqueia, não suspende, não expulsa. A escada da inadimplência é
 * outra (desabilitar aos 1 mês, expurgar aos 3) e vive na §7.3 do PLANO-CONTADOR-DE-AULAS. Multa e
 * juros são o PREÇO do atraso, e não a consequência dele.
 */
/**
 * A CLÁUSULA DE QUITAÇÃO (25/11/2026) — a frase que diz QUANDO um mês deixa de estar em aberto.
 *
 * «Eu ainda não sei uma solução para isso, para impedir que a pessoa pague o valor menor. Ela vai
 * ter que pagar o valor maior.» A regra no código (o valor recebido compara-se com o devido) só
 * resolve metade do problema: a outra metade é a escola SABER a regra antes de pagar. Uma regra
 * que só existe no servidor é uma regra que se descobre quando o mês não fecha.
 *
 * Ela mora AQUI, e não em cada página, por duas razões: é o núcleo que decide o que é um mês
 * quitado (ver `registarPagamento` e `situacaoDaEscola`), e duas redacções da mesma cláusula
 * divergem — a da escola diria «mensalidade», a do painel diria «mensalidade + encargos», e a
 * diferença apareceria exactamente no mês em atraso, que é quando ela é lida.
 *
 * O QUE ELA NÃO DIZ: multa, juros, percentagens. Esses números mudam por decisão comercial e são
 * mostrados ao lado do valor que os aplica; a cláusula é a REGRA, e a regra não tem taxa.
 */
const CLAUSULA_DE_QUITACAO = 'O mês só se considera quitado quando o valor conciliado cobre a '
  + 'mensalidade e a mora. Um valor abaixo disso deixa o mês em aberto, e o que falta continua a '
  + 'ser cobrado.';

const MULTA_DE_MORA = 0.02;
const JUROS_AO_MES = 0.01;
const DIAS_NO_MES_COMERCIAL = 30;

/** O vencimento caiu em dia não útil? `Date.getUTCDay()`: 0 = domingo, 6 = sábado. */
function caiuEmDiaNaoUtil(iso) {
  const d = new Date(String(iso) + 'T12:00:00Z');
  if (Number.isNaN(d.getTime())) return false;
  const dia = d.getUTCDay();
  return dia === 0 || dia === 6;
}

/**
 * OS ENCARGOS DE UM MÊS EM ATRASO. Puro: recebe o valor, o vencimento e o dia de hoje, e devolve a
 * conta. Não lê KV, não olha o relógio — o «hoje» entra por parâmetro, como em todo este núcleo.
 *
 * `diasDeAtraso` é contado a partir do DIA SEGUINTE ao vencimento: quem paga no próprio dia não está
 * em atraso, e um dia de atraso é um dia de mora. A tolerância do dia não útil está em
 * `vencimentoEfetivo`, para que a conta e o rótulo usem a mesma data.
 */
function encargos({ valorCentavos, vencimento, hoje, multa, jurosAoMes } = {}) {
  const valor = Math.max(0, Math.round(Number(valorCentavos) || 0));
  const base = String(vencimento || '').slice(0, 10);
  const dia = String(hoje || '').slice(0, 10);
  const vazio = {
    diasDeAtraso: 0, emAtraso: false, multaCentavos: 0, jurosCentavos: 0,
    encargosCentavos: 0, totalCentavos: valor, correcaoAplicada: false,
    multa: MULTA_DE_MORA, jurosAoMes: JUROS_AO_MES,
  };
  if (!base || !dia || !valor) return vazio;
  const t0 = Date.parse(base + 'T12:00:00Z');
  const t1 = Date.parse(dia + 'T12:00:00Z');
  if (Number.isNaN(t0) || Number.isNaN(t1)) return vazio;
  const dias = Math.round((t1 - t0) / 86400000);
  if (dias <= 0) return vazio;

  const taxaDaMulta = Number.isFinite(Number(multa)) ? Number(multa) : MULTA_DE_MORA;
  const taxaDosJuros = Number.isFinite(Number(jurosAoMes)) ? Number(jurosAoMes) : JUROS_AO_MES;
  /* A MULTA É UMA SÓ, e o teto é 2% — se alguém passar um valor maior, o que vale é o teto do CDC.
   * É a única linha deste ficheiro que corrige o chamador, e corrige-o para baixo: um valor acima
   * do legal não é uma escolha, é uma cobrança indevida. */
  const multaEfetiva = Math.min(Math.max(0, taxaDaMulta), MULTA_DE_MORA);
  const multaCentavos = Math.round(valor * multaEfetiva);
  /* OS JUROS SÃO PRO RATA DIE: 1% ao mês ÷ 30 dias × dias de atraso. Um dia de atraso num mês de 31
   * dias usa o divisor 30, que é o que a REN diz («1% ao mês») e o que a praxe comercial aplica. */
  const jurosCentavos = Math.round(valor * taxaDosJuros * (dias / DIAS_NO_MES_COMERCIAL));
  return {
    diasDeAtraso: dias,
    emAtraso: true,
    multaCentavos,
    jurosCentavos,
    encargosCentavos: multaCentavos + jurosCentavos,
    totalCentavos: valor + multaCentavos + jurosCentavos,
    /* A correção monetária NÃO é aplicada, e diz-se em cada conta — não é uma omissão silenciosa. */
    correcaoAplicada: false,
    multa: multaEfetiva,
    jurosAoMes: taxaDosJuros,
    /* A NORMA, ao lado do número: uma cobrança sem a norma citada é uma cobrança que ninguém sabe
     * defender quando a escola pergunta de onde vem. */
    norma: 'REN ANEEL 1.000/2021, art. 343 · CDC art. 52, §1º',
    diasNaoUteisTolerados: caiuEmDiaNaoUtil(base),
  };
}

module.exports = {
  CHAVE,
  CLAUSULA_DE_QUITACAO,
  MULTA_DE_MORA,
  JUROS_AO_MES,
  encargos,
  NOMES_DOS_MESES,
  competencia,
  diaDoInstante,
  partesDaCompetencia,
  somarMeses,
  mesesEntre,
  nomeDoMes,
  vencimentoDe,
  diaDaAdesao,
  lerLivro,
  lerLivroEstrito,
  gravarLivro,
  chaveDaCopiaDoPagamento,
  copiarPagamento,
  registarPagamento,
  reaisDe,
  situacaoDaEscola,
  devidoDoMes,
  instanteDoEnsaio,
  mesInicialDoEnsaio,
  mudancaDePlano,
  extraDoContrato,
  fraseDaSituacao,
  dividaDaSituacao,
};

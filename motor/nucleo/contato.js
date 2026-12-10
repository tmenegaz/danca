'use strict';

/**
 * contato.js — QUEM QUER FALAR CONOSCO, E O QUE QUER DIZER (18/11/2026).
 *
 * O PEDIDO, na letra: «quando a pessoa coloca o e-mail dela aqui e o telefone, o que que acontece?
 * Tá salvando isso aonde? […] Eu preciso ter um lugar lá [no painel] para poder acessar quem me
 * procurou, né? Quem quer falar comigo. E o que que a pessoa quer falar comigo e qual foi a
 * mensagem. Isso precisa existir.»
 *
 * ANTES NÃO EXISTIA, e não era um esquecimento pequeno: o «Fale conosco» compunha a mensagem e
 * entregava-a ao correio ou ao WhatsApp de quem escrevia. Quem abrisse o programa de correio e
 * fechasse sem enviar não chegava a ninguém, e não havia rasto nenhum — nem de quem tentou. O que
 * ela pediu é o mínimo de um formulário de contacto: **o registo do pedido**, do lado de cá.
 *
 * O QUE ESTE MÓDULO É, E O QUE NÃO É. É a REGRA — validar, carimbar, guardar na lista, ler a
 * lista — e é puro: não fala com o KV, não fala com a rede, não sabe o que é um `Request`. Quem
 * guarda é a ponte (`raiz.js`), que lhe entrega o que já leu. É a mesma divisão do resto do motor,
 * e é o que faz esta regra poder ser medida sem um Worker à frente.
 *
 * O QUE NÃO SE GUARDA: a senha, o consentimento implícito, o IP. Nada disso serve para responder a
 * quem escreveu, e um formulário de contacto não é sítio para recolher o que não se usa.
 *
 * E O QUE SE GUARDA PARA SEMPRE? Nada. A lista tem um tecto (`MAXIMO_NA_LISTA`), e o que sai do
 * tecto sai pelo fim: um pedido de contacto de há dois anos não é proveniência — é uma caixa de
 * entrada, e uma caixa de entrada que cresce sem fim acaba por ser um arquivo de dados pessoais
 * que ninguém lê e que ninguém sabe que tem.
 *
 * ── O QUE MUDOU A 18/11/2026, SEGUNDA PASSAGEM ────────────────────────────────────────────────
 *
 * «Faltou colocar nesse formulário de entrar em contato o nome da pessoa e da escola. Tem que saber
 * o nome da pessoa e o nome da escola, então obrigatoriamente tem que saber os nomes, o e-mail e o
 * telefone e mensagem para poder enviar.»
 *
 * Os cinco campos passaram a ser OBRIGATÓRIOS, e a regra de antes — «a mensagem e um dos dois
 * contactos» — caiu: quem responde a um pedido tem de saber a quem, de que escola, e por onde. Um
 * pedido anónimo não é um pedido; é um recado que não se pode devolver.
 *
 * E O PEDIDO PASSOU A IR POR E-MAIL, do servidor (ver `comporAviso`). Antes ele abria o programa de
 * correio de quem escrevia e ficava à espera que a pessoa enviasse; ela disse que não é isso que
 * quer — «o formulário é para enviar direto, não vai abrir nada, ele vai enviar».
 */

const { normalizarEmail, normalizarTelefone, normalizarNome } = require('./cadastro-da-escola.js');

/* ── AS TRÊS LISTAS DO CHAMADO (09/12/2026) ────────────────────────────────────────────────────
 *
 * Palavras dela: «a gente precisa apenas incluir uma lista nesse fale conosco pra poder classificar
 * qual é o tipo de chamado […] uma coisa que precisa existir também é a gente colocar uma lista
 * também de onde aconteceu o problema […] Se o tipo de chamado ele é de configuração, se ele é de
 * sistema quebrado, erro 500, erro 400, enfim, o que que é, né? Só que numa linguagem humana, uma
 * linguagem que não é a nossa aqui de programador.»
 *
 * AS TRÊS SÃO FECHADAS, e a razão é a mesma dos tipos de chamado: uma lista que cresce sem
 * disciplina deixa de poder filtrar-se. Um valor que não está aqui é recusado **com a lista ao
 * lado**, para quem chamou saber o que existe.
 *
 * E NÃO SÃO «OS TIPOS DO SISTEMA»: não há «erro 500» em nenhuma delas. O número aparece onde ele
 * aparece de facto — na opção «apareceu uma mensagem de erro com um número» —, porque quem está com
 * pressa reconhece o que viu na tela e não reconhece o nome técnico do que aconteceu.
 *
 * A LISTA DO «ONDE» NASCE DAS PÁGINAS QUE EXISTEM, e não de uma ideia do que existiria: cada linha
 * foi conferida no `nav.json` de uma escola, no menu do Estúdio e nas rotas do Worker. «A página da
 * aluna» e «o relatório» **não estão aqui** porque ainda não existem (`PLANO-DOS-RELATORIOS.md`) —
 * e uma opção que aponta para uma página que ninguém pode abrir é uma pergunta sem resposta. Entram
 * quando as páginas entrarem.
 */
const TIPOS = [
  { id: 'nao-consigo-acessar', rotulo: 'Não consigo acessar o sistema' },
  { id: 'erro-no-cadastro', rotulo: 'Erro no cadastro' },
  { id: 'mais-um-aparelho', rotulo: 'Liberar mais um aparelho' },
  { id: 'apoio-na-configuracao', rotulo: 'Apoio na configuração do sistema' },
  { id: 'outra-coisa', rotulo: 'Outra coisa' },
];

const ONDE = [
  { grupo: 'Na escola', itens: [
    { id: 'inicio-da-escola', rotulo: 'A página inicial da escola' },
    { id: 'sistema-apresentacao', rotulo: 'A apresentação do sistema' },
    { id: 'planos-de-ensino', rotulo: 'Os planos de ensino dos ciclos' },
  ] },
  { grupo: 'Na área do professor', itens: [
    { id: 'senha-do-professor', rotulo: 'A tela da senha' },
    { id: 'anamnese', rotulo: 'A anamnese do aluno' },
    { id: 'plano-de-ensino', rotulo: 'O plano de ensino de um aluno' },
    { id: 'plano-de-observacao', rotulo: 'O Plano de Observação' },
    { id: 'aulas', rotulo: 'A lista de aulas' },
    { id: 'aulas-dadas', rotulo: 'As aulas dadas' },
    { id: 'conducao', rotulo: 'A condução da aula' },
  ] },
  { grupo: 'No Estúdio', itens: [
    { id: 'senha-do-estudio', rotulo: 'A tela da senha do Estúdio' },
    { id: 'painel-inicial', rotulo: 'O painel inicial' },
    { id: 'aparencia', rotulo: 'Aparência' },
    { id: 'a-escola', rotulo: 'A escola (cadastro, plano, pagamento)' },
    { id: 'professores', rotulo: 'Professores' },
    { id: 'alunas', rotulo: 'Alunas' },
    { id: 'salas', rotulo: 'Salas' },
    { id: 'audicao', rotulo: 'Audição' },
    { id: 'dicionario', rotulo: 'Dicionário' },
    { id: 'estilo', rotulo: 'Estilo' },
    { id: 'turmas', rotulo: 'Turmas' },
    { id: 'financeiro', rotulo: 'Financeiro' },
  ] },
  /* «A FAMÍLIA NUNCA PREENCHE ANAMNESE» (09/12/2026). O que aqui estava — «a anamnese que a família
   * preencheu» — estava errado de facto, e não de palavra: a anamnese é preenchida **pelo professor
   * que a escola indicou**, e é ele que recebe o e-mail quando a aluna entra. O que chega à família é
   * a anamnese JÁ FEITA, que pertence àquela aluna. Corrigido, o grupo tem a página, e não um acto
   * que não existe. */
  { grupo: 'Na página da aluna', itens: [
    { id: 'pagina-da-aluna', rotulo: 'A página da aluna (o link que a família recebe)' },
  ] },
  { grupo: '', itens: [
    { id: 'nao-sei', rotulo: 'Não sei dizer' },
  ] },
];

const O_QUE = [
  { id: 'erro-com-numero', rotulo: 'Apareceu uma mensagem de erro com um número' },
  { id: 'aviso-sem-numero', rotulo: 'Apareceu um aviso, mas sem número' },
  { id: 'cliquei-e-nada', rotulo: 'Cliquei e nada aconteceu' },
  /* «A PÁGINA NÃO CARREGA» E «A PÁGINA NÃO ABRE» SÃO COISAS DIFERENTES (09/12/2026), e estavam
   * juntas numa só — «a página ficou a carregar e não abriu», que é português de Portugal e uma
   * descrição confusa de duas falhas distintas. Quem está com o telemóvel na mão sabe qual das duas
   * é: o ecrã em branco a rodar, ou a página que não vem. */
  { id: 'pagina-nao-carrega', rotulo: 'A página não carrega' },
  { id: 'pagina-nao-abre', rotulo: 'A página não abre' },
  /* «ACEITA», E NÃO «ACEITE» — é português do Brasil, que é a língua desta casa. */
  { id: 'senha-nao-aceita', rotulo: 'A senha não foi aceita' },
  { id: 'dado-diferente', rotulo: 'Aparece uma informação diferente da que eu lancei' },
  /* AS QUATRO DO QUE SE VÊ ERRADO NA PÁGINA DA ALUNA (09/12/2026), dadas por ela ao explicar o que
   * ali pode acontecer: o ciclo, o elenco, a data ou o horário, e a turma. São coisas que ela vai
   * querer contar à parte, e por isso são opções e não texto solto. */
  { id: 'ciclo-errado', rotulo: 'O ciclo que aparece está errado' },
  { id: 'elenco-errado', rotulo: 'O elenco que aparece está errado' },
  { id: 'data-ou-horario-errado', rotulo: 'A data ou o horário da aula está errado' },
  { id: 'turma-errada', rotulo: 'A turma que aparece está errada' },
  { id: 'nao-achei', rotulo: 'Não achei onde é' },
  /* «NADA DEU ERRADO» NÃO SE DIZ (10/12/2026). Palavras dela: «o nada deu errado não se tira. Você
   * vai colocar apenas solicitação enviada […] Pode colocar pedido próprio, alguma coisa assim.»
   *
   * A frase antiga começava por uma negativa — e uma lista de opções que começa por «nada deu
   * errado» obriga a ler a negação para chegar ao que a pessoa quer dizer: que veio pedir, não
   * relatar. O rótulo passou a ser a afirmação do que é. O `id` mudou com ele porque é ele que vai
   * para o registo, e `pedido-proprio` diz o que a linha é a quem lê o KV daqui a um ano. */
  { id: 'pedido-proprio', rotulo: 'É um pedido meu' },
];

/**
 * O TIPO QUE NÃO TEM «ONDE» — «Liberar mais um aparelho» (10/12/2026).
 *
 * Palavras dela: «se eu pedir no o que você quer falar conosco, se for liberar mais um aparelho, onde
 * aconteceu fica bloqueado. E o que você viu na tela automaticamente muda».
 *
 * **A RAZÃO É DE FACTO, e não de formulário:** um pedido de acesso não ACONTECEU em página nenhuma —
 * não há falha a localizar, há um aparelho a autorizar. Perguntar «onde» é pedir uma resposta que não
 * existe, e a pessoa responde «Não sei dizer» só para o formulário a deixar passar. Foi exactamente
 * o que ela fez no teste, e disse-o: «vou marcar não sei dizer. Só porque é obrigatório para poder
 * fazer o teste. Mas ele é desnecessário.»
 *
 * O «o que você viu na tela» não fica em branco: passa a «É um pedido meu», que é a verdade do
 * pedido. E o valor é IMPOSTO, não sugerido — quem escolhe «liberar mais um aparelho» já disse o que
 * quer, e deixá-lo marcar «a página não abre» seria aceitar uma contradição.
 *
 * A regra vive AQUI, no núcleo, e a tela obedece-lhe: uma regra que só existisse no `nav.js` seria
 * uma sugestão, porque o corpo de um pedido pode vir de qualquer sítio.
 */
const TIPO_SEM_ONDE = 'mais-um-aparelho';
const O_QUE_DO_PEDIDO = 'pedido-proprio';

/** O «o que» que o tipo impõe, ou `null` quando o tipo deixa escolher. */
function oQueImpostoPeloTipo(tipo) {
  return String(tipo == null ? '' : tipo).trim() === TIPO_SEM_ONDE ? O_QUE_DO_PEDIDO : null;
}

/** Este tipo dispensa o «onde aconteceu»? */
function dispensaOnde(tipo) {
  return String(tipo == null ? '' : tipo).trim() === TIPO_SEM_ONDE;
}

/** A lista do «onde» achatada — a validação não quer saber de grupos, a tela quer. */
function itensDoOnde() {
  return ONDE.reduce((todos, g) => todos.concat(g.itens), []);
}

function porId(lista, id) {
  const alvo = String(id == null ? '' : id).trim();
  return lista.find((x) => x.id === alvo) || null;
}

/** Os ids válidos de uma lista, para a recusa os poder nomear. */
function idsDe(lista) {
  return lista.map((x) => x.id);
}

/* A CHAVE É UMA SÓ, e não uma por contacto (18/11/2026).
 *
 * A alternativa era uma chave por pedido (`contatos/<carimbo>.json`) e o `kv.list` para os ler —
 * e o `list` é o que já estourou a cota diária desta casa duas vezes (`PLANO-SHARD.md`,
 * `expurgar-escola.js`). Uma caixa de entrada lida a cada abertura do painel não é sítio para
 * gastar a cota de enumeração: é uma leitura de uma chave, que é o que esta lista é.
 *
 * O PREÇO, declarado: duas submissões no mesmo instante disputam a mesma chave, e a segunda pode
 * escrever por cima da primeira (ler-modificar-gravar). É o MESMO preço que o índice dos envelopes
 * já paga, e a janela é de milissegundos num formulário que uma pessoa preenche à mão. Preferiu-se
 * a cota ao risco teórico de uma corrida que, a acontecer, perde um pedido — e não corrompe nada. */
const CHAVE = 'contatos/entradas';

/* O TECTO DA LISTA. Guardar «para sempre» seria transformar um formulário de contacto num arquivo
 * de dados pessoais com data de validade nenhuma. Duzentos pedidos são muitos meses de um site
 * institucional, e o mais antigo sai quando entra o de duzentos e um. */
const MAXIMO_NA_LISTA = 200;

/** O comprimento máximo de uma mensagem — acima disto não é uma mensagem, é um anexo. */
const MAXIMO_DA_MENSAGEM = 2000;

/** O mínimo do texto quando o tipo é «outra coisa» — o único caso em que o texto é obrigatório. */
const MINIMO_DO_TEXTO_DE_OUTRA_COISA = 10;

/**
 * A ENTRADA, validada e carimbada.
 *
 * A REGRA DO CONTACTO: **os cinco campos são obrigatórios** — nome, escola, e-mail, telefone e
 * mensagem. Não é zelo de formulário: sem o nome não há a quem responder, sem a escola não se sabe
 * de onde vem o pedido, e sem um canal não há como responder. O que ela pediu, na letra: «tem que
 * saber o nome da pessoa e o nome da escola, então obrigatoriamente tem que saber os nomes, o
 * e-mail e o telefone e mensagem para poder enviar».
 *
 * A VALIDAÇÃO É A DA CASA (`cadastro-da-escola`), e não uma segunda cópia: o e-mail de quem nos
 * procura é o mesmo dado que o e-mail da escola, e duas regras para o mesmo dado divergem no dia em
 * que uma delas muda.
 */
function lerEntrada(dados) {
  const { nome, escola, email, telefone, mensagem, quando } = dados || {};

  /* O FORMULÁRIO ESTRUTURADO, E COMO SE SABE QUE É ELE (09/12/2026).
   *
   * Palavras dela: «o texto passa a ser opcional, porque às vezes as pessoas não se comunicam muito
   * bem escrevendo o texto. Não dá pra saber direito o que elas querem. Acho que por formulário a
   * gente consegue estruturar melhor.»
   *
   * A DISTINÇÃO É PELA PRESENÇA DA CHAVE, e não pelo valor: a janela de uma escola MANDA sempre as
   * três (`tipo`, `onde`, `oQue`), mesmo que venham vazias — e vazio é erro, não silêncio. A página
   * pública NÃO AS MANDA, porque não as tem. É a diferença entre «não escolheu» e «não lhe foi
   * perguntado», e as duas não podem dar o mesmo resultado. */
  const temFormulario = Boolean(dados) && ('tipo' in dados || 'onde' in dados || 'oQue' in dados);

  const texto = String(mensagem == null ? '' : mensagem).trim().replace(/[ \t]+/g, ' ');
  if (texto.length > MAXIMO_DA_MENSAGEM) {
    return { ok: false, erro: 'a mensagem é longa de mais (máximo ' + MAXIMO_DA_MENSAGEM + ' caracteres)' };
  }

  let tipo = null;
  let onde = null;
  let oQue = null;
  if (temFormulario) {
    const t = porId(TIPOS, dados.tipo);
    if (!t) {
      return { ok: false, campo: 'tipo', erro: 'escolha o tipo do chamado — ' + idsDe(TIPOS).join(' · ') };
    }
    tipo = t.id;

    /* «ONDE» E «O QUE» NÃO SÃO OBRIGATÓRIOS (10/12/2026). Ela topou com isso no teste: «Você colocou
     * que o onde aconteceu ele é obrigatório. Então eu não consigo enviar por e-mail. […] ele é
     * desnecessário.» E é: o TIPO já diz o assunto, e as duas listas seguintes afinam a leitura —
     * não são a condição para o pedido existir. Quem não souber onde, ou não souber dizer o que viu,
     * manda na mesma, e o chamado vale. Obrigatório é o tipo (e a mensagem, em «outra coisa»).
     *
     * O QUE NÃO SE PERDE COM ISSO: um valor que VENHA e não exista na lista continua a ser recusado.
     * «Não escolhi» e «escrevi uma coisa que não existe» são coisas diferentes, e a segunda é erro
     * de quem chamou — aceitá-la em silêncio guardaria no registo uma categoria que ninguém sabe
     * filtrar. */
    if (String(dados.onde == null ? '' : dados.onde).trim()) {
      const o = porId(itensDoOnde(), dados.onde);
      if (!o) {
        return { ok: false, campo: 'onde', erro: 'esse lugar não existe na lista — ' + idsDe(itensDoOnde()).join(' · ') };
      }
      onde = o.id;
    }
    if (String(dados.oQue == null ? '' : dados.oQue).trim()) {
      const q = porId(O_QUE, dados.oQue);
      if (!q) {
        return { ok: false, campo: 'oQue', erro: 'essa opção não existe na lista — ' + idsDe(O_QUE).join(' · ') };
      }
      oQue = q.id;
    }

    /* A VALIDAÇÃO DELA, e ela é de facto: «Liberar mais um aparelho» não aconteceu em página nenhuma.
     * O «onde» é DESCARTADO (não é recusado — quem o mandou pode ter escolhido o tipo depois de o
     * preencher, e recusar seria castigar a ordem dos cliques) e o «o que» é IMPOSTO. */
    if (dispensaOnde(tipo)) {
      onde = null;
      oQue = O_QUE_DO_PEDIDO;
    }
    /* O TEXTO É OPCIONAL — COM UMA EXCEPÇÃO, E ELA É A RAZÃO DE A REGRA EXISTIR.
     *
     * «Outra coisa» é o único tipo SEM formulário que o explique: é ali que a pessoa diz o que não
     * cabe nos outros. Com o texto vazio, esse chamado não diz nada e não há a quem responder. Em
     * todos os outros, as três listas já dizem o que é preciso para começar a olhar. */
    if (tipo === 'outra-coisa') {
      if (texto.length < MINIMO_DO_TEXTO_DE_OUTRA_COISA) {
        return {
          ok: false,
          campo: 'mensagem',
          erro: 'em «outra coisa» escreva o que precisa (pelo menos '
            + MINIMO_DO_TEXTO_DE_OUTRA_COISA + ' caracteres)',
        };
      }
    }
  } else if (!texto) {
    /* A PÁGINA PÚBLICA NÃO TEM LISTAS: ali o texto continua a ser tudo o que há, e é obrigatório. */
    return { ok: false, campo: 'mensagem', erro: 'escreva a sua mensagem' };
  }

  const n = normalizarNome(nome, { de: 'nome' });
  if (!n.ok) return { ok: false, erro: n.erro };

  const e = normalizarNome(escola, { de: 'nome da escola' });
  if (!e.ok) return { ok: false, erro: e.erro };

  const mail = normalizarEmail(email, { de: 'e-mail' });
  if (!mail.ok) return { ok: false, erro: mail.erro };

  const fone = normalizarTelefone(telefone, { de: 'telefone' });
  if (!fone.ok) return { ok: false, erro: fone.erro };

  return {
    ok: true,
    entrada: {
      /* O CARIMBO É A IDENTIDADE. Dois pedidos da mesma pessoa no mesmo dia são dois pedidos, e
       * uma chave derivada do e-mail os confundiria. O ISO completo cabe na chave e ordena-se
       * sozinho — e é ele que a lista mostra, no fuso da instalação. */
      quando: String(quando || new Date().toISOString()),
      nome: n.valor,
      escola: e.valor,
      email: mail.valor,
      telefone: fone.valor,
      mensagem: texto,
      /* AS TRÊS LISTAS VÃO PARA O REGISTO, e vão como `id` — o rótulo muda de palavra, o `id` não.
       * `null` quer dizer «não lhe foi perguntado» (a página pública), e é diferente de uma string
       * vazia, que seria «perguntaram e não respondeu» — e essa já foi recusada acima. */
      tipo: tipo,
      onde: onde,
      oQue: oQue,
      lido: false,
      /* O DESFECHO DO AVISO POR E-MAIL VAI JUNTO, e é escrito por quem envia. `null` quer dizer
       * «ainda não se sabe» — e não «não foi enviado»: são coisas diferentes, e o painel di-lo
       * assim. Um pedido que chegou ao painel e não saiu por e-mail não é um pedido perdido. */
      aviso: null,
    },
  };
}

/**
 * ACRESCENTA À LISTA — o mais novo à frente, e o tecto respeitado.
 *
 * Devolve uma lista NOVA: quem chama não perde a que tinha se a escrita falhar. A ordem é a da
 * caixa de entrada (o de agora primeiro), e não a do arquivo.
 */
/**
 * UMA ENTRADA TEM CONTEÚDO? — e a pergunta mudou a 09/12/2026, por um defeito que teria apagado
 * chamados em silêncio.
 *
 * O filtro era `e.quando && e.mensagem`. Com o texto passando a OPCIONAL, um chamado estruturado
 * sem uma palavra — «não consigo entrar / no Estúdio / a senha não foi aceite» — seria **descartado
 * na escrita**: entrava na lista e desaparecia no `JSON.stringify` seguinte, sem erro e sem rasto.
 * A condição passou a ser «tem texto OU tem tipo», e as duas listas de leitura usam-na.
 */
function temConteudo(e) {
  return Boolean(e) && Boolean(e.quando) && Boolean(
    String(e.mensagem == null ? '' : e.mensagem).trim() || String(e.tipo == null ? '' : e.tipo).trim());
}

function acrescentar(lista, entrada) {
  const antes = Array.isArray(lista) ? lista.filter(temConteudo) : [];
  return [entrada].concat(antes).slice(0, MAXIMO_NA_LISTA);
}

/** A leitura tolerante do que veio do KV — um valor estragado é uma caixa vazia, não uma excepção. */
function lerLista(bruto) {
  if (!bruto) return [];
  try {
    const dados = typeof bruto === 'string' ? JSON.parse(bruto) : bruto;
    return Array.isArray(dados) ? dados.filter(temConteudo) : [];
  } catch (erro) {
    return [];
  }
}

/**
 * MARCA UM PEDIDO COMO LIDO — e a marca é do CARIMBO, não da posição.
 *
 * A posição muda quando entra um pedido novo, e uma marca por índice passaria a apontar para o
 * vizinho — o defeito clássico de uma lista que se lê por ordem. O carimbo (`quando`) nasce único
 * na prática, e é o que a página tem à mão.
 */
function marcarLido(lista, quando) {
  const alvo = String(quando || '').trim();
  if (!alvo) return Array.isArray(lista) ? lista.slice() : [];
  return (Array.isArray(lista) ? lista : []).map((e) => (e && e.quando === alvo
    ? Object.assign({}, e, { lido: true })
    : e));
}

/** Quantos ainda não foram lidos — o número do selo no botão do painel. */
function quantosPorLer(lista) {
  return (Array.isArray(lista) ? lista : []).filter((e) => e && !e.lido).length;
}

/**
 * O AVISO POR E-MAIL — o pedido que sai do servidor, e não da máquina de quem escreve.
 *
 * «O formulário é para enviar direto, não vai abrir nada, ele vai enviar, igual a gente fez a
 * solução quando a secretaria cadastra um novo aluno e escolhe o professor. O e-mail vai direto.»
 *
 * É a MESMA estrada da matrícula da aluna: `correio.enviar` (Resend), do Worker. O programa de
 * correio de quem escreve deixa de entrar no caminho — e deixa de haver o caso em que a pessoa
 * fecha a janela sem enviar e o pedido morre ali.
 *
 * O DESTINO É UM SÓ, e é o da casa: quem responde aos pedidos é a proprietária, e não a escola onde
 * o rodapé estava quando a pessoa clicou. Um pedido feito em `breu.padd.com.br` é dela, não da
 * escola — e é por isso que o aviso não vai para o e-mail da escola.
 *
 * A MENSAGEM DIZ O QUE É PRECISO PARA RESPONDER, e nada mais: quem escreveu, de onde, por onde se
 * responde, e o que escreveu. Sem marketing, sem link de rastreio.
 */
const DESTINO_DO_PEDIDO = 'lastro@padd.com.br';

function comporAviso(entrada, { para } = {}) {
  const e = entrada || {};
  const nome = String(e.nome || '').trim() || '(sem nome)';
  const escola = String(e.escola || '').trim() || '(sem escola)';
  const mensagem = String(e.mensagem || '').trim();

  /* A CLASSIFICAÇÃO VAI NO AVISO, E EM PORTUGUÊS (09/12/2026). Sem ela, o e-mail diria «chegou um
   * chamado» e a pessoa teria de abrir o painel para saber o que é e onde — e o aviso existe
   * precisamente para se saber sem abrir nada. Vai o RÓTULO, e não o `id`: quem lê o correio não tem
   * de traduzir `nao-consigo-entrar`. Um campo ausente (a página pública, que não tem listas) não
   * escreve linha nenhuma — um traço a fingir de resposta é pior do que o silêncio. */
  const comoSeLe = (lista, id) => {
    const achado = porId(lista, id);
    return achado ? achado.rotulo : '';
  };
  const tipo = comoSeLe(TIPOS, e.tipo);
  const onde = comoSeLe(itensDoOnde(), e.onde);
  const oQue = comoSeLe(O_QUE, e.oQue);

  const linhas = [];
  linhas.push(tipo ? 'Chamado aberto pelo «Fale conosco» de uma escola.' : 'Pedido de contacto pelo site do Sistema Lastro.');
  linhas.push('');
  if (tipo) linhas.push('Tipo:     ' + tipo);
  if (onde) linhas.push('Onde:     ' + onde);
  if (oQue) linhas.push('O que:    ' + oQue);
  if (tipo || onde || oQue) linhas.push('');
  linhas.push('Nome:     ' + nome);
  linhas.push('Escola:   ' + escola);
  linhas.push('E-mail:   ' + (e.email || '(não informado)'));
  linhas.push('WhatsApp: ' + (e.telefone || '(não informado)'));
  linhas.push('Quando:   ' + (e.quando || ''));
  linhas.push('');
  linhas.push(mensagem ? 'Mensagem:' : 'Mensagem: (não escreveu nada — o chamado vai pelas listas)');
  linhas.push('');
  if (mensagem) linhas.push(mensagem);
  linhas.push('');
  /* O `reply-to` não é um campo do Resend que este sistema use; responder ao e-mail chega ao
   * endereço da casa — e por isso o endereço de quem escreveu vai escrito no corpo, em cima. */
  linhas.push('Para responder, escreva a ' + (e.email || '(sem e-mail)') + '.');
  const texto = linhas.join('\n');

  const escapar = (t) => String(t == null ? '' : t)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const html = [
    '<div style="font-family:Georgia,serif;color:#2b2b2b;line-height:1.55;max-width:34rem">',
    '<p style="margin:0 0 16px">' + escapar(tipo
      ? 'Chamado aberto pelo «Fale conosco» de uma escola.'
      : 'Pedido de contacto pelo site do Sistema Lastro.') + '</p>',
    '<table style="border-collapse:collapse;margin:0 0 16px;font-size:15px">',
    (tipo ? '<tr><td style="padding:2px 12px 2px 0;color:#5a5a5a">Tipo</td><td><strong>' + escapar(tipo) + '</strong></td></tr>' : ''),
    (onde ? '<tr><td style="padding:2px 12px 2px 0;color:#5a5a5a">Onde</td><td>' + escapar(onde) + '</td></tr>' : ''),
    (oQue ? '<tr><td style="padding:2px 12px 2px 0;color:#5a5a5a">O que</td><td>' + escapar(oQue) + '</td></tr>' : ''),
    '<tr><td style="padding:2px 12px 2px 0;color:#5a5a5a">Nome</td><td><strong>' + escapar(nome) + '</strong></td></tr>',
    '<tr><td style="padding:2px 12px 2px 0;color:#5a5a5a">Escola</td><td>' + escapar(escola) + '</td></tr>',
    '<tr><td style="padding:2px 12px 2px 0;color:#5a5a5a">E-mail</td><td>' + escapar(e.email || '—') + '</td></tr>',
    '<tr><td style="padding:2px 12px 2px 0;color:#5a5a5a">WhatsApp</td><td>' + escapar(e.telefone || '—') + '</td></tr>',
    '<tr><td style="padding:2px 12px 2px 0;color:#5a5a5a">Quando</td><td>' + escapar(e.quando || '—') + '</td></tr>',
    '</table>',
    '<p style="margin:0 0 8px;color:#5a5a5a">Mensagem</p>',
    '<p style="margin:0 0 16px;white-space:pre-wrap">' + escapar(mensagem
      || '(não escreveu nada — o chamado vai pelas listas)') + '</p>',
    '<p style="margin:0;color:#5a5a5a">Para responder, escreva a ' + escapar(e.email || '(sem e-mail)') + '.</p>',
    '</div>',
  ].join('');

  return {
    para: (Array.isArray(para) && para.length ? para : [DESTINO_DO_PEDIDO]),
    assunto: 'Fale conosco — ' + nome + ' (' + escola + ')',
    texto,
    html,
  };
}

/**
 * GRAVA O DESFECHO DO AVISO NO PEDIDO — e é pelo carimbo, pela mesma razão que `marcarLido`.
 *
 * PORQUE É QUE ISTO EXISTE: o pedido fica na caixa de entrada mesmo quando o e-mail não sai (sem
 * `RESEND_API_KEY`, provedor fora do ar). Sem o desfecho, o painel mostraria os dois casos iguais —
 * e ela não saberia, ao ver um pedido antigo, se ele chegou à caixa de correio dela ou só ali.
 */
function marcarAviso(lista, quando, aviso) {
  const alvo = String(quando || '').trim();
  if (!alvo) return Array.isArray(lista) ? lista.slice() : [];
  return (Array.isArray(lista) ? lista : []).map((e) => (e && e.quando === alvo
    ? Object.assign({}, e, { aviso: aviso || null })
    : e));
}

module.exports = {
  CHAVE,
  TIPOS,
  ONDE,
  O_QUE,
  itensDoOnde,
  idsDe,
  temConteudo,
  TIPO_SEM_ONDE,
  O_QUE_DO_PEDIDO,
  oQueImpostoPeloTipo,
  dispensaOnde,
  MINIMO_DO_TEXTO_DE_OUTRA_COISA,
  DESTINO_DO_PEDIDO,
  MAXIMO_NA_LISTA,
  MAXIMO_DA_MENSAGEM,
  lerEntrada,
  acrescentar,
  lerLista,
  marcarLido,
  marcarAviso,
  quantosPorLer,
  comporAviso,
};

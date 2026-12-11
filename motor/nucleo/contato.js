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

const { normalizarEmail, normalizarTelefone, normalizarNome, normalizarCpf } = require('./cadastro-da-escola.js');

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
    { id: 'aulas-dadas', rotulo: 'Os relatórios do professor' },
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

/**
 * O PEDIDO DE UM APARELHO NOVO TRAZ O CONTACTO DE QUEM O VAI RECEBER (10/12/2026).
 *
 * Palavras dela, e são a correcção de uma coisa que eu tinha percebido ao contrário:
 *
 * «Quando a opção for a de gerar um link de acesso, ali a gente abre um formulário que fica
 * escondido. Só vai aparecer nesses casos. Não são os dados que já vêm que são da escola […] São os
 * de quem pediu, né? […] lá nos contatos, na mensagem, quando chega pra mim, chega esse pedido e
 * dizendo pra quem é. E aí eu gero o link no raiz com esses dados que já vieram e aí vai, dispara
 * pra esse WhatsApp e pra esse e-mail o link.»
 *
 * A DISTINÇÃO É A COISA IMPORTANTE, e é a razão de estes campos existirem à parte do `email` e do
 * `telefone` da entrada: esses são de QUEM ESCREVE (a direção, o professor, a secretária — a
 * pessoa da escola que abre o «Fale conosco»); estes são de QUEM VAI USAR o aparelho, que pode ser
 * outra pessoa por completo («digamos que a dona Maria pediu»).
 *
 * São obrigatórios NESTE TIPO e em nenhum outro, e é por isso que não entram na validação dos cinco
 * campos de sempre: um pedido de «erro no cadastro» não tem a quem entregar um link.
 */
const TIPO_COM_DESTINO = TIPO_SEM_ONDE;

/** Este tipo pede o contacto de quem vai receber o link? */
function pedeDestino(tipo) {
  return String(tipo == null ? '' : tipo).trim() === TIPO_COM_DESTINO;
}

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

    /* O DESTINO DO LINK — obrigatório quando o pedido é para abrir um aparelho, e só aí.
     *
     * Um pedido destes sem o contacto de quem o vai receber não serve para nada: é ela quem gera o
     * link e o manda, e sem o e-mail e o WhatsApp de quem pediu não há para onde mandar. Recusar
     * aqui é o que impede o pedido de chegar ao painel a dizer «libere um aparelho» sem dizer de
     * quem. */
    if (pedeDestino(tipo)) {
      if (!String(dados.destinoNome == null ? '' : dados.destinoNome).trim()) {
        return { ok: false, campo: 'destinoNome', erro: 'escreva o nome de quem vai usar o aparelho' };
      }
      if (!String(dados.destinoEmail == null ? '' : dados.destinoEmail).trim()) {
        return { ok: false, campo: 'destinoEmail', erro: 'escreva o e-mail de quem vai usar o aparelho' };
      }
      if (!String(dados.destinoTelefone == null ? '' : dados.destinoTelefone).trim()) {
        return { ok: false, campo: 'destinoTelefone', erro: 'escreva o WhatsApp de quem vai usar o aparelho' };
      }
      /* A ALUNA (10/12/2026) — «tem que ancorar em Aluna». Sem ela, o link autoriza um aparelho e
       * não diz de que relatório é: foi o defeito que o teste dela mostrou, com o link a abrir e
       * nada do outro lado.
       *
       * **VAI PELO `id`, desde a correcção das 23h do mesmo dia.** A primeira versão pedia o CPF
       * digitado, e ela derrubou-o com o argumento certo: *«vai ser muito difícil saber o CPF da
       * aluna e ter que digitar o CPF da aluna»*. O campo passou a ser uma lista que filtra pelo
       * nome, e o que a lista conhece é o `id` — o CPF só aparece mascarado, e não é ele que viaja.
       * O `CPF` continua aceito no corpo por uma razão só: a rota pode ser chamada por quem tem o
       * número à mão, e recusá-lo seria fechar um caminho que já existia. */
      const temId = String(dados.destinoAlunaId == null ? '' : dados.destinoAlunaId).trim();
      const temCpf = String(dados.destinoCpf == null ? '' : dados.destinoCpf).trim();
      if (!temId && !temCpf) {
        return { ok: false, campo: 'destinoAluna', erro: 'escolha a aluna na lista — é ela que diz de quem é o relatório' };
      }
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

  /* O DESTINO, normalizado pelas MESMAS funções do cadastro — o e-mail e o telefone da casa têm
   * uma forma só, e uma segunda normalização divergiria na primeira correcção. */
  let destino = null;
  if (temFormulario && pedeDestino(tipo)) {
    const dn = normalizarNome(dados.destinoNome, { de: 'nome de quem vai usar o aparelho' });
    if (!dn.ok) return { ok: false, campo: 'destinoNome', erro: dn.erro };
    const dm = normalizarEmail(dados.destinoEmail, { de: 'e-mail de quem vai usar o aparelho' });
    if (!dm.ok) return { ok: false, campo: 'destinoEmail', erro: dm.erro };
    const df = normalizarTelefone(dados.destinoTelefone, { de: 'WhatsApp de quem vai usar o aparelho' });
    if (!df.ok) return { ok: false, campo: 'destinoTelefone', erro: df.erro };
    /* A ALUNA FICA COMO `id` — e NUNCA como CPF no registo. O `id` não é um dado sensível, não muda
     * quando o CPF é corrigido, e é o que a rota da raiz resolve contra a lista daquela escola. Um
     * CPF gravado numa entrada de contacto seria um dado sensível a viver numa caixa de mensagens. */
    const idDaAluna = String(dados.destinoAlunaId == null ? '' : dados.destinoAlunaId).trim();
    destino = { nome: dn.valor, email: dm.valor, telefone: df.valor };
    if (idDaAluna) destino.alunaId = idDaAluna.slice(0, 80);
    else {
      /* O RECURSO: veio o CPF, e o que se guarda é o número normalizado — é com ele que a raiz acha
       * a aluna. Continua a ser um caminho, e é o único em que o CPF entra no registo. */
      const dc = normalizarCpf(dados.destinoCpf, { de: 'CPF da aluna' });
      if (!dc.ok) return { ok: false, campo: 'destinoCpf', erro: dc.erro };
      destino.cpfDaAluna = dc.valor;
    }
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
      /* PARA QUEM É O LINK (10/12/2026) — `null` em todos os tipos menos o do aparelho, e é isso
       * que faz a diferença entre «não foi perguntado» e «foi perguntado e não respondeu» (o
       * segundo já foi recusado acima). */
      destino: destino,
      /* O ESTADO DO CHAMADO (10/12/2026) — o mesmo vocabulário de `chamados.js`, e é ele que manda
       * nas transições: `aberto` → `em-atendimento` (o «em análise» que ela pediu) → `resolvido` (o
       * «concluído»). O `lido` fica ao lado porque as entradas anteriores a hoje não têm `estado` e
       * o painel continua a mostrá-las; `estadoDaEntrada` sabe ler as duas formas.
       *
       * O `escolaSlug` é o que torna o nicho da escola CONFIÁVEL: o campo `escola` é o nome escrito
       * à mão, e dois nomes iguais em escolas diferentes confundiriam as listas. Quem o escreve é a
       * rota, que sabe em que Worker está — e não o corpo do pedido, que vem de fora. */
      estado: 'aberto',
      escolaSlug: null,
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
 * O ESTADO DE UMA ENTRADA — lido de `estado`, ou deduzido do `lido` nas anteriores a 10/12/2026.
 *
 * A DEDUÇÃO É DECLARADA E NÃO É ADIVINHAÇÃO: antes de o estado existir, a única marca que havia era
 * `lido`, e é dela que sai o que se sabe. Uma entrada antiga marcada como lida passa a «em análise» —
 * que é exactamente o que ela estava; uma por ler fica «aberta». O que NÃO se faz é inventar um
 * «concluído» retroativo: ninguém concluiu nada.
 */
function estadoDaEntrada(e) {
  if (!e) return 'aberto';
  const dito = String(e.estado == null ? '' : e.estado).trim();
  if (dito) return dito;
  return e.lido ? 'em-atendimento' : 'aberto';
}

/** A entrada já está fechada? `resolvido` é final, e é o que a tira da lista de pendentes. */
function estaConcluida(e) {
  return estadoDaEntrada(e) === 'resolvido';
}

/**
 * OS PEDIDOS DE UMA ESCOLA — pelo SLUG, e nunca pelo nome escrito à mão.
 *
 * É a chave que faz o nicho da escola ser confiável. As entradas anteriores a 10/12/2026 não têm
 * `escolaSlug` e por isso **não aparecem em nicho nenhum**: não se sabe de que escola são, e mostrar
 * a de uma escola na página de outra é o pior erro que esta lista podia cometer. Ficam no painel da
 * raiz, que é de quem lê tudo.
 */
function daEscola(lista, slug) {
  const alvo = String(slug == null ? '' : slug).trim();
  if (!alvo) return [];
  return (Array.isArray(lista) ? lista : []).filter((e) => e && String(e.escolaSlug || '').trim() === alvo);
}

/** Quantos pedidos de uma escola ainda não estão concluídos — o número do vaco da caixa. */
function porConcluir(lista) {
  return (Array.isArray(lista) ? lista : []).filter((e) => e && !estaConcluida(e)).length;
}

/**
 * AS NOVIDADES — o número do SINO, e é outra conta (10/12/2026).
 *
 * Palavras dela, e são o defeito: «depois que eu abri o nicho, o contador não tá atualizado. Ele
 * continua marcando um. Eu já abri, já cliquei. Então se foi feito o clique, zera o contador.»
 *
 * O PRIMEIRO NÚMERO ERA «quantos não estão concluídos», e por isso não zerava ao abrir: ler não
 * conclui, e um chamado em análise nunca deixaria de contar. Esse número responde «quanto trabalho
 * tenho», e é o número d'ELA, na fila do painel da raiz.
 *
 * O da escola responde outra pergunta: **o que mudou desde a última vez que olhei**. Uma escola não
 * tem fila — tem um recado. O sino acende quando há recado novo e apaga quando ela o lê, e volta a
 * acender quando o estado muda outra vez (é a direção a responder-lhe).
 *
 * A marca é `vistoEm`, escrita quando o nicho abre, e vive por escola
 * (`bastidores/<escola>/chamados-visto`) — o prefixo que o expurgo enumera e apaga.
 *
 * «Mudou» é o ÚLTIMO instante de cada pedido: `atualizadoEm`, e `quando` nas entradas antigas, que
 * não o têm. Um pedido criado depois da marca conta; um pedido em análise desde antes dela, não.
 */
function novidadesDaEscola(lista, slug, vistoEm) {
  const pedidos = daEscola(lista, slug);
  const marca = String(vistoEm == null ? '' : vistoEm).trim();
  if (!marca) return pedidos.length;
  return pedidos.filter((e) => {
    const ultimo = String((e && (e.atualizadoEm || e.quando)) || '');
    return ultimo > marca;
  }).length;
}

/**
 * AS TRÊS FAIXAS DO CHAMADO — o que a escola filtra no nicho (10/12/2026).
 *
 * «A gente vai colocar três filtros em forma de etiqueta. […] Se não tiver nenhum recebido, esse
 * filtro fica desabilitado, ele não pode ser usado.»
 *
 * AS FAIXAS NÃO SÃO OS ESTADOS, e a diferença é o que impede um chamado de desaparecer. O núcleo
 * dos chamados tem cinco estados (`aberto`, `em-atendimento`, `aguardando`, `virou-tarefa`,
 * `resolvido`) porque a FILA dela precisa de os distinguir; a escola lê três palavras. Um filtro
 * construído sobre os cinco deixaria `aguardando` e `virou-tarefa` fora de todas as etiquetas — e
 * um chamado nesse estado sumiria da vista assim que ela acendesse qualquer filtro, sem nada a
 * dizê-lo. Por isso o recorte é declarado aqui: **três faixas que particionam a lista inteira**, e
 * nada fica de fora.
 *
 *   · `recebido` — o que ninguém abriu ainda (`aberto`);
 *   · `em-analise` — o que já foi lido e ainda não fechou: `em-atendimento`, `aguardando`,
 *     `virou-tarefa`, e qualquer estado que o futuro acrescente. É a faixa do «já estou a ver»;
 *   · `concluido` — `resolvido`, que é final.
 *
 * O RÓTULO VEM DO `chamados.js`, e não é escrito aqui uma segunda vez: a etiqueta tem de dizer a
 * MESMA palavra que o selo da linha, e duas cópias da mesma palavra divergem na primeira revisão.
 * O `representante` é o estado cujo rótulo a faixa herda.
 */
const FAIXAS_DO_CHAMADO = [
  { id: 'recebido', representante: 'aberto' },
  { id: 'em-analise', representante: 'em-atendimento' },
  { id: 'concluido', representante: 'resolvido' },
];

/** A que faixa pertence uma entrada — sempre uma, e nunca nenhuma. */
function faixaDaEntrada(e) {
  const estado = estadoDaEntrada(e);
  if (estado === 'resolvido') return 'concluido';
  if (estado === 'aberto') return 'recebido';
  return 'em-analise';
}

/** O rótulo de uma faixa, na língua de quem abriu o pedido — o mesmo do selo da linha. */
function rotuloDaFaixa(id) {
  const chamados = require('./chamados.js');
  const faixa = FAIXAS_DO_CHAMADO.find((f) => f.id === String(id == null ? '' : id));
  return faixa ? chamados.rotuloDoPedido(faixa.representante) : '';
}

/** Quantos pedidos em cada faixa — a conta que decide que etiqueta nasce desabilitada. */
function contagemPorFaixa(lista) {
  const conta = {};
  for (const faixa of FAIXAS_DO_CHAMADO) conta[faixa.id] = 0;
  for (const e of (Array.isArray(lista) ? lista : [])) {
    conta[faixaDaEntrada(e)] += 1;
  }
  return conta;
}

/**
 * MUDA O ESTADO DE UM PEDIDO — e a transição passa pelo `chamados.js`, que é quem sabe quais
 * existem. A alternativa era uma segunda tabela de transições aqui, e duas tabelas da mesma regra
 * divergem na primeira correcção.
 *
 * O CARIMBO DA LEITURA E O DA CONCLUSÃO SÃO CAMPOS PRÓPRIOS, e não se sobrepõem: ela pediu os dois
 * na lista — «vai ter do lado o dia e a hora em que aconteceu a leitura […] desce e vai pra cima,
 * chega no topo da pilha o dia e a hora em que foi concluído». O histórico guarda a ordem; os dois
 * campos guardam o que a linha mostra sem ter de o procurar.
 */
function mudarEstadoDaEntrada(lista, quando, novo) {
  const chamados = require('./chamados.js');
  const alvo = String(quando == null ? '' : quando).trim();
  if (!alvo) return { ok: false, erro: 'a entrada não tem carimbo — não se sabe qual é' };
  const arr = Array.isArray(lista) ? lista.slice() : [];
  const i = arr.findIndex((e) => e && e.quando === alvo);
  if (i === -1) return { ok: false, erro: 'esse pedido já não está na lista' };

  const actual = arr[i];
  const mudado = chamados.mudarEstado(
    Object.assign({}, actual, { estado: estadoDaEntrada(actual) }), novo);
  if (!mudado.ok) return mudado;

  const em = String(mudado.chamado.atualizadoEm || new Date().toISOString());
  const proximo = Object.assign({}, mudado.chamado);
  /* O `lido` continua a ser escrito para as leituras antigas do painel não mentirem, e o campo
   * próprio de cada passo fica com o instante em que aconteceu. */
  if (novo === 'em-atendimento') { proximo.lido = true; proximo.lidoEm = em; }
  if (novo === 'resolvido') { proximo.lido = true; proximo.lidoEm = proximo.lidoEm || em; proximo.concluidoEm = em; }
  arr[i] = proximo;
  return { ok: true, lista: arr, entrada: proximo };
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
  /* A MARCA PASSOU A SER O ESTADO (10/12/2026): «ler» é o primeiro passo do chamado, e o painel
   * mostra-o por isso mesmo. A função fica com o nome porque a rota a chama, e ela continua a fazer
   * o que fazia — só que agora pelo caminho que grava o instante e o histórico. */
  const r = mudarEstadoDaEntrada(lista, alvo, 'em-atendimento');
  if (r.ok) return r.lista;
  /* Um pedido já lido (ou já concluído) não é erro: a marca é idempotente para quem clica duas
   * vezes. Devolve-se a lista como está. */
  return Array.isArray(lista) ? lista.slice() : [];
}

/** Quantos ainda não foram lidos — o número do selo no botão do painel. */
function concluir(lista, quando) {
  const r = mudarEstadoDaEntrada(lista, quando, 'resolvido');
  return r.ok ? r.lista : (Array.isArray(lista) ? lista.slice() : []);
}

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

/**
 * AS TRÊS RESPOSTAS DE UM PEDIDO, EM RÓTULOS — e é a MESMA leitura que o aviso, a lista e o e-mail
 * de resposta usam. Três cópias da mesma tradução `id → rótulo` divergiriam na primeira opção nova;
 * uma só, aqui, serve as três.
 *
 * Devolve `''` para o que a pessoa não escolheu — e uma string vazia não se escreve em linha
 * nenhuma, porque um traço a fingir de resposta é pior do que o silêncio.
 */
function classificacaoDe(e) {
  const entrada = e || {};
  const comoSeLe = (lista, id) => {
    const achado = porId(lista, id);
    return achado ? achado.rotulo : '';
  };
  return {
    tipo: comoSeLe(TIPOS, entrada.tipo),
    onde: comoSeLe(itensDoOnde(), entrada.onde),
    oQue: comoSeLe(O_QUE, entrada.oQue),
  };
}

/**
 * O TÍTULO DA LINHA — o que se lê primeiro numa lista de chamados.
 *
 * Palavras dela: «vai aparecer então uma listagem dizendo qual foi o chamado, a mensagem […] Ah, se
 * não tiver texto e tal, aí você vai usar um dos outros campos do fale conosco que estiver
 * habilitado ali. Eu acho que seria melhor usar o que você quer falar conosco.»
 *
 * Portanto: **o tipo primeiro**, que é a resposta à pergunta «o que você quer falar conosco»; e a
 * mensagem como segunda linha, quando existe. A ordem é essa e não a contrária porque o tipo é o
 * que se pode filtrar e comparar entre chamados; a mensagem é o que a pessoa escreveu, e duas
 * mensagens nunca dizem o mesmo.
 *
 * Sem tipo (uma entrada da página pública, ou das antigas), cai na mensagem — e sem nenhum dos dois,
 * num traço. Nunca numa frase inventada.
 */
function tituloDaEntrada(e) {
  const c = classificacaoDe(e);
  const mensagem = String((e && e.mensagem) || '').trim().replace(/\s+/g, ' ');
  return c.tipo || mensagem || '—';
}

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
  const lido = classificacaoDe(e);
  const tipo = lido.tipo;
  const onde = lido.onde;
  const oQue = lido.oQue;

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
 * A RESPOSTA A QUEM ABRIU O PEDIDO — os dois avisos que ela pediu (10/12/2026).
 *
 * «Aí quando acontece isso, vai mandar um feedback que é em análise. […] e quando eu clicar nesse
 * botão vai mudar o status lá que estava em análise, né? Vai mudar para concluído. Aí já tem feedback
 * de concluído.»
 *
 * O QUE VAI NO CORPO, e é o mínimo que responde «o que é que se passou com o meu pedido?»: o que a
 * pessoa tinha escolhido (para ela reconhecer o pedido), o estado novo, e a data. Nada de «a nossa
 * equipa» nem de promessas de prazo que ninguém mediu.
 *
 * O ESTADO VAI NA LÍNGUA DELA — `chamados.rotuloDoPedido` —, e não no vocabulário da fila: quem
 * recebe este e-mail é a escola, e «Em atendimento» leria-se como «alguém está a falar comigo».
 */
function comporResposta(entrada, { estado, quando } = {}) {
  const chamados = require('./chamados.js');
  const e = entrada || {};
  const lido = classificacaoDe(e);
  const nome = String(e.nome || '').trim() || '(sem nome)';
  const escola = String(e.escola || '').trim() || '(sem escola)';
  const mensagem = String(e.mensagem || '').trim();
  const rotulo = chamados.rotuloDoPedido(estado);
  const em = String(quando || new Date().toISOString());
  const quandoHumano = formatarQuando(em);

  const linhas = [];
  linhas.push('Olá, ' + nome + '.');
  linhas.push('');
  if (estado === 'resolvido') {
    linhas.push('O seu pedido ao Sistema Lastro está CONCLUÍDO.');
  } else {
    linhas.push('O seu pedido ao Sistema Lastro está EM ANÁLISE.');
  }
  linhas.push('');
  linhas.push('Estado:   ' + rotulo);
  linhas.push('Quando:   ' + quandoHumano);
  linhas.push('');
  if (lido.tipo) linhas.push('Assunto:  ' + lido.tipo);
  if (lido.onde) linhas.push('Onde:     ' + lido.onde);
  if (lido.oQue) linhas.push('O que:    ' + lido.oQue);
  if (mensagem) {
    linhas.push('');
    linhas.push('O que você escreveu:');
    linhas.push('');
    linhas.push(mensagem);
  }
  linhas.push('');
  linhas.push(escola);
  linhas.push('Este aviso é automático. Se precisar de acrescentar algo, escreva para '
    + DESTINO_DO_PEDIDO + '.');

  const escapar = (t) => String(t == null ? '' : t)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const linha = (k, v) => (v ? '<tr><td style="padding:2px 12px 2px 0;color:#5a5a5a">' + escapar(k)
    + '</td><td>' + escapar(v) + '</td></tr>' : '');
  const html = [
    '<div style="font-family:Georgia,serif;color:#2b2b2b;line-height:1.55;max-width:34rem">',
    '<p style="margin:0 0 12px">Olá, ' + escapar(nome) + '.</p>',
    '<p style="margin:0 0 16px">' + (estado === 'resolvido'
      ? 'O seu pedido ao Sistema Lastro está <strong>CONCLUÍDO</strong>.'
      : 'O seu pedido ao Sistema Lastro está <strong>EM ANÁLISE</strong>.') + '</p>',
    '<table style="border-collapse:collapse;margin:0 0 16px;font-size:15px">',
    linha('Estado', rotulo),
    linha('Quando', quandoHumano),
    linha('Assunto', lido.tipo),
    linha('Onde', lido.onde),
    linha('O que', lido.oQue),
    '</table>',
    mensagem ? '<p style="margin:0 0 8px;color:#5a5a5a">O que você escreveu</p>'
      + '<p style="margin:0 0 16px;white-space:pre-wrap">' + escapar(mensagem) + '</p>' : '',
    '<p style="margin:0;color:#5a5a5a">' + escapar(escola) + ' · Este aviso é automático.</p>',
    '</div>',
  ].join('');

  return {
    para: [String(e.email || '').trim()].filter(Boolean),
    /* O ASSUNTO LEVA O ESTADO, porque é por ele que se encontra o e-mail na caixa: «em análise» e
     * «concluído» são duas mensagens diferentes sobre o mesmo pedido. */
    assunto: 'O seu pedido no Sistema Lastro — ' + rotulo.toLowerCase()
      + (lido.tipo ? ' (' + lido.tipo + ')' : ''),
    texto: linhas.join('\n'),
    html,
  };
}

/**
 * O E-MAIL QUE LEVA O LINK **E O CÓDIGO** (10/12/2026).
 *
 * «Aí eu gero o link no raiz com esses dados que já vieram e aí vai, dispara pra esse WhatsApp e
 * pra esse e-mail o link com o token de acesso.»
 *
 * ESCREVE-SE PARA QUEM VAI USAR O APARELHO, e não para quem abriu o chamado — o destinatário é o
 * `destino` da entrada, e é por isso que ele é obrigatório neste tipo. O nome no cumprimento também
 * é o dele: quem recebe é a dona Maria, não a secretária que escreveu.
 *
 * **MUDOU A 10/12, e as três mudanças são dela:**
 *
 *   · **o código vai junto** (§10.4, forma (a)) — e vai dito não como castigo, mas como o que ele é:
 *     é ele que impede que o link, reencaminhado, abra o relatório de uma criança;
 *   · **saiu o prazo.** O link não expira: o relatório não é um documento que se emite, é um lugar
 *     que se atualiza. Escrever «vale sete dias» seria mentir a partir do dia 11;
 *   · **saiu o «serve uma vez».** O link serve a família — até quatro aparelhos, e o mesmo código
 *     em cada um.
 *
 * O NOME DA ALUNA ENTRA, porque é a âncora: quem recebe precisa de saber que este link é do
 * relatório de alguém, e não da escola inteira.
 *
 * NENHUMA PALAVRA TÉCNICA: não há token, hash, IP nem «vaga». Há um link, um código e uma instrução.
 */
function comporLinkDeAcesso(entrada, { link, codigo, aluna, quando } = {}) {
  const e = entrada || {};
  const destino = (e && e.destino) || {};
  const nome = String(destino.nome || '').trim() || String(e.nome || '').trim() || '';
  const escola = String(e.escola || '').trim() || '(sem escola)';
  const endereco = String(link || '').trim();
  const senha = String(codigo || '').trim();
  const deQuem = String((aluna && aluna.apelido) || '').trim();
  const em = String(quando || new Date().toISOString());

  const linhas = [];
  linhas.push(nome ? 'Olá, ' + nome + '.' : 'Olá.');
  linhas.push('');
  linhas.push('A escola ' + escola + ' liberou o acesso'
    + (deQuem ? ' ao relatório de ' + deQuem : '') + ' no Sistema Lastro.');
  linhas.push('');
  linhas.push('ABRA ESTE LINK NO APARELHO QUE VOCÊ VAI USAR:');
  linhas.push('');
  linhas.push(endereco);
  linhas.push('');
  if (senha) {
    linhas.push('O CÓDIGO DE ACESSO É:');
    linhas.push('');
    linhas.push(senha);
    linhas.push('');
    linhas.push('Digite o código na primeira vez, neste aparelho. Nas vezes seguintes ele não volta '
      + 'a ser pedido.');
  }
  linhas.push('');
  linhas.push('Este mesmo link e este mesmo código servem até quatro aparelhos. Para entrar no '
    + 'segundo, abra o link nele e digite o código outra vez.');
  linhas.push('');
  linhas.push('Se precisar de mais de quatro aparelhos, peça à escola.');
  linhas.push('');
  linhas.push('Este aviso é automático. Se precisar de falar com o sistema, escreva para '
    + DESTINO_DO_PEDIDO + '.');

  const escapar = (t) => String(t == null ? '' : t)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const html = [
    '<div style="font-family:Georgia,serif;color:#2b2b2b;line-height:1.55;max-width:34rem">',
    '<p style="margin:0 0 12px">' + (nome ? 'Olá, ' + escapar(nome) + '.' : 'Olá.') + '</p>',
    '<p style="margin:0 0 16px">A escola <strong>' + escapar(escola) + '</strong> liberou o acesso'
      + (deQuem ? ' ao relatório de <strong>' + escapar(deQuem) + '</strong>' : '')
      + ' no <strong>Sistema Lastro</strong>.</p>',
    '<p style="margin:0 0 8px">Abra este link <strong>no aparelho que você vai usar</strong>:</p>',
    '<p style="margin:0 0 16px"><a href="' + escapar(endereco) + '" '
      + 'style="display:inline-block;padding:10px 16px;border:1px solid #6b1f2e;border-radius:12px;'
      + 'background:#6b1f2e;color:#fbf8f3;text-decoration:none;font-family:system-ui,sans-serif">'
      + 'Abrir o Sistema Lastro</a></p>',
    '<p style="margin:0 0 8px;word-break:break-all;color:#5a5a5a">' + escapar(endereco) + '</p>',
    senha
      ? '<p style="margin:0 0 8px">O código de acesso é:</p>'
        + '<p style="margin:0 0 16px;font-family:system-ui,sans-serif;font-size:1.6rem;'
        + 'letter-spacing:.35em;font-weight:700;color:#6b1f2e">' + escapar(senha) + '</p>'
        + '<p style="margin:0 0 16px">Digite o código na primeira vez, neste aparelho. Nas vezes '
        + 'seguintes ele não volta a ser pedido.</p>'
      : '',
    '<p style="margin:0;color:#5a5a5a">Este mesmo link e este mesmo código servem até quatro '
      + 'aparelhos. Se precisar de mais, peça à escola.</p>',
    '</div>',
  ].join('');

  return {
    para: [String(destino.email || '').trim()].filter(Boolean),
    assunto: 'O seu acesso ao Sistema Lastro — link e código',
    texto: linhas.join('\n'),
    html,
  };
}

/**
 * A DATA DO AVISO — e não é uma formatação nova: é a da casa (`fuso.quandoLocal`, «10/12/2026 às
 * 08:26», no fuso da instalação).
 *
 * A primeira versão desta linha escrevia o ISO em UTC à mão, e o resultado foi o e-mail dizer
 * **11h26** quando eram 08h26 em São Paulo — três horas a mais, num aviso que a escola lê para
 * saber quando é que o pedido dela foi olhado. O erro não foi de conta: foi escrever uma segunda
 * forma de dizer a data quando já havia uma.
 */
function formatarQuando(iso) {
  const fuso = require('./fuso.js');
  const texto = fuso.quandoLocal(String(iso || ''));
  return texto === '—' ? String(iso || '') : texto;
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
  TIPO_COM_DESTINO,
  pedeDestino,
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
  concluir,
  estadoDaEntrada,
  estaConcluida,
  daEscola,
  porConcluir,
  novidadesDaEscola,
  FAIXAS_DO_CHAMADO,
  faixaDaEntrada,
  rotuloDaFaixa,
  contagemPorFaixa,
  mudarEstadoDaEntrada,
  marcarAviso,
  quantosPorLer,
  comporAviso,
  comporResposta,
  comporLinkDeAcesso,
  classificacaoDe,
  tituloDaEntrada,
  formatarQuando,
};

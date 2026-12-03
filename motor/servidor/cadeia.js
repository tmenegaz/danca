'use strict';

/**
 * cadeia.js (servidor) — A EXECUÇÃO DA CADEIA AUTOMÁTICA (09/11/2026).
 *
 * O QUE ESTE MÓDULO FAZ. Dado um gatilho — uma aluna mudou de elenco, uma aluna saiu, a direção
 * de uma turma mudou —, ele percorre a cadeia de dependência e deixa cada elo em dia:
 *
 *   1. **Vínculos e etiquetas** — a Turma passa a declarar as alunas que o elenco declara;
 *   2. **Plano de ensino** — deriva-se um ELO NOVO, com `ajuste_de` a apontar o anterior (a
 *      proveniência acrescenta, nunca reescreve — P-03/P-04);
 *   3. **Plano de observação** — deriva-se o elo novo que observa o plano vigente;
 *   4. **Pacote** — as fontes são escritas e a geração é disparada (a mesma função do «Guardar»).
 *
 * O QUE ELE NÃO FAZ. Não inventa o plano que a escola nunca fez, nem o PO que ninguém
 * elicitou: uma peça que falta é `bloqueada`, e a travessia pára ali com a frase e o link do
 * sítio onde se resolve. É a decisão de 09/11/2026: a cadeia inteira só corre em registos com o
 * fluxo completo; nos incompletos, avança-se até onde é possível e diz-se o que falta.
 *
 * A ORDEM É DE DEPENDÊNCIA, e a paragem é na PRIMEIRA etapa que não fecha — nunca se salta para
 * a frente. Um PO derivado sobre um plano que já não vale seria consolidar a observação sobre um
 * corpo que mudou, que é exatamente o defeito que a cadeia existe para não repetir.
 *
 * IDEMPOTÊNCIA. Antes de derivar, cada etapa pergunta se já está em dia (`cadeia.indice`): um
 * plano derivado DEPOIS do gatilho conta como feito e não se deriva outra vez. Repetir o gesto
 * não empilha elos falsos.
 *
 * AUTOMÁTICO E TRANSPARENTE. O professor vê o resultado global (êxito, ou o que falta) na
 * resposta do gesto que fez, e o log (`GET /api/bastidores/cadeia`) guarda as execuções para
 * quem quiser rastrear. Nada disto pede um clique a mais: quem age recebe o estado em que a
 * travessia ficou.
 */

const nucleoCadeia = require('../nucleo/cadeia.js');
/* A faixa e o reescalonamento do volume vivem num sítio só (20/11/2026). */
const volume = require('../nucleo/volume.js');
/* A DECLARAÇÃO DO OBJECTIVO — o exercício que entra na Turma e passa a ser observado por um
 * objectivo (20/11/2026). O núcleo pensa; esta camada passa-lhe as respostas do elo anterior e
 * grava o elo novo. Ver `motor/nucleo/objetivos-do-repertorio.js`. */
const objetivosDoRepertorio = require('../nucleo/objetivos-do-repertorio.js');
// O RITMO que a Sala declara, na forma das respostas do plano (09/11/2026).
const { respostasDoRitmo, acharTurma } = require('./compor-conf.js');
const ocupacao = require('../nucleo/ocupacao.js');
const { varianteDaTurma } = require('./escrever-po.js');
/* A pergunta «isto é orçamento?» tem dono — o módulo que conta os subpedidos. Há duas frases
 * para o mesmo facto (a nossa e a do Cloudflare), e aqui elas são FUNDIDAS numa só. */
const { ehOrcamento } = require('./subpedidos.js');

/** O prefixo do KV da escola — a mesma raiz dos outros cadastros dos Bastidores. */
const RAIZ = 'bastidores';
const LIMITE_DO_LOG = 60;

function criarCadeia({
  armazenamento, porta, conteudo, conteudoPlano, conteudoPO, esquema, carimbar,
  escreverPlano, escreverPO, escreverCiclo, disparar, geracao, concluirPO,
  lerCuradorias, lerTurmas, lerLinhasDeBase, linhaDeBaseDaTurma, lerProfessores,
  /* O QUE O CADASTRO DIZ HOJE E O PLANO GUARDAVA EM FOTOGRAFIA (20/11/2026).
   *
   * `reguaDaSala(turma)` devolve os níveis da régua que a Sala tem hoje — ou `null` quando não se
   * sabe. `tradicaoDoProfessor(slug, modalidade)` devolve as tradições que o PERFIL dele declara
   * para aquela modalidade — ou `null` quando ele não se pronunciou.
   *
   * OS DOIS EXISTEM PORQUE O BOTÃO PROMETE. «Atualizar o ciclo» acende quando a régua ou a
   * habilidade do professor mudaram desde o último documento; se a derivação copiasse a fotografia
   * do elo anterior, o botão derivaria um plano igual ao que lá estava e a promessa seria falsa —
   * exactamente o «botão que promete e não faz» que o `forcar` veio corrigir do outro lado.
   *
   * `null` NÃO É «VAZIO», e a distinção é a mesma do ritmo: sem saber o valor de hoje, não se
   * mexe no que está escrito. */
  reguaDaSala, tradicaoDoProfessor,
  kv, escola, urlDaPorta, orcamento,
}) {
  const chaveDoLog = RAIZ + '/' + escola + '/cadeia';

  /** O LOG — append-only, curto, no KV da escola. Nunca derruba a execução. */
  async function lerLog() {
    if (!kv) return [];
    try {
      const bruto = await kv.get(chaveDoLog);
      const lista = bruto ? JSON.parse(bruto) : [];
      return Array.isArray(lista) ? lista : [];
    } catch (erro) { return []; }
  }

  async function anotar(entrada) {
    if (!kv) return { ok: false, erro: 'sem KV: o log da cadeia não foi gravado' };
    try {
      const lista = await lerLog();
      lista.push(entrada);
      // O TETO É DO LOG, NÃO DO DADO: as execuções antigas saem, e os documentos que elas
      // produziram ficam (a proveniência mora no acervo, não aqui).
      while (lista.length > LIMITE_DO_LOG) lista.shift();
      await kv.put(chaveDoLog, JSON.stringify(lista));
      return { ok: true, quantas: lista.length };
    } catch (erro) {
      return { ok: false, erro: erro && erro.message ? erro.message : String(erro) };
    }
  }

  /** As turmas de uma curadoria — a lista de UM, com o campo antigo como recurso. */
  function turmasDe(c) {
    return Array.isArray(c && c.turmas) && c.turmas.length
      ? c.turmas.map((t) => String(t || '').trim()).filter(Boolean)
      : [String((c && c.turma) || '').trim()].filter(Boolean);
  }

  /**
   * O CONTEÚDO ACORDADO DA TURMA — os exercícios que ela declara ensinar.
   *
   * É a régua da declaração do objectivo: só se declara um exercício que a Turma acordou. A lista é
   * a do registo, e não a do pedido: a derivação acabou de gravar o elo com o exercício novo dentro,
   * e é esse o estado que vale.
   */
  function repertorioDaCuradoria(c) {
    return objetivosDoRepertorio.termosLimpios(c && c.repertorio);
  }

  /** O plano VIGENTE de uma turma — o que nenhum sucessor substituiu. `null` se não houver. */
  async function planoVigenteDaTurma(turma, professor) {
    const encontrados = await planosVigentesDaSala(turma, professor);
    if (!encontrados.meu) return null;
    try {
      return await porta.lerEnvelope(armazenamento, String(encontrados.meu.carimbo)) || null;
    } catch (erro) { return null; }
  }

  /**
   * OS ELOS QUE TROCARAM DE MÃOS — `Set<carimbo>`, do núcleo da porta.
   *
   * A derivação é uma só (`porta.estadosDosPlanos` → `reatribuido`), e é a mesma que a listagem
   * usa: uma segunda cópia da regra dentro da cadeia divergiria da do ecrã na primeira correcção.
   * Sem curadorias não há `semTurma`, mas há `reatribuido` — as duas coisas são independentes.
   */
  async function estadosDosPlanosAgora() {
    try { return await porta.estadosDosPlanos(armazenamento); } catch (erro) { return {}; }
  }

  /**
   * QUEM ESCREVEU O ELO — o autor de verdade, e não o nome que ele assina.
   *
   * Num elo reatribuído o nome foi trocado pela cadeia, e o texto é do autor do elo anterior. É
   * essa a pessoa a nomear, tanto para decidir «é o plano de quem dirige hoje?» como para a frase
   * dizer de quem ele é.
   */
  function autorDeVerdade(estado, alternativa) {
    if (estado && estado.reatribuido) return String(estado.autorDoAnterior || '').trim();
    return String((estado && estado.professor) || alternativa || '').trim();
  }

  /**
   * OS PLANOS VIGENTES DE UMA SALA, SEPARADOS POR QUEM OS ESCREVEU (12/11/2026).
   *
   * `meu` é o plano do professor que dirige a turma hoje; `deOutro` é o de outro professor, e só
   * existe para a frase poder dizer o nome dele. A separação é a regra inteira: **o plano da
   * turma é o plano de quem a dirige**. Sem ela, `planoVigenteDaTurma` respondia por NOME de sala
   * apenas, e a cadeia tomava o plano do professor anterior como se fosse do novo — e o derivava
   * com o nome trocado. Ver `perdeuATurma` no núcleo da porta.
   */
  async function planosVigentesDaSala(turma, professor) {
    const alvo = String(turma || '').trim();
    const vazio = { meu: null, deOutro: null };
    if (!alvo) return vazio;
    try {
      const todos = await porta.planos(armazenamento);
      // `anterior` é a marca que `porta.planos` põe em quem já tem sucessor: o vigente é o que
      // não a tem (e, havendo mais de um, o mais recente — a lista já vem ordenada).
      const vigentes = (Array.isArray(todos) ? todos : []).filter((p) =>
        p && String(p.turma || '').trim() === alvo && !p.anterior);
      const autor = String(professor || '').trim();
      /* O ELO QUE TROCOU DE MÃOS NÃO É O PLANO DA TURMA (12/11/2026).
       *
       * O acervo do `calango` tem elos gravados pela cadeia com o nome de um professor sobre o
       * texto de outro (`plano-20261112-1450` diz `redinha-rosa` e é `ajuste_de` um plano do
       * `pe-torto`). Enquanto ele contasse como «o plano de quem dirige hoje», a cadeia dava a
       * etapa por feita e a tela repetia a frase que a pesquisadora recusou. O estado é derivado
       * uma vez, no núcleo (`porta.estadosDosPlanos`), e aqui só se lê. */
      const estados = await estadosDosPlanosAgora();
      const deQuem = (p) => autorDeVerdade(estados[String(p.carimbo || '')], p.professor);
      /* O ELO SAI COM O AUTOR DE VERDADE NO CAMPO `professor` — e com o NOME de exibição ao lado,
       * para a frase da cadeia dizer «Pé Torto» e não «pe-torto». Um elo reatribuído não leva o
       * `professorNome` do resumo: aquele nome é o que a cadeia escreveu por cima. */
      const comAutor = async (p) => {
        if (!p) return null;
        const slug = deQuem(p);
        const estado = estados[String(p.carimbo || '')] || {};
        const nome = estado.reatribuido ? null : estado.professorNome;
        return Object.assign({}, p, {
          professor: slug,
          professorNome: nome || (await nomeDoProfessor(slug)) || null,
        });
      };
      if (!autor) return { meu: vigentes[0] || null, deOutro: null };
      return {
        meu: await comAutor(vigentes.find((p) => deQuem(p) === autor)),
        deOutro: await comAutor(vigentes.find((p) => deQuem(p) !== autor)),
      };
    } catch (erro) { return vazio; }
  }

  /** O PO VIGENTE que observa a cadeia deste plano. `null` se nunca houve observação. */
  async function poVigenteDaCadeia(planoId) {
    try {
      const id = await porta.poDoPlano(armazenamento, String(planoId));
      if (!id) return null;
      return await porta.lerEnvelope(armazenamento, String(id));
    } catch (erro) { return null; }
  }

  /** O `gerado_em` de um envelope — o que decide se ele é posterior ao gatilho. */
  function quandoDo(envelope) {
    if (!envelope) return '';
    return String(envelope.gerado_em || (envelope.id || '')).trim();
  }

  /**
   * O PACOTE ESTÁ EM DIA? — A PERGUNTA DEIXOU DE SER UMA DEDUÇÃO (10/11/2026).
   *
   * DEFEITO MEDIDO. A etapa 4 perguntava «o PO é posterior ao gatilho?» e concluía daí que os
   * documentos estavam gerados. Não é a mesma coisa: o PO pode estar em dia e a geração nunca
   * ter corrido — é exactamente o estado que fica quando o teto de subpedidos corta a cadeia
   * entre a etapa 3 e a etapa 4. Repetir o gesto nesse estado dizia «a cadeia fechou» sem nada
   * ter sido gerado, que é a pior resposta possível: a mentira tranquilizadora.
   *
   * O REGISTO DA GERAÇÃO é o facto, e já existe (`geracao.lerRegistro`, gravado pelo
   * `concluir-po.js`): diz QUANDO se pediu a geração e QUAIS documentos ela derivou. A regra
   * passa a ser «há um pedido de geração posterior ao PO, e ele derivou documentos». Sem registo
   * — escola antiga, KV sem a chave, runtime de prova sem `geracao` — volta-se à dedução de
   * antes: nunca se perde o que se sabia, e nada fica a afirmar mais do que se mediu.
   */
  async function pacoteEmDia(po, turma, quando) {
    const deduzido = Boolean(po && quandoDo(po) >= String(quando || ''));
    if (!po || !geracao || typeof geracao.lerRegistro !== 'function') return deduzido;
    let registro = null;
    try {
      registro = await geracao.lerRegistro(Object.assign({}, po.contexto || {}, { escola, turma }));
    } catch (erro) { registro = null; }
    if (!registro) return deduzido;
    const derivou = Array.isArray(registro.documentos) && registro.documentos.length > 0;
    const pedidoDepois = String(registro.em || '') >= quandoDo(po);
    return Boolean(pedidoDepois && derivou);
  }

  /**
   * O CONTEXTO DO ELO NOVO. O plano e o PO carregam o professor, a turma e o ciclo — e a troca
   * de direção muda o professor. O que se atualiza é o que a curadoria declara AGORA; o resto
   * (o ciclo, a escola, o que o professor escreveu) vem do anterior e não se toca.
   */
  /**
   * O NOME DO PROFESSOR QUE PASSA A DIRIGIR (10/11/2026).
   *
   * O documento imprime NOME, não slug — e a resposta é a que manda (`derivar-po.js`: «a RESPOSTA
   * manda, e o contexto é a reserva»). Para reescrever a identidade de um elo derivado é preciso,
   * portanto, o nome de exibição. O cadastro da escola é quem o tem; o dono da escola vive no
   * secret `PROFESSOR_NOME` e não nesta lista, e nesse caso a resposta fica com o slug — que é
   * feio, mas é verdadeiro, e é o que o elo anterior já tinha.
   */
  async function nomeDoProfessor(slug) {
    const alvo = String(slug || '').trim();
    if (!alvo) return '';
    try {
      const lista = typeof lerProfessores === 'function' ? await lerProfessores(escola) : [];
      const achado = (Array.isArray(lista) ? lista : []).find((p) => p && (
        String(p.slug || '').trim() === alvo || String(p.nome || '').trim() === alvo));
      return achado ? String(achado.nome || '').trim() : '';
    } catch (erro) { return ''; }
  }

  /**
   * A IDENTIDADE DO ELO DERIVADO — NAS RESPOSTAS, E NÃO SÓ NO CONTEXTO (10/11/2026).
   *
   * O DEFEITO QUE ISTO FECHA. `contextoDoElo` atualizava `contexto.professor` e `contexto.turma`,
   * e ficava por aí. Mas os documentos não se imprimem do contexto: o `## Contexto` do plano lê a
   * RESPOSTA `contexto-professor`, e o cabeçalho do PO lê a RESPOSTA `professor` (o contexto é só
   * a reserva). Resultado: derivar a Turma para outro professor produzia um elo novo com o
   * contexto certo e o DOCUMENTO com o nome antigo — a pesquisadora leu-o no cabeçalho do PO:
   * «ainda aparecia o Pé Torto […] se eu mandar gerar, ele vai gerar com aqueles valores».
   *
   * Porque é que a resposta pode ser reescrita aqui, e não é reescrever o passado: as três
   * respostas são `deContexto` — nascem do cadastro e o formulário diz «vem sugerido da barra,
   * corrija se for outro». Num elo derivado por mudança de direção, o valor herdado não é uma
   * decisão do professor: é a leitura de um cadastro que mudou. Corrigi-la é sincronizar a
   * leitura com a fonte, e é a mesma razão pela qual o ritmo da Sala é relido.
   *
   * O elo ANTERIOR não é tocado: ele continua a dizer o professor que tinha, e é isso que faz a
   * pergunta «quem dirigia em Março» ter resposta.
   */
  function identidadeNasRespostas(respostas, campos, valores) {
    for (const campo of campos) {
      const valor = valores[campo];
      if (!valor) continue;
      const atual = respostas[campo];
      // `null`/ausente = a pergunta não existe neste mapa; não se inventa resposta para ela.
      if (atual === undefined) continue;
      respostas[campo] = Object.assign({}, atual, { valor });
    }
    return respostas;
  }

  /**
   * O AUTOR DO DOCUMENTO, E O AUTOR DO ELO (12/11/2026).
   *
   * `autoriaIntacta` é a GUARDA do servidor, e existe porque a tela evita e o servidor garante:
   * a cadeia deixou de procurar o plano de outro professor (ver `planosVigentesDaSala`), mas uma
   * chamada directa à derivação poderia entregá-lo na mesma. A regra é uma só, e vale nos dois
   * sítios: **um elo derivado herda o autor do anterior.** Nenhum documento muda de professor.
   *
   * Vazio não acusa: um elo de antes de o campo existir não declara autor, e inventar-lhe um dono
   * seria o mesmo erro ao contrário.
   */
  function autorDoDocumento(anterior) {
    return String((anterior && anterior.contexto && anterior.contexto.professor) || '').trim();
  }

  /* `dono` É O PROFESSOR EFETIVO, e não a cópia da curadoria (19/11/2026) — ver
   * `professorEfetivo`. Comparar com a cópia fazia a guarda responder «é o mesmo» a uma troca de
   * professor feita pela Sala, que é exactamente o caso que ela existe para apanhar. */
  function autoriaIntacta(anterior, curadoria, sala) {
    const doDocumento = autorDoDocumento(anterior);
    const dono = professorEfetivo(curadoria, sala);
    if (!doDocumento || !dono) return true;
    return doDocumento === dono;
  }

  function fraseDaAutoria(anterior, curadoria, sala) {
    const doDocumento = autorDoDocumento(anterior);
    const dono = professorEfetivo(curadoria, sala);
    return 'o documento «' + ((anterior && anterior.id) || '—') + '» é de «' + doDocumento
      + '», e a Turma é dirigida hoje por «' + dono + '». A autoria não se reescreve: este '
      + 'professor escreve o documento dele.';
  }

  function contextoDoElo(anterior, curadoria, turma, sala) {
    const base = Object.assign({}, (anterior && anterior.contexto) || {});
    if (escola) base.escola = escola;
    if (turma) base.turma = turma;
    /* A VARIANTE RECALCULA-SE, E NÃO SE HERDA (25/11/2026). Ela nomeia o `.conf`, o plano, o PO, a
     * pasta do pacote e a âncora — e depende do CADASTRO: quando a sala passa a ter mais de uma
     * faixa, a variante daquela Turma ganha a modalidade (ver `varianteDaTurma`). Herdá-la do elo
     * anterior deixaria o documento novo com o nome velho, e a derivação a escrever no ficheiro de
     * outro. Recalcular é reler o cadastro — a mesma doutrina do ritmo e do professor. */
    if (sala) {
      base.variante = varianteDaTurma({
        escola, turma, faixas: sala.faixas, modalidade: curadoria && curadoria.modalidade,
      });
    }
    /* O PROFESSOR NÃO SE REESCREVE (12/11/2026). Esta linha escrevia o professor da CURADORIA, e
     * era ela que falsificava a autoria quando a Turma trocava de mãos. O elo novo declara o
     * autor do anterior — que, pela guarda de `derivarPlano`/`derivarPO`, é quem dirige a Turma
     * hoje. Se um dia deixar de ser, a derivação não acontece. */
    const autor = autorDoDocumento(anterior);
    if (autor) base.professor = autor;
    /* A MODALIDADE FICA COMO ESTAVA — e a partir de 19/11/2026 isso é uma REGRA, não um
     * esquecimento (T3).
     *
     * O comentário que aqui estava dizia que o envelope não admite `modalidade` em
     * `CAMPOS_DE_CONTEXTO`. Era FALSO: o campo está na lista desde sempre (`motor/nucleo/
     * elicitar.js`). O que não havia era quem o escrevesse. A porta passou a escrevê-lo
     * (`comAModalidadeDaSala`, em `rotas.js`), a partir da Sala.
     *
     * E PORQUE NÃO SE ATUALIZA AQUI — A ASSIMETRIA É DELIBERADA, e é a diferença entre os dois
     * caminhos que produzem um elo:
     *
     *   · a derivação AUTOMÁTICA (esta função) **preserva** a modalidade do elo anterior. Ela relê
     *     o CADASTRO — o ritmo, o professor —, e nada mais. Escrever aqui a modalidade de hoje
     *     levantaria a trava da cadeia sem ninguém ter escrito nada: a guarda compara a modalidade
     *     que o documento declara com a que a Sala declara, e o elo novo declarar-se-ia conforme
     *     por construção. Aliás, quando a Sala já declara outra modalidade, a cadeia pára no plano
     *     e nem chega a derivar.
     *
     *   · a PORTA (`POST /api/elicitar`, com `comAModalidadeDaSala`) **declara** a modalidade da
     *     Sala. É um acto de quem escreve: o professor abriu o plano ou o PO e gravou-o. É isso que
     *     levanta a trava, e é o que «ele escreve o dele, sob a modalidade que vale hoje» quer
     *     dizer — não há outro caminho, e tem de haver um. */
    return base;
  }

  /**
   * A ETAPA 1 — OS VÍNCULOS. A Turma passa a declarar o corpo do elenco; não se toca em mais
   * nada do registo (o professor, a modalidade, a tradição, a vigência ficam como estão).
   */
  async function sincronizarVinculos({ curadoria, elenco }) {
    if (!curadoria || !elenco) return { ok: false, motivo: 'sem curadoria ou sem elenco' };
    const alas = (Array.isArray(elenco.alunas) ? elenco.alunas : []).map(String);
    if (nucleoCadeia.mesmasAlunas(curadoria.alunas, alas)) {
      return { ok: true, jaEstava: true };
    }
    const lista = await lerCuradorias(escola);
    const idx = (Array.isArray(lista) ? lista : []).findIndex((c) => c && c.id === curadoria.id);
    if (idx === -1) return { ok: false, erro: 'a Turma «' + curadoria.id + '» já não existe' };
    const atualizada = Object.assign({}, lista[idx], { alunas: alas });
    lista[idx] = atualizada;
    try {
      await kv.put(RAIZ + '/' + escola + '/curadorias', JSON.stringify(lista));
      return { ok: true, de: curadoria.alunas || [], para: alas };
    } catch (erro) {
      return { ok: false, erro: erro && erro.message ? erro.message : String(erro) };
    }
  }

  /**
   * O RITMO DA SALA VIGENTE — os quatro campos `daTurma` relidos do cadastro (09/11/2026).
   *
   * O DEFEITO QUE ISTO FECHA. O plano grava o ritmo como FOTOGRAFIA: frequência, duração,
   * calendário e total de aulas entram no envelope quando ele nasce. Quando a Sala muda, o elo
   * novo — que copia as respostas — nasceria com o ritmo VELHO, e o `## Contexto` do documento
   * impresso continuaria a mentir. Copiar a fotografia e chamar-lhe «derivar» seria reescrever
   * sem reler.
   *
   * PORQUE RELER NÃO É REESCREVER. No conteúdo do plano, estes quatro campos são declarados
   * `daTurma`: não são autoria do professor, são leitura do cadastro (é o próprio formulário que
   * o diz — «vem do cadastro da turma, declarado pela direção na Produção»). Relê-los é
   * sincronizar a leitura com a fonte, e não tocar numa decisão pedagógica.
   *
   * A SALA VIGENTE É A DO NOME. O nome não muda quando se deriva (é a decisão que faz a ligação
   * sobreviver); quem se procura é o elo que hoje vale.
   */
  /* A SALA DE HOJE — o registo que diz quem dá a turma (19/11/2026).
   *
   * O par (modalidade, professor) vive na Sala desde 18/11/2026, e a curadoria guarda uma cópia do
   * dia em que foi escrita. Quem decide a direção de hoje é a Sala: é ela que a escola edita, e é
   * por isso que a cópia divergiu (medido em `provar-os-fluxos-da-derivacao`). Uma leitura por
   * alvo, como o `ritmoDaSala` já faz na derivação — e pelo mesmo `acharTurma`, para o nome não
   * ter duas regras. */
  async function salaDaTurma(turma) {
    const nome = String(turma || '').trim();
    if (!nome || typeof lerTurmas !== 'function') return null;
    try {
      const lista = await lerTurmas(escola);
      return acharTurma(lista, nome) || null;
    } catch (erro) {
      return null;
    }
  }

  /** Quem dirige a turma HOJE — a Sala, e a cópia da curadoria como recurso (19/11/2026). */
  function professorEfetivo(curadoria, sala) {
    return String((sala && sala.professor) || (curadoria && curadoria.professor) || '').trim();
  }

  /**
   * O RITMO DE HOJE, DA FAIXA QUE A TURMA OCUPA (25/11/2026) — e não da raiz da Sala.
   *
   * A raiz é o espelho da faixa 1. Uma Turma que ocupa a faixa 2 tem outros dias, outra hora e
   * outra duração, e ler a raiz dizia que o ritmo não mudou quando mudou — e descrevia no plano um
   * ritmo que aquela Turma não tem. A projecção é a mesma do `.conf` (`salaEfetiva`), e é de
   * propósito: uma segunda forma de ler o ritmo divergiria da primeira, e a divergência apareceria
   * como um documento gerado com o valor errado.
   */
  async function ritmoDaSala(turma, faixa) {
    const nome = String(turma || '').trim();
    if (!nome || typeof lerTurmas !== 'function') return null;
    try {
      const lista = await lerTurmas(escola);
      const sala = acharTurma(lista, nome);
      if (!sala) return null;
      const respostas = respostasDoRitmo(sala, faixa);
      return Object.keys(respostas).length ? respostas : null;
    } catch (erro) {
      return null;
    }
  }

  /**
   * A ETAPA 2 — O PLANO DE ENSINO. Deriva-se um elo novo a partir do VIGENTE, com o mesmo
   * conteúdo respondido e o contexto corrigido. `ajuste_de` é o que faz o elo apontar para o
   * anterior: o passado não se reescreve.
   *
   * O RITMO É RELIDO DA SALA (09/11/2026) — ver `ritmoDaSala`. As respostas do anterior mandam
   * em tudo menos nos quatro campos que são do cadastro: esses são substituídos pelo valor de
   * hoje, e é isso que faz o documento novo dizer o horário novo.
   */
  async function derivarPlano({ anterior, curadoria, turma, motivo, sala, ajusteDeVolume, declaracoes }) {
    // A GUARDA DA AUTORIA VEM ANTES DE TUDO (12/11/2026): sem ela, o elo novo recebia o nome do
    // professor de hoje sobre o texto do professor de ontem. Ver `autoriaIntacta`.
    if (!autoriaIntacta(anterior, curadoria, sala)) {
      return { ok: false, autoria: true, erro: fraseDaAutoria(anterior, curadoria, sala) };
    }
    const respostas = JSON.parse(JSON.stringify((anterior && anterior.respostas) || {}));
    /* A FAIXA VEM DA CURADORIA (25/11/2026): é ela que diz qual das aulas daquela sala é esta. */
    const ritmo = await ritmoDaSala(turma, curadoria && curadoria.faixa);
    if (ritmo) Object.assign(respostas, ritmo);
    /* A DISTRIBUIÇÃO POR BLOCO, REESCALONADA PELA DECISÃO DO PROFESSOR (20/11/2026).
     *
     * O gesto que mudou a duração da Sala perguntou-lhe, com os números à frente, e ele disse
     * «sim, recalcula». Isto é o sim a acontecer. A regra de três preserva a INTENÇÃO (o Solo vale
     * o mesmo que a Barra) e não só a soma; em percentual não se toca, porque 30% de outra coisa
     * continua a ser 30%.
     *
     * O elo ANTERIOR não é tocado: ele continua a declarar os minutos da duração antiga, e é isso
     * que faz a pergunta «como estava planeada a aula de 60 minutos» ter resposta.
     *
     * E OS NÚMEROS QUE ELE ESCREVEU GANHAM DA CONTA (20/11/2026). O modal passou a ser um
     * formulário: vem preenchido com a regra de três, e o professor acata ou corrige. Quando ele
     * corrige, o que se grava é o que ele escreveu — a regra de três é só o valor inicial. Fazer a
     * conta por cima dos números dele seria desfazer, no servidor, a decisão tomada no ecrã. */
    let volumeEscalado = null;
    if (ajusteDeVolume && ajusteDeVolume.proporcao) {
      const escritos = Array.isArray(ajusteDeVolume.minutos) ? ajusteDeVolume.minutos : null;
      const escalado = escritos && escritos.length
        ? volume.aplicarMinutos(respostas['distribuicao-de-volume'], escritos)
        : volume.escalarDistribuicao(
          respostas['distribuicao-de-volume'], ajusteDeVolume.deMin, ajusteDeVolume.paraMin);
      if (escalado) {
        respostas['distribuicao-de-volume'] = escalado;
        if (escritos && escritos.length) {
          /* O AVISO DIZ SE OS NÚMEROS FECHAM. Se não fecharem, não se distribui a diferença — a
           * lacuna é informação, e quem a fechou (ou não) foi quem escreveu. */
          const total = Math.round(escritos.reduce((s, m) => s + Number(m.valor), 0) * 10) / 10;
          const alvo = Number(ajusteDeVolume.paraMin) || 0;
          volumeEscalado = 'a distribuição por bloco foi refeita com os minutos que o professor '
            + 'escreveu (' + escritos.map((m) => m.valor).join(' · ') + ')'
            + (Math.abs(total - alvo) < 0.05
              ? ', e fecham os ' + alvo + ' minutos da aula'
              : ', e somam ' + volume.numeroLegivel(total) + ' dos ' + alvo + ' minutos da aula');
        } else {
          volumeEscalado = 'a distribuição por bloco foi reescalonada de ' + ajusteDeVolume.deMin
            + ' para ' + ajusteDeVolume.paraMin + ' minutos, pela proporção que estava declarada';
        }
      }
    }
    /* A DECLARAÇÃO DO OBJECTIVO ENTRA ANTES DA GRAVAÇÃO (20/11/2026).
     *
     * É a única coisa que o exercício novo precisa: o objectivo que ele serve. A pergunta foi feita
     * na TURMA, ao acrescentar a ficha, e a resposta chegou aqui — o elo novo nasce com o exercício
     * na matriz do parâmetro, e com ele na lista acordada do plano.
     *
     * PORQUE AQUI, E NÃO ANTES: `aula-1-parametro` e `repertorio` são as RESPOSTAS do plano, e é a
     * partir delas que o documento e a fonte do ciclo se compõem. Escrever depois de gravar seria
     * gravar duas vezes e reescrever o que já estava escrito.
     *
     * A REGRA DE QUEM NÃO SE APLICA DUAS VEZES é do núcleo (`estadoDaDeclaracao`): um exercício que
     * a aula já usa não volta a ser declarado, e é isso que deixa o professor desmarcar no plano
     * sem que a Turma lhe reponha a marca em cada derivação. */
    /* A RÉGUA E A TRADIÇÃO RELIDAS DO CADASTRO (20/11/2026) — a outra metade de cada «!" do botão
     * «Atualizar o ciclo».
     *
     * O DEFEITO QUE ISTO FECHA, e ele foi medido ao vivo: a régua viaja no envelope do plano como
     * FOTOGRAFIA, e a tradição também (a resposta `contexto-metodologia`). `derivarPlano` copiava
     * as respostas do elo anterior e só relia o RITMO — portanto um elo novo nascia com a régua e a
     * tradição VELHAS. O botão existia, acendia (com a comparação), e derivava um documento igual.
     *
     * A REGRA É A MESMA QUE JÁ GOVERNA O RITMO, e está escrita acima neste ficheiro: um campo
     * `deContexto` não é uma decisão do professor, é a LEITURA DE UM CADASTRO que mudou; corrigi-lo
     * num elo derivado é sincronizar a leitura com a fonte, e não reescrever o passado. O elo
     * anterior fica intacto e continua a dizer os níveis e a tradição que valiam.
     *
     * O QUE NÃO VEM, NÃO SE TOCA (`null`): um cadastro que não responde — ou um perfil que não se
     * pronuncia sobre aquela modalidade — deixa o valor do elo anterior como está. Apagar o que
     * ninguém reescreveu seria pior do que ficar com uma fotografia antiga. */
    const valorDeResposta = (id) => {
      const cru = respostas[id];
      return cru && typeof cru === 'object' && !Array.isArray(cru) && 'valor' in cru
        ? cru.valor : cru;
    };
    let reguaAtualizada = null;
    let tradicaoAtualizada = null;
    if (typeof reguaDaSala === 'function' && turma) {
      try {
        const niveis = await reguaDaSala(turma);
        if (Array.isArray(niveis) && niveis.length) {
          const hoje = niveis.map((n) => String(n).trim()).filter(Boolean);
          const noElo = (Array.isArray(valorDeResposta('rubrica')) ? valorDeResposta('rubrica') : [])
            .map((n) => String(n).trim()).filter(Boolean);
          if (hoje.length && hoje.join('\u0000') !== noElo.join('\u0000')) {
            respostas['rubrica'] = Object.assign({}, respostas['rubrica'] || {},
              { valor: hoje.slice() });
            reguaAtualizada = hoje.slice();
          }
        }
      } catch (erro) { /* não saber não é apagar: o elo anterior fica como está */ }
    }
    if (typeof tradicaoDoProfessor === 'function') {
      try {
        /* A MODALIDADE VEM DO CONTEXTO DO ELENCO, E NÃO DE UMA RESPOSTA QUE NÃO EXISTE
         * (20/11/2026).
         *
         * O DEFEITO, medido ao vivo na `breu`. Aqui lia-se `valorDeResposta('contexto-modalidade')`
         * — e esse id **não existe** em pergunta nenhuma do conteúdo do plano (as respostas dele
         * são `contexto-turma`, `contexto-metodologia`, `contexto-escola`…; a modalidade vive em
         * `envelope.contexto.modalidade`). `String(undefined)` é `''`, `idDaModalidade('')` é
         * `''`, e o `tradicaoDoProfessor` devolve `null` por não ter chave. Resultado: a tradição
         * **nunca** era relida, o plano derivava sempre com o `contexto-metodologia` do elo
         * anterior, e o botão «Atualizar o ciclo» acusava «a habilidade do professor foi
         * modificada» **para sempre** — clicar não mudava um byte.
         *
         * A ORDEM É A DA CASA: o documento do elo primeiro (é ele que diz a que modalidade este
         * plano pertence), a curadoria como recurso, e a resposta só se alguém a declarar — um
         * conteúdo futuro que a introduza não fica sem efeito, e um envelope antigo que traga o id
         * por engano não passa à frente do contexto. */
        const modalidade = String(
          valorDeResposta('contexto-modalidade')
          || (anterior && anterior.contexto && anterior.contexto.modalidade)
          || (curadoria && curadoria.modalidade)
          || '').trim();
        const professor = professorEfetivo(curadoria, sala);
        const declaradas = await tradicaoDoProfessor(professor, modalidade);
        if (Array.isArray(declaradas) && declaradas.length) {
          const texto = declaradas.map((t) => String(t).trim()).filter(Boolean).join(' / ');
          if (texto && texto !== String(valorDeResposta('contexto-metodologia') || '').trim()) {
            respostas['contexto-metodologia'] = Object.assign({},
              respostas['contexto-metodologia'] || {}, { valor: texto });
            tradicaoAtualizada = texto;
          }
        }
      } catch (erro) { /* idem */ }
    }
    let declaracaoAplicada = null;
    /* A DECLARAÇÃO VEM DA TURMA, e não do pedido (20/11/2026) — o defeito era um botão que não
     * levava o que a Turma já declarava.
     *
     * O QUE ACONTECEU, medido ao vivo na `breu` e é a segunda metade do defeito que ela viu. A
     * Turma vigente (`…-2026-11-20-7`) declara `objetivosDoRepertorio: {"Battement jeté": [3]}`. O
     * botão «Atualizar o ciclo» derivou o plano (`plano-20261120-1750`), o `repertorio` saiu
     * PODADO como devia — e o `aula-1-parametro` ficou **sem** o «Battement jeté». A razão: a
     * declaração só chegava por `declaracoes`, o parâmetro que o gesto `curadoria-derivar` passa
     * lendo o CORPO do pedido — e o botão não passa corpo nenhum. O que está registado na Turma
     * nunca era lido.
     *
     * A REGRA QUE FICA É A DA CASA, escrita noutro sítio deste ficheiro sobre a poda: «quem decide é
     * a lista da Turma de hoje, e não o gesto que a mudou». Vale igualmente para a declaração — e
     * a união é aditiva, com o CORPO a ganhar: num gesto que acabou de receber a resposta da
     * janela, o que ele traz é mais recente do que o que já estava gravado.
     *
     * AS DUAS FONTES SÃO O MESMO REGISTO na maioria das vezes (a rota grava a curadoria antes de
     * chamar a cadeia), e é isso que torna a união barata: quando o corpo não traz nada, a lista
     * que sobra é a da Turma. */
    const declaracoesDaVez = (() => {
      const daTurma = objetivosDoRepertorio.declaracoesLidas(
        curadoria && curadoria.objetivosDoRepertorio);
      const doPedido = objetivosDoRepertorio.declaracoesLidas(declaracoes);
      if (!daTurma.length) return doPedido;
      if (!doPedido.length) return daTurma;
      const porTermo = new Map(daTurma.map((d) => [d.termo, d]));
      for (const d of doPedido) porTermo.set(d.termo, d);
      return [...porTermo.values()];
    })();
    /* AS TRÊS COISAS QUE A TURMA FAZ AO PLANO, NUMA CHAMADA SÓ (22/11/2026).
     *
     * A declaração, a poda e a sincronização viviam aqui soltas, uma a seguir à outra, e a ORDEM
     * era um comentário — a declaração primeiro, porque ela pergunta «o plano já arranja este
     * exercício?» e a sincronização mexe na lista que responde. Quem as quisesse medir tinha de
     * copiar a ordem, e a primeira tentativa de o fazer chamou-as ao contrário e concluiu que a
     * declaração estava morta (está registado na `provar-a-aula-que-vem`). A ordem passou a ser
     * código, numa função do núcleo. */
    const daTurma = objetivosDoRepertorio.aplicarAoPlano({
      respostas,
      declaracoes: declaracoesDaVez,
      repertorio: repertorioDaCuradoria(curadoria),
    });
    if (daTurma.aplicadas.length) declaracaoAplicada = daTurma.aplicadas;
    const repertorioPodado = daTurma.removidos.length ? daTurma.removidos : null;
    const repertorioAcrescentado = daTurma.acrescentados.length ? daTurma.acrescentados : null;

    /* A IDENTIDADE VAI COM O ELO (10/11/2026) — nas RESPOSTAS, que é o que o documento imprime.
     * O NOME É O DO AUTOR (12/11/2026): o do documento anterior, que é — pela guarda acima — o
     * mesmo que dirige a Turma hoje. A fonte do nome é a autoria, e não a curadoria, porque a
     * autoria é o facto que este elo tem de conservar. */
    const professorDoElo = autorDoDocumento(anterior) || professorEfetivo(curadoria, sala);
    identidadeNasRespostas(respostas, ['contexto-professor', 'contexto-turma'], {
      'contexto-professor': (await nomeDoProfessor(professorDoElo)) || professorDoElo,
      'contexto-turma': String(turma || '').trim(),
    });
    const contexto = contextoDoElo(anterior, curadoria, turma, sala);
    const r = await porta.elicitar(armazenamento, {
      respostas, contexto, fonte: 'plano', ajuste_de: anterior.id,
      motivo: motivo || 'a cadeia automática: o corpo da turma mudou',
    }, { conteudo, conteudoPO, conteudoPlano, esquema, agora: carimbar });
    if (!r || r.recusa) {
      return { ok: false, erro: (r && r.recusa && r.recusa.motivo) || 'o elo do plano não foi gravado' };
    }
    if (!r.gravado) {
      return { ok: false, erro: r.erroDaGravacao || 'o elo do plano não foi gravado' };
    }
    const envelope = r.documento;
    // A FONTE DO CICLO — sem ela o pacote não tem o plano novo para ler.
    let fonte = null;
    if (escreverPlano) {
      try {
        fonte = await escreverPlano(envelope, 'feat(plano): o elo da cadeia automática',
          { linhaDeBase: await linhaDeBaseDaTurma(turma) });
      } catch (erro) {
        return { ok: false, erro: 'o plano foi gravado, mas a fonte não: ' + (erro && erro.message) };
      }
    }
    /* AS PENDÊNCIAS DO MANIFESTO SOBEM COM O ELO (20/11/2026) — e não morrem aqui.
     *
     * O QUE ACONTECEU. A Sala `Rosa` passou a 110 minutos. O `.conf` foi recomposto, o plano e o
     * PO derivaram, e o `comporConf` escreveu a pendência certa: «a escola não declara
     * VOLUME_MIN_110 nem VOLUME_MAX_110 — o gerador recusa a aula de 110 min». Ela ficou no
     * relatório do `escreverPlano` e **não chegou a ninguém**: a cadeia respondeu `ok: true`, as
     * quatro etapas disseram «feita», e o professor só soube no GitHub Actions, dois minutos
     * depois, com o site a mostrar o pacote antigo.
     *
     * A pendência é do MANIFESTO, e é o único aviso que existe antes de o CI recusar. Subir com o
     * elo é o que a torna visível no gesto que a criou. */
    const avisos = (fonte && Array.isArray(fonte.pendencias) ? fonte.pendencias : [])
      .map((p) => 'a geração vai recusar esta aula: ' + p);
    if (volumeEscalado) avisos.push(volumeEscalado);
    /* A PODA DIZ-SE. Um exercício que desaparece do documento sem uma frase é o sistema a apagar
     * trabalho em silêncio; a frase é o que permite a ela discordar e repor o exercício na Turma. */
    if (repertorioPodado) {
      avisos.push('saiu do plano o que já não está no conteúdo da Turma: '
        + repertorioPodado.join(' · '));
    }
    /* E A INCLUSÃO TAMBÉM (22/11/2026) — pela mesma razão: um exercício que passa a fazer parte do
     * conteúdo da Turma e entra no plano é uma decisão dela, e o gesto que a toma é o de incluir.
     * Sem a frase, o diálogo que cria a aula passaria a oferecer um exercício que ninguém se lembra
     * de ter posto lá. */
    if (repertorioAcrescentado) {
      avisos.push('entrou no plano o que o conteúdo da Turma passou a ensinar: '
        + repertorioAcrescentado.join(' · '));
    }
    /* A RÉGUA E A TRADIÇÃO DIZEM-SE TAMBÉM (20/11/2026) — pela mesma razão da poda: um documento
     * que muda de escala ou de método sem uma palavra é o sistema a decidir pedagogia em silêncio.
     * Aqui ele não decide: relata o que o cadastro e o perfil já declaravam. */
    if (reguaAtualizada) {
      avisos.push('a régua do plano passou a ser a da Sala: ' + reguaAtualizada.join(' · '));
    }
    if (tradicaoAtualizada) {
      avisos.push('a tradição do plano passou a ser a do perfil do professor: ' + tradicaoAtualizada);
    }
    /* A DOSE SAIU DOS AVISOS (20/11/2026), e a razão é dela: numa aula de dança a música divide-se
     * em oito, portanto três séries são 3×8 tempos musicais — a série mede-se contra a MÚSICA, não
     * contra o relógio da aula. «Não tem relação com o tempo de trabalho. Ele vai dosar isso com o
     * que tem.» Mudar a duração não põe a dose em causa, e um aviso que a mandasse rever seria um
     * aviso falso. Ver `motor/nucleo/volume.js`. */
    return { ok: true, id: envelope && envelope.id, de: anterior.id, fonte, avisos, declaracaoAplicada,
      repertorioPodado, repertorioAcrescentado, reguaAtualizada, tradicaoAtualizada };
  }

  /**
   * A ETAPA 3 — O PLANO DE OBSERVAÇÃO. O elo novo observa o plano VIGENTE; o `elicitar` já
   * retargeta a referência para o topo da cadeia, e o `ajuste_de` mantém o elo anterior de pé.
   */
  async function derivarPO({ anterior, planoNovo, curadoria, turma, motivo, sala }) {
    if (!autoriaIntacta(anterior, curadoria, sala)) {
      return { ok: false, autoria: true, erro: fraseDaAutoria(anterior, curadoria, sala) };
    }
    const respostas = JSON.parse(JSON.stringify((anterior && anterior.respostas) || {}));
    /* O CABEÇALHO DO PO VEM DESTA RESPOSTA (10/11/2026). O `derivar-po.js` diz, na letra: «a
     * RESPOSTA manda, e o contexto é a reserva». O NOME É O DO AUTOR (12/11/2026) — o do
     * documento anterior, que pela guarda acima é quem dirige a Turma hoje —, e não o da
     * curadoria: é a mesma correcção do plano, e pela mesma razão. */
    const professorDoElo = autorDoDocumento(anterior) || professorEfetivo(curadoria, sala);
    identidadeNasRespostas(respostas, ['professor'], {
      professor: (await nomeDoProfessor(professorDoElo)) || professorDoElo,
    });
    respostas['plano-de-ensino'] = {
      valor: planoNovo.id, origem: 'perguntado', respondente: 'professor', nota: null,
    };
    // O CONTEXTO ACOMPANHA A SALA DE HOJE (09/11/2026) — e o professor é o do elo, não o da
    // curadoria (12/11/2026): a autoria não se reescreve.
    const contexto = contextoDoElo(anterior, curadoria, turma, sala);
    const r = await porta.elicitar(armazenamento, {
      respostas, contexto, fonte: 'po', ajuste_de: anterior.id,
      motivo: motivo || 'a cadeia automática: o plano de ensino foi derivado',
    }, { conteudo, conteudoPO, conteudoPlano, esquema, agora: carimbar });
    if (!r || r.recusa) {
      return { ok: false, erro: (r && r.recusa && r.recusa.motivo) || 'o elo do PO não foi gravado' };
    }
    if (!r.gravado) {
      return { ok: false, erro: r.erroDaGravacao || 'o elo do PO não foi gravado' };
    }
    return { ok: true, id: r.documento && r.documento.id, de: anterior.id, documento: r.documento };
  }

  /** A ETAPA 4 — AS FONTES E A GERAÇÃO, pela MESMA função do «Guardar» do PO. */
  async function concluirPacote({ envelope, contexto }) {
    if (!concluirPO) return { ok: false, erro: 'sem a rotina de conclusão do PO neste Worker' };
    const saida = await concluirPO(envelope, contexto);
    /* O RELATÓRIO DO ESCRITOR NÃO TEM `ok` NO TOPO — E ISSO FAZIA O SUCESSO PARECER FALHA
     * (10/11/2026).
     *
     * MEDIDO NO AR. A derivação da Turma correu, o escritor gravou as fontes do ciclo e o
     * workflow foi DISPARADO (run `42934034454`, `workflow_dispatch`, in_progress) — e a rota
     * respondeu «a geração não partiu». A causa: `escreverCiclo` devolve o `relatorio`, que
     * nasce `{conf, escritas, puladas, elos, docs, schema}` — SEM `ok` —, e só ganha
     * `relatorio.ok = false` quando uma escrita reprova. `Boolean(undefined)` é `false`, logo o
     * sucesso era lido como falha em TODAS as gerações.
     *
     * E não era só a frase: `porOrcamento` ficava falso, a continuação automática não partia, e a
     * etapa aparecia «pendente» sobre documentos que já estavam gravados. O pior dos estados —
     * o trabalho feito e a tela a dizer que não.
     *
     * A REGRA CERTA É A QUE A LINHA SEGUINTE JÁ USAVA (`ok !== false`), e é a do próprio critério
     * de `fontesDoCicloProntas`: o escritor só reprova o que MARCA como reprovado. */
    const ok = Boolean(saida)
      && (!saida.ciclo || saida.ciclo.ok !== false)
      && Boolean(saida.disparo && saida.disparo.ok);
    /* UM VEREDITO FALSO SEM MOTIVO É OUTRO DEFEITO (10/11/2026).
     *
     * Aqui esteve `erro: ciclo.erro || disparo.erro || disparo.motivo || null`, e ele devolvia
     * `null` em dois casos reais: (a) `disparar` não existe — `criarDisparador` devolve `null`
     * sem token, e então `saida.disparo` nunca é escrito; (b) o commit das fontes falhou — o
     * escritor põe `relatorio.ok = false` e o motivo em `relatorio.commit.erro` e em cada
     * `escrita.erro`, mas NÃO num `relatorio.erro` no topo. Nos dois, a tela lia «a geração não
     * partiu»: verdadeiro, e inútil para quem tem de resolver.
     *
     * Os motivos passam a ser COLHIDOS de todos os sítios onde o escritor os escreve, e quando
     * não há nenhum diz-se isso mesmo — em vez de um silêncio com ar de resposta. */
    const motivos = [];
    const juntar = (v) => { const t = String(v || '').trim(); if (t) motivos.push(t); };
    if (saida && saida.fonte && saida.fonte.ok === false) juntar(saida.fonte.erro);
    if (saida && saida.ciclo) {
      juntar(saida.ciclo.erro);
      juntar(saida.ciclo.commit && saida.ciclo.commit.erro);
      for (const e of (Array.isArray(saida.ciclo.escritas) ? saida.ciclo.escritas : [])) {
        if (e && e.ok === false) juntar(e.erro);
      }
    }
    if (saida && saida.disparo) {
      juntar(saida.disparo.erro);
      juntar(saida.disparo.motivo);
      if (!saida.disparo.ok && saida.disparo.status) juntar('o GitHub recusou (HTTP ' + saida.disparo.status + ')');
    }
    if (!saida || !saida.disparo) {
      juntar('nenhum disparo foi feito neste Worker — sem `GITHUB_TOKEN`, o gerador não é chamado '
        + '(o que veio antes está gravado)');
    }
    /* UM FACTO, UMA FRASE (11/11/2026).
     *
     * MEDIDO NA TELA DELA. O mesmo facto — o teto de subpedidos — aparecia TRÊS vezes, colado
     * com ` · `: (1) a nossa estimativa («já gastou 29 dos 50, e o passo seguinte precisa de
     * 22»), (2) a tradução («gastou o teto de 50»), (3) a frase crua do Cloudflare («Too many
     * subrequests…»). As três dizem o mesmo, e juntas lêem-se como três avarias diferentes.
     *
     * A regra: orçamento é UM facto e diz-se UMA vez — com a frase mais informativa (a que tem
     * os números), que é a que dá o que fazer. O resto dos motivos (uma escrita que falhou, um
     * commit recusado) são factos DIFERENTES e ficam. */
    const orcamentos = motivos.filter((m) => ehOrcamento(m));
    const outros = motivos.filter((m) => !ehOrcamento(m));
    const orcamentoEscolhido = orcamentos.find((m) => /precisa de/.test(m))
      || orcamentos.find((m) => /dos \d+ subpedidos/.test(m))
      || orcamentos[0] || null;
    const finais = [...new Set((orcamentoEscolhido ? [orcamentoEscolhido] : []).concat(outros))];
    return {
      ok,
      fonte: saida && saida.fonte ? saida.fonte.ok !== false : null,
      ciclo: saida && saida.ciclo ? saida.ciclo.ok !== false : null,
      disparo: saida && saida.disparo ? saida.disparo : null,
      /* A DECLARAÇÃO DO ESCRITOR SOBE (26/11/2026). O `concluirPO` diz quando o disparo não coube
       * no orçamento (`fecharPacote`); aqui ela era DESCARTADA, porque este retorno tem forma
       * própria. Sem a subir, a tela nunca sabia que havia uma segunda invocação a pedir — e o
       * ciclo 2 da `breu` ficou por gerar com o servidor a saber porquê. */
      fecharPacote: (saida && saida.fecharPacote) || null,
      erro: finais.length ? finais.join(' · ')
        : (ok ? null : 'a geração não partiu, e o Worker não soube dizer porquê'),
    };
  }

  /**
   * UMA TURMA, A CADEIA INTEIRA. Devolve `{turma, etapas, ok, erro}`. A paragem é sempre na
   * primeira etapa que não fecha; as seguintes ficam `pendente`/`bloqueada`, como no índice.
   */
  /**
   * O PLANO DA TURMA QUE MUDOU DE SALA (10/11/2026).
   *
   * O DEFEITO. `planoVigenteDaTurma` procura por NOME de sala — e é o nome que identifica o plano
   * (`contexto-turma`) e a variante. Quando a Turma muda de sala, não há plano NENHUM no destino,
   * e a cadeia parava a dizer «A Turma «Piano» ainda não tem plano de ensino. O primeiro nasce na
   * porta». Verdadeiro e inútil: o plano existe — na sala de onde a Turma veio.
   *
   * A REGRA QUE PASSA A VALER: o plano segue a CADEIA DA TURMA. Se a Turma é um elo derivado
   * (`substitui`), procura-se o plano da sala do elo anterior, e é ELE o `anterior` do novo elo.
   * O plano novo nasce com a sala nova na identidade; o antigo fica onde está, a dizer a sala em
   * que valeu. É a mesma mecânica de sempre — acrescentar um elo, não reescrever —, aplicada ao
   * eixo que faltava.
   *
   * SEM CADEIA, nada muda: uma Turma criada na sala nova não tem plano, e continua a ser verdade
   * que o primeiro nasce na porta.
   */
  async function planoDaTurmaOuDaOrigem(turma, curadoria, sala) {
    const professor = professorEfetivo(curadoria, sala);
    /* O PLANO DA SALA É O DE QUEM A DIRIGE (12/11/2026). `deOutro` viaja mesmo quando há plano
     * do professor de hoje: ele é o que a frase precisa para dizer «este plano é do Pé Torto» em
     * vez de «esta turma não tem plano», que seria falso. */
    const daSala = await planosVigentesDaSala(turma, professor);
    const deOutro = daSala.deOutro;
    if (daSala.meu) {
      const envelope = await porta.lerEnvelope(armazenamento, String(daSala.meu.carimbo));
      if (envelope) return { plano: envelope, herdado: false, de: turma, deOutro };
    }
    const idAnterior = String((curadoria && curadoria.substitui) || '').trim();
    if (!idAnterior) return { plano: null, herdado: false, de: null, deOutro };
    const lista = (await lerCuradorias(escola)) || [];
    const anterior = (Array.isArray(lista) ? lista : []).find((c) => c && c.id === idAnterior);
    const salaAnterior = anterior ? (turmasDe(anterior)[0] || '') : '';
    if (!salaAnterior || salaAnterior === turma) return { plano: null, herdado: false, de: null, deOutro };
    // A HERANÇA TAMBÉM É DO AUTOR: a Turma que mudou de sala e de professor não herda o plano do
    // professor anterior — herda o do mesmo professor na sala de onde veio, se ele lá o tiver.
    const plano = await planoVigenteDaTurma(salaAnterior, professor);
    return plano
      ? { plano, herdado: true, de: salaAnterior, deOutro }
      : { plano: null, herdado: false, de: null, deOutro };
  }

  async function porTurma({ turma, curadoria, elenco, quando, motivo, ajusteDeVolume, declaracoes, forcar }) {
    /* A SALA DE HOJE VAI COM O ESTADO (19/11/2026) — é dela que sai a DIREÇÃO, e não da cópia que
     * a curadoria guarda. Uma leitura por alvo, e a mesma que a derivação já fazia para o ritmo. */
    /* A SALA PROJECTADA NA FAIXA DESTA TURMA (25/11/2026).
     *
     * `salaDaTurma` devolve o registo INTEIRO da sala, e a raiz dele é o espelho da faixa 1. Uma
     * Turma que ocupa a faixa 2 tem outros dias, outra hora, outra duração — e, quando as faixas
     * têm pares diferentes, **outro professor e outra modalidade**. Ler a raiz dava à Turma da
     * faixa 2 o professor da faixa 1: a guarda da autoria (`autoriaIntacta`) recusava a derivação
     * por «o documento é de outra pessoa», e o plano ficava parado a dizer o nome de quem não dá
     * aquela aula. É o mesmo defeito do `.conf` e do ritmo, no terceiro leitor.
     *
     * A projecção é a mesma função (`salaEfetiva`), e não uma segunda forma de ler: uma sala de uma
     * faixa devolve-se a si própria, e é isso que deixa tudo o que existe hoje igual. */
    const sala = ocupacao.salaEfetiva(await salaDaTurma(turma), curadoria && curadoria.faixa);
    const achado = await planoDaTurmaOuDaOrigem(turma, curadoria, sala);
    const plano = achado.plano;
    const po = plano ? await poVigenteDaCadeia(plano.id) : null;

    const antes = nucleoCadeia.indice({
      elenco, curadoria, turma, sala,
      /* O RITMO DE HOJE VAI COM O ESTADO (20/11/2026) — ver `ritmoMudou` no núcleo.
       *
       * O QUE ACONTECEU, medido. Ela derivou a Sala `Rosa` mudando o horário (14:30), a duração
       * (45 → 60 min) e o fim do período (05/02 → 08/01). A Sala derivou e persistiu; o plano e o
       * PO, não. A cadeia deu as duas etapas por `feita` sobre os elos ANTIGOS
       * (`plano-20261119-2144`, `po-20261119-2144`) e só disparou a geração — os documentos
       * saíram a dizer **45 minutos** sobre uma Sala de 60. O log da cadeia é a prova:
       * `mudanca-de-sala · plano-de-ensino feita · pacote falta`.
       *
       * A causa era `novo(gerado_em || id)`: o plano é de `2026-11-19T21:44`, a vigência da Sala
       * é a DATA `2026-11-19`, e a comparação de strings dá o carimbo por mais novo (o prefixo
       * bate, a string maior ganha). A mudança foi às 23:34 do mesmo dia — o plano era duas horas
       * mais velho, e a data não sabe disso.
       *
       * O RITMO É A PROVA, e é a mesma doutrina que este ficheiro já escreveu para a direção: «a
       * data é um indício; a identidade é a prova». Um plano que declara 45 minutos sobre uma Sala
       * que declara 60 está provadamente desactualizado — não é preciso comparar horas.
       *
       * `respostasDoRitmo` é a MESMA função que a derivação usa para reler o cadastro
       * (`derivarPlano` → `ritmoDaSala`). Uma segunda forma de ler o ritmo divergiria da
       * primeira, e a divergência apareceria como um elo derivado com o valor errado. */
      /* A FAIXA DA CURADORIA, PARA O RITMO SER O DESTA TURMA (25/11/2026) — e a projecção é feita
       * dentro de `respostasDoRitmo`, para a leitura ser uma só em toda a cadeia. */
      ritmo: respostasDoRitmo(sala, curadoria && curadoria.faixa),
      /* O CONTEÚDO DA TURMA VAI COM O ESTADO (20/11/2026) — e é o que faz a DECLARAÇÃO do objetivo
       * chegar ao papel.
       *
       * O DEFEITO MEDIDO, ao vivo. A Turma declara `objetivosDoRepertorio` («o Batman GT serve o
       * objetivo 3»), a cadeia corre seis vezes e dá o plano por `feita` todas as vezes — porque
       * a última pergunta da escada comparava a DATA da vigência (`2026-11-20`) com o carimbo do
       * plano (`2026-11-20T14:11`) e a string do carimbo ganha. O plano nunca foi derivado, e a
       * declaração nunca teve onde ser aplicada: o `aula-1-parametro` ficou sem um único objetivo
       * marcado, exactamente como ela viu.
       *
       * O QUE VAI: a lista acordada da Turma e as declarações dela. Nada mais — a guarda do
       * núcleo só precisa destas duas coisas para saber que o plano está velho, e é a lista da
       * TURMA (não a do pedido) que manda, como em toda a cadeia. */
      conteudo: {
        repertorio: repertorioDaCuradoria(curadoria),
        declaracoes: objetivosDoRepertorio.declaracoesEmMapa(
          objetivosDoRepertorio.declaracoesLidas(curadoria && curadoria.objetivosDoRepertorio)),
      },
      /* O PEDIDO EXPLÍCITO DE ATUALIZAR AGORA (20/11/2026) — ver `forcar` no núcleo. Há ajustes
       * que não passam pela cadeia (a régua, o vocabulário, o verbete) e que só chegam ao documento
       * quando um plano novo nasce: a régua viaja como fotografia no envelope. Sem isto, o botão
       * «Atualizar o ciclo» gerava sobre um plano velho e não mudava um byte. */
      forcar: Boolean(forcar),
      plano, po,
      planoDeOutro: plano ? null : (achado.deOutro || null),
      quando,
      pacoteEmDia: await pacoteEmDia(po, turma, quando),
    });
    const etapas = antes.etapas.map((e) => Object.assign({}, e));
    /* O CICLO DA TURMA, lido do documento — é ele que faz a porta abrir o endereço da etapa
     * (ver `enderecoDaEtapa`). Vem do PO, do plano, ou da curadoria, por esta ordem: o documento
     * é a autoridade, e a curadoria só responde quando não há nenhum dos dois. */
    const ciclo = String((po && po.contexto && po.contexto.ciclo)
      || (plano && plano.contexto && plano.contexto.ciclo)
      || (curadoria && curadoria.ciclo) || '').trim();
    const resultado = { turma, ciclo: ciclo || null, etapas, ok: false, erro: null };

    // A PORTA DO FLUXO COMPLETO. Sem plano ou sem PO, a cadeia não percorre as etapas
    // seguintes — mas os vínculos, que só dependem do elenco, fazem-se na mesma. É a
    // «validação de completude» pedida: avançar até onde é possível, e dizer o que falta.
    const completo = antes.completa;

    const marcar = (chave, estado, extra) => {
      const i = etapas.findIndex((e) => e.chave === chave);
      if (i !== -1) etapas[i] = Object.assign({}, etapas[i], { estado }, extra || {});
    };

    // 1. VÍNCULOS — sempre que há elenco e Turma.
    const passoVinculos = etapas.find((e) => e.chave === 'vinculos');
    if (passoVinculos && passoVinculos.estado === 'pendente') {
      const r = await sincronizarVinculos({ curadoria, elenco });
      if (r.ok) marcar('vinculos', 'feita', { detalhe: r.jaEstava ? 'já estava em dia' : 'a Turma passou a declarar o elenco' });
      else { marcar('vinculos', 'bloqueada', { falta: 'não consegui atualizar a Turma: ' + (r.erro || r.motivo) }); resultado.erro = r.erro || r.motivo; }
    }

    if (!completo) {
      resultado.ok = etapas.every((e) => e.estado === 'feita');
      const falta = etapas.find((e) => e.estado !== 'feita');
      if (!resultado.ok && falta && !resultado.erro) {
        resultado.erro = 'a cadeia pára em «' + falta.chave + '»: ' + (falta.falta || 'falta uma peça');
      }
      return resultado;
    }

    // 2. PLANO DE ENSINO
    let planoNovo = plano;
    const passoPlano = etapas.find((e) => e.chave === 'plano-de-ensino');
    if (passoPlano && passoPlano.estado === 'pendente') {
      const r = await derivarPlano({ anterior: plano, curadoria, turma, motivo, sala, ajusteDeVolume, declaracoes });
      if (r.ok) {
        marcar('plano-de-ensino', 'feita', { id: r.id, detalhe: 'elo novo: ' + r.de + ' → ' + r.id });
        planoNovo = await porta.lerEnvelope(armazenamento, String(r.id)) || plano;
        /* O AVISO VIAJA COM O RESULTADO DA TURMA — ver `derivarPlano`. Sem esta linha, a
         * pendência do manifesto existiria no relatório do escritor e em mais sítio nenhum. */
        if (Array.isArray(r.avisos) && r.avisos.length) {
          resultado.avisos = (resultado.avisos || []).concat(r.avisos);
        }
      } else {
        // A GUARDA DA AUTORIA NÃO É UMA FALHA DE PASSAGEM: é um facto que não se resolve a
        // repetir o gesto. O passo fica BLOQUEADO, e não «pendente» (12/11/2026).
        marcar('plano-de-ensino', r.autoria ? 'bloqueada' : 'pendente', { falta: r.erro });
        resultado.erro = r.erro;
        return resultado;
      }
    }

    // 3. PLANO DE OBSERVAÇÃO
    let poNovo = await poVigenteDaCadeia(planoNovo.id);
    const passoPo = etapas.find((e) => e.chave === 'plano-de-observacao');
    if (passoPo && passoPo.estado === 'pendente') {
      const r = await derivarPO({ anterior: po, planoNovo, curadoria, turma, motivo, sala });
      if (r.ok) {
        marcar('plano-de-observacao', 'feita', { id: r.id, detalhe: 'elo novo: ' + r.de + ' → ' + r.id });
        poNovo = r.documento;
      } else {
        marcar('plano-de-observacao', r.autoria ? 'bloqueada' : 'pendente', { falta: r.erro });
        resultado.erro = r.erro;
        return resultado;
      }
    }

    /* 4. PACOTE
     *
     * UM PO DERIVADO AGORA TORNA O PACOTE PENDENTE — MESMO QUE O REGISTO DA GERAÇÃO FOSSE NOVO
     * (10/11/2026). O índice decide a etapa 4 ANTES de o elo novo existir, e por isso julga-a
     * contra o PO ANTIGO: um registo de geração posterior a esse PO dava-a por `feita`, e a
     * geração ficava por fazer sobre um documento que acabou de mudar. É o mesmo defeito de
     * sempre — julgar o produto pelo insumo —, agora a meio da travessia. O elo novo é o facto:
     * mudou o PO, mudam os documentos. */
    const poMudou = Boolean(poNovo && (!po || String(poNovo.id) !== String(po.id)));
    if (poMudou) marcar('pacote', 'pendente');
    const passoPacote = etapas.find((e) => e.chave === 'pacote');
    if (passoPacote && passoPacote.estado === 'pendente' && poNovo) {
      const contexto = Object.assign({}, (poNovo && poNovo.contexto) || {}, {
        escola, turma,
        /* O DO PO, E NÃO O DA CÓPIA (19/11/2026). O contexto da geração é o do documento que se
         * vai derivar — e o do documento é o autor dele, que a guarda da autoria já confirmou ser
         * quem dirige hoje. Pôr aqui a cópia da curadoria punha o nome do professor anterior por
         * cima do elo que acabou de ser derivado. */
        professor: (poNovo && poNovo.contexto && poNovo.contexto.professor)
          || professorEfetivo(curadoria, sala),
      });
      const r = await concluirPacote({ envelope: poNovo, contexto });
      if (r.ok) marcar('pacote', 'feita', { detalhe: 'geração disparada' });
      else {
        marcar('pacote', 'pendente', { falta: r.erro || 'a geração não partiu' });
        resultado.erro = r.erro || 'a geração não partiu';
      }
      resultado.pacote = r;
      /* A DECLARAÇÃO DA SEGUNDA PASSAGEM SOBE ATÉ AQUI (03/12/2026).
       *
       * O `concluirPacote` diz quando o fecho não coube no orçamento e pede uma invocação própria
       * (`fecharPacote`); o `executar` lê esse campo em cada alvo (`r.fecharPacote`). No meio
       * deles está esta função — e ela guardava o relatório em `resultado.pacote` sem copiar a
       * declaração para cima. O campo chegava a `executar` como `undefined`, a resposta saía sem
       * ele, e a tela não tinha como saber que havia um segundo passo a pedir.
       *
       * MEDIDO A 03/12/2026, na `breu`: o «Atualizar o ciclo» da Turma parou no teto («precisa de
       * 27»), o servidor sabia que o fecho tinha de correr noutro pedido, e nada o pediu. */
      if (r && r.fecharPacote) resultado.fecharPacote = r.fecharPacote;
    }

    resultado.ok = etapas.every((e) => e.estado === 'feita');
    return resultado;
  }

  /**
   * AS TURMAS QUE UMA MUDANÇA TOCOU. `elencos` são os corpos que mudaram; `turmas`, os nomes que
   * a direção mudou. A mesma leitura serve a travessia inteira e o fecho do pacote — duas cópias
   * da regra divergiriam no dia em que a curadoria ganhasse um terceiro campo.
   */
  async function alvosDe({ elencos = [], turmas = [] } = {}) {
    const curs = (await lerCuradorias(escola)) || [];
    const lista = (Array.isArray(curs) ? curs : []).filter((c) => c && !c.substituidaPor);
    const pedidosElenco = new Set(elencos.map(String));
    const pedidosTurma = new Set(turmas.map(String));
    return lista.filter((c) => {
      if (c.linhaDeBase && pedidosElenco.has(String(c.linhaDeBase))) return true;
      return turmasDe(c).some((t) => pedidosTurma.has(t));
    });
  }

  /**
   * SÓ O ÚLTIMO PASSO — «GERAR OS DOCUMENTOS», NUMA INVOCAÇÃO PRÓPRIA (10/11/2026).
   *
   * O DEFEITO QUE ISTO FECHA, medido a 10/11/2026. A pesquisadora migrou um elenco dentro da
   * Turma e recebeu: «esta invocação do Worker já gastou 33 dos 50 subpedidos permitidos, e o
   * passo seguinte precisa de 18. Nada do ciclo foi escrito — repita o «Guardar»». Os vínculos e
   * o elo do plano JÁ estavam gravados; o que não coube foi a geração. O caminho que sobrava era
   * o da via crucis: abrir o plano de observação, ajustar, gerar — à mão.
   *
   * A CAUSA NÃO É UM ERRO, É UMA CONTA. O teto de subpedidos do Cloudflare é POR INVOCAÇÃO, e o
   * gesto que chamou a cadeia já tinha gasto a maior parte dele a gravar os vínculos e os dois
   * elos. 33 + 18 = 51, contra um teto de 50: falta um. Nenhum código mais eficiente resolve uma
   * conta que é de orçamento — o que resolve é a geração correr num pedido SÓ DELA, com os 50
   * inteiros.
   *
   * É ISSO QUE ESTA FUNÇÃO É, e é por isso que ela não pergunta ao índice se o pacote está em
   * dia: quem a chama é o gesto explícito «gerar os documentos». Ela não deriva plano nem PO —
   * as etapas 1 a 3 já fecharam, e derivá-las outra vez empilharia elos falsos.
   */
  async function fecharPacotes({ turmas = [], elencos = [], motivo } = {}) {
    const agora = carimbar ? carimbar() : new Date().toISOString();
    const entrada = {
      em: new Date().toISOString(),
      gatilho: 'fechar-o-pacote',
      rotulo: 'Fechar o pacote',
      elencos: elencos.map(String),
      turmas: turmas.map(String),
      motivo: motivo || null,
      ok: false,
      alvos: [],
      erro: null,
    };
    try {
      const alvos = await alvosDe({ elencos, turmas });
      if (!alvos.length) {
        entrada.erro = elencos.length
          ? 'nenhuma Turma escolheu o elenco ' + elencos.join(', ')
          : 'nenhuma Turma corresponde a ' + turmas.join(', ');
        const log = await anotar(entrada);
        return Object.assign({ ok: false, alvos: [], erro: entrada.erro }, { log });
      }
      for (const c of alvos) {
        const turma = turmasDe(c)[0] || '';
        // O MESMO CAMINHO DO `porTurma` (10/11/2026): o plano da sala de origem serve quando a
        // Turma mudou de sala — sem isto, «fechar o pacote» diria que não há documentos a gerar.
        const achado = await planoDaTurmaOuDaOrigem(turma, c);
        const plano = achado.plano;
        const po = plano ? await poVigenteDaCadeia(plano.id) : null;
        if (!po) {
          const falta = !plano
            ? 'a Turma «' + turma + '» ainda não tem plano de ensino — os documentos nascem dele.'
            : 'a Turma «' + turma + '» ainda não tem plano de observação — os documentos nascem dele.';
          entrada.alvos.push({
            curadoria: c.id, turma, ciclo: (po && po.contexto && po.contexto.ciclo)
              || (plano && plano.contexto && plano.contexto.ciclo) || null,
            ok: false, erro: falta,
            etapas: [
              { chave: 'vinculos', estado: 'feita' },
              /* O MOTIVO VAI NA ETAPA QUE TRAVA, E NÃO SÓ NA ÚLTIMA (10/11/2026). Quem lê a
               * lista por turma lê a PRIMEIRA etapa por concluir: se a frase só estivesse no
               * pacote, o professor lia «Plano de ensino por concluir: veja o sítio» — e o
               * sítio é o mesmo que ele acabou de deixar. */
              {
                chave: 'plano-de-ensino', estado: plano ? 'feita' : 'bloqueada',
                id: plano && plano.id, falta: plano ? null : falta,
              },
              {
                chave: 'plano-de-observacao', estado: po ? 'feita' : 'bloqueada',
                id: po && po.id, falta: (plano && !po) ? falta : null,
              },
              { chave: 'pacote', estado: 'bloqueada', falta },
            ],
          });
          continue;
        }
        const contexto = Object.assign({}, po.contexto || {}, {
          escola, turma,
          professor: (c && c.professor) || (po.contexto && po.contexto.professor),
        });
        const r = await concluirPacote({ envelope: po, contexto });
        entrada.alvos.push({
          curadoria: c.id, turma, elenco: c.linhaDeBase || null,
          ciclo: (po.contexto && po.contexto.ciclo) || (plano.contexto && plano.contexto.ciclo) || null,
          ok: Boolean(r.ok), erro: r.ok ? null : (r.erro || 'a geração não partiu'),
          etapas: [
            { chave: 'vinculos', estado: 'feita' },
            { chave: 'plano-de-ensino', estado: 'feita', id: plano.id },
            { chave: 'plano-de-observacao', estado: 'feita', id: po.id },
            {
              chave: 'pacote', estado: r.ok ? 'feita' : 'pendente',
              falta: r.ok ? null : (r.erro || 'a geração não partiu'),
            },
          ],
        });
      }
      entrada.ok = entrada.alvos.length > 0 && entrada.alvos.every((a) => a.ok);
      entrada.completa = true;
      entrada.erro = entrada.ok ? null : (entrada.alvos.find((a) => !a.ok && a.erro) || {}).erro || null;
      const log = await anotar(entrada);
      return Object.assign({}, entrada, { log });
    } catch (erro) {
      entrada.erro = erro && erro.message ? erro.message : String(erro);
      const log = await anotar(entrada);
      return Object.assign({ ok: false, alvos: [], erro: entrada.erro }, { log });
    }
  }

  /**
   * A EXECUÇÃO. `elencos` (a troca e a saída) e `turmas` (a troca de direção) dizem onde a
   * mudança tocou; a cadeia resolve as Turmas e corre uma a uma.
   */
  async function executar({ gatilho, elencos = [], turmas = [], quando, motivo, ajusteDeVolume, declaracoes, forcar } = {}) {
    const agora = quando || (carimbar ? carimbar() : new Date().toISOString());
    /* O ORÇAMENTO DO PEDIDO — A TRAVESSIA NÃO COMEÇA O QUE NÃO CABE (09/11/2026).
     *
     * A cadeia grava envelopes, fontes do ciclo e dispara a geração: muitos subpedidos. Se o
     * pedido que a chamou já gastou quase tudo, começar aqui produz um estado a meio — e pior,
     * a invocação abortada deixa o cliente sem resposta sobre um acto que já está gravado. O
     * limite é conservador: abaixo dele, diz-se que não correu, e o professor repete o gesto
     * (ou segue a travessia à mão, que é o caminho que sempre existiu).
     *
     * A fração é do TETO do pedido, não um número mágico: numa conta paga (teto maior) o
     * mínimo acompanha. */
    const minimo = orcamento ? Math.max(12, Math.ceil(orcamento.limite * 0.4)) : 0;
    if (orcamento && orcamento.restantes < minimo) {
      const motivoOrcamento = 'esta invocação já gastou ' + orcamento.usados + ' de '
        + orcamento.limite + ' subpedidos, e a travessia precisa de pelo menos ' + minimo
        + '. O gesto está gravado; repita-o para a cadeia correr, ou percorra as etapas na mão.';
      const entradaCurta = {
        em: new Date().toISOString(), gatilho, rotulo: nucleoCadeia.rotuloDoGatilho(gatilho),
        elencos: elencos.map(String), turmas: turmas.map(String), motivo: motivo || null,
        ok: false, completa: false, alvos: [], erro: motivoOrcamento, orcamento: true,
        /* A TRAVESSIA NÃO COMEÇOU — E O FECHO É A PEÇA QUE FALTA (26/11/2026). Esta é a mesma
         * situação do «Guardar» do PO: a invocação gastou o teto e o passo seguinte precisa dos 50
         * inteiros. `fecharPacotes` corre só a etapa 4 e por isso cabe; e ele não declara nada, por
         * isso esta declaração não faz laço. */
        fecharPacote: { turmas: turmas.map(String), elencos: elencos.map(String),
          motivo: motivoOrcamento },
      };
      const log = await anotar(entradaCurta);
      return Object.assign({}, entradaCurta, { log });
    }
    const entrada = {
      em: new Date().toISOString(),
      gatilho,
      rotulo: nucleoCadeia.rotuloDoGatilho(gatilho),
      elencos: elencos.map(String),
      turmas: turmas.map(String),
      motivo: motivo || null,
      ok: false,
      alvos: [],
      erro: null,
    };

    try {
      const alvos = await alvosDe({ elencos, turmas });

      if (!alvos.length) {
        entrada.erro = elencos.length
          ? 'nenhuma Turma escolheu o elenco ' + elencos.join(', ') + ' — não há vínculo a atualizar'
          : 'nenhuma Turma corresponde a ' + turmas.join(', ');
        const log = await anotar(entrada);
        return Object.assign({ ok: false, completa: false, alvos: [], erro: entrada.erro }, { log });
      }

      const linhas = await lerLinhasDeBase(escola);
      const porId = new Map((Array.isArray(linhas) ? linhas : []).map((l) => [String(l.id), l]));

      for (const c of alvos) {
        const turma = turmasDe(c)[0] || '';
        const elenco = c.linhaDeBase ? (porId.get(String(c.linhaDeBase)) || null) : null;
        const r = await porTurma({ turma, curadoria: c, elenco, quando: agora, motivo, ajusteDeVolume, declaracoes, forcar });
        /* OS AVISOS SOBEM AO TOPO (20/11/2026). A tela do gesto lê `cadeia` inteira, e um aviso
         * enterrado em `alvos[0].avisos` não se vê — foi exactamente o que aconteceu com a faixa
         * que faltava: `ok: true`, quatro etapas «feita», e o CI a recusar dois minutos depois. */
        if (Array.isArray(r.avisos) && r.avisos.length) {
          entrada.avisos = (entrada.avisos || []).concat(r.avisos);
        }
        entrada.alvos.push({
          curadoria: c.id, turma, ciclo: r.ciclo || null, elenco: c.linhaDeBase || null,
          ok: r.ok, erro: r.erro || null, fecharPacote: r.fecharPacote || null,
          etapas: r.etapas.map((e) => ({
            chave: e.chave, estado: e.estado, falta: e.falta || null, detalhe: e.detalhe || null,
            /* O CARIMBO DO DOCUMENTO QUE A ETAPA NOMEIA (10/11/2026) — é ele que faz o link
             * «abrir» entrar DENTRO do documento, e não na página da porta. Sem isto, a etapa 3
             * mandava para `/plano-observacao/` sem alvo, e a porta devolvia o professor à
             * listagem: o «titubeio» que a pesquisadora descreveu. */
            id: e.id || null,
          })),
        });
      }

      entrada.ok = entrada.alvos.length > 0 && entrada.alvos.every((a) => a.ok);
      entrada.erro = entrada.ok ? null : (entrada.alvos.find((a) => !a.ok && a.erro) || {}).erro || null;
      // A COMPLETUDE DO REGISTO — a mesma pergunta que a primeira etapa fez, agregada.
      entrada.completa = entrada.alvos.every((a) =>
        !a.etapas.some((e) => e.chave === 'plano-de-ensino' && e.estado === 'bloqueada'));
      /* O PEDIDO DA SEGUNDA PASSAGEM SOBE AO TOPO DA RESPOSTA (26/11/2026). O `concluirPacote` de
       * cada alvo sabe se o disparo coube; a tela lê a resposta inteira e não os alvos, e é no
       * topo que ela procura o campo. As turmas juntam-se — o fecho aceita uma lista. */
      const pedidosDeFecho = entrada.alvos.map((a) => a.fecharPacote).filter(Boolean);
      if (pedidosDeFecho.length) entrada.fecharPacote = pedidosDeFecho[0];
      const log = await anotar(entrada);
      return Object.assign({}, entrada, { log });
    } catch (erro) {
      entrada.erro = erro && erro.message ? erro.message : String(erro);
      const log = await anotar(entrada);
      return Object.assign({ ok: false, alvos: [], erro: entrada.erro }, { log });
    }
  }

  /** Os endereços que a resposta leva — um por etapa, com o contexto da escola. */
  function enderecos(contexto) {
    const comContexto = (caminho) => (urlDaPorta ? urlDaPorta(caminho, contexto) : caminho);
    return {
      'producao-turmas': '#turmas',
      'producao-elencos': '#corpo',
      'porta-plano': comContexto('/plano-ensino/'),
      'porta-po': comContexto('/plano-observacao/'),
      // A GERAÇÃO NÃO TEM PÁGINA PRÓPRIA: o cartão do estado vive na porta, e é lá que o
      // professor vê o que foi gerado e quando.
      'geracao': comContexto('/plano-observacao/'),
    };
  }

  /**
   * O ENDEREÇO DE UMA ETAPA — COM O DOCUMENTO DENTRO, E NÃO A PÁGINA À FRENTE (10/11/2026).
   *
   * O QUE ESTAVA MAL. `enderecos` devolvia `/plano-observacao/` e mais nada: sem `ajustar=`, a
   * porta não tem alvo nenhum, e a trava dela (`podePreencher`) não encontrava o que abrir —
   * devolvia o professor à listagem. Foi o que a pesquisadora descreveu como «titubeada»: «levou
   * directo para o lugar aonde eu precisava clicar, mas depois voltou para a listagem».
   *
   * O QUE A PORTA JÁ SABIA FAZER. `?ajustar=<carimbo>` abre o documento e põe a página em modo
   * de derivação (`provar-painel-do-ato.js` mede-o nas três fontes); `?plano=<carimbo>` escolhe
   * o plano que o PO observa. Faltava levar os carimbos até ao link.
   *
   * O QUE NÃO SE FAZ. Não se põe `ajustar=` onde o gesto certo é outro: quando o que falta é a
   * GERAÇÃO, o PO já está em dia, e `?ajustar=` sobre um documento em dia deriva um elo gémeo do
   * último — um duplicado que ninguém pediu. Aí o endereço leva só `?plano=`, e é o cartão da
   * geração que está à vista.
   */
  function enderecoDaEtapa(contexto, chave, etapa) {
    const e = etapa || {};
    /* O CICLO VEM DO DOCUMENTO, E NÃO SÓ DO PEDIDO (10/11/2026).
     *
     * A porta exige professor, ciclo e escola para abrir (`contextoFaltando`), e a página dos
     * Bastidores NÃO traz `?ciclo=`: quem chega da Produção chega sem ele. Os endereços que ela
     * montava iam, por isso, sem ciclo — a porta abria, não o encontrava, e devolvia o professor
     * à listagem. É essa a «titubeada»: a página chegava e voltava. O ciclo está no plano e no
     * PO que a etapa nomeia, e é daí que ele passa a vir. */
    const ctx = { professor: (contexto || {}).professor, escola: (contexto || {}).escola };
    const partes = String((contexto && contexto.query) || '').split('&')
      .filter((parte) => parte && !/^ciclo=/.test(parte));
    if (e.ciclo) partes.push('ciclo=' + encodeURIComponent(String(e.ciclo)));
    ctx.query = partes.join('&');
    const daPorta = (caminho, extras) => (urlDaPorta ? urlDaPorta(caminho, ctx, extras) : caminho);
    const id = e.id ? String(e.id) : '';
    if (chave === 'vinculos') return enderecos(contexto)['producao-turmas'];
    if (chave === 'plano-de-ensino') {
      return daPorta('/plano-ensino/', ['fonte=plano'].concat(id ? ['ajustar=' + encodeURIComponent(id)] : []));
    }
    // A partir daqui, o plano vigente é o que o PO observa — e é a etapa anterior que o nomeia.
    const plano = e.plano ? String(e.plano) : '';
    const doPlano = plano ? ['plano=' + encodeURIComponent(plano)] : [];
    /* O PACOTE NÃO SE FECHA NA PORTA (10/11/2026) — e a razão é a que a prova do fecho já tinha
     * escrito: abrir o PO com `ajustar=` para «só gerar» deriva um elo GÉMEO de um documento que
     * já está em dia. O que falta nesta etapa não é um documento: é uma GERAÇÃO, e a geração tem
     * rota própria (`/api/bastidores/cadeia-pacote`) e vive nos Bastidores.
     *
     * Por isso o endereço é a secção das Turmas, com `data-fechar` na ligação: o clique corre o
     * fecho ali mesmo, com o véu de pé, e pinta o resultado na caixa do gesto. Era o que faltava
     * — o link levava à porta, a porta não tinha documento para carregar, e devolvia à listagem. */
    if (chave === 'pacote') return enderecos(contexto)['producao-turmas'];
    return daPorta('/plano-observacao/', ['fonte=po']
      .concat(id ? ['ajustar=' + encodeURIComponent(id)] : [])
      .concat(doPlano));
  }

  /**
   * O PLANO VIGENTE DE UMA TURMA, PARA QUEM PERGUNTA ANTES DE MUDAR (20/11/2026).
   *
   * `planoVigenteDaTurma` é interno porque a travessia o usa no meio do seu próprio trabalho. Este
   * acesso existe para o gesto que muda a duração de uma Sala poder mostrar, ANTES de gravar, o que
   * vai mudar nos documentos — e ele precisa exactamente do mesmo plano, lido da mesma maneira.
   * Duas leituras diferentes do «plano vigente» dariam uma prévia que não corresponde ao que a
   * derivação depois faz.
   */
  async function planoDaTurma(turma, professor) {
    return planoVigenteDaTurma(turma, professor);
  }

  return { executar, fecharPacotes, lerLog, anotar, enderecos, enderecoDaEtapa, planoDaTurma };
}

module.exports = { criarCadeia, RAIZ, LIMITE_DO_LOG };

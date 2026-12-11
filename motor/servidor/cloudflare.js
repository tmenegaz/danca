'use strict';

/**
 * cloudflare.js — a PONTE Cloudflare (Worker) para o servidor agnóstico.
 *
 * O `fetch` do Worker: monta os adaptadores a partir de `env` (ASSETS para o
 * conteúdo e para os estáticos, PADD_KV para os envelopes) e despacha no MESMO
 * roteador de rotas.js que o Node usa. As rotas são as mesmas; o que muda é só
 * o armazenamento, o transporte e o serviço de estáticos.
 *
 * O repositório é CommonJS (sem `"type": "module"`), então este módulo exporta
 * `fetch` por `module.exports`. O ENTRY do Worker é um shim de três linhas:
 *
 *   import { fetch } from './servidor/cloudflare.js';
 *   export default { fetch };
 *
 * O esbuild do wrangler empacota o `require` dos módulos CommonJS — é a mesma
 * ponte que o Node usa, sem reescrever nenhuma rota.
 */

const { criarRotas } = require('./rotas.js');
const { criarCloudflare } = require('../adaptadores/cloudflare.js');
const { criarDisparador } = require('./disparar.js');
/* QUE REPOSITÓRIO É ESTE (06/12/2026) — o dono e o nome estavam escritos à mão em SEIS sítios
 * deste ficheiro, e o beta dispararia o workflow da leaf. Ver `ambiente-do-github.js`. */
const { doGitHub } = require('./ambiente-do-github.js');
const { criarEscritorDePO } = require('./escrever-po.js');
const { criarEscritorDePlano } = require('./escrever-plano.js');
const { criarEscritorDeCiclo } = require('./escrever-ciclo.js');
const { contarSubpedidos, LIMITE_PADRAO } = require('./subpedidos.js');
// A CASCATA DO CICLO — a mesma rotina da Produção (05/11/2026).
const repoEscola = require('./repo-escola.js');
const acervo = require('./acervo-envelopes.js');
const { criarAcervoDeLancamentos, consolidarDoKv, DONO_PADRAO, REPO_PADRAO, REF_PADRAO } = require('./acervo-lancamentos.js');
/* AS COTAS DA CONSULTORIA (25/11/2026) — ver `motor/nucleo/cotas.js`. */
const cotasDoNucleo = require('../nucleo/cotas.js');
const { cotaDeCiclos } = require('./contador-da-escola.js');
const Cifra = require('../../tools/lib-cifra.js');
// O ÍNDICE DO ACERVO (20/10/2026, fase 4): a camada de I/O de `nucleo/indices.js`.
const { criarIndice } = require('./indice-acervo.js');
// O ESTADO DA GERAÇÃO — o que a tela pergunta enquanto o Actions trabalha.
const { criarGeracao } = require('./geracao.js');
const { criarLeitorDeDados } = require('./ler-dados.js');
const { prefixoDaRaizDoPacote } = require('../nucleo/arvore-de-assets.js');

const { senhaDaEscolaOk, senhaDoProfessorDaEscolaOk } = require('./bastidores.js');
const { derivarPO } = require('../nucleo/derivar-po.js');
const fichaHtml = require('../nucleo/ficha-html.js');
const { respostaEstado } = require('./estado-html.js');

/*
 * O FUSO PADRÃO do carimbo. O Worker roda em **UTC**: sem isto, a data que a estante mostra
 * vem 3 h à frente do relógio de quem preencheu a ficha (medido em 16/10/2026: 12h43 na
 * escola, 15h43 no carimbo). O padrão é declarado AQUI, e não no núcleo, porque o núcleo é
 * agnóstico — ele recebe o fuso; quem sabe onde a escola fica é a ponte de produção.
 *
 * Uma escola noutro fuso declara o seu: `"FUSO": "America/Manaus"` nas `vars` do
 * `wrangler.<escola>.jsonc`. O `tools/criar-escola.sh` ainda NÃO emite essa var (é de
 * `tools/`, congelado) — por isso o padrão existe: sem ele, a escola nova nasceria em UTC.
 */
const FUSO_PADRAO = 'America/Sao_Paulo';

async function carregarEstatico(env, chave, prefixo) {
  if (env && env.ASSETS && typeof env.ASSETS.fetch === 'function') {
    const alvo = (prefixo || '') + chave;
    const res = await env.ASSETS.fetch(new URL(alvo, 'https://assets.local'));
    if (res.ok) return await res.text();
  }
  return null;
}

/** O serviço de estáticos: o ASSETS do Worker (index.html e os assets).
 *
 *  Sai `no-store`: o formulário da porta é servido do ASSETS, mas o seu CONTEÚDO
 *  (o `plano.json`/`anamnese.json`/esquema) muda com o deploy e o professor não
 *  pode continuar a ver a página de ontem. Sem cabeçalho de cache, o navegador
 *  aplica cache "heurístico" e reusa o documento velho em silêncio — foi o que
 *  fez uma correção publicada não aparecer para quem estava com a aba aberta.
 */
const SEM_CACHE = { 'Cache-Control': 'no-store, max-age=0' };

async function servirEstatico(env, caminho, prefixo) {
  if (!env || !env.ASSETS || typeof env.ASSETS.fetch !== 'function') return null;
  const rel = caminho === '/' ? 'index.html' : caminho.replace(/^\/+/, '');
  const res = await env.ASSETS.fetch(new URL((prefixo || '') + rel, 'https://assets.local'));
  if (!res.ok) return null;
  const tipo = res.headers.get('Content-Type') || 'application/octet-stream';
  const corpo = await res.arrayBuffer();
  return { status: res.status, tipo, corpo, cabecalhos: SEM_CACHE };
}

/**
 * Monta a PORTA (o roteador pronto) a partir do que já foi carregado. É o
 * coração partilhado: a ponte Node e a ponte Cloudflare carregam o conteúdo de
 * meios diferentes (disco, ASSETS, bundle), mas o roteador é SEMPRE este.
 */
function montarPorta({ armazenamento, conteudoTexto, esquemaTexto, poTexto, planoTexto, prompt, identidade, servirEstatico, disparar, escreverPO, escreverPlano, escreverCiclo, apagarCiclo, lerDados, lancamentoSeguro, consolidarLancamentos, fuso, escolaDoWorker, lerCuradorias, lerTurmas, lerLinhasDeBase, lerAlunas, geracao, indice }) {
  if (!conteudoTexto || !esquemaTexto) {
    return () => new Response(JSON.stringify({ ok: false, erro: 'conteúdo ou esquema ausentes no ASSETS' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json;charset=utf-8' },
    });
  }
  const roteador = criarRotas({
    armazenamento,
    conteudo: JSON.parse(conteudoTexto),
    esquema: JSON.parse(esquemaTexto),
    conteudoPO: poTexto ? JSON.parse(poTexto) : undefined,
    conteudoPlano: planoTexto ? JSON.parse(planoTexto) : undefined,
    fichaHtml,
    prompt,
    identidade,
    servirEstatico,
    disparar,
    escreverPO,
    escreverPlano,
    escreverCiclo,
    // A CASCATA DO CICLO (05/11/2026). Apagar um PO leva o produto gerado — e só o dele.
    apagarCiclo,
    lerDados,
    lancamentoSeguro,
    consolidarLancamentos,
    geracao,
    indice,
    fuso,
    // A ESCOLA DO DOCUMENTO É A DO WORKER — ver o bloco em `rotas.js`. Chega por parâmetro
    // porque esta função monta o roteador e não vê o `env`; quem o vê é a ponte, abaixo.
    escolaDoWorker,
    // A CURADORIA — o recorte dos sujeitos por turma (20/10/2026). Chega do mesmo jeito, e
    // FALTAVA AQUI: a ponte de cima já a passava, e esta montagem deitava-a fora. O efeito era o
    // pior possível — a rota respondia «turma X» e a lista vinha vazia, porque sem leitura de
    // curadoria a regra conclui, correctamente, que ninguém está atribuído.
    lerCuradorias,
    // AS TURMAS DO CADASTRO (27/10/2026). O plano de ensino preenchido mostra, no contexto, a
    // frequência, a duração, o calendário e o número de aulas — que não são respostas do
    // envelope, são o cadastro da turma. Sem esta leitura o documento declará-los-ia em lacuna
    // sobre um dado que a escola declarou.
    lerTurmas,
    lerLinhasDeBase,
    // O CADASTRO DAS ALUNAS (18/11/2026) — é dele que sai o `id` da pessoa que a anamnese passa a
    // declarar no contexto. Ver `lerAlunasDoEnv`.
    lerAlunas,
  });
  return (request) => roteador.responder(request);
}

/**
 * AS CURADORIAS DA ESCOLA, lidas do KV — a fonte de «quem está em qual turma» (20/10/2026).
 * Ausente o binding, devolve lista vazia: quem chama trata a ausência como «sem atribuição»,
 * que é o lado seguro. A leitura tolera texto inválido do mesmo jeito que o `bastidores.js`.
 */
function lerCuradoriasDoEnv(env) {
  return async (escola) => {
    const kv = env && env.PADD_KV;
    const slug = String(escola || (env && env.ESCOLA_SLUG) || '').trim();
    if (!kv || !slug) return [];
    try {
      const bruto = await kv.get('bastidores/' + slug + '/curadorias');
      const lista = bruto ? JSON.parse(bruto) : [];
      return Array.isArray(lista) ? lista : [];
    } catch (erro) {
      return [];
    }
  };
}

/**
 * OS REGISTOS DAS ALUNAS DA ESCOLA, lidos do KV — a mesma chave que os Bastidores escrevem.
 *
 * PORQUE A PORTA PRECISA DELES (18/11/2026). O envelope da anamnese nasce na porta, e a anamnese
 * é de uma PESSOA. O contexto do acto só trazia o apelido, e o apelido deixou de identificar uma
 * pessoa no dia em que a primeira «Aluna A» saiu e outra entrou. O `id` do cadastro é o que
 * distingue as duas, e é ele que a gravação passa a escrever no envelope.
 *
 * A LEITURA DEVOLVE A LISTA CRUA, e quem resolve o apelido é a rota — a mesma regra que
 * `lerCuradorias` segue. Ausente o binding, devolve `[]`: a rota então não escreve id nenhum, e o
 * envelope cai na derivação do apelido, que é o comportamento de antes desta correcção. Degradar
 * para o que havia é o lado seguro — recusar a gravação por falta de leitura seria transformar
 * uma limitação de bancada numa proibição de trabalhar.
 */
function lerAlunasDoEnv(env) {
  return async (escola) => {
    const kv = env && env.PADD_KV;
    const slug = String(escola || (env && env.ESCOLA_SLUG) || '').trim();
    if (!kv || !slug) return [];
    try {
      const bruto = await kv.get('bastidores/' + slug + '/alunas');
      const lista = bruto ? JSON.parse(bruto) : [];
      return Array.isArray(lista) ? lista : [];
    } catch (erro) {
      return [];
    }
  };
}

/**
 * O leitor dos dados cifrados do pacote. `null` sem a chave (`SENHA_CRIPTO`) — e aí a rota
 * declara a indisponibilidade em vez de falhar de um jeito obscuro. A chave NUNCA sai daqui:
 * quem pede recebe o TEXTO EM CLARO, sob autenticação.
 */
function senhaDaEscola(env) {
  /* A MESMA ESCOLHA DE KV DO `senhaDoProfessor` — o binding cru quando existe. A conferência lê
   * por `get`, e o adaptador não o tem; ver `caixaDeLeitura` em `bastidores.js`. */
  return (senha) => senhaDaEscolaOk(
    env,
    (env && env.PADD_KV) || criarCloudflare(env),
    (env && env.ESCOLA_SLUG) || '',
    senha,
  );
}

/**
 * A SENHA DO LANÇAMENTO É A DO **PROFESSOR** (03/12/2026) — e a da direção deixa de abrir a aula.
 *
 * Palavras dela: «Tem que ser sempre a senha do professor em todos os formulários, porque é ele que
 * lança, não é a escola.» O lançamento é o registo de quem deu a aula; aceitar a senha da direção
 * apagava a autoria no único sítio onde ela é exercida.
 *
 * A CONFERÊNCIA NOVA É MAIS ESTREITA, E ELA PODE NÃO SABER (`null`): uma escola sem registo de
 * professor e sem `SENHA_PROFESSOR` no Worker não tem como responder a esta pergunta, e aí vale a
 * conferência antiga — «não sei» não fecha a porta a quem já entrava. É a mesma cautela que o
 * `sem vigenteDe` usa no núcleo.
 *
 * AS DUAS ROTAS DO LANÇAMENTO USAM ESTA (a leitura de `/api/dados` e a escrita de `/api/receber`),
 * e é de propósito: o campo da senha é um só na página, e ele abre o ciclo e autoriza a gravar. Duas
 * conferências diferentes para o mesmo campo seriam uma página a pedir uma senha que uma das rotas
 * recusa.
 */
function senhaDoProfessor(env) {
  return async (senha) => {
    /* O KV CRU, e não o adaptador — as conferências desta família leem por `get` (o adaptador tem
     * `ler`/`guardar`). Custou uma medição ao vivo: com o adaptador, o registo da escola era
     * invisível e a senha do professor da `breu` era recusada no lançamento. `caixaDeLeitura`
     * aceita as duas formas, e esta linha escolhe a que já é a dos vizinhos (`lerCuradorias`,
     * `lerAlunas`, `lerTurmas`). */
    const kv = (env && env.PADD_KV) || criarCloudflare(env);
    const escola = (env && env.ESCOLA_SLUG) || '';
    const veredicto = await senhaDoProfessorDaEscolaOk(env, kv, escola, senha);
    if (veredicto === null) return senhaDaEscolaOk(env, kv, escola, senha);
    return veredicto;
  };
}

/**
 * O ARMAZENAMENTO DA ESCOLA — e a fronteira da fase 3 (20/10/2026).
 *
 * A família `envelope/` (as anamneses, os planos de ensino, os PO) vai para o ACERVO, no
 * repositório. Todo o resto — o cofre cifrado do lançamento, os cadastros dos Bastidores, o
 * cartão da geração, o registo de chaves — fica no KV, que continua a ser o sítio certo para
 * estado pequeno e efémero.
 *
 * POR QUE AQUI, E NÃO NO `porta.js`: a escolha de onde o dado vive é da PONTE (o Worker sabe
 * que tem um token e um slug); o núcleo só conhece o contrato. Assim o `porta.js` — a
 * derivação, o índice, os estados, os vínculos — não muda uma linha para atravessar a
 * mudança.
 *
 * O ACERVO É CRIADO POR PEDIDO (esta função é chamada dentro do `fetch`), e é isso que lhe dá
 * o cache: as três rotas que consultam o índice numa só página pagam UMA ida ao GitHub. O KV
 * entra como `legado` — só para LEITURA, e só do que ainda não migrou.
 */
function criarArmazenamento(env, fetchImpl) {
  const kv = criarCloudflare(env);
  const lancamentos = criarAcervoDeLancamentos({
    token: (env && env.GITHUB_TOKEN) || null,
    dono: DONO_PADRAO,
    repo: REPO_PADRAO,
    ref: REF_PADRAO,
    fetchImpl,
    // A `SENHA_CRIPTO` mantém a CÓPIA do pacote em dia com a fonte — é ela que o gerador
    // copia, e a fonte em claro é a que `ler_lancadas()` lê. Ver `acervo-lancamentos.js`.
    senhaCripto: (env && env.SENHA_CRIPTO) || null,
  });
  return acervo.combinar(acervo.doAmbiente(env, { legado: kv, fetchImpl }), kv, {
    'lancamento/': lancamentos,
  });
}

function criarLeitor(env) {
  /* O `-dados.json` NÃO LEVA O PREFIXO DA ESCOLA, E O CAMINHO QUE CHEGA JÁ O TEM (11/12/2026).
   *
   * `prefixoDaRaizDoPacote` devolve `breu/` no shard, e era concatenado a um caminho que a PÁGINA
   * compôs a partir do endereço dela (`caminhoNoSite` = o caminho do site sem a barra inicial).
   * Como a página vive DENTRO da escola (`/breu/<turma>/lancamento`), esse caminho já começa por
   * `breu/` — e a soma dava `breu/breu/<turma>/…-dados.json`. Medido no ar: o ficheiro está
   * publicado em `/breu/<turma>/…`, responde 200 a quem o pede pelo caminho certo, e o leitor
   * respondia «o pacote não tem …» — com a senha já aceita e o caminho já validado.
   *
   * A regra é a mesma do `lancamento.html`, e é o que se aprendeu daquela vez: um caminho que já
   * vem do SÍTIO não se prefixa outra vez. O prefixo serve a quem pergunta por um caminho relativo
   * à RAIZ do pacote — e aqui quem pergunta é a página, que sabe o seu.
   *
   * A assinatura perdeu o `prefixo`: um parâmetro que ninguém deve usar é um convite a usá-lo. */
  return criarLeitorDeDados({
    senhaCripto: (env && env.SENHA_CRIPTO) || null,
    lerAsset: (caminho) => servirEstatico(env, caminho, ''),
    senhaOk: senhaDoProfessor(env),
  });
}

/**
 * O LANÇAMENTO DA AULA (`/api/receber`): a MESMA conferência de senha da leitura — a da escola,
 * não a por-professor — e a cifra no repouso, com a chave do Worker. `cifrar: null` quando a
 * escola não tem `SENHA_CRIPTO` (as legadas): a rota então grava em claro, e a RESPOSTA diz isso
 * (`cifrado: false`), em vez de deixar o dado desprotegido em silêncio.
 */
function criarLancamento(env) {
  /* A CIFRA SAIU DAQUI, E A RAZÃO É O DESTINO (06/11/2026).
   *
   * Enquanto o lançamento ia para o KV, ele ia CIFRADO — e estava certo: era um cofre de
   * escrita, lido por ninguém, e o dado de aluna não podia ficar em claro ali.
   *
   * Agora o destino é a FONTE, `professores/<prof>/ciclos/ciclo-NN-<variante>-dados.json`, o
   * mesmo arquivo que o «Guardar» do PO escreve e que sempre esteve em CLARO no repositório. E
   * ele TEM de estar em claro: `ler_lancadas()` do `gerar-ciclo.sh` lê `aulas` do ficheiro para
   * derivar o estado da aula, e um `_cifrado` não tem `aulas` — a aula lançada seria declarada
   * «não dada» pelo índice, que é exactamente o defeito que este trabalho veio corrigir. Quem
   * cifra é a GERAÇÃO, ao montar a cópia pública (`cifrar-envelope.js`): a fonte em claro, o
   * pacote publicado cifrado. É a mesma divisão do `-dados.json` desde o princípio. */
  /* A COTA DAS AULAS DA CONSULTORIA (25/11/2026) — a verificação antes, o registo depois.
   *
   * As duas vivem aqui porque é aqui que o KV existe. O núcleo do lançamento (`lancamento.js`) só
   * sabe perguntar e registar; quem responde é esta ponte, com o catálogo e o registo comercial.
   *
   * O QUE CONTA COMO «AULA NOVA»: uma chave `professor/variante/numero` que ainda não está no
   * livro. É o que faz a regra ser «não se renova»: relançar a mesma aula (o ajuste) não gasta uma
   * segunda vaga, e apagar o ciclo não devolve a que já foi gasta — o livro não se lê do disco. */
  const livroDaEscola = async (slug) => {
    const kv = env && env.PADD_KV;
    if (!kv || typeof kv.get !== 'function') return null;
    try {
      const bruto = await kv.get('bastidores/' + slug + '/comercial');
      const registo = bruto ? JSON.parse(bruto) : null;
      return { kv, registo: registo || null };
    } catch (erro) {
      return null;
    }
  };
  const chavesNovas = ({ dados, professor, variante, livro }) => {
    const aulas = (dados && dados.aulas) || {};
    const novas = [];
    for (const numero of Object.keys(aulas)) {
      const chave = cotasDoNucleo.chaveDaAulaNoLivro({ professor, variante, numero });
      if (chave && !Object.prototype.hasOwnProperty.call(livro.aulas, chave)) {
        novas.push({ chave, numero, data: String((aulas[numero] && aulas[numero].data) || '') });
      }
    }
    return novas;
  };
  const cota = async ({ dados, professor, escola: escolaDoPedido, variante }) => {
    const slug = String(escolaDoPedido || (env && env.ESCOLA_SLUG) || '').trim();
    const lido = await livroDaEscola(slug);
    /* SEM KV NÃO SE TRAVA — e diz-se. É a bancada de desenvolvimento, onde não há registo
     * comercial; inventar um teto sobre um estado que não existe seria pior do que não travar. */
    if (!lido || !lido.registo) return { ok: true, motivo: 'sem registo comercial' };
    const contrato = lido.registo;
    const livro = cotasDoNucleo.lerLivroDeAulas(contrato.aulasDaConsultoria);
    const novas = chavesNovas({ dados, professor, variante, livro });
    if (!novas.length) return { ok: true, novas: 0 };
    /* A CONTA É «DEPOIS DE ENTRAR, CABE?», e não «cabe mais uma?» — porque um lançamento pode
     * trazer MAIS DO QUE UMA aula (o ajuste de um dia, ou o resumo de um período), e recusar ao
     * segundo seria gravar metade do que a pessoa pediu. */
    const jaGastas = cotasDoNucleo.aulasNoLivro(livro);
    const limites = cotasDoNucleo.limitesDoRegime(contrato);
    if (!limites) return { ok: true, novas: novas.length, motivo: 'sem teto neste regime' };
    const limite = limites.aulas;
    if (jaGastas + novas.length > limite) {
      return {
        ok: false, cota: true, dimensao: 'aulas',
        erro: cotasDoNucleo.fraseDaRecusa({ dimensao: 'aulas', limite, usados: limite }),
      };
    }
    return { ok: true, novas: novas.length };
  };
  const registar = async ({ dados, professor, escola: escolaDoPedido, variante }) => {
    const slug = String(escolaDoPedido || (env && env.ESCOLA_SLUG) || '').trim();
    const lido = await livroDaEscola(slug);
    if (!lido || !lido.registo) return { ok: false, motivo: 'sem registo comercial' };
    let livro = cotasDoNucleo.lerLivroDeAulas(lido.registo.aulasDaConsultoria);
    const novas = chavesNovas({ dados, professor, variante, livro: livro });
    if (!novas.length) return { ok: true, novas: 0 };
    const quando = new Date().toISOString();
    for (const n of novas) livro = cotasDoNucleo.registarNoLivro(livro, {
      professor, variante, numero: n.numero,
    }, n.data || quando);
    try {
      await lido.kv.put('bastidores/' + slug + '/comercial', JSON.stringify(Object.assign(
        {}, lido.registo, { aulasDaConsultoria: livro },
      )));
      return { ok: true, novas: novas.length, total: cotasDoNucleo.aulasNoLivro(livro) };
    } catch (erro) {
      return { ok: false, erro: (erro && erro.message) || String(erro) };
    }
  };

  return { autorizar: senhaDoProfessor(env), cota, registar };
}

/** Os passos de geração, a partir do token (null = não existe). */
/**
 * AS TURMAS DO CADASTRO DA ESCOLA, lidas do KV (19/10/2026; única desde 27/10/2026).
 *
 * A chave é a mesma do `bastidores.js` — `bastidores/<escola>/turmas` —, e a tolerância é a
 * mesma da curadoria: sem o binding, ou com texto inválido, devolve lista vazia, e quem chama
 * declara a lacuna em vez de inventar a turma. Duas leituras da mesma chave seriam duas
 * respostas à espera de divergir.
 */
function lerTurmasDoEnv(env) {
  return async (escola) => {
    const kv = env && env.PADD_KV;
    const slug = String(escola || (env && env.ESCOLA_SLUG) || '').trim();
    if (!kv || !slug) return [];
    try {
      const bruto = await kv.get('bastidores/' + slug + '/turmas');
      const lista = bruto ? JSON.parse(bruto) : [];
      return Array.isArray(lista) ? lista : [];
    } catch (erro) {
      return [];
    }
  };
}

/**
 * OS VÍNCULOS DA ESCOLA — o par (aluna × modalidade) que a direção declarou (11/12/2026).
 *
 * Existe pelo mesmo motivo do `lerTurmasDoEnv`, e pela mesma chave do `bastidores.js`
 * (`bastidores/<escola>/matriculas`): a anamnese de uma pessoa COM UM SÓ vínculo não precisa de
 * perguntar a modalidade ao endereço — o vínculo diz. Duas leituras da mesma chave divergiriam no
 * dia em que uma delas mudasse.
 *
 * A leitura tolerante devolve `[]`: uma lista estragada não impede gravar uma anamnese, e o
 * contexto fica como veio — «não se sabe» continua a ser a verdade, e não um erro.
 */
function lerMatriculasDoEnv(env) {
  return async (escola) => {
    const kv = env && env.PADD_KV;
    const slug = String(escola || (env && env.ESCOLA_SLUG) || '').trim();
    if (!kv || !slug) return [];
    try {
      const bruto = await kv.get('bastidores/' + slug + '/matriculas');
      const lista = bruto ? JSON.parse(bruto) : [];
      return Array.isArray(lista) ? lista : [];
    } catch (erro) {
      return [];
    }
  };
}

/**
 * AS LINHAS DE BASE DA ESCOLA — para a porta do professor (05/11/2026).
 *
 * A MESMA CHAVE QUE A PRODUÇÃO ESCREVE (`bastidores/<escola>/linhas-de-base`), lida pela mesma
 * forma que as turmas: uma segunda leitura da mesma chave divergiria no dia em que uma das duas
 * mudasse, e o sintoma seria a tela do plano a oferecer uma linha de base que a Produção já não
 * tem — sem falhar.
 *
 * Devolve a lista inteira, com os campos e a leitura que a Produção gravou. O recorte por
 * professor é do CLIENTE, e de propósito: a decisão dela é que «quem assume lê o que estava
 * antes» — esconder no servidor o que a regra manda mostrar seria decidir por ela.
 */
function lerLinhasDeBaseDoEnv(env) {
  const repo = require('./linhas-de-base-repo.js');
  return async (escola) => {
    const kv = env && env.PADD_KV;
    const slug = String(escola || (env && env.ESCOLA_SLUG) || '').trim();
    if (!kv || !slug) return [];
    /* O ACTO VEM DO REPOSITÓRIO (05/11/2026) — a MESMA fonte que a Produção usa, e não uma
     * segunda leitura da chave do KV. Aqui é mais do que disciplina: é esta lista que resolve o
     * `linha-de-base-alvo` de um plano e o elenco que o PO observa, e um dado que só existe no KV
     * de uma escola não é alcançável pela geração nem por um índice (as duas correm fora do
     * Worker). O KV fica como reserva para o registo antigo, que migra na primeira vez que for
     * concluído outra vez. */
    let doRepo = [];
    try {
      doRepo = await repo.doAmbiente(env, slug).vigentes();
    } catch (erro) {
      doRepo = [];
    }
    let doKv = [];
    try {
      const bruto = await kv.get('bastidores/' + slug + '/linhas-de-base');
      const lista = bruto ? JSON.parse(bruto) : [];
      doKv = Array.isArray(lista) ? lista.filter((l) => l && l.id && Array.isArray(l.campos)) : [];
    } catch (erro) {
      doKv = [];
    }
    const porId = new Map();
    for (const l of doRepo) porId.set(l.id, l);
    /* SÓ OS ACTOS DO KV ENTRAM POR BAIXO: um rascunho não declara elenco nem resolve um plano.
     *
     * O QUE CONTA COMO ACTO MUDOU A 07/11/2026, e a mudança é a correcção de um defeito medido.
     * A condição era `l.turma` — a marca do regime em que o passo 5 «enviava» o elenco para uma
     * sala. Com a nomenclatura nova, quem declara a sala é a TURMA e o elenco nunca ganha
     * `turma`: um elenco concluído continuava a ser reconhecido por `carimbo` (o acto escrito no
     * repositório) e, sem repositório, por `concluida_em`. Sem esta linha, TODOS os elencos
     * criados desde 07/11 ficavam invisíveis para a porta — o PO, o plano, a aula e a geração —,
     * e a aluna que entrasse depois não chegava a documento nenhum.
     *
     * `turma` FICA: um registo antigo do KV que a tem é um acto do regime anterior, e continua a
     * ler-se (P-03). O que sai de fora é o rascunho a meio dos passos — que é `campos` sem
     * `carimbo` e sem `concluida_em`, e não declara elenco nenhum. */
    /* E O ELENCO QUE UMA TURMA ESCOLHEU É UM FACTO (07/11/2026) — mesmo que o acto ainda não
     * tenha sido reescrito. Os elencos criados entre a saída do passo 5 e esta correcção ficaram
     * no KV sem `carimbo` e sem `concluida_em`; deixá-los de fora obrigaria cada escola a abrir o
     * elenco e concluí-lo outra vez para o corpo voltar à cadeia. A Turma já o declarou — e uma
     * declaração da Turma é o que o resto do sistema trata como facto. A leitura é uma só chave
     * do KV, e é a mesma que a Produção já lê em cada pedido. */
    let escolhidos = new Set();
    try {
      const curs = await lerCuradoriasDoEnv(env)(slug);
      escolhidos = new Set((Array.isArray(curs) ? curs : [])
        .filter((c) => c && !c.substituidaPor && c.linhaDeBase)
        .map((c) => String(c.linhaDeBase)));
    } catch (erro) { escolhidos = new Set(); }
    const concluida = (l) => Boolean(l.carimbo || l.concluida_em || l.turma)
      || escolhidos.has(String(l.id));
    for (const l of doKv) if (!porId.has(l.id) && concluida(l)) porId.set(l.id, l);
    return [...porId.values()];
  };
}

function passosDeGeracao(env, fetchImpl) {
  const token = (env && env.GITHUB_TOKEN) || null;
  /* O ORÇAMENTO DE SUBPEDIDOS É UM SÓ POR PEDIDO (08/11/2026). Todos os escritores recebem o
   * MESMO `fetch` contado — o `escreverPO`, o `escreverPlano` e o `escreverCiclo` gastam do mesmo
   * teto, e é isso que permite ao último perguntar o que sobra antes de começar. Um contador por
   * módulo era a leitura que faltava: cada um julgava-se dentro do limite enquanto o conjunto já
   * o tinha passado. */
  const disparar = criarDisparador({
    token, ...doGitHub(env), workflow: 'gerar-ciclo.yml',
    /* A COTA DE CICLOS TAMBÉM NESTA PONTE (25/11/2026). Esta é a ponte da CADEIA, e o que ela faz
     * quase sempre é REGERAR um pacote que já existe — e regerar não consome vaga. A pergunta é
     * portanto «esta variante já está publicada?», e é a mesma das outras pontes: a regra é uma, e
     * vive em `cotas.js`.
     *
     * O `prefixoDaArvore` é o mesmo que o índice das aulas usa: no shard o pacote vive debaixo do
     * prefixo da escola, e um caminho sem ele responde 404 — e um 404 lido como «não existe» faria
     * um ciclo que existe contar como novo. */
    cota: async (ctx) => {
      const escolaDoCtx = String((ctx && ctx.escola) || (env && env.ESCOLA_SLUG) || '').trim();
      const variante = String((ctx && ctx.variante) || '').trim();
      const lido = await cotaDeCiclos({ env, escola: escolaDoCtx, variante });
      return lido;
    },
  });
  const escreverPO = criarEscritorDePO({ token, ...doGitHub(env), ref: 'main', derivarPO, fetchImpl });
  const escreverPlano = criarEscritorDePlano({
    token,
    ...doGitHub(env),
    ref: 'main',
    fetchImpl,
    // O CADASTRO DA TURMA — sem ele o manifesto da variante não pode ser derivado
    // (19/10/2026). Lê-se pela MESMA função que a rota do plano preenchido usa: uma segunda
    // leitura da mesma chave divergiria no dia em que uma das duas mudasse, e o sintoma seria
    // uma turma que a Produção mostra e o documento não vê.
    lerTurmas: lerTurmasDoEnv(env),
    lerLinhasDeBase: lerLinhasDeBaseDoEnv(env),
    /* A CURADORIA, PARA A FAIXA (25/11/2026) — é ela que declara qual das aulas da sala é esta, e
     * sem ela o `.conf` leria o ritmo da faixa 1 para uma Turma que ocupa a faixa 2. */
    lerCuradorias: async (escola) => {
      const kv = env && env.PADD_KV;
      const slug = String(escola || (env && env.ESCOLA_SLUG) || '').trim();
      if (!kv || !slug) return [];
      try {
        const bruto = await kv.get('bastidores/' + slug + '/curadorias');
        const lista = bruto ? JSON.parse(bruto) : [];
        return Array.isArray(lista) ? lista : [];
      } catch (erro) { return []; }
    },
  });
  const escreverCiclo = criarEscritorDeCiclo({
    token,
    ...doGitHub(env),
    ref: 'main',
    senhaCripto: (env && env.SENHA_CRIPTO) || null,
    fetchImpl,
  });
  // O ESTADO DA GERAÇÃO vive no KV da escola, ao lado do cadastro de turmas — e é o
  // mesmo `PADD_KV`, porque é o mesmo armazenamento da mesma escola. Sem o binding, o
  // serviço volta inerte e a rota responde «indisponível»: melhor que inventar estado.
  const geracao = criarGeracao({
    kv: (env && env.PADD_KV) || null,
    escola: (env && env.ESCOLA_SLUG) || '',
    token,
    ...doGitHub(env),
  });
  /* A CASCATA DO CICLO — a MESMA rotina da Produção, em modo «só o produto» (05/11/2026).
   *
   * A pesquisadora: «quando eu apagar o plano de observação, ele tem que levar consigo os ciclos do
   * menu com tudo que está dentro dele… as aulas, o lançar aula, o captura para impressão da aula e
   * o PDF da aula.» A rotina já existia e já fazia isso, com a guarda do último ciclo; o que
   * faltava era estar ligada ao gesto da listagem.
   *
   * `soOProduto` porque os ENVELOPES saem pelo acervo (`porta.apagarEnvelope`), que é quem mantém o
   * `.indice.json`. Duas cópias da mesma escrita divergiriam.
   *
   * Sem token não há cascata — e não há promessa: a rota diz que o ciclo não foi apagado, e o
   * envelope sai na mesma. */
  const apagarCiclo = token
    ? ({ escola, professor, ciclo, variante }) => repoEscola.apagarCicloDoRepo({
      token, ...doGitHub(env), ref: 'main',
      escola, professor, variante, ciclo, soOProduto: true,
    })
    : null;
  return { disparar, escreverPO, escreverPlano, escreverCiclo, apagarCiclo, geracao };
}

/**
 * O freio da escola: só `"nao"` DESLIGA a escola — qualquer caminho devolve a
 * página «Escola desabilitada». A ausência da flag (o Worker raiz `danca`, que
 * não é escola) NÃO desliga. É o mesmo freio de `producao.js`, vivido aqui na
 * ponte AGNÓSTICA (o `diaghilev-ia-stub` serve `cloudflare.js` direto, sem passar
 * pela ponte de produção). A flag é uma `vars` do wrangler (não segredo).
 */
function freioDaEscola(env) {
  if (env && env.ESCOLA_HABILITADA !== 'nao') return null;
  return respostaEstado('Escola desabilitada',
    '<p>Esta escola está desabilitada para resolver problemas diversos.</p>', 503);
}

/**
 * O `fetch` DA REDE — e não o DESTE módulo (08/11/2026).
 *
 * O DEFEITO, medido em produção. Esta ponte exporta o entrypoint como `fetch`, e por isso dentro
 * deste arquivo o nome `fetch` é o ENTRYPOINT, não o `fetch` da plataforma. Quando o orçamento de
 * subpedidos passou a embrulhar `fetch` (`contarSubpedidos(fetch, …)`), embrulhou o entrypoint: cada
 * leitura do acervo virava uma CHAMADA RECURSIVA a esta própria função, com uma `Request` que era
 * uma string e um `env` que era o `init` do `fetch`. A recursão não lia o GitHub — devolvia o 500 do
 * bootstrap («conteúdo ou esquema ausentes no ASSETS»), e o acervo o reportava como
 * `acervo: leitura de envelope/.indice.json: HTTP 500`.
 *
 * O SINTOMA, na tela da pesquisadora: a anamnese da escola nova não gravava, «não há acesso ao
 * envelope», e as listas respondiam 503. Nada tinha a ver com escola, token ou permissão — o
 * Worker não estava a falar com o GitHub de sítio nenhum.
 *
 * A REGRA: quem precisa da REDE pede-a a `globalThis`, explicitamente. Um nome só para duas coisas
 * (o entrypoint e a rede) é a armadilha; este alias é o que a desarma.
 */
const buscarNaRede = (url, init) => {
  const rede = typeof globalThis !== 'undefined' ? globalThis.fetch : null;
  if (typeof rede !== 'function') {
    throw new Error('ponte: não há `fetch` de rede neste runtime — o orçamento de subpedidos '
      + 'não pode contar o que não acontece');
  }
  // Chamado COMO MÉTODO de `globalThis`: o receptor é o que faz `fetch` ser o da plataforma.
  return globalThis.fetch(url, init);
};

async function fetch(request, env, opcoes) {
  const prefixo = (opcoes && opcoes.prefixo) || '';

  // 0. O freio da escola, ANTES do bootstrap — não há conteúdo, esquema nem rota
  //    quando a escola está desligada. Vale para o diaghilev-ia-stub (que usa esta
  //    ponte diretamente); a produção já freia em producao.js antes de chegar aqui.
  const freio = freioDaEscola(env);
  if (freio) return freio;

  // O bootstrap: o conteúdo, o esquema, o PO e o prompt vêm do ASSETS (estático)
  // sob o PREFIXO da porta; a identidade (o CSS) é a MESMA do pacote, na RAIZ —
  // `assets/style.css` — para a porta nunca envelhecer uma cópia própria quando a
  // fonte `tools/templates/ciclo.css` muda. Se faltarem, o roteador devolve erro
  // de forma declarada.
  const [conteudoTexto, esquemaTexto, poTexto, planoTexto, prompt, identidade] = await Promise.all([
    carregarEstatico(env, 'conteudo/anamnese.json', prefixo),
    carregarEstatico(env, 'envelope/elicitacao-schema.json', prefixo),
    carregarEstatico(env, 'po/conteudo/po.json', prefixo),
    carregarEstatico(env, 'plano/conteudo/plano.json', prefixo),
    carregarEstatico(env, 'prompts/elicitar-ciclo.md', prefixo),
    carregarEstatico(env, 'assets/style.css', ''),
  ]);

  /* O ORÇAMENTO DESTE PEDIDO — um contador, um teto, todos os escritores (08/11/2026).
   *
   * O teto vem da `vars` `SUBPEDIDOS` quando ela existe (uma conta paga levanta-o sem se tocar no
   * código); sem ela vale o do plano gratuito, 50. É conservador de propósito: por baixo, o
   * «Guardar» recusa e diz porquê; por cima, ele morre a meio — e foi assim que o `-po.md` de
   * 08/11/2026 ficou gravado com as fontes do ciclo por gravar. */
  const subpedidos = contarSubpedidos(buscarNaRede, (env && env.SUBPEDIDOS) || LIMITE_PADRAO);
  const { disparar, escreverPO, escreverPlano, escreverCiclo, apagarCiclo, geracao } = passosDeGeracao(env, subpedidos);
  /* O LEITOR NÃO RECEBE PREFIXO — E ISSO FOI APRENDIDO DUAS VEZES (26/11/2026, 11/12/2026).
   *
   * O CAMINHO QUE CHEGA JÁ É O DO SÍTIO. Quem o compõe é a página, com `caminhoNoSite`: ela pega
   * no nome que o índice declara, resolve-o contra o próprio endereço e tira a barra inicial. No
   * shard a página vive em `/breu/<turma>/lancamento`, e portanto o caminho já chega como
   * `breu/<turma>/…-dados.json`.
   *
   * ACRESCENTAR-LHE O PREFIXO DA ESCOLA DAVA `breu/breu/<turma>/…` — medido no ar a 11/12/2026,
   * com a senha aceita e o caminho validado: o leitor respondia «o pacote não tem …» sobre um
   * ficheiro que responde 200 a quem o pede pelo caminho certo.
   *
   * E É A MESMA FORMA DO ERRO DA TARDE, no outro lado do fio: o `lancamento.html` também foi
   * «corrigido» a prefixar um caminho que já vinha prefixado, e deu `/breu/breu/api/…`. A regra,
   * uma só: **um caminho que vem do sítio não se prefixa outra vez**. Quem precisa de prefixo é
   * quem pergunta por um caminho relativo à RAIZ do pacote — e o leitor do `-dados.json` não é
   * esse caso, porque quem lhe pergunta é a página, que sabe onde está.
   *
   * (O 26/11 tinha corrigido o CONTRÁRIO — o leitor procurava no sítio em vez do pacote. O que
   * mudou desde então não foi a regra: foi a PÁGINA passar a mandar o caminho do sítio inteiro. Um
   * prefixo que servia a um caminho relativo passou a dobrar um caminho absoluto.) */
  const lerDados = criarLeitor(env);
  const lancamentoSeguro = criarLancamento(env);
  /* A CONSOLIDAÇÃO DO QUE FICOU NO KV (06/11/2026) — o acto que resgata os lançamentos gravados
   * antes de a família `lancamento/` existir. Lê o armazenamento antigo (o KV), decifra com a
   * `SENHA_CRIPTO` e grava na fonte. Ver `acervo-lancamentos.js`. */
  const consolidarLancamentos = async (opcoes) => {
    const resultado = await consolidarDoKv(Object.assign({
      armazenamento: acervo.doAmbiente(env, { legado: criarCloudflare(env) }),
      acervo: criarAcervoDeLancamentos({
        token: (env && env.GITHUB_TOKEN) || null,
        // O resgate também tem de deixar a cópia do pacote em dia: é ela que a geração copia.
        senhaCripto: (env && env.SENHA_CRIPTO) || null,
      }),
      senhaCripto: (env && env.SENHA_CRIPTO) || null,
      escola: (env && env.ESCOLA_SLUG) || '',
      Cifra,
    }, opcoes || {}));
    /* O ACTO TERMINA NA GERAÇÃO (06/11/2026). Gravar a fonte é metade: o site serve o PACOTE, e
     * o pacote muda quando a geração corre. Sem este passo, o resgate gravaria o dado certo e o
     * professor continuaria a ver a aula por lançar — o defeito a repetir-se no próprio remédio.
     * Dispara-se uma vez por variante que MUDOU (o `semMudanca` evita re-dispatch numa repetição
     * do acto), e a falha do disparo não desfaz o resgate — ela vem na resposta. */
    const mudaram = ((resultado && resultado.consolidados) || []).filter((c) => !c.semMudanca && c.variante);
    if (mudaram.length && typeof disparar === 'function') {
      const alvos = [];
      for (const c of mudaram) {
        const chave = c.professor + '/' + c.ciclo + '/' + c.variante;
        if (!alvos.some((a) => a.chave === chave)) {
          alvos.push({ chave, professor: c.professor, ciclo: c.ciclo, variante: c.variante });
        }
      }
      resultado.disparos = [];
      for (const a of alvos) {
        try {
          resultado.disparos.push(await disparar({
            professor: a.professor,
            ciclo: a.ciclo,
            escola: (env && env.ESCOLA_SLUG) || '',
            variante: a.variante,
          }));
        } catch (erro) {
          resultado.disparos.push({ ok: false, erro: erro.message });
        }
      }
    }
    return resultado;
  };
  const responder = montarPorta({
    armazenamento: criarArmazenamento(env, subpedidos),
    conteudoTexto,
    esquemaTexto,
    poTexto,
    planoTexto,
    prompt,
    identidade,
    servirEstatico: (caminho) => servirEstatico(env, caminho, prefixo),
    disparar,
    escreverPO,
    escreverPlano,
    escreverCiclo,
    apagarCiclo,
    lerDados,
    lancamentoSeguro,
    // O RESGATE DO QUE FICOU NO KV (06/11/2026). Estava construído e NÃO ligado à porta — a rota
    // respondia «a consolidação não está disponível neste ambiente», que é o mesmo que não
    // existir. A prova que o apanhou é a do `montarPorta`, não a da família: a família prova a
    // gravação; esta linha é a que faz o acto chegar ao Worker.
    consolidarLancamentos,
    geracao,
    fuso: (env && env.FUSO) || FUSO_PADRAO,
    // A MESMA var que `escolaDe` já usava; o que faltava era aplicá-la ao contexto das rotas.
    escolaDoWorker: (env && env.ESCOLA_SLUG) || '',
    // A CURADORIA — o recorte de quem a professora observa em cada turma (20/10/2026). A rota
    // `/api/anamneses` precisa dela para não oferecer, no PO de uma turma, as alunas das outras.
    // Mesma chave do `bastidores.js` (`bastidores/<escola>/curadorias`): uma segunda chave para
    // a mesma lista divergiria no dia em que uma das duas mudasse, e o sintoma seria uma aluna
    // que a Produção atribui e o PO não mostra — ou o contrário, que é o vazamento de hoje.
    lerCuradorias: lerCuradoriasDoEnv(env),
    lerTurmas: lerTurmasDoEnv(env),
    lerLinhasDeBase: lerLinhasDeBaseDoEnv(env),
    /* OS VÍNCULOS (11/12/2026) — a modalidade da anamnese vem daqui quando o endereço não a traz.
     * Sem esta linha, o `comAModalidadeDoVinculo` degradava sempre em produção, e o defeito que
     * ela viu (a Mari com a anamnese feita e a ficha a dizer «pedida») continuava a ser produzido
     * em cada anamnese aberta por um atalho sem `?modalidade=`. */
    lerMatriculas: lerMatriculasDoEnv(env),
    /* O CADASTRO DAS ALUNAS (18/11/2026) — a anamnese é de uma pessoa, e é o `id` do cadastro que
     * a distingue quando duas partilham o apelido. Mesma chave do `bastidores.js`. */
    lerAlunas: lerAlunasDoEnv(env),
    // O ÍNDICE (fase 4). O cache vive no KV da escola — é derivado, e a perda dele não perde
    // dado nenhum. `comApelido` é verdadeiro aqui porque quem serve é o Worker da ESCOLA.
    indice: criarIndice(env, { kv: criarCloudflare(env), escola: (env && env.ESCOLA_SLUG) || '' }),
  });

  return responder(request);
}

/* O ARMAZENAMENTO, exportado (24/10/2026). A listagem da anamnese, do plano de ensino e do PO
 * lê os envelopes do acervo — e tem de os ler pelo MESMO caminho que a porta: estático primeiro,
 * KV depois, e a combinação que o `acervo` monta. Uma segunda forma de ler o mesmo acervo
 * divergiria no dia em que uma das duas mudasse, e o sintoma seria uma lista a mostrar registos
 * que a porta já não encontra. */
/* O LEITOR DAS LINHAS DE BASE, exportado (07/11/2026). A porta o constrói internamente, e é ele
 * que o Plano de Observação, o plano de ensino e a geração usam — a lista que resolve o elenco de
 * uma turma. Exportá-lo permite à bancada medir AS DUAS leituras da mesma lista (esta e a da
 * Produção) contra o mesmo KV, que é a única forma de provar que elas dizem o mesmo: uma prova que
 * reconstruísse o leitor mediria a prova, não a regra. */
module.exports = { fetch, montarPorta, passosDeGeracao, carregarEstatico, servirEstatico,
  /* A CONFERÊNCIA DA SENHA DO PROFESSOR, exportada para a ÁREA DO PROFESSOR (11/12/2026). Ela já
   * existia aqui, privada, a servir o leitor do `-dados.json` e o lançamento — e é a MESMA
   * pergunta que a página do professor faz. Uma segunda composição das duas conferências (o registo
   * da escola e o `SENHA_PROFESSOR`) divergiria no dia em que uma delas mudasse, e a página do
   * professor diria «senha recusada» a quem o formulário deixa entrar. */
  senhaDoProfessor,
  criarArmazenamento, lerLinhasDeBaseDoEnv, lerAlunasDoEnv,
  /* O LEITOR DO `-dados.json`, exportado para a prova poder medir a LIGAÇÃO (qual prefixo o
   * `criarLeitor` passa ao ASSETS) e não só a regra. Um prefixo errado aqui responde «o pacote
   * não tem …» com a senha certa — invisível de fora, e medido no ar a 11/12/2026. */
  criarLeitor };

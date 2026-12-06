'use strict';

/**
 * leitura-do-monitor.js — O QUE O PAINEL LÊ DO MUNDO, E O QUE ELE GUARDA PARA NÃO RELER
 * (17/11/2026).
 *
 * PORQUE É UM MÓDULO SEPARADO do `monitoramento.js`: aquele é CONTA (puro, mede-se com fixtures);
 * este é LEITURA (fala com o GitHub, com o KV, com `Date`). Misturar os dois tornaria a conta
 * intestável — é a mesma divisão do `mensalidades.js` (conta) e do `raiz.js` (rotas).
 *
 * AS DUAS LEITURAS CARAS, e o que se faz com elas:
 *
 *   · **Os runs do GitHub.** Uma listagem por página, e cada run custa uma chamada aos jobs para
 *     se saber os minutos FACTURADOS (o GitHub arredonda cada job ao minuto, e é isso que a fatura
 *     cobra). Sem cache, abrir o painel custaria dezenas de pedidos.
 *   · **As chaves do KV de cada escola.** Um `list()` por escola, e a listagem é cota (1.000/dia no
 *     plano gratuito). O painel não pode ser o que gasta a cota que ele mede.
 *
 * A CACHE É UMA CHAVE SÓ, com um objecto: `monitor/cache`. Um valor, uma leitura, uma escrita. O
 * QUE se guarda é o RESULTADO da medição de cada run (`{id: {minutos, jobs}}`) — e não o run
 * inteiro: o que interessa é a conta, e ela não muda depois de o run acabar.
 *
 * O QUE NUNCA SE GUARDA: o resultado de um run que ainda está a correr. Ele ainda vai gastar, e
 * gravar o parcial faria o número de hoje ficar congelado no de ontem.
 */

const janelaDe = (dias) => Math.max(1, Math.round(Number(dias) || 30));

/** O instante de corte da janela, em ISO. */
function desde(dias, agora) {
  const d = agora ? new Date(agora) : new Date();
  return new Date(d.getTime() - janelaDe(dias) * 24 * 3600 * 1000).toISOString();
}

/**
 * OS RUNS DA JANELA, como o GitHub os dá.
 *
 * `per_page=100` e um tecto de páginas: um repositório com muita actividade num mês passaria das
 * 100 páginas, e aí o número fica DECLARADO como truncado em vez de aparecer completo e errado.
 * O CORTE PODE SER UM INSTANTE (`desdeIso`) E NÃO SÓ UM NÚMERO DE DIAS (17/11/2026). A cota do
 * GitHub não é uma janela móvel de 30 dias: é um CICLO MENSAL que volta a zero no dia 1. Medir 30
 * dias rolantes e comparar com um tecto mensal comparava duas coisas diferentes — e foi assim que
 * o painel mostrou 3.623 min de uma cota em que a fatura dizia 1.930.
 */
async function runsDoGithub({ token, dono, repo, dias, agora, desdeIso, fetchImpl, paginas = 5 } = {}) {
  const f = fetchImpl || fetch;
  if (!token) return { ok: false, motivo: 'sem GITHUB_TOKEN', runs: [], truncado: false };
  const corte = desdeIso ? String(desdeIso) : desde(dias, agora);
  const lista = [];
  let truncado = false;
  for (let p = 1; p <= paginas; p += 1) {
    /* O CORTE VAI NO PEDIDO, E NÃO SÓ NO FILTRO DE CÁ (25/11/2026).
     *
     * Medido no repositório: sem filtro, a paginação do mês lia **26 páginas e 2 600 execuções**
     * para usar menos de mil, em **97,8 s**. O `created=>=AAAA-MM-01` é um filtro do SERVIDOR — o
     * GitHub devolve só o que interessa —, e o mesmo mês passou a **11 páginas em 54,7 s**.
     *
     * O limite que se declara: as listagens filtradas do GitHub devolvem **até 1 000 resultados**
     * (10 páginas de 100). Num mês com mais de mil execuções a janela fica TRUNCADA, e o chamador
     * diz isso em vez de apresentar mil como se fosse o mês. É a mesma disciplina do `p === paginas`
     * abaixo: um número incompleto tem de se declarar incompleto.
     *
     * O filtro é só um atalho — o filtro de cá continua a correr, porque `created` e
     * `run_started_at` podem divergir em segundos numa execução que esperou na fila. */
    const url = 'https://api.github.com/repos/' + dono + '/' + repo + '/actions/runs'
      + '?per_page=100&page=' + p
      + '&created=' + encodeURIComponent('>=' + corte.slice(0, 10));
    let r = null;
    try {
      r = await f(url, {
        headers: {
          Authorization: 'Bearer ' + token,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'sistema-lastro',
        },
      });
    } catch (erro) {
      return { ok: false, motivo: 'não consegui falar com o GitHub', runs: lista, truncado };
    }
    if (!r || !r.ok) {
      return { ok: false, motivo: 'o GitHub respondeu ' + (r ? r.status : '?'), runs: lista, truncado };
    }
    const dados = await r.json().catch(() => null);
    const pagina = (dados && Array.isArray(dados.workflow_runs)) ? dados.workflow_runs : [];
    for (const w of pagina) {
      const quando = String(w.run_started_at || w.created_at || '');
      if (!quando || quando < corte) continue;
      const inicio = Date.parse(quando);
      const fim = Date.parse(String(w.updated_at || quando));
      lista.push({
        id: String(w.id),
        workflow: String((w.name || w.workflow_id || 'sem nome')).trim(),
        quando,
        estado: String(w.status || ''),
        conclusao: String(w.conclusion || ''),
        segundos: Number.isFinite(inicio) && Number.isFinite(fim) ? Math.max(0, Math.round((fim - inicio) / 1000)) : 0,
      });
    }
    /* A PÁGINA SAIU DO CORTE INTEIRA: as seguintes são mais antigas ainda. */
    const ultima = pagina.length ? String(pagina[pagina.length - 1].run_started_at || '') : '';
    if (!pagina.length || pagina.length < 100 || (ultima && ultima < corte)) break;
    if (p === paginas) truncado = true;
  }
  return { ok: true, runs: lista, truncado, desde: corte };
}

/**
 * OS MINUTOS FACTURADOS DE UM RUN — os jobs, e a conta que o GitHub faz.
 *
 * `null` significa «ainda não medido»: quem chama decide se mede agora. Um run terminado mede-se
 * UMA vez e guarda-se; um run em curso não se mede, porque o parcial envelheceria.
 */
async function minutosDoRunNoGithub({ token, dono, repo, id, fetchImpl } = {}) {
  const f = fetchImpl || fetch;
  const url = 'https://api.github.com/repos/' + dono + '/' + repo + '/actions/runs/' + id + '/jobs?per_page=100';
  try {
    const r = await f(url, {
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'sistema-lastro',
      },
    });
    if (!r || !r.ok) return null;
    const dados = await r.json().catch(() => null);
    const jobs = (dados && Array.isArray(dados.jobs)) ? dados.jobs : [];
    if (!jobs.length) return null;
    return jobs.map((j) => {
      const a = Date.parse(String(j.started_at || ''));
      const b = Date.parse(String(j.completed_at || ''));
      return { segundos: Number.isFinite(a) && Number.isFinite(b) ? Math.max(0, Math.round((b - a) / 1000)) : 0 };
    });
  } catch (erro) {
    return null;
  }
}

/**
 * O QUE O FORNECEDOR DIZ QUE FOI FACTURADO — a conferência contra a fonte, num pedido só.
 * (17/11/2026)
 *
 * PORQUE ISTO EXISTE, e não é zelo abstracto. O painel calcula os minutos pela REGRA DOCUMENTADA
 * do GitHub («cada job arredondado ao minuto»). Uma regra documentada não é a fatura. No primeiro
 * dia em produção, `.../runs/<id>/timing` — o próprio campo de facturação do fornecedor — respondeu
 * `billable.UBUNTU.total_ms = 0` a **todas** as execuções medidas, com os jobs a demorarem 13 a 34
 * segundos de relógio. Ou seja: a regra dava 1 minuto por job e o fornecedor dava zero.
 *
 * Qual dos dois está certo não se decide dentro do código: decide-se na fatura. O que o código pode
 * fazer — e passa a fazer — é **mostrar os dois** e deixar a divergência à vista, em vez de
 * apresentar uma conta como se fosse um extracto. O painel pede este campo uma vez de vez em quando
 * (6 horas de cache), para não gastar subpedidos a repetir a mesma pergunta.
 *
 * `null` significa «não deu para perguntar», e não «zero».
 */
async function facturavelDoRunNoGithub({ token, dono, repo, id, fetchImpl } = {}) {
  const f = fetchImpl || fetch;
  const url = 'https://api.github.com/repos/' + dono + '/' + repo + '/actions/runs/' + id + '/timing';
  try {
    const r = await f(url, {
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'sistema-lastro',
      },
    });
    if (!r || !r.ok) return null;
    const dados = await r.json().catch(() => null);
    const billable = (dados && dados.billable) || {};
    let ms = 0;
    let jobs = 0;
    for (const chave of Object.keys(billable)) {
      const b = billable[chave] || {};
      ms += Math.max(0, Number(b.total_ms) || 0);
      jobs += Math.max(0, Number(b.jobs) || 0);
    }
    return {
      ms,
      jobs,
      relogioSegundos: Math.max(0, Math.round((Number(dados && dados.run_duration_ms) || 0) / 1000)),
    };
  } catch (erro) {
    return null;
  }
}

/**
 * O CONSUMO FACTURADO DO MÊS — a FATURA, linha por linha (17/11/2026).
 *
 * ── O ENDEREÇO MUDOU, E O ANTIGO MENTE ────────────────────────────────────────────────────────
 * `/users/{login}/settings/billing/actions` respondia `{total_minutes_used, included_minutes}` e
 * hoje responde **410 Gone** («This endpoint has been moved»). O que existe é o relatório de
 * utilização da plataforma de facturação nova:
 *
 *     GET /users/{login}/settings/billing/usage?year=AAAA&month=MM
 *
 * e ele devolve LINHAS — uma por dia e por SKU — com quatro números que respondem a quatro
 * perguntas diferentes, e é a distinção que este módulo existe para não perder:
 *
 *   · `quantity`        QUANTOS minutos. É o consumo, em unidades.
 *   · `grossAmount`     QUANTO VALEM esses minutos, sem desconto. É o número que assusta.
 *   · `discountAmount`  QUANTO DESSE VALOR É ABSORVIDO. A franquia gratuita do GitHub não aparece
 *                       como «minutos incluídos»: aparece como **desconto igual ao bruto**. Um mês
 *                       dentro da franquia tem `gross === discount` e `net === 0`.
 *   · `netAmount`       O QUE VAI SER COBRADO. É o único dos quatro que sai da conta dela.
 *
 * ── A LIÇÃO, e ela custou uma leitura errada ──────────────────────────────────────────────────
 * Uma fatura com «nov. 2026 · bruto $11,60 · cobrado $0,00» lê-se como «vou pagar $18,11 da soma
 * dos meses». Não é isso: cada mês foi **descontado até zero**, porque a franquia são **$12 por
 * mês** e nenhum mês chegou lá. O número que decide não é o bruto de cada mês — é **quanto do
 * crédito do mês corrente resta**, e `discountAmount` é exactamente o crédito já usado.
 *
 * ── A PERMISSÃO ──────────────────────────────────────────────────────────────────────────────
 * É a mesma, e o GitHub di-la no próprio 403: `x-accepted-github-permissions: plan=read` — conta →
 * «Plan → Read-only». O token em uso já a tem (17/11/2026).
 *
 * ── OS PEDIDOS ───────────────────────────────────────────────────────────────────────────────
 * `per_page=100` e um tecto de páginas, como em todo o lado: um mês com mais de 300 linhas fica
 * DECLARADO como truncado em vez de aparecer completo e errado. Na prática são ~1 linha por dia.
 */
async function consumoFacturadoDoGithub({ token, dono, ano, mes, fetchImpl, paginas = 3 } = {}) {
  const f = fetchImpl || fetch;
  if (!token) return { ok: false, motivo: 'sem GITHUB_TOKEN', pede: 'plan=read' };
  const cabecalhos = {
    Authorization: 'Bearer ' + token,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'sistema-lastro',
  };
  const base = 'https://api.github.com/users/' + dono + '/settings/billing/usage'
    + '?year=' + encodeURIComponent(String(ano)) + '&month=' + encodeURIComponent(String(mes));

  const linhas = [];
  let truncado = false;
  let motivo = null;
  let pede = null;
  for (let p = 1; p <= paginas; p += 1) {
    let r = null;
    try {
      r = await f(base + '&per_page=100&page=' + p, { headers: cabecalhos });
    } catch (erro) {
      motivo = 'não consegui falar com o GitHub';
      break;
    }
    if (!r || !r.ok) {
      motivo = r && (r.status === 403 || r.status === 401)
        ? 'o token não pode ler a facturação — falta a permissão de conta «Plan → Read-only» (plan=read)'
        : 'o GitHub respondeu ' + (r ? r.status : '?') + ' ao pedido da facturação';
      pede = r && (r.status === 403 || r.status === 401) ? 'plan=read' : null;
      break;
    }
    const d = await r.json().catch(() => null);
    const it = (d && Array.isArray(d.usageItems)) ? d.usageItems : [];
    for (const i of it) {
      linhas.push({
        quando: String(i.date || ''),
        produto: String(i.product || ''),
        sku: String(i.sku || ''),
        unidade: String(i.unitType || ''),
        quantidade: Math.max(0, Number(i.quantity) || 0),
        precoUnitario: Math.max(0, Number(i.pricePerUnit) || 0),
        bruto: Math.max(0, Number(i.grossAmount) || 0),
        desconto: Math.max(0, Number(i.discountAmount) || 0),
        liquido: Math.max(0, Number(i.netAmount) || 0),
        repositorio: i.repositoryName ? String(i.repositoryName) : null,
      });
    }
    if (it.length < 100) break;
    if (p === paginas) truncado = true;
  }
  if (motivo) return { ok: false, motivo, pede, linhas };
  return { ok: true, ano: String(ano), mes: String(mes), linhas, truncado };
}

/**
 * A VISIBILIDADE DO REPOSITÓRIO — porque ela muda a FACTURA (17/11/2026).
 *
 * «Standard GitHub-hosted runners in public repositories» são **gratuitos e ilimitados**, e não
 * consomem o compute incluído — é por isso que a visibilidade muda a factura, e é por isso que o
 * painel a lê.
 *
 * **A ROTAÇÃO QUE AQUI ESTAVA FOI REVOGADA A 06/12/2026.** Dizia: «quando o crédito do mês está a
 * acabar, o repositório passa a público até ao dia 1.º, e no dia 1.º volta a privado». A
 * proprietária decidiu que **a visibilidade é dela**, e não uma data: *«Ela não pode ser uma
 * decisão automática baseada em data ou em qualquer outra medida que automatize.»* A leitura fica
 * (o painel precisa de saber se os minutos são cobrados); o calendário sai.
 *
 * O PAINEL TEM DE SABER ISTO, ou mente. Um painel a dizer «US$ 8,91 a pagar» sobre minutos que o
 * fornecedor não cobra é a mesma família de erro da amostra de 500 executuções: um número que
 * parece medido e não é. A leitura é um pedido (`GET /repos/{dono}/{repo}`), feito de hora a hora
 * com a factura.
 *
 * `null` = não se conseguiu ler; e então o painel NÃO afirma nem uma coisa nem outra.
 */
async function visibilidadeDoRepo({ token, dono, repo, fetchImpl } = {}) {
  const f = fetchImpl || fetch;
  if (!token) return null;
  try {
    const r = await f('https://api.github.com/repos/' + dono + '/' + repo, {
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'sistema-lastro',
      },
    });
    if (!r || !r.ok) return null;
    const d = await r.json().catch(() => null);
    if (!d || typeof d.private !== 'boolean') return null;
    return { privado: d.private, publico: d.private === false, lidoEm: new Date().toISOString() };
  } catch (erro) {
    return null;
  }
}

/**
 * MUDAR A VISIBILIDADE — a única migração que uma API faz por nós (17/11/2026).
 *
 * `PATCH /repos/{dono}/{repo}` com `{"private": false}`. Em repositório público os minutos de
 * Actions não são cobrados nem consomem o compute incluído — e **é a proprietária quem decide
 * quando isso muda**, pela mão dela ou por este botão. Não há metade de ciclo, e nada roda sozinho.
 *
 * ── O QUE ESTA FUNÇÃO NÃO FAZ: ADIVINHAR ────────────────────────────────────────────────────────
 * Se o token não tiver `administration=write`, o GitHub responde 403 e — isto é o que importa —
 * diz no cabeçalho `x-accepted-github-permissions` qual a permissão que falta. É esse valor que
 * se devolve, em vez de uma frase genérica: «o token não pode» não diz a ninguém o que corrigir.
 *
 * `confirmado` NÃO É BUROCRACIA. Tornar um repositório público é a única acção desta casa que não
 * se desfaz: quem já clonou, tem. Por isso o pedido tem de dizer explicitamente que quer — e a
 * falta desse campo é uma recusa, não um valor por omissão.
 */
async function definirVisibilidadeDoRepo({ token, dono, repo, publico, fetchImpl } = {}) {
  const f = fetchImpl || fetch;
  if (!token) return { ok: false, motivo: 'sem GITHUB_TOKEN', pede: 'administration=write' };
  if (typeof publico !== 'boolean') {
    return { ok: false, motivo: 'o pedido não diz para que visibilidade mudar', pede: null };
  }
  try {
    const r = await f('https://api.github.com/repos/' + dono + '/' + repo, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'sistema-lastro',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ private: publico === false }),
    });
    if (!r) return { ok: false, motivo: 'não consegui falar com o GitHub', pede: null };
    if (!r.ok) {
      const pede = (r.headers && typeof r.headers.get === 'function')
        ? r.headers.get('x-accepted-github-permissions')
        : null;
      const motivo = r.status === 403
        ? 'o token não pode mudar a visibilidade'
          + (pede ? ' — falta a permissão ' + pede : '')
        : r.status === 404
          ? 'o repositório não existe ou está fora do alcance do token'
          : 'o GitHub respondeu ' + r.status;
      return { ok: false, motivo, pede: pede || (r.status === 403 ? 'administration=write' : null) };
    }
    const d = await r.json().catch(() => null);
    if (!d || typeof d.private !== 'boolean') {
      return { ok: false, motivo: 'o GitHub aceitou mas não devolveu a visibilidade', pede: null };
    }
    return { ok: true, privado: d.private, publico: d.private === false };
  } catch (erro) {
    return { ok: false, motivo: 'falhou a ligação ao GitHub: ' + ((erro && erro.message) || ''), pede: null };
  }
}

/**
 * AS CHAVES DE UMA ESCOLA, com o tamanho de cada valor.
 *
 * O `list()` devolve nomes e metadados; o tamanho só vem com `include_metadata`, e nem todos os
 * adaptadores o devolvem. Sem tamanho, conta-se as chaves e diz-se que o tamanho não foi medido —
 * o que é diferente de zero.
 */
async function chavesDaEscola({ kv, escola } = {}) {
  if (!kv || typeof kv.list !== 'function') return null;
  const prefixo = 'bastidores/' + escola + '/';
  let total = 0;
  let bytes = 0;
  let comTamanho = false;
  let cursor = undefined;
  for (let volta = 0; volta < 10; volta += 1) {
    let pagina = null;
    try {
      pagina = await kv.list({ prefix: prefixo, cursor });
    } catch (erro) {
      return { total, bytes, comTamanho };
    }
    const chaves = (pagina && Array.isArray(pagina.keys)) ? pagina.keys : [];
    for (const k of chaves) {
      total += 1;
      if (k && k.metadata && Number.isFinite(k.metadata.bytes)) {
        bytes += Number(k.metadata.bytes);
        comTamanho = true;
      }
    }
    if (!pagina || pagina.list_complete || !pagina.cursor) break;
    cursor = pagina.cursor;
  }
  return { total, bytes, comTamanho };
}


/**
 * O SALDO DA DeepSeek — o único número que a API dela expõe (04/12/2026).
 *
 * O QUE ELA PERGUNTOU: «pela API do meu agente de inteligência, no caso eu estou usando agora o
 * DeepSeek. Você consegue saber também qual é o meu consumo?» A resposta curta é: **consumo não** —
 * a API pública dela tem UM endereço de conta, `GET /user/balance`, e devolve o saldo (conferido na
 * documentação a 04/12/2026: `is_available`, `balance_infos` com `total_balance`,
 * `granted_balance` e `topped_up_balance`). Não há endpoint de uso; o consumo vive no painel web da
 * plataforma, e não há API para ele.
 *
 * O QUE SE PODE MEDIR, e é o que se faz: o SALDO, lido de tempos a tempos, e a diferença entre a
 * primeira e a última leitura do mês. É uma medida honesta e tem um limite que a tela diz: uma
 * recarga no meio do mês apaga o gasto (o saldo sobe sem que nada tenha sido devolvido).
 *
 * A CHAVE É LIDA DO `env` (`DEEP_SEEK_API_KEY`), e não do `.dev.vars`: em produção ela é um secret
 * do Worker, e o ficheiro local só existe na bancada.
 */
async function saldoDoDeepSeek({ chave, fetchImpl } = {}) {
  const token = String(chave == null ? '' : chave).trim();
  if (!token) return { ok: false, motivo: 'sem chave da DeepSeek neste ambiente' };
  const buscar = fetchImpl || fetch;
  try {
    const r = await buscar('https://api.deepseek.com/user/balance', {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
    });
    if (!r || !r.ok) {
      return { ok: false, motivo: 'a API respondeu ' + ((r && r.status) || '?')
        + ' — o saldo não foi lido' };
    }
    const d = await r.json();
    const infos = Array.isArray(d && d.balance_infos) ? d.balance_infos : [];
    const usd = infos.find((b) => String(b && b.currency).toUpperCase() === 'USD') || infos[0] || null;
    const saldo = usd ? Number(usd.total_balance) : NaN;
    if (!usd || !Number.isFinite(saldo)) {
      return { ok: false, motivo: 'a API respondeu sem um saldo em número' };
    }
    return {
      ok: true,
      disponivel: d && d.is_available !== false,
      moeda: String(usd.currency || 'USD').toUpperCase(),
      saldo,
      concedido: Number(usd.granted_balance) || 0,
      recarregado: Number(usd.topped_up_balance) || 0,
    };
  } catch (erro) {
    return { ok: false, motivo: 'a leitura falhou: ' + (erro && erro.message ? erro.message : 'erro') };
  }
}

module.exports = {
  desde, runsDoGithub, minutosDoRunNoGithub, facturavelDoRunNoGithub,
  consumoFacturadoDoGithub, visibilidadeDoRepo, definirVisibilidadeDoRepo, chavesDaEscola,
  saldoDoDeepSeek,
};

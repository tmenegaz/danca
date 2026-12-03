'use strict';

/**
 * concluir-po.js — O PO CONCLUÍDO VIRA FONTE, GERA O CICLO E DISPARA (09/11/2026).
 *
 * PORQUE ESTE MÓDULO EXISTE. Este bloco nasceu dentro do «Guardar» do PO
 * (`motor/servidor/rotas.js`), e a 04/11/2026 foi extraído para uma função à parte para o
 * ajuste do plano de ensino o poder chamar — era isso que fazia a correção do plano chegar ao
 * PO. Agora há um terceiro consumidor: a **cadeia automática** (a troca de aluna, a saída e a
 * troca de direção de turma), que precisa exatamente do mesmo caminho para fechar a travessia.
 *
 * A ALTERNATIVA ERA COPIAR. Uma segunda cópia de «escrever o `-po.md`, derivar o ciclo e
 * disparar» envelheceria na primeira correção — e é a mesma razão pela qual a barra deixou de
 * ser escrita em quatro sítios e a listagem passou a ter uma função só. O que se move é a
 * função, com os comentários que explicam as suas guardas; nada de lógica nova.
 *
 * O QUE ELE GARANTE, e que quem chama pode assumir:
 *   · o plano referenciado é resolvido ANTES de escrever (com a retrocompatibilidade de cair no
 *     plano mais recente do mesmo contexto);
 *   · o orçamento de subpedidos é perguntado antes da primeira escrita da cadeia, para o
 *     `-po.md` e as fontes do ciclo entrarem juntos ou não entrarem nenhum;
 *   · o disparo só parte com as fontes prontas, e o motivo da não-partida vai na resposta;
 *   · o registo da geração é best-effort: sem KV, o documento continua válido.
 *
 * Devolve `{plano, fonte, ciclo, disparo, geracao}`. O chamador decide onde os campos ficam
 * (`resultado.*` para o PO do formulário, `resultado.cadeia` para o elo que o ajuste do plano
 * criou, `passos.*` para a cadeia automática).
 */

const {
  rotulosDoChecklist, derivadosDoChecklist, obrigatoriosDoPO, derivarPO,
} = require('../nucleo/derivar-po.js');
/* A FRASE DO ORÇAMENTO RECONHECE-SE PELA MESMA RÉGUA EM TODOS OS SÍTIOS (26/11/2026): quem a
 * escreve é o `subpedidos.js`, e comparar por aqui com um `indexOf` local voltaria a ter duas
 * definições do mesmo facto — foi assim que o registo da geração passou a mentir. */
const { ehOrcamento } = require('./subpedidos.js');

/**
 * A FÁBRRICA. Recebe tudo o que o bloco usava do fecho da rota, para o corpo ficar igual ao que
 * era — mesma ordem de leitura, mesmas guardas, mesmas frases.
 */
function criarConcluirPO({
  armazenamento, porta, escreverPO, escreverCiclo, disparar, geracao,
  fontesDoCicloProntas, linhaDeBaseDaTurma, anamnesesDaTurma, conteudoPO,
}) {
  return async function concluirPO(envelope, contexto) {
    const saida = { plano: null };

    // O PLANO DE ENSINO referenciado (nó `plano-de-ensino` do PO) é resolvido UMA vez,
    // antes de escrever o PO e o ciclo: o PO o lê para compor o campo empírico e o
    // contexto (não duplica a dose/calendário/volume/registro), e o ciclo o lê para
    // derivar aula/captura/harmonização. Sem referência, cai no plano mais recente do
    // mesmo contexto — retrocompatibilidade. Falha na resolução degrada (o PO sai com
    // lacuna declarada), nunca 500: o envelope já foi gravado.
    try {
      const ref = envelope && envelope.respostas && envelope.respostas['plano-de-ensino'];
      const planoId = ref && ref.valor !== undefined ? ref.valor : ref;
      saida.plano = planoId ? await porta.lerEnvelope(armazenamento, String(planoId)) : null;
      if (!saida.plano) {
        const nomes = await porta.nomesDeEnvelopes(armazenamento, /^plano-.*\.json$/);
        for (let i = nomes.length - 1; i >= 0 && !saida.plano; i--) {
          const env = await porta.lerArquivo(armazenamento, nomes[i]);
          const c = env && env.contexto;
          if (c && c.escola === contexto.escola && c.professor === contexto.professor &&
              String(c.ciclo) === String(contexto.ciclo)) saida.plano = env;
        }
      }
    } catch (erro) {
      saida.planoErro = erro.message;
    }

    /* O ORÇAMENTO DE SUBPEDIDOS É CONSULTADO ANTES DA PRIMEIRA ESCRITA DA CADEIA (08/11/2026).
     *
     * O `escreverPO` grava o `-po.md` e o `escreverCiclo` grava as fontes do ciclo — dois
     * passos, dois commits, o mesmo pedido. Quando o segundo estourava o teto do Worker, o
     * primeiro já tinha entrado: o `-po.md` passava a apontar para um PO que as fontes não
     * descreviam, o `check-pacote` recusava o pacote, e a geração não publicava nada. Foi o
     * estado medido em 08/11/2026 (`-po.md` de `po-…-0956`, `-dados.json` de `po-…-2211`).
     *
     * Perguntar antes torna o par ATÓMICO na prática: ou entram os dois, ou não entra nenhum
     * — e a resposta diz qual dos dois foi, em vez de deixar o ciclo meio escrito. */
    /* A PREVISÃO PASSA A SER A DO PLANO, E NÃO A DA CONSTANTE (03/12/2026).
     *
     * `previsao()` respondia «sete fontes» desde que todo o ciclo tinha uma aula. Um ciclo de
     * cinco aulas tem dezasseis, e a diferença é a que se mediu na `breu`: a conta dizia 18,
     * cabia, e o escritor recusava depois com 27 — gastando três leituras para chegar à verdade
     * que o plano já dizia. Com o plano na mão (`saida.plano` é resolvido no topo) a conta é
     * exata e custa zero. */
    const previsao = (escreverCiclo && typeof escreverCiclo.previsaoDe === 'function' && saida.plano)
      ? escreverCiclo.previsaoDe(saida.plano)
      : (escreverCiclo && typeof escreverCiclo.previsao === 'function' ? escreverCiclo.previsao() : 0);
    /* O `-po.md` CUSTA UM, E NÃO QUATRO (03/12/2026). Desde 20/11/2026 ele viaja no lote atómico
     * das fontes: é mais um ficheiro do mesmo commit, e o que ele acrescenta é a leitura que o
     * escritor já faz por ficheiro — um subpedido. Os «2 do `sha` e do `PUT`» eram o preço de
     * quando ele era gravado sozinho, e somá-los aqui inflacionava a conta exacta em três. */
    const CUSTO_DO_PO = 1;
    const orcamento = (escreverCiclo && typeof escreverCiclo.orcamento === 'function')
      ? escreverCiclo.orcamento() : null;
    const naoCabe = Boolean(orcamento && previsao && !orcamento.coube(previsao + CUSTO_DO_PO));
    /* O MARKDOWN DO PO, calculado uma vez (20/11/2026): quando há `escreverCiclo`, ele viaja no
     * lote atómico das fontes; quando não há, o `escreverPO` grava-o sozinho, como sempre. */
    let poMarkdown = null;
    let fonteNoLote = false;
    /* A LINHA DE BASE, pedida UMA vez (20/11/2026): ela entra no markdown do PO e na chamada ao
     * `escreverCiclo`, e duas leituras do mesmo acto no mesmo pedido seriam duas chances de
     * divergir — a mesma razão que o comentário antigo já dava para a fonte. */
    const linhaDeBaseDaVez = porta && typeof porta.turmaDoEnvelope === 'function'
      ? await linhaDeBaseDaTurma(porta.turmaDoEnvelope(saida.plano) || contexto.turma)
      : null;
    if (naoCabe) {
      saida.fonte = { ok: false, motivo: 'orcamento', erro: orcamento.motivo(previsao + CUSTO_DO_PO) };
      saida.ciclo = { ok: false, motivo: 'orcamento', erro: orcamento.motivo(previsao + CUSTO_DO_PO) };
    } else if (escreverPO) {
      /* O `-po.md` E AS FONTES DO CICLO NO MESMO COMMIT (20/11/2026).
       *
       * Aqui havia `saida.fonte = await escreverPO(envelope, …)` e, só depois, o
       * `escreverCiclo` — dois commits, o mesmo pedido. A previsão de orçamento acima tentava
       * torná-los atómicos «na prática», e não tornava: uma estimativa errada, ou um pedido que
       * gastou mais do que o previsto a montante, matava a invocação entre os dois. O repositório
       * ficava com o `-po.md` de um PO e o `-dados.json` de outro — o estado que o
       * `check-pacote` recusa e que a `breu-rosa` publicou a 20/11 (commit `6c5947b5`).
       *
       * Passa a ser UM commit: o markdown do PO é calculado aqui e viaja como mais um ficheiro do
       * lote do `escreverCiclo`, que compõe uma árvore e um commit só. Ou entram os dois, ou não
       * entra nenhum. O `escreverPO` fica como recurso para o caso em que não há `escreverCiclo`
       * (um Worker sem token de ciclo) — aí continua a haver só a fonte, e é o melhor que há. */
      const opcoesDoPO = () => ({
        rotulos: rotulosDoChecklist(conteudoPO),
        derivados: derivadosDoChecklist(conteudoPO),
        // O `state:` da fonte sai das perguntas OBRIGATÓRIAS do conteúdo — as mesmas que a barra
        // do formulário conta. O checklist é opcional e não decide o estado.
        obrigatorios: obrigatoriosDoPO(conteudoPO),
      });
      /* A LINHA DE BASE FAZ PARTE DO DOCUMENTO, e ela custa uma leitura (`linhaDeBaseDaTurma`) —
       * por isso é pedida UMA vez e usada nos dois lados: no markdown do PO e na chamada ao
       * `escreverCiclo`. Sem ela aqui, o `-po.md` do lote atómico sairia mais pobre do que o que o
       * `escreverPO` produzia, e a correcção da atomicidade teria mudado o conteúdo do documento
       * — que é a pior forma de consertar um defeito. */
      const markdownDoPO = () => {
        try {
          const r = derivarPO(envelope, saida.plano,
            Object.assign({}, opcoesDoPO(), { linhaDeBase: linhaDeBaseDaVez }));
          return r && r.markdown ? r.markdown : null;
        } catch (erro) {
          return null;
        }
      };
      poMarkdown = escreverCiclo ? markdownDoPO() : null;
      if (!poMarkdown) {
        try {
          saida.fonte = await escreverPO(envelope, 'feat(po): o PO elicitado vira a fonte do ciclo',
            saida.plano,
            Object.assign({}, opcoesDoPO(), { linhaDeBase: linhaDeBaseDaVez }));
        } catch (erro) {
          saida.fonte = { ok: false, erro: erro.message };
        }
      }
      fonteNoLote = Boolean(poMarkdown);
    }

    /* A GUARDA PASSA A GUARDAR (03/12/2026).
     *
     * O `naoCabe` acima só ESCREVIA a recusa: a linha seguinte chamava o escritor de qualquer
     * maneira, e ele repetia a conta (mal, pela constante), lia o `.conf`, o perfil e o
     * `-dados.json`, e recusava outra vez. Duas contas, três leituras, e uma delas já sabia a
     * resposta. Com `!naoCabe` aqui, a recusa custa ZERO subpedidos — que é o que a guarda
     * prometia desde 08/11. */
    if (escreverCiclo && !naoCabe) {
      try {
        /* E A MESMA LINHA DE BASE VAI AO CICLO (06/11/2026): o eixo do Corpo da Aula 01
         * imprime o que a turma mostra em cada aspecto, e essa é a leitura do passo 3. Uma
         * leitura só, dois documentos — senão o guia e o plano podiam arrumar o mesmo dado
         * de duas maneiras. */
        const relatorioDoCiclo = await escreverCiclo({
          plano: saida.plano, po: envelope, contexto,
          linhaDeBase: linhaDeBaseDaVez,
          anamneses: await anamnesesDaTurma(),
          /* O `-po.md` VAI AQUI, e não antes (20/11/2026): é o que faz a fonte e os derivados
           * entrarem no MESMO commit. Sem markdown (o derivador falhou, ou o conteúdo não o
           * permite) é `null`, o escritor segue sem ele — e o `escreverPO` acima já o gravou. */
          poMarkdown,
        });
        saida.ciclo = relatorioDoCiclo;
        /* A FONTE PASSA A SER RELATADA PELO CICLO quando ela viajou no lote dele: quem a gravou
         * foi o commit atómico, e um segundo relatório a dizer «gravada» por outro caminho seria
         * a tela a afirmar duas escritas onde houve uma. */
        if (fonteNoLote) {
          const noLote = (Array.isArray(relatorioDoCiclo && relatorioDoCiclo.escritas)
            ? relatorioDoCiclo.escritas : []).find((e) => e && /-po\.md$/.test(e.caminho || ''));
          const pulada = (Array.isArray(relatorioDoCiclo && relatorioDoCiclo.puladas)
            ? relatorioDoCiclo.puladas : []).some((c) => /-po\.md$/.test(String(c)));
          saida.fonte = {
            ok: relatorioDoCiclo && relatorioDoCiclo.ok !== false,
            noMesmoCommit: true,
            caminho: (noLote && noLote.caminho) || null,
            atualizado: Boolean(noLote),
            igual: Boolean(pulada),
          };
        }
      } catch (erro) {
        saida.ciclo = { ok: false, erro: erro.message };
        /* A FONTE NÃO ENTROU, e diz-se (20/11/2026). Ela viajava no commit atómico do ciclo: se o
         * commit falhou, o `-po.md` também não está no repositório. Um `saida.fonte` ausente
         * deixaria a tela a mostrar um sucesso que não houve — a mesma família de silêncio que a
         * atomicidade vem fechar. */
        if (fonteNoLote) {
          saida.fonte = { ok: false, noMesmoCommit: true, erro: erro.message };
        }
      }
    }

    /*
     * O DISPARO SÓ ACONTECE COM AS FONTES PRONTAS (19/10/2026).
     *
     * O `escrever-ciclo.js` grava as fontes uma a uma e COMPÕE o `.conf` da turma —
     * é dele que o gerador lê os `DOCS`. Quando uma escrita falhava (uma fonte que
     * não casou, a rede), o disparo partia assim mesmo: o workflow arrancava,
     * não achava fonte nenhuma e morria com «DOCS está vazio». Pior que o erro era o
     * silêncio — a tela dizia «gravado», e o professor só descobria no GitHub.
     *
     * Agora o disparo é CONDICIONADO. Não disparar é um resultado explícito, que a
     * tela mostra com o motivo; e o envelope continua gravado, porque a gravação
     * nunca dependeu disto.
     */
    if (disparar) {
      const prontas = fontesDoCicloProntas(saida.ciclo);
      if (!prontas) {
        /* O MOTIVO VAI JUNTO (08/11/2026). «As fontes do ciclo não ficaram prontas» é
         * verdadeiro e não diz nada a quem está a olhar para a tela. O escritor sabe PORQUÊ
         * — não caberia no orçamento de subpedidos, o `.conf` não existe —, e essa é a
         * frase que se mostra. */
        saida.disparo = {
          ok: false,
          naoDisparado: true,
          motivo: 'as fontes do ciclo não ficaram prontas',
          erro: (saida.ciclo && saida.ciclo.erro) || null,
        };
      } else {
        try {
          saida.disparo = await disparar(contexto);
        } catch (erro) {
          saida.disparo = { ok: false, erro: erro.message };
        }
      }
    }

    /* O PASSO QUE NÃO COUBE É DECLARADO, E NÃO TENTADO (26/11/2026).
     *
     * Quando a invocação já gastou o teto, o disparo é o ÚLTIMO subpedido — e é por isso que ele
     * falha sempre: não há uma folga de um, há zero. Medido a 26/11/2026 na `breu`: o `.conf` foi
     * gravado (`b93b9bf1`), o escritor recusou o resto por orçamento, e o disparo morreu com a
     * frase do Cloudflare. O Actions não tem nenhuma execução de «Gerar o ciclo» depois das 18:00
     * — o ciclo 2 não existiu porque a ordem de partir nunca saiu do Worker.
     *
     * A SEGUNDA INVOCAÇÃO JÁ EXISTE e é o caminho documentado (10/11/2026): `POST
     * /api/bastidores/cadeia-pacote` corre só o fecho, com os 50 subpedidos inteiros. O que
     * faltava era o servidor DIZER que ela é precisa — em cada sítio onde o teto morde, e não só
     * no «Guardar» do PO. Quem pede é a tela (`geracao-cliente.js`), e só quando o campo vem.
     *
     * A DECLARAÇÃO NÃO SE REPETE: o `fecharPacotes` não a escreve (ele é o segundo passo), por
     * isso não há laço possível. */
    const recusaDoDisparo = saida.disparo && saida.disparo.ok === false;
    if (recusaDoDisparo && ehOrcamento(saida.disparo.erro || saida.disparo.motivo)) {
      /* SEM TURMA NÃO SE DECLARA UM PEDIDO ÀS CEGAS: `fecharPacotes` recusaria «nenhuma Turma
       * corresponde a» e a tela iria buscar a mesma recusa numa segunda invocação. */
      const turma = String((contexto && (contexto.turma || contexto['contexto-turma'])) || '').trim();
      if (turma) {
        saida.fecharPacote = { turmas: [turma], motivo: saida.disparo.erro || saida.disparo.motivo || null };
      }
    }

    /*
     * O REGISTRO do que foi pedido — e a primeira leitura do estado. É por ele que a
     * tela sabe o que está a ser gerado depois de recarregar: o contexto e os
     * documentos derivados ficam no KV da escola, não na memória do navegador.
     * Best-effort absoluto: sem KV, a gravação continua válida.
     */
    if (geracao) {
      try {
        const registro = await geracao.registrar(contexto, {
          disparo: saida.disparo,
          ciclo: saida.ciclo,
        });
        saida.geracao = registro.ok
          ? { ok: true, chave: registro.chave, registro: registro.registro }
          : { ok: false, erro: registro.erro, ignorado: registro.ignorado === true };
      } catch (erro) {
        saida.geracao = { ok: false, erro: erro.message };
      }
    }
    return saida;
  };
}

module.exports = { criarConcluirPO };

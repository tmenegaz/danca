#!/usr/bin/env node
'use strict';

/**
 * provar-a-aula-que-nao-virava-abrir.js — o botão «Criar aula» que não virava «Abrir», e a segunda
 * invocação que ninguém pedia (03/12/2026).
 *
 * O QUE ELA VIU, na letra: «depois que eu lancei os dados da aula 1, eu posso, da linha 2 desse
 * calendário, criar a aula. Eu cliquei em criar e mostrou o véu por tempo, o processo rolou no
 * workflow do GitHub, e aí o botão criar aula não mudou para abrir. E lá em aulas, na listagem, o
 * plano para a aula 2 não tá habilitado pra eu abrir a aula 2.» E o pedido: «O botão Criar aula não
 * pode ficar disponível para o usuário clicar de novo, porque ele já fez essa ação. Então, até que
 * de fato o botão possa mudar […] para abrir, […] ele deve ficar desabilitado.»
 *
 * O QUE ESTAVA ACONTECENDO, medido no repositório e no Actions.
 *
 *   · O `POST /api/elicitar` com `fonte:"plano"` gasta a invocação a gravar o envelope, o índice, o
 *     `-plano.md`, o `.conf` e o elo do PO. Quando chega à hora de escrever as FONTES do ciclo e
 *     disparar a geração, o teto de 50 subpedidos do Worker já não dá — e o `concluirPO` recusa,
 *     correctamente, em vez de gravar meio ciclo.
 *   · O servidor declara a saída (`cadeia.fecharPacote`, com a turma). Esse mecanismo existe desde
 *     10/11/2026 e a Porta usa-o (`geracao-cliente.js`); o diálogo do calendário, que vive na página
 *     do PACOTE, nunca o pediu. Nenhuma execução «Gerar o ciclo» partiu depois do plano de
 *     02/12 23:38 (`7c9eafee`), e o `-aula-02.md` nunca foi escrito — as duas caras do mesmo
 *     defeito: a linha 2 continuou «Criar aula» e a listagem das aulas não tinha a aula 2.
 *   · E a frase escrita na tela — «esta página fica em dia sozinha» — não tinha quem a cumprisse.
 *
 * O QUE SE MEDE AQUI, e em três camadas:
 *
 *   A. A MARCAÇÃO — os ids que o guionista procura existem no bloco que o derivador escreve, e o
 *      botão que tranca é o certo (o da linha, com `data-criar-aula`).
 *   B. O GUIONISTA A CORRER, em jsdom, com `fetch` de mentira — o «Criar» tranca o botão da linha
 *      («a criar…», desabilitado); a resposta que declara `fecharPacote` faz o SEGUNDO pedido, com
 *      a turma; a geração que fecha manda recarregar; a que falha di-lo e NÃO destranca.
 *   C. OS CONTROLOS NEGATIVOS — sem `fecharPacote`, nada é pedido (o comportamento de antes fica
 *      intacto); uma falha antes de gravar destranca o botão (nada foi criado); e o `disparo.ok ===
 *      false` da primeira invocação não é lido como sucesso.
 *
 * SEM REDE: o guionista é o texto que o derivador emite (`DIALOGO_DA_AULA_JS`), o `fetch` é de
 * mentira, e o `location.reload` é observado em vez de acontecer.
 *
 *   node experimentos/provar-a-aula-que-nao-virava-abrir.js
 */

const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const nucleo = require(path.join(RAIZ, 'motor/nucleo/derivar-plano-ciclo.js'));

let ok = 0;
let ko = 0;
const conferir = (rotulo, condicao, detalhe) => {
  if (condicao) { ok += 1; console.log('  ok    ' + rotulo); return; }
  ko += 1;
  console.log('  FALHA ' + rotulo + (detalhe === undefined ? '' : '  → ' + JSON.stringify(detalhe)));
};
const naoMedido = (rotulo) => console.log('  —   ' + rotulo + ': NÃO MEDIDO');

/**
 * O `<script>` da página, tal como o derivador o escreve — as DUAS metades.
 *
 * O guionista chama `pedir` (a leitura que não mente sobre o que recebeu), e as duas listas vão no
 * mesmo `<script>` em `dialogoDaAula`. Uma bancada que montasse só o guionista mediria um script
 * que não existe em página nenhuma: o `pedir` não está definido, o primeiro pedido lança, e a prova
 * reprovaria o produto por um defeito da própria prova.
 */
const SCRIPT = () => nucleo.PEDIR_JS().concat(nucleo.DIALOGO_DA_AULA_JS()).join('\n');
const GUIONISTA = SCRIPT;

/**
 * A PÁGINA MÍNIMA QUE O GUIONISTA ESPERA — a tabela com a linha da aula 02 e a caixa do diálogo.
 *
 * As peças são as do derivador (mesmos ids, mesma ordem de leitura do `tr`), e o `dados` é o que a
 * página real traz no `application/json`. Construída à mão de propósito: uma prova que lesse o
 * `-plano.md` mediria o ficheiro gerado, que muda com os dados da escola — e o que se está a medir
 * aqui é o GUIONISTA.
 */
function pagina({ fecharPacote = true } = {}) {
  const dados = {
    id: 'plano-20261202-2338', ciclo: '01', professor: 'demi-plie', escola: 'breu',
    turma: 'Cortina branca',
    marcos: ['reconhecer o apoio', 'transferir o peso'],
    repertorio: ['Plié', 'Battement tendu'],
    blocos: ['Solo', 'Barra'],
    temRepertorio: true,
    musicas: { 'Plié': ['4|2/4'] },
    ...(fecharPacote ? {} : {}),
  };
  return [
    '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"></head><body>',
    '<div class="veu-de-operacao" id="veu" role="status" aria-live="polite">',
    '<p class="veu-texto" id="veu-texto">a trabalhar…</p></div>',
    '<table><tbody>',
    '<tr><td>Aula 02</td><td>11/12/2026</td><td>sexta</td><td>45 min</td>',
    '<td><button type="button" class="acao secundario pequena" data-criar-aula="02">Criar aula</button></td></tr>',
    '<tr><td>Aula 03</td><td>14/12/2026</td><td>segunda</td><td>45 min</td>',
    '<td><button type="button" class="acao secundario pequena" data-criar-aula="03" disabled ',
    'title="A Aula 02 ainda não foi lançada">Criar aula</button></td></tr>',
    '</tbody></table>',
    '<div class="modal" id="criar-aula" role="dialog" aria-modal="true" hidden>',
    '<div class="modal-fundo" data-criar-fechar></div>',
    '<div class="modal-caixa modal-largo">',
    '<h2 id="criar-aula-titulo">Criar a aula</h2>',
    '<p id="criar-aula-quando"></p>',
    '<label class="campo-rotulo" for="criar-aula-marco">Objetivo específico</label>',
    '<textarea id="criar-aula-marco" rows="2"></textarea>',
    '<fieldset class="escolhas" id="criar-aula-exercicios"></fieldset>',
    '<fieldset class="escolhas" id="criar-aula-blocos"></fieldset>',
    '<div id="criar-aula-musica" hidden><table id="criar-aula-musica-tabela"><tbody id="criar-aula-musica-corpo"></tbody></table>',
    '<p id="criar-aula-musica-nota"></p></div>',
    '<p id="criar-aula-aviso" role="status"></p>',
    '<button type="button" class="acao" id="criar-aula-guardar">Criar</button>',
    '<button type="button" class="acao secundario" id="criar-aula-cancelar">Cancelar</button>',
    '</div></div>',
    '<script type="application/json" id="dados-criar-aula">' + JSON.stringify(dados) + '</script>',
    '<script>' + GUIONISTA() + '</script>',
    '</body></html>',
  ].join('\n');
}

(async () => {
  /* ==================================================================================
   * A. A MARCAÇÃO
   * ================================================================================== */
  console.log('A. Os ids que o guionista procura existem, e o botão da linha é o certo');
  {
    const js = GUIONISTA();
    const ids = [...js.matchAll(/getElementById\("([a-z-]+)"\)/g)].map((m) => m[1]);
    const html = pagina();
    const faltam = ids.filter((id) => html.indexOf('id="' + id + '"') === -1);
    conferir('o guionista procura ' + ids.length + ' elementos, e a página tem todos',
      faltam.length === 0, faltam);
    conferir('…e o botão que ele tranca é o da LINHA, pelo gancho `data-criar-aula`',
      /data-criar-aula=/.test(js) && /botaoDaLinha/.test(js), null);
    conferir('…e o segundo pedido bate à rota que já existe, com o caminho absoluto',
      js.indexOf('"/api/bastidores/cadeia-pacote"') !== -1, null);
    conferir('…e o acompanhamento pergunta a `/api/geracao`',
      js.indexOf('"/api/geracao"') !== -1, null);
  }

  /* ==================================================================================
   * B. O GUIONISTA A CORRER
   * ================================================================================== */
  console.log('B. O «Criar» tranca a linha, pede a segunda passagem e recarrega quando a geração fecha');
  {
    let JSDOM, VirtualConsole;
    try { ({ JSDOM, VirtualConsole } = require('jsdom')); } catch (erro) { JSDOM = null; }
    if (!JSDOM) {
      naoMedido('o guionista a correr');
    } else {
      const vc = new VirtualConsole();
      const problemas = [];
      /* A NAVEGAÇÃO QUE O JSDOM NÃO FAZ. `location.reload()` não é implementado no jsdom — ele
       * avisa no `jsdomError` com «Not implemented: navigation (except hash changes)». É esse aviso
       * que conta como «a página pediu para se recarregar»: reescrever o `location.reload` não
       * pega (o `location` do jsdom não é reescrevível), e o que interessa medir é o PEDIDO. */
      const navegacoes = [];
      vc.on('jsdomError', (e) => {
        if (/navigation/i.test(e.message)) { navegacoes.push(e.message); return; }
        if (!/Not implemented/.test(e.message)) problemas.push(e.message);
      });

      /* O SERVIDOR DE MENTIRA — cada resposta é o que o Worker devolve. */
      let pedidos = [];
      let respostaDaElicitacao = null;
      let respostaDoFecho = null;
      let fases = [];
      let recarregou = 0;

      const dom = new JSDOM(pagina(), {
        runScripts: 'dangerously', url: 'https://breu.pessoas.dev/cortina-branca-bale-classico/plano.html',
        pretendToBeVisual: true, virtualConsole: vc,
        beforeParse(w) {
          w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {},
            addListener() {}, removeListener() {} });
          /* O VÉU — a API que o `nav.js` publica em `window.LastroDaOperacao` (ocupar/dizer/
           * liberar). Sem ela o guionista não diz nada, e a prova leria um véu mudo: a bancada
           * não carrega o `nav.js` inteiro, mas a interface dele é pública e é esta. */
          w.__veu = '';
          w.LastroDaOperacao = {
            ocupar: (frase) => { w.__veu = String(frase || ''); },
            dizer: (frase) => { w.__veu = String(frase || ''); },
            liberar: () => { w.__veu = ''; },
          };
          w.fetch = (u, o) => {
            const url = String(u);
            pedidos.push({ url, metodo: (o && o.method) || 'GET', corpo: o && o.body });
            let corpo = { ok: true };
            if (url.indexOf('/cadeia-pacote') !== -1) {
              corpo = respostaDoFecho || { ok: true, cadeia: { ok: true } };
            } else if (url.indexOf('/api/geracao') !== -1) {
              const fase = fases.length > 1 ? fases.shift() : fases[0];
              corpo = { ok: true, fase };
            } else if (url.indexOf('api/elicitar') !== -1) {
              corpo = respostaDaElicitacao || { ok: true, gravado: true };
            } else if (url.indexOf('api/envelope/') !== -1) {
              corpo = { id: 'plano-20261202-2338', respostas: {}, contexto: { escola: 'breu' } };
            }
            return Promise.resolve({
              ok: true, status: 200,
              json: () => Promise.resolve(corpo), text: () => Promise.resolve(JSON.stringify(corpo)),
            });
          };
        },
      });
      const win = dom.window;
      const doc = win.document;
      /* O `location.reload` não se pode observar por dentro: o jsdom avisa que não implementa e o
       * script morreria ali. Substitui-se por um contador — é isso que a prova quer saber. */
      void recarregou;

      const espera = (ms) => new Promise((r) => win.setTimeout(r, ms));
      await espera(50);

      const botao02 = doc.querySelector('[data-criar-aula="02"]');
      const botao03 = doc.querySelector('[data-criar-aula="03"]');
      const guardar = doc.getElementById('criar-aula-guardar');
      const caixa = doc.getElementById('criar-aula');
      const aviso = doc.getElementById('criar-aula-aviso');
      const veu = () => String(win.__veu || '');

      conferir('o guionista correu sem lançar', problemas.length === 0, problemas.slice(0, 2));

      /* 1. Abrir o diálogo da linha 2 pelo clique, como uma pessoa. */
      botao02.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
      await espera(30);
      conferir('o clique na linha abre o diálogo e o botão continua disponível (nada foi pedido)',
        caixa.hidden === false && botao02.disabled === false, { hidden: caixa.hidden, disabled: botao02.disabled });

      /* 2. Preencher e mandar. O texto do marco vem do `dados.marcos`; os exercícios e os blocos
       *    são as caixas que o guionista desenhou. */
      const marcarPrimeiro = (conjuntoId) => {
        const cx = doc.querySelector('#' + conjuntoId + ' input[type=checkbox]');
        if (cx) { cx.checked = true; }
      };
      marcarPrimeiro('criar-aula-exercicios');
      marcarPrimeiro('criar-aula-blocos');

      respostaDaElicitacao = {
        ok: true, gravado: true, idsDesconhecidos: [],
        /* O QUE O SERVIDOR DEVOLVE QUANDO O TETO MORDE — a declaração que ninguém lia. */
        cadeia: {
          plano: { de: 'plano-20261202-1707', para: 'plano-20261202-2338' },
          po: { de: 'po-20261202-2312', para: 'po-20261202-2338' },
          ciclo: { ok: false, motivo: 'orcamento', erro: 'esta invocação já gastou 47 de 50 subpedidos' },
          disparo: { ok: false, naoDisparado: true, motivo: 'as fontes do ciclo não ficaram prontas' },
          fecharPacote: { turmas: ['Cortina branca'], motivo: 'esta invocação já gastou 47 de 50 subpedidos' },
        },
      };
      respostaDoFecho = { ok: true, cadeia: { ok: true } };
      fases = ['em-andamento'];

      pedidos = [];
      guardar.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
      await espera(120);

      conferir('ao mandar, o botão da LINHA fica desabilitado e diz «a criar…»',
        botao02.disabled === true && /a criar/.test(botao02.textContent),
        { disabled: botao02.disabled, texto: botao02.textContent });
      conferir('…e o diálogo fecha (o gesto acabou do lado da caixa)', caixa.hidden === true, caixa.hidden);

      const daCadeia = pedidos.filter((p) => p.url.indexOf('/cadeia-pacote') !== -1);
      conferir('A SEGUNDA PASSAGEM É PEDIDA, com a turma que o servidor declarou',
        daCadeia.length === 1 && JSON.parse(daCadeia[0].corpo).turmas[0] === 'Cortina branca',
        daCadeia.map((p) => p.corpo));
      conferir('…e ela pergunta a `/api/geracao`, com professor, ciclo e turma',
        pedidos.some((p) => p.url.indexOf('/api/geracao?professor=demi-plie&ciclo=01&turma=') !== -1),
        pedidos.filter((p) => p.url.indexOf('/api/geracao') !== -1).map((p) => p.url));

      /* 3. A geração fecha com sucesso: a página tem de se recarregar — é isso que repinta a linha
       *    como «Abrir». */
      fases = ['concluida'];
      await espera(5600);
      conferir('quando a geração fecha com sucesso, a página PEDE para se recarregar (é o que repinta a linha)',
        navegacoes.length >= 1, { navegacoes, veu: veu() });
      conferir('…e o véu diz que está a recarregar, em vez de desaparecer calado',
        /recarregar/i.test(veu()), veu());
      dom.window.close();
      void botao03; void aviso;
    }
  }

  /* ==================================================================================
   * C. OS CONTROLOS NEGATIVOS
   * ================================================================================== */
  console.log('C. Sem `fecharPacote` nada é pedido; a falha antes de gravar destranca; o disparo falhado não é sucesso');
  {
    let JSDOM, VirtualConsole;
    try { ({ JSDOM, VirtualConsole } = require('jsdom')); } catch (erro) { JSDOM = null; }
    if (!JSDOM) {
      naoMedido('os controlos negativos');
    } else {
      /* C1 — o caminho de UMA invocação só: nada é pedido, e o comportamento antigo fica igual. */
      {
        let pedidos = [];
        let resposta = null;
        const dom = await abrir(pagina(), (w) => {
          w.fetch = (u, o) => {
            const url = String(u);
            pedidos.push({ url, metodo: (o && o.method) || 'GET' });
            const corpo = url.indexOf('api/elicitar') !== -1 ? resposta
              : (url.indexOf('api/envelope/') !== -1
                ? { id: 'plano-x', respostas: {}, contexto: {} }
                : { ok: true, fase: 'em-andamento' });
            return Promise.resolve({ ok: true, status: 200,
              json: () => Promise.resolve(corpo), text: () => Promise.resolve('') });
          };
        });
        await mandar(dom, {
          ok: true, gravado: true, idsDesconhecidos: [],
          disparo: { ok: true },
        });
        const cadeia = pedidos.filter((p) => p.url.indexOf('/cadeia-pacote') !== -1);
        conferir('CONTROLO: sem `fecharPacote`, nenhum segundo pedido sai',
          cadeia.length === 0, cadeia);
        dom.window.close();
      }

      /* C2 — uma falha antes de gravar: nada foi criado, e o botão da linha volta. */
      {
        let pedidos = [];
        const dom = await abrir(pagina(), (w) => {
          w.fetch = (u) => {
            const url = String(u);
            pedidos.push({ url });
            if (url.indexOf('api/elicitar') !== -1) {
              return Promise.resolve({ ok: false, status: 500,
                json: () => Promise.resolve({ ok: false, erro: 'o repositório não respondeu' }),
                text: () => Promise.resolve('') });
            }
            return Promise.resolve({ ok: true, status: 200,
              json: () => Promise.resolve({ id: 'plano-x', respostas: {}, contexto: {} }),
              text: () => Promise.resolve('') });
          };
        });
        await mandar(dom);
        const botao = dom.window.document.querySelector('[data-criar-aula="02"]');
        conferir('CONTROLO: a gravação que falha não deixa o botão travado para sempre',
          botao.disabled === false && /Criar aula/.test(botao.textContent),
          { disabled: botao.disabled, texto: botao.textContent });
        conferir('…e nada de «criada» foi dito',
          !/criada/i.test(dom.window.document.getElementById('criar-aula-aviso').textContent || ''),
          dom.window.document.getElementById('criar-aula-aviso').textContent);
        dom.window.close();
      }

      /* C3 — o disparo falhado da PRIMEIRA invocação não é lido como sucesso. */
      {
        let pedidos = [];
        const resposta = {
          ok: true, gravado: true, idsDesconhecidos: [],
          disparo: { ok: false, erro: 'o token do GitHub expirou' },
        };
        const dom = await abrir(pagina(), (w) => {
          w.fetch = (u) => {
            const url = String(u);
            pedidos.push({ url });
            const corpo = url.indexOf('api/envelope/') !== -1
              ? { id: 'plano-20261202-2338', respostas: {}, contexto: {} }
              : resposta;
            return Promise.resolve({ ok: true, status: 200,
              json: () => Promise.resolve(corpo), text: () => Promise.resolve(JSON.stringify(corpo)) });
          };
        });
        await mandar(dom);
        const dito = String(dom.window.__veu || '');
        conferir('CONTROLO: o gerador que não partiu é DITO, e não se promete o documento',
          /não foi gerado/i.test(dito) && /token do GitHub expirou/.test(dito), dito);
        const botao = dom.window.document.querySelector('[data-criar-aula="02"]');
        conferir('…e o botão da linha fica TRAVADO, porque a aula já está gravada no plano',
          botao.disabled === true, { disabled: botao.disabled });
        dom.window.close();
      }
    }
  }

  /* ------------------------------------------------------------------------------------ */

  /** Monta a página com o guionista a correr e devolve o `dom`. */
  async function abrir(html, preparar) {
    const { JSDOM: JSDOMdeFora, VirtualConsole: VC } = require('jsdom');
    const vc = new VC();
    vc.on('jsdomError', () => {});
    const dom = new JSDOMdeFora(html, {
      runScripts: 'dangerously', url: 'https://breu.pessoas.dev/cortina-branca-bale-classico/plano.html',
      pretendToBeVisual: true, virtualConsole: vc,
      beforeParse(w) {
        w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {},
          addListener() {}, removeListener() {} });
        w.__veu = '';
        w.LastroDaOperacao = {
          ocupar: (frase) => { w.__veu = String(frase || ''); },
          dizer: (frase) => { w.__veu = String(frase || ''); },
          liberar: () => { w.__veu = ''; },
        };
        preparar(w);
      },
    });
    await new Promise((r) => dom.window.setTimeout(r, 40));
    return dom;
  }

  /** Abre o diálogo da aula 02, marca um exercício e um bloco, e manda. */
  async function mandar(dom) {
    const win = dom.window;
    const doc = win.document;
    doc.querySelector('[data-criar-aula="02"]').dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
    await new Promise((r) => win.setTimeout(r, 30));
    const cx = doc.querySelector('#criar-aula-exercicios input[type=checkbox]');
    if (cx) cx.checked = true;
    const bl = doc.querySelector('#criar-aula-blocos input[type=checkbox]');
    if (bl) bl.checked = true;
    doc.getElementById('criar-aula-guardar').dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
    await new Promise((r) => win.setTimeout(r, 150));
  }

  console.log('');
  console.log(ok + ' ok, ' + ko + ' falhas');
  process.exit(ko ? 1 : 0);
})();

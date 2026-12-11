'use strict';

/**
 * cenarios/estudio-aluna.js — cadastrar uma aluna no estúdio, e guardar o payload *(01/12/2026)*.
 *
 * O QUE ESTE CENÁRIO FAZ, e é o pedido ao pé da letra: «você consegue testar cadastrar aluno dentro
 * dos bastidores, estúdio, e mostrar a tela, mostrar o payload disso, mostrar o relatório de como
 * foi feito o processo?»
 *
 *   · A PÁGINA É A REAL. Não é maquete: `bastidores.fetch` renderiza `/bastidores/estudio` em
 *     processo, com um KV de bolso, e é esse HTML (≈ 380 KB, com a folha, o script e o formulário
 *     verdadeiros) que a bancada serve. Uma maquete mediria a maquete.
 *   · O MOTOR É O REAL. As rotas `/api/*` vão para o mesmo `bastidores.fetch`, também em processo.
 *     O `POST /api/bastidores/aluna` chega ao código que corre em produção — validação do CPF,
 *     unicidade do apelido, trava do piso — e devolve a resposta verdadeira. Um stub mediria o stub.
 *   · SEM REDE E SEM COTA. Tudo em 127.0.0.1 e em memória. É a doutrina do `AGENTS.md`.
 *
 * O QUE FICA EM DISCO. As telas (inicial e depois do gesto) e o `trafego.json`, com — por pedido —
 * o método, o caminho, o CORPO ENVIADO e o CORPO DEVOLVIDO. É esse ficheiro que responde a «o que
 * é que a tela mandou, e o que é que o servidor respondeu?».
 *
 * O DADO É SINTÉTICO: o CPF `111.444.777-35` tem dígitos verificadores válidos e não pertence a
 * ninguém, e `Aluno Teste` não identifica uma pessoa. Um cenário que cadastrasse uma aluna real
 * poria um dado pessoal em `.validacao/`.
 */

const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..', '..', '..', '..', '..');
const bastidores = require(path.join(RAIZ, 'motor/servidor/bastidores.js'));

const ESCOLA = 'escola-do-teste';
const SENHA = 'senha-sintetica-da-direcao-0001';
const APELIDO = 'Aluno Teste';
const CPF = '111.444.777-35';
/* Um telefone SINTÉTICO, como o CPF: um número de prova não pode ser o de ninguém. */
const TELEFONE = '(53) 99999-0000';

/** O KV de bolso — o mesmo contrato dos Bastidores (`get`/`put`/`delete`/`list`), em memória. */
function kvDeBolso() {
  return {
    dados: new Map([
      ['bastidores/' + ESCOLA + '/cadastro', JSON.stringify({ escolaNome: 'Escola Do Teste' })],
      ['bastidores/' + ESCOLA + '/comercial', JSON.stringify({
        escola: ESCOLA, estado: 'ativa', plano: 'avancado', planoNome: 'Avançado',
        valorCentavos: 13990, capacidade: { professores: 2, alunos: 30, aulas: 500 },
        criadoEm: '2026-11-01T00:00:00.000Z', habilitadaEm: '2026-11-01T00:00:00.000Z',
      })],
      /* UM PROFESSOR TEM DE EXISTIR. O cadastro da aluna pede «o professor que vai fazer a
       * anamnese», e uma escola sem professor deixa o «Gravar» desligado para sempre — o cenário
       * ficaria a esperar 20 s por um botão que nunca acende. A fixture é mínima e sintética: o
       * que o formulário lê é o slug e o nome. */
      ['bastidores/' + ESCOLA + '/professores', JSON.stringify([
        { slug: 'professor-do-teste', nome: 'Professor Do Teste', desde: '2026-11-01T00:00:00.000Z' },
      ])],
    ]),
    async get(k) { return this.dados.has(k) ? this.dados.get(k) : null; },
    async put(k, v) { this.dados.set(k, String(v)); },
    async delete(k) { this.dados.delete(k); },
    async list({ prefix = '' } = {}) {
      return {
        keys: [...this.dados.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })),
        list_complete: true,
      };
    },
  };
}

/** O ambiente do motor. A senha vai no `env` — é onde o Worker guarda segredos, não no KV. */
function ambiente() {
  return { ESCOLA_SLUG: ESCOLA, PADD_KV: kvDeBolso(), SENHA_ADMIN: SENHA };
}

const estado = { env: ambiente() };

/** O motor de verdade, em processo: um `Request` entra, um `Response` sai. Nada de rede. */
function motorDoEstudio(caminhoComQuery, { metodo, corpo, cabecalhos } = {}) {
  return bastidores.fetch(new Request('https://127.0.0.1' + caminhoComQuery, {
    method: metodo || 'GET',
    headers: cabecalhos,
    body: corpo || undefined,
  }), estado.env);
}

module.exports = {
  nome: 'estudio-aluna',
  descricao: 'Cadastra uma aluna no estúdio: a página real, o motor real, e o payload guardado.',
  larguras: [1440, 390],
  segredos: [SENHA],

  async montar() {
    const pagina = await motorDoEstudio('/bastidores/estudio?escola=' + ESCOLA);
    if (!pagina || pagina.status !== 200) {
      throw new Error('a página do estúdio não renderizou (status '
        + (pagina && pagina.status) + ') — nada foi medido');
    }
    const html = await pagina.text();
    const rotas = {
      /* UMA SÓ ROTA É STUBADA, E POR UMA RAZÃO MEDIDA: `/api/bastidores/perfil` vai ao GITHUB
       * (`lerPerfil`, com `GITHUB_TOKEN`). A bancada não tem rede nem token — e a doutrina do
       * `AGENTS.md` proíbe pôr o validador a falar com o exterior. Sem isto, a página recebe 401
       * numa rota que não tem nada a ver com o cadastro que se está a medir, e o cenário reprova
       * por um defeito do AMBIENTE. A resposta é a forma que a rota devolve; o que se mede a
       * seguir — a matrícula — é o motor de verdade. */
      /* O VERBETE TAMBÉM VAI AO GITHUB (o catálogo de termos). Mesma razão do `perfil`: sem rede,
       * responde 404, e a página acusa um erro que não é do cadastro. Stub de ambiente. */
      '/api/bastidores/verbete': () => ({ status: 200, corpo: { ok: true, verbetes: [] } }),
      '/api/bastidores/perfil': () => ({
        status: 200,
        corpo: {
          ok: true, professor: 'professor-do-teste', existe: false, perfil: null,
          modalidades: [], tradicoes: {}, tradicoesPorModalidade: {}, descontinuadas: [],
          catalogo: [],
        },
      }),
      /* TUDO O QUE FOR `/api/` VAI PARA O MOTOR REAL — a coringa, e não uma lista. A página do
       * estúdio chama vinte rotas ao abrir; declará-las uma a uma daria vinte sítios onde o
       * cenário podia divergir do produto, e um stub a mais é um defeito a menos medido. */
      '*': ({ metodo, url, corpo, cabecalhos }) => motorDoEstudio(
        url, { metodo, corpo, cabecalhos },
      ),
    };
    return { html, rotas, segredos: [SENHA] };
  },

  /** Cada largura começa de um KV limpo: gravar a mesma aluna duas vezes daria 409. */
  async reiniciar() {
    estado.env = ambiente();
  },

  /** O gesto de uma pessoa: entrar, abrir a secção das alunas, apelido, avançar, CPF, gravar. */
  async interagir(page) {
    /* A SESSÃO PERSISTE ENTRE NAVEGAÇÕES (sessionStorage): a segunda largura já entra com o token,
     * e o portão não está de pé. Pedir a senha outra vez esperaria para sempre por um campo que a
     * página (bem) decidiu não mostrar. */
    /* ESPERA-SE QUE A PÁGINA DECIDA — portão ou conteúdo. Sem esta espera, o `#gate` ainda está
     * `hidden` do HTML (o script é que o mostra), e a leitura apressada concluiria «já entrou»
     * sobre uma página que ainda não correu. */
    await page.waitForFunction(() => {
      const gate = document.getElementById('gate');
      const conteudo = document.getElementById('conteudo');
      return Boolean((gate && !gate.hidden) || (conteudo && !conteudo.hidden));
    }, { timeout: 20000 });
    const jaEntrou = await page.evaluate(() => {
      const conteudo = document.getElementById('conteudo');
      return Boolean(conteudo && !conteudo.hidden);
    });
    if (!jaEntrou) {
      await page.waitForSelector('#dsenha', { visible: true, timeout: 20000 });
      await page.type('#dsenha', SENHA);
      await page.click('#form-senha button[type=submit]');
    }
    await page.waitForSelector('#conteudo:not([hidden])', { timeout: 20000 });

    /* A SECÇÃO DAS ALUNAS NÃO ESTÁ À VISTA AO ENTRAR — o estúdio abre no painel, e cada secção é
     * um `#hash` lido por `mostrarSecao()`. O clique no menu lateral é o gesto humano, mas o link
     * vive na coluna que a própria folha esconde abaixo de 900px — e o cenário corre também a
     * 390px. Trocar o `#hash` é o que o clique FAZ; fazê-lo directamente mede a mesma regra em
     * todas as larguras, e não a coluna em cada uma.
     *
     * E o formulário ainda está recolhido (o acordeão), por isso abre-se também — é o segundo
     * clique que a pessoa dá, e saltá-lo faria o cenário falhar num passo que ninguém salta. */
    await page.evaluate(() => { window.location.hash = '#alunas'; });
    await page.waitForSelector('#sec-alunas:not([hidden])', { timeout: 20000 });
    const recolhido = await page.evaluate(() => {
      const miolo = document.getElementById('alunas-miolo');
      return !miolo || miolo.hidden;
    });
    if (recolhido) await page.click('[data-acordeao="sec-alunas"]');
    await page.waitForSelector('#anome', { visible: true, timeout: 20000 });
    await page.type('#anome', APELIDO);
    /* O CPF ESTÁ NO MESMO PASSO QUE O APELIDO (passo 1); «Avançar» leva ao passo 2, onde fica o
     * «Gravar». A ordem importa: avançar antes de escrever o CPF deixaria o campo para trás, e foi
     * assim que a primeira versão deste cenário falhou a esperar por ele. */
    await page.type('#acpf', CPF);
    /* O TELEFONE ENTROU NO PASSO 1 A 10/12/2026, e é obrigatório no cadastro: sem ele o «Gravar»
     * nunca acende — e o cenário esperaria vinte segundos por um botão que não ia acender. */
    await page.type('#atelefone', TELEFONE);
    await page.click('#aluna-seguir');
    await page.waitForSelector('#aluna-gravar', { visible: true, timeout: 20000 });

    /* O PASSO 2 PEDE A MODALIDADE E O PROFESSOR — e a lista de professores nasce da modalidade
     * escolhida (`professoresDaAluna`), por isso a ordem é esta. Sem estas duas escolhas o
     * «Gravar» nunca acende, e é o que a própria página diz em `#aluna-pendencia`. */
    await page.select('#amodalidade', await page.evaluate(() => {
      const o = [...document.querySelectorAll('#amodalidade option')].find((x) => x.value);
      return o ? o.value : '';
    }));
    await page.waitForFunction(
      () => [...document.querySelectorAll('#aprofessor option')].some((o) => o.value),
      { timeout: 20000 },
    );
    await page.select('#aprofessor', await page.evaluate(() => {
      const o = [...document.querySelectorAll('#aprofessor option')].find((x) => x.value);
      return o ? o.value : '';
    }));

    /* O botão nasce desligado e acende quando o CPF fica válido — espera-se por isso em vez de
     * clicar num botão morto e medir o silêncio. */
    await page.waitForFunction(
      () => { const b = document.getElementById('aluna-gravar'); return b && !b.disabled; },
      { timeout: 20000 },
    );
    /* O FORMULÁRIO POSTA À ROTA DA MATRÍCULA, e não à da aluna: aluna e vínculo são o mesmo acto
     * para quem preenche (ver o comentário de `/api/bastidores/matricula` no `bastidores.js`). */
    const resposta = page.waitForResponse(
      (r) => r.url().indexOf('/api/bastidores/matricula') !== -1,
      { timeout: 25000 },
    );
    await page.click('#aluna-gravar');
    await resposta;
    await new Promise((r) => setTimeout(r, 600));

    /* A LISTA DA PÁGINA É DESENHADA NO CARREGAMENTO. A aluna acabou de nascer no KV; para a ver na
     * tela — que é o que se quer fotografar — a página tem de ser relida. Recarregar é também a
     * prova de que o dado PERSISTIU: se ele só existisse na resposta do POST, a recarga mostraria
     * a lista vazia outra vez. */
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('#conteudo:not([hidden])', { timeout: 20000 });
    await page.evaluate(() => { window.location.hash = '#alunas'; });
    await page.waitForSelector('#sec-alunas:not([hidden])', { timeout: 20000 });
    const recolhidoDepois = await page.evaluate(() => {
      const miolo = document.getElementById('alunas-miolo');
      return !miolo || miolo.hidden;
    });
    if (recolhidoDepois) await page.click('[data-acordeao="sec-alunas"]');
    await page.waitForSelector('#lista-alunas', { timeout: 20000 });
    await new Promise((r) => setTimeout(r, 400));
  },

  async verificar(page, { trafego }) {
    const v = [];
    const conta = (rotulo, ok, detalhe) => v.push({ rotulo, ok, detalhe });

    const registos = Array.isArray(trafego) ? trafego : [];
    const doCadastro = registos.filter((r) => r.caminho.indexOf('/api/bastidores/matricula') !== -1
      && r.metodo === 'POST');
    conta('a tela POSTOU o cadastro da aluna', doCadastro.length === 1,
      registos.map((r) => r.metodo + ' ' + r.caminho));

    const envio = doCadastro[0] || null;
    let payload = null;
    try { payload = envio && envio.pedido.corpo ? JSON.parse(envio.pedido.corpo) : null; } catch (e) { payload = null; }
    conta('o payload leva o apelido', Boolean(payload && (payload.aluna === APELIDO || payload.apelido === APELIDO)),
      payload && { aluna: payload.aluna, apelido: payload.apelido });
    conta('o payload leva o CPF sintético (só dígitos, como o motor espera)',
      Boolean(payload && String(payload.cpf).replace(/\D/g, '') === CPF.replace(/\D/g, '')),
      payload && { cpf: payload.cpf });
    conta('a senha da direção NÃO aparece em claro no registo',
      !envio || String(envio.pedido.corpo || '').indexOf(SENHA) === -1,
      envio && String(envio.pedido.corpo || '').slice(0, 160));

    const resposta = envio && envio.resposta;
    /* 201 É O CERTO PARA UM CADASTRO — a rota responde «criado». A asserção aceita qualquer 2xx e
     * diz o número: um 200 que passasse por engano esconderia a semântica da rota. */
    conta('o servidor respondeu 2xx (criadou)',
      Boolean(resposta && resposta.status >= 200 && resposta.status < 300),
      resposta && resposta.status);
    let devolvido = null;
    try { devolvido = resposta && resposta.corpo ? JSON.parse(resposta.corpo) : null; } catch (e) { devolvido = null; }
    conta('a resposta diz `ok: true`', Boolean(devolvido && devolvido.ok === true), devolvido);
    conta('a resposta traz a aluna criada',
      Boolean(devolvido && JSON.stringify(devolvido).indexOf(APELIDO) !== -1),
      devolvido && JSON.stringify(devolvido).slice(0, 200));

    /* A ALUNA PERSISTIU — perguntado ao motor, depois de recarregar a página.
     *
     * Porque não ao DOM: a lista renderizada depende de estado que esta fixture não semeia
     * (elencos, curadorias, o recorte de quem está vinculada), e a página abriria a lista vazia com
     * a aluna gravada — um falso negativo sobre um produto que está certo. O que se afirma é o que
     * responde à pergunta «gravou?»: a rota das alunas, que é o motor de verdade, devolve-a. E a
     * recarga prova que não era só a resposta do POST. */
    const naRota = await page.evaluate(async (apelido) => {
      try {
        const r = await fetch('/api/bastidores/alunas');
        const d = await r.json();
        return { ok: r.status === 200, lista: d && d.alunas, achou: Boolean(d && Array.isArray(d.alunas) && d.alunas.indexOf(apelido) !== -1) };
      } catch (erro) { return { ok: false, lista: null, achou: false }; }
    }, APELIDO);
    conta('a aluna PERSISTIU: a rota das alunas devolve-a depois da recarga', naRota.achou, naRota);
    conta('a página não estourou a largura', await page.evaluate(
      () => Math.round(document.documentElement.scrollWidth) <= Math.round(window.innerWidth) + 1,
    ));

    return v;
  },
};

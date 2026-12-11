'use strict';

/**
 * provar-o-painel-das-salas.js — A OCUPAÇÃO QUE NÃO LIA, E A DISPONIBILIDADE QUE NÃO EXISTIA
 * (04/12/2026).
 *
 * O QUE ELA VIU, na letra: «em bastidores estúdio painel tem as salas […] Ele tá dizendo que a
 * ocupação tá sem leitura das aulas lançadas. Já tem aulas lançadas. E não tá atualizando aqui a
 * sala de aula. […] E aí tem que colocar aqui dentro […] que essa sala, a cortina branca, ela ainda
 * tem horários disponíveis […] Então, nesse horário que tá ocupado, a gente tem uma parte que é
 * ocupação e uma outra que é disponibilidade.»
 *
 * O DEFEITO ERA DE CAMINHO, e não de conta. O painel pedia `/breu/cortina-branca/ciclos.json` e a
 * pasta publicada é `cortina-branca-bale-classico`: desde o §9.6 do PLANO-DE-OCUPACAO, uma Sala com
 * mais de uma faixa compõe a variante com a MODALIDADE ao fim, e o id da Turma continua a ser só a
 * sala. Nenhuma conta a partir do id chega lá — e o painel concluía «o pacote não está no ar»
 * sobre um pacote que está. A lição é a de sempre: procurar onde os ESCRITORES escrevem, e não onde
 * o id sugere.
 *
 * O QUE SE MEDE AQUI, com um ASSETS que lê a árvore publicada do repositório (nada toca no ar):
 *
 *   A. A pasta da sala é encontrada pela regra que a gera — e a leitura sai certa (dadas de
 *      previstas).
 *   B. A ocupação é POR FAIXA: cada faixa com o seu horário e o seu professor.
 *   C. A disponibilidade é o que sobra ENTRE as faixas, no mesmo dia — e diz-se quando não sobra
 *      nada, em vez de inventar uma sala aberta fora do que ela declara.
 *   D. A nota do período que ainda não começou só se escreve quando não há nenhuma aula dada — ela
 *      dizia «zero de 8 é o número certo» com quatro aulas lançadas.
 *
 *   node experimentos/provar-o-painel-das-salas.js
 */

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { execSync } = require('node:child_process');

const RAIZ = path.resolve(__dirname, '..');
const b = require(path.join(RAIZ, 'motor/servidor/bastidores.js'));

let total = 0;
let falhas = 0;
const conferir = (titulo, ok, detalhe) => {
  total += 1;
  if (!ok) falhas += 1;
  console.log(`  ${ok ? 'ok   ' : 'FALHA'} ${titulo}${detalhe === undefined ? '' : `  → ${JSON.stringify(detalhe)}`}`);
};

/* A ÁRVORE PUBLICADA, se estiver montada. Sem ela a prova não mede a leitura — e diz que não
 * mediu, em vez de passar por vacuidade (`.every` sobre uma lista vazia passa). */
const PUB = path.join(RAIZ, 'publicacao');
const temArvore = fs.existsSync(path.join(PUB, 'breu'));
if (!temArvore) {
  console.log('  NÃO FEITO — `publicacao/breu` não está montada (rode `tools/montar-publicacao.js breu`).');
  process.exit(2);
}

/* O ASSETS falso: lê a árvore publicada, e é o mesmo caminho que o Worker percorre.
 *
 * Ele responde `text()` E `json()` porque os dois leitores existem: o painel das salas pede o JSON,
 * e o contador (`lerCiclosDaEscola`) pede o TEXTO e faz o `JSON.parse` ele mesmo. Um ASSETS de
 * bancada com só uma das duas metades não mede o segundo leitor — devolvia 200 sem corpo, e o
 * contador concluía «esta turma não tem pacote». Foi assim que esta prova passou a medir a
 * franquia: com a metade que faltava. */
const ASSETS = {
  fetch: async (url) => {
    const u = new URL(url);
    const alvo = path.join(PUB, decodeURIComponent(u.pathname));
    if (!alvo.startsWith(PUB) || !fs.existsSync(alvo)) {
      return { ok: false, status: 404, json: async () => ({}), text: async () => '' };
    }
    const corpo = fs.readFileSync(alvo, 'utf8');
    return { ok: true, status: 200, json: async () => JSON.parse(corpo), text: async () => corpo };
  },
};
const env = { PACOTE_PARTILHADO: 'sim', ESCOLA_SLUG: 'breu', ASSETS };

/* A SALA COMO O PAINEL A RECEBE — o formato é o da curadoria (`/api/bastidores/turmas`): duas
 * faixas, com professores e modalidades diferentes, e períodos declarados. */
const SALA = {
  id: 'cortina-branca',
  nome: 'Cortina branca',
  modalidade: 'Balé clássico',
  dias: ['seg', 'qua', 'sex'],
  horarios: { seg: '10:00', qua: '10:00', sex: '10:00' },
  duracaoMin: 45,
  periodoInicio: '2026-12-09',
  periodoFim: '2026-12-25',
  faixas: [
    { id: 'f1', dias: ['seg', 'qua', 'sex'], horarios: { seg: '10:00', qua: '10:00', sex: '10:00' },
      duracaoMin: 45, periodoInicio: '2026-12-09', periodoFim: '2026-12-25',
      modalidade: 'Balé clássico', professor: 'demi-plie' },
    { id: 'f2', dias: ['seg', 'qua', 'sex'], horarios: { seg: '10:45', qua: '10:45', sex: '10:45' },
      duracaoMin: 75, periodoInicio: '2026-12-09', periodoFim: '2026-12-25',
      modalidade: 'Balé clássico', professor: 'cupe-bom' },
  ],
};

/* A TURMA QUE RESERVA A FAIXA (09/12/2026) — e é ela que decide a ocupação.
 *
 * A versão anterior desta prova passava a sala sem curadoria nenhuma, e a ocupação saía do campo
 * `professor` de cada faixa. Foi assim que o painel mostrou «10:45–12:00 · cupe-bom» debaixo da
 * ocupação quando não havia turma nenhuma naquele horário — o defeito que ela viu a 09/12/2026.
 * O `PLANO-DE-OCUPACAO.md` §9.5 já dizia qual é a regra: «qual faixa esta turma ocupa | Turma».
 * A prova passa a semear a Turma, que é como o painel lê a ocupação a sério. */
const TURMA_DA_FAIXA_1 = {
  id: 'demi-plie-bale-classico-cortina-branca',
  professor: 'demi-plie', modalidade: 'Balé clássico',
  faixa: 'f1', turmas: ['Cortina branca'], substituidaPor: null,
};

const painelDe = (sala, curadorias) => b.painelDoEstudio({
  env, escola: 'breu', aluns: [], profs: [], dono: '',
  trms: [sala], linhas: [], matriculasDaEscola: [], dadosDaEscola: {},
  curadorias: curadorias === undefined ? [TURMA_DA_FAIXA_1] : curadorias,
});

(async () => {
  console.log('O painel das salas — a ocupação que lê, e a disponibilidade que se pode afirmar');

  /* A. A LEITURA */
  const p = await painelDe(SALA);
  const s = p.salas[0];
  conferir('a sala é uma só, e é a que se passou', p.salas.length === 1 && s.nome === 'Cortina branca',
    p.salas.map((x) => x.nome));
  conferir('a pasta do pacote é a que os escritores compõem — com a modalidade ao fim',
    s.pasta === 'cortina-branca-bale-classico', s.pasta);
  conferir('…e por isso a leitura das aulas lançadas existe, em vez de «sem leitura»',
    typeof s.dadas === 'number' && s.dadas > 0 && s.previstas > 0, { dadas: s.dadas, previstas: s.previstas });

  /* B. A OCUPAÇÃO, POR FAIXA */
  conferir('a ocupação épor faixa: as duas faixas da sala aparecem, com o seu horário',
    Array.isArray(s.faixas) && s.faixas.length === 2
    && s.faixas[0].inicio === '10:00' && s.faixas[1].inicio === '10:45',
    s.faixas.map((f) => f.rotulo));
  /* A FAIXA RESERVADA DIZ QUEM A OCUPA; A NÃO RESERVADA NÃO (09/12/2026).
   *
   * É a correcção dela, na letra: «das 10 e 45 às 12, ela não está ocupada, é não ocupação. Então
   * ela tem que estar do lado direito.» A f2 tem o nome de um professor escrito pela SALA, e
   * nenhuma turma a reservou: o nome viaja em `declara`, e `ocupada` é falso. */
  conferir('…e a faixa que uma turma reserva diz quem a ocupa',
    s.faixas[0].ocupada === true && s.faixas[0].professor === 'demi-plie',
    { ocupada: s.faixas[0].ocupada, professor: s.faixas[0].professor });
  conferir('…e a faixa que NENHUMA turma reserva não é ocupação, mesmo tendo professor escrito',
    s.faixas[1].ocupada === false && s.faixas[1].professor === null && s.faixas[1].declara === 'cupe-bom',
    { ocupada: s.faixas[1].ocupada, professor: s.faixas[1].professor, declara: s.faixas[1].declara });
  /* O CONTROLO POSITIVO — sem ele, a asserção acima passaria com a regra a recusar tudo. */
  const p2faixas = await painelDe(SALA, [TURMA_DA_FAIXA_1, Object.assign({}, TURMA_DA_FAIXA_1,
    { id: 'cupe-bom-bale-classico-cortina-branca', professor: 'cupe-bom', faixa: 'f2' })]);
  conferir('…e quando a segunda faixa É reservada, ela passa a ocupação',
    p2faixas.salas[0].faixas[1].ocupada === true
    && p2faixas.salas[0].faixas[1].professor === 'cupe-bom',
    p2faixas.salas[0].faixas[1]);

  /* B2. DUAS COLUNAS, E A DATA NÃO SE REPETE (04/12/2026)
   *
   * «Vamos dividir esse bloco das salas em dois blocos […] o que é de ocupação fica do lado
   * esquerdo, e o que é de disponibilidade fica tudo do lado direito.» E o defeito que a levou
   * até lá: «você colocou duas vezes a data, segunda, quarta e sexta das 10 às 10h45 […] já tá
   * escrito isso ali em cima».
   *
   * Mede-se no HTML: as duas colunas existem; a coluna da ocupação tem a barra e as faixas
   * ocupadas; a da disponibilidade tem os horários livres; e os dias da semana aparecem UMA vez
   * no cartão (no ritmo), e não outra vez em cada faixa. */
  {
    const htmlB = b.painelInicial(p);
    const iOcup = htmlB.indexOf('sala-coluna');
    conferir('o cartão da sala tem as DUAS colunas — ocupação e disponibilidade',
      /sala-colunas/.test(htmlB) && (htmlB.match(/sala-coluna/g) || []).length >= 2
      && /Disponibilidade/.test(htmlB), null);
    const esquerda = htmlB.slice(iOcup, htmlB.indexOf('Disponibilidade'));
    const direita = htmlB.slice(htmlB.indexOf('Disponibilidade'));
    conferir('…a ocupação fica à esquerda, com a barra e as faixas ocupadas',
      /<progress class="cota"/.test(esquerda) && /10:00–10:45/.test(esquerda), null);
    conferir('…e a direita é só disponibilidade',
      !/<progress/.test(direita) && !/10:00–10:45/.test(direita), null);
    /* A FAIXA SEM TURMA DESCE PARA A DIREITA (09/12/2026) — é a correcção dela, medida no HTML. */
    conferir('…e a faixa que nenhuma turma reserva aparece à DIREITA, como livre',
      /10:45–12:00/.test(direita) && /livre/.test(direita) && !/10:45–12:00/.test(esquerda), null);
    conferir('…e o nome que a sala escreveu nela não a faz parecer ocupada',
      /declarada para cupe-bom/.test(direita), null);
    conferir('…e a faixa ocupada NÃO repete os dias que o ritmo já disse',
      /10:00–10:45 · demi-plie/.test(esquerda)
      && (esquerda.match(/seg, qua, sex/g) || []).length === 0, null);
  }

  /* B2b. A NOTA DEBAIXO DO NÚMERO NÃO REPETE O NÚMERO (09/12/2026).
   *
   * «Duas salas, embaixo duas salas. Um elenco e embaixo tá escrito TAMI entre parênteses 2. […]
   * Eu não entendi esse 2 entre parênteses. […] Não faz sentido isso existir.»
   *
   * Duas coisas erradas na mesma fila: a nota das salas repetia o algarismo que estava por cima, e
   * a dos elencos encostava ao NOME um número que é de ALUNAS, sem dizer de quê — e que já está
   * escrito, com nome, no cartão «Os elencos». Mede-se o texto das notas, uma a uma. */
  {
    const comElenco = await painelDe(SALA);
    comElenco.elencos = [{ nome: 'Tami', pessoas: 2, professor: 'demi-plie',
      atualizada: '2026-12-04T10:59:56.034Z' }];
    const htmlC = b.painelInicial(comElenco);
    const notaDe = (rotulo) => {
      const m = new RegExp('painel-numero-k">' + rotulo + '</span>(?:<span class="painel-numero-nota">([^<]*)</span>)?').exec(htmlC);
      return m ? (m[1] || '') : '(cartão ausente)';
    };
    conferir('a nota do cartão dos elencos traz o NOME, e não um algarismo entre parênteses',
      notaDe('Elencos') === 'Tami', notaDe('Elencos'));
    conferir('…e o número de alunas não se encosta ao nome na fila dos números',
      !/\(\d+\)/.test(htmlC), (htmlC.match(/\(\d+\)/g) || []).slice(0, 4));
    conferir('a nota do cartão das salas não repete o número que está por cima',
      notaDe('Salas') === '', notaDe('Salas'));
    conferir('…e o número de alunas do elenco continua onde é NOMEADO, no cartão «Os elencos»',
      /Tami<\/strong><span class="sub">2 alunas/.test(htmlC), null);
    /* O CONTROLE POSITIVO: com uma sala substituída, a nota das salas acrescenta o que o número
     * não diz — e é por isso que ela existe. Sem esta asserção, apagar a nota passaria. */
    const comSub = await painelDe(SALA);
    comSub.salasRegistos = 3;
    conferir('…e quando há sala substituída, a nota diz a DIFERENÇA, que o número não diz',
      /1 vigente · 2 substituídas/.test(b.painelInicial(comSub)), null);
  }

  /* B3. A GEOMETRIA — «TAM sem espaço duas alunas» (04/12/2026).
   *
   * A marcação estava certa e o texto estava colado: `<strong>TAM</strong><span>2 alunas</span>`
   * são dois vizinhos inline sem espaço entre eles. Nenhuma asserção de TEXTO apanha isso — é
   * preciso medir a caixa. E é a terceira vez nesta semana que o defeito mora no desenho e não no
   * dado, por isso mede-se com navegador, como manda a casa: `http.createServer` numa porta
   * efémera, a folha servida, o HTML do painel, e o Puppeteer a olhar para os retângulos. */
  {
    let puppeteer = null;
    let chrome = null;
    try {
      const MARP = path.join(execSync('npm root -g').toString().trim(), '@marp-team/marp-cli');
      puppeteer = require(path.join(MARP, 'node_modules', 'puppeteer-core'));
      chrome = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/google-chrome-stable']
        .find((x) => fs.existsSync(x));
    } catch { /* sem puppeteer: a asserção é NÃO EXECUTADA, e diz-se */ }
    if (!puppeteer || !chrome) {
      console.log('  NÃO EXECUTADO  a geometria do painel — puppeteer ou Chrome não encontrado');
    } else {
      const folha = fs.readFileSync(path.join(RAIZ, 'tools/templates/ciclo.css'), 'utf8');
      const corpo = b.painelInicial(p);
      const srv = http.createServer((req, res) => {
        if (req.url.startsWith('/assets/style.css')) {
          res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' }); res.end(folha); return;
        }
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        res.end('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">'
          + '<link rel="stylesheet" href="/assets/style.css"></head><body>'
          /* O PAINEL VAI DENTRO DE UM BLOCO: a `main` da folha é uma GRADE, e os três `.caixa`
           * do painel (identidade, salas, elencos) ficariam lado a lado como colunas automáticas —
           * uma geometria que não é a da página dos Bastidores. Na página eles são filhos de um
           * contentor de bloco, e é isso que aqui se reproduz. */
          + '<main style="width:1000px"><div>' + corpo + '</div></main></body></html>');
      });
      await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
      const nav = await puppeteer.launch({ executablePath: chrome, headless: 'new',
        args: ['--no-sandbox', '--disable-dev-shm-usage'] });
      try {
        const pg = await nav.newPage();
        await pg.setViewport({ width: 1280, height: 900 });
        await pg.goto(`http://127.0.0.1:${srv.address().port}/`, { waitUntil: 'load' });
        const geom = await pg.evaluate(() => {
          const folga = (a, b2) => {
            if (!a || !b2) return null;
            const x = a.getBoundingClientRect();
            const y = b2.getBoundingClientRect();
            return Math.round(y.left - x.right);
          };
          const linhas = [...document.querySelectorAll('.painel-linha')];
          const ident = document.querySelector('.identidade-do-painel');
          /* SÓ CONTA A LINHA QUE NÃO QUEBROU: quando o texto não cabe, o `.sub` desce à linha
           * seguinte e a distância horizontal fica negativa — isso é o `flex-wrap` a trabalhar, e
           * não duas palavras coladas. O que se mede é o espaço na MESMA linha de base.
           *
           * A MESMA LINHA É SOBREPOSIÇÃO VERTICAL, E NÃO `top` IGUAL (11/12/2026). O guarda era
           * `|x.top − y.top| < 2`, e isso só vale enquanto os dois lados têm o MESMO corpo — o que
           * deixou de ser verdade quando o `.sub` passou a ser desenhado pela folha (é menor, e a
           * linha de base alinha corpos de alturas diferentes com topos diferentes). A asserção
           * reprovou sobre uma página CORRECTA: dois textos na mesma linha, com ar entre eles, e
           * topos distintos por serem de corpos distintos. O que a asserção quer dizer é «não se
           * colam, e não quebraram» — e a pergunta certa para isso é se as duas caixas se
           * sobrepõem na vertical. */
          const naMesmaLinha = (a2, b3) => {
            if (!a2 || !b3) return null;
            const x = a2.getBoundingClientRect();
            const y = b3.getBoundingClientRect();
            const sobrepoem = x.top < y.bottom && y.top < x.bottom;
            return sobrepoem ? Math.round(y.left - x.right) : null;
          };
          return {
            identidade: naMesmaLinha(ident && ident.querySelector('strong'),
              ident && ident.querySelector('.sub')),
            linhas: linhas.map((l) => naMesmaLinha(l.querySelector('strong'),
              l.querySelector('.sub, .selo'))).filter((x) => x !== null),
            larguraDaColuna: Math.round((document.querySelector('.sala-coluna') || { getBoundingClientRect: () => ({ width: 0 }) })
              .getBoundingClientRect().width),
          };
        });
        conferir('o nome da escola e o responsável ficam com ar entre um e outro',
          geom.identidade !== null && geom.identidade >= 3, geom.identidade);
        conferir('…e o mesmo em cada linha: o nome e a nota não se colam',
          geom.linhas.length > 0 && geom.linhas.every((d) => d >= 3), geom.linhas);
        const duas = await pg.evaluate(() => {
          const c = document.querySelector('.sala-colunas');
          const cols = [...document.querySelectorAll('.sala-coluna')];
          return c && cols.length >= 2
            ? { esquerda: Math.round(cols[0].getBoundingClientRect().left),
              direita: Math.round(cols[1].getBoundingClientRect().left),
              barra: Math.round((c.querySelector('progress') || { getBoundingClientRect: () => ({ width: 0 }) })
                .getBoundingClientRect().width),
              coluna: Math.round(cols[0].getBoundingClientRect().width) }
            : null;
        });
        conferir('…as duas colunas estão uma ao lado da outra, na mesma linha',
          !!duas && duas.direita > duas.esquerda, duas);
        conferir('…e a barra da ocupação ocupa a coluna dela, não metade do cartão',
          !!duas && duas.coluna > 0 && duas.barra / duas.coluna > 0.8, duas);
      } finally {
        await nav.close();
        srv.close();
      }
    }
  }

  /* C. A DISPONIBILIDADE — o que sobra entre as faixas */
  const html = b.painelInicial(p);
  /* COM AS DUAS FAIXAS RESERVADAS, não sobra nada — e a tela diz isso sem inventar um horário. */
  const htmlCheio = b.painelInicial(await painelDe(SALA, [TURMA_DA_FAIXA_1,
    Object.assign({}, TURMA_DA_FAIXA_1,
      { id: 'cupe-bom-bale-classico-cortina-branca', professor: 'cupe-bom', faixa: 'f2' })]));
  conferir('com as duas faixas reservadas, a tela DIZ que não há intervalo livre — e não inventa',
    /Disponibilidade — sem intervalo livre/.test(htmlCheio)
    && /Fora das faixas a sala não declara horário/.test(htmlCheio), null);

  const comFolga = JSON.parse(JSON.stringify(SALA));
  comFolga.faixas[1].horarios = { seg: '14:00', qua: '14:00', sex: '14:00' };
  comFolga.faixas[1].duracaoMin = 60;
  const p2 = await painelDe(comFolga);
  const s2 = p2.salas[0];
  conferir('com uma faixa às 14:00, o intervalo das 10:45 às 14:00 é o que fica livre',
    s2.livres.length === 1 && s2.livres[0].inicio === '10:45' && s2.livres[0].fim === '14:00',
    s2.livres);
  conferir('…e os três dias do mesmo intervalo contam-se numa linha, e não em três',
    s2.livres[0].dias.length === 3 && s2.livres[0].rotulo === 'seg, qua, sex · 10:45–14:00',
    s2.livres[0].rotulo);
  const html2 = b.painelInicial(p2);
  conferir('…e a tela mostra o intervalo com a palavra «livre»',
    /seg, qua, sex · 10:45–14:00<\/strong> <span class="selo livre">livre/.test(html2), null);

  /* D. A NOTA DO PERÍODO — só quando é verdade */
  conferir('com aulas dadas de um período que ainda não começou, a nota do «zero» NÃO se escreve',
    !/zero de \d+ é o número certo/.test(html), null);
  /* A NOTA É REGRA DE DESENHO, e por isso mede-se no desenho: um pacote com oito aulas previstas,
   * nenhuma lançada e um período no futuro. (Pela árvore publicada não há esse caso — o único
   * pacote montado tem quatro lançadas —, e um caso que não existe não se inventa no disco.) */
  const semDadas = { escola: 'breu', nome: 'Breu', responsavel: null, alunas: 0, professores: 0,
    salas: [{ nome: 'Sala futura', modalidade: 'Balé clássico', dias: [], horarios: {},
      duracaoMin: 45, periodoInicio: '2030-01-01', periodoFim: '2030-02-01',
      previstas: 8, dadas: 0, pasta: 'sala-futura', faixas: [], livres: [] }],
    elencos: [], modalidades: [] };
  const html3 = b.painelInicial(semDadas);
  conferir('…e escreve-se quando não há nenhuma: é aí que o zero precisa de explicação',
    /zero de 8 é o número certo/.test(html3), null);

  /* E. A FRANQUIA QUE NÃO CONTAVA, COM O MESMO PACOTE À FRENTE (04/12/2026).
   *
   * Ela viu as duas telas discordarem sobre a MESMA escola no MESMO instante: o painel das salas
   * dizia «5 de 8 aulas», e a barra da franquia, no contrato logo abaixo, dizia «o consumo deste mês
   * ainda não é contado». Não eram duas contas — era uma só a ler a chave errada. `curadorias` e
   * `turmas` são chaves diferentes, e é a segunda que declara a Sala com as suas faixas e a sua
   * modalidade; sem ela a reconciliação não achava ciclo nenhum e a contagem saía `null`.
   *
   * Mede-se com o KV de memória onde as salas vivem SÓ em `turmas` e `curadorias` está ausente — que
   * é a forma do KV a sério. Sem a correcção, este caso reprova com `processadas: null`. */
  {
    const mapa = new Map();
    mapa.set('bastidores/breu/turmas', JSON.stringify([SALA]));
    mapa.set('bastidores/breu/cadastro', JSON.stringify({ escolaNome: 'Breu' }));
    mapa.set('bastidores/breu/comercial', JSON.stringify({ plano: 'basico' }));
    const kvDeMemoria = {
      get: async (k) => (mapa.has(k) ? mapa.get(k) : null),
      put: async (k, v) => { mapa.set(k, v); },
    };
    const dados = await b.dadosDaEscolaParaAProducao(env, kvDeMemoria, 'breu');
    const c = dados && dados.situacao && dados.situacao.contadorDoMes;
    conferir('as salas vivem em `turmas`: a contagem do mês passa a existir',
      Boolean(c) && c.processadas != null, c && { processadas: c.processadas, franquia: c.franquia });
    const dadas = Number(p.salas[0] && p.salas[0].dadas) || 0;
    conferir('…e o número é o MESMO que o painel das salas mostrou',
      Boolean(c) && dadas > 0 && c.processadas === dadas, { contador: c && c.processadas, painel: dadas });
    conferir('…com a franquia do plano base, a percentagem e a renovação',
      Boolean(c) && c.franquia === 130 && c.percentagem != null && Boolean(c.renovaEm),
      c && { franquia: c.franquia, percentagem: c.percentagem, renovaEm: c.renovaEm });
    const barra = require(path.join(RAIZ, 'motor/servidor/franquia-do-mes.js'))
      .blocoDaFranquiaDoMes(dados.situacao);
    conferir('…e a barra DESENHA, em vez de dizer que não é contado',
      /<progress class="cota"/.test(barra) && !/ainda não é contado/.test(barra), null);
    conferir('…e a cópia de factos fica gravada para o financeiro da raiz ler',
      Boolean(mapa.get('bastidores/breu/aulas-processadas')), null);
  }

  console.log(falhas
    ? `\nFALHOU — ${total - falhas} ok, ${falhas} falha(s).`
    : `\nTUDO CERTO — ${total} asserções: a sala encontra o seu pacote pela pasta que os escritores `
      + 'compõem, a ocupação é por faixa com quem a ocupa, a disponibilidade é o intervalo que sobra '
      + 'entre as faixas — e, quando não sobra nenhum, a tela di-lo em vez de inventar.');
  process.exit(falhas ? 1 : 0);
})();

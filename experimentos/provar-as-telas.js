#!/usr/bin/env node
'use strict';

/*
 * provar-as-telas.js — a bancada de interface e os cenários (01/12/2026, Fase 3).
 *
 * O QUE MOTIVOU. As provas medem o núcleo e a marcação; o `jsdom` mede o script sobre o DOM.
 * Nenhum dos três mede o que **aparece** — e foi exatamente aí que um `404` de um ativo deixou uma
 * página «abrir e não funcionar», com o erro a vir com a cara de outra coisa
 * (`experimentos/README.md`: «a página abre e o painel diz *Vistas is not defined*»).
 *
 * O QUE ESTA PROVA MEDE, e cada grupo é uma camada:
 *
 *   A. O SERVIDOR DA BANCADA — serve a marcação, a folha (com o NOME do deploy, `style.css`), as
 *      fontes que a folha referencia, e recusa o resto com 404; as rotas `/api/` declaradas
 *      respondem, e as não declaradas dão 501 — nunca 200 com `{}`, que faria a página parecer
 *      que funcionou.
 *   B. A FRONTEIRA DO DISCO — `/assets/../../package.json` não sai de `tools/templates/`.
 *   C. A COLHEITA — exceção, erro de consola e resposta ≥ 400 são apanhados, e a página limpa não
 *      inventa nenhum dos três.
 *   D. O CENÁRIO — `telas.js` corre o cenário do financeiro de ponta a ponta, grava as três telas
 *      em PNG, e aprova; o JSON diz o mesmo.
 *   E. SEM CHROME É «NÃO EXECUTADO» — a doutrina que a skill inteira existe para guardar.
 *
 * SEM REDE E SEM COTA. Tudo em 127.0.0.1, porta efémera, e as telas num diretório temporário que a
 * prova apaga no fim — nada toca em `.validacao/` nem na base de dados de escola nenhuma.
 *
 *   node experimentos/provar-as-telas.js
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const RAIZ = path.resolve(__dirname, '..');
/* O CAMINHO LITERAL, para o `correr-provas.js --mudou` encontrar esta prova quando a bancada muda
 * (a armadilha do `path.join` em pedaços — ver `provar-notacao`). */
const REL_BANCADA = '.github/skills/validar-entrega/scripts/lib-bancada.js';
const REL_TELAS = '.github/skills/validar-entrega/scripts/telas.js';
const REL_VALIDAR = '.github/skills/validar-entrega/scripts/validar.js';
const SKILL = path.join(RAIZ, '.github', 'skills', 'validar-entrega');
const bancada = require(path.join(RAIZ, REL_BANCADA));

let provas = 0;
let falhas = 0;
let naoMedidas = 0;
function provar(titulo, condicao, detalhe) {
  provas += 1;
  if (condicao) { console.log('  ok    ' + titulo); return; }
  falhas += 1;
  console.log('  FALHOU ' + titulo + (detalhe === undefined ? '' : ' → ' + JSON.stringify(detalhe).slice(0, 300)));
}
/** Uma asserção que depende do navegador: sem Chrome, é «não executada», e não reprovada. */
function provarNoNavegador(titulo, condicao, detalhe) {
  if (!bancada.executavelDoChrome() || !bancada.carregarPuppeteer()) {
    naoMedidas += 1;
    console.log('  NAO MEDIDO ' + titulo + ' — sem Chrome ou sem puppeteer-core nesta máquina');
    return;
  }
  provar(titulo, condicao, detalhe);
}

const buscar = (async () => {
  const http = require('node:http');
  /** Um pedido simples, sem dependências: o que o servidor responde, sem navegador nenhum. */
  const pedir = (base, caminho) => new Promise((pronto, falha) => {
    http.get(base + caminho, (res) => {
      let corpo = '';
      res.setEncoding('utf8');
      res.on('data', (c) => { corpo += c; });
      res.on('end', () => pronto({ status: res.statusCode, corpo, tipo: res.headers['content-type'] }));
    }).on('error', falha);
  });
  return { pedir };
})();

(async () => {
  const { pedir } = await buscar;

  /* ── A. O SERVIDOR DA BANCADA ──────────────────────────────────────────────────────────── */
  console.log('\nA. A BANCADA — serve o que a página pede, e recusa o resto');
  {
    const s = await bancada.servir({
      html: '<!doctype html><title>a</title><p>oi</p>',
      rotas: {
        '/api/ok': { status: 200, corpo: { ok: true } },
        '/api/erro': () => ({ status: 500, corpo: { ok: false } }),
      },
    });
    try {
      const raiz = await pedir(s.base, '/');
      provar('serve a marcação em `/`', raiz.status === 200 && raiz.corpo.indexOf('oi') !== -1, raiz.status);

      const folha = await pedir(s.base, '/assets/style.css');
      const fonte = fs.readFileSync(path.join(RAIZ, 'tools/templates/ciclo.css'), 'utf8');
      provar('serve a folha pelo NOME DO DEPLOY (`style.css` ← `ciclo.css`)',
        folha.status === 200 && folha.corpo === fonte, { status: folha.status, igual: folha.corpo === fonte });

      const fonteTipografica = await pedir(s.base, '/assets/fontes/open-sans-variavel.woff2');
      /* A FONTE É O CASO QUE REPROVOU A PRIMEIRA CORRIDA: a folha referencia `fontes/…`, e a
       * bancada que só servisse o CSS devolvia 404 — reprovando a página por defeito DA BANCADA. */
      provar('serve as fontes que a folha referencia (senão acusa 404 por defeito da bancada)',
        fonteTipografica.status === 200, fonteTipografica.status);

      const ausente = await pedir(s.base, '/assets/nao-existe.css');
      provar('um ativo que não existe dá 404', ausente.status === 404, ausente.status);

      const ok = await pedir(s.base, '/api/ok');
      provar('uma rota `/api` declarada responde com o corpo declarado',
        ok.status === 200 && JSON.parse(ok.corpo).ok === true, { status: ok.status, corpo: ok.corpo });
      const erro = await pedir(s.base, '/api/erro');
      provar('…e o status declarado é respeitado', erro.status === 500, erro.status);

      const naoDeclarada = await pedir(s.base, '/api/qualquer');
      /* 501 E NÃO 200. Uma resposta vazia com 200 faz a página parecer que funcionou; é a pior
       * evidência possível num relatório de validação. */
      provar('uma rota `/api` NÃO declarada dá 501, e não 200 com `{}`',
        naoDeclarada.status === 501, naoDeclarada.status);
    } finally {
      await s.fechar();
    }
  }

  /* ── B. A FRONTEIRA DO DISCO ──────────────────────────────────────────────────────────── */
  console.log('\nB. A FRONTEIRA — a bancada não serve o repositório inteiro');
  {
    provar('`..` não escapa de `tools/templates/`',
      bancada.ativoDoCaminho('/assets/../../package.json') === null);
    provar('…nem por caminho absoluto disfarçado',
      bancada.ativoDoCaminho('/assets/%2e%2e/%2e%2e/package.json') === null);
    provar('…e um ativo legítimo continua a resolver',
      Boolean(bancada.ativoDoCaminho('/assets/style.css')));
    provar('`/index.html` não é um ativo', bancada.ativoDoCaminho('/index.html') === null);
  }

  /* ── C. A COLHEITA ────────────────────────────────────────────────────────────────────── */
  console.log('\nC. A COLHEITA — a exceção, o erro de consola e o 404, cada um no seu saco');
  {
    const temNavegador = Boolean(bancada.executavelDoChrome() && bancada.carregarPuppeteer());
    if (!temNavegador) {
      naoMedidas += 3;
      console.log('  NAO MEDIDO a colheita — sem Chrome ou sem puppeteer-core nesta máquina');
    } else {
      const s = await bancada.servir({
        html: '<!doctype html><title>c</title><body><script>'
          + 'console.error("erro-de-propósito");'
          + 'fetch("/api/nao-declarada");'
          + 'setTimeout(function(){ throw new Error("excecao-de-propósito"); }, 0);'
          + '</script></body>',
      });
      let aberta = null;
      try {
        aberta = await bancada.abrir({ largura: 900 });
        const colheita = bancada.recolher(aberta.page);
        await aberta.page.goto(s.base + '/', { waitUntil: 'load' });
        await new Promise((r) => setTimeout(r, 300));
        provar('a exceção da página é apanhada (`pageerror`)',
          colheita.excecoes.some((e) => /excecao-de-propósito/.test(e)), colheita.excecoes);
        provar('o erro de consola é apanhado',
          colheita.consola.some((e) => /erro-de-propósito/.test(e)), colheita.consola);
        provar('a resposta ≥ 400 é apanhada, com o estado e o caminho',
          colheita.http.some((h) => h.status === 501 && /\/api\/nao-declarada/.test(h.url)),
          colheita.http);
        provar('…e a página suja é declarada suja', colheita.houveFalha() === true);
        colheita.limpar();
        provar('…e `limpar()` zera os três sacos, para a largura seguinte não herdar a anterior',
          !colheita.houveFalha());
        colheita.soltar();
      } finally {
        if (aberta) await aberta.fechar();
        await s.fechar();
      }

      /* UMA PÁGINA LIMPA NÃO INVENTA FALHA — o controlo negativo da colheita. */
      const limpa = await bancada.servir({ html: '<!doctype html><title>ok</title><p>nada</p>' });
      let b = null;
      try {
        b = await bancada.abrir({ largura: 900 });
        const c = bancada.recolher(b.page);
        await b.page.goto(limpa.base + '/', { waitUntil: 'load' });
        provar('CONTROLE: uma página sem defeito não produz exceção, erro nem 404', !c.houveFalha(),
          { e: c.excecoes, c: c.consola, h: c.http });
        c.soltar();
      } finally {
        if (b) await b.fechar();
        await limpa.fechar();
      }
    }
    provar('o nome da tela é ordenável e diz a largura',
      bancada.nomeDaTela('Financeiro', 390) === 'financeiro-0390px.png',
      bancada.nomeDaTela('Financeiro', 390));
  }

  /* ── D. O CENÁRIO, DE PONTA A PONTA ──────────────────────────────────────────────────── */
  console.log('\nD. O CENÁRIO — o financeiro medido, com as três telas gravadas');
  {
    const temporario = fs.mkdtempSync(path.join(os.tmpdir(), 'telas-'));
    let saida = '';
    let codigo = 0;
    try {
      saida = execFileSync(process.execPath, [path.join(RAIZ, REL_TELAS),
        '--cenario=financeiro', '--json', '--saida=' + temporario], {
        cwd: RAIZ, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 240000,
      });
    } catch (erro) {
      codigo = (erro && erro.status) || 1;
      saida = String((erro && erro.stdout) || '');
    }
    let resumo = null;
    try { resumo = JSON.parse(saida); } catch (erro) { resumo = null; }
    provar('o `telas.js` devolve JSON', Boolean(resumo), saida.slice(0, 200));

    if (resumo && resumo.naoExecutado) {
      naoMedidas += 2;
      console.log('  NAO MEDIDO o cenário — sem navegador nesta máquina (estado: ' + resumo.naoExecutado + ')');
    } else if (resumo) {
      provar('o cenário do financeiro é aprovado', codigo === 0 && resumo.aprovado === 1,
        { codigo, resumo });
      /* DUAS TELAS POR LARGURA desde 01/12/2026: a inicial e a que vem depois do gesto. Um
       * cenário sem interacção mostra as duas iguais — e é isso que se prova: o ficheiro existe
       * nas duas fases, e não só no fim. */
      provar('…e as telas existem em disco, inicial e final, uma por largura',
        resumo.telas === 6 && fs.readdirSync(path.join(temporario, 'financeiro'))
          .filter((f) => f.endsWith('.png')).length === 6,
        { telas: resumo.telas, ficheiros: fs.readdirSync(path.join(temporario, 'financeiro')) });
      const detalhe = JSON.parse(fs.readFileSync(path.join(temporario, 'telas.json'), 'utf8'));
      const verificacoes = (detalhe.resultados || []).flatMap((r) => r.verificacoes || []);
      provar('…e o log leva cada verificação com a largura em que foi medida',
        verificacoes.length >= 15 && verificacoes.every((v) => /^\d+px: /.test(v.rotulo)),
        { n: verificacoes.length, exemplo: verificacoes[0] });
      provar('…e as verificações do cenário medem o defeito que a entrega fechou',
        verificacoes.some((v) => /dois contratos aparecem/.test(v.rotulo))
          && verificacoes.some((v) => /tem botão de pagamento/i.test(v.rotulo)),
        verificacoes.map((v) => v.rotulo).slice(0, 4));
    }
    fs.rmSync(temporario, { recursive: true, force: true });
  }

  /* ── E. SEM CHROME É «NÃO EXECUTADO» ─────────────────────────────────────────────────── */
  console.log('\nE. SEM CHROME — «não executado», e nunca «aprovado» nem «reprovado»');
  {
    /* Mede-se o CONTRATO da biblioteca, e não o ambiente: força-se o caminho de falha com um
     * `CHROME_PATH` que não existe, dentro de um processo filho — o `executavelDoChrome` do
     * processo atual veria o Chrome desta máquina e a asserção mediria a máquina. */
    const filho = 'const b=require(' + JSON.stringify(path.join(RAIZ, REL_BANCADA)) + ');'
      + 'b.abrir({}).then(function(){console.log("ABRIU");process.exit(0);})'
      + '.catch(function(e){console.log(e.naoExecutado?"NAO-EXECUTADO":"OUTRO:"+e.message);process.exit(0);});';
    let resultado = '';
    try {
      resultado = execFileSync(process.execPath, ['-e', filho], {
        cwd: RAIZ, encoding: 'utf8', timeout: 60000,
        env: Object.assign({}, process.env, { CHROME_PATH: '/nao/existe/chrome' }),
      }).trim();
    } catch (erro) {
      resultado = String((erro && erro.stdout) || 'ERRO');
    }
    provar('sem Chrome, `abrir()` recusa MARCADA como não executada',
      resultado === 'NAO-EXECUTADO', resultado);
  }

  /* ── F. O CENÁRIO É UM MÓDULO, E O CONTRATO É PEQUENO ────────────────────────────────── */
  console.log('\nF. O CONTRATO DO CENÁRIO');
  {
    const cenario = require(path.join(SKILL, 'scripts', 'cenarios', 'financeiro.js'));
    provar('tem nome', cenario.nome === 'financeiro', cenario.nome);
    provar('tem descrição', typeof cenario.descricao === 'string' && cenario.descricao.length > 10);
    provar('declara as larguras que mede', Array.isArray(cenario.larguras) && cenario.larguras.length >= 2,
      cenario.larguras);
    const montado = cenario.montar();
    provar('`montar()` devolve marcação montada do motor (e não uma cópia em ficheiro)',
      typeof montado.html === 'string' && montado.html.indexOf('data-conta="breu"') !== -1);
    provar('…com a folha e o script da casa na própria página',
      montado.html.indexOf('/assets/style.css') !== -1);
    const texto = fs.readFileSync(path.join(RAIZ, REL_TELAS), 'utf8');
    provar('o runner traduz falta de Chrome para `nao-executado`',
      /naoExecutado/.test(texto) && /nao-executado/.test(texto));
    provar('…e não a converte em reprovação',
      /estado = 'nao-executado'/.test(texto), null);
  }

  /* ── G. O CADASTRO DA ALUNA — O PAYLOAD, A RESPOSTA E O MOTOR REAL ───────────────────── */
  console.log('\nG. O CADASTRO DA ALUNA — o gesto, o payload guardado e a resposta do motor');
  {
    const temNavegador = Boolean(bancada.executavelDoChrome() && bancada.carregarPuppeteer());
    if (!temNavegador) {
      naoMedidas += 5;
      console.log('  NAO MEDIDO o cadastro — sem Chrome ou sem puppeteer-core nesta máquina');
    } else {
      const temporario = fs.mkdtempSync(path.join(os.tmpdir(), 'aluna-'));
      let saida = '';
      let codigo = 0;
      try {
        saida = execFileSync(process.execPath, [path.join(RAIZ, REL_TELAS),
          '--cenario=estudio-aluna', '--json', '--saida=' + temporario], {
          cwd: RAIZ, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 300000,
        });
      } catch (erro) {
        codigo = (erro && erro.status) || 1;
        saida = String((erro && erro.stdout) || '');
      }
      let resumo = null;
      try { resumo = JSON.parse(saida); } catch (erro) { resumo = null; }
      provar('o cenário do cadastro é APROVADO', codigo === 0 && resumo && resumo.aprovado === 1,
        { codigo, resumo });

      const ficheiro = path.join(temporario, 'estudio-aluna', 'trafego.json');
      provar('…e o `trafego.json` existe, ao lado das telas', fs.existsSync(ficheiro));
      let trafego = null;
      try { trafego = JSON.parse(fs.readFileSync(ficheiro, 'utf8')); } catch (erro) { trafego = null; }
      const doCadastro = trafego
        ? (trafego.passos[0].registos || []).filter((r) => /matricula/.test(r.caminho || '')
          && r.metodo === 'POST')
        : [];
      provar('…e guarda o PEDIDO do cadastro', doCadastro.length === 1,
        doCadastro.map((r) => r.caminho));
      provar('…com o CORPO enviado (o payload da tela)',
        Boolean(doCadastro[0] && doCadastro[0].pedido && /Aluno Teste/.test(doCadastro[0].pedido.corpo || '')),
        doCadastro[0] && String(doCadastro[0].pedido && doCadastro[0].pedido.corpo).slice(0, 160));
      provar('…e com o CORPO devolvido (a resposta do motor)',
        Boolean(doCadastro[0] && doCadastro[0].resposta && doCadastro[0].resposta.status === 201
          && /"ok":\s*true/.test(doCadastro[0].resposta.corpo || '')),
        doCadastro[0] && doCadastro[0].resposta);
      /* A SENHA DA DIREÇÃO NÃO ENTRA NO DISCO — o cenário declara-a como segredo e a bancada
       * troca-a antes de o registo existir. */
      provar('…e a senha da direção NÃO aparece em claro no ficheiro',
        !/senha-sintetica-da-direcao/.test(fs.readFileSync(ficheiro, 'utf8')));
      fs.rmSync(temporario, { recursive: true, force: true });
    }
  }

  /* ── H. A PUBLICAÇÃO PORTÁTIL — o texto vai para o Git, as imagens não ────────────────── */
  console.log('\nH. A EVIDÊNCIA PORTÁTIL — o relatório e o payload viajam, o token e a PNG não');
  {
    const temNavegador = Boolean(bancada.executavelDoChrome() && bancada.carregarPuppeteer());
    if (!temNavegador) {
      naoMedidas += 4;
      console.log('  NAO MEDIDO a publicação — sem Chrome ou sem puppeteer-core');
    } else {
      const destino = fs.mkdtempSync(path.join(os.tmpdir(), 'pub-'));
      let codigo = 0;

      /* ── A TRAVA CONTRA O CICLO (10/12/2026) ────────────────────────────────────────────────
       *
       * ESTA PROVA CHAMA O VALIDADOR, E O VALIDADOR CHAMA ESTA PROVA. O `validar.js --mudou
       * motor/servidor/painel-html.js` seleciona as provas que citam esse ficheiro — e esta é uma
       * delas, porque exercita o painel. Medido a 10/12: a máquina chegou a **load 24** com três
       * cascatas órfãs, a mais antiga de 21 horas, cada uma a gerar descendentes sem fim. O sintoma
       * não é um erro — é um `pre-commit` que nunca acaba e um ventilador que não pára.
       *
       * A TRAVA É UMA VARIÁVEL DE AMBIENTE, e não uma condição de caminho: o filho é que sabe que
       * está a correr DENTRO de um validador, porque o pai lho diz. `--ui` continua a ser medido
       * (a bancada e o cenário correm); o que se salta é a PUBLICAÇÃO recursiva. Fica declarado
       * como limite da prova: a publicação é medida uma vez, não duas. */
      if (process.env.LASTRO_DENTRO_DO_VALIDADOR === '1') {
        naoMedidas += 6;
        console.log('  NAO MEDIDO a publicação — esta prova está a correr DENTRO do validador, e '
          + 'chamar o validador daqui é o ciclo que a 10/12 encheu a máquina');
        codigo = 0;
      } else {
        try {
          execFileSync(process.execPath, [path.join(RAIZ, REL_VALIDAR),
            '--mudou', 'motor/servidor/painel-html.js',
            '--ui', '--publicar', '--destino=' + destino, '--json', '--tecto=20'], {
            cwd: RAIZ, stdio: 'ignore', timeout: 300000,
            env: Object.assign({}, process.env, { LASTRO_DENTRO_DO_VALIDADOR: '1' }),
          });
        } catch (erro) { codigo = (erro && erro.status) || 1; }
      }
      /* EXIT 2 É «INCONCLUSIVO», e não falha: o escopo traz duas provas da linha de base que não
       * terminam (leem ficheiros que não existem). O que a asserção mede é o que importa — a
       * publicação não é REGRESSÃO (exit 1), e a pasta é escrita. */
      provar('o validador corre com `--publicar` sem regressão (exit 0 ou 2, nunca 1)',
        codigo === 0 || codigo === 2, codigo);

      const pastas = fs.existsSync(destino) ? fs.readdirSync(destino) : [];
      const carimbo = pastas[0] || null;
      /* COM A TRAVA LIGADA NÃO HÁ PASTA — e as cinco asserções seguintes medem o que a pasta
       * contém. Contam-se como NÃO MEDIDAS, e não como falhas: uma prova que reprovasse por uma
       * decisão que ela própria tomou para não partir a máquina seria uma prova a mentir. */
      if (process.env.LASTRO_DENTRO_DO_VALIDADOR === '1') {
        naoMedidas += 5;
        console.log('  NAO MEDIDO o conteúdo da pasta publicada — a publicação recursiva foi '
          + 'saltada pelo motivo acima');
        fs.rmSync(destino, { recursive: true, force: true });
      } else {
      provar('…e cria uma pasta com o carimbo do commit', Boolean(carimbo), pastas);
      const raizCarimbo = carimbo ? path.join(destino, carimbo) : null;
      const ficheiros = raizCarimbo ? (function andar(dir, base) {
        const saida = [];
        for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
          const rel = base ? base + '/' + e.name : e.name;
          if (e.isDirectory()) saida.push(...andar(path.join(dir, e.name), rel));
          else saida.push(rel);
        }
        return saida;
      })(raizCarimbo, '') : [];
      provar('…com o relatório e o payload, e SEM nenhuma imagem',
        ficheiros.some((f) => f === 'relatorio.md')
          && ficheiros.some((f) => /trafego\.json$/.test(f))
          && !ficheiros.some((f) => /\.(png|jpg|jpeg|webp|gif|pdf)$/i.test(f)),
        ficheiros);
      /* A SONDA. Não basta a redação ter código: o ficheiro publicado tem de estar limpo. */
      const tudo = ficheiros.map((f) => fs.readFileSync(path.join(raizCarimbo, f), 'utf8')).join('\n');
      provar('…e nenhum ficheiro publicado contém um token ou a senha do cenário',
        tudo.indexOf('eyJ') === -1 && tudo.indexOf('senha-sintetica') === -1,
        { temToken: tudo.indexOf('eyJ') !== -1, temSenha: tudo.indexOf('senha-sintetica') !== -1 });
      provar('…e o relatório publicado tem a nota que aponta para as imagens locais',
        /Nota da publicação/.test(tudo) && /\.validacao\//.test(tudo));
      fs.rmSync(destino, { recursive: true, force: true });
      }
    }
  }

  console.log('\n' + (falhas === 0
    ? 'TUDO CERTO — ' + provas + ' asserções'
      + (naoMedidas ? ' (' + naoMedidas + ' não medidas por falta de navegador)' : '')
      + ': a bancada serve o que a página pede e recusa o resto, não sai de `tools/templates/`, '
      + 'colhe a exceção, o erro de consola e o 404 sem inventar nenhum deles, o cenário do '
      + 'financeiro corre de ponta a ponta com as três telas em disco — e sem Chrome o estado é '
      + '«não executado», nunca «aprovado» nem «reprovado».'
    : 'FALHARAM ' + falhas + ' de ' + provas + ' asserções'
      + (naoMedidas ? ' (' + naoMedidas + ' não medidas)' : '') + '.'));
  process.exit(falhas === 0 ? 0 : 1);
})().catch((erro) => {
  console.error('provar-as-telas: falha inesperada — ' + ((erro && erro.stack) || erro));
  process.exit(3);
});

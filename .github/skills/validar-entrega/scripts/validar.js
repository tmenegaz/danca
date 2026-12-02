#!/usr/bin/env node
'use strict';

/**
 * validar.js — o executor determinístico da skill `validar-entrega` (01/12/2026).
 *
 * O QUE ELE É, E O QUE ELE NÃO É. Ele MEDE: corre as provas do escopo, corre as conferências
 * estáticas pertinentes, e escreve um relatório com quatro estados. Ele não julga conteúdo
 * pedagógico (isso é do `ciclo-auditor`) e não substitui os portões — o `pre-commit` e o
 * `conferir.yml` continuam a ser eles. É o relatório que faltava, não um segundo portão.
 *
 * PORQUE NÃO SE REIMPLEMENTA A SELEÇÃO. Quem decide «que prova cobre que caminho» é
 * `tools/correr-provas.js`, e essa regra é subtil — normaliza `path.join`, casa o fim do caminho,
 * aceita o próprio nome da prova. Reimplementá-la seria a segunda resposta à mesma pergunta, que
 * diverge no primeiro dia. Aqui a seleção é DELE (`--listar`), e o que se acrescenta é a
 * execução por prova, para que cada uma possa ter um estado próprio.
 *
 * PORQUE A EXECUÇÃO É PRÓPRIA. O runner devolve um booleano por prova. O que se precisa — e o que
 * este repositório já pagou para aprender — é distinguir «falhou» de «não chegou a medir» (o
 * `NÃO FEITO` de 01/12/2026) e de «não terminou» (o tecto, que o resumo do runner já contava e não
 * atribuía). Ver `references/estados.md`.
 *
 * SEM ESCREVER NO REPOSITÓRIO CONGELADO. Este ficheiro vive em `.github/`, que não está no
 * `CONGELAMENTO.md`; `tools/` fica intocado. A evidência vai para `.validacao/`, ignorada pelo Git.
 *
 *   node .github/skills/validar-entrega/scripts/validar.js
 *   node .github/skills/validar-entrega/scripts/validar.js --mudou motor/servidor/painel-html.js
 *   node .github/skills/validar-entrega/scripts/validar.js --tudo --tecto=120
 *   node .github/skills/validar-entrega/scripts/validar.js --ambiente
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile, execFileSync } = require('node:child_process');

/* `.github/skills/validar-entrega/scripts` → quatro níveis até à raiz do repositório. */
const RAIZ = path.resolve(__dirname, '..', '..', '..', '..');
const PROVAS = path.join(RAIZ, 'experimentos');
const BASE = path.join(PROVAS, 'provas-vermelhas.json');

/** `--nome=valor` → valor; `--nome` presente sem `=` → `true`. */
function opcao(nome) {
  const arg = process.argv.find((a) => a === '--' + nome || a.startsWith('--' + nome + '='));
  if (arg === undefined) return undefined;
  return arg === '--' + nome ? true : arg.slice(nome.length + 3);
}

/** O valor de uma opção: `=`, ou o argumento seguinte; sem valor, a omissão. */
function valor(nome, omissao) {
  const v = opcao(nome);
  if (v === undefined) return omissao;
  if (v !== true) return v;
  const seguinte = process.argv[process.argv.indexOf('--' + nome) + 1];
  return seguinte !== undefined && !seguinte.startsWith('--') ? seguinte : omissao;
}
const presente = (nome) => opcao(nome) !== undefined;

/** As opções que consomem o argumento seguinte quando vêm sem `=`. */
const COM_VALOR = new Set(['objetivo', 'criterio', 'desde', 'tecto', 'paralelo', 'saida', 'base']);

/** Vários `--mudou=x` e/ou `--mudou x y z`, no mesmo recorte que o runner aceita. */
function caminhosPedidos() {
  const comIgual = process.argv.filter((a) => a.startsWith('--mudou=')).map((a) => a.slice(8));
  if (comIgual.length) return comIgual.join(',').split(/[\s,]+/).filter(Boolean);
  const i = process.argv.indexOf('--mudou');
  if (i === -1) return null;
  /* O QUE VEM DEPOIS NÃO É TUDO CAMINHO (01/12/2026). A versão anterior filtrava só os argumentos
   * que começavam por `--`, e com `--mudou a.js --objetivo "o texto"` o TEXTO do objectivo entrava
   * na lista como se fosse um ficheiro — o escopo passou a ter três caminhos onde havia dois, e
   * ninguém dava por isso porque o relatório não falha, só mede a mais. O valor de outra opção
   * também se salta. */
  const resto = [];
  for (let j = i + 1; j < process.argv.length; j += 1) {
    const a = process.argv[j];
    if (a.startsWith('--')) {
      const nome = a.slice(2).split('=')[0];
      if (COM_VALOR.has(nome) && a.indexOf('=') === -1) j += 1;
      continue;
    }
    resto.push(a);
  }
  if (resto.length) return resto;
  try { return fs.readFileSync(0, 'utf8').split('\n').filter(Boolean); } catch (erro) { return []; }
}

const TECTO = Math.max(1, Number(valor('tecto', '60')) || 60);
const PARALELO = Math.max(1, Number(valor('paralelo', String(os.cpus().length || 4))) || 1);
const SO_AMBIENTE = presente('ambiente');
const TUDO = presente('tudo');
/* `--sem-estaticas` desliga-as. A leitura anterior era `presente('estaticas') === false`, que é
 * sempre verdadeira quando a opção não vem — e desligava as conferências em silêncio, que é o pior
 * dos defeitos num validador: o relatório dizia «nenhuma executada» e ninguém notava. */
const SEM_ESTATICAS = presente('sem-estaticas');
/* A INTERFACE É SOB PEDIDO, e não por omissão. Ela custa um navegador (2 a 6 s por cenário) e
 * exige Chrome; um validador que a corre sempre fica caro em cada commit pequeno. E o `AGENTS.md`
 * já fixa a doutrina: mede-se na bancada, e ao ar vai-se uma vez no fim. */
const COM_INTERFACE = presente('ui');
/* A PUBLICAÇÃO PORTÁTIL (01/12/2026) — o texto vai no Git, as imagens não.
 *
 * «Aonde é que eu pego a evidência do seu teste? Isso existe?» Existe, mas ficava só nesta máquina:
 * `.validacao/` está ignorada, e evidência que não viaja não serve para auditar. Versionar tudo
 * seria pior — um screenshot do painel mostra nome de escola, CNPJ, contato e valores, e 1,9 MB
 * por corrida. O meio é este: `relatorio.md`, `trafego.json`, `telas.json` e `ambiente.json` numa
 * pasta versionada, com o que é credencial trocado por «oculto»; as PNG ficam onde estão. */
const PUBLICAR = presente('publicar');
const DESTINO_PUBLICO = valor('destino', path.join('validacoes'));
const JSON_SAIDA = presente('json');
const OBJETIVO = valor('objetivo', null);
const DESDE = valor('desde', null);
const CRITERIOS = (() => {
  const lista = [];
  for (let i = 0; i < process.argv.length; i += 1) {
    const a = process.argv[i];
    if (a.startsWith('--criterio=')) lista.push(a.slice(11));
    else if (a === '--criterio' && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) {
      lista.push(process.argv[i + 1]);
      i += 1;
    }
  }
  return lista.filter(Boolean);
})();

/* ── O GIT, DE LEITURA ──────────────────────────────────────────────────────────────────────── */

function git(args) {
  try {
    return execFileSync('git', ['-C', RAIZ, ...args], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch (erro) {
    return '';
  }
}

/**
 * Os caminhos que `git status --porcelain` lista. O prefixo são dois caracteres de estado e um
 * espaço; uma RENOMEAÇÃO vem como `R  antigo -> novo`, e o que interessa é o DESTINO — é ele que
 * existe na árvore e que uma prova pode citar.
 */
function caminhosDaArvore() {
  return git(['status', '--porcelain']).split('\n')
    .filter(Boolean)
    .map((l) => l.slice(3).trim().split(' -> ').pop())
    .filter(Boolean);
}

/** O escopo: os caminhos que esta validação mede. */
function escopo() {
  const pedidos = caminhosPedidos();
  if (pedidos) return { caminhos: pedidos.filter(Boolean), origem: '--mudou' };
  if (TUDO) return { caminhos: [], origem: '--tudo (todas as provas)' };
  if (DESDE) {
    const doCommit = git(['diff', '--name-only', DESDE + '...HEAD']).split('\n').filter(Boolean);
    const juntos = [...new Set(doCommit.concat(caminhosDaArvore()))];
    return { caminhos: juntos, origem: 'desde ' + DESDE + ' + árvore' };
  }
  return { caminhos: [...new Set(caminhosDaArvore())], origem: 'árvore de trabalho' };
}

/* ── O AMBIENTE (§4.4 do pedido) ────────────────────────────────────────────────────────────── */

function existeFicheiro(p) {
  try { return fs.existsSync(p); } catch (erro) { return false; }
}

function resolveModulo(nome) {
  try { return require.resolve(nome, { paths: [RAIZ] }); } catch (erro) { return null; }
}

function ambiente() {
  const itens = [];
  const juntar = (nome, ok, detalhe, fatal) => itens.push({ nome, ok, detalhe, fatal });

  const major = Number(process.versions.node.split('.')[0]);
  juntar('Node.js', major >= 22, process.versions.node + (major >= 22 ? '' : ' — o projeto usa 22'), true);

  juntar('git', Boolean(git(['--version'])), git(['--version']) || 'ausente', true);

  const copia = git(['rev-parse', '--is-inside-work-tree']) === 'true';
  juntar('repositório', copia, copia ? 'árvore git presente' : 'não é uma árvore git', true);

  const nodeModules = existeFicheiro(path.join(RAIZ, 'node_modules'));
  juntar('node_modules', nodeModules, nodeModules ? 'instalado' : 'ausente — `npm install`', true);

  for (const dep of ['jsdom', 'esbuild', 'wrangler']) {
    const achado = resolveModulo(dep);
    juntar(dep, Boolean(achado), achado ? 'resolvido' : 'não resolve', dep !== 'wrangler');
  }

  /* O CHROME E O PUPPETEER SÃO DE FASE 3 — mas o seu estado é medido já, porque é o que explica
   * os `NÃO FEITO` que aparecem nas provas de geometria. Declarar o ambiente incompleto é
   * informação; esconder a causa de um «não executado» é o que faz alguém procurar defeito no
   * produto. */
  const chrome = process.env.CHROME_PATH
    || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
      .find((p) => existeFicheiro(p)) || null;
  juntar('Chrome', Boolean(chrome), chrome || 'ausente — provas de geometria saem «NÃO FEITO»', false);

  const puppeteer = resolveModulo('puppeteer-core');
  juntar('puppeteer-core', Boolean(puppeteer), puppeteer ? 'resolvido' : 'ausente', false);

  const devVars = existeFicheiro(path.join(RAIZ, '.dev.vars'));
  juntar('.dev.vars', devVars, devVars ? 'presente' : 'ausente — `wrangler dev` não sobe sem ele', false);

  juntar('linha de base', existeFicheiro(BASE), existeFicheiro(BASE)
    ? 'experimentos/provas-vermelhas.json' : 'ausente — nenhuma nota pode ser dada', false);

  const sujo = git(['status', '--porcelain']);
  juntar('árvore', !sujo, sujo ? sujo.split('\n').length + ' caminho(s) por commitar' : 'limpa', false);

  return itens;
}

/* ── A SELEÇÃO, PELO RUNNER ─────────────────────────────────────────────────────────────────── */

/**
 * As provas que cobrem o escopo — perguntadas ao `correr-provas.js --listar`, que é o dono da
 * regra. Uma falha ao perguntar NÃO se transforma em «nenhuma prova»: isso seria aprovar por
 * ausência. Devolve `{ provas, erro }`.
 */
function selecionar(caminhos) {
  const args = [path.join(RAIZ, 'tools', 'correr-provas.js'), '--listar'];
  if (!TUDO) {
    if (!caminhos.length) return { provas: [], erro: null };
    args.push('--mudou', ...caminhos);
  }
  try {
    const saida = execFileSync(process.execPath, args, {
      cwd: RAIZ, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 8 * 1024 * 1024,
    });
    const provas = saida.split('\n')
      .map((l) => l.trim())
      .filter((l) => l.startsWith('experimentos/') && l.endsWith('.js'));
    return { provas, erro: null };
  } catch (erro) {
    return { provas: [], erro: (erro && erro.message) || String(erro) };
  }
}

/** Os nomes que já falhavam antes — a linha de base. Ausente, devolve `null`. */
function linhaDeBase() {
  try {
    const d = JSON.parse(fs.readFileSync(BASE, 'utf8'));
    const lista = Array.isArray(d) ? d : d.falham;
    return Array.isArray(lista) ? new Set(lista) : null;
  } catch (erro) {
    return null;
  }
}

/* ── A EXECUÇÃO, UMA PROVA DE CADA VEZ ─────────────────────────────────────────────────────── */

const SINAIS_DE_NAO_EXECUCAO = [
  [/N[ÃA]O\s+FEIT[OA]/i, 'a própria prova declarou que não a fez'],
  [/n[ãa]o\s+executad/i, 'a prova declarou-se não executada'],
  [/\bskipped\b/i, 'a prova foi saltada'],
  [/spawn\s+(\S+)\s+ENOENT/, 'ferramenta fora do PATH'],
];
const SINAIS_DE_INCONCLUSIVO = [
  [/Cannot find module '([^']+)'/, 'módulo ausente — ambiente ou prova desatualizada'],
  [/ENOENT[^\n]*'([^']+)'/, 'lê um ficheiro que não existe — não se decide automaticamente'],
];
const SINAIS_DE_APROVACAO_AMBIGUA = [
  [/sem saída|no output|\(sem saída\)/i, 'a prova não deixou veredicto legível'],
];

function causaCurta(texto) {
  const linhas = String(texto || '').split('\n').map((l) => l.trim()).filter(Boolean);
  return linhas.length ? linhas[linhas.length - 1].slice(0, 180) : '(sem saída)';
}

/** Um resultado → um dos quatro estados. Ver `references/estados.md`. */
function classificar({ ok, tecto, saida }) {
  if (ok) return { estado: 'aprovado', motivo: null };
  if (tecto) return { estado: 'inconclusivo', motivo: 'passou o tecto de ' + TECTO + 's' };
  const texto = String(saida || '');
  for (const [re, porque] of SINAIS_DE_NAO_EXECUCAO) {
    if (re.test(texto)) return { estado: 'nao-executado', motivo: porque };
  }
  for (const [re, porque] of SINAIS_DE_INCONCLUSIVO) {
    if (re.test(texto)) return { estado: 'inconclusivo', motivo: porque };
  }
  /* UMA SAÍDA VAZIA NÃO É UMA REPROVAÇÃO: não há asserção que a sustente. */
  if (!texto.trim()) return { estado: 'inconclusivo', motivo: 'a prova não produziu saída' };
  for (const [re, porque] of SINAIS_DE_APROVACAO_AMBIGUA) {
    if (re.test(texto)) return { estado: 'inconclusivo', motivo: porque };
  }
  return { estado: 'reprovado', motivo: null };
}

function correrProva(rel) {
  const prova = path.join(RAIZ, rel);
  return new Promise((resolve) => {
    const inicio = Date.now();
    execFile(process.execPath, [prova], {
      cwd: RAIZ, timeout: TECTO * 1000, maxBuffer: 8 * 1024 * 1024, env: process.env,
    }, (erro, stdout, stderr) => {
      const ms = Date.now() - inicio;
      const saida = String(stdout || '') + String(stderr || '');
      const tecto = Boolean(erro) && (erro.killed === true || erro.signal === 'SIGTERM');
      resolve({
        prova: rel,
        nome: path.basename(rel, '.js'),
        ok: !erro,
        tecto,
        ms,
        saida,
        estado: classificar({ ok: !erro, tecto, saida }),
      });
    });
  });
}

async function correrTodas(provas) {
  const resultados = [];
  let proximo = 0;
  async function trabalhador() {
    for (;;) {
      const i = proximo;
      proximo += 1;
      if (i >= provas.length) return;
      // eslint-disable-next-line no-await-in-loop
      resultados.push(await correrProva(provas[i]));
    }
  }
  await Promise.all(Array.from({ length: Math.min(PARALELO, provas.length) }, trabalhador));
  return resultados;
}

/* ── AS CONFERÊNCIAS ESTÁTICAS ─────────────────────────────────────────────────────────────── */

/**
 * Cada conferência é `{ id, script, argumentos, cobre }`. `cobre` são os prefixos de caminho que a
 * tornam pertinente; vazio é «sempre». A pertinência é uma decisão declarada aqui — e não uma
 * heurística escondida.
 */
const ESTATICAS = [
  { id: 'schemas', script: 'check-schemas.js', args: [], cobre: [] },
  { id: 'sem-destruicao', script: 'check-sem-destruicao.js', args: [],
    cobre: ['motor/', 'tools/', 'porta/', 'raiz/', 'experimentos/'] },
  { id: 'github-headers', script: 'check-github-headers.js', args: [], cobre: ['motor/servidor/'] },
  { id: 'identidade', script: 'check-identidade.js', args: ['--sem-pacotes'],
    cobre: ['motor/', 'tools/templates/', 'porta/', 'raiz/', 'apresentacoes/'] },
];

async function correrEstatica(c) {
  const inicio = Date.now();
  return new Promise((resolve) => {
    execFile(process.execPath, [path.join(RAIZ, 'tools', c.script), ...c.args], {
      cwd: RAIZ, timeout: 180 * 1000, maxBuffer: 8 * 1024 * 1024, env: process.env,
    }, (erro, stdout, stderr) => {
      resolve({
        id: c.id,
        ok: !erro,
        ms: Date.now() - inicio,
        saida: String(stdout || '') + String(stderr || ''),
      });
    });
  });
}

function pertinente(c, caminhos) {
  if (TUDO || !caminhos.length) return true;
  if (!c.cobre.length) return true;
  return caminhos.some((p) => c.cobre.some((prefixo) => String(p).startsWith(prefixo)));
}

/* ── O RELATÓRIO ────────────────────────────────────────────────────────────────────────────── */

const pad = (n, largura) => String(n).padStart(largura);
const seg = (ms) => (ms / 1000).toFixed(1) + 's';

function carimbo(commit) {
  const d = new Date();
  const dois = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + dois(d.getMonth() + 1) + '-' + dois(d.getDate())
    + 'T' + dois(d.getHours()) + dois(d.getMinutes()) + '-' + (commit.short || 'sem-commit');
}

function escrever(caminho, texto) {
  fs.mkdirSync(path.dirname(caminho), { recursive: true });
  fs.writeFileSync(caminho, texto, 'utf8');
}

/**
 * A REDAÇÃO — o que não pode entrar no Git, trocado antes de o ficheiro existir *(01/12/2026)*.
 *
 * O `trafego.json` guarda o corpo dos pedidos, e um deles leva o **token da direção** — um JWT
 * assinado que vale por uma sessão. É sintético nesta bancada, e continua a ser uma credencial na
 * forma: quem ler o repositório não tem de distinguir. O mesmo vale para um `senha`, um `Bearer` ou
 * um `Basic`.
 *
 * A DIVISÃO, e ela foi MEDIDA a 01/12/2026: os campos por NOME são trocados na redação
 * estrutural (`redigirValor`), onde há valores e não texto escapado; esta função trata as FORMAS
 * que se reconhecem sem saber o campo — o token, o cabeçalho de autenticação — e o caminho da
 * máquina.
 *
 * PORQUE AQUI NÃO HÁ LISTA DE NOMES. Houve-a — duas expressões para apanhar `"token":"…"` e a sua
 * forma escapada `\"token\":\"…\"` — e as duas eram código morto que parecia vivo: com a redação
 * estrutural no lugar, remover qualquer uma delas (e depois as duas) deixou a prova inteira verde.
 * Um padrão sobre texto que descreve a forma «típica» de um JSON é a segunda implementação de um
 * parser, e apodrece ao lado dele. Quem tem a estrutura é `redigirValor`; aqui ficam só as formas.
 */
function redigir(texto) {
  let t = String(texto == null ? '' : texto);
  /* O TOKEN DA SESSÃO — e a forma exigiu correção a 01/12/2026. O primeiro padrão pedia TRÊS
   * segmentos (JWT clássico), e o token desta casa tem **dois**: cabeçalho e assinatura, sem corpo.
   * O buraco não falhava visivelmente — o token ficava no ficheiro publicado, e só uma sonda o
   * encontrou. Um padrão que descreve a forma «típica» deixa passar a forma real. */
  t = t.replace(/eyJ[A-Za-z0-9_-]{8,}(?:\.[A-Za-z0-9_-]+)+/g, '«oculto»');
  /* Os cabeçalhos de autenticação, quando aparecem em texto. */
  t = t.replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{6,}/g, '$1 «oculto»');
  /* O caminho absoluto desta máquina não vai para o repositório: não diz nada a quem lê, e publica
   * a estrutura de pastas de quem correu a validação. */
  t = t.split(RAIZ).join('.');
  return t;
}

/**
 * A REDAÇÃO ESTRUTURAL — para JSON *(01/12/2026)*.
 *
 * A redação por regex sobre o TEXTO falhou onde mais importa: o `telas.json` guarda o payload dentro
 * de uma string, e essa string tem as aspas escapadas DUAS vezes (`\\\"token\\\"`). Um padrão
 * escrito para uma camada de escape deixou o token passar. A lição é a de sempre: descrever a
 * forma «típica» do texto deixa passar a forma real.
 *
 * Aqui o JSON é PERCORRIDO. Todos os valores de texto passam pela redação de forma (o token, o
 * Bearer), e os CAMPOS com nome de credencial são trocados inteiros, seja qual for a profundidade —
 * e seja qual for o número de escapes, porque já não há texto escapado: há valores.
 */
const CAMPOS_DE_CREDENCIAL = /^(token|senha|password|secret|apiKey|api_key|credencial|chave|authorization|cookie)$/i;

function redigirValor(valor, profundidade) {
  if (profundidade > 40) return valor;
  if (Array.isArray(valor)) return valor.map((v) => redigirValor(v, profundidade + 1));
  if (valor && typeof valor === 'object') {
    const saida = {};
    for (const [k, v] of Object.entries(valor)) {
      saida[k] = CAMPOS_DE_CREDENCIAL.test(k) ? '«oculto»' : redigirValor(v, profundidade + 1);
    }
    return saida;
  }
  if (typeof valor === 'string') return redigir(valor);
  return valor;
}

/**
 * A PUBLICAÇÃO PORTÁTIL — o texto no Git, as imagens em casa *(01/12/2026)*.
 *
 * O QUE VAI: o relatório, o resumo das verificações (`telas.json`), o retrato do ambiente e o
 * tráfego de cada cenário. O QUE NÃO VAI: as PNG. Um screenshot do painel mostra nome de escola,
 * CNPJ, contato e valores — e é dado comercial, não evidência de engenharia.
 *
 * Devolve a lista de ficheiros escritos, RELATIVOS à raiz, para o relatório e o resumo os poderem
 * citar sem uma segunda conta.
 */
function publicarTexto({ pasta, destino }) {
  const raizDestino = path.resolve(RAIZ, destino);
  const nomeDaPasta = path.basename(pasta);
  const alvo = path.join(raizDestino, nomeDaPasta);
  const escritos = [];

  const copiarTexto = (origem, relativo) => {
    let texto;
    try { texto = fs.readFileSync(origem, 'utf8'); } catch (erro) { return; }
    let saida = texto;
    /* JSON VAI POR ESTRUTURA, e não por regex — ver `redigirValor`. Se um dia o ficheiro deixar de
     * ser JSON legível, cai-se na redação de texto, que é pior e continua a ser melhor do que nada. */
    if (/\.json$/i.test(relativo)) {
      try { saida = JSON.stringify(redigirValor(JSON.parse(texto), 0), null, 2) + '\n'; }
      catch (erro) { saida = redigir(texto); }
    } else {
      saida = redigir(texto);
    }
    /* O RELATÓRIO PUBLICA O CAMINHO DA EVIDÊNCIA LOCAL — e o local não está no clone. A nota
     * abaixo é o que impede quem lê o relatório versionado de procurar uma pasta que não existe. */
    if (/relatorio\.md$/.test(relativo)) {
      saida += '\n---\n\n**Nota da publicação.** Esta cópia está versionada em `'
        + path.posix.join(destino, nomeDaPasta) + '/`. As imagens (`*.png`) **não** estão: ficaram '
        + 'na máquina onde a validação correu, em `.validacao/' + nomeDaPasta + '/telas/`, porque um '
        + 'screenshot do painel mostra nome de escola, CNPJ, contato e valores. Para as reproduzir, '
        + 'corra o comando da secção «Como reproduzir» — as telas são geradas de novo.\n';
    }
    escrever(path.join(alvo, relativo), saida);
    escritos.push(path.posix.join(destino, nomeDaPasta, relativo));
  };

  copiarTexto(path.join(pasta, 'relatorio.md'), 'relatorio.md');
  copiarTexto(path.join(pasta, 'ambiente.json'), 'ambiente.json');
  copiarTexto(path.join(pasta, 'telas', 'telas.json'), path.join('telas', 'telas.json'));

  /* O TRÁFEGO, um por cenário. A pasta do cenário pode não existir (cenário reprovado antes de
   * escrever), e isso não é erro: publica-se o que existe. */
  const pastaDeTelas = path.join(pasta, 'telas');
  try {
    for (const entrada of fs.readdirSync(pastaDeTelas, { withFileTypes: true })) {
      if (!entrada.isDirectory()) continue;
      const origem = path.join(pastaDeTelas, entrada.name, 'trafego.json');
      if (!fs.existsSync(origem)) continue;
      copiarTexto(origem, path.join('telas', entrada.name, 'trafego.json'));
    }
  } catch (erro) { /* sem telas: publica-se só o que há */ }

  return { pasta: alvo, escritos };
}

function tabelaProvas(resultados, base) {
  const ordem = { reprovado: 0, inconclusivo: 1, 'nao-executado': 2, aprovado: 3 };
  return resultados.slice()
    .sort((a, b) => (ordem[a.estado.estado] - ordem[b.estado.estado])
      || a.prova.localeCompare(b.prova))
    .map((r) => {
      const sev = severidade(r, base);
      const marca = sev === 'regressao' ? '**regressão**'
        : (sev === 'divida-conhecida' ? 'linha de base (não é regressão)'
          : (sev === 'nova-lacuna' ? 'lacuna nova' : ''));
      const detalhe = r.estado.motivo || (r.estado.estado === 'reprovado' ? causaCurta(r.saida) : '');
      return '| ' + r.prova + ' | `' + r.estado.estado + '` | ' + seg(r.ms) + ' | ' + marca
        + ' | ' + String(detalhe).replace(/\|/g, '\\|') + ' |';
    });
}

function relatorio({ commit, escopo, ambienteItens, estaticas, resultados, base, pasta, duracao, criterios }) {
  const conta = (e) => resultados.filter((r) => r.estado.estado === e).length;
  const historico = resultados.filter((r) => severidade(r, base) === 'divida-conhecida');
  const regressoes = resultados.filter((r) => severidade(r, base) === 'regressao');
  const inconclusivas = conta('inconclusivo');
  const naoExecutadas = conta('nao-executado');

  /* O VEREDICTO NOMEIA O QUE FALTA. «APROVADO» seco sobre duas provas reprovadas — ainda que na
   * linha de base — é a mentira por omissão contra a qual este relatório existe. O que a linha de
   * base isenta é a NOVIDADE, não a reprovação: por isso o rótulo diz «sem regressão» e a coluna
   * continua a dizer `reprovado`. A regra é UMA (`resumoDoVeredicto`) — a mesma que a linha do
   * stdout publica, para o relatório e o resumo não poderem discordar. */
  const veredicto = resumoDoVeredicto({ resultados, base });

  const l = [];
  l.push('# Relatório de validação — ' + veredicto);
  l.push('');
  l.push('| | |');
  l.push(':--|:--');
  l.push('**Quando** | ' + (() => {
    /* O INSTANTE LOCAL COM O DESLOCAMENTO. Um relatório de validação lido no dia seguinte precisa
     * de saber a que hora local a coisa correu; o ISO em UTC obriga a fazer a conta de cabeça, e a
     * conta errada já apareceu neste projecto (o pagamento das 22h de 31/01 que caía em fevereiro). */
    const d = new Date();
    const deslocamento = -d.getTimezoneOffset();
    const sinal = deslocamento >= 0 ? '+' : '-';
    const dois = (n) => String(Math.abs(n)).padStart(2, '0');
    return d.getFullYear() + '-' + dois(d.getMonth() + 1) + '-' + dois(d.getDate())
      + ' ' + dois(d.getHours()) + ':' + dois(d.getMinutes())
      + ' (UTC' + sinal + dois(Math.floor(Math.abs(deslocamento) / 60))
      + ':' + dois(Math.abs(deslocamento) % 60) + ')';
  })());
  l.push('**Commit** | `' + (commit.short || '?') + '` — ' + (commit.titulo || '(sem título)'));
  l.push('**Ramo** | `' + (commit.ramo || '?') + '`');
  l.push('**Escopo** | ' + escopo.origem + (escopo.caminhos.length ? ' — ' + escopo.caminhos.length + ' caminho(s)' : ''));
  if (OBJETIVO) l.push('**Objetivo** | ' + OBJETIVO.replace(/\|/g, '\\|'));
  l.push('**Duração** | ' + seg(duracao));
  l.push('**Evidência** | `' + path.relative(RAIZ, pasta) + '/`');
  l.push('');

  if (escopo.caminhos.length) {
    l.push('## Escopo');
    l.push('');
    for (const c of escopo.caminhos) l.push('- `' + c + '`');
    l.push('');
  }

  if (criterios.length) {
    l.push('## Critérios de aceite declarados');
    l.push('');
    for (const c of criterios) l.push('- ' + c);
    l.push('');
    l.push('> Os critérios acima são **declarados pelo pedido**, não verificados por este script.');
    l.push('> Quem os julga é quem lê o relatório, com as evidências ao lado.');
    l.push('');
  }

  l.push('## Ambiente');
  l.push('');
  l.push('| Item | Estado | Detalhe |');
  l.push(':--|:--|:--');
  for (const i of ambienteItens) {
    l.push('| ' + i.nome + ' | ' + (i.ok ? 'ok' : (i.fatal ? '**ausente**' : 'incompleto')) + ' | '
      + String(i.detalhe).replace(/\|/g, '\\|') + ' |');
  }
  l.push('');

  l.push('## Conferências estáticas');
  l.push('');
  if (!estaticas.length) {
    l.push('Nenhuma executada — `--estaticas=false` ou nenhuma pertinente ao escopo.');
  } else {
    l.push('| Conferência | Estado | Tempo |');
    l.push(':--|:--|--:');
    for (const e of estaticas) {
      l.push('| `' + e.id + '` | ' + (e.ok ? 'aprovado' : '**reprovado**') + ' | ' + seg(e.ms) + ' |');
    }
  }
  l.push('');

  l.push('## Provas');
  l.push('');
  l.push('**' + resultados.length + '** prova(s): ' + conta('aprovado') + ' aprovada(s), '
    + conta('reprovado') + ' reprovada(s), ' + naoExecutadas + ' não executada(s), '
    + inconclusivas + ' inconclusiva(s).');
  l.push('');
  if (!resultados.length) {
    l.push('Nenhuma prova foi selecionada' + (escopo.caminhos.length
      ? ' — nenhuma prova referencia os caminhos do escopo.'
      : ' — o escopo está vazio.') + ' Isto **não** é uma aprovação.');
  } else {
    l.push('| Prova | Estado | Tempo | Marca | Causa |');
    l.push(':--|:--|--:|:--|:--');
    l.push(...tabelaProvas(resultados, base).map((linha) => linha));
  }
  l.push('');

  /* AS TELAS — a secção que traz os screenshot para o relatório, por CAMINHO e não embutidos. */
  const telas = resultados.filter((r) => String(r.prova).startsWith('tela:'));
  if (telas.length) {
    l.push('## Telas');
    l.push('');
    l.push('Medidas num navegador local, na bancada (`scripts/lib-bancada.js`); as imagens estão em `'
      + path.relative(RAIZ, path.join(pasta, 'telas')) + '/`.');
    l.push('');
    l.push('| Cenário | Estado | Motivo |');
    l.push(':--|:--|:--');
    for (const t of telas) {
      l.push('| ' + t.prova.replace(/^tela:/, '') + ' | `' + t.estado.estado + '` | '
        + String(t.estado.motivo || '').replace(/\|/g, '\\|') + ' |');
    }
    l.push('');
    l.push('O detalhe de cada verificação, com a largura em que foi medida, está em `'
      + path.relative(RAIZ, path.join(pasta, 'telas', 'telas.json')) + '`.');
    l.push('');
    /* O TRÁFEGO — o payload e a resposta, por caminho. O relatório não copia os corpos: aponta o
     * ficheiro e diz quantos pedidos levaram corpo, para se saber se há o que abrir. */
    const comTrafego = telas.filter((t) => t.registosComCorpo != null);
    if (comTrafego.length) {
      l.push('O payload enviado e a resposta recebida, por pedido, estão em:');
      l.push('');
      for (const t of comTrafego) {
        l.push('- `' + path.relative(RAIZ, path.join(pasta, 'telas', t.prova.replace(/^tela:/, ''),
          'trafego.json')) + '` — ' + t.registosComCorpo + ' pedido(s) com corpo');
      }
      l.push('');
    }
  }

  l.push('## O que não foi medido');
  l.push('');
  const lacunas = [];
  for (const r of resultados.filter((x) => x.estado.estado === 'nao-executado')) {
    lacunas.push('- `' + r.prova + '` — não executada: ' + r.estado.motivo + '.');
  }
  for (const r of resultados.filter((x) => x.estado.estado === 'inconclusivo')) {
    lacunas.push('- `' + r.prova + '` — inconclusiva: ' + r.estado.motivo + '.');
  }
  for (const e of estaticas.filter((x) => !x.ok)) {
    lacunas.push('- `' + e.id + '` — reprovada: ' + causaCurta(e.saida));
  }
  for (const i of ambienteItens.filter((x) => !x.ok && !x.fatal)) {
    lacunas.push('- ambiente: ' + i.nome + ' — ' + i.detalhe + '.');
  }
  if (!resultados.length && !lacunas.length) {
    lacunas.push('- nada: o escopo não selecionou prova nenhuma.');
  }
  l.push(lacunas.length ? lacunas.join('\n') : 'Nada pendente dentro do escopo medido.');
  l.push('');

  if (historico.length) {
    l.push('## Dívida conhecida (não é regressão deste commit)');
    l.push('');
    l.push('Estas provas já falhavam antes deste escopo — `experimentos/provas-vermelhas.json`.');
    l.push('Continuam **reprovadas**; o que a linha de base diz é que a reprovação não é nova.');
    l.push('');
    for (const r of historico) {
      l.push('- `' + r.prova + '` — `' + r.estado.estado + '`'
        + (r.estado.motivo ? ': ' + r.estado.motivo : ''));
    }
    l.push('');
  }

  l.push('## Métricas');
  l.push('');
  l.push('| Métrica | Valor |');
  l.push(':--|:--');
  l.push('| Provas medidas | ' + resultados.length + ' |');
  l.push('| Tempo de parede | ' + seg(duracao) + ' |');
  l.push('| Evidências em disco | ' + resultados.filter((r) => r.estado.estado !== 'aprovado').length
    + ' log(s) |');
  l.push('| Chamadas ao modelo | **não medido** — a sessão não expõe consumo de tokens |');
  l.push('| Tokens de entrada/saída | **não medido** — mesma razão |');
  l.push('');

  l.push('## Como reproduzir');
  l.push('');
  l.push('```bash');
  l.push('node .github/skills/validar-entrega/scripts/validar.js'
    + (escopo.caminhos.length ? ' --mudou ' + escopo.caminhos.join(' ') : ' --tudo'));
  l.push('```');
  l.push('');
  l.push('As saídas completas das provas que não passaram estão em `' + path.relative(RAIZ, pasta)
    + '/provas/`.');
  l.push('');

  return { texto: l.join('\n'), veredicto };
}

/* ── O RESUMO NO STDOUT — três linhas, e não o relatório ───────────────────────────────────── */

function resumo({ resultados, estaticas, base, pasta, duracao, veredicto, escopo, commit }) {
  const conta = (e) => resultados.filter((r) => r.estado.estado === e).length;
  const regressoes = resultados.filter((r) => severidade(r, base) === 'regressao');
  const estaticasReprovadas = estaticas.filter((e) => !e.ok).length;
  const linha1 = 'validar: ' + veredicto
    + ' — ' + conta('aprovado') + ' aprovada(s), ' + conta('reprovado') + ' reprovada(s)'
    + ' (' + regressoes.length + ' regressão), ' + conta('nao-executado') + ' não executada(s), '
    + conta('inconclusivo') + ' inconclusiva(s)'
    + (estaticas.length ? ' · estáticas: ' + (estaticas.length - estaticasReprovadas) + '/'
      + estaticas.length + ' aprovadas' : '');
  const linha2 = 'validar: ' + (TUDO
    ? 'todas as provas versionadas'
    : (escopo.caminhos.length ? escopo.caminhos.length + ' caminho(s) no escopo' : 'escopo vazio'))
    + ' · commit ' + (commit.short || '?') + ' · ' + seg(duracao);
  const linha3 = 'validar: relatório em ' + path.relative(RAIZ, path.join(pasta, 'relatorio.md'));
  return [linha1, linha2, linha3];
}

/* ── O FLUXO ───────────────────────────────────────────────────────────────────────────────── */

async function principal() {
  const inicio = Date.now();
  const commit = {
    short: git(['rev-parse', '--short', 'HEAD']) || null,
    titulo: git(['log', '-1', '--pretty=%s']) || null,
    ramo: git(['rev-parse', '--abbrev-ref', 'HEAD']) || null,
  };

  const ambienteItens = ambiente();

  if (SO_AMBIENTE) {
    const fatais = ambienteItens.filter((i) => !i.ok && i.fatal);
    for (const i of ambienteItens) {
      console.log((i.ok ? '  ok      ' : (i.fatal ? '  AUSENTE ' : '  aviso   ')) + i.nome
        + ' — ' + i.detalhe);
    }
    console.log('');
    console.log('validar: ambiente ' + (fatais.length ? 'INCOMPLETO' : 'pronto')
      + (fatais.length ? ' — falta: ' + fatais.map((i) => i.nome).join(', ') : '')
      + ' · commit ' + (commit.short || '?'));
    process.exit(fatais.length ? 1 : 0);
  }

  const alvo = escopo();
  const selecao = selecionar(alvo.caminhos);
  const base = linhaDeBase();

  const estaticasAlvo = SEM_ESTATICAS ? [] : ESTATICAS.filter((c) => pertinente(c, alvo.caminhos));
  const resultados = await correrTodas(selecao.provas);
  const estaticas = [];
  for (const c of estaticasAlvo) {
    // eslint-disable-next-line no-await-in-loop
    estaticas.push(await correrEstatica(c));
  }

  const duracao = Date.now() - inicio;
  /* `path.resolve` E NÃO `path.join`: o `join` concatena um caminho absoluto ao `RAIZ` em vez de o
   * respeitar (`join('/a', '/b')` → `/a/b`), e um `--saida=/tmp/x` acabava em
   * `<repo>/tmp/x` — sem erro, no sítio errado. Um destino silenciosamente deslocado é a mesma
   * família do pagamento que cai em fevereiro. */
  const pasta = path.resolve(RAIZ, valor('saida', path.join('.validacao', carimbo(commit))));

  /* AS TELAS ENTRAM COMO RESULTADOS DE PRIMEIRA CLASSE (01/12/2026). Não são uma secção à parte
   * com o seu próprio veredicto: viram entradas na mesma lista, com o mesmo classificador de
   * severidade — uma tela reprovada não está na linha de base, portanto é **regressão** e fecha a
   * porta; uma tela não medida é **lacuna**, e o veredicto passa a «APROVADO COM LACUNAS». Uma
   * segunda régua para a interface divergiria da primeira. */
  if (COM_INTERFACE) {
    const telasJson = path.join(pasta, 'telas');
    let saida = '';
    try {
      saida = execFileSync(process.execPath, [path.join(__dirname, 'telas.js'),
        '--json', '--saida', telasJson], {
        cwd: RAIZ, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 8 * 1024 * 1024,
        timeout: 300 * 1000,
      });
    } catch (erro) {
      /* O `telas.js` sai 1 quando uma tela reprova e 2 quando não mediu — e é isso que se quer.
       * O JSON vem no stdout de qualquer forma; o `catch` só evita que o exit code do filho mate
       * este processo antes de o relatório ser escrito. */
      saida = String((erro && erro.stdout) || '');
    }
    let resumo = null;
    try { resumo = JSON.parse(saida); } catch (erro) { resumo = null; }
    if (!resumo) {
      resultados.push({
        prova: 'tela:(cenários)', nome: '(telas)', ok: false, tecto: false, ms: 0,
        saida: saida || 'o `telas.js` não devolveu JSON',
        estado: { estado: 'inconclusivo', motivo: 'os cenários de tela não devolveram resultado' },
      });
    } else {
      for (const c of resumo.cenarios || []) {
        const estado = c.estado === 'aprovado' ? 'aprovado'
          : (c.estado === 'nao-executado' ? 'nao-executado' : 'reprovado');
        resultados.push({
          prova: 'tela:' + c.nome,
          nome: 'tela:' + c.nome,
          ok: estado === 'aprovado',
          tecto: false,
          ms: 0,
          saida: c.motivo || '',
          estado: { estado, motivo: c.motivo || null },
          registosComCorpo: c.registosComCorpo != null ? c.registosComCorpo : null,
        });
      }
    }
  }

  /* A SAÍDA COMPLETA DE CADA PROVA QUE NÃO PASSOU — é o que permite reproduzir sem correr de novo. */
  for (const r of resultados.filter((x) => x.estado.estado !== 'aprovado')) {
    escrever(path.join(pasta, 'provas', r.nome + '.log'), r.saida || '(sem saída)\n');
  }
  escrever(path.join(pasta, 'ambiente.json'), JSON.stringify({
    quando: new Date().toISOString(),
    commit,
    escopo: alvo,
    ambiente: ambienteItens,
    estaticas: estaticas.map((e) => ({ id: e.id, ok: e.ok, ms: e.ms })),
    provas: resultados.map((r) => ({
      prova: r.prova, estado: r.estado.estado, motivo: r.estado.motivo, ms: r.ms,
    })),
    selecaoErro: selecao.erro,
  }, null, 2) + '\n');

  if (selecao.erro) {
    resultados.push({
      prova: '(seleção)', nome: '(seleção)', ok: false, tecto: false, ms: 0, saida: selecao.erro,
      estado: { estado: 'inconclusivo', motivo: 'não foi possível pedir a seleção ao runner' },
    });
  }

  const { texto, veredicto } = relatorio({
    commit, escopo: alvo, ambienteItens, estaticas, resultados, base, pasta, duracao,
    criterios: CRITERIOS,
  });
  escrever(path.join(pasta, 'relatorio.md'), texto);

  /* A PUBLICAÇÃO PORTÁTIL, DEPOIS DO RELATÓRIO ESTAR EM DISCO — ela copia-o. */
  let publicado = null;
  if (PUBLICAR) {
    try {
      publicado = publicarTexto({ pasta, destino: DESTINO_PUBLICO });
    } catch (erro) {
      publicado = { erro: (erro && erro.message) || String(erro), escritos: [] };
    }
  }

  const contagem = {
    aprovado: resultados.filter((r) => r.estado.estado === 'aprovado').length,
    reprovado: resultados.filter((r) => r.estado.estado === 'reprovado').length,
    naoExecutado: resultados.filter((r) => r.estado.estado === 'nao-executado').length,
    inconclusivo: resultados.filter((r) => r.estado.estado === 'inconclusivo').length,
    regressoes: resultados.filter((r) => severidade(r, base) === 'regressao').length,
    novaInconclusao: resultados.filter((r) => severidade(r, base) === 'nova-lacuna').length,
  };

  if (JSON_SAIDA) {
    console.log(JSON.stringify({
      veredicto, commit, escopo: alvo, contagem,
      estaticas: estaticas.map((e) => ({ id: e.id, ok: e.ok, ms: e.ms })),
      pasta: path.relative(RAIZ, pasta), duracaoMs: duracao,
      publicado: publicado && !publicado.erro ? path.relative(RAIZ, publicado.pasta) : null,
      publicadoErro: publicado && publicado.erro ? publicado.erro : null,
    }, null, 2));
  } else {
    for (const linha of resumo({
      resultados, estaticas, base, pasta, duracao, veredicto, escopo: alvo, commit,
    })) console.log(linha);
    if (publicado && publicado.erro) {
      console.log('validar: a publicação portátil FALHOU — ' + publicado.erro);
    } else if (publicado) {
      console.log('validar: texto publicado em ' + path.relative(RAIZ, publicado.pasta)
        + ' (' + publicado.escritos.length + ' ficheiro(s), sem imagens)');
    }
  }

  /* O EXIT CODE É O DO PORTÃO, E É COERENTE COM O `pre-commit`: só a REGRESSÃO fecha a porta.
   * `inconclusivo` sai 2 — não bloqueia, mas não se confunde com sucesso em script nenhum. */
  if (contagem.regressoes) process.exit(1);
  if (contagem.inconclusivo) process.exit(2);
  process.exit(0);
}

/* O CLASSIFICADOR É EXPORTADO PARA PODER SER MEDIDO. Foi a lição da prova de 01/12/2026: um
 * comportamento que só existe dentro de um `main` que chama `process.exit` não se mede sem o
 * correr a sério, e correr a sério mede o ambiente além do comportamento. `provar-os-quatro-
 * estados.js` importa `classificar` e mede as cinco decisões que distinguem os estados — sem
 * depender de Chrome, de rede ou de qual prova está vermelha hoje. */
module.exports = {
  classificar, severidade, pertinente, ESTATICAS, escopo, resumoDoVeredicto,
  /* A redação é exportada para a prova a medir SEM CORRER UM NAVEGADOR: é função pura, e uma
   * asserção sobre ela custa microssegundos em vez dos doze segundos do cenário. */
  redigir, redigirValor,
};

/**
 * A SEVERIDADE DE UM RESULTADO — a ponte entre o estado e a linha de base.
 *
 * `regressao` é só uma coisa: uma prova que **tinha veredicto** (falhou uma asserção) e não está na
 * linha de base. Uma prova que **não mediu** — `nao-executado` ou `inconclusivo` — nunca é
 * regressão, porque não há resultado que se tenha perdido: há uma medição que não aconteceu. Contá-
 * la como regressão faria o veredicto dizer «REPROVADO» sobre um `NÃO FEITO`, que é exatamente a
 * confusão de 01/12/2026 ao contrário.
 */
function severidade(r, base) {
  const estado = r && r.estado ? r.estado.estado : null;
  if (!estado || estado === 'aprovado') return '';
  if (base && base.has(r.nome)) return 'divida-conhecida';
  return estado === 'reprovado' ? 'regressao' : 'nova-lacuna';
}

/** O veredicto, isolado — a mesma regra que a linha 1 do stdout publica. */
function resumoDoVeredicto({ resultados, base }) {
  const sev = (s) => resultados.filter((r) => severidade(r, base) === s).length;
  const conta = (e) => resultados.filter((r) => r.estado.estado === e).length;
  return sev('regressao') ? 'REPROVADO'
    : (conta('inconclusivo') ? 'INCONCLUSIVO'
      : (conta('nao-executado') ? 'APROVADO COM LACUNAS'
        : (sev('divida-conhecida') ? 'APROVADO SEM REGRESSÃO' : 'APROVADO')));
}

if (require.main === module) {
  principal().catch((erro) => {
    console.error('validar: falha inesperada — ' + ((erro && erro.stack) || erro));
    process.exit(3);
  });
}

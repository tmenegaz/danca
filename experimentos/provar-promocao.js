#!/usr/bin/env node
'use strict';

/*
 * provar-promocao.js — a árvore que sobe é a que se quis, e o que não devia subir não subiu.
 *
 * O QUE ELA MEDE, e são cinco coisas que falham de maneiras diferentes:
 *
 *   1. O QUE É PRECISO ESTÁ LÁ. Uma lista de inclusão falha por omissão, e a omissão é silenciosa
 *      até ao deploy — que é o sítio mais caro desta casa. A prova confirma os caminhos que o CI
 *      chama (`tools/montar-publicacao.js`, `tools/lib-shard.sh`, `porta/`, `modelo/`, `teste/`)
 *      e o que o motor lê em execução.
 *
 *   2. O QUE NÃO PODE SUBIR NÃO SUBIU. `experimentos/`, o `REGISTRO`, os `PLANO-*.md`, os agentes.
 *      A mesma pergunta pelo lado negativo — é ela que apanha uma pasta acrescentada à lista por
 *      engano.
 *
 *   3. O `motor/` É BYTE A BYTE O DA LEAF. É a afirmação central da §8: se os bytes são os mesmos,
 *      repetir a suite no destino não dá informação nenhuma. Mede-se pelo `sha256`, ficheiro a
 *      ficheiro, contra o `git` da origem — não contra a árvore que o próprio instrumento escreveu
 *      (isso seria o instrumento a medir-se a si).
 *
 *   4. A CONFIGURAÇÃO É A DO DESTINO, e este é o ponto onde a promoção pode fazer mais estrago do
 *      que o silêncio. O `wrangler.*.jsonc` traz o namespace de KV e os endereços da casa de
 *      ORIGEM. Se o namespace da leaf viajasse, o beta escreveria na casa da leaf e ninguém notava
 *      até os dados de dois ambientes se misturarem.
 *
 *   5. O MANIFESTO DESCREVE A ÁRVORE. Cada `sha256` do manifesto é recalculado do ficheiro escrito.
 *      Um manifesto que não bate é pior do que não haver manifesto: é uma garantia falsa.
 *
 * E a árvore é EXERCITADA: ela corre o `montar-publicacao` do próprio CI. Uma árvore que tem todos
 * os ficheiros e não monta não está pronta — e descobri-lo aqui custa segundos, no deploy custa um
 * ciclo.
 *
 *   node experimentos/provar-promocao.js
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const PROMOVER = path.join(RAIZ, 'tools/promover.js');

let ok = 0;
let ko = 0;
let naoExecutado = 0;
const provar = (rotulo, condicao, detalhe) => {
  if (condicao) { ok += 1; console.log('  ok    ' + rotulo); }
  else {
    ko += 1;
    console.log('  FALHA ' + rotulo + (detalhe === undefined ? '' : '  → '
      + JSON.stringify(detalhe).slice(0, 300)));
  }
};

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const git = (args) => execFileSync('git', args, { cwd: RAIZ, encoding: 'utf8' }).trim();

/** O `.env` da raiz — só para saber se há com que exercer o cenário do beta. */
function lerEnv() {
  const mapa = {};
  const f = path.join(RAIZ, '.env');
  if (fs.existsSync(f)) {
    for (const linha of fs.readFileSync(f, 'utf8').split('\n')) {
      const m = /^([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/.exec(linha.trim());
      if (m) mapa[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
    }
  }
  return mapa;
}

/** Corre o promotor para uma árvore nova, e devolve o caminho. */
function promover(escolas, extra) {
  const destino = fs.mkdtempSync(path.join(os.tmpdir(), 'promo-'));
  fs.rmdirSync(destino);
  const env = Object.assign({}, process.env, extra || {});
  try {
    const saida = execFileSync(process.execPath, [PROMOVER, '--para', 'beta',
      '--escolas', escolas, '--destino', destino], { cwd: RAIZ, encoding: 'utf8', env });
    return { destino, saida };
  } catch (e) {
    /* A RECUSA É UMA RESPOSTA. O promotor não promove com a árvore por commitar (o marcador
     * afirmaria uma sha que não tem esse conteúdo), e aqui isso não é uma falha da promoção: é
     * uma medição que não se pode fazer hoje. Dizê-lo é diferente de dizer «falhou». */
    const msg = String(e.stderr || e.message);
    if (/por commitar/.test(msg)) {
      console.log('  NÃO EXECUTADO  ' + msg.split('\n')[0].replace(/^promover: /, ''));
      process.exit(2);
    }
    throw e;
  }
}

/** Os ficheiros de uma pasta na árvore, em caminhos relativos POSIX. */
function andar(dir, base) {
  const out = [];
  const visitar = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name === '.git') continue;
      const abs = path.join(d, e.name);
      if (e.isDirectory()) visitar(abs);
      else out.push(path.relative(base, abs).split(path.sep).join('/'));
    }
  };
  if (!fs.existsSync(dir)) return out;
  visitar(dir);
  return out;
}

(async () => {
  const env = lerEnv();
  const temTudo = env.CLOUDFLARE_KV_ID_LEAF && env.CLOUDFLARE_KV_ID_BETA;
  if (!temTudo) {
    console.log('  NÃO EXECUTADO  faltam no `.env` os namespaces da leaf e do beta');
    process.exit(2);
  }

  /* A lista de escolas sai da origem, e não de um nome escrito à mão: a prova mede o instrumento
   * com o dado de hoje, e não com o dado do dia em que foi escrita. */
  const escolas = git(['ls-files', 'escola'])
    .split('\n').filter((f) => f.startsWith('escola/') && f.split('/').length > 2)
    .map((f) => f.split('/')[1]);
  const escolhidas = [...new Set(escolas)].sort().slice(0, 2).join(',');
  if (!escolhidas) {
    console.log('  NÃO EXECUTADO  não há escola nenhuma na origem para promover');
    process.exit(2);
  }

  console.log('\n1 · a árvore promovida tem o que é preciso');
  const { destino, saida } = promover(escolhidas, { LASTRO_BETA_SUBDOMINIO: 'lastro-beta' });
  const existe = (rel) => fs.existsSync(path.join(destino, rel));
  provar('o motor viaja', existe('motor/servidor/producao.js'));
  provar('a porta viaja (é lida pelo montar-publicacao)', existe('porta/index.html'));
  provar('o modelo viaja (é lido pelo check-schemas)', existe('modelo'));
  provar('o teste viaja (o motor lê-o em execução)', existe('teste'));
  provar('os índices viajam', existe('indices/acervo.json') && existe('indices/esquema'));
  provar('a biblioteca viaja', existe('biblioteca'));
  provar('o `tools/` que o CI chama viaja',
    existe('tools/montar-publicacao.js') && existe('tools/lib-shard.sh')
    && existe('tools/check-identidade.js') && existe('tools/escolas-para-publicar.js'));
  provar('os workflows do ambiente viajam',
    existe('.github/workflows/publicar.yml') && existe('.github/workflows/derivados.yml'));
  provar('as actions que o CI usa viajam', existe('.github/actions/preparar-node/action.yml'));
  provar('o `package.json` viaja (o `npm ci` depende dele)', existe('package.json'));
  provar('o manifesto é escrito', existe('MANIFESTO-DA-PROMOCAO.json'));
  /* O DECK VIAJA PORQUE UM GATE O LÊ. O `check-identidade` declara-o como consumidor dos tokens e
   * recusa-se a correr quando ele falta — medido no beta, run 47713900806: o `publicar` parou em
   * «consumidor declarado não existe». A regra que isto ensina é mais larga do que o deck: o que um
   * gate LÊ tem de viajar, ou o gate não corre no destino e o destino fica com um portão a menos. */
  provar('o deck viaja (o `check-identidade` lê-o como consumidor)',
    existe('apresentacoes/apresentacao-01-rizoma/apresentacao-ballet.md'));
  /* O BIT DE EXECUÇÃO É CONTEÚDO. `hash-ciclo.sh` sem ele dá «Permission denied» — medido no beta,
   * run 47713900828, no `derivados`. Confere-se a invariante inteira e não um exemplo, e só sobre os
   * que a promoção ACEITA: um executável da bancada (`experimentos/`) não viaja, e exigi-lo aqui
   * seria a prova a pedir o que o instrumento recusa de propósito. */
  const executaveis = git(['ls-files', '-s'])
    .split('\n').filter((l) => l.startsWith('100755 '))
    .map((l) => l.slice(l.indexOf('\t') + 1))
    .filter(existe);
  const semBit = executaveis.filter((rel) => (fs.statSync(path.join(destino, rel)).mode & 0o111) === 0);
  provar('todo o ficheiro executável que viaja chega executável (' + executaveis.length + ')',
    executaveis.length > 0 && semBit.length === 0, semBit.slice(0, 6));
  provar('e o promotor DIZ o que ficou de fora', /ficou de fora:/.test(saida), saida.split('\n')[3]);

  console.log('\n2 · o que não pode subir não subiu');
  const tudo = andar(destino, destino);
  provar('de `experimentos/` só viaja o que as bancadas do `publicar` exigem',
    !tudo.some((f) => f.startsWith('experimentos/')
      && !f.startsWith('experimentos/propostas/') && f !== 'experimentos/lib-pacote.js'));  provar('nenhum `README.md` de planeamento na raiz', !existe('README.md'));
  provar('nenhum `PLANO-*.md`, `REGISTRO*`, `AGENTS.md`',
    !tudo.some((f) => /^(PLANO-|REGISTRO|AGENTS|HANDOFF|ESTADO-ATUAL|CONGELAMENTO|METODO|REGRAS|PROTOCOLO|IDEIA-|ARQUITETURA-|PLANEJAMENTO-|TRANSFERENCIA-IA)/.test(f)));
  provar('o deck não é SERVIDO — só o fonte dele viaja, e o `publicar` não o monta',
    !tudo.some((f) => /^apresentacoes\/apresentacao-01-rizoma\/(out|pdf)\//.test(f)));
  provar('nenhum agente, skill ou instruction', !tudo.some((f) => /^\.github\/(skills|agents|instructions)\//.test(f)));
  provar('nenhum `.dev.vars`, `.env` ou `.senhas-locais`',
    !tudo.some((f) => /(^|\/)(\.dev\.vars|\.env|\.senhas-locais|\.escolas-teste)$/.test(f)));
  provar('nenhuma `publicacao/` — o CI reconstrói-a (e o plano dizia o contrário)',
    !tudo.some((f) => f.startsWith('publicacao/')));

  console.log('\n3 · os workflows levados encontram o que EXECUTAM');
  /* A INVARIANTE GERAL, e é ela que apanha as omissões que as asserções por nome não apanham. Extrai
   * de cada `run:` as linhas que executam um ficheiro (`node`, `bash`, `sh`, `python`, `./`) e exige
   * que o caminho exista na árvore. Foi escrita depois de três deploys falhados no beta e ainda
   * encontrou uma quarta: o `publicar` executa `experimentos/propostas/*.js`, que não viajava.
   *
   * Só as linhas que executam contam. Um caminho citado em `paths:` (o gatilho do workflow) ou num
   * comentário não é uma dependência do job, e exigi-lo faria a prova pedir o que a promoção recusa
   * de propósito. */
  const nosWorkflows = andar(path.join(destino, '.github/workflows'), destino);
  const executados = new Set();
  for (const rel of nosWorkflows) {
    const txt = fs.readFileSync(path.join(destino, rel), 'utf8');
    for (const linha of txt.split('\n')) {
      const m = /(?:^|\s)(?:node|bash|sh|python3?|\.\/)\s+([A-Za-z0-9_.@/-]+\.(?:js|sh|py|cjs|mjs))/g;
      let x;
      while ((x = m.exec(linha)) !== null) executados.add(x[1]);
    }
  }
  const ausentes = [...executados].filter((p) => !existe(p));
  provar('os caminhos que os workflows executam existem na árvore (' + executados.size + ')',
    executados.size > 0 && ausentes.length === 0, ausentes.slice(0, 8));

  console.log('\n4 · o `motor/` é byte a byte o da leaf');
  const doMotor = andar(path.join(destino, 'motor'), destino);
  const naOrigem = git(['ls-files', 'motor']).split('\n').filter(Boolean);
  provar('o `motor/` tem os mesmos ficheiros', doMotor.length === naOrigem.length,
    { destino: doMotor.length, origem: naOrigem.length });
  const divergentes = [];
  for (const rel of naOrigem) {
    const a = fs.readFileSync(path.join(RAIZ, rel));
    const b = fs.existsSync(path.join(destino, rel)) ? fs.readFileSync(path.join(destino, rel)) : null;
    if (!b || sha256(a) !== sha256(b)) divergentes.push(rel);
  }
  provar('e todos com o mesmo `sha256`', divergentes.length === 0, divergentes.slice(0, 4));

  console.log('\n5 · a configuração é a do destino, e não a da origem');
  const conf = fs.readFileSync(path.join(destino, 'wrangler.danca.jsonc'), 'utf8');
  const confShard = fs.readFileSync(path.join(destino, 'wrangler.lastro-teste.jsonc'), 'utf8');
  provar('o KV é o do BETA', conf.indexOf(env.CLOUDFLARE_KV_ID_BETA) !== -1);
  provar('e o da LEAF não aparece em config nenhuma',
    conf.indexOf(env.CLOUDFLARE_KV_ID_LEAF) === -1 && confShard.indexOf(env.CLOUDFLARE_KV_ID_LEAF) === -1);
  provar('os endereços do painel são os do beta',
    conf.indexOf('danca.lastro-beta.workers.dev') !== -1
    && conf.indexOf('lastro-leaf.workers.dev') === -1);
  /* O COMENTÁRIO NÃO PODE MENTIR: o valor é do beta, e a prosa não pode dizer «leaf». */
  provar('e o comentário do namespace fala em «esta casa», não numa casa que já não é a dele',
    conf.indexOf('NAMESPACE **DESTA CASA**') !== -1);

  console.log('\n6 · o manifesto descreve a árvore que foi escrita');
  const manifesto = JSON.parse(fs.readFileSync(path.join(destino, 'MANIFESTO-DA-PROMOCAO.json'), 'utf8'));
  const nomes = Object.keys(manifesto.ficheiros);
  provar('o manifesto tem a origem e a sha', manifesto.origem === 'tmenegaz/danca'
    && /^[0-9a-f]{40}$/.test(manifesto.sha), { origem: manifesto.origem, sha: manifesto.sha.slice(0, 8) });
  provar('lista os ficheiros todos que a árvore tem',
    nomes.length >= tudo.length - 1, { manifesto: nomes.length, arvore: tudo.length });
  const mentem = nomes.filter((rel) => {
    const abs = path.join(destino, rel);
    return !fs.existsSync(abs) || sha256(fs.readFileSync(abs)) !== manifesto.ficheiros[rel].sha256;
  });
  provar('e cada `sha256` do manifesto bate com o ficheiro', mentem.length === 0, mentem.slice(0, 4));

  console.log('\n7 · a árvore MONTA — o teste que o deploy faria');
  let montou = '';
  try {
    montou = execFileSync(process.execPath,
      [path.join(destino, 'tools/montar-publicacao.js'), '--shard', 'lastro-teste'],
      { cwd: destino, encoding: 'utf8', stdio: 'pipe',
        env: Object.assign({}, process.env, { NODE_PATH: path.join(RAIZ, 'node_modules') }) });
  } catch (e) {
    montou = 'ERRO: ' + String(e.stderr || e.message).slice(0, 400);
  }
  provar('o `montar-publicacao --shard` do CI corre na árvore promovida', /escola\(s\)/.test(montou),
    montou.slice(-300));
  provar('e o resultado não fica versionado na árvore (o `.gitignore` viajou)',
    fs.readFileSync(path.join(destino, '.gitignore'), 'utf8').indexOf('publicacao') !== -1
    || !fs.existsSync(path.join(destino, 'publicacao')));

  /* AS BANCADAS SÃO EXERCITADAS, e não só contadas. Foi este exercício que encontrou a quarta e a
   * quinta omissão: `construir.js` viajava e morria em «Cannot find module '../lib-pacote.js'», que
   * por sua vez exigia `escola/expurgar.js`, que o filtro de `escola/` deixava de fora. Nenhuma
   * asserção por nome as apanharia — só executar. O `node_modules` empresta-se da leaf porque o CI
   * corre `npm ci` antes disto; o que se mede é a ÁRVORE, não as dependências. */
  console.log('\n8 · os passos que o `publicar.yml` executa correm na árvore');
  for (const s of ['construir', 'propor-linha-de-base', 'propor-escola']) {
    let saida = '';
    try {
      saida = execFileSync(process.execPath, [path.join(destino, 'experimentos/propostas', s + '.js')],
        { cwd: destino, encoding: 'utf8', stdio: 'pipe',
          env: Object.assign({}, process.env, { NODE_PATH: path.join(RAIZ, 'node_modules') }) });
      provar('`experimentos/propostas/' + s + '.js` corre', true);
    } catch (e) {
      provar('`experimentos/propostas/' + s + '.js` corre', false,
        String(e.stderr || e.message).split('\n').filter((l) => /Error|Cannot/.test(l)).slice(0, 2));
    }
  }
  /* E O REANCORAMENTO DO `derivados`, na forma exata em que o workflow o chama. Sem o bit de
   * execução isto não é «divergiu»: é «Permission denied», que o `if` do workflow lê como divergência
   * e manda reancorar — um ciclo íntegro a ser reancorado por um ficheiro que não corre. */
  let ancora = '';
  try {
    ancora = execFileSync(path.join(destino, 'tools/hash-ciclo.sh'), ['demi-plie', '01',
      'breu-cortina-branca-bale-classico', '--check'],
      { cwd: destino, encoding: 'utf8', stdio: 'pipe' });
  } catch (e) {
    ancora = 'ERRO: ' + String(e.stderr || e.message).slice(0, 300);
  }
  provar('e o `hash-ciclo.sh --check` do `derivados` corre e diz a âncora íntegra',
    /âncora íntegra|íntegro/.test(ancora), ancora.slice(-240));

  /* ESTA SECÇÃO SÓ CORRE COM A ÁRVORE LIMPA, e não é uma limitação da prova: é o guarda do
   * marcador a funcionar. `--empurrar` recusa quando um ficheiro que viaja está por commitar,
   * porque o `Promovido-de:` afirmaria uma sha que não tem esse conteúdo. Num `pre-commit` a árvore
   * está suja por construção — portanto aqui diz-se «não executado», e não se finge um verde. */
  const sujosAgora = git(['status', '--porcelain', '--untracked-files=no']).split('\n').filter(Boolean);
  if (sujosAgora.length) {
    naoExecutado += 1;
    console.log('\n9 · a árvore assenta em cima do destino');
    console.log('  NÃO EXECUTADO  a árvore tem ' + sujosAgora.length + ' ficheiro(s) por commitar:'
      + ' `--empurrar` recusa (o marcador afirmaria uma sha que não tem esse conteúdo).'
      + ' Corre com a árvore limpa.');
  } else {
    /* ── 9. A ÁRVORE ASSENTA EM CIMA DO DESTINO ───────────────────────────────────────────────
     * O defeito que isto prende, medido a 07/12/2026 com três pushes no `danca-beta`: o force-push
     * de história nova NÃO dispara o CI do destino, e o commit normal — que dispara — é recusado
     * pelo `conferir-promocao.js`, que exige o marcador. O único caminho que o portão aceita era o
     * único em que o portão não corria.
     *
     * Mede-se com um repositório BARE local: nada toca no ar. Três coisas, e a terceira é a que
     * costuma passar despercebida — um ficheiro que sai da lista de inclusão tem de SAIR do destino,
     * senão fica lá para sempre e a árvore deixa de ser a promoção. */
    console.log('\n9 · a árvore assenta em cima do destino, e o push é fast-forward');
    const bare = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'destino-')), 'destino.git');
    execFileSync('git', ['init', '-q', '--bare', bare]);
  /* O BARE NASCE COM `HEAD` EM `master`, e a promoção empurra `main`. Sem esta linha o `clone` do
   * passo seguinte traria um ramo por nascer chamado `master` e o `push origin main` falharia com
   * «failed to push some refs» — medido a 07/12/2026, e é o tipo de detalhe que faz uma prova
   * parecer um defeito do código que ela mede. */
  execFileSync('git', ['--git-dir', bare, 'symbolic-ref', 'HEAD', 'refs/heads/main']);
    const noBare = (args) => execFileSync('git', ['--git-dir', bare].concat(args),
      { encoding: 'utf8' }).trim();
    const promoverEmpurrando = () => {
      const d = fs.mkdtempSync(path.join(os.tmpdir(), 'promo-push-'));
      fs.rmSync(d, { recursive: true, force: true });
      execFileSync(process.execPath, [PROMOVER, '--para', 'beta', '--escolas', escolhidas,
        '--destino', d, '--empurrar'], { cwd: RAIZ, encoding: 'utf8', stdio: 'pipe',
        env: Object.assign({}, process.env, {
          DESTINO_REMOTO: bare, LASTRO_BETA_SUBDOMINIO: 'lastro-beta' }) });
      execFileSync('git', ['push', '-q', 'destino', 'main'], { cwd: d, encoding: 'utf8', stdio: 'pipe' });
      return d;
    };

    const d1 = promoverEmpurrando();
    provar('o primeiro push, num destino vazio, entra e é fast-forward',
      noBare(['rev-list', '--count', 'main']) === '1', noBare(['rev-list', '--count', 'main']));

    /* UMA SOBRA NO DESTINO: um ficheiro que lá estava e não viaja. É semeado à mão para que a
     * asserção seguinte meça a LIMPEZA e não a ausência. */
    const semear = fs.mkdtempSync(path.join(os.tmpdir(), 'semear-'));
    execFileSync('git', ['clone', '-q', bare, semear], { encoding: 'utf8' });
    fs.writeFileSync(path.join(semear, 'sobra.txt'), 'estava no destino e não viaja\n');
    execFileSync('git', ['add', '-A'], { cwd: semear });
    execFileSync('git', ['-c', 'user.name=s', '-c', 'user.email=s@l', 'commit', '-q', '-m', 'sobra'],
      { cwd: semear });
    execFileSync('git', ['push', '-q', 'origin', 'main'], { cwd: semear });

    const antes = noBare(['rev-parse', 'main']);
    const d2 = promoverEmpurrando();
    const depois = noBare(['rev-parse', 'main']);
    provar('a promoção seguinte assenta em cima da anterior (o pai é o commit que lá estava)',
      noBare(['rev-parse', 'main^']) === antes, { antes: antes.slice(0, 8), depois: depois.slice(0, 8) });
    provar('e a história cresce em vez de ser refeita (2 commits de promoção + a sobra)',
      Number(noBare(['rev-list', '--count', 'main'])) >= 3);
    let sobrou = true;
    try { noBare(['cat-file', '-e', 'main:sobra.txt']); } catch (e) { sobrou = false; }
    provar('e o que estava no destino e já não viaja é APAGADO', sobrou === false);

    /* ── 9b. UM DESTINO ILEGÍVEL NÃO É UM DESTINO VAZIO ────────────────────────────────────────
     * O defeito, medido a 07/12/2026 na promoção para o beta: com o PAT da leaf em
     * `DESTINO_REMOTO` — que não lê o repositório privado do beta —, o `fetch` respondeu 404, e o
     * código leu isso como «o destino está vazio», criando um commit de RAIZ em vez de assentar em
     * cima do que lá estava. O push foi recusado por non-fast-forward, e foi assim que se viu.
     *
     * MAS O SINTOMA PODIA SER OUTRO, e é o que esta asserção prende: um destino que ninguém
     * empurrou desde sempre teria ACEITADO o push de raiz, a história encadeada teria sido
     * substituída em silêncio, e o CI teria disparado como se nada fosse.
     *
     * O caminho ilegível é um `DESTINO_REMOTO` que não existe: não toca no ar e não precisa de
     * credencial nenhuma para falhar. */
    const promotorFalhou = () => {
      const d = fs.mkdtempSync(path.join(os.tmpdir(), 'promo-cego-'));
      fs.rmSync(d, { recursive: true, force: true });
      try {
        execFileSync(process.execPath, [PROMOVER, '--para', 'beta', '--escolas', escolhidas,
          '--destino', d, '--empurrar'], { cwd: RAIZ, encoding: 'utf8', stdio: 'pipe',
          env: Object.assign({}, process.env, {
            DESTINO_REMOTO: path.join(os.tmpdir(), 'nao-existe-' + Date.now() + '.git'),
            LASTRO_BETA_SUBDOMINIO: 'lastro-beta' }) });
        fs.rmSync(d, { recursive: true, force: true });
        return { recusou: false, saida: '' };
      } catch (e) {
        const saida = String(e.stderr || '') + String(e.stdout || '');
        fs.rmSync(d, { recursive: true, force: true });
        return { recusou: true, saida };
      }
    };
    const cego = promotorFalhou();
    provar('um destino que não se lê ABORTA a promoção em vez de criar uma raiz',
      cego.recusou === true);
    provar('e diz que não é um destino vazio, em vez de o presumir',
      /Isto NÃO é um destino vazio/.test(cego.saida), cego.saida.slice(-300));
    provar('e nunca anuncia «o destino está vazio» sobre um destino ilegível',
      /o destino está vazio/.test(cego.saida) === false);
    provar('o marcador continua a existir para o portão',
      /Promovido-de: /.test(noBare(['log', '-1', '--format=%b', 'main'])));

    for (const d of [d1, d2, semear, path.dirname(bare)]) {
      fs.rmSync(d, { recursive: true, force: true });
    }
  }

  fs.rmSync(destino, { recursive: true, force: true });

  /* ── 10. A PROMOÇÃO DO BETA PARA A PROD ────────────────────────────────────────────────────
   * O guarda da prod só aceita commits que venham do BETA (`ORIGEM_ESPERADA`), portanto é a única
   * promoção que a prod recebe — e era a única que o ajuste de configuração não sabia fazer.
   *
   * O DEFEITO, medido a 07/12/2026: o código presumia que a configuração vinha sempre da leaf, e
   * fazia `troca(kvLeaf, kvDestino)`. Com uma configuração de BETA à entrada, a troca não fazia
   * nada e a produção ficava com o KV do beta, `GITHUB_REPO: "danca-beta"` e o HOST do painel em
   * `…lastro-beta.workers.dev`. Nada disso falha alto: a produção abriria, com o dado do beta, e
   * «as alunas não estão lá» lê-se como perda de dados.
   *
   * AQUI MEDE-SE A FUNÇÃO, com uma configuração de beta à entrada — não o fluxo inteiro (esse é a
   * §9, e o fluxo real foi exercitado à parte). A função é o que tinha o defeito. */
  console.log('\n10 · a promoção do beta para a prod põe a prod na config, e não o beta');
  const promotor = require(path.join(RAIZ, 'tools/promover.js'));
  const { ajustarConfiguracao } = promotor;
  const factos = {
    kvLeaf: env.CLOUDFLARE_KV_ID_LEAF, kvBeta: env.CLOUDFLARE_KV_ID_BETA,
    kvProd: env.CLOUDFLARE_KV_ID_PROD, subdominioBeta: env.LASTRO_BETA_SUBDOMINIO,
    /* AS TRÊS CONTAS (07/12/2026): a `var` `CLOUDFLARE_ACCOUNT_ID` passou a ser trocada pelo
     * promotor, e ele recusa quando falta — a §10 mede a configuração da produção. */
    contaLeaf: env.CLOUDFLARE_ACCOUNT_ID_LEAF, contaBeta: env.CLOUDFLARE_ACCOUNT_ID_BETA,
    contaProd: env.CLOUDFLARE_ACCOUNT_ID_PROD,
  };
  /* A árvore de beta é construída aqui outra vez: a da §1 já foi apagada no fim da §9, e uma prova
   * que dependesse de ordem seria uma prova frágil. */
  const arvoreBeta = promover(escolhidas, { LASTRO_BETA_SUBDOMINIO: env.LASTRO_BETA_SUBDOMINIO || 'lastro-beta' });
  const configDoBeta = fs.readFileSync(path.join(arvoreBeta.destino, 'wrangler.danca.jsonc'), 'utf8');
  provar('o ponto de partida é mesmo uma configuração de BETA',
    configDoBeta.indexOf(factos.kvBeta) !== -1, factos.kvBeta);

  const comoProd = ajustarConfiguracao(configDoBeta, 'prod', factos);
  provar('a prod fica com o SEU namespace', comoProd.indexOf(factos.kvProd) !== -1);
  provar('e o namespace do beta não aparece', comoProd.indexOf(factos.kvBeta) === -1);
  provar('e o da leaf também não', comoProd.indexOf(factos.kvLeaf) === -1);
  provar('o repositório do GitHub é o da prod', /"GITHUB_REPO":\s*"danca-prod"/.test(comoProd));
  provar('e o repositório do beta não fica lá', comoProd.indexOf('"danca-beta"') === -1);
  /* ESTA ASSERÇÃO EXIGIA AS DUAS `var` IGUAIS — E ERA O DEFEITO ESCRITO COMO EXPECTATIVA
   * (corrigida a 08/12/2026). Ela pedia `HOST_PUBLICO: "danca.padd.com.br"`, que é o painel, atrás
   * de senha: o endereço público da produção tem de ser `lastro.padd.com.br`. Enquanto a prova
   * pediu a coisa errada, ela defendia o defeito — e foi por isso que ele passou.
   *
   * A regra que fica são duas perguntas separadas, porque são dois endereços: o painel é o da
   * casa; o público é o do domínio em que uma escola se cadastra. */
  provar('o painel aponta ao domínio da prod',
    /"HOST_DONO":\s*"danca\.padd\.com\.br"/.test(comoProd));
  provar('e o endereço PÚBLICO é o `lastro`, não o painel',
    /"HOST_PUBLICO":\s*"lastro\.padd\.com\.br"/.test(comoProd));
  provar('e não a um `workers.dev` de outro ambiente', comoProd.indexOf('lastro-beta.workers.dev') === -1);
  provar('a escola deixa de vir pelo caminho (na prod vem pelo host)',
    !/"ESCOLA_POR_CAMINHO"/.test(comoProd));

  /* A MESMA CONFIGURAÇÃO A PARTIR DA LEAF TEM DE DAR O MESMO RESULTADO. É a asserção que impede a
   * correção de ter trocado um pressuposto por outro: o destino manda, não a origem. */
  const configDaLeaf = fs.readFileSync(path.join(RAIZ, 'wrangler.danca.jsonc'), 'utf8');
  const daLeaf = ajustarConfiguracao(configDaLeaf, 'prod', factos);
  provar('e da LEAF para a prod dá exactamente a mesma configuração', daLeaf === comoProd);

  /* O REGIME DE TESTE NÃO VIAJA PARA A PROD (07/12/2026). A `raiz.js` passou a ler
   * `CARENCIA_DE_TESTE_MINUTOS` do `env` — é o que permite ensaiar o expurgo com minutos sem
   * tocar no código. Mas uma `var` escrita no `wrangler.*.jsonc` VIAJA, e chegaria à produção.
   *
   * Mede-se nos dois sentidos, e o segundo é o que se esquece: a prod tem de a REMOVER, e o beta
   * tem de a MANTER — senão a correção tira o ensaio a quem precisa dele. E mede-se o texto
   * resultante como JSON: uma remoção que deixe uma vírgula órfã parte o ficheiro, e o `wrangler`
   * falha com uma mensagem que não nomeia a causa. */
  console.log('\n11 · o regime de teste não viaja para a prod, e continua a poder ensaiar-se no beta');
  const comRegime = configDaLeaf.replace(/"HOST_DONO":\s*"[^"]*"/,
    '"HOST_DONO": "danca.lastro-leaf.workers.dev",\n    "CARENCIA_DE_TESTE_MINUTOS": "5"');
  const prodComRegime = ajustarConfiguracao(comRegime, 'prod', factos);
  const betaComRegime = ajustarConfiguracao(comRegime, 'beta', factos);
  /* MEDE-SE A CHAVE, e não o texto: o `wrangler.danca.jsonc` CITA o nome num comentário (a nota do
   * regime), e um `indexOf` sobre o ficheiro inteiro reprovaria uma remoção que funcionou. É a
   * diferença entre «o nome aparece» e «a chave existe» — e é a assinatura de uma asserção que
   * mede a prosa em vez do código. */
  const temAChave = (t) => /"CARENCIA_DE_TESTE_MINUTOS"\s*:/.test(t);
  provar('a config da prod NÃO leva a chave `CARENCIA_DE_TESTE_MINUTOS`', !temAChave(prodComRegime));
  provar('…e a do beta leva-a (senão tirava-se o ensaio a quem precisa dele)', temAChave(betaComRegime));
  let jsonOk = true;
  try { JSON.parse(prodComRegime.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')); }
  catch (e) { jsonOk = false; }
  provar('…e a remoção deixa o JSON válido (uma vírgula órfã partiria o deploy)', jsonOk);

  /* E AS TRÊS FORMAS DO VALOR, mais o caso em que a var ABRE o bloco — que é o que deixa a vírgula
   * órfã se a remoção só olhar para trás. */
  const formas = {
    texto: '"HOST_DONO": "x",\n    "CARENCIA_DE_TESTE_MINUTOS": "5"',
    numero: '"HOST_DONO": "x",\n    "CARENCIA_DE_TESTE_MINUTOS": 5',
    nulo: '"HOST_DONO": "x",\n    "CARENCIA_DE_TESTE_MINUTOS": null',
  };
  const sobra = [];
  for (const [nome, corpo] of Object.entries(formas)) {
    /* O NAMESPACE DA LEAF VAI NO TEXTO, e é obrigatório: o promotor recusa uma configuração cuja
     * origem não consegue ler — e recusar é o comportamento certo. Aqui ele é um valor inventado,
     * porque o que se mede é a remoção e não a leitura do ambiente. */
    const out = ajustarConfiguracao('{\n  "kv": { "id": "aaaa" },\n  "vars": {\n    ' + corpo + '\n  }\n}',
      'prod', { kvLeaf: 'aaaa', kvBeta: 'bbbb', kvProd: 'cccc', subdominioBeta: 'lastro-beta',
        contaLeaf: 'dddd', contaBeta: 'eeee', contaProd: 'ffff' });
    if (/"CARENCIA_DE_TESTE_MINUTOS"\s*:/.test(out)) sobra.push(nome);
  }
  provar('as três formas do valor são removidas (texto, número e null)', sobra.length === 0, sobra);

  /* E UMA CONFIGURAÇÃO QUE NÃO SE RECONHECE NÃO SE ADIVINHA. */
  let recusou = false;
  try { ajustarConfiguracao('namespace "id": "nao-e-de-ninguem"', 'prod', factos); }
  catch (e) { recusou = /não sei de que ambiente/.test(e.message); }
  provar('uma configuração de origem desconhecida é RECUSADA, e não adivinhada', recusou);

  /* ── 12. «NENHUMA ESCOLA» É UM ESTADO, E TEM DE SER DIZÍVEL ──────────────────────────────────
   * Na produção, zero escolas é o estado REAL desde o expurgo de 07/12/2026 — e era indizível: o
   * comando exigia `--escolas`, e a única saída era inventar uma escola, o que poria uma escola de
   * teste no ambiente que só serve clientes. É a família do `--sem-escolas`: um estado legítimo
   * sem nome força quem opera a mentir.
   *
   * Mede-se a RECUSA, e é de propósito: o caminho que corre é o que a §9 já exercita. O que aqui se
   * prende é que o comando não aceite «nenhuma» por acidente — nem no beta, nem junto com uma lista,
   * nem sem tag. */
  console.log('\n12 · «nenhuma escola» tem nome, e só a prod o aceita');
  const corre = (args) => {
    try {
      execFileSync(process.execPath, [PROMOVER].concat(args),
        { cwd: RAIZ, encoding: 'utf8', stdio: 'pipe' });
      return { recusou: false, msg: '' };
    } catch (e) { return { recusou: true, msg: String(e.stderr || '') }; }
  };
  const semNenhuma = corre(['--para', 'beta', '--tag', 'prod-2026-12-07.1', '--sem-escolas', '--seco']);
  provar('o beta RECUSA um ambiente sem escolas (não ensaiaria nada)',
    semNenhuma.recusou && /só vale para a prod/.test(semNenhuma.msg), semNenhuma.msg.trim());
  const contraditorio = corre(['--para', 'prod', '--tag', 'prod-2026-12-07.1',
    '--sem-escolas', '--escolas', 'breu', '--seco']);
  provar('e recusa `--sem-escolas` junto com uma lista (as duas dizem coisas contrárias)',
    contraditorio.recusou && /contrárias/.test(contraditorio.msg), contraditorio.msg.trim());
  const semNada = corre(['--para', 'prod', '--tag', 'prod-2026-12-07.1', '--seco']);
  provar('e sem uma coisa nem outra nomeia as duas saídas em vez de dizer só «informe --escolas»',
    semNada.recusou && /--sem-escolas/.test(semNada.msg), semNada.msg.trim());

  /* ── 12b. UM FICHEIRO DE PACOTE NÃO É MATERIAL DO PROFESSOR ────────────────────────────────
   * O `README.md` do professor viaja sem escola nenhuma — é isso que faz um professor novo existir
   * no destino. Mas o mesmo nome existe DENTRO de um pacote, e ali ele não é do professor: levava
   * a PASTA do pacote consigo e mais nada.
   *
   * O QUE ISSO PARTIU, medido a 08/12/2026: o deploy da produção parou em sete erros do
   * `check-identidade` («a verificação Circuito»), a exigir `assets/style.css`, `assets/nav.js`,
   * o favicon e os quatro contratos da porta — em ficheiros de um pacote que ninguém promoveu. A
   * árvore tinha a pasta e não tinha o pacote, e nenhuma das duas coisas se via olhando para ela.
   *
   * A asserção pergunta pelo caminho, e não pelo ficheiro: uma pasta de pacote a aparecer no
   * destino é o defeito, tenha ela o que tiver dentro. */
  console.log('\n12b · uma pasta de pacote de ciclo não viaja sem a escola dela');
  const semEscolasAgora = (() => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'promo-vazio-'));
    fs.rmdirSync(d);
    try {
      execFileSync(process.execPath, [PROMOVER, '--para', 'prod', '--sem-escolas',
        '--tag', 'prod-2026-12-07.1', '--destino', d], { cwd: RAIZ, encoding: 'utf8', stdio: 'pipe' });
      return d;
    } catch (e) {
      if (/por commitar/.test(String(e.stderr || ''))) {
        console.log('  NÃO EXECUTADO  a árvore tem ficheiros por commitar.');
        return '';
      }
      throw e;
    }
  })();
  if (semEscolasAgora) {
    const pastasDePacote = [];
    const andar = (dir, rel) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const novoRel = rel ? rel + '/' + e.name : e.name;
        if (e.isDirectory()) andar(path.join(dir, e.name), novoRel);
        else if (/^professores\/[^/]+\/ciclos\/ciclo-\d+-[^/]+\//.test(novoRel)) pastasDePacote.push(novoRel);
      }
    };
    andar(semEscolasAgora, '');
    provar('nenhum ficheiro de dentro de um pacote de ciclo viaja sem a escola', pastasDePacote.length === 0,
      pastasDePacote.slice(0, 3));
    provar('…e o `README` do professor solto continua a viajar (senão nenhum professor novo existe lá)',
      fs.existsSync(path.join(semEscolasAgora, 'professores/README.md')));

    /* ── 12c. A ÁRVORE SEM ESCOLAS PASSA O PASSO DAS BANCADAS DO CI ───────────────────────────
     * O `publicar.yml` executa `experimentos/propostas/construir.js` em TODO o destino. O
     * `construir.js` mede UM pacote concreto, escrito à mão no ficheiro, e numa árvore sem ele
     * rebentou com `ENOENT … captura-aula-05.json` — e derrubou o deploy da produção. O motor novo
     * não chegou ao ar por causa de uma bancada que não tinha o que medir.
     *
     * Corre-se o mesmo comando que o CI corre, na árvore que se promoveu: é a única asserção que
     * responde à pergunta que interessa — «este passo passa nesta árvore?». */
    const bancada = (() => {
      try {
        return { ok: true, saida: execFileSync(process.execPath,
          [path.join(semEscolasAgora, 'experimentos/propostas/construir.js')],
          { cwd: semEscolasAgora, encoding: 'utf8', stdio: 'pipe' }) };
      } catch (e) { return { ok: false, saida: String(e.stderr || e.message) }; }
    })();
    provar('o passo das bancadas do CI corre numa árvore sem escolas', bancada.ok,
      (bancada.saida || '').slice(0, 300));
    provar('…e diz que não executou, em vez de fingir que construiu',
      /não executado /.test(bancada.saida || ''));

    /* ── 12e. UMA ÁRVORE SEM ESCOLAS NÃO TEM PROFESSOR NENHUM (08/12/2026) ────────────────────
     *
     * O QUE A PRODUÇÃO MOSTROU. Promovida com `--sem-escolas` — o estado «ainda não há escola
     * nenhuma» —, a árvore ficou com DEZOITO professores de ensaio: 110 ficheiros de `perfil.json`
     * e esquemas de gente que não existe. O filtro levava os genéricos de todos, sempre, e a
     * justificação antiga («um professor novo tem de os levar sem escola nenhuma») já não se
     * sustenta: os cinco esquemas são provisionados no destino pelo `schemas-do-ciclo.js`, a partir
     * do molde que viaja sempre.
     *
     * A ASSERÇÃO É PELO CAMINHO, e conta pastas: no estado «sem escolas» só o `README.md` da pasta
     * pode existir. E a regra que decide isso é conferida à parte, porque uma asserção que só olha
     * a árvore não distingue «a regra está certa» de «hoje não havia professores». */
    const pastasDeProfessor = [];
    const pastas = (dir, rel) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const novo = rel ? rel + '/' + e.name : e.name;
        if (e.isDirectory()) pastas(path.join(dir, e.name), novo);
        else if (/^professores\/(?!README\.md$)/.test(novo)) pastasDeProfessor.push(novo);
      }
    };
    if (fs.existsSync(path.join(semEscolasAgora, 'professores'))) pastas(path.join(semEscolasAgora, 'professores'), 'professores');
    provar('uma árvore sem escolas não leva ficheiro de professor nenhum', pastasDeProfessor.length === 0,
      pastasDeProfessor.slice(0, 3));

    provar('…e a regra que o decide: sem escolas, nenhum professor viaja',
      promotor.professoresDasEscolas([]).size === 0, null);
    provar('…com uma escola, viaja o professor DELA',
      [...promotor.professoresDasEscolas(['breu'])].join(',') === 'demi-plie',
      [...(promotor.professoresDasEscolas(['breu']) || [])]);
    provar('…e um elo que não diga o professor devolve «não sei», e não uma lista curta',
      promotor.professoresDasEscolas(['nao-existe']) === null, null);

    fs.rmSync(semEscolasAgora, { recursive: true, force: true });
  }

  /* ── 13. A PRODUÇÃO SÓ RECEBE ESCOLA DE CLIENTE ─────────────────────────────────────────────
   * Decisão da proprietária, 07/12/2026: «as escolas de teste vivem só na leaf e no beta; nascem
   * na leaf, passam ao beta e morrem antes da produção».
   *
   * O caminho que isto fecha é o que a promoção desta semana mostrou: o beta é onde o ensaio
   * continua vivo, e `--escolas` é livre — bastava `--para prod --escolas breu,clablun` e as duas
   * iam. Nada no comando a isso se opunha.
   *
   * OS TRÊS CASOS, e o terceiro é o que costuma faltar numa prova de portão: um portão que recusa
   * tudo também «recusa o teste». Sem a asserção do cliente declarado, uma regra invertida por
   * engano (recusar quem declara cliente) passaria verde. */
  console.log('\n13 · a produção só recebe escola de cliente');
  const promoverParaProd = (escolasDaVez) => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'promo-prod-'));
    fs.rmdirSync(d);
    try {
      execFileSync(process.execPath, [PROMOVER, '--para', 'prod', '--tag', 'prod-2026-12-07.1',
        '--escolas', escolasDaVez, '--destino', d],
        { cwd: RAIZ, encoding: 'utf8', stdio: 'pipe' });
      fs.rmSync(d, { recursive: true, force: true });
      return { recusou: false, msg: '' };
    } catch (e) { return { recusou: true, msg: String(e.stderr || '') }; }
  };
  const comTeste = promoverParaProd('breu');
  provar('uma escola declarada `teste` é RECUSADA pela produção',
    comTeste.recusou && /só recebe escola de CLIENTE/.test(comTeste.msg), comTeste.msg.split('\n')[1]);
  provar('…e a recusa diz qual escola e porque, em vez de só «não pode»',
    /· breu — declara `natureza: teste`/.test(comTeste.msg), comTeste.msg.split('\n')[1]);
  provar('…e aponta a saída para quem só quer promover o motor',
    /--sem-escolas/.test(comTeste.msg));

  /* O CASO POSITIVO. A declaração é escrita e desescrita à volta da medição, no elo de uma escola
   * que já é de ensaio: a prova não pode deixar a árvore mudada por ter medido. */
  const umaEscola = escolhidas.split(',')[0];
  const eloDeTeste = path.join(RAIZ, 'escola', umaEscola, 'indice.json');
  const eloOriginal = fs.readFileSync(eloDeTeste, 'utf8');
  try {
    const comoCliente = JSON.parse(eloOriginal);
    comoCliente.natureza = 'cliente';
    fs.writeFileSync(eloDeTeste, JSON.stringify(comoCliente, null, 2) + '\n');
    const comoClienteRes = promoverParaProd(umaEscola);
    provar('uma escola declarada `cliente` PASSA (a regra não recusa tudo)',
      comoClienteRes.recusou === false, comoClienteRes.msg.split('\n')[0]);
  } finally {
    fs.writeFileSync(eloDeTeste, eloOriginal);
  }
  provar('a prova devolve o elo ao que era (medir não deixa a árvore mudada)',
    fs.readFileSync(eloDeTeste, 'utf8') === eloOriginal);

  /* ── 12d. A MEMÓRIA DO DESTINO NÃO SE APAGA NEM SE TROCA ───────────────────────────────────
   *
   * O QUE ACONTECEU, medido a 08/12/2026 na produção: o promotor faz `git rm -r .` e depois escreve
   * o que viaja — o `escola/<slug>/indice.json` não viajava, e foi apagado. Sem o elo, o acervo da
   * produção regenerou-se a dizer `expurgada: false` e o painel passou a listar `breu` e `clablun`
   * como ESCOLAS VIVAS, duas escolas que já não existiam, cada uma com uma conta «a aguardar».
   *
   * A CORREÇÃO TEM DOIS LADOS, e os dois medem-se aqui, porque uma correção que só fizesse um deles
   * passaria por boa:
   *   · o elo do destino NÃO se apaga (a escola continua a saber que existiu e que foi expurgada);
   *   · e o elo da ORIGEM não o sobrescreve — cada casa tem a sua história, e trocá-las seria pior
   *     do que apagá-las: ficava uma memória e não a memória.
   *
   * Usa-se um destino BARE local com um elo marcado: nada toca no ar, e o que se lê no fim é o que
   * o push levaria. */
  console.log('\n12d · a memória do destino sobrevive à promoção, e não é trocada pela da origem');
  /* ESTA SECÇÃO PROMOVE A SÉRIO (contra um bare local), e a árvore suja faz o promotor recusar —
   * o marcador afirmaria uma sha que não tem esse conteúdo. Num `pre-commit` a árvore está suja por
   * construção: diz-se «não executado», como na §9, em vez de fingir um verde. */
  const sujosParaElo = git(['status', '--porcelain', '--untracked-files=no']).split('\n').filter(Boolean);
  if (sujosParaElo.length) {
    naoExecutado += 1;
    console.log('  NÃO EXECUTADO  a árvore tem ' + sujosParaElo.length + ' ficheiro(s) por commitar.');
  } else {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'destino-elo-'));
    const bare2 = path.join(pasta, 'destino.git');
    execFileSync('git', ['init', '-q', '--bare', bare2]);
    execFileSync('git', ['--git-dir', bare2, 'symbolic-ref', 'HEAD', 'refs/heads/main']);
    const uma = escolhidas.split(',')[0];
    const caminhoElo = 'escola/' + uma + '/indice.json';
    /* O elo do DESTINO, com uma marca que a origem não tem: é ela que se procura no fim. */
    const semear2 = path.join(pasta, 'semear');
    execFileSync('git', ['clone', '-q', bare2, semear2]);
    fs.mkdirSync(path.join(semear2, 'escola', uma), { recursive: true });
    fs.writeFileSync(path.join(semear2, caminhoElo), JSON.stringify({
      escola: uma, marcado: 'ESTE-ELO-E-DO-DESTINO',
      expurgo: [{ em: '2026-12-07T20:12:09Z', motivo: 'o expurgo desta casa', apagado: [] }],
    }, null, 2));
    execFileSync('git', ['add', '-A'], { cwd: semear2 });
    execFileSync('git', ['-c', 'user.name=s', '-c', 'user.email=s@l', 'commit', '-q', '-m', 'elo'],
      { cwd: semear2 });
    execFileSync('git', ['push', '-q', 'origin', 'main'], { cwd: semear2 });

    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'promo-elo-'));
    fs.rmSync(d, { recursive: true, force: true });
    execFileSync(process.execPath, [PROMOVER, '--para', 'beta', '--escolas', escolhidas,
      '--destino', d, '--empurrar'], { cwd: RAIZ, encoding: 'utf8', stdio: 'pipe',
      env: Object.assign({}, process.env, { DESTINO_REMOTO: bare2,
        LASTRO_BETA_SUBDOMINIO: 'lastro-beta' }) });
    execFileSync('git', ['push', '-q', 'destino', 'main'], { cwd: d, encoding: 'utf8', stdio: 'pipe' });

    const noDestino = execFileSync('git', ['--git-dir', bare2, 'show', 'main:' + caminhoElo],
      { encoding: 'utf8' });
    provar('o elo que estava no destino NÃO é apagado pela promoção',
      /ESTE-ELO-E-DO-DESTINO/.test(noDestino), noDestino.slice(0, 120));
    provar('…e o elo da origem não o substitui (cada casa tem a sua memória)',
      /ESTE-ELO-E-DO-DESTINO/.test(noDestino) && !/"marcado"\s*:\s*null/.test(noDestino));

    /* E O OUTRO LADO: um destino que NÃO tem elo recebe o da origem — senão uma escola nova
     * chegaria a um ambiente sem história nenhuma, e o painel não saberia que ela existe. */
    const vazio = path.join(pasta, 'vazio.git');
    execFileSync('git', ['init', '-q', '--bare', vazio]);
    execFileSync('git', ['--git-dir', vazio, 'symbolic-ref', 'HEAD', 'refs/heads/main']);
    const d3 = fs.mkdtempSync(path.join(os.tmpdir(), 'promo-elo2-'));
    fs.rmSync(d3, { recursive: true, force: true });
    execFileSync(process.execPath, [PROMOVER, '--para', 'beta', '--escolas', escolhidas,
      '--destino', d3, '--empurrar'], { cwd: RAIZ, encoding: 'utf8', stdio: 'pipe',
      env: Object.assign({}, process.env, { DESTINO_REMOTO: vazio,
        LASTRO_BETA_SUBDOMINIO: 'lastro-beta' }) });
    const noVazio = fs.readFileSync(path.join(d3, caminhoElo), 'utf8');
    provar('um destino SEM elo recebe o da origem (senão a escola não existe lá)',
      /"escola"\s*:/.test(noVazio), noVazio.slice(0, 80));

    for (const x of [d, d3, semear2, pasta]) fs.rmSync(x, { recursive: true, force: true });
  }

  /* ── 14. O ENDEREÇO PÚBLICO É O DA CASA, E NÃO O DO PAINEL ──────────────────────────────────
   *
   * O QUE ACONTECEU, medido a 08/12/2026 na produção: `HOST_PUBLICO` dizia
   * `danca.padd.com.br` — o PAINEL, atrás de senha. E é dele que saem os links com token que vão
   * por e-mail (`/consultor/…`, `/visita/…`, `/recriar/…`, via `urlDaPaginaPublica`). Medido ao
   * vivo: `/visita/<token>` respondia **401** em `danca.padd.com.br` e **200** em
   * `lastro.padd.com.br`. Quem recebesse o link não o abria.
   *
   * A CAUSA é a forma da troca: ela era um `replace` do host de ORIGEM pelo de DESTINO, e na leaf e
   * no beta as duas `var` têm o mesmo texto (não há domínio) — a troca levava as duas. A coluna
   * `hostPublico` existe para que a pergunta seja respondida por casa.
   *
   * As três asserções são a cadeia inteira, porque é nela que o defeito vive: a leaf e o beta
   * coincidem (e é correcto), e a prod NÃO coincide — se alguém voltar a fazer as duas iguais, a
   * última reprova. */
  console.log('\n14 · o endereço público é o da casa, e o da produção não é o do painel');
  {
    const campo = (texto, chave) => {
      const m = new RegExp('"' + chave + '": "([^"]*)"').exec(texto);
      return m ? m[1] : null;
    };
    const configDaLeaf = fs.readFileSync(path.join(RAIZ, 'wrangler.danca.jsonc'), 'utf8');
    const doBeta = ajustarConfiguracao(configDaLeaf, 'beta', factos);
    const daProd = ajustarConfiguracao(doBeta, 'prod', factos);
    provar('na leaf os dois endereços coincidem (não há domínio lá, e não se inventa um)',
      campo(configDaLeaf, 'HOST_PUBLICO') === campo(configDaLeaf, 'HOST_DONO'),
      { dono: campo(configDaLeaf, 'HOST_DONO'), publico: campo(configDaLeaf, 'HOST_PUBLICO') });
    provar('no beta também coincidem (o beta vive no `.workers.dev` da conta dele)',
      campo(doBeta, 'HOST_PUBLICO') === campo(doBeta, 'HOST_DONO'),
      { dono: campo(doBeta, 'HOST_DONO'), publico: campo(doBeta, 'HOST_PUBLICO') });
    provar('na PROD o público é `lastro.padd.com.br`, e não o painel',
      campo(daProd, 'HOST_PUBLICO') === 'lastro.padd.com.br',
      campo(daProd, 'HOST_PUBLICO'));
    provar('…e o painel continua a ser `danca.padd.com.br`',
      campo(daProd, 'HOST_DONO') === 'danca.padd.com.br', campo(daProd, 'HOST_DONO'));
    /* A CONTRAPROVA ESTÁ NA FORMA: se a troca voltar a ser um `replace` cego, o `HOST_PUBLICO` da
     * prod herda o do painel e a asserção de cima reprova. Não é preciso simular o defeito — ele é
     * o resultado de NÃO haver coluna própria, e a coluna é o que se mede. */
    provar('…e os dois endereços da prod são DIFERENTES (é o que a troca cega perdia)',
      campo(daProd, 'HOST_PUBLICO') !== campo(daProd, 'HOST_DONO'),
      { dono: campo(daProd, 'HOST_DONO'), publico: campo(daProd, 'HOST_PUBLICO') });
  }

  fs.rmSync(arvoreBeta.destino, { recursive: true, force: true });

  console.log('\n' + ok + ' ok, ' + ko + ' falha(s)'
    + (naoExecutado ? ', ' + naoExecutado + ' não executada(s)' : ''));
  process.exit(ko === 0 ? 0 : 1);
})();

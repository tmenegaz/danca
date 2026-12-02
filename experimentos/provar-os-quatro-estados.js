#!/usr/bin/env node
'use strict';

/*
 * provar-os-quatro-estados.js — a skill `validar-entrega` distingue o que mediu do que não mediu
 * (01/12/2026).
 *
 * O QUE MOTIVOU. Em 01/12/2026 o `pre-commit` ficou vermelho por três provas que **não eram deste
 * commit**: duas imprimiam `puppeteer-core não encontrado — NÃO FEITO` e uma falhava só a asserção
 * de geometria. O runner contava as três como falha, o hook recusava, e a leitura natural era «o
 * produto quebrou». Não tinha quebrado: faltava uma ferramenta na máquina. E o resumo do runner já
 * separava «3 por tecto» — a informação existia e perdia-se.
 *
 * O QUE ESTA PROVA MEDE, e cada grupo é uma decisão diferente:
 *
 *   A. O CLASSIFICADOR — as seis leituras de uma saída, com os dois CONTROLES que impedem a
 *      correcção de engolir uma reprovação de verdade.
 *   B. O VEREDICTO — os cinco rótulos, e a regra de que só a REGRESSÃO fecha a porta.
 *   C. A PERTINÊNCIA DAS ESTÁTICAS — por prefixo de caminho, e não por adivinhação.
 *   D. O CLI — `--ambiente` corre, sai 0 e publica uma linha; a árvore não é tocada.
 *   E. A EVIDÊNCIA NÃO ENTRA NO GIT — `.validacao/` está ignorada, e sem isso a Fase 3
 *      versionaria screenshots com nome de escola, CNPJ e valores.
 *   F. A SKILL — o frontmatter parseia (a lição da `instalar-ciclo`, que ficou fora da lista por
 *      dois pontos fora de aspas) e as references citadas existem.
 *
 * SEM CHROME, SEM REDE. Tudo o que se mede aqui é função pura ou um processo curto que não sai da
 * máquina — é o que faz esta prova correr em qualquer clone e não depender do que está instalado.
 *
 *   node experimentos/provar-os-quatro-estados.js
 */

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const RAIZ = path.resolve(__dirname, '..');
/* O CAMINHO LITERAL, e não só `path.join`. O `correr-provas.js` decide «que prova cobre que
 * ficheiro» procurando o caminho no TEXTO da prova — e um caminho montado em pedaços (`'skills',
 * 'validar-entrega'`) não casa com `skills/validar-entrega/scripts/validar.js`. Foi exatamente
 * assim que `provar-notacao` ficou invisível para o módulo que ela vigia (25/11/2026). A constante
 * abaixo existe para que mexer no `validar.js` corra ESTA prova. */
const RELATIVO = '.github/skills/validar-entrega/scripts/validar.js';
const SKILL = path.join(RAIZ, '.github/skills/validar-entrega');
const SCRIPT = path.join(RAIZ, RELATIVO);
const SKILL_MD = '.github/skills/validar-entrega/SKILL.md';

let provas = 0;
let falhas = 0;
function provar(titulo, condicao, detalhe) {
  provas += 1;
  if (condicao) { console.log('  ok    ' + titulo); return; }
  falhas += 1;
  console.log('  FALHOU ' + titulo + (detalhe === undefined ? '' : ' → ' + JSON.stringify(detalhe).slice(0, 300)));
}

const validar = require(SCRIPT);

/* ── A. O CLASSIFICADOR ──────────────────────────────────────────────────────────────────────── */
console.log('\nA. O CLASSIFICADOR — cada saída tem um estado, e só um');
{
  const caso = (saida, extra) => validar.classificar(Object.assign({ ok: false, saida }, extra)).estado;

  provar('saída 0 → aprovado', validar.classificar({ ok: true, saida: 'TUDO CERTO — 12 asserções.' }).estado === 'aprovado');
  provar('asserção falhada → reprovado',
    caso('FALHOU — 3/5 asserção(ões).') === 'reprovado', caso('FALHOU — 3/5 asserção(ões).'));
  provar('«NÃO FEITO» → não executado, e NUNCA aprovado',
    caso('provar-abas: puppeteer-core não encontrado (vem com o marp-cli global) — NÃO FEITO.')
      === 'nao-executado');
  provar('tecto → inconclusivo', caso('', { tecto: true }) === 'inconclusivo');
  provar('módulo ausente → inconclusivo (não se decide se é ambiente ou prova velha)',
    caso("Error: Cannot find module '../motor/x.js'") === 'inconclusivo');
  provar('saída vazia → inconclusivo, porque não há asserção que sustente uma reprovação',
    caso('') === 'inconclusivo');
  provar('ferramenta fora do PATH → não executado',
    caso('spawn pdflatex ENOENT') === 'nao-executado');
  provar('um `skip` declarado → não executado', caso('skipped: sem Chrome nesta máquina') === 'nao-executado');

  /* OS DOIS CONTROLES. São eles que impedem a correcção de transformar tudo em «não medido» — o
   * que seria o mesmo erro ao contrário: um validador que nunca reprova não valida nada. */
  provar('CONTROLE: «não foi possível gravar» é REPROVADO, e não «não executado» — não é «não feito»',
    caso('FALHOU ao gravar: não foi possível abrir o ficheiro') === 'reprovado',
    caso('FALHOU ao gravar: não foi possível abrir o ficheiro'));
  provar('CONTROLE: uma falha de asserção com a palavra «falhou» continua reprovada',
    caso('FALHOU — a tabela tem SEIS colunas, e não sete') === 'reprovado');
  provar('CONTROLE: o tecto tem precedência sobre o texto — a prova foi morta, não reprovada',
    caso('FALHOU — qualquer coisa', { tecto: true }) === 'inconclusivo');

  /* O ESTADO NUNCA SE DEDUZ DO NOME. Duas saídas opostas com o mesmo «nome» dão estados opostos. */
  provar('o nome não decide nada: a mesma prova, duas saídas, dois estados',
    validar.classificar({ ok: true, nome: 'provar-x', saida: 'ok' }).estado !== 'reprovado'
      && validar.classificar({ ok: false, nome: 'provar-x', saida: 'FALHOU — 1/2' }).estado === 'reprovado');
}

/* ── B. O VEREDICTO ─────────────────────────────────────────────────────────────────────────── */
console.log('\nB. O VEREDICTO — o que fecha a porta é a regressão, e o rótulo diz o resto');
{
  const r = (estado, nome) => ({ nome, estado: { estado, motivo: null } });
  const base = new Set(['provar-velha']);
  const veredicto = (resultados, b) => validar.resumoDoVeredicto({ resultados, base: b });

  provar('tudo aprovado → APROVADO',
    veredicto([r('aprovado', 'a')], base) === 'APROVADO', veredicto([r('aprovado', 'a')], base));
  provar('reprovado NA LINHA DE BASE → APROVADO SEM REGRESSÃO (a dívida não é deste commit)',
    veredicto([r('aprovado', 'a'), r('reprovado', 'provar-velha')], base) === 'APROVADO SEM REGRESSÃO');
  provar('reprovado FORA da linha de base → REPROVADO',
    veredicto([r('reprovado', 'provar-nova')], base) === 'REPROVADO');
  provar('sem linha de base, TODA reprovação é regressão',
    veredicto([r('reprovado', 'provar-qualquer')], null) === 'REPROVADO');
  provar('não executado (e nada reprovado) → APROVADO COM LACUNAS',
    veredicto([r('aprovado', 'a'), r('nao-executado', 'b')], base) === 'APROVADO COM LACUNAS');
  provar('inconclusivo manda sobre a lacuna → INCONCLUSIVO',
    veredicto([r('nao-executado', 'b'), r('inconclusivo', 'c')], base) === 'INCONCLUSIVO');
  provar('a regressão manda sobre tudo → REPROVADO',
    veredicto([r('inconclusivo', 'c'), r('reprovado', 'nova')], base) === 'REPROVADO');
  /* O CONTROLE do rótulo: a dívida conhecida NÃO pode virar «APROVADO» seco — é a mentira por
   * omissão que o relatório existe para impedir. */
  provar('CONTROLE: a dívida conhecida muda o rótulo, em vez de desaparecer',
    veredicto([r('reprovado', 'provar-velha')], base) !== 'APROVADO');
}

/* ── C. A PERTINÊNCIA DAS ESTÁTICAS ────────────────────────────────────────────────────────── */
console.log('\nC. AS ESTÁTICAS — correm por prefixo declarado, não por adivinhação');
{
  const porId = (id) => validar.ESTATICAS.find((c) => c.id === id);
  provar('`check-schemas` é pertinente a qualquer escopo', porId('schemas').cobre.length === 0);
  provar('`check-sem-destruicao` cobre `motor/`',
    porId('sem-destruicao').cobre.indexOf('motor/') !== -1);
  provar('`check-github-headers` só olha `motor/servidor/`',
    porId('github-headers').cobre.length === 1 && porId('github-headers').cobre[0] === 'motor/servidor/');
  /* A função mede-se com o caminho, e não com o escopo global: o processo desta prova não tem
   * `--mudou`, e é isso que torna o teste determinístico. */
  provar('…e um caminho de `tools/` NÃO a torna pertinente',
    !validar.pertinente(porId('github-headers'), ['tools/correr-provas.js']));
  provar('…e um caminho de `motor/servidor/` torna-a pertinente',
    validar.pertinente(porId('github-headers'), ['motor/servidor/raiz.js']));
  provar('a identidade roda SEM pacotes — senão reprovaria por pacote não regerado',
    porId('identidade').args.indexOf('--sem-pacotes') !== -1);
}

/* ── D. O CLI ──────────────────────────────────────────────────────────────────────────────── */
console.log('\nD. O CLI — `--ambiente` corre e não toca no repositório');
{
  let saida = '';
  let codigo = 0;
  try {
    saida = execFileSync(process.execPath, [SCRIPT, '--ambiente'], {
      cwd: RAIZ, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 120000,
    });
  } catch (erro) {
    codigo = (erro && erro.status) || 1;
    saida = String((erro && erro.stdout) || '') + String((erro && erro.stderr) || '');
  }
  provar('sai 0 quando o ambiente essencial está presente', codigo === 0, { codigo });
  provar('…e publica o veredicto do ambiente numa linha',
    /^validar: ambiente (pronto|INCOMPLETO)/m.test(saida), saida.slice(-200));
  provar('…e mede o que explica um «NÃO FEITO» adiante (Chrome e puppeteer)',
    /Chrome —/.test(saida) && /puppeteer-core —/.test(saida), saida.slice(0, 400));

  /* O PARSER DE ARGUMENTOS NÃO ENGOLIROU O VALOR DA OUTRA OPÇÃO (01/12/2026). Com
   * `--mudou a.js --objetivo "o texto"`, o texto do objetivo entrava na lista de caminhos: o
   * escopo passou a ter três caminhos onde havia dois, e o relatório — que não falha, só mede a
   * mais — levava a sério um ficheiro que não existe. A asserção mede a ponta a ponta: o escopo
   * tem UM caminho, e o objetivo foi lido como objetivo.
   *
   * O CAMINHO É INVENTADO DE PROPÓSITO: nenhuma prova o referencia, então a seleção é vazia e o
   * CLI não corre prova nenhuma — o que impede esta asserção de chamar o validador em recursão
   * sobre a prova que o está a correr. */
  /* O CAMINHO É INVENTADO DE PROPÓSITO, e é MONTADO EM TEMPO DE EXECUÇÃO. Escrito literal, ele
   * apareceria no texto desta prova, e o `correr-provas.js` — que decide o recorte procurando o
   * caminho no texto — selecionaria ESTA prova para ele. O `--mudou` do CLI voltaria a chamar esta
   * prova, que voltaria a chamar o CLI: a recursão não falha, pendura (medido: 15 s e o processo
   * vivo). Montar o nome evita a auto-seleção sem enfraquecer o que se mede. */
  const FANTASMA = 'instrumentacao' + '-' + 'inexistente.md';
  const pastaCli = path.join(RAIZ, '.validacao', 'prova-cli');
  /* APAGA ANTES DE CORRER. A pasta é fixa, e uma corrida anterior pode ter deixado ali um
   * relatório — o que faria esta asserção ler o resultado de OUTRA execução. Aconteceu uma vez, e o
   * sintoma foi uma falha intermitente que desaparecia na corrida seguinte: o pior tipo de prova,
   * a que às vezes passa. */
  fs.rmSync(pastaCli, { recursive: true, force: true });
  let codigoCli = 0;
  try {
    execFileSync(process.execPath, [SCRIPT,
      '--mudou', FANTASMA,
      '--objetivo', 'o texto não é um caminho',
      '--sem-estaticas', '--saida', pastaCli], { cwd: RAIZ, stdio: 'ignore', timeout: 120000 });
  } catch (erro) { codigoCli = (erro && erro.status) || 1; }
  const rel = fs.existsSync(path.join(pastaCli, 'relatorio.md'))
    ? fs.readFileSync(path.join(pastaCli, 'relatorio.md'), 'utf8') : '';
  provar('o CLI aceita `--mudou a --objetivo "texto"` sem tratar o texto como caminho',
    codigoCli === 0 && rel.indexOf('**Objetivo** | o texto não é um caminho') !== -1, rel.slice(0, 300));
  provar('…e o escopo fica com UM caminho, não dois',
    (rel.match(/^- `[^`]+`$/gm) || []).length === 1, (rel.match(/^- `[^`]+`$/gm) || []));
  fs.rmSync(pastaCli, { recursive: true, force: true });

  /* O CLI NÃO ESCREVE EM `.validacao/` no modo ambiente — é só leitura. Medido pelo efeito: a
   * pasta não existe (ou não mudou) depois da corrida. */
  const antes = fs.existsSync(path.join(RAIZ, '.validacao'));
  execFileSync(process.execPath, [SCRIPT, '--ambiente'], { cwd: RAIZ, encoding: 'utf8', stdio: 'ignore' });
  const depois = fs.existsSync(path.join(RAIZ, '.validacao'));
  provar('…e `--ambiente` não cria pasta de evidência (é só leitura)', antes === depois);
}

/* ── E. A EVIDÊNCIA NÃO ENTRA NO GIT ──────────────────────────────────────────────────────── */
console.log('\nE. A EVIDÊNCIA — em disco, e fora do histórico');
{
  const gitignore = fs.readFileSync(path.join(RAIZ, '.gitignore'), 'utf8');
  provar('`.validacao/` está ignorada pelo Git', /^\.validacao\/$/m.test(gitignore),
    gitignore.split('\n').filter((l) => l.indexOf('validacao') !== -1));
  let ignorado = false;
  try {
    execFileSync('git', ['-C', RAIZ, 'check-ignore', '-q', '.validacao/x/relatorio.md'], { stdio: 'ignore' });
    ignorado = true;
  } catch (erro) { ignorado = false; }
  provar('…e o Git confirma-o para um ficheiro dentro dela', ignorado);
  const fonte = fs.readFileSync(SCRIPT, 'utf8');
  /* O CONTROLE do destino: toda a escrita passa pela função `escrever`, e o destino é sempre uma
   * das DUAS raízes legítimas — `pasta` (a evidência local, em `.validacao/`) ou `alvo` (a
   * publicação portátil, em `validacoes/`). Desde 01/12/2026 há duas, e é de propósito: uma escreve
   * tudo, a outra só o texto. O que a asserção impede é a TERCEIRA raiz — uma escrita directa em
   * `tools/`, `motor/` ou `experimentos/`, que é a que quebraria o repositório. */
  const destinos = [...fonte.matchAll(/escrever\(\s*([^,\n]+)/g)].map((m) => m[1].trim())
    /* A assinatura da própria função casa o padrão e não é uma chamada: `escrever(caminho, texto)`. */
    .filter((d) => d !== 'caminho');
  provar('toda a escrita passa por `escrever`, e todas as chamadas têm destino',
    destinos.length >= 3, destinos);
  provar('…e cada destino é uma das duas raízes: `pasta` (local) ou `alvo` (publicado)',
    destinos.every((d) => /^path\.join\((pasta|alvo)\b/.test(d)), destinos);
  provar('…e nenhuma escreve em `tools/`, `motor/`, `porta/`, `raiz/` ou `experimentos/`',
    !/escrever\([^)]*(tools|motor|porta|raiz|experimentos)\//.test(fonte));
  const escritas = (fonte.match(/fs\.writeFileSync/g) || []).length;
  provar('…e há UMA só chamada a `fs.writeFileSync` — a de dentro de `escrever`', escritas === 1, escritas);
  provar('…e o destino por omissão é `.validacao/`',
    /path\.join\('\.validacao',\s*carimbo\(commit\)\)/.test(fonte),
    fonte.split('\n').filter((l) => l.indexOf("'.validacao'") !== -1));
}

/* ── F. A SKILL ───────────────────────────────────────────────────────────────────────────── */
console.log('\nF. A SKILL — o frontmatter parseia, e as references existem');
{
  const texto = fs.readFileSync(path.join(RAIZ, SKILL_MD), 'utf8');
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(texto);
  provar('tem frontmatter delimitado', Boolean(fm));
  const bloco = fm ? fm[1] : '';
  const campo = (nome) => {
    const m = new RegExp('^' + nome + ':\\s*(.*)$', 'm').exec(bloco);
    return m ? m[1].trim() : null;
  };
  provar('declara `name`', campo('name') === 'validar-entrega', campo('name'));
  const desc = campo('description');
  provar('declara `description` entre aspas — a lição da `instalar-ciclo`',
    Boolean(desc) && /^(['"]).*\1$/.test(desc), desc && desc.slice(0, 40));
  /* DOIS PONTOS DENTRO DE ASPAS SÃO LEGAIS — é exatamente por isso que a descrição é aspada. O
   * que parte o YAML é a aspa de fecho faltar, ou uma aspa simples solta no meio (que o YAML só
   * aceita duplicada). A asserção mede isso, e não a presença de dois pontos: medi-la seria
   * reprovar as três skills que já existem e parseiam. */
  const cru = desc ? desc.slice(1, -1) : '';
  provar('…e a descrição não tem aspa simples solta (o YAML só a aceita duplicada)',
    !/(^|[^'])'(?!')/.test(cru), cru.slice(0, 60));
  provar('declara `argument-hint`', Boolean(campo('argument-hint')));

  for (const ref of ['references/estados.md', 'references/evidencias.md']) {
    provar('a referência `' + ref + '` existe', fs.existsSync(path.join(SKILL, ref)));
    provar('…e é citada no SKILL.md', texto.indexOf(ref) !== -1);
  }
  for (const estado of ['aprovado', 'reprovado', 'não executado', 'inconclusivo']) {
    provar('nomeia o estado «' + estado + '»', texto.toLowerCase().indexOf(estado) !== -1);
  }
  provar('nomeia a decisão do navegador (Puppeteer, e não Playwright)',
    /Puppeteer/.test(texto) && /Playwright/.test(texto));
  provar('diz que `tools/` está congelado e que a skill não o toca',
    /congelado/.test(texto) && /tools\//.test(texto));
}

/* ── G. A EVIDÊNCIA PORTÁTIL — o texto vai, a credencial não ────────────────────────────── */
console.log('\nG. A EVIDÊNCIA PORTÁTIL — o token e a senha não entram no que se versiona');
{
  /* A REDAÇÃO É PURA, e mede-se sem navegador. O defeito que ela fechou foi real: o primeiro padrão
   * pedia um JWT de TRÊS segmentos, e o token desta casa tem DOIS — passou inteiro no primeiro
   * ensaio, e só uma sonda o encontrou. */
  const TOKEN = 'eyJleHAiOjE3OTYxOTg5MDY0ODMsImVzY29sYSI6ImVzY29sYS1kby10ZXN0ZSJ9.abcDEF123';
  provar('a redação tira o token de dentro de uma string JSON',
    validar.redigir('{"token":"' + TOKEN + '"}').indexOf('eyJ') === -1);
  provar('…e também o token em texto solto',
    validar.redigir('Authorization: ' + TOKEN).indexOf('eyJ') === -1);
  provar('…e o Bearer', validar.redigir('Bearer abc.def.ghi012345').indexOf('ghi012345') === -1);

  /* A ESTRUTURAL: o campo de credencial é trocado inteiro, em qualquer profundidade. */
  const fundo = validar.redigirValor({
    nivel1: { nivel2: { token: TOKEN, senha: 'segredo-da-direcao', outro: 'fica' } },
    lista: [{ authorization: 'Bearer x' }],
  }, 0);
  const texto = JSON.stringify(fundo);
  provar('o campo `token` em profundidade é trocado', fundo.nivel1.nivel2.token === '«oculto»');
  provar('…o `senha` também', fundo.nivel1.nivel2.senha === '«oculto»');
  provar('…o `authorization` também', fundo.lista[0].authorization === '«oculto»');
  provar('…e o que não é credencial fica', fundo.nivel1.nivel2.outro === 'fica');
  provar('…e nenhum resto do token sobrevive à serialização', texto.indexOf('eyJ') === -1, texto);
  /* O CONTROLE: um texto sem credencial atravessa inteiro — a redação não pode mutilar a evidência. */
  provar('CONTROLE: um payload sem credencial passa intacto',
    validar.redigir('{"aluna":"Aluno Teste","cpf":"111.444.777-35"}')
      === '{"aluna":"Aluno Teste","cpf":"111.444.777-35"}');
  provar('CONTROLE: o caminho absoluto desta máquina sai do que se publica',
    validar.redigir(RAIZ + '/motor/x.js') === './motor/x.js', validar.redigir(RAIZ + '/motor/x.js'));

  /* O GIT: a pasta versionada aceita texto e RECUSA imagem. Duas asserções: a regra escrita e o
   * efeito dela — porque uma regra no `.gitignore` que ninguém confere é uma promessa. */
  const gitignore = fs.readFileSync(path.join(RAIZ, '.gitignore'), 'utf8');
  provar('o `.gitignore` bloqueia imagens em `validacoes/`', /^validacoes\/\*\*\/\*\.png$/m.test(gitignore));
  const ignorado = (caminho) => {
    try {
      execFileSync('git', ['-C', RAIZ, 'check-ignore', '-q', caminho], { stdio: 'ignore' });
      return true;
    } catch (erro) { return false; }
  };
  provar('…e o Git confirma que uma PNG de lá não entra', ignorado('validacoes/x/telas/a.png'));
  provar('…e que o relatório de lá ENTRA', !ignorado('validacoes/x/relatorio.md'));
  provar('…e que o tráfego também', !ignorado('validacoes/x/telas/a/trafego.json'));
}

console.log('\n' + (falhas === 0
  ? 'TUDO CERTO — ' + provas + ' asserções: o classificador separa «falhou» de «não mediu» e de «não '
    + 'terminou», com dois controlos que impedem a correcção de engolir uma reprovação; o veredicto '
    + 'só fecha a porta na regressão; as estáticas correm por prefixo declarado; a evidência fica '
    + 'fora do Git; e a skill declara os quatro estados num frontmatter que parseia.'
  : 'FALHARAM ' + falhas + ' de ' + provas + ' asserções.'));
process.exit(falhas === 0 ? 0 : 1);

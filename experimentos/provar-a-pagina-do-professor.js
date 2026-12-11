#!/usr/bin/env node
'use strict';

/*
 * provar-a-pagina-do-professor.js — a área do professor existe, tem as cinco abas do plano, e a
 * casca não tem uma linha de dado (11/12/2026, etapa 11).
 *
 * A ETAPA E O QUE ELA PEDE (§8, §4.1 do `PLANO-DOS-RELATORIOS.md`): «A página do professor, cinco
 * abas (Planejamento · Execução · Alunas · Instrumento · Caderno), em endereço próprio e atrás da
 * senha dele. Termina quando: o professor vê o ciclo inteiro e o caderno dele; sem a senha, a
 * página não mostra dado nenhum.»
 *
 * O QUE ESTA PROVA MEDE, e a §3 é a que a etapa nomeia como critério:
 *
 *   1. A CARGA — o pacote é lido do ASSETS, o ciclo abre, o professor vem pelo nome (e não pelo
 *      slug), e a folha de captura de cada aula chega para o instrumento não ter de a adivinhar.
 *   2. AS CINCO ABAS — os nomes são os da casa (substantivos), na ordem do trabalho, e cada uma
 *      mostra o que promete: o objetivo e os marcos; o plano × o que aconteceu; a turma e os dois
 *      agrupamentos; as colunas observáveis; e o caderno.
 *   3. A FRONTEIRA — a casca, servida SEM senha, não tem nenhuma palavra de dado; a senha errada
 *      não a faz aparecer; e a certa traz as cinco abas. É o critério da etapa, medido nos dois
 *      sentidos.
 *   4. O QUE A PÁGINA NÃO INVENTA — «a pergunta que ficou» não tem campo no registo, e a página
 *      di-lo em vez de a inventar; e a linha da aula não nomeia alunas (a decisão de hoje).
 *
 *   node experimentos/provar-a-pagina-do-professor.js
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const PACOTE = path.join(RAIZ, 'professores/demi-plie/ciclos/ciclo-01-breu-cortina-branca-bale-classico');
const FONTE = path.join(RAIZ, 'professores/demi-plie/ciclos/ciclo-01-breu-cortina-branca-bale-classico-dados.json');
const pagina = require(path.join(RAIZ, 'motor/servidor/pagina-do-professor.js'));
const producao = require(path.join(RAIZ, 'motor/servidor/producao.js'));
const { hashSenha, salAleatorio } = require(path.join(RAIZ, 'motor/nucleo/senha.js'));

let n = 0;
let falhas = 0;
function conferir(rotulo, ok, detalhe) {
  n += 1;
  if (ok === true) { console.log('  ok    ' + rotulo); return; }
  falhas += 1;
  if (ok !== false) {
    console.log('  FALHA ' + rotulo + '  → a condição não é um booleano: ' + JSON.stringify(ok));
    return;
  }
  console.log('  FALHA ' + rotulo + (detalhe === undefined ? '' : '  → ' + JSON.stringify(detalhe)));
}

const semTags = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const kvFalso = (mapa) => ({
  async get(k) { return mapa.has(String(k)) ? mapa.get(String(k)) : null; },
  async put() {}, async delete() {},
  async list() { return { keys: [], list_complete: true }; },
});

/* A ÁRVORE SERVIDA AO ASSETS — os ficheiros REAIS do ciclo, em claro (a fonte), com o índice e o
 * `escola.json` montados à mão: o que se mede é a página, e o pacote publicado está cifrado com uma
 * chave que esta prova não tem (a chave certa mede-se ao vivo). */
const ARVORE = new Map();
ARVORE.set('escola.json', JSON.stringify({ escola: 'breu', pastas: ['cortina-branca-bale-classico'] }));
ARVORE.set('cortina-branca-bale-classico/ciclos.json', JSON.stringify({
  ciclos: [{ id: '01', arquivo: 'dados.json', inicio: '2026-12-09', fim: '2026-12-25' }],
}));
ARVORE.set('cortina-branca-bale-classico/dados.json', fs.readFileSync(FONTE, 'utf8'));
for (const nome of ['po-01.json', 'plano-01.json']) {
  ARVORE.set('cortina-branca-bale-classico/' + nome, fs.readFileSync(path.join(PACOTE, nome), 'utf8'));
}
for (let i = 1; i <= 6; i += 1) {
  const nn = String(i).padStart(2, '0');
  const arq = path.join(PACOTE, 'captura-aula-' + nn + '.json');
  if (fs.existsSync(arq)) {
    ARVORE.set('cortina-branca-bale-classico/captura-aula-' + nn + '.json', fs.readFileSync(arq, 'utf8'));
  }
}

const envCom = (mapa) => ({
  ESCOLA_SLUG: 'breu', PACOTE_PARTILHADO: 'sim', SENHA_CRIPTO: 'x', GITHUB_TOKEN: null,
  ASSETS: {
    async fetch(p) {
      const u = p instanceof URL ? p : new URL(p.url, 'https://assets.local');
      const rel = u.pathname.replace(/^\/+/, '').replace(/^breu\//, '');
      if (!ARVORE.has(rel)) return new Response('n', { status: 404 });
      return new Response(ARVORE.get(rel), { status: 200 });
    },
  },
  PADD_KV: kvFalso(mapa),
});

(async () => {
  console.log('A ÁREA DO PROFESSOR — as cinco abas do plano, atrás da senha dele\n');

  /* ── 1. A CARGA ────────────────────────────────────────────────────────────────────────── */
  const sal = salAleatorio();
  const hash = await hashSenha('2805', sal);
  const mapa = new Map([
    ['bastidores/breu/dono', JSON.stringify({ professor_hash: hash, professor_sal: sal })],
    ['bastidores/breu/professores', JSON.stringify([{ slug: 'demi-plie', nome: 'Demi Plié' }])],
  ]);
  const env = envCom(mapa);

  const carregado = await pagina.carregarDoProfessor({ env });
  conferir('o ciclo abre do pacote servido', carregado.ciclos.length === 1,
    { ciclos: carregado.ciclos.length, naoAbriram: carregado.naoAbriram });
  const ciclo = carregado.ciclos[0] || { dados: { aulas: {} }, capturas: {} };
  conferir('…com as seis aulas lançadas', Object.keys(ciclo.dados.aulas || {}).length === 6,
    Object.keys(ciclo.dados.aulas || {}));
  conferir('…com o plano e o PO', Boolean(ciclo.plano && ciclo.po));
  conferir('…e as folhas de captura de cada aula', Object.keys(ciclo.capturas || {}).length === 6,
    Object.keys(ciclo.capturas || {}));
  conferir('o professor vem pelo NOME, e não pelo slug', carregado.professorNome === 'Demi Plié',
    carregado.professorNome);

  /* A DEGRADAÇÃO: sem ASSETS, a carga não rebenta e diz que não abriu. */
  const semNada = await pagina.carregarDoProfessor({ env: { ESCOLA_SLUG: 'breu' } });
  conferir('sem ASSETS, o carregador não rebenta e devolve lista vazia',
    Array.isArray(semNada.ciclos) && semNada.ciclos.length === 0);

  /* ── 2. AS CINCO ABAS ──────────────────────────────────────────────────────────────────── */
  const montada = pagina.paginaDoProfessor({
    escola: 'breu', escolaNome: 'Breu', professorNome: carregado.professorNome,
    ciclos: carregado.ciclos,
  });
  const html = montada.corpo;
  const texto = semTags(html);

  ['Planejamento', 'Execução', 'Alunas', 'Instrumento', 'Caderno'].forEach((nome) => {
    conferir('a aba «' + nome + '» existe, com esse nome', html.indexOf('>' + nome + '</button>') !== -1,
      nome);
  });
  conferir('e são cinco, nem mais nem menos', (html.match(/class="aba"/g) || []).length === 5,
    (html.match(/class="aba"/g) || []).length);
  conferir('…e a primeira está aberta, para a página não abrir em branco',
    /id="painel-planejamento"[^>]*>/.test(html) && !/id="painel-planejamento"[^>]*hidden/.test(html));
  /* O `<section role="tabpanel">` é a marcação; o `role="tabpanel"` solto também está no CSS desta
   * página (duas regras), e contá-lo daria sete. */
  conferir('…e as outras quatro fechadas, e existem no HTML (degradam sem JavaScript)',
    (html.match(/<section role="tabpanel"/g) || []).length === 5
      && (html.match(/<section role="tabpanel"[^>]*hidden/g) || []).length === 4,
    (html.match(/<section role="tabpanel"/g) || []).length);

  /* O CONTEÚDO DE CADA UMA — o que a aba promete, no dado real. */
  /* ── OS NOMES SÃO OS DA CASA (11/12/2026) ──────────────────────────────────────────────────
   *
   * «O que se quer alcançar» não existe em documento nenhum deste repositório — eu escrevi —, e ela
   * apanhou-o. O que existe é o **objetivo geral do ciclo** (pré-requisito 1 do REGRAS.md), os
   * **marcos por aula** (`marcosPorAula`, que é a mesma coisa que os `objetivosEspecificos`) e o
   * **horizonte** («objetivo geral de conjunto», no PO). */
  const planejamento = semTags(pagina.abaPlanejamento(ciclo));
  conferir('o Planejamento diz «Objetivo geral do ciclo»', /Objetivo geral do ciclo/.test(planejamento),
    planejamento.slice(0, 120));
  conferir('…traz o objetivo do plano', /consolidar o alinhamento/.test(planejamento));
  conferir('…e o Horizonte, que é o objetivo de conjunto do PO',
    /Horizonte/.test(planejamento) && /sustentar o en dehors/.test(planejamento),
    planejamento.slice(0, 240));
  conferir('…e diz «Os marcos por aula»', /Os marcos por aula/.test(planejamento));
  conferir('…com o marco de cada aula', /reconhecer o apoio/.test(planejamento));
  conferir('…UMA vez só: os marcos não se imprimem duas vezes com dois títulos',
    (planejamento.match(/reconhecer o apoio/g) || []).length === 1,
    (planejamento.match(/reconhecer o apoio/g) || []).length);
  conferir('…e a expressão que ela recusou não existe',
    planejamento.indexOf('O que se quer alcançar') === -1
      && texto.indexOf('O que se quer alcançar') === -1);
  conferir('…e a régua da turma, lida do plano',
    planejamento.indexOf('Bom · Precisa melhorar · Recomeçar') !== -1);

  const execucao = semTags(pagina.abaExecucao(ciclo));
  /* EN05 — «que OBJETIVOS têm e não têm observação registrada», com três estados explícitos. A
   * versão anterior contava BLOCOS sem marca, e não é a pergunta: um bloco é uma divisão da aula,
   * um objetivo é uma meta do ciclo. */
  conferir('Execução abre com a cobertura dos objetivos', /Os objetivos e a observação/.test(execucao),
    execucao.slice(0, 160));
  conferir('…com os três estados ditos por extenso',
    /com observação/.test(execucao) && /sem observação/.test(execucao) && /sem aula lançada/.test(execucao));
  {
    /* Um ciclo a que falta a última aula: o marco dela fica «sem aula lançada», e a conta muda. */
    const semUltima = JSON.parse(JSON.stringify(ciclo.dados));
    delete semUltima.aulas['06'];
    const outro = Object.assign({}, ciclo, { dados: semUltima });
    const t = semTags(pagina.abaExecucao(outro));
    conferir('…e «sem aula lançada» é o estado de um marco que não tem registo',
      /sem aula lançada/.test(t) && /1 sem aula lançada/.test(t), t.slice(0, 200));
  }
  conferir('Execução traz as aulas, com a data', /Aula 06/.test(execucao));
  /* A LINHA DA AULA É A DA LISTAGEM (11/12/2026) — a opção A da bancada, que ela escolheu. O valor
   * passou a estar numa CAIXINHA (`.trio-k` + `.trio-v`), e não numa frase corrida: o texto sem
   * tags diz «Alunos que participaram 2», sem os dois pontos. A verificação passou a ler a peça. */
  {
    const crua = pagina.abaExecucao(ciclo);
    conferir('…e o «Alunos que participaram», e não «Frequentes»',
      crua.indexOf('<span class="trio-k">Alunos que participaram</span>'
        + '<span class="trio-v">2</span>') !== -1
        && !/Frequentes/.test(crua), execucao.slice(0, 200));
    conferir('…numa linha de listagem, com as caixinhas da casa (e não num «div class=aula» sem folha)',
      /<li class="trio-plano">/.test(crua) && /class="trio"/.test(crua)
        && !/class="aula"/.test(crua) && !/class="tabela"/.test(crua),
      (crua.match(/class="(aula|tabela|trio)"/g) || []).join(' '));
    conferir('…e a caixinha das marcas abre um painel — não é um botão que não faz nada',
      /data-balao="marcas"[^>]*aria-expanded="false"/.test(crua)
        && /<div class="trio-painel" data-painel="marcas"/.test(crua),
      crua.slice(0, 200));
    /* O SCRIPT VEM COM A PÁGINA, e é o da CASA — não uma cópia. Sem ele o botão da caixinha é um
     * botão morto: o `aria-expanded` muda e o painel não abre. A verificação olha o corpo devolvido
     * pela montagem (o `scripts`), e não o HTML, porque é lá que ele viaja. */
    const montada = pagina.paginaDoProfessor({ escola: 'breu', escolaNome: 'Breu',
      professorNome: 'Demi Plié', ciclos: [ciclo] });
    const js = (montada.scripts || []).join('\n');
    conferir('…e o script que abre as caixinhas vem com a página',
      /function fechar\(outro\)/.test(js) && /trio-painel/.test(js), js.slice(0, 80));
    conferir('…e o script das abas responde ao teclado',
      /ArrowRight/.test(js) && /ArrowLeft/.test(js));
  }
  conferir('…e NÃO nomeia aluna na linha da aula (a decisão de hoje)',
    !/Mari 5|Vavá 5/.test(execucao), execucao.slice(0, 200));

  const alunas = semTags(pagina.abaAlunas(ciclo, ['Bom', 'Precisa melhorar', 'Recomeçar']));
  conferir('Alunas traz a turma', /Mari|Vavá/.test(alunas));
  conferir('…e o percurso de cada uma, com a marca de antes e a de agora',
    /O percurso de cada uma/.test(alunas) && /\(aula \d\d\) → /.test(alunas),
    alunas.slice(0, 240));
  conferir('…e os dois agrupamentos', /Onde a dificuldade se repete/.test(alunas)
    && /Onde o êxito se repete/.test(alunas));
  /* O RÓTULO CRU — o defeito que ela viu: «battement tendu perna ed 1». O rótulo tem de vir da
   * folha de captura, e a chave interna não pode aparecer como nome. */
  conferir('…e nenhum nome de coluna sai como chave interna',
    !/perna ed|quadril ed|battement tendu perna/i.test(alunas), alunas.slice(0, 240));
  conferir('…e o bloco é dito, para duas marcas iguais não se lerem como contradição',
    /\(barra\)|\(centro\)/.test(alunas), alunas.slice(0, 240));

  /* A CONTA FECHA (11/12/2026). A aba conta as marcas POR COLUNA declarada, e uma marca que não
   * caia em coluna nenhuma simplesmente não aparecia — medido no ciclo real da Breu: **39 das 113
   * marcas** (34%!) fora das tabelas, e a aba a dizer «todas as colunas declaradas receberam pelo
   * menos uma marca» por cima de um registo maior do que as tabelas. A secção nova declara-as, com
   * as duas razões separadas. O que se mede aqui é a INVARIANTE: o que as tabelas contam mais o que
   * a secção declara tem de dar o número de marcas do ciclo — sem isso, a aba volta a mentir por
   * omissão no dia em que a folha e o registo divergirem noutro sítio. */
  {
    const cru = pagina.abaInstrumento(ciclo);
    const declaradasFora = Number(
      (cru.match(/<b>(\d+) marca\(s\)<\/b> do registo/) || [])[1] || 0);
    const nasTabelas = [...semTags(cru).matchAll(
      /(?:Bom|Precisa melhorar|Recomeçar|não vi|não observei) (\d+)/g)]
      .reduce((a, m) => a + Number(m[1]), 0);
    const total = Object.keys(ciclo.dados.aulas || {}).sort()
      .reduce((a, n) => a + pagina.marcasDaAula(ciclo.dados.aulas[n]).length, 0);
    conferir('Instrumento: o que conta nas tabelas + o que declara fora = todas as marcas do ciclo',
      total > 0 && nasTabelas + declaradasFora === total,
      { nasTabelas, declaradasFora, total });
    conferir('…e a secção das marcas fora das tabelas diz as duas razões, por extenso',
      /não entram nas tabelas acima/.test(semTags(cru))
        && /em blocos declarados, com um item que a folha não lista como coluna/.test(semTags(cru)),
      semTags(cru).slice(0, 200));
  }
  const instrumento = semTags(pagina.abaInstrumento(ciclo));
  conferir('Instrumento conta as colunas declaradas', /coluna\(s\) declaradas/.test(instrumento),
    instrumento.slice(0, 160));
  conferir('…e separa as que têm marca das que nunca tiveram',
    /Colunas com marca/.test(instrumento) && /nunca foram marcadas/.test(instrumento));
  /* OB02 — «a distribuição de marcas por coluna». A versão anterior contava só o total. */
  conferir('…e diz COMO cada coluna foi marcada, e não só quantas vezes',
    /Como foram marcadas/.test(instrumento) && /Bom \d/.test(instrumento),
    instrumento.slice(0, 240));
  /* OB01 — «quais colunas concentraram nao_vi/vazio». Com o dado real não há nenhum «não vi»; a
   * secção existe e DIZ isso. E com uma marca inventada de propósito, ela conta. */
  conferir('…e há a secção do «não vi»', /Onde o professor disse «não vi»/.test(instrumento));
  conferir('…que diz não haver nenhum, quando não há',
    /Em nenhuma coluna o professor marcou «não vi»/.test(instrumento), instrumento.slice(-260));
  {
    const comNaoVi = JSON.parse(JSON.stringify(ciclo.dados));
    const bloco = comNaoVi.aulas['06'].barra.mari;
    const primeira = Object.keys(bloco).find((k) => bloco[k]);
    if (primeira) bloco[primeira] = 'nao_vi';
    const outro = Object.assign({}, ciclo, { dados: comNaoVi });
    const t = semTags(pagina.abaInstrumento(outro));
    conferir('…e conta o «não vi» quando ele existe',
      /«Não vi»/.test(t) && /não vi 1|«não vi»/.test(t) && !/Em nenhuma coluna/.test(t),
      t.slice(-320));
  }

  const caderno = semTags(pagina.abaCaderno(ciclo));
  conferir('Caderno traz o que aconteceu na aula', /O que aconteceu/.test(caderno));
  conferir('…e diz que «a pergunta que ficou» não tem campo, em vez de a inventar',
    /A pergunta que ficou.*não tem campo/i.test(caderno), caderno.slice(-200));

  /* A ABA QUE NÃO SE PODE INVENTAR: sem régua no plano, não há agrupamento. */
  const semRegua = semTags(pagina.abaAlunas(ciclo, []));
  conferir('sem régua declarada, a página não agrupa — e diz porquê',
    /não declara a régua/.test(semRegua) && !/Onde a dificuldade se repete/.test(semRegua));

  /* ── 3. A PORTA — a página é servida, e não há senha (11/12/2026) ───────────────────────
   *
   * «Não tem isso. Tira isso de pedir senha.» O que se mede aqui é o que substituiu a casca: uma
   * resposta que já traz a página inteira, na casca de documento da casa, sem um campo de senha e
   * sem um `<style>` próprio. */
  const inteira = await producao.respostaDaAreaDoProfessor(
    new Request('https://breu.local/area-do-professor/relatorios'), env, '');
  const htmlInteiro = await inteira.text();
  conferir('a página responde 200 sem senha', inteira.status === 200, inteira.status);
  conferir('…e NÃO tem campo de senha nem formulário de porta',
    !/type="password"/.test(htmlInteiro) && !/id="porta"/.test(htmlInteiro));
  conferir('…e traz o conteúdo do ciclo (as cinco abas e as aulas)',
    (html.match(/class="aba"/g) || []).length === 5 && /Aula 06/.test(htmlInteiro));
  conferir('…e não se indexa', inteira.headers.get('x-robots-tag') === 'noindex, nofollow',
    inteira.headers.get('x-robots-tag'));
  conferir('…na casca de documento da casa (`header.doc`, a folha, sem `<style>` próprio)',
    /<header class="doc">/.test(htmlInteiro)
      && /<link rel="stylesheet" href="\/assets\/style\.css">/.test(htmlInteiro)
      && !/<style>/.test(html.replace(/<script>[\s\S]*?<\/script>/g, '')),
    (/<style>/.test(htmlInteiro) ? 'tem <style> próprio' : 'ok'));
  conferir('…e o título e o contexto vão no cabeçalho, não num «olho» inventado',
    /<h1>/.test(htmlInteiro) && /class="ficha"/.test(htmlInteiro) && !/class="olho"/.test(htmlInteiro));
  conferir('…e as abas trazem o script da casa, com as setas do teclado',
    /ArrowRight/.test(htmlInteiro) && /function fechar\(outro\)/.test(htmlInteiro));
  /* O PREFIXO DA ESCOLA — o defeito que já custou quatro correcções. */
  const comPrefixo = await (await producao.respostaDaAreaDoProfessor(
    new Request('https://breu.local/area-do-professor/relatorios'), env, '/breu')).text();
  conferir('…e a folha e os scripts levam a escola à frente',
    comPrefixo.indexOf('href="/breu/assets/style.css"') !== -1
      && comPrefixo.indexOf('src="/breu/assets/nav.js"') !== -1,
    (comPrefixo.match(/href="[^"]*style.css"/) || [])[0]);

  /* ── 4. O RELATÓRIO DE UMA AULA — o recorte ──────────────────────────────────────────── */
  const daAula = await producao.respostaDaAreaDoProfessor(
    new Request('https://breu.local/area-do-professor/relatorios/aula-06'), env, '', null,
    '/area-do-professor/relatorios/aula-06', '06');
  const htmlDaAula = await daAula.text();
  const textoDaAula = semTags(htmlDaAula);
  conferir('o relatório da aula responde 200', daAula.status === 200, daAula.status);
  conferir('…e o título é o da aula', /<h1>Relatório da aula 06<\/h1>/.test(htmlDaAula));
  conferir('…e abre na aba «Execução», que é onde a aula está',
    /id="aba-execucao"[^>]*aria-selected="true"/.test(htmlDaAula)
      && !/id="painel-execucao"[^>]*hidden/.test(htmlDaAula));
  conferir('…e só a aula pedida está na lista',
    (htmlDaAula.match(/<li class="trio-plano">/g) || []).length === 1
      && /Aula 06/.test(textoDaAula) && !/Aula 05 —/.test(textoDaAula));
  conferir('…e o caderno é o da aula',
    /O que aconteceu/.test(textoDaAula)
      && (textoDaAula.match(/O que aconteceu/g) || []).length === 1,
    (textoDaAula.match(/O que aconteceu/g) || []).length);
  conferir('…e a aba «Alunas» diz quem esteve, e não «1 de 1»',
    /Quem esteve nesta aula/.test(textoDaAula) && !/1 de 1/.test(textoDaAula));
  conferir('…e o percurso diz que precisa de duas aulas, em vez de aparecer vazio',
    /percurso precisa de duas aulas/i.test(textoDaAula));
  conferir('…e a cobertura dos objetivos continua a ser a do CICLO',
    /6 com observação · 0 sem observação · 0 sem aula lançada/.test(textoDaAula),
    textoDaAula.slice(0, 200));
  conferir('…e há um caminho de volta à lista', /Todos os relatórios/.test(textoDaAula));

  /* Uma aula que não existe: a página diz isso, e não mostra outra com o mesmo número. */
  const inexistente = await producao.respostaDaAreaDoProfessor(
    new Request('https://breu.local/area-do-professor/relatorios/aula-99'), env, '', null,
    '/area-do-professor/relatorios/aula-99', '99');
  const textoInexistente = semTags(await inexistente.text());
  conferir('uma aula sem registo diz isso, em vez de inventar uma',
    inexistente.status === 200 && /não tem registo/.test(textoInexistente),
    textoInexistente.slice(0, 160));

  /* E O MÉTODO: a página não responde a POST — não há segredo para publicar. */
  const porPost = await producao.respostaDaAreaDoProfessor(new Request(
    'https://breu.local/area-do-professor/relatorios', { method: 'POST', body: 'senha=2805' }),
    env, '');
  conferir('a página não aceita POST', porPost.status === 405, porPost.status);

  /* ── 5. A LISTA É A PORTA ────────────────────────────────────────────────────────────── */
  const aulasDadas = require(path.join(RAIZ, 'motor/servidor/aulas-dadas.js'));
  const lista = await aulasDadas.pagina({
    escola: 'breu', menu: null, pedido: '/area-do-professor/relatorios/',
    indice: { async porEscola() {
      return [{ ciclo: '01', variante: 'cortina-branca-bale-classico', professor: 'demi-plie',
        escola: 'Breu', numero: '06', data: '2026-12-16', duracao: 45, marco: 'dobra e estica',
        prazo: '2026-12-17T10:00', presentes: 2, ausentes: 0,
        lancada_em: '2026-12-16T11:00', ajustada_em: '' }];
    } },
  });
  conferir('a lista chama-se «Relatórios do professor»', lista.titulo === 'Relatórios do professor',
    lista.titulo);
  conferir('…e cada aula abre o relatório DELA, antes do lançamento',
    lista.html.indexOf('/area-do-professor/relatorios/aula-06') !== -1
      && lista.html.indexOf('Abrir o relatório') < lista.html.indexOf('Abrir o lançamento'),
    (lista.html.match(/class="acao[^"]*"[^>]*>[^<]*/g) || []).slice(0, 3));
  conferir('…e o aviso diz o que cada linha faz',
    /Abrir o relatório mostra o que se registou nela/.test(semTags(lista.html)));

  console.log('\n' + n + ' verificações, ' + falhas + ' falha(s)');
  process.exit(falhas ? 1 : 0);
})().catch((e) => {
  console.log('  FALHA a prova não correu: ' + (e && e.message));
  console.log(e && e.stack ? String(e.stack).split('\n').slice(0, 4).join('\n') : '');
  process.exit(1);
});

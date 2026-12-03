'use strict';

/**
 * provar-o-funil-da-observacao.js — o que se observa é o EXERCÍCIO, e o objetivo é a lente
 * (03/12/2026).
 *
 * O QUE ELA MEDIU, com as palavras dela: «a gente está construindo o inverso, colocando
 * repetidamente o aspecto macro, que é o nosso objetivo específico, e não tá afunilando para os
 * exercícios que o professor determinou para atingir o objetivo específico, e são esses exercícios
 * que ele avalia».
 *
 * O QUE ESTAVA ERRADO, medido no pacote da `breu`: o config da aula 2 declarava QUATRO blocos
 * (Solo, Barra, Centro, Musicalidade) e punha como colunas os objetivos de TODAS as aulas —
 * incluindo o objetivo 1, num bloco que a aula 2 não trabalha. A causa: `dimensoesEItens` lia a
 * `estrutura-de-cada-aula`, que diz os objetivos de cada bloco no CICLO, e nunca soube qual aula
 * estava a desenhar.
 *
 * AS CAMADAS QUE ESTA PROVA FECHA, e nenhuma delas é decoração:
 *   A. a leitura da sequência da aula (`aula-N-sequencia`);
 *   B. o funil na derivação — colunas = exercícios, objetivo fora das colunas, blocos da aula só;
 *   C. a não-regressão: sem sequência, o que sai é o que sempre saiu;
 *   D. a declaração do schema cobre as folhas de TODAS as aulas (senão o pacote não fecha);
 *   E. a página: o que já estava lançado não se perde — é mostrado em leitura e reenviado;
 *   F. a folha deixou de ser tratada como facto da aula dada (é o instrumento do formulário).
 */

const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const ciclo = require(path.join(RAIZ, 'motor/nucleo/derivar-ciclo.js'));

let ok = 0; let falhas = 0;
const conferir = (rotulo, condicao, detalhe) => {
  if (condicao) { ok += 1; console.log('  ok    ' + rotulo); return; }
  falhas += 1;
  console.log('  FALHA ' + rotulo + (detalhe ? '  → ' + detalhe : ''));
};

const ler = (rel) => JSON.parse(fs.readFileSync(path.join(RAIZ, rel), 'utf8'));
const po = ler('escola/breu/envelopes/po-20261203-0944.json');
const plano = ler('escola/breu/envelopes/plano-20261203-0944.json');
const contexto = { ciclo: '01', escola: 'Breu', escolaNome: 'Breu' };
const OBJETIVO_1 = 'reconhecer o apoio e alinhar o eixo vertical';
const OBJETIVO_2 = 'transferir o peso entre os pés sem perder o alinhamento';

console.log('A. A sequência da aula, lida do plano');
{
  const dois = ciclo.sequenciaDaAula(plano, '02');
  conferir('a aula 2 declara sequência', Array.isArray(dois) && dois.length > 0);
  conferir('…e ela tem DOIS espaços: Barra e Centro',
    dois.map((b) => b.dimensao).join(' · ') === 'Barra · Centro',
    dois.map((b) => b.dimensao).join(' · '));
  conferir('…e os exercícios são os que o plano escreveu',
    dois.every((b) => b.itens.join(' · ') === 'Battement jeté · Battement tendu'),
    JSON.stringify(dois.map((b) => b.itens)));
  conferir('o número do bloco é o do ESPAÇO no ciclo (Barra=2, Centro=3), não a posição na aula',
    ciclo.dimensoesEItens(po, plano, '02').map((d) => d.ordem).join(',') === '2,3',
    ciclo.dimensoesEItens(po, plano, '02').map((d) => d.ordem).join(','));
  conferir('…e o objetivo é o 2, dito UMA vez por bloco',
    dois.every((b) => b.objetivo.indexOf(OBJETIVO_2) !== -1 && b.objetivo.indexOf(OBJETIVO_1) === -1));
  conferir('uma aula que o plano não declara devolve `null` (não se inventa sequência)',
    ciclo.sequenciaDaAula(plano, '09') === null);
  conferir('…e um plano sem sequência nenhuma também',
    ciclo.sequenciaDaAula({}, '01') === null);
}

console.log('B. O funil: as colunas são os exercícios, e só dos blocos desta aula');
{
  const dims = ciclo.dimensoesEItens(po, plano, '02');
  conferir('a aula 2 tem dois blocos', dims.length === 2, String(dims.length));
  conferir('…Barra e Centro', dims.map((d) => d.dimensao).join(' · ') === 'Barra · Centro');
  conferir('…e o Solo e a Musicalidade — que a aula não trabalha — saíram',
    !dims.some((d) => /solo|musicalidade/i.test(d.dimensao)));
  /* AS COLUNAS SÃO AS PARTES DOS EXERCÍCIOS (03/12/2026) — cada eixo mede a sua parte, e a
   * Técnica mede as de peso e de perna. O exercício continua a ser o que a aula trabalha, e o nome
   * da coluna diz qual parte dele se está a olhar. */
  const soJeteETendu = (d) => d.itens.every((i) => /^(Battement jeté|Battement tendu) · \[\w+/.test(i));
  conferir('as colunas são as partes dos exercícios, e não objetivos',
    dims.every(soJeteETendu), JSON.stringify(dims.map((d) => d.itens.map((i) => i.slice(0, 30)))));
  conferir('o OBJETIVO NÃO É COLUNA em bloco nenhum',
    !dims.some((d) => d.itens.some((i) => i === OBJETIVO_1 || i === OBJETIVO_2)));
  conferir('…e ele vem dito no bloco, para a folha o imprimir uma vez',
    dims.every((d) => String(d.objetivo || '').indexOf(OBJETIVO_2) !== -1));

  const um = ciclo.dimensoesEItens(po, plano, '01');
  conferir('a aula 1 (Solo, Barra, Centro) não perde os seus blocos',
    um.map((d) => d.dimensao).join(' · ') === 'Solo · Barra · Centro');
  conferir('…e o bloco da aula 1 em Solo não leva o objetivo da aula 2',
    um[0].objetivo.indexOf(OBJETIVO_2) === -1, um[0].objetivo);
}

console.log('C. O CONTROLE: sem sequência, nada muda');
{
  const semRamo = ciclo.dimensoesEItens(po, plano);
  conferir('sem o número da aula, os objetivos voltam a ser as colunas (o comportamento antigo)',
    semRamo.some((d) => d.itens.indexOf(OBJETIVO_1) !== -1), JSON.stringify(semRamo.map((d) => d.itens)));
  conferir('…e os quatro espaços do PO continuam lá',
    semRamo.length === 4, String(semRamo.length));
}

console.log('D. A folha e a declaração do schema');
{
  const md = ciclo.derivarCaptura({ nn: '02', po, plano, contexto, linhaDeBase: null, anamneses: {} });
  conferir('a folha da aula 2 imprime «Bloco 2 — Barra»', /^## Bloco 2 — Barra$/m.test(md));
  conferir('…e «Bloco 3 — Centro»', /^## Bloco 3 — Centro$/m.test(md));
  conferir('…e NÃO imprime o bloco da Musicalidade nem o do Solo', !/^## Bloco \d+ — (Solo|Musicalidade)$/m.test(md));
  conferir('…e diz o objetivo UMA vez, acima da tabela',
    (md.match(/Objetivo desta aula neste bloco/g) || []).length === 2,
    String((md.match(/Objetivo desta aula neste bloco/g) || []).length));
  conferir('…e as colunas da tabela são as partes dos exercícios',
    /\| Critério \| [^|]+\|\n\|:--\|:--:\|\n\| Battement jeté · \[Peso/.test(md));

  const decl = ciclo.declaracaoDeCaptura({ po, plano, escola: 'Breu' });
  const barra = decl.blocos['Bloco 2 — Barra'];
  conferir('a declaração do schema declara o bloco da Barra com o título da folha', !!barra);
  conferir('…e declara as PARTES dos exercícios como colunas',
    Object.keys(barra.colunas).some((c) => /^Battement jeté · \[Peso/.test(c))
    && Object.keys(barra.colunas).some((c) => /^Battement tendu · \[Perna/.test(c)),
    Object.keys(barra.colunas).filter((c) => /·/.test(c)).slice(0, 3));
  conferir('…e conserva declarados os objetivos das folhas já publicadas (nada fecha a menos)',
    !!barra.colunas[OBJETIVO_1] && !!barra.colunas[OBJETIVO_2]);
  conferir('…e a declaração cobre a folha de TODAS as aulas com sequência',
    ciclo.aulasComSequencia(plano).join(',') === '1,2,3', ciclo.aulasComSequencia(plano).join(','));
  /* O QUE FECHA O PACOTE: toda coluna que uma folha imprime tem de estar declarada. */
  /* O RÓTULO da coluna é o que a folha imprime, e ele sai da derivação inteira: a coluna da
   * declaração é o rótulo. Comparam-se os conjuntos pelo rótulo normalizado. */
  const norm = (t) => String(t || '').toLowerCase().replace(/\s+/g, ' ').trim();
  /* O RÓTULO SAI POR `partirItem`, e não por um `split(':')` — o `:` de `[Peso: …]` é da notação,
   * e cortar por ele devolvia «battement jeté · [peso», que não casa com coluna nenhuma. */
  const todasAsColunas = (n) => ciclo.dimensoesEItens(po, plano, n)
    .flatMap((d) => d.itens.map((i) => norm(ciclo.partirItem(i).rotulo)));
  const faltando = [1, 2, 3].flatMap((n) => todasAsColunas(n))
    .filter((rotulo) => !Object.values(decl.blocos)
      .some((b) => Object.keys(b.colunas).some((c) => norm(c) === rotulo)));
  conferir('…e nenhuma coluna de nenhuma folha fica por declarar', faltando.length === 0, faltando.join(', '));
}

console.log('E. A página: o que já está lançado não se perde');
{
  const html = fs.readFileSync(path.join(RAIZ, 'tools/templates/lancamento.html'), 'utf8');
  /* As duas funções são copiadas do texto da página e corridas aqui: a página é um HTML, e o que
   * se prova é o COMPORTAMENTO delas, não a sua presença. */
  const entre = (nome) => {
    const i = html.indexOf('function ' + nome + '(');
    if (i < 0) return '';
    let prof = 0; let dentro = false; let esc = false;
    for (let j = i; j < html.length; j += 1) {
      const c = html[j];
      if (dentro) {
        if (esc) esc = false;
        else if (c === '\\') esc = true;
        else if (c === '"') dentro = false;
      } else if (c === '"') dentro = true;
      else if (c === '{') prof += 1;
      else if (c === '}' && --prof === 0) return html.slice(i, j + 1);
    }
    return '';
  };
  const fonte = [entre('ehBlocoDaCaptura'), entre('marcasQueSaíram'), entre('fundirComOJaLancado')].join('\n');
  conferir('as três funções de preservação estão na página', fonte.split('function ').length === 4);
  const pagina = new Function(fonte + '\nreturn { marcasQueSaíram, fundirComOJaLancado, ehBlocoDaCaptura };')();

  const blocosDeHoje = [{ chave: 'barra', rotulo: 'Barra', colunas: [{ chave: 'battement_jete' }] }];
  const anterior = {
    data: '2026-12-02',
    presentes: ['vava'],
    condicoes_contorno: { animo: 4 },
    barra: { vava: { transferir_o_peso: 'Bom', battement_jete: 'Precisa melhorar' } },
    solo: { vava: { reconhecer_o_apoio: 'Bom' } },
  };

  const saidas = pagina.marcasQueSaíram(anterior, blocosDeHoje);
  conferir('a faixa mostra a coluna que já não é pedida (o objetivo)',
    saidas.some((b) => b.chave === 'barra' && b.linhas[0][1].some(([r]) => r === 'transferir o peso')));
  conferir('…e mostra o bloco inteiro que saiu da folha (o Solo)',
    saidas.some((b) => b.chave === 'solo'));
  conferir('…e NÃO mostra o que continua a ser coluna hoje',
    !saidas.some((b) => b.chave === 'barra' && b.linhas[0][1].some(([r]) => /battement/.test(r))));

  const fundido = pagina.fundirComOJaLancado(anterior, { barra: { vava: { battement_jete: 'Bom' } } }, blocosDeHoje);
  conferir('ao guardar, a marca da coluna que saiu é REENVIADA',
    fundido.barra.vava.transferir_o_peso === 'Bom');
  conferir('…e o bloco que saiu da folha fica como estava', !!fundido.solo && fundido.solo.vava.reconhecer_o_apoio === 'Bom');
  conferir('…e o valor NOVO da coluna de hoje é o que vale',
    fundido.barra.vava.battement_jete === 'Bom');
  conferir('os campos da aula não são confundidos com blocos (a data não volta atrás)',
    pagina.ehBlocoDaCaptura(anterior.condicoes_contorno) === false
    && fundido.data === undefined);
  /* A FAIXA EM LEITURA SAIU A 03/12/2026 — e o que ela guardava continua guardado.
   *
   * Ela era uma tabela «O que já está registado nesta aula» com as marcas das colunas que a folha
   * já não pede. Num formulário de nichos e fichas, uma tabela em leitura é a planilha que a
   * pesquisadora mandou sair; e o que ela garantia — não perder a marca antiga — é o
   * `fundirComOJaLancado`, que reenvia o que ficou para trás. A prova passa a medir a GARANTIA, e
   * não a sua testemunha na tela. */
  conferir('…e a página não desenha a faixa (o que ela mostrava já não é coluna)',
    !/mantidoDoLancamento\(a, blocos\)/.test(html));
  conferir('…mas o que já estava lançado é reenviado ao guardar (`fundirComOJaLancado`)',
    /fundirComOJaLancado\(aulaAnterior, blocosGravados/.test(html));
}

console.log('E2. O dado já lançado continua a validar contra a folha nova');
{
  /* A PERGUNTA: as marcas das aulas 1 e 2 estão debaixo da chave do OBJETIVO, e essa coluna já não
   * existe na folha. O validador do JSON de dados julgava-as pelo vocabulário fechado das cinco
   * marcas e recusava dez valores de rubrica legítimos («'Precisa melhorar' não é marca do
   * formulário»). Aqui corre-se o validador a sério, sobre a fonte real. */
  const { execFileSync } = require('node:child_process');
  const fonte = 'professores/demi-plie/ciclos/ciclo-01-breu-cortina-branca-bale-classico-dados.json';
  let saida = '';
  try {
    saida = execFileSync(process.execPath, [path.join(RAIZ, 'tools/validar-dados-ciclo.js'),
      path.join(RAIZ, fonte)], { encoding: 'utf8' });
  } catch (e) { saida = String((e && (e.stdout || e.message)) || ''); }
  conferir('o validador do JSON de dados APROVA o lançamento que já existe', /^ok: /m.test(saida),
    saida.split('\n').filter((l) => /^\s+- /.test(l)).slice(0, 3).join(' | '));
  conferir('…e já não diz «não é marca do formulário»', !/não é marca do formulário/.test(saida));
}

console.log('F. A folha é instrumento, e não facto da aula dada');
{
  const fonte = fs.readFileSync(path.join(RAIZ, 'motor/servidor/escrever-ciclo.js'), 'utf8');
  const trecho = fonte.slice(fonte.indexOf("sufixo: '-captura-aula-'"), fonte.indexOf("sufixo: '-captura-aula-'") + 260);
  conferir('a folha não leva `deAula` (não é travada pela aula dada)', !/deAula/.test(trecho), trecho.slice(0, 120));
  conferir('…e o guia da aula CONTINUA travado',
    /daAula\(nn, \(\) => derivarAula\(/.test(fonte));
  const ferramenta = fs.readFileSync(path.join(RAIZ, 'tools/regerar-derivados.js'), 'utf8');
  const t2 = ferramenta.slice(ferramenta.indexOf("sufixo: '-captura-aula-'"), ferramenta.indexOf("sufixo: '-captura-aula-'") + 220);
  conferir('a mesma regra na ferramenta de regeração', !/deAula/.test(t2), t2.slice(0, 120));
}

console.log('');
console.log(falhas ? `FALHOU — ${ok} ok, ${falhas} falha(s).` : `TUDO CERTO — ${ok} asserções, 0 falha(s).`);
process.exit(falhas ? 1 : 0);

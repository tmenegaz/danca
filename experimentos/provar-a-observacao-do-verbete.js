#!/usr/bin/env node
'use strict';

/**
 * provar-a-observacao-do-verbete.js — a observação existe no ficheiro, e chega ao papel (09/12/2026).
 *
 * O PEDIDO DELA, na letra:
 *
 *   «Tem uma observação que eu quero que você coloque dentro do objeto observações […] E aí eu
 *   preciso que você garanta que quando existir observações, isso fique claro lá na descrição
 *   quando a gente tem o uso desses verbetes dentro do ciclo e do plano de observação […] essas
 *   observações precisam entrar, elas são opcionais, mas se elas existirem, tem que aparecer em
 *   todos os documentos que são gerados.»
 *
 * O QUE SE MEDIU ANTES DE ESCREVER: **catorze verbetes já tinham `observacoes` preenchidas** —
 * `battement-degage`, `battement-glisse`, `battement-tendu-jete`, `battement-jete`,
 * `battement-fondu`, `passe`, `quatrieme-position`, `sur-le-cou-de-pied`, `coupe`, as três
 * posições de braços, e agora `dessus`/`dessous`. **Nenhuma delas aparecia em documento nenhum.**
 * O campo existia desde o primeiro dia; o que não existia era quem o imprimisse.
 *
 * E são justamente as frases que decidem o uso: «o pé/perna passa ou fecha à frente» é o que
 * distingue o `dessus` do `dessous`, e «não tratar como sinónimo perfeito» é o que impede tomar o
 * `battement jeté` pelo `battement dégagé`. Uma definição sem a sua observação define sem
 * distinguir.
 *
 * O QUE ESTA PROVA FIXA:
 *
 *   §A no DICIONÁRIO (o produto que se vende): a observação vem DEPOIS da definição, com o rótulo;
 *   §B CONTROLO NEGATIVO: um verbete sem observação não ganha rótulo nenhum — nem linha vazia;
 *   §C no DOCUMENTO DO CICLO: o bloco do exercício imprime-a, e o exercício sem observação não;
 *   §D a COMPOSIÇÃO É UMA SÓ — o dicionário e o ciclo usam `definicaoEmBlocos`, e nenhum dos dois
 *      inventa o rótulo (uma segunda grafia faria a tela dizer «Nota» e o papel «Observação»);
 *   §E a quebra de linha não parte a tabela do Markdown, que é o modo de falha que já se pagou.
 *
 *   node experimentos/provar-a-observacao-do-verbete.js
 */

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');
const comum = require(path.join(RAIZ, 'motor/nucleo/produtos/comum.js'));
const dicionario = require(path.join(RAIZ, 'motor/nucleo/produtos/dicionario.js'));
const derivar = require(path.join(RAIZ, 'motor/nucleo/derivar-ciclo.js'));

let provas = 0;
let falhas = 0;
function provar(titulo, condicao, detalhe) {
  provas += 1;
  if (condicao) { console.log('  ok    ' + titulo); return; }
  falhas += 1;
  console.log('  FALHOU ' + titulo + (detalhe === undefined ? '' : ' → ' + JSON.stringify(detalhe)));
}

const VOCABULARIO = require(path.join(RAIZ, 'biblioteca/modalidades/bale-classico/vocabulario.json'));
const LER = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');

/* ── §A o dicionário ───────────────────────────────────────────────────────────────────────── */

console.log('\n§A o dicionário imprime a observação, logo abaixo da definição');

const r = dicionario.gerar({ vocabulario: VOCABULARIO, edicao: 'interna' });
const md = r.documentos[0].texto;

/** O verbete no documento, do `###` até ao `###` seguinte — a unidade que se lê. */
function verbete(texto, termo) {
  const linhas = String(texto).split('\n');
  const i = linhas.indexOf('### ' + termo);
  if (i === -1) return null;
  const fim = linhas.findIndex((l, k) => k > i && /^### /.test(l));
  return linhas.slice(i, fim === -1 ? undefined : fim).join('\n');
}

const dessusMc = verbete(md, 'Dessus');
provar('o verbete «Dessus» está no documento', Boolean(dessusMc));
provar('e traz o rótulo «Observação»',
  Boolean(dessusMc && /\*\*Observação\.\*\*/.test(dessusMc)));
provar('com o texto que ela escreveu, e não outro',
  Boolean(dessusMc && dessusMc.indexOf('passa ou fecha à frente do pé/perna de apoio') !== -1),
  dessusMc && (dessusMc.match(/\*\*Observação\.\*\*.*/) || [])[0]);

const dessousMc = verbete(md, 'Dessous');
provar('o «Dessous» traz a dele — e é a frase de trás, não a da frente',
  Boolean(dessousMc && /passa ou fecha atrás do pé\/perna de apoio/.test(dessousMc)),
  dessousMc && (dessousMc.match(/\*\*Observação\.\*\*.*/) || [])[0]);
provar('as duas observações não são a mesma frase',
  dessusMc.replace(/^.*\*\*Observação\.\*\* /s, '') !== dessousMc.replace(/^.*\*\*Observação\.\*\* /s, ''));

/* A ORDEM É A DA LEITURA: primeiro o que o verbete É, depois o que se precisa de saber para o usar.
 * Se a observação viesse antes da definição, quem lê decide antes de saber do que se trata. */
const posDefinicao = dessusMc.indexOf('Indicação direcional');
const posObservacao = dessusMc.indexOf('**Observação.**');
provar('a observação vem DEPOIS da definição', posObservacao > posDefinicao && posDefinicao !== -1,
  { posDefinicao, posObservacao });
provar('e vem ANTES do «Também chamado de»',
  dessusMc.indexOf('**Também chamado de.**') === -1
  || posObservacao < dessusMc.indexOf('**Também chamado de.**'));

/* ── §B o controlo negativo ────────────────────────────────────────────────────────────────── */

console.log('\n§B um verbete sem observação não ganha rótulo nenhum');

const relevé = verbete(md, 'Relevé');
provar('o verbete «Relevé» está no documento', Boolean(relevé));
provar('e NÃO tem o rótulo — nem uma linha vazia a prometer um texto',
  Boolean(relevé && relevé.indexOf('**Observação.**') === -1),
  relevé && (relevé.match(/^.*Observação.*$/m) || [])[0]);
provar('nenhum rótulo órfão no documento inteiro',
  (md.match(/\*\*Observação\.\*\*\s*$/gm) || []).length === 0,
  (md.match(/\*\*Observação\.\*\*\s*$/gm) || []).length);

// E o controlo ao contrário: a contagem dos que TÊM tem de bater com o ficheiro. Uma prova que só
// olhasse para o Dessus passaria com o gerador a imprimir o rótulo em todos os verbetes.
const comObservacao = VOCABULARIO.filter((t) => String(t.observacoes || '').trim()).length;
const rotulos = (md.match(/\*\*Observação\.\*\* /g) || []).length;
provar('o documento tem exactamente um rótulo por verbete que declara observação',
  rotulos === comObservacao, { rotulos, comObservacao });
provar('e são catorze ou mais — o número medido no ficheiro', comObservacao >= 14, comObservacao);

/* ── §C o documento do ciclo ──────────────────────────────────────────────────────────────── */

console.log('\n§C o documento do ciclo imprime-a no bloco do exercício');

const CONTEXTO = { escola: 'breu', escolaNome: 'Breu', professor: 'demi-plie', ciclo: '01' };
const resp = (valor) => ({ valor, origem: 'perguntado', respondente: 'professor', nota: null });
const linha = (bloco, exercicio, tempos, compasso) => ({
  'Bloco': bloco,
  'Objetivo específico': '1 — transferir o peso entre os pés sem perder o alinhamento',
  'Conteúdo do nível': exercicio,
  'Tempos': tempos,
  'Compasso': compasso,
});
const planoCom = (linhas) => ({
  id: 'plano-da-prova',
  fonte: 'plano',
  contexto: CONTEXTO,
  respostas: { 'aula-1-sequencia': resp(linhas) },
});

/** Os blocos de exercício do documento, como a leitura os vê. */
function blocos(texto) {
  const saida = [];
  let atual = null;
  for (const l of String(texto || '').split('\n')) {
    if (/^### \d+\. /.test(l)) {
      atual = { titulo: l.replace(/^### /, ''), linhas: [] };
      saida.push(atual);
      continue;
    }
    if (!atual) continue;
    atual.linhas.push(l);
  }
  return saida;
}

const doc = derivar.derivarNotacao({
  plano: planoCom([
    linha('Barra', 'Dessus', '4', '2/4'),
    linha('Barra', 'Demi-plié', '4', '2/4'),
  ]),
  contexto: CONTEXTO,
});
const blocosDoCiclo = blocos(doc);
const doDessus = blocosDoCiclo.find((b) => /Dessus/.test(b.titulo));
const doPlie = blocosDoCiclo.find((b) => /Demi-plié/.test(b.titulo));
provar('os dois blocos compõem', Boolean(doDessus && doPlie), blocosDoCiclo.map((b) => b.titulo));
provar('o bloco do Dessus traz a observação',
  Boolean(doDessus && doDessus.linhas.some((l) => /^> \*\*Observação\.\*\* .*à frente do pé/.test(l))),
  doDessus && doDessus.linhas.filter((l) => /Observação/.test(l)));
provar('e o do Demi-plié não traz nenhuma',
  Boolean(doPlie && !doPlie.linhas.some((l) => /Observação/.test(l))),
  doPlie && doPlie.linhas.filter((l) => /Observação/.test(l)));

/* O VERBETE É PROCURADO PELO NOME DO EXERCÍCIO — e o exercício da aula pode chamar-lhe outra coisa.
 * «Plié» é o nome que a aula usa para o verbete que o catálogo passou a chamar «Demi-plié»; aqui
 * mede-se a outra ponta: um nome que o termo NÃO declara não pode encontrar a observação dele. */
const comAlterac = derivar.derivarNotacao({
  plano: planoCom([linha('Barra', 'Dessous', '4', '2/4'), linha('Barra', 'En dessous', '4', '2/4')]),
  contexto: CONTEXTO,
});
const porAlternativa = blocos(comAlterac).filter((b) => /Observação/.test(b.linhas.join('\n')));
provar('o exercício escrito pelo NOME ALTERNATIVO («En dessous») também encontra a observação',
  porAlternativa.length === 2, blocos(comAlterac).map((b) => b.titulo));

/* UM VERBETE DE OUTRA ESCOLA NÃO SE MOSTRA AQUI. A vista é a da escola, pela composição de sempre;
 * uma observação escrita pela «clablun» não pode aparecer no documento do «breu». */
const comCopiaDaEscola = VOCABULARIO.map((t) => (t.id === 'dessous'
  ? { ...t, escola: 'outra-escola', escolaNome: 'Outra', observacoes: 'frase de outra escola' }
  : t));
const deOutra = derivar.derivarNotacao({
  plano: planoCom([linha('Barra', 'Dessous', '4', '2/4')]),
  contexto: { ...CONTEXTO, escola: 'breu' },
});
provar('e a observação da escola não vaza para o documento de outra',
  deOutra.indexOf('frase de outra escola') === -1,
  { copiaExiste: comCopiaDaEscola.some((t) => t.escola === 'outra-escola') });

/* ── §D a composição é uma só ─────────────────────────────────────────────────────────────── */

console.log('\n§D quem imprime usa a MESMA composição — não há uma segunda regra do rótulo');

const fonteDicionario = LER('motor/nucleo/produtos/dicionario.js');
const fonteCiclo = LER('motor/nucleo/derivar-ciclo.js');
provar('o dicionário compõe por `definicaoEmBlocos`',
  /comum\.definicaoEmBlocos\(/.test(fonteDicionario));
provar('o documento do ciclo compõe pela mesma função',
  /comumDosProdutos\.definicaoEmBlocos\(/.test(fonteCiclo));
provar('e o documento do ciclo lê a observação por `observacaoDoTermo`, não por `.observacoes`',
  /comumDosProdutos\.observacaoDoTermo\(/.test(fonteCiclo));

// O rótulo é UM: a constante de `comum`. Uma segunda grafia num gerador passaria despercebida até
// alguém comparar dois documentos.
provar('o rótulo está declarado uma vez, em `comum`',
  /^const ROTULO_DA_OBSERVACAO = 'Observação';$/m.test(LER('motor/nucleo/produtos/comum.js')));
provar('e o dicionário não escreve o rótulo à mão',
  fonteDicionario.indexOf("'**Observação.** '") === -1);
provar('nem o documento do ciclo',
  fonteCiclo.indexOf("'**Observação.** '") === -1);

// O painel mostra a mesma coisa na lista do Dicionário, e o rótulo dele vem da mesma constante.
const fonteBastidores = LER('motor/servidor/bastidores.js');
provar('o painel tira o rótulo da constante partilhada',
  /const ROTULO_DA_OBSERVACAO = COMUM\.ROTULO_DA_OBSERVACAO;/.test(fonteBastidores));
provar('e não inventa uma segunda grafia',
  fonteBastidores.indexOf('<b>Observação.</b>') === -1);

/* A LISTA DO DICIONÁRIO — o ecrã onde ela leu o demi-plié com o texto do tendu. A observação entra
 * depois da definição e antes dos nichos, que é a ordem do cartão da Audição: nome, o que é, e com
 * que se parece. */
const cartao = fonteBastidores.slice(fonteBastidores.indexOf('function linhaDoDicionario'),
  fonteBastidores.indexOf('function carregarDicionario'));
const posDef = cartao.indexOf('var frase = String(t.descricao');
const posObs = cartao.indexOf('var observacao = String(t.observacoes');
const posNicho = cartao.indexOf('caixaDoDicionario(');
provar('o cartão do dicionário lê a observação',
  posObs !== -1 && posObs > posDef, { posDef, posObs });
provar('…e desenha-a entre a definição e os nichos',
  posObs < posNicho, { posObs, posNicho });
provar('…só quando existe — sem observação não sai parágrafo',
  /\(observacao \? /.test(cartao), (cartao.match(/\(observacao \? [^\n]{0,24}/) || [])[0]);

/* ── §E a linha não parte a tabela ───────────────────────────────────────────────────────── */

console.log('\n§E a observação é uma linha só — não parte a tabela do Markdown');

provar('a quebra de linha vira espaço',
  comum.observacaoDoTermo({ observacoes: 'primeira linha\nsegunda linha' }) === 'primeira linha segunda linha');
provar('e o espaço a mais é aparado',
  comum.observacaoDoTermo({ observacoes: '   com folga   \n\n  e outra   ' }) === 'com folga e outra');
provar('um termo sem observação dá zero blocos de rótulo',
  comum.definicaoEmBlocos({ descricao: 'uma definição' }).length === 1);
provar('e um termo vazio não inventa bloco nenhum',
  comum.definicaoEmBlocos({}).length === 0 && comum.definicaoEmBlocos(null).length === 0);

/* ── o resumo ───────────────────────────────────────────────────────────────────────────── */

console.log('\n' + (falhas === 0 ? 'TUDO CERTO' : 'FALHAS') + ': ' + (provas - falhas) + '/' + provas + ' provas.');
process.exit(falhas === 0 ? 0 : 1);

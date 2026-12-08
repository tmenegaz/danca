#!/usr/bin/env node
'use strict';

/*
 * provar-o-livro-nao-se-perde.js — o registo do pagamento não pode ser apagado por uma leitura que
 * falhou, por um expurgo, nem por uma migração (08/12/2026).
 *
 * A PERGUNTA DELA, e é a razão desta prova: «a gente persiste o registro do pagamento quando ele é
 * feito? A gente persiste aonde isso? É no KV? A gente não tá perdendo esses dados do pagamento? Se
 * tiver alguma instabilidade no sistema, se tiver que migrar, se tiver que mudar o plano, qualquer
 * coisa assim, a gente não tá perdendo os dados?»
 *
 * A RESPOSTA ERA «ESTÁ A PERDER», e por três caminhos diferentes — e cada um tem a sua secção aqui:
 *
 *   A. A LEITURA QUE FALHA APAGAVA O LIVRO. `registarPagamento` faz ler-modificar-gravar, e
 *      `lerLivro` devolvia `[]` quando a leitura falhava. Com a lista vazia, o «gravar» escrevia UM
 *      registo por cima do livro de todas as escolas. Uma cota esgotada, um blip de borde, e o
 *      histórico de pagamentos desaparecia — sem erro nenhum a dizer isso.
 *
 *   B. O EXPURGO ALCANÇAVA O LIVRO. Ele é uma chave só (`financeiro/mensalidades`) com a lista de
 *      todas as escolas. Em 07/12 o expurgo da produção podou-a e levou as sete linhas pagas da
 *      `breu`. O KV não guarda versões: não havia de onde as tirar.
 *
 *   C. A MIGRAÇÃO NÃO LEVAVA OS PAGAMENTOS. O `experimentos/clonar-escola.js` copia
 *      `bastidores/<escola>/` e `cadastros/<escola>` — e o livro é global, portanto ficava para trás.
 *
 * O QUE MUDOU: a cópia append-only por pagamento (`financeiro/pagamentos/<escola>/<mês>`), a recusa
 * a gravar sobre um livro que não se leu, e a ferramenta de reconstituição. As secções medem as três,
 * e a última mede o sentido que impede a ferramenta de repetir o estrago.
 *
 *   node experimentos/provar-o-livro-nao-se-perde.js
 */

const path = require('path');
const RAIZ = path.join(__dirname, '..');
const mensalidades = require(path.join(RAIZ, 'motor/nucleo/mensalidades.js'));
const { prefixosDaEscola } = require(path.join(RAIZ, 'motor/servidor/expurgar-escola.js'));
const reconstituir = require(path.join(RAIZ, 'tools/reconstituir-o-livro.js'));

let ok = 0;
let ko = 0;
function provar(afirmacao, verdadeiro, detalhe) {
  if (verdadeiro) { ok += 1; console.log('  ok    ' + afirmacao); return; }
  ko += 1;
  console.log('  FALHA ' + afirmacao + (detalhe === undefined ? ''
    : '  → ' + JSON.stringify(detalhe).slice(0, 240)));
}

/** Um KV de bolso que pode ser mandado FALHAR — é o que a secção A precisa de medir. */
function kvDeBolso(inicial) {
  const dados = new Map(Object.entries(inicial || {}));
  return {
    dados,
    falharLeitura: null,
    falharEscrita: null,
    async get(k) {
      if (this.falharLeitura) throw new Error(this.falharLeitura);
      return dados.has(k) ? dados.get(k) : null;
    },
    async put(k, v) {
      if (this.falharEscrita) throw new Error(this.falharEscrita);
      dados.set(k, v);
    },
  };
}

const LIVRO = 'financeiro/mensalidades';
/* As sete linhas que a `breu` tinha, como o REGISTO as documenta: 2026-11 a 2027-05, contrato
 * antigo, R$ 239,90 (a mensalidade daquele contrato). Não são inventadas: estão no registo de 23/11
 * e de 01/12, e é essa a razão de elas servirem de fixture. */
const SETE_DA_BREU = ['2026-11', '2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05']
  .map((mes) => ({
    escola: 'breu', mes, relacao: '2026-11-27T09:00:00.000Z', status: 'pago',
    valorCentavos: 23990, recebidoCentavos: 23990, devidoCentavos: 23990, faltaCentavos: 0,
    plano: 'basico', planoNome: 'Básico', em: '2026-11-28T12:00:00.000Z', por: 'pix',
    pagamentos: [{ em: '2026-11-28T12:00:00.000Z', valorCentavos: 23990, por: 'pix' }],
  }));

async function principal() {
console.log('A. uma leitura que falha NÃO grava — o livro não pode ser apagado por um blip');
{
  const kv = kvDeBolso({ [LIVRO]: JSON.stringify({ lista: SETE_DA_BREU, atualizadoEm: '2026-12-01' }) });
  const antes = kv.dados.get(LIVRO);
  kv.falharLeitura = 'cota diária do kv.list esgotada';
  const r = await mensalidades.registarPagamento(kv, {
    escola: 'breu', mes: '2026-12', valorCentavos: 6990, recebidoCentavos: 6990,
    devidoCentavos: 6990, plano: 'basico', planoNome: 'Básico', relacao: '2026-11-27T10:03:29.634Z',
  });
  provar('A1. o pagamento é RECUSADO quando o livro não se lê', r.ok === false, r);
  provar('A2. e a recusa diz que foi a leitura, não o valor', /não li o livro/.test(String(r.erro)), r.erro);
  provar('A3. o livro ficou BYTE A BYTE como estava (nenhum registo perdido)',
    kv.dados.get(LIVRO) === antes);
  const lido = JSON.parse(kv.dados.get(LIVRO));
  provar('A4. as sete linhas continuam lá', lido.lista.length === 7, lido.lista.length);
}

console.log('\nB. um pagamento deixa cópia própria, e ela vive FORA dos prefixos do expurgo');
{
  const kv = kvDeBolso();
  const r = await mensalidades.registarPagamento(kv, {
    escola: 'breu', mes: '2026-12', valorCentavos: 6990, recebidoCentavos: 6990,
    devidoCentavos: 6990, plano: 'basico', planoNome: 'Básico', relacao: '2026-11-27T10:03:29.634Z',
  });
  provar('B1. o pagamento grava', r.ok === true, r);
  const chave = mensalidades.chaveDaCopiaDoPagamento('breu', '2026-12');
  provar('B2. e deixa uma cópia em `financeiro/pagamentos/<escola>/<mês>`',
    kv.dados.has(chave), [...kv.dados.keys()]);
  const copia = JSON.parse(kv.dados.get(chave));
  provar('B3. com o registo inteiro (valor, data e quem registou)',
    copia.registos.length === 1 && copia.registos[0].recebidoCentavos === 6990
      && Boolean(copia.registos[0].em), copia.registos[0]);
  /* A ISOLAÇÃO É A RAZÃO DE A CÓPIA EXISTIR: o expurgo apaga por prefixo, e a cópia não está em
   * nenhum deles. Sem esta asserção, uma cópia dentro de `bastidores/<escola>/` teria o mesmo destino
   * do dado que ela existe para preservar. */
  const prefixos = prefixosDaEscola('breu');
  provar('B4. a cópia NÃO está em nenhum prefixo de expurgo da escola',
    prefixos.every((p) => !chave.startsWith(p)), { prefixos, chave });
}

console.log('\nC. a cópia sobrevive ao estrago, e a reconstituição repõe o livro');
{
  /* O CENÁRIO REAL: o livro foi podado (ou esvaziado por um put errado) e as cópias ficaram. */
  const kv = kvDeBolso();
  for (const linha of SETE_DA_BREU) await mensalidades.copiarPagamento(kv, linha);
  await kv.put(LIVRO, JSON.stringify({ lista: [], atualizadoEm: '2026-12-01T20:37:48.193Z' }));
  provar('C1. o livro está vazio — é o estado em que a produção ficou a 07/12',
    JSON.parse(kv.dados.get(LIVRO)).lista.length === 0);
  const copias = [];
  for (const [k, v] of kv.dados) {
    if (!k.startsWith(reconstituir.PREFIXO_DAS_COPIAS)) continue;
    copias.push(...JSON.parse(v).registos);
  }
  provar('C2. as cópias guardam as sete linhas', copias.length === 7, copias.length);
  const j = reconstituir.juntar({ livro: [], copias });
  provar('C3. a reconstituição repõe as sete', j.nova.length === 7, j.nova.length);
  provar('C4. e nenhuma delas é um mês inventado',
    j.nova.every((r) => SETE_DA_BREU.some((s) => s.mes === r.mes && s.recebidoCentavos === r.recebidoCentavos)));
}

console.log('\nD. a reconstituição NÃO apaga o que só está no livro (o sentido que evita repetir o estrago)');
{
  /* Uma linha gravada antes de as cópias existirem: está no livro e não tem cópia. Se a ferramenta a
   * apagasse por «não ter cópia», estaria a tratar a ausência de prova como prova de ausência — o
   * mesmo erro de forma que a 07/12 apagou sete linhas pagas. */
  const soNoLivro = {
    escola: 'calango', mes: '2026-10', relacao: null, status: 'pago',
    valorCentavos: 6990, recebidoCentavos: 6990, em: '2026-10-15T10:00:00.000Z',
  };
  const j = reconstituir.juntar({ livro: [soNoLivro], copias: SETE_DA_BREU });
  provar('D1. a linha sem cópia é nomeada como «a manter»', j.aManter.length === 1
    && j.aManter[0].escola === 'calango', j.aManter);
  provar('D2. e ela continua no livro depois da reconstituição',
    j.nova.some((r) => r.escola === 'calango' && r.mes === '2026-10'), j.nova.map((r) => r.escola));
  provar('D3. o livro reconstituído tem as oito (sete da cópia + a que só estava no livro)',
    j.nova.length === 8, j.nova.length);
  /* E A ORDEM É A DO LIVRO, senão o `sort` de `registarPagamento` e o da ferramenta divergiriam e a
   * próxima escrita reordenaria tudo. */
  const chaves = j.nova.map((r) => r.escola + '|' + r.mes);
  provar('D4. e a ordem é a do livro (escola, depois mês)',
    chaves.join() === chaves.slice().sort().join(), chaves);
}

console.log('\nE-bis. O LIVRO NÃO ENCOLHE — a trava aritmética, e é ela que teria travado o meu guião');
{
  const kv = kvDeBolso({ [LIVRO]: JSON.stringify({ lista: SETE_DA_BREU, atualizadoEm: '2026-12-01' }) });
  /* O DEFEITO, na forma exacta em que aconteceu: um guião que poda a lista e grava o resto. Não há
   * `delete` nenhum, e por isso nenhum guarda estático o apanhou. */
  const podada = SETE_DA_BREU.filter((l) => l.escola !== 'breu');
  const r = await mensalidades.gravarLivro(kv, podada, '2026-12-08T00:00:00.000Z');
  provar('E1. gravar um livro com MENOS linhas é RECUSADO', r.ok === false, r);
  provar('E2. e a recusa diz os dois números', /7/.test(String(r.erro)) && /0/.test(String(r.erro)), r.erro);
  provar('E3. o livro ficou intacto — as sete linhas continuam lá',
    JSON.parse(kv.dados.get(LIVRO)).lista.length === 7);
  /* O SENTIDO QUE NÃO PODE SER BLOQUEADO: acrescentar. Senão a trava matava o produto. */
  const mais = await mensalidades.gravarLivro(kv, SETE_DA_BREU.concat([{
    escola: 'calango', mes: '2026-10', status: 'pago', valorCentavos: 6990, recebidoCentavos: 6990,
    em: '2026-10-15T10:00:00.000Z',
  }]), '2026-12-08T00:00:00.000Z');
  provar('E4. acrescentar PASSA (a trava não pode matar o produto)', mais.ok === true, mais);
  provar('E5. e o livro ficou com oito', JSON.parse(kv.dados.get(LIVRO)).lista.length === 8);
  /* E A SUBSTITUIÇÃO DA MESMA LINHA — o gesto normal de corrigir um mês — não encurta. */
  const igual = await mensalidades.gravarLivro(kv, JSON.parse(kv.dados.get(LIVRO)).lista,
    '2026-12-08T00:00:00.000Z');
  provar('E6. regravar o mesmo número de linhas PASSA (corrigir um mês é legítimo)', igual.ok === true, igual);
  /* E SEM LEITURA NÃO SE GRAVA: a trava depende de saber o que lá está. */
  const cego = kvDeBolso({ [LIVRO]: JSON.stringify({ lista: SETE_DA_BREU }) });
  cego.falharLeitura = 'cota esgotada';
  const r2 = await mensalidades.gravarLivro(cego, [], '2026-12-08T00:00:00.000Z');
  provar('E7. e sem conseguir ler o livro, nada se grava', r2.ok === false && /não li o livro/.test(String(r2.erro)), r2);
}

console.log('\nE. a cópia não duplica: o mesmo mês da mesma relação substitui, de outra acrescenta');
{
  const kv = kvDeBolso();
  const base = { escola: 'breu', mes: '2026-12', valorCentavos: 6990, devidoCentavos: 6990,
    plano: 'basico', relacao: '2026-11-27T10:03:29.634Z' };
  await mensalidades.registarPagamento(kv, Object.assign({}, base, { recebidoCentavos: 3000 }));
  await mensalidades.registarPagamento(kv, Object.assign({}, base, { recebidoCentavos: 3990 }));
  const copia = JSON.parse(kv.dados.get(mensalidades.chaveDaCopiaDoPagamento('breu', '2026-12')));
  provar('E1. dois pagamentos do mesmo mês e da mesma relação = UMA cópia, com o acumulado',
    copia.registos.length === 1 && copia.registos[0].recebidoCentavos === 6990,
    copia.registos.map((r) => r.recebidoCentavos));
  /* Duas relações no mesmo mês: é o caso da `breu` recriada, e as duas cópias têm de coexistir —
   * senão o contrato novo apagava o pagamento do contrato antigo, que é o defeito de 01/12 outra vez. */
  await mensalidades.registarPagamento(kv, Object.assign({}, base, {
    relacao: '2026-12-01T10:00:00.000Z', recebidoCentavos: 6990,
  }));
  const duas = JSON.parse(kv.dados.get(mensalidades.chaveDaCopiaDoPagamento('breu', '2026-12')));
  provar('E2. duas relações no mesmo mês = duas cópias (o contrato novo não apaga o antigo)',
    duas.registos.length === 2, duas.registos.map((r) => r.relacao));
}

/* ── F ── a terceira camada: o GUARDA ESTÁTICO, e a sua única excepção ─────────────────────────
 *
 * A trava aritmética vive no motor e guarda o ACTO. Esta secção guarda o CÓDIGO: a regra (D) do
 * `tools/check-sem-destruicao.js` recusa um `DELETE` à chave do livro.
 *
 * PORQUE É QUE ISTO TEM DE SER PROVADO, e não só escrito. Em 08/12 abriu-se uma excepção nomeada —
 * o instrumento que nasce a produção vazia, numa casa sem cliente e com um pagamento de ensaio.
 * Uma excepção é um buraco no guarda, e um buraco que ninguém mede é um buraco que cresce. As três
 * asserções abaixo são as três perguntas: a lista tem UM nome? um ficheiro fora dela é RECUSADO? a
 * excepção é DITA na saída?
 *
 * A cobaias escreve-se no sítio real (`experimentos/`), porque é o que o guarda percorre — e apaga-se
 * num `finally`: uma prova que, ao falhar, deixa o repositório a reprovar todos os commits é uma
 * prova que estraga a casa para provar que a porta fecha. */
console.log('\nF. o guarda estático do livro: uma excepção declarada, e ela é visível');
{
  const { execFileSync } = require('child_process');
  const fs = require('fs');
  const GUARDA = path.join(RAIZ, 'tools/check-sem-destruicao.js');
  const COBAIA = path.join(RAIZ, 'experimentos/cobaia-do-livro.js');

  const fonte = fs.readFileSync(GUARDA, 'utf8');
  const bloco = fonte.slice(fonte.indexOf('const LIVRO_DECLARADO'),
    fonte.indexOf(']);', fonte.indexOf('const LIVRO_DECLARADO')));
  const nomes = [...bloco.matchAll(/'([^']+\.js)'/g)].map((m) => m[1]);
  provar('F1. a lista de excepções ao livro tem exactamente um nome, e é o instrumento de limpeza',
    nomes.length === 1 && nomes[0] === 'experimentos/limpar-a-producao.js', nomes);
  provar('…e o motivo está escrito ao lado dele', /nasce a produção vazia/.test(bloco), null);

  /* A COBAIA: um ficheiro que faz o que a regra proíbe, e que NÃO está declarado.
   *
   * A CHAVE ESCREVE-SE EM DUAS METADES, e não é truque: este ficheiro NÃO apaga o livro — escreve
   * para um ficheiro temporário uma linha que o apagaria, para ver o guarda recusá-la. Se a
   * escrevesse inteira, o guarda — correctamente — reprovava ESTA prova, e a prova de uma trava
   * passaria a ser motivo para a desligar. A distinção é a mesma que o `IGNORADOS` faz para a prova
   * do repositório: o que se procura está lá PORQUE é isso que se testa. */
  const CHAVE = 'financeiro/' + 'mensalidades';
  let recusou = null;
  try {
    fs.writeFileSync(COBAIA, '// cobaia da prova F: apaga o livro sem estar declarada\n'
      + "module.exports = (kv) => kv.delete('" + CHAVE + "');\n");
    try {
      execFileSync(process.execPath, [GUARDA], { cwd: RAIZ, encoding: 'utf8', stdio: 'pipe' });
      recusou = { recusou: false, saida: '' };
    } catch (e) {
      recusou = { recusou: true, saida: String(e.stdout || '') + String(e.stderr || '') };
    }
  } finally {
    try { fs.unlinkSync(COBAIA); } catch (erro) { /* já não estava lá */ }
  }
  provar('F2. um ficheiro FORA da lista que apague o livro é RECUSADO (o guarda foi visto a recusar)',
    recusou && recusou.recusou === true, recusou && recusou.saida.slice(0, 200));
  provar('…e a recusa nomeia o ficheiro e a chave',
    Boolean(recusou && /cobaia-do-livro\.js/.test(recusou.saida)
      && /financeiro\/mensalidades/.test(recusou.saida)), null);

  /* E, limpa a cobaia, o guarda passa — e DIZ a excepção em vez de a esconder. */
  const limpo = (() => {
    try {
      return { ok: true, saida: execFileSync(process.execPath, [GUARDA], { cwd: RAIZ, encoding: 'utf8', stdio: 'pipe' }) };
    } catch (e) { return { ok: false, saida: String(e.stdout || '') }; }
  })();
  provar('F3. sem a cobaia, o guarda passa', limpo.ok, limpo.saida.slice(0, 200));
  provar('…e a excepção é DITA na saída, com o ficheiro e o motivo (uma excepção silenciosa não se audita)',
    /livro DECLARADO em experimentos\/limpar-a-producao\.js/.test(limpo.saida), null);
}

console.log('\n' + (ko ? 'FALHOU — ' + ko + ' de ' + (ok + ko) + ' asserção(ões).'
  : 'TUDO CERTO — ' + ok + ' asserções: o livro não é apagado por uma leitura falhada, NÃO ENCOLHE '
    + 'por um put (a trava aritmética), cada pagamento tem cópia fora dos prefixos do expurgo, a '
    + 'reconstituição repõe o que o livro perdeu, nunca apaga o que só o livro tem — e o guarda '
    + 'estático recusa quem o apague sem estar declarado.'));
process.exit(ko ? 1 : 0);
}

principal().catch((erro) => {
  console.error('EXPLODIU: ' + ((erro && erro.stack) || erro));
  process.exit(1);
});

'use strict';

/**
 * provar-a-preselecao-do-modal.js — o modal nasce com o que o plano já decidiu (03/12/2026).
 *
 * Palavras dela: «Isso já está definido previamente […] mas deve vir já pré-selecionado de acordo
 * com essa tabela aqui, quando o professor carrega o modal, entendeu? Já que ele já definiu aqui
 * no plano de aula dele.»
 *
 * O QUE ESTAVA ERRADO. A caixa dos exercícios nascia toda desmarcada, e a professora reescolhia a
 * cada aula. Foi assim que a sequência da aula 3 ficou com um «Plié» que a tabela de parâmetros do
 * objetivo 3 **não** marca — e a técnica da aula 3 no formulário passou a ser a de outro objetivo.
 *
 * HÁ DUAS TABELAS, E A DO PLANO MANDA. `aula-1-parametro` é o bloco 9 do plano (uma linha por
 * objetivo); `aula-N-parametro` é o que o próprio diálogo gravou ao criar cada aula. Ler a segunda
 * primeiro faria o modal repetir a última escolha em vez de mostrar o plano.
 *
 * E A LISTA NÃO CRESCE (03/12/2026). Houve um dia em que a tabela mandava observar exercícios que
 * o repertório da turma não tem — «Rond de jambe» no objetivo 3, «Port de bras» no objetivo 2 —, e
 * a lista oferecida era a união dos dois. Palavras dela: «Veja que não está selecionado Port de
 * bras e Rond de jambe para essa turma. O professor não fez essa seleção.» Medido: os dois não
 * estavam em sequência nenhuma nem no repertório, e eram resíduo da tabela do bloco 9 — a união
 * punha no modal um exercício que a turma não trabalha. A lista passou a ser o repertório, e só
 * ele; em 03/12/2026 os dois saíram também do envelope (ela: «Lixo, pode remover»), e as asserções
 * abaixo medem a ausência.
 */

const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const planoMod = require(path.join(RAIZ, 'motor/nucleo/derivar-plano-ciclo.js'));

let ok = 0; let falhas = 0;
const conferir = (rotulo, condicao, detalhe) => {
  if (condicao) { ok += 1; console.log('  ok    ' + rotulo); return; }
  falhas += 1;
  console.log('  FALHA ' + rotulo + (detalhe ? '  → ' + detalhe : ''));
};
const ler = (rel) => JSON.parse(fs.readFileSync(path.join(RAIZ, rel), 'utf8'));

const plano = ler('escola/breu/envelopes/plano-20261203-0944.json');
const dialogo = (envelope = plano) => planoMod.derivarPlano(envelope,
  { ciclo: '01', escola: 'Breu', professor: 'demi-plie' }).markdown;

/**
 * Os `dados` que o diálogo entrega ao script — lidos do HTML emitido, e não recalculados.
 *
 * O diálogo os põe num `<script type="application/json" id="dados-criar-aula">` e o script faz
 * `JSON.parse(fonte.textContent)`. Ler dali é medir o que a página recebe de facto: recalculá-los
 * aqui seria provar a minha própria conta.
 */
function dadosDoDialogo(markdown) {
  const m = /<script type="application\/json" id="dados-criar-aula">([\s\S]*?)<\/script>/.exec(markdown);
  if (!m) return null;
  try { return JSON.parse(m[1]); } catch (e) { return null; }
}

console.log('A. Os dados que o modal recebe');
{
  const dados = dadosDoDialogo(dialogo());
  conferir('o diálogo entrega um objeto `dados` ao script', !!dados);
  const p = (dados && dados.parametros) || {};
  conferir('a tabela do plano vem inteira, por objetivo',
    JSON.stringify(p['3']) === JSON.stringify(['Battement jeté', 'Battement tendu', 'Relevé']),
    JSON.stringify(p['3']));
  /* O RESÍDUO SAIU DO ENVELOPE (03/12/2026). «Port de bras» e «Rond de jambe» estavam na tabela
   * do bloco 9, em sequência nenhuma e no repertório nenhum — resíduo do ciclo anterior à
   * recriação da escola. Ela: «Lixo, pode remover.» A asserção mede a ausência, e não a presença
   * que media antes: uma prova que exigisse o resíduo impediria a limpeza que ela pediu. */
  conferir('…e a tabela já não guarda o resíduo que ela mandou remover',
    (p['2'] || []).indexOf('Port de bras') === -1
    && (p['3'] || []).indexOf('Rond de jambe') === -1,
    JSON.stringify(p['2']) + ' / ' + JSON.stringify(p['3']));
  /* A LISTA É A DA TURMA, E NÃO CRESCE COM A TABELA (03/12/2026): oferecer o que não está no
   * repertório punha no modal um exercício que a turma não trabalha. */
  conferir('a lista oferecida é o repertório da turma, e só ele',
    JSON.stringify(dados.repertorio) === JSON.stringify(['Battement jeté', 'Battement tendu', 'Plié', 'Relevé']),
    JSON.stringify(dados.repertorio));
  conferir('…e um exercício marcado na tabela mas fora do repertório NÃO é oferecido',
    (dados.repertorio || []).indexOf('Port de bras') === -1
    && (dados.repertorio || []).indexOf('Rond de jambe') === -1);
}

console.log('B. A tabela do plano vence a cópia que o diálogo gravou');
{
  /* O CASO REAL: a aula 3 foi criada com `Plié`, e o diálogo gravou `aula-3-parametro` com esse
   * único exercício — mas a tabela do plano (bloco 9) marca três para o objetivo 3. O modal de
   * uma aula NOVA tem de mostrar os três, e não o resíduo da última criação. */
  const comResiduo = JSON.parse(JSON.stringify(plano));
  comResiduo.respostas['aula-3-parametro'] = {
    valor: [{ marco: 3, marcados: ['Plié'] }], origem: 'perguntado', respondente: 'professor', nota: null,
  };
  const dados = dadosDoDialogo(dialogo(comResiduo));
  conferir('a cópia da aula 3 diz «Plié»', JSON.stringify(comResiduo.respostas['aula-3-parametro'].valor[0].marcados) === '["Plié"]');
  conferir('…e o modal continua a mostrar os três da tabela do plano',
    (dados.parametros['3'] || []).length === 3, JSON.stringify(dados.parametros['3']));

  /* A RESERVA: um objetivo que a tabela do plano não declara usa a linha que existir. */
  const semMarco4 = JSON.parse(JSON.stringify(plano));
  semMarco4.respostas['aula-4-parametro'] = {
    valor: [{ marco: 4, marcados: ['Plié'] }], origem: 'perguntado', respondente: 'professor', nota: null,
  };
  const d2 = dadosDoDialogo(dialogo(semMarco4));
  conferir('um objetivo que só a aula declara também vem pré-selecionado',
    JSON.stringify(d2.parametros['4']) === '["Plié"]', JSON.stringify(d2.parametros['4']));
}

console.log('C. O script marca as caixas');
{
  const md = dialogo();
  conferir('o `listar` recebe a lista dos já decididos',
    /function listar\(conjunto, valores, legenda, marcados\)/.test(md));
  conferir('…e marca a caixa de quem está nela',
    /if \(marcados && marcados\.indexOf\(valores\[i\]\) !== -1\) cx\.checked = true;/.test(md));
  conferir('a chamada passa os parâmetros daquela aula',
    /listar\(exercicios, dados\.repertorio, "Exercícios que trabalham este objetivo",\s*[\s\S]{0,60}\(dados\.parametros \|\| \{\}\)\[Number\(nn\)\] \|\| \[\]\)/
      .test(md));
  /* OS BLOCOS NÃO SE PRÉ-SELECIONAM: é onde a técnica acontece, e a aula pode trabalhar um bloco
   * com outro exercício. Pré-marcar blocos poria a sequência a dizer o que o plano não disse. */
  conferir('…e os blocos continuam a nascer desmarcados',
    /listar\(blocos, dados\.blocos, "Blocos onde ele é trabalhado"\);/.test(md));
}

console.log('');
console.log(falhas ? `FALHOU — ${ok} ok, ${falhas} falha(s).` : `TUDO CERTO — ${ok} asserções, 0 falha(s).`);
process.exit(falhas ? 1 : 0);

'use strict';

/**
 * pagina-do-professor.js — A PÁGINA DO PROFESSOR, em endereço próprio e atrás da senha dele
 * (11/12/2026, etapa 11 do `PLANO-DOS-RELATORIOS.md`).
 *
 * PORQUE EXISTE, e as palavras são dela (§4.1): hoje o professor tem cinco documentos para
 * descarregar, um por vez, e nenhum lugar onde os cinco estejam juntos. A página é esse lugar — e
 * ela não é um sexto documento: é a mesma leitura, com abas.
 *
 * AS CINCO ABAS SÃO AS DO PLANO, na ordem do trabalho, e os nomes são os que ela escolheu (os
 * substantivos, §9):
 *
 *   · **Planejamento** — o que me propus: o objetivo geral, os específicos, os marcos por aula, o
 *     volume por bloco e a régua da turma;
 *   · **Execução** — o plano × o que aconteceu, aula a aula: seguiu, em parte, não; o que ajustei; o
 *     que surpreendeu; e que blocos ficaram **sem observação**;
 *   · **Alunas** — quem está na turma, o percurso de cada uma, e os dois agrupamentos: onde a
 *     dificuldade se repete e onde o êxito se repete;
 *   · **Instrumento** — o que o PO alcançou: que colunas foram observáveis, quais ficaram sem marca
 *     nenhuma, e quantas vezes o professor disse «não observei»;
 *   · **Caderno** — o que eu pensei, por aula: o que aconteceu, o que decidi, o que me surpreendeu.
 *
 * O QUE A PÁGINA NÃO FAZ, e é a regra do P-06: não classifica a turma, não conclui aprendizagem e
 * não ordena alunas por nota. Ela mostra o que foi registado, conta o que se pode contar, e diz com
 * que régua se mediu.
 *
 * O QUE ELA NÃO INVENTA — e é a parte que custa:
 *
 *   · **«a pergunta que ficou» não tem campo no JSON.** O `tools/lib-vistas.js` imprime
 *     `[Preencher: …]` desde sempre. A aba diz isso em voz baixa, em vez de a inventar ou de a
 *     omitir em silêncio;
 *   · **a ordem da régua é a ordem declarada no plano** — `['Bom', 'Precisa melhorar', 'Recomeçar']`
 *     —, e é dela que sai «dificuldade» (o último) e «êxito» (o primeiro). Trocar a régua na escola
 *     troca os grupos; a página lê, não sabe de cor;
 *   · **«sem observação» é o vazio da célula**, que é «não observei» — e não «não aconteceu». A
 *     distinção é do P-11 e está escrita na página.
 *
 * A AUTENTICAÇÃO É A SENHA DELE (a mesma que lança), e é a rota que a confere: esta página nunca
 * recebe a senha, e nunca fala com o KV. Quem a chama já decidiu que a senha serviu.
 */

const { esc } = require('./estado-html.js');
const vistas = require('../../tools/lib-vistas.js');
const { dataBr } = vistas.helpers;

/* ═══ AS PEÇAS ═══════════════════════════════════════════════════════════════════════════════════
 *
 * A página é servida sozinha, e por isso declara o que usa em vez de referenciar a folha — o mesmo
 * regime da página da aluna e do `estado-html.js`. Os valores são os da folha (13–15px na `--ui`,
 * raio 2, filete na `--gold-borda`, `--burgundy` no título), e o `check-identidade` confere-os. */
const CSS_DA_PAGINA = [
  'main{max-width:52rem}',
  'h2{margin:1.4rem 0 .4rem;font-size:17px;color:var(--burgundy)}',
  'h3{margin:1rem 0 .3rem;font:600 15px/1.3 var(--ui);color:var(--burgundy)}',
  '.olho{margin:0;font:500 12px/1.4 var(--ui);letter-spacing:.09em;text-transform:uppercase;' +
    'color:var(--gold-texto)}',
  '.ficha{margin:.15rem 0;font:500 13px/1.5 var(--ui);color:var(--gold-texto)}',
  '.abas{display:flex;flex-wrap:wrap;gap:.3rem;margin:1.1rem 0 0;padding:0 0 .5rem;' +
    'border-bottom:1px solid var(--gold-borda)}',
  '.aba{font:500 13px/1.4 var(--ui);padding:7px 11px;border:1px solid transparent;' +
    'border-radius:var(--raio-2);background:none;color:var(--soft);cursor:pointer;margin:0}',
  '.aba[aria-selected="true"]{color:var(--burgundy);border-color:var(--gold-borda);' +
    'background:var(--creme-5);font-weight:600}',
  '.aba:focus-visible{outline:2px solid var(--burgundy);outline-offset:2px}',
  '[role="tabpanel"]{padding-top:1rem}',
  '[role="tabpanel"][hidden]{display:none}',
  '.aula{margin:0 0 1rem;padding:.7rem .9rem;border:1px solid var(--gold-borda);' +
    'border-radius:var(--raio-2);background:var(--branco)}',
  '.aula h3{margin:0 0 .35rem}',
  '.marca{font:500 14px/1.5 var(--ui)}',
  'ul{margin:.3rem 0;padding-left:1.1rem}',
  'li{margin:.2rem 0;font-size:15px}',
  '.vazio{margin:.4rem 0;font:500 14px/1.5 var(--ui);color:var(--gold-texto)}',
  '.nota{margin:.8rem 0 0;font:500 12px/1.5 var(--ui);color:var(--gold-texto)}',
  '.tabela{width:100%;border-collapse:collapse;margin:.4rem 0;font-size:14px}',
  '.tabela th,.tabela td{border-bottom:1px solid var(--gold-borda);padding:5px 8px;' +
    'text-align:left;vertical-align:top}',
  '.tabela th{font:600 13px/1.3 var(--ui);color:var(--gold-texto)}',
].join('');

const ABA = (id, rotulo, selecionada) => '<button class="aba" role="tab" type="button"'
  + ' id="aba-' + id + '" aria-controls="painel-' + id + '"'
  + ' aria-selected="' + (selecionada ? 'true' : 'false') + '">' + rotulo + '</button>';

const PAINEL = (id, visivel, corpo) => '<section role="tabpanel" id="painel-' + id + '"'
  + ' aria-labelledby="aba-' + id + '"' + (visivel ? '' : ' hidden') + '>' + corpo + '</section>';

const vazio = (frase) => '<p class="vazio">' + esc(frase) + '</p>';

/* ═══ O QUE SE LÊ DO DADO ═══════════════════════════════════════════════════════════════════════ */

/** As aulas de um ciclo, na ordem dele (01, 02, …), com o número e o objeto. */
function aulasDoCiclo(dados) {
  const aulas = (dados && dados.aulas) || {};
  return Object.keys(aulas).sort()
    .filter((k) => aulas[k] && typeof aulas[k] === 'object')
    .map((k) => ({ n: k, aula: aulas[k] }));
}

/** O nome de quem — apelido, e o id quando não há apelido. Nunca um nome completo: o registo não o
 * tem, e inventá-lo seria o pior favor que esta página faria a uma aluna. */
const quem = (dados, k) => String(((dados && dados.apelidos) || {})[k] || k || '').trim();

/** Todas as marcas de uma aula, por bloco e por pessoa — `{bloco, aluna, chave, marca}`.
 *
 * As chaves que NÃO são bloco (a data, a presença, o relatório) ficam de fora pela mesma lista da
 * página da aluna: o bloco é um objeto de objetos, e um campo escalar da aula não é observação de
 * ninguém. */
const CAMPOS_DA_AULA = new Set(['data', 'duracao_min', 'presentes', 'ausentes', 'relatorio',
  'config', 'ultimo_lancamento', 'condicoes_contorno', 'por_aluna', 'plano_seguido']);

function marcasDaAula(aula) {
  const saida = [];
  Object.keys(aula || {}).forEach((bloco) => {
    if (CAMPOS_DA_AULA.has(bloco)) return;
    const dentro = aula[bloco];
    if (!dentro || typeof dentro !== 'object' || Array.isArray(dentro)) return;
    Object.keys(dentro).forEach((aluna) => {
      const daPessoa = dentro[aluna];
      if (!daPessoa) return;
      if (Array.isArray(daPessoa)) {
        daPessoa.forEach((x) => {
          if (x && x.chave && x.marca) saida.push({ bloco, aluna, chave: x.chave, marca: x.marca });
        });
        return;
      }
      if (typeof daPessoa !== 'object') return;
      Object.keys(daPessoa).forEach((chave) => {
        const marca = daPessoa[chave];
        if (marca === undefined || marca === null || marca === '') return;
        saida.push({ bloco, aluna, chave, marca });
      });
    });
  });
  return saida;
}

/** A ordem da régua declarada no plano: `['Bom', 'Precisa melhorar', 'Recomeçar']` — do melhor para
 * o pior. É a convenção que o resto da casa usa (`nivel-1` = ok, `nivel-3` = falha), e a página
 * LÊ-A do plano em vez de a saber de cor: uma escola que renomeie os níveis continua a ler-se. */
function reguaDoPlano(plano) {
  const lista = (plano && plano.reguaDaRubrica) || [];
  return lista.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim());
}

/* ═══ A ABA «PLANEJAMENTO» ══════════════════════════════════════════════════════════════════════ */

function abaPlanejamento(ciclo) {
  const plano = ciclo.plano || {};
  const partes = [];

  const geral = String(plano.objetivoGeral || '').trim();
  partes.push(geral
    ? '<h2>O objetivo do ciclo</h2><p>' + esc(geral) + '</p>'
    : vazio('O objetivo geral deste ciclo não está no plano publicado.'));

  const especificos = (Array.isArray(plano.objetivosEspecificos) ? plano.objetivosEspecificos : [])
    .map((x) => String(x || '').trim()).filter(Boolean);
  if (especificos.length) {
    partes.push('<h2>O que se quer alcançar</h2><ul>'
      + especificos.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>');
  }

  const marcos = (Array.isArray(plano.marcosPorAula) ? plano.marcosPorAula : [])
    .filter((m) => m && (m.marco || m.n));
  if (marcos.length) {
    const linhas = marcos.map((m) => '<tr><td>' + esc(m.n || '') + '</td><td>'
      + esc(m.marco || '') + '</td></tr>').join('');
    partes.push('<h2>Os marcos, aula a aula</h2>'
      + '<table class="tabela"><thead><tr><th>Aula</th><th>O marco</th></tr></thead><tbody>'
      + linhas + '</tbody></table>');
  }

  const volume = (Array.isArray(plano.distribuicaoDeVolume) ? plano.distribuicaoDeVolume : [])
    .filter((v) => v && v.bloco);
  if (volume.length) {
    const linhas = volume.map((v) => '<tr><td>' + esc(v.bloco) + '</td><td>'
      + esc(v.proporcaoAlvo || '—') + '</td><td>' + esc(v.justificativa || '') + '</td></tr>').join('');
    partes.push('<h2>O volume por bloco</h2>'
      + '<table class="tabela"><thead><tr><th>Bloco</th><th>Proporção</th><th>Porquê</th></tr>'
      + '</thead><tbody>' + linhas + '</tbody></table>');
  }

  const regua = reguaDoPlano(plano);
  partes.push(regua.length
    ? '<h2>A régua desta turma</h2><p class="marca">' + esc(regua.join(' · ')) + '</p>'
      + '<p class="nota">É esta a escala com que o lançamento marca cada aluna. A régua é do plano, '
      + 'e a página lê-a de lá — não tem uma de reserva.</p>'
    : vazio('O plano deste ciclo não declara a régua da turma.'));

  return partes.join('');
}

/* ═══ A ABA «EXECUÇÃO» ═════════════════════════════════════════════════════════════════════════ */

/** OS BLOCOS QUE FICARAM SEM OBSERVAÇÃO NUMA AULA. Não é «não aconteceu»: é a célula vazia, e a
 * diferença é do P-11. Um bloco declarado na captura e sem marca nenhuma de ninguém é o que se diz. */
function blocosSemObservacao(aula, captura) {
  const blocos = vistas.helpers.blocosDaCaptura(captura, aula) || [];
  const comMarca = new Set(marcasDaAula(aula).map((m) => m.bloco));
  return blocos.map((b) => b.chave).filter((chave) => chave && !comMarca.has(chave));
}

function abaExecucao(ciclo) {
  const lista = aulasDoCiclo(ciclo.dados);
  if (!lista.length) return vazio('Este ciclo ainda não tem aula lançada.');
  const partes = [];
  lista.forEach(({ n, aula }) => {
    const cc = aula.condicoes_contorno || {};
    const participaram = Array.isArray(aula.presentes) ? aula.presentes.length : 0;
    const ausentes = (Array.isArray(aula.ausentes) ? aula.ausentes : []).map((k) => quem(ciclo.dados, k));
    const semObservacao = blocosSemObservacao(aula, ciclo.capturas && ciclo.capturas[n]);
    const porAluna = aula.por_aluna || {};

    /* AS TRÊS NOTAS — o valor da turma, e nunca um rol de nomes: é a decisão de 11/12/2026, e a
     * mesma regra da listagem do lançamento. Aqui ela vale por maioria de razão: esta página é a do
     * professor, e o detalhe por aluna está na aba «Alunas». */
    const notas = [];
    [['Ânimo', 'animo'], ['Interesse', 'interesse'], ['Harmonia', 'harmonia']].forEach(([rot, campo]) => {
      const vals = Object.keys(porAluna).sort()
        .map((k) => (porAluna[k] || {})[campo])
        .filter((x) => x !== null && x !== undefined && x !== '')
        .map(String);
      if (!vals.length) return;
      const unicos = [...new Set(vals)];
      if (unicos.length === 1) { notas.push(rot + ' ' + unicos[0]); return; }
      const nums = unicos.map(Number);
      const ordem = nums.every((x) => Number.isFinite(x))
        ? unicos.slice().sort((a, b) => Number(a) - Number(b)) : unicos.slice().sort();
      notas.push(rot + ' ' + ordem[0] + '–' + ordem[ordem.length - 1]);
    });

    const surpresas = Object.keys(porAluna).sort().map((k) => {
      const d = porAluna[k] || {};
      if (d.surpreendeu !== 'sim') return null;
      const texto = String(d.surpreendeu_texto || '').trim();
      return '<li><strong>O que surpreendeu</strong> (' + esc(quem(ciclo.dados, k)) + '): '
        + esc(texto || 'marcou «sim» e não escreveu o quê') + '</li>';
    }).filter(Boolean);

    partes.push('<div class="aula">'
      + '<h3>Aula ' + esc(n) + ' — ' + esc(dataBr(aula.data) || 'sem data') + '</h3>'
      + '<p class="ficha">Duração executada: ' + esc(String(aula.duracao_min || '—')) + ' min · '
      + 'Plano seguido: ' + esc(cc.plano_seguido || '—') + ' · '
      + 'Alunos que participaram: ' + participaram
      + (ausentes.length ? ' · Ausentes: ' + esc(ausentes.join(', ')) : '') + '</p>'
      + (notas.length ? '<p class="ficha">' + esc(notas.join(' · ')) + '</p>' : '')
      + (cc.mudou
        ? '<p><strong>O que mudou em relação ao plano:</strong> ' + esc(cc.mudou) + '</p>'
        : (cc.plano_seguido === 'sim'
          ? '<p class="ficha">O que mudou em relação ao plano: nada — o plano foi seguido.</p>' : ''))
      + (surpresas.length ? '<ul>' + surpresas.join('') + '</ul>' : '')
      + (semObservacao.length
        ? '<p class="nota">Sem observação nesta aula: <b>' + esc(semObservacao.join(' · '))
          + '</b>. «Sem observação» é a célula vazia — não quer dizer que não aconteceu.</p>'
        : '')
      + '</div>');
  });
  return partes.join('');
}

/* ═══ A ABA «ALUNAS» ════════════════════════════════════════════════════════════════════════════ */

function abaAlunas(ciclo, regua) {
  const lista = aulasDoCiclo(ciclo.dados);
  if (!lista.length) return vazio('Este ciclo ainda não tem aula lançada.');

  const elenco = (Array.isArray(ciclo.dados.elenco) ? ciclo.dados.elenco : []).map(String);
  const viram = new Set();
  lista.forEach(({ aula }) => {
    (Array.isArray(aula.presentes) ? aula.presentes : []).forEach((k) => viram.add(String(k)));
  });
  const turma = [...new Set(elenco.concat([...viram]))];
  if (!turma.length) return vazio('O ciclo não declara elenco nem tem presença registada.');

  /* O PERCURSO DE CADA UMA: em quantas aulas esteve, quantas marcas se lhe fizeram, e quais. */
  const porAluna = new Map(turma.map((k) => [k, { aulas: 0, marcas: 0, porChave: new Map() }]));
  lista.forEach(({ n, aula }) => {
    const presentes = new Set((Array.isArray(aula.presentes) ? aula.presentes : []).map(String));
    turma.forEach((k) => { if (presentes.has(k) && porAluna.has(k)) porAluna.get(k).aulas += 1; });
    marcasDaAula(aula).forEach((m) => {
      const alvo = porAluna.get(String(m.aluna));
      if (!alvo) return;
      alvo.marcas += 1;
      const id = m.bloco + '\u0000' + m.chave;
      if (!alvo.porChave.has(id)) alvo.porChave.set(id, { bloco: m.bloco, chave: m.chave, marcas: [] });
      alvo.porChave.get(id).marcas.push({ n, marca: m.marca });
    });
  });

  const linhas = turma.map((k) => {
    const d = porAluna.get(k);
    return '<tr><td>' + esc(quem(ciclo.dados, k)) + '</td><td>' + d.aulas + ' de ' + lista.length
      + '</td><td>' + d.marcas + '</td></tr>';
  }).join('');

  const partes = ['<h2>Quem está na turma</h2>'
    + '<table class="tabela"><thead><tr><th>Aluna</th><th>Aulas em que esteve</th>'
    + '<th>Marcas registadas</th></tr></thead><tbody>' + linhas + '</tbody></table>'];

  /* OS DOIS AGRUPAMENTOS. A régua vem ordenada do melhor para o pior, e é ela que decide o que é
   * êxito (o primeiro nível) e o que é dificuldade (o último). Sem régua declarada, a secção não
   * existe — não se adivinha qual das palavras é a boa. */
  if (regua.length >= 2) {
    const bom = regua[0];
    const dificil = regua[regua.length - 1];
    const repete = (valor) => {
      const achados = [];
      porAluna.forEach((d, k) => {
        d.porChave.forEach((x) => {
          const iguais = x.marcas.filter((m) => String(m.marca) === String(valor));
          if (iguais.length < 2) return;
          achados.push({ aluna: quem(ciclo.dados, k), bloco: x.bloco, chave: x.chave,
            aulas: iguais.map((m) => m.n) });
        });
      });
      return achados;
    };
    const listaDe = (achados, titulo, frase) => {
      if (!achados.length) {
        return '<p class="vazio">' + esc(frase) + '</p>';
      }
      const itens = achados.map((a) => '<li><strong>' + esc(a.aluna) + '</strong> — '
        + esc(vistas.helpers.rotuloDoCampo(a.chave)) + ' (' + esc(a.bloco) + '): '
        + esc(titulo) + ' nas aulas ' + esc(a.aulas.join(', ')) + '</li>').join('');
      return '<ul>' + itens + '</ul>';
    };
    partes.push('<h2>Onde a dificuldade se repete</h2>'
      + listaDe(repete(dificil), dificil,
        'Nenhuma aluna repete «' + dificil + '» no mesmo aspecto em duas aulas.'));
    partes.push('<h2>Onde o êxito se repete</h2>'
      + listaDe(repete(bom), bom,
        'Nenhuma aluna repete «' + bom + '» no mesmo aspecto em duas aulas.'));
    partes.push('<p class="nota">«Repete» quer dizer o MESMO aspecto com a MESMA marca em duas ou '
      + 'mais aulas. A régua e a ordem dela são as do plano: <b>' + esc(regua.join(' · ')) + '</b>. '
      + 'Esta página conta o que foi registado; não conclui quem aprendeu.</p>');
  } else {
    partes.push(vazio('O plano não declara a régua da turma — sem ela, a página não sabe qual é a '
      + 'palavra do êxito nem a da dificuldade, e não agrupa.'));
  }
  return partes.join('');
}

/* ═══ A ABA «INSTRUMENTO» ═══════════════════════════════════════════════════════════════════════ */

function abaInstrumento(ciclo) {
  const lista = aulasDoCiclo(ciclo.dados);
  if (!lista.length) return vazio('Este ciclo ainda não tem aula lançada.');

  /* AS COLUNAS QUE O CICLO DECLARA — lidas da captura de cada aula, e não do dado: uma coluna que
   * ninguém marcou não existe no dado, e é exactamente essa que interessa medir. */
  const declaradas = new Map();          // chave → { bloco, rotulo }
  const marcas = new Map();              // chave → número de marcas
  let aulasComCaptura = 0;
  lista.forEach(({ n, aula }) => {
    const captura = ciclo.capturas && ciclo.capturas[n];
    if (!captura) return;
    aulasComCaptura += 1;
    (vistas.helpers.blocosDaCaptura(captura, aula) || []).forEach((b) => {
      ((b && b.colunas) || []).forEach((c) => {
        if (!c || !c.chave) return;
        const id = b.chave + '\u0000' + c.chave;
        if (!declaradas.has(id)) {
          declaradas.set(id, { bloco: b.chave, rotulo: c.rotulo || vistas.helpers.rotuloDoCampo(c.chave) });
        }
      });
    });
    marcasDaAula(aula).forEach((m) => {
      // a marca casa pela chave exata ou pelo exercício — a mesma regra do relatório (§2.1)
      const exata = m.bloco + '\u0000' + m.chave;
      if (declaradas.has(exata)) { marcas.set(exata, (marcas.get(exata) || 0) + 1); return; }
      let casou = null;
      declaradas.forEach((v, id) => {
        if (v.bloco !== m.bloco) return;
        const chaveDaColuna = id.split('\u0000')[1];
        if (chaveDaColuna.indexOf(m.chave + '_') === 0 && (!casou || chaveDaColuna.length < casou.length)) {
          casou = id;
        }
      });
      if (casou) marcas.set(casou, (marcas.get(casou) || 0) + 1);
    });
  });

  if (!aulasComCaptura) {
    return vazio('Este ciclo não tem a folha de captura no pacote — a página não sabe que colunas o '
      + 'instrumento declara, e não as inventa.');
  }

  const linhas = [...declaradas.entries()].map(([id, d]) => {
    const quantas = marcas.get(id) || 0;
    return { bloco: d.bloco, rotulo: d.rotulo, quantas };
  }).sort((a, b) => (a.bloco + a.rotulo).localeCompare(b.bloco + b.rotulo));

  const usadas = linhas.filter((l) => l.quantas > 0);
  const nunca = linhas.filter((l) => l.quantas === 0);

  const tabela = (conjunto, tituloVazio) => {
    if (!conjunto.length) return '<p class="vazio">' + esc(tituloVazio) + '</p>';
    const corpo = conjunto.map((l) => '<tr><td>' + esc(l.bloco) + '</td><td>' + esc(l.rotulo)
      + '</td><td>' + l.quantas + '</td></tr>').join('');
    return '<table class="tabela"><thead><tr><th>Bloco</th><th>Coluna</th><th>Marcas</th></tr>'
      + '</thead><tbody>' + corpo + '</tbody></table>';
  };

  return '<h2>O que o instrumento alcançou</h2>'
    + '<p class="ficha">' + declaradas.size + ' coluna(s) declaradas na folha de captura deste ciclo, '
    + 'contadas em ' + aulasComCaptura + ' aula(s) com folha.</p>'
    + '<h3>Colunas com marca</h3>' + tabela(usadas, 'Nenhuma coluna recebeu marca neste ciclo.')
    + '<h3>Colunas que nunca foram marcadas</h3>'
    + tabela(nunca, 'Todas as colunas declaradas receberam pelo menos uma marca.')
    + '<p class="nota">Esta é a régua a afinar: uma coluna que nunca recebe marca não está a medir '
    + 'nada. A lista é do que a folha declara e do que o registo tem — e «nunca marcada» não é o '
    + 'mesmo que «não observada»: a célula em branco é o «não vi», que o registo não distingue de '
    + '«não preenchi».</p>';
}

/* ═══ A ABA «CADERNO» ═══════════════════════════════════════════════════════════════════════════ */

function abaCaderno(ciclo) {
  const lista = aulasDoCiclo(ciclo.dados);
  if (!lista.length) return vazio('Este ciclo ainda não tem aula lançada.');
  const partes = [];
  lista.forEach(({ n, aula }) => {
    const cc = aula.condicoes_contorno || {};
    const rel = aula.relatorio || {};
    const aconteceu = String(rel.texto || '').trim();
    const decidi = String(cc.mudou || rel.ajustes || '').trim();
    const porAluna = aula.por_aluna || {};
    const surpresas = Object.keys(porAluna).sort().map((k) => {
      const d = porAluna[k] || {};
      const texto = String(d.surpreendeu_texto || '').trim();
      if (d.surpreendeu !== 'sim' && !texto) return null;
      return '<li>' + esc(quem(ciclo.dados, k)) + ': ' + esc(texto
        || 'marcou «sim» e não escreveu o quê') + '</li>';
    }).filter(Boolean);
    // A prosa antiga da surpresa (`relatorio.surpresas`) continua a ler-se — é registo.
    const surpresaAntiga = String(rel.surpresas || '').trim();
    if (!surpresas.length && surpresaAntiga && surpresaAntiga !== 'sim' && surpresaAntiga !== 'nao') {
      surpresas.push('<li>' + esc(surpresaAntiga) + '</li>');
    }

    const temAlgo = aconteceu || decidi || surpresas.length;
    partes.push('<div class="aula">'
      + '<h3>Aula ' + esc(n) + ' — ' + esc(dataBr(aula.data) || 'sem data') + '</h3>'
      + (temAlgo
        ? (aconteceu ? '<p><strong>O que aconteceu:</strong> ' + esc(aconteceu) + '</p>' : '')
          + (decidi ? '<p><strong>O que decidi:</strong> ' + esc(decidi) + '</p>' : '')
          + (surpresas.length ? '<p><strong>O que me surpreendeu:</strong></p><ul>'
            + surpresas.join('') + '</ul>' : '')
        : '<p class="vazio">Esta aula não tem anotação sua.</p>')
      + '</div>');
  });
  partes.push('<p class="nota">«A pergunta que ficou» não tem campo no registo — o lançamento não '
    + 'a pede, e esta página não a inventa. As três que existem são as que o formulário grava.</p>');
  return partes.join('');
}

/* ═══ A PÁGINA ══════════════════════════════════════════════════════════════════════════════════ */

/**
 * Monta o corpo da página. Recebe os ciclos já carregados (cada um com `meta`, `dados`, `po`,
 * `plano` e as `capturas` por aula), e não toca em rede nem em KV: quem a chama é que decide se a
 * senha serviu.
 *
 * SEM `<h1>`: a casca (`paginaEstado`) já escreve o título — o mesmo motivo da página da aluna.
 */
function paginaDoProfessor({ escola, escolaNome, professorNome, ciclos }) {
  const lista = (Array.isArray(ciclos) ? ciclos : []).filter((c) => c && c.dados);
  const cabecalho = [];
  if (escola) cabecalho.push(esc(escolaNome || escola));
  if (professorNome) cabecalho.push('professor ' + esc(professorNome));
  lista.forEach((c) => {
    const periodo = [c.meta && c.meta.inicio, c.meta && c.meta.fim]
      .filter(Boolean).map(dataBr).filter(Boolean).join(' a ');
    cabecalho.push('ciclo ' + esc((c.meta && c.meta.id) || '—') + (periodo ? ' · ' + esc(periodo) : ''));
  });

  if (!lista.length) {
    return {
      corpo: '<style>' + CSS_DA_PAGINA + '</style>'
        + '<header><p class="olho">Sistema Lastro</p></header>'
        + '<p class="vazio">Não há ciclo publicado para esta escola — não há o que abrir aqui. '
        + 'Quando o pacote for publicado, esta página passa a mostrar o ciclo inteiro.</p>',
    };
  }

  /* UMA PÁGINA PARA O CICLO PRIMEIRO, e o resto declarado. O professor desta escola pode ter dois
   * ciclos; a página mostra o primeiro com dado e DIZ quantos ficaram de fora. Empilhar dois ciclos
   * numa página é decisão dela (é a mesma falta declarada da página da aluna, §4.2). */
  const comAula = lista.filter((c) => aulasDoCiclo(c.dados).length > 0);
  const ciclo = (comAula.length ? comAula : lista)[0];
  const outros = lista.filter((c) => c !== ciclo);
  const regua = reguaDoPlano(ciclo.plano);

  const corpo = [
    '<header>',
    '<p class="olho">Sistema Lastro · área do professor</p>',
    cabecalho.length ? '<p class="ficha">' + cabecalho.join(' · ') + '</p>' : '',
    regua.length ? '<p class="ficha">A régua desta turma: <b>' + esc(regua.join(' · '))
      + '</b></p>' : '',
    '</header>',
    '<div class="abas" role="tablist">',
    ABA('planejamento', 'Planejamento', true),
    ABA('execucao', 'Execução', false),
    ABA('alunas', 'Alunas', false),
    ABA('instrumento', 'Instrumento', false),
    ABA('caderno', 'Caderno', false),
    '</div>',
    PAINEL('planejamento', true, abaPlanejamento(ciclo)),
    PAINEL('execucao', false, abaExecucao(ciclo)),
    PAINEL('alunas', false, abaAlunas(ciclo, regua)),
    PAINEL('instrumento', false, abaInstrumento(ciclo)),
    PAINEL('caderno', false, abaCaderno(ciclo)),
    outros.length
      ? '<p class="nota">Esta escola tem ' + (outros.length + 1) + ' ciclos, e esta página abre o '
        + 'ciclo ' + esc((ciclo.meta && ciclo.meta.id) || '—') + '. Os outros ('
        + esc(outros.map((c) => (c.meta && c.meta.id) || '—').join(', '))
        + ') ficam para uma segunda página — como empilhar dois ciclos é decisão da escola.</p>'
      : '',
    '<p class="nota">Esta página mostra o que foi registado, com a régua do plano. Não classifica a '
    + 'turma, não conclui aprendizagem e não ordena alunas — o juízo é de quem lê (P-06).</p>',
  ].join('');

  /* O SCRIPT DAS ABAS É O MESMO DA PÁGINA DA ALUNA, e pela mesma razão: sem ele, o primeiro painel
   * está à vista e os outros existem no HTML. Uma página que só funcionasse com JavaScript não
   * serviria o professor que abre isto num tablet da escola. */
  const script = '<script>(function(){'
    + 'var abas=[].slice.call(document.querySelectorAll(\'.aba\'));'
    + 'function abrir(id){abas.forEach(function(b){'
    + 'var dentro=b.getAttribute(\'aria-controls\')===\'painel-\'+id;'
    + 'b.setAttribute(\'aria-selected\',dentro?\'true\':\'false\');'
    + 'var p=document.getElementById(\'painel-\'+b.id.replace(/^aba-/,\'\'));'
    + 'if(p){if(dentro){p.removeAttribute(\'hidden\');}else{p.setAttribute(\'hidden\',\'\');}}'
    + '});}'
    + 'abas.forEach(function(b){b.addEventListener(\'click\',function(){'
    + 'abrir(b.id.replace(/^aba-/,\'\'));});});'
    + '})();</script>';

  return { corpo: '<style>' + CSS_DA_PAGINA + '</style>' + corpo + script };
}

/* ═══ A CARGA ═══════════════════════════════════════════════════════════════════════════════════ */

/**
 * Lê o pacote publicado: o índice, os `-dados.json` (cifrados, abertos com a chave do Worker), os PO,
 * os planos e as folhas de captura de cada aula. Nenhum dado vem do pedido.
 *
 * UMA FALHA NÃO DERRUBA A PÁGINA: o ciclo que não abrir é contado, e a página diz quantos são. Uma
 * lista vazia a passar por «esta escola não tem nada» é a mentira que este repositório já pagou caro.
 */
async function carregarDoProfessor({ env }) {
  const Cifra = require('../../tools/lib-cifra.js');
  const { prefixoDaArvore } = require('../nucleo/arvore-de-assets.js');
  const raiz = prefixoDaArvore(env);
  const senhaCripto = (env && env.SENHA_CRIPTO) || null;

  const ler = async (rel) => {
    if (!env || !env.ASSETS || typeof env.ASSETS.fetch !== 'function') return null;
    try {
      const r = await env.ASSETS.fetch(new URL(raiz + '/' + String(rel || '').replace(/^\/+/, ''),
        'https://assets.local'));
      return r && r.ok ? await r.text() : null;
    } catch (e) { return null; }
  };
  const lerJson = async (rel) => {
    const t = await ler(rel);
    if (!t) return null;
    try { return JSON.parse(t); } catch (e) { return null; }
  };

  const identidade = await lerJson('escola.json');
  const pastas = (identidade && Array.isArray(identidade.pastas)) ? identidade.pastas.filter(Boolean) : [];
  const pasta = pastas.length ? String(pastas[0]) : '';
  const base = pasta ? pasta + '/' : '';

  const indice = await lerJson(base + 'ciclos.json');
  const lista = (indice && Array.isArray(indice.ciclos)) ? indice.ciclos : [];

  const ciclos = [];
  let naoAbriram = 0;
  for (const meta of lista) {
    if (!meta || !meta.arquivo) { naoAbriram += 1; continue; }
    const bruto = await lerJson(base + meta.arquivo);
    if (!bruto) { naoAbriram += 1; continue; }
    let dados = bruto;
    if (bruto._cifrado) {
      if (!senhaCripto) { naoAbriram += 1; continue; }
      try {
        dados = JSON.parse(await Cifra.decifrar(bruto._cifrado, senhaCripto,
          bruto._cifrado.iteracoes || 0));
        if (!dados.apelidos && bruto.apelidos) dados.apelidos = bruto.apelidos;
      } catch (e) { naoAbriram += 1; continue; }
    }
    const id = String(meta.id || '');
    const [po, plano] = await Promise.all([
      lerJson(base + 'po-' + id + '.json'),
      lerJson(base + 'plano-' + id + '.json'),
    ]);
    /* AS FOLHAS DE CAPTURA — uma por aula, e é delas que sai a lista de colunas do instrumento e o
     * «sem observação» da execução. Lidas DEPOIS do dado, e só das aulas que existem. */
    const capturas = {};
    const nums = Object.keys(dados.aulas || {}).sort();
    for (const n of nums) {
      const c = await lerJson(base + 'captura-aula-' + n + '.json');
      if (c) capturas[n] = c;
    }
    ciclos.push({ meta, dados, po, plano, capturas });
  }

  let professorNome = '';
  try {
    const kv = env && env.PADD_KV;
    const escola = String((env && env.ESCOLA_SLUG) || '').trim();
    if (kv && escola) {
      const bruto = await kv.get('bastidores/' + escola + '/professores');
      const listaP = bruto ? JSON.parse(bruto) : [];
      const slug = String((ciclos[0] && ciclos[0].dados && ciclos[0].dados.professor) || '').trim();
      const p = (Array.isArray(listaP) ? listaP : []).find((x) => x && String(x.slug || '') === slug);
      if (p && p.nome) professorNome = String(p.nome).trim();
    }
  } catch (e) { /* sem o cadastro, o cabeçalho fica sem o nome — e diz o que sabe */ }

  return { ciclos, naoAbriram, escola: String((env && env.ESCOLA_SLUG) || ''), professorNome };
}

module.exports = {
  paginaDoProfessor, carregarDoProfessor,
  abaPlanejamento, abaExecucao, abaAlunas, abaInstrumento, abaCaderno,
  marcasDaAula, blocosSemObservacao, reguaDoPlano,
};

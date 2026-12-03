'use strict';

const fs = require('fs');

function celulasDaTabela(linha) {
  const texto = linha.trim();
  if (!texto.startsWith('|') || !texto.endsWith('|')) return null;

  const interior = texto.slice(1, -1);
  const celulas = [];
  let atual = '';
  for (let i = 0; i < interior.length; i++) {
    if (interior[i] === '\\' && interior[i + 1] === '|') {
      atual += '\\|';
      i++;
    } else if (interior[i] === '|') {
      celulas.push(atual.trim());
      atual = '';
    } else {
      atual += interior[i];
    }
  }
  celulas.push(atual.trim());
  return celulas;
}

function ehSeparador(celulas) {
  return celulas.every((celula) => /^:?-{2,}:?$/.test(celula));
}

function linhaDeTabela(celulas) {
  return '| ' + celulas.join(' | ') + ' |';
}

/**
 * A TABELA DA NOTAÇÃO EM PROSA — sem a coluna dos sinais (03/12/2026).
 *
 * A tabela do exercício deixou de ser a tabela de barras do Markdown: passou a ser HTML, porque só
 * o `colspan`/`rowspan` dizem o que ela agora diz — `Musicalidade` em cima do compasso e da
 * contagem, e o `Eixo` (`Técnica`, `Expressão`) sobre o grupo de linhas. A prosa da aula continua
 * a não mostrar os sinais, e por isso a coluna `Notação` sai.
 *
 * A SAÍDA É UMA TABELA DE BARRAS SEM NENHUM `span`: as células que ocupavam duas colunas ou duas
 * linhas são repetidas nas linhas em que valem. É a leitura certa para prosa — cada linha diz tudo
 * o que precisa, sem ter de se procurar a célula de cima.
 */
function tabelaHtmlEmProsa(bloco) {
  const cabecalhoHtml = /<thead>([\s\S]*?)<\/thead>/i.exec(bloco);
  const corpoHtml = /<tbody>([\s\S]*?)<\/tbody>/i.exec(bloco);
  if (!cabecalhoHtml || !corpoHtml) return null;
  const semTags = (t) => String(t || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
  const celulas = (html) => {
    const saida = [];
    const re = /<t([hd])([^>]*)>([\s\S]*?)<\/t\1>/g;
    let m;
    while ((m = re.exec(html))) {
      const atributos = m[2] || '';
      const span = (nome) => {
        const a = new RegExp(nome + '="(\\d+)"').exec(atributos);
        return a ? Math.max(1, Number(a[1])) : 1;
      };
      saida.push({ texto: semTags(m[3]), colspan: span('colspan'), rowspan: span('rowspan') });
    }
    return saida;
  };
  /** Expande `rowspan`/`colspan` numa grade retangular de texto. */
  const grade = (html) => {
    const linhas = [];
    for (const m of String(html).matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) linhas.push(celulas(m[1]));
    const matriz = [];
    linhas.forEach((lista, r) => {
      matriz[r] = matriz[r] || [];
      let c = 0;
      for (const celula of lista) {
        while (matriz[r][c] !== undefined) c += 1;
        for (let dr = 0; dr < celula.rowspan; dr += 1) {
          matriz[r + dr] = matriz[r + dr] || [];
          for (let dc = 0; dc < celula.colspan; dc += 1) matriz[r + dr][c + dc] = celula.texto;
        }
        c += celula.colspan;
      }
    });
    const largura = matriz.reduce((n, linha) => Math.max(n, linha.length), 0);
    for (const linha of matriz) for (let c = 0; c < largura; c += 1) if (linha[c] === undefined) linha[c] = '';
    return matriz;
  };

  const cabecalho = grade(cabecalhoHtml[1]);
  const corpo = grade(corpoHtml[1]);
  if (!cabecalho.length || !corpo.length) return null;
  const nomes = cabecalho[0].map((nome, c) => (cabecalho[1] && cabecalho[1][c] && cabecalho[1][c] !== nome
    ? cabecalho[1][c] : nome));
  const daNotacao = nomes.findIndex((n) => /^nota[çc][ãa]o$/i.test(n));
  if (daNotacao < 0) return null;

  const manter = nomes.map((_, c) => c).filter((c) => c !== daNotacao);
  const saida = [];
  saida.push('| ' + manter.map((c) => nomes[c]).join(' | ') + ' |');
  saida.push('|' + manter.map((c) => (/^(compasso|contagem)$/i.test(nomes[c]) ? ':--:' : ':--')).join('|') + '|');
  for (const linha of corpo) saida.push('| ' + manter.map((c) => linha[c]).join(' | ') + ' |');
  return saida.join('\n');
}

function partesDoMarkdown(markdown, nome) {
  const cabecalho = /^(---\r?\n[\s\S]*?\r?\n---)(?:\r?\n|$)/.exec(markdown);
  if (!cabecalho) {
    throw new Error('A fonte de ' + nome + ' precisa declarar front matter.');
  }
  return {
    cabecalho: cabecalho[1],
    corpo: markdown.slice(cabecalho[0].length).trim(),
  };
}

function transformarExercicios(markdown) {
  const linhas = markdown.split(/\r?\n/);
  const inicio = linhas.findIndex((linha) => /^## Exercícios da Aula \d+\b/.test(linha));
  if (inicio < 0) {
    throw new Error('A fonte de Notação não contém a seção "Exercícios da Aula NN".');
  }

  let fim = linhas.findIndex((linha, indice) => indice > inicio && /^##\s/.test(linha));
  if (fim < 0) fim = linhas.length;

  const numero = linhas[inicio].match(/^## Exercícios da Aula (\d+)\b/)[1];
  const secao = linhas.slice(inicio, fim);
  const resultado = [];
  let tabelasEncontradas = 0;

  for (let i = 0; i < secao.length; i++) {
    /* A TABELA DO EXERCÍCIO É HTML DESDE 03/12/2026 — ver `tabelaHtmlEmProsa`. Ela vem antes da
     * tabela de barras porque é de outro tipo: um bloco de várias linhas, e não uma linha. */
    if (/^<table[\s>]/i.test(secao[i].trim())) {
      let fimDaTabela = i;
      while (fimDaTabela < secao.length && !/<\/table>/i.test(secao[fimDaTabela])) fimDaTabela += 1;
      const prosa = tabelaHtmlEmProsa(secao.slice(i, fimDaTabela + 1).join('\n'));
      if (prosa) {
        for (const linha of prosa.split('\n')) resultado.push(linha);
        tabelasEncontradas += 1;
        i = fimDaTabela;
        continue;
      }
      for (let k = i; k <= fimDaTabela; k += 1) resultado.push(secao[k]);
      i = fimDaTabela;
      continue;
    }
    const cabecalho = celulasDaTabela(secao[i]);
    if (!cabecalho || i + 1 >= secao.length) {
      resultado.push(secao[i]);
      continue;
    }

    const separador = celulasDaTabela(secao[i + 1]);
    if (!separador || !ehSeparador(separador)) {
      resultado.push(secao[i]);
      continue;
    }

    const nomes = cabecalho.map((celula) => celula.replace(/\*/g, '').trim().toLocaleLowerCase('pt-BR'));
    const detalhada = nomes.length === 4
      && nomes[0] === 'compasso'
      && nomes[1] === 'contagem'
      && nomes[2] === 'notação'
      && nomes[3] === 'descrição';
    const registro = nomes.length === 2
      && nomes[0] === 'exercício'
      && nomes[1] === 'registro';

    if (!detalhada && !registro) {
      if (nomes.includes('notação') || nomes.includes('registro')) {
        throw new Error('Tabela de Notação não reconhecida na seção de exercícios: ' + secao[i]);
      }
      resultado.push(secao[i], secao[i + 1]);
      i++;
      continue;
    }

    const colunas = detalhada ? [0, 1, 3] : [0];
    const cabecalhoProsa = detalhada
      ? ['Compasso', 'Contagem', 'Descrição']
      : ['Exercício', 'Descrição'];
    const separadorProsa = detalhada
      ? separador.filter((_, indice) => colunas.includes(indice))
      : ['---', '---'];

    resultado.push(
      linhaDeTabela(cabecalhoProsa),
      linhaDeTabela(separadorProsa),
    );
    i++;
    tabelasEncontradas++;

    while (i + 1 < secao.length) {
      const celulas = celulasDaTabela(secao[i + 1]);
      if (!celulas) break;
      if (ehSeparador(celulas)) {
        throw new Error('Separador inesperado dentro da tabela de exercícios: ' + secao[i + 1]);
      }
      if (detalhada && celulas.length !== 4) {
        throw new Error('A tabela de Notação deve ter quatro colunas: ' + secao[i + 1]);
      }
      if (registro && celulas.length !== 2) {
        throw new Error('A tabela de Registro deve ter duas colunas: ' + secao[i + 1]);
      }
      resultado.push(detalhada
        ? linhaDeTabela(colunas.map((indice) => celulas[indice]))
        : linhaDeTabela([celulas[0], '[Preencher: descrição em prosa]']));
      i++;
    }
  }

  if (!tabelasEncontradas) {
    throw new Error('Nenhuma tabela de exercícios reconhecida na seção da Aula ' + numero + '.');
  }

  return resultado.join('\n');
}

/**
 * A SECÇÃO DA NOTAÇÃO QUE PERTENCE A ESTA AULA (03/12/2026).
 *
 * A notação passou a trazer um bloco por aula — `## Exercícios da Aula 01`, `… 02`, `… 03` —, e
 * cada bloco pode trazer o seu «O que ficou em lacuna» logo abaixo. Uma aula que recebesse o corpo
 * inteiro ficaria com os exercícios das OUTRAS aulas e com âncoras repetidas (`#barra-plie-ob3`
 * em duas páginas, e duas vezes na mesma).
 *
 * Palavras dela, que é o defeito que isto fecha: «Eu também já dei a aula 2 […] só que a coluna
 * exercício está vazia […] essa tabela aqui tem que ser atualizada.»
 *
 * O PREÂMBULO VAI SEMPRE (o aviso, o código declarado, como ler o registo): é dele que a aula
 * precisa para ler os exercícios dela. O que sai são os blocos das outras aulas.
 */
function secaoDaAula(notacao, nn) {
  const linhas = notacao.split(/\r?\n/);
  const numero = String(nn == null ? '' : nn).replace(/[^0-9]/g, '').replace(/^0+/, '') || '01';
  const inicioDoPrimeiro = linhas.findIndex((l) => /^##\s+Exerc[ií]cios da Aula \d+\b/.test(l));
  if (inicioDoPrimeiro < 0) return notacao;
  const antes = linhas.slice(0, inicioDoPrimeiro);
  const blocos = [];
  let atual = null;
  for (let i = inicioDoPrimeiro; i < linhas.length; i += 1) {
    const cabecalho = /^##\s+Exerc[ií]cios da Aula (\d+)\b/.exec(linhas[i]);
    if (cabecalho) {
      if (atual) blocos.push(atual);
      atual = { numero: String(Number(cabecalho[1])), linhas: [linhas[i]] };
      continue;
    }
    if (!atual) continue;
    // O bloco acaba no primeiro título de nível 2 que não seja o «O que ficou em lacuna» — que é
    // DA AULA — nem no aviso final dos símbolos, que é do documento.
    if (/^##\s/.test(linhas[i]) && !/^##\s+O que ficou em lacuna/i.test(linhas[i])) {
      blocos.push(atual);
      atual = null;
      continue;
    }
    atual.linhas.push(linhas[i]);
  }
  if (atual) blocos.push(atual);
  const meu = blocos.find((b) => b.numero === String(Number(numero)));
  return antes.concat(meu ? meu.linhas : []).join('\n');
}

function gerarAulaProsa(aula, notacao) {
  const numero = (partesDoMarkdown(aula, 'Aula').cabecalho.match(/^aula:\s*"?([0-9]+)"?\s*$/m) || [])[1];
  return aula.trimEnd() + '\n\n' + transformarExercicios(secaoDaAula(notacao, numero)) + '\n';
}

function gerarAulaNotacao(aula, notacao) {
  const aulaPartes = partesDoMarkdown(aula, 'Aula');
  const notacaoPartes = partesDoMarkdown(notacao, 'Notação');
  return notacaoPartes.cabecalho + '\n\n'
    + aulaPartes.corpo + '\n\n'
    + notacaoPartes.corpo + '\n';
}

if (require.main === module) {
  const modoNotacao = process.argv[2] === '--notacao';
  const inicioArgumentos = modoNotacao ? 3 : 2;
  const [arquivoAula, arquivoNotacao, arquivoSaida] =
    process.argv.slice(inicioArgumentos, inicioArgumentos + 3);
  if (!arquivoAula || !arquivoNotacao || !arquivoSaida) {
    console.error('Uso: node tools/gerar-aula-prosa.js [--notacao] <aula.md> <notacao.md> <saida.md>');
    process.exitCode = 2;
  } else {
    try {
      const aula = fs.readFileSync(arquivoAula, 'utf8');
      const notacao = fs.readFileSync(arquivoNotacao, 'utf8');
      const gerar = modoNotacao ? gerarAulaNotacao : gerarAulaProsa;
      fs.writeFileSync(arquivoSaida, gerar(aula, notacao), 'utf8');
    } catch (erro) {
      console.error('Não foi possível gerar a leitura da aula: ' + erro.message);
      process.exitCode = 1;
    }
  }
}

module.exports = { gerarAulaNotacao, gerarAulaProsa, transformarExercicios, secaoDaAula };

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
 * A TABELA DO EXERCÍCIO SEM A COLUNA DOS SINAIS (03/12/2026) — e COM os grupos.
 *
 * A tabela do exercício passou a ser HTML na notação, porque só o `colspan` e o `rowspan` dizem o
 * que ela agora diz: `Musicalidade` em cima do compasso e da contagem, e o `Eixo` (`Técnica`,
 * `Expressão`) sobre o grupo de linhas. A prosa da aula é a mesma tabela **sem a coluna da
 * notação** — o sinal é do documento de apoio, e a aula o lê pelo botão «Abrir notação».
 *
 * A PRIMEIRA VERSÃO DESFEZ OS GRUPOS, e ela viu: «o ajuste que você fez na tabela reverberou apenas
 * quando eu tô na anotação […] Você não colocou o agrupador de musicalidade igual você fez na
 * anotação. Então o Batmã GT tá sem esse agrupador de musicalidade pra compasso e contagem.» A
 * versão que aqui estava expandia `rowspan`/`colspan` numa grade e reemitia em barras — e uma
 * tabela de barras não tem como dizer que duas colunas são a mesma coisa.
 *
 * O QUE SE FAZ AGORA: tira-se a COLUNA, e não a estrutura. Percorre-se o HTML, calcula-se em que
 * coluna cada célula começa (com os `rowspan` das linhas de cima já ocupados), descarta-se a coluna
 * da notação, e reemite-se com os `span` recalculados para as colunas que sobraram.
 */
function tabelaSemNotacao(bloco) {
  const cabecalhoHtml = /<thead>([\s\S]*?)<\/thead>/i.exec(bloco);
  const corpoHtml = /<tbody>([\s\S]*?)<\/tbody>/i.exec(bloco);
  if (!cabecalhoHtml || !corpoHtml) return null;

  const analisar = (html) => {
    const linhas = [];
    for (const m of String(html).matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
      const celulas = [];
      for (const c of m[1].matchAll(/<t([hd])([^>]*)>([\s\S]*?)<\/t\1>/g)) {
        const atributos = c[2] || '';
        const numero = (nome) => {
          const a = new RegExp(nome + '="(\\d+)"').exec(atributos);
          return a ? Math.max(1, Number(a[1])) : 1;
        };
        celulas.push({ tag: c[1], html: c[3], colspan: numero('colspan'), rowspan: numero('rowspan') });
      }
      linhas.push(celulas);
    }
    return linhas;
  };

  /** Em que coluna cada célula de cada linha começa — com os `rowspan` de cima já a ocupar lugar. */
  const posicionar = (linhas) => {
    const ocupado = [];
    const postas = [];
    linhas.forEach((celulas, r) => {
      ocupado[r] = ocupado[r] || [];
      let coluna = 0;
      let linhaDeCelulas = [];
      for (const celula of celulas) {
        while (ocupado[r][coluna]) coluna += 1;
        for (let dr = 0; dr < celula.rowspan; dr += 1) {
          ocupado[r + dr] = ocupado[r + dr] || [];
          for (let dc = 0; dc < celula.colspan; dc += 1) ocupado[r + dr][coluna + dc] = true;
        }
        linhaDeCelulas.push(Object.assign({}, celula, { coluna }));
        coluna += celula.colspan;
      }
      postas.push(linhaDeCelulas);
    });
    return postas;
  };

  const cabecalho = posicionar(analisar(cabecalhoHtml[1]));
  const corpo = posicionar(analisar(corpoHtml[1]));
  if (!cabecalho.length) return null;

  const campos = [];
  for (const linha of cabecalho) for (const c of linha) campos[c.coluna] = c.html.replace(/<[^>]+>/g, '').trim();
  const daNotacao = campos.findIndex((n) => /^nota[çc][ãa]o$/i.test(String(n || '').trim()));
  if (daNotacao < 0) return null;

  /* Quantas colunas a célula cobre DEPOIS de sair a da notação. Se ela cobria a notação, o
   * `colspan` desce; se não, fica igual. */
  const cobrir = (celula) => {
    let n = 0;
    for (let dc = 0; dc < celula.colspan; dc += 1) {
      if (celula.coluna + dc !== daNotacao) n += 1;
    }
    return n;
  };
  const emitir = (linhas) => {
    const saida = [];
    for (const linha of linhas) {
      const celulas = [];
      for (const c of linha) {
        if (c.coluna === daNotacao) continue;
        const n = cobrir(c);
        if (!n) continue;
        const atributos = (n > 1 ? ' colspan="' + n + '"' : '')
          + (c.rowspan > 1 ? ' rowspan="' + c.rowspan + '"' : '');
        /* O `tag` é a LETRA do que o regex capturou (`h` de `th`, `d` de `td`) — a marcação
         * leva o `t` à frente, e a primeira versão esqueceu-se dele: saía `<h>` e `<d>`. */
        celulas.push('<t' + c.tag + atributos + '>' + c.html.trim() + '</t' + c.tag + '>');
      }
      if (celulas.length) saida.push('<tr>' + celulas.join('') + '</tr>');
    }
    return saida;
  };

  return ['<table>', '<thead>', ...emitir(cabecalho), '</thead>',
    '<tbody>', ...emitir(corpo), '</tbody>', '</table>'].join('\n');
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
    /* A TABELA DO EXERCÍCIO É HTML DESDE 03/12/2026 — ver `tabelaSemNotacao`. Ela vem antes da
     * tabela de barras porque é de outro tipo: um bloco de várias linhas, e não uma linha. */
    if (/^<table[\s>]/i.test(secao[i].trim())) {
      let fimDaTabela = i;
      while (fimDaTabela < secao.length && !/<\/table>/i.test(secao[fimDaTabela])) fimDaTabela += 1;
      const prosa = tabelaSemNotacao(secao.slice(i, fimDaTabela + 1).join('\n'));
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

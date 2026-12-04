#!/usr/bin/env node
'use strict';

/*
 * validar-captura-ciclo.js — lê a FOLHA DE CAPTURA como config legível por máquina.
 *
 *   uso: node tools/validar-captura-ciclo.js <schema.json> <ciclo-XX-<escola>-captura-aula-NN.md>
 *                                            [--variante <slug>] [--json]
 *
 * IRMÃO do `validar-po-ciclo.js` e do `validar-plano-ciclo.js` — e distingue-se deles por isto:
 * **a folha varia por ciclo**, e os títulos das seções também ("Bloco 1 — Técnica (syllabus RAD)"
 * no Duo; "Bloco 1 — Técnica (método RAD)" e um "Bloco 2 — Par" a mais no Ritmos). Um mapa de
 * seções como o dos irmãos não serve: teria de ser escrito à mão por ciclo — que é exatamente o
 * problema que este extrator resolve.
 *
 * A leitura da FOLHA é ESTRUTURAL, não por nome:
 *
 *   · cada `## Seção` é um BLOCO (o que vem antes da primeira é o `cabecalho`);
 *   · a primeira TABELA do bloco dá as COLUNAS (os cabeçalhos, menos o primeiro) e o GRÃO SUGERIDO
 *     (o primeiro cabeçalho: "Aluna", "Aluna(o)", "Dupla");
 *   · as linhas da tabela viram as LINHAS (a primeira célula: os alunos, ou as duplas);
 *   · os `### <nome>` do bloco entram em `secoes`, e o cabeçalho repetido de uma tabela SEGUINTE é
 *     reconhecido e pulado — é ele que, sem isto, virava "linha" no config (a linha de base do
 *     Ritmos é uma tabela POR aluna);
 *   · os RÓTULOS em negrito (`**Data:**`, `**Plano seguido?**`) viram os campos do bloco.
 *
 * E o que a folha NÃO pode dizer vem do SCHEMA (`_declaracao.porVariante`), que é a autoridade
 * sobre as CHAVES e os TIPOS: cada coluna sai como `{ rotulo, chave, tipo }`, e o GRÃO passa a ser
 * o declarado (o do cabeçalho é sugestão). Coluna ou bloco que o schema não declara **não é
 * inventado**: sai com `chave: null` e um erro — o gerador para, e quem lê sabe o que falta.
 *
 * AS PRIMITIVAS SÃO DO CONTRATO (`tools/lib-extracao-md.js`): `celulasDaLinha`, `ehSeparador`,
 * `textoDaCelula`, `chaveDaColuna` — o mesmo jeito de partir uma linha de tabela que o PO e o
 * plano usam. O que é DESTE documento é a leitura estrutural, e o schema que ele valida.
 *
 * A SAÍDA, com `--json`, é o JSON no **stdout** (o resumo humano vai para o stderr) — como os
 * irmãos, porque é assim que o `gerar-ciclo.sh` grava `captura-XX.json` no pacote.
 */

const fs = require('fs');
const path = require('path');
const {
  lerYamlCabecalho, celulasDaLinha, ehSeparador, textoDaCelula, chaveDaColuna,
} = require('./lib-extracao-md.js');
const { validar } = require('./lib-validacao-md.js');

/* O ALFABETO DA MODALIDADE — a autoridade sobre o que é uma direção do membro (04/12/2026).
 * É o mesmo ficheiro que o `bastidores` lê (`categoriasDoTrecho`), e é daqui que sai o NOME de
 * cada glifo da notação; a página nunca escreve essa lista. */
const { ALFABETOS, MODALIDADE_PADRAO } = require('../motor/nucleo/notacao.js');
const ALFABETO = ALFABETOS[MODALIDADE_PADRAO] || {};

/** O grão que o CABEÇALHO sugere. A declaração do schema é que decide — ver `enriquecer`. */
const graoDe = (cabecalho) => {
  const t = String(cabecalho).toLowerCase();
  if (/dupla/.test(t)) return 'dupla';
  if (/alun/.test(t)) return 'aluna';
  return chaveDaColuna(cabecalho) || 'item';
};

/**
 * A leitura estrutural da folha: os blocos, com as colunas, o grão sugerido e as linhas.
 *
 * Duas dores de folha real estão tratadas aqui:
 *   · os `### <apelido>` (a linha de base do Ritmos é uma tabela POR aluna): o nome da seção vai
 *     para `secoes`, e o cabeçalho da tabela seguinte é reconhecido e PULADO — sem isto ele virava
 *     "linha" do config;
 *   · o grão do cabeçalho é SUGESTÃO, guardada em `graoDaFolha`: no bloco por aluna o primeiro
 *     cabeçalho é a pergunta do PO ("O que o PO declara que ela precisa desenvolver"), que não é
 *     grão nenhum. Quem decide é o schema, e a divergência é reportada.
 */
function lerBlocos(linhas) {
  // O que vem antes do primeiro `##` é o cabeçalho da folha (data, presentes, início, fim…).
  const blocos = [{ titulo: 'cabecalho', tipo: 'texto', rotulos: [] }];
  let atual = blocos[0];
  const rotulosDe = (linha) => {
    const re = /\*\*([^*]+?)\*\*/g;
    let m;
    while ((m = re.exec(linha)) !== null) {
      const t = m[1].trim().replace(/[?:]\s*$/, '');
      if (t && !atual.rotulos.includes(t)) atual.rotulos.push(t);
    }
  };

  // O que decide se a linha `|` é cabeçalho: o que vem DEPOIS dela — a linha de traços. Comparar
  // o TEXTO do cabeçalho não serve: a folha escreve "que ela precisa" numa seção e "que ele
  // precisa" noutra, e o segundo deixava de ser reconhecido (virava linha de dado).
  const proximaEhSeparador = (i) => {
    for (let j = i + 1; j < linhas.length; j++) {
      const l = linhas[j].trim();
      if (!l) continue;
      return /^\|/.test(l) ? ehSeparador(celulasDaLinha(l)) : false;
    }
    return false;
  };

  linhas.forEach((linha, i) => {
    const secao = /^##\s+(.+?)\s*$/.exec(linha);
    if (secao) {
      atual = { titulo: secao[1], tipo: 'texto', rotulos: [] };
      blocos.push(atual);
      return;
    }
    const sub = /^###\s+(.+?)\s*$/.exec(linha);
    if (sub) {
      // As seções são colhidas SEMPRE: a primeira delas (a da 1ª aluna) vem ANTES da primeira
      // tabela do bloco, e é ela que diz que o bloco é "uma tabela por seção". Bloco que não é
      // tabela não as emite (o `enriquecer` só põe `secoes` em bloco de tabela).
      atual.secoes = atual.secoes || [];
      if (!atual.secoes.includes(sub[1])) atual.secoes.push(sub[1]);
      return;
    }
    if (/^\|/.test(linha)) {
      const celulas = celulasDaLinha(linha);
      if (ehSeparador(celulas)) return;
      const texto = celulas.map(textoDaCelula);
      if (!atual.colunasBrutas) {                             // a 1ª linha é o cabeçalho
        atual.tipo = 'tabela';
        atual.graoDaFolha = graoDe(texto[0] || '');
        atual.colunasBrutas = texto.slice(1);
        atual.linhas = [];
        // A folha TRANSPOSTA (mais critérios que alunas) troca a orientação: o primeiro
        // cabeçalho é «Critério» (não «Aluna(o)»), as COLUNAS são as alunas e as LINHAS são os
        // critérios. O marcador é este primeiro cabeçalho — nenhuma folha por aluna usa «Critério».
        atual.transposta = /^crit[ée]rio$/i.test(texto[0] || '');
        return;
      }
      // Cabeçalho de uma tabela SEGUINTE (as seções `###`): não é dado.
      if (proximaEhSeparador(i)) {
        atual.cabecalhosRepetidos = (atual.cabecalhosRepetidos || 0) + 1;
        return;
      }
      const rotulo = texto[0] || '';
      if (rotulo) atual.linhas.push(rotulo);
      return;
    }
    rotulosDe(linha);
  });
  // Blocos sem nada (nem tabela, nem rótulo) não entram: são ruído de formatação.
  return blocos.filter((b) => b.tipo === 'tabela' || b.rotulos.length);
}

/**
 * A DECLARAÇÃO do schema entra aqui: cada coluna da folha ganha `{rotulo, chave, tipo}`, e o grão
 * passa a ser o declarado. Coluna ou bloco que o schema não declara NÃO é inventado: sai
 * `chave: null` e um ERRO (o gerador para — é a regra da peça: reportar, não inventar).
 */
/**
 * AS LEITURAS DA FOLHA — o «Lê-se:» de cada critério (03/12/2026).
 *
 * A folha imprime, depois de cada tabela, a linha
 *
 *   *O que cada critério pede:* **Battement jeté · [Peso: 5ª → - ● × 5ª]** — Lê-se: Peso, quinta
 *   posição, conduz a, ao lado, fecha, atrás, quinta posição. · **…**
 *
 * e é ela que diz o que a notação quer dizer — «Lê-se:» é a única forma de o professor ler
 * `5ª → - ● × 5ª` em palavras. O config levava o RÓTULO (`Exercício · [notação]`) e perdia a
 * leitura; a tela ficava a mostrar código a quem tem de marcar. Passa a levá-la em `leitura`, e a
 * tela escreve-a ao lado do campo.
 *
 * O QUE NÃO ESTÁ NA FOLHA NÃO SE INVENTA: um critério sem «Lê-se» sai sem `leitura`, e a tela cai
 * na notação.
 */
/* AS DIREÇÕES DE UM TRECHO — o que a notação diz do membro, e o que a folha passa a levar
 * (04/12/2026).
 *
 * PEDIDO DELA, no formulário do lançamento: «ao invés de a gente colocar toda a descrição […]
 * a gente vai colocar o batman gt em destaque e a gente vai indicar a direção. Aí a gente
 * consegue ganhar espaço e organizar melhor o que tem que ser medido pelo professor.»
 *
 * A DIREÇÃO JÁ ESTÁ NO DADO, e não num segundo campo: ela é o GLIFO da notação, e quem diz o que
 * cada glifo significa é o ALFABETO da modalidade (`gramatica.direcoesDoMembro`). Por isso a
 * leitura é feita AQUI, onde o alfabeto está à mão, e o nome em português viaja no config ao lado
 * do `leitura` — a página recebe a resposta pronta e não guarda lista nenhuma.
 *
 * O QUE NÃO É DIREÇÃO NÃO ENTRA: `→` (conduz a), `●` (fecha), `○` (abre) e as posições (`5ª`,
 * `1ª`, `ED`) são outra coisa, e o alfabeto é que faz a distinção — uma lista escrita à mão na
 * página divergiria dele no dia em que ele ganhasse uma direção (foi o que aconteceu hoje, com
 * `para baixo` e `para cima`).
 *
 * `posicoes` sai junto porque é o DESEMPATE: quando dois trechos do mesmo exercício têm a mesma
 * direção, é a posição de chegada que os distingue — ver `etiquetaDaParte` no formulário. */
function direcoesDoTrecho(rotulo, alfabeto) {
  const gramatica = (alfabeto && alfabeto.gramatica) || {};
  const doMembro = gramatica.direcoesDoMembro || {};
  const dentro = /\[([^\]]*)\]\s*$/.exec(String(rotulo || ''));
  if (!dentro) return { direcoes: [], posicoes: [] };
  // O que está entre parênteses retos é `<categoria>: <notação>` — a categoria não entra.
  const notacao = dentro[1].replace(/^[^:]*:\s*/, '').trim();
  const direcoes = [];
  const posicoes = [];
  for (const token of notacao.split(/\s+/).filter(Boolean)) {
    const d = doMembro[token];
    if (d && d.nome) { direcoes.push(d.nome); continue; }
    if (SINAIS_DE_MOVIMENTO.has(token)) continue;
    posicoes.push(token);
  }
  return { direcoes, posicoes };
}

/** Os sinais que NÃO são direção nem posição — o resto do alfabeto. Vem dele, e não de uma lista. */
const SINAIS_DE_MOVIMENTO = new Set(['→', '●', '○', '⌒', '↔']);

function lerLeituras(texto) {
  const mapa = new Map();
  for (const m of String(texto || '').matchAll(/\*\*([^*]+)\*\*\s*—\s*Lê-se:\s*([^·\n]+)/g)) {
    const rotulo = m[1].trim();
    const leitura = m[2].replace(/\s+/g, ' ').trim().replace(/\.$/, '');
    if (rotulo && leitura && !mapa.has(rotulo)) mapa.set(rotulo, leitura);
  }
  return mapa;
}

function enriquecer(blocos, declaracao, leituras) {
  const lidas = leituras instanceof Map ? leituras : new Map();
  const erros = [];
  const avisos = [];
  const declarados = (declaracao && declaracao.blocos) || {};

  const saida = blocos.map((b) => {
    if (b.tipo !== 'tabela') {
      return { titulo: b.titulo, tipo: b.tipo, rotulos: b.rotulos };
    }
    const d = declarados[b.titulo];
    if (!d) erros.push(`bloco da folha não declarado no schema: '${b.titulo}'`);

    // A orientação TRANSPOSTA troca o que cada eixo guarda: os CRITÉRIOS (as colunas lógicas)
    // são as LINHAS da folha, e as ALUNAS (o grão) são as COLUNAS. O schema e o JSON de captura
    // permanecem na orientação lógica (colunas = critérios, linhas = alunas) — só a folha impressa
    // gira. Aqui se troca a LEITURA, não o modelo.
    const rotulosDeColuna = b.transposta ? (b.linhas || []) : (b.colunasBrutas || []);
    const linhasDeDado = b.transposta ? (b.colunasBrutas || []) : (b.linhas || []);

    const colunas = rotulosDeColuna.map((rotulo) => {
      const c = d && d.colunas && d.colunas[rotulo];
      if (!c) {
        erros.push(`coluna da folha não declarada no schema: '${b.titulo}' → '${rotulo}'`);
        return { rotulo, chave: null, tipo: null };
      }
      const coluna = { rotulo, chave: c.chave, tipo: c.tipo };
      const leitura = lidas.get(rotulo) || lidas.get(rotulo.trim());
      if (leitura) coluna.leitura = leitura;
      /* A DIREÇÃO E AS POSIÇÕES, prontas a ler (04/12/2026) — ver `direcoesDoTrecho`. Só se
       * escrevem quando existem: uma coluna sem notação (o corpo, a musicalidade) não ganha
       * `direcoes: []`, que seria uma afirmação de vazio sobre uma folha que só não a declara. */
      const { direcoes, posicoes } = direcoesDoTrecho(rotulo, ALFABETO);
      if (direcoes.length) coluna.direcoes = direcoes;
      if (posicoes.length) coluna.posicoes = posicoes;
      return coluna;
    });

    if (d && d.grao && !b.transposta && b.graoDaFolha !== d.grao) {
      const generico = b.graoDaFolha !== 'aluna' && b.graoDaFolha !== 'dupla';
      avisos.push(`bloco '${b.titulo}': ` + (generico
        ? `o primeiro cabeçalho da folha ('${b.graoDaFolha}') não é um grão —`
        : `o cabeçalho da folha diz '${b.graoDaFolha}' e a declaração diz '${d.grao}' —`)
        + ` usando o declarado ('${d.grao}')`);
    }
    if (b.cabecalhosRepetidos) {
      avisos.push(`bloco '${b.titulo}': ${b.cabecalhosRepetidos} cabeçalho(s) de tabela(s)`
        + ' seguinte(s) ignorado(s) — as linhas de cada seção não se misturam');
    }

    if (d && (!d.chave || !d.rotulo)) {
      erros.push(`bloco declarado sem chave ou sem rótulo: '${b.titulo}'`);
    }
    const bloco = {
      titulo: b.titulo,
      tipo: 'tabela',
      // A CHAVE e o RÓTULO do bloco vêm da declaração: sem a chave, o lançamento não sabe em que
      // bloco do JSON de dados guardar a marca (era o que o prendia a `tecnica`/`funcional`); sem o
      // rótulo, as vistas teriam de encurtar o título da folha.
      chave: (d && d.chave) || null,
      rotulo: (d && d.rotulo) || null,
      grao: (d && d.grao) || b.graoDaFolha,
      colunas,
      linhas: linhasDeDado,
    };
    if (b.secoes && b.secoes.length) bloco.secoes = b.secoes;
    return bloco;
  });
  return { blocos: saida, erros, avisos };
}

function main() {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  // `--variante <slug>` tem valor: não pode cair no balde dos posicionais.
  const posicionais = [];
  let variante = '';
  /* A DECLARAÇÃO TEM ARQUIVO PRÓPRIO (07/11/2026). Ela nasceu dentro do schema — cópia do molde
   * que o expurgo preserva —, e por isso sobrevivia à escola que a produziu. Passa a ser um
   * `ciclo-NN-<variante>-captura-declaracao.json` ao lado das fontes, que o expurgo apaga com
   * elas. `--declaracao` é opcional: sem ele, tudo o que existia continua a ler-se do schema. */
  let caminhoDeclaracao = '';
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--variante') { variante = args[i + 1] || ''; i++; continue; }
    if (args[i] === '--declaracao') { caminhoDeclaracao = args[i + 1] || ''; i++; continue; }
    if (!args[i].startsWith('--')) posicionais.push(args[i]);
  }
  const [caminhoSchema, caminhoCaptura] = posicionais;
  if (!caminhoSchema || !caminhoCaptura) {
    console.error('uso: node tools/validar-captura-ciclo.js <schema.json>'
      + ' <ciclo-XX-<escola>-captura-aula-NN.md> [--variante <slug>] [--declaracao <arquivo.json>] [--json]');
    return 2;
  }

  let schema;
  try {
    schema = JSON.parse(fs.readFileSync(caminhoSchema, 'utf8'));
  } catch (e) {
    console.error(`erro: não consegui ler o schema ${caminhoSchema} (${e.message})`);
    return 1;
  }
  if (!Array.isArray(schema.required)) {
    console.error(`erro: o schema ${path.basename(caminhoSchema)} não declara 'required'`);
    return 1;
  }

  let linhas;
  let textoCaptura = '';
  try {
    textoCaptura = fs.readFileSync(caminhoCaptura, 'utf8');
    linhas = textoCaptura.split('\n');
  } catch (e) {
    console.error(`erro: não consegui ler ${caminhoCaptura} (${e.message})`);
    return 1;
  }

  const meta = lerYamlCabecalho(linhas);
  const declaracao = schema._declaracao || null;
  let porVariante = (declaracao && declaracao.porVariante) || {};
  let declaracaoDoArquivo = null;
  if (caminhoDeclaracao) {
    try {
      declaracaoDoArquivo = JSON.parse(fs.readFileSync(caminhoDeclaracao, 'utf8'));
    } catch (e) {
      console.error(`erro: não consegui ler a declaração ${caminhoDeclaracao} (${e.message})`);
      return 1;
    }
    /* O ARQUIVO MANDA, E O SCHEMA É O RECURSO. A forma do arquivo é a da entrada antiga
     * (`{ escola, blocos }`), para o resto deste validador não saber que a casa mudou — e a
     * escolha é feita em `decl`, abaixo, sem depender de a variante vir no `--variante`. */
  }
  const avisos = [];

  // QUAL variante: o `--variante` manda (é o que o gerador passa, do VARIANTE do .conf). Sem ele,
  // a folha decide — pela `escola:` do front-matter, que a declaração repete em cada variante.
  if (!variante) {
    const achadas = Object.entries(porVariante)
      .filter(([, d]) => d.escola === (meta.escola || '')).map(([k]) => k);
    if (achadas.length === 1) variante = achadas[0];
    else if (achadas.length > 1) avisos.push(`a escola '${meta.escola}' aparece em mais de uma`
      + ` variante (${achadas.join(', ')}) — passe --variante <slug>`);
    else if (declaracao) avisos.push(`nenhuma variante declara a escola '${meta.escola}':`
      + ' as colunas saem sem chave — declare-a no _declaracao.porVariante');
  }
  // O ARQUIVO DA VARIANTE VENCE (07/11/2026); o schema responde por quem ainda não o tem.
  const decl = declaracaoDoArquivo || porVariante[variante] || null;
  if (declaracao && variante && !decl && !declaracaoDoArquivo) {
    avisos.push(`a variante '${variante}' não está declarada no schema nem tem declaração própria`);
  }
  if (decl && decl.escola && decl.escola !== (meta.escola || '')) {
    avisos.push(`a declaração da variante '${variante}' diz escola '${decl.escola}' e a folha diz`
      + ` '${meta.escola}'`);
  }
  if (!declaracao) avisos.push('o schema não declara _declaracao: as colunas saem sem chave e sem tipo');

  const { blocos, erros: errosDaDeclaracao, avisos: avisosDaDeclaracao } =
    enriquecer(lerBlocos(linhas), decl, lerLeituras(textoCaptura));
  const campos = {
    escola: meta.escola || '',
    ciclo: meta.ciclo || '',
    aula: meta.aula || '',
    folha: path.basename(caminhoCaptura),
    blocos,
  };
  if (variante) campos.variante = variante;

  const { erros: errosDaValidacao, avisos: avisosDaValidacao, provisorios } =
    validar(campos, schema, {});
  const erros = [...errosDaDeclaracao, ...errosDaValidacao];
  const todosAvisos = [...avisos, ...avisosDaDeclaracao, ...avisosDaValidacao];
  const comTabela = blocos.filter((b) => b.tipo === 'tabela');
  const resumo = `captura: ${comTabela.length} bloco(s) com tabela`;
  const detalhe = comTabela.map((b) => `${b.titulo} [${b.grao}: `
    + `${b.colunas.map((c) => `${c.rotulo}→${c.chave || '(sem chave)'}`).join(', ')}]`).join(' · ');

  if (json) {
    process.stdout.write(`${JSON.stringify(campos, null, 2)}\n`);
    erros.forEach((e) => console.error(`  ERRO  ${e}`));
    todosAvisos.forEach((a) => console.error(`  aviso ${a}`));
    console.error(`${resumo} · ${detalhe}`);
    return erros.length ? 1 : 0;
  }

  console.log(`folha: ${campos.folha} · ciclo ${campos.ciclo} · aula ${campos.aula}`
    + ` · escola ${campos.escola}${variante ? ` · variante ${variante}` : ''}`);
  blocos.forEach((b) => {
    if (b.tipo === 'tabela') {
      console.log(`  bloco   ${b.titulo}`);
      console.log(`          grão: ${b.grao} · ${b.linhas.length} linha(s)`
        + `${b.secoes ? ` · ${b.secoes.length} seção(ões): ${b.secoes.join(', ')}` : ''}`);
      b.colunas.forEach((c) => console.log(`          ${c.rotulo} → ${c.chave || '(SEM CHAVE)'}`
        + ` (${c.tipo || 'sem tipo'})`));
    } else {
      console.log(`  bloco   ${b.titulo} — rótulos: ${b.rotulos.join(' · ')}`);
    }
  });
  todosAvisos.forEach((a) => console.log(`  aviso   ${a}`));
  erros.forEach((e) => console.log(`  ERRO    ${e}`));
  console.log(`\n${erros.length ? 'FALHOU' : 'OK'}: ${erros.length} erro(s), `
    + `${todosAvisos.length} aviso(s)${provisorios.length ? `, ${provisorios.length} provisório(s)` : ''}.`);
  return erros.length ? 1 : 0;
}

process.exit(main());


'use strict';

/**
 * importacao-de-alunas.js — A CARGA DE ALUNAS POR CSV (02/12/2026).
 *
 * O QUE ELA PEDIU, na letra: «a gente precisa fazer agora botão bem discreto […] nos alunos […]
 * que é importar CSV. […] O que que tem que existir quando importa o aluno? Tem que ter o nome
 * desse aluno, o CPF desse aluno, aí tem que ter a modalidade que ele vai aprender […] Tem que ter
 * o nome do professor […] o nome do professor já precisa existir no nosso sistema. Se não existir,
 * tem que aparecer uma mensagem que diz que esse professor não existe. […] E a lista da modalidade
 * de aula também […] Se não tiver essa modalidade de aula, tem que indicar que […] não existe,
 * então não vai dar pra criar.»
 *
 * O `motivo` SAIU A 03/12/2026, e a razão é dela: «o motivo do ajuste que tá no CSV, vamos tirar,
 * porque ele só existe como elemento da edição ou do ajuste da derivação […] ele não faz parte do
 * criar […] aluna.» É a mesma distinção da arquitetura: o plano de uma aluna nasce sem justificação
 * porque não há nada a justificar — o motivo pertence ao elo que CORRIGE ou DERIVA, e quem o
 * escreve é quem corrige. A carga cria, e não corrige.
 *
 * O NOME DO PROFESSOR É O QUE A ESCOLA ESCREVE — «Cupê Bom», «cupe bom», «Cupe Bom» —, e NÃO o
 * slug. Ela foi explícita: «o usuário não sabe o que é slug». A comparação é pela forma normalizada
 * (sem acentos, sem maiúsculas), e o slug continua a ser aceite porque não custa nada e há quem o
 * copie de outro sítio.
 *
 * O QUE ESTE MÓDULO É, e o que ele NÃO é. Ele é PURO: recebe o texto do CSV e as listas que a
 * escola já tem (as modalidades do catálogo, os professores, as alunas) e devolve o plano da
 * carga — o que entra, o que é ignorado e o que é recusado, com a razão em cada linha. Nada aqui
 * lê o KV, nada aqui manda correio, nada aqui grava: quem faz isso é a rota, que chama esta
 * decisão uma vez e depois escreve.
 *
 * DUAS DECISÕES QUE NÃO SÃO DE DETALHE, e ambas vêm da letra dela — «importa as linhas boas e
 * devolve o relatório das recusadas»:
 *
 *   1. UMA LINHA RUIM NÃO DERRUBA O FICHEIRO. Ela sai com o motivo e o número da linha (o número
 *      do CSV, contando o cabeçalho), e as outras entram. Recusar mil linhas por causa de uma é a
 *      forma mais rápida de fazer a escola desistir da funcionalidade.
 *   2. NADA SE INVENTA. A modalidade tem de ser uma do CATÁLOGO (o mesmo ficheiro que o
 *      formulário lê), e o professor tem de existir NESTA escola. Um nome parecido não é o nome: a
 *      carga não corrige o que a escola escreveu, diz o que não reconheceu e por quê.
 *
 * O QUE É «IGNORADA» E O QUE É «RECUSADA»: ignorada é a linha que NÃO PRECISA de ser feita — a
 * aluna já está na escola com aquele CPF. Recusada é a linha que NÃO PODE ser feita — falta o
 * nome, o CPF não tem 11 dígitos, a modalidade não existe, o professor não existe, o apelido é de
 * outra pessoa. A distinção importa a quem lê o relatório: uma carga repetida deve dizer «já
 * estava tudo lá», e não «erro em 300 linhas».
 */

const { normalizarCpf, normalizarTelefone } = require('./cadastro-da-escola.js');

/* OS NOMES DE COLUNA QUE SE ACEITAM. A escola escreve o cabeçalho que quiser — «Nome», «nome da
 * aluna», «Apelido», «Aluno», «Documento» —, e o que se compara é a forma normalizada (sem
 * acentos, sem maiúsculas, sem espaços a mais). O que não estiver aqui não é coluna: é ignorado,
 * e o relatório diz quais colunas foram lidas. */
const COLUNAS = {
  nome: ['nome', 'apelido', 'aluna', 'aluno', 'nome da aluna', 'nome do aluno',
    'nome completo', 'nome da aluna apelido', 'apelido da aluna'],
  cpf: ['cpf', 'documento', 'cpf da aluna', 'cpf do aluno', 'cpf aluna', 'cpf aluno'],
  modalidade: ['modalidade', 'modalidade de aula', 'modalidade da aula', 'modalidade da aluna',
    'modalidade do aluno', 'curso'],
  professor: ['professor', 'professora', 'nome do professor', 'nome da professora',
    'professor que vai fazer a anamnese', 'professor da anamnese', 'professor responsável',
    'professor responsavel', 'professor(a)'],
  /* O TELEFONE ENTROU A 10/12/2026, e é o único campo desta carga que **não é exigido**. A razão é
   * prática: os ficheiros que as escolas já têm não trazem a coluna, e uma carga que recusasse todas
   * as linhas por um campo que não existia ontem seria uma parede. Quando a coluna vem e a célula
   * está vazia, também passa — quem preenche é a direção, na ficha. O que o telefone serve está dito
   * no `bastidores.js`: é ele que distingue quatro «Maria Júlia» na lista de quem pede um acesso. */
  telefone: ['telefone', 'celular', 'whatsapp', 'telefone da aluna', 'telefone do aluno',
    'celular da aluna', 'celular do aluno', 'whatsapp da aluna', 'whatsapp do aluno', 'fone'],
};

/** A forma de comparação: sem acentos, sem maiúsculas, sem espaços repetidos. */
function normalizar(v) {
  return String(v == null ? '' : v)
    .replace(/^\uFEFF/, '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * O DICIONÁRIO NA MESMA FORMA DA ENTRADA (02/12/2026).
 *
 * A comparação do cabeçalho é entre a coluna NORMALIZADA (sem acentos, minúscula) e esta lista —
 * e a lista estava escrita à mão, com acentos. «Modalidade de aula» chegava como `modalidade de
 * aula` e batia; «Observação» chegava como `observacao` e não batia com `observação`. Normalizar os
 * dois lados é o que faz a promessa valer para qualquer acento que a escola escreva — e é a razão
 * de isto ser derivado, e não escrito.
 */
const COLUNAS_NORMALIZADAS = (() => {
  const saida = {};
  for (const chave of Object.keys(COLUNAS)) saida[chave] = COLUNAS[chave].map(normalizar);
  return saida;
})();

/**
 * O SEPARADOR, decidido pela PRIMEIRA linha e contando fora das aspas.
 *
 * O Excel em português exporta com `;` (a vírgula é o separador decimal), e uma lista que viesse
 * de outra ferramenta vem com `,`. Ler uma com o separador da outra dá uma linha com uma coluna só
 * — e a carga diria «todas as linhas sem nome», que é a mentira mais fácil de evitar aqui.
 */
function adivinharSeparador(linha) {
  const candidatos = [';', ',', '\t'];
  const contagem = { ';': 0, ',': 0, '\t': 0 };
  let dentroDeAspas = false;
  for (let i = 0; i < linha.length; i += 1) {
    const c = linha[i];
    if (c === '"') {
      if (dentroDeAspas && linha[i + 1] === '"') { i += 1; continue; }
      dentroDeAspas = !dentroDeAspas;
      continue;
    }
    if (dentroDeAspas) continue;
    if (c in contagem) contagem[c] += 1;
  }
  let melhor = ';';
  for (const c of candidatos) if (contagem[c] > contagem[melhor]) melhor = c;
  return melhor;
}

/**
 * O CSV EM LINHAS E CÉLULAS — com aspas, aspas dobradas e quebras de linha dentro do campo.
 *
 * Escrever um `split` por newline seria ler o ficheiro errado no primeiro campo que tem uma
 * vírgula ou um endereço entre aspas. Este laço é o mínimo que um CSV de verdade exige, e é o
 * mesmo desenho para a leitura do cabeçalho e para a das linhas.
 */
function lerCsv(texto) {
  const cru = String(texto == null ? '' : texto).replace(/^\uFEFF/, '');
  if (!cru.trim()) return { linhas: [], separador: ';' };
  const separador = adivinharSeparador(cru.split(/\r?\n/)[0] || '');
  const linhas = [];
  let celula = '';
  let linha = [];
  let dentroDeAspas = false;
  for (let i = 0; i < cru.length; i += 1) {
    const c = cru[i];
    if (dentroDeAspas) {
      if (c === '"') {
        if (cru[i + 1] === '"') { celula += '"'; i += 1; continue; }
        dentroDeAspas = false;
        continue;
      }
      celula += c;
      continue;
    }
    if (c === '"') { dentroDeAspas = true; continue; }
    if (c === separador) { linha.push(celula); celula = ''; continue; }
    if (c === '\r') continue;
    if (c === '\n') { linha.push(celula); linhas.push(linha); linha = []; celula = ''; continue; }
    celula += c;
  }
  linha.push(celula);
  linhas.push(linha);
  // A última linha em branco (um ficheiro que termina em newline) não é uma linha do ficheiro.
  const limpas = linhas.filter((l) => l.some((c) => String(c).trim() !== ''));
  return { linhas: limpas, separador };
}

/**
 * O CABEÇALHO — quais colunas o ficheiro traz, e em que posição.
 *
 * Devolve `null` quando a primeira linha NÃO é um cabeçalho: aí as colunas são as da ordem
 * canónica (nome, cpf, modalidade, professor, motivo), e o relatório diz que foi assim. A
 * exigência para ser cabeçalho é ter PELO MENOS duas das colunas obrigatórias reconhecidas —
 * uma linha de dados que comece por um nome de pessoa nunca tem duas.
 */
function mapearCabecalho(celulas) {
  const mapa = {};
  let reconhecidas = 0;
  (celulas || []).forEach((celula, i) => {
    const forma = normalizar(celula);
    for (const chave of Object.keys(COLUNAS)) {
      if (mapa[chave] !== undefined) continue;
      if (COLUNAS_NORMALIZADAS[chave].indexOf(forma) !== -1) { mapa[chave] = i; reconhecidas += 1; return; }
    }
  });
  const obrigatorias = ['nome', 'cpf', 'modalidade', 'professor'].filter((c) => mapa[c] !== undefined);
  if (reconhecidas < 2 || obrigatorias.length < 2) return null;
  return mapa;
}

/** A ordem canónica, quando o ficheiro não traz cabeçalho. */
const ORDEM_CANONICA = { nome: 0, cpf: 1, modalidade: 2, professor: 3 };

/**
 * A CARGA, EM PLANO — o que entra, o que já estava e o que não pode entrar.
 *
 * @param {object} opcoes
 * @param {string}  opcoes.csv             o texto do ficheiro
 * @param {Array}   opcoes.modalidades     o catálogo: `[{id, nome}]`
 * @param {Array}   opcoes.professores     `[{slug, nome}]` desta escola, mais o dono
 * @param {object}  [opcoes.habilitacoes]  `{ slug: ['bale-classico', …] }` — o que cada professor
 *                                         DECLARA ensinar. Ausente ou `null` num slug = «não sei»,
 *                                         e «não sei» não recusa (ver a nota do `modalidadeCasa`).
 * @param {Array}   opcoes.alunas          os registos de aluna (activos e antigos)
 * @param {number}  [opcoes.capacidade]    quantas alunas NOVAS cabem (Infinity sem teto)
 * @param {number}  [opcoes.maximoDeLinhas]
 * @param {string}  [opcoes.motivoDoLimite] a frase a usar quando o teto cortar linhas
 */
function analisar(opcoes) {
  const o = opcoes || {};
  const modalidades = Array.isArray(o.modalidades) ? o.modalidades : [];
  const professores = Array.isArray(o.professores) ? o.professores : [];
  const registos = Array.isArray(o.alunas) ? o.alunas : [];
  const capacidade = Number.isFinite(o.capacidade) ? Math.max(0, Math.floor(o.capacidade)) : Infinity;
  const maximoDeLinhas = Number.isFinite(o.maximoDeLinhas) ? o.maximoDeLinhas : 5000;

  const { linhas, separador } = lerCsv(o.csv);
  if (!linhas.length) {
    return { ok: false, erro: 'o ficheiro está vazio — não há uma linha para ler.', separador };
  }

  const cabecalho = mapearCabecalho(linhas[0]);
  const colunas = cabecalho || ORDEM_CANONICA;
  const primeiraDeDados = cabecalho ? 1 : 0;
  const total = linhas.length - primeiraDeDados;
  if (total > maximoDeLinhas) {
    return {
      ok: false, separador, cabecalho: Boolean(cabecalho),
      erro: 'o ficheiro tem ' + total + ' linhas e o máximo por carga é ' + maximoDeLinhas
        + '. Divida-o e importe em partes — nada foi alterado.',
    };
  }

  const faltam = ['nome', 'cpf', 'modalidade', 'professor'].filter((c) => colunas[c] === undefined);
  if (faltam.length) {
    return {
      ok: false, separador, cabecalho: Boolean(cabecalho),
      erro: 'o ficheiro não tem a(s) coluna(s) ' + faltam.join(', ') + '. O cabeçalho tem de trazer: '
        + 'nome; cpf; modalidade; professor.',
    };
  }

  /* Os índices de comparação — construídos uma vez, e não uma vez por linha. */
  const normaDaModalidade = new Map();
  for (const m of modalidades) {
    if (!m) continue;
    normaDaModalidade.set(normalizar(m.nome), m);
    if (m.id) normaDaModalidade.set(normalizar(m.id), m);
  }
  const professorPorNome = new Map();
  for (const p of professores) {
    if (!p) continue;
    const slug = String(p.slug || '').trim();
    if (slug) professorPorNome.set(normalizar(slug), p);
    const nome = String(p.nome || '').trim();
    if (nome) professorPorNome.set(normalizar(nome), p);
  }
  /* A HABILITAÇÃO, NAS DUAS FORMAS POSSÍVEIS (03/12/2026).
   *
   * Ela importou `Aluna A; Jazz; Cupe Bom` e a aluna entrou — com um vínculo de Jazz e um professor
   * que só declara balé clássico. Depois, no formulário, o campo do professor dizia «nenhum
   * professor desta modalidade»: a lista é a dos professores que DECLARAM aquela modalidade (a
   * regra de 18/11), e ele não a declara. O importador criou um vínculo que a própria interface não
   * consegue representar — o pior estado possível, porque o dado existe e ninguém o pode corrigir.
   *
   * A REGRA PASSA A SER A MESMA do formulário, e mora no mesmo sítio: um professor que DECLAROU
   * modalidades e não inclui esta não pode ser o dela; um professor que não declarou nada («não
   * sei») é aceite, e o relatório di-lo. É a distinção de sempre nesta casa: «não sei» ≠ «não pode».
   *
   * O que se compara são os ids E os nomes: o `perfil.json` grava ids (`bale-classico`), e uma
   * escola antiga pode ter nomes. Aceitar os dois é o que torna a regra insensível à forma. */
  const habilidade = new Map();
  const habilitacoes = o.habilitacoes && typeof o.habilitacoes === 'object' ? o.habilitacoes : {};
  const chaves = Array.isArray(habilitacoes) ? [] : Object.keys(habilitacoes);
  for (const slug of chaves) {
    const bruto = habilitacoes[slug];
    const lista = Array.isArray(bruto) ? bruto.map((x) => normalizar(x)).filter(Boolean) : null;
    habilidade.set(normalizar(slug), lista && lista.length ? lista : null);
  }

  const activasPorCpf = new Map();
  const activasPorApelido = new Map();
  for (const r of registos) {
    if (!r || r.desligadaEm) continue;
    if (r.cpf) activasPorCpf.set(String(r.cpf), r);
    if (r.apelido) activasPorApelido.set(normalizar(r.apelido), r);
  }

  const aceitas = [];
  const ignoradas = [];
  const recusadas = [];
  const cpfDaCarga = new Map();   // cpf → número da linha, para o duplicado dentro do ficheiro
  const apelidoDaCarga = new Map();
  let novos = 0;

  for (let i = primeiraDeDados; i < linhas.length; i += 1) {
    const celulas = linhas[i] || [];
    const numeroDaLinha = i + 1;   // o número que a pessoa vê no Excel
    const valor = (chave) => (colunas[chave] === undefined ? '' : String(celulas[colunas[chave]] == null
      ? '' : celulas[colunas[chave]]).replace(/\s+/g, ' ').trim());

    const apelido = valor('nome');
    const cpfBruto = valor('cpf');
    const modalidadeBruta = valor('modalidade');
    const professorBruto = valor('professor');
    const telefoneBruto = valor('telefone');

    /* A ORDEM DAS PERGUNTAS É A DA LETRA DELA — nome, CPF, modalidade, professor —, e a
     * mensagem é a primeira que falha: quem corrige um CSV corrige uma coisa de cada vez, e
     * três erros na mesma linha não se leem. */
    if (!apelido) {
      recusadas.push({ linha: numeroDaLinha, motivo: 'sem o nome (apelido) da aluna' });
      continue;
    }
    const cpf = normalizarCpf(cpfBruto, { de: 'CPF da aluna' });
    if (!cpf.ok) {
      recusadas.push({ linha: numeroDaLinha, motivo: cpf.erro });
      continue;
    }
    if (!modalidadeBruta) {
      recusadas.push({ linha: numeroDaLinha, motivo: 'sem a modalidade — é ela que diz quem pode fazer a anamnese' });
      continue;
    }
    const modalidade = normaDaModalidade.get(normalizar(modalidadeBruta)) || null;
    if (!modalidade) {
      recusadas.push({
        linha: numeroDaLinha,
        motivo: 'a modalidade «' + modalidadeBruta + '» não existe no sistema. As que existem: '
          + modalidades.map((m) => m.nome).join(', ') + '.',
      });
      continue;
    }
    if (!professorBruto) {
      recusadas.push({ linha: numeroDaLinha, motivo: 'sem o professor — é ele que vai fazer a anamnese' });
      continue;
    }
    const professor = professorPorNome.get(normalizar(professorBruto)) || null;
    if (!professor) {
      recusadas.push({
        linha: numeroDaLinha,
        motivo: 'o professor «' + professorBruto + '» não existe nesta escola. Crie-o primeiro em '
          + 'Professores, e importe de novo — a linha fica de fora até lá.',
      });
      continue;
    }

    /* E O PROFESSOR TEM DE ENSINAR ESTA MODALIDADE — a regra do formulário, aplicada aqui. */
    const porSlug = habilidade.get(normalizar(professor.slug));
    const porNome = habilidade.get(normalizar(professor.nome));
    /* O SLUG MANDA, e o nome é a reserva: é por ele que o perfil é lido (`professores/<slug>/`),
     * e uma escola antiga que só tenha o nome não fica sem a regra. */
    const declaradas = porSlug !== undefined ? porSlug : porNome;
    if (declaradas && declaradas.length) {
      const casa = declaradas.some((d) => d === normalizar(modalidade.id)
        || d === normalizar(modalidade.nome));
      if (!casa) {
        const nomes = modalidades
          .filter((m) => declaradas.indexOf(normalizar(m.id)) !== -1
            || declaradas.indexOf(normalizar(m.nome)) !== -1)
          .map((m) => m.nome);
        recusadas.push({
          linha: numeroDaLinha,
          motivo: 'o professor «' + (professor.nome || professor.slug) + '» não declara ensinar '
            + modalidade.nome + ' — as modalidades dele são: '
            + (nomes.length ? nomes.join(', ') : declaradas.join(', '))
            + '. Declare ' + modalidade.nome + ' nas Habilitações dele (Bastidores → Professores), '
            + 'ou escolha outro professor para esta linha — nada foi criado para ela.',
        });
        continue;
      }
    }

    /* O MESMO CPF DUAS VEZES NA CARGA É UMA LINHA A MAIS, e não uma segunda aluna. Dizer o
     * número da primeira é o que permite corrigir o ficheiro sem o ler todo. */
    const cpfAnterior = cpfDaCarga.get(cpf.valor);
    if (cpfAnterior) {
      recusadas.push({
        linha: numeroDaLinha,
        motivo: 'este CPF já aparece na linha ' + cpfAnterior + ' deste ficheiro — é a mesma pessoa '
          + 'duas vezes.',
      });
      continue;
    }

    /* JÁ ESTÁ NA ESCOLA: ignorada, não recusada. Uma carga repetida tem de poder ser repetida. */
    const jaNaEscola = activasPorCpf.get(cpf.valor) || null;
    if (jaNaEscola) {
      cpfDaCarga.set(cpf.valor, numeroDaLinha);
      ignoradas.push({
        linha: numeroDaLinha,
        motivo: 'o CPF já é da aluna «' + jaNaEscola.apelido + '», que está nesta escola — nada a fazer',
      });
      continue;
    }

    /* O APELIDO IDENTIFICA UMA PESSOA ENQUANTO ELA ESTÁ NA ESCOLA. Duas activas com o mesmo
     * apelido tornariam os documentos ambíguos — é a regra do cadastro um a um, e a carga não a
     * contorna. A linha diz de quem é o apelido, para a escola escolher outro. */
    const donoDoApelido = activasPorApelido.get(normalizar(apelido)) || null;
    if (donoDoApelido && String(donoDoApelido.cpf || '') !== cpf.valor) {
      recusadas.push({
        linha: numeroDaLinha,
        motivo: 'já existe uma aluna com o apelido «' + apelido + '» nesta escola, e o CPF é outro — '
          + 'o apelido identifica uma pessoa enquanto ela está na escola. Escolha outro apelido.',
      });
      continue;
    }
    const apelidoNaCarga = apelidoDaCarga.get(normalizar(apelido));
    if (apelidoNaCarga) {
      recusadas.push({
        linha: numeroDaLinha,
        motivo: 'o apelido «' + apelido + '» já aparece na linha ' + apelidoNaCarga + ' deste ficheiro.',
      });
      continue;
    }

    /* O TETO DO PLANO CONSULTORIA. Ele corta as linhas QUE SOBRAM, e não o ficheiro inteiro: o
     * que cabe entra, e o relatório diz quantas ficaram de fora e por quê. */
    if (novos >= capacidade) {
      recusadas.push({
        linha: numeroDaLinha,
        motivo: o.motivoDoLimite || 'o plano desta escola não dá lugar a mais uma aluna — esta ficou de fora.',
      });
      continue;
    }

    cpfDaCarga.set(cpf.valor, numeroDaLinha);
    apelidoDaCarga.set(normalizar(apelido), numeroDaLinha);
    novos += 1;
    /* O TELEFONE É VALIDADO, E NÃO É RECUSADO. Um número que não confere vira aviso e não trava a
     * linha: o que se está a importar é a matrícula, e o telefone é um dado a mais que se corrige na
     * ficha. Recusar a linha por causa dele perderia a aluna inteira por um número mal escrito. */
    const fone = telefoneBruto ? normalizarTelefone(telefoneBruto, { de: 'Telefone da aluna' }) : null;

    aceitas.push({
      linha: numeroDaLinha,
      apelido,
      cpf: cpf.valor,
      telefone: fone && fone.ok ? fone.valor : '',
      modalidade: String(modalidade.nome || modalidade.id).trim(),
      modalidadeId: String(modalidade.id || '').trim() || null,
      professor: String(professor.slug || '').trim() || String(professor.nome || '').trim(),
      professorNome: String(professor.nome || '').trim() || String(professor.slug || '').trim(),
    });
  }

  return {
    ok: true,
    separador,
    cabecalho: Boolean(cabecalho),
    colunasLidas: Object.keys(colunas).filter((c) => colunas[c] !== undefined),
    totalDeLinhas: total,
    aceitas,
    ignoradas,
    recusadas,
    resumo: {
      total: total,
      novas: aceitas.length,
      ignoradas: ignoradas.length,
      recusadas: recusadas.length,
    },
  };
}

/** O MODELO do ficheiro — o cabeçalho que a carga lê, com o separador que o Excel usa em português. */
function modeloDoCsv() {
  return 'nome;cpf;modalidade;professor;telefone\n';
}

/**
 * OS PROFESSORES QUE O FICHEIRO CITA — para não ler o perfil de quem não aparece.
 *
 * A habilitação vive no REPOSITÓRIO (`professores/<slug>/perfil.json`), e cada leitura é um
 * subpedido do Worker. Ler os perfis da escola inteira para importar três linhas gastaria o
 * orçamento que as escritas precisam — e a carga já é a operação mais pesada desta casa.
 *
 * Devolve os SLUGS das pessoas citadas na coluna do professor, casados pelo nome ou pelo slug
 * (as duas formas que o `analisar` aceita). Um nome que não casa com ninguém não entra: quem o
 * recusa é o `analisar`, com a frase dele.
 */
function professoresCitados({ csv, professores } = {}) {
  const lista = Array.isArray(professores) ? professores.filter(Boolean) : [];
  const porForma = new Map();
  for (const p of lista) {
    const slug = String(p.slug || '').trim();
    if (!slug) continue;
    porForma.set(normalizar(slug), slug);
    const nome = String(p.nome || '').trim();
    if (nome) porForma.set(normalizar(nome), slug);
  }
  const { linhas } = lerCsv(csv);
  if (!linhas.length) return [];
  const cabecalho = mapearCabecalho(linhas[0]);
  const colunas = cabecalho || ORDEM_CANONICA;
  if (colunas.professor === undefined) return [];
  const vistos = new Set();
  for (let i = cabecalho ? 1 : 0; i < linhas.length; i += 1) {
    const celula = (linhas[i] || [])[colunas.professor];
    const slug = porForma.get(normalizar(celula));
    if (slug) vistos.add(slug);
  }
  return [...vistos];
}

module.exports = {
  analisar, lerCsv, mapearCabecalho, modeloDoCsv, professoresCitados, COLUNAS, ORDEM_CANONICA,
};

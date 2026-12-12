#!/usr/bin/env node
'use strict';

/**
 * provar-a-importacao-de-alunas.js — a carga da lista de alunas por CSV (02/12/2026).
 *
 * O QUE ELA PEDIU, na letra: «a gente precisa fazer agora botão bem discreto […] nos alunos […]
 * pouco acima do rodapé, no […] canto direito […] bem pequenininho, que é importar CSV. […] Tem que
 * ter o nome desse aluno, o CPF desse aluno, aí tem que ter a modalidade que ele vai aprender […]
 * Tem que ter o nome do professor […] o nome do professor já precisa existir no nosso sistema. Se
 * não existir, tem que aparecer uma mensagem que diz que esse professor não existe. […] E aí, o
 * motivo do ajuste, que é opcional […] Se não tiver essa modalidade de aula, tem que indicar que
 * […] não existe, então não vai dar pra criar.»
 *
 * E a ordem do correio, que é a decisão de desenho desta carga: «primeiro faz os imports, gera o
 * que tem que gerar, e aí internamente […] você faz o envio dos e-mails». A carga NÃO manda e-mail
 * — ela grava e deixa uma fila; quem a esvazia é um segundo gesto, em lotes, e a fila sobrevive ao
 * recarregamento porque vive no KV.
 *
 * O QUE SE MEDE AQUI, em cinco camadas:
 *
 *   A. A LEITURA do ficheiro — o separador (o Excel em português exporta com `;`), as aspas (um
 *      nome com `;` dentro não parte a linha), e o cabeçalho (a escola escreve «Aluno», «Documento»,
 *      «Curso» — e é a mesma coluna).
 *   B. A DECISÃO linha a linha — o que entra, o que já estava (ignorada) e o que não pode entrar
 *      (recusada), com a razão certa em cada caso: a modalidade fora do catálogo, o professor que
 *      não existe, o CPF que não tem 11 dígitos, o apelido de outra pessoa, o teto do plano.
 *   C. A ROTA — o modelo para descarregar, a carga a escrever o cadastro e os vínculos, e a FILA.
 *   D. A PÁGINA — o botão discreto no canto direito, acima do rodapé, o campo do ficheiro escondido
 *      e a caixa do relatório; e o script que não é emitido duas vezes.
 *   E. O CLIENTE A CORRER, em jsdom — o ficheiro escolhido vai ao servidor, o relatório diz o que
 *      aconteceu, e a fila dos e-mails é esvaziada em lotes. Uma falha de rede no meio NÃO perde a
 *      fila: ela é do servidor.
 *
 * SEM REDE: o núcleo é puro, a rota corre sobre um KV falso, e a página é montada pelo servidor e
 * lida em jsdom com `fetch` de mentira. Nenhum pedido sai desta máquina.
 *
 *   node experimentos/provar-a-importacao-de-alunas.js
 */

const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const bastidores = require(path.join(RAIZ, 'motor/servidor/bastidores.js'));
const nucleo = require(path.join(RAIZ, 'motor/nucleo/importacao-de-alunas.js'));
const MODALIDADES = require(path.join(RAIZ, 'biblioteca/modalidades/modalidades.json'));
const PLANOS = require(path.join(RAIZ, 'biblioteca/comercial/planos.json'));

let ok = 0;
let ko = 0;
const conferir = (rotulo, condicao, detalhe) => {
  if (condicao) { ok += 1; console.log('  ok    ' + rotulo); return; }
  ko += 1;
  console.log('  FALHA ' + rotulo + (detalhe === undefined ? '' : '  → ' + JSON.stringify(detalhe)));
};
const naoMedido = (rotulo) => console.log('  —   ' + rotulo + ': NÃO MEDIDO');

/* CPFs SINTÉTICOS, e a nota fica escrita porque a regra do repositório é explícita: um número
 * inventado que passe o dígito verificador não pertence a ninguém. Estes são da série de exemplo
 * que circula em documentação técnica, e não de pessoas. */
const CPF_A = '11144477735';
const CPF_B = '52998224725';
const CPF_C = '39053344705';
const CPF_D = '11122233396';

const PROFESSORES = [
  { nome: 'Brise Volet', slug: 'brise-volet' },
  { nome: 'Ana Diag', slug: 'ana-diag' },
];

const CABECALHO = 'nome;cpf;modalidade;professor\n';

/** Um KV de bolso — o mesmo duplo das outras bancadas. */
function kvFalso(inicial) {
  const dados = new Map(Object.entries(inicial || {}));
  return {
    async get(k) { return dados.has(k) ? dados.get(k) : null; },
    async put(k, v) { dados.set(k, String(v)); },
    async delete(k) { dados.delete(k); },
    async list({ prefix = '' } = {}) {
      return {
        keys: [...dados.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })),
        list_complete: true,
      };
    },
    bruto: dados,
  };
}

function envCom(kv) {
  return {
    ESCOLA_SLUG: 'breu',
    PADD_KV: kv,
    SENHA_ADMIN: '123',
    PROFESSOR_SLUG: 'brise-volet',
    PROFESSOR_NOME: 'Brise Volet',
    /* O GitHub não é chamado por nenhuma destas rotas — mas `acervo` recebe sempre um `fetch`, e um
     * duplo que rebente ao ser tocado é melhor do que um silêncio que esconde uma leitura a mais. */
    ASSETS: { fetch: async () => new Response('<html></html>', { status: 200 }) },
  };
}

/** Um pedido à escola, sem rede. */
async function pedir(env, caminho, metodo, corpo) {
  const req = new Request('https://breu.pessoas.dev' + caminho, {
    method: metodo || 'GET',
    ...(corpo ? { body: JSON.stringify(corpo), headers: { 'Content-Type': 'application/json' } } : {}),
  });
  const r = await bastidores.fetchSemRede(req, env);
  const tipo = r.headers.get('Content-Type') || '';
  const dados = /json/.test(tipo) ? await r.json().catch(() => ({})) : await r.text();
  return { status: r.status, dados, cabecalhos: r.headers };
}

const comSenha = (corpo) => Object.assign({ senhaDirecao: '123' }, corpo || {});

(async () => {
  /* ==================================================================================
   * A. A LEITURA DO FICHEIRO
   * ================================================================================== */
  console.log('A. A leitura do ficheiro: separador, aspas e cabeçalho');
  {
    const lido = nucleo.lerCsv(CABECALHO + 'Vavá;' + CPF_A + ';Balé clássico;Brise Volet;\n');
    conferir('o separador `;` do Excel em português é reconhecido', lido.separador === ';',
      lido.separador);
    /* A QUINTA CÉLULA VAZIA é o `;` final de um ficheiro antigo — o que trazia o motivo. O leitor
     * não julga: lê cinco células, e o que não é coluna é ignorado mais à frente. */
    conferir('…e a linha tem as colunas certas, e não uma',
      lido.linhas.length === 2 && lido.linhas[1].length === 5, lido.linhas);

    const comVirgula = nucleo.lerCsv('nome,cpf,modalidade,professor\nVavá,' + CPF_A
      + ',Balé clássico,Brise Volet\n');
    conferir('a vírgula também é um separador',
      comVirgula.separador === ',' && comVirgula.linhas[1].length === 4,
      { separador: comVirgula.separador, linha: comVirgula.linhas[1] });

    /* O NOME COM `;` DENTRO — é a razão de o leitor ser de aspas e não um `split`. Uma aluna
     * chamada «Vavá; a pequena» não pode virar duas colunas. */
    const comAspas = nucleo.lerCsv(CABECALHO + '"Vavá; a pequena";' + CPF_A
      + ';Balé clássico;Brise Volet;\n');
    conferir('as aspas protegem um `;` dentro do nome',
      comAspas.linhas[1][0] === 'Vavá; a pequena' && comAspas.linhas[1].length === 5,
      comAspas.linhas[1]);
    const duasAspas = nucleo.lerCsv(CABECALHO + '"Vavá ""a"" pequena";' + CPF_A
      + ';Balé clássico;Brise Volet;\n');
    conferir('…e `""` é uma aspa, não o fim do campo',
      duasAspas.linhas[1][0] === 'Vavá "a" pequena', duasAspas.linhas[1]);

    const mapa = nucleo.mapearCabecalho(['Aluno', 'Documento', 'Curso', 'Professor(a)']);
    conferir('o cabeçalho da escola é traduzido: aluno → nome, documento → cpf, curso → modalidade',
      mapa.nome === 0 && mapa.cpf === 1 && mapa.modalidade === 2 && mapa.professor === 3
      && mapa.motivo === undefined, mapa);
    /* O MOTIVO SAIU (03/12/2026) — «ele só existe como elemento da edição ou do ajuste da
     * derivação […] não faz parte do criar aluna». E um ficheiro que ainda o traga não é recusado:
     * a coluna é simplesmente ignorada, porque as colunas são lidas pelo nome. */
    const comMotivoVelho = nucleo.mapearCabecalho(['Nome', 'CPF', 'Modalidade', 'Professor', 'Motivo']);
    conferir('…e uma coluna «Motivo» a mais é IGNORADA, e não recusada (o ficheiro antigo ainda entra)',
      comMotivoVelho.motivo === undefined && comMotivoVelho.nome === 0, comMotivoVelho);
    const semAcento = nucleo.mapearCabecalho(['Nome', 'CPF', 'Modalidade de aula', 'Professor']);
    conferir('…e «Modalidade de aula» também é a coluna da modalidade',
      semAcento.modalidade === 2, semAcento);

    const bom = nucleo.modeloDoCsv();
    /* CINCO DESDE 10/12/2026 — o telefone entrou no modelo. Ele NÃO é exigido na carga (os ficheiros
     * que as escolas já têm não trazem a coluna), mas o modelo que a casa entrega tem de o pedir:
     * um modelo que omite um campo que a ficha pede ensina a escola a não o preencher. */
    conferir('o modelo traz as CINCO colunas, com o separador do Excel',
      bom === 'nome;cpf;modalidade;professor;telefone\n', JSON.stringify(bom));

    /* E A COLUNA NOVA É LIDA COM OS NOMES QUE A ESCOLA ESCREVE — «celular», «whatsapp», «fone». */
    const comFone = nucleo.mapearCabecalho(['Nome', 'CPF', 'Modalidade', 'Professor', 'Celular']);
    conferir('…e «Celular» é a coluna do telefone', comFone.telefone === 4, comFone);
  }

  /* ==================================================================================
   * B. A DECISÃO LINHA A LINHA
   * ================================================================================== */
  console.log('B. A decisão: o que entra, o que já estava, o que não pode entrar');
  {
    const csv = CABECALHO
      + 'Vavá;' + CPF_A + ';Balé clássico;Brise Volet\n'                        // 2 — entra
      + 'Tami;' + CPF_B + ';Jazz;Ana Diag\n'                                    // 3 — entra
      + 'Zeca;' + CPF_C + ';Balé clássico;Brise Volet\n'                        // 4 — entra
      + 'SemModalidade;' + CPF_D + ';Forró;Brise Volet\n'                       // 5 — modalidade não existe
      + 'SemProfessor;11144477736;Balé clássico;Fulano de Tal\n';               // 6 — professor não existe

    const plano = nucleo.analisar({
      csv, modalidades: MODALIDADES.modalidades, professores: PROFESSORES,
      alunas: [], capacidade: Infinity, maximoDeLinhas: 5000,
    });
    conferir('o plano é aceite e conta as três que entram', plano.ok && plano.resumo.novas === 3,
      plano.resumo);
    conferir('…e diz que a modalidade «Forró» não existe, com o número da linha',
      plano.recusadas.some((r) => r.linha === 5 && /Forró/.test(r.motivo)),
      plano.recusadas);
    conferir('…e diz que «Fulano de Tal» não é professor desta escola, nomeando-o',
      plano.recusadas.some((r) => r.linha === 6 && /Fulano de Tal/.test(r.motivo)
        && /professor/i.test(r.motivo)), plano.recusadas);
    conferir('…e NENHUMA aceita carrega motivo — o criar não justifica',
      plano.aceitas.every((a) => !('motivo' in a)), plano.aceitas);
    conferir('…e a modalidade é guardada pelo NOME do catálogo, não pelo texto da escola',
      (plano.aceitas[0] || {}).modalidade === 'Balé clássico'
      && (plano.aceitas[0] || {}).modalidadeId === 'bale-classico', plano.aceitas[0]);

    /* AS RECUSAS DE FORMA — cada uma com a sua razão, e todas sem derrubar o ficheiro. */
    const torto = nucleo.analisar({
      csv: CABECALHO
        + ';' + CPF_A + ';Balé clássico;Brise Volet;\n'                // sem nome
        + 'SemCpf;;Balé clássico;Brise Volet;\n'                        // sem CPF
        + 'Curto;123;Balé clássico;Brise Volet;\n'                      // CPF com 3 dígitos
        + 'Repetido;11111111111;Balé clássico;Brise Volet;\n'           // CPF repetido
        + 'SemProf;' + CPF_B + ';Balé clássico;;\n',                    // sem professor
      modalidades: MODALIDADES.modalidades, professores: PROFESSORES,
      alunas: [], capacidade: Infinity, maximoDeLinhas: 5000,
    });
    conferir('a linha sem nome é recusada, e diz que falta o nome',
      torto.recusadas.some((r) => r.linha === 2 && /nome/i.test(r.motivo)), torto.recusadas);
    conferir('a linha sem CPF é recusada', torto.recusadas.some((r) => r.linha === 3), torto.recusadas);
    /* «CARACTERES» E NÃO «DÍGITOS» (12/12/2026): o CPF passou a admitir o formato alfanumérico, e
     * uma mensagem que pedisse «11 dígitos» a quem colou um CPF de letras mandaria corrigir o que
     * está certo. A recusa é a mesma — a linha de três posições continua fora —, e o que muda é a
     * palavra que diz porquê. */
    conferir('o CPF de três caracteres é recusado, e o motivo diz que tem de ter onze',
      torto.recusadas.some((r) => r.linha === 4 && /11 caracteres/.test(r.motivo)), torto.recusadas);
    conferir('o CPF repetido é recusado', torto.recusadas.some((r) => r.linha === 5), torto.recusadas);
    conferir('a linha sem professor é recusada', torto.recusadas.some((r) => r.linha === 6),
      torto.recusadas);
    conferir('…e nenhuma delas entra', torto.resumo.novas === 0, torto.resumo);

    /* A CARGA REPETIDA. O mesmo ficheiro duas vezes diz «já estava», e não «erro». */
    const jaLa = [{ id: 'vava', apelido: 'Vavá', cpf: CPF_A }];
    const repetida = nucleo.analisar({
      csv: CABECALHO + 'Vavá;' + CPF_A + ';Balé clássico;Brise Volet;\n',
      modalidades: MODALIDADES.modalidades, professores: PROFESSORES,
      alunas: jaLa, capacidade: Infinity, maximoDeLinhas: 5000,
    });
    conferir('a aluna que já está na escola é IGNORADA, e não recusada',
      repetida.resumo.ignoradas === 1 && repetida.resumo.recusadas === 0, repetida.resumo);
    conferir('…e o motivo nomeia a aluna que já tem aquele CPF',
      /Vavá/.test(repetida.ignoradas[0].motivo), repetida.ignoradas);

    /* O APELIDO DE OUTRA PESSOA — a regra do cadastro um a um, que a carga não contorna. */
    const homonima = nucleo.analisar({
      csv: CABECALHO + 'Vavá;' + CPF_B + ';Balé clássico;Brise Volet;\n',
      modalidades: MODALIDADES.modalidades, professores: PROFESSORES,
      alunas: [{ id: 'vava', apelido: 'Vavá', cpf: CPF_A }], capacidade: Infinity,
      maximoDeLinhas: 5000,
    });
    conferir('o apelido de outra pessoa é recusado, e a frase diz porquê',
      homonima.recusadas.some((r) => /apelido «Vavá»/.test(r.motivo)
        && /outro/.test(r.motivo)), homonima.recusadas);

    /* O CPF REPETIDO DENTRO DO MESMO FICHEIRO — a segunda linha é a mesma pessoa duas vezes. */
    const dobro = nucleo.analisar({
      csv: CABECALHO + 'Vavá;' + CPF_A + ';Balé clássico;Brise Volet;\n'
        + 'Vavá B;' + CPF_A + ';Jazz;Ana Diag;\n',
      modalidades: MODALIDADES.modalidades, professores: PROFESSORES, alunas: [],
      capacidade: Infinity, maximoDeLinhas: 5000,
    });
    conferir('o mesmo CPF duas vezes no ficheiro: a segunda é recusada e aponta a linha da primeira',
      dobro.resumo.novas === 1 && dobro.recusadas.some((r) => r.linha === 3 && /linha 2/.test(r.motivo)),
      dobro.recusadas);

    /* O TETO DO PLANO — corta as que sobram, e não o ficheiro. */
    const comTeto = nucleo.analisar({
      csv: CABECALHO + 'A;' + CPF_A + ';Balé clássico;Brise Volet;\n'
        + 'B;' + CPF_B + ';Balé clássico;Brise Volet;\n',
      modalidades: MODALIDADES.modalidades, professores: PROFESSORES, alunas: [],
      capacidade: 1, motivoDoLimite: 'o plano desta escola permite 5 alunas.', maximoDeLinhas: 5000,
    });
    conferir('com um lugar só, entra a primeira e a segunda é recusada com o motivo do plano',
      comTeto.resumo.novas === 1
      && comTeto.recusadas.some((r) => r.linha === 3 && /plano desta escola/.test(r.motivo)),
      comTeto);

    /* SEM CABEÇALHO TAMBÉM SE LÊ — a primeira linha não é descartada às cegas. */
    const semCabecalho = nucleo.analisar({
      csv: 'Vavá;' + CPF_A + ';Balé clássico;Brise Volet;\n',
      modalidades: MODALIDADES.modalidades, professores: PROFESSORES, alunas: [],
      capacidade: Infinity, maximoDeLinhas: 5000,
    });
    conferir('um ficheiro sem cabeçalho lê a primeira linha como aluna, e não como título',
      semCabecalho.ok && semCabecalho.resumo.novas === 1 && semCabecalho.cabecalho === false,
      { ok: semCabecalho.ok, resumo: semCabecalho.resumo, cabecalho: semCabecalho.cabecalho });

    const semColuna = nucleo.analisar({
      csv: 'nome;cpf\nVavá;' + CPF_A + '\n', modalidades: MODALIDADES.modalidades,
      professores: PROFESSORES, alunas: [], capacidade: Infinity, maximoDeLinhas: 5000,
    });
    conferir('um ficheiro sem a coluna da modalidade é recusado INTEIRO, e a frase diz quais faltam',
      semColuna.ok === false && /modalidade/.test(semColuna.erro), semColuna.erro);

    /* A HABILITAÇÃO — O CASO DELA, com os nomes e a modalidade da importação real de 03/12/2026:
     * `Aluna A; 58513483052; Jazz; Cupe Bom`, e o Cupe Bom declara **só balé clássico**. O vínculo
     * entrou, e depois o formulário dizia «nenhum professor desta modalidade» — porque a lista do
     * campo é a dos professores que declaram a modalidade escolhida. Um vínculo que a interface não
     * consegue representar é o pior estado possível: o dado existe e ninguém o pode corrigir. */
    const CASO_DELA = {
      csv: 'nome;cpf;modalidade;professor\nAluna A;58513483052;Jazz;Cupe Bom\n',
      modalidades: MODALIDADES.modalidades,
      professores: [{ slug: 'cupe-bom', nome: 'Cupe Bom' }],
      alunas: [], capacidade: Infinity, maximoDeLinhas: 5000,
    };
    const semHabilitacao = nucleo.analisar(CASO_DELA);
    conferir('CONTROLO: sem a habilitação lida, o caso dela PASSA (é o estado de antes — «não sei»)',
      semHabilitacao.resumo.novas === 1, semHabilitacao.resumo);

    const recusaPorHabilitacao = nucleo.analisar(Object.assign({}, CASO_DELA,
      { habilitacoes: { 'cupe-bom': ['bale-classico'] } }));
    conferir('com a habilitação lida, a linha é RECUSADA — o professor não declara a modalidade',
      recusaPorHabilitacao.resumo.novas === 0 && recusaPorHabilitacao.resumo.recusadas === 1,
      recusaPorHabilitacao.resumo);
    const frase = (recusaPorHabilitacao.recusadas[0] || {}).motivo || '';
    conferir('…e a frase nomeia o professor, a modalidade pedida e a que ele declara',
      /Cupe Bom/.test(frase) && /Jazz/.test(frase) && /Balé clássico/.test(frase), frase);
    conferir('…e diz ONDE se resolve (Habilitações), em vez de só recusar',
      /Habilitações/.test(frase) && /Professores/.test(frase), frase);

    /* O NOME COMO A ESCOLA ESCREVE — e não o slug. «o usuário não sabe o que é slug.» */
    for (const escrito of ['Cupe Bom', 'cupe bom', 'CUPÊ BOM', 'cupê bom', 'cupe-bom']) {
      const r = nucleo.analisar(Object.assign({}, CASO_DELA, {
        csv: 'nome;cpf;modalidade;professor\nAluna A;58513483052;Balé clássico;' + escrito + '\n',
      }));
      conferir('o professor casa escrito como «' + escrito + '»', r.resumo.novas === 1, r.recusadas);
    }

    /* E «NÃO SEI» NÃO RECUSA: sem perfil lido, a linha entra — uma limitação do momento não pode
     * virar proibição de importar. É a regra do `modalidadeCasa` do formulário. */
    const semPerfil = nucleo.analisar(Object.assign({}, CASO_DELA,
      { habilitacoes: { 'cupe-bom': null } }));
    conferir('CONTROLO: um perfil que não se conseguiu ler («não sei») NÃO recusa',
      semPerfil.resumo.novas === 1, semPerfil.resumo);
    const outroProf = nucleo.analisar(Object.assign({}, CASO_DELA, {
      csv: 'nome;cpf;modalidade;professor\nAluna A;58513483052;Jazz;Ana Diag\n',
      professores: [{ slug: 'cupe-bom', nome: 'Cupe Bom' }, { slug: 'ana-diag', nome: 'Ana Diag' }],
      habilitacoes: { 'cupe-bom': ['bale-classico'], 'ana-diag': ['jazz'] },
    }));
    conferir('quem declara a modalidade é aceite, e o de outra pessoa não contamina',
      outroProf.resumo.novas === 1, outroProf.recusadas);

    const eclipse = nucleo.analisar({
      csv: '', modalidades: MODALIDADES.modalidades, professores: PROFESSORES, alunas: [],
      capacidade: Infinity, maximoDeLinhas: 5000,
    });
    conferir('um ficheiro vazio não inventa sucesso', eclipse.ok === false, eclipse.erro);
  }

  /* ==================================================================================
   * C. A ROTA
   * ================================================================================== */
  console.log('C. A rota: o modelo, a carga a escrever, e a fila dos e-mails');
  {
    const kv = kvFalso({
      'bastidores/breu/professores': JSON.stringify(PROFESSORES),
      'professores/brise-volet/contato': JSON.stringify({ email: 'bri@exemplo.test' }),
      'professores/ana-diag/contato': JSON.stringify({ email: 'ana@exemplo.test' }),
      'bastidores/breu/cadastro': JSON.stringify({ professorEmail: 'bri@exemplo.test' }),
      'bastidores/breu/alunas': JSON.stringify([]),
      'bastidores/breu/matriculas': JSON.stringify([]),
    });
    const env = envCom(kv);

    const modelo = await pedir(env, '/api/bastidores/alunas-importar/modelo');
    conferir('o modelo desce como ficheiro, e não como página',
      modelo.status === 200 && /attachment/.test(modelo.cabecalhos.get('Content-Disposition') || ''),
      modelo.cabecalhos.get('Content-Disposition'));
    conferir('…e o conteúdo é o cabeçalho que a carga lê, sem o motivo',
      String(modelo.dados).trim() === 'nome;cpf;modalidade;professor;telefone', modelo.dados);

    const semSenha = await pedir(env, '/api/bastidores/alunas-importar', 'POST', { csv: CABECALHO });
    conferir('sem a senha da direção, nada é importado',
      semSenha.status === 401 && semSenha.dados.ok === false, semSenha.dados);

    const carga = await pedir(env, '/api/bastidores/alunas-importar', 'POST', comSenha({
      csv: CABECALHO
        + 'Vavá;' + CPF_A + ';Balé clássico;Brise Volet;\n'
        + 'Tami;' + CPF_B + ';Jazz;Ana Diag;chegou agora\n'
        + 'SemProfessor;' + CPF_C + ';Circo;Ninguém Aqui;\n',
    }));
    conferir('a carga boa responde ok e diz que entraram duas',
      carga.status === 200 && carga.dados.ok && carga.dados.resumo.criadas === 2, carga.dados.resumo);
    conferir('…e NOMEIA a linha recusada, com a linha e o professor que não existe',
      carga.dados.recusadas.itens.some((r) => r.linha === 4 && /Ninguém Aqui/.test(r.motivo)),
      carga.dados.recusadas.itens);

    const registos = JSON.parse(kv.bruto.get('bastidores/breu/alunas') || '[]');
    const vinculos = JSON.parse(kv.bruto.get('bastidores/breu/matriculas') || '[]');
    conferir('o cadastro das alunas foi escrito, com apelido e CPF',
      registos.length === 2 && registos.some((r) => r.apelido === 'Vavá' && r.cpf === CPF_A), registos);
    conferir('…e cada aluna tem um id próprio (o apelido não é a identidade)',
      registos.every((r) => r.id && r.id !== r.apelido), registos.map((r) => r.id));
    conferir('…e os vínculos existem, com modalidade e professor — e SEM `motivoDoAjuste`',
      vinculos.length === 2 && vinculos.some((v) => v.aluna === 'Tami' && v.modalidade === 'Jazz'
        && v.professor === 'ana-diag') && vinculos.every((v) => !v.motivoDoAjuste), vinculos);
    conferir('…e o vínculo aponta para o id da aluna, e não só para o nome',
      vinculos.every((v) => v.alunaId && registos.some((r) => r.id === v.alunaId)), vinculos);

    /* A FILA — o que ela pediu: os e-mails DEPOIS. */
    const estado = await pedir(env, '/api/bastidores/importacao-emails');
    conferir('os dois pedidos de anamnese ficaram na fila, e não foram enviados na carga',
      estado.dados.pendentes === 2, estado.dados);
    conferir('…e a carga DIZ que ficaram na fila', carga.dados.resumo.filaDeEmails === 2,
      carga.dados.resumo);

    /* O PROFESSOR SEM E-MAIL não segura a carga, e o relatório diz o que falta fazer. */
    const kvSemEmail = kvFalso({
      'bastidores/breu/professores': JSON.stringify(PROFESSORES),
      'bastidores/breu/alunas': JSON.stringify([]),
      'bastidores/breu/matriculas': JSON.stringify([]),
    });
    const semEmail = await pedir(envCom(kvSemEmail), '/api/bastidores/alunas-importar', 'POST',
      comSenha({
        csv: CABECALHO + 'Zeca;' + CPF_C + ';Circo;Brise Volet;\n',
      }));
    conferir('o professor sem e-mail não impede a aluna de entrar',
      semEmail.dados.ok && semEmail.dados.resumo.criadas === 1, semEmail.dados.resumo);
    conferir('…mas o pedido dele vai para as falhas, com o nome do professor e o que fazer',
      semEmail.dados.resumo.falhasDeEmail === 1
      && /não tem e-mail/.test(semEmail.dados.emailsRecusados.itens[0].motivo),
      semEmail.dados.emailsRecusados);

    /* A CARGA REPETIDA, PELA ROTA — o mesmo ficheiro outra vez não duplica ninguém. */
    const outraVez = await pedir(env, '/api/bastidores/alunas-importar', 'POST', comSenha({
      csv: CABECALHO + 'Vavá;' + CPF_A + ';Balé clássico;Brise Volet;\n',
    }));
    conferir('a carga repetida diz «já estava» e não cria ninguém',
      outraVez.dados.ok && outraVez.dados.resumo.criadas === 0
      && outraVez.dados.resumo.ignoradas === 1, outraVez.dados.resumo);
    conferir('…e não duplica a aluna no cadastro',
      JSON.parse(kv.bruto.get('bastidores/breu/alunas')).length === 2,
      JSON.parse(kv.bruto.get('bastidores/breu/alunas')).length);

    /* A LIGAÇÃO DA HABILITAÇÃO NA ROTA — o caso dela, de ponta a ponta (03/12/2026).
     *
     * O defeito não estava só na regra: estava em NINGUÉM a ler. Por isso esta metade da prova não
     * chama o núcleo — chama a ROTA, com o repositório de mentira a responder o `perfil.json` do
     * `Cupe Bom` (só balé clássico). Se a rota deixar de passar a habilitação, esta asserção cai. */
    {
      const kvHab = kvFalso({
        'bastidores/breu/professores': JSON.stringify([
          { nome: 'Brise Volet', slug: 'brise-volet' },
          { nome: 'Cupe Bom', slug: 'cupe-bom' },
        ]),
        'bastidores/breu/alunas': JSON.stringify([]),
        'bastidores/breu/matriculas': JSON.stringify([]),
      });
      const envHab = Object.assign(envCom(kvHab), { GITHUB_TOKEN: 'gh-de-mentira' });
      const perfilDoCupe = { modalidades: ['bale-classico'] };
      const fetchVerdadeiro = globalThis.fetch;
      globalThis.fetch = async (url) => {
        const u = String(url);
        if (u.indexOf('/contents/professores/cupe-bom/perfil.json') !== -1) {
          return {
            ok: true, status: 200,
            json: async () => ({ content: Buffer.from(JSON.stringify(perfilDoCupe), 'utf8')
              .toString('base64'), sha: 'sha-perfil' }),
            text: async () => '',
          };
        }
        return { ok: false, status: 404, json: async () => ({}), text: async () => '' };
      };
      let comJazz;
      try {
        comJazz = await pedir(envHab, '/api/bastidores/alunas-importar', 'POST', comSenha({
          csv: 'nome;cpf;modalidade;professor\nAluna A;58513483052;Jazz;Cupe Bom\n',
        }));
      } finally { globalThis.fetch = fetchVerdadeiro; }

      conferir('A ROTA lê a habilitação: o caso dela é recusado com a frase que diz onde resolver',
        comJazz.dados.ok === true && comJazz.dados.resumo.criadas === 0
        && /não declara ensinar Jazz/.test((comJazz.dados.recusadas.itens[0] || {}).motivo || ''),
        comJazz.dados.recusadas);
      conferir('…e nada foi escrito — nem aluna, nem vínculo, nem fila de e-mail',
        JSON.parse(kvHab.bruto.get('bastidores/breu/alunas') || '[]').length === 0
        && JSON.parse(kvHab.bruto.get('bastidores/breu/matriculas') || '[]').length === 0
        && !kvHab.bruto.has('bastidores/breu/importacao-emails'), null);
    }

    /* O TETO DO PLANO CONSULTORIA — quatro activas num plano de cinco dão lugar a uma. */
    const LIMITE = Number((PLANOS.consultoria.limites || {}).alunas);
    const quatro = ['Ana A', 'Ana B', 'Ana C', 'Ana D'].map((apelido, i) => ({
      id: 'ana-' + i, apelido, cpf: '0000000000' + i,
    }));
    const kvCheio = kvFalso({
      'bastidores/breu/professores': JSON.stringify(PROFESSORES),
      /* O REGIME VEM DO `plano`, e não do `estado`: `regimeDoContrato` lê `plano`/`assinatura`.
       * Um contrato com `estado: consultoria` e sem plano é uma ASSINATURA, e a carga deixaria
       * passar tudo — que é o que esta metade da prova tem de apanhar. */
      'bastidores/breu/comercial': JSON.stringify({ estado: 'ativa', plano: 'consultoria' }),
      'bastidores/breu/alunas': JSON.stringify(quatro),
      'bastidores/breu/matriculas': JSON.stringify([]),
    });
    const cheio = await pedir(envCom(kvCheio), '/api/bastidores/alunas-importar', 'POST', comSenha({
      csv: CABECALHO + 'Nova Um;' + CPF_A + ';Balé clássico;Brise Volet;\n'
        + 'Nova Dois;' + CPF_B + ';Balé clássico;Brise Volet;\n',
    }));
    conferir('no plano consultoria a carga respeita o teto: entra o que cabe, o resto é recusado',
      cheio.dados.ok && cheio.dados.resumo.criadas === Math.max(0, LIMITE - quatro.length)
      && cheio.dados.resumo.recusadas === 1, cheio.dados.resumo);

    /* SEM CHAVE DO CORREIO, A FILA NÃO SE ESGOTA. Um lote enviado num Worker sem a chave não pode
     * registar «não saiu» para todas e apagar a fila — isso perderia o pedido de cada aluna. */
    const semChave = await pedir(env, '/api/bastidores/importacao-emails/enviar', 'POST',
      comSenha({}));
    conferir('sem RESEND_API_KEY o envio PARA, e a fila fica intacta',
      semChave.dados.ok === false && semChave.dados.configuracaoEmFalta === true
      && semChave.dados.restantes === 2, semChave.dados);
    const aindaLa = await pedir(env, '/api/bastidores/importacao-emails');
    conferir('…e os dois pedidos continuam na fila depois da tentativa',
      aindaLa.dados.pendentes === 2, aindaLa.dados);
  }

  /* ==================================================================================
   * D. A PÁGINA
   * ================================================================================== */
  console.log('D. A página: o botão discreto, o campo escondido e a caixa do relatório');
  {
    const usos = { professores: new Set(), turmas: new Set(), termos: new Set(), planos: 0 };
    const REGISTOS = [{ id: 'vava', apelido: 'Vavá', cpf: CPF_A }];
    const html = bastidores.paginaProducao('breu', {}, PROFESSORES, ['Vavá'], 'Brise Volet',
      'brise-volet', [], [], {}, [], [], [], usos, null, null, [], new Set(), {}, [], null,
      REGISTOS, []);

    conferir('o botão existe, e é a peça do botão (nada de desenho novo)',
      /<button[^>]*class="acao secundario pequena"[^>]*id="alunas-importar"/.test(html)
      || /<button[^>]*id="alunas-importar"[^>]*class="acao secundario pequena"/.test(html), null);
    conferir('…e está DENTRO da secção das alunas', (() => {
      const i = html.indexOf('id="sec-alunas"');
      const j = html.indexOf('id="alunas-importar"');
      return i !== -1 && j > i && j < html.indexOf('id="sec-turmas"');
    })(), null);
    conferir('…e vem DEPOIS da lista, no fim da coluna — o canto direito, pouco acima do rodapé',
      html.indexOf('id="lista-alunas"') < html.indexOf('id="alunas-importar"'), null);
    conferir('o campo do ficheiro nasce escondido e aceita CSV',
      /<input[^>]*type="file"[^>]*id="alunas-importar-arquivo"[^>]*accept="\.csv[^"]*"[^>]*hidden/.test(html),
      null);
    conferir('a caixa do relatório existe e é o `.res` da casa',
      /<div class="res"[^>]*data-res="importacao"[^>]*id="alunas-importacao-relatorio"/.test(html)
      || /<div class="res"[^>]*id="alunas-importacao-relatorio"[^>]*data-res="importacao"/.test(html),
      null);
    conferir('o «modelo» desce por um link de descarga, para a escola saber o formato',
      /<a[^>]*href="\/api\/bastidores\/alunas-importar\/modelo"[^>]*download=/.test(html), null);
    conferir('o script da carga é emitido uma vez só',
      (html.match(/producao:carga-de-alunas/g) || []).length === 1,
      (html.match(/producao:carga-de-alunas/g) || []).length);
    conferir('…e aponta às duas rotas que fazem o trabalho',
      html.indexOf('/api/bastidores/alunas-importar"') !== -1
      && html.indexOf('/api/bastidores/importacao-emails/enviar') !== -1, null);
  }

  /* ==================================================================================
   * E. O CLIENTE A CORRER
   * ================================================================================== */
  console.log('E. O cliente a correr: o ficheiro escolhido, o relatório e o envio em lotes');
  {
    let JSDOM, VirtualConsole;
    try { ({ JSDOM, VirtualConsole } = require('jsdom')); } catch (erro) { JSDOM = null; }
    if (!JSDOM) {
      naoMedido('o cliente a correr');
    } else {
      const usos = { professores: new Set(), turmas: new Set(), termos: new Set(), planos: 0 };
      const html = bastidores.paginaProducao('breu', {}, PROFESSORES, ['Vavá'], 'Brise Volet',
        'brise-volet', [], [], {}, [], [], [], usos, null, null, [], new Set(), {}, [], null,
        [{ id: 'vava', apelido: 'Vavá', cpf: CPF_A }], []);

      /* O SERVIDOR DE MENTIRA: registamos o que foi pedido e respondemos o que a prova manda. */
      let pedidos = [];
      let respostaDaCarga = null;
      let fila = { pendentes: 0 };
      let avisos = [];
      const respostasDoEnvio = [];
      const vc = new VirtualConsole();
      const problemas = [];
      vc.on('jsdomError', (e) => { if (!/Not implemented/.test(e.message)) problemas.push(e.message); });
      vc.on('error', (...a) => problemas.push(a.join(' ')));

      const dom = new JSDOM(html.replace(/<script src="[^"]*"><\/script>/g, ''), {
        runScripts: 'dangerously', url: 'https://breu.pessoas.dev/bastidores/producao',
        pretendToBeVisual: true, virtualConsole: vc,
        beforeParse(w) {
          w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {},
            addListener() {}, removeListener() {} });
          w.confirm = () => true;
          w.alert = () => {};
          w.fetch = (u, o) => {
            const url = String(u);
            pedidos.push({ url, metodo: (o && o.method) || 'GET', corpo: o && o.body });
            let corpo = { ok: true };
            if (url.indexOf('/importacao-emails/enviar') !== -1) {
              const proximo = respostasDoEnvio.shift() || { enviados: 0, restantes: 0, terminada: true };
              corpo = Object.assign({ ok: true, falhas: [] }, proximo);
            } else if (url.indexOf('/importacao-emails') !== -1) {
              corpo = Object.assign({ ok: true, enviados: 0, falhas: 0, terminada: !fila.pendentes }, fila);
            } else if (url.indexOf('/alunas-importar') !== -1) {
              corpo = respostaDaCarga || { ok: true, resumo: {} };
            }
            return Promise.resolve({
              ok: true, status: 200,
              json: () => Promise.resolve(corpo), text: () => Promise.resolve(JSON.stringify(corpo)),
            });
          };
        },
      });

      const win = dom.window;
      const doc = win.document;
      const espera = (ms) => new Promise((r) => win.setTimeout(r, ms));
      await espera(400);

      /* OS AVISOS OBSERVAM-SE DEPOIS DA PÁGINA CARREGAR, e não antes.
       *
       * `avisar` e `avisarDepoisDaRecarga` são declaradas pelo script grande da página, que corre
       * ao analisar o documento — uma troca feita no `beforeParse` é simplesmente substituída por
       * elas. A armadilha custou uma metade desta prova: as asserções do aviso reprovavam com a
       * lista vazia, e a lista estava vazia porque o duplo tinha sido apagado, não porque o código
       * não avisou. Depois do `load` a atribuição vale. */
      win.avisar = (tipo, texto) => { avisos.push([tipo, texto]); };
      win.avisarDepoisDaRecarga = (tipo, texto) => { avisos.push([tipo, texto]); };

      const botao = doc.getElementById('alunas-importar');
      const campo = doc.getElementById('alunas-importar-arquivo');
      const alvo = doc.getElementById('alunas-importacao-relatorio');
      conferir('o botão e o campo estão ligados pelo script (nenhum erro de script na página)',
        Boolean(botao) && Boolean(campo) && Boolean(alvo) && problemas.length === 0,
        problemas.slice(0, 2));

      /* O FICHEIRO ESCOLHIDO. O jsdom não abre a janela do sistema: o `change` é disparado à mão
       * com um ficheiro falso que só tem o que o script usa — `size` e `text()`. */
      const escolher = async (conteudo, nome) => {
        Object.defineProperty(campo, 'files', {
          configurable: true,
          value: [{ name: nome || 'alunas.csv', size: conteudo.length, text: async () => conteudo }],
        });
        campo.dispatchEvent(new win.Event('change', { bubbles: true }));
        await espera(120);
      };

      /* 1. A CARGA QUE DÁ ERRADO — nenhuma linha entra, e a tela diz porquê, sem recarregar. */
      respostaDaCarga = {
        ok: true,
        resumo: { total: 2, criadas: 0, ignoradas: 0, recusadas: 1, filaDeEmails: 0, falhasDeEmail: 0 },
        recusadas: { itens: [{ linha: 2, motivo: 'a modalidade «Forró» não existe no sistema' }],
          truncado: false },
        ignoradas: { itens: [], truncado: false },
      };
      pedidos = [];
      await escolher(CABECALHO + 'Zeca;' + CPF_C + ';Forró;Brise Volet;\n');
      const deCarga = pedidos.filter((p) => p.url.indexOf('/alunas-importar') !== -1);
      conferir('o ficheiro escolhido parte para o servidor, num `POST`, com o texto todo',
        deCarga.length === 1 && deCarga[0].metodo === 'POST'
        && JSON.parse(deCarga[0].corpo).csv.indexOf('Zeca') !== -1, deCarga.map((p) => p.url));
      conferir('…e o relatório diz que nenhuma entrou e qual foi a linha recusada',
        alvo && /Nenhuma aluna entrou/.test(alvo.textContent)
        && /linha 2/.test(alvo.textContent) && /Forró/.test(alvo.textContent),
        alvo && alvo.textContent);
      conferir('…e a caixa fica em estado de ERRO, porque nada entrou',
        alvo && /res erro/.test(alvo.className), alvo && alvo.className);

      /* 2. A CARGA COM SUCESSO — recarrega (é o que faz a lista mostrar o que entrou) e deixa o
       *    relatório guardado para a página seguinte o pintar. */
      respostasDoEnvio.length = 0;
      fila = { pendentes: 3 };
      respostasDoEnvio.push({ enviados: 3, restantes: 0, terminada: true });
      respostaDaCarga = {
        ok: true,
        resumo: { total: 3, criadas: 2, ignoradas: 1, recusadas: 0, filaDeEmails: 3, falhasDeEmail: 0 },
        recusadas: { itens: [], truncado: false },
        ignoradas: { itens: [{ linha: 4, motivo: 'o CPF já é da aluna «Vavá», que está nesta escola' }],
          truncado: false },
      };
      avisos = [];
      pedidos = [];
      await escolher(CABECALHO + 'Vavá;' + CPF_A + ';Balé clássico;Brise Volet;\n');
      const guardado = win.sessionStorage.getItem('producao:carga-de-alunas');
      conferir('a carga com sucesso guarda o relatório para a página seguinte o mostrar',
        Boolean(guardado) && JSON.parse(guardado).resumo.criadas === 2, guardado && guardado.slice(0, 60));
      conferir('…e o aviso que atravessa a recarga diz quantas entraram',
        avisos.some((a) => /2 alunas entraram/.test(a[1])), avisos);

      /* 3. A PÁGINA SEGUINTE. O relatório guardado é pintado, e a fila começa a esvaziar. */
      const dom2 = new JSDOM(html.replace(/<script src="[^"]*"><\/script>/g, ''), {
        runScripts: 'dangerously', url: 'https://breu.pessoas.dev/bastidores/producao',
        pretendToBeVisual: true, virtualConsole: vc,
        beforeParse(w) {
          w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {},
            addListener() {}, removeListener() {} });
          w.confirm = () => true; w.alert = () => {};
          /* A fila do SERVIDOR: cada `/enviar` consome o que está, e as duas chamadas devolvem o
           * que o servidor devolveria — a primeira leva, e a última diz que terminou. */
          let restantes = 3;
          w.fetch = (u, o) => {
            const url = String(u);
            pedidos.push({ url, metodo: (o && o.method) || 'GET' });
            let corpo = { ok: true };
            if (url.indexOf('/importacao-emails/enviar') !== -1) {
              const leva = Math.min(2, restantes);
              restantes -= leva;
              corpo = { ok: true, enviados: leva, restantes, terminada: restantes === 0, falhas: [] };
            } else if (url.indexOf('/importacao-emails') !== -1) {
              corpo = { ok: true, pendentes: restantes, enviados: 0, falhas: 0, terminada: restantes === 0 };
            }
            return Promise.resolve({
              ok: true, status: 200,
              json: () => Promise.resolve(corpo), text: () => Promise.resolve(JSON.stringify(corpo)),
            });
          };
          /* O `sessionStorage` do jsdom nasce vazio em cada documento; o relatório é reposto à mão,
           * como o navegador o teria guardado. */
          w.sessionStorage.setItem('producao:carga-de-alunas', JSON.stringify(respostaDaCarga));
        },
      });
      const win2 = dom2.window;
      win2.avisar = (tipo, texto) => { avisos.push([tipo, texto]); };
      const doc2 = win2.document;
      const alvo2 = doc2.getElementById('alunas-importacao-relatorio');
      await new Promise((r) => win2.setTimeout(r, 400));
      await new Promise((r) => win2.setTimeout(r, 400));

      conferir('o relatório da carga anterior aparece na página seguinte',
        alvo2 && /Entraram 2 alunas/.test(alvo2.textContent), alvo2 && alvo2.textContent);
      conferir('…e diz também a linha que já estava, com o nome da aluna',
        alvo2 && /linha 4/.test(alvo2.textContent) && /Vavá/.test(alvo2.textContent),
        alvo2 && alvo2.textContent);
      conferir('…e o relatório guardado é consumido (não reaparece na visita seguinte)',
        win2.sessionStorage.getItem('producao:carga-de-alunas') === null,
        win2.sessionStorage.getItem('producao:carga-de-alunas'));

      const envios = pedidos.filter((p) => p.url.indexOf('/importacao-emails/enviar') !== -1);
      conferir('a fila é esvaziada em LOTES, um pedido de cada vez, e não tudo num só',
        envios.length === 2 && envios.every((p) => p.metodo === 'POST'), envios.length);
      conferir('…e o aviso final diz quantos pedidos seguiram',
        avisos.some((a) => /3 seguiram/.test(a[1])), avisos);

      /* 4. O ENVIO QUE NÃO PÔDE SER FEITO — a fila fica, e a tela diz onde ela está. */
      const dom3 = new JSDOM(html.replace(/<script src="[^"]*"><\/script>/g, ''), {
        runScripts: 'dangerously', url: 'https://breu.pessoas.dev/bastidores/producao',
        pretendToBeVisual: true, virtualConsole: vc,
        beforeParse(w) {
          w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {},
            addListener() {}, removeListener() {} });
          w.confirm = () => true; w.alert = () => {};
          w.fetch = (u) => {
            const url = String(u);
            const corpo = url.indexOf('/importacao-emails/enviar') !== -1
              ? { ok: false, configuracaoEmFalta: true, erro: 'este Worker não tem a chave do correio',
                pendentes: 2, restantes: 2, terminada: false, falhas: [] }
              : { ok: true, pendentes: 2, enviados: 0, falhas: 0, terminada: false };
            return Promise.resolve({
              ok: true, status: 200,
              json: () => Promise.resolve(corpo), text: () => Promise.resolve(JSON.stringify(corpo)),
            });
          };
        },
      });
      const win3 = dom3.window;
      const doc3 = win3.document;
      await new Promise((r) => win3.setTimeout(r, 500));
      const alvo3 = doc3.getElementById('alunas-importacao-relatorio');
      conferir('sem a chave do correio, a tela diz que os pedidos pararam e onde estão',
        alvo3 && /pararam/.test(alvo3.textContent) && /Volte a esta página/.test(alvo3.textContent),
        alvo3 && alvo3.textContent);
      conferir('…e NÃO promete que foram enviados', alvo3 && !/seguiram/.test(alvo3.textContent),
        alvo3 && alvo3.textContent);
    }
  }

  console.log('');
  console.log(ok + ' ok, ' + ko + ' falhas');
  process.exit(ko ? 1 : 0);
})();

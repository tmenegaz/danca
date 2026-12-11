/* ============================================================================
 * lib-vistas.js — AS VISTAS do ciclo (os entregáveis derivados), em UMA definição.
 *
 * POR QUE ESTA LIB EXISTE. Os builders das vistas — o caderno, o relatório pós-aula, o
 * acompanhamento por aluna, o guia de observação e a musicalidade — nasceram dentro do
 * `formulario.html` do experimento `captura-json`. Na migração decidida em 20/09/2026 as
 * vistas passam a ser GERADAS, e quem gera é o GERADOR (Node), não só o formulário
 * (browser). Duas cópias dos builders divergiriam na primeira regra nova: é a mesma classe
 * de erro que criou o `lib-fontes.sh` e a `lib-extracao-md.js`. Então eles saem daqui para
 * uma definição só, consumida pelos dois.
 *
 * O QUE ELA É, E O QUE NÃO É:
 *   · recebe DADOS e devolve MARKDOWN — quem imprime é o caller;
 *   · NÃO lê o relógio, NÃO lê o DOM, NÃO guarda estado: dada a mesma entrada, a saída é a
 *     mesma, sempre (rodar duas vezes tem de dar o mesmo texto);
 *   · o carimbo de geração é OPCIONAL: quem passa `prov` ganha a linha "gerado: …"; quem não
 *     passa — o gerador, que precisa de saída determinística — não ganha linha nenhuma. É a
 *     regra do projeto: nada de `data_geracao` aqui dentro.
 *
 * A INTERFACE (um objeto por vista, para os nomes dizerem de onde vem cada coisa):
 *
 *   Vistas.caderno({ meta, dados, aulas, prov })
 *   Vistas.relatorio({ meta, dados, aulas, prov })            // UMA aula: `aulas[0]`
 *   Vistas.acompanhamento({ meta, dados, aluna, aulas, prov })
 *   Vistas.guia({ meta, po, plano, aula, prov })              // as duas ENTRADAS + a aula
 *   Vistas.musicalidade({ meta, po, plano, prov })
 *
 *   `meta` = o ciclo (id, escola, duracao_min); `dados` = o JSON do ciclo;
 *   `po` / `plano` = os JSONs das entradas; `prov` = a proveniência (arquivo, por, em, ajuste).
 *
 * E `Vistas.helpers` expõe as peças puras (a formatação, a junção de linha quebrada, o balanço
 * da entrada) para o caller que já as usava fora dos builders.
 *
 * O CÓDIGO FOI MOVIDO, NÃO REESCRITO: os blocos saíram do `formulario.html` por recorte, e o que
 * mudou foi o essencial — o carimbo virou opcional e a interface virou objeto.
 * ========================================================================== */
'use strict';
// A proveniência é UMA linha, e é a mesma na tela e dentro do arquivo:
// "gerado: <arquivo>, por <quem> às <hora> de <data>". Nada de campos no front-matter.
const linhaGerado = (arquivo, por, em) => `gerado: ${arquivo}, por ${por} às ${em}`;
// ------------------------------------------------------------------ gerar .md
// O arquivo é o espelho do FILTRO, não da página aberta: é o entregável. E todo
// documento sai com proveniência: o que foi gerado, por quem e quando.
function mdCel(v) { return v === undefined || v === null || v === '' ? '—' : String(v); }
// Valor de YAML entre aspas duplas: uma aspa de dentro vira apóstrofo, em vez de quebrar.
const mdY = (v) => `"${String(v).replace(/"/g, "'")}"`;
// O bloco que entra no documento: de onde veio, quando, quem e por quê — e o que mudou.
function mdAjuste(aj) {
  if (!aj) return [];
  const l = ['## Ajuste deste lançamento', '',
    `- **De:** \`${aj.de}\``,
    `- **Quando:** ${aj.em || '—'}`,
    `- **Quem ajustou:** ${aj.por || '—'}`,
    `- **Motivo:** ${aj.motivo || '—'}`, ''];
  // O que mudou vem do PRÓPRIO arquivo (gravado no ato do ajuste). Só quando ele não
  // traz isso — arquivo de antes desta regra — é que se busca o anterior; e, se nem isso,
  // declara-se a lacuna, em vez de inventar uma comparação.
  const itens = aj.gravadas || (aj.comparado
    ? aj.mudancas.map((m) => `${m.caminho}: ${mdCel(m.antes)} → ${mdCel(m.depois)}`)
    : null);
  if (!itens) {
    l.push('*(O lançamento anterior não está acessível — a comparação não foi feita.)*', '');
    return l;
  }
  if (!itens.length) {
    l.push('*(Nenhum campo mudou entre os dois lançamentos.)*', '');
    return l;
  }
  l.push('**O que foi ajustado:**', '');
  itens.slice(0, 40).forEach((t) => l.push(`- ${t}`));
  if (itens.length > 40) l.push(`- … e ${itens.length - 40} outra(s).`);
  l.push('');
  return l;
}
function mdSim(v) { return v === true ? 'sim' : v === false ? 'não' : '—'; }

// -------------------------------------------------- as colunas do CICLO (o config da captura)
// O que o ciclo observa vem do `captura-XX.json` — os blocos, o rótulo e a chave de cada coluna —,
// e o valor vem do JSON do ciclo. Estas funções substituem os nomes que estavam FIXOS aqui
// (`alinhamento · tempo · transferência · braço-perna` e `tônus · fadiga antes do previsto`): eram
// os do Duo, mentiam nos outros ciclos, e não deixavam a vista ver os blocos que o ciclo declara
// além da técnica e do funcional (a musicalidade, a linha de base, e o Par do Ritmos).
// ------------------------------------------------------- A CHAVE DE UM ITEM (06/11/2026)
/**
 * A CHAVE DE UM ITEM — a forma com que o índice de lançamentos o reconhece ENTRE AULAS.
 *
 * PORQUE EXISTE. O `rotulo` é redação e muda quando a redação muda; a `chave` é contrato e não
 * muda. É a mesma distinção que o schema da captura já declara à mão («a folha continua sendo a
 * fonte dos RÓTULOS; esta declaração é a autoridade sobre as CHAVES»). Só que os itens da linha de
 * base — os quatro aspectos do recorte do passo 4 — não estão nessa declaração: nascem do PO, a
 * cada ciclo, e não há quem os declare à mão. Sem chave, `marcas` do índice não encadeia nada: a
 * mesma marca em duas aulas seriam duas linhas sem nada em comum.
 *
 * A REGRA NÃO É NOVA — é a que o projeto já usa. Aplicada aos rótulos que a declaração do schema
 * traz, ela reproduz as 11 chaves declaradas, uma por uma (medido em
 * `experimentos/provar-indice-de-lancamentos.js`). É por isso que ela vive AQUI e não no
 * formulário: a página e o gerador usam a mesma função, e não há duas regras a divergir.
 *
 * O QUE ELA NÃO É: não é um `slug` de URL, não traduz, não abrevia. Só tira o acento, baixa a
 * caixa e troca o que não é letra nem algarismo por `_`. «1ª posição — braços» →
 * `1_posicao_bracos`.
 */
const chaveDoItem = (texto) => String(texto == null ? '' : texto)
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

/* O QUE DO CORPO NÃO SE MEDE NA AULA — porque o exercício já o mede (04/12/2026).
 *
 * PALAVRAS DELA, ao ver a ficha: «os batmans pendido, os burpees, os cordebrás, né? O en dehors.
 * Esses elementos que a gente tem lá na anamnese, eles não vão entrar no aspecto corpo, porque
 * eles já são observados, testados, aprimorados nos exercícios, né? Nos exercícios com o verbete.
 * […] Aqui na anamnese nós temos esses elementos aqui que são as cinco posições, uma visão geral,
 * não entram. […] Os elementos basilares, que é o tangível, passé, a meia ponta e a musicalidade,
 * também não. Os demais […] todos esses ficam. […] exceto do bloco 6, exceto musicalidade e
 * pulsação rítmica.»
 *
 * A REGRA É SOBRE A TELA, E VIVE AQUI PORQUE A TELA NÃO SABE LER O `motor/` (esta lib é carregada
 * pela página, pelo gerador e pelas provas — uma definição, três consumidores). Ela não mexe no
 * recorte gravado: o que a anamnese mediu continua medido e continua a ler-se no plano de
 * observação. O que ela diz é o que o LANÇAMENTO da aula pergunta — e o que ele pergunta é o que
 * o exercício ainda não mediu.
 *
 * PORQUE NÃO SE FILTRA PELO `bloco`. O recorte gravado não guarda o número do bloco; guarda o
 * `grupo`, que é o título do bloco na anamnese. A observação inicial é o grupo «Os elementos
 * basilares» (o que não se desmembra) e o grupo com o nome do elemento que se desmembra («as
 * cinco posições: uma visão geral») — e é só ela que fica de fora por inteiro. Do bloco 6 sai um
 * campo só, e ele é nomeado: «Musicalidade e pulsação rítmica».
 */
const GRUPOS_FORA_DO_CORPO = [/^os elementos basilares/i, /cinco posi/i];
const CAMPOS_FORA_DO_CORPO = new Set(['musicalidade-e-pulsacao-ritmica']);
const NOMES_FORA_DO_CORPO = new Set(['musicalidade e pulsacao ritmica']);

/** Um aspecto do corpo entra no formulário de lançamento? Ver `GRUPOS_FORA_DO_CORPO`. */
function noCorpoDoLancamento(campo) {
  if (!campo) return false;
  const grupo = String(campo.grupo || campo.dimensao || '');
  if (GRUPOS_FORA_DO_CORPO.some((re) => re.test(grupo))) return false;
  const id = String(campo.id || '').trim().toLowerCase();
  if (id && CAMPOS_FORA_DO_CORPO.has(id)) return false;
  const nome = String(campo.item || campo.nome || '').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  return !NOMES_FORA_DO_CORPO.has(nome);
}

// ---------------------------------------------------------------- AS MARCAS DA AULA (06/11/2026)
// `observado` — o que se marcou por EIXO ao fim da aula. Saem em lista porque é assim que se lê:
// o eixo, e o que aconteceu em cada item dele. O item em BRANCO não vira «nada»: vira «não
// observei», que é exactamente o que o formulário quer dizer com o vazio — e a diferença entre
// «não aconteceu» e «não vi» é o que separa o dado do silêncio.
const ROTULO_DO_EIXO = { corpo: 'Corpo', tecnica: 'Técnica', poiesis: 'Poiesis', poiese: 'Poiesis' };
const ROTULO_DA_MARCA = { ok: 'aconteceu', parcial: 'em parte', nao: 'não aconteceu',
  nao_vi: 'não vi', '': 'não observei' };
function linhasDoObservado(a) {
  const o = a && a.observado;
  if (!o || typeof o !== 'object' || Array.isArray(o)) return [];
  const linhas = [];
  Object.entries(o).forEach(([eixo, lista]) => {
    if (!Array.isArray(lista) || !lista.length) return;
    linhas.push(`- **${ROTULO_DO_EIXO[eixo] || eixo}:** ` + lista
      .map((x) => `${x && x.item ? x.item : '?'} — ${ROTULO_DA_MARCA[
        x && x.marca ? x.marca : ''] || (x && x.marca) || '—'}`).join(' · '));
  });
  return linhas;
}

// A MARCA DO «SURPREENDEU» (06/11/2026): `sim`/`nao`. A prosa de um lançamento anterior passa
// INTACTA, verbatim — ela é registro, e o que se traduz é a marca nova, não o que já estava dito.
/* AS QUATRO RESPOSTAS DA ALUNA (03/12/2026) — `aula.por_aluna`.
 *
 * O ânimo, o interesse, a harmonia e a surpresa deixaram de ser da turma: «isso é por aluno». O
 * leitor que os imprimia lia `condicoes_contorno`, e num ciclo novo encontra lá `null`. Esta
 * função é a ponte: devolve a lista de `{nome, animo, interesse, harmonia, surpreendeu,
 * surpreendeu_texto}` de quem esteve — vazia quando o ciclo é anterior à mudança. */
function respostasPorAluna(aula, dados) {
  const pa = (aula && aula.por_aluna) || {};
  const apelidos = (dados && dados.apelidos) || {};
  const presentes = Array.isArray(aula && aula.presentes) ? aula.presentes : [];
  return presentes.filter((k) => pa[k]).map((k) => Object.assign({ nome: apelidos[k] || k }, pa[k]));
}

const escalaDeCinco = (n) => (Number(n) >= 1 && Number(n) <= 5 ? Number(n) + '/5' : '');

function textoDaSurpresa(v) {
  const t = String(v == null ? '' : v).trim();
  if (t === 'sim') return 'Sim.';
  if (t === 'nao') return 'Não.';
  return t || '[Nada registrado nesta aula.]';
}

/* ═══ A MUSICALIDADE QUE SE REGISTA E NÃO SE IMPRIMIA (§2.2, 11/12/2026) ═════════════════════
 *
 * O QUE A MEDIÇÃO ENCONTROU: `dados.json`, aula 01, tem
 * `musicalidade: {vava: {sustentar_a_transferencia_com_musicalidade_e_controle_do_movimento:
 * "Precisa melhorar"}}`. E os três documentos que leem o registo — o relatório, o acompanhamento e o
 * caderno — imprimiam **zero** menções à musicalidade.
 *
 * A CAUSA, e é a mesma família da herança que se perdeu: **o documento percorre os BLOCOS da
 * captura** (`solo, barra, centro, expressao, linha_de_base`), e a captura da aula 01 **não declara
 * bloco de musicalidade**. O dado existe; o laço nunca o visita. Na aula 05 o bloco está declarado
 * (`Bloco 4 — Musicalidade`, `chave: 'musicalidade'`) e tudo funcionava — o que explica por que o
 * defeito não aparecia em todas as aulas e não se deu por ele.
 *
 * A CORRECÇÃO, e a escolha do sítio é o que a torna uma só: quando a captura **não** declara o bloco
 * e o dado **tem** marcas, o bloco é **composto a partir do próprio dado** — as colunas são as
 * chaves que lá estão, com o rótulo legível (`rotuloDoCampo`). Assim os três documentos o recebem
 * pela mesma porta, e não há três laços a divergir.
 *
 * **E É DECLARADO.** A secção diz que o bloco não vem da captura do ciclo: as colunas desta aula não
 * são as que o ciclo declara hoje, e quem comparar duas aulas tem de saber disso. Um bloco composto
 * em silêncio seria uma segunda convenção escondida — exactamente o que o §2.1 acabou de desfazer.
 */
function blocoDaMusicalidadeDoDado(aula) {
  const doDado = (aula && aula.musicalidade) || null;
  if (!doDado || typeof doDado !== 'object' || Array.isArray(doDado)) return null;
  const chaves = [];
  Object.keys(doDado).forEach((quem) => {
    const daPessoa = doDado[quem];
    if (!daPessoa || typeof daPessoa !== 'object' || Array.isArray(daPessoa)) return;
    Object.keys(daPessoa).forEach((k) => {
      const v = daPessoa[k];
      if (v === undefined || v === null || v === '') return;
      if (chaves.indexOf(k) === -1) chaves.push(k);
    });
  });
  if (!chaves.length) return null;
  return {
    chave: 'musicalidade',
    rotulo: 'Musicalidade',
    grao: 'aluna',
    tipo: 'tabela',
    colunas: chaves.map((k) => ({ chave: k, rotulo: rotuloDoCampo(k), tipo: 'rubrica' })),
    /* A MARCA QUE DIZ DE ONDE VEM — lida por quem imprime, e não pelo `blocosDaCaptura`. */
    compostoDoDado: true,
  };
}

const blocosDaCaptura = (captura, aula) => {
  const daCaptura = ((captura && Array.isArray(captura.blocos)) ? captura.blocos : [])
    .filter((b) => b && b.tipo === 'tabela' && b.chave);
  /* SEM `aula` O QUE SAI É A DECLARAÇÃO DO CICLO — e não é uma guarda, é a consequência: não há
   * dado de onde compor. É o que mantém os chamadores antigos (e as provas que só querem a
   * declaração) a medir o que mediam. E onde a captura já declara o bloco, a declaração manda. */
  if (daCaptura.some((b) => b.chave === 'musicalidade')) return daCaptura;
  const composto = blocoDaMusicalidadeDoDado(aula);
  return composto ? daCaptura.concat([composto]) : daCaptura;
};

/* ═══ AS DUAS CONVENÇÕES DE CHAVE, E A MARCA QUE SE PERDIA (§2.1, 11/12/2026) ═════════════════
 *
 * O DEFEITO, medido no ciclo real: o bloco `Solo` da aula 01 tem **6 marcas reais** no dado, e o
 * relatório que se entrega imprime `—` em todas as células.
 *
 * A CAUSA, lida nos ficheiros. O dado desta aula guarda a marca pelo **nome do exercício**
 * (`battement_jete`, `plie`, `releve`); a captura que o relatório percorre declara as colunas por
 * **exercício + notação** (`battement_jete_perna_5_5`, `releve_perna_ed_5`). Nenhuma casa — e o
 * mesmo ciclo tem as duas convenções: as aulas 01, 02 e 04 usam a antiga, as 05 e 06 a nova.
 *
 * «Isto não é cosmético — é perda de evidência no documento que se entrega. O professor lançou; o
 * relatório diz que não há nada.» (`PLANO-DOS-RELATORIOS.md` §2.1.)
 *
 * A REGRA, e o que ela NÃO faz:
 *
 *   1. **a chave exata vence** — é a convenção de hoje, e nada muda no que já casava;
 *   2. **sem chave exata, procura-se o EXERCÍCIO**: uma chave do dado que seja o prefixo da coluna,
 *      seguida de `_` (`battement_jete` → `battement_jete_perna_5_5`). Se houver mais do que uma, a
 *      **mais específica** ganha — senão duas colunas de exercícios diferentes disputavam a mesma
 *      marca por acidente de prefixo;
 *   3. **a marca herdada VAI MARCADA** (`origem: 'herdada'`), e o relatório imprime-a com o sinal e
 *      o aviso. Sem isso, a correcção trocava uma mentira por outra: o documento diria que se
 *      marcaram as duas notações de um exercício quando o registo só diz «o exercício».
 *
 * O QUE A HERANÇA NÃO É: não é inventar notação. O valor é o do professor, palavra por palavra; o
 * que a coluna acrescenta é a NOTAÇÃO que aquela aula não declarava — e o sinal `†` diz isso na
 * cara de quem lê, e a nota abaixo da tabela diz por palavras.
 */
const chaveExata = (objeto, chave) => Boolean(objeto && chave
  && Object.prototype.hasOwnProperty.call(objeto, chave));

/** A chave do dado que é o EXERCÍCIO de uma coluna — a mais específica, ou nenhuma. */
function exercicioDaColuna(daPessoa, coluna) {
  const alvo = String((coluna && coluna.chave) || '');
  if (!alvo || !daPessoa || typeof daPessoa !== 'object') return null;
  const candidatas = Object.keys(daPessoa)
    .filter((k) => k && alvo.indexOf(k + '_') === 0)
    .filter((k) => daPessoa[k] !== undefined && daPessoa[k] !== null && daPessoa[k] !== '')
    .sort((a, b) => b.length - a.length);
  return candidatas.length ? candidatas[0] : null;
}

/** A marca de UMA coluna: `{ valor, origem, de }` — `exata`, `herdada` ou `ausente`. */
function marcaDaColuna(daPessoa, coluna) {
  if (!daPessoa || typeof daPessoa !== 'object') return { valor: undefined, origem: 'ausente' };
  const chave = String((coluna && coluna.chave) || '');
  if (chaveExata(daPessoa, chave)) return { valor: daPessoa[chave], origem: 'exata' };
  const de = exercicioDaColuna(daPessoa, coluna);
  if (de) return { valor: daPessoa[de], origem: 'herdada', de };
  return { valor: undefined, origem: 'ausente' };
}

/**
 * AS CHAVES QUE NÃO SÃO DE COLUNA NENHUMA — para o relatório poder CONTAR o que não casou.
 *
 * Uma marca que não é de nenhuma coluna não se imprime (não há onde), e o §2.1 pede que se diga
 * quantas ficaram de fora. É o que separa «esta aula não tem marcas» de «tem, e a vista não as
 * encontrou» — a mesma família de erro do «sem apelido» nas fichas.
 */
function chavesSemColuna(aula, bloco, blocosDoCiclo) {
  const doBloco = (aula && aula[bloco.chave]) || null;
  if (!doBloco || bloco.grao === 'dupla' || Array.isArray(doBloco)) return [];
  const colunas = Array.isArray(bloco.colunas) ? bloco.colunas : [];
  /* A CHAVE QUE TEM CASA NOUTRO BLOCO NÃO ESTÁ «FORA» (11/12/2026). O anamnético desta aula
   * guarda o critério `sustentar_a_transferencia…` **duas vezes**: no bloco `solo`, ao lado dos
   * exercícios, e em `musicalidade`. Enquanto a musicalidade não se imprimia, o aviso — «não casam
   * com nenhuma coluna do ciclo, e por isso não se imprime aqui» — era verdade por acidente. A
   * partir do momento em que o bloco composto a imprime, o aviso passaria a mentir dentro do mesmo
   * documento: diria que não se imprime uma marca que está impressa três secções acima.
   * Continua a contar-se o que não tem casa nenhuma; o que passou a ter casa sai da conta. */
  const deOutros = new Set();
  (Array.isArray(blocosDoCiclo) ? blocosDoCiclo : [bloco]).forEach((outro) => {
    if (!outro || outro === bloco || outro.chave === bloco.chave) return;
    (Array.isArray(outro.colunas) ? outro.colunas : []).forEach((c) => deOutros.add(c.chave));
  });
  const herdadas = new Set();
  colunas.forEach((c) => {
    Object.keys(doBloco).forEach((quem) => {
      if (!chaveExata(doBloco[quem], c.chave)) {
        const de = exercicioDaColuna(doBloco[quem], c);
        if (de) herdadas.add(quem + '\u0000' + de);
      }
    });
  });
  const fora = [];
  Object.keys(doBloco).forEach((quem) => {
    const daPessoa = doBloco[quem];
    if (!daPessoa || typeof daPessoa !== 'object' || Array.isArray(daPessoa)) return;
    Object.keys(daPessoa).forEach((chave) => {
      if (colunas.some((c) => c.chave === chave)) return;
      if (deOutros.has(chave)) return;
      if (herdadas.has(quem + '\u0000' + chave)) return;
      const valor = daPessoa[chave];
      if (valor === undefined || valor === null || valor === '') return;
      fora.push({ quem, chave });
    });
  });
  return fora;
}

/**
 * Os pares `[rótulo da coluna, valor, origem]` de um bloco, para uma pessoa (ou para um par dela).
 * O terceiro elemento é NOVO (11/12/2026) e é opcional para quem só lê os dois primeiros: quem
 * imprime a marca escolhe se quer dizer que ela foi herdada do exercício.
 */
function marcasDaPessoa(aula, bloco, quem) {
  const doBloco = (aula && aula[bloco.chave]) || null;
  if (!doBloco) return [];
  if (bloco.grao === 'dupla') {
    const par = (Array.isArray(doBloco) ? doBloco : [])
      .find((p) => p && (p.p1 === quem || p.p2 === quem));
    return par ? bloco.colunas.map((c) => [c.rotulo, par[c.chave], 'exata']) : [];
  }
  const daPessoa = doBloco[quem];
  if (daPessoa === undefined || daPessoa === null) return [];
  // A linha de base revisitada tem uma marca POR ITEM do PO: ali o dado é uma LISTA de itens.
  if (Array.isArray(daPessoa)) return daPessoa.map((x) => [x.item, x.marca, 'exata']);
  return bloco.colunas.map((c) => {
    const m = marcaDaColuna(daPessoa, c);
    return [c.rotulo, m.valor, m.origem];
  });
}

/** O valor de uma marca, para texto: booleano vira sim/não; vazio vira `—`. */
const mdValor = (v) => (v === true ? 'sim' : v === false ? 'não' : mdCel(v));

/** A linha de um bloco como as vistas a imprimem: `- **Rótulo:** coluna valor · coluna valor`. */
function linhaDoBloco(aula, bloco, quem) {
  const marcas = marcasDaPessoa(aula, bloco, quem);
  if (!marcas.length) return null;
  return `- **${bloco.rotulo}:** ` + marcas.map(([r, v]) => `${r} ${mdValor(v)}`).join(' · ');
}

const SEM_CAPTURA = '[Preencher: o captura-XX.json do ciclo não chegou à vista — sem ele não se sabe'
  + ' o que este ciclo observa (blocos, colunas e chaves).]';
/* ═══ A RÉGUA DA TURMA NO DOCUMENTO (etapa 1 da Fase A, 11/12/2026) ══════════════════════════════
 *
 * O DEFEITO, e não é de texto: os documentos que o professor entrega imprimem as marcas — `Bom`,
 * `Precisa melhorar` — **sem dizer com que régua se mede**. Quem lê o papel não sabe se `Bom` é o
 * primeiro de três níveis ou de quatro, nem qual é o pior de todos. A informação existe: o plano do
 * ciclo declara-a em `reguaDaRubrica`, e o formulário já a lê para desenhar os campos. O documento
 * não a recebia, e uma escala sem escala lê-se como opinião.
 *
 * **A LISTA DE RECURSO DO FORMULÁRIO NÃO VEM PARA AQUI.** O formulário tem uma
 * (`Satisfatório · Razoável · Em desenvolvimento · Não se aplica`) porque não pode ficar sem campo
 * nenhum quando o ciclo não declara régua — é a diferença entre «esta turma mede assim» e «ninguém
 * declarou nada». No papel, essa lista seria uma afirmação sobre a turma: diria que ela mede por
 * níveis que ninguém declarou. Sem régua declarada, o documento **declara a lacuna**.
 */
const reguaDoPlano = (plano) => ((plano && plano.reguaDaRubrica) || [])
  .filter((x) => typeof x === 'string' && x.trim())
  .map((x) => x.trim());

function secaoDaRegua(plano, nivel) {
  const n = reguaDoPlano(plano);
  if (!n.length) {
    return [(nivel || '###') + ' A régua com que se mede', '',
      '[Preencher: a régua da turma — o plano deste ciclo não declara a seção «Régua da rubrica»,',
      'e os níveis não se inventam.]', ''];
  }
  return [(nivel || '###') + ' A régua com que se mede', '',
    `- ${n.join(' · ')}`, '',
    '> A régua é a da **turma**: vem do plano do ciclo, e as marcas deste documento são dela,',
    '> palavra por palavra.', ''];
}

/**
 * A LINHA DE BASE DO ACOMPANHAMENTO (§2.4, 11/12/2026).
 *
 * O DEFEITO, medido no documento entregue: o acompanhamento de uma aluna imprimia
 *
 *     ## Linha de base
 *     [Preencher: linha de base — vem do PO, que não está no JSON (ver §7.1 da arquitetura).]
 *
 * e o PO do ciclo **tem** a linha de base — quatro grupos, cada um com o que se observa. O texto era
 * verdadeiro quanto ao sítio (`dados.po` guarda o **id** do envelope, `po-20261204-0800`, e não o
 * PO), e por isso envelheceu mal: o defeito não era a frase, era ninguém ter dado o PO à vista. A
 * frase pedia em lacuna o que estava a um argumento de distância.
 *
 * Sem PO — chamador antigo, ciclo sem entrada — a lacuna continua, e continua DITA. O que muda é que
 * ela deixa de ser a única resposta possível.
 */
function secaoDaLinhaDeBaseDoAcompanhamento(po) {
  const base = dimensoesDe(po);
  if (!base.length) {
    return ['## Linha de base', '',
      '[Preencher: linha de base — o PO deste ciclo não chegou à vista, e ela não se inventa.]', ''];
  }
  const l = ['## Linha de base', ''];
  base.forEach((d) => {
    if (typeof d === 'string' && /^#{1,6}\s/.test(d)) {
      l.push('', d.replace(/\s*#+\s*$/, '').replace(/^#{1,6}\s+/, '#### '), '');
    } else {
      l.push(`- ${linhaDaBase(d)}`);
    }
  });
  l.push('', '> A linha de base é do **PO**, e não do registro: ela é o que já se sabia antes da aula, '
    + 'e o registro diz o que mudou em relação a ela.', '');
  return l;
}

function mdAcompanhamento(m, dados, chave, aulas, prov, captura, po, planoDoCiclo) {
  const nome = dados.apelidos[chave] || chave;
  const l = [
    '---',
    'projeto: Formação em Balé Clássico',
    'frente: Acompanhamento',
    `ciclo: ${mdY(m.id)}`,
    `escola: ${m.escola}`,
    `aluna: ${nome}`,
    `title: ${mdY(`Acompanhamento — ${nome}`)}`,
    '---', '',
    `# Acompanhamento — ${nome}`, '',
    ...linhasDeGeracao(prov),
    ...mdAjuste(prov && prov.ajuste),
    /* A NOTA DE PROVENIÊNCIA, E NÃO O AVISO DE EXPERIMENTO (06/11/2026). Aqui dizia «gerado
     * por um experimento — não é o gerador oficial, e os dados são fictícios». Era verdade
     * quando estas vistas nasceram no experimento; hoje quem as gera é o formulário do
     * lançamento, a partir do ciclo publicado, e o aviso passou a mentir sobre o documento que
     * o professor entrega. O que se declara é o que o documento é: uma vista descritiva do que
     * foi lançado, e não uma avaliação. */
    '> **Material do professor.** Vista descritiva do que foi lançado no ciclo — lê os dados,',
    '> não classifica e não conclui (P-06).', '',
    ...secaoDaLinhaDeBaseDoAcompanhamento(po),
    ...secaoDaRegua(planoDoCiclo, '##'),
    '## Linha do tempo', '',
  ];
  for (const k of aulas) {
    const a = dados.aulas[k];
    l.push(`### Aula ${k} — ${dataBr(a.data)}`, '');
    if (a.ausentes.includes(chave)) { l.push('Ausente — não há dado.', ''); continue; }
    const linhas = blocosDaCaptura(captura, a).map((b) => linhaDoBloco(a, b, chave)).filter(Boolean);
    if (linhas.length) l.push(...linhas); else l.push(SEM_CAPTURA);
    l.push(`- **Estado da aula:** ${a.relatorio.texto}`, '');
    if (String(a.relatorio.surpresas || '').trim()) {
      l.push(`> Surpreendeu: ${textoDaSurpresa(a.relatorio.surpresas)}`, '');
    }
  }
  const comDado = aulas.filter((k) => !dados.aulas[k].ausentes.includes(chave));
  const ultima = comDado[comDado.length - 1];
  l.push('## Estado atual', '');
  if (ultima) {
    const a = dados.aulas[ultima];
    l.push(`*(Última observação registrada — fonte: aula ${ultima}, de ${dataBr(a.data)}.)*`, '');
    const linhas = blocosDaCaptura(captura, a).map((b) => linhaDoBloco(a, b, chave)).filter(Boolean);
    if (linhas.length) l.push(...linhas, ''); else l.push(SEM_CAPTURA, '');
  } else {
    l.push('Nenhuma aula com dado para esta aluna no filtro.', '');
  }
  l.push('## Diferenças observadas em relação à linha de base', '');
  l.push('*(Descritivo. Não classifica: uma aula não é evolução — é estado.)*', '');
  l.push('[Preencher: a comparação depende da linha de base, que vem do PO.]');
  return l.join('\n');
}
// O caderno de ciclo — `cadernos/ciclo-NN/caderno-NN-<escola>.md`. É o registro CRU:
// uma entrada por aula, datada, sem classificar (governanca-caderno.md). Aqui ele é o
// render dos campos que o professor escreveu na aula — e onde o JSON não tem o campo,
// a lacuna fica DECLARADA, em vez de virar texto inventado.
const dataBr = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso || '');
};
const listaNomes = (dados, chaves) => chaves.map((k) => dados.apelidos[k] || k).join(', ');
function mdEntradaCaderno(m, dados, id, captura) {
  const a = dados.aulas[id], cc = a.condicoes_contorno;
  const faltas = listaNomes(dados, a.ausentes);
  const l = [`## ${dataBr(a.data)} · aula ${id}`, '', '### O que aconteceu', ''];
  if (a.relatorio.texto) l.push(`- ${a.relatorio.texto}`);
  l.push(`- ${a.presentes.length} presente(s) (${listaNomes(dados, a.presentes)}). ` +
    (faltas ? `Faltou: ${faltas}.` : 'Nenhuma falta.'));
  l.push(`- Duração executada: ${a.duracao_min} min (planejado: ${m.duracao_min || '—'} min).`);
  // OS TRÊS EIXOS, logo abaixo do que aconteceu: é o mesmo olhar do formulário, e a marca de cada
  // item é a memória curta da aula — o texto do «o que aconteceu de novo» diz o resto.
  l.push(...linhasDoObservado(a));
  // AS COLUNAS DO CICLO, por pessoa presente: o que a aula observou (antes esta entrada não
  // registrava marca nenhuma — as do Duo ficavam nos outros documentos, e as dos outros ciclos em
  // lugar nenhum).
  const blocos = blocosDaCaptura(captura, a);
  if (!blocos.length) {
    l.push('', SEM_CAPTURA);
  } else {
    l.push('', '### O que se observou (as colunas do ciclo)', '');
    a.presentes.forEach((k) => {
      l.push(`**${dados.apelidos[k] || k}:**`);
      blocos.forEach((b) => {
        const linha = linhaDoBloco(a, b, k);
        if (linha) l.push(linha);
      });
      l.push('');
    });
  }
  l.push('- Estrutura executada: [Preencher: a ordem dos blocos vem do plano da aula, ' +
    'que é uma das três entradas — o JSON não a guarda.]');
  l.push('', '### O que decidi', '');
  l.push(`- ${a.relatorio.ajustes || 'Nada foi ajustado em tempo real.'}`);
  l.push(cc.mudou
    ? `- O que mudou em relação ao plano: ${cc.mudou}`
    : (cc.plano_seguido === 'sim'
      ? '- O que mudou em relação ao plano: nada — o plano foi seguido.'
      : '- O que mudou em relação ao plano: [Preencher: o plano não foi seguido, e a ' +
        'mudança não foi lançada no ato.]'));
  l.push('', '### O que me surpreendeu', '');
  const surpresas = respostasPorAluna(a, dados)
    .filter((r) => r.surpreendeu === 'sim' || String(r.surpreendeu_texto || '').trim());
  if (surpresas.length) {
    surpresas.forEach((r) => {
      l.push(`- **${r.nome}:** ${String(r.surpreendeu_texto || '').trim()
        || (r.surpreendeu === 'sim' ? '[Preencher: o professor marcou «sim» e não escreveu o quê.]'
          : 'não surpreendeu')}`);
    });
  } else {
    l.push(`- ${textoDaSurpresa(a.relatorio.surpresas)}`);
  }
  /* «PERGUNTA EMERGENTE» SAIU (11/12/2026). Ela era um título com uma lacuna por baixo, em todas
   * as entradas: «[Preencher: a pergunta que ficou sem resposta — o JSON não tem esse campo]». A
   * lacuna não mandava preencher nada — não há onde a escrever no formulário —, e um documento
   * entregue ao professor cheio de convites a preencher campos que ninguém pode preencher é ruído
   * que se lê como «o sistema está incompleto».
   *
   * O que ela pretendia guardar continua a ter lugar: o que surpreendeu, a aluna a aluna, e o que
   * aconteceu de novo. Uma pergunta que o professor formulou, quando existir, precisa do seu campo
   * no formulário — e essa é uma decisão de desenho, não uma lacuna a mais num documento. */
  l.push('');
  return l;
}
function mdCaderno(m, dados, aulas, prov, captura, planoDoCiclo) {
  const l = [
    `# Caderno — Ciclo ${m.id} · ${m.escola}` +
      `${m.duracao_min ? ` · ${m.duracao_min} min por aula` : ''}`, '',
    ...linhasDeGeracao(prov),
    ...mdAjuste(prov && prov.ajuste),
    ...secaoDaRegua(planoDoCiclo, '##'),
  ];
  for (const k of aulas) l.push(...mdEntradaCaderno(m, dados, k, captura));
  return l.join('\n');
}
// O relatório pós-aula — um por aula, no formato de `relatorios/ciclo-NN/aula-NN-<escola>.md`.
// É o documento que hoje se escreve à mão; aqui ele sai do JSON no MESMO formato (as
// mesmas seções, na mesma ordem, até os títulos). Toda linha do arquivo de produção
// aparece — e onde o JSON não tem o dado, a lacuna fica DECLARADA. É de propósito: a
// lista de lacunas é o que este experimento veio mostrar sobre os campos que faltam.
/* ═══ AS CONDIÇÕES DE CONTORNO: DE TURMA, OU DE CADA UMA? (11/12/2026 — §2.1, o resto) ═══════════
 *
 * O QUE A MEDIÇÃO ENCONTROU, e ela é a terceira das quatro células que sobraram em «—»: o ânimo, o
 * interesse e a harmonia passaram a ser **por aluna** a 03/12/2026 — «isso é por aluno» —, o
 * formulário já os grava em `por_aluna`, e este relatório continuava a lê-los de
 * `condicoes_contorno`. Na aula 05, onde a Mari e a Vavá responderam **5 às três**, o documento que
 * se entrega imprimia `—`.
 *
 * A REGRA, e não há terceira:
 *
 *   1. **há respostas por aluna** → uma tabela com uma linha por quem esteve. É a forma do dado de
 *      hoje, e a que o professor preencheu;
 *   2. **não há** (um ciclo anterior a 03/12) → a tabela de turma, como sempre foi. O documento
 *      antigo continua a ler-se, e nada se inventa sobre o que ele não perguntava.
 *
 * **A FONTE É DITA quando é a antiga.** «estas respostas são da turma» é um facto do registo, e quem
 * lê o relatório de um ciclo antigo tem de saber que o dado não é de ninguém em particular — sem
 * isso, uma linha «Ânimo 5» tanto pode ser a média como a de uma aluna.
 *
 * **QUEM ESTEVE E NÃO RESPONDEU É NOMEADO.** A tabela só tem linha de quem tem resposta; e se
 * alguém presente não tiver nenhuma, o documento di-lo em vez de o deixar de fora em silêncio —
 * «não respondeu» e «não esteve» são coisas diferentes, e a diferença é do professor.
 *
 * `escalaDeCinco` é a que o resto da casa usa para a escala 1–5 do P-11: `5/5`, e vazio quando o
 * valor não é da escala — um valor fora dela não vira «—» por acidente, vira o que ele é.
 */
function tabelaDasCondicoes(aula, dados, cc, plano) {
  const respostas = respostasPorAluna(aula, dados);
  const temResposta = respostas.some((r) => escalaDeCinco(r.animo) || escalaDeCinco(r.interesse)
    || escalaDeCinco(r.harmonia));
  if (!temResposta) {
    return [
      '| Item | Valor |',
      '|:--|:--|',
      `| Ânimo | ${mdCel(cc.animo)} |`,
      `| Interesse | ${mdCel(cc.interesse)} |`,
      `| Harmonia | ${mdCel(cc.harmonia)} |`,
      `| O que mudou em relação ao plano | ${plano} |`,
    ];
  }
  const presentes = Array.isArray(aula && aula.presentes) ? aula.presentes : [];
  const apelidos = (dados && dados.apelidos) || {};
  const comResposta = new Set(respostas.map((r) => r.nome));
  const semResposta = presentes.map((k) => apelidos[k] || k).filter((n) => !comResposta.has(n));
  const linhas = [
    'Estas três respostas são **de cada aluna**, e não da turma — é assim que o lançamento as pede '
      + 'desde 03/12/2026.',
    '',
    '| Aluna(o) | Ânimo | Interesse | Harmonia |',
    '|:--|:--:|:--:|:--:|',
  ];
  respostas.forEach((r) => {
    linhas.push(`| ${r.nome} | ${escalaDeCinco(r.animo) || mdCel(r.animo)} `
      + `| ${escalaDeCinco(r.interesse) || mdCel(r.interesse)} `
      + `| ${escalaDeCinco(r.harmonia) || mdCel(r.harmonia)} |`);
  });
  linhas.push('');
  if (semResposta.length) {
    linhas.push(`*${semResposta.length === 1 ? 'Esteve e não respondeu' : 'Estiveram e não responderam'}: `
      + `${semResposta.join(', ')} — a ausência da resposta não é uma resposta em branco.*`, '');
  }
  linhas.push(`**O que mudou em relação ao plano:** ${plano}`);
  return linhas;
}

function mdRelatorio(m, dados, aulas, prov, captura, planoDoCiclo) {
  const id = aulas[0];                       // o filtro garante UMA aula (ver o §3.5)
  const a = dados.aulas[id], cc = a.condicoes_contorno;
  const nome = (k) => dados.apelidos[k] || k;
  const faltas = listaNomes(dados, a.ausentes);
  const plano = cc.mudou ? cc.mudou
    : (cc.plano_seguido === 'sim' ? 'nada — o plano foi seguido' : '—');
  const l = [
    '---',
    'projeto: Formação em Balé Clássico',
    'frente: Relatório',
    `ciclo: ${mdY(m.id)}`,
    `aula: ${mdY(id)}`,
    `escola: ${m.escola}`,
    `title: ${mdY(`Relatório pós-aula ${id} — ${m.escola}`)}`,
    `data: ${mdY(dataBr(a.data))}`,
    '---', '',
    `# Relatório pós-aula ${id} — ${m.escola}`, '',
    ...linhasDeGeracao(prov),
    ...mdAjuste(prov && prov.ajuste),
    '> **Material do professor.** Vista descritiva da aula, lida do que foi lançado — não',
    '> classifica e não conclui (P-06).', '',
    `**Data:** ${dataBr(a.data)} · **Duração efetiva:** ${a.duracao_min} min · ` +
      '**início e fim:** [Preencher: o JSON guarda a duração, não o horário.]',
    `**Presentes:** ${listaNomes(dados, a.presentes)} ` +
      `(${a.presentes.length}/${a.presentes.length + a.ausentes.length})` +
      (faltas ? ` — ausente: ${faltas}` : ' — nenhuma falta'),
    `**Professor:** ${dados.professor || '—'} · **Ciclo:** ${m.id} · **Escola:** ${m.escola}`, '',
    '**PO do ciclo:** [Preencher: o caminho do PO — o PO é uma das três entradas, e o',
    'JSON não o guarda.]', '',
    '## 1. Execução', '',
    '- **Estrutura executada:** [Preencher: a ordem dos blocos vem do plano da aula.]',
    `- **Duração executada:** **${a.duracao_min} min** (planejado: ${m.duracao_min || '—'} min).`,
    '- **Volume (tempos):** [Preencher: o JSON não guarda volume em tempos.]',
    '- **Abandonado:** [Preencher: o JSON não guarda o que foi abandonado.]',
    `- **Plano seguido:** ${cc.plano_seguido || '—'}.`, '',
    '## 2. Condições de contorno (P-11)', '',
    ...tabelaDasCondicoes(a, dados, cc, plano),
    '',
    ...secaoDaRegua(planoDoCiclo, '##'),
    '## 3. Observações por dimensão', '',
  ];
  // AS COLUNAS DO CICLO — os blocos e as chaves que o ciclo declara (`captura-XX.json`). Antes,
  // esta seção imprimia a técnica e o funcional do Duo em código e declarava a musicalidade e a
  // linha de base como lacuna; agora imprime os blocos que o ciclo declara, sejam quais forem.
  const blocos = blocosDaCaptura(captura, a);
  if (!blocos.length) {
    l.push(SEM_CAPTURA, '');
  } else {
    blocos.forEach((b) => {
      l.push(`### ${b.rotulo}`, '');
      /* O BLOCO QUE NÃO VEM DA CAPTURA DIZ QUE NÃO VEM (11/12/2026). As colunas dele são as chaves
       * que o dado da aula tem, e não as que o ciclo declara hoje: quem comparar duas aulas tem de
       * saber que a régua de uma não é a da outra. Um bloco composto em silêncio seria a segunda
       * convenção escondida — e este dia inteiro foi a desfazer uma. */
      if (b.compostoDoDado) {
        l.push('*(Este ciclo não declara um bloco de musicalidade na captura; as colunas abaixo são '
          + 'as marcas que a aula registou, lidas do dado.)*', '');
      }
      if (b.grao === 'dupla') {
        const pares = Array.isArray(a[b.chave]) ? a[b.chave] : [];
        if (!pares.length) { l.push('*(Nenhum par lançado nesta aula.)*', ''); return; }
        l.push(`| Par | ${b.colunas.map((c) => c.rotulo).join(' | ')} |`);
        l.push(`|:--|${b.colunas.map(() => ':--:').join('|')}|`);
        pares.forEach((p) => l.push(`| ${nome(p.p1)} + ${nome(p.p2)} | ` +
          b.colunas.map((c) => mdValor(p[c.chave])).join(' | ') + ' |'));
        l.push('');
        return;
      }
      if (b.secoes) {                      // a linha de base revisitada: uma marca por item do PO
        l.push(`| Aluna(o) | ${b.colunas[0].rotulo} |`, '|:--|:--|');
        a.presentes.forEach((k) => {
          const itens = Array.isArray((a[b.chave] || {})[k]) ? a[b.chave][k] : [];
          itens.forEach((x) => l.push(`| ${nome(k)} — ${x.item} | ${mdValor(x.marca)} |`));
        });
        l.push('');
        return;
      }
      l.push(`| Aluna(o) | ${b.colunas.map((c) => c.rotulo).join(' | ')} |`);
      l.push(`|:--|${b.colunas.map(() => ':--:').join('|')}|`);
      /* A MARCA HERDADA VAI COM O SINAL, E A TABELA DIZ PORQUÊ (11/12/2026 — o §2.1).
       *
       * O documento que se entrega imprimia `—` em todas as células de uma aula com marcas reais,
       * porque o dado guarda o EXERCÍCIO e a captura declara a NOTAÇÃO. A herança devolve a
       * evidência — e o `†` impede que a devolução se leia como outra coisa: sem ele, a tabela
       * diria que se marcaram duas notações quando o registo diz «o exercício».
       *
       * A NOTA CONTA também o que NÃO casou com coluna nenhuma. Uma marca que ninguém imprime não
       * pode desaparecer em silêncio: é a diferença entre «esta aula não tem marcas» e «tem, e a
       * vista não as encontrou». */
      let herdadas = 0;
      a.presentes.forEach((k) => {
        const marcas = marcasDaPessoa(a, b, k);
        marcas.forEach(([, , o]) => { if (o === 'herdada') herdadas += 1; });
        l.push(`| ${nome(k)} | ` + marcas
          .map(([, v, o]) => mdValor(v) + (o === 'herdada' ? ' †' : '')).join(' | ') + ' |');
      });
      l.push('');
      if (herdadas) {
        l.push(`† ${herdadas === 1 ? '1 marca vem' : herdadas + ' marcas vêm'} do **exercício**, e `
          + 'não da notação: o registo desta aula é anterior à convenção que declara a notação '
          + 'em cada coluna. O valor é o que o professor lançou, palavra por palavra; o que a '
          + 'coluna acrescenta é a notação, e ela vale para todas as colunas daquele exercício.', '');
      }
      const fora = chavesSemColuna(a, b, blocos);
      if (fora.length) {
        l.push(`*${fora.length === 1 ? '1 marca desta aula' : fora.length + ' marcas desta aula'} `
          + (fora.length === 1 ? 'não casa' : 'não casam')
          + ' com nenhuma coluna do ciclo, e por isso não se imprime aqui:* '
          + fora.map((x) => '`' + x.chave + '`').join(' · ') + '.', '');
      }
    });
  }
  l.push('### Ocorrências físicas (P-22)', '',
    '[Preencher: o protocolo exige registrar dor, lesão ou restrição que afete a',
    'execução — o JSON não tem esse campo.]', '');
  l.push('## 4. Ruído (proto — não classificar)', '');
  l.push(`- **O que aconteceu diferente do planejado:** ${cc.mudou || 'nada.'}`);
  l.push(`- **O que surpreendeu:** ${textoDaSurpresa(a.relatorio.surpresas)}`);
  l.push('- **O que foi ajustado em tempo real:** ' +
    `${a.relatorio.ajustes || '[Nada registrado nesta aula.]'}`, '');
  l.push('## 5. Materiais brutos', '',
    '[Preencher: o JSON não guarda materiais brutos (foto, vídeo, áudio, comentário).]', '');
  l.push('## 6. Notas de método (P-06, P-07)', '',
    'Este relatório é **descritivo**. Não classifica, não avalia, não conclui. Marca',
    'material bruto — a análise virá depois, quando as condições metodológicas existirem.', '',
    '**Quem observa é quem dá aula** — não há separação de papéis (P-07). O estado do',
    'relatório é o que o professor observou enquanto conduzia.', '');
  l.push('---', '');
  l.push(`**Fonte:** caderno \`professores/${dados.professor || '<professor>'}/cadernos/` +
    `ciclo-${m.id}/caderno-${m.id}-${m.escola}.md\`, entrada de ${dataBr(a.data)}.`);
  return l.join('\n');
}
const lacuna = (o) => `[Preencher: ${o}]`;
/**
 * O BALANÇO DA ENTRADA ✗✓ — o guia e a musicalidade são VISTAS de duas entradas (PO + plano), e o
 * que a fonte não tem sai DECLARADO (`[Preencher: …]`), nunca inventado. Cada bloco do documento
 * entra neste balanço por `de` (veio da entrada) ou por `falta` (virou lacuna), e o balanço
 * SEPARA as duas listas — é o que mede quanto a forma sustenta e quanto falta ao professor.
 * `de` devolve o próprio valor, para ser interpolado no corpo sem repetição; `falta` devolve o
 * texto da lacuna, para ser interpolado no lugar onde o dado faltaria.
 */
function balanco() {
  const veio = [], falta = [];
  return {
    de: (fonte, bloco, valor) => { veio.push({ fonte, bloco, valor: String(valor) }); return valor; },
    falta: (bloco, motivo) => { falta.push({ bloco, motivo }); return lacuna(motivo); },
    reg: () => ({ veio, falta }),
  };
}
// A célula da tabela: um `|` no valor da fonte quebraria a linha — e o valor vem do PO/plano.
const cel = (v) => String(v).replace(/\|/g, '\\|');
/**
 * O BALANÇO RENDERIZADO — a MESMA seção nos dois documentos, porque a pergunta é a mesma. São
 * duas listas SEPARADAS: o que veio da entrada (com a fonte de cada bloco) e o que ficou lacuna.
 * O total é a soma das duas, e é isso que se lê primeiro: `X de N` blocos sustentados.
 */
// O VALOR de um bloco pode ser enorme e trazer token que não quebra (um caminho em `code`, por
// exemplo). Numa célula de TABELA o TeX não tem como refluir: ele passa da margem — medido no guia
// do Ritmos (20/09/2026), onde o caminho do material bruto saía da PÁGINA (xMax 616 numa página de
// 612) e o check-pacote reprovava o pacote. A tabela é a CONTA, e o texto está no corpo — é o que a
// própria nota dela diz. Valor que não cabe entra como referência, não repetido.
const celulaDaConta = (v) => {
  const s = String(v);
  return (s.length > 160 || s.split(/\s+/).some((t) => t.length > 40)) ? '*(no corpo, acima)*' : cel(s);
};
function balancoDaEntrada(reg) {
  const total = reg.veio.length + reg.falta.length;
  const l = ['### Procedência — o que veio da entrada, o que falta', '',
    `**Da entrada (PO + plano) — ${reg.veio.length} de ${total} bloco(s)**`, ''];
  if (reg.veio.length) {
    l.push('| Bloco | Vem de | O que entrou |', '|:--|:--|:--|');
    reg.veio.forEach((e) => l.push(`| ${cel(e.bloco)} | ${e.fonte} | ${celulaDaConta(e.valor)} |`));
  } else {
    l.push('- *(nenhum: a entrada não está ao lado dos dados)*');
  }
  l.push('', `**Lacunas — ${reg.falta.length} de ${total} bloco(s)**`, '');
  if (reg.falta.length) {
    reg.falta.forEach((e) => l.push(`- **${cel(e.bloco)}** — \`${lacuna(e.motivo)}\``));
  } else {
    l.push(`- *(nenhuma: os ${total} blocos vêm da entrada — o que não estiver no corpo é decisão do professor)*`);
  }
  l.push('', '> O texto de cada item está no corpo, acima; aqui é a conta — a entrada sustenta ou não.');
  return l;
}
/* --------------------------------------------------------------------------------------------
 * A LEITURA DOS JSONs GERADOS PELO EXTRATOR (Fase 3)
 *
 * Os `po-01.json` e `plano-01.json` deixaram de ser escritos à mão: eles saem de
 * `tools/validar-po-ciclo.js --json` e `tools/validar-plano-ciclo.js --json` — o contrato
 * compartilhado, provado pelo diff classificado. A estrutura é a que o DOCUMENTO oferece, e é
 * diferente da que os construtores liam:
 *
 *   · `phenomenon` é a PROSA da seção (uma string), e não uma lista de observáveis;
 *   · as listas (`subjects`, `estruturaDeCadaAula`, `distribuicaoDeVolume`) misturam o que a
 *     tabela/o lista produziu com o TEXTO do bloco — e cada LINHA QUEBRADA do .md virou um item
 *     separado (o contrato lê linha a linha);
 *   · `linhaDeBase` é um ARRAY de objetos `{dimensao, trazem, falta, dominam}`;
 *   · `distribuicaoDeVolume` é um ARRAY de objetos `{bloco, proporcaoAlvo60Min, justificativa}`;
 *     a coluna da proporção tem DUAS chaves, e as duas são lidas: `proporcaoAlvo60Min` é o que o
 *     cabeçalho antigo («Proporção alvo (60 min)») produz, e `proporcaoAlvo` o que produz o
 *     cabeçalho atual («Proporção alvo», desde que o professor escolhe a unidade — minutos ou
 *     percentual — e o «60 min» fixo deixou de ser verdade);
 *   · `ciclo.duracaoMinutos` é o TEXTO do documento ("60 minutos (Pré-requisito 4)") — a
 *     conversão para número ficou declaradamente FORA do extrator.
 *
 * Esta camada é de LEITURA/EXIBIÇÃO: re-junta a linha quebrada e aceita as DUAS formas (a da
 * leitura à mão e a do extrator), para o construtor não depender de qual está no arquivo. Ela
 * NÃO inventa valor: o que não está na fonte continua saindo como lacuna.
 * ------------------------------------------------------------------------------------------ */
// um item que começa com minúscula (ou parêntese) é a CONTINUAÇÃO do anterior — é assim que a
// linha quebrada do .md volta a ser uma linha só. A ÚNICA pista que sobra no texto extraído é a
// PONTUAÇÃO: um item que o autor FECHOU (`;`, `.`, `:`) não recebe continuação — então o que vem
// depois, mesmo começando com minúscula, é item NOVO. Sem essa pista, os observáveis do PO (que
// começam com minúscula, porque continuam a frase "definida operacionalmente por:") se colariam ao
// parágrafo anterior. (O limite é declarado: uma quebra de linha logo depois de um `;` não é
// reconhecida — o texto extraído não guarda a indentação que distinguia as duas coisas.)
const FECHA_ITEM = /[;.:]\s*$/;
const juntarQuebras = (v) => {
  const saida = [];
  (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]).forEach((bruto) => {
    const atual = String(bruto).trim();
    if (!atual) return;
    const anterior = saida.length ? saida[saida.length - 1] : null;
    if (anterior !== null && /^[a-záàâãéêíóôõúüç(]/.test(atual) && !FECHA_ITEM.test(anterior)) {
      saida[saida.length - 1] += ` ${atual}`;
    } else {
      saida.push(atual);
    }
  });
  return saida;
};
// os OBJETOS de uma lista que mistura prosa (o que a tabela produziu + o texto do bloco)
const objetosDe = (v) => (Array.isArray(v) ? v : [])
  .filter((x) => x && typeof x === 'object' && !Array.isArray(x));
// as dimensões da linha de base, nas DUAS formas: array de objetos (extrator) ou {dimensoes}
const dimensoesDe = (po) => {
  if (!po || !po.linhaDeBase) return [];
  const itens = Array.isArray(po.linhaDeBase) ? po.linhaDeBase
    : (Array.isArray(po.linhaDeBase.dimensoes) ? po.linhaDeBase.dimensoes : []);
  // A lista vem COMO VEIO: mistura TEXTO (a prosa do PO, por pessoa) e OBJETO (as linhas da tabela
  // de dimensões). O texto passa pelo `juntarQuebras` — o extrator devolve UMA entrada por linha do
  // documento, e a frase quebrada é uma frase só; os objetos passam direto, porque juntá-los com
  // `String()` os destruiria. Até 20/09 tudo isto passava por `objetosDe()`, que DESCARTAVA a prosa
  // em silêncio.
  const saida = [];
  let corrida = [];
  const despeja = () => { if (corrida.length) { saida.push(...juntarQuebras(corrida)); corrida = []; } };
  itens.forEach((it) => {
    if (it && typeof it === 'object' && !Array.isArray(it)) { despeja(); saida.push(it); }
    else corrida.push(it);
  });
  despeja();
  return saida;
};
// Uma linha da linha de base, COMO ELA VEIO (o texto é do professor — decisão de 20/09):
//   · texto (a prosa do PO)  → o próprio texto, num bullet;
//   · objeto (a linha de uma tabela) → o rótulo vem da PRIMEIRA coluna (`dimensao` quando existe,
//     senão o primeiro campo: é assim que um `| Aluno | Traz | Precisa |` se lê) e os demais campos
//     entram com o nome do campo.
/* O NOME DE UM CAMPO NÃO VAI PARA O PAPEL (11/12/2026).
 *
 * O DEFEITO, medido no guia gerado: «**Os elementos basilares:** aspectosObservados *o tendu*». A
 * palavra `aspectosObservados` é o NOME DO CAMPO no extrator, e saía impressa no documento que se
 * entrega ao professor — o §2.5 do `PLANO-DOS-RELATORIOS.md`, um dos cinco defeitos que a medição
 * encontrou e que ficaram por corrigir.
 *
 * AS DUAS METADES, e a segunda é a que impede a recaída:
 *
 *   1. um DICIONÁRIO para os campos que o PO já usa, com a palavra que se lê;
 *   2. uma REGRA para o que não estiver no dicionário — o camelCase parte-se e o nome fica em
 *      português corrente (`precisaDesenvolver` → «precisa desenvolver»). Sem a regra, o primeiro
 *      campo novo que o extrator inventasse voltava a sair cru, e ninguém daria por isso: é
 *      exactamente o modo de falhar que este ficheiro persegue em cada correção.
 *
 * O QUE NÃO SE TRADUZ É O QUE JÁ É PALAVRA: `traz`, `falta`, `dominam` e `dimensao` ficam como
 * estão — traduzi-los seria inventar vocabulário que o professor não escreveu. */
const ROTULOS_DO_CAMPO = {
  aspectosObservados: 'aspectos observados',
  precisaDesenvolver: 'precisa desenvolver',
  precisaMelhorar: 'precisa melhorar',
  jaDomina: 'já domina',
  linhaDeBase: 'linha de base',
  fraseDaDimensao: 'a frase da dimensão',
};
const rotuloDoCampo = (chave) => {
  const k = String(chave == null ? '' : chave).trim();
  if (!k) return '';
  if (ROTULOS_DO_CAMPO[k]) return ROTULOS_DO_CAMPO[k];
  /* A REGRA: parte-se o camelCase e baixa-se o que não é sigla. `alunoId` → «aluno id»;
   * `trazem` fica «trazem»; `dimensao` fica «dimensao». Uma chave que já vem com espaço ou hífen
   * passa tal e qual — quem a escreveu assim já a escreveu para ser lida. */
  const comEspacos = k.replace(/([a-zà-ú0-9])([A-ZÀ-Ú])/g, '$1 $2').replace(/[_-]+/g, ' ').trim();
  if (/ /.test(comEspacos)) return comEspacos.toLowerCase();
  return k;
};

/* A DIMENSÃO DO PO, LIDA DE ONDE ELA ESTÁ (§2.3, 11/12/2026).
 *
 * O DEFEITO, medido com o PO real do ciclo: o entregável «musicalidade» — o único que existe para a
 * musicalidade — imprimia `[Preencher: a dimensão musical do PO]`. A CAUSA: `mdMusicalidade` a
 * procurava em `dimensoesDe(po)`, que lê `po.linhaDeBase`, com o campo `dimensao`, e esperava
 * `trazem · falta · dominam`. O PO real declara a musicalidade **duas vezes** e em nenhum desses
 * sítios:
 *
 *   · `dimensoesObservadas: [Solo, Barra, Centro, Musicalidade, Expressão]` — a lista das dimensões;
 *   · `itensPorDimensao: [{eixo: 'Poiesis', dimensao: 'Musicalidade', noCorpo: 'a música', itens: …}]`
 *   · e `linhaDeBase` é outra coisa: são os quatro grupos do CORPO, com `{grupo, aspectosObservados}`.
 *
 * O `{trazem, falta, dominam}` que o leitor esperava existe — nos fixtures de `experimentos/`, e não
 * nos PO publicados. Quem lia o PO lia uma forma que o ficheiro não tem, e o vazio saía como lacuna
 * em vez de como erro: a família de defeito que este plano persegue em cada etapa.
 *
 * A ORDEM É DECLARADA, e a razão é a riqueza de cada sítio — não a ordem em que aparecem no ficheiro:
 *
 *   1. **`itensPorDimensao`** — tem o eixo, o que a dimensão é no corpo, e os itens. É o único que
 *      sustenta a secção inteira.
 *   2. **`linhaDeBase`** — as duas formas históricas (`{trazem, falta, dominam}` e
 *      `{grupo, aspectosObservados}`): a dimensão existe e sabe-se o que se observa, sem eixo.
 *   3. **`dimensoesObservadas`** — o NOME e nada mais. Ainda vale a pena: saber que o PO declara a
 *      dimensão é diferente de não saber nada, e a diferença fica dita.
 *
 * O que não está em sítio nenhum é lacuna, como sempre foi. */
const itensDoPo = (v) => (Array.isArray(v) ? v : String(v === null || v === undefined ? '' : v)
  .split(/[;\n]+/))
  .map((x) => String(x === null || x === undefined ? '' : x).trim())
  .filter(Boolean);

function dimensaoDoPo(po, padrao) {
  if (!po || typeof po !== 'object') return null;
  const casa = (x) => padrao.test(String(x === null || x === undefined ? '' : x));

  const porItem = objetosDe(po.itensPorDimensao).filter((r) => casa(r.dimensao || r.sujeito));
  if (porItem.length) {
    return {
      nome: String(porItem[0].dimensao || porItem[0].sujeito).trim(),
      eixo: porItem[0].eixo ? String(porItem[0].eixo).trim() : '',
      noCorpo: porItem[0].noCorpo ? String(porItem[0].noCorpo).trim() : '',
      itens: porItem.reduce((todos, r) => todos.concat(itensDoPo(r.itens)), []),
      de: 'itensPorDimensao',
    };
  }

  const daBase = objetosDe(dimensoesDe(po)).filter((d) => casa(d.dimensao || d.grupo));
  if (daBase.length) {
    const d = daBase[0];
    return {
      nome: String(d.dimensao || d.grupo).trim(),
      eixo: d.eixo ? String(d.eixo).trim() : '',
      noCorpo: '',
      itens: itensDoPo(d.aspectosObservados),
      /* A FORMA ANTIGA, guardada: quem a tem não perde o que ela diz. */
      trazem: d.trazem === undefined ? null : d.trazem,
      falta: d.falta === undefined ? null : d.falta,
      dominam: d.dominam === undefined ? null : d.dominam,
      de: 'linhaDeBase',
    };
  }

  const nomes = (Array.isArray(po.dimensoesObservadas) ? po.dimensoesObservadas : [])
    .map((x) => String(x === null || x === undefined ? '' : x).trim()).filter(Boolean)
    .filter(casa);
  if (nomes.length) {
    return { nome: nomes[0], eixo: '', noCorpo: '', itens: [], de: 'dimensoesObservadas' };
  }
  return null;
}

const linhaDaBase = (d) => {
  if (d === null || d === undefined) return '';
  if (typeof d !== 'object') return String(d);
  const chaves = Object.keys(d).filter((k) => d[k] !== undefined && d[k] !== null && d[k] !== '');
  if (!chaves.length) return '';
  const rotulo = chaves.includes('dimensao') ? 'dimensao' : chaves[0];
  const campos = chaves.filter((k) => k !== rotulo).map((k) =>
    // O VALOR pode trazer marcação própria (`*en dehors*`): aí ele sai como veio, sem o itálico de
    // fora — envolver itálico em itálico quebra os dois na renderização.
    `${rotuloDoCampo(k)} ${/\*/.test(String(d[k])) ? d[k] : `*${d[k]}*`}`);
  return `**${d[rotulo]}:**${campos.length ? ` ${campos.join(' · ')}` : ''}`;
};
// Junta os itens de um campo numa linha só, com o separador da casa (` · `) — mas NUNCA dentro de um
// `code` que atravessa linhas: o PO declara o placeholder assim (a crase abre numa linha e fecha
// noutra), e o separador injetado ali CORROMPIA o texto e criava um `\texttt` enorme e inquebrável,
// que saía da página no PDF. Medido: guia do Ritmos, p.18 (20/09/2026) — 616 pt numa página de 612,
// e o check-pacote reprovando o pacote. Dentro do `code`, o separador é um espaço.
const juntarComSeparador = (itens) => {
  let saida = '';
  let dentroDeCode = false;
  itens.forEach((t, i) => {
    if (i) saida += dentroDeCode ? ' ' : ' · ';
    saida += t;
    if (((String(t).match(/`/g) || []).length % 2) === 1) dentroDeCode = !dentroDeCode;
  });
  return saida;
};
// a estrutura da aula: os BLOCOS, na ordem — e a ORDEM DE LEITURA MUDOU (26/10/2026).
//
// ANTES lia `estruturaDeCadaAula`, a relação objetivo × bloco — e era daí que saíam os blocos
// da aula. Isso lia-se como «a aula 1 tem só os blocos Solo e Barra» quando o professor tinha
// marcado «este objetivo trabalha-se em Solo e Barra», e contradizia a distribuição do volume
// (que declara os quatro blocos). A estrutura da aula é o quadro do volume; a relação com os
// objetivos é do objetivo, não da aula.
//
// A reserva fica para o documento antigo, que só declara a estrutura pela relação — e para ele
// a leitura anterior continua a valer.
const estruturaDaAula = (plano) => {
  const doVolume = (plano && plano.distribuicaoDeVolume ? volumeDosBlocos(plano) : [])
    .map((x) => String(x.bloco || '').trim()).filter(Boolean);
  if (doVolume.length) return doVolume;
  return juntarQuebras(plano && plano.estruturaDeCadaAula)
    .map((s) => String(s)
      .replace(/^\d+[.)]\s*/, '')            // o número do item
      .replace(/^[-*]\s+/, '')               // o marcador da lista
      .replace(/\*\*/g, '')                  // a ênfase
      .split(/\s+[—–-]\s+|:\s*/)[0]          // o que vem antes do primeiro separador
      .trim())
    .filter(Boolean);
};
// a distribuição do volume, nas DUAS formas: mapa bloco → proporção, ou lista de objetos
const volumeDosBlocos = (plano) => {
  const d = plano && plano.distribuicaoDeVolume;
  if (!d) return [];
  if (Array.isArray(d)) {
    return objetosDe(d).map((o) => ({
      bloco: o.bloco || '',
      proporcao: o.proporcaoAlvo || o.proporcaoAlvo60Min || '',
    }));
  }
  return Object.entries(d).map(([bloco, proporcao]) => ({ bloco, proporcao: String(proporcao) }));
};
const volumeDoBloco = (plano, nome) => {
  const achado = volumeDosBlocos(plano).find((x) => new RegExp(nome, 'i').test(x.bloco));
  return achado ? achado.proporcao : null;
};
// a duração da aula: o documento escreve o TEXTO; a leitura à mão tinha o NÚMERO.
//
// A tabela de identificação do `ciclo` é COMPOSTA DO CONTEXTO desde 14/10/2026 — e nos planos
// escritos à mão ela traz a LACUNA («[Preencher: duração em minutos — o .conf declara]») enquanto
// o `## Contexto`, doze linhas acima, declara a duração. Ler só o `ciclo` fazia o guia imprimir a
// lacuna sobre um plano que declarava o dado: por isso a reserva, e por isso a lacuna não é
// valor (um `[Preencher]` não é duração).
const semLacuna = (v) => (v === undefined || v === null || /^\s*\[Preencher/.test(String(v))
  ? null : v);
const duracaoDaAula = (plano) => {
  const v = semLacuna(plano && plano.ciclo ? plano.ciclo.duracaoMinutos : null)
    || semLacuna(plano && plano.contexto ? plano.contexto.duracaoPorAula : null);
  if (v === null || v === undefined) return null;
  return typeof v === 'number' ? `${v} min` : String(v);
};
/** O GUIA DE OBSERVAÇÃO — por AULA: o que o PO manda observar + o marco desta aula. */
function mdGuia(m, po, plano, aula, data, prov) {
  /**
   * A AULA TEM DOIS GRÃOS NA FONTE ✗✓, e o casamento os normaliza: nos dados e no `ciclos.json` a aula é
   * `'01'` (**string** — é identidade, vira rota e nome de arquivo); no plano ela é `1` (**número** — é
   * ordem). Comparar como texto cru devolvia `[Preencher]` onde havia marco — foi o PRIMEIRO achado do
   * teste da forma, e é o tipo de coisa que só aparece renderizando. `Number('todas')` dá `NaN`, e `NaN`
   * não casa com marco nenhum: o comportamento certo quando o filtro é "todas as aulas".
   */
  const atual = Number(aula);
  const marco = plano ? objetosDe(plano.marcosPorAula).find((x) => Number(x.n) === atual) : null;
  // Cada bloco do guia entra no balanço: por `b.de` (veio do PO/plano) ou por `b.falta` (virou
  // lacuna). É o balanço que, no fim, SEPARA as duas coisas — o que a entrada sustenta e o que falta.
  const b = balanco();
  const dur = plano ? duracaoDaAula(plano) : null;
  const duracao = dur
    ? b.de('plano', 'duração da aula', dur)
    : b.falta('duração da aula', 'duração — vem do plano');
  const l = [
    // O FRONT-MATTER é o que o GERADOR lê para o título da página e o rótulo do menu — o mesmo que
    // o relatório e o acompanhamento já emitiam. Sem ele, a página gerada sai sem título (e o
    // menu, sem rótulo): foi o que apareceu quando o gerador passou a produzi-la (peça 3).
    '---',
    'projeto: Formação em Balé Clássico',
    'frente: Guia de observação',
    `ciclo: "${m.id}"`,
    `aula: "${aula}"`,
    `escola: ${m.escola}`,
    `title: "Guia de observação — Aula ${aula}"`,
    '---', '',
    `## Guia de observação — aula ${aula}`, '',
    `**Ciclo ${m.id} · ${m.escola}** · ${duracao}` +
    // A DATA DA AULA vem do CALENDÁRIO (o `.conf` do ciclo), não de um texto escrito à mão: quem a
    // resolve é quem chama — o gerador, por `tools/calendario.py` (a mesma definição do bloco do
    // calendário), e o formulário, do JSON do ciclo. Sem ela, a lacuna fica DECLARADA aqui, como as
    // demais — a data nunca é inventada. Ela NÃO entra no balanço da entrada: os 7 blocos são do PO
    // + do plano, e a data é do calendário (o formato dd/mm/aaaa é do `dataBr`).
    `${aula ? ` · **Aula ${aula} — ${data
      ? dataBr(data)
      : '[Preencher: data da aula — ver o calendário do ciclo]'}**` : ''}` +
    `${prov && prov.em ? ` · ${prov.em}` : ''}`, '',
    '### O que esta aula trabalha', ''];
  l.push(marco
    ? `- **Marco ${aula}:** ${b.de('plano', `marco da aula ${aula}`, marco.marco)}`
    : `- ${b.falta(`marco da aula ${aula}`, `o marco da aula ${aula} — vem do plano`)}`);
  const estrutura = estruturaDaAula(plano);
  const volume = volumeDosBlocos(plano);
  l.push(estrutura.length
    ? `- **Estrutura da aula:** ${b.de('plano', 'estrutura da aula', estrutura.join(' → '))}`
    : `- ${b.falta('estrutura da aula', 'a estrutura — vem do plano')}`);
  l.push(volume.length
    ? `- **Distribuição do volume:** ${b.de('plano', 'distribuição do volume', volume.map((x) => `${x.bloco} ${x.proporcao}`).join(' · '))}`
    : `- ${b.falta('distribuição do volume', 'a distribuição do volume — vem do plano')}`);
  l.push('', '### O que observar (do PO)', '');
  const fenomenos = juntarQuebras(po && po.phenomenon);
  if (fenomenos.length) {
    fenomenos.forEach((p) => l.push(`- ${p}`));
    b.de('PO', 'o que observar', `${fenomenos.length} item(ns) do PO`);
  } else {
    l.push(`- ${b.falta('o que observar', 'o PO do ciclo não está ao lado dos dados (po-<id>.json)')}`);
  }
  l.push('', '### Linha de base — o que já se sabe', '');
  // ATÉ 20/09 esta linha imprimia `undefined` para a prosa (o PO do Ritmos declara por pessoa, não
  // por dimensão) e NÃO mostrava o `dominam` de cada dimensão — duas perdas de informação, as duas
  // caladas. Agora cada linha sai como veio (ver `linhaDaBase`).
  const base = dimensoesDe(po);
  if (base.length) {
    base.forEach((d) => {
      // A subseção da própria linha de base (ex.: `### Linha de base do grupo`) é conteúdo: sai
      // como subtítulo, e não como um bullet que começa com cerquilha.
      if (typeof d === 'string' && /^#{1,6}\s/.test(d)) {
        l.push('', d.replace(/\s*#+\s*$/, '').replace(/^#{1,6}\s+/, '#### '), '');
      } else {
        l.push(`- ${linhaDaBase(d)}`);
      }
    });
    b.de('PO', 'linha de base', `${base.length} linha(s)`);
  } else {
    l.push(`- ${b.falta('linha de base', 'a linha de base — vem do PO')}`);
  }
  // AS RESTRIÇÕES FÍSICAS (P-22) — o que LIMITA a execução de alguém, e que quem observa tem de
  // saber: sem elas a linha de base parece dizer que todo o corpo está disponível. Elas vivem na
  // chave própria do nó (`po.restricoes`) desde 14/10/2026; nos POs escritos antes, vinham DENTRO
  // de `linhaDeBase` e são impressas acima, no lugar em que estavam (o item que começa por `#`).
  // Os dois formatos não coexistem no mesmo arquivo: nenhum PO perde a linha, e nenhum a imprime
  // duas vezes.
  const restricoes = juntarQuebras(po && po.restricoes);
  if (restricoes.length) {
    l.push('', '### Restrições físicas declaradas (P-22)', '');
    restricoes.forEach((r) => l.push(`- ${r}`));
    b.de('PO', 'restrições físicas (P-22)', `${restricoes.length} linha(s)`);
  }
  l.push('', '### Quem é observado', '');
  const sujeitos = juntarQuebras(po && po.subjects);
  if (sujeitos.length) {
    l.push(`- ${b.de('PO', 'quem é observado', juntarComSeparador(sujeitos))} (apelidos do PO)`);
  } else {
    l.push(`- ${b.falta('quem é observado', 'os sujeitos — vêm do PO')}`);
  }
  // AS FLUTUANTES SAÍRAM (06/11/2026). Quem entra e sai do grupo passou a ser o que a linha de
  // base da turma fixa — o elenco é a turma inteira, e uma lista paralela seria a segunda
  // declaração do mesmo facto. O PO deixou de ter o nó, e um `po-XX.json` antigo que ainda o traga
  // simplesmente deixa de o mostrar aqui: a proveniência guarda o dado, a vista não o duplica.
  l.push('', ...balancoDaEntrada(b.reg()));
  return l.join('\n');
}
/**
 * A MUSICALIDADE — por CICLO. Ela junta a **dimensão musical do PO** (o que se observa) com o **bloco do
 * plano** (5–10% do volume) e os **marcos que a citam** — e é o que mostra que a musicalidade não é "um
 * documento": é uma dimensão com vista própria.
 */
function mdMusicalidade(m, po, plano, prov) {
  const dim = dimensaoDoPo(po, /music/i);
  const citam = plano ? objetosDe(plano.marcosPorAula).filter((x) => /music/i.test(x.marco)) : [];
  const b = balanco();
  const l = [`## Musicalidade — ciclo ${m.id} · ${m.escola}`, ''];
  // o carimbo e OPCIONAL (ver linhasDeGeracao): sem `prov`, a vista sai sem ele
  l.push(...(prov && prov.em
    ? [`**Gerado em ${prov.em}${prov.por ? ` por ${prov.por}` : ''}.**`, '']
    : []));
  l.push('### O que o PO declara da musicalidade', '');
  if (dim) {
    /* O QUE O PO DIZ, E NÃO O CAMPO ONDE ELE O DIZ. Cada sítio dá o que tem, e o que não tem fica
     * em silêncio — dizer «o eixo» com um eixo vazio seria inventar vocabulário. */
    const visto = [`a dimensão **${dim.nome}**`];
    l.push(`- **a dimensão:** ${dim.nome}${dim.eixo ? ` — eixo **${dim.eixo}**` : ''}`);
    if (dim.noCorpo) { l.push(`- **no corpo:** ${dim.noCorpo}`); visto.push(`no corpo *${dim.noCorpo}*`); }
    if (dim.trazem !== null && dim.trazem !== undefined) {
      l.push(`- **trazem:** ${dim.trazem}`, `- **falta:** ${dim.falta}`, `- **já dominam:** ${dim.dominam}`);
      visto.push(`trazem *${dim.trazem}* · falta *${dim.falta}* · já dominam *${dim.dominam}*`);
    }
    if (dim.itens.length) {
      l.push('- **o que se observa:**');
      dim.itens.forEach((x) => l.push(`  - ${x}`));
      visto.push(`${dim.itens.length} item(ns)`);
    }
    /* O SÍTIO É DITO. «A dimensão existe na lista mas os itens não estão declarados» e «a dimensão
     * está inteira» são coisas diferentes, e quem lê o documento tem de as poder distinguir — sem
     * isto, um PO que só nomeia a dimensão passaria por um PO que a descreve. */
    if (dim.de === 'dimensoesObservadas') {
      l.push('', '- *(O PO nomeia a dimensão em `dimensoesObservadas` e não declara os itens dela: '
        + 'o que se observa na musicalidade não está escrito.)*');
    }
    b.de('PO', 'dimensão musical do PO', visto.join(' · ')
      + (dim.de === 'dimensoesObservadas' ? ' — sem os itens declarados' : ''));
  } else {
    l.push(`- ${b.falta('dimensão musical do PO', 'a dimensão musical do PO')}`);
  }
  l.push('', '### O bloco no plano', '');
  const volumeMusical = volumeDoBloco(plano, 'musical');
  if (volumeMusical) {
    b.de('plano', 'bloco no plano (volume)', `${volumeMusical} do volume da aula (Regra 9, etapa 2)`);
    l.push(`- **${volumeMusical}** do volume da aula (Regra 9, etapa 2)`);
  } else {
    l.push(`- ${b.falta('bloco no plano (volume)', 'a distribuição do volume — vem do plano')}`);
  }
  l.push('', '### As aulas que a citam', '');
  if (citam.length) {
    citam.forEach((x) => l.push(`- **Aula ${x.n}:** ${x.marco}`));
    b.de('plano', 'as aulas que a citam', `${citam.length} marco(s): aula(s) ${citam.map((x) => x.n).join(', ')}`);
  } else {
    l.push(`- ${b.falta('as aulas que a citam', 'nenhum marco cita a musicalidade — confira o plano')}`);
  }
  l.push('', '> A musicalidade é **dimensão do PO**, **bloco do plano** e **vista própria**: não é um terceiro dado.', '');
  l.push(...balancoDaEntrada(b.reg()));
  return l.join('\n');
}
// ---------------------------------------------------------------------------- a interface
/**
 * O CARIMBO É OPCIONAL. Esta linha só entra quando o caller deu alguma coisa; sem `prov`, a
 * vista sai sem ela — e o texto é o mesmo, sempre. É o que o gerador vai querer.
 */
function linhasDeGeracao(prov) {
  if (!prov || (!prov.arquivo && !prov.por && !prov.em)) return [];
  return [linhaGerado(prov.arquivo || '—', prov.por || '—', prov.em || '—'), ''];
}

const Vistas = {
  // `captura` é o `captura-XX.json` do ciclo: os blocos, os rótulos e as CHAVES que o ciclo
  // declara. Quem chama passa; sem ele, a vista imprime a lacuna em vez de inventar as colunas.
  caderno: ({ meta, dados, aulas, prov, captura, plano } = {}) =>
    mdCaderno(meta, dados, aulas, prov, captura, plano),
  relatorio: ({ meta, dados, aulas, prov, captura, plano } = {}) =>
    mdRelatorio(meta, dados, aulas, prov, captura, plano),
  acompanhamento: ({ meta, dados, aluna, aulas, prov, captura, po, plano } = {}) =>
    mdAcompanhamento(meta, dados, aluna, aulas, prov, captura, po, plano),
  guia: ({ meta, po, plano, aula, data, prov } = {}) => mdGuia(meta, po, plano, aula, data, prov),
  musicalidade: ({ meta, po, plano, prov } = {}) => mdMusicalidade(meta, po, plano, prov),
  // as peças puras que o formulário já usava fora dos builders — uma definição, sem cópia
  helpers: {
    linhaGerado,
    linhasDeGeracao,
    mdCel,
    mdSim,
    mdY,
    dataBr,
    listaNomes,
    mdAjuste,
    lacuna,
    cel,
    balanco,
    balancoDaEntrada,
    juntarQuebras,
    objetosDe,
    dimensoesDe,
    blocosDaCaptura,
    marcasDaPessoa,
    linhaDoBloco,
    chaveDoItem,
    /* AS DUAS CONVENÇÕES DE CHAVE (§2.1, 11/12/2026) — exportadas para a prova medir a REGRA e a
     * contagem, e não a substituição que ela fez num caso real. */
    marcaDaColuna, exercicioDaColuna, chavesSemColuna,
    /* AS CONDIÇÕES, DE TURMA OU DE CADA UMA (11/12/2026) — exportada para a prova medir a ESCOLHA
     * entre as duas formas, e não o texto que uma delas produziu. */
    respostasPorAluna, tabelaDasCondicoes,
    /* A MUSICALIDADE COMPOSTA DO DADO (§2.2, 11/12/2026) — exportada para a prova medir a
     * composição e a declaração, e não o texto de uma aula. */
    blocoDaMusicalidadeDoDado,
    /* O NOME DO CAMPO, LEGÍVEL (11/12/2026) — exportado para a prova medir a REGRA e não a
     * substituição que ela fez num caso: uma chave nova tem de sair legível sem ninguém a acrescentar
     * ao dicionário. */
    rotuloDoCampo,
    noCorpoDoLancamento,
    mdValor,
    estruturaDaAula,
    volumeDosBlocos,
    volumeDoBloco,
    duracaoDaAula,
  },
};

// ---------------------------------------------------------------------- os dois ambientes
// Browser: define `Vistas` no global (a tag `<script src>` basta). Node: `module.exports`.
// Não há dependência de DOM aqui — a lib só transforma dados em texto.
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.Vistas = fabrica();
}(typeof self !== 'undefined' ? self : this, () => Vistas));

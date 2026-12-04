'use strict';

/* ---------------------------------------------------------------------- os dois ambientes
 *
 * A PÁGINA TAMBÉM PRECISA DESTA REGRA (20/11/2026). O formulário do lançamento decidia o eixo de
 * cada bloco com uma SEGUNDA cópia da regra — comparava o rótulo inteiro («Técnica — Barra») com
 * as dimensões do PO, e por isso os blocos escritos com o prefixo caíam FORA dos três eixos e
 * apareciam ao fim do formulário com um aviso. Uma cópia a divergir da outra é exactamente o que
 * este módulo existe para impedir; o remédio é ele ser servido à página, e não reescrito lá.
 *
 * O EMBRULHO É FECHADO, e tem de ser: em browser um `<script src>` clássico põe as declarações de
 * topo no escopo global, e `semAcento` colidia com a função de mesmo nome que a página já tem
 * («Identifier 'semAcento' has already been declared»). Nada sai daqui a não ser o objeto — em
 * Node `module.exports`, no browser o global `Eixos`. O padrão é o do `tools/lib-vistas.js`.
 */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.Eixos = fabrica();
}(typeof self !== 'undefined' ? self : this, () => {

/**
 * OS TRÊS EIXOS DO QUE SE OBSERVA EM DANÇA — a declaração ÚNICA do lado do código.
 *
 * **Corpo · Técnica · Poiesis.** A taxonomia deixou de ser candidata: a pesquisadora decidiu-a, e
 * decidiu-a por escrito («o guia não pode chamar tudo de técnica»; «musicalidade e expressão
 * pertencem estritamente ao eixo da poiesis e jamais devem ser rotulados ou agrupados sob o eixo
 * técnico»). O que era um mapa provisório dentro de `derivar-ciclo.js` passa a ser isto, e passa a
 * ser lido por quem quer que precise de decidir a que eixo pertence um bloco.
 *
 * POR QUE UM MÓDULO. Havia DUAS cópias da mesma regra — uma no gerador (`derivar-ciclo.js`) e
 * outra no montador da publicação (`tools/montar-publicacao.js`) —, e a segunda tinha o mapa
 * escrito à mão outra vez. Duas cópias de uma taxonomia divergem ao primeiro bloco novo, e o
 * sintoma seria o pior possível: a mesma dimensão no eixo técnico na aula e na poiesis no cartão.
 * Com uma terceira cópia a caminho (o Plano de Observação), a união passou a ser o trabalho.
 *
 * O QUE **NÃO** ESTÁ AQUI, de propósito: os rótulos gravados nos envelopes. Um PO antigo tem
 * «Técnica — Musicalidade» escrito pelo sistema, e o dado não se reescreve (P-03). O que esta
 * declaração corrige é a LEITURA: `blocoDaDimensao` tira o prefixo e `eixoDoBloco` diz o eixo
 * verdadeiro — de modo que o mesmo par serve para o que está gravado e para o que se gravar.
 *
 * Fronteira: puro. Sem `fs`, `path`, `http` nem `process`.
 */

/**
 * A ORDEM É A DE LEITURA, e é canónica: o corpo primeiro (é o que se vê), a técnica depois (é o
 * que se trabalha) e a poiesis ao fim (é o que a dança faz com as duas). Mudar a ordem muda a
 * ordem dos blocos de todos os documentos — é decisão de método, não de arrumação.
 */
const EIXOS = [
  { id: 'corpo', rotulo: 'Corpo', cobre: 'O que o corpo de cada aluna mostra: força, flexibilidade, alinhamento e restrições.' },
  { id: 'tecnica', rotulo: 'Técnica', cobre: 'O que se trabalha nos lugares da sala: barra e centro.' },
  { id: 'poiesis', rotulo: 'Poiesis', cobre: 'O que a dança faz: musicalidade e expressão.' },
];

/**
 * OS BLOCOS QUE NÃO SÃO LUGARES DA SALA. Musicalidade e Expressão chamavam-se «Técnica —» porque
 * o rótulo era concatenado com um eixo fixo; o conteúdo deles («resposta ao pulso na marcação»,
 * «olhar acompanha o braço») é poiésis, e o rótulo era uma afirmação falsa sobre o que se mede.
 */
const BLOCOS_DA_POIESIS = ['musicalidade', 'expressao'];

/**
 * OS CAMPOS DA ANAMNESE QUE SÃO POIESE — decidido por ela a 03/12/2026.
 *
 * Palavras dela: «Musicalidade e pulsação rítmica são poiesia. Coordenação motora e dissociação não
 * são poiesia. Memória e retenção de sequência não são poiesia. Discriminação de lateralidade e
 * orientação espacial básica não são poiesia. Espiral e rotação de tronco também não são poiesia.»
 *
 * PORQUE UMA LISTA, E NÃO A DIMENSÃO DO CATÁLOGO. O catálogo declara a dimensão da ANAMNESE — a
 * taxonomia dela, onde «Aptidões Coordenadas e Cognitivo-Musicais» é um bloco legítimo. O eixo da
 * OBSERVAÇÃO (corpo · técnica · poiesis) é outra pergunta, e a resposta é esta: entre os quinze
 * campos que a anamnese oferece, dois medem poiese. Ler o eixo pela dimensão dava sete, e os cinco
 * a mais apareciam como colunas do formulário da aula que ninguém escolheu observar.
 *
 * A LISTA É POR ID, e não por dimensão, por uma razão medida: o eixo já está GRAVADO dentro de cada
 * leitura da linha de base (`leitura.classificacao[].eixo`), e as leituras anteriores a hoje dizem
 * «Musicalidade» nos sete. Uma correcção que dependesse do eixo do catálogo não chegaria ao dado que
 * já existe; a lista por id chega aos dois — ao que está gravado e ao que se gravar.
 *
 * `musicalidade` é o campo da OBSERVAÇÃO INICIAL («a musicalidade»), e tem o id igual ao do bloco
 * por coincidência do nome: é campo, não bloco — e é poiese, como ela disse («musicalidade é
 * poiesia»).
 */
const CAMPOS_DA_POIESE = ['musicalidade', 'musicalidade-e-pulsacao-ritmica'];

/**
 * O QUE CADA BLOCO OBSERVA, EM CATEGORIAS DO CORPO — decidido por ela a 03/12/2026.
 *
 * Palavras dela: «pé também pertence a técnica e para expressão as categorias são braço e cabeça».
 * E antes: «a parte braço e cabeça diz respeito [à expressão], e a contagem diz respeito à
 * musicalidade».
 *
 * AS CATEGORIAS DO ALFABETO PARTEM-SE EM DUAS LISTAS, sem resto — e não é coincidência: o alfabeto
 * da notação (`biblioteca/modalidades/bale-classico/notacao.json`) declara
 * **Pé · Peso · Perna · Quadril · Costas · Braço · Cabeça**, e é essa a decomposição do corpo que
 * os verbetes compõem.
 *
 *   · **Técnica** — Pé, Peso, Perna, Quadril, Costas: o apoio, a distribuição do peso, a flexão e
 *     a extensão, o encaixe da bacia e o eixo da coluna. É o que os blocos Solo, Barra e Centro
 *     observam do exercício.
 *   · **Expressão** — Braço, Cabeça: o caminho do braço e a cabeça com o olhar. É o que a poiese
 *     observa do MESMO exercício.
 *   · **Musicalidade** — não é uma parte do corpo: é a música. O critério dela vem do plano (o
 *     professor escreve «pulso e frase» na justificativa do bloco), e por isso não há categorias
 *     aqui: `[]` não é uma falta, é a resposta certa.
 *
 * PORQUE ISTO EXISTE. A folha da aula pede, por aluna, o nível da régua em cada exercício — nos
 * blocos da técnica **e** no bloco da musicalidade. Medido na aula 05 do ciclo da `breu`: as duas
 * tabelas tinham exactamente as mesmas quatro colunas («Battement jeté · Battement tendu · Plié ·
 * Relevé»), o mesmo componente, e nada no ecrã dizia o que mudava de uma para a outra. A pergunta
 * que a coluna faz é o que as distingue, e é isto que a diz.
 */
const CATEGORIAS_DO_BLOCO = {
  tecnica: ['Pé', 'Peso', 'Perna', 'Quadril', 'Costas'],
  musicalidade: [],
  expressao: ['Braço', 'Cabeça'],
};

/**
 * AS CATEGORIAS DO CORPO QUE UM BLOCO OBSERVA — a lista, ou `[]` quando o bloco não observa o
 * corpo (a musicalidade observa a música, e o critério dela é o que o plano escreve).
 */
/** O RÓTULO de cada bloco de poiésis — o nome que os documentos e a folha escrevem. */
const ROTULO_DO_BLOCO = { musicalidade: 'Musicalidade', expressao: 'Expressão' };

function categoriasDoBloco(bloco) {
  const chave = semAcento(bloco);
  if (chave === 'musicalidade') return CATEGORIAS_DO_BLOCO.musicalidade.slice();
  if (chave === 'expressao') return CATEGORIAS_DO_BLOCO.expressao.slice();
  return CATEGORIAS_DO_BLOCO.tecnica.slice();
}

/** O EIXO de uma categoria do corpo — «Braço» → `expressao`, «Peso» → `tecnica`. */
function eixoDaCategoria(categoria) {
  const chave = semAcento(categoria);
  if (CATEGORIAS_DO_BLOCO.expressao.some((c) => semAcento(c) === chave)) return 'expressao';
  if (CATEGORIAS_DO_BLOCO.tecnica.some((c) => semAcento(c) === chave)) return 'tecnica';
  return '';
}

/**
 * QUE BLOCOS DE POIÉSIS AS CATEGORIAS DECLARAM — a leitura ao contrário da `CATEGORIAS_DO_BLOCO`.
 *
 * Palavras dela, 03/12/2026: «faltou o da expressão. Porque agora eu tenho lá braços que eu coloquei
 * dentro do GT». E, na mesma frase, a regra que isto implementa: «se tiver, por exemplo, cabeça
 * também, aí tem que entrar. Lembra que tudo isso é dinâmico, né? Não é monolítico. É decidido pelo
 * professor e o professor decide é o que acontece.»
 *
 * O QUE ELA DESCREVEU É UMA IMPLICAÇÃO: o professor decompôs o exercício em **Braço** (e, se
 * quiser, em **Cabeça**) no Estilo — e isso é ele a dizer que a expressão se trabalha ali. A
 * dimensão «Expressão» não é uma caixa que se marque à parte: ela entra porque o exercício declara
 * categorias que são dela.
 *
 * A MUSICALIDADE NÃO ENTRA POR AQUI — e não é uma falta: ela não tem categorias do corpo (`[]`), e
 * o critério dela é a frase que o professor escreve na justificativa do bloco. Uma implicação que a
 * inventasse seria a segunda resposta para a mesma pergunta.
 *
 * Devolve os RÓTULOS, na ordem canónica de `BLOCOS_DA_POIESIS` — quem chama não ordena outra vez.
 */
function blocosQueAsCategoriasDeclaram(categorias) {
  const declaradas = (Array.isArray(categorias) ? categorias : [])
    .map((c) => semAcento(c)).filter(Boolean);
  if (!declaradas.length) return [];
  const ditos = [];
  for (const chave of BLOCOS_DA_POIESIS) {
    const doBloco = CATEGORIAS_DO_BLOCO[chave] || [];
    if (!doBloco.length) continue;
    if (doBloco.some((c) => declaradas.indexOf(semAcento(c)) !== -1)) {
      ditos.push(ROTULO_DO_BLOCO[chave]);
    }
  }
  return ditos;
}

/** O campo da anamnese (pelo id) mede poiese? */
function ehCampoDaPoiese(id) {
  return CAMPOS_DA_POIESE.indexOf(String(id == null ? '' : id).trim().toLowerCase()) !== -1;
}

/** Sem acento, minúsculo — a forma de comparar rótulos que vêm de sítios diferentes. */
const semAcento = (t) => String(t == null ? '' : t)
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

/**
 * O BLOCO de uma dimensão: o que vem depois do separador («Técnica — Barra» → «Barra»).
 *
 * Tolera três formas, e as três existem no repositório: com eixo e travessão («Técnica — Barra»,
 * o que os POs gravados têm), só o bloco («Barra», o que passa a gravar-se), e o nome do próprio
 * eixo («Corpo»), que é bloco e eixo ao mesmo tempo e não se parte em duas.
 */
function blocoDaDimensao(rotulo) {
  const partes = String(rotulo == null ? '' : rotulo)
    .split(/\s+[—–-]\s+/).map((p) => p.trim()).filter(Boolean);
  return partes.length > 1 ? partes[partes.length - 1] : (partes[0] || '');
}

/** O EIXO de um bloco. O corpo não se confunde com a técnica: é eixo próprio. */
function eixoDoBloco(bloco) {
  const chave = semAcento(bloco);
  if (chave === 'corpo' || chave === 'corpo ') return 'corpo';
  return BLOCOS_DA_POIESIS.indexOf(chave) !== -1 ? 'poiesis' : 'tecnica';
}

/** O RÓTULO de um eixo a partir do id — «poiesis» → «Poiesis». Desconhecido devolve `''`. */
function rotuloDoEixo(id) {
  const achado = EIXOS.find((e) => e.id === semAcento(id));
  return achado ? achado.rotulo : '';
}


  return {
    EIXOS, BLOCOS_DA_POIESIS, CAMPOS_DA_POIESE, ehCampoDaPoiese,
    CATEGORIAS_DO_BLOCO, ROTULO_DO_BLOCO, categoriasDoBloco, eixoDaCategoria,
    blocosQueAsCategoriasDeclaram,
    semAcento, blocoDaDimensao, eixoDoBloco, rotuloDoEixo,
  };
}));

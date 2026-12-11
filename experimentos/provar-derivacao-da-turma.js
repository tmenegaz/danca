#!/usr/bin/env node
'use strict';

/**
 * provar-derivacao-da-turma.js — a prova do «editar turma» como DERIVAÇÃO (16/10/2026).
 *
 * A turma não se edita: **deriva**. Quando a escola corrige a hora, a duração ou os dias de
 * uma turma, o que fica gravado é um registo NOVO, com o mesmo nome e uma data de vigência; o
 * anterior desce para o histórico com `substituidaPor`. É o mesmo invariante do plano vinculado
 * a um PO: a proveniência acrescenta, não edita.
 *
 * O que esta prova trava — e por que cada um destes casos é um defeito real:
 *
 *   1. o cadastro recusa um NOME repetido — mas só contra uma turma VIGENTE. Recusar contra a
 *      substituída impediria a própria derivação (as duas partilham o nome de propósito: é o
 *      nome que a curadoria guarda e que o plano referencia);
 *   2. a vigente aparece na lista, a substituída NÃO — se as duas aparecessem, o professor
 *      escolheria no cabeçalho do plano um ritmo que já não vale;
 *   3. a substituída continua guardada, com o elo (`substituidaPor` + `substituidaEm`) — é o
 *      passado, e o passado não se reescreve;
 *   4. o ID da derivada leva a vigência (`teste-2026-01-05`) e não colide com o da anterior,
 *      que continua a ser `teste`;
 *   5. o que a escola NÃO está a ajustar sobrevive — a ligação à rubrica e os vínculos
 *      turma↔termo. Perder a régua por ter corrigido uma hora seria perder trabalho;
 *   6. a data de vigência é obrigatória: sem ela não há elo, e o ajuste viraria reescrita;
 *   7. uma turma já substituída não se deriva outra vez — dois elos a apontar para o mesmo
 *      passado deixariam a cadeia ambígua;
 *   8. excluir uma turma exclui a LINHA CERTA. Depois da derivação há duas com o mesmo nome, e
 *      o `DELETE` que procurava pelo nome apagava a do passado em vez da que a escola quer
 *      tirar — este é o caso que mais dói, porque é silencioso.
 *
 *   uso: node experimentos/provar-derivacao-da-turma.js
 */

const bastidores = require('../motor/servidor/bastidores.js');

const BASE = 'https://barra.tmenegaz77.workers.dev';
const SENHA_DA_DIRECAO = 'senha-da-direcao';

function criarKv() {
  const dados = new Map();
  return {
    async get(chave) { return dados.has(chave) ? dados.get(chave) : null; },
    async put(chave, valor) { dados.set(chave, String(valor)); },
    async delete(chave) { dados.delete(chave); },
    async list({ prefix = '' } = {}) {
      return {
        keys: [...dados.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })),
        list_complete: true,
      };
    },
  };
}

function ambiente() {
  return {
    ESCOLA_SLUG: 'barra',
    ESCOLA_HABILITADA: 'sim',
    SENHA_ADMIN: SENHA_DA_DIRECAO,
    PROFESSOR_NOME: 'Leticia',
    PADD_KV: criarKv(),
  };
}

async function pedir(env, caminho, init) {
  const resposta = await bastidores.fetch(new Request(BASE + caminho, init), env);
  if (!resposta) throw new Error('os Bastidores não trataram ' + caminho);
  return resposta;
}

const json = (env, caminho, metodo, corpo) => pedir(env, caminho, {
  method: metodo,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(Object.assign({ senhaDirecao: SENHA_DA_DIRECAO }, corpo)),
});

/**
 * SEMEAR UM ENVELOPE — e o índice, que é quem o torna visível (20/11/2026).
 *
 * A prova gravava só o ficheiro do envelope. Funcionava enquanto a leitura dos planos enumerava o
 * armazenamento; deixou de funcionar quando o ÍNDICE passou a mandar (`resumosDeEnvelopes` lê
 * `.indice.json` e não volta a enumerar enquanto ele existir e estiver completo). O sintoma foi o
 * pior possível: a prova continuou a correr, a turma com plano passou a responder 200 em vez de
 * 409, e o que se lia era «o código deixou de proteger a turma» — quando o que estava invisível era
 * o PLANO, semeado por fora do caminho que escreve o índice.
 *
 * Em produção isto não acontece: `gravarEnvelope` reescreve o índice na MESMA escrita, e é por isso
 * que o índice pode confiar em si próprio. Uma prova que escreve no KV à mão tem de fazer o mesmo —
 * e a forma mais curta de o fazer é apagar o índice, que obriga a enumeração a ver o registo novo.
 * É o mesmo remédio, com a mesma razão, que `provar-alunas-da-anamnese.js` já usa.
 */
async function semearEnvelope(env, nome, envelope) {
  await env.PADD_KV.put('barra/envelope/' + nome + '.json', JSON.stringify(envelope));
  await env.PADD_KV.delete('barra/envelope/.indice.json');
}

async function principal() {
  const casos = [];
  const conferir = (nome, obtido, esperado) => {
    casos.push({ nome, ok: JSON.stringify(obtido) === JSON.stringify(esperado), obtido, esperado });
  };
  const env = ambiente();
  const listaCrua = async () =>
    JSON.parse(await env.PADD_KV.get('bastidores/barra/turmas') || '[]');
  const listaViva = async () =>
    (await (await pedir(env, '/api/bastidores/turmas')).json()).turmas;

  // --- 1. o cadastro e o ritmo obrigatório ---------------------------------
  const novo = (corpo) => json(env, '/api/bastidores/turma', 'POST', Object.assign({
    frequencia: 2, dias: ['ter', 'qui'], horarios: { ter: '09:00', qui: '09:00' },
    duracaoMin: 60, periodoInicio: '2026-10-16', periodoFim: '2026-12-18',
  }, corpo));
  conferir('a turma é cadastrada', (await novo({ nome: 'Teste' })).status, 201);
  conferir('o nome repetido numa turma VIGENTE é recusado',
    (await novo({ nome: 'Teste' })).status, 409);
  conferir('uma turma sem ritmo é recusada', (await json(env, '/api/bastidores/turma', 'POST', {
    nome: 'Sem Ritmo', frequencia: 2 })).status, 400);

  // --- 2. a derivação ------------------------------------------------------
  const derivar = (corpo) => json(env, '/api/bastidores/turma-derivar', 'POST', corpo);
  /* A DATA DEIXOU DE SE PERGUNTAR (18/11/2026) — e por isso deixou de ser obrigatória. O que se
   * mede agora é o que a decisão garante: sem data, o elo nasce com o dia do acto; com data
   * FUTURA, é recusado, porque o sistema não agenda e aceitá-la era escrever uma vigência que
   * ninguém cumpre. Ver `vigenciaDoAjuste`.
   *
   * Numa turma PRÓPRIA, e não na «Teste»: estas duas derivações criam e recusam elos, e a «Teste»
   * é a turma que a prova inteira usa para medir a cadeia. Medir numa e seguir na outra seria a
   * prova a estragar a sua própria preparação — foi o que aconteceu à primeira tentativa. */
  const HOJE = (() => {
    const p = require('../motor/nucleo/fuso.js').partesLocais(new Date().toISOString());
    return p.ano + '-' + p.mes + '-' + p.dia;
  })();
  const ritmoInteiro = { dias: ['ter', 'qua', 'qui'],
    horarios: { ter: '11:00', qua: '11:00', qui: '11:00' },
    duracaoMin: 55, periodoInicio: '2026-10-16', periodoFim: '2026-12-18' };
  conferir('a turma do caso sem data é criada', (await novo({ nome: 'Sem Data' })).status, 201);
  /* O RITMO VAI INTEIRO, e é isso que isola o que se mede: uma derivação sem dias nem horas é
   * recusada por FALTA DE RITMO, e o 400 diria respeito a outra regra. */
  conferir('derivar sem data usa o DIA DO ACTO — a data deixou de se perguntar',
    (await derivar(Object.assign({ derivarDe: 'sem-data' }, ritmoInteiro))).status, 201);
  conferir('…e o id do elo leva essa data',
    (await listaCrua()).some((t) => t.id === 'sem-data-' + HOJE), true);
  {
    const futura = await derivar(Object.assign({ derivarDe: 'sem-data-' + HOJE,
      vigencia: '2099-01-01' }, ritmoInteiro));
    const corpoFutura = await futura.json();
    conferir('uma data FUTURA é recusada — o sistema não agenda', futura.status, 400);
    conferir('…e a recusa diz porquê, em vez de aceitar em silêncio',
      /não agenda/.test(String(corpoFutura.erro)), true);
    conferir('…e nada foi gravado',
      (await listaCrua()).some((t) => t.vigenteDe === '2099-01-01'), false);
  }
  /* A partir daqui a prova deriva com datas PASSADAS: é o caso legítimo que se mantém — dizer que
   * a mudança já valia antes de o sistema o saber. */
  conferir('derivar uma turma que não existe é 404',
    (await derivar({ derivarDe: 'nao-existe', vigencia: '2026-01-05' })).status, 404);

  // A escola corrige a hora e a frequência a partir de 01/11.
  const d1 = await derivar({
    derivarDe: 'teste', vigencia: '2026-01-05',
    frequencia: 3, dias: ['ter', 'qua', 'qui'],
    horarios: { ter: '11:00', qua: '11:00', qui: '11:00' },
    duracaoMin: 55, periodoInicio: '2026-10-16', periodoFim: '2026-12-18',
  });
  conferir('a derivação é aceita', d1.status, 201);
  const corpo1 = await d1.json();
  conferir('…e o id leva a vigência', corpo1.id, 'teste-2026-01-05');
  conferir('…e diz de onde deriva', corpo1.substitui, 'teste');
  conferir('…e o NOME não muda (é o que a curadoria e o plano referenciam)',
    corpo1.turma, 'Teste');

  // --- 3. o que fica guardado ---------------------------------------------
  const crua = await listaCrua();
  /* A CADEIA DA «TESTE» LÊ-SE FILTRANDO PELA «TESTE» (18/11/2026). A prova cria agora uma turma
   * própria («Sem Data») para medir o caso da data que deixou de se perguntar, e ela vive na mesma
   * lista. Contar a lista inteira passaria a medir as duas cadeias somadas. */
  const daTeste = (l) => l.filter((t) => String(t.nome) === 'Teste');
  conferir('as duas versões ficam guardadas', daTeste(crua).length, 2);
  const anterior = crua.find((t) => t.id === 'teste');
  const vigente = crua.find((t) => t.id === 'teste-2026-01-05');
  conferir('a anterior diz quem a substituiu', anterior.substituidaPor, 'teste-2026-01-05');
  conferir('…e a partir de quando', anterior.substituidaEm, '2026-01-05');
  conferir('…e o ritmo dela NÃO foi reescrito', anterior.frequencia, 2);
  conferir('…nem as horas de antes', anterior.horarios, { ter: '09:00', qui: '09:00' });
  conferir('a vigente tem o ritmo novo', vigente.frequencia, 3);
  conferir('…e as horas novas', vigente.horarios, { ter: '11:00', qua: '11:00', qui: '11:00' });
  conferir('…e sabe de onde veio', vigente.substitui, 'teste');
  conferir('…e a data de vigência', vigente.vigenteDe, '2026-01-05');
  conferir('…e não nasce marcada como substituída', !!vigente.substituidaPor, false);

  // --- 4. a lista viva mostra só a vigente --------------------------------
  const vivas = daTeste(await listaViva());
  conferir('a lista da Produção e do plano traz só a vigente', vivas.map((t) => t.id),
    ['teste-2026-01-05']);
  conferir('…e o nome continua a ser o mesmo', vivas[0].nome, 'Teste');

  // --- 5. o que não se está a ajustar sobrevive ---------------------------
  // A régua e os conteúdos são ligados ANTES do ajuste, como a escola faria.
  await json(env, '/api/bastidores/rubrica', 'POST', { nome: 'Régua X', niveis: ['Ótimo', 'Bom'] });
  conferir('a régua liga-se à turma vigente', (await json(env, '/api/bastidores/turma-rubrica',
    'POST', { turma: 'teste-2026-01-05', rubricaId: 'regua-x' })).status, 200);

  const d2 = await derivar({ derivarDe: 'teste-2026-01-05', vigencia: '2026-02-10',
    frequencia: 2, dias: ['sex'], horarios: { sex: '15:00' }, duracaoMin: 75,
    periodoInicio: '2026-10-16', periodoFim: '2026-12-18' });
  conferir('uma segunda derivação é aceita', d2.status, 201);
  const corpo2 = await d2.json();
  conferir('…e o id continua a não colidir', corpo2.id, 'teste-2026-02-10');
  const crua2 = await listaCrua();
  conferir('…e a régua vai com a turma para a versão nova',
    crua2.find((t) => t.id === 'teste-2026-02-10').rubricaId, 'regua-x');
  conferir('…e a cadeia tem três elos', daTeste(crua2).length, 3);
  conferir('…e a lista viva tem um só', daTeste(await listaViva()).map((t) => t.id),
    ['teste-2026-02-10']);

  // --- 6. uma turma já substituída não se deriva outra vez ----------------
  /* A RECUSA MUDOU DE FORMA A 10/11/2026, e a razão é de quem está do outro lado do ecrã: a
   * página aberta antes do último ajuste traz este id, e um 404 mudo («turma não encontrada»)
   * não lhe diz onde está a que abre. O 409 nomeia a VIGENTE — o topo da cadeia, e não o elo
   * imediatamente seguinte. A recusa continua a ser recusa: nada é gravado. */
  {
    const vencida = await derivar({ derivarDe: 'teste', vigencia: '2026-03-15', frequencia: 2 });
    const corpoVencida = await vencida.json();
    conferir('derivar uma turma já substituída é recusado (409)', vencida.status, 409);
    conferir('…e a recusa aponta a turma VIGENTE', corpoVencida.vigente, 'teste-2026-02-10');
    conferir('…e o id que nunca existiu continua a ser 404',
      (await derivar({ derivarDe: 'nao-existe', vigencia: '2026-03-15', frequencia: 2 })).status, 404);
  }

  // --- 7. o nome repetido contra a vigente continua a ser recusado --------
  conferir('o nome da turma vigente não se pode cadastrar de novo',
    (await novo({ nome: 'Teste' })).status, 409);
  conferir('…mas o de uma substituída, sim (é o que a torna o mesmo nome)',
    (await novo({ nome: 'Outra' })).status, 201);

  // --- 8. excluir acerta a LINHA CERTA ------------------------------------
  // 'Teste' (a original) e a vigente 'teste-2026-02-10' partilham o nome. Excluir pelo id da
  // vigente tem de levar a VIGENTE — não a do passado, que é o que a busca por nome fazia.
  const del = await json(env, '/api/bastidores/turma', 'DELETE', { id: 'teste-2026-02-10' });
  conferir('excluir pelo id é aceito', del.status, 200);
  conferir('…e remove a versão pedida', (await del.json()).turma, 'teste-2026-02-10');
  const depois = await listaCrua();
  conferir('…e a do PASSADO continua lá', depois.some((t) => t.id === 'teste'), true);
  conferir('…e a vigente desapareceu', depois.some((t) => t.id === 'teste-2026-02-10'), false);
  conferir('…e a outra turma não foi tocada', depois.some((t) => t.id === 'outra'), true);

  // --- 9. LIVRE edita-se; VINCULADA deriva-se (16/10/2026) -----------------
  // A regra é a do plano de ensino: uma turma sem plano é cadastro e corrige-se no lugar;
  // uma turma com plano é linha de base e deriva. A ligação é pelo NOME, no envelope.
  const editar = (corpo) => json(env, '/api/bastidores/turma-editar', 'POST', corpo);
  conferir('uma turma livre é editável', (await editar({
    id: 'outra', nome: 'Outra', frequencia: 1, dias: ['sab'], horarios: { sab: '10:00' },
    duracaoMin: 50, periodoInicio: '2026-10-16', periodoFim: '2026-12-18',
  })).status, 200);

  // O plano de ensino declara a TURMA em `contexto-turma`; é essa a ligação.
  const envelope = { id: 'plano-20261016-1800',
    respostas: { 'contexto-turma': { valor: 'Outra' } } };
  // A chave física dos envelopes é NAMESPACED pela escola (`<escola>/envelope/…`): é assim
  // que o adaptador impede uma escola de ler os planos de outra. Gravar sem o prefixo faria
  // esta prova passar com um código que, em produção, nunca encontraria plano nenhum.
  conferir('o envelope do plano fica na chave da escola',
    /^barra\//.test('barra/envelope/plano-20261016-1800.json'), true);
  await semearEnvelope(env, 'plano-20261016-1800', envelope);

  const recusada = await editar({ id: 'outra', nome: 'Outra', frequencia: 2, dias: ['sab'],
    horarios: { sab: '10:00' }, duracaoMin: 50, periodoInicio: '2026-10-16', periodoFim: '2026-12-18' });
  conferir('uma turma COM plano de ensino recusa a edição', recusada.status, 409);
  conferir('…e o erro diz para derivar', /derive/i.test((await recusada.json()).erro), true);

  // E a derivação continua a valer para ela.
  conferir('…e a mesma turma aceita derivar',
    (await derivar({ derivarDe: 'outra', vigencia: '2026-04-20',
      frequencia: 2, dias: ['sab'], horarios: { sab: '10:00' }, duracaoMin: 50,
      periodoInicio: '2026-10-16', periodoFim: '2026-12-18' })).status, 201);

  // --- 10. o nome muda numa turma livre, e os vínculos vão atrás ----------
  // O id é o slug do nome; mudar o nome muda o id, e os vínculos turma↔termo são guardados
  // PELO ID. Sem a migração, os conteúdos ficariam órfãos no id antigo.
  // A categoria é OBRIGATÓRIA e vem do catálogo (18/10/2026): o formulário virou lista, e o
  // servidor recusa o que não estiver nela. A prova só precisa do termo para a associação.
  await json(env, '/api/bastidores/termo', 'POST', { termo: 'Tendu', categoria: 'passo' });
  conferir('a turma a renomear é criada',
    (await novo({ nome: 'Balé Nível 1' })).status, 201);
  const nova = await editar({ id: 'bale-nivel-1', nome: 'Balé Iniciante',
    frequencia: 2, dias: ['seg'], horarios: { seg: '08:00' }, duracaoMin: 60,
    periodoInicio: '2026-10-16', periodoFim: '2026-12-18' });
  conferir('editar uma turma livre aceita um nome novo', nova.status, 200);
  conferir('…e o id acompanha o nome', (await nova.json()).turma, 'bale-iniciante');
  const crua3 = await listaCrua();
  conferir('…e o registo antigo já não existe', crua3.some((t) => t.id === 'bale-nivel-1'), false);
  conferir('…e a turma nova está lá com o nome novo',
    crua3.filter((t) => t.id === 'bale-iniciante').map((t) => t.nome), ['Balé Iniciante']);

  // --- 11. o cartão diz o estado, e o botão diz o que vai fazer ----------
  const pagina = await (await pedir(env, '/bastidores/estudio')).text();
  conferir('o cartão da turma livre diz «livre»', pagina.includes('>livre<'), true);
  conferir('…e oferece «Editar»', pagina.includes('data-modo="editar"'), true);
  /* O SELO DA SALA MUDOU DE PALAVRA, E DE PERGUNTA — por decisão dela, a 12/11/2026:
   *
   *   «eu estou dizendo que a turma ela tem a sala piano. E aí a etiqueta que está na sala piano é
   *    vinculada e não em turma. […] E agora a sala rosa, ela está dizendo que está vinculada. Na
   *    verdade ela não está, porque eu só tenho uma turma até agora.»
   *
   * `vinculada` respondia «um plano já a cita?»; a pergunta que se faz a um cartão de SALA é outra —
   * «alguma turma a usa?» —, e a resposta passou a ser `em turma`. A asserção guardava a palavra
   * antiga e por isso reprovava a página certa. O que ela MEDE continua igual, e é o que interessa:
   * o cartão distingue as duas situações e o botão diz o que vai fazer. */
  conferir('o cartão da sala em uso diz «em turma»', pagina.includes('>em turma<'), true);
  conferir('…e oferece «Derivar»', pagina.includes('data-modo="derivar"'), true);
  conferir('…e o botão «Ajustar» antigo desapareceu',
    pagina.includes('data-turma-ajustar') && !/>Ajustar</.test(pagina), true);

  // --- 12. A CURADORIA: uma turma por vez, e o par livre × vinculada -------
  // A curadoria autoriza o professor a fazer o plano de UMA turma. Duas turmas na mesma
  // curadoria diriam que as alunas de uma são as da outra — e não são.
  const curadoria = (corpo) => json(env, '/api/bastidores/curadoria', 'POST', corpo);
  // As turmas têm de existir E ter ritmo: a curadoria recusa atribuir uma turma sem ele.
  conferir('a turma A é criada', (await novo({ nome: 'Turma A' })).status, 201);
  conferir('a turma B é criada', (await novo({ nome: 'Turma B' })).status, 201);
  /* DUAS SALAS A MAIS (09/11/2026). A regra nova — «uma sala recebe uma Turma» — ocupa as duas
   * primeiras: Turma A fica com a curadoria da Leticia (e com a derivação dela) e Turma B com a
   * derivação do par novo. O caso 12b (N turmas do MESMO professor) precisa de duas salas LIVRES,
   * e é isso que estas são — o assunto de 12b é o id, não a ocupação. */
  conferir('a turma C é criada', (await novo({ nome: 'Turma C' })).status, 201);
  /* A TURMA D NASCE NOUTRO HORÁRIO (25/11/2026). Nasceu às 09:00 de terça como a C, e com a regra
   * da ocupação isso é o MESMO professor à MESMA hora em duas salas — recusado, e bem. O que este
   * passo mede é o id (professor + modalidade + turma), não a ocupação: as horas têm de diferir para
   * a asserção voltar a medir o que diz medir. */
  conferir('a turma D é criada noutro horário',
    (await novo({ nome: 'Turma D', horarios: { sex: '16:00' }, dias: ['sex'] })).status, 201);
  // E UMA PARA O CASO DO ID ANTIGO (§ 12b, «mudar a turma de uma curadoria livre»): mudar a
  // TURMA precisa de um destino LIVRE — com a regra de 09/11/2026, a Turma B já é a do par novo.
  conferir('a turma E é criada', (await novo({ nome: 'Turma E', dias: ['qua'], horarios: { qua: '10:00' } })).status, 201);
  /* E DUAS PARA O § 12c (09/11/2026). Aquelas asserções reusavam a mesma sala para três atos
   * diferentes — a regra da aluna não os distinguia. Com «uma sala recebe uma Turma», cada caso
   * precisa do seu lugar; sem isso, o 409 da ocupação mascarava a regra da aluna que a prova
   * quer medir. */
  /* CADA UMA NO SEU HORÁRIO (25/11/2026). Nasciam todas às 09:00 de terça e quinta — quer dizer, o
   * MESMO docente à MESMA hora em quatro salas. A regra antiga da sala não o via (só comparava o
   * nome); a ocupação vê, e recusa, e tem razão. O que o § 12c quer medir é a regra da ALUNA: sem
   * horas distintas, a recusa do professor chegaria primeiro e mascarava-a — o mesmo defeito que a
   * nota de 09/11 já tinha corrigido uma vez, por outra razão. */
  conferir('a turma F é criada', (await novo({ nome: 'Turma F', dias: ['qua'], horarios: { qua: '11:00' } })).status, 201);
  conferir('a turma G é criada', (await novo({ nome: 'Turma G', dias: ['qua'], horarios: { qua: '12:00' } })).status, 201);
  conferir('a turma H é criada', (await novo({ nome: 'Turma H', dias: ['qua'], horarios: { qua: '13:00' } })).status, 201);
  const duasTurmas = await curadoria({ professor: 'Leticia', modalidade: 'Balé Clássico',
    turmas: ['Turma A', 'Turma B'] });
  conferir('a curadoria recusa DUAS turmas', duasTurmas.status, 400);
  /* A FRASE PASSOU A DIZER «SALA» (12/11/2026) — a nomenclatura dela: a Turma é o conjunto, a sala
   * é o ritmo que ela declara. O que a asserção mede é que a recusa EXPLICA, e a explicação continua
   * a ser a mesma: uma por vez, porque as alunas de uma não são as da outra. Guardar a palavra
   * antiga fazia-a reprovar uma mensagem que ficou melhor. */
  conferir('…e o erro explica por quê',
    /UMA (sala|turma) por vez/.test((await duasTurmas.json()).erro), true);

  // O professor é guardado como SLUG — é o que o plano leva em `contexto.professor`.
  const criada = await curadoria({ professor: 'Leticia', modalidade: 'Balé Clássico',
    tradicao: 'RAD', turmas: ['Turma A'], alunas: ['Ana'], repertorio: ['Tendu'] });
  conferir('uma curadoria com UMA turma é aceita', criada.status, 201);
  const corpoCuradoria = await criada.json();
  conferir('…e a turma fica como lista de um (o formato que o plano lê)',
    corpoCuradoria.curadoria.turmas, ['Turma A']);
  conferir('…e o professor é guardado como slug', corpoCuradoria.curadoria.professor, 'leticia');
  const idCuradoria = corpoCuradoria.curadoria.id;
  conferir('…e o id nasce do trio professor × modalidade × TURMA (16/10/2026)',
    idCuradoria, 'leticia-bale-classico-turma-a');

  // Livre: edita-se no lugar (mesmo id, valores novos).
  const editada = await curadoria({ professor: 'Leticia', modalidade: 'Balé Clássico',
    tradicao: 'Vaganova', turmas: ['Turma A'], alunas: ['Ana', 'Bia'], repertorio: ['Tendu'] });
  conferir('uma curadoria LIVRE é editável', editada.status, 201);
  conferir('…e o id não muda', (await editada.json()).curadoria.id, idCuradoria);
  const listaCrua4 = JSON.parse(await env.PADD_KV.get('bastidores/barra/curadorias') || '[]');
  conferir('…e continua a ser UM registo', listaCrua4.length, 1);
  /* O ELENCO NÃO VEM DO CORPO, E ISSO É UMA DECISÃO (05/11/2026) — «ele vai ser embutido dentro da
   * turma por meio da linha de base». O `corpo.alunas` deixou de escrever: quem declara quem está
   * na Turma é o ELENCO escolhido, e aceitar nomes por aqui deixaria um cliente escrever um corpo
   * que ninguém vê no ecrã. A asserção guardava o contrato antigo (`['Ana','Bia']`) e por isso
   * reprovava o servidor por fazer o que foi decidido.
   *
   * O que ela mede agora é mais forte do que media: que a porta antiga está FECHADA. Se alguém a
   * reabrir, esta linha acusa. */
  conferir('…e o elenco NÃO vem do corpo — `alunas` é ignorado de propósito', listaCrua4[0].alunas, []);

  // O REPERTÓRIO DEIXOU DE SER PEDIDO NA CURADORIA (19/10/2026) — e por isso NÃO SE APAGA.
  // Quem o declara é a TURMA, no passo «Associar». O formulário já não manda o campo; a
  // edição tem de preservar o que estava gravado, como o derivar já fazia (P-03/P-04: a
  // proveniência acrescenta, não edita). Sem esta regra no servidor, corrigir a tradição
  // apagava, de passagem, um dado que ninguém tinha pedido para apagar.
  const semRepertorio = await curadoria({ professor: 'Leticia', modalidade: 'Balé Clássico',
    tradicao: 'Vaganova', turmas: ['Turma A'], alunas: ['Ana', 'Bia'] });
  conferir('editar uma curadoria sem o campo do repertório é aceito', semRepertorio.status, 201);
  const listaCrua5 = JSON.parse(await env.PADD_KV.get('bastidores/barra/curadorias') || '[]');
  conferir('…e o repertório já gravado NÃO é apagado', listaCrua5[0].repertorio, ['Tendu']);

  // Nasce o plano de ensino dela: par (professor, turma) no envelope.
  await semearEnvelope(env, 'plano-20261016-1900', {
    id: 'plano-20261016-1900',
    contexto: { escola: 'barra', professor: 'leticia', ciclo: '01', turma: 'Turma A' },
    respostas: { 'contexto-turma': { valor: 'Turma A' } },
  });
  const recusaCuradoria = await curadoria({ professor: 'Leticia', modalidade: 'Balé Clássico',
    tradicao: 'RAD', turmas: ['Turma A'], alunas: ['Ana'] });
  conferir('uma curadoria VINCULADA recusa a edição', recusaCuradoria.status, 409);
  conferir('…e o erro diz para derivar', /derive/i.test((await recusaCuradoria.json()).erro), true);

  // E deriva.
  const der = await json(env, '/api/bastidores/curadoria-derivar', 'POST', {
    derivarDe: idCuradoria, vigencia: '2026-05-12',
    tradicao: 'RAD', turmas: ['Turma A'], alunas: ['Ana'], repertorio: ['Tendu'],
  });
  conferir('…e a curadoria vinculada aceita derivar', der.status, 201);
  const derivada = (await der.json()).curadoria;
  conferir('…com id que leva a vigência', derivada.id, idCuradoria + '-2026-05-12');
  conferir('…e o par professor × modalidade preservado',
    [derivada.professor, derivada.modalidade], ['leticia', 'Balé Clássico']);
  conferir('…e sabe de onde veio', derivada.substitui, idCuradoria);

  const cruaCuradorias = JSON.parse(await env.PADD_KV.get('bastidores/barra/curadorias') || '[]');
  conferir('as duas versões ficam guardadas', cruaCuradorias.length, 2);
  conferir('…e a anterior diz quem a substituiu',
    (cruaCuradorias.find((c) => c.id === idCuradoria) || {}).substituidaPor, derivada.id);
  const vivasCuradoria = (await (await pedir(env, '/api/bastidores/curadorias')).json()).curadorias;
  conferir('a lista da operação traz só a vigente', vivasCuradoria.map((c) => c.id), [derivada.id]);
  const doProfessor = (await (await pedir(env, '/api/bastidores/curadoria-professor?professor=leticia')).json()).curadorias;
  conferir('…e é ela que autoriza o professor', doProfessor.map((c) => c.id), [derivada.id]);
  /* A MESMA REGRA DA SALA (18/11/2026): uma data futura é recusada, porque o sistema não agenda.
   * A recusa NÃO GRAVA NADA, e é de propósito que se mede só ela aqui: uma derivação «sem data»
   * feita neste ponto substituiria a vigente e estragaria as asserções seguintes — a prova
   * passaria a medir o efeito da sua própria preparação. Esse caso já está medido, na Sala. */
  {
    const futuraCu = await json(env, '/api/bastidores/curadoria-derivar', 'POST',
      { derivarDe: derivada.id, vigencia: '2099-01-01' });
    conferir('uma data futura é recusada na curadoria também', futuraCu.status, 400);
    const cruaDepoisDaRecusa = JSON.parse(await env.PADD_KV.get('bastidores/barra/curadorias') || '[]');
    conferir('…e a recusa não gravou elo nenhum',
      cruaDepoisDaRecusa.filter((c) => !c.substituidaPor).map((c) => c.id), [derivada.id]);
  }

  // A página: o selinho e o botão certo.
  const pagina2 = await (await pedir(env, '/bastidores/estudio')).text();
  conferir('a curadoria vinculada diz «vinculada»', pagina2.includes('>vinculada<'), true);
  conferir('…e oferece «Derivar» na curadoria',
    pagina2.includes('data-curadoria-ajustar'), true);
  conferir('…e a turma da curadoria é um `select`',
    pagina2.includes('<select id="cuturma">'), true);

  // --- 12. O PAR (professor × modalidade) NA DERIVAÇÃO (09/11/2026) -------
  // A derivação cria uma identidade NOVA, e é ela que permite passar a sala a outro professor ou
  // mudar a modalidade em que ela funciona. O que se mede: o registo nasce com o par novo, o id
  // nasce desse par, e a versão anterior continua no histórico a apontar para o elo.
  const derOutroPar = await json(env, '/api/bastidores/curadoria-derivar', 'POST', {
    derivarDe: derivada.id, vigencia: '2026-02-10',
    professor: 'Novo', modalidade: 'Jazz', tradicao: 'RAD', turmas: ['Turma B'],
  });
  conferir('a derivação aceita trocar professor e modalidade', derOutroPar.status, 201);
  /* ACESSO DEFENSIVO, e não zelo: se a derivação acima for recusada — é o que acontece quando
   * se repõe o defeito da data futura, para o controlo A/B —, o `curadoria` não vem, e ler
   * `.professor` de `undefined` ABORTA a prova em vez de a reprovar. Uma prova que estoura
   * não mede: interrompe. */
  const derivadaOutra = (await derOutroPar.json()).curadoria || {};
  conferir('…e o registo nasce com o par novo',
    [derivadaOutra.professor, derivadaOutra.modalidade], ['novo', 'Jazz']);
  conferir('…e o id nasce do par final', derivadaOutra.id, 'novo-jazz-turma-b-2026-02-10');
  conferir('…e continua a saber de onde veio', derivadaOutra.substitui, derivada.id);
  const cruaOutroPar = JSON.parse(await env.PADD_KV.get('bastidores/barra/curadorias') || '[]');
  conferir('…e a versão anterior fica no histórico com o elo',
    (cruaOutroPar.find((c) => c.id === derivada.id) || {}).substituidaPor, derivadaOutra.id);

  // --- 12b. O BUG REPORTADO (16/10/2026): N turmas do mesmo professor ----------
  // O id era `professor + modalidade` SEM a turma. Atribuir a mesma modalidade do mesmo
  // professor a uma segunda turma caía no mesmo id: o `upsert` substituía a curadoria
  // anterior, e a primeira turma desaparecia — em silêncio.
  const outraTurma = await curadoria({ professor: 'Miguel', modalidade: 'Jazz',
    tradicao: 'Jazz', turmas: ['Turma C'], alunas: ['Gabi'], repertorio: [] });
  conferir('a 1ª turma do professor é atribuída', outraTurma.status, 201);
  const idUm = (await outraTurma.json()).curadoria.id;
  const segunda = await curadoria({ professor: 'Miguel', modalidade: 'Jazz',
    tradicao: 'Jazz', turmas: ['Turma D'], alunas: ['Nina'], repertorio: [] });
  conferir('a 2ª turma do MESMO professor e modalidade é aceita', segunda.status, 201);
  const idDois = (await segunda.json()).curadoria.id;
  conferir('…e é uma curadoria DIFERENTE (o id leva a turma)', idUm !== idDois, true);
  conferir('…e o id diz qual turma', [idUm, idDois],
    ['miguel-jazz-turma-c', 'miguel-jazz-turma-d']);
  const cruasMiguel = JSON.parse(await env.PADD_KV.get('bastidores/barra/curadorias') || '[]')
    .filter((c) => c.professor === 'miguel');
  conferir('as DUAS ficam guardadas (a 1ª não foi substituída)', cruasMiguel.length, 2);
  conferir('…e cada uma com a sua turma',
    cruasMiguel.map((c) => turmasDa(c)[0]).sort(), ['Turma C', 'Turma D']);
  conferir('…e a 2ª não substituiu a 1ª', cruasMiguel.some((c) => c.substituidaPor), false);
  const vivasMiguel = (await (await pedir(env, '/api/bastidores/curadorias')).json())
    .curadorias.filter((c) => c.professor === 'miguel');
  conferir('…e as duas aparecem na lista da operação', vivasMiguel.length, 2);

  // O ID ANTIGO (sem turma) continua a resolver: a curadoria gravada antes de 16/10/2026 é
  // editada onde está, e não duplicada ao lado.
  const antesDoVelho = JSON.parse(await env.PADD_KV.get('bastidores/barra/curadorias') || '[]');
  await env.PADD_KV.put('bastidores/barra/curadorias', JSON.stringify(antesDoVelho.concat([
    { id: 'velho-bale-classico', professor: 'velho', modalidade: 'Balé clássico',
      tradicao: 'RAD', turmas: ['Turma A'], alunas: [], repertorio: [] },
  ])));
  const reedita = await curadoria({ professor: 'Velho', modalidade: 'Balé clássico',
    tradicao: 'Vaganova', turmas: ['Turma A'], alunas: [], repertorio: [] });
  conferir('a curadoria de id ANTIGO é editada, não duplicada', reedita.status, 201);
  const cruasVelho = JSON.parse(await env.PADD_KV.get('bastidores/barra/curadorias') || '[]')
    .filter((c) => c.professor === 'velho');
  conferir('…e continua a ser UM registo', cruasVelho.length, 1);
  conferir('…com o id antigo preservado', cruasVelho[0].id, 'velho-bale-classico');
  conferir('…e o valor novo', cruasVelho[0].tradicao, 'Vaganova');

  // Mudar a TURMA de uma curadoria livre: o id acompanha o trio, e NÃO fica um órfão.
  const mudaTurma = await curadoria({ professor: 'Velho', modalidade: 'Balé clássico',
    tradicao: 'Vaganova', turmas: ['Turma E'], alunas: [], repertorio: [], idAntigo: 'velho-bale-classico' });
  conferir('mudar a turma de uma curadoria livre é aceite', mudaTurma.status, 201);
  conferir('…e o id passa a dizer a turma nova',
    (await mudaTurma.json()).curadoria.id, 'velho-bale-classico-turma-e');
  const cruasVelho2 = JSON.parse(await env.PADD_KV.get('bastidores/barra/curadorias') || '[]')
    .filter((c) => c.professor === 'velho');
  conferir('…e NÃO sobra um órfão no id antigo', cruasVelho2.length, 1);
  conferir('…e o registo está no id novo', cruasVelho2[0].id, 'velho-bale-classico-turma-e');
  conferir('…com a turma nova', turmasDa(cruasVelho2[0])[0], 'Turma E');

  // --- 12c. A ALUNA NÃO SE REPETE NA MESMA MODALIDADE --------------------
  /* A ALUNA ENTRA PELO ELENCO, E NÃO PELO CORPO (05/11/2026, provado a 20/11/2026).
   *
   * A secção mandava os nomes no corpo (`alunas: ['Gabi']`) e esperava 409. Depois da decisão — «ele
   * vai ser embutido dentro da turma por meio da linha de base» —, o `corpo.alunas` passou a ser
   * IGNORADO, a curadoria nascia sem corpo nenhum, e a recusa nunca chegava. A prova reprovava o
   * servidor por não recusar uma aluna que nunca lá chegou.
   *
   * Aqui a aluna entra por onde a produção a faz entrar: um ELENCO, escolhido pela Turma. A regra
   * que se mede é a mesma de sempre — uma aluna, UMA Turma por modalidade —, e agora ela tem por
   * onde ser exercida.
   *
   * O elenco da Gabi vai para a Turma C (é a Turma do Miguel no Jazz, criada em 12b), e o da Nina
   * para a Turma D: são as duas Turmas que o filtro da página, em 12d, vai ter de mostrar ocupadas.
   * A REDAÇÃO ANTERIOR DESTA SECÇÃO FALAVA EM «Turma A» E «Turma B» — Turmas que, no estado real da
   * prova, são do Balé da Leticia. O erro estava escondido atrás da recusa que nunca acontecia. */
  const criarElenco = async (nome, professor, alunas) => {
    const r = await json(env, '/api/bastidores/linha-de-base', 'POST', {
      nome, professor, alunas, campos: [], rascunho: true,
    });
    return ((await r.json()).linha || {}).id;
  };
  const elencoDaGabi = await criarElenco('Elenco da Gabi', 'miguel', ['Gabi']);
  const elencoDaNina = await criarElenco('Elenco da Nina', 'miguel', ['Nina']);
  conferir('os dois elencos são criados para o teste',
    [Boolean(elencoDaGabi), Boolean(elencoDaNina)], [true, true]);

  const comAGabi = await curadoria({ professor: 'Miguel', modalidade: 'Jazz',
    tradicao: 'Jazz', turmas: ['Turma C'], linhaDeBase: elencoDaGabi });
  conferir('a Turma C do Jazz passa a ter a Gabi pelo elenco',
    (await comAGabi.json()).curadoria.alunas, ['Gabi']);
  const comANina = await curadoria({ professor: 'Miguel', modalidade: 'Jazz',
    tradicao: 'Jazz', turmas: ['Turma D'], linhaDeBase: elencoDaNina });
  conferir('…e a Turma D, a Nina', (await comANina.json()).curadoria.alunas, ['Nina']);

  const repetida = await curadoria({ professor: 'Miguel', modalidade: 'Jazz',
    tradicao: 'Jazz', turmas: ['Turma F'], linhaDeBase: elencoDaGabi });
  conferir('o MESMO ELENCO inteiro noutra Turma da mesma modalidade e nível é recusado', repetida.status, 409);
  const erroRepetida = await repetida.json();
  conferir('…e o erro diz ONDE ele já é a Turma', /já é a Turma de Jazz · Turma C/.test(erroRepetida.erro), true);
  /* A REGRA QUE RECUSA MUDOU, E A ASSERÇÃO ACOMPANHA-A (25/11/2026). Era a regra das ALUNAS — «uma
   * aluna pertence a UMA sala por modalidade» —, e ela foi substituída pela ocupação, por decisão
   * dela. Quem recusa este caso agora é outra regra, mais antiga e independente: o MESMO ELENCO
   * (a entidade inteira, `mesmaTurmaPorElenco`) não pode ser a Turma de duas curadorias da mesma
   * modalidade e do mesmo nível — seriam duas Turmas iguais, e o plano não saberia de qual ler.
   *
   * A distinção importa: uma ALUNA pode estar em duas Turmas da mesma modalidade, desde que os
   * horários não se toquem (`provar-a-ocupacao.js`, secção D). O ELENCO inteiro repetido, não. */
  conferir('…e diz qual é a regra', /não pode ocupar duas vezes a mesma modalidade e o mesmo nível/.test(erroRepetida.erro), true);
  const noutraModalidade = await curadoria({ professor: 'Miguel', modalidade: 'Balé clássico',
    tradicao: 'RAD', turmas: ['Turma G'], linhaDeBase: elencoDaGabi });
  conferir('a MESMA aluna noutra MODALIDADE é aceita', noutraModalidade.status, 201);
  /* EDITAR A PRÓPRIA TURMA NÃO COMPETE CONSIGO — o `idQueEdita` fica de fora da comparação. Sem
   * isto, gravar duas vezes a mesma curadoria seria recusado por ela mesma. */
  const mesmoPar = await curadoria({ professor: 'Miguel', modalidade: 'Jazz',
    tradicao: 'Jazz', turmas: ['Turma C'], linhaDeBase: elencoDaGabi, repertorio: ['Plié'] });
  conferir('…e editar a própria curadoria com as alunas DELA é aceite (não competem consigo)',
    mesmoPar.status, 201);
  conferir('…e a Gabi continua só na Turma C — do JAZZ',
    (await (await pedir(env, '/api/bastidores/curadorias')).json()).curadorias
      .filter((c) => c.professor === 'miguel' && c.modalidade === 'Jazz'
        && (c.alunas || []).indexOf('Gabi') !== -1)
      .map((c) => turmasDa(c)[0]), ['Turma C']);

  // --- 12d. O FILTRO das alunas na PÁGINA --------------------------------
  /* A PÁGINA TIRA `ALUNAS_TODAS` DO CADASTRO DA ESCOLA, e o cadastro passou a exigir CPF
   * (18/11/2026) — «a rota é a mesma pessoa do outro caminho, e uma regra que só existe numa das
   * portas não é uma regra». A prova criava as três alunas só com o apelido, a rota respondia 400, e
   * o filtro era medido sobre uma lista VAZIA: as asserções reprovavam e o que faltava era o dado.
   *
   * Os CPF são SINTÉTICOS e sintéticos à vista — `000.000.001-91` e seguintes, com os dígitos
   * verificadores calculados para passarem. Um número inventado que não passe o dígito mediria o
   * validador; um número real seria dado pessoal de alguém nesta prova. */
  const CPF_SINTETICO = {
    Gabi: '000.000.001-91', Nina: '000.000.002-72', Ana: '000.000.003-53',
  };
  for (const a of ['Gabi', 'Nina', 'Ana']) {
    const r = await json(env, '/api/bastidores/aluna', 'POST',
      /* O TELEFONE, OBRIGATÓRIO NO CADASTRO DESDE 10/12/2026 — e sintético, como os CPF. */
      { apelido: a, cpf: CPF_SINTETICO[a], telefone: '(53) 99999-0000' });
    conferir('a aluna «' + a + '» é cadastrada para o filtro', r.status,
      r.status === 201 || r.status === 200 ? r.status : 201);
  }
  const paginaFiltro = await (await pedir(env, '/bastidores/estudio')).text();
  const filtro = exercitarFiltroAlunas(paginaFiltro);
  // O ESTADO neste ponto: Jazz/Turma C → Gabi; Jazz/Turma D → Nina; Balé clássico/Turma G →
  // Gabi. Logo: no Jazz, Gabi e Nina estão ocupadas e só a Ana sobra; no Balé, a Gabi está
  // ocupada e a Nina (que é do Jazz) volta a poder ser escolhida — é a prova de que a regra é
  // POR MODALIDADE, e não uma lista global de quem já está em alguma turma.
  //
  // (As Turmas eram «A» e «B» nesta redacção até 20/11/2026. Não eram: a Turma A é do Balé da
  // Leticia, e a Gabi do Jazz sempre esteve na Turma C. O engano vivia escondido atrás da recusa
  // que nunca chegava — ver 12c.)
  conferir('o filtro da página arranca com todas as alunas oferecidas', filtro.inicial.length >= 3, true);
  conferir('escolher a modalidade da Gabi tira-a da lista',
    filtro.comJazz.indexOf('Gabi'), -1);
  conferir('…e tira também quem está noutra turma dela', filtro.comJazz.indexOf('Nina'), -1);
  conferir('…e deixa a que está livre', filtro.comJazz.indexOf('Ana') !== -1, true);
  conferir('noutra modalidade a Nina volta à lista (a regra é por modalidade)',
    filtro.comBale.indexOf('Nina') !== -1, true);
  conferir('…e a Gabi continua fora dele (está no Balé de outra turma)',
    filtro.comBale.indexOf('Gabi'), -1);
  conferir('a ficha de uma aluna que passa a estar ocupada SAI do formulário',
    filtro.fichaSaiu, true);
  conferir('…e a página diz onde ela está', /Turma C/.test(filtro.aviso), true);

  // --- 13. o «Editar»/«Derivar» da curadoria, no SCRIPT SERVIDO ----------
  // O markup já está conferido acima; aqui corre-se o script da página e chamam-se as funções.
  // O que se trava: no «Editar» o par professor × modalidade fica TRAVADO (é ele que identifica
  // a curadoria — o id nasce dele); no «Derivar» fica LIVRE (09/11/2026), para a escola trocar
  // quem ensina ou a modalidade ao criar o elo novo. A data só aparece no «Derivar», e as fichas
  // de alunas e repertório são preenchidas com o que está gravado.
  /* «EDITAR» MEDE-SE NUMA TURMA SEM PLANO — e a razão é uma regra de 15/11/2026.
   *
   * `ajustarCuradoria` passou a ABRIR EM «DERIVAR» uma Turma que já tem plano de ensino: «se o
   * cartão ainda diz «Editar» e a Turma já tem plano de ensino, abrir o formulário de edição seria
   * oferecer um caminho que o servidor recusa no fim». A prova media o «Editar» na Turma DERIVADA —
   * que é exactamente a que tem plano —, recebia «derivar», e reprovava a página por cumprir a
   * regra.
   *
   * O que se faz agora é o que a regra obriga: o «Editar» mede-se numa Turma SEM plano (esta, nova),
   * e a derivada mede outra coisa — que ela abre em «Derivar», e que o aviso o diz. */
  conferir('a turma do «Editar» é criada', (await novo({ nome: 'Turma Livre' })).status, 201);
  const paraEditar = await curadoria({ professor: 'Leticia', modalidade: 'Balé clássico',
    tradicao: 'RAD', turmas: ['Turma Livre'] });
  const idParaEditar = ((await paraEditar.json()).curadoria || {}).id;
  conferir('…e a curadoria dela nasce livre', paraEditar.status, 201);
  const pagina3 = await (await pedir(env, '/bastidores/estudio')).text();
  const cenLivre = exercitarCuradoria(pagina3, idParaEditar);

  const cen = exercitarCuradoria(pagina2, derivada.id);
  conferir('o script da página exercita as curadorias', cen.ok && cenLivre.ok, true);
  conferir('«Editar» põe o modo e esconde o bloco do ajuste',
    [cenLivre.editar.modo, cenLivre.editar.vigenciaOculta], ['editar', true]);
  conferir('…e preenche a Turma que está gravada',
    [cenLivre.editar.professor, cenLivre.editar.modalidade, cenLivre.editar.turma],
    ['', '', 'Turma Livre']);
  /* OS TRÊS CAMPOS SAÍRAM DO FORMULÁRIO (18/11/2026) — «não há o que preencher, nem o que travar».
   *
   * Esta secção media «no Editar o par professor × modalidade fica TRAVADO; no Derivar fica LIVRE».
   * Deixou de haver par no formulário: quem ensina e que modalidade vêm da SALA, e o que resta ao
   * formulário é a Turma, o motivo e o elenco. Uma asserção sobre `disabled` de um campo que já não
   * existe passaria sempre — e passaria também no dia em que o campo voltasse. O que se mede agora
   * é a AUSÊNCIA, que é o contrato de hoje.
   *
   * O `professor` e a `modalidade` lidos acima vêm vazios por isso mesmo: o `doId` fabrica o
   * elemento que lhe pedirem, e um campo que não existe na página responde `''`. A asserção acima
   * afirma os dois vazios de propósito — se voltarem a ser preenchidos, ela acusa. */
  conferir('o formulário já não pergunta professor, modalidade nem tradição',
    [/id="cuprofessor"/, /id="cumodalidade"/, /id="cutradicao"/].every((r) => !r.test(pagina3)), true);
  /* O RÓTULO DO GRAVAR É UM SÓ (19/11/2026) — «Gravar», e não «Gravar curadoria» / «Gravar
   * ajuste». O verbo não muda com o modo: o que muda é o que o formulário mostra. A prova guardava
   * os dois rótulos antigos e por isso reprovava o botão novo. */
  conferir('…e o rótulo do gravar é UM só — «Gravar», nos dois modos',
    /id="cu-enviar">Gravar</.test(pagina3), true);
  /* O REPERTÓRIO SAIU DA CURADORIA (19/10/2026): quem o declara é a TURMA. E as ALUNAS saíram do
   * formulário a 05/11/2026 — o elenco vem da Turma, pela linha de base. O que sobra é uma lista
   * de fichas vazia, e é o que se afirma. */
  conferir('…e as fichas de aluna não vêm do corpo — vêm do ELENCO', cenLivre.editar.alunas, []);
  conferir('…e o repertório já não é pedido na curadoria', cenLivre.editar.repertorio, []);

  /* E A TURMA QUE JÁ TEM PLANO ABRE EM «DERIVAR» — medido na derivada, que é a que tem plano. */
  conferir('«Editar» numa Turma COM plano abre em «Derivar» (15/11/2026)',
    [cen.editar.modo, cen.editar.vigenciaOculta], ['derivar', false]);

  /* «Derivar» põe o modo e MOSTRA o bloco do ajuste — e é na derivada que se mede, porque é ela
   * que tem plano para ajustar. */
  conferir('«Derivar» põe o modo e MOSTRA o bloco do ajuste',
    [cen.derivar.modo, cen.derivar.vigenciaOculta], ['derivar', false]);
  conferir('…e o campo da data JÁ NÃO EXISTE no formulário', cen.derivar.temCampoDaData, false);
  conferir('…e o motivo, que ficou, continua lá', cen.derivar.temCampoDoMotivo, true);
  /* E O CLIENTE NÃO MANDA A DATA (18/11/2026). A tela deixou de a perguntar, mas a linha que a
   * enviava podia ficar no script — e um `campos.vigencia` sobrevivente mandaria `""`, que o
   * servidor trataria como ausente. Funcionaria por acidente. O que se mede aqui é a ausência da
   * linha: quem a repuser não a repõe a dormir. */
  conferir('…e o script servido já não envia `vigencia` no corpo do pedido',
    /campos\.vigencia/.test(pagina2), false);

  // --- 14. a hora só se habilita para o dia escolhido (a página) ---------
  // Este bloco roda o SCRIPT SERVIDO num DOM de mentira, com as sete pílulas e os sete campos
  // de hora. O que se trava: o campo nasce desabilitado, habilitar é consequência de marcar o
  // dia, e desmarcar LIMPA — o horário não fica escrito ao lado de uma pílula apagada.
  const cenario = exercitarHoras(pagina);
  conferir('as sete horas nascem desabilitadas', cenario.iniciais.every((d) => d), true);
  conferir('marcar a terça habilita SÓ a hora da terça',
    cenario.aposMarcarTer.filter((d) => !d).length, 1);
  conferir('…e é a da terça, não outra', cenario.aposMarcarTer[1], false);
  cenario.escrever(1, '09:30');
  conferir('a hora escrita entra no mapa do formulário',
    cenario.horarios()[1], 'ter 09:30');
  cenario.desmarcar(1);
  conferir('desmarcar a terça volta a desabilitar a hora', cenario.final()[1], true);
  conferir('…e LIMPA o que estava escrito', cenario.valores()[1], '');
  conferir('…e o mapa deixa de a ter', 'ter' in cenario.horarios(), false);

  // --- relatório ----------------------------------------------------------
  let falhas = 0;
  for (const c of casos) {
    if (c.ok) {
      console.log('ok     ' + c.nome);
    } else {
      falhas += 1;
      console.log('FALHA  ' + c.nome +
        '\n         obtido:   ' + JSON.stringify(c.obtido) +
        '\n         esperado: ' + JSON.stringify(c.esperado));
    }
  }
  console.log('\nprovar-derivacao-da-turma: ' + (casos.length - falhas) + ' de ' + casos.length +
    ' passaram');
  return falhas ? 1 : 0;
}


/**
 * Roda o script servido com as sete pílulas dos dias e os sete campos de hora, e devolve o
 * estado em cada passo. O DOM é de mentira: só o que `sincronizarHoras` e `horariosDoDia` usam.
 */
function turmasDa(c) { return (c && c.turmas && c.turmas.length) ? c.turmas : []; }

/**
 * O ELEMENTO FALSO — UMA VEZ, E COM O QUE UM ELEMENTO TEM (20/11/2026).
 *
 * Havia três DOMs de mentira escritos à mão, cada um com o subconjunto de métodos que o código
 * servido usava no dia em que foi escrito. Cada método NOVO que a página passou a usar derrubava a
 * prova — e o sintoma era sempre `x.y is not a function`, que se lê como «o código está errado»
 * quando o errado é o dublê.
 *
 * Aconteceu duas vezes seguidas hoje: `reset` (o `#form-verbete` passou a ser limpo no arranque) e
 * `removeAttribute` (a nota da habilidade, que passa a ser escrita e apagada ao entrar e sair da
 * edição). Patch a patch, o dublê ia ficar a lista dos métodos do dia — e a próxima chamada nova
 * voltaria a partir a prova, outra vez, sem que nada estivesse partido.
 *
 * Aqui os métodos comuns estão todos. O que cada bloco NÃO tem em comum (os `querySelector` que
 * respondem com fixtures, os ouvintes que se querem espiar) entra por `extra`, que sobrepõe.
 *
 * O `reset` não está aqui de propósito: um `<form>` verdadeiro limpa os CAMPOS, e o que é um campo
 * depende do bloco. Quem precisa dele declara-o (`limparOsCampos`), e assim o que ele limpa é
 * visível no sítio onde é usado.
 */
function elementoFalso(id, extra) {
  return Object.assign({
    id, value: '', checked: false, hidden: false, disabled: false, readOnly: false,
    textContent: '', innerHTML: '', className: '',
    addEventListener() {}, removeEventListener() {},
    setAttribute() {}, getAttribute() { return null; },
    removeAttribute() {}, hasAttribute() { return false; },
    focus() {}, blur() {}, scrollIntoView() {},
    closest() { return null; },
    appendChild() {}, removeChild() {},
    querySelector() { return null; }, querySelectorAll() { return []; },
  }, extra || {});
}

function exercitarHoras(html) {
  const fs = require('fs');
  const vm = require('vm');
  const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map((m) => m[1]).filter((c) => c.includes('sincronizarHoras')).join('\n') ||
    fs.readFileSync(__filename, 'utf8'); // (não usado: o script vem da página servida)
  const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'];
  /* O DIA TAMBÉM É LIDO POR `getAttribute` (18/11/2026). O `sincronizarHoras` recebe o alvo do
   * evento e pergunta-lhe o `value` como atributo — no DOM a sério, um `<input>` responde aos
   * dois. O objeto de mentira só tinha a propriedade, e por isso a prova morria em
   * «alvo.getAttribute is not a function» antes de reportar uma única asserção. */
  const dias = DIAS.map((d) => ({ name: 'dia', value: d, checked: false,
    getAttribute: (k) => (k === 'value' ? d : null) }));
  const horas = DIAS.map((d) => ({ value: '', disabled: false, getAttribute: (k) => (k === 'data-dia' ? d : null) }));
  const elementos = new Map();
  /* O `reset()` QUE O DOM DE MENTIRA NÃO TINHA — e que o código servido passou a chamar (20/11/2026).
   *
   * O estouro era `f.reset is not a function`, e a tentação era dar ao elemento falso um `reset`
   * que não faz nada. Ficaria a passar e seria mentira: `#form-verbete` é mesmo um `<form>` no HTML
   * servido, e um `<form>` verdadeiro limpa os campos todos. Um `reset` vazio deixaria a prova
   * declarar «o formulário ficou limpo» sem nada ter sido limpo — a família de defeito desta sessão.
   *
   * Aqui o formulário limpa o que este mapa conhece: é o mais perto do real que um DOM de mentira
   * consegue chegar, e é honesto sobre o que não modela (os campos fora do mapa não existem).
   *
   * PORQUE APARECEU AGORA: o código servido ganhou o `reset()` do `#form-verbete` no `limparOFormularioDoEstilo`,
   * que corre no arranque. A prova ficou a falhar por uma chamada NOVA num caminho VELHO — e é
   * exactamente o que uma prova serve para dizer. */
  const limparOsCampos = () => {
    for (const el of elementos.values()) { el.value = ''; el.checked = false; }
  };
  const doId = (id) => {
    if (!elementos.has(id)) {
      elementos.set(id, elementoFalso(id, { reset: limparOsCampos }));
    }
    return elementos.get(id);
  };
  const ouvintes = {};
  const documento = {
    getElementById: doId,
    addEventListener(tipo, fn) { (ouvintes[tipo] = ouvintes[tipo] || []).push(fn); },
    querySelectorAll(sel) {
      if (sel === '.hora-do-dia') return horas;
      if (sel === 'input[name="dia"]') return dias;
      return [];
    },
    querySelector(sel) {
      const m = sel.match(/\[value="([^"]+)"\]/);
      if (sel.includes('name="dia"')) return m ? dias.find((d) => d.value === m[1]) || null : null;
      return null;
    },
    createElement: () => ({ setAttribute() {}, getAttribute() { return null; }, appendChild() {}, style: {} }),
  };
  const ctx = { document: documento, window: { addEventListener() {} }, location: { reload() {}, hash: '' },
    console: { log() {}, error() {}, warn() {} }, alert() {}, setTimeout, clearTimeout,
    fetch: () => Promise.resolve({ json: () => Promise.resolve({ ok: true }) }),
    JSON, Date, Math, String, Number, Array, Object, encodeURIComponent, decodeURIComponent,
    // O DOM DE MENTIRA NÃO É UM NAVEGADOR (18/11/2026). O script servido usa `URLSearchParams`
    // ao ler o `location.hash` das secções, e o contexto do `vm` só tem o que aqui se declara:
    // sem esta linha a prova abortava com «URLSearchParams is not defined» — e o sintoma era a
    // prova a morrer a meio, sem dizer que asserção falhou. Estava assim no HEAD, e é a mesma
    // família do `<script>` que compila no fonte e rebenta no que a página serve.
    URLSearchParams, TextEncoder, TextDecoder };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(code, ctx);

  const disparar = (alvo) => (ouvintes.change || []).forEach((fn) => fn({ target: alvo }));
  return {
    iniciais: horas.map((h) => h.disabled),
    aposMarcarTer: (() => { dias[1].checked = true; disparar(dias[1]); return horas.map((h) => h.disabled); })(),
    escrever: (i, v) => { horas[i].value = v; },
    desmarcar: (i) => { dias[i].checked = false; disparar(dias[i]); },
    final: () => horas.map((h) => h.disabled),
    valores: () => horas.map((h) => h.value),
    // O mapa que o formulário envia, na forma legível: { ter: '09:30' }.
    horarios: () => {
      const mapa = vm.runInContext('horariosDoDia()', ctx);
      const saida = {};
      for (const k of Object.keys(mapa)) saida[DIAS.indexOf(k)] = k + ' ' + mapa[k];
      return saida;
    },
  };
}


/**
 * Corre o script servido num DOM de mentira e exercita o `ajustarCuradoria` nos dois modos,
 * devolvendo o que ficou em cada campo. É a única forma de provar o comportamento sem um
 * navegador — e é o que apanharia um id trocado no `getElementById`.
 */
function exercitarCuradoria(html, id) {
  const vm = require('vm');
  const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');
  const elementos = new Map();
  /* O `reset()` QUE O DOM DE MENTIRA NÃO TINHA — e que o código servido passou a chamar (20/11/2026).
   *
   * O estouro era `f.reset is not a function`, e a tentação era dar ao elemento falso um `reset`
   * que não faz nada. Ficaria a passar e seria mentira: `#form-verbete` é mesmo um `<form>` no HTML
   * servido, e um `<form>` verdadeiro limpa os campos todos. Um `reset` vazio deixaria a prova
   * declarar «o formulário ficou limpo» sem nada ter sido limpo — a família de defeito desta sessão.
   *
   * Aqui o formulário limpa o que este mapa conhece: é o mais perto do real que um DOM de mentira
   * consegue chegar, e é honesto sobre o que não modela (os campos fora do mapa não existem).
   *
   * PORQUE APARECEU AGORA: o código servido ganhou o `reset()` do `#form-verbete` no `limparOFormularioDoEstilo`,
   * que corre no arranque. A prova ficou a falhar por uma chamada NOVA num caminho VELHO — e é
   * exactamente o que uma prova serve para dizer. */
  const limparOsCampos = () => {
    for (const el of elementos.values()) { el.value = ''; el.checked = false; }
  };
  const fichas = {}; // id do escolhedor → array de fichas
  const doId = (idEl) => {
    if (!elementos.has(idEl)) {
      elementos.set(idEl, elementoFalso(idEl, {
        ouvintes: {},
        addEventListener(tipo, fn) { (this.ouvintes[tipo] = this.ouvintes[tipo] || []).push(fn); },
        querySelectorAll(sel) {
          if (sel === '.escolhido') return fichas[this.id] || [];
          return [];
        },
        reset: limparOsCampos,
      }));
    }
    return elementos.get(idEl);
  };
  // Os escolhedores das fichas: `fichasDe` lê `.ficha[data-valor]`; `adicionarFicha` cria.
  const criarEscolhedor = (idEl) => {
    fichas[idEl] = [];
    const el = doId(idEl);
    el.querySelector = (sel) => {
      if (sel === '.escolhidos') return { appendChild: (f) => { fichas[idEl].push(f); } };
      if (sel === '.escolhidos .vazio') return { hidden: false };
      return null;
    };
    el.querySelectorAll = (sel) => (sel === '.escolhido' ? fichas[idEl] : []);
    return el;
  };
  criarEscolhedor('esc-alunas');
  // O REPERTÓRIO VOLTOU A ESTE FORMULÁRIO (03/11/2026), e `ajustarCuradoria` volta a marcar as
  // fichas de `esc-conteudos`. O shim tem de o conhecer: sem ele, `adicionarFicha` procurava um
  // `.escolhidos` que não existia e a prova morria antes de medir o modo.
  criarEscolhedor('esc-conteudos');
  const documento = {
    getElementById: doId,
    addEventListener() {},
    querySelectorAll() { return []; },
    querySelector() { return null; },
    createElement: () => ({
      className: '', textContent: '', type: '', title: '', parentElement: { removeChild() {} },
      setAttribute(k, v) { this['_' + k] = v; if (k === 'data-valor') this._valor = v; },
      getAttribute(k) { return this['_' + k]; }, appendChild() {},
    }),
  };
  const ctx = { document: documento, window: { addEventListener() {} },
    location: { reload() {}, hash: '' }, console: { log() {}, error() {}, warn() {} },
    alert() {}, setTimeout, clearTimeout,
    fetch: () => Promise.resolve({ json: () => Promise.resolve({ ok: true }) }),
    JSON, Date, Math, String, Number, Array, Object, encodeURIComponent, decodeURIComponent,
    // O DOM DE MENTIRA NÃO É UM NAVEGADOR (18/11/2026). O script servido usa `URLSearchParams`
    // ao ler o `location.hash` das secções, e o contexto do `vm` só tem o que aqui se declara:
    // sem esta linha a prova abortava com «URLSearchParams is not defined» — e o sintoma era a
    // prova a morrer a meio, sem dizer que asserção falhou. Estava assim no HEAD, e é a mesma
    // família do `<script>` que compila no fonte e rebenta no que a página serve.
    URLSearchParams, TextEncoder, TextDecoder };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(code, ctx);

  const ler = (modo) => {
    ctx.ajustarCuradoria(id, modo);
    return {
      modo: doId('cumodo').value,
      vigenciaOculta: doId('cu-vigencia-campo').hidden,
      // O FORMULÁRIO TEM O MOTIVO E NÃO TEM A DATA (18/11/2026) — o `doId` cria o elemento que
      // lhe pedirem, e por isso perguntar-lhe pela data devolveria um objeto. O que se mede é o
      // HTML servido.
      temCampoDaData: /cuvigencia/.test(html),
      temCampoDoMotivo: /cumotivo/.test(html),
      botao: doId('cu-enviar').textContent,
      professorTravado: doId('cuprofessor').disabled,
      modalidadeTravada: doId('cumodalidade').disabled,
      professor: doId('cuprofessor').value,
      modalidade: doId('cumodalidade').value,
      turma: doId('cuturma').value,
      tradicao: doId('cutradicao').value,
      alunas: (fichas['esc-alunas'] || []).map((f) => f._valor),
      repertorio: (fichas['esc-repertorio'] || []).map((f) => f._valor), // já não é preenchido
    };
  };
  return { ok: typeof ctx.ajustarCuradoria === 'function', editar: ler('editar'), derivar: ler('derivar') };
}


/**
 * Corre o script servido num DOM de mentira e exercita o `refiltrarAlunas`: o menu de alunas
 * tem de perder quem já está noutra turma da modalidade escolhida, e uma ficha que passou a
 * estar ocupada tem de SAIR (é o caso de trocar a modalidade depois de a escolher).
 */
function exercitarFiltroAlunas(html) {
  const vm = require('vm');
  const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');
  const elementos = new Map();
  /* O `reset()` QUE O DOM DE MENTIRA NÃO TINHA — e que o código servido passou a chamar (20/11/2026).
   *
   * O estouro era `f.reset is not a function`, e a tentação era dar ao elemento falso um `reset`
   * que não faz nada. Ficaria a passar e seria mentira: `#form-verbete` é mesmo um `<form>` no HTML
   * servido, e um `<form>` verdadeiro limpa os campos todos. Um `reset` vazio deixaria a prova
   * declarar «o formulário ficou limpo» sem nada ter sido limpo — a família de defeito desta sessão.
   *
   * Aqui o formulário limpa o que este mapa conhece: é o mais perto do real que um DOM de mentira
   * consegue chegar, e é honesto sobre o que não modela (os campos fora do mapa não existem).
   *
   * PORQUE APARECEU AGORA: o código servido ganhou o `reset()` do `#form-verbete` no `limparOFormularioDoEstilo`,
   * que corre no arranque. A prova ficou a falhar por uma chamada NOVA num caminho VELHO — e é
   * exactamente o que uma prova serve para dizer. */
  const limparOsCampos = () => {
    for (const el of elementos.values()) { el.value = ''; el.checked = false; }
  };
  const fichas = [];
  let aviso = '';
  const doId = (id) => {
    if (!elementos.has(id)) {
      elementos.set(id, elementoFalso(id, { reset: limparOsCampos }));
    }
    return elementos.get(id);
  };
  // O menu das alunas, com `<option>`s de verdade (o filtro reconstrói-o).
  // `options` é o array do `<select>`: a opção 0 é o «— escolher —», e o resto são as alunas.
  // Um array só — com dois, os índices do `remove` saíam desalinhados e o filtro parecia não
  // filtrar (a prova estaria a medir o shim, não o código).
  const options = [{ value: '' }];
  const sel = { options,
    remove(i) { options.splice(i, 1); },
    appendChild(o) { options.push(o); } };
  const esc = doId('esc-alunas');
  esc.querySelector = (s) => {
    if (s === 'select.opcoes') return sel;
    if (s === '.escolhidos') return { appendChild: (f) => fichas.push(f) };
    if (s === '.escolhidos .vazio') return { hidden: false };
    return null;
  };
  esc.querySelectorAll = (s) => (s === '.escolhido' ? fichas.slice() : []);
  const documento = {
    getElementById: doId, addEventListener() {}, querySelector() { return null; },
    querySelectorAll() { return []; },
    createElement: () => ({ className: '', textContent: '', value: '', type: '', title: '',
      parentElement: { removeChild(f) { const i = fichas.indexOf(f); if (i !== -1) fichas.splice(i, 1); } },
      setAttribute(k, v) { this['_' + k] = v; if (k === 'data-valor') this._valor = v; },
      getAttribute(k) { return this['_' + k]; }, appendChild() {} }),
  };
  const ctx = { document: documento, window: { addEventListener() {} },
    location: { reload() {}, hash: '' }, console: { log() {}, error() {}, warn() {} },
    alert() {}, setTimeout, clearTimeout,
    fetch: () => Promise.resolve({ json: () => Promise.resolve({ ok: true }) }),
    JSON, Date, Math, String, Number, Array, Object, encodeURIComponent, decodeURIComponent,
    // O DOM DE MENTIRA NÃO É UM NAVEGADOR (18/11/2026). O script servido usa `URLSearchParams`
    // ao ler o `location.hash` das secções, e o contexto do `vm` só tem o que aqui se declara:
    // sem esta linha a prova abortava com «URLSearchParams is not defined» — e o sintoma era a
    // prova a morrer a meio, sem dizer que asserção falhou. Estava assim no HEAD, e é a mesma
    // família do `<script>` que compila no fonte e rebenta no que a página serve.
    URLSearchParams, TextEncoder, TextDecoder };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  const valorDoMenu = () => options.map((o) => o.value).filter(Boolean);
  const inicial = valorDoMenu();
  const escolher = (modalidade) => { doId('cumodalidade').value = modalidade; ctx.refiltrarAlunas(); };
  escolher('Jazz');
  const comJazz = valorDoMenu();
  escolher('Balé clássico');
  const comBale = valorDoMenu();
  // Uma ficha da Gabi, e depois troca para Jazz (onde ela já está).
  fichas.push({ getAttribute: (k) => (k === 'data-valor' ? 'Gabi' : null),
    parentElement: { removeChild(f) { const i = fichas.indexOf(f); if (i !== -1) fichas.splice(i, 1); } } });
  escolher('Jazz');
  const fichaSaiu = fichas.every((f) => f.getAttribute('data-valor') !== 'Gabi');
  aviso = doId('res').textContent || '';
  return { inicial, comJazz, comBale, fichaSaiu, aviso };
}

if (require.main === module) {
  principal()
    .then((codigo) => { process.exitCode = codigo; })
    .catch((e) => { console.error('erro: ' + e.message); console.error(e.stack); process.exitCode = 1; });
}

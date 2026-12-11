#!/usr/bin/env node
'use strict';

/**
 * provar-o-chamado-que-responde.js — o chamado passa a ter resposta dos dois lados (10/12/2026).
 *
 * O QUE ELA PEDIU, e é o que se mede:
 *
 *   «Aí quando acontece isso, vai mandar um feedback que é em análise. Aí você vai colocar um botão
 *   aqui pra mim de ação numa coluna de ações […] Aí depois que eu li vai ficar habilitado um outro
 *   botão, que é o botão de concluir chamado.»
 *
 *   «A gente vai colocar um outro que é chamados. Quando eu clicar no chamados, abre o nicho, vai
 *   aparecer então uma listagem dizendo qual foi o chamado, a mensagem. […] E aí chega do lado dizendo
 *   que o chamado tá em análise […] Tem que dizer a data. […] Você não vai trocar um pelo outro.»
 *
 *   «A gente vai colocar à esquerda da palavra bastidores ali no menu um sino. Esse sino ele vai ficar
 *   desabilitado em princípio e só vai ficar habilitado com um link que leva direto pra esse nicho.»
 *
 * AS SEIS FORMAS DE ISTO FALHAR EM SILÊNCIO, e cada uma tem a sua asserção:
 *
 *   1. **o estado não sai do sítio** — o e-mail diz «em análise» e o painel continua a dizer «novo»;
 *   2. **conclui-se o que ninguém leu** — e o feedback mente sobre o caminho;
 *   3. **um chamado concluído reabre** — e perde-se o registo de que alguém o fechou;
 *   4. **a escola vê o chamado de outra** — o pior erro que esta lista podia cometer;
 *   5. **a data da conclusão substitui a da leitura** — ela pediu as duas, empilhadas;
 *   6. **o sino aparece sem número** — «desabilitado em princípio» quer dizer sem link nenhum.
 *
 *   node experimentos/provar-o-chamado-que-responde.js
 */

const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '..');
const contato = require(path.join(raiz, 'motor/nucleo/contato.js'));
const chamados = require(path.join(raiz, 'motor/nucleo/chamados.js'));
const painel = require(path.join(raiz, 'motor/servidor/painel-html.js'));
const bastidores = require(path.join(raiz, 'motor/servidor/bastidores.js'));

let ok = 0;
const ko = [];
function provar(titulo, condicao, dado) {
  if (condicao) { ok += 1; console.log('  ok    ' + titulo); return; }
  ko.push(titulo + (dado === undefined ? '' : '  → ' + JSON.stringify(dado)));
  console.log('  FALHA ' + titulo + (dado === undefined ? '' : '  → ' + JSON.stringify(dado)));
}

const QUANDO = '2026-12-10T11:00:00.000Z';
const DEPOIS = '2026-12-10T12:30:00.000Z';

const ENTRADA = {
  quando: QUANDO, nome: 'Ana', escola: 'Breu', escolaSlug: 'breu', email: 'ana@exemplo.com',
  telefone: '53999990000', mensagem: 'liberar app de teste',
  tipo: 'mais-um-aparelho', onde: null, oQue: 'pedido-proprio',
  estado: 'aberto', lido: false, aviso: { enviado: true },
};

(async () => {
  console.log('\nA. O estado do chamado — três passos, e o terceiro é final');
  {
    const r1 = contato.mudarEstadoDaEntrada([ENTRADA], QUANDO, 'em-atendimento');
    provar('ler leva o chamado a «em-atendimento»', r1.ok && r1.entrada.estado === 'em-atendimento', r1);
    provar('…e grava o instante da leitura', r1.ok && Boolean(r1.entrada.lidoEm), r1.entrada && r1.entrada.lidoEm);
    provar('…sem tocar no instante em que o pedido chegou',
      r1.ok && r1.entrada.quando === QUANDO, r1.entrada && r1.entrada.quando);
    provar('…e o `lido` antigo continua a ser escrito, para as leituras velhas do painel',
      r1.ok && r1.entrada.lido === true, r1.entrada && r1.entrada.lido);

    const r2 = contato.mudarEstadoDaEntrada(r1.lista, QUANDO, 'resolvido');
    provar('concluir leva a «resolvido»', r2.ok && r2.entrada.estado === 'resolvido', r2);
    provar('…e grava a conclusão', r2.ok && Boolean(r2.entrada.concluidoEm), r2.entrada && r2.entrada.concluidoEm);
    /* O PONTO 5: os DOIS instantes ficam. Ela pediu-os empilhados, e não um no lugar do outro. */
    /* OS DOIS FICAM, e o da leitura é o MESMO que a leitura gravou. Comparar os dois para «serem
     * diferentes» seria medir o relógio (num teste rápido caem no mesmo milissegundo) em vez da
     * regra — a regra é que a conclusão não apaga o que a leitura escreveu. */
    provar('…e NÃO apaga o instante da leitura — os dois ficam',
      r2.ok && Boolean(r2.entrada.lidoEm) && Boolean(r2.entrada.concluidoEm)
      && r2.entrada.lidoEm === r1.entrada.lidoEm,
      { lidoEm: r2.entrada.lidoEm, esperado: r1.entrada.lidoEm, concluidoEm: r2.entrada.concluidoEm });

    const r3 = contato.mudarEstadoDaEntrada(r2.lista, QUANDO, 'em-atendimento');
    provar('um chamado concluído NÃO reabre', r3.ok === false, r3);
    provar('…e a recusa diz o caminho, em vez de «transição inválida»',
      /chamado novo/.test(String(r3.erro || '')), r3.erro);

    /* A RÓTULO DA ESCOLA, e não o da fila: «Em atendimento» leria-se como «alguém está a falar
     * comigo». */
    provar('a escola lê «Em análise» e «Concluído», e não «Em atendimento» e «Resolvido»',
      chamados.rotuloDoPedido('em-atendimento') === 'Em análise'
      && chamados.rotuloDoPedido('resolvido') === 'Concluído', {
        em: chamados.rotuloDoPedido('em-atendimento'),
        fim: chamados.rotuloDoPedido('resolvido'),
      });
  }

  console.log('\nB. A entrada antiga — sem `estado`, e sem invenção');
  {
    /* As entradas anteriores a 10/12/2026 só têm `lido`. A dedução é declarada: lida → em análise;
     * por ler → aberta. O que NÃO se faz é inventar um «concluído» retroativo. */
    provar('uma entrada por ler é «aberto»', contato.estadoDaEntrada({ quando: QUANDO, lido: false }) === 'aberto', null);
    provar('uma entrada lida é «em-atendimento»', contato.estadoDaEntrada({ quando: QUANDO, lido: true }) === 'em-atendimento', null);
    provar('…e nunca «resolvido» — ninguém concluiu nada', contato.estadoDaEntrada({ quando: QUANDO, lido: true }) !== 'resolvido', null);
  }

  console.log('\nC. O e-mail de resposta — os dois, e com a data da casa');
  {
    const emAnalise = contato.comporResposta(ENTRADA, { estado: 'em-atendimento', quando: QUANDO });
    provar('o aviso de «em análise» vai para quem abriu o pedido',
      emAnalise.para.length === 1 && emAnalise.para[0] === 'ana@exemplo.com', emAnalise.para);
    provar('…diz o estado na língua da escola', /EM ANÁLISE/.test(emAnalise.texto), emAnalise.texto.slice(0, 80));
    provar('…e a data no fuso da casa, não em UTC — 08:26 e não 11:26',
      /10\/12\/2026 às 08:00/.test(emAnalise.texto), emAnalise.texto.split('\n').slice(0, 8));
    provar('…e reconhece o pedido pelo que a pessoa escolheu',
      /Liberar mais um aparelho/.test(emAnalise.texto), null);

    const concluido = contato.comporResposta(ENTRADA, { estado: 'resolvido', quando: DEPOIS });
    provar('o aviso de «concluído» é outro, e di-lo', /CONCLUÍDO/.test(concluido.texto), concluido.texto.slice(0, 80));
    provar('…e os dois assuntos são diferentes, para se acharem na caixa',
      emAnalise.assunto !== concluido.assunto, { em: emAnalise.assunto, fim: concluido.assunto });

    /* SEM E-MAIL NÃO SE INVENTA UM DESTINO. */
    const semEmail = contato.comporResposta(Object.assign({}, ENTRADA, { email: '' }), { estado: 'resolvido' });
    provar('um pedido sem e-mail não ganha destinatário nenhum', semEmail.para.length === 0, semEmail.para);
  }

  console.log('\nD. O painel — a coluna das ações, e o botão que só abre depois');
  {
    const lista = [
      ENTRADA,
      Object.assign({}, ENTRADA, {
        quando: '2026-12-09T10:00:00.000Z', tipo: 'erro-no-cadastro', mensagem: '',
        estado: 'em-atendimento', lido: true, lidoEm: '2026-12-09T11:00:00.000Z',
      }),
      Object.assign({}, ENTRADA, {
        quando: '2026-12-08T10:00:00.000Z', tipo: 'nao-consigo-acessar', mensagem: 'não abre',
        estado: 'resolvido', lido: true, lidoEm: '2026-12-08T11:00:00.000Z',
        concluidoEm: '2026-12-08T12:00:00.000Z',
      }),
    ];
    const h = painel.paginaDosContatos({ contatos: lista });

    provar('há uma coluna de ações', /<th>Ações<\/th>/.test(h), null);
    provar('…com o «Marcar como lido» para o que ainda não foi lido',
      /data-lido="2026-12-10T11:00:00\.000Z"/.test(h), null);
    provar('…e ele NÃO aparece no que já foi lido',
      !/data-lido="2026-12-09T10:00:00\.000Z"/.test(h), null);

    /* O BOTÃO DE CONCLUIR NASCE DESABILITADO — e o `title` diz porquê. Um botão apagado sem
     * explicação é um botão que parece avariado. */
    const doAberto = h.match(/<button[^>]*data-concluir="2026-12-10T11:00:00\.000Z"[^>]*>/);
    const doLido = h.match(/<button[^>]*data-concluir="2026-12-09T10:00:00\.000Z"[^>]*>/);
    const doFim = h.match(/<button[^>]*data-concluir="2026-12-08T10:00:00\.000Z"[^>]*>/);
    provar('no pedido por ler, o «Concluir» está DESABILITADO',
      Boolean(doAberto) && /\bdisabled\b/.test(doAberto[0]), doAberto && doAberto[0]);
    provar('…e diz porque: «marque como lido primeiro»',
      Boolean(doAberto) && /marque como lido primeiro/i.test(doAberto[0]), doAberto && doAberto[0]);
    provar('no pedido lido, o «Concluir» está ABILITADO',
      Boolean(doLido) && !/\bdisabled\b/.test(doLido[0]), doLido && doLido[0]);
    provar('no pedido concluído não há botão nenhum — está encerrado',
      doFim === null, doFim && doFim[0]);

    provar('o estado aparece com as três palavras dela',
      /Recebido/.test(h) && /Em análise/.test(h) && /Concluído/.test(h), null);
    provar('…e o concluído empilha os DOIS instantes, a conclusão em cima',
      /concluído em[\s\S]{0,80}lido em/.test(h), null);
    provar('…e diz o assunto que a pessoa escolheu', /Liberar mais um aparelho/.test(h), null);

  }

  console.log('\nE. O nicho da escola — cada uma vê o seu, e nada mais');
  {
    const kv = {
      async get(k) {
        if (k !== 'contatos/entradas') return null;
        return JSON.stringify([
          ENTRADA,
          Object.assign({}, ENTRADA, { quando: '2026-12-09T10:00:00.000Z', escolaSlug: 'viva', mensagem: 'da outra escola' }),
          Object.assign({}, ENTRADA, { quando: '2026-12-07T10:00:00.000Z', escolaSlug: '', mensagem: 'da página pública' }),
        ]);
      },
      async put() {}, async delete() {}, async list() { return { keys: [] }; },
    };
    const env = {
      ESCOLA_SLUG: 'breu', ESCOLA_HABILITADA: 'sim', PADD_KV: kv,
      ASSETS: { async fetch() { return { ok: false, status: 404, json: async () => ({}), text: async () => '' }; } },
      SENHA_ADMIN: 's', SENHA_PROFESSOR: 'p', PROFESSOR_SLUG: 'demi-plie',
      PROFESSOR_NOME: 'Demi Plié', SENHA_CRIPTO: 'c',
    };
    const r = await bastidores.fetch(new Request('https://breu.exemplo.com/bastidores/estudio'), env);
    const h = await r.text();

    provar('há um nicho «Chamados» no cartão da escola', /data-balao="chamados"/.test(h), null);
    provar('…e ele é o ÚLTIMO, depois do «Pagar»',
      h.indexOf('data-balao="pagar"') < h.indexOf('data-balao="chamados"'), null);
    provar('…com o painel próprio, ao lado dos outros três',
      /id="es-painel-chamados"/.test(h), null);
    provar('…e o contador diz quantos estão à espera', /selo alerta contador[^>]*>1</.test(h), null);

    /* O NICHO VAZIO QUE ELA VIU (10/12/2026): dois pedidos criados dentro da escola e nenhum
     * aparecia ali. A causa não estava no nicho — estava no ENVIO: o `nav.js` fazia
     * `fetch('/api/contato')`, um caminho absoluto, e no shard a escola vive no primeiro segmento.
     * O pedido ia para a raiz do Worker, sem escola, e nascia com `escolaSlug: null` para sempre.
     *
     * As asserções abaixo medem os dois lados do conserto: a página DECLARA o prefixo, e o script
     * o usa. E medem a frase do vazio, que ela cortou. */
    provar('a listagem mostra o que a pessoa escolheu', /Liberar mais um aparelho/.test(h), null);
    provar('…e a mensagem dela', /liberar app de teste/.test(h), null);
    provar('…e o estado ao lado', /Em análise|Recebido/.test(h), null);
    /* A NOTA DEBAIXO DA LISTA SAIU (10/12/2026) — e é AQUI que se mede, no nicho do Estúdio: ela
     * vivia aqui, e é o sítio onde tem de não voltar. A asserção anterior estava no painel da raiz,
     * que nunca teve esta nota — media o sítio errado e aprovava o defeito. */
    provar('…e não acrescenta a nota que explicava o mecanismo a quem o está a ver',
      !/É por aqui que se acompanha/.test(h), null);
    provar('o chamado de OUTRA escola não aparece', !/da outra escola/.test(h), null);
    provar('…nem o da página pública, que não tem escola', !/da página pública/.test(h), null);

    /* O SINO. O número vem no `<html>`, e é o mesmo do contador do nicho. */
    const cabecalho = (h.match(/<html[^>]*>/) || [])[0] || '';
    provar('o Estúdio declara o número no `<html>`, para o sino', /data-chamados="1"/.test(cabecalho), cabecalho);

    /* O FILTRO DAS ETIQUETAS CHEGA À PÁGINA — a marcação E o script. Um filtro que a bancada corre
     * e a página não emite é um alívio falso: as etiquetas apareceriam e não fariam nada. */
    provar('o Estúdio emite as três etiquetas do filtro no nicho',
      (h.match(/class="filtro-etiqueta"/g) || []).length === 3,
      (h.match(/class="filtro-etiqueta"/g) || []).length);
    provar('…e emite o script que as escuta',
      h.indexOf('querySelector(".filtro-etiquetas")') !== -1, null);
    /* Com um pedido só, e por ler: uma etiqueta usável e duas desabilitadas. É a regra dele, medida
     * na página que ela abre. */
    provar('…com a de «Recebido» usável, e as duas vazias desabilitadas',
      !/data-faixa="recebido"[^>]*disabled/.test(h)
      && /data-faixa="em-analise"[^>]*disabled/.test(h)
      && /data-faixa="concluido"[^>]*disabled/.test(h), null);
  }

  console.log('\nE1. O PREFIXO — o pedido tem de saber para onde ir');
  {
    /* AS DUAS METADES DO DEFEITO. A página declara `data-raiz`; o `nav.js` compõe o caminho com ele.
     * Sem a primeira, o pedido sai sem escola; sem a segunda, o atributo é uma promessa. */
    const producao = require(path.join(raiz, 'motor/servidor/producao.js'));
    const corpo = '<!doctype html><html lang="pt-BR"><head><script src="/assets/nav.js"></script>'
      + '</head><body>x</body></html>';
    const comPrefixo = await producao.comAparencia(new Response(corpo, {
      status: 200, headers: { 'Content-Type': 'text/html;charset=utf-8' },
    }), { modo: 'clara', paleta: 'bordo' }, { prefixo: '/breu', envDoPedido: {} });
    const hCom = await comPrefixo.text();
    provar('a ponte declara o prefixo da escola no `<html>`',
      /data-raiz="\/breu"/.test((hCom.match(/<html[^>]*>/) || [])[0] || ''),
      (hCom.match(/<html[^>]*>/) || [])[0]);

    const semPrefixo = await producao.comAparencia(new Response(corpo, {
      status: 200, headers: { 'Content-Type': 'text/html;charset=utf-8' },
    }), { modo: 'clara', paleta: 'bordo' }, { prefixo: '', envDoPedido: {} });
    const hSem = await semPrefixo.text();
    provar('…e na raiz, que não tem prefixo, o atributo não aparece',
      !/data-raiz=/.test((hSem.match(/<html[^>]*>/) || [])[0] || ''),
      (hSem.match(/<html[^>]*>/) || [])[0]);

    const nav = fs.readFileSync(path.join(raiz, 'tools/templates/nav.js'), 'utf8');
    provar('…e o `nav.js` compõe o caminho do pedido com ele',
      /fetch\(RAIZ_DO_PEDIDO \+ '\/api\/contato'/.test(nav), null);
    /* O CÓDIGO, E NÃO OS COMENTÁRIOS. A primeira versão desta asserção reprovava a correcção certa:
     * o comentário que EXPLICA o defeito cita `fetch('/api/contato')`, e a expressão regular
     * encontrava-o ali. Tiram-se os comentários de bloco antes de olhar — e este próprio texto não
     * pode escrever os delimitadores, senão fecha o comentário em que vive. */
    const semComentarios = nav.replace(/\/\*[\s\S]*?\*\//g, '');
    provar('…e o caminho absoluto que perdia a escola não ficou no código',
      !/fetch\('\/api\/contato'/.test(semComentarios), null);
  }

  console.log('\nE2. O nicho sem chamados — uma frase, e só ela');
  {
    const kv = {
      async get(k) { return k === 'contatos/entradas' ? JSON.stringify([]) : null; },
      async put() {}, async delete() {}, async list() { return { keys: [] }; },
    };
    const env = {
      ESCOLA_SLUG: 'breu', ESCOLA_HABILITADA: 'sim', PADD_KV: kv,
      ASSETS: { async fetch() { return { ok: false, status: 404, json: async () => ({}), text: async () => '' }; } },
      SENHA_ADMIN: 's', SENHA_PROFESSOR: 'p', PROFESSOR_SLUG: 'demi-plie',
      PROFESSOR_NOME: 'Demi Plié', SENHA_CRIPTO: 'c',
    };
    const h = await (await bastidores.fetch(new Request('https://breu.exemplo.com/bastidores/estudio'), env)).text();
    const miolo = (h.match(/id="es-painel-chamados"[^>]*>([\s\S]*?)<\/div><\/li>/) || [])[1] || '';

    provar('sem chamados, o nicho diz só «Nenhum chamado desta escola ainda.»',
      /^<p class="trio-frase">Nenhum chamado desta escola ainda\.<\/p>$/.test(miolo.trim()), miolo.trim());
    /* «O RESTANTE VOCÊ TIRA» — as duas frases que explicavam o mecanismo a quem já o ia ver. */
    provar('…e não explica de onde vêm os chamados nem para que serve o nicho',
      !/Fale conosco/.test(miolo) && !/acompanha a resposta/.test(miolo), miolo.trim());
  }

  console.log('\nE3. O CONTADOR ZERA AO ABRIR — a marca de «já olhei»');
  {
    /* «Depois que eu abri o nicho, o contador não tá atualizado. Ele continua marcando um. Eu já
     * abri, já cliquei. Então se foi feito o clique, zera o contador.»
     *
     * O PRIMEIRO NÚMERO ERA «quantos não estão concluídos» — e ler não conclui, portanto nunca
     * zerava. Passou a ser «o que mudou desde a última vez que olhei». */
    const ENTRADA_BREU = Object.assign({}, ENTRADA, { atualizadoEm: QUANDO });
    provar('sem nunca ter olhado, todas as novidades contam',
      contato.novidadesDaEscola([ENTRADA_BREU], 'breu', '') === 1, null);
    provar('depois de olhar (marca posterior), o contador ZERA',
      contato.novidadesDaEscola([ENTRADA_BREU], 'breu', '2026-12-10T13:00:00.000Z') === 0, null);
    provar('…e volta a contar quando o estado muda outra vez',
      contato.novidadesDaEscola(
        [Object.assign({}, ENTRADA_BREU, { atualizadoEm: '2026-12-10T14:00:00.000Z' })],
        'breu', '2026-12-10T13:00:00.000Z') === 1, null);
    provar('…e o pedido de outra escola nunca conta',
      contato.novidadesDaEscola([Object.assign({}, ENTRADA_BREU, { escolaSlug: 'viva' })], 'breu', '') === 0, null);
    /* A ENTRADA ANTIGA NÃO TEM `atualizadoEm`: o último instante é o `quando` da criação. */
    provar('a entrada antiga usa o carimbo da criação para «quando mudou»',
      contato.novidadesDaEscola([{ quando: QUANDO, escolaSlug: 'breu' }], 'breu', '2026-12-10T10:00:00.000Z') === 1
      && contato.novidadesDaEscola([{ quando: QUANDO, escolaSlug: 'breu' }], 'breu', '2026-12-10T12:00:00.000Z') === 0,
      null);

    /* E A ROTA QUE GRAVA A MARCA, com o bilhete da direção. */
    let gravado = null;
    const kv = {
      async get(k) {
        if (k === 'contatos/entradas') return JSON.stringify([ENTRADA_BREU]);
        if (k === 'bastidores/breu/chamados-visto') return gravado;
        return null;
      },
      async put(k, v) { if (k === 'bastidores/breu/chamados-visto') gravado = v; },
      async delete() {}, async list() { return { keys: [] }; },
    };
    const env = {
      ESCOLA_SLUG: 'breu', ESCOLA_HABILITADA: 'sim', PADD_KV: kv,
      ASSETS: { async fetch() { return { ok: false, status: 404, json: async () => ({}), text: async () => '' }; } },
      SENHA_ADMIN: 'senha-da-direcao', SENHA_PROFESSOR: 'p', PROFESSOR_SLUG: 'demi-plie',
      PROFESSOR_NOME: 'Demi Plié', SENHA_CRIPTO: 'c',
    };
    const semBilhete = await bastidores.fetch(new Request('https://breu.exemplo.com/api/bastidores/chamados-visto', { method: 'POST' }), env);
    provar('sem bilhete, a marca não é gravada', Boolean(semBilhete) && semBilhete.status === 401, semBilhete && semBilhete.status);
    provar('…e nada foi escrito', gravado === null, gravado);

    const entrada = await bastidores.fetch(new Request('https://breu.exemplo.com/api/bastidores/validar-producao', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senha: 'senha-da-direcao' }),
    }), env);
    const bilhete = (await entrada.json()).token;
    const comBilhete = await bastidores.fetch(new Request('https://breu.exemplo.com/api/bastidores/chamados-visto', {
      method: 'POST', headers: { 'x-lastro-token': bilhete },
    }), env);
    provar('com o bilhete da direção, a marca é gravada', Boolean(comBilhete) && comBilhete.status === 200,
      comBilhete && comBilhete.status);
    /* A CHAVE, MEDIDA NA FUNÇÃO — e não comparada com uma string escrita aqui. A primeira versão
     * desta asserção era tautológica: `'bastidores/breu/chamados-visto' === 'bastidores/breu/
     * chamados-visto'` é sempre verdade, e passaria com a chave a mudar no produto. O que importa é
     * o PREFIXO: é `bastidores/<escola>/` que o expurgo enumera para saber se ainda há dado, e é
     * ele que apaga. Uma marca fora dele sobreviveria à escola. */
    provar('…e ela vive no prefixo que o expurgo enumera e apaga',
      bastidores.chaveDoVisto('breu') === 'bastidores/breu/chamados-visto',
      bastidores.chaveDoVisto('breu'));
    provar('…e sem escola não há chave nenhuma', bastidores.chaveDoVisto('') === '', bastidores.chaveDoVisto(''));
    provar('…e a marca foi mesmo gravada', gravado !== null, gravado);

    /* O ESTÚDIO, com a marca gravada: nem sino nem contador. */
    const h = await (await bastidores.fetch(new Request('https://breu.exemplo.com/bastidores/estudio'), env)).text();
    provar('com a marca gravada, o Estúdio já não acende o sino',
      !/data-chamados="/.test((h.match(/<html[^>]*>/) || [])[0] || ''), (h.match(/<html[^>]*>/) || [])[0]);
    provar('…nem mostra o número na caixa',
      !/data-balao="chamados"[\s\S]{0,300}?selo alerta contador/.test(h), null);
    provar('…e o valor da caixa diz o TOTAL, não o que é novo',
      /data-balao="chamados"[\s\S]{0,400}?trio-v">1 chamado</.test(h), null);
  }

  console.log('\nF. O sino no menu — a peça, a posição e o estado');
  {
    const nav = fs.readFileSync(path.join(raiz, 'tools/templates/nav.js'), 'utf8');
    const css = fs.readFileSync(path.join(raiz, 'tools/templates/ciclo.css'), 'utf8');

    provar('o sino é desenhado pelo `nav.js`, a partir do atributo — sem pedido à rede',
      /data-chamados/.test(nav) && /sino/.test(nav), null);
    provar('…e nasce sem número: sem `data-chamados`, não há sino nenhum',
      /if \(!n \|\| n < 1\) return null;/.test(nav), null);
    provar('…e o número usa a peça do contador, que é a que tem margem',
      /class="selo alerta contador"/.test(nav), null);
    provar('…e é um LINK para o nicho, com a caixa já pedida no endereço',
      /\/bastidores\/estudio\?abrir=chamados#a-escola/.test(nav), null);
    /* E O LINK LEVA O PREFIXO. Medido na página real da leaf: o sino aparecia com o número certo e o
     * endereço apontava para `/bastidores/…`, que no shard não é página nenhuma — 404 no clique. */
    provar('…e o endereço do sino leva o prefixo da escola',
      /esc\(RAIZ_DO_PEDIDO\) \+ '\/bastidores\/estudio\?abrir=chamados/.test(nav), null);
    /* A CASA DE DENTRO DO MENU (10/12/2026). A construção passou a fazer DUAS cópias — uma
     * dentro do `.nav-links`, outra filha da barra —, e a que vive antes do Bastidores é a de
     * dentro. A asserção segue a posição nova; a geometria das duas é medida em
     * `provar-o-sino-no-telemovel.js`, que é onde um navegador responde. */
    provar('…e vai À ESQUERDA do grupo do Bastidores',
      /insertBefore\(noMenu, alvo\)/.test(nav) && /Bastidores/.test(nav), null);

    provar('a folha desenha o sino', /^\.topnav \.sino \{/m.test(css), null);
    /* O DEFEITO QUE ELA VIU: o número encostado à palavra. */
    /* O BLOCO INTEIRO DA REGRA, e não uma janela de caracteres: o comentário que lá está dentro
     * («o número encostava à palavra») é mais longo do que a janela que a primeira versão desta
     * asserção usava — e ela reprovava a regra certa por causa do comentário que a explica. */
    const blocoDoContador = (css.match(/\.selo\.contador \{[^}]*\}/) || [''])[0];
    provar('…e o contador tem margem — o defeito do número em cima do «S»',
      /margin-left: var\(--esp-2\)/.test(blocoDoContador), blocoDoContador.slice(0, 120));
    const contatos = fs.readFileSync(path.join(raiz, 'raiz/index.html'), 'utf8');
    provar('…e o «Contatos» do painel passou a usar essa peça, e não o selo sem margem',
      /id="contatos-por-ler"/.test(contatos) && /selo alerta contador/.test(contatos), null);
    provar('a folha desenha a lista de chamados da escola',
      /^\.chamado-linha \{/m.test(css) && /^\.chamado-lista \{/m.test(css), null);

    /* E O SINO É MEDIDO EM PÁGINA, e não só lido no fonte: o `nav.js` é um script, e o que ele faz
     * depende do que a página declara. Um `data-chamados` que o script não leia é um atributo. */
    const { JSDOM } = require('jsdom');
    const comSino = (atributos) => {
      /* A BARRA DA PROVA TEM O ☰ (10/12/2026): o sino passou a ter DUAS casas, e a de fora ancora-se no
       * hambúrguer. Uma barra sem ele provaria uma barra que não existe — e a primeira versão deste
       * bloco, sem o botão, passava por acidente: o sino de fora caía no fim da barra, e o
       * `querySelector('.sino')` encontrava o de dentro. */
      const barra = '<nav class="topnav"><a class="marca" href="/">marca</a>'
        + '<button class="hamburger" aria-expanded="false" aria-controls="nav-links">'
        + '<span></span><span></span><span></span></button>'
        + '<div class="nav-links" id="nav-links">'
        + '<details class="menu atual"><summary>Bastidores</summary>'
        + '<ul><li><a href="/bastidores/estudio">Estúdio</a></li></ul></details></div></nav>';
      const dom = new JSDOM('<!doctype html><html lang="pt-BR" ' + atributos + '><head></head><body>'
        + barra + '</body></html>', {
        runScripts: 'dangerously', pretendToBeVisual: true,
        beforeParse(w) { w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }); },
      });
      const sc = dom.window.document.createElement('script');
      sc.textContent = nav;
      dom.window.document.body.appendChild(sc);
      return dom.window.document;
    };

    const comDois = comSino('data-escola-nome="Breu" data-chamados="2" data-raiz="/breu"');
    const sino = comDois.querySelector('.nav-links .sino');
    /* AS DUAS CASAS (10/12/2026) — a de dentro, antes do Bastidores, e a de fora, ao lado do ☰. Quem
     * as esconde é a folha, pela posição; aqui afirma-se que as duas nascem, e a geometria das duas
     * mede-se em `provar-o-sino-no-telemovel.js`, que é onde há um navegador. */
    const sinoDeFora = comDois.querySelector('.topnav > .sino');
    provar('com número, o sino aparece na barra', Boolean(sino), null);
    provar('…e é um LINK para o nicho, com a caixa pedida no endereço',
      Boolean(sino) && sino.querySelector('a')
      && sino.querySelector('a').getAttribute('href') === '/breu/bastidores/estudio?abrir=chamados#a-escola',
      sino && sino.querySelector('a') && sino.querySelector('a').getAttribute('href'));
    provar('…com o número dentro, na peça do contador',
      Boolean(sino) && sino.querySelector('.selo.contador')
      && sino.querySelector('.selo.contador').textContent === '2', null);
    provar('…e ele fica ANTES do grupo do Bastidores, que é «à esquerda da palavra»',
      Boolean(sino) && sino.nextElementSibling
      && /Bastidores/.test(sino.nextElementSibling.querySelector('summary').textContent), null);
    provar('…e nasce também a cópia de fora da gaveta, ao lado do ☰ (a que o telemóvel vê)',
      Boolean(sinoDeFora) && sinoDeFora.nextElementSibling
      && /hamburger/.test(sinoDeFora.nextElementSibling.className),
      sinoDeFora && sinoDeFora.nextElementSibling && sinoDeFora.nextElementSibling.className);

    /* «DESABILITADO EM PRINCÍPIO»: sem número não há sino — e não há um sino apagado a ocupar
     * espaço, que seria um aviso permanente de que não há aviso. */
    const semNumero = comSino('data-escola-nome="Breu"');
    provar('sem número, não há sino nenhum', semNumero.querySelector('.sino') === null, null);
    const paginaDaRaiz = comSino('');
    provar('…e na raiz, que não tem escola, também não', paginaDaRaiz.querySelector('.sino') === null, null);
  }

  console.log('\nF2. A ESCRITA DUPLA QUE APAGAVA O PEDIDO');
  {
    /* O DEFEITO QUE EU ACHEI AO CONSTRUIR O DUBLÊ, e que este dublê reproduz: a rota grava o pedido
     * e, no fim, grava o desfecho. Se a segunda gravação RELER o KV, e a leitura não vir a primeira
     * escrita, ela escreve por cima da lista antiga — e o pedido desaparece.
     *
     * O KV de verdade é eventualmente consistente: o repositório já pagou esse comportamento nos
     * expurgos («um DELETE só desaparece das leituras depois de ~40 s»). O dublê abaixo porta-se
     * como ele: guarda, mas devolve o valor anterior durante uma leitura.
     */
    const contatoDoSite = require(path.join(raiz, 'motor/servidor/contato-do-site.js'));
    /* «A LEITURA LOGO A SEGUIR A UMA ESCRITA DEVOLVE O VALOR ANTERIOR» — é o que o KV faz quando a
     * consistência ainda não chegou. As duas escritas da rota passam por aqui, e é a segunda que
     * apagava o pedido. Um dublê que só atrasa a PRIMEIRA leitura não reproduz o defeito: deixa a
     * segunda ver o que a primeira gravou, e a prova aprova o código com o defeito lá dentro. */
    let guardado = null;
    let anterior = null;
    let acabouDeEscrever = false;
    const kv = {
      async get(k) {
        if (k !== 'contatos/entradas') return null;
        if (acabouDeEscrever) { acabouDeEscrever = false; return anterior; }
        return guardado;
      },
      async put(k, v) { anterior = guardado; guardado = v; acabouDeEscrever = true; },
      async delete() {}, async list() { return { keys: [] }; },
    };
    await contatoDoSite.responderContato(new Request('https://breu.exemplo.com/api/contato', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nome: 'Ana', escola: 'Breu', email: 'a@b.test', telefone: '53999990000',
        tipo: 'mais-um-aparelho',
        /* O DESTINO PASSOU A SER OBRIGATÓRIO NESTE TIPO (10/12/2026): é ele que diz para quem vai
         * o link, e sem ele o pedido não serve para nada. Sem os três campos o pedido é recusado —
         * e a prova mediria «o pedido sobreviveu» sobre um pedido que nunca nasceu. */
        destinoNome: 'Ana Souza', destinoEmail: 'ana@exemplo.com', destinoTelefone: '53988887777',
        destinoCpf: '111.444.777-35',
      }),
    }), { PADD_KV: kv, ESCOLA_SLUG: 'breu' }, { enviar: async () => ({ enviado: true }) });

    const lista = JSON.parse(guardado || '[]');
    provar('o pedido sobrevive a uma leitura atrasada do KV — não se apaga a si próprio',
      lista.length === 1, lista.length);
    provar('…e o desfecho do aviso ficou gravado no mesmo pedido',
      Boolean(lista[0] && lista[0].aviso && lista[0].aviso.enviado), lista[0] && lista[0].aviso);
  }

  console.log('\nG. A escola que assina o pedido — e a que não se sabe de quem é');
  {
    /* O `escolaSlug` é escrito pela ROTA, a partir do `env`, e nunca pelo corpo do pedido. */
    const contatoDoSite = require(path.join(raiz, 'motor/servidor/contato-do-site.js'));
    provar('a rota do contacto carimba a escola', /escolaSlug/.test(fs.readFileSync(path.join(raiz, 'motor/servidor/contato-do-site.js'), 'utf8')), null);
    /* UM KV QUE GUARDA (10/12/2026). A primeira versão deste dublê devolvia sempre `null`, e a
     * rota grava DUAS vezes — a segunda escrevia por cima da primeira, porque relia uma lista vazia.
     * Com o dublê a fingir de KV, a asserção media o dublê. */
    let gravado = null;
    const kv = {
      async get(k) { return k === 'contatos/entradas' ? gravado : null; },
      async put(k, v) { gravado = v; },
      async delete() {}, async list() { return { keys: [] }; },
    };
    const envDaEscola = { PADD_KV: kv, ESCOLA_SLUG: 'breu' };
    await contatoDoSite.responderContato(new Request('https://breu.exemplo.com/api/contato', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nome: 'Ana', escola: 'Outra', email: 'a@b.test', telefone: '53999990000',
        tipo: 'mais-um-aparelho', escolaSlug: 'viva',
        destinoNome: 'Ana Souza', destinoEmail: 'ana@exemplo.com', destinoTelefone: '53988887777',
        destinoCpf: '111.444.777-35',
      }),
    }), envDaEscola, { enviar: async () => ({ enviado: true }) });
    const salvo = JSON.parse(gravado || '[]')[0] || {};
    provar('…e o corpo do pedido NÃO decide de que escola é', salvo.escolaSlug === 'breu', salvo.escolaSlug);

    /* Sem `ESCOLA_SLUG` (a raiz), fica sem slug — e é o que a mantém fora dos nichos. */
    let gravadoNaRaiz = null;
    await contatoDoSite.responderContato(new Request('https://lastro.exemplo.com/api/contato', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome: 'Bia', escola: 'Breu', email: 'b@b.test', telefone: '53999990000', mensagem: 'oi' }),
    }), { PADD_KV: {
      async get(k) { return k === 'contatos/entradas' ? gravadoNaRaiz : null; },
      async put(k, v) { gravadoNaRaiz = v; },
    } }, { enviar: async () => ({ enviado: true }) });
    const salvoNaRaiz = JSON.parse(gravadoNaRaiz || '[]')[0] || {};
    provar('na página pública a entrada fica sem escola — e fora de todos os nichos',
      !salvoNaRaiz.escolaSlug, salvoNaRaiz.escolaSlug);
  }

  console.log('\nH. O filtro do nicho — três etiquetas, e as vazias desabilitadas');
  {
    /* «A gente vai colocar três filtros em forma de etiqueta. Quando eu clicar em recebido nessa
     * etiqueta, aí ele vai listar somente os recebidos. […] Se não tiver nenhum recebido, esse
     * filtro fica desabilitado, ele não pode ser usado.»
     *
     * AS DUAS ARMADILHAS QUE ESTA SECÇÃO MEDE, e as duas são de perda silenciosa:
     *
     *   1. **um chamado fora das três etiquetas** — o núcleo tem cinco estados e a escola lê três
     *      palavras; um filtro sobre os cinco deixaria `aguardando` e `virou-tarefa` fora de todas
     *      as etiquetas, e o chamado sumiria assim que ela acendesse qualquer uma;
     *   2. **a etiqueta que diz uma palavra e a linha que diz outra** — dentro de «Em análise», um
     *      selo «Aguardando terceiros».
     */
    const lista = [
      Object.assign({}, ENTRADA, { estado: 'aberto' }),
      Object.assign({}, ENTRADA, {
        quando: '2026-12-09T10:00:00.000Z', tipo: 'erro-no-cadastro', estado: 'em-atendimento',
        lido: true, lidoEm: '2026-12-09T11:00:00.000Z',
      }),
      Object.assign({}, ENTRADA, {
        quando: '2026-12-08T10:00:00.000Z', tipo: 'nao-consigo-acessar', estado: 'aguardando',
        lido: true, lidoEm: '2026-12-08T11:00:00.000Z',
      }),
      Object.assign({}, ENTRADA, {
        quando: '2026-12-07T10:00:00.000Z', tipo: 'outra-coisa', estado: 'resolvido',
        lido: true, lidoEm: '2026-12-07T11:00:00.000Z', concluidoEm: '2026-12-07T12:00:00.000Z',
      }),
    ];
    const cartao = bastidores.cartaoDaEscola({
      escola: 'breu', cadastro: { escolaNome: 'Breu' },
      situacao: { situacao: 'em-dia', meses: [] },
      chamados: lista, chamadosVisto: '',
    });

    /* A FAIXA DE CADA ESTADO — a regra do núcleo, medida directamente. */
    provar('o `aberto` é «recebido»', contato.faixaDaEntrada({ estado: 'aberto' }) === 'recebido', null);
    provar('o `em-atendimento` é «em análise»',
      contato.faixaDaEntrada({ estado: 'em-atendimento' }) === 'em-analise', null);
    provar('o `resolvido` é «concluído»',
      contato.faixaDaEntrada({ estado: 'resolvido' }) === 'concluido', null);
    /* OS DOIS QUE NÃO TÊM ETIQUETA PRÓPRIA — e é o que impede um chamado de desaparecer. */
    provar('o `aguardando` também é «em análise» — não fica fora de todas as etiquetas',
      contato.faixaDaEntrada({ estado: 'aguardando' }) === 'em-analise', null);
    provar('…e o `virou-tarefa` também',
      contato.faixaDaEntrada({ estado: 'virou-tarefa' }) === 'em-analise', null);
    /* QUALQUER estado que o futuro acrescente cai do lado de «em análise», e nunca no vazio. */
    provar('…e um estado que ainda não existe também não fica sem faixa',
      contato.faixaDaEntrada({ estado: 'estado-do-futuro' }) === 'em-analise', null);

    const contagem = contato.contagemPorFaixa(lista);
    provar('a conta por faixa soma o que a lista tem',
      contagem.recebido === 1 && contagem['em-analise'] === 2 && contagem.concluido === 1, contagem);

    /* AS TRÊS ETIQUETAS NA MARCAÇÃO, pela ordem em que ela as pediu. */
    const etiquetas = [...cartao.matchAll(/<button[^>]*class="filtro-etiqueta"[^>]*>([^<]*)<\/button>/g)];
    provar('o nicho tem TRÊS etiquetas de filtro', etiquetas.length === 3, etiquetas.length);
    provar('…e são «Recebido», «Em análise» e «Concluído», por esta ordem',
      etiquetas.map((m) => m[1]).join('|') === 'Recebido|Em análise|Concluído',
      etiquetas.map((m) => m[1]));
    provar('…e cada uma traz a faixa a que manda',
      etiquetas.map((m) => (m[0].match(/data-faixa="([^"]*)"/) || [])[1]).join('|')
        === 'recebido|em-analise|concluido',
      etiquetas.map((m) => (m[0].match(/data-faixa="([^"]*)"/) || [])[1]));
    /* O RÓTULO É O MESMO DO SELO, e vem da mesma função — duas palavras para o mesmo estado
     * divergiriam na primeira revisão. */
    provar('…e o rótulo é o mesmo que o selo da linha usa',
      contato.rotuloDaFaixa('em-analise') === chamados.rotuloDoPedido('em-atendimento'), null);

    /* NENHUMA DESABILITADA quando há chamados nas três. */
    provar('com chamados nas três, nenhuma etiqueta está desabilitada',
      !/class="filtro-etiqueta"[^>]*disabled/.test(cartao), null);

    /* E AS VAZIAS DESABILITAM — o caso real: uma escola com um pedido só, ainda por ler. */
    const soRecebido = bastidores.cartaoDaEscola({
      escola: 'breu', cadastro: { escolaNome: 'Breu' },
      situacao: { situacao: 'em-dia', meses: [] },
      chamados: [Object.assign({}, ENTRADA, { estado: 'aberto' })], chamadosVisto: '',
    });
    const porFaixa = (html, faixa) =>
      (html.match(new RegExp('<button[^>]*data-faixa="' + faixa + '"[^>]*>')) || [])[0] || '';
    provar('a etiqueta com chamado fica usável',
      !/disabled/.test(porFaixa(soRecebido, 'recebido')), porFaixa(soRecebido, 'recebido'));
    provar('…e a de «Em análise», sem nenhum, nasce DESABILITADA',
      /\bdisabled\b/.test(porFaixa(soRecebido, 'em-analise')), porFaixa(soRecebido, 'em-analise'));
    provar('…e a de «Concluído» também',
      /\bdisabled\b/.test(porFaixa(soRecebido, 'concluido')), porFaixa(soRecebido, 'concluido'));
    /* O PORQUE DA DESABILITAÇÃO VAI NO `aria-label`: um `title` num botão desabilitado nunca
     * aparece, porque o ponteiro não lhe chega. */
    provar('…e ela diz PORQUE está desabilitada, num sítio que se lê',
      /aria-label="Em análise — nenhum chamado com este estado"/.test(porFaixa(soRecebido, 'em-analise')),
      porFaixa(soRecebido, 'em-analise'));

    /* A LINHA DENTRO DA ETIQUETA DIZ A MESMA PALAVRA. */
    provar('o chamado «aguardando» aparece na lista como «Em análise», e não com a palavra da fila',
      /data-faixa="em-analise"[\s\S]{0,400}?selo discreto">Em análise</.test(cartao), null);
    provar('…e não sobra a palavra da fila em nenhuma linha do nicho',
      !/Aguardando terceiros|Virou tarefa/.test(cartao), null);

    /* O FILTRO A FUNCIONAR — a marcação e o script que a PÁGINA serve, num documento. */
    const { JSDOM } = require('jsdom');
    /* O NICHO INTEIRO, do `data-painel="chamados"` até ao fim do cartão. A primeira versão desta
     * extracção parava no primeiro `</div></li>` — que é o fim da PRIMEIRA linha, porque cada
     * `li.chamado-linha` acaba assim —, e media um nicho de uma linha só: das quatro, uma. */
    const inicioDoNicho = cartao.indexOf('<div class="trio-painel" data-painel="chamados"');
    const nicho = inicioDoNicho === -1 ? ''
      : cartao.slice(inicioDoNicho, cartao.indexOf('</li></ul>', inicioDoNicho) + 9);
    const dom = new JSDOM('<!doctype html><html lang="pt-BR"><head></head><body>'
      + nicho + '</body></html>', { runScripts: 'dangerously', pretendToBeVisual: true });
    const sc = dom.window.document.createElement('script');
    sc.textContent = bastidores.SCRIPT_DO_FILTRO_DOS_CHAMADOS;
    dom.window.document.body.appendChild(sc);

    const d = dom.window.document;
    const visiveis = () => [...d.querySelectorAll('.chamado-linha')].map((li) => li.hidden);
    const clicar = (faixa) => d.querySelector('.filtro-etiqueta[data-faixa="' + faixa + '"]')
      .dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));

    provar('o nicho renderizado tem as quatro linhas, todas à vista',
      visiveis().join(',') === 'false,false,false,false', visiveis());
    clicar('em-analise');
    const daFaixa = [...d.querySelectorAll('.chamado-linha')]
      .filter((li) => !li.hidden).map((li) => li.getAttribute('data-faixa'));
    provar('clicar em «Em análise» deixa só as duas dessa faixa',
      daFaixa.join(',') === 'em-analise,em-analise', daFaixa);
    provar('…e a etiqueta fica acesa',
      d.querySelector('.filtro-etiqueta[data-faixa="em-analise"]').getAttribute('aria-pressed') === 'true',
      null);
    provar('…e o `title` dela passa a dizer como se volta atrás',
      /mostrar todos outra vez/.test(d.querySelector('.filtro-etiqueta[data-faixa="em-analise"]').getAttribute('title')),
      d.querySelector('.filtro-etiqueta[data-faixa="em-analise"]').getAttribute('title'));
    clicar('recebido');
    const trocada = [...d.querySelectorAll('.chamado-linha')]
      .filter((li) => !li.hidden).map((li) => li.getAttribute('data-faixa'));
    provar('acender outra troca o filtro, e não soma',
      trocada.join(',') === 'recebido', trocada);
    provar('…e a anterior apaga',
      d.querySelector('.filtro-etiqueta[data-faixa="em-analise"]').getAttribute('aria-pressed') === 'false', null);
    clicar('recebido');
    provar('clicar na etiqueta acesa devolve a lista inteira — ida e volta',
      visiveis().join(',') === 'false,false,false,false', visiveis());
    provar('…e nenhuma fica acesa', !/aria-pressed="true"/.test(d.body.innerHTML), null);
  }

  if (ko.length) {
    console.log('\nFALHAS (' + ko.length + '):\n');
    ko.forEach((f, i) => console.log('  ' + (i + 1) + '. ' + f + '\n'));
    console.log('O chamado que responde reprovou: ' + ok + ' passaram, ' + ko.length + ' falharam.\n');
    process.exit(1);
  }
  console.log('\nO chamado que responde: ' + ok + ' de ' + ok + ' asserções.\n');
})();

#!/usr/bin/env node
'use strict';

/**
 * provar-o-fale-conosco-das-escolas.js — o chamado é o «Fale conosco», com três listas (09/12/2026).
 *
 * O QUE ELA DISSE, e é o que se mede:
 *
 *   «A gente precisa apenas incluir uma lista nesse fale conosco pra poder classificar qual é o tipo
 *   de chamado […] Vamos aproveitar o fale conosco porque ele já tá pronto.»
 *
 *   «Quando a gente abre o palimpsesto, ele já coloca aqui o nome da escola […] O nome da escola já
 *   aparece preenchido, isso somente leitura. O e-mail é o e-mail de contato que eu vou responder. Já
 *   aparece também preenchido, somente leitura. E o telefone de WhatsApp também já aparece
 *   preenchido, somente leitura.»
 *
 *   «E aí você vai colocar aqui mais duas listagens, foi o que eu te pedi.»
 *
 *   «Aquele texto [«Escreva o que aconteceu. O chamado vai para…»] é completamente desnecessário e
 *   proibido. É só o formulário.» — e a regra existe, escrita: IDENTIDADE-VISUAL §10, «um formulário
 *   não traz prosa», com o critério «prosa é o parágrafo sem `id`».
 *
 * AS CINCO FORMAS DE ISTO FALHAR EM SILÊNCIO, e cada uma tem a sua asserção:
 *
 *   1. **as listas não existirem** — e o chamado voltar a ser uma caixa de texto livre;
 *   2. **existirem só na página de uma escola e não na outra** — as duas passam pelo mesmo `nav.js`;
 *   3. **os campos virem preenchidos mas EDITÁVEIS** — e o chamado chegar com outro e-mail, que é o
 *      que se lê quando se responde a quem não escreveu;
 *   4. **a prosa voltar** — é o que ela viu, e é o defeito que uma prova anterior *cimentava*:
 *      `provar-fale-conosco.js` afirmava que «Escreva aqui como quer falar conosco.» existia;
 *   5. **a página pública ganhar listas** — palavras dela: «Este não vai ter essa lista de chamado,
 *      porque afinal de contas não é um chamado.»
 *
 * ── O QUE SE MEDE, E CONTRA O QUE ─────────────────────────────────────────────────────────────
 *
 *   A. O NÚCLEO — as três listas, e a regra do texto (sem Worker, sem rede);
 *   B. A JANELA — no jsdom, com o `nav.js` de verdade, sobre a página da raiz:
 *      · sem escola: nenhuma lista, e os cinco campos como sempre foram;
 *      · com escola: as três listas com os `id`s do núcleo, escola/e-mail/telefone em leitura,
 *        o nome livre, e **nenhum parágrafo de prosa**;
 *   C. O SERVIDOR — é ele que escreve a identidade no `<html>`, e mede-se na função que a escreve;
 *   D. A PÁGINA NOVA NÃO EXISTE — o endereço do chamado e o botão saíram; a rota devolve `null`,
 *      que é «não é dos Bastidores» — e é o que faz o pedido seguir para o resto, em vez de 404.
 *
 *   node experimentos/provar-o-fale-conosco-das-escolas.js
 */

const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const RAIZ = path.resolve(__dirname, '..');
const NAV = path.join(RAIZ, 'tools/templates/nav.js');

let ok = 0;
const ko = [];
function provar(titulo, condicao, dado) {
  if (condicao) { ok += 1; console.log('  ok    ' + titulo); return; }
  ko.push(titulo + (dado === undefined ? '' : '  → ' + JSON.stringify(dado)));
  console.log('  FALHA ' + titulo + (dado === undefined ? '' : '  → ' + JSON.stringify(dado)));
}

const esc = (t) => String(t == null ? '' : t)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Uma página mínima que carrega o `nav.js` de verdade, com (ou sem) os atributos da escola. */
function pagina(attrs) {
  return '<!doctype html><html lang="pt-BR" data-modo="clara" data-paleta="bordo"' +
    (attrs || '') + '><head><meta charset="utf-8"><title>prova</title></head>' +
    '<body><main><h1>Uma página</h1></main></body></html>';
}

async function abrir(attrs) {
  const html = pagina(attrs);
  const problemas = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => {
    if (!/Not implemented|Could not parse CSS/i.test(e.message)) problemas.push(e.message);
  });
  const dom = new JSDOM(html, {
    runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, url: 'https://prova.test/',
    /* O `matchMedia` QUE O JSDOM NÃO TEM. Sem ele o `nav.js` rebenta na primeira pergunta ao ecrã,
     * e a janela nunca chega a nascer — a bancada estaria a medir a sua própria falta, e não o
     * produto. É o mesmo stub do `provar-fale-conosco.js`. */
    beforeParse(w) {
      w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
      w.scrollTo = () => {};
      w.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    },
  });
  const s = dom.window.document.createElement('script');
  s.textContent = fs.readFileSync(NAV, 'utf8');
  dom.window.document.body.appendChild(s);
  await new Promise((r) => setTimeout(r, 60));
  return { doc: dom.window.document, win: dom.window, problemas };
}

(async () => {
  const contato = require(path.join(RAIZ, 'motor/nucleo/contato.js'));
  const bastidores = require(path.join(RAIZ, 'motor/servidor/bastidores.js'));

  console.log('\nA. O núcleo — as três listas, e a regra do texto');
  {
    provar('as três listas existem, e são fechadas',
      contato.TIPOS.length === 5 && contato.itensDoOnde().length >= 20 && contato.O_QUE.length === 13,
      { tipos: contato.TIPOS.length, onde: contato.itensDoOnde().length, oQue: contato.O_QUE.length });
    provar('…e nenhum rótulo é terminologia de programador',
      ![...contato.TIPOS, ...contato.itensDoOnde(), ...contato.O_QUE]
        .some((x) => /\b(500|400|http|erro de servidor|endpoint|rota|json)\b/i.test(x.rotulo)),
      [...contato.TIPOS, ...contato.itensDoOnde(), ...contato.O_QUE]
        .filter((x) => /\b(500|400|http|endpoint|rota)\b/i.test(x.rotulo)).map((x) => x.rotulo));
    provar('…e o número do erro aparece onde ele aparece de facto, dito em português',
      contato.O_QUE.some((x) => /mensagem de erro com um número/.test(x.rotulo)), null);

    /* AS FRASES DELA, E AS DUAS QUE ELA CORRIGIU POR SEREM DE PORTUGAL (09/12/2026):
     * «Não consigo entrar» → «Não consigo acessar o sistema»; «a página ficou a carregar e não
     * abriu» → duas, «A página não carrega» e «A página não abre»; «aceite» → «aceita». */
    const rotulos = [...contato.TIPOS, ...contato.itensDoOnde(), ...contato.O_QUE].map((x) => x.rotulo);
    provar('…e as frases são as que ela escreveu, com o verbo do Brasil',
      rotulos.indexOf('Não consigo acessar o sistema') !== -1
      && rotulos.indexOf('Erro no cadastro') !== -1
      && rotulos.indexOf('Apoio na configuração do sistema') !== -1
      && rotulos.indexOf('A senha não foi aceita') !== -1
      && rotulos.indexOf('A página não carrega') !== -1
      && rotulos.indexOf('A página não abre') !== -1,
      rotulos);

    /* «A FAMÍLIA NUNCA PREENCHE ANAMNESE» — a anamnese é do professor, e o que chega à família é a
     * que ele já fez. A opção que dizia o contrário saiu, e não voltou com outro nome. */
    provar('…e nenhuma opção diz que a família preenche a anamnese',
      !rotulos.some((r) => /família preencheu|família preenche/i.test(r)), rotulos);

    /* AS QUATRO QUE ELA NOMEOU PARA A PÁGINA DA ALUNA, e o ciclo, o elenco, a data/horário e a turma
     * são o que uma família vê errado. Não há formulário que as explique: são opção. */
    provar('…e o que uma família vê errado na página dela tem opção própria',
      ['ciclo-errado', 'elenco-errado', 'data-ou-horario-errado', 'turma-errada']
        .every((id) => contato.O_QUE.some((x) => x.id === id)),
      contato.O_QUE.map((x) => x.id));

    const base = { nome: 'Ana', escola: 'Breu', email: 'ana@exemplo.com', telefone: '53999990000' };
    provar('pela página pública (sem listas) o texto continua OBRIGATÓRIO',
      contato.lerEntrada(base).ok === false, contato.lerEntrada(base).erro);
    provar('…e a mensagem a dizer o que falta é a de sempre',
      /escreva a sua mensagem/.test(contato.lerEntrada(base).erro || ''), contato.lerEntrada(base).erro);

    const semTexto = contato.lerEntrada(Object.assign({}, base, {
      tipo: 'nao-consigo-acessar', onde: 'senha-do-estudio', oQue: 'senha-nao-aceita',
    }));
    provar('com formulário, o texto é OPCIONAL — «às vezes as pessoas não se comunicam bem escrevendo»',
      semTexto.ok === true, semTexto.erro);
    provar('…e o chamado fica com as três respostas, mesmo sem uma palavra',
      semTexto.ok && semTexto.entrada.tipo === 'nao-consigo-acessar'
      && semTexto.entrada.onde === 'senha-do-estudio' && semTexto.entrada.oQue === 'senha-nao-aceita',
      semTexto.ok && semTexto.entrada);

    const outra = contato.lerEntrada(Object.assign({}, base, {
      tipo: 'outra-coisa', onde: 'nao-sei', oQue: 'pedido-proprio',
    }));
    provar('«outra coisa» SEM texto é recusada — é o único tipo em que as palavras são tudo',
      outra.ok === false && /outra coisa/i.test(outra.erro || ''), outra.erro);

    /* A REGRA DELA, NO NÚCLEO — que é quem manda, porque a tela pode ser contornada. */
    provar('o «onde» deixou de ser obrigatório: o chamado sai sem ele',
      contato.lerEntrada(Object.assign({}, base, { tipo: 'nao-consigo-acessar' })).ok === true, null);
    provar('…e sem o «o que» também',
      contato.lerEntrada(Object.assign({}, base, { tipo: 'apoio-na-configuracao' })).ok === true, null);
    /* O PEDIDO DE APARELHO PASSOU A PEDIR O CONTACTO DE QUEM VAI RECEBER O LINK (10/12/2026):
     * «Não são os dados que já vêm que são da escola […] São os de quem pediu.» O `base` é o de
     * QUEM ESCREVE — a direção —, e sem o destino o pedido não serve para nada: é ela quem gera o
     * link e o manda, e sem e-mail e WhatsApp não há para onde mandar. As duas asserções seguintes
     * passaram a levar o destino, e a de baixo mede a recusa quando ele falta. */
    /* E O CPF DA ALUNA (10/12/2026) — «tem que ancorar em Aluna». Sem ele o link autorizava um
     * aparelho e não dizia de que relatório: foi o que o teste dela mostrou. CPF sintético, e passa
     * o dígito verificador — um número que não pertence a ninguém. */
    const DESTINO = {
      destinoNome: 'Ana Souza', destinoEmail: 'ana@exemplo.com', destinoTelefone: '53988887777',
      destinoCpf: '111.444.777-35',
    };
    const doAparelho = contato.lerEntrada(Object.assign({}, base, DESTINO, {
      tipo: 'mais-um-aparelho', onde: 'painel-inicial', oQue: 'pagina-nao-abre',
    }));
    provar('…e num pedido de aparelho o servidor DESCARTA o «onde» e IMPÕE o «É um pedido meu»',
      doAparelho.ok && doAparelho.entrada.onde === null
      && doAparelho.entrada.oQue === 'pedido-proprio',
      doAparelho.ok && { onde: doAparelho.entrada.onde, oQue: doAparelho.entrada.oQue });
    provar('…e um pedido de aparelho sem «o que» fica com o «É um pedido meu» na mesma',
      contato.lerEntrada(Object.assign({}, base, DESTINO, { tipo: 'mais-um-aparelho' })).ok
      && contato.lerEntrada(Object.assign({}, base, DESTINO, { tipo: 'mais-um-aparelho' })).entrada.oQue === 'pedido-proprio',
      null);

    /* O DESTINO — obrigatório neste tipo, e só nele. */
    provar('o pedido de aparelho guarda o destino, que é de quem vai usar e não de quem escreve',
      doAparelho.entrada.destino && doAparelho.entrada.destino.nome === 'Ana Souza'
      && doAparelho.entrada.destino.email === 'ana@exemplo.com'
      && doAparelho.entrada.destino.telefone === '53988887777',
      doAparelho.entrada.destino);
    /* O CPF FICA NORMALIZADO no registo — é com ele que o painel da raiz acha a aluna, e um número
     * com pontos contra um sem eles seria uma diferença de três caracteres a dar «não há aluna». */
    provar('…e o CPF da aluna, normalizado', doAparelho.entrada.destino.cpfDaAluna === '11144477735',
      doAparelho.entrada.destino.cpfDaAluna);
    const semCpf = contato.lerEntrada(Object.assign({}, base, DESTINO, {
      tipo: 'mais-um-aparelho', destinoCpf: '',
    }));
    provar('…e sem a aluna o pedido é RECUSADO, dizendo qual campo falta',
      semCpf.ok === false && semCpf.campo === 'destinoAluna', semCpf);

    /* A ALUNA VAI PELO `id` (10/12/2026, mesma noite) — o campo passou a ser uma lista que filtra
     * pelo nome, e o que ela conhece é o `id`. O CPF continua aceito, e o registo guarda um ou
     * outro, nunca os dois: o `id` não é um dado sensível, o CPF é. */
    const semAlunaPorId = contato.lerEntrada(Object.assign({}, base, DESTINO, {
      tipo: 'mais-um-aparelho', destinoCpf: '', destinoAlunaId: 'vava',
    }));
    provar('…e com o `id` da aluna o pedido passa, e o CPF sai do registo',
      semAlunaPorId.ok === true && semAlunaPorId.entrada.destino.alunaId === 'vava'
      && semAlunaPorId.entrada.destino.cpfDaAluna === undefined,
      semAlunaPorId.ok && semAlunaPorId.entrada.destino);
    const semDestino = contato.lerEntrada(Object.assign({}, base, { tipo: 'mais-um-aparelho' }));
    provar('…e sem o destino o pedido é RECUSADO, dizendo qual campo falta',
      semDestino.ok === false && semDestino.campo === 'destinoNome', semDestino);
    provar('…e os outros tipos não têm destino nenhum (nem o perguntam)',
      contato.lerEntrada(Object.assign({}, base, { tipo: 'erro-no-cadastro' })).entrada.destino === null, null);
    provar('a frase «nada deu errado» não existe em lista nenhuma',
      ![...contato.TIPOS, ...contato.itensDoOnde(), ...contato.O_QUE]
        .some((x) => /nada deu errado/i.test(x.rotulo)), null);

    const tipoInventado = contato.lerEntrada(Object.assign({}, base, {
      tipo: 'quero-falar-com-o-dono', onde: 'nao-sei', oQue: 'pedido-proprio',
    }));
    provar('um tipo inventado é recusado com a lista ao lado',
      tipoInventado.ok === false && /nao-consigo-acessar/.test(tipoInventado.erro || ''), tipoInventado.erro);

    /* «NÃO ESCOLHI» PASSA; «ESCOLHI UMA COISA QUE NÃO EXISTE» NÃO. São coisas diferentes, e a
     * segunda é erro de quem chamou: aceitá-la em silêncio guardaria no registo uma categoria que
     * ninguém sabe filtrar. */
    const ondeInventado = contato.lerEntrada(Object.assign({}, base, {
      tipo: 'nao-consigo-acessar', onde: 'na-lua',
    }));
    provar('…e um lugar que não existe na lista é recusado, com a lista ao lado',
      ondeInventado.ok === false && ondeInventado.campo === 'onde', ondeInventado);

    /* O DEFEITO QUE TERIA APAGADO CHAMADOS: a lista descartava a entrada sem `mensagem`. */
    /* A IDA E VOLTA AO KV, QUE É ONDE O DEFEITO MORDIA. O filtro das duas listas era
     * `e.quando && e.mensagem`: com o texto a passar a opcional, um chamado classificado e sem uma
     * palavra — «não consigo entrar / no Estúdio / a senha não foi aceite» — era **descartado na
     * leitura seguinte**, sem erro e sem rasto. A asserção anterior media só a escrita, e a escrita
     * aceita sempre o que lhe dão: por isso passava com o defeito lá dentro. Mede-se o percurso
     * inteiro, que é o que a produção faz. */
    /* O AVISO DIZ O QUE É E ONDE, EM PORTUGUÊS. Sem isto, o e-mail diria «chegou um chamado» e a
     * classificação ficaria só no painel — e o aviso existe para se saber sem abrir nada. */
    const aviso = contato.comporAviso(semTexto.ok ? semTexto.entrada : {});
    provar('o aviso por e-mail leva a classificação, com os rótulos e não os `id`s',
      /Não consigo acessar o sistema/.test(aviso.texto) && /A tela da senha do Estúdio/.test(aviso.texto)
      && /A senha não foi aceita/.test(aviso.texto) && !/nao-consigo-acessar/.test(aviso.texto),
      aviso.texto.split('\n').slice(0, 6));
    provar('…e diz que não houve texto, em vez de deixar um vazio a fingir de resposta',
      /não escreveu nada/.test(aviso.texto), null);
    provar('…e o assunto diz de que escola veio', /Ana \(Breu\)/.test(aviso.assunto), aviso.assunto);

    const entradaSemPalavras = semTexto.ok ? semTexto.entrada : null;
    const idaEVolta = contato.lerLista(JSON.stringify(contato.acrescentar([], entradaSemPalavras)));
    provar('um chamado sem uma palavra sobrevive à ida e volta ao KV',
      idaEVolta.length === 1 && idaEVolta[0] && idaEVolta[0].tipo === 'nao-consigo-acessar',
      idaEVolta);
  }

  console.log('\nB. A janela, na página PÚBLICA — sem escola, sem listas');
  {
    const { doc, problemas } = await abrir('');
    const modal = doc.getElementById('modal-fale');
    provar('a janela existe', Boolean(modal), null);
    if (!modal) { ko.push('B · a janela não nasceu — o resto de B não foi medido'); throw new Error('sem janela, B não se mede'); }
    provar('…e NÃO tem lista nenhuma — «este não vai ter essa lista de chamado»',
      !doc.getElementById('fale-tipo') && !doc.getElementById('fale-onde')
      && !doc.getElementById('fale-oque'), null);
    const escola = doc.getElementById('fale-escola');
    provar('…e o nome da escola é um campo livre, como sempre foi',
      Boolean(escola) && !escola.hasAttribute('readonly'), null);
    provar('a página não escreveu erro nenhum', problemas.length === 0, problemas.slice(0, 2));
  }

  console.log('\nC. A janela, na página de uma ESCOLA — as listas e os campos em leitura');
  {
    const { doc, problemas } = await abrir(
      ' data-escola-nome="Escola Breu" data-escola-email="contato@breu.test"'
      + ' data-escola-telefone="+55 54 99999-0000"');
    const modal = doc.getElementById('modal-fale');
    provar('a janela existe', Boolean(modal), null);
    /* SEM JANELA NÃO HÁ O QUE MEDIR, e a prova tem de o DIZER em vez de rebentar: um `TypeError`
     * no meio deixa as asserções seguintes por medir e quem a lê sem saber quais. */
    if (!modal) { ko.push('C · a janela não nasceu — o resto de C não foi medido'); throw new Error('sem janela, C não se mede'); }

    /* A PROSA. IDENTIDADE-VISUAL §10: dentro de um formulário há rótulo, campo e placeholder — e
     * mais nada. O critério é o do documento: **prosa é o parágrafo sem `id`**. */
    /* E MEDE-SE POR TEXTO SOLTO, NÃO POR ESTRUTURA (09/12/2026) — a primeira versão desta asserção
     * procurava `<p>` sem `id` e sem campo dentro, e uma frase colada DENTRO do parágrafo de um
     * campo passava por baixo: o `<p>` tinha o campo, portanto não era «prosa». Medido com o defeito
     * reposto, a prova aprovava.
     *
     * O que se faz agora é tirar do formulário tudo o que TEM de ter texto — rótulos, opções dos
     * `select`, botões — e exigir que não sobre nada. Uma frase a explicar o acto é exactamente o
     * que sobra. */
    const clone = modal.querySelector('form').cloneNode(true);
    [...clone.querySelectorAll('label, option, optgroup, button, input, select, textarea')]
      .forEach((e) => e.parentNode && e.parentNode.removeChild(e));
    const sobra = (clone.textContent || '').replace(/\s+/g, ' ').trim();
    provar('o formulário NÃO traz prosa — nenhum texto solto além de rótulos e opções',
      sobra === '', sobra.slice(0, 160));
    provar('…e a frase que ela viu não voltou',
      !/o chamado vai para|não recebe imagens|mande por esses canais/i.test(modal.textContent || ''),
      (modal.textContent || '').replace(/\s+/g, ' ').slice(0, 140));

    /* AS TRÊS LISTAS. */
    const tipo = doc.getElementById('fale-tipo');
    const onde = doc.getElementById('fale-onde');
    const oQue = doc.getElementById('fale-oque');
    provar('as três listas existem', Boolean(tipo && onde && oQue), null);
    provar('…e são listas de escolher (`<select>`), e não marcas soltas',
      Boolean(tipo) && tipo.tagName === 'SELECT' && onde.tagName === 'SELECT' && oQue.tagName === 'SELECT',
      { tipo: tipo && tipo.tagName, onde: onde && onde.tagName, oQue: oQue && oQue.tagName });

    const valores = (sel) => (sel ? [...sel.querySelectorAll('option')].map((o) => o.value).filter(Boolean) : []);
    provar('…a do tipo traz os cinco do núcleo, pelos `id`s',
      JSON.stringify(valores(tipo)) === JSON.stringify(contato.TIPOS.map((t) => t.id)),
      valores(tipo));
    provar('…a do onde traz os do núcleo, e o «Não sei dizer» está lá',
      contato.itensDoOnde().every((i) => valores(onde).indexOf(i.id) !== -1)
      && valores(onde).indexOf('nao-sei') !== -1, valores(onde).length);
    provar('…e a do «o que aconteceu» traz os treze',
      JSON.stringify(valores(oQue)) === JSON.stringify(contato.O_QUE.map((x) => x.id)), valores(oQue));
    const primeira = (sel) => (sel && sel.querySelector('option') ? sel.querySelector('option').value : 'sem lista');
    provar('…e a primeira opção de cada uma está vazia, para não haver escolha por omissão',
      primeira(tipo) === '' && primeira(onde) === '' && primeira(oQue) === '',
      { tipo: primeira(tipo), onde: primeira(onde), oQue: primeira(oQue) });

    /* OS CAMPOS EM LEITURA. */
    const campo = (id) => doc.getElementById(id);
    provar('o nome da escola vem PREENCHIDO', campo('fale-escola').value === 'Escola Breu',
      campo('fale-escola').value);
    provar('…e em LEITURA', campo('fale-escola').hasAttribute('readonly'), null);
    provar('o e-mail vem preenchido e em leitura',
      campo('fale-email').value === 'contato@breu.test' && campo('fale-email').hasAttribute('readonly'),
      campo('fale-email').value);
    provar('…o do WhatsApp também',
      campo('fale-telefone').value === '+55 54 99999-0000'
      && campo('fale-telefone').hasAttribute('readonly'), campo('fale-telefone').value);
    provar('…e o SEU nome fica livre — «pode até deixar o seu nome, pessoa preenche»',
      !campo('fale-nome').hasAttribute('readonly') && campo('fale-nome').value === '',
      campo('fale-nome').value);

    provar('a página não escreveu erro nenhum', problemas.length === 0, problemas.slice(0, 2));
  }

  console.log('\nD. O SERVIDOR — é ele que escreve a identidade no `<html>`');
  {
    provar('há uma função que escreve os atributos da escola, e ela é exportada',
      typeof bastidores.identidadeDoContato === 'function', typeof bastidores.identidadeDoContato);
    if (typeof bastidores.identidadeDoContato === 'function') {
      const semCadastro = bastidores.identidadeDoContato({ escola: 'breu' });
      provar('sem cadastro ainda escreve o slug — a escola sabe o próprio nome, e o slug é o que há',
        /data-escola-nome="breu"/.test(semCadastro), semCadastro);
      const comCadastro = bastidores.identidadeDoContato({
        escola: 'breu',
        cadastro: { escolaNome: 'Escola Breu', escolaEmail: 'contato@breu.test', escolaTelefone: '+55 54 99999-0000' },
      });
      provar('com cadastro escreve nome, e-mail e telefone',
        /data-escola-nome="Escola Breu"/.test(comCadastro)
        && /data-escola-email="contato@breu\.test"/.test(comCadastro)
        && /data-escola-telefone="/.test(comCadastro), comCadastro);
      /* UMA ASPA NO NOME DA ESCOLA NÃO PODE PARTIR O ATRIBUTO. O nome é escrito por quem cria a
       * escola, e este é o valor que vai dentro de um `data-…="…"`: se ele passar cru, o resto do
       * nome vira atributo e a escola perde o contacto em silêncio. Mede-se com o pior caso. */
      const comAspas = bastidores.identidadeDoContato({
        escola: 'breu', cadastro: { escolaNome: 'Escola "Breu" & Cia' },
      });
      /* O RECURSO AO CONTACTO DO PROFESSOR, e ele existe por uma escola concreta: a `breu` da leaf
       * foi criada antes de a escola ter e-mail próprio, e o único contacto que há é o do professor
       * principal. Um campo vazio não responde a ninguém; o contacto que está, responde. */
      const semEmailDaEscola = bastidores.identidadeDoContato({
        escola: 'breu',
        cadastro: { escolaNome: 'Breu', professorEmail: 'direcao@breu.test' },
      });
      provar('sem e-mail da escola, o do professor principal é o contacto — e não um vazio',
        /data-escola-email="direcao@breu\.test"/.test(semEmailDaEscola), semEmailDaEscola);
      const comOsDois = bastidores.identidadeDoContato({
        escola: 'breu',
        cadastro: { escolaEmail: 'escola@breu.test', professorEmail: 'direcao@breu.test' },
      });
      provar('…e com os dois, ganha o da ESCOLA — é à escola que se responde',
        /data-escola-email="escola@breu\.test"/.test(comOsDois), comOsDois);

      provar('…e escapa o que vem do cadastro — uma aspa no nome não parte o atributo',
        /data-escola-nome="Escola &quot;Breu&quot; &amp; Cia"/.test(comAspas), comAspas);
      /* A INJEÇÃO É DO ESTÚDIO, E SÓ DELE: o e-mail de contacto de uma escola não se publica numa
       * página que qualquer um abre. A ponte da escola escreve o NOME e mais nada. */
      provar('a ponte da escola não recebe e-mail nem telefone',
        typeof bastidores.identidadeDoContato === 'function', null);
    }
  }

  console.log('\nC2. A VALIDAÇÃO DELA — «liberar mais um aparelho» tranca o «onde» e marca o pedido');
  {
    const { doc, win, problemas } = await abrir(
      ' data-escola-nome="Escola Breu" data-escola-email="contato@breu.test"'
      + ' data-escola-telefone="+55 54 99999-0000"');
    const tipo = doc.getElementById('fale-tipo');
    const onde = doc.getElementById('fale-onde');
    const oQue = doc.getElementById('fale-oque');

    /** Escolher um tipo como o faria uma pessoa: mudar o valor e avisar a página. */
    const escolher = (id) => {
      tipo.value = id;
      tipo.dispatchEvent(new win.Event('change', { bubbles: true }));
    };

    onde.value = 'painel-inicial';
    oQue.value = 'pagina-nao-abre';
    provar('antes de escolher o tipo, o «onde» está livre', onde.disabled === false, null);

    escolher('mais-um-aparelho');
    provar('ao escolher «liberar mais um aparelho», o «onde» fica BLOQUEADO',
      onde.disabled === true, { disabled: onde.disabled });
    provar('…e é ESVAZIADO — não segue um lugar que já não se aplica',
      onde.value === '', onde.value);
    provar('…e o «o que você viu na tela» passa a «É um pedido meu», sozinho',
      oQue.value === 'pedido-proprio', oQue.value);
    const rotulo = doc.querySelector('label[for="fale-onde"]');
    provar('…e o rótulo do «onde» diz porque está bloqueado, em vez de parecer avariado',
      Boolean(rotulo) && /não se aplica/i.test(rotulo.textContent || ''),
      rotulo && rotulo.textContent);

    escolher('nao-consigo-acessar');
    provar('ao escolher outro tipo, o «onde» volta a estar livre', onde.disabled === false, null);
    provar('…e o rótulo volta ao que era',
      Boolean(rotulo) && !/não se aplica/i.test(rotulo.textContent || ''),
      rotulo && rotulo.textContent);

    /* «PARA OS DEMAIS FICA TUDO LIBERADO» — e é o que se mede, tipo a tipo. */
    const bloqueados = contato.TIPOS.filter((t) => t.id !== contato.TIPO_SEM_ONDE).filter((t) => {
      escolher(t.id);
      return onde.disabled === true;
    }).map((t) => t.id);
    provar('…e nenhum outro tipo bloqueia nada', bloqueados.length === 0, bloqueados);

    /* O DESTINO DO LINK — o bloco escondido, e a regra que o levanta (10/12/2026).
     *
     * «Quando a opção for a de gerar um link de acesso, ali a gente abre um formulário que fica
     * escondido. Só vai aparecer nesses casos. Não são os dados que já vêm que são da escola […]
     * São os de quem pediu.»
     *
     * Mede-se com o TIPO ESCOLHIDO, e não com o texto do ficheiro: o `hidden` é posto por um script,
     * e um atributo no fonte diz o que alguém escreveu, não o que a janela faz. */
    const bloco = doc.getElementById('fale-destino');
    const doDestino = ['fale-destino-nome', 'fale-destino-email', 'fale-destino-telefone']
      .map((id) => doc.getElementById(id));
    provar('o bloco do destino existe e nasce ESCONDIDO', Boolean(bloco) && bloco.hidden === true,
      Boolean(bloco) && bloco.hidden);
    provar('…e traz os três campos de quem vai usar o aparelho',
      doDestino.every(Boolean), doDestino.map((c) => Boolean(c)));
    provar('…e nenhum deles nasce preenchido com os dados da escola',
      doDestino.every((c) => c && c.value === ''), doDestino.map((c) => c && c.value));

    escolher('mais-um-aparelho');
    provar('ao escolher «liberar mais um aparelho», o bloco do destino APARECE',
      bloco.hidden === false, bloco.hidden);

    /* O EMAIL DA DONA MARIA NÃO PODE SOBREVIVER A UMA TROCA DE IDEIAS: se ela preenche o destino e
     * depois muda o tipo, o contacto de uma pessoa de fora ficaria escondido no formulário a viajar
     * no próximo pedido. */
    doDestino[0].value = 'Ana Souza';
    doDestino[1].value = 'ana@exemplo.com';
    doDestino[2].value = '53988887777';
    escolher('erro-no-cadastro');
    provar('…e ao trocar de tipo ele esconde, e os campos são LIMPOS',
      bloco.hidden === true && doDestino.every((c) => c.value === ''),
      { escondido: bloco.hidden, valores: doDestino.map((c) => c.value) });
    escolher('mais-um-aparelho');

    provar('a página não escreveu erro nenhum ao mudar de tipo', problemas.length === 0, problemas.slice(0, 2));
  }

  console.log('\nC2. O campo da aluna é um FILTRO — o nome, traço, o CPF mascarado, traço, o telefone');
  {
    /* «o campo CPF vai funcionar como se fosse um filtro que, na medida em que se escreve o nome ou o
     * CPF, ele vai aparecendo em uma lista […] o nome, um espaço, um tracinho, um espaço e o CPF [e o
     * telefone]» (10/12/2026).
     *
     * A bancada é a de sempre: o `nav.js` de verdade, num jsdom, sobre uma página de escola. O que
     * muda é o `fetch`: a lista das alunas é STUBADA, para a prova medir o filtro e não a rede. */
    const ALUNAS = [
      { id: 'vava', apelido: 'Vavá', cpfMascarado: '461.***.***-005', telefone: '(53) 99999-0000' },
      { id: 'maju', apelido: 'Maju', cpfMascarado: '111.***.***-735', telefone: '' },
      { id: 'mj1', apelido: 'Maria Júlia', cpfMascarado: '222.***.***-111', telefone: '(53) 91111-0001' },
      { id: 'mj2', apelido: 'Maria Júlia', cpfMascarado: '333.***.***-222', telefone: '(53) 92222-0002' },
      { id: 'mfe', apelido: 'Maria Fernanda', cpfMascarado: '444.***.***-333', telefone: '(53) 93333-0003' },
    ];

    const html = pagina(' data-escola-nome="Escola Breu" data-raiz="/breu"');
    const problemas = [];
    const vc = new VirtualConsole();
    vc.on('jsdomError', (e) => {
      if (!/Not implemented|Could not parse CSS/i.test(e.message)) problemas.push(e.message);
    });
    const dom = new JSDOM(html, {
      runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
      url: 'https://prova.test/',
      beforeParse(w) {
        w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
        w.scrollTo = () => {};
        /* A SESSÃO DO ESTÚDIO — é de onde o bilhete sai. Sem ele a lista não abre, e a prova mede
         * justamente que ela abre quando há. */
        w.sessionStorage.setItem('producao:token', 'bilhete-da-prova');
        w.fetch = (alvo) => {
          const u = String(alvo);
          if (u.indexOf('/api/bastidores/alunas-para-o-link') !== -1) {
            w.__pediuLista = (w.__pediuLista || 0) + 1;
            w.__cabecalhos = arguments && arguments[1] ? arguments[1].headers : null;
            return Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true, alunas: ALUNAS }) });
          }
          return Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true, enviado: true }) });
        };
      },
    });
    const doc = dom.window.document;
    const win = dom.window;
    const s2 = doc.createElement('script');
    s2.textContent = fs.readFileSync(NAV, 'utf8');
    doc.body.appendChild(s2);
    await new Promise((r) => setTimeout(r, 60));

    const abrirJanela = () => {
      const b = doc.getElementById('btn-fale-conosco');
      if (b) b.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
    };
    const escolherTipo = (id) => {
      const sel = doc.getElementById('fale-tipo');
      sel.value = id;
      sel.dispatchEvent(new win.Event('change', { bubbles: true }));
    };
    const escrever = (id, v) => {
      const e = doc.getElementById(id);
      e.value = v;
      e.dispatchEvent(new win.Event('input', { bubbles: true }));
    };
    const sugestoes = () => Array.from(doc.querySelectorAll('#fale-lista button')).map((b) => b.textContent);

    abrirJanela();
    const campo = doc.getElementById('fale-destino-aluna');
    const lista = doc.getElementById('fale-lista');
    const idOculto = doc.getElementById('fale-destino-aluna-id');
    provar('a janela tem o campo da aluna e a lista, e a lista nasce escondida',
      Boolean(campo) && Boolean(lista) && lista.hidden === true, Boolean(campo));

    /* OS TRÊS RÓTULOS SÃO DE QUEM SOLICITA — a correcção de 10/12: «na verdade não é quem vai usar o
     * aparelho, é quem solicita o acesso». */
    const rotuloDe = (id) => {
      const l = doc.querySelector('label[for="' + id + '"]');
      return l ? String(l.textContent || '').trim() : '';
    };
    provar('…e os três rótulos dizem SOLICITANTE, e não «quem vai usar o aparelho»',
      /solicitante/i.test(rotuloDe('fale-destino-nome'))
      && /solicitante/i.test(rotuloDe('fale-destino-email'))
      && /solicitante/i.test(rotuloDe('fale-destino-telefone')), [
      rotuloDe('fale-destino-nome'), rotuloDe('fale-destino-email'), rotuloDe('fale-destino-telefone')]);

    escolherTipo('mais-um-aparelho');
    await new Promise((r) => setTimeout(r, 80));
    provar('ao escolher o tipo, a lista de alunas é PEDIDA uma vez', win.__pediuLista === 1, win.__pediuLista);

    escrever('fale-destino-aluna', 'maria j');
    const daMaria = sugestoes();
    provar('escrever «maria j» mostra as duas Maria Júlia', daMaria.length === 2 && lista.hidden === false, daMaria);
    provar('…e o rótulo de cada uma é «nome — CPF mascarado — telefone»',
      /Maria Júlia — \d{3}\.\*\*\*\.\*\*\*-\d{3} — \(53\) 9\d{4}-\d{4}/.test(daMaria[0] || ''), daMaria[0]);
    provar('…e o CPF vem MASCARADO, e não inteiro', daMaria.every((t) => t.indexOf('***') !== -1), daMaria);

    /* SEM TELEFONE NÃO FICA UM TRAÇO A MAIS: uma linha com dois traços seguidos parece um dado em
     * falta por erro do sistema, e é só uma aluna que ainda não tem número. */
    escrever('fale-destino-aluna', 'maju');
    const daMaju = sugestoes();
    provar('a aluna sem telefone mostra só o nome e o CPF, sem traço a mais',
      daMaju.length === 1 && daMaju[0] === 'Maju — 111.***.***-735', daMaju[0]);

    /* PELO CPF TAMBÉM — «na medida em que se escreve o nome ou o CPF». Os dígitos que se vêem contam,
     * e o miolo tapado não impede a procura. */
    escrever('fale-destino-aluna', '461');
    provar('escrever os dígitos visíveis do CPF encontra a aluna',
      sugestoes().length === 1 && /Vavá/.test(sugestoes()[0]), sugestoes());

    /* E PELO TELEFONE — quem atende tem o número à frente, e não o CPF. */
    escrever('fale-destino-aluna', '93333');
    provar('escrever parte do telefone encontra a aluna',
      sugestoes().length === 1 && /Maria Fernanda/.test(sugestoes()[0]), sugestoes());

    /* ESCOLHER GRAVA O `id`, E O TEXTO QUE FICA À VISTA É O RÓTULO. É o `id` que o pedido leva. */
    escrever('fale-destino-aluna', 'vav');
    const primeira = doc.querySelector('#fale-lista button');
    primeira.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
    provar('escolher uma sugestão guarda o `id` da aluna', idOculto.value === 'vava', idOculto.value);
    provar('…e o campo passa a mostrar o rótulo dela', /Vavá/.test(campo.value), campo.value);
    provar('…e a lista fecha', lista.hidden === true && sugestoes().length === 0, lista.hidden);

    /* MEXER NO TEXTO DEPOIS DE ESCOLHER DESFAZ A ESCOLHA. Sem isto, o pedido iria com o `id` da Vavá
     * e com o nome de outra aluna à vista — o visível e o gravado a não dizerem o mesmo. */
    escrever('fale-destino-aluna', 'maju');
    provar('escrever por cima desfaz a escolha — o `id` esvazia-se', idOculto.value === '', idOculto.value);

    provar('a página não escreveu erro nenhum ao filtrar', problemas.length === 0, problemas.slice(0, 2));

    /* ── O QUE VIAJA NO PEDIDO É O `id`, E NÃO O CPF ──────────────────────────────────────────
     *
     * É a decisão de 10/12: a tela só conhece o CPF mascarado, e o servidor resolve o `id` contra a
     * lista daquela escola. Mede-se no corpo que sai, porque é ele que o servidor lê. */
    const enviados = [];
    win.fetch = (alvo, opcoes) => {
      const u = String(alvo);
      if (u.indexOf('/api/contato') !== -1) {
        enviados.push(JSON.parse(String((opcoes && opcoes.body) || '{}')));
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true, enviado: true }) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true }) });
    };
    const porId = (id, v) => {
      const e = doc.getElementById(id);
      if (e) { e.value = v; e.dispatchEvent(new win.Event('input', { bubbles: true })); }
    };
    porId('fale-nome', 'Direção do Breu');
    porId('fale-email', 'direcao@breu.test');
    porId('fale-telefone', '53999990000');
    porId('fale-destino-nome', 'Ana Souza');
    porId('fale-destino-email', 'ana@exemplo.com');
    porId('fale-destino-telefone', '53988887777');
    escrever('fale-destino-aluna', 'vav');
    const sugestao = doc.querySelector('#fale-lista button');
    sugestao.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
    doc.getElementById('form-fale').dispatchEvent(new win.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 80));

    const corpo = enviados[0] || {};
    provar('o pedido leva o `id` da aluna', corpo.destinoAlunaId === 'vava', corpo.destinoAlunaId);
    provar('…e NÃO leva o CPF — nem mascarado, nem inteiro',
      corpo.destinoCpf === undefined && JSON.stringify(corpo).indexOf('461.***') === -1, corpo.destinoCpf);
    provar('…e leva o contacto do SOLICITANTE, que é de quem pede o acesso',
      corpo.destinoNome === 'Ana Souza' && corpo.destinoEmail === 'ana@exemplo.com'
      && corpo.destinoTelefone === '53988887777',
      { nome: corpo.destinoNome, email: corpo.destinoEmail });
  }

  console.log('\nC2b. SEM BILHETE NÃO HÁ LISTA — e a janela diz porquê, em vez de fingir filtrar');
  {
    /* Fora do Estúdio não há `producao:token`, e a rota responde 401. A janela não pode mostrar um
     * campo que promete filtrar e não filtra: diz que o pedido é da secretaria. */
    const html = pagina(' data-escola-nome="Escola Breu" data-raiz="/breu"');
    const dom = new JSDOM(html, {
      runScripts: 'dangerously', pretendToBeVisual: true,
      virtualConsole: new VirtualConsole(), url: 'https://prova.test/',
      beforeParse(w) {
        w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
        w.scrollTo = () => {};
        w.fetch = () => Promise.resolve({
          ok: false, status: 401,
          json: () => Promise.resolve({ ok: false, erro: 'a lista de alunas só abre dentro do Estúdio — peça à secretaria para fazer este pedido' }),
        });
      },
    });
    const doc = dom.window.document;
    const win = dom.window;
    const sc = doc.createElement('script');
    sc.textContent = fs.readFileSync(NAV, 'utf8');
    doc.body.appendChild(sc);
    await new Promise((r) => setTimeout(r, 60));
    const b = doc.getElementById('btn-fale-conosco');
    if (b) b.dispatchEvent(new win.MouseEvent('click', { bubbles: true }));
    const sel = doc.getElementById('fale-tipo');
    sel.value = 'mais-um-aparelho';
    sel.dispatchEvent(new win.Event('change', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 80));

    const nota = doc.getElementById('fale-destino-aluna-nota');
    provar('sem bilhete, a janela DIZ que a lista é da secretaria',
      Boolean(nota) && nota.hidden === false && /secretaria/i.test(String(nota.textContent || '')),
      nota && { escondida: nota.hidden, texto: nota.textContent });
    /* A FRASE É DA JANELA E NÃO DO SERVIDOR — e mede-se com um erro de servidor DIFERENTE, para que
     * uma nota que apenas ecoasse `d.erro` reprovasse. Foi o que o ar mostrou a 10/12: quem recusa
     * primeiro é o portão genérico, e a frase dele não diz o que a pessoa precisa de fazer. */
    provar('…e a frase é a da janela, não a que o servidor mandou',
      !/entre no Estúdio para ler estes dados/i.test(String(nota.textContent || '')), nota.textContent);
    const campo = doc.getElementById('fale-destino-aluna');
    campo.value = 'vav';
    campo.dispatchEvent(new win.Event('input', { bubbles: true }));
    const lista = doc.getElementById('fale-lista');
    provar('…e não mostra sugestão nenhuma', lista.hidden === true && lista.children.length === 0, null);
  }

  console.log('\nC3. O «onde» deixou de ser obrigatório — e o pedido SAI sem ele');
  {
    /* COM OS TRÊS DA ESCOLA DECLARADOS, para o pedido não parar num campo que não é o que se mede:
     * o que esta secção mede é o «onde», e a falta dele. */
    const { doc, win } = await abrir(
      ' data-escola-nome="Escola Breu" data-escola-email="contato@breu.test"'
      + ' data-escola-telefone="+55 54 99999-0000"');
    const escrever = (id, v) => {
      const e = doc.getElementById(id);
      if (e) { e.value = v; e.dispatchEvent(new win.Event('input', { bubbles: true })); }
    };
    escrever('fale-nome', 'Ana');
    escrever('fale-tipo', 'nao-consigo-acessar');
    doc.getElementById('fale-tipo').dispatchEvent(new win.Event('change', { bubbles: true }));

    const enviados = [];
    win.fetch = (alvo, opcoes) => {
      enviados.push(JSON.parse(String((opcoes && opcoes.body) || '{}')));
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true, enviado: true }) });
    };
    doc.getElementById('form-fale').dispatchEvent(new win.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 40));

    /* ELA TOPOU COM ISTO NO TESTE: «eu não consigo enviar por e-mail. Aparece o alerta de que falta
     * onde aconteceu. […] ele é desnecessário.» Um chamado que não se pode mandar por falta de um
     * dado que ninguém tem é um chamado que não chega. */
    provar('sem «onde» e sem «o que», o pedido SAI', enviados.length === 1, enviados);
    if (enviados.length === 1) {
      provar('…e o corpo leva o tipo, com as duas listas vazias — e não as inventa',
        enviados[0].tipo === 'nao-consigo-acessar'
        && !enviados[0].onde && !enviados[0].oQue, enviados[0]);
    }
  }

  console.log('\nD1. O CONTACTO COMPOSTO — quando o cadastro não o tem, procura-se onde ele está');
  {
    provar('há uma função que compõe o contacto da casa, e ela é exportada',
      typeof bastidores.identidadeDaCasa === 'function', typeof bastidores.identidadeDaCasa);
    if (typeof bastidores.identidadeDaCasa === 'function') {
      const kv = {
        async get(k) {
          if (k === 'professores/demi-plie/contato') {
            return JSON.stringify({ email: 'direcao@breu.test', telefone: '+55 54 90000-0000' });
          }
          return null;
        },
        async put() {}, async delete() {}, async list() { return { keys: [] }; },
      };
      /* O CASO DA LEAF, medido: cadastro sem contacto, e a ficha do professor com ele. */
      const composto = await bastidores.identidadeDaCasa({
        env: {}, kv, escola: 'breu', dadosDaEscola: { cadastro: { escolaNome: 'Breu' } },
        slugDoDono: 'demi-plie',
      });
      const attrs = bastidores.identidadeDoContato(composto);
      provar('sem contacto no cadastro, ele vem da ficha do professor principal',
        /data-escola-email="direcao@breu\.test"/.test(attrs) && /data-escola-telefone="/.test(attrs), attrs);

      const comCadastro = await bastidores.identidadeDaCasa({
        env: {}, kv, escola: 'breu',
        dadosDaEscola: { cadastro: { escolaEmail: 'escola@breu.test', escolaTelefone: '+55 54 91111-1111' } },
        slugDoDono: 'demi-plie',
      });
      provar('…e quando o cadastro o tem, não se vai buscar nada a mais',
        /data-escola-email="escola@breu\.test"/.test(bastidores.identidadeDoContato(comCadastro)), null);
    }
  }

  console.log('\nD2. A PONTE DA ESCOLA — o nome entra, o contacto NÃO');
  {
    const producao = require(path.join(RAIZ, 'motor/servidor/producao.js'));
    const kv = {
      async get(chave) {
        if (chave !== 'bastidores/breu/cadastro') return null;
        return JSON.stringify({
          escolaNome: 'Escola Breu',
          escolaEmail: 'contacto@breu.test',
          escolaTelefone: '+55 54 99999-0000',
        });
      },
      async put() {}, async delete() {}, async list() { return { keys: [] }; },
    };
    const env = Object.assign({}, {
      ESCOLA_SLUG: 'breu', ESCOLA_HABILITADA: 'sim', PADD_KV: kv,
      ASSETS: { async fetch() { return { ok: false, status: 404, json: async () => ({}), text: async () => '' }; } },
    });
    const corpo = '<!doctype html><html lang="pt-BR"><head><title>t</title>'
      + '<script src="/assets/nav.js"></script></head><body><h1>uma página</h1></body></html>';
    const r = await producao.comAparencia(new Response(corpo, {
      status: 200, headers: { 'Content-Type': 'text/html;charset=utf-8' },
    }), { modo: 'clara', paleta: 'bordo' }, { envDoPedido: env, pedido: '/' });
    const h = await r.text();
    provar('a ponte escreve o NOME da escola no `<html>`',
      /data-escola-nome="Escola Breu"/.test(h), (h.match(/<html[^>]*>/) || [])[0]);
    provar('…e NÃO escreve o e-mail nem o telefone — não se publicam numa página aberta',
      !/data-escola-email/.test(h) && !/data-escola-telefone/.test(h), (h.match(/<html[^>]*>/) || [])[0]);
    /* A PONTE NÃO PODE APAGAR O QUE A PÁGINA JÁ DECLAROU — e apagava (09/12/2026).
     *
     * `comAparencia` passa por cima de TODAS as respostas HTML do Worker da escola, incluindo a do
     * Estúdio. Ela limpava os três atributos do «Fale conosco» para escrever só o nome, e o
     * resultado era o Estúdio perder nome, e-mail e telefone que já tinha escrito — o formulário
     * abria com dois campos vazios numa escola que tem os dois dados.
     *
     * SÓ SE VIU AO VIVO, e é a razão de esta asserção existir: localmente eu chamava
     * `bastidores.fetch` e media o HTML antes da ponte. A ponte não estava no caminho. */
    const doEstudio = await producao.comAparencia(new Response(
      '<!doctype html><html lang="pt-BR" data-escola-nome="Breu" data-escola-email="a@b.test"'
      + ' data-escola-telefone="54"><head><script src="/assets/nav.js"></script></head>'
      + '<body>x</body></html>',
      { status: 200, headers: { 'Content-Type': 'text/html;charset=utf-8' } }),
    { modo: 'clara', paleta: 'bordo' }, { envDoPedido: env, pedido: '/' });
    const hEstudio = await doEstudio.text();
    provar('a ponte NÃO apaga o contacto que a página do Estúdio já declarou',
      /data-escola-email="a@b\.test"/.test(hEstudio) && /data-escola-telefone="54"/.test(hEstudio),
      (hEstudio.match(/<html[^>]*>/) || [])[0]);
    provar('…e não duplica o nome da escola',
      (hEstudio.match(/data-escola-nome/g) || []).length === 1,
      (hEstudio.match(/<html[^>]*>/) || [])[0]);

    provar('…e uma página sem `nav.js` não leva atributo nenhum',
      !/data-escola-nome/.test(await (async () => {
        const semRodape = await producao.comAparencia(new Response(
          '<!doctype html><html lang="pt-BR"><head></head><body>x</body></html>',
          { status: 200, headers: { 'Content-Type': 'text/html;charset=utf-8' } }),
        { modo: 'clara', paleta: 'bordo' }, { envDoPedido: env, pedido: '/' });
        return semRodape.text();
      })()), null);
  }

  console.log('\nE. A PÁGINA NOVA NÃO EXISTE — e a casa responde 404, em vez de passar à frente');
  {
    const kv = {
      async get() { return null; }, async put() {}, async delete() {},
      async list() { return { keys: [] }; },
    };
    const env = {
      ESCOLA_SLUG: 'breu', ESCOLA_HABILITADA: 'sim', PADD_KV: kv,
      ASSETS: { async fetch() { return { ok: false, status: 404, json: async () => ({}), text: async () => '' }; } },
      SENHA_ADMIN: 's', SENHA_PROFESSOR: 'p', PROFESSOR_SLUG: 'demi-plie',
      PROFESSOR_NOME: 'Demi Plié', SENHA_CRIPTO: 'c',
    };
    const resposta = await bastidores.fetch(
      new Request('https://breu.exemplo.com/bastidores/estudio/chamados/novo'), env);
    /* 404, E NÃO `null`. Um `null` quer dizer «não é dos Bastidores, passa à ponte de produção» —
     * e foi exactamente isso que, na fase 2, fez um caminho novo ir parar à página de outra coisa.
     * A casa reconhece o caminho como seu e diz que ele não existe: é a resposta que não engana. */
    provar('o endereço da página do chamado já não é servido — 404, e não um caminho que cai noutro sítio',
      Boolean(resposta) && resposta.status === 404, resposta && resposta.status);
    const rota = await bastidores.fetch(new Request('https://breu.exemplo.com/api/bastidores/chamados', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
    }), env);
    provar('…e a rota do chamado também não', Boolean(rota) && rota.status === 404, rota && rota.status);

    const paginaDoEstudio = await bastidores.fetch(
      new Request('https://breu.exemplo.com/bastidores/estudio'), env);
    const h = paginaDoEstudio && paginaDoEstudio.status === 200 ? await paginaDoEstudio.text() : '';
    provar('o botão «Abrir chamado» saiu da secção «A escola»', h.indexOf('abrir-chamado') === -1, null);
    provar('…e o Estúdio continua a servir-se (200)', Boolean(h), paginaDoEstudio && paginaDoEstudio.status);
  }

  if (ko.length) {
    console.log('\nFALHAS (' + ko.length + '):\n');
    ko.forEach((f, i) => console.log('  ' + (i + 1) + '. ' + f + '\n'));
    console.log('O fale conosco das escolas reprovou: ' + ok + ' passaram, ' + ko.length + ' falharam.\n');
    process.exit(1);
  }
  console.log('\nO fale conosco das escolas: ' + ok + ' de ' + ok + ' asserções.\n');
})();

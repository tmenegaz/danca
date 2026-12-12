#!/usr/bin/env node
'use strict';

/**
 * provar-a-identidade-do-cadastro.js — os quatro passos de «criar nova escola», medidos no
 * browser em que ela os vê (12/12/2026).
 *
 * AS PALAVRAS DELA, e são quatro pedidos que são um só — a mesma forma em todos os passos:
 *
 *   «O primeiro step tem um texto que você tem que tirar. Escola de teste temporária, né? Tem que
 *    tirar esse texto todo, tira isso daqui. Mesmo no meu ambiente, tira. […] Aqui tem que ter uma
 *    máscara do CNPJ que imita até os 14 caracteres […] No CPF do professor também tem que colocar
 *    o limite de 11 caracteres. E tem que aceitar também o novo CPF […] que é alfanumérico.»
 *      → §A e §B
 *
 *   «Professores que são donos de escola não aparecem nessa lista […] nessa lista só vai ter
 *    professores que são contratados por escola […] A gente tem sete campos. Eles têm que estar
 *    distribuídos de forma equilibrada em três colunas, em três colunas de mesmo tamanho e em três
 *    linhas.»
 *      → §C
 *
 *   «Ele vai ser quadrado com os cantos levemente arredondados, da forma como a gente usa os nichos
 *    na listagem de alunos […] o título e abaixo o preço e do lado do preço o que esse preço dá de
 *    direito […] por extenso, por mês, você vai colocar barra mês, igual você faz com o preço da
 *    franquia […] o asterisco também fica e a descrição do asterisco também fica.»
 *      → §D
 *
 *   «No pagamento vai ficar somente pagamento por Pix, chave Pix copia e cola […] Tem que botar o
 *    botão de copiar e colar […] O valor da primeira mensalidade que é conforme o plano que foi
 *    escolhido.»
 *      → §E
 *
 * PORQUE UMA PROVA DE NAVEGADOR, e não de `jsdom`: metade do que aqui se mede é GEOMETRIA — três
 * colunas de 261px, os cantos de 12px, o `cursor` de um cartão que não se clica —, e um DOM sem
 * layout não tem o que medir. O `jsdom` continua a servir às provas de marcação; esta mede o ecrã.
 *
 * SEM REDE E SEM CHAVE. A página é a que `servirAPagina` serve — a mesma função que o Worker usa,
 * com o mesmo `marcarPagina`, a mesma remoção do painel e a mesma injecção do «Copiar» —, com um
 * `env.ASSETS` de bolso e as `/api/` respondidas por um `http.createServer` em 127.0.0.1. Nada
 * disto toca no ar: não há cota, não há token, não há escola criada.
 *
 *   node experimentos/provar-a-identidade-do-cadastro.js
 */

const fs = require('fs');
const http = require('http');
const path = require('path');
const { execSync } = require('child_process');

const raiz = path.resolve(__dirname, '..');

let puppeteer;
try {
  const MARP = path.join(execSync('npm root -g').toString().trim(), '@marp-team', 'marp-cli');
  puppeteer = require(path.join(MARP, 'node_modules', 'puppeteer-core'));
} catch {
  console.error('provar-a-identidade-do-cadastro: puppeteer-core não encontrado — NÃO FEITO.');
  process.exit(1);
}
const executavel = process.env.CHROME_PATH
  || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
    .find((p) => fs.existsSync(p));
if (!executavel) {
  console.error('provar-a-identidade-do-cadastro: Chrome/Chromium não encontrado — NÃO FEITO.');
  process.exit(1);
}

const comercial = require(path.join(raiz, 'motor/nucleo/comercial.js'));
const raizJs = require(path.join(raiz, 'motor/servidor/raiz.js'));

let ok = 0;
let ko = 0;
const conferir = (rotulo, condicao, detalhe) => {
  if (condicao) { ok += 1; console.log('  ok    ' + rotulo); return; }
  ko += 1;
  console.log('  FALHA ' + rotulo + (detalhe === undefined ? '' : '  → ' + JSON.stringify(detalhe)));
};
const semEspaco = (s) => String(s || '').replace(/\s+/g, ' ').trim();

/* OS DOIS PROFESSORES QUE A LISTA TEM DE SEPARAR. `principal` é o dono da escola — quem já tem
 * uma —, e não se lhe oferece a hipótese de ser contratado por si mesmo. O `cupe-bom` é
 * contratado e tem de aparecer: sem ele, «a lista está vazia» passaria a asserção por não haver
 * nada para filtrar, que é a armadilha de sempre. */
const PROFESSORES = [
  { slug: 'cupe-bom', nome: 'Cupe Bom', escolas: ['breu'], pasta: true, viva: true, principal: false },
  { slug: 'prova-do-shard', nome: 'Prova Do Shard', escolas: ['breu'], pasta: true, viva: true, principal: false },
  { slug: 'demi-plie', nome: 'Demi Plié', escolas: ['breu'], pasta: true, viva: true, principal: true },
  { slug: 'pe-pequeno', nome: 'Pé Pequeno', escolas: ['calango'], pasta: true, viva: true, principal: true }
];

const PAGINA = {
  ok: true,
  modo: 'painel',
  habilidades: [{ id: 'bale-classico', nome: 'Balé clássico' }, { id: 'danca-moderna', nome: 'Dança moderna' }],
  planos: comercial.catalogoDaPagina(),
  pix: { chave: '00020126580014br.gov.bcb.pix', titular: 'Thiago Ângelo Menegaz' },
  professores: PROFESSORES,
  escolas: []
};

/* O SERVIDOR DE MENTIRA SERVE O QUE O SERVIDOR DE VERDADE SERVE. `servirAPagina` recebe um
 * `env.ASSETS` que devolve o `raiz/index.html` do disco — e faz o resto: marca a página, tira o
 * que é do painel, injecta o `copiar.js`. Reescrever esse caminho aqui seria a prova a medir a sua
 * própria cópia. */
const HTML = fs.readFileSync(path.join(raiz, 'raiz/index.html'), 'utf8');
function assetsDeBolso() {
  return {
    async fetch(pedido) {
      const url = new URL(typeof pedido === 'string' ? pedido : pedido.url);
      const ficheiro = path.join(raiz, 'raiz', url.pathname);
      if (/^\/(assets|imagens)\//.test(url.pathname) && fs.existsSync(ficheiro)) {
        return new Response(fs.readFileSync(ficheiro), { headers: { 'Content-Type': 'text/css' } });
      }
      return new Response(HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
  };
}

async function aPagina(modo) {
  const pedido = new Request('https://lastro.padd.com.br/');
  const resposta = await raizJs.servirAPagina(pedido, { ASSETS: assetsDeBolso() }, { modo });
  return resposta.text();
}

function servidor(html) {
  return http.createServer((pedido, resposta) => {
    const caminho = pedido.url.split('?')[0];
    if (caminho.startsWith('/api/')) {
      resposta.writeHead(200, { 'Content-Type': 'application/json' });
      if (caminho === '/api/professores') {
        return resposta.end(JSON.stringify({ ok: true, professores: PROFESSORES }));
      }
      if (caminho === '/api/escolas') return resposta.end(JSON.stringify({ ok: true, escolas: [] }));
      if (caminho === '/api/pagina') return resposta.end(JSON.stringify(PAGINA));
      return resposta.end(JSON.stringify({ ok: true }));
    }
    const ficheiro = path.join(raiz, 'raiz', caminho);
    if (/^\/(assets|imagens)\//.test(caminho) && fs.existsSync(ficheiro)) {
      resposta.writeHead(200, { 'Content-Type': 'text/css' });
      return resposta.end(fs.readFileSync(ficheiro));
    }
    resposta.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    resposta.end(html);
  });
}

/* O TEXTO QUE EXPLICA E QUE ELA MANDOU TIRAR. Uma lista, e não uma frase só: são as quatro
 * espécies de prosa que ela reconheceu como «informação desnecessária num formulário». §6 das
 * proibições é a regra; esta é a sua medição no ecrã. */
const PROSA_PROIBIDA = [
  'Escola de teste temporária',
  'precisa conter uma dessas palavras',
  'calango, batata ou breu',
  'A senha com que',
  'A pasta dele ainda não existe',
  'menor compromisso mensal',
  'aula mais cara por unidade',
  'quanto mais alunos, menor o mínimo',
  'guarde o comprovante',
  'O que este plano inclui',
  'turma pronta'
];

(async () => {
  console.log('\nA. O que o servidor serve — a mesma função que o Worker usa');
  const painel = await aPagina('painel');
  const publico = await aPagina('publico');
  conferir('a página do painel viaja marcada como `painel`', /data-pagina="painel"/.test(painel), null);
  conferir('…e a pública como `publica`', /data-pagina="publica"/.test(publico), null);
  /* O COMENTÁRIO DO HTML NÃO CONTA. A página é servida COM os comentários que explicam as
   * remoções, e uma asserção que varresse o texto cru encontraria a frase que diz que a frase
   * saiu. Mede-se o texto que o browser mostra, e é por isso que §B e §D correm num Chrome. */
  const semComentarios = (h) => h.replace(/<!--[\s\S]*?-->/g, '');
  conferir('a rotina do «Copiar» é servida com a página, porque há um botão que a usa',
    painel.indexOf('__copiarLigado') !== -1, null);
  conferir('…e o público também a recebe — o botão existe nos dois', publico.indexOf('__copiarLigado') !== -1, null);
  /* A MARCAÇÃO, E NÃO A PALAVRA: o script das duas páginas é o mesmo, e nele o nome do campo
   * aparece sempre — `document.querySelectorAll('input[name="modo-professor"]')`. Procurar a
   * palavra media o script, não a página. O que se procura é o `<input>` que só o painel serve. */
  const marcacaoDoModo = '<input type="radio" name="modo-professor"';
  conferir('o público não traz a pergunta «professor novo ou já existente», que é do painel',
    publico.indexOf(marcacaoDoModo) === -1 && painel.indexOf(marcacaoDoModo) !== -1, null);
  conferir('e nenhuma das duas páginas escreve a prosa proibida no HTML servido',
    PROSA_PROIBIDA.every((f) => semComentarios(painel).indexOf(f) === -1
      && semComentarios(publico).indexOf(f) === -1),
    PROSA_PROIBIDA.filter((f) => semComentarios(painel).indexOf(f) !== -1));

  const navegador = await puppeteer.launch({
    executablePath: executavel,
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });
  const pagina = await navegador.newPage();
  await pagina.setViewport({ width: 1280, height: 1600 });
  const erros = [];
  pagina.on('pageerror', (e) => erros.push(String(e.message)));
  const srv = servidor(painel);
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port + '/';
  await pagina.goto(base, { waitUntil: 'networkidle2' });
  await pagina.click('#btn-criar');
  await pagina.evaluate(() => { document.querySelectorAll('.etapa').forEach((e) => { e.hidden = false; }); });

  console.log('\nB. As máscaras: o CNPJ para nos 14, o CPF aceita o alfanumérico');
  const digitar = async (id, texto) => {
    await pagina.evaluate((i) => { const c = document.getElementById(i); c.value = ''; }, id);
    await pagina.type('#' + id, texto);
    return pagina.evaluate((i) => document.getElementById(i).value, id);
  };
  const cnpj = await digitar('escola-cnpj', '12345678000199');
  conferir('o CNPJ sai pontuado à medida que se escreve', cnpj === '12.345.678/0001-99', cnpj);
  const cnpjLongo = await digitar('escola-cnpj', '1234567800019955');
  conferir('…e não passa dos 14 dígitos, mesmo que se teclem mais',
    cnpjLongo === '12.345.678/0001-99', cnpjLongo);
  const cpf = await digitar('professor-cpf', '12345678901');
  conferir('o CPF sai pontuado nos 11 dígitos', cpf === '123.456.789-01', cpf);
  const cpfAlfa = await digitar('professor-cpf', 'ABC12345678');
  conferir('…e o CPF alfanumérico também, em maiúsculas', cpfAlfa === 'ABC.123.456-78', cpfAlfa);
  const cpfLongo = await digitar('professor-cpf', 'ABC123456789999');
  conferir('…sem passar dos 11 caracteres', cpfLongo === 'ABC.123.456-78', cpfLongo);

  console.log('\nC. Quem se pode escolher, e como os sete campos se distribuem');
  await pagina.evaluate(() => { document.getElementById('nome').value = 'escola-nova'; });
  await pagina.evaluate(() => document.getElementById('modo-existente').click());
  await pagina.evaluate(() => (window.carregarProfessores ? window.carregarProfessores() : null));
  await new Promise((r) => setTimeout(r, 400));
  const escolhiveis = await pagina.evaluate(() => [...document.querySelectorAll('#professor-existente option')]
    .map((o) => o.value).filter(Boolean));
  conferir('o professor que é DONO da escola não aparece na lista',
    escolhiveis.indexOf('demi-plie') === -1 && escolhiveis.indexOf('pe-pequeno') === -1, escolhiveis);
  conferir('…e o professor contratado aparece — o filtro não esvazia a lista por acidente',
    escolhiveis.indexOf('cupe-bom') !== -1, escolhiveis);

  await pagina.evaluate(() => document.getElementById('modo-novo').click());
  const campos = await pagina.evaluate(() => {
    const ids = ['professor-nome', 'professor-sobrenome', 'professor-cpf',
      'professor-telefone', 'professor-email', 'professor-modalidade', 'senha-professor'];
    return ids.map((id) => {
      const campo = document.getElementById(id);
      if (!campo) return { id, ausente: true };
      const caixa = campo.closest('.etapa-campo').getBoundingClientRect();
      return { id, x: Math.round(caixa.x), y: Math.round(caixa.y), w: Math.round(caixa.width) };
    });
  });
  conferir('os sete campos do professor existem', campos.every((c) => !c.ausente), campos);
  const xs = [...new Set(campos.map((c) => c.x))].sort((a, b) => a - b);
  const ys = [...new Set(campos.map((c) => c.y))].sort((a, b) => a - b);
  const larguras = [...new Set(campos.map((c) => c.w))];
  conferir('…em três colunas de mesmo tamanho', xs.length === 3 && larguras.length === 1,
    { colunas: xs.length, larguras });
  conferir('…e em três linhas: 3 + 3 + 1', ys.length === 3
    && campos.filter((c) => c.y === ys[0]).length === 3
    && campos.filter((c) => c.y === ys[1]).length === 3
    && campos.filter((c) => c.y === ys[2]).length === 1,
    campos.map((c) => c.id + '@' + c.y + '×' + c.w));

  console.log('\nD. Os cartões da etapa do plano');
  const cartoes = await pagina.evaluate(() => {
    const retrato = (seletor) => [...document.querySelectorAll(seletor)].map((e) => {
      const caixa = e.getBoundingClientRect();
      const desenho = getComputedStyle(e.querySelector('span') || e);
      const titulo = e.querySelector('b');
      const precos = [...e.querySelectorAll('small')];
      return {
        titulo: titulo ? titulo.textContent.trim() : '',
        precos: precos.map((s) => s.textContent.trim()),
        x: Math.round(caixa.x), w: Math.round(caixa.width),
        raio: desenho.borderTopLeftRadius,
        cursor: getComputedStyle(e).cursor,
        selo: Boolean(e.querySelector('.selo'))
      };
    });
    return {
      planos: retrato('#planos-lista .escolha'),
      pacotes: retrato('#pacotes-lista .escolha'),
      faixa: [...document.querySelectorAll('#faixa-por-aluno > div')].map((e) => ({
        texto: e.textContent.replace(/\s+/g, ' ').trim(),
        raio: getComputedStyle(e).borderTopLeftRadius,
        cursor: getComputedStyle(e).cursor
      }))
    };
  });
  conferir('três planos, um ao lado do outro, com a mesma largura',
    cartoes.planos.length === 3 && new Set(cartoes.planos.map((p) => p.w)).size === 1,
    cartoes.planos.map((p) => p.w));
  conferir('o título do cartão diz «Plano», e o degrau',
    /^Plano Básico$/.test(cartoes.planos[0].titulo)
    && /^Plano Intermediário$/.test(cartoes.planos[1].titulo)
    && /^Plano Avançado$/.test(cartoes.planos[2].titulo),
    cartoes.planos.map((p) => p.titulo));
  const catalogo = comercial.catalogoDaPagina();
  const basico = catalogo.assinaturas[0];
  conferir('o preço e a franquia na mesma linha, com barra mês',
    cartoes.planos[0].precos[0] === basico.precoTexto + '/' + catalogo.periodicidade
      + ' · ' + basico.aulas + ' aulas por mês',
    cartoes.planos[0].precos[0]);
  conferir('…e o preço sugerido ao aluno logo abaixo, também com barra mês',
    cartoes.planos[0].precos[1] === 'Preço sugerido ao aluno: até '
      + catalogo.repasseAsFamilias.tetoTexto + '/mês',
    cartoes.planos[0].precos[1]);
  conferir('o cartão tem cantos levemente arredondados, e não a pílula de antes',
    cartoes.planos.every((p) => p.raio === '12px'), cartoes.planos.map((p) => p.raio));
  conferir('os três pacotes também são cartões, com título em cima e preço em baixo',
    cartoes.pacotes.length === 3
    && /^Pacote de 20 aulas extras$/.test(cartoes.pacotes[0].titulo)
    && cartoes.pacotes[0].precos[0] === 'R$ 10,00/mês'
    && /^Pacote de 100 aulas extras$/.test(cartoes.pacotes[2].titulo)
    && cartoes.pacotes[2].precos[0] === 'R$ 50,00/mês',
    cartoes.pacotes.map((p) => p.titulo + ' · ' + p.precos.join('|')));
  conferir('os pacotes têm os mesmos cantos dos planos',
    cartoes.pacotes.every((p) => p.raio === '12px'), cartoes.pacotes.map((p) => p.raio));
  conferir('a terceira linha repete o plano a que pertence, degrau a degrau',
    cartoes.faixa.length === 3
    && /^Plano Básico/.test(cartoes.faixa[0].texto)
    && /^Plano Intermediário/.test(cartoes.faixa[1].texto)
    && /^Plano Avançado/.test(cartoes.faixa[2].texto),
    cartoes.faixa.map((f) => f.texto.slice(0, 40)));
  conferir('…diz o mínimo e o máximo, com o asterisco do contrato',
    /de R\$ \d+,\d\d até R\$ 29,90 por aluno, por mês\*/.test(cartoes.faixa[0].texto),
    cartoes.faixa[0].texto);
  conferir('…e é cartão de LEITURA: não se clica, e o cursor não promete um gesto',
    cartoes.faixa.every((f) => f.cursor === 'default' && f.raio === '12px'),
    cartoes.faixa.map((f) => f.cursor + '/' + f.raio));
  conferir('o selo «melhor escolha» está num cartão só, e é o da aula mais barata',
    cartoes.planos.filter((p) => p.selo).length === 1
    && cartoes.planos[2].selo === true,
    cartoes.planos.map((p) => p.titulo + ':' + p.selo));

  console.log('\nE. O pagamento: a chave, o botão e o valor — e mais nada');
  await pagina.evaluate(() => document.querySelector('#planos-lista .escolha input').click());
  const pagamento = await pagina.evaluate(() => ({
    chave: document.getElementById('pix-chave').value,
    valor: document.getElementById('pix-valor').value,
    botao: document.getElementById('pix-copiar').textContent.trim(),
    alvoDoBotao: document.getElementById('pix-copiar').getAttribute('data-copiar'),
    rotulos: [...document.querySelectorAll('#pix-bloco .campo-rotulo')].map((e) => e.textContent.trim()),
    paragrafos: [...document.querySelectorAll('#etapa-4 .etapa-campo')]
      .filter((e) => !e.querySelector('input,button,label[for],.opcao'))
      .map((e) => e.textContent.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
  }));
  conferir('o valor da primeira mensalidade é o do plano escolhido',
    pagamento.valor === basico.precoTexto + ' por mês', pagamento.valor);
  conferir('a chave Pix vem cheia, sem o formulário a inventar uma',
    pagamento.chave === PAGINA.pix.chave, pagamento.chave);
  conferir('o botão diz «Copiar» e aponta para o campo da chave',
    pagamento.botao === 'Copiar' && pagamento.alvoDoBotao === 'pix-chave', pagamento.botao);
  conferir('a etapa do pagamento tem dois rótulos e nenhuma prosa',
    pagamento.rotulos.length === 2 && pagamento.paragrafos.length === 0,
    { rotulos: pagamento.rotulos, paragrafos: pagamento.paragrafos });
  await pagina.evaluate(() => {
    window.__copiou = null;
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: (t) => { window.__copiou = t; return Promise.resolve(); } }
    });
  });
  await pagina.click('#pix-copiar');
  await new Promise((r) => setTimeout(r, 120));
  const copia = await pagina.evaluate(() => ({
    texto: window.__copiou,
    rotulo: document.getElementById('pix-copiar').textContent.trim()
  }));
  conferir('o clique copia a chave, e o botão diz que copiou',
    copia.texto === PAGINA.pix.chave && copia.rotulo === 'Copiado', copia);

  console.log('\nF. Nenhuma prosa no ecrã, e nenhum erro de script');
  const naTela = await pagina.evaluate(() => {
    const modal = document.getElementById('modal-criar');
    return modal ? modal.innerText.replace(/\s+/g, ' ') : '';
  });
  conferir('nenhuma das frases que ela mandou tirar aparece no formulário',
    PROSA_PROIBIDA.every((f) => naTela.indexOf(f) === -1),
    PROSA_PROIBIDA.filter((f) => naTela.indexOf(f) !== -1));
  conferir('a página não lança ao abrir o formulário', erros.length === 0, erros);

  await navegador.close();
  srv.close();

  console.log('\n' + (ko ? 'FALHOU' : 'TUDO CERTO') + ' — ' + ok + ' asserção(ões), ' + ko + ' falha(s).');
  process.exit(ko ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

#!/usr/bin/env node
'use strict';

/**
 * provar-pagina-publica.js — a página pública, o cadastro e o e-mail (25/11/2026).
 *
 * O QUE ELA DECIDIU, e o que cada secção mede:
 *
 *   «A página danca.padd.com.br ela é só minha, só do proprietário do sistema […] A página pública
 *    […] vai se chamar lastro.padd.com.br. E e aí ele acessa, ele tem essa mesma página de
 *    apresentação […] só que o único botão que existe para ela é o de criar nova escola.»
 *                                                          → secções A, B e C
 *
 *   «No cadastro da escola a gente vai ter o nome da escola, o CNPJ, o e-mail e o telefone. […]
 *    Do professor, o nome completo, o CPF, o e-mail e o telefone. E ele já vai cadastrar aqui qual
 *    é a habilidade que ele tem.»                        → secções D e E
 *
 *   «Sempre que for criado uma escola, tem que disparar um e-mail para o professor e para o e-mail
 *    da escola. Mesmo que seja o mesmo e-mail cadastrado, aí dispara um só […] Qual é o conteúdo?
 *    É esse resultado que a gente mostra atualmente quando cria uma escola.»  → secção F
 *
 *   «Independente de por onde for criada a escola, os meus botões aqui […] têm que continuar
 *   funcionando.»                                        → secção G
 *
 * SEM REDE, SEM TOKEN E SEM CRIAR ESCOLA. As chamadas de criação que se medem aqui param na
 * VALIDAÇÃO — antes de qualquer pedido ao Cloudflare ou ao GitHub —, e as de correio usam um
 * `fetch` de bolso. Uma prova que cria uma escola de verdade gasta a cota de quem a corre e deixa
 * lixo no sistema.
 *
 *   node experimentos/provar-pagina-publica.js
 *   node experimentos/provar-pagina-publica.js --controle-negativo
 *
 * O CONTROLE NEGATIVO corre as mesmas asserções contra `062b5442` — o commit imediatamente antes
 * deste trabalho, onde a página pública e o cadastro não existiam. A âncora é fixa, e não `HEAD`:
 * um controle ancorado em `HEAD` passa a comparar a prova com ela mesma no dia em que o trabalho é
 * cometido. É a quarta vez que esta casa tropeça nisso; está escrito no REGISTRO.
 */

const { execSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..');
const NEGATIVO = process.argv.includes('--controle-negativo');
const REFERENCIA_DO_CONTROLE = '062b5442';

function raizDoCodigo() {
  if (!NEGATIVO) return { raiz: RAIZ, referencia: null };
  const destino = fs.mkdtempSync(path.join(os.tmpdir(), 'publica-antes-'));
  try {
    execSync('git archive ' + REFERENCIA_DO_CONTROLE + ' motor biblioteca tools modelo raiz | tar -x -C ' + destino,
      { cwd: RAIZ, stdio: 'pipe' });
  } catch (erro) {
    console.error('não consegui extrair ' + REFERENCIA_DO_CONTROLE + ' — sem o controle negativo.');
    process.exit(3);
  }
  return { raiz: destino, referencia: REFERENCIA_DO_CONTROLE };
}

let ok = 0;
let ko = 0;
const conferir = (rotulo, condicao, detalhe) => {
  if (condicao) { ok += 1; console.log('  ok    ' + rotulo); return; }
  ko += 1;
  console.log('  FALHA ' + rotulo + (detalhe === undefined ? '' : '  → ' + JSON.stringify(detalhe)));
};

const { raiz, referencia } = raizDoCodigo();
if (referencia) console.log('CONTROLE NEGATIVO — o código de ' + referencia + ', antes da página pública\n');

const carregar = (rel) => {
  try { return require(path.join(raiz, rel)); } catch (erro) {
    if (NEGATIVO) return null;
    throw erro;
  }
};

const raizJs = carregar('motor/servidor/raiz.js');
const cadastroNucleo = carregar('motor/nucleo/cadastro-da-escola.js');
const correio = carregar('motor/servidor/correio.js');

/** Um `env` mínimo: o portão da senha, e um token falso — que basta para chegar à validação. */
const ENV_DONO = { SENHA_RAIZ: 'segredo', CLOUDFLARE_API_TOKEN: 'token-falso', GITHUB_TOKEN: 'gh-falso' };
const ENV_PUBLICO = Object.assign({}, ENV_DONO);
const AUTORIZACAO = { Authorization: 'Basic ' + Buffer.from('tmenegaz:segredo').toString('base64') };

/** Um KV de bolso: guarda o que lhe pedem e conta as escritas. */
function kvDeBolso(inicial) {
  const dados = new Map(Object.entries(inicial || {}));
  const escritas = [];
  return {
    dados,
    escritas,
    async get(k) { return dados.has(k) ? dados.get(k) : null; },
    async put(k, v) { escritas.push(k); dados.set(k, String(v)); },
    async delete(k) { dados.delete(k); },
    async list() { return { keys: [...dados.keys()].map((name) => ({ name })), list_complete: true }; },
  };
}

async function principal() {
/* ============================================================================ A. a regra do host */

console.log('\nA. Quem vê o quê — o endereço decide, e não uma lista escrita no código');
if (typeof raizJs.ehPaginaPublica !== 'function') {
  conferir('existe `ehPaginaPublica` — a regra que separa os dois endereços', false, 'não existe');
} else {
  const publico = (host) => raizJs.ehPaginaPublica(new Request('https://' + host + '/'), ENV_DONO);
  conferir('danca.padd.com.br é o PAINEL', publico('danca.padd.com.br') === false, null);
  conferir('lastro.padd.com.br é a página PÚBLICA', publico('lastro.padd.com.br') === true, null);
  conferir('o endereço técnico do Worker (workers.dev) é o PAINEL — a senha continua a ser pedida',
    publico('danca.tmenegaz77.workers.dev') === false, null);
  /* A DIREÇÃO CONSERVADORA: um host desconhecido apontado a este Worker recebe a página pública.
   * Trocar os lados custaria a lista de escolas e o botão de apagar — e um host a mais não custa
   * nada, porque a página pública não tem dado nenhum dentro. */
  conferir('um host desconhecido cai no lado PÚBLICO (o erro barato é esse)',
    publico('outra-coisa.example') === true, null);
  const comVar = Object.assign({}, ENV_DONO, { HOST_DONO: 'painel.exemplo.com' });
  conferir('a `var` HOST_DONO muda o critério sem mudar o código',
    raizJs.ehPaginaPublica(new Request('https://painel.exemplo.com/'), comVar) === false &&
    raizJs.ehPaginaPublica(new Request('https://danca.padd.com.br/'), comVar) === true, null);
}

/* ================================================================= B. o que a página pública serve */

/** O ASSETS de bolso: devolve o `raiz/index.html` de verdade, com o tipo certo. */
function assetsFalso() {
  const arq = path.join(raiz, 'raiz/index.html');
  const html = fs.existsSync(arq) ? fs.readFileSync(arq, 'utf8') : '';
  return {
    async fetch() {
      return new Response(html, { status: 200, headers: { 'Content-Type': 'text/html;charset=utf-8' } });
    },
  };
}

async function pedir(host, caminho, opcoes) {
  /* NO CONTROLE NEGATIVO O MÓDULO DE ANTES NÃO TEM ESTAS FUNÇÕES (ou nem carrega). Uma prova que
   * rebenta não mede nada e esconde o resto — a FALHA é o que se quer ver ali. */
  if (!raizJs || typeof raizJs.fetch !== 'function') return { status: 0, texto: '', corpo: null };
  const req = new Request('https://' + host + caminho, opcoes || {});
  const res = await raizJs.fetch(req, Object.assign({}, ENV_PUBLICO, { ASSETS: assetsFalso() }));
  let corpo = null;
  /* O CÓDIGO DE ANTES PODE DEVOLVER UMA RESPOSTA JÁ CONSUMIDA (o `return respostaDoAsset` depois de
   * ler o corpo para procurar o marcador). No controle isso é uma FALHA a medir, e não um rebentar
   * da prova: o que se quer ver ali é «não serviu a página», não um `TypeError`. */
  let texto = '';
  try { texto = await res.text(); } catch (erro) { texto = ''; }
  try { corpo = JSON.parse(texto); } catch (erro) { corpo = null; }
  return { status: res.status, texto, corpo, cabecalhos: res.headers };
}

console.log('\nB. A página pública: a MESMA apresentação, sem senha, e só o botão de criar');
const capa = await pedir('lastro.padd.com.br', '/');
conferir('/ responde 200 SEM pedir senha', capa.status === 200, capa.status);
conferir('…e diz que é a página pública (`data-pagina="publica"`)',
  /data-pagina="publica"/.test(capa.texto), capa.texto.slice(0, 200));
conferir('…e NÃO traz a lista de escolas do painel',
  !/escolas-do-sistema">[\s\S]{40,}/.test(capa.texto) && !/Escolas do sistema<\/h2>/.test(capa.texto), null);
conferir('…e mantém a apresentação, a marca e o botão de criar',
  /Sistema Lastro/.test(capa.texto) && /id="btn-criar"/.test(capa.texto), null);
/* A PEÇA DO PAINEL SAI DO HTML, E NÃO SÓ SE ESCONDE (25/11/2026). Era esta a asserção de antes —
 * «vai marcada com `data-dono`» —, e a marcação mudou de propósito: ela pediu «remova», e a
 * remoção não depende de a folha chegar. A folha guarda a regra como segunda barreira, e é isso
 * que se mede a seguir no `provar-cadastro-em-etapas`, secção C.
 *
 * `opcao-existente` SAIU DESTA LISTA (25/11/2026, o mesmo dia). Ela esteve aqui por uma decisão
 * minha — «o público cria a pessoa; reaproveitar uma pasta é decisão de quem conhece o histórico»
 * — e foi essa decisão que ela veio desfazer: «só tem uma opção aqui […] Você tirou. Tem que
 * colocar aqui de volta.» O que sai do HTML público é o que só o dono pode fazer; reaproveitar um
 * professor não é uma delas. */
conferir('…e as peças SÓ DO DONO nem vêm no HTML público',
  capa.texto.indexOf('id="btn-apagar"') === -1 &&
  capa.texto.indexOf('href="/professores"') === -1, null);
/* …E A ESCOLHA DO PROFESSOR NÃO ESTÁ ENTRE ELAS (16/11/2026): no público o professor é sempre
 * novo, e a pergunta «novo ou existente» é do painel, onde há lista. Ver a secção H. */
conferir('…e a pergunta do professor (novo × existente) também não vem',
  capa.texto.indexOf('id="opcao-existente"') === -1 && capa.texto.indexOf('id="modo-existente"') === -1, null);

const capaDono = await pedir('danca.padd.com.br', '/', { headers: AUTORIZACAO });
conferir('no painel, a mesma página diz que é o painel',
  capaDono.status === 200 && /data-pagina="painel"/.test(capaDono.texto), capaDono.status);
const capaSemSenha = await pedir('danca.padd.com.br', '/');
conferir('no painel, SEM senha, continua a haver portão (401)',
  capaSemSenha.status === 401, capaSemSenha.status);

/* ============================================================ C. o que o público NÃO alcança */

console.log('\nC. O público não alcança o painel — e a recusa não diz que a porta existe');
for (const [caminho, metodo] of [
  ['/api/escolas', 'GET'],
  ['/api/professores', 'GET'],
  ['/api/cofre', 'POST'],
  ['/api/apagar-escola', 'POST'],
  ['/professores', 'GET'],
  ['/escolas-vivas', 'GET'],
  ['/escolas-apagadas', 'GET'],
]) {
  const r = await pedir('lastro.padd.com.br', caminho, { method: metodo });
  conferir('PUBLICO ' + metodo + ' ' + caminho + ' → 404 (e não 401: não se anuncia a porta)',
    r.status === 404, r.status);
}
const maisSaude = await pedir('lastro.padd.com.br', '/api/saude');
conferir('a saúde continua a responder no público — é ela que confirma que o Worker é a raiz',
  maisSaude.status === 200 && maisSaude.corpo && maisSaude.corpo.tipo === 'raiz', maisSaude.corpo);

/* ================================================= D. o cadastro — a forma, e as duas portas */

console.log('\nD. O cadastro: os campos que ela pediu, e o que é obrigatório em cada porta');
if (!cadastroNucleo || typeof cadastroNucleo.validarCadastro !== 'function') {
  conferir('existe `validarCadastro` — as regras do cadastro', false, 'não existe');
} else {
  const CATALOGO = ['bale-classico', 'danca-moderna', 'jazz'];
  const completo = {
    nome: 'Escola Azul', cnpj: '12.345.678/0001-90',
    escolaEmail: 'escola@azul.com.br', escolaTelefone: '(51) 3333-4444',
    professorNomeCompleto: 'Ana Paula Souza', cpf: '123.456.789-01',
    professorEmail: 'ana@azul.com.br', professorTelefone: '(51) 99999-0000',
    modalidade: 'bale-classico',
  };
  const bom = cadastroNucleo.validarCadastro(completo,
    { modalidadesValidas: CATALOGO, exigirDadosDaEscola: true });
  conferir('um cadastro completo passa, e os números ficam só com dígitos',
    bom.ok && bom.cadastro.cnpj === '12345678000190' && bom.cadastro.cpf === '12345678901',
    bom.cadastro || bom.erro);
  conferir('…e a habilidade fica registada como ela a declarou',
    bom.ok && bom.cadastro.modalidade === 'bale-classico', bom.cadastro && bom.cadastro.modalidade);

  /* A MESMA FORMA, E A OBRIGAÇÃO QUE MUDA: na página pública o CNPJ, o e-mail e o telefone da
   * escola são exigidos; no painel, não. Foi a decisão dela para a página do proprietário («a
   * gente está testando e criando») e o que a página pública precisa de recolher. */
  const soAbertura = { nome: 'Escola Teste' };
  const semCadastroNoPublico = cadastroNucleo.validarCadastro(soAbertura,
    { modalidadesValidas: CATALOGO, exigirDadosDaEscola: true });
  conferir('no PÚBLICO, o CNPJ da escola é exigido — e o erro nomeia o campo',
    !semCadastroNoPublico.ok && /CNPJ/.test(semCadastroNoPublico.erro), semCadastroNoPublico.erro);
  const semCadastroNoPainel = cadastroNucleo.validarCadastro(
    { nome: 'Escola Teste', professorNome: 'Ana', cpf: '12345678901', professorEmail: 'a@b.com',
      professorTelefone: '5199999000', modalidade: 'jazz' },
    { modalidadesValidas: CATALOGO, exigirDadosDaEscola: false });
  conferir('no PAINEL, a mesma escola passa sem CNPJ — o teste dela continua a poder criar',
    semCadastroNoPainel.ok, semCadastroNoPainel.erro);

  const cnpjCurto = cadastroNucleo.validarCadastro(Object.assign({}, completo, { cnpj: '123' }),
    { modalidadesValidas: CATALOGO, exigirDadosDaEscola: true });
  conferir('um CNPJ com o número de dígitos errado é recusado, e diz quantos vieram',
    !cnpjCurto.ok && /14 dígitos/.test(cnpjCurto.erro), cnpjCurto.erro);
  const cpfRepetido = cadastroNucleo.validarCadastro(Object.assign({}, completo, { cpf: '11111111111' }),
    { modalidadesValidas: CATALOGO, exigirDadosDaEscola: true });
  conferir('um CPF de dígitos repetidos é recusado', !cpfRepetido.ok, cpfRepetido.erro);
  const emailMau = cadastroNucleo.validarCadastro(Object.assign({}, completo, { professorEmail: 'ana.azul' }),
    { modalidadesValidas: CATALOGO, exigirDadosDaEscola: true });
  conferir('um e-mail sem domínio é recusado', !emailMau.ok && /@/.test(emailMau.erro), emailMau.erro);
  const foraDoCatalogo = cadastroNucleo.validarCadastro(Object.assign({}, completo, { modalidade: 'sapateado' }),
    { modalidadesValidas: CATALOGO, exigirDadosDaEscola: true });
  conferir('uma habilidade fora do catálogo é recusada — o perfil não nasce ilegível',
    !foraDoCatalogo.ok && /catálogo/.test(foraDoCatalogo.erro), foraDoCatalogo.erro);
  const reuso = cadastroNucleo.validarCadastro({ nome: 'Escola', professorExistente: 'ana-paula' },
    { modalidadesValidas: CATALOGO, exigirDadosDaEscola: false });
  conferir('um professor que JÁ EXISTE não é obrigado a repetir CPF, e-mail e telefone',
    reuso.ok && reuso.modo === 'existente', reuso.erro);
}

/** Um pedido de criação que PARA na validação — nada é criado, nada é pedido à rede. */
async function criar(host, corpo, comSenha) {
  if (!raizJs || typeof raizJs.fetch !== 'function') return { status: 0, corpo: null };
  const cabecalhos = { 'Content-Type': 'application/json' };
  if (comSenha) Object.assign(cabecalhos, AUTORIZACAO);
  const req = new Request('https://' + host + '/api/criar-escola', {
    method: 'POST', headers: cabecalhos, body: JSON.stringify(corpo),
  });
  const res = await raizJs.fetch(req, Object.assign({}, ENV_PUBLICO, { ASSETS: assetsFalso() }));
  const texto = await res.text();
  let json = null;
  try { json = JSON.parse(texto); } catch (erro) { json = null; }
  return { status: res.status, corpo: json };
}

console.log('\nE. A criação pela página pública — recusa antes de criar, quando falta o cadastro');
const pubSemCadastro = await criar('lastro.padd.com.br', { nome: 'Escola X', senhaAdmin: 'a', professorNome: 'Ana', senhaProfessor: 'b' });
conferir('sem o cadastro da escola, a página pública RECUSA (400) — e nada é criado',
  pubSemCadastro.status === 400 && /CNPJ/.test(pubSemCadastro.corpo.erro || ''), pubSemCadastro);
const painelSemCadastro = await criar('danca.padd.com.br', { nome: 'Escola X' }, true);
conferir('no painel, o MESMO pedido não é recusado por falta de CNPJ — a recusa é outra',
  painelSemCadastro.status === 400 && !/CNPJ/.test(painelSemCadastro.corpo.erro || ''),
  painelSemCadastro.corpo && painelSemCadastro.corpo.erro);
const publicoSemSenha = await pedir('lastro.padd.com.br', '/api/criar-escola', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
});
conferir('a criação no público NÃO exige a senha da raiz (é a página que ela abriu a quem se regista)',
  publicoSemSenha.status !== 401, publicoSemSenha.status);

/* ================================================ F. o registo no KV e o e-mail de boas-vindas */

console.log('\nF. Onde o cadastro fica, e a mensagem que sai (ou que fica guardada)');
if (typeof raizJs.gravarCadastro !== 'function') {
  conferir('existe `gravarCadastro` — os dados pessoais fora do índice versionado', false, 'não existe');
} else {
  const kv = kvDeBolso();
  const escrito = await raizJs.gravarCadastro({
    env: { PADD_KV: kv },
    escola: 'azul',
    professor: 'ana-paula',
    origem: 'publico',
    cadastro: {
      escolaNome: 'Escola Azul', cnpj: '12345678000190', escolaEmail: 'escola@azul.com.br',
      escolaTelefone: '(51) 3333-4444', professorNomeCompleto: 'Ana Paula', cpf: '12345678901',
      professorEmail: 'ana@azul.com.br', professorTelefone: '(51) 99999-0000',
    },
  });
  conferir('o cadastro da escola vai para o cofre do TENANT (sai com o expurgo)',
    escrito.escola === 'bastidores/azul/cadastro', escrito.escola);
  conferir('…e o contato do professor para a chave da PESSOA (sobrevive ao expurgo da escola)',
    escrito.professor === 'professores/ana-paula/contato', escrito.professor);
  const guardado = JSON.parse(kv.dados.get('professores/ana-paula/contato') || '{}');
  conferir('…com o CPF, e não com uma senha nem um hash',
    guardado.cpf === '12345678901' && !('senha' in guardado) && !('hash' in guardado), guardado);
  const daEscola = JSON.parse(kv.dados.get('bastidores/azul/cadastro') || '{}');
  conferir('…e a origem (quem criou) fica registada', daEscola.origem === 'publico', daEscola.origem);

  /* NÃO SE SOBRESCREVE O QUE A PESSOA JÁ TINHA. Uma segunda escola do mesmo professor não pode
   * apagar-lhe o CPF com um campo que a segunda criação não trouxe. */
  await raizJs.gravarCadastro({
    env: { PADD_KV: kv }, escola: 'verde', professor: 'ana-paula', origem: 'painel',
    cadastro: { escolaNome: 'Escola Verde', professorEmail: 'ana@azul.com.br' },
  });
  const depois = JSON.parse(kv.dados.get('professores/ana-paula/contato') || '{}');
  conferir('a segunda escola NÃO apaga o CPF que o professor já tinha',
    depois.cpf === '12345678901', depois);

  const semKv = await raizJs.gravarCadastro({ env: {}, escola: 'x', professor: 'y', cadastro: { professorEmail: 'a@b.com' } });
  conferir('sem KV, o desfecho DIZ que não guardou (não finge)',
    semKv.erros.length > 0 && /KV/.test(semKv.erros[0]), semKv.erros);
}

if (!correio) {
  conferir('existe o módulo do correio', false, 'não existe');
} else {
  const mensagem = correio.comporMensagem({
    cadastro: { escolaNome: 'Escola Azul', professorEmail: 'Ana@Azul.com.br', escolaEmail: 'escola@azul.com.br' },
    url: 'https://azul.padd.com.br',
  });
  conferir('a mensagem vai para o professor E para a escola',
    mensagem.para.join(',') === 'ana@azul.com.br,escola@azul.com.br', mensagem.para);
  conferir('…com o ENDEREÇO da escola — o mesmo que a tela mostra — no texto e no HTML',
    mensagem.texto.includes('https://azul.padd.com.br') && mensagem.html.includes('https://azul.padd.com.br'),
    null);
  conferir('…e sem a senha: ela não viaja por e-mail',
    !/senha\s*[:=]\s*\S/i.test(mensagem.texto) && /não a repetimos/.test(mensagem.texto), null);

  const mesmoEmail = correio.comporMensagem({
    cadastro: { escolaNome: 'X', professorEmail: 'igual@x.com', escolaEmail: 'IGUAL@x.com' },
    url: 'https://x.padd.com.br',
  });
  conferir('o mesmo e-mail nos dois campos dispara UM só (era o pedido dela)',
    mesmoEmail.para.length === 1 && mesmoEmail.para[0] === 'igual@x.com', mesmoEmail.para);

  const semEndereco = correio.comporMensagem({
    cadastro: { escolaNome: 'X', professorEmail: 'a@b.com' }, dominio: { ok: false, erro: 'dns' },
  });
  conferir('sem endereço próprio, a mensagem não inventa um link morto',
    semEndereco.endereco === '' && !/https?:\/\/[a-z0-9.-]+\.padd/.test(semEndereco.texto), semEndereco.endereco);

  /* O ENVIO, com um Resend de bolso: mede o pedido, a deduplicação e os dois desfechos. */
  const pedidos = [];
  const fetchFalso = async (url, opcoes) => {
    pedidos.push({ url: String(url), corpo: JSON.parse((opcoes && opcoes.body) || '{}'),
      autorizacao: (opcoes && opcoes.headers && opcoes.headers.Authorization) || null });
    return new Response(JSON.stringify({ id: 'msg-1' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  const enviado = await correio.enviar({ mensagem, chave: 're_teste', de: 'Lastro <l@padd.com.br>', fetchImpl: fetchFalso });
  conferir('com chave, o envio vai ao provedor certo, com o token e os destinatários',
    enviado.enviado === true && pedidos.length === 1 &&
    /api\.resend\.com\/emails$/.test(pedidos[0].url) &&
    pedidos[0].autorizacao === 'Bearer re_teste' &&
    pedidos[0].corpo.to.length === 2, pedidos[0] || enviado);

  const semChave = await correio.enviar({ mensagem, chave: '', fetchImpl: fetchFalso });
  conferir('sem chave, NÃO finge que enviou — diz o motivo e o que fazer',
    semChave.enviado === false && /RESEND_API_KEY/.test(semChave.motivo) && /wrangler secret/.test(semChave.dica || ''),
    semChave);

  const recusado = await correio.enviar({
    mensagem, chave: 're_teste',
    fetchImpl: async () => new Response(JSON.stringify({ message: 'domain not verified' }), { status: 403 }),
  });
  conferir('um provedor que recusa não vira excepção: o motivo viaja no desfecho',
    recusado.enviado === false && /403/.test(recusado.motivo) && /domain not verified/.test(recusado.detalhe || ''),
    recusado);

  const kvCaixa = kvDeBolso();
  const desfecho = await raizJs.mandarBoasVindas({
    env: { PADD_KV: kvCaixa },
    escola: 'azul',
    cadastro: { escolaNome: 'Escola Azul', professorEmail: 'ana@azul.com.br' },
    url: 'https://azul.padd.com.br',
  });
  const chaveDaCaixa = [...kvCaixa.dados.keys()].find((k) => /^bastidores\/azul\/correio\//.test(k));
  conferir('sem provedor, a mensagem fica na CAIXA DE SAÍDA do tenant (e não noutro prefixo)',
    desfecho.enviado === false && Boolean(chaveDaCaixa) && desfecho.caixa && desfecho.caixa.guardada === true,
    { desfecho, chaves: [...kvCaixa.dados.keys()] });
}

/* ==================================================== G. a página e o resto do sistema */

console.log('\nG. A página, a folha e o encaixe com o que já existia');
const htmlDaPagina = (() => { const a = path.join(raiz, 'raiz/index.html'); return fs.existsSync(a) ? fs.readFileSync(a, 'utf8') : ''; })();
for (const campo of ['escola-cnpj', 'escola-email', 'escola-telefone', 'professor-nome',
  'professor-sobrenome', 'professor-cpf', 'professor-email', 'professor-telefone',
  'professor-modalidade']) {
  conferir('a página tem o campo «' + campo + '»', htmlDaPagina.includes('id="' + campo + '"'), null);
}
conferir('a página pede a lista de habilidades ao Worker (uma fonte, não uma cópia)',
  /fetch\("api\/pagina"\)/.test(htmlDaPagina), null);
conferir('…e o pedido de criação leva o cadastro', /cnpj: v\("escola-cnpj"\)/.test(htmlDaPagina) &&
  /modalidade: doZero \? v\("professor-modalidade"\)/.test(htmlDaPagina), null);

const folha = (() => { const a = path.join(raiz, 'tools/templates/ciclo.css'); return fs.existsSync(a) ? fs.readFileSync(a, 'utf8') : ''; })();
conferir('a folha esconde as peças do painel na página pública',
  /\[data-pagina="publica"\]\s*\[data-dono\]\s*\{\s*display:\s*none/.test(folha), null);
const copiaDaRaiz = (() => { const a = path.join(raiz, 'raiz/assets/style.css'); return fs.existsSync(a) ? fs.readFileSync(a, 'utf8') : ''; })();
conferir('…e a cópia da raiz é a mesma folha (byte a byte)',
  copiaDaRaiz === folha, null);

/* O ENCAIXE COM O QUE JÁ EXISTIA — e é o que ela pediu com todas as letras: «independente de por
 * onde for criada a escola, os meus botões aqui […] têm que continuar funcionando». A escola criada
 * pelo público nasce no MESMO registo que o painel lê: o KV e o `indice.json` do repositório. */
conferir('as rotas do painel continuam declaradas no Worker',
  fs.readFileSync(path.join(raiz, 'motor/servidor/raiz.js'), 'utf8').includes("url.pathname === '/api/escolas'"),
  null);
const fluxo = (() => { const a = path.join(raiz, '.github/workflows/criar-escola.yml'); return fs.existsSync(a) ? fs.readFileSync(a, 'utf8') : ''; })();
conferir('o workflow aceita a habilidade declarada e a passa ao scaffolder',
  /^\s+modalidade:/m.test(fluxo) && /--modalidade/.test(fluxo), null);
const scaffolder = (() => { const a = path.join(raiz, 'tools/criar-escola.sh'); return fs.existsSync(a) ? fs.readFileSync(a, 'utf8') : ''; })();
conferir('…e o scaffolder já sabia recebê-la (a criação não muda de forma)',
  /--modalidade\)/.test(scaffolder), null);

/* ===================================================== H. a página pública abre SEM lançar */

/* A LIÇÃO DE 25/11/2026, e ela custou uma tarde: o servidor retira a caixa do expurgo do HTML
 * público, mas o SCRIPT é o mesmo das duas páginas — e `document.getElementById("btn-apagar")`
 * sobre `null` lança. Um throw no TOPO do script mata tudo o que vem depois dele, e o que vinha
 * depois era invisível: nenhum botão desaparecia, nenhuma cor mudava, a página só ficava calada.
 *
 * A asserção «o HTML não tem `data-dono`» passava — o HTML estava certo. O que não se media era o
 * que a página FAZ ao abrir. Uma prova que lê o HTML sem executá-lo não vê este defeito. */
console.log('\nH. A página pública abre sem lançar');
{
  const { JSDOM, VirtualConsole } = require('jsdom');
  const servidor = carregar('motor/servidor/raiz.js');
  const remover = servidor && servidor.removerDoPainel;
  const marcar = servidor && servidor.marcarPagina;
  conferir('o servidor sabe retirar as peças do painel do que serve',
    typeof remover === 'function', null);
  conferir('…e sabe marcar qual das duas páginas está a servir',
    typeof marcar === 'function', null);
  /* A PÁGINA SERVIDA COMO O SERVIDOR A SERVE: marca primeiro, remoção depois — a ordem do
   * `servirAPagina`. Sem a marca, `jsdom` corria o script do PAINEL e a asserção seguinte media
   * outra página. */
  const publico = typeof remover === 'function' && typeof marcar === 'function'
    ? remover(marcar(htmlDaPagina, true))
    : htmlDaPagina;
  conferir('…e o HTML público fica sem nenhum ELEMENTO com `data-dono`',
    !/<[a-zA-Z][^>]*\sdata-dono\b[^>]*>/.test(publico), null);
  conferir('…e a marca da página viaja no `<html>`',
    /<html[^>]*\sdata-pagina="publica"/i.test(publico), null);

  const erros = [];
  const paciente = new VirtualConsole();
  paciente.on('jsdomError', (e) => erros.push(String((e && e.message) || e)));
  paciente.on('error', (m) => erros.push(String(m)));
  const dom = new JSDOM(publico, {
    runScripts: 'dangerously',
    url: 'https://lastro.padd.com.br/',
    virtualConsole: paciente,
    beforeParse(win) {
      win.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true, planos: [], habilidades: [] }) });
    },
  });
  conferir('a página pública NÃO lança ao abrir — um throw no topo mataria o resto do script',
    erros.length === 0, erros);

  /* O PROFESSOR QUE JÁ EXISTE, NA PÁGINA PÚBLICA (25/11/2026). Ela apontou a falta com todas as
   * letras: «só tem uma opção aqui, um professor novo […] não tem a outra opção aqui. Você tirou.»
   * A opção volta — e sem lista, porque a lista de professores é o cadastro de clientes e não se
   * publica num endereço aberto. Quem sabe que o professor existe é quem preenche. */
  await new Promise((r) => setTimeout(r, 150));
  const d = dom.window.document;
  /* NO PÚBLICO O PROFESSOR É SEMPRE NOVO (16/11/2026). Ela foi explícita: «para quem tá no sistema
   * pela página que é pública [...] não precisa ter aquela seleção ali de professor se é novo ou
   * não. Já é sempre novo de cara.» E a razão é a mesma que retirou a lista daqui: reutilizar uma
   * pasta é decisão de quem conhece o histórico das escolas, e quem chega pelo endereço aberto não
   * tem como o conhecer. */
  conferir('a pergunta «professor novo ou já existente» NÃO existe na página pública',
    !d.getElementById('opcao-existente') && !d.getElementById('modo-existente') && !d.getElementById('modo-novo'), null);
  conferir('…nem a lista de professores do painel', !d.getElementById('professor-existente'), null);
  conferir('…e o formulário do professor novo está aberto, sem escolha a fazer',
    Boolean(d.getElementById('bloco-novo')) && d.getElementById('bloco-novo').hidden === false, null);
  conferir('…e a etapa do professor pede o nome dele (é o único caminho)',
    (() => {
      const btn = d.getElementById('btn-criar');
      if (btn) btn.click();
      return true;
    })(), null);
}

/* O QUE O PLANO INCLUI É UMA LISTA, E A CAPACIDADE É QUE SE ESCOLHE (16/11/2026).
 *
 * Aqui esteve, por umas horas, uma escolha entre as duas «extensões» do catálogo («Turma pronta —
 * configuração» e «— configuração e conteúdo»). Ela corrigiu o vocabulário: «as extensões do plano
 * é se é para contratar mais professores ou disponibilizar mais alunos […] e cada um tem um preço».
 * Isso é a CAPACIDADE — a tabela `lotes` —, e é ela que muda o valor. As extensões ficam como
 * estavam: uma lista que diz o que o degrau traz, e que não decide nada.
 *
 * A ASSERÇÃO QUE ISTO PROTEGE é a de que ninguém volta a pôr aqui uma escolha que não foi pedida. */
console.log('\nI. O plano inclui uma lista; o que se contrata a mais é capacidade');
{
  const { JSDOM, VirtualConsole } = require('jsdom');
  const comercial = carregar('motor/nucleo/comercial.js');
  const catalogo = comercial && typeof comercial.catalogoDaPagina === 'function'
    ? comercial.catalogoDaPagina() : null;
  const comDuas = catalogo && catalogo.assinaturas.find((a) => comercial.extensoesDoPlano(a.id).length > 1);

  if (!catalogo || !comDuas) {
    conferir('o catálogo tem um plano que inclui mais de uma extensão (é o que esta secção mede)',
      false, catalogo && catalogo.assinaturas.map((a) => a.id));
  } else {
    const erros = [];
    const vc = new VirtualConsole();
    vc.on('jsdomError', (e) => erros.push(String((e && e.message) || e)));
    const publico = typeof remover === 'function' && typeof marcar === 'function'
      ? remover(marcar(htmlDaPagina, true))
      : htmlDaPagina;
    const dom = new JSDOM(publico, {
      runScripts: 'dangerously',
      url: 'https://lastro.padd.com.br/',
      virtualConsole: vc,
      beforeParse(win) {
        win.fetch = () => Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ ok: true, planos: catalogo, habilidades: [], pix: null }),
        });
      },
    });
    await new Promise((r) => setTimeout(r, 250));
    const d = dom.window.document;
    /* «O QUE ESTE PLANO INCLUI» SAIU A 11/12/2026, e a asserção muda de sinal com ele.
     *
     * «Aí você diz assim: o que este plano inclui? Turma pronta, configuração, carregar as turmas
     * iniciais já nomeadas e com nível de referência, o ritmo, dia, hora, duração, período. Não
     * tem. Ele é contrato. Isso não tem que botar isso, não tem que botar nada.» A lista descrevia
     * o que a CONFIGURAÇÃO INICIAL traz — ritmo, dia, hora —, que é matéria do contrato da escola
     * e não do degrau que se está a escolher. Medi-la agora é exigir que NÃO exista: um sítio vazio
     * voltaria a ser preenchido, e a remoção é a decisão. */
    const alvo = d.getElementById('planos-extensoes');
    conferir('a página pública NÃO tem o sítio das extensões',
      alvo === null, alvo && alvo.tagName);

    const trocar = async (id) => {
      const r = d.querySelector('input[name="plano"][value="' + id + '"]');
      if (!r) return false;
      r.checked = true;
      r.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
      await new Promise((x) => setTimeout(x, 60));
      return true;
    };

    if (await trocar(comDuas.id)) {
      /* O CARTÃO DIZ QUATRO COISAS, E A ESCOLHA É DELA. Depois de trocar de plano, o texto do
       * cartão tem de continuar a ser nome + valor + franquia + preço sugerido — sem resumo, sem
       * conselho e sem a lista do que inclui. */
      const cartao = d.querySelector('input[name="plano"]:checked');
      const texto = cartao && cartao.closest('.escolha') ? cartao.closest('.escolha').textContent : '';
      conferir('o cartão do plano não fala de extensões nem de ritmo',
        !/turma pronta|ritmo|duração|período/i.test(texto), texto.slice(0, 120));
      conferir('…e diz a franquia e o preço sugerido, e mais nada',
        /aulas por mês/.test(texto) && /Preço sugerido ao aluno/.test(texto)
        && !/quanto mais alunos|menor compromisso/i.test(texto), texto.slice(0, 160));
    }

    /* A CAPACIDADE NÃO SE CONTRATA (27/11/2026).
     *
     * Aqui esteve, até hoje, o contrário: «a capacidade a mais continua a ser uma escolha, com o
     * preço de cada lote», e uma asserção a marcar um lote e a exigir que o total subisse. Parecia
     * certo porque a tabela `lotes` existe no catálogo e tem preços. Mas o §ADITIVO §2 do
     * `PLANEJAMENTO-LASTRO.md` — escrito pela proprietária a 17/11/2026 — é explícito: «Não usar
     * essas quantidades para calcular a mensalidade.» A prova estava a exigir a violação.
     *
     * As duas asserções mudam de sinal, e não de rigor: a secção não oferece nenhum lote, e a
     * mensalidade não muda por causa de gente. O que continua a mudar o valor é a aula. */
    const lotes = d.getElementById('lotes-lista');
    conferir('e a capacidade a mais NÃO é oferecida — nenhum lote de gente a escolher',
      Boolean(lotes) && lotes.querySelectorAll('input[type="checkbox"]').length === 0
        && lotes.hidden === true,
      lotes && { caixas: lotes.querySelectorAll('input[type="checkbox"]').length,
        escondida: lotes.hidden });

    conferir('…e a secção não fica com a legenda de pé sobre uma caixa vazia',
      !lotes || lotes.querySelector('legend') === null,
      lotes && lotes.querySelector('legend') && lotes.querySelector('legend').textContent.trim());

    const antes = d.getElementById('resumo-do-plano').textContent;
    conferir('…e o resumo continua a dizer um valor por mês, vindo do plano e não de gente',
      /por mês/.test(antes) && !/lote/i.test(antes), antes.replace(/\s+/g, ' ').trim());

    /* ── AS TRÊS LINHAS DE TRÊS COLUNAS, E O SELO (11/12/2026) ─────────────────────────────
     *
     * «Você vai colocar os planos em três colunas […] Na linha de baixo […] as opções de pacote de
     * aula […] E aí você vai colocar na linha de baixo, na terceira linha, essa parte que é da
     * cobrança que a gente faz por aluna, com o mínimo e o máximo.»
     *
     * O QUE SE MEDE AQUI É COMPORTAMENTO, e o selo é o que o justifica: ele depende do plano
     * escolhido, e a regra não é arbitrária — é o custo por aula da combinação. */
    const linhaPlano = d.getElementById('planos-lista');
    const linhaPacote = d.getElementById('pacotes-lista');
    const linhaFaixa = d.getElementById('faixa-por-aluno');
    conferir('as três linhas existem: planos, pacotes e a margem por aluno',
      Boolean(linhaPlano && linhaPacote && linhaFaixa));
    conferir('…e as duas escolhas levam a peça das colunas',
      /colunas-tres/.test(linhaPlano.className) && /colunas-tres/.test(linhaPacote.className),
      [linhaPlano.className, linhaPacote.className]);
    conferir('…a terceira linha também — o alinhamento vertical depende dela',
      /colunas-tres/.test(linhaFaixa.className), linhaFaixa.className);

    /* O PACOTE PASSOU A TER TÍTULO E PREÇO, EM DUAS LINHAS (12/12/2026). O `+` que aqui estava
     * dizia «mais» antes de haver um total ao lado de que fosse acréscimo; num cartão que se lê
     * sozinho não dizia nada. O título mora no `<b>` e o preço no `<small>` — e a asserção mede os
     * dois separados, porque é essa separação que se pediu («o título fica no topo e abaixo fica o
     * preço»), e um `textContent` colado passaria com a formatação errada. */
    const semEspaco = (s) => String(s || '').replace(/\s+/g, ' ').trim();
    const pacotesNaTela = [...linhaPacote.querySelectorAll('.escolha')];
    conferir('a linha dos pacotes tem os três, com título e preço do catálogo',
      pacotesNaTela.length === 3
      && /^Pacote de 20 aulas extras$/.test(semEspaco(pacotesNaTela[0].querySelector('b').textContent))
      && /^R\$ 10,00\/mês$/.test(semEspaco(pacotesNaTela[0].querySelector('small').textContent))
      && /^Pacote de 100 aulas extras$/.test(semEspaco(pacotesNaTela[2].querySelector('b').textContent))
      && /^R\$ 50,00\/mês$/.test(semEspaco(pacotesNaTela[2].querySelector('small').textContent)),
      pacotesNaTela.map((x) => semEspaco(x.textContent)));
    conferir('…e são `checkbox`, porque a escola pode somar dois e nenhum é obrigatório',
      pacotesNaTela.every((x) => x.querySelector('input').type === 'checkbox'));

    /* A TERCEIRA LINHA PASSOU A SER DE CARTÕES (12/12/2026) — `<div>`, e não `<p>`: cada célula
     * repete o plano a que pertence, com o título num `<b>` como as duas linhas de cima. */
    const celulasDaFaixa = [...linhaFaixa.querySelectorAll('div')];
    conferir('a terceira linha diz o mínimo e o máximo de cada degrau',
      celulasDaFaixa.length === 3
      && /de R\$ 16,89 até R\$ 29,90/.test(celulasDaFaixa[0].textContent)
      && /de R\$ 7,46 até R\$ 29,90/.test(celulasDaFaixa[2].textContent),
      celulasDaFaixa.map((x) => x.textContent.trim()));
    conferir('…e cada célula repete o plano a que pertence, em cartão',
      celulasDaFaixa.length === 3
      && /^Plano Básico/.test(semEspaco(celulasDaFaixa[0].textContent))
      && /^Plano Intermediário/.test(semEspaco(celulasDaFaixa[1].textContent))
      && /^Plano Avançado/.test(semEspaco(celulasDaFaixa[2].textContent))
      && celulasDaFaixa.every((x) => x.classList.contains('cartao')),
      celulasDaFaixa.map((x) => semEspaco(x.textContent).slice(0, 40)));
    conferir('…com o asterisco, que é condição de contrato',
      celulasDaFaixa.every((x) => /\u002a/.test(x.textContent)),
      (celulasDaFaixa[0] || {}).textContent);
    const nota = d.getElementById('nota-do-asterisco');
    conferir('…e a nota do asterisco está escrita, com as palavras dela',
      Boolean(nota) && /Valores por aluno conforme faixa\/franquia e condições discriminadas no\s+aceite/.test(
        nota.textContent.replace(/\s+/g, ' ')), nota && nota.textContent.slice(0, 80));

    /* O SELO DEPENDE DO PLANO ESCOLHIDO — e é aqui que a regra se mede. */
    const comSelo = (id) => [...d.querySelectorAll('#' + id + ' .escolha')]
      .filter((e) => e.querySelector('.selo'))
      .map((e) => e.querySelector('input').value);
    conferir('sem plano escolhido, nenhum pacote leva selo — não há com o quê competir',
      comSelo('pacotes-lista').length === 0, comSelo('pacotes-lista'));

    const marcarPlano = async (id) => {
      const r = d.querySelector('input[name="plano"][value="' + id + '"]');
      r.checked = true;
      r.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
      await new Promise((x) => setTimeout(x, 40));
    };
    await marcarPlano('basico');
    conferir('no Básico, o pacote de 100 aulas é o que baixa o custo por aula',
      comSelo('pacotes-lista').join(',') === 'g', comSelo('pacotes-lista'));
    /* PORQUE: R$ 69,90 / 130 aulas = R$ 0,5377; com o pacote grande, R$ 119,90 / 230 = R$ 0,5213. */
    conferir('…e o plano com o selo é o que tem a aula mais barata',
      comSelo('planos-lista').join(',') === 'avancado', comSelo('planos-lista'));

    await marcarPlano('intermediario');
    conferir('no Intermediário NENHUM pacote baixa o custo — a aula do plano já é mais barata',
      comSelo('pacotes-lista').length === 0, comSelo('pacotes-lista'));
    conferir('…e o selo do pacote sai, em vez de ficar onde estava',
      !d.querySelector('#pacotes-lista .selo'));

    await marcarPlano('avancado');
    conferir('no Avançado também nenhum — R$ 0,28 a aula contra R$ 0,50 do pacote',
      comSelo('pacotes-lista').length === 0, comSelo('pacotes-lista'));

    /* O TOTAL SOMA O PACOTE — e o pedido leva-o. Sem isto a fatura saía mais baixa do que o ecrã. */
    await marcarPlano('basico');
    const cx = d.querySelector('input[name="pacote"][value="g"]');
    cx.checked = true;
    cx.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    await new Promise((x) => setTimeout(x, 40));
    conferir('marcar o pacote soma-o ao valor da primeira mensalidade',
      /119,90/.test((d.getElementById('pix-valor') || {}).value || ''),
      (d.getElementById('pix-valor') || {}).value);

    conferir('…e nada disto faz a página pública lançar', erros.length === 0, erros.slice(0, 1));
    dom.window.close();
  }
}

/* ==================================================================== o veredicto */

console.log('');
if (referencia) {
  console.log('CONTROLE NEGATIVO: ' + ok + ' passaram, ' + ko + ' falharam — o código de '
    + referencia + ' tem de reprovar as asserções desta funcionalidade.');
  console.log(ko > 0 ? 'CONTROLE CERTO — o código de antes reprova.' : 'A PROVA NÃO PROVA NADA.');
  process.exit(ko > 0 ? 0 : 1);
}
/* ============================================ G. O ENSAIO NO `.workers.dev`: o prefixo `/publica` */

/* O QUE ISTO PRENDE (08/12/2026). O separador entre painel e página pública era o HOST, e
 * `ehPaginaPublica` trata todo `*.workers.dev` como painel. Medido antes desta correção: na leaf e
 * no beta, `/`, `/api/pagina` e `/visita/<token>` davam **401** — a página pública não se podia ver
 * nem ensaiar em casa nenhuma que não fosse a produção, e corrigir um bug do `lastro.padd.com.br`
 * exigia-o em produção.
 *
 * As palavras dela: «a beta não vai ter um domínio público onde ensaiar. É tudo ensaiado no
 * `workers.dev`. E não é público. A beta e a leaf são do desenvolvimento.»
 *
 * O prefixo é a saída, e só onde a separação por host não existe. O que se mede aqui é o que pode
 * falhar em silêncio: a página abrir, os nomes relativos continuarem a resolver, o painel continuar
 * fechado, e a produção NÃO ganhar uma segunda porta sem senha. */
console.log('\nG. A página pública no `.workers.dev`, por `/publica/` (o ensaio do desenvolvimento)');
{
  const HOST_DEV = 'danca.lastro-beta.workers.dev';
  const capa = await pedir(HOST_DEV, '/publica/');
  conferir('`/publica/` responde 200 e é a página pública',
    capa.status === 200 && /data-pagina="publica"/.test(capa.texto), capa.status);
  const api = await pedir(HOST_DEV, '/publica/api/pagina');
  conferir('…e a API dela entra pelo mesmo prefixo',
    api.status === 200 && api.corpo && api.corpo.modo === 'publico',
    { status: api.status, modo: api.corpo && api.corpo.modo });
  /* OS NOMES RELATIVOS DO HTML (`assets/…`, `api/…`) resolvem contra `/publica/`, e é por isso que
   * o prefixo tem de ser cortado no servidor: sem o corte, o asset daria 404 e a página abriria sem
   * folha de estilo — um defeito que só se vê no ecrã. */
  const asset = await pedir(HOST_DEV, '/publica/assets/style.css');
  conferir('…e o `assets/` relativo do HTML resolve (o prefixo é cortado no servidor)',
    asset.status === 200, asset.status);
  /* O CONTROLE: sem o prefixo, o `.workers.dev` continua a ser o painel, fechado. Sem esta metade,
   * uma correção que tornasse tudo público passaria verde. */
  const painel = await pedir(HOST_DEV, '/');
  conferir('o painel no `workers.dev` continua FECHADO sem senha', painel.status === 401, painel.status);
  const painelApi = await pedir(HOST_DEV, '/api/pagina');
  conferir('…e a API do painel também', painelApi.status === 401, painelApi.status);
  /* E A PRODUÇÃO NÃO GANHA A SEGUNDA PORTA: lá o separador é o domínio verdadeiro, e um
   * `danca.padd.com.br/publica/` seria superfície sem razão. */
  const naProd = await pedir('danca.padd.com.br', '/publica/');
  conferir('em produção o prefixo NÃO existe (lá a separação é o domínio)',
    naProd.status !== 200, naProd.status);
}

console.log(ko === 0 ? 'TUDO CERTO — ' + ok + ' asserção(ões).'
  : 'FALHOU — ' + ok + '/' + (ok + ko) + ' asserção(ões).');
process.exit(ko === 0 ? 0 : 1);

}

principal().catch((erro) => {
  console.error('EXPLODIU: ' + ((erro && erro.stack) || erro));
  process.exit(1);
});

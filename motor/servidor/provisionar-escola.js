'use strict';

/**
 * provisionar-escola.js — cria uma escola NOVA no Cloudflare, por dentro do Worker raiz.
 *
 * O «Criar nova escola» da página `danca` cria a escola «zero» no Cloudflare — o Worker
 * (um módulo ESM mínimo, só para a escola existir e guardar os segredos), o subdomínio e
 * os SEGREDOS — e então DISPARA o workflow `criar-escola.yml`, que roda o
 * `tools/criar-escola.sh` (o scaffolding: professor + ciclo + pacote-zero) e sobe o
 * MOTOR COMPLETO (porta + Bastidores + geração) com `wrangler deploy`. Os segredos
 * persistem: o `wrangler deploy` troca o CÓDIGO, não os segredos.
 *
 * Depois que o motor está no ar, o professor é cadastrado nos Bastidores — e é esse
 * cadastro que HABILITA a «Área do Professor» (anamnese, plano de ensino e PO).
 *
 * Tudo aqui é Cloudflare REST API + um dispatch do GitHub Actions:
 *   1. PUT /accounts/{acct}/workers/scripts/{escola}  — o script (módulo ESM «zero»);
 *   2. POST …/scripts/{escola}/subdomain              — liga <escola>.tmenegaz77.workers.dev;
 *   3. PUT …/scripts/{escola}/secrets                 — a SENHA_ADMIN (nunca em claro no repo);
 *   4. PUT …/scripts/{escola}/secrets                 — a SENHA_CRIPTO, gerada AQUI (nunca em
 *      claro no repo nem no computador da pesquisadora: é o segredo que cifra o `-dados.json`);
 *   5. PUT …/scripts/{escola}/secrets                 — o GITHUB_TOKEN (o PAT que o motor usa
 *      para escrever o PO e disparar a geração), copiado do ambiente da raiz;
 *   6. POST /zones/{zona}/dns_records                   — o registo A de <escola>.padd.com.br;
 *   7. POST /zones/{zona}/workers/routes                — a rota <escola>.padd.com.br/* ao script;
 *   8. POST …/actions/workflows/criar-escola.yml/dispatches — o deploy do motor completo.
 *
 * OS PASSOS 6 E 7 NÃO DERRUBAM A CRIAÇÃO (13/11/2026). Sem eles a escola existe e não tem
 * endereço próprio; com eles a falhar, ela nasce na mesma e o resultado diz o que ficou pendente
 * e o que fazer. A alternativa — abortar a escola porque falta uma permissão no token — trocaria
 * um endereço em falta por uma escola que não nasce, e a segunda é pior.
 */

// O Worker «zero» é só a página de «implantação em andamento» — não usa KV. O KV de
// produção (com as chaves prefixadas por escola) entra quando o motor completo sobe,
// pelo `wrangler.<escola>.jsonc` gerado no `tools/criar-escola.sh`.
/* AQUI ESTEVE `const SUBDOMINIO = 'tmenegaz77'` (14/11/2026), e saiu com o `workers.dev` da
 * resposta: já só servia para compor o endereço técnico. O subdomínio continua a ser LIGADO
 * (passo 2) — o endpoint não precisa do nome —, mas ele deixou de ser um endereço que se mostra:
 * o da escola é `<escola>.padd.com.br`, composto por `dominio-da-escola.js`. */

// A FOLHA das páginas de estado é a MESMA do sistema. O Worker «zero» é gerado como
// texto e não pode dar `require` em produção, então o CSS entra embutido aqui — uma
// vez, da fonte que o validador confere.
const { CSS: CSS_ESTADO } = require('./estado-html.js');
// O desfazer REUSA a remoção do expurgo (`subdomínio` → `script`, nessa ordem). Uma segunda
// definição de «como se apaga um Worker» divergiria da primeira, e a que ficasse para trás
// seria a que deixa o subdomínio ligado a um script que já não existe.
const { excluirEscola } = require('./expurgar-escola.js');
/* O ENDEREÇO PRÓPRIO DA ESCOLA (13/11/2026) — o registo DNS e a rota de `<escola>.padd.com.br`,
 * criados por dentro do sistema. A pesquisadora: «toda vez eu tenho que ir lá e falar qual é a
 * zona... isso não é legal de fazer toda vez». Ver `dominio-da-escola.js`. */
const dominioDaEscola = require('./dominio-da-escola.js');
/* COMO UMA SENHA SE GUARDA — o mesmo módulo dos Bastidores (15/11/2026). O registo do dono nasce
 * aqui, com hash e sal, e não com o texto: o KV guarda hashes, e esta é a única forma de o fazer. */
const senhaDeRegisto = require('../nucleo/senha.js');

/** O slug da escola, derivado do nome que o professor digitou (o subdomínio). */
function slugificar(nome) {
  return String(nome || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')          // tira acento
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')              // espaços e símbolos viram hífen
    .replace(/^-+|-+$/g, '')                  // sem hífen nas pontas
    .replace(/-{2,}/g, '-');
}

/**
 * O MARCADOR DO PLACEHOLDER — a primeira linha do módulo «zero».
 *
 * Existe para ser RECONHECIDO depois: é a única evidência, do lado do Cloudflare, de que um
 * Worker é o andaime de uma escola que ainda não nasceu. Sem ele, um Worker de 592 bytes e uma
 * escola de verdade são indistinguíveis por fora — e foi essa indistinção que deixou a `valsa`
 * no ar durante horas a dizer «recarregue em instantes» a uma escola que nunca existiu.
 */
function linhaDoPlaceholder(escola) {
  return '// escola ' + escola + ' — Worker «zero» (implantação em andamento, gerado por provisionar-escola.js)';
}

/** O prelúdio que o esbuild põe em TODO bundle do motor. O placeholder, escrito à mão, não o tem. */
const PRELUDIO_DO_MOTOR = 'var __create = Object.create;';

/**
 * Este código é o Worker «zero» DESTA escola?
 *
 * A pergunta é a de um ROLLBACK, e por isso ela é assimétrica: na dúvida, a resposta é «NÃO».
 * Um falso positivo apaga uma escola viva; um falso negativo deixa um órfão de 592 bytes, que
 * alguém apaga à mão. Os dois erros não custam o mesmo.
 *
 * Três condições, e todas podem falhar para o lado seguro:
 *   1. a linha do placeholder, COM o slug — a marca de outra escola não serve;
 *   2. o prelúdio do motor NÃO pode estar lá. Se estiver, é um bundle: nunca se apaga, mesmo
 *      que a marca apareça (um `require` futuro pode arrastar este ficheiro para dentro do
 *      motor, e a marca viajaria com ele);
 *   3. quando o nome de exibição é conhecido, ele tem de estar no módulo.
 */
function ehPlaceholder(codigo, { escola, nome } = {}) {
  const texto = String(codigo || '');
  if (!texto || !escola) return false;
  if (!texto.includes(linhaDoPlaceholder(escola))) return false;
  if (texto.includes(PRELUDIO_DO_MOTOR)) return false;
  if (nome && !texto.includes('const NOME = ' + JSON.stringify(nome) + ';')) return false;
  return true;
}

/** O módulo ESM da escola «zero» — a página de «implantação em andamento». */
function scriptDaEscola(escola, nome) {
  // O worker fonte usa SÓ aspas simples (sem backticks, sem `${`, sem `\u`, sem `\n`),
  // para este template literal de fora não interpretar nada além de NOME e CSS.
  return `${linhaDoPlaceholder(escola)}
const NOME = ${JSON.stringify(nome)};
const CSS = ${JSON.stringify(CSS_ESTADO)};

function esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function pagina(titulo, corpo) {
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>Sistema Lastro · ' + esc(titulo) + '</title>' +
    '<link rel="icon" type="image/svg+xml" href="/assets/favicon.svg">' +
    '<style>' + CSS + '</style></head><body><main>' +
    '<h1>' + esc(titulo) + '</h1>' + corpo + '</main></body></html>';
}

function paginaInicial() {
  return pagina('Sistema Lastro',
    '<p>Esta é a escola <b>' + esc(NOME) + '</b>. O motor completo (Bastidores, anamnese, ' +
    'plano de ensino e plano de observação) está sendo implantado — recarregue em instantes.</p>');
}

export default {
  async fetch(request, env) {
    if (env.ESCOLA_HABILITADA === 'nao') {
      return new Response(
        pagina('Escola desabilitada',
          '<p>Esta escola está desabilitada para resolver problemas diversos.</p>'),
        { status: 503, headers: { 'Content-Type': 'text/html;charset=utf-8' } });
    }
    const url = new URL(request.url);
    if (url.pathname === '/' || url.pathname === '/index.html') {
      return new Response(paginaInicial(), { status: 200, headers: { 'Content-Type': 'text/html;charset=utf-8' } });
    }
    return new Response('implantação em andamento', { status: 200, headers: { 'Content-Type': 'text/plain;charset=utf-8' } });
  }
};
`;
}
class ErroDeProvisionamento extends Error {
  constructor(etapa, mensagem) {
    super(mensagem);
    this.etapa = etapa;
  }
}

async function api(etapa, token, metodo, caminho, corpo) {
  const res = await fetch('https://api.cloudflare.com/client/v4' + caminho, {
    method: metodo,
    headers: {
      'Authorization': 'Bearer ' + token,
      'Content-Type': 'application/json',
    },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const dados = await res.json().catch(() => ({}));
  if (!res.ok || dados.success !== true) {
    const msg = (dados.errors && dados.errors[0] && dados.errors[0].message) || ('HTTP ' + res.status);
    throw new ErroDeProvisionamento(etapa, msg);
  }
  return dados;
}

/** A escola já existe? A proveniência acrescenta, não edita — não se sobrescreve. */
async function escolaExiste(token, accountId, escola) {
  const res = await fetch('https://api.cloudflare.com/client/v4/accounts/' + accountId + '/workers/scripts/' + escola, {
    method: 'GET',
    headers: { 'Authorization': 'Bearer ' + token },
  });
  return res.ok;
}

/** Gera uma senha forte (48 hex = 24 bytes) com o CSPRNG do Worker — não o `Math.random`. */
function senhaAleatoria() {
  const bytes = new Uint8Array(24);
  globalThis.crypto.getRandomValues(bytes);
  let s = '';
  for (const b of bytes) s += b.toString(16).padStart(2, '0');
  return s;
}

/** Cria a escola no Cloudflare. Devolve `{ escola, nome, url }` — e NÃO a chave. */
/**
 * A ESCOLA DENTRO DO SHARD — o caminho que a criação toma quando há um shard declarado.
 *
 * Não cria Worker, não liga subdomínio, não grava segredo nenhum no Cloudflare. Escreve três coisas,
 * e cada uma tem um leitor:
 *
 *   1. `bastidores/<escola>/dono` — `{nome, slug, hash, sal}`. Lido pelo shard em cada pedido
 *      (`producao.js`, `identidadeDoDonoDoKv`), e apagado pelo expurgo (já estava na lista dele).
 *   2. `escolas/por-host` — o mapa. Lido na resolução do host; sem ele o endereço novo não sabe
 *      de quem é.
 *   3. o registo DNS e a ROTA, a apontar ao script do shard.
 *
 * A ORDEM É DELIBERADA: primeiro o KV (a identidade e o mapa), depois o endereço. Se o DNS ou a
 * rota falharem, a escola existe e diz-se que o endereço ficou pendente — é a mesma política do
 * `ligarDominio`, que não derruba uma escola por uma permissão. O contrário (endereço no ar sem
 * identidade) daria um site a responder «não sei quem sou» num domínio que já é público.
 *
 * A `senhaAdmin` NÃO vai para sítio nenhum em claro: entra no registo do dono como hash. A
 * `senhaProfessor` idem — a do dono é derivada da mesma, como sempre foi (o professor inicial é a
 * pessoa de contacto da escola).
 */
async function provisionarDentroDoShard({ nome, senhaAdmin, senhaProfessor, professorNome, professorSlug, token, accountId, zona, shardScript, kv, urlBase, escola }) {
  if (!kv || typeof kv.put !== 'function') {
    throw new ErroDeProvisionamento('kv', 'o shard precisa do KV ligado para registar a escola — sem ele a escola nasce e ninguém sabe dela');
  }
  const slugDoProfessor = String(professorSlug || '').trim() || slugificar(professorNome || '');

  /* 1. O REGISTO DO DONO — E AS DUAS SENHAS, QUE NÃO SÃO A MESMA (24/11/2026).
   *
   * Aqui estava escrito que «a senha da direção é a mesma do professor inicial — é a mesma
   * pessoa». É falso no formulário: ele pede DUAS senhas, uma para a direção e outra para o
   * professor, e é legítimo serem diferentes (a dela eram: `123` e `2805`). O registo guardava só
   * a da direção, o `senhaProfessor` era passado ao chamador e **descartado pela assinatura desta
   * função**, e a senha do professor passava a ser a do SECRET do shard — um valor só, para N
   * escolas. Resultado medido: a senha que ela digitou não abria os Bastidores, e a que abria era
   * uma que ela nunca escolheu.
   *
   * AS DUAS FICAM, cada uma no seu par hash+sal. A do professor cai para a da direção quando não
   * vier — é o caso de quem preenche as duas iguais, e era o comportamento de antes. */
  const senhaDaDirecao = String(senhaAdmin || '').trim();
  const senhaDoProfessor = String(senhaProfessor || '').trim() || senhaDaDirecao;
  const registo = {
    nome: String(professorNome || '').trim(),
    slug: slugDoProfessor,
    /* O NOME DA ESCOLA (24/11/2026). O `nome` acima é o do professor; este é o da escola — o que a
     * pessoa escreveu na página `danca` e que deu origem ao slug. Guarda-se porque, dentro do
     * shard, a escola ainda não tem pacote e portanto não tem `nav.json` de onde o ler: a página
     * de «a criar» aparecia sem nome, ou — antes disto — não aparecia de todo. */
    escola: String(nome || '').trim(),
  };
  if (senhaDaDirecao) {
    const senha = await senhaDeRegisto.registoDeSenha(senhaDaDirecao);
    registo.hash = senha.hash;
    registo.sal = senha.sal;
  }
  /* A DO PROFESSOR, SEPARADA. Os nomes são os que `senhaDoProfessorOk` procura — e é ele que
   * responde a «esta senha abre os Bastidores desta escola?». Sem este par, a resposta era o
   * secret do shard. */
  if (senhaDoProfessor) {
    const senha = await senhaDeRegisto.registoDeSenha(senhaDoProfessor);
    registo.professor_hash = senha.hash;
    registo.professor_sal = senha.sal;
  }
  /* A SENHA QUE JÁ EXISTE NÃO SE APAGA POR NÃO VIR NO PEDIDO (16/11/2026).
   *
   * A RECRIAÇÃO precisa disto: a escola `duo` foi apagada e, vivendo num shard, o registo dela
   * ficou no KV — o expurgo não toca no KV de uma escola de shard (defeito declarado no
   * REGISTRO). Recriar sem senhas novas tem de significar «mantém a que o professor já usa», e
   * não «escreve o registo sem hash» — que seria uma escola no ar que não abre para ninguém, e a
   * segunda vez que ele ficasse sem acesso sem ter feito nada.
   *
   * O QUE SE PRESERVA SÃO OS DOIS PARES, e só eles: o resto do registo (`nome`, `slug`, `escola`)
   * é reescrito com o que a recriação sabe — é o presente, e o presente é o que vale. */
  if (!senhaDaDirecao || !senhaDoProfessor) {
    const anterior = await lerRegistoDoDono(kv, escola);
    if (anterior) {
      if (!registo.hash && anterior.hash && anterior.sal) {
        registo.hash = anterior.hash;
        registo.sal = anterior.sal;
      }
      if (!registo.professor_hash && anterior.professor_hash && anterior.professor_sal) {
        registo.professor_hash = anterior.professor_hash;
        registo.professor_sal = anterior.professor_sal;
      }
    }
  }
  await kv.put('bastidores/' + escola + '/dono', JSON.stringify(registo));

  /* 2. O MAPA. O host é o que o `ligarDominio` vai registar — a composição é a mesma função, para
   * não haver duas opiniões sobre o endereço de uma escola. */
  const host = dominioDaEscola.hostname(escola, zona || undefined);
  await require('./mapa-de-escolas.js').registar(kv, host, escola);
  /* O nome técnico também: o `publicar-mapa-de-escolas.js` escreve as entradas nesse formato, e a
   * resolução por RÓTULO casa os dois — tê-los ambos é o que faz a escola resolver venha o pedido
   * pelo domínio próprio ou pelo `workers.dev`. */
  await require('./mapa-de-escolas.js').registar(kv, escola + '.tmenegaz77.workers.dev', escola);

  /* 3. O ENDEREÇO — registo DNS e rota, a apontar AO SHARD. Não lança: uma escola sem endereço
   * próprio é uma pendência, e a resposta diz qual. */
  const dominio = await dominioDaEscola.ligarDominio({
    token, escola, script: shardScript, zona: zona || undefined,
  });

  /* O ENDEREÇO QUE SE DEVOLVE É O QUE ABRE — E NUMA CASA SEM ZONA NÃO É O PRÓPRIO (08/12/2026).
   *
   * Aqui devolvia-se `dominio.url`, isto é, `<escola>.padd.com.br`. Na produção está certo: é lá
   * que a escola é servida por HOST. Na leaf e no beta esse endereço **não existe** — não há zona
   * na conta, o `ligarDominio` fica pendente, `dominio.ok` é falso e o que se devolvia era `null`.
   * O efeito medido: a resposta da criação dizia «endereço a ser ligado» e o e-mail de boas-vindas
   * saía sem link nenhum, para uma escola que **abre** — em `…/<escola>/`, no shard.
   *
   * `urlBase` vem de quem sabe em que casa se está (`painel.baseDasEscolas(env)`, a mesma função
   * que a lista e a API usam). Com ela, o endereço devolvido é o do caminho; sem ela — na
   * produção, ou numa casa que não se declara —, tudo fica como estava.
   *
   * `urlPropria` continua a ser o domínio próprio, e continua `null` onde não há zona: são duas
   * perguntas diferentes, e é a distinção entre elas que permite à produção mostrar o endereço
   * definitivo e à leaf mostrar o que abre hoje. */
  const base = String(urlBase || '').trim().replace(/\/+$/, '');
  const doCaminho = base ? base + '/' + escola + '/' : null;
  return {
    escola,
    nome,
    url: doCaminho || (dominio && dominio.ok ? dominio.url : null),
    dominio,
    urlPropria: dominio && dominio.ok ? dominio.url : null,
    shard: shardScript,
  };
}

async function criarEscola(opcoes) {
  const escola = slugificar(opcoes.nome);
  if (!escola) throw new ErroDeProvisionamento('slug', 'o nome da escola não produz um slug válido');

  if (await escolaExiste(opcoes.token, opcoes.accountId, escola)) {
    throw new ErroDeProvisionamento('existe', 'a escola "' + escola + '" já existe — não se sobrescreve (a proveniência acrescenta, não edita)');
  }

  // O ROLLBACK MORA AQUI, e não em quem chama — porque quem cria é quem tem de desfazer.
  //
  // A partir da linha seguinte existe um Worker no Cloudflare e NADA no Git. Se o
  // provisionamento morre a meio (um segredo recusado, a rede, o tempo), sem isto o
  // placeholder fica no ar a responder 200 no subdomínio de uma escola que não existe — foi
  // a `valsa`, por cinco segundos de diferença entre a criação e a morte do workflow.
  //
  // `desfazerPlaceholder` é que decide se apaga: ele LÊ o que está no ar e só toca no
  // placeholder DESTA escola. Aqui não se decide nada — só se garante que alguém pergunta.
  // O resultado vai no erro (`err.desfeito`) para quem responde poder dizê-lo.
  try {
    return await provisionarEscolaZero(opcoes, escola);
  } catch (err) {
    err.desfeito = await desfazerPlaceholder({
      token: opcoes.token,
      accountId: opcoes.accountId,
      escola,
      nome: opcoes.nome,
    });
    throw err;
  }
}

/** Os passos 1–6 do provisionamento. Separado para o `criarEscola` poder desfazê-los num só lugar. */
async function provisionarEscolaZero({ nome, senhaAdmin, token, accountId, githubToken, professorNome, professorSlug, senhaProfessor, professorEhDono, zona, shardScript, kv, urlBase }, escola) {
  const base = '/accounts/' + accountId + '/workers';

  /* A ESCOLA NASCE DENTRO DO SHARD (15/11/2026) — e este é o ramo que o faz.
   *
   * O QUE ELA RELATOU. Ela criou três escolas pela página, gerou documentos, e o shard não serviu
   * nenhuma: cada escola nascia com o Worker DELA, e o shard ficou a olhar. «Eu não entendi por que
   * que você não deixou o shard ligado» — e a razão era esta: nenhum passo da criação sabia que um
   * shard existia.
   *
   * O QUE MUDA, e o que NÃO muda:
   *
   *   · NÃO se cria Worker, nem subdomínio, nem segredos. O Worker é o do shard, e a identidade da
   *     escola passa a viver no KV dela (`bastidores/<escola>/dono`), que o shard lê por pedido.
   *   · A CHAVE DE CIFRA NÃO SE GERA. Ela é derivada da mestra (`motor/nucleo/chave-mestra.js`), e
   *     gerar uma segunda seria criar duas verdades para o mesmo dado.
   *   · A ROTA aponta ao script do shard, e não a um script com o nome da escola.
   *   · O MAPA ganha a entrada. Num shard é ele que diz quais escolas existem — e sem entrada ele
   *     responde «não sei quem és» a um endereço que acabou de nascer.
   *   · O REGISTO DO DONO é escrito, com `{nome, slug, hash, sal}`. O `slug` é o que faltava para o
   *     dono aparecer nas listas; o `hash` é o que impede a senha da direção de uma escola de abrir
   *     as outras, agora que há um `env` só.
   *
   * A SENHA EM CLARO NÃO VAI PARA O KV: o registo guarda o hash e o sal, como o dos professores
   * adicionais. É a mesma regra, no mesmo sítio (o KV da escola), e não uma segunda forma. */
  if (shardScript) {
    return await provisionarDentroDoShard({
      urlBase,
      nome, senhaAdmin, senhaProfessor, professorNome, professorSlug, professorEhDono,
      token, accountId, zona, shardScript, kv, escola,
    });
  }

  // 1. o script da escola (módulo ESM) + o freio ESCOLA_HABILITADA.
  await subirModulo(token, accountId, escola, scriptDaEscola(escola, nome));

  // 2. liga o subdomínio workers.dev. O nome do subdomínio não entra em código nenhum: o que se
  //    mostra é o endereço próprio (passo 2.1) — este aqui é técnico e serve de diagnóstico.
  await api('subdominio', token, 'POST', base + '/scripts/' + escola + '/subdomain', { enabled: true });

  // 2.1 O ENDEREÇO PRÓPRIO — o registo DNS e a rota de `<escola>.padd.com.br` (13/11/2026).
  //
  //     AQUI, E NÃO DEPOIS DO DISPARO, de propósito: o Worker «zero» existe desde o passo 1, e
  //     portanto o endereço próprio já responde «implantação em andamento» em vez de dar 1016
  //     («origin DNS error»). Quem cria a escola e abre o endereço no mesmo minuto vê a página
  //     certa, e não um erro de DNS que parece o sistema estar quebrado.
  //
  //     NÃO LANÇA: o resultado (com o que faltou e a dica) viaja na resposta. Uma escola sem
  //     endereço próprio é uma pendência; uma escola que não nasce é um fracasso.
  /* A ZONA VEM DE QUEM CHAMA, e não de `process.env`: no runtime do Worker não há `process`.
   * O `raiz.js` passa `env.ZONA_ESCOLAS`; sem ela, o módulo usa o `padd.com.br` desta casa. */
  const dominio = await dominioDaEscola.ligarDominio({
    token,
    escola,
    script: escola,
    zona: zona || undefined,
  });

  // 3. a senha do administrador da escola (a direção — nunca em claro no repo; só no Worker).
  await api('senha', token, 'PUT', base + '/scripts/' + escola + '/secrets', {
    name: 'SENHA_ADMIN',
    text: senhaAdmin,
    type: 'secret_text',
  });

  // 4. a senha de CRIPTOGRAFIA (a que cifra o `-dados.json` e os acompanhamentos), gerada aqui e
  //    que NUNCA sai daqui. O caminho (a): a senha nasce no Cloudflare e morre no Cloudflare —
  //    não vai ao repositório, não vai ao GitHub e (desde 15/10/2026) NÃO é exibida a ninguém.
  //
  //    O QUE MUDOU, E POR QUÊ. Até 15/10 ela era devolvida na resposta e a página mandava
  //    guardá-la num arquivo local. O dono do produto apontou o absurdo: *«pra mim, como usuário,
  //    isso já deveria ser automático»*. Ele está certo — quem gera a chave também a USA (é este
  //    mesmo Worker que cifra o `-dados.json` do pacote, no «Guardar» do PO), então não há por que
  //    ela passar pela mão de alguém. Quem precisa ABRIR é o navegador, e para isso o Worker
  //    decifra sob autenticação (`ler-dados.js`), sem nunca revelar a chave.
  //
  //    CONSEQUÊNCIA DECLARADA: o segredo do Cloudflare é WRITE-ONLY — não há como lê-lo de volta,
  //    nem pelo painel nem pela API. Sem a exibição, a chave torna-se IRRECUPERÁVEL por qualquer
  //    pessoa. Isso é deliberado (é o que a torna interna), e o seu custo está registrado no
  //    REGISTRO.md: as ferramentas LOCAIS que precisam da chave (o `gerar-acompanhamento.sh`, que
  //    cifra a página de cada aluna com o pagecrypt) passam a depender de a cifra migrar para o
  //    Worker. Quando o dono do produto precisar da chave para uma dessas, ela se REGENERA (o que
  //    invalida o que estava cifrado com a antiga) ou a operação migra para cá.
  const senhaCripto = senhaAleatoria();
  await api('senha-cripto', token, 'PUT', base + '/scripts/' + escola + '/secrets', {
    name: 'SENHA_CRIPTO',
    text: senhaCripto,
    type: 'secret_text',
  });

  // 5. o GITHUB_TOKEN (PAT) — o segredo que o motor da escola usa para escrever o PO e disparar
  //    a geração. Vem do ambiente da RAIZ (a raiz tem o PAT) e é copiado para a escola; nunca
  //    toca o repositório nem este código.
  if (githubToken) {
    await api('github-token', token, 'PUT', base + '/scripts/' + escola + '/secrets', {
      name: 'GITHUB_TOKEN',
      text: githubToken,
      type: 'secret_text',
    });
  }

  // 6. o professor (nome + senha) que a página coleta: vira secret do Worker (persiste no
  //    deploy do motor) e é o que HABILITA a «Área do Professor». Nunca em claro no repo.
  if (professorNome && senhaProfessor) {
    await api('professor-nome', token, 'PUT', base + '/scripts/' + escola + '/secrets', {
      name: 'PROFESSOR_NOME',
      text: professorNome,
      type: 'secret_text',
    });
    // O SLUG DA PASTA, DECLARADO — não derivado (17/10/2026).
    //
    // O motor monta `professores/<professor>/…` com o slug, e até aqui o slug saía do NOME DE
    // EXIBIÇÃO (`slugificar(PROFESSOR_NOME)`). Isso ata duas coisas que não são a mesma: a
    // etiqueta e a pasta. Quem cria a pasta é o workflow (`--professor`), e o nome de exibição é
    // texto livre. Com «Tiago Menegaz» os dois coincidiam por sorte; com «Tiago» — o nome curto
    // que alguém digita — o slug virava `tiago` e a pasta é `tiago-menegaz`. O PO seria escrito
    // em `professores/tiago/`, uma pasta fantasma, e a âncora do ciclo nunca o veria.
    //
    // A identidade passa a ser DECLARADA aqui, e o motor prefere-a ao nome. Um Worker antigo,
    // sem este secret, continua a derivar do nome — é o que mantém as escolas já criadas a
    // funcionar sem migração.
    if (professorSlug) {
      await api('professor-slug', token, 'PUT', base + '/scripts/' + escola + '/secrets', {
        name: 'PROFESSOR_SLUG',
        text: professorSlug,
        type: 'secret_text',
      });
    }
    await api('professor-senha', token, 'PUT', base + '/scripts/' + escola + '/secrets', {
      name: 'SENHA_PROFESSOR',
      text: senhaProfessor,
      type: 'secret_text',
    });
    // «O professor é o dono da escola» — agora SEMPRE sim: quem cria a escola pela página é a
    // pesquisadora, e o professor inicial é a pessoa de contato (a direção). A marcação saiu
    // do formulário; este secret só fica para o que ainda o lê por compatibilidade.
    await api('professor-eh-dono', token, 'PUT', base + '/scripts/' + escola + '/secrets', {
      name: 'PROFESSOR_EH_DONO',
      text: 'sim',
      type: 'secret_text',
    });
  }

  /* O `url` É O ENDEREÇO PRÓPRIO — OU NULO (14/11/2026). Aqui esteve
   * `'https://' + escola + '.' + SUBDOMINIO + '.workers.dev'`, o endereço técnico, e era ele que
   * a página mostrava como «Escola criada: …». O `workers.dev` existe e continua a servir, mas
   * não é o endereço da escola: o da escola é o que o sistema criou para ela
   * (`<escola>.padd.com.br`). Quando o endereço próprio não fica feito, `url` é `null` — e quem
   * mostra lê `dominio` para dizer a PENDÊNCIA, em vez de oferecer um endereço que não é o certo.
   *
   * A composição é a de `dominio.hostname`, a mesma que cria o registo DNS e a rota: uma segunda
   * composição divergiria no dia em que a zona mudasse de sítio. */
  return {
    escola,
    nome,
    url: dominio && dominio.ok ? dominio.url : null,
    /* O ENDEREÇO PRÓPRIO VAI JUNTO, e com `ok` próprio: quem mostra a escola criada tem de poder
     * dizer as duas coisas — «está no ar neste endereço» e «o endereço próprio ficou pendente,
     * falta isto». Esconder a pendência seria pior do que não a ter. */
    dominio,
    urlPropria: dominio && dominio.ok ? dominio.url : null,
  };
}

/**
 * O REGISTO DO COFRE DE UMA ESCOLA — `bastidores/<escola>/dono`, do KV do shard.
 *
 * Existe como função porque tem DOIS leitores com a mesma pergunta (16/11/2026):
 * `provisionarDentroDoShard` (que o reescreve, e tem de herdar as senhas quando não vêm novas) e a
 * recriação (que responde «mantém a senha anterior, ou pede uma»). Duas leituras da mesma chave
 * seriam duas opiniões sobre «esta escola ainda tem senha» — e a divergência, aqui, é uma escola
 * que não abre.
 *
 * Devolve `null` quando não há registo, ou quando ele não é JSON legível — para quem pergunta, as
 * duas coisas são a mesma: não há senha para herdar.
 */
async function lerRegistoDoDono(kv, escola) {
  if (!kv || typeof kv.get !== 'function' || !escola) return null;
  try {
    const texto = await kv.get('bastidores/' + escola + '/dono');
    if (!texto) return null;
    const registo = JSON.parse(texto);
    return registo && typeof registo === 'object' ? registo : null;
  } catch (erro) { return null; }
}

/**
 * LÊ o código que está no ar num Worker. `{ existe, codigo, status }` — nunca lança.
 *
 * A resposta da API é multipart/form-data (o módulo vem num `Blob`), e o que interessa é o
 * texto: o marcador do placeholder vive dentro dele. Devolve-se o corpo cru de propósito —
 * extrair o módulo do multipart exigiria um parser que o runtime do Worker não tem, e a
 * comparação por `includes` não precisa dele.
 */
async function lerCodigoDoWorker({ token, accountId, escola }) {
  try {
    const res = await fetch(
      'https://api.cloudflare.com/client/v4/accounts/' + accountId + '/workers/scripts/' + escola,
      { method: 'GET', headers: { 'Authorization': 'Bearer ' + token } }
    );
    if (res.status === 404) return { existe: false, codigo: '', status: 404 };
    if (!res.ok) return { existe: true, codigo: '', status: res.status, erro: 'HTTP ' + res.status };
    return { existe: true, codigo: await res.text(), status: res.status };
  } catch (err) {
    return { existe: true, codigo: '', status: 0, erro: (err && err.message) || String(err) };
  }
}

/**
 * DESFAZ o Worker «zero» — o rollback de uma escola que não chegou a nascer.
 *
 * Porque existe: `criarEscola` cria o Worker ANTES de existir qualquer artefacto no Git, e o
 * motor completo nasce depois, no workflow. Se o workflow falha (ou se o disparo falha, ou se
 * o próprio provisionamento morre a meio), o Worker «zero» fica no ar **para sempre** — a
 * responder 200 no subdomínio de uma escola que não existe, com uma página que manda
 * «recarregue em instantes». Foi o caso da `valsa` (17/10/2026): criada às 09:36:04Z, o
 * workflow morto às 09:36:09Z, e 592 bytes de mentira no ar até alguém reparar.
 *
 * A REGRA É A EVIDÊNCIA, NÃO A INTENÇÃO: apaga-se apenas se o que está no ar ainda for o
 * placeholder DESTA escola. Uma escola a sério — mesmo que o deploy tenha sido o último passo
 * a falhar — nunca é tocada. Na dúvida (não consegui ler o código, a resposta não é
 * conclusiva), NÃO se apaga: um órfão de 592 bytes vê-se e apaga-se à mão; uma escola apagada
 * por engano não se recupera.
 *
 * Não lança: devolve `{ removido, motivo, ... }`. Quem chama está a tratar um erro — um
 * segundo erro aqui apagaria a causa do primeiro.
 */
async function desfazerPlaceholder({ token, accountId, escola, nome }) {
  if (!escola) return { removido: false, motivo: 'sem-escola' };
  if (!token) return { removido: false, motivo: 'sem-token' };

  const leitura = await lerCodigoDoWorker({ token, accountId, escola });
  if (!leitura.existe) return { removido: false, motivo: 'nao-existe' };
  if (leitura.erro || !leitura.codigo) {
    return { removido: false, motivo: 'nao-confirmado', erro: leitura.erro || 'corpo vazio' };
  }
  if (!ehPlaceholder(leitura.codigo, { escola, nome })) {
    return { removido: false, motivo: 'nao-e-placeholder' };
  }

  // Sem KV: o Worker «zero» não tem binding de KV nem escreve nada — o namespace só é ligado
  // no deploy do motor. Nunca houve chave desta escola para limpar.
  //
  // O ENDEREÇO PRÓPRIO TAMBÉM SE DESFAZ (13/11/2026), e antes do script: a rota aponta a um script
  // que está prestes a deixar de existir, e uma rota órfã só dá erro a quem abrir o endereço. O
  // `desligarDominio` só apaga o que tem a nossa marca (ver o módulo), portanto um subdomínio
  // alheio com o mesmo nome fica onde está.
  const dominio = await dominioDaEscola.desligarDominio({ token, escola, script: escola })
    .catch(() => null);
  const resultado = await excluirEscola({ token, accountId, slug: escola, worker: escola });
  if (dominio) resultado.dominio = dominio;
  const removido = Boolean(resultado && resultado.script && resultado.script.ok);
  return {
    removido,
    motivo: removido ? 'removido' : 'remocao-recusada',
    resultado,
  };
}

/**
 * Dispara o workflow `criar-escola.yml` — o que monta o scaffold (professor + ciclo +
 * pacote-zero) e sobe o motor completo, substituindo o Worker «zero» criado acima (os
 * segredos persistem). É o mesmo padrão de `disparar.js`, mas com os inputs do ciclo.
 */
async function dispararCriacao({ token, dono, repo, ref, inputs, fetchImpl }) {
  if (!token) throw new Error('disparo sem token: injete GITHUB_TOKEN na raiz');
  const f = fetchImpl || fetch;
  const cabecalhos = {
    'Accept': 'application/vnd.github+json',
    'Authorization': 'Bearer ' + token,
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
    'User-Agent': 'danca-worker',
  };
  const url = 'https://api.github.com/repos/' + dono + '/' + repo +
    '/actions/workflows/criar-escola.yml/dispatches';
  /* O INSTANTE DO DISPARO, guardado ANTES do pedido (16/11/2026) — e é ele que torna a leitura de
   * volta honesta. Ver o bloco abaixo. */
  const disparadoEm = new Date().toISOString();
  const res = await f(url, {
    method: 'POST',
    headers: cabecalhos,
    body: JSON.stringify({ ref: ref || 'main', inputs }),
  });
  const ok = res.status >= 200 && res.status < 300;
  if (!ok) return { status: res.status, ok: false, run: null };

  /* O 204 NÃO QUER DIZER «ESTÁ A CORRER» — QUER DIZER «ENTROU NA FILA» (16/11/2026).
   *
   * Medido hoje: um disparo aceite às 10:35 ficou **queued** e às 11:20 não tinha um único job
   * atribuído. Nada no sistema sabia disso, e a tela dizia «o deploy foi disparado — em instantes
   * a Área do Professor fica no ar». O sintoma para quem lê é «travou», e a causa ficou fora do
   * alcance de quem estava a olhar.
   *
   * LÊ-SE O RUN DE VOLTA, por isso: uma requisição a mais, e o que ela traz é o ENDEREÇO do que
   * vai (ou não vai) acontecer. Com o id, o painel pode mostrar o run e dizer há quanto tempo a
   * escola está «a nascer» — em vez de a pessoa descobrir por acidente, como hoje.
   *
   * A LEITURA NÃO FAZ FALHAR O DISPARO. Se ela falhar (rede, permissão), `run` vem `null` e a
   * criação segue: o que se perde é a conveniência de ter o link, não a escola.
   *
   * **O RUN TEM DE SER DESTE PEDIDO, E A PRIMEIRA VERSÃO NÃO O GARANTIA.** Ela lia «o run mais
   * recente do workflow» — e o mais recente, no instante logo a seguir ao dispatch, ainda é o
   * ANTERIOR: o GitHub leva um ou dois segundos a registar o novo. Medido a 16/11/2026: a escola
   * `breu` ficou com o link do run `43850296566`, que era de um diagnóstico meu, de uma hora antes.
   * Um link errado num ecrã de diagnóstico é pior do que link nenhum — manda olhar para o trabalho
   * de outra pessoa e concluir que ele é o desta escola.
   *
   * A CORREÇÃO É O TEMPO, e nada mais: só conta o run criado **depois** do instante do disparo. E
   * espera-se por ele — três tentativas curtas, porque a corrida é de segundos. Se nenhum aparecer
   * a tempo, `run` vem `null`: a linha «a nascer» fica sem link, e não com um link de outro. */
  let run = null;
  const desde = Date.parse(disparadoEm);
  for (let tentativa = 0; tentativa < 3 && !run; tentativa += 1) {
    if (tentativa > 0) await new Promise((r) => setTimeout(r, 700));
    try {
      const lista = await f('https://api.github.com/repos/' + dono + '/' + repo +
        '/actions/workflows/criar-escola.yml/runs?event=workflow_dispatch&per_page=5',
        { headers: cabecalhos });
      if (!lista.ok) continue;
      const dados = await lista.json();
      const criados = (dados && dados.workflow_runs) || [];
      // `created_at` tem resolução de segundo e o nosso instante tem milissegundos: comparar com
      // um segundo de folga aceita o run deste pedido sem aceitar o da hora anterior.
      const deste = criados.find((r) => r && r.id
        && Date.parse(r.created_at || '') >= desde - 1000);
      if (deste) {
        run = {
          id: deste.id,
          estado: deste.status || null,
          url: deste.html_url || null,
        };
      }
    } catch (erro) {
      run = null;
    }
  }
  return { status: res.status, ok: true, run };
}

/** Upload do MÓDULO (multipart) — o PUT JSON anterior cria o script; este sobe o código. */
async function subirModulo(token, accountId, escola, codigo) {
  const meta = JSON.stringify({
    main_module: 'worker.js',
    compatibility_date: '2025-02-04',
    bindings: [
      { type: 'plain_text', name: 'ESCOLA_HABILITADA', text: 'sim' },
    ],
  });
  const corpo = new FormData();
  corpo.append('metadata', new Blob([meta], { type: 'application/json' }), 'metadata');
  corpo.append('worker.js', new Blob([codigo], { type: 'application/javascript+module' }), 'worker.js');

  const res = await fetch('https://api.cloudflare.com/client/v4/accounts/' + accountId + '/workers/scripts/' + escola, {
    method: 'PUT',
    headers: { 'Authorization': 'Bearer ' + token },
    body: corpo,
  });
  const dados = await res.json().catch(() => ({}));
  if (!res.ok || dados.success !== true) {
    const msg = (dados.errors && dados.errors[0] && dados.errors[0].message) || ('HTTP ' + res.status);
    throw new ErroDeProvisionamento('modulo', msg);
  }
  return dados;
}

/** Reenvia o módulo da escola JÁ existente (o mock atualizado), sem tocar senha nem subdomínio. */
async function atualizarEscola({ escola, nome, token, accountId }) {
  await subirModulo(token, accountId, escola, scriptDaEscola(escola, nome));
  /* O MESMO ENDEREÇO PÚBLICO DE `criarEscola` (14/11/2026) — não o `workers.dev`, que é técnico. */
  return { escola, nome, url: 'https://' + dominioDaEscola.hostname(escola) };
}

module.exports = {
  criarEscola,
  dispararCriacao,
  atualizarEscola,
  slugificar,
  scriptDaEscola,
  subirModulo,
  /* O RAMO DA ESCOLA QUE NASCE DENTRO DO SHARD, exportado para a prova (15/11/2026). É o passo que
   * substitui «criar um Worker» por «escrever um registo» — e o que ele escreve (o dono, as duas
   * entradas do mapa, a rota a apontar ao shard) é exactamente o que a criação precisa de acertar,
   * sem Worker nenhum para conferir depois. */
  provisionarDentroDoShard,
  // O rollback do órfão: reconhecer o placeholder e desfazê-lo.
  desfazerPlaceholder,
  ehPlaceholder,
  lerCodigoDoWorker,
  linhaDoPlaceholder,
  /* O REGISTO DO COFRE — uma leitura, dois leitores (16/11/2026): a recriação pergunta «há senha
   * para herdar?» e o provisionamento pergunta «o que é que eu não posso apagar?». */
  lerRegistoDoDono,
};

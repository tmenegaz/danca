'use strict';

/**
 * liberacao.js — O LINK PESSOAL QUE ABRE UM APARELHO (09/12/2026).
 *
 * ── A HISTÓRIA, E É ELA QUE DÁ A FORMA ────────────────────────────────────────────────────────
 *
 * «Quando pedem para mim para abrir acesso para alguém usar, eu vou pedir o e-mail, tenho que
 * colocar obrigatoriamente o contato dessa pessoa, né, o e-mail e o telefone, o nome completo da
 * pessoa. E eu vou mandar um link para ela, para ela acessar. Nesse link, quando ela clicar […]
 * a gente consegue pegar o dado e liberar o acesso, mas tem que ser pelo dispositivo que ela vai
 * usar, né? Isso tem que ficar bem claro.»
 *
 * ── PORQUE É QUE ISTO NÃO É UM CHAMADO ────────────────────────────────────────────────────────
 *
 * Esta é a correcção de 09/12/2026, e é a razão de este módulo existir separado. A primeira versão do
 * plano punha o CHAMADO a transportar o IP de quem o abria. **Não pode ser:** a Fase 0a fecha o
 * endereço da escola a uma lista de IPs, e quem está fora da lista **não abre a página** — logo não
 * abre o chamado. A campainha ficava do lado de fora da porta.
 *
 * A liberação resolve-o por construção:
 *
 *   · a escola (que está **dentro**) gera um link e manda-o a uma pessoa;
 *   · a pessoa **clica de onde estiver** — e o IP que interessa é o dela, medido no instante do
 *     clique, porque é ela que está a pedir que aquele aparelho entre;
 *   · o sistema autoriza **aquele** aparelho, e só ele.
 *
 * **Nenhum registo de acessos é preciso.** Não há histórico de quem andou onde: há um link que
 * alguém abriu, para pedir que aquele aparelho entrasse. O IP existe como **prova do que foi
 * autorizado**, e não como vigilância.
 *
 * ── O MECANISMO NÃO SE INVENTA ───────────────────────────────────────────────────────────────
 *
 * É o que já existe em `segredo.js`, e é o que ela pediu por palavras: «a gente vai usar o mesmo
 * mecanismo que já temos pensado […] para disparar para aluno. É o que a gente já usa com o
 * consultor.» Mesmo `novoToken()`, mesmo `hashDoToken()` (o KV guarda **só o hash**), mesmo
 * `validadeDe()`. O que este módulo acrescenta é o **registo** e as suas regras.
 *
 * ── AS QUATRO DECISÕES, E ELAS MUDARAM A 10/12/2026 ──────────────────────────────────────────
 *
 * A primeira versão deste ficheiro recomendava **uso único** (D3) e **sete dias** (D4). Ela testou
 * o link e a resposta veio pela experiência, não pela opinião:
 *
 *   «Sabe aquele teste que você me pediu para fazer no iPhone? […] a minha resposta à sua pergunta,
 *    a vida do link, é a opção dois. Serve a família, permanente até quatro aparelhos por aluno.
 *    Código em cada novo.»
 *
 * E o argumento que decide é o que o teste mostrou sem querer: o mesmo link aberto uma segunda vez
 * dizia «já foi usado». Está certo para um link de um aparelho — e é a coisa errada para uma mãe e
 * um pai, que têm dois telemóveis e um filho.
 *
 * **D3' — o link serve a FAMÍLIA, com quatro aparelhos.** Não é um link por aparelho: é um link por
 * aluno, e o que conta são as vagas. Quem abre num aparelho novo gasta uma; quem volta no mesmo não
 * gasta nenhuma.
 *
 * **D4' — não há prazo.** A §5.2 do `PLANO-DOS-RELATORIOS.md` já o dizia para o link do aluno — «o do
 * aluno não [é temporário]… ele vai passar a ter acesso ali da primeira vez» —, e o mesmo vale para
 * o aparelho: o relatório não é um documento que se emite, é um lugar que se atualiza. Sem prazo, a
 * **revogação** deixa de ser rede de segurança e passa a ser a única porta de fecho.
 *
 * **D9 — o link é ANCORADO NA ALUNA.** Palavras dela: «tem que ancorar em Aluna, porque a aluna ela
 * pode estar em mais de uma turma, mais de um professor, mais de uma modalidade. E aí vai ancorar em
 * aluna turma, mas em aluna sim.» Um link que autoriza um aparelho sem dizer de quem é o relatório
 * foi exatamente o defeito que o teste dela mostrou: abriu, e do outro lado não havia ninguém.
 *
 * **D10 — o código de seis dígitos, em cada aparelho novo.** A §10.4 do plano dos relatórios já o
 * tinha decidido («junto com o link»), e a medição de 09/12 fechou a metade que faltava: **o cookie
 * guarda**, portanto o código pede-se **uma vez por aparelho** e não em cada abertura.
 *
 * A regra da medição fica escrita porque é ela que este ficheiro respeita: **o código é o portão; o
 * cookie é a porta giratória.** Nada aqui decide deixar entrar por causa de um cookie; o cookie só
 * evita pedir o código outra vez. Se ele faltar, pede-se o código — chatice, não avaria.
 *
 * ── ESTE MÓDULO É PURO ───────────────────────────────────────────────────────────────────────
 *
 * Não lê KV, não fala com a rede, não conhece página. Recebe um registo e devolve outro. O token,
 * esse, **nunca é conhecido aqui** — o chamador gera-o, calcula o hash e passa-o; o módulo só sabe
 * comparar. É a garantia de que um registo lido do KV não abre porta nenhuma.
 */

const segredo = require('./segredo.js');

/**
 * O ÂMBITO — o quarto, e é ele que faz a separação ser REAL.
 *
 * O `hashDoToken` inclui o âmbito no texto hasheado. Portanto um token de `visita` (o link do
 * consultor) **não confere** num registo de `liberacao`, mesmo que os dois tenham sido gerados pelo
 * mesmo `segredo.novoToken()`. Sem isto, a separação seria uma convenção de nomes; com isto, é
 * aritmética — e a prova mede a negativa.
 */
const AMBITO = 'liberacao';

/** Quatro aparelhos por aluna — a decisão de 09/12, mantida a 10/12. Ver D3'. */
const APARELHOS_POR_ALUNA = 4;

/** O código tem seis dígitos. Ver D10 e a §10.4 do `PLANO-DOS-RELATORIOS.md`. */
const DIGITOS_DO_CODIGO = 6;

/** Dez tentativas de código por link, e depois uma parede. Ver a nota em `abrir`. */
const MAXIMO_DE_TENTATIVAS = 10;

/** O tecto de vagas de uma escola. Quatro é a decisão de 09/12 por aluno; a escola tem uma lista. */
const MAXIMO_DE_ACESSOS = 200;

/** O tecto de registos guardados, para o KV não crescer sem fim. */
const MAXIMO_DE_REGISTOS = 400;

function limpar(valor, tecto) {
  const t = String(valor == null ? '' : valor).replace(/\s+/g, ' ').trim();
  return t.length > tecto ? t.slice(0, tecto) : t;
}

/**
 * O E-MAIL, COM A MESMA FORMA DO CADASTRO: uma arroba, texto de cada lado, um ponto no domínio.
 *
 * Não se copia a expressão do `cadastro-da-escola.js` porque este módulo é puro e não quer carregar
 * o cadastro inteiro — mas a forma é a mesma, e a prova mede os casos que interessam (sem arroba,
 * sem ponto, com espaço).
 */
function emailPlausivel(valor) {
  const t = String(valor == null ? '' : valor).trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t);
}

/**
 * O TELEFONE, SEM ADIVINHAR PAÍS.
 *
 * O sistema é brasileiro e a pessoa pode estar em qualquer sítio; o que se guarda é o que ela
 * escreveu, com os dígitos contados. **Não se normaliza para E.164**, e é deliberado: normalizar
 * exigiria adivinhar o país quando ele não vem, e um telefone inventado manda a mensagem para outra
 * pessoa. Guarda-se como veio, e o envio decide.
 */
function telefonePlausivel(valor) {
  const digitos = String(valor == null ? '' : valor).replace(/\D/g, '');
  return digitos.length >= 10 && digitos.length <= 15;
}

/**
 * O ID DE UM ACESSO — `acesso-<instante>-<4 hex>`, e o sufixo **não é enfeite**.
 *
 * A primeira versão era `acesso-<instante>` e partia o sistema em silêncio: **dois links criados no
 * mesmo milissegundo recebiam o mesmo id**, e `revogarLink` acha o acesso *pelo id* — portanto
 * revogar um revogaria o outro, ou o primeiro que aparecesse na lista. Foi a 10/12, ao escrever a
 * prova, que o caso apareceu: três links criados no mesmo instante de teste, três ids iguais.
 *
 * O prefixo continua a ordenar como texto e a dizer quando, que era a razão do formato; o sufixo
 * garante o que um id tem de garantir.
 */
function novoId(quando) {
  const iso = String(quando || new Date().toISOString());
  const bytes = new Uint8Array(2);
  globalThis.crypto.getRandomValues(bytes);
  let s = '';
  for (const b of bytes) s += b.toString(16).padStart(2, '0');
  return 'acesso-' + iso.replace(/[:.]/g, '-') + '-' + s;
}

/**
 * CRIA UM REGISTO DE ACESSO. O token NÃO nasce aqui — nasce no chamador.
 *
 * Devolve `{ ok, registo }` ou `{ ok: false, erros: [{ campo, erro }] }`. Os dados obrigatórios são
 * os que ela pediu — **nome completo, e-mail e telefone** de quem vai usar o aparelho — e mais dois,
 * que nasceram do teste de 10/12: **a aluna** (o `id` dela e o apelido, para o painel poder dizer de
 * quem é) e o **hash do código**.
 *
 * `ctx.hash` é o que o chamador calculou com `segredo.hashDoToken(AMBITO, token)`. **Sem hash não
 * há registo:** um acesso que não se pode conferir é um acesso que não existe, e guardá-lo sem hash
 * seria guardar uma linha que nunca abre nada — pior do que recusar. O mesmo vale para o código.
 *
 * `ctx.aluna` é o par `{ id, apelido }` resolvido **pelo chamador**, a partir do CPF. O CPF não entra
 * no registo: é a chave com que ela encontra a aluna, não um dado que o link carregue.
 */
function criar(corpo, contexto) {
  const p = corpo && typeof corpo === 'object' ? corpo : {};
  const ctx = contexto && typeof contexto === 'object' ? contexto : {};
  const erros = [];

  const nome = limpar(p.nome, 120);
  if (nome.length < 3) {
    erros.push({ campo: 'nome', erro: 'escreva o nome completo da pessoa — é por ele que se sabe a quem se deu o acesso' });
  }

  const email = limpar(p.email, 160).toLowerCase();
  if (!email) erros.push({ campo: 'email', erro: 'o e-mail é obrigatório — é por ele que o link vai' });
  else if (!emailPlausivel(email)) erros.push({ campo: 'email', erro: '«' + email + '» não parece um e-mail' });

  const telefone = limpar(p.telefone, 40);
  if (!telefone) erros.push({ campo: 'telefone', erro: 'o telefone é obrigatório — é por ele que o link vai' });
  else if (!telefonePlausivel(telefone)) erros.push({ campo: 'telefone', erro: '«' + telefone + '» não parece um telefone (10 a 15 dígitos)' });

  const escola = limpar(ctx.escola, 60);
  if (!escola) erros.push({ campo: 'escola', erro: 'o acesso não sabe de que escola é — falta o `env.ESCOLA_SLUG`' });

  const aluna = alunaDoContexto(ctx.aluna);
  if (!aluna) {
    erros.push({ campo: 'aluna', erro: 'o acesso não sabe de que aluna é — sem ela o link abriria um relatório que não existe' });
  }

  const hash = limpar(ctx.hash, 128);
  if (!hash) erros.push({ campo: 'hash', erro: 'o link nasceu sem hash — não foi guardado nada' });

  const codigoHash = limpar(ctx.codigoHash, 128);
  if (!codigoHash) erros.push({ campo: 'codigo', erro: 'o link nasceu sem código — a §10.4 do plano dos relatórios exige-o' });

  if (erros.length) return { ok: false, erros };

  const em = String(ctx.quando || new Date().toISOString());
  return {
    ok: true,
    registo: {
      id: novoId(em),
      escola,
      aluna,
      pessoa: { nome, email, telefone },
      motivo: limpar(p.motivo, 200) || null,
      tokenHash: hash,
      codigoHash,
      criadoEm: em,
      aparelhos: [],
      revogadoEm: null,
      historico: [{ em, o: 'criado' }],
    },
  };
}

/** O par `{ id, apelido }`, normalizado — ou `null` quando não há aluna que chegue. */
function alunaDoContexto(bruta) {
  const a = bruta && typeof bruta === 'object' ? bruta : {};
  const id = limpar(a.id, 80);
  const apelido = limpar(a.apelido, 60);
  if (!id) return null;
  return { id, apelido: apelido || '' };
}

/**
 * O ESTADO DE UM REGISTO, do ponto de vista de quem clica no link.
 *
 * Devolve `{ estado }`, e o estado é um só destes — é a interface que decide o que dizer:
 *
 *   · `revogado`    — ela revogou; a frase diz **quando**, e manda pedir outro;
 *   · `cheio`       — os quatro aparelhos estão gastos; a frase diz a quem pedir;
 *   · `valido`      — pronto a usar;
 *   · `inexistente` — não há registo com este hash (e NÃO se diz se existe noutro sítio).
 *
 * **NÃO HÁ `expirado`, e é a decisão de 10/12.** O prazo saiu (D4'), e com ele o estado. Um registo
 * que nunca expira não tem essa linha para mostrar — inventá-la seria guardar um facto que o
 * sistema não tem.
 *
 * **A ORDEM É A REGRA:** revogado antes de cheio (um acesso revogado depois de cheio diz «revogado»,
 * porque foi isso que ela fez), e `inexistente` nunca revela nada.
 */
function estadoDoRegisto(registo) {
  if (!registo) return { estado: 'inexistente' };
  if (registo.revogadoEm) return { estado: 'revogado', em: registo.revogadoEm };
  if (aparelhosDe(registo).length >= APARELHOS_POR_ALUNA) return { estado: 'cheio' };
  return { estado: 'valido' };
}

/** Os aparelhos de um registo, normalizados — nunca `null`, nunca `undefined`. */
function aparelhosDe(registo) {
  const a = registo && registo.aparelhos;
  return (Array.isArray(a) ? a : []).filter((x) => x && x.id);
}

/**
 * ABRE O LINK — e é o único sítio onde um IP é escrito neste sistema.
 *
 * `pedido` traz o que o chamador mediu e o que o navegador mandou:
 *   · `rede`     — `{ ip, asn, colo, pais }`, do pedido HTTP. **Obrigatório para um aparelho novo**: sem
 *                  ele não há o que autorizar, e um «aberto» sem rede diria que alguém entrou sem se
 *                  saber de onde — que é a única coisa que este mecanismo existe para saber;
 *   · `aparelho` — o id que veio do cookie, quando veio;
 *   · `codigoHash` — o hash do código que a pessoa digitou, calculado pelo chamador com
 *                  `hashDoCodigo`. O módulo **compara**, não calcula: um registo lido do KV não
 *                  abre porta nenhuma.
 *
 * **A ORDEM, e cada passo tem um porquê:**
 *
 *   1. o registo está revogado ou não existe → recusa, e a frase é a dela;
 *   2. o aparelho **já está na lista** → entra sem código. É a porta giratória: o código pede-se uma
 *      vez por aparelho, não em cada abertura;
 *   3. aparelho novo **sem código** → `precisa-codigo`: a página mostra o formulário;
 *   4. código que não confere → `codigo-errado`, e não se conta a vaga;
 *   5. as quatro vagas gastas → `cheio`. **Depois** do código e não antes: dizer a um estranho que a
 *      página está cheia é contar-lhe o estado de uma conta que não é dele;
 *   6. sem endereço de rede → `sem-rede`, e não se grava nada.
 *
 * Devolve `{ ok, registo, aparelho, novo }` ou `{ ok: false, estado }`. Nunca devolve o token nem o
 * hash do token — quem tem o hash não abre nada.
 */
function abrir(registo, pedido, quando) {
  const p = pedido && typeof pedido === 'object' ? pedido : {};
  const rede = p.rede && typeof p.rede === 'object' ? p.rede : {};
  const ip = limpar(rede.ip, 64);

  const visto = estadoDoRegisto(registo);
  if (visto.estado !== 'valido' && visto.estado !== 'cheio') {
    return { ok: false, estado: visto.estado, visto };
  }

  const aparelhos = aparelhosDe(registo);
  const conhecido = limpar(p.aparelho, 64);
  if (conhecido) {
    const achado = aparelhos.find((a) => a.id === conhecido);
    /* UM APARELHO CONHECIDO ENTRA MESMO QUE A LISTA ESTEJA CHEIA — ele já gastou a vaga dele, e
     * recusá-lo seria expulsar quem já estava dentro. */
    if (achado) return { ok: true, novo: false, aparelho: achado.id, registo };
  }

  const calculado = limpar(p.codigoHash, 128);
  if (!calculado) return { ok: false, estado: 'precisa-codigo' };

  /* AS TENTATIVAS CONTAM, e o tecto existe por uma razão que só se vê de fora: o código tem seis
   * dígitos, e quem tem o link pode tentar. Um milhão de hipóteses a um pedido por segundo é uma
   * tarde; dez tentativas e um bloqueio são uma parede. O contador **reseta** quando o código
   * confere, para que um erro de dedo não persiga a família para sempre. */
  const tentativas = Number(registo.tentativas) || 0;
  if (tentativas >= MAXIMO_DE_TENTATIVAS) {
    return { ok: false, estado: 'codigo-bloqueado', quantas: tentativas };
  }
  if (calculado !== String(registo.codigoHash || '')) {
    return {
      ok: false,
      estado: 'codigo-errado',
      quantas: tentativas + 1,
      /* O REGISTO VOLTA COM O CONTADOR PARA O CHAMADOR GRAVAR. Sem isto o número não persistiria e
       * o tecto seria decoração. */
      registo: Object.assign({}, registo, { tentativas: tentativas + 1 }),
    };
  }

  if (aparelhos.length >= APARELHOS_POR_ALUNA) {
    return { ok: false, estado: 'cheio', quantos: aparelhos.length };
  }

  if (!ip) {
    return {
      ok: false, estado: 'sem-rede',
      erro: 'não foi possível ler o endereço de rede deste pedido — sem ele não há o que autorizar',
    };
  }

  const em = String(quando || new Date().toISOString());
  const novo = {
    id: idDoAparelho(),
    em,
    /* A REDE FICA, e é o único dado de rede do sistema. Fica com o IP porque é a prova do que foi
     * autorizado — «este aparelho, neste endereço, a partir de hoje». Sem o IP, o registo diria que
     * alguém entrou e não diria de onde, e a autorização não teria o que autorizar. */
    ip,
    asn: Number.isFinite(Number(rede.asn)) ? Number(rede.asn) : null,
    colo: limpar(rede.colo, 8) || null,
    pais: limpar(rede.pais, 8) || null,
  };

  return {
    ok: true,
    novo: true,
    aparelho: novo.id,
    registo: Object.assign({}, registo, {
      aparelhos: aparelhos.concat([novo]),
      /* O CONTADOR DE TENTATIVAS RESETA NO SUCESSO — quem acertou não continua a ser castigado por
       * se ter enganado a escrever. */
      tentativas: 0,
      historico: (Array.isArray(registo.historico) ? registo.historico.slice() : [])
        .concat([{ em, o: 'aparelho', aparelho: novo.id }]),
    }),
  };
}

/**
 * TIRA UM APARELHO DA LISTA — o gesto que a §10.4 chama «remover», e que não é «atualizar».
 *
 * A regra é dela: «Nesse caso não existe atualização. É o mesmo. Não tem atualizar. É sempre um
 * novo. É sempre incluir ou remover.» Portanto remover apaga a vaga e **acrescenta um elo** ao
 * histórico: o aparelho saiu, e sai com data.
 *
 * Devolve `{ ok, mudou, registo }`. Tirar um aparelho que não está lá não é erro nem mudança.
 */
function removerAparelho(registo, id, quando) {
  if (!registo) return { ok: false, erro: 'não há acesso com este id' };
  const alvo = limpar(id, 64);
  if (!alvo) return { ok: false, erro: 'falta o id do aparelho' };
  const antes = aparelhosDe(registo);
  const depois = antes.filter((a) => a.id !== alvo);
  if (depois.length === antes.length) return { ok: true, mudou: false, registo };
  const em = String(quando || new Date().toISOString());
  return {
    ok: true,
    mudou: true,
    registo: Object.assign({}, registo, {
      aparelhos: depois,
      historico: (Array.isArray(registo.historico) ? registo.historico.slice() : [])
        .concat([{ em, o: 'aparelho-removido', aparelho: alvo }]),
    }),
  };
}

/**
 * REVOGA — e a revogação é o que torna o mecanismo seguro de verdade.
 *
 * **Revogar um acesso já usado não apaga o que aconteceu:** o `abertoEm` e a `redeDoAcesso` ficam, e
 * o `revogadoEm` acrescenta-se. Um registo revogado conta as duas coisas — «foi autorizado em tal
 * dia, e deixou de o ser neste» —, e é isso que se quer poder ler seis meses depois.
 *
 * Revogar duas vezes não é erro nem mudança: devolve `{ ok: true, mudou: false }`, pela mesma razão
 * do `mudarEstado` dos chamados — um clique duplo não deve encher o histórico de elos vazios.
 */
function revogar(registo, quando, motivo) {
  if (!registo) return { ok: false, erro: 'não há acesso com este id' };
  if (registo.revogadoEm) return { ok: true, mudou: false, registo };
  const em = String(quando || new Date().toISOString());
  const elo = { em, o: 'revogado' };
  const limpo = limpar(motivo, 200);
  if (limpo) elo.nota = limpo;
  return {
    ok: true,
    mudou: true,
    registo: Object.assign({}, registo, {
      revogadoEm: em,
      historico: (Array.isArray(registo.historico) ? registo.historico.slice() : []).concat([elo]),
    }),
  };
}

/**
 * O CPF MASCARADO — o único jeito de ele aparecer numa tela (10/12/2026).
 *
 * «o CPF é um dado sensível […] ele vai mostrar os três primeiros dígitos e os três últimos
 * dígitos […] os do meio vêm com um X ou asterisco.»
 *
 * E a razão de ele aparecer é operacional, não decorativa: quem pede o acesso precisa de
 * **distinguir** quatro «Maria Júlia», e o CPF é o que as distingue. Mascarado, ele distingue sem
 * entregar o número — que continua a não ser consultável em sítio nenhum deste sistema.
 *
 * Um CPF com menos de seis dígitos não tem «três primeiros e três últimos»: mostra-se tudo tapado,
 * em vez de deixar adivinhar o resto. Um registo antigo com o campo estragado não pode ser a razão
 * de um número sair inteiro.
 */
function mascararCpf(valor) {
  const digitos = String(valor == null ? '' : valor).replace(/\D/g, '');
  if (!digitos) return '';
  if (digitos.length < 6) return '***.***.***-**';
  const primeiros = digitos.slice(0, 3);
  const ultimos = digitos.slice(-3);
  return primeiros + '.***.***-' + ultimos;
}

/**
 * O ID DE UM APARELHO — 32 hex do CSPRNG, pela mesma razão do token: um id adivinhável seria um
 * código que não se pede. É ele que vai no cookie depois de o código conferir.
 */
function idDoAparelho() {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  let s = '';
  for (const b of bytes) s += b.toString(16).padStart(2, '0');
  return s;
}

/**
 * O CÓDIGO DE SEIS DÍGITOS — gerado aqui, mostrado **uma vez** ao lado do link, e guardado só em
 * hash.
 *
 * **O ZERO À ESQUERDA CONTA.** `String(7).padStart(6,'0')` é `000007`, e não `7`: um código que
 * perdesse os zeros deixaria de ter seis dígitos, e a pessoa digitaria o que recebeu.
 *
 * O módulo de 1 000 000 sobre 32 bits enviesa menos de 0,02% — e um viés de 0,02% num código que
 * vale uma vez, ao lado de um link de 128 bits, não é o problema deste desenho.
 */
function novoCodigo() {
  const bytes = new Uint8Array(4);
  globalThis.crypto.getRandomValues(bytes);
  const n = (((bytes[0] << 24) >>> 0) ^ (bytes[1] << 16) ^ (bytes[2] << 8) ^ bytes[3]) >>> 0;
  return String(n % 1000000).padStart(DIGITOS_DO_CODIGO, '0');
}

/**
 * O HASH DO CÓDIGO — e ele é **salgado com o hash do token**.
 *
 * Sem essa mistura, o hash de seis dígitos seria um dicionário de um milhão de linhas: quem lesse o
 * KV teria o código de toda a gente numa folha de cálculo. Com ela, é preciso o token **e** o
 * registo para o atacar — e quem tem o token não precisa do código.
 *
 * Usa o mesmo `hashDoToken` do `segredo.js`, e não uma função nova: o texto hasheado passa a ser
 * `lastro/liberacao/<hash do token>:<código>`, e a aritmética continua a ser a da casa.
 */
async function hashDoCodigo(tokenHash, codigo) {
  const t = limpar(tokenHash, 128);
  const c = String(codigo == null ? '' : codigo).replace(/\D/g, '');
  if (!t || c.length !== DIGITOS_DO_CODIGO) return '';
  return segredo.hashDoToken(AMBITO, t + ':' + c);
}

/**
 * A FRASE QUE A PESSOA LÊ, por estado — e nenhuma delas é técnica.
 *
 * Escritas para quem recebeu um link no WhatsApp e não sabe o que é o Sistema Lastro. Nenhuma diz
 * «token», «hash», «IP» ou «404».
 */
const FRASES = {
  valido: 'Este aparelho está autorizado a abrir o Sistema Lastro.',
  'precisa-codigo': 'Digite o código de seis dígitos que veio junto com o link.',
  'codigo-errado': 'O código não confere. Confira na mensagem que recebeu e tente outra vez.',
  'codigo-bloqueado': 'O código foi pedido errado vezes demais. Peça um link novo à escola.',
  cheio: 'Esta página já abriu em 4 aparelhos. Peça à escola para liberar mais um.',
  revogado: 'Este acesso foi desativado pela escola. Se precisar de entrar outra vez, peça um link novo.',
  inexistente: 'Este link não existe. Confira se copiou o endereço inteiro, ou peça um novo à escola.',
  'sem-rede': 'Não foi possível completar a liberação. Tente outra vez pelo mesmo aparelho.',
};

function fraseDoEstado(estado) {
  return FRASES[estado] || FRASES.inexistente;
}

/**
 * QUANTOS APARELHOS ESTÃO AUTORIZADOS — o número que a escola vê, e o que impede a lista de
 * crescer em silêncio.
 *
 * **MUDOU A 10/12, e o número quer dizer outra coisa.** Antes contava *links que alguém abriu*;
 * agora conta **aparelhos**. Um link criado e nunca aberto continua a não ocupar nada — mas um link
 * aberto num telemóvel e depois noutro ocupa **dois**, porque são dois aparelhos autorizados. Era a
 * confusão que o «já foi usado» escondia: dois aparelhos, um link, e um número que dizia «1».
 */
function aparelhosAutorizados(lista) {
  const arr = Array.isArray(lista) ? lista : [];
  return arr.reduce((n, a) => n + (a && !a.revogadoEm ? aparelhosDe(a).length : 0), 0);
}

/** Quantas vagas sobram numa aluna, dado o acesso dela (ou `null` quando ainda não há). */
function vagasLivres(registo) {
  if (!registo || registo.revogadoEm) return APARELHOS_POR_ALUNA;
  return Math.max(0, APARELHOS_POR_ALUNA - aparelhosDe(registo).length);
}

module.exports = {
  AMBITO,
  APARELHOS_POR_ALUNA,
  DIGITOS_DO_CODIGO,
  MAXIMO_DE_TENTATIVAS,
  MAXIMO_DE_ACESSOS,
  MAXIMO_DE_REGISTOS,
  FRASES,
  emailPlausivel,
  telefonePlausivel,
  novoId,
  novoCodigo,
  mascararCpf,
  idDoAparelho,
  hashDoCodigo,
  criar,
  alunaDoContexto,
  aparelhosDe,
  estadoDoRegisto,
  abrir,
  removerAparelho,
  revogar,
  fraseDoEstado,
  aparelhosAutorizados,
  vagasLivres,
  vagasOcupadas: aparelhosAutorizados,
};

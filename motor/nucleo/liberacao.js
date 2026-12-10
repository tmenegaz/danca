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
 * ── AS DUAS DECISÕES QUE ESTE FICHEIRO TOMA, E SÃO AS RECOMENDADAS EM §10 ────────────────────
 *
 * **D3 — o link serve UMA vez.** Abrir duas vezes não acrescenta vagas. Um link que servisse
 * enquanto não expirasse seria uma rede inteira a entrar por um telefone emprestado, e ninguém
 * saberia quantos aparelhos já passaram por ele.
 *
 * **D4 — o prazo é SETE dias**, contra os trinta da visita do consultor. A diferença não é
 * arbitrária: uma visita espera uma decisão da escola; um link de acesso espera **um clique** no
 * WhatsApp que a pessoa acabou de receber. Sete dias é folga larga para isso, e curto para um link
 * esquecido num telefone emprestado.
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

/** Sete dias. Ver D4 no cabeçalho. */
const DIAS_DE_VALIDADE = 7;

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
 * O ID DE UM ACESSO — `acesso-<instante>`, como o do chamado, e pela mesma razão: ordena-se como
 * texto e diz quando, sem ir ao registo.
 */
function novoId(quando) {
  const iso = String(quando || new Date().toISOString());
  return 'acesso-' + iso.replace(/[:.]/g, '-');
}

/**
 * CRIA UM REGISTO DE ACESSO. O token NÃO nasce aqui — nasce no chamador.
 *
 * Devolve `{ ok, registo }` ou `{ ok: false, erros: [{ campo, erro }] }`. Os três dados são
 * obrigatórios, e são os que ela pediu: **nome completo, e-mail e telefone**.
 *
 * `ctx.hash` é o que o chamador calculou com `segredo.hashDoToken(AMBITO, token)`. **Sem hash não
 * há registo:** um acesso que não se pode conferir é um acesso que não existe, e guardá-lo sem hash
 * seria guardar uma linha que nunca abre nada — pior do que recusar.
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

  const hash = limpar(ctx.hash, 128);
  if (!hash) erros.push({ campo: 'hash', erro: 'o link nasceu sem hash — não foi guardado nada' });

  if (erros.length) return { ok: false, erros };

  const em = String(ctx.quando || new Date().toISOString());
  return {
    ok: true,
    registo: {
      id: novoId(em),
      escola,
      pessoa: { nome, email, telefone },
      motivo: limpar(p.motivo, 200) || null,
      tokenHash: hash,
      criadoEm: em,
      expiraEm: segredo.validadeDe(em, DIAS_DE_VALIDADE),
      abertoEm: null,
      redeDoAcesso: null,
      revogadoEm: null,
      historico: [{ em, o: 'criado' }],
    },
  };
}

/**
 * O ESTADO DE UM REGISTO, do ponto de vista de quem clica no link.
 *
 * Devolve `{ estado }`, e o estado é um só destes cinco — é a interface que decide o que dizer:
 *
 *   · `revogado`    — ela revogou; a frase diz **quando**, e manda pedir outro;
 *   · `usado`       — já foi aberto **outra vez**; a frase diz quando e de que rede, e oferece um novo;
 *   · `expirado`    — passaram os sete dias;
 *   · `valido`      — pronto a usar;
 *   · `inexistente` — não há registo com este hash (e NÃO se diz se existe noutro sítio).
 *
 * **A ORDEM DESTAS VERIFICAÇÕES É A REGRA.** Revogado antes de usado (um acesso revogado depois de
 * usado diz «revogado», porque foi isso que ela fez); usado antes de expirado (o que aconteceu é
 * mais informativo do que o prazo que passou); e `inexistente` nunca revela nada.
 */
function estadoDoRegisto(registo, agora) {
  if (!registo) return { estado: 'inexistente' };
  const t = agora ? new Date(agora).getTime() : Date.now();

  if (registo.revogadoEm) return { estado: 'revogado', em: registo.revogadoEm };
  if (registo.abertoEm) return { estado: 'usado', em: registo.abertoEm, rede: registo.redeDoAcesso || null };

  const exp = new Date(registo.expiraEm).getTime();
  if (Number.isFinite(exp) && exp <= t) return { estado: 'expirado', em: registo.expiraEm };

  return { estado: 'valido' };
}

/**
 * ABRE O LINK — e é o único sítio onde um IP é escrito neste sistema.
 *
 * `rede` é o que o chamador mediu do pedido: `{ ip, asn, colo, pais }`. **O IP é obrigatório para
 * abrir**: sem ele não há o que autorizar, e um «aberto» sem rede seria um registo a dizer que
 * alguém entrou sem se saber de onde — que é a única coisa que este mecanismo existe para saber.
 *
 * Devolve `{ ok, registo }` ou `{ ok: false, estado }`, com o `estado` a ser o de `estadoDoRegisto`.
 * Nunca devolve o token, e nunca devolve o hash — quem tem o hash não abre nada.
 */
function abrir(registo, rede, quando) {
  const r = rede && typeof rede === 'object' ? rede : {};
  const ip = limpar(r.ip, 64);

  const visto = estadoDoRegisto(registo, quando);
  if (visto.estado !== 'valido') return { ok: false, estado: visto.estado, visto };
  if (!ip) {
    return {
      ok: false, estado: 'sem-rede',
      erro: 'não foi possível ler o endereço de rede deste pedido — sem ele não há o que autorizar',
    };
  }

  const em = String(quando || new Date().toISOString());
  return {
    ok: true,
    registo: Object.assign({}, registo, {
      abertoEm: em,
      /* A REDE FICA, e é o único dado de rede do sistema. Fica com o IP porque é a prova do que foi
       * autorizado — «este aparelho, neste endereço, a partir de hoje». Sem o IP, o registo diria
       * que alguém entrou e não diria de onde, e a autorização não teria o que autorizar. */
      redeDoAcesso: {
        ip,
        asn: Number.isFinite(Number(r.asn)) ? Number(r.asn) : null,
        colo: limpar(r.colo, 8) || null,
        pais: limpar(r.pais, 8) || null,
      },
      historico: (Array.isArray(registo.historico) ? registo.historico.slice() : []).concat([{ em, o: 'aberto' }]),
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
 * A FRASE QUE A PESSOA LÊ, por estado — e nenhuma delas é técnica.
 *
 * Escritas para quem recebeu um link no WhatsApp e não sabe o que é o Sistema Lastro. Nenhuma diz
 * «token», «hash», «IP» ou «404».
 */
const FRASES = {
  valido: 'Acesso liberado. Este aparelho já pode abrir o Sistema Lastro.',
  usado: 'Este link já foi usado. Se precisar de entrar de outro aparelho, peça um link novo à escola.',
  expirado: 'Este link expirou. Peça um link novo à escola.',
  revogado: 'Este acesso foi desativado pela escola. Se precisar de entrar outra vez, peça um link novo.',
  inexistente: 'Este link não existe. Confira se copiou o endereço inteiro, ou peça um novo à escola.',
  'sem-rede': 'Não foi possível completar a liberação. Tente outra vez pelo mesmo aparelho.',
};

function fraseDoEstado(estado) {
  return FRASES[estado] || FRASES.inexistente;
}

/**
 * QUANTAS VAGAS ESTÃO OCUPADAS — o número que a escola vê, e o que impede a lista de crescer em
 * silêncio.
 *
 * Conta os que **abriram** e não foram revogados: um link criado e nunca usado **não ocupa vaga**,
 * porque não autorizou aparelho nenhum. É a distinção que faz o número querer dizer alguma coisa.
 */
function vagasOcupadas(lista) {
  const arr = Array.isArray(lista) ? lista : [];
  return arr.filter((a) => a && a.abertoEm && !a.revogadoEm).length;
}

module.exports = {
  AMBITO,
  DIAS_DE_VALIDADE,
  MAXIMO_DE_ACESSOS,
  MAXIMO_DE_REGISTOS,
  FRASES,
  emailPlausivel,
  telefonePlausivel,
  novoId,
  criar,
  estadoDoRegisto,
  abrir,
  revogar,
  fraseDoEstado,
  vagasOcupadas,
};

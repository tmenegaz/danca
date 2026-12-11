'use strict';

/**
 * portao-de-rede.js — «este pedido veio da rede da escola?» — a REGRA, e só a regra (11/12/2026).
 *
 * ── O PEDIDO, E O QUE ELE NÃO É ─────────────────────────────────────────────────────────────────
 *
 * «A escola só entra pela rede autorizada, e a lista é mudada só por ela.» É a 0a do
 * `PLANO-DOS-RELATORIOS.md` §10 e a fase 8 do `PLANO-DO-CANAL-DE-CHAMADOS.md` — os dois planos
 * encontram-se exactamente aqui.
 *
 * **Este módulo não é a barreira.** A barreira é a senha, e continua a ser: o portão é HIGIENE,
 * e a §10.9 di-lo por palavras («se a escola estiver em CGNAT, o que a protege continua a ser a
 * senha, e não o IP»). O que ele fecha é o endereço de uma escola a quem o descobre — hoje
 * `/breu/` abre a qualquer um, medido a 09/12/2026.
 *
 * ── PORQUE É QUE A REGRA MORA AQUI, E NÃO NO SERVIDOR ──────────────────────────────────────────
 *
 * A mesma divisão do resto da casa: o núcleo decide (puro, provado sem bancada) e o servidor liga
 * (lê o KV, responde). Uma decisão que morasse em `acessos.js` não seria medida pelo
 * `provar-o-portao-da-rede`, e uma segunda cópia da regra divergiria no dia em que a primeira
 * mudasse.
 *
 * ── AS TRÊS DECISÕES QUE UMA LISTA OBRIGA, E CADA UMA CUSTA UMA ESCOLA ─────────────────────────
 *
 *   1. **lista vazia = aberta.** Uma escola que ainda não tem nenhuma rede autorizada funciona
 *      como funcionava. Fechar uma lista vazia seria fechar TODAS as escolas no dia do deploy —
 *      e o modo de falha clássico desta funcionalidade é a escola que se tranca a si própria
 *      (§8, «o cuidado que a 0a obriga»).
 *   2. **leitura que falhou = aberta**, e dita. É a mesma cautela do `sem vigenteDe` e do
 *      `senhaDoProfessorDaEscolaOk`: «não sei» não é «não». Uma leitura de KV que falha não é um
 *      pedido fora da rede, e fechar por causa dela seria derrubar uma escola por um soluço do
 *      armazenamento. **E é uma escolha, não um esquecimento** — o motivo vai na resposta para
 *      quem lê a prova.
 *   3. **sem endereço no pedido = fechada**, quando há lista. Aqui não há dúvida possível sobre o
 *      que fazer: um pedido sem `CF-Connecting-IP` não se pode dizer que veio da escola, e
 *      admiti-lo seria deixar entrar exactamente quem não se identificou.
 *
 * ── O QUE CONTA COMO «REDE DA ESCOLA» ─────────────────────────────────────────────────────────
 *
 * **Só a linha de espécie `casa`.** A lista `bastidores/<escola>/ips` tem duas espécies: a `casa`
 * (a rede da escola, escrita por esta funcionalidade) e o `aparelho` (a rede de onde alguém abriu
 * o link de um aluno, escrita pelo `acessos.abrirLink`). A segunda **não** autoriza a escola — se
 * autorizasse, abrir o link do relatório em casa do pai abriria o Estúdio a partir daquela casa, e
 * o portão deixaria de querer dizer o que diz. As duas espécies vivem na mesma chave porque é a
 * mesma lista de endereços da escola, e o expurgo é uma só; o que as separa é o `tipo`.
 */

/**
 * O ENDEREÇO NORMALIZADO — para que a mesma rede escrita de duas maneiras case consigo própria.
 *
 * **PORQUE É QUE ISTO EXISTE.** Um IPv6 tem uma forma longa (`2001:0db8:0000:...:0001`) e uma
 * forma curta com `::` (`2001:db8::1`), e as duas são O MESMO endereço. O `CF-Connecting-IP` pode
 * chegar numa e a lista ter sido escrita na outra — e a escola ficaria fora do próprio portão sem
 * ninguém ter mudado nada. Um IPv4 não tem duas formas; a normalização dele é a dos espaços e dos
 * colchetes, que é o que chega colado por engano.
 *
 * O `::ffff:1.2.3.4` (IPv4 escrito dentro de IPv6) é reduzido ao IPv4: é o mesmo endereço, e um
 * Cloudflare que o emitisse assim deixaria a rede da escola de fora sem se saber porquê.
 *
 * **O QUE NÃO SE NORMALIZA, de propósito:** não se faz match por PREFIXO. Autorizar uma faixa
 * `/24` de uma operadora autorizaria os vizinhos dela — o caso CGNAT, que a §10.9 aceita como
 * risco declarado, e não como funcionalidade.
 */
function normalizarRede(valor) {
  let t = String(valor == null ? '' : valor).trim().toLowerCase();
  if (!t) return '';
  t = t.replace(/^\[/, '').replace(/\]$/, '');
  t = t.split('%')[0].trim();
  if (!t) return '';

  const mapeado = /^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/.exec(t);
  if (mapeado) t = mapeado[1];

  if (t.indexOf(':') === -1) {
    const partes = t.split('.');
    if (partes.length !== 4) return t;
    const numeros = partes.map((p) => Number(p));
    if (numeros.some((x) => !Number.isInteger(x) || x < 0 || x > 255)) return t;
    return numeros.join('.');
  }

  const lados = t.split('::');
  if (lados.length > 2) return t;
  const daEsquerda = lados[0] ? lados[0].split(':').filter((x) => x !== '') : [];
  const daDireita = lados.length === 2 && lados[1] ? lados[1].split(':').filter((x) => x !== '') : [];
  const grupos = daEsquerda.concat(daDireita);
  if (grupos.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return t;
  const faltam = 8 - grupos.length;
  if (faltam < 0) return t;
  if (lados.length === 2 && faltam === 0) return t;
  if (lados.length === 1 && faltam !== 0) return t;
  const cheios = daEsquerda
    .concat(Array(Math.max(0, faltam)).fill('0'))
    .concat(daDireita)
    .map((g) => String(Number.parseInt(g, 16).toString(16)));
  return cheios.join(':');
}

/**
 * A FAMÍLIA DE UM ENDEREÇO — `ipv4`, `ipv6`, ou vazio.
 *
 * Serve à página e à prova, e não à decisão: a decisão compara chaves (ver `chaveDaRede`), e uma
 * família é uma coisa que se MOSTRA — «esta escola só tem IPv6 autorizado» é a frase que evita o
 * próximo susto.
 */
function familiaDaRede(valor) {
  const t = normalizarRede(valor);
  if (!t) return '';
  return t.indexOf(':') === -1 ? 'ipv4' : 'ipv6';
}

/**
 * A CHAVE DE COMPARAÇÃO — e aqui está a decisão que faz a autorização durar (11/12/2026).
 *
 * ── O QUE ACONTECEU, e foi ela a vivê-lo ───────────────────────────────────────────────────────
 *
 * «Autorizou com o IPv6 `2804:14d:3e89:8136:2222:3ef3:d1ba:c814`.» A rede da casa dela tem as duas
 * famílias — o IPv4 que ela leu (`86.223.243.1`) e um IPv6 —, e o navegador escolheu IPv6. O IPv4
 * estava autorizado e a escola fechou-se na mesma: o pedido chegou por uma família e a lista tinha
 * a outra. Não era um erro de quem escreveu o endereço; era o sistema a comparar coisas que não se
 * comparam.
 *
 * ── E A COMPARAÇÃO EXACTA DE UM IPv6 NÃO DURA ─────────────────────────────────────────────────
 *
 * Um IPv6 de cliente tem duas metades: o **prefixo de rede** (os primeiros 64 bits, atribuídos
 * pela operadora) e o **identificador de interface** (os últimos 64). Com *privacy extensions*
 * (RFC 4941) — que o Windows, o macOS, o Android e o iOS usam por omissão —, a segunda metade
 * **muda sozinha**, de horas em horas ou a cada reinício. Autorizar o endereço inteiro seria uma
 * autorização que se desfaz sozinha no dia seguinte, e o sintoma seria sempre o mesmo: «fechou
 * outra vez, e eu não mexi em nada».
 *
 * **A REDE DE UM IPv6 É O /64.** É a unidade que a operadora atribui a um assinante, e é o que se
 * compara aqui. É a mesma conta que qualquer firewall doméstico faz, e não alarga além da casa.
 *
 * ── O QUE NÃO SE FAZ, e porquê ────────────────────────────────────────────────────────────────
 *
 * **No IPv4 continua a comparação EXACTA.** Alargar um IPv4 a `/24` autorizaria os vizinhos da
 * operadora — é o caso CGNAT, que a §10.9 do plano aceita como risco declarado e **não** como
 * funcionalidade. Um `/24` de IPv4 não é «a rede da escola»: é «a faixa da operadora naquele
 * bairro». A diferença entre as duas famílias não é gosto, é topologia: um `/64` de IPv6 é de um
 * assinante; um `/24` de IPv4 é de centenas.
 *
 * A consequência está dita na página do painel: uma escola que só tenha IPv6 autorizado recusa os
 * pedidos que cheguem por IPv4, e é por isso que a página conta as famílias e o avisa.
 */
function chaveDaRede(valor) {
  const t = normalizarRede(valor);
  if (!t) return '';
  if (t.indexOf(':') === -1) return t;
  const grupos = t.split(':');
  return grupos.slice(0, 4).join(':') + '::/64';
}

/**
 * AS LINHAS QUE AUTORIZAM A ESCOLA — só as `casa`, e só as que têm endereço.
 *
 * Uma linha sem `rede` não autoriza nada: é um registo estragado, e um registo estragado não é uma
 * autorização. Não se inventa a rede a partir do `nome` nem do `desde`.
 */
function casasDaLista(lista) {
  return (Array.isArray(lista) ? lista : [])
    .filter((l) => l && l.tipo === 'casa' && normalizarRede(l.rede))
    .map((l) => Object.assign({}, l, {
      rede: normalizarRede(l.rede),
      chave: chaveDaRede(l.rede),
      familia: familiaDaRede(l.rede),
    }));
}

/**
 * A DECISÃO. `{ passa, motivo }`, e o motivo é lido pela prova e pela página do painel.
 *
 * `leu` é o que separa «a lista está vazia» de «não se conseguiu ler a lista»: as duas deixam
 * passar, e são coisas diferentes — a primeira é um estado da escola, a segunda é uma limitação de
 * leitura. Confundi-las faria o painel dizer «sem redes autorizadas» a uma escola que tem três e
 * cuja leitura falhou.
 */
function decidir({ lista, leu, ip } = {}) {
  if (leu === false) return { passa: true, motivo: 'sem-leitura', casas: 0 };
  const casas = casasDaLista(lista);
  if (!casas.length) return { passa: true, motivo: 'sem-lista', casas: 0 };
  const aqui = normalizarRede(ip);
  if (!aqui) return { passa: false, motivo: 'sem-endereco', casas: casas.length };
  const chaveAqui = chaveDaRede(aqui);
  if (casas.some((l) => l.chave === chaveAqui)) {
    return { passa: true, motivo: 'da-casa', casas: casas.length, familia: familiaDaRede(aqui) };
  }
  return { passa: false, motivo: 'fora-da-lista', casas: casas.length, familia: familiaDaRede(aqui) };
}

/**
 * A LINHA DA CASA — o que se escreve no acto da criação da escola (§10.8).
 *
 * «A escola nasce com o IP de quem a criou, capturado, e não perguntado» — ela não sabe o seu IP, e
 * é verdade. O primeiro endereço é um FACTO do acto, como a data: o mesmo princípio do resto do
 * sistema, o dado vem do acto que o produziu.
 *
 * O `origem` diz como a linha nasceu (`criacao`, `painel`), e existe pela mesma razão do
 * `pessoas`/`acesso` das linhas de aparelho: seis meses depois, «porque é que este endereço está
 * autorizado?» tem de ter resposta dentro do registo.
 *
 * Devolve `null` quando não há endereço — e quem escreve não escreve nada. Uma linha com `rede: ''`
 * seria uma autorização que não autoriza, e pior: contaria como lista não vazia e fecharia a escola.
 */
function linhaDaCasa({ ip, quando, origem, asn, org, pais, nota } = {}) {
  const rede = normalizarRede(ip);
  if (!rede) return null;
  const linha = {
    rede,
    tipo: 'casa',
    desde: String(quando || new Date().toISOString()),
    expiraEm: null,
    origem: String(origem || 'criacao'),
  };
  if (asn != null && Number.isFinite(Number(asn))) linha.asn = Number(asn);
  if (org) linha.org = String(org).slice(0, 120);
  if (pais) linha.pais = String(pais).slice(0, 8);
  if (nota) linha.nota = String(nota).slice(0, 200);
  return linha;
}

module.exports = { normalizarRede, familiaDaRede, chaveDaRede, casasDaLista, decidir, linhaDaCasa };

'use strict';

/**
 * rede-do-pedido.js — o endereço de quem clicou, lido UMA vez (10/12/2026; mudou de casa a
 * 11/12/2026, sem mudar de regra).
 *
 * ── PORQUE É QUE ELE SAIU DA PONTE ─────────────────────────────────────────────────────────────
 *
 * Nasceu em `motor/servidor/producao.js`, e a razão de ali estar continua verdadeira: **o motor
 * não sabe de onde veio um pedido** — `CF-Connecting-IP` e `request.cf` são preenchidos pela
 * Cloudflare no pedido que chega, e a fronteira é o único sítio que os vê. Um IP inventado dentro
 * do núcleo seria uma ficção com aparência de medida.
 *
 * O que mudou a 11/12/2026 foi o SEGUNDO chamador: a criação da escola, no painel da raiz, tem de
 * capturar o endereço de quem a criou (a 0a, §10.8). O painel é outro Worker, e obrigá-lo a
 * carregar a ponte inteira — com os Bastidores, a cadeia e o ASSET — para ler dois cabeçalhos é
 * pagar um módulo por uma função. **Não é «o núcleo passou a conhecer a rede»:** esta função não
 * decide, não guarda e não julga; lê o que a Cloudflare pôs no pedido e devolve. Quem decide o que
 * fazer com ela é o portão (`portao-de-rede.js`) e quem a guarda é o `acessos.js`.
 *
 * E uma segunda cópia nas duas pontes divergiria à primeira correcção — a regra «o
 * `CF-Connecting-IP` ganha ao `X-Forwarded-For`» é uma só, e vive aqui.
 *
 * ── O QUE ELE NÃO FAZ ──────────────────────────────────────────────────────────────────────────
 *
 * **Lê um IP, e lê-lo não é guardá-lo.** Quem decide guardá-lo é o chamador — o link de liberação
 * (`motor/servidor/acessos.js`), onde o endereço é a prova do que se autorizou, e a criação da
 * escola, onde é a rede que nasce autorizada. As outras rotas não chamam esta função.
 *
 * A ORDEM DE PREFERÊNCIA, e a razão de cada uma:
 *
 *   1. `CF-Connecting-IP` — o endereço do cliente tal como a Cloudflare o viu. É o único que não
 *      pode ser forjado por quem pede;
 *   2. `X-Forwarded-For`, e só o PRIMEIRO endereço da lista — o resto é a cadeia de proxies, e um
 *      `X-Forwarded-For` inteiro guardado seria um registo de infraestrutura, não de uma pessoa;
 *   3. nada. Sem endereço, `ip` sai vazio — e quem decide recusa em vez de gravar um «aberto» sem
 *      se saber de onde, que é a única coisa que este mecanismo existe para saber.
 *
 * A REDE QUE ACOMPANHA (`asn`, `colo`, `pais`) vem do `request.cf`, e é o que distingue «a mesma
 * rede» de «outra rede» sem guardar mais nada sobre ninguém.
 */
function redeDoPedido(request) {
  const cabecalhos = (request && request.headers) || null;
  const ler = (nome) => {
    try { return cabecalhos && typeof cabecalhos.get === 'function' ? String(cabecalhos.get(nome) || '').trim() : ''; }
    catch (erro) { return ''; }
  };
  const doCabecalho = ler('cf-connecting-ip');
  const encaminhado = ler('x-forwarded-for').split(',')[0].trim();
  const ip = doCabecalho || encaminhado;

  const cf = request && request.cf;
  const numero = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
  const texto = (v, tecto) => {
    const t = String(v == null ? '' : v).trim();
    return t ? t.slice(0, tecto) : null;
  };
  return {
    ip: ip || '',
    asn: cf ? numero(cf.asn) : null,
    colo: cf ? texto(cf.colo, 8) : null,
    pais: cf ? texto(cf.country, 8) : null,
  };
}

module.exports = { redeDoPedido };

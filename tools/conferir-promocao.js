#!/usr/bin/env node
'use strict';

/*
 * conferir-promocao.js — o guarda do AMBIENTE DE DESTINO: nada entra sem dizer de onde veio.
 *
 * PORQUE É QUE ISTO EXISTE. A promoção viaja como um commit empurrado pela origem. Um commit pode
 * ser feito por qualquer pessoa com escrita no repositório, e `git push` não pergunta de onde vem.
 * O marcador `Promovido-de: <owner/repo>@<sha>` é a única coisa no commit que responde «isto veio
 * da leaf, na versão X» — e uma regra que não é verificada não é uma regra, é uma convenção.
 *
 * A LIÇÃO QUE O FEZ NASCER, e é desta casa. Duas cópias editáveis do mesmo `código` divergem em
 * silêncio: a casa já pagou isso com o `motor/` e com a `pastaDaTurma`, duas vezes num só dia. Aqui
 * a segunda cópia é a árvore inteira, e o preço de a deixar divergir é um ambiente que já não é o
 * que o anterior aprovou.
 *
 * O QUE ELE CONFERE, e cada um falha por uma razão diferente:
 *   1. o marcador EXISTE;
 *   2. tem a FORMA `owner/repo@sha40` — um marcador malformado é pior que nenhum, porque passa a
 *      vista e não se pode usar para responder a nada;
 *   3. vem do repositório ESPERADO — o beta só aceita da leaf, a prod só aceita do beta. Sem esta
 *      regra, um commit que diga `Promovido-de: outra/coisa@…` passaria: o marcador seria uma
 *      afirmação de quem escreve, e não uma verificação de quem recebe;
 *   4. a sha existe no commit de origem? **Não se verifica aqui**, e é de propósito: o destino não
 *      tem acesso ao repositório de origem — é a regra dela («a prod não pode ter acesso a leaf e a
 *      beta»), e ir buscá-la seria exactamente o acesso que se quer proibido. O que fica provado é
 *      a FORMA e a PROCEDÊNCIA declarada; a correspondência com os bytes é o manifesto
 *      (`MANIFESTO-DA-PROMOCAO.json`), que viaja no mesmo commit.
 *
 * USO, no CI do destino (o primeiro passo do `conferir.yml`):
 *   node tools/conferir-promocao.js --ambiente beta --de tmenegaz/danca
 *   node tools/conferir-promocao.js --ambiente prod --de tmenegaz/danca-beta --mensagem "$(git log -1 --format=%B)"
 */

const path = require('path');
const { execFileSync } = require('child_process');

/** O repositório que cada ambiente aceita como origem. A tabela É a regra — não há excepções. */
const ORIGEM_ESPERADA = {
  beta: 'tmenegaz/danca',
  prod: 'tmenegaz/danca-beta',
};

const MARCADOR = /^Promovido-de:\s*([^\s@]+)\/([^\s@]+)@([0-9a-f]{40})\s*$/m;

function opcao(nome, omissao) {
  const i = process.argv.indexOf('--' + nome);
  if (i === -1) return omissao;
  const seguinte = process.argv[i + 1];
  return seguinte && !seguinte.startsWith('--') ? seguinte : true;
}

/**
 * A conferência, como FUNÇÃO — para a prova a poder chamar sem um repositório à frente.
 * Devolve `{ ok, motivo, de, sha }`; nunca lança.
 */
function conferir(mensagem, ambiente, origemEsperada) {
  const esperada = origemEsperada || ORIGEM_ESPERADA[ambiente];
  if (!esperada) {
    return { ok: false, motivo: 'ambiente desconhecido: ' + ambiente
      + ' (a tabela conhece ' + Object.keys(ORIGEM_ESPERADA).join(' e ') + ')' };
  }

  const texto = String(mensagem || '');
  const achado = MARCADOR.exec(texto);
  if (!achado) {
    /* A mensagem do erro diz o que fazer, e não só o que falta: um guarda que só diz «recusado»
     * manda a pessoa ler o código dele. */
    return { ok: false, motivo: 'o commit não tem o marcador «Promovido-de: <owner/repo>@<sha40>».'
      + ' Este ambiente só aceita commits que digam de onde vieram, e o marcador é escrito por'
      + ' tools/promover.js — não à mão.' };
  }

  const de = achado[1] + '/' + achado[2];
  const sha = achado[3];
  if (de !== esperada) {
    return { ok: false, de, sha,
      motivo: 'o commit diz que vem de «' + de + '», e este ambiente só aceita de «' + esperada + '».'
        + ' Um marcador de outra origem não é uma promoção — é um commit a pedir para passar.' };
  }

  return { ok: true, de, sha, motivo: 'vem de ' + de + '@' + sha.slice(0, 8) };
}

function main() {
  const ambiente = String(opcao('ambiente', '') || '').trim().toLowerCase();
  const de = String(opcao('de', '') || '').trim();
  let mensagem = opcao('mensagem', null);

  if (!ambiente) {
    console.error('conferir-promocao: informe --ambiente beta | prod');
    process.exit(1);
  }

  if (mensagem === null || mensagem === true) {
    /* O `git log` é o caminho normal no CI. `%B` é a mensagem inteira — um `%s` perderia o corpo, e
     * é no corpo que o marcador vive. */
    try {
      mensagem = execFileSync('git', ['log', '-1', '--format=%B'], { encoding: 'utf8' });
    } catch (e) {
      console.error('conferir-promocao: não consegui ler a mensagem do commit (' + e.message + ')');
      process.exit(2);
    }
  }

  const r = conferir(mensagem, ambiente, de || undefined);
  if (!r.ok) {
    console.error('conferir-promocao: RECUSADO — ' + r.motivo);
    process.exit(1);
  }
  console.log('conferir-promocao: aceite — ' + r.motivo);
}

if (require.main === module) main();

module.exports = { conferir, ORIGEM_ESPERADA, MARCADOR };

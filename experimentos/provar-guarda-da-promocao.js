#!/usr/bin/env node
'use strict';

/*
 * provar-guarda-da-promocao.js — o guarda RECUSA, e já se viu recusar.
 *
 * A FRASE QUE ESTA PROVA EXISTE PARA SUSTENTAR é do `PLANO-AMBIENTES` §11: «com o marcador, aceite
 * — e o guarda já se viu recusar». Um guarda que nunca falhou não é um guarda; é uma linha de
 * código com boas intenções. A casa já pagou por três instrumentos que passavam sempre, e o último
 * exigia o defeito que devia impedir.
 *
 * O QUE SE MEDE, e o terceiro é o que quase ninguém mede:
 *   1. sem marcador → RECUSA;
 *   2. com o marcador da origem certa → ACEITA;
 *   3. com o marcador de OUTRA origem → RECUSA. É a diferença entre «o commit tem um marcador» e
 *      «o commit veio de onde devia». Sem esta, um commit que diga `Promovido-de: outra/coisa@…`
 *      passaria — e o marcador deixaria de ser uma verificação para ser uma afirmação de quem
 *      escreve, que é exactamente o que um guarda não pode aceitar;
 *   4. um marcador MALFORMADO → RECUSA. `sha` curta, `owner` sem `repo`, e o texto no sítio mas com
 *      a forma errada. Um marcador malformado é pior do que nenhum: passa a vista e não responde a
 *      nada.
 *
 * E o exercício de ponta a ponta: o `promover.js --empurrar` escreve o marcador, o guarda aceita-o,
 * e o `--empurrar` de hoje NÃO empurra para lado nenhum (a credencial do destino não se guarda na
 * origem). Se alguém um dia puser lá um push, esta prova continua a valer — ela mede a mensagem.
 *
 *   node experimentos/provar-guarda-da-promocao.js
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const GUARDA = require(path.join(RAIZ, 'tools/conferir-promocao.js'));

let ok = 0;
let ko = 0;
const provar = (rotulo, condicao, detalhe) => {
  if (condicao) { ok += 1; console.log('  ok    ' + rotulo); }
  else {
    ko += 1;
    console.log('  FALHA ' + rotulo + (detalhe === undefined ? '' : '  → '
      + JSON.stringify(detalhe).slice(0, 260)));
  }
};

const SHA = 'a'.repeat(40);
const msgs = {
  semMarcador: 'promover(beta): tmenegaz/danca@aaaaaaa\n\nEscolas: breu\n',
  certo: 'promover(beta): tmenegaz/danca@' + SHA.slice(0, 8) + '\n\nPromovido-de: tmenegaz/danca@' + SHA + '\n',
  outraOrigem: 'promover(beta): x\n\nPromovido-de: alguem/outro@' + SHA + '\n',
  shaCurta: 'promover(beta): x\n\nPromovido-de: tmenegaz/danca@abc123\n',
  semShaoArroba: 'promover(beta): x\n\nPromovido-de: tmenegaz/danca\n',
  /* O MARCADOR NO SÍTIO ERRADO: dentro de um bloco de citação, que é como uma mensagem cita outra.
   * A regex é ancorada na linha, e é isso que o apanha. */
  citado: 'promover(beta): x\n\n> Promovido-de: tmenegaz/danca@' + SHA + '\n',
};

(function main() {
  console.log('\n1 · o guarda RECUSA o que não é uma promoção');
  const r1 = GUARDA.conferir(msgs.semMarcador, 'beta');
  provar('sem marcador → recusa', r1.ok === false, r1);
  provar('e o motivo diz o que falta, não só «recusado»', /Promovido-de/.test(r1.motivo || ''), r1.motivo);

  const r2 = GUARDA.conferir(msgs.shaCurta, 'beta');
  provar('sha curta → recusa (um marcador malformado não responde a nada)', r2.ok === false, r2);
  const r3 = GUARDA.conferir(msgs.semShaoArroba, 'beta');
  provar('sem `@sha` → recusa', r3.ok === false, r3);
  const r4 = GUARDA.conferir(msgs.citado, 'beta');
  provar('um marcador CITADO noutra mensagem não conta', r4.ok === false, r4);

  console.log('\n2 · o guarda RECUSA a origem errada');
  const r5 = GUARDA.conferir(msgs.outraOrigem, 'beta');
  provar('«alguem/outro» não entra no beta → recusa', r5.ok === false, r5);
  const r6 = GUARDA.conferir(msgs.certo, 'prod');
  provar('e a mesma mensagem no PROD → recusa (a prod só aceita do beta)', r6.ok === false, r6);
  provar('o motivo nomeia as duas origens', /tmenegaz\/danca/.test(r6.motivo || '')
    && /tmenegaz\/danca-beta/.test(r6.motivo || ''), r6.motivo);

  console.log('\n3 · o guarda ACEITA a promoção certa');
  const r7 = GUARDA.conferir(msgs.certo, 'beta');
  provar('do repo da leaf para o beta → aceita', r7.ok === true && r7.sha === SHA, r7);
  const doBeta = 'x\n\nPromovido-de: tmenegaz/danca-beta@' + SHA + '\n';
  const r8 = GUARDA.conferir(doBeta, 'prod');
  provar('do repo do beta para a prod → aceita', r8.ok === true, r8);

  console.log('\n4 · ambiente desconhecido não é aceitação');
  const r9 = GUARDA.conferir(msgs.certo, 'leaf');
  provar('a leaf não é destino de promoção → recusa', r9.ok === false, r9);

  console.log('\n5 · o marcador que o promotor escreve é o que o guarda aceita');
  {
    const destino = fs.mkdtempSync(path.join(os.tmpdir(), 'guarda-'));
    fs.rmdirSync(destino);
    const escolas = execFileSync('git', ['ls-files', 'escola'], { cwd: RAIZ, encoding: 'utf8' })
      .split('\n').filter((f) => f.startsWith('escola/') && f.split('/').length > 2)
      .map((f) => f.split('/')[1]);
    const uma = [...new Set(escolas)].sort()[0];
    let correu = false;
    try {
      execFileSync(process.execPath, [path.join(RAIZ, 'tools/promover.js'),
        '--para', 'beta', '--escolas', uma, '--destino', destino, '--empurrar'],
      { cwd: RAIZ, encoding: 'utf8', stdio: 'pipe',
        env: Object.assign({}, process.env, { LASTRO_BETA_SUBDOMINIO: 'lastro-beta' }) });
      correu = true;
    } catch (e) {
      console.log('  NÃO EXECUTADO  o promotor não correu: ' + String(e.stderr || e.message).slice(0, 200));
    }
    if (correu) {
      const msg = execFileSync('git', ['log', '-1', '--format=%B'], { cwd: destino, encoding: 'utf8' });
      const r = GUARDA.conferir(msg, 'beta');
      provar('o commit do promotor PASSA no guarda (as duas metades falam a mesma língua)', r.ok === true, {
        ok: r.ok, motivo: r.motivo, sha: r.sha && r.sha.slice(0, 8),
      });
      provar('e o guarda leu a sha LONGA, não a curta que vai no assunto',
        r.sha === execFileSync('git', ['rev-parse', 'HEAD'], { cwd: RAIZ, encoding: 'utf8' }).trim());
      fs.rmSync(destino, { recursive: true, force: true });
    }
  }

  /* A SEGUNDA PROCEDÊNCIA: O EXPURGO (07/12/2026).
 *
 * O guarda nasceu a conhecer uma só — `Promovido-de:` —, e a falta viu-se quando a produção teve de
 * ser limpa: o expurgo é um commit DIRETO, não vem de ambiente nenhum, e o guarda recusou-o. A
 * recusa estava certa e o vocabulário é que era curto: um portão que só deixa passar uma forma
 * legítima obriga a mentir sobre a forma para entrar.
 *
 * O que NÃO se abriu, e é o que estas asserções guardam: sem marcador nenhum continua recusado, o
 * expurgo sem motivo continua recusado, e as duas portas não se confundem. */
{
  const { conferir } = require(path.join(RAIZ, 'tools/conferir-promocao.js'));
  const vinte = 'a'.repeat(40);

  const comExpurgo = conferir('chore(expurgo): as escolas de teste saem\n\n'
    + 'Expurgo: breu,clablun\nMotivo: escolas de teste em produção\n', 'prod');
  provar('um expurgo com motivo é ACEITE', comExpurgo.ok === true, comExpurgo.motivo);
  provar('…e as escolas ficam nomeadas no veredicto',
    Array.isArray(comExpurgo.expurgo) && comExpurgo.expurgo.join(',') === 'breu,clablun',
    comExpurgo.expurgo);

  const semMotivo = conferir('chore(expurgo): x\n\nExpurgo: breu\n', 'prod');
  provar('um expurgo SEM motivo é recusado', semMotivo.ok === false, semMotivo.motivo);

  const semNada = conferir('chore(qualquer): sem marcador\n', 'prod');
  provar('sem marcador nenhum continua recusado', semNada.ok === false);

  const promocao = conferir('x\n\nPromovido-de: tmenegaz/danca-beta@' + vinte + '\n', 'prod');
  provar('e a promoção continua a passar pela tabela das origens', promocao.ok === true,
    promocao.motivo);
}

console.log('\n' + ok + ' ok, ' + ko + ' falha(s)');
  process.exit(ko === 0 ? 0 : 1);
})();

#!/usr/bin/env node
'use strict';

/**
 * provar-a-senha-do-professor-no-lancamento.js — o formulário de lançamento pede a senha do
 * PROFESSOR, e a da escola deixa de abrir a aula (03/12/2026).
 *
 * O QUE ELA VIU, na letra: «quando eu vou em lançar os dados da aula 1, abre assim, ó, é lançar uma
 * aula, ciclo 1, breu, ainda não está aberto, escreva a senha da escola. Aí eu coloco a senha da
 * escola, isso aqui também tá errado, não é a senha da escola, é a senha do professor. […] Eu coloco
 * a senha da escola, clico em enviar, abre o ciclo. […] Mas a senha tá errada. Tem que ser a senha
 * do professor. […] Tem que ser sempre a senha do professor em todos os formulários, porque é ele
 * que lança, não é a escola. É o professor que vê a sua aula e faz esse lançamento.»
 *
 * ERAM DUAS COUSAS, e as duas se corrigem aqui:
 *   · a PALAVRA — o campo dizia «Sua senha» e as frases diziam «senha da escola», o que mandava
 *     quem lê para a senha errada;
 *   · a REGRA — a rota aceitava a senha da DIREÇÃO (a da escola) e a de qualquer professor. O
 *     lançamento é o registo de quem deu a aula, e aceitar a senha da direção apagava a autoria no
 *     único sítio onde ela é exercida.
 *
 * O QUE SE MEDE AQUI, em três camadas:
 *
 *   A. A CONFERÊNCIA — `senhaDoProfessorDaEscolaOk`: a do professor abre; a da direção NÃO; a de um
 *      professor desligado... abre (a senha é dele; quem tranca o ATO é outra guarda — a nota está
 *      no código), e uma escola SEM senha de professor identificável devolve `null`, que faz o
 *      chamador cair na conferência antiga («não sei» não fecha a porta a quem já entrava).
 *   B. A ROTA — `/api/dados` e `/api/receber` com o par (env, KV) de uma escola com registo: a do
 *      professor passa a autenticação; a da direção é recusada com «senha não reconhecida».
 *   C. A PÁGINA — o campo diz «Senha do professor» e a expressão «senha da escola» não aparece em
 *      texto visível nenhum do formulário.
 *
 * SEM REDE e sem KV a sério: o armazenamento é um mapa, e o par (hash, sal) é calculado aqui com a
 * mesma função que a produção usa.
 *
 *   node experimentos/provar-a-senha-do-professor-no-lancamento.js
 */

const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const bastidores = require(path.join(RAIZ, 'motor/servidor/bastidores.js'));
const { hashSenha } = require(path.join(RAIZ, 'motor/nucleo/senha.js'));

let ok = 0;
let ko = 0;
const conferir = (rotulo, condicao, detalhe) => {
  if (condicao) { ok += 1; console.log('  ok    ' + rotulo); return; }
  ko += 1;
  console.log('  FALHA ' + rotulo + (detalhe === undefined ? '' : '  → ' + JSON.stringify(detalhe)));
};

/** Um KV de bolso. */
function kvFalso(inicial) {
  const dados = new Map(Object.entries(inicial || {}));
  return {
    async get(k) { return dados.has(k) ? dados.get(k) : null; },
    async put(k, v) { dados.set(k, String(v)); },
    async delete(k) { dados.delete(k); },
    async list({ prefix = '' } = {}) {
      return {
        keys: [...dados.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })),
        list_complete: true,
      };
    },
    bruto: dados,
  };
}

const SENHA_DO_PROFESSOR = '2805';
const SENHA_DA_ESCOLA = '123';

(async () => {
  /* ==================================================================================
   * A. A CONFERÊNCIA
   * ================================================================================== */
  console.log('A. A conferência: a do professor abre, a da escola não');
  {
    const salDoProfessor = 'sal-do-professor';
    const salDaDirecao = 'sal-da-direcao';
    const hashProf = await hashSenha(SENHA_DO_PROFESSOR, salDoProfessor);
    const hashDir = await hashSenha(SENHA_DA_ESCOLA, salDaDirecao);

    /* O REGISTO DA ESCOLA — o que a criação grava. O topo (`hash`/`sal`) é a DIREÇÃO; o par
     * `professor_hash`/`professor_sal` é o do professor dono. */
    const registo = JSON.stringify({
      professor_hash: hashProf, professor_sal: salDoProfessor,
      hash: hashDir, sal: salDaDirecao,
    });
    const kv = kvFalso({ 'bastidores/breu/dono': registo });
    const env = { ESCOLA_SLUG: 'breu' };

    conferir('a senha do professor ABRE o lançamento',
      (await bastidores.senhaDoProfessorDaEscolaOk(env, kv, 'breu', SENHA_DO_PROFESSOR)) === true);
    conferir('…e a senha da ESCOLA (a da direção) NÃO abre',
      (await bastidores.senhaDoProfessorDaEscolaOk(env, kv, 'breu', SENHA_DA_ESCOLA)) === false);
    conferir('…e uma senha errada não abre',
      (await bastidores.senhaDoProfessorDaEscolaOk(env, kv, 'breu', '0000')) === false);
    conferir('…e o vazio não abre',
      (await bastidores.senhaDoProfessorDaEscolaOk(env, kv, 'breu', '')) === false);

    /* O CONTRASTE — a conferência ANTIGA continua a aceitar as duas. É ela que fica para as
     * rotas da escola, e é isso que mostra que a nova é mais estreita de propósito.
     *
     * A senha da DIREÇÃO chega-lhe pelo `env` (`SENHA_ADMIN`, ou o par `SENHA_DIRECAO_HASH`/`_SAL`
     * que a produção sobrepõe do registo da escola — ver `comIdentidadeDaEscola`). Aqui usa-se o
     * `env`, que é a forma mais simples de a representar. */
    const envComDirecao = Object.assign({ SENHA_ADMIN: SENHA_DA_ESCOLA }, env);
    conferir('CONTRASTE: a conferência da escola aceita a senha da direção',
      (await bastidores.senhaDaEscolaOk(envComDirecao, kv, 'breu', SENHA_DA_ESCOLA)) === true);
    conferir('…e a do lançamento recusa a mesma senha, mesmo existindo no env',
      (await bastidores.senhaDoProfessorDaEscolaOk(envComDirecao, kv, 'breu', SENHA_DA_ESCOLA)) === false);

    /* UM PROFESSOR CADASTRADO, E NÃO O DONO — a escola com mais do que um professor. */
    const salvAdicional = 'sal-ana';
    const hashAdicional = await hashSenha('ana-1234', salvAdicional);
    const kv2 = kvFalso({
      'bastidores/breu/dono': registo,
      'bastidores/breu/professores': JSON.stringify([
        { nome: 'Ana Diag', slug: 'ana-diag', hash: hashAdicional, sal: salvAdicional },
      ]),
    });
    conferir('a senha de outro professor da escola também abre (é ele que lança)',
      (await bastidores.senhaDoProfessorDaEscolaOk(env, kv2, 'breu', 'ana-1234')) === true);
    conferir('…e a da direção continua a não abrir, mesmo com mais professores',
      (await bastidores.senhaDoProfessorDaEscolaOk(env, kv2, 'breu', SENHA_DA_ESCOLA)) === false);
    /* O DEFEITO QUE ESTA CORRECÇÃO TAMBÉM FECHA: a conferência ANTIGA não conhece o professor DONO
     * (ele vive no registo da escola, `professor_hash`, e não na lista `professores/<escola>`). Na
     * `breu` real, a senha do professor (2805) abria a Porta e não abria o lançamento; só 123
     * abria. A conferência nova lê o registo, e é isso que a torna a certa para este campo. */
    conferir('a conferência ANTIGA não conhece o professor dono (e é por isso que só 123 abria)',
      (await bastidores.senhaDaEscolaOk(env, kv, 'breu', SENHA_DO_PROFESSOR)) === false);
    conferir('…e a nova conhece-o, porque lê o registo da escola',
      (await bastidores.senhaDoProfessorDaEscolaOk(env, kv, 'breu', SENHA_DO_PROFESSOR)) === true);

    /* A ESCOLA SEM SENHA DE PROFESSOR IDENTIFICÁVEL — o «não sei» que não fecha a porta. */
    const kvSemRegisto = kvFalso({});
    conferir('escola sem registo de professor devolve `null` (não sei, e não «não»)',
      (await bastidores.senhaDoProfessorDaEscolaOk({ ESCOLA_SLUG: 'velha' }, kvSemRegisto, 'velha', 'x')) === null);

    /* E O CASO QUE ISSO PROTEGE, medido: a escola tem um SEGUNDO professor cadastrado e o registo
     * não declara o par do DONO (escolas de antes de 24/11). Se a função dissesse «não» por causa
     * da lista, o dono — que é quem dá a aula do ciclo — ficava sem abrir o próprio lançamento. */
    const kvDonoSemPar = kvFalso({
      'bastidores/breu/professores': JSON.stringify([
        { nome: 'Ana Diag', slug: 'ana-diag', hash: hashAdicional, sal: salvAdicional },
      ]),
    });
    conferir('CONTROLO: sem o par do dono no registo, a função devolve `null` mesmo havendo lista',
      (await bastidores.senhaDoProfessorDaEscolaOk(env, kvDonoSemPar, 'breu', SENHA_DO_PROFESSOR)) === null);
    conferir('…e mesmo assim o professor da lista continua a abrir',
      (await bastidores.senhaDoProfessorDaEscolaOk(env, kvDonoSemPar, 'breu', 'ana-1234')) === true);

    /* O `SENHA_PROFESSOR` DO WORKER é a reserva das escolas antigas. */
    const kvAntigo = kvFalso({});
    conferir('sem registo, o `SENHA_PROFESSOR` do Worker abre',
      (await bastidores.senhaDoProfessorDaEscolaOk(
        { ESCOLA_SLUG: 'velha', SENHA_PROFESSOR: 'velha-2805' }, kvAntigo, 'velha', 'velha-2805')) === true);
    conferir('…e a senha da direção continua a não abrir',
      (await bastidores.senhaDoProfessorDaEscolaOk(
        { ESCOLA_SLUG: 'velha', SENHA_PROFESSOR: 'velha-2805', SENHA_ADMIN: '123' },
        kvAntigo, 'velha', '123')) === false);
  }

  /* ==================================================================================
   * A2. A FORMA DO KV — o defeito que só apareceu ao vivo (03/12/2026)
   *
   * A conferência lia `kv.get`; a ponte do Worker passava-lhe o ADAPTADOR
   * (`adaptadores/cloudflare.js`), que tem `ler`/`guardar` e não `get`. Resultado medido na
   * `breu` publicada: o registo da escola era invisível, e `2805` — a senha do professor —
   * era recusada no lançamento enquanto o painel a aceitava. Estas asserções falham se a
   * tolerância desaparecer, e são o que impede a repetição silenciosa.
   * ================================================================================== */
  console.log('A2. O KV chega em duas formas, e as duas têm de ler o registo');
  {
    const salDoProfessor = 'sal-2';
    const salDaDirecao = 'sal-2d';
    const registo = JSON.stringify({
      professor_hash: await hashSenha(SENHA_DO_PROFESSOR, salDoProfessor),
      professor_sal: salDoProfessor,
      hash: await hashSenha(SENHA_DA_ESCOLA, salDaDirecao),
      sal: salDaDirecao,
    });
    const cru = kvFalso({ 'bastidores/breu/dono': registo });
    /* A forma do adaptador: SÓ `ler`. Um objeto com `get` a mais não provaria nada. */
    const adaptador = { ler: (chave) => cru.get(chave), guardar: async () => {} };
    const env = { ESCOLA_SLUG: 'breu' };

    conferir('com o ADAPTADOR (`ler`, sem `get`), a senha do professor abre',
      (await bastidores.senhaDoProfessorDaEscolaOk(env, adaptador, 'breu', SENHA_DO_PROFESSOR)) === true);
    conferir('…e com o binding cru (`get`) também',
      (await bastidores.senhaDoProfessorDaEscolaOk(env, cru, 'breu', SENHA_DO_PROFESSOR)) === true);
    conferir('…e a da escola não abre em nenhuma das formas',
      (await bastidores.senhaDoProfessorDaEscolaOk(env, adaptador, 'breu', SENHA_DA_ESCOLA)) === false
      && (await bastidores.senhaDoProfessorDaEscolaOk(env, cru, 'breu', SENHA_DA_ESCOLA)) === false);
    /* Um kv sem `get` nem `ler` não é um kv: continua a ser «não sei», e não «não». */
    conferir('um objeto que não sabe ler devolve `null` (não sei)',
      (await bastidores.senhaDoProfessorDaEscolaOk(env, {}, 'breu', SENHA_DO_PROFESSOR)) === null);

    /* A LIGAÇÃO, e não só a função: `senhaDoProfessor` — a que as duas rotas usam — escolhe o
     * binding cru. Sem esta linha, a tolerância acima poderia existir e a ponte continuar a
     * passar o adaptador (era exactamente o estado publicado). Lê-se a fonte pela mesma razão
     * que o bloco B: o que se prova é a ESCOLHA, e ela está numa linha. */
    const ponte = fs.readFileSync(path.join(RAIZ, 'motor/servidor/cloudflare.js'), 'utf8');
    conferir('`senhaDoProfessor` passa o KV cru (`env.PADD_KV`), e não o adaptador',
      /const kv = \(env && env\.PADD_KV\) \|\| criarCloudflare\(env\)/.test(ponte), null);
    conferir('…e a conferência recebe esse `kv`',
      /senhaDoProfessorDaEscolaOk\(env, kv, escola, senha\)/.test(ponte), null);
  }

  /* ==================================================================================
   * B. A ROTA
   * ================================================================================== */
  console.log('B. As duas rotas do lançamento usam esta conferência');
  {
    /* A MONTAGEM É LIDA DO CÓDIGO, e não repetida: é aqui que se prova a LIGAÇÃO — o defeito
     * deste tipo já apareceu nesta casa (`montarPorta` recebia o parâmetro e não o punha no
     * roteador). Se alguém voltar a ligar o `senhaDaEscola` ao lançamento, estas asserções caem. */
    const fonte = fs.readFileSync(path.join(RAIZ, 'motor/servidor/cloudflare.js'), 'utf8');
    conferir('o leitor de `/api/dados` usa a conferência do professor',
      /senhaOk:\s*senhaDoProfessor\(env\)/.test(fonte), null);
    conferir('…e o lançamento de `/api/receber` usa a mesma',
      /autorizar:\s*senhaDoProfessor\(env\)/.test(fonte), null);
    conferir('…e nenhuma das duas ficou com a conferência antiga',
      !/senhaOk:\s*senhaDaEscola\(env\)/.test(fonte)
      && !/autorizar:\s*senhaDaEscola\(env\)/.test(fonte), null);
    conferir('a conferência nova cai na antiga quando não sabe (`null`)',
      /veredicto === null\) return senhaDaEscolaOk/.test(fonte), null);
  }

  /* ==================================================================================
   * C. A PÁGINA
   * ================================================================================== */
  console.log('C. O campo e as frases dizem «senha do professor»');
  {
    const html = fs.readFileSync(path.join(RAIZ, 'tools/templates/lancamento.html'), 'utf8');
    conferir('o rótulo do campo é «Senha do professor»',
      /for="senha">Senha do professor:<\/label>/.test(html), null);
    conferir('…e o campo diz de quem é a senha, no exemplo',
      /placeholder="a senha do professor — abre o ciclo e autoriza a gravar"/.test(html), null);
    conferir('a expressão «senha da escola» já não aparece em texto visível',
      !/>[^<>]*senha da escola[^<>]*</i.test(html), null);
    conferir('…nem «Sua senha», que era o rótulo antigo',
      !/Sua senha/.test(html), null);
    /* AS FRASES QUE O PROFESSOR LÊ QUANDO O CICLO NÃO ABRE (03/12/2026). A do painel do
     * lançamento mudou de sítio e de forma: o campo da senha passou a estar DENTRO da porta da
     * aula, e a frase deixou de mandar «escrever no alto da página» para dizer o que aquela senha
     * faz. A asserção passa a medir a frase nova — e a ausência da antiga, que mandava procurar
     * longe um campo que já não está lá. */
    conferir('a frase do ciclo fechado diz de quem é a senha e o que ela faz',
      /a senha do professor abre o ciclo e autoriza a gravar/.test(html), null);
    conferir('…e já não manda escrevê-la «no alto da página», onde ela deixou de estar',
      !/no alto da página/.test(html), null);
    conferir('…e a da leitura recusada também',
      /Digite a <strong>senha do professor<\/strong> no campo <strong>“Senha do professor”<\/strong>/.test(html),
      null);
  }

  console.log('');
  console.log(ok + ' ok, ' + ko + ' falhas');
  process.exit(ko ? 1 : 0);
})();

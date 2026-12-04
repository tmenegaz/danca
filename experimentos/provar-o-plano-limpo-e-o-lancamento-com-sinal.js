'use strict';

/**
 * provar-o-plano-limpo-e-o-lancamento-com-sinal.js — os textos de desenvolvedor saem do plano, e o
 * lançamento ganha o véu e o sinal da senha (03/12/2026).
 *
 * AS PALAVRAS DELA, e são duas coisas diferentes na mesma frase:
 *
 *   «você precisa tirar alguns elementos ainda que estão sobrando no plano do ciclo, quando ele é
 *    gerado […] Essas são informações pra gente, pra o desenvolvedor, não tem que estar aqui.»
 *
 *   «depois que eu lanço os dados da aula dada, eu clico no botão que envia esses dados, e ali não
 *    tem véu, precisa ter véu. […] quando eu coloco a senha lá no formulário de aula dada, ela não
 *    fica com a borda verde, igual acontece quando eu coloco a senha na anamnese.»
 *
 * E UMA TERCEIRA, que é a que explica o resto: «na aula 4 o botão no Plano do Ciclo ainda tá criar
 * aula, e ela já foi criada e já lancei os dados». A aula 04 NUNCA foi criada — o pacote não tem
 * `aula-04.html`, o plano não tem `aula-4-sequencia`, e o índice declara a linha dela sem `config`.
 * O que existia era um LANÇAMENTO dela: o filtro do formulário oferecia as oito aulas do
 * calendário, ela escolheu a 04, o painel caiu no config do ciclo (o da aula 01) e gravou. A aula
 * 04 continua a ser uma aula a criar — e agora o formulário não a oferece para lançar.
 *
 * O QUE SE MEDE AQUI, em quatro camadas:
 *
 *   A. O PLANO — nenhuma das citações de apoio que ela mandou tirar está na página publicada.
 *   B. A AULA QUE NÃO EXISTE — `aulaCriada`, corrida sobre o índice REAL do pacote.
 *   C. O VÉU — sobe antes do envio e desce em todos os caminhos de saída.
 *   D. A SENHA — a peça `.campo-senha` da porta, o sinal aceso no aceite, apagado na recusa, e a
 *      regra na folha de estilo que os pacotes servem.
 *
 *   node experimentos/provar-o-plano-limpo-e-o-lancamento-com-sinal.js
 */

const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');

let ok = 0; let falhas = 0;
const conferir = (rotulo, condicao, detalhe) => {
  if (condicao) { ok += 1; console.log('  ok    ' + rotulo); return; }
  falhas += 1;
  console.log('  FALHA ' + rotulo + (detalhe ? '  → ' + detalhe : ''));
};
const ler = (rel) => JSON.parse(fs.readFileSync(path.join(RAIZ, rel), 'utf8'));
const texto = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
const existe = (rel) => fs.existsSync(path.join(RAIZ, rel));

const PACOTE = 'professores/demi-plie/ciclos/ciclo-01-breu-cortina-branca-bale-classico';

console.log('A. O plano do ciclo, sem as notas de apoio');
{
  const md = texto(path.join(PACOTE, '..', 'ciclo-01-breu-cortina-branca-bale-classico-plano.md'));
  const html = texto(PACOTE + '/plano.html');
  /* OS TEXTOS QUE ELA NOMEOU, um a um. Não se procura «blockquote» em geral: cada um destes é uma
   * frase que ela leu na tela e mandou tirar, e é ela que a prova cita. */
  const saíram = {
    'o volume semanal (calendário)': 'volume semanal acima é calculado',
    'o portão do «Criar aula» (calendário)': 'abre depois do',
    'a unidade do volume': 'Unidade: percentual',
    'a estrutura da aula (volume)': 'A estrutura da aula — e o padrão do ciclo',
    'o apanhado (objetivos por bloco)': 'O apanhado, e não a sequência',
    'a régua da turma': 'A régua da turma — e só ela',
    'o horizonte': 'O horizonte, e não um critério de nota',
    'a música de cada exercício': 'A música de cada exercício não está aqui',
  };
  for (const [nome, trecho] of Object.entries(saíram)) {
    conferir('saiu do plano: ' + nome,
      md.indexOf(trecho) === -1 && html.indexOf(trecho) === -1);
  }
  /* NENHUMA CITAÇÃO FICOU: as que restam seriam as que ninguém nomeou, e o pedido foi «tirar
   * esses textos». A prova conta-as, e não escolhe entre elas. */
  const citacoes = md.split('\n').filter((l) => /^>\s/.test(l));
  conferir('a página do plano não tem nenhuma citação de apoio', citacoes.length === 0,
    citacoes.slice(0, 3).join(' · '));
  /* O QUE NÃO SE TOCA: o conteúdo do plano continua lá — os blocos, a régua, o repertório, o
   * calendário com os botões. Uma limpeza que levasse o dado seria outra coisa. */
  conferir('…e o conteúdo do plano continua inteiro (volume, régua, repertório, calendário)',
    /Blocos da aula e distribuição do volume/.test(md) && /^## Régua da rubrica$/m.test(md)
    && /^## Repertório$/m.test(md) && /data-criar-aula/.test(html));
}

console.log('B. A aula que ainda não foi criada não se oferece para lançar');
{
  /* A FUNÇÃO DA PÁGINA, LIDA DO TEMPLATE — e não recalculada aqui. Reimplementá-la seria provar a
   * minha própria conta; copiar a definição que o gerador publica é medir o que corre no browser. */
  const fonte = texto('tools/templates/lancamento.html');
  const extrair = (nome) => {
    const inicio = fonte.indexOf('function ' + nome + '(');
    if (inicio < 0) return null;
    let i = fonte.indexOf('{', inicio);
    let nivel = 0;
    for (; i < fonte.length; i += 1) {
      if (fonte[i] === '{') nivel += 1;
      else if (fonte[i] === '}') { nivel -= 1; if (!nivel) break; }
    }
    return fonte.slice(inicio, i + 1);
  };
  const codigo = extrair('aulaCriada');
  conferir('a função `aulaCriada` existe na página publicada', !!codigo);
  // eslint-disable-next-line no-new-func
  const aulaCriada = codigo ? new Function(codigo + '\nreturn aulaCriada;')() : () => true;

  const indice = ler(PACOTE + '/ciclos.json');
  const ciclo = indice.ciclos[0];
  const linha = (n) => (ciclo.aulas || []).find((a) => String(a.n) === n) || {};

  /* A REGRA, MEDIDA CONTRA O PACOTE — e não contra uma aula específica.
   *
   * A primeira versão desta prova afirmava «a aula 04 não tem config», porque era o caso do dia:
   * ela tinha lançado a 04 sem a criar, e o índice dizia-o. A 03/12/2026, às 13:37, ela **criou a
   * aula 04** — e as três asserções passaram a medir o dia em que foram escritas, não a regra.
   * Agora mede-se o que a regra diz: `aulaCriada` concorda com o pacote, aula por aula. */
  const declaradas = (ciclo.aulas || []).map((a) => String(a.n));
  const divergentes = declaradas.filter((n) =>
    aulaCriada(ciclo, n) !== existe(PACOTE + '/aula-' + n + '.html'));
  conferir('para cada aula do índice, `aulaCriada` concorda com o pacote',
    declaradas.length > 0 && divergentes.length === 0,
    divergentes.map((n) => n + ' (índice ' + aulaCriada(ciclo, n) + ')').join(' · '));
  /* A AULA CRIADA TEM CONFIG, e é isso que a torna lançável: a asserção é a mesma regra vista do
   * lado positivo, e é o que o índice declara (`aulas[].config`). */
  const comConfig = declaradas.filter((n) => (linha(n) || {}).config);
  conferir('…e as aulas criadas declaram o config no índice',
    comConfig.length === declaradas.filter((n) => existe(PACOTE + '/aula-' + n + '.html')).length,
    comConfig.join(' · '));
  /* A REGRA, NO CASO QUE ELA EXISTE PARA RESOLVER: uma linha do calendário sem `config` é uma aula
   * que ainda não nasceu. Sintética de propósito — o caso real de hoje já foi criado. */
  const semConfig = { id: '01', aulas: [{ n: '01', config: 'captura-aula-01.json' }, { n: '02' }] };
  conferir('uma linha sem `config` NÃO está criada', aulaCriada(semConfig, '02') === false);
  conferir('…e a que tem config está', aulaCriada(semConfig, '01') === true);
  /* CONTROLO: um índice antigo, sem `aulas[]`, não é barrado — «não sei» não fecha a porta a quem
     já entrava, e é a regra que o `captura-XX.json` do ciclo sempre valeu. */
  conferir('CONTROLO: índice sem `aulas[]` (o antigo) não barra nada',
    aulaCriada({ id: '01' }, '04') === true);
  /* O FILTRO NÃO A OFERECE: a guarda está no `opcoes()`, e é ela que fecha o caminho do lançamento
   * órfão. A asserção é sobre o código que corre, e o índice acima é o dado que o alimenta. */
  conferir('o filtro das aulas usa a guarda',
    /if \(!aulaCriada\(f\.meta, id\) && !f\.dados\.aulas\[id\]\) return;/.test(fonte));
  conferir('…e a aula sem documento diz-se no painel, em vez de vestir os blocos da aula 01',
    /ainda não foi criada: ela está no calendário/.test(fonte));
}

console.log('C. O véu do lançamento');
{
  const fonte = texto('tools/templates/lancamento.html');
  conferir('a página chama a peça da casa (`window.LastroDaOperacao`)',
    /window\.LastroDaOperacao/.test(fonte) && /function comVeu\(/.test(fonte)
    && /function liberarVeu\(/.test(fonte));
  const sobe = fonte.indexOf("comVeu('A lançar a aula '");
  const envia = fonte.indexOf('resposta = await enviar(arquivos);');
  conferir('o véu sobe ANTES do envio', sobe > 0 && envia > 0 && sobe < envia,
    sobe + ' / ' + envia);
  /* DESCE EM TODOS OS CAMINHOS: o do erro do envio, o do sucesso, e a rede de fora (uma excepção
   * que suba depois de o véu subir deixaria a página coberta). */
  const trechoErro = fonte.slice(envia, envia + 300);
  conferir('…e desce quando o envio falha', /liberarVeu\(\);/.test(trechoErro));
  const sucesso = fonte.indexOf('liberarVeu();                  // gravado');
  conferir('…e desce quando o envio dá certo', sucesso > envia);
  const rede = fonte.indexOf('gerarJson().catch');
  const libertaNaRede = rede > 0 ? fonte.indexOf('liberarVeu();', rede) : -1;
  const avisaNaRede = rede > 0 ? fonte.indexOf('aviso.innerHTML', rede) : -1;
  conferir('…e a rede de fora também o liberta',
    rede > 0 && libertaNaRede > rede && avisaNaRede > libertaNaRede,
    rede + ' / ' + libertaNaRede + ' / ' + avisaNaRede);
}

console.log('D. O sinal da senha, igual ao da porta');
{
  const fonte = texto('tools/templates/lancamento.html');
  conferir('o campo da senha é a peça `.campo-senha`',
    /<span class="campo-senha"><label[^>]*for="senha"/.test(fonte));
  conferir('a página tem o sinal, e ele põe o `ok` no campo',
    /function sinalDeSenha\(ok\)[\s\S]{0,220}?classList\.toggle\('ok', !!ok\)/.test(fonte));
  /* ACENDE NO ACEITE: é o `lerDadosDoCiclo` que fala com o Worker, e é depois do `ok` dele. */
  const aceite = fonte.indexOf('sinalDeSenha(true);');
  const abertura = fonte.indexOf('async function lerDadosDoCiclo');
  conferir('…acende quando o Worker aceita a senha', aceite > abertura && abertura > 0);
  conferir('…apaga quando recusa', /sinalDeSenha\(false\);[\s\S]{0,80}?throw new Error/.test(fonte));
  /* O OUVINTE DO `input` CRESCEU A 03/12/2026: além de apagar o verde, ele repõe a frase da
   * porta («a senha do professor abre o ciclo e autoriza a gravar»). O que se exige continua a ser
   * o essencial — que escrever outra senha APAGUE o «esta senha abriu», porque o verde sobre uma
   * senha que ninguém conferiu é o sinal que mente. */
  conferir('…e apaga quando se escreve outra senha',
    /el\('senha'\)\.addEventListener\('input', \(\) => \{[\s\S]{0,120}?sinalDeSenha\(false\)/.test(fonte));
  /* A REGRA VIVE NA FOLHA, e a folha é a que os pacotes servem — por isso se mede a cópia. */
  const css = texto('tools/templates/ciclo.css');
  conferir('a folha desenha o aceite', /\.campo-senha\.ok input \{ border-color: var\(--ok\); \}/.test(css));
  conferir('…e o pacote publicado serve a mesma folha',
    texto(PACOTE + '/assets/style.css').indexOf('.campo-senha.ok input') !== -1);
}

console.log('');
console.log(falhas ? `FALHOU — ${ok} ok, ${falhas} falha(s).` : `TUDO CERTO — ${ok} asserções, 0 falha(s).`);
process.exit(falhas ? 1 : 0);

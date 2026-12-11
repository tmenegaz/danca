#!/usr/bin/env bash
# ============================================================================
# gerar-ciclo.sh — gera a ENTREGA de um Ciclo de Aprendizagem (Regra 16):
#
#   professores/<nome>/ciclos/ciclo-XX/   pacote HTML interligado
#     index.html, plano.html, aula-YY.html, notacao.html,
#     pre-requisitos.html, musicalidade.html, apanhado-historico.html,
#     referencias.html, guia-do-professor.html, assets/style.css,
#     assets/rizoma-*.svg,
#     README.md                 como navegar e usar o material
#
#   O PDF DO CICLO NÃO É GERADO AQUI (20/11/2026). Os dois PDFs que o pacote trazia
#   (`ciclo-XX.pdf` consolidado e `aula-NN.pdf`) saíram: quem imprime é o NAVEGADOR, a partir da
#   própria página, que sempre teve `@media print` e diz o mesmo. O motivo é medido e não é o PDF —
#   ele cabia nos 5 a 6 segundos do passo «Gerar e validar o pacote». O que custava 61 a 68 s era
#   instalar o TeX para o compilar, em toda a geração, mesmo quando ninguém o ia abrir. Ver a
#   entrada de 20/11/2026 no `REGISTRO.md`.
#
#   uso:  tools/gerar-ciclo.sh [<professor>] [XX] [escola]   (padrão histórico: tiago 01 — pendente desde 02/10/2026)
#         tools/gerar-ciclo.sh fokini 01 diaghilev   → pacote do Diaghilev
#
# Fontes (Markdown, editáveis no VS Code):
#   professores/<p>/ciclos/ciclo-XX.conf          manifesto do ciclo (padrões do projeto)
#   professores/<p>/ciclos/ciclo-XX-<escola>.conf contexto institucional + conteúdo da escola
#   professores/<p>/ciclos/ciclo-XX-<escola>-*.md fontes PRÓPRIAS da escola (precedência)
#   professores/<p>/ciclos/ciclo-XX-index.md      índice geral
#   professores/<p>/ciclos/ciclo-XX-<doc>.md      um arquivo por documento
#   biblioteca/guia-do-professor.md               documento COMPARTILHADO (ver abaixo)
#
# A VISTA — hoje o guia de observação — não vem daí: o gerador a ESCREVE a partir do PO e do plano,
# por `tools/gerar-vista.js` (peça 3 da migração). O gatilho é a ausência da fonte escrita à mão:
# `e_vista()` (em lib-fontes.sh) devolve verdadeiro quando o `.md` da variante já saiu.
#
# Decisão — o guia do professor no pacote:
#   O guia é compartilhado (vive na biblioteca), mas o pacote é uma pasta plana.
#   Em vez de duplicar o arquivo em cada professor (sairia de sincronia na primeira
#   edição), o gerador o trata por CAMINHO ESPECIAL: lê de
#   biblioteca/guia-do-professor.md, normaliza e copia para dentro do pacote como
#   `guia-do-professor.html`. A lista `DOCS` de cada ciclo declara
#   `guia-do-professor` (como último item), o que define a ordem no menu e no
#   índice do pacote. Assim o guia é escrito uma vez e aparece em todos os pacotes.
#
# Regras que o script garante:
#   · Pré-requisito 5: sem escola, frequência, dias e duração por dia, não gera;
#   · Regra 10 (camada 2): calcula o calendário real (datas, avaliações, extensão)
#     e injeta no lugar do marcador <!-- CALENDARIO --> dos documentos;
#   · Regra 9: volume conferido contra a faixa da duração de cada dia do ciclo;
#   · barra de navegação fixa em todas as páginas, com a página atual marcada;
#   · índice interno no topo de cada página;
#   · botão "voltar ao topo" e rodapé com identificação do ciclo.
# ============================================================================

set -euo pipefail

# O gerador NAO herda o locale de quem o chama (REGISTRO.md, 23/09/2026).
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib-locale.sh" || exit 1
exigir_locale_utf8 || exit 1

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# Slug do professor (a pasta em professores/). Não se chama PROFESSOR de propósito: os
# manifestos declaram PROFESSOR com o nome de EXIBIÇÃO ("Tiago Menegaz" — vai para o rodapé
# do pacote e para o author: do README), e a variável seria sobrescrita ao carregar o conf.
PROFESSOR_SLUG="tiago"  # default histórico `tiago` — o professor do teste ativo (maria); passe o professor sempre
if [ "$#" -ge 3 ] && ! printf '%s' "${3:-}" | grep -q '^--'; then
  PROFESSOR_SLUG="$1"
  shift
fi
CICLO="${1:-01}"
ESCOLA_SLUG="${2:-}"
CICLOS="$RAIZ/professores/$PROFESSOR_SLUG/ciclos"
CONF_BASE="$CICLOS/ciclo-$CICLO.conf"
CONF_VARIANTE="$CICLOS/ciclo-$CICLO${ESCOLA_SLUG:+-$ESCOLA_SLUG}.conf"
TPL="$RAIZ/tools/templates"
TMP="$(mktemp -d)"
# A FONTE COMPOSTA DE CADA AULA (03/12/2026) — declarada AQUI, e não onde é preenchida, porque a
# tabela «Objetivos por bloco e por aula» a lê ANTES: `set -u` com um array associativo não
# declarado trata o índice como aritmética, e `aula-02` virava «aula: unbound variable».
declare -A AULA_PROSA_DE=()
declare -A AULA_NOTACAO_DE=()
trap 'rm -rf "$TMP"' EXIT

# O MANIFESTO BASE NÃO É OBRIGATÓRIO (22/10/2026).
#
# Ele nasce em `tools/criar-escola.sh`, sob o professor que CRIA a escola — e é a única coisa
# que o gerador exige que aquele ato escreve. Uma turma pode estar na curadoria de OUTRO
# professor: o plano dela é elicitado, `compor-conf.js` escreve o manifesto da variante em
# `professores/<esse professor>/ciclos/`, e a base fica na pasta de quem criou a escola. O
# gerador morria ali — «manifesto base não encontrado» — sem que faltasse dado nenhum: depois de
# `compor-conf.js`, a variante declara o `CICLO`, o `NOME`, o `OBJETIVO_GERAL`, o `DOCS`, o
# `TOTAL_AULAS` e a faixa de volume. A base deixou de ser fonte; passou a ser conveniência.
#
# Medido no run `39652992659` (`murisoca-baiana` × `calango-bale-nivel-1-teste-1`), que é também
# o que derrubou o `Reancorar a cadeia` — `tools/hash-ciclo.sh` tinha a mesma guarda.
#
# Quem verifica que não falta nada é o schema (em `hash-ciclo.sh`) e o Pré-requisito 5 (abaixo),
# e ambos nomeiam o campo que falta. Uma guarda de ARQUIVO não sabia distinguir «falta a base» de
# «falta um dado»: reprovava sempre, mesmo com tudo declarado.
if [ ! -f "$CONF_VARIANTE" ]; then
  echo "erro: manifesto da variante não encontrado: $CONF_VARIANTE" >&2
  echo "  O Pré-requisito 5 (contexto institucional) exige uma variante por escola." >&2
  echo "  Variantes disponíveis:" >&2
  ls -1 "$CICLOS"/ciclo-"$CICLO"-*.conf 2>/dev/null | sed 's|.*/||; s|^|    |' >&2 || true
  exit 1
fi
# A base entra PRIMEIRO, e só quando existe: a variante sobrescreve-a chave a chave.
if [ -f "$CONF_BASE" ]; then
  # shellcheck disable=SC1090
  source "$CONF_BASE"
else
  echo "nota: sem manifesto base ($(basename "$CONF_BASE")) — a variante é o manifesto inteiro"
fi
# shellcheck disable=SC1090
source "$CONF_VARIANTE"
ID="ciclo-$CICLO${VARIANTE:+-$VARIANTE}"

# Resolução das fontes — definição única, compartilhada com tools/hash-ciclo.sh
# (ver o cabeçalho de tools/lib-fontes.sh). A versão da própria variante
# (ciclo-01-ritmos-plano.md) tem precedência sobre a sem sufixo (ciclo-01-plano.md).
# shellcheck source=tools/lib-fontes.sh
source "$RAIZ/tools/lib-fontes.sh"

: "${NOME:?defina NOME no manifesto}"
: "${OBJETIVO_GERAL:?defina OBJETIVO_GERAL no manifesto}"
: "${PROFESSOR:?defina PROFESSOR no manifesto}"
# O DOCS pode ser DECLARADO VAZIO — é o estado da escola recém-criada, e o
# `motor/servidor/escrever-ciclo.js` é quem o preenche quando o plano chega. Por isso a
# exigência é «declarado», não «preenchido»: `${DOCS:?}` recusava `DOCS=""` com «defina
# DOCS no manifesto», mandando o operador editar uma linha que já estava lá (medido em
# 18/10/2026, na escola `valse`). Gerar sem fonte nenhuma continua a ser impossível — a
# lista vazia é recusada em seguida, com o motivo certo.
: "${DOCS?defina DOCS (lista ordenada de documentos) no manifesto}"
if [ -z "$DOCS" ]; then
  echo "erro: DOCS está vazio em $(basename "$CONF_VARIANTE") — o ciclo não tem fonte nenhuma." >&2
  echo "  Quem o preenche é o PLANO eliciado (motor/servidor/escrever-ciclo.js), junto com" >&2
  echo "  DATA_INICIO e DIAS: elicie o plano pela porta e gere depois disso. Se os documentos" >&2
  echo "  já estão escritos, declare-os na ordem do pacote — ex.: DOCS=\"plano aula-01\"." >&2
  exit 1
fi

# ---------------------------------------------------------------------------
# Pré-requisito 5 — contexto institucional e frequência (Regra 18):
# sem escola, frequência, dias de aula e duração por dia, não se gera ciclo.
# ---------------------------------------------------------------------------
for campo in ESCOLA FREQUENCIA DIAS DURACOES DATA_INICIO TOTAL_AULAS; do
  valor="${!campo:-}"
  if [ -z "$valor" ] || printf '%s' "$valor" | grep -q '\['; then
    echo "erro: Pré-requisito 5 incompleto — '$campo' não está declarado em $(basename "$CONF_VARIANTE")." >&2
    echo "  Informe escola, frequência, dias de aula, duração por dia e total de aulas." >&2
    echo "  Estes campos vêm do PLANO elicitado (o calendário fixa o início; a frequência," >&2
    echo "  os dias e a duração vêm do contexto institucional): elicie o plano antes de gerar." >&2
    exit 1
  fi
done

echo "variante: $ESCOLA — $FREQUENCIA ($DIAS) — $DURACAO_POR_DIA"

DUR_CURTA="${DURACOES%%,*}"
DUR_LONGA="${DURACOES##*,}"
[ "$DUR_LONGA" = "$DUR_CURTA" ] && DUR_LONGA=""

volume_declarado() {   # $1 = arquivo ; $2 = duração em minutos
  local arq="$1" dur="$2" campo
  if [ "$dur" -le 60 ]; then campo="volume-total"; else campo="volume-total-$dur"; fi
  sed -n "s/^$campo:[[:space:]]*\"\{0,1\}\([0-9]\{1,\}\).*/\1/p" "$arq" | head -1
}

# ---------------------------------------------------------------------------
# Pré-requisito 4 + Regra 9: cada aula declara a duração, e o volume tem de caber
# na faixa daquela duração — inclusive quando a variante tem dia mais longo.
# ---------------------------------------------------------------------------
PRIMEIRA_AULA=""
for doc in $DOCS; do
  case "$doc" in aula-*) ;; *) continue ;; esac
  arq="$(fonte_md "$doc")"
  [ -f "$arq" ] || continue
  [ -z "$PRIMEIRA_AULA" ] && PRIMEIRA_AULA="$arq"
  grep -q '^duracao:' "$arq" || {
    echo "erro: $arq não declara 'duracao:' no cabeçalho (Pré-requisito 4)." >&2
    exit 1
  }
  for dur in ${DURACOES//,/ }; do
    # A faixa é POR DURAÇÃO. Até 19/10/2026 o `else` lia `VOLUME_MIN_120` para QUALQUER
    # duração acima de 60 — uma aula de 75 min era medida com a régua da de 120, e passava
    # ou reprovava pelo número errado. Agora cada duração tem o seu par: `VOLUME_MIN`/
    # `VOLUME_MAX` para 60, `VOLUME_MIN_<dur>`/`VOLUME_MAX_<dur>` para as demais (o sufixo
    # `_60` também vale, para quem preferir a forma explícita). Sem o par, a recusa diz qual
    # chave declarar — a faixa é norma da escola, e não se inventa.
    declare -n ref_min="VOLUME_MIN_${dur}" 2>/dev/null || ref_min=""
    declare -n ref_max="VOLUME_MAX_${dur}" 2>/dev/null || ref_max=""
    min="${ref_min:-}"
    max="${ref_max:-}"
    if [ "$dur" -le 60 ]; then
      min="${min:-${VOLUME_MIN:-}}"
      max="${max:-${VOLUME_MAX:-}}"
    fi
    unset -n ref_min ref_max 2>/dev/null || true
    # A FAIXA PASSOU A SER CALCULÁVEL (20/11/2026) — `motor/nucleo/volume.js` é a autoridade, e
    # esta linha é a mesma conta, em awk, porque um script de shell não faz `require`.
    #
    # O QUE ACONTECIA. Aqui havia `${VOLUME_MIN:-80}` e `${VOLUME_MAX:-100}` para tudo até 60 min,
    # e RECUSA para tudo o resto: «sem faixa de volume para N min». Uma escola nova nasce a
    # declarar só 60 e 120 (`tools/criar-escola.sh`), portanto 70, 90 e 110 falhavam — e falharam
    # três vezes na mesma noite, cada uma a custar uma geração.
    #
    # A TABELA NÃO ERA PEDAGOGIA, ERA ARITMÉTICA. 60→80-100, 75→100-120, 90→120-150,
    # 110→145-185, 120→150-200: de 4/3 a 5/3 tempos por minuto em todos os cinco pontos. Uma linha
    # recta amostrada cinco vezes. O 80 e o 100 que aqui estavam fixos são exactamente 4/3 e 5/3
    # de 60 — o default era a proporção, escrita à mão e só para uma duração.
    #
    # A ORDEM: declarado ganha; depois a proporção da escola; depois a padrão.
    if [ -z "$min" ] || [ -z "$max" ]; then
      pmin="${VOLUME_POR_MINUTO_MIN:-1.333}"
      pmax="${VOLUME_POR_MINUTO_MAX:-1.667}"
      min="$(awk -v d="$dur" -v p="$pmin" 'BEGIN{printf "%d", int(d*p + 0.9999)}')"
      max="$(awk -v d="$dur" -v p="$pmax" 'BEGIN{printf "%d", int(d*p)}')"
      [ "$max" -lt "$min" ] && max="$min"
    fi
    vol="$(volume_declarado "$arq" "$dur")"
    if [ -z "$vol" ]; then
      campo="volume-total"; [ "$dur" -gt 60 ] && campo="volume-total-$dur"
      echo "erro: $doc não declara '$campo:' para o dia de $dur min (Regra 9)." >&2
      exit 1
    fi
    if [ "$vol" -lt "$min" ] || [ "$vol" -gt "$max" ]; then
      echo "erro: $doc declara $vol tempos em dia de $dur min, fora da faixa $min–$max (Regra 9)." >&2
      exit 1
    fi
  done
done

# Sem uma aula com fonte, o volume não tem de onde sair: `volume_declarado ""` chamava o
# `sed` com caminho vazio e o gerador morria com «sed: can't read : No such file or
# directory» — um erro que não diz nada sobre o que falta (medido em 18/10/2026, com
# `DOCS="plano"` e sem `aula-01` em disco). Fica a recusa com o motivo, e o volume só é
# procurado depois dela.
if [ -z "$PRIMEIRA_AULA" ]; then
  echo "erro: nenhuma 'aula-*' de DOCS tem fonte em disco — não há volume para a Regra 9." >&2
  echo "  DOCS=\"$DOCS\" em $(basename "$CONF_VARIANTE"), mas nenhum $(basename "${CONF_VARIANTE%.conf}")-aula-NN.md correspondente." >&2
  echo "  O ciclo precisa de ao menos uma aula escrita: é dela que saem o volume e o calendário." >&2
  exit 1
fi

# ---------------------------------------------------------------------------
# Regra 10, camada 2 — calendário real: datas, avaliações, extensão e volume
# semanal. O bloco gerado substitui o marcador <!-- CALENDARIO --> das fontes.
# ---------------------------------------------------------------------------
VOL_CURTO="$(volume_declarado "$PRIMEIRA_AULA" "$DUR_CURTA")"
VOL_LONGO=""
[ -n "$DUR_LONGA" ] && VOL_LONGO="$(volume_declarado "$PRIMEIRA_AULA" "$DUR_LONGA")"

EXTRA=()
[ -n "$DUR_LONGA" ] && EXTRA=(--duracao-longa "$DUR_LONGA" --volume-longo "$VOL_LONGO")
# AS AULAS QUE JÁ TÊM DOCUMENTO (21/11/2026) — a quinta coluna do calendário, «Criar a aula»,
# precisa de saber quais são para mostrar a ligação em vez do botão. Quem o diz é o `DOCS` do
# manifesto, que é a lista de documentos que o ciclo declara: a mesma fonte de que a tabela dos
# objetivos já lê a coluna «Aula». Lida por NOME e não por glob, para não colher o elo de
# `historico/` — a armadilha que a `caminhoDoElo` documenta.
AULAS_PRONTA=""
for _doc in ${DOCS:-}; do
  case "$_doc" in
    aula-[0-9]*) AULAS_PRONTA="$AULAS_PRONTA ${_doc#aula-}" ;;
  esac
done
# O PORTÃO DA AULA DADA (22/11/2026) — o `-dados.json` FONTE vai junto, e o `calendario.py` lê dele
# o `aulas[NN]`: o registro do lançamento é o que abre o botão «Criar aula» da aula seguinte. É o
# MESMO facto que a guarda da regeneração lê (`motor/nucleo/aulas-do-ciclo.js`) e o mesmo que o
# índice lê mais abaixo (`ler_lancadas`): uma aula é «dada» quando o lançamento dela está gravado,
# e não quando a data passou. Um ciclo que nasce não tem o ficheiro — o `fonte_dados` devolve o
# caminho na mesma, e o calendário trata a ausência como «nenhuma lançada».
python3 "$RAIZ/tools/calendario.py" \
  --escola "$ESCOLA" \
  --responsavel "${RESPONSAVEL:-}" \
  --frequencia "$FREQUENCIA" \
  --dias "$DIAS" \
  --inicio "$DATA_INICIO" \
  --total "$TOTAL_AULAS" \
  --duracao-curta "$DUR_CURTA" \
  --volume-curto "$VOL_CURTO" \
  ${EXTRA[@]+"${EXTRA[@]}"} \
  --criar-aula \
  --aulas-prontas "$AULAS_PRONTA" \
  --dados "$(fonte_dados)" \
  --saida "$TMP/calendario.md" \
  --vars-arquivo "$TMP/calendario.vars" \
  --aulas-arquivo "$TMP/aulas.tsv"
# shellcheck disable=SC1090
source "$TMP/calendario.vars"
echo "calendário: $PERIODO · $SEMANAS semana(s) · $VOLUME_SEMANAL tempos/semana · formativa $AULA_FORMATIVA ($DATA_FORMATIVA)"

PACOTE="$CICLOS/$ID"
mkdir -p "$PACOTE/assets"

# ---------------------------------------------------------------------------
# Os JSONs do FORMULÁRIO (Fase 2.1). O formulário lê tudo o que precisa AO LADO
# DELE, e o deploy publica SÓ a pasta do pacote — o que não estiver aqui não
# existe para quem abre o site. São três arquivos, e os três são DERIVADOS, como
# o HTML: não são fonte, não entram na âncora.
#
#   po-$CICLO.json         o PO extraído     (tools/validar-po-ciclo.js --json)
#   plano-$CICLO.json      o plano extraído  (tools/validar-plano-ciclo.js --json)
#   plano-aula-NN.json     o plano DA AULA   (tools/validar-aula-ciclo.js --json)
#   plano-aula-NN-anterior.json   o estado de que o atual veio (só existe a partir da 2ª geração)
#   ciclos.json            o índice que o formulário lê primeiro (`.conf` + calendário)
#
# É o MESMO extrator que o gerador já usa para as vistas — uma definição só —,
# aqui GRAVADO em vez de descartado depois de gerar a página. O JSON de DADOS
# entra cifrado, na fase seguinte.
#
# As quatro primeiras são DERIVADAS e reconstruíveis da fonte; vão para o pacote mesmo
# assim, porque é o pacote que é publicado. O `-anterior` só existe depois de uma SEGUNDA
# geração, e é isso que ele significa: a primeira vez não tem elo nenhum atrás.
# ---------------------------------------------------------------------------
node "$RAIZ/tools/validar-po-ciclo.js" "$CICLOS/ciclo-$CICLO-po-schema.json" \
  "$(fonte_md po)" --json > "$PACOTE/po-$CICLO.json" \
  || { echo "erro: não consegui extrair o PO para o pacote (po-$CICLO.json)." >&2; exit 1; }
node "$RAIZ/tools/validar-plano-ciclo.js" "$CICLOS/ciclo-$CICLO-plano-schema.json" \
  "$(fonte_md plano)" --json > "$PACOTE/plano-$CICLO.json" \
  || { echo "erro: não consegui extrair o plano para o pacote (plano-$CICLO.json)." >&2; exit 1; }

# O PLANO DE CADA AULA (ARQUITETURA-AULA.md §1.2 — o item 8 do §10). O ANTERIOR NÃO SE PERDE
# (P-03/P-04): esta é a proveniência do estado anterior do plano — o ajuste não se declara, ele
# se VÊ. É o elo, e não um histórico: guarda o estado de que o atual veio.
#
# CORREÇÃO DE 28/09/2026 — o formulário NÃO lê mais este par. A redação anterior dizia que ele
# precisava do plano "AO LADO DELE para comparar campo a campo e emitir o bloco de ajuste", e que
# "o botão do modo 'ajuste do plano' não tem entrada"; ambas as afirmações caducaram quando o botão
# `#ajustar-plano` foi removido de `tools/templates/lancamento.html` (era erro de assistente: não
# há consumidor para o elo do plano). Os validadores continuam a usar `plano-aula-NN.json`, e o
# guard do `pre-commit` (§2c) continua a ler o diff da fonte `aula-NN.md`; o PAR segue sendo
# produzido como proveniência. Ver o `REGISTRO.md`, 28/09/2026.
#
# Os NN vêm da família `aula-*` em disco (`familias_por_aula`, a MESMA derivação do DOCS em
# lib-fontes.sh), e ela já resolve as TRÊS formas de nome da fonte da aula — `ciclo-01-aula-01`,
# `ciclo-01-<escola>-aula-01` e `ciclo-01-<outro-nome>-aula-01` —, ao mesmo tempo que exclui a
# família `captura-aula-*` pela guarda interna. A fonte de cada NN é resolvida por `fonte_md`,
# onde a da variante vence a compartilhada, e o `[ -f ]` é obrigatório: `fonte_md` devolve
# caminho mesmo quando o arquivo não existe, e o NN pode ter entrado no glob pela escola de OUTRA.
#
# A ausência do schema NÃO derruba o pacote: o schema da aula é por CICLO e por PROFESSOR, e um
# professor pode ainda não o ter (o `tiago` chegou depois do `fokini`). Sem schema não há
# validação — mas o pacote continua a ser gerado, como qualquer outro documento que a variante
# não declarou. Com schema, a fonte tem de fechar: o pacote não sai torto.
#
# A ORDEM importa: o `cp` do anterior vem ANTES do `mv` do atual, e o `mv` é o mesmo rename que o
# `>` faria. Interrompido entre os dois, o anterior fica igual ao atual — o estado "sem elo", que é
# o de antes da primeira gravação —, e a próxima geração o reescreve. O que não se admite é o
# anterior virar uma cópia do NOVO, e é isso que a ordem evita.
AULA_SCHEMA="$CICLOS/ciclo-$CICLO-aula-schema.json"
if [ -f "$AULA_SCHEMA" ]; then
  for aula_nn in $(familias_por_aula aula); do
    aula_src="$(fonte_md "aula-$aula_nn")"
    [ -f "$aula_src" ] || continue
    node "$RAIZ/tools/validar-aula-ciclo.js" "$AULA_SCHEMA" "$aula_src" --json \
      > "$PACOTE/plano-aula-$aula_nn.json.tmp" \
      || { rm -f "$PACOTE/plano-aula-$aula_nn.json.tmp"; echo "erro: a fonte da aula $aula_nn ($aula_src) não fechou com o schema da aula (plano-aula-$aula_nn.json) — veja o relatório acima." >&2; exit 1; }
    # O ELO SÓ SE MOVE QUANDO A AULA MUDA (20/11/2026) — e não se moveu sempre.
    #
    # O `cp` era INCONDICIONAL: cada geração copiava o plano atual para o
    # `-anterior.json`, mudasse ele ou não. O efeito, medido no `ciclo-01-breu-rosa`: uma
    # geração sem alteração nenhuma — «correr para ver se está tudo bem» — apagou um elo de
    # 44 linhas de diferença, e o «anterior» ficou uma CÓPIA do atual.
    #
    # É o contrário do que o parágrafo acima decide («o anterior não se perde»), e é a
    # família que este repositório não admite: a proveniência acrescenta, não edita. Pior
    # ainda num gerador que corre a cada commit que toque as fontes: o elo era destruído por
    # rotina, não por acidente.
    #
    # A guarda é o `cmp`: só se copia quando o plano NOVO difere do que lá está. Sem mudança,
    # o elo fica onde está — e, com mudança, ele passa a ser exatamente o estado anterior, que
    # é o que a §1.2 promete.
    if [ -f "$PACOTE/plano-aula-$aula_nn.json" ] \
       && ! cmp -s "$PACOTE/plano-aula-$aula_nn.json" "$PACOTE/plano-aula-$aula_nn.json.tmp"; then
      cp "$PACOTE/plano-aula-$aula_nn.json" "$PACOTE/plano-aula-$aula_nn-anterior.json"
    fi
    mv "$PACOTE/plano-aula-$aula_nn.json.tmp" "$PACOTE/plano-aula-$aula_nn.json"
  done
fi

# O índice do formulário. Os campos são os que ELE lê (`id`, `escola`, `inicio`,
# `fim`, `arquivo`), os que a lib das vistas lê (`duracao_min`) e o `total_aulas`
# do ciclo. `inicio` e `fim` vêm do CALENDÁRIO — a primeira aula é a ajustada
# para dia de aula, não a data declarada no `.conf`.
#
# `arquivo` é o nome do arquivo de dados DESTA variante POR CONVENÇÃO
# (`ciclo-XX-<escola>-dados.json`), e NÃO o que o `fonte_dados()` resolve: ele
# devolve o nome sem a escola quando o arquivo da variante ainda não existe — o
# que fazia o índice do Ritmos declarar `ciclo-01-dados.json`, um arquivo que
# não existe. O formulário lê este nome: ele é que manda.
#
# O `aulas[]` é o ÍNDICE POR AULA (§4.2 de ARQUITETURA-AULA.md): uma entrada por
# aula, com a data e a hora DECLARADAS pelo TSV do calendário. Ele existe porque o
# cronograma real não é uma progressão de passo fixo: o Ritmos tem 21 aulas em 14
# datas (duas no mesmo dia, uma hora depois) e o Diaghilev tem semanas de 5 e 2
# dias. `intervalo_dias` fica FORA de propósito — um número único só descreveria o
# Duo, e declarar um passo para um cronograma não uniforme trocaria um erro
# silencioso por outro. O `prazo` (§3.1) já TEM produtor — o calendário: ele é fixo por
# aula e sai calculado, com o bloco (§3.2) e o piso de 18h (§3.1); com `FECHAMENTO`
# declarado no `.conf` ele é o teto (§3.4). Só `ancora` (§5) ainda não tem produtor e sai
# NULO: não se inventa valor sem fonte medida.
#
# `CAP_FOLHAS` (§4.2): os NN de aula que TÊM folha de captura na fonte, pela MESMA derivação que o
# pacote usa adiante (`familias_por_aula` + `fonte_md`, e o `[ -f ]` porque `fonte_md` devolve
# caminho mesmo quando o arquivo não existe). Sem esta lista o emissor declarava
# `captura-aula-NN.json` para TODA aula, e o `check-pacote.js` acusava 31 avisos nos ciclos que só
# têm a folha da aula 01 — o índice prometia um config que ninguém produz, e o formulário da aula
# apontaria para um 404. O §4.2 já diz o contrato: `config` omitido = não há folha.
CAP_FOLHAS=""
for folha_nn in $(familias_por_aula captura-aula); do
  [ -f "$(fonte_md "captura-aula-$folha_nn")" ] || continue
  CAP_FOLHAS="$CAP_FOLHAS $folha_nn"
done
# A DATA DA GERAÇÃO — O QUE SOBRA DEPOIS DE O PDF SAIR (20/11/2026).
#
# Aqui viviam 55 linhas a explicar porque é que o `SOURCE_DATE_EPOCH` era a DATA DE INÍCIO DO
# CICLO e não o relógio nem o commit. A razão era uma só, e era do PDF: o pdfTeX escreve
# `\pdfcreationdate` no arquivo, e sem um epoch fixo cada geração gravava a hora atual — o PDF
# versionado aparecia modificado sem nenhuma mudança de conteúdo, e a árvore sujava-se sozinha
# a cada commit.
#
# SEM PDF, NÃO HÁ `/CreationDate` PARA FIXAR. Nenhuma outra saída deste script carimba o instante:
# o `ciclos.json` leva as datas do CALENDÁRIO (`inicio`, `fim`, `data`, `prazo`), todas derivadas
# das fontes, e o `gerado_em` saiu dele por ser juízo de um instante. O `SOURCE_DATE_EPOCH` ficou
# sem leitor e saiu com o PDF.
#
# O `TZ` FICA, e não é zelo: ele é o que faz duas máquinas com fusos diferentes lerem `10:30` como
# o mesmo instante. É barato, não muda nada do que os documentos imprimem, e o dia em que alguém
# voltar a carimbar uma hora neste script já o encontra posto.
TZ=UTC
export TZ
CICLO="$CICLO" ESCOLA="$ESCOLA" INICIO="$DATA_PRIMEIRA_AULA" FIM="$DATA_ULTIMA_AULA" \
TOTAL_AULAS="$TOTAL_AULAS" DURACAO_MIN="$DUR_CURTA" \
AULA_FORMATIVA="$AULA_FORMATIVA" \
PROFESSOR_SLUG="$PROFESSOR_SLUG" \
ARQUIVO="ciclo-$CICLO${VARIANTE:+-$VARIANTE}-dados.json" \
AULAS_TSV="$TMP/aulas.tsv" PLANO_JSON="$PACOTE/plano-$CICLO.json" \
DADOS_FONTE="$(fonte_dados)" FECHAMENTO="${FECHAMENTO:-}" \
CAP_FOLHAS="$CAP_FOLHAS" \
python3 - "$PACOTE/ciclos.json" <<'PY'
import datetime, json, os, sys

br_para_iso = lambda br: '-'.join(reversed(br.split('/')))

# O TSV do calendário (`calendario.py --aulas-arquivo`): `NN \t data \t início \t fim`,
# uma linha por aula, `fim` JÁ incluindo a duração.
def ler_aulas(caminho):
    if not caminho or not os.path.exists(caminho):
        print('aviso: sem o TSV por aula (%s) — o índice sai sem `aulas[]`.' % caminho, file=sys.stderr)
        return []
    aulas = []
    with open(caminho, encoding='utf-8') as f:
        for linha in f:
            if not linha.strip():
                continue
            n, data, inicio, fim = linha.rstrip('\n').split('\t')
            aulas.append({'n': n, 'data': data, 'inicio': inicio, 'fim': fim})
    return aulas

# O PRAZO POR AULA (§3.1 de ARQUITETURA-AULA.md). Duas coisas aqui NÃO são o que parecem:
#
#   1. o prazo NÃO é contado de um carimbo de gravação, e sim do CALENDÁRIO: é fixo, e
#      já nasce sabido no índice. O contador que reinicia a cada gravação é OUTRA coisa
#      (a janela de ajuste do formulário) e não mora aqui;
#   2. o prazo mora NA AULA — é por isso que a aula pulada não tem prazo e não desloca o
#      de nenhuma outra (§3.3): ela simplesmente não tem elo, e a corrente segue.
#
# O BLOCO é o conjunto das aulas da MESMA data (o Ritmos tem duas, uma hora depois), e
# conta o FIM DA ÚLTIMA delas: a aula dupla lança-se uma vez só. Contar "24h antes da
# próxima AULA" daria prazo NEGATIVO nas 7 datas com duas aulas do Ritmos; a correção é
# o bloco, e o que se olha adiante é a próxima DATA — não o próximo elo.
#
#   fim do bloco = fim da ÚLTIMA aula daquela data
#   próxima data = a próxima DATA de aula
#   prazo        = MAIOR entre
#                    (a) 24h antes da próxima data de aula
#                    (b) fim do bloco + 18h          <- o piso: tempo hábil
#
# O piso de 18h NÃO é código morto: é ele que atende o caso denso (aula às 20h, próxima
# às 8h). Medido nos três ciclos vivos ele não dispara — a menor janela real é 23h
# (Diaghilev, terça → quinta) —, mas a calibração é da pesquisadora e o piso fica.
#
# A ÚLTIMA aula do ciclo não tem próxima data: ela recebe o MAIOR prazo já praticado no
# ciclo — a maior janela que o cronograma dele produz (§3.3).
def calcular_prazos(aulas, fechamento):
    momento = lambda data, hora: datetime.datetime.strptime(data + ' ' + hora, '%Y-%m-%d %H:%M')
    fim_do_bloco, inicio_da_data = {}, {}
    for a in aulas:
        fim = momento(a['data'], a['fim'])
        if a['data'] not in fim_do_bloco or fim > fim_do_bloco[a['data']]:
            fim_do_bloco[a['data']] = fim
        inicio = momento(a['data'], a['inicio'])
        if a['data'] not in inicio_da_data or inicio < inicio_da_data[a['data']]:
            inicio_da_data[a['data']] = inicio
    datas = sorted(inicio_da_data)
    proxima = {d: datas[i + 1] for i, d in enumerate(datas[:-1])}
    prazos, janelas = {}, []
    for a in aulas:
        piso = fim_do_bloco[a['data']] + datetime.timedelta(hours=18)
        if a['data'] in proxima:
            # (a) conta do INÍCIO DA PRÓXIMA DATA — o horário DELA, não o desta aula: usar
            # o relógio do bloco corrente é o defeito que já produziu número falso.
            antes = inicio_da_data[proxima[a['data']]] - datetime.timedelta(hours=24)
            prazo = max(antes, piso)
            # A JANELA é o que o professor tem de fato (`prazo` − fim do bloco): é ela que
            # a §3.2 mede, e é a MAIOR delas que a última aula herda (§3.3) — não o maior
            # instante, que numa aula passada cairia no passado.
            janelas.append(prazo - fim_do_bloco[a['data']])
        else:
            # Sem próxima data, herda a MAIOR JANELA já praticada. Um ciclo de uma única
            # data não pratica nenhuma: aí vale o piso, que é o menor prazo possível.
            prazo = fim_do_bloco[a['data']] + (max(janelas) if janelas else datetime.timedelta(hours=18))
        # §3.4: com `FECHAMENTO` declarado, ele é TETO de tudo. Sem ele, valem só os
        # prazos por aula — e a ausência do campo não se inventa.
        if fechamento and prazo > fechamento:
            prazo = fechamento
        prazos[a['n']] = prazo.strftime('%Y-%m-%dT%H:%M')
    return prazos

# `FECHAMENTO="20/12/2026"` (§3.4) — OPCIONAL: vazio (o normal hoje) = só os prazos por
# aula. Declarado, ele é a data até a qual a escola fecha o ciclo; ilegível, o gerador
# PÁRA em vez de adivinhar — é data de escola, não parâmetro de conveniência.
def ler_fechamento(br):
    if not br:
        return None
    try:
        return datetime.datetime.strptime(br_para_iso(br), '%Y-%m-%d')
    except ValueError:
        raise SystemExit('erro: FECHAMENTO="%s" não é DD/MM/AAAA.' % br)

# O MARCO da aula vem do PLANO do ciclo (`marcosPorAula`), casado por NÚMERO de aula.
# O plano abre com prosa (que não é objeto) e o Ritmos declara um BLOCO (`02–20`) que
# não casa com nenhuma aula singular: as duas coisas são descartadas, e a aula fica sem
# marco — a lacuna que o próprio plano declara. Não se inventa o que a aula persegue.
def ler_marcos(caminho):
    if not caminho or not os.path.exists(caminho):
        return {}
    with open(caminho, encoding='utf-8') as f:
        plano = json.load(f)
    marcos = {}
    for x in plano.get('marcosPorAula') or []:
        if not isinstance(x, dict) or 'n' not in x or 'marco' not in x:
            continue
        try:
            marcos[int(str(x['n']).strip())] = x['marco']
        except ValueError:
            continue
    return marcos

# O ÚNICO sinal GRAVADO que o estado consome: o registro da aula no JSON de dados
# (`aulas['NN']`). Todo o resto é derivado do calendário — não há "ato declarado" para ler.
def ler_lancadas(caminho):
    if not caminho or not os.path.exists(caminho):
        return set()
    try:
        with open(caminho, encoding='utf-8') as f:
            return {str(k) for k in (json.load(f).get('aulas') or {})}
    except (ValueError, OSError):
        return set()

# O ESTADO DA AULA NÃO SE ESCREVE NO ÍNDICE (15/11/2026) — DERIVA-SE DE QUEM O LÊ.
#
# Até hoje este gerador gravava, por aula, um `estado` de quatro valores:
#
#   lancada    registro no JSON       o fato virou memória — só ajuste (§1.1)
#   nao_dada   prazo vencido sem
#              registro               a aula pulada (§3.3)
#   dada       prazo aberto e a aula
#              já terminou             o lançamento está em curso
#   planejada  a aula ainda não
#              terminou               a intenção — CRUD livre (§1)
#
# Os quatro valores continuam a existir, e o §1 continua a querer dizer o mesmo. O que muda é
# ONDE eles se calculam. Duas razões, e a segunda é a que decide:
#
#   1. NINGUÉM OS LÊ. O formulário (`lancamento.html`, `estadoDaAula`) recalcula os quatro a
#      partir de `prazo` e do relógio DA PÁGINA — e fá-lo sempre que o índice declara `prazo`,
#      que é o caso de todos os que este gerador escreve. O `estado` do índice só servia aos
#      índices anteriores a essa regra, e esses ficam com o que já lá têm: não se reescreve
#      passado.
#   2. SÃO UM JUÍZO SOBRE O INSTANTE, E O FICHEIRO É VERSIONADO. Um valor que muda quando o
#      relógio passa não é derivado: é carimbo. Medido: `dada` virava `nao_dada` sozinho, o
#      `ciclos.json` aparecia modificado sem ninguém lhe tocar, e o commit seguinte levava
#      dentro um veredito que já estava vencido quando foi gravado.
#
# O QUE FICA: o FATO (`lancada`, booleano — está ou não está no JSON de dados) e a JANELA
# (`prazo`, do calendário). O juízo, que precisa de um «agora», faz-se onde há um agora.

# AS DUAS ENTREGAS — a formativa e a somativa (etapa 2 da Fase A, 11/12/2026).
#
# O DEFEITO, e não é falta de cálculo: a etapa pede que as duas sejam DECLARADAS no índice, e o
# `ciclos.json` não tinha o campo. Quem quisesse saber qual aula é a formativa tinha de saber a
# regra e aplicá-la — e uma regra que se aplica em cada sítio dá resultados diferentes no dia em
# que um sítio a aplica de outra maneira. É a mesma lição do `estado` (15/11/2026): o que se pode
# DERIVAR uma vez, declara-se uma vez.
#
# E A REGRA NÃO SE REPETE AQUI. Ela já vive num sítio só — `tools/calendario.py`, que a usa no
# bloco do calendário e a publica em `AULA_FORMATIVA` (formativa = aula do meio, arredondando para
# cima; somativa = última). Este bloco LÊ o que o calendário declarou; se o cálculo fosse repetido
# em Python aqui, o índice e o documento do ciclo podiam discordar sem ninguém notar.
#
# Sem a formativa declarada pelo calendário, o gerador PÁRA: um índice a que falta a entrega é
# exactamente o defeito que esta etapa fecha, e escrevê-lo em silêncio seria pior do que não o ter.
def ler_formativa(valor, total):
    try:
        n = int(str(valor).strip())
    except (TypeError, ValueError):
        n = 0
    if n < 1 or n > total:
        raise SystemExit('erro: AULA_FORMATIVA="%s" nao e uma aula do ciclo (1..%d).' % (valor, total))
    return n

marcos = ler_marcos(os.environ.get('PLANO_JSON', ''))
lancadas = ler_lancadas(os.environ.get('DADOS_FONTE', ''))
fechamento = ler_fechamento(os.environ.get('FECHAMENTO', ''))
aulas = ler_aulas(os.environ.get('AULAS_TSV', ''))
prazos = calcular_prazos(aulas, fechamento)
total_declarado = int(os.environ['TOTAL_AULAS'])
formativa = ler_formativa(os.environ.get('AULA_FORMATIVA', ''), total_declarado)
# §4.2: `config` só entra na aula que TEM folha na fonte. A lista vem do shell (CAP_FOLHAS), com a
# mesma resolução da folha que o produtor do pacote usa — a variante vence a compartilhada.
cap_folhas = set(os.environ.get('CAP_FOLHAS', '').split())
indice_aulas = []
for a in aulas:
    nn = a['n']
    prazo = prazos.get(nn)
    entrada = {
        'n': nn,
        'data': a['data'],
        'inicio': a['inicio'],
        'fim': a['fim'],
        'marco': marcos.get(int(nn)),
        'lancada': nn in lancadas,
        'ancora': None,        # o `.fipp` da aula (§5) — sem produtor ainda
        'prazo': prazo,        # a janela do prazo (§3.1) — do calendário, não de carimbo
    }
    # A peça de captura DA AULA: a MESMA convenção que a publicação do pacote já usa
    # (`captura-aula-NN.json`), decidida pelo índice — não uma segunda convenção. Omitida quando
    # não há folha na fonte (§4.2): prometer o arquivo sem fonte faz o formulário apontar para 404.
    if nn in cap_folhas:
        entrada['config'] = 'captura-aula-%s.json' % nn
    # AS ENTREGAS DA AULA, e o campo só existe onde há entrega — como o `config`. Um ciclo de uma
    # aula só tem uma aula que e as duas coisas, e o indice diz as duas: e o que ela e.
    entregas = []
    if int(nn) == formativa:
        entregas.append('formativa')
    if int(nn) == total_declarado:
        entregas.append('somativa')
    if entregas:
        entrada['entregas'] = entregas
    indice_aulas.append(entrada)

indice = {
    # O ÍNDICE NÃO LEVA CARIMBO — E ISSO É UMA REGRA, NÃO UMA AUSÊNCIA (15/11/2026).
    #
    # Havia aqui um `gerado_em` (a hora a que o ficheiro foi escrito). Ele não tinha leitor
    # nenhum, e o facto que ele afirmava já está no `git log` — com a vantagem de que o `git log`
    # diz QUEM mudou o quê e não se reescreve. Num ficheiro versionado, um carimbo é uma linha que
    # muda sem o conteúdo mudar: a árvore suja-se sozinha, o commit seguinte leva dentro uma
    # alteração que ninguém fez, e quem procura o que mudou encontra a data primeiro.
    #
    # É a MESMA REGRA QUE AS VISTAS JÁ TÊM, e está escrita numa prova: `provar-indice-de-lancamentos`
    # exige «duas corridas, o mesmo texto» e «não leva carimbo de tempo por omissão» (lá, o
    # carimbo é opt-in, com `--com-data`). Aqui não há opt-in porque não há leitor.
    #
    # A data que o índice TINHA de dizer continua dita, e por outro caminho: `inicio`/`fim` são o
    # calendário (fonte), e `prazo` é o instante-limite de cada aula. Quem quiser saber quando este
    # texto foi escrito pergunta ao git, que é o único sítio onde essa resposta não mente.
    '_nota': 'Indice gerado por tools/gerar-ciclo.sh (nao editar a mao). O formulario de '
             'lancamento de aula le este arquivo primeiro e, do ciclo escolhido, busca o '
             'arquivo de dados declarado em "arquivo". O `aulas[]` e o INDICE POR AULA: '
             'a data e a hora de cada aula sao DECLARADAS ali, nao derivadas de um passo '
             'fixo. `ancora` sai nulo enquanto nao tiver produtor; `prazo` (§3.1) e o '
             'instante-limite de lancamento da aula, calculado do calendario. `lancada` e o '
             'FATO (a aula esta ou nao no JSON de dados). `estado` NAO esta aqui: ele e o '
             'juizo de um instante, e quem o calcula e quem tem um agora — o formulario, em '
             '`estadoDaAula`. `entregas` e a avaliacao FORMATIVA e a SOMATIVA, declaradas na '
             'aula em que caem: formativa = aula do meio (arredondando para cima), somativa = '
             'ultima — as duas lidas do calendario, que e quem as calcula. O campo so existe na '
             'aula que tem entrega. Este arquivo nao leva carimbo de tempo: gerar duas vezes sem '
             'mudar nada tem de dar o mesmo texto.',
    'ciclos': [{
        'id': os.environ['CICLO'],
        # O SLUG da pasta (`professores/<slug>/`), não o nome de exibição: é por ele que o
        # backend endereça o pacote, e o pacote publicado não tem outro lugar de onde tirá-lo.
        # `escola` NÃO serve para isso — ela é o nome de exibição ("Diaghilev"), e o slug da
        # variante só existe dentro do nome do arquivo de dados.
        'professor': os.environ['PROFESSOR_SLUG'],
        'escola': os.environ['ESCOLA'],
        'inicio': br_para_iso(os.environ['INICIO']),
        'fim': br_para_iso(os.environ['FIM']),
        'total_aulas': int(os.environ['TOTAL_AULAS']),
        'duracao_min': int(os.environ['DURACAO_MIN']),
        'arquivo': os.environ['ARQUIVO'],
        'aulas': indice_aulas,
    }],
}
with open(sys.argv[1], 'w', encoding='utf-8') as f:
    json.dump(indice, f, ensure_ascii=False, indent=2)
    f.write('\n')
PY

# A CONFIG DA FOLHA DE CAPTURA (peça d): os blocos, o grão e — por coluna — o rótulo, a CHAVE e o
# TIPO. O extrator lê a folha por FORMA (os títulos mudam por ciclo: "syllabus RAD" no Duo, "método
# RAD" + um bloco "Par" no Ritmos) e a DECLARAÇÃO do schema diz o que a folha não pode dizer (o par
# rótulo ↔ chave e o tipo). Coluna da folha que o schema não declara NÃO é inventada: o extrator sai
# com erro, o pacote não é escrito e a mensagem diz qual coluna falta declarar. Derivado: não é
# fonte, não entra na âncora.
# UM CONFIG POR AULA (Defeito 1, ARQUITETURA-AULA.md §4.1): a folha da aula 02 pode ter colunas
# que a da 01 não tem, e enquanto o config era um só por ciclo os quatro formulários da Diaghilev
# saíam idênticos. Os NN vêm da família `captura-aula-*` em disco (`familias_por_aula`, a MESMA
# derivação que o DOCS usa em lib-fontes.sh) e a folha de cada NN é resolvida por `fonte_md` — a da
# variante vence a compartilhada. O `[ -f ]` é obrigatório: `fonte_md` devolve caminho mesmo quando
# o arquivo não existe, e o NN pode ter entrado no glob pela folha de OUTRA escola.
CAP_SCHEMA="$CICLOS/ciclo-$CICLO-captura-schema.json"
# A DECLARAÇÃO DA CAPTURA MORA COM A VARIANTE (07/11/2026), não no schema: o schema é cópia do
# molde e o expurgo preserva-o, e por isso a declaração de uma escola sobrevivia à escola. O
# caminho é o mesmo que `motor/servidor/escrever-ciclo.js` grava
# (`caminhoDaDeclaracaoDeCaptura`), e é reconhecido pelo expurgo (`ehArquivoDaEscola`).
CAP_DECLARACAO="$CICLOS/ciclo-$CICLO-$VARIANTE-captura-declaracao.json"
CAP_DECL_ARGS=()
[ -f "$CAP_DECLARACAO" ] && CAP_DECL_ARGS=(--declaracao "$CAP_DECLARACAO")
for cap_nn in $(familias_por_aula captura-aula); do
  cap_src="$(fonte_md "captura-aula-$cap_nn")"
  [ -f "$cap_src" ] || continue
  node "$RAIZ/tools/validar-captura-ciclo.js" "$CAP_SCHEMA" "$cap_src" \
    --variante "$VARIANTE" "${CAP_DECL_ARGS[@]}" --json > "$PACOTE/captura-aula-$cap_nn.json" \
    || { echo "erro: a folha de captura da aula $cap_nn não fechou com o schema (captura-aula-$cap_nn.json) — veja o relatório acima." >&2; exit 1; }
done

# O CONFIG DO CICLO continua saindo: é o que o formulário publicado lê hoje (`captura-<id do
# ciclo>.json`, tools/templates/lancamento.html) e apagá-lo quebraria o formulário até o B3b. Ele É
# o config da aula 01 — sai do arquivo já validado acima, para não depender de ordem nem de cópia
# fora do disco.
if [ -f "$PACOTE/captura-aula-01.json" ]; then
  cp "$PACOTE/captura-aula-01.json" "$PACOTE/captura-$CICLO.json"
else
  echo "erro: a folha de captura da aula 01 ($(fonte_md captura-aula-01)) não está no disco — sem ela não há captura-$CICLO.json." >&2
  exit 1
fi

# O JSON de DADOS vai para o pacote CIFRADO (decisão de 20/09): o pacote é PÚBLICO e ele traz o
# lançamento por aluna — é o mesmo cuidado dos acompanhamentos, com a mesma senha (a da escola), e
# a definição dela mora em tools/lib-senhas.sh. Sem senha, o arquivo NÃO vai e o check-pacote
# reprova: silêncio, aqui, seria pior que erro.
# shellcheck source=tools/lib-senhas.sh
. "$RAIZ/tools/lib-senhas.sh"
DADOS="$(fonte_dados)"
DESTINO="$PACOTE/ciclo-$CICLO${VARIANTE:+-$VARIANTE}-dados.json"
CIFRADO_PELO_WORKER="${DADOS%.json}.cifrado.json"
if [ ! -f "$DADOS" ]; then
  echo "aviso: sem $DADOS — o pacote sai sem o JSON de dados, e o formulário não abre este ciclo" >&2
elif [ -f "$CIFRADO_PELO_WORKER" ]; then
  # Caminho (a): o Worker cifrou o `-dados.json` no «Guardar» do PO — a senha vive em SENHA_CRIPTO,
  # dentro do Cloudflare. O gerador só COPIA o resultado; nunca vê a senha.
  cp "$CIFRADO_PELO_WORKER" "$DESTINO" \
    || { echo "erro: não consegui copiar o JSON de dados cifrado para o pacote." >&2; exit 1; }
elif senha="$(senha_da_escola)"; then
  # Fallback (escolas legadas, que ainda cifram aqui com a senha de tools/.senhas-locais).
  SENHA="$senha" node "$RAIZ/tools/cifrar-dados.js" "$DADOS" "$DESTINO" \
    || { echo "erro: não consegui cifrar o JSON de dados para o pacote." >&2; exit 1; }
else
  echo "aviso: o JSON de dados NÃO foi para o pacote (sem senha) — o check-pacote.js vai reprovar" >&2
fi

# A PÁGINA DO FORMULÁRIO (Fase 2.3). O formulário nasceu no experimento; aqui ele é TEMPLATE
# versionado (tools/templates/lancamento.html) e o gerador o publica no pacote — junto das duas libs
# que ele consome (lib-vistas.js e lib-cifra.js) e do `nav.js` que ele COMPARTILHA com as páginas de
# documento, porque o pacote é o que se publica e a página lê tudo AO LADO DELA: as libs em assets/,
# o índice, os JSONs de entrada e o JSON de dados cifrado.
cp "$TPL/lancamento.html" "$PACOTE/lancamento.html"
cp "$RAIZ/tools/lib-vistas.js" "$RAIZ/tools/lib-cifra.js" "$TPL/nav.js" "$PACOTE/assets/"
# A TAXONOMIA DOS EIXOS VAI TAMBÉM (20/11/2026). O formulário decidia a que eixo pertence um bloco
# com uma SEGUNDA cópia da regra — comparava o rótulo inteiro («Técnica — Barra») com as dimensões
# do PO, e os blocos escritos com o prefixo caíam fora dos três eixos. O módulo é puro e tem o
# mesmo embrulho do `lib-vistas.js` (Node por `module.exports`, browser por global `Eixos`), por
# isso é copiado tal e qual — sem reescrita e sem build.
cp "$RAIZ/motor/nucleo/eixos.js" "$PACOTE/assets/eixos.js"

# ---------------------------------------------------------------------------
# 0) Normalização dos ids: TODA fonte passa por aqui antes de virar HTML,
#    para que os dois formatos tenham exatamente as mesmas âncoras (ASCII).
# ---------------------------------------------------------------------------
# ---------------------------------------------------------------------------
# Caminho da fonte de um documento: definido em tools/lib-fontes.sh, junto com
# fontes_do_ciclo() — a MESMA definição usada por tools/hash-ciclo.sh, para que o
# que entra no pacote e o que entra no hash nunca divirjam (foi essa divergência
# que fez o pacote da Ritmos sair com o plano da Duo).
# ---------------------------------------------------------------------------

mkdir -p "$TMP/src"
# Acompanhamentos: vista por aluna, gerada sob demanda a partir do PO e dos
# relatórios pós-aula. NÃO entram em DOCS (aquela lista é estática; estes são por
# aluna) e, por isso, também não entram no hash da âncora: são derivados, não fontes.
if [ -x "$RAIZ/tools/gerar-acompanhamento.sh" ]; then
  "$RAIZ/tools/gerar-acompanhamento.sh" "$PROFESSOR_SLUG" "$CICLO" "$VARIANTE" || \
    echo "aviso: não foi possível gerar os acompanhamentos deste ciclo" >&2
fi
ACOMP_DOCS=""
for f in "$CICLOS"/ciclo-"$CICLO"-"$VARIANTE"-acompanhamento-*.md; do
  [ -f "$f" ] || continue
  ACOMP_DOCS="$ACOMP_DOCS $(basename "$f" | sed "s/^ciclo-$CICLO-$VARIANTE-//; s/\.md$//")"
done
ACOMP_DOCS="${ACOMP_DOCS# }"

# As páginas de FERRAMENTA: têm HTML no pacote mas NÃO são documento — não entram em DOCS, não vão
# ao pacote e não têm fonte `.md` (o rótulo do menu é declarado no gerador, como o do caderno). Hoje
# é uma só: o formulário de lançamento (Fase 2.3).
FERRAMENTAS="lancamento"

# O LINK dos formulários da porta — a porta de elicitação, promovida ao Worker de produção. É um
# item EXTERNO (uma rota do Worker), não um `$doc.html` do pacote — por isso não entra em DOCS
# nem em FERRAMENTAS e é tratado à parte, dentro do grupo "Área do Professor". O caminho leva o
# contexto do ciclo, para a porta abrir já identificada. As rotas `/plano-observacao/`,
# `/plano-ensino/` e `/anamnese/` são servidas pelo Worker de produção (`workers/principal.js`,
# `motor/servidor/producao.js`).
# A porta serve TRÊS fontes (anamnese, plano, po). O menu da Área do Professor expõe AS TRÊS,
# cada uma com a SUA URL: a anamnese em `/anamnese/` (fonte padrão), o plano de ensino em
# `/plano-ensino/` (`?fonte=plano`) e o PO em `/plano-observacao/` (`?fonte=po`). O plano de
# ensino deixou de entrar pelo PO: virou rota própria, no mesmo nível das outras duas.
ANAMNESE_URL="/anamnese/?professor=$PROFESSOR_SLUG&escola=${VARIANTE:-$ESCOLA_SLUG}&ciclo=$CICLO"
PLANO_URL="/plano-ensino/?professor=$PROFESSOR_SLUG&escola=${VARIANTE:-$ESCOLA_SLUG}&ciclo=$CICLO&fonte=plano"
PO_URL="/plano-observacao/?professor=$PROFESSOR_SLUG&escola=${VARIANTE:-$ESCOLA_SLUG}&ciclo=$CICLO&fonte=po"

# AS FONTES QUE A COMPOSIÇÃO PRECISA, NORMALIZADAS ANTES DO LAÇO PRINCIPAL (03/12/2026).
#
# A tabela «Objetivos por bloco e por aula» é montada dentro do laço, e lê as âncoras dos
# exercícios das fontes COMPOSTAS. Elas têm de existir antes de o primeiro documento ser gerado —
# e por isso a normalização das aulas e da notação sobe para aqui. O laço principal volta a
# normalizá-las; é a mesma entrada e a mesma saída, e por isso a repetição não custa nada.
if [ -f "$(fonte_md notacao)" ]; then
  for _doc in $DOCS; do
    case "$_doc" in aula-*|notacao) ;; *) continue ;; esac
    _origem="$(fonte_md "$_doc")"
    [ -f "$_origem" ] || continue
    mkdir -p "$TMP/src"
    python3 "$RAIZ/tools/normalizar-ids.py" "$_origem" "$TMP/src/ciclo-$CICLO-$_doc.md"
  done
fi

# A aula em prosa combina a fonte da aula com os exercícios declarados na fonte de Notação.
# É uma saída derivada: preserva compasso, contagem e descrição, mas omite a coluna de sinais.
AULA_PROSA_SRC=""
AULA_NOTACAO_SRC=""
AULA_FONTE="$TMP/src/ciclo-$CICLO-aula-01.md"
NOTACAO_FONTE="$TMP/src/ciclo-$CICLO-notacao.md"
# CADA AULA, E NÃO SÓ A PRIMEIRA (03/12/2026).
#
# Palavras dela: «Eu também já dei a aula 2 […] só que a coluna exercício está vazia […] essa
# tabela aqui tem que ser atualizada.» Este bloco compunha SÓ a `aula-01`: a página da aula 2
# nunca recebia as secções `### N. Bloco — Exercício {#id}`, e a tabela «Objetivos por bloco e por
# aula» — que lê essas âncoras — ficava com «—» nos objetivos 2 e 3.
#
# O laço percorre as aulas que o `DOCS` declara. O que ele NÃO faz é inventar: a aula sem fonte
# continua de fora, com o aviso do laço principal.
if [ -f "$NOTACAO_FONTE" ]; then
  for _doc in $DOCS; do
    case "$_doc" in aula-*) ;; *) continue ;; esac
    _fonte="$TMP/src/ciclo-$CICLO-$_doc.md"
    [ -f "$_fonte" ] || continue
    AULA_PROSA_DE["$_doc"]="$TMP/src/ciclo-$CICLO-$_doc-prosa.md"
    node "$RAIZ/tools/gerar-aula-prosa.js" "$_fonte" "$NOTACAO_FONTE" \
      "${AULA_PROSA_DE[$_doc]}" || exit 1
    AULA_NOTACAO_DE["$_doc"]="$TMP/src/ciclo-$CICLO-$_doc-com-notacao.md"
    node "$RAIZ/tools/gerar-aula-prosa.js" --notacao "$_fonte" "$NOTACAO_FONTE" \
      "${AULA_NOTACAO_DE[$_doc]}" || exit 1
  done
  AULA_PROSA_SRC="${AULA_PROSA_DE[aula-01]:-}"
  if [ -f "$AULA_FONTE" ]; then
    AULA_NOTACAO_SRC="$TMP/src/ciclo-$CICLO-notacao-com-aula.md"
    node "$RAIZ/tools/gerar-aula-prosa.js" --notacao "$AULA_FONTE" "$NOTACAO_FONTE" \
      "$AULA_NOTACAO_SRC" || exit 1
  fi
fi

for doc in index $DOCS $ACOMP_DOCS; do
  if e_vista "$doc"; then
    # A VISTA é GERADA (peça 3 da migração): o PO e o plano passam pelos extratores e pela lib das
    # vistas, e o texto sai DETERMINÍSTICO — sem carimbo — para o pacote ser reconstruível. A fonte
    # escrita à mão saiu; quem escreve agora é esta linha.
    src="$TMP/src/ciclo-$CICLO-$doc.de-vista.md"
    if ! node "$RAIZ/tools/gerar-vista.js" "$PROFESSOR_SLUG" "$CICLO" "$VARIANTE" "$doc" > "$src"; then
      echo "erro: não consegui gerar a vista '$doc' (ciclo $CICLO-$VARIANTE)." >&2
      exit 1
    fi
  else
    src="$(fonte_md "$doc")"
  fi
  [ -f "$src" ] || continue
  destino="$TMP/src/ciclo-$CICLO-$doc.md"
  python3 "$RAIZ/tools/normalizar-ids.py" "$src" "$destino"
  # Regra 10, camada 2: injeta o calendário real (calculado da variante) no lugar
  # do marcador <!-- CALENDARIO -->, se o documento tiver o marcador
  if grep -q '<!-- CALENDARIO -->' "$destino"; then
    python3 - "$destino" "$TMP/calendario.md" <<'PY'
import sys, pathlib
alvo = pathlib.Path(sys.argv[1])
cal = pathlib.Path(sys.argv[2]).read_text(encoding='utf-8').strip()
texto = alvo.read_text(encoding='utf-8')
# Mesma armadilha do `<!-- NAV -->` (ver o bloco do `lancamento.html`): o `replace` sem limite
# injetaria o calendário em TODAS as ocorrências do marcador, e o bloco duplicado repetiria o
# `id="calendario-do-ciclo"` na página. Falha alto em vez de duplicar calado.
marca = texto.count('<!-- CALENDARIO -->')
if marca != 1:
    sys.exit('%s: marcador <!-- CALENDARIO --> aparece %d vezes (esperado 1).'
             % (alvo.name, marca))
alvo.write_text(texto.replace('<!-- CALENDARIO -->', cal), encoding='utf-8')
PY
  fi

  # «OBJETIVOS POR BLOCO E POR AULA» (26/10/2026) — a tabela-resumo do plano, e o MESMO
  # mecanismo do calendário logo acima, pela mesma razão: ela é DERIVADA e CRESCE.
  #
  # O que ela substitui é a tabela inteira da sequência (bloco · objetivo · conteúdo do nível ·
  # tempos · compasso), que duplicava linha a linha o que a `aula-NN.md` já tem — as duas vêm da
  # MESMA resposta da elicitação. Aqui sai o cruzamento bloco × objetivo → a aula em que aquele
  # objetivo é o marco, com link para a sequência detalhada dentro da aula.
  #
  # Escrita na FONTE, ela seria o retrato do dia da elicitação: o professor acrescenta marcos ao
  # plano e a tabela não cresceria. Por isso é o gerador que a monta, de `plano-$CICLO.json`
  # (já extraído acima) mais a lista de aulas que o pacote vai ter. O link só aparece quando a
  # página da aula existe de facto — link para página inexistente é âncora morta.

  if grep -q '<!-- OBJETIVOS -->' "$destino"; then
    # O ÍNDICE DOS EXERCÍCIOS (21/11/2026). A coluna «Exercício» liga cada linha ao exercício
    # daquele bloco dentro da aula — «Solo» e «Barra» deixam de levar ao mesmo sítio. O índice sai
    # da FONTE da notação, que é quem declara as âncoras (`### N. Bloco — Exercício {#id}`).
    # Passa-se só a aula que tem exercícios declarados hoje: a notação é o documento do ciclo que
    # os compõe, e o mapa abaixo cresce quando ela crescer.
    #
    # A ÂNCORA SÓ SE CITA SE A PÁGINA QUE A CARREGA VAI EXISTIR (24/11/2026). A aula ganha as
    # secções `### N. Bloco — Exercício {#id}` quando o gerador a compõe COM a notação — e isso
    # exige `notacao` no `DOCS` (é o laço das fontes, acima, que copia o `.md` para `$TMP/src`).
    # A tabela lia `fonte_md notacao` direto do repositório e citava 16 âncoras que a aula não
    # tinha: o `check-pacote` reprovou-as como «âncora inexistente em aula-01.html» no run
    # `45382567181`, e a causa não era a tabela — era o `DOCS` sem `notacao`. Fica a guarda do
    # lado de cá: o que a página não vai ter, a tabela não cita.
    EXERCICIOS_ARG=()
    case " $DOCS " in
      *" notacao "*)
        # UMA ENTRADA POR AULA (03/12/2026) — a notação já traz um bloco por aula, e a fonte
        # composta de cada uma tem só os SEUS exercícios e as SUAS âncoras. Antes passava-se só
        # `aula-01=`, e era por isso que a coluna «Exercício» saía «—» nas outras.
        for _doc in $DOCS; do
          case "$_doc" in aula-*) ;; *) continue ;; esac
          _nn="${_doc#aula-}"
          if [ -n "${AULA_PROSA_DE[$_doc]:-}" ]; then
            EXERCICIOS_ARG+=(--exercicios "$_doc=${AULA_PROSA_DE[$_doc]}")
          elif [ "$_doc" = "aula-01" ] && [ -f "$(fonte_md notacao)" ]; then
            EXERCICIOS_ARG+=(--exercicios "aula-01=$(fonte_md notacao)")
          fi
        done
        ;;
    esac
    node "$RAIZ/tools/tabela-objetivos.js" "$PACOTE/plano-$CICLO.json" $DOCS \
      ${EXERCICIOS_ARG[@]+"${EXERCICIOS_ARG[@]}"} > "$TMP/objetivos.md" \
      || { echo "erro: não consegui montar «Objetivos por bloco e por aula» (plano-$CICLO.json)." >&2; exit 1; }
    python3 - "$destino" "$TMP/objetivos.md" <<'PY'
import sys, pathlib
alvo = pathlib.Path(sys.argv[1])
tabela = pathlib.Path(sys.argv[2]).read_text(encoding='utf-8').strip()
texto = alvo.read_text(encoding='utf-8')
# A mesma armadilha do `<!-- CALENDARIO -->`: o `replace` sem limite injetaria a tabela em
# TODAS as ocorrências, e a tabela repetida repetiria as linhas do cruzamento.
marca = texto.count('<!-- OBJETIVOS -->')
if marca != 1:
    sys.exit('%s: marcador <!-- OBJETIVOS --> aparece %d vezes (esperado 1).'
             % (alvo.name, marca))
alvo.write_text(texto.replace('<!-- OBJETIVOS -->', tabela), encoding='utf-8')
PY
  fi
done


# Âncoras estáveis: são as mesmas no HTML (#id da página) e no menu do pacote,
# e é isso que permite ligar de um arquivo a outro sem quebrar em nenhum formato.
declare -A ANCORA=(
  [index]="indice-geral"
  [plano]="plano-do-ciclo"
  [notacao]="notacao-em-benesh"
  [pre-requisitos]="condicoes-pre-existentes"
  [musicalidade]="musicalidade"
  [apanhado-historico]="apanhado-historico"
  [referencias]="referencias-bibliograficas"
  [guia-do-professor]="guia-do-professor"
  [metodo]="metodo"
)
ancora() { printf '%s' "${ANCORA[$1]:-ciclo-$CICLO-$1}"; }

# A fonte que o PACOTE lê de um documento. Para a VISTA, é o texto que o gerador acabou de
# escrever (em $TMP): a fonte dela não existe no disco antes de o pacote rodar — e o menu, o
# rodapé e o corpo precisam da MESMA resposta. Para os demais, é o .md versionado.
src_do_doc() {
  if e_vista "$1"; then
    printf '%s' "$TMP/src/ciclo-$CICLO-$1.de-vista.md"
  else
    fonte_md "$1"
  fi
}

# Rótulo do menu: o título declarado no YAML do próprio documento
rotulo() {
  local src
  # O caderno não tem front-matter (é registro, não documento): sem este caso o
  # item do menu sairia vazio, porque a extração abaixo depende de `title:`.
  # O METODO.md também não tem front-matter — e é documento congelado: o rótulo
  # vem daqui, não de um `title:` acrescentado à fonte (`Método` é o H1 dele).
  case "$1" in
    caderno-*) printf 'Caderno'; return ;;
    metodo) printf 'Método'; return ;;
    # A harmonização é DERIVADA (não é fonte congelada) e passou a nascer com
    # `title:`; o caso fica como esteio do rótulo — a mesma razão do `metodo`:
    # se a fonte derivada ainda não tiver o front-matter, o menu não sai vazio.
    harmonizacao) printf 'Harmonização de linguagem'; return ;;
    # A página do formulário não tem fonte `.md` — o rótulo é declarado aqui (decisão de 20/09:
    # "Lançamento de aula — formulário eletrônico", ao lado da captura, na Área do Professor).
    lancamento) printf 'Lançamento de aula — formulário eletrônico'; return ;;
    # Havia um caso para `relatorio-aula-*` aqui até 2026-09-20: a fonte se chamava
    # `relatorio-aula-NN` e o `title:` dela dizia "Relatório pós-aula … (preview)" — o
    # rótulo era corrigido no gerador porque a CHAVE MENTIA. A chave passou a se chamar
    # `guia-de-observacao-NN` e o `title:` da fonte diz o que o documento é; o caso saiu,
    # porque o rótulo agora vem da fonte e o remendo não tem mais razão de existir.
  esac
  src="$(src_do_doc "$1")"
  if [ -f "$src" ]; then
    sed -n 's/^title:[[:space:]]*"\{0,1\}\([^"]*\)"\{0,1\}[[:space:]]*$/\1/p' "$src" | head -1
  fi
}

# Rótulo de item do MENU. Igual ao `rotulo()`, com uma marca de DÍVIDA: a Musicalidade e o Guia de
# observação são gerados por demanda (o formulário de lançamento) e saem do menu quando a verificação
# da cadeia de custódia existir — até lá ficam marcados. SÓ NO MENU: o `title:` da página e o
# sumário do documento continuam limpos, porque o que está marcado é a NAVEGAÇÃO, não o documento.
# a marca não entra no `rotulo()`: ele serve o menu, o rodapé e o README, e o rodapé não é o menu.
rotulo_no_menu() {
  case "$1" in
    musicalidade|guia-de-observacao-*) printf '%s (remover)' "$(rotulo "$1")" ;;
    *) rotulo "$1" ;;
  esac
}

# ---------------------------------------------------------------------------
# Rodapé: a lista de documentos é DERIVADA de DOCS, não fixa no template.
# Antes o template trazia as páginas do ciclo de fundamentos (notação,
# pré-requisitos, musicalidade, apanhado histórico) escritas à mão — e num ciclo
# que não tem esses documentos (pas de deux) o rodapé saía com links mortos, o
# que o validador reprovava. Agora o rodapé mostra o que o ciclo realmente tem.
# ---------------------------------------------------------------------------
rodape_docs() {   # $1 = documento atual (o rodapé é o DELE, não a lista do ciclo)
  # O «Índice do ciclo» (index.html) saiu do rodapé junto com o «Início» do menu: repetia
  # o Plano. O rodapé começa no Plano, que é a porta de entrada do conteúdo do ciclo.
  #
  # O RODAPÉ É CONTEXTUAL (28/10/2026). Antes, todas as páginas levavam os sete links do
  # ciclo — inclusive o da própria página, e atalhos de tarefas que nada têm a ver com o
  # documento aberto. Na aula, o professor via «Plano» (rótulo que não diz de que plano se
  # trata) e não via a captura daquela aula; no plano, via «Notação» e
  # «Glossário», que ele abre a partir da aula. Agora cada documento declara a sua lista
  # curta, e o plano leva o nome do ciclo para não se confundir com o plano de ensino.
  local atual="${1:-}" doc r saida='' itens=()
  case "$atual" in
    plano)
      # A página do plano é a porta do conteúdo: o que se procura a partir dela é a fonte
      # (referências).
      itens=(referencias) ;;
    aula-*)
      # A ordem é a do trabalho na aula: o que ela segue (plano), a leitura em notação e a
      # folha para levar para a sala.
      #
      # O «PDF DA AULA» SAIU DAQUI (20/11/2026). Ele apontava para `aula-01.pdf`, que deixou de
      # ser gerado — e um link para um ficheiro que já não nasce é um 404 com aparência de
      # entrega. Quem imprime é o navegador, a partir desta mesma página.
      itens=(plano notacao "captura-$atual") ;;
    captura-aula-*)
      # A folha de captura é a da aula: volta para a leitura em prosa.
      itens=(plano "aula-${atual#captura-aula-}") ;;
    notacao)
      itens=(plano glossario-benesh) ;;
    glossario-benesh)
      itens=(plano notacao) ;;
    referencias|harmonizacao)
      itens=(plano) ;;
    *)
      itens=(plano) ;;
  esac
  for doc in "${itens[@]}"; do
    case "$doc" in
      plano)
        # O rótulo diz QUAL plano: o do ciclo, e não o plano de ensino da turma.
        saida="${saida:+$saida &middot; }<a href=\"plano.html\">Plano do Ciclo $CICLO</a>"
        continue ;;
      aula-*)   # a página da aula, com o número — e não o título inteiro, que é longo
        [ -f "$(src_do_doc "$doc")" ] || continue
        saida="${saida:+$saida &middot; }<a href=\"$doc.html\">Aula ${doc#aula-}</a>"
        continue ;;
      captura-aula-*)   # a folha de captura daquela aula
        [ -f "$(src_do_doc "$doc")" ] || continue
        saida="${saida:+$saida &middot; }<a href=\"$doc.html\">Captura para impressão</a>"
        continue ;;
    esac
    [ -f "$(src_do_doc "$doc")" ] || continue
    r="$(rotulo "$doc")"
    saida="${saida:+$saida &middot; }<a href=\"$doc.html\">$r</a>"
  done
  # SEM O `&middot;` DO PDF: o rodapé passa a acabar no último documento. Antes ele imprimia
  # «… &middot; <PDF>», e o PDF era sempre o último item; sem ele, o separador ficaria pendurado.
  printf '%s' "$saida"
}

# ---------------------------------------------------------------------------
# Barra de navegação fixa (uma por página, com a atual marcada)
# ---------------------------------------------------------------------------
gerar_nav() {
  # $1 = doc atual (ou "plano-observacao" para a porta); $2 = arquivo de saída;
  # $3 = prefixo de link OPCIONAL (vazio nas páginas do pacote, "/" na porta).
  local atual="$1" destino="$2" prefixo="${3:-}" doc r
  # O href de um link interno: prefixa com $prefixo — menos quando o caminho já é
  # absoluto (começa com `/`, ex. o PO_URL) ou externo. Assim a MESMA nav serve o
  # pacote (links relativos) e a porta (links de raiz, um nível abaixo).
  link_href() { # $1 = caminho (index.html, /plano-observacao/?, …)
    case "$1" in
      /*|https:*|http:*|mailto:*|data:*) printf '%s' "$1" ;;
      *) printf '%s%s' "$prefixo" "$1" ;;
    esac
  }
  {
    # A FORMA da barra (marca vazia, hamburger, `.nav-links`) mora em UM lugar:
    # `tools/templates/nav-html.js`, o mesmo que os Bastidores consomem. Aqui fica só
    # a LISTA de itens, que é a do ciclo — e é construção, não sistema.
    # A marca («Ciclo NN · escola») saiu do menu: duplicava o «Início» do grupo
    # «Ciclos» (o mesmo destino). O espaço vazio fica para o menu não colar na borda.
    # O hamburger só aparece em tela pequena (ver ciclo.css); o estado aberto/fechado
    # é anunciado por aria-expanded, e o painel é `.nav-links`.
    node "$TPL/nav-html.js" --abertura
    # ------------------------------------------------------------------
    # Menu: sequência DECLARATIVA. Cada item é "Nome|padrões":
    #   - um padrão só, sem glob  → link direto para esse documento
    #   - um ou mais padrões      → dropdown (padrão é glob: aula-*, glossario-*)
    # A LISTA de documentos continua vindo de DOCS + ACOMP_DOCS (documento novo
    # entra sozinho); o que é declarativo é o AGRUPAMENTO. O que não cair em
    # grupo nenhum vai para "Outros" — nada some do menu por esquecimento.
    # ------------------------------------------------------------------
    link_menu() {   # $1 = doc (link de topo)
      local d="$1" rot
      rot="$(rotulo_no_menu "$d")"
      if [ "$d" = "$atual" ]; then
        echo "  <a class=\"ativo\" href=\"$(link_href "$d.html")\">$rot</a>"
      else
        echo "  <a href=\"$(link_href "$d.html")\">$rot</a>"
      fi
    }
    item_menu() {   # $1 = doc (item de submenu)
      local d="$1" rot=""
      # no acompanhamento o rótulo é o apelido (P-12), não o título do documento
      case "$d" in
        acompanhamento-*) rot="$(sed -n 's/^aluna:[[:space:]]*//p' "$(fonte_md "$d")" | head -1)" ;;
      esac
      [ -n "$rot" ] || rot="$(rotulo_no_menu "$d")"
      if [ "$d" = "$atual" ]; then
        echo "      <a class=\"ativo\" href=\"$(link_href "$d.html")\">$rot</a>"
      else
        echo "      <a href=\"$(link_href "$d.html")\">$rot</a>"
      fi
    }

    # ------------------------------------------------------------------
    # ORDEM ALFABÉTICA do menu (decisão da pesquisadora): os itens de cada
    # grupo são ordenados pelo RÓTULO, com acento e caixa normalizados antes
    # da comparação — «Método» vem antes de «Musicalidade», «Anamnese do
    # aluno» abre a Área do Professor, e assim em todos os grupos. Os itens
    # EXTERNOS (o PO e a anamnese, rotas do Worker) entram na MESMA
    # ordenação que os documentos do pacote — não mais fixos no fim.
    # ------------------------------------------------------------------
    chave_de_rotulo() { # $1 = rótulo → chave (minúscula, sem acento)
      printf '%s' "$1" | iconv -f UTF-8 -t ASCII//TRANSLIT 2>/dev/null | tr '[:upper:]' '[:lower:]'
    }
    TAB="$(printf '\t')"
    # emite "chave<TAB>tipo<TAB>valor" para cada entrada do grupo atual ($membros/$nome)
    entradas_do_grupo() {
      local d chave
      for d in $membros; do
        chave="$(chave_de_rotulo "$(rotulo_no_menu "$d")")"
        printf '%s\t%s\t%s\n' "$chave" "doc" "$d"
      done
      if [ "$nome" = "Área do Professor" ]; then
        printf '%s\t%s\t%s\n' "$(chave_de_rotulo 'Plano de Observação')" "po" "Plano de Observação"
        printf '%s\t%s\t%s\n' "$(chave_de_rotulo 'Plano de ensino')" "plano" "Plano de ensino"
        printf '%s\t%s\t%s\n' "$(chave_de_rotulo 'Anamnese do aluno')" "anamnese" "Anamnese do aluno"
      fi
    }
    emitir_entrada() { # $1 = tipo, $2 = valor
      case "$1" in
        doc) item_menu "$2" ;;
        po)
          if [ "$atual" = "plano-observacao" ]; then
            echo "      <a class=\"ativo\" href=\"$PO_URL\">$2</a>"
          else
            echo "      <a href=\"$PO_URL\">$2</a>"
          fi
          ;;
        plano) echo "      <a href=\"$PLANO_URL\">$2</a>" ;;
        anamnese) echo "      <a href=\"$ANAMNESE_URL\">$2</a>" ;;
      esac
    }

    membros=""
    # ------------------------------------------------------------------
    # Sequência do menu (decisões da pesquisadora, 19/09/2026):
    #   "Apoio" deixou de existir — notação e glossário vão para Planejamento;
    #   "musicalidade" (a do professor) saiu de Planejamento para Área do
    #   Professor; "musicalidade-aluna" (a folha da aluna) fica em Planejamento.
    #   E a separação por NATUREZA: "Acompanhamento" tem só conteúdo real (o que
    #   aconteceu — os acompanhamentos por aluna e o caderno); "Área do Professor"
    #   tem as ferramentas e os guias — por isso o GUIA DE OBSERVAÇÃO
    #   (`guia-de-observacao-*`) e a folha de captura (`captura-aula-*`) saíram do
    #   Acompanhamento e entraram aqui, junto do guia-do-professor e do METODO.
    # ------------------------------------------------------------------
    for item in \
      "Sistema Lastro|index" \
      "Ciclos|plano referencias" \
      "Aulas|aula-*" \
      "Acompanhamento|acompanhamento-* caderno-*" \
      "Planejamento|pre-requisitos musicalidade-aluna notacao glossario-*" \
      "Área do Professor|musicalidade harmonizacao guia-do-professor metodo guia-de-observacao-* captura-aula-* lancamento"
    do
      nome="${item%%|*}"
      padroes="${item#*|}"
      # link direto: um único padrão, sem glob
      case "$padroes" in
        *'*'*|*' '*) ;;
        *) link_menu "$padroes"; continue ;;
      esac
      membros=""
      for pat in $padroes; do
        for doc in $DOCS $ACOMP_DOCS $FERRAMENTAS; do
          case "$doc" in
            $pat)
              case " $membros " in
                *" $doc "*) ;;
                *) membros="$membros $doc" ;;
              esac
              ;;
          esac
        done
      done
      # O «Início» (o índice do ciclo) foi removido: repetia o «Plano» (mesmo conteúdo) e
      # o menu não o lista mais. O grupo «Ciclos» é um grupo normal — aparece só quando tem
      # membros (plano, referências, …), e some num ciclo "do zero" que ainda não os tem.
      [ -n "$membros" ] || continue
      echo '  <details class="menu">'
      echo "    <summary>$nome</summary>"
      echo '    <div class="submenu">'
      entradas_do_grupo | LC_ALL=C sort -t "$TAB" -k1,1 | while IFS="$TAB" read -r chave tipo valor; do
        emitir_entrada "$tipo" "$valor"
      done
      echo '    </div>'
      echo '  </details>'
    done

    # catch-all: documento que não caiu em grupo nenhum
    sobra=""
    for doc in $DOCS $ACOMP_DOCS; do
      case "$doc" in
        index|plano|referencias|aula-*) ;;
        guia-de-observacao-*|captura-aula-*|acompanhamento-*|caderno-*) ;;
        pre-requisitos|musicalidade|musicalidade-aluna) ;;
        notacao|glossario-*|harmonizacao|guia-do-professor|metodo) ;;
        apanhado-historico) ;;
        *) sobra="$sobra $doc" ;;
      esac
    done
    if [ -n "$sobra" ]; then
      echo '  <details class="menu">'
      echo '    <summary>Outros</summary>'
      echo '    <div class="submenu">'
      for doc in $sobra; do
        printf '%s\t%s\t%s\n' "$(chave_de_rotulo "$(rotulo_no_menu "$doc")")" "doc" "$doc"
      done | LC_ALL=C sort -t "$TAB" -k1,1 | while IFS="$TAB" read -r chave tipo valor; do
        emitir_entrada "$tipo" "$valor"
      done
      echo '    </div>'
      echo '  </details>'
    fi
    # O BOTÃO «PDF do ciclo» SAIU DA BARRA (20/11/2026) — o ficheiro deixou de ser gerado.
    # Quem quiser o PDF imprime a página (`Ctrl+P`), e o README do pacote diz isso mesmo. Um
    # botão que aponta para um ficheiro que já não nasce seria um 404 com aparência de entrega,
    # e o pior sítio para o ter é o canto direito de todas as páginas.
    node "$TPL/nav-html.js" --fechamento
  } > "$destino"
}

# ---------------------------------------------------------------------------
# 1) Pacote HTML: um arquivo por documento, todos com a mesma navegação
# ---------------------------------------------------------------------------
TODOS="index $DOCS $ACOMP_DOCS"

# A barra de navegação do PACOTE entra no formulário (ele é uma página do site, não uma página fora
# dele): aqui a MESMA `gerar_nav` das demais páginas é escrita no lugar do marcador `<!-- NAV -->`.
# Fica aqui, e não junto do `cp`, porque a função se define mais abaixo — e bash lê o script na ordem.
gerar_nav lancamento "$TMP/nav-lancamento.html"
python3 - "$PACOTE/lancamento.html" "$TMP/nav-lancamento.html" <<'PY'
import pathlib, sys
alvo = pathlib.Path(sys.argv[1])
# A NAV É LIDA SEM A NEWLINE FINAL (19/10/2026). `gerar_nav` escreve a barra num arquivo, e o
# arquivo termina em `\n`; o `<!-- NAV -->` do template está SOZINHO na sua linha. Inserir o
# texto com a newline final deixava uma linha em branco a mais que a fonte — e o contrato do
# `check-identidade.js` exige que a cópia da porta seja a de `porta/index.html`, byte a byte,
# neutralizada apenas a barra. O `criar-escola.sh` nunca sofreu disto porque captura a barra
# por substituição de comando, `NAV_PORTA="$(gerar_nav_zero …)"`, e a substituição de comando
# REMOVE as newlines finais. Aqui o equivalente explícito é o `rstrip`.
nav = pathlib.Path(sys.argv[2]).read_text(encoding='utf-8').rstrip('\n')
texto = alvo.read_text(encoding='utf-8')
marca = texto.count('<!-- NAV -->')
if marca == 0:
    sys.exit('lancamento.html: marcador <!-- NAV --> não encontrado')
if marca > 1:
    sys.exit('lancamento.html: marcador <!-- NAV --> aparece %d vezes (esperado 1) — a nav '
             'sairia duplicada. Há uma ocorrência solta no template, provavelmente dentro de '
             'um comentário em prosa.' % marca)
# Troca UMA vez: a nav é um bloco único, e um `replace` sem limite injetaria a barra em todas as
# ocorrências do marcador que o template trouxesse.
alvo.write_text(texto.replace('<!-- NAV -->', nav, 1), encoding='utf-8')
PY
gerados=0
for doc in $TODOS; do
  src="$TMP/src/ciclo-$CICLO-$doc.md"
  case "$doc" in
    aula-*) [ -n "${AULA_PROSA_DE[$doc]:-}" ] && src="${AULA_PROSA_DE[$doc]}" ;;
    notacao) [ -n "$AULA_NOTACAO_SRC" ] && src="$AULA_NOTACAO_SRC" ;;
  esac
  if [ ! -f "$src" ]; then
    echo "aviso: fonte ausente, pulando: $doc ($(fonte_md "$doc"))" >&2
    continue
  fi
  gerar_nav "$doc" "$TMP/nav.html"
  # O caderno não tem front-matter (é registro, não documento): sem um título
  # explícito, o pandoc usa o nome do arquivo e a aba do navegador sai
  # "ciclo-01-caderno-01". Os demais documentos trazem `title:` da própria fonte.
  METADADOS=()
  case "$doc" in
    caderno-*) METADADOS=(--metadata "title=Caderno — Ciclo $CICLO · $ESCOLA") ;;
    metodo) METADADOS=(--metadata "title=Método") ;;
    # O título visível do GUIA DE OBSERVAÇÃO vem da FONTE, como o de todo documento com
    # front-matter: desde 2026-09-20 o `title:` dela diz "Guia de observação — Aula NN",
    # quando a chave passou a se chamar o que o documento É (antes era `relatorio-aula-NN`,
    # e o rótulo tinha de ser corrigido aqui, porque a chave mentia). Este caso mantém o
    # rótulo para a aba e o cabeçalho, e é ele que o `check-pacote` compara com o `<h1>`.
    guia-de-observacao-*)
      METADADOS=(--metadata "title=Guia de observação — Aula ${doc#guia-de-observacao-}") ;;
  esac
  # A FICHA SAIU DE TODAS AS PÁGINAS (28/10/2026), e o template deixou de a desenhar.
  #
  # A fileira de etiquetas — «Escola: Batata», «2x/semana», «50 min por encontro», «Plano»,
  # «Ciclo 01 (13 semanas)», «Volume semanal: 180» — repetia em cada documento o contexto
  # que o plano já declara por inteiro, e no plano repetia o próprio título. A pesquisadora
  # pediu a mesma leitura para o plano, as referências, a aula e a notação: o documento abre
  # pelo título e vai direto ao conteúdo. As variáveis `-V escola=…` continuam a ser
  # passadas porque o RODAPÉ as usa; o que deixou de existir é o bloco `<p class="ficha">`.
  #
  # A LEITURA EM NOTAÇÃO É UM BOTÃO DA AULA (28/10/2026). Antes, «Abrir notação» era uma ação
  # da LISTAGEM de Aulas: o professor escolhia o documento antes de saber o que ia ler, e a
  # ação ficava fora do documento a que pertence. Agora o botão vive no cabeçalho da aula, ao
  # lado do título, e a listagem só abre a aula. Só entra quando o ciclo TEM notação — sem
  # fonte, o botão apontaria para um 404.
  BOTAO_VAR=()
  case "$doc" in
    aula-*) [ -f "$(src_do_doc notacao)" ] && BOTAO_VAR=(-V "notacao-href=notacao.html") ;;
  esac
  pandoc "$src" \
    -o "$PACOTE/$doc.html" \
    --standalone --toc --toc-depth=3 \
    --from=markdown+raw_tex+header_attributes \
    --to=html5 \
    --template="$TPL/ciclo.html" \
    --css=assets/style.css \
    --include-before-body="$TMP/nav.html" \
    "${METADADOS[@]}" \
    -V "lang=pt-BR" \
    -V "ciclo=$CICLO" \
    -V "ciclo-id=$ID" \
    -V "ciclo-anchor=$(ancora "$doc")" \
    -V "ciclo-nome=$NOME" \
    -V "ciclo-periodo=$PERIODO" \
    -V "ciclo-professor=$PROFESSOR" \
  -V "rodape-docs=$(rodape_docs "$doc")" \
    -V "escola=$ESCOLA" \
    -V "escola-responsavel=${RESPONSAVEL:-}" \
    -V "frequencia=$FREQUENCIA" \
    -V "duracao-por-dia=$DURACAO_POR_DIA" \
    -V "volume-semanal=$VOLUME_SEMANAL tempos/semana" \
    -V "ciclo-semanas=$SEMANAS" \
    "${BOTAO_VAR[@]}"
  # A apresentação («Sistema Lastro», o `index`) traz três atalhos para a porta —
  # a anamnese, o plano de ensino e o PO — cujas URLs carregam os slugs do ciclo (professor,
  # escola, ciclo). O pandoc não interpola variáveis no CORPO do documento; os marcadores
  # `@ANAMNESE_URL@`, `@PLANO_URL@` e `@PO_URL@` são trocados aqui, só no `index`, pelo mesmo
  # padrão de injeção do cabeçalho LaTeX (`@NOME@`). O `&` da query é escapado para o `sed` não
  # lê-lo como "a linha toda".
  #
  # O Passo 4 (Lançamento de aula) tem um FALLBACK: só vira link se o `lancamento.html`
  # existir no pacote. Num ciclo "do zero" (ainda sem PO completo) ele não existe — e um
  # `<a href="lancamento.html">` apontaria para um 404. Sem o arquivo, o nome sai em texto
  # simples (sem link), para não quebrar a página.
  if [ "$doc" = index ]; then
    LANCAMENTO_LINK='Lançamento de aula — formulário eletrônico'
    [ -f "$PACOTE/lancamento.html" ] && \
      LANCAMENTO_LINK='<a href="lancamento.html">Lançamento de aula — formulário eletrônico</a>'
    sed -e "s|@ANAMNESE_URL@|$(printf '%s' "$ANAMNESE_URL" | sed -e 's/[&%#_]/\\&/g')|g" \
        -e "s|@PLANO_URL@|$(printf '%s' "$PLANO_URL" | sed -e 's/[&%#_]/\\&/g')|g" \
        -e "s|@PO_URL@|$(printf '%s' "$PO_URL" | sed -e 's/[&%#_]/\\&/g')|g" \
        -e "s|{{LANCAMENTO_LINK}}|$(printf '%s' "$LANCAMENTO_LINK" | sed -e 's/[&%#_]/\\&/g')|g" \
        "$PACOTE/index.html" > "$TMP/index-p.html"
    mv "$TMP/index-p.html" "$PACOTE/index.html"
  fi
  gerados=$((gerados + 1))
  echo "html: $doc.html"
done
[ "$gerados" -gt 0 ] || { echo "erro: nenhum documento convertido" >&2; exit 1; }

cp "$TPL/ciclo.css" "$PACOTE/assets/style.css"
# A FONTE VIAJA COM A FOLHA (21/11/2026). A folha declara `@font-face` com um `url()`
# relativo a ela própria (`fontes/…`); sem esta cópia o pedido dá 404 e o navegador cai
# silenciosamente no fallback — o site volta a ter duas fontes conforme a máquina. As
# fontes são as mesmas para todas as escolas: é identidade, não variante.
rm -rf "$PACOTE/assets/fontes" && cp -R "$TPL/fontes" "$PACOTE/assets/fontes"
# O FAVICON (18/10/2026). Ele viaja como os outros dois assets, e pela mesma razão: o
# navegador pede `/assets/favicon.svg`, e o pacote é o diretório estático do Worker. Sem a
# cópia, o ícone some da aba — e ninguém repara até alguém reparar.
cp "$TPL/marca/favicon.svg" "$PACOTE/assets/favicon.svg"
APRESENTACAO="${APRESENTACAO:-$RAIZ/apresentacoes/apresentacao-01-rizoma}"
for img in "$APRESENTACAO"/rizoma-*.svg; do
  [ -f "$img" ] && cp "$img" "$PACOTE/assets/"
done

# ---------------------------------------------------------------------------
# 1b) A PORTA de elicitação (o Plano de Observação) — cópia + a navegação do site
# ---------------------------------------------------------------------------
# A porta é um SUBDIRETÓRIO do pacote (`plano-observacao/`), servida pelo Worker de produção
# sob `/plano-observacao/`. Ela recebe a MESMA navegação das demais páginas (a `gerar_nav`),
# com links de RAIZ (`/index.html`, …) porque vive um nível abaixo do pacote — e o item
# "Plano de Observação" sai marcado como ATIVO. O marcador `<!-- NAV -->` do template é
# substituído, como no `lancamento.html`; sem ele, a porta fica sem a barra, mas inteira.
if [ -d "$RAIZ/porta" ]; then
  mkdir -p "$PACOTE/plano-observacao"
  cp -R "$RAIZ/porta/." "$PACOTE/plano-observacao/"
  gerar_nav plano-observacao "$TMP/nav-po.html" "/"
  python3 - "$PACOTE/plano-observacao/index.html" "$TMP/nav-po.html" <<'PY'
import sys, pathlib
# A NAV SEM A NEWLINE FINAL — a mesma armadilha do `lancamento.html` acima: o marcador está
# sozinho na linha, e a newline final do arquivo da barra virava uma linha em branco a mais
# que a fonte. Era o que fazia TODO pacote gerado nascer divergente de `porta/index.html` aos
# olhos do `check-identidade.js` («Circuito: … divergiu de porta/index.html — regenere o
# pacote»), e o que travava o commit de quem tocasse em `porta/`, `motor/` ou `tools/`.
nav = pathlib.Path(sys.argv[2]).read_text(encoding='utf-8').rstrip('\n')
texto = pathlib.Path(sys.argv[1]).read_text(encoding='utf-8')
marca = texto.count('<!-- NAV -->')
if marca != 1:
    sys.exit('porta: marcador <!-- NAV --> nao encontrado (ou repetido) — esperado 1, veio %d' % marca)
pathlib.Path(sys.argv[1]).write_text(texto.replace('<!-- NAV -->', nav, 1), encoding='utf-8')
PY
  echo "porta: plano-observacao/ (com a navegacao do site)"
fi

# ---------------------------------------------------------------------------
# 1b) Acompanhamentos: criptografia (PageCrypt) — depois do HTML, antes de validar
# ---------------------------------------------------------------------------
# O HTML do acompanhamento acaba de nascer; a validação ainda não rodou. É o
# único ponto do fluxo em que dá para criptografar o pacote completo — dentro do
# gerador, ninguém esquece a etapa. A senha vem de tools/.senhas-locais (fora do
# repositório); sem ela, a criptografia falha e o check-pacote.js reprova o
# pacote: acompanhamento de aluna não vai para o site em claro.
if [ -n "$ACOMP_DOCS" ]; then
  "$RAIZ/tools/gerar-acompanhamento.sh" "$PROFESSOR_SLUG" "$CICLO" "$VARIANTE" --criptografar || \
    echo "aviso: acompanhamentos NÃO criptografados — o check-pacote.js vai reprovar" >&2
fi

# ---------------------------------------------------------------------------
# 2) (vazio desde 20/11/2026) — o PDF consolidado saiu, e levou consigo o que só ele lia
# ---------------------------------------------------------------------------
# AQUI VIVIA A CONSOLIDAÇÃO. Um bloco de ~150 linhas de Python que juntava os documentos numa
# única fonte, prefixava os ids de cada um para não colidirem entre secções, reescrevia os links
# cruzados para âncoras internas e conferia que todo `](#x)` tinha um `{#x}`. Tudo isso existia
# por UMA razão: o PDF é um documento só e os documentos são vários.
#
# O QUE NÃO SE PERDE COM ELE. A conferência de âncoras que o bloco fazia não tinha equivalente no
# HTML — e continua a ter: o `check-pacote.js` valida cada `href="#x"` contra os `id=` do próprio
# ficheiro e cada `doc.html#x` contra os `id=` do ficheiro alvo (verificação 3). A do PDF era uma
# SEGUNDA verificação da mesma regra, sobre uma cópia prefixada — e é a cópia que saiu.
#
# E O QUE SE GANHA. Uma geração que não escreve o que ninguém lê: o `consolidado.md`, o
# `mapa-ancoras.txt` (que nenhum outro sítio abria) e o `consolidado-final.md`.


# ---------------------------------------------------------------------------
# 3) README do pacote (não sobrescreve um README escrito pelo professor)
# ---------------------------------------------------------------------------
# Lista de navegação do README, derivada de DOCS — pela mesma razão do rodapé: a
# lista fixa apontava para documentos do ciclo de fundamentos, que um ciclo de pas
# de deux não tem. Os backticks são literais (a expansão do heredoc não os executa).
DOCS_README="$( for doc in $DOCS; do printf '`%s.html` · ' "$doc"; done )"
DOCS_README="${DOCS_README% · }"

if [ ! -f "$PACOTE/README.md" ]; then
  cat > "$PACOTE/README.md" <<RD
# $NOME — pacote de entrega ($ESCOLA)

> **Objetivo geral:** $OBJETIVO_GERAL
> **Escola/Espaço:** $ESCOLA — ${RESPONSAVEL:-não informado}
> **Frequência:** $FREQUENCIA · **Duração por dia:** $DURACAO_POR_DIA
> **Período:** $PERIODO ($SEMANAS semanas) · **Volume semanal:** $VOLUME_SEMANAL tempos
> **Professor:** $PROFESSOR

Gerado por \`tools/gerar-ciclo.sh $CICLO ${VARIANTE:-}\`. **Não edite os HTML** —
edite os Markdown em \`professores/$PROFESSOR_SLUG/ciclos/\` e rode o gerador de novo. Se você
editar o guia do professor, ele está em \`biblioteca/guia-do-professor.md\` — é
compartilhado por todos os professores do projeto.

## Navegação

- \`index.html\` — índice geral do ciclo (comece por aqui)
- $DOCS_README

Todas as páginas têm a mesma barra de navegação fixa no topo, um índice interno,
botão "voltar ao topo" e rodapé com o link de volta ao índice.

**Não há PDF neste pacote, e é de propósito** (20/11/2026). Para ter um, abra a
página que quer e imprima — \`Ctrl+P\` (ou \`Cmd+P\`) → *Guardar como PDF*. As
páginas já saem no papel como saíam no PDF: a folha de estilo tem \`@media print\`,
o cabeçalho não fica fixo, e a paleta é sempre a clara. O PDF saiu porque compilá-lo
obrigava a instalar o TeX em **toda** geração — 61 a 68 s de um trabalho de 5 — para
um ficheiro que quase nunca se abria.

## Calendário desta variante

Veja o [Calendário do Ciclo](plano.html#calendario-do-ciclo) no plano: datas reais
de cada aula, avaliação formativa (aula $AULA_FORMATIVA, $DATA_FORMATIVA) e somativa
(aula $TOTAL_AULAS, $DATA_ULTIMA_AULA), calculadas a partir da frequência e da
duração por dia desta escola.

## Como usar em aula

1. Abra \`index.html\` no navegador e navegue até a aula do dia.
2. Para imprimir ou guardar em PDF: \`Ctrl+P\` / \`Cmd+P\` na própria página.
3. Para editar: altere os Markdown em \`professores/$PROFESSOR_SLUG/ciclos/\` e rode

   \`\`\`bash
   tools/gerar-ciclo.sh $PROFESSOR_SLUG $CICLO ${VARIANTE:-}
   node tools/check-pacote.js professores/$PROFESSOR_SLUG/ciclos/$ID
   \`\`\`
RD
  echo "readme: README.md"
fi

# ---------------------------------------------------------------------------
# 4) Validação automática (links, navegação, índice, PDF)
# ---------------------------------------------------------------------------
node "$RAIZ/tools/check-pacote.js" "$PACOTE"

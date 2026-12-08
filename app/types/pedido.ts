import type { CampoSchema, IdentificadorProduto, PapelCampoItem, TipoCampo } from '~/types/modelo'
import type { Produto } from '~/types/produto'

export type StatusPedido = 'rascunho' | 'em_validacao' | 'em_aprovacao' | 'aprovado' | 'rejeitado' | 'enviado' | 'cancelado'
export type StatusMatchItem = 'correspondido' | 'nao_correspondido' | 'manual'

export interface PedidoItem {
  id: string
  pedido_id: string
  produto_id: string | null
  descricao_original: string | null
  sku: string | null
  descricao: string | null
  quantidade: number
  preco_unitario: number
  total_linha: number
  status_match: StatusMatchItem
  posicao: number
  /** Preço que veio da tabela de preço, antes da política do cliente. */
  preco_tabela: number | null
  politica_id: string | null
  /** % aplicado pela política (com sinal: negativo = desconto). */
  politica_percentual: number | null
  /** % IPI do produto quando ele foi escolhido no pedido (informativo, fora do total). */
  ipi: number | null
  /**
   * Nome do grupo do produto, do cadastro atual (não é guardado no item) — só vem na leitura
   * da OC (`buscarItensDaOC` e a RPC do link público). Fica fora do que é gravado.
   */
  grupo_nome?: string | null
}

export interface Pedido {
  id: string
  empresa_id: string
  extracao_id: string | null
  cliente_id: string
  fabrica_id: string | null
  referencia_id: string | null
  numero: string
  status: StatusPedido
  data_emissao: string
  /** Nome da condição — a escolhida no cadastro, ou o texto digitado em pedido antigo. */
  condicao_pagamento: string | null
  /** Condição do cadastro (null = sem condição, ou pedido antigo com texto livre). */
  condicao_pagamento_id?: string | null
  /** % da condição guardado no pedido (com sinal: negativo = desconto) e o valor que ele deu sobre o subtotal. */
  condicao_percentual?: number
  condicao_valor?: number
  prazo_entrega: string | null
  observacoes: string | null
  dados_extras: Record<string, unknown>
  desconto_valor: number
  frete_valor: number
  subtotal: number
  total: number
  pdf_url: string | null
  decidido_por: string | null
  decidido_em: string | null
  criado_em: string
  atualizado_em: string
  clientes: { nome: string; email?: string | null; telefone?: string | null } | null
  fabricas: { nome: string } | null
  referencias_tabela: { nome: string } | null
}

export interface PedidoItemInput {
  produto_id: string | null
  descricao_original: string | null
  sku: string | null
  descricao: string | null
  quantidade: number
  preco_unitario: number
  status_match: StatusMatchItem
  /** De onde saiu o preço (ver `PedidoItem`) — opcional: item sem produto/tabela não tem. */
  preco_tabela?: number | null
  politica_id?: string | null
  politica_percentual?: number | null
  ipi?: number | null
}

/** Payload pra RPC `criar_pedido` — cabeçalho + itens numa tacada só (atômico). */
export interface PedidoInput {
  cliente_id: string
  extracao_id: string | null
  fabrica_id: string | null
  referencia_id: string | null
  campos: Record<string, unknown>
  itens: PedidoItemInput[]
}

/**
 * Normaliza um código de produto pra comparação: ignora maiúsculas, pontuação e espaços
 * ("205.302.001" = "205302001" = "205 302-001") e zeros à esquerda ("00123" = "123") —
 * planilha do cliente costuma formatar o código, e planilha e OCR perdem ou ganham zeros.
 */
export function normalizarCodigo(v: unknown): string {
  return String(v ?? '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
    .replace(/^0+(?=.)/, '')
}

/** Agrupa os produtos ativos pelo código normalizado do campo identificador — mais de um na mesma chave = código ambíguo. */
export function produtosPorCodigo(produtos: Produto[], identificador: IdentificadorProduto): Map<string, Produto[]> {
  const mapa = new Map<string, Produto[]>()
  for (const p of produtos) {
    if (!p.ativo) continue
    const codigo = normalizarCodigo(p[identificador])
    if (!codigo) continue
    const lista = mapa.get(codigo)
    if (lista) lista.push(p)
    else mapa.set(codigo, [p])
  }
  return mapa
}

/**
 * Pré-seleciona o produto de cada item comparando o código vindo do documento (`sku` do
 * item) com o campo identificador do catálogo. Se mais de um produto tiver o mesmo código,
 * fica com o primeiro — a tela de revisão sinaliza pra o usuário conferir.
 */
export function vincularProdutos(
  itens: PedidoItemInput[],
  produtos: Produto[],
  identificador: IdentificadorProduto
): PedidoItemInput[] {
  const mapa = produtosPorCodigo(produtos, identificador)
  return itens.map((item) => {
    const codigo = normalizarCodigo(item.sku)
    if (!codigo) return item
    const achado = mapa.get(codigo)?.[0]
    return achado
      ? { ...item, produto_id: achado.id, status_match: 'correspondido' }
      : { ...item, status_match: 'nao_correspondido' }
  })
}

/** Campos do cabeçalho que a RPC `atualizar_pedido` grava junto com os itens. */
export interface PedidoEdicao {
  condicao_pagamento: string | null
  prazo_entrega: string | null
  observacoes: string | null
  desconto_valor: number
  frete_valor: number
  fabrica_id: string | null
  referencia_id: string | null
  /** Sem a chave, as informações do pedido ficam como estão. */
  informacoes?: InformacaoPedido[]
  /**
   * Condição do cadastro ('' = nenhuma — vale o texto de `condicao_pagamento`). O banco busca o
   * nome e o % quando ela muda; a mesma de antes mantém o que está guardado no pedido.
   */
  condicao_pagamento_id?: string
}

/**
 * Um campo do cabeçalho do template (Transportadora, Prazo, Vendedor…) com o valor deste pedido —
 * vai pro bloco "Informações do pedido" da OC. Guarda o nome e o tipo junto: se o template mudar
 * depois, a OC antiga continua igual. Fica em `dados_extras.informacoes`.
 */
export interface InformacaoPedido {
  id: string
  nome: string
  tipo: TipoCampo
  valor: string
}

/** As informações do pedido (de `dados_extras`, ou do cabeçalho da OC no link público) — lista vazia quando não há. */
export function informacoesDoPedido(origem: { informacoes?: unknown } | null | undefined): InformacaoPedido[] {
  const lista = origem?.informacoes
  if (!Array.isArray(lista)) return []
  return lista.filter(
    (i): i is InformacaoPedido => !!i && typeof i === 'object' && typeof i.nome === 'string' && typeof i.valor === 'string'
  )
}

/** Valores do cabeçalho do template (como ficam na tela de revisão) → informações do pedido. */
export function informacoesDoCabecalho(campos: CampoSchema[], valores: Record<string, unknown>): InformacaoPedido[] {
  return campos.map((campo) => {
    const valor = valores[campo.id]
    // sim/não desmarcado fica vazio (some da OC) — "Não" em todo pedido seria só ruído
    const texto = campo.tipo === 'booleano' ? (valor ? 'Sim' : '') : valor == null ? '' : String(valor).trim()
    // o nome do campo às vezes copia o rótulo da planilha ("TRANSPORTADORA: ") — na OC os dois-pontos já vêm do layout
    return { id: campo.id, nome: campo.nome.trim().replace(/\s*:$/, ''), tipo: campo.tipo, valor: texto }
  })
}

/** Valor como aparece na OC: data AAAA-MM-DD em dd/mm/aaaa, o resto como está. */
export function exibirInformacao(info: InformacaoPedido): string {
  const data = info.tipo === 'data' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(info.valor) : null
  return data ? `${data[3]}/${data[2]}/${data[1]}` : info.valor
}

export interface PedidoFiltros {
  q: string
}

/**
 * Mudanças de status permitidas arrastando o card no Kanban. `em_validacao → em_aprovacao`
 * não troca o status direto: abre o modal de link do cliente, e o pedido só muda de coluna
 * quando o link é gerado. `em_aprovacao → rascunho` pede confirmação, porque cancela o link
 * já enviado ao cliente. `em_aprovacao → aprovado|rejeitado` é a decisão manual (o cliente
 * avisou por fora do link): abre uma confirmação pedindo o nome de quem decidiu.
 */
export const TRANSICOES_KANBAN: Partial<Record<StatusPedido, StatusPedido[]>> = {
  rascunho: ['em_validacao'],
  em_validacao: ['rascunho', 'em_aprovacao'],
  em_aprovacao: ['rascunho', 'aprovado', 'rejeitado'],
  rejeitado: ['rascunho']
}

const SINONIMOS: Record<PapelCampoItem, string[]> = {
  sku: ['sku', 'codigo', 'código', 'cod'],
  descricao: ['descricao', 'descrição', 'produto', 'item', 'nome'],
  quantidade: ['quantidade', 'qtd', 'qtde', 'quant'],
  preco_unitario: ['preco', 'preço', 'valor', 'unitario', 'unitário']
}

export function normalizar(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9]/g, '')
}

/** Chuta qual coluna do arquivo corresponde a um papel, pelo nome — só um palpite inicial, o usuário confirma/ajusta no mapeamento. */
export function sugerirColuna(colunas: string[], papel: PapelCampoItem): string | null {
  const achada = colunas.find((c) => {
    const cNorm = normalizar(c)
    return SINONIMOS[papel].some((s) => cNorm.includes(normalizar(s)))
  })
  return achada ?? null
}

/**
 * Converte número vindo de arquivo: célula numérica do Excel já vem como `number` (usa
 * direto); texto solto pode estar em formato brasileiro ("1.234,56") — só troca vírgula por
 * ponto quando o padrão bate com decimal BR, senão limpa qualquer coisa que não seja dígito.
 */
function paraNumero(v: unknown): number {
  if (typeof v === 'number') return v
  if (v == null) return 0
  const s = String(v).trim()
  if (!s) return 0
  if (/,\d{1,2}$/.test(s)) return Number(s.replace(/\./g, '').replace(',', '.')) || 0
  return Number(s.replace(/[^\d.-]/g, '')) || 0
}

/**
 * Planilha "catálogo com coluna de quantidade" (o cliente recebe a lista inteira da fábrica e
 * preenche só o que quer): linha sem quantidade, ou com zero, não é item do pedido.
 */
export function temQuantidade(v: unknown): boolean {
  return paraNumero(v) > 0
}

/** Campo alvo do mapeamento — ou um campo real do Template (extração por IA), ou um dos 4 papéis fixos (planilha, sem template). */
export interface CampoAlvo {
  id: string
  nome: string
  papel: PapelCampoItem | null
}

/**
 * Lista de campos-alvo padrão quando não há Template envolvido (fluxo de planilha) — os
 * 4 papéis fixos que viram coluna em `pedidos_itens`.
 */
export const CAMPOS_ALVO_PADRAO: CampoAlvo[] = [
  // "Código" e não "SKU": na planilha o usuário escolhe se ele é SKU, cód. de barras ou nº de série
  { id: 'sku', nome: 'Código', papel: 'sku' },
  { id: 'descricao', nome: 'Descrição', papel: 'descricao' },
  { id: 'quantidade', nome: 'Quantidade', papel: 'quantidade' },
  { id: 'preco_unitario', nome: 'Preço unitário', papel: 'preco_unitario' }
]

/**
 * Campos-alvo do mapeamento a partir do Template selecionado. Quando um campo não tem
 * `papel` configurado explicitamente (ex: templates criados antes dessa opção existir),
 * tenta inferir pelo próprio nome do campo — assim um template simples (um campo por
 * papel) continua funcionando sem precisar de configuração manual. Templates com campos
 * ambíguos (ex: "SKU Fábrica" e "SKU Cliente") continuam precisando do `papel` explícito
 * pra desempatar — a inferência só pega o primeiro papel ainda livre por campo.
 */
export function camposAlvoDoTemplate(camposItem: CampoSchema[]): CampoAlvo[] {
  const papeisUsados = new Set(camposItem.map((c) => c.papel).filter(Boolean) as PapelCampoItem[])

  return camposItem.map((c) => {
    if (c.papel) return { id: c.id, nome: c.nome, papel: c.papel }

    const papelInferido = (Object.keys(SINONIMOS) as PapelCampoItem[]).find(
      (papel) => !papeisUsados.has(papel) && sugerirColuna([c.nome], papel)
    )
    if (papelInferido) papeisUsados.add(papelInferido)

    return { id: c.id, nome: c.nome, papel: papelInferido ?? null }
  })
}

/**
 * Mapeamento inicial pra tela de confirmação: tenta achar, pra cada campo-alvo, uma coluna
 * do arquivo com nome igual/parecido; se o campo tem `papel` definido, também tenta por
 * sinônimo daquele papel. O usuário sempre pode ajustar na tela — isso é só o palpite.
 */
export function sugerirMapeamentoColunas(
  colunasArquivo: string[],
  camposAlvo: CampoAlvo[]
): Record<string, string | null> {
  const resultado: Record<string, string | null> = {}
  for (const campo of camposAlvo) {
    const porNomeExato = colunasArquivo.find((c) => normalizar(c) === normalizar(campo.nome))
    const porNomeParecido =
      porNomeExato ??
      colunasArquivo.find((c) => {
        const cNorm = normalizar(c)
        const nomeNorm = normalizar(campo.nome)
        return nomeNorm.length > 2 && (cNorm.includes(nomeNorm) || nomeNorm.includes(cNorm))
      })
    resultado[campo.id] = porNomeParecido ?? (campo.papel ? sugerirColuna(colunasArquivo, campo.papel) : null)
  }
  return resultado
}

/**
 * Converte as linhas cruas do arquivo (colunas como impressas no documento/planilha) nas
 * linhas "id-keyed" (chave = id do campo-alvo), aplicando o mapeamento que o usuário
 * confirmou na tela.
 */
export function aplicarMapeamento(
  linhasArquivo: Record<string, unknown>[],
  mapeamento: Record<string, string | null>
): Record<string, unknown>[] {
  return linhasArquivo.map((linha) => {
    const resultado: Record<string, unknown> = {}
    for (const [campoId, coluna] of Object.entries(mapeamento)) {
      if (coluna) resultado[campoId] = linha[coluna]
    }
    return resultado
  })
}

/**
 * Última etapa: transforma linhas já mapeadas (chave = id do campo-alvo) nos itens fixos
 * de `pedidos_itens`, usando o `papel` de cada campo-alvo pra saber qual vira sku/descrição/
 * quantidade/preço. Campos sem papel (informativos, ex: SKU do cliente, IPI%) não viram
 * coluna fixa, mas ficam registrados no resumo (`descricao_original`) pra não perder a
 * informação.
 */
export function itensDoMapeamento(linhasMapeadas: Record<string, unknown>[], camposAlvo: CampoAlvo[]): PedidoItemInput[] {
  const nomePorId = new Map(camposAlvo.map((c) => [c.id, c.nome]))
  const idPorPapel = new Map<PapelCampoItem, string>()
  for (const c of camposAlvo) if (c.papel) idPorPapel.set(c.papel, c.id)

  return linhasMapeadas.map((linha) => {
    const porPapel = (papel: PapelCampoItem): unknown => {
      const id = idPorPapel.get(papel)
      return id ? linha[id] : undefined
    }

    const sku = porPapel('sku')
    const descricao = porPapel('descricao')
    const resumo = Object.entries(linha)
      .map(([id, v]) => `${nomePorId.get(id) ?? id}: ${v}`)
      .join(', ')

    return {
      produto_id: null,
      descricao_original: resumo || null,
      sku: sku != null ? String(sku) : null,
      descricao: descricao != null ? String(descricao) : null,
      quantidade: paraNumero(porPapel('quantidade')) || 1,
      preco_unitario: paraNumero(porPapel('preco_unitario')),
      status_match: 'manual'
    }
  })
}

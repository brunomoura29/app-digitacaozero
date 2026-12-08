/**
 * Resumo do pedido pra conferência: linhas, SKUs distintos, peças e valor — no total e por
 * grupo de produto. Usado no editor de itens, na tela do pedido e na Ordem de Compra.
 */

export const SEM_GRUPO = 'Sem grupo'

export interface EntradaResumo {
  produtoId: string | null
  sku: string | null
  descricao: string | null
  grupo: string | null
  quantidade: number
  /** Valor da linha já calculado por quem chama (na OC é o líquido, com a condição). */
  valor: number
}

export interface TotaisResumo {
  linhas: number
  skus: number
  pecas: number
  valor: number
}

export interface GrupoResumo extends TotaisResumo {
  nome: string
}

export interface ResumoPedido extends TotaisResumo {
  grupos: GrupoResumo[]
  /** false quando nenhum item tem grupo — a quebra por grupo não diz nada. */
  temGrupo: boolean
}

/** O mesmo produto em duas linhas conta como um SKU; sem produto, vale o código e depois a descrição. */
function chaveSku(e: EntradaResumo): string {
  if (e.produtoId) return `p:${e.produtoId}`
  const codigo = (e.sku ?? '').trim().toUpperCase()
  if (codigo) return `s:${codigo}`
  return `d:${(e.descricao ?? '').trim().toLowerCase()}`
}

function somar(lista: EntradaResumo[]): TotaisResumo {
  return {
    linhas: lista.length,
    skus: new Set(lista.map(chaveSku)).size,
    pecas: lista.reduce((s, e) => s + (Number(e.quantidade) || 0), 0),
    valor: Math.round(lista.reduce((s, e) => s + (Number(e.valor) || 0), 0) * 100) / 100
  }
}

export function resumirPedido(entradas: EntradaResumo[]): ResumoPedido {
  const porGrupo = new Map<string, EntradaResumo[]>()
  for (const e of entradas) {
    const nome = e.grupo?.trim() || SEM_GRUPO
    const lista = porGrupo.get(nome)
    if (lista) lista.push(e)
    else porGrupo.set(nome, [e])
  }

  // maior valor primeiro; "Sem grupo" sempre no fim
  const grupos = [...porGrupo.entries()]
    .map(([nome, lista]) => ({ nome, ...somar(lista) }))
    .sort((a, b) => {
      if (a.nome === SEM_GRUPO) return 1
      if (b.nome === SEM_GRUPO) return -1
      return b.valor - a.valor
    })

  return { ...somar(entradas), grupos, temGrupo: grupos.some((g) => g.nome !== SEM_GRUPO) }
}

export function formatarPecas(v: number): string {
  return (v ?? 0).toLocaleString('pt-BR', { maximumFractionDigits: 3 })
}

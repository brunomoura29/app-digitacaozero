<template>
  <!-- Linha compacta: rodapé da tabela de itens -->
  <p v-if="variante === 'linha'" class="flex flex-wrap items-baseline justify-end gap-x-3 gap-y-1 text-sm tabular-nums text-shift3-text-secondary">
    <span>{{ resumo.linhas }} {{ resumo.linhas === 1 ? 'linha' : 'linhas' }}</span>
    <span class="text-shift3-border">·</span>
    <span>{{ resumo.skus }} {{ resumo.skus === 1 ? 'SKU' : 'SKUs' }}</span>
    <span class="text-shift3-border">·</span>
    <span>{{ formatarPecas(resumo.pecas) }} {{ resumo.pecas === 1 ? 'peça' : 'peças' }}</span>
    <span class="text-shift3-border">·</span>
    <span>Total: <span class="font-semibold text-shift3-text">{{ formatValor(resumo.valor) }}</span></span>
  </p>

  <!-- Mini: canto da OC, pequeno e apagado — só pra conferência, sem disputar com os totais -->
  <div v-else-if="variante === 'mini'" class="max-w-xs break-inside-avoid text-[10px] leading-tight tabular-nums text-shift3-text-muted">
    <p class="font-semibold uppercase tracking-wide">Resumo</p>
    <table class="mt-1 w-full">
      <tbody>
        <template v-if="resumo.temGrupo">
          <tr v-for="g in resumo.grupos" :key="g.nome">
            <td class="truncate py-px pr-2" :class="g.nome === SEM_GRUPO ? 'italic' : ''">{{ g.nome }}</td>
            <td class="whitespace-nowrap py-px px-1 text-right">{{ g.skus }} SKU</td>
            <td class="whitespace-nowrap py-px px-1 text-right">{{ formatarPecas(g.pecas) }} pç</td>
            <td class="whitespace-nowrap py-px pl-1 text-right">{{ formatValor(g.valor) }}</td>
          </tr>
        </template>
        <tr :class="resumo.temGrupo ? 'border-t border-shift3-border/60' : ''">
          <td class="py-px pr-2">{{ resumo.linhas }} {{ resumo.linhas === 1 ? 'linha' : 'linhas' }}</td>
          <td class="whitespace-nowrap py-px px-1 text-right">{{ resumo.skus }} SKU</td>
          <td class="whitespace-nowrap py-px px-1 text-right">{{ formatarPecas(resumo.pecas) }} pç</td>
          <td class="whitespace-nowrap py-px pl-1 text-right">{{ formatValor(resumo.valor) }}</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- Quebra por grupo de produto -->
  <div v-else class="break-inside-avoid">
    <p
      class="text-[11px] font-semibold uppercase tracking-wide text-shift3-text-muted"
      :class="semBorda ? '' : 'border-b border-shift3-border pb-2'"
    >
      {{ titulo }}
    </p>
    <div class="overflow-x-auto">
      <table class="mt-2 w-full text-sm tabular-nums">
        <thead>
          <tr class="text-[11px] uppercase tracking-wide text-shift3-text-muted">
            <th class="py-1.5 pr-2 text-left font-semibold">Grupo</th>
            <th class="px-2 py-1.5 text-right font-semibold">Linhas</th>
            <th class="px-2 py-1.5 text-right font-semibold">SKUs</th>
            <th class="px-2 py-1.5 text-right font-semibold">Peças</th>
            <th class="py-1.5 pl-2 text-right font-semibold">Valor</th>
          </tr>
        </thead>
        <tbody>
          <template v-if="resumo.temGrupo">
            <tr v-for="g in resumo.grupos" :key="g.nome" class="border-t border-shift3-border/60">
              <td class="py-1.5 pr-2" :class="g.nome === SEM_GRUPO ? 'italic text-shift3-text-muted' : 'text-shift3-text'">
                {{ g.nome }}
              </td>
              <td class="px-2 py-1.5 text-right text-shift3-text-secondary">{{ g.linhas }}</td>
              <td class="px-2 py-1.5 text-right text-shift3-text-secondary">{{ g.skus }}</td>
              <td class="px-2 py-1.5 text-right text-shift3-text-secondary">{{ formatarPecas(g.pecas) }}</td>
              <td class="whitespace-nowrap py-1.5 pl-2 text-right text-shift3-text">{{ formatValor(g.valor) }}</td>
            </tr>
          </template>
          <tr class="border-t border-shift3-border font-semibold text-shift3-text">
            <td class="py-1.5 pr-2">{{ resumo.temGrupo ? 'Total' : 'Todos os itens' }}</td>
            <td class="px-2 py-1.5 text-right">{{ resumo.linhas }}</td>
            <td class="px-2 py-1.5 text-right">{{ resumo.skus }}</td>
            <td class="px-2 py-1.5 text-right">{{ formatarPecas(resumo.pecas) }}</td>
            <td class="whitespace-nowrap py-1.5 pl-2 text-right">{{ formatValor(resumo.valor) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-if="!resumo.temGrupo && avisoSemGrupo" class="mt-1 text-xs text-shift3-text-muted">
      Nenhum produto deste pedido tem grupo no cadastro — por isso não há quebra por grupo.
    </p>
  </div>
</template>

<script setup lang="ts">
import type { ResumoPedido } from '~/utils/resumoPedido'
import { SEM_GRUPO, formatarPecas } from '~/utils/resumoPedido'

withDefaults(
  defineProps<{
    resumo: ResumoPedido
    variante?: 'linha' | 'grupos' | 'mini'
    titulo?: string
    semBorda?: boolean
    /** Explica por que não tem quebra (só na tela interna; na OC do cliente fica sem a nota). */
    avisoSemGrupo?: boolean
  }>(),
  { variante: 'linha', titulo: 'Resumo por grupo', semBorda: false, avisoSemGrupo: false }
)

function formatValor(v: number) {
  return (v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
</script>

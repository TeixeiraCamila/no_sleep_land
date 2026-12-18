// View da página Studios (Kanban agrupado por Studios/Streaming + filtro Todos/Streaming)
import { render_kanban, render_kanban_items } from "../components/kanban.js";

// Shell da página Studios sobre o Kanban genérico
export function render_studios(logged_in) {
  return render_kanban(logged_in, "studios");
}

// Botão do filtro com o estado ativo no mesmo padrão visual dos filtros de Type
function filter_button(value, label, active_filter) {
  const active = active_filter === value;
  return `
    <button type="button" data-studio-filter="${value}"
      class="px-3 py-1 border border-zinc-700 rounded-sm text-sm transition-colors hover:border-[#F5F2ED] cursor-pointer
             ${active ? "bg-[#F5F2ED] text-black hover:bg-zinc-200" : "text-zinc-300 bg-zinc-900"}">
      ${label}
    </button>
  `;
}

// Filtro Todos/Streaming + colunas de estúdio, com estado vazio por modo
export function render_studios_items(items, studio_options, active_filter = "streaming") {
  const filters_html = `
    <div class="studio-filters flex flex-wrap gap-2 mb-4">
      ${filter_button("all", "Todos", active_filter)}
      ${filter_button("streaming", "Streaming", active_filter)}
    </div>
  `;

  if (!items.length) {
    return `${filters_html}<p class="text-center py-8 text-zinc-500">Nenhum item encontrado.</p>`;
  }

  if (active_filter === "streaming" && !studio_options.length) {
    return `${filters_html}<p class="text-center py-8 text-zinc-500">Nenhuma plataforma de streaming encontrada.</p>`;
  }

  return `${filters_html}${render_kanban_items(items, studio_options, { group_field: "studios" })}`;
}

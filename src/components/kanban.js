// Componente Kanban: grid de colunas agrupadas por um campo do item
// (status por padrão; a página Rating agrupa por rating) com cards e filtros por tipo
import { escape_html, poster_url } from "../utils/html.js";
import { render_main } from "../views/content.js";

// Shell do Kanban: sidebar + container com id derivado da página ("status-container", "rating-container")
export function render_kanban(logged_in, page = "status") {
  return render_main(logged_in, page, `${page}-container`);
}

// Opções de renderização: group_field define o campo que forma as colunas;
// show_rating esconde a nota nos cards; type_options/active_type desenham a
// barra de filtros interna (hoje nenhum caller usa — a Status desenha a dela no shell)
export function render_kanban_items(
  items,
  status_options = [],
  {
    type_options = [],
    active_type = null,
    show_rating = true,
    group_field = "status",
  } = {},
) {
  // Uma coluna por opção do catálogo, na ordem que o Notion devolver
  const groups = {};
  status_options.forEach((option) => {
    groups[option] = [];
  });

  // Valor vazio cai na coluna "-"; multi_select (ex.: studios) entra em todas
  // as colunas dos seus valores; valor fora do catálogo ganha coluna própria
  items.forEach((item) => {
    const raw_value = item[group_field];
    const values = Array.isArray(raw_value) ? raw_value : [raw_value];
    const column_values = values.length > 0 ? values : ["-"];

    for (const value of column_values) {
      const group_value = value || "-";
      if (!groups[group_value]) groups[group_value] = [];
      groups[group_value].push(item);
    }
  });

  // Cores do design system por status; colunas de outros campos caem no "other"
  const sorted_status = {
    Done: "done",
    Watching: "watching",
    "Plan to watch": "plan_to_watch",
    "Dropped/Paused": "dropped_paused",
  };

  const content = Object.entries(groups)
    .map(
      ([column, column_items]) => `
    <div class="min-w-80 w-full bg-zinc-900 rounded-lg flex flex-col ${sorted_status[column] || "other"}">
      <div class="p-4 border-b border-zinc-800 flex justify-between items-center">
        <h3 class="font-semibold">${escape_html(String(column))}</h3>
        <span class="text-xs bg-zinc-800 px-2 py-1 rounded-full  ${sorted_status[column] || "other"}-itens">${column_items.length}</span>
      </div>
      <div class="p-3 flex flex-col gap-2 max-h-[calc(100vh-200px)] overflow-y-auto">
        ${column_items.length > 0 ? column_items.map((item) => render_kanban_card(item, { show_rating })).join("") : '<p class="text-zinc-600 text-sm text-center">-</p>'}
      </div>
    </div>
  `,
    )
    .join("");

  const type_filters =
    type_options.length > 0
      ? `
      <div class="type-filters flex flex-wrap gap-2 mb-4">
        ${type_options
          .map(
            (type) => `
          <button type="button" data-type="${escape_html(type)}"
            class="px-3 py-1 border border-zinc-700 rounded-sm text-sm transition-colors hover:border-[#F5F2ED] cursor-pointer
                  ${active_type === type ? "bg-[#F5F2ED]  hover:bg-zinc-200" : "text-zinc-300 bg-zinc-900"}">
            ${escape_html(type)}
          </button>
        `,
          )
          .join("")}
      </div>
    `
      : "";

  return `${type_filters}<div class="kanban__grid flex gap-4 overflow-x-auto">${content}</div>`;
}

export function render_kanban_card(item, { show_rating = true } = {}) {
  const episodes_display =
    item.episodesSeen != null || item.episodes != null
      ? `<p class="text-xs text-zinc-500"><span class="text-zinc-400">Ep:</span> ${item.episodesSeen ?? "-"}/${item.episodes ?? "-"}</p>`
      : "";

  // Progresso vem pronto da fórmula do Notion; só leitura
  const progress_display = item.progress
    ? `<p class="text-xs text-zinc-500"><span class="text-zinc-400">Progress:</span> ${escape_html(item.progress)}</p>`
    : "";

  const poster = poster_url(item);
  const cover_html = poster
    ? `<img src="${escape_html(poster)}" alt="Capa" class="w-full my-0 mx-auto h-40 object-contain mb-2" onerror="this.style.display='none'" />`
    : "";

  return `
    <div class="bg-zinc-800 p-3 rounded cursor-pointer hover:bg-zinc-700 transition-all" onclick="window.location.hash = '/detail/${item.id}'">
      ${cover_html}
      <h4 class="text-sm font-medium break-all h-10">${escape_html(item.name)}</h4>
      <div class="text-zinc-400">
        <div class="flex justify-between items-center">
          ${item.rating && show_rating ? `<span class="text-xs px-1.5 py-0.5 border border-zinc-700">${escape_html(item.rating)}</span>` : ""}
        </div>
        ${episodes_display}
        ${progress_display}
      </div>
    </div>
  `;
}

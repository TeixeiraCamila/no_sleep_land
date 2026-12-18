// Card reutilizável de item para grid de listagem
// Dependências: html.js (escape, capa), date.js (formatação), episodes.js
import { escape_html, render_cover_image } from "../utils/html.js";

// Card da listagem: capa + badge de status; on_click customiza a navegação
export function render_item_card(item, { show_status = true, show_date = true, show_type = true, on_click } = {}) {

  const cover_html = render_cover_image(item);
  const click_handler = on_click
    ? `onclick="${on_click}"`
    : `onclick="window.location.hash = '/detail/${item.id}'"`;

  return `
    <div class="list_item min-w-82 max-w-100 border border-zinc-800 hover:border-zinc-600 flex-1 flex flex-col justify-start gap-4 p-4 cursor-pointer transition-all" ${click_handler}>
      ${cover_html}
    <div class="list_item__info flex gap-4 flex-col">
      ${show_status && item.status ? `<span class="list_item__status text-xs px-2 py-1 border border-zinc-700 whitespace-nowrap w-fit">${escape_html(item.status)}</span>` : ""}
      </div>
    </div>
  `;
}
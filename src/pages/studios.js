// Página Studios: Kanban com uma coluna por Studios/Streaming (multi_select)
// Carrega /all + /options em paralelo e agrupa localmente; busca da sidebar filtra por nome
import { render_studios, render_studios_items } from "../views/studios.js";
import { entertainment_api, is_logged_in, options_api } from "../services/api.js";
import { register_search_adapter, filter_by_name } from "../utils/sidebar-search.js";
import { STREAMING_PLATFORMS } from "../constants.js";

const STUDIOS_PROPERTY = "Studios/Streaming";
const STREAMING_SET = new Set(STREAMING_PLATFORMS);

// Opções do catálogo no schema do Notion (chave exata da propriedade)
function extract_studio_options(options_response) {
  const options = options_response?.[STUDIOS_PROPERTY];
  return Array.isArray(options) ? options : [];
}

// Itens do modo atual. Em Streaming, só itens de plataformas da lista e com os
// estúdios recortados para elas: sem o recorte, um item Netflix + MAPPA ainda
// criaria a coluna MAPPA no agrupamento.
function mode_items(items, streaming_only) {
  if (!streaming_only) return items;

  return items
    .map((item) => ({
      ...item,
      studios: (item.studios || []).filter((studio) => STREAMING_SET.has(studio)),
    }))
    .filter((item) => item.studios.length > 0);
}

// Só vira coluna o estúdio que tem item. Todos: catálogo primeiro, extras depois.
// Streaming: só a lista fixa de plataformas, na ordem de popularidade dela.
function studio_columns(items, catalog, streaming_only = false) {
  const present = new Set();
  for (const item of items) {
    for (const studio of item.studios || []) present.add(studio);
  }

  if (streaming_only) {
    return STREAMING_PLATFORMS.filter((platform) => present.has(platform));
  }

  const ordered = catalog.filter((studio) => present.has(studio));
  const extras = [...present].filter((studio) => !catalog.includes(studio));
  return [...ordered, ...extras];
}

// Carrega itens + catálogo e monta o Kanban com filtro Todos/Streaming
export async function render_studios_page() {
  const app = document.getElementById("app");
  if (!app) return;

  const logged_in = is_logged_in();

  let all_items = [];
  let options_response = {};
  try {
    [all_items, options_response] = await Promise.all([
      entertainment_api.list_all_items(),
      options_api.get().catch(() => ({})),
    ]);
  } catch (error) {
    console.error("Erro ao carregar kanban de estúdios:", error);
    app.innerHTML = render_studios(logged_in);
    const loading_error_el = document.getElementById("loading");
    if (loading_error_el) {
      loading_error_el.textContent = `Erro ao carregar: ${error.message}`;
    }
    return;
  }

  app.innerHTML = render_studios(logged_in);

  const loading_el = document.getElementById("loading");
  const container = document.getElementById("studios-container");
  if (!loading_el || !container) return;

  loading_el.classList.add("hidden");
  container.classList.remove("hidden");

  if (!all_items.length) {
    container.innerHTML =
      '<p class="text-center py-8 text-zinc-500">Nenhum item encontrado.</p>';
    return;
  }

  const catalog = extract_studio_options(options_response);
  let active_filter = "streaming";
  let active_term = "";

  // Re-renderiza o quadro: colunas vêm dos itens do modo (sem a busca), então
  // digitar não faz coluna sumir; o modo Streaming troca itens e colunas juntos
  const render = () => {
    const streaming_only = active_filter === "streaming";
    const items = mode_items(all_items, streaming_only);
    const columns = studio_columns(items, catalog, streaming_only);
    const visible_items = active_term ? filter_by_name(items, active_term) : items;
    container.innerHTML = render_studios_items(visible_items, columns, active_filter);
  };

  render();

  // Busca local: filtra por nome mantendo o filtro Todos/Streaming ativo
  register_search_adapter("studios", (term) => {
    active_term = term;
    render();
  });

  // Delegação dos botões do filtro (o container persiste entre re-renders)
  container.addEventListener("click", (event) => {
    const button = event.target.closest("[data-studio-filter]");
    if (!button) return;
    active_filter = button.dataset.studioFilter;
    render();
  });
}

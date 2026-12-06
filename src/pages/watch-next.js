// Página Watch Next: lista completa de itens "Plan to watch" (sem paginação)
// Fluxo: list_all_items() → filtra status/busca no front → view só com grid e sorteio
import { state } from "../store.js";
import { entertainment_api, is_logged_in } from "../services/api.js";
import { render_watch_next, render_watch_next_items, render_random_item } from "../views/watch-next.js";
import { register_action } from "../actions.js";
import { register_search_adapter, filter_by_name } from "../utils/sidebar-search.js";

// Carrega itens com status "Plan to watch" e exibe em grid
export async function render_watch_next_page() {
  const app = document.getElementById("app");
  if (!app) return;

  const logged_in = is_logged_in();
  app.innerHTML = render_watch_next(logged_in);

  const loading_el = document.getElementById("loading");
  const watch_next_container = document.getElementById("watch-next-container");

  if (!loading_el || !watch_next_container) return;

  try {
    const all_items = await entertainment_api.list_all_items();
    const plan_to_watch_items = all_items.filter(
      (item) => item.status === "Plan to watch",
    );

    let visible_items = filter_by_name(
      plan_to_watch_items,
      state.params.search || "",
    );

    state.items = visible_items;
    state.pagination = {
      cursor: null,
      hasMore: false,
      loading: false,
    };

    loading_el.classList.add("hidden");
    watch_next_container.classList.remove("hidden");
    watch_next_container.innerHTML = render_watch_next_items(visible_items);

    // Busca local: filtra por nome dentro de todos os "Plan to watch"
    register_search_adapter("watchNext", (term) => {
      visible_items = filter_by_name(plan_to_watch_items, term);
      state.items = visible_items;
      watch_next_container.innerHTML = render_watch_next_items(visible_items);
    });
  } catch (error) {
    console.error("Erro ao carregar Watch Next:", error);
    loading_el.textContent = "Falha ao carregar itens. Tente novamente.";
  }

  // Sorteia um item aleatório dos carregados e abre o modal com seus detalhes
  register_action("btn-random-watch-next", () => {
    if (state.items.length === 0) return;
    const random_index = Math.floor(Math.random() * state.items.length);
    const item = state.items[random_index];
    const modal = document.getElementById("random-modal");
    const body = document.getElementById("random-modal-body");
    if (modal && body) {
      body.innerHTML = render_random_item(item);
      modal.classList.remove("hidden");
    }
  });

  // Fecha o modal de sorteio escondendo o overlay
  register_action("btn-close-random-modal", () => {
    const modal = document.getElementById("random-modal");
    if (modal) modal.classList.add("hidden");
  });
}
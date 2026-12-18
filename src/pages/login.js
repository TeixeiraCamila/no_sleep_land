// Página de login: loader inicial com frase animada e revelação por scroll
// O backend valida as credenciais e devolve o token; o front só guarda a sessão
import gsap from "gsap";
import DrawSVGPlugin from "gsap/DrawSVGPlugin";
import {
  auth_api,
  entertainment_api,
  is_guest,
  is_logged_in,
  start_guest_session,
  start_session,
} from "../services/api.js";
import { render_login } from "../views/login.js";
import { escape_html } from "../utils/html.js";
import arrow_svg_raw from "../assets/img/arrow.svg?raw";

gsap.registerPlugin(DrawSVGPlugin);

// Seta inline (o DrawSVGPlugin só atua em SVG no DOM) com máscara de traços
const ARROW_SVG_MARKUP = arrow_svg_raw
  .replace(/<\?xml[^>]*\?>/i, "")
  .replace(/<!DOCTYPE[^>]*>/i, "")
  .replace(
    /<svg[^>]*>/i,
    `<svg id="login-phrase-arrow" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid meet"
      class="pointer-events-none absolute left-0 top-0 h-[400px] w-[400px] max-w-none opacity-75 invert mix-blend-screen"
      style="visibility: hidden;" aria-hidden="true">
      <defs>
        <mask id="login-phrase-arrow-mask" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse"
          x="0" y="0" width="400" height="400">
          <g fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round">
            <path data-arrow-draw d="M 40 38 C 32 95 35 180 31 270 C 29 295 34 315 52 328" stroke-width="32" />
            <path data-arrow-draw d="M 26 326 L 350 326" stroke-width="30" />
            <path data-arrow-draw d="M 334 290 L 374 324 L 338 361" stroke-width="32" />
          </g>
        </mask>
      </defs>
      <g mask="url(#login-phrase-arrow-mask)">`
  )
  .replace(/<\/svg>\s*$/i, "</g></svg>");

// Citações do marquee da tela de interlúdio (fala + filme de origem)
const RANDOM_PHRASES = [
  {
    movie: "Spirited Away",
    quote: "Once you've met someone, you never really forget them."
  },
  {
    movie: "Howl's Moving Castle",
    quote: "A heart's a heavy burden."
  },
  {
    movie: "Princess Mononoke",
    quote: "You cannot change your fate, but you can rise to meet it."
  },
  {
    movie: "Pride & Prejudice",
    quote: "You have bewitched me, body and soul, and I love... I love... I love you."
  },
  {
    movie: "The Devil Wears Prada",
    quote: "Florals? For spring? Groundbreaking."
  }
];

// Revela itens com nota 5 estrelas ao passar cursor/foco na frase do login
// Hoje sem efeito: a view do formulário não renderiza os ids aguardados abaixo
function setup_five_star_reveal() {
  const reveal = document.getElementById("login-star-reveal");
  const items_container = document.getElementById("login-star-items");
  const items_inner = document.getElementById("login-star-items-inner");
  if (!reveal || !items_container || !items_inner) return;

  let loaded = false;
  let loading = false;

  // Expande a área dos itens: grid 0fr→1fr anima a altura sem medir pixels
  const show_items = () => {
    items_container.classList.remove("grid-rows-[0fr]", "opacity-0");
    items_container.classList.add("grid-rows-[1fr]", "opacity-100");
  };

  // Recolhe a área ao perder hover/foco, voltando ao estado só-formulário
  const hide_items = () => {
    items_container.classList.add("grid-rows-[0fr]", "opacity-0");
    items_container.classList.remove("grid-rows-[1fr]", "opacity-100");
  };

  // Desenha os chips dos itens 5 estrelas (ou o estado vazio deles)
  const render_items = (items) => {
    if (!items.length) {
      items_inner.innerHTML = '<span class="text-[#b8c4ae]">Nenhum item com 5 estrelas ainda.</span>';
      return;
    }

    items_inner.innerHTML = items
      .map(
        (item) =>
          `<span class="px-2 py-1 border border-[#55614f] bg-[#364233] text-[#f3f6ef]">${escape_html(item.name || "Sem nome")}</span>`
      )
      .join("");
  };

  // Carrega a lista uma única vez: repetir hover não refaz o fetch
  const load_items = async () => {
    if (loaded || loading) return;
    loading = true;
    items_inner.innerHTML = '<span class="text-[#b8c4ae]">Carregando...</span>';

    try {
      const items = await entertainment_api.list_all_items();
      // Rating no Notion usa emoji de estrelas; aceita variantes com 5 estrelas
      const five_star_items = items.filter((item) => {
        const rating = String(item.rating || "");
        return rating.includes("⭐️⭐️⭐️⭐️⭐️") || rating.includes("⭐⭐⭐⭐⭐");
      });
      render_items(five_star_items);
      loaded = true;
    } catch {
      items_inner.innerHTML = '<span class="text-[#b8c4ae]">Não foi possível carregar os itens.</span>';
    } finally {
      loading = false;
    }
  };

  reveal.addEventListener("mouseenter", async () => {
    show_items();
    await load_items();
  });
  reveal.addEventListener("mouseleave", hide_items);
  reveal.addEventListener("focusin", async () => {
    show_items();
    await load_items();
  });
  reveal.addEventListener("focusout", hide_items);
}



// Loader de carregamento da página: apenas o spinner; o scroll vem depois
function render_login_loader() {
  return `
    <section id="login-loader" class="min-h-screen flex flex-col items-center justify-center gap-6 p-8 text-center bg-[#0a0a0a]">
      <div id="login-loader-spinner" class="w-12 h-12 border-2 border-zinc-700 border-t-[#F5F2ED] rounded-full" aria-hidden="true"></div>
    </section>
  `;
}

// Limpeza da instância atual dos listeners globais (null fora da sequência)
let active_login_scroll_cleanup = null;

// Encerra os listeners globais da tela principal para não vazarem para outras rotas
function cleanup_login_scroll_listeners() {
  active_login_scroll_cleanup?.();
}

// Formulário do responsável: o backend valida e devolve o token da sessão
export async function render_login_page() {
  const app = document.getElementById("app");
  if (!app) return;
  cleanup_login_scroll_listeners();

  if (is_logged_in()) {
    app.innerHTML = render_login(true);
    return;
  }

  app.innerHTML = render_login(false);
  document.getElementById("login-back")?.addEventListener("click", () => {
    window.location.hash = "/list";
  });
  setup_five_star_reveal();

  const form = document.getElementById("login-form");
  const error_el = document.getElementById("login-error");
  const submit_btn = document.getElementById("login-submit");
  if (!form) return;

  // Erro aparece no formulário, sem trocar de tela nem perder o digitado
  const show_error = (message) => {
    if (error_el) {
      error_el.textContent = message;
      error_el.classList.remove("hidden");
    }
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const form_data = new FormData(form);
    const email = String(form_data.get("email") || "").trim();
    const codigo = String(form_data.get("codigo") || "").trim();

    if (!email || !codigo) {
      show_error("Preencha email e código para entrar.");
      return;
    }

    if (submit_btn) {
      submit_btn.disabled = true;
      submit_btn.innerHTML = `<span class="inline-flex items-center justify-center gap-2"><span id="login-submit-spinner" class="inline-block w-4 h-4 border-2 border-zinc-500 border-t-[#F5F2ED] rounded-full" aria-hidden="true"></span>Entrando...</span>`;
      // Giro do spinner do botão em GSAP, sem depender de keyframe CSS
      const submit_spinner = document.getElementById("login-submit-spinner");
      if (submit_spinner) {
        gsap.to(submit_spinner, {
          rotation: 360,
          duration: 0.8,
          ease: "none",
          repeat: -1,
          transformOrigin: "50% 50%",
        });
      }
    }
    error_el?.classList.add("hidden");

    try {
      const { token, user } = await auth_api.login(email, codigo);
      start_session({ token, user });
      window.location.hash = "/list";
    } catch (error) {
      // A mensagem do backend ("O código não confere.") chega intacta:
      // rotas /api/auth/* não disparam o redirete automático do 401.
      show_error(error.message);
      if (submit_btn) {
        // Encerra o giro antes de restaurar o texto do botão
        const submit_spinner = document.getElementById("login-submit-spinner");
        if (submit_spinner) gsap.killTweensOf(submit_spinner);
        submit_btn.disabled = false;
        submit_btn.textContent = "Entrar";
      }
    }
  });
}

// Sequência da tela principal (rota / ou /home): loader → interlúdio → frase → listagem
export async function render_home_page() {
  const app = document.getElementById("app");
  if (!app) return;
  cleanup_login_scroll_listeners();

  // Estado da sequência animada: tela atual e travas de transição/reveal
  let current_view = "loader";
  let phrase_ready = false;
  let transitioning = false;
  let touch_start_y = 0;
  let interlude_reveal = null;
  // Promessas da tela de frase, preenchidas já durante o loader
  let phrase_stats_request = null;
  let phrase_posters_request = null;
  // Animação GSAP e estado visível da seta da tela de frase
  let phrase_arrow_animation = null;
  let phrase_arrow_visible = false;

  // Interrompe a animação da seta e a esconde ao sair da tela de frase
  function stop_phrase_arrow() {
    phrase_arrow_animation?.kill();
    phrase_arrow_animation = null;
    phrase_arrow_visible = false;
    const arrow = document.getElementById("login-phrase-arrow");
    if (arrow) arrow.style.visibility = "hidden";
  }

  // Scroll/toque/teclado só valem nas rotas da tela principal (/ ou /home)
  const is_home_route = () => {
    const route = window.location.hash.replace(/^#\/?/, "").split("/")[0].split("?")[0];
    return route === "" || route === "home";
  };

  // Tela de frase: números da coleção e rastro de pôsteres
  const show_phrase_view = (animate = true) => {
    stop_phrase_arrow();
    current_view = "phrase";
    app.innerHTML = `
      <section id="login-phrase-screen" class="relative mx-auto min-h-screen w-full max-w-6xl overflow-hidden bg-[#0a0a0a]">
        <div id="login-phrase-stats" class="pointer-events-none absolute inset-0 flex flex-wrap items-center justify-center content-center gap-8 px-6 pb-20 text-center md:gap-14">
          ${ARROW_SVG_MARKUP}
        </div>
      </section>
    `;
    if (animate) {
      // Entrada da tela: leve descida com fade; limpa o transform
      // para o poster `fixed` usar o viewport como referência
      gsap.fromTo(
        "#login-phrase-screen",
        { opacity: 0, y: -24 },
        { opacity: 1, y: 0, duration: 0.45, ease: "power2.out", clearProps: "transform" }
      );
    }
    setup_cursor_poster(document.getElementById("login-phrase-screen"));
    setup_phrase_stats();
    window.addEventListener("resize", draw_phrase_arrow);
  };

  // Faz a faixa de frases correr da direita para a esquerda em loop
  function start_phrase_marquee() {
    const track = document.getElementById("login-phrase-track");
    if (!track) return;
    gsap.fromTo(
      track,
      { xPercent: 0 },
      { xPercent: -50, duration: 40, ease: "none", repeat: -1 }
    );
  }

  // Posiciona e anima a seta (arrow.svg) do 3º bloco de estatística até a pilha
  function draw_phrase_arrow() {
    const section = document.getElementById("login-phrase-screen");
    const arrow = document.getElementById("login-phrase-arrow");
    const stats = document.getElementById("login-phrase-stats");
    const stack = document.getElementById("login-phrase-poster-stack");
    const source = stats?.querySelectorAll(":scope > div")[2];
    if (!section || !arrow || !source || !stack) {
      stop_phrase_arrow();
      return;
    }

    const box = section.getBoundingClientRect();
    const from = source.getBoundingClientRect();
    const to = stack.getBoundingClientRect();
    if (!box.width || !box.height || !to.width || !to.height) {
      stop_phrase_arrow();
      return;
    }

    const source_cx = from.left + from.width / 2 - box.left;
    const source_cy = from.top + from.height / 2 - box.top;
    const target_cx = to.left + to.width / 2 - box.left;
    const target_cy = to.top + to.height / 2 - box.top;
    const delta_x = target_cx - source_cx;
    const delta_y = target_cy - source_cy;
    const distance = Math.hypot(delta_x, delta_y);
    if (distance < 24) {
      stop_phrase_arrow();
      return;
    }

    // Ponto em que a reta entre os centros cruza a borda do retângulo
    const edge_point = (cx, cy, width, height, tx, ty) => {
      const dx = tx - cx;
      const dy = ty - cy;
      const scale = Math.min(
        dx ? width / 2 / Math.abs(dx) : Infinity,
        dy ? height / 2 / Math.abs(dy) : Infinity
      );
      return { x: cx + dx * scale, y: cy + dy * scale };
    };

    const start = edge_point(source_cx, source_cy, from.width, from.height, target_cx, target_cy);
    const end = edge_point(target_cx, target_cy, to.width, to.height, source_cx, source_cy);
    const ux = delta_x / distance;
    const uy = delta_y / distance;
    // Desloca a seta para a esquerda sem alterar ângulo nem escala
    const shift_x = -box.width * 0.05;
    const x1 = start.x + ux * 14 + shift_x;
    const y1 = start.y + uy * 14;
    const x2 = end.x - ux * 8 + shift_x;
    const y2 = end.y - uy * 8;
    const span_x = x2 - x1;
    const span_y = y2 - y1;
    const span = Math.hypot(span_x, span_y);
    if (span < 24) {
      stop_phrase_arrow();
      return;
    }

    // Pontos de cauda e ponta da arte original (viewBox 400x400)
    const arrow_tail = { x: 40, y: 38 };
    const arrow_tip = { x: 374, y: 324 };
    const arrow_dx = arrow_tip.x - arrow_tail.x;
    const arrow_dy = arrow_tip.y - arrow_tail.y;
    const angle = Math.atan2(span_y, span_x) - Math.atan2(arrow_dy, arrow_dx);
    const scale = span / Math.hypot(arrow_dx, arrow_dy);
    const base_x = x1 - arrow_tail.x;
    const base_y = y1 - arrow_tail.y;
    const angle_deg = (angle * 180) / Math.PI;
    const mask_paths = arrow.querySelectorAll("[data-arrow-draw]");

    // Reposicionar (resize ou dados tardios) não repete a revelação
    phrase_arrow_animation?.kill();
    phrase_arrow_animation = null;
    gsap.set(arrow, {
      x: base_x,
      y: base_y,
      rotation: angle_deg,
      scale,
      transformOrigin: `${arrow_tail.x}px ${arrow_tail.y}px`,
      visibility: "visible",
    });

    if (phrase_arrow_visible) {
      gsap.set(mask_paths, { drawSVG: "100%" });
      return;
    }
    phrase_arrow_visible = true;

    // DrawSVG desenha os traços da máscara e a seta permanece parada ao fim
    gsap.set(mask_paths, { drawSVG: "0%" });
    phrase_arrow_animation = gsap.timeline();
    mask_paths.forEach((path, index) => {
      phrase_arrow_animation.to(
        path,
        {
          drawSVG: "100%",
          duration: index === mask_paths.length - 1 ? 1.4 : 0.65,
          ease: "power1.inOut",
        },
        index === 0 ? 0 : "-=0.08"
      );
    });
  }

  // Números da coleção do /stats sobre a tela da frase; falha de rede fica silenciosa
  async function setup_phrase_stats() {
    const container = document.getElementById("login-phrase-stats");
    if (!container) return;

    const stats = await phrase_stats_request;
    // A tela pode ter saído durante o fetch: não escreve em DOM descartado
    if (!container.isConnected || current_view !== "phrase" || !stats) return;

    const current_year = String(new Date().getFullYear());
    const finished_this_year = (stats.statsByYear || []).find((entry) => String(entry.year) === current_year)?.count || 0;

    const stats_items = [];
    if (stats.totalItems > 0) stats_items.push({ value: stats.totalItems, label: "Titles" });
    if (stats.statusCounts?.Done > 0) stats_items.push({ value: stats.statusCounts.Done, label: "Completed" });
    if (finished_this_year > 0) stats_items.push({ value: finished_this_year, label: `Finished in ${current_year}` });
    if (stats.itemsWithRating > 0) stats_items.push({ value: `${stats.averageRating} ★`, label: "Average rating" });
    if (!stats_items.length) return;

    container.insertAdjacentHTML(
      "beforeend",
      stats_items
        .map(
          (item) => `
      <div>
        <p class="text-3xl md:text-5xl font-semibold text-white">${escape_html(String(item.value))}</p>
        <p class="mt-1 text-[11px] md:text-xs uppercase tracking-widest text-zinc-500">${escape_html(item.label)}</p>
      </div>`
        )
        .join("")
    );
    // Entrada suave apenas dos números, sem tocar na seta nem competir com o marquee
    gsap.fromTo(
      container.querySelectorAll(":scope > div"),
      { opacity: 0, y: 16 },
      {
        opacity: 1,
        y: 0,
        duration: 0.6,
        ease: "power2.out",
        onComplete: draw_phrase_arrow,
      }
    );
  }

  // Rastro de pôsteres oficiais: nasce de um stack no canto quando o mouse passa por ele
  async function setup_cursor_poster(section) {
    if (!section || window.matchMedia("(pointer: coarse)").matches) return;

    const response = await phrase_posters_request;
    const results = Array.isArray(response?.results) ? response.results : [];

    // A tela pode ter saído durante o fetch: não anexa em DOM descartado
    if (!section.isConnected) return;

    const posters = results.filter((item) => item.oficialPoster);
    if (!posters.length) return;

    const TRAIL_DISTANCE = 56;
    const MAX_TRAIL = 14;
    const active = new Map();
    let last_x = null;
    let last_y = null;
    let following_cursor = false;
    let stack_suppressed = false;

    // Nasce um pôster do rastro na posição do cursor, com rotação aleatória
    const spawn_poster = (x, y) => {
      // Wrapper guarda posição e rotação; a imagem interna recebe só opacidade/escala
      const poster = document.createElement("div");
      poster.className = "pointer-events-none fixed left-0 top-0 z-20 w-24 md:w-32";
      const angle = Math.round(Math.random() * 24 - 12);
      poster.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${angle}deg)`;

      const image = document.createElement("img");
      image.src = posters[Math.floor(Math.random() * posters.length)].oficialPoster;
      image.alt = "";
      image.className = "w-full";
      poster.appendChild(image);
      poster.setAttribute("aria-hidden", "true");
      section.appendChild(poster);

      // Rastro limitado: mata a timeline do mais antigo e remove antes de criar outro
      if (active.size >= MAX_TRAIL) {
        const [oldest, oldest_timeline] = active.entries().next().value;
        oldest_timeline.kill();
        oldest.remove();
        active.delete(oldest);
      }

      // Entrada suave: surge crescendo e sobe alguns pixels
      const timeline = gsap.timeline({
        onComplete: () => {
          active.delete(poster);
          poster.remove();
        },
      });
      timeline.fromTo(
        image,
        { opacity: 0, scale: 0.7, y: 10 },
        { opacity: 1, scale: 1, y: 0, duration: 0.25, ease: "power2.out" }
      );

      // Saída lenta: desvanece e encolhe, deixando o rastro para trás
      timeline.to(image, {
        opacity: 0,
        scale: 0.9,
        y: -6,
        duration: 0.75,
        ease: "power2.in",
      });

      active.set(poster, timeline);
    };

    // Stack no canto: pôsteres empilhados e girados; passar o mouse por ele liga o rastro
    const stack = document.createElement("div");
    stack.id = "login-phrase-poster-stack";
    stack.className = "absolute bottom-24 right-6 aspect-[2/3] w-24 cursor-pointer md:w-32";
    stack.setAttribute("aria-hidden", "true");
    const stack_rotations = [-8, 5, -2, 0];
    [...posters]
      .sort(() => Math.random() - 0.5)
      .slice(0, stack_rotations.length)
      .forEach((item, index) => {
        const img = document.createElement("img");
        img.src = item.oficialPoster;
        img.alt = "";
        img.className = "absolute inset-0 h-full w-full object-cover shadow-lg";
        img.style.transform = `rotate(${stack_rotations[index]}deg)`;
        stack.appendChild(img);
      });
    section.appendChild(stack);
    draw_phrase_arrow();

    // Fora do stack o rastro segue o mouse; voltar ao canto remonta a pilha e pausa
    stack.addEventListener("pointerenter", (event) => {
      if (following_cursor) {
        following_cursor = false;
        stack_suppressed = true;
        gsap.to(stack, { opacity: 1, scale: 1, duration: 0.3, ease: "power2.out", overwrite: "auto" });
        return;
      }
      if (stack_suppressed) return;
      following_cursor = true;
      gsap.to(stack, {
        opacity: 0,
        scale: 0.9,
        duration: 0.3,
        ease: "power2.out",
        overwrite: "auto",
      });
      last_x = event.clientX;
      last_y = event.clientY;
      spawn_poster(last_x, last_y);
    });

    // Sair do stack destrava a reativação na próxima passagem por ele
    stack.addEventListener("pointerleave", () => {
      stack_suppressed = false;
    });

    // Preenche o trecho percorrido para o rastro não abrir buracos em movimento rápido
    const leave_trail = (x, y) => {
      const delta_x = x - last_x;
      const delta_y = y - last_y;
      const distance = Math.hypot(delta_x, delta_y);
      if (distance < TRAIL_DISTANCE) return;
      const steps = Math.min(Math.floor(distance / TRAIL_DISTANCE), 6);
      for (let step = 1; step <= steps; step += 1) {
        const ratio = (step * TRAIL_DISTANCE) / distance;
        spawn_poster(last_x + delta_x * ratio, last_y + delta_y * ratio);
      }
      last_x += delta_x * ((steps * TRAIL_DISTANCE) / distance);
      last_y += delta_y * ((steps * TRAIL_DISTANCE) / distance);
    };

    // O rastro só segue o mouse depois que o stack foi tocado
    section.addEventListener("pointermove", (event) => {
      if (!following_cursor) return;
      if (last_x === null) {
        last_x = event.clientX;
        last_y = event.clientY;
        spawn_poster(last_x, last_y);
        return;
      }
      leave_trail(event.clientX, event.clientY);
    });

    // Sem cursor na seção, zera a origem para não ligar dois pontos distantes
    section.addEventListener("pointerleave", () => {
      last_x = null;
      last_y = null;
    });
  }

  // Revela o texto do interlúdio conforme o scroll; libera a troca no fim
  const REVEAL_BOUNDS = { min: 0.06, max: 0.4, fallback: 0.18 };

  // Converte o delta do scroll em avanço do texto, com piso e teto
  function reveal_amount(delta_y) {
    if (!delta_y) return REVEAL_BOUNDS.fallback;
    const ratio = Math.abs(delta_y) / 700;
    return Math.min(Math.max(ratio, REVEAL_BOUNDS.min), REVEAL_BOUNDS.max);
  }

  // Monta a timeline pausada do texto; no mobile já roda até o fim
  function setup_interlude_reveal(section) {
    const text = document.getElementById("login-interlude-text");
    if (!section || !text) return;

    const words = text.querySelectorAll("[data-reveal-word]");
    const timeline = gsap.timeline({ paused: true });
    // Começa visível com opacidade baixa (fantasma), não invisível
    timeline.fromTo(
      words,
      { opacity: 0.2, y: 24 },
      { opacity: 1, y: 0, duration: 0.5, stagger: 0.12, ease: "power2.out" }
    );

    interlude_reveal = {
      timeline,
      target: words.length ? 0 : 1,
      complete: words.length === 0,
    };

    // Mobile (pointer coarse): revela sozinho; o toque seguinte troca de tela
    if (window.matchMedia("(pointer: coarse)").matches && words.length) {
      interlude_reveal.target = 1;
      gsap.to(timeline, {
        progress: 1,
        duration: timeline.totalDuration(),
        ease: "power2.out",
        onComplete: () => {
          if (interlude_reveal?.target >= 1) interlude_reveal.complete = true;
        },
      });
    }
  }

  // Cada gesto de scroll avança o texto; só no fim libera a próxima seção
  function advance_interlude_reveal(delta_y) {
    if (!interlude_reveal || interlude_reveal.complete) return;

    // Texto já no fim: deixa o tween atual terminar antes de liberar a troca
    if (interlude_reveal.target >= 1) return;

    interlude_reveal.target = Math.min(1, interlude_reveal.target + reveal_amount(delta_y));

    gsap.to(interlude_reveal.timeline, {
      progress: interlude_reveal.target,
      duration: 0.3,
      ease: "power2.out",
      overwrite: true,
      onComplete: () => {
        // Só libera a próxima seção quando o texto termina de aparecer
        if (interlude_reveal?.target >= 1) interlude_reveal.complete = true;
      },
    });
  }

  // Scroll para cima desfaz a revelação na ordem inversa e bloqueia a saída
  function reverse_interlude_reveal(delta_y) {
    if (!interlude_reveal || interlude_reveal.target <= 0) return;

    interlude_reveal.complete = false;
    interlude_reveal.target = Math.max(0, interlude_reveal.target - reveal_amount(delta_y));

    gsap.to(interlude_reveal.timeline, {
      progress: interlude_reveal.target,
      duration: 0.3,
      ease: "power2.out",
      overwrite: true,
    });
  }

  // Tela intermediária entre o loader e a tela de frase; texto provisório
  const show_interlude_view = (animate = true) => {
    stop_phrase_arrow();
    current_view = "interlude";
    const interlude_lines = ["I love coding.", "I love movies.", "So I brought them together."];
    const interlude_text = interlude_lines
      .map((line) =>
        line
          .split(" ")
          .map((word) => `<span data-reveal-word class="inline-block">${word}</span>`)
          .join(" ")
      )
      .join("<br />");

    // Faixa com todas as frases do array, duplicada para o loop sem corte
    const phrases_html = RANDOM_PHRASES.map(
      (item) =>
        `${escape_html(item.quote)} — <span class="text-zinc-500">${escape_html(item.movie)}</span>`
    ).join('<span class="mx-10 text-zinc-600">•</span>');

    app.innerHTML = `
      <section id="login-interlude-screen" class="relative min-h-screen flex flex-col items-center justify-center gap-6 overflow-hidden p-8 text-center bg-[#f6d784]">
        <p id="login-interlude-text" class="max-w-xl text-lg lg:text-5xl text-white">${interlude_text}</p>
        <div id="login-phrase-track" class="absolute bottom-6 left-0 flex w-max whitespace-nowrap text-lg md:text-2xl text-zinc-300 bg-[#0a0a0a] pt-4 pb-4">
          <p id="login-loader-phrase" class="pr-16">${phrases_html}</p>
          <p aria-hidden="true" class="pr-16">${phrases_html}</p>
        </div>
      </section>
    `;
    if (animate) {
      // Entrada da tela intermediária: fade com leve descida; limpa o transform
      // para o poster `fixed` usar o viewport como referência
      gsap.fromTo(
        "#login-interlude-screen",
        { opacity: 0, y: -24 },
        { opacity: 1, y: 0, duration: 0.45, ease: "power2.out", clearProps: "transform" }
      );
    }
    start_phrase_marquee();
    setup_interlude_reveal(document.getElementById("login-interlude-screen"));
  };

  // Troca de tela com fade para cima; sem elemento encontrado, renderiza direto
  const fade_to_view = (element, show_view) => {
    transitioning = true;
    if (!element) {
      show_view();
      transitioning = false;
      return;
    }
    // Saída curta da tela atual antes de montar a próxima
    gsap.to(element, {
      opacity: 0,
      y: -24,
      duration: 0.35,
      ease: "power2.in",
      onComplete: () => {
        show_view();
        transitioning = false;
      },
    });
  };

  // Avança a sequência; no interlúdio, revela o texto antes de trocar de tela
  const transition_forward = (scroll_delta = 0) => {
    if (transitioning || !is_home_route()) return;
    if (current_view === "loader") {
      if (!phrase_ready) return;
      fade_to_view(document.getElementById("login-loader"), () => show_interlude_view());
      return;
    }
    if (current_view === "interlude") {
      // Texto incompleto: cada scroll revela mais; só o fim libera a próxima tela
      if (interlude_reveal && !interlude_reveal.complete) {
        advance_interlude_reveal(scroll_delta);
        return;
      }
      fade_to_view(document.getElementById("login-interlude-screen"), () => show_phrase_view());
      return;
    }
    if (current_view === "phrase") {
      if (!phrase_ready) return;
      // Fim da sequência: entra como visitante (somente leitura) e abre a listagem
      fade_to_view(document.getElementById("login-phrase-screen"), handle_guest_login);
    }
  };

  // Volta a sequência; no interlúdio, inverte a revelação em vez de sair dele
  const transition_backward = (scroll_delta = 0) => {
    if (transitioning || !is_home_route()) return;
    if (current_view === "interlude") {
      // Com texto visível, o scroll para cima inverte a revelação em vez de trocar de tela
      if (interlude_reveal && interlude_reveal.target > 0) {
        reverse_interlude_reveal(scroll_delta);
      }
      return;
    }
    if (current_view === "phrase") {
      fade_to_view(document.getElementById("login-phrase-screen"), () => show_interlude_view());
    }
  };

  // Scroll: micro-deltas são ruído de trackpad e não trocam de tela
  const on_wheel_intent = (event) => {
    if (!is_home_route()) return cleanup_login_scroll_listeners();
    if (Math.abs(event.deltaY) < 8) return;
    if (event.deltaY > 0) transition_forward(event.deltaY);
    if (event.deltaY < 0) transition_backward(event.deltaY);
  };

  // Guarda o início do swipe para medir direção e distância no fim dele
  const on_touch_start = (event) => {
    if (!is_home_route()) return cleanup_login_scroll_listeners();
    touch_start_y = event.touches?.[0]?.clientY ?? 0;
  };

  // Swipe vertical troca de tela acima do limiar; sem delta, o reveal usa o fallback
  const on_touch_end = (event) => {
    if (!is_home_route()) return cleanup_login_scroll_listeners();
    const end_y = event.changedTouches?.[0]?.clientY ?? touch_start_y;
    const delta = touch_start_y - end_y;
    if (Math.abs(delta) < 30) return;
    if (delta > 0) transition_forward();
    if (delta < 0) transition_backward();
  };

  // Teclas de avanço/retrocesso replicam o scroll para navegação por teclado
  const on_key_intent = (event) => {
    if (!is_home_route()) return cleanup_login_scroll_listeners();
    if (["ArrowDown", "PageDown", " ", "Enter"].includes(event.key)) transition_forward();
    if (["ArrowUp", "PageUp"].includes(event.key)) transition_backward();
  };

  // Remove os listeners atuais ao sair da tela principal ou ao renderizá-la de novo
  const remove_login_scroll_listeners = () => {
    window.removeEventListener("wheel", on_wheel_intent);
    window.removeEventListener("touchstart", on_touch_start);
    window.removeEventListener("touchend", on_touch_end);
    window.removeEventListener("keydown", on_key_intent);
    window.removeEventListener("hashchange", on_login_route_change);
    window.removeEventListener("resize", draw_phrase_arrow);
    stop_phrase_arrow();
    if (active_login_scroll_cleanup === remove_login_scroll_listeners) {
      active_login_scroll_cleanup = null;
    }
  };

  // Ao sair de #/ ou #/home, encerra os listeners que só fazem sentido aqui
  const on_login_route_change = () => {
    if (!is_home_route()) remove_login_scroll_listeners();
  };

  cleanup_login_scroll_listeners();
  window.addEventListener("wheel", on_wheel_intent, { passive: true });
  window.addEventListener("touchstart", on_touch_start, { passive: true });
  window.addEventListener("touchend", on_touch_end, { passive: true });
  window.addEventListener("keydown", on_key_intent);
  window.addEventListener("hashchange", on_login_route_change);
  active_login_scroll_cleanup = remove_login_scroll_listeners;

  app.innerHTML = render_login_loader();

  // Dispara as requests da tela de frase (stats + pôsteres do ano) durante o loader
  phrase_stats_request = entertainment_api.stats().catch(() => null);
  phrase_posters_request = entertainment_api.finished_this_year({
    year: new Date().getFullYear(),
    pageSize: 10,
  }).catch(() => null);

  const spinner = document.getElementById("login-loader-spinner");

  // Loader: só o spinner gira; ao terminar o fade, o scroll passa a valer
  if (spinner) {
    gsap.to(spinner, {
      rotation: 360,
      duration: 1,
      ease: "none",
      repeat: -1,
      transformOrigin: "50% 50%",
    });
    // O fade de saída espera o atraso para o giro inicial ser percebido
    gsap.to(spinner, {
      opacity: 0,
      duration: 0.35,
      delay: 1.4,
      ease: "power2.in",
      onComplete: () => {
        // Encerra o giro infinito, remove o spinner e desce sozinho para o interlúdio
        gsap.killTweensOf(spinner);
        spinner.remove();
        phrase_ready = true;
        current_view = "loader";
        transition_forward();
      },
    });
  } else {
    phrase_ready = true;
  }
}

// Fim da sequência da tela principal: sem sessão vira visitante e abre a lista
export function handle_guest_login() {
  if (!is_logged_in() && !is_guest()) start_guest_session();
  window.location.hash = "/list";
}


// Página de login: loader inicial com frase animada e revelação por scroll
// O backend valida as credenciais e devolve o token; o front só guarda a sessão
import gsap from "gsap";
import {
  auth_api,
  entertainment_api,
  is_logged_in,
  start_guest_session,
  start_session,
} from "../services/api.js";
import { render_login } from "../views/login.js";
import { escape_html } from "../utils/html.js";

const LOGIN_PHRASES = [
  "Hi, my name is Enigt.",
  "Hi, this is ENIGT speaking.",
  "Are you ready to start?",
];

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

// Escolhe frase aleatória para o loader; conteúdo provisório, trocado depois
function get_random_login_phrase() {
  return LOGIN_PHRASES[Math.floor(Math.random() * LOGIN_PHRASES.length)];
}

function get_random_phrase() {
  return RANDOM_PHRASES[Math.floor(Math.random() * RANDOM_PHRASES.length)];
}


// Revela itens com nota 5 estrelas ao passar cursor/foco na frase do login
function setup_five_star_reveal() {
  const reveal = document.getElementById("login-star-reveal");
  const items_container = document.getElementById("login-star-items");
  const items_inner = document.getElementById("login-star-items-inner");
  if (!reveal || !items_container || !items_inner) return;

  let loaded = false;
  let loading = false;

  const show_items = () => {
    items_container.classList.remove("grid-rows-[0fr]", "opacity-0");
    items_container.classList.add("grid-rows-[1fr]", "opacity-100");
  };

  const hide_items = () => {
    items_container.classList.add("grid-rows-[0fr]", "opacity-0");
    items_container.classList.remove("grid-rows-[1fr]", "opacity-100");
  };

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

let active_login_scroll_cleanup = null;

// Encerra os listeners globais do login para não vazarem para outras rotas
function cleanup_login_scroll_listeners() {
  active_login_scroll_cleanup?.();
}

export async function render_login_page() {
  const app = document.getElementById("app");
  if (!app) return;
  cleanup_login_scroll_listeners();

  const render_choice = () => {
    app.innerHTML = render_login(false, "choice");
    document.getElementById("login-guest")?.addEventListener("click", handle_guest_login);
    document.getElementById("login-admin")?.addEventListener("click", render_admin_form);
  };

  const render_admin_form = () => {
    app.innerHTML = render_login(false, "admin");
    document.getElementById("login-back")?.addEventListener("click", render_choice);
    setup_five_star_reveal();

    const form = document.getElementById("login-form");
    const error_el = document.getElementById("login-error");
    const submit_btn = document.getElementById("login-submit");
    if (!form) return;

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
  };

  if (is_logged_in()) {
    app.innerHTML = render_login(true);
    return;
  }

  let current_view = "loader";
  let phrase_ready = false;
  let transitioning = false;
  let touch_start_y = 0;
  let interlude_reveal = null;

  // Scroll/toque/teclado do login só valem enquanto a rota atual é /login
  const is_login_route = () => {
    const route = window.location.hash.replace(/^#\/?/, "").split("/")[0].split("?")[0];
    return route === "login";
  };

  const show_phrase_view = (animate = true) => {
    current_view = "phrase";
    // Faixa com todas as frases do array, duplicada para o loop sem corte
    const phrases_html = RANDOM_PHRASES.map(
      (item) =>
        `${escape_html(item.quote)} — <span class="text-zinc-500">${escape_html(item.movie)}</span>`
    ).join('<span class="mx-10 text-zinc-600">•</span>');
    app.innerHTML = `
      <section id="login-phrase-screen" class="relative min-h-screen overflow-hidden bg-[#0a0a0a]">
        <div id="login-phrase-track" class="absolute bottom-6 left-0 flex w-max whitespace-nowrap text-lg md:text-2xl text-zinc-300">
          <p id="login-loader-phrase" class="pr-16">${phrases_html}</p>
          <p aria-hidden="true" class="pr-16">${phrases_html}</p>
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
    start_phrase_marquee();
    setup_cursor_poster(document.getElementById("login-phrase-screen"));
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

  // Rastro de pôsteres oficiais: a cada trecho percorrido nasce um poster que desvanece
  async function setup_cursor_poster(section) {
    if (!section || window.matchMedia("(pointer: coarse)").matches) return;

    let results = [];
    try {
      const response = await entertainment_api.finished_this_year({
        year: new Date().getFullYear(),
        pageSize: 10,
      });
      results = Array.isArray(response?.results) ? response.results : [];
    } catch {
      return;
    }

    // A tela pode ter saído durante o fetch: não anexa em DOM descartado
    if (!section.isConnected) return;

    const posters = results.filter((item) => item.oficialPoster);
    if (!posters.length) return;

    const TRAIL_DISTANCE = 56;
    const MAX_TRAIL = 14;
    const active = new Map();
    let last_x = null;
    let last_y = null;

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

    section.addEventListener("pointermove", (event) => {
      if (last_x === null) {
        last_x = event.clientX;
        last_y = event.clientY;
        spawn_poster(last_x, last_y);
        return;
      }
      leave_trail(event.clientX, event.clientY);
    });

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

  // Monta a timeline pausada do texto e mostra a dica do mouse
  function setup_interlude_reveal(section) {
    const text = document.getElementById("login-interlude-text");
    const hint = document.getElementById("login-interlude-mouse-hint");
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
      if (hint) hint.textContent = "Swipe up to continue.";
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

    gsap.fromTo(
      hint,
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.6, delay: 0.35, ease: "power2.out" }
    );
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

  // Tela intermediária entre a frase inicial e a escolha de acesso; texto provisório
  const show_interlude_view = (animate = true) => {
    current_view = "interlude";
    const interlude_lines = ["I love to code.", "I love movies.", "So mixed both"];
    const interlude_text = interlude_lines
      .map((line) =>
        line
          .split(" ")
          .map((word) => `<span data-reveal-word class="inline-block">${word}</span>`)
          .join(" ")
      )
      .join("<br />");

    app.innerHTML = `
      <section id="login-interlude-screen" class="relative min-h-screen flex flex-col items-center justify-center gap-6 p-8 text-center bg-[#cd5d5d]">
        <p id="login-interlude-text" class="max-w-xl text-lg md:text-2xl text-white">${interlude_text}</p>
        <p id="login-interlude-mouse-hint" class="absolute bottom-4 right-4 text-sm text-white/70">Move the mouse and see what happens.</p>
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
    setup_interlude_reveal(document.getElementById("login-interlude-screen"));
  };

  const show_choice_view = () => {
    current_view = "choice";
    render_choice();
    // Entrada do card de escolha: sobe com fade para dar continuidade ao fluxo
    gsap.fromTo(
      ".login__page--container",
      { opacity: 0, y: 24 },
      { opacity: 1, y: 0, duration: 0.45, ease: "power2.out" }
    );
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

  const transition_to_choice = (scroll_delta = 0) => {
    if (transitioning || !is_login_route()) return;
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
      fade_to_view(document.getElementById("login-phrase-screen"), show_choice_view);
    }
  };

  const transition_to_phrase = (scroll_delta = 0) => {
    if (transitioning || !is_login_route()) return;
    if (current_view === "interlude") {
      // Com texto visível, o scroll para cima inverte a revelação em vez de trocar de tela
      if (interlude_reveal && interlude_reveal.target > 0) {
        reverse_interlude_reveal(scroll_delta);
      }
      return;
    }
    if (current_view === "choice") {
      // Não volta para frase enquanto formulário de responsável está aberto
      if (document.getElementById("login-form")) return;
      fade_to_view(document.querySelector(".login__page--container"), () => show_phrase_view());
      return;
    }
    if (current_view === "phrase") {
      fade_to_view(document.getElementById("login-phrase-screen"), () => show_interlude_view());
    }
  };

  const on_wheel_intent = (event) => {
    if (!is_login_route()) return cleanup_login_scroll_listeners();
    if (Math.abs(event.deltaY) < 8) return;
    if (event.deltaY > 0) transition_to_choice(event.deltaY);
    if (event.deltaY < 0) transition_to_phrase(event.deltaY);
  };

  const on_touch_start = (event) => {
    if (!is_login_route()) return cleanup_login_scroll_listeners();
    touch_start_y = event.touches?.[0]?.clientY ?? 0;
  };

  const on_touch_end = (event) => {
    if (!is_login_route()) return cleanup_login_scroll_listeners();
    const end_y = event.changedTouches?.[0]?.clientY ?? touch_start_y;
    const delta = touch_start_y - end_y;
    if (Math.abs(delta) < 30) return;
    if (delta > 0) transition_to_choice();
    if (delta < 0) transition_to_phrase();
  };

  const on_key_intent = (event) => {
    if (!is_login_route()) return cleanup_login_scroll_listeners();
    if (["ArrowDown", "PageDown", " ", "Enter"].includes(event.key)) transition_to_choice();
    if (["ArrowUp", "PageUp"].includes(event.key)) transition_to_phrase();
  };

  // Remove os listeners atuais ao sair de /login ou ao renderizar o login de novo
  const remove_login_scroll_listeners = () => {
    window.removeEventListener("wheel", on_wheel_intent);
    window.removeEventListener("touchstart", on_touch_start);
    window.removeEventListener("touchend", on_touch_end);
    window.removeEventListener("keydown", on_key_intent);
    window.removeEventListener("hashchange", on_login_route_change);
    if (active_login_scroll_cleanup === remove_login_scroll_listeners) {
      active_login_scroll_cleanup = null;
    }
  };

  const on_login_route_change = () => {
    if (!is_login_route()) remove_login_scroll_listeners();
  };

  cleanup_login_scroll_listeners();
  window.addEventListener("wheel", on_wheel_intent, { passive: true });
  window.addEventListener("touchstart", on_touch_start, { passive: true });
  window.addEventListener("touchend", on_touch_end, { passive: true });
  window.addEventListener("keydown", on_key_intent);
  window.addEventListener("hashchange", on_login_route_change);
  active_login_scroll_cleanup = remove_login_scroll_listeners;

  app.innerHTML = render_login_loader();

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
        transition_to_choice();
      },
    });
  } else {
    phrase_ready = true;
  }
}

export function handle_guest_login() {
  start_guest_session();
  window.location.hash = "/list";
}


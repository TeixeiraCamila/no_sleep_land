# Animações da tela de login

Fonte: `src/pages/login.js`. Os nomes de funções e variáveis abaixo são os mesmos do código.

Rota: tela principal `#/` ou `#/home` (o formulário de login fica em `#/login`).

## Estado compartilhado

```portugol
current_view = "loader"        // "loader" | "interlude" | "phrase"
phrase_ready = falso
transitioning = falso
touch_start_y = 0
interlude_reveal = nulo        // { timeline, target, complete }
active_login_scroll_cleanup = nulo // função de remoção dos listeners globais do login
phrase_stats_request = nulo    // promessa de /stats disparada durante o loader
phrase_posters_request = nulo  // promessa de /finished-this-year disparada durante o loader
phrase_arrow_animation = nulo  // tween/timeline GSAP ativo da seta
phrase_arrow_visible = falso   // já fez a entrada (resize só reposiciona)
```

## 1. Loader: `render_login_loader()` e trecho final de `render_home_page()`

```portugol
função render_login_loader()
  retorna seção "#login-loader" contendo apenas "#login-loader-spinner"
fim

app.innerHTML ← render_login_loader()

// Requests da tela de frase saem já durante o loader, em paralelo
phrase_stats_request ← entertainment_api.stats().catch(() => nulo)
phrase_posters_request ← entertainment_api.finished_this_year({
  year: ano_atual, pageSize: 10 }).catch(() => nulo)

spinner ← document.getElementById("login-loader-spinner")

gsap.to(spinner, { rotation: 360, duration: 1, ease: "none", repeat: -1 })
gsap.to(spinner, {
  opacity: 0, duration: 0.35, delay: 1.4, ease: "power2.in",
  ao concluir:
    gsap.killTweensOf(spinner)
    spinner.remove()
    phrase_ready ← verdadeiro
    current_view ← "loader"
    transition_forward()          // desce sozinho para o interlúdio
})
```

## 2. Troca de tela: `fade_to_view(element, show_view)`

```portugol
função fade_to_view(element, show_view)
  transitioning ← verdadeiro
  se element = nulo então
    show_view()
    transitioning ← falso
    retorne
  fim se

  gsap.to(element, {
    opacity: 0, y: -24, duration: 0.35, ease: "power2.in",
    ao concluir:
      show_view()
      transitioning ← falso
  })
fim
```

## 3. Entrada do interlúdio: `show_interlude_view(animate)`

```portugol
função show_interlude_view(animate = verdadeiro)
  stop_phrase_arrow()
  current_view ← "interlude"
  interlude_lines ← ["I love coding.", "I love movies.", "So I brought them together."]
  interlude_text ← interlude_lines.map(line =>
     line.split(" ").map(word =>
        "<span data-reveal-word class=\"inline-block\">" + word + "</span>"
     ).join(" ")
  ).join("<br />")
  phrases_html ← RANDOM_PHRASES.map(item =>
      escape_html(item.quote) + " — <span>" + escape_html(item.movie) + "</span>"
    ).join("<span>•</span>")

  app.innerHTML ← seção "#login-interlude-screen" com
     "#login-interlude-text" (interlude_text) e "#login-phrase-track" em bottom-6:
     <div id="login-phrase-track">
       <p id="login-loader-phrase">phrases_html</p>
       <p aria-hidden="true">phrases_html</p>      // cópia para loop sem corte
     </div>

  se animate então
    gsap.fromTo("#login-interlude-screen",
      { opacity: 0, y: -24 },
      { opacity: 1, y: 0, duration: 0.45, ease: "power2.out", clearProps: "transform" })
  fim se

  start_phrase_marquee()
  setup_interlude_reveal(document.getElementById("login-interlude-screen"))
fim
```

## 4. Texto do interlúdio: `setup_interlude_reveal(section)`, `reveal_amount(delta_y)`, `advance_interlude_reveal(delta_y)`, `reverse_interlude_reveal(delta_y)`

```portugol
REVEAL_BOUNDS ← { min: 0.06, max: 0.4, fallback: 0.18 }

função reveal_amount(delta_y)
  se delta_y = 0 então retorne REVEAL_BOUNDS.fallback fim se
  ratio ← abs(delta_y) / 700
  retorne min(max(ratio, REVEAL_BOUNDS.min), REVEAL_BOUNDS.max)
fim

função setup_interlude_reveal(section)
  text ← document.getElementById("login-interlude-text")
  se section = nulo ou text = nulo então retorne fim se

  words ← text.querySelectorAll("[data-reveal-word]")
  timeline ← gsap.timeline({ paused: verdadeiro })
  timeline.fromTo(words,
    { opacity: 0.2, y: 24 },
    { opacity: 1, y: 0, duration: 0.5, stagger: 0.12, ease: "power2.out" })

  interlude_reveal ← {
    timeline: timeline,
    target: se words.length > 0 então 0 senão 1 fim se,
    complete: words.length = 0
  }

  // Mobile (pointer coarse): revela sozinho, sem gestos de scroll
  se matchMedia("(pointer: coarse)") e words.length > 0 então
    interlude_reveal.target ← 1
    gsap.to(timeline, { progress: 1, duration: timeline.totalDuration(),
      ao concluir: interlude_reveal.complete ← verdadeiro })
  fim se
fim

função advance_interlude_reveal(delta_y)       // scroll para baixo
  se interlude_reveal = nulo ou interlude_reveal.complete então retorne fim se
  se interlude_reveal.target >= 1 então retorne fim se

  interlude_reveal.target ← min(1, interlude_reveal.target + reveal_amount(delta_y))
  gsap.to(interlude_reveal.timeline, {
    progress: interlude_reveal.target, duration: 0.3, ease: "power2.out", overwrite: verdadeiro,
    ao concluir:
      se interlude_reveal.target >= 1 então interlude_reveal.complete ← verdadeiro fim se
  })
fim

função reverse_interlude_reveal(delta_y)       // scroll para cima: inverte a ordem
  se interlude_reveal = nulo ou interlude_reveal.target <= 0 então retorne fim se

  interlude_reveal.complete ← falso
  interlude_reveal.target ← max(0, interlude_reveal.target - reveal_amount(delta_y))
  gsap.to(interlude_reveal.timeline, {
    progress: interlude_reveal.target, duration: 0.3, ease: "power2.out", overwrite: verdadeiro
  })
fim
```

Regra prática: scroll para baixo chama `advance_interlude_reveal(delta_y)`; scroll para cima
chama `reverse_interlude_reveal(delta_y)`. Depois de inverter, scroll para baixo refaz o
avanço a partir de `interlude_reveal.target`. O texto nasce em opacidade baixa (0.2), nunca
invisível. Em mobile (`pointer: coarse`) a timeline roda automaticamente até o fim no
`setup_interlude_reveal` — o toque seguinte já cai no `fade_to_view` da próxima tela.

## 5. Rastro do cursor: `setup_cursor_poster(section)`, `spawn_poster(x, y)`, `leave_trail(x, y)`

```portugol
função assíncrona setup_cursor_poster(section)
  se section = nulo ou pointer é coarse (toque) então retorne fim se

  response ← await phrase_posters_request   // já disparada no loader
  results ← response.results ou []
  se section não está conectado ao DOM então retorne fim se
  posters ← results.filter(item => item.oficialPoster)
  se posters está vazio então retorne fim se

  TRAIL_DISTANCE ← 56
  MAX_TRAIL ← 14
  active ← novo Map()
  last_x ← nulo; last_y ← nulo; following_cursor ← falso; stack_suppressed ← falso

  função spawn_poster(x, y)
    poster ← div "pointer-events-none fixed left-0 top-0 z-20 w-24 md:w-32"
    angle ← round(rand() * 24 - 12)
    poster.style.transform ← translate(x,y) translate(-50%,-50%) rotate(angle)
    image ← img com src = posters[rand].oficialPoster
    poster.appendChild(image); section.appendChild(poster)

    se active.size >= MAX_TRAIL então
      [oldest, oldest_timeline] ← active.entries().next()
      oldest_timeline.kill(); oldest.remove(); active.delete(oldest)
    fim se

    timeline ← gsap.timeline({ ao concluir: active.delete(poster); poster.remove() })
    timeline.fromTo(image,
      { opacity: 0, scale: 0.7, y: 10 },
      { opacity: 1, scale: 1, y: 0, duration: 0.25, ease: "power2.out" })
    timeline.to(image,
      { opacity: 0, scale: 0.9, y: -6, duration: 0.75, ease: "power2.in" })
    active.set(poster, timeline)
  fim

  função leave_trail(x, y)
    delta_x ← x - last_x; delta_y ← y - last_y
    distance ← hypot(delta_x, delta_y)
    se distance < TRAIL_DISTANCE então retorne fim se
    steps ← min(floor(distance / TRAIL_DISTANCE), 6)
    para step de 1 até steps passo 1:
      ratio ← (step * TRAIL_DISTANCE) / distance
      spawn_poster(last_x + delta_x * ratio, last_y + delta_y * ratio)
    fim para
    last_x ← last_x + delta_x * ((steps * TRAIL_DISTANCE) / distance)
    last_y ← last_y + delta_y * ((steps * TRAIL_DISTANCE) / distance)
  fim

  stack ← div "#login-phrase-poster-stack" (absolute bottom-24 right-6, aspect 2/3)
  até 4 pôsteres aleatórios empilhados com rotações [-8, 5, -2, 0] (object-cover)
  section.appendChild(stack)
  draw_phrase_arrow()

  stack.addEventListener("pointerenter", event =>
    se following_cursor então
      // Voltou ao canto: remonta a pilha, pausa o rastro e trava a reativação até sair
      following_cursor ← falso; stack_suppressed ← verdadeiro
      gsap.to(stack, { opacity: 1, scale: 1, overwrite: "auto" }); retorne fim se
    se stack_suppressed então retorne fim se
    following_cursor ← verdadeiro
    gsap.to(stack, { opacity: 0, scale: 0.9, overwrite: "auto" })
    last_x ← event.clientX; last_y ← event.clientY; spawn_poster(last_x, last_y))
  stack.addEventListener("pointerleave", () => { stack_suppressed ← falso })

  section.addEventListener("pointermove", event =>
    se following_cursor = falso então retorne fim se
    se last_x = nulo então last_x ← event.clientX; last_y ← event.clientY; spawn_poster(last_x, last_y)
    senão leave_trail(event.clientX, event.clientY) fim se)
  section.addEventListener("pointerleave", () => { last_x ← nulo; last_y ← nulo })
fim
```

O rastro só nasce depois que o mouse passa pelo stack no canto (canto inferior direito,
acima do marquee): até lá os pôsteres ficam parados empilhados. Ativado, segue o mouse
pela tela toda; ao voltar ao canto, a pilha reaparece e o rastro pausa — só reativa
quando o mouse sai do stack e passa por ele de novo (`stack_suppressed` evita o
liga/desliga enquanto o ponteiro está parado sobre a pilha recém-montada).

## 6. Frase: `show_phrase_view(animate)`, `start_phrase_marquee()`, `draw_phrase_arrow()` e `setup_phrase_stats()`

```portugol
função show_phrase_view(animate = verdadeiro)
  stop_phrase_arrow()
  current_view ← "phrase"
  app.innerHTML ← seção "#login-phrase-screen" (mx-auto max-w-6xl) com
     <div id="login-phrase-stats">
       <svg id="login-phrase-arrow" ...>  // arrow.svg inline via import ?raw
         <defs><mask id="login-phrase-arrow-mask"> 3 <path data-arrow-draw> </mask></defs>
         <g mask="url(#login-phrase-arrow-mask)"> ...imagem original embutida... </g>
       </svg>
     </div>

  se animate então
    gsap.fromTo("#login-phrase-screen",
      { opacity: 0, y: -24 },
      { opacity: 1, y: 0, duration: 0.45, ease: "power2.out", clearProps: "transform" })
  fim se
  setup_cursor_poster(document.getElementById("login-phrase-screen"))
  setup_phrase_stats()
  window.addEventListener("resize", draw_phrase_arrow)
fim

função stop_phrase_arrow()
  phrase_arrow_animation?.kill(); phrase_arrow_animation ← nulo
  phrase_arrow_visible ← falso
  esconde "#login-phrase-arrow" (visibility: hidden)
fim

função draw_phrase_arrow()
  section ← "#login-phrase-screen"; arrow ← "#login-phrase-arrow" (svg arrow.svg inline)
  source ← 3º div filho de "#login-phrase-stats"; stack ← "#login-phrase-poster-stack"
  se algum faltar então stop_phrase_arrow() e retorne fim se
  // Mede bordas dos dois retângulos relativas à seção, calcula ângulo e escala
  // entre cauda/ponta da arte (viewBox 400x400) e fixa a cauda como origem
  // sem a 3ª estatística ou a pilha, stop_phrase_arrow() esconde a seta

  mata a animação anterior e reposiciona com gsap.set (x, y, rotation, scale,
    transformOrigin na cauda, visibility visible)

  se phrase_arrow_visible então
    gsap.set(mask_paths, { drawSVG: "100%" })
    retorne
  fim se
  phrase_arrow_visible ← verdadeiro

  // DrawSVGPlugin (registrado no topo) só anima stroke: desenha os 3 traços
  // brancos da máscara em sequência, revelando a imagem embutida da seta
  // (invert + mix-blend-screen deixam o fundo branco transparente no tema escuro)
  gsap.set(mask_paths, { drawSVG: "0%" })
  phrase_arrow_animation ← gsap.timeline()
  // Deslocamento horizontal da seta para a esquerda (5% da largura da seção)
  para cada path de mask_paths (com sobreposição de 0.08s):
    phrase_arrow_animation.to(path, { drawSVG: "100%", duration: 0.65
      (ou 1.4 no último), ease: "power1.inOut" })
  fim para
fim

função start_phrase_marquee()
  track ← document.getElementById("login-phrase-track")
  se track = nulo então retorne fim se
  gsap.fromTo(track,
    { xPercent: 0 },
    { xPercent: -50, duration: 40, ease: "none", repeat: -1 })
fim

função assíncrona setup_phrase_stats()
  container ← document.getElementById("login-phrase-stats")
  se container = nulo então retorne fim se
  stats ← await phrase_stats_request        // já disparada no loader; falha vira nulo
  se container não conectado ou current_view ≠ "phrase" ou stats = nulo então retorne fim se
  itens ← Titles (totalItems), Completed (statusCounts.Done),
          Finished in {ano} (statsByYear do ano corrente), Average rating (averageRating ★)
          // cada um só entra quando > 0 / com nota
  container.insertAdjacentHTML("beforeend", itens.map(item => valor grande + label uppercase))
  // anima apenas os divs dos números; a seta SVG permanece intacta
  gsap.fromTo(container.querySelectorAll(":scope > div"), { opacity: 0, y: 16 }, {
    opacity: 1, y: 0, duration: 0.6, ao concluir: draw_phrase_arrow
  })
fim
```

## 7. Fim da sequência: `handle_guest_login()`

```portugol
função handle_guest_login()
  se não está logado e não é visitante então
    start_guest_session()        // visitante: somente leitura, sem token
  fim se
  window.location.hash ← "/list"
fim
```

Não existe tela de escolha de acesso. Scroll/toque/teclado na tela de frase
chama `handle_guest_login()` e abre a listagem; se já houver sessão (logado ou
visitante), ela é mantida. O formulário do responsável fica somente em `#/login`
(fora da sequência animada).

## 8. Navegação: `transition_forward(scroll_delta)` e `transition_backward(scroll_delta)`

```portugol
função transition_forward(scroll_delta = 0)
  se transitioning ou is_home_route() = falso então retorne fim se

  se current_view = "loader" então
    se phrase_ready = falso então retorne fim se
    fade_to_view("#login-loader", () => show_interlude_view(()))
  senão se current_view = "interlude" então
    se interlude_reveal ≠ nulo e interlude_reveal.complete = falso então
      advance_interlude_reveal(scroll_delta)     // revela mais; não troca de tela
      retorne
    fim se
    fade_to_view("#login-interlude-screen", () => show_phrase_view())
  senão se current_view = "phrase" então
    se phrase_ready = falso então retorne fim se
    fade_to_view("#login-phrase-screen", handle_guest_login)
  fim se
fim

função transition_backward(scroll_delta = 0)
  se transitioning ou is_home_route() = falso então retorne fim se

  se current_view = "interlude" então
    se interlude_reveal ≠ nulo e interlude_reveal.target > 0 então
      reverse_interlude_reveal(scroll_delta)     // inverte o texto; não troca de tela
    fim se
    retorne                                      // target = 0: permanece no interlúdio
  senão se current_view = "phrase" então
    fade_to_view("#login-phrase-screen", () => show_interlude_view())
  fim se
fim
```

## 9. Gestos e escopo das rotas principais: `is_home_route()`, `on_wheel_intent(event)`, `on_touch_start(event)`, `on_touch_end(event)`, `on_key_intent(event)`, `remove_login_scroll_listeners()`, `on_login_route_change()`, `cleanup_login_scroll_listeners()`

```portugol
função is_home_route()
  route ← window.location.hash sem "#/", dividida por "/" e "?"
  retorne route = "" ou route = "home"
fim

função cleanup_login_scroll_listeners()
  active_login_scroll_cleanup?.()
fim

função on_wheel_intent(event)
  se is_home_route() = falso então cleanup_login_scroll_listeners(); retorne fim se
  se abs(event.deltaY) < 8 então retorne fim se
  se event.deltaY > 0 então transition_forward(event.deltaY)
  senão se event.deltaY < 0 então transition_backward(event.deltaY) fim se
fim

função on_touch_start(event)
  se is_home_route() = falso então cleanup_login_scroll_listeners(); retorne fim se
  touch_start_y ← event.touches[0].clientY ou 0
fim

função on_touch_end(event)
  se is_home_route() = falso então cleanup_login_scroll_listeners(); retorne fim se
  end_y ← event.changedTouches[0].clientY ou touch_start_y
  delta ← touch_start_y - end_y
  se abs(delta) < 30 então retorne fim se
  se delta > 0 então transition_forward()        // sem scroll_delta: reveal_amount usa fallback
  senão se delta < 0 então transition_backward() fim se
fim

função on_key_intent(event)
  se is_home_route() = falso então cleanup_login_scroll_listeners(); retorne fim se
  se event.key em ["ArrowDown", "PageDown", " ", "Enter"] então transition_forward() fim se
  se event.key em ["ArrowUp", "PageUp"] então transition_backward() fim se
fim

função remove_login_scroll_listeners()
  remove listeners "wheel", "touchstart", "touchend", "keydown", "hashchange" e "resize"
  stop_phrase_arrow()
  se active_login_scroll_cleanup = remove_login_scroll_listeners então
    active_login_scroll_cleanup ← nulo
  fim se
fim

função on_login_route_change()
  se is_home_route() = falso então remove_login_scroll_listeners() fim se
fim

// em render_home_page(), antes de registrar os listeners:
cleanup_login_scroll_listeners()
window.addEventListener("wheel", on_wheel_intent)
window.addEventListener("touchstart", on_touch_start)
window.addEventListener("touchend", on_touch_end)
window.addEventListener("keydown", on_key_intent)
window.addEventListener("hashchange", on_login_route_change)
active_login_scroll_cleanup ← remove_login_scroll_listeners
```

Fora de `#/` e `#/home`, os handlers não chamam `transition_forward` nem
`transition_backward`; `hashchange` remove os listeners ao sair das rotas e
`render_home_page()` remove a instância anterior antes de registrar outra.

## 10. Animações secundárias do formulário

### Spinner do submit: trecho de `render_admin_form()`

```portugol
// dentro do listener de submit de "#login-form"
submit_spinner ← document.getElementById("login-submit-spinner")
gsap.to(submit_spinner, {
  rotation: 360, duration: 0.8, ease: "none", repeat: -1, transformOrigin: "50% 50%"
})
// em erro:
gsap.killTweensOf(submit_spinner)
submit_btn.disabled ← falso
submit_btn.textContent ← "Entrar"
```

### Revelação 5 estrelas: `setup_five_star_reveal()`

```portugol
função setup_five_star_reveal()
  reveal ← document.getElementById("login-star-reveal")
  items_container ← document.getElementById("login-star-items")
  items_inner ← document.getElementById("login-star-items-inner")
  se reveal ou items_container ou items_inner = nulo então retorne fim se

  loaded ← falso; loading ← falso
  show_items: items_container remove ["grid-rows-[0fr]", "opacity-0"],
              adiciona ["grid-rows-[1fr]", "opacity-100"]
  hide_items: items_container adiciona ["grid-rows-[0fr]", "opacity-0"],
              remove ["grid-rows-[1fr]", "opacity-100"]
  // "mouseenter"/"focusin" => show_items() + load_items(); "mouseleave"/"focusout" => hide_items()
fim
```

Hoje `setup_five_star_reveal()` sai cedo: `src/views/login.js` não renderiza
`#login-star-reveal`, `#login-star-items` nem `#login-star-items-inner`.

## Resumo do fluxo

```portugol
render_home_page()
  → requests de /stats e /finished-this-year disparam durante o loader
  → render_login_loader()        // spinner gira e some
  → transition_forward()         // automático ao fim do fade
  → show_interlude_view()        // entrada + start_phrase_marquee + setup_interlude_reveal (sem dica)
  → advance/reverse_interlude_reveal(scroll_delta)
  → show_phrase_view()           // entrada + setup_cursor_poster + setup_phrase_stats
  → handle_guest_login()         // sem sessão vira visitante; mantém sessão → #/list
```

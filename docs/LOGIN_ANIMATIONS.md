# Animações da tela de login

Fonte: `src/pages/login.js`. Os nomes de funções e variáveis abaixo são os mesmos do código.

## Estado compartilhado

```portugol
current_view = "loader"        // "loader" | "interlude" | "phrase" | "choice"
phrase_ready = falso
transitioning = falso
touch_start_y = 0
interlude_reveal = nulo        // { timeline, target, complete }
active_login_scroll_cleanup = nulo // função de remoção dos listeners globais do login
```

## 1. Loader: `render_login_loader()` e trecho final de `render_login_page()`

```portugol
função render_login_loader()
  retorna seção "#login-loader" contendo apenas "#login-loader-spinner"
fim

app.innerHTML ← render_login_loader()
spinner ← document.getElementById("login-loader-spinner")

gsap.to(spinner, { rotation: 360, duration: 1, ease: "none", repeat: -1 })
gsap.to(spinner, {
  opacity: 0, duration: 0.35, delay: 1.4, ease: "power2.in",
  ao concluir:
    gsap.killTweensOf(spinner)
    spinner.remove()
    phrase_ready ← verdadeiro
    current_view ← "loader"
    transition_to_choice()        // desce sozinho para o interlúdio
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
  current_view ← "interlude"
  interlude_lines ← ["I love to code.", "I love movies.", "So mixed both"]
  interlude_text ← interlude_lines.map(line =>
     line.split(" ").map(word =>
        "<span data-reveal-word class=\"inline-block\">" + word + "</span>"
     ).join(" ")
  ).join("<br />")

  app.innerHTML ← seção "#login-interlude-screen" com
     "#login-interlude-text" (interlude_text) e
     "#login-interlude-mouse-hint" ("Move the mouse and see what happens.")

  se animate então
    gsap.fromTo("#login-interlude-screen",
      { opacity: 0, y: -24 },
      { opacity: 1, y: 0, duration: 0.45, ease: "power2.out", clearProps: "transform" })
  fim se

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
  hint ← document.getElementById("login-interlude-mouse-hint")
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
    hint ← "Swipe up to continue."
    interlude_reveal.target ← 1
    gsap.to(timeline, { progress: 1, duration: timeline.totalDuration(),
      ao concluir: interlude_reveal.complete ← verdadeiro })
  fim se

  gsap.fromTo(hint,
    { opacity: 0, y: 12 },
    { opacity: 1, y: 0, duration: 0.6, delay: 0.35, ease: "power2.out" })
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

  response ← entertainment_api.finished_this_year({ year: ano_atual, pageSize: 10 })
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

## 6. Frase: `show_phrase_view(animate)`, `start_phrase_marquee()` e `setup_phrase_stats()`

```portugol
função show_phrase_view(animate = verdadeiro)
  current_view ← "phrase"
  phrases_html ← RANDOM_PHRASES.map(item =>
      escape_html(item.quote) + " — <span>" + escape_html(item.movie) + "</span>"
    ).join("<span>•</span>")

  app.innerHTML ← seção "#login-phrase-screen" com "#login-phrase-track" em bottom-6:
     <p id="login-loader-phrase">phrases_html</p>
     <p aria-hidden="true">phrases_html</p>      // cópia para loop sem corte

  se animate então
    gsap.fromTo("#login-phrase-screen",
      { opacity: 0, y: -24 },
      { opacity: 1, y: 0, duration: 0.45, ease: "power2.out", clearProps: "transform" })
  fim se
  start_phrase_marquee()
  setup_cursor_poster(document.getElementById("login-phrase-screen"))
  setup_phrase_stats()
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
  tente: se phrase_stats = nulo então phrase_stats ← entertainment_api.stats()
  se falhar então retorne fim se              // rede: tela fica só com o marquee
  se container não conectado ou current_view ≠ "phrase" então retorne fim se
  itens ← Titles (totalItems), Completed (statusCounts.Done),
          Finished in {ano} (statsByYear do ano corrente), Average rating (averageRating ★)
          // cada um só entra quando > 0 / com nota; cache em phrase_stats na página
  container.innerHTML ← itens.map(item => valor grande + label uppercase)
  gsap.fromTo(container, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.6 })
fim
```

## 7. Escolha: `show_choice_view()`

```portugol
função show_choice_view()
  current_view ← "choice"
  render_choice()
  gsap.fromTo(".login__page--container",
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0, duration: 0.45, ease: "power2.out" })
fim
```

## 8. Navegação: `transition_to_choice(scroll_delta)` e `transition_to_phrase(scroll_delta)`

```portugol
função transition_to_choice(scroll_delta = 0)
  se transitioning ou is_login_route() = falso então retorne fim se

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
    fade_to_view("#login-phrase-screen", show_choice_view)
  fim se
fim

função transition_to_phrase(scroll_delta = 0)
  se transitioning ou is_login_route() = falso então retorne fim se

  se current_view = "interlude" então
    se interlude_reveal ≠ nulo e interlude_reveal.target > 0 então
      reverse_interlude_reveal(scroll_delta)     // inverte o texto; não troca de tela
    fim se
    retorne                                      // target = 0: permanece no interlúdio
  senão se current_view = "choice" então
    se existe "#login-form" então retorne fim se
    fade_to_view(".login__page--container", () => show_phrase_view())
  senão se current_view = "phrase" então
    fade_to_view("#login-phrase-screen", () => show_interlude_view())
  fim se
fim
```

## 9. Gestos e escopo de rota: `is_login_route()`, `on_wheel_intent(event)`, `on_touch_start(event)`, `on_touch_end(event)`, `on_key_intent(event)`, `remove_login_scroll_listeners()`, `on_login_route_change()`, `cleanup_login_scroll_listeners()`

```portugol
função is_login_route()
  route ← window.location.hash sem "#/", dividida por "/" e "?"
  retorne route = "login"
fim

função cleanup_login_scroll_listeners()
  active_login_scroll_cleanup?.()
fim

função on_wheel_intent(event)
  se is_login_route() = falso então cleanup_login_scroll_listeners(); retorne fim se
  se abs(event.deltaY) < 8 então retorne fim se
  se event.deltaY > 0 então transition_to_choice(event.deltaY)
  senão se event.deltaY < 0 então transition_to_phrase(event.deltaY) fim se
fim

função on_touch_start(event)
  se is_login_route() = falso então cleanup_login_scroll_listeners(); retorne fim se
  touch_start_y ← event.touches[0].clientY ou 0
fim

função on_touch_end(event)
  se is_login_route() = falso então cleanup_login_scroll_listeners(); retorne fim se
  end_y ← event.changedTouches[0].clientY ou touch_start_y
  delta ← touch_start_y - end_y
  se abs(delta) < 30 então retorne fim se
  se delta > 0 então transition_to_choice()        // sem scroll_delta: reveal_amount usa fallback
  senão se delta < 0 então transition_to_phrase() fim se
fim

função on_key_intent(event)
  se is_login_route() = falso então cleanup_login_scroll_listeners(); retorne fim se
  se event.key em ["ArrowDown", "PageDown", " ", "Enter"] então transition_to_choice() fim se
  se event.key em ["ArrowUp", "PageUp"] então transition_to_phrase() fim se
fim

função remove_login_scroll_listeners()
  remove listeners "wheel", "touchstart", "touchend", "keydown" e "hashchange"
  se active_login_scroll_cleanup = remove_login_scroll_listeners então
    active_login_scroll_cleanup ← nulo
  fim se
fim

função on_login_route_change()
  se is_login_route() = falso então remove_login_scroll_listeners() fim se
fim

// em render_login_page(), antes de registrar os listeners:
cleanup_login_scroll_listeners()
window.addEventListener("wheel", on_wheel_intent)
window.addEventListener("touchstart", on_touch_start)
window.addEventListener("touchend", on_touch_end)
window.addEventListener("keydown", on_key_intent)
window.addEventListener("hashchange", on_login_route_change)
active_login_scroll_cleanup ← remove_login_scroll_listeners
```

Fora de `#/login`, os handlers não chamam `transition_to_choice` nem
`transition_to_phrase`; `hashchange` remove os listeners ao sair da rota e
`render_login_page()` remove a instância anterior antes de registrar outra.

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
render_login_page()
  → render_login_loader()        // spinner gira e some
  → transition_to_choice()       // automático ao fim do fade
  → show_interlude_view()        // entrada + setup_interlude_reveal
  → advance/reverse_interlude_reveal(scroll_delta)
  → show_phrase_view()           // entrada + start_phrase_marquee + setup_cursor_poster + setup_phrase_stats
  → show_choice_view()           // .login__page--container sobe com fade
```

# UX Flows

Jornadas reais do usuário, passo a passo, conforme o código implementado hoje. É a referência do que a tela deve fazer em cada estado (carregando, vazio, erro, permissão).

Rotas: `src/router.js` (hash router, `route_map`). Regras visuais: `DESIGN_SYSTEM.md`.

---

## Fluxo 0 — Boot e guard

1. `index.html` carrega `/src/main.js` → `DOMContentLoaded` → `Alpine.start()`, `init_toggle_sidebar()`, `init_router()`.
2. `init_router()` roda `await validate_session()`: se existe `session.token`, chama `GET /api/auth/me`; falhou → `persist_session()` (limpa tudo) e segue para o guard.
3. Guard do router: sem sessão (`!is_authorized()`) e rota ≠ `#/login` → `window.location.hash = "/login"`; logado em `#/login` → `#/list`.
4. `handle_hash_change()` renderiza a rota → `setup_sidebar_search()` liga a busca da sidebar.

Rota desconhecida:

- **Não existe tela 404**: fallback silencioso para a listagem (`router.js` cai no `route: "list"`). Se a rota existe mas falta render function → `console.error` e a tela fica como estava.

---

## Fluxo 1 — Login (email + código)

Rota: `#/login`.

1. Já logado → a própria tela mostra "Você já está logado" + botões "Ver Lista"/"Sair".
2. Tela inicial: loader só com o spinner; ao terminar a animação, desce sozinho para o interlúdio.
3. Interlúdio (`#login-interlude-screen`): o texto aparece palavra por palavra conforme o scroll para baixo (GSAP) e some na ordem inversa conforme o scroll para cima; só com o texto inteiro visível o próximo scroll para baixo desce para a tela de frase. Busca `GET /api/entertainment/finished-this-year?year=<ano>&pageSize=10` e deixa um rastro de pôsteres **oficiais** aleatórios seguindo o cursor (desktop), com a dica "Move the mouse and see what happens.". O pseudocódigo completo está em `docs/LOGIN_ANIMATIONS.md`.
4. Tela de frase (`#login-phrase-screen`): faixa no canto inferior com todas as frases de `RANDOM_PHRASES` correndo da direita para a esquerda em loop (GSAP); scroll/toque/setas descem para a escolha.
5. Escolha de acesso (`.login__page`): **Visitante** ou **Responsável** (formulário).
6. Preenche **Email** e **Código de acesso** (`required`, `autoComplete` correto).
7. Submit vazio → "Preencha email e código para entrar."
8. `auth_api.login(email, codigo)` → `POST /api/auth/login` → `{ token, user }` → `start_session()` grava `SESSION_TOKEN` + `SESSION_USER` → `#/list`.
9. Erro → mensagem do backend na caixa `role="alert"` (ex.: **"O código não confere."** — rotas `/api/auth/*` ficam fora do redirete automático de 401).

Os gestos de scroll/toque/teclado dessas animações só atuam em `#/login`; ao sair da rota, os listeners globais são removidos e não são chamados nas outras páginas.

Sucesso: entra na Lista com sidebar completa (+ Adicionar visível).

---

## Fluxo 2 — Modo visitante (guest)

1. Em `#/login`, botão **Visitante** → `start_guest_session()` → grava `IS_GUEST="true"` **sem token** → `#/list`.
2. Leitura normal (listagem, busca, filtro, detalhe, Kanban, watch-next).
3. Escrita some da UI: sidebar sem "+ Add"; `#/create`/`#/edit` mostram "Restricted Access" + "As a guest, you can only view items."; detalhe: "Guest: view-only" (sem Edit/Delete).
4. Tentativa por URL/direto: o wrapper de auth lança **"Você precisa entrar na sua conta para fazer isso."** antes do fetch; se chegar no backend sem token → `401` → limpa sessão e manda para `#/login`.

---

## Fluxo 3 — Logout

`handle_logout()` (botão "Sair" da sidebar ou tela "já logado") → `logout()` limpa token/user/guest → `#/list` (agora como sem sessão → guard leva ao login na navegação seguinte).

---

## Fluxo 4 — Listagem (`#/list`)

1. `Promise.all([fetch_items({search, pageSize: 24}), options_api.get()])` → falha: "Erro ao carregar listagem: …".
2. Loading global "Carregando..." escondido ao render; shell da lista montado com os **filtros de status** injetados antes do `#list-container` (`String.replace` — explicado em `docs/filtros.md`).
3. Grid de cards: capa, nome, status (cor), avaliação, episódios, data de início.
4. **Busca** (debounce 300ms): digitar muda a hash para `#/list/search=<termo>` → refetch **server-side**; `#clear-search` volta para `#/list`.
5. **Filtro de status**: cliques delegados em `[data-status]` → re-render só do `#list-container`; `""` = "Todos" (sem filtro). É **client-side** (sobre o que já carregou) e sobrevive a paginação e busca.
6. **"Carregar mais"**: paginação por cursor (`nextCursor`) com append em `state.items`; botão vira "Carregando..."; falha: "Erro ao carregar mais: …".

Vazio: "Nenhum entretenimento encontrado."

---

## Fluxo 5 — Detalhe (`#/detail/:id`)

1. `GET /api/entertainment/:id` → `render_detail_content(item, logged_in, guest)`; erro → "Erro: …" na área de loading.
2. Mostra capa grande no topo (se houver; some se a URL falhar), **Progresso** (fórmula do Notion, ex.: "▰▰▰ 42%") logo após os episódios, **Plot** (sinopse) no fim do card, e todos os campos, estudios e gêneros/tags. Cada bloco só renderiza se o campo existir (o mapper apaga vazios).
3. Botões **Edit** (`#/edit/:id`) e **Delete** aparecem só para `logged_in && !guest`; guest vê "Guest: view-only"; sem sessão, "Sign in to edit or delete".
4. **Deletar** → `confirm("Tem certeza?")` → `DELETE /:id` (soft delete no backend) → `#/list`.

---

## Fluxo 6 — Criar (`#/create`) e Editar (`#/edit/:id`)

1. Guard: guest → "Restricted Access"; sem sessão → "Access Denied" + botão "Sign In".
2. `Promise.all([options_api.get(), (edição) entertainment_api.get(id)])`.
3. Form montado com **Alpine.js** (`x-data` com `status`, `type`, `episodesSeen`, `episodes`):
   - Criação nasce com Status `Plan to watch` (default defensivo: só se a opção existir em `options.Status`); edição mantém o valor existente e o placeholder "Selecione..." permanece.
   - Criação nasce com `episodesSeen = 0` e `episodes = 1` → a fórmula `Progress` do Notion devolve **progresso 0** no item novo.
   - Tipo `Filme` (`x-show`) **esconde** Episódios Assistidos e Total de Episódios; `x-init`/`$watch('type')` força só o **Total** em `1` — na criação, Assistidos permanece `0` (no início e ao trocar o tipo); na edição o valor existente é preservado (inclusive `0`) — e os valores seguem no `FormData` mesmo escondidos; nos demais tipos os campos nascem em `0`/`1`.
   - Status `Done` (`x-show`) **mostra** Nota + Obs (textarea "Justifique a nota...").
   - Status `Watching` e `Done` (`x-show`) **mostram** Episódios Assistidos (continua escondido para tipo `Filme`; valores são preservados ao esconder — `x-show` não remove do `FormData`).
   - Start Date e End Date ficam **sempre visíveis** (sem `x-show`), em qualquer status.
4. Autocomplete múltiplo para **Estúdios/Streaming** e **Gêneros/Tags** (dropdown filtra, "+ Adicionar" cria valor novo; tags em `<input type="hidden">` no FormData).
5. Preview dos pôsteres por URL (`handle_cover_preview` / `handle_official_poster_preview`; URL inválida → "URL inválida" + fallback); na edição os campos iniciam preenchidos com `myPoster` e `oficialPoster`.
6. Gerador de pôster embutido (`components/poster_maker.js`): botão "🎬 Generate poster" ao lado do campo Nome revela a ferramenta no bottom do form, pré-preenche busca/título com o valor do Nome e rola até ela (`scrollIntoView`); busca OMDB → preview → download PNG ou upload Cloudinary que **auto-preenche a URL da Capa**; a seleção na busca OMDB também **auto-preenche o campo Plot** com a sinopse e o select de **Nationality** com o primeiro `Country` da resposta (`plot=full`; callback `on_details` → `utils/country.js`: mapeia para a opção existente do Notion, ex.: `United States` → `🇺🇸 USA`; sem correspondência cria um `<option>` novo — o Notion cria a opção ao salvar). O preview (`.poster`) começa oculto e só aparece no clique em Preview (Upload/Download revelam antes de capturar); upload com sucesso rola a página ao topo. Em cadastro novo, o `Poster` da resposta OMDB auto-preenche o Official Poster, enviado junto do pôster gerado.
7. Submit monta `{ name, status, type, rating, obs, date: {start, end}, nacionalidade, episodesSeen, episodes, plot, myPoster: [myPoster, oficialPoster], studios[], tags[] }` → `create` (POST) ou `update` (PATCH) → `#/list`. Valor vazio não é enviado (não limpa campo existente no Notion).
8. Erro → `alert("Erro: " + error.message)` (mensagem pt-BR do backend).

Estados: campos de data podem virar `null` (pré-processador do backend converte `''` → `null`); episódios chegam como string e o Zod converte em inteiro.

---

## Fluxo 7 — Kanban (`#/status`)

1. `Promise.all([fetch_all (/all), options_api.get()])` — **sem try/catch na page**: falha derruba a promise e o loading fica preso em "Carregando..." (pendência conhecida).
2. Colunas = todas as opções de `Status` (mesmo vazias: "0" e "-"), agrupadas por `status`; cor da coluna vem das classes de status.
3. **Filtro de tipo** no shell (client-side) + busca local da sidebar (adapter `register_search_adapter("status", …)` combinando tipo + nome).
4. Clique no card → detalhe.

**Sem drag-and-drop**: status muda só pelo formulário de edição (o README promete "cards arrastáveis" — divergência registrada no PRD §12).

---

## Fluxo 7b — Kanban por Studios/Streaming (`#/studios`)

1. `Promise.all([/all, /options])` com try/catch: falha mostra `Erro ao carregar: …` no loading.
2. Filtro **Todos/Streaming** no topo do quadro, com **Streaming** como padrão ao abrir a página. Em Todos, colunas = estúdios presentes nos itens, na ordem do catálogo `Studios/Streaming`; valores fora do catálogo entram no fim e item sem estúdio cai na coluna `-`.
3. Em Streaming, só aparecem as plataformas da lista fixa (`STREAMING_PLATFORMS` em `constants.js`), na ordem de popularidade dela, e só itens que tenham ao menos uma delas; os estúdios do item são recortados para a lista (Netflix + MAPPA aparece só em Netflix). Item sem plataforma some.
4. Item com vários estúdios aparece em todas as colunas dele; na busca, as colunas do modo ativo ficam estáveis e só os cards são filtrados.
4. Busca local da sidebar (adapter `register_search_adapter("studios", …)`) filtra por nome mantendo o filtro ativo.
5. Clique no card → detalhe. Sem escrita nesta tela.

---

## Fluxo 8 — Assistir Depois (`#/watchNext`) + sorteio

1. `GET /api/entertainment/all` → filtra localmente `status = Plan to watch` e renderiza todos, sem paginação/`"Carregar mais"`.
2. Busca da sidebar filtra localmente pelo nome; termo inicial pode vir de `#/watchNext/search=<termo>`.
3. **"Decida por mim! 🎲"** → sorteia um item de `state.items` (visíveis após status/busca) → modal `#random-modal` → clique no item → `#/detail/:id`; `×` fecha.
4. Erro: "Falha ao carregar itens. Tente novamente."

---

## Fluxo 9 — Itens sem capa (`#/noCover`)

1. `list_all()` → view filtra pôster ausente → grid.
2. Loading: "Carregando itens sem capa..."; erro: "Erro ao carregar itens."
3. Sem link na sidebar (rota só acessível por URL — pendência de navegação no PRD).

---

## Fluxo 10 — Ghibli (`#/ghibli`)

1. `list({studios: "Ghibli", pageSize: 100})` + options em paralelo → Kanban em `#ghibli-container` (colunas por Status, rating escondido).
2. Busca da sidebar filtra localmente por nome; erro: "Erro: …".

---

## Fluxo 11 — Criador de Pôster (`#/poster`)

1. Resolve `VITE_OMDB_API_KEY`, `VITE_CLOUDINARY_CLOUD_NAME`, `VITE_CLOUDINARY_UPLOAD_PRESET` — ausentes → toasts claros ("Chave OMDB não configurada (.env)", "Cloudinary não configurado (.env)").
2. Busca OMDB (debounce 300ms, filtro tipo movie/series/episode/all, requests paralelos) → seleção preenche o form.
3. **Pré-visualizar** → **Baixar** (html2canvas CDN, `scale: 2`, fundo `#D9D9D9`) → **Enviar** (Cloudinary, preset unsigned) → **Copiar** URL ("Copiado!").
4. Busca e upload exigem login: "Faça login para usar a busca de filmes." / "Faça login para fazer o upload do pôster."

---

## Checklist de estados por fluxo

| Fluxo | Loading | Vazio | Erro | Permissão | Sucesso |
|---|---|---|---|---|---|
| Boot | — | — | — | redirect `#/login` | rota atual |
| Login | botão desabilitado | — | caixa `role="alert"` | "Você já está logado" | `#/list` |
| Guest | — | — | — | "Restricted Access"/"Access Denied" | leitura liberada |
| Lista | "Carregando..." | "Nenhum entretenimento encontrado." | "Erro ao carregar listagem/mais: …" | — | grid |
| Detalhe | "Carregando..." | — | "Erro: …" | "Guest: view-only" | dados |
| Form | "Carregando..." | — | `alert("Erro: …")` | "Restricted Access"/"Access Denied" | `#/list` |
| Kanban | "Carregando..." (pode ficar **preso** em erro) | coluna "-" | não capturado | — | quadro |
| Ghibli | "Carregando..." | coluna "-" | "Erro: …" | — | quadro |
| Watch Next | "Carregando..." | — | "Falha ao carregar itens. Tente novamente." | — | lista/modal |
| noCover | "Carregando itens sem capa..." | grid vazio | "Erro ao carregar itens." | — | grid |
| Poster | debounce/busca | "Nenhum resultado encontrado" | toasts | "Faça login…" | download/upload/copy |

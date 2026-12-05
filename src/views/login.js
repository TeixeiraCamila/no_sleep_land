// View de login: escolha inicial (visitante ou responsável) antes do formulário
export function render_login(logged_in, mode = "choice") {
  if (logged_in) {
    return `
      <div class="min-h-screen flex flex-col items-center justify-center p-8">
        <h1 class="text-2xl font-bold mb-4">Você já está logado</h1>
        <div class="flex gap-4">
          <button onclick="window.location.hash = '/list'" class="cursor-pointer px-6 py-3 border border-[#F5F2ED] hover:bg-[#F5F2ED] hover:text-black transition-all">Ver Lista</button>
          <button id="login-logout" class="cursor-pointer px-6 py-3 border border-[#F5F2ED] hover:bg-[#F5F2ED] hover:text-black transition-all">Sair</button>
        </div>
      </div>
    `;
  }

  if (mode === "choice") {
    return `
      <div class="login__page min-h-screen flex items-center p-8 justify-center">
        <div class="login__page--container w-full max-w-md p-8 border border-zinc-700">
          <p class="text-sm text-zinc-400 mb-6 text-center">Como você quer acessar?</p>
          <div class="flex flex-col gap-3">
            <button id="login-guest" type="button" class="cursor-pointer w-full py-3 border border-[#F5F2ED] hover:bg-[#F5F2ED] hover:text-black transition-all">Visitante</button>
            <button id="login-admin" type="button" class="cursor-pointer w-full py-3 border border-zinc-700 text-zinc-300 hover:border-[#F5F2ED] hover:text-[#F5F2ED] transition-all">Responsável</button>
          </div>
        </div>
      </div>
    `;
  }

  const login_phrases = [
    "Alguns títulos merecem voltar para a tela.",
    "O próximo favorito pode já estar na sua lista.",
    "Histórias boas ficam esperando o horário certo.",
    "Nem toda maratona começa com pressa.",
  ];
  const phrase = login_phrases[Math.floor(Math.random() * login_phrases.length)];

  return `
    <div class="login__page min-h-screen flex items-center p-8 justify-center">
      <div class="login__page--container w-full max-w-md p-8 border border-zinc-700">
        <button id="login-back" type="button" class="mb-4 text-sm text-zinc-400 hover:text-[#F5F2ED] cursor-pointer transition-all">← Voltar</button>
        <h1 class="text-2xl font-bold mb-6 text-center">Login do responsável</h1>

        

        <form id="login-form" class="space-y-4">
          <div>
            <label for="login-email" class="block mb-2 text-sm text-zinc-400">Email</label>
            <input id="login-email" type="email" name="email" autocomplete="email" required
              class="w-full p-3 bg-black border border-zinc-700 text-[#F5F2ED] focus:border-[#F5F2ED] focus:outline-none" />
          </div>
          <div>
            <label for="login-codigo" class="block mb-2 text-sm text-zinc-400">Código de acesso</label>
            <input id="login-codigo" type="password" name="codigo" autocomplete="current-password" required
              class="w-full p-3 bg-black border border-zinc-700 text-[#F5F2ED] focus:border-[#F5F2ED] focus:outline-none" />
          </div>
          <p id="login-error" role="alert" aria-live="polite" class="hidden text-sm text-red-400"></p>
          <button id="login-submit" type="submit" class="cursor-pointer w-full py-3 border border-[#F5F2ED] hover:bg-[#F5F2ED] hover:text-black transition-all disabled:opacity-50 disabled:cursor-not-allowed">Entrar</button>
        </form>
      </div>
    </div>
  `;
}

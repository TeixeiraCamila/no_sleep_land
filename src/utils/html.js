// Utilitários HTML: sanitização XSS e renderização de elementos reutilizáveis
// escape_html previne injeção XSS convertendo caracteres especiais para entidades HTML
export function escape_html(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// Resolve a URL do pôster: "my" usa o pôster do usuário, "official" o oficial
export function poster_url(item, kind = "my") {
  if (!item) return "";
  const my_poster = item.myPoster || item.coverUrls?.[0] || "";
  const official_poster = item.oficialPoster || item.coverUrls?.[1] || "";
  return kind === "official" ? official_poster || my_poster : my_poster || official_poster;
}

// Bloco HTML de capa (usado em list, noCover, status)
export function render_cover_image(url) {
  if (!url) return "";
  return `<div class="list_item__cover w-fit my-0 max-h-50">
    <img src="${escape_html(url)}" alt="Capa" class="w-full h-50 object-contain" onerror="this.style.display='none'" />
  </div>`;
}
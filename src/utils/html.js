// Utilitários HTML: sanitização XSS e renderização de elementos reutilizáveis
// escape_html previne injeção XSS convertendo caracteres especiais para entidades HTML
export function escape_html(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// Lista ordenada de URLs do pôster (sem duplicatas): a primária vem primeiro
// ("my" = pôster do usuário; "official" = oficial), o resto entra como fallback
export function poster_urls(item, kind = "my") {
  if (!item) return [];
  if (typeof item === "string") return item ? [item] : [];
  const my_poster = item.myPoster || item.coverUrls?.[0] || "";
  const official_poster = item.oficialPoster || item.coverUrls?.[1] || "";
  const ordered = kind === "official" ? [official_poster, my_poster] : [my_poster, official_poster];
  const extras = Array.isArray(item.coverUrls) ? item.coverUrls.slice(2) : [];
  return [...new Set([...ordered, ...extras].filter(Boolean))];
}

// Resolve a URL do pôster: "my" usa o pôster do usuário, "official" o oficial
export function poster_url(item, kind = "my") {
  return poster_urls(item, kind)[0] || "";
}

// Fallback em cadeia do <img>: troca para a próxima URL ou esconde se acabar
export function poster_image_fallback(img) {
  let urls = [];
  try {
    urls = JSON.parse(img.dataset.fallbackUrls || "[]");
  } catch {
    urls = [];
  }
  const next_url = urls.shift();
  if (!next_url) {
    img.onerror = null;
    img.style.display = "none";
    return;
  }
  img.dataset.fallbackUrls = JSON.stringify(urls);
  img.src = next_url;
}

if (typeof window !== "undefined") window.poster_image_fallback = poster_image_fallback;

// <img> do pôster com fallback em cadeia e lazy por padrão (cards em grid);
// detalhe/modal passam loading "eager" por estarem acima da dobra
export function render_poster_image(item, { alt, class_name = "w-full h-50 object-contain", loading = "lazy", kind = "my" } = {}) {
  const urls = poster_urls(item, kind);
  if (!urls.length) return "";
  const fallback_urls = urls.slice(1);
  const fallback_attr = fallback_urls.length
    ? ` data-fallback-urls="${escape_html(JSON.stringify(fallback_urls)).replace(/"/g, "&quot;")}"`
    : "";
  const alt_text = alt || (item && typeof item === "object" && item.name ? `Capa de ${item.name}` : "Capa");
  return `<img src="${escape_html(urls[0])}" alt="${escape_html(alt_text)}" class="${escape_html(class_name)}" loading="${loading}" decoding="async"${fallback_attr} onerror="poster_image_fallback(this)" />`;
}

// Bloco HTML de capa com wrapper: primário é o myPoster (usado em list, noCover, status)
export function render_cover_image(item, { alt, wrapper_class = "list_item__cover w-fit my-0 max-h-50", img_class = "w-full h-50 object-contain", loading = "lazy", kind = "my" } = {}) {
  const img_html = render_poster_image(item, { alt, class_name: img_class, loading, kind });
  if (!img_html) return "";
  return `<div class="${wrapper_class}">${img_html}</div>`;
}
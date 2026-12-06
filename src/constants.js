// Constantes centralizadas: imagem, debounce, localStorage e plataformas de streaming
// Único lugar para ajustar limites de compressão, delays de busca e nomes de storage
export const MAX_IMAGE_SIZE = 800;
export const IMAGE_QUALITY = 0.7;
export const IMAGE_FORMAT = "image/jpeg";
export const DEBOUNCE_SEARCH = 300;
export const DEBOUNCE_SIDEBAR = 600;
export const AUTOCOMPLETE_BLUR_DELAY = 200;
export const LS_SESSION_TOKEN = "SESSION_TOKEN";
export const LS_SESSION_USER = "SESSION_USER";
export const LS_GUEST = "IS_GUEST";

// Plataformas de streaming do filtro "Streaming" do Kanban de Studios,
// em ordem de popularidade (a ordem define as colunas)
export const STREAMING_PLATFORMS = [
  "Netflix",
  "Prime Video",
  "Prime",
  "Disney+",
  "HBO Max",
  "Apple TV",
  "Globoplay",
  "Paramount+",
  "Crunchyroll",
  "MUBI",
  "Telecine",
  "Universal+",
  "MGM+",
  'Globo Play',
  "Plex",
  'Hulu',
  "Rakuten Viki",
  "Looke",
];

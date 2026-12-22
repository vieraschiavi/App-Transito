// El escudo de MV Tránsito como SVG: la misma fuente para los íconos de Android, de iOS y de la web.

export const NAVY = '#0a1a2f';
export const AMBAR = '#f5b83d';
export const DEGRADE = '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f5b83d"/><stop offset="1" stop-color="#e39a2e"/></linearGradient></defs>';
export const ESCUDO = `<path d="M256 96 120 152v104c0 80 56 140 136 160 80-20 136-80 136-160V152z" fill="${NAVY}"/>
  <path d="M256 176v64M256 272v64" stroke="${AMBAR}" stroke-width="28" stroke-linecap="round"/>`;
export const svg = (contenido) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">${contenido}</svg>`;

/** Pantalla de arranque: fondo azul noche con el ícono redondeado en el centro. */
export const arranque = (ancho, alto, proporcion = 0.3) => {
  const lado = Math.round(Math.min(ancho, alto) * proporcion);
  return `<div style="width:${ancho}px;height:${alto}px;background:${NAVY};display:grid;place-items:center">
    <div style="width:${lado}px;height:${lado}px">${svg(`${DEGRADE}<rect width="512" height="512" rx="112" fill="url(#g)"/>${ESCUDO}`)}</div></div>`;
};

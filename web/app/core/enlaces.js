// Enlaces para llamar, escribir por WhatsApp o mandar un mail. Sin número cargado no hay enlace:
// es preferible un botón apagado que un mensaje enviado a cualquiera.

/** Deja solo dígitos y agrega el código de Uruguay a un celular local (099 123 456 → 59899123456). */
export function numeroWhatsApp(numero) {
  const d = String(numero ?? '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('598')) return d;
  if (d.startsWith('09') && d.length === 9) return `598${d.slice(1)}`;
  if (d.startsWith('9') && d.length === 8) return `598${d}`;
  return d;
}

export function enlaceWhatsApp(numero, texto = '') {
  const n = numeroWhatsApp(numero);
  if (n.length < 10) return '';
  return `https://wa.me/${n}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`;
}

export function enlaceMail(mail, asunto = '', cuerpo = '') {
  const m = String(mail ?? '').trim();
  if (!/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(m)) return '';
  const q = [asunto && `subject=${encodeURIComponent(asunto)}`, cuerpo && `body=${encodeURIComponent(cuerpo)}`].filter(Boolean).join('&');
  return `mailto:${m}${q ? `?${q}` : ''}`;
}

export function enlaceTel(numero) {
  const d = String(numero ?? '').replace(/[^\d+*#]/g, '');
  return d ? `tel:${d}` : '';
}

export function enlaceMapa(lat, lng) {
  if (lat == null || lng == null) return '';
  return `https://maps.google.com/?q=${lat},${lng}`;
}

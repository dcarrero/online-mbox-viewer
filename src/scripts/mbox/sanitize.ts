/**
 * Saneado del HTML de un correo y construcción del documento del iframe.
 * Necesita DOM (DOMPurify): en los tests corre sobre jsdom.
 *
 * El modelo de seguridad tiene tres capas y este módulo es la primera:
 *  1. DOMPurify quita scripts, estilos, formularios y atributos peligrosos, y
 *     aquí se bloquean las imágenes remotas (píxeles de rastreo).
 *  2. El srcdoc lleva su propia CSP (default-src 'none').
 *  3. El iframe va en sandbox sin allow-scripts ni allow-same-origin.
 */
import DOMPurify from "dompurify";
import { decodeRFC2047 } from "./parse";

/**
 * Nombre visible y dirección real, juntos. formatSender() se queda con el
 * display name y tira la dirección, así que un correo de evil@example.com que
 * se llame "PayPal" se veía solo como "PayPal" — justo el dato por el que se
 * abre un archivo de correo viejo. En la lista no cabe; en la cabecera sí.
 */
export function addressHtml(p: any, fallback: string): string {
  const name = decodeRFC2047(String(p?.name || "")).trim();
  const addr = String(p?.address || "").trim();
  if (!name && !addr) return escapeHtml(fallback);
  if (!addr) return escapeHtml(name);
  if (!name) return `<span class="mbox-addr">${escapeHtml(addr)}</span>`;
  return `${escapeHtml(name)} <span class="mbox-addr">&lt;${escapeHtml(addr)}&gt;</span>`;
}


function bytesToDataUrl(content: ArrayBuffer | Uint8Array, mime: string): string {
  const u8 = content instanceof Uint8Array ? content : new Uint8Array(content);
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < u8.length; i += chunk) {
    bin += String.fromCharCode.apply(null, Array.from(u8.subarray(i, i + chunk)));
  }
  return `data:${mime || "application/octet-stream"};base64,${btoa(bin)}`;
}

export function labelHue(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % 360;
}

export function tagPills(labels: string[]): string {
  return labels
    .map((l) => `<span class="mbox-tag" style="--h:${labelHue(l)}">${escapeHtml(l)}</span>`)
    .join("");
}

export const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function isRemote(url: string): boolean {
  return /^(https?:)?\/\//i.test(url) || /^\/\//.test(url);
}

interface BuiltBody {
  srcdoc: string;
  blockedImages: number;
}

/** Sanea el HTML del email y construye el documento del iframe. */
/**
 * cid → data: para las imágenes incrustadas. Se calcula una vez por mensaje y
 * se le pasa a buildHtmlDoc: pulsar "mostrar imágenes" vuelve a sanear (hay
 * que hacerlo) pero antes re-codificaba en base64 todos los adjuntos inline
 * otra vez, que en un boletín con imágenes pesa.
 */
export function buildCidMap(
  attachments: { contentId?: string; mimeType: string; content: ArrayBuffer | Uint8Array }[],
): Map<string, string> {
  const cidMap = new Map<string, string>();
  for (const a of attachments) {
    if (a.contentId) {
      cidMap.set(a.contentId.replace(/^<|>$/g, ""), bytesToDataUrl(a.content, a.mimeType));
    }
  }
  return cidMap;
}

export function buildHtmlDoc(
  html: string,
  cidMap: Map<string, string>,
  showRemote: boolean,
): BuiltBody {
  const root = DOMPurify.sanitize(html, {
    RETURN_DOM: true,
    FORBID_TAGS: ["script", "style", "iframe", "object", "embed", "link", "meta", "base", "form"],
    FORBID_ATTR: ["srcset", "background", "style"],
    ALLOW_DATA_ATTR: false,
  }) as HTMLElement;

  let blocked = 0;
  root.querySelectorAll("img").forEach((img) => {
    const src = img.getAttribute("src") || "";
    if (src.startsWith("cid:")) {
      const url = cidMap.get(src.slice(4).replace(/^<|>$/g, ""));
      if (url) img.setAttribute("src", url);
      else img.removeAttribute("src");
    } else if (isRemote(src)) {
      if (showRemote) {
        img.setAttribute("src", src);
      } else {
        img.setAttribute("data-blocked", src);
        img.removeAttribute("src");
        blocked++;
      }
    }
  });

  // Enlaces: abrir fuera del iframe, sin filtrar referer.
  // area y los <a> de SVG (xlink:href) también navegan.
  root.querySelectorAll("a[href], area[href], a[*|href]").forEach((a) => {
    a.setAttribute("target", "_blank");
    a.setAttribute("rel", "noopener noreferrer nofollow");
  });

  const imgSrc = showRemote ? "data: https:" : "data:";
  const csp =
    `default-src 'none'; img-src ${imgSrc}; style-src 'unsafe-inline'; ` +
    `font-src data:; media-src data:;`;
  const css =
    "html{color-scheme:light}body{margin:0;padding:16px;font:14px/1.55 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1c2024;word-break:break-word}" +
    "img{max-width:100%;height:auto}a{color:#2563eb}table{max-width:100%}";
  const srcdoc =
    `<!doctype html><html><head><meta charset="utf-8">` +
    `<meta http-equiv="Content-Security-Policy" content="${csp}">` +
    // El srcdoc hereda la Referrer-Policy del sitio: sin esto, un enlace que
    // escapara al selector de arriba enviaría Referer: onlinemboxviewer.com.
    `<meta name="referrer" content="no-referrer">` +
    `<base target="_blank"><style>${css}</style></head><body>${root.innerHTML}</body></html>`;
  return { srcdoc, blockedImages: blocked };
}

/**
 * Troceado de un .mbox y lectura de sus cabeceras. Sin DOM ni dependencias:
 * corre en el navegador y en los tests (src/scripts/mbox/parse.test.ts).
 */

/** Textos de relleno cuando falta el remitente o el asunto. */
export interface HeaderFallbacks {
  noSender: string;
  noSubject: string;
}

export interface MsgIndex {
  start: number; // offset del cuerpo RFC822 (tras la línea "From ")
  end: number;
  sender: string;
  subject: string;
  date: string;
  labels: string[]; // X-Gmail-Labels (categorías/carpetas/tags)
}

const ascii = (b: Uint8Array, i: number, s: string) => {
  for (let k = 0; k < s.length; k++) if (b[i + k] !== s.charCodeAt(k)) return false;
  return true;
};

// ───────────────────────── decodificación de cabeceras ─────────────────────────

function b64ToBytes(s: string): Uint8Array {
  const bin = atob(s.replace(/\s+/g, ""));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function decodeWord(charset: string, enc: string, text: string): string {
  try {
    let bytes: Uint8Array;
    if (enc.toUpperCase() === "B") {
      bytes = b64ToBytes(text);
    } else {
      const s = text
        .replace(/_/g, " ")
        .replace(/=([0-9A-Fa-f]{2})/g, (_m, h) => String.fromCharCode(parseInt(h, 16)));
      bytes = Uint8Array.from(s, (c) => c.charCodeAt(0) & 0xff);
    }
    return new TextDecoder(charset.toLowerCase()).decode(bytes);
  } catch {
    return text;
  }
}

/** Decodifica encoded-words RFC 2047 (=?utf-8?B?…?=). */
export function decodeRFC2047(input: string): string {
  if (!input.includes("=?")) return input;
  return input
    .replace(/(\?=)\s+(=\?)/g, "$1$2") // colapsa espacio entre palabras codificadas
    .replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g, (_m, cs, enc, txt) =>
      decodeWord(cs, enc, txt),
    );
}

export function formatSender(raw: string, fallback: string): string {
  const v = decodeRFC2047(raw).trim();
  if (!v) return fallback;
  // Parseo lineal a propósito. La regex /^\s*"?(.*?)"?\s*<([^>]+)>\s*$/ que
  // había aquí backtrackea de forma cuadrática con espacios interiores: una
  // cabecera "From:" de 80.000 espacios tardaba 3,7 s, y corre por cada
  // mensaje del archivo, así que un .mbox hostil congelaba la pestaña.
  if (v.endsWith(">")) {
    const lt = v.lastIndexOf("<");
    if (lt !== -1) {
      const addr = v.slice(lt + 1, -1).trim();
      let name = v.slice(0, lt).trim();
      if (name.length > 1 && name.startsWith('"') && name.endsWith('"')) {
        name = name.slice(1, -1).trim();
      }
      if (name || addr) return name || addr;
    }
  }
  return v;
}

// Estricto: si los bytes no son UTF-8 válido se reintenta como windows-1252,
// que es lo que suelen ser las cabeceras de 8 bits sin codificar de clientes
// viejos. Con el decodificador laxo, "José" salía como "Jos�".
const utf8Strict = new TextDecoder("utf-8", { fatal: true });
const latin = new TextDecoder("windows-1252");
const decodeHeaderBytes = (b: Uint8Array) => {
  try {
    return utf8Strict.decode(b);
  } catch {
    return latin.decode(b);
  }
};

/** Etiquetas a ocultar en el filtro (ruido de estado de Gmail). */
const NOISE_LABELS = new Set(["unread", "opened", "important"]);

export function parseLabels(raw: string): string[] {
  if (!raw) return [];
  return decodeRFC2047(raw)
    .split(",")
    .map((l) => l.trim().replace(/^Category\s+/i, ""))
    .filter((l) => l && !NOISE_LABELS.has(l.toLowerCase()));
}

/** Extrae De/Asunto/Fecha/Etiquetas del bloque de cabeceras (bytes). */
export function parseHeaders(
  bytes: Uint8Array,
  S: HeaderFallbacks,
): { sender: string; subject: string; date: string; labels: string[] } {
  const text = decodeHeaderBytes(bytes).replace(/\r?\n[ \t]+/g, " ");
  const get = (name: string): string => {
    const re = new RegExp(`^${name}:[ \\t]*(.*)$`, "im");
    const m = text.match(re);
    return m ? m[1].trim() : "";
  };
  return {
    sender: formatSender(get("from"), S.noSender),
    subject: decodeRFC2047(get("subject")) || S.noSubject,
    date: get("date"),
    labels: parseLabels(get("x-gmail-labels")),
  };
}

// ───────────────────────── troceado del mbox ─────────────────────────

function endOfHeaders(bytes: Uint8Array, start: number, end: number): number {
  for (let i = start; i < end - 1; i++) {
    if (bytes[i] === 0x0a && bytes[i + 1] === 0x0a) return i; // \n\n
    if (bytes[i] === 0x0a && bytes[i + 1] === 0x0d && bytes[i + 2] === 0x0a) return i; // \n\r\n
  }
  return end;
}

/**
 * ¿El bloque parece un mensaje RFC 822? Un fichero sin ninguna línea "From " se
 * trata como un único .eml; sin esta comprobación, un PDF o un ZIP soltado por
 * error se mostraba como "1 mensaje" de bytes basura en lugar de dar error.
 */
export function looksLikeRfc822(bytes: Uint8Array, start: number, end: number): boolean {
  // Basta con que la primera línea no vacía tenga forma "Nombre-Cabecera:".
  let i = start;
  while (i < end && (bytes[i] === 0x0a || bytes[i] === 0x0d)) i++;
  const limit = Math.min(end, i + 998); // línea máxima de RFC 5322
  let name = 0;
  for (; i < limit; i++) {
    const b = bytes[i];
    if (b === 0x3a /* : */) return name > 0;
    if (b < 0x21 || b > 0x7e) return false; // field-name: US-ASCII imprimible
    name++;
  }
  return false;
}

export function splitMbox(bytes: Uint8Array, S: HeaderFallbacks): MsgIndex[] {
  const n = bytes.length;
  // Offsets de cada línea "From " al inicio de línea.
  const starts: number[] = [];
  if (ascii(bytes, 0, "From ")) starts.push(0);
  for (let i = 0; i < n - 5; i++) {
    if (bytes[i] === 0x0a && ascii(bytes, i + 1, "From ")) starts.push(i + 1);
  }

  const bounds: { from: number; to: number }[] = [];
  if (starts.length === 0) {
    if (!looksLikeRfc822(bytes, 0, n)) return []; // no es un .mbox ni un .eml
    bounds.push({ from: 0, to: n }); // probablemente un único .eml
  } else {
    for (let i = 0; i < starts.length; i++) {
      bounds.push({ from: starts[i], to: i + 1 < starts.length ? starts[i + 1] : n });
    }
  }

  const msgs: MsgIndex[] = [];
  for (const b of bounds) {
    // Salta la línea de sobre "From …" si está presente.
    let bodyStart = b.from;
    if (ascii(bytes, b.from, "From ")) {
      const nl = bytes.indexOf(0x0a, b.from);
      bodyStart = nl === -1 || nl >= b.to ? b.from : nl + 1;
    }
    if (bodyStart >= b.to) continue;
    const hEnd = endOfHeaders(bytes, bodyStart, b.to);
    const { sender, subject, date, labels } = parseHeaders(bytes.subarray(bodyStart, hEnd), S);
    msgs.push({ start: bodyStart, end: b.to, sender, subject, date, labels });
  }
  return msgs;
}

/** Reconstruye un mensaje RFC822 des-escapando ">From " → "From " (mboxrd). */
export function messageBytes(bytes: Uint8Array, m: MsgIndex): Uint8Array {
  const slice = bytes.subarray(m.start, m.end);
  // Comprueba rápido si hay algo que des-escapar.
  let hasEscape = false;
  for (let i = 0; i < slice.length - 1; i++) {
    if ((i === 0 || slice[i - 1] === 0x0a) && slice[i] === 0x3e /* > */) {
      let j = i;
      while (slice[j] === 0x3e) j++;
      if (ascii(slice, j, "From ")) {
        hasEscape = true;
        break;
      }
    }
  }
  if (!hasEscape) return slice;
  const out = new Uint8Array(slice.length);
  let w = 0;
  for (let i = 0; i < slice.length; i++) {
    if ((i === 0 || slice[i - 1] === 0x0a) && slice[i] === 0x3e) {
      let j = i;
      while (slice[j] === 0x3e) j++;
      if (ascii(slice, j, "From ")) {
        i++; // descarta un '>'
      }
    }
    out[w++] = slice[i];
  }
  return out.subarray(0, w);
}

/**
 * Formatos que la gente suelta creyendo que son un mbox: el .zip tal cual
 * llega de Google Takeout y el .pst de Outlook. Por su firma de bytes.
 */
export function sniffFormat(bytes: Uint8Array): "zip" | "pst" | null {
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05)) return "zip";
  if (ascii(bytes, 0, "!BDN")) return "pst";
  return null;
}

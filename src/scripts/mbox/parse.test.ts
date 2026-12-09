import { describe, expect, it } from "vitest";
import {
  decodeRFC2047,
  formatSender,
  looksLikeRfc822,
  messageBytes,
  parseLabels,
  sniffFormat,
  splitMbox,
} from "./parse";

const S = { noSender: "(sin remitente)", noSubject: "(sin asunto)" };
const enc = (s: string) => new TextEncoder().encode(s);
const text = (b: Uint8Array) => new TextDecoder().decode(b);

const msg = (subject: string, body = "Hola", extra = "") =>
  `From a@b.com Mon Jan  1 00:00:00 2024\nFrom: Ana <a@b.com>\nSubject: ${subject}\n` +
  `Date: Mon, 1 Jan 2024 10:00:00 +0000\n${extra}\n${body}\n\n`;

describe("splitMbox", () => {
  it("trocea por las líneas «From » y lee las cabeceras", () => {
    const m = splitMbox(enc(msg("uno") + msg("dos") + msg("tres")), S);
    expect(m.map((x) => x.subject)).toEqual(["uno", "dos", "tres"]);
    expect(m[0].sender).toBe("Ana");
    expect(m[0].date).toBe("Mon, 1 Jan 2024 10:00:00 +0000");
  });

  it("no corta en un «From » que no está a principio de línea", () => {
    const m = splitMbox(enc(msg("uno", "Texto con From dentro de la línea")), S);
    expect(m).toHaveLength(1);
  });

  it("acepta finales de línea CRLF", () => {
    const crlf = (msg("uno") + msg("dos")).replace(/\n/g, "\r\n");
    const m = splitMbox(enc(crlf), S);
    expect(m.map((x) => x.subject)).toEqual(["uno", "dos"]);
  });

  it("trata un fichero sin «From » pero con cabeceras como un único .eml", () => {
    const m = splitMbox(enc("Subject: suelto\nFrom: x@y.z\n\ncuerpo\n"), S);
    expect(m).toHaveLength(1);
    expect(m[0].subject).toBe("suelto");
  });

  it("devuelve [] con un binario (un PDF o un ZIP soltado por error)", () => {
    expect(splitMbox(enc("%PDF-1.7\n\x00\x01binario"), S)).toEqual([]);
    expect(splitMbox(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0, 0, 0]), S)).toEqual([]);
  });

  it("devuelve [] con un fichero vacío", () => {
    expect(splitMbox(new Uint8Array(0), S)).toEqual([]);
  });

  it("rellena asunto y remitente ausentes", () => {
    const m = splitMbox(enc("From x Mon Jan  1 00:00:00 2024\nDate: x\n\ncuerpo\n"), S);
    expect(m[0].subject).toBe(S.noSubject);
    expect(m[0].sender).toBe(S.noSender);
  });

  it("despliega cabeceras plegadas", () => {
    const m = splitMbox(enc(msg("muy\n  largo")), S);
    expect(m[0].subject).toBe("muy largo");
  });

  it("lee cabeceras de 8 bits sin codificar como windows-1252", () => {
    const head = enc("From x Mon Jan  1 00:00:00 2024\nFrom: Jos");
    const tail = enc(" <j@x.es>\nSubject: a\n\ncuerpo\n");
    const bytes = new Uint8Array([...head, 0xe9, ...tail]); // é en latin-1
    expect(splitMbox(bytes, S)[0].sender).toBe("José");
  });

  it("indexa en tiempo lineal una cabecera hostil de 80.000 espacios", () => {
    const hostil = `From x Mon Jan  1 00:00:00 2024\nFrom: "a${" ".repeat(80_000)}b\nSubject: s\n\nc\n`;
    const t0 = performance.now();
    splitMbox(enc(hostil), S);
    // Con la regex cuadrática de antes tardaba 3,7 s.
    expect(performance.now() - t0).toBeLessThan(500);
  });
});

describe("messageBytes", () => {
  it("des-escapa «>From » de mboxrd y deja el resto igual", () => {
    const raw = msg("uno", "linea\n>From escapado\n>>From doble\n> From no");
    const bytes = enc(raw);
    const [m] = splitMbox(bytes, S);
    const out = text(messageBytes(bytes, m));
    expect(out).toContain("\nFrom escapado\n");
    expect(out).toContain("\n>From doble\n");
    expect(out).toContain("\n> From no");
  });

  it("devuelve la misma vista si no hay nada que des-escapar", () => {
    const bytes = enc(msg("uno"));
    const [m] = splitMbox(bytes, S);
    expect(messageBytes(bytes, m).buffer).toBe(bytes.buffer);
  });
});

describe("decodeRFC2047", () => {
  it("decodifica B y Q en varios charsets", () => {
    expect(decodeRFC2047("=?UTF-8?B?bWHDsWFuYQ==?=")).toBe("mañana");
    expect(decodeRFC2047("=?ISO-8859-1?Q?Jos=E9_Mar=EDa?=")).toBe("José María");
    expect(decodeRFC2047("=?shift_jis?B?k/qWe4zq?=")).toBe("日本語");
  });

  it("une palabras codificadas contiguas sin el espacio intermedio", () => {
    expect(decodeRFC2047("=?UTF-8?Q?ma?= =?UTF-8?Q?=C3=B1ana?=")).toBe("mañana");
  });

  it("deja el texto como está si el charset no existe", () => {
    expect(decodeRFC2047("=?x-inventado?Q?hola?=")).toBe("hola");
  });

  it("no toca texto sin codificar", () => {
    expect(decodeRFC2047("Hola = mundo")).toBe("Hola = mundo");
  });
});

describe("formatSender", () => {
  it("prefiere el nombre visible y quita las comillas", () => {
    expect(formatSender('"Ana López" <ana@x.es>', "?")).toBe("Ana López");
  });
  it("usa la dirección si no hay nombre", () => {
    expect(formatSender("<ana@x.es>", "?")).toBe("ana@x.es");
    expect(formatSender("ana@x.es", "?")).toBe("ana@x.es");
  });
  it("usa el relleno si está vacío", () => {
    expect(formatSender("  ", "?")).toBe("?");
  });
});

describe("parseLabels", () => {
  it("quita el ruido de estado de Gmail y el prefijo Category", () => {
    expect(parseLabels("Inbox,Unread,Category Promotions,Important, Trabajo")).toEqual([
      "Inbox",
      "Promotions",
      "Trabajo",
    ]);
  });
});

describe("looksLikeRfc822", () => {
  it("exige una primera línea con forma de cabecera", () => {
    const ok = enc("\n\nSubject: x\n");
    const ko = enc("hola mundo: no\n");
    expect(looksLikeRfc822(ok, 0, ok.length)).toBe(true);
    expect(looksLikeRfc822(ko, 0, ko.length)).toBe(false);
  });
});

describe("sniffFormat", () => {
  it("reconoce un ZIP (Google Takeout) y un PST (Outlook)", () => {
    expect(sniffFormat(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14]))).toBe("zip");
    expect(sniffFormat(new Uint8Array([0x50, 0x4b, 0x05, 0x06]))).toBe("zip"); // zip vacío
    expect(sniffFormat(enc("!BDN\x00\x00"))).toBe("pst");
    expect(sniffFormat(enc("From x"))).toBeNull();
    expect(sniffFormat(new Uint8Array(0))).toBeNull();
  });
});

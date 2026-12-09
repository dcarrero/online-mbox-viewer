// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { addressHtml, buildCidMap, buildHtmlDoc, escapeHtml } from "./sanitize";

/** Documento del iframe ya parseado, para inspeccionarlo como lo vería el navegador. */
const doc = (html: string, showRemote = false, cid = new Map<string, string>()) => {
  const built = buildHtmlDoc(html, cid, showRemote);
  return { ...built, d: new DOMParser().parseFromString(built.srcdoc, "text/html") };
};
const csp = (d: Document) =>
  d.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute("content") ?? "";

describe("buildHtmlDoc: lo que nunca debe llegar al iframe", () => {
  it("quita scripts y manejadores de eventos", () => {
    const { srcdoc } = doc(
      `<script>alert(1)</script><img src="x" onerror="alert(2)"><a href="javascript:alert(3)">x</a>` +
        `<svg><script>alert(4)</script></svg><body onload="alert(5)">`,
    );
    expect(srcdoc).not.toMatch(/alert/);
  });

  it("quita formularios, base, meta, link, iframe, object y embed del correo", () => {
    const { d } = doc(
      `<form action="https://evil"><input name=p></form><base href="https://evil/">` +
        `<meta http-equiv="refresh" content="0;url=https://evil"><link rel=stylesheet href="https://evil/c.css">` +
        `<iframe src="https://evil"></iframe><object data="x"></object><embed src="x">`,
    );
    expect(d.querySelector("form, iframe, object, embed, link")).toBeNull();
    // Solo las meta y la base propias del documento, no las del correo.
    expect(d.querySelector('meta[http-equiv="refresh"]')).toBeNull();
    expect(d.querySelectorAll("base")).toHaveLength(1);
    expect(d.querySelector("base")?.getAttribute("href")).toBeNull();
  });

  it("quita estilos (vía de rastreo por url()) y atributos de imagen alternativos", () => {
    const { d } = doc(
      `<style>body{background:url(https://evil/p.gif)}</style>` +
        `<p style="background:url(https://evil/p.gif)">x</p>` +
        `<img srcset="https://evil/a.gif 1x"><table background="https://evil/t.gif"></table>`,
    );
    expect(d.body.innerHTML).not.toMatch(/evil/);
  });
});

describe("buildHtmlDoc: imágenes", () => {
  it("bloquea las remotas por defecto y las cuenta", () => {
    const { d, blockedImages } = doc(
      `<img src="https://t.example/p.gif"><img src="//t.example/q.gif"><img src="http://t.example/r.gif">`,
    );
    expect(blockedImages).toBe(3);
    expect(d.querySelector("img[src]")).toBeNull();
    expect(csp(d)).toContain("img-src data:;");
  });

  it("las deja pasar con «mostrar imágenes» y la CSP lo permite", () => {
    const { d, blockedImages } = doc(`<img src="https://t.example/p.gif">`, true);
    expect(blockedImages).toBe(0);
    expect(d.querySelector("img")?.getAttribute("src")).toBe("https://t.example/p.gif");
    expect(csp(d)).toContain("img-src data: https:");
  });

  it("sustituye cid: por data: y quita los cid: desconocidos", () => {
    const cid = buildCidMap([
      { contentId: "<logo@x>", mimeType: "image/png", content: new Uint8Array([1, 2, 3]) },
    ]);
    const { d } = doc(`<img id=a src="cid:logo@x"><img id=b src="cid:otro@x">`, false, cid);
    expect(d.getElementById("a")?.getAttribute("src")).toBe("data:image/png;base64,AQID");
    expect(d.getElementById("b")?.hasAttribute("src")).toBe(false);
  });
});

describe("buildHtmlDoc: enlaces y cabecera del documento", () => {
  it("abre los enlaces fuera, sin opener ni referer, también en area", () => {
    const { d } = doc(
      `<a href="https://x.example">a</a><map name=m><area href="https://y.example" shape=rect coords="0,0,1,1"></map>`,
    );
    for (const el of d.querySelectorAll("a[href], area[href]")) {
      expect(el.getAttribute("target")).toBe("_blank");
      expect(el.getAttribute("rel")).toBe("noopener noreferrer nofollow");
    }
    expect(d.querySelectorAll("a[href], area[href]")).toHaveLength(2);
  });

  it("lleva su propia CSP restrictiva y no-referrer", () => {
    const { d } = doc("<p>hola</p>");
    expect(csp(d)).toMatch(/^default-src 'none';/);
    expect(d.querySelector('meta[name="referrer"]')?.getAttribute("content")).toBe("no-referrer");
  });
});

describe("escapeHtml / addressHtml", () => {
  it("escapa lo que puede romper el HTML del documento padre", () => {
    expect(escapeHtml(`<img src=x onerror="a">&`)).toBe("&lt;img src=x onerror=&quot;a&quot;&gt;&amp;");
  });

  it("muestra la dirección real junto al nombre (contra suplantación) y escapa ambos", () => {
    const html = addressHtml({ name: "PayPal <b>", address: "evil@example.com" }, "?");
    expect(html).toContain("PayPal &lt;b&gt;");
    expect(html).toContain("&lt;evil@example.com&gt;");
    expect(addressHtml({}, "(nadie)")).toBe("(nadie)");
  });
});

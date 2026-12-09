/**
 * Visor de mbox 100% en el navegador. Nada se sube a ningún servidor.
 *
 * - Trocea el .mbox por las líneas separadoras "From " (formato mbox).
 * - Lista rápida: parseo ligero de cabeceras (De/Asunto/Fecha) por mensaje.
 * - Lectura: parseo MIME completo y perezoso con postal-mime solo al abrir.
 * - Seguridad: HTML saneado con DOMPurify + render en <iframe sandbox> con CSP
 *   interna; imágenes remotas bloqueadas por defecto; imágenes inline (cid:)
 *   embebidas como data:; adjuntos descargables como Blob.
 */
import PostalMime from "postal-mime";
import { splitMbox, messageBytes, decodeRFC2047, sniffFormat, type MsgIndex } from "./mbox/parse";
import { addressHtml, buildCidMap, buildHtmlDoc, escapeHtml, tagPills } from "./mbox/sanitize";

interface Strings {
  locale: string;
  maxMb: number;
  loading: string;
  reading: string; // {name}
  multiple: string; // {name}
  tooLarge: string; // {mb} y {max} se sustituyen
  empty: string;
  error: string;
  errorZip: string;
  errorPst: string;
  noSubject: string;
  noSender: string;
  messages: string; // {n}
  messagesOne: string; // {n} == 1
  dateUnknown: string;
  showImages: string;
  imagesBlocked: string;
  attachments: string;
  from: string;
  to: string;
  date: string;
  allLabels: string;
  messagesFiltered: string; // {n} y {total}
  backToList: string;
}

// ───────────────────────── controlador ─────────────────────────

class Viewer {
  private S: Strings;
  private bytes: Uint8Array | null = null;
  private msgs: MsgIndex[] = [];
  private el: Record<string, HTMLElement>;
  private objectUrls: string[] = [];
  private showRemote = false;
  private current = -1;
  private activeLabel = "";
  private renderSeq = 0;
  private openSeq = 0;
  // Un Intl.DateTimeFormat por fila costaba 322 ms con 13.000 mensajes; uno
  // cacheado, 6 ms. null si el navegador no conoce el locale.
  private fmtShort: Intl.DateTimeFormat | null = null;
  private fmtLong: Intl.DateTimeFormat | null = null;

  constructor(S: Strings) {
    this.S = S;
    try {
      this.fmtShort = new Intl.DateTimeFormat(S.locale, { dateStyle: "medium" });
      this.fmtLong = new Intl.DateTimeFormat(S.locale, { dateStyle: "long", timeStyle: "short" });
    } catch {
      /* se usan los toString() de Date */
    }
    const id = (x: string) => document.getElementById(x) as HTMLElement;
    this.el = {
      intro: id("mbox-intro"),
      app: id("mbox-app"),
      list: id("mbox-list"),
      count: id("mbox-count"),
      filter: id("mbox-filter"),
      reader: id("mbox-reader"),
      filename: id("mbox-filename"),
      error: id("mbox-error"),
      errorText: id("mbox-error-text"),
      errorCta: id("mbox-error-cta"),
      loadingEl: id("mbox-loading"),
    };

    // Delegación: un listener para toda la lista. Antes se añadía uno por
    // mensaje, 7.557 en un archivo de 24 MB.
    this.el.list.addEventListener("click", (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>(".mbox-item");
      if (btn?.dataset.idx) this.open(Number(btn.dataset.idx), true);
    });

    // Lista con roving tabindex: una sola parada de Tab (el mensaje actual) y
    // flechas para moverse. Antes cada mensaje era una parada, y llegar al
    // lector exigía recorrer la lista entera.
    this.el.list.addEventListener("keydown", (e) => {
      const keys = ["ArrowDown", "ArrowUp", "Home", "End"];
      if (!keys.includes(e.key)) return;
      const from = (e.target as HTMLElement).closest<HTMLElement>(".mbox-item");
      if (!from) return;
      e.preventDefault();
      const visible = (b: Element | null | undefined) =>
        !!b && !(b.parentElement as HTMLElement).hidden;
      let li: Element | null | undefined = from.parentElement;
      let next: HTMLElement | null = null;
      if (e.key === "Home" || e.key === "End") {
        const all = this.el.list.querySelectorAll<HTMLElement>(".mbox-item");
        const arr = e.key === "Home" ? Array.from(all) : Array.from(all).reverse();
        next = arr.find((b) => visible(b)) ?? null;
      } else {
        const step = e.key === "ArrowDown" ? "nextElementSibling" : "previousElementSibling";
        while ((li = li?.[step])) {
          const b = li.querySelector<HTMLElement>(".mbox-item");
          if (visible(b)) {
            next = b;
            break;
          }
        }
      }
      if (!next?.dataset.idx) return;
      next.focus();
      this.open(Number(next.dataset.idx));
    });

    // Se registra una vez, no en cada buildFilter(): abrir un segundo fichero
    // acumulaba listeners sobre el mismo <select>.
    this.el.filter?.addEventListener("change", () => {
      this.activeLabel = (this.el.filter as HTMLSelectElement).value;
      this.applyFilter();
    });
  }

  /** Muestra u oculta el aviso de "leyendo…" (role="status", se anuncia). */
  private setBusy(msg: string | null) {
    this.el.loadingEl.textContent = msg ?? "";
    this.el.loadingEl.hidden = msg === null;
  }

  private showError(msg: string, offerDesktop = false) {
    this.el.errorText.textContent = msg;
    // El mensaje de "demasiado grande" recomienda la app de escritorio; el
    // enlace estaba dos pantallas más abajo.
    this.el.errorCta.hidden = !offerDesktop;
    this.el.error.hidden = false;
    // En móvil el aviso caía bajo el pliegue y detrás del banner de cookies:
    // elegir un fichero demasiado grande no cambiaba nada visible.
    const r = this.el.error.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight * 0.7) {
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      this.el.error.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
    }
  }

  private clearObjectUrls() {
    for (const u of this.objectUrls) URL.revokeObjectURL(u);
    this.objectUrls = [];
  }

  async load(file: Blob, name: string) {
    this.el.error.hidden = true;
    const mb = file.size / (1024 * 1024);
    if (mb > this.S.maxMb) {
      this.showError(
        this.S.tooLarge.replace("{mb}", mb.toFixed(1)).replace("{max}", String(this.S.maxMb)),
        true,
      );
      return;
    }
    // El indexado bloquea el hilo (≈440 ms con 24 MB), así que primero se
    // pinta el aviso: dos rAF garantizan que el frame ha salido a pantalla.
    this.setBusy(this.S.reading.replace("{name}", name));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    try {
      const buf = await file.arrayBuffer();
      this.bytes = new Uint8Array(buf);
      this.msgs = splitMbox(this.bytes, this.S);
    } catch {
      this.showError(this.S.error);
      this.setBusy(null);
      return;
    }
    if (this.msgs.length === 0) {
      // Vacío de verdad y no parseable son errores distintos para quien lo abre.
      // Los dos errores más probables tienen arreglo, y el genérico no lo decía.
      const kind = sniffFormat(this.bytes);
      this.showError(
        this.bytes.length === 0
          ? this.S.empty
          : kind === "zip"
            ? this.S.errorZip
            : kind === "pst"
              ? this.S.errorPst
              : this.S.error,
      );
      this.setBusy(null);
      return;
    }
    this.el.filename.textContent = name;
    this.el.intro.hidden = true;
    this.el.app.hidden = false;
    this.renderList();
    this.open(0);
    this.setBusy(null);
    // El dropzone que tenía el foco acaba de desaparecer con el intro; sin
    // esto el foco cae a <body> y hay que recorrer la página entera de nuevo.
    this.el.list.querySelector<HTMLElement>(".mbox-item")?.focus();
  }

  /** "N mensajes", o "N de M" con un filtro de etiqueta activo. */
  private updateCount(visible?: number) {
    const n = this.msgs.length;
    this.el.count.textContent =
      this.activeLabel && visible !== undefined
        ? this.S.messagesFiltered.replace("{n}", String(visible)).replace("{total}", String(n))
        : (n === 1 ? this.S.messagesOne : this.S.messages).replace("{n}", String(n));
  }

  private renderList() {
    // Estado del fichero anterior: con un filtro de etiqueta puesto, abrir un
    // fichero sin esa etiqueta pintaba una lista vacía y sin selector.
    this.activeLabel = "";
    this.current = -1;
    this.updateCount();
    this.el.list.replaceChildren();
    const seq = ++this.renderSeq;
    // Primero lo que cabe en pantalla; el resto en trozos, cediendo el hilo.
    // De una tacada, 7.557 mensajes tardaban 1,78 s con la UI congelada.
    // Por presupuesto de tiempo y no por número de filas: con lotes fijos de
    // 500, un móvil medio encadenaba tareas de 330 ms durante 6,6 s.
    const append = (start: number) => {
      if (seq !== this.renderSeq) return; // llegó otro fichero por el camino
      const frag = document.createDocumentFragment();
      const t0 = performance.now();
      let i = start;
      const first = start === 0 ? 80 : Infinity;
      while (i < this.msgs.length && i - start < first) {
        frag.appendChild(this.itemFor(i++));
        if ((i & 31) === 0 && performance.now() - t0 > 8) break;
      }
      this.el.list.appendChild(frag);
      if (i < this.msgs.length) requestAnimationFrame(() => append(i));
    };
    append(0);
    this.buildFilter();
  }

  private itemFor(i: number): HTMLLIElement {
    const m = this.msgs[i];
    const li = document.createElement("li");
    li.dataset.idx = String(i);
    // El filtro se aplica al crear: los lotes que aún faltan por pintar deben
    // respetar la etiqueta ya seleccionada.
    if (this.activeLabel && !m.labels.includes(this.activeLabel)) li.hidden = true;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mbox-item";
    btn.dataset.idx = String(i);
    btn.setAttribute("aria-current", this.current === i ? "true" : "false");
    btn.tabIndex = i === Math.max(this.current, 0) ? 0 : -1;
    btn.innerHTML =
      `<span class="mbox-item-sender">${escapeHtml(m.sender)}</span>` +
      `<span class="mbox-item-subject">${escapeHtml(m.subject)}</span>` +
      (m.labels.length ? `<span class="mbox-item-tags">${tagPills(m.labels)}</span>` : "") +
      `<span class="mbox-item-date">${escapeHtml(this.shortDate(m.date))}</span>`;
    li.appendChild(btn);
    return li;
  }

  private applyFilter() {
    const val = this.activeLabel;
    let shown = 0;
    for (const m of this.msgs) if (!val || m.labels.includes(val)) shown++;
    this.el.list.querySelectorAll<HTMLElement>("li[data-idx]").forEach((li) => {
      const idx = Number(li.dataset.idx);
      li.hidden = !!val && !this.msgs[idx].labels.includes(val);
    });
    this.updateCount(shown);
    // La parada de Tab no puede quedarse en un mensaje oculto: la lista
    // dejaría de ser alcanzable con el teclado.
    const items = this.el.list.querySelectorAll<HTMLElement>(".mbox-item");
    const cur = this.el.list.querySelector<HTMLElement>('.mbox-item[aria-current="true"]');
    const curVisible = cur && !(cur.parentElement as HTMLElement).hidden;
    const stop = curVisible
      ? cur
      : Array.from(items).find((b) => !(b.parentElement as HTMLElement).hidden);
    items.forEach((b) => (b.tabIndex = b === stop ? 0 : -1));
  }

  private buildFilter() {
    const sel = this.el.filter as HTMLSelectElement | undefined;
    if (!sel) return;
    const labels = Array.from(new Set(this.msgs.flatMap((m) => m.labels))).sort((a, b) =>
      a.localeCompare(b),
    );
    if (labels.length === 0) {
      (sel.parentElement || sel).hidden = true;
      return;
    }
    (sel.parentElement || sel).hidden = false;
    sel.innerHTML =
      `<option value="">${escapeHtml(this.S.allLabels)}</option>` +
      labels.map((l) => `<option value="${escapeHtml(l)}">${escapeHtml(l)}</option>`).join("");
    this.activeLabel = "";
  }

  private shortDate(raw: string): string {
    if (!raw) return "";
    const d = new Date(raw);
    if (isNaN(d.getTime())) return raw;
    return this.fmtShort ? this.fmtShort.format(d) : d.toDateString();
  }

  private longDate(raw: string): string {
    if (!raw) return this.S.dateUnknown;
    const d = new Date(raw);
    if (isNaN(d.getTime())) return raw;
    return this.fmtLong ? this.fmtLong.format(d) : d.toString();
  }

  private async open(i: number, fromUser = false) {
    if (!this.bytes || i < 0 || i >= this.msgs.length) return;
    this.showRemote = false;
    const seq = ++this.openSeq;
    for (const b of this.el.list.querySelectorAll<HTMLElement>('.mbox-item[tabindex="0"], .mbox-item[aria-current="true"]')) {
      b.setAttribute("aria-current", "false");
      b.tabIndex = -1;
    }
    const btn = this.el.list.querySelector<HTMLElement>(`.mbox-item[data-idx="${i}"]`);
    btn?.setAttribute("aria-current", "true");
    if (btn) btn.tabIndex = 0;
    this.current = i;
    const stacked = window.matchMedia("(max-width: 1023px)").matches;
    this.el.reader.innerHTML = `<p class="mbox-status">${escapeHtml(this.S.loading)}</p>`;
    // Por debajo de lg la lista y el lector se apilan: sin esto, tocar un
    // mensaje en móvil o en iPad vertical no produce ningún cambio visible.
    if (fromUser && stacked) {
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      this.el.reader.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" });
    }
    try {
      const raw = messageBytes(this.bytes, this.msgs[i]);
      const email = await PostalMime.parse(raw);
      // Dos clics seguidos: si el primer correo tarda más en parsearse, no
      // puede pintarse encima del segundo.
      if (seq !== this.openSeq) return;
      this.renderMessage(email, this.msgs[i].labels);
      // Apilados (móvil, iPad vertical) la lista queda fuera de pantalla y el
      // foco con ella: se lleva al asunto para que se anuncie y Tab siga aquí.
      if (fromUser && stacked) this.el.reader.querySelector<HTMLElement>(".mbox-msg-subject")?.focus({ preventScroll: true });
    } catch {
      if (seq !== this.openSeq) return;
      this.el.reader.innerHTML = `<p class="mbox-status">${escapeHtml(this.S.error)}</p>`;
    }
  }

  private renderMessage(email: any, labels: string[] = []) {
    this.clearObjectUrls();
    const S = this.S;
    const fromHtml = addressHtml(email.from, S.noSender);
    const toHtml = (email.to || [])
      .map((t: any) => addressHtml(t, ""))
      .filter(Boolean)
      .join(", ");
    const subject = decodeRFC2047(email.subject || "") || S.noSubject;

    const wrap = document.createElement("div");
    wrap.className = "mbox-message";

    const head = document.createElement("div");
    head.className = "mbox-msg-head";
    head.innerHTML =
      `<button type="button" class="mbox-back">← ${escapeHtml(S.backToList)}</button>` +
      `<h2 class="mbox-msg-subject" tabindex="-1">${escapeHtml(subject)}</h2>` +
      `<dl class="mbox-msg-meta">` +
      `<div><dt>${escapeHtml(S.from)}</dt><dd>${fromHtml}</dd></div>` +
      (toHtml ? `<div><dt>${escapeHtml(S.to)}</dt><dd>${toHtml}</dd></div>` : "") +
      `<div><dt>${escapeHtml(S.date)}</dt><dd>${escapeHtml(this.longDate(email.date || ""))}</dd></div>` +
      `</dl>` +
      (labels.length ? `<div class="mbox-msg-tags">${tagPills(labels)}</div>` : "");
    // Solo visible apilado (CSS): vuelve a la lista y al mensaje de donde se vino.
    head.querySelector(".mbox-back")?.addEventListener("click", () => {
      const cur = this.el.list.querySelector<HTMLElement>('.mbox-item[aria-current="true"]');
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      (cur ?? this.el.list).scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
      cur?.focus({ preventScroll: true });
    });
    wrap.appendChild(head);

    // Cuerpo
    const attachments = email.attachments || [];
    if (email.html) {
      const cidMap = buildCidMap(attachments);
      const built = buildHtmlDoc(email.html, cidMap, this.showRemote);
      if (built.blockedImages > 0) {
        const bar = document.createElement("button");
        bar.type = "button";
        bar.className = "mbox-imgbar";
        bar.textContent = `${S.imagesBlocked} · ${S.showImages}`;
        bar.addEventListener("click", () => {
          this.showRemote = true;
          const re = buildHtmlDoc(email.html, cidMap, true);
          frame.srcdoc = re.srcdoc;
          // Quitar el botón con el foco dentro lo tiraba a <body>.
          frame.focus();
          bar.remove();
        });
        wrap.appendChild(bar);
      }
      const frame = document.createElement("iframe");
      frame.className = "mbox-frame";
      frame.setAttribute("sandbox", "allow-popups allow-popups-to-escape-sandbox");
      frame.setAttribute("referrerpolicy", "no-referrer");
      frame.title = email.subject || S.noSubject;
      frame.srcdoc = built.srcdoc;
      wrap.appendChild(frame);
    } else {
      const pre = document.createElement("pre");
      pre.className = "mbox-text";
      pre.textContent = email.text || "";
      wrap.appendChild(pre);
    }

    // Adjuntos (excluye inline ya embebidos)
    const files = attachments.filter((a: any) => a.disposition === "attachment" || !a.contentId);
    if (files.length) {
      const sec = document.createElement("div");
      sec.className = "mbox-attach";
      const h = document.createElement("h3");
      h.textContent = `${S.attachments} (${files.length})`;
      sec.appendChild(h);
      const ul = document.createElement("ul");
      files.forEach((a: any) => {
        const li = document.createElement("li");
        const link = document.createElement("a");
        // Siempre octet-stream: el mimeType lo declara el correo, y un adjunto
        // text/html o image/svg+xml abierto como documento (en vez de
        // descargado) ejecutaría scripts en una blob: de nuestro propio origen.
        // El atributo download conserva el nombre igual.
        const blob = new Blob([a.content], { type: "application/octet-stream" });
        const url = URL.createObjectURL(blob);
        this.objectUrls.push(url);
        link.href = url;
        link.download = a.filename || "attachment";
        link.textContent = `${a.filename || "attachment"} · ${this.fmtSize(blob.size)}`;
        link.className = "mbox-attach-link";
        li.appendChild(link);
        ul.appendChild(li);
      });
      sec.appendChild(ul);
      wrap.appendChild(sec);
    }

    this.el.reader.replaceChildren(wrap);
  }

  private fmtSize(n: number): string {
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
    return `${(n / 1024 / 1024).toFixed(1)} MB`;
  }
}

// ───────────────────────── arranque ─────────────────────────

function getStrings(): Strings {
  const node = document.getElementById("mbox-i18n");
  return JSON.parse(node?.textContent || "{}") as Strings;
}

let viewer: Viewer | null = null;

/**
 * Punto de entrada del módulo perezoso. Lo llama `mbox-boot`, que es lo único
 * que se evalúa al cargar la página; este módulo (postal-mime + DOMPurify)
 * solo llega cuando alguien va a abrir un fichero de verdad.
 */
export function openFile(file: File | Blob, name: string) {
  viewer ??= new Viewer(getStrings());
  return viewer.load(file, name);
}

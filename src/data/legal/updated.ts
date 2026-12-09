import { SITE } from "@/lib/site";

/**
 * Fecha de vigencia de las páginas legales en el idioma de la página
 * ("diciembre de 2026", "2026年12月"…). Una sola fuente: SITE.legalUpdated.
 * Antes eran diez cadenas a mano que nadie movió tras cambiar el contenido.
 */
export function legalUpdated(lang: string): string {
  const [y, m] = SITE.legalUpdated.split("-").map(Number);
  return new Intl.DateTimeFormat(lang, { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, 1)),
  );
}

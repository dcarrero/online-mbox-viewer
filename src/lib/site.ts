/**
 * Configuración del sitio y enlaces — única fuente de verdad.
 *
 * Este sitio es SOLO el visor web de mbox (100% en el navegador, nada se sube).
 * La app de escritorio (Mac y Windows) se promociona como vía para abrir
 * ficheros más grandes y vive en mboxviewerpro.com.
 */

export const SITE = {
  name: "Online Mbox Viewer",
  domain: "onlinemboxviewer.com",
  url: "https://onlinemboxviewer.com",

  /** Versión del sitio web. Se muestra en el pie. */
  version: "0.9.3",
  repoUrl: "https://github.com/dcarrero/online-mbox-viewer",

  // Visor web (100% en el navegador, nada se sube): límite de tamaño por fichero.
  webViewerMaxMB: 50,
  /**
   * Fecha de vigencia de privacidad y términos (AAAA-MM). Se formatea en cada
   * idioma con Intl (src/data/legal/updated.ts). Muévela SOLO cuando cambie el
   * contenido de esas páginas, no en cada release.
   */
  legalUpdated: "2026-12",

  // App de escritorio (publicidad / ficheros grandes)
  desktopName: "Mbox Viewer",
  desktopDomain: "mboxviewerpro.com",
  desktopUrl: "https://mboxviewerpro.com",
  appStoreUrl: "https://apps.apple.com/app/mbox-viewer-pro/id6759237715",
  microsoftStoreUrl: "https://apps.microsoft.com/store/detail/9NW3GVFG7DDB",
  windowsAvailable: true,
  minMacOS: "macOS 14 Sonoma",
  minWindows: "Windows 10+",

  // Arca Mail Backup: app hermana (copia de seguridad de cuentas de correo a mbox).
  arcaName: "Arca Mail Backup",
  arcaDomain: "arcamailbackup.com",
  arcaUrl: "https://arcamailbackup.com",
  arcaAppStoreUrl: "https://apps.apple.com/app/arca-mail-backup/id6819603030",
  arcaMicrosoftStoreUrl: "https://apps.microsoft.com/detail/9NKQ1TKCLPNM",
  arcaMinMacOS: "macOS 14",
  arcaMinWindows: "Windows 10 1809+",

  // Empresa / autor
  author: "David Carrero Fernández-Baillo",
  authorUrl: "https://carrero.es",
  company: "Color Vivo Internet, S.L.",
  companyUrl: "https://colorvivo.com",
  supportEmail: "support@mboxviewerpro.com",

  // Origen open source (herramienta de terminal hermana)
  mboxshellUrl: "https://github.com/dcarrero/mboxshell",

  // Social / OG
  ogImage: "/og/default.png",
  ogImageWidth: 1200,
  ogImageHeight: 630,
  twitter: "",

  // Analytics — Google Analytics 4 con Consent Mode v2 (cookieless por defecto;
  // cookies de analítica solo tras aceptar en el banner).
  ga4Id: "G-LLRMPM1J24",
} as const;

export type Site = typeof SITE;

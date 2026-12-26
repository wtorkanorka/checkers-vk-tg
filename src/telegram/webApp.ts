import type { TelegramUser, ThemeParams, WebAppInterface } from "./types";

type TelegramWebAppRaw = {
  ready: () => void;
  expand: () => void;
  themeParams?: Partial<ThemeParams>;
  initData?: string;
  initDataUnsafe?: { user?: TelegramUser };
  BackButton: {
    show: () => void;
    hide: () => void;
    onClick: (callback: () => void) => void;
    offClick: () => void;
  };
  safeAreaInsets?: { top?: number; bottom?: number };
  downloadFile?: (params: { url: string; file_name?: string }) => void;
  headerColor?: string;
  bgColor?: string;
};

declare global {
  interface Window {
    Telegram?: {
      WebApp: TelegramWebAppRaw;
    };
  }
}

const TG: TelegramWebAppRaw | undefined =
  typeof window !== "undefined" ? window.Telegram?.WebApp : undefined;

const THEME_CSS_MAP: Record<keyof ThemeParams, string> = {
  bg_color: "--tg-theme-bg-color",
  button_color: "--tg-theme-button-color",
  button_text_color: "--tg-theme-button-text-color",
  hint_color: "--tg-theme-hint-color",
  link_color: "--tg-theme-link-color",
  secondary_bg_color: "--tg-theme-secondary-bg-color",
  text_color: "--tg-theme-text-color",
  header_bg_color: "--tg-theme-header-bg-color",
  accent_text_color: "--tg-theme-accent-text-color",
  section_bg_color: "--tg-theme-section-bg-color",
  section_header_text_color: "--tg-theme-section-header-text-color",
  subtitle_text_color: "--tg-theme-subtitle-text-color",
  destructive_text_color: "--tg-theme-destructive-text-color",
};

function applyTheme(theme: Partial<ThemeParams>) {
  const root = document.documentElement.style;
  for (const [key, cssVar] of Object.entries(THEME_CSS_MAP)) {
    const value = theme[key as keyof ThemeParams];
    if (value) {
      root.setProperty(cssVar, String(value));
    }
  }
}

function fallbackDownload(url: string, fileName?: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName || "download";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function isHttpsUrl(url: string): boolean {
  return /^https:\/\//i.test(url);
}

function isTelegramAvailable(): boolean {
  return typeof window !== "undefined" && !!TG;
}

function createReal(): WebAppInterface {
  const tg = TG as TelegramWebAppRaw;
  return {
    init() {
      tg.ready();
      tg.expand();
      applyTheme(tg.themeParams || {});
    },
    getInitData() {
      return tg.initData || "";
    },
    getUser() {
      const u = tg.initDataUnsafe?.user;
      if (!u) return null;
      return {
        id: u.id,
        first_name: u.first_name,
        last_name: u.last_name,
        username: u.username,
        language_code: u.language_code,
        is_premium: u.is_premium,
        photo_url: u.photo_url,
        allows_write_to_pm: u.allows_write_to_pm,
      };
    },
    showBackButton(visible, onClick) {
      if (visible) {
        tg.BackButton.show();
        if (onClick) tg.BackButton.onClick(onClick);
      } else {
        tg.BackButton.hide();
        tg.BackButton.offClick();
      }
    },
    getSafeArea() {
      const insets = tg.safeAreaInsets;
      return {
        top: insets?.top ?? 0,
        bottom: insets?.bottom ?? 0,
      };
    },
    downloadFile(url, file_name) {
      // WebApp.downloadFile поддерживает только https-URL: blob:/data: он отклоняет,
      // причём в telegram-web-app.js при этом падает ReferenceError "url is not defined".
      // Для blob-URL (сгенерированные файлы) скачиваем через <a download>.
      if (typeof tg.downloadFile === "function" && isHttpsUrl(url)) {
        try {
          tg.downloadFile({ url, file_name });
          return;
        } catch (err) {
          console.warn(
            "[telegram/webApp] downloadFile failed, using fallback",
            err,
          );
        }
      }
      fallbackDownload(url, file_name);
    },
    setHeaderColor(color) {
      try {
        tg.headerColor = color;
      } catch {
        /* ignore */
      }
      applyTheme({ header_bg_color: color });
    },
    setBackgroundColor(color) {
      try {
        tg.bgColor = color;
      } catch {
        /* ignore */
      }
      applyTheme({ bg_color: color });
    },
  };
}

function createDev(): WebAppInterface {
  const DEV_USER: TelegramUser = {
    id: 123456789,
    first_name: "Разработчик",
    username: "dev_user",
    language_code: "ru",
  };

  return {
    init() {
      applyTheme({
        bg_color: "#ffffff",
        text_color: "#000000",
        button_color: "#3390ec",
        button_text_color: "#ffffff",
        header_bg_color: "#ffffff",
        accent_text_color: "#3390ec",
        secondary_bg_color: "#f4f4f5",
        hint_color: "#707579",
        link_color: "#00488f",
        destructive_text_color: "#df3f40",
      });
      console.warn(
        "[telegram/webApp] Running in dev mode without Telegram WebApp",
      );
    },
    getInitData() {
      return "";
    },
    getUser() {
      return { ...DEV_USER };
    },
    showBackButton() {
      /* no-op in dev */
    },
    getSafeArea() {
      return { top: 0, bottom: 0 };
    },
    downloadFile(url, file_name) {
      fallbackDownload(url, file_name);
    },
    setHeaderColor(color) {
      applyTheme({ header_bg_color: color });
    },
    setBackgroundColor(color) {
      applyTheme({ bg_color: color });
    },
  };
}

export const webApp: WebAppInterface = isTelegramAvailable()
  ? createReal()
  : createDev();

let cachedSafeAreaCss: string | null = null;

if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  // Safe area может измениться при повороте/ресайзе — сбрасываем кеш.
  window.addEventListener("resize", () => {
    cachedSafeAreaCss = null;
  });
}

/** CSS-строка с padding для safe area (например: "env(safe-area-inset-top, 0px) ..."). */
export function getSafeAreaCss(): string {
  if (cachedSafeAreaCss !== null) return cachedSafeAreaCss;
  const { top, bottom } = webApp.getSafeArea();
  const t = top > 0 ? `env(safe-area-inset-top, ${top}px)` : "0";
  const b = bottom > 0 ? `env(safe-area-inset-bottom, ${bottom}px)` : "0";
  cachedSafeAreaCss = `${t} 0 ${b} 0`;
  return cachedSafeAreaCss;
}

export default webApp;
export type { WebAppInterface, TelegramUser, ThemeParams };

export type TelegramUser = {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
  photo_url?: string;
  allows_write_to_pm?: boolean;
};

export type ThemeParams = {
  bg_color?: string;
  button_color?: string;
  button_text_color?: string;
  hint_color?: string;
  link_color?: string;
  secondary_bg_color?: string;
  text_color?: string;
  header_bg_color?: string;
  accent_text_color?: string;
  section_bg_color?: string;
  section_header_text_color?: string;
  subtitle_text_color?: string;
  destructive_text_color?: string;
};

export type WebAppInterface = {
  init: () => void;
  getInitData: () => string;
  getUser: () => TelegramUser | null;
  showBackButton: (visible: boolean, onClick?: () => void) => void;
  getSafeArea: () => { top: number; bottom: number };
  downloadFile: (url: string, file_name?: string) => void;
  setHeaderColor: (color: string) => void;
  setBackgroundColor: (color: string) => void;
};

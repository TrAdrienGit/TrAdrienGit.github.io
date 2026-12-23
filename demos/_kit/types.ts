export type Lang = 'fr' | 'en';
export type Theme = 'light' | 'dark';

export interface DemoContext {
  /** Empty element that fills the frame. The demo owns everything inside it. */
  root: HTMLElement;
  lang: Lang;
  theme: Theme;
  /** Called when the visitor switches the theme of the site. CSS variables follow by themselves. */
  onTheme(listener: (theme: Theme) => void): void;
  /** True when the visitor asked for less motion: no ambient animation, only what a click triggers. */
  reducedMotion: boolean;
}

export interface DemoModule {
  default(context: DemoContext): void | Promise<void>;
}

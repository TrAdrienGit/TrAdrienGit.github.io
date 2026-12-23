export type Lang = 'fr' | 'en';
export const LANGS: readonly Lang[] = ['fr', 'en'];

export const DOMAINS = ['front-end', 'back-end', 'game', '3d', 'data', 'tool', 'script'] as const;
export type Domain = (typeof DOMAINS)[number];

export type Localized = Record<Lang, string>;

/** "original": the real application compiled for the browser. "rebuilt": a working reconstruction. */
export type DemoKind = 'original' | 'rebuilt';

export interface Media {
  file: string;
  width: number;
  height: number;
  alt: Localized;
  /** Animated picture: a still version is served to visitors who asked for less motion. */
  still?: string;
}

export interface ProjectText {
  /** One line, shown next to the name. */
  tagline: string;
  /** Two or three sentences, readable on their own. */
  short: string;
  /** Long description, as HTML. */
  body: string;
}

export interface Project {
  slug: string;
  name: string;
  origin: 'github' | 'internship';
  repository?: string;
  visibility: 'public' | 'private';
  /** Whether the page links to the source code. */
  linked: boolean;
  rank: 'featured' | 'standard';
  order: number;
  from: string;
  to: string;
  languages: string[];
  frameworks: string[];
  domains: Domain[];
  demo: { kind: DemoKind; path?: string };
  field: { ground: string; ink: string };
  fanProject: boolean;
  cover?: Media;
  scene?: Media;
  media: Media[];
  text: Record<Lang, ProjectText>;
}

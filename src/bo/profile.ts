import type { Localized } from './project';

export interface Profile {
  name: string;
  role: Localized;
  pitch: Localized;
  availability: Localized;
  places: Localized;
  email: string;
  phone: { display: string; href: string };
  linkedin?: string;
  github: string;
}

export interface CvEntry {
  title: Localized;
  place: string;
  city?: string;
  period: Localized;
  details: { fr: string[]; en: string[] };
}

export interface SkillGroup {
  name: Localized;
  /** Names wrapped in ** are the strongest ones. */
  items: string[];
}

export interface Cv {
  title: Localized;
  summary: Localized;
  experience: CvEntry[];
  education: CvEntry[];
  skills: SkillGroup[];
  languages: Localized[];
  interests: Localized[];
}

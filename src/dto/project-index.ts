/** What the project list sends to the browser: just enough to search and filter. */
export interface ProjectIndexEntry {
  slug: string;
  search: string;
  languages: string[];
  frameworks: string[];
  domains: string[];
}

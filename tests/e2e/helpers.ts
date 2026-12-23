import { readdirSync, readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { parse } from 'yaml';

export interface Entry {
  slug: string;
  demo: { kind: 'original' | 'rebuilt'; path?: string };
}

export const projects: Entry[] = readdirSync('content/projects').map((slug) => ({ slug, ...parse(readFileSync(`content/projects/${slug}/project.yaml`, 'utf8')) }));
export const demoUrl = (p: Entry, en = false) => (p.demo.kind === 'original' ? p.demo.path! : `${en ? '/en' : ''}/demo/${p.slug}/`);

/** Everything the page complained about while it ran. */
export function watch(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  page.on('response', (response) => response.status() >= 400 && problems.push(`${response.status()} ${response.url()}`));
  page.on('request', (request) => !/^(http:\/\/localhost:4330|data:|blob:)/.test(request.url()) && problems.push(`outside request: ${request.url()}`));
  return problems;
}

export const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
export const dark = (page: Page) => page.addInitScript(() => localStorage.setItem('theme', 'dark'));

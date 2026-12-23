import { chromium } from '@playwright/test';

// Edge comes with every Windows machine; the build server uses the browser installed by Playwright.
export const channel = process.platform === 'win32' ? 'msedge' : 'chromium';
export const args = process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--enable-unsafe-swiftshader'];
export const launch = () => chromium.launch({ channel, args });

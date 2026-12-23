// Drives the Firefox installed on this machine, without a window and with a throwaway profile, over WebDriver BiDi.
// Playwright only knows its own build of Firefox; this one is what visitors have.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PATHS = [process.env.FIREFOX, 'C:/Program Files/Mozilla Firefox/firefox.exe', '/usr/bin/firefox', '/Applications/Firefox.app/Contents/MacOS/firefox'];
export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function launchFirefox({ width = 1440, height = 900, port = 9333 } = {}) {
  const binary = PATHS.find((path) => path && existsSync(path));
  if (!binary) throw new Error('Firefox not found: give its path in the FIREFOX variable');
  const profile = mkdtempSync(join(tmpdir(), 'portfolio-firefox-'));
  writeFileSync(join(profile, 'user.js'), 'user_pref("browser.shell.checkDefaultBrowser", false);\nuser_pref("datareporting.policy.dataSubmissionEnabled", false);\nuser_pref("app.update.enabled", false);\n');
  const child = spawn(binary, ['--headless', '--no-remote', '--profile', profile, '--remote-debugging-port', String(port), `--width=${width}`, `--height=${height}`], { stdio: 'ignore' });

  let socket;
  for (let i = 0; i < 60 && !socket; i++) {
    await wait(500);
    socket = await new Promise((resolve) => {
      const candidate = new WebSocket(`ws://127.0.0.1:${port}/session`);
      candidate.onopen = () => resolve(candidate);
      candidate.onerror = () => resolve(undefined);
    });
  }
  if (!socket) throw new Error('Firefox did not open its control port');

  let next = 0;
  const pending = new Map();
  const listeners = new Set();
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.type === 'event') return listeners.forEach((listener) => listener(message));
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.type === 'error') reject(new Error(`${message.error}: ${message.message}`));
    else resolve(message.result);
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      pending.set(++next, { resolve, reject });
      socket.send(JSON.stringify({ id: next, method, params }));
    });
  await send('session.new', { capabilities: {} });
  await send('session.subscribe', { events: ['log.entryAdded', 'network.responseCompleted', 'network.fetchError'] });

  /** One tab. `frames()` lists the documents inside it, so that a demo can be read from its own frame. */
  const newPage = async () => {
    const { context } = await send('browsingContext.create', { type: 'tab' });
    await send('browsingContext.setViewport', { context, viewport: { width, height } });
    const evaluate = async (expression, target = context) => {
      const { result, exceptionDetails } = await send('script.evaluate', { expression: `JSON.stringify(${expression})`, target: { context: target }, awaitPromise: true });
      if (exceptionDetails) throw new Error(exceptionDetails.text);
      return result.value === undefined ? undefined : JSON.parse(result.value);
    };
    return {
      context,
      evaluate,
      goto: (url) => send('browsingContext.navigate', { context, url, wait: 'complete' }),
      back: () => send('browsingContext.traverseHistory', { context, delta: -1 }),
      forward: () => send('browsingContext.traverseHistory', { context, delta: 1 }),
      reload: () => send('browsingContext.reload', { context, wait: 'complete' }),
      frames: async () => (await send('browsingContext.getTree', { root: context })).contexts[0].children,
      screenshot: async () => Buffer.from((await send('browsingContext.captureScreenshot', { context })).data, 'base64'),
      click: (x, y) =>
        send('input.performActions', {
          context,
          actions: [{ type: 'pointer', id: 'mouse', actions: [{ type: 'pointerMove', x: Math.round(x), y: Math.round(y) }, { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }] }],
        }),
      close: () => send('browsingContext.close', { context }),
    };
  };

  return {
    newPage,
    on: (listener) => listeners.add(listener),
    close: async () => {
      const ended = new Promise((resolve) => child.once('exit', resolve));
      await send('browser.close').catch(() => child.kill());
      await Promise.race([ended, wait(8000).then(() => child.kill())]);
      await wait(500);
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 });
    },
  };
}

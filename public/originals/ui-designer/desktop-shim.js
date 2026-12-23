// Stands in for the Electron side of UI Designer: same contract as src/infrastructure/electron/ipcContract.ts, done with
// what a browser offers. The application itself is unchanged. A sample project is opened at start.
(() => {
  const pick = (accept) =>
    new Promise((resolve) => {
      const input = Object.assign(document.createElement('input'), { type: 'file', accept });
      input.onchange = () => resolve(input.files[0] ?? null);
      input.oncancel = () => resolve(null);
      input.click();
    });
  const asDataUrl = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  const download = (content, name, type) => {
    const url = URL.createObjectURL(new Blob([content], { type }));
    Object.assign(document.createElement('a'), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return name;
  };
  const media = async (accept) => {
    const file = await pick(accept);
    return file && asDataUrl(file);
  };

  const SAMPLE = 'atelier-de-poterie.uidesign';
  let preview = '';
  let openFile = () => {};

  window.uiDesigner = {
    info: { version: '0.2.0', platform: 'web', logsDirectory: '' },
    async openProject() {
      const file = await pick('.uidesign,application/json');
      return file && { path: file.name, content: await file.text() };
    },
    async readProject(path) {
      return { path, content: await (await fetch(path)).text() };
    },
    saveProject: async (path, content, name) => download(content, path ?? name, 'application/json'),
    exportHtml: async (content, name) => download(content, name, 'text/html'),
    pickImage: () => media('image/*'),
    pickVideo: () => media('video/*'),
    revealFile() {},
    async publishPreview(html) {
      URL.revokeObjectURL(preview);
      return (preview = URL.createObjectURL(new Blob([html], { type: 'text/html' })));
    },
    confirmUnsaved: async (name) => (window.confirm(`Abandonner les modifications de « ${name} » ?`) ? 'discard' : 'cancel'),
    showError: async (title, message) => window.alert(`${title}\n\n${message}`),
    log() {},
    setTitleState() {},
    confirmClose() {},
    openLogsFolder() {},
    rendererReady: () => openFile(SAMPLE),
    onMenuCommand() {},
    onOpenFile: (listener) => (openFile = listener),
  };
})();

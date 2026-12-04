// App do computador: abre o painel em janela própria e lê a pasta dos relatórios no OneDrive.
const { app, BrowserWindow, protocol, session, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.css': 'text/css; charset=utf-8', '.pdf': 'application/pdf' };

protocol.registerSchemesAsPrivileged([
  { scheme: 'painel', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
]);

function janela() {
  const w = new BrowserWindow({
    width: 1400, height: 900, show: false,
    title: 'Inspeção de Qualidade em Campo',
    icon: path.join(__dirname, 'icone.png'),
    autoHideMenuBar: true,
    backgroundColor: '#f3f5f7',
    webPreferences: { contextIsolation: true, sandbox: true }
  });
  w.once('ready-to-show', () => { w.maximize(); w.show(); });
  // links de fora abrem no navegador
  w.webContents.setWindowOpenHandler(({ url }) => { if (!url.startsWith('painel:')) shell.openExternal(url); return { action: 'deny' }; });
  w.loadURL('painel://app/index.html');
}

// o nome com acento quebra o cabeçalho User-Agent
app.userAgentFallback = app.userAgentFallback.replace(/[^\x20-\x7e]/g, '');

app.whenReady().then(() => {
  const raiz = path.join(__dirname, 'painel');
  protocol.handle('painel', req => {
    const p = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, '') || 'index.html';
    const f = path.normalize(path.join(raiz, p));
    if (!f.startsWith(raiz)) return new Response('', { status: 403 });
    try { return new Response(fs.readFileSync(f), { headers: { 'content-type': TIPOS[path.extname(f).toLowerCase()] || 'application/octet-stream' } }); }
    catch (e) { return new Response('', { status: 404 }); }
  });
  // deixa o painel abrir a pasta dos relatórios (escolhida por você)
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'fileSystem' || perm === 'clipboard-sanitized-write'));
  session.defaultSession.setPermissionCheckHandler((wc, perm) => perm === 'fileSystem' || perm === 'clipboard-sanitized-write');
  janela();
});
app.on('window-all-closed', () => app.quit());

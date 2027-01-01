// App de desktop: uma faixa transparente sempre visível, ou o jogo completo numa janela comum.
// Só uma das duas existe por vez, para nunca haver dois jogos gravando o mesmo progresso.
const { app, BrowserWindow, Menu, Tray, globalShortcut, ipcMain, nativeImage, screen } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const SIZES = { Pequena: 440, Média: 620, Grande: 860 };
const STRIP = 30;
const SHORTCUT = 'CommandOrControl+Alt+V';
const prefsFile = () => path.join(app.getPath('userData'), 'janela.json');

let prefs = { mode: 'mini', size: 'Média', x: null, bottom: null };
let win = null;
let tray = null;

function readPrefs() {
  try {
    const raw = JSON.parse(fs.readFileSync(prefsFile(), 'utf8'));
    if (raw.mode === 'full') prefs.mode = 'full';
    if (Object.hasOwn(SIZES, raw.size)) prefs.size = raw.size;
    if (Number.isFinite(raw.x) && Number.isFinite(raw.bottom)) Object.assign(prefs, { x: raw.x, bottom: raw.bottom });
  } catch { /* primeira vez, ou arquivo ilegível */ }
}
function keepPrefs() { try { fs.writeFileSync(prefsFile(), JSON.stringify(prefs)); } catch { /* segue sem lembrar */ } }

/** Onde a faixa fica: no lugar lembrado, sem nunca sair da tela; senão, encostada na barra de tarefas. */
function miniBounds() {
  const width = SIZES[prefs.size], height = Math.round(width * 156 / 480) + STRIP;
  const known = prefs.x !== null;
  const { bounds, workArea } = known ? screen.getDisplayNearestPoint({ x: Math.round(prefs.x), y: Math.round(prefs.bottom) }) : screen.getPrimaryDisplay();
  const center = known ? prefs.x : workArea.x + workArea.width - width / 2 - 12;
  const bottom = known ? prefs.bottom : workArea.y + workArea.height;
  return {
    width, height,
    x: Math.round(Math.max(bounds.x, Math.min(bounds.x + bounds.width - width, center - width / 2))),
    y: Math.round(Math.max(bounds.y, Math.min(bounds.y + bounds.height - height, bottom - height))),
  };
}

/** Só o arrasto do jogador muda o lugar lembrado; os ajustes do próprio app, não. */
let settling = 0;
function settle() {
  settling = Date.now() + 400;
  win?.setBounds(miniBounds());
}

function open(mode) {
  settling = Date.now() + 400;
  const mini = mode === 'mini', old = win;
  prefs.mode = mode;
  keepPrefs();
  win = null;
  old?.destroy();
  const { workArea } = screen.getPrimaryDisplay();
  const own = win = new BrowserWindow({
    ...(mini
      ? { ...miniBounds(), frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false, resizable: false, maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true }
      : { width: Math.min(1280, workArea.width), height: Math.min(940, workArea.height), minWidth: 400, minHeight: 500, backgroundColor: '#0b090c' }),
    title: 'Cinzas de Vhar', icon: path.join(__dirname, 'icon.png'), show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false },
  });
  own.setMenu(null);
  if (mini) {
    own.setAlwaysOnTop(true, 'screen-saver');
    let wait;
    own.on('move', () => {
      if (Date.now() < settling) return;
      clearTimeout(wait);
      wait = setTimeout(() => {
        if (own.isDestroyed()) return;
        const b = own.getBounds();
        Object.assign(prefs, { x: b.x + b.width / 2, bottom: b.y + b.height });
        keepPrefs();
      }, 250);
    });
  }
  const rest = (on) => () => { if (!own.isDestroyed()) own.webContents.send('rest', on); drawTray(); };
  own.on('hide', rest(true));
  own.on('minimize', rest(true));
  own.on('show', rest(false));
  own.on('restore', rest(false));
  // Fechar o jogo completo devolve a miniatura; sair de vez é pela bandeja.
  own.on('close', (e) => { if (!app.leaving) { e.preventDefault(); own.webContents.executeJavaScript("dispatchEvent(new Event('pagehide'))").finally(() => { if (mini) own.hide(); else open('mini'); }); } });
  own.once('ready-to-show', () => { if (mini) own.showInactive(); else own.show(); });
  // A página é local: nada de abrir ou navegar para outro lugar.
  own.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  own.webContents.on('will-navigate', (e) => e.preventDefault());
  own.loadFile(path.join(__dirname, 'app', 'index.html'), mini ? { query: { mini: '1' } } : {});
  drawTray();
}

function resize(size) {
  prefs.size = size;
  keepPrefs();
  if (prefs.mode === 'mini') settle();
  drawTray();
}

function toggle() {
  if (!win) return;
  if (win.isVisible() && !win.isMinimized()) win.hide();
  else if (prefs.mode === 'mini') win.showInactive();
  else { win.restore(); win.show(); }
}

/** Troca de janela sem perder os últimos segundos: a página grava antes. */
function swap(mode) {
  if (!win || prefs.mode === mode) { win?.show(); return; }
  win.webContents.executeJavaScript("dispatchEvent(new Event('pagehide'))").finally(() => open(mode));
}

function drawTray() {
  if (!tray) return;
  const shown = !!win && win.isVisible() && !win.isMinimized(), mini = prefs.mode === 'mini';
  const login = process.platform !== 'linux' && app.isPackaged;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: shown ? 'Esconder' : 'Mostrar', accelerator: SHORTCUT, click: toggle },
    { label: mini ? 'Abrir o jogo completo' : 'Voltar à miniatura', click: () => swap(mini ? 'full' : 'mini') },
    { label: 'Tamanho da miniatura', submenu: Object.keys(SIZES).map((s) => ({ label: s, type: 'radio', checked: s === prefs.size, click: () => resize(s) })) },
    { label: 'Devolver a miniatura ao canto', click: () => { Object.assign(prefs, { x: null, bottom: null }); resize(prefs.size); } },
    ...(login ? [{ label: 'Abrir junto com o computador', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, click: (i) => app.setLoginItemSettings({ openAtLogin: i.checked }) }] : []),
    { type: 'separator' },
    { label: 'Sair', click: () => app.quit() },
  ]));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win && (!win.isVisible() || win.isMinimized())) toggle(); });
  app.on('before-quit', () => { app.leaving = true; });
  app.on('window-all-closed', () => { /* durante a troca de janela não há nenhuma */ if (app.leaving) app.quit(); });
  app.on('will-quit', () => globalShortcut.unregisterAll());
  app.whenReady().then(() => {
    readPrefs();
    try {
      tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'icon.png')).resize({ width: 32, height: 32 }));
      tray.setToolTip('Cinzas de Vhar');
      tray.on('click', toggle);
    } catch { /* sem bandeja, abrir o app de novo traz a janela de volta */ }
    globalShortcut.register(SHORTCUT, toggle);
    ipcMain.on('mode', (_e, mode) => swap(mode === 'full' ? 'full' : 'mini'));
    ipcMain.on('next-size', () => { const all = Object.keys(SIZES); resize(all[(all.indexOf(prefs.size) + 1) % all.length]); });
    ipcMain.on('hide', () => win?.hide());
    // Mudou o monitor ou a barra de tarefas: a faixa continua à vista.
    for (const e of ['display-removed', 'display-metrics-changed']) screen.on(e, () => { if (prefs.mode === 'mini') settle(); });
    open(prefs.mode);
  });
}

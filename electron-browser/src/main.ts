import { app, BrowserWindow, BrowserView, ipcMain, session, shell, Menu, dialog } from 'electron';
import * as path from 'path';
import Store from 'electron-store';

// Initialize settings store
const store = new Store({
  defaults: {
    geminiApiKey: '',
    composioApiKey: '',
    windowBounds: { width: 1400, height: 900 },
    sidebarWidth: 400,
  },
});

let mainWindow: BrowserWindow | null = null;
let browserView: BrowserView | null = null;
let currentUrl = 'https://www.google.com';

function createWindow() {
  const { width, height } = store.get('windowBounds') as { width: number; height: number };
  const sidebarWidth = store.get('sidebarWidth') as number;

  mainWindow = new BrowserWindow({
    width,
    height,
    minWidth: 1000,
    minHeight: 600,
    title: 'Atlas AI Browser',
    icon: path.join(__dirname, '../icons/icon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    backgroundColor: '#1a1a1a',
  });

  // Create the browser view for web content
  browserView = new BrowserView({
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'contentPreload.js'),
    },
  });

  mainWindow.setBrowserView(browserView);

  // Calculate browser view bounds (main area minus sidebar)
  const updateBrowserViewBounds = () => {
    if (!mainWindow || !browserView) return;
    const [windowWidth, windowHeight] = mainWindow.getContentSize();
    const currentSidebarWidth = store.get('sidebarWidth') as number;
    
    browserView.setBounds({
      x: 0,
      y: 60, // Leave space for URL bar
      width: windowWidth - currentSidebarWidth,
      height: windowHeight - 60,
    });
  };

  // Load the renderer (sidebar + controls)
  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, 'renderer/index.html'));
  }

  // Load initial page in browser view
  browserView.webContents.loadURL(currentUrl);

  // Update bounds on resize
  mainWindow.on('resize', () => {
    updateBrowserViewBounds();
    // Save window bounds
    const bounds = mainWindow?.getBounds();
    if (bounds) {
      store.set('windowBounds', { width: bounds.width, height: bounds.height });
    }
  });

  // Initial bounds update
  mainWindow.webContents.on('did-finish-load', () => {
    updateBrowserViewBounds();
  });

  // Handle browser view navigation events
  browserView.webContents.on('did-navigate', (_, url) => {
    currentUrl = url;
    mainWindow?.webContents.send('url-changed', url);
  });

  browserView.webContents.on('did-navigate-in-page', (_, url) => {
    currentUrl = url;
    mainWindow?.webContents.send('url-changed', url);
  });

  browserView.webContents.on('page-title-updated', (_, title) => {
    mainWindow?.webContents.send('title-changed', title);
  });

  // Handle new window requests (open in browser view)
  browserView.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      browserView?.webContents.loadURL(url);
    }
    return { action: 'deny' };
  });

  // Handle external links from sidebar
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
    browserView = null;
  });

  // Create application menu
  createMenu();
}

function createMenu() {
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: 'Atlas AI Browser',
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Navigation',
      submenu: [
        {
          label: 'Back',
          accelerator: 'CmdOrCtrl+Left',
          click: () => browserView?.webContents.goBack(),
        },
        {
          label: 'Forward',
          accelerator: 'CmdOrCtrl+Right',
          click: () => browserView?.webContents.goForward(),
        },
        {
          label: 'Reload Page',
          accelerator: 'CmdOrCtrl+R',
          click: () => browserView?.webContents.reload(),
        },
        { type: 'separator' },
        {
          label: 'Go to URL...',
          accelerator: 'CmdOrCtrl+L',
          click: () => mainWindow?.webContents.send('focus-url-bar'),
        },
      ],
    },
    {
      label: 'Settings',
      submenu: [
        {
          label: 'API Keys...',
          click: () => mainWindow?.webContents.send('open-settings'),
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// IPC Handlers
ipcMain.handle('navigate', async (_, url: string) => {
  try {
    // Add protocol if missing
    let navigateUrl = url;
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      // Check if it looks like a URL or a search query
      if (url.includes('.') && !url.includes(' ')) {
        navigateUrl = `https://${url}`;
      } else {
        navigateUrl = `https://www.google.com/search?q=${encodeURIComponent(url)}`;
      }
    }
    await browserView?.webContents.loadURL(navigateUrl);
    return { success: true, url: navigateUrl };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
});

ipcMain.handle('go-back', () => {
  browserView?.webContents.goBack();
});

ipcMain.handle('go-forward', () => {
  browserView?.webContents.goForward();
});

ipcMain.handle('reload', () => {
  browserView?.webContents.reload();
});

ipcMain.handle('get-current-url', () => {
  return browserView?.webContents.getURL() || currentUrl;
});

ipcMain.handle('get-page-title', () => {
  return browserView?.webContents.getTitle() || '';
});

// Screenshot capture
ipcMain.handle('take-screenshot', async () => {
  try {
    if (!browserView) {
      return { success: false, error: 'No browser view available' };
    }

    const image = await browserView.webContents.capturePage();
    const dataUrl = `data:image/png;base64,${image.toPNG().toString('base64')}`;
    
    return { success: true, screenshot: dataUrl };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
});

// Execute JavaScript in browser view
ipcMain.handle('execute-in-browser', async (_, code: string) => {
  try {
    if (!browserView) {
      return { success: false, error: 'No browser view available' };
    }

    const result = await browserView.webContents.executeJavaScript(code);
    return { success: true, result };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
});

// Get page context
ipcMain.handle('get-page-context', async () => {
  try {
    if (!browserView) {
      return { success: false, error: 'No browser view available' };
    }

    const context = await browserView.webContents.executeJavaScript(`
      (function() {
        const links = Array.from(document.querySelectorAll('a')).slice(0, 50).map(a => ({
          text: a.textContent?.trim() || '',
          href: a.href
        }));

        const forms = Array.from(document.querySelectorAll('form')).map(form => ({
          id: form.id,
          action: form.action,
          inputs: Array.from(form.querySelectorAll('input, textarea, select')).map(input => ({
            name: input.name,
            type: input.type || 'text'
          }))
        }));

        return {
          url: window.location.href,
          title: document.title,
          textContent: document.body.innerText.slice(0, 10000),
          links,
          forms,
          viewport: {
            width: window.innerWidth,
            height: window.innerHeight,
            scrollX: window.scrollX,
            scrollY: window.scrollY
          }
        };
      })()
    `);

    return { success: true, context };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
});

// Browser automation actions
ipcMain.handle('browser-action', async (_, action: string, params: Record<string, any>) => {
  try {
    if (!browserView) {
      return { success: false, error: 'No browser view available' };
    }

    let code = '';
    
    switch (action) {
      case 'click':
        if (params.x !== undefined && params.y !== undefined) {
          code = `
            (function() {
              const el = document.elementFromPoint(${params.x}, ${params.y});
              if (el) {
                ['mousedown', 'mouseup', 'click'].forEach(type => {
                  el.dispatchEvent(new MouseEvent(type, {
                    bubbles: true, cancelable: true, view: window,
                    clientX: ${params.x}, clientY: ${params.y}
                  }));
                });
                return { success: true, element: el.tagName, text: el.textContent?.slice(0, 50) };
              }
              return { success: false, error: 'No element at coordinates' };
            })()
          `;
        } else if (params.selector) {
          code = `
            (function() {
              const el = document.querySelector('${params.selector.replace(/'/g, "\\'")}');
              if (el) {
                el.click();
                return { success: true, element: el.tagName };
              }
              return { success: false, error: 'Element not found' };
            })()
          `;
        }
        break;

      case 'type':
        code = `
          (function() {
            const el = ${params.selector ? `document.querySelector('${params.selector.replace(/'/g, "\\'")}')` : 'document.activeElement'};
            if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) {
              el.focus();
              el.value = '${(params.text || '').replace(/'/g, "\\'")}';
              el.dispatchEvent(new Event('input', { bubbles: true }));
              el.dispatchEvent(new Event('change', { bubbles: true }));
              return { success: true, element: el.tagName };
            }
            return { success: false, error: 'No input element found' };
          })()
        `;
        break;

      case 'scroll':
        if (params.direction === 'up') {
          code = `window.scrollBy(0, -${params.amount || 300}); ({ success: true })`;
        } else if (params.direction === 'down') {
          code = `window.scrollBy(0, ${params.amount || 300}); ({ success: true })`;
        } else if (params.direction === 'top') {
          code = `window.scrollTo(0, 0); ({ success: true })`;
        } else if (params.direction === 'bottom') {
          code = `window.scrollTo(0, document.body.scrollHeight); ({ success: true })`;
        }
        break;

      case 'pressKey':
        code = `
          (function() {
            const el = document.activeElement || document.body;
            const key = '${params.key || 'Enter'}';
            ['keydown', 'keypress', 'keyup'].forEach(type => {
              el.dispatchEvent(new KeyboardEvent(type, {
                key, code: key, bubbles: true, cancelable: true
              }));
            });
            return { success: true, key };
          })()
        `;
        break;

      case 'select':
        code = `
          (function() {
            const el = document.querySelector('${(params.selector || '').replace(/'/g, "\\'")}');
            if (el && el.tagName === 'SELECT') {
              el.value = '${(params.value || '').replace(/'/g, "\\'")}';
              el.dispatchEvent(new Event('change', { bubbles: true }));
              return { success: true };
            }
            return { success: false, error: 'Select element not found' };
          })()
        `;
        break;

      case 'hover':
        code = `
          (function() {
            const el = document.elementFromPoint(${params.x}, ${params.y});
            if (el) {
              el.dispatchEvent(new MouseEvent('mouseover', {
                bubbles: true, cancelable: true, view: window,
                clientX: ${params.x}, clientY: ${params.y}
              }));
              el.dispatchEvent(new MouseEvent('mouseenter', {
                bubbles: true, cancelable: true, view: window,
                clientX: ${params.x}, clientY: ${params.y}
              }));
              return { success: true, element: el.tagName };
            }
            return { success: false, error: 'No element at coordinates' };
          })()
        `;
        break;

      case 'getElementText':
        code = `
          (function() {
            const el = document.querySelector('${(params.selector || '').replace(/'/g, "\\'")}');
            return el ? { success: true, text: el.textContent } : { success: false, error: 'Element not found' };
          })()
        `;
        break;

      case 'waitForElement':
        code = `
          new Promise((resolve) => {
            const check = () => {
              const el = document.querySelector('${(params.selector || '').replace(/'/g, "\\'")}');
              if (el) resolve({ success: true });
              else setTimeout(check, 100);
            };
            setTimeout(() => resolve({ success: false, error: 'Timeout' }), ${params.timeout || 5000});
            check();
          })
        `;
        break;

      default:
        return { success: false, error: `Unknown action: ${action}` };
    }

    if (!code) {
      return { success: false, error: 'Invalid action parameters' };
    }

    const result = await browserView.webContents.executeJavaScript(code);
    return result;
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
});

// Settings management
ipcMain.handle('get-settings', () => {
  return {
    geminiApiKey: store.get('geminiApiKey') || '',
    composioApiKey: store.get('composioApiKey') || '',
    sidebarWidth: store.get('sidebarWidth') || 400,
  };
});

ipcMain.handle('save-settings', (_, settings: { geminiApiKey?: string; composioApiKey?: string; sidebarWidth?: number }) => {
  if (settings.geminiApiKey !== undefined) store.set('geminiApiKey', settings.geminiApiKey);
  if (settings.composioApiKey !== undefined) store.set('composioApiKey', settings.composioApiKey);
  if (settings.sidebarWidth !== undefined) {
    store.set('sidebarWidth', settings.sidebarWidth);
    // Update browser view bounds
    if (mainWindow && browserView) {
      const [windowWidth, windowHeight] = mainWindow.getContentSize();
      browserView.setBounds({
        x: 0,
        y: 60,
        width: windowWidth - settings.sidebarWidth,
        height: windowHeight - 60,
      });
    }
  }
  return { success: true };
});

// Initialize Composio session
ipcMain.handle('init-composio', async (_, apiKey: string) => {
  try {
    const userId = `atlas-electron-${Date.now()}`;
    
    const response = await fetch('https://backend.composio.dev/api/v3/labs/tool_router/session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      body: JSON.stringify({ user_id: userId }),
    });

    if (!response.ok) {
      throw new Error(`Composio API error: ${response.status}`);
    }

    const sessionData = await response.json() as { session_id: string; chat_session_mcp_url: string; tool_router_instance_mcp_url: string };
    return {
      success: true,
      sessionId: sessionData.session_id,
      chatSessionMcpUrl: sessionData.chat_session_mcp_url,
      toolRouterMcpUrl: sessionData.tool_router_instance_mcp_url,
    };
  } catch (error) {
    return { success: false, error: (error as Error).message };
  }
});

// App lifecycle
app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Security: Disable remote module and limit navigation
app.on('web-contents-created', (_, contents) => {
  contents.on('will-navigate', (event, navigationUrl) => {
    const parsedUrl = new URL(navigationUrl);
    // Allow navigation within the app
    if (parsedUrl.protocol !== 'file:' && parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      event.preventDefault();
    }
  });
});

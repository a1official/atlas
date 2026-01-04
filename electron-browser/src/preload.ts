import { contextBridge, ipcRenderer } from 'electron';

// Expose safe APIs to the renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  // Navigation
  navigate: (url: string) => ipcRenderer.invoke('navigate', url),
  goBack: () => ipcRenderer.invoke('go-back'),
  goForward: () => ipcRenderer.invoke('go-forward'),
  reload: () => ipcRenderer.invoke('reload'),
  getCurrentUrl: () => ipcRenderer.invoke('get-current-url'),
  getPageTitle: () => ipcRenderer.invoke('get-page-title'),

  // Browser automation
  takeScreenshot: () => ipcRenderer.invoke('take-screenshot'),
  executeInBrowser: (code: string) => ipcRenderer.invoke('execute-in-browser', code),
  getPageContext: () => ipcRenderer.invoke('get-page-context'),
  browserAction: (action: string, params: Record<string, any>) => 
    ipcRenderer.invoke('browser-action', action, params),

  // Settings
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: (settings: { geminiApiKey?: string; composioApiKey?: string; sidebarWidth?: number }) => 
    ipcRenderer.invoke('save-settings', settings),

  // Composio
  initComposio: (apiKey: string) => ipcRenderer.invoke('init-composio', apiKey),

  // Event listeners
  onUrlChanged: (callback: (url: string) => void) => {
    const handler = (_: any, url: string) => callback(url);
    ipcRenderer.on('url-changed', handler);
    return () => ipcRenderer.removeListener('url-changed', handler);
  },
  onTitleChanged: (callback: (title: string) => void) => {
    const handler = (_: any, title: string) => callback(title);
    ipcRenderer.on('title-changed', handler);
    return () => ipcRenderer.removeListener('title-changed', handler);
  },
  onFocusUrlBar: (callback: () => void) => {
    const handler = () => callback();
    ipcRenderer.on('focus-url-bar', handler);
    return () => ipcRenderer.removeListener('focus-url-bar', handler);
  },
  onOpenSettings: (callback: () => void) => {
    const handler = () => callback();
    ipcRenderer.on('open-settings', handler);
    return () => ipcRenderer.removeListener('open-settings', handler);
  },
});

// Type definitions for TypeScript
declare global {
  interface Window {
    electronAPI: {
      navigate: (url: string) => Promise<{ success: boolean; url?: string; error?: string }>;
      goBack: () => Promise<void>;
      goForward: () => Promise<void>;
      reload: () => Promise<void>;
      getCurrentUrl: () => Promise<string>;
      getPageTitle: () => Promise<string>;
      takeScreenshot: () => Promise<{ success: boolean; screenshot?: string; error?: string }>;
      executeInBrowser: (code: string) => Promise<{ success: boolean; result?: any; error?: string }>;
      getPageContext: () => Promise<{ success: boolean; context?: any; error?: string }>;
      browserAction: (action: string, params: Record<string, any>) => Promise<{ success: boolean; error?: string; [key: string]: any }>;
      getSettings: () => Promise<{ geminiApiKey: string; composioApiKey: string; sidebarWidth: number }>;
      saveSettings: (settings: { geminiApiKey?: string; composioApiKey?: string; sidebarWidth?: number }) => Promise<{ success: boolean }>;
      initComposio: (apiKey: string) => Promise<{ success: boolean; sessionId?: string; chatSessionMcpUrl?: string; toolRouterMcpUrl?: string; error?: string }>;
      onUrlChanged: (callback: (url: string) => void) => () => void;
      onTitleChanged: (callback: (title: string) => void) => () => void;
      onFocusUrlBar: (callback: () => void) => () => void;
      onOpenSettings: (callback: () => void) => () => void;
    };
  }
}

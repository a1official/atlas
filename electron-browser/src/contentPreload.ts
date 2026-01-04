// Content preload script for the browser view
// This runs in the context of web pages loaded in the BrowserView

import { contextBridge, ipcRenderer } from 'electron';

// Expose minimal API for page interactions
contextBridge.exposeInMainWorld('atlasAPI', {
  // Allow pages to communicate with the extension if needed
  sendMessage: (message: any) => {
    ipcRenderer.send('page-message', message);
  },
});

// Add visual feedback for AI actions
const style = document.createElement('style');
style.textContent = `
  @keyframes atlasClickPulse {
    0% { transform: scale(1); opacity: 1; }
    100% { transform: scale(2.5); opacity: 0; }
  }
  
  .atlas-click-indicator {
    position: fixed;
    width: 20px;
    height: 20px;
    margin-left: -10px;
    margin-top: -10px;
    border-radius: 50%;
    background: rgba(74, 158, 255, 0.5);
    border: 2px solid #4a9eff;
    pointer-events: none;
    z-index: 999999;
    animation: atlasClickPulse 0.6s ease-out;
  }
  
  .atlas-highlight {
    outline: 3px solid #4a9eff !important;
    background-color: rgba(74, 158, 255, 0.1) !important;
  }
`;
document.head.appendChild(style);

'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const CALLS = ['state', 'ready', 'pull', 'getAI', 'talk', 'stop', 'watch', 'quiet', 'settings', 'invite', 'save', 'picture', 'memory', 'forget', 'mouse', 'move', 'moved', 'start', 'lists', 'buy', 'area', 'place', 'page', 'update', 'movie', 'eye', 'ears', 'spoken', 'wakeEars'],
  NEWS = ['state', 'say', 'mood', 'stop', 'open', 'pull', 'begin', 'pt', 'eat', 'mic'];
const o = { on: (k, f) => NEWS.includes(k) && ipcRenderer.on(k, (e, v) => f(v)) };
for (const k of CALLS) o[k] = (...a) => ipcRenderer.invoke(k, ...a);
contextBridge.exposeInMainWorld('app', o);

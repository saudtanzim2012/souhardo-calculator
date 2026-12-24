"use strict";
self.Module = self.Module || {};
self.Module.locateFile = function(file) {
  return "https://cdn.jsdelivr.net/npm/stockfish@19.0.2/" + file;
};
importScripts("https://cdn.jsdelivr.net/npm/stockfish@19.0.2/stockfish-19-lite-single.js");

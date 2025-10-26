// src/services/socket.js
import { io } from "socket.io-client";

let socket = null;

export function connectSocket(url = "http://localhost:8000") {
  if (socket) return socket;
  socket = io(url, { transports:["websocket"] });
  return socket;
}

export function disconnectSocket() {
  if (!socket) return;
  socket.disconnect(); socket = null;
}

import http from "node:http";
import { Server as SocketIOServer } from "socket.io";
import { createApp } from "./app.js";
import { ensureDatabaseSeeded } from "./bootstrap.js";
import { env, logger } from "./config.js";

const app = createApp();
const server = http.createServer(app);

const io = new SocketIOServer(server, {
  cors: {
    origin: env.CORS_ORIGIN.split(",").map((o) => o.trim()),
    credentials: true,
  },
});

io.on("connection", (socket) => {
  logger.debug({ socketId: socket.id }, "Socket.IO client connected");
  socket.on("disconnect", () => {
    logger.debug({ socketId: socket.id }, "Socket.IO client disconnected");
  });
});

ensureDatabaseSeeded().finally(() => {
  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, "Tara API listening");
  });
});

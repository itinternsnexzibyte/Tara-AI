import http from "node:http";
import jwt from "jsonwebtoken";
import { Server as SocketIOServer } from "socket.io";
import { createApp } from "./app.js";
import { ensureDatabaseSeeded } from "./bootstrap.js";
import { env, logger } from "./config.js";
import type { AuthUser } from "./middleware/auth.js";
import { isAdminRole, isExecutiveRole } from "./modules/access/scope.js";
import { addMissingFlats } from "./modules/projects/flats.js";
import { archiveSampleProjects } from "./modules/projects/samples.js";
import { startAutomation } from "./modules/automation/service.js";

const app = createApp();
const server = http.createServer(app);

const io = new SocketIOServer(server, {
  cors: {
    origin: env.CORS_ORIGIN.split(",").map((o) => o.trim()),
    credentials: true,
  },
});

io.use((socket, next) => {
  const token = socket.handshake.auth?.token as string | undefined;
  if (!token) return next();
  try {
    const user = jwt.verify(token, env.JWT_ACCESS_SECRET) as AuthUser;
    socket.data.user = user;
    next();
  } catch {
    next(new Error("UNAUTHORIZED"));
  }
});

io.on("connection", (socket) => {
  const user = socket.data.user as AuthUser | undefined;
  if (user) {
    if (isAdminRole(user.role)) socket.join("role:ADMIN");
    else if (!isExecutiveRole(user.role)) socket.join(`manager:${user.id}`);
    else socket.join(`exec:${user.id}`);
  }
  logger.debug({ socketId: socket.id, role: user?.role }, "Socket.IO client connected");
  socket.on("disconnect", () => {
    logger.debug({ socketId: socket.id }, "Socket.IO client disconnected");
  });
});

ensureDatabaseSeeded()
  .then(addMissingFlats)
  .then((added) => added && logger.info({ added }, "Added flats to the project catalogue."))
  .catch((err: unknown) => logger.error({ err }, "Could not add the flats catalogue"))
  .then(async () => {
    if (env.NODE_ENV !== "production") return;
    const archived = await archiveSampleProjects();
    if (archived) logger.info({ archived }, "Archived the sample projects.");
  })
  .catch((err: unknown) => logger.error({ err }, "Could not archive the sample projects"))
  .finally(() => {
  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, "Tara API listening");
    startAutomation();
  });
});

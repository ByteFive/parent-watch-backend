import mongoose from "mongoose";
import User from "../models/user.js";
import { canViewLocation } from "../lib/permissions.js";
import {
  isValidCoordinate,
  setCurrentPosition,
  getLastKnownPosition,
  markOffline,
  isSharing,
  persistCurrentPosition,
  saveIfNeeded,
} from "../services/locationService.js";

export function registerLocationSocket(io) {
  // Um usuário pode ter mais de uma aba/dispositivo conectado.
  const sharingSockets = new Map();

  io.on("connection", (socket) => {
    const user = socket.data.user;
    const userId = String(user._id);
    let sharing = false;

    const stopSharing = () => {
      if (!sharing) return;
      sharing = false;

      const sockets = sharingSockets.get(userId);
      sockets?.delete(socket.id);

      if (!sockets || sockets.size === 0) {
        sharingSockets.delete(userId);
        markOffline(userId);
        io.to(`watch:${userId}`).emit("location:offline", { userId });
      }
    };

    socket.on("location:update", async (payload, acknowledge) => {
      const ack = typeof acknowledge === "function" ? acknowledge : () => {};

      if (user.role !== "child") {
        ack({ ok: false, message: "Somente contas de criança podem compartilhar localização." });
        return;
      }

      if (!isValidCoordinate(payload)) {
        ack({ ok: false, message: "Coordenadas inválidas." });
        return;
      }

      try {
        sharing = true;
        if (!sharingSockets.has(userId)) sharingSockets.set(userId, new Set());
        sharingSockets.get(userId).add(socket.id);

        const position = setCurrentPosition(userId, payload);
        ack({ ok: true, at: position.at.toISOString() });

        io.to(`watch:${userId}`).emit("location:changed", {
          userId,
          ...position,
          at: position.at.toISOString(),
        });

        await Promise.all([
          persistCurrentPosition(userId, position),
          saveIfNeeded(userId, position),
        ]);
      } catch (error) {
        console.error("[LOCATION UPDATE]", error);
      }
    });

    socket.on("location:watch", async (targetUserId) => {
      try {
        if (!mongoose.isValidObjectId(targetUserId)) {
          socket.emit("location:error", { message: "Identificador de usuário inválido." });
          return;
        }

        const currentViewer = await User.findById(userId).select("_id role children");
        const target = await User.findById(targetUserId).select("_id");

        if (!target || !currentViewer || !canViewLocation(currentViewer, target)) {
          socket.emit("location:error", { message: "Você não tem permissão para ver esta localização." });
          return;
        }

        const id = String(target._id);
        socket.join(`watch:${id}`);
        const position = await getLastKnownPosition(id);

        socket.emit("location:current", {
          userId: id,
          online: isSharing(id),
          position: position
            ? { ...position, at: new Date(position.at).toISOString() }
            : null,
        });
      } catch (error) {
        console.error("[LOCATION WATCH]", error);
        socket.emit("location:error", { message: "Erro ao acompanhar a localização." });
      }
    });

    socket.on("location:unwatch", (targetUserId) => {
      if (typeof targetUserId === "string") {
        socket.leave(`watch:${targetUserId}`);
      }
    });

    socket.on("location:stop", stopSharing);
    socket.on("disconnect", stopSharing);
  });
}

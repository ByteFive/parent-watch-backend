import { parseCookie } from "cookie";
import jwt from "jsonwebtoken";
import User from "../models/user.js";

const allowedOrigins = (process.env.CLIENT_ORIGIN || "")
  .split(",")
  .map((value) => value.trim().replace(/\/$/, ""))
  .filter(Boolean);

export async function socketAuth(socket, next) {
  try {
    const origin = socket.handshake.headers.origin?.replace(/\/$/, "");
    if (origin && !allowedOrigins.includes(origin)) {
      return next(new Error("Origem não permitida."));
    }

    const { token } = parseCookie(socket.handshake.headers.cookie || "");
    if (!token) return next(new Error("Não autenticado."));

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.userId);
    if (!user) return next(new Error("Não autenticado."));

    socket.data.user = user;
    return next();
  } catch (error) {
    if (!["JsonWebTokenError", "TokenExpiredError"].includes(error.name)) {
      console.error("[SOCKET AUTH]", error);
    }
    return next(new Error("Não autenticado."));
  }
}


import jwt from "jsonwebtoken";
import User from "../models/user.js";

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.token;

    if (!token) {
      return res.status(401).json({
        message: "Sessão não encontrada.",
      });
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(401).json({
        message: "Usuário não encontrado.",
      });
    }

    req.user = user;

    return next();
  } catch (error) {
    if (
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError"
    ) {
      return res.status(401).json({
        message: "Sessão inválida ou expirada.",
      });
    }

    console.error("[AUTH MIDDLEWARE]", error);

    return res.status(500).json({
      message: "Erro ao validar autenticação.",
    });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        message: "Você não tem permissão para acessar este recurso.",
      });
    }

    return next();
  };
}

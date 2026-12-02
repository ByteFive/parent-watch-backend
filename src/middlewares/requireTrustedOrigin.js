const allowedOrigins = (process.env.CLIENT_ORIGIN || "")
  .split(",")
  .map((value) => value.trim().replace(/\/$/, ""))
  .filter(Boolean);

export function requireTrustedOrigin(req, res, next) {
  const origin = req.get("origin")?.replace(/\/$/, "");

  // Navegadores enviam Origin em operações cross-origin. Rejeita origens desconhecidas.
  if (origin && !allowedOrigins.includes(origin)) {
    return res.status(403).json({ message: "Origem não permitida." });
  }

  return next();
}

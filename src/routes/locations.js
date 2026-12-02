import { Router } from "express";
import mongoose from "mongoose";
import User from "../models/user.js";
import { requireAuth } from "../middlewares/auth.js";
import { canViewLocation } from "../lib/permissions.js";
import {
  getLastKnownPosition,
  getLastLocations,
  isSharing,
} from "../services/locationService.js";

const router = Router();
router.use(requireAuth);

router.get("/:userId", async (req, res) => {
  const { userId } = req.params;

  if (!mongoose.isValidObjectId(userId)) {
    return res.status(400).json({ message: "Identificador de usuário inválido." });
  }

  try {
    const target = await User.findById(userId).select("_id");
    if (!target) {
      return res.status(404).json({ message: "Usuário não encontrado." });
    }

    if (!canViewLocation(req.user, target)) {
      return res.status(403).json({ message: "Você não tem permissão para ver esta localização." });
    }

    const [current, lastLocations] = await Promise.all([
      getLastKnownPosition(userId),
      getLastLocations(userId),
    ]);

    res.setHeader("Cache-Control", "no-store");
    return res.json({
      userId,
      online: isSharing(userId),
      current,
      lastLocations,
    });
  } catch (error) {
    console.error("[GET /locations/:userId]", error);
    return res.status(500).json({ message: "Erro ao buscar localizações." });
  }
});

export default router;

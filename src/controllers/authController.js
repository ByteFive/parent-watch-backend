
import User from "../models/user.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { createUniqueFamilyCode } from "../utils/FamilyCode.js";
import {
  normalizeCpf,
  isValidCpf,
  hashCpf,
} from "../lib/cpf.js";

const COOKIE_NAME = "token";

const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

const isProduction = process.env.NODE_ENV === "production";

const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? "none" : "lax",
  path: "/",
};

function publicUser(user) {
  return {
    id: user._id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role,
    familyCode: user.familyCode,
  };
}

function generateToken(userId) {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET não configurado.");
  }

  return jwt.sign(
    { userId: userId.toString() },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    ...cookieOptions,
    maxAge: SEVEN_DAYS,
  });
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, cookieOptions);
}

export async function register(req, res) {
  try {
    const firstName = String(req.body.firstName ?? "").trim();
    const lastName = String(req.body.lastName ?? "").trim();
    const email = String(req.body.email ?? "").trim().toLowerCase();
    const password = req.body.password;
    const role = req.body.role;
    const cpf = normalizeCpf(req.body.cpf);

    if (
      !firstName ||
      !lastName ||
      !email ||
      !password ||
      !cpf ||
      !role
    ) {
      return res.status(400).json({
        message: "Todos os campos obrigatórios devem ser preenchidos.",
      });
    }

    if (typeof password !== "string" || password.length < 8) {
      return res.status(400).json({
        message: "A senha deve possuir pelo menos 8 caracteres.",
      });
    }

    if (!["parent", "child"].includes(role)) {
      return res.status(400).json({
        message: "Perfil inválido.",
      });
    }

    if (!isValidCpf(cpf)) {
      return res.status(400).json({
        message: "CPF inválido.",
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        message: "Email inválido.",
      });
    }

    const cpfHash = hashCpf(cpf);

    const existingUser = await User.findOne({
      $or: [{ cpfHash }, { email }],
    });

    if (existingUser) {
      return res.status(409).json({
        message: "CPF ou email já cadastrado.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const userData = {
      firstName,
      lastName,
      email,
      cpfHash,
      password: hashedPassword,
      role,
    };

    if (role === "child") {
      userData.familyCode = await createUniqueFamilyCode();
    }

    const user = await User.create(userData);

    return res.status(201).json({
      message: "Usuário criado com sucesso.",
      user: publicUser(user),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "CPF ou email já cadastrado.",
      });
    }

    console.error("[AUTH REGISTER]", error);

    return res.status(500).json({
      message: "Erro interno do servidor.",
    });
  }
}

export async function login(req, res) {
  try {
    const cpf = normalizeCpf(req.body.cpf);
    const password = req.body.password;

    if (!cpf || typeof password !== "string" || !password) {
      return res.status(400).json({
        message: "CPF e senha são obrigatórios.",
      });
    }

    if (!isValidCpf(cpf)) {
      return res.status(400).json({
        message: "CPF ou senha inválidos.",
      });
    }

    const user = await User.findOne({
      cpfHash: hashCpf(cpf),
    }).select("+password");

    if (!user) {
      return res.status(401).json({
        message: "CPF ou senha inválidos.",
      });
    }

    const passwordIsValid = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordIsValid) {
      return res.status(401).json({
        message: "CPF ou senha inválidos.",
      });
    }

    const token = generateToken(user._id);

    setAuthCookie(res, token);

    res.setHeader("Cache-Control", "no-store");

    return res.status(200).json({
      message: "Login realizado com sucesso.",
      user: publicUser(user),
    });
  } catch (error) {
    console.error("[AUTH LOGIN]", error);

    return res.status(500).json({
      message: "Erro interno do servidor.",
    });
  }
}

export function logout(req, res) {
  clearAuthCookie(res);

  return res.status(204).send();
}

export function me(req, res) {
  if (!req.user) {
    return res.status(401).json({
      message: "Não autenticado.",
    });
  }

  res.setHeader("Cache-Control", "no-store");

  return res.status(200).json({
    user: publicUser(req.user),
  });
}

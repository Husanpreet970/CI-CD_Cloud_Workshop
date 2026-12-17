
import express from "express";
import {
  registerAdmin,
  loginAdmin,
} from "../controllers/authController.js";

const router = express.Router();

// First admin registration (protected by setup key)
router.post("/register", registerAdmin);

// Admin login
router.post("/login", loginAdmin);

export default router;

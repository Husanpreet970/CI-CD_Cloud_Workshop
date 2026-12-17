import { Router } from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
  listStudents,
  getStudent,
  createStudent,
  updateStudent,
  deleteStudent,
} from "../controllers/studentController.js";

const router = Router();

// Student records are personal data: every route requires an admin token.
router.use(authMiddleware);

router.get("/", listStudents);
router.get("/:id", getStudent);
router.post("/", createStudent);
router.put("/:id", updateStudent);
router.delete("/:id", deleteStudent);

export default router;

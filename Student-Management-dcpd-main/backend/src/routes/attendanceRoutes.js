import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
    markAttendance,
    getAttendanceByDate
} from "../controllers/attendanceController.js";

const router = express.Router();

router.post("/", authMiddleware, markAttendance);

router.get("/", authMiddleware, getAttendanceByDate);

export default router;

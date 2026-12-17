import mongoose from "mongoose";
import Student from "../models/Student.js";

// Only these fields can be written by clients (prevents mass assignment).
const FIELDS = ["studentId", "name", "email", "course", "marks"];

const pick = (body = {}) =>
  Object.fromEntries(FIELDS.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Turns Mongoose / Mongo errors into proper HTTP responses.
function handleError(res, error) {
  if (error.name === "ValidationError") {
    return res.status(400).json({
      message: Object.values(error.errors).map((e) => e.message).join(", "),
    });
  }
  if (error.code === 11000) {
    const field = Object.keys(error.keyPattern || {})[0] || "field";
    return res.status(409).json({ message: `A student with this ${field} already exists` });
  }
  if (error.name === "CastError") {
    return res.status(400).json({ message: `Invalid value for ${error.path}` });
  }
  console.error(error);
  return res.status(500).json({ message: "Internal server error" });
}

const validId = (id) => mongoose.isValidObjectId(id);

export const createStudent = async (req, res) => {
  try {
    const student = await Student.create(pick(req.body));
    res.status(201).json({ message: "Student added successfully", student });
  } catch (error) {
    handleError(res, error);
  }
};

export const listStudents = async (req, res) => {
  try {
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const filter = search
      ? {
          $or: ["studentId", "name", "email", "course"].map((f) => ({
            [f]: { $regex: escapeRegex(search), $options: "i" },
          })),
        }
      : {};
    const students = await Student.find(filter).sort({ createdAt: -1 });
    res.status(200).json(students);
  } catch (error) {
    handleError(res, error);
  }
};

export const getStudent = async (req, res) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: "Invalid student id" });
    const student = await Student.findById(req.params.id);
    if (!student) return res.status(404).json({ message: "Student not found" });
    res.status(200).json(student);
  } catch (error) {
    handleError(res, error);
  }
};

export const updateStudent = async (req, res) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: "Invalid student id" });
    const student = await Student.findByIdAndUpdate(req.params.id, pick(req.body), {
      new: true,
      runValidators: true,
    });
    if (!student) return res.status(404).json({ message: "Student not found" });
    res.status(200).json({ message: "Student updated successfully", student });
  } catch (error) {
    handleError(res, error);
  }
};

export const deleteStudent = async (req, res) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: "Invalid student id" });
    const student = await Student.findByIdAndDelete(req.params.id);
    if (!student) return res.status(404).json({ message: "Student not found" });
    res.status(200).json({ message: "Student deleted successfully" });
  } catch (error) {
    handleError(res, error);
  }
};

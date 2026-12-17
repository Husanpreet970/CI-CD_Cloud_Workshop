
import Attendance from "../models/Attendance.js";
import Student from "../models/Student.js";

// Mark attendance for multiple students
export const markAttendance = async (req, res) => {
  try {
    const { date, records } = req.body;

    if (!date || !Array.isArray(records) || records.length === 0) {
      return res.status(400).json({
        message: "Date and attendance records are required",
      });
    }

    const attendanceDate = new Date(date);

    if (Number.isNaN(attendanceDate.getTime())) {
      return res.status(400).json({ message: "Invalid date" });
    }

    const operations = [];

    for (const record of records) {
      if (
        !record.studentId ||
        !["Present", "Absent"].includes(record.status)
      ) {
        return res.status(400).json({
          message: "Each record needs a studentId and valid status",
        });
      }

      const studentExists = await Student.exists({
        _id: record.studentId,
      });

      if (!studentExists) {
        return res.status(400).json({
          message: `Student not found: ${record.studentId}`,
        });
      }

      operations.push({
        updateOne: {
          filter: {
            student: record.studentId,
            date: attendanceDate,
          },
          update: {
            $set: {
              status: record.status,
              markedBy: req.admin.id,
            },
          },
          upsert: true,
        },
      });
    }

    await Attendance.bulkWrite(operations);

    res.status(200).json({
      message: "Attendance saved successfully",
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get attendance for a particular date
export const getAttendanceByDate = async (req, res) => {
  try {
    const { date } = req.query;

    if (!date || Number.isNaN(new Date(date).getTime())) {
      return res.status(400).json({ message: "A valid date is required" });
    }

    const start = new Date(`${date}T00:00:00.000Z`);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);

    const attendance = await Attendance.find({
      date: { $gte: start, $lt: end },
    }).populate("student", "name studentId course marks");

    res.status(200).json(attendance);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

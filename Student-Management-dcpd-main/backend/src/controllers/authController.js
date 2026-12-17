

import Admin from "../models/Admin.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

// 1. Register Admin - Requires Setup Key
export const registerAdmin = async (req, res) => {
    try {
        const { username, password, setupKey } = req.body;

        // Verify Admin Setup Key
        if (
            !process.env.ADMIN_SETUP_KEY ||
            setupKey !== process.env.ADMIN_SETUP_KEY
        ) {
            return res.status(403).json({
                message: "Invalid Admin setup key"
            });
        }

        // Validate input
        if (!username || !password || password.length < 12) {
            return res.status(400).json({
                message: "Username and a password of at least 12 characters are required"
            });
        }

        // Check existing Admin
        const existingAdmin = await Admin.findOne({
            username: username.trim()
        });

        if (existingAdmin) {
            return res.status(409).json({
                message: "Admin already exists"
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 12);

        // Create Admin
        const admin = await Admin.create({
            username: username.trim(),
            password: hashedPassword
        });

        res.status(201).json({
            message: "Admin registered successfully",
            id: admin._id
        });

    } catch (error) {
        res.status(500).json({
            message: "Admin registration failed"
        });
    }
};


// 2. Admin Login
export const loginAdmin = async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({
                message: "Username and password are required"
            });
        }

        // Find Admin
        const admin = await Admin.findOne({
            username: username.trim()
        });

        // Verify password
        if (!admin || !(await bcrypt.compare(password, admin.password))) {
            return res.status(401).json({
                message: "Invalid username or password"
            });
        }

        // Verify JWT configuration
        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                message: "Authentication configuration is missing"
            });
        }

        // Generate JWT token
        const token = jwt.sign(
            {
                id: admin._id,
                username: admin.username
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "1h"
            }
        );

        res.status(200).json({
            message: "Login successful",
            token,
            admin: {
                id: admin._id,
                username: admin.username
            }
        });

    } catch (error) {
        res.status(500).json({
            message: "Login failed"
        });
    }
};

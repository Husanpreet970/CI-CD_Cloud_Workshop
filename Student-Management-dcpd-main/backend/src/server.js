import dotenv from "dotenv";
import mongoose from "mongoose";

dotenv.config(); // local development only; in the cloud real env vars are used

const { default: app } = await import("./app.js");

const PORT = process.env.PORT || 5000;
const { MONGO_URI, JWT_SECRET } = process.env;

async function startServer() {
  try {
    if (!MONGO_URI) throw new Error("MONGO_URI environment variable is not set");
    if (!JWT_SECRET) throw new Error("JWT_SECRET environment variable is not set");

    await mongoose.connect(MONGO_URI);
    console.log("MongoDB connected successfully");

    const server = app.listen(PORT, "0.0.0.0", () =>
      console.log(`Server running on port ${PORT}`)
    );

    // Graceful shutdown (Cloud Run sends SIGTERM).
    process.on("SIGTERM", () => {
      server.close(() => mongoose.connection.close().then(() => process.exit(0)));
    });
  } catch (error) {
    console.error("Backend error:", error.message);
    process.exit(1);
  }
}

startServer();

import dotenv from "dotenv";
dotenv.config();

console.log("DATABASE_URL configurada:", process.env.DATABASE_URL ? "SÍ (empieza con " + process.env.DATABASE_URL.substring(0, 10) + "...)" : "NO");

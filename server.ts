import mysql from "mysql2/promise";
import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  // API Routes
  app.get("/api/dashboard", async (req, res) => {
    try {
      let dbUrl = process.env.DATABASE_URL;

      if (!dbUrl) {
        return res.json({ 
          status: "warning", 
          message: "DATABASE_URL no configurada.",
          dbConnected: false 
        });
      }

      // Sanitización
      dbUrl = dbUrl.replace(/^Base_URL:\s*/i, "").trim();
      if (!dbUrl.includes("://")) dbUrl = "mysql://" + dbUrl;

      // Crear un pool temporal para esta petición (o podrías tener uno global)
      // DigitalOcean requiere SSL. Forzamos rejectUnauthorized: false para evitar errores de certificado
      const pool = mysql.createPool({
        uri: dbUrl,
        ssl: {
          rejectUnauthorized: false
        },
        connectTimeout: 10000, // 10 segundos de timeout
        waitForConnections: true,
        connectionLimit: 1
      });

      // 1. Probar conexión
      const [timeResult] = await pool.query('SELECT NOW() as current_time');
      
      // 2. Descubrir tablas
      const [tablesResult] = await pool.query('SHOW TABLES');
      const tables = (tablesResult as any[]).map(row => Object.values(row)[0]);

      await pool.end();

      res.json({ 
        status: "success", 
        message: "¡Conexión exitosa con DigitalOcean!",
        dbConnected: true,
        serverTime: (timeResult as any)[0].current_time,
        availableTables: tables
      });
    } catch (error: any) {
      console.error("Error en MySQL:", error);
      
      let friendlyMessage = "Error al conectar con DigitalOcean.";
      if (error.code === 'ETIMEDOUT') {
        friendlyMessage = "CONEXIÓN BLOQUEADA: Por favor, añade '0.0.0.0/0' a los 'Trusted Sources' en el panel de DigitalOcean.";
      } else if (error.code === 'ER_ACCESS_DENIED_ERROR') {
        friendlyMessage = "USUARIO/PASSWORD INCORRECTO: Revisa tus credenciales.";
      }

      res.status(500).json({ 
        status: "error",
        error: friendlyMessage,
        details: error.message,
        code: error.code
      });
    }
  });

  // Vite middleware
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Servidor QEBooh (MySQL) corriendo en http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Error al iniciar el servidor:", err);
});

import mysql from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

async function discover() {
  const dbConfig = process.env.DATABASE_URL;
  if (!dbConfig) {
    console.log("DATABASE_URL no encontrada");
    return;
  }

  try {
    console.log("Conectando a MySQL...");
    const connection = await mysql.createConnection(dbConfig);
    
    console.log("--- TABLAS ENCONTRADAS ---");
    const [tablesResult] = await connection.query('SHOW TABLES');
    const tables = (tablesResult as any[]).map(row => Object.values(row)[0]);
    
    for (const tableName of tables) {
      console.log(`\nTabla: ${tableName}`);
      const [columnsResult] = await connection.query(`DESCRIBE ${tableName}`);
      (columnsResult as any[]).forEach(c => {
        console.log(`  - ${c.Field} (${c.Type})`);
      });
    }
    
    await connection.end();
  } catch (err) {
    console.error("Error al conectar:", err.message);
  }
}

discover();

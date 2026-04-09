import mysql from "mysql2/promise";

async function discover() {
  // Extraemos los componentes de la URL manualmente para configurar SSL correctamente
  const config = {
    host: 'qeb-mysql-prod-do-user-32408772-0.g.db.ondigitalocean.com',
    port: 25060,
    user: 'bi_user',
    password: 'QEB_BI_2026!secure',
    database: 'u658050396_QEB',
    ssl: {
      rejectUnauthorized: false
    }
  };

  try {
    console.log("Conectando a MySQL con configuración SSL...");
    const connection = await mysql.createConnection(config);
    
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

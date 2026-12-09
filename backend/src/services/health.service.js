const { getPool } = require("../config/database");

const checkHealth = async () => {
    const timestamp = new Date().toISOString();

    try {
        const pool = await getPool();
        const result = await pool.request().query("SELECT DB_NAME() AS databaseName, 1 AS ok");
        const row = result.recordset[0];

        return {
            healthy: true,
            status: "OK",
            timestamp,
            server: {
                status: "UP",
                uptimeSeconds: Math.floor(process.uptime())
            },
            database: {
                status: "CONNECTED",
                name: row?.databaseName || process.env.DB_DATABASE
            }
        };
    } catch (error) {
        return {
            healthy: false,
            status: "ERROR",
            timestamp,
            server: {
                status: "UP",
                uptimeSeconds: Math.floor(process.uptime())
            },
            database: {
                status: "DISCONNECTED",
                name: process.env.DB_DATABASE || null,
                error: error.message
            }
        };
    }
};

module.exports = { checkHealth };

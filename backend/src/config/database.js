const sql = require("mssql");
require("dotenv").config();

const requiredEnvVars = ["DB_USER", "DB_PASSWORD", "DB_SERVER", "DB_DATABASE"];

const validateDbEnv = () => {
    const missing = requiredEnvVars.filter((key) => !process.env[key]);
    if (missing.length > 0) {
        throw new Error(`Missing required database environment variables: ${missing.join(", ")}`);
    }
};

const buildDbConfig = () => {
    validateDbEnv();

    const options = {
        encrypt: false,
        trustServerCertificate: true
    };

    const dbConfig = {
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        server: process.env.DB_SERVER,
        database: process.env.DB_DATABASE,
        connectionTimeout: 5000,
        requestTimeout: 5000,
        options,
        pool: {
            max: 10,
            min: 0,
            idleTimeoutMillis: 30000
        }
    };

    if (process.env.DB_PORT) {
        dbConfig.port = Number(process.env.DB_PORT);
    } else if (process.env.DB_INSTANCE) {
        options.instanceName = process.env.DB_INSTANCE;
    }

    return dbConfig;
};

let poolPromise = null;

const getPool = async () => {
    if (!poolPromise) {
        const config = buildDbConfig();
        poolPromise = new sql.ConnectionPool(config)
            .connect()
            .then((pool) => {
                pool.on("error", (err) => {
                    console.error("SQL Server pool error:", err.message);
                    poolPromise = null;
                });
                return pool;
            })
            .catch((error) => {
                poolPromise = null;
                throw error;
            });
    }
    return poolPromise;
};

const connectDB = async () => {
    try {
        const pool = await getPool();
        console.log(`SQL Server connected successfully to database "${process.env.DB_DATABASE}".`);
        return pool;
    } catch (error) {
        console.error("Database connection failed:", error.message);
        throw error;
    }
};

module.exports = { sql, getPool, connectDB };

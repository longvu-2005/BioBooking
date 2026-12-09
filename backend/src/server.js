require("dotenv").config();
const app = require("./app");
const { connectDB } = require("./config/database");

const PORT = process.env.PORT || 5000;

const startServer = () => {
    app.listen(PORT, async () => {
        console.log(`Server is running on http://localhost:${PORT}`);

        try {
            await connectDB();
        } catch (error) {
            console.error("Server started without an active database connection. Check .env and SQL Server status.");
        }
    });
};

startServer();

import { startServer } from "./server.js";
void startServer().catch(error => {
    console.error("Failed to start server:", error);
    process.exit(1);
});
//# sourceMappingURL=index.js.map
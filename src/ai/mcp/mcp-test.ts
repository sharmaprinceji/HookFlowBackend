import { createUserMcpClient } from "./mcp-client.js";

async function testMcpConnection() {
    // Use a valid MongoDB ObjectId format for this test.
    const userId = "507f1f77bcf86cd799439011";

    const { client, close } = await createUserMcpClient(userId);

    try {
        const result = await client.listTools();

        console.log("Available MCP tools:");

        for (const tool of result.tools) {
            console.log(`- ${tool.name}: ${tool.description}`);
        }
    } finally {
        await close();
    }
}

testMcpConnection().catch((error: unknown) => {
    console.error("MCP test failed:", error);
    process.exitCode = 1;
});
import { Client } from "@modelcontextprotocol/client";
import { InMemoryTransport } from "@modelcontextprotocol/server";

import { createUserMcpServer } from "./mcp-server.js";

export async function createUserMcpClient(userId: string) {
    const server = createUserMcpServer(userId);

    // Create a connected pair of in-memory transports.
    const [clientTransport, serverTransport] =
        InMemoryTransport.createLinkedPair();

    const client = new Client({
        name: "hookflow-ai-agent",
        version: "1.0.0",
    });

    // Connect the MCP server and client.
    await server.connect(serverTransport);
    await client.connect(clientTransport);

    return {
        client,
        close: async () => {
            await client.close();
            await server.close();
        },
    };
}
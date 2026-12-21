import { McpServer } from "@modelcontextprotocol/server";

import { registerDeliveryTools } from "../tools/delivery.tools.js";

/**
 * Creates an MCP server for one authenticated HookFlow user.
 *
 * The userId must come from the authenticated backend request,
 * never from the AI model.
 */
export function createUserMcpServer(userId: string): McpServer {
    const server = new McpServer({
        name: "hookflow-mcp-server",
        version: "1.0.0",
    });

    registerDeliveryTools(server, userId);

    return server;
}
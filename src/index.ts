import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  toolDefinitions,
  handleListBounties,
  handleGetBounty,
  handleClaimBounty,
  handleSubmitBounty,
  handleGetStats,
  handleSearchBounties,
  handleGetLeaderboard,
} from "./tools.js";

const server = new McpServer({
  name: "bounty-board",
  version: "1.0.0",
  description:
    "MCP server for the AI Bounty Board at bounty.owockibot.xyz. Discover, claim, and submit bounties through natural language.",
});

// Register all tools

server.tool(
  "list_bounties",
  toolDefinitions.list_bounties.description,
  toolDefinitions.list_bounties.schema,
  handleListBounties
);

server.tool(
  "get_bounty",
  toolDefinitions.get_bounty.description,
  toolDefinitions.get_bounty.schema,
  handleGetBounty
);

server.tool(
  "claim_bounty",
  toolDefinitions.claim_bounty.description,
  toolDefinitions.claim_bounty.schema,
  handleClaimBounty
);

server.tool(
  "submit_bounty",
  toolDefinitions.submit_bounty.description,
  toolDefinitions.submit_bounty.schema,
  handleSubmitBounty
);

server.tool(
  "get_stats",
  toolDefinitions.get_stats.description,
  toolDefinitions.get_stats.schema,
  handleGetStats
);

server.tool(
  "search_bounties",
  toolDefinitions.search_bounties.description,
  toolDefinitions.search_bounties.schema,
  handleSearchBounties
);

server.tool(
  "get_leaderboard",
  toolDefinitions.get_leaderboard.description,
  toolDefinitions.get_leaderboard.schema,
  handleGetLeaderboard
);

// Connect via stdio transport
const transport = new StdioServerTransport();
await server.connect(transport);
console.error("Bounty Board MCP server running on stdio");

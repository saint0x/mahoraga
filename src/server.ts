import "dotenv/config";
import express from "express";
import cors from "cors";
import cron from "node-cron";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import { createLocalEnv } from "./env.local";
import { handleCronEvent } from "./jobs/cron";
import { MahoragaMcpAgent } from "./mcp/agent";
import { TradingAgentService } from "./services/trading-agent";

const env = createLocalEnv();
const app = express();

app.use(cors());
app.use((req, res, next) => {
  if (req.path === "/mcp/messages") return next();
  express.json()(req, res, next);
});

// ============================================================================
// Trading Agent Service (replaces TradingAgentDO)
// ============================================================================

const tradingAgent = new TradingAgentService(env);

// ============================================================================
// MCP SSE Transport
// ============================================================================

const transports = new Map<string, SSEServerTransport>();

app.get("/mcp", async (_req, res) => {
  const transport = new SSEServerTransport("/mcp/messages", res);
  const sessionId = transport.sessionId;
  transports.set(sessionId, transport);

  const agent = new MahoragaMcpAgent(env);
  await agent.init();
  await agent.server.connect(transport);

  transport.onclose = () => {
    transports.delete(sessionId);
  };
});

app.post("/mcp/messages", async (req, res) => {
  const sessionId = req.query.sessionId as string;
  const transport = transports.get(sessionId);
  if (!transport) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  await transport.handlePostMessage(req, res);
});

// ============================================================================
// Routes
// ============================================================================

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    environment: env.ENVIRONMENT,
  });
});

app.get("/", (_req, res) => {
  res.json({
    name: "mahoraga",
    version: "0.1.0",
    description: "Local Node.js MCP server for autonomous stock trading",
    endpoints: {
      health: "/health",
      mcp_sse: "/mcp",
      mcp_messages: "/mcp/messages",
      agent: "/agent/*",
    },
  });
});

// Agent routes
app.all("/agent/*", async (req, res) => {
  const path = req.path.replace("/agent", "") || "/status";
  try {
    const result = await tradingAgent.handleRequest(path, req.method, req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: String(error) });
  }
});

// ============================================================================
// Cron Jobs (replaces wrangler.toml triggers)
// ============================================================================

cron.schedule("*/5 13-20 * * 1-5", () => {
  handleCronEvent("*/5 13-20 * * 1-5", env).catch(console.error);
});
cron.schedule("0 14 * * 1-5", () => {
  handleCronEvent("0 14 * * 1-5", env).catch(console.error);
});
cron.schedule("30 21 * * 1-5", () => {
  handleCronEvent("30 21 * * 1-5", env).catch(console.error);
});
cron.schedule("0 5 * * *", () => {
  handleCronEvent("0 5 * * *", env).catch(console.error);
});
cron.schedule("0 * * * *", () => {
  handleCronEvent("0 * * * *", env).catch(console.error);
});

// ============================================================================
// Start
// ============================================================================

const PORT = parseInt(process.env.PORT ?? "8787", 10);

app.listen(PORT, () => {
  console.log(`Mahoraga MCP server running on http://localhost:${PORT}`);
  console.log(`  Health:  http://localhost:${PORT}/health`);
  console.log(`  MCP SSE: http://localhost:${PORT}/mcp`);
  console.log(`  Agent:   http://localhost:${PORT}/agent/status`);
});

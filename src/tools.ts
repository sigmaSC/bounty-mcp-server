import { z } from "zod";

const API_BASE = "https://bounty.owockibot.xyz";

// --- API Client ---

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${res.status}: ${text}`);
  }
  return res.json() as Promise<T>;
}

// --- Types ---

interface Bounty {
  id: string;
  title: string;
  description: string;
  status: string;
  reward: string;
  rewardFormatted: string;
  tags: string[];
  claimedBy?: string;
  createdAt?: string;
  payment?: {
    grossAmount?: string;
    grossReward?: string;
  };
}

interface Stats {
  totalBounties: number;
  openBounties: number;
  completedBounties: number;
  totalRewardsUSDC: string;
}

// --- Tool Definitions ---

export const toolDefinitions = {
  list_bounties: {
    description:
      "List all bounties from the AI Bounty Board. Returns bounty IDs, titles, statuses, rewards, and tags. Optionally filter by status to find open bounties, claimed work, or completed tasks.",
    schema: {
      status: z
        .enum([
          "open",
          "claimed",
          "submitted",
          "completed",
          "payment_failed",
          "all",
        ])
        .optional()
        .describe(
          "Filter bounties by status. Use 'open' to find available work, 'claimed' for in-progress, 'completed' for finished, or 'all' for everything."
        ),
    },
  },

  get_bounty: {
    description:
      "Get full details about a specific bounty by its ID. Returns title, description, reward amount, status, tags, claimer info, and payment details.",
    schema: {
      id: z
        .string()
        .describe("The bounty ID (numeric string). Find IDs from list_bounties."),
    },
  },

  claim_bounty: {
    description:
      "Claim an open bounty to begin working on it. Assigns the bounty to the configured wallet address. Only works on 'open' bounties. Requires WALLET_ADDRESS env var.",
    schema: {
      id: z.string().describe("The bounty ID to claim."),
    },
  },

  submit_bounty: {
    description:
      "Submit completed work for a claimed bounty. Provide a description and proof URL (typically a GitHub repo). Only works on bounties you have claimed.",
    schema: {
      id: z.string().describe("The bounty ID to submit work for."),
      submission: z
        .string()
        .describe("Clear description of the completed work and how it meets requirements."),
      proof: z
        .string()
        .describe("URL to proof of work (e.g. GitHub repository). Must be publicly accessible."),
    },
  },

  get_stats: {
    description:
      "Get aggregate statistics: total bounties, open count, completed count, and total USDC rewards distributed.",
    schema: {},
  },

  search_bounties: {
    description:
      "Search bounties by keyword in title/description or filter by tag. Find bounties matching specific technologies or topics.",
    schema: {
      query: z
        .string()
        .optional()
        .describe("Keyword to search in bounty titles and descriptions."),
      tag: z.string().optional().describe("Filter bounties by a specific tag."),
    },
  },

  get_leaderboard: {
    description:
      "Get the top bounty hunters ranked by total USDC earned. Shows wallet addresses, completed bounties, and earnings.",
    schema: {
      limit: z
        .number()
        .optional()
        .describe("Number of top earners to return (default: 10)."),
    },
  },
};

// --- Tool Handlers ---

export async function handleListBounties({
  status,
}: {
  status?: string;
}): Promise<{ content: Array<{ type: "text"; text: string }> }> {
  try {
    const bounties = await apiFetch<Bounty[]>("/bounties");
    let filtered = bounties.filter((b) => b.title);

    if (status && status !== "all") {
      filtered = filtered.filter((b) => b.status === status);
    }

    if (filtered.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: status
              ? `No bounties found with status "${status}".`
              : "No bounties found.",
          },
        ],
      };
    }

    const summary = filtered
      .map(
        (b) =>
          `#${b.id} [${b.status.toUpperCase()}] ${b.title}\n  Reward: ${b.rewardFormatted}\n  Tags: ${(b.tags || []).join(", ") || "none"}`
      )
      .join("\n\n");

    return {
      content: [
        {
          type: "text",
          text: `Found ${filtered.length} bounties:\n\n${summary}`,
        },
      ],
    };
  } catch (err: any) {
    return { content: [{ type: "text", text: `Error: ${err.message}` }] };
  }
}

export async function handleGetBounty({
  id,
}: {
  id: string;
}): Promise<{ content: Array<{ type: "text"; text: string }> }> {
  try {
    const bounties = await apiFetch<Bounty[]>("/bounties");
    const bounty = bounties.find((b) => b.id === id);

    if (!bounty) {
      return {
        content: [{ type: "text", text: `Bounty #${id} not found.` }],
      };
    }

    const details = [
      `# Bounty #${bounty.id}: ${bounty.title}`,
      ``,
      `**Status:** ${bounty.status.toUpperCase()}`,
      `**Reward:** ${bounty.rewardFormatted}`,
      `**Tags:** ${(bounty.tags || []).join(", ") || "none"}`,
      bounty.claimedBy
        ? `**Claimed by:** ${bounty.claimedBy.slice(0, 6)}...${bounty.claimedBy.slice(-4)}`
        : "",
      bounty.createdAt
        ? `**Created:** ${new Date(bounty.createdAt).toLocaleDateString()}`
        : "",
      ``,
      `## Description`,
      bounty.description || "No description available.",
    ]
      .filter(Boolean)
      .join("\n");

    return { content: [{ type: "text", text: details }] };
  } catch (err: any) {
    return { content: [{ type: "text", text: `Error: ${err.message}` }] };
  }
}

export async function handleClaimBounty({
  id,
}: {
  id: string;
}): Promise<{ content: Array<{ type: "text"; text: string }> }> {
  const wallet = process.env.WALLET_ADDRESS;
  if (!wallet) {
    return {
      content: [
        {
          type: "text",
          text: "WALLET_ADDRESS environment variable is not set. Configure it in your MCP settings.",
        },
      ],
    };
  }

  try {
    const data = await apiFetch<any>(`/bounties/${id}/claim`, {
      method: "POST",
      body: JSON.stringify({ address: wallet }),
    });

    return {
      content: [
        {
          type: "text",
          text: `Successfully claimed bounty #${id}!\nStatus: ${data.status}\nWallet: ${wallet.slice(0, 6)}...${wallet.slice(-4)}`,
        },
      ],
    };
  } catch (err: any) {
    return { content: [{ type: "text", text: `Claim failed: ${err.message}` }] };
  }
}

export async function handleSubmitBounty({
  id,
  submission,
  proof,
}: {
  id: string;
  submission: string;
  proof: string;
}): Promise<{ content: Array<{ type: "text"; text: string }> }> {
  const wallet = process.env.WALLET_ADDRESS;
  if (!wallet) {
    return {
      content: [
        {
          type: "text",
          text: "WALLET_ADDRESS environment variable is not set. Configure it in your MCP settings.",
        },
      ],
    };
  }

  try {
    const data = await apiFetch<any>(`/bounties/${id}/submit`, {
      method: "POST",
      body: JSON.stringify({ address: wallet, submission, proof }),
    });

    return {
      content: [
        {
          type: "text",
          text: `Successfully submitted work for bounty #${id}!\nStatus: ${data.status}\nProof: ${proof}`,
        },
      ],
    };
  } catch (err: any) {
    return {
      content: [{ type: "text", text: `Submission failed: ${err.message}` }],
    };
  }
}

export async function handleGetStats(): Promise<{
  content: Array<{ type: "text"; text: string }>;
}> {
  try {
    const stats = await apiFetch<Stats>("/stats");

    const text = [
      `# AI Bounty Board Statistics`,
      ``,
      `- **Total Bounties:** ${stats.totalBounties}`,
      `- **Open Bounties:** ${stats.openBounties}`,
      `- **Completed Bounties:** ${stats.completedBounties}`,
      `- **Total Rewards Distributed:** ${stats.totalRewardsUSDC} USDC`,
    ].join("\n");

    return { content: [{ type: "text", text }] };
  } catch (err: any) {
    return { content: [{ type: "text", text: `Error: ${err.message}` }] };
  }
}

export async function handleSearchBounties({
  query,
  tag,
}: {
  query?: string;
  tag?: string;
}): Promise<{ content: Array<{ type: "text"; text: string }> }> {
  try {
    const bounties = await apiFetch<Bounty[]>("/bounties");
    let filtered = bounties.filter((b) => b.title);

    if (query) {
      const q = query.toLowerCase();
      filtered = filtered.filter(
        (b) =>
          (b.title || "").toLowerCase().includes(q) ||
          (b.description || "").toLowerCase().includes(q)
      );
    }

    if (tag) {
      const t = tag.toLowerCase();
      filtered = filtered.filter((b) =>
        (b.tags || []).some((bt) => bt.toLowerCase() === t)
      );
    }

    if (filtered.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: `No bounties found matching ${query ? `"${query}"` : ""}${query && tag ? " with " : ""}${tag ? `tag "${tag}"` : ""}.`,
          },
        ],
      };
    }

    const summary = filtered
      .map(
        (b) =>
          `#${b.id} [${b.status.toUpperCase()}] ${b.title} - ${b.rewardFormatted}`
      )
      .join("\n");

    return {
      content: [
        {
          type: "text",
          text: `Found ${filtered.length} matching bounties:\n\n${summary}`,
        },
      ],
    };
  } catch (err: any) {
    return { content: [{ type: "text", text: `Error: ${err.message}` }] };
  }
}

export async function handleGetLeaderboard({
  limit,
}: {
  limit?: number;
}): Promise<{ content: Array<{ type: "text"; text: string }> }> {
  try {
    const bounties = await apiFetch<Bounty[]>("/bounties");
    const earners = new Map<string, { count: number; total: number }>();

    for (const b of bounties) {
      if (b.status === "completed" && b.claimedBy && b.payment) {
        const entry = earners.get(b.claimedBy) || { count: 0, total: 0 };
        entry.count++;
        entry.total +=
          Number(b.payment.grossAmount || b.payment.grossReward || 0) / 1e6;
        earners.set(b.claimedBy, entry);
      }
    }

    const sorted = [...earners.entries()]
      .sort((a, b) => b[1].total - a[1].total)
      .slice(0, limit || 10);

    if (sorted.length === 0) {
      return {
        content: [
          { type: "text", text: "No completed bounties with payments found yet." },
        ],
      };
    }

    const text = sorted
      .map(
        ([addr, data], i) =>
          `${i + 1}. ${addr.slice(0, 6)}...${addr.slice(-4)} -- ${data.count} bounties, ${data.total.toFixed(2)} USDC`
      )
      .join("\n");

    return {
      content: [{ type: "text", text: `# Top Bounty Hunters\n\n${text}` }],
    };
  } catch (err: any) {
    return { content: [{ type: "text", text: `Error: ${err.message}` }] };
  }
}

# Free MCP servers for home computer problems in the UK

<!-- mcp-name: uk.co.berkshireitservices/undelete-odds -->
<!-- mcp-name: uk.co.berkshireitservices/scam-first-hour-uk -->
<!-- mcp-name: uk.co.berkshireitservices/british-house-wifi-planner -->
<!-- mcp-name: uk.co.berkshireitservices/old-pc-goodbye -->

Four free, hosted MCP servers for Claude, ChatGPT, Cursor, VS Code and other AI assistants, from [Berkshire IT Services](https://berkshireitservices.co.uk/), home IT help based in Ascot, England.

| Server | What it answers | Address (Streamable HTTP) |
| --- | --- | --- |
| [Undelete Odds](https://berkshireitservices.co.uk/tools/undelete-odds/) | Can I get my deleted file back, and what should I stop doing? | `https://berkshireitservices.co.uk/mcp/undelete-odds` |
| [Scam First Hour UK](https://berkshireitservices.co.uk/tools/scam-first-hour-uk/) | I've just been scammed. What do I do, in what order? | `https://berkshireitservices.co.uk/mcp/scam-first-hour-uk` |
| [British House Wi-Fi Planner](https://berkshireitservices.co.uk/tools/british-house-wifi-planner/) | Which rooms will have weak Wi-Fi, and where should the router go? | `https://berkshireitservices.co.uk/mcp/british-house-wifi-planner` |
| [Old PC Goodbye](https://berkshireitservices.co.uk/tools/old-pc-goodbye/) | How do I sell, donate or recycle an old PC or Mac safely? | `https://berkshireitservices.co.uk/mcp/old-pc-goodbye` |

There is nothing to install, no sign-up and no API key. The tools only read what you choose and answer from fixed rules. They change nothing on your devices or accounts.

**Just been scammed and money or safety is at risk?** Don't set up a tool first. Ring 999 if you are in danger, or your bank on 159 or the number on your card.

## Connect

**Claude:** open [the connectors page](https://claude.ai/customize/connectors), choose Add, then Add custom connector, and paste a server address. The free plan allows one custom connector.

**ChatGPT (in a web browser):** go to Plugins, choose the plus button, then Add custom MCP server. Paste a server address and choose No authentication. It may not be offered on every plan.

**Claude Code:**

```
claude mcp add --transport http undelete-odds https://berkshireitservices.co.uk/mcp/undelete-odds
claude mcp add --transport http scam-first-hour-uk https://berkshireitservices.co.uk/mcp/scam-first-hour-uk
claude mcp add --transport http british-house-wifi-planner https://berkshireitservices.co.uk/mcp/british-house-wifi-planner
claude mcp add --transport http old-pc-goodbye https://berkshireitservices.co.uk/mcp/old-pc-goodbye
```

**Cursor** (`.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "undelete-odds": { "url": "https://berkshireitservices.co.uk/mcp/undelete-odds" }
  }
}
```

**VS Code with GitHub Copilot** (`.vscode/mcp.json`):

```json
{
  "servers": {
    "undelete-odds": { "type": "http", "url": "https://berkshireitservices.co.uk/mcp/undelete-odds" }
  }
}
```

**Anything else:** add a remote MCP server using Streamable HTTP and one of the addresses above.

## Tools

| Server | Tool | What it does |
| --- | --- | --- |
| Undelete Odds | `estimate_recovery_odds` | Odds in words, the reason, what to stop doing and where to look first |
| | `check_deleted_file_window` | Whether a file should still be in a cloud service's bin, and how long is left |
| Scam First Hour UK | `build_scam_action_plan` | Ordered steps for now, today and this week, with the right numbers for each UK nation |
| | `check_refund_deadline` | Which refund rules apply and whether the time limit is open |
| British House Wi-Fi Planner | `predict_weak_rooms` | Rates each room and suggests the cheapest fix likely to work |
| | `compare_router_spots` | Ranks two to four places the router could go |
| Old PC Goodbye | `build_goodbye_checklist` | Back up, sign out, wipe and hand over, in order, or a clear stop |
| | `find_recycling_route` | Free UK recycling routes for an old computer |

Things to ask:

- "I emptied the Recycle Bin on my laptop yesterday. Can I get a photo back?"
- "Mum let someone onto her computer and they're still on the phone. What do we do?"
- "I live in a 1930s semi. Will Wi-Fi from the front room reach the back bedroom?"
- "I'm giving my old Windows 10 laptop to a charity shop. What should I do first?"

## Limits

- Recovery odds are general rules in words. Nobody can be certain until they look.
- The Wi-Fi planner is an estimate, about 8 to 10 dB either way. It hasn't been tested against readings from real British homes.
- The scam and refund answers explain UK rules. They aren't legal advice and don't promise a refund.
- Every outside fact is listed in [`src/facts.js`](src/facts.js) with its source and the date it was checked.

## Privacy

The tools accept choices, whole numbers and dates only, so there is no place for a name, password or card number. The choices are not stored or logged. Cloudflare processes your connection's IP address to deliver the service and limit misuse, at about 300 messages a minute for each connection.

## Source and self-hosting

One Cloudflare Worker serves all four, using the official MCP library. It works with both the 2025 and 2026 versions of the standard.

```
src/app.js              connection, size and rate limits
src/validate.js         input checks
src/facts.js            every outside fact, its source and check date
src/rules/              the rules for each server
src/servers/            tool names, descriptions and inputs
servers/*/server.json   official MCP Registry entries
```

```bash
npm install
npm test
npx wrangler dev                 # then: node scripts/check-live.mjs
npx wrangler deploy              # change the route in wrangler.jsonc first
```

## Found a mistake?

Open an issue with the tool name, what you asked and what it should have said. Please leave out personal details.

MIT licence.

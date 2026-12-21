# Zoho Cliq bot - pending summary

The workbench posts, to a Zoho Cliq channel, the number of **pending tickets per person for the last N months (default 6), all months added together**, ranked highest first:

```
*VMDR - pending tickets, last 6 months*
Since 01 Jul 2026 | Total pending: *740* | People: 22

 1. unassigned - *324*
 2. harish.krishnan - *81*
 ...
```

## Setup (one time)

1. **Create the target in Cliq.** Make (or pick) the channel that should get the post, e.g. `#pending-summary`. Optionally create a bot (Cliq -> Bots & Tools -> Bots -> Create) named e.g. *Association Bot* with a nice icon, and add the bot to that channel.
2. **Get a webhook URL.** In Cliq open the bot (or channel) and copy its **incoming webhook URL** (Cliq -> Bots & Tools -> Bots -> your bot -> Incoming webhook / Channel -> Settings -> Webhooks). The URL starts with `https://cliq.zoho.in/api/...` and includes a key. Treat it like a password.
3. **Configure the workbench.** Admin Panel -> **Zoho Cliq Bot - Pending Summary** -> pick the module card (VMDR / Native / Endpoint Security):
   - paste the webhook URL (stored encrypted; needs `SESSION_SECRET` of 32+ characters in `.env`),
   - choose days of the week, posting times and how many months to look back,
   - press **Preview** to see the text, **Post now** to test it in Cliq, then turn **Posting ON** and **Save**.
4. After `git pull`: `restart-service.bat -Rebuild` (server restart starts the scheduler).

Each module has its own channel/schedule. Module admins only see their own modules. The server must be running (laptop on) at the posting time and must be able to reach `cliq.zoho.in`.

## Optional: let people ask the bot (pull mode)

Add to `.env`: `CLIQ_BOT_TOKEN=<long random string>` and restart. The workbench then serves
`GET /bot/summary?team=vmdr&months=6` with header `X-Cliq-Token: <token>` (returns `{ text, total, people }`).

Cliq bot **Message Handler** (Deluge) - paste in the bot's message handler and adjust host/token:

```deluge
t = message.toLowerCase();
team = "vmdr";
if(t.contains("native")) { team = "native"; }
if(t.contains("endpoint")) { team = "endpoint"; }
resp = invokeurl
[
  url: "https://YOUR-WORKBENCH-HOST/bot/summary?team=" + team + "&months=6"
  type: GET
  headers: {"X-Cliq-Token": "YOUR_CLIQ_BOT_TOKEN"}
];
return {"text": resp.get("text")};
```

This only works if Cliq's cloud can reach your workbench URL. If the workbench is internal-only, use the scheduled posting above (the workbench calls out to Cliq, which needs no inbound access). Verify the handler syntax in the Cliq editor - it is not tested from here.

## Notes

- "Pending" = tickets with no association ID; the person is whoever the workbench routes the ticket to (debugger, developer or support rotation). Tickets are counted when their created date falls in the last N calendar months (current month included).
- Messages over ~4,500 characters are split into several posts.
- Only `https://cliq.zoho.*` webhook URLs are accepted.

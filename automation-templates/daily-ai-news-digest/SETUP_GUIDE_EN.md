# Daily AI News Digest → Telegram + X Draft (n8n Workflow)

**File:** `daily-ai-news-digest-telegram.json` · **Version:** 1.0.0 · **By:** AI Rich Lab

A ready-to-import n8n workflow that reads any RSS feed, cleans and ranks the freshest stories, and sends a formatted digest to your Telegram chat every morning — with a Twitter/X post draft (under 280 characters) attached at the bottom.

- **Built-in n8n nodes only** — no community nodes, no npm installs.
- **No paid AI API key** — the digest is assembled with plain JavaScript in a Code node.
- **Works on n8n Cloud and self-hosted n8n** (n8n 1.0 or newer).

---

## 1. What's inside

| Node | Type | What it does |
|---|---|---|
| README - Quick Start | Sticky Note | Setup notes on the canvas (does not run). |
| Schedule Trigger | Schedule Trigger | Runs every day at 07:00 (cron `0 7 * * *`, workflow timezone `Asia/Seoul`). |
| Edit Me - Settings | Set | Your settings in one place: `telegramChatId`, `feedUrl`, `digestTitle`, `maxItems`, `lookbackHours`. |
| RSS - News Feed | RSS Feed Read | Fetches the feed URL from the settings node. Default: Google News RSS for "artificial intelligence", last 24 hours. |
| Clean & Rank Stories | Code | Removes HTML, filters stories older than `lookbackHours`, drops duplicate headlines, keeps the newest `maxItems` stories. |
| Build Digest + X Draft | Code | Builds the Telegram HTML message and a ready-to-post X draft ≤ 280 characters. |
| Send to Telegram | Telegram | Sends the digest to your chat via your own Telegram bot. |

**Credentials used:** 1 (Telegram Bot token). Nothing else.
**Environment variables:** none.

---

## 2. Setup in 5 minutes

### Step 1 — Import the workflow

1. In n8n, open **Workflows → Create Workflow** (or any new workflow).
2. Open the workflow menu (top-right **⋯**) → **Import from File…** and choose `daily-ai-news-digest-telegram.json`.
   - Or simply copy the JSON file contents and press **Ctrl+V** on the canvas.
3. The six nodes plus the README sticky note appear on the canvas.

### Step 2 — Create your Telegram bot (free)

1. In Telegram, open **@BotFather** → send `/newbot`.
2. Pick a display name and a username ending in `bot` (e.g. `my_ai_digest_bot`).
3. Copy the token BotFather gives you (it looks like `1234567890:AAExxxxxxxxxxxxxxxxxxxxxxxxxxx`).
4. In n8n: **Credentials → Add credential → Telegram API** (or open the *Send to Telegram* node → Create new credential), paste the token and **Save**.
5. In the **Send to Telegram** node, choose that credential in the Credential dropdown.

### Step 3 — Find your chat ID

1. Open your new bot in Telegram and send `/start` (or any message).
2. In a browser, open:
   `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates`
3. Look for `"chat":{"id":123456789,...}` inside the result and copy the number.

| Chat type | Chat ID looks like | Tip |
|---|---|---|
| Private chat with the bot | `123456789` (positive number) | Easiest option |
| Group / channel | `-1001234567890` (negative) | Add the bot to the group first, send a message, then call `getUpdates` |

> Alternative without the URL: message **@userinfobot** or **@RawDataBot** in Telegram and it replies with your chat ID.

### Step 4 — Fill in "Edit Me - Settings"

Open the **Edit Me - Settings** node and set:

| Field | Default | What to put |
|---|---|---|
| `telegramChatId` | `REPLACE_WITH_YOUR_CHAT_ID` | The chat ID from Step 3. |
| `feedUrl` | Google News RSS, "artificial intelligence" last 24h | Your own RSS feed URL (see §3). Must be an RSS or Atom feed. |
| `digestTitle` | `Daily AI Digest` | Title shown at the top of the message (and in the X draft). |
| `maxItems` | `8` | How many stories to include (recommended 5–10). |
| `lookbackHours` | `36` | Drop stories older than this. |

### Step 5 — Test, then turn it on

1. Click **Execute Workflow** (the play button). Within a few seconds your bot sends you the digest message.
2. If it looks right, toggle **Active** (top-right). From now on it runs at 07:00 every day.
3. To change the delivery time, edit the **Schedule Trigger** cron expression (see §4).

---

## 3. Choosing your feed (`feedUrl`)

The workflow accepts any RSS or Atom feed. Paste the URL in a browser first — if you see XML/RSS text, it will work.

### Google News RSS (keyword-based, free)

Format:
```
https://news.google.com/rss/search?q=YOUR+KEYWORDS+when:1d&hl=en-US&gl=US&ceid=US:en
```

Examples:

| Niche | URL |
|---|---|
| AI (default) | `https://news.google.com/rss/search?q=artificial+intelligence+when:1d&hl=en-US&gl=US&ceid=US:en` |
| AI in Korean | `https://news.google.com/rss/search?q=%EC%9D%B8%EA%B3%B5%EC%A7%80%EB%8A%A5+when:1d&hl=ko&gl=KR&ceid=KR:ko` |
| Cryptocurrency | `https://news.google.com/rss/search?q=bitcoin+OR+ethereum+when:1d&hl=en-US&gl=US&ceid=US:en` |
| Real estate | `https://news.google.com/rss/search?q=real+estate+OR+mortgage+when:1d&hl=en-US&gl=US&ceid=US:en` |
| Your own brand / industry | Replace `q=` with your keyword (`+` joins words, `OR` works, `"exact phrase"` works) |

### Direct publisher feeds

| Feed | URL |
|---|---|
| TechCrunch – AI | `https://techcrunch.com/category/artificial-intelligence/feed/` |
| The Verge – AI | `https://www.theverge.com/rss/ai-artificial-intelligence/index.xml` |
| Ars Technica – AI | `https://arstechnica.com/ai/feed/` |
| MIT Technology Review | `https://www.technologyreview.com/feed/` |
| Hacker News front page | `https://hnrss.org/frontpage` |
| Product Hunt | `https://www.producthunt.com/feed` |
| Reddit – r/artificial | `https://www.reddit.com/r/artificial/.rss` |

> Respect each feed's terms. Google News RSS is offered for personal, non-commercial feed-reader use.

**Want several feeds?** Duplicate the *RSS - News Feed* node for another URL, connect both RSS nodes to *Clean & Rank Stories* (n8n merges both outputs automatically), and optionally raise `maxItems` / `lookbackHours`.

---

## 4. Schedule & timezone

- The **Schedule Trigger** uses the cron expression `0 7 * * *` → every day at 07:00.
- The workflow's timezone is set to **Asia/Seoul**. To change it: open **Workflow Settings (⋯ → Settings)** → **Timezone** → pick your timezone.
- Useful cron examples:
  - `0 8 * * 1-5` — weekdays at 08:00
  - `30 6 * * *` — every day at 06:30
  - `0 9,18 * * *` — twice a day (09:00 and 18:00)

---

## 5. The X (Twitter) draft

The message ends with a "✍️ X post draft" block: a single line built from your top headlines, trimmed to stay within **280 characters**, ending in `#AI #Automation`.

- Tap the draft text in Telegram → **Copy** → paste into X.
- It is a draft only: the workflow does **not** post to X automatically (the X API now needs a paid plan). Copy-paste keeps the workflow 100% free.

To change the hashtags, edit the `suffix` line in the **Build Digest + X Draft** node:
```js
const suffix = ' #AI #Automation';
```

---

## 6. Troubleshooting

| Symptom | Fix |
|---|---|
| `Bad Request: chat not found` | Wrong `telegramChatId`, or you never sent a message to the bot. Message the bot, then call `getUpdates` again. |
| `Forbidden: bot was blocked by the user` | Unblock the bot in Telegram and send `/start` again. |
| Telegram login/credential error | Re-paste the bot token from BotFather into the Telegram API credential. |
| "No fresh stories were found…" | Your feed had no items inside `lookbackHours`. Raise `lookbackHours` to 48 or check that `feedUrl` returns an RSS feed in your browser. |
| `The URL is not a valid RSS feed` / parse error | The URL returns HTML, not RSS. Use a feed URL (ends in `/feed/`, `.xml`, `.rss`, or uses Google News `/rss/`). |
| Schedule does not fire | Workflow **Active** toggle is off, or the timezone is not what you expect (see §4). n8n Cloud only runs active workflows. |
| Digest too long / short | Change `maxItems` (e.g. 5 for short, 10 for long) or edit the Code node snippet length (`clip(snippetRaw, 200)`). |
| Duplicate stories | Duplicates are removed by normalized headline. If your feed republishes with a different title, lower `maxItems` or add your own keyword to the `key` line. |

---

## 7. Editing tips

- **Change the message look:** edit the HTML lines in **Build Digest + X Draft**. Telegram accepts `\n`, `<b>`, `<i>`, `<a href="">`, `<code>` only — escape any `<`, `>`, `&` you add in text as `&lt;`, `&gt;`, `&amp;`.
- **Change the emojis / footer:** search for `📰`, `🔗`, `✍️` and `AI Rich Lab`.
- **Rate limit note:** Telegram allows ~30 messages per second per bot — a daily digest uses 1 message.
- **n8n Cloud vs self-hosted:** identical. No filesystem access, no environment variables, no extra packages.

---

## 8. Support

Something doesn't work as described? Message the seller through the Automation Workflows marketplace (product page → Ask a question) and include the error text from the n8n execution panel.

*You keep full rights to the workflow file after purchase: use it for personal or commercial projects. Reselling or redistributing the JSON file itself is not permitted.*

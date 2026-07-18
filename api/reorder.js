// Runs on Vercel's server. Writes the new grid position back to Notion
// so your drag-and-drop order sticks, even if you reload or open this
// on a different device later.

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Use POST." });
  }

  const NOTION_TOKEN = process.env.NOTION_TOKEN;
  const PROP_POSITION = "Posición";

  if (!NOTION_TOKEN) {
    return res.status(500).json({ error: "Missing NOTION_TOKEN environment variable." });
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: "Invalid JSON body." });
    }
  }

  const updates = body?.updates;
  if (!Array.isArray(updates) || !updates.length) {
    return res.status(400).json({ error: "Expected { updates: [{ id, position }] }." });
  }

  const results = await Promise.all(
    updates.map(async ({ id, position }) => {
      try {
        const resp = await fetch(`https://api.notion.com/v1/pages/${id}`, {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${NOTION_TOKEN}`,
            "Notion-Version": "2022-06-28",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            properties: {
              [PROP_POSITION]: { number: position },
            },
          }),
        });
        if (!resp.ok) {
          const details = await resp.text();
          return { id, ok: false, details };
        }
        return { id, ok: true };
      } catch (err) {
        return { id, ok: false, details: String(err) };
      }
    })
  );

  const failed = results.filter((r) => !r.ok);
  if (failed.length) {
    return res.status(207).json({
      error:
        "Some updates failed. Make sure you've added a 'Posición' number property in Notion and turned on 'Update content' for your integration.",
      failed,
    });
  }

  return res.status(200).json({ ok: true });
}

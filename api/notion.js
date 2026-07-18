// This runs on Vercel's server, never in the browser.
// That's what keeps your Notion API key hidden and safe.

export default async function handler(req, res) {
  const NOTION_TOKEN = process.env.NOTION_TOKEN;
  const DATABASE_ID = process.env.NOTION_DATABASE_ID;

  // ===== Matches "Calendario de Contenido" exactly. Edit only if you rename columns. =====
  const PROP_IMAGE = "Archivo de contenido";
  const PROP_STATUS = "Estado del contenido";
  const PROP_CAPTION = "Texto de la publicación";
  const PROP_DATE = "Fecha de publicación";
  const PROP_POSITION = "Posición"; // number property, set automatically once you drag a post
  // =========================================================================================

  if (!NOTION_TOKEN || !DATABASE_ID) {
    return res.status(500).json({
      error:
        "Missing NOTION_TOKEN or NOTION_DATABASE_ID environment variables. Set them in your hosting provider's project settings.",
    });
  }

  try {
    const notionRes = await fetch(
      `https://api.notion.com/v1/databases/${DATABASE_ID}/query`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${NOTION_TOKEN}`,
          "Notion-Version": "2022-06-28",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          page_size: 100,
          sorts: [{ property: PROP_DATE, direction: "descending" }],
        }),
      }
    );

    if (!notionRes.ok) {
      const errBody = await notionRes.text();
      return res.status(notionRes.status).json({
        error: "Notion API request failed.",
        details: errBody,
      });
    }

    const data = await notionRes.json();

    const posts = (data.results || [])
      .map((page) => {
        const props = page.properties || {};

        const imageFile = props[PROP_IMAGE]?.files?.[0];
        const image = imageFile?.file?.url || imageFile?.external?.url || null;

        const status = props[PROP_STATUS]?.status?.name || props[PROP_STATUS]?.select?.name || "";
        const caption = props[PROP_CAPTION]?.rich_text?.[0]?.plain_text || "";
        const dateStr = props[PROP_DATE]?.date?.start || null;
        const order = dateStr ? new Date(dateStr).getTime() : 0;
        const position =
          typeof props[PROP_POSITION]?.number === "number" ? props[PROP_POSITION].number : null;

        return { id: page.id, image, status, caption, order, position };
      })
      .filter((p) => p.image)
      .sort((a, b) => {
        if (a.position != null && b.position != null) return a.position - b.position;
        if (a.position != null) return -1;
        if (b.position != null) return 1;
        return b.order - a.order;
      });

    res.setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate=59");
    return res.status(200).json({ posts });
  } catch (err) {
    return res.status(500).json({ error: "Unexpected error.", details: String(err) });
  }
}

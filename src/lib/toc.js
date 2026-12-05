/**
 * 与 wechat-mp-articles/scripts/build-wechat-toc.mjs 对齐的 TOC 渲染（浏览器端）。
 * 数据源：enriched JSON；人工字段 includeInToc / emoji。
 * 类目只用一个 name：既是文章归属键，也是 TOC 标题文案。
 */

/** 缺省 emoji；JSON 里有 emoji 时优先用数据 */
export const CATEGORY_META = {
  R语言基础篇: { emoji: "📋" },
  R项目与代码管理: { emoji: "🛠️" },
  流行病学: { emoji: "👥" },
  R语言作图: { emoji: "📊" },
  Shiny应用开发: { emoji: "🌐" },
  其他: { emoji: "📎" },
};

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escAttr(s) {
  return escHtml(s).replace(/'/g, "&#39;");
}

export function defaultCategoryMeta(name) {
  const n = String(name || "").trim();
  return CATEGORY_META[n] || { emoji: "📁" };
}

export function normalizeCategories(raw) {
  const list = Array.isArray(raw) ? raw : [];
  const out = [];
  const seen = new Set();
  for (const c of list) {
    let name = "";
    let includeInToc = true;
    let emoji;
    if (typeof c === "string") name = c.trim();
    else if (c && typeof c === "object") {
      name = String(c.name || "").trim();
      includeInToc = c.includeInToc !== false;
      emoji = c.emoji == null ? undefined : String(c.emoji).trim();
    }
    if (!name || seen.has(name)) continue;
    seen.add(name);
    const d = defaultCategoryMeta(name);
    // 不再持久化 caption；旧 JSON 里的 caption 忽略
    out.push({
      name,
      includeInToc,
      emoji: emoji ?? d.emoji,
    });
  }
  return out;
}

/** TOC 开启的类目（含 emoji） */
export function resolveTocCategories(categories) {
  return normalizeCategories(categories).filter((c) => c.includeInToc);
}

function sortArticles(list) {
  return list.slice().sort((a, b) =>
    String(a.publishedAt || a.publishedDate || "").localeCompare(
      String(b.publishedAt || b.publishedDate || "")
    )
  );
}

function groupByCategory(articles, categories) {
  const groups = [];
  for (const cat of categories) {
    const name = typeof cat === "string" ? cat : cat.name;
    const meta =
      typeof cat === "object" && cat
        ? cat
        : { name, ...defaultCategoryMeta(name) };
    const items = sortArticles(articles.filter((a) => a.category === name));
    if (items.length) groups.push({ category: meta, items });
  }
  return groups;
}

function splitTwoColumns(items) {
  const mid = Math.ceil(items.length / 2);
  return [items.slice(0, mid), items.slice(mid)];
}

/** 图文类目标题：emoji + 类目名 */
export function categoryLabel(cat) {
  const name = typeof cat === "string" ? cat : cat?.name;
  const d = defaultCategoryMeta(name);
  const emoji =
    (typeof cat === "object" && cat?.emoji != null) ? String(cat.emoji).trim() : d.emoji;
  return `${emoji}${String(name || "").trim()}`;
}

/** 贴图类目标题：类目名（无 emoji） */
function categoryLabelPic(cat) {
  if (typeof cat === "object" && cat) {
    return String(cat.name || "").trim();
  }
  return String(cat || "").trim();
}

/** content: "图文" | "贴图" | "混合" */
function filterArticles(all, content) {
  return (all || []).filter((a) => {
    if (a?.includeInToc === false) return false;
    if (!String(a.displayTitle || "").trim()) return false;
    if (!String(a.content_url || "").trim()) return false;
    const label = String(a.content_type_label || "").trim();
    if (content === "混合") return label === "图文" || label === "贴图";
    return label === content;
  });
}

function renderLink(article) {
  const href = escAttr(String(article.content_url || "").trim());
  const display = escHtml(article.displayTitle || article.title || "未命名");
  const textvalue = escAttr(article.title || article.displayTitle || "");
  const showType =
    article.item_show_type == null || article.item_show_type === ""
      ? "0"
      : String(article.item_show_type);
  return (
    `<span leaf=""><a class="normal_text_link mp_article_text_link news-class" target="_blank" ` +
    `style="text-decoration: underline;white-space: normal;word-break: break-word;overflow-wrap: anywhere;" ` +
    `href="${href}" textvalue="${textvalue}" ` +
    `data-itemshowtype="${escAttr(showType)}" linktype="text" data-linktype="2">${display}</a></span>`
  );
}

function renderColumn(items) {
  return (
    `<td width="50%" valign="top" style="border: none;width: 50%;overflow: visible;word-break: break-word;` +
    `overflow-wrap: anywhere;background-color: rgb(255, 255, 255);padding: 0 4px;vertical-align: top;">` +
    `<ul style="list-style-type: none;list-style: none;margin: 0;padding-left: 0;overflow: visible;">` +
    items.map((a) => `<li><p style="margin:0;padding:0;">${renderLink(a)}</p></li>`).join("") +
    `</ul></td>`
  );
}

const TITLE_BG =
  `background-image: radial-gradient(ellipse 70% 100% at 50% 50%, ` +
  `rgba(0, 122, 170, 0.22) 0%, rgba(0, 122, 170, 0.10) 45%, ` +
  `rgba(0, 122, 170, 0) 100%);background-color: transparent;`;

function renderCategoryTitle(category) {
  const title = escHtml(categoryLabel(category));
  return (
    `<p style="text-align: center;margin: 0;padding: 4px;${TITLE_BG}">` +
    `<strong><span style="color: rgb(0, 122, 170);"><span leaf="">${title}</span></span></strong></p>`
  );
}

function renderCategoryDual({ category, items }) {
  const [left, right] = splitTwoColumns(items);
  return (
    `<section class="news-class" style="border: none;padding: 0;margin: 0;box-sizing: border-box;">` +
    renderCategoryTitle(category) +
    `<table class="news-class" cellpadding="0" cellspacing="0" border="0" ` +
    `style="border: none;border-collapse: collapse;border-width: 0;width: 100%;table-layout: fixed;margin: 0;">` +
    `<colgroup><col style="width: 50%;" /><col style="width: 50%;" /></colgroup>` +
    `<tbody><tr>${renderColumn(left)}${renderColumn(right)}</tr></tbody></table></section>`
  );
}

function renderCategorySingle({ category, items }) {
  return (
    `<section class="news-class" style="border: none;padding: 0;margin: 0;box-sizing: border-box;">` +
    renderCategoryTitle(category) +
    `<ul style="list-style-type: none;list-style: none;margin: 0;padding-left: 0;overflow: visible;">` +
    items.map((a) => `<li><p style="margin:0;padding:0;">${renderLink(a)}</p></li>`).join("") +
    `</ul></section>`
  );
}

function wrapEditorHtml(blocks) {
  // 类目之间只留一点点空隙（图文双列/单列）
  const spacer =
    `<p style="margin:0;padding:0;line-height:1;font-size:6px;height:6px;">` +
    `<span leaf=""><br></span></p>`;
  // 仅保留隐藏元数据，不再追加底部空行
  const footer =
    `<p style="display: none;"><mp-style-type data-value="3"></mp-style-type></p>`;
  return blocks.join(spacer) + footer + "\n";
}

/** for图文：双列。content: "图文" | "贴图" | "混合" */
export function buildNewsHtml(enriched, content = "图文") {
  const cats = resolveTocCategories(enriched.categories);
  const groups = groupByCategory(filterArticles(enriched.articles, content), cats);
  return wrapEditorHtml(groups.map(renderCategoryDual));
}

export function buildNewsInject(html) {
  return (
    `var content = ${JSON.stringify(html)};\n` +
    `window.__MP_Editor_JSAPI__.invoke({\n` +
    `  apiName: 'mp_editor_set_content',\n` +
    `  apiParam: { content: content },\n` +
    `  sucCb: (res) => { console.log('设置成功', res) },\n` +
    `  errCb: (err) => { console.log('设置失败', err) }\n` +
    `});\n`
  );
}

function picDataGroups(enriched, content = "贴图") {
  const cats = resolveTocCategories(enriched.categories);
  return groupByCategory(filterArticles(enriched.articles, content), cats).map(
    ({ category, items }) => ({
      category: categoryLabelPic(category),
      items: items.map((a) => ({
        title: String(a.displayTitle || a.title || "未命名").trim(),
        href: String(a.content_url || "").trim(),
        itemShowType: String(
          a.item_show_type == null || a.item_show_type === "" ? 8 : a.item_show_type
        ),
      })),
    })
  );
}

/** for贴图：单列可读预览 HTML。content: "图文" | "贴图" | "混合" */
export function buildPicHtml(enriched, content = "贴图") {
  const groups = picDataGroups(enriched, content);
  return groups
    .map((g, gi) => {
      const links = (g.items || [])
        .map(
          (it) =>
            `<div style="margin:2px 0;"><a href="${escAttr(it.href)}" target="_blank" rel="noreferrer">${escHtml(it.title)}</a></div>`
        )
        .join("");
      return (
        `<section style="margin-top:${gi ? "1.1em" : "0"};">` +
        `<div style="font-weight:650;margin-bottom:4px;">${escHtml(g.category)}</div>` +
        links +
        `</section>`
      );
    })
    .join("");
}

/** for贴图：引导语单列注入。content: "图文" | "贴图" | "混合" */
export function buildPicInject(enriched, content = "贴图") {
  const groups = picDataGroups(enriched, content);
  return (
    `(() => {\n` +
    `  const groups = ${JSON.stringify(groups, null, 2)};\n\n` +
    `  const guide = document.querySelector('#guide_words_main');\n` +
    `  if (!guide) throw new Error('未找到 #guide_words_main（请确认在贴图编辑页）');\n` +
    `  const pm = document.querySelector('.share-text__input .ProseMirror');\n` +
    `  if (pm) pm.style.lineHeight = '1.35';\n\n` +
    `  const vue = guide.__vue__;\n` +
    `  if (!vue || !vue.$children || !vue.$children[0] || !vue.$children[0].getView) {\n` +
    `    throw new Error('guide_words Vue/ProseMirror 未就绪');\n` +
    `  }\n` +
    `  const view = vue.$children[0].getView();\n` +
    `  const { schema } = view.state;\n` +
    `  const br = () => schema.nodes.hardbreak.create();\n` +
    `  const uid = () => 'id' + Math.random().toString(36).slice(2, 10);\n` +
    `  const linkText = (it) =>\n` +
    `    schema.text(it.title, [\n` +
    `      schema.marks.link.create({\n` +
    `        href: it.href,\n` +
    `        itemShowType: String(it.itemShowType),\n` +
    `        uniqueId: uid(),\n` +
    `      }),\n` +
    `    ]);\n\n` +
    `  const nodes = [];\n` +
    `  groups.forEach((g, gi) => {\n` +
    `    if (gi) nodes.push(br(), br());\n` +
    `    nodes.push(schema.text(g.category));\n` +
    `    (g.items || []).forEach((it) => {\n` +
    `      nodes.push(br(), linkText(it));\n` +
    `    });\n` +
    `  });\n` +
    `  nodes.push(br());\n\n` +
    `  view.dispatch(view.state.tr.replaceWith(0, view.state.doc.content.size, nodes));\n` +
    `  const content = vue.getContent ? vue.getContent() : null;\n` +
    `  console.log('贴图引导语已写入', { groups: groups.length, content });\n` +
    `  return content;\n` +
    `})();\n`
  );
}

export function buildPicPreviewGroups(enriched, content = "贴图") {
  return picDataGroups(enriched, content).map((g) => ({
    category: g.category,
    items: g.items.map((it) => ({ title: it.title, href: it.href })),
  }));
}

/** 内容入选 × 注入目标；UI 按 target 分左右栏 */
export const TOC_VARIANTS = [
  { content: "图文", target: "图文" },
  { content: "贴图", target: "图文" },
  { content: "混合", target: "图文" },
  { content: "图文", target: "贴图" },
  { content: "贴图", target: "贴图" },
  { content: "混合", target: "贴图" },
];

import { useMemo, useState } from "react";
import { categorySelectStyle } from "../lib/categoryColors.js";
import { useData } from "../lib/dataStore.jsx";

const SORT_KEYS = {
  toc: "includeInToc",
  type: "content_type_label",
  date: "publishedDate",
  title: "title",
  displayTitle: "displayTitle",
  category: "category",
};

function cmpStr(a, b) {
  return String(a ?? "").localeCompare(String(b ?? ""), "zh");
}

function SortTh({ id, label, sortKey, sortDir, onSort, className }) {
  const active = sortKey === id;
  return (
    <th className={"sortable" + (className ? ` ${className}` : "")}>
      <button
        type="button"
        className={"sort-btn" + (active ? " is-active" : "")}
        onClick={() => onSort(id)}
      >
        <span>{label}</span>
        <span className="sort-ind" aria-hidden="true">
          {active ? (sortDir === "asc" ? "↑" : "↓") : "↕"}
        </span>
      </button>
    </th>
  );
}

function sortRows(list, sortKey, sortDir, rowTocMeta) {
  const field = SORT_KEYS[sortKey];
  const dir = sortDir === "asc" ? 1 : -1;
  return list.slice().sort((a, b) => {
    let r = 0;
    if (sortKey === "toc") {
      const ta = rowTocMeta(a);
      const tb = rowTocMeta(b);
      r =
        cmpStr(ta.blockReason || "生效", tb.blockReason || "生效") ||
        Number(ta.artOn) - Number(tb.artOn);
    } else if (sortKey === "date") {
      r = cmpStr(a.publishedDate, b.publishedDate);
    } else {
      r = cmpStr(a[field], b[field]);
    }
    if (r !== 0) return r * dir;
    return cmpStr(a.publishedDate, b.publishedDate) * -1;
  });
}

function ArticleTable({
  rows,
  sortKey,
  sortDir,
  onSort,
  rowTocMeta,
  categories,
  patchArticle,
  dim,
}) {
  return (
    <div className={"table-wrap" + (dim ? " is-off-toc" : "")}>
      <table className="data-table">
        <thead>
          <tr>
            <SortTh
              id="toc"
              label="TOC"
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={onSort}
              className="toc-col"
            />
            <SortTh id="type" label="类型" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
            <SortTh id="date" label="日期" sortKey={sortKey} sortDir={sortDir} onSort={onSort} />
            <SortTh
              id="title"
              label="原标题（CSV）"
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={onSort}
            />
            <SortTh
              id="displayTitle"
              label="短标题"
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={onSort}
            />
            <SortTh
              id="category"
              label="类目"
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={onSort}
            />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const toc = rowTocMeta(r);
            return (
              <tr key={r.content_url} className={dim ? "dim" : ""}>
                <td className="toc-cell">
                  <label
                    className="toc-check"
                    title="文章级 TOC（还需类目 TOC 开才生效）"
                  >
                    <input
                      type="checkbox"
                      checked={toc.artOn}
                      onChange={(e) =>
                        patchArticle(r.content_url, {
                          includeInToc: e.target.checked,
                        })
                      }
                    />
                  </label>
                  {toc.effective ? (
                    <span
                      className="toc-flag is-on"
                      title="类目开 ∧ 文章开 → 进 TOC"
                    >
                      生效
                    </span>
                  ) : (
                    <span
                      className="toc-flag is-off"
                      title={
                        !toc.hasCat
                          ? "未分类，不会进 TOC"
                          : !toc.catOn
                            ? "类目 TOC 已关，整组不进"
                            : "文章 TOC 已关"
                      }
                    >
                      {toc.blockReason}
                    </span>
                  )}
                </td>
                <td>
                  <span
                    className={
                      "type-chip" +
                      (r.content_type_label === "贴图"
                        ? " is-pic"
                        : r.content_type_label === "图文"
                          ? " is-news"
                          : "")
                    }
                  >
                    {r.content_type_label || "—"}
                  </span>
                </td>
                <td className="nowrap">{r.publishedDate || "—"}</td>
                <td className="title-cell" title={r.content_url}>
                  <a href={r.content_url} target="_blank" rel="noreferrer">
                    {r.title || r.content_url}
                  </a>
                </td>
                <td>
                  <input
                    className="cell-input"
                    value={r.displayTitle}
                    onChange={(e) =>
                      patchArticle(r.content_url, {
                        displayTitle: e.target.value,
                      })
                    }
                  />
                </td>
                <td>
                  <select
                    className="cat-select"
                    value={r.category}
                    style={categorySelectStyle(r.category, categories)}
                    onChange={(e) =>
                      patchArticle(r.content_url, { category: e.target.value })
                    }
                  >
                    <option value="">（未分类）</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!rows.length ? <div className="empty">暂无</div> : null}
    </div>
  );
}

export default function Articles() {
  const {
    ready,
    rows,
    enriched,
    busy,
    dirty,
    reload,
    patchArticle,
    saveEnriched,
  } = useData();
  const [q, setQ] = useState("");
  const [typeFilter, setTypeFilter] = useState("全部");
  const [onSortKey, setOnSortKey] = useState("date");
  const [onSortDir, setOnSortDir] = useState("desc");
  const [offSortKey, setOffSortKey] = useState("date");
  const [offSortDir, setOffSortDir] = useState("desc");

  const categories = useMemo(
    () => (enriched?.categories || []).map((c) => c.name),
    [enriched]
  );

  /** 类目是否进 TOC；无类目 / 未知类目 = 不进（构建时也不会成组） */
  const categoryTocOn = useMemo(() => {
    const map = new Map();
    for (const c of enriched?.categories || []) {
      map.set(String(c.name || ""), c.includeInToc !== false);
    }
    return map;
  }, [enriched]);

  function rowTocMeta(r) {
    const cat = String(r.category || "").trim();
    const hasCat = Boolean(cat) && categoryTocOn.has(cat);
    const catOn = hasCat ? categoryTocOn.get(cat) === true : false;
    const artOn = r.includeInToc !== false;
    return {
      cat,
      hasCat,
      catOn,
      artOn,
      effective: artOn && catOn,
      blockReason: !hasCat ? "无类目" : !catOn ? "类目关" : !artOn ? "文章关" : "",
    };
  }

  function makeSorter(sortKey, setKey, sortDir, setDir) {
    return (id) => {
      if (sortKey === id) {
        setDir((d) => (d === "asc" ? "desc" : "asc"));
        return;
      }
      setKey(id);
      setDir(id === "date" || id === "toc" ? "desc" : "asc");
    };
  }

  const matched = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (typeFilter !== "全部" && r.content_type_label !== typeFilter) return false;
      if (!needle) return true;
      return (
        r.title.toLowerCase().includes(needle) ||
        r.displayTitle.toLowerCase().includes(needle) ||
        r.category.toLowerCase().includes(needle) ||
        r.content_url.toLowerCase().includes(needle)
      );
    });
  }, [rows, q, typeFilter]);

  const { onRows, offRows } = useMemo(() => {
    const on = [];
    const off = [];
    for (const r of matched) {
      if (rowTocMeta(r).effective) on.push(r);
      else off.push(r);
    }
    return {
      onRows: sortRows(on, onSortKey, onSortDir, rowTocMeta),
      offRows: sortRows(off, offSortKey, offSortDir, rowTocMeta),
    };
  }, [matched, onSortKey, onSortDir, offSortKey, offSortDir, categoryTocOn]);

  return (
    <div className="page">
      <div className="toolbar">
        <input
          className="search"
          placeholder="搜索标题 / 短标题 / 类目 / URL"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option>全部</option>
          <option>图文</option>
          <option>贴图</option>
        </select>
        <span className="muted nowrap" title="生效 = 类目 TOC ∧ 文章 TOC">
          进 TOC {onRows.length} · 未进 {offRows.length} · 共 {rows.length}
        </span>
        <div className="row toolbar-actions">
          <button
            className="btn ghost sm"
            type="button"
            disabled={!ready || busy}
            onClick={() => reload()}
          >
            {busy ? "…" : "加载"}
          </button>
          <button
            className="btn sm"
            type="button"
            disabled={!ready || busy || !dirty || !enriched}
            onClick={() => saveEnriched()}
          >
            保存
          </button>
        </div>
      </div>

      <section className="articles-section">
        <div className="section-label">
          <strong>进 TOC</strong>
          <span className="muted">{onRows.length} 篇 · 类目开 ∧ 文章开</span>
        </div>
        {!rows.length ? (
          <div className="empty">暂无行数据。先点「加载」，或换账号实例再试。</div>
        ) : (
          <ArticleTable
            rows={onRows}
            sortKey={onSortKey}
            sortDir={onSortDir}
            onSort={makeSorter(onSortKey, setOnSortKey, onSortDir, setOnSortDir)}
            rowTocMeta={rowTocMeta}
            categories={categories}
            patchArticle={patchArticle}
            dim={false}
          />
        )}
      </section>

      {rows.length ? (
        <section className="articles-section is-off">
          <div className="section-label">
            <strong>未进 TOC</strong>
            <span className="muted">
              {offRows.length} 篇 · 文章关 / 类目关 / 无类目（改状态会立刻上下移动）
            </span>
          </div>
          <ArticleTable
            rows={offRows}
            sortKey={offSortKey}
            sortDir={offSortDir}
            onSort={makeSorter(offSortKey, setOffSortKey, offSortDir, setOffSortDir)}
            rowTocMeta={rowTocMeta}
            categories={categories}
            patchArticle={patchArticle}
            dim
          />
        </section>
      ) : null}
    </div>
  );
}

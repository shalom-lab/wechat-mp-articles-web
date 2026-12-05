import { useEffect, useMemo, useState } from "react";
import { defaultCategoryMeta } from "../lib/toc.js";
import { useData } from "../lib/dataStore.jsx";

function IconUp() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 14.5 12 8.5l6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconDown() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 9.5 12 15.5l6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconTrash() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m-8 0 1 12a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1l1-12"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CategoryNameInput({ value, onRename }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  function commit() {
    const name = draft.trim();
    if (!name) { setDraft(value); return; }
    if (name !== value && onRename(name) === false) setDraft(value);
  }
  return <input className="cell-input cat-name" value={draft} title="类目名（文章归属 + TOC 标题）"
    onChange={(e) => setDraft(e.target.value)} onBlur={commit}
    onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />;
}

export default function Categories() {
  const {
    ready,
    enriched,
    busy,
    dirty,
    reload,
    setCategories,
    renameCategory,
    saveEnriched,
  } = useData();
  const [pendingDelete, setPendingDelete] = useState(null);

  const cats = enriched?.categories || [];
  const pendingName =
    pendingDelete == null ? "" : String(cats[pendingDelete]?.name || "");

  const catStats = useMemo(() => {
    const map = new Map();
    for (const c of cats) {
      map.set(c.name, { total: 0, artOn: 0 });
    }
    for (const a of enriched?.articles || []) {
      const name = String(a.category || "").trim();
      if (!name || !map.has(name)) continue;
      const s = map.get(name);
      s.total += 1;
      if (a.includeInToc !== false) s.artOn += 1;
    }
    return map;
  }, [cats, enriched]);

  function move(idx, dir) {
    setPendingDelete(null);
    const next = [...cats];
    const j = idx + dir;
    if (j < 0 || j >= next.length) return;
    [next[idx], next[j]] = [next[j], next[idx]];
    setCategories(next);
  }

  function toggle(idx, checked) {
    const next = cats.map((c, i) =>
      i === idx ? { ...c, includeInToc: checked } : c
    );
    setCategories(next);
  }

  function patch(idx, fields) {
    setCategories(cats.map((c, i) => (i === idx ? { ...c, ...fields } : c)));
  }

  function rename(idx, name) {
    if (cats.some((cat, i) => i !== idx && cat.name.trim() === name)) {
      alert("类目名已存在，请使用其他名称。");
      return false;
    }
    renameCategory(idx, name);
    return true;
  }

  function add() {
    setPendingDelete(null);
    const d = defaultCategoryMeta("新类目");
    setCategories([
      ...cats,
      { name: "新类目", includeInToc: true, emoji: d.emoji },
    ]);
  }

  function askDelete(idx) {
    setPendingDelete(idx);
  }

  function cancelDelete() {
    setPendingDelete(null);
  }

  function confirmDelete() {
    if (pendingDelete == null) return;
    const name = cats[pendingDelete]?.name;
    const count = (enriched?.articles || []).filter((article) => article.category === name).length;
    if (count) { alert(`该类目下还有 ${count} 篇文章，请先调整文章分类再删除。`); return; }
    setCategories(cats.filter((_, i) => i !== pendingDelete));
    setPendingDelete(null);
  }

  return (
    <div className="page">
      <div className="toolbar">
        <span className="muted">
          类目 TOC = 整组开关；文章还可单独关。生效需两边都开 · 改名同步归属 · emoji 用于图文标题
        </span>
        <div className="row toolbar-actions">
          <button
            className="btn ghost sm"
            type="button"
            disabled={!ready || busy}
            onClick={() => reload()}
          >
            加载
          </button>
          <button className="btn ghost sm" type="button" disabled={!enriched} onClick={add}>
            新增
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

      <div className="card">
        <div className="cat-head muted">
          <span className="cat-head-toc">TOC</span>
          <span className="cat-head-emoji">emoji</span>
          <span className="cat-head-name">类目名</span>
          <span className="cat-head-stats">文章 TOC</span>
          <span className="cat-head-actions" />
        </div>
        <ol className="cat-list">
          {cats.map((c, idx) => {
            const stats = catStats.get(c.name) || { total: 0, artOn: 0 };
            const catOn = c.includeInToc !== false;
            const effective = catOn ? stats.artOn : 0;
            return (
            <li key={`cat-row-${idx}`} className={catOn ? "" : "is-toc-off"}>
              <input
                type="checkbox"
                checked={catOn}
                onChange={(e) => toggle(idx, e.target.checked)}
                title="类目 TOC：关掉后该组文章全部不进 TOC"
              />
              <input
                className="cell-input cat-emoji"
                value={c.emoji || ""}
                title="emoji"
                onChange={(e) => patch(idx, { emoji: e.target.value })}
              />
              <CategoryNameInput value={c.name} onRename={(name) => rename(idx, name)} />
              <span
                className={"cat-stats" + (catOn ? "" : " is-blocked")}
                title={
                  catOn
                    ? `该类目下文章 TOC 开 ${stats.artOn} / 共 ${stats.total}；生效进 TOC ${effective} 篇`
                    : `类目 TOC 已关：下属 ${stats.total} 篇都不进 TOC（文章开关仍保留）`
                }
              >
                {catOn ? `${stats.artOn}/${stats.total}` : `关 · ${stats.total}`}
              </span>
              <div className="icon-actions">
                <button
                  type="button"
                  className="icon-btn"
                  title="上移"
                  disabled={idx === 0}
                  onClick={() => move(idx, -1)}
                >
                  <IconUp />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title="下移"
                  disabled={idx === cats.length - 1}
                  onClick={() => move(idx, 1)}
                >
                  <IconDown />
                </button>
                <button
                  type="button"
                  className="icon-btn danger"
                  title="删除"
                  onClick={() => askDelete(idx)}
                >
                  <IconTrash />
                </button>
              </div>
            </li>
            );
          })}
        </ol>
        {!cats.length ? <p className="muted">暂无类目，先加载数据</p> : null}
      </div>

      {pendingDelete != null ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={cancelDelete}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cat-del-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="cat-del-title">删除类目</h3>
            <p>
              确认删除「{pendingName || "未命名"}」？保存后才会写回仓库；文章里挂的该类目名不会自动清空。
            </p>
            <div className="modal-actions">
              <button type="button" className="btn ghost sm" onClick={cancelDelete}>
                取消
              </button>
              <button type="button" className="btn sm danger" onClick={confirmDelete}>
                删除
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

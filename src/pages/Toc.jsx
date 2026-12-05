import { useMemo, useState } from "react";
import { useData } from "../lib/dataStore.jsx";
import {
  buildNewsHtml,
  buildNewsInject,
  buildPicHtml,
  buildPicInject,
  buildPicPreviewGroups,
} from "../lib/toc.js";

const CONTENTS = ["图文", "贴图", "混合"];
const TARGETS = [
  { id: "图文", label: "for图文" },
  { id: "贴图", label: "for贴图" },
];

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.left = "-9999px";
  document.body.appendChild(ta);
  ta.select();
  document.execCommand("copy");
  ta.remove();
}

function TocPanel({ enriched, content, target, onCopy }) {
  const isPicTarget = target === "贴图";
  const label = `${content}→${target}`;
  const [showHtml, setShowHtml] = useState(false);

  const newsHtml = useMemo(
    () => (!isPicTarget && enriched ? buildNewsHtml(enriched, content) : ""),
    [enriched, content, isPicTarget]
  );
  const newsInject = useMemo(
    () => (newsHtml ? buildNewsInject(newsHtml) : ""),
    [newsHtml]
  );
  const picHtml = useMemo(
    () => (isPicTarget && enriched ? buildPicHtml(enriched, content) : ""),
    [enriched, content, isPicTarget]
  );
  const picInject = useMemo(
    () => (isPicTarget && enriched ? buildPicInject(enriched, content) : ""),
    [enriched, content, isPicTarget]
  );
  const picGroups = useMemo(
    () => (isPicTarget && enriched ? buildPicPreviewGroups(enriched, content) : []),
    [enriched, content, isPicTarget]
  );

  const htmlText = isPicTarget ? picHtml : newsHtml;
  const injectText = isPicTarget ? picInject : newsInject;

  return (
    <section className={"panel" + (isPicTarget ? " is-pic-target" : "")}>
      <div className={"badge" + (isPicTarget ? " pic" : "")}>{content}</div>
      <div className="row panel-actions">
        <button
          type="button"
          className="btn sm"
          onClick={() => onCopy(`${label}脚本`, injectText)}
        >
          复制脚本
        </button>
        <button
          type="button"
          className="btn ghost sm"
          onClick={() => onCopy(`${label} HTML`, htmlText)}
        >
          复制 HTML
        </button>
        <button
          type="button"
          className={"btn ghost sm" + (showHtml ? " is-active" : "")}
          onClick={() => setShowHtml((v) => !v)}
        >
          {showHtml ? "隐藏原文" : "显示html原文"}
        </button>
      </div>

      {showHtml ? (
        <pre className="html-source">{htmlText || "（空）"}</pre>
      ) : isPicTarget ? (
        <div className="phone phone-pic">
          <div className="guide">
            {picGroups.map((g, gi) => (
              <div key={g.category} className={gi ? "pic-group gap" : "pic-group"}>
                <div className="pic-cat">{g.category}</div>
                {g.items.map((it) => (
                  <div key={it.href} className="pic-link">
                    <a href={it.href} target="_blank" rel="noreferrer">
                      {it.title}
                    </a>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="phone">
          <div className="article" dangerouslySetInnerHTML={{ __html: newsHtml }} />
        </div>
      )}
    </section>
  );
}

export default function Toc() {
  const { enriched, ready, reload, busy } = useData();
  const [status, setStatus] = useState("");

  async function copy(label, text) {
    try {
      await copyText(text);
      setStatus(`已复制${label}`);
    } catch (e) {
      setStatus(`复制失败：${e}`);
    }
  }

  return (
    <div className="page toc-page">
      <div className="toolbar">
        <span className="muted">
          {status || "左 for图文 · 右 for贴图 · 每侧内容：图文 / 贴图 / 混合"}
        </span>
        <div className="row toolbar-actions">
          <button
            className="btn ghost sm"
            type="button"
            disabled={!ready || busy}
            onClick={() => reload()}
          >
            刷新
          </button>
        </div>
      </div>

      {!enriched ? (
        <div className="empty">先加载数据</div>
      ) : (
        <div className="toc-board">
          {TARGETS.map((t) => (
            <div key={t.id} className={"toc-side" + (t.id === "贴图" ? " is-pic" : "")}>
              <div className="toc-side-head">{t.label}</div>
              <div className="toc-side-grid">
                {CONTENTS.map((content) => (
                  <TocPanel
                    key={`${content}-${t.id}`}
                    enriched={enriched}
                    content={content}
                    target={t.id}
                    onCopy={copy}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

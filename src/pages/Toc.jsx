import { useMemo, useState } from "react";
import { useData } from "../lib/dataStore.jsx";
import {
  buildNewsHtml,
  buildNewsInject,
  buildPicHtml,
  buildPicInject,
  buildPicPreviewGroups,
  TOC_VARIANTS,
} from "../lib/toc.js";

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

function Panel({
  badge,
  badgeClass,
  title,
  onCopyScript,
  onCopyHtml,
  children,
}) {
  return (
    <section className="panel">
      <div className={"badge" + (badgeClass ? ` ${badgeClass}` : "")}>{badge}</div>
      <h2>{title}</h2>
      <div className="row">
        <button type="button" className="btn sm" onClick={onCopyScript}>
          复制脚本
        </button>
        {onCopyHtml ? (
          <button type="button" className="btn ghost sm" onClick={onCopyHtml}>
            复制 HTML
          </button>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function TocPanel({ enriched, content, target, onCopy }) {
  const isPicTarget = target === "贴图";
  const label = `${content}→${target}`;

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

  return (
    <Panel
      badge={label}
      badgeClass={isPicTarget ? "pic" : undefined}
      title={isPicTarget ? "for贴图 · 单列引导语" : "for图文 · 双列"}
      onCopyScript={() =>
        onCopy(
          `${label}脚本`,
          isPicTarget ? picInject : newsInject
        )
      }
      onCopyHtml={() =>
        onCopy(`${label} HTML`, isPicTarget ? picHtml : newsHtml)
      }
    >
      {isPicTarget ? (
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
    </Panel>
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
          {status || "六列：图文/贴图/混合 × for图文(双列)/for贴图(单列)"}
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
        <div className="toc-grid">
          {TOC_VARIANTS.map((v) => (
            <TocPanel
              key={`${v.content}-${v.target}`}
              enriched={enriched}
              content={v.content}
              target={v.target}
              onCopy={copy}
            />
          ))}
        </div>
      )}
    </div>
  );
}

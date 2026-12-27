import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import type { NewsHubPayload } from "../types";

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60_000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function NewsHub() {
  const [hub, setHub] = useState<NewsHubPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const loadNews = useCallback(async (force = false) => {
    try {
      if (force) setRefreshing(true);
      setError(null);
      const data = force ? await api.refreshNews() : await api.getNews();
      setHub(data);
    } catch {
      setError("Could not load trending cricket news right now.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadNews(false);
    // Keep client synced with backend 15-min AI refresh cycle
    const timer = window.setInterval(() => {
      void loadNews(false);
    }, 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [loadNews]);

  return (
    <section id="news-hub" className="news-section" aria-label="Trending cricket news and videos">
      {/* AI Trending Digest Strip */}
      <div className="digest-banner">
        <div className="digest-content">
          <div className="row" style={{ gap: "0.45rem", marginBottom: "0.25rem" }}>
            <span className="badge badge-accent">AI Trending Brief</span>
            {hub && (
              <span className="muted" style={{ fontSize: "0.72rem" }}>
                Curated via {hub.aiSource} · Updated {timeAgo(hub.updatedAt)}
              </span>
            )}
          </div>
          <p className="digest-text">
            {loading
              ? "Pulling trending cricket headlines, images, and videos..."
              : hub?.digest ?? error ?? "No trending updates right now."}
          </p>
        </div>

        <button
          type="button"
          className="btn btn-sm"
          onClick={() => void loadNews(true)}
          disabled={refreshing}
        >
          {refreshing ? "Updating..." : "Refresh"}
        </button>
      </div>

      {error && !hub ? (
        <div className="card empty-state">{error}</div>
      ) : (
        <div className="editorial-grid">
          {/* Left column: Latest News */}
          <div className="card editorial-col">
            <h2 className="editorial-heading">Latest News</h2>
            {loading ? (
              <div className="empty-state">Loading headlines...</div>
            ) : !hub || hub.latest.length === 0 ? (
              <div className="empty-state">No articles available right now.</div>
            ) : (
              <div className="news-list">
                {hub.latest.map((item) => (
                  <a
                    key={item.id}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="news-list-item"
                  >
                    <div className="news-list-title">{item.title}</div>
                    <div className="news-list-meta">
                      {item.tag && <span className="news-tag">{item.tag}</span>}
                      <span>{item.source}</span>
                      <span>·</span>
                      <span>{timeAgo(item.publishedAt)}</span>
                      <span className="news-ext" aria-hidden="true">↗</span>
                    </div>
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Center column: Featured Trending Story */}
          <div className="card editorial-col editorial-featured">
            <h2 className="editorial-heading">Trending Story</h2>
            {loading ? (
              <div className="empty-state">Selecting top trending story...</div>
            ) : hub?.featured ? (
              <a
                href={hub.featured.url}
                target="_blank"
                rel="noopener noreferrer"
                className="featured-story"
              >
                <div className="featured-media">
                  {hub.featured.imageUrl && !brokenImages[hub.featured.id] ? (
                    <img
                      src={hub.featured.imageUrl}
                      alt={hub.featured.title}
                      loading="lazy"
                      onError={() =>
                        setBrokenImages((prev) => ({
                          ...prev,
                          [hub.featured!.id]: true,
                        }))
                      }
                    />
                  ) : (
                    <div className="featured-fallback" aria-hidden="true">
                      <span>KRIKBUZZ</span>
                      <small>{hub.featured.tag ?? "TRENDING"}</small>
                    </div>
                  )}
                  <span className="featured-source-pill">
                    {hub.featured.source}
                  </span>
                </div>

                <div className="featured-body">
                  <div className="news-list-meta" style={{ marginBottom: "0.45rem" }}>
                    {hub.featured.tag && <span className="news-tag">{hub.featured.tag}</span>}
                    <span>{timeAgo(hub.featured.publishedAt)}</span>
                  </div>
                  <h3 className="featured-title">{hub.featured.title}</h3>
                  {hub.featured.description && (
                    <p className="featured-desc">{hub.featured.description}</p>
                  )}
                  <span className="read-original">
                    Read original on {hub.featured.source} ↗
                  </span>
                </div>
              </a>
            ) : (
              <div className="empty-state">No featured story available.</div>
            )}
          </div>

          {/* Right column: Featured Videos */}
          <div id="videos-hub" className="card editorial-col">
            <h2 className="editorial-heading">Featured Videos</h2>
            {loading ? (
              <div className="empty-state">Loading videos...</div>
            ) : !hub || hub.videos.length === 0 ? (
              <div className="empty-state">No videos available right now.</div>
            ) : (
              <div className="video-list">
                {hub.videos.map((vid) => (
                  <a
                    key={vid.id}
                    href={vid.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="video-card"
                  >
                    <div className="video-thumb">
                      <img
                        src={vid.thumbnailUrl}
                        alt={vid.title}
                        loading="lazy"
                      />
                      <span className="play-overlay" aria-hidden="true">
                        ▶
                      </span>
                      <span className="video-channel-pill">{vid.channel}</span>
                    </div>
                    <div className="video-meta">
                      <div className="video-title">{vid.title}</div>
                      <div className="news-list-meta">
                        <span>{timeAgo(vid.publishedAt)}</span>
                        <span>· Watch on YouTube ↗</span>
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

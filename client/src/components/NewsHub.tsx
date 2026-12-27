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
    // Sync client hourly with the server's daily (24h) edition cache
    const timer = window.setInterval(() => {
      void loadNews(false);
    }, 60 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [loadNews]);

  return (
    <section id="news-hub" className="news-section" aria-label="Trending cricket news and videos">
      {/* Daily AI Trending Digest Strip */}
      <div className="digest-banner">
        <div className="digest-content">
          <div className="row" style={{ gap: "0.45rem", marginBottom: "0.25rem" }}>
            <span className="badge badge-accent">Daily AI Edition</span>
            {hub && (
              <span className="muted" style={{ fontSize: "0.72rem" }}>
                Updates once a day · Curated via {hub.aiSource} · Updated {timeAgo(hub.updatedAt)}
              </span>
            )}
          </div>
          <p className="digest-text">
            {loading
              ? "Pulling today's trending cricket headlines, stories, and videos..."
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
          {/* Left column: Latest News (16 headlines) */}
          <div className="card editorial-col">
            <div className="editorial-col-head">
              <h2 className="editorial-heading">Latest News</h2>
              {hub && (
                <span className="muted" style={{ fontSize: "0.7rem" }}>
                  {hub.latest.length} stories
                </span>
              )}
            </div>
            {loading ? (
              <div className="empty-state">Loading headlines...</div>
            ) : !hub || hub.latest.length === 0 ? (
              <div className="empty-state">No articles available right now.</div>
            ) : (
              <div className="news-list news-list-tall">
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

          {/* Center column: Hero + 6 Trending Stories grid */}
          <div className="card editorial-col editorial-featured">
            <div className="editorial-col-head">
              <h2 className="editorial-heading">Trending Stories</h2>
              {hub && (
                <span className="muted" style={{ fontSize: "0.7rem" }}>
                  {(hub.trending?.length ?? 0) + (hub.featured ? 1 : 0)} featured
                </span>
              )}
            </div>

            {loading ? (
              <div className="empty-state">Selecting top trending stories...</div>
            ) : hub?.featured ? (
              <>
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

                {hub.trending && hub.trending.length > 0 && (
                  <div className="trending-subgrid">
                    {hub.trending.map((story) => (
                      <a
                        key={story.id}
                        href={story.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="trending-mini-card"
                      >
                        <div className="trending-mini-media">
                          {story.imageUrl && !brokenImages[story.id] ? (
                            <img
                              src={story.imageUrl}
                              alt={story.title}
                              loading="lazy"
                              onError={() =>
                                setBrokenImages((prev) => ({
                                  ...prev,
                                  [story.id]: true,
                                }))
                              }
                            />
                          ) : (
                            <div className="featured-fallback mini" aria-hidden="true">
                              <span>{story.tag ?? "NEWS"}</span>
                            </div>
                          )}
                          <span className="trending-mini-source">{story.source}</span>
                        </div>
                        <div className="trending-mini-body">
                          <div className="trending-mini-title">{story.title}</div>
                          <div className="news-list-meta">
                            {story.tag && <span className="news-tag">{story.tag}</span>}
                            <span>{timeAgo(story.publishedAt)}</span>
                            <span className="news-ext" aria-hidden="true">↗</span>
                          </div>
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="empty-state">No featured stories available.</div>
            )}
          </div>

          {/* Right column: Featured Videos (8 videos) */}
          <div id="videos-hub" className="card editorial-col">
            <div className="editorial-col-head">
              <h2 className="editorial-heading">Featured Videos</h2>
              {hub && (
                <span className="muted" style={{ fontSize: "0.7rem" }}>
                  {hub.videos.length} videos
                </span>
              )}
            </div>
            {loading ? (
              <div className="empty-state">Loading videos...</div>
            ) : !hub || hub.videos.length === 0 ? (
              <div className="empty-state">No videos available right now.</div>
            ) : (
              <div className="video-list video-list-tall">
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

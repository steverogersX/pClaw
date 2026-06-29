import { useEffect, useState } from "react";
import { checkHealth, search, type ContentItem } from "./lib/screenpipe";
import "./App.css";

type Health = { ok: boolean; detail: string } | null;

function App() {
  const [health, setHealth] = useState<Health>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refreshHealth() {
    setHealth(await checkHealth());
  }

  useEffect(() => {
    refreshHealth();
    const id = setInterval(refreshHealth, 10000);
    return () => clearInterval(id);
  }, []);

  async function runSearch(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await search({ q: query, contentType: "all", limit: 25 });
      setResults(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="container">
      <header className="topbar">
        <h1>pClaw</h1>
        <span className={`status ${health?.ok ? "ok" : "down"}`}>
          {health == null
            ? "checking…"
            : health.ok
              ? `screenpipe: ${health.detail}`
              : `screenpipe offline (${health.detail})`}
        </span>
      </header>

      {!health?.ok && (
        <p className="hint">
          Backend not reachable on localhost:3030. Start it with{" "}
          <code>npx -y screenpipe@latest record</code>.
        </p>
      )}

      <form className="searchbar" onSubmit={runSearch}>
        <input
          value={query}
          onChange={(e) => setQuery(e.currentTarget.value)}
          placeholder="Search everything you've seen, said or heard…"
        />
        <button type="submit" disabled={loading}>
          {loading ? "Searching…" : "Search"}
        </button>
      </form>

      {error && <p className="error">{error}</p>}

      <ul className="results">
        {results.map((item, i) => (
          <li key={i} className="result">
            <ResultItem item={item} />
          </li>
        ))}
        {!loading && results.length === 0 && (
          <li className="empty">No results yet.</li>
        )}
      </ul>
    </main>
  );
}

function ResultItem({ item }: { item: ContentItem }) {
  const c = item.content as unknown as Record<string, unknown>;
  const text =
    (c.text as string) ?? (c.transcription as string) ?? JSON.stringify(c);
  const when = (c.timestamp as string) ?? "";
  const app = (c.app_name as string) ?? (c.appName as string) ?? "";
  return (
    <>
      <div className="result-meta">
        <span className="badge">{item.type}</span>
        {app && <span className="app">{app}</span>}
        {when && <time>{new Date(when).toLocaleString()}</time>}
      </div>
      <p className="result-text">{text}</p>
    </>
  );
}

export default App;

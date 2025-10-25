import CrawlerPanel from './components/CrawlerPanel';
import EmbeddingPanel from './components/EmbeddingPanel';

export default function Page() {
  return (
    <main className="p-2 max-w-6xl mx-auto space-y-3">
      <CrawlerPanel />
      <EmbeddingPanel />
    </main>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Shell, { card, input } from '../components/Shell.jsx';
import Bar from '../components/Bar.jsx';
import { loadBatchTopics, loadBatches, pctText } from '../progress.js';

/** Faculty/Admin analytics: pick a batch, see per-topic average score and submission count. */
export default function Analytics() {
  const [batches, setBatches] = useState({ data: null, error: '' });
  const [batchId, setBatchId] = useState('');
  const [topics, setTopics] = useState({ data: null, error: '' });

  useEffect(() => {
    let ignore = false;
    loadBatches().then((data) => { if (!ignore) setBatches({ data, error: '' }); }).catch((e) => { if (!ignore) setBatches({ data: null, error: e.message }); });
    return () => { ignore = true; };
  }, []);

  useEffect(() => {
    if (!batchId) return undefined;
    let ignore = false;
    setTopics({ data: null, error: '' });
    loadBatchTopics(batchId).then((data) => { if (!ignore) setTopics({ data, error: '' }); }).catch((e) => { if (!ignore) setTopics({ data: null, error: e.message }); });
    return () => { ignore = true; };
  }, [batchId]);

  return (
    <Shell title="Analytics">
      <h1 className="mb-1 text-2xl font-semibold">Batch analytics</h1>
      <p className="mb-6"><Link to="/manage" className="text-primary hover:underline">Back to Manage</Link></p>
      {batches.error && <p role="alert" className="alert">{batches.error}</p>}
      {!batches.data && !batches.error && <p role="status" className="text-muted">Loading batches…</p>}
      {batches.data?.length === 0 && <p role="status" className="text-muted">No batches yet.</p>}
      {batches.data?.length > 0 && (
        <div className="mb-6 max-w-sm">
          <label htmlFor="batch" className="mb-1 block text-sm font-medium">Batch</label>
          <select id="batch" className={input} value={batchId} onChange={(e) => setBatchId(e.target.value)}>
            <option value="">Select a batch</option>
            {batches.data.map((b) => <option key={b.batchId} value={b.batchId}>{b.name} ({b.academicYear})</option>)}
          </select>
        </div>
      )}
      {batchId && topics.error && <p role="alert" className="alert">{topics.error}</p>}
      {batchId && !topics.data && !topics.error && <p role="status" className="text-muted">Loading analytics…</p>}
      {topics.data?.length === 0 && <p role="status" className="text-muted">No published topics for this batch yet.</p>}
      {batchId && topics.data?.length > 0 && (
        <section aria-labelledby="h-an" className={`${card} overflow-x-auto`}>
          <h2 id="h-an" className="sr-only">Topic results</h2>
          <table className="w-full text-left text-sm">
            <thead className="text-muted">
              <tr>
                <th scope="col" className="py-2 pr-4">Subject</th>
                <th scope="col" className="py-2 pr-4">Topic</th>
                <th scope="col" className="py-2 pr-4">Average score</th>
                <th scope="col" className="py-2 pr-4">Average (bar)</th>
                <th scope="col" className="py-2">Submissions</th>
              </tr>
            </thead>
            <tbody>
              {topics.data.map((t) => (
                <tr key={t.topicId} className="border-t border-border">
                  <td className="py-3 pr-4">{t.subjectTitle}</td>
                  <th scope="row" className="py-3 pr-4 font-medium">{t.topicTitle}</th>
                  <td className="py-3 pr-4">{pctText(t.avgScorePct)}</td>
                  <td className="min-w-24 py-3 pr-4"><Bar value={t.avgScorePct} label={`${t.topicTitle}: ${pctText(t.avgScorePct)}`} /></td>
                  <td className="py-3">{t.submissionCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </Shell>
  );
}

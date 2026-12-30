import { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import Shell from '../components/Shell.jsx';
import Bar from '../components/Bar.jsx';
import { EmptyState, ListState, Panel, StaffHeader, useLoad } from '../components/staff.jsx';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { loadBatchStudents, loadBatchTopics, loadBatches, pctText } from '../progress.js';

const CRUMBS = [['/manage', 'Overview']];

/** Faculty/Admin analytics: pick a batch, see per-topic average score and submission count. */
export default function Analytics() {
  const batches = useLoad(loadBatches, 'batches');
  const [batchId, setBatchId] = useState('');
  const topics = useLoad(() => (batchId ? loadBatchTopics(batchId) : Promise.resolve(null)), batchId);

  const students = useLoad(() => (batchId ? loadBatchStudents(batchId) : Promise.resolve(null)), batchId);

  const picker = batches.data?.length > 0 && (
    <div className="flex items-center gap-2">
      {batchId && <Button variant="outline" size="sm" className="print:hidden" onClick={() => window.print()}>Print report</Button>}
      <Label htmlFor="batch" className="font-normal text-muted-foreground">Batch</Label>
      <Select value={batchId} onValueChange={setBatchId}>
        <SelectTrigger id="batch" size="sm" className="w-56 bg-card"><SelectValue placeholder="Select a batch" /></SelectTrigger>
        <SelectContent>
          {batches.data.map((b) => <SelectItem key={b.batchId} value={String(b.batchId)}>{b.name} ({b.academicYear})</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <Shell title="Analytics">
      <StaffHeader title="Batch analytics" crumbs={CRUMBS}>Average score and submission count per published topic.</StaffHeader>
      <Panel id="h-an" title="Topic results" action={picker}>
        <ListState data={batches.data} error={batches.error} onRetry={batches.reload} loading="Loading batches" empty="No batches yet." emptyHint="Batches created by an administrator show up here." />
        {batches.data?.length > 0 && !batchId && <EmptyState title="Pick a batch" icon={BarChart3}>Choose a batch above to see its topic results.</EmptyState>}
        {batches.data?.length > 0 && batchId && (
          <ListState data={topics.data} error={topics.error} onRetry={topics.reload} loading="Loading analytics" empty="No published topics for this batch yet." />
        )}
        {batchId && topics.data?.length > 0 && (
          <Table label="Topic results">
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Topic</TableHead>
                <TableHead scope="col">Subject</TableHead>
                <TableHead scope="col" className="text-right">Average score</TableHead>
                <TableHead scope="col" className="w-48"><span className="sr-only">Average (bar)</span></TableHead>
                <TableHead scope="col" className="text-right">Submissions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {topics.data.map((t) => (
                <TableRow key={t.topicId}>
                  <TableCell as="th" scope="row" className="font-medium">{t.topicTitle}</TableCell>
                  <TableCell className="text-muted-foreground">{t.subjectTitle}</TableCell>
                  <TableCell className="text-right tabular-nums">{pctText(t.avgScorePct)}</TableCell>
                  <TableCell className="min-w-24"><Bar value={t.avgScorePct} label={`${t.topicTitle}: ${pctText(t.avgScorePct)}`} /></TableCell>
                  <TableCell className="text-right tabular-nums">{t.submissionCount}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>
      {batchId && (
        <Panel id="h-st" title="Student results">
          <ListState data={students.data} error={students.error} onRetry={students.reload} loading="Loading students" empty="No students in this batch yet." />
          {students.data?.length > 0 && (
            <Table label="Student results">
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Student</TableHead>
                  <TableHead scope="col" className="text-right">Average score</TableHead>
                  <TableHead scope="col" className="w-48"><span className="sr-only">Average (bar)</span></TableHead>
                  <TableHead scope="col" className="text-right">Submissions</TableHead>
                  <TableHead scope="col" className="text-right">Practice runs</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.data.map((s) => (
                  <TableRow key={s.studentId}>
                    <TableCell as="th" scope="row" className="font-medium">{s.name}</TableCell>
                    <TableCell className="text-right tabular-nums">{pctText(s.avgScorePct)}</TableCell>
                    <TableCell className="min-w-24"><Bar value={s.avgScorePct} label={`${s.name}: ${pctText(s.avgScorePct)}`} /></TableCell>
                    <TableCell className="text-right tabular-nums">{s.submissionCount}</TableCell>
                    <TableCell className="text-right tabular-nums">{s.practiceRuns}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
      )}
    </Shell>
  );
}

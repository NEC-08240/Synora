import Shell from '../components/Shell.jsx';
import { ListState, Panel, StaffHeader, useLoad } from '../components/staff.jsx';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { api } from '../api.js';

const CRUMBS = [['/manage', 'Overview']];

function Report({ title, id, head, rows }) {
  return (
    <Panel id={id} title={title} className="mb-4">
      <Table>
        <TableHeader><TableRow>{head.map((h) => <TableHead key={h} className="px-5">{h}</TableHead>)}</TableRow></TableHeader>
        <TableBody>
          {rows.map(([key, ...cells]) => (
            <TableRow key={key}>{cells.map((c, i) => <TableCell key={head[i]} className="px-5">{c}</TableCell>)}</TableRow>
          ))}
        </TableBody>
      </Table>
    </Panel>
  );
}

/** Admin only: usage counts, service health, and printable user and batch reports. */
export default function Platform() {
  const { data, error } = useLoad(() => api('GET', '/analytics/platform'), 'platform');
  return (
    <Shell title="Platform">
      <StaffHeader title="Platform usage and health" crumbs={CRUMBS} actions={data && <Button variant="outline" size="sm" className="print:hidden" onClick={() => window.print()}>Print report</Button>}>
        {new Date().toLocaleString()}
      </StaffHeader>
      <ListState data={data && [data]} error={error} loading="Loading platform report" />
      {data && (
        <>
          <Report id="h-health" title="Services" head={['Service', 'State']} rows={[
            ['db', 'Database', data.health.database ? 'Up' : 'Down'],
            ['run', 'C/C++ code runner', data.health.codeRunner ? 'Up' : 'Not reachable'],
            ['ai', 'AI tutor', data.health.tutorConfigured ? 'Configured' : 'Not configured'],
          ]} />
          <Report id="h-week" title="Last 7 days" head={['Activity', 'Count']} rows={[
            ['v', 'Lesson views', data.last7Days.lessonViews],
            ['s', 'Submissions', data.last7Days.submissions],
            ['q', 'Tutor questions', data.last7Days.tutorQuestions],
            ['t', 'Tab switches', data.last7Days.tabSwitches],
            ['p', 'Practice runs', data.last7Days.practiceRuns],
          ]} />
          <Report id="h-users" title="Users" head={['Role', 'Active', 'Total']} rows={data.users.map((u) => [u.role, u.role, u.active, u.total])} />
          <Report id="h-batches" title="Batches" head={['Batch', 'Year', 'Status', 'Active students', 'Submissions']}
            rows={data.batches.map((b) => [b.batchId, b.name, b.academicYear, b.status, b.students, b.submissions])} />
        </>
      )}
    </Shell>
  );
}

import { Link } from 'react-router-dom';
import * as halaqatService from '../../api/halaqatService.js';
import Async from '../../components/common/Async.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import useAsync from '../../components/common/useAsync.js';

export default function MyHalaqat() {
  const st = useAsync(() => halaqatService.list());
  return (
    <div className="grid gap-6 items-start mb-8">
      <PageHeader title="حلقاتي" />
      <Async state={st}>
        {(rows) => (
          <div className="bg-paper-elevated border border-rule rounded-card p-4 overflow-x-auto">
            <DataTable rows={rows} empty="لا توجد حلقات مسندة إليك بعد" columns={[
              { label: 'الحلقة', render: (h) => <Link className="underline" to={`/teacher/halaqat/${h.id}`}>{h.name}</Link> },
              { label: 'الطلاب', render: (h) => h.studentCount || h.student_count || 0 },
              { label: 'المعلّمون', render: (h) => (h.teachers || []).map((t) => t.name || t.full_name).join('، ') },
              { label: '', render: (h) => <Link className="btn btn-sm no-underline grid place-items-center" to={`/teacher/halaqat/${h.id}`}>فتح الحلقة</Link> },
            ]} />
          </div>
        )}
      </Async>
    </div>
  );
}

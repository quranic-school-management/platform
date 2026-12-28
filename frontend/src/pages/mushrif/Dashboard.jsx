import { Link } from 'react-router-dom';
import * as dashboardService from '../../api/dashboardService.js';
import Async from '../../components/common/Async.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import Stats from '../../components/common/Stats.jsx';
import StatusChip from '../../components/common/StatusChip.jsx';
import useAsync from '../../components/common/useAsync.js';
import { fmtDate, fmtLongDate, fmtTime } from '../../components/common/format.js';

export default function Dashboard() {
  const st = useAsync(() => dashboardService.get());
  return (
    <div className="grid gap-6 items-start mb-8">
      <PageHeader title="لوحة المتابعة" sub={fmtLongDate()} />
      <Async state={st}>
        {(d) => (
          <>
            <Stats items={[[d.halaqat, 'حلقات'], [d.students, 'طلاب نشطون'], [d.teachers, 'معلمون نشطون'], [d.activeSessions, 'جلسات جارية'], [d.attendanceRate == null ? '—' : `${d.attendanceRate}%`, 'نسبة حضور الطلاب']]} />
            <div className="bg-paper-elevated border border-rule rounded-card p-4 overflow-x-auto">
              <div className="flex flex-wrap justify-between items-center gap-4 mb-2">
                <h2 className="m-0">آخر الجلسات</h2>
                <Link className="underline" to="/mushrif/attendance">عرض الحضور</Link>
              </div>
              <DataTable rows={d.recentSessions} empty="لا توجد جلسات بعد" columns={[
                { label: 'الحلقة', render: (s) => s.halaqaName },
                { label: 'المعلّم', render: (s) => s.teacherName },
                { label: 'التاريخ', render: (s) => fmtDate(s.date) },
                { label: 'البداية', render: (s) => fmtTime(s.startedAt) },
                { label: 'الحالة', render: (s) => <StatusChip status={s.status} /> },
                { label: '', render: (s) => <Link className="underline" to={`/mushrif/session/${s.id}`}>عرض</Link> },
              ]} />
            </div>
          </>
        )}
      </Async>
    </div>
  );
}

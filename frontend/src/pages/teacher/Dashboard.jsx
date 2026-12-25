import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as dashboardService from '../../api/dashboardService.js';
import * as halaqatService from '../../api/halaqatService.js';
import { useAuth } from '../../api/AuthContext.jsx';
import Async from '../../components/common/Async.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import { Empty } from '../../components/common/States.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import StatusChip from '../../components/common/StatusChip.jsx';
import useAsync from '../../components/common/useAsync.js';
import { fmtDate, fmtTime } from '../../components/common/format.js';

export default function Dashboard() {
  const { user } = useAuth();
  const nav = useNavigate();
  const st = useAsync(() => dashboardService.get());
  const [error, setError] = useState('');
  const start = async (id) => {
    setError('');
    try { const s = await halaqatService.startSession(id); nav(`/teacher/session/${s.id}`); } catch (e) { setError(e.message); }
  };
  return (
    <div className="grid gap-6 items-start mb-8">
      <PageHeader title="لوحة المعلّم" sub={`مرحبًا، ${user.full_name || user.name}`} />
      {error && <p className="text-danger bg-danger-soft border border-danger rounded-pill py-2 px-3 font-medium" role="alert">{error}</p>}
      <Async state={st}>
        {(d) => (
          <>
            {d.halaqat.length === 0
              ? <Empty title="لا توجد حلقات مسندة إليك بعد">سيعيّن المشرف حلقاتك قريبًا.</Empty>
              : (
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(16rem,100%),1fr))] gap-4">
                  {d.halaqat.map((h) => (
                    <div className="bg-paper-elevated border border-rule rounded-card p-4 grid gap-2 content-between" key={h.id}>
                      <h3>{h.name}</h3>
                      <p>{h.studentCount || h.student_count || 0} طلاب</p>
                      <p className="text-muted text-sm">{(h.teachers || []).map((t) => t.name || t.full_name).join('، ')}</p>
                      <div className="flex flex-wrap gap-4 items-end">
                        <Link className="btn no-underline grid place-items-center" to={`/teacher/halaqat/${h.id}`}>فتح الحلقة</Link>
                        {h.activeSessionId
                          ? <Link className="btn btn-primary no-underline grid place-items-center" to={`/teacher/session/${h.activeSessionId}`}>متابعة الجلسة</Link>
                          : <button type="button" className="btn btn-primary" onClick={() => start(h.id)}>بدء جلسة جديدة</button>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            <div className="bg-paper-elevated border border-rule rounded-card p-4 overflow-x-auto">
              <h2>حضوري</h2>
              <p className="text-muted text-sm mb-4">يُسجَّل حضورك من بداية الجلسة ونهايتها.</p>
              <DataTable rows={d.myAttendance} empty="لا توجد جلسات سابقة" columns={[
                { label: 'التاريخ', render: (s) => fmtDate(s.date) },
                { label: 'الحلقة', render: (s) => s.halaqaName },
                { label: 'البداية', render: (s) => fmtTime(s.startedAt) },
                { label: 'النهاية', render: (s) => fmtTime(s.endedAt) },
                { label: 'الحالة', render: (s) => <StatusChip status={s.status} /> },
              ]} />
            </div>
          </>
        )}
      </Async>
    </div>
  );
}

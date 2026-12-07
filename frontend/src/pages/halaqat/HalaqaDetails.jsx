import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import * as halaqatService from '../../api/halaqatService.js';
import { useAuth } from '../../api/AuthContext.jsx';
import Async from '../../components/common/Async.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import StatusChip from '../../components/common/StatusChip.jsx';
import useAsync from '../../components/common/useAsync.js';
import { fmtDate, fmtTime, ROLE_HOME } from '../../components/common/format.js';

export default function HalaqaDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const base = ROLE_HOME[user.role];
  const st = useAsync(async () => ({ h: await halaqatService.get(id), sessions: await halaqatService.sessions(id) }), [id]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const start = async () => {
    setBusy(true); setError('');
    try { const s = await halaqatService.startSession(id); nav(`/teacher/session/${s.id}`); } catch (e) { setError(e.message); setBusy(false); }
  };
  return (
    <div className="grid gap-6 items-start mb-8">
      <Async state={st}>
        {({ h, sessions }) => (
          <>
            <PageHeader title={h.name} sub={`${h.studentCount} طلاب`}>
              {user.role === 'teacher' && (h.activeSessionId
                ? <Link className="btn btn-primary no-underline grid place-items-center" to={`/teacher/session/${h.activeSessionId}`}>متابعة الجلسة</Link>
                : <button type="button" className="btn btn-primary" onClick={start} disabled={busy}>بدء جلسة جديدة</button>)}
              {user.role === 'mushrif' && <Link className="btn no-underline grid place-items-center" to={`/mushrif/halaqat/${h.id}/edit`}>تعديل الحلقة</Link>}
            </PageHeader>
            {error && <p className="text-danger bg-danger-soft border border-danger rounded-pill py-2 px-3 font-medium" role="alert">{error}</p>}
            <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] max-lg:grid-cols-1 gap-6 items-start">
              <div className="bg-paper-elevated border border-rule rounded-card p-4 overflow-x-auto">
                <h2>الطلاب</h2>
                <DataTable rows={h.students || []} empty="لا يوجد طلاب في هذه الحلقة بعد" columns={[
                  { label: 'الطالب', render: (s) => s.name || s.full_name },
                  { label: 'الحالة', render: (s) => <span className={`inline-block px-2 rounded-pill text-[0.8125rem] font-medium ${s.is_active !== false ? 'bg-success-soft text-success' : 'bg-paper-sunken text-muted'}`}>{s.is_active !== false ? 'نشط' : 'معطّل'}</span> },
                ]} />
              </div>
              <div className="bg-paper-elevated border border-rule rounded-card p-4 overflow-x-auto">
                <h2>المعلّمون</h2>
                <DataTable rows={h.teachers || []} empty="لا يوجد معلّم معيّن" columns={[{ label: 'المعلّم', render: (t) => t.name || t.full_name }]} />
              </div>
            </div>
            <div className="bg-paper-elevated border border-rule rounded-card p-4 overflow-x-auto">
              <h2>الجلسات السابقة</h2>
              <DataTable rows={sessions} empty="لا توجد جلسات بعد" columns={[
                { label: 'التاريخ', render: (s) => fmtDate(s.date) },
                { label: 'المعلّم', render: (s) => s.teacherName },
                { label: 'البداية', render: (s) => fmtTime(s.startedAt) },
                { label: 'النهاية', render: (s) => fmtTime(s.endedAt) },
                { label: 'الحالة', render: (s) => <StatusChip status={s.status} /> },
                { label: '', render: (s) => <Link className="underline" to={`${base}/session/${s.id}`}>عرض</Link> },
              ]} />
            </div>
          </>
        )}
      </Async>
    </div>
  );
}

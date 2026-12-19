import { useState } from 'react';
import * as attendanceService from '../../api/attendanceService.js';
import * as halaqatService from '../../api/halaqatService.js';
import Async from '../../components/common/Async.jsx';
import DataTable from '../../components/common/DataTable.jsx';
import Field from '../../components/common/Field.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import Seg from '../../components/common/Seg.jsx';
import StatusChip from '../../components/common/StatusChip.jsx';
import useAsync from '../../components/common/useAsync.js';
import { fmtDate, fmtTime } from '../../components/common/format.js';

export default function Attendance() {
  const [tab, setTab] = useState('students');
  return (
    <div className="grid gap-6 items-start mb-8">
      <PageHeader title="متابعة الحضور" />
      <Seg label="نوع الحضور" value={tab} onChange={setTab} options={[['students', 'الطلاب'], ['teachers', 'المعلمون']]} />
      {tab === 'students' ? <StudentsAttendance /> : <TeachersAttendance />}
    </div>
  );
}

function StudentsAttendance() {
  const [halaqaId, setHalaqaId] = useState('');
  const hs = useAsync(() => halaqatService.list());
  const st = useAsync(() => attendanceService.students({ halaqaId }), [halaqaId]);
  return (
    <>
      <div className="flex flex-wrap gap-4 items-end">
        <Field as="select" id="att-halaqa" label="الحلقة" value={halaqaId} onChange={(e) => setHalaqaId(e.target.value)} className="w-full sm:w-auto sm:min-w-52">
          <option value="">كل الحلقات</option>
          {(hs.data || []).map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
        </Field>
      </div>
      <Async state={st}>
        {(rows) => (
          <div className="bg-paper-elevated border border-rule rounded-card p-4 overflow-x-auto">
            <DataTable rows={rows} empty="لا توجد سجلات حضور" columns={[
              { label: 'التاريخ', render: (r) => fmtDate(r.date) },
              { label: 'الطالب', render: (r) => r.studentName || r.student_name || r.full_name },
              { label: 'الحلقة', render: (r) => r.halaqaName || r.halaqa_name },
              { label: 'الحالة', render: (r) => <StatusChip status={r.status} /> },
            ]} />
          </div>
        )}
      </Async>
    </>
  );
}

function TeachersAttendance() {
  const st = useAsync(() => attendanceService.teachers());
  return (
    <Async state={st}>
      {(rows) => (
        <div className="bg-paper-elevated border border-rule rounded-card p-4 overflow-x-auto">
          <p className="text-muted text-sm mb-4">يُسجَّل حضور المعلّم من بداية الجلسة (دخول) ونهايتها (خروج).</p>
          <DataTable rows={rows} empty="لا توجد سجلات" columns={[
            { label: 'المعلّم', render: (s) => s.teacherName || s.full_name },
            { label: 'التاريخ', render: (s) => fmtDate(s.date || s.attendance_date) },
            { label: 'الحالة', render: (s) => <StatusChip status={s.status} /> },
          ]} />
        </div>
      )}
    </Async>
  );
}

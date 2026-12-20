import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import * as attendanceService from '../../api/attendanceService.js';
import * as dashboardService from '../../api/dashboardService.js';
import * as recordsService from '../../api/recordsService.js';
import { useAuth } from '../../api/AuthContext.jsx';
import AttendanceSheet from '../../components/attendance/AttendanceSheet.jsx';
import Async from '../../components/common/Async.jsx';
import Modal from '../../components/common/Modal.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import { Empty } from '../../components/common/States.jsx';
import Stats from '../../components/common/Stats.jsx';
import StatusChip from '../../components/common/StatusChip.jsx';
import useAsync from '../../components/common/useAsync.js';
import { fmtDate, fmtTime } from '../../components/common/format.js';
import RecordForm from '../../components/quran/RecordForm.jsx';
import RecordList from '../../components/quran/RecordList.jsx';

export default function Session() {
  const { id } = useParams();
  return id ? <Workspace id={id} /> : <ActiveSession />;
}

function ActiveSession() {
  const st = useAsync(() => dashboardService.get());
  return (
    <div className="grid gap-6 items-start mb-8">
      <PageHeader title="مساحة الجلسة" />
      <Async state={st}>
        {(d) => (d.activeSessions?.length
          ? <Navigate to={`/teacher/session/${d.activeSessions[0].id}`} replace />
          : <Empty title="لا توجد جلسة جارية">ابدأ جلسة جديدة من صفحة حلقتك.</Empty>)}
      </Async>
      <div className="flex flex-wrap gap-4 items-end"><Link className="btn no-underline grid place-items-center" to="/teacher/halaqat">حلقاتي</Link></div>
    </div>
  );
}

function Workspace({ id }) {
  const { user } = useAuth();
  const st = useAsync(() => attendanceService.session(id), [id]);
  return (
    <div className="grid gap-6 items-start mb-8">
      <Async state={st}>{(d) => <Body key={d.session.status} d={d} user={user} reload={st.reload} />}</Async>
    </div>
  );
}

function Body({ d, user, reload }) {
  const s = d.session;
  const readOnly = user.role !== 'teacher' || s.status !== 'active' || (s.teacher_id && s.teacher_id !== user.id);
  const [marks, setMarks] = useState(() => Object.fromEntries(d.attendance.map((a) => [a.studentId || a.student_id, a.status])));
  const [records, setRecords] = useState(d.records);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [msgType, setMsgType] = useState('ok');
  const [ending, setEnding] = useState(false);
  const [busy, setBusy] = useState(false);
  const entries = () => Object.entries(marks).map(([studentId, status]) => ({ studentId, status }));
  const count = (k) => Object.values(marks).filter((v) => v === k).length;
  const unmarked = d.students.length - Object.values(marks).filter((v) => v && v !== 'not_recorded').length;

  const save = async () => {
    setSaving(true); setMsg('');
    try {
      const list = entries();
      if (list.length) await attendanceService.save(s.id, list);
      setMsgType('ok');
      setMsg('تم حفظ الحضور');
    } catch (e) {
      setMsgType('err');
      setMsg(e.message);
    } finally {
      setSaving(false);
    }
  };
  const finish = async () => {
    setBusy(true); setMsg('');
    try {
      const list = entries();
      if (list.length) await attendanceService.save(s.id, list);
      await attendanceService.end(s.id);
      setEnding(false);
      reload();
    } catch (e) {
      setMsgType('err');
      setMsg(e.message);
      setEnding(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="مساحة الجلسة" sub={`${s.halaqaName}, ${fmtDate(s.date)}`} />
      <div className="rounded-card bg-paper-elevated border border-rule shadow-card overflow-hidden">
        <div className="bg-brand text-on-brand py-4 px-4 sm:px-6 flex justify-between items-center gap-4 flex-wrap">
          <div className="min-w-0">
            <h3>{s.halaqaName}</h3>
            <span className="text-sm">بدأت {fmtTime(s.startedAt)}{s.endedAt ? `، انتهت ${fmtTime(s.endedAt)}` : ''}</span>
          </div>
          <StatusChip status={s.status} />
          {!readOnly && <button type="button" className="btn btn-primary btn-sm" onClick={() => setEnding(true)}>إنهاء الجلسة</button>}
        </div>
      </div>
      {msg && (
        <p
          className={msgType === 'err' ? 'text-danger bg-danger-soft border border-danger rounded-pill py-2 px-3 font-medium' : 'text-success font-medium'}
          role={msgType === 'err' ? 'alert' : 'status'}
        >
          {msg}
        </p>
      )}
      <AttendanceSheet students={d.students} value={marks} onChange={setMarks} onSave={save} saving={saving} disabled={readOnly} />
      {!readOnly && (
        <RecordForm
          students={d.students}
          onSubmit={async (p) => {
            const r = await recordsService.create(s.id, p);
            const studentName = r.studentName || d.students.find((st) => st.id === p.studentId)?.name;
            setRecords((x) => [{ ...r, studentName }, ...x]);
          }}
        />
      )}
      <div className="bg-paper-elevated border border-rule rounded-card p-4 overflow-x-auto">
        <h2>سجلات الحفظ والمراجعة في هذه الجلسة</h2>
        <RecordList
          records={records}
          showStudent
          empty="لا توجد سجلات في هذه الجلسة بعد"
          onDelete={readOnly ? undefined : async (r) => {
            setMsg('');
            try {
              await recordsService.remove(r.id);
              setRecords((x) => x.filter((y) => y.id !== r.id));
              setMsgType('ok');
              setMsg('تم حذف سجل التلاوة');
            } catch (e) {
              setMsgType('err');
              setMsg(e.message);
            }
          }}
        />
      </div>
      {ending && (
        <Modal title="إنهاء الجلسة؟" onClose={() => setEnding(false)}
          actions={<><button type="button" className="btn btn-primary" disabled={busy} onClick={finish}>تأكيد الإنهاء</button><button type="button" className="btn" onClick={() => setEnding(false)}>العودة إلى الحضور</button></>}>
          <p>سيُسجَّل وقت النهاية تلقائيًا ويُغلق سجل الحضور.</p>
          <Stats items={[[count('present'), 'حاضر'], [count('absent'), 'غائب'], [count('not_recorded'), 'لم يُسجَّل']]} />
          {unmarked > 0 && <p className="text-danger bg-danger-soft border border-danger rounded-pill py-2 px-3 font-medium" role="alert">{unmarked} طلاب بلا تسجيل حضور، وسيُحتسبون غائبين عند الإنهاء.</p>}
        </Modal>
      )}
    </>
  );
}

import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import * as halaqatService from '../../api/halaqatService.js';
import * as studentService from '../../api/studentService.js';
import * as teacherService from '../../api/teacherService.js';
import Async from '../../components/common/Async.jsx';
import Field from '../../components/common/Field.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import useAsync from '../../components/common/useAsync.js';

const toggle = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

export default function HalaqaForm() {
  const { id } = useParams();
  const st = useAsync(() => Promise.all([teacherService.list(), studentService.list(), id ? halaqatService.get(id) : Promise.resolve(null)]), [id]);
  return (
    <div className="grid gap-6 items-start mb-8">
      <PageHeader title={id ? 'تعديل الحلقة' : 'حلقة جديدة'} />
      <Async state={st}>{([teachers, students, halaqa]) => <FormBody teachers={teachers} students={students} halaqa={halaqa} />}</Async>
    </div>
  );
}

function FormBody({ teachers, students, halaqa }) {
  const nav = useNavigate();
  const loc = useLocation();
  const [name, setName] = useState(halaqa?.name || '');
  const [description, setDescription] = useState(halaqa?.description || '');
  const [teacherIds, setTeacherIds] = useState(halaqa?.teacherIds || []);
  const [studentIds, setStudentIds] = useState(halaqa?.students ? halaqa.students.map((s) => s.id) : []);
  const [error, setError] = useState(loc.state?.warning || '');
  const [nameError, setNameError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    const trimmedName = name.trim();
    if (!trimmedName) { setNameError('اسم الحلقة مطلوب'); return; }
    setNameError('');
    setBusy(true);
    try {
      const payload = {
        name: trimmedName,
        description: description.trim() || null,
        teacherIds,
        studentIds,
      };
      const h = halaqa ? await halaqatService.update(halaqa.id, payload) : await halaqatService.create(payload);
      nav(`/mushrif/halaqat/${h.id}`, { replace: Boolean(halaqa) });
    } catch (x) {
      if (x.createdHalaqaId) {
        nav(`/mushrif/halaqat/${x.createdHalaqaId}/edit`, {
          replace: true,
          state: { warning: x.message },
        });
        return;
      }
      setError(x.message);
    } finally {
      setBusy(false);
    }
  }

  const selectableTeachers = teachers.filter((t) => t.active || teacherIds.includes(t.id));
  const selectableStudents = students.filter((s) => s.active || studentIds.includes(s.id));

  return (
    <form className="bg-paper-elevated border border-rule rounded-card p-4 grid gap-6 items-start" noValidate onSubmit={submit} aria-label="نموذج الحلقة">
      {error && <p className="text-danger bg-danger-soft border border-danger rounded-pill py-2 px-3 font-medium" role="alert">{error}</p>}
      <Field
        id="halaqa-name"
        label="اسم الحلقة"
        value={name}
        error={nameError}
        onChange={(e) => {
          setName(e.target.value);
          if (nameError) setNameError('');
        }}
      />
      <Field
        id="halaqa-description"
        label="وصف الحلقة (اختياري)"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <div>
        <h3>المعلّمون</h3>
        <p className="text-muted text-sm">يمكن تعيين أكثر من معلّم للحلقة الواحدة.</p>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(11rem,100%),1fr))] gap-2 mt-3">
          {selectableTeachers.length === 0 ? (
            <p className="text-muted text-sm">لا يوجد معلّمون نشطون.</p>
          ) : (
            selectableTeachers.map((t) => (
              <label className="flex gap-2 items-center min-h-11 px-3 border border-rule rounded-pill bg-paper-elevated cursor-pointer" key={t.id}>
                <input type="checkbox" className="w-5 h-5 accent-ink" checked={teacherIds.includes(t.id)} onChange={() => setTeacherIds(toggle(teacherIds, t.id))} />
                <span>{t.name || t.full_name}</span>
                {!t.active && <span className="text-xs text-muted">(معطّل)</span>}
              </label>
            ))
          )}
        </div>
      </div>
      <div>
        <h3>الطلاب</h3>
        <p className="text-muted text-sm">الطالب ينتمي إلى حلقة واحدة؛ اختيار طالب من حلقة أخرى ينقله إلى هذه الحلقة.</p>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(11rem,100%),1fr))] gap-2 mt-3">
          {selectableStudents.length === 0 ? (
            <p className="text-muted text-sm">لا يوجد طلاب نشطون.</p>
          ) : (
            selectableStudents.map((s) => (
              <label className="flex gap-2 items-center min-h-11 px-3 border border-rule rounded-pill bg-paper-elevated cursor-pointer" key={s.id}>
                <input type="checkbox" className="w-5 h-5 accent-ink" checked={studentIds.includes(s.id)} onChange={() => setStudentIds(toggle(studentIds, s.id))} />
                <span className="min-w-0 truncate">{s.name || s.full_name}</span>
                {s.halaqaId && s.halaqaId !== halaqa?.id && s.halaqaName && (
                  <span className="text-xs text-muted">({s.halaqaName})</span>
                )}
                {!s.active && <span className="text-xs text-muted">(معطّل)</span>}
              </label>
            ))
          )}
        </div>
        <p className="tabular-nums text-muted text-sm mt-3">{studentIds.length} طلاب مختارون</p>
      </div>
      <div className="flex flex-wrap gap-4 items-end">
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'جارٍ الحفظ…' : 'حفظ الحلقة'}</button>
        <button type="button" className="btn" disabled={busy} onClick={() => nav(halaqa ? `/mushrif/halaqat/${halaqa.id}` : '/mushrif/halaqat')}>إلغاء</button>
      </div>
    </form>
  );
}

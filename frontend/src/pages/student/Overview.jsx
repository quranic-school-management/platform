import { Link } from 'react-router-dom';
import * as dashboardService from '../../api/dashboardService.js';
import * as recordsService from '../../api/recordsService.js';
import { useAuth } from '../../api/AuthContext.jsx';
import { getSurah, TOTAL_AYAT } from '../../api/data/quran.js';
import Async from '../../components/common/Async.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import Stats from '../../components/common/Stats.jsx';
import useAsync from '../../components/common/useAsync.js';
import RecordList from '../../components/quran/RecordList.jsx';

export default function Overview() {
  const { user } = useAuth();
  const st = useAsync(async () => {
    const d = await dashboardService.get();
    const recent = (await recordsService.list({ studentId: user.id })).slice(0, 5);
    return { d, recent };
  }, [user.id]);
  return (
    <div className="grid gap-6 items-start mb-8">
      <PageHeader title="نظرة عامة" sub="ملخص التقدم في الحفظ والمراجعة" />
      <Async state={st}>
        {({ d, recent }) => {
          const p = d.progress;
          const pct = Math.min(100, Math.round((p.memorizedAyat * 100) / TOTAL_AYAT));
          return (
            <>
              <div className="bg-paper-elevated border border-rule rounded-card p-4">
                <h2>البيانات الشخصية</h2>
                <p><strong>{d.student?.name || user.full_name}</strong></p>
                <p className="text-muted text-sm">الحلقة: {d.halaqa ? d.halaqa.name : 'غير مسجّل في حلقة'}{d.halaqa?.teachers?.length ? `، المعلّمون: ${d.halaqa.teachers.map((t) => t.name || t.full_name).join('، ')}` : ''}</p>
              </div>
              <Stats items={[
                [`${p.memorizedAyat} آية`, 'محفوظة (دون تكرار)'],
                [p.surahsTouched, 'سور بدأ حفظها'],
                [p.last ? `${getSurah(p.last.surah)?.name || ''} ${p.last.ayah}` : '—', 'آخر موضع حفظ'],
                [p.attendance.rate == null ? '—' : `${p.attendance.rate}%`, 'نسبة الحضور'],
              ]} />
              <div className="bg-paper-elevated border border-rule rounded-card p-4">
                <h2>التقدم</h2>
                <p className="font-display font-bold text-4xl leading-snug tabular-nums">{pct}%</p>
                <div className="h-2.5 bg-paper-elevated border border-ink rounded-full overflow-hidden my-1" role="img" aria-label={`${pct}% من آيات القرآن`}>
                  <i className="block h-full bg-accent" style={{ width: `${pct}%` }} />
                </div>
                <p className="text-muted text-sm tabular-nums">{p.memorizedAyat} من {TOTAL_AYAT} آية. مرات المراجعة المسجّلة: {p.revisionCount}</p>
              </div>
              <div className="bg-paper-elevated border border-rule rounded-card p-4 overflow-x-auto">
                <div className="flex flex-wrap justify-between items-center gap-4 mb-2"><h2 className="m-0">آخر ما سُجّل</h2><Link className="underline" to="/student/logs">كل السجل</Link></div>
                <RecordList records={recent} empty="لا توجد سجلات بعد" />
              </div>
              <div className="bg-paper-elevated border border-rule rounded-card p-4">
                <h2>كشف النقاط</h2>
                <p className="text-muted text-sm">هذه الميزة بانتظار المواصفات. <Link className="underline" to="/student/reports">التفاصيل</Link></p>
              </div>
            </>
          );
        }}
      </Async>
    </div>
  );
}

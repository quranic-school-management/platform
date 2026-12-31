import PageHeader from '../components/common/PageHeader.jsx';

/** Placeholder: report cards await specifications. */
export default function Reports() {
  return (
    <div className="grid gap-6 items-start mb-8">
      <PageHeader title="كشف النقاط" />
      <div className="bg-paper-elevated border border-rule rounded-card p-4 overflow-x-auto grid gap-4 justify-items-center text-center">
        <span className="inline-block px-2 rounded-pill text-[0.8125rem] font-medium bg-paper-sunken text-muted">قيد الإعداد</span>
        <h2>هذه الميزة بانتظار المواصفات</h2>
        <p className="text-muted">ستُضاف صفحة كشف النقاط عند تحديد معايير التقييم وشكل الكشف. لا تُعرض هنا درجات أو تقييمات.</p>
      </div>
    </div>
  );
}

import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../api/AuthContext.jsx';
import { ROLE_HOME } from '../components/common/format.js';

export default function Unauthorized() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const home = user ? ROLE_HOME[user.role] : null;
  const hasHome = home && home !== '/unauthorized';

  const handleLogout = async () => {
    await logout();
    nav('/login', { replace: true });
  };

  return (
    <div className="grid gap-4 justify-items-center text-center py-8">
      <h1>غير مصرّح بالوصول</h1>
      <p className="text-muted">
        {user && !hasHome
          ? 'حسابك مفعّل، ولا توجد واجهة متاحة لهذا الدور في هذه المرحلة.'
          : 'ليست لديك صلاحية لعرض هذه الصفحة.'}
      </p>
      <div className="flex flex-wrap gap-3 justify-center">
        {hasHome && (
          <Link className="btn btn-primary no-underline grid place-items-center" to={home}>
            العودة إلى لوحتي
          </Link>
        )}
        {user ? (
          <button type="button" className={`btn ${hasHome ? '' : 'btn-primary'}`} onClick={handleLogout}>
            تسجيل الخروج
          </button>
        ) : (
          <Link className="btn btn-primary no-underline grid place-items-center" to="/login">
            تسجيل الدخول
          </Link>
        )}
      </div>
    </div>
  );
}

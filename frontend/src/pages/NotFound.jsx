import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../api/AuthContext.jsx';
import { ROLE_HOME } from '../components/common/format.js';

export default function NotFound() {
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
      <h1>الصفحة غير موجودة</h1>
      <p className="text-muted">تحقق من الرابط أو عد إلى الصفحة الرئيسية.</p>
      <div className="flex flex-wrap gap-3 justify-center">
        {hasHome ? (
          <Link className="btn btn-primary no-underline grid place-items-center" to={home}>
            العودة إلى لوحتي
          </Link>
        ) : user ? (
          <button type="button" className="btn btn-primary" onClick={handleLogout}>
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

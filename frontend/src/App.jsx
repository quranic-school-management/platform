import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./api/AuthContext.jsx";
import ProtectedRoute from "./components/guards/ProtectedRoute.jsx";
import { Loading } from "./components/common/States.jsx";
import AppLayout from "./layout/AppLayout.jsx";
import AuthLayout from "./layout/AuthLayout.jsx";
import Login from "./pages/Login.jsx";
import ChangePassword from "./pages/ChangePassword.jsx";
import NotFound from "./pages/NotFound.jsx";
import Unauthorized from "./pages/Unauthorized.jsx";
import HalaqaDetails from "./pages/halaqat/HalaqaDetails.jsx";
import HalaqaForm from "./pages/halaqat/HalaqaForm.jsx";
import Halaqat from "./pages/halaqat/Halaqat.jsx";
import Attendance from "./pages/mushrif/Attendance.jsx";
import Users from "./pages/mushrif/Users.jsx";
import MyHalaqat from "./pages/teacher/MyHalaqat.jsx";
import Session from "./pages/teacher/Session.jsx";
function Home() {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.must_change_password)
    return <Navigate to="/change-password" replace />;
  if (user.role === "mushrif") return <Navigate to="/mushrif" replace />;
  if (user.role === "teacher") return <Navigate to="/teacher" replace />;
  return <Navigate to="/unauthorized" replace />;
}
const guard = (role) => (
  <ProtectedRoute roles={[role]}>
    <AppLayout />
  </ProtectedRoute>
);
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/change-password" element={<ChangePassword />} />
        <Route path="/unauthorized" element={<Unauthorized />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="/mushrif" element={guard("mushrif")}>
        <Route index element={<Navigate to="halaqat" replace />} />
        <Route path="halaqat" element={<Halaqat />} />
        <Route path="halaqat/new" element={<HalaqaForm />} />
        <Route path="halaqat/:id" element={<HalaqaDetails />} />
        <Route path="halaqat/:id/edit" element={<HalaqaForm />} />
        <Route path="users" element={<Users />} />
        <Route path="attendance" element={<Attendance />} />
        <Route path="session/:id" element={<Session />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="/teacher" element={guard("teacher")}>
        <Route index element={<Navigate to="halaqat" replace />} />
        <Route path="halaqat" element={<MyHalaqat />} />
        <Route path="halaqat/:id" element={<HalaqaDetails />} />
        <Route path="session" element={<Session />} />
        <Route path="session/:id" element={<Session />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}

import { useEffect } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router';
import { pageTitle } from './lib/a11y.js';
import { AuthProvider, useAuth } from './lib/auth.jsx';
import { DialogProvider, OfflineBanner, ToastProvider } from './components/ui.jsx';
import Layout from './components/Layout.jsx';
import ReLogin from './components/ReLogin.jsx';
import Login from './pages/Login.jsx';
import Tables from './pages/staff/Tables.jsx';
import SessionPage from './pages/staff/Session.jsx';
import Customers from './pages/staff/Customers.jsx';
import CustomerProfile from './pages/staff/CustomerProfile.jsx';
import Appointments from './pages/staff/Appointments.jsx';
import Stock from './pages/staff/Stock.jsx';
import Receive from './pages/staff/Receive.jsx';
import StockQr from './pages/staff/StockQr.jsx';
import Orders from './pages/staff/Orders.jsx';
import Receipt from './pages/staff/Receipt.jsx';
import MyWork from './pages/staff/MyWork.jsx';
import Alerts from './pages/staff/Alerts.jsx';
import Dashboard from './pages/manage/Dashboard.jsx';
import Reports from './pages/manage/Reports.jsx';
import InventoryLogs from './pages/manage/InventoryLogs.jsx';
import Promotions from './pages/manage/Promotions.jsx';
import PurchaseOrders from './pages/manage/PurchaseOrders.jsx';
import Products from './pages/admin/Products.jsx';
import Presets from './pages/admin/Presets.jsx';
import Services from './pages/admin/Services.jsx';
import Vouchers from './pages/admin/Vouchers.jsx';
import StaffAdmin from './pages/admin/Staff.jsx';
import TablesAdmin from './pages/admin/TablesAdmin.jsx';
import Audit from './pages/admin/Audit.jsx';
import ShopQr from './pages/admin/ShopQr.jsx';
import CustomerLogin from './pages/customer/CustomerLogin.jsx';
import Register from './pages/customer/Register.jsx';
import CustomerHome from './pages/customer/CustomerHome.jsx';

function RequireStaff({ role = 'staff', children }) {
  const { user, can } = useAuth();
  if (!user || user.kind !== 'staff') return <Navigate to="/login" replace />;
  if (!can(role)) {
    return (
      <div className="card mx-auto max-w-md space-y-3 text-center">
        <h2 className="text-lg font-semibold">ไม่มีสิทธิ์เข้าหน้านี้</h2>
        <p className="text-sm text-stone-600">หน้านี้เปิดได้เฉพาะ{role === 'admin' ? 'ผู้ดูแลระบบ (Admin)' : 'ผู้จัดการ (Manager) ขึ้นไป'} — ถ้าจำเป็นต้องใช้ ให้แจ้งผู้จัดการร้าน</p>
        <Link to="/tables" className="btn-primary">← กลับหน้าโต๊ะ</Link>
      </div>
    );
  }
  return children;
}
function RequireCustomer({ children }) {
  const { user } = useAuth();
  if (!user || user.kind !== 'customer') return <Navigate to="/c/login" replace />;
  return children;
}
function Home() {
  const { user } = useAuth();
  if (user?.kind === 'customer') return <Navigate to="/c" replace />;
  if (user?.kind === 'staff') return <Navigate to="/tables" replace />;
  return <Navigate to="/login" replace />;
}

/** ชื่อแท็บเบราว์เซอร์ตามหน้า (เดิมทุกหน้าชื่อ "Salon CRM" เหมือนกัน) */
function TitleSync() {
  const { pathname } = useLocation();
  useEffect(() => { document.title = pageTitle(pathname); }, [pathname]);
  return null;
}

const m = (role, el) => <RequireStaff role={role}>{el}</RequireStaff>;

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <DialogProvider>
        <OfflineBanner />
        <BrowserRouter>
          <TitleSync />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/c/login" element={<CustomerLogin />} />
            <Route path="/c" element={<RequireCustomer><CustomerHome /></RequireCustomer>} />
            <Route path="/receipt/:id" element={<RequireStaff><Receipt /></RequireStaff>} />
            <Route element={<RequireStaff><Layout /></RequireStaff>}>
              <Route path="/tables" element={<Tables />} />
              <Route path="/sessions/:id" element={<SessionPage />} />
              <Route path="/customers" element={<Customers />} />
              <Route path="/customers/:id" element={<CustomerProfile />} />
              <Route path="/appointments" element={<Appointments />} />
              <Route path="/receive" element={<Receive />} />
              <Route path="/stock" element={<Stock />} />
              <Route path="/stock-qr" element={<StockQr />} />
              <Route path="/orders" element={<Orders />} />
              <Route path="/my-work" element={<MyWork />} />
              <Route path="/alerts" element={<Alerts />} />
              <Route path="/dashboard" element={m('manager', <Dashboard />)} />
              <Route path="/reports" element={m('manager', <Reports />)} />
              <Route path="/inventory-logs" element={m('manager', <InventoryLogs />)} />
              <Route path="/promotions" element={m('manager', <Promotions />)} />
              <Route path="/purchase-orders" element={m('manager', <PurchaseOrders />)} />
              <Route path="/admin/products" element={m('admin', <Products />)} />
              <Route path="/admin/presets" element={m('admin', <Presets />)} />
              <Route path="/admin/services" element={m('admin', <Services />)} />
              <Route path="/admin/vouchers" element={m('admin', <Vouchers />)} />
              <Route path="/admin/staff" element={m('admin', <StaffAdmin />)} />
              <Route path="/admin/tables" element={m('admin', <TablesAdmin />)} />
              <Route path="/admin/audit" element={m('admin', <Audit />)} />
              <Route path="/admin/qr" element={m('staff', <ShopQr />)} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
        <ReLogin />
        </DialogProvider>
      </ToastProvider>
    </AuthProvider>
  );
}

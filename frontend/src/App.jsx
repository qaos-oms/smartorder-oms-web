import { useCallback, useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/useAuth";
import LandingPage from "./features/landing/pages/LandingPage";
import LoginPage from "./features/auth/pages/LoginPage";
import ForgotPasswordPage from "./features/auth/pages/ForgotPasswordPage";
import ResetPasswordPage from "./features/auth/pages/ResetPasswordPage";
import MainLayout from "./components/layout/MainLayout";
import HelpCenterPage from "./features/help-center/pages/HelpCenterPage";
import DashboardPage from "./features/dashboard/pages/DashboardPage";
import OrderListPage from "./features/orders/pages/OrderListPage";
import OrderDetailPage from "./features/orders/pages/OrderDetailPage";
import DocumentsPage from "./features/documents/pages/DocumentsPage";
import CatalogPage from "./features/catalog/pages/CatalogPage";
import CreateOrderModal from "./features/orders/components/CreateOrderModal";
import SettingsPage from "./features/settings/pages/SettingsPage";
import { orderApi } from "./services/orderService";
import "./App.css";

function HomeEntry() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <main className="auth-page">
        <section
          className="auth-card"
          style={{ textAlign: "center", fontSize: "13px", color: "#6b7280" }}
        >
          Memuat sesi...
        </section>
      </main>
    );
  }

  if (!user) {
    return <LandingPage />;
  }

  return <OrdersWorkspace />;
}

function PublicAuthRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  return children;
}

function OrdersWorkspace() {
  const { user } = useAuth();
  const [activeMenu, setActiveMenu] = useState("Dashboard");
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [ordersError, setOrdersError] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [createOrderOpen, setCreateOrderOpen] = useState(false);

  const fetchOrders = useCallback(async () => {
    try {
      setLoadingOrders(true);
      setOrdersError("");
      const data = await orderApi.getAll();
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      setOrdersError(err.message || "Gagal memuat data pesanan dari server.");
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void fetchOrders();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [fetchOrders]);

  const handleMenuChange = (menu) => {
    setActiveMenu(menu);
    setSelectedOrder(null);
    if (menu !== "Pesanan") setCreateOrderOpen(false);
  };

  const handleSelectOrder = async (order) => {
    setSelectedOrder(null);
    try {
      const freshDetail = await orderApi.getById(order.id);
      setSelectedOrder(freshDetail);
    } catch {
      const cachedOrder = orders.find(
        (item) =>
          String(item.id) === String(order.id) ||
          String(item.dbId) === String(order.id)
      );
      setSelectedOrder(cachedOrder || null);
    }
  };

  const handleNotificationOrderSelect = (orderId) => {
    setActiveMenu("Pesanan");
    setCreateOrderOpen(false);
    void handleSelectOrder({ id: orderId });
  };

  const handleUpdateOrder = useCallback((updatedOrder) => {
    setSelectedOrder(updatedOrder);
    setOrders((prev) =>
      prev.map((item) => (item.id === updatedOrder.id ? updatedOrder : item))
    );
  }, []);

  const handleDeleteOrder = useCallback((deletedOrderId) => {
    setOrders((prev) =>
      prev.filter(
        (item) =>
          String(item.id) !== String(deletedOrderId) &&
          String(item.dbId) !== String(deletedOrderId)
      )
    );
    setSelectedOrder((current) =>
      current &&
      String(current.id) !== String(deletedOrderId) &&
      String(current.dbId) !== String(deletedOrderId)
        ? current
        : null
    );
  }, []);

  const handleOrderCreated = (createdOrder) => {
    setCreateOrderOpen(false);
    setSelectedOrder(createdOrder);
    void fetchOrders();
  };

  const renderContent = () => {
    if (activeMenu === "Pengaturan") {
      return <SettingsPage />;
    }

    if (activeMenu === "Pusat Bantuan") {
      return <HelpCenterPage onNavigateMenu={handleMenuChange} />;
    }

    if (selectedOrder) {
      return (
        <OrderDetailPage
          order={selectedOrder}
          onBack={() => {
            setSelectedOrder(null);
            fetchOrders();
          }}
          onUpdateOrder={handleUpdateOrder}
          onDeleteOrder={handleDeleteOrder}
        />
      );
    }

    if (activeMenu === "Dashboard") {
      return (
        <DashboardPage
          user={user}
          orders={orders}
          onSelectOrder={handleSelectOrder}
          onNavigateMenu={handleMenuChange}
        />
      );
    }

    if (activeMenu === "Dokumen") {
      return <DocumentsPage orders={orders} />;
    }

    if (activeMenu === "Katalog Produk") {
      return <CatalogPage />;
    }

    return (
      <OrderListPage
        orders={orders}
        loading={loadingOrders}
        error={ordersError}
        onRetry={fetchOrders}
        onSelectOrder={handleSelectOrder}
        onDeleteOrder={handleDeleteOrder}
        onCreateOrder={() => setCreateOrderOpen(true)}
      />
    );
  };

  return (
    <MainLayout
      activeMenu={activeMenu}
      onMenuChange={handleMenuChange}
      onSelectOrder={handleNotificationOrderSelect}
      orderCount={orders.length}
    >
      {renderContent()}
      {createOrderOpen && (
        <CreateOrderModal
          onClose={() => setCreateOrderOpen(false)}
          onCreated={handleOrderCreated}
        />
      )}
    </MainLayout>
  );
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicAuthRoute>
            <LoginPage />
          </PublicAuthRoute>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <PublicAuthRoute>
            <ForgotPasswordPage />
          </PublicAuthRoute>
        }
      />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/" element={<HomeEntry />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

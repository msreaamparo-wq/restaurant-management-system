import { lazy, Suspense, type ReactNode } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import { PublicLayout } from "@/layouts/PublicLayout";
import { CustomerLayout } from "@/layouts/CustomerLayout";
import { StaffLayout } from "@/layouts/StaffLayout";
import { AdminLayout } from "@/layouts/AdminLayout";
import { PageLoader } from "@/components/common/States";
import { NotFound } from "@/pages/public/NotFound";

// Route-level code splitting keeps the public site light.
const Home = lazy(() => import("@/pages/public/Home"));
const MenuPage = lazy(() => import("@/pages/public/Menu"));
const ProductPage = lazy(() => import("@/pages/public/Product"));
const About = lazy(() => import("@/pages/public/About"));
const Contact = lazy(() => import("@/pages/public/Contact"));
const Login = lazy(() => import("@/pages/public/Login"));
const Register = lazy(() => import("@/pages/public/Register"));
const ForgotPassword = lazy(() => import("@/pages/public/ForgotPassword"));
const ResetPassword = lazy(() => import("@/pages/public/ResetPassword"));

const Account = lazy(() => import("@/pages/customer/Account"));
const Cart = lazy(() => import("@/pages/customer/Cart"));
const Checkout = lazy(() => import("@/pages/customer/Checkout"));
const Orders = lazy(() => import("@/pages/customer/Orders"));
const OrderDetail = lazy(() => import("@/pages/customer/OrderDetail"));
const Reservations = lazy(() => import("@/pages/customer/Reservations"));
const NewReservation = lazy(() => import("@/pages/customer/NewReservation"));
const Profile = lazy(() => import("@/pages/customer/Profile"));

const StaffHome = lazy(() => import("@/pages/staff/StaffHome"));
const StaffOrders = lazy(() => import("@/pages/staff/StaffOrders"));
const StaffOrderDetail = lazy(() => import("@/pages/staff/StaffOrderDetail"));
const StaffReservations = lazy(() => import("@/pages/staff/StaffReservations"));
const StaffTables = lazy(() => import("@/pages/staff/StaffTables"));
const StaffPayments = lazy(() => import("@/pages/staff/StaffPayments"));

const AdminDashboard = lazy(() => import("@/pages/admin/AdminDashboard"));
const AdminMenu = lazy(() => import("@/pages/admin/AdminMenu"));
const AdminCategories = lazy(() => import("@/pages/admin/AdminCategories"));
const AdminInventory = lazy(() => import("@/pages/admin/AdminInventory"));
const AdminTables = lazy(() => import("@/pages/admin/AdminTables"));
const AdminStaff = lazy(() => import("@/pages/admin/AdminStaff"));
const AdminReports = lazy(() => import("@/pages/admin/AdminReports"));
const AdminSettings = lazy(() => import("@/pages/admin/AdminSettings"));

const s = (el: ReactNode) => <Suspense fallback={<PageLoader />}>{el}</Suspense>;

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { path: "/", element: s(<Home />) },
      { path: "/menu", element: s(<MenuPage />) },
      { path: "/menu/:slug", element: s(<ProductPage />) },
      { path: "/about", element: s(<About />) },
      { path: "/contact", element: s(<Contact />) },
      {
        element: <CustomerLayout />,
        children: [
          { path: "/account", element: s(<Account />) },
          { path: "/orders", element: s(<Orders />) },
          { path: "/reservations", element: s(<Reservations />) },
          { path: "/profile", element: s(<Profile />) },
        ],
      },
      {
        element: <CustomerLayout subnav={false} />,
        children: [
          { path: "/cart", element: s(<Cart />) },
          { path: "/checkout", element: s(<Checkout />) },
          { path: "/orders/:id", element: s(<OrderDetail />) },
          { path: "/reservations/new", element: s(<NewReservation />) },
        ],
      },
      { path: "*", element: <NotFound /> },
    ],
  },
  {
    element: <PublicLayout bare />,
    children: [
      { path: "/login", element: s(<Login />) },
      { path: "/register", element: s(<Register />) },
      { path: "/forgot-password", element: s(<ForgotPassword />) },
      { path: "/reset-password", element: s(<ResetPassword />) },
    ],
  },
  {
    path: "/staff",
    element: <StaffLayout />,
    children: [
      { index: true, element: s(<StaffHome />) },
      { path: "orders", element: s(<StaffOrders />) },
      { path: "orders/:id", element: s(<StaffOrderDetail />) },
      { path: "reservations", element: s(<StaffReservations />) },
      { path: "tables", element: s(<StaffTables />) },
      { path: "payments", element: s(<StaffPayments />) },
    ],
  },
  {
    path: "/admin",
    element: <AdminLayout />,
    children: [
      { index: true, element: s(<AdminDashboard />) },
      { path: "menu", element: s(<AdminMenu />) },
      { path: "categories", element: s(<AdminCategories />) },
      { path: "orders", element: s(<StaffOrders admin />) },
      { path: "orders/:id", element: s(<StaffOrderDetail />) },
      { path: "reservations", element: s(<StaffReservations />) },
      { path: "tables", element: s(<AdminTables />) },
      { path: "payments", element: s(<StaffPayments />) },
      { path: "staff", element: s(<AdminStaff />) },
      { path: "inventory", element: s(<AdminInventory />) },
      { path: "reports", element: s(<AdminReports />) },
      { path: "settings", element: s(<AdminSettings />) },
    ],
  },
  { path: "/home", element: <Navigate to="/" replace /> },
]);

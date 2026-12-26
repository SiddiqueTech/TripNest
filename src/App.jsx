import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { UserDataProvider } from "./context/UserDataContext";
import { ToastProvider } from "./context/ToastContext";
import MainLayout from "./layouts/MainLayout";
import DashboardLayout from "./layouts/DashboardLayout";
import AdminLayout from "./layouts/AdminLayout";
import { RequireAdmin, RequireUser } from "./components/common/Guards";

import Home from "./pages/public/Home";
import Tours from "./pages/public/Tours";
import Details from "./pages/public/Details";
import Destinations from "./pages/public/Destinations";
import DestinationDetails from "./pages/public/DestinationDetails";
import About from "./pages/public/About";
import Contact from "./pages/public/Contact";
import NotFound from "./pages/public/NotFound";
import { AdminLogin, ForgotPassword, Login, Signup } from "./pages/auth/Auth";
import {
  BookingConfirmation, BookingDetail, MyBookings, Notifications, Overview, Profile, SavedTours, UserSettings,
} from "./pages/user/UserPages";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminCategories from "./pages/admin/AdminCategories";
import { AdminDestinations, AdminTours } from "./pages/admin/AdminCatalog";
import {
  AdminBookings, AdminMessages, AdminNewsletter, AdminReviews, AdminSettings, AdminUsers,
} from "./pages/admin/AdminManage";

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <UserDataProvider>
            <Routes>
            <Route element={<MainLayout />}>
              <Route path="/" element={<Home />} />
              <Route path="/tours" element={<Tours />} />
              <Route path="/details/:id" element={<Details />} />
              <Route path="/destinations" element={<Destinations />} />
              <Route path="/destinations/:id" element={<DestinationDetails />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />

              <Route element={<RequireUser />}>
                <Route path="/booking/:id/confirmation" element={<BookingConfirmation />} />
                <Route path="/dashboard" element={<DashboardLayout />}>
                  <Route index element={<Overview />} />
                  <Route path="bookings" element={<MyBookings />} />
                  <Route path="bookings/:id" element={<BookingDetail />} />
                  <Route path="saved" element={<SavedTours />} />
                  <Route path="notifications" element={<Notifications />} />
                  <Route path="profile" element={<Profile />} />
                  <Route path="settings" element={<UserSettings />} />
                </Route>
              </Route>
              <Route path="*" element={<NotFound />} />
            </Route>

            <Route path="/admin/login" element={<AdminLogin />} />
            <Route element={<RequireAdmin />}>
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboard />} />
                <Route path="tours" element={<AdminTours />} />
                <Route path="categories" element={<AdminCategories />} />
                <Route path="destinations" element={<AdminDestinations />} />
                <Route path="bookings" element={<AdminBookings />} />
                <Route path="users" element={<AdminUsers />} />
                <Route path="reviews" element={<AdminReviews />} />
                <Route path="messages" element={<AdminMessages />} />
                <Route path="newsletter" element={<AdminNewsletter />} />
                <Route path="settings" element={<AdminSettings />} />
              </Route>
            </Route>
            </Routes>
          </UserDataProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

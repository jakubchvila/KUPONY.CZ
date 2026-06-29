import "./App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { Toaster } from "./components/ui/sonner";
import Header from "./components/Header";
import ProtectedRoute from "./components/ProtectedRoute";
import MarketplacePage from "./pages/MarketplacePage";
import CouponDetailPage from "./pages/CouponDetailPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import MyCouponsPage from "./pages/MyCouponsPage";
import HistoryPage from "./pages/HistoryPage";

function Footer() {
  return (
    <footer className="border-t-2 border-black bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm">
        <p className="font-bold">KUPÓNY<span className="text-[#FF2A2A]">.</span>cz</p>
        <p className="text-zinc-500 font-mono text-xs uppercase tracking-widest">Časově omezené slevy · 2026</p>
      </div>
    </footer>
  );
}

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <AuthProvider>
          <Header />
          <Routes>
            <Route path="/" element={<MarketplacePage />} />
            <Route path="/kupon/:id" element={<CouponDetailPage />} />
            <Route path="/prihlaseni" element={<LoginPage />} />
            <Route path="/registrace" element={<RegisterPage />} />
            <Route path="/moje-kupony" element={<ProtectedRoute><MyCouponsPage /></ProtectedRoute>} />
            <Route path="/historie" element={<ProtectedRoute><HistoryPage /></ProtectedRoute>} />
            <Route path="*" element={<MarketplacePage />} />
          </Routes>
          <Footer />
          <Toaster
            position="top-right"
            toastOptions={{
              className: "brutal-border brutal-shadow rounded-lg bg-white font-bold",
            }}
          />
        </AuthProvider>
      </BrowserRouter>
    </div>
  );
}

export default App;

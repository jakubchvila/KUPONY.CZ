import { useAuth } from "../contexts/AuthContext";
import { Navigate, useLocation } from "react-router-dom";

export default function ProtectedRoute({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (user === null) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-10 h-10 brutal-border rounded-full border-t-[#FF2A2A] animate-spin" />
      </div>
    );
  }
  if (!user) {
    const navState = { from: location.pathname };
    return <Navigate to="/prihlaseni" state={navState} replace />;
  }
  return children;
}

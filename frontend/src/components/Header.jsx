import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { LogOut, User, Ticket, Zap, Crown, History } from "lucide-react";
import { Button } from "./ui/button";
import NotificationBell from "./NotificationBell";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "./ui/dropdown-menu";

export default function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-xl border-b-2 border-black">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link to="/" data-testid="logo-link" className="flex items-center gap-2 font-display font-extrabold text-2xl tracking-tighter">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#FFD600] brutal-border">
            <Zap className="w-5 h-5 fill-black" />
          </span>
          <span>KUPÓNY<span className="text-[#FF2A2A]">.</span>cz</span>
        </Link>

        <nav className="flex items-center gap-2">
          {user ? (
            <>
              {user.is_vip && (
                <span data-testid="vip-badge-header" className="hidden md:inline-flex items-center gap-1.5 bg-black text-[#FFD600] brutal-border px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest">
                  <Crown className="w-3.5 h-3.5" /> VIP +10 %
                </span>
              )}
              <NotificationBell />
              <Button
                variant="ghost"
                onClick={() => navigate("/moje-kupony")}
                data-testid="nav-my-coupons-btn"
                className="hidden sm:inline-flex font-bold gap-2"
              >
                <Ticket className="w-4 h-4" />
                Moje kupóny
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    data-testid="user-menu-btn"
                    className="p-2 rounded-full brutal-border bg-white hover:bg-zinc-100 transition-colors"
                  >
                    <User className="w-4 h-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="brutal-border brutal-shadow rounded-xl bg-white">
                  <DropdownMenuLabel>
                    <div>{user.name || user.email}</div>
                    {user.is_vip && (
                      <div className="text-[10px] uppercase tracking-widest text-[#FF2A2A] font-bold flex items-center gap-1 mt-0.5">
                        <Crown className="w-3 h-3" /> VIP člen
                      </div>
                    )}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem data-testid="menu-my-coupons" onClick={() => navigate("/moje-kupony")} className="cursor-pointer">
                    <Ticket className="w-4 h-4 mr-2" /> Moje kupóny
                  </DropdownMenuItem>
                  <DropdownMenuItem data-testid="menu-history" onClick={() => navigate("/historie")} className="cursor-pointer">
                    <History className="w-4 h-4 mr-2" /> Historie uplatnění
                  </DropdownMenuItem>
                  <DropdownMenuItem data-testid="menu-logout" onClick={async () => { await logout(); navigate("/"); }} className="cursor-pointer">
                    <LogOut className="w-4 h-4 mr-2" /> Odhlásit se
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <>
              <Link
                to="/prihlaseni"
                data-testid="nav-login-link"
                className="px-4 py-2 font-bold rounded-lg hover:bg-zinc-100 transition-colors"
              >
                Přihlásit se
              </Link>
              <Link
                to="/registrace"
                data-testid="nav-register-link"
                className="bg-black text-white brutal-border font-bold py-2 px-5 rounded-lg brutal-shadow-red hover:translate-y-1 hover:shadow-none transition-all"
              >
                Registrovat
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

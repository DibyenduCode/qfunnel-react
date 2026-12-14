import React from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { BrandLogo } from '../components/BrandLogo';
import { LogOut, Award, User, LayoutDashboard } from 'lucide-react';

export const AffiliateLayout: React.FC = () => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  React.useEffect(() => {
    document.title = 'Partner Portal — FilterFunnel.in';
  }, [location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate('/partner/login');
  };

  const isProfile = location.pathname === '/partner/profile';

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col antialiased">
      <header className="bg-white border-b border-[#e2e5e9] sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2.5">
              <Link to="/partner/dashboard" className="inline-flex items-center">
                <BrandLogo size="md" />
              </Link>
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#eef4ff] text-[#1d5fd6] border border-[#bfdbfe]">
                <Award className="w-3 h-3" />
                Partner Portal
              </span>
            </div>

            <nav className="flex items-center gap-1">
              <Link
                to="/partner/dashboard"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                  !isProfile
                    ? 'bg-[#eef4ff] text-[#1d5fd6]'
                    : 'text-[#5d5f60] hover:text-[#131416] hover:bg-[#f8fafc]'
                }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Dashboard</span>
              </Link>
              <Link
                to="/partner/profile"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                  isProfile
                    ? 'bg-[#eef4ff] text-[#1d5fd6]'
                    : 'text-[#5d5f60] hover:text-[#131416] hover:bg-[#f8fafc]'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Profile</span>
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/partner/profile"
              title="Edit Profile & Password"
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#f8fafc] hover:bg-[#eef4ff] border border-[#e2e5e9] text-xs transition"
            >
              <User className="w-3.5 h-3.5 text-[#1d5fd6]" />
              <div className="leading-tight">
                <span className="font-semibold text-[#131416] block">{user?.name}</span>
                <span className="text-[10px] text-[#5d5f60]">{user?.email}</span>
              </div>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#e2e5e9] bg-white hover:bg-[#fef2f2] hover:border-[#fecaca] text-xs font-semibold text-[#5d5f60] hover:text-[#991b1b] transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-7">
        <Outlet />
      </main>
    </div>
  );
};

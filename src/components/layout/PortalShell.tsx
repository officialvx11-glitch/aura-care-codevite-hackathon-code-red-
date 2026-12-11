import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function PortalShell({
  portalTitle,
  switchLabel,
  switchTo,
  navItems,
  topRight,
  children,
}: {
  portalTitle: string;
  switchLabel: string;
  switchTo: string;
  navItems: NavItem[];
  topRight?: React.ReactNode;
  children: React.ReactNode;
}) {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeNav = navItems.find((n) => n.to === location.pathname);

  return (
    <div className="min-h-screen bg-[#F5F3ED] aura-paper-grain text-[#172C28] flex flex-col">
      {/* Prototype disclosure strip */}
      <div className="border-b border-[#172C28]/12 bg-[#DCE8DF]/65 px-4 sm:px-8 py-2 text-xs text-[#172C28] flex items-center justify-between gap-4">
        <span className="truncate">
          Synthetic-Data Prototype · Administrative Hospital Receptionist Only (Not for Diagnosis or Clinical Care)
        </span>
        <Link
          to="/"
          className="font-medium underline underline-offset-4 whitespace-nowrap shrink-0 hover:text-[#174C43]"
        >
          Public Overview
        </Link>
      </div>

      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-[#172C28]/12 bg-[#F5F3ED]/95 shrink-0">
          <div className="px-6 py-6 border-b border-[#172C28]/12">
            <Link to="/" className="inline-flex items-center gap-2.5 font-display text-2xl text-[#172C28]">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="text-[#174C43] shrink-0"
              >
                <rect x="2" y="2" width="20" height="20" stroke="currentColor" strokeWidth="1.5" />
                <path d="M12 6.5V17.5M6.5 12H17.5" stroke="#C5AB7C" strokeWidth="1.5" />
              </svg>
              <span>AURA Care AI</span>
            </Link>
            <p className="text-xs text-[#4A5D59] mt-1.5">{portalTitle}</p>
          </div>

          <nav aria-label={portalTitle} className="flex-1 px-3 py-5 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex items-center gap-3 px-3 py-2.5 text-sm transition-colors duration-150 whitespace-nowrap border ${
                    active
                      ? 'bg-[#DCE8DF]/85 border-[#174C43]/25 text-[#172C28] font-semibold'
                      : 'border-transparent text-[#4A5D59] hover:text-[#172C28] hover:bg-white/60'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="p-4 border-t border-[#172C28]/12">
            <Link
              to={switchTo}
              className="glass-btn block w-full text-center px-3 py-2.5 text-xs font-medium whitespace-nowrap"
            >
              {switchLabel}
            </Link>
          </div>
        </aside>

        {/* Mobile Header */}
        <div className="lg:hidden border-b border-[#172C28]/12 px-4 py-2.5 flex items-center justify-between bg-[#F5F3ED]">
          <div>
            <Link to="/" className="font-display text-xl text-[#172C28]">
              AURA Care AI
            </Link>
            <span className="text-xs text-[#4A5D59] ml-2">· {portalTitle}</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="glass-btn p-2.5 min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

        {mobileOpen ? (
          <nav
            aria-label="Mobile workspace navigation"
            className="lg:hidden border-b border-[#172C28]/12 bg-white/90 px-4 py-3 space-y-1"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 px-3 py-3 text-sm min-h-[44px] ${
                    active ? 'bg-[#DCE8DF] font-semibold text-[#172C28]' : 'text-[#4A5D59]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <div className="pt-2 border-t border-[#172C28]/10">
              <Link
                to={switchTo}
                onClick={() => setMobileOpen(false)}
                className="glass-btn block text-center px-3 py-3 text-xs font-medium min-h-[44px]"
              >
                {switchLabel}
              </Link>
            </div>
          </nav>
        ) : null}

        {/* Main Workspace */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="border-b border-[#172C28]/12 px-4 sm:px-6 lg:px-10 h-14 flex items-center justify-between gap-4 bg-[#F5F3ED]/95 backdrop-blur-sm">
            <nav aria-label="Breadcrumb" className="text-xs text-[#4A5D59] truncate flex items-center gap-1.5">
              <Link to="/" className="hover:text-[#172C28] transition-colors">
                Home
              </Link>
              <span aria-hidden="true">/</span>
              <span className="hidden sm:inline">{portalTitle}</span>
              <span className="hidden sm:inline" aria-hidden="true">/</span>
              <span className="text-[#172C28] font-medium truncate">
                {activeNav?.label ?? 'Workspace'}
              </span>
            </nav>
            {topRight ? <div className="flex items-center gap-3 shrink-0">{topRight}</div> : null}
          </div>

          <main className="flex-1 px-4 sm:px-6 lg:px-10 py-8 max-w-6xl w-full mx-auto">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}

import { Link } from 'react-router-dom';

export function PublicHeader() {
  return (
    <header className="border-b border-[#172C28]/12 bg-[#F5F3ED]/80 backdrop-blur-md sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 font-display text-2xl tracking-tight text-[#172C28] whitespace-nowrap shrink-0"
        >
          <svg
            width="20"
            height="20"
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

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4A5D59]">
          <a
            href="#journey"
            className="hover:text-[#172C28] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Patient Journey
          </a>
          <a
            href="#capabilities"
            className="hover:text-[#172C28] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Capabilities
          </a>
          <a
            href="#safety"
            className="hover:text-[#172C28] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Clinical Safety
          </a>
          <a
            href="#architecture"
            className="hover:text-[#172C28] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Architecture
          </a>
          <Link
            to="/staff/login"
            className="hover:text-[#172C28] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Staff Portal
          </Link>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/patient/voice"
            className="glass-btn-primary px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0"
          >
            Start Voice Conversation
          </Link>
        </div>
      </div>
    </header>
  );
}

import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';

const Header: React.FC = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const location = useLocation();
  const { isAdmin } = useAuth();

  const leftLinks = [
    { path: '/tournaments', label: 'Турниры' },
    { path: '/stats', label: 'Рейтинг' },
  ];

  const rightLinks = [
    { path: '/news', label: 'Новости' },
    { path: '/about', label: 'О нас' },
  ];

  const mobileLinks = [
    { path: '/', label: 'Главная' },
    ...leftLinks,
    ...rightLinks,
  ];

  const isActive = (path: string) => location.pathname === path;

  const navLinkClass = (path: string) =>
    `px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-[0.12em] transition-all duration-300 ${
      isActive(path)
        ? 'bg-white text-black shadow-[0_0_28px_rgba(255,255,255,0.16)]'
        : 'text-white/60 hover:text-white hover:bg-white/10'
    }`;

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-black/95 backdrop-blur-md border-b border-white/10 overflow-hidden">
      <div className="site-shell">
        <div className="relative flex items-center justify-center h-24 lg:h-28">
          <nav className="hidden lg:flex items-center gap-2 absolute left-0 top-1/2 -translate-y-1/2 z-20">
            {leftLinks.map((link) => (
              <Link key={link.path} to={link.path} className={navLinkClass(link.path)}>
                {link.label}
              </Link>
            ))}
          </nav>

          <Link
            to="/"
            aria-label="Miracle главная"
            className="miracle-wordmark-link group select-none"
          >
            <span className="miracle-wordmark">
              MIRACLE
            </span>
          </Link>

          <div className="hidden lg:flex items-center gap-2 absolute right-0 top-1/2 -translate-y-1/2 z-20">
            <nav className="flex items-center gap-2">
              {rightLinks.map((link) => (
                <Link key={link.path} to={link.path} className={navLinkClass(link.path)}>
                  {link.label}
                </Link>
              ))}
            </nav>

            {isAdmin ? (
              <Link
                to="/admin"
                className="ml-3 px-4 py-2 rounded-xl text-sm font-bold bg-white/10 text-white hover:bg-white/15 transition-all duration-300 flex items-center space-x-2 border border-white/10"
              >
                <Shield size={16} />
                <span>Админ</span>
              </Link>
            ) : (
              <Link
                to="/admin/login"
                className="ml-3 px-4 py-2 rounded-xl text-sm font-bold border border-white/15 text-white/55 hover:text-white hover:border-white/35 hover:bg-white/5 transition-all duration-300 flex items-center space-x-2"
              >
                <Shield size={16} />
                <span>Вход</span>
              </Link>
            )}
          </div>

          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="lg:hidden absolute right-0 top-1/2 -translate-y-1/2 p-2 text-white hover:bg-white/10 rounded-xl transition-colors z-20"
            aria-label="Меню"
          >
            {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="lg:hidden bg-black/98 border-t border-white/10"
          >
            <nav className="px-4 py-3 space-y-1">
              {mobileLinks.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  onClick={() => setIsMenuOpen(false)}
                  className={`flex items-center px-4 py-3.5 rounded-xl text-base font-bold transition-all duration-200 ${
                    isActive(link.path)
                      ? 'bg-white text-black'
                      : 'text-white/70 hover:text-white hover:bg-white/10 active:bg-white/15'
                  }`}
                >
                  {link.label}
                </Link>
              ))}
              <div className="h-px bg-white/10 my-2" />
              {isAdmin ? (
                <Link
                  to="/admin"
                  onClick={() => setIsMenuOpen(false)}
                  className="flex items-center space-x-2 px-4 py-3.5 rounded-xl text-base font-medium bg-white/10 text-white hover:bg-white/15 transition-colors"
                >
                  <Shield size={18} />
                  <span>Админ-панель</span>
                </Link>
              ) : (
                <Link
                  to="/admin/login"
                  onClick={() => setIsMenuOpen(false)}
                  className="flex items-center space-x-2 px-4 py-3.5 rounded-xl text-base font-medium border border-white/20 text-white/70 hover:text-white hover:bg-white/5 transition-colors"
                >
                  <Shield size={18} />
                  <span>Вход для админа</span>
                </Link>
              )}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

export default Header;

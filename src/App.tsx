import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { initializeStorage } from './utils/storage';

// Components
import Header from './components/Header';
import Footer from './components/Footer';

// Pages
import Home from './pages/Home';
import Tournaments from './pages/Tournaments';
import TournamentDetail from './pages/TournamentDetail';
import News from './pages/News';
import NewsDetail from './pages/NewsDetail';
import Completed from './pages/Completed';
import About from './pages/About';
import Stats from './pages/Stats';
import TeamProfile from './pages/TeamProfile';
import PlayerProfile from './pages/PlayerProfile';

// Admin Pages
import Login from './pages/admin/Login';
import Dashboard from './pages/admin/Dashboard';
import ManageTournaments from './pages/admin/ManageTournaments';
import ManageNews from './pages/admin/ManageNews';
import Settings from './pages/admin/Settings';
import ManagePlayers from './pages/admin/ManagePlayers';
import ManageTeams from './pages/admin/ManageTeams';

// ── Охранник для всех /admin/* маршрутов ─────────────────────
// Блокирует рендер до проверки сессии, исключает флеш контента
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAdmin, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAdmin) {
    return <Navigate to="/admin/login" replace />;
  }

  return <>{children}</>;
};

// Scroll to top on route change
const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
};

// Layout wrapper for public pages
const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pathname } = useLocation();
  const isAdminRoute = pathname.startsWith('/admin');

  if (isAdminRoute) {
    return <>{children}</>;
  }

  return (
    <>
      <Header />
      <main>{children}</main>
      <Footer />
    </>
  );
};

const App: React.FC = () => {
  useEffect(() => {
    initializeStorage();
  }, []);

  return (
    <AuthProvider>
      <Router>
        <ScrollToTop />
        <div className="min-h-screen bg-black">
          <Routes>
            {/* Admin Routes */}
            <Route path="/admin/login" element={<Login />} />
            <Route path="/admin" element={<ProtectedRoute><Dashboard /></ProtectedRoute>}>
              <Route path="tournaments" element={<ManageTournaments />} />
              <Route path="tournaments/:id" element={<ManageTournaments />} />
              <Route path="news" element={<ManageNews />} />
              <Route path="news/:id" element={<ManageNews />} />
              <Route path="players" element={<ManagePlayers />} />
              <Route path="teams" element={<ManageTeams />} />
            </Route>
            <Route path="/admin/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />

            {/* Public Routes */}
            <Route
              path="/*"
              element={
                <PublicLayout>
                  <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/tournaments" element={<Tournaments />} />
                    <Route path="/tournaments/:id" element={<TournamentDetail />} />
                    <Route path="/news" element={<News />} />
                    <Route path="/news/:id" element={<NewsDetail />} />
                    <Route path="/completed" element={<Completed />} />
                    <Route path="/about" element={<About />} />
                    <Route path="/stats" element={<Stats />} />
                    <Route path="/teams/:teamId" element={<TeamProfile />} />
                    <Route path="/players/:playerId" element={<PlayerProfile />} />
                  </Routes>
                </PublicLayout>
              }
            />
          </Routes>
        </div>
      </Router>
    </AuthProvider>
  );
};

export default App;

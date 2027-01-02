import React, { Suspense, lazy, useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/layout/Navbar';
import Sidebar from './components/layout/Sidebar';
import BottomNav from './components/layout/BottomNav';
import CookieBanner from './components/CookieBanner';
import Onboarding from './components/Onboarding';
import ProtectedRoute from './components/ProtectedRoute';
import GlobalSearch from './components/GlobalSearch';
import DarkModeToggle from './components/DarkModeToggle';
import GhlChatWidget from './components/GhlChatWidget';
import RouteErrorBoundary from './components/RouteErrorBoundary';
import SplashBienvenida from './components/SplashBienvenida';
import RouteAnalytics from './components/RouteAnalytics';
import RouteSeo from './components/RouteSeo';
import { captureError } from './lib/sentry';
import StreamingAds from './components/StreamingAds';
import DonationButton from './components/DonationButton';
import { ToastContainer, FullPageLoader } from './components/ui';
import { useSupabaseAuthListener } from './hooks/useSupabaseAuth';
import { useSiteConfigLoader } from './hooks/useSiteConfig';

// DevRoleSwitcher — solo en desarrollo
const DevRoleSwitcher = import.meta.env.DEV
  ? lazy(() => import('./components/DevRoleSwitcher'))
  : () => null;

// Lazy load pages
const HomePage          = lazy(() => import('./pages/HomePage'));
const FeaturedPage      = lazy(() => import('./pages/FeaturedPage'));
const ProbarAppPage     = lazy(() => import('./pages/ProbarAppPage'));
const NearMePage        = lazy(() => import('./pages/NearMePage'));
const ClassesPage       = lazy(() => import('./pages/ClassesPage'));
const ClassRoomPage     = lazy(() => import('./pages/ClassRoomPage'));
const PublicProfilePage = lazy(() => import('./pages/PublicProfilePage'));
const ArtistsPage       = lazy(() => import('./pages/ArtistsPage'));
const ArtistProfilePage = lazy(() => import('./pages/ArtistProfilePage'));
const EventsPage        = lazy(() => import('./pages/EventsPage'));
const MarketplacePage   = lazy(() => import('./pages/MarketplacePage'));
const ServiceDetailPage = lazy(() => import('./pages/ServiceDetailPage'));
const LiveNowPage       = lazy(() => import('./pages/LiveNowPage'));
const LiveSessionPage   = lazy(() => import('./pages/LiveSessionPage'));
const VenuesPage        = lazy(() => import('./pages/VenuesPage'));
const BlogPage          = lazy(() => import('./pages/BlogPage'));
const BlogPostPage      = lazy(() => import('./pages/BlogPostPage'));
const PantallaLocalPage = lazy(() => import('./pages/PantallaLocalPage'));
const ChatPage          = lazy(() => import('./pages/ChatPage'));
const DashboardPage     = lazy(() => import('./pages/DashboardPage'));
const WalletPage        = lazy(() => import('./pages/WalletPage'));
const SubscriptionsPage = lazy(() => import('./pages/SubscriptionsPage'));
const BusinessPricingPage = lazy(() => import('./pages/BusinessPricingPage'));
const TVHomePage        = lazy(() => import('./tv/TVHomePage'));
const TVTitlePage       = lazy(() => import('./tv/TVTitlePage'));
const TVCreatorPage     = lazy(() => import('./tv/TVCreatorPage'));
const TVAdminPage       = lazy(() => import('./tv/TVAdminPage'));
const RadioPage         = lazy(() => import('./pages/RadioPage'));
const RutasPage         = lazy(() => import('./pages/RutasPage'));
const ParejasPage       = lazy(() => import('./pages/ParejasPage'));
const RetosPage         = lazy(() => import('./pages/RetosPage'));
const PartnerApplyPage     = lazy(() => import('./pages/PartnerApplyPage'));
const PartnerDashboardPage = lazy(() => import('./pages/PartnerDashboardPage'));
const CityPartnerPage      = lazy(() => import('./pages/CityPartnerPage'));
const PartnerProfilePage   = lazy(() => import('./pages/PartnerProfilePage'));
const DanceGuidePage       = lazy(() => import('./pages/DanceGuidePage'));
const MembershipPlansPage  = lazy(() => import('./pages/MembershipPlansPage'));
const RecruitPage          = lazy(() => import('./pages/RecruitPage'));
const CreatorModulesPage   = lazy(() => import('./pages/CreatorModulesPage'));
const MyProfileRedirect    = lazy(() => import('./pages/MyProfileRedirect'));
const PracticeRoomPage     = lazy(() => import('./pages/PracticeRoomPage'));
const DanceFlowPage     = lazy(() => import('./pages/DanceFlowPage'));
const DanceCameraPage   = lazy(() => import('./pages/DanceCameraPage'));
const ChoreographyPage  = lazy(() => import('./pages/ChoreographyPage'));
const MapPage           = lazy(() => import('./pages/MapPage'));
const AuthPage          = lazy(() => import('./pages/AuthPage'));
const AdminPage         = lazy(() => import('./pages/AdminPage'));
const ProfilePage       = lazy(() => import('./pages/ProfilePage'));
const AffiliatePage     = lazy(() => import('./pages/AffiliatePage'));
const VendedoresPage    = lazy(() => import('./pages/VendedoresPage'));
const PromocionatePage  = lazy(() => import('./pages/PromocionatePage'));
const PagoExitosoPage   = lazy(() => import('./pages/PagoExitosoPage'));
const LegalPage           = lazy(() => import('./pages/LegalPage'));
const NotFoundPage        = lazy(() => import('./pages/NotFoundPage'));
const AuthCallbackPage    = lazy(() => import('./pages/AuthCallbackPage'));
const ResetPasswordPage   = lazy(() => import('./pages/ResetPasswordPage'));
const AcceptInvitePage    = lazy(() => import('./pages/AcceptInvitePage'));
const SocialPage          = lazy(() => import('./pages/SocialPage'));
const ComunidadPage       = lazy(() => import('./pages/ComunidadPage'));
const FeedPage            = lazy(() => import('./pages/FeedPage'));

// Error boundary
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    captureError(error, { componentStack: info.componentStack, boundary: 'app-root' });
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-gray-50 dark:bg-[#0a0a0a] flex items-center justify-center p-6">
          <div className="text-center max-w-md">
            <div className="text-6xl mb-4">⚠️</div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Algo salió mal</h2>
            <p className="text-ink-tertiary mb-6">Ha ocurrido un error inesperado. Ya estamos al tanto. Vuelve al inicio e inténtalo de nuevo.</p>
            <button
              onClick={() => { this.setState({ hasError: false, error: null }); window.location.href = '/'; }}
              className="bg-brand-orange text-white font-bold px-6 py-3 rounded-xl"
            >
              Volver al inicio
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const App: React.FC = () => {
  useSupabaseAuthListener();
  useSiteConfigLoader();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInitialQuery, setSearchInitialQuery] = useState('');

  // Initialize dark mode from localStorage on mount
  useEffect(() => {
    if (localStorage.getItem('bailanow-dark') === 'true') {
      document.documentElement.classList.add('dark');
      // `data-theme` va ADEMAS de la clase `dark`, nunca en su lugar: de la
      // clase cuelgan cientos de variantes `dark:` de Tailwind en toda la
      // app, y cambiarla por el atributo las apagaria todas de golpe.
      document.documentElement.dataset.theme = 'dark';
    } else {
      // También en claro: la transición suave de tema cuelga de
      // `html[data-theme]`, así que sin el atributo el primer cambio de
      // claro a oscuro daría un salto seco.
      document.documentElement.dataset.theme = 'light';
    }
  }, []);

  // Global search: Ctrl/Cmd+K to open, Esc to close, custom event
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); setSearchOpen(true); }
      if (e.key === 'Escape' && searchOpen) setSearchOpen(false);
    };
    const onOpen = (e: Event) => { setSearchInitialQuery((e as CustomEvent).detail?.query || ''); setSearchOpen(true); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('bn:open-search', onOpen);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('bn:open-search', onOpen);
    };
  }, [searchOpen]);

  return (
    <BrowserRouter>
      {/* Va FUERA del ErrorBoundary y antes que nada: es lo primero que se
          ve y no debe depender de que el resto del arbol monte bien. */}
      <SplashBienvenida />
      <RouteAnalytics />
      <RouteSeo />
      <StreamingAds />
      <ErrorBoundary>
        <div className="min-h-screen bg-gray-50 dark:bg-[#0a0a0a] transition-colors duration-300" style={{ overflowX: 'clip' }}>
          {/* Sidebar — fixed left, hidden on mobile until toggled */}
          <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

          {/* Main column — offset by sidebar width on desktop */}
          <div className="lg:ml-60">
            <Navbar onMenuToggle={() => setSidebarOpen(s => !s)} />

            {/* El tope existe para que en un monitor muy ancho el contenido no se
                estire de borde a borde. Estaba en 1280, pero la columna ya viene
                recortada por la barra lateral (240 px): en una pantalla de 1920
                sobraban casi 200 px muertos a cada lado y parecía un fallo.
                1600 aprovecha el ancho normal y sigue frenando en pantallas 4K. */}
            <main className="pt-14 pb-[calc(var(--bn-nav-h)+var(--bn-bar-h)+1.5rem)] min-h-screen max-w-[1600px] mx-auto w-full">
              <Suspense fallback={<FullPageLoader />}>
                <RouteErrorBoundary>
                <Routes>
                  {/* ── Main pages ── */}
                  <Route path="/"                    element={<HomePage />} />
                  <Route path="/cerca"               element={<NearMePage />} />
                  <Route path="/clases"              element={<ClassesPage />} />
                  <Route path="/clase/:bookingId"    element={<ProtectedRoute><ClassRoomPage /></ProtectedRoute>} />
                  <Route path="/p/:slug"             element={<PublicProfilePage />} />
                  <Route path="/u/:slug"             element={<PublicProfilePage />} />
                  <Route path="/explorar"            element={<Navigate to="/cerca" replace />} />
                  <Route path="/comunidad"           element={<ComunidadPage />} />
                  <Route path="/muro"                element={<FeedPage />} />
                  {/* Un solo enlace para repartir a los testers de la prueba cerrada.
                      noindex y fuera del sitemap: es reclutamiento, no catalogo. */}
                  <Route path="/probar"              element={<ProbarAppPage />} />
                  <Route path="/destacados"          element={<FeaturedPage />} />
                  <Route path="/academia"            element={<Navigate to="/clases" replace />} />
                  <Route path="/artistas"            element={<ArtistsPage />} />
                  <Route path="/artistas/:id"        element={<ArtistProfilePage />} />
                  <Route path="/eventos"             element={<EventsPage />} />
                  <Route path="/eventos/:id"         element={<EventsPage />} />
                  <Route path="/marketplace"         element={<MarketplacePage />} />
                  <Route path="/marketplace/:id"     element={<ServiceDetailPage />} />
                  <Route path="/live"                element={<LiveNowPage />} />
                  <Route path="/live/session/:id"    element={<LiveSessionPage />} />
                  <Route path="/live/:id"            element={<LiveNowPage />} />
                  <Route path="/venues"              element={<VenuesPage />} />
                  <Route path="/venues/:id"          element={<VenuesPage />} />
                  <Route path="/pantalla/:venueId"   element={<ProtectedRoute><PantallaLocalPage /></ProtectedRoute>} />
                  <Route path="/mapa"                element={<MapPage />} />
                  <Route path="/chat"                element={<ProtectedRoute><ChatPage /></ProtectedRoute>} />
                  <Route path="/dashboard"           element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
                  <Route path="/perfil"              element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
                  <Route path="/wallet"              element={<ProtectedRoute><WalletPage /></ProtectedRoute>} />
                  <Route path="/subscripciones"      element={<ProtectedRoute><SubscriptionsPage /></ProtectedRoute>} />
                  <Route path="/baila-ia"            element={<DanceFlowPage />} />
                  <Route path="/danceflow"           element={<DanceFlowPage />} />
                  <Route path="/baila-camara"        element={<DanceCameraPage />} />
                  <Route path="/coreografias"        element={<ChoreographyPage />} />
                  <Route path="/auth"                element={<AuthPage />} />
                  {/* OAuth & email-link callbacks — no auth guard, Supabase handles the session */}
                  <Route path="/auth/callback"      element={<AuthCallbackPage />} />
                  <Route path="/auth/reset"         element={<ResetPasswordPage />} />
                  <Route path="/social"               element={<ProtectedRoute requiredRole="admin"><SocialPage /></ProtectedRoute>} />
                  <Route path="/afiliados"           element={<ProtectedRoute><AffiliatePage /></ProtectedRoute>} />
                  <Route path="/vendedores"          element={<VendedoresPage />} />
                  <Route path="/promocionate"        element={<PromocionatePage />} />
                  <Route path="/precios"             element={<BusinessPricingPage />} />
                  <Route path="/negocios"            element={<BusinessPricingPage />} />
                  <Route path="/rutas"               element={<RutasPage />} />
                  <Route path="/parejas"             element={<ParejasPage />} />
                  <Route path="/retos"               element={<RetosPage />} />
                  <Route path="/partner/aplicar"     element={<PartnerApplyPage />} />
                  <Route path="/partner/:slug"       element={<PartnerProfilePage />} />
                  {/* SEO local: "dónde bailar bachata en Madrid" */}
                  <Route path="/donde-bailar/:style/:city" element={<DanceGuidePage />} />
                  <Route path="/blog"                element={<BlogPage />} />
                  <Route path="/blog/categoria/:categoria" element={<BlogPage />} />
                  <Route path="/blog/:slug"          element={<BlogPostPage />} />
                  <Route path="/membresias"          element={<MembershipPlansPage />} />
                  <Route path="/unete"               element={<RecruitPage />} />
                  <Route path="/modulos"             element={<ProtectedRoute><CreatorModulesPage /></ProtectedRoute>} />
                  <Route path="/mi-perfil"           element={<MyProfileRedirect />} />
                  <Route path="/promocionate/unete"  element={<Navigate to="/unete" replace />} />
                  <Route path="/practicar/:room"     element={<ProtectedRoute><PracticeRoomPage /></ProtectedRoute>} />
                  <Route path="/partner"             element={<ProtectedRoute requiredRole="partner"><PartnerDashboardPage /></ProtectedRoute>} />
                  <Route path="/radio"               element={<RadioPage />} />
                  <Route path="/tv"                  element={<TVHomePage />} />
                  <Route path="/tv/estudio"          element={<ProtectedRoute><TVCreatorPage /></ProtectedRoute>} />
                  <Route path="/tv/admin"            element={<ProtectedRoute requiredRole="admin"><TVAdminPage /></ProtectedRoute>} />
                  <Route path="/tv/:id"              element={<TVTitlePage />} />
                  {/* Admin routes — requiredRole guard redirects silently to /dashboard if wrong role */}
                  <Route path="/admin"               element={<ProtectedRoute requiredRole="admin"><AdminPage /></ProtectedRoute>} />
                  <Route path="/admin/:section"      element={<ProtectedRoute requiredRole="admin"><AdminPage /></ProtectedRoute>} />

                  {/* ── Payment success (Stripe redirect) ── */}
                  <Route path="/aceptar-invitacion" element={<AcceptInvitePage />} />
                  <Route path="/pago-exitoso"        element={<PagoExitosoPage />} />

                  {/* ── Legal pages ── */}
                  <Route path="/legal/:type"         element={<LegalPage />} />
                  <Route path="/legal"               element={<Navigate to="/legal/terminos" replace />} />
                  <Route path="/terminos"            element={<Navigate to="/legal/terminos" replace />} />
                  <Route path="/privacidad"          element={<Navigate to="/legal/privacidad" replace />} />
                  <Route path="/cookies"             element={<Navigate to="/legal/cookies" replace />} />

                  {/* ── Enlace de ciudad del partner (bailanow.com/Madrid) ── */}
                  {/* Debe ir al final: solo captura segmentos que ninguna ruta anterior reclamó */}
                  <Route path="/ciudad/:city"        element={<CityPartnerPage />} />
                  <Route path="/:city"               element={<CityPartnerPage />} />

                  {/* ── 404 ── */}
                  <Route path="*"                    element={<NotFoundPage />} />
                </Routes>
                </RouteErrorBoundary>
              </Suspense>
            </main>
          </div>

          {/* Mobile bottom nav */}
          <BottomNav />
          <ToastContainer />
          <CookieBanner />
          <Onboarding />
          <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} initialQuery={searchInitialQuery} />
          <DarkModeToggle />
          <DonationButton />
          <GhlChatWidget />

          {/* DevRoleSwitcher — solo en modo desarrollo */}
          {import.meta.env.DEV && (
            <Suspense fallback={null}>
              <DevRoleSwitcher />
            </Suspense>
          )}
        </div>
      </ErrorBoundary>
    </BrowserRouter>
  );
};

export default App;

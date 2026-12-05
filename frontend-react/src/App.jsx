import { lazy, Suspense, useEffect, useRef } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Link, Route, Routes, useNavigate } from 'react-router-dom';
import { RequireAdmin, RequireAuth } from './app/RouteGuards.jsx';

const exitGuardStateKey = 'inacapTechMarketExitGuard';
const exitConfirmation = '¿Realmente quiere salir de la aplicación?';

function AppExitGuard() {
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      let active = true;
      let backButtonListener;

      CapacitorApp.addListener('backButton', () => {
        const historyIndex = window.history.state?.idx;
        if (Number.isInteger(historyIndex) && historyIndex > 0) {
          navigateRef.current(-1);
        } else if (window.confirm(exitConfirmation)) {
          void CapacitorApp.exitApp().catch(error => {
            console.error('No se pudo cerrar la aplicación:', error);
          });
        }
      })
        .then(listener => {
          if (active) backButtonListener = listener;
          else void listener.remove();
        })
        .catch(error => {
          console.error('No se pudo activar el botón Atrás de Android:', error);
        });

      return () => {
        active = false;
        if (backButtonListener) void backButtonListener.remove();
      };
    }

    const currentState = window.history.state || {};
    if (!currentState[exitGuardStateKey]) {
      window.history.pushState(
        { ...currentState, [exitGuardStateKey]: true },
        '',
        window.location.href
      );
    }

    function handleBrowserBack(event) {
      if (event.state?.[exitGuardStateKey]) return;
      const historyIndex = event.state?.idx;
      if (Number.isInteger(historyIndex) && historyIndex > 0) return;

      if (!window.confirm(exitConfirmation)) {
        window.history.pushState(
          { ...(window.history.state || {}), [exitGuardStateKey]: true },
          '',
          window.location.href
        );
        return;
      }

      window.removeEventListener('popstate', handleBrowserBack);
      window.history.back();
    }

    window.addEventListener('popstate', handleBrowserBack);
    return () => window.removeEventListener('popstate', handleBrowserBack);
  }, []);

  return null;
}

const AdminPage = lazy(() => import('./pages/AdminPage.jsx'));
const ConversationPage = lazy(() => import('./pages/ChatPages.jsx').then(module => ({
  default: module.ConversationPage
})));
const ConversationsPage = lazy(() => import('./pages/ChatPages.jsx').then(module => ({
  default: module.ConversationsPage
})));
const LoginPage = lazy(() => import('./pages/AuthPages.jsx').then(module => ({
  default: module.LoginPage
})));
const OffersPage = lazy(() => import('./pages/OfferPages.jsx'));
const PasswordRecoveryPage = lazy(() => import('./pages/AuthPages.jsx').then(module => ({
  default: module.PasswordRecoveryPage
})));
const RegisterPage = lazy(() => import('./pages/AuthPages.jsx').then(module => ({
  default: module.RegisterPage
})));
const ContactPage = lazy(() => import('./pages/ContactPage.jsx'));
const HomePage = lazy(() => import('./pages/HomePage.jsx'));
const ProfilePage = lazy(() => import('./pages/ProfilePage.jsx'));
const SafetyTipsPage = lazy(() => import('./pages/SafetyTipsPage.jsx'));
const TermsPage = lazy(() => import('./pages/TermsPage.jsx'));
const MyListingsPage = lazy(() => import('./pages/ProductPages.jsx').then(module => ({
  default: module.MyListingsPage
})));
const ProductDetailPage = lazy(() => import('./pages/ProductPages.jsx').then(module => ({
  default: module.ProductDetailPage
})));
const PublicPublisherPage = lazy(() => import('./pages/ProductPages.jsx').then(module => ({
  default: module.PublicPublisherPage
})));
const ProductFormPage = lazy(() => import('./pages/ProductPages.jsx').then(module => ({
  default: module.ProductFormPage
})));
const ProductsPage = lazy(() => import('./pages/ProductPages.jsx').then(module => ({
  default: module.ProductsPage
})));

function NotFound() {
  return (
    <main className="container py-5 text-center">
      <h1>Página no encontrada</h1>
      <Link to="/">Volver al inicio</Link>
    </main>
  );
}

export default function App() {
  return (
    <Suspense fallback={<main className="container py-5 text-center" role="status">Cargando página…</main>}>
      <AppExitGuard />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/registro" element={<RegisterPage />} />
        <Route path="/terminos" element={<TermsPage />} />
        <Route path="/consejos-trueque" element={<SafetyTipsPage />} />
        <Route path="/contacto" element={<ContactPage />} />
        <Route path="/recuperar-password" element={<PasswordRecoveryPage />} />
        <Route path="/productos" element={<ProductsPage />} />
        <Route path="/productos/:id" element={<ProductDetailPage />} />
        <Route path="/perfil-publico/:id" element={<PublicPublisherPage />} />
        <Route element={<RequireAuth />}>
          <Route path="/perfil" element={<ProfilePage />} />
          <Route path="/mensajes" element={<ConversationsPage />} />
          <Route path="/mensajes/:id" element={<ConversationPage />} />
          <Route path="/mis-ofertas" element={<OffersPage />} />
          <Route path="/mis-publicaciones" element={<MyListingsPage />} />
          <Route path="/publicar" element={<ProductFormPage />} />
          <Route path="/publicar/:id/editar" element={<ProductFormPage />} />
          <Route element={<RequireAdmin />}>
            <Route path="/admin" element={<AdminPage />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}

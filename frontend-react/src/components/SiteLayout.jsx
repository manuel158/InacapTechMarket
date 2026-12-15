import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../app/AuthContext.jsx';
import { useTheme } from '../app/ThemeContext.jsx';
import { apiRequest } from '../services/api.js';
import { socketUrl } from '../services/platform.js';
import { createAuthenticatedSocket } from '../services/socket.js';

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const nextTheme = theme === 'light' ? 'oscuro' : 'claro';

  return (
    <button
      className="theme-toggle"
      type="button"
      onClick={toggleTheme}
      aria-label={`Cambiar a tema ${nextTheme}`}
      aria-pressed={theme === 'dark'}
      title={`Cambiar a tema ${nextTheme}`}
    >
      {theme === 'light' ? (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M21 15.1A8.5 8.5 0 0 1 8.9 3a8.6 8.6 0 1 0 12.1 12.1Z" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
        </svg>
      )}
    </button>
  );
}

function ProfileMenu({
  name,
  pathname,
  pendingOffersCount,
  pendingPublicationsCount,
  unreadResponsesCount
}) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef(null);
  const triggerRef = useRef(null);
  const firstName = name.trim().split(/\s+/)[0] || name;
  const isActive = ['/perfil', '/mis-ofertas', '/mis-publicaciones'].includes(pathname);
  const profileNotificationsCount = pendingOffersCount + unreadResponsesCount;

  useEffect(() => {
    if (!isOpen) return undefined;

    function closeOnOutsideClick(event) {
      if (!menuRef.current?.contains(event.target)) setIsOpen(false);
    }

    function closeOnEscape(event) {
      if (event.key !== 'Escape') return;
      setIsOpen(false);
      triggerRef.current?.focus();
    }

    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isOpen]);

  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  return (
    <div className="profile-menu" ref={menuRef}>
      <button
        aria-expanded={isOpen}
        className={`btn btn-outline-light profile-menu-trigger${isActive ? ' active' : ''}`}
        onClick={() => setIsOpen(open => !open)}
        ref={triggerRef}
        type="button"
      >
        <span>Perfil, {firstName}</span>
        {profileNotificationsCount > 0 && (
          <span
            className="badge rounded-pill bg-danger"
            aria-label={`${profileNotificationsCount} notificaciones de ofertas`}
          >
            {profileNotificationsCount > 99 ? '99+' : profileNotificationsCount}
          </span>
        )}
        <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <path d="m3 6 5 5 5-5" />
        </svg>
      </button>
      {isOpen && (
        <div className="profile-menu-panel">
          <NavLink
            className="profile-menu-link"
            onClick={() => setIsOpen(false)}
            to="/perfil"
          >
            Mi cuenta
          </NavLink>
          <NavLink
            className="profile-menu-link"
            onClick={() => setIsOpen(false)}
            to="/mis-ofertas"
          >
            Mis ofertas
            {profileNotificationsCount > 0 && (
              <span className="badge rounded-pill bg-danger">
                {profileNotificationsCount > 99 ? '99+' : profileNotificationsCount}
              </span>
            )}
          </NavLink>
          <NavLink
            className="profile-menu-link"
            onClick={() => setIsOpen(false)}
            to="/mis-publicaciones"
          >
            Mis publicaciones
            {pendingPublicationsCount > 0 && (
              <span className="badge rounded-pill bg-danger">
                {pendingPublicationsCount > 99 ? '99+' : pendingPublicationsCount}
              </span>
            )}
          </NavLink>
        </div>
      )}
    </div>
  );
}

function PageBackButton({ user }) {
  const navigate = useNavigate();
  const { pathname, state } = useLocation();

  function goBack() {
    const historyIndex = window.history.state?.idx;
    if (Number.isInteger(historyIndex) && historyIndex > 0) {
      navigate(-1);
    } else {
      const returnTo = typeof state?.returnTo === 'string' &&
        state.returnTo.startsWith('/') &&
        !state.returnTo.startsWith('//')
        ? state.returnTo
        : '';
      const fallback = returnTo ||
        (/^\/publicar\/[^/]+\/editar$/.test(pathname)
          ? '/mis-publicaciones'
          : pathname === '/productos'
            ? '/'
            : user
              ? '/productos'
              : '/');
      navigate(fallback, { replace: true });
    }
  }

  return (
    <div className="container page-back-navigation">
      <button className="page-back-button" type="button" onClick={goBack}>
        <span aria-hidden="true">←</span>
        Volver
      </button>
    </div>
  );
}

function showPageBackButton(pathname) {
  if (pathname === '/') return false;
  return !/^\/productos\/[^/]+$/.test(pathname) &&
    !/^\/mensajes(?:\/[^/]+)?$/.test(pathname);
}

function SiteBrand() {
  return (
    <span className="brand-name">
      <span>Inacap</span>
      <span className="brand-tech">Tech</span>
      <span className="brand-market">Market</span>
    </span>
  );
}

function BrandLink({ className, user }) {
  return (
    <Link className={className} to={user ? '/productos' : '/'}>
      <SiteBrand />
    </Link>
  );
}

const androidReleaseUrl = 'https://github.com/manuel158/InacapTechMarket/releases/latest/download/InacapTechMarket.apk';

export function AndroidDownloadLink({ className = 'btn btn-primary' }) {
  return (
    <a className={className} href={androidReleaseUrl}>
      Descargar APK para Android
    </a>
  );
}

function SiteFooter({ user }) {
  return (
    <footer className="footer-inacap">
      <div className="container footer-inacap-content">
        <div className="footer-inacap-about">
          <BrandLink className="navbar-brand fw-bold" user={user} />
          <p>
            Un espacio para compartir, intercambiar y conectar con la comunidad educativa.
          </p>
          <small>Hecho para la comunidad INACAP · Valdivia, Chile</small>
        </div>
        <div className="footer-inacap-download">
          <AndroidDownloadLink className="footer-apk-link" />
        </div>
        <nav className="footer-inacap-links" aria-label="Enlaces del pie de página">
          <div>
            <h2>Explora</h2>
            <Link to="/productos">Publicaciones</Link>
            <Link to="/consejos-trueque">Consejos para trueques seguros</Link>
            <Link to="/terminos">Términos y condiciones</Link>
          </div>
          <div>
            <h2>Participa</h2>
            {user && <Link to="/mensajes">Chat</Link>}
            {user && <Link to="/perfil">Mi perfil</Link>}
            <Link to={user ? '/publicar' : '/registro'}>
              {user ? 'Crear publicación' : 'Crear una cuenta'}
            </Link>
            {!user && <Link to="/login">Iniciar sesión</Link>}
            <Link to="/contacto">Contáctanos</Link>
          </div>
        </nav>
        <div className="footer-inacap-bottom">
          <span>© {new Date().getFullYear()} InacapTechMarket</span>
          <Link to="/terminos">Uso responsable de la plataforma</Link>
        </div>
      </div>
    </footer>
  );
}

export function SiteLayout({ children }) {
  const { user, signOut } = useAuth();
  const { pathname, search } = useLocation();
  const isHomeGuest = pathname === '/' && !user;
  const isAdminProductDetail = user?.rol === 'admin' &&
    /^\/productos\/[^/]+$/.test(pathname) &&
    new URLSearchParams(search).get('origen') === 'admin';
  const navigate = useNavigate();
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadError, setUnreadError] = useState('');
  const [pendingOffersCount, setPendingOffersCount] = useState(0);
  const [pendingPublicationsCount, setPendingPublicationsCount] = useState(0);
  const [unreadResponsesCount, setUnreadResponsesCount] = useState(0);
  const [offerNotificationsError, setOfferNotificationsError] = useState('');
  const [pendingReviewCount, setPendingReviewCount] = useState(0);
  const [pendingReviewError, setPendingReviewError] = useState('');
  const [logoutError, setLogoutError] = useState('');
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      setUnreadError('');
      return undefined;
    }

    let active = true;
    let receivedLiveCount = false;
    let socket;

    apiRequest('/api/chat/no-leidos')
      .then(data => {
        if (active && !receivedLiveCount && Number.isFinite(data.count)) {
          setUnreadCount(data.count);
          setUnreadError('');
        }
      })
      .catch(error => {
        if (active) setUnreadError(error.message);
      });

    createAuthenticatedSocket(socketUrl())
      .then(authenticatedSocket => {
        if (!active) {
          authenticatedSocket.disconnect();
          return;
        }
        socket = authenticatedSocket;
        socket.on('chat:unread-count', payload => {
          if (!active || !Number.isFinite(payload?.count)) return;
          receivedLiveCount = true;
          setUnreadCount(payload.count);
          setUnreadError('');
        });
        socket.on('chat:conversation-deleted', payload => {
          if (!active || typeof payload?.conversacionId !== 'string') return;
          window.dispatchEvent(new CustomEvent('chat:conversation-deleted', {
            detail: payload
          }));
        });
        socket.on('connect_error', () => {
          if (active) setUnreadError('No se pudo actualizar el contador de mensajes.');
        });
      })
      .catch(error => {
        if (active) setUnreadError(error.message);
      });

    return () => {
      active = false;
      socket?.disconnect();
    };
  }, [user]);

  useEffect(() => {
    if (!user) {
      setPendingOffersCount(0);
      setPendingPublicationsCount(0);
      setUnreadResponsesCount(0);
      setOfferNotificationsError('');
      return undefined;
    }

    let active = true;
    let loading = false;
    let timer;

    async function refreshOfferNotifications() {
      if (!active || loading) return;
      loading = true;
      try {
        const data = await apiRequest('/api/ofertas/notificaciones/count');
        if (
          !Number.isInteger(data.pendingOffersCount) ||
          data.pendingOffersCount < 0 ||
          !Number.isInteger(data.pendingPublicationsCount) ||
          data.pendingPublicationsCount < 0 ||
          !Number.isInteger(data.unreadResponsesCount) ||
          data.unreadResponsesCount < 0
        ) {
          throw new Error('Los contadores de notificaciones no son válidos.');
        }
        if (active) {
          setPendingOffersCount(data.pendingOffersCount);
          setPendingPublicationsCount(data.pendingPublicationsCount);
          setUnreadResponsesCount(data.unreadResponsesCount);
          setOfferNotificationsError('');
        }
      } catch (error) {
        if (active) setOfferNotificationsError(error.message);
      } finally {
        loading = false;
        if (active) timer = window.setTimeout(refreshOfferNotifications, 30000);
      }
    }

    function refreshWhenVisible() {
      if (document.visibilityState !== 'visible' || loading) return;
      window.clearTimeout(timer);
      refreshOfferNotifications();
    }

    refreshOfferNotifications();
    document.addEventListener('visibilitychange', refreshWhenVisible);
    window.addEventListener('focus', refreshWhenVisible);
    window.addEventListener('offers:updated', refreshWhenVisible);
    return () => {
      active = false;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
      window.removeEventListener('focus', refreshWhenVisible);
      window.removeEventListener('offers:updated', refreshWhenVisible);
    };
  }, [user, pathname]);

  useEffect(() => {
    if (user?.rol !== 'admin') {
      setPendingReviewCount(0);
      setPendingReviewError('');
      return undefined;
    }

    let active = true;
    let loading = false;
    let timer;

    async function refreshPendingReviews() {
      if (!active || loading) return;
      loading = true;
      try {
        const data = await apiRequest('/api/admin/productos/pendientes/count');
        if (!Number.isInteger(data.count) || data.count < 0) {
          throw new Error('El contador de publicaciones pendientes no es válido.');
        }
        if (active) {
          setPendingReviewCount(data.count);
          setPendingReviewError('');
        }
      } catch (error) {
        if (active) setPendingReviewError(error.message);
      } finally {
        loading = false;
        if (active) timer = window.setTimeout(refreshPendingReviews, 30000);
      }
    }

    function refreshWhenVisible() {
      if (document.visibilityState !== 'visible' || loading) return;
      window.clearTimeout(timer);
      refreshPendingReviews();
    }

    refreshPendingReviews();
    document.addEventListener('visibilitychange', refreshWhenVisible);
    window.addEventListener('focus', refreshWhenVisible);
    return () => {
      active = false;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
      window.removeEventListener('focus', refreshWhenVisible);
    };
  }, [user, pathname]);

  async function handleSignOut() {
    setLogoutError('');
    setSigningOut(true);
    try {
      await signOut();
      navigate('/login');
    } catch (error) {
      setLogoutError(error.message);
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="site-layout">
      <nav className="navbar navbar-expand-xxl navbar-dark navbar-inacap shadow">
        <div className="container">
          <BrandLink className="navbar-brand fw-bold" user={user} />
          <button
            className="navbar-toggler"
            type="button"
            data-bs-toggle="collapse"
            data-bs-target="#reactNavbar"
            aria-controls="reactNavbar"
            aria-expanded="false"
            aria-label="Mostrar navegación"
          >
            <span className="navbar-toggler-icon" />
          </button>
          <div className="collapse navbar-collapse" id="reactNavbar">
            <div className="navbar-nav me-auto">
              {pathname !== '/' && (
                <NavLink className="nav-link" end to="/productos">Publicaciones</NavLink>
              )}
              {user && (
                <NavLink className="nav-link" to="/mensajes">
                  Chat
                  {unreadCount > 0 && (
                    <span className="badge rounded-pill bg-danger ms-2" aria-label={`${unreadCount} mensajes sin leer`}>
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </NavLink>
              )}
              {user && <NavLink className="nav-link" to="/publicar">Publicar</NavLink>}
              {user?.rol === 'admin' && (
                <NavLink
                  className={({ isActive }) => (
                    `nav-link${isActive || isAdminProductDetail ? ' active' : ''}`
                  )}
                  to="/admin"
                >
                  Panel Admin
                  {pendingReviewCount > 0 && (
                    <span
                      className="badge rounded-pill admin-pending-badge ms-2"
                      aria-label={`${pendingReviewCount} publicaciones pendientes de revisión`}
                    >
                      {pendingReviewCount > 99 ? '99+' : pendingReviewCount}
                    </span>
                  )}
                </NavLink>
              )}
            </div>
            {user?.rol === 'admin' && pendingReviewError && (
              <span className="small text-warning ms-lg-2" role="status">
                No se pudo consultar las revisiones pendientes.
              </span>
            )}
            {user && unreadError && (
              <span className="small text-warning ms-lg-2" role="status">{unreadError}</span>
            )}
            {user && offerNotificationsError && (
              <span className="small text-warning ms-lg-2" role="status">
                {offerNotificationsError}
              </span>
            )}
            {user && logoutError && (
              <span className="small text-warning ms-lg-2" role="alert">{logoutError}</span>
            )}
            {isHomeGuest ? (
              <div className="navbar-home-guest-actions">
                <div className="d-flex align-items-center gap-2">
                  <Link className="btn btn-outline-primary" to="/login">Iniciar sesión</Link>
                  <Link className="btn btn-primary" to="/registro">Registrarse</Link>
                </div>
                <ThemeToggle />
              </div>
            ) : (
              user ? (
                <div className="d-flex align-items-center gap-2 navbar-user-actions">
                  <ProfileMenu
                    name={user.nombre}
                    pathname={pathname}
                    pendingOffersCount={pendingOffersCount}
                    pendingPublicationsCount={pendingPublicationsCount}
                    unreadResponsesCount={unreadResponsesCount}
                  />
                  <button className="btn btn-light" onClick={handleSignOut} disabled={signingOut}>
                    {signingOut ? 'Cerrando…' : 'Cerrar sesión'}
                  </button>
                  <ThemeToggle />
                </div>
              ) : (
                <>
                  <ThemeToggle />
                  <div className="d-flex align-items-center gap-2">
                    <Link className="btn btn-outline-primary" to="/login">Iniciar sesión</Link>
                    <Link className="btn btn-primary" to="/registro">Registrarse</Link>
                  </div>
                </>
              )
            )}
          </div>
        </div>
      </nav>
      {showPageBackButton(pathname) && <PageBackButton user={user} />}
      {children ?? <Outlet />}
      <SiteFooter user={user} />
    </div>
  );
}

export function AuthLayout({ children }) {
  const { user } = useAuth();

  return (
    <div className="site-layout">
      <nav className="navbar navbar-dark navbar-inacap navbar-auth shadow">
        <div className="container">
          <BrandLink className="navbar-brand fw-bold" user={user} />
          <Link className="nav-link navbar-publications-link" to="/productos">Publicaciones</Link>
          <ThemeToggle />
        </div>
      </nav>
      <PageBackButton />
      <main className="container flex-grow-1 py-5">{children}</main>
      <SiteFooter user={user} />
    </div>
  );
}

export function Feedback({ error, success }) {
  if (!error && !success) return null;
  return (
    <div className={`mt-3 ${error ? 'text-danger' : 'text-success'}`} role="status">
      {error || success}
    </div>
  );
}

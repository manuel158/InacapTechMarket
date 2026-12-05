import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../app/AuthContext.jsx';
import { Feedback, SiteLayout } from '../components/SiteLayout.jsx';
import { apiRequest, formatPrice } from '../services/api.js';

function offerStateLabel(state) {
  return ({
    pendiente: 'Pendiente',
    aceptada: 'Aceptada',
    rechazada: 'Rechazada'
  })[state] || state;
}

export default function OffersPage() {
  const { user } = useAuth();
  const [offers, setOffers] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');

  async function loadOffers() {
    setError('');
    try {
      const data = await apiRequest('/api/ofertas');
      setOffers(data);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOffers();
  }, []);

  const receivedOffers = offers.filter(offer =>
    String(offer.publicante?._id) === String(user.id)
  );
  const sentOffers = offers.filter(offer =>
    String(offer.remitente?._id) === String(user.id)
  );

  async function respond(offerId, respuesta) {
    setBusyId(offerId);
    setError('');
    try {
      await apiRequest(`/api/ofertas/${encodeURIComponent(offerId)}/respuesta`, {
        method: 'PATCH',
        body: JSON.stringify({ respuesta })
      });
      await loadOffers();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyId('');
    }
  }

  function offerDetails(offer) {
    return (
      <div className="offer-details">
        {offer.monto !== null && offer.monto !== undefined && (
          <p className="mb-1"><strong>Monto ofrecido:</strong> {formatPrice(offer.monto)}</p>
        )}
        {offer.trueque && (
          <p className="mb-1"><strong>Trueque ofrecido:</strong> {offer.trueque}</p>
        )}
      </div>
    );
  }

  function renderOffer(offer, received) {
    const product = offer.producto;
    const participant = received ? offer.remitente : offer.publicante;
    return (
      <article className="card shadow-sm offer-card" key={offer._id}>
        <div className="card-body">
          <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
            <div>
              <h3 className="h5 mb-1">
                {product
                  ? <Link to={`/productos/${product._id}`}>{product.nombre}</Link>
                  : 'Publicación eliminada'}
              </h3>
              <p className="text-muted mb-0">
                {received ? 'Oferta de' : 'Oferta enviada a'} {participant?.nombre || 'Usuario'}
              </p>
            </div>
            <span className={`badge ${offer.estado === 'aceptada'
              ? 'bg-success'
              : offer.estado === 'rechazada'
                ? 'bg-secondary'
                : 'bg-warning text-dark'}`}
            >
              {offerStateLabel(offer.estado)}
            </span>
          </div>
          {offerDetails(offer)}
          <small className="text-muted">
            Enviada el {new Date(offer.createdAt).toLocaleDateString('es-CL')}
          </small>
          {received && offer.estado === 'pendiente' && (
            <div className="d-flex gap-2 mt-3">
              <button
                className="btn btn-success"
                type="button"
                disabled={busyId === offer._id}
                onClick={() => respond(offer._id, 'aceptada')}
              >
                {busyId === offer._id ? 'Guardando…' : 'Aceptar'}
              </button>
              <button
                className="btn btn-outline-danger"
                type="button"
                disabled={busyId === offer._id}
                onClick={() => respond(offer._id, 'rechazada')}
              >
                Rechazar
              </button>
            </div>
          )}
        </div>
      </article>
    );
  }

  return (
    <SiteLayout>
      <main className="container py-4 offers-page">
        <h1 className="mb-4">Mis ofertas</h1>
        {loading && <p role="status">Cargando ofertas…</p>}
        <Feedback error={error} />
        {!loading && !error && !offers.length && (
          <p className="text-muted">Todavía no tienes ofertas.</p>
        )}
        {!loading && (
          <>
            <section className="mb-5">
              <h2 className="h4 mb-3">Ofertas recibidas</h2>
              {receivedOffers.length
                ? <div className="d-grid gap-3">{receivedOffers.map(offer => renderOffer(offer, true))}</div>
                : <p className="text-muted">No has recibido ofertas.</p>}
            </section>
            <section>
              <h2 className="h4 mb-3">Ofertas enviadas</h2>
              {sentOffers.length
                ? <div className="d-grid gap-3">{sentOffers.map(offer => renderOffer(offer, false))}</div>
                : <p className="text-muted">No has enviado ofertas.</p>}
            </section>
          </>
        )}
      </main>
    </SiteLayout>
  );
}

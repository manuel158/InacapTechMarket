import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../app/AuthContext.jsx';
import { Feedback, SiteLayout } from '../components/SiteLayout.jsx';
import { apiRequest } from '../services/api.js';
import { socketUrl } from '../services/platform.js';
import { createAuthenticatedSocket } from '../services/socket.js';

function mergeMessages(current, incoming) {
  const messages = new Map(current.map(message => [message._id, message]));
  incoming.forEach(message => messages.set(message._id, message));
  return [...messages.values()].sort(
    (left, right) => new Date(left.createdAt) - new Date(right.createdAt)
  );
}

function otherParticipant(conversation, userId) {
  return String(conversation.seller?._id) === String(userId)
    ? conversation.interested
    : conversation.seller;
}

function ConversationSidebar({
  conversations,
  deletingId,
  error,
  loading,
  onDelete,
  selectedId,
  userId
}) {
  const [search, setSearch] = useState('');
  const normalizedSearch = search.trim().toLocaleLowerCase('es-CL');
  const filteredConversations = conversations.filter(conversation => {
    const participant = otherParticipant(conversation, userId);
    const searchableText = [
      participant?.nombre,
      conversation.publication?.nombre,
      conversation.lastMessage?.text
    ].filter(Boolean).join(' ').toLocaleLowerCase('es-CL');
    return searchableText.includes(normalizedSearch);
  });

  return (
    <aside className="chat-sidebar" aria-label="Lista de chats">
      <div className="chat-sidebar-heading">
        <h2>Chat</h2>
        <label className="chat-search">
          <span aria-hidden="true">⌕</span>
          <span className="visually-hidden">Buscar chats</span>
          <input
            type="search"
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Buscar mensajes"
          />
        </label>
      </div>
      {error && <Feedback error={error} />}
      <div className="chat-conversation-list">
        {loading && <p className="chat-list-status" role="status">Cargando chats…</p>}
        {!loading && !error && !conversations.length && (
          <p className="chat-list-status">
            Aún no tienes chats. Puedes iniciar uno desde una publicación.
          </p>
        )}
        {!loading && conversations.length > 0 && !filteredConversations.length && (
          <p className="chat-list-status">No hay chats que coincidan con tu búsqueda.</p>
        )}
        {filteredConversations.map(conversation => {
          const participant = otherParticipant(conversation, userId);
          const participantName = participant?.nombre || 'Usuario';
          const isSelected = conversation._id === selectedId;
          return (
            <article
              className={`chat-conversation-item${isSelected ? ' selected' : ''}`}
              key={conversation._id}
            >
              <Link
                aria-current={isSelected ? 'page' : undefined}
                className="chat-conversation-link"
                to={`/mensajes/${conversation._id}`}
              >
                <span className="chat-avatar" aria-hidden="true">
                  {participantName.trim().charAt(0).toLocaleUpperCase('es-CL') || 'U'}
                </span>
                <span className="chat-conversation-copy">
                  <span className="chat-conversation-topline">
                    <strong>{participantName}</strong>
                    <time dateTime={conversation.updatedAt}>
                      {new Date(conversation.updatedAt).toLocaleDateString('es-CL')}
                    </time>
                  </span>
                  <span className="chat-conversation-publication">
                    {conversation.publication?.nombre || 'Publicación eliminada'}
                  </span>
                  <span className="chat-conversation-preview">
                    {conversation.lastMessage?.text || 'Inicia la conversación'}
                  </span>
                </span>
              </Link>
              <button
                aria-label={`Eliminar chat con ${participantName}`}
                className="chat-delete-button"
                disabled={deletingId === conversation._id}
                onClick={() => onDelete(conversation._id)}
                title="Eliminar chat"
                type="button"
              >
                {deletingId === conversation._id ? '…' : '×'}
              </button>
            </article>
          );
        })}
      </div>
    </aside>
  );
}

function useConversations(selectedId = '') {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState('');

  useEffect(() => {
    apiRequest('/api/chat/conversaciones')
      .then(setConversations)
      .catch(requestError => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    function handleConversationDeleted(event) {
      const conversationId = event.detail?.conversacionId;
      if (typeof conversationId !== 'string') return;
      setConversations(current =>
        current.filter(item => item._id !== conversationId)
      );
    }

    window.addEventListener('chat:conversation-deleted', handleConversationDeleted);
    return () => {
      window.removeEventListener('chat:conversation-deleted', handleConversationDeleted);
    };
  }, []);

  async function deleteConversation(conversationId) {
    if (!window.confirm(
      '¿Eliminar esta conversación y todos sus mensajes para ambos participantes? Esta acción es permanente.'
    )) return;

    setDeletingId(conversationId);
    setError('');
    try {
      await apiRequest(`/api/chat/conversaciones/${encodeURIComponent(conversationId)}`, {
        method: 'DELETE'
      });
      setConversations(current => current.filter(item => item._id !== conversationId));
      if (conversationId === selectedId) {
        navigate('/mensajes', { replace: true });
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setDeletingId('');
    }
  }

  return {
    conversations,
    deletingId,
    deleteConversation,
    error,
    loading
  };
}

function ChatWorkspace({ children, selectedId = '' }) {
  const { user } = useAuth();
  const chatList = useConversations(selectedId);

  return (
    <SiteLayout>
      <main className="container py-4 chat-page">
        <h1 className="visually-hidden">Chat</h1>
        <div className={`chat-workspace${selectedId ? ' chat-workspace-selected' : ' chat-workspace-list-only'}`}>
          <ConversationSidebar
            {...chatList}
            onDelete={chatList.deleteConversation}
            selectedId={selectedId}
            userId={user.id}
          />
          <section className="chat-pane" aria-label="Conversación">
            {selectedId && (
              <Link to="/mensajes" className="chat-back-link chat-mobile-back">
                <span aria-hidden="true">←</span>
                Volver a la lista
              </Link>
            )}
            {children || (
              <div className="chat-empty-state">
                <span className="chat-empty-icon" aria-hidden="true">✉</span>
                <h2>Selecciona un chat</h2>
                <p>Elige una conversación de la lista para ver tus mensajes.</p>
              </div>
            )}
          </section>
        </div>
      </main>
    </SiteLayout>
  );
}

export function ConversationsPage() {
  return <ChatWorkspace />;
}

export function ConversationPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const socketRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let active = true;
    setConversation(null);
    setMessages([]);
    setError('');
    setLoading(true);
    setConnected(false);

    let socket;
    createAuthenticatedSocket(socketUrl())
      .then(authenticatedSocket => {
        if (!active) {
          authenticatedSocket.disconnect();
          return;
        }
        socket = authenticatedSocket;
        socketRef.current = socket;

        socket.on('connect', () => {
          socket.emit('chat:join', { conversacionId: id }, result => {
            if (!active) return;
            if (!result?.ok) {
              setError(result?.mensaje || 'No se pudo abrir esta conversación.');
              setLoading(false);
              return;
            }

            setConnected(true);
            setError('');
            socket.emit('chat:read', { conversacionId: id }, result => {
              if (active && !result?.ok) {
                setError(result?.mensaje || 'No se pudo actualizar el contador de mensajes.');
              }
            });
            apiRequest(`/api/chat/conversaciones/${encodeURIComponent(id)}`)
              .then(data => {
                if (!active) return;
                setConversation(data);
                setMessages(current => mergeMessages(current, data.messages || []));
              })
              .catch(requestError => {
                if (active) setError(requestError.message);
              })
              .finally(() => {
                if (active) setLoading(false);
              });
          });
        });

        socket.on('chat:message', message => {
          if (!active) return;
          setMessages(current => mergeMessages(current, [message]));
          const senderId = message.sender?._id || message.sender;
          if (String(senderId) !== String(user.id)) {
            socket.emit('chat:read', { conversacionId: id }, result => {
              if (active && !result?.ok) {
                setError(result?.mensaje || 'No se pudo actualizar el contador de mensajes.');
              }
            });
          }
        });

        socket.on('chat:conversation-deleted', payload => {
          if (String(payload?.conversacionId) !== String(id)) return;
          setConversation(null);
          setMessages([]);
          setError('Esta conversación fue eliminada por uno de sus participantes.');
          setLoading(false);
          socket.disconnect();
        });

        socket.on('connect_error', () => {
          if (!active) return;
          setConnected(false);
          setLoading(false);
          setError('No se pudo conectar al chat. Inicia sesión nuevamente e inténtalo otra vez.');
        });

        socket.on('disconnect', () => {
          if (active) setConnected(false);
        });
      })
      .catch(requestError => {
        if (!active) return;
        setLoading(false);
        setError(requestError.message);
      });

    return () => {
      active = false;
      socket?.disconnect();
      socketRef.current = null;
    };
  }, [id]);

  useEffect(() => {
    const messagesContainer = messagesContainerRef.current;
    if (messagesContainer) {
      messagesContainer.scrollTo({
        top: messagesContainer.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [messages]);

  function sendMessage(event) {
    event.preventDefault();
    const messageText = text.trim();
    if (!messageText || !socketRef.current || !connected) return;

    setSending(true);
    setError('');
    socketRef.current.timeout(5000).emit(
      'chat:send',
      { conversacionId: id, text: messageText },
      (timeoutError, result) => {
        setSending(false);
        if (timeoutError) {
          setError('El chat no respondió. Comprueba tu conexión e inténtalo nuevamente.');
        } else if (!result?.ok) {
          setError(result?.mensaje || 'No se pudo enviar el mensaje.');
        } else {
          setText('');
        }
      }
    );
  }

  const participant = conversation ? otherParticipant(conversation, user.id) : null;

  return (
    <ChatWorkspace selectedId={id}>
      {conversation && (
        <section className="chat-conversation">
          <header className="chat-conversation-header">
            <div className="chat-conversation-title">
              <span className="chat-avatar" aria-hidden="true">
                {participant?.nombre?.trim().charAt(0).toLocaleUpperCase('es-CL') || 'U'}
              </span>
              <div className="chat-conversation-heading">
                <h2>{participant?.nombre || 'Usuario'}</h2>
                <p>{conversation.publication?.nombre || 'Publicación eliminada'}</p>
              </div>
            </div>
            <span className={`badge ${connected ? 'bg-success' : 'bg-secondary'}`}>
              {connected ? 'En línea' : 'Conectando…'}
            </span>
          </header>
          <div className="chat-messages" aria-live="polite" ref={messagesContainerRef}>
            {messages.map(message => {
              const senderId = message.sender?._id || message.sender;
              const mine = String(senderId) === String(user.id);
              return (
                <div
                  className={`chat-message ${mine ? 'chat-message-mine' : 'chat-message-theirs'}`}
                  key={message._id}
                >
                  <span>{message.text}</span>
                  <time dateTime={message.createdAt}>
                    {new Date(message.createdAt).toLocaleString('es-CL', {
                      dateStyle: 'short',
                      timeStyle: 'short'
                    })}
                  </time>
                </div>
              );
            })}
            {!loading && !messages.length && (
              <p className="text-center text-muted my-auto">
                Envía el primer mensaje para iniciar la conversación.
              </p>
            )}
          </div>
          <div className="chat-composer">
            {loading && <p role="status">Cargando conversación…</p>}
            <Feedback error={error} />
            <form className="chat-compose-form" onSubmit={sendMessage}>
              <label className="visually-hidden" htmlFor="chat-message">Mensaje</label>
              <input
                className="form-control"
                id="chat-message"
                value={text}
                onChange={event => setText(event.target.value)}
                maxLength={2000}
                placeholder="Escribe un mensaje…"
                autoComplete="off"
                disabled={!connected || sending}
                required
              />
              <button
                className="btn btn-primary"
                disabled={!connected || sending || !text.trim()}
              >
                {sending ? 'Enviando…' : 'Enviar'}
              </button>
            </form>
          </div>
        </section>
      )}
      {loading && !conversation && (
        <div className="chat-empty-state" role="status">
          <p>Cargando conversación…</p>
        </div>
      )}
      {!loading && !conversation && (
        <div className="chat-empty-state">
          {error
            ? <Feedback error={error} />
            : <p>No se encontró la conversación.</p>}
        </div>
      )}
    </ChatWorkspace>
  );
}

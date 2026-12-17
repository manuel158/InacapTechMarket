const assert = require('node:assert/strict');
const { test } = require('node:test');

const publicacionId = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const ofertaId = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const remitenteId = 'cccccccccccccccccccccccc';
const publicanteId = 'dddddddddddddddddddddddd';
const publicacion = {
    _id: publicacionId,
    nombre: 'Notebook',
    categoria: 'Trueques',
    subcategoria: 'Notebooks',
    usuario: { toString: () => publicanteId },
    estado: 'aprobada',
    etiquetaInactividad: '',
    select: async () => ({ nombre: 'Notebook' })
};
const ofertaPendiente = {
    _id: ofertaId,
    producto: publicacionId,
    remitente: { toString: () => remitenteId },
    publicante: { toString: () => publicanteId },
    estado: 'pendiente',
    monto: 12000,
    trueque: 'Juego de mesa',
    toObject() {
        return { ...this };
    }
};
const llamadasNotificacion = [];
let datosOferta;
let ofertaActual = ofertaPendiente;
let respuestaActualizada = null;
const ofertaMock = {
    async create(datos) {
        datosOferta = datos;
        return {
            _id: ofertaId,
            ...datos,
            toObject() {
                return { ...this };
            }
        };
    },
    async findById() {
        return ofertaActual;
    },
    async findOneAndUpdate(filtro, cambios) {
        assert.deepEqual(filtro, {
            _id: ofertaId,
            publicante: publicanteId,
            estado: 'pendiente'
        });
        respuestaActualizada = {
            ...ofertaPendiente,
            ...cambios.$set,
            toObject() {
                return { ...this };
            }
        };
        return respuestaActualizada;
    },
    async countDocuments(filtro) {
        if (filtro.remitente) {
            assert.deepEqual(filtro, {
                remitente: publicanteId,
                respuestaNotificadaEn: { $ne: null },
                respuestaVistaPorRemitenteEn: null
            });
            return 3;
        }
        assert.deepEqual(filtro, {
            publicante: publicanteId,
            estado: 'pendiente'
        });
        return 2;
    },
    async updateMany(filtro, cambios) {
        assert.deepEqual(filtro, {
            remitente: remitenteId,
            respuestaNotificadaEn: { $ne: null },
            respuestaVistaPorRemitenteEn: null
        });
        assert.ok(cambios.$set.respuestaVistaPorRemitenteEn instanceof Date);
        return { modifiedCount: 3 };
    }
};
const productoMock = {
    findById() {
        return publicacion;
    }
};
const usuarioMock = {
    async exists() {
        return true;
    }
};
const notificacionesMock = {
    notificarNuevaOferta(oferta) {
        llamadasNotificacion.push(['nueva', oferta]);
    },
    notificarRespuestaOferta(oferta) {
        llamadasNotificacion.push(['respuesta', oferta]);
    }
};

function reemplazarModulo(ruta, exports) {
    const id = require.resolve(ruta);
    require.cache[id] = { id, filename: id, loaded: true, exports };
}

reemplazarModulo('../models/Oferta', ofertaMock);
reemplazarModulo('../models/Producto', productoMock);
reemplazarModulo('../models/Usuario', usuarioMock);
reemplazarModulo('../utils/offerNotifications', notificacionesMock);

const {
    crearOferta,
    obtenerContadoresNotificacion,
    marcarNotificacionesComoLeidas,
    responderOferta
} = require('../controllers/offerController');

function crearResponse() {
    return {
        statusCode: 200,
        body: null,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        }
    };
}

test('guarda y notifica ofertas con monto, trueque o ambos', async () => {
    const response = crearResponse();
    llamadasNotificacion.length = 0;

    await crearOferta({
        params: { publicacionId },
        body: { monto: '15000', trueque: 'Unos audífonos' },
        usuario: { _id: remitenteId }
    }, response);

    assert.equal(response.statusCode, 201);
    assert.equal(datosOferta.monto, 15000);
    assert.equal(datosOferta.trueque, 'Unos audífonos');
    assert.equal(datosOferta.publicante, publicacion.usuario);
    assert.equal(llamadasNotificacion[0][0], 'nueva');
});

test('rechaza una oferta sin monto ni propuesta de trueque', async () => {
    const response = crearResponse();

    await crearOferta({
        params: { publicacionId },
        body: { monto: '', trueque: '   ' },
        usuario: { _id: remitenteId }
    }, response);

    assert.equal(response.statusCode, 400);
    assert.match(response.body.mensaje, /monto válido o describe el trueque/);
});

test('permite solo ofertas de dinero para servicios y bloquea categorías no negociables', async () => {
    publicacion.categoria = 'Servicios Estudiantiles';
    publicacion.subcategoria = 'Tutorías';

    const truequeResponse = crearResponse();
    await crearOferta({
        params: { publicacionId },
        body: { monto: '', trueque: 'Unos audífonos' },
        usuario: { _id: remitenteId }
    }, truequeResponse);
    assert.equal(truequeResponse.statusCode, 400);
    assert.match(truequeResponse.body.mensaje, /no admite ofertas de trueque/);

    const moneyResponse = crearResponse();
    await crearOferta({
        params: { publicacionId },
        body: { monto: '15000', trueque: '' },
        usuario: { _id: remitenteId }
    }, moneyResponse);
    assert.equal(moneyResponse.statusCode, 201);

    publicacion.subcategoria = 'Difusión de emprendimientos';
    const promotionResponse = crearResponse();
    await crearOferta({
        params: { publicacionId },
        body: { monto: '15000', trueque: '' },
        usuario: { _id: remitenteId }
    }, promotionResponse);
    assert.equal(promotionResponse.statusCode, 400);
    assert.match(promotionResponse.body.mensaje, /no admite ofertas/);

    publicacion.categoria = 'Todo mascotas';
    publicacion.subcategoria = 'Mascotas en adopción';
    const blockedResponse = crearResponse();
    await crearOferta({
        params: { publicacionId },
        body: { monto: '15000', trueque: '' },
        usuario: { _id: remitenteId }
    }, blockedResponse);
    assert.equal(blockedResponse.statusCode, 400);
    assert.match(blockedResponse.body.mensaje, /no admite ofertas/);

    publicacion.categoria = 'Trueques';
    publicacion.subcategoria = 'Notebooks';
});

test('solo el publicante puede responder una oferta pendiente y elegir una opción', async () => {
    const response = crearResponse();
    llamadasNotificacion.length = 0;
    ofertaActual = ofertaPendiente;
    respuestaActualizada = null;

    await responderOferta({
        params: { id: ofertaId },
        body: { respuesta: 'aceptada', modalidadAceptada: 'dinero' },
        usuario: { _id: publicanteId }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(respuestaActualizada.estado, 'aceptada');
    assert.equal(respuestaActualizada.modalidadAceptada, 'dinero');
    assert.ok(respuestaActualizada.respuestaNotificadaEn instanceof Date);
    assert.equal(respuestaActualizada.respuestaVistaPorRemitenteEn, null);
    assert.equal(llamadasNotificacion[0][0], 'respuesta');
});

test('exige elegir entre dinero y trueque cuando la oferta incluye ambos', async () => {
    const response = crearResponse();
    ofertaActual = ofertaPendiente;
    respuestaActualizada = null;

    await responderOferta({
        params: { id: ofertaId },
        body: { respuesta: 'aceptada' },
        usuario: { _id: publicanteId }
    }, response);

    assert.equal(response.statusCode, 400);
    assert.equal(respuestaActualizada, null);
});

test('acepta automáticamente la única modalidad de una oferta simple', async () => {
    const response = crearResponse();
    ofertaActual = { ...ofertaPendiente, monto: null, trueque: 'Juego de mesa' };
    respuestaActualizada = null;

    await responderOferta({
        params: { id: ofertaId },
        body: { respuesta: 'aceptada' },
        usuario: { _id: publicanteId }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(respuestaActualizada.modalidadAceptada, 'trueque');
});

test('registra una notificación cuando el publicante rechaza una oferta', async () => {
    const response = crearResponse();
    ofertaActual = ofertaPendiente;
    respuestaActualizada = null;
    llamadasNotificacion.length = 0;

    await responderOferta({
        params: { id: ofertaId },
        body: { respuesta: 'rechazada' },
        usuario: { _id: publicanteId }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(respuestaActualizada.estado, 'rechazada');
    assert.ok(respuestaActualizada.respuestaNotificadaEn instanceof Date);
    assert.equal(respuestaActualizada.modalidadAceptada, null);
    assert.equal(llamadasNotificacion[0][0], 'respuesta');
});

test('devuelve los contadores de ofertas pendientes y respuestas sin leer', async () => {
    const response = crearResponse();

    await obtenerContadoresNotificacion({
        usuario: { _id: publicanteId }
    }, response);

    assert.deepEqual(response.body, {
        pendingOffersCount: 2,
        unreadResponsesCount: 3
    });
});

test('marca como leídas las respuestas de ofertas recibidas por el remitente', async () => {
    const response = crearResponse();

    await marcarNotificacionesComoLeidas({
        usuario: { _id: remitenteId }
    }, response);

    assert.deepEqual(response.body, { updatedCount: 3 });
});

test('no permite que quien envió la oferta la responda como publicante', async () => {
    const response = crearResponse();
    ofertaActual = ofertaPendiente;

    await responderOferta({
        params: { id: ofertaId },
        body: { respuesta: 'rechazada' },
        usuario: { _id: remitenteId }
    }, response);

    assert.equal(response.statusCode, 404);
});

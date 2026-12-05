const assert = require('node:assert/strict');
const { test } = require('node:test');

const publicacionId = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const ofertaId = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const remitenteId = 'cccccccccccccccccccccccc';
const publicanteId = 'dddddddddddddddddddddddd';
const publicacion = {
    _id: publicacionId,
    nombre: 'Notebook',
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

test('solo el publicante puede responder una oferta pendiente', async () => {
    const response = crearResponse();
    llamadasNotificacion.length = 0;
    ofertaActual = ofertaPendiente;
    respuestaActualizada = null;

    await responderOferta({
        params: { id: ofertaId },
        body: { respuesta: 'aceptada' },
        usuario: { _id: publicanteId }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(respuestaActualizada.estado, 'aceptada');
    assert.equal(llamadasNotificacion[0][0], 'respuesta');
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

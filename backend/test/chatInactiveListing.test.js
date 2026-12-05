const assert = require('node:assert/strict');
const { test } = require('node:test');

const publicacionId = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const publicadorId = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const usuarioInteresadoId = 'cccccccccccccccccccccccc';
let conversacionesBuscadas = 0;
const publicacion = {
    _id: publicacionId,
    usuario: publicadorId,
    estado: 'pausada',
    etiquetaInactividad: 'Evento realizado'
};
const productoMock = {
    async findById() {
        return publicacion;
    }
};
const usuarioMock = {
    findOne() {
        return { select: async () => ({ _id: publicadorId }) };
    }
};
const conversacionMock = {
    findOne() {
        conversacionesBuscadas += 1;
    },
    async create() {
        throw new Error('No debe crear una conversación para un aviso inactivo');
    }
};

function reemplazarModulo(ruta, exports) {
    const id = require.resolve(ruta);
    require.cache[id] = { id, filename: id, loaded: true, exports };
}

reemplazarModulo('../models/Producto', productoMock);
reemplazarModulo('../models/Usuario', usuarioMock);
reemplazarModulo('../models/Conversacion', conversacionMock);
reemplazarModulo('../models/Mensaje', {});
reemplazarModulo('../utils/chatNotifications', {
    obtenerCantidadNoLeidos: async () => 0,
    emitirCantidadNoLeidos: async () => {}
});

const { iniciarConversacion } = require('../controllers/chatController');

test('no deja iniciar mensajes desde una publicación marcada como inactiva', async () => {
    conversacionesBuscadas = 0;
    const response = {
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

    await iniciarConversacion({
        params: { publicacionId },
        usuario: { _id: usuarioInteresadoId }
    }, response);

    assert.equal(response.statusCode, 404);
    assert.equal(conversacionesBuscadas, 0);
});

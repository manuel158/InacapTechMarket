const assert = require('node:assert/strict');
const { test } = require('node:test');

const product = {
    _id: 'producto-1',
    estado: 'pendiente',
    nombre: 'Juego de mesa',
    usuario: 'usuario-1',
    async save() {}
};
const productoMock = {
    async findById(id) {
        assert.equal(id, product._id);
        return product;
    }
};
const notificationCalls = [];
const notificationsMock = {
    notificarAprobacionPublicacion(productoToNotify) {
        notificationCalls.push(productoToNotify);
    },
    notificarRechazoPublicacion() {}
};

function reemplazarModulo(ruta, exports) {
    const id = require.resolve(ruta);
    require.cache[id] = { id, filename: id, loaded: true, exports };
}

reemplazarModulo('../models/Usuario', {});
reemplazarModulo('../models/Producto', productoMock);
reemplazarModulo('../utils/adminNotifications', notificationsMock);

const { revisarProducto } = require('../controllers/adminController');

test('solicita un correo al aprobar una publicación pendiente', async () => {
    notificationCalls.length = 0;
    product.estado = 'pendiente';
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

    await revisarProducto({
        params: { id: product._id },
        body: { estado: 'aprobada' },
        usuario: { _id: 'admin-1' }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.estado, 'aprobada');
    assert.deepEqual(notificationCalls, [product]);
});

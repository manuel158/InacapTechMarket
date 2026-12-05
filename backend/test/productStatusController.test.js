const assert = require('node:assert/strict');
const { test } = require('node:test');

const product = {
    _id: 'aaaaaaaaaaaaaaaaaaaaaaaa',
    categoria: 'Comunidad y Recreación',
    subcategoria: 'Información para eventos autorizados',
    usuario: { toString: () => 'bbbbbbbbbbbbbbbbbbbbbbbb' },
    estado: 'aprobada',
    etiquetaInactividad: '',
    async save() {}
};
const productoMock = {
    async findOne() {
        return product;
    }
};

function reemplazarModulo(ruta, exports) {
    const id = require.resolve(ruta);
    require.cache[id] = { id, filename: id, loaded: true, exports };
}

reemplazarModulo('../models/Producto', productoMock);
reemplazarModulo('../models/Usuario', {});
reemplazarModulo('../utils/adminNotifications', {
    notificarNuevaPublicacionPendiente() {}
});

const { actualizarEstadoMiProducto } = require('../controllers/productoController');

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

test('guarda una etiqueta permitida para la categoría y la elimina al reactivar', async () => {
    product.estado = 'aprobada';
    product.etiquetaInactividad = '';
    const response = crearResponse();

    await actualizarEstadoMiProducto({
        params: { id: product._id },
        body: { estado: 'pausada', etiquetaInactividad: 'Evento realizado' },
        usuario: { _id: 'bbbbbbbbbbbbbbbbbbbbbbbb' }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(product.estado, 'pausada');
    assert.equal(product.etiquetaInactividad, 'Evento realizado');

    await actualizarEstadoMiProducto({
        params: { id: product._id },
        body: { estado: 'aprobada' },
        usuario: { _id: 'bbbbbbbbbbbbbbbbbbbbbbbb' }
    }, response);

    assert.equal(product.estado, 'aprobada');
    assert.equal(product.etiquetaInactividad, '');
});

test('rechaza etiquetas que no corresponden a la categoría', async () => {
    product.estado = 'aprobada';
    product.etiquetaInactividad = '';
    const response = crearResponse();

    await actualizarEstadoMiProducto({
        params: { id: product._id },
        body: { estado: 'pausada', etiquetaInactividad: 'Intercambio realizado' },
        usuario: { _id: 'bbbbbbbbbbbbbbbbbbbbbbbb' }
    }, response);

    assert.equal(response.statusCode, 400);
    assert.equal(product.estado, 'aprobada');
});

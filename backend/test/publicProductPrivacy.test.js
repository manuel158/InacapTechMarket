const assert = require('node:assert/strict');
const { test } = require('node:test');

const publicProduct = {
    _id: 'product-1',
    usuario: {
        _id: 'user-1',
        nombre: 'Publicante',
        correo: 'private@inacapmail.cl',
        activo: true
    }
};

const usuarioMock = {
    find() {
        return {
            distinct: async () => []
        };
    }
};

const productoMock = {
    find() {
        return {
            populate(path, fields) {
                assert.equal(path, 'usuario');
                const selectedFields = new Set(fields.split(/\s+/));
                const usuario = { _id: publicProduct.usuario._id };
                for (const field of selectedFields) {
                    if (field in publicProduct.usuario) {
                        usuario[field] = publicProduct.usuario[field];
                    }
                }
                return Promise.resolve([{ ...publicProduct, usuario }]);
            }
        };
    }
};

function reemplazarModulo(ruta, exports) {
    const id = require.resolve(ruta);
    require.cache[id] = { id, filename: id, loaded: true, exports };
}

reemplazarModulo('../models/Producto', productoMock);
reemplazarModulo('../models/Usuario', usuarioMock);

const {
    obtenerProductos,
    obtenerPorCategoria
} = require('../controllers/productoController');

function crearResponse() {
    return {
        body: null,
        json(body) {
            this.body = body;
            return this;
        }
    };
}

for (const [nombre, handler, req] of [
    ['listado público', obtenerProductos, {}],
    ['listado por categoría', obtenerPorCategoria, { params: { categoria: 'Trueques' } }]
]) {
    test(`no expone el correo del publicante en el ${nombre}`, async () => {
        const response = crearResponse();

        await handler(req, response);

        assert.equal(response.body[0].usuario.nombre, 'Publicante');
        assert.equal('correo' in response.body[0].usuario, false);
    });
}

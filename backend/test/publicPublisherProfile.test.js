const assert = require('node:assert/strict');
const { test } = require('node:test');

const publicadorId = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const publicador = {
    _id: publicadorId,
    nombre: 'Estudiante Uno',
    correo: 'private@example.com'
};
const publicaciones = [
    { _id: 'publicacion-activa', estado: 'aprobada' },
    {
        _id: 'publicacion-inactiva',
        estado: 'pausada',
        etiquetaInactividad: 'Evento realizado'
    }
];
let filtroPublicaciones;
const usuarioMock = {
    findOne(filtro) {
        assert.deepEqual(filtro, {
            _id: publicadorId,
            activo: { $ne: false }
        });
        return {
            select(campos) {
                assert.equal(campos, 'nombre');
                return Promise.resolve(publicador);
            }
        };
    }
};
const productoMock = {
    find(filtro) {
        filtroPublicaciones = filtro;
        return {
            sort(orden) {
                assert.deepEqual(orden, { createdAt: -1 });
                return Promise.resolve(publicaciones);
            }
        };
    }
};

function reemplazarModulo(ruta, exports) {
    const id = require.resolve(ruta);
    require.cache[id] = { id, filename: id, loaded: true, exports };
}

reemplazarModulo('../models/Usuario', usuarioMock);
reemplazarModulo('../models/Producto', productoMock);
reemplazarModulo('../utils/adminNotifications', {
    notificarNuevaPublicacionPendiente() {}
});

const { obtenerPerfilPublico } = require('../controllers/productoController');

test('el perfil público entrega publicaciones activas e inactivas sin datos privados', async () => {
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

    await obtenerPerfilPublico({ params: { id: publicadorId } }, response);

    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.body.publicador, {
        _id: publicadorId,
        nombre: 'Estudiante Uno'
    });
    assert.equal('correo' in response.body.publicador, false);
    assert.deepEqual(response.body.publicaciones, publicaciones);
    assert.equal(filtroPublicaciones.usuario, publicadorId);
    assert.equal(filtroPublicaciones.$or.length, 3);
});

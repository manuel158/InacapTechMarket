const assert = require('node:assert/strict');
const { test } = require('node:test');

const publicante = { nombre: 'Publicante', correo: 'publicante@example.com' };
const remitente = { nombre: 'Interesado', correo: 'interesado@example.com' };
const correosEnviados = [];
const usuarioMock = {
    findById(id) {
        return {
            select(campos) {
                assert.ok(['nombre', 'nombre correo'].includes(campos));
                return Promise.resolve(id === 'publicante-1' ? publicante : remitente);
            }
        };
    }
};

function reemplazarModulo(ruta, exports) {
    const id = require.resolve(ruta);
    require.cache[id] = { id, filename: id, loaded: true, exports };
}

reemplazarModulo('../models/Usuario', usuarioMock);
reemplazarModulo('../config/emailConfig', async datos => {
    correosEnviados.push(datos);
});

const {
    notificarNuevaOferta,
    notificarRespuestaOferta
} = require('../utils/offerNotifications');

test('avisa al publicante por correo cuando recibe una oferta', async () => {
    correosEnviados.length = 0;

    await notificarNuevaOferta({
        _id: 'oferta-1',
        publicante: 'publicante-1',
        remitente: 'remitente-1',
        nombreProducto: 'Notebook',
        monto: 25000,
        trueque: 'Unos audífonos'
    });

    assert.equal(correosEnviados.length, 1);
    assert.equal(correosEnviados[0].toEmail, publicante.correo);
    assert.equal(correosEnviados[0].subject, 'Recibiste una nueva oferta');
    assert.match(correosEnviados[0].message, /25\.000/);
    assert.match(correosEnviados[0].message, /Unos audífonos/);
    assert.match(correosEnviados[0].message, /#\/mis-ofertas/);
});

test('avisa al remitente cuando el publicante responde la oferta', async () => {
    correosEnviados.length = 0;

    await notificarRespuestaOferta({
        _id: 'oferta-1',
        publicante: 'publicante-1',
        remitente: 'remitente-1',
        nombreProducto: 'Notebook',
        estado: 'aceptada',
        modalidadAceptada: 'trueque'
    });

    assert.equal(correosEnviados.length, 1);
    assert.equal(correosEnviados[0].toEmail, remitente.correo);
    assert.equal(correosEnviados[0].subject, 'Respondieron tu oferta');
    assert.match(correosEnviados[0].message, /fue aceptada por Publicante/);
    assert.match(correosEnviados[0].message, /Se aceptó el trueque ofrecido/);
});

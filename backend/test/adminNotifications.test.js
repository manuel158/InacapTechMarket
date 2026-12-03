const assert = require('node:assert/strict');
const { test } = require('node:test');

const administradores = [
    { nombre: 'Admin Uno', correo: 'admin1@example.com' },
    { nombre: 'Admin Dos', correo: 'admin2@example.com' }
];
const correosEnviados = [];
const publicante = { nombre: 'Estudiante Uno', correo: 'estudiante@example.com' };
let errorEnvioCorreo = null;
const usuarioMock = {
    find(filtro) {
        assert.deepEqual(filtro, {
            rol: 'admin',
            activo: { $ne: false }
        });
        return {
            select(campos) {
                assert.equal(campos, 'nombre correo');
                return Promise.resolve(administradores);
            }
        };
    },
    findById(id) {
        assert.equal(id, 'usuario-1');
        return {
            select(campos) {
                assert.equal(campos, 'nombre correo');
                return Promise.resolve(publicante);
            }
        };
    }
};
const enviarCorreoMock = async datos => {
    if (errorEnvioCorreo) throw errorEnvioCorreo;
    correosEnviados.push(datos);
};

function reemplazarModulo(ruta, exports) {
    const id = require.resolve(ruta);
    require.cache[id] = { id, filename: id, loaded: true, exports };
}

reemplazarModulo('../models/Usuario', usuarioMock);
reemplazarModulo('../config/emailConfig', enviarCorreoMock);

const {
    notificarNuevaPublicacionPendiente,
    notificarRechazoPublicacion,
    notificarAprobacionPublicacion
} = require('../utils/adminNotifications');

test('notifica por correo a cada administrador activo con el enlace al panel de revisión', async () => {
    correosEnviados.length = 0;
    await notificarNuevaPublicacionPendiente({
        _id: 'producto-1',
        nombre: 'Juego de mesa',
        categoria: 'Juegos',
        subcategoria: 'Juegos de mesa'
    });

    assert.equal(correosEnviados.length, 2);
    assert.deepEqual(correosEnviados.map(correo => correo.toEmail), [
        'admin1@example.com',
        'admin2@example.com'
    ]);
    assert.equal(
        correosEnviados[0].subject,
        'Nueva publicación pendiente de revisión'
    );
    assert.match(
        correosEnviados[0].message,
        /\/#\/admin\?seccion=publicaciones/
    );
});

test('notifica al publicante cuando una publicación es rechazada', async () => {
    errorEnvioCorreo = null;
    correosEnviados.length = 0;
    await notificarRechazoPublicacion({
        _id: 'producto-1',
        usuario: 'usuario-1',
        nombre: 'Juego de mesa'
    }, 'Falta información sobre su estado.');

    assert.equal(correosEnviados.length, 1);
    assert.equal(correosEnviados[0].toEmail, publicante.correo);
    assert.equal(correosEnviados[0].toName, publicante.nombre);
    assert.equal(correosEnviados[0].subject, 'Actualización sobre tu publicación');
    assert.match(correosEnviados[0].message, /Juego de mesa/);
    assert.match(correosEnviados[0].message, /Falta información sobre su estado/);
    assert.match(correosEnviados[0].message, /#\/mis-publicaciones/);
});

test('notifica al publicante cuando una publicación es aprobada', async () => {
    errorEnvioCorreo = null;
    correosEnviados.length = 0;
    await notificarAprobacionPublicacion({
        _id: 'producto-1',
        usuario: 'usuario-1',
        nombre: 'Juego de mesa'
    });

    assert.equal(correosEnviados.length, 1);
    assert.equal(correosEnviados[0].toEmail, publicante.correo);
    assert.equal(correosEnviados[0].toName, publicante.nombre);
    assert.equal(correosEnviados[0].subject, 'Tu publicación ya fue aprobada');
    assert.match(correosEnviados[0].message, /Juego de mesa/);
    assert.match(correosEnviados[0].message, /fue aprobada y ya está visible/);
    assert.match(correosEnviados[0].message, /#\/productos\/producto-1/);
});

test('registra el error de correo sin revertir ni propagar el rechazo', async () => {
    errorEnvioCorreo = new Error('EmailJS no disponible');
    const errorOriginal = console.error;
    const errores = [];
    console.error = (...datos) => errores.push(datos);

    try {
        await notificarRechazoPublicacion({
            _id: 'producto-2',
            usuario: 'usuario-1',
            nombre: 'Libro'
        }, 'Falta información.');
    } finally {
        console.error = errorOriginal;
        errorEnvioCorreo = null;
    }

    assert.equal(errores.length, 1);
    assert.match(errores[0][0], /producto-2/);
    assert.match(errores[0][1], /EmailJS no disponible/);
});

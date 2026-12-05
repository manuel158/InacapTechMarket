const assert = require('node:assert/strict');
const { test } = require('node:test');
const { obtenerOpcionesEtiqueta } = require('../utils/publicationStatusOptions');
const Producto = require('../models/Producto');

test('ofrece etiquetas que corresponden a la categoría y subcategoría', () => {
    assert.deepEqual(
        obtenerOpcionesEtiqueta('Comunidad y Recreación', 'Información para eventos autorizados'),
        ['Evento realizado', 'Actividad cancelada', 'Inactivo']
    );
    assert.deepEqual(
        obtenerOpcionesEtiqueta('Avisos y Oportunidades', 'Eventos universitarios'),
        ['Evento realizado', 'Evento cancelado', 'Inactivo']
    );
    assert.equal(
        obtenerOpcionesEtiqueta('Trueques', 'Notebooks').includes('Evento realizado'),
        false
    );
});

test('el modelo acepta etiquetas de inactividad disponibles', async () => {
    const producto = new Producto({
        nombre: 'Juego de prueba',
        descripcion: 'Descripción',
        precio: 0,
        categoria: 'Juegos',
        subcategoria: 'Juegos de mesa',
        imagen: 'https://example.com/juego.jpg',
        estado: 'pausada',
        etiquetaInactividad: 'Intercambio realizado'
    });

    await assert.doesNotReject(() => producto.validate());
});

const Usuario = require('../models/Usuario');
const enviarCorreo = require('../config/emailConfig');

async function notificarNuevaPublicacionPendiente(producto) {
    try {
        const administradores = await Usuario.find({
            rol: 'admin',
            activo: { $ne: false }
        }).select('nombre correo');

        if (!administradores.length) {
            console.warn(
                `No hay administradores activos para notificar la publicación ${producto._id}`
            );
            return;
        }

        const frontendUrl = (
            process.env.FRONTEND_URL || 'https://inacaptechmarket.onrender.com'
        ).replace(/\/+$/, '');
        const enlacePanel = `${frontendUrl}/#/admin?seccion=publicaciones`;
        const subcategoria = producto.subcategoria
            ? ` · ${producto.subcategoria}`
            : '';
        const message = [
            `La publicación "${producto.nombre}" está pendiente de revisión.`,
            `Categoría: ${producto.categoria}${subcategoria}.`,
            `Abre el panel de administración para revisarla: ${enlacePanel}`
        ].join('\n');

        const resultados = await Promise.allSettled(administradores.map(administrador =>
            enviarCorreo({
                toEmail: administrador.correo,
                toName: administrador.nombre,
                subject: 'Nueva publicación pendiente de revisión',
                message
            })
        ));
        const fallidos = resultados.filter(resultado => resultado.status === 'rejected');

        if (fallidos.length) {
            console.error(
                `No se pudieron enviar ${fallidos.length} de ${administradores.length} avisos de revisión para la publicación ${producto._id}:`,
                fallidos.map(resultado => resultado.reason instanceof Error
                    ? resultado.reason.message
                    : String(resultado.reason))
            );
        }
    } catch (error) {
        console.error(
            `No se pudo notificar a los administradores sobre la publicación ${producto._id}:`,
            error instanceof Error ? error.message : String(error)
        );
    }
}

async function notificarRechazoPublicacion(producto, motivoRechazo) {
    try {
        const publicante = await Usuario.findById(producto.usuario)
            .select('nombre correo');

        if (!publicante?.correo) {
            console.warn(
                `No se pudo notificar el rechazo de la publicación ${producto._id}: no se encontró el correo del publicante`
            );
            return;
        }

        const frontendUrl = (
            process.env.FRONTEND_URL || 'https://inacaptechmarket.onrender.com'
        ).replace(/\/+$/, '');
        const message = [
            `Hola${publicante.nombre ? ` ${publicante.nombre}` : ''}:`,
            `Tu publicación "${producto.nombre}" fue rechazada durante la revisión.`,
            `Motivo: ${motivoRechazo}`,
            'Puedes revisar el motivo, editar la publicación y enviarla nuevamente a revisión desde Mis publicaciones.',
            `Ingresa aquí: ${frontendUrl}/#/mis-publicaciones`
        ].join('\n\n');

        await enviarCorreo({
            toEmail: publicante.correo,
            toName: publicante.nombre || '',
            subject: 'Actualización sobre tu publicación',
            message
        });
    } catch (error) {
        console.error(
            `No se pudo enviar el aviso de rechazo de la publicación ${producto._id}:`,
            error instanceof Error ? error.message : String(error)
        );
    }
}

async function notificarAprobacionPublicacion(producto) {
    try {
        const publicante = await Usuario.findById(producto.usuario)
            .select('nombre correo');

        if (!publicante?.correo) {
            console.warn(
                `No se pudo notificar la aprobación de la publicación ${producto._id}: no se encontró el correo del publicante`
            );
            return;
        }

        const frontendUrl = (
            process.env.FRONTEND_URL || 'https://inacaptechmarket.onrender.com'
        ).replace(/\/+$/, '');
        const enlacePublicacion = `${frontendUrl}/#/productos/${producto._id}`;
        const message = [
            `Hola${publicante.nombre ? ` ${publicante.nombre}` : ''}:`,
            `Tu publicación "${producto.nombre}" fue aprobada y ya está visible en InacapTechMarket.`,
            `Puedes verla aquí: ${enlacePublicacion}`
        ].join('\n\n');

        await enviarCorreo({
            toEmail: publicante.correo,
            toName: publicante.nombre || '',
            subject: 'Tu publicación ya fue aprobada',
            message
        });
    } catch (error) {
        console.error(
            `No se pudo enviar el aviso de aprobación de la publicación ${producto._id}:`,
            error instanceof Error ? error.message : String(error)
        );
    }
}

module.exports = {
    notificarNuevaPublicacionPendiente,
    notificarRechazoPublicacion,
    notificarAprobacionPublicacion
};

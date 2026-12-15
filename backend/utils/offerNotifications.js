const Usuario = require('../models/Usuario');
const enviarCorreo = require('../config/emailConfig');

async function notificarNuevaOferta(oferta) {
    try {
        const [publicante, remitente] = await Promise.all([
            Usuario.findById(oferta.publicante).select('nombre correo'),
            Usuario.findById(oferta.remitente).select('nombre')
        ]);
        if (!publicante?.correo) {
            console.warn(`No se encontró el correo del publicante de la oferta ${oferta._id}`);
            return;
        }

        const frontendUrl = (
            process.env.FRONTEND_URL || 'https://inacaptechmarket.onrender.com'
        ).replace(/\/+$/, '');
        const detalles = [
            oferta.monto !== null ? `Monto ofrecido: $${Number(oferta.monto).toLocaleString('es-CL')}` : '',
            oferta.trueque ? `Trueque ofrecido: ${oferta.trueque}` : ''
        ].filter(Boolean);

        await enviarCorreo({
            toEmail: publicante.correo,
            toName: publicante.nombre || '',
            subject: 'Recibiste una nueva oferta',
            message: [
                `Hola${publicante.nombre ? ` ${publicante.nombre}` : ''}:`,
                `${remitente?.nombre || 'Un usuario'} envió una oferta por tu publicación "${oferta.nombreProducto}".`,
                ...detalles,
                `Revisa y responde la oferta aquí: ${frontendUrl}/#/mis-ofertas`
            ].join('\n\n')
        });
    } catch (error) {
        console.error(
            `No se pudo enviar el aviso de la oferta ${oferta._id}:`,
            error instanceof Error ? error.message : String(error)
        );
    }
}

async function notificarRespuestaOferta(oferta) {
    try {
        const [remitente, publicante] = await Promise.all([
            Usuario.findById(oferta.remitente).select('nombre correo'),
            Usuario.findById(oferta.publicante).select('nombre')
        ]);
        if (!remitente?.correo) {
            console.warn(`No se encontró el correo del remitente de la oferta ${oferta._id}`);
            return;
        }

        const frontendUrl = (
            process.env.FRONTEND_URL || 'https://inacaptechmarket.onrender.com'
        ).replace(/\/+$/, '');
        const respuesta = oferta.estado === 'aceptada' ? 'aceptada' : 'rechazada';
        const modalidad = oferta.modalidadAceptada === 'dinero'
            ? 'Se aceptó el monto ofrecido.'
            : oferta.modalidadAceptada === 'trueque'
                ? 'Se aceptó el trueque ofrecido.'
                : '';

        await enviarCorreo({
            toEmail: remitente.correo,
            toName: remitente.nombre || '',
            subject: 'Respondieron tu oferta',
            message: [
                `Hola${remitente.nombre ? ` ${remitente.nombre}` : ''}:`,
                `Tu oferta por "${oferta.nombreProducto}" fue ${respuesta} por ${publicante?.nombre || 'el publicante'}.`,
                modalidad,
                `Revisa tus ofertas aquí: ${frontendUrl}/#/mis-ofertas`
            ].filter(Boolean).join('\n\n')
        });
    } catch (error) {
        console.error(
            `No se pudo enviar la respuesta de la oferta ${oferta._id}:`,
            error instanceof Error ? error.message : String(error)
        );
    }
}

module.exports = {
    notificarNuevaOferta,
    notificarRespuestaOferta
};

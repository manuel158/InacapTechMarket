const mongoose = require('mongoose');
const Oferta = require('../models/Oferta');
const Producto = require('../models/Producto');
const Usuario = require('../models/Usuario');
const categorias = require('../../shared/categories.json');
const offerOptions = require('../../shared/offerOptions.json');
const {
    notificarNuevaOferta,
    notificarRespuestaOferta
} = require('../utils/offerNotifications');

function publicacionDisponible(producto) {
    return (!producto.estado || producto.estado === 'aprobada') &&
        !producto.etiquetaInactividad;
}

function opcionesOferta(producto) {
    let categoria = producto.categoria;
    if (
        ['Material Académico', 'Tecnología'].includes(categoria) ||
        categorias.Trueques.includes(categoria)
    ) {
        categoria = 'Trueques';
    } else if (categoria === 'Vivienda') {
        categoria = 'Vivienda y arriendo de cabañas';
    }

    const opcionesCategoria = offerOptions[categoria];
    return opcionesCategoria?.[producto.subcategoria] ??
        opcionesCategoria?.default ??
        [];
}

async function crearOferta(req, res) {
    try {
        const { publicacionId } = req.params;
        if (!mongoose.isValidObjectId(publicacionId)) {
            return res.status(400).json({ mensaje: 'La publicación no es válida' });
        }

        const producto = await Producto.findById(publicacionId);
        if (!producto || !producto.usuario || !publicacionDisponible(producto)) {
            return res.status(404).json({ mensaje: 'La publicación no está disponible' });
        }
        if (producto.usuario.toString() === req.usuario._id.toString()) {
            return res.status(400).json({ mensaje: 'No puedes hacer una oferta en tu propia publicación' });
        }

        const opcionesPermitidas = opcionesOferta(producto);
        if (!opcionesPermitidas.length) {
            return res.status(400).json({
                mensaje: 'Esta publicación no admite ofertas'
            });
        }

        const publicanteActivo = await Usuario.exists({
            _id: producto.usuario,
            activo: { $ne: false }
        });
        if (!publicanteActivo) {
            return res.status(404).json({ mensaje: 'La publicación no está disponible' });
        }

        const cuerpo = req.body || {};
        const montoVacio = cuerpo.monto === undefined ||
            cuerpo.monto === null ||
            cuerpo.monto === '';
        const monto = montoVacio ? null : Number(cuerpo.monto);
        const trueque = typeof cuerpo.trueque === 'string'
            ? cuerpo.trueque.trim()
            : '';

        if (!montoVacio && !opcionesPermitidas.includes('dinero')) {
            return res.status(400).json({
                mensaje: 'Esta publicación no admite ofertas de dinero'
            });
        }
        if (trueque && !opcionesPermitidas.includes('trueque')) {
            return res.status(400).json({
                mensaje: 'Esta publicación no admite ofertas de trueque'
            });
        }

        if (
            (!montoVacio && (!Number.isFinite(monto) || monto < 1)) ||
            (!monto && !trueque) ||
            trueque.length > 500
        ) {
            return res.status(400).json({
                mensaje: 'Ingresa un monto válido o describe el trueque (máximo 500 caracteres)'
            });
        }

        const oferta = await Oferta.create({
            producto: producto._id,
            remitente: req.usuario._id,
            publicante: producto.usuario,
            monto,
            trueque
        });

        void notificarNuevaOferta({
            ...oferta.toObject(),
            nombreProducto: producto.nombre
        });

        return res.status(201).json(oferta);
    } catch (error) {
        console.error('Error al crear oferta:', error);
        return res.status(500).json({
            mensaje: 'No se pudo enviar la oferta'
        });
    }
}

async function obtenerMisOfertas(req, res) {
    try {
        const ofertas = await Oferta.find({
            $or: [
                { remitente: req.usuario._id },
                { publicante: req.usuario._id }
            ]
        })
            .populate('producto', 'nombre imagen etiquetaInactividad')
            .populate('remitente', 'nombre')
            .populate('publicante', 'nombre')
            .sort({ createdAt: -1 });

        return res.json(ofertas);
    } catch (error) {
        console.error('Error al cargar ofertas:', error);
        return res.status(500).json({
            mensaje: 'No se pudieron cargar las ofertas'
        });
    }
}

async function obtenerContadoresNotificacion(req, res) {
    try {
        const filtro = {
            publicante: req.usuario._id,
            estado: 'pendiente'
        };
        const filtroRespuestasNoLeidas = {
            remitente: req.usuario._id,
            respuestaNotificadaEn: { $ne: null },
            respuestaVistaPorRemitenteEn: null
        };
        const [pendingOffersCount, unreadResponsesCount] = await Promise.all([
            Oferta.countDocuments(filtro),
            Oferta.countDocuments(filtroRespuestasNoLeidas)
        ]);

        return res.json({
            pendingOffersCount,
            unreadResponsesCount
        });
    } catch (error) {
        console.error('Error al contar ofertas pendientes:', error);
        return res.status(500).json({
            mensaje: 'No se pudieron cargar las notificaciones de ofertas'
        });
    }
}

async function marcarNotificacionesComoLeidas(req, res) {
    try {
        const resultado = await Oferta.updateMany({
            remitente: req.usuario._id,
            respuestaNotificadaEn: { $ne: null },
            respuestaVistaPorRemitenteEn: null
        }, {
            $set: { respuestaVistaPorRemitenteEn: new Date() }
        });

        return res.json({ updatedCount: resultado.modifiedCount });
    } catch (error) {
        console.error('Error al marcar notificaciones de ofertas como leídas:', error);
        return res.status(500).json({
            mensaje: 'No se pudieron marcar las notificaciones como leídas'
        });
    }
}

async function responderOferta(req, res) {
    try {
        const { id } = req.params;
        const { respuesta, modalidadAceptada: modalidadSolicitada } = req.body || {};
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ mensaje: 'La oferta no es válida' });
        }
        if (!['aceptada', 'rechazada'].includes(respuesta)) {
            return res.status(400).json({ mensaje: 'Selecciona aceptar o rechazar la oferta' });
        }

        const oferta = await Oferta.findById(id);
        if (!oferta || oferta.publicante.toString() !== req.usuario._id.toString()) {
            return res.status(404).json({ mensaje: 'No se encontró la oferta' });
        }
        if (oferta.estado !== 'pendiente') {
            return res.status(409).json({ mensaje: 'Esta oferta ya fue respondida' });
        }

        let modalidadAceptada = null;
        if (respuesta === 'aceptada') {
            const ofreceDinero = oferta.monto !== null && oferta.monto !== undefined;
            const ofreceTrueque = Boolean(oferta.trueque?.trim());
            const modalidades = [
                ...(ofreceDinero ? ['dinero'] : []),
                ...(ofreceTrueque ? ['trueque'] : [])
            ];
            if (!modalidades.length) {
                return res.status(409).json({ mensaje: 'La oferta no contiene una opción válida' });
            }
            if (
                (modalidades.length > 1 && !modalidades.includes(modalidadSolicitada)) ||
                (modalidadSolicitada && !modalidades.includes(modalidadSolicitada))
            ) {
                return res.status(400).json({
                    mensaje: 'Selecciona si aceptas el dinero o el trueque ofrecido'
                });
            }
            modalidadAceptada = modalidadSolicitada || modalidades[0];
        }

        const respondidaEn = new Date();
        const actualizada = await Oferta.findOneAndUpdate(
            { _id: id, publicante: req.usuario._id, estado: 'pendiente' },
            {
                $set: {
                    estado: respuesta,
                    modalidadAceptada,
                    respondidaEn,
                    respuestaNotificadaEn: respondidaEn,
                    respuestaVistaPorRemitenteEn: null
                }
            },
            { new: true }
        );
        if (!actualizada) {
            return res.status(409).json({ mensaje: 'Esta oferta ya fue respondida' });
        }

        const producto = await Producto.findById(actualizada.producto).select('nombre');
        void notificarRespuestaOferta({
            ...actualizada.toObject(),
            nombreProducto: producto?.nombre || 'una publicación'
        });

        return res.json(actualizada);
    } catch (error) {
        console.error('Error al responder oferta:', error);
        return res.status(500).json({
            mensaje: 'No se pudo responder la oferta'
        });
    }
}

module.exports = {
    crearOferta,
    obtenerMisOfertas,
    obtenerContadoresNotificacion,
    marcarNotificacionesComoLeidas,
    responderOferta
};

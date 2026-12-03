const Usuario = require('../models/Usuario');
const Producto = require('../models/Producto');
const {
    notificarAprobacionPublicacion,
    notificarRechazoPublicacion
} = require('../utils/adminNotifications');

const listarUsuarios = async (req, res) => {

    try {

        const usuarios =
            await Usuario.find()
            .select('-password');

        res.json(usuarios);

    } catch (error) {

        res.status(500).json({
            mensaje: error.message
        });

    }

};

const reactivarUsuario = async (req, res) => {
    try {
        const usuario = await Usuario.findById(req.params.id);
        if (!usuario) {
            return res.status(404).json({
                mensaje: 'Usuario no encontrado'
            });
        }
        if (usuario.activo !== false) {
            return res.status(400).json({
                mensaje: 'La cuenta ya está activa'
            });
        }

        usuario.activo = true;
        await usuario.save();
        return res.json({
            mensaje: 'Cuenta reactivada correctamente'
        });
    } catch (error) {
        return res.status(500).json({
            mensaje: error.message
        });
    }
};

const eliminarUsuario = async (req, res) => {

    try {

        if (
            req.usuario._id.toString() === req.params.id
        ) {
            return res.status(400).json({
                mensaje: 'No puedes eliminar tu propia cuenta'
            });
        }

        const usuario =
            await Usuario.findById(
                req.params.id
            );

        if (!usuario) {
            return res.status(404).json({
                mensaje: 'Usuario no encontrado'
            });
        }

        await usuario.deleteOne();

        res.json({
            mensaje: 'Usuario eliminado'
        });

    } catch (error) {

        res.status(500).json({
            mensaje: error.message
        });

    }

};

const listarProductos = async (req, res) => {

    try {

        const productos =
            await Producto.find()
                .select('+motivoRechazo +revisadoEn +revisadoPor')
                .populate('usuario', 'nombre');

        res.json(productos);

    } catch (error) {

        res.status(500).json({
            mensaje: error.message
        });

    }

};

const contarPublicacionesPendientes = async (_req, res) => {
    try {
        const count = await Producto.countDocuments({ estado: 'pendiente' });
        return res.json({ count });
    } catch (error) {
        return res.status(500).json({
            mensaje: error.message
        });
    }
};

const eliminarProducto = async (req, res) => {

    try {

        const producto =
            await Producto.findById(
                req.params.id
            );

        if (!producto) {
            return res.status(404).json({
                mensaje: 'Producto no encontrado'
            });
        }

        await producto.deleteOne();

        res.json({
            mensaje: 'Producto eliminado'
        });

    } catch (error) {

        res.status(500).json({
            mensaje: error.message
        });

    }

};

const revisarProducto = async (req, res) => {
    try {
        const { estado, motivoRechazo } = req.body || {};
        if (!['aprobada', 'rechazada'].includes(estado)) {
            return res.status(400).json({
                mensaje: 'Elige aprobar o rechazar la publicación'
            });
        }
        if (estado === 'rechazada' &&
            (typeof motivoRechazo !== 'string' ||
                !motivoRechazo.trim() ||
                motivoRechazo.trim().length > 500)) {
            return res.status(400).json({
                mensaje: 'Indica un motivo de rechazo de hasta 500 caracteres'
            });
        }

        const producto = await Producto.findById(req.params.id);
        if (!producto) {
            return res.status(404).json({
                mensaje: 'Producto no encontrado'
            });
        }
        if (producto.estado !== 'pendiente') {
            return res.status(400).json({
                mensaje: 'Solo se pueden revisar publicaciones pendientes'
            });
        }

        producto.estado = estado;
        producto.motivoRechazo = estado === 'rechazada'
            ? motivoRechazo.trim()
            : '';
        producto.revisadoEn = new Date();
        producto.revisadoPor = req.usuario._id;
        await producto.save();
        if (estado === 'aprobada') {
            void notificarAprobacionPublicacion(producto);
        } else if (estado === 'rechazada') {
            void notificarRechazoPublicacion(producto, producto.motivoRechazo);
        }

        return res.json(producto);
    } catch (error) {
        return res.status(500).json({
            mensaje: error.message
        });
    }
};

module.exports = {
    listarUsuarios,
    reactivarUsuario,
    eliminarUsuario,
    listarProductos,
    contarPublicacionesPendientes,
    eliminarProducto,
    revisarProducto
};
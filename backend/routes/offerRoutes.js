const express = require('express');
const protegerRuta = require('../middlewares/authMiddleware');
const {
    crearOferta,
    obtenerContadoresNotificacion,
    marcarNotificacionesComoLeidas,
    obtenerMisOfertas,
    responderOferta
} = require('../controllers/offerController');

const router = express.Router();

router.use(protegerRuta);
router.get('/notificaciones/count', obtenerContadoresNotificacion);
router.patch('/notificaciones/leidas', marcarNotificacionesComoLeidas);
router.get('/', obtenerMisOfertas);
router.post('/publicacion/:publicacionId', crearOferta);
router.patch('/:id/respuesta', responderOferta);

module.exports = router;

const express = require('express');
const protegerRuta = require('../middlewares/authMiddleware');
const {
    crearOferta,
    obtenerContadoresNotificacion,
    obtenerMisOfertas,
    responderOferta
} = require('../controllers/offerController');

const router = express.Router();

router.use(protegerRuta);
router.get('/notificaciones/count', obtenerContadoresNotificacion);
router.get('/', obtenerMisOfertas);
router.post('/publicacion/:publicacionId', crearOferta);
router.patch('/:id/respuesta', responderOferta);

module.exports = router;

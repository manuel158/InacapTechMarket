const express = require('express');
const protegerRuta = require('../middlewares/authMiddleware');
const {
    crearOferta,
    obtenerMisOfertas,
    responderOferta
} = require('../controllers/offerController');

const router = express.Router();

router.use(protegerRuta);
router.get('/', obtenerMisOfertas);
router.post('/publicacion/:publicacionId', crearOferta);
router.patch('/:id/respuesta', responderOferta);

module.exports = router;

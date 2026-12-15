const mongoose = require('mongoose');

const ofertaSchema = new mongoose.Schema({
    producto: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Producto',
        required: true
    },
    remitente: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Usuario',
        required: true
    },
    publicante: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Usuario',
        required: true
    },
    monto: {
        type: Number,
        min: 1,
        default: null
    },
    trueque: {
        type: String,
        trim: true,
        maxlength: 500,
        default: ''
    },
    estado: {
        type: String,
        enum: ['pendiente', 'aceptada', 'rechazada'],
        default: 'pendiente'
    },
    modalidadAceptada: {
        type: String,
        enum: ['dinero', 'trueque', null],
        default: null
    },
    respuestaNotificadaEn: {
        type: Date,
        default: null
    },
    respuestaVistaPorRemitenteEn: {
        type: Date,
        default: null
    },
    respondidaEn: {
        type: Date,
        default: null
    }
}, {
    timestamps: true
});

ofertaSchema.index({ publicante: 1, estado: 1, createdAt: -1 });
ofertaSchema.index({ remitente: 1, createdAt: -1 });

module.exports = mongoose.model('Oferta', ofertaSchema);

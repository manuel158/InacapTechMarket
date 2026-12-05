const optionsByCategory = require('../../shared/publicationStatusOptions.json');
const categories = require('../../shared/categories.json');

function categoriaCanonica(categoria) {
    if (
        ['Material Académico', 'Tecnología'].includes(categoria) ||
        categories.Trueques.includes(categoria)
    ) {
        return 'Trueques';
    }
    if (categoria === 'Vivienda') return 'Vivienda y arriendo de cabañas';
    return categoria;
}

function obtenerOpcionesEtiqueta(categoria, subcategoria) {
    const opcionesCategoria = optionsByCategory[categoriaCanonica(categoria)];
    return opcionesCategoria?.[subcategoria] || opcionesCategoria?.default || [];
}

module.exports = {
    obtenerOpcionesEtiqueta
};

import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import '../styles/components/FormularioProductos.css'

export function FormularioProductos({ onProductAdded, productoAEditar = null }) {
  const [formData, setFormData] = useState({
    nombre: '',
    marca: '',
    descripcion: '',
    precio: '',
    stock: '',
    imagen_url: '',
    visible: true,
    id_referencia: ''
  })

  const [categorias, setCategorias] = useState({
    principales: [],
    subs: [],
    subSubs: []
  })

  const [selectedCategorias, setSelectedCategorias] = useState({
    principal: '',
    sub: '',
    subSub: ''
  })

  const [previewUrl, setPreviewUrl] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    fetchCategorias()
    
    // Si hay un producto para editar, cargar sus datos
    if (productoAEditar) {
      cargarDatosProducto(productoAEditar)
    }
  }, [productoAEditar])

  const cargarDatosProducto = async (producto) => {
    setFormData({
      nombre: producto.nombre || '',
      marca: producto.marca || '',
      descripcion: producto.descripcion || '',
      precio: producto.precio || '',
      stock: producto.stock || '',
      imagen_url: producto.imagen_url || '',
      visible: producto.visible !== false,
      id_referencia: producto.id_referencia || ''
    })
    setPreviewUrl(producto.imagen_url || '')
  }

  const fetchCategorias = async () => {
    const { data: principales } = await supabase.from('categorias_principales').select('id, nombre')
    const { data: subs } = await supabase.from('subcategorias').select('id, nombre, id_principal')
    const { data: subSubs } = await supabase.from('sub_subcategorias').select('id, nombre, id_subcategoria')

    setCategorias({
      principales: principales || [],
      subs: subs || [],
      subSubs: subSubs || []
    })
  }

  const handleCategoriaChange = (nivel, value) => {
    const newSelected = { ...selectedCategorias, [nivel]: value }

    if (nivel === 'principal') {
      newSelected.sub = ''
      newSelected.subSub = ''
    } else if (nivel === 'sub') {
      newSelected.subSub = ''
    }

    setSelectedCategorias(newSelected)
  }

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }))
  }

  const handleImageChange = (e) => {
    const url = e.target.value
    setFormData(prev => ({ ...prev, imagen_url: url }))
    setPreviewUrl(url)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsLoading(true)

    try {
      const idReferencia = selectedCategorias.subSub || selectedCategorias.sub || selectedCategorias.principal

      if (!idReferencia) {
        onProductAdded?.({
          tipo: 'warning',
          mensaje: 'Debes seleccionar una categoría'
        })
        setIsLoading(false)
        return
      }

      const dataToSave = {
        nombre: formData.nombre,
        marca: formData.marca,
        descripcion: formData.descripcion,
        precio: parseFloat(formData.precio),
        stock: parseInt(formData.stock),
        imagen_url: formData.imagen_url,
        visible: formData.visible,
        id_referencia: idReferencia
      }

      if (productoAEditar) {
        // ACTUALIZAR producto existente
        const { error } = await supabase
          .from('productos')
          .update(dataToSave)
          .eq('id', productoAEditar.id)

        if (error) throw error
      } else {
        // CREAR nuevo producto
        const { error } = await supabase
          .from('productos')
          .insert([dataToSave])

        if (error) throw error
        
        // Limpiar formulario
        setFormData({
          nombre: '',
          marca: '',
          descripcion: '',
          precio: '',
          stock: '',
          imagen_url: '',
          visible: true,
          id_referencia: ''
        })
        setSelectedCategorias({ principal: '', sub: '', subSub: '' })
        setPreviewUrl('')
      }

      onProductAdded?.()
    } catch (error) {
      console.error('Error:', error)
      // El error se maneja en App.jsx
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="formulario-productos">
      <div className="form-section">
        <h3>Información Básica</h3>
        
        <div className="form-group">
          <label>Nombre del Producto *</label>
          <input
            type="text"
            name="nombre"
            value={formData.nombre}
            onChange={handleInputChange}
            placeholder="Ej: Martillo de 2kg"
            required
          />
        </div>

        <div className="form-row">
          <div className="form-group">
            <label>Marca *</label>
            <input
              type="text"
              name="marca"
              value={formData.marca}
              onChange={handleInputChange}
              placeholder="Ej: Stanley"
              required
            />
          </div>

          <div className="form-group">
            <label>Descripción</label>
            <textarea
              name="descripcion"
              value={formData.descripcion}
              onChange={handleInputChange}
              placeholder="Describe el producto..."
              rows="3"
            />
          </div>
        </div>
      </div>

      <div className="form-section">
        <h3>Categorización</h3>
        
        <div className="form-row">
          <div className="form-group">
            <label>Categoría Principal *</label>
            <select
              value={selectedCategorias.principal}
              onChange={(e) => handleCategoriaChange('principal', e.target.value)}
              required
            >
              <option value="">Seleccionar...</option>
              {categorias.principales.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.nombre}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Subcategoría</label>
            <select
              value={selectedCategorias.sub}
              onChange={(e) => handleCategoriaChange('sub', e.target.value)}
              disabled={!selectedCategorias.principal}
            >
              <option value="">Seleccionar...</option>
              {categorias.subs
                .filter(sub => sub.id_principal === selectedCategorias.principal)
                .map(sub => (
                  <option key={sub.id} value={sub.id}>{sub.nombre}</option>
                ))}
            </select>
          </div>

          <div className="form-group">
            <label>Sub-Subcategoría</label>
            <select
              value={selectedCategorias.subSub}
              onChange={(e) => handleCategoriaChange('subSub', e.target.value)}
              disabled={!selectedCategorias.sub}
            >
              <option value="">Seleccionar...</option>
              {categorias.subSubs
                .filter(subSub => subSub.id_subcategoria === selectedCategorias.sub)
                .map(subSub => (
                  <option key={subSub.id} value={subSub.id}>{subSub.nombre}</option>
                ))}
            </select>
          </div>
        </div>
      </div>

      <div className="form-section">
        <h3>Inventario</h3>
        
        <div className="form-row">
          <div className="form-group">
            <label>Cantidad en Stock *</label>
            <input
              type="number"
              name="stock"
              value={formData.stock}
              onChange={handleInputChange}
              placeholder="0"
              min="0"
              required
            />
          </div>

          <div className="form-group">
            <label>Precio (Q) *</label>
            <input
              type="number"
              name="precio"
              value={formData.precio}
              onChange={handleInputChange}
              placeholder="0.00"
              min="0"
              step="0.01"
              required
            />
          </div>
        </div>

        <div className="form-group">
          <label className="checkbox-label">
            <input
              type="checkbox"
              name="visible"
              checked={formData.visible}
              onChange={handleInputChange}
            />
            Producto Visible en Tienda
          </label>
        </div>
      </div>

      <div className="form-section">
        <h3>Imagen</h3>
        
        <div className="form-group">
          <label>URL de la Imagen</label>
          <input
            type="url"
            value={formData.imagen_url}
            onChange={handleImageChange}
            placeholder="https://ejemplo.com/imagen.jpg"
          />
        </div>

        {previewUrl && (
          <div className="image-preview">
            <img src={previewUrl} alt="Preview" onError={() => setPreviewUrl('')} />
          </div>
        )}
      </div>

      <div className="form-actions">
        <button type="submit" disabled={isLoading} className="btn-submit">
          {isLoading ? 'Guardando...' : productoAEditar ? 'Actualizar Producto' : 'Registrar Producto'}
        </button>
      </div>
    </form>
  )
}
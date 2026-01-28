import { useState, useEffect } from 'react'
import { Edit2, Trash2, Send } from 'lucide-react'
import { supabase } from '../lib/supabase'
import '../styles/components/TablaProductos.css'

export function TablaProductos({ filterType, onEditProduct, onRegistrarSalida }) {
  const [productos, setProductos] = useState([])
  const [productosFiltrados, setProductosFiltrados] = useState([])
  const [busqueda, setBusqueda] = useState('')
  const [categoriasMap, setCategoriasMap] = useState({})

  useEffect(() => {
    fetchCategorias()
    fetchProductos()

    const subscription = supabase
      .channel('productos-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'productos' }, () => {
        fetchProductos()
      })
      .subscribe()

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    aplicarFiltros()
  }, [productos, busqueda, filterType])

  const fetchCategorias = async () => {
    const map = {}

    const { data: principales } = await supabase.from('categorias_principales').select('id, nombre')
    principales?.forEach(cat => {
      map[cat.id] = cat.nombre
    })

    const { data: subs } = await supabase.from('subcategorias').select('id, nombre')
    subs?.forEach(cat => {
      map[cat.id] = cat.nombre
    })

    const { data: subSubs } = await supabase.from('sub_subcategorias').select('id, nombre')
    subSubs?.forEach(cat => {
      map[cat.id] = cat.nombre
    })

    setCategoriasMap(map)
  }

  const fetchProductos = async () => {
    const { data } = await supabase
      .from('productos')
      .select('*')
      .order('created_at', { ascending: false })
    
    setProductos(data || [])
  }

  const aplicarFiltros = () => {
    let resultado = [...productos]

    if (busqueda.trim()) {
      resultado = resultado.filter(p =>
        p.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
        p.marca.toLowerCase().includes(busqueda.toLowerCase())
      )
    }

    if (filterType === 'alerta') {
      resultado = resultado.filter(p => p.stock > 0 && p.stock <= 7)
    } else if (filterType === 'sinStock') {
      resultado = resultado.filter(p => p.stock === 0)
    }

    setProductosFiltrados(resultado)
  }

  const getNombreCategoria = (id) => {
    return categoriasMap[id] || '---'
  }

  const handleEdit = (producto) => {
    onEditProduct?.(producto)
  }

  const handleDelete = async (id) => {
    if (confirm('¿Estás seguro de que deseas eliminar este producto?')) {
      try {
        const { error } = await supabase
          .from('productos')
          .delete()
          .eq('id', id)

        if (error) throw error
        alert('✅ Producto eliminado correctamente')
        fetchProductos()
      } catch (error) {
        alert(`❌ Error: ${error.message}`)
      }
    }
  }

  const handleRegistrarSalida = (producto) => {
    onRegistrarSalida?.(producto)
  }

  return (
    <div className="table-container">
      <div className="search-container">
        <input 
          type="text" 
          placeholder="Buscar producto o marca..." 
          className="search-input"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>

      <table className="products-table">
        <thead>
          <tr>
            <th>Imagen</th>
            <th>Nombre</th>
            <th>Descripción</th>
            <th>Categoría</th>
            <th>Marca</th>
            <th>Stock</th>
            <th>Precio</th>
            <th>Estado</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {productosFiltrados.map((prod) => (
            <tr key={prod.id}>
              <td>
                {prod.imagen_url ? (
                  <img src={prod.imagen_url} className="product-image" alt={prod.nombre} />
                ) : (
                  <div className="product-image-placeholder"></div>
                )}
              </td>
              <td className="product-name">{prod.nombre}</td>
              <td className="product-description">{prod.descripcion}</td>
              <td>
                <span className="badge category-badge">
                  {getNombreCategoria(prod.id_referencia)}
                </span>
              </td>
              <td className="product-brand">{prod.marca || '---'}</td>
              <td>
                <span className="badge stock-badge" data-stock={prod.stock < 5 ? 'low' : 'ok'}>
                  {prod.stock ?? 0}
                </span>
              </td>
              <td className="product-price">Q{Number(prod.precio || 0).toFixed(2)}</td>
              <td>
                <span className="status-indicator" data-status={prod.visible ? 'visible' : 'hidden'}>
                  ● {prod.visible ? 'Visible' : 'Oculto'}
                </span>
              </td>
              <td>
                <div className="action-buttons">
                  <button 
                    onClick={() => handleEdit(prod)}
                    className="action-btn edit-btn"
                    title="Editar"
                  >
                    <Edit2 size={18} />
                  </button>
                  <button 
                    onClick={() => handleRegistrarSalida(prod)}
                    className="action-btn salida-btn"
                    title="Registrar Salida"
                  >
                    <Send size={18} />
                  </button>
                  <button 
                    onClick={() => handleDelete(prod.id)}
                    className="action-btn delete-btn"
                    title="Eliminar"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
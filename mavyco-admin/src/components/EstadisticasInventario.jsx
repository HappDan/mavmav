import { useState, useEffect } from 'react'
import { AlertCircle, Package, TrendingDown, Box } from 'lucide-react'
import { supabase } from '../lib/supabase'
import '../styles/components/EstadisticasInventario.css'

export function EstadisticasInventario({ onFilterChange }) {
  const [stats, setStats] = useState({
    tiposProductos: 0,
    productosExistentes: 0,
    productosAlerta: 0,
    productosSinStock: 0
  })
  const [activeFilter, setActiveFilter] = useState(null)

  useEffect(() => {
    fetchStats()

    // Listener en tiempo real
    const subscription = supabase
      .channel('productos-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'productos' }, () => {
        fetchStats()
      })
      .subscribe()

    return () => subscription.unsubscribe()
  }, [])

  const fetchStats = async () => {
    // Obtener todos los productos
    const { data: productos } = await supabase.from('productos').select('id, stock')

    if (productos) {
      const tiposProductos = productos.length
      // CAMBIO: Suma total del stock en lugar de contar productos
      const productosExistentes = productos.reduce((sum, p) => sum + (p.stock || 0), 0)
      const productosAlerta = productos.filter(p => p.stock > 0 && p.stock <= 7).length
      const productosSinStock = productos.filter(p => p.stock === 0).length

      setStats({
        tiposProductos,
        productosExistentes,
        productosAlerta,
        productosSinStock
      })
    }
  }

  const handleFilterClick = (filterType) => {
    if (activeFilter === filterType) {
      setActiveFilter(null)
      onFilterChange(null)
    } else {
      setActiveFilter(filterType)
      onFilterChange(filterType)
    }
  }

  return (
    <div className="estadisticas-container">
      {/* TARJETA 1: Tipos de Productos */}
      <div className="tarjeta tarjeta-info">
        <div className="tarjeta-icon">
          <Box size={24} />
        </div>
        <div className="tarjeta-content">
          <p className="tarjeta-label">Tipos de Productos</p>
          <h3 className="tarjeta-valor">{stats.tiposProductos}</h3>
        </div>
      </div>

      {/* TARJETA 2: Productos Existentes (SUMA TOTAL) */}
      <div className="tarjeta tarjeta-success">
        <div className="tarjeta-icon">
          <Package size={24} />
        </div>
        <div className="tarjeta-content">
          <p className="tarjeta-label">Stock Total</p>
          <h3 className="tarjeta-valor">{stats.productosExistentes}</h3>
        </div>
      </div>

      {/* TARJETA 3: Productos en Alerta (CLICKEABLE) */}
      <button
        onClick={() => handleFilterClick('alerta')}
        className={`tarjeta tarjeta-warning ${activeFilter === 'alerta' ? 'active' : ''}`}
      >
        <div className="tarjeta-icon">
          <AlertCircle size={24} />
        </div>
        <div className="tarjeta-content">
          <p className="tarjeta-label">En Alerta (≤7)</p>
          <h3 className="tarjeta-valor">{stats.productosAlerta}</h3>
        </div>
        {activeFilter === 'alerta' && <div className="tarjeta-badge">Filtrado</div>}
      </button>

      {/* TARJETA 4: Productos Sin Stock (CLICKEABLE) */}
      <button
        onClick={() => handleFilterClick('sinStock')}
        className={`tarjeta tarjeta-danger ${activeFilter === 'sinStock' ? 'active' : ''}`}
      >
        <div className="tarjeta-icon">
          <TrendingDown size={24} />
        </div>
        <div className="tarjeta-content">
          <p className="tarjeta-label">Sin Stock</p>
          <h3 className="tarjeta-valor">{stats.productosSinStock}</h3>
        </div>
        {activeFilter === 'sinStock' && <div className="tarjeta-badge">Filtrado</div>}
      </button>
    </div>
  )
}
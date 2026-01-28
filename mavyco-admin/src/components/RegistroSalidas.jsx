import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import '../styles/components/RegistroSalidas.css'

export function RegistroSalidas({ producto, onSalidaRegistrada }) {
  const [cantidad, setCantidad] = useState(1)
  const [motivo, setMotivo] = useState('venta')
  const [isLoading, setIsLoading] = useState(false)
  const [session, setSession] = useState(null)

  const motivos = [
    { value: 'venta', label: '🛒 Venta' },
    { value: 'perdida', label: '❌ Pérdida' },
    { value: 'danado', label: '🔨 Dañado' },
    { value: 'ajuste', label: '⚙️ Ajuste Manual' },
    { value: 'devolucion', label: '↩️ Devolución' }
  ]

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
    })
  }, [])

  const handleCantidadChange = (value) => {
    const numValue = parseInt(value) || 0
    if (numValue > 0 && numValue <= producto.stock) {
      setCantidad(numValue)
    }
  }

  const decrementarCantidad = () => {
    if (cantidad > 1) setCantidad(cantidad - 1)
  }

  const incrementarCantidad = () => {
    if (cantidad < producto.stock) setCantidad(cantidad + 1)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsLoading(true)

    try {
      if (!cantidad || cantidad <= 0) {
        alert('❌ La cantidad debe ser mayor a 0')
        setIsLoading(false)
        return
      }

      if (cantidad > producto.stock) {
        alert(`❌ No hay suficiente stock. Disponible: ${producto.stock}`)
        setIsLoading(false)
        return
      }

      // Registrar salida
      const { error } = await supabase.from('salidas').insert([
        {
          productos_id: producto.id,
          cantidad: cantidad,
          motivo: motivo,
          perfiles_id: session?.user?.id,
          fecha: new Date().toISOString()
        }
      ])

      if (error) throw error

      // Reset form
      setCantidad(1)
      setMotivo('venta')
      
      onSalidaRegistrada?.()
    } catch (error) {
      alert(`❌ Error: ${error.message}`)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="formulario-salidas">
      <div className="form-section">
        <h3>Producto: {producto.nombre}</h3>
        <p className="stock-info">Stock Disponible: <strong>{producto.stock} unidades</strong></p>
      </div>

      <div className="form-section">
        <h4>Cantidad a Registrar</h4>
        <div className="cantidad-input-group">
          <button 
            type="button" 
            className="btn-cantidad"
            onClick={decrementarCantidad}
            disabled={cantidad <= 1}
          >
            −
          </button>
          <input 
            type="number" 
            value={cantidad}
            onChange={(e) => handleCantidadChange(e.target.value)}
            min="1"
            max={producto.stock}
            className="cantidad-input"
          />
          <button 
            type="button" 
            className="btn-cantidad"
            onClick={incrementarCantidad}
            disabled={cantidad >= producto.stock}
          >
            +
          </button>
        </div>
      </div>

      <div className="form-section">
        <h4>Motivo de la Salida</h4>
        <select 
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          className="form-select"
        >
          {motivos.map(m => (
            <option key={m.value} value={m.value}>{m.label}</option>
          ))}
        </select>
      </div>

      <div className="form-actions">
        <button 
          type="submit" 
          disabled={isLoading}
          className="btn-registrar"
        >
          {isLoading ? 'Registrando...' : '✓ Registrar Salida'}
        </button>
      </div>
    </form>
  )
}

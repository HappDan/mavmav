import { useState, useEffect } from 'react'
import { Calendar } from 'lucide-react'
import { supabase } from '../lib/supabase'
import '../styles/components/HistorialVentas.css'

export function HistorialVentas() {
  const [ventas, setVentas] = useState([])
  const [ventasFiltradas, setVentasFiltradas] = useState([])
  const [filtroTipo, setFiltroTipo] = useState('todas') // todas, dia, semana, mes, año
  const [totalVentas, setTotalVentas] = useState(0)
  const [categoriasMap, setCategoriasMap] = useState({})
  const [perfilesMap, setPerfilesMap] = useState({})
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    fetchCategorias()
    fetchPerfiles()
    fetchVentas()

    const subscription = supabase
      .channel('salidas-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'salidas' }, () => {
        fetchVentas()
      })
      .subscribe()

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    aplicarFiltros()
  }, [ventas, filtroTipo])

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

  const fetchPerfiles = async () => {
    const { data } = await supabase.from('perfiles').select('id, nombre')
    const map = {}
    data?.forEach(perfil => {
      map[perfil.id] = perfil.nombre
    })
    setPerfilesMap(map)
  }

  const fetchVentas = async () => {
    setIsLoading(true)
    const { data } = await supabase
      .from('salidas')
      .select('*')
      .eq('motivo', 'venta')
      .order('fecha', { ascending: false })

    if (data) {
      // Enriquecer datos con información de productos y perfiles
      const ventasEnriquecidas = await Promise.all(
        data.map(async (venta) => {
          const { data: producto } = await supabase
            .from('productos')
            .select('nombre, precio, id_referencia')
            .eq('id', venta.productos_id)
            .single()

          return {
            ...venta,
            producto: producto?.nombre || 'N/A',
            precio: producto?.precio || 0,
            categoria_id: producto?.id_referencia,
            vendedor: perfilesMap[venta.perfiles_id] || 'Sistema'
          }
        })
      )

      setVentas(ventasEnriquecidas)
    }
    setIsLoading(false)
  }

  const aplicarFiltros = () => {
    let resultado = [...ventas]
    const ahora = new Date()
    const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate())

    if (filtroTipo === 'dia') {
      resultado = resultado.filter(v => {
        const fecha = new Date(v.fecha)
        const fechaVenta = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate())
        return fechaVenta.getTime() === hoy.getTime()
      })
    } else if (filtroTipo === 'semana') {
      const hace7Dias = new Date(ahora.getTime() - 7 * 24 * 60 * 60 * 1000)
      resultado = resultado.filter(v => new Date(v.fecha) >= hace7Dias)
    } else if (filtroTipo === 'mes') {
      resultado = resultado.filter(v => {
        const fecha = new Date(v.fecha)
        return fecha.getMonth() === ahora.getMonth() && fecha.getFullYear() === ahora.getFullYear()
      })
    } else if (filtroTipo === 'año') {
      resultado = resultado.filter(v => {
        const fecha = new Date(v.fecha)
        return fecha.getFullYear() === ahora.getFullYear()
      })
    }

    setVentasFiltradas(resultado)

    // Calcular total vendido
    const total = resultado.reduce((sum, v) => sum + (v.cantidad * v.precio), 0)
    setTotalVentas(total)
  }

  const formatearFecha = (fechaString) => {
    const fecha = new Date(fechaString)
    return fecha.toLocaleString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const getNombreCategoria = (id) => {
    return categoriasMap[id] || '---'
  }

  const textoFiltro = {
    todas: 'Todas las Ventas',
    dia: 'Ventas de Hoy',
    semana: 'Ventas de esta Semana',
    mes: 'Ventas de este Mes',
    año: 'Ventas de este Año'
  }

  if (isLoading) {
    return <div className="loading">Cargando ventas...</div>
  }

  return (
    <div className="historial-ventas">
      <div className="ventas-header">
        <h2>📊 {textoFiltro[filtroTipo]}</h2>
        <div className="filtros-ventas">
          <button
            className={`filtro-btn ${filtroTipo === 'todas' ? 'active' : ''}`}
            onClick={() => setFiltroTipo('todas')}
          >
            Todas
          </button>
          <button
            className={`filtro-btn ${filtroTipo === 'dia' ? 'active' : ''}`}
            onClick={() => setFiltroTipo('dia')}
          >
            Hoy
          </button>
          <button
            className={`filtro-btn ${filtroTipo === 'semana' ? 'active' : ''}`}
            onClick={() => setFiltroTipo('semana')}
          >
            Semana
          </button>
          <button
            className={`filtro-btn ${filtroTipo === 'mes' ? 'active' : ''}`}
            onClick={() => setFiltroTipo('mes')}
          >
            Mes
          </button>
          <button
            className={`filtro-btn ${filtroTipo === 'año' ? 'active' : ''}`}
            onClick={() => setFiltroTipo('año')}
          >
            Año
          </button>
        </div>
      </div>

      {ventasFiltradas.length === 0 ? (
        <div className="sin-ventas">
          <Calendar size={48} />
          <p>No hay ventas en este período</p>
        </div>
      ) : (
        <>
          <div className="tabla-contenedor">
            <table className="tabla-ventas">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Producto</th>
                  <th>Categoría</th>
                  <th>Cantidad</th>
                  <th>Precio Unitario</th>
                  <th>Total</th>
                  <th>Vendedor</th>
                  <th>Fecha y Hora</th>
                </tr>
              </thead>
              <tbody>
                {ventasFiltradas.map((venta, index) => (
                  <tr key={venta.id}>
                    <td className="numero-venta">{ventasFiltradas.length - index}</td>
                    <td className="nombre-producto">
                      <strong>{venta.producto}</strong>
                    </td>
                    <td>
                      <span className="badge-categoria">
                        {getNombreCategoria(venta.categoria_id)}
                      </span>
                    </td>
                    <td className="cantidad-venta">
                      <span className="cantidad-badge">{venta.cantidad}</span>
                    </td>
                    <td className="precio">Q{Number(venta.precio).toFixed(2)}</td>
                    <td className="total">
                      <strong>Q{Number(venta.cantidad * venta.precio).toFixed(2)}</strong>
                    </td>
                    <td className="vendedor">{venta.vendedor}</td>
                    <td className="fecha">
                      <small>{formatearFecha(venta.fecha)}</small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="resumen-ventas">
            <div className="resumen-info">
              <span className="total-registros">Total de Ventas: {ventasFiltradas.length}</span>
            </div>
            <div className="resumen-total">
              <span className="etiqueta">TOTAL VENDIDO:</span>
              <span className="monto">Q{Number(totalVentas).toFixed(2)}</span>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

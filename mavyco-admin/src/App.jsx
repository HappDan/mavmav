import { useState, useEffect } from 'react'
import { FolderPlus, Package, LogOut, PlusCircle, TrendingUp } from 'lucide-react'
import { FormularioCategorias } from './components/FormularioCategorias'
import { FormularioProductos } from './components/FormularioProductos'
import { TablaProductos } from './components/TablaProductos'
import { EstadisticasInventario } from './components/EstadisticasInventario'
import { RegistroSalidas } from './components/RegistroSalidas'
import { HistorialVentas } from './components/HistorialVentas'
import { Notificacion } from './components/Notificacion'
import Login from './components/Login'
import { supabase } from './lib/supabase'
import './styles/components/App.css'

function App() {
  const [session, setSession] = useState(null)
  const [userName, setUserName] = useState('')
  const [showModal, setShowModal] = useState(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [filterType, setFilterType] = useState(null)
  const [productoAEditar, setProductoAEditar] = useState(null)
  const [productoParaSalida, setProductoParaSalida] = useState(null)
  const [notificacion, setNotificacion] = useState({
    tipo: 'success',
    mensaje: ''
  })

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      if (session) fetchProfile(session.user.id)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      if (session) fetchProfile(session.user.id)
    })

    return () => subscription.unsubscribe()
  }, [])

  const fetchProfile = async (userId) => {
    const { data } = await supabase.from('perfiles').select('nombre').eq('id', userId).single()
    if (data) setUserName(data.nombre)
  }

  const mostrarNotificacion = (tipo, mensaje) => {
    setNotificacion({ tipo, mensaje })
  }

  const handleProductAdded = () => {
    mostrarNotificacion('success', '✅ Producto guardado correctamente')
    setRefreshKey(prev => prev + 1)
    setShowModal(null)
    setProductoAEditar(null)
  }

  const handleEditProduct = (producto) => {
    setProductoAEditar(producto)
    setShowModal('producto')
  }

  const handleRegistrarSalida = (producto) => {
    setProductoParaSalida(producto)
    setShowModal('salida')
  }

  const handleSalidaRegistrada = () => {
    mostrarNotificacion('success', '✅ Salida registrada correctamente')
    setRefreshKey(prev => prev + 1)
    setShowModal(null)
    setProductoParaSalida(null)
  }

  const handleCloseModal = () => {
    setShowModal(null)
    setProductoAEditar(null)
    setProductoParaSalida(null)
  }

  if (!session) return <Login />

  return (
    <div className="app-container">
      {/* NOTIFICACIÓN */}
      <Notificacion 
        tipo={notificacion.tipo}
        mensaje={notificacion.mensaje}
        duracion={3000}
        onClose={() => setNotificacion({ tipo: '', mensaje: '' })}
      />

      {/* HEADER */}
      <header className="app-header">
        <div className="header-title">
          <h1>MAVYCO</h1>
          <p>Bienvenido, {userName || 'Cargando...'}</p>
        </div>
        
        <div className="header-actions">
          <button onClick={() => setShowModal('ventas')} className="btn btn-secondary">
            <TrendingUp size={18} /> Ventas
          </button>
          <button onClick={() => setShowModal('categoria')} className="btn btn-secondary">
            <FolderPlus size={18} /> + Categoría
          </button>
          <button onClick={() => {
            setProductoAEditar(null)
            setShowModal('producto')
          }} className="btn btn-primary">
            <PlusCircle size={18} /> Nuevo Producto
          </button>
          <button onClick={() => supabase.auth.signOut()} className="btn-logout">
            <LogOut size={20} />
          </button>
        </div>
      </header>

      <main>
        <div className="main-content">
          <div className="main-header">
            <Package size={28} />
            <h2>Listado de Existencias</h2>
          </div>

          <EstadisticasInventario onFilterChange={setFilterType} />

          <TablaProductos 
            key={refreshKey} 
            filterType={filterType}
            onEditProduct={handleEditProduct}
            onRegistrarSalida={handleRegistrarSalida}
          />
        </div>
      </main>

      {/* MODAL */}
      {showModal && (
        <div className="modal-overlay" onClick={handleCloseModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button onClick={handleCloseModal} className="btn-close">✕</button>
            
            <div className="modal-header">
              <h2>
                {showModal === 'ventas' 
                  ? 'Historial de Ventas'
                  : showModal === 'categoria' 
                  ? 'Gestionar Estructura' 
                  : showModal === 'salida' ? 'Registrar Salida'
                  : productoAEditar ? 'Editar Producto' : 'Registro de Inventario'
                }
              </h2>
              <hr />
            </div>

            {showModal === 'ventas' ? (
              <HistorialVentas />
            ) : showModal === 'categoria' ? (
              <FormularioCategorias />
            ) : showModal === 'salida' ? (
              <RegistroSalidas 
                producto={productoParaSalida}
                onSalidaRegistrada={handleSalidaRegistrada}
              />
            ) : (
              <FormularioProductos 
                onProductAdded={handleProductAdded}
                productoAEditar={productoAEditar}
              />
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default App
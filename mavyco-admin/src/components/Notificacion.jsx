import { useState, useEffect } from 'react'
import { CheckCircle, AlertCircle, XCircle, Info } from 'lucide-react'
import '../styles/components/Notificacion.css'

export function Notificacion({ 
  tipo = 'success', 
  mensaje = '', 
  duracion = 3000,
  onClose 
}) {
  const [isVisible, setIsVisible] = useState(true)

  useEffect(() => {
    if (!mensaje) return

    const timer = setTimeout(() => {
      setIsVisible(false)
      onClose?.()
    }, duracion)

    return () => clearTimeout(timer)
  }, [mensaje, duracion, onClose])

  if (!isVisible || !mensaje) return null

  const iconos = {
    success: <CheckCircle size={20} />,
    error: <XCircle size={20} />,
    warning: <AlertCircle size={20} />,
    info: <Info size={20} />
  }

  return (
    <div className={`notificacion notificacion-${tipo}`}>
      <div className="notificacion-icon">
        {iconos[tipo]}
      </div>
      <div className="notificacion-content">
        <p>{mensaje}</p>
      </div>
      <button 
        className="notificacion-close"
        onClick={() => setIsVisible(false)}
      >
        ✕
      </button>
    </div>
  )
}
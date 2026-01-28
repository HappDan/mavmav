import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import * as LucideIcons from 'lucide-react'
import { Save, Loader2 } from 'lucide-react'
import '../styles/components/FormularioCategorias.css'

export function FormularioCategorias() {
  const [loading, setLoading] = useState(false)
  const [principales, setPrincipales] = useState([])
  const [subs, setSubs] = useState([])
  const [catData, setCatData] = useState({ nivel: '1', nombre: '', parentId: '', icono: 'Package' })

  useEffect(() => {
    fetchPrincipales()
  }, [])

  async function fetchPrincipales() {
    const { data } = await supabase.from('categorias_principales').select('*').order('nombre')
    setPrincipales(data || [])
  }

  async function fetchSubs(idPrincipal) {
    const { data } = await supabase.from('subcategorias').select('*').eq('id_principal', idPrincipal).order('nombre')
    setSubs(data || [])
  }

  const handleGuardarCategoria = async (e) => {
    e.preventDefault()
    setLoading(true)
    let error = null

    if (catData.nivel === '1') {
      const { error: err } = await supabase.from('categorias_principales').insert([{ nombre: catData.nombre, icono: catData.icono }])
      error = err
    } else if (catData.nivel === '2') {
      const { error: err } = await supabase.from('subcategorias').insert([{ nombre: catData.nombre, id_principal: catData.parentId }])
      error = err
    } else {
      const { error: err } = await supabase.from('sub_subcategorias').insert([{ nombre: catData.nombre, id_subcategoria: catData.parentId }])
      error = err
    }

    setLoading(false)
    if (error) alert("Error: " + error.message)
    else {
      alert("¡Carpeta creada exitosamente!")
      setCatData({ ...catData, nombre: '' })
      fetchPrincipales()
    }
  }

  const IconPreview = ({ name }) => {
    const IconComponent = LucideIcons[name] || LucideIcons.HelpCircle
    return <IconComponent size={32} className="icon-preview" />
  }

  return (
    <section className="form-card">
      <h2>Nueva Categoría</h2>
      <form onSubmit={handleGuardarCategoria} className="category-form">
        <label>Nivel de Jerarquía:</label>
        <select value={catData.nivel} onChange={(e) => setCatData({ ...catData, nivel: e.target.value, parentId: '' })} className="input-field">
          <option value="1">Nivel 1 (Principal - ej. Hogar)</option>
          <option value="2">Nivel 2 (Sub - ej. Baños)</option>
          <option value="3">Nivel 3 (Sub-Sub - ej. Tazas)</option>
        </select>

        {catData.nivel === '1' && (
          <div className="icon-picker">
            <IconPreview name={catData.icono} />
            <div className="input-group">
              <label><small>Nombre del Icono Lucide (ej: Hammer, Home, Zap)</small></label>
              <input type="text" value={catData.icono} onChange={(e) => setCatData({ ...catData, icono: e.target.value })} className="input-field" />
            </div>
          </div>
        )}

        {catData.nivel === '2' && (
          <select onChange={(e) => setCatData({ ...catData, parentId: e.target.value })} className="input-field" required>
            <option value="">¿A qué Categoría Principal pertenece?</option>
            {principales.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        )}

        {catData.nivel === '3' && (
          <>
            <select onChange={(e) => fetchSubs(e.target.value)} className="input-field" required>
              <option value="">1. Elige la Principal...</option>
              {principales.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
            <select onChange={(e) => setCatData({ ...catData, parentId: e.target.value })} className="input-field" required>
              <option value="">2. Elige la Sub-categoría...</option>
              {subs.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}
            </select>
          </>
        )}

        <input type="text" placeholder="Nombre de la nueva carpeta" value={catData.nombre} onChange={(e) => setCatData({ ...catData, nombre: e.target.value })} className="input-field" required />
        <button type="submit" disabled={loading} className="submit-btn">
          {loading ? <Loader2 className="animate-spin" /> : <Save size={20} />}
          {loading ? " Guardando..." : " Crear Carpeta"}
        </button>
      </form>
    </section>
  )
}
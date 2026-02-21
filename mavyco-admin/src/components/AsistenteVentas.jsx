import { useState, useRef, useEffect, useMemo } from "react";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { supabase } from '../lib/supabase';
import { Send, Bot, User, Loader2 } from "lucide-react";
import "../styles/components/AsistenteVentas.css";

export function AsistenteVentas() {
  const [input, setInput] = useState('');
  const [mensajes, setMensajes] = useState([
    { role: 'assistant', content: '¡Hola! Soy tu analista de ventas experto. Pregúntame sobre tendencias, top productos o datos específicos.' }
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef(null);

  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  const genAI = useMemo(() => (apiKey ? new GoogleGenerativeAI(apiKey) : null), [apiKey]);

  // 1. EL PLANIFICADOR (Detecta intenciones complejas)
  const plannerModel = useMemo(() => {
    return genAI ? genAI.getGenerativeModel({
      model: "gemini-3-flash-preview", // Modelo estable y rápido
      systemInstruction: `
        Eres un ORQUESTADOR DE INTELIGENCIA DE NEGOCIOS.
        Tu objetivo: Traducir preguntas naturales a una configuración de consulta estructurada (JSON).
        
        TIPO DE INTENCIONES:
        1. "RANKING": Rankings (ej: "Top 5 más vendidos", "Productos con menos salida").
        2. "TREND": Tendencias temporales (ej: "Ventas de la semana pasada", "Cómo vamos este mes").
        3. "KPI": Totales de un producto o general (ej: "¿Cuántos martillos vendí ayer?", "Total dinero hoy").
        4. "SEARCH": Búsqueda de info estática (Stock actual, precios, descripción).

        SALIDA JSON (Sin markdown):
        {
          "intent": "RANKING" | "TREND" | "KPI" | "SEARCH",
          "dateRange": { 
             "start": "YYYY-MM-DD" (ISO string. Si es 'ayer', calcula fecha ayer. Si es 'hoy', fecha hoy), 
             "end": "YYYY-MM-DD" 
          },
          "limit": número (default 10 para ranking),
          "filters": { "columna": "nombre", "valor": "martillo" } (Solo si mencionan un producto específico)
        }

        REGLAS:
        - Si no hay fecha en RANKING/TREND, asume los últimos 30 días.
        - Si preguntan "Ventas de X producto", usa intent KPI y pon filters: { columna: "nombre", valor: "X" }.
      `
    }) : null;
  }, [genAI]);

  // 2. EL ANALISTA (Responde al usuario)
  const analystModel = useMemo(() => {
    return genAI ? genAI.getGenerativeModel({
      model: "gemini-3-flash-preview",
      systemInstruction: "Eres un experto analista de negocios. Recibes DATOS PROCESADOS y respondes con insights de valor. Sé breve, profesional y usa 'Q' para Quetzales. Si ves una tendencia clara, coméntala."
    }) : null;
  }, [genAI]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [mensajes]);

  // --- LOGICA DE PROCESAMIENTO CLIENT-SIDE ---

  const processRanking = (data, limit = 10) => {
    const agrupado = data.reduce((acc, curr) => {
      const nombre = curr.productos?.nombre || 'Desconocido';
      if (!acc[nombre]) acc[nombre] = { nombre, cantidad: 0, total: 0 };
      acc[nombre].cantidad += curr.cantidad || 0;
      acc[nombre].total += (curr.cantidad || 0) * (curr.productos?.precio || 0);
      return acc;
    }, {});

    return Object.values(agrupado)
      .sort((a, b) => b.cantidad - a.cantidad)
      .slice(0, limit);
  };

  const processTrend = (data) => {
    const agrupado = data.reduce((acc, curr) => {
      const fecha = curr.fecha ? curr.fecha.split('T')[0] : 'Sin fecha';
      if (!acc[fecha]) acc[fecha] = { fecha, cantidad: 0, ventas: 0 };
      acc[fecha].cantidad += curr.cantidad;
      acc[fecha].ventas += (curr.cantidad * (curr.productos?.precio || 0));
      return acc;
    }, {});

    return Object.values(agrupado).sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
  };

  const consultarIA = async () => {
    if (!input.trim() || isLoading || !genAI) return;

    const userQuery = input;
    setInput('');
    setMensajes(prev => [...prev, { role: 'user', content: userQuery }]);
    setIsLoading(true);

    try {
      // PASO 1: PLANIFICAR
      const planResult = await plannerModel.generateContent(`PREGUNTA: "${userQuery}" \nFECHA HOY: ${new Date().toISOString()}`);
      const planText = planResult.response.text().replace(/```(?:json)?|```/g, '').trim();
      const plan = JSON.parse(planText);

      console.log("Plan IA:", plan);

      let dataContext = "";

      // PASO 2: RECUPERAR DATOS
      if (['RANKING', 'TREND', 'KPI'].includes(plan.intent)) {
        // Consultar historial de ventas (tabla 'salidas')
        let query = supabase
          .from('salidas')
          .select('cantidad, fecha, motivo, productos(nombre, precio)')
          .eq('motivo', 'venta');

        // Filtros de fecha
        if (plan.dateRange?.start) query = query.gte('fecha', plan.dateRange.start);
        if (plan.dateRange?.end) query = query.lte('fecha', plan.dateRange.end);

        query = query.limit(2000); // Límite de seguridad

        let { data, error } = await query;
        if (error) throw error;

        // Filtro de producto en JS (si aplica)
        if (plan.filters?.columna === 'nombre' && plan.filters?.valor) {
          const valorBusqueda = plan.filters.valor.toLowerCase();
          data = data.filter(d => d.productos?.nombre?.toLowerCase().includes(valorBusqueda));
        }

        // PASO 3: PROCESAR
        if (plan.intent === 'RANKING') {
          const ranking = processRanking(data, plan.limit);
          dataContext = `TOP PRODUCTOS:\n${JSON.stringify(ranking, null, 2)}`;
        } else if (plan.intent === 'TREND') {
          const trend = processTrend(data);
          dataContext = `TENDENCIA:\n${JSON.stringify(trend, null, 2)}`;
        } else { // KPI
          const totalItems = data.reduce((sum, item) => sum + item.cantidad, 0);
          const totalVenta = data.reduce((sum, item) => sum + (item.cantidad * (item.productos?.precio || 0)), 0);
          dataContext = `RESUMEN KPI:\nItems Vendidos: ${totalItems}\nVenta Total Aprox: Q.${totalVenta.toFixed(2)}`;
        }

      } else {
        // SEARCH (Info estática)
        let query = supabase.from('productos').select('*');
        if (plan.filters?.columna && plan.filters?.valor) {
          // Mapeo simple de operadores para SEARCH
          query = query.ilike(plan.filters.columna, `%${plan.filters.valor}%`);
        }
        const { data, error } = await query.limit(10);
        if (error) throw error;
        dataContext = `DATOS PRODUCTO:\n${JSON.stringify(data, null, 2)}`;
      }

      // PASO 4: RESPONDER
      const chat = analystModel.startChat({
        history: mensajes.slice(1).map(m => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }]
        }))
      });

      const finalResponse = await chat.sendMessage(`
        DATOS: ${dataContext}
        PREGUNTA: "${userQuery}"
        Responde como analista experto.
      `);

      setMensajes(prev => [...prev, { role: 'assistant', content: finalResponse.response.text() }]);

    } catch (error) {
      console.error("Error:", error);
      setMensajes(prev => [...prev, { role: 'assistant', content: "Hubo un error procesando tu consulta. Intenta ser más específico." }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="ia-chat-container">
      <div className="chat-messages">
        {mensajes.map((m, i) => (
          <div key={i} className={`chat-bubble ${m.role}`}>
            <div className="chat-icon">
              {m.role === 'assistant' ? <Bot size={18} /> : <User size={18} />}
            </div>
            <div className="chat-text">
              {m.content.split('\n').map((line, idx) => (
                <p key={idx}>{line}</p>
              ))}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="chat-bubble assistant">
            <Loader2 className="animate-spin" size={18} />
            <div className="chat-text">Analizando datos...</div>
          </div>
        )}
        <div ref={scrollRef} />
      </div>

      <div className="chat-input-box">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && consultarIA()}
          placeholder="Ej: Top 5 más vendidos, Ventas de esta semana..."
        />
        <button onClick={consultarIA} disabled={isLoading}>
          <Send size={20} />
        </button>
      </div>
    </div>
  );
}
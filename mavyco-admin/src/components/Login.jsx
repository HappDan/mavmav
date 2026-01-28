import { useState } from 'react';
import { supabase } from '../lib/supabase';
import '../styles/components/Login.css';

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  // Función para Login con Google
  const handleGoogleLogin = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
      },
    });
    if (error) alert("Error con Google: " + error.message);
  };

  // Función para Login con Correo/Contraseña
  const handleLogin = async (e) => {
    e.preventDefault();
    
    if (!email || !password) {
      alert("Por favor, ingresa correo y contraseña.");
      return;
    }

    setLoading(true);
    
    const { error } = await supabase.auth.signInWithPassword({ 
      email: email.trim(),
      password: password 
    });

    if (error) {
      alert("Error: " + error.message);
    }
    
    setLoading(false);
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <h1>MAVYCO LOGIN</h1>
        
        <form onSubmit={handleLogin} className="login-form">
          <input 
            type="email" 
            placeholder="Correo electrónico" 
            value={email}
            onChange={(e) => setEmail(e.target.value)} 
            className="input-field" 
            required 
          />
          
          <input 
            type="password" 
            placeholder="Contraseña" 
            value={password}
            onChange={(e) => setPassword(e.target.value)} 
            className="input-field" 
            required 
          />
          
          <button type="submit" disabled={loading} className="submit-btn">
            {loading ? 'Cargando...' : 'Entrar al Panel'}
          </button>
        </form>

        <div className="separator">
          <hr /> <span>O</span> <hr />
        </div>

        <button 
          type="button" 
          onClick={handleGoogleLogin} 
          className="google-btn"
        >
          <img 
            src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" 
            alt="Google" 
          />
          Continuar con Google
        </button>
      </div>
    </div>
  );
};

export default Login;
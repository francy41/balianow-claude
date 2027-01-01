import React, { useState, useEffect } from 'react';
import { Moon, Sun } from 'lucide-react';
import useOcultarAlBajar from '../hooks/useOcultarAlBajar';

const DarkModeToggle: React.FC = () => {
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('bailanow-dark') === 'true';
  });

  // Apply class on mount + change
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      document.documentElement.dataset.theme = 'dark';
      localStorage.setItem('bailanow-dark', 'true');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.dataset.theme = 'light';
      localStorage.setItem('bailanow-dark', 'false');
    }
  }, [darkMode]);

  const oculto = useOcultarAlBajar();

  return (
    // En móvil va pegado a la esquina inferior izquierda, a la misma altura
    // que el botón de donar y que el FAB: los tres en el borde, ninguno
    // suelto en medio de la pantalla tapando titulares.
    <button
      onClick={() => setDarkMode(v => !v)}
      // 44px tambien en movil: estaba en 40 en el movil y 44 en el escritorio,
      // o sea al reves de lo que pide el dedo. Y con `aria-label`, porque el
      // `title` es la fuente mas debil de nombre accesible y aqui dentro solo
      // hay un icono.
      aria-label={darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      className={`bn-flotante ${oculto ? 'bn-flotante-fuera lg:!opacity-100 lg:!translate-y-0 lg:pointer-events-auto' : ''} fixed bottom-[var(--bn-flot)] left-3 lg:left-auto lg:right-4 z-[60] w-11 h-11 rounded-full shadow-lg flex items-center justify-center transition-all duration-300 border border-brand/30 hover:border-brand hover:scale-110 active:scale-95`}
      style={{
        background: darkMode
          ? 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)'
          : 'linear-gradient(135deg, #ffffff 0%, #fdf2f8 100%)',
      }}
      title={darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
    >
      {darkMode
        ? <Sun className="w-4 h-4 text-yellow-400" />
        : <Moon className="w-4 h-4 text-fuchsia-400" />
      }
    </button>
  );
};

export default DarkModeToggle;

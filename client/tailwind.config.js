/** @type {import('tailwindcss').Config} */
export default {
    content: [
        './index.html',
        './src/**/*.{js,ts,jsx,tsx}',
    ],
    darkMode: 'class',
    theme: {
        extend: {
            colors: {
                cyber: {
                    black: '#0a0a0f',
                    dark: '#12121a',
                    darker: '#1a1a2e',
                    blue: '#16213e',
                    navy: '#0f3460',
                    purple: '#7c3aed',
                    cyan: '#06b6d4',
                    pink: '#ec4899',
                    green: '#10b981',
                    red: '#ef4444',
                    yellow: '#f59e0b',
                    orange: '#f97316',
                    teal: '#14b8a6',
                    indigo: '#6366f1',
                    gray: {
                        850: '#1f2937',
                        950: '#0d1117'
                    }
                },
                neon: {
                    cyan: '#00ffff',
                    purple: '#b44dff',
                    pink: '#ff44cc',
                    green: '#44ff44',
                    blue: '#4444ff',
                    yellow: '#ffff44',
                    red: '#ff4444'
                }
            },
            fontFamily: {
                mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
                sans: ['Inter', 'system-ui', 'sans-serif'],
                cyber: ['Orbitron', 'sans-serif']
            },
            animation: {
                'pulse-glow': 'pulseGlow 2s ease-in-out infinite',
                'scan-line': 'scanLine 3s linear infinite',
                'fade-in': 'fadeIn 0.5s ease-in-out',
                'slide-up': 'slideUp 0.3s ease-out',
                'slide-down': 'slideDown 0.3s ease-out',
                'matrix-rain': 'matrixRain 20s linear infinite',
                'spin-slow': 'spin 3s linear infinite',
                'bounce-slow': 'bounce 3s infinite',
                'float': 'float 3s ease-in-out infinite',
                'glitch': 'glitch 1s linear infinite',
                'typewriter': 'typewriter 3s steps(40) forwards',
                'neon-flicker': 'neonFlicker 1.5s infinite alternate',
                'border-glow': 'borderGlow 2s ease-in-out infinite',
                'gradient-shift': 'gradientShift 5s ease infinite',
                'pulse-border': 'pulseBorder 2s cubic-bezier(0.4, 0, 0.6, 1) infinite'
            },
            keyframes: {
                pulseGlow: {
                    '0%, 100%': { boxShadow: '0 0 5px rgba(6, 182, 212, 0.5)' },
                    '50%': { boxShadow: '0 0 20px rgba(6, 182, 212, 0.8), 0 0 40px rgba(6, 182, 212, 0.4)' }
                },
                scanLine: {
                    '0%': { transform: 'translateY(-100%)' },
                    '100%': { transform: 'translateY(100%)' }
                },
                fadeIn: {
                    '0%': { opacity: '0' },
                    '100%': { opacity: '1' }
                },
                slideUp: {
                    '0%': { transform: 'translateY(10px)', opacity: '0' },
                    '100%': { transform: 'translateY(0)', opacity: '1' }
                },
                slideDown: {
                    '0%': { transform: 'translateY(-10px)', opacity: '0' },
                    '100%': { transform: 'translateY(0)', opacity: '1' }
                },
                matrixRain: {
                    '0%': { backgroundPosition: '0% 0%' },
                    '100%': { backgroundPosition: '0% 100%' }
                },
                float: {
                    '0%, 100%': { transform: 'translateY(0px)' },
                    '50%': { transform: 'translateY(-10px)' }
                },
                glitch: {
                    '0%, 100%': { transform: 'translate(0)' },
                    '20%': { transform: 'translate(-2px, 2px)' },
                    '40%': { transform: 'translate(-2px, -2px)' },
                    '60%': { transform: 'translate(2px, 2px)' },
                    '80%': { transform: 'translate(2px, -2px)' }
                },
                typewriter: {
                    '0%': { width: '0' },
                    '100%': { width: '100%' }
                },
                neonFlicker: {
                    '0%, 19%, 21%, 23%, 25%, 54%, 56%, 100%': {
                        textShadow: '0 0 4px #fff, 0 0 11px #fff, 0 0 19px #fff, 0 0 40px #0fa, 0 0 80px #0fa, 0 0 90px #0fa, 0 0 100px #0fa, 0 0 150px #0fa'
                    },
                    '20%, 24%, 55%': {
                        textShadow: 'none'
                    }
                },
                borderGlow: {
                    '0%, 100%': { borderColor: 'rgba(6, 182, 212, 0.5)' },
                    '50%': { borderColor: 'rgba(6, 182, 212, 1)' }
                },
                gradientShift: {
                    '0%, 100%': { backgroundPosition: '0% 50%' },
                    '50%': { backgroundPosition: '100% 50%' }
                },
                pulseBorder: {
                    '0%, 100%': { borderColor: 'rgba(6, 182, 212, 0.4)' },
                    '50%': { borderColor: 'rgba(6, 182, 212, 1)' }
                }
            },
            backgroundImage: {
                'cyber-grid': 'linear-gradient(rgba(6, 182, 212, 0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(6, 182, 212, 0.1) 1px, transparent 1px)',
                'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
                'gradient-conic': 'conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))',
                'noise': "url('data:image/svg+xml,%3Csvg viewBox=\"0 0 256 256\" xmlns=\"http://www.w3.org/2000/svg\"%3E%3Cfilter id=\"noiseFilter\"%3E%3CfeTurbulence type=\"fractalNoise\" baseFrequency=\"0.65\" numOctaves=\"3\" stitchTiles=\"stitch\"/%3E%3C/filter%3E%3Crect width=\"100%25\" height=\"100%25\" filter=\"url(%23noiseFilter)\" opacity=\"0.05\"/%3E%3C/svg%3E')"
            },
            backgroundSize: {
                'grid-sm': '20px 20px',
                'grid-md': '30px 30px',
                'grid-lg': '50px 50px'
            },
            boxShadow: {
                'neon-cyan': '0 0 5px #06b6d4, 0 0 20px rgba(6, 182, 212, 0.5), 0 0 40px rgba(6, 182, 212, 0.3)',
                'neon-purple': '0 0 5px #7c3aed, 0 0 20px rgba(124, 58, 237, 0.5), 0 0 40px rgba(124, 58, 237, 0.3)',
                'neon-pink': '0 0 5px #ec4899, 0 0 20px rgba(236, 72, 153, 0.5), 0 0 40px rgba(236, 72, 153, 0.3)',
                'neon-green': '0 0 5px #10b981, 0 0 20px rgba(16, 185, 129, 0.5), 0 0 40px rgba(16, 185, 129, 0.3)',
                'glass': '0 8px 32px rgba(0, 0, 0, 0.4)',
                'inner-glow': 'inset 0 0 20px rgba(6, 182, 212, 0.2)'
            },
            backdropBlur: {
                xs: '2px'
            }
        }
    },
    plugins: [
        require('tailwind-scrollbar')({ nocompatible: true }),
        function({ addUtilities }) {
            const newUtilities = {
                '.text-glow-cyan': {
                    'text-shadow': '0 0 10px rgba(6, 182, 212, 0.5), 0 0 20px rgba(6, 182, 212, 0.3)'
                },
                '.text-glow-purple': {
                    'text-shadow': '0 0 10px rgba(124, 58, 237, 0.5), 0 0 20px rgba(124, 58, 237, 0.3)'
                },
                '.glass-morphism': {
                    'background': 'rgba(26, 26, 46, 0.7)',
                    'backdrop-filter': 'blur(10px)',
                    'border': '1px solid rgba(255, 255, 255, 0.1)'
                },
                '.scan-line': {
                    'position': 'relative',
                    'overflow': 'hidden',
                    '&::after': {
                        'content': '""',
                        'position': 'absolute',
                        'top': '0',
                        'left': '0',
                        'right': '0',
                        'height': '2px',
                        'background': 'linear-gradient(90deg, transparent, rgba(6, 182, 212, 0.5), transparent)',
                        'animation': 'scanLine 3s linear infinite'
                    }
                }
            };
            addUtilities(newUtilities);
        }
    ]
};
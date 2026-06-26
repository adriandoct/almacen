'use client';

import React from 'react';
import { Cpu, Shirt, Coffee, Home, Package } from 'lucide-react';

interface ProductLogoProps {
  logoUrl?: string;
  size?: number;
}

export default function ProductLogo({ logoUrl = '', size = 20 }: ProductLogoProps) {
  // Caso 1: Preset de categoría
  if (logoUrl.startsWith('preset:')) {
    const preset = logoUrl.split(':')[1];
    
    switch (preset) {
      case 'tech':
        return (
          <div className="product-logo-wrapper logo-preset-tech">
            <Cpu size={size} />
          </div>
        );
      case 'clothing':
        return (
          <div className="product-logo-wrapper logo-preset-clothing">
            <Shirt size={size} />
          </div>
        );
      case 'food':
        return (
          <div className="product-logo-wrapper logo-preset-food">
            <Coffee size={size} />
          </div>
        );
      case 'home':
        return (
          <div className="product-logo-wrapper logo-preset-home">
            <Home size={size} />
          </div>
        );
      case 'general':
      default:
        return (
          <div className="product-logo-wrapper logo-preset-general">
            <Package size={size} />
          </div>
        );
    }
  }

  // Caso 2: URL personalizada (HTTP/HTTPS)
  if (logoUrl.startsWith('http://') || logoUrl.startsWith('https://')) {
    return (
      <div className="product-logo-wrapper">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img 
          src={logoUrl} 
          alt="Product logo" 
          onError={(e) => {
            // Fallback en caso de error de carga de imagen
            (e.target as HTMLElement).style.display = 'none';
            const parent = (e.target as HTMLElement).parentElement;
            if (parent) {
              parent.className = "product-logo-wrapper logo-preset-general";
              // Insertar icono de fallback
              parent.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-package"><path d="M16.5 9.4 7.55 4.24a1.79 1.79 0 0 0-1.8 0L2 6.74a1.79 1.79 0 0 0 0 3.1l8.15 4.7a1.79 1.79 0 0 0 1.8 0L22 9.84a1.79 1.79 0 0 0 0-3.1Z"/><path d="M3.7 12.3a1.79 1.79 0 0 0-1.7 1.8V20a1.79 1.79 0 0 0 1 1.6l6.85 4a1.79 1.79 0 0 0 1.8 0l6.85-4a1.79 1.79 0 0 0 1-1.6V14.1a1.79 1.79 0 0 0-1.7-1.8Z"/><path d="M20.3 12.3v6.1a1.79 1.79 0 0 1-1 1.6l-6.85 4a1.79 1.79 0 0 1-1.8 0l-6.85-4a1.79 1.79 0 0 1-1-1.6v-6.1"/></svg>`;
            }
          }}
        />
      </div>
    );
  }

  // Caso 3: Fallback por defecto (General Box)
  return (
    <div className="product-logo-wrapper logo-preset-general">
      <Package size={size} />
    </div>
  );
}

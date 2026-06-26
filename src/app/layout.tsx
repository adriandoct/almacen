import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Inventa | Control de Inventario & Costos para Emprendedores",
  description: "Plataforma premium para gestionar inventarios usando PEPS y CPP, y simular precios de venta maximizando utilidades.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body>
        {children}
      </body>
    </html>
  );
}

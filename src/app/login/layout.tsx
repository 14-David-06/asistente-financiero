import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Iniciar sesión",
  description: "Accede a tu espacio personal de finanzas en Finora.",
};

export default function LoginLayout({ children }: LayoutProps<"/login">) {
  return children;
}

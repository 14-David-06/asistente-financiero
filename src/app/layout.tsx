import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Finora | Finanzas más claras, vida más ligera",
    template: "%s | Finora",
  },
  description:
    "Organiza tus finanzas, entiende tus hábitos y avanza hacia tus metas desde un solo lugar.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}

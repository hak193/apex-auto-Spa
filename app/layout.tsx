import "@fontsource-variable/inter/index.css";
import "./globals.css";
export const metadata = {
  title: "Apex Auto Spa | Mobile Detailing in Greater Boston",
  description:
    "Compare mobile detailing packages, get an instant estimate and request service at your home or office in Greater Boston.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

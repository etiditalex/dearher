import "./style.css";
import "./enhance.css";
import "./responsive.css";
export const metadata = {
  manifest:"/app.webmanifest",icons:{apple:"/dh192.png"},
  title: "Dear Her | 2027 Intentional Living Planner",
  description: "Becoming Her Best Self. A year of purpose, grace and growth.",
};
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#fcf8f4",
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

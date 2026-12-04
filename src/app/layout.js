import "@fontsource-variable/fraunces";
import "@fontsource-variable/instrument-sans";
import "@/styles/tokens.css";
import "@/styles/base.css";
import "@/styles/components.css";
import Header from "@/components/Header";

export const metadata = {
  title: { default: "Sorted: a shared semester planner", template: "%s | Sorted" },
  description: "Turn scattered class messages into organised deadlines, announcements and study materials.",
};
export const viewport = { width: "device-width", initialScale: 1, themeColor: "#f6f0e4" };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <div className="page">
          <Header />
          {children}
        </div>
      </body>
    </html>
  );
}

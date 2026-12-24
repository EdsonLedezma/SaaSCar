import "~/styles/globals.css";

import { GeistSans } from "geist/font/sans";
import { type Metadata } from "next";
import { TRPCReactProvider } from "~/trpc/react";
import { PRODUCT_NAME, PRODUCT_TAGLINE } from "~/lib/brand";


export const metadata: Metadata = {
  title: `${PRODUCT_NAME} | Sistema para talleres mecánicos`,
  description: PRODUCT_TAGLINE,
  authors: [{ name: PRODUCT_NAME }],
  openGraph: {
    title: `${PRODUCT_NAME} | Sistema para talleres mecánicos`,
    description: PRODUCT_TAGLINE,
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${GeistSans.variable}`}>
      <body>
        <TRPCReactProvider>
          {children}
        </TRPCReactProvider>
      </body>
    </html>
  );
}

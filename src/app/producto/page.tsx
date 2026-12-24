import type { Metadata } from "next";

import { ProductHome } from "~/components/product/product-home";
import { PRODUCT_NAME } from "~/lib/brand";

export const metadata: Metadata = {
  title: `${PRODUCT_NAME} | Sistema para talleres mecánicos`,
  description:
    "Tablero de autos, piezas por llegar, costo y utilidad por reparación, inventario y avisos por WhatsApp. El sistema de administración para tu taller mecánico.",
  alternates: { canonical: "/producto" },
};

export default function ProductoPage() {
  return <ProductHome />;
}

import { notFound } from "next/navigation";
import Workspace from "./workspace";
export const metadata = {
  title: "GestãoCompras360 • Demonstração",
  robots: { index: false },
};
export default function DemoPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <Workspace />;
}

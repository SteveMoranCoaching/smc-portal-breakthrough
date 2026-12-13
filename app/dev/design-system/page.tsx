import { notFound } from "next/navigation"
import DesignSystemShowroom from "./DesignSystemShowroom"

export const dynamic = "force-dynamic"

export default function DesignSystemPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound()
  }

  return <DesignSystemShowroom />
}
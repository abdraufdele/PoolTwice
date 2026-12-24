import type { Metadata } from "next";
import "./style.css";
export const metadata: Metadata = {title:"PoolTwice | See where your savings really go",description:"Two savings apps can rely on the same lending pool. Check where your Stellar savings go before you add more. No money moved."};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}

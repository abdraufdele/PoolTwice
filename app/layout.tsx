import type { Metadata } from "next";
import "./style.css";
export const metadata: Metadata = {title:"PoolTwice | Stellar deposit preview",description:"See what your deposits share before you sign."};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}

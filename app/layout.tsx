import type { Metadata } from "next";
import "./style.css";
export const metadata: Metadata = {title:"PoolTwice | See your pool exposure before signing",description:"Check deposit exposure across Stellar Earn vaults before you sign. No wallet needed for the read-only preview."};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}

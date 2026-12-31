import type { Metadata } from "next";
import StoreProvider from "@/store/StoreProvider";
import "./globals.scss";
export const metadata:Metadata={title:"بانکینو | بانکداری رو با بازی یاد بگیر",description:"دنیای تمرینی بانکینو، مسیر مهارت‌های بانکی و بانکداری نمایشی با همراهی خانواده"};
export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="fa" dir="rtl"><body><StoreProvider>{children}</StoreProvider></body></html>;
}

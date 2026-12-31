import type { Metadata } from "next";
import StoreProvider from "@/store/StoreProvider";
import "./globals.scss";
export const metadata:Metadata={title:"بانکینو | دنیای کوچک پول",description:"یادگیری سواد مالی با ماجراجویی و بازی"};
export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="fa" dir="rtl"><body><StoreProvider>{children}</StoreProvider></body></html>;
}

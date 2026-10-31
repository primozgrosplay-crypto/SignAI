import './globals.css';
import AppSidebar from '../components/app-sidebar';
export const metadata={title:'SignAI',description:'AI assistant platform for custom sign shops'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="th"><body><div className="shell"><AppSidebar/><main className="main">{children}</main></div></body></html>}

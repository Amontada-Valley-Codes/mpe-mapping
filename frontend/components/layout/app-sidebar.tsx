// "use client";

// import Link from "next/link";
// import { usePathname } from "next/navigation";
// import {
//   Building2,
//   ChartNoAxesCombined,
//   FileText,
//   LayoutDashboard,
//   MapPinned,
//   Settings,
// } from "lucide-react";

// import { cn } from "@/lib/utils";

// const menuPrincipal = [
//   {
//     titulo: "Dashboard",
//     href: "/dashboard",
//     icon: LayoutDashboard,
//   },
//   {
//     titulo: "Empresas",
//     href: "/empresas",
//     icon: Building2,
//   },
// ];

// const menuFuturo = [
//   {
//     titulo: "Mapa",
//     icon: MapPinned,
//   },
//   {
//     titulo: "Análises",
//     icon: ChartNoAxesCombined,
//   },
//   {
//     titulo: "Relatórios",
//     icon: FileText,
//   },
//   {
//     titulo: "Configurações",
//     icon: Settings,
//   },
// ];

// export function AppSidebar() {
//   const pathname = usePathname();

//   return (
//     <aside className="flex h-screen w-64 shrink-0 flex-col bg-[#061b35] text-white">
//       {/* Logo */}
//       <div className="flex h-16 items-center border-b border-white/10 px-6">
//         <div>
//           <h1 className="text-xl font-bold tracking-tight">SEBRAE</h1>
//           <p className="text-xs text-white/50">Mapeamento de MPEs</p>
//         </div>
//       </div>

//       {/* Navegação */}
//       <nav className="flex-1 space-y-1 p-4">
//         {menuPrincipal.map((item) => {
//           const Icon = item.icon;
//           const ativo = pathname === item.href;

//           return (
//             <Link
//               key={item.href}
//               href={item.href}
//               className={cn(
//                 "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
//                 ativo
//                   ? "bg-blue-600 text-white"
//                   : "text-white/70 hover:bg-white/10 hover:text-white",
//               )}
//             >
//               <Icon className="size-5" />

//               {item.titulo}
//             </Link>
//           );
//         })}

//         <div className="my-4 border-t border-white/10" />

//         {menuFuturo.map((item) => {
//           const Icon = item.icon;

//           return (
//             <div
//               key={item.titulo}
//               className="flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/35"
//             >
//               <Icon className="size-5" />

//               {item.titulo}
//             </div>
//           );
//         })}
//       </nav>

//       {/* Rodapé */}
//       <div className="border-t   border-white/10 p-4">
//         <p className="text-xs text-white/40">Plataforma de apoio às MPEs</p>
//       </div>
//     </aside>
//   );
// }

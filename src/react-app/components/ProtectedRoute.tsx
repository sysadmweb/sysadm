import { Navigate, useLocation } from "react-router";
import { useAuth } from "@/react-app/contexts/AuthContext";
import { usePermissions } from "@/react-app/hooks/usePermissions";

const routePermissions: Record<string, string[]> = {
  "/dashboard": ["dashboard"],
  "/users": ["users"],
  "/users/new": ["users"],
  "/units": ["units"],
  "/functions": ["functions"],
  "/accommodations": ["accommodations"],
  "/rooms": ["rooms"],
  "/employees": ["employees", "employees_integration"],
  "/employees/list": ["employees", "employees_list"],
  "/employees/transfer": ["employees", "employees_transfer"],
  "/employees/transfers-list": ["employees", "employees_transfers_list"],
  "/employees/history": ["employees", "employees_history"],
  "/employees/notice-period": ["employees", "employees_notice_period"],
  "/inspection": ["inspection"],
  "/purchases/xml": ["purchases", "purchases_xml"],
  "/purchases/view": ["purchases", "purchases_view"],
  "/purchases/manual": ["purchases", "manual_purchases"],
  "/permissions": ["permissions"],
  "/categories": ["categories"],
  "/status": ["status"],
  "/jornada": ["jornada"],
  "/reports": ["reports"],
  "/stock/movement": ["stock"],
  "/stock/product-movement": ["stock", "product_movement"],
  "/cleaners": ["cleaners"],
  "/meals": ["meals"],
  "/formar-equipe": ["formar_equipe"],
  "/abastecimento": ["abastecimento"],
  "/devolucao": ["devolucao"],
  "/adicionais": ["adicionais"],
  "/suppliers": ["suppliers"],
  "/settings": ["settings"],
};

const superUserRoutes = ["/units", "/users", "/permissions"];

export default function RotaProtegida({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const { get, isLoading: permissionsLoading, error } = usePermissions();
  const location = useLocation();
  if (isLoading || permissionsLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-900 text-slate-300">
        Carregando permissões...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (error) return <div role="alert" className="flex min-h-screen items-center justify-center bg-slate-900 text-red-400">{error}</div>;
  if (superUserRoutes.includes(location.pathname) && !user.is_super_user) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-900 text-slate-300">Sem acesso</div>;
  }
  if (routePermissions[location.pathname]?.some((key) => !get(key).can_view)) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-900 text-slate-300">Sem acesso</div>;
  }
  return <>{children}</>;
}

import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { supabase } from "@/react-app/supabase";
import { useAuth } from "@/react-app/contexts/AuthContext";

type Perm = { can_view: boolean; can_create: boolean; can_update: boolean; can_delete: boolean };

type PermissionState = {
  userId: number | null;
  map: Record<string, Perm>;
  status: "loading" | "loaded" | "error";
  error: string | null;
};

type PermissionsContextValue = {
  get: (key: string) => Perm;
  isLoading: boolean;
  error: string | null;
};

const defaultPerm: Perm = { can_view: true, can_create: true, can_update: true, can_delete: true };
const PermissionsContext = createContext<PermissionsContextValue | null>(null);

export function PermissionsProvider({ children }: { children: ReactNode }) {
  const { user, isLoading: authLoading } = useAuth();
  const [state, setState] = useState<PermissionState>({
    userId: null,
    map: {},
    status: "loading",
    error: null,
  });

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      if (authLoading) return;
      if (!user) {
        setState({ userId: null, map: {}, status: "loaded", error: null });
        return;
      }

      setState({ userId: user.id, map: {}, status: "loading", error: null });
      try {
        const { data, error } = await supabase
          .from("permissoes_usuario")
          .select("page, can_view, can_create, can_update, can_delete")
          .eq("user_id", user.id)
          .eq("is_active", true);
        if (error) throw error;
        if (!Array.isArray(data)) throw new Error("A resposta das permissões é inválida.");

        const map: Record<string, Perm> = {};
        data.forEach((row) => {
          map[row.page] = {
            can_view: !!row.can_view,
            can_create: !!row.can_create,
            can_update: !!row.can_update,
            can_delete: !!row.can_delete,
          };
        });
        if (mounted) setState({ userId: user.id, map, status: "loaded", error: null });
      } catch (error) {
        console.error("Error loading user permissions:", error);
        if (mounted) {
          setState({
            userId: user.id,
            map: {},
            status: "error",
            error: "Não foi possível carregar suas permissões. Atualize a página para tentar novamente.",
          });
        }
      }
    };
    void load();
    return () => {
      mounted = false;
    };
  }, [user, authLoading]);

  const isLoading = authLoading || (!!user && (state.userId !== user.id || state.status === "loading"));
  const map = user && state.userId === user.id && state.status === "loaded" ? state.map : {};
  const error = user && state.userId === user.id && state.status === "error" ? state.error : null;
  const get = useMemo(() => (key: string): Perm => map[key] ?? defaultPerm, [map]);
  const value = useMemo(() => ({ get, isLoading, error }), [get, isLoading, error]);

  return <PermissionsContext.Provider value={value}>{children}</PermissionsContext.Provider>;
}

export function usePermissions() {
  const context = useContext(PermissionsContext);
  if (!context) throw new Error("usePermissions must be used within PermissionsProvider");
  return context;
}

export function usePagePermissions(key: string) {
  const { get } = usePermissions();
  return get(key);
}
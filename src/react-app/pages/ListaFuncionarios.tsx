import React, { useEffect, useState } from "react";
import { supabase } from "../supabase";
import { useAuth } from "../contexts/AuthContext";
import { getUserUnitScope } from "../unitScope";
import { getAccommodationCapacity } from "../accommodationCapacity";
import {
    Search,
    Edit,
    ChevronUp,
    ChevronDown,
    Loader2,
    UserCircle,
} from "lucide-react";

interface Employee {
    id: number;
    full_name: string;
    arrival_date: string | null;
    departure_date: string | null;
    integration_date: string | null;
    unit_id: number | null;
    accommodation_id: number | null;
    status_id: number;
    function_id: number | null;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

interface Unit {
    id: number;
    name: string;
}

interface Status {
    id: number;
    name: string;
}

interface Function {
    id: number;
    name: string;
}

interface Accommodation {
    id: number;
    name: string;
    unit_id: number;
    bed_count: number | null;
}

const normalizeIntegrationDate = (date: string | null | undefined): string =>
    date && date.slice(0, 10) !== "0001-01-01" ? date.slice(0, 10) : "";

const formatIntegrationDate = (date: string | null): string => {
    const normalizedDate = normalizeIntegrationDate(date);
    return normalizedDate
        ? new Date(normalizedDate).toLocaleDateString("pt-BR", { timeZone: "UTC" })
        : "-";
};

export default function ListaFuncionarios() {
    const { user: currentUser, isLoading: authLoading } = useAuth();
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [units, setUnits] = useState<Unit[]>([]);
    const [statuses, setStatuses] = useState<Status[]>([]);
    const [functions, setFunctions] = useState<Function[]>([]);
    const [accommodations, setAccommodations] = useState<Accommodation[]>([]);
    const [occupancy, setOccupancy] = useState<Record<number, number>>({});
    const [occupancyLoaded, setOccupancyLoaded] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [sortKey, setSortKey] = useState<keyof Employee | "unit" | "status" | "function" | "accommodation">("full_name");
    const [sortAsc, setSortAsc] = useState(true);

    const [showModal, setShowModal] = useState(false);
    const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
    const [formData, setFormData] = useState({
        full_name: "",
        status_id: 0,
        integration_date: "",
        arrival_date: "",
        accommodation_id: null as number | null,
        function_id: null as number | null,
    });

    const [toast, setToast] = useState<{ text: string; kind: "success" | "error" } | null>(null);

    const showToast = (text: string, kind: "success" | "error") => {
        setToast({ text, kind });
        setTimeout(() => setToast(null), 3000);
    };

    useEffect(() => {
        fetchUnits();
        fetchStatuses();
        fetchFunctions();
    }, []);

    useEffect(() => {
        if (!authLoading) {
            if (currentUser) {
                fetchEmployees();
                fetchAccommodations();
                fetchOccupancy();
            } else {
                setIsLoading(false);
            }
        }
    }, [currentUser, authLoading]);

    const fetchEmployees = async () => {
        setIsLoading(true);
        try {
            const unitIds = await getUserUnitScope(currentUser);
            if (unitIds !== null && unitIds.length === 0) {
                setEmployees([]);
                return;
            }

            // Get status IDs for "TRABALHANDO DISPONIVEL" and "INATIVO"
            const { data: statusData } = await supabase
                .from("status")
                .select("id, name")
                .in("name", ["TRABALHANDO DISPONIVEL", "INATIVO"]);

            if (!statusData || statusData.length === 0) {
                console.error("Statuses not found");
                setEmployees([]);
                return;
            }

            const statusIds = statusData.map(s => s.id);

            const base = supabase
                .from("funcionarios")
                .select(
                    "id, full_name, arrival_date, departure_date, integration_date, unit_id, accommodation_id, status_id, function_id, is_active, created_at, updated_at"
                )
                .eq("is_active", true)
                .in("status_id", statusIds); // Filter by statuses

            const { data, error } = unitIds === null ? await base : await base.in("unit_id", unitIds);
            if (!error && Array.isArray(data)) {
                setEmployees(data as Employee[]);
            } else {
                setEmployees([]);
            }
        } catch (error) {
            console.error("Error fetching employees:", error);
        } finally {
            setIsLoading(false);
        }
    };

    const fetchUnits = async () => {
        try {
            const unitIds = await getUserUnitScope(currentUser);
            if (unitIds !== null && unitIds.length === 0) {
                setUnits([]);
                return;
            }
            const base = supabase.from("unidades").select("id, name");
            const { data } = unitIds === null ? await base : await base.in("id", unitIds);
            if (Array.isArray(data)) setUnits(data as Unit[]);
        } catch (error) {
            console.error("Error fetching units:", error);
        }
    };

    const fetchStatuses = async () => {
        try {
            const { data } = await supabase.from("status").select("id, name").eq("is_active", true);
            if (Array.isArray(data)) setStatuses(data as Status[]);
        } catch (error) {
            console.error("Error fetching statuses:", error);
        }
    };

    const fetchFunctions = async () => {
        try {
            const { data } = await supabase.from("funcoes").select("id, name").eq("is_active", true);
            if (Array.isArray(data)) setFunctions(data as Function[]);
        } catch (error) {
            console.error("Error fetching functions:", error);
        }
    };

    const fetchAccommodations = async () => {
        try {
            const unitIds = await getUserUnitScope(currentUser);
            if (unitIds !== null && unitIds.length === 0) {
                setAccommodations([]);
                return;
            }
            const base = supabase
                .from("alojamentos")
                .select("id, name, unit_id, bed_count, is_active, created_at, updated_at")
                .eq("is_active", true);
            const { data, error } = unitIds === null ? await base : await base.in("unit_id", unitIds);
            if (!error && Array.isArray(data)) {
                setAccommodations(data as Accommodation[]);
            } else {
                setAccommodations([]);
            }
        } catch (error) {
            console.error("Error fetching accommodations:", error);
        }
    };

    const fetchOccupancy = async () => {
        setOccupancyLoaded(false);
        try {
            const unitIds = await getUserUnitScope(currentUser);
            if (unitIds !== null && unitIds.length === 0) {
                setOccupancy({});
                setOccupancyLoaded(true);
                return;
            }

            const base = supabase
                .from("funcionarios")
                .select("accommodation_id")
                .eq("is_active", true)
                .not("accommodation_id", "is", null);
            const { data, error } = unitIds === null ? await base : await base.in("unit_id", unitIds);
            if (error) throw error;

            const counts: Record<number, number> = {};
            (data || []).forEach(employee => {
                if (employee.accommodation_id) {
                    counts[employee.accommodation_id] = (counts[employee.accommodation_id] || 0) + 1;
                }
            });
            setOccupancy(counts);
            setOccupancyLoaded(true);
        } catch (error) {
            console.error("Error fetching accommodation occupancy:", error);
            showToast("Falha ao verificar a ocupação dos alojamentos.", "error");
            setOccupancyLoaded(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingEmployee) return;

        try {
            if (
                formData.accommodation_id !== null &&
                formData.accommodation_id !== editingEmployee.accommodation_id
            ) {
                const selectedAccommodation = accommodations.find(item => item.id === formData.accommodation_id);
                if (!selectedAccommodation || selectedAccommodation.unit_id !== editingEmployee.unit_id) {
                    showToast("Selecione um alojamento da unidade do funcionário.", "error");
                    return;
                }

                const capacity = await getAccommodationCapacity(formData.accommodation_id, editingEmployee.id);
                if (!capacity.hasSpace) {
                    showToast(
                        `O alojamento selecionado atingiu a capacidade máxima (${capacity.occupied}/${capacity.capacity}).`,
                        "error"
                    );
                    void fetchOccupancy();
                    return;
                }
            }

            const { error } = await supabase
                .from("funcionarios")
                .update({
                    full_name: formData.full_name.toUpperCase(),
                    status_id: formData.status_id,
                    integration_date: normalizeIntegrationDate(formData.integration_date) || null,
                    arrival_date: formData.arrival_date || null,
                    accommodation_id: formData.accommodation_id,
                    function_id: formData.function_id,
                })
                .eq("id", editingEmployee.id);
            if (error) {
                showToast("Falha ao atualizar funcionário", "error");
                return;
            }

            showToast("Funcionário atualizado", "success");
            setShowModal(false);
            setEditingEmployee(null);
            fetchEmployees();
            void fetchOccupancy();
        } catch (error) {
            console.error("Error saving employee:", error);
            showToast("Falha ao salvar funcionário", "error");
        }
    };

    const openEditModal = (employee: Employee) => {
        setEditingEmployee(employee);
        setFormData({
            full_name: employee.full_name,
            status_id: employee.status_id,
            integration_date: normalizeIntegrationDate(employee.integration_date),
            arrival_date: employee.arrival_date || "",
            accommodation_id: employee.accommodation_id,
            function_id: employee.function_id,
        });
        setShowModal(true);
    };

    const displayedEmployees = (() => {
        const term = (searchTerm || "").toUpperCase();
        const filtered = employees.filter((e) => (e.full_name || "").toUpperCase().includes(term));
        const getFunctionName = (id: number | null) => functions.find((f) => f.id === id)?.name || "";
        const getUnitName = (id: number | null | undefined) => units.find((u) => u.id === (id ?? -1))?.name || "";
        const getStatusName = (id: number | null) => statuses.find((s) => s.id === id)?.name || "";

        const compare = (a: Employee, b: Employee) => {
            let va: string | number = "";
            let vb: string | number = "";
            if (sortKey === "full_name") {
                va = a.full_name || "";
                vb = b.full_name || "";
            } else if (sortKey === "function") {
                va = getFunctionName(a.function_id);
                vb = getFunctionName(b.function_id);
            } else if (sortKey === "unit") {
                va = getUnitName(a.unit_id);
                vb = getUnitName(b.unit_id);
            } else if (sortKey === "status") {
                va = getStatusName(a.status_id);
                vb = getStatusName(b.status_id);
            } else if (sortKey === "integration_date") {
                va = normalizeIntegrationDate(a.integration_date);
                vb = normalizeIntegrationDate(b.integration_date);
            }

            if (va < vb) return sortAsc ? -1 : 1;
            if (va > vb) return sortAsc ? 1 : -1;
            return 0;
        };
        return filtered.slice().sort(compare);
    })();

    if (isLoading || authLoading) {
        return (
            <div className="flex items-center justify-center h-96">
                <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {toast && (
                <div className={`fixed top-4 right-4 px-4 py-2 rounded-lg shadow-lg ${toast.kind === "success" ? "bg-green-500/10 border border-green-500/50 text-green-400" : "bg-red-500/10 border border-red-500/50 text-red-400"}`}>
                    {toast.text}
                </div>
            )}

            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-3">
                        <h1 className="text-2xl md:text-3xl font-bold text-slate-100">Lista de Funcionários</h1>
                        <span className="px-2.5 py-0.5 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-full text-sm font-semibold" title="Ativos">
                            {displayedEmployees.filter(e => statuses.find(s => s.id === e.status_id)?.name !== "INATIVO").length}
                        </span>
                        <span className="px-2.5 py-0.5 bg-red-500/10 border border-red-500/20 text-red-400 rounded-full text-sm font-semibold" title="Inativos">
                            {displayedEmployees.filter(e => statuses.find(s => s.id === e.status_id)?.name === "INATIVO").length}
                        </span>
                    </div>
                    <p className="text-sm md:text-base text-slate-400 mt-1">Visualize e edite informações básicas</p>
                </div>
            </div>

            <div className="flex items-center gap-3 bg-slate-800/50 p-2 rounded-lg border border-slate-700 w-full md:w-fit">
                <Search className="w-5 h-5 text-slate-400" />
                <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value.toUpperCase())}
                    className="bg-transparent border-none text-slate-200 placeholder-slate-500 focus:outline-none w-full md:w-64"
                    placeholder="Buscar por nome"
                />
            </div>

            <div className="hidden 2xl:block bg-slate-900/50 backdrop-blur-xl rounded-xl border border-slate-700/50 overflow-hidden shadow-xl">
                    <table className="w-full table-fixed">
                        <colgroup>
                            <col className="w-[9%]" />
                            <col className="w-[9%]" />
                            <col className="w-[22%]" />
                            <col className="w-[13%]" />
                            <col className="w-[17%]" />
                            <col className="w-[10%]" />
                            <col className="w-[11%]" />
                            <col className="w-[9%]" />
                        </colgroup>
                        <thead className="bg-slate-800/50 border-b border-slate-700/50">
                            <tr>
                                {[
                                    { key: "arrival_date", label: "DATA CHEGADA" },
                                    { key: "integration_date", label: "INTEGRAÇÃO" },
                                    { key: "full_name", label: "NOME" },
                                    { key: "accommodation", label: "ALOJAMENTO" },
                                    { key: "function", label: "FUNÇÃO" },
                                    { key: "unit", label: "UNIDADE" },
                                    { key: "status", label: "STATUS" },
                                ].map((col) => (
                                    <th key={col.key} className="px-2 py-3 text-center text-xs font-semibold text-slate-300">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (sortKey === col.key) setSortAsc(!sortAsc);
                                                else { setSortKey(col.key as any); setSortAsc(true); }
                                            }}
                                            className="flex items-center justify-center gap-1 hover:text-slate-100 w-full whitespace-normal break-words"
                                        >
                                            <span>{col.label}</span>
                                            {sortKey === col.key ? (sortAsc ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />) : null}
                                        </button>
                                    </th>
                                ))}
                                <th className="px-2 py-3 text-center text-xs font-semibold text-slate-300">AÇÃO</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-700/50">
                            {displayedEmployees.map((employee) => {
                                const employeeStatus = statuses.find(s => s.id === employee.status_id)?.name;
                                const isInactive = employeeStatus === "INATIVO";
                                const isWorking = employeeStatus === "TRABALHANDO DISPONIVEL";
                                const rowTextClass = isInactive ? "text-red-400" : "text-slate-300";
                                const nameTextClass = isInactive ? "text-red-400" : isWorking ? "text-green-400" : "text-slate-200";
                                const iconClass = isInactive ? "text-red-400" : "text-blue-400";

                                return (
                                    <tr key={employee.id} className={`hover:bg-slate-800/30 transition-colors ${isInactive ? "bg-red-500/5" : ""}`}>
                                        <td className={`px-2 py-3 text-center align-middle font-mono text-[11px] break-words ${rowTextClass}`}>
                                            <strong>
                                            {employee.arrival_date ? new Date(employee.arrival_date).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : "-"}
                                            </strong>
                                        </td>
                                        <td className={`px-2 py-3 text-center align-middle font-mono text-[11px] break-words ${rowTextClass}`}>
                                            <strong>
                                            {formatIntegrationDate(employee.integration_date)}
                                            </strong>
                                        </td>
                                        <td className="px-2 py-3 align-middle">
                                            <div className="flex items-center gap-1 min-w-0">
                                                <UserCircle className={`w-4 h-4 shrink-0 ${iconClass}`} />
                                                <strong className={`font-medium whitespace-nowrap ${nameTextClass}`} title={employee.full_name}>{employee.full_name}</strong>
                                            </div>
                                        </td>
                                        <td className={`px-2 py-3 text-center text-sm whitespace-normal break-words align-middle ${rowTextClass}`}>
                                            <strong>{accommodations.find((a) => a.id === employee.accommodation_id)?.name || "-"}</strong>
                                        </td>
                                        <td className={`px-2 py-3 text-center text-sm whitespace-nowrap align-middle ${rowTextClass}`} title={functions.find((f) => f.id === employee.function_id)?.name || "-"}>
                                            <strong>{functions.find((f) => f.id === employee.function_id)?.name || "-"}</strong>
                                        </td>
                                        <td className={`px-2 py-3 text-center text-sm whitespace-normal break-words align-middle ${rowTextClass}`}>
                                            <strong>{units.find((u) => u.id === employee.unit_id)?.name || "-"}</strong>
                                        </td>
                                        <td className={`px-2 py-3 text-center text-sm whitespace-normal break-words align-middle ${rowTextClass}`}>
                                            <strong>{statuses.find((s) => s.id === employee.status_id)?.name || "-"}</strong>
                                        </td>
                                        <td className="px-2 py-3 text-center align-middle">
                                            <button
                                                onClick={() => openEditModal(employee)}
                                                className={`p-1 rounded-lg transition-all ${isInactive ? "text-red-400 hover:bg-red-500/10" : "text-blue-400 hover:bg-blue-500/10"}`}
                                                title="Editar"
                                            >
                                                <Edit className="w-4 h-4" />
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
            </div>

            {/* Compact row view */}
            <div className="2xl:hidden space-y-2">
                {displayedEmployees.map((employee) => {
                    const employeeStatus = statuses.find(s => s.id === employee.status_id)?.name;
                    const isInactive = employeeStatus === "INATIVO";
                    const isWorking = employeeStatus === "TRABALHANDO DISPONIVEL";
                    const iconClass = isInactive ? "text-red-400" : "text-blue-400";
                    const nameTextClass = isInactive ? "text-red-400" : isWorking ? "text-green-400" : "text-slate-100";
                    const statusTextClass = isInactive ? "text-red-400" : "text-slate-200";
                    const valueTextClass = isInactive ? "text-red-400" : "text-slate-200";
                    const labelTextClass = isInactive ? "text-red-400" : "text-slate-500";
                    const functionName = functions.find((f) => f.id === employee.function_id)?.name || "-";
                    const unitName = units.find((u) => u.id === employee.unit_id)?.name || "-";
                    const accommodationName = accommodations.find((a) => a.id === employee.accommodation_id)?.name || "-";
                    const statusName = statuses.find((s) => s.id === employee.status_id)?.name || "-";

                    return (
                        <div key={employee.id} className={`grid grid-cols-1 gap-2 rounded-xl border px-3 py-2 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_minmax(0,1.5fr)_auto] md:items-center md:gap-4 ${isInactive ? "border-red-500/40 bg-red-500/5" : "border-slate-700/50 bg-slate-900/50"}`}>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2 min-w-0">
                                    <UserCircle className={`w-4 h-4 shrink-0 ${iconClass}`} />
                                    <strong className={`min-w-0 flex-1 text-sm font-medium whitespace-nowrap overflow-hidden text-ellipsis ${nameTextClass}`} title={employee.full_name}>
                                        {employee.full_name}
                                    </strong>
                                </div>
                                <div className="mt-1 space-y-1 pl-6 text-xs">
                                    <div><span className={`${labelTextClass} uppercase`}>DATA CHEGADA: </span><strong className={valueTextClass}>{employee.arrival_date ? new Date(employee.arrival_date).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : "-"}</strong></div>
                                    <div><span className={`${labelTextClass} uppercase`}>INTEGRAÇÃO: </span><strong className={valueTextClass}>{formatIntegrationDate(employee.integration_date)}</strong></div>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs md:grid-cols-1">
                                <div className="min-w-0"><span className={`${labelTextClass} uppercase`}>UNIDADE: </span><strong className={`${valueTextClass} whitespace-normal break-words`}>{unitName}</strong></div>
                                <div className="min-w-0"><span className={`${labelTextClass} uppercase`}>ALOJAMENTO: </span><strong className={`${valueTextClass} whitespace-normal break-words`}>{accommodationName}</strong></div>
                            </div>
                            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs md:grid-cols-1">
                                <div className="min-w-0"><span className={`${labelTextClass} uppercase`}>FUNÇÃO: </span><strong className={`${valueTextClass} whitespace-nowrap overflow-hidden text-ellipsis`} title={functionName}>{functionName}</strong></div>
                                <div className="min-w-0"><span className={`${labelTextClass} uppercase`}>STATUS: </span><strong className={`${statusTextClass} whitespace-normal break-words`}>{statusName}</strong></div>
                            </div>
                            <div className="flex justify-center md:-translate-x-[35px] md:justify-start">
                                <button
                                    onClick={() => openEditModal(employee)}
                                    className={`flex items-center gap-2 rounded-lg px-1 py-1 text-xs font-medium ${isInactive ? "text-red-400 hover:bg-red-500/10" : "text-white hover:bg-blue-500/10"}`}
                                    title="Editar"
                                >
                                    <Edit className={`w-4 h-4 ${iconClass}`} />
                                    <span>EDITAR</span>
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>

            {showModal && editingEmployee && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 z-50">
                    <div className="bg-slate-900 rounded-xl border border-slate-700 p-4 sm:p-5 w-full max-w-2xl shadow-2xl overflow-y-auto max-h-[calc(100vh-2rem)]">
                        <h2 className="text-xl font-bold text-slate-100 mb-3">Editar Funcionário</h2>
                        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-3">
                            <div className="md:col-span-2">
                                <label className="block text-sm font-medium text-slate-300 mb-1">Nome Completo</label>
                                <input
                                    type="text"
                                    value={formData.full_name}
                                    onChange={(e) => setFormData({ ...formData, full_name: e.target.value.toUpperCase() })}
                                    className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1">Alojamento</label>
                                <select
                                    value={formData.accommodation_id ?? ""}
                                    onChange={(e) => setFormData({ ...formData, accommodation_id: e.target.value ? Number(e.target.value) : null })}
                                    disabled={!occupancyLoaded}
                                    className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                                >
                                    <option value="">Nenhum</option>
                                    {accommodations
                                        .filter(acc => {
                                            if (acc.unit_id !== editingEmployee.unit_id && acc.id !== formData.accommodation_id) {
                                                return false;
                                            }
                                            if (!occupancyLoaded && acc.id !== formData.accommodation_id) {
                                                return false;
                                            }
                                            const isFull = (occupancy[acc.id] || 0) >= (acc.bed_count || 0);
                                            return !isFull || acc.id === formData.accommodation_id;
                                        })
                                        .map(acc => (
                                            <option key={acc.id} value={acc.id} disabled={acc.unit_id !== editingEmployee.unit_id}>
                                                {acc.name} ({occupancy[acc.id] || 0}/{acc.bed_count || 0})
                                            </option>
                                        ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1">Função</label>
                                <select
                                    value={formData.function_id ?? ""}
                                    onChange={(e) => setFormData({ ...formData, function_id: e.target.value ? Number(e.target.value) : null })}
                                    className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                                >
                                    <option value="">Nenhuma</option>
                                    {functions.map(func => (
                                        <option key={func.id} value={func.id}>{func.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1">Status</label>
                                <select
                                    value={formData.status_id || ""}
                                    onChange={(e) => setFormData({ ...formData, status_id: e.target.value ? Number(e.target.value) : 0 })}
                                    className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                                >
                                    {statuses
                                        .filter(status => ["TRABALHANDO DISPONIVEL", "INATIVO"].includes(status.name))
                                        .map(status => (
                                            <option key={status.id} value={status.id}>{status.name}</option>
                                        ))}
                                </select>
                            </div>
                            <div>
                                <div className="mb-1 flex items-center justify-between">
                                    <label className="block text-sm font-medium text-slate-300">Data Integração</label>
                                    <button
                                        type="button"
                                        onClick={() => setFormData({ ...formData, integration_date: "" })}
                                        className="text-xs text-blue-400 hover:text-blue-300 underline"
                                    >
                                        Limpar data
                                    </button>
                                </div>
                                <input
                                    type="date"
                                    value={formData.integration_date}
                                    onChange={(e) => setFormData({ ...formData, integration_date: e.target.value })}
                                    className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1">Data de Chegada à Obra</label>
                                <input
                                    type="date"
                                    value={formData.arrival_date}
                                    onChange={(e) => setFormData({ ...formData, arrival_date: e.target.value })}
                                    className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                                />
                            </div>
                            <div className="md:col-span-2 flex gap-3 pt-1">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowModal(false);
                                        setEditingEmployee(null);
                                    }}
                                    className="flex-1 px-4 py-2 bg-slate-800 text-slate-300 rounded-lg hover:bg-slate-700 transition-all"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 px-4 py-2 bg-gradient-to-r from-blue-500 to-cyan-500 text-white rounded-lg hover:from-blue-600 hover:to-cyan-600 transition-all"
                                >
                                    Salvar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

        </div >
    );
}

import React, { useState, useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  AreaChart,
  Area,
} from "recharts";
import { cn } from "./lib/utils";
import {
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  Filter,
  ChevronDown,
  Check,
  Briefcase,
  Tag,
  Target,
  ArrowUpRight,
  Calendar,
  Clock,
} from "lucide-react";
import { Chatbot } from "./components/Chatbot";
import * as Data from "./data";

const COLORS: Record<string, string> = {
  "08": "#d84b8f", // Pink
  "09": "#00d8ff", // Cyan
  "10": "#10b981", // Green
  "11": "#f59e0b", // Yellow
  "12": "#6366f1", // Indigo
};

const PIE_COLORS = ["#8b5cf6", "#00d8ff", "#d84b8f", "#10b981", "#f59e0b"];

export default function App() {
  const [selectedCats, setSelectedCats] = useState<string[]>([]);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [timeView, setTimeView] = useState<"Catorcena" | "Mensual" | "Semanal">("Catorcena");
  const [dbData, setDbData] = useState<any>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  // Fetch data from DigitalOcean API
  const fetchRealTimeData = async () => {
    setIsSyncing(true);
    try {
      const response = await fetch("/api/dashboard");
      const result = await response.json();
      if (result.status === "success") {
        setDbData(result);
        console.log("Datos sincronizados con DigitalOcean");
      }
    } catch (error) {
      console.error("Error al sincronizar con la base de datos:", error);
    } finally {
      setIsSyncing(false);
    }
  };

  React.useEffect(() => {
    fetchRealTimeData();
  }, []);

  const availableCats = Object.keys(Data.catorcenas).sort();
  const isAccumulated = selectedCats.length === 0;
  const activeCats = isAccumulated ? availableCats : selectedCats;

  // AGGREGATION LOGIC
  const stats = useMemo(() => {
    let sol = 0, prop = 0, camp = 0;
    let presSol = 0, pressProp = 0, pressCamp = 0;
    let sinAPS = 0;
    let targetBudget = 0;

    activeCats.forEach((cat) => {
      const d = Data.D[cat];
      if (d) {
        sol += d.sol;
        prop += d.prop;
        camp += d.camp;
        presSol += d.presSol;
        pressProp += d.pressProp;
        pressCamp += d.pressCamp;
        sinAPS += d.sinAPS;
      }
      targetBudget += (Data.presupuestoTotal[cat] || 0) / 1000000;
    });

    const realInvestment = pressCamp;
    const gap = targetBudget - realInvestment;
    const compliance = targetBudget > 0 ? (realInvestment / targetBudget) * 100 : 0;
    const conversion = sol > 0 ? (camp / sol) * 100 : 0;
    const loss = presSol - pressCamp;
    const lossPct = presSol > 0 ? (loss / presSol) * 100 : 0;

    // Projection logic: valor_en_propuestas_abiertas × (tasa_conversión_prop→camp_histórica)
    // For simplicity, we'll use the current conversion rate of the selected period
    const propToCampRate = prop > 0 ? camp / prop : 0;
    const projection = (pressProp - pressCamp) * propToCampRate;

    return {
      sol, prop, camp,
      presSol, pressProp, pressCamp,
      sinAPS, targetBudget, realInvestment,
      gap, compliance, conversion,
      loss, lossPct, projection
    };
  }, [activeCats]);

  // CHART DATA PREPARATION
  const funnelData = useMemo(() => {
    return [
      { name: "Solicitudes", value: stats.sol },
      { name: "Propuestas", value: stats.prop },
      { name: "Campañas", value: stats.camp },
    ];
  }, [stats]);

  const invEtapaData = useMemo(() => {
    return [
      { name: "Presupuesto (sol)", value: stats.presSol },
      { name: "Inversión (prop)", value: stats.pressProp },
      { name: "Inversión (camp)", value: stats.pressCamp },
    ];
  }, [stats]);

  const budgetVsRealData = useMemo(() => {
    if (timeView === "Catorcena") {
      return activeCats.map(cat => ({
        name: `Cat ${cat}`,
        Objetivo: (Data.presupuestoTotal[cat] || 0) / 1000000,
        Real: (Data.D[cat]?.pressCamp || 0)
      }));
    } else if (timeView === "Mensual") {
      const months: Record<string, { Objetivo: number, Real: number }> = {};
      activeCats.forEach(cat => {
        const mes = Data.catorcenas[cat]?.mes || "Desconocido";
        if (!months[mes]) months[mes] = { Objetivo: 0, Real: 0 };
        months[mes].Objetivo += (Data.presupuestoTotal[cat] || 0) / 1000000;
        months[mes].Real += (Data.D[cat]?.pressCamp || 0);
      });
      return Object.entries(months).map(([name, vals]) => ({ name, ...vals }));
    } else {
      // Semanal
      const weeks: Record<string, { Objetivo: number, Real: number }> = {};
      activeCats.forEach(cat => {
        const catWeeks = Data.ventasSemanales[cat] || {};
        const catTarget = (Data.presupuestoTotal[cat] || 0) / 1000000 / 2; // Prorrateado 2 semanas
        Object.entries(catWeeks).forEach(([week, data]: [string, any]) => {
          if (!weeks[week]) weeks[week] = { Objetivo: 0, Real: 0 };
          weeks[week].Objetivo += catTarget;
          weeks[week].Real += (data._total || 0) / 1000000;
        });
      });
      return Object.entries(weeks).sort((a,b) => Number(a[0]) - Number(b[0])).map(([name, vals]) => ({ name: `Sem ${name}`, ...vals }));
    }
  }, [activeCats, timeView]);

  const asesoresRanking = useMemo(() => {
    const merged: Record<string, any> = {};
    activeCats.forEach(cat => {
      const catAsesores = Data.asesores[cat] || {};
      const catPres = Data.presupuestos[cat] || {};
      const catFunnel = Data.funnelPorAsesor[cat] || {};

      Object.keys({ ...catAsesores, ...catPres }).forEach(name => {
        if (!merged[name]) merged[name] = { name, Real: 0, Objetivo: 0, sol: 0, prop: 0, camp: 0, pressProp: 0 };
        merged[name].Real += (catAsesores[name] || 0) / 1000000;
        merged[name].Objetivo += (catPres[name] || 0) / 1000000;
        
        const f = catFunnel[name];
        if (f) {
          merged[name].sol += f.solicitudes;
          merged[name].prop += f.propuestas;
          merged[name].camp += f.campanas;
          merged[name].pressProp += f.inversion_prop / 1000000;
        }
      });
    });

    return Object.values(merged).map((a: any) => {
      const compliance = a.Objetivo > 0 ? (a.Real / a.Objetivo) * 100 : 0;
      const gap = a.Objetivo - a.Real;
      const rate = a.prop > 0 ? a.camp / a.prop : 0;
      const projection = (a.pressProp - a.Real) * rate;
      return { ...a, compliance, gap, projection };
    }).sort((a, b) => b.Real - a.Real);
  }, [activeCats]);

  const marcasRanking = useMemo(() => {
    const merged: Record<string, number> = {};
    activeCats.forEach(cat => {
      const catMarcas = Data.marcas[cat] || {};
      Object.entries(catMarcas).forEach(([name, val]: [string, any]) => {
        merged[name] = (merged[name] || 0) + val / 1000000;
      });
    });
    return Object.entries(merged)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 15);
  }, [activeCats]);

  const estatusSolData = useMemo(() => {
    const merged: Record<string, number> = {};
    activeCats.forEach(cat => {
      const data = Data.estatusSolicitudes[cat] || {};
      Object.entries(data).forEach(([name, val]) => {
        merged[name] = (merged[name] || 0) + (val as number);
      });
    });
    return Object.entries(merged).map(([name, value]) => ({ name, value }));
  }, [activeCats]);

  const estatusCampData = useMemo(() => {
    const merged: Record<string, number> = {};
    activeCats.forEach(cat => {
      const data = Data.estatusCampanas[cat] || {};
      Object.entries(data).forEach(([name, val]) => {
        merged[name] = (merged[name] || 0) + (val as number);
      });
    });
    return Object.entries(merged).map(([name, value]) => ({ name, value }));
  }, [activeCats]);

  const formatCurrency = (val: number) => `$${val.toFixed(1)}M`;

  return (
    <div className="min-h-screen bg-[#110b19] text-gray-100 p-4 md:p-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Header & Filters */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <img src="/logo-qeb-bco.png" alt="QEB Logo" className="h-12 object-contain" />
            <div>
              <h1 className="text-2xl font-light tracking-tight text-white">Dashboard Comercial QEB</h1>
              <p className="text-gray-400 text-sm mt-1">Inteligencia de Ventas y Seguimiento de Metas</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Sync Button */}
            <button
              onClick={fetchRealTimeData}
              disabled={isSyncing}
              className={cn(
                "flex items-center gap-2 bg-[#1a1523] border border-[#2d263b] px-4 py-2 rounded-lg text-sm font-medium text-white hover:bg-[#2d263b] transition-all",
                isSyncing && "opacity-50 cursor-not-allowed"
              )}
            >
              <Clock className={cn("w-4 h-4 text-[#00d8ff]", isSyncing && "animate-spin")} />
              <span>{isSyncing ? "Sincronizando..." : "Sincronizar DO"}</span>
            </button>

            {/* Time View Selector */}
            <div className="flex bg-[#1a1523] p-1 rounded-lg border border-[#2d263b]">
              {(["Catorcena", "Mensual", "Semanal"] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setTimeView(v)}
                  className={cn(
                    "px-3 py-1.5 text-xs font-medium rounded-md transition-all",
                    timeView === v ? "bg-[#8b5cf6] text-white shadow-lg" : "text-gray-400 hover:text-white"
                  )}
                >
                  {v}
                </button>
              ))}
            </div>

            {/* Catorcena Filter */}
            <div className="relative">
              <button
                onClick={() => setIsFilterOpen(!isFilterOpen)}
                className="flex items-center gap-2 bg-[#1a1523] border border-[#2d263b] px-4 py-2 rounded-lg text-sm font-medium text-white hover:bg-[#2d263b] transition-colors"
              >
                <Filter className="w-4 h-4 text-gray-400" />
                <span>Catorcenas: <span className="text-[#00d8ff]">{isAccumulated ? "Acumulado" : `${selectedCats.length} seleccionadas`}</span></span>
                <ChevronDown className={cn("w-4 h-4 text-gray-400 transition-transform", isFilterOpen && "rotate-180")} />
              </button>
              {isFilterOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setIsFilterOpen(false)} />
                  <div className="absolute right-0 mt-2 w-56 bg-[#1a1523] border border-[#2d263b] rounded-lg shadow-xl z-20 py-2 overflow-hidden">
                    <button
                      className="w-full text-left px-4 py-2 text-sm text-white hover:bg-[#2d263b] flex items-center justify-between"
                      onClick={() => { setSelectedCats([]); setIsFilterOpen(false); }}
                    >
                      <span>Acumulado (Todas)</span>
                      {isAccumulated && <Check className="w-4 h-4 text-[#10b981]" />}
                    </button>
                    <div className="h-px bg-[#2d263b] my-1" />
                    <div className="max-h-64 overflow-y-auto">
                      {availableCats.map(cat => (
                        <button
                          key={cat}
                          className="w-full text-left px-4 py-2 text-sm text-gray-300 hover:bg-[#2d263b] flex items-center justify-between"
                          onClick={() => {
                            if (selectedCats.includes(cat)) setSelectedCats(selectedCats.filter(c => c !== cat));
                            else setSelectedCats([...selectedCats, cat]);
                          }}
                        >
                          <span>Catorcena {cat}</span>
                          {selectedCats.includes(cat) && <Check className="w-4 h-4 text-[#00d8ff]" />}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Section B: KPIs Principales */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            title="Presupuesto Objetivo"
            value={`$${stats.targetBudget.toFixed(1)}M`}
            icon={<Target className="w-5 h-5 text-[#d84b8f]" />}
            description="Meta de venta total establecida"
          />
          <KpiCard
            title="Venta Real"
            value={`$${stats.realInvestment.toFixed(1)}M`}
            valueColor="text-[#00d8ff]"
            icon={<DollarSign className="w-5 h-5 text-[#00d8ff]" />}
            description="Inversión activada en campañas"
          />
          <KpiCard
            title="% Cumplimiento"
            value={`${stats.compliance.toFixed(1)}%`}
            valueColor={stats.compliance >= 100 ? "text-[#10b981]" : "text-[#f59e0b]"}
            icon={<ArrowUpRight className="w-5 h-5 text-[#10b981]" />}
            description="Progreso respecto al objetivo"
            progress={stats.compliance}
          />
          <KpiCard
            title="Gap Restante"
            value={`$${stats.gap.toFixed(1)}M`}
            valueColor="text-[#f59e0b]"
            icon={<TrendingDown className="w-5 h-5 text-[#f59e0b]" />}
            description="Monto faltante para la meta"
          />
        </div>

        {/* Section C: KPIs Funnel */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard title="Solicitudes" value={stats.sol} subtitle="Cantidad total" />
          <KpiCard title="Propuestas" value={stats.prop} subtitle="Cantidad total" />
          <KpiCard title="Campañas" value={stats.camp} subtitle="Cantidad total" />
          <KpiCard
            title="Conversión Total"
            value={`${stats.conversion.toFixed(1)}%`}
            subtitle="Sol → Camp"
            icon={<CheckCircle2 className="w-5 h-5 text-[#10b981]" />}
          />
        </div>

        {/* Section D: KPIs Secundarios */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <KpiCard
            title="Diferencia Inversión"
            value={`${stats.lossPct.toFixed(1)}%`}
            subtitle={`$${stats.loss.toFixed(1)}M perdidos`}
            description="Diferencia entre presupuesto solicitado y activado"
          />
          <KpiCard
            title="Campañas sin APS"
            value={stats.sinAPS}
            valueColor="text-[#f59e0b]"
            icon={<AlertTriangle className="w-5 h-5 text-[#f59e0b]" />}
          />
          <KpiCard
            title="Proyección Estimada"
            value={`$${stats.projection.toFixed(1)}M`}
            valueColor="text-[#8b5cf6]"
            description="Venta potencial basada en funnel abierto"
          />
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* E: Funnel */}
          <ChartCard title="Funnel de Conversión (Volumen)">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={funnelData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2d263b" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#9ca3af", fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#9ca3af", fontSize: 12 }} />
                <Tooltip contentStyle={{ backgroundColor: "#1a1523", border: "1px solid #2d263b" }} />
                <Bar dataKey="value" fill="#8b5cf6" radius={[4, 4, 0, 0]} barSize={60} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* G: Inversión por etapa */}
          <ChartCard title="Inversión por Etapa (Millones)">
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={invEtapaData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2d263b" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#9ca3af", fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#9ca3af", fontSize: 12 }} tickFormatter={(v) => `$${v}M`} />
                <Tooltip contentStyle={{ backgroundColor: "#1a1523", border: "1px solid #2d263b" }} formatter={(v: any) => [`$${v.toFixed(1)}M`, "Monto"]} />
                <Area type="monotone" dataKey="value" stroke="#00d8ff" fill="url(#colorInv)" fillOpacity={0.3} />
                <defs>
                  <linearGradient id="colorInv" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00d8ff" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#00d8ff" stopOpacity={0}/>
                  </linearGradient>
                </defs>
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* F: Presupuesto vs Real */}
          <ChartCard title={`Objetivo vs Real (${timeView})`}>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={budgetVsRealData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2d263b" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#9ca3af", fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#9ca3af", fontSize: 12 }} tickFormatter={(v) => `$${v}M`} />
                <Tooltip contentStyle={{ backgroundColor: "#1a1523", border: "1px solid #2d263b" }} />
                <Legend />
                <Bar dataKey="Objetivo" fill="#2d263b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Real" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* H: Ventas Semanales Trend */}
          <ChartCard title="Tendencia de Ventas Semanales">
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={budgetVsRealData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#2d263b" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#9ca3af", fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#9ca3af", fontSize: 12 }} tickFormatter={(v) => `$${v}M`} />
                <Tooltip contentStyle={{ backgroundColor: "#1a1523", border: "1px solid #2d263b" }} />
                <Legend />
                <Line type="monotone" dataKey="Real" stroke="#8b5cf6" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                <Line type="step" dataKey="Objetivo" stroke="#d84b8f" strokeDasharray="5 5" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        {/* I: Asesores Ranking */}
        <ChartCard title="Ranking de Asesores (Venta Real vs Objetivo)">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#2d263b] text-gray-400">
                  <th className="py-3 px-4 font-medium">Asesor</th>
                  <th className="py-3 px-4 font-medium">Venta Real</th>
                  <th className="py-3 px-4 font-medium">Objetivo</th>
                  <th className="py-3 px-4 font-medium">% Cumpl.</th>
                  <th className="py-3 px-4 font-medium">Gap</th>
                  <th className="py-3 px-4 font-medium">Proyección</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2d263b]">
                {asesoresRanking.map((a) => (
                  <tr key={a.name} className="hover:bg-[#2d263b]/30 transition-colors">
                    <td className="py-3 px-4 text-white font-medium">{a.name}</td>
                    <td className="py-3 px-4 text-[#00d8ff]">${a.Real.toFixed(2)}M</td>
                    <td className="py-3 px-4 text-gray-400">${a.Objetivo.toFixed(2)}M</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-[#2d263b] rounded-full overflow-hidden w-16">
                          <div 
                            className={cn("h-full", a.compliance >= 100 ? "bg-[#10b981]" : "bg-[#f59e0b]")} 
                            style={{ width: `${Math.min(a.compliance, 100)}%` }} 
                          />
                        </div>
                        <span className={a.compliance >= 100 ? "text-[#10b981]" : "text-[#f59e0b]"}>
                          {a.compliance.toFixed(0)}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-gray-400">${a.gap.toFixed(2)}M</td>
                    <td className="py-3 px-4 text-[#8b5cf6]">${a.projection.toFixed(2)}M</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>

        {/* J & K: Marcas & Estatus */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <ChartCard title="Top 15 Marcas por Inversión">
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={marcasRanking} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#2d263b" />
                  <XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: "#9ca3af", fontSize: 10 }} tickFormatter={(v) => `$${v}M`} />
                  <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#9ca3af", fontSize: 10 }} width={100} />
                  <Tooltip contentStyle={{ backgroundColor: "#1a1523", border: "1px solid #2d263b" }} formatter={(v: any) => [`$${v.toFixed(2)}M`, "Inversión"]} />
                  <Bar dataKey="value" fill="#10b981" radius={[0, 4, 4, 0]} barSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>
          
          <div className="space-y-6">
            <ChartCard title="Estatus Solicitudes">
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={estatusSolData} innerRadius={50} outerRadius={70} paddingAngle={5} dataKey="value">
                    {estatusSolData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>
            <ChartCard title="Estatus Campañas">
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={estatusCampData} innerRadius={50} outerRadius={70} paddingAngle={5} dataKey="value">
                    {estatusCampData.map((_, i) => <Cell key={i} fill={PIE_COLORS[(i+2) % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>
        </div>

      </div>

      <Chatbot
        dashboardData={{
          stats,
          asesoresRanking,
          marcasRanking,
          estatusSolData,
          estatusCampData,
          activeCats,
          digitalOceanSync: dbData
        }}
      />
    </div>
  );
}

function KpiCard({ title, value, subtitle, description, valueColor = "text-white", icon, progress }: any) {
  return (
    <div className="bg-[#1a1523] rounded-xl p-5 border border-[#2d263b] shadow-sm flex flex-col relative overflow-hidden">
      <div className="flex justify-between items-start mb-3">
        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{title}</h3>
        {icon && <div className="p-2 bg-[#2d263b]/50 rounded-lg">{icon}</div>}
      </div>
      <div className="flex flex-col gap-1">
        <span className={cn("text-2xl font-bold tracking-tight", valueColor)}>{value}</span>
        {subtitle && <span className="text-xs text-gray-500 font-medium">{subtitle}</span>}
      </div>
      {progress !== undefined && (
        <div className="mt-4 h-1 bg-[#2d263b] rounded-full overflow-hidden">
          <div 
            className={cn("h-full transition-all duration-1000", progress >= 100 ? "bg-[#10b981]" : "bg-[#8b5cf6]")} 
            style={{ width: `${Math.min(progress, 100)}%` }} 
          />
        </div>
      )}
      {description && <p className="text-[10px] text-gray-500 mt-3 italic leading-tight">{description}</p>}
    </div>
  );
}

function ChartCard({ title, children }: any) {
  return (
    <div className="bg-[#1a1523] rounded-xl p-6 border border-[#2d263b] shadow-sm">
      <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-6 flex items-center gap-2">
        <div className="w-1 h-3 bg-[#8b5cf6] rounded-full" />
        {title}
      </h3>
      {children}
    </div>
  );
}

import { useEffect, useState } from "react";
import Sidebar from "../components/Sidebar";
import {
  CalendarDays, Search, Bell, ChevronDown,
  CheckCircle2, XCircle, Clock, AlertCircle,
  CalendarCheck, CalendarX, Loader2, Filter, Menu, X, Pencil,
} from "lucide-react";
import { apiFetch } from "../api";
import useLiveRefresh from "../useLiveRefresh";
import EditLeaveModal from "../components/EditLeaveModal";

/* Design tokens - BuildMaster reference palette
   Gold: #F4B400  Blue: #2563EB  Emerald: #22C55E
   Amber: #F59E0B  Red: #EF4444  Dark navy: #0F172A
*/

const FONT_LINK_ID = "ebay-dash-fonts";
function ensureFonts() {
  if (typeof document === "undefined") return;
  if (document.getElementById(FONT_LINK_ID)) return;
  const link = document.createElement("link");
  link.id = FONT_LINK_ID;
  link.rel = "stylesheet";
  link.href =
    "https://fonts.googleapis.com/css2?family=Sora:wght@500;600;700;800&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@500;600;700&display=swap";
  document.head.appendChild(link);
}

// ── Visual helpers ────────────────────────────────────────────────────────────
function Avatar({ name = "?" }) {
  const initials = name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const COLORS = [
    "from-blue-500 to-indigo-500", "from-sky-500 to-blue-500",
    "from-emerald-500 to-teal-500",  "from-amber-500 to-orange-500",
    "from-red-500 to-rose-500",     "from-yellow-500 to-amber-500",
  ];
  const color = COLORS[initials.charCodeAt(0) % COLORS.length];
  return (
    <div className={`w-8 h-8 rounded-full bg-gradient-to-br ${color} flex items-center justify-center text-white text-[11px] font-bold flex-shrink-0`}>
      {initials}
    </div>
  );
}

function StatusBadge({ status }) {
  const map = {
    Approved: { cls: "bg-emerald-50 text-emerald-700 border-emerald-100", icon: CheckCircle2 },
    Rejected: { cls: "bg-red-50 text-red-600 border-red-100",         icon: XCircle },
    Pending:  { cls: "bg-amber-50 text-amber-700 border-amber-100",       icon: Clock },
  };
  const { cls, icon: Icon } = map[status] || map.Pending;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${cls}`}>
      <Icon size={11} />{status}
    </span>
  );
}

function StatCard({ label, value, icon: Icon, glow, iconBg, iconColor, bar }) {
  return (
    <div
      className="relative bg-white rounded-2xl p-5 flex flex-col gap-3 overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
      style={{ boxShadow: `0 4px 24px 0 ${glow}, 0 1px 4px 0 rgba(0,0,0,0.05)` }}
    >
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${iconBg}`}>
        <Icon size={16} className={iconColor} />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900 tracking-tight tabular-nums" style={{ fontFamily: "'JetBrains Mono', monospace" }}>{value}</p>
        <p className="text-xs text-gray-400 font-medium mt-0.5 uppercase tracking-wider">{label}</p>
      </div>
      <div className={`absolute bottom-0 left-0 right-0 h-0.5 ${bar}`} />
    </div>
  );
}

// ── Main export — ALL logic UNTOUCHED ─────────────────────────────────────────
export default function AdminLeaves() {
  const [leaves, setLeaves] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(false); // UI-only drawer state

  useEffect(() => {
    ensureFonts();
  }, []);

  const fetchLeaves = async () => {
    try {
      const response = await apiFetch("/api/leaves");
      const data = await response.json();
      if (data.success) setLeaves(data.leaves);
    } catch (error) {
      console.log(error);
    }
  };

  useEffect(() => { fetchLeaves(); }, []);
  useLiveRefresh(["leaves"], fetchLeaves);

  const approveLeave = async (id) => {
    try {
      await apiFetch(`/api/leaves/approve/${id}`, { method: "PUT" });
      fetchLeaves();
    } catch (error) { console.log(error); }
  };

  const rejectLeave = async (id) => {
    try {
      await apiFetch(`/api/leaves/reject/${id}`, { method: "PUT" });
      fetchLeaves();
    } catch (error) { console.log(error); }
  };

  // ── UI-only state ──────────────────────────────────────────────────────────
  const [search, setSearch]     = useState("");
  const [filter, setFilter]     = useState("All");
  const [actioning, setActioning] = useState(null);
  const [editingLeave, setEditingLeave] = useState(null);

  const pending  = leaves.filter((l) => l.status === "Pending").length;
  const approved = leaves.filter((l) => l.status === "Approved").length;
  const rejected = leaves.filter((l) => l.status === "Rejected").length;
  const totalDays = leaves
    .filter((l) => l.status === "Approved")
    .reduce((s, l) => s + Number(l.leaveDays || 0), 0);

  const filtered = leaves.filter((l) => {
    const matchSearch = !search || (l.employeeName || "").toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === "All" || l.status === filter;
    return matchSearch && matchFilter;
  });

  const handleApprove = async (id) => { setActioning(id + "_approve"); await approveLeave(id); setActioning(null); };
  const handleReject  = async (id) => { setActioning(id + "_reject");  await rejectLeave(id);  setActioning(null); };

  return (
    <div
      className="min-h-screen w-full relative"
      style={{ background: "#F8FAFC", fontFamily: "Inter, ui-sans-serif, system-ui" }}
    >
      {editingLeave && (
        <EditLeaveModal
          leave={editingLeave}
          onClose={() => setEditingLeave(null)}
          onSaved={() => { setEditingLeave(null); fetchLeaves(); }}
        />
      )}

      {/* Sidebar drawer (hamburger-triggered, not sticky) */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="absolute left-0 top-0 h-full w-72 shadow-2xl anim-slide-in">
            <button
              onClick={() => setSidebarOpen(false)}
              className="absolute top-4 right-3 z-10 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X size={17} />
            </button>
            <Sidebar />
          </div>
        </div>
      )}

      <div className="flex flex-col min-h-screen">

        {/* ── Top bar ── */}
        <header className="sticky top-0 z-20 flex items-center gap-4 px-5 md:px-8 py-4 bg-white/70 backdrop-blur-md border-b border-gray-100">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden w-10 h-10 rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-900/[0.05] transition border border-slate-900/[0.08] shrink-0"
          >
            <Menu size={18} />
          </button>

          <div className="flex items-center gap-2 bg-gray-100 rounded-xl px-3 py-2 flex-1 max-w-xs">
            <Search size={14} className="text-gray-400" />
            <input
              className="bg-transparent text-sm text-gray-500 placeholder:text-gray-400 outline-none w-full"
              placeholder="Search employee…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="ml-auto flex items-center gap-3">
            <button className="relative p-2 rounded-xl hover:bg-gray-100 transition-colors">
              <Bell size={18} className="text-gray-500" />
              {pending > 0 && (
                <span
                  className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center"
                  style={{ background: "#F4B400", color: "#0F172A" }}
                >
                  {pending}
                </span>
              )}
            </button>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl hover:bg-gray-100 transition-colors cursor-pointer select-none">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] font-bold"
                style={{ background: "linear-gradient(135deg, #2563EB, #1D4ED8)" }}
              >
                AD
              </div>
              <span className="text-sm text-gray-700 font-medium">Admin</span>
              <ChevronDown size={13} className="text-gray-400" />
            </div>
          </div>
        </header>

        <main className="flex-1 px-5 md:px-8 py-8 space-y-6">

          {/* Page title */}
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>Leave Management</h1>
              <p className="text-gray-400 text-sm mt-1">{leaves.length} total requests</p>
            </div>
            <div className="flex items-center gap-2 text-xs text-gray-400 bg-white border border-gray-100 px-3 py-2 rounded-xl"
              style={{ boxShadow: "0 1px 4px 0 rgba(0,0,0,0.05)" }}>
              <CalendarDays size={13} />
              {new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
            </div>
          </div>

          {/* ── Summary stat cards ── */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Total Requests" value={leaves.length}  icon={CalendarDays}  glow="rgba(37,99,235,0.15)"  iconBg="bg-blue-100"  iconColor="text-blue-600"  bar="bg-gradient-to-r from-blue-400 to-indigo-400" />
            <StatCard label="Pending"        value={pending}         icon={AlertCircle}   glow="rgba(245,158,11,0.15)"  iconBg="bg-amber-100"   iconColor="text-amber-600"   bar="bg-gradient-to-r from-amber-400 to-orange-400" />
            <StatCard label="Approved"       value={approved}        icon={CalendarCheck} glow="rgba(34,197,94,0.15)"  iconBg="bg-emerald-100" iconColor="text-emerald-600" bar="bg-gradient-to-r from-emerald-400 to-teal-400" />
            <StatCard label="Days Approved"  value={`${totalDays}d`} icon={CalendarX}     glow="rgba(244,180,0,0.18)"   iconBg="bg-amber-100"    iconColor="text-amber-700"    bar="bg-gradient-to-r from-[#F4B400] to-[#F59E0B]" />
          </div>

          {/* ── Table card ── */}
          <div
            className="bg-white rounded-2xl overflow-hidden"
            style={{ boxShadow: "0 2px 20px 0 rgba(0,0,0,0.06), 0 1px 4px 0 rgba(0,0,0,0.04)" }}
          >
            {/* Table toolbar */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 gap-4 flex-wrap">
              <div>
                <h2 className="text-sm font-semibold text-gray-900" style={{ fontFamily: "Sora, sans-serif" }}>Leave Requests</h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  Showing <span className="font-semibold text-gray-600">{filtered.length}</span> of{" "}
                  <span className="font-semibold text-gray-600">{leaves.length}</span>
                </p>
              </div>
              {/* Filter tabs */}
              <div className="flex items-center gap-1 bg-gray-100 rounded-xl p-1">
                {["All", "Pending", "Approved", "Rejected"].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setFilter(tab)}
                    className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition-all ${
                      filter === tab
                        ? "bg-white text-gray-900 shadow-sm"
                        : "text-gray-400 hover:text-gray-600"
                    }`}
                  >
                    {tab}
                    {tab === "Pending" && pending > 0 && (
                      <span className="ml-1.5 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "#F59E0B" }}>
                        {pending}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-gray-50/80">
                    {["Employee", "From", "To", "Type", "Days", "Reason", "Status", "Action"].map((h) => (
                      <th key={h} className="text-left py-3 px-5 text-[11px] font-semibold text-gray-400 uppercase tracking-widest whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100/80">
                  {filtered.map((leave) => {
                    const appKey = leave._id + "_approve";
                    const rejKey = leave._id + "_reject";
                    return (
                      <tr key={leave._id} className="hover:bg-[#F4B400]/[0.05] transition-colors duration-150">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={leave.employeeName} />
                            <span className="text-sm font-medium text-gray-700 whitespace-nowrap">{leave.employeeName}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-5 text-sm text-gray-500 whitespace-nowrap">{leave.fromDate}</td>
                        <td className="py-3.5 px-5 text-sm text-gray-500 whitespace-nowrap">{leave.toDate}</td>
                        <td className="py-3.5 px-5">
                          <span className="text-xs font-medium bg-gray-100 text-gray-600 px-2.5 py-1 rounded-lg whitespace-nowrap">
                            {leave.leaveType}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 whitespace-nowrap">
                          <span className="text-sm font-bold text-gray-800" style={{ fontFamily: "'JetBrains Mono', monospace" }}>{leave.leaveDays}</span>
                          <span className="text-xs text-gray-400 ml-1">{Number(leave.leaveDays) === 1 ? "day" : "days"}</span>
                        </td>
                        <td className="py-3.5 px-5 min-w-[200px] max-w-[280px]">
                          <p className="text-sm text-gray-500 line-clamp-2 break-words" title={leave.reason}>{leave.reason}</p>
                        </td>
                        <td className="py-3.5 px-5 whitespace-nowrap">
                          <StatusBadge status={leave.status} />
                        </td>
                        <td className="py-3.5 px-5 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                          <button
                            onClick={() => setEditingLeave(leave)}
                            disabled={!!actioning}
                            title="Edit leave"
                            className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 bg-white border border-gray-200 hover:bg-gray-50 active:scale-95 disabled:opacity-50 px-3 py-1.5 rounded-lg transition-all"
                          >
                            <Pencil size={11} /> Edit
                          </button>
                          {leave.status === "Pending" ? (
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => handleApprove(leave._id)}
                                disabled={!!actioning}
                                className="flex items-center gap-1.5 text-xs font-semibold text-white bg-emerald-500 hover:bg-emerald-400 active:scale-95 disabled:opacity-50 px-3 py-1.5 rounded-lg transition-all"
                                style={{ boxShadow: "0 2px 8px 0 rgba(34,197,94,0.30)" }}
                              >
                                {actioning === appKey
                                  ? <Loader2 size={11} className="animate-spin" />
                                  : <CheckCircle2 size={11} />}
                                Approve
                              </button>
                              <button
                                onClick={() => handleReject(leave._id)}
                                disabled={!!actioning}
                                className="flex items-center gap-1.5 text-xs font-semibold text-white bg-red-500 hover:bg-red-400 active:scale-95 disabled:opacity-50 px-3 py-1.5 rounded-lg transition-all"
                                style={{ boxShadow: "0 2px 8px 0 rgba(239,68,68,0.25)" }}
                              >
                                {actioning === rejKey
                                  ? <Loader2 size={11} className="animate-spin" />
                                  : <XCircle size={11} />}
                                Reject
                              </button>
                            </div>
                          ) : leave.status === "Approved" ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-100 px-3 py-1.5 rounded-lg">
                              <CheckCircle2 size={11} /> Approved
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 bg-red-50 border border-red-100 px-3 py-1.5 rounded-lg">
                              <XCircle size={11} /> Rejected
                            </span>
                          )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-16 text-center">
                        <div className="flex flex-col items-center gap-2 text-gray-400">
                          <CalendarDays size={28} className="text-gray-300" />
                          <p className="text-sm">{search || filter !== "All" ? "No matching requests" : "Loading leaves…"}</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-gray-50/60 flex-wrap gap-2">
              <p className="text-xs text-gray-400">
                Approved days total: <span className="font-semibold text-gray-700" style={{ fontFamily: "'JetBrains Mono', monospace" }}>{totalDays} days</span>
              </p>
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1 text-amber-600"><span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />Pending review</span>
                <span className="flex items-center gap-1 text-emerald-600"><span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />Approved</span>
                <span className="flex items-center gap-1 text-red-500"><span className="w-2 h-2 rounded-full bg-red-400 inline-block" />Rejected</span>
              </div>
            </div>
          </div>
        </main>
      </div>

      <style>{`
        @keyframes slideIn { from { transform: translateX(-100%); } to { transform: translateX(0); } }
        .anim-slide-in { animation: slideIn 0.28s cubic-bezier(0.22,1,0.36,1); }
        @media (prefers-reduced-motion: reduce) { .anim-slide-in { animation: none !important; } }
      `}</style>
    </div>
  );
}

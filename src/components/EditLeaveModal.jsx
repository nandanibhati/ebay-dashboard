import { useState } from "react";
import { X, Loader2 } from "lucide-react";
import { apiFetch } from "../api";

// Same rule as backend/utils/leaveDays.js: every day from → to, both
// included, except Saturdays (the weekly day off), halved for Half Day.
// Only used to preview the count; the server saves its own.
function previewLeaveDays(fromDate, toDate, leaveType) {
  const from = Date.parse(`${fromDate}T00:00:00Z`);
  const to = Date.parse(`${toDate}T00:00:00Z`);
  if (Number.isNaN(from) || Number.isNaN(to) || to < from) return null;
  let days = 0;
  for (let t = from; t <= to; t += 86400000) {
    if (new Date(t).getUTCDay() !== 6) days++;
  }
  return leaveType === "Half Day" ? days * 0.5 : days;
}

export default function EditLeaveModal({ leave, onClose, onSaved }) {
  const [form, setForm] = useState({
    fromDate: leave.fromDate,
    toDate: leave.toDate,
    leaveType: leave.leaveType || "Full Day",
    reason: leave.reason || "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const days = previewLeaveDays(form.fromDate, form.toDate, form.leaveType);
  const change = days !== null ? days - Number(leave.leaveDays || 0) : 0;

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await apiFetch(`/api/leaves/${leave._id}`, { method: "PUT", body: form });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.message || "Couldn't save the leave. Please try again.");
        return;
      }
      onSaved();
    } catch {
      setError("Couldn't reach the server. Check your internet and try again.");
    } finally {
      setSaving(false);
    }
  };

  const inputCls = "w-full px-3 py-2.5 text-sm bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-[#F4B400] focus:bg-white transition-all text-gray-800";
  const labelCls = "text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-1 block";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <form
        onSubmit={save}
        className="relative bg-white rounded-2xl w-full max-w-md p-6 flex flex-col gap-4 max-h-[90vh] overflow-y-auto"
        style={{ boxShadow: "0 20px 50px -12px rgba(15,23,42,0.35)" }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-gray-900" style={{ fontFamily: "Sora, sans-serif" }}>Edit leave</h3>
            <p className="text-xs text-gray-400 mt-0.5">{leave.employeeName} · {leave.status}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100" aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls} htmlFor="edit-from">From</label>
            <input id="edit-from" type="date" required className={inputCls} value={form.fromDate}
              onChange={(e) => setForm({ ...form, fromDate: e.target.value })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="edit-to">To</label>
            <input id="edit-to" type="date" required min={form.fromDate || undefined} className={inputCls} value={form.toDate}
              onChange={(e) => setForm({ ...form, toDate: e.target.value })} />
          </div>
        </div>

        <div>
          <label className={labelCls} htmlFor="edit-type">Type</label>
          <select id="edit-type" className={inputCls} value={form.leaveType}
            onChange={(e) => setForm({ ...form, leaveType: e.target.value })}>
            <option value="Full Day">Full Day</option>
            <option value="Half Day">Half Day</option>
          </select>
        </div>

        <div>
          <label className={labelCls} htmlFor="edit-reason">Reason</label>
          <textarea id="edit-reason" required rows={4} className={inputCls} value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })} />
        </div>

        <div className="text-sm bg-amber-50 border border-amber-100 rounded-xl px-3 py-2.5 text-gray-700">
          {days === null ? (
            "Choose a To date on or after the From date."
          ) : days === 0 ? (
            "These dates are only Saturdays, which are already a day off."
          ) : (
            <>
              <b>{days} {days === 1 ? "day" : "days"}</b> of leave (Saturdays not counted).
              {leave.status === "Approved" && change !== 0 && (
                <span className="block text-xs text-gray-500 mt-1">
                  This leave is approved, so {Math.abs(change)} {Math.abs(change) === 1 ? "day" : "days"} will be{" "}
                  {change > 0 ? "taken from" : "given back to"} {leave.employeeName}'s leave balance.
                </span>
              )}
            </>
          )}
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="text-sm font-semibold px-4 py-2 rounded-xl text-gray-500 hover:bg-gray-100">
            Cancel
          </button>
          <button type="submit" disabled={saving || !days}
            className="flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-xl text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50">
            {saving && <Loader2 size={13} className="animate-spin" />}
            Save changes
          </button>
        </div>
      </form>
    </div>
  );
}

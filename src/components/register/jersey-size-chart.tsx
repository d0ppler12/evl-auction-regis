import { Shirt } from "lucide-react";

export const JERSEY_SIZE_OPTIONS = [
  { value: "S", label: "S (Small)" },
  { value: "M", label: "M (Medium)" },
  { value: "L", label: "L (Large)" },
  { value: "XL", label: "XL" },
  { value: "2XL", label: "2 XL" },
  { value: "3XL", label: "3 XL" },
  { value: "4XL", label: "4 XL" },
  { value: "5XL", label: "5 XL" },
] as const;

const SIZE_CHART_ROWS = [
  { size: "SMALL (S)", chest: '38"', length: '26"' },
  { size: "MEDIUM (M)", chest: '40"', length: '27"' },
  { size: "LARGE (L)", chest: '42"', length: '28"' },
  { size: "XL", chest: '44"', length: '29"' },
  { size: "2 XL (XXL)", chest: '46"', length: '30"' },
  { size: "3 XL (3XL)", chest: '48"', length: '31"' },
  { size: "4 XL (4XL)", chest: '50"', length: '31"' },
  { size: "5 XL (5XL)", chest: '54"', length: '31"' },
];

export function JerseySizeChart() {
  return (
    <div className="bg-amber-50/50 border border-amber-200 rounded-2xl p-4 overflow-hidden">
      <div className="flex items-center gap-2 mb-3">
        <Shirt className="w-4 h-4 text-orange-600" />
        <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
          Jersey Size Chart (Inches)
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-amber-200 text-slate-600 font-bold uppercase tracking-wider">
              <th className="py-2 px-3">Size</th>
              <th className="py-2 px-3 text-right">Chest</th>
              <th className="py-2 px-3 text-right">Length</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-amber-100 text-slate-700 font-medium">
            {SIZE_CHART_ROWS.map((row) => (
              <tr key={row.size} className="hover:bg-white transition-colors">
                <td className="py-2 px-3 font-bold text-slate-900">{row.size}</td>
                <td className="py-2 px-3 text-right">{row.chest}</td>
                <td className="py-2 px-3 text-right">{row.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 text-[10px] text-slate-500 italic text-center">
        * All measurements are in inches.
      </div>
    </div>
  );
}

import React from 'react';
import { PrintConfig, PrintableReportData } from '../../types/print';
import { CompanyMeta } from '../../types/company';

interface ReportAndRegisterPrintTemplateProps {
  report: PrintableReportData;
  config: PrintConfig;
  company?: CompanyMeta | null;
}

export const ReportAndRegisterPrintTemplate: React.FC<ReportAndRegisterPrintTemplateProps> = ({
  report,
  config,
  company,
}) => {
  const isMono = config.blackAndWhiteMode;
  const accent = isMono ? '#000000' : config.accentColor || '#1d4ed8';

  return (
    <div className="bg-white text-slate-900 font-sans text-[10.5px] p-4 w-full box-border">
      {/* Header */}
      <div
        className="flex justify-between items-start pb-2.5 mb-3 border-b-2"
        style={{ borderColor: accent }}
      >
        <div>
          <h1 className="text-base font-black uppercase tracking-tight" style={{ color: accent }}>
            {company?.name || 'My Business Enterprise'}
          </h1>
          <div className="flex gap-3 text-[9.5px] text-slate-600 font-mono">
            {company?.gstin && <span>GSTIN: {company.gstin}</span>}
            {company?.state && <span>{company.state}</span>}
            {company?.phone && <span>Ph: {company.phone}</span>}
          </div>
        </div>
        <div className="text-right">
          <h2 className="text-sm font-black uppercase tracking-wide text-slate-950">
            {report.title}
          </h2>
          {report.subtitle && (
            <p className="text-[10px] text-slate-600 font-medium">{report.subtitle}</p>
          )}
          {report.dateRange && (
            <p className="text-[9.5px] font-mono text-slate-700 mt-0.5">{report.dateRange}</p>
          )}
        </div>
      </div>

      {report.filtersText && (
        <div className="mb-2.5 text-[9.5px] text-slate-600 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-sm">
          <span className="font-semibold text-slate-800">Applied Filters:</span> {report.filtersText}
        </div>
      )}

      {/* Optional Summary Cards */}
      {report.summaryCards && report.summaryCards.length > 0 && (
        <div className="grid grid-cols-4 gap-2 mb-3">
          {report.summaryCards.map((card, i) => (
            <div key={i} className="border border-slate-300 rounded-sm p-2 bg-slate-50/70">
              <div className="text-[9px] uppercase font-bold text-slate-500">{card.label}</div>
              <div className="text-[12px] font-black font-mono text-slate-950 mt-0.5">{card.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Multi-Page Table with Repeating Header */}
      <table className="w-full border-collapse border border-slate-400 text-[10px]">
        <thead>
          <tr
            className="border-b border-slate-400 font-bold uppercase text-[9.5px]"
            style={{
              backgroundColor: isMono ? '#f1f5f9' : accent,
              color: isMono ? '#000000' : '#ffffff',
            }}
          >
            {report.columns.map((col) => (
              <th
                key={col.key}
                className={`py-1.5 px-2 border-r border-slate-300 last:border-r-0 ${
                  col.align === 'right'
                    ? 'text-right'
                    : col.align === 'center'
                      ? 'text-center'
                      : 'text-left'
                }`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {report.rows.length === 0 ? (
            <tr>
              <td
                colSpan={report.columns.length}
                className="py-6 text-center text-slate-500 italic"
              >
                No records found for this report criteria.
              </td>
            </tr>
          ) : (
            report.rows.map((row, rIdx) => (
              <tr
                key={rIdx}
                className={`border-b border-slate-200 ${rIdx % 2 === 1 && !isMono ? 'bg-slate-50/70' : ''}`}
              >
                {report.columns.map((col) => {
                  const val = row[col.key];
                  return (
                    <td
                      key={col.key}
                      className={`py-1 px-2 border-r border-slate-200 last:border-r-0 ${
                        col.isMono || col.isCurrency ? 'font-mono' : ''
                      } ${
                        col.align === 'right'
                          ? 'text-right'
                          : col.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                      }`}
                    >
                      {val === undefined || val === null ? '—' : String(val)}
                    </td>
                  );
                })}
              </tr>
            ))
          )}
        </tbody>
        {report.totalsRow && (
          <tfoot>
            <tr className="border-t-2 border-slate-800 bg-slate-100 font-bold">
              {report.columns.map((col) => (
                <td
                  key={col.key}
                  className={`py-1.5 px-2 border-r border-slate-300 last:border-r-0 ${
                    col.isMono || col.isCurrency ? 'font-mono' : ''
                  } ${
                    col.align === 'right'
                      ? 'text-right'
                      : col.align === 'center'
                        ? 'text-center'
                        : 'text-left'
                  }`}
                >
                  {report.totalsRow?.[col.key] ?? ''}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>

      {report.notes && (
        <div className="mt-3 text-[9.5px] text-slate-600 border-t border-slate-200 pt-1.5">
          {report.notes}
        </div>
      )}

      <div className="mt-3 pt-1.5 border-t border-slate-200 flex justify-between text-[8.5px] text-slate-500 font-mono">
        <span>Generated: {new Date().toLocaleString()}</span>
        <span>Records: {report.rows.length}</span>
      </div>
    </div>
  );
};

import React from 'react';
export function DetailTabs({ value, onChange, tabs }: any) {
  return (
    <div
      role="tablist"
      aria-label="Seções da ficha do aluno"
      className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1"
    >
      {tabs.map(([key, label], index) => (
        <button
          key={key}
          type="button"
          role="tab"
          id={'student-tab-' + key}
          aria-controls={'student-panel-' + key}
          aria-selected={value === key}
          tabIndex={value === key ? 0 : -1}
          className={
            'rounded-lg px-3 py-2 text-sm font-medium ' +
            (value === key ? 'bg-white text-sky-800 shadow-sm' : 'text-slate-600 hover:bg-white/60')
          }
          onClick={() => onChange(key)}
          onKeyDown={(e) => {
            let n = index;
            if (e.key === 'ArrowRight') n = (index + 1) % tabs.length;
            else if (e.key === 'ArrowLeft') n = (index + tabs.length - 1) % tabs.length;
            else if (e.key === 'Home') n = 0;
            else if (e.key === 'End') n = tabs.length - 1;
            else return;
            e.preventDefault();
            onChange(tabs[n][0]);
            e.currentTarget.parentElement
              ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
              [n]?.focus();
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
export function DetailPanel({ value, active, children }: any) {
  return (
    <section
      role="tabpanel"
      id={'student-panel-' + value}
      aria-labelledby={'student-tab-' + value}
      hidden={value !== active}
      inert={value !== active}
      tabIndex={0}
      className="space-y-4"
    >
      {children}
    </section>
  );
}

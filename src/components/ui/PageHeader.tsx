import React from 'react';

export function PageHeader({
  kicker,
  title,
  description,
  actions,
}: {
  kicker?: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="border-b border-[#172C28]/12 pb-6 mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="max-w-2xl">
        {kicker ? (
          <p className="text-xs font-medium tracking-wide text-[#4A5D59] mb-2">{kicker}</p>
        ) : null}
        <h1 className="font-display text-3xl sm:text-4xl text-[#172C28] leading-[1.1] tracking-tight">
          {title}
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-[#4A5D59] leading-relaxed">
          {description}
        </p>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-3 shrink-0">{actions}</div> : null}
    </div>
  );
}

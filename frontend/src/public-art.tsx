import React from 'react';

/** Original, lightweight vector artwork. Decorative; adjacent text carries meaning. */
export function PublicArt({
  kind = 'celebrate',
  className = '',
}: {
  kind?: string;
  className?: string;
}) {
  const photo = /contratacao|foto/.test(kind),
    family = /community|familia|convidados|convites|ingressos/.test(kind),
    document = /autorizacao|login|senha/.test(kind);
  return (
    <svg
      className={'public-art ' + className}
      viewBox="0 0 600 480"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M80 242C30 117 148 38 255 76C357 4 541 59 513 200C617 308 480 433 358 411C202 488 28 396 80 242Z"
        fill="var(--public-tint)"
      />
      <circle cx="447" cy="100" r="56" fill="var(--brand-accent)" />
      <path
        d="M79 361C92 390 112 399 148 399M463 343C507 348 528 319 527 285"
        stroke="var(--brand-blue)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="6 9"
      />
      <path
        d="m102 114 7-19 8 19 20 7-20 8-8 20-7-20-20-8 20-7ZM491 240l5-13 5 13 14 5-14 5-5 14-5-14-13-5 13-5Z"
        fill="var(--brand-blue)"
      />
      <path
        d="m167 65 10-13m321 118 17 7M71 261l-14 8m321 163 4 15"
        stroke="var(--brand-accent)"
        strokeWidth="8"
        strokeLinecap="round"
      />
      {photo ? (
        <g transform="rotate(9 329 228)">
          <rect x="227" y="133" width="247" height="205" rx="29" fill="var(--brand-blue)" />
          <path d="m276 133 16-27h71l16 27" fill="var(--brand-blue)" />
          <circle cx="352" cy="231" r="65" fill="white" />
          <circle cx="352" cy="231" r="43" fill="var(--brand-accent)" />
          <circle cx="339" cy="218" r="13" fill="white" />
          <rect x="250" y="152" width="38" height="12" rx="6" fill="white" />
        </g>
      ) : document ? (
        <g transform="rotate(8 351 236)">
          <rect x="253" y="106" width="190" height="251" rx="20" fill="white" />
          <path
            d="M285 152h68m-68 25h112m-112 24h90m-90 24h64"
            stroke="var(--brand-blue)"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <circle cx="384" cy="295" r="40" fill="var(--brand-accent)" />
          <path
            d="m364 295 14 14 26-29"
            stroke="var(--brand-blue)"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      ) : family ? (
        <g>
          <path
            d="M290 207c-45-41-84 6-53 40l53 48 53-48c31-34-8-81-53-40"
            fill="var(--brand-accent)"
          />
          <circle cx="401" cy="190" r="35" fill="#cc8d66" />
          <path
            d="M367 182c-7-56 77-53 70 7-19-4-32-15-42-29-1 17-14 21-28 22"
            fill="var(--public-ink)"
          />
          <path d="M363 236c20-17 60-17 79 5l28 105-117 2 10-112Z" fill="var(--brand-blue)" />
          <path
            d="m380 337-10 71m56-71 14 71"
            stroke="var(--public-ink)"
            strokeWidth="22"
            strokeLinecap="round"
          />
          <path
            d="m368 251-33 37m102-37 26 35"
            stroke="#cc8d66"
            strokeWidth="17"
            strokeLinecap="round"
          />
        </g>
      ) : (
        <g transform="rotate(8 351 206)">
          <path d="m243 166 109-53 109 53-109 53-109-53Z" fill="var(--brand-blue)" />
          <path d="M285 189v51c33 25 100 25 133 0v-51l-66 32-67-32Z" fill="var(--brand-blue)" />
          <path d="M456 169v84" stroke="var(--public-ink)" strokeWidth="5" />
          <circle cx="456" cy="262" r="10" fill="var(--brand-accent)" />
          <rect x="284" y="308" width="153" height="48" rx="24" fill="white" />
          <path d="M320 308v48m17-48v48" stroke="var(--brand-accent)" strokeWidth="8" />
        </g>
      )}
      <g>
        <path
          d="m178 328-14 74m49-72 19 72"
          stroke="var(--public-ink)"
          strokeWidth="23"
          strokeLinecap="round"
        />
        <path
          d="M152 399h25v17h-42c0-9 5-17 17-17m73 0h19l15 17h-38l4-17"
          fill="var(--brand-blue)"
        />
        <path d="M155 239c16-15 48-15 65 0l13 102h-90l12-102Z" fill="var(--brand-accent)" />
        <path
          d="m158 249-27 34-26-26m109-11 30 22 33-41"
          stroke="#e7aa7f"
          strokeWidth="17"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="187" cy="193" r="34" fill="#e7aa7f" />
        <path
          d="M153 194c-14-44 30-64 61-40 15 12 14 32 6 43l-10-24c-17 13-30 12-43 7l-2 20-12-6Z"
          fill="var(--public-ink)"
        />
        <path
          d="M183 208c6 5 11 5 17-1"
          stroke="var(--public-ink)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="179" cy="192" r="2.5" fill="var(--public-ink)" />
        <circle cx="201" cy="190" r="2.5" fill="var(--public-ink)" />
      </g>
      <path d="M111 423h376" stroke="var(--brand-blue)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Doodle({ className = '' }: { className?: string }) {
  return (
    <svg
      className={'public-doodle ' + className}
      viewBox="0 0 180 110"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M10 66c60 74 120-53 58-47-52 4-1 113 92 7m-32 2 33-8-2 35"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

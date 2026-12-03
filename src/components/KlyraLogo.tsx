export function KlyraLogo({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="64" height="64" rx="16" fill="#0B192C" />
      <path
        d="M16 22V18C16 16.8954 16.8954 16 18 16H22"
        stroke="#60A5FA"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeOpacity="0.65"
      />
      <path
        d="M48 42V46C48 47.1046 47.1046 48 46 48H42"
        stroke="#60A5FA"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeOpacity="0.65"
      />
      <rect x="21" y="18" width="6.5" height="28" rx="3.25" fill="#FFFFFF" />
      <path
        d="M31.5 31L42.5 19.5C43.7 18.25 45.75 19.1 45.75 20.85V23.2C45.75 24.1 45.4 24.95 44.75 25.6L36.8 33.5L31.5 31Z"
        fill="#2563EB"
      />
      <path
        d="M31.5 32.5L36.8 30.2L44.85 38.5C45.45 39.15 45.75 40 45.75 40.85V43.15C45.75 44.9 43.7 45.75 42.5 44.5L31.5 32.5Z"
        fill="#60A5FA"
      />
    </svg>
  );
}

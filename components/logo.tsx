import { cn } from '@/lib/utils'

interface FrogLogoProps {
  className?: string
  size?: number
}

export function FrogLogo({ className, size = 40 }: FrogLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', className)}
      role="img"
      aria-label="شعار ضفدع FrogTech"
    >
      {/* eye bumps */}
      <circle cx="13" cy="14" r="7" fill="#0e9488" />
      <circle cx="35" cy="14" r="7" fill="#0e9488" />
      {/* head */}
      <ellipse cx="24" cy="29" rx="17" ry="14" fill="#0e9488" />
      {/* eyes */}
      <circle cx="13" cy="14" r="4.5" fill="#ffffff" />
      <circle cx="35" cy="14" r="4.5" fill="#ffffff" />
      <circle cx="13" cy="14" r="2.2" fill="#134e4a" />
      <circle cx="35" cy="14" r="2.2" fill="#134e4a" />
      <circle cx="14" cy="13" r="0.8" fill="#ffffff" />
      <circle cx="36" cy="13" r="0.8" fill="#ffffff" />
      {/* cheeks */}
      <circle cx="10" cy="31" r="2.6" fill="#5eead4" opacity="0.7" />
      <circle cx="38" cy="31" r="2.6" fill="#5eead4" opacity="0.7" />
      {/* smile */}
      <path
        d="M18 32 Q24 37 30 32"
        stroke="#134e4a"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      {/* nostrils */}
      <circle cx="21.5" cy="29.5" r="0.9" fill="#134e4a" />
      <circle cx="26.5" cy="29.5" r="0.9" fill="#134e4a" />
    </svg>
  )
}

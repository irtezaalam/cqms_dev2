import Image from 'next/image';
import Link from 'next/link';
import logoimg from '/public/ERELLogo.svg';

interface LogoProps {
  className?: string;
}

export function Logo({ className = "h-12 w-auto" }: LogoProps) {
  return (
    <Link href="/" className="inline-flex items-center">
      <Image
        src={logoimg}
        alt="Company Logo"
        priority
        className={`object-contain ${className}`}
      />
    </Link>
  );
}
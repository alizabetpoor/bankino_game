import Image from "next/image";

export default function BrandLogo({ size, priority = false }: { size: number; priority?: boolean }) {
  return <Image className="bankino-logo" src="/images/brand/bankino-logo.webp" alt="دنیای بانکینو"
    width={size} height={size} unoptimized preload={priority} />;
}

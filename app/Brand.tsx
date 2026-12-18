import Link from "next/link";
import Image from "next/image";
export default function Brand() {
  return (
    <Link className="brand" href="/">
      <Image src="/icon.svg" alt="" width={48} height={40} />
      <span>
        APEX<small>AUTO SPA</small>
      </span>
    </Link>
  );
}
